// Away from home, a film that is one big file: the phone's player asks for a part of it, this hands the question to the page,
// and the page gets those bytes straight from your PC. Only addresses under sbv/ are touched; everything else goes as usual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => { if (/\/sbv\/\w+$/.test(new URL(e.request.url).pathname)) e.respondWith(film(e)); });
async function film(e) {
  const key = e.request.url.split('/sbv/')[1];
  const page = (e.clientId && await self.clients.get(e.clientId)) || (await self.clients.matchAll({ type: 'window' }))[0];
  if (!page) return new Response('', { status: 503 });
  const ask = (m) => new Promise((yes, no) => {
    const c = new MessageChannel(), t = setTimeout(() => no(new Error('slow')), 45000);
    c.port1.onmessage = (x) => { clearTimeout(t); x.data && x.data.ok ? yes(x.data) : no(new Error('no')); };
    page.postMessage({ sbv: key, ...m }, [c.port2]);
  });
  let size; try { size = (await ask({ info: 1 })).size; } catch { return new Response('', { status: 504 }); }
  const r = /bytes=(\d*)-(\d*)/.exec(e.request.headers.get('range') || '');
  let a = r && r[1] ? +r[1] : 0, b = r && r[2] ? Math.min(+r[2], size - 1) : size - 1;
  if (r && !r[1] && r[2]) { a = Math.max(0, size - +r[2]); b = size - 1; }
  if (a > b) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const STEP = 768 * 1024; let at = a, ahead = null, off = false;
  const get = () => { if (at > b) return null; const f = at, t = Math.min(b, f + STEP - 1); at = t + 1; const p = ask({ a: f, b: t }); p.catch(() => {}); return p; };
  const body = new ReadableStream({
    async pull(c) {
      const now = ahead || get(); ahead = null; if (!now) return c.close();
      if (at - a > STEP) ahead = get(); // from the second piece on: the next one is already on its way while this one plays
      try { const x = await now; if (off) return; c.enqueue(new Uint8Array(x.buf)); if (at > b && !ahead) c.close(); } catch (err) { if (!off) c.error(err); }
    },
    cancel() { off = true; },
  }, { highWaterMark: 1 });
  return new Response(body, { status: r ? 206 : 200, headers: { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': String(b - a + 1), 'Cache-Control': 'no-store', ...(r ? { 'Content-Range': `bytes ${a}-${b}/${size}` } : {}) } });
}
