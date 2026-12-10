// client.js is the body of function (m, Haunter) { ... }, run inside the game.
// Use the `m` API: it switches every callback off with the mod's toggle, catches errors and
// cleans everything up when the mod is removed. Reference: docs/REFERENCE.md and docs/GUIDE.md.

m.on('encounter.start', () => {
  m.ui.encounterToast('Good luck!', false);
});
