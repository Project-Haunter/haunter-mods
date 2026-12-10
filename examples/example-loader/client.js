// Example: a tour of the mod-loader features (HDK 3). Switch it on in
// Project Haunter > EXAMPLES > Mod Loader Tour, then open the Pokéball menu.
//
// 1. Game classes by name: read Unity and game values without any offset.
// 2. A Harmony-style patch: run code after a game method (here: tapping POKÉMON in the menu).
// 3. A button made from scratch (not a copy of a game button) in the Pokéball menu.
// 4. A badge on the free layer above the whole game.

// ---- 1. Classes by name. m.type() finds a class; .get() reads a static field or property.
m.onEnable(() => {
  const app = m.type('UnityEngine.Application');
  const screen = m.type('UnityEngine.Screen');
  m.log('Unity ' + app.get('unityVersion') + ', game ' + app.get('version') +
    ', screen ' + screen.get('width') + 'x' + screen.get('height'));
  // Every camera in the scene, found by type.
  const cams = m.unity.findAll('UnityEngine.Camera');
  const all = m.unity.findAll('UnityEngine.Camera', { assets: true });
  m.log(cams.length + ' camera(s) in the scene, ' + all.length + ' counting the prefabs loaded in memory');
});

// ---- 2. Patch a game method. 'after' runs once the game's own code is done.
let pokemonTaps = 0;
m.patch('Niantic.Holoholo.Map.UI.MainMenuGuiController', 'ClickPokemonInventory', {
  after() {
    pokemonTaps++;
    m.log('POKÉMON opened from the menu (' + pokemonTaps + ' time(s) this session)');
  }
});

// ---- 3. A new button, made from scratch, in the Pokéball menu.
m.ui.screen('MainMenuGuiController', (menu) => {
  // The controller is a game object like any other: list what it holds.
  const ctrl = m.obj(menu.controller);
  m.log('MainMenuGuiController has ' + ctrl.type.fields().length + ' fields');

  // The menu screen stays "open" on the map: its buttons fade in and out with the game's own
  // animation. Put the new button in TopMenu (SETTINGS...), the container the game animates,
  // so it appears and disappears with it. A negative y goes outward: here, above SETTINGS.
  const topMenu = menu.find('TopMenu');
  if (!topMenu) return;
  topMenu.create({
    name: 'LoaderTourButton',
    anchor: 'top-right', x: 20, y: -76, w: 330, h: 64,
    image: { color: '#1C2023E6', radius: 24 },
    text: { value: 'LOADER TOUR', size: 30, color: '#FFFFFF' },
    onClick() {
      m.ui.toast('Made from scratch by a mod: ' + pokemonTaps + ' POKÉMON tap(s) so far');
    }
  });
});

// ---- 4. A badge on the layer above the whole game (map, menus, battles).
let badge = null;
m.onEnable(() => {
  const layer = m.ui.layer();
  if (!layer) return;
  badge = layer.create({
    name: 'LoaderTourBadge',
    anchor: 'top-left', x: 24, y: 120, w: 170, h: 56,
    image: { color: '#00000099', radius: 28 },
    text: { value: 'HDK ' + m.sdkVersion, size: 28, color: '#FFD54A' }
  });
});
m.onDisable(() => { if (badge && badge.alive()) badge.destroy(); badge = null; });
