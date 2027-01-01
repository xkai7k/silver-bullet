// Inside Silver Bullet (and on the phones that join it) the rooms run over the PC itself: no internet, nothing between the phones and the
// screen. On claude.ai the page keeps the rooms it has there. Same four calls either way: join, onPeers, presence, leave.
(() => {
  const q = new URLSearchParams(location.search), k = q.get('k'), port = q.get('port'), app = q.has('app'), host = port ? '127.0.0.1:' + port : location.host;
  if (app || k) { document.documentElement.classList.add('inapp'); document.querySelectorAll('link[href*="fonts.googleapis"]').forEach((l) => l.remove()); for (const f of ['lalezar', 'tajawal']) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = (app ? '../fonts/' : '/fonts/') + f + '.css'; document.head.append(l); } }
  window.JL = { app, join: q.get('join') || (k && !app ? location.href.split('#')[0] : ''), on: !!k };
  if (!k) return;
  const join = (code) => new Promise((ok, no) => {
    let ws, cb = null, gone = null, last = null, me = '', left = false, opened = false, mine = {};
    const open = () => {
      ws = new WebSocket(`ws://${host}/ws?k=${encodeURIComponent(k)}&room=${encodeURIComponent(code)}`);
      ws.onopen = () => { ws.send(JSON.stringify({ t: 'p', o: mine })); if (!opened) { opened = true; ok(room); } };
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t !== 'peers') return; me = m.me; last = { peers: m.peers.map((p) => ({ ...p, sameTab: p.peer === me })) }; cb?.(last); };
      ws.onclose = (e) => { if (left) return; if (!opened && e.code === 4001) { no(Object.assign(new Error('closed'), { code: 'not_allowed' })); return; } cb?.({ peers: [] }); setTimeout(open, 500); }; // (the line comes back by itself)
    };
    const room = { onPeers(f, g) { cb = f; gone = g; if (last) f(last); }, async presence(o) { mine = o; if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'p', o })); }, async leave() { left = true; cb = null; ws.close(); } };
    open(); setTimeout(() => { if (!opened) { left = true; try { ws.close(); } catch {} no(new Error('no answer')); } }, 8000);
  });
  window.claude = { ...window.claude, use: async (w) => (w === 'room' ? { join } : null) };
  addEventListener('visibilitychange', () => { if (!document.hidden) try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} });
})();
