// Runs inside the freshly downloaded Electron, never inside the app: waits for the app to close, puts the new program's files in its place, opens
// the app, and brings the old ones back if it doesn't open. (engine.js starts it, with what to do in job.json.)
const { app, BrowserWindow } = require('electron'), path = require('path'), fs = require('original-fs'), { spawn } = require('child_process');
const home = path.join(__dirname, '..', '..'), J = JSON.parse(fs.readFileSync(path.join(home, 'job.json'), 'utf8')), old = J.dir + '-old', nap = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', path.join(home, 'profile')); app.disableHardwareAcceleration();
const say = (...a) => { try { fs.appendFileSync(path.join(path.dirname(J.note), 'engine-log.txt'), `[${new Date().toISOString()}] ${a.join(' ')}\n`); } catch {} };
const note = (o) => { let n = {}; try { n = JSON.parse(fs.readFileSync(J.note, 'utf8')); } catch {} try { fs.writeFileSync(J.note, JSON.stringify({ ...n, ...o })); } catch {} }, noted = () => { try { return JSON.parse(fs.readFileSync(J.note, 'utf8')); } catch { return {}; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const nameOf = (f) => (f === J.bin ? J.exe : f), MINE = /^(resources|ready\.txt|hello\.txt|job\.json|profile)$/i, PART = /\.(dll|pak|bin|dat|so|so\.\d+)$/i; // (resources holds the app's own code: never touched)
const open = () => { const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; const c = spawn(path.join(J.dir, J.exe), [...(J.extra || []), ...J.args], { cwd: J.dir, detached: true, stdio: 'ignore', env }); const s = { gone: false }; c.on('exit', () => { s.gone = true; }); c.on('error', () => { s.gone = true; }); c.unref(); s.kill = () => { try { c.kill(); } catch {} }; return s; };
const moved = [], put = [];
async function move(a, b) { for (let i = 0; ; i++) { try { fs.mkdirSync(path.dirname(b), { recursive: true }); return fs.renameSync(a, b); } catch (e) { if (i > 40 || e.code === 'ENOENT') throw e; await nap(500); } } } // (a file can be held for a few seconds after the app closed)
async function back() { for (const f of put.reverse()) { try { fs.rmSync(path.join(J.dir, f), { recursive: true, force: true, maxRetries: 20, retryDelay: 300 }); } catch (e) { say('could not take out', f, e.message); } } for (const f of moved.reverse()) { try { await move(path.join(old, f), path.join(J.dir, f)); } catch (e) { say('could not put back', f, e.message); } } }
async function swap() {
  fs.rmSync(old, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  const fresh = fs.readdirSync(home).filter((f) => !MINE.test(f)), names = new Set(fresh.map(nameOf));
  for (const f of fs.readdirSync(J.dir)) if (names.has(f) || PART.test(f)) { await move(path.join(J.dir, f), path.join(old, f)); moved.push(f); }
  for (const f of fresh) { put.push(nameOf(f)); fs.cpSync(path.join(home, f), path.join(J.dir, nameOf(f)), { recursive: true, force: true }); }
}
app.on('window-all-closed', () => {}); // (it goes on without its window)
app.whenReady().then(async () => {
  fs.writeFileSync(path.join(home, 'hello.txt'), '1'); let w = null; if (!J.quiet) try { w = new BrowserWindow({ width: 420, height: 190, frame: false, resizable: false, center: true, backgroundColor: '#12151c', title: 'Silver Bullet', webPreferences: { sandbox: true } }); const ar = /^ar/i.test(app.getLocale()); w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body dir="${ar ? 'rtl' : 'ltr'}" style="margin:0;height:100vh;display:grid;place-content:center;gap:12px;text-align:center;background:#12151c;color:#eef1f6;font:16px 'Segoe UI',Tahoma,sans-serif"><b style="font-size:23px">Silver Bullet</b><span>${ar ? 'أحدّث البرنامج، ثواني ويفتح' : 'Updating the app, a few seconds'}</span></body>`)).catch(() => {}); } catch {}
  for (let i = 0; i < 120 && alive(J.pid); i++) await nap(250);
  if (alive(J.pid)) { say('the app did not close, nothing changed'); return app.exit(0); }
  await nap(700); let ok = false;
  try { await swap(); ok = true; } catch (e) { say('swap failed, the old one goes back:', e.message); await back(); note({ failed: J.ver, at: Date.now(), why: e.message }); }
  if (ok) { try { fs.writeFileSync(path.join(J.dir, 'electron-version.txt'), J.ver); } catch {} note({ ok: '' }); }
  const p = open(); try { w?.destroy(); } catch {} if (!ok) return app.exit(0);
  for (let i = 0; i < 240; i++) { await nap(500); if (noted().ok === J.ver) { say('Electron', J.from, '->', J.ver); return app.exit(0); } if (p.gone) break; }
  if (!p.gone) { say('the app is open but said nothing yet, left as it is'); return app.exit(0); }
  await nap(4000); if (noted().ok === J.ver) return app.exit(0);
  say('the app did not open with', J.ver + ', the old one goes back'); await back(); try { fs.writeFileSync(path.join(J.dir, 'electron-version.txt'), J.from); } catch {} note({ failed: J.ver, at: Date.now(), why: 'did not open' }); open(); app.exit(0);
}).catch((e) => { say('stopped:', e.stack || e); app.exit(1); });
