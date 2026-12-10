// Example: the game's own widgets in a mod (HDK 7). Switch it on in
// Project Haunter > EXAMPLES > Game Widgets, then open the Poké Ball menu and tap WIDGETS.
//
// Every element below is a copy of a widget of the game (m.ui.kit, over m.ui.widget), so it
// looks and behaves like the game's own. They are removed when the gallery closes and when the
// mod turns off.

let gallery = null;

function close() {
  if (gallery && gallery.alive()) m.unity.destroy(gallery.gameObject);
  gallery = null;
}

function open() {
  close();
  const layer = m.ui.layer();
  if (!layer) return;
  const k = m.ui.kit;
  // The panel: a game card, top of the screen. Everything else is placed inside it.
  const card = k.card({ parent: layer, anchor: 'top', y: 100, w: 1000, h: 1720, name: 'WidgetGallery' });
  gallery = card;
  const at = (o) => Object.assign({ parent: card, anchor: 'top' }, o);
  // One failing widget (not in memory right now) must not stop the others.
  const add = (label, make) => { try { return make(); } catch (e) { m.log('gallery: ' + label + ': ' + e.message); return null; } };

  add('ribbon', () => k.ribbon('GAME WIDGETS', at({ y: 30, w: 700, h: 110 })));

  // Buttons: the variants of the game's pill button.
  add('buttons', () => {
    k.button('PRIMARY', () => m.ui.toast('primary'), at({ x: -310, y: 170, w: 290, h: 100 }));
    k.button('SECONDARY', () => m.ui.toast('secondary'), at({ x: 0, y: 170, w: 290, h: 100, variant: 'secondary' }));
    k.button('ALERT', () => m.ui.toast('alert'), at({ x: 310, y: 170, w: 290, h: 100, variant: 'alert' }));
  });

  // Pokémon icons, as in the Pokémon list (they appear a moment later).
  add('pokemon', () => {
    k.pokemon(25, at({ x: -330, y: 300, w: 200, h: 200 }));
    k.pokemon(6, at({ x: -110, y: 300, w: 200, h: 200, shiny: true }));
    k.pokemon(150, at({ x: 110, y: 300, w: 200, h: 200, shadow: true }));
    k.pokemon(37, at({ x: 330, y: 300, w: 200, h: 200, form: 56 }));   // Alolan Vulpix
  });

  // Bars.
  add('stats', () => k.statsBar('ATTACK', 13, at({ y: 530, w: 860, h: 90 })));
  add('xp', () => k.xpBar(42000, 50000, at({ y: 640, w: 860, h: 120 })));
  add('progress', () => k.progress(0.65, at({ y: 790, w: 860, h: 40 })));

  // Controls: their values come back to the mod.
  add('toggle', () => k.toggle('Notifications', true, (on) => m.ui.toast('toggle: ' + on), at({ y: 860, w: 900, h: 110 })));
  add('slider', () => {
    const lbl = card.create({ anchor: 'top', y: 990, w: 860, h: 40, text: { value: 'Volume 40', size: 30, color: '#3E5862' } });
    k.slider(40, (v) => lbl.setText('Volume ' + v), at({ y: 1040, w: 800, h: 60, min: 0, max: 100, whole: true }));
  });
  add('dropdown', () => k.dropdown(['Pikachu', 'Eevee', 'Mewtwo'], 0, (i, s) => m.ui.toast('chose ' + s), at({ y: 1130, w: 800, h: 100 })));

  // Pokémon page widgets and rewards.
  add('candy', () => k.candy(25, at({ x: -360, y: 1270, w: 130, h: 130 })));
  add('xl candy', () => k.candy(150, at({ x: -210, y: 1270, w: 130, h: 130, xl: true })));
  add('reward', () => k.reward(1, 20, at({ x: -40, y: 1260, w: 170, h: 170 })));
  add('loot', () => k.loot(701, 1, at({ x: 130, y: 1270, w: 130, h: 130 })));
  add('stars', () => k.stars(4, at({ x: 330, y: 1300, w: 240, h: 70 })));
  add('cp', () => k.cp(1520, 1830, at({ y: 1460, w: 500, h: 80 })));

  add('list', () => k.button('POKÉDEX LIST', openList, at({ x: -220, y: 1580, w: 400, h: 100 })));
  add('close', () => k.button('CLOSE', close, at({ x: 220, y: 1580, w: 400, h: 100, variant: 'secondary' })));
}

// A scrolling grid of the 151 first Pokémon: cells are made a batch at a time as the player
// scrolls, a few per frame.
function openList() {
  close();
  const layer = m.ui.layer();
  if (!layer) return;
  const k = m.ui.kit;
  const card = k.card({ parent: layer, anchor: 'top', y: 100, w: 1000, h: 1720, name: 'WidgetGalleryList' });
  gallery = card;
  const ids = [];
  for (let i = 1; i <= 151; i++) ids.push(i);
  k.list({
    parent: card, anchor: 'top', y: 30, w: 960, h: 1520, columns: 3, cellH: 300,
    items: ids,
    render(id, cell) {
      k.pokemon(id, { parent: cell, anchor: 'top', y: 10, w: 220, h: 220 });
      cell.create({ anchor: 'bottom', y: 10, w: 280, h: 50, text: { value: '#' + id, size: 32, color: '#3E5862' } });
      cell.create({ anchor: 'top', w: 280, h: 230, onClick() { m.ui.toast('Pokémon #' + id); } });
    }
  });
  k.button('BACK', open, at(card, { x: -220, y: 1580, w: 400, h: 100, variant: 'secondary' }));
  k.button('CLOSE', close, at(card, { x: 220, y: 1580, w: 400, h: 100, variant: 'secondary' }));
}
const at = (parent, o) => Object.assign({ parent, anchor: 'top' }, o);

m.ui.mainMenuButton({ label: 'WIDGETS', onClick: open });
m.onDisable(close);
