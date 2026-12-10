// Shiny Scan: shinies show on the map only while this switch is on. Off, wild shinies stay
// hidden until the encounter, as in the real game.
//
// Uses the 0.439.0 field offsets (protobufs expose fields, not get_/set_ properties) and keeps
// every shiny WildMapPokemon pinned, so a switch change updates the map models at once.
const { call, method, getClass } = m.il2cpp;
const setModelShiny = m.native({ class: 'Niantic.PokemonAssets.PokemonModel', method: 'set_IsShiny', args: 1, rva: 0xc7102ec }, 'void', ['pointer', 'bool', 'pointer']); // PokemonModel.set_IsShiny
const shinies = new Map(); // mapMon address -> { mapMon, disp, handles }
const ZORUA = 570;         // Zorua keeps its shiny-buddy disguise

function drop(k) {
  const entry = shinies.get(k);
  if (!entry) return;
  shinies.delete(k);
  for (const h of entry.handles) if (h) m.unpin(h);
}
function destroyed(mapMon) {
  try { return mapMon.add(0x240).readU8() !== 0; } catch (_) { return true; } // MapPokemon.<Destroyed>k__BackingField
}
function prune() {
  for (const [k, entry] of Array.from(shinies.entries())) if (destroyed(entry.mapMon)) drop(k);
  while (shinies.size >= 256) drop(shinies.keys().next().value);
}
function setDispShiny(disp, on) {
  try { if (disp && !disp.isNull()) disp.add(0x18).writeU8(on ? 1 : 0); } catch (_) {} // PokemonDisplayProto.Shiny
}
function applyModelShiny(mapMon, on) {
  try {
    const holoChar = mapMon.add(0x198).readPointer(); // MapPokemon.holoCharacter
    if (holoChar.isNull()) return;
    const model = holoChar.add(0x250).readPointer(); // HoloCharacter.<PokemonModel>k__BackingField
    if (model.isNull()) return;
    // Through runtime_invoke: a managed exception (model already torn down) comes back here.
    try {
      const flag = native.mem.alloc(4); flag.writeU8(on ? 1 : 0);
      call(method(getClass(model), 'set_IsShiny', 1), model, [flag]);
    } catch (e) {
      if (String(e.message).indexOf('Managed ') === 0) return;
      setModelShiny(model, on ? 1 : 0, native.ptr(0));
    }
  } catch (_) {}
}

function onWildInit(mapMon, pokemon) {
  if (!mapMon || mapMon.isNull() || !pokemon || pokemon.isNull()) return;
  try {
    const species = pokemon.add(0x28).readS32(); // PokemonProto.pokemonId_
    if (species === ZORUA) return;
    const disp = pokemon.add(0xd8).readPointer(); // PokemonProto.pokemonDisplay_
    if (disp.isNull() || disp.add(0x18).readU8() === 0) return;
    const k = mapMon.toString();
    drop(k);
    if (shinies.size >= 256) prune();
    shinies.set(k, { mapMon, disp, handles: [m.pin(mapMon), m.pin(disp)] });
    if (m.active()) {
      m.log('SHINY on the map, species ' + species);
    } else {
      setDispShiny(disp, false);
      m.log('map shiny hidden (scan off), species ' + species);
    }
  } catch (e) {
    m.log('init note: ' + e);
  }
}

// Always: with the scan off these hooks are what hides the shinies.
m.hook({ class: 'Niantic.Holoholo.Map.WildMapPokemon', method: 'Initialize', params: ['WildPokemonProto'], rva: 0x9efcb34 }, { // WildMapPokemon.Initialize(WildPokemonProto)
  enter(args) {
    try { if (!args[1].isNull()) onWildInit(args[0], args[1].add(0x38).readPointer()); } catch (_) {} // WildPokemonProto.Pokemon
  }
}, { always: true, name: 'WildMapPokemon.Initialize(proto)' });
m.hook({ class: 'Niantic.Holoholo.Map.WildMapPokemon', method: 'Initialize', params: ['WildMapPokemon.Data'], rva: 0x9efd4c4 }, { // WildMapPokemon.Initialize(WildMapPokemon.Data)
  enter(args) {
    try { if (!args[1].isNull()) onWildInit(args[0], args[1].add(0x10).readPointer()); } catch (_) {} // Data.PokemonProto
  }
}, { always: true, name: 'WildMapPokemon.Initialize(data)' });
m.hook({ class: 'Niantic.Holoholo.Map.WildMapPokemon', method: 'HandleDestroy', args: 0, rva: 0x9eff420 }, { // WildMapPokemon.HandleDestroy
  enter(args) { if (!args[0].isNull()) drop(args[0].toString()); }
}, { always: true, name: 'WildMapPokemon.HandleDestroy' });

// Switch changes (menu or launcher hot swap) arrive on the main thread: update the map now.
function refresh(on) {
  let updated = 0;
  for (const [k, entry] of Array.from(shinies.entries())) {
    if (destroyed(entry.mapMon)) { drop(k); continue; }
    setDispShiny(entry.disp, on);
    applyModelShiny(entry.mapMon, on);
    updated++;
  }
  m.log('map refresh: scan ' + (on ? 'on' : 'off') + ', ' + updated + ' shiny(s) updated');
}
m.onEnable(() => refresh(true));
m.onDisable(() => refresh(false));
