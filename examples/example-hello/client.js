// Client part of the example-hello mod (Haunter HDK 2).
// Runs inside the agent as function (m, Haunter) { ... }. Only use the `m` API: it
// gates every callback on the in-game toggle and cleans everything up when the mod unloads.

m.on('encounter.start', () => {
  // Called on the Unity main thread. HTTP requests are queued and sent from the main tick.
  m.http.get('/mods/example-hello/hello', (err, status, text) => {
    if (err || status !== 200) {
      m.log('hello failed: ' + (err || status));
      return;
    }
    let message = 'Hello';
    try { message = JSON.parse(text).message || message; } catch (_) {}
    m.ui.encounterToast(message, false);
  });
});

// A screen in the Project Haunter menu (section EXAMPLES, from mod.json), with Pokémon icons.
// build() runs each time the page opens or refreshes; keep data in variables and call
// m.ui.refresh() when it changes (here, after the server answers).
const starters = [[1, 'Bulbasaur'], [4, 'Charmander'], [7, 'Squirtle'], [25, 'Pikachu']];
let picked = null;
let serverLine = 'Tap "Ask the server"';

m.ui.page({
  title: 'Hello Screen',
  label: 'Open Hello Screen',
  build(ui) {
    const list = ui.section('Pick a starter');
    for (const [species, name] of starters) {
      list.button(name + (picked === species ? '  •  selected' : ''), () => { picked = species; ui.refresh(); }, { icon: species });
    }
    list.button('Shiny Gyarados' + (picked === 130 ? '  •  selected' : ''), () => { picked = 130; ui.refresh(); }, { icon: { species: 130, shiny: true } });
    ui.section('Server').text(serverLine).button('Ask the server', () => {
      serverLine = 'Asking...';
      ui.refresh();
      m.http.get('/mods/example-hello/hello', (err, status, text) => {
        try { serverLine = err || status !== 200 ? 'Error: ' + (err || status) : JSON.parse(text).message; } catch (_) {}
        m.ui.refresh();
      });
    });
  }
});

// Changing a screen of the game itself: on a Pokémon's page, add a native-looking entry to its
// action menu (the "≡" button). The copy is made from the game's own "Favorite" button, so it
// has the game's look and animation; it is removed when the screen closes or the mod turns off.
m.ui.screen('PokemonInfoGuiController', (s) => {
  const fav = s.find('FavoriteBtn');
  if (!fav) return;
  const entry = fav.clone();
  entry.setText('HELLO FROM A MOD');
  entry.onClick(() => {
    m.ui.toast('Hello! This button was added by the example-hello mod.');
    s.find('Exit_btn').click();   // close the menu like the game does
  });
});

// New words for the Pokémon list's search bar. They work like the game's own words, also
// combined with them: "hundo", "nundo", "hundo&shiny", "!hundo"...
m.game.pokemonFilter('hundo', (p) => !!p && p.ivPct === 100);
m.game.pokemonFilter('nundo', (p) => !!p && p.atk + p.def + p.sta === 0);

// A new button in the Pokéball menu (top list, next to SETTINGS) that opens the Hello screen.
m.ui.mainMenuButton({ label: 'Hello Screen', page: true });

// From a page: open one of the game's own screens.
m.ui.page({
  id: 'search',
  title: 'My best Pokémon',
  label: 'My best Pokémon',
  build(ui) {
    ui.section('Pokémon list').button('Open my Pokémon', () => m.ui.openGame('pokemon'));
    ui.note('In the search bar, type hundo (100% IV) or nundo (0% IV).');
  }
});

m.onEnable(() => m.log('enabled'));
m.onDisable(() => m.log('disabled'));
