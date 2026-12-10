// Instant Spin: the PokéStop / gym photo disc spins by itself as soon as it opens.
const canSpin = m.native({ class: 'Niantic.Holoholo.Map.BasePoiSpinner', method: 'get_CanSpin', args: 0, rva: 0x9f5596c }, 'bool', ['pointer', 'pointer']);       // BasePoiSpinner.CanSpin
const spin = m.native({ class: 'Niantic.Holoholo.Map.BasePoiSpinner', method: 'Spin', args: 1, rva: 0x9f57104 }, 'void', ['pointer', 'float', 'pointer']); // BasePoiSpinner.Spin(velocity)
let pending = native.ptr(0);
let spinAtMs = 0;

m.hook({ class: 'Niantic.Holoholo.Map.BasePoiSpinner', method: 'Initialize', args: 1, rva: 0x9f55aa8 }, { // BasePoiSpinner.Initialize
  enter(args) { this.self = args[0]; },
  leave() {
    if (this.self.isNull()) return;
    pending = this.self;
    spinAtMs = Date.now() + 260; // let the disc finish its own setup
  }
}, { name: 'BasePoiSpinner.Initialize' });
m.hook({ class: 'Niantic.Holoholo.Map.BasePoiSpinner', method: 'Cleanup', args: 0, rva: 0x9f5616c }, { // BasePoiSpinner.Cleanup
  enter(args) { if (!pending.isNull() && args[0].equals(pending)) pending = native.ptr(0); }
}, { always: true, name: 'BasePoiSpinner.Cleanup' });

// Spun from the main-thread tick, never from the hook or a timer.
m.tick(() => {
  if (pending.isNull() || Date.now() < spinAtMs) return;
  const spinner = pending;
  pending = native.ptr(0);
  if (canSpin(spinner, native.ptr(0))) {
    spin(spinner, 600.0, native.ptr(0));
    m.log('photo disc spun');
  }
});
m.onDisable(() => { pending = native.ptr(0); });
