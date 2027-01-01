// The app's locks. 1) only the app's own pages can ask it for anything (files, launching, the phone…); a website open inside it can't, even a broken one.
// 2) a website's view never gets more than a website needs. 3) a window of the app never turns into a website. 4) what's private is kept scrambled on
// the disk with Windows' own lock for this account (DPAPI), so the file is no use to another account or another PC.
const fs = require('fs'), path = require('path'), { fileURLToPath } = require('url');
const OPEN = new Set(['adblock:page', 'adblock:names', 'login:fill', 'login:typed']); // (what the app's own small script asks from inside a site: the ad blocker, and that site's own sign-in)
const inside = (dir, f) => { const r = path.relative(dir, f); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
const fileOf = (u) => { try { return fileURLToPath(String(u).split(/[?#]/)[0]); } catch { return ''; } };
module.exports = ({ app, ipcMain, log, dirs }) => {
  const mine = (u) => /^file:/i.test(u || '') && dirs.some((d) => inside(d, fileOf(u)));
  let told = 0; const may = (ch, e) => {
    if (OPEN.has(ch)) return true; let u = '', type = 'webview'; try { type = e.sender.getType(); u = e.senderFrame?.url || e.sender.getURL(); } catch {}
    if (type !== 'webview' && (mine(u) || (u === 'about:blank' && mine(e.sender.getURL())))) return true;
    if (told++ < 30) log('guard: refused', ch, 'from', String(u).slice(0, 80)); return false;
  };
  const handle = ipcMain.handle.bind(ipcMain), on = ipcMain.on.bind(ipcMain);
  ipcMain.handle = (ch, f) => handle(ch, (e, ...a) => { if (!may(ch, e)) throw new Error('not allowed'); return f(e, ...a); });
  ipcMain.on = (ch, f) => on(ch, (e, ...a) => { if (!may(ch, e)) { e.returnValue = null; return; } return f(e, ...a); });
  const PRE = new Set(['tuneview.js', 'musicview.js']);
  app.on('web-contents-created', (_e, c) => {
    c.on('will-attach-webview', (ev, p, a) => {
      const pre = p.preload ? (/^file:/i.test(p.preload) ? fileOf(p.preload) : p.preload) : '';
      if (pre && !(PRE.has(path.basename(pre)) && dirs.some((d) => path.resolve(path.dirname(pre)) === path.resolve(d)))) { log('guard: a site view asked for', path.basename(pre)); delete p.preload; }
      delete p.preloadURL; p.nodeIntegration = false; p.nodeIntegrationInSubFrames = false; p.nodeIntegrationInWorker = false; p.contextIsolation = true; p.sandbox = true; p.webSecurity = true; p.allowRunningInsecureContent = false; p.experimentalFeatures = false;
      if (a.src && !/^(https?:|sbsong:|about:blank)/i.test(a.src)) { log('guard: a site view was refused', String(a.src).slice(0, 60)); ev.preventDefault(); }
    });
    if (c.getType() === 'webview') return;
    // (a link or a file dropped on the window used to be able to open in the app's place, with everything the app can do)
    const stay = (ev, u) => { const to = u || ev.url, now = c.getURL(); if ((ev.isMainFrame ?? true) !== false && mine(now) && !(mine(to) && fileOf(to) === fileOf(now))) { ev.preventDefault(); log('guard: the window stays, it was asked to open', String(to).slice(0, 60)); } };
    c.on('will-navigate', stay); c.on('will-redirect', stay);
  });
};
// { any: 'thing' } ⇄ a scrambled file. An older, plain file is read once and written again scrambled
module.exports.vault = (file, log) => {
  const S = () => { try { const { safeStorage: s } = require('electron'); return s?.isEncryptionAvailable() && s.getSelectedStorageBackend?.() !== 'basic_text' ? s : null; } catch { return null; } };
  let hold = false; // (locked and can't be opened right now: kept aside before anything is written over it)
  return {
    get safe() { return !!S(); },
    read() {
      let t; try { t = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch { return {}; } let o; try { o = JSON.parse(t); } catch { return {}; }
      if (!o || typeof o.locked !== 'string') { const d = o && typeof o === 'object' ? o : {}; if (S() && Object.keys(d).length) { this.write(d); log('guard: locked', path.basename(file)); } return d; }
      try { return JSON.parse(S().decryptString(Buffer.from(o.locked, 'base64'))); } catch (e) { hold = true; log('guard: could not open', path.basename(file), e.message); return {}; }
    },
    write(d) {
      const s = S(), t = JSON.stringify(s ? { locked: s.encryptString(JSON.stringify(d)).toString('base64') } : d), tmp = file + '.tmp';
      try { if (hold) { hold = false; fs.copyFileSync(file, file + '.old'); } fs.writeFileSync(tmp, t); fs.renameSync(tmp, file); } catch (e) { try { fs.writeFileSync(file, t); } catch {} log('guard: save', path.basename(file), e.message); }
    },
  };
};
