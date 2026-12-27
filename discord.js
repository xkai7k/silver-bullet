// What you're listening to and what you're playing, on your Discord profile. It talks to the Discord app on this PC over its own pipe
// (nothing goes anywhere else), with the free app id from the settings. Two lines to Discord, one for the song and one for the game,
// so both can show. Discord closed: it's looked for every ten seconds while there's something to show, so it doesn't matter which of the two opens first.
const net = require('net'), os = require('os'), path = require('path');
module.exports = function setupDiscord({ ipcMain, log, app }) {
  const pipe = (i) => (process.platform === 'win32' ? '\\\\?\\pipe\\discord-ipc-' + i : path.join(process.env.SB_DISCORD || os.tmpdir(), 'discord-ipc-' + i));
  const frame = (op, o) => { const j = Buffer.from(JSON.stringify(o)), b = Buffer.alloc(8 + j.length); b.writeInt32LE(op, 0); b.writeInt32LE(j.length, 4); j.copy(b, 8); return b; };
  const LOGO = 'https://raw.githubusercontent.com/xkai7k/silver-bullet/main/assets/icon.png';
  ipcMain.handle('discord:here', () => { try { return process.platform === 'win32' ? require('fs').readdirSync('\\\\.\\pipe\\').some((x) => /^discord-ipc-\d$/.test(x)) : require('fs').existsSync(pipe(0)); } catch { return false; } });
  function line(what) {
    let sock = null, ready = false, busy = false, id = '', want = null, sent = '', plain = false, last = 0, t = 0, failAt = 0, told = '';
    const drop = () => { const s = sock; sock = null; ready = false; busy = false; sent = ''; try { s?.destroy(); } catch {} };
    const light = (a) => { const { name, status_display_type, buttons, ...x } = a; return x; }; // an older Discord refuses what it doesn't know: the same without the new parts
    function push() {
      clearTimeout(t); if (!ready) return; const wait = last + 4000 - Date.now(); if (wait > 0) { t = setTimeout(push, wait); return; } // (Discord takes a few changes a minute)
      const a = want && plain ? light(want) : want, k = JSON.stringify(a); if (k === sent) return; sent = k; last = Date.now();
      try { sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: a }, nonce: what + last })); } catch { drop(); }
    }
    function read(s) { // answers come as [kind, length, json], sometimes several at once or in pieces
      let buf = Buffer.alloc(0);
      s.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        while (buf.length >= 8) {
          const op = buf.readInt32LE(0), n = buf.readInt32LE(4); if (buf.length < 8 + n) return; let m = {}; try { m = JSON.parse(buf.subarray(8, 8 + n)); } catch {} buf = buf.subarray(8 + n);
          if (op === 3) { try { s.write(frame(4, m)); } catch {} } else if (op === 2) { log('discord:', what, 'closed', m.code || '', m.message || ''); failAt = Date.now() + 5 * 60e3; if (s === sock) drop(); }
          else if (m.evt === 'READY') { ready = true; busy = false; log('discord:', what, 'connected'); push(); }
          else if (m.cmd === 'SET_ACTIVITY' && !m.evt) { if (m.data?.details && told !== m.data.details) { told = m.data.details; log('discord:', what, 'shown:', told); } }
          else if (m.evt === 'ERROR') { log('discord:', what, m.data?.code || '', m.data?.message || ''); if (!plain) { plain = true; sent = ''; last = 0; push(); } }
        }
      });
    }
    function open(i = 0) {
      if (i > 9) { busy = false; failAt = Date.now(); return; }
      let s; try { s = net.createConnection(pipe(i)); } catch { return open(i + 1); } let met = false;
      s.on('connect', () => { met = true; sock = s; read(s); try { s.write(frame(0, { v: 1, client_id: id })); } catch {} });
      s.on('error', () => { if (!met) open(i + 1); }); s.on('close', () => { if (s === sock) drop(); }); setTimeout(() => { if (s === sock && !ready) { drop(); failAt = Date.now(); } }, 12000); // (it opened but never said hello)
    }
    const look = () => { if (want && id && !sock && !busy && Date.now() - failAt > 8000) { busy = true; open(); } }; setInterval(look, 10000).unref?.();
    return (cid, activity) => {
      want = activity; if (cid && /^\d{15,22}$/.test(cid) && !sock && !busy) id = cid; if (!cid || !/^\d{15,22}$/.test(cid)) { if (sock) drop(); return; }
      if (sock && id !== cid) drop(); if (ready) return push(); if (!activity || busy || sock || failAt > Date.now()) return; id = cid; busy = true; open();
    };
  }
  const song = line('song'), game = line('game'), cut = (x, n = 128) => { const s = String(x || '').trim().slice(0, n); return s.length < 2 ? s + '\u2800\u2800' : s; }, pic = (u) => (/^https:\/\/.{4,240}$/.test(u || '') ? u : LOGO);
  ipcMain.handle('discord:song', (_e, id, x) => {
    if (!x) return song(id, null); const start = Math.round(Date.now() - (x.pos || 0) * 1000), a = { type: 2, name: 'Silver Bullet', status_display_type: 2, details: cut(x.t), state: cut(x.a), assets: { large_image: pic(x.th), large_text: cut(x.al || x.t), ...(/^https:/.test(x.th || '') ? { small_image: LOGO, small_text: 'Silver Bullet' } : {}) }, instance: false };
    if (x.dur > 5) a.timestamps = { start, end: start + Math.round(x.dur * 1000) }; if (/^https:\/\/.{4,500}$/.test(x.u || '')) a.buttons = [{ label: x.btn || 'Listen', url: x.u }]; song(id, a);
  });
  ipcMain.handle('discord:game', (_e, id, x) => game(id, x ? { type: 0, name: cut(x.t), details: cut(x.t), state: cut(x.on || 'Silver Bullet'), timestamps: { start: x.at || Date.now() }, assets: { large_image: pic(x.th), large_text: cut(x.t), ...(/^https:/.test(x.th || '') ? { small_image: LOGO, small_text: 'Silver Bullet' } : {}) }, instance: false } : null));
  app.on('before-quit', () => { song('', null); game('', null); });
};
