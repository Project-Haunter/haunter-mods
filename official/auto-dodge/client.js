// Auto Dodge: in raids and gyms, dodges every enemy attack (fast and charged).
const { api, getClass } = m.il2cpp;
const className = api('class_get_name', 'pointer', ['pointer']);
const tryDodge = m.native({ class: 'Niantic.Holoholo.Battle.BattleFrameObservableService', method: 'TryDodge', args: 0, rva: 0xadda35c }, 'bool', ['pointer', 'pointer']); // BattleFrameObservableService.TryDodge
let battleService = native.ptr(0);
let lastDodgeMs = 0;

// The battle service is tracked even while off, so the switch works mid-battle.
function track(args) { if (!args[0].isNull()) battleService = args[0]; }
m.hook({ class: 'Niantic.Holoholo.Battle.BattleFrameObservableService', method: 'Update', args: 0, rva: 0xadd4854 }, { enter: track }, { always: true, name: 'BattleFrameObservableService.Update' });
m.hook({ class: 'Niantic.Holoholo.Battle.BattleFrameObservableService', method: 'TryAttack', args: 0, rva: 0xadd9c4c }, { enter: track }, { always: true, name: 'BattleFrameObservableService.TryAttack' });

function onAttack(args) {
  const attacker = args[0];
  if (battleService.isNull() || attacker.isNull()) return;
  try {
    if (className(getClass(attacker)).readUtf8() !== 'EnemyBattlePokemon') return;
  } catch (_) { return; }
  const now = Date.now();
  if (now - lastDodgeMs < 650) return;
  lastDodgeMs = now;
  tryDodge(battleService, native.ptr(0));
  m.log('dodged an enemy attack');
}
m.hook({ class: 'Niantic.Holoholo.Battle.BattlePokemon', method: 'SignalAttack', args: 1, rva: 0xadfe974 }, { enter: onAttack }, { name: 'BattlePokemon.SignalAttack' });
m.hook({ class: 'Niantic.Holoholo.Battle.BattlePokemon', method: 'SpecialAttack', args: 2, rva: 0xadfeb28 }, { enter: onAttack }, { name: 'BattlePokemon.SpecialAttack' });
