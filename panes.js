// Sizes you choose with the mouse, like the edge of a window: put it on the line between two parts and drag. One gets bigger, the other smaller.
//  - songs page (and its own window): your lists | the songs | what's playing. Your lists pulled very narrow = pictures only
//  - the songs panel: its left edge.  - home: under the pages, and between "كمّل من وين وقفت" and "آخر ما فتحت"
//  - watch: the big card and the others.  - calendar: the month and its side.  - games and programs: the corner of any cover makes all of them bigger or smaller
// Double click = back to how it was. Kept in data.settings.panes. One bar that moves to wherever the mouse is near a line, so pages can be drawn again freely.
(() => {
  const S = () => ((data.settings ||= {}).panes ||= {}), html = document.documentElement, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ready = () => typeof data !== 'undefined' && !!data?.settings;
  let hot = null, drag = null, told = false;

  // ---- where the lines of a grid are: [{ x, gap }], from its start side to its end side ----
  function lines(el) {
    const cs = el.ownerDocument.defaultView.getComputedStyle(el), cols = cs.gridTemplateColumns.split(' ').map(parseFloat).filter((n) => !Number.isNaN(n)), gap = parseFloat(cs.columnGap) || 0, rtl = cs.direction === 'rtl', r = el.getBoundingClientRect();
    const k = el.offsetWidth ? r.width / el.offsetWidth : 1, pad = parseFloat(rtl ? cs.paddingRight : cs.paddingLeft) + parseFloat(rtl ? cs.borderRightWidth : cs.borderLeftWidth); let p = pad; const at = [];
    for (let i = 0; i < cols.length - 1; i++) { p += cols[i]; at.push({ i, gap, x: rtl ? r.right - (p + gap / 2) * k : r.left + (p + gap / 2) * k }); p += gap; }
    return { cols, gap, rtl, at, sum: cols.reduce((a, b) => a + b, 0) };
  }

  // ---- the songs page: sizes are per look, and per window (the app, or the songs' own one) ----
  const tnKey = (t) => 'tn:' + (t.dataset.skin || '') + (t.ownerDocument === document ? '' : ':pop'), tnOk = (t) => t.isConnected && !t.matches('.side, .big') && t.offsetWidth > 800;
  function tnFit(t) {
    if (!t) return; t.style.gridTemplateColumns = ''; t.classList.remove('nav-mini'); if (!ready() || !tnOk(t)) return; const v = S()[tnKey(t)]; if (!v) return;
    const g = lines(t), c = g.cols, three = c.length === 3; if (c.length < 2 || c.some((x) => x < 1)) return; let nav = three ? c[0] : 0, now = c[c.length - 1];
    if (three && c[0] > 110 && v.nav) nav = v.nav < 150 ? 66 : v.nav; if (v.now) now = v.now;
    now = clamp(now, 236, Math.max(236, g.sum - nav - 340)); if (nav > 66) nav = clamp(nav, 150, Math.max(150, Math.min(460, g.sum - now - 340)));
    t.classList.toggle('nav-mini', three && c[0] > 110 && nav === 66); t.style.gridTemplateColumns = (three ? nav + 'px ' : '') + `minmax(0, 1fr) ${now}px`;
  }
  const tn = () => document.querySelector('.tn') || window.POP?.q('.tn');
  { let seen = null, ro = null, q = 0; const later = () => { if (q || drag) return; q = requestAnimationFrame(() => { q = 0; tnFit(tn()); }); };
    // (the look, the window or its size changed; its own column widths are not watched, so it never answers itself)
    let key = ''; setInterval(() => { if (!ready()) return; const t = tn(); if (!t) return; const k = [tnKey(t), t.offsetWidth, t.matches('.side'), t.matches('.big'), t.isConnected].join(); if (t !== seen || k !== key) { seen = t; key = k; later(); } }, 400);
    window.addEventListener('resize', later); }

  // ---- everything else: a value on the page, read by the few lines of CSS at the end of style.css ----
  const VARS = { home: 'fr', wnow: 'fr', cal: 'fr', shelf: 'px', panel: 'px' };
  function put() {
    if (!ready()) return; for (const k in VARS) { const v = S()[k]; html.classList.toggle('p-' + k, v != null); if (v == null) html.style.removeProperty('--p-' + k); else html.style.setProperty('--p-' + k, VARS[k] === 'px' ? v + 'px' : `minmax(0, ${v}fr) minmax(0, ${(1 - v).toFixed(3)}fr)`); }
  }

  // ---- how big the covers are: the same on every page of games, its own for each other page ----
  const tileKey = () => 'tiles:' + (typeof currentPageId === 'undefined' ? '' : currentPageId || '');
  function tilesFit() {
    if (!ready()) return; const k = S()[tileKey()], all = document.querySelectorAll('#view .tiles'); for (const t of all) if (t.style.gridTemplateColumns) t.style.gridTemplateColumns = ''; if (!k || k === 1) return;
    const n = [...all].map((t) => { const g = lines(t); return g.cols.length ? Math.max(2, Math.round((t.clientWidth + g.gap) / (g.cols[0] * k + g.gap))) : 0; }); // (all measured first, then all changed)
    all.forEach((t, i) => { if (n[i]) t.style.gridTemplateColumns = `repeat(${n[i]}, minmax(0, 1fr))`; });
  }
  { let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; tilesFit(); }); }; const v = document.getElementById('view'); if (v) new MutationObserver((l) => { if (l.some((m) => [...m.addedNodes].some((x) => x.nodeType === 1 && (x.matches('.tiles') || x.querySelector?.('.tiles'))))) tilesFit(); }).observe(v, { childList: true, subtree: true }); window.addEventListener('resize', later); }

  // ---- is the mouse on a line? ----
  function find(e) {
    const el = e.target; if (!el?.closest || el.closest('dialog, #webWrap, input[type="range"]')) return null; const x = e.clientX, y = e.clientY, D = el.ownerDocument;
    const col = (box, kind, top, bottom, of) => { const g = lines(box); if (g.cols.length < 2) return null; for (const a of g.at) { const w = clamp(a.gap, 8, 16); if (Math.abs(x - a.x) <= w / 2 + 1 && y > top && y < bottom) return { kind, box, i: a.i, of, x: a.x - w / 2, y: top, w, h: bottom - top, cur: 'col-resize', D }; } return null; };
    const t = el.closest('.tn'); if (t) { if (t.closest('#tnPanel')) return edge(el, x, D); if (!tnOk(t)) return null; const r = t.querySelector('.tn-body').getBoundingClientRect(), h = col(t, 'tn', r.top, r.bottom); return h && lines(t).cols.length === 3 && h.i === 0 && lines(t).cols[0] < 110 && !t.classList.contains('nav-mini') ? null : h; }
    if (el.closest('#tnPanel')) return edge(el, x, D);
    for (const [s, k] of [['.home-low', 'home'], ['.w-now', 'wnow'], ['.cal', 'cal']]) { const b = el.closest(s); if (b) { const r = b.getBoundingClientRect(), h = col(b, 'fr', r.top, r.bottom, k); if (h) return h; } }
    const sh = document.body.classList.contains('home') && document.getElementById('shelfTrack'); if (sh) { const r = sh.getBoundingClientRect(); if (y > r.bottom + 1 && y < r.bottom + 13 && x > r.left && x < r.right) return { kind: 'shelf', box: sh, x: r.left, y: r.bottom + 2, w: r.width, h: 10, cur: 'row-resize', D }; }
    const c = el.closest('#view .tiles > .tile .cover'); if (c) { const r = c.getBoundingClientRect(), rtl = html.dir === 'rtl', cx = rtl ? r.left : r.right; if (Math.abs(x - cx) < 20 && r.bottom - y < 20) return { kind: 'tile', box: c, rtl, x: rtl ? r.left : r.right - 20, y: r.bottom - 20, w: 20, h: 20, cur: rtl ? 'nesw-resize' : 'nwse-resize', D }; }
    return null;
  }
  function edge(el, x, D) { const p = el.closest('#tnPanel'), r = p.getBoundingClientRect(); return x - r.left < 7 ? { kind: 'panel', box: p, x: r.left - 2, y: r.top + 20, w: 9, h: r.height - 40, cur: 'col-resize', D } : null; }

  // ---- the bar itself ----
  const bars = new WeakMap(); function bar(D) {
    let b = bars.get(D); if (b?.isConnected) return b; b = D.createElement('div'); b.className = 'pane-bar'; b.hidden = true; b.title = 'اسحب عشان تغيّر الحجم. ضغطتين ترجّعه زي أول'; D.body.append(b); bars.set(D, b);
    b.addEventListener('pointerleave', () => { if (!drag) hide(); }); b.addEventListener('pointerdown', start); b.addEventListener('pointermove', move); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    b.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); reset(b.of); }); b.addEventListener('wheel', () => hide(), { passive: true }); for (const ev of ['click', 'contextmenu']) b.addEventListener(ev, (e) => { e.stopPropagation(); e.preventDefault(); }); return b;
  }
  function place(h) { const b = bar(h.D); b.hidden = false; b.of = h; b.className = 'pane-bar k-' + h.kind + (drag ? ' on' : '') + (h.rtl ? ' rtl' : ''); b.style.cssText = `left:${h.x}px;top:${h.y}px;width:${h.w}px;height:${h.h}px;cursor:${h.cur}`; }
  function hide() { if (hot) { bar(hot.D).hidden = true; hot = null; } }
  function over(e) {
    if (drag || !ready() || e.buttons || e.pointerType === 'touch' || e.target?.classList?.contains('pane-bar')) return; const h = find(e); if (!h) return hide(); hot = h; place(h);
    if (!told && h.kind !== 'tile' && !S().told) { told = true; S().told = 1; save(); toast('اسحب الحد عشان تكبّر أو تصغّر، وضغطتين ترجّعه زي أول', 6000); }
  }
  document.addEventListener('pointermove', over, { passive: true }); const pops = new WeakSet(); setInterval(() => { const w = window.POP?.win('songs'); if (w && !pops.has(w.document)) { pops.add(w.document); w.document.addEventListener('pointermove', over, { passive: true }); } }, 1000);

  function start(e) {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); const h = e.currentTarget.of; if (!h) return; drag = { h, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, b: e.currentTarget };
    if (h.kind === 'tn' || h.kind === 'fr') drag.g = lines(h.box); if (h.kind === 'shelf' || h.kind === 'panel') { const r = h.box.getBoundingClientRect(); drag.size = h.kind === 'shelf' ? r.height : r.width; } if (h.kind === 'tile') { drag.w = h.box.getBoundingClientRect().width; drag.k = S()[tileKey()] || 1; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} h.D.documentElement.classList.add('pane-drag'); h.D.documentElement.style.setProperty('--pane-cur', h.cur);
  }
  let raf = 0, last = null; function move(e) { if (!drag) return; last = { x: e.clientX, y: e.clientY }; if (!drag.moved && Math.hypot(last.x - drag.x, last.y - drag.y) < 3) return; drag.moved = true; if (!raf) raf = requestAnimationFrame(step); }
  function step() {
    raf = 0; if (!drag) return; const { h, g } = drag, P = S(), dx = last.x - drag.x, dy = last.y - drag.y;
    if (h.kind === 'tn') { const key = tnKey(h.box), v = { ...(P[key] || {}) }, d = g.rtl ? -dx : dx, n = g.cols.length; if (n === 3 && h.i === 0) v.nav = Math.round(clamp(g.cols[0] + d, 66, 460)); else v.now = Math.round(clamp(g.cols[n - 1] - d, 236, g.sum * 0.6)); P[key] = v; h.box.style.gridTemplateColumns = ''; tnFit(h.box); const a = lines(h.box).at[h.i]; if (a) h.x = a.x - h.w / 2; }
    else if (h.kind === 'fr') { const d = g.rtl ? -dx : dx, lim = h.of === 'cal' ? [0.5, 0.86] : h.of === 'home' ? [0.32, 0.68] : [0.3, 0.76]; P[h.of] = Number(clamp((g.cols[0] + d) / g.sum, ...lim).toFixed(3)); put(); const a = lines(h.box).at[h.i]; if (a) h.x = a.x - h.w / 2; }
    else if (h.kind === 'shelf') { P.shelf = Math.round(clamp(drag.size + dy, 96, innerHeight * 0.36)); put(); h.y = h.box.getBoundingClientRect().bottom + 2; }
    else if (h.kind === 'panel') { P.panel = Math.round(clamp(drag.size - dx, 380, Math.min(1000, innerWidth - 80))); put(); h.x = h.box.getBoundingClientRect().left - 2; }
    else if (h.kind === 'tile') { const k = Number(clamp(drag.k * (drag.w + (h.rtl ? -dx : dx)) / drag.w, 0.5, 2.4).toFixed(2)); if (k !== P[tileKey()]) { P[tileKey()] = k; tilesFit(); } h.x = last.x - 10; h.y = last.y - 10; }
    place(h);
  }
  function end(e) {
    if (!drag) return; const { h, moved, b } = drag; cancelAnimationFrame(raf); if (raf && moved) step(); raf = 0; drag = null; h.D.documentElement.classList.remove('pane-drag'); try { b.releasePointerCapture(e.pointerId); } catch {}
    if (moved) { save(); window.dispatchEvent(new Event('resize')); hide(); } else if (h.kind === 'tile' && e.type === 'pointerup') { clearTimeout(end.t); end.t = setTimeout(() => h.box.isConnected && h.box.click(), 260); } // (only a click on the cover: the game opens as always)
  }
  function reset(h) { if (!h || !ready()) return; clearTimeout(end.t); const P = S(); if (h.kind === 'tn') { const k = tnKey(h.box), v = { ...(P[k] || {}) }; delete v[lines(h.box).cols.length === 3 && h.i === 0 ? 'nav' : 'now']; P[k] = v; tnFit(h.box); } else { delete P[h.kind === 'fr' ? h.of : h.kind === 'tile' ? tileKey() : h.kind]; put(); tilesFit(); } save(); hide(); window.dispatchEvent(new Event('resize')); }

  window.Panes = { put, fit: () => { put(); tilesFit(); tnFit(tn()); }, any: () => Object.keys(S()).some((k) => k !== 'told'), clear() { data.settings.panes = { told: 1 }; save(); Panes.fit(); window.dispatchEvent(new Event('resize')); } };
  const w = setInterval(() => { if (!ready()) return; clearInterval(w); Panes.fit(); const b = document.getElementById('setPanes'); if (b) b.onclick = () => { Panes.clear(); toast('رجعت كل المقاسات زي أول'); }; }, 300);
})();
