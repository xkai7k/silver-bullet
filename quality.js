// Picture quality for whatever you watch: a site's player in any frame (main.js puts this in every one of them), and the
// videos on this PC (index.html loads it).
//  - best: the player is set to the highest quality it offers (many start low, or stay on "auto"). If the line can't keep
//    up it goes one step down, then back to the player's own choice. A quality you pick yourself is never touched.
//  - look: 0 off, 1 light, 2 strong. The picture is made sharper and its colours a little richer, on the graphics card.
//    It can't bring back what isn't in the file. If the PC starts losing frames because of it, it takes itself off.
// window.__sbQ(look, best, only): "only" = just this <video>. Answers { h, best, slow }.
(() => {
  if (window.__sbQ) return;
  const later = window.setTimeout.bind(window), NS = 'http://www.w3.org/2000/svg';
  let look = 0, best = 0, only = null, slow = false, n = 0;

  // ---------- the picture ----------
  // how much (a), and the colours: [contrast, saturation]
  const LOOK = { 1: { a: .7, c: 1.02, s: 1.06 }, 2: { a: 1.35, c: 1.05, s: 1.14 } };
  const made = new Map(); // video → what was put on it
  const el = (name, at) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); return e; };
  function off(v, m = made.get(v)) {
    if (!m) return; made.delete(v); m.ro.disconnect(); v.removeEventListener('resize', m.size); m.svg.remove();
    if (v.style.getPropertyValue('filter') === m.css) v.style.removeProperty('filter');
  }
  function dress(v) {
    let m = made.get(v);
    if (!m) {
      if (v.style.getPropertyValue('filter')) return; // the player has a look of its own (a brightness slider)
      const id = 'sbq' + (++n);
      // sharper = the picture + what a slight blur takes away from it. The blur is laid over the picture itself, so its
      // see-through edge doesn't draw a bright line around the video
      const blur = el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 1, result: 'b' }), mix = el('feComposite', { in: 'SourceGraphic', in2: 'f', operator: 'arithmetic', k1: 0, k2: 1, k3: 0, k4: 0 });
      const f = el('filter', { id, x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' });
      f.append(blur, el('feComposite', { in: 'b', in2: 'SourceGraphic', operator: 'over', result: 'f' }), mix);
      const svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); svg.style.cssText = 'position:absolute!important;width:0!important;height:0!important;pointer-events:none'; svg.append(f);
      m = { id, svg, w: 0, h: 0, css: '' };
      m.size = () => {
        const L = LOOK[look]; if (!L || !m.w || !v.videoWidth) return;
        const big = m.w >= 380 && m.h >= 200; // (a small preview is left alone)
        const s = Math.min(m.w / v.videoWidth, m.h / v.videoHeight); // how far the picture is stretched
        blur.setAttribute('stdDeviation', Math.min(2.4, Math.max(.5, .62 * s)).toFixed(2));
        const a = L.a * (s < .8 ? .45 : s < 1.15 ? .5 : 1); mix.setAttribute('k2', (1 + a).toFixed(2)); mix.setAttribute('k3', (-a).toFixed(2));
        const want = big ? `url("#${id}") contrast(${L.c}) saturate(${L.s})` : ''; if (want === m.want && v.style.getPropertyValue('filter') === m.css) return;
        m.want = want; if (want) v.style.setProperty('filter', want, 'important'); else v.style.removeProperty('filter'); m.css = v.style.getPropertyValue('filter');
      };
      m.ro = new ResizeObserver((e) => { const r = e[e.length - 1].contentRect; m.w = r.width; m.h = r.height; m.size(); }); // (told by the page, so it's never measured while it plays)
      made.set(v, m); v.addEventListener('resize', m.size); m.ro.observe(v);
    }
    const root = v.getRootNode(), home = root === document ? document.documentElement : root; if (m.svg.parentNode !== home) home.appendChild(m.svg);
    m.size();
  }
  const long = (v) => v.duration > 30; // (true for a live one too: Infinity)
  function videos() {
    if (only) return [only];
    let l = [...document.querySelectorAll('video')]; if (!l.length && window.__sbShadow) l = window.__sbShadow.filter((v) => v.isConnected); // (found by main.js inside a closed-off player)
    return l;
  }
  let drops = null; // frames shown / lost since the look went on
  function smooth(v) {
    if (slow || !made.has(v) || v.paused || document.hidden || !v.getVideoPlaybackQuality) return void (drops = null);
    const q = v.getVideoPlaybackQuality(); if (!drops || drops.v !== v || q.totalVideoFrames < drops.t) return void (drops = { v, t: q.totalVideoFrames, d: q.droppedVideoFrames, bad: 0 });
    const t = q.totalVideoFrames - drops.t, d = q.droppedVideoFrames - drops.d; if (t < 90) return;
    drops.bad = d / t > .25 ? drops.bad + 1 : 0; drops.t = q.totalVideoFrames; drops.d = q.droppedVideoFrames;
    if (drops.bad >= 3) { slow = true; for (const x of [...made.keys()]) off(x); console.debug('__sbq:slow'); }
  }

  // ---------- the highest quality ----------
  const NAMES = [[/4k|uhd|2160/i, 2160], [/2k|1440/i, 1440], [/full ?hd|fhd|1080/i, 1080], [/720|\bhd\b/i, 720], [/480|\bsd\b/i, 480], [/360/i, 360], [/240/i, 240], [/144/i, 144]];
  const high = (l) => { const t = String((l && typeof l === 'object' ? l.label ?? l.name : l) ?? ''); return Number(l?.height) || (NAMES.find(([re]) => re.test(t)) || [])[1] || 0; };
  const YT = { highres: 4320, hd2160: 2160, hd1440: 1440, hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
  let hls = null;
  function watchHls() { // hls.js: the player object isn't on the page, but it calls its own "trigger" all the time
    const P = window.Hls?.prototype; if (!P || P.__sb || typeof P.trigger !== 'function') return; const was = P.trigger;
    try { P.trigger = function () { hls = this; return was.apply(this, arguments); }; P.__sb = 1; } catch {}
  }
  // the player on this page, whichever it is: { key, list: [{ i, h, r }], now(), set(i), auto() }
  function player(v) {
    const yt = document.getElementById('movie_player');
    if (yt?.getAvailableQualityLevels && yt.setPlaybackQualityRange) {
      const l = yt.getAvailableQualityLevels() || []; let id = ''; try { id = yt.getVideoData().video_id; } catch {}
      return { key: 'yt' + id, list: l.filter((x) => YT[x] && YT[x] <= 2160).map((x) => ({ i: x, h: YT[x], r: YT[x] })), set: (i) => yt.setPlaybackQualityRange(i, i), auto: () => yt.setPlaybackQualityRange('auto', 'auto') };
    }
    if (typeof window.jwplayer === 'function') {
      const p = window.jwplayer(), l = p?.getQualityLevels?.();
      if (l?.length) { const a = l.findIndex((x) => /auto|تلقائ/i.test(x.label || '')); let k = ''; try { k = p.getPlaylistItem?.()?.file || ''; } catch {}
        return { key: 'jw' + k + l.length, list: l.map((x, i) => ({ i, h: high(x), r: high(x) * 1e4 + (x.bitrate || 0) / 1e3 })).filter((x) => x.i !== a && x.h), now: () => p.getCurrentQuality(), set: (i) => p.setCurrentQuality(i), auto: () => p.setCurrentQuality(Math.max(0, a)) }; }
    }
    watchHls();
    if (hls?.media === v && hls.levels?.length) {
      const h = hls; return { key: 'hls' + h.url, list: h.levels.map((x, i) => ({ i, h: x.height || high(x), r: (x.height || 0) * 1e4 + (x.bitrate || 0) / 1e3 })), now: () => h.manualLevel, set: (i) => { h.autoLevelCapping = -1; h.nextLevel = i; }, auto: () => { h.nextLevel = -1; } };
    }
    if (window.videojs) {
      const p = (window.videojs.getAllPlayers?.() || Object.values(window.videojs.players || {})).find((x) => x && x.el?.()?.contains(v)), q = p?.qualityLevels?.();
      if (q?.length) { const each = (f) => { for (let i = 0; i < q.length; i++) q[i].enabled = f(i); }, l = [...Array(q.length)].map((_, i) => ({ i, h: q[i].height || 0, r: (q[i].height || 0) * 1e4 + (q[i].bitrate || 0) / 1e3 }));
        return { key: 'vjs' + p.currentSrc(), list: l, now: () => { const on = l.filter((x) => q[x.i].enabled); return on.length === 1 ? on[0].i : -1; }, set: (i) => each((x) => x === i), auto: () => each(() => true) }; }
    }
    const pl = v.plyr, o = pl?.options?.quality;
    if (Array.isArray(o) && o.length) return { key: 'plyr' + location.href, list: o.filter((x) => Number(x) > 0).map((x) => ({ i: x, h: Number(x), r: Number(x) })), now: () => pl.quality, set: (i) => { pl.quality = i; }, auto: () => { if (o.includes(0)) pl.quality = 0; } };
    return null;
  }
  let Q = {}; // what was done with this video: { key, i, at, seen, steps, over }
  let waitAt = 0, seekAt = 0, lost = []; // stops while it loads: [when it went on, how long it was]
  // what this line could carry on this site lately: the next episode starts there, instead of stopping all over again
  const CAP = 'sbqCap', cap = () => { try { const c = JSON.parse(localStorage.getItem(CAP)); return c && Date.now() - c.at < 6 * 36e5 ? c.h : 1e9; } catch { return 1e9; } };
  const hooked = new WeakSet();
  function hook(v) {
    if (hooked.has(v)) return; hooked.add(v);
    v.addEventListener('seeking', () => { seekAt = Date.now(); }); v.addEventListener('playing', () => { if (waitAt) lost.push([Date.now(), Date.now() - waitAt]); waitAt = 0; });
    v.addEventListener('waiting', () => { if (Date.now() - seekAt > 4000 && v.currentTime > 0) waitAt ||= Date.now(); });
  }
  function pick(v) {
    let p = null; try { p = player(v); } catch {} if (!p || p.list.length < 2) return;
    hook(v); const l = p.list.sort((a, b) => b.r - a.r);
    if (Q.key !== p.key) { Q = { key: p.key, i: null, at: 0, steps: 0 }; lost = []; waitAt = 0; }
    if (Q.over) return;
    const set = (x) => { Q.i = x.i; Q.h = x.h; Q.at = Date.now(); Q.seen = false; lost = []; waitAt = 0; try { p.set(x.i); } catch { Q.over = 1; } };
    if (Q.i === null) { const c = cap(); return set(l.find((x) => x.h <= c) || l[l.length - 1]); }
    if (p.now) { let c; try { c = p.now(); } catch {} if (c === Q.i) Q.seen = true; else if (Q.seen) { Q.over = 1; return; } } // you chose another one: it's yours now
    // too heavy for the line: more than 7 seconds of waiting in the last minute, or it never starts
    const now = Date.now(); lost = lost.filter(([t]) => now - t < 60000);
    const first = !v.paused && !v.ended && v.readyState < 3 && !waitAt && now - Math.max(seekAt, Q.at) > 12000;
    if (!first && lost.reduce((a, x) => a + x[1], waitAt ? now - waitAt : 0) < 7000) return;
    const next = l[l.findIndex((x) => x.i === Q.i) + 1];
    if (next) try { localStorage.setItem(CAP, JSON.stringify({ h: next.h, at: now })); } catch {}
    if (Q.steps++ < 2 && next) return set(next);
    Q.over = 1; try { p.auto(); } catch {}
  }

  function tick() {
    const l = videos(), v = l.filter(long).sort((a, b) => (b.paused ? 0 : 1e6) + b.duration % 1e5 - ((a.paused ? 0 : 1e6) + a.duration % 1e5))[0];
    for (const x of [...made.keys()]) if (!look || slow || !x.isConnected || (x !== v && !l.includes(x))) off(x);
    if (!v) return;
    if (look && !slow) { dress(v); smooth(v); }
    if (best && !only) pick(v);
  }
  const loop = () => { try { if (Date.now() - (window.__sbMv || 0) > 500) tick(); } catch {} if (look || best) later(loop, 2000); else on = false; }; // (not while the mouse is on the player's bar)
  let on = false;
  window.__sbQ = (a, b, o) => {
    const was = look; look = Number(a) || 0; best = b ? 1 : 0; if (o !== undefined) only = o; if (was !== look) slow = false;
    if (was !== look) { try { tick(); } catch {} }
    if (!on && (look || best)) { on = true; loop(); }
    const v = videos().filter(long)[0]; return { h: v ? Math.min(v.videoHeight, v.videoWidth) : 0, best: Q.h || 0, slow };
  };
})();
