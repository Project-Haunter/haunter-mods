// New Raid UI & Topper: the new battle topper and the social planner's nearby menu and RSVP tab.
// Like the original module, these are forced off while the switch is off (the hooks always run),
// except SocialPlannerEnabled, which is only forced on.
const { readString } = m.il2cpp;
const TOPPER_GATES = new Set(['MICHELIN_MAP_NEW_BATTLE_TOPPER_FEATURE_GATE', 'MICHELIN_MAP_NEW_TOPDOWN_BATTLE_TOPPER_FEATURE_GATE']);
const flag = () => native.ptr(m.active() ? 1 : 0);

m.hook({ class: 'Niantic.Holoholo.CodeGateService', method: 'GetFeatureStatus', args: 2, rva: 0x941e404 }, { // CodeGateService.GetFeatureStatus(gate, subGate)
  enter(args) {
    this.mine = false;
    try { this.mine = TOPPER_GATES.has(readString(args[1])) && !readString(args[2]); } catch (_) {}
  },
  leave(retval) { if (this.mine) retval.replace(flag()); }
}, { always: true, name: 'CodeGateService.GetFeatureStatus' });

for (const [rva, name] of [
  [{ class: 'Niantic.Holoholo.Gym.RaidTopperPresentation', method: 'IsNewBattleTopperEnabled', args: 1, rva: 0xb07a120 }, 'RaidTopperPresentation.IsNewBattleTopperEnabled'],
  [{ class: 'Niantic.Holoholo.SocialPlanner.SocialPlannerService', method: 'get_NewNearbyMenuEnabled', args: 0, rva: 0xaf3abc0 }, 'SocialPlannerService.get_NewNearbyMenuEnabled'],
  [{ class: 'Niantic.Holoholo.SocialPlanner.SocialPlannerService', method: 'get_NearbyRsvpTabEnabled', args: 0, rva: 0xaf3ace8 }, 'SocialPlannerService.get_NearbyRsvpTabEnabled']
]) {
  m.hook(rva, { leave(retval) { retval.replace(flag()); } }, { always: true, name });
}
m.hook({ class: 'Niantic.Holoholo.SocialPlanner.SocialPlannerService', method: 'get_SocialPlannerEnabled', args: 0, rva: 0xaf3a5b0 }, { leave(retval) { retval.replace(native.ptr(1)); } }, { name: 'SocialPlannerService.get_SocialPlannerEnabled' });
