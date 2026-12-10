// Shiny Recolor: a shiny look for the species the game ships without a shiny model or icon.
//
// The server can make any Pokémon shiny (the encounter shows the sparkle), but for a few species
// the client has no shiny asset (address `pm<id>.s`) and shows the normal colours. This mod finds
// those species at start (the game's own address check, AddressablePokemon) and gives their
// shiny ones a hue-shifted look with m.textures: 3D model (map, encounter...) and icon.
//
// Admin config: `hue` (degrees, default 150) and `hues` ({ "721": 200 }) per species.

const AP = 'Niantic.PokemonAssets.AddressablePokemon';
const LAST_SPECIES = 1025;
let missing = null;

const valid = (a) => { try { return !!m.type(AP).call('IsAddressValid<UnityEngine.GameObject>', a); } catch (_) { return false; } };

function findMissing() {
  const out = [];
  for (let id = 1; id <= LAST_SPECIES; id++) if (valid('pm' + id) && !valid('pm' + id + '.s')) out.push(id);
  return out;
}

const hueOf = (id) => {
  const per = m.config.hues || {};
  const h = per[id] !== undefined ? per[id] : (m.config.hue !== undefined ? m.config.hue : 150);
  return ((+h % 360) + 360) % 360;
};

// The game's address catalog loads a while after start: wait for Bulbasaur's address.
m.run(async () => {
  await m.waitUntil(() => valid('pm1'));
  missing = findMissing();
  m.log('species without a shiny asset: ' + missing.join(', '));
  for (const id of missing) m.textures.pokemon({ species: id, shiny: true }, { hue: hueOf(id) });
});
