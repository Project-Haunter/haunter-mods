// example-sdk5: a tour of the HDK 4-5 features (Haunter HDK 5). Copy what you need.
// The server part (server.py) counts today's catches and sends a "caught" event to the client.

// ---- Languages: m.lang is the device language; m.t picks the text (English as fallback).
m.i18n({
  en: {
    title: 'HDK 5 tour', today: 'Catches today: {n} / {goal}', tip: 'Tip', best: 'Best catch: {cp} CP',
    none: 'No catch saved yet', refresh: 'Refresh', reset: 'Forget my best catch', caught: '{cheer}! {n} today',
    goal: 'Daily goal reached!', scene: 'Scene'
  },
  fr: {
    title: 'Visite du HDK 5', today: 'Captures du jour : {n} / {goal}', tip: 'Astuce', best: 'Meilleure capture : {cp} PC',
    none: 'Aucune capture enregistrée', refresh: 'Actualiser', reset: 'Oublier ma meilleure capture', caught: '{cheer} ! {n} aujourd\'hui',
    goal: 'Objectif du jour atteint !', scene: 'Scène'
  }
});

// ---- Files from assets/ (sent with the mod by the server).
const tips = m.assets.json('tips.json');
const tipList = tips[m.lang.split('-')[0]] || tips.en;

let today = null;      // from the server route
let best = null;       // from m.cloud (saved on the server, follows the player)
let scene = '';
let lastEncounter = null;

// ---- A page in the Project Haunter menu. Its settings page (mod.json "client.settings") is
// made by the HDK; m.settings.get reads the player's choices.
m.ui.page({
  title: m.t('title'),
  build(ui) {
    const goal = m.settings.get('goal');
    const main = ui.section(m.t('title'));
    main.text(today === null ? '...' : m.t('today', { n: today, goal }));
    main.text(best ? m.t('best', { cp: best.cp }) + (m.settings.get('style') === 'long' ? ' (#' + best.species + ', ' + best.ivPct + '%)' : '') : m.t('none'));
    main.button(m.t('refresh'), () => load());
    if (best) main.button(m.t('reset'), () => m.run(async () => { await m.cloud.delete('best'); best = null; m.ui.refresh(); }));
    ui.section(m.t('tip')).text(tipList[Math.floor(Date.now() / 86400000) % tipList.length]);
    if (scene) ui.note(m.t('scene') + ': ' + scene);
  }
});

function load() {
  return m.run(async () => {
    today = (await m.server.get('today')).catches;   // GET /mods/example-sdk5/today
    best = await m.cloud.get('best', null);
    m.ui.refresh();
  });
}
m.onEnable(load);

// ---- Events from the server part (api.notify in server.py).
m.server.on('caught', (data) => {
  today = data.today;
  if (m.settings.get('toasts')) m.ui.toast(m.t('caught', { cheer: data.cheer, n: data.today }));
  if (data.today === m.settings.get('goal')) m.ui.toast(m.t('goal'));
  m.ui.refresh();
});

// ---- Core events: the encountered Pokémon, then the catch result (server responses).
m.on('encounter.pokemon', (p) => { lastEncounter = p; });
m.on('catch', (res) => {
  if (res.Status !== 'CatchSuccess' || !lastEncounter) return;
  const p = lastEncounter;
  if (!best || p.cp > best.cp) {
    best = { cp: p.cp, species: p.species, ivPct: p.ivPct };
    m.cloud.set('best', best).catch((e) => m.warn('cloud save failed', e.message));
  }
});
m.on('scene', (s) => { scene = s.name; });

// ---- Logs: adb logcat, and with dev mode on, python ops/mod_dev.py logs --mod example-sdk5.
m.log('loaded, language', m.lang, 'settings', m.settings.all());
