// ⏭ Skip intro: finds each show's intro by itself, by comparing its episodes.
// A tiny fingerprint of the picture (9×8 grey → 64 bits) is taken every second of the first 11 minutes of an episode.
// The same run of pictures, 12 s to 3 min long, showing up in two episodes of the same show = the intro.
//  - your series on this PC: both episodes are read ahead of time (ffmpeg), so the button is there from the first episode
//  - a show on a site: the fingerprints are taken while you watch, so it's learned after two episodes, then every
//    episode after that gets the button (it spots the intro live, even when the intro starts later in an episode)
// Kept in localStorage ("sb-intro"), never in your main data, so saving it never makes a video stutter.
(() => {
  const KEY = 'sb-intro', MAX_T = 660, MIN_LEN = 12, MAX_LEN = 200, NEAR = 8, MAX_SHOWS = 50, MAX_EPS = 3;
  let db = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } })();
  let saveT = null;
  const keep = () => { clearTimeout(saveT); saveT = setTimeout(() => {
    try {
      const shows = Object.entries(db).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
      if (shows.length > MAX_SHOWS) db = Object.fromEntries(shows.slice(0, MAX_SHOWS));
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {}
  }, 1500); };
  const ilog = (m) => { try { if (typeof pv !== 'undefined' && pv.log) pv.log(m); } catch {} };
  const showOf = (k) => (db[k] ||= { eps: {}, known: {}, at: Date.now() });

  // ---------- fingerprints ----------
  const pc = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; };
  const split = (h) => [parseInt(h.slice(0, 8), 16) >>> 0, parseInt(h.slice(8, 16), 16) >>> 0];
  const ham = (a, b) => pc((a[0] ^ b[0]) >>> 0) + pc((a[1] ^ b[1]) >>> 0);
  // 72 grey values (9 wide, 8 high) → { h: 16 hex chars, f: true when the picture is almost one colour (black screens) }
  function hashGrey(g) {
    let hi = 0, lo = 0, bit = 0, sum = 0, sq = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const on = g[y * 9 + x] < g[y * 9 + x + 1];
      if (bit < 32) hi = (hi << 1) | (on ? 1 : 0); else lo = (lo << 1) | (on ? 1 : 0);
      bit++;
    }
    for (const v of g) { sum += v; sq += v * v; }
    const n = g.length, sd = Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2));
    return { h: (hi >>> 0).toString(16).padStart(8, '0') + (lo >>> 0).toString(16).padStart(8, '0'), f: sd < 7 };
  }
  // an episode's samples: index = second, value = hex (or '-'+hex when flat), '' = no sample at that second
  const unpack = (arr) => { const out = []; (arr || []).forEach((v, t) => { if (v) out[t] = { h: split(v.replace(/^-/, '')), f: v[0] === '-' }; }); return out; };

  // ---------- the longest run of matching pictures between two sample lists, at one time shift ----------
  // a[t] / b[t] sparse arrays; returns { a0, a1, d } (b's times = a's - d) or null
  function bestRun(a, b, minLen = MIN_LEN, maxLen = MAX_LEN) {
    const aT = []; a.forEach((x, t) => { if (x) aT.push(t); });
    const bMax = b.length;
    if (aT.length < minLen || bMax < minLen) return null;
    let best = null;
    for (let d = -(bMax - 1); d <= aT[aT.length - 1]; d++) {
      let start = -1, last = -1, miss = 0, hits = 0, seen = 0, ex = 0, distinct = 0, prevH = null;
      const close = () => {
        if (start >= 0) {
          const len = last - start + 1;
          // the longest run wins; about as long but more pictures matching at the exact same second = the truer shift
          const bl = best ? best.a1 - best.a0 : 0;
          if (len >= minLen && len <= maxLen && hits >= (seen - miss) * 0.55 && distinct >= 4 && (!best || len > bl + 2 || (len >= bl - 2 && ex > best.ex))) best = { a0: start, a1: last + 1, d, hits, ex };
        }
        start = -1; last = -1; miss = 0; hits = 0; seen = 0; ex = 0; distinct = 0; prevH = null;
      };
      for (const t of aT) {
        const x = a[t], bt = t - d;
        if (bt < -1 || bt > bMax) { continue; }
        let ok = false;
        for (const o of [0, -1, 1]) { const y = b[bt + o]; if (y && !(x.f && y.f) && ham(x.h, y.h) <= NEAR) { ok = true; if (o === 0) ex++; break; } }
        if (start >= 0 || ok) seen++;
        if (ok) {
          if (start < 0) start = t;
          if (last >= 0 && t - last > 4) { close(); start = t; }
          last = t; hits++; miss = 0;
          if (!x.f && (!prevH || ham(prevH, x.h) > 12)) { distinct++; prevH = x.h; }
        } else if (start >= 0 && ++miss > 3) close();
      }
      close();
    }
    return best;
  }
  // where a known intro (its signature) sits in an episode's samples → [start, end] or null
  function locate(sig, samples, minHits) {
    const s = []; for (const [dt, v] of sig) s[dt] = { h: split(v.replace(/^-/, '')), f: v[0] === '-' };
    const len = sig.length ? sig[sig.length - 1][0] + 1 : 0;
    const r = bestRun(samples, s, Math.min(MIN_LEN, Math.max(4, minHits || 0)), MAX_LEN);
    if (!r) return null;
    // samples' time t ↔ signature time t - d → the intro started at d in the episode
    const start = r.d;
    if (!minHits && r.hits < Math.min(sig.length, samples.filter(Boolean).length) * 0.35) return null;
    return [Math.max(0, start), start + len];
  }

  // ---------- learning ----------
  function learn(showKey) {
    const sh = db[showKey]; if (!sh) return false;
    const eps = Object.entries(sh.eps).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    if (sh.intro) { // already known: place it in the episodes that don't have it yet
      let n = 0;
      for (const [ep, e] of eps) if (!sh.known[ep]) { const k = locate(sh.intro.sig, unpack(e.s)); if (k) { sh.known[ep] = k; n++; } }
      if (n) keep();
      return !!n;
    }
    for (let i = 0; i < eps.length; i++) for (let j = i + 1; j < eps.length; j++) {
      const A = unpack(eps[i][1].s), B = unpack(eps[j][1].s);
      const r = bestRun(A, B); if (!r) continue;
      const sig = []; for (let t = r.a0; t < r.a1; t++) if (eps[i][1].s[t]) sig.push([t - r.a0, eps[i][1].s[t]]);
      sh.intro = { sig, len: r.a1 - r.a0, at: Date.now() };
      sh.known[eps[i][0]] = [r.a0, r.a1];
      sh.known[eps[j][0]] = [r.a0 - r.d, r.a1 - r.d];
      ilog(`intro: learned "${showKey}" — ${r.a1 - r.a0}s (at ${r.a0}s in one episode, ${r.a0 - r.d}s in the other)`);
      for (const [ep, e] of eps) if (!sh.known[ep]) { const k = locate(sh.intro.sig, unpack(e.s)); if (k) sh.known[ep] = k; }
      keep();
      return true;
    }
    return false;
  }
  function addEpisode(showKey, ep, packed) {
    const sh = showOf(showKey); sh.at = Date.now();
    sh.eps[ep] = { s: packed, at: Date.now() };
    const list = Object.entries(sh.eps).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    for (const [k] of list.slice(sh.intro ? 2 : MAX_EPS)) if (k !== ep) delete sh.eps[k]; // once the intro is known, fewer are kept
    keep();
    return learn(showKey);
  }

  // ---------- live: samples taken while an episode plays (sites) ----------
  const live = new Map(); // showKey|ep → { s: [], last }
  function sample(showKey, ep, t, h, f) {
    if (!(t >= 0) || t > MAX_T || !h) return;
    const k = showKey + '|' + ep;
    let L = live.get(k); if (!L) { L = { s: [], at: Date.now() }; live.set(k, L); if (live.size > 6) live.delete(live.keys().next().value); }
    L.s[Math.round(t)] = (f ? '-' : '') + h; L.at = Date.now();
    const sh = db[showKey];
    if (sh?.intro && !sh.known[ep]) { // spot the intro as it plays: the last ~25 seconds against the intro's pictures
      const t0 = Math.max(0, Math.round(t) - 25), win = [];
      for (let i = t0; i <= Math.round(t); i++) if (L.s[i]) win[i] = { h: split(L.s[i].replace(/^-/, '')), f: L.s[i][0] === '-' };
      const got = locate(sh.intro.sig, win, 6);
      if (got && got[1] > t + 3) { sh.known[ep] = got; keep(); ilog(`intro: spotted live in "${showKey}" ${got[0]}–${got[1]}s`); }
    }
  }
  // the episode is done being sampled (passed 11 minutes, or you left it): keep it and learn from it
  function finish(showKey, ep) {
    const k = showKey + '|' + ep, L = live.get(k); live.delete(k);
    if (!L) return false;
    const n = L.s.filter(Boolean).length;
    if (n < 60) return false; // too little of it was watched to be useful
    return addEpisode(showKey, ep, Array.from(L.s, (v) => v || ''));
  }
  const intro = (showKey, ep) => { const k = db[showKey]?.known?.[ep]; return k ? { start: k[0], end: k[1] + 1 } : null; }; // +1 s: the last picture seen is up to a second before the intro really ends
  const has = (showKey) => !!db[showKey]?.intro;
  const hasEp = (showKey, ep) => !!db[showKey]?.eps?.[ep] || !!db[showKey]?.known?.[ep];
  const forget = (showKey) => { delete db[showKey]; keep(); };

  window.Intro = { hashGrey, sample, finish, addEpisode, intro, has, hasEp, learn, forget, MAX_T, _db: () => db };
})();
