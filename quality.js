// Picture quality for whatever you watch: a site's player in any frame (main.js puts this in every one of them), and the
// videos on this PC (index.html loads it).
//  - best: the player is set to the highest quality it offers (many start low, or stay on "auto"). If the line can't keep
//    up it goes one step down, then back to the player's own choice. A quality you pick yourself is never touched.
//  - look: 0 off, 4 just the colours, 1 sharper (light), 2 sharper (strong), 3 sharper + depth. It can't bring back what isn't
//    in the file.
//  - budget: how many pixels each part may cover on this PC: [, colours, sharper, depth]. main.js reads it off the PC
//    (__sbQtest, at the end). Over it only the lighter part stays: some PCs put the picture together with the processor, and
//    there sharpening a full 1440p screen left 5 pictures a second of 24. What turns out too heavy while you watch is
//    noticed in a few seconds and told to main.js, which remembers it.
// window.__sbQ(look, best, only, budget): "only" = just this <video>. Answers { h, best }.
(() => {
  if (window.__sbQ) return;
  const later = window.setTimeout.bind(window), NS = 'http://www.w3.org/2000/svg';
  let look = 0, best = 0, only = null, budget = [0, 1e9, 1e9, 1e9], testing = false, n = 0;

  // ---------- the picture ----------
  // a: how much sharper, c + s: the colours (contrast, saturation), d: how much depth, top: the heaviest part it needs
  const LOOK = { 1: { a: .7, c: 1.02, s: 1.06, top: 2 }, 2: { a: 1.35, c: 1.05, s: 1.14, top: 2 }, 3: { a: 1.35, c: 1.04, s: 1.12, d: .22, top: 3 }, 4: { a: 0, c: 1.04, s: 1.12, top: 1 } };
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
      const blur = el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 1, result: 'b' }), mix = el('feComposite', { in: 'SourceGraphic', in2: 'f', operator: 'arithmetic', k1: 0, k2: 1, k3: 0, k4: 0, result: 'm' });
      // depth = the same with a wide blur: light and dark areas stand apart
      const wide = el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 12, result: 'w' }), deep = [wide, el('feComposite', { in: 'w', in2: 'SourceGraphic', operator: 'over', result: 'g' }), el('feComposite', { in: 'm', in2: 'g', operator: 'arithmetic', k1: 0, k2: 1 + LOOK[3].d, k3: -LOOK[3].d, k4: 0 })];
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
        const px = Math.round(m.w * m.h * (window.devicePixelRatio || 1) ** 2); if (px !== m.px) { m.px = px; later(() => smooth(v).catch(() => {}), 50); } m.part = !big ? 0 : Math.min(m.max ?? 3, L.top); while (m.part && px > budget[m.part]) m.part--; // 3 depth, 2 sharper, 1 the colours, 0 nothing
        if (m.part === 3) { if (!wide.parentNode) f.append(...deep); wide.setAttribute('stdDeviation', Math.max(4, m.h * .022).toFixed(1)); } else if (wide.parentNode) for (const x of deep) x.remove();
        const want = m.part ? `${m.part > 1 ? `url("#${id}") ` : ''}contrast(${L.c}) saturate(${L.s})` : ''; if (want === m.want && v.style.getPropertyValue('filter') === m.css) return;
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
  // is it too much for this PC? Counted: how many of the video's pictures really reached the screen, for about a second
  const shown = (v, m, ms = 1500) => new Promise((ok) => {
    const px = m.px, q0 = v.getVideoPlaybackQuality().totalVideoFrames, end = performance.now() + ms; let n = 0, on = true;
    const each = () => { n++; if (on) v.requestVideoFrameCallback(each); }; v.requestVideoFrameCallback(each);
    const look = () => { if (performance.now() < end) return later(look, 100); on = false; const t = v.getVideoPlaybackQuality().totalVideoFrames - q0; ok(v.paused || document.hidden || m.px !== px || t < 8 || made.get(v) !== m ? null : n / t); }; later(look, 100);
  });
  const nap = (ms) => new Promise((r) => later(r, ms)), tell = (px, part) => (window.__sbqTell ? window.__sbqTell(px, part) : console.debug(`__sbq:heavy:${px}:${part}`));
  async function smooth(v) {
    const m = made.get(v); if (testing || !m?.part || m.busy || v.paused || v.seeking || v.readyState < 3 || document.hidden || !v.requestVideoFrameCallback) return;
    const key = m.px + '|' + m.part + '|' + look; if (m.fine === key && Date.now() - m.at < 30000) return; m.busy = true; const px0 = m.px;
    try {
      await nap(300); let was = await shown(v, m, 900); if (was === null) return; if (was < .93 && was > .6) { was = await shown(v, m); if (was === null) return; } // (twice, unless it's plain: a hiccup isn't it)
      if (was >= .93) return void (m.fine = key, m.at = Date.now());
      const from = m.part, px = m.px; for (let part = from - 1; part >= 0; part--) { // lighter, until it runs well
        m.max = part; m.size(); await nap(300); const now = await shown(v, m); if (now === null) return void (m.max = undefined, m.size());
        if (now >= .93 || (!part && now > was + .1)) { for (let p = from; p > part; p--) { budget[p] = Math.min(budget[p], Math.floor(px * .9)); tell(px, p); } m.max = undefined; m.size(); return; }
      }
      m.max = undefined; m.fine = m.px + '|' + from + '|' + look; m.at = Date.now() + 3e5; m.size(); // it's just as slow without it: something else, so it stays
    } finally { m.busy = false; if (m.px !== px0) later(() => smooth(v).catch(() => {}), 50); }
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
    if (Q.i === null) { const c = best === 2 ? Math.min(720, cap()) : cap(); return set(l.find((x) => x.h <= c) || l[l.length - 1]); }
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
    for (const x of [...made.keys()]) if (!look || !x.isConnected || (x !== v && !l.includes(x))) off(x);
    if (!v) return;
    if (look) { dress(v); smooth(v).catch(() => {}); }
    if (best && !only) pick(v);
  }
  const loop = () => { try { if (Date.now() - (window.__sbMv || 0) > 500) tick(); } catch {} if (look || best) later(loop, 2000); else on = false; }; // (not while the mouse is on the player's bar)
  let on = false;
  window.__sbQ = (a, b, o, c) => {
    const was = look + '|' + budget; look = Number(a) || 0; { const n = Number(b) || 0; if (n !== best && best) Q = {}; best = n; } if (o !== undefined) only = o; if (Array.isArray(c)) budget = c.slice(0, 4);
    if (was !== look + '|' + budget) { try { tick(); } catch {} }
    if (!on && (look || best)) { on = true; loop(); }
    const v = videos().filter(long)[0]; return { h: v ? Math.min(v.videoHeight, v.videoWidth) : 0, best: Q.h || 0 };
  };

  // How much of it this PC manages: tried for real, in an empty window as big as the screen (main.js opens it). A moving
  // picture is played there with each part on it, and the pictures a second are counted. What's too heavy for the whole screen
  // is tried on less and less of it. Answers { base, fps, max } (max = the budget)
  window.__sbQtest = async () => {
    testing = true; const c = document.createElement('canvas'), a = document.createElement('canvas'), W = a.width = c.width = 1280, H = c.height = 720; a.height = H + 80;
    const x = c.getContext('2d'), y = a.getContext('2d'), g = y.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#123'); g.addColorStop(.5, '#a86'); g.addColorStop(1, '#324'); y.fillStyle = g; y.fillRect(0, 0, W, H + 80);
    for (let i = 0; i < 1500; i++) { y.fillStyle = `hsl(${i * 37 % 360} 45% ${20 + i % 50}%)`; y.fillRect(i * 97 % W, i * 61 % (H + 80), 6 + i % 40, 4 + i % 23); }
    const v = document.createElement('video'); v.muted = true; v.style.cssText = 'position:fixed;left:0;top:0;object-fit:fill'; let live = true, n = 0;
    const each = () => { if (!live) return; n++; x.drawImage(a, 0, -(n * 3 % 80)); requestAnimationFrame(each); }; each(); v.srcObject = c.captureStream(); document.body.append(v); await v.play();
    const nap = (ms) => new Promise((r) => later(r, ms)), full = Math.round(innerWidth * innerHeight * devicePixelRatio ** 2), fps = [];
    const run = async (part, size) => { // pictures a second with this part on, over this much of the screen
      const k = Math.sqrt(size); v.style.width = innerWidth * k + 'px'; v.style.height = innerHeight * k + 'px'; for (const o of made.keys()) off(o);
      budget = [0, 1e12, 1e12, 1e12]; look = [0, 4, 2, 3][part]; only = v; if (part) dress(v); await nap(260); const n0 = n, t = performance.now(); await nap(650); const r = Math.round((n - n0) / (performance.now() - t) * 1000); fps.push([part, size, r]); return r;
    };
    const base = Math.max(await run(0, 1), await run(0, 1)), want = Math.min(42, base * .88), max = [0, 0, 0, 0]; let from = 0; const sizes = [1, .6, .35, .2];
    if (base >= 24) for (let p = 1; p < 4 && from < sizes.length; p++) for (; from < sizes.length; from++) { // (a heavier part is never tried on more than the lighter one managed)
      const z = sizes[from]; if (await run(p, z) >= want || await run(p, z) >= want) { max[p] = from ? Math.round(full * z * 1.05) : 1e9; break; }
    }
    live = false; for (const o of made.keys()) off(o); v.remove(); look = 0; only = null; testing = false; return { base, fps, max };
  };
})();
