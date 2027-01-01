// The friends' line: their phones as controllers (pad.html) and the party game's rooms (jalsa/). A process of its own, kept at a high
// priority, so nothing the app or a game does slows a button down: phone → here → ps/sbvpad.cs → Windows.
// Its key is not the phone remote's: a friend who scans this one can press buttons and play, and nothing else on the PC.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn } = require('child_process');
const port = process.parentPort, out = (m) => { if (port) port.postMessage(m); else if (process.send) process.send(m); };
try { os.setPriority(0, os.constants.priority.PRIORITY_HIGH); } catch {}
const cfg = JSON.parse(process.argv[2] || '{}'), ROOT = __dirname, MAX = 4, GONE = 45000, QUIET = 700;
let key = cfg.key, kind = cfg.kind === 'd' ? 'd' : 'x';
const log = (...a) => out({ t: 'log', m: a.join(' ') });

// ---------- the virtual controllers ----------
let helper = null, bus = null, wantQuit = false;
function startHelper() {
  if (helper || !cfg.helper) return;
  helper = spawn(cfg.helper, cfg.helperArgs || [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  helper.stdin.on('error', () => {});
  let rest = '';
  helper.stdout.on('data', (d) => {
    rest += d; const ls = rest.split(/\r?\n/); rest = ls.pop();
    for (const l of ls) {
      const [c, id, a, b] = l.split(' ');
      if (c === 'bus') { bus = id === '1'; tell(); }
      else if (c === 'on') { const p = byPad(id); if (p) { p.slot = +a; p.ready = true; you(p); tell(); } }
      else if (c === 'fail') { log('pads:', l); const p = byPad(id); if (p) { p.bad = a; you(p); } tell(); }
      else if (c === 'rum') { const p = byPad(id); if (p) toPhone(p, { t: 'rum', a: +a, b: +b }); }
    }
  });
  const end = () => { helper = null; bus = null; if (!wantQuit && pads.size) { log('pads: the helper stopped, starting it again'); setTimeout(() => { startHelper(); for (const p of pads.values()) { p.ready = false; say(`+ ${p.pad} ${kind}`); } }, 500); } };
  helper.on('error', (e) => { log('pads: helper', e.message); helper = null; }); helper.on('exit', end);
}
const say = (l) => { try { helper?.stdin.write(l + '\n'); } catch {} };
const pads = new Map(); // phone id → its controller
const byPad = (n) => [...pads.values()].find((p) => String(p.pad) === n);
const NONE = '0 0 0 0 0 0 0';
// A game looks at the controller once a frame. A tap that reaches us squeezed (the Wi-Fi held it and then let everything go at once) is kept down
// for a frame and a half, so the game sees it; a tap of ordinary length passes untouched.
const TAP = 26;
function press(p, btn, lt, rt, sticks) {
  const now = performance.now(), want = btn | (lt > 127 ? 0x10000 : 0) | (rt > 127 ? 0x20000 : 0), at = p.at ||= {}; let out = want, soon = 0;
  for (let i = 0; i < 18; i++) { const bit = 1 << i; if (want & bit) { if (!(p.out & bit)) at[i] = now; } else if (p.out & bit) { const left = at[i] + TAP - now; if (left > 0.5) { out |= bit; soon = soon ? Math.min(soon, left) : left; } } }
  p.out = out; clearTimeout(p.tap); if (soon) p.tap = setTimeout(() => { if (pads.get(p.id) === p && p.links.size) press(p, btn, lt, rt, sticks); }, soon);
  put(p, `${out & 0xffff} ${out & 0x10000 ? Math.max(lt, 255) : lt} ${out & 0x20000 ? Math.max(rt, 255) : rt} ${sticks}`);
}
function put(p, s) { if (s === NONE) { clearTimeout(p.tap); p.out = 0; } if (p.last === s) return; p.last = s; say(`r ${p.pad} ${s}`); }
const toPhone = (p, m) => { const s = JSON.stringify(m); for (const w of p.links) w.text(s); };
function you(p) { toPhone(p, { t: 'you', no: p.slot >= 0 ? p.slot + 1 : p.pad, ready: p.ready, bad: p.bad || (bus === false ? 'nobus' : '') }); }
function drop(id) { const p = pads.get(id); if (!p) return; clearTimeout(p.gone); say(`- ${p.pad}`); pads.delete(id); for (const w of p.links) w.close(4001); p.links.clear(); tell(); if (!pads.size) setTimeout(() => { if (!pads.size && helper) { const h = helper; helper = null; h.removeAllListeners('exit'); h.stdin.end(); } }, 3000); }
// Each phone holds two lines at once and sends everything on both, numbered: whichever arrives first is used and the late copy is thrown
// away. A line that stalls (Wi-Fi does that for a moment) or drops is never felt, the other one is already carrying the buttons.
function padJoin(ws, id, name, look, tab) {
  let p = pads.get(id);
  if (!p) {
    if (pads.size >= MAX) { const away = [...pads].find(([, x]) => !x.links.size); if (!away) { ws.text('{"t":"full"}'); return ws.close(4002); } drop(away[0]); }
    const used = new Set([...pads.values()].map((x) => x.pad)); let n = 1; while (used.has(n)) n++;
    p = { id, pad: n, slot: -1, ready: false, ms: 0, links: new Set(), seq: -1 }; pads.set(id, p); startHelper(); say(`+ ${n} ${kind}`);
  }
  if (p.tab !== tab) { const old = [...p.links]; p.links.clear(); old.forEach((x) => x.close(4003)); p.tab = tab; p.seq = -1; } // (the same phone in another page: the new page has it)
  clearTimeout(p.gone); p.links.add(ws); p.name = name; p.look = look; p.heard = Date.now(); you(p); tell();
  ws.onbin = (b) => {
    if (b[0] === 1 && b.length >= 16) { const q = b.readUInt16LE(14); p.heard = Date.now(); if (p.seq >= 0 && ((q - p.seq) & 0xffff) >= 0x8000 || q === p.seq) return; p.seq = q; press(p, b.readUInt16LE(2), b[4], b[5], `${b.readInt16LE(6)} ${b.readInt16LE(8)} ${b.readInt16LE(10)} ${b.readInt16LE(12)}`); }
    else if (b[0] === 2) ws.bin(b); // the phone times the trip
  };
  ws.ontext = (m) => { if (m.t === 'ms' && m.v >= 0 && m.v < 5000) { const was = p.ms; p.ms = Math.round(m.v); if (Math.abs(was - p.ms) > 3) tell(); } else if (m.t === 'look' && LOOKS.has(m.v)) { p.look = m.v; tell(); } else if (m.t === 'bye') drop(id); };
  ws.onclose = () => { if (!p.links.delete(ws) || p.links.size || pads.get(id) !== p) return; put(p, NONE); p.seq = -1; clearTimeout(p.gone); p.gone = setTimeout(() => drop(id), GONE); tell(); };
}
const LOOKS = new Set(['xbox', 'ps', 'nintendo', 'retro']);
setInterval(() => { for (const p of pads.values()) if (p.links.size && Date.now() - p.heard > QUIET) put(p, NONE); }, 200).unref?.(); // the line went quiet with a button held: let go of it
let telling = null;
function tell() { if (telling) return; telling = setTimeout(() => { telling = null; out({ t: 'pads', bus, kind, list: [...pads.values()].map((p) => ({ id: p.id, pad: p.pad, no: p.slot >= 0 ? p.slot + 1 : 0, ready: p.ready, bad: p.bad || '', name: p.name, look: p.look, ms: p.ms, here: p.links.size > 0 })), rooms: [...rooms].map(([c, r]) => ({ code: c, n: r.size })) }); }, 60); }

// ---------- the party game's rooms: who is in, what each shows, and messages between them ----------
const rooms = new Map(); let peerNo = 0;
function roomJoin(ws, code) {
  if (!/^[\w-]{3,40}$/.test(code)) return ws.close(4000);
  if (!rooms.has(code)) { if (rooms.size >= 30) return ws.close(4002); rooms.set(code, new Map()); }
  const r = rooms.get(code); if (r.size >= 40) return ws.close(4002);
  const id = String(++peerNo).padStart(6, '0'); r.set(id, { ws, presence: {} });
  const all = () => { const list = [...r].map(([peer, x]) => ({ peer, kind: 'viewer', presence: x.presence, at: x.at || 0 })); for (const [peer, x] of r) x.ws.text(JSON.stringify({ t: 'peers', me: peer, peers: list })); };
  let t = null; const soon = () => { t ||= setTimeout(() => { t = null; all(); }, 25); };
  ws.ontext = (m) => {
    if (m.t === 'p' && m.o && typeof m.o === 'object') { const x = r.get(id); x.presence = m.o; x.at = performance.now(); soon(); }
    else if (m.t === 'm') { const s = JSON.stringify({ t: 'm', from: id, m: m.m }); if (m.to) r.get(String(m.to))?.ws.text(s); else for (const [peer, x] of r) if (peer !== id) x.ws.text(s); }
  };
  ws.onclose = () => { r.delete(id); if (r.size) soon(); else rooms.delete(code); tell(); };
  soon(); tell();
}

// ---------- a small WebSocket (the browser's half is built in; nothing to install for ours) ----------
function socket(req, sock, head) {
  const k = req.headers['sec-websocket-key']; if (!k) return sock.destroy();
  sock.setNoDelay(true); sock.setTimeout(0); sock.setKeepAlive(true, 5000);
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const LIM = 65536; let buf = Buffer.alloc(0), over = false, alive = Date.now();
  const frame = (op, d) => { if (over) return; const n = d.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]); if (n > 65535 || sock.writableLength > 1e6) return; sock.write(Buffer.concat([h, d])); };
  const ws = { text: (s) => { const d = Buffer.from(s); if (d.length < 65536) frame(1, d); else { const h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeUInt32BE(d.length, 6); if (!over) sock.write(Buffer.concat([h, d])); } }, bin: (d) => frame(2, d), close: (c = 1000) => { frame(8, Buffer.from([c >> 8, c & 255])); setTimeout(() => sock.destroy(), 200); } };
  const done = () => { if (over) return; over = true; clearInterval(beat); try { ws.onclose?.(); } catch (e) { log('line:', e.message); } };
  const beat = setInterval(() => { if (Date.now() - alive > 12000) return sock.destroy(); frame(9, Buffer.alloc(0)); }, 4000);
  const eat = (d) => {
    buf = buf.length ? Buffer.concat([buf, d]) : d; alive = Date.now();
    while (buf.length >= 2) {
      const op = buf[0] & 15, mask = buf[1] & 128; let n = buf[1] & 127, at = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = buf.readUInt32BE(6); at = 10; if (buf.readUInt32BE(2)) n = LIM + 1; }
      if (!mask || n > LIM || !(buf[0] & 128)) return sock.destroy();
      if (buf.length < at + 4 + n) return;
      const m = buf.subarray(at, at + 4), p = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= m[i & 3]; buf = buf.subarray(at + 4 + n);
      try { if (op === 2) ws.onbin?.(p); else if (op === 1) { let j = null; try { j = JSON.parse(p); } catch {} if (j && typeof j === 'object') ws.ontext?.(j); } else if (op === 9) frame(10, p); else if (op === 8) { sock.end(); return done(); } } catch (e) { log('line:', e.message); }
    }
  };
  sock.on('data', eat); sock.on('close', done); sock.on('error', () => sock.destroy());
  if (head?.length) eat(head);
  return ws;
}
const TYPES = { mp3: 'audio/mpeg', html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png' };
const right = (k) => { const a = Buffer.from(String(k || '')), b = Buffer.from(key); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), send = (code, type, d) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); res.end(d); };
  if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  if (u.pathname === '/ping') return send(200, 'text/plain', 'ok');
  const file = u.pathname === '/p' ? 'pad.html' : u.pathname === '/j/' ? 'jalsa/index.html' : /^\/j\/(voice\/)?[\w-]+\.(js|css|svg|png|mp3)$/.test(u.pathname) ? 'jalsa/' + u.pathname.slice(3) : /^\/fonts\/[\w-]+\.css$/.test(u.pathname) ? u.pathname.slice(1) : '';
  if (!file) return send(404, 'text/plain', '');
  if (file.endsWith('.html') && !right(u.searchParams.get('k'))) return send(403, TYPES.html, '<meta name="viewport" content="width=device-width"><body dir="rtl" style="font-family:system-ui;background:#0e1117;color:#eee;display:grid;place-content:center;height:90vh;text-align:center"><h2>الرابط قديم</h2><p>صوّر الباركود من جديد من شاشة الكمبيوتر.</p>');
  fs.readFile(path.join(ROOT, file), (e, d) => (e ? send(404, 'text/plain', '') : send(200, TYPES[file.split('.').pop()] || 'application/octet-stream', d)));
});
server.on('upgrade', (req, sock, head) => {
  const u = new URL(req.url, 'http://x'); if (u.pathname !== '/ws' || !right(u.searchParams.get('k'))) { sock.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return sock.destroy(); }
  const room = u.searchParams.get('room'), id = clean(u.searchParams.get('id'), 40), look = u.searchParams.get('look');
  const ws = socket(req, sock); if (!ws) return;
  if (room) roomJoin(ws, room); else if (id) padJoin(ws, id, clean(u.searchParams.get('name'), 16), LOOKS.has(look) ? look : 'nintendo', clean(u.searchParams.get('tab'), 20)); else ws.close(4000);
  if (head?.length) sock.unshift(head);
});
let tries = 0;
server.on('error', (e) => { if (e.code === 'EADDRINUSE' && tries++ < 12) setTimeout(listen, 700); else { log('friends line failed:', e.message); out({ t: 'fail', m: e.message }); } });
const listen = () => server.listen(cfg.port, '0.0.0.0', () => { log('friends line on', cfg.port); out({ t: 'up', port: cfg.port }); tell(); }); listen();
const heard = (m) => {
  if (m.t === 'kick') drop(m.id);
  else if (m.t === 'kind' && (m.v === 'x' || m.v === 'd') && m.v !== kind) { kind = m.v; for (const p of pads.values()) { p.ready = false; p.slot = -1; p.last = ''; say(`+ ${p.pad} ${kind}`); } tell(); }
  else if (m.t === 'key') { key = m.v; for (const id of [...pads.keys()]) drop(id); for (const r of rooms.values()) for (const x of r.values()) x.ws.close(4001); }
  else if (m.t === 'ask') tell();
  else if (m.t === 'quit') { wantQuit = true; try { helper?.stdin.end(); } catch {} setTimeout(() => process.exit(0), 150); }
};
if (port) port.on('message', (e) => heard(e.data)); else process.on('message', heard);
process.on('disconnect', () => process.exit(0)); process.on('uncaughtException', (e) => log('friends line:', e.stack || e.message));
