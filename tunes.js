// The songs player: search, shelves, your lists, a queue, lyrics and the clip, all inside the app (no other program opens).
// It's one piece of the page that moves: the whole music page, or a panel that slides in from the right over any page.
(() => {
  const I = (d, fill) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' fill="currentColor" stroke="none"' : ''}>${d}</svg>`;
  const IC = {
    play: I('<path d="M8 5v14l11-7z"/>', 1), pause: I('<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>', 1), next: I('<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>', 1), prev: I('<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', 1),
    shuffle: I('<path d="M4 7h3.500c5 0 5 10 10 10H20M4 17h3.500c1.700 0 2.800-1.200 3.700-2.600M13.300 9.300C14.200 8 15.500 7 17.500 7H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>'),
    repeat: I('<path d="M5 12V9.500A2.500 2.500 0 0 1 7.500 7H19M16.500 4.500L19 7l-2.500 2.500M19 12v2.500a2.500 2.500 0 0 1-2.500 2.500H5M7.500 14.500L5 17l2.500 2.500"/>'),
    heart: I('<path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>'), dots: I('<circle cx="6" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="18" cy="12" r="1.600"/>', 1),
    vol: I('<path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.200a4 4 0 0 1 0 5.600M17.800 7a7 7 0 0 1 0 10"/>'), search: I('<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'),
    back: I('<path d="M5 12h14M13 6l6 6-6 6"/>'), clip: I('<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="M10.500 9.500v5l4-2.500z" fill="currentColor"/>'), full: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), moon: I('<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>'), note: I('<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'), big: I('<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M14 5v14"/>'),
  };
  const MOODS = [['خليجي', 'خليجي'], ['عربي', 'اغاني عربية'], ['شيلات', 'شيلات'], ['أجنبي', 'top hits'], ['راب', 'rap hits'], ['أنمي', 'anime songs'], ['ألعاب', 'video game soundtrack'], ['تركيز', 'focus music'], ['هادي', 'chill'], ['جيم', 'workout'], ['سواقة', 'driving songs'], ['قديم', 'طرب قديم'], ['جاز', 'jazz'], ['روك', 'rock classics'], ['كيبوب', 'kpop hits']];
  const on = () => typeof data !== 'undefined' && !!data && musicNow()?.id === 'sb';
  const D = () => (data.tunes ||= { liked: [], recent: [], vol: 70, more: true });
  const slim = (x) => ({ v: x.v || '', t: String(x.t || '').slice(0, 160), a: String(x.a || '').slice(0, 100), d: x.d || 0, th: x.th || '', ...(x.cv && !x.v ? { cv: x.cv } : {}) });
  const same = (a, b) => !!a && !!b && (a.v && b.v ? a.v === b.v : a.t === b.t && a.a === b.a);
  const ask = async (what, o = {}) => { const r = await pv.songs(what, { ...o, lang: data.settings.lang || 'ar' }).catch(() => null); return r?.ok ? r.r : null; };
  const time = (s) => (s ? fmtClock(s) : '');
  const num = (n) => cnt(n, 'أغنية');

  // ---------- The queue and what's playing ----------
  let Q = [], qi = -1, st = { on: false, pos: 0, dur: 0, at: 0, wait: false, ad: false, skip: false }, wv = null, ready = false, bad = 0, resumeAt = 0, seq = 0, heard = 0, heardAt = 0, sleep = null, idleT = 0;
  try { const s = JSON.parse(localStorage.getItem('sb-tunes') || 'null'); if (s?.q?.length) { Q = s.q; qi = Math.min(s.i || 0, Q.length - 1); resumeAt = s.pos || 0; st.pos = resumeAt; st.dur = Q[qi]?.d || 0; } } catch {}
  const cur = () => Q[qi] || null;
  const keepQ = () => { try { const from = Math.max(0, qi - 20), q = Q.slice(from, from + 200); localStorage.setItem('sb-tunes', JSON.stringify({ q, i: qi - from, pos: Math.floor(pos()) })); } catch {} };
  const pos = () => (st.on && !st.wait && !st.ad ? Math.min(st.dur || 1e9, st.pos + (Date.now() - st.at) / 1000) : st.pos);
  const js = (code) => { try { return wv?.executeJavaScript(`window.__sbMus && window.__sbMus.${code}`, true).catch(() => null); } catch { return null; } };
  const tellApp = () => { if (typeof pollSpotify === 'function') setTimeout(pollSpotify, 250); };

  function engine(first) { // the hidden page that makes the sound; it's only there once you play something
    if (wv && wv === musWv && wv.isConnected) return;
    ready = false;
    wv = musWv = document.createElement('webview');
    wv.setAttribute('partition', 'persist:preview'); wv.setAttribute('webpreferences', 'backgroundThrottling=no,autoplayPolicy=no-user-gesture-required');
    wv.setAttribute('preload', new URL('tuneview.js', location.href).href); wv.src = (window.SB_TUNES_PAGE || 'https://music.youtube.com/watch?v=') + first;
    const me = wv;
    wv.addEventListener('dom-ready', () => { if (wv !== me) return; ready = true; musTell(); js(`vol(${D().vol / 100})`); send(); if (clip) js('clip(true)'); });
    wv.addEventListener('ipc-message', (e) => { if (wv === me && e.channel === 'tune') heardFrom(e.args[0] || {}); });
    wv.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3 && wv === me) { stopEngine(); st.on = st.wait = false; paint(); toast('ما قدرت أشغّل، تأكد من النت'); } });
    musHost.appendChild(wv);
  }
  const stopEngine = () => { if (wv) { wv.remove(); if (musWv === wv) musWv = null; wv = null; ready = false; musTell(); } };
  function send() { const c = cur(); if (!ready || !c?.v) return; const at = resumeAt; resumeAt = 0; js(`load(${JSON.stringify({ v: c.v, t: c.t, a: c.a, al: c.al || '', d: c.d || 0, th: art(c, 500), at })})`); }
  const count = () => { const c = cur(); if (heardAt) { heard += (Date.now() - heardAt) / 1000; heardAt = 0; } if (c?.v && heard >= 20) ytStat({ v: c.v, t: c.t, a: c.a, sec: heard }); heard = 0; };

  async function start(at = 0) { // plays Q[qi]
    const c = cur(), me = ++seq; if (!c) return;
    count(); window.Music?.pauseForApp?.(); clearTimeout(idleT);
    st = { on: true, wait: true, pos: at, dur: c.d || 0, at: Date.now(), ad: false, skip: false }; resumeAt = at; lyr = null; paint(true);
    if (!c.v) { const m = await ask('match', { t: { t: c.t, a: c.a, d: c.d } }); if (me !== seq) return; if (!m) { return failed('ما لقيت'); } Object.assign(c, { v: m.v, th: m.th || c.th, d: c.d || m.d }); paint(true); }
    D().recent = [slim(c), ...(D().recent || []).filter((x) => !same(x, c))].slice(0, 60); save(); keepQ();
    if (wv && wv.isConnected && wv === musWv) send(); else engine(c.v);
    tellApp(); if (nowTab === 'lyr') loadLyrics();
    if (D().more !== false && !rep() && Q.length - qi <= 2) fill();
  }
  function failed(why) {
    const c = cur(); bad++;
    if (bad >= 4) { bad = 0; st.on = st.wait = false; js("key('pause')"); paint(); return toast('كم أغنية ورا بعض ما اشتغلت. تأكد من النت وجرّب مرة ثانية', 5000); }
    toast(`${why} "${c?.t || ''}"، أروح للي بعدها`); next(true, true);
  }
  function heardFrom(m) {
    const c = cur(); if (m.e === 'key') return key(m.k); if (m.e === 'vol') { if (D().vol !== m.vol) { D().vol = m.vol; save(); } return paintVol(); }
    if (!c || m.v !== c.v) return;
    if (m.e === 'st') {
      const was = st.on; Object.assign(st, { on: m.on, wait: m.wait, pos: m.pos, dur: m.dur || st.dur || c.d || 0, at: Date.now(), ad: m.ad, skip: m.skip });
      if (m.on && !m.wait && !m.ad && m.pos > 1) bad = 0;
      if (m.dur > 1 && !m.ad && Math.abs((c.d || 0) - m.dur) > 1) c.d = Math.round(m.dur);
      if (m.on && !m.wait && !m.ad) heardAt ||= Date.now(); else if (heardAt) { heard += (Date.now() - heardAt) / 1000; heardAt = 0; }
      if (was !== m.on) { tellApp(); keepQ(); rest(); }
      return paint();
    }
    if (m.e === 'end') { if (sleep === 'song') { sleep = null; st.on = false; st.wait = false; st.pos = 0; resumeAt = 0; count(); paint(); tellApp(); rest(); return toast('خلصت الأغنية ووقفت'); } return next(true); }
    if (m.e === 'bad') return failed('ما اشتغلت');
    if (m.e === 'noplayer') { stopEngine(); return failed('ما قدرت أفتح'); }
  }
  // stopped for a while: the hidden page goes, with its memory; pressing play brings it back at the same second
  const rest = () => { clearTimeout(idleT); if (!st.on) idleT = setTimeout(() => { if (!st.on && wv && !clip) { resumeAt = st.pos; stopEngine(); } }, 10 * 60e3); };
  const rep = () => D().rep || ''; // '' | 'all' | 'one'
  async function fill() { // the queue is about to end: songs like the last one
    const c = Q[Q.length - 1]; if (!c?.v || fill.busy) return; fill.busy = true; const q = Q;
    const l = (await ask('radio', { v: c.v })) || []; fill.busy = false; if (q !== Q) return;
    const add = l.filter((x) => !Q.some((y) => same(x, y))).slice(0, 25).map((x) => ({ ...slim(x), auto: true })); if (add.length) { Q.push(...add); keepQ(); drawQueue(); }
  }
  async function next(auto, skipBad) {
    if (!Q.length) return;
    if (auto && !skipBad && rep() === 'one') return start();
    if (qi + 1 >= Q.length && D().more !== false && rep() !== 'all') await fill();
    if (qi + 1 < Q.length) qi++; else if (rep() === 'all') qi = 0; else { st.on = st.wait = false; js("key('pause')"); count(); paint(); tellApp(); return; }
    start();
  }
  function prev() { if (pos() > 4 || qi <= 0) return seek(0); qi--; start(); }
  function seek(t) { t = Math.max(0, t); st.pos = t; st.at = Date.now(); if (wv && ready) js(`seek(${t})`); else resumeAt = t; paint(); }
  function toggle(want) {
    if (!cur()) return openPanel();
    const go = want ?? !st.on;
    if (go && (!wv || !wv.isConnected || wv !== musWv)) return start(resumeAt || st.pos || 0);
    st.pos = pos(); st.at = Date.now(); st.on = go; js(`key('${go ? 'play' : 'pause'}')`); if (go) window.Music?.pauseForApp?.(); paint(); tellApp(); keepQ(); rest();
  }
  function key(k) { if (k === 'next') next(); else if (k === 'prev') prev(); else toggle(k === 'play' ? true : k === 'pause' ? false : undefined); }
  const mix = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  function play(list, i = 0, o = {}) { // a list from song i on (shuffled when shuffle is on), or one song and then songs like it
    list = (list || []).filter((x) => x.t); if (!list.length) return;
    const first = list[i] || list[0]; let q = list.map(slim), at = Math.max(0, list.indexOf(first));
    if (o.shuffle || (D().shuffle && list.length > 1)) { const f = q[at]; q = o.shuffle && !o.keep ? mix(q) : [f, ...mix(q.filter((x) => x !== f))]; at = 0; }
    Q = q; qi = at; bad = 0; start(); drawQueue();
  }
  const playOne = (x) => { play([x]); };
  const addNext = (x) => { if (!cur()) return playOne(x); Q.splice(qi + 1, 0, slim(x)); keepQ(); drawQueue(); toast(`"${x.t}" بعد هذي`); };
  const addLast = (x) => { if (!cur()) return playOne(x); let i = Q.findIndex((y, n) => n > qi && y.auto); if (i < 0) i = Q.length; Q.splice(i, 0, slim(x)); keepQ(); drawQueue(); toast(`انضافت "${x.t}" للطابور`); };
  const setSleep = (m) => { clearTimeout(setSleep.t); sleep = m; if (typeof m === 'number') setSleep.t = setTimeout(() => { sleep = null; if (st.on) toggle(false); paint(); }, m * 60e3); paint(); toast(!m ? 'ألغيت المؤقت' : m === 'song' ? 'أوقف بعد هالأغنية' : `أوقف بعد ${cnt(m, 'دقيقة')}`); };

  // ---------- Your things ----------
  const isLiked = (x) => !!x && (D().liked || []).some((y) => same(x, y));
  function like(x) { const l = (D().liked ||= []); const i = l.findIndex((y) => same(x, y)); if (i >= 0) l.splice(i, 1); else l.unshift(slim(x)); save(); paint(true); if (view_.k === 'liked' || view_.k === 'lib') draw(); else root.querySelectorAll('.tn-row').forEach((r) => { const s = songAt(r); if (s) r.querySelector('[data-act="like"]')?.classList.toggle('on', isLiked(s)); }); }
  const lists = () => (data.ytLists ||= []); // the same lists the phone page plays
  const trim = (x) => ({ ...ytTrim({ ...x, th: x.th || x.cv }), ...(x.d ? { d: x.d } : {}) });
  function addTo(i, songs) { const L = lists()[i]; if (!L) return; const fresh = songs.filter((x) => !L.tracks.some((y) => same(x, y))); L.tracks.push(...fresh.map(trim)); L.cover ||= L.tracks[0]?.th || ''; save(); pushRemote(); toast(fresh.length ? `انضافت لـ "${L.name}"` : `موجودة في "${L.name}" من قبل`); if (view_.k === 'mine' || view_.k === 'lib') draw(); }
  function ask1(title, hint, val, ok) { // a small window with one box
    const d = document.createElement('dialog'); d.className = 'tn-ask'; d.innerHTML = `<h2>${esc(title)}</h2>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}<input dir="auto" value="${esc(val || '')}"><div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>تم</button></div>`;
    document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal(); const inp = d.querySelector('input'); inp.select();
    const go = () => { const v = inp.value.trim(); if (!v) return; d.close(); ok(v); }; d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-ok]').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  }
  const newList = (songs = []) => ask1('قائمة جديدة', '', '', (name) => { lists().push({ name: name.slice(0, 60), tracks: songs.map(trim), cover: songs[0]?.th || '' }); save(); pushRemote(); toast(`سويت قائمة "${name}"`); if (view_.k === 'lib') draw(); });
  const pickList = (e, songs) => setTimeout(() => showCtx(e, [{ label: '＋ قائمة جديدة', run: () => newList(songs) }, ...(lists().length ? ['-'] : []), ...lists().map((L, i) => ({ label: L.name, run: () => addTo(i, songs) }))]), 0);
  const importLink = () => ask1('ضيف قائمة برابط', 'رابط قائمة أو ألبوم من سبوتيفاي أو يوتيوب. لازم تكون القائمة عامة (Public).', '', openLink);
  function openLink(link) {
    const sp = /(?:open\.spotify\.com\/(?:[\w-]+\/)?|spotify:)(playlist|album|track|artist)[/:](\w+)/.exec(link), yl = /[?&]list=([\w-]+)/.exec(link), yv = /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(link);
    if (/collection/.test(link)) return noLiked();
    if (sp) return go({ k: 'sp', id: `spotify:${sp[1]}:${sp[2]}` }), true;
    if (yl && !/^(RD|LL|WL)/.test(yl[1])) return go({ k: 'list', id: 'VL' + yl[1] }), true;
    if (yv) { ask('video', { v: yv[1] }).then((x) => (x ? playOne(x) : toast('ما قدرت أفتح الرابط'))); return true; }
    toast('ما عرفت الرابط. حط رابط من سبوتيفاي أو يوتيوب'); return false;
  }
  const noLiked = () => toast('الأغاني اللي عجبتك في سبوتيفاي خاصة بحسابك وما تنقرأ. انسخها هناك لقائمة عامة وحط رابطها هنا', 8000);
  async function saveList(v) { // an album or a list, kept with yours. Spotify's songs are looked up first, so the phone can play them too
    const L = { name: String(v.t || 'قائمة').slice(0, 60), tracks: [], cover: v.th || v.tracks[0]?.th || '' }, all = v.tracks.map((x) => ({ ...x })), todo = all.filter((x) => !x.v);
    if (todo.length) {
      toast(`أجهّز ${num(todo.length)}، تقدر تكمل اللي تسويه`, 4000);
      await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const x = todo.shift(), m = await ask('match', { t: { t: x.t, a: x.a, d: x.d } }); if (m) Object.assign(x, { v: m.v, th: m.th }); } }));
    }
    L.tracks = all.filter((x) => x.v).map(trim); if (!L.tracks.length) return toast('ما قدرت أحفظها، تأكد من النت');
    lists().push(L); save(); pushRemote(); const miss = all.length - L.tracks.length; toast(`انحفظت "${L.name}" في مكتبتك${miss ? ` (${num(miss)} ما لقيتها)` : ''}`, 4000); if (view_.k === 'lib') draw();
  }

  // ---------- The page ----------
  const root = document.createElement('div'); root.className = 'tn'; root.dir = 'rtl';
  root.innerHTML = `<section class="tn-main"><header class="tn-top"><button class="tn-ib" data-act="back" title="رجوع" hidden>${IC.back}</button>
      <label class="tn-q">${IC.search}<input type="search" autocomplete="off" spellcheck="false" dir="auto" placeholder="دوّر على أغنية أو فنان، أو حط رابط"></label>
      <div class="seg tn-seg"><button data-act="home">اكتشف</button><button data-act="lib">مكتبتي</button></div>
      <button class="tn-ib" data-act="menu" title="خيارات">${IC.dots}</button><button class="tn-ib tn-pb" data-act="page" title="افتحها كصفحة">${IC.big}</button><button class="tn-ib tn-pb" data-act="close" title="إغلاق">${IC.x}</button></header>
    <div class="tn-sug" hidden></div><div class="tn-body"></div></section>
    <aside class="tn-now"><div class="tn-art" data-act="grow"><img alt="" hidden><i>${IC.note}</i></div>
      <div class="tn-tx"><b dir="auto"></b><small dir="auto"></small></div><button class="tn-ib tn-like" data-act="likenow" title="عجبتني">${IC.heart}</button>
      <div class="tn-bar"><input type="range" min="0" max="100" step="0.5" value="0" aria-label="مكان الأغنية"><div><span></span><em></em><span></span></div></div>
      <div class="tn-ctl" dir="ltr"><button class="tn-ib" data-act="shuffle" title="عشوائي">${IC.shuffle}</button><button class="tn-ib" data-act="prev" title="السابقة">${IC.prev}</button><button class="tn-pp" data-act="pp" title="تشغيل / إيقاف">${IC.play}</button><button class="tn-ib" data-act="next" title="التالية">${IC.next}</button><button class="tn-ib" data-act="repeat" title="تكرار">${IC.repeat}<sup>1</sup></button></div>
      <div class="tn-ex" dir="ltr"><span class="tn-vol">${IC.vol}<input type="range" min="0" max="100" aria-label="الصوت"></span><button class="tn-ib" data-act="sleep" title="مؤقت النوم">${IC.moon}</button><button class="tn-ib" data-act="clip" title="شوف الكليب">${IC.clip}</button><button class="tn-ib" data-act="full" title="الكليب بملء الشاشة" hidden>${IC.full}</button></div>
      <div class="seg tn-tabs"><button data-act="tabq">الطابور</button><button data-act="tabl">الكلمات</button></div><div class="tn-low"></div></aside>`;
  const $$ = (s) => root.querySelector(s), body = $$('.tn-body'), low = $$('.tn-low'), box = $$('.tn-q input'), sug = $$('.tn-sug');
  let view_ = { k: 'home' }, trail = [], clip = false, fs = false, nowTab = 'q', lyr = null, reg = [], drawn = 0;
  const art = (x, px = 226) => { const u = x?.th || x?.cv || ''; return u.replace(/=w\d+-h\d+/, `=w${px}-h${px}`).replace(/=s\d+$/, `=s${px}`); };
  const img = (u) => (u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '');
  const put = (l) => reg.push(l) - 1; // the songs on screen, by list
  const songAt = (el) => { const r = el.closest('[data-l]'); return r ? r.dataset.l === 'q' ? Q[Number(r.dataset.i)] : reg[Number(r.dataset.l)]?.[Number(r.dataset.i)] : null; };
  const row = (x, l, i, n) => `<div class="tn-row ${same(x, cur()) && (l !== 'q' || i === qi) ? 'on' : ''}" role="button" tabindex="0" data-l="${l}" data-i="${i}"${l === 'q' ? ' draggable="true"' : ''}><span class="tn-th">${img(art(x, 120))}<i>${n ? `<u>${n}</u>` : ''}${IC.play}</i></span><span class="tn-tt"><b dir="auto">${esc(x.t)}</b><small dir="auto">${esc(x.a)}</small></span><button class="tn-ib ${isLiked(x) ? 'on' : ''}" data-act="like" title="عجبتني">${IC.heart}</button><small class="tn-d">${time(x.d)}</small><button class="tn-ib" data-act="more" title="خيارات">${IC.dots}</button></div>`;
  const rows = (l, o = {}) => { const id = put(l); return `<div class="tn-rows ${o.two ? 'two' : ''}">${l.map((x, i) => row(x, id, i, o.n ? i + 1 : 0)).join('')}</div>`; };
  const card = (x) => `<button class="tn-card ${x.k === 'artist' ? 'round' : ''}" data-go='${esc(JSON.stringify({ k: x.k, id: x.id, n: x.n }))}'><span class="tn-th">${img(art(x, 360)) || `<i>${x.k === 'liked' ? IC.heart : IC.note}</i>`}</span><b dir="auto">${esc(x.t)}</b><small dir="auto">${esc(x.s || '')}</small></button>`;
  const shelf = (t, l) => { const songs = l.filter((x) => x.k === 'song'); return `<h3>${esc(t)}</h3>${songs.length > l.length / 2 ? rows(songs.slice(0, 12), { two: true }) : `<div class="tn-shelf">${l.filter((x) => x.k !== 'song').map(card).join('')}</div>`}`; };
  const msg = (t, s = '', b = '') => `<div class="tn-msg"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}${b}</div>`;
  const wait = () => `<div class="tn-wait">${'<i></i>'.repeat(8)}</div>`;
  const offline = () => msg('ما قدرت أجيبها', 'تأكد من النت وجرّب مرة ثانية', '<button class="btn primary" data-act="again">جرّب مرة ثانية</button>');

  function go(v, back) { if (!back && JSON.stringify(v) !== JSON.stringify({ ...view_, top: undefined })) { trail.push({ ...view_, top: body.scrollTop }); if (trail.length > 30) trail.shift(); } view_ = v; if (v.k !== 'q') box.value = ''; sug.hidden = true; draw(); }
  async function draw() {
    const v = view_, me = ++drawn, show = (h) => { if (me !== drawn) return false; reg = reg.slice(-60); body.innerHTML = h(); body.scrollTop = v.top || 0; return true; };
    $$('[data-act="back"]').hidden = !trail.length; $$('[data-act="home"]').classList.toggle('on', v.k === 'home'); $$('[data-act="lib"]').classList.toggle('on', ['lib', 'mine', 'liked', 'recent'].includes(v.k));
    reg = [];
    if (v.k === 'home') {
      const rec = (D().recent || []).slice(0, 8), chips = `<div class="tn-chips">${MOODS.map(([n]) => `<button class="chip" data-mood="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
      const mine = () => chips + (rec.length ? `<h3>آخر ما سمعت</h3>${rows(rec, { two: true })}` : '');
      show(() => mine() + wait()); const l = await ask('home'); return show(() => mine() + (l ? l.map((s) => shelf(s.t, s.items)).join('') : offline()));
    }
    if (v.k === 'mood') { show(wait); const l = await ask('lists', { q: MOODS.find(([n]) => n === v.id)?.[1] || v.id }); return show(() => `<h2>${esc(v.id)}</h2>` + (l ? `<div class="tn-grid">${l.map(card).join('')}</div>` : offline())); }
    if (v.k === 'q') {
      show(wait); const r = await ask('search', { q: v.id }); if (me !== drawn) return; if (!r) return show(offline);
      if (![r.songs, r.artists, r.albums, r.lists].some((x) => x.length)) return show(() => msg('ما لقيت شي بهالاسم', 'جرّب تكتبه بطريقة ثانية'));
      return show(() => (r.songs.length ? `<h3>أغاني</h3>${rows(r.songs.slice(0, v.all ? 40 : 8))}${r.songs.length > 8 && !v.all ? '<button class="btn ghost sm" data-act="allsongs">باقي الأغاني</button>' : ''}` : '') + [['فنانين', r.artists], ['ألبومات', r.albums], ['قوائم', r.lists]].filter(([, l]) => l.length).map(([t, l]) => `<h3>${t}</h3><div class="tn-shelf">${l.map(card).join('')}</div>`).join(''));
    }
    if (v.k === 'lib') {
      const L = [{ k: 'liked', t: 'اللي عجبتني', s: num((D().liked || []).length), th: '' }, ...lists().map((x, n) => ({ k: 'mine', n, t: x.name, s: num(x.tracks.length), th: x.cover || x.tracks[0]?.th })), ...(data.spLists || []).filter((x) => /^spotify:(playlist|album)/.test(x.uri || '')).map((x) => ({ k: 'sp', id: x.uri, t: x.name, s: 'من سبوتيفاي' }))];
      const rec = (D().recent || []).slice(0, 20);
      return show(() => `<div class="tn-acts"><button class="btn primary" data-act="newlist">＋ قائمة جديدة</button><button class="btn ghost" data-act="import">ضيف قائمة برابط (سبوتيفاي أو يوتيوب)</button></div><div class="tn-grid">${L.map(card).join('')}</div>${rec.length ? `<h3>آخر ما سمعت</h3>${rows(rec)}` : ''}`);
    }
    // one list: yours, an album, a playlist, an artist
    let o;
    if (v.k === 'liked') o = { t: 'اللي عجبتني', s: '', tracks: D().liked || [], mine: 1 };
    else if (v.k === 'mine') { const L = lists()[v.n]; if (!L) return go({ k: 'lib' }, true); o = { t: L.name, s: 'قائمتك', th: L.cover || L.tracks[0]?.th, tracks: L.tracks, mine: 1, edit: 1 }; }
    else { show(wait); o = v.k === 'sp' ? await ask('spotify', { link: v.id }) : await ask('open', { id: v.id }); if (me !== drawn) return; if (!o) return show(offline); if (o.error) return show(() => msg('ما قدرت أقرأ هالقائمة', 'تأكد إنها عامة (Public) في سبوتيفاي')); }
    open_ = o;
    show(() => `<div class="tn-head"><span class="tn-th ${v.k === 'artist' ? 'round' : ''}">${img(art(o, 500)) || `<i>${v.k === 'liked' ? IC.heart : IC.note}</i>`}</span><div><h2 dir="auto">${esc(o.t)}</h2><small dir="auto">${esc(o.s || '')}${o.tracks.length ? `${o.s ? ' • ' : ''}${num(o.tracks.length)}` : ''}</small>${o.full === false ? '<small>سبوتيفاي يعطي أول ١٠٠ أغنية بس</small>' : ''}
      <div class="tn-acts">${o.tracks.length ? `<button class="btn primary" data-act="playall">تشغيل</button><button class="btn ghost" data-act="mixall">عشوائي</button>` : ''}${!o.mine && o.tracks.length ? '<button class="btn ghost" data-act="savelist">احفظها في مكتبتي</button>' : ''}${o.edit ? '<button class="btn ghost" data-act="rename">غيّر الاسم</button><button class="btn ghost" data-act="cover">غيّر الغلاف</button><button class="btn danger" data-act="dellist">حذف</button>' : ''}</div></div></div>
      ${o.tracks.length ? rows(o.tracks, { n: v.k !== 'artist' }) : o.mine ? msg('فاضية', 'اضغط القلب أو ⋯ على أي أغنية وتنضاف هنا') : ''}${(o.shelves || []).filter((s) => s.t).map((s) => shelf(s.t, s.items)).join('')}`);
  }
  let open_ = null;

  // ---------- What's playing (side of the page) ----------
  let painted = '';
  function paint(full) {
    const c = cur(), k = `${c?.v}|${c?.t}`;
    root.classList.toggle('tn-none', !c); root.classList.toggle('playing', !!(c && st.on)); root.classList.toggle('loading', !!(c && st.on && st.wait && !st.ad)); root.classList.toggle('clip', clip);
    $$('.tn-pp').innerHTML = st.on ? IC.pause : IC.play;
    if (full || k !== painted) {
      painted = k; const im = $$('.tn-art img'), u = art(c, 544); im.hidden = !u; if (u && im.getAttribute('src') !== u) im.src = u;
      $$('.tn-tx b').textContent = c ? c.t : 'ما فيه شي شغّال'; $$('.tn-tx small').textContent = c ? c.a : 'اختر أغنية من هنا'; $$('.tn-like').classList.toggle('on', isLiked(c));
      root.querySelectorAll('.tn-row').forEach((r) => r.classList.toggle('on', r.dataset.l === 'q' ? Number(r.dataset.i) === qi : same(songAt(r), c)));
      if (nowTab === 'q') drawQueue();
    }
    const T = D(); $$('[data-act="shuffle"]').classList.toggle('on', !!T.shuffle); const R = $$('[data-act="repeat"]'); R.classList.toggle('on', !!T.rep); R.classList.toggle('one', T.rep === 'one'); $$('[data-act="sleep"]').classList.toggle('on', !!sleep); $$('[data-act="clip"]').classList.toggle('on', clip); $$('[data-act="full"]').hidden = !clip;
    paintTime(); paintPill();
  }
  let drag = false;
  function paintTime() {
    const r = $$('.tn-bar input'), d = st.dur || cur()?.d || 0, p = drag ? Number(r.value) : pos(); r.max = Math.max(1, d); if (!drag) r.value = p; r.style.setProperty('--p', (d ? p / d * 100 : 0) + '%');
    const [a, b] = root.querySelectorAll('.tn-bar span'); a.textContent = fmtClock(p); b.textContent = fmtClock(d);
    const em = $$('.tn-bar em'), t = st.ad && st.on ? 'إعلان من يوتيوب، ثواني وتبدأ' : ''; const key = t + st.skip; if (em.dataset.k !== key) { em.dataset.k = key; em.innerHTML = t ? esc(t) + (st.skip ? ' <button class="btn ghost sm" data-act="skipad">تخطي</button>' : '') : ''; }
    if (nowTab === 'lyr') lyricNow(p);
  }
  const paintVol = () => { const v = $$('.tn-vol input'); v.value = D().vol ?? 70; v.style.setProperty('--p', v.value + '%'); };
  function drawQueue() {
    if (nowTab !== 'q') return; const top = low.scrollTop, from = Math.max(0, qi), l = Q.slice(from, from + 60);
    const autoAt = l.findIndex((x, n) => n > 0 && x.auto);
    low.innerHTML = l.length > 1 ? l.slice(1).map((x, n) => (n + 1 === autoAt ? '<h4>شبيهات باللي تسمعه</h4>' : '') + row(x, 'q', from + 1 + n)).join('') : `<p class="tn-hint">${cur() ? 'ما بعدها شي. اضغط ⋯ على أي أغنية واختر "ضيفها للطابور"' : 'الأغاني اللي بعدها تطلع هنا'}</p>`;
    low.scrollTop = top;
  }
  async function loadLyrics() {
    const c = cur(); if (!c) { low.innerHTML = '<p class="tn-hint">شغّل أغنية وتطلع كلماتها هنا</p>'; return; }
    low.innerHTML = '<p class="tn-hint">أدوّر على الكلمات…</p>'; if (!c.v) return;
    const r = await ask('lyrics', { t: { v: c.v, t: c.t, a: c.a, d: c.d } }); if (cur() !== c || nowTab !== 'lyr') return;
    lyr = r?.lines?.length ? { l: r.lines, i: -1 } : null;
    low.innerHTML = lyr ? `<div class="tn-lyr">${lyr.l.map((x, i) => `<button dir="auto" data-at="${x.at}" data-n="${i}">${esc(x.x) || '♪'}</button>`).join('')}</div>` : r?.text ? `<div class="tn-lyr plain" dir="auto">${esc(r.text)}</div>` : '<p class="tn-hint">ما لقيت كلمات لهالأغنية</p>'; low.scrollTop = 0;
  }
  function lyricNow(p) { if (!lyr) return; let i = -1; while (i + 1 < lyr.l.length && lyr.l[i + 1].at <= p + .25) i++; if (i === lyr.i) return; lyr.i = i; low.querySelectorAll('.tn-lyr .on').forEach((x) => x.classList.remove('on')); const el = low.querySelector(`[data-n="${i}"]`); if (el) { el.classList.add('on'); if (!low.matches(':hover')) low.scrollTo({ top: el.offsetTop - low.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' }); } }
  setInterval(() => { if (root.isConnected && st.on && !document.hidden) paintTime(); }, 300);
  setInterval(() => { if (st.on) keepQ(); }, 15000); window.addEventListener('pagehide', () => { if (cur()) keepQ(); });

  // ---------- Pressing things ----------
  const songMenu = (e, x, l) => {
    const m = view_.k === 'mine' && l !== 'q' ? lists()[view_.n] : null;
    showCtx(e, [{ label: 'تشغيل', run: () => playOne(x) }, { label: 'شغّلها بعد هذي', run: () => addNext(x) }, { label: 'ضيفها للطابور', run: () => addLast(x) }, { label: 'ضيفها لقائمة…', run: () => pickList(e, [x]) }, { label: isLiked(x) ? 'شيلها من اللي عجبتني' : 'عجبتني', run: () => like(x) },
      ...(x.aid ? [{ label: 'صفحة الفنان', run: () => go({ k: 'artist', id: x.aid }) }] : x.a ? [{ label: 'أغاني نفس الفنان', run: () => { box.value = x.a; go({ k: 'q', id: x.a }); box.value = x.a; } }] : []),
      ...(x.v ? [{ label: 'نسخ الرابط', run: () => { pv.copyText?.('https://music.youtube.com/watch?v=' + x.v); toast('انتسخ الرابط'); } }] : []),
      ...(m ? ['-', { label: 'شيلها من القائمة', danger: true, run: () => { m.tracks.splice(m.tracks.indexOf(x), 1); save(); pushRemote(); draw(); } }] : l === 'q' ? ['-', { label: 'شيلها من الطابور', danger: true, run: () => { const i = Q.indexOf(x); if (i > qi) { Q.splice(i, 1); keepQ(); drawQueue(); } } }] : [])]);
  };
  const cardMenu = (e, v) => showCtx(e, [{ label: 'تشغيل', run: () => playCard(v) }, { label: 'فتح', run: () => go(v) }, ...(v.k === 'mine' ? [{ label: 'تغيير الغلاف…', run: () => listCover(v.n) }] : [])]);
  const listCover = (n) => { const L = lists()[n]; if (L) window.Covers?.open({ title: L.name, now: L.cover, pick: (f) => { L.cover = f; save(); draw(); } }); };
  async function playCard(v) { const o = v.k === 'liked' ? { tracks: D().liked } : v.k === 'mine' ? lists()[v.n] : v.k === 'sp' ? await ask('spotify', { link: v.id }) : await ask('open', { id: v.id }); if (o?.tracks?.length) play(o.tracks); else toast('ما فيها أغاني أقدر أشغّلها'); }
  const ACT = {
    back: () => { const v = trail.pop(); if (v) { go(v, true); if (v.k === 'q') box.value = v.id; } }, home: () => go({ k: 'home' }), lib: () => go({ k: 'lib' }), again: () => draw(), close: () => closePanel(), page: () => { closePanel(true); goPage('music'); },
    allsongs: () => go({ ...view_, all: 1, top: 0 }, true), newlist: () => newList(), import: importLink, playall: () => play(open_.tracks), mixall: () => play(open_.tracks, 0, { shuffle: true }), savelist: () => saveList(open_),
    rename: () => { const L = lists()[view_.n]; ask1('غيّر الاسم', '', L.name, (n) => { L.name = n.slice(0, 60); save(); pushRemote(); draw(); }); }, cover: () => listCover(view_.n),
    dellist: () => { const n = view_.n, L = lists()[n]; lists().splice(n, 1); save(); pushRemote(); trail = trail.filter((x) => x.k !== 'mine'); go({ k: 'lib' }, true); toast(`انحذفت "${L.name}"`, 6000, { label: 'تراجع', run: () => { lists().splice(n, 0, L); save(); pushRemote(); if (view_.k === 'lib') draw(); } }); },
    pp: () => toggle(), next: () => next(), prev, likenow: () => cur() && like(cur()), skipad: () => js('skip()'),
    shuffle: () => { D().shuffle = !D().shuffle; if (D().shuffle) Q = [...Q.slice(0, qi + 1), ...mix(Q.slice(qi + 1))]; save(); keepQ(); paint(); drawQueue(); }, repeat: () => { D().rep = { '': 'all', all: 'one', one: '' }[rep()]; save(); paint(); },
    tabq: () => tab('q'), tabl: () => tab('lyr'), clip: () => setClip(!clip), full: () => setFs(true), grow: () => { if (root.parentElement === panel && !clip) root.classList.toggle('grown'); },
    sleep: (e) => showCtx(e, [15, 30, 60, 90].map((m) => ({ label: `بعد ${cnt(m, 'دقيقة')}`, run: () => setSleep(m) })).concat({ label: 'بعد هالأغنية', run: () => setSleep('song') }, sleep ? [{ label: 'إلغاء المؤقت', run: () => setSleep(null) }] : [])),
    menu: (e) => showCtx(e, [{ label: 'ضيف قائمة برابط…', run: importLink }, { label: D().more === false ? 'كمّل بأغاني شبيهة لما يخلص الطابور' : 'لا تكمل بأغاني شبيهة لما يخلص الطابور', run: () => { D().more = D().more === false; save(); toast('تم'); } }, '-', { label: 'غيّر برنامج السمع', run: () => { closePanel(true); musWant = 'pick'; goPage('music'); musWant = 'pick'; renderPage(); } }]),
  };
  const tab = (t) => { nowTab = t; $$('[data-act="tabq"]').classList.toggle('on', t === 'q'); $$('[data-act="tabl"]').classList.toggle('on', t === 'lyr'); lyr = null; if (t === 'q') drawQueue(); else loadLyrics(); };
  root.addEventListener('click', (e) => {
    const lyl = e.target.closest('[data-at]'); if (lyl) return seek(Number(lyl.dataset.at));
    const b = e.target.closest('[data-act]'), r = e.target.closest('.tn-row');
    if (r && (!b || !r.contains(b))) { const l = r.dataset.l, i = Number(r.dataset.i); if (l === 'q') { qi = i; start(); return; } const x = reg[l]?.[i]; if (!x) return; if (same(x, cur())) return toggle(); return view_.k === 'q' ? playOne(x) : play(reg[l], i); }
    if (r && b) { e.stopPropagation(); const x = songAt(r); return b.dataset.act === 'like' ? like(x) : songMenu(e, x, r.dataset.l); }
    if (b) { e.stopPropagation(); return ACT[b.dataset.act]?.(e); }
    const c = e.target.closest('[data-go]'); if (c) return go(JSON.parse(c.dataset.go));
    const m = e.target.closest('[data-mood]'); if (m) return go({ k: 'mood', id: m.dataset.mood });
    const s = e.target.closest('[data-sug]'); if (s) { box.value = s.dataset.sug; search(); }
  });
  root.addEventListener('contextmenu', (e) => { const r = e.target.closest('.tn-row'); if (r) return songMenu(e, songAt(r), r.dataset.l); const c = e.target.closest('[data-go]'); if (c) return cardMenu(e, JSON.parse(c.dataset.go)); if (e.target.closest('.tn-now') && cur()) songMenu(e, cur(), ''); });
  root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('tn-row')) { e.preventDefault(); e.target.click(); } });
  // the queue: drag a song to another place
  low.addEventListener('dragstart', (e) => { const r = e.target.closest?.('.tn-row'); if (r) { e.dataTransfer.setData('text/sb-tune', r.dataset.i); e.dataTransfer.effectAllowed = 'move'; } });
  low.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('text/sb-tune')) { e.preventDefault(); e.stopPropagation(); } });
  low.addEventListener('drop', (e) => { const f = e.dataTransfer.getData('text/sb-tune'), r = e.target.closest?.('.tn-row'); if (!f || !r) return; e.preventDefault(); e.stopPropagation(); const [x] = Q.splice(Number(f), 1); delete x.auto; Q.splice(Number(r.dataset.i), 0, x); keepQ(); drawQueue(); });
  const seekIn = $$('.tn-bar input'); seekIn.addEventListener('pointerdown', () => { drag = true; }); seekIn.addEventListener('input', paintTime); seekIn.addEventListener('change', () => { drag = false; seek(Number(seekIn.value)); }); window.addEventListener('pointerup', () => setTimeout(() => { drag = false; }, 60));
  const volIn = $$('.tn-vol input'); volIn.oninput = () => { D().vol = Number(volIn.value); volIn.style.setProperty('--p', volIn.value + '%'); js(`vol(${D().vol / 100})`); }; volIn.onchange = () => save();
  $$('.tn-vol').addEventListener('wheel', (e) => { e.preventDefault(); volIn.value = Number(volIn.value) + (e.deltaY < 0 ? 5 : -5); volIn.oninput(); save(); }, { passive: false });
  // searching: suggestions while you type, a link goes straight to what it points at
  let sugT = 0; const search = () => { const q = box.value.trim(); clearTimeout(sugT); sug.hidden = true; sugN++; if (!q) return; if (/^(https?:|spotify:)/i.test(q)) { if (openLink(q)) box.value = ''; return; } go({ k: 'q', id: q }); box.value = q; };
  let sugN = 0;
  box.addEventListener('input', () => { clearTimeout(sugT); const q = box.value.trim(), me = ++sugN; if (q.length < 2 || /^(https?:|spotify:)/i.test(q)) { sug.hidden = true; return; } sugT = setTimeout(async () => { const l = await ask('suggest', { q }); if (me !== sugN || document.activeElement !== box) return; sug.hidden = !l?.length; sug.innerHTML = (l || []).map((x) => `<button data-sug="${esc(x)}" dir="auto">${IC.search}<span>${esc(x)}</span></button>`).join(''); }, 180); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } else if (e.key === 'ArrowDown' && !sug.hidden) { e.preventDefault(); e.stopPropagation(); sug.querySelector('button')?.focus(); } else if (e.key === 'Escape' && !sug.hidden) { e.stopPropagation(); sug.hidden = true; } });
  document.addEventListener('pointerdown', (e) => { if (!sug.hidden && !e.target.closest?.('.tn-sug, .tn-q')) sug.hidden = true; });

  // ---------- The clip ----------
  function setClip(v) { if (v && !cur()) return; clip = v; if (!v) setFs(false); if (v && !wv) toggle(true); js(`clip(${v})`); if (v && root.parentElement === panel) root.classList.add('grown'); paint(); musPlace(); }
  function setFs(v) { fs = v && clip; musHost.classList.toggle('fs', fs); musHost.querySelector('.tn-fsx')?.remove(); if (fs) { const b = document.createElement('button'); b.className = 'tn-fsx btn ghost'; b.textContent = '✕ رجوع'; b.onclick = () => setFs(false); musHost.appendChild(b); } musPlace(); }
  musHost.addEventListener('dblclick', () => clip && setFs(!fs));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fs) { e.preventDefault(); e.stopImmediatePropagation(); setFs(false); } }, true);

  // ---------- The panel over any page, and the small button that opens it ----------
  const shade = document.createElement('div'); shade.id = 'tnShade'; shade.hidden = true; const panel = document.createElement('div'); panel.id = 'tnPanel'; panel.hidden = true; document.body.append(shade, panel);
  const mount = (to) => { root.dir = rtl() ? 'rtl' : 'ltr'; const top = body.scrollTop, lt = low.scrollTop; to.appendChild(root); root.classList.toggle('side', to === panel); body.scrollTop = top; low.scrollTop = lt; if (!mount.done) { mount.done = true; tab('q'); draw(); } paintVol(); paint(true); };
  function openPanel() {
    if (!panel.hidden) return closePanel(); if (currentPageId === 'music' && $('#webWrap').hidden) return box.focus();
    root.classList.remove('grown'); mount(panel); panel.hidden = shade.hidden = false; void panel.offsetWidth; panel.classList.add('show'); spPop.hidden = true; setTimeout(() => { musPlace(); }, 230);
  }
  function closePanel(now) { if (panel.hidden || !panel.classList.contains('show')) return; if (clip) setClip(false); panel.classList.remove('show'); shade.hidden = true; const off = () => { if (!panel.classList.contains('show')) { panel.hidden = true; root.classList.remove('grown'); } }; now ? off() : setTimeout(off, 200); }
  shade.addEventListener('pointerdown', () => closePanel());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]') && sug.hidden) { if (!$('#ctx').hidden) return hideCtx(); e.preventDefault(); e.stopImmediatePropagation(); closePanel(); }
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === 'KeyM' && on() && window.SB_PAUSED?.() !== 'game') { e.preventDefault(); openPanel(); }
  }, true);
  const pill = document.createElement('button'); pill.id = 'tnPill'; pill.hidden = true; pill.title = 'الأغاني (Ctrl+M)'; pill.innerHTML = '<img alt=""><span></span>'; pill.onclick = openPanel; document.querySelector('.topbar .spacer')?.after(pill);
  function paintPill() { const c = cur(); pill.hidden = !(on() && c && (st.on || wv)); if (pill.hidden) return; const u = art(c, 120), im = pill.querySelector('img'); if (u && im.getAttribute('src') !== u) im.src = u; pill.querySelector('span').innerHTML = `<b dir="auto">${esc(c.t)}</b>`; pill.classList.toggle('playing', st.on); }

  window.Tunes = {
    on, key, open: openPanel, close: closePanel, play, state: () => ({ ...st, pos: pos(), cur: cur(), n: Q.length, i: qi }),
    page(v) { if (!panel.hidden) closePanel(true); if (root.parentElement !== v) { v.innerHTML = ''; mount(v); } },
    clipArea: () => (fs ? 'full' : clip && root.isConnected && (root.parentElement !== panel || (panel.classList.contains('show') && !panel.hidden)) ? $$('.tn-art') : null),
    side: () => root.parentElement === panel,
    spotify(x) { if (/collection/.test(x.uri)) return noLiked(); ask('spotify', { link: x.uri }).then((o) => (o?.tracks?.length ? play(o.tracks) : toast('ما قدرت أقرأ هالقائمة من سبوتيفاي، تأكد إنها عامة'))); },
    find(q) { ask('songs', { q }).then((l) => (l?.length ? playOne(l[0]) : toast('ما لقيت شي بهالاسم'))); },
    leave() { if (st.on) st.pos = pos(); st.on = false; count(); setClip(false); closePanel(true); wv = null; ready = false; paint(); },
    quick(boxEl) { // your lists in the small card under the bar
      const L = [...((D().liked || []).length ? [{ k: 'liked', t: 'اللي عجبتني' }] : []), ...lists().map((x, n) => ({ k: 'mine', n, t: x.name }))];
      boxEl.innerHTML = `<button class="spp-li" data-o><span>${IC.search}</span><b>اختر أغنية</b></button>` + L.map((x, i) => `<button class="spp-li" data-i="${i}"><span>${x.k === 'liked' ? IC.heart : IC.note}</span><b dir="auto">${esc(x.t)}</b></button>`).join('');
      boxEl.querySelector('[data-o]').onclick = openPanel; boxEl.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => playCard(L[Number(b.dataset.i)]));
    },
    importLink,
  };
  pv.onMusicKey?.((k) => { if (on()) key(k); });
})();
