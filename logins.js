// The passwords of the sites opened inside the app: kept on this PC, locked with Windows' own lock for your account (guard.js, vault), and put in when you
// press the sign-in box. A site only ever gets its own. The app's screen is told the site and the name, never the password; nothing of it is written in the log.
const fs = require('fs'), path = require('path');
const bare = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
// a table written by a browser ("Export passwords"): commas, quotes, and line breaks inside quotes
function csv(t) { const out = []; let r = [], c = '', q = false; t = t.replace(/^\uFEFF/, ''); for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; if (r.length > 1 || r[0]) out.push(r); r = []; } else c += x; } if (c || r.length) { r.push(c); out.push(r); } return out; }
function fromCsv(t) {
  const [h, ...rows] = csv(t); if (!h) return null; const at = (...n) => h.findIndex((x) => n.includes(x.trim().toLowerCase())), U = at('url', 'login_uri', 'website', 'web site'), N = at('username', 'login_username', 'user name', 'login'), P = at('password', 'login_password'); if (U < 0 || P < 0) return null;
  const l = []; for (const r of rows) { let u; try { u = new URL(r[U]); } catch { continue; } if (/^https?:$/.test(u.protocol) && r[P]) l.push({ h: bare(u.host), u: String(N < 0 ? '' : r[N] || ''), p: r[P] }); } return l;
}
module.exports = ({ app, ipcMain, dialog, log, win, session, test }) => {
  const file = path.join(app.getPath('userData'), 'logins.json'), box = require('./guard').vault(file, log); let D = null; const wait = new Map(); let seq = 0, csvFile = '';
  const load = () => { if (!D) { D = box.read(); D.list = Array.isArray(D.list) ? D.list : []; D.never = D.never || []; } return D; }, save = () => box.write(D), safe = () => box.safe || test;
  const from = (e) => { try { const c = e.sender, f = e.senderFrame; if (c.getType() !== 'webview' || c.session !== session() || !f || f.parent) return ''; const u = new URL(f.url); return u.protocol === 'https:' || (test && u.protocol === 'http:') ? bare(u.host) : ''; } catch { return ''; } }; // (asked of the browser itself, never of the page)
  const put = (h, u, p) => { const l = load().list, i = l.find((x) => x.h === h && x.u === u); if (!i) { l.push({ h, u, p, at: Date.now() }); return 1; } if (i.p === p) return 0; i.p = p; i.at = Date.now(); return 2; };
  // you pressed the sign-in box: one account goes straight in, more than one asks which
  ipcMain.handle('login:fill', async (e, kind) => {
    const h = from(e); if (!h || !safe() || load().off) return null; const l = D.list.filter((x) => x.h === h).sort((a, b) => (b.used || 0) - (a.used || 0)); if (!l.length) return null;
    const x = l.length === 1 ? l[0] : await new Promise((res) => { const { Menu } = require('electron'); let got = null; Menu.buildFromTemplate([{ label: 'ادخل بحساب:', enabled: false }, ...l.slice(0, 12).map((y) => ({ label: (y.u || 'بدون اسم').replace(/&/g, '&&'), click: () => { got = y; } }))]).popup({ window: win(), callback: () => setTimeout(() => res(got), 30) }); });
    if (!x || from(e) !== h) return null; x.used = Date.now(); clearTimeout(load.t); load.t = setTimeout(save, 2000); return { u: x.u, p: kind === 'name' ? '' : x.p };
  });
  // you signed in with something that isn't kept: once the sign-in box is gone (so it was right), you're asked
  const gone = (c) => c.executeJavaScript(`![...document.querySelectorAll('input[type=password]')].some((x) => { const r = x.getBoundingClientRect(); return r.width > 20 && r.height > 8 && getComputedStyle(x).visibility !== 'hidden'; })`).catch(() => false);
  ipcMain.on('login:typed', (e, o) => {
    const h = from(e), u = String(o?.u || '').trim().slice(0, 200), p = String(o?.p || ''); if (!h || !p || p.length > 500 || !safe() || load().off || D.never.includes(h)) return;
    const was = D.list.find((x) => x.h === h && x.u === u); if (was?.p === p) return; for (const [k, w] of wait) if (w.h === h) wait.delete(k); const id = ++seq, c = e.sender; wait.set(id, { h, u, p }); setTimeout(() => wait.delete(id), 3 * 60000);
    (async () => { for (const ms of [2500, 3500, 6000, 10000]) { await new Promise((r) => setTimeout(r, ms)); if (!wait.has(id) || c.isDestroyed()) return; if (await gone(c)) { try { win()?.webContents.send('login:ask', { id, h, u, again: !!was }); } catch {} return; } } wait.delete(id); })();
  });
  ipcMain.handle('login:answer', (_e, id, a) => { const w = wait.get(id); wait.delete(id); if (!w) return false; load(); if (a === 'yes') { put(w.h, w.u, w.p); save(); log('logins: one kept'); } else if (a === 'never') { D.never.push(w.h); save(); } return true; });
  const view = () => ({ ok: safe(), off: !!load().off, list: D.list.map((x) => ({ h: x.h, u: x.u })).sort((a, b) => a.h.localeCompare(b.h)), never: D.never });
  ipcMain.handle('login:list', () => { load(); return view(); });
  ipcMain.handle('login:set', (_e, what, a, b) => { load(); if (what === 'off') D.off = !!a; if (what === 'del') D.list = D.list.filter((x) => !(x.h === a && x.u === b)); if (what === 'ask') D.never = D.never.filter((x) => x !== a); if (what === 'all') D.list = []; save(); return view(); });
  ipcMain.handle('login:import', async () => {
    if (!safe()) return { ok: false, lock: true }; const r = await dialog.showOpenDialog(win(), { title: 'ملف الباسوردات اللي طلعته من المتصفح', defaultPath: app.getPath('downloads'), properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv'] }] }); const f = r.filePaths?.[0]; if (r.canceled || !f) return { ok: false, none: true };
    let l = null; try { if (fs.statSync(f).size < 2e7) l = fromCsv(fs.readFileSync(f, 'utf8')); } catch {} if (!l) return { ok: false }; load(); let n = 0, up = 0; for (const x of l) { const k = put(x.h, x.u, x.p); if (k === 1) n++; else if (k === 2) up++; } save(); csvFile = f; log('logins: brought in', n, 'new,', up, 'changed'); return { ok: true, n, up, same: l.length - n - up, name: path.basename(f) };
  });
  const never = { list: () => [...load().never], set: (h, on) => { load(); D.never = D.never.filter((x) => x !== h); if (on) D.never.push(h); save(); } };
  ipcMain.handle('login:wipe', () => { const f = csvFile; csvFile = ''; if (!f || !/\.csv$/i.test(f)) return false; try { const n = fs.statSync(f).size; fs.writeFileSync(f, Buffer.alloc(n)); fs.rmSync(f); return true; } catch { return false; } });
  return { never };
};
module.exports.fromCsv = fromCsv;
