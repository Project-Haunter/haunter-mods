// Shiny Recolor: a shiny look for the species the game ships without a shiny model or icon.
//
// The server can make any Pokémon shiny (the encounter shows the sparkle), but for a few species
// the client has no shiny asset (address `pm<id>.s`) and shows the normal colours. This mod finds
// those species at start (the game's own address check, AddressablePokemon) and gives their
// shiny ones a shiny look with m.textures: 3D model (map, encounter...) and icon.
//
// The look: a species with a palette in `palettes` gets its real shiny colours. A palette is a
// list of [r, g, b, dr, dg, db]: a colour of the normal Pokémon and the shift its shiny makes
// there (measured on the main series' normal / shiny textures). Each texel moves by the shift
// of the palette colours near it; colours far from all of them stay as they are.
// Other species get a hue shift.
//
// Admin config: `hue` (degrees, default 150), `hues` ({ "721": 200 }: a hue for that species,
// before its palette) and `palettes` ({ "721": [[240, 202, 114, -21, -91, 61], ...] }).

const AP = 'Niantic.PokemonAssets.AddressablePokemon';
const LAST_SPECIES = 1025;
const SIGMA = 40;                       // colour distance (0-255 RGB) a palette colour reaches
const FLOOR = Math.exp(-2);             // weight of "no change": past ~2 sigma, colours stay
let missing = null;

const valid = (a) => { try { return !!m.type(AP).call('IsAddressValid<UnityEngine.GameObject>', a); } catch (_) { return false; } };

// Species the game only has as forms (no plain pm<id>): one form's address stands for them.
const FORM_ONLY = { 720: 'fCONFINED', 892: 'fSINGLE_STRIKE' };

function findMissing() {
  const out = [];
  for (let id = 1; id <= LAST_SPECIES; id++) {
    const f = FORM_ONLY[id];
    const has = f ? valid('pm' + id + '.' + f) : valid('pm' + id);
    const shiny = valid('pm' + id + (f ? '.' + f : '') + '.s');
    if (has && !shiny) out.push(id);
  }
  return out;
}

// A species with real shiny assets served by Ported models is left to it.
const takenElsewhere = (id) => !!(globalThis.__haunterPortedShiny && globalThis.__haunterPortedShiny.has(id));

const hueOf = (id) => {
  const per = m.config.hues || {};
  const h = per[id] !== undefined ? per[id] : (m.config.hue !== undefined ? m.config.hue : 150);
  return ((+h % 360) + 360) % 360;
};

// look.pixels for a palette. The shift depends on the colour only: it is computed once per
// 5-bit colour (32768 cells) and reused for every texel of that colour.
function paletteLook(pal) {
  const cache = new Int16Array(32768 * 3);
  const done = new Uint8Array(32768);
  const k2 = 2 * SIGMA * SIGMA;
  const shift = (cell, r, g, b) => {
    let w0 = FLOOR, dr = 0, dg = 0, db = 0;
    for (const p of pal) {
      const d = (r - p[0]) ** 2 + (g - p[1]) ** 2 + (b - p[2]) ** 2;
      const w = Math.exp(-d / k2);
      w0 += w; dr += w * p[3]; dg += w * p[4]; db += w * p[5];
    }
    cache[cell * 3] = Math.round(dr / w0);
    cache[cell * 3 + 1] = Math.round(dg / w0);
    cache[cell * 3 + 2] = Math.round(db / w0);
    done[cell] = 1;
  };
  return {
    pixels(a) {
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] === 0) continue;
        const r = a[i], g = a[i + 1], b = a[i + 2];
        const cell = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        if (!done[cell]) shift(cell, (r & ~7) + 4, (g & ~7) + 4, (b & ~7) + 4);
        a[i] = Math.max(0, Math.min(255, r + cache[cell * 3]));
        a[i + 1] = Math.max(0, Math.min(255, g + cache[cell * 3 + 1]));
        a[i + 2] = Math.max(0, Math.min(255, b + cache[cell * 3 + 2]));
      }
    },
  };
}

function lookOf(id) {
  if ((m.config.hues || {})[id] !== undefined) return { hue: hueOf(id) };
  const pal = (m.config.palettes || {})[id];
  return Array.isArray(pal) && pal.length ? paletteLook(pal) : { hue: hueOf(id) };
}

// The game's address catalog loads a while after start: wait for Bulbasaur's address.
m.run(async () => {
  await m.waitUntil(() => valid('pm1'));
  missing = findMissing();
  m.log('species without a shiny asset: ' + missing.join(', '));
  for (const id of missing) m.textures.pokemon({ species: id, shiny: true, test: () => !takenElsewhere(id) }, lookOf(id));
});
