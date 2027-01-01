// Friends' phones, the app's side: starts their line (padserver.js, its own process) when it's wanted and lets it go when nobody uses it,
// and gives the app's window the barcode, who is in, and the buttons for them.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = ({ ipcMain, app, log, helperExe, lanAddress, qrSvgOf, download, run, send, test }) => {
  const PORT = test ? 8777 : 8767, FILE = path.join(app.getPath('userData'), 'friends.json'), newKey = () => crypto.randomBytes(9).toString('base64url');
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(cfg)); } catch {} };
  if (!cfg.key) { cfg.key = newKey(); save(); }
  let line = null, up = false, err = '', last = { bus: null, list: [], rooms: [] }, used = 0, wanted = false, starting = null;
  const host = () => `http://${lanAddress() || 'localhost'}:${PORT}`, padUrl = () => `${host()}/p?k=${cfg.key}`;
  const state = () => ({ on: !!line && up, err, port: PORT, key: cfg.key, url: padUrl(), qr: qrSvgOf(padUrl()), gameUrl: `${host()}/j/?k=${cfg.key}`, kind: cfg.kind || 'x', ...last });
  const tell = () => send('friends:state', state());
  const inUse = () => last.list.some((p) => p.here) || last.rooms.some((r) => r.n);
  async function start() {
    wanted = true; used = Date.now(); if (line) return state(); if (starting) return starting;
    return starting = (async () => {
      const helper = process.platform === 'win32' ? await helperExe('sbvpad') : process.env.SB_PADTEST ? 'node' : null;
      if (process.platform === 'win32' && !helper) log('friends: the controller helper could not be built');
      const { utilityProcess } = require('electron'); err = ''; up = false;
      const l = line = utilityProcess.fork(path.join(__dirname, 'padserver.js'), [JSON.stringify({ key: cfg.key, port: PORT, kind: cfg.kind, helper, helperArgs: process.env.SB_PADTEST ? [process.env.SB_PADTEST] : [] })], { serviceName: 'Silver Bullet Friends', stdio: 'ignore' });
      const ready = new Promise((r) => { const t = setTimeout(r, 9000); l.on('message', (m) => {
        if (m.t === 'log') log(m.m); else if (m.t === 'up') { up = true; clearTimeout(t); r(); tell(); } else if (m.t === 'fail') { err = m.m; clearTimeout(t); r(); tell(); }
        else if (m.t === 'pads') { const n = last.list.length; last = { bus: m.bus, list: m.list, rooms: m.rooms }; if (inUse()) { used = Date.now(); if (!cfg.live || Date.now() - cfg.live > 60000) { cfg.live = Date.now(); save(); } } if (m.list.length !== n) log('friends: controllers', m.list.length); tell(); }
      }); });
      l.on('exit', (c) => { if (line !== l) return; line = null; up = false; last = { bus: null, list: [], rooms: [] }; tell(); if (wanted) { log('friends: the line stopped', c, 'starting again'); setTimeout(start, 800); } });
      await ready; return state();
    })().finally(() => { starting = null; });
  }
  function stop() { wanted = false; const l = line; line = null; up = false; last = { bus: null, list: [], rooms: [] }; cfg.live = 0; save(); try { l?.postMessage({ t: 'quit' }); setTimeout(() => { try { l?.kill(); } catch {} }, 800); } catch {} tell(); return state(); }
  const tellLine = (m) => { try { line?.postMessage(m); } catch {} };
  setInterval(() => { if (!line) return; if (inUse()) { used = Date.now(); cfg.live = used; save(); } else if (Date.now() - used > 15 * 60000) { log('friends: nobody for a quarter of an hour, closed'); stop(); } }, 60000);
  app.on('before-quit', () => { wanted = false; try { line?.postMessage({ t: 'quit' }); } catch {} });
  if (cfg.live && Date.now() - cfg.live < 10 * 60000) setTimeout(start, 1500); // the app was restarted in the middle of a game: their phones come back by themselves
  // the driver, when this PC doesn't have it: from its maker, its signature checked, and Windows asks you before anything is installed
  async function driver() {
    if (process.platform !== 'win32') return { ok: false };
    const f = path.join(app.getPath('temp'), 'ViGEmBus_1.22.0_x64_x86_arm64.exe');
    try {
      await download('https://github.com/nefarius/ViGEmBus/releases/download/v1.22.0/ViGEmBus_1.22.0_x64_x86_arm64.exe', f, () => {});
      const r = await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', `$s = Get-AuthenticodeSignature -LiteralPath '${f.replace(/'/g, "''")}'; "$($s.Status)|$($s.SignerCertificate.Subject)"`]);
      if (!/^Valid\|.*Nefarius/im.test(r.out || '')) { log('friends: the driver file is not signed by its maker', r.out); fs.rmSync(f, { force: true }); return { ok: false, msg: 'الملف اللي نزل مو موقّع من صاحبه، فما شغّلته' }; }
      const e = await require('electron').shell.openPath(f); return e ? { ok: false, msg: e } : { ok: true };
    } catch (e) { log('friends: driver', e.message); return { ok: false, msg: 'ما قدرت أحمّل التعريف: ' + e.message }; }
  }
  ipcMain.handle('friends:do', async (_e, what, v) => {
    if (what === 'state') return state(); if (what === 'start') return start(); if (what === 'stop') return stop(); if (what === 'driver') return driver();
    if (what === 'kick') tellLine({ t: 'kick', id: String(v) });
    else if (what === 'kind') { cfg.kind = v === 'd' ? 'd' : 'x'; save(); tellLine({ t: 'kind', v: cfg.kind }); tell(); }
    else if (what === 'key') { cfg.key = newKey(); save(); tellLine({ t: 'key', v: cfg.key }); tell(); }
    return state();
  });
  return { pads: () => (line ? last.list.filter((p) => p.here && p.ready) : []), pid: () => line?.pid || 0, busy: () => !!line && inUse() };
};
