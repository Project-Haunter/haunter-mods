// Fast Catch: on a catch response, leave the encounter at once (caught, fled) or replay the
// breakout immediately so the next ball can be thrown (escaped), with a toast naming the Pokémon.
//
// The encounter state is tracked even while the switch is off ({ always: true }), so turning it
// on mid-encounter works. A late response must never touch a finished encounter: RunAway on a
// dead state crashes natively, hence the reset on EncounterState.ExitState.
let currentState = null;       // EncounterInteractionState, while it is the active state
let lastState = null;          // the last one, until the whole encounter ends
let lastHandledProto = null;   // one response can be delivered twice

const runAway = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'RunAway', args: 0, rva: 0xabfd614 }, 'void', ['pointer', 'pointer']);                   // EncounterInteractionState.RunAway
const clickRunAway = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterGuiController', method: 'ClickRunAway', args: 0, rva: 0xac81818 }, 'void', ['pointer', 'pointer']);              // EncounterGuiController.ClickRunAway
const deselectItems = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'DeselectItems', args: 0, rva: 0xabff638 }, 'void', ['pointer', 'pointer']);             // EncounterInteractionState.DeselectItems
const pokemonBrokeOut = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'PokemonBrokeOut', args: 0, rva: 0xabfc7d4 }, 'void', ['pointer', 'pointer']);          // EncounterInteractionState.PokemonBrokeOut
const breakoutFromPokeball = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterPokemon', method: 'BreakoutFromPokeball', args: 0, rva: 0xac21360 }, 'void', ['pointer', 'pointer']);      // EncounterPokemon.BreakoutFromPokeball
const pokeballSetActive = m.native({ class: 'Niantic.Holoholo.Encounter.Pokeball', method: 'SetActive', args: 1, rva: 0xac604d8 }, 'void', ['pointer', 'bool', 'pointer']); // Pokeball.SetActive
const playAnimation = m.native({ class: 'Niantic.Holoholo.Assets.Character.HoloCharacter', method: 'PlayAnimation', args: 3, rva: 0x9c913c4 }, 'void', ['pointer', 'int32', 'float', 'int32', 'pointer']); // HoloCharacter.PlayAnimation
const setActiveBerry = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'set_ActiveBerry', args: 1, rva: 0xabfafe4 }, 'void', ['pointer', 'int32', 'pointer']);   // EncounterInteractionState.SetActiveBerry
const nameplateSetActiveBerry = m.native({ class: 'Niantic.Holoholo.Encounter.EncounterNameplate', method: 'SetActiveBerry', args: 1, rva: 0xac8b988 }, 'void', ['pointer', 'int32', 'pointer']); // EncounterNameplate.SetActiveBerry

function stateOr(s) {
  return (s && !s.isNull()) ? s : (currentState || lastState);
}

function restoreMapHudAfterFastCatch() {
  try { globalThis.__haunterInEncounter = false; } catch (_) {}
  try {
    if (typeof globalThis.LIBRE_HUD_BLOCK === 'function') globalThis.LIBRE_HUD_BLOCK('haunter-encounter', false);
  } catch (_) {}
  try {
    if (typeof globalThis.__haunterRestorePlayerHud === 'function') globalThis.__haunterRestorePlayerHud();
    const now = Date.now();
    globalThis.__haunterHudRestoreQueue = [now + 150, now + 400, now + 800, now + 1500];
  } catch (_) {}
  try {
    if (globalThis.__haunterJoystick === true && typeof globalThis.__haunterSetJoystickVisible === 'function') {
      globalThis.__haunterSetJoystickVisible(true);
    }
  } catch (_) {}
}

function exitEncounter(state) {
  const s = stateOr(state);
  if (!s || s.isNull()) return;
  try { deselectItems(s, native.ptr(0)); } catch (_) {}
  try {
    runAway(s, native.ptr(0));
    restoreMapHudAfterFastCatch();
    return;
  } catch (e) {
    m.log('RunAway error: ' + e);
  }
  try {
    const gui = s.add(0x298).readPointer();
    if (!gui.isNull()) {
      clickRunAway(gui, native.ptr(0));
      restoreMapHudAfterFastCatch();
    }
  } catch (e) {
    m.log('ClickRunAway fallback failed: ' + e);
  }
}

function replayBreakout(state) {
  const s = stateOr(state);
  if (!s || s.isNull()) return;
  pokemonBrokeOut(s, native.ptr(0));
  const pokemon = s.add(0x270).readPointer();
  if (!pokemon.isNull()) {
    try { breakoutFromPokeball(pokemon, native.ptr(0)); } catch (_) {}
    try {
      const character = pokemon.add(0x40).readPointer();
      if (!character.isNull()) playAnimation(character, 1, 0.5, -1, native.ptr(0)); // Idle
    } catch (_) {}
  }
  const pokeball = s.add(0x288).readPointer();
  if (!pokeball.isNull()) {
    try { pokeballSetActive(pokeball, 1, native.ptr(0)); } catch (_) {}
  }
  try { setActiveBerry(s, 0, native.ptr(0)); } catch (_) {}
  try {
    const gui = s.add(0x298).readPointer();
    const nameplate = gui.isNull() ? native.ptr(0) : gui.add(0x2b0).readPointer();
    if (!nameplate.isNull()) nameplateSetActiveBerry(nameplate, 0, native.ptr(0));
  } catch (_) {}
}

function toast(text, isError, state) {
  let svc = null;
  try { if (state && !state.isNull()) svc = state.add(0x1e8).readPointer(); } catch (_) {}
  if (typeof globalThis.showEncounterToast === 'function') globalThis.showEncounterToast(text, isError, svc);
}

function onCatchResult(proto, state) {
  if (!proto || proto.isNull()) return;
  if (lastHandledProto && lastHandledProto.equals(proto)) return;
  lastHandledProto = proto;
  const status = proto.add(0x10).readS32(); // CatchPokemonOutProto.Status
  const name = globalThis.__haunterLastPokemonName || 'Pokémon';
  const stats = globalThis.__haunterLastPokemonStats;
  const s = stateOr(state);
  m.log('catch status ' + status);
  if (status === 1) {        // CATCH_SUCCESS
    toast(name + (stats ? ' (' + stats.ivPct + '%)' : '') + ' caught!', false, s);
    exitEncounter(s);
  } else if (status === 3) { // CATCH_FLEE
    toast(name + ' fled!', true, s);
    exitEncounter(s);
  } else if (status === 2) { // CATCH_ESCAPE
    toast(name + ' broke free!', false, s);
    replayBreakout(s);
  }
}

function track(args) {
  currentState = args[0];
  lastState = args[0];
  lastHandledProto = null;
}
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'IntroCompleted', args: 0, rva: 0xabfbf24 }, { enter: track }, { always: true, name: 'EncounterInteractionState.IntroCompleted' });
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'EnterState', args: 0, rva: 0xac00104 }, { enter: track }, { always: true, name: 'EncounterInteractionState.EnterState' });
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'ExitState', args: 0, rva: 0xac036f0 }, { enter() { currentState = null; } }, { always: true, name: 'EncounterInteractionState.ExitState' });
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterState', method: 'ExitState', args: 0, rva: 0xac96324 }, {
  enter() { currentState = null; lastState = null; lastHandledProto = null; }
}, { always: true, name: 'EncounterState.ExitState' });
// A new throw: the next response is a new one even if the proto object is reused.
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'AttemptCapture', args: 1, rva: 0xabfe604 }, { enter() { lastHandledProto = null; } }, { always: true, name: 'EncounterInteractionState.AttemptCapture' });

// The catch response callback: EncounterInteractionState.edd.btsz (closure +0x10 = the state).
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState+*', params: ['CatchPokemonOutProto'], returns: 'void', static: false, rva: 0xac08dd4 }, {
  enter(args) {
    this.closure = args[0];
    this.proto = args[1];
  },
  leave() {
    let state = currentState || lastState;
    if ((!state || state.isNull()) && !this.closure.isNull()) {
      try { state = this.closure.add(0x10).readPointer(); } catch (_) {}
    }
    onCatchResult(this.proto, state);
  }
}, { name: 'EncounterInteractionState catch response' });
