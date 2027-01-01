// Part of the app out in a window of its own: a real one, with its own buttons, that you drag by the top, snap to a side or take to
// another screen. It's the same page moved over (window.open gives a window this page can reach), so everything in it goes on working.
(() => {
  let held = false; const wins = new Map(); // name → { win, el, home: where it came from, closed }
  const sync = () => { for (const p of wins.values()) { const b = p.win.document.body, m = document.body; b.className = [...m.classList].filter((c) => !/^(home|web-on|wv-full|sb-rest|sb-rest-watch|bg-rest|drawer-open|afk)$/.test(c)).join(' ') + ' pop-win pop-' + p.name + (p.full ? ' wv-full' : ''); b.style.cssText = m.style.cssText; for (const k of Object.keys(m.dataset)) b.dataset[k] = m.dataset[k]; p.win.document.documentElement.style.cssText = document.documentElement.style.cssText; } };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] }); new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
  new MutationObserver((l) => { for (const m of l) for (const s of m.addedNodes) if (/^(LINK|STYLE)$/.test(s.nodeName)) for (const p of wins.values()) { const c = p.win.document.importNode(s, true); if (c.href) c.href = s.href; p.win.document.head.append(c); } }).observe(document.head, { childList: true }); // (a font that loads later)
  const POP = window.POP = {
    has: (n) => wins.has(n), any: () => wins.size > 0, win: (n) => wins.get(n)?.win, q: (s) => { for (const p of wins.values()) { const x = p.win.document.querySelector(s); if (x) return x; } return null; }, qa: (s) => [...wins.values()].flatMap((p) => [...p.win.document.querySelectorAll(s)]),
    // the document a click came from, or the window in front: menus and messages show there
    doc: (e) => e?.target?.ownerDocument || [...wins.values()].find((p) => p.win.document.hasFocus())?.win.document || document,
    open(name, el, o = {}) {
      if (wins.has(name)) { pv.popFocus(name); return POP.win(name); }
      const w = window.open('about:blank', 'sb-pop-' + name); if (!w) return null;
      const d = w.document, H = document.documentElement; d.documentElement.lang = H.lang; d.documentElement.dir = H.dir; d.title = o.title || 'Silver Bullet';
      for (const s of document.querySelectorAll('link[rel="stylesheet"], style')) { const c = d.importNode(s, true); if (c.href) c.href = s.href; d.head.append(c); }
      const p = { name, win: w, el, home: [el.parentNode, el.nextSibling], closed: o.closed }; wins.set(name, p); d.body.append(el); sync();
      d.addEventListener('click', (e) => { if (typeof ctx !== 'undefined' && !ctx.contains(e.target)) hideCtx(); }); if (o.key) w.addEventListener('keydown', o.key);
      d.addEventListener('pointermove', (e) => { if (held && !e.buttons) { held = false; pv.popFollow('', false); } }); // (let go over the new window)
      w.addEventListener('beforeunload', () => POP.done(name, true)); if (!held) pv.popFocus(name); return w;
    },
    // back to its place in the page. byX: you closed the window itself
    done(name, byX) {
      const p = wins.get(name); if (!p) return; wins.delete(name); for (const x of [typeof ctx !== 'undefined' && ctx, typeof toastEl !== 'undefined' && toastEl]) if (x && x.ownerDocument === p.win.document) document.body.append(x);
      const [dad, next] = p.home; if (dad) dad.insertBefore(p.el, next && next.parentNode === dad ? next : null); else p.el.remove(); p.closed?.(!!byX); if (!byX) try { p.win.close(); } catch {}
    },
    full(name, on) { const p = wins.get(name); if (!p) return; p.full = !!on; sync(); pv.popFull(name, !!on); },
    // held by its top bar and pulled out: a window comes off under the mouse, and follows it until you let go
    grab(bar, start) {
      bar.addEventListener('pointerdown', (e) => {
        if (e.button || e.target.closest('button, input, label, a, .seg, .chip') || bar.ownerDocument !== document) return; const x = e.screenX, y = e.screenY; let out = false;
        const move = (m) => { if (!m.buttons) return up(); if (out || Math.hypot(m.screenX - x, m.screenY - y) < 26) return; out = held = true; const n = start(); if (n) { pv.popFollow(n, true); try { document.documentElement.setPointerCapture(e.pointerId); } catch {} } else up(); }, up = () => { window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); if (out && held) { held = false; pv.popFollow('', false); } };
        window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
      });
    },
  };
})();
