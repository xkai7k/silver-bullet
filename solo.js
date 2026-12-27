// The songs in a window that stands on its own. The very same player as the app's (tunes.js), in a page and a process of its own: whatever the
// app is doing (paused for a game, busy, stuck), this goes on. What the player asks of the app's page is answered here; what changes is sent to
// the app, which keeps the data (solohost.js and the "In a window that stands on its own" part of tunes.js are the other side).
let data = null; window.SOLO = true;
const inElectron = !!window.api, pv = window.api ? { ...window.api } : { log: console.log };
pv.log = ((f) => (m) => f?.('songs window: ' + m))(window.api?.log);
window.keepAwake = (f) => f; window.SB_PAUSED = () => '';
window.LOC = (l) => (data?.settings?.lang === 'en' ? String(l).replace(/^ar(-SA)?/, 'en-GB') : l); window.DTF = (l, o) => ({ format: (d) => new Intl.DateTimeFormat(window.LOC(l), o).format(d) });
window.addEventListener('error', (e) => pv.log(`error: ${e.message} @${String(e.filename).split('/').pop()}:${e.lineno}`)); window.addEventListener('unhandledrejection', (e) => { if (/ERR_ABORTED|\(-3\)/.test(String(e.reason?.message || e.reason))) return e.preventDefault(); pv.log(`rejection: ${e.reason?.stack || e.reason}`); });

// what changed goes to the app, the parts that changed only
const KEYS = ['tunes', 'ytLists', 'spLists', 'tunesYear'], sent = {}; let saveT = 0;
window.soloFlush = () => { clearTimeout(saveT); saveT = 0; const o = {}; for (const k of KEYS) { const j = JSON.stringify(data[k] ?? null); if (j !== sent[k]) { sent[k] = j; o[k] = data[k]; } } const p = JSON.stringify(data.settings.panes ?? null); if (p !== sent.panes) { sent.panes = p; o.panes = data.settings.panes; } if (Object.keys(o).length) pv.soloSave(JSON.parse(JSON.stringify(o))); };
function save() { if (!saveT) saveT = setTimeout(window.soloFlush, 400); }
window.addEventListener('pagehide', () => { if (data) window.soloFlush(); });
{ const keep = ytStat; ytStat = (c) => { keep(c); pv.soloTell('stat', { v: c.v, t: c.t, a: c.a, th: c.th, d: c.d, sec: c.sec }); }; } // (counted by the app; here only for what's shown)

// the app's things the player speaks to
const musicNow = () => ({ ...MUSIC.find((m) => m.id === 'sb'), id: 'sb' }), currentPageId = 'music', spPop = { hidden: true }; let musWv = null, musWant = '';
const musHost = document.createElement('div'); musHost.id = 'musHost'; musHost.className = 'away'; document.body.append(musHost);
const musTell = () => { let id = 0; try { id = musWv?.getWebContentsId() || 0; } catch {} return pv.musicSet({ kind: 'web', native: true, match: 'Silver Bullet', proc: '' }, id); };
const musPlace = () => {}, pushRemote = () => {}, renderPage = () => {}, goPage = () => {}, pickMusic = () => { pv.soloTell('pick'); }, openMusicApp = () => {}, page = () => null;
window.Music = { pauseForApp: () => pv.soloTell('quiet') };
window.POP = { has: (n) => n === 'songs', win: () => window, q: () => null, qa: () => [], doc: () => document, done: () => pv.soloCmd('bye'), grab() {}, full() {} };
window.Covers = { open(o) { pv.pickFile('image').then((f) => { if (f) { o.pick(f); toast('تغيّر الغلاف'); } }); } };

// what goes on here, told to the app (the bar at its top, the phone, Discord and the logo by the clock read it there)
let tellK = '', tellP = { p: 0, t: 0 }, tellT = 0;
const tellState = () => { tellT = 0; const s = window.Tunes?.state(); if (!s) return; const b = window.Tunes.bar(), c = s.cur, o = { st: { on: s.on, wait: s.wait, ad: s.ad, skip: s.skip, pos: s.pos, dur: s.dur }, cur: c ? { v: c.v || '', t: c.t, a: c.a, th: c.th || c.cv || '', al: c.al || '', d: c.d || 0, ...(c.u ? { u: c.u } : {}), ...(c.o ? { o: c.o } : {}) } : null, next: b.next, rate: s.rate || 1 };
  const k = JSON.stringify([o.st.on, o.st.wait, o.st.ad, Math.round(o.st.dur), o.cur, o.next, o.rate, b.shuffle, b.rep, b.liked]), due = tellP.p + (o.st.on && !o.st.wait ? (Date.now() - tellP.t) / 1000 * o.rate : 0); if (k === tellK && Math.abs(due - o.st.pos) < 1.5) return; tellK = k; tellP = { p: o.st.pos, t: Date.now() }; window.soloFlush(); pv.soloState(o); };
window.dcSong = () => { if (!tellT) tellT = setTimeout(tellState, 120); }; const pollSpotify = window.dcSong;

const dress = (l) => { if (!l) return; const B = document.body, H = document.documentElement; B.dataset.theme = l.theme || 'glass'; B.className = `pop-win pop-songs ${l.cls || ''}`; B.style.cssText = l.css || ''; H.style.cssText = l.html || ''; H.dir = l.dir || 'rtl'; H.lang = l.lang || 'ar'; const t = document.querySelector('.tn'); if (t) t.dir = H.dir; };
pv.onSoloCmd?.((k, v) => { if (k === 'look') { dress(v); window.Look?.songs(); } else if (k === 'patch') { Object.assign(data.tunes, v); save(); window.Look?.songs(); window.SongKeys?.sync(); window.Tunes?.skin(); } else if (k === 'fonts') { data.settings.fonts = v; window.Look?.songs(); } });

(async () => {
  const r = await pv.soloAsk?.().catch(() => null); if (!r?.data) return pv.log('nothing to open with');
  data = r.data; const o = data.resume || (r.state?.cur ? { play: r.state.st.on, pos: r.state.st.pos } : {}); delete data.resume; dress(data.look); for (const k of KEYS) sent[k] = JSON.stringify(data[k] ?? null); sent.panes = JSON.stringify(data.settings.panes ?? null);
  if (o.q) { try { localStorage.setItem('sb-tunes', JSON.stringify({ q: o.q, i: o.i, pos: Math.floor(o.pos || 0), c: 2 })); } catch {} }
  for (const f of ['tunes.js', 'panes.js', 'songkeys.js', 'customize.js', 'i18n.js']) await new Promise((ok) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => { pv.log(f + ' did not load'); ok(); }; document.body.append(s); });
  window.Tunes.solo(o);
})();
