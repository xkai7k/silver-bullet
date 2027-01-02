// The songs player: search, shelves, your lists, a queue, lyrics and the clip, all inside the app (no other program opens).
// It's one piece of the page that moves: the whole music page, or a panel that slides in from the right over any page.
(() => {
  const I = (d, fill) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' fill="currentColor" stroke="none"' : ''}>${d}</svg>`;
  const IC = {
    link: I('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'),
    fx: I('<path d="M5 9v6M9.500 5v14M14.500 8v8M19 10.500v3"/>'), gift: I('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7.500 6 8 4.700 8.800 3 11.500 4 12 7.500c.500-3.500 3.200-4.500 4-2.800.500 1.300-1 2.800-4 2.800z"/>'),
    play: I('<path d="M8 5v14l11-7z"/>', 1), pause: I('<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>', 1), next: I('<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>', 1), prev: I('<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', 1),
    shuffle: I('<path d="M4 7h3.500c5 0 5 10 10 10H20M4 17h3.500c1.700 0 2.800-1.200 3.700-2.600M13.300 9.300C14.200 8 15.500 7 17.500 7H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>'),
    repeat: I('<path d="M5 12V9.500A2.500 2.500 0 0 1 7.500 7H19M16.500 4.500L19 7l-2.500 2.500M19 12v2.500a2.500 2.500 0 0 1-2.500 2.500H5M7.500 14.500L5 17l2.500 2.500"/>'),
    heart: I('<path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>'), dots: I('<circle cx="6" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="18" cy="12" r="1.600"/>', 1),
    vol: I('<path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.200a4 4 0 0 1 0 5.600M17.800 7a7 7 0 0 1 0 10"/>'), search: I('<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'),
    back: I('<path d="M5 12h14M13 6l6 6-6 6"/>'), clip: I('<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="M10.500 9.500v5l4-2.500z" fill="currentColor"/>'), full: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), moon: I('<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>'), note: I('<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'),
    out: I('<path d="M13 5h6v6M19 5l-8 8M11 6H6v12h12v-5"/>'), win: I('<rect x="3.500" y="8" width="12.500" height="11.500" rx="2"/><path d="M8.500 8V6.500a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2H16M3.500 11.500H16"/>'), paint: I('<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.300 0 1.900-.900 1.600-2-.400-1.500.400-2.600 1.900-2.600h1.900c1.900 0 3.100-1.300 3.100-3.200 0-5-3.800-9.200-8.500-9.200z"/><circle cx="8" cy="10" r="1.100" fill="currentColor"/><circle cx="12" cy="7.600" r="1.100" fill="currentColor"/><circle cx="16" cy="10" r="1.100" fill="currentColor"/>'),
    smart: I('<path d="M10 4l1.700 4.800L16.500 10.500l-4.800 1.700L10 17l-1.700-4.800L3.500 10.500l4.800-1.700zM18 14.500l.900 2.100 2.100.900-2.100.900-.900 2.100-.900-2.100-2.100-.900 2.100-.900z"/>'), radio: I('<circle cx="12" cy="12" r="2"/><path d="M8 16a5.600 5.600 0 0 1 0-8M16 8a5.600 5.600 0 0 1 0 8M5.200 18.800a9.600 9.600 0 0 1 0-13.600M18.800 5.200a9.600 9.600 0 0 1 0 13.600"/>'), pick: I('<path d="M4 7l1.500 1.500L8.500 5.500M4 16l1.500 1.500 3-3M12 7h8M12 16h8"/>'), tune: I('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'),
    home: I('<path d="M4 11l8-6.500 8 6.500v8.500h-5.500V14h-5v5.500H4z"/>'), lib: I('<path d="M5 5v14M9 5v14M13 5.500l5.500 13.500"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), big: I('<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M14 5v14"/>'),
  };
  const MOODS = [['خليجي', 'خليجي'], ['عربي', 'اغاني عربية'], ['شيلات', 'شيلات'], ['أجنبي', 'top hits'], ['راب', 'rap hits'], ['أنمي', 'anime songs'], ['ألعاب', 'video game soundtrack'], ['تركيز', 'focus music'], ['هادي', 'chill'], ['جيم', 'workout'], ['سواقة', 'driving songs'], ['قديم', 'طرب قديم'], ['جاز', 'jazz'], ['روك', 'rock classics'], ['كيبوب', 'kpop hits']];
  const here = () => root.ownerDocument.body; // (the page can be out in a window of its own: see popSongs)
  const on = () => typeof data !== 'undefined' && !!data && musicNow()?.id === 'sb';
  const D = () => (data.tunes ||= { liked: [], recent: [], vol: 70, more: true });
  const slim = (x) => ({ v: x.v || '', t: String(x.t || '').slice(0, 160), a: String(x.a || '').slice(0, 100), d: x.d || 0, th: x.th || '', ...(x.cv && !x.v ? { cv: x.cv } : {}), ...(x.u ? { u: x.u } : {}), ...(x.o ? { o: x.o } : {}), ...(x.vid ? { vid: 1 } : {}), ...(x.clip !== undefined ? { clip: x.clip } : {}), ...(x.m ? { m: x.m } : {}) });
  const hasClip = (c) => !!c && !!(c.vid || c.clip), playV = (c) => (clip && !bg && !c.vid && c.clip ? c.clip : c.v); // (as a background the clip is only a picture: what you hear is always the song itself)
  const same = (a, b) => !!a && !!b && (a.v && b.v ? a.v === b.v : a.t === b.t && a.a === b.a);
  const ask = async (what, o = {}) => { const r = await pv.songs(what, { ...o, lang: data.settings.lang || 'ar' }).catch(() => null); return r?.ok ? r.r : null; };
  const time = (s) => (s ? fmtClock(s) : '');
  const num = (n) => cnt(n, 'أغنية');

  // ---------- The queue and what's playing ----------
  let Q = [], qi = -1, st = { on: false, pos: 0, dur: 0, at: 0, wait: false, ad: false, skip: false }, wv = null, ready = false, bad = 0, resumeAt = 0, seq = 0, heard = 0, heardAt = 0, sleep = null, idleT = 0;
  try { const s = JSON.parse(localStorage.getItem('sb-tunes') || 'null'); if (s?.q?.length) { Q = s.c === 2 ? s.q : s.q.map(({ clip: _c, ...x }) => x); qi = Math.min(s.i || 0, Q.length - 1); resumeAt = s.pos || 0; st.pos = resumeAt; st.dur = Q[qi]?.d || 0; } } catch {}
  const reclip = () => { const T = typeof data !== 'undefined' && data?.tunes; if (!T || T.clipV === 2) return; for (const l of [T.liked, T.recent, ...(data.ytLists || []).map((x) => x.tracks)]) for (const x of l || []) delete x.clip; T.clipV = 2; save(); }; // clips chosen before the choice was careful (a remix, an "8D" copy): looked up again
  let away = false; // the songs are in a window that stands on its own (solo.js): here is only a picture of what goes on there
  let rate = 1, ab = null, abOf = null, pip = false, pipAt = 0, bg = null, moving = false; const cur = () => Q[qi] || null;
  const keepQ = () => { if (away) return; try { const from = Math.max(0, qi - 20), q = Q.slice(from, from + 500); localStorage.setItem('sb-tunes', JSON.stringify({ q, i: qi - from, pos: Math.floor(pos()), c: 2 })); } catch {} };
  const pos = () => (st.on && !st.wait && !st.ad ? Math.min(st.dur || 1e9, st.pos + (Date.now() - st.at) / 1000 * rate) : st.pos);
  const js = (code) => { if (sp) return spDo(code); try { return wv?.executeJavaScript(`window.__sbMus && window.__sbMus.${code}`, true).catch(() => null); } catch { return null; } };
  const tellApp = () => { if (typeof pollSpotify === 'function') setTimeout(pollSpotify, 250); };

  // ---- a song that came from Spotify, played by the Spotify program itself: a real listen there, so it's in your year (Wrapped). The queue stays ours
  const voice = { run: false, talk: false, found: null, box: null }, duckAt = () => Number(D().duck) || 0, duckNow = () => (voice.talk && duckAt() ? duckAt() : 1);
  let sp = null, spOff = 0; const real = () => D().real || {}, spOf = (c) => !!(c && real().sp && inElectron && !(clip && !bg) && Date.now() > spOff && /^spotify:track:\w{22}$/.test(c.o || ''));
  function spDo(code) { const k = /^(key|seek|vol|duck)\((.*)\)$/.exec(code); if (!k) return null; const v = k[2].replace(/'/g, ''); if (k[1] === 'key') return pv.spReal('set', v === 'play'); if (k[1] === 'seek') return pv.spReal('seek', Number(v)); if (k[1] === 'duck') { pv.setVolume(D().vol * Number(v)); return null; } clearTimeout(spDo.t); spDo.t = setTimeout(() => sp && pv.setVolume(Number(v) * 100 * duckNow()), 250); return null; }
  function spStop(quiet) { if (!sp) return; clearInterval(sp.t); sp = null; if (!quiet) pv.spReal('set', false); musTell(); }
  async function spStart(c, at, me) {
    dropNext(); if (wv) { wv.remove(); if (musWv === wv) musWv = null; wv = null; ready = false; } if (sp) clearInterval(sp.t); const S = sp = { c, t: 0, miss: 0, busy: false, title: '' }; pv.musicSet({ kind: 'app', native: true, match: 'Spotify', proc: 'spotify' }, 0);
    const r = await pv.spReal('play', { uri: c.o, t: c.t }).catch(() => null); if (sp !== S || me !== seq) return;
    if (!r?.ok) { spStop(true); if (r?.old) return; spOff = Date.now() + 3 * 60e3; toast('سبوتيفاي ما رد، أشغّلها من هنا', 4000); return start(at); }
    S.title = r.title; if (!st.on) { pv.spReal('set', false); } if (at > 3) pv.spReal('seek', at); const hear = (r) => { const ad = /^(advertisement|spotify|إعلان)\b/i.test(r.title || '') || (!r.artist && r.title !== S.title && r.dur < 45), p = (r.pos || 0) + (r.playing && r.updated ? Math.max(0, Date.now() - r.updated) / 1000 : 0), was = st.on;
      if (!ad && r.title !== S.title) { if (st.pos < 5 && !S.seen) { S.title = r.title; } else return ended(); } if (!ad && p > 5) S.seen = true;
      if (!ad && S.seen && r.dur > 5 && (p >= r.dur - 1 || (!r.playing && p >= r.dur - 2.5))) return ended();
      Object.assign(st, { on: r.playing, wait: false, pos: Math.min(p, r.dur || p), dur: r.dur || c.d || 0, at: Date.now(), ad, adAt: ad ? st.adAt || Date.now() : 0, skip: false }); if (r.playing && !ad) { bad = 0; heardAt ||= Date.now(); } else if (heardAt) { heard += (Date.now() - heardAt) / 1000; heardAt = 0; }
      if (was !== r.playing) { tellApp(); keepQ(); } if (r.playing && r.dur - p < 32 && r.dur - p > 1) prepare(); paint(); };
    hear({ ...r, pos: at > 3 ? at : r.pos }); pv.setVolume(D().vol); clearInterval(S.t); S.t = setInterval(window.keepAwake(async () => { if (S.busy || sp !== S) return; S.busy = true; const r = await pv.spReal('get').catch(() => null); S.busy = false; if (sp !== S) return; if (!r?.ok || r.none) { if (++S.miss > 8) { spStop(true); st.on = false; paint(); tellApp(); } return; } S.miss = 0; hear(r); }), 1000);
  }
  // where a song plays: YouTube Music's page, or SoundCloud's own small player for the songs that came from there ("sc:123")
  let scOff = 0; const scUrl = new Map(), scReal = (v) => (real().sc && Date.now() > scOff && isSc(v) && /^https:\/\/soundcloud\.com\/[^?#]+/.exec(scUrl.get(v) || window.SB_SC_SITE || '')?.[0]) || '', isSc = (v) => /^sc:/.test(v || ''), isEx = (v) => /^(au|ia|pg|ur|pc):/.test(v || ''), srcOf = (v) => (isEx(v) ? 'sbsong://play/?v=' + encodeURIComponent(v) : scReal(v) ? scReal(v) + '#sbid=' + v.slice(3) : isSc(v) ? (window.SB_SC_PAGE || 'https://w.soundcloud.com/player/?visual=false&show_comments=false&auto_play=true&url=') + encodeURIComponent('https://api.soundcloud.com/tracks/' + v.slice(3)) : (window.SB_TUNES_PAGE || 'https://music.youtube.com/watch?v=') + v);
  // Every song gets a page of its own. (YouTube only gives the first minute of a song that's put into a page that's already open: it
  // stopped at 0:59.) The next song's page is opened half a minute before it's needed and waits, muted, so there's no gap
  let nxt = null, ripe = '', stuck = { v: '', n: 0 };
  const run1 = (w, code) => { try { return w.executeJavaScript(`window.__sbMus && window.__sbMus.${code}`, true).catch(() => null); } catch { return null; } };
  function view(v, hold) {
    const to = musHost, w = to.ownerDocument.createElement('webview'); w._v = v; w._ready = false; w._hold = !!hold; if (hold) w.className = 'next';
    w.setAttribute('partition', scReal(v) ? 'persist:preview' : 'persist:songs'); if (scReal(v)) w.addEventListener('dom-ready', () => { try { pv.songsSite(w.getWebContentsId()); } catch {} }); // a session of its own, left exactly as it is: in the watch sites' one (their sign-ins, their blocker) YouTube stopped many songs at 0:59
    w.setAttribute('webpreferences', 'backgroundThrottling=no,autoplayPolicy=no-user-gesture-required');
    w.setAttribute('preload', new URL('tuneview.js', location.href).href); w.src = srcOf(v);
    w.addEventListener('did-attach', () => { try { if (w._hold) w.setAudioMuted(true); } catch {} });
    w.addEventListener('dom-ready', () => { w._ready = true; if (w._hold) { try { w.setAudioMuted(true); } catch {} run1(w, `hold(${JSON.stringify({ v })})`); return; } if (wv === w) { ready = true; up(); } });
    w.addEventListener('ipc-message', (e) => { if (wv === w && !w._hold && e.channel === 'tune') heardFrom(e.args[0] || {}); });
    w.addEventListener('did-fail-load', (e) => { if (!e.isMainFrame || e.errorCode === -3) return; if (w === nxt) return void dropNext(); if (wv === w) { stopEngine(); st.on = st.wait = false; paint(); toast('ما قدرت أشغّل، تأكد من النت'); } });
    to.appendChild(w); return w;
  }
  // the song in your real Brave, inside the app (browserpage.js): your own account and its own shield
  const braveUrl = (c) => (/^[\w-]{11}$/.test(c?.v || '') ? `https://music.youtube.com/watch?v=${c.v}` : /^https:/.test(c?.u || '') ? c.u : ''), braveCan = () => !window.SOLO && inElectron && !!window.Browser && !!braveUrl(cur());
  function toBrave() { const u = braveUrl(cur()); if (!u) return; if (st.on) toggle(false); closePanel(true); inBrave(u); }
  // YouTube asks whether you're a robot: answered by you, on its own page, as it is. Then the song goes on from its second
  let robotAt = 0; function robotAsk() {
    st.on = st.wait = false; paint(); tellApp(); if (Date.now() - robotAt < 5000) return; robotAt = Date.now(); const d = document.createElement('dialog'), b = braveCan(); d.className = 'trk-ask';
    d.innerHTML = `<h2>يوتيوب يبي يتأكد إنك مو روبوت</h2><p class="hint">افتح صفحته وسجّل دخولك أو حل السؤال مرة وحدة، وتكمل الأغنية من مكانها.</p><div class="actions">${b ? '<button type="button" class="btn ghost" data-b>شغّلها في Brave</button>' : ''}<button type="button" class="btn primary" data-go>افتح الصفحة</button></div>`;
    d.querySelector('[data-go]').onclick = () => { d.close(); robotPage(); }; if (b) d.querySelector('[data-b]').onclick = () => { d.close(); toBrave(); }; d.addEventListener('close', () => d.remove()); here().appendChild(d); d.showModal(); d.querySelector('[data-go]').focus();
  }
  function robotPage() {
    if (document.getElementById('tnSp')) return; closePanel(true); const el = document.createElement('div'), c = cur(), at = resumeAt; el.id = 'tnSp'; el.dir = rtl() ? 'rtl' : 'ltr';
    el.innerHTML = `<header><div><b>يوتيوب يبي يتأكد إنك مو روبوت</b><small>سجّل دخولك أو حل السؤال هنا، وبعدها اضغط "خلصت"</small></div><button class="btn primary" data-ok>خلصت</button><button class="btn ghost" data-x>إغلاق</button></header><webview partition="persist:songs" allowpopups src="${esc((window.SB_TUNES_PAGE || 'https://music.youtube.com/watch?v=') + (c?.v || ''))}"></webview>`;
    document.body.appendChild(el); const w = el.querySelector('webview'); w.addEventListener('dom-ready', () => { try { pv.songsSite(w.getWebContentsId()); w.setAudioMuted(true); } catch {} }); const end = (go) => { el.remove(); if (go && cur()) start(at || 0); };
    el.querySelector('[data-ok]').onclick = () => end(true); el.querySelector('[data-x]').onclick = () => end(false);
  }
  const up = () => { musTell(); js(`vol(${D().vol / 100})`); if (voice.talk) js(`duck(${duckNow()})`); sendFx(); sendMore(); send(); if (clip && !bg) js('clip(true, false)'); };
  const dropNext = () => { nxt?.remove(); nxt = null; };
  // the song you just left stays open, silent, for a little while: going back to it (or forward again) is at once
  let bak = null, bakT = 0, skipAt = 0, startAt = 0; const dropBak = () => { clearTimeout(bakT); bak?.remove(); bak = null; };
  function park(w) { if (!w) return; if (w === bak) return; dropBak(); if (!w.isConnected || !w._ready || (clip && !bg) || (pip && !bg) || scReal(w._v) || w._v === wv?._v) return w.remove(); bak = w; w._hold = true; w.classList.add('next'); try { w.setAudioMuted(true); } catch {} run1(w, `hold(${JSON.stringify({ v: w._v })})`); bakT = setTimeout(dropBak, 45e3); }
  function engine(v) { if (wv && wv === musWv && wv.isConnected) return; ready = false; wv = musWv = view(v); }
  function take(w = nxt) { const old = wv; if (w === nxt) nxt = null; if (w === bak) { clearTimeout(bakT); bak = null; } wv = musWv = w; wv._hold = false; wv.classList.remove('next'); ready = wv._ready; if (old && old !== wv) park(old); try { wv.setAudioMuted(false); } catch {} if (ready) up(); }
  function fresh(v) { const old = wv; ready = false; wv = musWv = view(v); park(old); } // (a new page, never the old one sent elsewhere: YouTube Music refuses to leave a page that's playing)
  function load(v) { // the page that makes the sound, on this song
    if (bak && bak._v === v && bak._ready && bak.isConnected) { dropNext(); return take(bak); } if (nxt && nxt._v !== v) dropNext(); if (nxt) return take(); if (!wv || !wv.isConnected || wv !== musWv) return engine(v); if (wv._v === v && ready) return send();
    fresh(v);
  }
  // which recording it is. A song that came as a name only is looked up; one matched before the matching was careful is looked up once more
  async function sureOf(x) {
    if (x.v && (!x.o || x.m === 2 || sureOf.no.has(x.o))) return true; const p = ask('match', { t: { t: x.t, a: x.a, d: x.d } }), m = await (x.v ? Promise.race([p, new Promise((ok) => setTimeout(ok, 2500))]) : p);
    if (m === undefined) return true; if (!m) { if (x.v) sureOf.no.add(x.o); return !!x.v; } const was = x.v, d = { v: m.v, th: m.th || x.th, m: 2 }; if (was && was !== m.v) { pv.log(`songs: "${x.t}" was another recording (${was}), now ${m.v}`); delete x.clip; }
    Object.assign(x, d, { d: x.d || m.d }); if (x.o) for (const L of lists()) for (const y of L.tracks) if (y.o === x.o) { Object.assign(y, d); delete y.clip; } return true;
  }
  sureOf.no = new Set();
  async function prepare() { // the next song's page, before it's needed
    if (moving || away) return; const x = (rep() === 'one' && !arm) || sleep === 'song' ? null : Q[qi + 1] || (rep() === 'all' ? Q[0] : null), k = x && x.t + x.v + clip + seq; if (!x || (!wv && !sp) || ripe === k) return; ripe = k; if (spOf(x)) return; const me = seq;
    if (!(await sureOf(x))) return; ask('lyrics', { t: { v: x.v, t: x.t, a: x.a, d: x.d } }); if (clip && bg) findClip(x); else if (clip) await findClip(x); if (me !== seq || !st.on) return;
    if (x.u) scUrl.set(x.v, x.u); const v = playV(x); if (v === wv?._v || nxt?._v === v) return; dropNext(); nxt = view(v, true);
  }
  const stopEngine = () => { spStop(); dropNext(); dropBak(); if (wv) { wv.remove(); if (musWv === wv) musWv = null; wv = null; ready = false; musTell(); } };
  // where a song has to go on from. The page that plays opens the song from its beginning by itself, sometimes after it was told the second,
  // so the second is kept until the song has gone on from there for a few seconds
  let holdAt = 0, holdN = 0, holdT = 0, holdOk = 0; const holdOn = (t) => { holdAt = t > 1.5 ? t : 0; holdN = holdOk = 0; };
  function held(m) { // what it says while it isn't there yet: put right, and never saved over the real place
    if (!holdAt || m.ad) return m; if (m.pos >= holdAt - 3) { if (m.on && !m.wait) { holdOk ||= Date.now(); holdAt = Date.now() - holdOk > 8000 ? 0 : m.pos; } return m; }
    if (m.on && !m.wait && m.pos > .1 && Date.now() - holdT > 900) { if (++holdN > 5) { holdAt = 0; return m; } holdT = Date.now(); js(`seek(${holdAt})`); }
    return { ...m, pos: holdAt };
  }
  function send() { const c = cur(); if (!ready || !c?.v) return; const at = resumeAt || holdAt; resumeAt = 0; js(`load(${JSON.stringify({ v: playV(c), id: c.v, t: c.t, a: c.a, al: c.al || '', d: c.d || 0, th: art(c, 500), at })})`); }
  let heardOf = null; const count = () => { const c = heardOf;  if (heardAt) { heard += (Date.now() - heardAt) / 1000; heardAt = 0; } if (c?.v && heard >= 20) ytStat({ v: c.v, t: c.t, a: c.a, th: c.th, sec: heard }); heard = 0; };

  async function start(at = 0) { // plays Q[qi]
    const c = cur(), me = ++seq; if (!c || away) return; reclip();
    if (abOf !== c) { ab = null; abOf = c; } count(); heardOf = c; window.Music?.pauseForApp?.(); clearTimeout(idleT);
    if (at && c.d && at > c.d - 5) at = 0; holdOn(at); // (stopped at its very end: from the beginning)
    st = { on: true, wait: true, pos: at, dur: c.d || 0, at: Date.now(), ad: false, skip: false }; resumeAt = at; lyr = null; paint(true);
    if (bg) scene(); if (c.v) ask('lyrics', { t: { v: c.v, t: c.t, a: c.a, d: c.d } }); // (the words are ready before they're needed)
    if (spOf(c)) { D().recent = [slim(c), ...(D().recent || []).filter((x) => !same(x, c))].slice(0, 60); save(); keepQ(); tellApp(); if (!c.v) ask('match', { t: { t: c.t, a: c.a, d: c.d } }).then((m) => { if (m && !c.v) { Object.assign(c, { v: m.v, th: m.th || c.th }); if (cur() === c) { paint(true); if (nowTab === 'lyr') loadLyrics(); } } }); if (nowTab === 'lyr') loadLyrics(); if (D().more !== false && !rep() && Q.length - qi <= 2) fill(); return spStart(c, at, me); } spStop();
    if (c.o && !real().asked && inElectron) askReal(); if (c.u) scUrl.set(c.v, c.u);
    if (!c.v || (c.o && c.m !== 2)) { const ok = await sureOf(c); if (me !== seq) return; if (!ok) return failed('ما لقيت'); paint(true); if (bg) scene(); }
    D().recent = [slim(c), ...(D().recent || []).filter((x) => !same(x, c))].slice(0, 60); save(); keepQ();
    if (clip && !bg && !(await findClip(c)) && me === seq) { paint(); musPlace(); } if (me !== seq) return;
    // pressing "next" several times quickly: only the song you stop at is opened
    if (Date.now() - startAt < 700 && wv && nxt?._v !== playV(c) && bak?._v !== playV(c)) { startAt = Date.now(); js("key('pause')"); await new Promise((ok) => setTimeout(ok, 300)); if (me !== seq) return; } startAt = Date.now();
    if (pip) pipAt = Date.now(); load(playV(c));
    tellApp(); if (nowTab === 'lyr') loadLyrics();
    if (D().more !== false && !rep() && Q.length - qi <= 2) fill();
  }
  // a song has a still picture on YouTube; its clip is another video. It's looked up once, when you ask to see it
  async function findClip(c) { if (hasClip(c)) return true; if (c.clip === '') return false; if (Date.now() - (findClip.no.get(c.v) || 0) < 90e3) return false; if (findClip.on?.v === c.v) return findClip.on.p; const p = (async () => { const k = await ask('clip', { t: { t: c.t, a: c.a, d: c.d, v: c.v } }); if (!k) { findClip.no.set(c.v, Date.now()); return false; } /* no net: asked again later */ c.clip = k.v || ''; keepQ(); return !!c.clip; })(); findClip.on = { v: c.v, p }; try { return await p; } finally { if (findClip.on?.p === p) findClip.on = null; } }
  findClip.no = new Map();
  function failed(why) {
    const c = cur(); bad++;
    if (bad >= 4) { bad = 0; st.on = st.wait = false; js("key('pause')"); paint(); return toast('كم أغنية ورا بعض ما اشتغلت. تأكد من النت وجرّب مرة ثانية', 5000); }
    toast(`${why} "${c?.t || ''}"، أروح للي بعدها`); next(true, true);
  }
  function heardFrom(m) {
    if (away) return;
    const c = cur(); if (m.e === 'key') return key(m.k); if (m.e === 'vol') { if (D().vol !== m.vol) { D().vol = m.vol; save(); } return paintVol(); }
    if (m.e === 'ad') { pv.log(`songs: an ad came with ${m.v}, gone after ${(m.ms / 1000).toFixed(1)}s`); if (/^[\w-]{11}$/.test(m.v || '')) pv.songsAd?.('ad'); return; }
    if (m.e === 'cut') { pv.log(`songs: ${m.n} ad lists taken out before the player saw them`); return; }
    if (m.e === 'nosound') { pv.log('songs: sound tools off, ' + m.why); return; }
    if (!c || m.v !== playV(c)) return;
    if (m.e === 'st') {
      m = held(m); const was = st.on; Object.assign(st, { on: m.on, wait: m.wait, pos: m.pos, dur: m.dur || st.dur || c.d || 0, at: Date.now(), ad: m.ad, adAt: m.ad ? st.adAt || Date.now() : 0, skip: m.skip });
      if (m.on && !m.wait && !m.ad && m.pos > 1) bad = 0;
      if (m.dur > 1 && !m.ad && m.v === c.v && Math.abs((c.d || 0) - m.dur) > 1) c.d = Math.round(m.dur);
      if (m.on && !m.wait && !m.ad) heardAt ||= Date.now(); else if (heardAt) { heard += (Date.now() - heardAt) / 1000; heardAt = 0; }
      if (was !== m.on) { tellApp(); keepQ(); rest(); }
      if (m.on && !m.wait && !m.ad && m.dur > 0 && m.dur - m.pos > 1 && (m.dur - m.pos < 32 || (Date.now() - skipAt < 40e3 && m.pos > 1))) prepare();
      return paint();
    }
    if (m.e === 'stuck') { // it went quiet in the middle: a fresh page, at the same second
      if (/^[\w-]{11}$/.test(m.v)) pv.songsAd?.('stuck', m.pos);
      if (stuck.v !== m.v) stuck = { v: m.v, n: 0 }; if (++stuck.n > 3) { stuck.n = 0; return failed('ما اشتغلت'); } pv.log(`songs: ${m.v} stood still at ${Math.round(m.pos)}, opened again`); resumeAt = holdAt || m.pos; holdOn(resumeAt); fresh(m.v); return;
    }
    if (m.e === 'end') return ended();
    if ((m.e === 'bad' || m.e === 'noplayer') && scReal(m.v)) { scOff = Date.now() + 30 * 60e3; const at = st.pos; stopEngine(); toast(m.code === -2 ? 'ساوند كلاود يبيك تسجّل دخولك من جديد عشان تنحسب. أشغّلها من هنا' : 'موقع ساوند كلاود ما رد، أشغّلها من هنا', 5000); return start(at); }
    if (m.e === 'bad' && m.bot) { pv.log('songs: YouTube asks whether you are a robot'); const at = st.pos; stopEngine(); resumeAt = at; return robotAsk(); }
    if (m.e === 'bad') { if (m.v !== c.v) { c.clip = ''; toast('الكليب ما اشتغل، رجعت للأغنية'); return start(st.pos); } return failed('ما اشتغلت'); }
    if (m.e === 'noplayer') { stopEngine(); return failed('ما قدرت أفتح'); }
  }
  function ended() { if (sleep === 'song') { sleep = null; spStop(); st.on = false; st.wait = false; st.pos = 0; resumeAt = 0; count(); paint(); tellApp(); rest(); return toast('خلصت الأغنية ووقفت'); } return next(true); }
  // stopped for a while: the hidden page goes, with its memory; pressing play brings it back at the same second
  const rest = () => { clearTimeout(idleT); if (!st.on) idleT = setTimeout(() => { if (!st.on && wv && (!clip || bg)) { dropScene(); resumeAt = st.pos; stopEngine(); } }, 10 * 60e3); };
  // the sound tools (worked out in the page that plays)
  const EQ = { normal: ['طبيعي', [0, 0, 0, 0, 0, 0]], clear: ['أوضح', [-1, -1, 0, 2, 4, 3]], bass: ['باس أقوى', [7, 4, 0, 0, 1, 2]], full: ['ممتلئ', [4, 2, -1, 0, 2, 4]], voice: ['صوت المغني', [-3, -1, 2, 4, 3, 0]], soft: ['ناعم', [2, 1, 0, -1, -3, -4]] };
  const fxNow = () => { const f = D().fx || { eq: 'full', wide: true }; return { on: f.on !== false, eq: f.eq === 'mine' ? f.mine || [0, 0, 0, 0, 0, 0] : (EQ[f.eq] || EQ.normal)[1], wide: !!f.wide, even: !!f.even }; };
  const sendFx = () => js(`fx(${JSON.stringify(fxNow())})`);
  function soundBox() {
    const f = (D().fx ||= { on: true, eq: 'full', wide: true }), d = document.createElement('dialog'); d.className = 'tn-fx'; const set = () => { save(); sendFx(); draw_(); paint(); };
    const sw = (k, t, s_) => `<button type="button" class="tn-sw2" data-k="${k}" role="switch" aria-checked="${k === 'on' ? f.on !== false : !!f[k]}"><span><b>${t}</b><small>${s_}</small></span><i></i></button>`;
    const draw_ = () => { d.innerHTML = `<h2>جودة الصوت</h2>${sw('on', 'تحسين الصوت', 'قارن بين الصوتين وأنت تسمع')}<div class="tn-fxs ${f.on === false ? 'off' : ''}"><div class="tn-chips">${Object.entries(EQ).map(([k, [n]]) => `<button type="button" class="chip ${f.eq === k ? 'on' : ''}" data-eq="${k}">${n}</button>`).join('')}<button type="button" class="chip ${f.eq === 'mine' ? 'on' : ''}" data-eq="mine">على كيفي</button></div>
      <div class="tn-eq" dir="ltr">${fxNow().eq.map((x, i) => `<label><input type="range" min="-10" max="10" step="1" value="${x}" data-b="${i}" aria-label="${['60', '170', '400', '1K', '3.5K', '10K'][i]}"><span>${['60', '170', '400', '1K', '3.5K', '10K'][i]}</span></label>`).join('')}</div>
      ${sw('wide', 'صوت محيطي', 'الصوت أوسع حولك، أحلى بالسماعة')}${sw('even', 'مستوى صوت واحد', 'الأغاني كلها بنفس العلو، ينفع بالليل')}</div><div class="actions"><button type="button" class="btn primary" data-x>تم</button></div>`;
      d.querySelector('[data-x]').onclick = () => d.close(); d.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { const k = b.dataset.k; f[k] = k === 'on' ? f.on === false : !f[k]; set(); }); d.querySelectorAll('[data-eq]').forEach((b) => b.onclick = () => { if (b.dataset.eq === 'mine') f.mine ||= [...fxNow().eq]; f.eq = b.dataset.eq; f.on = true; set(); });
      d.querySelectorAll('[data-b]').forEach((b) => { b.oninput = () => { if (f.eq !== 'mine') { f.mine = [...fxNow().eq]; f.eq = 'mine'; } f.mine[Number(b.dataset.b)] = Number(b.value); f.on = true; sendFx(); }; b.onchange = set; }); };
    draw_(); here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
  }
  // speed, a part that repeats, a soft change between songs
  const sendMore = () => { js(`rate(${rate})`); js(`fade(${!!D().fade})`); js(`deck(${D().skin === 'cd' && D().scr !== 0})`); };
  function tools() {
    const c = cur(), d = document.createElement('dialog'); d.className = 'tn-fx tn-more'; let a = ab?.[0] ?? null;
    const sw = (k, t, s_, on_) => `<button type="button" class="tn-sw2" data-k="${k}" role="switch" aria-checked="${on_}"><span><b>${t}</b><small>${s_}</small></span><i></i></button>`;
    const draw_ = () => { d.innerHTML = `<h2>السرعة والتكرار والمؤقت</h2><h3>السرعة</h3><div class="tn-chips">${[.75, 1, 1.25, 1.5, 2].map((x) => `<button type="button" class="chip ${rate === x ? 'on' : ''}" data-r="${x}" dir="ltr">${x}×</button>`).join('')}</div>
      ${c ? `<h3>كرّر مقطع من الأغنية</h3><div class="tn-ab"><button type="button" class="btn ghost" data-a>${a === null ? 'يبدأ من هنا' : `من <bdi>${fmtClock(a)}</bdi>`}</button><button type="button" class="btn ghost" data-b ${a === null ? 'disabled' : ''}>${ab ? `لين <bdi>${fmtClock(ab[1])}</bdi>` : 'ينتهي هنا'}</button>${ab || a !== null ? '<button type="button" class="btn ghost" data-c>شيل التكرار</button>' : ''}<small>خل الأغنية تمشي، واضغط عند البداية ثم عند النهاية</small></div>` : ''}
      ${sw('fade', 'انتقال ناعم', 'الأغنية تخف بهدوء وتدخل اللي بعدها', !!D().fade)}${sw('more', 'كمّل بأغاني شبيهة', 'لما يخلص الطابور ما يوقف', D().more !== false)}
      <h3>وقّفها لحالها</h3><div class="tn-chips">${[['', 'بدون'], [15, '15 دقيقة'], [30, '30 دقيقة'], [60, 'ساعة'], ['song', 'بعد هالأغنية']].map(([k, n]) => `<button type="button" class="chip ${(sleep || '') === k ? 'on' : ''}" data-s="${k}">${n}</button>`).join('')}</div><div class="actions"><button type="button" class="btn primary" data-x>تم</button></div>`;
      d.querySelector('[data-x]').onclick = () => d.close(); d.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { st.pos = pos(); st.at = Date.now(); rate = Number(b.dataset.r); sendMore(); draw_(); paint(); }); d.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const k = b.dataset.s; setSleep(k === '' ? null : k === 'song' ? 'song' : Number(k)); draw_(); });
      d.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { if (b.dataset.k === 'fade') D().fade = !D().fade; else D().more = D().more === false; save(); sendMore(); draw_(); });
      const A = d.querySelector('[data-a]'), B = d.querySelector('[data-b]'), C = d.querySelector('[data-c]'); if (A) A.onclick = () => { a = pos(); ab = null; js('ab(null)'); draw_(); }; if (B) B.onclick = () => { const e = pos(); if (e - a < 1.5) return toast('المقطع قصير مرة، خل الأغنية تمشي شوي'); ab = [a, e]; js(`ab([${a},${e}])`); draw_(); paint(); }; if (C) C.onclick = () => { ab = null; a = null; js('ab(null)'); draw_(); paint(); }; };
    draw_(); here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
  }
  const rep = () => D().rep || ''; // '' | 'all' | 'one'
  async function fill() { // the queue is about to end: songs like the last one
    const c = Q[Q.length - 1]; if (!c?.v || fill.busy) return; fill.busy = true; const q = Q;
    const l = (await ask('radio', { v: c.v, t: { t: c.t, a: c.a, d: c.d } })) || []; fill.busy = false; if (q !== Q) return;
    const add = okNow(l).filter((x) => !Q.some((y) => same(x, y))).slice(0, 25).map((x) => ({ ...slim(x), auto: true })); if (add.length) { Q.push(...add); keepQ(); drawQueue(); }
  }
  async function next(auto, skipBad) {
    if (!Q.length) return; if (!auto) skipAt = Date.now(); if (arm && Q.length > 1) return armNow(); arm = null;
    if (auto && !skipBad && rep() === 'one') return start();
    if (qi + 1 >= Q.length && D().more !== false && rep() !== 'all') await fill();
    if (qi + 1 < Q.length) qi++; else if (rep() === 'all') qi = 0; else { st.on = st.wait = false; js("key('pause')"); count(); paint(); tellApp(); return; }
    start();
  }
  function prev() { skipAt = Date.now(); if (pos() > 4 || qi <= 0) return seek(0); qi--; start(); }
  function seek(t) { t = Math.max(0, t); if (holdAt || !ready) holdOn(t); st.pos = t; st.at = Date.now(); if (sp || (wv && ready)) js(`seek(${t})`); else resumeAt = t; paint(); }
  function toggle(want) {
    if (!cur()) return openPanel();
    const go = want ?? !st.on;
    if (go && !sp && (!wv || !wv.isConnected || wv !== musWv)) return start(resumeAt || st.pos || 0);
    st.pos = pos(); st.at = Date.now(); st.on = go; js(`key('${go ? 'play' : 'pause'}')`); if (go) window.Music?.pauseForApp?.(); paint(); tellApp(); keepQ(); rest();
  }
  function key(k) { if (away) return pv.soloCmd('do', 'key', k); if (k === 'next') next(); else if (k === 'prev') prev(); else toggle(k === 'play' ? true : k === 'pause' ? false : undefined); }
  // which of your lists is on (for "next list")
  const allLists = () => [...((D().liked || []).length ? [{ name: 'اللي عجبتني', tracks: D().liked }] : []), ...lists()], inList = (l) => allLists().find((x) => x.tracks === l)?.name || '';
  function listGo(n) { const L = allLists()[n]; if (!L) return toast(`ما عندك قائمة ${n + 1}`); if (!L.tracks.length) return toast(`"${L.name}" فاضية`); play(L.tracks); toast(`🎵 ${L.name}`); }
  function listStep(d) { const l = allLists().map((x, i) => ({ x, i })).filter((o) => o.x.tracks.length); if (!l.length) return toast('ما عندك قوائم للحين'); const at = l.findIndex((o) => o.x.name === D().inList); listGo(l[at < 0 ? (d > 0 ? 0 : l.length - 1) : (at + d + l.length) % l.length].i); }
  function quickKey(id) {
    if (away) return pv.soloCmd('do', 'keys', id); const m = /^list(\d)$/.exec(id); if (m) return listGo(m[1] - 1);
    ({ pp: () => toggle(), next: () => next(), prev, listnext: () => listStep(1), listprev: () => listStep(-1), volup: () => { setVol((D().vol ?? 70) + 5); toast(`الصوت ${D().vol}%`, 900); }, voldown: () => { setVol((D().vol ?? 70) - 5); toast(`الصوت ${D().vol}%`, 900); }, like: () => { const c = cur(); if (c) { like(c); toast(isLiked(c) ? '❤️ عجبتني' : 'شلت القلب'); } }, shuffle: () => ACT.shuffle(), repeat: () => ACT.repeat(), lyrics: () => tab(nowTab === 'q' ? 'lyr' : 'q') })[id]?.();
  }
  const mix = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  // An option you press (shuffle, smart shuffle, mix, repeat...) is switched on, it doesn't cut the song you're hearing: that one ends first and
  // then what you chose begins. Pressing it again switches it off. With nothing playing it starts right away.
  let arm = null, mode = null, making = '';
  const kOf = (a, l) => a + (a === 'station' ? '' : '|' + l.length + '|' + (l[0]?.t || '')), isOn = (a, l) => (making || arm?.k || mode?.k || '') === kOf(a, l);
  const newTail = () => { ripe = ''; dropNext(); keepQ(); drawQueue(); paint(); };
  function later(a, base, l, rep_) { // true: it waits for the end of this song
    const k = kOf(a, base), c = cur(); making = ''; l = okNow(l.filter((x) => x.t), a === 'one' ? l[0] : null); if (!l.length) { toast('ما فيها أغاني تشتغل الحين'); return false; } const L_ = inList(base);
    if (!c || !st.on) { D().rep = rep_; save(); play(l, 0, { asis: true }); mode = { k, base }; D().inList = L_; paint(); return false; } D().inList = L_;
    const was = arm?.was || { q: Q, i: qi, mode }, n = l.findIndex((x) => same(x, c));
    if (n >= 0) l = rep_ === 'all' ? [...l.slice(n + 1), ...l.slice(0, n + 1)] : l.length > 1 ? l.filter((x) => !same(x, c)) : l;
    Q = [c, ...l.map(slim)]; qi = 0; arm = { k, base, rep: rep_, was }; newTail(); toast('تفعّل، ويبدأ أول ما تخلص الأغنية'); return true;
  }
  function armNow(i = 1) { const a = arm; arm = null; mode = { k: a.k, base: a.base }; Q.splice(0, 1); qi = Math.max(0, i - 1); D().rep = a.rep; save(); keepQ(); start(); drawQueue(); }
  function turnOff() {
    making = ''; if (arm) { Q = arm.was.q; qi = arm.was.i; mode = arm.was.mode; arm = null; }
    else if (mode) { const b = mode.base, n = b.findIndex((x) => same(x, cur())); mode = null; if (rep()) D().rep = ''; Q = [...Q.slice(0, qi + 1), ...[...b.slice(n + 1), ...b.slice(0, Math.max(0, n))].map(slim)]; save(); }
    newTail(); toast('انطفى');
  }
  const shuf = (l) => { if (isOn('mixall', l)) return turnOff(); later('mixall', l, mix(l), rep() === 'one' ? '' : rep()); };
  const marks = () => { for (const a of ['mixall', 'smartall', 'loopall', 'mixlike', 'station']) { const b = body.querySelector(`[data-act="${a}"]`); if (!b) continue; const v = isOn(a, open_?.tracks || []); if (b.classList.contains('on') !== v) { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } } };
  function play(list, i = 0, o = {}) { // a list from song i on (shuffled when shuffle is on), or one song and then songs like it
    const from_ = inList(list); list = (list || []).filter((x) => x.t); if (!list.length) return;
    D().inList = from_; const first = list[i] || list[0]; list = okNow(list, first); let q = list.map(slim), at = Math.max(0, list.indexOf(first));
    if (!o.asis && (o.shuffle || (D().shuffle && list.length > 1))) { const f = q[at]; q = o.shuffle && !o.keep ? mix(q) : [f, ...mix(q.filter((x) => x !== f))]; at = 0; }
    const added = Q.slice(qi + 1).filter((x) => x.me); q.splice(at + 1, 0, ...added); // (what you put in the queue yourself stays, and comes first)
    const c0 = cur(), back = c0 && !st.on && !o.shuffle && same(c0, q[at]) ? st.pos : 0; // (the song you paused, pressed again: it goes on)
    arm = mode = null; making = ''; Q = q; qi = at; bad = 0; start(back); drawQueue();
  }
  const mineEnd = () => { let i = qi + 1; while (Q[i]?.me) i++; return i; }; // after the songs you added, before the rest of the list
  const playOne = (x) => { play([x]); };
  const addNext = (x) => { if (!cur()) return playOne(x); Q.splice(qi + 1, 0, { ...slim(x), me: 1 }); ripe = ''; keepQ(); drawQueue(); toast(`"${x.t}" بعد هذي`); };
  const addLast = (x) => { if (!cur()) return playOne(x); Q.splice(mineEnd(), 0, { ...slim(x), me: 1 }); ripe = ''; keepQ(); drawQueue(); toast(`انضافت "${x.t}" للطابور`); };
  const setSleep = (m) => { clearTimeout(setSleep.t); sleep = m; if (typeof m === 'number') setSleep.t = setTimeout(() => { sleep = null; if (st.on) toggle(false); paint(); }, m * 60e3); paint(); toast(!m ? 'ألغيت المؤقت' : m === 'song' ? 'أوقف بعد هالأغنية' : `أوقف بعد ${cnt(m, 'دقيقة')}`); };

  // ---------- Songs you don't want for now, or at all ----------
  // They stay in your lists (dimmed), but nothing plays them by itself: not a list, not shuffle, not a mix. Pressing one still plays it
  const MONTH = 30 * 864e5, noK = (x) => (x ? (x.t + '|' + String(x.a).split(/[,،]/)[0]).toLowerCase() : ''), noOf = (x) => { const v = D().no?.[noK(x)]; return !v ? 0 : v.until && v.until < Date.now() ? 0 : v; }, okNow = (l, keep) => (D().no ? l.filter((x) => x === keep || !noOf(x)) : l);
  function setNo(x, days) {
    const N = (D().no ||= {}), k = noK(x), was = N[k]; if (days === null) delete N[k]; else N[k] = { ...slim(x), until: days ? Date.now() + days * 864e5 : 0 }; for (const i in N) if (N[i].until && N[i].until < Date.now()) delete N[i];
    const c = cur(), here_ = days !== null && same(x, c); Q = Q.filter((y, i) => i <= qi || !noOf(y)); keepQ(); save(); if (view_.k === 'auto' || view_.k === 'lib') draw(); else body.querySelectorAll('.tn-row').forEach((r) => { const y = songAt(r); if (y) r.classList.toggle('no', !!noOf(y)); }); if (here_) next(true, true); drawQueue();
    toast(days === null ? `رجعت "${x.t}"` : days ? `"${x.t}" ما تشتغل لحالها ٣٠ يوم` : `ما عاد تشتغل "${x.t}" لحالها`, 6000, days === null ? undefined : { label: 'تراجع', run: () => { was ? (N[k] = was) : delete N[k]; save(); if (mount.done) draw(); } });
  }
  // ---------- Lists that make themselves, from what you hear ----------
  const weeks = () => Object.entries(data.ytStats?.wk || {}).map(([k, w]) => ({ at: new Date(k.replace(/-/g, '/')), ...w })).sort((a, b) => b.at - a.at), song_ = ([v, x]) => ({ v, t: x.t, a: x.a, th: x.th || '', d: x.d || 0 });
  const AUTO = {
    hot: ['على التكرار', 'أكثر شي سمعته آخر ٤ أسابيع', () => { const m = {}; for (const w of weeks().slice(0, 4)) for (const v in w.s) { const x = w.s[v], o = (m[v] ||= { ...x, n: 0, sec: 0 }); o.n += x.n; o.sec += x.sec; } return Object.entries(m).filter(([, x]) => x.n > 1).sort((a, b) => b[1].n - a[1].n || b[1].sec - a[1].sec).slice(0, 40).map(song_); }],
    top: ['أكثر ما سمعت', 'من يوم بديت تسمع هنا', () => Object.entries(data.ytStats?.songs || {}).filter(([, x]) => x.n > 1).sort((a, b) => b[1].sec - a[1].sec).slice(0, 60).map(song_)],
    old: ['نسيتها من زمان', 'عجبتك وما سمعتها من فترة', () => { const near = new Set([...weeks().slice(0, 5).flatMap((w) => Object.keys(w.s)), ...(D().recent || []).map((x) => x.v)]); return (D().liked || []).filter((x) => x.v && !near.has(x.v)).slice(0, 60); }],
    no: ['الموقوفة', 'ما تشتغل لحالها. كليك يمين عليها وترجع', () => Object.values(D().no || {}).filter((x) => noOf(x))],
  };
  const autoCards = () => Object.entries(AUTO).map(([id, [t, , f]]) => { const l = f(); return l.length >= (id === 'no' ? 1 : 4) ? { k: 'auto', id, t, s: num(l.length), th: l.find((x) => x.th)?.th || '' } : null; }).filter(Boolean);
  // ---------- Your week ----------
  function drawWeek() {
    const W = weeks(), sun = new Date(); sun.setHours(0, 0, 0, 0); sun.setDate(sun.getDate() - sun.getDay()); const now = W.find((w) => +w.at === +sun), from = new Date(sun); from.setDate(from.getDate() - 7); const was = W.find((w) => +w.at === +from), w = now && now.n > 2 ? now : was || now; if (!w) return `<h2>أسبوعك</h2>${msg('للحين ما فيه شي', 'اسمع كم أغنية ويطلع ملخص أسبوعك هنا')}`;
    const min = (x) => Math.round(x / 60), len = (m) => (m >= 60 ? `${Math.floor(m / 60)} س${m % 60 ? ` و${m % 60} د` : ''}` : `${m} د`), l = Object.entries(w.s).sort((a, b) => b[1].sec - a[1].sec), A = {}; for (const [, x] of l) { const a = who1(x.a); if (a) { const o = (A[a] ||= { sec: 0, th: x.th }); o.sec += x.sec; } }
    const ar = Object.entries(A).sort((a, b) => b[1].sec - a[1].sec).slice(0, 5), big = ar[0]?.[1].sec || 1, d = w === now && was ? min(w.sec) - min(was.sec) : 0, songs = l.slice(0, 20).map(song_);
    return `<h2>${w === now ? 'أسبوعك' : 'أسبوعك اللي راح'}</h2><div class="tn-week"><div><b>${len(min(w.sec))}</b><small>وقت السمع${d ? `، ${d > 0 ? 'أكثر' : 'أقل'} من الأسبوع اللي راح بـ ${len(Math.abs(d))}` : ''}</small></div><div><b>${l.length}</b><small>أغنية مختلفة</small></div><div><b>${Object.keys(A).length}</b><small>فنان</small></div></div>
      ${ar.length ? `<h3>أكثر الفنانين</h3><div class="tn-wa">${ar.map(([a, x]) => `<div><span class="tn-th">${img(art(x, 120))}</span><b dir="auto">${esc(a)}</b><i><s style="width:${Math.max(4, Math.round(x.sec / big * 100))}%"></s></i><small>${len(min(x.sec) || 1)}</small></div>`).join('')}</div>` : ''}<h3>أكثر الأغاني</h3><div class="tn-acts"><button class="btn primary" data-act="weekplay">${IC.play}شغّلها</button><button class="btn ghost" data-act="weeksave">احفظها قائمة</button></div>${rows((drawWeek.l = songs))}`;
  }

  // ---------- Your things ----------
  const isLiked = (x) => !!x && (D().liked || []).some((y) => same(x, y));
  function like(x) { const l = (D().liked ||= []); const i = l.findIndex((y) => same(x, y)); if (i >= 0) l.splice(i, 1); else l.unshift(slim(x)); save(); paint(true); if (view_.k === 'liked' || view_.k === 'lib') draw(); else root.querySelectorAll('.tn-row').forEach((r) => { const s = songAt(r); if (s) r.querySelector('[data-act="like"]')?.classList.toggle('on', isLiked(s)); }); }
  const lists = () => (data.ytLists ||= []); // the same lists the phone page plays
  const trim = (x) => ({ ...ytTrim({ ...x, th: x.th || x.cv }), ...(x.d ? { d: x.d } : {}), ...(x.u ? { u: x.u } : {}), ...(x.o ? { o: x.o } : {}), ...(x.m ? { m: x.m } : {}) });
  function addTo(i, songs) { const L = lists()[i]; if (!L) return; const fresh = songs.filter((x) => !L.tracks.some((y) => same(x, y))); L.tracks.push(...fresh.map(trim)); if (!L.bare) L.cover ||= L.tracks[0]?.th || ''; save(); pushRemote(); toast(fresh.length ? `انضافت لـ "${L.name}"` : `موجودة في "${L.name}" من قبل`); if (view_.k === 'mine' || view_.k === 'lib') draw(); else drawNav(); }
  function ask1(title, hint, val, ok) { // a small window with one box
    const d = document.createElement('dialog'); d.className = 'tn-ask'; d.innerHTML = `<h2>${esc(title)}</h2>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}<input dir="auto" value="${esc(val || '')}"><div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>تم</button></div>`;
    here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal(); const inp = d.querySelector('input'); inp.select();
    const go = () => { const v = inp.value.trim(); if (!v) return; d.close(); ok(v); }; d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-ok]').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  }
  const newList = (songs = []) => importLink(songs);
  const pickList = (e, songs) => setTimeout(() => showCtx(e, [{ label: '＋ قائمة جديدة', run: () => newList(songs) }, ...(lists().length ? ['-'] : []), ...lists().map((L, i) => ({ ic: '🎵', label: L.name, run: () => addTo(i, songs) }))]), 0);
  // one place for a new list: write a name, or paste a link from anywhere
  const SIGN = [['سبوتيفاي', 'https://open.spotify.com/collection/tracks'], ['Apple Music', 'https://music.apple.com/library/playlists'], ['SoundCloud', 'https://soundcloud.com/you/likes'], ['TIDAL', 'https://tidal.com/my-collection/tracks'], ['Deezer', 'https://www.deezer.com/'], ['أنغامي', 'https://play.anghami.com/']];
  function importLink(songs) {
    songs = Array.isArray(songs) ? songs : []; const d = document.createElement('dialog'); d.className = 'tn-ask'; d.innerHTML = `<h2>قائمة جديدة</h2><p class="hint">${songs.length ? 'اكتب اسم القائمة' : 'اكتب اسم، أو حط رابط من أي موقع أغاني. وتقدر تحط كذا رابط مع بعض، كل واحد في سطر.'}</p><textarea dir="auto" rows="${songs.length ? 1 : 4}" spellcheck="false" placeholder="${songs.length ? 'اسم القائمة' : 'https://…'}"></textarea>${songs.length ? '' : `<p class="hint tn-own">أو من الأغاني اللي على جهازك:</p><div class="tn-chips"><button type="button" class="chip" data-pc="dir">مجلد كامل</button><button type="button" class="chip" data-pc="">أغاني أختارها</button></div><p class="hint tn-own">قائمتك خاصة، أو تبي مكتبتك كلها؟ افتحها من حسابك:</p><div class="tn-chips">${SIGN.map(([n], i) => `<button type="button" class="chip" data-o="${i}">${n}</button>`).join('')}</div>`}<div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>تم</button></div>`;
    here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal(); const inp = d.querySelector('textarea'); inp.focus(); d.querySelector('[data-x]').onclick = () => d.close(); d.querySelectorAll('[data-pc]').forEach((b) => b.onclick = () => { d.close(); fromPc(b.dataset.pc); }); d.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => { d.close(); siteWindow(SIGN[Number(b.dataset.o)][1]); });
    const go_ = () => { const v = inp.value.trim(); if (!v) return; const l = linksIn(v); d.close(); if (!songs.length && l.length > 1) return void openLinks(l); if (!songs.length && isLink(v)) return void openLink(v); lists().push({ name: v.replace(/\s+/g, ' ').slice(0, 60), tracks: songs.map(trim), cover: songs[0]?.th || '' }); save(); pushRemote(); toast(`سويت قائمة "${v.slice(0, 60)}"`); if (view_.k === 'lib') draw(); else drawNav(); };
    d.querySelector('[data-ok]').onclick = go_; inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go_(); } };
  }
  const linksIn = (x) => [...new Set(String(x).match(/https?:\/\/[^\s<>"،]+|spotify:[\w:]+/gi) || [])];
  // your lists shuffled together, whatever site each one came from
  function blend(pre) {
    const all = [...((D().liked || []).length ? [{ name: 'اللي عجبتني', tracks: D().liked, like: 1 }] : []), ...lists().filter((x) => x.tracks.length)]; if (!all.length) return toast('ما عندك قوائم للحين. حط رابط أول قائمة من "قائمة جديدة"');
    const on_ = new Set(pre?.length ? pre : D().blend?.length ? all.filter((x) => D().blend.includes(x.src || x.name)) : all), d = document.createElement('dialog'); d.className = 'tn-ask tn-blend';
    const songs = () => { const seen = new Set(); return all.filter((x) => on_.has(x)).flatMap((x) => x.tracks).filter((x) => { const k = (x.t + '|' + String(x.a).split(/[,،]/)[0]).toLowerCase(); return !seen.has(k) && seen.add(k); }); };
    const site = (u) => (!u ? '' : /^pc:/.test(u) ? 'من جهازك' : /apple|^\/(library|[a-z]{2}\/)/.test(u) ? 'Apple Music' : /^\w{22}$/.test(u) ? 'Spotify' : /^dz/.test(u) ? 'Deezer' : /^sc|soundcloud/.test(u) ? 'SoundCloud' : /tidal/.test(u) ? 'TIDAL' : /anghami/.test(u) ? 'Anghami' : /^(PL|OLAK|UU|FL|RD)/.test(u) ? 'YouTube' : (/^(?:https?:\/\/)?(?:www\.)?([\w.-]+\.\w+)/.exec(u) || [])[1] || '');
    d.innerHTML = `<h2>اخلط قوائمك</h2><p class="hint">علّم على القوائم اللي تبيها، من أي موقع كانت، وتنخلط مع بعض بدون تكرار.</p><div class="tn-bl">${all.map((x, i) => `<button type="button" data-i="${i}" role="checkbox"><span class="tn-th">${img(art({ th: x.cover || (x.bare ? '' : x.tracks[0]?.th || x.tracks[0]?.cv) }, 120)) || `<i>${x.like ? IC.heart : IC.note}</i>`}</span><span class="tn-tt"><b dir="auto">${esc(x.name)}</b><small>${num(x.tracks.length)}${site(x.src) ? ` • <bdi>${esc(site(x.src))}</bdi>` : ''}</small></span><i class="tick"></i></button>`).join('')}</div><div class="actions"><button type="button" class="btn ghost" data-every></button><button type="button" class="btn ghost" data-save>اجمعها في قائمة</button><button type="button" class="btn primary" data-go></button></div>`;
    const go_ = d.querySelector('[data-go]'), ev = d.querySelector('[data-every]'), paint_ = () => { const n = songs().length; d.querySelectorAll('[data-i]').forEach((b) => b.setAttribute('aria-checked', on_.has(all[b.dataset.i]))); go_.textContent = n ? `شفل ${num(n)}` : 'شفل'; go_.disabled = d.querySelector('[data-save]').disabled = !n; ev.textContent = on_.size === all.length ? 'شيل الكل' : 'علّم الكل'; };
    d.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { const x = all[b.dataset.i]; on_.has(x) ? on_.delete(x) : on_.add(x); paint_(); }); ev.onclick = () => { if (on_.size === all.length) on_.clear(); else all.forEach((x) => on_.add(x)); paint_(); };
    go_.onclick = () => { const l = songs(); D().blend = all.filter((x) => on_.has(x)).map((x) => x.src || x.name); save(); d.close(); later('blend', l, mix(l), ''); toast(`خلط بين ${on_.size === 1 ? 'قائمة وحدة' : on_.size === 2 ? 'قائمتين' : on_.size + (on_.size < 11 ? ' قوائم' : ' قائمة')}، ${num(l.length)}`, 4000); };
    d.querySelector('[data-save]').onclick = () => { const l = songs(), n = [...on_].map((x) => x.name).slice(0, 3).join(' + ').slice(0, 60); d.close(); lists().push({ name: n, tracks: l.map((x) => ({ ...x })), cover: l.find((x) => x.th)?.th || '', ...(l.some((x) => !x.v && !x.no) ? { todo: true } : {}) }); save(); pushRemote(); go({ k: 'mine', n: lists().length - 1 }); lookUp(); };
    here().appendChild(d); d.addEventListener('close', () => d.remove()); paint_(); d.showModal();
  }
  // the songs on this PC: a few files, or a whole folder as a list
  async function fromPc(kind, dir) {
    if (dir || kind) toast('أقرأ المجلد…', 60000); const r = await ask('files', { kind, dir }); if (!r || r.canceled) return toast(r ? 'ما اخترت شي' : 'ما قدرت أقرأها'); if (!r.tracks.length) return toast('ما لقيت أغاني هنا');
    if (!r.src && r.tracks.length === 1) { toast(`"${r.tracks[0].t}"`); return playOne(r.tracks[0]); } const L = saveList(r); go({ k: 'mine', n: lists().indexOf(L) });
  }
  const isLink = (x) => /https?:\/\/\S+\.\S+/i.test(x) || /^(https?:\/\/|spotify:)\S+$/i.test(x) || /^(www\.)?[\w-]+(\.[\w-]+)*\.(com|be|link|fi|sc|co|net)\/\S+$/i.test(x);
  async function openLink(link, quiet) { // a list is kept with yours and opened; one song just plays
    link = (/https?:\/\/\S+/i.exec(link)?.[0] || link).trim(); /* (a link inside words too: "Listen to … on Apple Music https://…") */ if (/^spotify:/.test(link)) link = 'https://open.spotify.com/' + link.slice(8).replace(/:/g, '/'); if (!/^https?:/i.test(link)) link = 'https://' + link; if (/spotify\.com\/collection/.test(link)) { if (quiet) return { fail: link }; return siteWindow(link); }
    if (quiet !== 'all') toast('أجيب القائمة…', 60000); const count = (n) => { if (n && quiet !== 'all') toast(`أجيب القائمة… ${n}`, 60000); }, look = setInterval(async () => { const p = await ask('progress'); if (p) count(`${p.n} من ${p.of}`); }, 1200);
    let a; try { a = await ask('link', { url: link }); } finally { clearInterval(look); } let r = a?.tracks?.length ? a : null; const src = a?.src || link.replace(/[?#].*$/, '');
    if (r?.one) return quiet ? { one: r.tracks[0] } : (toast(`"${r.tracks[0].t}"`), playOne(r.tracks[0])); const at = () => lists().findIndex((x) => x.src === src), show = () => { if (quiet) return; if (!root.isConnected) goPage('music'); go({ k: 'mine', n: at() }); };
    if (a?.page || !a) { const p = await readPage(a?.page || link, count); if (p?.tracks?.length > (r?.tracks.length || 0)) r = { ...r, ...p, t: r?.t || p.t, th: r?.th || p.th, full: !(p.total > p.tracks.length) }; } // (more than the site gives away at once, or a site that has to be opened)
    if (!r) { if (at() >= 0) { if (!quiet) toast('ما قدرت أحدّثها الحين، هذي اللي عندك'); show(); return { n: at() }; } if (quiet) return { fail: link }; return siteWindow(a?.page || link, src, null, a?.sign || /open\.spotify\.com\/playlist|\/library\/(playlist|albums)\//.test(a?.page || link) ? a?.page || link : ''); }
    saveList({ ...r, src }, quiet === 'all'); show(); return { n: at() };
  }
  async function openLinks(l) { // several at once: every one becomes a list (loose songs go in one of their own), then they're ready to be shuffled together
    const got = [], ones = [], bad = []; for (let i = 0; i < l.length; i++) { toast(`أجيب ${i + 1} من ${l.length}…`, 90000); const r = await openLink(l[i], 'all').catch(() => null); if (r?.one) ones.push(r.one); else if (r?.n >= 0) got.push(lists()[r.n]); else bad.push(l[i]); }
    if (ones.length) { const L = { name: `أغاني من روابط ${new Date().toLocaleDateString('en-GB').slice(0, 5)}`, tracks: ones.map(trim), cover: ones[0].cv || ones[0].th || '' }; if (ones.some((x) => !x.v)) L.todo = true; lists().push(L); got.push(L); save(); pushRemote(); if (L.todo) lookUp(); }
    if (!root.isConnected) goPage('music'); go({ k: 'lib' }); draw(); toast(bad.length ? `جبت ${got.length}، و${bad.length} ما فتحت: ${bad[0].slice(0, 60)}` : 'وصلت كلها', 7000); if (got.length > 1) blend(got);
  }
  function delList(n) { const L = lists()[n]; if (!L) return; lists().splice(n, 1); save(); pushRemote(); trail = trail.filter((x) => x.k !== 'mine'); if (view_.k === 'mine') go({ k: 'lib' }, true); else draw(); toast(`انحذفت "${L.name}"`, 6000, { label: 'تراجع', run: () => { lists().splice(n, 0, L); save(); pushRemote(); if (view_.k === 'lib') draw(); if (L.todo) lookUp(); } }); }
  const noLiked = () => siteWindow(SIGN[0][1]);
  function saveList(v, quiet) { // an album or a list, kept with yours. The same one again: what's new in it is added, and its order is the site's
    const was = v.src && lists().find((x) => x.src === v.src), fresh = v.tracks.map((x) => trim({ cv: v.th, ...x })), short = v.full === false || v.total > v.tracks.length;
    if (was) {
      const key = (x) => (x.t + '|' + String(x.a).split(/[,،]/)[0]).toLowerCase(), have = new Map(), used = new Set(); for (const x of was.tracks) { have.set(key(x), x); }
      const next = fresh.map((x) => { const o = have.get(key(x)); if (o && !used.has(o)) { used.add(o); if (x.o) o.o = x.o; return o; } return x; }), added = next.filter((x) => !used.has(x)).length, rest_ = was.tracks.filter((x) => !used.has(x));
      was.tracks = [...next, ...rest_]; was.short = short ? 1 : undefined; if (was.tracks.some((x) => !x.v && !x.no)) was.todo = true; save(); pushRemote(); if (!quiet) toast(added ? `انضافت ${num(added)} لـ "${was.name}"` : `"${was.name}" كاملة عندك، ${num(was.tracks.length)}`, 4500); if (was.todo) lookUp(); if (view_.k === 'mine' && lists()[view_.n] === was || view_.k === 'lib') draw(); return was;
    }
    const L = { name: String(v.t || 'قائمة').slice(0, 60), tracks: fresh, cover: v.th || v.tracks[0]?.th || '', ...(v.src ? { src: v.src } : {}), ...(short ? { short: 1 } : {}) }; if (v.tracks.some((x) => !x.v)) L.todo = true;
    lists().push(L); save(); pushRemote(); if (!quiet) toast(`انحفظت "${L.name}" في مكتبتك، ${num(L.tracks.length)}`, 4000); if (view_.k === 'lib') draw(); else drawNav(); if (L.todo) lookUp(); return L;
  }
  const patch = (x) => { for (const r of body.querySelectorAll('.tn-row')) if (songAt(r) === x) { const h = r.querySelector('.tn-th'), i = h.querySelector('img'); if (!i && art(x)) { h.querySelector('em')?.remove(); h.insertAdjacentHTML('afterbegin', img(art(x, 120))); } else if (i && art(x)) i.src = art(x, 120); const d = r.querySelector('.tn-d'); if (d && x.d) d.textContent = time(x.d); return; } }; // (that line alone: the list isn't drawn again under your mouse)
  // songs that came from Spotify are only names: each one is found quietly in the background (so covers show and the phone can play them)
  async function lookUp() {
    if (lookUp.on || away) return; lookUp.on = true;
    try {
      for (let L; (L = lists().find((x) => x.todo));) {
        const todo = L.tracks.filter((x) => !x.v && !x.no); let fails = 0, n = 0;
        await Promise.all([0, 1, 2].map(async () => { while (todo.length && fails < 4) { const x = todo.shift(), r = await pv.songs('match', { t: { t: x.t, a: x.a, d: x.d }, lang: data.settings.lang || 'ar' }).catch(() => null); if (!r?.ok) { fails++; todo.push(x); await new Promise((z) => setTimeout(z, 3000)); continue; } fails = 0; if (r.r) Object.assign(x, { v: r.r.v, th: r.r.th || x.th || x.cv || '', m: 2, ...(x.d ? {} : { d: r.r.d }) }); else x.no = 1; patch(x); if (++n % 25 === 0) save(); await new Promise((z) => setTimeout(z, 200)); } }));
        if (fails >= 4) { save(); setTimeout(lookUp, 10 * 60e3); return; } // no internet: carried on later
        if (!L.bare) L.cover ||= L.tracks.find((x) => x.th)?.th || ''; delete L.todo; save(); pushRemote(); if (view_.k === 'lib') { view_.top = body.scrollTop; draw(); } else drawNav();
      }
    } finally { lookUp.on = false; }
  }
  setTimeout(() => { if (typeof data !== 'undefined' && data && lists().some((x) => x.todo)) lookUp(); }, 25000);
  // A music site's page, read like a person would: every row that is a song, scrolled to its end. Known sites by their own marks;
  // any other one by what a list of songs looks like (many rows alike, each with a length like 3:45). Runs inside that page
  const READ = async (quick, want) => {
    const w = (m) => new Promise((r) => setTimeout(r, m)), H = location.hostname;
    if (/(^|\.)music\.apple\.com$/.test(H) || window.SB_MK) { // Apple Music's page hands over a list itself, to its end (yours too, once you're signed in there)
      const p = new URL(want && /playlist|album/.test(want) ? want : location.href).pathname, m = /\/(library\/)?(playlist|albums?)\/(?:[^/]+\/)?((?:pl|p|l)\.[\w-]+|\d+)/.exec(p); let M = null;
      const lib = !m && /\/library\/(songs|all-songs|recently-added|artists|albums)?\/?$/.test(p), all = want === '*all';
      if (m || lib || all) for (let i = 0; i < 40 && !M; i++) { try { const k = MusicKit.getInstance(); if (k?.api?.music) M = k; } catch {} if (!M) await w(300); }
      if (M) { if ((all || lib || m[1]) && !M.isAuthorized) return { error: 'sign' };
        const pic = (a) => String(a?.url || '').replace('{w}', 300).replace('{h}', 300).replace('{f}', 'jpg'), bit = async (u, q) => { for (let i = 0; ; i++) try { return (await M.api.music(u, q)).data; } catch (e) { if (i >= 5) throw e; await w(700 * 2 ** i); } }; // (Apple says "too many" in the middle of a long list: it's asked again, not given up on)
        const whole = async (u) => { // a list to its very end. What was read stays, even if the end can't be reached
          const out = []; let at = 0, total = 0, cut = false; for (let n = 0; n < 400; n++) { let r; try { r = await bit(u, { limit: 100, offset: at }); } catch { cut = at > 0; if (!at) throw new Error('none'); break; } const l = r.data || []; total = r.meta?.total || total; for (const x of l) if (x.attributes?.name) out.push({ t: x.attributes.name, a: x.attributes.artistName || '', d: Math.round((x.attributes.durationInMillis || 0) / 1000), cv: pic(x.attributes.artwork) }); window.__sbRead = (window.__sbMore || '') + out.length + (total ? '/' + total : ''); const next = Number((/[?&]offset=(\d+)/.exec(r.next || '') || [])[1]); if (!r.next || !(next > at)) break; at = next; }
          return { tracks: out, total: Math.max(out.length, cut ? out.length + 1 : 0) }; };
        try {
          if (all) { // everything of yours: every playlist, and the songs of the library
            const ls = []; for (let at = 0; ;) { const r = await bit('/v1/me/library/playlists', { limit: 100, offset: at }), n = Number((/[?&]offset=(\d+)/.exec(r.next || '') || [])[1]); ls.push(...(r.data || [])); if (!(n > at)) break; at = n; } const out = [];
            for (let i = 0; i < ls.length; i++) { window.__sbMore = `${i + 1}/${ls.length} · `; const r = await whole(`/v1/me/library/playlists/${ls[i].id}/tracks`).catch(() => null); if (r?.tracks.length) out.push({ t: ls[i].attributes?.name || '', th: pic(ls[i].attributes?.artwork) || r.tracks[0].cv, tracks: r.tracks, total: r.total, src: '/library/playlist/' + ls[i].id }); }
            window.__sbMore = ''; const r = await whole('/v1/me/library/songs').catch(() => null); if (r?.tracks.length) out.push({ t: 'مكتبتي في Apple Music', th: r.tracks[0].cv, tracks: r.tracks, total: r.total, src: '/library/songs' }); return { all: out, tracks: out.flatMap((x) => x.tracks).slice(0, 1) };
          }
          if (lib) { const r = await whole('/v1/me/library/songs'); if (r.tracks.length) return { t: 'مكتبتي في Apple Music', th: r.tracks[0].cv, full: true, src: '/library/songs', ...r }; }
          else { const k = (m[1] ? '/v1/me/library/' : `/v1/catalog/${(/^\/([a-z]{2})\//.exec(p) || [])[1] || M.storefrontId || 'us'}/`) + (m[2] === 'playlist' ? 'playlists/' : 'albums/') + m[3], h = await bit(k).then((r) => r.data[0].attributes).catch(() => ({})), r = await whole(k + '/tracks'); if (r.tracks.length) return { t: h.name || document.title, th: pic(h.artwork), full: true, ...r }; }
        } catch {}
      }
    }
    const secs = (x) => String(x || '').split(':').reduce((a, b) => a * 60 + Number(b), 0), TM = /^\d{1,2}(:\d{2}){1,2}$/, tx = (e) => (e?.textContent || '').replace(/\s+/g, ' ').trim();
    const K = /spotify\.com$/.test(H) || document.querySelector('[data-testid="tracklist-row"]') ? { row: '[data-testid="tracklist-row"]', t: '[data-testid="internal-track-link"], [aria-colindex="2"] [dir="auto"]', a: '[aria-colindex="2"] a[href*="/artist/"]', name: 'main h1, [data-testid="entityTitle"]', id: 'a[href*="/track/"]', grid: '[role="grid"]' }
      : /soundcloud\.com$/.test(H) ? { row: '.trackList__item, .systemPlaylistTrackList__item, .soundList__item, .badgeList__item', t: '.trackItem__trackTitle, .soundTitle__title', a: '.trackItem__username, .soundTitle__username', name: 'h1' }
      : /tidal\.com$/.test(H) ? { row: '[data-test="tracklist-row"]', t: '[data-test="table-cell-title"]', a: '[data-test="track-row-artist"]', d: '[data-test="duration"]', name: '[data-test="title"], h1' }
      : /music\.apple\.com$/.test(H) ? { row: '.songs-list-row', t: '.songs-list-row__song-name', a: '.songs-list-row__by-line, .songs-list__col--secondary', d: '.songs-list-row__length', name: 'h1' }
      : /music\.amazon\./.test(H) ? { row: 'music-text-row, music-image-row', t: 'x-x', a: 'x-x', at: ['primary-text', 'secondary-text-1', 'secondary-text-3'], name: 'music-detail-header, h1' } : null;
    const guess = () => { const G = new Map(); for (const e of document.querySelectorAll('body *')) { if (e.children.length || !TM.test(tx(e))) continue; let x = e; for (let i = 0; i < 9 && x.parentElement; i++, x = x.parentElement) { const s = [...x.parentElement.children].filter((y) => y.tagName === x.tagName); if (s.length >= 3 && s.filter((y) => /\d{1,2}:\d{2}/.test(y.textContent)).length >= Math.min(3, s.length)) { G.set(x.parentElement, (G.get(x.parentElement) || 0) + 1); break; } } }
      const p = [...G].sort((a, b) => b[1] - a[1])[0]; if (!p || p[1] < 3) return []; const same = (x) => x === p[0] || (x.tagName === p[0].tagName && x.className === p[0].className); return G.size > 1 ? [...G.keys()].filter(same).sort((x, y) => (x.compareDocumentPosition(y) & 4 ? -1 : 1)).flatMap((x) => [...x.children]) : [...p[0].children]; };
    const rows = () => { if (!K) return guess(); const g = K.grid && document.querySelector(K.row)?.closest(K.grid); return [...(g || document).querySelectorAll(K.row)]; };
    for (let i = 0; i < (quick ? 20 : 40) && !rows().length; i++) await w(300); if (!rows().length) return { error: 'empty', title: document.title };
    const got = new Map(), g0 = K?.grid && document.querySelector(K.row)?.closest(K.grid), total = g0 ? Number(g0.getAttribute('aria-rowcount')) - 1 : 0;
    const take = () => { for (const r of rows()) { let t, a, d; if (K?.at) { [t, a, d] = K.at.map((n) => r.getAttribute(n) || ''); } else if (K) { t = tx(r.querySelector(K.t)); a = [...new Set([...r.querySelectorAll(K.a)].flatMap((e) => { const l = e.tagName === 'A' ? [] : [...e.querySelectorAll('a')]; return l.length > 1 ? l.map(tx) : [tx(e)]; }).filter(Boolean))].join(', '); d = tx(r.querySelector(K.d || 'x-x')); if (!TM.test(d)) d = [...r.querySelectorAll('*')].filter((e) => !e.children.length).map(tx).reverse().find((x) => TM.test(x)) || ''; }
      else { const l = (r.innerText || '').split('\n').map((x) => x.trim()).filter((x) => x && !/^(\d+|E|•|·|\.\.\.|…|explicit)$/i.test(x)); d = l.find((x) => TM.test(x)) || ''; const q = l.filter((x) => !TM.test(x)); t = q[0]; a = q[1] || ''; }
      if (!t) continue; const i = g0 ? r.closest('[aria-rowindex]')?.getAttribute('aria-rowindex') : r.dataset.index, k = i ? i : t + '|' + a + '|' + d; if (!got.has(k)) got.set(k, { t: t.replace(/\s+$/, ''), a, d: d ? secs(d) : 0, ...((o) => (o ? { o: 'spotify:track:' + o } : {}))(K?.id && (/\/track\/(\w{22})/.exec(r.querySelector(K.id)?.href || '') || [])[1]), n: i ? Number(i) : got.size }); } };
    let sc = rows()[0]; while (sc && !(sc.scrollHeight > sc.clientHeight + 50 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; sc ||= document.scrollingElement; sc.scrollTop = 0; await w(400); take();
    const t0 = Date.now(); for (let still = 0; still < (total ? 14 : 12) && (!total || got.size < total) && Date.now() - t0 < 900000;) { const n = got.size; sc.scrollTop += Math.max(300, sc.clientHeight * .85); window.dispatchEvent(new Event('scroll')); await w(still ? 550 : 220); take(); still = got.size === n ? still + 1 : 0; window.__sbRead = got.size + (total ? '/' + total : ''); }
    return { t: tx(document.querySelector(K?.name || 'h1')) || document.title, th: document.querySelector('meta[property="og:image"]')?.content || '', total: total || got.size, full: true, tracks: [...got.values()].sort((a, b) => a.n - b.n).map(({ n, ...x }) => x) };
  };
  async function readPage(url, say) { // the same, in a page nobody sees
    if (!inElectron || !/^https?:/.test(url)) return null; const w = document.createElement('webview'), box_ = document.createElement('div'); box_.className = 'tn-peek'; w.setAttribute('partition', 'persist:preview'); w.setAttribute('webpreferences', 'backgroundThrottling=no'); w.src = url; box_.append(w); document.body.append(box_);
    let live = 0; try { return await Promise.race([new Promise((ok) => { let t = 0, on_ = false; const go_ = () => { if (on_) return; clearTimeout(t); t = setTimeout(async () => { on_ = true; try { w.setAudioMuted(true); } catch {} ok(await w.executeJavaScript(`(${READ})(false, ${JSON.stringify(url)})`, true).catch(() => null)); }, 1200); }; w.addEventListener('dom-ready', go_); w.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) ok(null); }); }),
      new Promise((ok) => { let was = '', at = Date.now(); live = setInterval(async () => { const n = await w.executeJavaScript('window.__sbRead || ""').catch(() => ''); if (n !== was) { was = n; at = Date.now(); say?.(n); } else if (Date.now() - at > 60000) ok(null); }, 1500); })]); } finally { clearInterval(live); box_.remove(); }
  }
  // the site itself, for a list only you can open: you sign in to it yourself, open the list and press one button.
  // Only the names on that page are read; what you type goes to that site alone
  function siteWindow(url, src, year, want) { // want: the list you asked for. It's read by itself the moment it opens for you
    closePanel(true); if (!window.SOLO && window.POP?.has('songs')) pv.popFocus(''); if (document.getElementById('tnSp')) return; const el = document.createElement('div'); el.id = 'tnSp'; el.dir = rtl() ? 'rtl' : 'ltr'; const HOME = window.SB_SP_PAGE || url;
    el.innerHTML = `<header><button class="btn ghost" data-b>رجوع</button><div><b dir="auto"></b><small>${year ? year.hint : want ? 'هالقائمة خاصة: سجّل دخولك هنا مرة وحدة، وأجيبها لك لحالي' : 'سجّل دخولك في الموقع، افتح قائمتك، واضغط "هات هالقائمة"'}</small></div>${year ? '' : '<button class="btn ghost" data-all hidden>كل قوائمي ومكتبتي</button><button class="btn primary" data-get>هات هالقائمة</button>'}<button class="btn ghost" data-x>إغلاق</button></header><webview partition="persist:preview" allowpopups src="${esc(HOME)}"></webview>`;
    document.body.appendChild(el); const w = el.querySelector('webview'), get = el.querySelector('[data-get]'), every = el.querySelector('[data-all]'); let busy = false, tick = 0; const isApple = () => { try { return /(^|\.)music\.apple\.com$/.test(new URL(w.getURL()).hostname) || !!window.SB_MK; } catch { return false; } }; if (every) for (const ev of ['did-navigate', 'did-navigate-in-page', 'dom-ready']) w.addEventListener(ev, () => { every.hidden = !isApple(); });
    const close = () => { clearInterval(tick); el.remove(); window.removeEventListener('keydown', esc_, true); }, esc_ = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }; window.addEventListener('keydown', esc_, true);
    w.addEventListener('dom-ready', () => { try { pv.songsSite(w.getWebContentsId()); } catch {} }); // (its sign-in windows may open)
    w.addEventListener('page-title-updated', (e) => { el.querySelector('header b').textContent = e.title; }); el.querySelector('[data-x]').onclick = close; el.querySelector('[data-b]').onclick = () => { try { if (w.canGoBack()) w.goBack(); } catch {} };
    if (year?.check) { tick = setInterval(async () => { if (busy) return; busy = true; const ok = await year.check().catch(() => false); busy = false; if (ok && el.isConnected) { close(); year.got(); } }, 1500); return; }
    if (year) { // nothing to press: as soon as the list is there it's read
      tick = setInterval(async () => { if (busy) return; busy = true; try { const n = await w.executeJavaScript(`(/\\/playlist\\//.test(location.pathname) || ${!!window.SB_SP_PAGE}) ? document.querySelectorAll('[data-testid="tracklist-row"]').length : 0`, true); if (n >= 5) { const r_ = await w.executeJavaScript(`(${READ})(true)`, true); if (r_?.tracks?.length >= 5 && el.isConnected) { close(); year.got(r_); } } } catch {} busy = false; }, 1500); return;
    }
    if (want) { // looked at every moment: as soon as it's yours to see, it's fetched
      const id = (/(?:p|l|pl)\.[\w-]+$|\w{20,}$/.exec(want.replace(/[?#].*$/, '')) || [])[0] || want; let back = false; const look = setInterval(async () => {
        if (!el.isConnected) return clearInterval(look); if (busy) return;
        const s = await w.executeJavaScript(`(() => { const here = location.href.includes(${JSON.stringify(id)}); if (/(^|\\.)apple\\.com$/.test(location.hostname) || window.SB_MK) { try { return MusicKit.getInstance().isAuthorized ? 'go' : ''; } catch { return ''; } } return here && document.querySelectorAll('[data-testid="tracklist-row"]').length ? 'go' : !here && /open\\.spotify\\.com$/.test(location.hostname) && document.querySelector('[data-testid="user-widget-link"]') ? 'back' : ''; })()`, true).catch(() => '');
        if (s === 'go') { clearInterval(look); get.onclick(); } else if (s === 'back' && !back) { back = true; w.loadURL(want).catch(() => {}); }
      }, 1500);
    }
    const grab = async (btn, what) => {
      if (busy) return; busy = true; get.disabled = every.disabled = true; const label = btn.textContent; let u = ''; try { u = w.getURL(); w.setAudioMuted(true); } catch {} btn.textContent = 'أقراها…';
      tick = setInterval(() => w.executeJavaScript('window.__sbRead || ""').then((x) => { if (x && busy) btn.textContent = `أقراها… ${x}`; }).catch(() => {}), 500);
      const r_ = await w.executeJavaScript(`(${READ})(true, ${JSON.stringify(what || '')})`, true).catch(() => null); clearInterval(tick); busy = false; if (!el.isConnected) return; btn.textContent = label; get.disabled = every.disabled = false;
      if (r_?.error === 'sign') return toast('سجّل دخولك في الموقع أول، وبعدها اضغط', 5000);
      if (!r_?.tracks?.length) return toast('ما لقيت أغاني هنا. افتح قائمة تطلع أغانيها قدامك، وبعدها اضغط', 5000);
      if (r_.all) { close(); let n = 0; for (const x of r_.all) { saveList(x, true); n += x.tracks.length; } if (!root.isConnected) goPage('music'); go({ k: 'lib' }); draw(); return toast(`وصلت ${r_.all.length} من قوائمك، فيها ${num(n)}`, 7000); }
      if (want) close(); const L = saveList({ t: /collection\/tracks/.test(u) ? 'اللي عجبتني في سبوتيفاي' : r_.t, th: r_.th, tracks: r_.tracks, total: r_.total, src: r_.src || src || u.replace(/[?#].*$/, '') }); if (want) { if (!root.isConnected) goPage('music'); go({ k: 'mine', n: lists().indexOf(L) }); } if (r_.tracks.length < r_.total) toast(`قريت ${r_.tracks.length} من ${r_.total}. اضغط مرة ثانية ويكمّل الباقي`, 6000);
    };
    get.onclick = () => grab(get, want); every.onclick = () => grab(every, '*all');
  }

  // ---------- Counting what you hear where it belongs ----------
  // Spotify and SoundCloud only count a song their own player played. So a song of theirs can be left to them: same page, same buttons, same queue
  function askReal() { (D().real ||= {}).asked = 1; save(); toast('تبي أغاني سبوتيفاي تنحسب في حسابك وتدخل في Wrapped؟', 20000, { label: 'خلها تنحسب', run: realBox }); }
  // "gaming": the song goes down by itself while somebody talks in Discord (D().duck: how much of it is left, 0 = off)
  function duckSync() { const w = !!(inElectron && !away && ((duckAt() && cur() && st.on) || voice.box)); if (away) { voice.run = false; return; } if (w === voice.run) return; voice.run = w; pv.voiceRun?.(w); if (!w && voice.talk) { voice.talk = false; js('duck(1)'); } }
  pv.onVoice?.((x) => { if ('found' in x) voice.found = x.found; if ('talk' in x && x.talk !== voice.talk) { voice.talk = x.talk; js(`duck(${duckNow()})`); } voice.box?.(); });
  function duckBox() {
    const d = document.createElement('dialog'); d.className = 'tn-fx';
    const draw_ = () => { const v = duckAt(); d.innerHTML = `<h2>خفض الصوت وقت الكلام</h2><button type="button" class="tn-sw2" data-k role="switch" aria-checked="${!!v}"><span><b>وطّ الأغنية لما أحد يتكلم</b><small>أول ما يتكلم أحد في ديسكورد تنزل الأغنية، ولما يسكت ترجع. يشتغل وأنت داخل اللعبة</small></span><i></i></button>
      ${v ? `<h3>قد إيش توطى</h3><div class="tn-chips">${[[.55, 'شوي'], [.3, 'نص نص'], [.12, 'كثير'], [0.001, 'تسكت']].map(([k, n]) => `<button type="button" class="chip ${v === k ? 'on' : ''}" data-v="${k}">${n}</button>`).join('')}</div>` : ''}<p class="hint tn-live"></p><div class="actions"><button type="button" class="btn primary" data-x>تم</button></div>`;
      d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-k]').onclick = () => set_(v ? 0 : D().duckWas || .3); d.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => set_(Number(b.dataset.v))); live(); };
    const set_ = (v) => { if (v) D().duckWas = v; D().duck = v; save(); js(`duck(${duckNow()})`); draw_(); duckSync(); }, live = () => { const p = d.querySelector('.tn-live'); if (p) p.textContent = voice.talk ? '🗣️ أحد يتكلم الحين' : voice.found ? '🎧 ديسكورد شغّال، وما أحد يتكلم' : voice.found === false ? 'ما أسمع ديسكورد الحين. ادخل مكالمة وتلقاه هنا' : 'أدوّر على ديسكورد…'; };
    voice.box = live; draw_(); here().appendChild(d); d.addEventListener('close', () => { voice.box = null; duckSync(); d.remove(); }); d.showModal(); duckSync();
  }
  function realBox() {
    const R = (D().real ||= {}); R.asked = 1; const d = document.createElement('dialog'); d.className = 'tn-fx'; const sw = (k, t, s_) => `<button type="button" class="tn-sw2" data-k="${k}" role="switch" aria-checked="${!!R[k]}"><span><b>${t}</b><small>${s_}</small></span><i></i></button>`;
    const draw_ = () => { d.innerHTML = `<h2>احسب السماع في حسابك</h2><p class="hint">سبوتيفاي وساوند كلاود ما يحسبون إلا اللي يشتغل من عندهم. شغّلها هنا، والأغنية تطلع من المصدر نفسه وتبقى الأزرار والطابور من البرنامج.</p>${sw('sp', 'سبوتيفاي', 'أغاني القوائم اللي جبتها من سبوتيفاي تشتغل من برنامجه وهو مصغّر، وتدخل في Wrapped')}${sw('sc', 'SoundCloud', 'أغاني ساوند كلاود تشتغل من موقعه بحسابك، وتدخل في سجل سمعك')}<p class="hint">مع سبوتيفاي ما تشتغل جودة الصوت والسرعة، لأن الصوت يطلع من برنامجه. واللي حسابه مجاني تجيه إعلانات سبوتيفاي.</p><div class="actions"><button type="button" class="btn primary" data-x>تم</button></div>`;
      d.querySelector('[data-x]').onclick = () => d.close(); d.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => flip(b.dataset.k)); };
    const flip = async (k) => {
      if (R[k]) { R[k] = false; save(); draw_(); if (k === 'sp' && sp) start(pos()); return paint(true); }
      if (k === 'sp') { const l = await pv.musicApps().catch(() => []); if (!l.some((a) => /^spotify/i.test(a.name))) return toast('ركّب برنامج سبوتيفاي على الجهاز وسجّل دخولك فيه أول', 6000); R.sp = true; spOff = 0; save(); draw_(); paint(true); toast('تمام، من الأغنية الجاية تنحسب في سبوتيفاي', 4000); for (const L of [...lists()]) if (/^\w{22}$/.test(L.src || '') && !L.tracks.some((x) => x.o)) await openLink(linkFor(L.src), 'all').catch(() => {}); return; }
      const on_ = () => { R.sc = true; scOff = 0; save(); paint(true); toast('تمام، أغاني ساوند كلاود صارت تنحسب في حسابك', 4000); }; if (await pv.scIn()) { on_(); return draw_(); }
      d.close(); siteWindow('https://soundcloud.com/signin', '', { hint: 'سجّل دخولك في ساوند كلاود مرة وحدة، وتنقفل هالنافذة لحالها', check: () => pv.scIn(), got: on_ });
    };
    draw_(); here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
  }

  // ---------- Your year ----------
  // It's Spotify's: when your "Your Top Songs" of the year is out there, it shows here too. Once you've signed in to Spotify in
  // the app it's looked at quietly once a day while it's the season (December and January)
  const YEAR = () => { const d = new Date(); return d.getMonth() < 1 ? d.getFullYear() - 1 : d.getFullYear(); }, SEASON = () => [11, 0].includes(new Date().getMonth());
  const TOPS = { 2026: 'https://open.spotify.com/playlist/37i9dQZEVXgvuLLK4005a0' }, topUrl = (y) => window.SB_SP_PAGE || TOPS[y] || `https://open.spotify.com/search/${encodeURIComponent('Your Top Songs ' + y)}/playlists`, who1 = (a) => String(a || '').split(/[,،]/)[0].trim();
  function yearSet(l, quiet) { const y = YEAR(), T = (data.tunesYear ||= {}), was = T.top?.y === y && T.top.l.length; T.top = { y, l: l.slice(0, 100).map((x) => ({ t: x.t, a: x.a, d: x.d, v: '', th: '' })) }; T.on = 1; save(); if (quiet) { if (!was) toast(`طلع ملخص سنتك ${y} من سبوتيفاي`, 9000, { label: 'شوفه', run: () => { if (currentPageId !== 'music') goPage('music'); go({ k: 'year' }); } }); return; } toast(`هذي سنتك ${y} في سبوتيفاي`); if (!root.isConnected) goPage('music'); go({ k: 'year' }, view_.k === 'year'); }
  async function yearGet(loud) {
    if (loud) { const u = topUrl(YEAR()); return siteWindow(window.SB_SP_PAGE || 'https://accounts.spotify.com/login?continue=' + encodeURIComponent(u), '', { hint: 'سجّل دخولك في سبوتيفاي، وأجيب سنتك لحالي أول ما تطلع', got: (r_) => yearSet(r_.tracks) }); } // (already signed in: Spotify goes straight to the list)
    if (yearGet.busy) return; yearGet.busy = true; const r_ = await readPage(topUrl(YEAR())); yearGet.busy = false; (data.tunesYear ||= {}).at = Date.now(); save(); if (r_?.tracks?.length >= 5 && (window.SB_SP_PAGE || /top songs|أكثر|أهم|الأغاني/i.test(r_.t))) yearSet(r_.tracks, true);
  }
  setTimeout(() => { if (typeof data !== 'undefined' && data && on() && SEASON() && data.tunesYear?.on && data.tunesYear.top?.y !== YEAR() && Date.now() - (data.tunesYear.at || 0) > 20 * 36e5 && !window.SB_PAUSED?.()) yearGet(); }, 60000);
  const drawYear = () => {
    const T = data.tunesYear?.top, y = YEAR(), btn = `<div class="tn-acts"><button class="btn ${T ? 'ghost' : 'primary'}" data-act="yearget">${T ? 'حدّثها من سبوتيفاي' : 'جيب سنتي من سبوتيفاي'}</button><button class="btn ghost" data-act="wrapped">افتح Wrapped نفسه</button></div>`;
    if (!T) return `<h2>سنتي في سبوتيفاي</h2>${msg('سنتك تطلع هنا', 'سجّل دخولك في سبوتيفاي مرة وحدة. وكل سنة أول ما ينزل ملخصك عندهم يطلع هنا لحاله', btn)}`;
    const A = new Map(); T.l.forEach((x, i) => { const a = who1(x.a); if (a) { const o = A.get(a) || { n: 0, w: 0 }; o.n++; o.w += 120 - i; A.set(a, o); } }); const arts = [...A].sort((a, b) => b[1].w - a[1].w).slice(0, 5), five = T.l.slice(0, 5), id = put(five), big = five[0];
    return `<div class="tn-year" id="tnYear"><div class="ty-head"><h2>سنتي في سبوتيفاي ${T.y}</h2><span>Silver Bullet</span></div>
      <section class="ty-one"><span class="tn-th">${img(art(big, 500)) || `<i>${IC.note}</i>`}</span><div><small>أغنية السنة</small><b dir="auto">${esc(big.t)}</b><span dir="auto">${esc(big.a)}</span></div></section>
      <section class="ty-big"><small>فنان السنة</small><b dir="auto">${esc(arts[0]?.[0] || '')}</b><small>${arts[0] ? `${num(arts[0][1].n)} من أكثر ${T.l.length} أغنية سمعتها` : ''}</small></section>
      <section><h3>أكثر أغانيك</h3><ol>${five.map((x, i) => `<li data-l="${id}" data-i="${i}"><i>${i + 1}</i><span class="tn-th">${img(art(x, 120))}</span><span class="tn-tt"><b dir="auto">${esc(x.t)}</b><small dir="auto">${esc(x.a)}</small></span></li>`).join('')}</ol></section>
      <section><h3>أكثر فنانينك</h3><ol>${arts.map(([a, o], i) => `<li><i>${i + 1}</i><span class="tn-tt"><b dir="auto">${esc(a)}</b><small>${num(o.n)}</small></span></li>`).join('')}</ol></section>
    </div><div class="tn-acts"><button class="btn primary" data-act="yearpl">شغّلها كلها</button><button class="btn ghost" data-act="yearsave">احفظها صورة</button></div>${btn}`;
  };
  async function yearCovers() { let got = 0; const l = data.tunesYear?.top?.l || []; for (const x of l.slice(0, 5)) if (!x.th) { const m = await ask('match', { t: { t: x.t, a: x.a, d: x.d || 0 } }); if (m) { x.v = m.v; x.th = m.th; got++; } } if (got) { save(); if (view_.k === 'year') draw(); } }
  async function yearSave() { const c = $('#tnYear'); if (!c) return; body.scrollTop = 0; await new Promise((r) => setTimeout(r, 250)); const b = c.getBoundingClientRect(), v = body.getBoundingClientRect(), old = c.style.zoom, k = Math.min(1, (v.height - 8) / b.height); if (k < 1) { c.style.zoom = k; await new Promise((r) => setTimeout(r, 250)); } const q = c.getBoundingClientRect(), r_ = await pv.shotRegion?.({ x: q.left, y: q.top, width: q.width, height: q.height }, `سنتي في سبوتيفاي ${YEAR()}`).catch(() => null); c.style.zoom = old; toast(r_?.ok ? 'انحفظت في صورك وانتسخت، الصقها وين ما تبي' : 'ما قدرت أحفظها', 5000); }
  function yearList() { const T = data.tunesYear?.top; if (!T) return; const src = 'year' + T.y; if (!lists().some((x) => x.src === src)) saveList({ t: `أكثر أغاني ${T.y}`, tracks: T.l, src }); play(T.l, 0, { asis: true }); }
  function wrapped() { siteWindow(`https://www.spotify.com/${data.settings.lang === 'en' ? 'us' : 'sa-ar'}/wrapped/`, '', { hint: 'سبوتيفاي يعرض Wrapped المتحرك في الجوال بس. صوّر الباركود اللي بالصفحة ويفتح لك هناك', got() {} }); }

  // ---------- How the page looks ----------
  const SKINS = [['', 'على شكل البرنامج', ''], ['sp', 'على ستايل سبوتيفاي', 'tajawal'], ['ap', 'على ستايل Apple Music', 'almarai'], ['ci', 'على ستايل Cider', 'almarai'], ['sc', 'على ستايل ساوند كلاود', 'cairo'], ['yt', 'على ستايل يوتيوب ميوزك', 'almarai'], ['td', 'على ستايل TIDAL', 'cairo'], ['cd', 'مسجّل أسطوانات', 'almarai']];
  const wave = (t, N = 220) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; let d = ''; for (let i = 0; i < N; i++) { h = (h * 1103515245 + 12345) >>> 0; const k = Math.max(5, (.3 + .7 * ((h >>> 16) % 100) / 100) * (.55 + .45 * Math.sin(i / 17 + (h % 3))) * 44); d += `M${i * 4} ${23 - k / 2}h2.600v${k.toFixed(1)}h-2.600z`; } return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${N * 4} 46' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`; }; // (a drawing of its own for every song, not its real sound)
  const applySkin = () => {
    const k = D().skin || '', f = SKINS.find((x) => x[0] === k)?.[2]; if (k && f) window.ThemeFonts?.load(f); paint.u = null; root.dataset.skin = panel.dataset.skin = k; for (const e of [root, panel]) e.dataset.day = k && D().day ? '1' : ''; pill.dataset.skin = ''; miniKey = '';
    if (k === 'sc' && !applySkin.w) { applySkin.w = true; ['a', 'bb', 'ccc', 'dd'].forEach((x, n) => root.style.setProperty('--w' + n, wave(x + n, 64))); } toneFor(''); drawNav(); window.Look?.songs();
  };
  // the page takes its colour from the cover: of the list that's open, or of the song playing
  const tones = new Map(), tint = (c, a, light) => { if (!c) { let h = 7; for (const x of a) h = (h * 31 + x.charCodeAt(0)) >>> 0; return light ? `hsl(${h % 360} 45% 82%)` : `hsl(${h % 360} 38% 30%)`; } const [r, g, b] = c.map((x) => x / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return `hsl(${Math.round(h * 60)} ${Math.round(Math.min(.66, !d ? 0 : d / (1 - Math.abs(2 * l - 1)) * 1.1) * 100)}% ${light ? 80 : Math.round(Math.max(.24, Math.min(.38, l)) * 100)}%)`; };
  async function toneFor(u, name = '', v = '--page') { if (!D().skin) return; if (!u) { root.style.removeProperty(v); if (!name) return; } if (!tones.has(u)) tones.set(u, u ? await ask('tone', { u }) : null); if (toneFor[v] === undefined || toneFor[v] === u || !u) root.style.setProperty(v, tint(tones.get(u), name, v === '--page' && (window.Look?.light() ?? !!D().day))); }
  const setTone = (v, u, name) => { toneFor[v] = u; toneFor(u, name, v); };
  // your lists down the side, as those programs have them
  function drawNav() {
    if (D().skin === 'sc') return; const v = view_, h = [...((D().liked || []).length ? [{ k: 'liked', t: 'اللي عجبتني', s: num(D().liked.length) }] : []), ...lists().map((x, n) => ({ k: 'mine', n, t: x.name, s: num(x.tracks.length), th: x.cover || (x.bare ? '' : x.tracks[0]?.th) }))].map((x) => `<button class="${v.k === x.k && v.n === x.n ? 'on' : ''}" data-go='${esc(JSON.stringify({ k: x.k, n: x.n }))}' title="${esc(x.t)}"><span class="tn-th">${img(art(x, 120)) || `<i>${x.k === 'liked' ? IC.heart : IC.note}</i>`}</span><span class="tn-tt"><b dir="auto">${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`).join('');
    const w = $$('.tn-nb'); if (w._h !== h) { w._h = h; w.innerHTML = h || '<p>قوائمك تطلع هنا</p>'; }
  }
  function skinBox() {
    const d = document.createElement('dialog'); d.className = 'tn-skins'; d.innerHTML = `<h2>شكل صفحة الأغاني</h2><div>${SKINS.map(([k, n]) => `<button type="button" data-k="${k}" class="${(D().skin || '') === k ? 'on' : ''}"><span class="tn-pv" data-skin="${k}"><u></u><i></i><i></i><i></i><i></i><i></i><i></i><s></s><em></em></span><b>${n}</b></button>`).join('')}</div><div class="tn-day" ${D().skin ? '' : 'hidden'}><span>الإضاءة</span><div class="seg"><button type="button" data-day="">ليلي</button><button type="button" data-day="1">نهاري</button></div></div><div class="tn-day tn-scr" hidden><span>امسك الأسطوانة وحكّها، ويطلع صوتها</span><div class="seg"><button type="button" data-scr="1">شغّال</button><button type="button" data-scr="0">مطفي</button></div></div><div class="actions"><button type="button" class="btn ghost" data-my>الألوان والخط والخلفية</button><button type="button" class="btn primary" data-x>تم</button></div>`;
    const day = () => { d.querySelectorAll('[data-day]').forEach((b) => b.classList.toggle('on', !!b.dataset.day === !!D().day)); d.querySelector('.tn-day').hidden = !D().skin; d.querySelector('.tn-scr').hidden = D().skin !== 'cd'; d.querySelectorAll('[data-scr]').forEach((b) => b.classList.toggle('on', (b.dataset.scr === '1') === (D().scr !== 0))); }, put_ = () => { save(); applySkin(); sendMore(); root.classList.remove('grown'); day(); paint(true); draw(); musPlace(); };
    here().appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal(); day(); d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-my]').onclick = () => { d.close(); window.Look.open('songs'); }; d.querySelectorAll('.tn-day [data-day]').forEach((b) => b.onclick = () => { D().day = b.dataset.day ? 1 : 0; put_(); });
    d.querySelectorAll('[data-scr]').forEach((b) => b.onclick = () => { D().scr = Number(b.dataset.scr); save(); day(); sendMore(); });
    d.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { D().skin = b.dataset.k; d.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); put_(); });
  }

  // ---------- The page ----------
  const root = document.createElement('div'); root.className = 'tn'; root.dir = 'rtl';
  root.innerHTML = `<nav class="tn-nav"><div><button data-act="home">${IC.home}<b>الرئيسية</b></button><button data-act="find">${IC.search}<b>بحث</b></button><button data-act="lib">${IC.lib}<b>مكتبتي</b></button><button data-act="blend">${IC.shuffle}<b>اخلط قوائمي</b></button></div><h5><b>قوائمك</b><button class="tn-ib" data-act="newlist" title="قائمة جديدة">${IC.plus}</button></h5><div class="tn-nb"></div></nav><section class="tn-main"><header class="tn-top"><button class="tn-ib" data-act="back" title="رجوع" hidden>${IC.back}</button>
      <label class="tn-q">${IC.search}<input type="search" autocomplete="off" spellcheck="false" dir="auto" placeholder="دوّر على أغنية أو فنان، أو حط رابط"></label>
      <div class="seg tn-seg"><button data-act="home">اكتشف</button><button data-act="lib">مكتبتي</button></div>
      <button class="tn-ib tn-out" data-act="pop" title="افصلها في نافذة لحالها (أو امسكها من فوق واسحبها)">${IC.win}</button><button class="tn-ib" data-act="skin" title="شكل الصفحة">${IC.paint}</button><button class="tn-ib" data-act="menu" title="خيارات">${IC.dots}</button><button class="tn-ib tn-pb" data-act="page" title="افتحها كصفحة">${IC.big}</button><button class="tn-ib tn-pb" data-act="close" title="إغلاق">${IC.x}</button></header>
    <div class="tn-sug" hidden></div><div class="tn-body"></div></section>
    <button class="tn-ib tn-bx" data-act="big" title="رجوع">${IC.x}</button><aside class="tn-now"><div class="tn-art" data-act="grow"><span class="tn-vin" aria-hidden="true"><svg viewBox="-100 -100 200 200"><g fill="none"><circle r="97.600" class="tn-dots" stroke-width="1.700" stroke-dasharray="1.700 3.411"/><circle r="84" stroke="#000" stroke-width="1.5" opacity=".5"/><circle r="72" stroke="#000" stroke-width="1.5" opacity=".5"/><circle r="60" stroke="#000" stroke-width="1.5" opacity=".5"/><circle r="49" stroke="#000" stroke-width="1.5" opacity=".5"/><g stroke="#fff" stroke-width="1.100" stroke-linecap="round"><circle r="91" stroke-dasharray="60 512" stroke-dashoffset="10" opacity="0.16"/><circle r="86" stroke-dasharray="120 420" stroke-dashoffset="300" opacity="0.1"/><circle r="80" stroke-dasharray="38 465" stroke-dashoffset="120" opacity="0.2"/><circle r="74" stroke-dasharray="90 375" stroke-dashoffset="40" opacity="0.12"/><circle r="69" stroke-dasharray="30 403" stroke-dashoffset="260" opacity="0.2"/><circle r="63" stroke-dasharray="70 326" stroke-dashoffset="180" opacity="0.13"/><circle r="57" stroke-dasharray="44 314" stroke-dashoffset="30" opacity="0.18"/><circle r="52" stroke-dasharray="60 267" stroke-dashoffset="220" opacity="0.12"/></g></g><path d="M0 0L-15 -94A95 95 0 0 1 15 -94Z M0 0L11 94A95 95 0 0 1 -19 93Z" fill="#fff" opacity=".035"/><circle r="44" class="tn-lab"/><circle r="42.300" fill="none" stroke="#0003" stroke-width=".6"/><path id="tnRing" d="M0 35.300A35.300 35.300 0 1 1 .01 35.300" fill="none"/><text direction="ltr" class="tn-ltx"><textPath href="#tnRing" textLength="218" lengthAdjust="spacing">SILVER BULLET • 33⅓ RPM • STEREO • LONG PLAY • </textPath></text></svg></span><img alt="" hidden><i>${IC.note}</i><span class="tn-shine" aria-hidden="true"></span><svg class="tn-arm" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="tnM" x1="0" x2="1"><stop offset="0" stop-color="#8d9096"/><stop offset=".45" stop-color="#fbfbfc"/><stop offset="1" stop-color="#8b8e94"/></linearGradient><radialGradient id="tnB" cx=".38" cy=".32"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#b9bcc2"/><stop offset="1" stop-color="#6c6f75"/></radialGradient></defs><circle cx="180" cy="26" r="15" fill="#0005"/><circle cx="180" cy="24" r="14" fill="url(#tnB)"/><g class="tn-armg"><rect x="174" y="2" width="12" height="13" rx="3" fill="url(#tnM)"/><path d="M180 14V92C180 112 176 120 171 131" fill="none" stroke="#0004" stroke-width="4.500" transform="translate(-2 2)"/><path d="M180 14V92C180 112 176 120 171 131" fill="none" stroke="url(#tnM)" stroke-width="3.600" stroke-linecap="round"/><g transform="rotate(24 171 131)"><rect x="166.500" y="128" width="9" height="18" rx="2" fill="#1b1c1f"/><rect x="169.500" y="143" width="3" height="5" rx="1" fill="#d8b45c"/></g></g><circle cx="180" cy="24" r="6" fill="#2a2b2e"/><circle cx="180" cy="24" r="2.600" fill="#d9dbdf"/></svg></div><div class="seg tn-sc"><button data-act="song">الأغنية</button><button data-act="clip">الكليب</button></div>
      <div class="tn-tx"><b dir="auto"></b><small dir="auto"></small><em class="tn-line" data-act="tabl" dir="auto" title="الكلمات" hidden></em></div><button class="tn-ib tn-like" data-act="likenow" title="عجبتني">${IC.heart}</button>
      <div class="tn-bar"><input type="range" min="0" max="100" step="0.5" value="0" aria-label="مكان الأغنية"><div><span></span><em></em><span></span></div></div>
      <div class="tn-ctl" dir="ltr"><button class="tn-ib" data-act="shuffle" title="عشوائي">${IC.shuffle}</button><button class="tn-ib" data-act="prev" title="السابقة">${IC.prev}</button><button class="tn-pp" data-act="pp" title="تشغيل / إيقاف">${IC.play}</button><button class="tn-ib" data-act="next" title="التالية">${IC.next}</button><button class="tn-ib" data-act="repeat" title="تكرار">${IC.repeat}<sup>1</sup></button></div>
      <div class="tn-ex" dir="ltr"><span class="tn-vol">${IC.vol}<input type="range" min="0" max="100" aria-label="الصوت"></span><button class="tn-ib" data-act="fx" title="جودة الصوت">${IC.fx}</button><button class="tn-ib" data-act="tools" title="السرعة، كرّر مقطع، مؤقت">${IC.tune}</button><button class="tn-ib" data-act="big" title="كبّر الأغنية وكلماتها">${IC.full}</button><button class="tn-ib" data-act="popout" title="افصلها في نافذة صغيرة">${IC.out}</button><button class="tn-ib" data-act="full" title="الكليب بملء الشاشة" hidden>${IC.full}</button></div>
      <div class="seg tn-tabs"><button data-act="tabq">الطابور</button><button data-act="tabl">الكلمات</button></div><div class="tn-low"></div></aside>`;
  root.addEventListener('error', (e) => {
    const i = e.target; if (i.tagName !== 'IMG' || !i.closest('.tn-th')) return; const src = i.getAttribute('src'), r = i.closest('.tn-row'), h = i.parentElement; if (navigator.onLine) dead.set(src.replace(/=[ws]\d+.*$/, ''), Date.now()); i.remove();
    if (r) { const x = songAt(r); if (!x || !setPic(r, x)) h.insertAdjacentHTML('afterbegin', `<em>${IC.note}</em>`); return; }
    const L = lists().find((y) => y.cover === src), u = L && L.tracks.map((y) => art(y)).find(Boolean); if (u) { h.insertAdjacentHTML('afterbegin', img(u)); L.cover = u; save(); } else if (!h.querySelector('i')) h.insertAdjacentHTML('afterbegin', `<i>${IC.note}</i>`); // (a list's own cover: its first song's picture instead)
  }, true);
  const $$ = (s) => root.querySelector(s), body = $$('.tn-body'), low = $$('.tn-low'), box = $$('.tn-q input'), sug = $$('.tn-sug');
  let view_ = { k: 'home' }, trail = [], clip = false, fs = false, nowTab = 'q', lyr = null, reg = {}, regN = 0, drawn = 0;
  // A picture that doesn't open (an address that died, or one this connection can't reach) is passed over for the next one. A song that has
  // none, like those from a Spotify list that weren't played yet, gets its own while its line is on the screen, and keeps it
  const dead = new Map(), isDead = (u) => Date.now() - (dead.get(u.replace(/=[ws]\d+.*$/, '')) || 0) < 120e3, ytPic = (x) => (/^[\w-]{11}$/.test(x?.v || '') ? `https://i.ytimg.com/vi/${x.v}/mqdefault.jpg` : '');
  const setPic = (r, x) => { const h = r.querySelector('.tn-th'), u = art(x, 120); if (!h || !u) return false; h.querySelectorAll('img, em').forEach((e) => e.remove()); h.insertAdjacentHTML('afterbegin', img(u)); return true; };
  const opens = (u) => new Promise((ok) => { const i = new Image(), t = setTimeout(() => ok(false), 7000); i.referrerPolicy = 'no-referrer'; i.onload = () => { clearTimeout(t); ok(i.naturalWidth > 1); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = u; });
  const picAt = new WeakMap(); let picN = 0, picS = 0;
  async function findPic(x) {
    picAt.set(x, Date.now()); picN++; try { const l = await ask('cover', { t: { t: x.t, a: x.a, o: x.o || '' } }); for (const u of l || []) if (await opens(u)) { x.th = u; clearTimeout(picS); picS = setTimeout(save, 3000); break; } } finally { picN--; }
    if (art(x)) for (const r of root.querySelectorAll('.tn-row:not(:has(.tn-th img))')) if (songAt(r) === x) setPic(r, x);
  }
  setInterval(() => {
    if (!root.isConnected || document.hidden || !navigator.onLine) return;
    for (const r of root.querySelectorAll('.tn-row:not(:has(.tn-th img))')) { const b = r.getBoundingClientRect(); if (!b.height || b.bottom < -200 || b.top > innerHeight + 300) continue; const x = songAt(r); if (!x || setPic(r, x)) continue; if (picN >= 4) return; if (x.t && Date.now() - (picAt.get(x) || 0) > 10 * 60e3) findPic(x); }
  }, 1200);
  const art = (x, px = 226) => { const u = [x?.th, x?.cv, ytPic(x)].find((y) => y && !isDead(y)) || ''; return u.replace(/=w\d+-h\d+/, `=w${px}-h${px}`).replace(/=s\d+$/, `=s${px}`); };
  const fromOf = (x) => ({ sc: 'SoundCloud', au: 'Audius', ia: 'Internet Archive', pc: 'من جهازك' })[(/^(\w\w):/.exec(x.v || '') || [])[1]] || (isEx(x.v) ? (/^https?:\/\/(?:www\.)?([^/]+)/.exec(x.u || '') || [])[1] || '' : '');
  const img = (u) => (u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '');
  const put = (l) => { reg[++regN] = l; delete reg[regN - 400]; return regN; }; // the songs on screen, by list. A number is never used again: a line that's still on screen while the next page loads can't turn into another song
  const songAt = (el) => { const r = el.closest('[data-l]'); return r ? r.dataset.l === 'q' ? Q[Number(r.dataset.i)] : reg[Number(r.dataset.l)]?.[Number(r.dataset.i)] : null; };
  const row = (x, l, i, n) => `<div class="tn-row ${l !== 'q' && noOf(x) ? 'no ' : ''}${same(x, cur()) && (l !== 'q' || i === qi) ? 'on' : ''}" role="button" tabindex="0" data-l="${l}" data-i="${i}"><u>${i + 1}</u><span class="tn-th">${img(art(x, 120))}${art(x) ? '' : `<em>${IC.note}</em>`}<i>${IC.play}</i></span><span class="tn-tt"><b dir="auto">${esc(x.t)}</b><small dir="auto">${esc(x.a)}${fromOf(x) ? ` <em>${esc(fromOf(x))}</em>` : ''}</small></span><button class="tn-ib ${isLiked(x) ? 'on' : ''}" data-act="like" title="عجبتني">${IC.heart}</button><small class="tn-d">${time(x.d)}</small><button class="tn-ib" data-act="more" title="خيارات">${IC.dots}</button></div>`;
  const rows = (l, o = {}) => { const id = put(l), n = Math.min(l.length, Math.max(PART, o.upto || 0)); return `<div class="tn-rows ${o.two ? 'two' : ''}">${l.slice(0, n).map((x, i) => row(x, id, i)).join('')}</div>${n < l.length ? `<i class="tn-rest" data-of="${id}" data-n="${n}" style="height:${(l.length - n) * rowH()}px"></i>` : ''}`; };
  const rowH = () => ({ tight: 44, wide: 74 }[D().my?.dens] || 60);
  const PART = 150, moreRows = () => { const e = body.querySelector('.tn-rest'); if (!e || e.offsetTop - body.scrollTop > body.clientHeight * 2.5) return; const l = reg[e.dataset.of], at = Number(e.dataset.n); if (!l) return e.remove(); const need = Math.ceil((body.scrollTop + body.clientHeight * 2.5 - e.offsetTop) / rowH()), n = Math.min(l.length, at + Math.max(PART, need)); e.previousElementSibling.insertAdjacentHTML('beforeend', l.slice(at, n).map((x, i) => row(x, e.dataset.of, at + i)).join('')); if (sel) body.querySelectorAll('.tn-row').forEach((r) => r.classList.toggle('sel', sel.has(songAt(r)))); if (n >= l.length) e.remove(); else { e.dataset.n = n; e.style.height = (l.length - n) * rowH() + 'px'; } };
  const card = (x) => `<button class="tn-card ${x.k === 'artist' ? 'round' : ''}"${x.k === 'mine' ? ' title="كليك يمين: حذف، تغيير الغلاف"' : ''} data-go='${esc(JSON.stringify({ k: x.k, id: x.id, n: x.n }))}'><span class="tn-th">${img(art(x, 226)) || `<i>${x.k === 'liked' ? IC.heart : IC.note}</i>`}<em class="tn-cp" data-act="cardplay" title="تشغيل">${IC.play}</em></span><b dir="auto">${esc(x.t)}</b><small dir="auto">${esc(x.s || '')}</small></button>`;
  const strip = (l) => `<div class="tn-sw"><div class="tn-shelf">${l.map(card).join('')}</div>${l.length > 4 ? `<button class="tn-ar l" data-act="left" tabindex="-1" aria-hidden="true">${I('<path d="M14.500 6L8.500 12l6 6"/>')}</button><button class="tn-ar r" data-act="right" tabindex="-1" aria-hidden="true">${I('<path d="M9.500 6l6 6-6 6"/>')}</button>` : ''}</div>`;
  const shelf = (t, l) => { const songs = l.filter((x) => x.k === 'song'); return `<h3>${esc(t)}</h3>${songs.length > l.length / 2 ? rows(songs.slice(0, 12), { two: true }) : strip(l.filter((x) => x.k !== 'song'))}`; };
  const msg = (t, s = '', b = '') => `<div class="tn-msg"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}${b}</div>`;
  const wait = () => `<div class="tn-wait">${'<i></i>'.repeat(8)}</div>`;
  const offline = () => msg('ما قدرت أجيبها', 'تأكد من النت وجرّب مرة ثانية', '<button class="btn primary" data-act="again">جرّب مرة ثانية</button>');

  function go(v, back) { if (!back && JSON.stringify(v) !== JSON.stringify({ ...view_, top: undefined })) { trail.push({ ...view_, top: body.scrollTop }); if (trail.length > 30) trail.shift(); } view_ = v; if (sel) setSel(null); if (v.k !== 'q') box.value = ''; sug.hidden = true; draw(); }
  let waitT = 0;
  async function draw() {
    clearTimeout(waitT);
    const v = view_, me = ++drawn, show = (h) => { if (me !== drawn) return false; clearTimeout(waitT); const x = h(), k = x.replace(/data-(l|of)="\d+"/g, ''), ids = (y) => [...new Set([...String(y).matchAll(/data-(?:l|of)="(\d+)"/g)].map((m) => m[1]))]; if (body._k === k) { const old = ids(body._h), now = ids(x); old.forEach((o, i) => { if (reg[now[i]]) reg[o] = reg[now[i]]; }); return true; } const keep = body._v === v ? body.scrollTop : v.top || 0; body._h = x; body._k = k; body._v = v; body.innerHTML = x; body.scrollTop = keep; moreRows(); if (!body._soft) { body._soft = true; body.animate?.([{ opacity: .4 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }); } return true; };
    body._soft = false; const waiting = () => { clearTimeout(waitT); waitT = setTimeout(() => { if (me === drawn) show(wait); }, 160); };
    $$('[data-act="back"]').hidden = !trail.length; for (const b of root.querySelectorAll('[data-act="home"]')) b.classList.toggle('on', v.k === 'home'); for (const b of root.querySelectorAll('[data-act="lib"]')) b.classList.toggle('on', ['lib', 'mine', 'liked', 'recent', 'year', 'week', 'auto'].includes(v.k)); $$('[data-act="find"]').classList.toggle('on', v.k === 'q'); drawNav(); if (['home', 'lib', 'q', 'mood', 'year'].includes(v.k)) setTone('--page', art(cur(), 226), cur()?.t || 'home');
    if (v.k === 'home') {
      const rec = (D().recent || []).slice(0, 8), chips = `<div class="tn-chips">${MOODS.map(([n]) => `<button class="chip" data-mood="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
      const mine = () => `<h2 class="tn-hi"><span>${new Date().getHours() < 5 || new Date().getHours() > 11 ? 'مساء الخير' : 'صباح الخير'}</span><span>الرئيسية</span></h2><div class="tn-acts tn-first"><button class="btn primary" data-act="station">محطتي</button><small>ميكس ما يوقف من اللي تحبه وتسمعه</small></div>` + chips + (rec.length ? `<section class="tn-quick"><h3>آخر ما سمعت</h3>${rows(rec, { two: true })}</section>` : '');
      let l = homeWas(); show(() => mine() + (l ? l.map((s) => shelf(s.t, s.items)).join('') : wait())); const fresh = await ask('home'); if (me !== drawn) return; if (fresh) { try { localStorage.setItem('sb-tunes-home', JSON.stringify(fresh)); } catch {} }
      if (l && (!fresh || JSON.stringify(l) === JSON.stringify(fresh))) return; l = fresh; return show(() => mine() + (l ? l.map((s) => shelf(s.t, s.items)).join('') : offline()));
    }
    if (v.k === 'mood') { waiting(); const l = await ask('lists', { q: MOODS.find(([n]) => n === v.id)?.[1] || v.id }); ask('scLists', { q: MOODS.find(([n]) => n === v.id)?.[1] || v.id }).then((p) => { const el = body.querySelector('.tn-late'); if (p?.length && el && me === drawn) el.innerHTML = `<h3>من SoundCloud</h3><div class="tn-grid">${p.map(card).join('')}</div>`; }); return show(() => `<h2>${esc(v.id)}</h2>` + (l ? `<div class="tn-grid">${l.map(card).join('')}</div><div class="tn-late"></div>` : offline())); }
    if (v.k === 'q') {
      const from = `<div class="tn-from"><div class="seg"><button data-act="srcsongs" class="${v.src ? '' : 'on'}">أغاني</button><button data-act="srcsc" class="${v.src === 'sc' ? 'on' : ''}">SoundCloud</button><button data-act="srcyt" class="${v.src === 'yt' ? 'on' : ''}">كل يوتيوب</button><button data-act="srcmore" class="${v.src === 'more' ? 'on' : ''}" title="Audius وInternet Archive">مواقع ثانية</button></div><span>دوّر عنها في</span>${SITES.map((id) => { const m = MUSIC.find((x) => x.id === id); return `<button class="chip" data-site="${id}" dir="ltr">${musicDot(m)}${esc(m.name)}</button>`; }).join('')}</div>`;
      waiting(); if (v.src === 'sc') { const [l, p] = await Promise.all([ask('sc', { q: v.id }), ask('scLists', { q: v.id })]); return show(() => from + (!l ? offline() : l.length ? rows(l) + (p?.length ? `<h3>قوائم</h3>${strip(p)}` : '') : msg('ما لقيت شي بهالاسم', 'جرّب تكتبه بطريقة ثانية'))); }
      const moreOf = async () => { const r = await ask('more', { q: v.id }); return r && [r.songs.length ? `<h3>Audius</h3>${rows(r.songs.slice(0, 20))}` : '', r.lists.length ? `<h3>قوائم Audius</h3>${strip(r.lists)}` : '', r.items.length ? `<h3>Internet Archive</h3><div class="tn-grid">${r.items.map(card).join('')}</div>` : ''].join(''); };
      if (v.src === 'more') { const x = await moreOf(); return show(() => from + (x == null ? offline() : x || msg('ما لقيت شي بهالاسم', 'جرّب تكتبه بطريقة ثانية'))); }
      const own = v.src ? null : ask('sc', { q: v.id }); if (v.src === 'yt') { const l = await ask('videos', { q: v.id }); return show(() => from + (!l ? offline() : l.length ? rows(l) : msg('ما لقيت شي بهالاسم', 'جرّب تكتبه بطريقة ثانية'))); }
      const r = await ask('search', { q: v.id }); if (me !== drawn) return; if (!r) { const l = await own, x = (l?.length ? `<h3>من SoundCloud</h3>${rows(l.slice(0, 20))}` : '') + ((await moreOf()) || ''); return show(() => (x ? from + x : offline())); } // (YouTube didn't answer: whatever the others have)
      const none = ![r.songs, r.artists, r.albums, r.lists].some((x) => x.length), late = own.then((l) => (l?.length ? `<h3>من SoundCloud</h3>${rows(l.slice(0, none ? 20 : 6))}<button class="btn ghost sm" data-act="srcsc">كل نتائج SoundCloud</button>` : ''));
      if (none) { const x = (await late) || (await moreOf()); return show(() => from + (x || msg('ما لقيت شي بهالاسم', 'جرّب تكتبه بطريقة ثانية'))); }
      setTimeout(() => late.then((x) => { const el = body.querySelector('.tn-late'); if (x && el && me === drawn) el.innerHTML = x; })); // (after the page itself is drawn)
      return show(() => from + (r.songs.length ? `<h3>أغاني</h3>${rows(r.songs.slice(0, v.all ? 40 : 8))}${r.songs.length > 8 && !v.all ? '<button class="btn ghost sm" data-act="allsongs">باقي الأغاني</button>' : ''}` : '') + '<div class="tn-late"></div>' + [['فنانين', r.artists], ['ألبومات', r.albums], ['قوائم', r.lists]].filter(([, l]) => l.length).map(([t, l]) => `<h3>${t}</h3>${strip(l)}`).join(''));
    }
    if (v.k === 'week') return show(drawWeek);
    if (v.k === 'year') { show(drawYear); if (!v.pics) { v.pics = 1; yearCovers(); } return; }
    if (v.k === 'lib') {
      const L = [{ k: 'liked', t: 'اللي عجبتني', s: num((D().liked || []).length), th: '' }, ...lists().map((x, n) => ({ k: 'mine', n, t: x.name, s: num(x.tracks.length), th: x.cover || (x.bare ? '' : x.tracks[0]?.th) })), ...(data.spLists || []).filter((x) => /^spotify:(playlist|album)/.test(x.uri || '')).map((x) => ({ k: 'sp', id: x.uri, t: x.name, s: 'من سبوتيفاي' }))];
      const rec = (D().recent || []).slice(0, 20);
      return show(() => `<div class="tn-acts"><button class="btn primary" data-act="newlist">＋ قائمة جديدة (اسم أو رابط)</button><button class="btn ghost tn-bb" data-act="blend">${IC.shuffle}اخلط قوائمي</button><button class="btn ghost" data-act="week">أسبوعك</button>${SEASON() ? '<button class="btn ghost" data-act="year">سنتي في سبوتيفاي</button>' : ''}</div><div class="tn-grid">${L.map(card).join('')}</div>${autoCards().length ? `<h3>تنبني لحالها</h3><div class="tn-grid">${autoCards().map(card).join('')}</div>` : ''}${rec.length ? `<h3>آخر ما سمعت</h3>${rows(rec)}` : ''}`);
    }
    // one list: yours, an album, a playlist, an artist
    let o;
    if (v.k === 'auto') { const [t, s_, f] = AUTO[v.id] || AUTO.hot; o = { t, s: s_, tracks: f(), mine: 1, auto: 1 }; o.th = o.tracks.find((x) => x.th)?.th; }
    else if (v.k === 'liked') o = { t: 'اللي عجبتني', s: '', tracks: D().liked || [], mine: 1 };
    else if (v.k === 'mine') { const L = lists()[v.n]; if (!L) return go({ k: 'lib' }, true); o = { t: L.name, s: 'قائمتك', th: L.cover || (L.bare ? '' : L.tracks[0]?.th), tracks: L.tracks, mine: 1, edit: 1, short: L.short }; }
    else { waiting(); o = v.k === 'sp' ? await ask('spotify', { link: v.id }) : await ask('open', { id: v.id }); if (me !== drawn) return; if (!o) return show(offline); if (o.error) return show(() => msg('هالقائمة خاصة', 'افتحها من حسابك وأجيبها لك', '<button class="btn primary" data-act="signsp">افتح سبوتيفاي</button>')); }
    open_ = o; setTone('--page', art(o, 226), o.t);
    show(() => `<div class="tn-head"><span class="tn-th ${v.k === 'artist' ? 'round' : ''}">${img(art(o, 500)) || `<i>${v.k === 'liked' ? IC.heart : IC.note}</i>`}</span><div><h2 dir="auto">${esc(o.t)}</h2><small dir="auto">${esc(o.s || '')}${o.tracks.length ? `${o.s ? ' • ' : ''}${num(o.tracks.length)}` : ''}</small>${o.short ? '<small class="tn-short">وصل جزء منها بس. <button data-act="refresh">كمّلها</button></small>' : o.full === false ? '<small class="tn-short">الموقع عطانا جزء منها بس</small>' : ''}
      <div class="tn-acts tn-feat">${o.tracks.length ? `<button class="btn primary" data-act="playall">${IC.play}تشغيل</button><button class="btn ghost" data-act="mixall">${IC.shuffle}عشوائي</button>${[['smartall', 'smart', 'عشوائي ذكي: قائمتك مخلوطة ومعها أغاني تناسبها'], ['loopall', 'repeat', 'كرّر القائمة كلها'], ['mixlike', 'radio', 'ميكس: أغاني جديدة تشبهها'], ['pick', 'pick', 'اختر كم أغنية وشغّلها أو كررها'], ['tools', 'tune', 'السرعة، كرّر مقطع، انتقال ناعم، مؤقت']].map(([a, i, t]) => `<button class="tn-ib tn-rb" data-act="${a}" title="${t}" aria-label="${t}">${IC[i]}</button>`).join('')}<button class="btn ghost" data-act="share" title="انسخ رابط القائمة وأرسله لأخوياك">${IC.link}نسخ الرابط</button>` : ''}${!o.mine && o.tracks.length ? '<button class="btn ghost" data-act="savelist">احفظها في مكتبتي</button>' : ''}</div></div>${o.edit ? `<button class="tn-ib tn-hm" data-act="listmenu" title="الاسم، الغلاف، الحذف">${IC.dots}</button>` : ''}</div>
      ${o.tracks.length ? `<div class="tn-cols"><u>#</u><span>العنوان</span><small>المدة</small></div>${rows(o.tracks)}` : o.mine ? msg('فاضية', 'اضغط القلب أو ⋯ على أي أغنية وتنضاف هنا') : ''}${(o.shelves || []).filter((s) => s.t).map((s) => shelf(s.t, s.items)).join('')}`);
  }
  let open_ = null; const homeWas = () => { try { return JSON.parse(localStorage.getItem('sb-tunes-home') || 'null'); } catch { return null; } };
  // the same search in another music program, still inside the app: its site (or Spotify's own window) opens at the results
  const SITES = ['anghami', 'deezer', 'youtube', 'spotify', 'apple'];
  async function searchIn(id, q) {
    const m = MUSIC.find((x) => x.id === id); if (!m) return; if (st.on) toggle(false); closePanel(true);
    if (m.kind === 'web') { (data.settings.musicAt ||= {})[id] = m.search + encodeURIComponent(q); return pickMusic({ id }); }
    const l = await pv.musicApps().catch(() => []); if (!l.some((a) => (id === 'spotify' ? /^spotify/i : m.find).test(a.name))) return toast(`${m.name} مو مثبت على الجهاز. نفس الأغنية تلقاها هنا في "أغاني" أو "كل يوتيوب"`, 5000);
    await pickMusic({ id }); setTimeout(() => (id === 'spotify' ? pv.launch('spotify:search:' + encodeURIComponent(q)) : openMusicApp(m)), id === 'spotify' ? 2500 : 0);
  }

  // ---------- What's playing (side of the page) ----------
  let painted = '';
  let plate_ = false; // (the record's own part, further down, is ready)
  function paint(full) {
    const c = cur(), k = `${c?.v}|${c?.t}`;
    root.classList.toggle('tn-none', !c); root.classList.toggle('playing', !!(c && st.on)); root.classList.toggle('loading', !!(c && st.on && st.wait && !st.ad)); root.classList.toggle('clip', clip && !bg && hasClip(c)); root.classList.toggle('findclip', clip && !bg && !!c && !hasClip(c)); if (window.POP?.has('songs')) bgPic();
    const pp = $$('.tn-pp'), ps = st.on ? '1' : '0'; if (pp.dataset.s !== ps) { pp.dataset.s = ps; pp.innerHTML = st.on ? IC.pause : IC.play; }
    if (full || k !== painted) {
      painted = k; const im = $$('.tn-art img'), u = art(c, 544); im.hidden = !u; if (u && im.getAttribute('src') !== u) im.src = u;
      $$('.tn-tx b').textContent = c ? c.t : 'ما فيه شي شغّال'; $$('.tn-tx small').textContent = c ? c.a + (spOf(c) ? ' • Spotify' : scReal(c.v) ? ' • SoundCloud' : '') : 'اختر أغنية من هنا'; $$('.tn-like').classList.toggle('on', isLiked(c));
      root.querySelectorAll('.tn-row').forEach((r) => r.classList.toggle('on', r.dataset.l === 'q' ? Number(r.dataset.i) === qi : same(songAt(r), c)));
      if (nowTab === 'q') drawQueue(); drawNav();
    }
    const T = D(); $$('[data-act="shuffle"]').classList.toggle('on', !!T.shuffle); const R = $$('[data-act="repeat"]'); R.classList.toggle('on', !!T.rep); R.classList.toggle('one', T.rep === 'one'); $$('[data-act="fx"]').classList.toggle('on', fxNow().on); $$('[data-act="tools"]').classList.toggle('on', !!sleep || !!ab || rate !== 1); $$('[data-act="song"]').classList.toggle('on', !clip); $$('[data-act="clip"]').classList.toggle('on', clip); $$('[data-act="popout"]').classList.toggle('on', pip || mini); $$('[data-act="full"]').hidden = !clip || pip;
    root.classList.toggle('out', pip || mini); const u_ = art(cur(), 226); if (paint.u !== u_ && D().skin) { paint.u = u_; root.style.setProperty('--cover', u_ ? `url("${u_.replace(/["\\]/g, '')}")` : 'none'); if (D().skin === 'sc') root.style.setProperty('--wave', wave(cur()?.t || '')); setTone('--tone', u_, cur()?.t || ''); if (['home', 'lib', 'q', 'mood', 'year'].includes(view_.k)) setTone('--page', u_, cur()?.t || 'home'); } paintTime(); paintPill(); toMini(); marks(); duckSync(); if (plate_) spin(); window.spPopSync?.(); window.dcSong?.();
  }
  let drag = false;
  function paintTime() {
    const r = $$('.tn-bar input'), d = st.dur || cur()?.d || 0, p = drag ? Number(r.value) : pos(); r.max = Math.max(1, d); if (!drag) r.value = p; r.style.setProperty('--p', (d ? p / d * 100 : 0) + '%');
    if (D().skin === 'cd') { const at = (d ? Math.min(1, p / d) : 0).toFixed(3), g = $$('.tn-armg'); if (g._at !== at) { g._at = at; g.style.setProperty('--at', at); } }
    const [a, b] = root.querySelectorAll('.tn-bar span'); const ta = fmtClock(p), tb = fmtClock(d); if (a.textContent !== ta) a.textContent = ta; if (b.textContent !== tb) b.textContent = tb;
    const em = $$('.tn-bar em'), t = st.ad && st.on && Date.now() - (st.adAt || 0) > 3000 ? (sp ? 'إعلان في سبوتيفاي، كتمت صوته لين يخلص' : 'إعلان، ثواني وتبدأ') : ''; const key = t + st.skip; if (em.dataset.k !== key) { em.dataset.k = key; em.innerHTML = t ? esc(t) + (st.skip ? ' <button class="btn ghost sm" data-act="skipad">تخطي</button>' : '') : ''; }
    if (nowTab === 'lyr') lyricNow(p); lineNow(p);
  }
  const setVol = (v) => { D().vol = Math.max(0, Math.min(100, v)); js(`vol(${D().vol / 100})`); paintVol(); clearTimeout(setVol.t); setVol.t = setTimeout(save, 600); };
  const linkOf = (x) => (isSc(x?.v) || isEx(x?.v) ? x.u || '' : x?.v ? 'https://music.youtube.com/watch?v=' + x.v : '');
  const paintVol = () => { const v = $$('.tn-vol input'); v.value = D().vol ?? 70; v.style.setProperty('--p', v.value + '%'); };
  let qShow = 24;
  function drawQueue() {
    if (nowTab !== 'q') return; if (lift) { lift.again = 1; return; } const top = low._top || 0, from = Math.max(0, qi), l = Q.slice(from, from + qShow);
    const autoAt = l.findIndex((x, n) => n > 0 && x.auto);
    const restAt = l.findIndex((x, n) => n > 0 && !x.me && !x.auto), clr = '<button data-act="clearq">شيلها</button>', list_ = D().inList;
    low.innerHTML = l.length > 1 ? l.slice(1).map((x, n) => (n === 0 && x.me ? '<h4>اللي ضفتها أنت</h4>' : '') + (n + 1 === restAt ? `<h4><span>${list_ ? `باقي قائمة <bdi>${esc(list_)}</bdi>` : 'باقي اللي كنت تسمعه'}</span>${clr}</h4>` : '') + (n + 1 === autoAt ? '<h4>شبيهات باللي تسمعه</h4>' : '') + row(x, 'q', from + 1 + n)).join('') : `<p class="tn-hint">${cur() ? 'ما بعدها شي. اضغط ⋯ على أي أغنية واختر "أضفها للطابور"' : 'الأغاني اللي بعدها تطلع هنا'}</p>`;
    if (top) low.scrollTop = top;
  }
  const trBtn = '<button type="button" class="btn ghost sm tn-trb" data-act="tr">ترجمة</button>';
  // the words in your language, a small line under each one
  async function translate() {
    const c = cur(), el = low.querySelector('.tn-lyr'); if (!el) return; low.querySelector('.tn-trb')?.classList.toggle('on', !!D().tr); if (!D().tr) return el.querySelectorAll('.tn-tr').forEach((x) => x.remove()); if (el.querySelector('.tn-tr')) return;
    const plain = el.classList.contains('plain'), l = plain ? el.textContent.split('\n') : [...el.children].map((x) => x.textContent); const r = await ask('translate', { l, to: data.settings.lang || 'ar' }); if (cur() !== c || !el.isConnected || !D().tr) return; if (!r?.length) return toast('ما قدرت أترجمها الحين'); if (!r.some((x, i) => x && x.trim().toLowerCase() !== l[i].trim().toLowerCase())) return toast('الكلمات بلغتك أصلاً');
    const line = (x, i) => (r[i] && l[i].trim() && r[i].trim().toLowerCase() !== l[i].trim().toLowerCase() ? `<small class="tn-tr" dir="auto">${esc(r[i])}</small>` : ''); if (plain) el.innerHTML = l.map((x, i) => `<span>${esc(x) || '&nbsp;'}</span>${line(x, i)}`).join(''); else [...el.children].forEach((b, i) => b.insertAdjacentHTML('beforeend', line(b, i)));
  }
  // one line of the words under the song's name, while the queue is what's open
  let one = { of: '', l: null, i: -2 };
  function lineNow(p = pos()) {
    const el = $$('.tn-line'), c = cur(); if (D().line === false || !c?.v || nowTab === 'lyr' || !st.on) { if (!el.hidden) el.hidden = true; return; }
    if (one.of !== c.v) { one = { of: c.v, l: null, i: -2 }; el.hidden = true; const O = one; ask('lyrics', { t: { v: c.v, t: c.t, a: c.a, d: c.d } }).then((r) => { if (r?.lines?.length) O.l = r.lines; }); return; }
    if (!one.l) return; let i = -1; while (i + 1 < one.l.length && one.l[i + 1].at <= p + .5) i++; el.hidden = false; if (i === one.i) return; one.i = i; el.textContent = one.l[i]?.x || '♪'; el.animate?.([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }
  async function loadLyrics() {
    const c = cur(); if (!c) { low.innerHTML = '<p class="tn-hint">شغّل أغنية وتطلع كلماتها هنا</p>'; return; }
    low.innerHTML = '<p class="tn-hint">أدوّر على الكلمات…</p>'; if (!c.v) return;
    const r = await ask('lyrics', { t: { v: c.v, t: c.t, a: c.a, d: c.d } }); if (cur() !== c || nowTab !== 'lyr') return;
    lyr = r?.lines?.length ? { l: r.lines, i: -1, of: c.v } : null;
    low.innerHTML = lyr ? `<div class="tn-lyr">${lyr.l.map((x, i) => `<button dir="auto" data-at="${x.at}" data-n="${i}">${esc(x.x) || '♪'}</button>`).join('')}</div>${trBtn}` : r?.text ? `<div class="tn-lyr plain" dir="auto">${esc(r.text)}</div>${trBtn}` : '<p class="tn-hint">ما لقيت كلمات لهالأغنية</p>'; low.scrollTop = 0; if (D().tr) translate();
  }
  function lyricNow(p) { if (!lyr) return; let i = -1; while (i + 1 < lyr.l.length && lyr.l[i + 1].at <= p + .5) i++; if (i === lyr.i) return; lyr.i = i; low.querySelectorAll('.tn-lyr .on').forEach((x) => x.classList.remove('on')); const el = low.querySelector(`[data-n="${i}"]`); if (el) { el.classList.add('on'); if (!low.matches(':hover')) low.scrollTo({ top: el.offsetTop - low.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' }); } }
  setInterval((window.restsAway || ((f) => f))(() => { if (root.isConnected && st.on && !root.ownerDocument.hidden) paintTime(); }), 300);
  setInterval(() => { if (st.on) keepQ(); }, 5000); window.addEventListener('pagehide', () => { if (cur()) keepQ(); });

  // ---------- Pressing things ----------
  const songMenu = (e, x, l) => {
    const m = view_.k === 'mine' && l !== 'q' ? lists()[view_.n] : null;
    showCtx(e, [headOf(art(x, 120), x.t, x.a), { tiles: [{ ic: '▶️', label: 'تشغيل', run: () => playOne(x) }, { ic: '🔁', label: 'تكرار', on: same(x, cur()) && rep() === 'one' && !arm, run: () => { if (!same(x, cur())) return isOn('one', [x]) ? turnOff() : void later('one', [x], [x], 'one'); D().rep = rep() === 'one' ? '' : 'one'; save(); paint(); toast(rep() ? 'أكررها لين توقفها' : 'التكرار طافي'); } }, { ic: '✨', label: 'ميكس', run: () => mixFrom([x]) }, { ic: isLiked(x) ? '❤️' : '🤍', label: 'عجبتني', on: isLiked(x), run: () => like(x) }] }, '-',
      { ic: '⏭️', label: 'شغّلها التالية', run: () => addNext(x) }, { ic: '➕', label: 'أضفها للطابور', run: () => addLast(x) }, { ic: '📁', label: 'أضفها لقائمة…', run: () => pickList(e, [x]) }, '-', ...(noOf(x) ? [{ ic: '↩️', label: 'رجّعها للتشغيل', run: () => setNo(x, null) }] : [{ ic: '💤', label: 'وقّفها ٣٠ يوم', run: () => setNo(x, 30) }, { ic: '🙈', label: 'لا تشغّلها تلقائيًا', run: () => setNo(x, 0) }]), '-',
      ...(x.aid ? [{ ic: '🎤', label: 'صفحة الفنان', run: () => go({ k: 'artist', id: x.aid }) }] : x.a ? [{ ic: '🎤', label: 'أغاني نفس الفنان', run: () => { box.value = x.a; go({ k: 'q', id: x.a }); box.value = x.a; } }] : []),
      ...(x.v && (!isEx(x.v) || x.u) ? [{ ic: '🔗', label: 'نسخ الرابط', run: () => { pv.copyText?.(isEx(x.v) ? x.u : isSc(x.v) ? x.u || 'https://soundcloud.com' : 'https://music.youtube.com/watch?v=' + x.v); toast('انتسخ الرابط'); } }] : []),
      ...(l !== 'q' && l !== '' ? [{ ic: '☑️', label: 'اختر أكثر من أغنية', run: () => setSel(new Set([x])) }] : []), '-',
      ...(m ? [{ label: 'شيلها من القائمة', danger: true, run: () => { m.tracks.splice(m.tracks.indexOf(x), 1); save(); pushRemote(); draw(); } }] : l === 'q' ? [{ label: 'شيلها من الطابور', danger: true, run: () => { const i = Q.indexOf(x); if (i > qi) { Q.splice(i, 1); keepQ(); drawQueue(); } } }] : [])]);
  };
  const headOf = (th, t, s_) => ({ head: `${th ? img(th) : '<em>🎵</em>'}<div><b dir="auto">${esc(t || '')}</b>${s_ ? `<small dir="auto">${esc(s_)}</small>` : ''}</div>` });
  const cardMenu = (e, v) => (v.k === 'mine' ? listMenu(e, v.n) : showCtx(e, [{ tiles: [{ label: 'تشغيل', run: () => playCard(v) }, { label: 'عشوائي', run: () => playCard(v, 'shuffle') }, ...(v.k !== 'artist' ? [{ ic: '🔁', label: 'تكرار', run: () => playCard(v, 'loop') }] : []), { label: 'ميكس', run: () => playCard(v, 'mix') }] }, '-', { ic: '📖', label: 'فتح', run: () => go(v) }, ...(['album', 'list'].includes(v.k) ? [{ label: 'احفظها في مكتبتي', run: async () => { const o = await ask('open', { id: v.id }); if (o?.tracks?.length) saveList(o); else toast('ما قدرت أجيب القائمة. تأكد من الرابط والنت'); } }] : []),
    ...(v.k === 'sp' && (data.spLists || []).some((x) => x.uri === v.id) ? ['-', { label: 'حذف القائمة', danger: true, run: () => { data.spLists = data.spLists.filter((x) => x.uri !== v.id); save(); pushRemote(); draw(); toast('انحذفت'); } }] : [])]));
  // ---------- A link to a list, for your friends ----------
  // The songs are in the link itself (their numbers on YouTube / SoundCloud, and their names when it stays short), so nothing is uploaded and
  // nobody needs an account. It opens as a page that plays them; put in Silver Bullet it becomes a list there
  const SHARE = 'https://htmlpreview.github.io/?https://github.com/xkai7k/silver-bullet/blob/main/docs/list.html'; // (githack puts a page of its own, with an ad, before it)
  const zip = async (s) => { const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  async function shareLink(name, tracks) {
    const code = (x) => (/^[\w-]{11}$/.test(x.v || '') ? x.v : /^sc:\d+$/.test(x.v || '') ? `.${x.v.slice(3)}.` : ''), l = tracks.filter(code); if (!l.length) return null;
    const ids = l.map(code).join(''), n = '&n=' + encodeURIComponent(String(name || '').slice(0, 60)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16)), flat = (s, k) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, k), t = await zip(l.map((x) => [flat(x.t, 70), flat(x.a, 40), Math.round(x.d || 0)].join('\t')).join('\n')).catch(() => ''), short = `${SHARE}#l=${ids}${n}`, full = `${SHARE}#l=${ids}&t=${t}${n}`;
    return { url: t && full.length <= 1900 ? full : short, n: l.length, left: tracks.length - l.length }; // (1900: Discord takes 2000 letters in a message)
  }
  async function shareList(name, tracks) {
    if (!tracks?.length) return toast('القائمة فاضية'); tracks = tracks.map((x) => (isEx(x.v) ? { t: x.t, a: x.a, d: x.d, v: '' } : x)); /* (a friend's page plays YouTube and SoundCloud: the same song there goes in the link) */ const miss = tracks.filter((x) => !x.v && x.t && !x.no); let done = 0, bad_ = 0;
    if (miss.length) { toast('أجهّز الرابط…', 60000); const q = [...miss]; await Promise.all([0, 1, 2].map(async () => { while (q.length && bad_ < 6) { const x = q.shift(), m = await ask('match', { t: { t: x.t, a: x.a, d: x.d } }); if (m?.v) { Object.assign(x, { v: m.v, th: m.th || x.th || x.cv || '', m: 2 }); } else bad_++; if (++done % 5 === 0) toast(`أجهّز الرابط… ${done} من ${miss.length}`, 60000); } })); save(); }
    const r = await shareLink(name, tracks); if (!r) return toast('ما قدرت أجهّز الرابط، تأكد من النت وجرّب مرة ثانية'); if (!(await pv.copyText(r.url))) return toast('ما قدرت أنسخ الرابط');
    toast(`🔗 انتسخ رابط "${String(name).slice(0, 40)}"، ارسله لأي أحد${r.left ? `. ${num(r.left)} ما لقيت رابطها` : ''}${r.url.length > 1990 ? '. القائمة طويلة، وديسكورد ممكن ما ياخذ الرابط كامل' : ''}`, 6000);
  }
  // everything you can do with a list of yours (right-click on it, or ⋯ inside it)
  const listMenu = (e, n, inside) => { // (inside the list, playing it is already on the big buttons)
     const L = lists()[n]; if (!L) return; const has = L.tracks.length > 0;
    showCtx(e, [headOf(art({ th: L.cover || (L.bare ? '' : L.tracks[0]?.th) }, 120), L.name, num(L.tracks.length)), ...(has && !inside ? [{ tiles: [{ label: 'تشغيل', run: () => play(L.tracks) }, { label: 'عشوائي', run: () => shuf(L.tracks) }, { ic: '🔁', label: 'تكرار', run: () => loop(L.tracks) }, { label: 'ميكس', run: () => mixFrom(L.tracks) }] }, '-', { ic: '➕', label: 'أضفها كلها للطابور', run: () => { if (!cur()) return play(L.tracks); Q.splice(mineEnd(), 0, ...L.tracks.map((x) => ({ ...slim(x), me: 1 }))); ripe = ''; keepQ(); drawQueue(); toast(`انضافت ${num(L.tracks.length)} للطابور`); } }, '-'] : []),
      ...(L.src && (/^pc:/.test(L.src) || linkFor(L.src)) ? [{ label: /^pc:/.test(L.src) ? 'حدّثها من المجلد' : 'حدّثها من موقعها', run: () => refreshList(n) }] : []), ...(has ? [{ label: '🔗  نسخ رابط القائمة', run: () => shareList(L.name, L.tracks) }] : []), '-', { label: 'غيّر الاسم…', run: () => rename(n) }, { label: L.cover ? 'غيّر الغلاف…' : 'حط غلاف…', run: () => listCover(n) }, ...(L.cover ? [{ label: 'شيل الغلاف', run: () => { L.cover = ''; L.bare = 1; save(); pushRemote(); draw(); } }] : []),
      ...(has ? ['-', { label: 'رتّب الأغاني…', run: () => setTimeout(() => showCtx(e, [['🔤 حسب الاسم', (a, b) => a.t.localeCompare(b.t, 'ar')], ['🎤 حسب الفنان', (a, b) => a.a.localeCompare(b.a, 'ar') || a.t.localeCompare(b.t, 'ar')], ['⏱️ الأقصر أول', (a, b) => (a.d || 0) - (b.d || 0)], ['🔃 اقلب الترتيب', null]].map(([l, f]) => ({ label: l, run: () => { const was = [...L.tracks]; f ? L.tracks.sort(f) : L.tracks.reverse(); save(); pushRemote(); draw(); toast('ترتبت', 6000, { label: 'تراجع', run: () => { L.tracks = was; save(); pushRemote(); draw(); } }); } }))), 0) },
        { ic: '🧹', label: 'احذف المكرر', run: () => { const was = L.tracks, seen = new Set(); L.tracks = was.filter((x) => { const k = x.v || x.t + '|' + x.a; return !seen.has(k) && seen.add(k); }); save(); pushRemote(); draw(); toast(was.length === L.tracks.length ? 'ما فيها مكرر' : `شلت ${num(was.length - L.tracks.length)} مكررة`); } },
        { ic: '📋', label: 'انسخ القائمة', run: () => { lists().splice(n + 1, 0, { ...L, src: undefined, name: (L.name + ' 2').slice(0, 60), tracks: L.tracks.map((x) => ({ ...x })) }); save(); pushRemote(); if (view_.k === 'lib') draw(); toast('انضافت نسخة'); } }] : []),
      ...(n > 0 ? [{ label: 'قدّمها', run: () => { lists().splice(n - 1, 0, lists().splice(n, 1)[0]); if (view_.k === 'mine') view_.n = n - 1; save(); pushRemote(); draw(); } }] : []), '-', { label: 'حذف القائمة', danger: true, run: () => delList(n) }]); };
  const rename = (n) => { const L = lists()[n]; ask1('غيّر الاسم', '', L.name, (x) => { L.name = x.slice(0, 60); save(); pushRemote(); draw(); }); };
  const loop = (l) => { if (isOn('loopall', l)) return turnOff(); if (!later('loopall', l, D().shuffle ? mix(l) : l, 'all')) toast(l.length === 1 ? 'أكررها لين توقفها' : `أكرر ${num(l.length)} لين توقفها`); };
  async function smart(l) { if (isOn('smartall', l)) return turnOff(); const k = making = kOf('smartall', l); paint(); // your list shuffled, with a song that fits it slipped in after every third one
    toast('أخلطها وأضيف لها أغاني تناسبها…'); const mine_ = mix(l), got = []; await Promise.all(mine_.slice(0, 3).map(async (x) => { const v = x.v || (await ask('match', { t: { t: x.t, a: x.a, d: x.d } }))?.v; if (v) got.push(...((await ask('radio', { v, t: { t: x.t, a: x.a, d: x.d } })) || []).slice(1, 12)); }));
    const fresh = mix(got).filter((x, i, a) => !l.some((y) => same(x, y)) && a.findIndex((y) => same(x, y)) === i), out = []; mine_.forEach((x, i) => { out.push(x); if (i % 3 === 2 && fresh.length) out.push({ ...fresh.shift(), sug: 1 }); }); if (making !== k) return; if (!later('smartall', l, out, '') || !got.length) toast(got.length ? 'عشوائي ذكي شغّال' : 'شغّلتها عشوائي، ما قدرت أجيب إضافات');
  }
  function station() { // everything you like and play, as an endless mix
    const l = [...(D().liked || []), ...(D().recent || []), ...lists().flatMap((x) => x.tracks)]; if (l.length < 3) return toast('اسمع كم أغنية أو حط قلب عليها، وأسوي لك محطة على ذوقك'); mixFrom(l, 'station');
  }
  async function mixFrom(l, a = 'mixlike') { if (isOn(a, l)) return turnOff(); const k = making = kOf(a, l), lead = l.length === 1 && !same(l[0], cur()) ? [l[0]] : []; paint(); // songs like these ones, from a few of them picked at random, with some of yours in between
    toast('أجهّز لك ميكس…'); const seeds = mix(l).slice(0, 4), got = [];
    await Promise.all(seeds.map(async (x) => { const v = x.v || (await ask('match', { t: { t: x.t, a: x.a, d: x.d } }))?.v; if (v) got.push(...((await ask('radio', { v, t: { t: x.t, a: x.a, d: x.d } })) || []).slice(1, 16)); }));
    const seen = new Set(), out = mix([...got, ...mix(l).slice(0, 10)]).filter((x) => { const k = (x.t + '|' + x.a).toLowerCase(); return !seen.has(k) && seen.add(k); }); if (making !== k) return; if (!got.length) { making = ''; paint(); return toast('ما قدرت أجهّز الميكس، تأكد من النت'); } later(a, l, [...lead, ...okNow(out).filter((x) => !lead.some((y) => same(x, y)))], '');
  }
  const listCover = (n) => { const L = lists()[n]; if (L) window.Covers?.open({ title: L.name, now: L.cover, clear: L?.cover ? () => { L.cover = ''; L.bare = 1; save(); pushRemote(); draw(); } : null, clearLabel: 'شيل الغلاف', pick: (f) => { L.cover = f; delete L.bare; save(); pushRemote(); draw(); } }); };
  async function playCard(v, how) { const o = v.k === 'auto' ? { tracks: AUTO[v.id][2]() } : v.k === 'liked' ? { tracks: D().liked } : v.k === 'mine' ? lists()[v.n] : v.k === 'sp' ? await ask('spotify', { link: v.id }) : await ask('open', { id: v.id }); if (o?.tracks?.length) how === 'mix' ? mixFrom(o.tracks) : how === 'loop' ? loop(o.tracks) : how === 'shuffle' ? shuf(o.tracks) : play(o.tracks); else toast('ما فيها أغاني أقدر أشغّلها'); }
  // picking several songs: press "اختر أغاني" (or Ctrl + click), then play, repeat, shuffle or mix just those
  let sel = null; const selBar = document.createElement('div'); selBar.className = 'tn-sel'; selBar.hidden = true;
  const shown = () => [...new Set([...body.querySelectorAll('.tn-row')].map(songAt).filter(Boolean).concat([...body.querySelectorAll('.tn-rest')].flatMap((e) => reg[e.dataset.of] || [])))], picked = () => shown().filter((x) => sel?.has(x));
  function setSel(v) {
    sel = v; root.classList.toggle('picking', !!sel); selBar.hidden = !sel; body.querySelectorAll('.tn-row').forEach((r) => r.classList.toggle('sel', !!sel?.has(songAt(r)))); if (!sel) return; if (!selBar.isConnected) $$('.tn-main').append(selBar);
    const n = sel.size, off = n ? '' : 'disabled'; selBar.innerHTML = `<b>${n ? num(n) : 'اختر الأغاني'}</b><button class="btn ghost sm" data-act="selall">الكل</button><span></span><button class="btn primary sm" data-act="selloop" ${off}>تكرار</button><button class="btn ghost sm" data-act="selplay" ${off}>تشغيل</button><button class="btn ghost sm" data-act="selshuf" ${off}>عشوائي</button><button class="btn ghost sm" data-act="selmix" ${off}>ميكس</button><button class="btn ghost sm" data-act="seladd" ${off}>أضفها لقائمة</button>${view_.k === 'mine' ? `<button class="btn ghost sm danger" data-act="seldel" ${off}>شيلها</button>` : ''}<button class="tn-ib" data-act="seloff" title="إلغاء">${IC.x}</button>`;
  }
  const ACT = {
    back: () => { const v = trail.pop(); if (v) { go(v, true); if (v.k === 'q') box.value = v.id; } }, home: () => go({ k: 'home' }), find: () => { box.focus(); box.select(); }, cardplay: (e) => playCard(JSON.parse(e.target.closest('[data-go]').dataset.go)), lib: () => go({ k: 'lib' }), again: () => draw(), close: () => closePanel(), page: () => { closePanel(true); goPage('music'); },
    clearq: () => { const keep = Q; Q = Q.filter((x, i) => i <= qi || x.me); if (keep.length === Q.length) return; newTail(); toast('شلت الباقي من الطابور'); },
    srcsongs: () => go({ k: 'q', id: view_.id }, true), srcyt: () => go({ k: 'q', id: view_.id, src: 'yt' }, true), srcsc: () => go({ k: 'q', id: view_.id, src: 'sc' }, true), srcmore: () => go({ k: 'q', id: view_.id, src: 'more' }, true), files: () => fromPc(), folder: () => fromPc('dir'), left: (e) => slide(e, -1), right: (e) => slide(e, 1),
    share: () => open_ && shareList(open_.t, open_.tracks), allsongs: () => go({ ...view_, all: 1, top: 0 }, true), newlist: () => newList(), import: importLink, playall: () => play(open_.tracks), mixall: () => shuf(open_.tracks), savelist: () => saveList(open_),
    rename: () => rename(view_.n), signsp: () => siteWindow('https://open.spotify.com/' + String(view_.id).replace(/^spotify:/, '').replace(/:/g, '/')), station, smartall: () => smart(open_.tracks), tools, popout: (e) => popMenu(e), pop: () => popSongs(), song: () => setClip(false), skin: skinBox, listmenu: (e) => listMenu(e, view_.n, true), loopall: () => loop(open_.tracks), mixlike: () => mixFrom(open_.tracks), pick: () => setSel(sel ? null : new Set()),
    selplay: () => { const l = picked(); setSel(null); play(l); }, selloop: () => { const l = picked(); setSel(null); loop(l); }, selshuf: () => { const l = picked(); setSel(null); shuf(l); }, selmix: () => { const l = picked(); setSel(null); mixFrom(l); }, seladd: (e) => { const l = picked(); setSel(null); pickList(e, l); }, seloff: () => setSel(null), selall: () => { const a = shown(); setSel(sel.size >= a.length ? new Set() : new Set(a)); },
    seldel: () => { const L = lists()[view_.n], was = [...L.tracks], l = new Set(picked()); L.tracks = L.tracks.filter((x) => !l.has(x)); setSel(null); save(); pushRemote(); draw(); toast(`انشالت ${num(l.size)}`, 6000, { label: 'تراجع', run: () => { L.tracks = was; save(); pushRemote(); draw(); } }); },
    pp: () => toggle(), next: () => next(), prev, likenow: () => cur() && like(cur()), skipad: () => js('skip()'),
    shuffle: () => { D().shuffle = !D().shuffle; if (D().shuffle) { const i = mineEnd(); Q = [...Q.slice(0, i), ...mix(Q.slice(i))]; } save(); keepQ(); paint(); drawQueue(); toast(D().shuffle ? 'العشوائي شغّال' : 'العشوائي طافي'); }, repeat: () => { D().rep = { '': 'all', all: 'one', one: '' }[rep()]; if (arm) arm.rep = rep(); save(); paint(); toast({ all: 'أكرر القائمة كلها', one: 'أكرر هالأغنية', '': 'التكرار طافي' }[rep()]); },
    real: realBox, duck: duckBox, big: () => setBig(!root.classList.contains('big')), blend: () => blend(), refresh: () => refreshList(view_.n), fx: soundBox, week: () => go({ k: 'week' }), weekplay: () => play(drawWeek.l), weeksave: () => saveList({ t: `أسبوع ${new Date().toLocaleDateString('en-GB').slice(0, 5)}`, tracks: drawWeek.l }), keys: () => window.SongKeys.open(), look: () => window.Look.open('songs'), tr: () => { D().tr = !D().tr; save(); $$('.tn-trb')?.classList.toggle('on', !!D().tr); translate(); }, year: () => go({ k: 'year' }), yearget: () => yearGet(true), wrapped, yearsave: () => yearSave(), yearpl: () => yearList(),
    tabq: () => tab('q'), tabl: () => tab('lyr'), clip: () => setClip(true), full: () => setFs(true), grow: () => { if (clip) return; if (root.parentElement === panel) root.classList.toggle('grown'); else if (cur()) setBig(!root.classList.contains('big')); },
    menu: (e) => showCtx(e, [{ sec: 'قوائمك' }, { label: 'قائمة جديدة…', run: () => importLink() }, { ic: '🔀', label: 'اخلط قوائمي…', run: () => blend() }, { ic: '📊', label: 'ملخص أسبوعك', run: () => go({ k: 'week' }) }, ...(SEASON() ? [{ label: 'سنتي في سبوتيفاي', run: () => go({ k: 'year' }) }] : []),
      { sec: 'الصوت' }, { label: 'جودة الصوت…', run: soundBox }, { ic: '🎛️', label: 'السرعة والتكرار والمؤقت…', run: tools }, { ic: '🔉', label: 'خفض الصوت وقت الكلام…', run: duckBox },
      { sec: 'الشكل' }, { label: 'شكل الصفحة…', run: skinBox }, { ic: '🖌️', label: 'الألوان والخط والخلفية…', run: () => window.Look.open('songs') }, { ic: '💬', label: D().line === false ? 'أظهر سطر الكلمات' : 'أخفِ سطر الكلمات', run: () => { D().line = D().line === false; save(); lineNow(); } },
      { sec: 'التحكم والحسابات' }, { ic: '⌨️', label: 'اختصارات الكيبورد…', run: () => window.SongKeys.open() }, { ic: '🪟', label: 'اختصار نافذة الأغنية…', run: () => (window.SOLO ? pv.soloTell('songkey') : window.SongKey.ask()) }, ...(braveCan() ? [{ ic: '🛡️', label: 'شغّل هالأغنية في Brave', run: toBrave }] : []), { ic: '📈', label: 'احسب السماع في حسابي…', run: realBox }, { ic: '🎵', label: 'غيّر مصدر الأغاني…', run: () => { if (window.SOLO) return pv.soloTell('pick'); closePanel(true); musWant = 'pick'; goPage('music'); musWant = 'pick'; renderPage(); } }]),
  };
  // the song on its own, large, with its words beside it
  function setBig(v) { if (v && (!cur() || root.parentElement === panel)) return; root.classList.toggle('big', v); if (v) { setBig.was = nowTab; tab('lyr'); } else if (setBig.was === 'q') tab('q'); $$('[data-act="big"]').classList.toggle('on', v); root.animate?.([{ opacity: .35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); musPlace(); setTimeout(musPlace, 220); }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('big') && !fs && !root.ownerDocument.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); setBig(false); } }, true);
  async function refreshList(n) { const L = lists()[n]; if (!L?.src) return; if (/^pc:/.test(L.src)) return fromPc('dir', L.src.slice(3)); const u = linkFor(L.src); if (!u) return; if (/\/library\//.test(u)) return siteWindow(u, L.src, null, u); await openLink(u); }
  const linkFor = (x) => (/^https?:/.test(x) ? x : /^\/library\/|^\/[a-z]{2}\/(playlist|album)/.test(x) ? 'https://music.apple.com' + x : /^\w{22}$/.test(x) ? 'https://open.spotify.com/playlist/' + x : /^dz\d+$/.test(x) ? 'https://www.deezer.com/playlist/' + x.slice(2) : /^(PL|OLAK|UU|FL|VL)/.test(x) ? 'https://music.youtube.com/playlist?list=' + x.replace(/^VL/, '') : /^[\w.-]+\.\w{2,}\//.test(x) ? 'https://' + x : '');
  const slide = (e, d) => { const x = e.target.closest('.tn-sw').querySelector('.tn-shelf'); x.scrollBy({ left: d * x.clientWidth * .85, behavior: 'smooth' }); };
  const tab = (t) => { nowTab = t; $$('[data-act="tabq"]').classList.toggle('on', t === 'q'); $$('[data-act="tabl"]').classList.toggle('on', t === 'lyr'); lyr = null; if (t === 'q') drawQueue(); else loadLyrics(); };
  root.addEventListener('click', (e) => {
    const lyl = e.target.closest('[data-at]'); if (lyl) return seek(Number(lyl.dataset.at));
    const b = e.target.closest('[data-act]'), r = e.target.closest('.tn-row');
    if (r && r.dataset.l !== 'q' && (sel || e.ctrlKey || e.metaKey) && !b) { const x = songAt(r), S = sel || new Set(); S.has(x) ? S.delete(x) : S.add(x); return setSel(S.size || sel ? S : null); }
    if (r && (!b || !r.contains(b))) { const l = r.dataset.l, i = Number(r.dataset.i); if (l === 'q') { if (arm && i > 0) return armNow(i); qi = i; start(); return; } const x = reg[l]?.[i]; if (!x) return; if (same(x, cur())) return toggle(); return ['q', 'home', 'lib'].includes(view_.k) ? playOne(x) : play(reg[l], i); } // (a song from the search or the front page is that song, not the whole shelf around it)
    if (r && b) { e.stopPropagation(); const x = songAt(r); return b.dataset.act === 'like' ? like(x) : songMenu(e, x, r.dataset.l); }
    if (b) { e.stopPropagation(); return ACT[b.dataset.act]?.(e); }
    const li = e.target.closest('#tnYear li[data-l]'); if (li) return play(reg[li.dataset.l], Number(li.dataset.i));
    const c = e.target.closest('[data-go]'); if (c) return go(JSON.parse(c.dataset.go));
    const w = e.target.closest('[data-site]'); if (w) return searchIn(w.dataset.site, view_.id);
    const m = e.target.closest('[data-mood]'); if (m) return go({ k: 'mood', id: m.dataset.mood });
    const s = e.target.closest('[data-sug]'); if (s) { box.value = s.dataset.sug; search(); }
  });
  root.addEventListener('contextmenu', (e) => { const r = e.target.closest('.tn-row'); if (r) return songMenu(e, songAt(r), r.dataset.l); const c = e.target.closest('[data-go]'); if (c) return cardMenu(e, JSON.parse(c.dataset.go)); if (e.target.closest('.tn-now') && cur()) songMenu(e, cur(), ''); });
  root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('tn-row')) { e.preventDefault(); e.target.click(); } });
  body.addEventListener('scroll', moreRows, { passive: true });
  low.addEventListener('scroll', () => { low._top = low.scrollTop; if (nowTab === 'q' && !lift && qShow < 200 && Q.length - qi > qShow && low.scrollTop + low.clientHeight * 2 > low.scrollHeight) { qShow += 40; drawQueue(); } }, { passive: true });
  // hold a song (or just pull it with the mouse) and move it up or down: in your lists, in what you liked and in the queue
  let lift = null;
  const canLift = (r) => !sel && (r.dataset.l === 'q' || (['mine', 'liked'].includes(view_.k) && !!open_ && reg[Number(r.dataset.l)] === open_.tracks));
  const eatClick = () => { const w = root.ownerDocument.defaultView, f = (e) => { e.preventDefault(); e.stopPropagation(); }; w.addEventListener('click', f, { capture: true, once: true }); setTimeout(() => w.removeEventListener('click', f, true), 60); };
  root.addEventListener('dragstart', (e) => { if (e.target.closest?.('.tn-row, .tn-art')) e.preventDefault(); });
  root.addEventListener('pointerdown', (e) => {
    const r = e.target.closest('.tn-row'); if (!r || e.button || lift || e.ctrlKey || e.metaKey || e.target.closest('button') || !canLift(r)) return;
    const box_ = low.contains(r) ? low : body, y0 = e.clientY, x0 = e.clientX, L = { up: false }; let y = y0, s0 = 0, raf = 0, els = [], at = 0, to = 0, step = 0;
    const read = () => { els = [...r.parentElement.querySelectorAll('.tn-row')].map((el) => ({ el, y: el.offsetTop + el.offsetHeight / 2, d: 0 })); };
    const up = () => { clearTimeout(t); if (!r.isConnected || !canLift(r)) return stop(); s0 = box_.scrollTop; lift = L; L.up = true; read(); at = to = els.findIndex((o) => o.el === r); const n = els[at + 1] || els[at - 1]; step = n ? Math.abs(n.el.offsetTop - r.offsetTop) : r.offsetHeight; root.classList.add('lifting'); r.classList.add('lifted'); navigator.vibrate?.(12); place(); raf = requestAnimationFrame(edge); };
    const place = () => {
      if (!r.isConnected) return stop(); if (r.parentElement.querySelectorAll('.tn-row').length !== els.length) { const was = new Map(els.map((o) => [o.el, o.d])); read(); els.forEach((o) => { o.d = was.get(o.el) || 0; }); }
      const dy = y - y0 + box_.scrollTop - s0; r.style.transform = `translateY(${dy}px) scale(1.015)`; const mid = els[at].y + dy; to = at; while (to < els.length - 1 && els[to + 1].y < mid + step / 2) to++; while (to > 0 && els[to - 1].y > mid - step / 2) to--;
      els.forEach((o, i) => { const d = i === at ? 0 : i > at && i <= to ? -step : i < at && i >= to ? step : 0; if (o.d !== d) { o.d = d; o.el.style.transform = d ? `translateY(${d}px)` : ''; } });
    };
    const edge = () => { if (!L.up) return; const b = box_.getBoundingClientRect(), far = Math.min(70, b.height / 4), d = y < b.top + far ? y - b.top - far : y > b.bottom - far ? y - b.bottom + far : 0; if (d) { const was = box_.scrollTop; box_.scrollTop += Math.max(-far, Math.min(far, d)) / 5; if (box_.scrollTop !== was) place(); } raf = requestAnimationFrame(edge); };
    const move = (m) => { if (m.pointerId !== e.pointerId) return; y = m.clientY; if (L.up) return place(); if (Math.hypot(m.clientX - x0, y - y0) > 7) e.pointerType === 'mouse' ? up() : stop(); };
    const still = (m) => { if (L.up) m.preventDefault(); };
    const stop = (drop) => {
      clearTimeout(t); cancelAnimationFrame(raf); W.removeEventListener('pointermove', move); W.removeEventListener('pointerup', end); W.removeEventListener('pointercancel', off); W.removeEventListener('keydown', esc_, true); r.removeEventListener('touchmove', still);
      if (!L.up) return; L.up = false; lift = null; root.classList.remove('lifting'); r.classList.remove('lifted'); els.forEach((o) => { o.el.style.transform = ''; }); r.style.transform = '';
      if (drop === true && to !== at && r.isConnected) {
        const f = Number(r.dataset.i), g = Number(els[to].el.dataset.i);
        if (r.dataset.l === 'q') { const [x] = Q.splice(f, 1); delete x.auto; Q.splice(g, 0, x); if (Q[g + 1]?.me || (g - 1 > qi && Q[g - 1]?.me)) x.me = 1; else delete x.me; ripe = ''; keepQ(); }
        else { const l = reg[Number(r.dataset.l)], [x] = l.splice(f, 1); l.splice(g, 0, x); to > at ? els[to].el.after(r) : els[to].el.before(r); [...r.parentElement.querySelectorAll('.tn-row')].forEach((el, i) => { el.dataset.i = i; el.querySelector('u').textContent = i + 1; }); save(); pushRemote(); }
      }
      if (r.dataset.l === 'q' || L.again) drawQueue();
    };
    const end = (m) => { if (m.pointerId !== e.pointerId) return; if (L.up) eatClick(); stop(true); }, off = () => stop(), esc_ = (k) => { if (k.key === 'Escape' && L.up) { k.preventDefault(); k.stopImmediatePropagation(); eatClick(); stop(); } };
    const W = root.ownerDocument.defaultView, t = setTimeout(up, 280); W.addEventListener('pointermove', move); W.addEventListener('pointerup', end); W.addEventListener('pointercancel', off); W.addEventListener('keydown', esc_, true); r.addEventListener('touchmove', still, { passive: false });
  });
  // ---------- The record: hold it and rub it back and forth, and it sounds like it does under a DJ's hand ----------
  // What's heard is the song itself: tuneview.js keeps its last seconds and plays them exactly where your hand moves the record.
  const disc = $$('.tn-art'); let spun = 0, letGo = 0;
  plate_ = true;
  // it turns while the song plays, picks up speed and runs down like a real one, and stops at the angle it reached (turned from here, not by the
  // styles: the "light" setting stops every movement in those, and this is the one that belongs to the song)
  const plate = { l: [], doc: null, rate: 0, to: 0, raf: 0 };
  const isDeck = () => D().skin === 'cd' && !root.classList.contains('side'); // (the panel at the side shows a plain cover)
  function spin() {
    if (!isDeck()) { if (plate.l.length) { cancelAnimationFrame(plate.raf); plate.raf = 0; plate.l.forEach((x) => x.cancel()); plate.l = []; plate.doc = null; } if (spun) { spun = 0; disc.querySelectorAll('.tn-vin, img, i').forEach((x) => { x.style.rotate = ''; }); } return; }
    const on = !!(cur() && st.on && !root.classList.contains('held') && !root.classList.contains('clip') && root.isConnected && !document.body.matches('.sb-rest, .afk') && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (plate.doc !== root.ownerDocument) { if (!on) return; const at = plate.l[0]?.currentTime || 0; plate.l.forEach((x) => x.cancel()); plate.doc = root.ownerDocument; plate.l = [...disc.querySelectorAll('.tn-vin, img, i')].map((x) => { const a = x.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 2400, iterations: Infinity, easing: data.settings.lite ? 'steps(72)' : 'linear' }); a.pause(); a.currentTime = at; return a; }); plate.rate = 0; }
    
    if (root.classList.contains('held')) { cancelAnimationFrame(plate.raf); plate.raf = 0; plate.rate = plate.to = 0; plate.l.forEach((x) => x.pause()); return; }
    plate.to = on ? 1 : 0; if (plate.raf || plate.rate === plate.to) return; let was = performance.now(); if (on) plate.l.forEach((x) => x.play());
    const go_ = (t) => { const d = Math.max(0, t - was) / (plate.to ? 700 : 1100); was = t; plate.rate = plate.to ? Math.min(1, plate.rate + d) : Math.max(0, plate.rate - d); plate.l.forEach((x) => { x.playbackRate = plate.rate; }); if (plate.rate === plate.to) { plate.raf = 0; if (!plate.to) plate.l.forEach((x) => x.pause()); return; } plate.raf = requestAnimationFrame(go_); }; plate.raf = requestAnimationFrame(go_);
  }
  disc.addEventListener('pointerdown', (e) => {
    if (e.button || !isDeck() || root.classList.contains('clip') || !cur()) return; const b = disc.getBoundingClientRect(), cx = b.left + b.width * .46, cy = b.top + b.height * .54, R = b.width * .44; if (b.width < 120 || Math.hypot(e.clientX - cx, e.clientY - cy) > R) return;
    const W = root.ownerDocument.defaultView, im = [...disc.querySelectorAll('.tn-vin, img, i')], ang = (m) => Math.atan2(m.clientY - cy, m.clientX - cx) * 180 / Math.PI; let last = ang(e), went = 0, held = false, was = false, sum = 0, tick_ = 0; e.preventDefault(); const push = () => { tick_ = 0; if (sum && held && !sp) js(`turn(${sum.toFixed(2)})`); sum = 0; };
    const grab = () => { if (held) return; clearTimeout(t); held = true; was = st.on || Date.now() - letGo < 1500; root.classList.add('held'); spin(); if (!sp && D().scr !== 0) js('grab(true)'); if (was) toggle(false); };
    const move = (m) => { if (m.pointerId !== e.pointerId) return; for (const q of m.getCoalescedEvents?.() || [m]) { if (Math.hypot(q.clientX - cx, q.clientY - cy) < R * .06) continue; const a = ang(q); let d = a - last; d -= Math.round(d / 360) * 360; last = a; went += Math.abs(d); spun += d; if (went > 4) grab(); sum += d; } if (held && !tick_) tick_ = W.requestAnimationFrame(push); if (held) im.forEach((x) => { x.style.rotate = spun + 'deg'; }); };
    const end = (m) => { if (m && m.pointerId !== e.pointerId) return; clearTimeout(t); W.removeEventListener('pointermove', move); W.removeEventListener('pointerup', end); W.removeEventListener('pointercancel', end); if (!held) return; W.cancelAnimationFrame(tick_); root.classList.remove('held'); eatClick(); if (!sp) js('grab(false)'); if (was) { letGo = Date.now(); toggle(true); } spin(); };
    const t = setTimeout(grab, 220); W.addEventListener('pointermove', move); W.addEventListener('pointerup', end); W.addEventListener('pointercancel', end);
  });
  $$('.tn-ctl [data-act="next"]').addEventListener('pointerenter', () => { if (st.on) prepare(); }); // about to be pressed: it starts opening now
  const seekIn = $$('.tn-bar input'); seekIn.addEventListener('pointerdown', () => { drag = true; }); seekIn.addEventListener('input', paintTime); seekIn.addEventListener('change', () => { drag = false; seek(Number(seekIn.value)); }); window.addEventListener('pointerup', () => setTimeout(() => { drag = false; }, 60));
  const volIn = $$('.tn-vol input'); volIn.oninput = () => { D().vol = Number(volIn.value); volIn.style.setProperty('--p', volIn.value + '%'); js(`vol(${D().vol / 100})`); }; volIn.onchange = () => save();
  $$('.tn-vol').addEventListener('wheel', (e) => { e.preventDefault(); volIn.value = Number(volIn.value) + (e.deltaY < 0 ? 5 : -5); volIn.oninput(); save(); }, { passive: false });
  // searching: suggestions while you type, a link goes straight to what it points at
  let sugT = 0; const search = () => { const q = box.value.trim(); clearTimeout(sugT); sug.hidden = true; sugN++; if (!q) return; const many = linksIn(q); if (many.length > 1) { box.value = ''; openLinks(many); return; } if (isLink(q)) { box.value = ''; openLink(q); return; } go({ k: 'q', id: q }); box.value = q; };
  let sugN = 0;
  box.addEventListener('input', () => { clearTimeout(sugT); const q = box.value.trim(), me = ++sugN; if (q.length < 2 || /^(https?:|spotify:)/i.test(q)) { sug.hidden = true; return; } sugT = setTimeout(async () => { const l = await ask('suggest', { q }); if (me !== sugN || box.ownerDocument.activeElement !== box) return; sug.hidden = !l?.length; sug.innerHTML = (l || []).map((x) => `<button data-sug="${esc(x)}" dir="auto">${IC.search}<span>${esc(x)}</span></button>`).join(''); }, 180); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } else if (e.key === 'ArrowDown' && !sug.hidden) { e.preventDefault(); e.stopPropagation(); sug.querySelector('button')?.focus(); } else if (e.key === 'Escape' && !sug.hidden) { e.stopPropagation(); sug.hidden = true; } });
  for (const d of [document, root]) d.addEventListener('pointerdown', (e) => { if (!sug.hidden && !e.target.closest?.('.tn-sug, .tn-q')) sug.hidden = true; });

  // ---------- The clip ----------
  // out in their own window, the songs have the clip moving behind them, like a background. The sound goes on until the new page is ready
  const popped = () => root.closest('.pop-songs');
  // the clip behind the page: a silent page of its own that follows the song. Whatever happens to it, the song isn't touched
  let sc_ = null; const dropScene = () => { sc_?.remove(); sc_ = null; }, sceneV = (c) => (c?.clip || (c?.vid && !isSc(c.v) ? c.v : ''));
  async function scene() {
    const c = cur(); if (!bg || !c || away) { dropScene(); return bgPic(); } if (sc_ && sc_._v !== sceneV(c)) { dropScene(); bgPic(); }
    if (!sceneV(c)) { if (c.clip === '' || !c.v) return; await findClip(c); if (!bg || cur() !== c || !sceneV(c)) return; } const v = sceneV(c); if (sc_?._v === v || !st.on) return; dropScene();
    const w = sc_ = bg.ownerDocument.createElement('webview'), mute = () => { try { w.setAudioMuted(true); } catch {} }; w._v = v; w._seek = Date.now();
    w.setAttribute('partition', 'persist:songs'); w.setAttribute('webpreferences', 'backgroundThrottling=no,autoplayPolicy=no-user-gesture-required'); w.setAttribute('preload', new URL('tuneview.js', location.href).href); w.src = (window.SB_TUNES_PAGE || 'https://music.youtube.com/watch?v=') + v;
    w.addEventListener('did-attach', mute); w.addEventListener('dom-ready', () => { mute(); w._ready = true; run1(w, 'vol(0)'); run1(w, `clip(true, ${!fs})`); run1(w, `load(${JSON.stringify({ v, id: v, t: c.t, a: c.a, d: 0, at: Math.floor(pos()), still: 1 })})`); });
    w.addEventListener('ipc-message', (e) => { const m = e.args[0] || {}; if (sc_ !== w || e.channel !== 'tune' || m.v !== v) return; if (m.e === 'st') { w._st = { ...m, at: Date.now() }; if (m.on && !m.wait && !m.ad && m.pos > 0 && !w._on) { w._on = true; bgPic(); } } else if (m.e === 'bad' || m.e === 'noplayer') { if (!c.vid) c.clip = ''; dropScene(); bgPic(); } });
    w.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3 && sc_ === w) { dropScene(); bgPic(); } }); bg.appendChild(w);
  }
  setInterval(window.keepAwake(() => { // it plays, stops and moves with the song
    if (!bg) { if (sc_) dropScene(); return; } const w = sc_, s_ = w?._st; if (!w) { if (st.on && cur()?.v) scene(); return; } if (!w._ready || !s_) return; if (st.wait || st.ad) return;
    if (s_.on !== st.on) { s_.on = st.on; run1(w, `key('${st.on ? 'play' : 'pause'}')`); } if (w._rate !== rate) { w._rate = rate; run1(w, `rate(${rate})`); }
    const at = s_.pos + (s_.on && !s_.wait ? (Date.now() - s_.at) / 1000 * rate : 0), to = pos(); if (s_.dur > 10 && to < s_.dur - 3 && Math.abs(at - to) > 2.5 && Date.now() - w._seek > 6000) { w._seek = Date.now(); s_.pos = to; s_.at = Date.now(); run1(w, `seek(${to})`); }
  }), 1000);
  function bgPic() { const h = popped(); if (!h) return; const u = art(cur(), 60); if (h._u !== u) { h._u = u; h.style.setProperty('--pic', u ? `url("${u.replace(/["\\]/g, '')}")` : 'none'); } { const n = h.querySelector('.pop-now'), c = cur(), k = (c?.t || '') + u; if (n && n._k !== k) { n._k = k; n.innerHTML = `${img(art(c, 544))}<b dir="auto">${esc(c?.t || '')}</b><small dir="auto">${esc(c?.a || '')}</small>`; } } h.classList.toggle('has', !!(bg && sc_?._on && !pip)); }
  // nobody touched that window for a minute: the page goes and only the clip is left (nothing of the page is drawn meanwhile). Any touch brings it back
  let calm = false, touched = 0, lastXY = '';
  function setCalm(v) { const h = popped(); if (v === calm || (v && !h)) return; calm = v; h?.classList.toggle('calm', v); clearTimeout(setCalm.t); if (v) setCalm.t = setTimeout(() => calm && h.classList.add('gone'), 700); else { h?.classList.remove('gone'); if (h) { paint(true); paintTime(); } } pv.popCalm?.('songs', v); }
  const touch = (e) => { if (e?.type === 'pointermove') { const k = e.screenX + ',' + e.screenY; if (k === lastXY) return; lastXY = k; } touched = Date.now(); if (calm) { const h = popped(); if (h) { h.classList.add('wake'); setTimeout(() => h.classList.remove('wake'), 400); } setCalm(false); } }; // (the press that wakes it presses nothing) // (the pointer standing still says "moved" too when things change under it)
  setInterval(window.keepAwake(() => { const h = popped(); if (calm || !h || !bg || !st.on || Date.now() - touched < (window.SB_CALM || 60e3)) return; const d = h.ownerDocument; if (d.querySelector('dialog[open]') || (!ctx.hidden && ctx.ownerDocument === d) || (d.activeElement === box && box.value)) return; setCalm(true); }), 2000);
  async function bgClip(v, quiet) {
    const h = popped(); if (!h) return; if (!quiet) { D().popClip = v ? 1 : 0; save(); } h.classList.toggle('vid', v); window.Look?.songs(); h.querySelector('[data-vid]').classList.toggle('on', v); if (v === !!bg) return;
    if (v) { bg = h.querySelector('.pop-vid'); clip = true; paint(); await scene(); if (cur() && !hasClip(cur()) && !quiet && bg) toast(`ما لقيت كليب رسمي لـ "${cur().t}"، الخلفية صورة الأغنية`); }
    else { setFs(false); clip = false; bg = null; dropScene(); paint(); }
  }
  async function setClip(v) {
    if (popped()) return bgClip(v); const c = cur(); if (v && !c) return; if (v === clip) return; const was = c && playV(c), at = pos(); clip = v; dropNext(); if (!v) setFs(false); paint();
    if (v) { if (root.parentElement === panel) root.classList.add('grown'); if (!hasClip(c) && c.clip === undefined) toast('أدوّر على الكليب…'); if (!(await findClip(c))) { if (cur() === c && clip) { clip = false; paint(); musPlace(); toast(`ما لقيت كليب لـ "${c.t}"`); } return; } if (cur() !== c || !clip) return; }
    js(`clip(${v})`); if (c && (!wv || !wv.isConnected)) { if (v) start(at); } else if (c && playV(c) !== was) { const on_ = st.on; start(Math.max(0, at - 1)); if (!on_) st.on = true; } paint(); musPlace(); setTimeout(musPlace, 300);
  }
  function setFs(v) { if (bg) { const h = popped(); fs = v && clip && hasClip(cur()); h?.classList.toggle('only', fs); if (sc_) run1(sc_, `clip(true, ${!fs})`); return; } fs = v && clip; musHost.classList.toggle('fs', fs); musHost.querySelector('.tn-fsx')?.remove(); if (fs) { const b = document.createElement('button'); b.className = 'tn-fsx btn ghost'; b.textContent = '✕ رجوع'; b.onclick = () => setFs(false); musHost.appendChild(b); } musPlace(); }
  musHost.addEventListener('dblclick', () => clip && setFs(!fs));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fs) { e.preventDefault(); e.stopImmediatePropagation(); setFs(false); } }, true);

  // ---------- Out in a window of its own ----------
  // a clip goes out as Chrome's own small video window; otherwise a small songs window (mini.html) with the buttons and the queue
  let pipT = 0, mini = false, flash = false, miniKey = '', miniAt = 0, miniL = null;
  async function popOut() {
    if (!cur()) return toast('شغّل أغنية أول');
    const vidOf = () => (bg ? sc_ : wv); if (clip && hasClip(cur()) && vidOf()) { let id = 0; try { id = vidOf().getWebContentsId(); } catch {} setFs(false); const a = await pv.videoPip?.(id, true).catch(() => null); if (a === 'on') { pip = true; paint(); musPlace(); if (!panel.hidden) closePanel(); clearInterval(pipT); let busy = false; pipT = setInterval(window.keepAwake(async () => {
      if (busy) return; busy = true; let n = 0; try { n = vidOf().getWebContentsId(); } catch {} const x = n && await pv.videoPip(n).catch(() => null); busy = false; if (!pip || x?.on) return;
      if (Date.now() - pipAt < 14000 && hasClip(cur())) { if (x && !x.paused) await pv.videoPip(n, true).catch(() => null); return; } // the next song is another page: its video goes out too
      clearInterval(pipT); pip = false; paint(); musPlace(); }), 900); return; } pv.log('songs pip: ' + a); }
    if (mini) { mini = false; pv.miniClose?.(); return paint(); } flash = false; mini = !!(await pv.miniOpen?.()); miniKey = ''; if (!panel.hidden) closePanel(); paint(); setTimeout(() => { miniKey = ''; toMini(); }, 700); setTimeout(() => { miniKey = ''; toMini(); }, 2000);
  }
  // the whole page out in a window of its own: same songs, same queue, and the app stays free
  const shell = () => { const h = document.createElement('div'); h.className = 'pop-songs'; h.innerHTML = '<div class="pop-vid"></div><div class="pop-bar"><b>الأغاني</b><button class="btn ghost sm" data-in>↩ رجّعها للبرنامج</button><button class="btn ghost sm" data-vid title="كليب الأغنية يتحرك ورا الصفحة">الكليب بالخلفية</button></div><button class="btn ghost pop-only">✕ رجوع</button><div class="pop-now"></div><div class="pop-glass"></div>'; return h; };
  function popSongs() {
    if (window.POP.has('songs')) { window.POP.done('songs'); return null; } if (inElectron && pv.soloOpen) return openSolo(); closePanel(true); if (clip) setClip(false); const h = shell(); document.body.append(h); calm = false; touched = Date.now(); for (const e of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) h.addEventListener(e, touch, { capture: true, passive: true });
    const w = window.POP.open('songs', h, { title: 'Silver Bullet', key: (e) => { touch(e); if (e.key === ' ' && !e.target.closest?.('input, button, .tn-row, dialog')) { e.preventDefault(); toggle(); } }, closed: () => {
      dropScene(); bg = null; clip = fs = calm = false; clearTimeout(setCalm.t); h.classList.remove('calm', 'gone'); document.querySelectorAll('.tn-ask[open], .tn-fx[open]').forEach((d) => d.close()); h.remove(); root.remove(); if (currentPageId === 'music') renderPage(); paint(); } });
    if (!w) { h.remove(); return null; } h.querySelector('[data-in]').onclick = () => window.POP.done('songs'); h.querySelector('[data-vid]').onclick = () => bgClip(!bg); h.querySelector('.pop-only').onclick = () => setFs(false); mount(h); bgPic(); if (D().popClip !== 0) bgClip(true, true); if (currentPageId === 'music') renderPage(); return 'songs';
  }
  // ---------- In a window that stands on its own ----------
  // It isn't this page moved out: it's a page of its own (solo.html), in a process of its own, so a game, a pause or a busy app never touches
  // the songs. This page hands over the queue, goes on playing until the other one is heard, and from then on only shows and sends the buttons.
  let handT = 0; const handOver = () => { if (!handT) return; clearTimeout(handT); handT = 0; const keep = { ...st }; if (sp) spStop(true); stopEngine(); st = keep; };
  const toLists = () => go(lists().length === 1 && !(D().liked || []).length ? { k: 'mine', n: 0 } : { k: 'lib' });
  function openSolo() {
    const game = window.SB_PAUSED?.() === 'game'; // (opened from the pause screen: straight to your lists, and no clip moving behind them while you play)
    if (away) { if (game) pv.soloCmd('do', 'mylists'); pv.popFocus('songs'); return 'songs'; } closePanel(true); if (clip) setClip(false); if (mini) { mini = false; pv.miniClose?.(); } const at = pos(), was = st.on && !!cur(), from = Math.max(0, qi - 20), q = Q.slice(from, from + 500); count(); heardOf = null; keepQ(); clearTimeout(idleT);
    away = true; handT = setTimeout(handOver, was ? 12000 : 1); if (sp) handOver();
    pv.soloOpen({ ...window.soloPack(), resume: { q, i: qi - from, pos: at, play: was, rate, sleep: sleep === 'song' ? 'song' : null, game } }); if (currentPageId === 'music') renderPage(); paintPill(); return 'songs';
  }
  const heardSolo = (s) => { if (!away || !s) return; if (s.st.on && !s.st.wait) handOver(); if (handT && !s.st.on) return; Q = s.cur ? [s.cur, ...(s.next ? [{ t: s.next, a: '' }] : [])] : []; qi = s.cur ? 0 : -1; rate = s.rate || 1; st = { ...st, ...s.st, at: Date.now() }; paintPill(); window.spPopSync?.(); window.dcSong?.(); tellApp(); };
  if (!window.SOLO) {
    pv.onSoloState?.(heardSolo);
    pv.onSoloData?.((d) => { const { panes, theme, ...x } = d || {}; Object.assign(data, x); if (panes) data.settings.panes = panes; save(); pushRemote(); });
    pv.onSoloTell?.((k, v) => { if (k === 'stat') ytStat(v); else if (k === 'quiet') window.Music?.pauseForApp?.(); else if (k === 'songkey') window.SongKey.ask(); else if (k === 'pick') { pv.soloCmd('bye', true); setTimeout(() => { musWant = 'pick'; goPage('music'); musWant = 'pick'; renderPage(); }, 500); } });
    pv.onSoloClosed?.((b) => { if (!away) return; away = false; handOver(); let s = b?.q ? b : null; if (!s) try { const o = JSON.parse(localStorage.getItem('sb-tunes') || 'null'); s = { q: o?.q || [], i: o?.i, pos: o?.pos }; } catch { s = { q: [] }; } Q = s.q || []; qi = Q.length ? Math.min(Math.max(0, s.i || 0), Q.length - 1) : -1; rate = s.rate || 1; st = { on: false, wait: false, pos: s.pos || 0, dur: cur()?.d || 0, at: Date.now(), ad: false, skip: false }; resumeAt = s.pos || 0; arm = mode = null; keepQ(); if (currentPageId === 'music') renderPage(); if (s.play && cur()) start(s.pos || 0); paint(true); if (mount.done) draw(); });
    pv.soloAsk?.().then((r) => { if (!r) return; away = true; const go_ = () => { if (typeof data === 'undefined' || !data?.settings) return setTimeout(go_, 200); heardSolo(r.state); if (currentPageId === 'music') renderPage(); }; go_(); }).catch(() => {}); // (the app's page was loaded again while they play outside)
  }
  // this page IS that window: the same dress as before (the clip moves behind it), and it tells the app what goes on
  const soloEnd = (play) => { const from = Math.max(0, qi - 20), b = { q: Q.slice(from, from + 500), i: qi - from, pos: pos(), rate, play: play ?? st.on }; count(); keepQ(); window.soloFlush?.(); if (sp) spStop(!b.play); st.on = false; pv.soloDone(b); };
  function solo(o = {}) {
    const h = shell(); document.body.append(h); for (const e of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) h.addEventListener(e, touch, { capture: true, passive: true }); touched = Date.now();
    window.addEventListener('keydown', (e) => { touch(e); if (e.key === ' ' && !e.target.closest?.('input, textarea, button, .tn-row, dialog')) { e.preventDefault(); toggle(); } });
    h.querySelector('[data-in]').onclick = () => soloEnd(); h.querySelector('[data-vid]').onclick = () => bgClip(!bg); h.querySelector('.pop-only').onclick = () => setFs(false);
    if (o.rate) rate = o.rate; if (o.sleep) sleep = o.sleep; if (o.game) view_ = lists().length === 1 && !(D().liked || []).length ? { k: 'mine', n: 0 } : { k: 'lib' }; mount(h); bgPic(); if (D().popClip !== 0 && !o.game) { bg = h.querySelector('.pop-vid'); clip = true; scene(); h.classList.add('vid'); h.querySelector('[data-vid]').classList.add('on'); paint(true); } if (o.play && cur()) start(o.pos || 0); else window.dcSong?.();
  }
  const DO = { mylists: () => toLists(), key, card: (x) => playCard(x), act: (a) => { const w = window; ACT[a]?.({ preventDefault() {}, stopPropagation() {}, target: root, clientX: w.innerWidth / 2, clientY: w.innerHeight / 3 }); if (/^(tools|fx|popout|menu|skin)$/.test(a)) pv.popFocus('songs'); }, vol: setVol, play, spotify: (x) => window.Tunes.spotify(x), find: (q) => window.Tunes.find(q), link: openLink, links: openLinks, importLink: () => { pv.popFocus('songs'); importLink(); }, blend: () => { pv.popFocus('songs'); blend(); }, popOut: () => popOut(), keys: (id) => quickKey(id), lists: (l) => { data.ytLists = l; if (view_.k === 'mine' || view_.k === 'lib') draw(); else drawNav(); } };
  if (window.SOLO) pv.onSoloCmd?.((k, ...a) => { if (k === 'do') DO[a[0]]?.(...a.slice(1)); else if (k === 'bye') soloEnd(a[0] ? false : undefined); else if (k === 'end') soloEnd(false); });

  const popMenu = (e) => showCtx(e, [{ label: window.POP.has('songs') ? 'رجّعها للبرنامج' : 'نافذة مستقلة', run: popSongs }, { label: mini || pip ? 'سكّر النافذة الصغيرة' : clip && hasClip(cur()) ? 'الكليب فوق كل شي' : 'نافذة صغيرة فوق كل شي', run: popOut }]);
  window.POP?.grab(root.querySelector('.tn-top'), popSongs);
  function toMini() {
    if (away || (!mini && !flash)) return; const c = cur(), g = getComputedStyle(root.isConnected ? root : document.body), v = (n, d) => g.getPropertyValue(n).trim() || d, lines = !c ? null : lyr?.of === c.v ? lyr.l : miniL?.of === c.v ? miniL.l : null; if (c?.v && !lines && miniL?.of !== c.v) { miniL = { of: c.v, l: null }; ask('lyrics', { t: { v: c.v, t: c.t, a: c.a, d: c.d } }).then((r) => { if (miniL.of === c.v && r?.lines?.length) { miniL.l = r.lines; toMini(); } }); }
    const s = { flash, vol: D().vol ?? 70, next: Q[qi + 1]?.t || '', t: c?.t || (rtl() ? 'ما فيه شي شغّال' : 'Nothing playing'), a: c?.a || '', th: art(c, 226), on: st.on, wait: st.wait, dur: st.dur || c?.d || 0, liked: isLiked(c), shuffle: !!D().shuffle, rep: rep(), rate, rtl: rtl(), q: Q.slice(qi + 1, qi + 16).map((x, n) => ({ t: x.t, a: x.a, th: art(x, 120), i: qi + 1 + n })), css: { '--p': v('--panel', '#12151c'), '--t': v('--panel-text', '#f3f5fa'), '--a': v('--accent', '#7aa2ff'), '--at': v('--accent-text', '#0b0f17') } };
    const k = JSON.stringify(s) + !!lines, p = pos(); if (k === miniKey && Math.abs(p - (miniAt.p + (st.on && !st.wait ? (Date.now() - miniAt.t) / 1000 * rate : 0))) < 1.5) return; miniKey = k; miniAt = { p, t: Date.now() }; pv.miniState?.({ ...s, pos: p, lines });
  }
  pv.onMini?.((c, v) => { if (!on()) return; if (c === 'flash') { flash = !mini; miniKey = ''; toMini(); for (const m of [350, 900, 1800]) setTimeout(() => { miniKey = ''; toMini(); }, m); return; } if (c === 'hidden') { flash = false; return; } if (c === 'vol') { setVol(Number(v)); return; } if (c === 'closed') { mini = flash = false; return paint(); } if (c === 'close') return pv.miniClose(); if (c === 'back') { if ($('#webWrap').hidden) goPage('music'); return; } if (c === 'pp') toggle(); else if (c === 'next') next(); else if (c === 'prev') prev(); else if (c === 'seek') seek(Number(v)); else if (c === 'like') { if (cur()) like(cur()); } else if (c === 'play') { if (Q[v]) { qi = v; start(); } } else ACT[c]?.(); toMini(); });

  // ---------- The panel over any page, and the small button that opens it ----------
  const shade = document.createElement('div'); shade.id = 'tnShade'; shade.hidden = true; const panel = document.createElement('div'); panel.id = 'tnPanel'; panel.hidden = true; document.body.append(shade, panel);
  const mount = (to) => { root.dir = rtl() ? 'rtl' : 'ltr'; const top = body.scrollTop, lt = low.scrollTop; to.appendChild(root); root.classList.toggle('side', to === panel); if (to === panel) root.classList.remove('big'); body.scrollTop = top; low.scrollTop = lt; if (!mount.done) { mount.done = true; applySkin(); tab('q'); draw(); } paintVol(); paint(true); };
  function openPanel() {
    if (away || window.POP?.has('songs')) return pv.popFocus('songs'); if (!panel.hidden) return closePanel(); if (currentPageId === 'music' && $('#webWrap').hidden) return box.focus();
    root.classList.remove('grown'); mount(panel); panel.hidden = shade.hidden = false; void panel.offsetWidth; panel.classList.add('show'); spPop.hidden = true; applySkin(); setTimeout(() => { musPlace(); }, 230);
  }
  function closePanel(now) { if (panel.hidden || !panel.classList.contains('show')) return; if (clip && !pip) setClip(false); panel.classList.remove('show'); shade.hidden = true; const off = () => { if (!panel.classList.contains('show')) { panel.hidden = true; root.classList.remove('grown'); } }; now ? off() : setTimeout(off, 200); }
  shade.addEventListener('pointerdown', () => closePanel());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]') && sug.hidden) { if (!$('#ctx').hidden) return hideCtx(); e.preventDefault(); e.stopImmediatePropagation(); closePanel(); }
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === 'KeyM' && on() && window.SB_PAUSED?.() !== 'game') { e.preventDefault(); openPanel(); }
  }, true);
  const pill = document.createElement('button'); pill.id = 'tnPill'; pill.hidden = true; pill.title = 'الأغاني (Ctrl+M)'; pill.innerHTML = '<img alt=""><span></span>'; pill.onclick = () => { window.spPopClose?.(true); openPanel(); }; pill.addEventListener('mouseenter', (e) => window.spPopOpen?.(e)); pill.addEventListener('mouseleave', () => window.spPopClose?.()); document.querySelector('.topbar .spacer')?.after(pill);
  function paintPill() { const c = cur(); pill.hidden = !(on() && c && (st.on || wv || sp)); if (pill.hidden) return; const u = art(c, 120), im = pill.querySelector('img'); if (u && im.getAttribute('src') !== u) im.src = u; if (pill.dataset.t !== c.t) { pill.dataset.t = c.t; pill.querySelector('span').innerHTML = `<b dir="auto">${esc(c.t)}</b>`; } pill.classList.toggle('playing', st.on); }

  window.Tunes = { skin: () => { applySkin(); paint(true); draw(); musPlace(); },
    on, key, act: (a, e) => ACT[a]?.(e), setVol, linkOf, bar: () => ({ on: st.on, shuffle: !!D().shuffle, rep: rep(), liked: isLiked(cur()), vol: D().vol ?? 70, fx: fxNow().on, tools: !!sleep || !!ab || rate !== 1, next: Q[qi + 1]?.t || '' }), open: openPanel, close: closePanel, play, state: () => ({ ...st, rate, pos: pos(), cur: cur(), n: Q.length, i: qi }),
    page(v) {
      if (away || window.POP?.has('songs')) { v.innerHTML = '<div class="pop-away"><b>الأغاني طالعة في نافذة لحالها</b><p>كمّل استعمالك هنا، وهي شغالة هناك.</p><div><button class="btn primary" data-go>ودّني لها</button><button class="btn" data-in>↩ رجّعها هنا</button></div></div>'; v.querySelector('[data-go]').onclick = () => pv.popFocus('songs'); v.querySelector('[data-in]').onclick = () => (away ? pv.soloCmd('bye') : window.POP.done('songs')); return; }
      if (!panel.hidden) closePanel(true); if (root.parentElement !== v) { v.innerHTML = ''; mount(v); } },
    clipArea: () => (bg ? null : fs ? 'full' : clip && hasClip(cur()) && !pip && root.isConnected && (root.parentElement !== panel || (panel.classList.contains('show') && !panel.hidden)) ? $$('.tn-art') : null),
    side: () => root.parentElement === panel,
    spotify(x) { if (/collection/.test(x.uri)) return noLiked(); ask('spotify', { link: x.uri }).then((o) => (o?.tracks?.length ? play(o.tracks) : siteWindow('https://open.spotify.com/' + x.uri.slice(8).replace(/:/g, '/')))); },
    find(q) { ask('songs', { q }).then((l) => (l?.length ? playOne(l[0]) : toast('ما لقيت شي بهالاسم'))); },
    leave() { if (away) { pv.soloCmd('end'); away = false; } if (st.on) st.pos = pos(); st.on = false; count(); setClip(false); closePanel(true); spStop(); dropNext(); wv = null; ready = false; paint(); },
    quickKey, listNames: () => allLists().map((x) => x.name), quick(boxEl) { // your lists in the small card under the bar
      const L = [...((D().liked || []).length ? [{ k: 'liked', t: 'اللي عجبتني' }] : []), ...lists().map((x, n) => ({ k: 'mine', n, t: x.name }))];
      boxEl.innerHTML = `<button class="spp-li" data-o><span>${IC.search}</span><b>اختر أغنية</b></button>` + L.map((x, i) => `<button class="spp-li" data-i="${i}"><span>${x.k === 'liked' ? IC.heart : IC.note}</span><b dir="auto">${esc(x.t)}</b></button>`).join('');
      boxEl.querySelector('[data-o]').onclick = openPanel; boxEl.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { const x = L[Number(b.dataset.i)]; away ? pv.soloCmd('do', 'card', x) : playCard(x); });
    },
    importLink: () => importLink(), link: openLink, links: openLinks, blend, readPage, popOut, clip: setClip,
  };
  if (!window.SOLO) for (const [n, k] of [['act', 'act'], ['setVol', 'vol'], ['play', 'play'], ['spotify', 'spotify'], ['find', 'find'], ['importLink', 'importLink'], ['link', 'link'], ['links', 'links'], ['blend', 'blend'], ['popOut', 'popOut']]) { const f = window.Tunes[n]; window.Tunes[n] = (...a) => { if (!away) return f(...a); if (n === 'setVol') D().vol = a[0]; pv.soloCmd('do', k, ...(n === 'act' || n === 'importLink' || n === 'blend' || n === 'popOut' ? a.slice(0, n === 'act' ? 1 : 0) : JSON.parse(JSON.stringify(a)))); }; }
  Object.assign(window.Tunes, { root, panel, solo, openSolo, away: () => away, sentLists: () => away && pv.soloCmd('do', 'lists', JSON.parse(JSON.stringify(data.ytLists || []))) });
  pv.onMusicKey?.((k) => { if (on()) key(k); });
  const firstSkin = () => (typeof data !== 'undefined' && data ? applySkin() : setTimeout(firstSkin, 50)); firstSkin(); // (newer Electrons get here before what you saved was read)
})();
