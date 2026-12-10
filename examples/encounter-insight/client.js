// Encounter Insight: during an encounter, a toast with what only the server knows: is this
// species missing from your Pokédex, does this one beat your best IV, how many trainers of the
// server own one. Delivered by the server (signed bundle): no APK update needed.
let pending = null;   // { text, isError, untilMs } waiting for the encounter screen
let requestId = 0;

m.on('encounter.pokemon', (p) => {
  if (!p || !(p.species > 0)) return;
  const id = ++requestId;
  pending = null;
  const query = '?species=' + p.species + '&iv=' + p.ivPct + '&shiny=' + (p.shiny ? 1 : 0);
  m.http.get('/mods/encounter-insight/insight' + query, (err, status, text) => {
    if (id !== requestId) return; // a newer encounter started meanwhile
    if (err || status !== 200 || !text) { m.log('insight unavailable: ' + (err || 'HTTP ' + status)); return; }
    let doc;
    try { doc = JSON.parse(text); } catch (_) { return; }
    if (!doc || typeof doc.message !== 'string') return;
    // Shown once the encounter screen can take a toast (the intro may still be playing).
    pending = { text: doc.message, isError: false, untilMs: Date.now() + 15000 };
    m.log('species ' + p.species + ' (' + doc.tone + '): ' + doc.message.replace('\n', ' / '));
  });
});

m.tick(() => {
  if (!pending) return;
  if (Date.now() > pending.untilMs) { pending = null; return; }
  if (globalThis.__haunterInEncounter !== true) return;
  if (m.ui.encounterToast(pending.text, pending.isError)) pending = null;
});

m.on('encounter.end', () => { pending = null; requestId++; }, { always: true });
m.onDisable(() => { pending = null; });
