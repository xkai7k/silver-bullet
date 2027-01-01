// مافيا بدون منظم: the screen runs the whole game with a recorded voice, and every phone holds its player's secret card. The length is set
// before the start and nothing adds to it: the time left is shared out over the days that are still to come, so each day's talk shrinks or
// grows by itself. The app picks who speaks and for how long; after that everybody gets one button to answer back, once.
const MAFIA = (E, H) => {
  const { esc, btn, sfx, party, mix, rnd, load, keep } = E, $ = (s) => document.querySelector(s);
  const ROLES = { mafia: ['مافيا', 'بالليل تختارون ضحية. بالنهار سووا نفسكم أبرياء.'], doc: ['دكتور', 'كل ليلة تحمي واحد. ما تحمي نفس الشخص ليلتين ورا بعض.'], cop: ['محقق', 'كل ليلة تكشف واحد: مافيا ولا لا.'], fool: ['مهرج', 'تفوز لحالك إذا طلعوك بالتصويت.'], man: ['مواطن', 'اسمع زين، وصيد المافيا بالتصويت.'] };
  const pref = Object.assign({ min: 20, fool: 1, show: 1, once: 0 }, load('mf', {})), MIN = 5, NIGHT = ['sleep', 'maf', 'doc', 'cop'];
  let G = null, tick = 0, bed = null, cur = null;

  /* ---------- the voice ---------- */
  const files = {}, clip = (k) => (files[k] ||= Object.assign(new Audio(`voice/${k}.mp3`), { preload: 'auto' }));
  const arab = () => { try { return speechSynthesis.getVoices().find((v) => /^ar/i.test(v.lang)); } catch { return null; } };
  const hush = () => { try { cur?.pause(); } catch {} cur = null; try { speechSynthesis.cancel(); } catch {} };
  const say = (k) => { const g = G; return new Promise((r) => { if (E.muted()) return later(1.2).then(r); hush(); const a = cur = clip(k); a.currentTime = 0; let over = 0; const end = () => { if (over) return; over = 1; a.onended = a.onerror = null; if (G === g && g) later(.25).then(r); }; a.onended = end; a.onerror = end; a.play().catch(end); setTimeout(end, 11000); }); };
  const call = (p) => new Promise((r) => { const v = !E.muted() && arab(), g = G; if (!v) return later(.5).then(r); const u = new SpeechSynthesisUtterance(p.nm); u.voice = v; u.lang = v.lang; let over = 0; const end = () => { if (!over) { over = 1; if (G === g) r(); } }; u.onend = u.onerror = end; setTimeout(end, 3000); speechSynthesis.speak(u); });
  const night = (on) => { if (!on) { bed?.pause(); return; } if (E.muted()) return; bed ||= Object.assign(new Audio('voice/night.mp3'), { loop: true, volume: .3 }); bed.currentTime = 0; bed.play().catch(() => {}); };

  /* ---------- the clock: a game that was left never wakes up again ---------- */
  const later = (sec, done) => { const g = G, t = Date.now() + sec * 1000; return new Promise((r) => { const f = setInterval(() => { if (G !== g || !g) return clearInterval(f); if (Date.now() >= t || done?.()) { clearInterval(f); r(); } }, 80); }); };
  const left = () => Math.max(0, (G.until - Date.now()) / 1000), mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const on = (p) => H.T()?.pl[p.id]?.on, live = () => G.ps.filter((p) => !p.out), of = (r) => live().filter((p) => p.r === r);
  function set(st, sec, more = {}) { const T = H.T(); for (const p of G.ps) p.v = null; Object.assign(G, { st, at: null, note: null, can: [], tg: {}, ...more }); T.st = 'm' + st; T.i++; T.sec = sec; T.end = sec ? Date.now() + sec * 1000 : 0; E.render(); H.tell(); }
  const wait = (sec, who) => later(sec, () => { const l = who.filter(on); return l.length > 0 && l.every((p) => p.v != null); });
  const pick = (l) => l[rnd(l.length)];

  /* ---------- the game ---------- */
  async function start() {
    const T = H.T(), ps = mix(Object.values(T.pl).filter((p) => p.on), rnd(1e9)).slice(0, 16), n = ps.length; if (n < MIN) return E.say(`تحتاج ${MIN} لاعبين على الأقل`);
    const k = n < 7 ? 1 : n < 11 ? 2 : n < 15 ? 3 : 4, roles = mix([...Array(k).fill('mafia'), 'doc', 'cop', ...(pref.fool && n >= 7 ? ['fool'] : []), ...Array(20).fill('man')].slice(0, n), rnd(1e9));
    G = { ps: ps.map((p, i) => ({ id: p.id, n: p.n, nm: p.nm, i, r: roles[i], out: 0, said: 0, used: 0, v: null })), day: 0, k, log: [], st: '', until: Date.now() + pref.min * 60000, total: pref.min * 60 };
    Object.assign(T, { m: 'mafia', i: 0, len: 0, q: null, last: 0 }); E.S.g = 'mafia'; clearInterval(tick); tick = setInterval(beat, 200); const g = G;
    set('role', 0, { can: G.ps.map((p) => p.i) }); sfx('drum'); await later(.8); await say('hello'); await wait(25, G.ps);
    G.until = Date.now() + pref.min * 60000; // the minutes start once everybody has seen their card
    for (;;) { await dark(); if (await over()) return; await light(); if (await over()) return; if (G !== g) return; }
  }
  function beat() { const T = H.T(); if (!G || !T) return clearInterval(tick); const e = $('#tvt'); if (e && T.end) { const l = Math.max(0, Math.ceil((T.end - Date.now()) / 1000)); if (e.firstChild.textContent !== String(l)) { e.firstChild.textContent = l; if (l && l <= 5 && G.st === 'talk') E.tone(880, 0, .06, .12, 'square'); } e.style.setProperty('--p', Math.max(0, (T.end - Date.now()) / (T.sec * 1000))); e.classList.toggle('hot', l <= 5); } const c = $('#mfleft'); if (c) c.textContent = mmss(left()); const n = $('#mfn'); if (n) n.textContent = `${G.ps.filter((p) => p.v != null && G.can.includes(p.i)).length} من ${G.can.length}`; }
  async function dark() {
    G.day++; const first = G.day === 1, all = live(), idx = (l) => l.map((p) => p.i); night(1);
    set('sleep', 0); await say('sleep'); await later(2.5);
    const maf = of('mafia'); set('maf', 0, { can: idx(maf), tg: Object.fromEntries(maf.map((p) => [p.i, idx(all.filter((x) => x.r !== 'mafia'))])) }); await say(first ? 'maf_up' : 'maf_up2'); if (first) await later(maf.length > 1 ? 4 : 1); await say('maf_pick'); await wait(22, maf); await later(.8);
    const votes = maf.map((p) => p.v).filter((v) => v >= 0 && v != null), top = votes.length ? votes.map((v) => [v, votes.filter((x) => x === v).length]).sort((a, b) => b[1] - a[1]) : [], hit = top.length ? G.ps[pick(top.filter((x) => x[1] === top[0][1]))[0]] : null;
    set('sleep', 0); await say('maf_down'); await later(1.2);
    // the doctor and the detective are called every night, alive or not, so that nobody learns from the silence
    const doc = of('doc')[0]; set('doc', 0, { can: doc ? [doc.i] : [], tg: doc ? { [doc.i]: idx(all.filter((x) => x.i !== G.kept)) } : {} }); await say('doc_up'); if (doc && on(doc)) await wait(14, [doc]); else await later(5 + rnd(5)); const kept = doc?.v != null && doc.v >= 0 ? doc.v : null; G.kept = kept; await later(.8); set('sleep', 0); await say('doc_down'); await later(1);
    const cop = of('cop')[0]; set('cop', 0, { can: cop ? [cop.i] : [], tg: cop ? { [cop.i]: idx(all.filter((x) => x !== cop)) } : {} }); await say('cop_up'); if (cop && on(cop)) { await wait(14, [cop]); if (cop.v != null && cop.v >= 0) { const w = G.ps[cop.v]; G.found = { to: cop.i, nm: w.nm, bad: w.r === 'mafia' ? 1 : 0 }; H.tell(); await later(4); } } else await later(7 + rnd(5)); G.found = null; set('sleep', 0); await say('cop_down'); await later(1);
    night(0); const dead = hit && hit.i !== kept ? hit : null; if (dead) { dead.out = G.day; G.log.push([dead.i, 'n']); }
    set('dawn', 0, { note: dead ? { i: dead.i, t: 'راح البارحة' } : { t: hit ? 'الدكتور أنقذ الضحية' : 'ما راح أحد الليلة' } }); sfx(dead ? 'bad' : 'good'); await say('up'); await say(dead ? 'dead' : hit ? 'safe' : 'quiet'); if (dead) await call(dead); await later(2.5);
  }
  async function light() {
    const all = live(), days = Math.max(1, Math.ceil((all.length - 2) / 2)), budget = left() / days - 90, short = left() < 80;
    if (!G.half && left() < G.total / 2 && !short) { G.half = 1; await say('half'); }
    if (!short) {
      const talk = Math.min(300, Math.max(36, budget)) * .74, n = Math.min(all.length, Math.max(2, Math.round(talk / 30))), avg = talk / n, order = mix(all.filter(on), rnd(1e9)).sort((a, b) => a.said - b.said).slice(0, n); await say('talk');
      for (const [k, p] of mix(order, rnd(1e9)).entries()) { if (left() < 60) break; if (p.out || !on(p)) continue; const sec = Math.min(60, Math.max(12, Math.round(avg * (.65 + Math.random() * .7) / 5) * 5)); p.said++; set('talk', 0, { who: p.i, rest: order.length - k - 1, can: [] }); sfx('pop'); await say(k ? pick(['you2', 'you3']) : 'you1'); await call(p); set('talk', sec, { who: p.i, rest: order.length - k - 1, can: [p.i], go: 1 }); await wait(sec, [p]); if (p.v == null) await say('time'); }
      // one button for everyone: whoever presses it speaks, in the order they pressed
      const may = live().filter((p) => on(p) && !(pref.once && p.used)); if (may.length && left() > 50) { G.hands = []; set('want', 9, { can: may.map((p) => p.i), hands: [] }); await say('want'); H.T().end = Date.now() + 8000; H.T().sec = 8; H.tell(); await wait(8, may); const hands = G.hands.slice(); if (!hands.length) await say('none'); for (const i of hands) { if (left() < 40) break; const p = G.ps[i], sec = Math.min(25, Math.max(10, Math.round(budget * .26 / hands.length / 5) * 5)); p.used++; set('plea', 0, { who: i, can: [] }); await say('plea'); await call(p); set('plea', sec, { who: i, can: [i], go: 1 }); await wait(sec, [p]); } }
    } else { G.final = 1; await say('last'); }
    const v = live(); set('vote', 0, { can: v.map((p) => p.i), tg: Object.fromEntries(v.map((p) => [p.i, v.filter((x) => x !== p).map((x) => x.i)])) }); await say('vote'); H.T().end = Date.now() + 22000; H.T().sec = 22; E.render(); H.tell(); await wait(22, v);
    const c = {}; let no = 0; for (const p of v) if (p.v == null || p.v < 0) no++; else (c[p.v] ||= []).push(p.i); const l = Object.entries(c).sort((a, b) => b[1].length - a[1].length), tie = l[1] && l[0][1].length === l[1][1].length, out = l.length && !tie && l[0][1].length >= no ? G.ps[l[0][0]] : null;
    if (out) { out.out = G.day; G.log.push([out.i, 'd']); } const r = out && ROLES[out.r][0];
    set('tally', 0, { votes: l, no, note: null }); sfx('drum'); await later(3.2); set('gone', 0, { votes: l, no, note: out ? { i: out.i, t: pref.show || out.r === 'fool' ? `كان ${r}` : 'دوره يبقى سر' } : { t: tie ? 'تعادلت الأصوات' : 'ما اتفقتوا' } });
    if (out?.r === 'fool') { G.fool = out; return; } if (!out) await say(tie ? 'tie' : 'novote'); else { sfx(out.r === 'mafia' ? 'good' : 'bad'); await say(!pref.show ? 'out' : out.r === 'mafia' ? 'out_maf' : 'out_good'); } await later(2);
  }
  async function over() {
    const m = of('mafia').length, l = live().length, time = G.final || left() <= 0; const win = G.fool ? ['فاز المهرج', 'win_fool', (p) => p === G.fool] : !m ? ['فازوا المواطنين', 'win_town', (p) => p.r !== 'mafia' && p.r !== 'fool'] : m >= l - m ? ['فازت المافيا', 'win_maf', (p) => p.r === 'mafia'] : time ? ['خلص الوقت، فازت المافيا', 'win_time', (p) => p.r === 'mafia'] : null;
    if (!win) return false; night(0); for (const p of G.ps) p.won = win[2](p) ? 1 : 0; set('end', 0, { win: win[0] }); if (G.final && win[1] === 'win_time') await say('over'); sfx('win'); party(); await say(win[1]); clearInterval(tick); return true;
  }
  const stop = () => { G = null; clearInterval(tick); night(0); hush(); };

  /* ---------- what a phone says ---------- */
  function took(pl, d) { const p = G?.ps.find((x) => x.id === pl.id); if (!p || p.v != null || !G.can.includes(p.i) || !Number.isInteger(d.v)) return; const t = G.tg[p.i]; if (t && d.v !== -1 && !t.includes(d.v)) return; if (!t && d.v !== 1) return; if (d.v === -1 && G.st !== 'vote') return; p.v = d.v; if (G.st === 'want') { G.hands.push(p.i); sfx('pop'); E.render(); } H.tell(); }

  /* ---------- what the phones get: each one only its own card ---------- */
  const pub = () => ({ day: G.day, nm: G.ps.map((p) => p.nm), out: G.ps.filter((p) => p.out).map((p) => p.i), who: G.who ?? null, go: G.go && ['talk', 'plea'].includes(G.st) ? 1 : 0, note: G.note, win: G.st === 'end' ? G.win : '', all: G.st === 'end' ? G.ps.map((p) => p.r) : null });
  const priv = (id) => { const p = G.ps.find((x) => x.id === id); if (!p) return null; return { i: p.i, r: p.r, o: p.out, m: p.r === 'mafia' ? G.ps.filter((x) => x.r === 'mafia' && x !== p).map((x) => x.i) : [], c: G.can.includes(p.i) && p.v == null ? 1 : 0, t: G.tg[p.i] || null, f: G.found?.to === p.i ? [G.found.nm, G.found.bad] : null, w: p.won || 0 }; };

  /* ---------- the screen ---------- */
  const face = (p) => H.face(p), ring = () => `<div id="tvt" class="tvt" style="--p:1"><b></b></div>`, people = () => `<div class="mfps">${G.ps.map((p) => `<span class="${p.out ? 'x' : ''}">${face(p)}${esc(p.nm)}</span>`).join('')}</div>`;
  const moon = '<svg class="mfmoon" viewBox="0 0 100 100" aria-hidden="true"><path d="M62 8a44 44 0 1 0 30 62A38 38 0 0 1 62 8z" fill="#ffe9a8"/><circle cx="20" cy="18" r="1.800" fill="#fff"/><circle cx="84" cy="30" r="1.500" fill="#fff"/><circle cx="76" cy="12" r="1" fill="#fff"/></svg>';
  function screen() {
    const st = G.st, T = H.T(), head = `<div class="tvh"><span>${st === 'role' ? 'مافيا' : st === 'end' ? '' : NIGHT.includes(st) ? `الليلة ${G.day}` : `اليوم ${G.day}`}</span>${st === 'role' || st === 'end' ? `<span class="tvcode">${T.code}</span>` : `<span class="mfclk" title="باقي من الجلسة"><b id="mfleft">${mmss(left())}</b></span>`}</div>`, quit = `<div class="tvgo">${btn('tvlobby', 'أنهوا اللعبة', 'plain')}</div>`, big = (a, b, c = '', x = '') => `<div class="tvq ${x}">${a ? `<p>${a}</p>` : ''}<h1>${b}</h1>${c ? `<p>${c}</p>` : ''}</div>`;
    if (st === 'role') return `<div class="tv">${head}${big('كل واحد يشوف جواله', 'اضغط مطوّل على البطاقة وشوف دورك', `${G.k} مافيا، ودكتور، ومحقق${G.ps.some((p) => p.r === 'fool') ? '، ومهرج' : ''}`)}<p class="ctr mfbig">شافوا أدوارهم: <b id="mfn"></b></p>${people()}${quit}</div>`;
    if (NIGHT.includes(st)) return `<div class="tv mfnight">${head}<div class="mfsky">${moon}<h1>${{ sleep: 'الكل منزّل راسه ومغمّض', maf: 'المافيا، ارفعوا رؤوسكم', doc: 'الدكتور، ارفع راسك', cop: 'المحقق، ارفع راسك' }[st]}</h1><p>${{ sleep: 'لا أحد يطالع ولا يتكلم', maf: 'اختاروا ضحيتكم من الجوال', doc: 'اختر من جوالك اللي تحميه', cop: 'اختر من جوالك اللي تكشفه' }[st]}</p></div>${quit}</div>`;
    if (st === 'dawn' || st === 'gone') { const p = G.note?.i != null && G.ps[G.note.i]; return `<div class="tv">${head}${big(st === 'dawn' ? 'طلع الصبح' : 'نتيجة التصويت', p ? `${face(p)} ${esc(p.nm)}` : esc(G.note?.t || ''), p ? esc(G.note.t) : '', p ? 'hit' : '')}${people()}${quit}</div>`; }
    if (st === 'talk' || st === 'plea') { const p = G.ps[G.who]; return `<div class="tv">${head}${big(st === 'talk' ? 'الكلمة الحين لـ' : 'يبرر أو يرد', `${face(p)} ${esc(p.nm)}`, '', 'mfon')}<div class="mfrow">${G.go ? ring() : '<div class="tvt off"><b>…</b></div>'}<p>${st === 'talk' ? (G.rest ? `بعده ${G.rest === 1 ? 'واحد' : G.rest === 2 ? 'اثنين' : G.rest}، والجهاز يختارهم` : 'آخر واحد يتكلم') : 'الباقين يسمعون بس'}</p></div>${people()}${quit}</div>`; }
    if (st === 'want') return `<div class="tv">${head}${big('عندك شي تقوله؟', 'اضغط الزر بجوالك الحين', pref.once ? 'لك مرة وحدة بس طول اللعبة' : 'مرة وحدة بس كل يوم')}<div class="mfrow">${ring()}<div class="mfps">${G.hands.map((i) => `<span>${face(G.ps[i])}${esc(G.ps[i].nm)}</span>`).join('') || '<p>ما أحد ضغط للحين</p>'}</div></div>${quit}</div>`;
    if (st === 'vote') return `<div class="tv">${head}${big('التصويت سري', 'مين يطلع من اللعبة؟', 'كل واحد يختار من جواله')}<div class="mfrow">${T.end ? ring() : '<div class="tvt off"><b>…</b></div>'}<p class="mfbig">صوّتوا: <b id="mfn"></b></p></div>${people()}${quit}</div>`;
    if (st === 'tally') return `<div class="tv">${head}<h2 class="ctr">الأصوات</h2><div class="mfvt">${G.votes.map(([i, l]) => `<div style="--w:${l.length / Math.max(1, G.votes[0][1].length) * 100}%"><span>${face(G.ps[i])}${esc(G.ps[i].nm)}</span><b>${l.length}</b></div>`).join('')}${G.no ? `<div style="--w:0%"><span>بدون تصويت</span><b>${G.no}</b></div>` : ''}</div></div>`;
    return `<div class="tv"><h1 class="ctr">${esc(G.win)}</h1><div class="mfend">${[...G.ps].sort((a, b) => b.won - a.won).map((p) => `<div class="${p.won ? 'w' : ''}">${face(p)}<span><b>${esc(p.nm)}</b>${ROLES[p.r][0]}</span><small>${p.out ? (G.log.find((x) => x[0] === p.i)?.[1] === 'n' ? `راح بالليلة ${p.out}` : `طلّعوه اليوم ${p.out}`) : 'بقى للأخير'}</small></div>`).join('')}</div><div class="tvgo">${btn('tvgo', 'جولة ثانية')}${btn('tvlobby', 'غيّروا اللعبة', '')}</div></div>`;
  }
  const seg = (k, l) => `<div class="tvseg">${l.map(([t, v]) => btn('mfset', t, pref[k] === v ? 'on' : '', k + ':' + v, `aria-pressed="${pref[k] === v}"`)).join('')}</div>`;
  const setup = () => `<div class="mfset"><h3>طول الجلسة</h3>${seg('min', [10, 15, 20, 30, 45].map((x) => [x + ' د', x]))}<small>ينحسب من أول ليلة، وما ينزاد بعد البداية.</small><div class="mfopt">${btn('mfset', 'المهرج (7 وأكثر)', pref.fool ? 'on' : '', 'fool:' + (pref.fool ? 0 : 1), `aria-pressed="${!!pref.fool}"`)}${btn('mfset', 'ينكشف دور اللي يطلع', pref.show ? 'on' : '', 'show:' + (pref.show ? 0 : 1), `aria-pressed="${!!pref.show}"`)}${btn('mfset', 'التبرير مرة طول اللعبة', pref.once ? 'on' : '', 'once:' + (pref.once ? 0 : 1), `aria-pressed="${!!pref.once}"`)}</div>${btn('mftest', 'جرّب الصوت', 'plain')}</div>`;
  Object.assign(E.A, { mfset(v) { const [k, x] = v.split(':'); pref[k] = +x; keep('mf', pref); }, mftest() { if (E.muted()) { E.say('الصوت مكتوم، افتحه من فوق'); return; } hush(); cur = clip('sleep'); cur.currentTime = 0; cur.play().catch(() => E.say('ما اشتغل الصوت')); return false; } });

  /* ---------- a phone ---------- */
  function phone(h, m, sent, wrap) {
    const g = h.mf, x = m?.x, nm = (i) => esc(g.nm[i]), card = (t, s = '', c = '') => `<div class="face ${c}"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div>`, st = h.st.slice(1), dim = (t, s = '') => `<div class="mfdark"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div>`;
    if (!x) return wrap(card('اللعبة بدت', 'تدخل معهم الجولة الجاية', 'back'));
    const R = ROLES[x.r], mine = `<button class="mfcard" id="mfcard"><span class="f"><b>دورك هنا</b><small>اضغط مطوّل، ولا توريه أحد</small></span><span class="b ${x.r}"><small>أنت</small><b>${R[0]}</b><small>${R[1]}</small>${x.m.length ? `<small>معك: <u>${x.m.map(nm).join('، ')}</u></small>` : ''}</span></button>`;
    const list = (t, s, none) => `<h2>${t}</h2><p>${s}</p><div class="mfpick">${x.t.map((i) => btn('tva', nm(i) + (i === x.i ? ' (أنت)' : ''), '', i)).join('')}</div>${none ? btn('tva', none, 'plain', -1) : ''}`;
    if (st === 'end') return wrap(card(x.w ? 'فزت!' : 'خسرت', `${esc(g.win)}. كنت ${R[0]}.`, x.w ? 'tvok' : 'tvbad') + `<div class="mfall">${g.all.map((r, i) => `<span class="${r}">${nm(i)}<b>${ROLES[r][0]}</b></span>`).join('')}</div>${m.l ? btn('tvnext', 'جولة ثانية') : ''}`);
    if (st === 'role') return wrap(mine + (x.c && !sent ? btn('tva', 'شفت دوري', 'go', 1) : '<p class="ctr">ننتظر الباقين…</p>'));
    if (NIGHT.includes(st)) { if (x.o) return wrap(dim('أنت طلعت', 'خلك ساكت، ولا تلمّح لأحد'));
      if (x.f) return wrap(dim(`${esc(x.f[0])}: ${x.f[1] ? 'مافيا' : 'مو مافيا'}`, 'احفظها، وبتختفي الحين'));
      if (x.c && !sent && x.t) return wrap(`<div class="mfdark act">${{ maf: list('مين ضحيتكم؟', x.m.length ? `معك: ${x.m.map(nm).join('، ')}. اتفقوا بالإشارة.` : 'أنت المافيا الوحيد'), doc: list('مين تحمي الليلة؟', 'تقدر تحمي نفسك'), cop: list('مين تكشف؟', 'النتيجة تطلع لك هنا') }[st]}</div>`); return wrap(dim('نزّل راسك وغمّض', sent ? 'وصل اختيارك' : 'لا تطالع أحد')); }
    if (x.o) return wrap(card('طلعت من اللعبة', g.note?.i === x.i ? esc(g.note.t) : 'تفرّج، ولا تلمّح لأحد', 'back'));
    if (st === 'talk' || st === 'plea') return wrap(g.who === x.i ? `<div class="face mfme"><p>${st === 'talk' ? 'الجهاز اختارك' : 'دورك تبرر'}</p><h2>تكلّم الحين</h2>${g.go ? `<i class="mfbar" style="animation-duration:${h.ls}ms"></i>` : ''}</div>${g.go && !sent ? btn('tva', 'خلصت كلامي', 'go', 1) : ''}${mine}` : card(`يتكلم ${nm(g.who)}`, 'اسمع زين') + mine);
    if (st === 'want') return wrap(x.c && !sent ? `<button class="tvbell mfwant" data-a="tva" data-v="1">أبي أتكلم</button><p class="ctr">مرة وحدة بس. ما تبي؟ لا تضغط.</p>` : card(sent ? 'سجّلناك' : 'استخدمتها قبل', sent ? 'بيجيك دورك الحين' : 'الباقين يقررون', 'back'));
    if (st === 'vote') return wrap(x.c && !sent ? list('مين يطلع؟', 'تصويتك سري، وما تقدر تغيّره', 'ما أصوّت لأحد') : card('وصل صوتك', 'ننتظر الباقين', 'back'));
    return wrap((g.note ? card(g.note.i != null ? nm(g.note.i) : esc(g.note.t), g.note.i != null ? esc(g.note.t) : '') : card('شوف الشاشة', '', 'back')) + mine);
  }
  // the card turns only while a finger is on it
  const flip = (e) => { const c = e.target.closest?.('#mfcard'); document.querySelector('#mfcard')?.classList.toggle('open', e.type === 'pointerdown' && !!c); };
  for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(t, flip); document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('#mfcard')) e.preventDefault(); });
  return { start, stop, took, pub, priv, screen, setup, phone, MIN, get on() { return !!G; }, get st() { return G?.st; } };
};
