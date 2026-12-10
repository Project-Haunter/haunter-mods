// New Catch Screen: the immersive catch summary, behind IMMERSIVE_CATCH_SUMMARY_FEATURE_GATE.
// The gate is forced either way (on: enabled status, off: disabled), so the screen follows this
// switch whatever the server's code gates say: the hook always runs.
const { readString } = m.il2cpp;
const GATE = 'IMMERSIVE_CATCH_SUMMARY_FEATURE_GATE';
const ENABLED_STATUS = 73026;

m.hook({ class: 'Niantic.Holoholo.CodeGateService', method: 'GetFeatureStatus', args: 2, rva: 0x941e404 }, { // CodeGateService.GetFeatureStatus(gate, subGate)
  enter(args) {
    this.mine = false;
    try { this.mine = readString(args[1]) === GATE && !readString(args[2]); } catch (_) {}
  },
  leave(retval) {
    if (this.mine) retval.replace(native.ptr(m.active() ? ENABLED_STATUS : 0));
  }
}, { always: true, name: 'CodeGateService.GetFeatureStatus' });
