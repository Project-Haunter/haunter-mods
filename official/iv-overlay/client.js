// Encounter IV Overlay: % IV, level and Atk/Def/Sta in the encounter nameplate.
//
// Stats and the Pokémon name are recorded on every encounter even while the overlay is off
// ({ always: true }): Fast Catch shows them in its toast through __haunterLastPokemonName and
// __haunterLastPokemonStats. Only the nameplate rewrite follows the switch.
const { call, method, getClass, newString, readString } = m.il2cpp;

let lastStats = null;
let activeNameplate = null;
let originalName = null;
let originalFontSize = null;

// Raised by the HDK from the encounter responses (wild, quest, Rocket, lure, raid).
m.on('encounter.pokemon', (stats) => {
  lastStats = stats;
  globalThis.__haunterLastPokemonStats = stats;
  m.log(stats.source + ' encounter: ' + stats.ivPct + '% LVL ' + stats.level + ' (CP ' + stats.cp + ', ' + stats.atk + '/' + stats.def + '/' + stats.sta + ')');
}, { always: true });

// UnityEngine.UI.Text setters.
const setRichText = m.native({ class: 'UnityEngine.UI.Text', method: 'set_supportRichText', args: 1, rva: 0xe1515ec }, 'void', ['pointer', 'bool', 'pointer']);
const setHorizontalOverflow = m.native({ class: 'UnityEngine.UI.Text', method: 'set_horizontalOverflow', args: 1, rva: 0xe1518e4 }, 'void', ['pointer', 'int32', 'pointer']);
const setVerticalOverflow = m.native({ class: 'UnityEngine.UI.Text', method: 'set_verticalOverflow', args: 1, rva: 0xe151950 }, 'void', ['pointer', 'int32', 'pointer']);
const getFontSize = m.native({ class: 'UnityEngine.UI.Text', method: 'get_fontSize', args: 0, rva: 0xe151860 }, 'int32', ['pointer', 'pointer']);
const setFontSize = m.native({ class: 'UnityEngine.UI.Text', method: 'set_fontSize', args: 1, rva: 0xe151878 }, 'void', ['pointer', 'int32', 'pointer']);

function setText(textComp, text) {
  call(method(getClass(textComp), 'set_text', 1), textComp, [newString(text)]);
}

// EncounterNameplate.nameText is at +0x78.
function applyToNameplate(nameplate, stats) {
  if (!nameplate || nameplate.isNull() || !stats) return;
  try {
    applyToNameplateUnsafe(nameplate, stats);
  } catch (e) {
    m.log('nameplate update error: ' + e);
  }
}
function applyToNameplateUnsafe(nameplate, stats) {
  const nameText = nameplate.add(0x78).readPointer();
  if (!m.alive(nameText)) return;
  setRichText(nameText, 1, native.ptr(0));
  setHorizontalOverflow(nameText, 1, native.ptr(0));
  setVerticalOverflow(nameText, 1, native.ptr(0));
  const size = getFontSize(nameText, native.ptr(0));
  if (originalFontSize === null) originalFontSize = size;
  if (size > 34) setFontSize(nameText, 32, native.ptr(0));

  const triple = stats.atk + '/' + stats.def + '/' + stats.sta;
  let header, sub;
  if (stats.ivPct === 100) {
    header = '<color=#FFD700>100%</color>  <b>LVL ' + stats.level + '</b>';
    sub = '<color=#00FF7F>' + triple + '</color>';
  } else if (stats.ivPct >= 90) {
    header = '<color=#00FF7F>' + stats.ivPct + '%</color>  <b>LVL ' + stats.level + '</b>';
    sub = triple;
  } else {
    header = stats.ivPct + '%  <b>LVL ' + stats.level + '</b>';
    sub = triple;
  }
  setText(nameText, header + '\n' + sub);
  m.log('nameplate: ' + stats.ivPct + '% LVL ' + stats.level + ' (' + triple + ')');
}

function restoreNameplate() {
  if (!activeNameplate || !m.alive(activeNameplate) || originalName === null) return;
  try {
    const nameText = activeNameplate.add(0x78).readPointer();
    if (!m.alive(nameText)) return;
    setText(nameText, originalName);
    if (originalFontSize !== null) setFontSize(nameText, originalFontSize, native.ptr(0));
    m.log('original name restored');
  } catch (e) {
    m.log('name restore error: ' + e);
  }
}

// EncounterNameplate.SetPokemonUI(MapPokemon): always records the real name (Fast Catch uses
// it); rewrites the nameplate only while the overlay is on.
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterNameplate', method: 'SetPokemonUI', args: 2, rva: 0xac89834 }, {
  enter(args) {
    this.nameplate = args[0];
    this.mapPokemon = args[1];
  },
  leave() {
    if (this.nameplate.isNull()) return;
    activeNameplate = this.nameplate;
    const nameText = this.nameplate.add(0x78).readPointer();
    if (!nameText.isNull()) {
      try {
        // Kept as a JS string: a managed string held unpinned could be collected.
        const name = readString(call(method(getClass(nameText), 'get_text', 0), nameText));
        originalName = name;
        if (name) globalThis.__haunterLastPokemonName = name;
      } catch (_) {}
    }
    if (!m.active()) return;
    let stats = null;
    if (!this.mapPokemon.isNull()) {
      try { stats = m.game.pokemonStats(call(method(getClass(this.mapPokemon), 'get_Pokemon', 0), this.mapPokemon)); } catch (_) {}
    }
    applyToNameplate(this.nameplate, stats || lastStats);
  }
}, { always: true, name: 'EncounterNameplate.SetPokemonUI' });

// Switch flipped (menu or launcher hot swap), on the main thread.
m.onEnable(() => {
  if (activeNameplate && m.alive(activeNameplate) && lastStats) applyToNameplate(activeNameplate, lastStats);
});
m.onDisable(restoreNameplate);

function cleanup() {
  activeNameplate = null;
  originalName = null;
  originalFontSize = null;
  globalThis.__haunterLastPokemonName = null;
  globalThis.__haunterLastPokemonStats = null;
}
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterState', method: 'ExitState', args: 0, rva: 0xac96324 }, { enter: cleanup }, { always: true, name: 'EncounterState.ExitState' });
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterNameplate', method: 'OnDestroy', args: 0, rva: 0xac8c43c }, { enter: cleanup }, { always: true, name: 'EncounterNameplate.OnDestroy' });
