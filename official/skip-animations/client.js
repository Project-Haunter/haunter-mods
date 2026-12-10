// Skip Animations: speeds up the game while a long animation plays.
//   - Skip Animations: egg hatch, evolution, Mega, form change, fusion, purify and Pokédex
//     cutscenes at 8x;
//   - Skip Gift Animations: opening and sending gifts at 10x;
//   - Skip Team Rocket Dialogues: the grunt dialogue runs at 10x and is clicked through.
// The three share Time.timeScale, so they live in one mod: the speed goes back to 1x only once
// none of them is running.
const ANIM = '__haunterSkipAnim';
const GIFT = '__haunterSkipGift';
const ROCKET = '__haunterSkipRocket';

const setTimeScale = m.native({ class: 'UnityEngine.Time', method: 'set_timeScale', args: 1, rva: 0xdbed2f8 }, 'void', ['float', 'pointer']); // UnityEngine.Time.set_timeScale
const rocketClickedToContinue = m.native({ class: 'Niantic.Holoholo.Incident.IncidentInvasionDialogGui', method: 'ClickedToContinue', args: 0, rva: 0xa39d628 }, 'void', ['pointer', 'pointer']); // IncidentInvasionDialogGui.ClickedToContinue

const openCutscenes = new Set();
let giftActive = false;
let rocketDialog = native.ptr(0);
let rocketNextMs = 0;

function speed(scale) {
  try { setTimeScale(scale, native.ptr(0)); } catch (_) {}
}
function normalSpeedIfIdle() {
  if (openCutscenes.size === 0 && !giftActive && rocketDialog.isNull()) speed(1.0);
}

// Cutscenes. The end hooks always run: a cutscene sped up before the switch went off must still
// give the normal speed back.
m.hook({ class: 'Niantic.Holoholo.Cutscenes.BasePokemonCutsceneGuiController', method: 'HandleOpen', args: 0, rva: 0xa091c60 }, { // BasePokemonCutsceneGuiController.HandleOpen
  enter(args) {
    if (!m.active(ANIM)) return;
    openCutscenes.add(args[0].toString());
    speed(8.0);
    m.log('cutscene at 8x');
  }
}, { name: 'BasePokemonCutsceneGuiController.HandleOpen' });
function cutsceneEnd(args) {
  if (openCutscenes.delete(args[0].toString())) normalSpeedIfIdle();
}
m.hook({ class: 'Niantic.Holoholo.Cutscenes.BasePokemonCutsceneGuiController', method: 'HandleDismiss', args: 0, rva: 0xa0808a8 }, { enter: cutsceneEnd }, { always: true, name: 'BasePokemonCutsceneGuiController.HandleDismiss' });
m.hook({ class: 'Niantic.Holoholo.Cutscenes.BasePokemonCutsceneGuiController', method: 'HandleDismissComplete', args: 0, rva: 0xa092018 }, { enter: cutsceneEnd }, { always: true, name: 'BasePokemonCutsceneGuiController.HandleDismissComplete' });

// Gifts.
function giftStart() {
  if (!m.active(GIFT)) return;
  giftActive = true;
  speed(10.0);
  m.log('gift animation at 10x');
}
function giftEnd() {
  if (!giftActive) return;
  giftActive = false;
  normalSpeedIfIdle();
}
m.hook({ class: 'Niantic.Holoholo.Social.Gifting.UI.OpenGiftGuiController', method: 'OnOpenClick', args: 0, rva: 0xa8e88ac }, { enter: giftStart }, { name: 'OpenGiftGuiController.OnOpenClick' });
m.hook({ class: 'Niantic.Holoholo.Social.Gifting.UI.SendGiftGuiController', method: 'OnSendClick', args: 0, rva: 0xa8f6774 }, { enter: giftStart }, { name: 'SendGiftGuiController.OnSendClick' });
for (const [rva, name] of [
  [{ class: 'Niantic.Holoholo.Social.Gifting.UI.OpenGiftGuiController', method: 'HandleDismiss', args: 0, rva: 0xa8e8614 }, 'OpenGiftGuiController.HandleDismiss'], [{ class: 'Niantic.Holoholo.Social.Gifting.UI.OpenGiftGuiController', method: 'HandleDismissComplete', args: 0, rva: 0xa8e86e4 }, 'OpenGiftGuiController.HandleDismissComplete'],
  [{ class: 'Niantic.Holoholo.Social.Gifting.UI.SendGiftGuiController', method: 'HandleDismiss', args: 0, rva: 0xa8f6470 }, 'SendGiftGuiController.HandleDismiss'], [{ class: 'Niantic.Holoholo.Social.Gifting.UI.SendGiftGuiController', method: 'HandleDismissComplete', args: 0, rva: 0xa8f6478 }, 'SendGiftGuiController.HandleDismissComplete']
]) {
  m.hook(rva, { enter: giftEnd }, { always: true, name });
}

// Team Rocket dialogue: clicked through from the main-thread tick (Unity UI must never be
// driven from a runtime timer, which runs on the agent's own thread).
function rocketStop() {
  rocketDialog = native.ptr(0);
  rocketNextMs = 0;
  normalSpeedIfIdle();
}
m.hook({ class: 'Niantic.Holoholo.Incident.IncidentInvasionDialogGui', method: 'Initialize', args: 1, rva: 0xa39afc8 }, { // IncidentInvasionDialogGui.Initialize
  enter(args) {
    if (!m.active(ROCKET)) return;
    rocketDialog = args[0];
    rocketNextMs = Date.now() + 120;
    speed(10.0);
    m.log('Rocket dialogue auto-skipping');
  }
}, { name: 'IncidentInvasionDialogGui.Initialize' });
m.hook({ class: 'Niantic.Holoholo.Incident.IncidentInvasionDialogGui', method: 'OnDestroy', args: 0, rva: 0xa39d1a8 }, { // IncidentInvasionDialogGui.OnDestroy
  enter(args) { if (!rocketDialog.isNull() && args[0].equals(rocketDialog)) rocketStop(); }
}, { always: true, name: 'IncidentInvasionDialogGui.OnDestroy' });
m.tick(() => {
  if (rocketDialog.isNull() || Date.now() < rocketNextMs) return;
  rocketNextMs = Date.now() + 120;
  if (!m.active(ROCKET) || !m.alive(rocketDialog)) { rocketStop(); return; }
  try { rocketClickedToContinue(rocketDialog, native.ptr(0)); } catch (_) { rocketStop(); }
});

// A switch turned off (menu or launcher hot swap): back to normal speed now, as before.
function off(on) {
  if (on) return;
  openCutscenes.clear();
  giftActive = false;
  rocketDialog = native.ptr(0);
  speed(1.0);
}
m.onToggle(ANIM, off);
m.onToggle(GIFT, off);
m.onToggle(ROCKET, off);
