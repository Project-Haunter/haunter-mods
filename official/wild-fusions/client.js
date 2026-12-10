// wild-fusions: the game's "Oh?" reveal when a caught fused Pokémon splits back (server.py).
//
// The game plays its disguise reveal (Ditto, Zorua) only when the encountered species differs
// from the caught one. The core adapter haunter-mega-oh.js forces it for wild Megas (temporary
// evolution 0 after the catch); this does the same when only the form changed: the server sends
// the encounter's display fused and the caught one in its normal form.
//
// EncounterCaptureState MoveNext, at the compare of the encounter's species (W11) with the
// revealed one (W12): X9 = CatchPokemonOutProto (+0x40 PokemonDisplay = caught, +0x48
// DisplayPokemonDisplay = encountered), X8 + 0x10 = the species the branch reads.
// PokemonDisplayProto.Form is at +0x1C (dump 0.439.0).
// Both sit inside the capture coroutine (obfuscated nested class): found by their bytes, which
// end before the hooked instruction (haunter-mega-oh.js hooks the same two places).
const CMP = { class: 'Niantic.Holoholo.Encounter.EncounterCaptureState+*', method: 'MoveNext', params: [],
  pattern: '0b 11 40 b9 2c 35 40 b9', at: 8, scan: 0x3f00, rva: 0xABF9870 };       // the species compare
const RESTORE = { class: 'Niantic.Holoholo.Encounter.EncounterCaptureState+*', method: 'MoveNext', params: [],
  pattern: 'e8 17 9f 1a 28 01 08 4a', at: 12, scan: 0x3f00, rva: 0xABF9954 };      // first instruction of the reveal branch
const FORM = 0x1C;
const FUSED = new Set([2718, 2719, 147, 148]);   // Necrozma Dusk Mane / Dawn Wings, Kyurem Black / White

let pending = null;
m.hook(CMP, function () {
  const c = this.context;
  const encId = c.x11.toInt32();
  if (encId <= 0 || encId !== c.x12.toInt32() || c.x9.isNull()) return;
  const caught = c.x9.add(0x40).readPointer();
  const encountered = c.x9.add(0x48).readPointer();
  if (caught.isNull() || encountered.isNull()) return;
  const before = encountered.add(FORM).readS32();
  const after = caught.add(FORM).readS32();
  if (!FUSED.has(before) || before === after) return;
  // Make the compare fail (species 0) so the reveal runs; the species is put back right after.
  const field = c.x8.add(0x10);
  pending = { field, value: encId };
  field.writeS32(0);
  c.x11 = native.ptr(0);
}, { name: 'fusion reveal (compare)' });

m.hook(RESTORE, function () {
  if (!pending) return;
  m.log('fusion reveal played');
  try { pending.field.writeS32(pending.value); } finally { pending = null; }
}, { name: 'fusion reveal (restore)' });

m.i18n({
  en: { split: 'The fusion came apart! +{candy} candy' },
  fr: { split: 'La fusion s\'est séparée ! +{candy} bonbons' }
});
m.server.on('split', (d) => m.ui.toast(m.t('split', { candy: d.candy })));
