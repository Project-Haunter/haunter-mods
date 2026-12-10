// Advanced Throw: 100% Hit, Guaranteed Curveball, and a guaranteed Excellent / Great / Nice grade.
//   - 100% Hit: the Pokémon never deflects the ball (attacks, dodges) and every hit counts;
//     a throw that physically falls short stays a miss (see below);
//   - a grade also forces a curveball and a bullseye. Priority: Excellent > Great > Nice.
// One mod with five switches: it is active while any of them is on.
const HIT = '__haunterHundredPercentHit';
const CURVE = '__haunterCurveball';
const GRADES = [['__haunterThrowExcellent', 4], ['__haunterThrowGreat', 3], ['__haunterThrowNice', 2]];

// Reticle size per grade, as the float in the high half of AttemptCapture's packed argument.
const RETICLE_BITS = { 4: '0x3D4CCCCD', 3: '0x3ECCCCCD', 2: '0x3F333333' }; // 0.05, 0.40, 0.70
// NormalizedReticleSize written into the CatchPokemonProto sent to the server.
const RETICLE_WIRE = { 4: 1.95, 3: 1.5, 2: 1.15 };

function grade() {
  for (const [key, g] of GRADES) if (m.active(key)) return g;
  return 0;
}
const hit = () => m.active(HIT);
const curve = () => m.active(CURVE);

// The ball's flight stays physics: a throw that falls short (or a Pokémon whose hitbox sits far
// away) really misses. Forcing HitPokemon then made the server catch the Pokémon while the client
// played a miss and stayed on a dead encounter (soft lock). So a real miss stays a miss.
const MISSED = 0x10000;
let missed = false;
let lastProto = null;
let lastProtoMissed = false;

// IEncounterPokemon.get_Invulnerable: the Pokémon never blocks a throw.
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterPokemon', method: 'get_Invulnerable', args: 0, rva: 0xac19a64 }, {
  leave(retval) { if (hit() || grade() > 0) retval.replace(native.ptr(0)); }
}, { name: 'IEncounterPokemon.get_Invulnerable' });

// PokeballThrow.GetGrade
m.hook({ class: 'Niantic.Holoholo.Encounter.PokeballThrow', method: 'GetGrade', args: 1, rva: 0xac71020 }, {
  leave(retval) { const g = grade(); if (g > 0) retval.replace(native.ptr(g)); }
}, { name: 'PokeballThrow.GetGrade' });

// Pokeball.bunh: the throw evaluator. Returns (ballType | reticle << 32) and flags in x1:
// byte 0 = HitBullseye, byte 1 = Spinning, byte 2 = Missed. A ball that falls short is not
// flagged here: the game sends its CatchPokemonProto with HitPokemon 0, handled below.
m.hook({ class: 'Niantic.Holoholo.Encounter.Pokeball', params: ['bool'], returns: 'PokeballThrow', static: false, rva: 0xac601e4 }, {
  leave(retval) {
    const g = grade();
    const flags = this.context.x1.toInt32();
    missed = (flags & MISSED) !== 0;
    if (missed) return;
    if (hit() || g > 0) {
      const ballType = retval.and(native.ptr('0xFFFFFFFF'));
      retval.replace(ballType.or(BigInt((RETICLE_BITS[g] || '0x3F800000') + '00000000')));
      const spinBit = (curve() || g > 0) ? 0x0100 : (flags & 0x0100);
      this.context.x1 = native.ptr(0x000001 | spinBit);
    } else if (curve()) {
      this.context.x1 = this.context.x1.or(native.ptr(0x0100));
    }
  }
}, { name: 'Pokeball.bunh' });

// CatchPokemonProto: what the server receives.
function patchCatchProto(proto) {
  if (!proto || proto.isNull()) return;
  // CalculateSize then InternalWriteTo see the same proto: judge it once, before any change.
  if (lastProto === null || !proto.equals(lastProto)) {
    lastProto = proto;
    lastProtoMissed = missed || proto.add(0x30).readU8() === 0;
  }
  if (lastProtoMissed) return;
  const g = grade();
  if (hit() || g > 0) proto.add(0x30).writeU8(1);     // HitPokemon
  if (curve()) proto.add(0x38).writeDouble(1.0);       // SpinModifier: curveball
  if (g > 0) {
    proto.add(0x20).writeDouble(RETICLE_WIRE[g]);      // NormalizedReticleSize
    proto.add(0x38).writeDouble(1.0);                  // SpinModifier
    proto.add(0x40).writeDouble(1.0);                  // NormalizedHitPosition: bullseye
  } else if (hit()) {
    if (proto.add(0x20).readDouble() <= 0.0) proto.add(0x20).writeDouble(1.0);
    if (proto.add(0x40).readDouble() === 0.0) proto.add(0x40).writeDouble(1.0);
  }
}
m.hook({ class: 'Holoholo.Rpc.CatchPokemonProto', method: 'CalculateSize', args: 0, rva: 0xb2b5aac }, { enter(args) { patchCatchProto(args[0]); } }, { name: 'CatchPokemonProto.CalculateSize' });
m.hook({ class: 'Holoholo.Rpc.CatchPokemonProto', params: ['WriteContext'], returns: 'void', static: false, rva: 0xb2b55ac }, {
  enter(args) {
    patchCatchProto(args[0]);
    m.log('throw sent: 100% hit ' + hit() + ', grade ' + grade() + ', curve ' + curve() +
      (lastProtoMissed ? ' (real miss, left as is)' : ''));
    lastProto = null;
  }
}, { name: 'CatchPokemonProto.InternalWriteTo' });

// EncounterInteractionState.AttemptCapture(x1 = ballType | reticle << 32, x2 = flags)
m.hook({ class: 'Niantic.Holoholo.Encounter.EncounterInteractionState', method: 'AttemptCapture', args: 1, rva: 0xabfe604 }, {
  enter(args) {
    const g = grade();
    if ((args[2].toInt32() & MISSED) !== 0) return;
    if (hit() || g > 0) {
      const spinBit = (curve() || g > 0) ? 0x0100 : (args[2].toInt32() & 0x0100);
      args[2] = native.ptr(0x000001 | spinBit);
      const ballType = args[1].and(native.ptr('0xFFFFFFFF'));
      if (g > 0) {
        args[1] = ballType.or(BigInt(RETICLE_BITS[g] + '00000000'));
      } else if (args[1].shr(32).and(native.ptr('0xFFFFFFFF')).isNull()) {
        args[1] = ballType.or(BigInt('0x3F80000000000000'));
      }
    } else if (curve()) {
      args[2] = args[2].or(native.ptr(0x0100));
    }
  }
}, { name: 'EncounterInteractionState.AttemptCapture' });
