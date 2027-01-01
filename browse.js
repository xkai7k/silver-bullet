// Your real browser inside the app (Brave, Chrome, Edge, Firefox… whichever is on this PC): the program itself is opened the normal way and its window sits over
// the app's browser page (ps/browse.ps1). So sites see exactly the browser you always use: same sign-ins, add-ons and passwords, and nothing of it is read here.
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const FOX = /^(firefox|zen|librewolf|waterfox|floorp)$/i, MORE = { launcher: 'opera,launcher', opera: 'opera' };
module.exports = ({ app, ipcMain, screen, log, win, away }) => {
  let p = null, q = [], buf = '', rect = null, on = false, list = null, now = '', turn = 0;
  const ask = (cmd, wait = 20000) => new Promise((res) => {
    if (!p) {
      if (process.platform !== 'win32') return res({ ok: false });
      const me = p = spawn('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'browse.ps1')], { windowsHide: true }); buf = '';
      me.stdin.on('error', () => {}); me.stdout.setEncoding('utf8'); me.stderr.on('data', (d) => log('browser helper:', String(d).slice(0, 300)));
      me.stdout.on('data', (d) => { if (p !== me) return; buf += d; for (let i; (i = buf.indexOf('\n')) >= 0;) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; const j = q.shift(); if (!j) continue; clearTimeout(j.t); try { j.res(JSON.parse(l)); } catch { j.res({ ok: false }); } } });
      me.on('exit', () => { if (p !== me) return; p = null; now = ''; on = false; for (const j of q.splice(0)) { clearTimeout(j.t); j.res({ ok: false }); } });
    }
    const j = { res: (r) => res(r), t: setTimeout(() => res({ ok: false, timeout: true }), wait) }; q.push(j); p.stdin.write(cmd + '\n'); // (a late answer still takes its own turn)
  });
  const rest = () => { if (p && !now) { const x = p; p = null; for (const j of q.splice(0)) j.res({ ok: false }); try { x.stdin.end(); } catch {} } }; // nothing of it open: the helper goes too
  const browsers = async () => {
    if (list) return list; const r = await ask('list'), l = [].concat(r.list || []).filter((b) => b && b.exe && !/razer|appengine|webview/i.test(b.name + b.exe)); // (Razer puts itself on Windows' list of browsers)
    for (const b of l) { b.id = path.basename(b.exe, '.exe').toLowerCase(); if (/opera gx/i.test(b.exe)) b.id = 'operagx'; b.proc = (MORE[path.basename(b.exe, '.exe').toLowerCase()] || path.basename(b.exe, '.exe')).replace(/\s/g, ''); b.name = String(b.name).replace(/^(Google|Mozilla|Microsoft)\s+/, '').replace(/\s*(Stable|Internet Browser)$/i, ''); try { const i = await app.getFileIcon(b.exe, { size: 'normal' }); b.icon = i.isEmpty() ? '' : i.toDataURL(); } catch { b.icon = ''; } }
    const main = (b) => (/brave/i.test(b.exe) ? 0 : 1); l.sort((a, b) => main(a) - main(b)); if (r.ok) { list = l; log('browsers:', l.map((b) => b.name).join(', ')); setTimeout(() => { list = null; }, 10 * 60000); } setTimeout(rest, 3000); return l;
  };
  const place = () => {
    const w = win(); if (!w || w.isDestroyed() || !rect || !on || !now) return Promise.resolve({ ok: false }); if (away()) return ask('hide');
    const c = w.getContentBounds(), z = w.webContents.getZoomFactor() || 1, r = screen.dipToScreenRect(w, { x: Math.round(c.x + rect.x * z), y: Math.round(c.y + rect.y * z), width: Math.round(rect.width * z), height: Math.round(rect.height * z) });
    return ask(`show ${w.getNativeWindowHandle().readBigUInt64LE(0)} ${r.x} ${r.y} ${r.width} ${r.height}`);
  };
  ipcMain.handle('bw:list', async () => (await browsers()).map(({ id, name, icon }) => ({ id, name, icon })));
  ipcMain.handle('bw:open', async (_e, id, r, url) => {
    const b = (await browsers()).find((x) => x.id === id); if (!b || !fs.existsSync(b.exe)) return { ok: false, none: true }; rect = r; on = true;
    if (now === id && !url) { const s = await place(); if (s.ok) return s; }
    const me = ++turn, u = /^https?:\/\//i.test(url || '') ? [url] : []; await ask('mark');
    spawn(b.exe, FOX.test(path.basename(b.exe, '.exe')) ? ['-new-window', u[0] || 'about:home'] : ['--new-window', ...u], { detached: true, stdio: 'ignore' }).on('error', (e) => log('browser:', e.message)).unref();
    const t = await ask(`take ${b.proc} 15000`); now = t.ok ? id : ''; log('browser:', b.name, t.ok ? 'is in' : 'its window was not found', t.error || ''); if (!t.ok) return { ok: false }; if (me !== turn) return { ok: true }; return on ? place() : ask('hide');
  });
  ipcMain.handle('bw:move', (_e, r) => { rect = r; on = true; return place(); });
  ipcMain.handle('bw:hide', () => { on = false; return now ? ask('hide') : { ok: true }; });
  ipcMain.handle('bw:state', async () => { if (!now) return { ok: false }; const s = await ask('state'); if (s.ok === false && !s.timeout) { now = ''; setTimeout(rest, 1000); } else if (on && (s.small || s.big) && !away()) await place(); return s; });
  ipcMain.handle('bw:out', async (_e, how) => { on = false; if (!now) return { ok: true }; const r = await ask(how === 'close' ? 'close' : 'free'); now = ''; setTimeout(rest, 1000); return r; });
  let mt = 0; const follow = () => { if (on && now) { clearTimeout(mt); mt = setTimeout(place, 30); } };
  app.on('will-quit', () => { try { p?.stdin.end(); } catch {} });
  return { hook(w) { for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore', 'show']) w.on(ev, follow); for (const ev of ['minimize', 'hide']) w.on(ev, () => { if (on && now) ask('hide'); }); w.on('closed', () => { try { p?.stdin.end(); } catch {} }); } };
};
