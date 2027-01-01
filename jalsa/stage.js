// «على الشاشة»: one big screen shows the game, every phone is a set of buttons. The screen is in charge: it keeps the clock, the answers and
// the points, and tells the phones what to show. What a phone says is checked and escaped here before it is used.
// Ideas taken from the well-known living-room games: faster answers earn more, a run of right answers earns extra, each player has two helps
// for the whole game, and the last question is a bet of your own points, so nobody is out of it until the end.
const STAGE = (E) => {
  const { V, A, btn, esc, sfx, party, mix, rnd, pickQ, sopts, secOf, SECS, WHO, NUM, say, load, keep, render, isFlag, Q, buzz } = E, $ = (s) => document.querySelector(s), C = ['#d7263d', '#1f6fd1', '#e0a100', '#12805c', '#7a4cc2', '#d4572a', '#0d8a94', '#b0418f'], MARK = ['◆', '●', '▲', '■'];
  const MODE = { mafia: ['مافيا', 'بدون منظم: صوت يدير اللعبة، ودور كل واحد بجواله', 5], quiz: ['تحدي الأسئلة', 'كل واحد يجاوب من جواله، والأسرع ياخذ أكثر', 2], lie: ['جواب مزوّر', 'اكتب كذبة يصدقونها، ودوّر على الصح', 3], most: ['مين فينا؟', 'صوّتوا بالسر، واللي مع الأغلبية ياخذ', 3], near: ['أقرب رقم', 'محد يعرفه، بس مين أقرب؟', 2], bell: ['الجرس', 'أنتم تسألون، والجوالات تبيّن مين ضغط أول', 2] };
  const LV = [['خلطة', null], ['سهل', [1, 1, 2]], ['وسط', [2, 2, 3]], ['صعب', [3, 4, 4]]], LENS = { mafia: [0, 0, 0], quiz: [10, 15, 20], lie: [4, 6, 8], most: [8, 12, 16], near: [6, 9, 12], bell: [99, 99, 99] };
  let R = null, room = null, hub = null, peers = [], T = null, clock = 0, P = null; // R: the room's line, T: the game on the screen, P: what this phone shows
  const pref = load('tv', { m: 'quiz', len: 0, lv: 0, sec: 20, scope: '*' }), me = load('tvid', '') || (() => { const x = Math.random().toString(36).slice(2, 10); keep('tvid', x); return x; })();
  const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null), str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '');
  const flat = (x) => String(x).replace(/[^\p{L}\p{N}]/gu, '').replace(/^ال/, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
  const getRoom = async () => room || (room = await E.room());
  const code4 = () => String(1000 + rnd(9000)), roomName = (c) => 'jalsa-tv-' + c;
  const MF = MAFIA(E, { T: () => T, tell: () => tell(), face: (p) => face(p) });
  const off = () => { MF.stop(); clearInterval(clock); clock = 0; R?.leave().catch(() => {}); R = null; peers = []; };

  /* ---------- the screen ---------- */
  const who = () => Object.values(T.pl).filter((p) => p.on), lead = () => who()[0], face = (p) => `<i class="tvf" style="background:${C[p.n % C.length]}">${esc([...p.nm][0] || '?')}</i>`;
  const secs = () => Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
  const tell = () => { if (!R || !T) return; const q = T.q || {}, pl = {}; for (const p of who()) pl[p.id] = { n: p.n, sc: p.sc, rk: p.rk || 0, d: p.d || 0, r: p.run || 0, ok: p.ok ?? null, u: p.used, hv: p.half === T.i ? q.half : null, no: p.rej === T.i ? 1 : 0, l: lead() === p ? 1 : 0, w: p.why || '', x: MF.on ? MF.priv(p.id) : null };
    const o = { tv: 1, m: T.m, st: T.st, i: T.i, len: T.len, q: ['ask', 'write', 'vote', 'show'].includes(T.st) ? String(q.q || '').slice(0, 220) : '', o: ['ask', 'vote'].includes(T.st) || (T.st === 'show' && q.o) ? q.o || null : null, a: T.st === 'show' ? q.ok ?? null : null, ls: T.end ? Math.max(0, T.end - Date.now()) : 0, last: T.last ? 1 : 0, z: T.bell?.id || '', mf: MF.on ? MF.pub() : null, pl }, sig = JSON.stringify({ ...o, ls: 0, e: T.end }); if (sig === T.said) return; T.said = sig; R.presence(o).catch(() => {}); };
  function heard(list) {
    if (!T) return; peers = list; const seen = new Set();
    for (const x of [...list].sort((a, b) => (a.at || 0) - (b.at || 0))) { const d = x.presence || {}; if (x.sameTab || d.tv || typeof d.c !== 'string' || !/^[a-z0-9]{4,12}$/.test(d.c) || seen.has(d.c)) continue; const nm = str(d.nm, 14); if (!nm) continue; seen.add(d.c);
      let p = T.pl[d.c]; if (!p) { if (Object.keys(T.pl).length >= 16) continue; const used = new Set(Object.values(T.pl).map((y) => y.n)); let n = 0; while (used.has(n)) n++; p = T.pl[d.c] = { id: d.c, n, sc: 0, run: 0, used: 0, go: d.go | 0 }; sfx('pop'); T.fresh = 1; } const called = Object.values(T.pl).some((y) => y !== p && y.nm === nm) ? nm + ' ' + (p.n + 1) : nm; if (p.nm !== called || !p.on) T.fresh = 1; p.nm = called; p.on = true;
      if (p === lead() && Number.isInteger(d.go) && d.go > p.go) { p.go = d.go; setTimeout(() => step(d.m)); } else if (Number.isInteger(d.go)) p.go = Math.max(p.go, d.go);
      if (d.i === T.i && d.st === T.st) took(p, d); }
    let left = 0; for (const p of Object.values(T.pl)) if (p.on && !seen.has(p.id)) { p.on = false; left = 1; }
    if (T.fresh || left) { T.fresh = 0; if (T.st === 'lobby') render(); else board(); tell(); } else board();
    const need = who().filter((p) => !(T.st === 'vote' && p.stuck)); if (['ask', 'write', 'vote', 'bet'].includes(T.st) && need.length && need.every((p) => p.at != null)) setTimeout(() => { if (T && ['ask', 'write', 'vote', 'bet'].includes(T.st) && who().every((p) => p.at != null)) step(); }, 500);
  }
  function took(p, d) { // an answer, a vote, a lie, a bet, a help, the bell
    if (MF.on) return MF.took(p, d);
    if (!['ask', 'write', 'vote', 'bet', 'bell'].includes(T.st)) return; const now = Date.now(), q = T.q;
    if (T.st === 'bell') { if (Number.isInteger(d.z) && d.z !== p.z) { p.z = d.z; if (!T.bell && !T.shut?.includes(p.id)) { T.bell = p; sfx('power'); render(); tell(); } } return; }
    if (T.st === 'ask' && T.m === 'quiz' && p.at == null && (d.x === 1 || d.x === 2) && !(p.used & d.x)) { p.used |= d.x; if (d.x === 1) p.half = T.i; else p.dbl = T.i; sfx('power'); tell(); }
    if (p.at != null) return;
    if (T.st === 'write') { const v = str(d.v, 40); if (!v) return; if (flat(v) === flat(q.ans) || !flat(v)) { if (p.rejv !== v) { p.rejv = v; p.rej = T.i; tell(); } return; } p.v = v; p.rej = -1; }
    else if (T.m === 'near') { if (typeof d.v !== 'number' || !Number.isFinite(d.v) || Math.abs(d.v) > 1e15) return; p.v = d.v; }
    else if (T.st === 'bet') { const v = int(d.v, 0, 3); if (v == null) return; p.bet = v; p.v = v; }
    else { const v = int(d.v, 0, (q.o?.length || 1) - 1); if (v == null || (T.st === 'vote' && q.by?.[v]?.includes(p.id)) || (p.half === T.i && q.half?.includes(v))) return; p.v = v; }
    p.at = now - T.t0; sfx('flip'); board(); tell();
  }
  const clearAns = () => { for (const p of Object.values(T.pl)) { p.at = null; p.v = null; p.ok = null; p.d = 0; p.why = ''; p.stuck = 0; p.rejv = ''; } };
  function phase(st, sec) { T.st = st; T.t0 = Date.now(); T.sec = sec; T.end = sec ? T.t0 + sec * 1000 : 0; clearInterval(clock); let was = 0; if (sec) clock = setInterval(() => { const l = secs(), e = $('#tvt'); if (!T || T.st !== st) return clearInterval(clock); if (e) { e.firstChild.textContent = l; e.style.setProperty('--p', (T.end - Date.now()) / (sec * 1000)); e.classList.toggle('hot', l <= 5); } if (l !== was) { was = l; if (l && l <= 5) E.tone(880, 0, .06, .14, 'square'); } if (Date.now() >= T.end) { clearInterval(clock); sfx('end'); step(); } }, 100); render(); tell(); }
  const scope = () => (pref.scope === '*' ? E.QUIZ.map((c) => c[0]) : pref.scope[0] === 's' ? SECS[pref.scope.slice(1)] || [] : [pref.scope.slice(1)]);
  const tierAt = (i) => { const l = LV[pref.lv]?.[1]; return l ? l[rnd(l.length)] : [1, 1, 2, 2, 3][Math.min(4, i / T.len * 5 | 0)] + (T.last ? 1 : 0); };
  function newQ() {
    clearAns(); T.i++; T.last = T.m === 'quiz' && T.i === T.len - 1;
    if (T.m === 'most') { const ps = who(), w = T.bag.pop(); T.q = { q: 'مين أكثر واحد فينا ' + w + '؟', o: ps.map((p) => p.nm), ids: ps.map((p) => p.id) }; return phase('ask', 25); }
    if (T.m === 'near') { const x = T.bag.pop(); T.q = { q: x[0], ans: x[1] }; return phase('ask', 35); }
    for (let n = 0; n < 60; n++) {
      if (!T.cats?.length) T.cats = mix(scope(), rnd(1e9)); const c = T.cats.pop(), l = E.QUIZ.find((x) => x[0] === c)?.[1]; if (!l) continue; const t = Math.min(4, T.m === 'lie' ? 2 + rnd(3) : tierAt(T.i)), q = pickQ(c, l, t, T.seen); if (!q || (T.m === 'lie' && (isFlag(q[0]) || /^[\d.,\s٪%]+$/.test(String(q[1])) || String(q[1]).length > 26))) continue;
      T.seen.push(q[0]); const ans = String(q[1]), o = sopts(l.flat(), q[0], ans, rnd(1e9), c); if (o.length < 4 && T.m === 'quiz') continue;
      T.q = { q: q[0], cat: c, t, ans, o: T.m === 'quiz' ? o : null, near: o.filter((x) => x !== ans) }; if (T.m === 'quiz') { T.q.ok = o.indexOf(ans); T.q.half = mix([0, 1, 2, 3].filter((x) => x !== T.q.ok), rnd(1e9)).slice(0, 2); if (T.last) return phase('bet', 20); return phase('ask', pref.sec); } return phase('write', 50);
    }
    say('ما لقيت أسئلة كافية هنا، اختاروا قسم أوسع'); T.st = 'lobby'; T.i = -1; render(); tell();
  }
  const pay = (p, d, why) => { p.d = d; p.sc = Math.max(0, p.sc + d); if (why) p.why = why; };
  function reveal() {
    const q = T.q, ps = Object.values(T.pl);
    if (T.m === 'quiz') for (const p of ps) { const ok = p.v != null && p.v === q.ok; p.ok = ok; if (T.last) { const b = Math.round(p.sc * [0, .25, .5, 1][p.bet || 0] / 10) * 10; pay(p, ok ? Math.max(b, 300) : -b, ok ? 'كسبت رهانك' : b ? 'خسرت رهانك' : ''); continue; } p.run = ok ? p.run + 1 : 0; if (!ok) continue; const fast = 1 - Math.min(1, p.at / (T.sec * 1000)), base = (400 + 400 * fast) * [1, 1, 1.25, 1.5, 1.75][q.t], run = Math.min(4, p.run - 1) * 75; pay(p, Math.round((base + run) * (p.dbl === T.i ? 2 : 1) / 10) * 10, p.run > 1 ? `${p.run} صح ورا بعض` : ''); }
    if (T.m === 'lie') { for (const p of ps) { let d = 0; const w = []; p.ok = p.v != null && p.v === q.ok; if (p.ok) { d += 1000; w.push('لقيت الصح'); } const mine = q.by.findIndex((b) => b.includes(p.id)), got = mine < 0 ? 0 : ps.filter((x) => x.v === mine).length; if (got) { d += got * 500; w.push(`صدّق كذبتك ${got}`); } pay(p, d, w.join('، ')); } }
    if (T.m === 'most') { const n = q.o.map((_, i) => ps.filter((p) => p.v === i).length), top = Math.max(...n, 2); q.n = n; q.ok = n.indexOf(top); q.tops = n.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0); for (const p of ps) { p.ok = p.v != null && n[p.v] === top; if (p.ok) pay(p, 500, 'مع الأغلبية'); } }
    if (T.m === 'near') { const l = ps.filter((p) => p.v != null).sort((a, b) => Math.abs(a.v - q.ans) - Math.abs(b.v - q.ans)); q.ok = null; if (l.length) { const d0 = Math.abs(l[0].v - q.ans), d1 = l.map((p) => Math.abs(p.v - q.ans)).find((d) => d > d0); for (const p of l) { const d = Math.abs(p.v - q.ans); p.ok = d === d0; if (d === d0) pay(p, d ? 1000 : 1500, d ? 'الأقرب' : 'بالضبط!'); else if (d === d1) pay(p, 400, 'الثاني'); } } }
    const o = [...ps].sort((a, b) => b.sc - a.sc); o.forEach((p) => p.rk = o.findIndex((x) => x.sc === p.sc) + 1); sfx(ps.some((p) => p.ok) ? 'good' : 'bad'); phase('show', 0);
  }
  function step(mode) {
    if (!T) return;
    if (MF.on) { if (MF.st !== 'end') return; MF.stop(); return start(); }
    if (T.st === 'lobby' || T.st === 'end') { if (mode && MODE[mode]) { if (pref.m !== mode) { pref.m = mode; keep('tv', pref); render(); tell(); return; } } return start(); }
    if (T.st === 'bet') { for (const p of Object.values(T.pl)) { if (p.at == null) p.bet = 0; } const b = Object.fromEntries(Object.values(T.pl).map((p) => [p.id, p.bet])); clearAns(); for (const p of Object.values(T.pl)) p.bet = b[p.id]; return phase('ask', pref.sec + 5); }
    if (T.st === 'write') { const q = T.q, by = []; for (const p of who()) { if (p.at == null) continue; const e = by.find((x) => flat(x.t) === flat(p.v)); if (e) e.by.push(p.id); else by.push({ t: p.v, by: [p.id] }); } for (const t of q.near) if (by.length < 3 && !by.some((x) => flat(x.t) === flat(t))) by.push({ t, by: [] }); const o = mix([...by, { t: q.ans, by: [], ok: 1 }], rnd(1e9)); q.o = o.map((x) => x.t); q.by = o.map((x) => x.by); q.ok = o.findIndex((x) => x.ok); clearAns(); return phase('vote', 30); }
    if (T.st === 'ask' || T.st === 'vote') return reveal();
    if (T.st === 'bell') { T.bell = null; T.shut = []; render(); return tell(); }
    if (T.st === 'show') { if (T.i >= T.len - 1) { clearAns(); phase('end', 0); sfx('win'); return party(); } newQ(); }
  }
  function start() { if (pref.m === 'mafia') return void MF.start(); const min = MODE[pref.m][2], n = who().length; if (n < min) return say(`تحتاج ${min === 2 ? 'لاعبين اثنين' : min + ' لاعبين'} على الأقل`); Object.assign(T, { m: pref.m, i: -1, len: LENS[pref.m][pref.len] || LENS[pref.m][0], seen: [], cats: null, bell: null, shut: [], bag: pref.m === 'most' ? mix(WHO, rnd(1e9)) : pref.m === 'near' ? mix(NUM, rnd(1e9)) : [] }); T.len = Math.min(T.len, pref.m === 'quiz' || pref.m === 'lie' ? 99 : Math.max(1, T.bag.length)); for (const p of Object.values(T.pl)) if (!p.on) delete T.pl[p.id]; else Object.assign(p, { sc: 0, run: 0, used: 0, bet: 0, half: -1, dbl: -1, rej: -1, rk: 0, z: 0 }); E.S.g = { quiz: 'quiz', lie: 'fake', most: 'who', near: 'num', bell: 'tap' }[T.m]; sfx('drum'); if (T.m === 'bell') { clearAns(); T.i = 0; return phase('bell', 0); } newQ(); }
  const chips = () => who().map((p) => `<span class="tvp ${p.at != null ? 'in' : ''}">${face(p)}${esc(p.nm)}</span>`).join('');
  function board() { const e = $('#tvwho'); if (e) { e.innerHTML = chips(); const n = $('#tvn'); if (n) n.textContent = `${who().filter((p) => p.at != null).length} من ${who().length}`; } }
  const table = (all) => { const l = Object.values(T.pl).sort((a, b) => b.sc - a.sc), top = Math.max(1, l[0]?.sc || 1); return `<ol class="tvtab">${(all ? l : l.slice(0, 8)).map((p) => `<li style="--w:${Math.max(4, p.sc / top * 100)}%;--c:${C[p.n % C.length]}"><span>${face(p)}${esc(p.nm)}</span><small>${p.d ? (p.d > 0 ? '+' : '') + p.d : ''}</small><b>${p.sc}</b></li>`).join('')}</ol>`; };
  const ring = () => `<div id="tvt" class="tvt" style="--p:1"><b>${secs()}</b></div>`, askQR = (t) => { qr[t] = qrSvg(t); };
  let qr = {}; addEventListener('message', (e) => { if (e.source === parent && e.data?.jalsa === 'qr') { qr[e.data.text] = e.data.svg; document.querySelectorAll('[data-qr]').forEach((b) => { if (b.dataset.qr === e.data.text) b.innerHTML = e.data.svg; }); } });
  const qrBox = (t) => { if (!qr[t]) askQR(t); return `<div class="tvqr" data-qr="${esc(t)}">${qr[t] || ''}</div>`; };
  const joinUrl = () => (window.JL?.app && JL.join ? JL.join + '#tv-' + T.code : window.JL?.on ? '' : SITE + '#tv-' + T.code);
  const seg = (k, l) => `<div class="tvseg">${l.map(([t, v]) => btn('tvset', t, pref[k] === v ? 'on' : '', k + ':' + v, `aria-pressed="${pref[k] === v}"`)).join('')}</div>`;
  V.tv = () => {
    if (!T) return '<p class="ctr">لحظة…</p>'; const q = T.q || {}, head = `<div class="tvh"><span>${T.st === 'bell' ? '' : T.last ? 'السؤال الأخير' : `${T.i + 1} من ${T.len}`}</span><span class="tvcode">${T.code}</span></div>`, foot = (t) => `<div class="tvgo">${btn('tvgo', t)}<small>أو من جوال ${esc(lead()?.nm || 'أول لاعب')}</small></div>`;
    if (T.st === 'lobby') { const u = joinUrl(), ps = who(); return `<div class="tv tvlob"><section class="tvjoin">${u ? `${qrBox(u)}<p>صوّروها بالجوال وادخلوا، أو اكتبوا الرقم في أول الصفحة</p>` : `<h2>افتحوا الصفحة من جوالاتكم واكتبوا</h2>`}<div class="code">${T.code}</div></section>
      <section class="tvset"><h2>${ps.length ? `داخلين ${ps.length}` : 'ننتظر أول واحد…'}</h2><div class="tvwho" id="tvwho">${chips()}</div><div class="tvmodes">${Object.entries(MODE).map(([k, m]) => `<button data-a="tvset" data-v="m:${k}" class="${pref.m === k ? 'on' : ''}" aria-pressed="${pref.m === k}"><b>${m[0]}</b><small>${m[1]}</small></button>`).join('')}</div>
      ${pref.m === 'mafia' ? MF.setup() : pref.m === 'bell' ? '' : seg('len', ['قصيرة', 'عادية', 'طويلة'].map((t, i) => [`${t} (${LENS[pref.m][i]})`, i]))}${pref.m === 'quiz' ? seg('lv', LV.map((l, i) => [l[0], i])) + seg('sec', [[`15 ثانية`, 15], ['20 ثانية', 20], ['30 ثانية', 30]]) : ''}${pref.m === 'quiz' || pref.m === 'lie' ? `<label class="tvsc">الأسئلة من<select id="tvscope"><option value="*">كل الأقسام</option>${Object.keys(SECS).map((s) => `<optgroup label="${esc(s)}"><option value="s${esc(s)}" ${pref.scope === 's' + s ? 'selected' : ''}>كل ${esc(s)}</option>${SECS[s].map((c) => `<option value="c${esc(c)}" ${pref.scope === 'c' + c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : ''}
      ${btn('tvgo', 'ابدؤوا', 'go tvbig', '', ps.length < MODE[pref.m][2] ? 'disabled' : '')}</section></div>`; }
    if (MF.on) return MF.screen();
    if (T.st === 'end') { const l = Object.values(T.pl).sort((a, b) => b.sc - a.sc); return `<div class="tv"><h1 class="ctr">${esc(l[0]?.nm || '')} هو البطل</h1><div class="tvpod">${[1, 0, 2].map((i) => l[i] ? `<div class="p${i}">${face(l[i])}<b>${esc(l[i].nm)}</b><u>${l[i].sc}</u></div>` : '').join('')}</div>${l.length > 3 ? table(1) : ''}<div class="tvgo">${btn('tvgo', 'مرة ثانية')}${btn('tvlobby', 'غيّروا اللعبة', '')}</div></div>`; }
    if (T.st === 'bell') return `<div class="tv">${head}<div class="tvq ${T.bell ? 'hit' : ''}">${T.bell ? `<p>أول من ضغط</p><h1>${face(T.bell)} ${esc(T.bell.nm)}</h1>` : '<h1>اسألوا، وأول من يعرف يضغط جواله</h1>'}</div>${T.bell ? `<div class="tvgo">${btn('tvbell', 'صح، له نقطة', 'go', 1)}${btn('tvbell', 'غلط، كمّلوا بدونه', '', 0)}${btn('tvgo', 'ألغها', 'plain')}</div>` : `<div class="tvgo">${btn('tvlobby', 'غيّروا اللعبة', 'plain')}</div>`}${table(1)}</div>`;
    const qh = `<div class="tvq">${q.cat ? `<p>${esc(q.cat)}</p>` : ''}${isFlag(q.q) ? Q(q.q) : `<h1>${esc(q.q)}</h1>`}</div>`, done = `<div class="tvst">${ring()}<div><p id="tvn">${who().filter((p) => p.at != null).length} من ${who().length}</p><div class="tvwho" id="tvwho">${chips()}</div></div></div>`;
    if (T.st === 'bet') return `<div class="tv">${head}<div class="tvq"><p>السؤال الأخير من: ${esc(q.cat)}</p><h1>كم تراهن من نقاطك؟</h1></div>${done}</div>`;
    if (T.st === 'write') return `<div class="tv">${head}${qh}<p class="ctr tvhint">اكتبوا جواب كذاب يصدقونه</p>${done}</div>`;
    const opts = q.o && `<div class="tvo ${q.o.length > 4 ? 'many' : ''}">${q.o.map((o, i) => { const sh = T.st === 'show', ok = sh && (q.tops ? q.tops.includes(i) : i === q.ok), by = sh ? Object.values(T.pl).filter((p) => p.v === i) : []; return `<div class="${sh ? (ok ? 'ok' : 'no') : ''}" style="--c:${C[i % C.length]}"><i>${q.o.length > 4 ? i + 1 : MARK[i]}</i><span>${esc(o)}${sh && q.by?.[i]?.length ? `<small>كذبة ${q.by[i].map((id) => esc(T.pl[id]?.nm || '')).join(' و')}</small>` : ''}</span><em>${by.map(face).join('')}</em></div>`; }).join('')}</div>`;
    if (T.st !== 'show') return `<div class="tv">${head}${qh}${opts || ''}${done}</div>`;
    return `<div class="tv">${head}${T.m === 'near' ? `<div class="tvq"><p>${esc(q.q)}</p><h1>${Number(q.ans).toLocaleString('en-US')}</h1></div>` : qh}${opts || ''}${T.m === 'near' ? `<div class="tvwho">${Object.values(T.pl).filter((p) => p.v != null).sort((a, b) => Math.abs(a.v - q.ans) - Math.abs(b.v - q.ans)).map((p) => `<span class="tvp ${p.ok ? 'in' : ''}">${face(p)}${esc(p.nm)}: ${p.v.toLocaleString('en-US')}</span>`).join('')}</div>` : ''}${table()}${foot(T.i >= T.len - 1 ? 'النتيجة' : 'اللي بعده')}</div>`;
  };
  Object.assign(A, {
    async tvopen(m) { if (MODE[m]) { pref.m = m; keep('tv', pref); } const r = await getRoom(); if (!r) { say('يحتاج اتصال. جرّب من جديد بعد شوي'); return false; } off(); T = { code: code4(), st: 'lobby', m: pref.m, i: -1, len: 0, pl: {} }; E.S = { s: 'tv', g: lobG(), solo: 1 }; render(); const c = T.code; try { const x = await r.join(roomName(c)); if (!T || T.code !== c) return void x.leave(); R = x; x.onPeers((l) => heard(l.peers), () => { R = null; say('انقطع الاتصال'); }); tell(); } catch (e) { say('ما قدرت أفتح الغرفة: ' + (e?.message || '')); E.S = { s: 'home' }; render(); } return false; },
    tvset(v) { const i = v.indexOf(':'), k = v.slice(0, i), x = v.slice(i + 1); pref[k] = k === 'm' ? x : +x; keep('tv', pref); if (T) { T.m = pref.m; if (T.st === 'lobby') E.S.g = lobG(); tell(); } }, tvgo() { step(); return false; }, tvlobby() { MF.stop(); clearInterval(clock); T.st = 'lobby'; T.i = -1; T.q = null; E.S.g = lobG(); tell(); },
    tvbell(v) { const p = T.bell; if (!p) return; T.bell = null; if (+v) { pay(p, 1, ''); T.shut = []; sfx('good'); } else { (T.shut ??= []).push(p.id); sfx('bad'); if (T.shut.length >= who().length) T.shut = []; } tell(); },
    /* ---------- a phone ---------- */
    tvname() { const v = str($('#tvnm')?.value, 14); if (!v) { say('اكتب اسمك أول'); return; } P.nm = v; keep('tvnm', v); out(); }, tva(v) { if (P.sentAt === key()) return; P.v = +v; P.sentAt = key(); P.didI = P.h.i; if (!P.h.mf) buzz(25); out(); }, tvx(v) { P.x = +v; P.xi = P.h.i; buzz(25); out(); },
    tvz() { P.z = (P.z || 0) + 1; buzz(40); out(); }, tvnext(m) { P.go = (P.go || 0) + 1; P.gm = m || ''; out(); }, tvleave() { off(); P = null; E.S = { s: 'home' }; try { history.replaceState(null, '', location.pathname + location.search); } catch {} },
  });
  const lobG = () => (pref.m === 'mafia' ? 'mafia' : 'quiz');
  const key = () => P.h.st + P.h.i, out = () => { const h = P.h || {}; R?.presence({ c: me, nm: P.nm || '', i: h.i ?? -9, st: h.st || '', v: P.sentAt === key0() ? P.v : null, x: P.xi === h.i ? P.x || 0 : 0, z: P.z || 0, go: P.go || 0, m: P.gm || '' }).catch(() => {}); }, key0 = () => (P.h ? P.h.st + P.h.i : '');
  async function phone(code) { const r = await getRoom(); E.S = { s: 'tvp', g: null, solo: 1 }; off(); P = { code, nm: load('tvnm', ''), h: null, go: 0, z: 0 }; render(); if (!r) { P.err = 'ما فيه اتصال بالجلسة. صوّر الباركود من جديد.'; return render(); }
    try { const x = await r.join(roomName(code)); if (!P || P.code !== code) return void x.leave(); R = x; x.onPeers((l) => { const h = l.peers.map((p) => p.presence || {}).find((d) => d.tv === 1) || null, was = P.h && P.h.st + P.h.i, sig = JSON.stringify([h && { ...h, ls: 0 }, P.nm]); P.miss = !h; if (h) P.h = h; if (sig === P.sig) return; P.sig = sig; if (h && was !== h.st + h.i) { P.v = null; P.sentAt = ''; out(); if (h.st === 'show') buzz(h.pl?.[me]?.ok ? [40, 60, 40] : 160); } const typing = document.activeElement?.matches('input') && was === (h && h.st + h.i) && !h?.pl?.[me]?.no; if (!typing) render(); }, () => { P.miss = true; render(); }); out(); } catch { P.err = 'ما لقيت هالجلسة. تأكد من الرقم.'; render(); } }
  const mine = () => P.h?.pl?.[me];
  V.tvp = () => {
    if (!P) return ''; E.S.g = P.h ? { mafia: 'mafia', quiz: 'quiz', lie: 'fake', most: 'who', near: 'num', bell: 'tap' }[P.h.m] || null : null; const h = P.h, m = mine(), wait = (t, s = '') => `<div class="face back"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div>`, wrap = (x) => `<div class="play col tvph">${m ? `<div class="tvme"><span><i class="tvf" style="background:${C[m.n % C.length]}">${esc([...P.nm][0] || '?')}</i>${esc(P.nm)}</span><b>${m.sc}</b></div>` : ''}${x}${btn('tvleave', 'اطلع من الجلسة', 'plain')}</div>`;
    if (P.err) return wrap(wait(P.err)); if (!P.nm) return wrap(`<h2>وش اسمك؟</h2><input type="text" id="tvnm" maxlength="14" placeholder="مثل: خالد" autocomplete="off">${btn('tvname', 'ادخل')}`); if (!h || P.miss) return wrap(wait('أدوّر على الشاشة…', 'خل الجلسة مفتوحة على الكمبيوتر'));
    if (h.mf && h.st !== 'lobby') return MF.phone(h, m, P.sentAt === key0(), (x) => `<div class="play col tvph">${x}${h.st === 'mend' ? btn('tvleave', 'اطلع من الجلسة', 'plain') : ''}</div>`);
    const next = (t) => (m?.l ? btn('tvnext', t) : ''); if (!m) return wrap(wait('تدخل مع الجولة الجاية'));
    if (h.st === 'lobby') return wrap(wait('أنت داخل', m.l ? 'أنت القائد: اختر وابدأ من هنا' : 'شوف اسمك على الشاشة') + (m.l ? `<div class="tvmodes">${Object.entries(MODE).map(([k, x]) => `<button data-a="tvnext" data-v="${k}" class="${h.m === k ? 'on' : ''}"><b>${x[0]}</b></button>`).join('')}</div>${btn('tvnext', 'ابدؤوا')}` : ''));
    if (h.st === 'end') return wrap(wait(m.rk === 1 ? 'أنت البطل!' : `مركزك ${m.rk}`, `نقاطك ${m.sc}`) + next('مرة ثانية'));
    if (h.st === 'bell') return wrap(`<button class="tvbell ${h.z === me ? 'mine' : h.z ? 'shut' : ''}" data-a="tvz" ${h.z ? 'disabled' : ''}>${h.z === me ? 'أنت الأول!' : h.z ? 'سبقوك' : 'اضغط'}</button>`);
    const sent = P.sentAt === key0() && !m.no; if (sent && h.st !== 'show') return wrap(wait('وصل جوابك', 'شوف الشاشة'));
    if (h.st === 'bet') return wrap(`<h2>كم تراهن؟</h2><p>نقاطك ${m.sc}. صح تكسبها، وغلط تخسرها.</p><div class="tvbet">${['ولا شي', 'ربعها', 'نصها', 'كلها'].map((t, i) => btn('tva', `${t}<small>${Math.round(m.sc * [0, .25, .5, 1][i] / 10) * 10}</small>`, '', i)).join('')}</div>`);
    if (h.st === 'write') return wrap(`<h3>${esc(h.q)}</h3>${m.no ? '<p class="tvno">هذا الجواب الصح أو قريب منه! اكتب غيره.</p>' : ''}<form id="tvf"><input type="text" id="tvv" maxlength="40" placeholder="اكتب كذبة مقنعة" autocomplete="off"><button class="go">أرسلها</button></form>`);
    if (h.m === 'near' && h.st === 'ask') return wrap(`<h3>${esc(h.q)}</h3><form id="tvf"><input type="text" inputmode="decimal" id="tvv" maxlength="16" placeholder="توقعك بالأرقام" autocomplete="off"><button class="go">أرسل</button></form>`);
    if (h.st === 'show') return wrap(`<div class="face ${m.ok ? 'tvok' : 'tvbad'}"><h2>${m.ok ? 'صح!' : P.didI === h.i || m.d ? (m.d > 0 ? 'كسبت' : 'مو هذي') : 'ما جاوبت'}</h2><div class="big">${m.d > 0 ? '+' : ''}${m.d}</div><p>${esc(m.w)}</p><p>مركزك ${m.rk}</p></div>${next(h.i >= h.len - 1 ? 'النتيجة' : 'اللي بعده')}`);
    const o = h.o || [], big = o.length <= 4; return wrap(`${big && !isFlag(h.q) ? `<h3 class="ctr">${esc(h.q)}</h3>` : big ? '' : `<h3>${esc(h.q)}</h3>`}<div class="tvb ${big ? '' : 'many'}">${o.map((t, i) => btn('tva', `<i>${big ? MARK[i] : ''}</i><span>${esc(t)}</span>`, '', i, `style="--c:${C[i % C.length]}" ${m.hv?.includes(i) ? 'disabled' : ''}`)).join('')}</div>${h.m === 'quiz' && !h.last && h.st === 'ask' ? `<div class="tvx">${btn('tvx', 'احذف خيارين', '', 1, m.u & 1 || P.xi === h.i ? 'disabled' : '')}${btn('tvx', 'دبل نقاطي', '', 2, m.u & 2 || P.xi === h.i ? 'disabled' : '')}</div>` : ''}`);
  };
  document.addEventListener('submit', (e) => { if (e.target.id !== 'tvf' || !P) return; const raw = $('#tvv').value.trim(), near = P.h.m === 'near', n = near ? Number(raw.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،\s]/g, '')) : 0; if (!raw || (near && !Number.isFinite(n))) return say(near ? 'اكتب رقم' : 'اكتب شي أول'); P.v = near ? n : raw; P.sentAt = key(); P.didI = P.h.i; document.activeElement?.blur(); out(); render(); });
  document.addEventListener('change', (e) => { if (e.target.id === 'tvscope') { pref.scope = e.target.value; keep('tv', pref); if (T) T.cats = null; } });
  return { phone, leave() { if (R) { off(); T = null; P = null; } }, quiet: () => !!P?.h?.mf, asks: () => !!T && T.st !== 'lobby' && T.st !== 'end' };
};
