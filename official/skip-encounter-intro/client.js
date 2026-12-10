// Skip Encounter Intro: the camera intro of an encounter runs at 12x speed.
const setTimeScale = m.native({ class: 'UnityEngine.Time', method: 'set_timeScale', args: 1, rva: 0xdbed2f8 }, 'void', ['float', 'pointer']); // UnityEngine.Time.set_timeScale
let introActive = false;

function restore() {
  if (!introActive) return;
  introActive = false;
  try { setTimeScale(1.0, native.ptr(0)); } catch (_) {}
}

m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterIntroState', method: 'EnterState', args: 0, rva: 0xac0d06c }, {
  enter() {
    introActive = true;
    setTimeScale(12.0, native.ptr(0));
  }
});
// Always: the intro must get its normal speed back even if the switch went off meanwhile.
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterIntroState', method: 'ExitState', args: 0, rva: 0xac0df48 },{ enter: restore }, { always: true });
m.onDisable(restore);
