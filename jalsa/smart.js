// Adds the newer questions, clears repeats and table filler, and keeps the close wrong choices.
const nq = s => String(s).replace(/[؟?«»"'.,،:ـ\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const DUPS = [], DX = new Map(), KINOF = new Map();
// Made from tables rather than written: playable when chosen, never drawn at random
const FROMTABLE = ['مفاتيح ونطاقات', 'حدود ومساحات', 'عملات الدول', 'عناصر كيميائية', 'حساب سريع', 'سور القرآن', 'عكس الكلمة', 'ترجم الكلمة'], KEEPMAX = { 'حدود ومساحات': 15, 'عملات الدول': 18, 'عناصر كيميائية': 15, 'حساب سريع': 20, 'سور القرآن': 15 };
{ const get = n => QUIZ.find(q => q[0] === n); let cat;
  for (const c of QUIZ) c[1] = c[1].map(l => [...l]);
  for (const line of BANK.trim().split('\n')) { if (line[0] === '#') { cat = get(line.slice(1)); if (!cat) console.error('bank: no category', line); continue } const i = line.indexOf('='), [a, ...wrong] = line.slice(i + 1).split('|'), q = line.slice(2, i); if (!cat) continue; cat[1][+line[0]].push([q, a]); DX.set(nq(q), [a, ...wrong]) }
  const gone = 'مفاتيح ونطاقات'; QUIZ.splice(QUIZ.findIndex(q => q[0] === gone), 1); for (const k in SECS) SECS[k] = SECS[k].filter(x => x !== gone);
  // The same question in other words: same answer, and every telling word of one is in the other. The copy with written choices stays.
  const SMALL = /^(اللي|وش|مين|اسم|هذا|سنه|بعد|مشهور|مشهوره|لي|اسمه|تقريبا)$/, wordsOf = q => new Set(nq(q).split(' ').map(x => x.replace(/^(وال|بال|ال|و|ب)(?=..)/, '')).filter(x => x.length > 2 && !SMALL.test(x)));
  for (const [n, L] of QUIZ) { if (FROMTABLE.includes(n)) continue; const by = {};
    for (const l of L) for (const q of l) { const k = nq(q[1]); if (!/^[\d.,]+$/.test(k)) (by[k] ||= []).push({ q, w: wordsOf(q[0]), l }) }
    for (const g of Object.values(by)) for (const a of g) for (const b of g) { if (a === b || a.out || b.out || nq(a.q[0]) === nq(b.q[0])) continue; let both = 0; for (const x of a.w) if (b.w.has(x)) both++; if (both < 2 || both < Math.min(a.w.size, b.w.size)) continue;
      const x = DX.has(nq(a.q[0])) && !DX.has(nq(b.q[0])) ? b : a; x.out = 1; x.l.splice(x.l.indexOf(x.q), 1); DUPS.push(n + ': ' + a.q[0] + ' ~ ' + b.q[0]) } }
  for (const [n, L] of QUIZ) { // the hardest copy of a repeated question goes, except that "very easy" gives way to "easy"
    const seen = new Set; for (const t of [1, 0, 2, 3, 4]) { const out = []; for (const q of L[t]) { const k = nq(q[0]); if (!seen.has(k)) { seen.add(k); out.push(q) } } L[t] = KEEPMAX[n] ? out.slice(0, KEEPMAX[n]) : out } }
  let oc; for (const line of OLDX.trim().split('\n')) { if (line[0] === '#') { oc = line.slice(1); continue } const i = line.search(/=[^=]*\|/), [a, ...wrong] = line.slice(i + 1).split('|'); DX.set(nq(line.slice(0, i)), [a, ...wrong]) }
  const regs = REGIONS.trim().split('\n').map(x => x.split('|')), cap = {}; for (const q of get('عواصم')[1].flat()) { const m = q[0].match(/^وش عاصمة (.+?)؟/), n = q[0].match(/^أي دولة عاصمتها (.+?)؟/); if (m) cap[m[1]] = q[1]; if (n) cap[q[1]] ??= n[1] }
  const all = [...KINS.trim().split('\n').map(x => x.split('|')), ...regs, ...regs.map(g => g.map(c => cap[c]).filter(Boolean)).filter(g => g.length > 3)];
  for (const g of all) for (const x of g) { const k = nq(x); if (!KINOF.has(k)) KINOF.set(k, []); KINOF.get(k).push(g) } }
// Wrong choices written with the question, or names from the same circle as the answer. A one-word answer can mean two things
// (Victoria the lake or the falls), so its circle must also show up in the other answers of that section.
const closeOnes = (q, a, pool, mine = pool) => { const d = DX.get(nq(q)); if (d && nq(d[0]) === nq(a)) return d.slice(1); const k = nq(a), gs = KINOF.get(k); if (!gs) return []; const inQ = nq(q), one = !k.includes(' ');
 const count = (g, p) => g.filter(x => nq(x) !== k && p.has(nq(x))).length, near = gs.map(g => [g, count(g, mine) * 20 + count(g, pool)]).filter(x => !one || x[1]).sort((x, y) => y[1] - x[1]), ok = g => g.filter(x => { const n = nq(x); return n !== k && !inQ.includes(n) && !n.includes(k) && !k.includes(n) });
 if (!near.length) return []; const first = ok(near[0][0]); return first.length > 2 || !near[1] ? first : [...new Set([...first, ...ok(near[1][0])])] };
const POOLS = {}, poolOf = sec => POOLS[sec] ??= new Set(QUIZ.filter(c => !SECS[sec] || SECS[sec].includes(c[0])).flatMap(c => c[1].flat().map(q => nq(q[1])))), catPool = c => POOLS['c:' + c] ??= new Set((QUIZ.find(x => x[0] === c)?.[1] || []).flat().map(q => nq(q[1])));
