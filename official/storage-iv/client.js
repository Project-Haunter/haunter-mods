// Storage IV: IV %, Atk/Def/Sta and level in the Pokémon storage grid and the detail sheet.
// Only the displayed text changes; the Pokémon's real nickname is never touched.
const { call, method, getClass, newString, readString } = m.il2cpp;
const setRichText = m.native({ class: 'UnityEngine.UI.Text', method: 'set_supportRichText', args: 1, rva: 0xe1515ec }, 'void', ['pointer', 'bool', 'pointer']);           // Text.set_supportRichText
const setHorizontalOverflow = m.native({ class: 'UnityEngine.UI.Text', method: 'set_horizontalOverflow', args: 1, rva: 0xe1518e4 }, 'void', ['pointer', 'int32', 'pointer']); // Text.set_horizontalOverflow
const setVerticalOverflow = m.native({ class: 'UnityEngine.UI.Text', method: 'set_verticalOverflow', args: 1, rva: 0xe151950 }, 'void', ['pointer', 'int32', 'pointer']);   // Text.set_verticalOverflow

function setText(text, value) {
  call(method(getClass(text), 'set_text', 1), text, [newString(value)]);
}
function triple(s) { return s.atk + '/' + s.def + '/' + s.sta; }

// PokemonInventoryCellView.Initialize(cell, data): name text (+0x90) of one grid cell.
m.hook({ class: 'Niantic.Holoholo.UI.PokemonInventoryCellView', method: 'Initialize', args: 1, rva: 0x9832ee4 }, {
  enter(args) { this.cell = args[0]; this.data = args[1]; },
  leave() {
    if (this.cell.isNull() || this.data.isNull()) return;
    try {
      const stats = m.game.pokemonStats(this.data.add(0x10).readPointer()); // Data.Pokemon
      if (!stats) return;
      const nameText = this.cell.add(0x90).readPointer();
      if (nameText.isNull()) return;
      try { setRichText(nameText, 1, native.ptr(0)); setHorizontalOverflow(nameText, 1, native.ptr(0)); } catch (_) {}
      let label;
      if (stats.ivPct === 100) label = '<color=#FFD700><b>100%</b></color> <color=#00FF7F>15/15/15</color>';
      else if (stats.ivPct >= 90) label = '<color=#00FF7F><b>' + stats.ivPct + '%</b></color> ' + triple(stats);
      else if (stats.ivPct >= 80) label = '<color=#00E5FF>' + stats.ivPct + '%</color> ' + triple(stats);
      else label = stats.ivPct + '% ' + triple(stats);
      setText(nameText, label);
    } catch (_) {} // one cell among hundreds: never counted as a mod error
  }
}, { name: 'PokemonInventoryCellView.Initialize' });

// PokemonInfoPanel.DoUpdate(panel, proto): header (+0x3b0) of the detail sheet.
m.hook({ class: 'Niantic.Holoholo.UI.Pokemon.PokemonInfoPanel', method: 'DoUpdate', args: 1, rva: 0x9aef078 }, {
  enter(args) { this.panel = args[0]; this.proto = args[1]; },
  leave() {
    if (this.panel.isNull() || this.proto.isNull()) return;
    try {
      const stats = m.game.pokemonStats(this.proto);
      if (!stats) return;
      const nameText = this.panel.add(0x3b0).readPointer();
      if (nameText.isNull()) return;
      try {
        setRichText(nameText, 1, native.ptr(0));
        setHorizontalOverflow(nameText, 1, native.ptr(0));
        setVerticalOverflow(nameText, 1, native.ptr(0));
      } catch (_) {}
      // The panel can be updated again: keep only the name from a previous rewrite.
      let name = readString(call(method(getClass(nameText), 'get_text', 0), nameText)) || '';
      if (name.includes('\n')) name = name.split('\n')[0].trim();
      if (name.includes('•')) name = name.split('•')[0].trim();
      let header;
      if (stats.ivPct === 100) header = '<color=#FFD700><b>100%</b></color> (15/15/15) • LVL ' + stats.level;
      else if (stats.ivPct >= 90) header = '<color=#00FF7F><b>' + stats.ivPct + '%</b></color> (' + triple(stats) + ') • LVL ' + stats.level;
      else if (stats.ivPct >= 80) header = '<color=#00E5FF>' + stats.ivPct + '%</color> (' + triple(stats) + ') • LVL ' + stats.level;
      else header = stats.ivPct + '% (' + triple(stats) + ') • LVL ' + stats.level;
      setText(nameText, (name ? name + '\n' : '') + '<size=30>' + header + '</size>');
    } catch (_) {}
  }
}, { name: 'PokemonInfoPanel.DoUpdate' });
