const { app, BrowserWindow, ipcMain, shell, dialog, globalShortcut, webContents, session, screen, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFile } = require('child_process');

const dataFile = () => path.join(app.getPath('userData'), 'preview-data.json');
const isDrivePath = (t) => /^[a-zA-Z]:[\\/]/.test(t) || t.startsWith('\\\\');

// Videos in the web tabs and the phone page may start without waiting for a click.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('js-flags', '--expose-gc'); // lets the app hand memory back when it goes to rest
// a video on a second screen keeps its full frame rate while a game is full screen on the other one
// (Windows otherwise reports the app window as "covered" and Chrome slows its drawing down)
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
// a video keeps its full frame rate when the app isn't the window in front (you're typing somewhere else, or it's on the
// other screen): Chrome otherwise slows down drawing and timers for windows in the background
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

let mainWin = null;
// a picture on the clipboard (Electron 44 changed how: it's a promise there, and the short way is gone)
const copyPicture = async (img) => { const { clipboard, ClipboardItem } = require('electron'); if (clipboard.writeImage) clipboard.writeImage(img); else await clipboard.write([new ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })]); };
const SRC_DIR = process.env.PREVIEW_SRC || __dirname; // editable folder on the desktop

// Small log file next to the project, so problems can be diagnosed later.
// (Not in that folder any more: OneDrive sent it up again after every line.) The word "log" in snap-request.txt brings a copy of it there
const LOG_FILE = path.join(app.getPath('appData'), process.env.SB_TEST === '1' ? 'Silver Bullet (test copy)' : 'preview', 'preview-log.txt'); try { fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true }); } catch {}
// "What I downloaded" list for the Logs window: picked out of the normal log as things happen
const HIST_RULES = [
  [/^torrent done$/, 'تورنت خلص', 1], [/^download$/, 'تحميل', 2], [/^fast download$/, 'تحميل سريع بدأ', 1], [/^emu installed$/, 'محاكي انضاف', 1],
  [/^game added$/, 'لعبة انضافت', 2], [/^nsz converted$/, 'تحوّل للسويتش', 1], [/^switch extra$/, 'تحديث / DLC', 2], [/^switch firmware installed$/, 'فيرموير السويتش', 3], [/^mod installed$/, 'مود انضاف', 1],
];
function hist(parts) {
  try {
    const head = String(parts[0]); const r = HIST_RULES.find(([re]) => re.test(head)); if (!r) return;
    const f = path.join(app.getPath('userData'), 'history.json');
    let list = []; try { list = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    const what = parts.slice(1).map(String).filter((x) => x && !/^\d+(\.\d+)?(MB|s)?$/.test(x)).map((x) => /[\\/]/.test(x) ? x.split(/[\\/]/).pop() : x).join(' · ');
    list.unshift({ t: Date.now(), kind: r[1], what: what.slice(0, 220) });
    fs.writeFileSync(f, JSON.stringify(list.slice(0, 500)));
  } catch {}
}
function log(...parts) {
  hist(parts);
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 200000) fs.renameSync(LOG_FILE, LOG_FILE + '.old');
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${parts.map(String).join(' ')}\n`);
  } catch {}
}
process.on('uncaughtException', (err) => log('main error:', err.stack || err));
require('./guard')({ app, ipcMain, log, dirs: [__dirname, SRC_DIR] }); // (first: every question after this line goes through it)
ipcMain.on('log', (_e, msg) => log('ui:', msg));
ipcMain.handle('app:version', () => 15);

// SB_TEST=1: a side-by-side test copy — its own data, and it never installs itself or touches shortcuts
const TEST_COPY = process.env.SB_TEST === '1';
if (TEST_COPY) app.setPath('userData', path.join(app.getPath('appData'), 'Silver Bullet (test copy)'));
else app.setPath('userData', path.join(app.getPath('appData'), 'preview')); // one data folder whichever way it starts (Start.bat, ready-made download, shortcut)
if (process.platform === 'win32') app.setAppUserModelId('SilverBullet'); // reminders and battery alerts show as Windows notifications

// ---------- When the graphics driver keeps failing ----------
// Chrome gives up after a few graphics crashes in a row and closes the whole app without a word (an old driver, a weak or
// overheating card). Here it never does: the picture comes back by itself, and if the crashes keep coming the app opens
// again once without the graphics card, and stays that way for two weeks before it tries the card again.
app.commandLine.appendSwitch('disable-gpu-process-crash-limit');
const GPU_FILE = path.join(app.getPath('userData'), 'gpu-safe.json'), RUN_FILE = path.join(app.getPath('userData'), 'last-run.json');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const writeJson = (f, d) => { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); } catch {} };
try { require('./songsrc').scheme(); } catch (e) { console.error(e); }
try { require('electron').crashReporter.start({ uploadToServer: false }); } catch {} // crash files stay on this PC, nothing is sent
const isSecondCopy = !app.requestSingleInstanceLock(); // the icon opened again while the app runs: its notes are not ours to touch
let gpuSafe = false, runNote = null;
if (!isSecondCopy) {
  const last = readJson(RUN_FILE);
  if (last && !last.clean) {
    log('last time the app ended suddenly, after', Math.round((last.seen - last.start) / 60000), 'min; graphics crashes:', last.gpu || 0);
    if (last.gpu) writeJson(GPU_FILE, { until: Date.now() + 14 * 864e5 }); // it went down with the graphics
  }
  gpuSafe = (readJson(GPU_FILE)?.until || 0) > Date.now();
  if (gpuSafe) { app.disableHardwareAcceleration(); log('graphics card off for this app (it kept crashing)'); }
  runNote = { start: Date.now(), looked: Date.now(), gpu: 0, clean: false }; writeJson(RUN_FILE, runNote);
  setInterval(() => { runNote.seen = Date.now(); if (!runNote.clean) writeJson(RUN_FILE, runNote); }, 60000);
  process.on('exit', () => { runNote.clean = true; writeJson(RUN_FILE, runNote); });
}
let gpuFalls = [];
app.on('child-process-gone', (_e, d) => {
  if (d.type !== 'GPU' || d.reason === 'clean-exit' || !runNote) return;
  gpuFalls = [...gpuFalls.filter((t) => Date.now() - t < 5 * 60000), Date.now()];
  runNote.gpu++; writeJson(RUN_FILE, runNote);
  if (gpuFalls.length < 4 || gpuSafe || byeSaid) return;
  log('graphics crashed', gpuFalls.length, 'times in 5 minutes: opening again without the graphics card');
  writeJson(GPU_FILE, { until: Date.now() + 14 * 864e5 }); byeSaid = true;
  Promise.race([saveQ, new Promise((r) => setTimeout(r, 1500))]).finally(() => { app.relaunch(fs.existsSync(INSTALLED_EXE) && !TEST_COPY ? { execPath: INSTALLED_EXE, args: [] } : undefined); app.exit(0); });
});

// ---------- A slow way of drawing ----------
// Capture and "tweak" programs (NVIDIA's overlay, Windhawk…) hook the usual way Windows programs draw, and on some PCs that holds
// every program like this one to ~30 pictures a second. Drawing through Vulkan goes around them. The page measures it once in a
// while (gpu:speed); the way that turned out faster is used from the next start. If Vulkan ever crashes, it's given up for good.
const DRAW_FILE = path.join(app.getPath('userData'), 'draw.json');
let draw = {}; try { draw = JSON.parse(fs.readFileSync(DRAW_FILE, 'utf8')); } catch {}
const saveDraw = (o) => { Object.assign(draw, o); try { fs.writeFileSync(DRAW_FILE, JSON.stringify(draw)); } catch {} };
const vulkan = process.platform === 'win32' && !gpuSafe && draw.vulkan === true;
if (vulkan) app.commandLine.appendSwitch('use-angle', 'vulkan');
app.on('child-process-gone', (_e, d) => { if (vulkan && d.type === 'GPU' && !/clean-exit|killed/.test(d.reason)) { saveDraw({ vulkan: false, gaveUp: true }); log('drawing: Vulkan crashed, back to the usual way from the next start'); } });
ipcMain.handle('gpu:speed', (_e, r = {}) => { // { idle, draw } pictures a second
  log('drawing speed', JSON.stringify(r), vulkan ? 'vulkan' : 'usual'); if (process.platform !== 'win32' || gpuSafe) return { ok: false };
  if (r.idle < 50) return { ok: false, busy: true }; // the PC was busy with something else: this says nothing
  if (!vulkan) { saveDraw({ usual: r.draw, looked: Date.now() }); if (!draw.gaveUp && r.idle >= 50 && r.draw < r.idle * .55 && r.draw < 45) { saveDraw({ vulkan: true, fast: 0 }); return { ok: true, better: true }; } }
  else { saveDraw({ fast: r.draw, looked: Date.now() }); if (r.draw < (draw.usual || 0) * 1.1) { saveDraw({ vulkan: false, gaveUp: true }); log('drawing: Vulkan is no faster here, back to the usual way'); } }
  return { ok: true };
});
ipcMain.handle('gpu:due', () => (vulkan && !draw.fast) || Date.now() - (draw.looked || 0) > (vulkan ? 7 : 1) * 864e5);

const popWins = new Map(), POP_FILE = () => path.join(app.getPath('userData'), 'pop.json');
ipcMain.on('pop:focus', (_e, n) => { const w = n ? popWins.get(n) : mainWin; if (!w) return; if (w.isMinimized()) w.restore(); w.show(); w.focus(); });
ipcMain.on('pop:calm', (_e, n, on) => { try { popWins.get(n)?.setTitleBarOverlay?.(on ? { color: '#00000000', symbolColor: '#00000000', height: 46 } : { color: '#12151c', symbolColor: '#e9edf5', height: 46 }); } catch {} }); // (its three buttons step aside with the rest)
ipcMain.on('pop:full', (_e, n, on) => popWins.get(n)?.setFullScreen(!!on));
// pulled out of the app with the mouse: it stays under it until the button is let go. Let go at the edge: that half of the screen, or all of it from the top
const popHold = { win: null, t: 0, stop() { clearInterval(popHold.t); popHold.win = null; } };
ipcMain.on('pop:follow', (_e, n, on) => {
  if (on) { const w = popWins.get(n); if (!w) return; const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, W = Math.min(1100, Math.round(a.width * .55)), H = Math.round(W * .62); popHold.stop(); popHold.win = w; const put = () => { try { const c = screen.getCursorScreenPoint(); w.setBounds({ x: Math.round(c.x - W / 2), y: c.y - 20, width: W, height: H }); } catch { popHold.stop(); } }; put(); popHold.t = setInterval(put, 12); return; }
  const w = popHold.win; popHold.stop(); if (!w || w.isDestroyed()) return; const c = screen.getCursorScreenPoint(), a = screen.getDisplayNearestPoint(c).workArea, h = Math.round(a.width / 2);
  if (c.x >= a.x + a.width - 14) w.setBounds({ x: a.x + a.width - h, y: a.y, width: h, height: a.height }); else if (c.x <= a.x + 14) w.setBounds({ x: a.x, y: a.y, width: h, height: a.height }); else if (c.y <= a.y + 8) w.maximize(); w.focus();
});

// ---------- The small logo at the bottom right, by the clock ----------
// There as long as the app runs: a click brings the window back, the right button has the song's buttons and a real way out.
// Closing the window can leave the app there (you're asked the first time; it's in the settings after that).
let tray = null, trayS = { on: false, any: false, t: '', a: '', en: false, close: '', peek: true }, trayKey = '', closeAsk = 0;
const TRAY_FILE = path.join(app.getPath('userData'), 'tray.json'), hiddenNow = () => !!mainWin && !mainWin.isDestroyed() && (mainWin.isMinimized() || !mainWin.isVisible());
const showApp = () => { if (!mainWin || mainWin.isDestroyed()) return; if (mainWin.isMinimized()) mainWin.restore(); mainWin.show(); mainWin.focus(); };
function trayDraw() {
  if (byeSaid || !mainWin || mainWin.isDestroyed()) return;
  if (!tray) try { const { Tray } = require('electron'); tray = new Tray(path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png')); tray.on('click', showApp); tray.on('double-click', showApp); } catch (e) { log('the logo by the clock', e.message); return; }
  const S = trayS, k = JSON.stringify([S.on, S.any, S.t, S.a, S.en]); if (k === trayKey) return; trayKey = k; const w = (ar, en) => (S.en ? en : ar), cmd = (c) => () => songsWc()?.send('mini:cmd', c), name = [S.t, S.a].filter(Boolean).join(' — ');
  tray.setToolTip(('Silver Bullet' + (S.any && name ? '\n' + name : '')).slice(0, 120));
  tray.setContextMenu(require('electron').Menu.buildFromTemplate([
    ...(S.any ? [{ label: name.replace(/&/g, '&&').slice(0, 60), enabled: false }, { label: S.on ? w('وقّف', 'Pause') : w('شغّل', 'Play'), click: cmd('pp') }, { label: w('التالية', 'Next'), click: cmd('next') }, { label: w('السابقة', 'Previous'), click: cmd('prev') }, { label: w('نافذة الأغنية', 'Song window'), click: () => { if (!hiddenNow() && !covered) return songFlash(); peekOff = false; miniOpen('auto'); if (miniTab) miniUnfold(); miniFeed(); } }, { type: 'separator' }] : []),
    { label: w('افتح البرنامج', 'Open Silver Bullet'), click: showApp }, { label: w('اقفله نهائي', 'Quit'), click: () => sayBye() },
  ]));
}
app.on('will-quit', () => { try { tray?.destroy(); } catch {} tray = null; }); process.on('exit', () => { try { tray?.destroy(); } catch {} });
ipcMain.on('tray:state', (_e, s) => { const on = trayS.on; trayS = { ...trayS, ...s }; trayDraw(); if (trayS.peek === false && miniKind === 'auto') miniHide(); else if (!on && trayS.on) songPeek(); });
function hideApp() { // the window goes, the app stays by the clock
  if (!mainWin || mainWin.isDestroyed()) return; if (mainWin.isFullScreen()) mainWin.setFullScreen(false); mainWin.webContents.send('app:hid'); mainWin.hide();
  let told = false; try { told = JSON.parse(fs.readFileSync(TRAY_FILE, 'utf8')).told; } catch {} if (told || !tray) return;
  try { tray.displayBalloon({ title: 'Silver Bullet', content: trayS.en ? 'Still here, by the clock. Click the logo to bring it back.' : 'باقي شغال هنا جنب الساعة. اضغط الشعار ويرجع لك.', iconType: 'custom', icon: path.join(__dirname, 'assets', 'icon.png') }); fs.writeFileSync(TRAY_FILE, '{"told":true}'); } catch {}
}
function sayBye() { // goodbye first, then it really quits (nobody sees it when the window is hidden: straight out)
  if (byeSaid || !mainWin || mainWin.isDestroyed()) return; const w = mainWin; byeSaid = true; if (hiddenNow()) { w.webContents.send('app:save'); setTimeout(() => { try { w.destroy(); } catch {} app.quit(); }, 700); return; }
  w.webContents.send('app:bye'); setTimeout(() => { try { w.destroy(); } catch {} app.quit(); }, 2600);
}
ipcMain.on('close:answer', (_e, how) => { clearTimeout(closeAsk); closeAsk = how === 'asked' ? 1 : 0; if (how === 'tray') hideApp(); else if (how === 'quit') sayBye(); });
// the window went away while a song plays: the song waits at the bottom right until you're back (never over a game)
// everything in the songs' own window gets smaller with it (like the app itself does), so nothing lands on top of something else
function songsScale(pw) {
  let zt = 0; const scale = () => { clearTimeout(zt); if (pw.isDestroyed() || pw.isMinimized()) return; const [w, h] = pw.getContentSize(), z = Math.max(0.68, Math.min(1.5, Math.round(Math.min(w / 1000, h / 740) * 40) / 40)), s = z > 1 ? Math.max(1, Math.round(Math.min(w / 1500, h / 900) * 40) / 40) : z; if (Math.abs(pw.webContents.getZoomFactor() - s) > 0.01) pw.webContents.setZoomFactor(s); };
  scale(); pw.webContents.on('did-finish-load', scale); for (const ev of ['resize', 'restore', 'maximize', 'unmaximize']) pw.on(ev, () => { clearTimeout(zt); zt = setTimeout(scale, 120); });
}
// ---------- The songs in a window that stands on its own (solo.html) ----------
// Its own page and its own process: the app can be busy, paused for a game or stuck, and the songs and their window go on. It opens on the
// other screen (not the one the app is on), at its right half. The app keeps the data: this window sends what changed and the app saves it.
let solo = null, soloData = null, soloState = null, soloBye = null;
const songsWc = () => { try { return solo && !solo.isDestroyed() ? solo.webContents : mainWin?.webContents; } catch { return null; } };
const songsPids = () => { const s = new Set(); try { const fp = friends?.pid(); if (fp) s.add(fp); if (solo && !solo.isDestroyed()) s.add(solo.webContents.getOSProcessId()); const m = musicWc(); if (m) s.add(m.getOSProcessId()); } catch {} return s; };
function soloPlace() {
  const all = screen.getAllDisplays(), here = mainWin && !mainWin.isDestroyed() ? screen.getDisplayMatching(mainWin.getNormalBounds && mainWin.isMinimized() ? mainWin.getNormalBounds() : mainWin.getBounds()) : screen.getPrimaryDisplay(), a = (all.find((d) => d.id !== here.id) || here).workArea, w = Math.max(560, Math.round(a.width / 2));
  return { x: a.x + a.width - w, y: a.y, width: w, height: a.height };
}
ipcMain.handle('solo:open', (_e, d) => {
  if (solo && !solo.isDestroyed()) { if (solo.isMinimized()) solo.restore(); solo.show(); solo.focus(); return true; }
  soloData = d || {}; soloState = null; const w = solo = new BrowserWindow({ ...soloPlace(), minWidth: 560, minHeight: 480, show: false, frame: true, titleBarStyle: 'hidden', titleBarOverlay: { color: '#12151c', symbolColor: '#e9edf5', height: 46 }, autoHideMenuBar: true, backgroundColor: '#0b0d12', title: 'Silver Bullet Music', icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), webviewTag: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  popWins.set('songs', w); w.setMenu(null); songsScale(w); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.once('ready-to-show', () => { w.show(); });
  w.webContents.on('console-message', (...a) => { const { level, message, line, src } = said(a); if (level >= 2) log('songs window:', message, `(${String(src).split('/').pop()}:${line})`); });
  w.webContents.on('render-process-gone', (_e2, x) => { log('songs window gone:', x.reason); if (x.reason !== 'clean-exit') setTimeout(() => { try { w.webContents.reload(); } catch {} }, 800); });
  w.webContents.once('did-finish-load', () => { try { log('songs window: own process', w.webContents.getOSProcessId(), 'app', mainWin?.webContents.getOSProcessId()); } catch {} });
  // closing: it says what's in the queue first (not longer than a moment), then the app has the songs again
  w.on('close', (ev) => { if (soloBye) return; ev.preventDefault(); soloBye = { play: false }; try { w.webContents.send('solo:cmd', 'bye'); } catch {} setTimeout(() => { try { if (!w.isDestroyed()) w.destroy(); } catch {} }, 900); });
  w.on('closed', () => { const b = soloBye || {}; soloBye = null; if (solo === w) solo = null; if (popWins.get('songs') === w) popWins.delete('songs'); if (popHold.win === w) popHold.stop(); musicWcId = 0; try { mainWin?.webContents.send('solo:closed', b); } catch {} soloData = soloState = null; });
  w.loadFile(path.join(__dirname, 'solo.html')); return true;
});
ipcMain.handle('solo:ask', (e) => { if (!solo || solo.isDestroyed()) return null; const r = { data: soloData, state: soloState }; if (e.sender === solo.webContents && soloData?.resume) { soloData = { ...soloData }; delete soloData.resume; } return r; });
ipcMain.on('solo:save', (e, d) => { if (e.sender !== solo?.webContents) return; soloData = { ...soloData, ...d }; delete soloData.resume; try { mainWin?.webContents.send('solo:data', d); } catch {} });
ipcMain.on('solo:state', (e, s) => { if (e.sender !== solo?.webContents) return; soloState = s; try { mainWin?.webContents.send('solo:state', s); } catch {} });
ipcMain.on('solo:tell', (e, k, v) => { if (e.sender !== solo?.webContents) return; try { if (k === 'app') showApp(); mainWin?.webContents.send('solo:tell', k, v); } catch {} });
ipcMain.on('solo:cmd', (_e, k, ...a) => { try { if (solo && !solo.isDestroyed()) solo.webContents.send('solo:cmd', k, ...a); } catch {} });
ipcMain.on('solo:done', (e, b) => { if (e.sender !== solo?.webContents) return; soloBye = b || {}; try { solo.destroy(); } catch {} });
// keys for the songs that work from anywhere (you choose them; off until you switch them on)
let songKeys = []; ipcMain.handle('songs:keys', (_e, l) => { for (const k of songKeys) try { globalShortcut.unregister(k); } catch {} songKeys = []; const bad = []; for (const [id, k] of l || []) { try { if (k && globalShortcut.register(k, () => { try { songsWc()?.send('songs:act', id); } catch {} if (/^(list|next|prev|like)/.test(id) && !(mainWin?.isFocused() || solo?.isFocused())) setTimeout(songFlash, 350); })) songKeys.push(k); else if (k) bad.push(id); } catch { bad.push(id); } } return bad; });

let peekT = 0; function songPeek() { clearTimeout(peekT); peekT = setTimeout(() => { if ((hiddenNow() || covered) && trayS.on && trayS.peek !== false && !peekOff && !restState.game && !gamesRunning && !popWins.has('songs') && !miniUp()) { miniOpen('auto'); miniFeed(); } }, 500); }

// what a page wrote to its console: one object in newer Electrons, separate values in older ones
const said = ([e, level, message, line, src]) => (typeof e?.message === 'string' ? { level: { debug: 0, info: 1, warning: 2, error: 3 }[e.level] ?? 0, message: e.message, line: e.lineNumber, src: e.sourceId } : { level, message: String(message), line, src });
function createWindow() {
  const win = mainWin = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#07090e',
    autoHideMenuBar: true,
    title: 'Silver Bullet',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // the episode stays smooth while you're in another window
    },
  });
  // the watch page or the songs out in a window of their own (pop.js): a real window, at the right half of the screen the mouse is on
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    const n = /^sb-pop-(\w+)$/.exec(frameName || '')?.[1]; if (!n || url !== 'about:blank') return { action: 'deny' };
    const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, w = Math.max(560, Math.round(a.width / 2)); let b = { x: a.x + a.width - w, y: a.y, width: w, height: a.height };
    try { const k = JSON.parse(fs.readFileSync(POP_FILE(), 'utf8'))[n]; if (k && screen.getAllDisplays().some((d) => k.x < d.bounds.x + d.bounds.width - 80 && k.x + k.width > d.bounds.x + 80 && k.y >= d.bounds.y - 10 && k.y < d.bounds.y + d.bounds.height - 60)) b = k; } catch {}
    return { action: 'allow', overrideBrowserWindowOptions: { ...b, ...(n === 'songs' ? { width: Math.max(560, b.width), height: Math.max(480, b.height), minWidth: 560, minHeight: 480 } : { minWidth: 460, minHeight: 300 }), show: false, frame: true, titleBarStyle: 'hidden', titleBarOverlay: { color: '#12151c', symbolColor: '#e9edf5', height: 46 }, autoHideMenuBar: true, backgroundColor: '#0b0d12', icon: path.join(__dirname, 'assets', 'icon.png'), alwaysOnTop: false, parent: undefined, webPreferences: { webviewTag: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } } };
  });
  win.webContents.on('did-create-window', (pw, { frameName }) => {
    const n = String(frameName).slice(7); popWins.set(n, pw); pw.setMenu(null); pw.showInactive(); let t = 0; const keep = () => { clearTimeout(t); t = setTimeout(() => { try { if (pw.isFullScreen() || pw.isMinimized() || pw.isMaximized()) return; let o = {}; try { o = JSON.parse(fs.readFileSync(POP_FILE(), 'utf8')); } catch {} o[n] = pw.getBounds(); fs.writeFileSync(POP_FILE(), JSON.stringify(o)); } catch {} }, 600); };
    // the songs' own window: everything in it gets smaller with the window (like the app itself does), so nothing lands on top of something else
    if (n === 'songs') songsScale(pw);
    pw.on('move', keep); pw.on('resize', keep); pw.on('closed', () => { clearTimeout(t); if (popWins.get(n) === pw) popWins.delete(n); if (popHold.win === pw) popHold.stop(); });
    pw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  win.webContents.on('console-message', (...a) => {
    const { level, message, line, src } = said(a); if (level >= 2) log('console:', message, `(${String(src).split('/').pop()}:${line})`);
  });
  app.on('child-process-gone', (_e, d) => log('process gone:', d.type, d.reason, d.name || '', d.exitCode)); // e.g. the GPU process: videos go black when it restarts
  win.webContents.on('render-process-gone', (_e, d) => { log('renderer gone:', d.reason); if (d.reason !== 'clean-exit') setTimeout(() => { try { win.webContents.reload(); } catch {} }, 1500); }); // crashed: come back by itself
  // stuck: say so in the log, and if it stays stuck for a minute (a slow PC can need 20 s while it sets itself up), reload the screen (your data is saved)
  let hang = null;
  win.on('unresponsive', () => { log('window not responding'); clearTimeout(hang); hang = setTimeout(() => { log('still stuck, reloading'); try { win.webContents.forcefullyCrashRenderer(); } catch {} }, 60000); });
  win.on('responsive', () => { if (hang) log('window responding again'); clearTimeout(hang); hang = null; });
  win.webContents.on('did-fail-load', (_e, code, desc) => log('load failed:', code, desc));
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { try { miniWin?.destroy(); } catch {} for (const w of popWins.values()) try { w.destroy(); } catch {} });
  win.on('close', (ev) => { // say goodbye first, then really quit
    if (byeSaid || win.webContents.isDestroyed()) return; ev.preventDefault();
    if (tray && solo && soloState?.on) return hideApp(); // (a song is playing in its own window: only this one goes)
    if (trayS.close === 'tray' && tray) return hideApp(); if (trayS.close === 'quit' || !tray || closeAsk) return sayBye(); // (closed again while it was asking: it closes)
    if (hiddenNow()) showApp(); win.webContents.send('app:askclose'); closeAsk = setTimeout(() => { closeAsk = 0; sayBye(); }, 2000); // (a page that doesn't answer never holds the window open)
  });
  // "Watch with me" → share my screen: friends see this window (with its sound), nothing else on the PC
  try {
    session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
      // the app's own picture, straight from the page (not the window on the desktop): it keeps coming when the window is
      // covered or minimized, where a window capture turned black or froze
      try { if (!win.isDestroyed()) return cb({ video: win.webContents.mainFrame, audio: 'loopback' }); } catch {}
      require('electron').desktopCapturer.getSources({ types: ['window', 'screen'] }).then((srcs) => {
        const id = win.isDestroyed() ? '' : win.getMediaSourceId();
        const s = srcs.find((x) => x.id === id) || srcs.find((x) => x.id.startsWith('screen')) || srcs[0];
        cb(s ? { video: s, audio: 'loopback' } : {});
      }).catch(() => cb({}));
    });
  } catch (e) { log('screen share setup failed', e.message); }
  // Windows is shutting down or signing out: finish the last save and leave at once (it used to stay up to the end, starting its
  // helpers again and again while Windows was closing them: 300 crashes in 5 seconds)
  win.on('session-end', () => { byeSaid = true; log('Windows is closing'); Promise.race([saveQ, new Promise((r) => setTimeout(r, 1500))]).finally(() => app.exit(0)); });
  win.once('ready-to-show', () => { trayDraw(); if (process.argv.includes('--sb-tray') && tray) return; if (process.argv.includes('--sb-min')) return win.minimize(); win.maximize(); win.show(); }); // (back from an update it was minimised for: it stays so)
  win.on('page-title-updated', (e) => e.preventDefault());
  // The whole interface scales with the window, so it looks right windowed, borderless or full screen
  // Ctrl + mouse wheel makes everything a little bigger or smaller (a few steps, remembered)
  const ZF = path.join(app.getPath('userData'), 'zoom.json');
  let userZoom = 1; try { userZoom = JSON.parse(fs.readFileSync(ZF, 'utf8')).z || 1; } catch {}
  let zoomT = 0;
  const setZoom = (z) => {
    userZoom = Math.max(0.6, Math.min(1.6, Math.round(z * 20) / 20));
    clearTimeout(zoomT); zoomT = setTimeout(() => { fit(); try { fs.writeFileSync(ZF, JSON.stringify({ z: userZoom })); } catch {} }, 25); // a quick spin of the wheel is one change, not ten
    try { win.webContents.send('ui:zoom', Math.round(userZoom * 100)); } catch {}
  };
  win.webContents.on('zoom-changed', (_e, dir) => setZoom(userZoom + (dir === 'in' ? 0.05 : -0.05)));
  // over a site or a video: the site itself gets bigger or smaller, like any browser
  win.webContents.on('did-attach-webview', (_e, wc) => wc.on('zoom-changed', (_e2, dir) => { try { const z = Math.max(0.5, Math.min(3, Math.round((wc.getZoomFactor() + (dir === 'in' ? 0.1 : -0.1)) * 10) / 10)); wc.setZoomFactor(z); win.webContents.send('ui:zoom', Math.round(z * 100), true); } catch {} }));
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown' || !k.control || k.alt) return;
    if (k.key === '=' || k.key === '+') { e.preventDefault(); setZoom(userZoom + 0.05); } else if (k.key === '-') { e.preventDefault(); setZoom(userZoom - 0.05); } else if (k.key === '0') { e.preventDefault(); setZoom(1); }
  });
  ipcMain.removeAllListeners('ui:zoomreset'); ipcMain.on('ui:zoomreset', () => setZoom(1));
  ipcMain.removeAllListeners('ui:zoomby'); ipcMain.on('ui:zoomby', (_e, n) => setZoom(userZoom + (Number(n) > 0 ? 0.05 : -0.05)));
  const fit = () => {
    if (win.isDestroyed() || win.isMinimized()) return;
    const [w, h] = win.getContentSize();
    const z = Math.max(0.5, Math.min(1.8, Math.round(Math.min(w / 1600, h / 900) * userZoom * 40) / 40));
    if (Math.abs(win.webContents.getZoomFactor() - z) > 0.01) win.webContents.setZoomFactor(z);
  };
  // while you drag the edge (or Windows animates maximize / restore) dozens of sizes go by: the page is scaled once, when it settles.
  // Scaling it for every one of them laid the whole library out again each time, and the app hung.
  let fitT = 0; const fitSoon = () => { clearTimeout(fitT); fitT = setTimeout(fit, 140); };
  // minimised: the background video and every animation stop (the app keeps running at full speed otherwise, for a video on a second screen)
  const away = (on) => { try { if (!win.isDestroyed()) win.webContents.send('win:away', on); } catch {} };
  win.on('minimize', () => { away(true); songPeek(); }); win.on('hide', () => { away(true); songPeek(); });
  win.on('blur', () => leftApp(win)); for (const ev of ['focus', 'restore', 'show']) win.on(ev, miniBack);
  for (const ev of ['restore', 'show', 'maximize', 'unmaximize']) win.on(ev, () => { away(false); fitSoon(); });
  win.on('resize', fitSoon); win.on('enter-full-screen', fitSoon); win.on('leave-full-screen', fitSoon);
  win.webContents.on('did-finish-load', fit); win.webContents.on('did-finish-load', () => setTimeout(() => { if (hiddenNow()) away(true); }, 30000)); // (opened by the clock, or minimised: it never heard that it's away)
  win.webContents.once('did-finish-load', () => setTimeout(() => engine.opened(), 4000));
  hookDock(win); realBrowser.hook(win);
  log('started, electron', process.versions.electron, 'src', SRC_DIR);
}

// ---------- Silver Bullet as a real app ----------
// The first time it runs from the project, it sets itself up in %LOCALAPPDATA%\SilverBullet with its own
// "Silver Bullet.exe", icon, desktop and Start-menu shortcuts. The installed app refreshes its files from
// the project folder every time it opens (see boot.js).
const INSTALL_DIR = path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'SilverBullet');
const INSTALLED_EXE = path.join(INSTALL_DIR, 'Silver Bullet.exe');
function writeShortcuts() {
  const icon = path.join(INSTALL_DIR, 'resources', 'app', 'icon.ico');
  const opts = { target: INSTALLED_EXE, cwd: INSTALL_DIR, description: 'Silver Bullet — games, watch, music', icon, iconIndex: 0, appUserModelId: 'SilverBullet' };
  for (const lnk of [path.join(app.getPath('desktop'), 'Silver Bullet.lnk'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Silver Bullet.lnk')]) {
    try { shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', opts); } catch (e) { log('shortcut failed', lnk, e.message); }
  }
  // the old "Preview" shortcut pointed at the script launcher; the app replaces it
  try { const old = path.join(app.getPath('desktop'), 'Preview.lnk'); if (fs.existsSync(old)) fs.unlinkSync(old); } catch {}
}
async function installApp() {
  if (TEST_COPY) return;
  if (process.platform !== 'win32') return;
  try {
    const appDir = path.join(INSTALL_DIR, 'resources', 'app');
    const want = process.versions.electron;
    let have = ''; try { have = fs.readFileSync(path.join(INSTALL_DIR, 'electron-version.txt'), 'utf8').trim(); } catch {}
    if (!process.env.SB_INSTALLED && ((have !== want && !require('./engine').older(want, have)) || !fs.existsSync(INSTALLED_EXE))) { // (never an older one over a newer one)
      log('installing Silver Bullet app…');
      // Electron's own fs treats .asar files as folders; the plain one copies them as files
      await require('original-fs').promises.cp(path.dirname(process.execPath), INSTALL_DIR, { recursive: true, force: true });
      const ex = path.join(INSTALL_DIR, path.basename(process.execPath));
      if (fs.existsSync(ex) && ex !== INSTALLED_EXE) { try { fs.rmSync(INSTALLED_EXE, { force: true }); } catch {} fs.renameSync(ex, INSTALLED_EXE); }
      fs.writeFileSync(path.join(INSTALL_DIR, 'electron-version.txt'), want);
      log('installed', INSTALLED_EXE);
    }
    if (!fs.existsSync(INSTALLED_EXE)) return;
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, 'package.json'), JSON.stringify({ name: 'preview', productName: 'preview', version: '1.0.0', main: 'boot.js' }, null, 1));
    for (const f of ['boot.js']) fs.copyFileSync(path.join(__dirname, f), path.join(appDir, f));
    fs.copyFileSync(path.join(__dirname, 'assets', 'icon.ico'), path.join(appDir, 'icon.ico'));
    let src = SRC_DIR.replace(/[\\/]+$/, '');
    if (app.isPackaged && !process.env.SB_INSTALLED) { // the ready-made download: keep its code with the app, so the downloaded folder can be deleted
      src = path.join(INSTALL_DIR, 'src');
      let was = null; try { was = JSON.parse(fs.readFileSync(updFile(), 'utf8')); } catch {} // a download can be months old: it never goes over a copy that already came from GitHub
      if (!(was?.sha && was.main && was.main === codeSum(src))) { require('original-fs').cpSync(__dirname, src, { recursive: true, force: true }); try { fs.rmSync(updFile(), { force: true }); } catch {} }
    }
    let cur = {}; try { cur = JSON.parse(fs.readFileSync(path.join(appDir, 'boot.json'), 'utf8')); } catch {}
    if (cur.src !== src) fs.writeFileSync(path.join(appDir, 'boot.json'), JSON.stringify({ src }, null, 1));
    writeShortcuts();
  } catch (e) { log('install failed', e.message); }
}

// ---------- Data ----------
// If the file is there but can't be read (OneDrive or the antivirus holding it, or it broke), the app must not start empty:
// it would save that emptiness over your library. It's asked for again for a moment, then the newest daily copy is used.
ipcMain.handle('data:load', async () => {
  const f = dataFile(), read = (x) => { const d = JSON.parse(fs.readFileSync(x, 'utf8')); if (!Array.isArray(d?.pages)) throw new Error('no pages in it'); return d; };
  let why = null;
  for (let i = 0; i < 8; i++) {
    try { return read(f); } catch (e) { why = e; if (e.code === 'ENOENT') break; }
    if (why instanceof SyntaxError && i > 1) break; // broken, not busy: waiting won't help
    await new Promise((r) => setTimeout(r, 400));
  }
  const missing = why?.code === 'ENOENT', tmp = f + '.tmp';
  if (missing && !fs.existsSync(tmp)) return null; // a new PC: nothing saved yet
  log('app data could not be read:', why?.message);
  if (!missing) { try { fs.copyFileSync(f, f.replace(/\.json$/, `-broken-${Date.now()}.json`)); } catch {} } // kept, in case something in it is wanted
  let days = []; try { const dir = path.join(savesHome(), 'App data'); days = fs.readdirSync(dir).filter((x) => /^preview-data-[\d-]+\.json$/.test(x)).sort().reverse().map((x) => path.join(dir, x)); } catch {}
  for (const x of [tmp, ...days]) { try { const d = read(x); log('app data taken from', x); return d; } catch {} }
  return null;
});
// Saving never holds the app up: written in the background (to a temp file, then swapped in, so a crash can't leave half a file)
let saveQ = Promise.resolve(), saveSlowLogged = 0;
ipcMain.handle('data:save', (_e, data) => {
  const t0 = Date.now();
  const text = JSON.stringify(data);
  saveQ = saveQ.then(async () => {
    const f = dataFile(), tmp = f + '.tmp';
    await fs.promises.writeFile(tmp, text, 'utf8');
    await fs.promises.rename(tmp, f).catch(async () => { await fs.promises.writeFile(f, text, 'utf8'); });
  }).catch((e) => log('save failed', e.message));
  const ms = Date.now() - t0;
  if ((ms > 150 || text.length > 4e6) && Date.now() - saveSlowLogged > 600000) { saveSlowLogged = Date.now(); log(`save: ${Math.round(text.length / 1024)} KB took ${ms} ms`); }
  return true;
});

// ---------- Launching (with play-time tracking for .exe files) ----------
const runningGames = new Map(); // pid -> the game's .exe (so the phone can close a stuck one)
let gamesRunning = 0; // games started from here that are still open (the app stays quiet meanwhile)
// Every game's time is counted by playclock.js from what the pause helper sees, wherever the game was opened from. Without a
// helper on this PC we fall back to the launched .exe's own lifetime.
const clock = require('./playclock')({
  userData: app.getPath('userData'), dataFile, log, readLnk: (p) => readLnk(p), notGame: (x) => NOT_GAME.test(x) || SELF.test(x),
  cmdLine: (pid) => new Promise((res) => (+pid ? execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-CimInstance Win32_Process -Filter 'ProcessId=${+pid}').CommandLine`], { windowsHide: true, timeout: 15000 }, (_e, o) => res(String(o || '').trim())) : res(''))),
  send: (id, secs) => { try { if (!mainWin || mainWin.isDestroyed()) return false; mainWin.webContents.send('playtime', id, secs); return true; } catch { return false; } },
});
ipcMain.on('playtime:ready', () => clock.ready());
app.on('will-quit', () => clock.keep());
function trackSpawn(e, exe, args, itemId, isGame = true) {
  const started = Date.now();
  if (isGame) { gamesRunning++; clock.launch(itemId, clock.isEmu(exe)); if (miniKind === 'auto') miniHide(); }
  // Programs start with a clean environment (nothing of Electron's leaks into browsers or games)
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ELECTRON_|PREVIEW_|CHROME_)/i.test(k)));
  log('run', path.basename(exe), JSON.stringify(args).slice(0, 300));
  if (/\.(nsp|xci)$/i.test(args[args.length - 1] || '')) lastSwitchRom = args[args.length - 1];
  // Some emulators (Ryujinx) crash when started without normal console handles: those go through "start", like a double-click
  const viaStart = /^(ryujinx|lichii|eden|citron|sudachi|suyu|torzu|yuzu)\.exe$/i.test(path.basename(exe));
  const q = (a) => (/[\s"&()^]/.test(a) ? `"${String(a).replace(/"/g, '')}"` : a);
  const child = viaStart
    ? spawn('cmd.exe', ['/d', '/s', '/c', `"start "" /wait /d ${q(path.dirname(exe))} ${q(exe)} ${args.map(q).join(' ')}"`], { windowsHide: true, windowsVerbatimArguments: true, detached: true, stdio: 'ignore', env })
    : spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: 'ignore', env });
  child.on('error', (err) => log('run failed', exe, err.message));
  const runKey = child.pid || Date.now(); runningGames.set(runKey, exe);
  child.on('exit', (code) => {
    runningGames.delete(runKey);
    if (isGame) gamesRunning = Math.max(0, gamesRunning - 1);
    if (isGame && !gamesRunning && !sbw && restState.game) setRest(false, 'game closed'); // no helper on this PC: the launched game is all we know
    const secs = Math.round((Date.now() - started) / 1000);
    log('closed', path.basename(exe), 'after', secs + 's', 'code', code);
    if (secs > 20) setTimeout(() => backupSaves().catch(() => {}), 3000); // your progress goes to OneDrive right after you play
    if (secs < 90 || /ryujinx|lichii|eden|citron/i.test(path.basename(exe))) emuLogTail(exe); // keep what the emulator itself said (why a game closed)
    if (secs < 30 && code !== 0) { // crashed at once: Windows keeps the reason in its event log
      const ps = "Get-WinEvent -FilterHashtable @{LogName='Application'; StartTime=(Get-Date).AddMinutes(-3)} -MaxEvents 6 -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match '.NET Runtime|Application Error' } | Select-Object -First 2 | ForEach-Object { $_.Message }";
      execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 20000 }, (_err, out) => log('crash reason:', String(out || 'none').replace(/\s+\n/g, '\n').slice(0, 2500)));
    }
    // with a helper watching, the real session time is sent when the game actually closes (playclock.js),
    // so don't also count this launcher's short lifetime; without a helper, this is the best measure we have
    if (!(isGame && sbw) && !e.sender?.isDestroyed?.()) e.sender.send('playtime', itemId, secs);
  });
  child.unref();
}
// The last lines an emulator wrote in its own log (Ryujinx / yuzu family), copied into ours to see why a game didn't start
// Opens every emulator for a few seconds and closes it again: anything that crashes on start, or is missing, shows up in the log
async function emuSelfTest() {
  const have = installedEmus();
  const list = EMU_CATALOG.map((e) => ({ e, exe: (have.find((x) => x.id === e.id && fs.existsSync(x.exe)) || {}).exe || (e.existing || []).find((p) => fs.existsSync(p)) || foundExe(e.exe) })).filter((x) => x.exe);
  log('emulator check: testing', list.length);
  const res = [];
  for (const { e, exe } of list) {
    const r = await new Promise((resolve) => {
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ELECTRON_|PREVIEW_|CHROME_)/i.test(k)));
      const viaStart = /^(ryujinx|lichii|eden|citron|sudachi|suyu|torzu|yuzu)\.exe$/i.test(path.basename(exe));
      const child = viaStart ? spawn('cmd.exe', ['/d', '/s', '/c', `"start "" /wait /d "${path.dirname(exe)}" "${exe}""`], { windowsHide: true, windowsVerbatimArguments: true, env }) : spawn(exe, [], { cwd: path.dirname(exe), env, stdio: 'ignore' });
      let done = false;
      child.on('error', (err) => { if (!done) { done = true; resolve(`✗ ما اشتغل: ${err.message}`); } });
      child.on('exit', (code) => { if (!done) { done = true; resolve(code === 0 ? '✓ (قفل لحاله)' : `✗ طاح أول ما فتح (code ${code})`); } });
      setTimeout(() => { if (done) return; done = true; try { execFile('taskkill', ['/IM', path.basename(exe), '/T', '/F'], { windowsHide: true }, () => {}); child.kill(); } catch {} resolve('✓ يفتح'); }, 7000);
    });
    res.push(`${e.name}: ${r}`);
    log('emulator check:', e.name, r, exe);
    await new Promise((x) => setTimeout(x, 800));
  }
  log('emulator check done:\n   ' + res.join('\n   '));
  return res;
}
let lastSwitchRom = '';
function emuLogTail(exe) {
  try {
    const name = path.basename(exe).replace(/\.exe$/i, '');
    const dirs = [path.join(process.env.APPDATA || '', name, 'Logs'), path.join(process.env.APPDATA || '', name, 'log'), path.join(path.dirname(exe), 'Logs'), path.join(path.dirname(exe), 'portable', 'Logs'), path.join(path.dirname(exe), 'user', 'log')];
    for (const d of dirs) {
      if (!fs.existsSync(d)) continue;
      const f = fs.readdirSync(d).map((x) => path.join(d, x)).filter((x) => fs.statSync(x).isFile()).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
      if (!f) continue;
      const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
      const bad = lines.filter((l) => /error|exception|fail|missing|unable|invalid|crash/i.test(l)).slice(-12);
      log(`${name} log (${path.basename(f)}):\n` + (bad.length ? bad : lines.slice(-12)).map((l) => '   ' + l.slice(0, 260)).join('\n'));
      // Ryujinx lost the graphics card (Vulkan) on this game: next time it starts in OpenGL, with a fresh shader cache
      if (/ryujinx/i.test(name) && lines.some((l) => /ErrorDeviceLost/.test(l)) && lastSwitchRom) {
        const tid = (/\[(0100[0-9a-f]{12})\]/i.exec(path.basename(lastSwitchRom)) || [])[1];
        if (tid) {
          const cf = path.join(app.getPath('userData'), 'switch-compat.json');
          let c = {}; try { c = JSON.parse(fs.readFileSync(cf, 'utf8')); } catch {}
          if (c[tid.toLowerCase()] !== 'opengl') {
            c[tid.toLowerCase()] = 'opengl'; fs.writeFileSync(cf, JSON.stringify(c));
            try { fs.rmSync(path.join(process.env.APPDATA || '', 'Ryujinx', 'games', tid.toLowerCase(), 'cache'), { recursive: true, force: true }); } catch {}
            log('switch: this game crashed the graphics card in Vulkan; next start uses OpenGL', tid);
            mainWin?.webContents.send('rom:status', { step: 'compat', name: path.basename(lastSwitchRom) });
          }
        }
      }
      return;
    }
  } catch (err) { log('emu log read', err.message); }
}
// Read a shortcut with PowerShell (Electron's own reader crashes on some shortcuts)
function readLnk(p) {
  return new Promise((resolve) => {
    const ps = '$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:PV_LNK); Write-Output $s.TargetPath; Write-Output $s.Arguments';
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 8000, env: { ...process.env, PV_LNK: p } },
      (err, out) => { if (err) return resolve(null); const [t, a] = String(out).split(/\r?\n/); resolve({ target: (t || '').trim(), args: (a || '').trim() }); });
  });
}
ipcMain.handle('launch', async (e, target, itemId, args, isGame) => {
  isGame = isGame === true;
  if (spBrave && typeof target === 'string' && isSpotify(target) && await spWebShow(target)) return '';
  if (isGame && itemId) clock.launch(itemId); // so a program nobody knows yet is credited to this game
  try {
    if (typeof target === 'string' && /^[a-z]:[\\/]/i.test(target)) target = retroUnhide(target);
    if (typeof target === 'string') retroUnhideGame(target);
    if (/^shell:AppsFolder\\/i.test(target)) { spawn('explorer.exe', [target], { detached: true, stdio: 'ignore' }).unref(); return ''; } // Store / Xbox apps
    if (!isDrivePath(target) && /^[a-z][a-z0-9+.-]*:/i.test(target)) {
      await shell.openExternal(target); // spotify:, steam://, com.epicgames.launcher://, ...
      return '';
    }
    if (!fs.existsSync(target)) return 'الملف غير موجود: ' + target;
    // a game from Retro Project: it keeps the launch file as ".rpsaexe" and makes the ".exe" when it starts it; do the same
    // (a link to the same file: no extra space, the original isn't touched)
    if (/\.rpsaexe$/i.test(target)) {
      const exe = target.replace(/\.rpsaexe$/i, '.exe');
      if (!fs.existsSync(exe)) { try { fs.linkSync(target, exe); } catch { try { fs.copyFileSync(target, exe); } catch (x) { return 'ما قدرت أجهّز ملف التشغيل: ' + x.message; } } log('retro: made', exe); }
      target = exe;
    }
    if (/\.exe$/i.test(target)) { trackSpawn(e, target, Array.isArray(args) ? args : [], itemId, isGame); return ''; }
    if (/\.lnk$/i.test(target)) {
      try {
        const l = await readLnk(target);
        if (l && /\.exe$/i.test(l.target) && fs.existsSync(l.target)) {
          const a = (l.args || '').match(/"[^"]*"|\S+/g)?.map((x) => x.replace(/^"|"$/g, '')) || [];
          trackSpawn(e, l.target, a, itemId, isGame); return '';
        }
      } catch {}
    }
    return await shell.openPath(target); // '' on success, error text otherwise
  } catch (err) { return String(err.message || err); }
});

// Real icon of a program / shortcut / file, as a data URL
function psIcon(file) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    const ps = "Add-Type -AssemblyName System.Drawing; $i=[System.Drawing.Icon]::ExtractAssociatedIcon($env:PV_ICON); $b=$i.ToBitmap(); $m=New-Object IO.MemoryStream; $b.Save($m,[System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($m.ToArray())";
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, env: { ...process.env, PV_ICON: file }, maxBuffer: 4e6 },
      (err, out) => resolve(!err && out && out.trim().length > 100 ? 'data:image/png;base64,' + out.trim() : null));
  });
}
ipcMain.handle('file:icon', async (_e, p) => {
  // Shortcuts (.lnk) are read by PowerShell, never by Electron's own shortcut/icon calls:
  // some shortcuts (Kairos, for one) crash those calls and take the whole app down.
  try {
    if (/\.lnk$/i.test(p)) { const l = await readLnk(p); if (l?.target && /\.exe$/i.test(l.target) && fs.existsSync(l.target)) { const r = await psIcon(l.target); if (r) return r; } } // the program's own icon, without the shortcut arrow
    if (/\.(exe|ico|dll|lnk)$/i.test(p) && fs.existsSync(p)) { const r = await psIcon(p); if (r) return r; }
    if (/\.lnk$/i.test(p)) return null;
    const img = await app.getFileIcon(p, { size: 'large' });
    return img.isEmpty() ? null : img.toDataURL();
  } catch { return null; }
});
// ---------- a safety check before a file joins the app: Windows' own antivirus (Defender) scans it ----------
function defenderExe() {
  const cands = [];
  try { const plat = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows Defender', 'Platform'); for (const v of fs.readdirSync(plat).sort().reverse()) cands.push(path.join(plat, v, 'MpCmdRun.exe')); } catch {}
  cands.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Defender', 'MpCmdRun.exe'));
  return cands.find((c) => { try { return fs.existsSync(c); } catch { return false; } }) || '';
}
// the drives on this PC with their free space (to pick where a game installs)
ipcMain.handle('drives:list', () => {
  const out = [];
  for (const L of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
    const root = L + ':\\';
    try { if (!fs.existsSync(root)) continue; const st = fs.statfsSync(root); out.push({ root, free: st.bavail * st.bsize, total: st.blocks * st.bsize }); } catch {}
  }
  return out;
});
const scanCache = new Map();
ipcMain.handle('scan:file', async (_e, file) => {
  try {
    const st = fs.statSync(file), key = file.toLowerCase() + '|' + st.size + '|' + st.mtimeMs;
    if (scanCache.has(key)) return scanCache.get(key);
    const exe = defenderExe(); if (!exe) return { ok: true, unavailable: true };
    const t0 = Date.now();
    const r = await Promise.race([run(exe, ['-Scan', '-ScanType', '3', '-File', file, '-DisableRemediation'], { full: true }), new Promise((res) => setTimeout(() => res({ code: -2 }), 90000))]);
    const threat = (/Threat\s*:\s*(.+)/i.exec(r.out || '') || [])[1]?.trim() || '';
    const res = r.code === 2 || threat ? { ok: false, threat: threat || 'تهديد' } : r.code === 0 ? { ok: true } : { ok: true, unavailable: true };
    log(`scan ${path.basename(file)}: ${res.ok ? (res.unavailable ? 'could not scan (' + r.code + ')' : 'clean') : 'THREAT ' + res.threat} in ${Date.now() - t0}ms`);
    scanCache.set(key, res); return res;
  } catch (e) { return { ok: true, unavailable: true, error: e.message }; }
});
// what a dropped thing really is, so it lands in the right place: a shortcut is followed to what it opens,
// an internet shortcut gives its link, and a program's folder tells a game (Unity / Unreal / Steam files…) from an app
// a game dragged out of Playnite arrives as just its cover picture (no path, no name): its picture lives in
// Playnite's library under the game's id, so the id gives the game back: its name from the library, started by Playnite
let playniteDirs = null;
async function findPlaynite() {
  if (playniteDirs) return playniteDirs;
  const cands = new Set([path.join(process.env.APPDATA || '', 'Playnite'), path.join(process.env.LOCALAPPDATA || '', 'Playnite'), 'C:\\Playnite', 'C:\\Program Files\\Playnite', 'C:\\Retro Project\\Playnite']);
  // a portable Playnite that's open right now (it may be renamed, like "Retro Project")
  const running = await new Promise((r) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', "Get-Process | Where-Object { $_.Path } | ForEach-Object { $_.Path }"], { windowsHide: true, timeout: 15000, maxBuffer: 4e6 }, (_e, o) => r(String(o || '').split(/\r?\n/))));
  for (const p of running) { const d = path.dirname(p.trim()); if (d && fs.existsSync(path.join(d, 'library', 'files'))) cands.add(d); }
  playniteDirs = [...cands].filter((d) => { try { return fs.existsSync(path.join(d, 'library', 'files')); } catch { return false; } });
  log('playnite libraries:', playniteDirs.join(' | ') || 'none');
  return playniteDirs;
}
function guidBytes(g) { const h = g.replace(/-/g, ''); const b = Buffer.from(h, 'hex'); return Buffer.concat([Buffer.from(b.subarray(0, 4)).reverse(), Buffer.from(b.subarray(4, 6)).reverse(), Buffer.from(b.subarray(6, 8)).reverse(), b.subarray(8)]); }
function playniteName(dir, id) {
  for (const db of ['games.db', 'games.db.bak']) {
    let buf; try { buf = fs.readFileSync(path.join(dir, 'library', db)); } catch { continue; }
    const gb = guidBytes(id), key = Buffer.from([0x02, ...Buffer.from('Name'), 0x00]);
    for (let at = buf.indexOf(gb); at >= 0; at = buf.indexOf(gb, at + 1)) {
      const k = buf.indexOf(key, at); if (k < 0 || k - at > 6000) continue;
      const len = buf.readInt32LE(k + key.length); if (len < 2 || len > 400) continue;
      const name = buf.toString('utf8', k + key.length + 4, k + key.length + 3 + len).trim(); if (name) return name;
    }
  }
  return '';
}
ipcMain.handle('playnite:find', async (_e, fileName) => {
  const f = path.basename(String(fileName || '')); if (!f || /[\\/]/.test(f)) return null;
  for (const dir of await findPlaynite()) {
    const files = path.join(dir, 'library', 'files');
    let ids = []; try { ids = fs.readdirSync(files); } catch { continue; }
    const id = ids.find((x) => fs.existsSync(path.join(files, x, f)));
    if (!id) continue;
    const exes = (() => { try { return fs.readdirSync(dir).filter((x) => /\.exe$/i.test(x)); } catch { return []; } })();
    const exe = exes.find((x) => /^playnite\.desktopapp\.exe$/i.test(x)) || exes.find((x) => !/fullscreen|toolbox|unins|crash|update|vc_?redist|setup/i.test(x));
    const r = { id, name: playniteName(dir, id), cover: path.join(files, id, f), exe: exe ? path.join(dir, exe) : '' };
    log('playnite drop:', f, '->', r.name || '(no name)', id);
    return r;
  }
  return null;
});
ipcMain.handle('drop:sniff', (_e, p) => {
  const out = { kind: 'file', target: p, url: '', game: false, name: '' };
  try {
    let t = String(p || '');
    if (/\.url$/i.test(t)) { const m = /^\s*URL\s*=\s*(.+)$/im.exec(fs.readFileSync(t, 'utf8')); if (m) { out.kind = 'url'; out.url = m[1].trim(); return out; } }
    if (/\.lnk$/i.test(t)) { try { const l = shell.readShortcutLink(t); if (l?.target) { t = l.target; out.target = t; } } catch {} }
    if (/^(https?|steam|com\.epicgames\.launcher|uplay|origin2?|battlenet|spotify):/i.test(t)) { out.kind = 'url'; out.url = t; return out; }
    const st = fs.statSync(t);
    const dir = st.isDirectory() ? t : path.dirname(t);
    out.kind = st.isDirectory() ? 'folder' : /\.exe$/i.test(t) ? 'exe' : 'file';
    if (out.kind === 'exe' || out.kind === 'folder') {
      let names = []; try { names = fs.readdirSync(dir).map((x) => x.toLowerCase()); } catch {}
      const sig = names.some((n) => /^(unityplayer\.dll|unitycrashhandler(32|64)?\.exe|steam_api(64)?\.dll|steam_appid\.txt|eossdk-win64-shipping\.dll|galaxy(64)?\.dll|easyanticheat|battleye|d3dcompiler_47\.dll|.*_data|engine|binaries|content|paks|gameassembly\.dll|bink2w64\.dll|fmod(studio)?\.dll|openal32\.dll|xinput1_3\.dll|physx.*\.dll|nw\.dll|renpy|www|data\.win|game\.rgss.*)$/.test(n));
      const where = /steamapps|epic games|riot games|ubisoft|ea games|rockstar games|gog games|gog galaxy|[\\/]games[\\/]|xboxgames|battle\.net|itch|heroic/i.test(t);
      const appish = /(program files[^\\/]*[\\/](microsoft|google|mozilla|adobe|nvidia|amd|intel|windowsapps|common files)|discord|spotify|obs|chrome|brave|firefox|edge|zoom|teams|whatsapp|telegram|vlc|notepad|office|code\.exe|visual studio)/i.test(t);
      out.game = !appish && (where || sig);
    }
  } catch (e) { out.err = e.message; }
  return out;
});
ipcMain.handle('file:info', (_e, p) => {
  try {
    const st = fs.statSync(p);
    let name = path.basename(p).replace(/\.(lnk|exe|url|bat)$/i, '');
    return { exists: true, dir: st.isDirectory(), name };
  } catch { return { exists: false }; }
});

// ---------- Shared torrents: a folder you share with your people (OneDrive / Google Drive). A .torrent anyone puts
// there shows up in everyone's torrent tab; the ones you save go there too ----------
const shareCfgF = () => path.join(app.getPath('userData'), 'torshare.json');
let torShare = (() => { try { return JSON.parse(fs.readFileSync(shareCfgF(), 'utf8')); } catch { return {}; } })();
let torShareWatch = null;
function torShareScan() {
  if (!torShare.dir || !fs.existsSync(torShare.dir)) return;
  torShare.seen ||= [];
  let files = []; try { files = fs.readdirSync(torShare.dir).filter((f) => /\.torrent$/i.test(f)); } catch { return; }
  for (const f of files) if (!torShare.seen.includes(f)) { torShare.seen.push(f); mainWin?.webContents.send('torshare:file', path.join(torShare.dir, f)); }
  try { fs.writeFileSync(shareCfgF(), JSON.stringify(torShare)); } catch {}
}
function torShareStart() {
  try { torShareWatch?.close(); } catch {} torShareWatch = null;
  if (!torShare.dir || !fs.existsSync(torShare.dir)) return;
  try { torShareWatch = fs.watch(torShare.dir, () => { clearTimeout(torShareStart._t); torShareStart._t = setTimeout(torShareScan, 2500); }); } catch (e) { log('shared torrents watch failed', e.message); }
  setTimeout(torShareScan, 6000);
}
ipcMain.handle('torshare:set', (_e, dir) => { torShare = { dir: dir || '', seen: dir && dir === torShare.dir ? torShare.seen : [] }; try { fs.writeFileSync(shareCfgF(), JSON.stringify(torShare)); } catch {} torShareStart(); return torShare.dir; });
ipcMain.handle('torshare:get', () => torShare.dir || '');
ipcMain.handle('torshare:put', (_e, file) => { // one you saved → into the shared folder for the others
  try { if (!torShare.dir || !fs.existsSync(file)) return false; const name = path.basename(file); const to = path.join(torShare.dir, name); (torShare.seen ||= []).includes(name) || torShare.seen.push(name); if (!fs.existsSync(to)) fs.copyFileSync(file, to); fs.writeFileSync(shareCfgF(), JSON.stringify(torShare)); return true; } catch (e) { log('shared torrent copy failed', e.message); return false; }
});
app.whenReady().then(() => setTimeout(torShareStart, 3000));
ipcMain.handle('pick:dir', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('paths', () => {
  const mods = path.join(SRC_DIR, 'Mods');
  try { fs.mkdirSync(mods, { recursive: true }); } catch {}
  return { mods, src: SRC_DIR };
});

// ---------- Emulators ----------
const COMMON_EMUS = [
  ['ps2', 'C:\\Program Files\\PCSX2\\pcsx2-qt.exe'],
  ['ps1', 'C:\\Program Files\\DuckStation\\duckstation-qt-x64-ReleaseLTCG.exe'],
  ['psp', 'C:\\Program Files\\PPSSPP\\PPSSPPWindows64.exe'],
  ['gc', 'C:\\Program Files\\Dolphin\\Dolphin.exe'],
  ['gc', 'C:\\Program Files\\Dolphin-x64\\Dolphin.exe'],
  ['ps3', 'C:\\RPCS3\\rpcs3.exe'],
];
ipcMain.handle('emu:detect', () => [...COMMON_EMUS, ...installedEmus().filter((e) => e.platform).map((e) => [e.platform, e.exe])]
  .filter(([, p]) => fs.existsSync(p)).map(([platform, exe]) => ({ platform, exe })));

// ---------- Emulator installer: official builds, straight from each project's own releases ----------
// Each one lands in %USERPROFILE%\Emulators\<name> as a portable copy (no installers, no admin).
const EMU_ROOT = path.join(require('os').homedir(), 'Emulators');
const EMU_CATALOG = [
  { id: 'retroarch', name: 'RetroArch', desc: 'محاكي شامل لأجهزة كثيرة (أتاري، سيغا، نينتندو القديمة...)', exe: /^retroarch\.exe$/i,
    url: async () => 'https://buildbot.libretro.com/nightly/windows/x86_64/RetroArch.7z', file: 'RetroArch.7z' },
  { id: 'duckstation', name: 'DuckStation', desc: 'محاكي بلايستيشن 1 — سوني', platform: 'ps1', exe: /^duckstation-qt.*\.exe$/i, gh: 'stenzek/duckstation', asset: /^duckstation-windows-x64-release\.zip$/i },
  { id: 'pcsx2', name: 'PCSX2', desc: 'محاكي بلايستيشن 2 — سوني', platform: 'ps2', exe: /^pcsx2-qt\.exe$/i, gh: 'PCSX2/pcsx2', asset: /windows-x64-Qt\.7z$/i,
    existing: ['C:\\Program Files\\PCSX2\\pcsx2-qt.exe'] },
  { id: 'rpcs3', name: 'RPCS3', desc: 'محاكي بلايستيشن 3 — سوني', platform: 'ps3', exe: /^rpcs3\.exe$/i, gh: 'RPCS3/rpcs3-binaries-win', asset: /_win64.*\.7z$/i, existing: ['C:\\RPCS3\\rpcs3.exe'] },
  { id: 'shadps4', name: 'shadPS4', desc: 'محاكي بلايستيشن 4 — سوني (يشغّل جزء من الألعاب)', platform: 'ps4', exe: /^shadps4.*\.exe$/i, gh: 'shadps4-emu/shadPS4', asset: /win64.*\.zip$/i },
  { id: 'ppsspp', name: 'PPSSPP', desc: 'محاكي PSP — سوني (الجهاز المحمول)', platform: 'psp', exe: /^ppssppwindows64\.exe$/i,
    url: async () => { const h = await (await net.fetch('https://www.ppsspp.org/download/')).text(); const m = /\/files\/[\d_]+\/ppsspp_win\.zip/i.exec(h); return m && 'https://www.ppsspp.org' + m[0]; },
    file: 'ppsspp_win.zip', existing: ['C:\\Program Files\\PPSSPP\\PPSSPPWindows64.exe'] },
  { id: 'vita3k', name: 'Vita3K', desc: 'محاكي بلايستيشن فيتا — سوني (تجريبي)', exe: /^vita3k\.exe$/i, gh: 'Vita3K/Vita3K', asset: /^windows-latest\.zip$/i, tag: 'continuous' },
  { id: 'dolphin', name: 'Dolphin', desc: 'محاكي جيم كيوب و Wii — نينتندو', platform: 'gc', exe: /^dolphin\.exe$/i,
    url: async () => { let h = ''; try { const r = await net.fetch('https://dolphin-emu.org/download/', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36' } }); h = await r.text(); } catch {} const m = /(?:https:)?\/\/dl\.dolphin-emu\.org\/(?:releases|builds)\/[\w./-]+?-x64\.7z/i.exec(h); return m ? (m[0].startsWith('//') ? 'https:' + m[0] : m[0]) : 'https://dl.dolphin-emu.org/releases/2609b/dolphin-2609b-x64.7z'; },
    file: 'dolphin.7z', existing: ['C:\\Program Files\\Dolphin\\Dolphin.exe', 'C:\\Program Files\\Dolphin-x64\\Dolphin.exe'] },
  { id: 'cemu', name: 'Cemu', desc: 'محاكي Wii U — نينتندو', platform: 'wiiu', exe: /^cemu\.exe$/i, gh: 'cemu-project/Cemu', asset: /windows-x64\.zip$/i },
  { id: 'gopher64', name: 'gopher64', desc: 'محاكي نينتندو 64', platform: 'n64', exe: /^gopher64.*\.exe$/i, gh: 'gopher64/gopher64', asset: /windows.*(x86_64|x64).*\.(exe|zip)$/i },
  { id: 'snes9x', name: 'Snes9x', desc: 'محاكي سوبر نينتندو (SNES)', platform: 'snes', exe: /^snes9x-x64\.exe$/i, gh: 'snes9xgit/snes9x', asset: /win32-x64\.zip$/i },
  { id: 'mesen', name: 'Mesen', desc: 'محاكي نينتندو (NES) وسوبر نينتندو وجيم بوي', exe: /^mesen\.exe$/i, gh: 'SourMesen/Mesen2', asset: /windows.*\.zip$/i, localOnly: true }, // needs .NET installed: fails on many PCs, ares covers the same
  { id: 'ares', name: 'ares', desc: 'محاكي شامل: نينتندو (NES، سوبر، 64، جيم بوي)، سيغا (ميغا درايف، ماستر سيستم)، PC Engine وغيرها', exe: /^ares\.exe$/i, gh: 'ares-emulator/ares', asset: /^ares-windows-x64\.zip$/i },
  { id: 'stella', name: 'Stella', desc: 'محاكي أتاري 2600', exe: /^stella\.exe$/i, gh: 'stella-emu/stella', asset: /windows\.zip$/i },
  { id: 'mgba', name: 'mGBA', desc: 'محاكي جيم بوي أدفانس وجيم بوي — نينتندو', platform: 'gba', exe: /^mgba\.exe$/i, gh: 'mgba-emu/mgba', asset: /win64\.7z$/i },
  { id: 'melonds', name: 'melonDS', desc: 'محاكي نينتندو DS', platform: 'nds', exe: /^melonds\.exe$/i, gh: 'melonDS-emu/melonDS', asset: /windows.*x86_64.*\.zip$|win.*x64.*\.zip$/i },
  { id: 'azahar', name: 'Azahar', desc: 'محاكي نينتندو 3DS', platform: '3ds', exe: /^azahar\.exe$/i, gh: 'azahar-emu/azahar', asset: /^azahar-windows-msvc-[\d.]+\.zip$/i },
  { id: 'flycast', name: 'Flycast', desc: 'محاكي سيغا دريم كاست', platform: 'dc', exe: /^flycast\.exe$/i, gh: 'flyinghead/flycast', asset: /win64.*\.zip$/i },
  { id: 'xemu', name: 'xemu', desc: 'محاكي إكس بوكس الأول — مايكروسوفت', platform: 'xbox', exe: /^xemu\.exe$/i, gh: 'xemu-project/xemu', asset: /^xemu-win-x86_64-release\.zip$/i },
  { id: 'ryujinx', name: 'Ryujinx', desc: 'محاكي نينتندو سويتش (يحتاج مفاتيح من جهازك)', platform: 'switch', exe: /^ryujinx\.exe$/i, file: 'ryujinx.zip',
    url: async () => { // Ryubing: the maintained Ryujinx; its own site first, GitHub copies after
      const pick = (assets) => (assets || []).find((a) => /win_x64\.zip$/i.test(a.name) && !/arm|sdl2-headless|headless/i.test(a.name));
      try { const j = await (await net.fetch('https://git.ryujinx.app/api/v1/repos/ryubing/ryujinx/releases?limit=5', { headers: { 'User-Agent': 'SilverBullet/1.0', Accept: 'application/json' } })).json();
        for (const r of Array.isArray(j) ? j : []) { if (r.prerelease) continue; const a = pick(r.assets); if (a) return a.browser_download_url; } } catch (e) { log('ryujinx site', e.message); }
      for (const repo of ['Ryubing/Stable-Releases', 'Ryubing/Ryujinx']) {
        try { const r = await (await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { 'User-Agent': 'SilverBullet', Accept: 'application/vnd.github+json' } })).json(); const a = pick(r.assets); if (a) return a.browser_download_url; else log('ryujinx assets', repo, (r.assets || []).map((x) => x.name).join(' | ') || r.message); } catch (e) { log('ryujinx gh', repo, e.message); }
      }
      return null;
    } },
  // Switch emulators people install themselves: never downloaded by us, but used when they're on the PC
  { id: 'eden', name: 'Eden', desc: 'محاكي نينتندو سويتش (الأكثر تطوراً، يحتاج مفاتيح من جهازك)', platform: 'switch', exe: /^eden\.exe$/i, file: 'eden.zip',
    url: async () => { // its own code server (Forgejo); the stable Windows x64 build
      try {
        const j = await (await net.fetch('https://git.eden-emu.dev/api/v1/repos/eden-emu/eden/releases?limit=10', { headers: { 'User-Agent': 'SilverBullet/1.0', Accept: 'application/json' } })).json();
        for (const r of Array.isArray(j) ? j : []) {
          if (r.prerelease || r.draft) continue;
          const win = (r.assets || []).filter((a) => /windows/i.test(a.name) && /\.(zip|7z)$/i.test(a.name) && !/arm|aarch|pdb|debug|symbols/i.test(a.name));
          const a = win.find((x) => /amd64|x64|x86_64/i.test(x.name) && /msvc/i.test(x.name) && !/pgo|clang/i.test(x.name)) || win.find((x) => /amd64|x64|x86_64/i.test(x.name)) || win[0];
          if (a) return a.browser_download_url;
          log('eden assets', r.tag_name, (r.assets || []).map((x) => x.name).join(', '));
        }
      } catch (e) { log('eden site', e.message); }
      return null;
    } },
  ...['Lichii', 'Citron', 'Sudachi', 'Suyu', 'Torzu', 'Yuzu'].map((n) => ({ id: n.toLowerCase(), name: n, desc: 'محاكي نينتندو سويتش (لقيته على جهازك)', platform: 'switch', exe: new RegExp(`^${n}\\.exe$`, 'i'), localOnly: true })),
  { id: 'xenia', name: 'Xenia Canary', desc: 'محاكي إكس بوكس 360 — مايكروسوفت', platform: 'x360', exe: /^xenia_canary\.exe$/i, gh: 'xenia-canary/xenia-canary-releases', asset: /^xenia_canary(?!.*linux).*\.zip$/i },
];
const emuIndexFile = () => path.join(app.getPath('userData'), 'emulators.json');
// ---------- Emulators you installed yourself, anywhere usual on the PC ----------
const foundEmusFile = () => path.join(app.getPath('userData'), 'found-emus.json');
let foundEmus = []; try { foundEmus = JSON.parse(fs.readFileSync(path.join(require('electron').app.getPath('userData'), 'found-emus.json'), 'utf8')); } catch {}
function foundExe(re) { return foundEmus.find((f) => re.test(path.basename(f)) && fs.existsSync(f)) || null; }
async function scanForEmus() {
  const home = require('os').homedir();
  const roots = [path.join(home, 'Desktop'), path.join(home, 'OneDrive', 'Desktop'), path.join(home, 'Downloads'), path.join(home, 'Documents'), path.join(home, 'OneDrive', 'Documents'),
    process.env.LOCALAPPDATA, path.join(process.env.LOCALAPPDATA || '', 'Programs'), process.env.APPDATA, 'C:\\Program Files', 'C:\\Program Files (x86)', 'C:\\Emulators', 'C:\\Games', 'D:\\', 'D:\\Emulators', 'D:\\Games', EMU_ROOT].filter(Boolean);
  const res = EMU_CATALOG.map((e) => e.exe);
  const skip = /^(windows|node_modules|\$recycle\.bin|system volume information|microsoft|nvidia.*|steamapps|common|packages|temp|cache|.*cache.*)$/i;
  const out = new Set();
  const walk = async (d, depth) => {
    let ents = []; try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const x of ents) {
      const f = path.join(d, x.name);
      if (x.isFile() && /\.exe$/i.test(x.name) && res.some((r) => r.test(x.name))) out.add(f);
      else if (x.isDirectory() && depth > 0 && !skip.test(x.name)) await walk(f, depth - 1);
    }
  };
  for (const r of roots) await walk(r, 3);
  foundEmus = [...out];
  try { fs.writeFileSync(foundEmusFile(), JSON.stringify(foundEmus, null, 1)); } catch {}
  log('emulators found on this PC:', [...new Set(foundEmus.map((f) => path.basename(f).toLowerCase()))].join(', ') || 'none');
  return foundEmus;
}
function installedEmus() { try { return JSON.parse(fs.readFileSync(emuIndexFile(), 'utf8')); } catch { return []; } }
function findExe(dir, re, depth = 3) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  for (const d of ents) if (d.isFile() && re.test(d.name)) return path.join(dir, d.name);
  if (depth > 0) for (const d of ents) if (d.isDirectory()) { const f = findExe(path.join(dir, d.name), re, depth - 1); if (f) return f; }
  return null;
}
function run(cmd, args, opts = {}) {
  if (cmd === 'tar' && process.platform === 'win32') { const t = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'); if (fs.existsSync(t)) cmd = t; } // Windows' own (it opens zip and rar); another tar, like Git's, doesn't
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { windowsHide: true, ...opts });
    let err = '', out = '';
    p.stderr?.on('data', (d) => { err += d; if (err.length > 20000) err = err.slice(-8000); });
    p.stdout?.on('data', (d) => { out += d; if (out.length > 20000) out = out.slice(-8000); });
    p.on('error', (e) => resolve({ code: -1, err: e.message }));
    // the end of an error message is the useful part (Python puts the actual error last)
    p.on('exit', (code) => resolve({ code, err: err.length > 700 ? err.slice(0, 150) + ' … ' + err.slice(-550) : err, out: opts.full ? out : out.slice(-600) }));
  });
}
async function download(url, file, onPct) {
  const res = await net.fetch(url, { headers: { 'User-Agent': 'Preview-Launcher' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const total = Number(res.headers.get('content-length')) || 0;
  const out = fs.createWriteStream(file);
  const reader = res.body.getReader();
  let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
    if (Date.now() - last > 400) { last = Date.now(); onPct(total ? Math.round((got / total) * 100) : 0, got, total); }
  }
  await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
  return got;
}
async function sevenZip() {
  const exe = path.join(EMU_ROOT, '_tools', '7zr.exe');
  if (fs.existsSync(exe)) return exe;
  fs.mkdirSync(path.dirname(exe), { recursive: true });
  await download('https://www.7-zip.org/a/7zr.exe', exe, () => {});
  return exe;
}
async function extract(file, dir) {
  fs.mkdirSync(dir, { recursive: true });
  if (/\.exe$/i.test(file)) { fs.copyFileSync(file, path.join(dir, path.basename(file))); return; }
  if (/\.zip$/i.test(file)) {
    let r = await run('tar', ['-xf', file, '-C', dir]);
    if (r.code !== 0) r = await run('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${file}' -DestinationPath '${dir}' -Force`]);
    if (r.code !== 0) throw new Error('unzip ' + r.err);
  } else {
    const r = await run(await sevenZip(), ['x', file, '-o' + dir, '-y']);
    if (r.code !== 0) throw new Error('7z ' + r.err);
  }
}
async function resolveUrl(e) {
  if (e.url) return { url: await e.url(), file: e.file, tag: '' };
  const api = `https://api.github.com/repos/${e.gh}/releases/${e.tag ? 'tags/' + e.tag : 'latest'}`;
  const rel = await (await net.fetch(api, { headers: { 'User-Agent': 'Preview-Launcher', Accept: 'application/vnd.github+json' } })).json();
  const list = (rel.assets || []).filter((x) => e.asset.test(x.name) && !/symbols|pdb|debug|arm64/i.test(x.name));
  const a = (e.prefer && list.find((x) => e.prefer.test(x.name))) || list[0];
  if (!a) { log('emu assets', e.name, (rel.assets || []).map((x) => x.name).join(' | ')); throw new Error('no windows build in ' + (rel.tag_name || rel.message || 'release')); }
  return { url: a.browser_download_url, file: a.name, tag: rel.tag_name || '' };
}
let emuInstalling = null;

// ---------- Storage: how much space each installed game takes, and freeing it (saves are kept, and copied to OneDrive) ----------
const sizeCache = new Map();
async function dirSize(d, depth = 0) {
  let total = 0, ents = [];
  try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return 0; }
  for (const x of ents) {
    const f = path.join(d, x.name);
    if (x.isDirectory()) { if (depth < 12) total += await dirSize(f, depth + 1); }
    else { try { total += (await fs.promises.stat(f)).size; } catch {} }
  }
  return total;
}
function romFootprint(rom) { // the game file, plus its own folder when the game lives in one (cue/bin, extracted games)
  const gamesRoot = path.join(EMU_ROOT, 'Games');
  const dir = path.dirname(rom), parent = path.dirname(dir);
  const ownFolder = path.dirname(parent) === gamesRoot && dir.toLowerCase() !== parent.toLowerCase(); // Games\<console>\<game>\file
  return ownFolder ? { kind: 'dir', path: dir } : { kind: 'file', path: rom };
}
ipcMain.handle('storage:scan', async (_e, items) => {
  const out = [];
  for (const it of items) {
    try {
      let size = 0, where = '', can = false;
      if (it.rom && fs.existsSync(it.rom)) { const f = romFootprint(it.rom); size = f.kind === 'dir' ? await dirSize(f.path) : fs.statSync(f.path).size; where = f.path; can = true; }
      else {
        const sid = /^steam:\/\/rungameid\/(\d+)/.exec(it.target || '')?.[1];
        const dir = sid ? await steamGameDir(sid) : (/^[a-z]:\\/i.test(it.target || '') && fs.existsSync(it.target) ? path.dirname(it.target) : null);
        if (dir && fs.existsSync(dir) && !/^[a-z]:\\(program files( \(x86\))?|windows)\\?$/i.test(dir)) {
          if (!sizeCache.has(dir)) sizeCache.set(dir, await dirSize(dir));
          size = sizeCache.get(dir); where = dir; can = !!sid;
        }
      }
      out.push({ id: it.id, size, where, can });
    } catch { out.push({ id: it.id, size: 0, where: '', can: false }); }
  }
  return out;
});
ipcMain.handle('storage:delete', async (_e, it) => {
  try {
    await backupSaves(); // progress first, always
    if (it.rom && fs.existsSync(it.rom)) {
      const f = romFootprint(it.rom);
      if (f.kind === 'dir') { const far = require('./mover').behind(f.path); if (far) fs.rmSync(far, { recursive: true, force: true }); fs.rmSync(f.path, { recursive: true, force: true }); } // (moved to another disk: the files behind the link go too)
      else {
        // .cue/.gdi bring their track files along
        if (/\.(cue|gdi)$/i.test(it.rom)) { const txt = readText(it.rom) || ''; for (const m of txt.matchAll(/FILE\s+"([^"]+)"/gi)) { try { fs.unlinkSync(path.join(path.dirname(it.rom), m[1])); } catch {} } }
        fs.unlinkSync(it.rom);
      }
      log('game files deleted', it.name, f.path);
      return { ok: true };
    }
    const sid = /^steam:\/\/rungameid\/(\d+)/.exec(it.target || '')?.[1];
    if (sid) { await shell.openExternal(`steam://uninstall/${sid}`); log('steam uninstall asked', it.name); return { ok: true, steam: true }; }
    return { ok: false, msg: 'هذي اللعبة تنحذف من برنامجها نفسه (المتجر أو مثبّتها)' };
  } catch (e) { log('game delete failed', e.message); return { ok: false, msg: e.message }; }
});
// Saves of every emulator, copied to OneDrive (so they're in the cloud too) — at start and whenever a game closes
const SAVE_SPOTS = () => {
  const ad = process.env.APPDATA || '', home = require('os').homedir(), E = EMU_ROOT;
  return [
    ['Switch (Ryujinx)', path.join(ad, 'Ryujinx', 'bis', 'user', 'save')],
    ['Switch (Lichii)', path.join(ad, 'lichii', 'nand', 'user', 'save')],
    ['Switch (Eden)', path.join(ad, 'eden', 'nand', 'user', 'save')],
    ['PS1 (DuckStation)', path.join(E, 'DuckStation', 'memcards')],
    ['PS2 (PCSX2)', path.join(home, 'Documents', 'PCSX2', 'memcards')],
    ['PSP (PPSSPP)', path.join(E, 'PPSSPP', 'memstick', 'PSP', 'SAVEDATA')],
    ['PSP (PPSSPP docs)', path.join(home, 'Documents', 'PPSSPP', 'PSP', 'SAVEDATA')],
    ['GameCube (Dolphin)', path.join(E, 'Dolphin', 'Dolphin-x64', 'User', 'GC')],
    ['Wii (Dolphin)', path.join(E, 'Dolphin', 'Dolphin-x64', 'User', 'Wii', 'title')],
    ['3DS (Azahar)', path.join(ad, 'Azahar', 'sdmc')],
    ['Wii U (Cemu)', path.join(E, 'Cemu', 'Cemu_2.6', 'portable', 'mlc01', 'usr', 'save')],
    ['PS3 (RPCS3)', path.join(E, 'RPCS3', 'dev_hdd0', 'home', '00000001', 'savedata')],
    ['RetroArch', path.join(E, 'RetroArch', 'RetroArch-Win64', 'saves')],
  ].filter(([, p]) => fs.existsSync(p));
};
function savesHome() { const od = process.env.OneDrive || path.join(require('os').homedir(), 'OneDrive'); return path.join(fs.existsSync(od) ? od : app.getPath('documents'), 'Silver Bullet Saves'); }
let backingUp = null;
function backupSaves() {
  if (backingUp) return backingUp;
  backingUp = (async () => {
    const dest = savesHome(); let n = 0;
    for (const [name, src] of SAVE_SPOTS()) {
      const copy = async (a, b) => { await fs.promises.mkdir(b, { recursive: true }); for (const x of await fs.promises.readdir(a, { withFileTypes: true })) { const fa = path.join(a, x.name), fb = path.join(b, x.name); if (x.isDirectory()) await copy(fa, fb); else { const sa = await fs.promises.stat(fa); let sb = null; try { sb = await fs.promises.stat(fb); } catch {} if (!sb || sb.mtimeMs < sa.mtimeMs || sb.size !== sa.size) { await fs.promises.copyFile(fa, fb); n++; } } } };
      try { await copy(src, path.join(dest, name.replace(/[<>:"/\\|?*]/g, ''))); } catch (e) { log('save backup', name, e.message); }
    }
    if (n) log('saves backed up', n, 'files ->', dest);
    return dest;
  })().finally(() => { backingUp = null; });
  return backingUp;
}
ipcMain.handle('saves:backup', () => backupSaves());
// Your app data (games, ratings, favourites, where you got to…) is one file: a copy goes to OneDrive once a day,
// the last 14 days kept. If the file ever breaks or you move to another PC, it's there (Silver Bullet Saves\App data).
function backupData() {
  try {
    const src = dataFile(); if (!fs.existsSync(src)) return;
    const dir = path.join(savesHome(), 'App data'); fs.mkdirSync(dir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10), out = path.join(dir, `preview-data-${day}.json`);
    const text = fs.readFileSync(src, 'utf8'); JSON.parse(text); // only a file that reads back whole gets kept
    fs.writeFileSync(out, text);
    const old = fs.readdirSync(dir).filter((f) => /^preview-data-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const f of old.slice(0, Math.max(0, old.length - 14))) fs.unlinkSync(path.join(dir, f));
    log('app data backed up ->', out);
  } catch (e) { log('app data backup failed', e.message); }
}
app.whenReady().then(() => { setTimeout(backupData, 2 * 60 * 1000); setInterval(backupData, 24 * 3600e3); });
ipcMain.handle('saves:open', () => { fs.mkdirSync(savesHome(), { recursive: true }); return shell.openPath(savesHome()); });
// ---------- Logs window ----------
ipcMain.handle('logs:get', () => {
  let lines = []; try { lines = fs.readFileSync(LOG_FILE, 'utf8').split(/\n(?=\[)/); } catch {}
  let history = []; try { history = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'history.json'), 'utf8')); } catch {}
  return { events: lines.filter((l) => !/onnx|content-length|ScriptProcessor|^\s*$/.test(l)).slice(-400).reverse(), history, file: LOG_FILE };
});
ipcMain.handle('logs:open', () => shell.openPath(path.dirname(LOG_FILE)));
// ---------- PC game stores, so they sit in the app like everything else ----------
ipcMain.handle('stores:scan', () => {
  const pf = 'C:\\Program Files', pf86 = 'C:\\Program Files (x86)', la = process.env.LOCALAPPDATA || '', home = require('os').homedir();
  const known = [
    ['Steam', [path.join(pf86, 'Steam', 'steam.exe'), path.join(pf, 'Steam', 'steam.exe')]],
    ['Epic Games', [path.join(pf86, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win64', 'EpicGamesLauncher.exe'), path.join(pf, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win64', 'EpicGamesLauncher.exe'), path.join(pf86, 'Epic Games', 'Launcher', 'Portal', 'Binaries', 'Win32', 'EpicGamesLauncher.exe')]],
    ['EA app', [path.join(pf, 'Electronic Arts', 'EA Desktop', 'EA Desktop', 'EADesktop.exe')]],
    ['Ubisoft Connect', [path.join(pf86, 'Ubisoft', 'Ubisoft Game Launcher', 'UbisoftConnect.exe'), path.join(pf86, 'Ubisoft', 'Ubisoft Game Launcher', 'upc.exe')]],
    ['Rockstar Games', [path.join(pf, 'Rockstar Games', 'Launcher', 'Launcher.exe')]],
    ['GOG Galaxy', [path.join(pf86, 'GOG Galaxy', 'GalaxyClient.exe'), path.join(pf, 'GOG Galaxy', 'GalaxyClient.exe')]],
    ['Battle.net', [path.join(pf86, 'Battle.net', 'Battle.net Launcher.exe'), path.join(pf, 'Battle.net', 'Battle.net Launcher.exe')]],
    ['Riot Client', ['C:\\Riot Games\\Riot Client\\RiotClientServices.exe']],
    ['Amazon Games', [path.join(la, 'Amazon Games', 'App', 'Amazon Games.exe')]],
    ['itch', [path.join(la, 'itch', 'itch.exe')]],
    ['Xbox', ['shell:AppsFolder\\Microsoft.GamingApp_8wekyb3d8bbwe!Microsoft.Xbox.App']],
    ['Microsoft Store', ['shell:AppsFolder\\Microsoft.WindowsStore_8wekyb3d8bbwe!App']],
  ];
  const out = [];
  for (const [name, list] of known) { const hit = list.find((p) => p.startsWith('shell:') || fs.existsSync(p)); if (hit) out.push({ name, exe: hit }); }
  // Steam / Epic installed on another drive: the registry knows
  return out;
});
// ---------- Torrent library: game torrents kept for later, downloaded with one press ----------
const TOR_LIB = () => path.join(app.getPath('userData'), 'torrent-library');
ipcMain.handle('torlib:save', (_e, file) => {
  try {
    fs.mkdirSync(TOR_LIB(), { recursive: true });
    const buf = fs.readFileSync(file); const sdata = buf.toString('latin1'); const m = /4:name(\d+):/.exec(sdata);
    const name = m ? Buffer.from(sdata.substr(m.index + m[0].length, Number(m[1])), 'latin1').toString('utf8') : path.basename(file, '.torrent');
    let size = 0; for (const x of sdata.matchAll(/6:lengthi(\d+)e/g)) size += Number(x[1]);
    let to = path.join(TOR_LIB(), path.basename(file)); // two different torrents can carry the same file name: the second gets its own
    for (let i = 2; to !== file && fs.existsSync(to) && !fs.readFileSync(to).equals(buf); i++) to = path.join(TOR_LIB(), path.basename(file, '.torrent') + ` (${i}).torrent`);
    if (to !== file) fs.copyFileSync(file, to);
    return { name, file: to, size };
  } catch (e) { log('torlib save', e.message); return null; }
});
ipcMain.handle('emu:catalog', () => {
  const have = installedEmus();
  return EMU_CATALOG.map((e) => {
    const h = have.find((x) => x.id === e.id && fs.existsSync(x.exe));
    const ex = !h && ((e.existing || []).find((p) => fs.existsSync(p)) || foundExe(e.exe));
    return { id: e.id, name: e.name, desc: e.desc, platform: e.platform || '', exe: h?.exe || ex || '', localOnly: !!e.localOnly };
  }).filter((e) => !e.localOnly || e.exe);
});
ipcMain.handle('emu:install', (ev, ids) => {
  if (emuInstalling) return emuInstalling;
  const send = (m) => { try { ev.sender.send('emu:progress', m); } catch {} };
  emuInstalling = (async () => {
    const results = [];
    const wanted = EMU_CATALOG.filter((x) => !ids || ids.includes(x.id));
    // tell the screen up front how many have to come down, so it can show "3 of 9, about 4 min left"
    const has = (e) => { const x = (installedEmus().find((y) => y.id === e.id) || {}).exe; return (x && fs.existsSync(x)) || (e.existing || []).some((p) => fs.existsSync(p)) || !!foundExe(e.exe); };
    const queue = wanted.filter((e) => !(e.localOnly) && !has(e));
    send({ step: 'plan', n: queue.length, names: queue.map((e) => e.name) });
    let idx = 0;
    for (const e of wanted) {
      let exe = (installedEmus().find((x) => x.id === e.id) || {}).exe;
      if (!exe || !fs.existsSync(exe)) exe = (e.existing || []).find((p) => fs.existsSync(p)) || foundExe(e.exe);
      if (e.localOnly && !exe) continue;
      if (exe && fs.existsSync(exe)) { results.push({ id: e.id, name: e.name, desc: e.desc, platform: e.platform || '', exe, ok: true, already: true }); continue; }
      const dir = path.join(EMU_ROOT, e.name.replace(/[^\w.-]+/g, ''));
      idx++;
      try {
        send({ id: e.id, name: e.name, step: 'download', pct: 0, idx, n: queue.length });
        const { url, file, tag } = await resolveUrl(e);
        if (!url) throw new Error('download link not found');
        const tmp = path.join(app.getPath('temp'), 'preview-' + file);
        const bytes = await download(url, tmp, (pct, got, total) => send({ id: e.id, name: e.name, step: 'download', pct, got, total, idx, n: queue.length }));
        send({ id: e.id, name: e.name, step: 'extract' });
        await extract(tmp, dir);
        try { fs.unlinkSync(tmp); } catch {}
        exe = findExe(dir, e.exe) || findExe(dir, /^(?!.*(unins|update|crash|vc_?redist)).*\.exe$/i);
        if (!exe) throw new Error('exe not found after extract');
        const list = installedEmus().filter((x) => x.id !== e.id);
        list.push({ id: e.id, name: e.name, exe, platform: e.platform || '', ver: (tag || file || '') });
        fs.writeFileSync(emuIndexFile(), JSON.stringify(list, null, 1));
        log('emu installed', e.name, (bytes / 1048576).toFixed(1) + 'MB', exe);
        results.push({ id: e.id, name: e.name, desc: e.desc, platform: e.platform || '', exe, ok: true });
        send({ id: e.id, name: e.name, step: 'done' });
      } catch (err) {
        log('emu install failed', e.name, err.message);
        results.push({ id: e.id, name: e.name, desc: e.desc, ok: false, error: err.message });
        send({ id: e.id, name: e.name, step: 'fail', error: err.message });
      }
    }
    return results;
  })().finally(() => { emuInstalling = null; });
  return emuInstalling;
});

// update the emulators Silver Bullet installed itself: re-fetch the latest build and re-extract over the same folder.
// Skips any that are already on the newest release (by its tag / asset name). Runs only when you ask (settings button).
ipcMain.handle('emu:update', (ev) => {
  if (emuInstalling) return emuInstalling;
  const send = (m) => { try { ev.sender.send('emu:updateProgress', m); } catch {} };
  emuInstalling = (async () => {
    const results = [];
    const have = installedEmus();
    const mine = EMU_CATALOG.filter((e) => have.some((x) => x.id === e.id && x.exe && fs.existsSync(x.exe)));
    send({ step: 'plan', n: mine.length, names: mine.map((e) => e.name) });
    let idx = 0;
    for (const e of mine) {
      idx++;
      const rec = have.find((x) => x.id === e.id) || {};
      try {
        send({ id: e.id, name: e.name, step: 'check', idx, n: mine.length });
        const { url, file, tag } = await resolveUrl(e);
        if (!url) throw new Error('no link');
        const marker = tag || file || '';
        if (marker && rec.ver && rec.ver === marker) { results.push({ id: e.id, name: e.name, ok: true, already: true }); send({ id: e.id, name: e.name, step: 'uptodate', idx, n: mine.length }); continue; }
        const dir = path.join(EMU_ROOT, e.name.replace(/[^\w.-]+/g, ''));
        const tmp = path.join(app.getPath('temp'), 'preview-upd-' + file);
        await download(url, tmp, (pct, got, total) => send({ id: e.id, name: e.name, step: 'download', pct, got, total, idx, n: mine.length }));
        send({ id: e.id, name: e.name, step: 'extract', idx, n: mine.length });
        await extract(tmp, dir);
        try { fs.unlinkSync(tmp); } catch {}
        const exe = findExe(dir, e.exe) || rec.exe || '';
        const list = installedEmus().filter((x) => x.id !== e.id);
        list.push({ id: e.id, name: e.name, exe, platform: e.platform || '', ver: marker });
        fs.writeFileSync(emuIndexFile(), JSON.stringify(list, null, 1));
        log('emu updated', e.name, marker);
        results.push({ id: e.id, name: e.name, ok: true, updated: true });
        send({ id: e.id, name: e.name, step: 'done', idx, n: mine.length });
      } catch (err) {
        log('emu update failed', e.name, err.message);
        results.push({ id: e.id, name: e.name, ok: false, error: err.message });
        send({ id: e.id, name: e.name, step: 'fail', error: err.message, idx, n: mine.length });
      }
    }
    send({ step: 'allDone', results });
    return results;
  })().finally(() => { emuInstalling = null; });
  return emuInstalling;
});

// ---------- Discord: what you're listening to and playing (discord.js) ----------
try { require('./discord')({ ipcMain, log, app }); } catch (e) { log('discord:', e.message); }

function walk(dir, depth, out, exts, limit = 5000) {
  if (depth < 0 || out.length > limit) return;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const d of ents) {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) walk(full, depth - 1, out, exts, limit);
    else {
      const ext = path.extname(d.name).slice(1).toLowerCase();
      if (exts.includes(ext) || exts.includes(d.name.toLowerCase())) out.push(full);
    }
  }
}
// PS3 games: read the real title from PARAM.SFO
function sfoTitle(file) {
  try {
    const b = fs.readFileSync(file);
    if (b.readUInt32LE(0) !== 0x46535000) return null;
    const keys = b.readUInt32LE(8), vals = b.readUInt32LE(12), n = b.readUInt32LE(16);
    for (let i = 0; i < n; i++) {
      const e = 20 + i * 16;
      const kOff = b.readUInt16LE(e), len = b.readUInt32LE(e + 4), vOff = b.readUInt32LE(e + 12);
      const kEnd = b.indexOf(0, keys + kOff);
      if (b.toString('utf8', keys + kOff, kEnd) === 'TITLE') return b.toString('utf8', vals + vOff, vals + vOff + len).replace(/\0[\s\S]*$/, '').trim();
    }
  } catch {}
  return null;
}
ipcMain.handle('emu:scan', (_e, romDir, exts) => {
  const found = [];
  walk(romDir, 4, found, exts.map((x) => x.toLowerCase()));
  // A .bin next to a .cue of the same game is part of it, not a game on its own.
  const cues = new Set(found.filter((f) => /\.cue$/i.test(f)).map((f) => f.replace(/\.cue$/i, '').toLowerCase()));
  return found
    .filter((f) => !(/\.bin$/i.test(f) && cues.has(f.replace(/( \(Track \d+\))?\.bin$/i, '').toLowerCase())))
    .map((f) => {
      const isEboot = /eboot\.bin$/i.test(f);
      const raw = isEboot ? (sfoTitle(path.resolve(f, '..', '..', 'PARAM.SFO')) || path.basename(path.resolve(f, '..', '..', '..')))
        : path.basename(f).replace(/\.[^.]+$/, '');
      return { file: f, raw };
    });
});

// Steam's store answers "Access Denied" when asked too much at once: one request at a time, a short gap between
let steamChain = Promise.resolve();
// a request that never answers would hold up every picture search after it: give up after 15s
const tfetch = (url, opts = {}, ms = 15000) => net.fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });
function steamJson(url) {
  const job = steamChain.then(async () => {
    for (let i = 0; i < 3; i++) {
      const t = await (await tfetch(url)).text();
      await new Promise((r) => setTimeout(r, 350));
      if (t.trim().startsWith('{') || t.trim().startsWith('[')) return JSON.parse(t);
      await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
    }
    throw new Error('steam busy');
  });
  steamChain = job.catch(() => {});
  return job;
}
const coverMemo = new Map();
// Where Steam keeps a game's pictures now: the newer ones have an address of their own each, that only Steam's catalogue knows (the old fixed
// address answers "not found"). Asked for many games at once; a demo or an edition without its own takes the whole game's
const PIC_AT = 'https://shared.akamai.steamstatic.com/store_item_assets/';
async function steamPics(ids, deep) {
  const out = {}; ids = [...new Set(ids.map(Number).filter((n) => n > 0))]; const later = {};
  for (let k = 0; k < ids.length; k += 50) {
    const q = { ids: ids.slice(k, k + 50).map((appid) => ({ appid })), context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } };
    let l = []; try { l = (await (await tfetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' + encodeURIComponent(JSON.stringify(q)))).json()).response?.store_items || []; } catch (e) { log('steam pictures', e.message); }
    for (const i of l) { if (i.success !== 1 || !i.appid) continue; const a = i.assets || {}, at = (f) => (f && a.asset_url_format ? PIC_AT + a.asset_url_format.replace('${FILENAME}', f) : '');
      out[i.appid] = { name: i.name || '', image: at(a.library_capsule_2x || a.library_capsule), header: at(a.header), hero: at(a.library_hero_2x || a.library_hero || a.page_background) };
      if (!a.library_capsule && i.related_items?.parent_appid) later[i.appid] = i.related_items.parent_appid; }
  }
  if (!deep && Object.keys(later).length) { const p = await steamPics(Object.values(later), true); for (const [id, dad] of Object.entries(later)) if (p[dad]?.image) Object.assign(out[id], { image: p[dad].image, hero: out[id].hero || p[dad].hero }); }
  return out;
}
ipcMain.handle('cover:steamPics', (_e, ids) => steamPics(Array.isArray(ids) ? ids.slice(0, 2000) : []));
// Microsoft's store: the box art of games that aren't on Steam (Roblox, Fortnite, Minecraft…), and the icon of a Store app
const MS = 'https://displaycatalog.mp.microsoft.com/v7.0/', MS_Q = 'market=US&languages=en-US', msPic = (i) => (i?.Uri ? i.Uri.replace(/^\/\//, 'https://') : ''), MS_KNOWN = { roblox: '9NBLGGGZM6WM' };
async function msCover(name) {
  const norm = (s) => String(s).toLowerCase().replace(/\(.*?\)|[™®©]/g, '').replace(/[^a-z0-9]/g, '');
  for (const term of [...new Set([name.replace(/[™®©]/g, '').trim(), coverClean(name)])]) {
    const n = norm(term); if (n.length < 3) continue; let id = MS_KNOWN[n];
    if (!id) { const j = await (await tfetch(`${MS}productFamilies/autosuggest?${MS_Q}&query=${encodeURIComponent(term)}&productFamilyNames=Games,Apps`)).json(); id = (j.Results || []).flatMap((r) => r.Products || []).find((p) => norm(p.Title) === n)?.ProductId; }
    if (!id) continue; const p = (await (await tfetch(`${MS}products?bigIds=${id}&${MS_Q}`)).json()).Products?.[0]?.LocalizedProperties?.[0], im = (k) => msPic(p?.Images?.find((x) => x.ImagePurpose === k));
    const image = im('Poster') || im('BoxArt'); if (image) return { image: image + '?w=600', hero: im('SuperHeroArt') ? im('SuperHeroArt') + '?w=1920' : '', matched: p.ProductTitle };
  }
  return null;
}
ipcMain.handle('cover:storeIcon', async (_e, target) => { // "shell:AppsFolder\<family>!<app>"
  const fam = /^shell:AppsFolder\\([\w.-]+_[a-z0-9]{13})!/i.exec(String(target || ''))?.[1]; if (!fam) return '';
  try { const l = (await (await tfetch(`${MS}products/lookup?${MS_Q}&alternateId=PackageFamilyName&value=${encodeURIComponent(fam)}`)).json()).Products?.[0]?.LocalizedProperties?.[0]?.Images || [];
    return msPic(l.find((x) => /^(Tile|Logo)$/.test(x.ImagePurpose) && x.Width === x.Height && x.Width >= 300 && x.Width <= 620)); } catch (e) { log('store icon', fam, e.message); return ''; }
});
// ---------- Auto cover art: Steam store -> Wikipedia -> web image search ----------
const coverClean = (name) => String(name).replace(/[™®©*]/g, '').replace(/\s*[([].*?[)\]]/g, '').replace(/\b(launcher|demo|playtest|beta|early access)\b/gi, '').replace(/\s+(pc|pc edition|windows edition)$/i, '').replace(/\s+/g, ' ').trim();
async function steamCover(name) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const term of [...new Set([coverClean(name), name.replace(/[™®©]/g, '').trim()])]) {
    if (!term) continue;
    const j = await steamJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&l=english&cc=us`);
    const items = j.items || [], n = norm(term);
    // only the same game: same name, or the store name is the game name plus a subtitle ("Overwatch" -> "Overwatch 2")
    const hit = items.find((i) => norm(i.name) === n) || items.find((i) => { const m = norm(i.name); return m && n.length >= 4 && (m.startsWith(n) && n.length >= m.length * 0.6 || n.startsWith(m) && m.length >= n.length * 0.7); })
      || (n.length >= 6 && ((l) => (l.length === 1 ? l[0] : null))(items.filter((i) => norm(i.name.split(/[:–—]| - /)[0]) === n))); // ("Restory" → "ReStory: Chill Electronics Repairs", when it's the only one that starts so)
    if (hit) { const now = (await steamPics([hit.id]))[hit.id]; if (now?.image || now?.header) return { image: now.image || now.header, hero: now.hero, matched: hit.name }; const cdn = `https://cdn.cloudflare.steamstatic.com/steam/apps/${hit.id}`; return { image: `${cdn}/library_600x900.jpg`, hero: `${cdn}/library_hero.jpg`, matched: hit.name }; }
  }
  return null;
}
// ---------- Game genres (أكشن، مغامرة، منصات…): Steam's store first, then the game's Wikipedia page ----------
const GENRE_AR = [[/role.?playing|\brpg\b|jrpg/i, 'آر بي جي'], [/platform/i, 'منصات'], [/fighting|beat.?em/i, 'قتال'], [/shoot|fps\b|shooter/i, 'تصويب'],
  [/racing|kart|driving/i, 'سباق'], [/sport|football|soccer|basketball|golf|tennis|wrestling/i, 'رياضة'], [/puzzle/i, 'ألغاز'], [/strateg|tactic|\brts\b/i, 'استراتيجية'],
  [/simulat|\bsim\b|management|life sim/i, 'محاكاة'], [/horror/i, 'رعب'], [/party/i, 'حفلات'], [/sandbox|open.?world/i, 'عالم مفتوح'], [/survival/i, 'نجاة'],
  [/stealth/i, 'تخفي'], [/rhythm|music/i, 'موسيقى'], [/rogue/i, 'روغلايك'], [/massively|mmo/i, 'أونلاين'], [/adventure/i, 'مغامرة'], [/action/i, 'أكشن'], [/family/i, 'عائلية'], [/casual/i, 'خفيفة'], [/indie/i, 'مستقلة']];
const toAr = (list) => [...new Set(list.flatMap((g) => GENRE_AR.filter(([re]) => re.test(g)).map(([, a]) => a)))].slice(0, 3);
const genreMemo = new Map();
ipcMain.handle('game:genres', async (_e, name, appid) => {
  const key = `${appid || ''}|${name}`;
  if (genreMemo.has(key)) return genreMemo.get(key);
  let out = [];
  try {
    let id = appid;
    if (!id) {
      const n = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
      const j = await steamJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(coverClean(name))}&l=english&cc=us`);
      id = (j.items || []).find((i) => n(i.name) === n(coverClean(name)))?.id;
    }
    if (id) {
      const d = await steamJson(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=genres,categories&l=english`);
      out = toAr((d?.[id]?.data?.genres || []).map((g) => g.description));
    }
    if (!out.length) { // not on Steam (Nintendo, PlayStation games…): the "genre" line of its Wikipedia infobox
      const H = { headers: { 'User-Agent': 'SilverBullet/1.0' } };
      for (const t of [`${coverClean(name)} (video game)`, coverClean(name)]) {
        const wt = await (await net.fetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&section=0&redirects=1&page=${encodeURIComponent(t)}`, H)).json().catch(() => ({}));
        const text = wt.parse?.wikitext?.['*'] || '';
        const m = /\|\s*genre\s*=\s*([^\n]+)/i.exec(text);
        if (m && /video game|\bgame\b|developer\s*=/i.test(text)) { out = toAr(m[1].replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2').split(/,|<br|\{\{|\}\}|\|/)); if (out.length) break; }
      }
    }
  } catch (e) { log('genres', name, e.message); }
  genreMemo.set(key, out);
  return out;
});
// How each game is played: alone, online, together, on one screen. Steam's catalogue answers for fifty at once; what isn't there is looked up
// in the "modes" line of its Wikipedia infobox. { on, co, same, vs, solo, story, forever }, or { no: 1 } when nobody knows
ipcMain.handle('game:modes', async (_e, list) => {
  const out = {}, by = new Map(), same = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const put = (appid, id) => { by.has(appid) ? by.get(appid).push(id) : by.set(appid, [id]); };
  const flags = (cats, tags) => { const c = new Set(cats.map(Number)), t = new Set(tags.map(Number)), any = (...l) => l.some((x) => c.has(x)), m = {};
    if (any(36, 38, 20, 27) || (any(1, 9, 49) && !any(24, 37, 39, 47, 48))) m.on = 1; if (any(9, 38, 39, 48)) m.co = 1; if (any(24, 37, 39, 47, 48)) m.same = 1; if (any(36, 37, 47, 49)) m.vs = 1; if (c.has(2)) m.solo = 1;
    if (t.has(1742)) m.story = 1; if (c.has(20) || [128, 1754, 1718, 176981].some((x) => t.has(x))) { m.forever = 1; if (c.has(20)) delete m.story; } return m; };
  async function steam(ids, deep) {
    const later = new Map();
    for (let k = 0; k < ids.length; k += 50) {
      const q = { ids: ids.slice(k, k + 50).map((appid) => ({ appid: Number(appid) })), context: { language: 'english', country_code: 'US' }, data_request: { include_tag_count: 20 } };
      const l = (await (await tfetch('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' + encodeURIComponent(JSON.stringify(q)))).json()).response?.store_items || [];
      for (const i of l) { const mine = by.get(String(i.appid)); if (!mine || i.success !== 1) continue; const cats = Object.values(i.categories || {}).flat(), dad = i.related_items?.parent_appid;
        if (!cats.length && dad && !deep) { for (const id of mine) put(String(dad), id); later.set(String(dad), 1); continue; }
        if (cats.length) for (const id of mine) out[id] = flags(cats, i.tagids || (i.tags || []).map((t) => t.tagid)); }
    }
    if (later.size) await steam([...later.keys()], true);
  }
  for (const g of Array.isArray(list) ? list.slice(0, 200) : []) {
    let id = /^\d+$/.test(g.appid || '') ? g.appid : '';
    if (!id && g.pc) try { const j = await steamJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(coverClean(g.name))}&l=english&cc=us`); id = String((j.items || []).find((i) => same(i.name) === same(coverClean(g.name)))?.id || ''); } catch {}
    if (id) put(id, g.id);
  }
  try { await steam([...by.keys()]); } catch (e) { log('game modes', e.message); if (by.size && !Object.keys(out).length) return null; } // no internet: asked again later
  for (const g of list) {
    if (out[g.id]) continue; out[g.id] = { no: 1 };
    for (const t of [`${coverClean(g.name)} (video game)`, coverClean(g.name)]) try {
      const w = (await (await tfetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&section=0&redirects=1&page=${encodeURIComponent(t)}`, { headers: { 'User-Agent': 'SilverBullet/1.0' } })).json()).parse?.wikitext?.['*'] || '', v = /\|\s*modes?\s*=\s*([^\n]+)/i.exec(w)?.[1];
      if (!v || !/video game|developer\s*=/i.test(w)) continue;
      const m = {}, multi = /multi-?player/i.test(v), co = /co-?op/i.test(v); if (/single/i.test(v)) m.solo = 1; if (co) m.co = 1;
      if (multi || co) { if (/massively|online/i.test(v) || g.pc) m.on = 1; else m.same = 1; if (multi && !co) m.vs = 1; } if (/massively/i.test(v)) m.forever = 1;
      out[g.id] = m; break;
    } catch {}
  }
  return out;
});
ipcMain.handle('cover:find', async (_e, name, noSteam) => {
  const key = `${noSteam ? 1 : 0}|${name}`;
  if (!coverMemo.has(key)) coverMemo.set(key, (async () => {
    // no general picture search: a wrong picture is worse than just the name
    for (const f of noSteam ? [msCover, wikiCover] : [steamCover, msCover, wikiCover]) { try { const r = await f(name); if (r?.image) return r; } catch (e) { log('cover', f.name, name, e.message); } }
    const plain = name.replace(/[\s:–-]*\b(game of the year|goty|definitive|complete|deluxe|ultimate|remastered collection)\b( edition)?\s*$/i, '').trim(); // the same game, without the words of its edition
    if (plain.length > 3 && plain !== name) for (const f of [steamCover, wikiCover]) { try { const r = await f(plain); if (r?.image) return r; } catch {} }
    return null;
  })());
  return coverMemo.get(key);
});
// Games that aren't on Steam (Fortnite, Roblox, Xbox titles...): the picture from the game's Wikipedia article
async function wikiCover(name) {
  const clean = coverClean(name);
  const H = { headers: { 'User-Agent': 'SilverBullet/1.0' } };
  const sr = await (await tfetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=${encodeURIComponent(clean + ' video game')}`, H)).json();
  const norm = (x) => x.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
  const want = norm(clean);
  // the article must be the game itself: same title (a "(video game)" ending is fine), not "X Legends" or "X Corporation"
  const hits = [{ title: `${clean} (video game)` }, { title: clean }, ...(sr.query?.search || []).filter((h) => want && norm(h.title) === want)];
  for (const h of hits) { // only an article about a game counts (not a word that happens to match)
    const sum = await (await tfetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title.replace(/ /g, '_'))}?redirect=true`, H)).json().catch(() => ({}));
    if (!sum.title || sum.type === 'disambiguation' || norm(sum.title) !== want) continue;
    if (!/video game|videogame|game platform|online game|\bgame\b/i.test(sum.description || '') && !/is a .{0,60}(video game|game)/i.test(String(sum.extract || '').slice(0, 200))) continue;
    // the article's main picture (usually the box art); an .svg logo comes as a .png thumbnail
    let img = (sum.originalimage?.source && !/\.svg/i.test(sum.originalimage.source)) ? sum.originalimage.source : sum.thumbnail?.source;
    if (!img) { // box art is usually a "non-free" file, which the summary leaves out: ask for the article's infobox picture directly
      const wt = await (await tfetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&section=0&redirects=1&page=${encodeURIComponent(sum.title)}`, H)).json().catch(() => ({}));
      const text = wt.parse?.wikitext?.['*'] || '';
      const m = /\|\s*(?:image|cover)\s*=\s*(?:\[\[)?(?:File:|Image:)?([^|\]\n]+?\.(?:jpe?g|png|webp|svg))/i.exec(text);
      const file = m && m[1].trim();
      if (file) {
        const ii = await (await tfetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=600&titles=${encodeURIComponent('File:' + file)}`, H)).json().catch(() => ({}));
        const info = Object.values(ii.query?.pages || {})[0]?.imageinfo?.[0];
        img = info ? (/\.svg/i.test(info.url) ? info.thumburl : info.url) : null;
      }
    }
    log('wiki', sum.title, img ? 'found' : 'no picture');
    if (img) return { image: img, hero: '', matched: sum.title };
  }
  return null;

}
// Last resort: a picture search (Bing images), preferring tall box-art shaped pictures
async function webCover(name) {
  const q = `${coverClean(name)} video game cover art`;
  const html = await (await tfetch(`https://www.bing.com/images/search?q=${encodeURIComponent(q)}&form=HDRSC2&first=1`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' } })).text();
  const res = [];
  for (const m of html.matchAll(/class="iusc"[^>]*\sm="([^"]+)"/g)) {
    try { const j = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); if (j.murl && /^https:/.test(j.murl) && !/\.svg|\.gif/i.test(j.murl)) res.push(j); } catch {}
    if (res.length >= 12) break;
  }
  // Bing's metadata doesn't always carry sizes, so prefer the box-art words in the address/title
  const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const words = coverClean(name).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(the|and|for|with|game|edition)$/.test(w));
  const about = (r) => { const h = flat(decodeURIComponent(r.murl) + ' ' + (r.t || '') + ' ' + (r.purl || '')); return words.length && words.filter((w) => h.includes(w)).length >= Math.ceil(words.length * 0.6); };
  const good = res.filter(about);
  const pick = good.find((r) => /cover|box|poster|capsule|600x900|key.?art|steam/i.test(r.murl + ' ' + (r.t || ''))) || good[0];
  return pick ? { image: pick.murl, hero: '', matched: pick.t || name } : null;
}

// A series or movie pinned from a watch site: its poster (TVmaze for shows, iTunes for movies, both free, no key)
ipcMain.handle('cover:show', async (_e, q) => {
  q = String(q || '').trim(); if (q.length < 2) return null;
  const H = { headers: { 'User-Agent': 'SilverBullet/1.0' } };
  const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, '');
  try {
    const r = await net.fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`, H);
    const list = r.ok ? await r.json() : [];
    const hit = list.find((x) => flat(x.show?.name) === flat(q)) || (list[0]?.score > 0.6 ? list[0] : null);
    const img = hit?.show?.image?.original || hit?.show?.image?.medium;
    if (img) return { image: img, name: hit.show.name, genres: hit.show.genres || [], kind: 'show' };
  } catch (e) { log('show cover tvmaze', q, e.message); }
  try {
    const r = await net.fetch(`https://itunes.apple.com/search?media=movie&entity=movie&limit=5&term=${encodeURIComponent(q)}`, H);
    const j = r.ok ? await r.json() : {};
    const hit = (j.results || []).find((x) => flat(x.trackName) === flat(q)) || (j.results || [])[0];
    if (hit?.artworkUrl100) return { image: hit.artworkUrl100.replace(/100x100bb/, '600x900bb'), name: hit.trackName, genres: [hit.primaryGenreName].filter(Boolean), kind: 'movie' };
    else log('show cover itunes', q, r.status, (j.results || []).length);
  } catch (e) { log('show cover itunes', q, e.message); }
  // last: the film's or show's Wikipedia picture (its poster)
  for (const t of [`${q} (film)`, `${q} (TV series)`, q]) {
    try {
      const sum = await (await net.fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}?redirect=true`, H)).json();
      if (!sum.title || sum.type === 'disambiguation' || !/film|movie|series|sitcom|drama|anime|show/i.test(sum.description || '')) continue;
      let img = sum.originalimage?.source || sum.thumbnail?.source;
      if (!img) { // posters are "non-free" files the summary leaves out: read the infobox picture
        const wt = await (await net.fetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&section=0&redirects=1&page=${encodeURIComponent(sum.title)}`, H)).json().catch(() => ({}));
        const m = /\|\s*image\s*=\s*(?:\[\[)?(?:File:|Image:)?([^|\]\n]+?\.(?:jpe?g|png|webp))/i.exec(wt.parse?.wikitext?.['*'] || '');
        if (m) { const ii = await (await net.fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url&titles=${encodeURIComponent('File:' + m[1].trim())}`, H)).json().catch(() => ({})); img = Object.values(ii.query?.pages || {})[0]?.imageinfo?.[0]?.url; }
      }
      if (img && !/\.svg/i.test(img)) return { image: img, name: sum.title.replace(/\s*\((film|TV series|\d{4} film)\)$/i, ''), genres: [], kind: /film|movie/i.test(sum.description) ? 'movie' : 'show' };
    } catch {}
  }
  return null;
});
ipcMain.handle('cover:check', async (_e, url) => {
  try { const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(6000) }); return r.ok; } catch { return false; }
});
// Console box art: read the archive's file list once per system, then match names loosely
const lrIndex = {};
const looseName = (s) => String(s).toLowerCase().replace(/\.png$/, '').replace(/\s*[([].*?[)\]]/g, '').replace(/^the\s+|,\s*the\b/g, '').replace(/[^a-z0-9]/g, '');
const lrPending = {};
function libretroList(system) {
  if (lrIndex[system]) return Promise.resolve(lrIndex[system]);
  return (lrPending[system] ||= libretroFetch(system).finally(() => { delete lrPending[system]; }));
}
async function libretroFetch(system) {
  const cacheFile = path.join(app.getPath('userData'), `art-index-${system.replace(/[^a-z0-9]/gi, '_')}.json`);
  try { const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); if (Date.now() - c.t < 14 * 864e5) return (lrIndex[system] = c.names); } catch {}
  try {
    // The box art archive lives in one GitHub repository per system
    const repo = system.replace(/ /g, '_');
    const gh = (u) => fetch(u, { signal: AbortSignal.timeout(120000), headers: { 'User-Agent': 'Preview', Accept: 'application/vnd.github+json' } });
    const top = await gh(`https://api.github.com/repos/libretro-thumbnails/${repo}/git/trees/master`);
    const topText = await top.text();
    if (!top.ok) { log('art index', system, 'top', top.status, topText.slice(0, 120)); lrIndex[system] = []; return []; }
    const sha = (JSON.parse(topText).tree || []).find((t) => t.path === 'Named_Boxarts')?.sha;
    if (!sha) { lrIndex[system] = []; return []; }
    const r = await gh(`https://api.github.com/repos/libretro-thumbnails/${repo}/git/trees/${sha}`);
    const txt = await r.text();
    if (!r.ok) { log('art index', system, r.status, txt.slice(0, 120)); lrIndex[system] = []; return []; }
    const names = (JSON.parse(txt).tree || []).map((t) => t.path).filter((p) => p.endsWith('.png'));
    log('art index', system, r.status, names.length);
    if (names.length) { fs.writeFileSync(cacheFile, JSON.stringify({ t: Date.now(), names })); lrIndex[system] = names; }
    return names;
  } catch (e) { log('art index failed', system, e.message); lrIndex[system] = []; return []; }
}
ipcMain.handle('art:console', async (_e, system, name) => {
  const names = await libretroList(system);
  if (!names.length) return null;
  const want0 = looseName(name);
  if (want0.length < 2) return null;
  const pick = (list) => list.find((n) => /\(USA/.test(n)) || list.find((n) => /\(Europe/.test(n)) || list[0];
  // file names often start with the publisher ("Disney Hannah Montana…", "DreamWorks Bee Movie…") and the archive doesn't
  const wants = [...new Set([want0, want0.replace(/^(disneypixar|disney|dreamworks|marvel|nickelodeon|warnerbros|tomclancys)(?=[a-z0-9]{4})/, '')])];
  let hits = [];
  for (const want of wants) {
    hits = names.filter((n) => looseName(n) === want);
    if (!hits.length) hits = names.filter((n) => { const l = looseName(n); return l.length > 4 && (l.startsWith(want) || want.startsWith(l)); });
    if (hits.length) break;
  }
  const best = hits.length ? pick(hits) : null;
  return best ? `https://raw.githubusercontent.com/libretro-thumbnails/${system.replace(/ /g, '_')}/master/Named_Boxarts/${encodeURIComponent(best)}` : null;
});

// Newer Steam games keep their art at hashed addresses; the store API knows them.
ipcMain.handle('cover:steamApp', async (_e, appid) => {
  try { const p = (await steamPics([appid]))[appid]; if (p?.image || p?.header) return { name: p.name, image: p.image || p.header, hero: p.hero || null }; } catch {}
  try {
    const d = (await steamJson(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`))?.[appid]?.data;
    if (!d) return null;
    return { name: d.name || '', image: d.header_image || null, hero: d.background_raw || d.background || null };
  } catch { return null; }
});

// ---------- Bundled tools (DS4Windows): unpack once from the downloaded release zip ----------
function unpackTools() {
  const dir = path.join(SRC_DIR, 'Tools');
  try {
    const zip = fs.readdirSync(dir).find((f) => /^DS4Windows_.*\.zip$/i.test(f));
    if (!zip || fs.existsSync(path.join(dir, 'DS4Windows', 'DS4Windows.exe'))) return;
    execFile('tar', ['-xf', path.join(dir, zip), '-C', dir], { windowsHide: true }, (err) => log('ds4windows unpack', err ? 'failed: ' + err.message : 'ok'));
  } catch {}
}
// Bluetooth devices (Windows' own API through ps\bt.ps1): list paired ones, find new ones nearby, pair, remove
const btRun = (args, ms = 60000) => new Promise((r) => {
  const child = execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'bt.ps1'), ...args], { windowsHide: true, timeout: ms, killSignal: 'SIGKILL', maxBuffer: 4e6 }, (err, out) => {
    try { r(JSON.parse(String(out || '').trim().split('\n').pop())); } catch { r({ ok: false, status: err?.killed ? 'Timeout' : 'Error', error: err?.message || '' }); }
  });
  lowPri(child);
});
ipcMain.handle('bt:list', async () => { const r = await btRun(['list'], 40000); log(`bt list: ${r.ok ? (r.devices || []).length + ' devices' : r.status + ' ' + (r.error || '')} ${r.t || ''}`); return r; });
ipcMain.handle('bt:scan', async (_e, secs = 10) => { const r = await btRun(['scan', '-secs', String(Math.min(30, Math.max(4, secs | 0)))], 70000); log(`bt scan: ${r.ok ? (r.devices || []).length + ' found' : r.status + ' ' + (r.error || '')} ${r.t || ''}`); return r; });
ipcMain.handle('bt:pair', async (_e, id) => { const r = await btRun(['pair', '-id', String(id)], 90000); log(`bt pair: ${r.status} ${r.error || ''}`); return r; });
ipcMain.handle('bt:unpair', async (_e, id) => { const r = await btRun(['unpair', '-id', String(id)], 40000); log(`bt unpair: ${r.status} ${r.error || ''}`); return r; });
ipcMain.handle('bt:settings', () => shell.openExternal('ms-settings:bluetooth'));
// Spotify's web player in Brave, kept in the background (minimised, never brought to the front): played and
// controlled from the app and the phone like the Spotify app. Brave is the user's own browser with their sign-in.
const braveExe = () => [path.join(process.env.LOCALAPPDATA || '', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')].find((p) => { try { return fs.existsSync(p); } catch { return false; } });
const spWebUrl = (u) => { const m = String(u || '').match(/^spotify:(playlist|album|artist|track|show|episode):(\w+)/); return m ? `https://open.spotify.com/${m[1]}/${m[2]}` : /^spotify:collection/.test(u || '') ? 'https://open.spotify.com/collection/tracks' : /^https:\/\/open\.spotify\.com\//.test(u || '') ? u : 'https://open.spotify.com/'; };
const spWin = (how) => new Promise((r) => { // Brave's Spotify window: to the front, or tucked away without taking the focus
  const c = execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'spwin.ps1'), how], { windowsHide: true, timeout: 15000 }, (_e, out) => r(Number(String(out).trim()) || 0)); if (how === 'hide') lowPri(c);
});
// with "Spotify from Brave" on, whatever would open Spotify's program (its tile, a link) opens it there instead: Brave keeps its ads out
let spBrave = false; ipcMain.on('remote:state', (_e, s) => { spBrave = !!s?.spWeb; });
const isSpotify = (t) => /^spotify:/i.test(t) || /^shell:AppsFolder\\SpotifyAB\./i.test(t) || /[\\/]spotify\.(exe|lnk)$/i.test(t);
async function spWebShow(uri) {
  if (!/^spotify:\w+:/i.test(uri) && await spWin('show')) return true;
  const exe = braveExe(); if (!exe) return false; spawn(exe, [`--app=${spWebUrl(uri)}`], { detached: true, stdio: 'ignore' }).on('error', (e) => log('spotify web:', e.message)).unref(); log('spotify web: opened in Brave'); return true;
}
async function spWebOpen(uri) {
  const exe = braveExe();
  if (!exe) { log('spotify web: Brave not found'); return { ok: false, msg: 'ما لقيت Brave على الجهاز' }; }
  const url = spWebUrl(uri);
  const child = require('child_process').spawn(exe, [`--app=${url}`, '--start-minimized'], { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  log('spotify web: ' + url);
  // once the page is up: tuck the window away and start playing
  for (const ms of [2500, 5000, 9000]) setTimeout(() => spWin('hide'), ms);
  setTimeout(() => { mediaAsk('play', 6000).then((r) => log('spotify web play: ' + JSON.stringify(r).slice(0, 80))).catch(() => {}); }, 9500);
  return { ok: true };
}
global.sbSpWeb = spWebOpen;
ipcMain.handle('spweb:open', (_e, uri) => spWebOpen(uri));
ipcMain.handle('spweb:has', () => !!braveExe());
ipcMain.handle('pad:ds4on', () => new Promise((r) => execFile('tasklist', ['/FI', 'IMAGENAME eq DS4Windows.exe', '/NH'], { windowsHide: true }, (_e, out) => r(/ds4windows\.exe/i.test(out || ''))))); // a PlayStation pad shown to games as an Xbox one
ipcMain.handle('tools:ds4', () => {
  const exe = path.join(SRC_DIR, 'Tools', 'DS4Windows', 'DS4Windows.exe');
  return fs.existsSync(exe) ? exe : null;
});

// ---------- What this PC is (first run): processor, memory, graphics, Wi-Fi/Bluetooth and its wireless devices ----------
let sysPending = null;
ipcMain.handle('sys:scan', (_e, fresh) => {
  const file = path.join(app.getPath('userData'), 'device.json');
  if (!fresh) { try { const c = JSON.parse(fs.readFileSync(file, 'utf8')); if (Date.now() - c.at < 6 * 3600e3) return c; } catch {} }
  if (sysPending) return sysPending;
  const t0 = Date.now();
  sysPending = new Promise((res) => {
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'device.ps1')], { windowsHide: true, timeout: 40000, killSignal: 'SIGKILL', maxBuffer: 4e6 }, (err, out) => {
      let r = null; try { r = JSON.parse(String(out || '').trim().split(/\r?\n/).pop()); } catch {}
      if (r) { r.at = Date.now(); try { fs.writeFileSync(file, JSON.stringify(r, null, 1)); } catch {} }
      log(`device scan ${Date.now() - t0}ms`, err ? 'error ' + err.message : '', JSON.stringify(r || {}).slice(0, 700));
      res(r);
    });
  }).finally(() => { sysPending = null; });
  return sysPending;
});

// ---------- Battery levels: headsets, controllers, mice, keyboards ----------
// Two sources: a small helper (controllers + Logitech dongles, about a second) every time, and PowerShell (Bluetooth,
// Windows' controller layer) at most every 3 minutes, or right away when a device was just switched on (force).
let batteryPending = null, btCache = { at: 0, list: [] };
const withTimeout = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);
ipcMain.handle('bt:battery', (_e, force) => {
  if (batteryPending) return batteryPending; // one query at a time
  // only scan while you're actually in the app: when it's minimized or you're in a game, skip the whole check
  // (no PowerShell, no helper) and hand back the last reading — this is the ~3s battery scan that was running anyway
  if (mainWin && (hiddenNow() || isPaused())) return Promise.resolve(btCache.list);
  const fresh = (force && !isPaused()) || Date.now() - btCache.at > (isPaused() ? 10 : 5) * 60 * 1000; // during a game: PowerShell at most every 10 minutes
  const bt = fresh ? withTimeout(readBattery(), 25000, null).then((l) => { if (l) btCache = { at: Date.now(), list: l }; else log('battery: Bluetooth part too slow, using the last answer'); return btCache.list; }) : Promise.resolve(btCache.list);
  batteryPending = Promise.all([bt, withTimeout(padBatteries(), 9000, [])]).then(([btl, pads]) => {
    // the same device can come from both sides: keep the best reading (read live from the device > Windows' copy)
    const flat = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    const fam = (n) => /dualsense/i.test(n) ? 'ds5' : /dualshock|^wireless controller/i.test(n) ? 'ds4' : /xbox|xinput/i.test(n) ? 'xbox' : flat(n).replace(/(handsfree|stereo|wireless|gaming|headset)/g, '').slice(0, 14) || flat(n);
    const score = (d) => (d.battery == null ? 0 : 10) + (d.cls === 'WGI' || d.live ? 4 : d.pad || d.kind ? (d.approx ? 2 : 3) : 1);
    const best = new Map();
    for (const d of [...btl, ...pads]) { if (!d?.name) continue; const k = fam(d.name); const o = best.get(k); if (!o || score(d) > score(o)) best.set(k, d); }
    // a headset read live from its own dongle wins over Windows' stored number for another (or the same) headset:
    // Windows keeps the last battery of a paired Bluetooth headset even when it's off, so the two never agree
    const isAudio = (d) => d.kind === 'audio' || /head|bud|pods|hands-?free|audio|sound|speaker|g435|g535|g733|pro x|arctis|cloud|wh-|wf-|jbl|beats|سماع/i.test(d.name);
    const live = (d) => d.cls === 'WGI' || d.live || d.pad || d.kind;
    let list = [...best.values()];
    if (list.some((d) => isAudio(d) && live(d) && d.battery != null)) list = list.filter((d) => !isAudio(d) || live(d));
    return list;
  }).catch((e) => { log('battery failed', e.message); return []; }).finally(() => { batteryPending = null; });
  return batteryPending;
});
// background helpers run at the lowest priority: a game (or a video) never feels them
const lowPri = (child) => { try { if (child?.pid) require('os').setPriority(child.pid, require('os').constants.priority.PRIORITY_LOW); } catch {} return child; };
const readBattery = () => new Promise((resolve) => {
  if (process.platform !== 'win32') return resolve([]);
  const t0 = Date.now();
  const child = execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'battery.ps1')], { windowsHide: true, timeout: 45000, killSignal: 'SIGKILL' }, (err, out, errOut) => {
    log(`battery query ${Date.now() - t0}ms`, err ? 'error ' + err.message : 'ok', String(out || '').slice(0, 300), String(errOut || '').slice(0, 200));
    if (err) return resolve([]);
    try {
      const list = [].concat(JSON.parse(String(out).trim().split(/\r?\n/).pop() || '[]'));
      const seen = new Map();
      for (const d of list) if (d.name && !seen.has(d.name)) seen.set(d.name, d);
      // an Xbox pad on Bluetooth shows twice (Bluetooth + XInput): keep the exact one
      const all = [...seen.values()];
      const btXbox = all.some((d) => !d.approx && /xbox/i.test(d.name));
      resolve(all.filter((d) => !(d.approx && btXbox)));
    } catch { resolve([]); }
  });
  lowPri(child);
});

// controllers: Xbox pads through XInput, PlayStation pads from their own report (a small helper, a second or two)
async function padBatteries() {
  if (process.platform !== 'win32') return [];
  const exe = await helperExe('sbpad').catch(() => null); if (!exe) return [];
  return new Promise((res) => lowPri(execFile(exe, [], { windowsHide: true, timeout: 9000, killSignal: 'SIGKILL' }, (err, out) => {
    let r = []; try { r = JSON.parse(String(out || '').trim() || '[]'); } catch {}
    if (!padBatteries.logged || r.length !== padBatteries.n) { padBatteries.logged = true; padBatteries.n = r.length; log('pad battery', err ? 'error ' + err.message : '', JSON.stringify(r).slice(0, 300)); }
    res(Array.isArray(r) ? r : []);
  })));
}

// ---------- My series & movies: video folders on this PC ----------
const VIDEO_EXT = /\.(mp4|mkv|webm|m4v|mov|avi|wmv|ts)$/i;
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
function videosIn(dir, depth = 0, out = []) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const f = path.join(dir, e.name);
    if (e.isDirectory() && depth < 2 && !/^(sample|extras?|subs?|featurettes?)$/i.test(e.name)) videosIn(f, depth + 1, out);
    else if (e.isFile() && VIDEO_EXT.test(e.name) && !/sample/i.test(e.name)) { try { out.push({ file: f, name: e.name, size: fs.statSync(f).size }); } catch {} }
  }
  return out;
}
function posterIn(dir) {
  try { const p = fs.readdirSync(dir).find((x) => /^(poster|cover|folder|fanart)\.(jpe?g|png|webp)$/i.test(x)); return p ? path.join(dir, p) : ''; } catch { return ''; }
}
ipcMain.handle('series:scan', (_e, folders) => {
  const shows = [];
  for (const root of folders || []) {
    let ents = []; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
    const direct = ents.filter((e) => e.isFile() && VIDEO_EXT.test(e.name));
    // a folder of episodes is one show; a folder of folders is a shelf of shows
    if (direct.length && !ents.some((e) => e.isDirectory() && videosIn(path.join(root, e.name)).length)) {
      shows.push({ name: path.basename(root), dir: root, poster: posterIn(root), episodes: videosIn(root).sort((a, b) => natural(a.file, b.file)) });
      continue;
    }
    for (const e of ents) {
      const d = path.join(root, e.name);
      if (e.isDirectory()) { const eps = videosIn(d).sort((a, b) => natural(a.file, b.file)); if (eps.length) shows.push({ name: e.name, dir: d, poster: posterIn(d), episodes: eps }); }
      else if (e.isFile() && VIDEO_EXT.test(e.name)) shows.push({ name: e.name.replace(VIDEO_EXT, ''), dir: d, poster: '', episodes: [{ file: d, name: e.name, size: fs.statSync(d).size }], movie: true });
    }
  }
  return shows.sort((a, b) => natural(a.name, b.name));
});

// Videos you downloaded, without picking a folder: Downloads and the app's own torrent folder.
// A folder of videos there is a show; a single video is a movie / clip. Newest first.
// a folder that holds programs (.exe / .dll / installers) within a few levels is software, not a show
function isProgramDir(d, depth = 0) {
  let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return false; }
  if (ents.some((e) => e.isFile() && /\.(exe|dll|msi|apk|pak)$/i.test(e.name))) return true;
  return depth < 3 && ents.some((e) => e.isDirectory() && isProgramDir(path.join(d, e.name), depth + 1));
}
ipcMain.handle('videos:local', (_e, skip) => {
  const home = require('os').homedir();
  const torOut = path.join(app.getPath('downloads'), 'Silver Bullet Torrents');
  // only what you downloaded: recordings from NVIDIA / Kairos / Medal (in Videos) are left out
  const roots = [app.getPath('downloads'), torOut].filter((d, i, a) => d && fs.existsSync(d) && a.indexOf(d) === i);
  const skipSet = new Set([...(skip || []), torOut].map((d) => path.resolve(d).toLowerCase())); // the torrent folder is read as its own shelf, not one big "show"
  const out = [];
  for (const root of roots) {
    let ents = []; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const d = path.join(root, e.name);
      if (skipSet.has(path.resolve(d).toLowerCase())) continue;
      try {
        if (e.isDirectory()) {
          if (isProgramDir(d)) continue; // a game or an app (its intro videos and cutscenes aren't yours to watch)
          const eps = videosIn(d).filter((v) => v.size > 1 << 20 && !/^(intro|logo|splash|credits|trailer|attract|opening|movie\d*|cutscene)/i.test(v.name)).sort((a, b) => natural(a.file, b.file));
          if (eps.length) out.push({ name: e.name, dir: d, poster: posterIn(d), episodes: eps, at: Math.max(...eps.map((v) => { try { return fs.statSync(v.file).mtimeMs; } catch { return 0; } })) });
        } else if (e.isFile() && VIDEO_EXT.test(e.name) && !/sample/i.test(e.name)) {
          const st = fs.statSync(d); if (st.size < 50 << 20) continue; // a loose short clip isn't an episode or a film
          out.push({ name: e.name.replace(VIDEO_EXT, ''), dir: d, poster: '', episodes: [{ file: d, name: e.name, size: st.size }], movie: true, at: st.mtimeMs });
        }
      } catch {}
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 60);
});

// ---------- 🎬 Clips for the phone: one sound track ----------
// Recorders like Kairos keep several sound tracks in a clip (mix, game, Discord, mic, other). The PC copes; the iPhone
// stumbles (the clip speeds up and slows down, the sound breaks). So what goes to the phone keeps the video exactly as it
// is and only the first (mixed) sound: no re-encoding, a few seconds. ffmpeg is fetched once, the first time it's needed.
let ffPromise = null;
function ffmpegExe() {
  if (ffPromise) return ffPromise;
  ffPromise = (async () => {
    const dir = path.join(app.getPath('userData'), 'tools'), exe = path.join(dir, 'ffmpeg.exe');
    if (fs.existsSync(exe)) return exe;
    const onPath = await new Promise((r) => execFile('where', ['ffmpeg'], { windowsHide: true }, (e, out) => r(!e && String(out).split(/\r?\n/)[0].trim())));
    if (onPath && fs.existsSync(onPath)) return onPath;
    log('ffmpeg: downloading (once)');
    fs.mkdirSync(dir, { recursive: true });
    const zip = path.join(dir, 'ffmpeg.zip'), tmp = path.join(dir, 'ffx');
    await download('https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip', zip, () => {});
    await extract(zip, tmp);
    const find = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { const x = find(f); if (x) return x; } else if (/^ffmpeg\.exe$/i.test(e.name)) return f; } return null; };
    const got = find(tmp); if (!got) throw new Error('no ffmpeg.exe in the zip');
    fs.copyFileSync(got, exe);
    try { fs.rmSync(tmp, { recursive: true, force: true }); fs.unlinkSync(zip); } catch {}
    log('ffmpeg ready');
    return exe;
  })().catch((e) => { log('ffmpeg failed', e.message); ffPromise = null; return null; });
  return ffPromise;
}
async function audioTracks(ff, file) {
  return new Promise((r) => execFile(ff, ['-hide_banner', '-i', file], { windowsHide: true, timeout: 20000 }, (_e, _o, err) => r((String(err || '').match(/Stream #\d+:\d+[^\n]*: Audio/g) || []).length)));
}
// the sound tracks of a clip with their names (recorders keep game, Discord and mic apart)
async function audioInfo(ff, file) {
  const err = await new Promise((r) => execFile(ff, ['-hide_banner', '-i', file], { windowsHide: true, timeout: 20000 }, (_e, _o, e) => r(String(e || ''))));
  const out = []; const lines = err.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/Stream #\d+:\d+.*: Audio/.test(lines[i])) continue;
    let name = ''; for (let j = i + 1; j < lines.length && !/Stream #/.test(lines[j]); j++) { const m = lines[j].match(/^\s*(title|handler_name)\s*:\s*(.+)$/i); if (m && (!name || /title/i.test(m[1]))) name = m[2].trim(); }
    out.push(name);
  }
  return out;
}
// how to turn all of a clip's sound tracks into one the phone plays: a ready "Mix" track if there is one,
// otherwise every track mixed together (so friends' voices on Discord and the mic aren't lost)
async function soundArgs(ff, file, extra) {
  const names = await audioInfo(ff, file);
  log('clip sound tracks', path.basename(file), names.length + ':', names.join(' | ') || '-');
  if (names.length <= 1) return { map: ['-map', '0:a:0?'], af: extra };
  const mixI = names.findIndex((n) => /\b(mix|mixed|master|all)\b/i.test(n));
  if (mixI >= 0) return { map: ['-map', '0:a:' + mixI], af: extra };
  return { map: [], fc: names.map((_n, i) => '[0:a:' + i + ']').join('') + 'amix=inputs=' + names.length + ':duration=longest:normalize=0,alimiter=limit=0.95' + (extra ? ',' + extra : '') + '[aout]' };
}
// makes `out` a phone-friendly copy of `file` when it needs one; false = the original is fine as it is
async function phoneRemux(file, out) {
  if (!VIDEO_EXT.test(file)) return false;
  const ff = await ffmpegExe(); if (!ff) return false;
  if ((await audioTracks(ff, file)) < 2) return false;
  const snd = await soundArgs(ff, file, '');
  const ok = await new Promise((r) => execFile(ff, ['-v', 'error', '-y', '-i', file, '-map', '0:v:0', ...(snd.fc ? ['-filter_complex', snd.fc, '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k'] : [...snd.map, '-c', 'copy']), '-movflags', '+faststart', out], { windowsHide: true, timeout: 30 * 60000 }, (e) => r(!e)));
  if (!ok) { try { fs.unlinkSync(out); } catch {} log('phone copy failed', path.basename(file)); return false; }
  log('phone copy: one sound track', path.basename(file));
  return true;
}
setTimeout(() => ffmpegExe(), 3 * 60000); // fetched quietly ahead of time, so the first clip isn't kept waiting
// ---------- Clip pictures and lengths (for the phone's 📸) ----------
// a frame from a couple of seconds in, and how long the clip is; both kept on disk, worked out one clip at a time
const clipKey = (file) => { try { return require('crypto').createHash('md5').update(file + fs.statSync(file).mtimeMs).digest('hex').slice(0, 16); } catch { return ''; } };
const clipDir = () => path.join(app.getPath('userData'), 'clip-thumbs');
const clipMetaFile = () => path.join(app.getPath('userData'), 'clip-meta.json');
let clipMetaMap = null, clipQueue = [], clipBusy = false;
function clipMeta(file) {
  if (!clipMetaMap) { try { clipMetaMap = JSON.parse(fs.readFileSync(clipMetaFile(), 'utf8')); } catch { clipMetaMap = {}; } }
  const k = clipKey(file); if (!k) return null;
  if (clipMetaMap[k]) return clipMetaMap[k];
  if (!clipQueue.includes(file) && clipQueue.length < 500) { clipQueue.push(file); clipWork(); }
  return null;
}
async function clipWork() {
  if (clipBusy) return; clipBusy = true;
  try {
    const ff = await ffmpegExe(); if (!ff) return;
    let n = 0;
    while (clipQueue.length) {
      const file = clipQueue.shift(); const k = clipKey(file); if (!k || clipMetaMap[k]) continue;
      const err = await new Promise((r) => execFile(ff, ['-hide_banner', '-i', file], { windowsHide: true, timeout: 20000 }, (_e, _o, e2) => r(String(e2 || ''))));
      const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      clipMetaMap[k] = { dur: m ? Math.round(+m[1] * 3600 + +m[2] * 60 + +m[3]) : 0 };
      if (++n % 20 === 0) try { fs.writeFileSync(clipMetaFile(), JSON.stringify(clipMetaMap)); } catch {}
    }
    try { fs.writeFileSync(clipMetaFile(), JSON.stringify(clipMetaMap)); } catch {}
  } finally { clipBusy = false; }
}
const framing = new Map();
async function videoFrame(file) {
  const k = clipKey(file); if (!k) return null;
  const dir = clipDir(), out = path.join(dir, k + '.jpg');
  if (fs.existsSync(out)) return out;
  if (framing.has(k)) return framing.get(k);
  const job = (async () => {
    const ff = await ffmpegExe(); if (!ff) return null;
    fs.mkdirSync(dir, { recursive: true });
    const dur = clipMeta(file)?.dur || 0;
    for (const at of [Math.min(3, dur ? dur / 3 : 3), 0]) {
      await new Promise((r) => execFile(ff, ['-v', 'error', '-y', '-ss', String(at), '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', out], { windowsHide: true, timeout: 30000 }, () => r()));
      if (fs.existsSync(out)) return out;
    }
    return null;
  })().finally(() => framing.delete(k));
  framing.set(k, job);
  return job;
}

// ⏭ skip intro (your series on this PC): the first 11 minutes of an episode as one tiny grey picture (9×8) a second.
// The page turns them into fingerprints and compares episodes. Low priority, one episode at a time; kept on disk.
const introScanDir = () => path.join(app.getPath('userData'), 'intro-scans');
let introBusy = Promise.resolve();
ipcMain.handle('intro:scan', (_e, file) => {
  const job = introBusy.then(async () => {
    try {
      const st = fs.statSync(file);
      const k = require('crypto').createHash('md5').update(file.toLowerCase() + '|' + st.size + '|' + st.mtimeMs).digest('hex');
      const cache = path.join(introScanDir(), k + '.bin');
      if (fs.existsSync(cache)) return Array.from(fs.readFileSync(cache));
      const ff = await ffmpegExe(); if (!ff) return null;
      const t0 = Date.now();
      const buf = await new Promise((resolve) => {
        const chunks = []; let errTxt = '';
        const p = spawn(ff, ['-v', 'error', '-t', '660', '-i', file, '-an', '-sn', '-dn', '-vf', 'fps=1,scale=9:8:flags=area,format=gray', '-f', 'rawvideo', '-'], { windowsHide: true });
        p.stderr.on('data', (d) => { if (errTxt.length < 600) errTxt += d; });
        try { require('os').setPriority(p.pid, require('os').constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
        const kill = setTimeout(() => { try { p.kill(); } catch {} }, 180000);
        p.stdout.on('data', (d) => chunks.push(d));
        p.on('close', (code) => { clearTimeout(kill); if (code) log('intro scan ffmpeg', code, errTxt.trim().slice(0, 400)); resolve(Buffer.concat(chunks)); });
        p.on('error', () => { clearTimeout(kill); resolve(Buffer.alloc(0)); });
      });
      log('intro scan', path.basename(file), Math.floor(buf.length / 72), 'pictures in', Date.now() - t0, 'ms');
      if (buf.length < 72 * 30) return null;
      try { fs.mkdirSync(introScanDir(), { recursive: true }); fs.writeFileSync(cache, buf); } catch {}
      return Array.from(buf);
    } catch (e) { log('intro scan failed', e.message); return null; }
  });
  introBusy = job.catch(() => {});
  return job;
});

// what the phone plays or downloads: the one-track copy (kept for a day), made the first time it's asked for
const phoneCacheDir = () => path.join(app.getPath('temp'), 'silver-bullet-phone');
const phoneMaking = new Map();
async function phoneVersion(file) {
  try {
    const st = fs.statSync(file); if (!VIDEO_EXT.test(file) || st.size > 6 * 1024 ** 3) return file;
    const dir = phoneCacheDir(); fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) { try { const p = path.join(dir, f); if (Date.now() - fs.statSync(p).mtimeMs > 864e5) fs.unlinkSync(p); } catch {} }
    const key = require('crypto').createHash('md5').update('v2' + file + st.mtimeMs).digest('hex').slice(0, 16);
    const out = path.join(dir, key + '.mp4'), plain = out + '.plain';
    if (fs.existsSync(out)) return out;
    if (fs.existsSync(plain)) return file;
    if (!phoneMaking.has(key)) phoneMaking.set(key, phoneRemux(file, out).then((made) => { phoneMaking.delete(key); if (!made) try { fs.writeFileSync(plain, ''); } catch {} return made; }));
    return (await phoneMaking.get(key)) ? out : file;
  } catch { return file; }
}

// a lighter copy for downloading from outside: 720p at a phone-sized bitrate, made by the graphics card when it can
// (a 30 s 1080p clip of ~40 MB comes out around 10 MB, so it arrives about four times sooner)
const smallMaking = new Map();
async function phoneSmall(file) {
  try {
    const st = fs.statSync(file); if (!VIDEO_EXT.test(file)) return file;
    const dir = phoneCacheDir(); fs.mkdirSync(dir, { recursive: true });
    const key = require('crypto').createHash('md5').update('small2' + file + st.mtimeMs).digest('hex').slice(0, 16);
    const out = path.join(dir, key + '.mp4');
    if (fs.existsSync(out)) return out;
    if (!smallMaking.has(key)) smallMaking.set(key, (async () => {
      const ff = await ffmpegExe(); if (!ff) return false;
      const snd = await soundArgs(ff, file, '');
      const base = ['-v', 'error', '-y', '-i', file, '-map', '0:v:0', ...(snd.fc ? ['-filter_complex', snd.fc, '-map', '[aout]'] : snd.map), '-vf', 'scale=-2:min(720\\,ih)', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
      const tryEnc = (v) => new Promise((r) => execFile(ff, [...base, ...v, out], { windowsHide: true, timeout: 20 * 60000 }, (e) => r(!e && fs.existsSync(out))));
      const ok = await tryEnc(['-c:v', 'h264_nvenc', '-preset', 'p4', '-b:v', '2800k', '-maxrate', '4M', '-bufsize', '8M']) || await tryEnc(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26']);
      if (ok) log('phone small copy', path.basename(file), Math.round(st.size / 1048576) + 'MB ->', Math.round(fs.statSync(out).size / 1048576) + 'MB');
      else { try { fs.unlinkSync(out); } catch {} log('phone small copy failed', path.basename(file)); }
      return ok;
    })().finally(() => smallMaking.delete(key)));
    return (await smallMaking.get(key)) ? out : file;
  } catch { return file; }
}

// how long a clip's picture and sound really last (read straight from the packets, not the header)
function streamSpan(ff, file, sel) {
  return new Promise((r) => execFile(ff, ['-hide_banner', '-nostats', '-progress', 'pipe:1', '-i', file, '-map', sel, '-c', 'copy', '-f', 'null', '-'], { windowsHide: true, timeout: 120000, maxBuffer: 8e6 }, (_e, out) => {
    const m = String(out || '').match(/out_time_us=(\d+)/g); r(m ? +m[m.length - 1].split('=')[1] / 1e6 : 0);
  }));
}
// some recorders stamp the picture with the wrong clock, so the phone plays it in slow motion (or fast);
// the sound keeps the true length, so the picture is stretched back to match it
async function speedFix(ff, file) {
  const [v, a] = await Promise.all([streamSpan(ff, file, '0:v:0'), streamSpan(ff, file, '0:a:0?')]);
  if (!(v > 1 && a > 1)) return '';
  const k = a / v;
  if (Math.abs(1 - k) < 0.06 || k < 0.2 || k > 5) return '';
  log('clip speed fix', path.basename(file), 'picture', v.toFixed(1) + 's', 'sound', a.toFixed(1) + 's', 'x' + (1 / k).toFixed(2));
  return 'setpts=PTS*' + k.toFixed(6) + ',';
}
// game clips for the phone: recorders (Kairos, NVIDIA…) save at a changing frame rate with jumps in the timing,
// which the PC shrugs off but an iPhone plays as stutter and freezes. So the clip is rebuilt at a steady 60/30 fps,
// fresh timestamps, one sound track kept in step — by the graphics card, a few seconds per clip.
const steadyMaking = new Map();
async function phoneClip(file, small) {
  try {
    const st = fs.statSync(file); if (!VIDEO_EXT.test(file) || st.size > 4 * 1024 ** 3) return file;
    const dir = phoneCacheDir(); fs.mkdirSync(dir, { recursive: true });
    const key = require('crypto').createHash('md5').update('steady6' + (small ? 's' : '') + file + st.mtimeMs).digest('hex').slice(0, 16);
    const out = path.join(dir, key + '.mp4');
    if (fs.existsSync(out)) return out;
    if (!steadyMaking.has(key)) steadyMaking.set(key, (async () => {
      const ff = await ffmpegExe(); if (!ff) return false;
      const vf = (await speedFix(ff, file)) + (small ? 'scale=-2:min(720\\,ih),' : '') + 'fps=' + (small ? 30 : 60) + ',format=yuv420p';
      const snd = await soundArgs(ff, file, 'aresample=async=1000:first_pts=0');
      const base = ['-v', 'error', '-y', '-fflags', '+genpts+discardcorrupt', '-i', file, '-map', '0:v:0', ...(snd.fc ? ['-filter_complex', snd.fc, '-map', '[aout]'] : [...snd.map, '-af', snd.af]), '-vf', vf,
        '-c:a', 'aac', '-b:a', small ? '128k' : '192k', '-ar', '48000', '-ac', '2',
        '-fps_mode', 'cfr', '-g', small ? '60' : '120', '-profile:v', 'high', '-tag:v', 'avc1', ...(small ? ['-level:v', '4.1'] : []), '-brand', 'mp42', '-movflags', '+faststart', '-avoid_negative_ts', 'make_zero'];
      const tryEnc = (v) => new Promise((r) => execFile(ff, [...base, ...v, out], { windowsHide: true, timeout: 30 * 60000 }, (e) => r(!e && fs.existsSync(out) && fs.statSync(out).size > 1000)));
      const ok = await tryEnc(small ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-b:v', '3M', '-maxrate', '4500k', '-bufsize', '9M']
                                    : ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '21', '-b:v', '0', '-maxrate', '25M', '-bufsize', '50M'])
        || await tryEnc(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', small ? '26' : '20']);
      if (ok) log('phone steady copy', small ? '720p' : 'full', path.basename(file), Math.round(st.size / 1048576) + 'MB ->', Math.round(fs.statSync(out).size / 1048576) + 'MB');
      else { try { fs.unlinkSync(out); } catch {} log('phone steady copy failed', path.basename(file)); }
      return ok;
    })().finally(() => steadyMaking.delete(key)));
    return (await steadyMaking.get(key)) ? out : file;
  } catch { return file; }
}

// ---------- 📁 Shared with the phone: a folder in OneDrive ----------
// An episode you send there is uploaded by OneDrive by itself; on the phone the OneDrive app has it
// (download it there and watch without internet). Whatever you drop in from the phone comes down to the PC.
const sharedDir = () => { const od = process.env.OneDrive || path.join(require('os').homedir(), 'OneDrive'); return path.join(fs.existsSync(od) ? od : app.getPath('documents'), 'Silver Bullet Shared'); };
const sharingNow = new Set();
// what we put there and from where (so it can go once you've watched the original, or after two weeks)
const sharedIndexFile = () => path.join(app.getPath('userData'), 'shared-index.json');
const sharedIndex = () => { try { return JSON.parse(fs.readFileSync(sharedIndexFile(), 'utf8')); } catch { return {}; } };
const saveSharedIndex = (x) => { try { fs.writeFileSync(sharedIndexFile(), JSON.stringify(x)); } catch {} };
async function shareFile(file) {
  try {
    if (!file || !fs.existsSync(file)) return { ok: false, msg: 'الملف مو موجود' };
    const dir = sharedDir(); fs.mkdirSync(dir, { recursive: true });
    const to = path.join(dir, path.basename(file));
    if (fs.existsSync(to) && fs.statSync(to).size === fs.statSync(file).size) return { ok: true, already: true };
    let free = Infinity; try { const f = fs.statfsSync(dir); free = f.bavail * f.bsize; } catch {}
    if (fs.statSync(file).size > free - 512 * 1048576) return { ok: false, msg: 'المساحة ما تكفي في OneDrive' };
    sharingNow.add(to); log('shared: copying', path.basename(file));
    const copy = () => phoneRemux(file, to).then((made) => (made ? null : fs.promises.copyFile(file, to))); // clips with several sound tracks: one track for the phone
    const ix = sharedIndex(); ix[to.toLowerCase()] = { src: file, at: Date.now() }; saveSharedIndex(ix);
    copy().then(() => { sharingNow.delete(to); log('shared: ready', path.basename(file)); try { remoteApi?.notifyPhone?.('☁️ جاهزة في OneDrive', path.basename(file)); } catch {} })
      .catch((e) => { sharingNow.delete(to); log('shared copy failed', e.message); });
    return { ok: true };
  } catch (e) { log('share failed', e.message); return { ok: false }; }
}
function sharedList() {
  const dir = sharedDir(); let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return ents.filter((e) => e.isFile() && !/^desktop\.ini$|^~|\.tmp$/i.test(e.name)).map((e) => { const f = path.join(dir, e.name); let st = {}; try { st = fs.statSync(f); } catch {} return { file: f, name: e.name, size: st.size || 0, at: st.mtimeMs || 0, video: VIDEO_EXT.test(e.name), up: sharingNow.has(f) }; }).sort((a, b) => b.at - a.at).slice(0, 200);
}
async function sharedDel(file) {
  const dir = path.resolve(sharedDir()).toLowerCase();
  if (!file || path.resolve(path.dirname(file)).toLowerCase() !== dir) return { ok: false }; // only files inside the shared folder
  try { await fs.promises.unlink(file); log('shared: deleted', path.basename(file)); const ix = sharedIndex(); delete ix[file.toLowerCase()]; saveSharedIndex(ix); return { ok: true }; } catch (e) { return { ok: false, msg: e.message }; }
}
ipcMain.handle('shared:add', (_e, file) => shareFile(file));
ipcMain.handle('shared:list', () => { const ix = sharedIndex(); return sharedList().map((x) => ({ ...x, src: ix[x.file.toLowerCase()]?.src || '', sentAt: ix[x.file.toLowerCase()]?.at || 0 })); });
ipcMain.handle('shared:del', (_e, file, why) => { log('shared: auto-remove', path.basename(file || ''), why || ''); return sharedDel(file); });
ipcMain.handle('shared:open', () => { fs.mkdirSync(sharedDir(), { recursive: true }); return shell.openPath(sharedDir()); });

// ---------- Screenshots & clips per game ----------
const IMG_RE = /\.(png|jpe?g|webp|bmp)$/i, VID_RE = /\.(mp4|mkv|webm|mov)$/i;
const normName = (s) => String(s || '').toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9؀-ۿ]/g, '');
function listMedia(dir, depth, out, limit = 4000) {
  if (depth < 0 || out.length > limit) return;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const d of ents) {
    const f = path.join(dir, d.name);
    if (d.isDirectory()) listMedia(f, depth - 1, out, limit);
    else if (IMG_RE.test(d.name) || VID_RE.test(d.name)) out.push(f);
  }
}
const shotsRoot = () => path.join(app.getPath('pictures'), 'Preview Shots');
ipcMain.handle('shots:scan', async (_e, games) => {
  // games: [{ id, name, appid }]
  const result = {}; const add = (id, f, src) => { (result[id] ||= []).push({ f, src }); };
  const byNorm = games.map((g) => ({ ...g, n: normName(g.name) })).filter((g) => g.n.length >= 3);
  const SUB = /^(صور|فيديوهات|screenshots|clips|videos|pictures)$/i; // the sorter's kind folders are not game names
  const matchFolder = (folder) => {
    if (SUB.test(String(folder || '').trim())) return null;
    const n = normName(folder);
    if (n.length < 3) return null;
    return byNorm.find((g) => g.n === n) || byNorm.find((g) => n.includes(g.n) || g.n.includes(n));
  };
  const videos = app.getPath('videos'), pictures = app.getPath('pictures');
  // 1) Steam screenshots by app id
  try {
    const root = await steamRoot();
    if (root) for (const u of fs.readdirSync(path.join(root, 'userdata'))) {
      const base = path.join(root, 'userdata', u, '760', 'remote');
      let apps = []; try { apps = fs.readdirSync(base); } catch { continue; }
      for (const appid of apps) {
        const g = games.find((x) => String(x.appid) === appid); if (!g) continue;
        const files = []; listMedia(path.join(base, appid, 'screenshots'), 0, files);
        files.forEach((f) => add(g.id, f, 'Steam'));
      }
    }
  } catch {}
  // 2) Folders named after the game: NVIDIA, Medal, Preview's own shots, Videos/Pictures
  const folderRoots = [
    [videos, 'NVIDIA'], [path.join(videos, 'NVIDIA'), 'NVIDIA'], [path.join(videos, 'Medal'), 'Medal'], [path.join(videos, 'Medal', 'Clips'), 'Medal'],
    [path.join(pictures, 'Medal'), 'Medal'], [shotsRoot(), 'Preview'], [path.join(pictures, 'Screenshots'), 'Windows'],
    [path.join(videos, 'Kairos'), 'Kairos'], [path.join(videos, 'Wand'), 'Wand'],
    // the capture sorter moves everything (Kairos, NVIDIA, Xbox…) into Videos/لقطات الألعاب/<Game>/صور|فيديوهات once a day;
    // without this root, every clip it moved vanished from the app and the phone
    [path.join(videos, 'لقطات الألعاب'), 'Kairos'], [path.join(videos, 'لقطات الألعاب', 'صور'), 'Kairos'], [path.join(videos, 'لقطات الألعاب', 'فيديوهات'), 'Kairos'], [path.join(videos, 'SteelSeries Moments', 'Exported Clips'), 'SteelSeries'],
  ];
  // Razer Cortex captures are not shown (you removed them); SteelSeries stays, you use it
  const CAP_ROOT = /[\\/](NVIDIA|Medal|Clips|Kairos|Wand|Exported Clips|لقطات الألعاب([\\/](صور|فيديوهات))?)$/i, IN_CAP = new Set(folderRoots.map(([r]) => r.toLowerCase()));
  for (const [root, src] of folderRoots) {
    let ents = []; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
    for (const d of ents) {
      if (!d.isDirectory() || IN_CAP.has(path.join(root, d.name).toLowerCase())) continue;
      const g = matchFolder(d.name) || (CAP_ROOT.test(root) && !SUB.test(d.name) ? { id: 'app:' + d.name } : null); if (!g) continue; // (a program's clips, or a game that's not in the library: a group of their own)
      const files = []; listMedia(path.join(root, d.name), 2, files);
      // a clip inside another game's folder, but named after a different game ("EA SPORTS FC 27 2026-11-09.mp4"), belongs to that game
      const titleOf = (f) => path.basename(f).replace(/\s+\d{4}[-_.]\d{2}[-_.]\d{2}.*$/, '').replace(/\.[^.]+$/, '');
      files.forEach((f) => { const own = matchFolder(path.basename(path.dirname(f))) || matchFolder(titleOf(f)); add((own || g).id, f, src); });
    }
  }
  // 3) Xbox Game Bar: Videos/Captures/"<Game> <date>.png"
  try {
    for (const f of fs.readdirSync(path.join(videos, 'Captures'))) {
      if (!IMG_RE.test(f) && !VID_RE.test(f)) continue;
      const title = f.replace(/\s+\d{4}[-_.]\d{2}[-_.]\d{2}.*$/, '').replace(/\.[^.]+$/, '');
      const g = matchFolder(title); if (g) add(g.id, path.join(videos, 'Captures', f), 'Xbox');
    }
  } catch {}
  // newest first, de-duplicated, with type and time
  for (const id of Object.keys(result)) {
    const seen = new Set();
    result[id] = result[id].filter((x) => !seen.has(x.f) && seen.add(x.f)).map((x) => {
      let t = 0, sz = 0; try { const st = fs.statSync(x.f); t = st.mtimeMs; sz = st.size; } catch {}
      return { ...x, t, s: sz, video: VID_RE.test(x.f) };
    }).sort((a, b) => b.t - a.t).slice(0, 3000); // (all of them: the big old clips are the ones to clear)
  }
  return result;
});
// ---------- Every photo & video on the PC, sorted into kinds ----------
ipcMain.handle('photos:scan', async () => {
  const home = os.homedir(), pics = app.getPath('pictures'), vids = app.getPath('videos'), dl = app.getPath('downloads'), desk = app.getPath('desktop');
  const od = [process.env.OneDrive, process.env.OneDriveConsumer].filter(Boolean);
  const cats = {
    screens: { name: 'لقطات الشاشة', dirs: [path.join(pics, 'Screenshots'), path.join(vids, 'لقطات الألعاب', 'صور', 'لقطات الشاشة'), ...od.map((o) => path.join(o, 'Pictures', 'Screenshots')), ...od.map((o) => path.join(o, 'Screenshots'))] },
    camera: { name: 'الكاميرا والجوال', dirs: [path.join(pics, 'Camera Roll'), path.join(pics, 'Saved Pictures'), ...od.map((o) => path.join(o, 'Pictures', 'Camera Roll')), ...od.map((o) => path.join(o, 'Pictures', 'Samsung Gallery')), path.join(pics, 'iCloud Photos'), path.join(home, 'iCloudDrive'), path.join(pics, 'WhatsApp Images')] },
    games: { name: 'مقاطع وصور الألعاب', dirs: [path.join(vids, 'Captures'), path.join(vids, 'NVIDIA'), path.join(vids, 'Medal'), path.join(pics, 'Medal'), path.join(vids, 'Radeon ReLive'), path.join(vids, 'Overwolf'), path.join(pics, 'Preview Shots')] },
    walls: { name: 'خلفيات', dirs: [path.join(pics, 'Wallpapers'), path.join(pics, 'Wallpaper'), ...od.map((o) => path.join(o, 'Pictures', 'Wallpapers'))] },
    videos: { name: 'فيديوهات', dirs: [vids, ...od.map((o) => path.join(o, 'Videos'))], onlyVideo: true },
    pictures: { name: 'صوري', dirs: [pics, ...od.map((o) => path.join(o, 'Pictures'))] },
    downloads: { name: 'من التنزيلات', dirs: [dl], depth: 0 },
    desktop: { name: 'سطح المكتب', dirs: [desk, ...od.map((o) => path.join(o, 'Desktop'))], depth: 0 },
  };
  const taken = new Set(), out = [];
  for (const [id, c] of Object.entries(cats)) {
    const files = [];
    for (const d of c.dirs) { const f = []; listMedia(d, c.depth ?? 3, f, 3000); files.push(...f); }
    const list = [];
    for (const f of files) {
      const k = f.toLowerCase();
      if (taken.has(k) || /[\\/](node_modules|appdata|\.git|thumbs)[\\/]/i.test(f) || /preview-snap|icon|logo|thumb/i.test(path.basename(f))) continue;
      if (c.onlyVideo && !VID_RE.test(f)) continue;
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (!VID_RE.test(f) && st.size < 25000) continue; // tiny pictures are icons, not photos
      taken.add(k);
      list.push({ f, t: st.mtimeMs, s: st.size, video: VID_RE.test(f), src: c.name });
    }
    list.sort((a, b) => b.t - a.t);
    if (list.length) out.push({ id, name: c.name, total: list.length, files: list.slice(0, 3000) });
  }
  return out;
});
ipcMain.handle('shots:folder', () => { const d = shotsRoot(); try { fs.mkdirSync(d, { recursive: true }); } catch {} return d; });

// ---------- Send screenshots & clips to the phone over home Wi-Fi ----------
// A small private web page on this PC (only reachable on the same network, with a secret key in
// the address). The phone scans a QR code, sees the games, and saves what it wants.
const http = require('http');
const os = require('os');
const crypto = require('crypto');
let share = null; // { server, token, files: [{ f, video, game }], url, timer }
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.bmp': 'image/bmp', '.mp4': 'video/mp4', '.mkv': 'video/x-matroska', '.webm': 'video/webm', '.mov': 'video/quicktime' };
function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal);
  return (all.find((i) => /^192\.168\./.test(i.address)) || all.find((i) => /^10\./.test(i.address)) || all.find((i) => /^172\.(1[6-9]|2\d|3[01])\./.test(i.address)) || all[0])?.address;
}
// Episodes to take on the phone / iPad: download them while on the same Wi-Fi, then watch anywhere without the PC
function episodesPage(token) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const size = (f) => { try { const b = fs.statSync(f).size; return b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB'; } catch { return ''; } };
  const show = share.files[0]?.game || '';
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(show)} — للجوال</title><style>
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Tahoma,sans-serif;background:#0d1020;color:#f2f4fa}
header{padding:18px 16px 8px}h1{margin:0;font-size:22px}header p{margin:6px 0 0;opacity:.7;font-size:14px}
.ep{margin:10px 16px;padding:14px;border-radius:14px;background:#ffffff12;display:flex;flex-direction:column;gap:10px}
.ep b{font-size:16px;word-break:break-word}.ep small{opacity:.6}
.row{display:flex;gap:8px}.row a{flex:1;text-align:center;padding:12px;border-radius:12px;font-weight:700;text-decoration:none}
a.dl{background:#1ed760;color:#000}a.pl{background:#ffffff22;color:#fff}
.all{display:block;margin:6px 16px 0;padding:14px;border-radius:14px;background:#e8c26a;color:#1a1408;font-weight:800;text-align:center;text-decoration:none;font-size:16px}
.tip{margin:12px 16px;padding:12px;border-radius:12px;background:#ffffff0d;font-size:13px;line-height:1.7}
footer{padding:24px 16px;opacity:.6;font-size:12px;text-align:center}
</style></head><body><header><h1>📺 ${esc(show)}</h1><p>${share.files.length} حلقة — نزّلها الحين وتابعها بعدين بدون الكمبيوتر وبدون نت.</p></header>
<a class="all" href="#" id="all">⬇ نزّل الكل</a>
${share.files.map((x, i) => { const src = `/f/${i}?t=${token}`; return `<div class="ep"><b>${esc(path.basename(x.f).replace(/\.[^.]+$/, ''))}</b><small>${size(x.f)}</small><div class="row"><a class="dl" href="${src}&dl=1" download>⬇ نزّلها</a><a class="pl" href="${src}" target="_blank">▶ شغّل الحين</a></div></div>`; }).join('')}
<div class="tip"><b>آيفون / آيباد:</b> بعد التنزيل تلقاها في تطبيق <b>الملفات ← التنزيلات</b>. لو الحلقة MKV وما اشتغلت، افتحها بتطبيق <b>VLC</b> (مجاني).<br><b>أندرويد:</b> تروح للتنزيلات وتشتغل من المعرض أو VLC.<br>خل الجوال على <b>نفس الواي فاي</b> لين يخلص التنزيل.</div>
<footer>هذي الصفحة من جهازك مباشرة وتتقفل لحالها بعد 3 ساعات.</footer>
<script>document.getElementById('all').onclick=(e)=>{e.preventDefault();[...document.querySelectorAll('a.dl')].forEach((a,i)=>setTimeout(()=>a.click(),i*1500));};</script>
</body></html>`;
}
function sharePage(token) {
  if (share.kind === 'episodes') return episodesPage(token);
  const games = {};
  share.files.forEach((x, i) => { (games[x.game] ||= []).push({ ...x, i }); });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const name = (f) => esc(path.basename(f));
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Silver Bullet — لقطاتك</title><style>
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Tahoma,sans-serif;background:#0d1020;color:#f2f4fa}
header{position:sticky;top:0;background:#0d1020ee;backdrop-filter:blur(8px);padding:14px 16px;border-bottom:1px solid #ffffff22;z-index:2}
h1{margin:0;font-size:20px} header p{margin:4px 0 0;opacity:.7;font-size:13px}
h2{font-size:17px;margin:20px 16px 10px} h2 small{opacity:.6;font-weight:400}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;padding:0 16px}
.it{position:relative;border-radius:10px;overflow:hidden;background:#ffffff14;aspect-ratio:16/9}
.it img,.it video{width:100%;height:100%;object-fit:cover;display:block}
.it a.dl{position:absolute;bottom:6px;left:6px;background:#1ed760;color:#000;font-weight:700;font-size:13px;padding:5px 10px;border-radius:999px;text-decoration:none}
.it .tag{position:absolute;top:6px;right:6px;background:#000a;font-size:12px;padding:2px 8px;border-radius:999px}
.it a.open{position:absolute;bottom:6px;right:6px;background:#fff;color:#000;font-weight:700;font-size:13px;padding:5px 10px;border-radius:999px;text-decoration:none}
.tip{margin:10px 16px;padding:10px 12px;border-radius:12px;background:#ffffff12;font-size:13px;line-height:1.6}
footer{padding:24px 16px;opacity:.6;font-size:12px;text-align:center}
</style></head><body><header><h1>📸 من Silver Bullet</h1><p>اضغط "حفظ" على أي صورة أو مقطع.</p></header>
<div class="tip"><b>الصور:</b> افتحها واضغط عليها مطوّل ← "حفظ في الصور".<br><b>المقاطع في الآيفون:</b> اضغط "▶ افتحه" ← زر المشاركة ⬆ تحت ← "حفظ الفيديو". أو "⬇ حفظ" وتلقاه في تطبيق الملفات ← التنزيلات.<br><b>في الأندرويد:</b> "⬇ حفظ" ويروح للتنزيلات والمعرض.</div>
${Object.entries(games).map(([g, l]) => `<h2>${esc(g)} <small>${l.length}</small></h2><div class="grid">${l.map((x) => {
    const src = `/f/${x.i}?t=${token}`;
    return `<div class="it">${x.video ? `<video src="${src}#t=0.5" preload="metadata" controls playsinline></video><span class="tag">🎬 مقطع</span><a class="open" href="${src}" target="_blank">▶ افتحه</a>` : `<a href="${src}" target="_blank"><img src="${src}" loading="lazy" alt="${name(x.f)}"></a>`}<a class="dl" href="${src}&dl=1" download="${name(x.f)}">⬇ حفظ</a></div>`;
  }).join('')}</div>`).join('')}
<footer>هذي الصفحة من جهازك مباشرة وتتقفل لحالها بعد 30 دقيقة.</footer></body></html>`;
}
function stopShare() {
  if (!share) return;
  try { share.server.close(); } catch {}
  clearTimeout(share.timer);
  log('share stopped');
  share = null;
}
// ---------- Rating cards: picture bytes for the canvas, and saving the finished card ----------
ipcMain.handle('img:data', async (_e, src) => {
  try {
    if (!src) return null;
    if (/^https?:/i.test(src)) {
      const r = await net.fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      return `data:${r.headers.get('content-type') || 'image/jpeg'};base64,${buf.toString('base64')}`;
    }
    const f = src.replace(/^file:\/\/\/?/i, '');
    const file = decodeURI(f).replace(/\//g, path.sep);
    const buf = fs.readFileSync(file);
    return `data:${MIME[path.extname(file).toLowerCase()] || 'image/png'};base64,${buf.toString('base64')}`;
  } catch { return null; }
});
ipcMain.handle('card:save', (_e, dataUrl, name) => {
  const dir = path.join(app.getPath('pictures'), 'Silver Bullet Cards');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${String(name || 'card').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)} - تقييم.png`);
  fs.writeFileSync(file, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
  return file;
});
ipcMain.handle('card:show', (_e, file) => { shell.showItemInFolder(file); });
// a part of the app's screen as a picture (the year summary to share): saved next to the rating cards and put on the clipboard
ipcMain.handle('shot:region', async (_e, r, name) => {
  try {
    const z = mainWin.webContents.getZoomFactor() || 1;
    const rect = { x: Math.max(0, Math.round(r.x * z)), y: Math.max(0, Math.round(r.y * z)), width: Math.round(r.width * z), height: Math.round(r.height * z) };
    const img = await mainWin.webContents.capturePage(rect);
    if (img.isEmpty()) return { ok: false };
    const dir = path.join(app.getPath('pictures'), 'Silver Bullet Cards');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${String(name || 'shot').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)}.png`);
    fs.writeFileSync(file, img.toPNG());
    await copyPicture(img).catch(() => {});
    log('shot saved', file);
    return { ok: true, file };
  } catch (e) { log('shot failed', e.message); return { ok: false }; }
});

ipcMain.handle('share:start', async (_e, groups, opts = {}) => {
  stopShare();
  const files = [];
  for (const g of groups || []) for (const x of g.files || []) if (x && x.f && fs.existsSync(x.f)) files.push({ f: x.f, video: !!x.video, game: g.game });
  if (!files.length) return { error: opts.kind === 'episodes' ? 'ما لقيت ملفات الحلقات' : 'ما فيه لقطات تنرسل' };
  const ip = lanAddress();
  if (!ip) return { error: 'الجهاز مو متصل بشبكة' };
  const token = crypto.randomBytes(9).toString('hex');
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.searchParams.get('t') !== token) { res.writeHead(403); return res.end('Preview: الرابط انتهى. امسح الكود من جديد.'); }
    if (u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(sharePage(token)); }
    const m = /^\/f\/(\d+)$/.exec(u.pathname);
    const item = m && share?.files[Number(m[1])];
    if (!item) { res.writeHead(404); return res.end(); }
    let st; try { st = fs.statSync(item.f); } catch { res.writeHead(404); return res.end(); }
    const type = MIME[path.extname(item.f).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes' };
    if (u.searchParams.get('dl')) { const ascii = path.basename(item.f).replace(/[^\x20-\x7e]+/g, '_').replace(/"/g, ''); headers['Content-Disposition'] = `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(path.basename(item.f))}`; }
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (range) {
      const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      fs.createReadStream(item.f, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { ...headers, 'Content-Length': st.size });
      fs.createReadStream(item.f).pipe(res);
    }
  });
  const port = await new Promise((resolve) => {
    server.once('error', () => server.listen(0, '0.0.0.0', () => resolve(server.address().port)));
    server.listen(8765, '0.0.0.0', () => resolve(server.address().port));
  });
  share = { server, token, files, kind: opts.kind || 'shots', url: `http://${ip}:${port}/?t=${token}` };
  const qrSvg = qrSvgOf(share.url);
  share.timer = setTimeout(stopShare, (share.kind === 'episodes' ? 180 : 30) * 60 * 1000); // episodes are big: 3 hours to take them
  log('share started', files.length, 'files on', ip, port);
  return { url: share.url, count: files.length, qr: qrSvg };
});
ipcMain.handle('share:stop', () => { stopShare(); return true; });

// ---------- Find emulators and game folders already on this PC ----------
const EMU_EXES = [
  [/^pcsx2.*\.exe$/i, 'ps2'], [/^duckstation.*\.exe$/i, 'ps1'], [/^ppsspp.*\.exe$/i, 'psp'], [/^dolphin\.exe$/i, 'gc'],
  [/^rpcs3\.exe$/i, 'ps3'], [/^(ryujinx|citron|suyu|sudachi|eden)\.exe$/i, 'switch'], [/^project64\.exe$/i, 'n64'], [/^simple64.*\.exe$/i, 'n64'],
  [/^snes9x.*\.exe$/i, 'snes'], [/^mgba\.exe$/i, 'gba'], [/^melonds\.exe$/i, 'nds'], [/^retroarch\.exe$/i, 'retroarch'],
  [/^shadps4.*\.exe$/i, 'ps4'], [/^(azahar|citra|lime3ds)\.exe$/i, '3ds'], [/^cemu\.exe$/i, 'wiiu'], [/^flycast\.exe$/i, 'dc'], [/^xemu\.exe$/i, 'xbox'], [/^xenia_canary\.exe$/i, 'x360'],
];
const ROM_EXT = { cue: 'ps1', pbp: 'ps1', cso: 'psp', nsp: 'switch', xci: 'switch', z64: 'n64', n64: 'n64', v64: 'n64', sfc: 'snes', smc: 'snes', gba: 'gba', nds: 'nds', rvz: 'gc', wbfs: 'gc', gcm: 'gc', iso: '?', chd: '?' };
const NAME_HINT = [[/ps ?2|playstation ?2|pcsx2/i, 'ps2'], [/ps ?3|playstation ?3|rpcs3/i, 'ps3'], [/psp|portable/i, 'psp'], [/ps ?1|psx|playstation ?1|duckstation|playstation(?! ?[2-5])/i, 'ps1'], [/psp/i, 'psp'], [/ps ?3|rpcs3/i, 'ps3'], [/gamecube|wii|dolphin|\bgc\b/i, 'gc'], [/switch|nsp/i, 'switch'], [/n64|nintendo ?64/i, 'n64'], [/snes|super nintendo/i, 'snes'], [/gba|game ?boy/i, 'gba'], [/nds|\bds\b/i, 'nds']];
const SKIP_DIR = /^(windows|program files|programdata|\$recycle\.bin|system volume information|node_modules|appdata|\.git|steamapps|epic games|onedrive)$/i;
// Folders that hold emulator files, caches or shaders rather than games
const NOT_GAMES = /[\\/](emulators|software|tools)[\\/]|cache|shader|[\\/]temp|firmware|[\\/]dlc|[\\/]updates?[\\/]?|[\\/]saves?[\\/]?|[\\/]bios|texture|[\\/]logs?[\\/]?$/i;
ipcMain.handle('emu:discover', () => {
  const home = app.getPath('home');
  const roots = ['C:\\Retro Project', path.join(home, 'Games'), path.join(home, 'Documents'), path.join(home, 'Downloads'), app.getPath('desktop'), 'D:\\', 'E:\\', 'F:\\', 'C:\\Games', 'C:\\Emulators']
    .filter((r, i, a) => a.indexOf(r) === i && fs.existsSync(r));
  const folders = new Map(), emus = [];
  let visited = 0;
  const walkD = (dir, depth) => {
    if (depth < 0 || visited > 20000) return;
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    visited++;
    for (const d of ents) {
      const f = path.join(dir, d.name);
      if (d.isDirectory()) { if (!SKIP_DIR.test(d.name)) walkD(f, depth - 1); continue; }
      const e = EMU_EXES.find(([re]) => re.test(d.name));
      if (e) emus.push({ platform: e[1], exe: f });
      const ext = path.extname(d.name).slice(1).toLowerCase();
      if (ROM_EXT[ext] && !NOT_GAMES.test(dir + path.sep)) {
        let p = ROM_EXT[ext];
        const hint = (NAME_HINT.find(([re]) => re.test(dir)) || [])[1];
        if (p === '?' || ext === 'cso' || ext === 'pbp') p = hint || (ext === 'cso' ? null : '?');
        if (!p) continue;
        const k = dir + '|' + p;
        folders.set(k, { dir, platform: p, count: (folders.get(k)?.count || 0) + 1 });
      }
    }
  };
  for (const r of roots) walkD(r, 4);
  for (const pf of ['C:\\Program Files', 'C:\\Program Files (x86)']) {
    let ents = []; try { ents = fs.readdirSync(pf, { withFileTypes: true }); } catch {}
    for (const d of ents) if (d.isDirectory() && /pcsx2|duckstation|ppsspp|dolphin|rpcs3|ryujinx|retroarch|project64|snes9x|mgba|melonds/i.test(d.name)) walkD(path.join(pf, d.name), 1);
  }
  const res = { folders: [...folders.values()].filter((f) => f.count >= 1).sort((a, b) => b.count - a.count).slice(0, 30), emus: emus.slice(0, 30), visited };
  log('emu discover', JSON.stringify(res).slice(0, 1500));
  return res;
});

// ---------- Window: full screen, start with Windows ----------
ipcMain.handle('win:isfull', () => !!mainWin?.isFullScreen());
ipcMain.handle('win:fullscreen', (_e, on) => { if (mainWin) mainWin.setFullScreen(on === undefined ? !mainWin.isFullScreen() : !!on); return mainWin?.isFullScreen(); });
ipcMain.handle('app:autostart', (_e, on) => {
  const vbs = path.join(SRC_DIR, 'launch.vbs');
  const opts = fs.existsSync(INSTALLED_EXE) ? { openAtLogin: !!on, path: INSTALLED_EXE, args: [] } : fs.existsSync(vbs)
    ? { openAtLogin: !!on, path: path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'wscript.exe'), args: [`"${vbs}"`] }
    : { openAtLogin: !!on };
  try { app.setLoginItemSettings(opts); } catch (e) { log('autostart failed', e.message); }
  const st = app.getLoginItemSettings(opts);
  // Windows can switch it off by itself (Settings → Apps → Startup): say so instead of showing it as on
  const blocked = !!on && st.openAtLogin && st.executableWillLaunchAtLogin === false;
  log(`autostart ${on ? 'on' : 'off'}: registered ${st.openAtLogin}${blocked ? ', but Windows has it switched off in Startup apps' : ''}`);
  return blocked ? 'blocked' : st.openAtLogin;
});
ipcMain.handle('app:startupSettings', () => shell.openExternal('ms-settings:startupapps'));

// ---------- Pictures for websites (watch page tiles): the page's own share image or icon ----------
ipcMain.handle('web:meta', async (_e, url) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' } });
    const html = (await r.text()).slice(0, 400000);
    const pick = (re) => { const m = re.exec(html); return m ? new URL(m[1].replace(/&amp;/g, '&'), r.url).href : null; };
    const image = pick(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]+content=["']([^"']+)/i)
      || pick(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)/i);
    const icon = pick(/<link[^>]+rel=["'][^"']*(?:apple-touch-icon|icon)[^"']*["'][^>]+href=["']([^"']+)/i) || new URL('/favicon.ico', r.url).href;
    const title = (/<title[^>]*>([^<]{1,120})/i.exec(html) || [])[1]?.trim() || null;
    return { image, icon, title };
  } catch (e) { return null; }
});

// ---------- Now playing via Windows media controls (album art, position, seeking) ----------
// The helper is a PowerShell of its own (about 65 MB), so it's there only while the program it listens to is open: sbwatch says if it is
let mediaProc = null, mediaJobs = new Map(), mediaBuf = '', mediaSeq = 0; const upWait = []; // (answers come in the order they were asked, a late one too)
const progUp = (names) => new Promise((res) => { // true when it can't be told: then everything goes on as if it were open
  if (sbw?.stdin?.writable) { const w = { res, t: setTimeout(() => res(true), 1500) }; upWait.push(w); try { sbw.stdin.write('up ' + names + '\n'); } catch {} return; }
  execFile('tasklist', ['/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 5000, maxBuffer: 4e6 }, (err, out) => res(err || !out ? true : names.split(',').some((n) => String(out).toLowerCase().includes('"' + n + '.exe"'))));
});
const mediaSees = (cmd) => (cmd === 'spot' ? 'spotify' : musicCfg.match === 'Spotify' && /^get/.test(cmd) ? 'spotify,brave' : ''); // (Spotify's web player can play in Brave)
async function mediaRest() { // nothing to listen to and the program is closed: the helper goes, and comes back when it opens
  const p = mediaProc, web = musicCfg.kind === 'web'; if (!p || (!web && musicCfg.match !== 'Spotify') || mediaJobs.size || mediaRest.busy) return; mediaRest.busy = true;
  const up = await progUp(web ? 'spotify' : 'spotify,brave'); mediaRest.busy = false; if (up || mediaProc !== p || mediaJobs.size) return;
  mediaProc = null; mediaBuf = ''; try { p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 3000); log('media helper: put away, nothing to listen to');
}
function mediaHelper() {
  if (mediaProc || process.platform !== 'win32') return mediaProc;
  const script = path.join(__dirname, 'ps', 'media.ps1');
  if (!fs.existsSync(script)) return null;
  const me = mediaProc = spawn('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true }); me.stdin.on('error', () => {});
  if (musicCfg.match !== 'Spotify') mediaProc.stdin.write(`0 use ${musicCfg.match}\n`);
  mediaProc.stdout.setEncoding('utf8');
  mediaProc.stdout.on('data', (d) => {
    if (mediaProc !== me) return; mediaBuf += d;
    let i;
    while ((i = mediaBuf.indexOf('\n')) >= 0) {
      const line = mediaBuf.slice(0, i).trim(); mediaBuf = mediaBuf.slice(i + 1);
      let o; try { o = JSON.parse(line); } catch { continue; }
      const job = mediaJobs.get(String(o.id));
      if (job) { mediaJobs.delete(String(o.id)); clearTimeout(job.t); job.resolve(o); }
      if (o.error && !mediaHelper.warned) { mediaHelper.warned = true; log('media helper error:', o.error); }
    }
  });
  mediaProc.stderr.on('data', (d) => log('media helper:', String(d).slice(0, 300)));
  mediaProc.on('exit', () => { if (mediaProc !== me) return; mediaProc = null; for (const j of mediaJobs.values()) j.resolve({ ok: false }); mediaJobs.clear(); });
  return mediaProc;
}
// What you listen with is your choice: Spotify, another program on the PC (Apple Music, Cider, TIDAL…) or a site that plays inside
// the app (SoundCloud, YouTube Music…). The bar, the pad and the phone all ask here, whichever it is.
let musicCfg = { kind: 'app', match: 'Spotify', proc: 'spotify' }, musicWcId = 0;
const siteWcs = new Set(), isMusic = (id) => id === musicWcId || siteWcs.has(id); ipcMain.on('songs:site', (_e, id) => { const c = webContents.fromId(Number(id) || 0); if (c && !siteWcs.has(c.id)) { siteWcs.add(c.id); const n = c.id; c.once('destroyed', () => siteWcs.delete(n)); } }); // (a music site you're signing in to: its sign-in windows open)
const musicWc = () => { const c = musicWcId ? webContents.fromId(musicWcId) : null; return c && !c.isDestroyed() ? c : null; };
const musicJs = (code, wait = 4000) => { const c = musicWc(); return c ? Promise.race([c.executeJavaScript(`window.__sbMus ? window.__sbMus.${code} : null`, true).catch(() => null), new Promise((z) => setTimeout(() => z(null), wait))]) : Promise.resolve(null); };
const musicClean = (x) => String(x || '').replace(/[^\w .|!-]/g, '').slice(0, 120);
ipcMain.handle('music:set', (_e, c = {}, wcId) => {
  if (solo && !solo.isDestroyed() && _e.sender !== solo.webContents && c.native) return true; // (the songs' own window says it for itself)
  musicCfg = { kind: c.kind === 'web' ? 'web' : 'app', native: !!c.native, match: musicClean(c.match) || 'Spotify', proc: musicClean(c.proc) };
  musicWcId = Number(wcId) || 0; if (mediaProc) try { mediaProc.stdin.write(`0 use ${musicCfg.match}\n`); } catch {}
  return true;
});
// the listening programs on this PC (whatever is in the Start menu)
const MUSIC_PROG = /(spotify|apple music|^itunes|cider|tidal|deezer|amazon music|anghami|sound ?cloud|youtube music|yt music|qobuz|musicbee|foobar2000|aimp|winamp|media ?monkey|vlc|^media player|windows media player|groove|plexamp|nuclear|audirvana|roon|clementine|strawberry|dopamine|harmonoid|feishin|tunein|podcast)/i;
let musicProgs = { at: 0, list: [] };
ipcMain.handle('music:apps', () => new Promise((resolve) => {
  if (process.platform !== 'win32' || Date.now() - musicProgs.at < 60000) return resolve(musicProgs.list);
  const ps = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | % { $_.Name + \"`t\" + $_.AppID }";
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 20000, maxBuffer: 4e6 }, (_err, out) => {
    const list = String(out || '').split(/\r?\n/).map((l) => l.split('\t')).filter(([n, id]) => n && id && MUSIC_PROG.test(n) && !/uninstall|website|release notes|skinned|reset|https?:/i.test(n + ' ' + id)).map(([name, id]) => ({ name: name.trim(), id: id.trim() }));
    musicProgs = { at: list.length ? Date.now() : 0, list }; resolve(list);
  });
}));
async function mediaAsk(cmd, wait = 8000) {
  if (musicCfg.kind === 'web') {
    if (/^get/.test(cmd)) return (await musicJs('get()')) || { ok: true, none: true };
    if (/^seek /.test(cmd)) return { ok: !!(await musicJs(`seek(${Number(cmd.slice(5)) || 0})`)) };
    if (musicCfg.native) return { ok: await mediaKeyPress('play') };
    return { ok: !!(await musicJs("key('play')")) };
  }
  return mediaAskPc(cmd, wait);
}
// what Spotify's program is playing passes by here, whoever asked: its ads are silenced (spquiet.js)
const spQuiet = require('./spquiet')({ log, file: path.join(app.getPath('userData'), 'spotify-hushed.txt'), ask: () => mediaAskPc('spot', 5000), hush: (n) => audioCmd('hush spotify ' + n) });
async function mediaAskPc(cmd, wait = 8000, sure) { // sure: the program is being opened right now, so it isn't asked first
  const none = !mediaProc && !sure && process.platform === 'win32' && mediaSees(cmd) && !(await progUp(mediaSees(cmd)));
  return new Promise((done) => {
    const resolve = (r) => { if (cmd === 'spot') spQuiet.hear(r); else if (/^get/.test(cmd) && musicCfg.match === 'Spotify' && r?.playing && !spLooked && !spQuiet.on) { spLooked = true; setTimeout(() => { spLooked = false; mediaAskPc('spot', 5000); }, 50); } done(r); if (r?.none && mediaProc && mediaSees(cmd)) setTimeout(mediaRest, 200); };
    if (none) return resolve({ ok: true, none: true });
    const p = mediaHelper();
    if (!p) return resolve({ ok: false });
    const id = String(++mediaSeq);
    mediaJobs.set(id, { resolve, t: setTimeout(() => { mediaJobs.delete(id); resolve({ ok: false, timeout: true }); }, wait) });
    p.stdin.write(`${id} ${cmd}\n`);
  });
}
ipcMain.handle('media:spotify', () => mediaAskPc('spot')); // the Spotify program, also while the app plays with something else
ipcMain.handle('media:now', (_e, withThumb) => mediaAsk(withThumb ? 'get thumb' : 'get', withThumb ? 15000 : 8000));
// A song played by the Spotify program itself (so it's really listened to there, and counts in your account), driven by this app's queue.
// Its window stays out of the way: minimised, unless you had it open yourself
const spSame = (a, b) => { const f = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').replace(/\(.*?\)|\[.*?\]|\s-\s.*$/g, '').replace(/[^\p{L}\p{N}]+/gu, ''); a = f(a); b = f(b); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); };
let spTurn = 0, spLooked = false;
ipcMain.handle('sp:real', async (_e, what, x = {}) => {
  const get = () => mediaAskPc('get', 5000, true);
  if (what === 'get') return get();
  if (what === 'seek') return mediaAskPc(`seek ${Number(x) || 0}`, 5000);
  if (what === 'set') { const r = await get(); if (r?.ok && !r.none && !!r.playing !== !!x) await mediaAskPc('key playpause', 5000); return true; }
  if (what !== 'play' || !/^spotify:track:\w{22}$/.test(x.uri || '')) return { ok: false };
  const me = ++spTurn, was = await dockAsk('state'), cold = !was?.ok, t0 = Date.now(); let nudged = 0;
  try { await shell.openExternal(x.uri, { activate: false }); } catch (e) { log('spotify itself:', e.message); return { ok: false, none: true }; }
  if (!was?.shown) (async () => { for (const ms of cold ? [900, 900, 1200, 1500, 2000, 2500, 3000] : [250, 400, 700, 1200]) { await new Promise((r) => setTimeout(r, ms)); if (me !== spTurn) return; await dockAsk('tuck'); } })();
  for (;;) {
    await new Promise((r) => setTimeout(r, 450)); if (me !== spTurn) return { ok: false, old: true }; const r = await get(), here = r?.ok && !r.none && spSame(r.title, x.t), age = Date.now() - t0;
    if (here && r.playing) { log('spotify itself: playing', x.t); return { ok: true, ...r }; }
    if (age > (cold ? 9000 : 2500) && nudged < 2 && r?.ok && !r.none) { nudged++; if (here || nudged > 1) { if (!r.playing) await mediaAskPc('play', 5000); } else await shell.openExternal(x.uri + ':play', { activate: false }).catch(() => {}); }
    if (age > (cold ? 26000 : 11000)) { log('spotify itself: did not start', x.t, JSON.stringify({ none: r?.none, title: r?.title, playing: r?.playing }).slice(0, 160)); return { ok: false, title: r?.title || '' }; }
  }
});
ipcMain.handle('sc:in', async () => { try { return (await session.fromPartition('persist:preview').cookies.get({ url: 'https://soundcloud.com', name: 'oauth_token' })).some((c) => c.value); } catch { return false; } }); // signed in to SoundCloud in the app? (only yes or no)
// Song cover when Windows doesn't hand it over: look the song up in the public iTunes catalogue
const artCache = new Map();
ipcMain.handle('media:art', async (_e, title, artist) => {
  const key = `${title}|${artist}`;
  if (artCache.has(key)) return artCache.get(key);
  let url = '';
  try {
    const q = encodeURIComponent(`${artist || ''} ${title || ''}`.replace(/\(.*?\)|\[.*?\]|feat\..*$/gi, '').trim());
    const j = await (await net.fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=3`)).json();
    const hit = (j.results || [])[0];
    if (hit?.artworkUrl100) url = hit.artworkUrl100.replace('100x100bb', '600x600bb');
  } catch (e) { log('art lookup failed', e.message); }
  artCache.set(key, url);
  return url;
});
ipcMain.handle('media:seek', (_e, sec) => mediaAsk(`seek ${Number(sec) || 0}`));
app.on('will-quit', () => { try { spQuiet.off(); } catch {} try { mediaProc?.kill(); } catch {} });

// ---------- Spotify inside Preview: the real Spotify window docked over the Spotify page ----------
let dockProc = null, dockQueue = [], dockBuf = '', dockRect = null, dockShown = false;
function dockHelper() {
  if (dockProc || process.platform !== 'win32') return dockProc;
  const script = path.join(__dirname, 'ps', 'dock.ps1');
  if (!fs.existsSync(script)) return null;
  dockProc = spawn('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true });
  dockProc.stdout.setEncoding('utf8');
  dockProc.stdout.on('data', (d) => {
    dockBuf += d;
    let i;
    while ((i = dockBuf.indexOf('\n')) >= 0) {
      const line = dockBuf.slice(0, i).trim(); dockBuf = dockBuf.slice(i + 1);
      const job = dockQueue.shift();
      if (job) { clearTimeout(job.t); try { job.resolve(JSON.parse(line)); } catch { job.resolve({ ok: false }); } }
    }
  });
  dockProc.stderr.on('data', (d) => log('dock helper:', String(d).slice(0, 300)));
  dockProc.on('exit', () => { dockProc = null; dockQueue.splice(0).forEach((j) => j.resolve({ ok: false })); });
  return dockProc;
}
function dockAsk(cmd) {
  return new Promise((resolve) => {
    const p = dockHelper();
    if (!p) return resolve({ ok: false });
    const job = { resolve, t: setTimeout(() => { const k = dockQueue.indexOf(job); if (k >= 0) dockQueue.splice(k, 1); resolve({ ok: false, timeout: true }); }, 15000) };
    dockQueue.push(job);
    p.stdin.write(cmd + '\n');
  });
}
function dockPlace() {
  if (!mainWin || !dockRect || !dockShown) return Promise.resolve({ ok: false });
  if (hiddenNow()) return dockAsk('hide');
  const cb = mainWin.getContentBounds();
  const z = mainWin.webContents.getZoomFactor() || 1;
  const dip = { x: Math.round(cb.x + dockRect.x * z), y: Math.round(cb.y + dockRect.y * z), width: Math.round(dockRect.width * z), height: Math.round(dockRect.height * z) };
  const r = screen.dipToScreenRect(mainWin, dip);
  const hwnd = mainWin.getNativeWindowHandle().readBigUInt64LE(0);
  return dockAsk(`show ${hwnd} ${r.x} ${r.y} ${r.width} ${r.height}`);
}
ipcMain.handle('spdock:show', async (_e, rect) => {
  dockRect = rect; dockShown = true;
  let f = await dockAsk('find');
  if (!f.ok) {
    const l = await dockAsk('launch');
    log('spotify launch', JSON.stringify(l), 'find', JSON.stringify(f));
    if (l.how === 'none') return { ok: false, none: true, notInstalled: true };
    for (let i = 0; i < 90 && dockShown && !(f = await dockAsk('find')).ok; i++) await new Promise((r) => setTimeout(r, 500));
    if (!f.ok) { log('spotify dock: window not found', JSON.stringify(f)); return { ok: false, none: true }; }
    await new Promise((r) => setTimeout(r, 1500)); // let Spotify finish drawing its window
  }
  if (!dockShown) return { ok: true };
  const r = await dockPlace();
  log('spotify dock', JSON.stringify(r));
  return r;
});
ipcMain.handle('spdock:move', (_e, rect) => { dockRect = rect; return dockPlace(); });
ipcMain.handle('spdock:hide', () => { dockShown = false; return dockProc ? dockAsk('hide') : { ok: true }; });
let dockMoveT = 0;
const dockFollow = () => { if (dockShown) { clearTimeout(dockMoveT); dockMoveT = setTimeout(dockPlace, 30); } };
function hookDock(w) {
  for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore']) w.on(ev, dockFollow);
  for (const ev of ['minimize', 'hide']) w.on(ev, () => { if (dockShown) dockAsk('hide'); });
  w.on('close', () => { if (dockProc) { try { dockProc.stdin.write('release\n'); } catch {} } });
}
app.on('will-quit', () => { try { dockProc?.stdin.end(); } catch {} });

// your passwords for the sites inside the app (logins.js)
const logins = require('./logins')({ app, ipcMain, dialog, log, win: () => mainWin, session: () => session.fromPartition('persist:preview'), test: TEST_COPY });

// the browser page: your real browser inside the app (browse.js)
const realBrowser = require('./browse')({ app, ipcMain, screen, log, win: () => mainWin, away: () => hiddenNow() });

// ---------- Spotify: what's playing (read from the Spotify window title) ----------
ipcMain.handle('spotify:now', async () => { // asks the media helper that's already running: no new PowerShell every few seconds
  if (process.platform !== 'win32' && musicCfg.kind !== 'web') return { running: false };
  const r = await mediaAsk('get', 6000);
  if (!r || !r.ok || r.none) return { running: false };
  return { running: true, playing: !!r.playing, artist: r.artist || '', track: r.title || '' };
});
// ---------- Updates: new versions come from GitHub by themselves (no need to download the app again) ----------
const UPDATE_REPO = 'xkai7k/silver-bullet';
const codeSum = (d) => { try { return require('crypto').createHash('md5').update(fs.readFileSync(path.join(d, 'main.js'))).digest('hex'); } catch { return ''; } };
const updFile = () => path.join(app.getPath('userData'), 'update.json');
let updBusy = false;
async function checkUpdate(manual, quick) { // quick: the app is waiting to open, so a slow answer isn't waited for
  if (TEST_COPY || updBusy || process.platform !== 'win32') return { ok: false };
  // opened from the downloaded folder: the copy it installed is the one that's kept up to date (and opened from then on)
  const fresh = app.isPackaged && !process.env.SB_INSTALLED; if (fresh && !installDone) return { ok: false, reason: 'installing' };
  const src = (fresh ? path.join(INSTALL_DIR, 'src') : SRC_DIR).replace(/[\\/]+$/, '');
  // only a copy the app manages itself; never a folder someone is editing (has .git) 
  if (fs.existsSync(path.join(src, '.git')) || !/[\\/](SilverBullet[\\/]src|SilverBullet-src)$/i.test(src)) return { ok: false, reason: 'dev' };
  updBusy = true;
  try {
    const sha = (await (await net.fetch(`https://api.github.com/repos/${UPDATE_REPO}/commits/main`, { headers: { Accept: 'application/vnd.github.sha', 'User-Agent': 'SilverBullet' }, cache: 'no-store', signal: AbortSignal.timeout(quick || 20000) })).text()).trim();
    if (!/^[0-9a-f]{40}$/.test(sha)) return { ok: false, reason: 'no answer' };
    let cur = {}; try { cur = JSON.parse(fs.readFileSync(updFile(), 'utf8')); } catch {}
    // first start: a downloaded copy (the ready zip especially) can be older than GitHub, so take the newest once
    if (cur.sha === sha && (!cur.main || cur.main === codeSum(src))) return { ok: true, latest: true }; // (main: an old download copied over it is noticed)
    quick && splash();
    const tmp = path.join(app.getPath('temp'), 'sb-update'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const zip = path.join(tmp, 'u.zip');
    const buf = Buffer.from(await (await net.fetch(`https://codeload.github.com/${UPDATE_REPO}/zip/${sha}`, { signal: AbortSignal.timeout(!quick ? 600000 : quick < 5000 ? 25000 : 120000) })).arrayBuffer());
    if (buf.length < 10000) throw new Error('download too small');
    fs.writeFileSync(zip, buf);
    const r = await run('tar', ['-xf', zip, '-C', tmp]);
    if (r.code !== 0) throw new Error('unzip ' + r.err);
    const top = fs.readdirSync(tmp).map((d) => path.join(tmp, d)).find((d) => fs.statSync(d).isDirectory());
    if (!top || !fs.existsSync(path.join(top, 'main.js'))) throw new Error('not the app');
    fs.cpSync(top, src, { recursive: true, force: true, filter: (f) => !/[\\/]\.git(hub)?([\\/]|$)/.test(f) });
    for (const d of ['.', 'ps', 'assets', 'fonts', 'docs', 'qr']) { try { const now = new Set(fs.readdirSync(path.join(top, d))); for (const f of fs.readdirSync(path.join(src, d))) if (!now.has(f) && /\.(js|css|html|svg|ps1|cs)$/i.test(f)) fs.rmSync(path.join(src, d, f), { force: true }); } catch {} } // what the new version doesn't have any more goes
    fs.writeFileSync(updFile(), JSON.stringify({ sha, main: codeSum(src), at: Date.now() }));
    log('updated to', sha.slice(0, 7)); updReady = Date.now();
    return { ok: true, updated: true };
  } catch (e) { log('update failed', e.message); return { ok: false, reason: e.message }; } finally { updBusy = false; }
}
for (const t of [4, 60, 600]) setTimeout(() => checkUpdate(), t * 1000); // (asked again: the network may not be up yet when Windows starts)
setInterval(() => checkUpdate(), 60 * 60 * 1000);
// The update goes in by itself, nothing to press: right after the app opens, before you've started anything, or later when you
// aren't using it (nothing playing, no game, no download, no phone on it, and nobody at the keyboard). The app comes back as it
// was: same page, and still minimised if it was. Whatever happens, it's there the next time the app opens.
let updReady = 0, installDone = false, applying = false;
// Before the window opens: whoever downloads the app, however old the file is, sees the newest version from the first second.
// The same at every start. Nothing to wait for without internet, or when it's already the newest (a third of a second)
let splashWin = null;
function splash() {
  if (splashWin || process.argv.includes('--sb-min')) return;
  splashWin = new BrowserWindow({ width: 420, height: 190, frame: false, resizable: false, center: true, backgroundColor: '#12151c', title: 'Silver Bullet', icon: path.join(__dirname, 'assets', 'icon.png'), webPreferences: { sandbox: true } });
  const ar = /^ar/i.test(app.getLocale()); splashWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body dir="${ar ? 'rtl' : 'ltr'}" style="margin:0;height:100vh;display:grid;place-content:center;gap:12px;text-align:center;background:#12151c;color:#eef1f6;font:16px 'Segoe UI',Tahoma,sans-serif;-webkit-app-region:drag"><b style="font-size:23px">Silver Bullet</b><span>${ar ? 'أجيب لك آخر نسخة، ثواني ويفتح' : 'Getting the newest version, a few seconds'}</span><i style="height:4px;border-radius:4px;overflow:hidden;background:#ffffff1f"><u style="display:block;height:100%;width:40%;border-radius:4px;background:#7aa2ff;animation:m 1.1s ease-in-out infinite alternate"></u></i><style>@keyframes m{to{transform:translateX(${ar ? '-' : ''}150%)}}</style></body>`)).catch(() => {});
}
async function newestFirst() { // true: another start is on its way, this one stops here
  if (TEST_COPY || process.platform !== 'win32' || process.argv.includes('--sb-updated')) return false;
  const fresh = app.isPackaged && !process.env.SB_INSTALLED;
  try {
    if (fresh) { splash(); await installApp(); installDone = true; }
    const r = await checkUpdate(false, fresh ? 15000 : 2500); updReady = 0;
    if ((fresh || r.updated) && fs.existsSync(INSTALLED_EXE)) { log('opening the newest', r.updated ? '(just downloaded)' : r.reason || ''); byeSaid = true; app.relaunch({ execPath: INSTALLED_EXE, args: ['--sb-updated', ...(process.argv.includes('--sb-min') ? ['--sb-min'] : [])] }); app.exit(0); return true; }
    if (r.updated) updReady = Date.now();
  } catch (e) { log('newest first', e.message); }
  return false;
}
const STARTED_AT = Date.now();
// a new Electron (engine.js): only for the installed app on Windows. It downloads quietly, never while you play, and goes in at the same quiet moment as any update
const engine = require('./engine')({ net, log, installDir: INSTALL_DIR, exe: 'Silver Bullet.exe', userData: app.getPath('userData'), hold: () => gamesRunning > 0 || restState.game, on: () => process.platform === 'win32' && process.arch === 'x64' && !TEST_COPY && !!process.env.SB_INSTALLED, unzip: async (z, to) => { const r = await run('tar', ['-xf', z, '-C', to]); if (r.code !== 0) throw new Error('unzip ' + r.err); } });
const engineLook = async () => { if (gamesRunning || restState.game || !engine.need()) return; if (await engine.fetch()) updReady ||= Date.now(); };
setTimeout(() => { if (engine.ready()) updReady ||= Date.now(); }, 3000); setTimeout(engineLook, 3 * 60000); setInterval(engineLook, 30 * 60000);
// a folder someone works on (no updates from GitHub there): new files in it count as an update once they've stopped changing
const srcStamp = () => { let out = ''; for (const d of [SRC_DIR, path.join(SRC_DIR, 'ps')]) { try { for (const f of fs.readdirSync(d).sort()) if (/\.(js|css|html|ps1|cs)$/i.test(f)) { const st = fs.statSync(path.join(d, f)); out += f + st.size + ':' + Math.round(st.mtimeMs / 1000) + ' '; } } catch {} } return out; };
let srcFirst = '', srcLast = '', srcAt = 0, srcLook = 0, srcDirty = Date.now(), srcWatched = true; // (Windows says when something in the folder changed: it's read only then)
const relaunchArgs = (...more) => { const args = more.filter(Boolean); return fs.existsSync(INSTALLED_EXE) && !TEST_COPY ? { execPath: INSTALLED_EXE, args } : { args: process.argv.slice(1).filter((a) => !/^--sb-/.test(a)).concat(args) }; };
async function applyWhenFree() {
  if (applying || byeSaid || !mainWin || mainWin.isDestroyed()) return;
  if (gamesRunning || restState.game) return;
  if ((process.env.SB_INSTALLED || TEST_COPY) && Date.now() - srcLook > (TEST_COPY ? 4000 : 30000) && (!srcFirst || !srcWatched || srcDirty)) {
    srcLook = Date.now();
    const now = srcStamp(); if (now !== srcLast) { srcLast = now; srcAt = Date.now(); } else if (Date.now() - Math.max(srcAt, srcDirty) > 4 * 60000) srcDirty = 0; srcFirst ||= now;
    if (!updReady && now !== srcFirst && Date.now() - srcAt > (TEST_COPY ? 5000 : 3 * 60000)) { updReady = Date.now(); log('new files in the project folder'); }
  }
  if (!updReady || emuInstalling || capWin) return;
  const min = hiddenNow(), gone = min && !mainWin.isMinimized(), idle = require('electron').powerMonitor.getSystemIdleTime();
  const opening = Date.now() - STARTED_AT < 90000;
  if (!opening && !(min ? idle >= 20 : idle >= (mainWin.isFocused() ? 240 : 120))) return;
  if (Date.now() - (remoteApi?.lastUse?.() || 0) < 120000) return; // the phone page is open
  if (friends?.busy()) return; // friends are playing from their phones
  applying = true;
  try {
    const busy = await Promise.race([mainWin.webContents.executeJavaScript(`window.sbBusy ? window.sbBusy(${opening}) : 'not ready'`).catch((e) => 'error ' + e.message), nap(4000).then(() => 'no answer')]);
    if (busy || gamesRunning || restState.game) return; // (a game may have started while it was asked)
    log('update goes in now', opening ? '(just opened)' : `(nobody here for ${idle} s${min ? ', minimised' : ''})`);
    mainWin.webContents.send('update:apply'); await nap(1300); await Promise.race([saveQ, nap(1500)]);
    const more = ['--sb-updated', min && '--sb-min', gone && '--sb-tray'].filter(Boolean); byeSaid = true; if (!(await engine.start(more))) app.relaunch(relaunchArgs(...more)); app.exit(0);
  } finally { applying = false; }
}
setInterval(() => applyWhenFree().catch((e) => log('update apply failed', e.message)), 5000);
ipcMain.handle('update:was', () => process.argv.includes('--sb-updated'));
ipcMain.handle('update:check', () => checkUpdate(true));
ipcMain.handle('update:restart', () => { byeSaid = true; app.relaunch(fs.existsSync(INSTALLED_EXE) ? { execPath: INSTALLED_EXE, args: [] } : undefined); app.exit(0); });
ipcMain.handle('steam:remoteInstall', (_e, id, name) => steamRemoteInstall(id, name));
ipcMain.handle('game:running', () => gamesRunning > 0 || restState.game);

// ---------- The PC from the phone: lock, sleep, shut down (after a minute, can be cancelled), close a stuck game ----------
let shutAt = 0;
function frontGame() {
  const exe = [...runningGames.values()].pop();
  const name = exe ? path.basename(exe) : (restState.game ? restState.fg : '');
  return name && !SELF.test(name) && !NOT_GAME.test(name) ? name : '';
}
function pcInfo() { return { game: frontGame().replace(/\.exe$/i, ''), shut: shutAt > Date.now() }; }
async function pcAction(act) {
  const run = (f, a) => new Promise((r) => execFile(f, a, { windowsHide: true, timeout: 15000 }, (err) => r(!err)));
  log('phone pc:', act);
  if (act === 'lock') return { ok: await run('rundll32.exe', ['user32.dll,LockWorkStation']), msg: '🔒 قفلت الشاشة' };
  if (act === 'monoff' || act === 'monon') { const p = await inputHelper(); if (!p) return { ok: false, msg: 'ما قدرت' }; try { p.stdin.write(act + '\n'); } catch { return { ok: false }; } return { ok: true, msg: act === 'monoff' ? '🌑 طفيت الشاشة' : '💡 شغّلت الشاشة' }; }
  if (act === 'sleep') { setTimeout(() => run('powershell', ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState([System.Windows.Forms.PowerState]::Suspend, $false, $false)']), 3000); return { ok: true, msg: '😴 بيدخل سكون' }; }
  if (act === 'shutdown') { const ok = await run('shutdown', ['/s', '/t', '30', '/c', 'Silver Bullet: shutting down from your phone']); if (ok) shutAt = Date.now() + 30000; return { ok, msg: ok ? '⏻ بينطفي بعد ٣٠ ثانية' : 'ما قدرت أطفيه' }; }
  if (act === 'cancel') { const ok = await run('shutdown', ['/a']); shutAt = 0; return { ok: true, msg: ok ? '↩ ألغيت الإطفاء' : 'ما كان فيه إطفاء' }; }
  if (act === 'closeall') {
    // every window that shows on the taskbar gets a normal "close" (like pressing ✕), so apps can still ask to save;
    // Silver Bullet itself, the Claude app (it's what links the PC to Claude), Explorer's desktop/taskbar and overlays without a taskbar button are left alone
    const me = path.basename(process.execPath, '.exe').replace(/'/g, '');
    const ps = `Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class SBWins {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public static List<uint> Close(string[] skip, bool post) {
    var done = new List<uint>(); var skipSet = new HashSet<string>(skip, StringComparer.OrdinalIgnoreCase);
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero || GetWindowTextLength(h) == 0) return true;
      int ex = GetWindowLong(h, -20); if ((ex & 0x80) != 0 && (ex & 0x40000) == 0) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid); string n = "";
      try { n = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName; } catch {}
      if (skipSet.Contains(n)) return true;
      if (post) PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); if (!done.Contains(pid)) done.Add(pid); return true; }, IntPtr.Zero);
    return done;
  }
}
'@
$skip = @('${me}','electron','explorer','claude','ShellExperienceHost','StartMenuExperienceHost','SearchHost','TextInputHost','LockApp','sbwake','sbinput','sbwatch','Taskmgr')
$d = [SBWins]::Close($skip, $true)
Start-Sleep -Seconds 5
# apps that only hid themselves (Steam, Discord, Spotify... sit by the clock) are ended for good;
# one still showing a window (an "unsaved changes?" question) is left for you to answer
$still = [SBWins]::Close($skip, $false)
# end the whole app, not just its window part (Steam's window belongs to steamwebhelper, a child of steam.exe)
$stop = @('${me}','electron','claude','explorer','svchost','services','wininit','winlogon','userinit','sihost','sbwake','RuntimeBroker','ApplicationFrameHost','dllhost','taskhostw','cmd','powershell','conhost')
$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name
$roots = @()
foreach ($p in $d) {
  if ($still -contains $p) { continue }
  $cur = $all | Where-Object { $_.ProcessId -eq $p }
  if (-not $cur -or $cur.Name -eq 'ApplicationFrameHost.exe') { continue }
  for ($n = 0; $n -lt 12; $n++) { $par = $all | Where-Object { $_.ProcessId -eq $cur.ParentProcessId }; if (-not $par -or $stop -contains ($par.Name -replace '\\.exe$','')) { break }; $cur = $par }
  if ($roots -notcontains $cur.ProcessId) { $roots += $cur.ProcessId }
}
foreach ($r in $roots) { Start-Process taskkill -ArgumentList '/PID', $r, '/T', '/F' -WindowStyle Hidden -Wait }
Write-Output ($d.Count)`;
    const out = await new Promise((r) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 45000 }, (e, o) => r(e ? '' : String(o || '').trim())));
    const n = parseInt(out, 10);
    if (isNaN(n)) return { ok: false, msg: 'ما قدرت' };
    return { ok: true, msg: n ? '🧹 سكّرت ' + n + ' نوافذ' : 'ما فيه نوافذ مفتوحة' };
  }
  if (act === 'kill') {
    const name = frontGame(); if (!name) return { ok: false, msg: 'ما فيه لعبة شغّالة' };
    const ok = await run('taskkill', ['/IM', name, '/T', '/F']);
    return { ok, msg: ok ? '✖ سكّرت ' + name.replace(/\.exe$/i, '') : 'ما قدرت أسكّرها' };
  }
  return { ok: false };
}
// ---------- 👁 The PC screen on the phone, and the phone as mouse & keyboard ----------
// The screen is a small JPEG taken only while the phone asks for it (nothing runs otherwise).
// Input goes through a tiny helper (compiled once, like sbwatch) that starts the first time it's needed.
let inputProc = null, realMouseAt = 0;
async function inputHelper() {
  if (inputProc && inputProc.exitCode === null && !inputProc.killed) return inputProc;
  const exe = await helperExe('sbinput'); if (!exe) return null;
  inputProc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  inputProc.stdout.on('data', (d) => { if (String(d).includes('P')) realMouseAt = Date.now(); }); // someone is using the real mouse
  inputProc.on('exit', () => { inputProc = null; });
  inputProc.stdin.on('error', () => {});
  log('input helper running');
  return inputProc;
}
// 🎛️ Stream Deck: buttons you set up here (on the PC) and press on the phone / iPad
const deckFile = () => path.join(app.getPath('userData'), 'deck.json');
const B = (icon, label, color, act) => ({ id: Math.random().toString(36).slice(2, 9), icon, label, color, act });
function deckDefault() {
  return { cols: 4, pages: [
    { id: 'p1', name: 'عام', btns: [
      B('⏯', 'تشغيل / إيقاف', '#e8c26a', { t: 'media', k: 'playpause' }), B('⏮', 'السابق', '#3a4152', { t: 'media', k: 'prev' }), B('⏭', 'التالي', '#3a4152', { t: 'media', k: 'next' }), B('🔇', 'كتم الصوت', '#3a4152', { t: 'media', k: 'mute' }),
      B('🔉', 'وطّي', '#2b3a55', { t: 'media', k: 'voldown' }), B('🔊', 'علّي', '#2b3a55', { t: 'media', k: 'volup' }), B('🎙️', 'المايك', '#b3402e', { t: 'mic' }), B('📸', 'لقطة (كايروس)', '#3e7bfa', { t: 'kairos', k: 'screenshot' }),
      B('🖥️', 'سطح المكتب', '#3a4152', { t: 'key', k: 'win+d' }), B('📊', 'مدير المهام', '#3a4152', { t: 'key', k: 'ctrl+shift+esc' }), B('🔒', 'قفل الجهاز', '#5a3fa0', { t: 'pc', a: 'lock' }), B('🧹', 'سكّر النوافذ', '#7a2e3a', { t: 'pc', a: 'closeall' }),
    ] },
    { id: 'p2', name: 'ستريم', btns: [
      B('🎧', 'ديسكورد: كتم المايك', '#5865f2', { t: 'key', k: 'ctrl+shift+m' }), B('🔕', 'ديسكورد: كتم الكل', '#5865f2', { t: 'key', k: 'ctrl+shift+d' }), B('⏺', 'كايروس: سجّل', '#d9443a', { t: 'kairos', k: 'record' }), B('🎞️', 'كايروس: احفظ مقطع', '#d9443a', { t: 'kairos', k: 'save' }),
      B('⏸', 'كايروس: إيقاف مؤقت', '#7a2e3a', { t: 'kairos', k: 'pauseRecord' }), B('🌀', 'كايروس: التسجيل الدائم', '#5a3fa0', { t: 'kairos', k: 'toggleBuffer' }), B('💬', 'اكتم ديسكورد', '#3a4152', { t: 'appmute', name: 'discord' }), B('🎵', 'اكتم سبوتيفاي', '#1db954', { t: 'appmute', name: 'spotify' }),
    ] },
  ] };
}
let deckCache = null;
function deckCfg() {
  if (deckCache) return deckCache;
  try { const j = JSON.parse(fs.readFileSync(deckFile(), 'utf8')); if (Array.isArray(j?.pages) && j.pages.length) deckCache = j; } catch {}
  // you asked for Kairos instead of the Windows Game Bar: buttons saved before that switch over once
  if (deckCache && !deckCache.kairos) { const map = { 'win+shift+s': ['screenshot', 'لقطة (كايروس)'], 'win+alt+prtsc': ['screenshot', 'لقطة (كايروس)'], 'win+alt+r': ['record', 'كايروس: سجّل'], 'win+alt+g': ['save', 'كايروس: احفظ مقطع'] }; for (const p of deckCache.pages) for (const b of p.btns) { const m = b.act?.t === 'key' && map[b.act.k]; if (m) { b.act = { t: 'kairos', k: m[0] }; b.label = m[1]; } } deckCache.kairos = 1; try { fs.writeFileSync(deckFile(), JSON.stringify(deckCache)); } catch {} }
  if (!deckCache) deckCache = deckDefault();
  deckCache.v ||= Date.now();
  return deckCache;
}
function deckClean(d) {
  const str = (x, n) => String(x ?? '').slice(0, n);
  const okAct = (a) => {
    a = a || {}; const t = str(a.t, 12);
    if (t === 'media') return /^(playpause|next|prev|stop|volup|voldown|mute)$/.test(a.k) ? { t, k: a.k } : null;
    if (t === 'key') { const k = str(a.k, 60).toLowerCase().replace(/\s+/g, ''); return /^[a-z0-9]+(\+[a-z0-9]+)*$/.test(k) ? { t, k } : null; }
    if (t === 'text') return { t, s: str(a.s, 500) };
    if (t === 'launch') return a.id ? { t, id: str(a.id, 80), name: str(a.name, 80) } : null;
    if (t === 'url') return /^(https?|steam|discord|spotify|ms-[a-z-]+):/i.test(a.u || '') ? { t, u: str(a.u, 1000) } : null;
    if (t === 'open') return a.p ? { t, p: str(a.p, 500) } : null;
    if (t === 'pc') return /^(lock|sleep|monoff|closeall|kill)$/.test(a.a) ? { t, a: a.a } : null;
    if (t === 'mic') return { t };
    if (t === 'kairos') return /^(save|quick|toggleBuffer|record|pauseRecord|screenshot)$/.test(a.k) ? { t, k: a.k } : null;
    if (t === 'appmute') return a.name ? { t, name: str(a.name, 60) } : null;
    if (t === 'page') return { t, to: str(a.to, 20) };
    return null;
  };
  const pages = (Array.isArray(d?.pages) ? d.pages : []).slice(0, 12).map((p, i) => ({
    id: str(p.id || 'p' + i, 20), name: str(p.name || 'صفحة ' + (i + 1), 24),
    btns: (Array.isArray(p.btns) ? p.btns : []).slice(0, 40).map((b) => ({ id: str(b.id || Math.random().toString(36).slice(2, 9), 20), icon: str(b.icon, 16), img: /^data:image\/(png|jpeg|webp|gif);base64,/.test(b.img || '') && b.img.length < 300000 ? b.img : '', label: str(b.label, 40), color: /^#[0-9a-f]{3,8}$/i.test(b.color || '') ? b.color : '#3a4152', act: okAct(b.act) })).filter((b) => b.act),
  })).filter((p) => p.name);
  return { cols: Math.max(2, Math.min(8, Math.round(Number(d?.cols) || 4))), pages: pages.length ? pages : deckDefault().pages, v: Date.now(), kairos: 1 };
}
ipcMain.handle('deck:get', () => deckCfg());
// a picture for a button: picked here, made small (the phone only needs a little one)
ipcMain.handle('deck:img', async (_e, file) => {
  if (!file) { const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'exe'] }] }); if (r.canceled) return ''; file = r.filePaths[0]; }
  try {
    let img = /\.(exe|lnk)$/i.test(file) ? await app.getFileIcon(file, { size: 'large' }) : require('electron').nativeImage.createFromPath(file);
    if (img.isEmpty()) return '';
    const { width, height } = img.getSize(); const k = 160 / Math.max(width, height); if (k < 1) img = img.resize({ width: Math.round(width * k), height: Math.round(height * k), quality: 'best' });
    return img.toDataURL();
  } catch { return ''; }
});
ipcMain.handle('deck:set', (_e, d) => { deckCache = d === 'reset' ? { ...deckDefault(), v: Date.now() } : deckClean(d); try { fs.writeFileSync(deckFile(), JSON.stringify(deckCache)); } catch (e) { return { ok: false, msg: e.message }; } return { ok: true, deck: deckCache }; });

// 🎚️ the phone's mixer: a small helper speaks to Windows' own volume controls (only while the mixer is open on a phone)
let audioProc = null, audioBuf = '', audioWait = [], audioIdle = null;
async function audioHelper() {
  if (audioProc && audioProc.exitCode === null && !audioProc.killed) return audioProc;
  const exe = await helperExe('sbaudio'); if (!exe) return null;
  audioProc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  audioBuf = ''; audioWait = [];
  audioProc.stdout.setEncoding('utf8');
  audioProc.stdout.on('data', (d) => { audioBuf += d; let i; while ((i = audioBuf.indexOf('\n')) >= 0) { const line = audioBuf.slice(0, i).trim(); audioBuf = audioBuf.slice(i + 1); const w = audioWait.shift(); if (w) { clearTimeout(w.t); try { w.res(JSON.parse(line)); } catch { w.res({ ok: false }); } } } });
  audioProc.on('exit', () => { audioProc = null; for (const w of audioWait.splice(0)) w.res({ ok: false }); });
  audioProc.stdin.on('error', () => {});
  log('mixer helper running');
  return audioProc;
}
async function audioCmd(line) {
  const p = await audioHelper(); if (!p) return { ok: false, msg: 'ما قدرت أشغّل أداة الصوت' };
  clearTimeout(audioIdle); audioIdle = setTimeout(() => { try { audioProc?.kill(); } catch {} audioProc = null; }, 5 * 60000); // nobody used the mixer for 5 minutes: the helper goes away
  return new Promise((res) => { const w = { res, t: setTimeout(() => { audioWait = audioWait.filter((x) => x !== w); res({ ok: false }); }, 4000) }; audioWait.push(w); try { p.stdin.write(line.replace(/[\r\n]/g, ' ') + '\n'); } catch { res({ ok: false }); } });
}
// somebody talks in Discord → the song goes down (ps/sbvoice.cs says when). It runs only while a song plays and you asked for it
let voiceProc = null, voiceWant = false, voiceT = null, voiceFails = 0;
const voiceSay = (x) => { try { songsWc()?.send('voice', x); } catch {} };
async function voiceRun(on) {
  voiceWant = !!on; clearTimeout(voiceT);
  if (!voiceWant) { voiceT = setTimeout(() => { try { voiceProc?.kill(); } catch {} voiceProc = null; }, 20000); return { ok: true }; }
  if (voiceProc) return { ok: true }; if (process.platform !== 'win32') return { ok: false };
  const exe = await helperExe('sbvoice'); if (!exe) return { ok: false }; if (voiceProc || !voiceWant) return { ok: true };
  const p = voiceProc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let buf = ''; p.stdin.on('error', () => {}); p.stdout.setEncoding('utf8'); log('voice helper on');
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (/^in /.test(l)) { log('voice: discord sound ' + (l === 'in 1' ? 'found' : 'not there')); voiceSay({ found: l === 'in 1' }); } else voiceSay({ talk: l === '1' }); } });
  const gone = () => { if (voiceProc !== p) return; voiceProc = null; voiceSay({ talk: false }); if (voiceWant && ++voiceFails < 4) voiceT = setTimeout(() => voiceRun(true), 5000); }; p.on('exit', gone); p.on('error', gone); return { ok: true };
}
ipcMain.handle('voice:run', (_e, on) => voiceRun(on)); app.on('will-quit', () => { try { voiceProc?.kill(); } catch {} });
const mixIcons = new Map(); // program path → small picture (made once)
async function mixIcon(file) {
  if (!file) return '';
  if (mixIcons.has(file)) return mixIcons.get(file);
  let u = ''; try { const img = await app.getFileIcon(file, { size: 'normal' }); u = img.isEmpty() ? '' : img.toDataURL(); } catch {}
  mixIcons.set(file, u); return u;
}
// how the phone's mixer looks: apps you hid, your own names, your order (set in the app on the PC)
const mixFile = () => path.join(app.getPath('userData'), 'mixer.json');
let mixCfgCache = null;
function mixCfg() { if (!mixCfgCache) { try { mixCfgCache = JSON.parse(fs.readFileSync(mixFile(), 'utf8')); } catch { mixCfgCache = {}; } } mixCfgCache.hide ||= []; mixCfgCache.names ||= {}; mixCfgCache.order ||= []; return mixCfgCache; }
ipcMain.handle('mixer:cfg', (_e, d) => { if (d && typeof d === 'object') { mixCfgCache = { hide: (d.hide || []).map(String).slice(0, 200), names: Object.fromEntries(Object.entries(d.names || {}).slice(0, 200).map(([k, v]) => [String(k), String(v).slice(0, 40)]).filter(([, v]) => v.trim())), order: (d.order || []).map(String).slice(0, 200) }; try { fs.writeFileSync(mixFile(), JSON.stringify(mixCfgCache)); } catch {} } return mixCfg(); });
ipcMain.handle('mixer:call', (_e, c) => mixer({ ...(c || {}), all: true }));
async function mixer(c = {}) {
  const v = (x) => Math.max(0, Math.min(1, Number(x) || 0)).toFixed(3);
  if (c.a === 'mvol') return audioCmd('mvol ' + v(c.v));
  if (c.a === 'mmute') return audioCmd('mmute ' + (c.on ? 1 : 0));
  if (c.a === 'hide' && c.key) { const m = mixCfg(); m.hide = m.hide.filter((k) => k !== String(c.key)); if (c.on) m.hide.push(String(c.key)); try { fs.writeFileSync(mixFile(), JSON.stringify(m)); } catch {} return { ok: true }; }
  if (c.a === 'mic') return audioCmd('mic ' + (c.on === undefined ? 't' : c.on ? 1 : 0));
  if (c.a === 'micvol') return audioCmd('micvol ' + v(c.v));
  if (c.a === 'vol' && c.key) return audioCmd('vol ' + String(c.key) + ' ' + v(c.v));
  if (c.a === 'mute' && c.key) return audioCmd('mute ' + String(c.key) + ' ' + (c.on ? 1 : 0));
  const r = await audioCmd('list'); if (!r?.ok) return r || { ok: false };
  const have = new Set(Array.isArray(c.have) ? c.have.map(String) : []);
  r.apps = r.apps || [];
  const mc = mixCfg();
  for (const a of r.apps) { if (mc.names[a.key]) a.name = mc.names[a.key]; if (mc.hide.includes(a.key)) a.hidden = true; }
  if (!c.all) r.apps = r.apps.filter((a) => !a.hidden);
  const ord = (k) => { const i = mc.order.indexOf(k); return i < 0 ? 1e6 : i; };
  r.apps.sort((a, b) => ord(a.key) - ord(b.key));
  for (const a of r.apps) { if (a.name === '@system') a.name = 'أصوات النظام'; if (!have.has(a.key) && a.path) a.ico = await mixIcon(a.path); delete a.path; }
  return r;
}
async function pcInput(c, fromDeck) {
  const p = await inputHelper(); if (!p) return { ok: false, msg: 'ما قدرت أشغّل أداة التحكم' };
  // whoever holds the real mouse wins: the phone waits until it has been still for 3 seconds
  // (a Stream Deck button is the exception: it's pressed on purpose, often by the one at the PC)
  if (!fromDeck && Date.now() - realMouseAt < 3000) return { ok: false, busy: true, msg: '🖱 أحد يستخدم الماوس في الجهاز الحين' };
  const n = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
  let line = '';
  switch (c.a) {
    case 'rel': line = `rel ${Math.round(n(c.x, -3000, 3000))} ${Math.round(n(c.y, -3000, 3000))}`; break;
    case 'abs': line = `abs ${n(c.x, 0, 1).toFixed(4)} ${n(c.y, 0, 1).toFixed(4)}`; break;
    case 'click': line = `click ${/^[lrm]$/.test(c.b || '') ? c.b : 'l'}`; break;
    case 'dbl': line = 'dbl'; break;
    case 'wheel': line = `wheel ${Math.round(n(c.n, -20, 20))}`; break;
    case 'text': line = 'text ' + Buffer.from(String(c.t || '').slice(0, 500), 'utf8').toString('base64'); break;
    case 'key': if (!/^[a-z0-9]+(\+[a-z0-9]+)*$/i.test(c.k || '')) return { ok: false }; line = 'key ' + c.k; break;
    default: return { ok: false };
  }
  try { p.stdin.write(line + '\n'); return { ok: true }; } catch { return { ok: false }; }
}
// 👁 the PC screen on the phone. While you look at it, a hidden window keeps the screen open as live video and each
// frame is just a picture taken from it (a few ms), instead of asking Windows for the whole screen every time (slow and
// blurry). Closed 20 s after the phone stops looking. If it can't start, the old way still works.
let capWin = null, capReady = null, capUsed = 0, capSize = '';
function capClose() { const w = capWin; capWin = null; capReady = null; capSize = ''; try { w?.destroy(); } catch {} }
setInterval(() => { if (capWin && Date.now() - capUsed > 20000) { log('screen view: stopped (nobody looking)'); capClose(); } }, 5000);
function capStart(W, H) {
  const key = W + 'x' + H;
  if (capWin && !capWin.isDestroyed() && capSize === key && capReady) return capReady;
  capClose(); capSize = key;
  capWin = new BrowserWindow({ show: false, width: 64, height: 64, skipTaskbar: true, focusable: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false } });
  const w = capWin;
  capReady = (async () => {
    // a real file (not a data: address): only a "secure" page may capture the screen
    const page = path.join(app.getPath('userData'), 'screen-capture.html');
    try { fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><video muted playsinline></video><canvas></canvas>'); } catch {}
    await w.loadFile(page);
    const d = screen.getPrimaryDisplay();
    const srcs = await require('electron').desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const s = srcs.find((x) => String(x.display_id) === String(d.id)) || srcs[0];
    if (!s) throw new Error('no screen');
    const ok = await w.webContents.executeJavaScript(`(async () => {
      const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: ${JSON.stringify(s.id)}, maxWidth: ${W}, maxHeight: ${H}, maxFrameRate: 30 } } });
      const v = document.querySelector('video'); v.srcObject = st; await v.play();
      const c = document.querySelector('canvas'), g = c.getContext('2d');
      window.grab = (w, q) => { if (!v.videoWidth) return ''; const h = Math.round(w * v.videoHeight / v.videoWidth); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.drawImage(v, 0, 0, w, h); return c.toDataURL('image/jpeg', q); };
      return true; })()`, true);
    if (!ok) throw new Error('no video');
    log('screen view: live capture on', key);
    return true;
  })().catch((e) => { log('screen view: live capture failed, using snapshots', e.message); capClose(); return false; });
  return capReady;
}
async function screenFrame(w, q) {
  inputHelper().catch(() => {}); // so the real mouse is noticed before the first tap
  capUsed = Date.now();
  const d = screen.getPrimaryDisplay();
  const full = Math.round(d.size.width * (d.scaleFactor || 1));
  const W = Math.min(full, 1920, Math.max(480, Number(w) || 1280)), H = Math.round((W * d.size.height) / d.size.width);
  const Q = Math.max(0.4, Math.min(0.9, Number(q) || 0.75));
  try {
    if (await capStart(Math.min(full, 1920), Math.round((Math.min(full, 1920) * d.size.height) / d.size.width))) {
      const url = await capWin?.webContents.executeJavaScript(`window.grab && window.grab(${W}, ${Q})`, true).catch(() => '');
      if (url && url.length > 2000) return { ok: true, d: url };
    }
  } catch {}
  try {
    const { desktopCapturer } = require('electron');
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: W, height: H } });
    const s = srcs.find((x) => String(x.display_id) === String(d.id)) || srcs[0];
    if (!s || s.thumbnail.isEmpty()) return { ok: false };
    return { ok: true, d: 'data:image/jpeg;base64,' + s.thumbnail.toJPEG(Math.round(Q * 100)).toString('base64') };
  } catch (e) { log('screen frame failed', e.message); return { ok: false }; }
}

// ---------- ⏱ Daily play-time reminder ----------
// Counted here (the window sleeps during games): every minute a game is in front adds a minute.
const playFile = () => path.join(app.getPath('userData'), 'play-today.json');
let play = { day: '', min: 0, limit: 0, warnedAt: 0 };
try { play = { ...play, ...JSON.parse(fs.readFileSync(playFile(), 'utf8')) }; } catch {}
const savePlay = () => { try { fs.writeFileSync(playFile(), JSON.stringify(play)); } catch {} };
const today = () => new Date().toLocaleDateString('en-CA');
function playInfo() { if (play.day !== today()) { play.day = today(); play.min = 0; play.warnedAt = 0; } return { min: play.min, limit: play.limit }; }
setInterval(() => {
  playInfo();
  if (!(gamesRunning > 0 || restState.game)) return;
  play.min++; savePlay();
  if (play.limit && play.min >= play.limit && (!play.warnedAt || play.min - play.warnedAt >= 30)) {
    play.warnedAt = play.min; savePlay();
    const h = (m) => (m >= 60 ? `${Math.floor(m / 60)} ساعة${m % 60 ? ` و${m % 60} دقيقة` : ''}` : `${m} دقيقة`);
    const msg = `لعبت اليوم ${h(play.min)}، وحدّك ${h(play.limit)}. خذ راحة 🙂`;
    log('play limit reached', play.min, '/', play.limit);
    try { const { Notification } = require('electron'); new Notification({ title: '⏱ وقت اللعب', body: msg }).show(); } catch {}
    try { remoteApi?.notifyPhone?.('⏱ وقت اللعب', msg); } catch {}
  }
}, 60000);
function setPlayLimit(min) { play.limit = Math.max(0, Math.min(24 * 60, Math.round(Number(min) || 0))); play.warnedAt = 0; savePlay(); log('play limit set', play.limit); return playInfo(); }
ipcMain.handle('play:info', () => playInfo());
// the lines to the phone and to friends must say "I'm here" now and then or the server drops them (after a minute); a hidden window's
// own timers slow down (and stop during a game), so the beat comes from here
setInterval(() => { try { if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('net:beat'); } catch {} }, 20000);
ipcMain.on('party:sharing', (_e, on) => { try { mainWin?.webContents.setBackgroundThrottling(!on); log('watch with me: sharing', on ? 'on (window kept at full speed)' : 'off'); } catch {} });
ipcMain.handle('play:limit', (_e, min) => setPlayLimit(min));

// ---------- Full pause while you play ("إيقاف كامل") ----------
// The moment a game starts (from here, or any full-screen game in front) the whole app stops: no drawing, no timers,
// no PowerShell, lower priority, memory handed back. It STAYS stopped even if you come back into the app during the game.
// It comes back when that game closes, or when you hold Esc for 3 seconds inside the app.
// A tiny helper (compiled once on this PC with Windows' own C# compiler, a few KB in memory) tells what is in front.
let friends = null; // the friends' phones: controllers and the party game (friends.js)
let torApi = null; // the torrent part, so a game can slow its downloads
const restState = { game: false, fg: '', fs: 0, reason: '', exe: '', since: 0, pendingUntil: 0, skip: '' };
const isPaused = () => restState.game;
let sbw = null;
function helperExe(name = 'sbwatch') {
  const dir = path.join(app.getPath('userData'), 'helper'); const exe = path.join(dir, name + '.exe'); const src = [path.join(__dirname, 'ps', name + '.cs'), path.join(SRC_DIR, 'ps', name + '.cs')].find((f) => fs.existsSync(f)); if (!src) return Promise.resolve(null);
  try { if (fs.existsSync(exe) && fs.statSync(exe).mtimeMs >= fs.statSync(src).mtimeMs) return Promise.resolve(exe); } catch {}
  fs.mkdirSync(dir, { recursive: true });
  const csc = ['Framework64', 'Framework'].map((f) => path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', f, 'v4.0.30319', 'csc.exe')).find((p) => fs.existsSync(p));
  if (!csc) return Promise.resolve(null);
  return new Promise((res) => execFile(csc, ['/nologo', '/optimize+', '/target:exe', '/platform:anycpu', `/out:${exe}`, src], { windowsHide: true, timeout: 60000 }, (err, out) => { if (err) log('helper build failed', String(out || err.message).slice(0, 400)); res(err && !fs.existsSync(exe) ? null : exe); }));
}
const SELF = /^(silver bullet|preview|electron|explorer|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|lockapp|applicationframehost)\.exe$/i;
const NOT_GAME = /^(chrome|msedge|brave|firefox|opera|discord|spotify|telegram|whatsapp|vlc|mpc-hc64|potplayermini64|code|notepad|explorer|taskmgr|obs64|steam|steamwebhelper|epicgameslauncher|eadesktop|battle\.net|nvidia app|powerpnt|winword|excel|claude|githubdesktop|retro project|playnite\.desktopapp|pickerhost|credentialuibroker|credentialenrollmentmanager|consent|git-credential-manager|ntfy|fpsrunner|razer[^\\/]*|sbinput|sbwatch|sbpad|lghub|lghub_agent|ds4windows|rockstarservice|launcher|gamingservicesui|upc|galaxyclient|riotclientservices|nvidia overlay|nvidia share|nvcontainer|overwolf|overwolfbrowser|gamebar|gamebarftserver|xboxgamebar|xboxpcappft|gameoverlayui|gameoverlayui64|rtss|msiafterburner|medal|outplayed|amdow|radeonsoftware|discordoverlayhost|textinputhost|shellexperiencehost|searchhost|startmenuexperiencehost|vscodium|cursor|devenv|idea64|pycharm64|rider64|webstorm64|clion64|studio64|sublime_text|notepad\+\+|windowsterminal|wt|powershell|pwsh|cmd|conhost|mstsc|zoom|teams|ms-teams|slack|figma|obsidian|notion|onenote|outlook|olk|acrobat|acrord32|sumatrapdf|foxitpdfreader|applicationframehost|microsoft\.photos|photos|wmplayer|video\.ui|mpv|plex|kodi|wwahost|steelseriesgg|steelseriesggclient|steelseriesengine|steelseriessonar|icue|armourycrate|armoury crate|nahimicsvc64|muarrib|anki|blender|photoshop|afterfx|adobe premiere pro|resolve|audacity|winrar|7zfm|everything|powertoys|powertoys\.[a-z]+|lockapp|screenclippinghost|snippingtool|kairos|kairosoverlay|kairos[^\\/]*|streamlabs[^\\/]*|obs32|nvidia broadcast|parsecd|parsec|sunshine|moonlight|anydesk|teamviewer|wallpaper32|wallpaper64|wallpaperengine|lively|rainmeter|translucenttb|windhawk|f\.lux|flux)\.exe$/i; // overlays and Windows' own full-screen layers are never a game
// the app's own processes go to "below normal" while paused, so the game always comes first
function appPriority(low) {
  try {
    const os = require('os'); const pr = low ? os.constants.priority.PRIORITY_BELOW_NORMAL : os.constants.priority.PRIORITY_NORMAL;
    const mine = songsPids(); for (const m of app.getAppMetrics()) { try { os.setPriority(m.pid, m.pid === friends?.pid() ? os.constants.priority.PRIORITY_HIGH : mine.has(m.pid) ? os.constants.priority.PRIORITY_NORMAL : pr); } catch {} } // (the songs' own window and the page that makes the sound keep their turn)
  } catch {}
}
const watchingHere = () => { try { return webContents.getAllWebContents().some((w) => { try { return w.getType() === 'webview' && w.isCurrentlyAudible(); } catch { return false; } }); } catch { return false; } };
function watchGame(exe) { try { sbw?.stdin.write('watch ' + (exe || '') + '\n'); } catch {} }
function setRest(next, why) {
  if (restState.game === next) return;
  restState.game = next; restState.reason = why; if (next && miniKind === 'auto') miniHide(); else if (!next) songPeek();
  if (next) { restState.since = Date.now(); restState.front = ''; } else { restState.exe = ''; restState.pendingUntil = 0; watchGame(''); }
  log(next ? `pause: on (${why})` : `pause: off (${why})`);
  appPriority(next && !restState.web);
  if (!next) restState.web = false;
  try { torApi?.gameMode?.(next); } catch {}
  try { mainWin?.webContents.send('rest', next ? 'game' : '', why); } catch {}
  if (next) setTimeout(() => { if (restState.game) try { mainWin?.webContents.session.clearCache(); } catch {} }, 6000);
}
// a game was started from Silver Bullet: pause right away (the helper learns which program it is once its window is in front)
function pauseForLaunch(name) {
  restState.skip = '';
  if (!restState.game) setRest(true, 'launch ' + (name || ''));
  if (!restState.exe) restState.pendingUntil = Date.now() + 3 * 60 * 1000;
}
ipcMain.handle('rest:start', (_e, name) => { pauseForLaunch(name); return true; });
// no helper on this PC (no C# compiler): a launch that never became a game doesn't keep the app stopped
setInterval(() => { if (!sbw && restState.game && !gamesRunning && restState.pendingUntil && Date.now() > restState.pendingUntil) setRest(false, 'no game showed up'); }, 30000);
async function startWatcher() {
  if (process.platform !== 'win32' || sbw) return;
  const exe = await helperExe(); if (!exe) { log('helper: no C# compiler, pause follows launched games only'); return; }
  sbw = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  log('pause helper running', path.basename(exe)); { const p = sbw; clock.helper((x) => { try { p.stdin.write(x + '\n'); } catch {} }); }
  sbw.on('exit', (c) => { log('pause helper stopped', c); sbw = null; clock.helper(null); for (const w of upWait.splice(0)) { clearTimeout(w.t); w.res(true); } });
  let buf = '';
  sbw.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      let m; try { m = JSON.parse(line); } catch { continue; }
      if (m.up != null) { const w = upWait.shift(); if (w) { clearTimeout(w.t); w.res(!!m.up); } continue; }
      restState.fg = m.fg; restState.fs = m.fs;
      const fg = String(m.fg || '').toLowerCase();
      const ours = SELF.test(fg) || mainWin?.isFocused();
      try { clock.line(m, ours); } catch (e) { log('play clock: ' + e.message); }
      // a game in front: Windows says "full-screen game" (3), or something full screen that isn't a browser/player,
      // or a game we started is in front
      const game = !!fg && !ours && !NOT_GAME.test(fg) && (m.fs === 3 || m.fs === 2 || gamesRunning > 0 || restState.pendingUntil > Date.now());
      // you're watching something in the app (it has sound) and didn't start a game from here: only a real full-screen game
      // stops it, not some program's full-screen layer (a recorder, an overlay) — that was the picture vanishing mid-episode
      if (game && !restState.game && !restState.skip && m.fs !== 3 && !gamesRunning && !(restState.pendingUntil > Date.now()) && watchingHere()) {
        if (restState.heldFor !== fg) { restState.heldFor = fg; log('pause: not pausing for', fg, '(you are watching in the app)'); }
        continue;
      }
      // which program is in front while you play (a launcher opened from here hands over to the game itself): Discord shows the game's name
      if ((restState.game || restState.skip) && fg && !ours && !NOT_GAME.test(fg) && restState.front !== fg + (m.fs === 2 || m.fs === 3)) { restState.front = fg + (m.fs === 2 || m.fs === 3); try { mainWin?.webContents.send('game:front', fg, m.fs === 2 || m.fs === 3); } catch {} }
      if (restState.game) {
        if (game && !restState.exe) { restState.exe = fg; restState.pendingUntil = 0; watchGame(fg); log('pause: watching', fg); }
        if (restState.exe && m.alive === 0) { setRest(false, restState.exe + ' closed'); }
        else if (!restState.exe && restState.pendingUntil && Date.now() > restState.pendingUntil && !gamesRunning) setRest(false, 'no game showed up');
      } else if (restState.skip) {
        // you woke it by hand during this game: no pausing again until that game closes
        if (m.alive === 0) { log('pause: ' + restState.skip + ' closed'); restState.skip = ''; watchGame(''); }
      } else if (game) {
        setRest(true, fg); restState.exe = fg; watchGame(fg);
      }
    }
  });
}
// "start from the phone": a tiny program that starts with Windows and answers the phone link while the app is closed
async function wakeHelper(on, key, port) {
  const RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
  if (!on) { execFile('reg', ['delete', RUN, '/v', 'SilverBulletWake', '/f'], { windowsHide: true }, () => {}); execFile('taskkill', ['/IM', 'sbwake.exe', '/F'], { windowsHide: true }, () => {}); return false; }
  const exe = await helperExe('sbwake'); if (!exe) { log('wake helper: could not build'); return false; }
  const vbs = path.join(SRC_DIR, 'launch.vbs');
  const [prog, ...args] = fs.existsSync(INSTALLED_EXE) ? [INSTALLED_EXE] : fs.existsSync(vbs) ? [path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'wscript.exe'), vbs] : [process.execPath];
  const q = (x) => `"${x}"`;
  const cmd = [exe, key, String(port), prog, ...args].map(q).join(' ');
  execFile('reg', ['add', RUN, '/v', 'SilverBulletWake', '/t', 'REG_SZ', '/d', cmd, '/f'], { windowsHide: true }, (err) => log('wake helper', err ? 'register failed ' + err.message : 'on (starts with Windows)'));
  try { spawn(exe, [key, String(port), prog, ...args], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { log('wake helper start', e.message); }
  return true;
}
app.whenReady().then(() => setTimeout(() => startWatcher().catch((e) => log('rest helper failed', e.message)), 8000));
app.on('will-quit', () => { try { sbw?.kill(); } catch {} });
// A small note in the bottom-left corner that shows even over a game (low battery…): its own tiny window, never takes focus
let noteWin = null, noteT = null;
// 🔋 a battery is running low: shown everywhere, even over a game
ipcMain.handle('bat:low', (_e, icon, name, pct, level, away) => {
  const title = level >= 3 ? 'الشحن بيخلص الحين!' : 'الشحن قرب يخلص';
  const body = `${name} • باقي ${pct}%`;
  log('low battery', name, pct + '%', 'level', level);
  if (away) noteOverlay(icon, title, body, level >= 2 ? 15000 : 9000);
  try { const { Notification } = require('electron'); if (Notification.isSupported()) new Notification({ title: `🔋 ${title}`, body: `${body} — اشحنه ${level >= 2 ? 'الحين' : 'قريب'}`, urgency: 'critical' }).show(); } catch {}
  try { remoteApi?.notifyPhone?.(`🔋 ${title}`, body); } catch {}
  return true;
});
function noteOverlay(icon, title, body, ms = 9000) {
  try {
    const d = screen.getPrimaryDisplay().workArea;
    if (!noteWin || noteWin.isDestroyed()) {
      noteWin = new BrowserWindow({ width: 380, height: 96, x: d.x + 18, y: d.y + d.height - 96 - 18, frame: false, transparent: true, resizable: false, movable: false,
        focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, webPreferences: { contextIsolation: true, nodeIntegration: false } });
      noteWin.setAlwaysOnTop(true, 'screen-saver'); noteWin.setIgnoreMouseEvents(true); noteWin.setVisibleOnAllWorkspaces?.(true);
    }
    const esc = (x) => String(x || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent;font-family:Segoe UI,Tahoma,sans-serif;direction:rtl"><div style="margin:6px;display:flex;gap:12px;align-items:center;padding:12px 16px;border-radius:16px;background:rgba(16,18,26,.92);color:#fff;border:1px solid rgba(255,90,90,.6);box-shadow:0 8px 30px rgba(0,0,0,.5)"><div style="font-size:30px">${esc(icon)}</div><div><b style="font-size:15px;display:block">${esc(title)}</b><span style="font-size:13px;opacity:.85" dir="auto">${esc(body)}</span></div></div></body>`;
    noteWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    noteWin.showInactive(); noteWin.moveTop?.();
    clearTimeout(noteT); noteT = setTimeout(() => { try { noteWin.hide(); } catch {} }, ms);
    return true;
  } catch (e) { log('note failed', e.message); return false; }
}
ipcMain.handle('overlay:note', (_e, icon, title, body) => noteOverlay(icon, title, body));

// ---------- 🌡 Temperatures: graphics card (nvidia-smi, no setup) and processor (LibreHardwareMonitor, set up once) ----------
// Read here (not in the page) so it keeps going while a game runs and the page is paused. Too hot = a note over the game.
const temps = { gpu: null, cpu: null, gpuName: '', at: 0, lhm: false };
const LHM_DIR = path.join(app.getPath('userData'), 'lhm');
const TEMP_LIMIT = { gpu: 83, cpu: 90 }; // RTX cards slow themselves down near 83; Intel/AMD desktop chips near 95–100
const tempHot = { gpu: 0, cpu: 0 }, tempWarned = { gpu: 0, cpu: 0 };
const NVSMI = [path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'nvidia-smi.exe'), 'nvidia-smi'];
let nvsmi = null, nvMiss = 0; // which one works (false = none)
function gpuTemp() { return new Promise((resolve) => {
  if (nvsmi === false) return resolve(null);
  const tryAt = (i) => {
    if (i >= NVSMI.length) { if (++nvMiss >= 3) nvsmi = false; return resolve(null); } // no NVIDIA card (asked 3 times)
    const exe = nvsmi || NVSMI[i];
    execFile(exe, ['--query-gpu=temperature.gpu,name', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 8000 }, (err, out) => {
      const m = /^\s*(\d+(?:\.\d+)?)\s*,\s*(.+)$/m.exec(String(out || ''));
      if (err && err.code === 'ENOENT' && !nvsmi) return tryAt(i + 1); // not here: the next place
      if (err || !m) { if (i === 0 && !nvsmi) return tryAt(i + 1); return resolve(null); } // a bad reading now and then: try again next time
      nvsmi = exe; temps.gpuName = m[2].trim(); resolve(Number(m[1]));
    });
  };
  tryAt(0);
}); }
// LibreHardwareMonitor's own little web page (only on this PC: 127.0.0.1) → the processor's package temperature
async function lhmTemps() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
    const j = await (await net.fetch('http://127.0.0.1:8085/data.json', { signal: ctl.signal })).json(); clearTimeout(t);
    const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) ? n : null; };
    let cpu = null, cpuCores = [], gpu = null, nv = null;
    const walk = (n, kind, isNv) => {
      const img = String(n.ImageURL || ''); isNv ||= /nvidia/i.test(img); const k = /cpu/i.test(img) ? 'cpu' : /nvidia|ati|amd|gpu/i.test(img) ? 'gpu' : kind;
      if (/°C/.test(String(n.Value || '')) && !(n.Children || []).length) {
        const v = num(n.Value);
        if (k === 'cpu' && v != null) { if (/package|tctl|tdie/i.test(n.Text)) cpu = Math.max(cpu ?? 0, v); else if (/core/i.test(n.Text)) cpuCores.push(v); }
        if (k === 'gpu' && v != null && /core|gpu/i.test(n.Text) && !/hot ?spot|memory/i.test(n.Text)) gpu = Math.max(gpu ?? 0, v);
        if (isNv && v > 0 && /^gpu core$/i.test(String(n.Text).trim())) nv = Math.max(nv ?? 0, v);
      }
      for (const c of n.Children || []) walk(c, k, isNv);
    };
    walk(j, '');
    if (cpu == null && cpuCores.length) cpu = Math.max(...cpuCores);
    return { cpu, gpu, nv };
  } catch { return null; }
}
async function readTemps() {
  // the same little page has the NVIDIA card's own number too: with it, NVIDIA's program isn't started again for every reading (once, for the card's name)
  const l = await lhmTemps(), g = l?.nv != null && temps.gpuName ? l.nv : await gpuTemp();
  temps.gpu = g ?? l?.gpu ?? null; temps.cpu = l?.cpu ?? null; temps.lhm = !!l; temps.at = Date.now();
  for (const k of ['gpu', 'cpu']) {
    const v = temps[k];
    tempHot[k] = v != null && v >= TEMP_LIMIT[k] ? tempHot[k] + 1 : 0;
    if (tempHot[k] >= 2 && Date.now() - tempWarned[k] > 10 * 60000) { // hot twice in a row, and not again for 10 minutes
      tempWarned[k] = Date.now();
      const what = k === 'gpu' ? 'كرت الشاشة' : 'المعالج';
      log('too hot', k, v);
      noteOverlay('🌡️', `${what} حار: ${Math.round(v)}°`, 'خفّف الإعدادات أو تأكد إن المراوح شغالة', 12000);
      try { remoteApi?.notifyPhone?.(`🌡️ ${what} حار`, `${Math.round(v)}° — خفّف الإعدادات أو تأكد من التهوية`); } catch {}
    }
  }
  try { healthTick(); } catch {}
  try { mainWin?.webContents.send('temps', temps); } catch {}
  return temps;
}
// 💳 the programs installed on this PC (names only), so the subscriptions page can suggest what you may be paying for
let appsMemo = { at: 0, list: [] };
ipcMain.handle('subs:apps', () => new Promise((resolve) => {
  if (Date.now() - appsMemo.at < 3600e3) return resolve(appsMemo.list);
  const ps = "$k = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'; " +
    "(Get-ItemProperty $k -ErrorAction SilentlyContinue | % { $_.DisplayName }) + (Get-AppxPackage -ErrorAction SilentlyContinue | % { $_.Name }) | ? { $_ } | Sort-Object -Unique";
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 30000, maxBuffer: 4e6 }, (_e, out) => {
    appsMemo = { at: Date.now(), list: String(out || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean) };
    resolve(appsMemo.list);
  });
}));
// ---------- 🩺 the PC's health: processor load, memory, free space on each drive, the drives' own health, uptime ----------
// Cheap numbers every tick (load, memory); drives every 10 minutes; the disks' health every 6 hours. Before something
// becomes a problem you get one note (over the game too) and on the phone — then not again for a while.
temps.health = { cpu: null, ram: null, ramUsedGB: null, ramTotalGB: null, drives: [], disks: [], uptimeDays: 0, warn: [] };
let cpuPrev = null, ramHigh = 0, cpuHigh = 0, drivesAt = 0, disksAt = 0;
const healthSaid = {}; // what was already said, and when
const sayOnce = (key, everyMs, icon, title, body) => {
  if (Date.now() - (healthSaid[key] || 0) < everyMs) return false;
  healthSaid[key] = Date.now(); log('health:', key, title, body);
  noteOverlay(icon, title, body, 12000);
  try { remoteApi?.notifyPhone?.(`${icon} ${title}`, body); } catch {}
  return true;
};
const GB = 1024 ** 3;
function cpuLoad() {
  const os = require('os'); const now = os.cpus().map((c) => c.times);
  if (!cpuPrev) { cpuPrev = now; return null; }
  let idle = 0, total = 0;
  now.forEach((t, i) => { const p = cpuPrev[i] || t; const d = (k) => t[k] - p[k]; idle += d('idle'); total += d('user') + d('nice') + d('sys') + d('idle') + d('irq'); });
  cpuPrev = now; return total > 0 ? Math.round(100 * (1 - idle / total)) : null;
}
// what is using the processor or the memory right now (only asked when there's something to say)
function topProcs(by) { return new Promise((resolve) => {
  const ps = by === 'cpu'
    ? "Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | ? { $_.Name -notmatch '^(_Total|Idle|System)$' } | sort PercentProcessorTime -desc | select -first 3 | % { $_.Name + '|' + $_.PercentProcessorTime }"
    : "Get-Process | sort WorkingSet64 -desc | select -first 3 | % { $_.ProcessName + '|' + [math]::Round($_.WorkingSet64 / 1GB, 1) }";
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 20000 }, (_e, out) => {
    const cores = require('os').cpus().length;
    resolve(String(out || '').trim().split(/\r?\n/).filter(Boolean).map((l) => { const [n, v] = l.split('|'); return by === 'cpu' ? `${n.replace(/#\d+$/, '')} ${Math.round(Number(v) / cores)}%` : `${n} ${v} GB`; }).join('، '));
  });
}); }
function healthTick() {
  const os = require('os'), h = temps.health, warn = [];
  // processor and memory
  h.cpu = cpuLoad();
  h.ramTotalGB = Math.round(os.totalmem() / GB * 10) / 10; h.ramUsedGB = Math.round((os.totalmem() - os.freemem()) / GB * 10) / 10;
  h.ram = Math.round(100 * (1 - os.freemem() / os.totalmem()));
  h.uptimeDays = Math.floor(os.uptime() / 86400);
  ramHigh = h.ram >= 92 ? ramHigh || Date.now() : 0; const since = (t, ms) => t && Date.now() - t >= ms; // (since when: the looks aren't evenly spaced)
  cpuHigh = h.cpu != null && h.cpu >= 95 && !restState.game ? cpuHigh || Date.now() : 0; // in a game a busy processor is normal
  if (h.ram >= 92) warn.push('ram');
  if (since(ramHigh, 60000)) topProcs('ram').then((top) => sayOnce('ram', 30 * 60000, '🧠', `الذاكرة شبه مليانة: ${h.ram}%`, top ? `أكثر شي ياكلها: ${top}` : 'سكّر البرامج اللي ما تحتاجها'));
  if (since(cpuHigh, 4 * 60000)) topProcs('cpu').then((top) => sayOnce('cpu', 30 * 60000, '⚙️', `المعالج مضغوط ${h.cpu}% وأنت ما تلعب`, top ? `اللي شاغله: ${top}` : 'فيه برنامج شاغله بالخلفية'));
  if (temps.gpu != null && temps.gpu >= TEMP_LIMIT.gpu) warn.push('gpu'); if (temps.cpu != null && temps.cpu >= TEMP_LIMIT.cpu) warn.push('cpu');
  // free space (every 10 minutes)
  if (Date.now() - drivesAt > 10 * 60000) {
    drivesAt = Date.now(); h.drives = [];
    for (const L of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
      const root = L + ':\\';
      try { if (!fs.existsSync(root)) continue; const st = fs.statfsSync(root); const total = st.blocks * st.bsize, free = st.bavail * st.bsize; if (total < 8 * GB) continue; h.drives.push({ root: L + ':', free: Math.round(free / GB), total: Math.round(total / GB), pct: Math.round(100 * free / total) }); } catch {}
    }
    for (const d of h.drives) {
      const low = d.root === 'C:' ? d.free < 20 || d.pct < 8 : d.free < 15 || d.pct < 5;
      if (low) sayOnce('disk-' + d.root, 24 * 3600e3, '💾', `المساحة في ${d.root} قربت تخلص`, `باقي ${d.free} GB من ${d.total} GB${d.root === 'C:' ? ' — الويندوز يبطّئ لما يضيق' : ''}. شف صفحة 💾 المساحة في الألعاب`);
    }
  }
  for (const d of h.drives) if (d.root === 'C:' ? d.free < 20 || d.pct < 8 : d.free < 15 || d.pct < 5) warn.push('disk');
  // the disks' own health (Windows keeps it; no admin needed), every 6 hours
  if (Date.now() - disksAt > 6 * 3600e3) {
    disksAt = Date.now();
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', "Get-PhysicalDisk | % { $_.FriendlyName + '|' + $_.MediaType + '|' + $_.HealthStatus + '|' + [math]::Round($_.Size / 1GB) }"], { windowsHide: true, timeout: 30000 }, (_e, out) => {
      h.disks = String(out || '').trim().split(/\r?\n/).filter(Boolean).map((l) => { const [name, type, health, size] = l.split('|'); return { name: name.trim(), type, health, size: Number(size) }; });
      for (const d of h.disks) if (d.health && !/^healthy$/i.test(d.health)) sayOnce('health-' + d.name, 24 * 3600e3, '🚨', `القرص ${d.name} حالته: ${/warning/i.test(d.health) ? 'تحذير' : 'مو سليم'}`, 'خذ نسخة من أشيائك المهمة الحين، القرص ممكن يخرب');
    });
  }
  for (const d of h.disks) if (d.health && !/^healthy$/i.test(d.health)) warn.push('disk-health');
  // a gentle word when Windows hasn't restarted in over a week (updates wait, memory gets messy)
  if (h.uptimeDays >= 8 && !restState.game) sayOnce('uptime', 3 * 24 * 3600e3, '🔄', `جهازك صار له ${h.uptimeDays} أيام ما طفى`, 'إعادة تشغيل وحدة ترتّب الذاكرة وتخلّص تحديثات الويندوز');
  if (h.uptimeDays >= 8) warn.push('uptime');
  h.warn = [...new Set(warn)];
}
let tempT = null, tempAt = 0; app.on('browser-window-focus', (_e, w) => { if (w === mainWin && Date.now() - tempAt > 10000) tempLoop(); });
function tempLoop() {
  clearTimeout(tempT);
  if (cfgTempsOff()) return; tempAt = Date.now();
  readTemps().catch(() => {}).finally(() => { tempT = setTimeout(tempLoop, restState.game ? 30000 : mainWin?.isFocused() && !restState.see ? 10000 : 120000); }); // (they're on screen only when you're in the app. It asks again the moment you come back)
}
const cfgTempsOff = () => { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'temps-off'), 'utf8')) === true; } catch { return false; } };
ipcMain.handle('temps:get', () => temps);
ipcMain.handle('temps:on', (_e, on) => { try { fs.writeFileSync(path.join(app.getPath('userData'), 'temps-off'), JSON.stringify(!on)); } catch {} if (on) tempLoop(); else clearTimeout(tempT); return true; });
// one-time set-up for the processor's temperature: LibreHardwareMonitor (open source, from its own GitHub releases),
// only on this PC (127.0.0.1), starts hidden with Windows. Windows asks once for permission (it needs to read the chip).
ipcMain.handle('temps:setup', () => new Promise((resolve) => {
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'lhm.ps1'), LHM_DIR], { windowsHide: true, timeout: 240000, maxBuffer: 2e6 }, (err, out, er) => {
    const txt = String(out || '').trim(); log('temps setup', txt.slice(-800), String(er || (err && err.message) || '').slice(0, 400));
    const last = txt.split(/\r?\n/).pop() || '';
    setTimeout(() => readTemps().catch(() => {}), 9000);
    resolve(/^OK/.test(last) ? 'ok' : /^CANCELLED/.test(last) ? 'cancelled' : /^NO_DOWNLOAD/.test(last) ? 'download' : 'failed');
  });
}));
app.whenReady().then(() => setTimeout(tempLoop, 20000));
// held Esc 3 seconds: back now; that same game won't pause the app again until it closes
ipcMain.handle('rest:wake', () => { const g = restState.exe || ''; setRest(false, 'esc held'); if (g) { restState.skip = g; watchGame(g); } return true; });
ipcMain.handle('win:throttle', (_e, on) => { try { mainWin?.webContents.setBackgroundThrottling(!!on); } catch {} return true; });
// a video is playing in the app while you play (second screen): the app keeps its normal priority so the video stays smooth
ipcMain.on('temps:now', () => tempLoop()); ipcMain.on('rest:see', (_e, on) => { restState.see = !!on; if (!on) tempLoop(); }); // (something is being watched: the temperatures aren't on screen)
ipcMain.handle('rest:web', (_e, on) => { restState.web = !!on; appPriority(restState.game && !restState.web); try { mainWin?.webContents.setBackgroundThrottling(!on); } catch {} return true; });
ipcMain.handle('rest:get', () => (restState.game ? 'game' : ''));
// memory, measured: logged now and then so a heavy part shows up
function memLog(tag) {
  try {
    const ms = app.getAppMetrics().map((p) => ({ t: p.type + (p.name ? ':' + p.name : ''), mb: Math.round((p.memory?.workingSetSize || 0) / 1024) }));
    const total = ms.reduce((a, x) => a + x.mb, 0);
    log(`memory ${tag}: ${total} MB — ` + ms.sort((a, b) => b.mb - a.mb).map((x) => `${x.t} ${x.mb}`).join(', '));
  } catch {}
}
app.whenReady().then(() => { setTimeout(() => memLog('start'), 90000); setInterval(() => memLog('now'), 30 * 60 * 1000); });
// what each part of the app takes: the app itself (with what they all share: drawing, network, sound), what you watch, and the songs
ipcMain.handle('usage:get', () => {
  const pid = { watching: new Set(), music: new Set(songsPids()) }, ss = session.fromPartition('persist:songs'); let own = 0; try { own = mainWin.webContents.getOSProcessId(); } catch {}
  for (const w of webContents.getAllWebContents()) { try { if (w.getType() !== 'webview') continue; const k = w.session === ss || w.id === musicWcId ? 'music' : 'watching'; for (const f of w.mainFrame.framesInSubtree) if (f.osProcessId && f.osProcessId !== own) pid[k].add(f.osProcessId); } catch {} }
  const out = { app: [0, 0], watching: [0, 0], music: [0, 0] }, n = require('os').cpus().length; for (const m of app.getAppMetrics()) { const k = pid.music.has(m.pid) ? 'music' : pid.watching.has(m.pid) ? 'watching' : 'app'; out[k][0] += (m.memory?.privateBytes || m.memory?.workingSetSize || 0) / 1024; out[k][1] += m.cpu?.percentCPUUsage || 0; }
  return [['app', 'Silver Bullet'], ['watching', 'Silver Bullet Watching'], ['music', 'Silver Bullet Music']].map(([id, name]) => ({ id, name, on: id === 'app' || pid[id].size > 0, mb: Math.round(out[id][0]), cpu: Math.round(out[id][1] * 10) / 10 }));
});
ipcMain.handle('mem:log', (_e, tag) => memLog(tag || 'asked'));

// Photos / clips list → delete: goes to the Recycle Bin (you can bring it back)
// Every saved path still there? (a game moved or uninstalled, a picture deleted, an emulator folder renamed)
ipcMain.handle('lnk:read', (_e, f) => { try { const l = shell.readShortcutLink(f); let dir = []; try { dir = fs.readdirSync(path.dirname(l.target)).slice(0, 80); } catch {} return { ...l, dir }; } catch (e) { return { error: e.message }; } });
// Retro Project hides the files of its games by renaming them: "game.iso" → "game.rpsaiso", "game.exe" → "game.rpsaexe"
// (it puts the real name back only while it runs the game). When the real name is missing, give it back the same way:
// a link to the same file (no extra space, the original isn't touched). A .cue / .gdi / .m3u also gets its track files back.
// A Retro Project PC game: Retro hides more than its .exe ("catalog.bin" → "catalog.rpsabin", helper .exe files, .md…).
// Without them the game opens and closes (Restory, Metro…). Before it starts, every hidden file in that game's folder gets
// its real name back as a link to the same file (no extra space, Retro's own copy stays as it is).
function retroUnhideGame(target) {
  const m = /^(.*?[\\/]Retro Project[\\/]PC Game[\\/][^\\/]+)/i.exec(String(target || '').replace(/^"|"$/g, ''));
  if (!m || !fs.existsSync(m[1])) return 0;
  let n = 0, seen = 0;
  (function walk(d, depth) {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (++seen > 60000) return;
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 12) walk(f, depth + 1); continue; }
      const r = /\.rpsa([a-z0-9]{1,6})$/i.exec(e.name);
      if (!r) continue;
      const orig = f.slice(0, -r[0].length) + '.' + r[1];
      if (fs.existsSync(orig)) continue;
      try { fs.linkSync(f, orig); n++; } catch { try { if (fs.statSync(f).size < 3e8) { fs.copyFileSync(f, orig); n++; } } catch (x) { log('retro: could not give back', orig, x.message); } }
    }
  })(m[1], 0);
  if (n) log('retro: gave back', n, 'hidden files in', path.basename(m[1]));
  return n;
}
// every Retro PC game ready to run, not only the one being started (a minute after start, and after a Retro import)
function retroPrepareAll() {
  let n = 0;
  for (const root of 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((d) => d + ':\\Retro Project\\PC Game')) {
    let dirs = []; try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { continue; }
    for (const e of dirs) n += retroUnhideGame(path.join(root, e.name, 'x'));
  }
  if (n) log('retro: prepared', n, 'hidden files across its PC games');
  return n;
}
ipcMain.handle('retro:prepare', () => retroPrepareAll());
app.whenReady().then(() => setTimeout(() => { try { retroPrepareAll(); } catch (e) { log('retro prepare failed', e.message); } }, 60000));
function retroUnhide(p) {
  try {
    if (!p || fs.existsSync(p)) return p;
    const alt = p.replace(/\.([a-z0-9]{2,5})$/i, '.rpsa$1');
    if (alt === p || !fs.existsSync(alt)) return p;
    try { fs.linkSync(alt, p); } catch { if (fs.statSync(alt).size < 1.5e9) fs.copyFileSync(alt, p); else return p; }
    log('retro: gave back', path.basename(p));
    if (/\.(cue|gdi|m3u)$/i.test(p)) {
      const txt = fs.readFileSync(p, 'utf8');
      const refs = /\.m3u$/i.test(p) ? txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
        : [...txt.matchAll(/FILE\s+"([^"]+)"/gi), ...txt.matchAll(/^\s*\d+\s+\d+\s+\d+\s+\d+\s+"?([^"\r\n]+?\.(?:bin|raw))"?\s+\d+/gim)].map((m) => m[1]);
      for (const r of refs) retroUnhide(path.resolve(path.dirname(p), r));
    }
  } catch (e) { log('retro unhide failed', path.basename(p), e.message); }
  return p;
}
ipcMain.handle('paths:check', async (_e, items) => {
  const local = (p) => typeof p === 'string' && /^[a-z]:[\\/]|^\\\\/i.test(p);
  const out = [];
  // a drive that isn't plugged in (or a network folder that's off): its files aren't gone, they're just away. Nothing on it is touched.
  const roots = new Map(); const away = (p) => { const r = /^[a-z]:/i.test(p) ? p.slice(0, 2).toLowerCase() + '\\' : (/^\\\\[^\\]+\\[^\\]+/.exec(p) || [''])[0]; if (!r) return false; if (!roots.has(r)) roots.set(r, fs.existsSync(r)); return !roots.get(r); };
  for (const it of items || []) {
    const bad = [];
    const dec = (v) => { try { return decodeURIComponent(v); } catch { return v; } };
    const target = String(it.target || '').replace(/^"|"$/g, '');
    const hidden = (p) => fs.existsSync(String(p).replace(/\.([a-z0-9]{2,5})$/i, '.rpsa$1')); // renamed by Retro Project: still there
    if (local(target) && !fs.existsSync(target) && !hidden(target) && !away(target)) bad.push('target');
    else if (local(target) && /\.lnk$/i.test(target) && process.platform === 'win32') { try { const l = shell.readShortcutLink(target); if (l.target && local(l.target) && !fs.existsSync(l.target) && !hidden(l.target) && !away(l.target)) bad.push('target'); } catch {} } // a shortcut to something that's gone
    for (const k of ['image', 'hero', 'icon', 'rom']) { const v = String(it[k] || '').replace(/^file:\/\/\/?/, ''); if (local(v) && !fs.existsSync(v) && !fs.existsSync(dec(v)) && !hidden(dec(v)) && !away(v)) bad.push(k); }
    for (const a of [].concat(it.args || [])) if (local(a) && /\.\w{2,4}$/.test(a) && !fs.existsSync(a) && !away(a)) bad.push('arg');
    if (bad.length) out.push({ id: it.id, bad });
  }
  return out;
});
// Captures leave one by one: to the Recycle Bin, or for good when you chose that. Only pictures and clips, never anything else
ipcMain.handle('shots:delete', async (_e, files, forGood) => {
  const out = { ok: [], bad: [] };
  for (const f of files || []) {
    if (typeof f !== 'string' || !path.isAbsolute(f) || !(IMG_RE.test(f) || VID_RE.test(f))) { out.bad.push(f); continue; }
    try { if (!fs.lstatSync(f).isFile()) throw new Error('not a file'); if (forGood) await fs.promises.unlink(f); else await shell.trashItem(f); out.ok.push(f); } catch (e) { out.bad.push(f); log('capture not deleted', f, e.message); }
  }
  log(`captures: ${out.ok.length} ${forGood ? 'deleted for good' : 'to the Recycle Bin'}${out.bad.length ? `, ${out.bad.length} could not go` : ''}`);
  return out;
});
ipcMain.handle('file:trash', async (_e, files) => { let n = 0; for (const f of files || []) { try { await shell.trashItem(f); n++; } catch (e) { log('trash failed', f, e.message); } } return n; });
ipcMain.handle('data:open', () => shell.openPath(app.getPath('userData')));
// Spotify's own volume in the Windows mixer (or the whole PC when Spotify isn't making sound)
ipcMain.handle('media:volume', (_e, level, target) => setAppVolume(level, target));
async function setAppVolume(level, target) {
  if (!target || target === 'spotify') { // "the music", whatever plays it
    if (musicCfg.kind === 'web') return (await musicJs(`vol(${Math.max(0, Math.min(100, Number(level) || 0)) / 100})`)) ? 'music' : 'none';
    target = musicCfg.proc || 'spotify';
  }
  return volumeRun(level, target);
}
function volumeRun(level, target) { return new Promise((resolve) => {
  if (process.platform !== 'win32') return resolve('none');
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ps', 'volume.ps1'), String(Math.round(Number(level) || 0)), String(target || 'spotify')], { windowsHide: true, timeout: 15000 }, (err, out, errOut) => {
    const last = String(out || '').trim().split(/\r?\n/).pop() || '';
    if (err || /^err:/.test(last)) log('volume failed', (last || String(errOut || err?.message || '')).slice(0, 700));
    resolve(err || /^err:/.test(last) ? 'none' : last);
  });
}); }
ipcMain.handle('notify', (_e, body) => { try { const { Notification } = require('electron'); if (Notification.isSupported()) new Notification({ title: 'Silver Bullet', body: String(body || ''), silent: true }).show(); } catch {} return true; });
// Closing: the app says goodbye first, then really quits (nothing stays running in the background)
let byeSaid = false;
ipcMain.handle('app:quit', () => { byeSaid = true; try { mainWin?.destroy(); } catch {} app.quit(); return true; });


// ---------- Video position inside web tabs (works in embedded players too) ----------
function qrSvgOf(text) {
  try {
    const QRCode = require('./qr/index.js'), L = require('./qr/QRErrorCorrectLevel.js');
    const q = new QRCode(-1, L.M); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  } catch (e) { log('qr failed', e.message); return ''; }
}
ipcMain.handle('qr:svg', (_e, text) => qrSvgOf(String(text || '')));
// "Watch with me": the friend asked to pause / play / go back a bit, and you said yes
// The video you're watching in this frame: also inside a player's own closed-off part (shadow root), and players whose
// length never comes ("Infinity", but the whole of it can be reached). A long one that's playing wins over one that isn't.
const PICK_VIDEO = `const len = (v) => { const d = v.duration; if (d && isFinite(d)) return d; try { const s = v.seekable; if (d === Infinity && s.length && s.start(0) < 1 && s.end(s.length - 1) > 300) return s.end(s.length - 1); } catch {} return 0; };
  let all = [...document.querySelectorAll('video')];
  if (!all.length && Date.now() - (window.__sbDeep || 0) > 4000) { window.__sbDeep = Date.now(); const walk = (root, n) => { for (const e of root.querySelectorAll('*')) if (e.shadowRoot) { all.push(...e.shadowRoot.querySelectorAll('video')); if (n < 4) walk(e.shadowRoot, n + 1); } }; walk(document, 0); window.__sbShadow = all; }
  else if (!all.length && window.__sbShadow) all = window.__sbShadow.filter((v) => v.isConnected);
  const rank = (v) => len(v) + (len(v) > 300 && !v.paused ? 1e6 : 0);
  const v = all.filter((v) => len(v) > 30).sort((a, b) => rank(b) - rank(a))[0];`;
// a podcast has no picture: when there's no long video, the page's sound player is the one
const PICK_ANY = PICK_VIDEO.replace('const v = ', 'let v = ') + ` v ||= [...document.querySelectorAll('audio')].filter((v) => len(v) > 60).sort((a, b) => rank(b) - rank(a))[0];`;
ipcMain.handle('video:ctl', (_e, wcId, what, arg) => eachFrame(wcId, (f) => f.executeJavaScript(`(() => {
  ${PICK_ANY}
  if (!v) return null;
  const w = ${JSON.stringify(String(what))};
  if (w === 'toggle') { if (v.paused) v.play(); else v.pause(); }
  else if (w === 'pause') v.pause();
  else if (w === 'play') { const p = v.play(); if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => {}); }); return !v.paused || true; }
  else if (w === 'back') v.currentTime = Math.max(0, v.currentTime - ${Number(arg) || 10});
  return true;
})()`, true))); // userGesture=true so autoplay is allowed in whatever frame holds the player
const VIDEO_JS = `(() => {
  ${PICK_ANY}
  if (!v) return null;
  const b = v.getBoundingClientRect();
  return { t: v.currentTime, d: len(v), playing: !v.paused, ended: v.ended, k: location.host + location.pathname, big: b.width * b.height > innerWidth * innerHeight * .2 };
})()`;
// The frame that holds the video is remembered: asked first next time, so a site full of ad frames isn't searched every
// second or two (that searching is what made pages stutter). When it isn't found, a full look happens at most every 6 s.
const videoFrame_ = new Map(); // web tab id -> { pid, rid, lastFull }
const frameKey = (f) => { try { return f.processId + ':' + f.routingId; } catch { return ''; } };
async function eachFrame(wcId, ask, best, ms = 1500) {
  const wc = webContents.fromId(wcId);
  if (!wc || wc.isDestroyed()) return null;
  // a frozen player (or a frame that left in the middle of the question) never answers: without a limit, "back" waited for it forever
  const fn = (f) => Promise.race([Promise.resolve().then(() => ask(f)).catch(() => null), new Promise((z) => setTimeout(() => z(null), ms))]);
  const memo = videoFrame_.get(wcId);
  let frames = []; try { frames = wc.mainFrame.framesInSubtree; } catch { return null; }
  if (memo?.key) {
    const f = frames.find((x) => frameKey(x) === memo.key);
    // (a short clip or a stopped one: a trailer on the page, an ad. The episode may be in another frame, so the others are asked again now and then)
    if (f) { try { const r = await fn(f); if (r && !(best && (r.d < 300 || !r.playing) && Date.now() - (memo.lastFull || 0) > 6000)) return r; } catch {} }
    memo.key = ''; memo.lastFull = 0; // the player is gone (another server, another page): look for the new one right away
  }
  // not found: looked for again soon at first (a page still loading its player), then less and less often, up to every 6 s
  if (memo && Date.now() - (memo.lastFull || 0) < Math.min(6000, 700 * (memo.miss || 1))) return null;
  const m = { key: '', lastFull: Date.now(), miss: (memo?.miss || 0) + 1 }; videoFrame_.set(wcId, m);
  if (best) { // every frame is asked, and the best answer is kept: long and playing, then long
    const rank = (r) => r.d + (r.d > 300 && r.playing ? 1e6 : 0);
    const got = await Promise.all(frames.map(fn));
    let k = -1; got.forEach((r, i) => { if (r && (k < 0 || rank(r) > rank(got[k]))) k = i; });
    if (k < 0) return null;
    m.key = frameKey(frames[k]); m.miss = 0; return got[k];
  }
  for (const f of frames) {
    try { const r = await fn(f); if (r) { m.key = frameKey(f); m.miss = 0; return r; } } catch {}
  }
  return null;
}
app.on('web-contents-created', (_e, c) => { const id = c.id; c.once('destroyed', () => videoFrame_.delete(id)); if (c.getType() === 'webview') c.on('did-navigate', () => videoFrame_.delete(id)); });
ipcMain.handle('video:state', (_e, wcId) => eachFrame(wcId, (f) => f.executeJavaScript(VIDEO_JS), true));
// ---------- Full screen on any site ----------
// Some sites never let their player go full screen (its frame isn't given permission, or there's no button at all). The app
// gives the permission where it can; where it can't, it does the job itself: the player is stretched over its own frame, and
// each frame over the page around it, so the video fills the window (and the window fills the screen).
const FS_PREP = `(() => { if (window.__sbFsP) return; window.__sbFsP = 1;
  const allow = (f) => { try { if (!f.hasAttribute('allowfullscreen')) f.setAttribute('allowfullscreen', ''); const a = f.getAttribute('allow') || '';
    if (!/fullscreen \\*/.test(a) || !/picture-in-picture \\*/.test(a)) f.setAttribute('allow', (a.split(';').filter((x) => x.trim() && !/^\\s*(fullscreen|picture-in-picture)/.test(x)).join(';') + '; fullscreen *; picture-in-picture *').replace(/^; /, '')); } catch {} };
  document.querySelectorAll('iframe').forEach(allow);
  try { new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'IFRAME') allow(n); else if (n.firstElementChild) n.querySelectorAll('iframe').forEach(allow); } }).observe(document, { childList: true, subtree: true }); } catch {}
  const say = (x) => console.debug('__sbfs:' + x);
  document.addEventListener('fullscreenerror', () => say('on'), true);
  if (document.fullscreenEnabled) return;
  let cur = null;
  const set = (el) => { const was = cur; cur = el; window.__sbFsEl = el; for (const t of ['fullscreenchange', 'webkitfullscreenchange']) (el || was || document).dispatchEvent(new Event(t, { bubbles: true })); };
  const on = function () { set(this); say('on'); return Promise.resolve(); }, off = () => { if (cur) { set(null); say('off'); } return Promise.resolve(); };
  window.__sbFsOff = () => { if (cur) set(null); };
  const get = (o, k, f) => { try { Object.defineProperty(o, k, { get: f, configurable: true }); } catch {} };
  for (const k of ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen']) Element.prototype[k] = on;
  HTMLVideoElement.prototype.webkitEnterFullscreen = HTMLVideoElement.prototype.webkitEnterFullScreen = on;
  for (const k of ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen']) document[k] = off;
  for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) get(document, k, () => true);
  for (const k of ['fullscreenElement', 'webkitFullscreenElement', 'webkitCurrentFullScreenElement']) get(document, k, () => cur);
  get(document, 'webkitIsFullScreen', () => !!cur);
})()`;
const FS_CSS = `html,body{overflow:hidden!important}
.sbFsA{transform:none!important;filter:none!important;backdrop-filter:none!important;perspective:none!important;contain:none!important;container-type:normal!important;will-change:auto!important;clip-path:none!important;mask:none!important;opacity:1!important;isolation:auto!important;mix-blend-mode:normal!important;overflow:visible!important;z-index:2147483646!important;animation:none!important;content-visibility:visible!important}
.sbFsE{position:fixed!important;left:0!important;top:0!important;right:0!important;bottom:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;aspect-ratio:auto!important;transform:none!important;filter:none!important;z-index:2147483647!important;background:#000!important}
.sbFsW{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;aspect-ratio:auto!important}
.sbFsV{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important}`;
const FS_LIB = `const clear = () => { document.getElementById('sbFsCss')?.remove(); for (const c of ['sbFsA', 'sbFsE', 'sbFsW', 'sbFsV']) document.querySelectorAll('.' + c).forEach((e) => e.classList.remove(c)); };
  const up = (e) => e.parentElement || (e.getRootNode && e.getRootNode().host) || null;
  const fill = (el, inner) => { clear(); const st = document.createElement('style'); st.id = 'sbFsCss'; st.textContent = ${JSON.stringify(FS_CSS)}; (document.head || document.documentElement).appendChild(st);
    el.classList.add('sbFsE'); if (inner && inner !== el) { inner.classList.add('sbFsV'); for (let e = up(inner); e && e !== el; e = up(e)) e.classList.add('sbFsW'); }
    for (let e = up(el); e && e !== document.documentElement; e = up(e)) e.classList.add('sbFsA');
    dispatchEvent(new Event('resize')); setTimeout(() => dispatchEvent(new Event('resize')), 300); };`;
const fillOn = new Set(); // web tabs whose video the app is stretching
const peekOn = new Set(); ipcMain.on('web:peek', (_e, id) => peekOn.add(id)); // the top bar is showing over this tab: said once, when the mouse is back on the page
async function videoFill(wcId, on) {
  const wc = webContents.fromId(wcId); if (!wc || wc.isDestroyed()) return false;
  const all = () => { try { return wc.mainFrame.framesInSubtree; } catch { return []; } };
  const js = (f, code) => Promise.race([f.executeJavaScript(code, true).catch(() => null), nap(2500).then(() => null)]);
  if (!on) { fillOn.delete(wcId); await Promise.all(all().map((f) => js(f, `(() => { ${FS_LIB} clear(); window.__sbFsOff?.(); dispatchEvent(new Event('resize')); return 1; })()`))); return true; }
  // the frame with the video (the one whose own full-screen button was pressed comes first)
  const marks = await Promise.all(all().map((f) => js(f, '!!window.__sbFsEl')));
  let f = all()[marks.indexOf(true)] || null;
  if (!f) { await eachFrame(wcId, (x) => x.executeJavaScript(VIDEO_JS), true); const k = videoFrame_.get(wcId)?.key; f = k ? all().find((x) => frameKey(x) === k) : null; }
  if (!f) return false;
  const ok = await js(f, `(() => { ${FS_LIB} ${PICK_VIDEO}
    let el = window.__sbFsEl; if (el === document.documentElement || el === document.body) el = null;
    const box = (e) => e.getBoundingClientRect(); let vid = v || document.querySelector('video');
    if (!el) { if (!vid) return false; el = vid; const b = box(vid); for (let e = up(vid); e && e !== document.body && e !== document.documentElement; e = up(e)) { const r = box(e); if (r.width > b.width * 1.15 + 4 || r.height > b.height * 1.15 + 4) break; el = e; } }
    fill(el, vid && (el.contains(vid) || el === vid) ? vid : null); return true; })()`);
  if (!ok) return false;
  // each frame around it, up to the page: the frame that holds the video fills it
  for (let kid = f, dad = f.parent; dad; kid = dad, dad = dad.parent) {
    const id = 'sbfs' + Math.random().toString(36).slice(2);
    const wait = js(dad, `new Promise((done) => { ${FS_LIB} const t = setTimeout(() => { removeEventListener('message', on, true); done(false); }, 1500);
      const on = (e) => { if (e.data !== '${id}') return; e.stopImmediatePropagation(); clearTimeout(t); removeEventListener('message', on, true); const all = (r) => [...r.querySelectorAll('iframe'), ...[...r.querySelectorAll('*')].filter((x) => x.shadowRoot).flatMap((x) => all(x.shadowRoot))]; const fr = all(document).find((x) => x.contentWindow === e.source); if (fr) fill(fr); done(!!fr); };
      addEventListener('message', on, true); })`);
    await nap(30); await js(kid, `parent.postMessage('${id}', '*')`);
    if (!(await wait)) { await videoFill(wcId, false); return false; }
  }
  fillOn.add(wcId); return true;
}
ipcMain.handle('video:fill', (_e, wcId, on) => videoFill(wcId, on));
// The video in a small window of its own (Chrome's own picture-in-picture): the same video goes on playing, nothing is loaded or
// drawn twice, so it costs nothing. 'on' | 'err …'; asked with nothing, it says how it is
ipcMain.handle('video:pip', async (_e, wcId, on) => (await eachFrame(wcId, (f) => f.executeJavaScript(`(async () => { ${PICK_VIDEO}
  const p = document.pictureInPictureElement; ${on === undefined ? "const id = (x) => performance.timeOrigin + '|' + x.currentSrc; return p ? { on: true, paused: p.paused, id: id(p) } : v ? { on: false, paused: v.paused, id: id(v) } : null;" : on ? "if (!v) return null; if (p === v) return 'on'; v.removeAttribute('disablepictureinpicture'); try { v.disablePictureInPicture = false; } catch {} try { await v.requestPictureInPicture(); return 'on'; } catch (e) { return 'err ' + e.name + ' ' + e.message; }" : "if (p) await document.exitPictureInPicture().catch(() => {}); return p ? 'off' : null;"} })()`, true), false, 4000)) || null);

// ---------- The songs in a small window of their own (always on top, moved and sized as you like) ----------
// Three ways it comes: 'stay' (the button on the player), 'flash' (your key: five seconds, the mouse on it keeps it) and 'auto' (you left the
// app while a song plays: it waits at the bottom right until you're back). It comes without taking the keyboard (showInactive), but it has to be
// a window that CAN be focused: Windows throws away every press on one that can't, so none of its buttons did anything with a real mouse. Dragged anywhere, and
// folded to a small tab at the screen's edge with the arrow on its left (or by throwing it at the edge)
let miniWin = null, miniKind = '', miniT = 0, miniTab = null, miniDrag = null, miniMove = null, miniFull = null, peekOff = false, covered = false;
const MINI = { w: 384, h: 186, tw: 48, th: 104, gap: 14 }, MINI_FILE = () => path.join(app.getPath('userData'), 'mini.json'), AUTO_FILE = () => path.join(app.getPath('userData'), 'mini-auto.json');
const miniUp = () => !!miniWin && !miniWin.isDestroyed() && miniWin.isVisible();
const readBox = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, clampIn = (v, lo, hi) => Math.round(Math.max(lo, Math.min(Math.max(lo, hi), v)));
const miniInside = (b) => { const a = screen.getDisplayMatching(b).workArea; return { ...b, x: clampIn(b.x, a.x, a.x + a.width - b.width), y: clampIn(b.y, a.y, a.y + a.height - b.height) }; }; // (a screen that's gone: onto the nearest one)
const miniCorner = () => { const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; return { width: MINI.w, height: MINI.h, x: a.x + a.width - MINI.w - MINI.gap, y: a.y + a.height - MINI.h - MINI.gap }; };
const miniAuto = () => { const b = readBox(AUTO_FILE()); return Number.isFinite(b?.x) && Number.isFinite(b?.y) ? miniInside({ width: MINI.w, height: MINI.h, x: b.x, y: b.y }) : miniCorner(); };
function miniSaved() { const b = readBox(MINI_FILE()); return b?.width >= 300 && b.height >= 112 && screen.getAllDisplays().some((d) => b.x > d.bounds.x - 50 && b.x < d.bounds.x + d.bounds.width - 60 && b.y >= d.bounds.y - 10 && b.y < d.bounds.y + d.bounds.height - 40) ? b : null; }
const miniTell = (moving) => { try { miniWin?.webContents.send('mini:look', { moving: moving === true, tab: miniTab?.side || '', w: miniFull?.width || MINI.w, h: miniFull?.height || MINI.h, side: miniSide() }); } catch {} };
const miniPut = (b) => { try { miniWin.setBounds({ x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }); } catch {} };
function miniSide(b = miniFull) { if (!b) return 'right'; const a = screen.getDisplayMatching(b).workArea; return b.x + b.width / 2 < a.x + a.width / 2 ? 'left' : 'right'; } // the edge it's nearer to
function miniKeep() { // where you left it, for next time
  if (miniKind === 'flash' || !miniFull) return; const auto = miniKind === 'auto'; try { fs.writeFileSync(auto ? AUTO_FILE() : MINI_FILE(), JSON.stringify(auto ? { x: miniFull.x, y: miniFull.y, tab: !!miniTab } : miniFull)); } catch {}
}
const miniHide = () => { clearTimeout(miniT); miniStop(); clearInterval(miniMove); miniMove = null; if (miniUp()) { try { miniWin.hide(); } catch {} } miniKind = miniKind === 'stay' ? 'stay' : ''; try { songsWc()?.send('mini:cmd', 'hidden'); } catch {} };
const miniGo = (ms) => { clearTimeout(miniT); miniT = setTimeout(() => { if (miniKind === 'flash') miniHide(); }, ms); };
// fold / unfold: the window's far side stays at the screen's edge and it narrows into it, so nothing slides onto a second screen
function miniSlide(from, to, side, done) {
  clearInterval(miniMove); const t0 = Date.now(), ms = 150; const edge = side === 'right' ? 1 : 0, r = (b) => b.x + b.width * edge;
  miniMove = setInterval(() => {
    if (!miniWin || miniWin.isDestroyed()) { clearInterval(miniMove); miniMove = null; return; } const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - (1 - k) ** 3, at = (p, q) => p + (q - p) * e, w = at(from.width, to.width);
    if (k >= 1) { clearInterval(miniMove); miniMove = null; miniPut(to); done?.(); return; } miniPut({ x: at(r(from), r(to)) - w * edge, y: at(from.y, to.y), width: w, height: at(from.height, to.height) });
  }, 12);
}
const miniTabBox = (side, y) => { const a = screen.getDisplayMatching(miniFull).workArea; return { x: side === 'right' ? a.x + a.width - MINI.tw : a.x, y: clampIn(y, a.y, a.y + a.height - MINI.th), width: MINI.tw, height: MINI.th }; };
function miniFold(side = miniSide(), now) {
  if (!miniWin || miniWin.isDestroyed() || miniTab || !miniFull) return; const from = miniWin.getBounds(); miniTab = { side }; try { miniWin.setMinimumSize(24, 48); } catch {}
  const to = miniTabBox(side, miniFull.y + (miniFull.height - MINI.th) / 2); miniTell(!now); miniKeep(); if (now) return miniPut(to); miniSlide(from, to, side, () => { miniTell(); const b = miniWin.getBounds(); if (Math.abs(b.width - to.width) > 2 || Math.abs(b.height - to.height) > 2) { log('songs tab: asked', JSON.stringify(to), 'got', JSON.stringify(b)); if (side === 'right') try { miniWin.setPosition(Math.round(to.x + to.width - b.width), b.y); } catch {} } }); // (Windows has a narrowest width of its own: 48. None of it goes onto the next screen)
}
function miniUnfold(now) {
  if (!miniWin || miniWin.isDestroyed() || !miniTab) return; const side = miniTab.side, a = screen.getDisplayMatching(miniWin.getBounds()).workArea, t = miniWin.getBounds(); miniTab = null;
  const to = miniFull = miniInside({ ...miniFull, x: side === 'right' ? a.x + a.width - miniFull.width - MINI.gap : a.x + MINI.gap, y: t.y + (t.height - miniFull.height) / 2 }); const end = () => { try { miniWin.setMinimumSize(300, 112); } catch {} miniTell(); miniKeep(); };
  miniTell(true); if (now) { miniPut(to); return end(); } miniSlide(t, to, side, end);
}
// dragging is done here, by following the mouse: so it can catch the edges, and the same way on every screen
const miniStop = () => { if (miniDrag) clearInterval(miniDrag.t); miniDrag = null; };
function miniGrab() {
  if (!miniUp() || miniMove) return; miniStop(); const b = miniWin.getBounds(), c = screen.getCursorScreenPoint(), t0 = Date.now(); miniDrag = { b, x: c.x - b.x, y: c.y - b.y };
  miniDrag.t = setInterval(() => {
    if (!miniUp() || Date.now() - t0 > 60000) return miniStop(); const p = screen.getCursorScreenPoint(); if (p.x === miniDrag.lx && p.y === miniDrag.ly) return; miniDrag.lx = p.x; miniDrag.ly = p.y;
    if (miniTab) return miniPut({ ...b, y: miniTabBox(miniTab.side, p.y - miniDrag.y).y }); // the tab only goes up and down its edge
    const a = screen.getDisplayNearestPoint(p).workArea; let x = p.x - miniDrag.x, y = p.y - miniDrag.y; const near = (v, e) => Math.abs(v - e) < 18;
    if (near(x, a.x + MINI.gap)) x = a.x + MINI.gap; else if (near(x + b.width, a.x + a.width - MINI.gap)) x = a.x + a.width - b.width - MINI.gap; if (near(y, a.y + MINI.gap)) y = a.y + MINI.gap; else if (near(y + b.height, a.y + a.height - MINI.gap)) y = a.y + a.height - b.height - MINI.gap;
    miniPut({ ...b, x, y });
  }, 10);
}
function miniDrop() {
  if (!miniDrag) return; const moved = miniDrag.lx !== undefined, w = miniDrag.b.width, h = miniDrag.b.height; miniStop(); if (!moved || !miniUp()) return; const b = { ...miniWin.getBounds(), width: w, height: h };
  if (miniTab) { miniFull = { ...miniFull, y: Math.round(b.y + (b.height - miniFull.height) / 2) }; return miniKeep(); }
  const p = screen.getCursorScreenPoint(), a = screen.getDisplayNearestPoint(p).workArea, over = b.x + w - (a.x + a.width) > w * .4 || p.x >= a.x + a.width - 3 ? 'right' : a.x - b.x > w * .4 || p.x <= a.x + 2 ? 'left' : '';
  miniFull = miniInside({ ...b, x: clampIn(b.x, a.x, a.x + a.width - w) }); if (over) return miniFold(over); // thrown at the edge: it folds there
  miniPut(miniFull); miniTell(); miniKeep();
}
function miniOpen(kind) {
  const had = !!miniWin && !miniWin.isDestroyed();
  if (had && miniUp() && miniKind === 'stay' && kind !== 'stay') { if (miniTab && kind === 'flash') miniUnfold(); miniWin.moveTop(); return true; } // it's already out to stay
  if (had && miniUp() && miniKind === 'auto' && kind === 'flash') { miniUnfold(); return true; }
  clearTimeout(miniT); miniStop(); clearInterval(miniMove); miniMove = null; miniKind = kind; miniTab = null; const top = kind === 'stay' ? 'floating' : 'screen-saver', C = miniCorner();
  miniFull = kind === 'auto' ? miniAuto() : kind === 'flash' ? C : miniSaved() || C; const folded = kind === 'auto' && !!readBox(AUTO_FILE())?.tab;
  const show = () => { if (!miniWin || miniWin.isDestroyed() || !miniKind) return; miniTell(); if (folded) miniFold(undefined, true); miniWin.showInactive(); miniWin.moveTop(); if (kind === 'flash') miniGo(5000); };
  if (had) { try { miniWin.setMinimumSize(300, 112); miniPut(miniFull); miniWin.setAlwaysOnTop(true, top); } catch {} show(); return true; }
  miniWin = new BrowserWindow({ ...miniFull, minWidth: 300, minHeight: 112, frame: false, show: false, resizable: true, maximizable: false, fullscreenable: false, skipTaskbar: true, backgroundColor: '#12151c', title: 'Silver Bullet', icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'minipre.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  miniWin.setAlwaysOnTop(true, top); let t = 0; const sized = () => { if (miniTab || miniMove || miniDrag || miniKind !== 'stay') return; clearTimeout(t); t = setTimeout(() => { if (miniTab || miniMove || miniDrag || miniKind !== 'stay' || !miniUp()) return; miniFull = miniWin.getBounds(); miniTell(); miniKeep(); }, 400); }; miniWin.on('move', sized); miniWin.on('resize', sized);
  miniWin.once('ready-to-show', show); miniWin.webContents.on('did-finish-load', miniTell); miniWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  miniWin.on('closed', () => { miniStop(); clearInterval(miniMove); miniMove = null; miniWin = null; miniKind = ''; miniTab = null; clearTimeout(miniT); try { songsWc()?.send('mini:cmd', 'closed'); } catch {} }); miniWin.loadFile(path.join(__dirname, 'mini.html')); return true;
}
const miniFeed = () => { try { songsWc()?.send('mini:cmd', 'flash'); } catch {} };
const songFlash = () => { miniOpen('flash'); miniFeed(); };
const miniBack = () => { covered = peekOff = false; if (miniKind === 'auto') miniHide(); }; // you're in the app again
// you pressed another program on the screen the app fills: it's behind now, the same as leaving it (another screen doesn't count, the app still shows)
function leftApp(win) { setTimeout(() => { try {
  if (win.isDestroyed() || win.isFocused() || BrowserWindow.getFocusedWindow() || hiddenNow() || !(win.isMaximized() || win.isFullScreen())) return;
  if (screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id !== screen.getDisplayMatching(win.getBounds()).id) return; covered = true; songPeek();
} catch {} }, 700); }
ipcMain.handle('mini:open', (_e, flash) => miniOpen(flash ? 'flash' : 'stay'));
// the key itself, wherever you are. '' = none. Answers whether Windows gave it (another program may hold it)
let songKey = ''; ipcMain.handle('song:hotkey', (_e, k) => {
  try { if (songKey) globalShortcut.unregister(songKey); } catch {} songKey = ''; if (!k) return true;
  try { if (globalShortcut.register(k, () => { if (miniUp() && miniKind !== 'stay' && !miniTab) { if (miniKind === 'auto') peekOff = true; return miniHide(); } songFlash(); })) { songKey = k; return true; } } catch (e) { log('song key', e.message); } return false;
});
ipcMain.handle('mini:close', () => { try { miniWin?.close(); } catch {} return true; });
ipcMain.on('mini:state', (_e, s) => { try { miniWin?.webContents.send('mini:state', s); } catch {} });
ipcMain.on('mini:cmd', (e, c, v) => { if (!miniWin || e.sender !== miniWin.webContents) return; if (c === 'over') { if (miniKind === 'flash') v ? clearTimeout(miniT) : miniGo(5000); return; }
  if (c === 'grab') return miniGrab(); if (c === 'drop') return miniDrop(); if (c === 'fold') return miniFold(); if (c === 'unfold') return miniUnfold();
  if (c === 'corner') { if (miniTab) return; const from = miniFull; miniFull = { ...miniFull, ...(({ x, y, width, height }) => ({ x: x + width - from.width, y: y + height - from.height }))(miniCorner()) }; miniPut(miniFull); miniTell(); return miniKeep(); }
  if (c === 'close' && miniKind !== 'stay') { if (miniKind === 'auto') peekOff = true; return miniHide(); } if (c === 'back') { try { showApp(); } catch {} } songsWc()?.send('mini:cmd', c, v); });
ipcMain.handle('video:seek', (_e, wcId, t) => eachFrame(wcId, (f) => f.executeJavaScript(`(() => {
  ${PICK_ANY}
  if (!v) return null;
  v.currentTime = ${Number(t) || 0};
  return true;
})()`)));

// ⏭ skip intro: a tiny grey picture (9×8) of the video right now, taken inside the frame that plays it.
// When the site's video can't be read that way (it comes from another site without permission), a picture of the
// whole tab is used instead (the video fills most of it).
const HASH_JS = `(() => {
  ${PICK_VIDEO}
  if (!v) return null;
  const out = { t: v.currentTime, d: len(v), playing: !v.paused && !v.ended && v.readyState >= 2 };
  if (Date.now() - (window.__sbMv || 0) < 1500) { out.busy = true; return out; } // the mouse is on the player (its bar is drawing): leave it alone
  if (!out.playing || window.__sbHashBad) return out;
  try {
    const c = window.__sbHashC || (window.__sbHashC = document.createElement('canvas')); c.width = 9; c.height = 8;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(v, 0, 0, 9, 8);
    const d = x.getImageData(0, 0, 9, 8).data, g = [];
    for (let i = 0; i < d.length; i += 4) g.push(Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114));
    out.g = g;
  } catch (e) { window.__sbHashBad = true; out.bad = true; }
  return out;
})()`;
// ---------- The picture went black while the sound goes on ----------
// It happens when a game takes over the screen or the memory: nothing crashes and the minute goes on, but the picture is gone and nothing
// brings it back. Two looks a few seconds apart are compared: what the player has (light or dark, and do its pictures still move on) and
// what the tab shows. app.js decides (see "eye" there), and video:mend repairs it: 1 draws it all again, 2 also makes the player decode anew
const SEEN_JS = `(() => { ${PICK_VIDEO}
  if (!v || !v.videoWidth) return null; const b = v.getBoundingClientRect(), o = { t: v.currentTime, playing: !v.paused && !v.ended && !v.seeking && v.readyState >= 3, n: v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : -1, big: b.width >= innerWidth * .55 && b.height >= innerHeight * .55, lum: -1 };
  if (o.playing && !window.__sbSeenBad) try { const c = window.__sbSeenC ||= document.createElement('canvas'); c.width = 16; c.height = 9; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 16, 9); const d = x.getImageData(0, 0, 16, 9).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); o.lum = m; } catch { window.__sbSeenBad = true; }
  return o; })()`;
ipcMain.handle('video:seen', async (_e, wcId) => {
  const wc = webContents.fromId(wcId); if (!wc || wc.isDestroyed()) return null; const host = BrowserWindow.fromWebContents(wc.hostWebContents || wc); if (host && (host.isMinimized() || !host.isVisible())) return null; // (nobody sees it)
  const r = await eachFrame(wcId, (f) => f.executeJavaScript(SEEN_JS)); if (!r?.playing) return r; r.shown = -1;
  try { const b = await wc.executeJavaScript('[innerWidth, innerHeight]'), [w, h] = b || [0, 0]; if (!(w > 100 && h > 100)) return r;
    const img = await Promise.race([wc.capturePage({ x: Math.round(w * .3), y: Math.round(h * .3), width: Math.round(w * .4), height: Math.round(h * .4) }), nap(3000)]); if (!img || img.isEmpty()) return r;
    const p = img.resize({ width: 32, height: 18, quality: 'low' }).toBitmap(); let m = 0; for (let i = 0; i + 3 < p.length; i += 4) m = Math.max(m, p[i], p[i + 1], p[i + 2]); r.shown = m; } catch {}
  return r;
});
const redraw = (win, hard) => { try { if (!win || win.isDestroyed()) return; win.webContents.invalidate(); if (hard && win.isFullScreen()) { win.setFullScreen(false); setTimeout(() => { try { win.setFullScreen(true); } catch {} }, 250); } else if (hard && win.isMaximized()) { win.unmaximize(); setTimeout(() => { try { win.maximize(); } catch {} }, 250); } else if (!win.isMaximized() && !win.isFullScreen() && !win.isMinimized()) { const [w, h] = win.getSize(); win.setSize(w, h + 1); setTimeout(() => { try { const s = win.getSize(); if (s[0] === w && s[1] === h + 1) win.setSize(w, h); } catch {} }, 120); } } catch {} }; // (by itself it never comes to the front, so the game keeps the screen; hard = you pressed the button)
ipcMain.handle('video:mend', async (_e, wcId, step, hard) => {
  const wc = webContents.fromId(wcId); if (!wc || wc.isDestroyed()) return false; const host = BrowserWindow.fromWebContents(wc.hostWebContents || wc); redraw(host, !!hard); try { wc.invalidate(); } catch {} if (!step) return true;
  let st = {}; try { st = app.getGPUFeatureStatus(); } catch {} log('web: the picture is black, step', step, 'drawing', st.gpu_compositing || '?', 'video', st.video_decode || '?', vulkan ? 'vulkan' : 'usual', 'free memory', Math.round(require('os').freemem() / 1048576) + 'MB', 'game', restState.exe || 'no');
  if (fillOn.has(wcId)) { await videoFill(wcId, false); await videoFill(wcId, true); }
  return eachFrame(wcId, (f) => f.executeJavaScript(`(() => { ${PICK_VIDEO} if (!v) return null; const was = v.style.getPropertyValue('display'), pr = v.style.getPropertyPriority('display'); v.style.setProperty('display', 'none', 'important'); void v.offsetHeight; setTimeout(() => { if (was) v.style.setProperty('display', was, pr); else v.style.removeProperty('display'); }, 40); ${step > 1 ? 'v.currentTime = Math.max(0, v.currentTime - .4);' : ''} return true; })()`));
});
app.whenReady().then(() => screen.on('display-metrics-changed', () => { if (restState.web) setTimeout(() => redraw(mainWin), 1500); })); // a game changed the screen under the video

ipcMain.handle('video:hash', async (_e, wcId) => {
  const r = await eachFrame(wcId, (f) => f.executeJavaScript(HASH_JS));
  if (!r || !r.playing || r.g || r.busy) return r;
  try { // the whole tab, made tiny
    const wc = webContents.fromId(wcId); if (!wc || wc.isDestroyed()) return r;
    // only the middle of the tab (where the video is), and shrunk the quick way: a full 1440p capture every second,
    // shrunk carefully, held up the app for a moment each time (the episode and the mouse stuttered)
    let img = null;
    try { const b = await wc.executeJavaScript('[innerWidth, innerHeight]'); const [w, h] = b || [0, 0]; if (w > 100 && h > 100) img = await wc.capturePage({ x: Math.round(w * 0.2), y: Math.round(h * 0.2), width: Math.round(w * 0.6), height: Math.round(h * 0.6) }); } catch {}
    if (!img) img = await wc.capturePage(); if (img.isEmpty()) return r;
    const bmp = img.resize({ width: 9, height: 8, quality: 'low' }).toBitmap(); // BGRA
    const g = []; for (let i = 0; i + 3 < bmp.length && g.length < 72; i += 4) g.push(Math.round(bmp[i + 2] * 0.299 + bmp[i + 1] * 0.587 + bmp[i] * 0.114));
    if (g.length === 72) { r.g = g; r.page = true; }
  } catch {}
  return r;
});

// ---------- Music (media keys control Spotify or whatever player is active) ----------
const MEDIA_VK = { playpause: 0xB3, next: 0xB0, prev: 0xB1, volup: 0xAF, voldown: 0xAE };
ipcMain.handle('media:key', (_e, key) => mediaKeyPress(key));
async function mediaKeyPress(key) {
  if (/^(play|playpause|next|prev)$/.test(key)) {
    if (musicCfg.native) { try { songsWc().send('music:key', key); return true; } catch { return false; } } // our own player: its queue decides
    if (musicCfg.kind === 'web' && musicWc()) return !!(await musicJs(`key('${key}')`));
    // another program: told directly (the keyboard's media keys go to whatever played last); the keys are the fallback
    if (musicCfg.kind === 'app' && musicCfg.match !== 'Spotify') { const r = await mediaAskPc('key ' + key, 5000); if (r?.ok && !r.none) return true; }
  }
  return mediaVk(key);
}
function mediaVk(key) { return new Promise((resolve) => {
  const vk = MEDIA_VK[key];
  if (!vk || process.platform !== 'win32') return resolve(false);
  const ps = `Add-Type -Name K -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, System.UIntPtr e);'; [W.K]::keybd_event(${vk},0,1,[UIntPtr]::Zero); [W.K]::keybd_event(${vk},0,3,[UIntPtr]::Zero)`;
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', ps], { windowsHide: true }, (err) => resolve(!err));
}); }

ipcMain.handle('pick:file', async (_e, kind) => {
  const filters = kind === 'image' ? [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }]
    : kind === 'media' ? [{ name: 'Image or video', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov', 'mkv'] }]
    : kind === 'torrent' ? [{ name: 'Torrent', extensions: ['torrent'] }]
    : kind === 'audio' ? [{ name: 'Music', extensions: ['mp3', 'ogg', 'wav', 'flac', 'm4a', 'opus'] }]
    : [{ name: 'All files', extensions: ['*'] }];
  const r = await dialog.showOpenDialog({ properties: ['openFile'], filters });
  return r.canceled ? null : r.filePaths[0];
});

// fonts of yours: copied into the app's own folder, so moving the file later breaks nothing. The name is the one written inside the font
const fontName = (b) => { try { // (the "name" table of a ttf/otf; woff files are packed, those go by the file's name)
  const n = b.readUInt16BE(4); for (let i = 0; i < n; i++) { const o = 12 + i * 16; if (b.toString('latin1', o, o + 4) !== 'name') continue; const t = b.readUInt32BE(o + 8), c = b.readUInt16BE(t + 2), st = t + b.readUInt16BE(t + 4); for (const id of [16, 1]) for (let k = 0; k < c; k++) { const r = t + 6 + k * 12; if (b.readUInt16BE(r) !== 3 || b.readUInt16BE(r + 6) !== id || b.readUInt16BE(r + 4) !== 0x409) continue; const a = st + b.readUInt16BE(r + 10); return Buffer.from(b.subarray(a, a + b.readUInt16BE(r + 8))).swap16().toString('utf16le'); } } } catch {} return ''; };
ipcMain.handle('font:add', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Fonts', extensions: ['ttf', 'otf', 'woff', 'woff2'] }] }); if (r.canceled) return null;
  const dir = path.join(app.getPath('userData'), 'fonts'), out = []; fs.mkdirSync(dir, { recursive: true });
  for (const f of r.filePaths.slice(0, 12)) try { const b = await fs.promises.readFile(f), m = b.toString('latin1', 0, 4); if (b.length > 40e6 || !/^(\0\x01\0\0|OTTO|true|wOFF|wOF2)$/.test(m)) continue; const n = (fontName(b) || path.basename(f, path.extname(f))).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 40) || 'خطي', to = path.join(dir, require('crypto').createHash('sha1').update(b).digest('hex').slice(0, 12) + path.extname(f).toLowerCase()); await fs.promises.writeFile(to, b); out.push({ n, f: to }); } catch (x) { log('font', x.message); }
  return out;
});

// ---------- Steam import ----------
function parseVdf(text) {
  const root = {}; const stack = [root]; let key = null;
  const re = /"((?:[^"\\]|\\.)*)"|([{}])/g; let m;
  while ((m = re.exec(text))) {
    const cur = stack[stack.length - 1];
    if (m[2] === '{') { const o = {}; cur[key] = o; stack.push(o); key = null; }
    else if (m[2] === '}') { stack.pop(); key = null; }
    else if (key === null) key = m[1].replace(/\\\\/g, '\\');
    else { cur[key] = m[1].replace(/\\\\/g, '\\'); key = null; }
  }
  return root;
}
const getCI = (o, k) => o && Object.entries(o).find(([kk]) => kk.toLowerCase() === k.toLowerCase())?.[1];
const readText = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
// Steam's library list: the registry says "c:/program files (x86)/steam", its own file "C:\\Program Files (x86)\\Steam".
// Same folder: kept once (otherwise every game there was read twice).
class SteamLibs extends Set {
  add(p) { const full = path.resolve(String(p)); const k = full.toLowerCase(); if (!this._k) this._k = new Set(); if (this._k.has(k)) return this; this._k.add(k); return super.add(full); }
}

function steamRoot() {
  return new Promise((resolve) => {
    execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], (err, out) => {
      const m = !err && /SteamPath\s+REG_SZ\s+(.+)/i.exec(out || '');
      const guess = m ? m[1].trim() : 'C:\\Program Files (x86)\\Steam';
      resolve(fs.existsSync(guess) ? guess : null);
    });
  });
}

// ---------- 📱 the phone/iPad player for your sites ----------
// The phone can't use this app's browser (its logins, the ad blocker, the site fixes), so the PC does the browsing: it opens
// the episode in a hidden window, finds the video servers, the next episode and the season's episodes, and hands the phone
// just that. The phone shows the player alone (no site, no ads) and can't be thrown to another page by the player.
const PEEK_JS = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const AD = /(doubleclick|googlesyndication|popads|popcash|propellerads|exoclick|exosrv|juicyads|adsterra|a-ads|hilltopads|adcash|onclickads|clickadu|trafficjunky|mgid|revcontent|taboola|outbrain|adnxs|monetag|highperformanceformat|bidgear|yllix|disqus|facebook|twitter|google|stripe|recaptcha|hcaptcha|cloudflare|gstatic|youtube-nocookie)\\./i;
  const base = (h) => String(h || '').replace(/^www\\./, '').split('.').slice(-2).join('.');
  const abs = (v) => { try { return new URL(v, location.href).href; } catch { return ''; } };
  const isPlayer = (src) => { try { const u = new URL(src, location.href); return /^https?:$/.test(u.protocol) && base(u.hostname) !== base(location.hostname) && !AD.test(u.hostname); } catch { return false; } };
  const mainFrame = () => { let best = '', area = 0; for (const f of document.querySelectorAll('iframe')) { const src = f.src || f.dataset.src || ''; if (!isPlayer(src)) continue; const r = f.getBoundingClientRect(); const a = Math.max(1, r.width * r.height); if (a > area) { area = a; best = abs(src); } } return best; };
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const K = window.__sbKit || {};
  const epIn = K.epIn || (() => 0);
  const clean = (t) => String(t || '').replace(/\\s+/g, ' ').trim();
  const out = { ok: true, url: location.href, title: clean(document.title), servers: [], next: '', prev: '', eps: [], watch: '', ep: 0 };
  const seen = new Set();
  const add = (name, src) => { if (!src || seen.has(src) || !isPlayer(src)) return; seen.add(src); out.servers.push({ name: clean(name).slice(0, 30), src }); };
  // 1) server buttons that carry the player's address
  for (const b of [...document.querySelectorAll('[data-watch],[data-embed],[data-link],[data-url],[data-server],[data-frame],[data-src]')].filter((e) => !/^(IFRAME|IMG|SCRIPT|VIDEO|SOURCE)$/.test(e.tagName)).slice(0, 40)) {
    for (const k of ['data-watch', 'data-embed', 'data-link', 'data-url', 'data-frame', 'data-src', 'data-server']) {
      let v = b.getAttribute(k) || '', src = '';
      if (/^(https?:)?\\/\\//.test(v)) src = abs(v);
      else if (/<iframe/i.test(v)) { const m = /src=["']([^"']+)/.exec(v); if (m) src = abs(m[1]); }
      else if (/^[A-Za-z0-9+/=]{24,}$/.test(v)) { try { const d = atob(v); if (/^https?:/.test(d)) src = d; else { const m = /src=["']([^"']+)/.exec(d); if (m) src = abs(m[1]); } } catch {} }
      if (src && isPlayer(src)) { add(b.textContent, src); break; }
    }
  }
  // 2) server buttons that load the player when pressed: press each and note what loads (also when only some of the
  //    buttons carried an address: the others are servers too)
  const btnCount = [...document.querySelectorAll('[class*="erver"] li, li[data-server], [class*="erver-item"], [class*="erver--item"]')].filter(vis).length;
  if (out.servers.length < Math.min(2, btnCount) || !out.servers.length) {
    const list = [...document.querySelectorAll('[class*="erver"] li, [class*="erver"] button, [class*="erver-item"], li[data-server], [class*="watch"] ul li, [class*="Watch"] ul li')].filter(vis).filter((b) => !b.querySelector('a[href^="http"]:not([href*="#"])') || /\\b(server|سيرفر)\\b/i.test(b.textContent)).slice(0, 10);
    const first = mainFrame(); if (first) add(list[0] ? list[0].textContent : '', first);
    for (const b of list) { const before = mainFrame(); try { b.click(); } catch {} for (let i = 0; i < 14; i++) { await sleep(300); const now = mainFrame(); if (now && now !== before) break; } add(b.textContent, mainFrame()); }
  }
  if (!out.servers.length) { const m = mainFrame(); if (m) add('', m); }
  if (!out.servers.length) { const v = document.querySelector('video[src^="http"]') || document.querySelector('video source[src^="http"]'); if (v) out.servers.push({ name: '', src: v.src || v.getAttribute('src'), video: true }); }
  // an episode page that leads to its own watch page
  if (!out.servers.length) { const here = location.href.split('#')[0]; const a = [...document.querySelectorAll('a[href]')].find((x) => x.host === location.host && x.href.split('#')[0] !== here && (/\\/watch\\/?$/i.test(x.pathname) || /^\\s*(مشاهدة|شاهد|watch)\\b/i.test(x.textContent))); if (a) out.watch = a.href; }
  try { out.next = (await Promise.race([window.__sbNext ? window.__sbNext() : null, sleep(5000)])) || ''; } catch {}
  // this show's episodes on the page
  let path = location.pathname; try { path = decodeURIComponent(path); } catch {}
  out.ep = epIn(document.title) || epIn(path.replace(/[-_/]+/g, ' '));
  const key = (h) => (K.showKey ? K.showKey(h) : '');
  const all = [];
  for (const a of document.querySelectorAll('a[href]')) {
    if (a.host !== location.host) continue;
    const n = epIn(a.textContent) || (K.hrefText ? epIn(K.hrefText(a)) : 0); if (!n) continue;
    all.push({ n, u: a.href.split('#')[0], k: key(a.href) });
  }
  // this show: the page's own address, or the next episode's, or the show most of the episode links belong to
  let me = key(location.href);
  if (!all.some((e) => e.k === me)) me = out.next ? key(out.next) : '';
  if (!all.some((e) => e.k === me)) { const c = {}; for (const e of all) c[e.k] = (c[e.k] || 0) + 1; me = Object.keys(c).sort((x, y) => c[y] - c[x])[0] || ''; }
  for (const e of all) { if (e.k !== me || out.eps.some((x) => x.u === e.u || x.n === e.n)) continue; out.eps.push({ n: e.n, u: e.u }); if (out.eps.length >= 200) break; }
  out.eps.sort((x, y) => x.n - y.n);
  const pv = out.eps.find((e) => e.n === out.ep - 1); if (pv) out.prev = pv.u;
  if (!out.next) { const nx = out.eps.find((e) => e.n === out.ep + 1); if (nx) out.next = nx.u; }
  return out;
})()`;
const peekCache = new Map(); // address → { at, r }
const peekBusy = new Map(); // address → the answer on its way
let peekWin = null, peekQ = Promise.resolve(), peekIdle = 0;
async function webResolve(url, home) {
  if (!/^https?:\/\//i.test(url || '')) return { ok: false };
  const hit = peekCache.get(url); if (hit && Date.now() - hit.at < (hit.r.servers.length > 1 ? 20 : 2) * 60000) return hit.r;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const run = async () => {
    if (!peekWin || peekWin.isDestroyed()) {
      peekWin = new BrowserWindow({ show: false, width: 1280, height: 800, skipTaskbar: true, focusable: false, webPreferences: { partition: 'persist:preview', contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
      peekWin.webContents.setAudioMuted(true);
      peekWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      // the page sending itself to another site on its own (a full-page ad: "Toggle VPN"…) is stopped; only the
      // addresses this reader opens itself, and the site's own server redirects (a site moving house), go through
      peekWin.webContents.on('will-navigate', (e, u) => { try { const b = (h) => h.replace(/^www\./, '').split('.').slice(-2).join('.'); if (!peekWin._ok?.has(b(new URL(u).hostname))) e.preventDefault(); } catch { e.preventDefault(); } });
      // a redirect may only go to a site of the same name (topcinema.guru → topcinema.fan); an old address that was
      // taken over and now forwards to ads is stopped there
      peekWin.webContents.on('will-redirect', (e, u, _inPlace, isMain) => { if (!isMain) return; try { const b = (h) => h.replace(/^www\./, '').split('.').slice(-2).join('.'); const nb = b(new URL(u).hostname); if (peekWin._ok?.has(nb)) return; const kin = (x, y) => { x = x.split('.')[0]; y = y.split('.')[0]; let i = 0; while (i < x.length && x[i] === y[i]) i++; return x === y || i >= Math.max(6, Math.min(x.length, y.length) * 0.75); }; if ([...(peekWin._ok || [])].some((x) => kin(x, nb))) peekWin._ok.add(nb); else { log('phone player: stopped a redirect to', nb); e.preventDefault(); } } catch { e.preventDefault(); } });
    }
    peekWin._ok = new Set(); peekWin._err = '';
    if (!peekWin._errHooked) { peekWin._errHooked = true; peekWin.webContents.on('did-fail-load', (_e, code, desc, u, isMain) => { if (isMain) peekWin._err = `${code} ${desc} ${String(u).slice(0, 80)}`; }); }
    const wc = peekWin.webContents;
    const bad = () => { const u = wc.getURL(); return !u || u.startsWith('chrome-error') || u === 'about:blank'; };
    const load = async (u) => { log('phone player: opening', u.slice(0, 100)); try { peekWin._ok.add(new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.')); } catch {} try { await Promise.race([wc.loadURL(u), sleep(25000)]); } catch {} return !bad(); };
    let ok = await load(url);
    if (!ok && /^https?:/i.test(home || '')) { // the site moved: its home address says where it lives now
      if (await load(home)) { try { const now = new URL(wc.getURL()), want = new URL(url); if (now.host !== want.host) { want.host = now.host; ok = await load(want.href); } } catch {} }
    }
    if (!ok) { log('phone player: could not open', JSON.stringify({ u: wc.getURL().slice(0, 120), e: peekWin._err || '', loading: wc.isLoading(), title: wc.getTitle() })); return { ok: false, msg: 'ما فتح الموقع' }; }
    for (let i = 0; i < 12 && /just a moment|لحظة|checking your browser/i.test(wc.getTitle()); i++) await sleep(1500); // Cloudflare's check passes by itself
    const fix = webFix();
    const read = async () => { if (fix) await wc.executeJavaScript(fix).catch(() => {}); await sleep(2200); return wc.executeJavaScript(PEEK_JS, true).catch((e) => ({ ok: false, msg: e.message })); };
    let r = await read();
    // the site moved and its episodes got new addresses (the old one is "Page Not Found"): search the site for the
    // same show, season and episode, and take the result that matches the old address best
    if (r?.ok && !r.servers.length && /not found|404|غير موجود|لم يتم العثور|الصفحة غير/i.test(r.title || '')) {
      try {
        let slug = ''; try { slug = decodeURIComponent(new URL(url).pathname); } catch { slug = new URL(url).pathname; }
        slug = slug.replace(/[/_-]+/g, ' ').replace(/\s+\S\s*$/, '').trim();
        const q = slug.replace(/(مشاهدة|مسلسل|فيلم|انمي|اون ?لاين|مترجمة?|كاملة?|online|watch)/gi, ' ').replace(/\s+/g, ' ').trim();
        const origin = new URL(wc.getURL()).origin;
        if (q && await load(origin + '/?s=' + encodeURIComponent(q))) {
          await sleep(1500);
          const best = await wc.executeJavaScript(`((slug) => {
            const toks = (t) => t.toLowerCase().replace(/[أإآ]/g, 'ا').split(/[\\s/_-]+/).filter((w) => w.length > 1);
            const want = new Set(toks(slug)), epw = (/(?:الحلقة|episode)\\s+(\\d+)/i.exec(slug) || [])[1];
            let top = null, score = 0;
            for (const a of document.querySelectorAll('a[href]')) {
              if (a.host !== location.host) continue;
              let h = ''; try { h = decodeURIComponent(a.pathname); } catch { continue; }
              const t = toks(h + ' ' + a.textContent); if (epw && !new RegExp('(الحلقة|episode)[\\\\s-]+' + epw + '(\\\\D|$)', 'i').test(h + ' ' + a.textContent)) continue;
              const sc = t.filter((w) => want.has(w)).length; if (sc > score) { score = sc; top = a.href; }
            }
            return score >= 3 ? top : '';
          })(${JSON.stringify(slug)})`).catch(() => '');
          log('phone player: moved episode, searched', q.slice(0, 60), '→', best ? best.slice(0, 100) : 'nothing');
          if (best && await load(best)) { const n = await read(); if (n?.ok) r = n; }
        }
      } catch (e) { log('phone player: search failed', e.message); }
    }
    if (r?.ok && !r.servers.length && r.watch && await load(r.watch)) { const w = await read(); if (w?.ok && w.servers.length) r = { ...w, eps: w.eps.length ? w.eps : r.eps, next: w.next || r.next, prev: w.prev || r.prev, ep: w.ep || r.ep }; }
    try { wc.loadURL('about:blank'); } catch {} // stop the hidden player
    return r;
  };
  const same = peekBusy.get(url); if (same) return same; // pressed again (or the phone asking again after a dropped line): one opening, one answer
  const p = peekQ.then(run, run); peekQ = p.catch(() => {});
  const all = finish(p).finally(() => peekBusy.delete(url)); peekBusy.set(url, all); return all;
  async function finish(p) {
  let r; try { r = await p; } catch (e) { r = { ok: false, msg: e.message }; }
  if (r?.ok && r.servers?.length) { peekCache.set(url, { at: Date.now(), r }); if (peekCache.size > 60) peekCache.delete(peekCache.keys().next().value); }
  clearTimeout(peekIdle); peekIdle = setTimeout(() => { try { peekWin?.destroy(); } catch {} peekWin = null; }, 3 * 60000); // hand the memory back when the phone stops asking
  log('phone player:', url.slice(0, 90), r?.ok ? `${r.servers?.length || 0} servers, next ${r.next ? 'yes' : 'no'}, ${r.eps?.length || 0} episodes` : 'failed ' + (r?.msg || ''));
  return r || { ok: false };
  }
}

// ---------- the video itself, for the phone: no ad can come with it ----------
// A player site (Doodstream, Streamtape…) refuses to play in a locked box, and unlocked it shows ads. So the PC opens
// the player in a hidden window of its own (as if from the episode page), presses play, and notes the address the
// video itself comes from (an .m3u8 list or an .mp4). The phone then plays that in its own player, through the PC.
// Several servers are tried side by side (the next one starts 2.5 s after the one before it): the first whose video
// really answers wins. One after the other, two dead servers meant 40 seconds of black.
const mediaCache = new Map(), mediaBusy = new Map(), mediaFound = new Map(); // server → its video | the search on its way | hidden window → what it asked for
const MEDIA_AD = /(doubleclick|googlesyndication|googletagmanager|google-analytics|popads|popcash|propellerads|exoclick|exosrv|juicyads|adsterra|a-ads|hilltopads|adcash|onclickads|clickadu|trafficjunky|mgid|revcontent|taboola|outbrain|adnxs|monetag|highperformanceformat|bidgear|yllix|imasdk|pubmatic|rubiconproject|criteo|ads\.|adserver|vast|histats|yandex)/i;
const mediaDud = new Map(), hostName = (u) => { try { return new URL(u).hostname; } catch { return ''; } }; // servers that gave nothing lately: asked last, not first
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
function mediaSession() {
  const ses = session.fromPartition('sbmedia');
  if (ses._sbHooked) return ses;
  ses._sbHooked = true;
  try { ses.setUserAgent(session.fromPartition('persist:preview').getUserAgent()); } catch {}
  const mine = (d) => mediaFound.get(d.webContentsId) || (d.webContentsId == null && mediaFound.size === 1 ? [...mediaFound.values()][0] : null);
  ses.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => { let h = ''; try { h = new URL(d.url).hostname; } catch {} cb({ cancel: d.resourceType !== 'mainFrame' && MEDIA_AD.test(h) }); });
  // the request for the video carries the headers the video's server wants (Referer, cookies): they're kept
  ses.webRequest.onBeforeSendHeaders({ urls: ['*://*/*'] }, (d, cb) => { const f = mine(d); if (f && /\.(m3u8|mp4|m4v|mpd)(\?|$)|\/hls\/|master\.txt|playlist/i.test(d.url)) f.req.set(d.url, d.requestHeaders); cb({ requestHeaders: d.requestHeaders }); });
  ses.webRequest.onHeadersReceived({ urls: ['*://*/*'] }, (d, cb) => {
    const f = mine(d);
    if (f && d.resourceType !== 'mainFrame' && d.resourceType !== 'subFrame') {
      const hv = (k) => { for (const [n, v] of Object.entries(d.responseHeaders || {})) if (n.toLowerCase() === k) return String(v?.[0] || ''); return ''; };
      const ct = hv('content-type').toLowerCase(), len = Number(hv('content-length')) || 0;
      const list = /mpegurl/.test(ct) || (/\.m3u8(\?|$)/i.test(d.url) && !/text\/html/.test(ct));
      const file = !list && (/^video\/(mp4|webm|x-m4v)/.test(ct) || (/\.(mp4|m4v)(\?|$)/i.test(d.url) && !/text\/html/.test(ct))) && (len === 0 || len > 3e6 || d.statusCode === 206);
      if ((list || file) && d.statusCode < 400) f.hits.push({ url: d.url, kind: list ? 'hls' : 'mp4', at: Date.now() });
    }
    cb({ responseHeaders: d.responseHeaders });
  });
  return ses;
}
// does the address really give a video? (a list that is a list, a file that is a file): a dead one is black on the phone
async function mediaWorks(url, kind, headers) {
  try {
    const r = await fetch(url, { headers: { ...headers, 'Accept-Encoding': 'identity', ...(kind === 'hls' ? {} : { Range: 'bytes=0-1' }) }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) { r.body?.cancel().catch(() => {}); return false; }
    if (kind === 'hls') return /^\s*#EXTM3U/.test((await r.text()).replace(/^\uFEFF/, ''));
    const ct = (r.headers.get('content-type') || '').toLowerCase(); r.body?.cancel().catch(() => {});
    return !/text\/html|json/.test(ct);
  } catch { return false; }
}
// one server: open it hidden (as if from the episode page), press play, note where the video comes from
async function mediaOne(src, ref, job) {
  const ses = mediaSession();
  const win = new BrowserWindow({ show: false, width: 1280, height: 720, skipTaskbar: true, focusable: false, webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  const wc = win.webContents, id = wc.id, found = { hits: [], req: new Map() };
  mediaFound.set(id, found);
  let lock = false;
  try {
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => { if (lock) e.preventDefault(); }); // once play is pressed, the page sending itself somewhere is an ad
    log('phone video: opening', src.slice(0, 100));
    const t0 = Date.now();
    const hit = async (till) => { while (!found.hits.length && !job.done && Date.now() - t0 < till) await nap(150); };
    // inside a page of the site itself, the way the site shows it: many servers refuse to play anywhere else ("restricted for
    // this domain"). A tiny page of the site (robots.txt) is enough to hold the frame.
    let framed = false;
    if (ref) try {
      await Promise.race([wc.loadURL(new URL('/robots.txt', ref).href).catch(() => {}), nap(4000)]);
      if (new URL(wc.getURL()).host === new URL(ref).host) framed = await Promise.race([wc.executeJavaScript(`(() => { document.body.innerHTML = ''; document.body.style.margin = 0; const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen; encrypted-media'; f.referrerPolicy = 'origin'; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'; f.src = ${JSON.stringify(src)}; document.body.append(f); return true; })()`, true), nap(2000)]).catch(() => false) || false;
    } catch {}
    const alone = () => { framed = false; lock = false; return Promise.race([wc.loadURL(src, { httpReferrer: ref || '' }).catch(() => {}), nap(9000), hit(Date.now() - t0 + 9000)]); };
    if (framed) await Promise.race([nap(1500), hit(9000)]); else await alone();
    const PLAY = `(() => { try { for (const v of document.querySelectorAll('video')) { v.muted = true; v.play().catch(() => {}); }
      try { window.jwplayer && jwplayer().play && jwplayer().play(); } catch {}
      const b = document.querySelector('.vjs-big-play-button,.jw-display-icon-container,.plyr__control--overlaid,[class*="play-button"],[class*="playbtn"],[aria-label="Play"],#play,.play,button[title*="Play" i]'); if (b) b.click(); } catch {} })()`;
    lock = true;
    const bad = new Set();
    for (let i = 0; !job.done && !win.isDestroyed() && Date.now() - t0 < 18000; i++) {
      if (framed && !found.hits.length && Date.now() - t0 > 9500) { await alone(); lock = true; } // nothing that way: by itself
      const hls = found.hits.find((h) => h.kind === 'hls' && !bad.has(h.url)), mp4 = found.hits.find((h) => h.kind === 'mp4' && !bad.has(h.url));
      const best = hls || (mp4 && Date.now() - mp4.at > 1500 ? mp4 : null); // an .m3u8 often follows a short .mp4: wait a moment for it
      if (best) {
        const raw = found.req.get(best.url) || {}, keep = {};
        for (const [k, v] of Object.entries(raw)) if (/^(referer|origin|cookie|user-agent|accept-language)$/i.test(k)) keep[k] = v;
        if (!Object.keys(keep).some((k) => /^referer$/i.test(k))) { try { keep.Referer = new URL(src).origin + '/'; } catch {} }
        if (!Object.keys(keep).some((k) => /^user-agent$/i.test(k))) keep['User-Agent'] = ses.getUserAgent();
        if (await mediaWorks(best.url, best.kind, keep)) { log('phone video:', best.kind, best.url.slice(0, 90)); return { ok: true, url: best.url, kind: best.kind, headers: keep }; }
        log('phone video: address does not answer', best.url.slice(0, 80)); bad.add(best.url); continue;
      }
      if (i % 4 === 0) {
        try { for (const fr of wc.mainFrame.framesInSubtree) fr.executeJavaScript(PLAY).catch(() => {}); } catch {}
        if (i % 8 === 4) { try { wc.sendInputEvent({ type: 'mouseDown', x: 640, y: 360, button: 'left', clickCount: 1 }); wc.sendInputEvent({ type: 'mouseUp', x: 640, y: 360, button: 'left', clickCount: 1 }); } catch {} }
      }
      await nap(350);
    }
    if (!job.done) { // what the page said instead ("file deleted", a check…), so the log tells a dead server from a missed one
      let says = ''; try { for (const fr of wc.mainFrame.framesInSubtree.slice(0, 4)) says += (await Promise.race([fr.executeJavaScript(`location.host + ': ' + (document.title + ' ' + (document.body ? document.body.innerText : '')).replace(/\\s+/g, ' ').slice(0, 90) + ' (video ' + document.querySelectorAll('video').length + ')'`), nap(1000)]).catch(() => '')) + ' | '; } catch {}
      log('phone video: no video found on', src.slice(0, 80), '→', says || '');
      mediaDud.set(hostName(src), Date.now());
    }
    return { ok: false };
  } catch (e) { return { ok: false, msg: e.message }; }
  finally { mediaFound.delete(id); try { win.destroy(); } catch {} }
}
// list: [{ i, src }] in the order to try. The answer says which one it is (i).
async function webMedia(list, ref, fresh) {
  if (!Array.isArray(list)) list = [{ i: 0, src: list }];
  list = list.filter((x) => /^https?:\/\//i.test(x?.src || '')).slice(0, 4);
  if (!list.length) return { ok: false };
  if (fresh) for (const x of list) mediaCache.delete(x.src);
  for (const x of list) { const hit = mediaCache.get(x.src); if (hit && Date.now() - hit.at < 20 * 60000) return { ...hit.r, i: x.i }; }
  const dud = (x) => (Date.now() - (mediaDud.get(hostName(x.src)) || 0) < 6 * 3600000 ? 1 : 0); list.sort((x, y) => dud(x) - dud(y));
  const key = list.map((x) => x.src).join('|');
  const same = mediaBusy.get(key); if (same) return same;
  const job = { done: false };
  const all = new Promise((resolve) => {
    let left = list.length, started = 0;
    const next = () => {
      if (job.done || started >= list.length) return;
      const x = list[started++];
      mediaOne(x.src, ref, job).then((r) => {
        if (r?.ok) { mediaDud.delete(hostName(x.src)); mediaCache.set(x.src, { at: Date.now(), r }); if (mediaCache.size > 40) mediaCache.delete(mediaCache.keys().next().value); if (!job.done) { job.done = true; resolve({ ...r, i: x.i }); } return; }
        if (--left === 0 && !job.done) { job.done = true; resolve({ ok: false }); } else next();
      });
      setTimeout(next, 2500);
    };
    next();
  }).finally(() => mediaBusy.delete(key));
  mediaBusy.set(key, all);
  return all;
}

// ---------- Backgrounds: your Wallpaper Engine wallpapers, and the picture on your Windows desktop ----------
ipcMain.handle('bg:wallpaperEngine', async () => {
  const out = [], seen = new Set();
  try {
    const root = await steamRoot(); if (!root) return { error: 'ما لقيت ستيم على الجهاز' };
    const libs = new SteamLibs([root]);
    const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
    if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
    const dirs = [];
    for (const l of libs) {
      dirs.push(path.join(l, 'steamapps', 'workshop', 'content', '431960'));
      dirs.push(path.join(l, 'steamapps', 'common', 'wallpaper_engine', 'projects', 'myprojects'));
      dirs.push(path.join(l, 'steamapps', 'common', 'wallpaper_engine', 'projects', 'defaultprojects'));
    }
    for (const d of dirs) {
      let subs = []; try { subs = fs.readdirSync(d); } catch { continue; }
      for (const sd of subs) {
        const dir = path.join(d, sd);
        try {
          const pj = JSON.parse(readText(path.join(dir, 'project.json')) || '{}');
          const type = String(pj.type || '').toLowerCase(), file = pj.file ? path.join(dir, pj.file) : '';
          if (!file || seen.has(file)) continue; seen.add(file);
          const ok = (type === 'video' && /\.(mp4|webm|mov|mkv)$/i.test(file)) || (type === 'web' && /\.html?$/i.test(file));
          out.push({ title: String(pj.title || sd), type, file, preview: pj.preview ? path.join(dir, pj.preview) : '', ok: ok && fs.existsSync(file) });
        } catch {}
      }
    }
  } catch (e) { log('wallpaper engine list', e.message); }
  out.sort((a, b) => (b.ok - a.ok) || a.title.localeCompare(b.title));
  return { list: out };
});
// a still from a video wallpaper, big enough for a cover and the picture behind the page (its own small preview is the fallback)
ipcMain.handle('cover:frame', async (_e, file) => {
  try {
    if (!/\.(mp4|webm|mov|mkv)$/i.test(file || '') || !fs.existsSync(file)) return '';
    const dir = path.join(app.getPath('userData'), 'covers'), out = path.join(dir, require('crypto').createHash('md5').update(file).digest('hex') + '.jpg');
    if (fs.existsSync(out)) return out;
    const ff = await ffmpegExe(); if (!ff) return ''; fs.mkdirSync(dir, { recursive: true });
    for (const at of ['2', '0']) { await new Promise((r) => execFile(ff, ['-v', 'error', '-y', '-ss', at, '-i', file, '-frames:v', '1', '-vf', 'scale=min(1920\\,iw):-2', '-q:v', '3', out], { windowsHide: true, timeout: 20000 }, () => r())); if (fs.existsSync(out)) return out; }
  } catch (e) { log('cover frame', e.message); }
  return '';
});
ipcMain.handle('bg:desktop', () => new Promise((resolve) => {
  execFile('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { windowsHide: true }, (_e, outTxt) => {
    const m = /WallPaper\s+REG_SZ\s+(.+)/i.exec(outTxt || ''); const p = m ? m[1].trim() : '';
    // a copy of it: Windows changes or deletes its own copy when the wallpaper changes (slideshow)
    const src = p && fs.existsSync(p) ? p : path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
    try {
      if (!fs.existsSync(src)) return resolve({ error: 'ما لقيت خلفية سطح المكتب' });
      const ext = (/\.(jpe?g|png|webp|bmp|gif)$/i.exec(src) || ['.jpg'])[0];
      const dest = path.join(app.getPath('userData'), 'desktop-wallpaper-' + Date.now() + ext);
      for (const f of fs.readdirSync(app.getPath('userData'))) if (/^desktop-wallpaper-/.test(f)) try { fs.unlinkSync(path.join(app.getPath('userData'), f)); } catch {}
      fs.copyFileSync(src, dest);
      resolve({ file: dest });
    } catch (e) { resolve({ error: 'ما قدرت آخذ خلفية سطح المكتب: ' + e.message }); }
  });
}));

// ---------- Install a Steam game you own, from the phone ----------
// Steam's own install link only opens a window that waits for a click on the PC. Instead the game is put on
// Steam's list as "needs downloading" (an app manifest, the same file Steam writes itself) and Steam is
// restarted quietly, so it starts downloading on its own. Several taps in a row share one restart.
const steamQueue = new Map(); let steamQueueT = 0;
// Steam itself says which of its games is running (0 = none)
const steamGameRunning = () => new Promise((r) => execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'RunningAppID'], { windowsHide: true }, (_e, out) => { const m = /RunningAppID\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(out || ''); r(m && parseInt(m[1], 16) > 0 ? parseInt(m[1], 16) : 0); }));
async function steamRemoteInstall(appid, name) {
  appid = String(appid || ''); if (!/^\d+$/.test(appid)) return { ok: false, msg: 'هذي مو لعبة ستيم' };
  const root = await steamRoot(); if (!root) return { ok: false, msg: 'ستيم مو مثبت على الجهاز' };
  const sg = await steamGameRunning(); if (sg) { log('steam remote install waits: a Steam game is running', sg); return { ok: false, msg: 'فيه لعبة ستيم شغّالة الحين، سكّرها أول (من تبويب 💻 الجهاز)' }; }
  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p && fs.existsSync(p)) libs.add(p); }
  for (const l of libs) if (fs.existsSync(path.join(l, 'steamapps', `appmanifest_${appid}.acf`))) return { ok: true, msg: `${name} موجودة في ستيم أصلاً (مثبتة أو بالطابور)` };
  // the library with the most free room
  let lib = root, best = -1;
  for (const l of libs) { try { const f = fs.statfsSync(l); const free = f.bavail * f.bsize; if (free > best) { best = free; lib = l; } } catch {} }
  const dir = String(name || appid).replace(/[<>:"/\\|?*\u0000-\u001f™®©]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || appid;
  const acf = `"AppState"\n{\n\t"appid"\t\t"${appid}"\n\t"Universe"\t\t"1"\n\t"name"\t\t"${dir.replace(/"/g, '')}"\n\t"StateFlags"\t\t"1026"\n\t"installdir"\t\t"${dir.replace(/"/g, '')}"\n\t"LastUpdated"\t\t"0"\n\t"SizeOnDisk"\t\t"0"\n\t"buildid"\t\t"0"\n\t"BytesToDownload"\t\t"0"\n\t"BytesDownloaded"\t\t"0"\n\t"AutoUpdateBehavior"\t\t"0"\n\t"AllowOtherDownloadsWhileRunning"\t\t"0"\n\t"ScheduledAutoUpdate"\t\t"0"\n}\n`;
  try { fs.writeFileSync(path.join(lib, 'steamapps', `appmanifest_${appid}.acf`), acf); } catch (e) { log('steam install manifest failed', e.message); return { ok: false, msg: 'ما قدرت أكتب في مجلد ستيم' }; }
  log('steam remote install', appid, name, '->', lib);
  steamTracked.set(appid, { name, doneAt: 0 }); steamRootCached ||= root;
  steamQueue.set(appid, name);
  clearTimeout(steamQueueT); steamQueueT = setTimeout(() => restartSteam(root).catch((e) => log('steam restart failed', e.message)), 6000);
  return { ok: true, msg: `⬇ ${name}: ستيم بيعيد تشغيل نفسه ويبدأ التحميل خلال دقيقة` };
}
const steamRunning = () => new Promise((r) => execFile('tasklist', ['/FI', 'IMAGENAME eq steam.exe', '/NH'], { windowsHide: true }, (_e, out) => r(/steam\.exe/i.test(out || ''))));
async function steamStop(root) {
  if (!(await steamRunning())) return;
  execFile(path.join(root, 'steam.exe'), ['-shutdown'], { windowsHide: true }, () => {});
  for (let i = 0; i < 40 && await steamRunning(); i++) await new Promise((r) => setTimeout(r, 1000));
  if (await steamRunning()) execFile('taskkill', ['/IM', 'steam.exe', '/F'], { windowsHide: true }, () => {});
  await new Promise((r) => setTimeout(r, 2500));
}
const steamStart = (root) => spawn(path.join(root, 'steam.exe'), ['-silent'], { detached: true, stdio: 'ignore', cwd: root }).unref();
async function restartSteam(root) {
  const names = [...steamQueue.values()]; steamQueue.clear();
  steamPaused = false;
  await steamStop(root);
  steamStart(root);
  log('steam restarted for', names.join(', '));
  try { remoteApi?.notifyPhone?.('⬇ ستيم بدأ يحمّل', names.join('، ')); } catch {}
}

// What Steam is downloading right now (read from its own app manifests, which it updates as it goes)
const steamTracked = new Map(); // appid -> { name, doneAt }
let steamUpdates = [];
// a game that has an update waiting: told once (on the phone too), not on every start
const updTold = () => path.join(app.getPath('userData'), 'updates-told.json');
function tellUpdates(list) {
  let told = {}; try { told = JSON.parse(fs.readFileSync(updTold(), 'utf8')); } catch {}
  const fresh = list.filter((u) => !told[u.id]);
  for (const u of list) told[u.id] = told[u.id] || Date.now();
  for (const id of Object.keys(told)) if (!list.some((u) => u.id === id)) delete told[id]; // updated: forget it
  try { fs.writeFileSync(updTold(), JSON.stringify(told)); } catch {}
  if (fresh.length) { log('steam updates waiting:', fresh.map((u) => u.name).join(', ')); try { remoteApi?.notifyPhone?.('🔄 تحديثات جديدة', fresh.map((u) => u.name).join('، ')); } catch {} }
}
// update now: Steam closed, the games marked "update first" (its own setting in each game's file), Steam opened again
async function steamUpdateNow(ids) {
  const root = steamRootCached || await steamRoot(); if (!root) return { ok: false, msg: 'ستيم مو مثبت' };
  if (await steamGameRunning()) return { ok: false, msg: 'فيه لعبة ستيم شغّالة، سكّرها أول' };
  const want = new Set((ids && ids.length ? ids : steamUpdates.map((u) => u.id)).map(String));
  if (!want.size) return { ok: true, msg: 'ما فيه تحديثات' };
  await steamStop(root);
  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
  let n = 0;
  for (const l of libs) for (const id of want) {
    const man = path.join(l, 'steamapps', `appmanifest_${id}.acf`); const t = readText(man); if (!t) continue;
    try { fs.writeFileSync(man, t.replace(/("AutoUpdateBehavior"\s+")\d+(")/, '$12$2')); n++; const u = steamUpdates.find((x) => x.id === id); steamTracked.set(id, { name: u?.name || (/"name"\s+"([^"]+)"/i.exec(t) || [])[1] || id, doneAt: 0 }); } catch (e) { log('update mark failed', id, e.message); }
  }
  steamPaused = false; steamStart(root);
  log('steam update now', n, 'games');
  return { ok: true, msg: `🔄 ستيم بيحدّث ${n} ${n === 1 ? 'لعبة' : 'ألعاب'} الحين` };
}
let steamPaused = false; // Steam closed from the phone to hold its downloads
let steamDlList = [], steamRootCached = null;
steamRoot().then((r) => { steamRootCached = r; });
function dirSizeSync(d, depth = 0) { // (same name as the async one above used to replace it: the storage page froze the app while it counted)
  let n = 0; let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return 0; }
  for (const e of ents) { const f = path.join(d, e.name); if (e.isDirectory()) { if (depth < 12) n += dirSizeSync(f, depth + 1); } else { try { n += fs.statSync(f).size; } catch {} } }
  return n;
}
function steamDlScan() {
  const root = steamRootCached; if (!root || steamPaused) return;
  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
  const out = [], installed = [], updates = [];
  for (const l of libs) {
    let files = []; try { files = fs.readdirSync(path.join(l, 'steamapps')).filter((f) => /^appmanifest_\d+\.acf$/i.test(f)); } catch { continue; }
    for (const f of files) {
      const a = getCI(parseVdf(readText(path.join(l, 'steamapps', f)) || ''), 'AppState'); if (!a) continue;
      const id = String(getCI(a, 'appid') || ''), flags = Number(getCI(a, 'StateFlags') || 0);
      const total = Number(getCI(a, 'BytesToDownload') || 0), done = Number(getCI(a, 'BytesDownloaded') || 0);
      const tr = steamTracked.get(id);
      if (flags & 4 && flags & 2 && !(flags & 1048576) && !tr) updates.push({ id, name: String(getCI(a, 'name') || id), size: total });
      if (flags === 4) { // fully installed
        installed.push(id);
        if (tr && !tr.doneAt) { tr.doneAt = Date.now(); log('steam download done', tr.name); try { remoteApi?.notifyPhone?.('✅ خلص التحميل', tr.name); } catch {} }
        if (tr && Date.now() - tr.doneAt < 30 * 60e3) out.push({ id, name: tr.name, st: 'done', pct: 100, done: total, total });
        continue;
      }
      if (!tr && !(flags & (1048576 | 1024))) continue; // only what's downloading right now, or what you asked for from the phone
      if (out.some((x) => x.id === id)) continue;
      // Steam works in two steps, like its own downloads page: first it downloads (BytesDownloaded of BytesToDownload),
      // then it puts the files in place (BytesStaged of BytesToStage). Each step is shown on its own, with Steam's numbers.
      const sTot = Number(getCI(a, 'BytesToStage') || 0), sDone = Number(getCI(a, 'BytesStaged') || 0);
      let got = Math.min(done, total || done), phase = 'dl';
      // a new game: the manifest is written only now and then, so what already landed in its download folder is the live number
      // (not for an update: that folder also holds the old files being patched, which would show far too much)
      if (total && !(flags & 4) && got < total) got = Math.min(total, Math.max(got, dirSizeSync(path.join(l, 'steamapps', 'downloading', id))));
      const st = flags & 1048576 ? 'on' : flags & 512 ? 'paused' : 'queued'; // Steam's own state: downloading now / paused / waiting its turn
      let shownDone = got, shownTot = total;
      if (total && done >= total && sTot && sDone < sTot) { phase = 'stage'; shownDone = sDone; shownTot = sTot; }
      out.push({ id, name: tr?.name || String(getCI(a, 'name') || id), st, phase, upd: !!(flags & 4), pct: shownTot ? Math.min(99, Math.floor((shownDone / shownTot) * 100)) : 0, done: shownDone, total: shownTot });
    }
  }
  steamDlList = out;
  steamUpdates = updates; tellUpdates(updates);
  const sig = installed.sort().join(',');
  if (sig !== steamDlScan.sig) { steamDlScan.sig = sig; try { mainWin?.webContents.send('steam:installed', installed); } catch {} } // the app moves them out of "مكتبتي"
}
// Pause = close Steam (all its downloads wait), resume = open it again (it carries on by itself).
// Cancel = Steam closed, the game taken off its list with whatever was half downloaded, Steam opened again.
async function steamAct(appid, act) {
  const root = steamRootCached || await steamRoot(); if (!root) return { ok: false, msg: 'ستيم مو مثبت' };
  if ((act === 'pause' || act === 'cancel') && await steamGameRunning()) return { ok: false, msg: 'فيه لعبة ستيم شغّالة، سكّرها أول' };
  log('phone steam', act, appid || '');
  if (act === 'pause') {
    await steamStop(root); steamPaused = true; steamDlList = steamDlList.map((x) => (x.st === 'done' ? x : { ...x, st: 'paused' }));
    return { ok: true, msg: '⏸ وقّفت تحميلات ستيم' };
  }
  if (act === 'resume') { steamPaused = false; steamStart(root); setTimeout(() => { try { steamDlScan(); } catch {} }, 20000); return { ok: true, msg: '▶ ستيم يكمّل التحميل' }; }
  if (act === 'cancel') {
    appid = String(appid || ''); if (!/^\d+$/.test(appid)) return { ok: false };
    const wasPaused = steamPaused;
    await steamStop(root);
    const libs = new SteamLibs([root]);
    const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
    if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
    const name = steamTracked.get(appid)?.name || appid;
    for (const l of libs) {
      const man = path.join(l, 'steamapps', `appmanifest_${appid}.acf`); if (!fs.existsSync(man)) continue;
      const a = getCI(parseVdf(readText(man) || ''), 'AppState') || {};
      if (Number(getCI(a, 'StateFlags') || 0) === 4) return (wasPaused || steamStart(root), { ok: false, msg: 'هذي اللعبة خلصت وتثبّتت' });
      try { fs.unlinkSync(man); } catch {}
      try { fs.rmSync(path.join(l, 'steamapps', 'downloading', appid), { recursive: true, force: true }); } catch {}
      const dir = getCI(a, 'installdir');
      if (dir && steamTracked.has(appid)) try { fs.rmSync(path.join(l, 'steamapps', 'common', dir), { recursive: true, force: true }); } catch {} // only a folder we started from the phone
    }
    steamTracked.delete(appid); steamDlList = steamDlList.filter((x) => x.id !== appid);
    if (!wasPaused) { steamPaused = false; steamStart(root); }
    log('steam download cancelled', name);
    return { ok: true, msg: '✕ لغيت تحميل ' + name };
  }
  return { ok: false };
}
ipcMain.handle('steam:installed', () => { try { steamDlScan(); } catch {} return (steamDlScan.sig || '').split(',').filter(Boolean); });
// Steam downloads: every 10 s while something is downloading; otherwise once a minute for the phone, and not at all during a game
let steamScanN = 0;
setInterval(() => {
  const busy = [...steamTracked.values()].some((t) => !t.doneAt) || steamDlList.some((x) => x.st !== 'done' && x.st !== 'paused');
  if (!busy && (!remoteApi || isPaused() || Date.now() - remoteApi.lastUse() > 120000 || ++steamScanN % 6)) return; // (nobody on the phone page: nothing to look for)
  try { steamDlScan(); } catch (e) { log('steam scan', e.message); }
}, 10000);

// where an Epic game is installed (from the launcher's own list), by the address it starts with
function epicGameDir(target) {
  let t = ''; try { t = decodeURIComponent(String(target)); } catch { t = String(target); }
  const app_ = (/apps\/([^?]+)/i.exec(t)?.[1] || '').split(':').pop(); if (!app_) return null;
  const dir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  try { for (const f of fs.readdirSync(dir)) { if (!/\.item$/i.test(f)) continue; try { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (j.AppName === app_ && j.InstallLocation) return j.InstallLocation; } catch {} } } catch {}
  return null;
}
// where a Steam game is installed (for mods / translations)
async function steamGameDir(appid) {
  const root = await steamRoot(); if (!root) return null;
  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
  for (const l of libs) {
    const acf = readText(path.join(l, 'steamapps', `appmanifest_${appid}.acf`));
    if (acf) { const dir = getCI(getCI(parseVdf(acf), 'AppState') || {}, 'installdir'); if (dir) return path.join(l, 'steamapps', 'common', dir); }
  }
  return null;
}
const SKIP = /redistributable|steamworks|proton|steam linux runtime|soundtrack|dedicated server|sdk/i;

// ---------- Game page extras: what the game is about + your 5 hardest achievements (Steam) ----------
const stripHtml = (h) => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').trim();
async function steamUserId() {
  const root = await steamRoot(); if (!root) return null;
  const users = getCI(parseVdf(readText(path.join(root, 'config', 'loginusers.vdf')) || ''), 'users') || {};
  const list = Object.entries(users);
  const recent = list.find(([, u]) => getCI(u, 'MostRecent') === '1') || list[0];
  return recent ? recent[0] : null;
}
async function wikiAbout(name) {
  for (const lang of ['ar', 'en']) {
    try {
      const q = name.replace(/[™®©*]/g, '').trim() + (lang === 'en' ? ' video game' : ' لعبة');
      const sr = await (await net.fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'SilverBullet/1.0' } })).json();
      const hit = sr.query?.search?.[0]; if (!hit) continue;
      const sum = await (await net.fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`, { headers: { 'User-Agent': 'SilverBullet/1.0' } })).json();
      if (sum.extract && sum.extract.length > 60) return sum.extract.split(/(?<=[.!؟])\s/).slice(0, 3).join(' ');
    } catch {}
  }
  return '';
}
ipcMain.handle('game:info', async (_e, item) => {
  const out = { desc: '', trophies: [], trophyNote: '' };
  const m = /^steam:\/\/rungameid\/(\d+)/.exec(item?.target || '');
  try {
    if (m) {
      const id = m[1];
      for (const l of ['arabic', 'english']) {
        const j = await (await net.fetch(`https://store.steampowered.com/api/appdetails?appids=${id}&l=${l}`)).json();
        const d = j?.[id]?.data;
        if (d?.short_description) { out.desc = stripHtml(d.short_description); out.genres = (d.genres || []).map((g) => g.description).slice(0, 4); out.dev = (d.developers || [])[0] || ''; out.year = (d.release_date?.date || '').slice(-4); break; }
      }
      const sid = await steamUserId();
      if (sid) {
        const xml = await (await net.fetch(`https://steamcommunity.com/profiles/${sid}/stats/${id}/achievements/?xml=1&l=arabic`)).text();
        if (/<achievements>/i.test(xml)) {
          const got = [...xml.matchAll(/<achievement closed="1">([\s\S]*?)<\/achievement>/g)].map(([, b]) => {
            const tag = (t) => (new RegExp(`<${t}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`).exec(b) || [])[1] || '';
            return { api: tag('apiname'), name: tag('name'), desc: tag('description'), icon: tag('iconClosed') };
          });
          const total = (xml.match(/<achievement /g) || []).length;
          let pct = {};
          try { const g = await (await net.fetch(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v0002/?gameid=${id}&format=json`)).json(); for (const a of g.achievementpercentages?.achievements || []) pct[a.name.toLowerCase()] = Number(a.percent); } catch {}
          out.trophies = got.map((a) => ({ ...a, pct: pct[a.api.toLowerCase()] ?? null })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101)).slice(0, 5);
          out.trophyCount = `${got.length} من ${total}`;
          if (!got.length) out.trophyNote = total ? 'ما فتحت إنجازات فيها للحين' : '';
        } else out.trophyNote = /private|خاص/i.test(xml) ? 'ملفك في ستيم خاص، خلّ "تفاصيل الألعاب" عامة عشان تطلع إنجازاتك' : '';
      }
    }
    if (!out.desc && item?.name) out.desc = await wikiAbout(item.name);
  } catch (e) { log('game info failed', e.message); }
  return out;
});

// Which account each Steam game belongs to: the account that installed it (its manifest's "LastOwner") and every
// account that has it in its own settings on this PC. A game that only belongs to accounts you took out is hidden.
const STEAM64 = 76561197960265728n;
let ownersMemo = { at: 0, map: null };
async function steamOwners() {
  if (ownersMemo.map && Date.now() - ownersMemo.at < 60000) return ownersMemo.map;
  const map = {}; const add = (id, k) => { (map[id] ||= new Set()).add(k); };
  const root = await steamRoot(); if (!root) return map;
  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
  for (const l of libs) {
    let files = []; try { files = fs.readdirSync(path.join(l, 'steamapps')).filter((f) => /^appmanifest_\d+\.acf$/.test(f)); } catch {}
    for (const f of files) {
      try { const st = getCI(parseVdf(readText(path.join(l, 'steamapps', f)) || ''), 'AppState'); const id = String(getCI(st, 'appid') || ''); const o = String(getCI(st, 'LastOwner') || ''); if (id && /^\d{15,}$/.test(o)) add(id, 'steam:' + String(BigInt(o) - STEAM64)); } catch {}
    }
  }
  let dirs = []; try { dirs = fs.readdirSync(path.join(root, 'userdata')).filter((d) => /^\d+$/.test(d) && d !== '0'); } catch {}
  for (const d of dirs) {
    try {
      const apps = getCI(getCI(getCI(getCI(getCI(parseVdf(readText(path.join(root, 'userdata', d, 'config', 'localconfig.vdf')) || ''), 'UserLocalConfigStore'), 'Software'), 'Valve'), 'Steam'), 'apps') || {};
      for (const id of Object.keys(apps)) if (/^\d+$/.test(id)) add(id, 'steam:' + d);
    } catch {}
  }
  ownersMemo = { at: Date.now(), map };
  return map;
}
// hidden = we know whose it is, and every one of them is an account you took out
const hiddenBy = (owners, skip) => (id) => { const o = owners[String(id)]; return !!(o && o.size && [...o].every((k) => skip.has(k))); };
ipcMain.handle('accounts:owners', async () => { const m = await steamOwners(); const out = {}; for (const [id, s] of Object.entries(m)) out[id] = [...s]; return out; });

ipcMain.handle('import:steam', async (_e, opts) => {
  const skip = new Set((opts?.skip || []).map(String));
  const root = await steamRoot();
  if (!root) return { error: 'ما لقيت ستيم على الجهاز' };

  const libs = new SteamLibs([root]);
  const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
  if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) {
    const p = typeof v === 'object' ? getCI(v, 'path') : null;
    if (p) libs.add(p);
  }

  const hidden = hiddenBy(await steamOwners(), skip);
  // Play time (minutes) from every local Steam user
  const minutes = {}, byAcc = {}, accNames = {};
  const sumMode = opts?.mode === 'sum'; // "مجموع": the accounts' hours add up; otherwise each account stays on its own
  try {
    const users = getCI(parseVdf(readText(path.join(root, 'config', 'loginusers.vdf')) || ''), 'users') || {};
    for (const [id64, u] of Object.entries(users)) { try { accNames['steam:' + String(BigInt(id64) - STEAM64)] = getCI(u, 'PersonaName') || getCI(u, 'AccountName') || ''; } catch {} }
  } catch {}
  try {
    for (const u of fs.readdirSync(path.join(root, 'userdata'))) {
      if (skip.has('steam:' + u)) continue; // an account you took out (a friend's on your PC): its hours don't count
      const t = readText(path.join(root, 'userdata', u, 'config', 'localconfig.vdf'));
      if (!t) continue;
      const v = parseVdf(t);
      const apps = getCI(getCI(getCI(getCI(getCI(v, 'UserLocalConfigStore'), 'Software'), 'Valve'), 'Steam'), 'apps') || {};
      for (const [id, a] of Object.entries(apps)) {
        const pt = Number(getCI(a, 'Playtime') || 0);
        if (!pt) continue;
        (byAcc[id] ||= {})['steam:' + u] = pt;
        minutes[id] = sumMode ? (minutes[id] || 0) + pt : Math.max(minutes[id] || 0, pt);
      }
    }
  } catch {}

  const games = [];
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => /^appmanifest_\d+\.acf$/.test(f)); } catch { continue; }
    for (const f of files) {
      const st = getCI(parseVdf(readText(path.join(dir, f)) || ''), 'AppState');
      const id = getCI(st, 'appid'); const name = getCI(st, 'name');
      if (!id || !name || SKIP.test(name) || id === '228980') continue;
      if (hidden(id)) continue; // a game of an account you took out
      const cdn = `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}`;
      games.push({
        name,
        target: `steam://rungameid/${id}`,
        image: `${cdn}/library_600x900.jpg`,
        hero: `${cdn}/library_hero.jpg`,
        steamMinutes: minutes[id] || 0,
        steamByAcc: byAcc[id] || {},
        source: 'steam',
      });
    }
  }
  return { games, accNames };
});

// ---------- The game accounts on this PC (each Steam login, and Epic): you choose which ones count ----------
ipcMain.handle('accounts:list', async () => {
  const out = [];
  try {
    const root = await steamRoot();
    if (root) {
      const users = getCI(parseVdf(readText(path.join(root, 'config', 'loginusers.vdf')) || ''), 'users') || {};
      const byAcc = {};
      for (const [id64, u] of Object.entries(users)) { try { byAcc[String(BigInt(id64) - 76561197960265728n)] = { name: getCI(u, 'PersonaName') || '', login: getCI(u, 'AccountName') || '', recent: getCI(u, 'MostRecent') === '1' }; } catch {} }
      // only real games installed on this PC count (not Wallpaper Engine, tools, soundtracks or games long uninstalled)
      const installed = new Map(); // appid -> account that installed it
      { const libs = new SteamLibs([root]); const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
        if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
        for (const l of libs) { let files = []; try { files = fs.readdirSync(path.join(l, 'steamapps')).filter((f) => /^appmanifest_\d+\.acf$/.test(f)); } catch {}
          for (const f of files) { try { const st = getCI(parseVdf(readText(path.join(l, 'steamapps', f)) || ''), 'AppState'); const id = String(getCI(st, 'appid') || ''), nm = String(getCI(st, 'name') || ''), o = String(getCI(st, 'LastOwner') || '');
            if (!id || SKIP.test(nm) || id === '228980' || id === '431960') continue; installed.set(id, /^\d{15,}$/.test(o) ? String(BigInt(o) - STEAM64) : ''); } catch {} } } }
      let dirs = []; try { dirs = fs.readdirSync(path.join(root, 'userdata')).filter((d) => /^\d+$/.test(d) && d !== '0'); } catch {}
      for (const d of dirs) {
        let games = 0, minutes = 0;
        try {
          const apps = getCI(getCI(getCI(getCI(getCI(parseVdf(readText(path.join(root, 'userdata', d, 'config', 'localconfig.vdf')) || ''), 'UserLocalConfigStore'), 'Software'), 'Valve'), 'Steam'), 'apps') || {};
          const mine = new Set([...installed].filter(([, o]) => o === d).map(([id]) => id));
          for (const [id, a] of Object.entries(apps)) { if (!installed.has(id)) continue; const pt = Number(getCI(a, 'Playtime') || 0); if (pt) { minutes += pt; mine.add(id); } }
          games = mine.size;
        } catch {}
        const u = byAcc[d] || {};
        if (!games && !u.name) continue; // an empty leftover folder
        out.push({ key: 'steam:' + d, kind: 'Steam', name: u.name || u.login || d, login: u.login || '', recent: !!u.recent, games, minutes });
      }
    }
  } catch (e) { log('accounts steam', e.message); }
  try {
    const bin = path.join(process.env.LOCALAPPDATA || '', 'EpicGamesLauncher', 'Saved', 'Data', 'Catalog', 'catcache.bin');
    if (fs.existsSync(bin)) out.push({ key: 'epic', kind: 'Epic', name: 'Epic Games', login: '', recent: false, games: 0, minutes: 0 });
  } catch {}
  return out;
});

// ---------- Epic import ----------
// Other launchers (Rockstar, Ubisoft, GOG, EA, Battle.net, Riot, Xbox) and well-known programs
let retroNamer = null; const POOR_NAME = /^(game|play|start|run|app|application|main|client|windows|[\w ]*launcher|[\d\s._-]+)$/i;
ipcMain.handle('import:more', (_e, kind) => new Promise((resolve) => {
  const script = path.join(__dirname, 'ps', kind === 'retro' ? 'retro.ps1' : 'launchers.ps1');
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...(kind === 'retro' ? [] : ['-Kind', kind || 'all'])],
    { windowsHide: true, timeout: 90000, maxBuffer: 8 << 20 }, (err, stdout) => {
      let list = [];
      try { const j = JSON.parse(String(stdout || '').trim() || '[]'); list = Array.isArray(j) ? j : [j]; } catch (e) { log('import more parse', kind, e.message, String(stdout).slice(0, 200)); }
      if (err && !list.length) log('import more', kind, err.message);
      for (const x of list) if (x?.skip) log('retro: left', x.skip, x.why);
      if (kind === 'retro') { // Retro's own record says which game each number is: that name first, whatever its .exe calls itself
        retroNamer ||= require('./retronames').retroNames({ appData: app.getPath('appData'), userData: app.getPath('userData'), log });
        for (const x of list) {
          const dir = x?.skip && !/written/.test(x.why || '') ? x.skip : /^(.*?[\\/]PC Game[\\/][^\\/]+)/i.exec(x?.target || '')?.[1], r = dir && retroNamer.of(dir);
          const exe = r?.exe && [r.exe, r.exe.replace(/\.(\w+)$/, '.rpsa$1')].map((e) => path.join(dir, e)).find((f) => fs.existsSync(f)); // the file Retro starts it with, not a guess
          if (exe) { if (x.skip) { delete x.skip; x.source = 'Retro Project'; x.was = x.name = r.name; } if (!x.target || path.basename(exe).replace(/\.rpsa/i, '.').toLowerCase() !== path.basename(x.target).replace(/\.rpsa/i, '.').toLowerCase()) x.target = exe; }
          if (!x?.target) continue; if (r) { x.name = r.name; x.sid = ''; x.pic = r.pic; } else if (POOR_NAME.test(String(x.name || '').trim())) { const g = retroNamer.guess(x.target); if (g) { x.name = g; x.sid = ''; } } }
      }
      log('import more', kind, list.filter((x) => x?.name).length);
      resolve({ games: list.filter((x) => x && x.name && x.target).map((x) => ({ name: x.name, target: x.target, args: x.args || undefined, image: x.image || '', source: x.source, at: x.at || undefined, was: x.was || undefined, sid: x.sid || undefined, pic: x.pic || undefined })) });
    });
}));

ipcMain.handle('import:epic', async () => {
  const dir = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.item')); } catch { return { error: 'ما لقيت Epic Games على الجهاز' }; }
  const games = [];
  for (const f of files) {
    try {
      const m = JSON.parse(readText(path.join(dir, f)));
      if (!m.DisplayName || !m.AppName) continue;
      if (Array.isArray(m.AppCategories) && !m.AppCategories.includes('games')) continue;
      const id = [m.CatalogNamespace, m.CatalogItemId, m.AppName].map(encodeURIComponent).join('%3A');
      games.push({
        name: m.DisplayName,
        target: `com.epicgames.launcher://apps/${id}?action=launch&silent=true`,
        image: '',
        source: 'epic',
      });
    } catch {}
  }
  return { games };
});

// ---------- Games you own but haven't installed (Steam + Epic, read from their own files on this PC) ----------
ipcMain.handle('import:owned', async (_e, opts) => {
  const out = []; const skip = new Set((opts?.skip || []).map(String));
  const cacheF = path.join(app.getPath('userData'), 'owned-names.json');
  let cache = {}; try { cache = JSON.parse(fs.readFileSync(cacheF, 'utf8')); } catch {}
  // Steam: every game in your library leaves a folder of artwork in appcache\librarycache
  try {
    const root = await steamRoot();
    if (root) {
      const installed = new Set();
      const libs = new SteamLibs([root]);
      const lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
      if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
      for (const l of libs) { try { for (const f of fs.readdirSync(path.join(l, 'steamapps'))) { const m = /^appmanifest_(\d+)\.acf$/.exec(f); if (m) installed.add(m[1]); } } catch {} }
      const ids = new Set();
      try { for (const f of fs.readdirSync(path.join(root, 'appcache', 'librarycache'))) { const m = /^(\d+)/.exec(f); if (m) ids.add(m[1]); } } catch {}
      const hidden = hiddenBy(await steamOwners(), skip);
      const todo = [...ids].filter((id) => !installed.has(id) && Number(id) > 10 && !hidden(id));
      for (let i = 0; i < todo.length; i += 6) {
        await Promise.all(todo.slice(i, i + 6).map(async (id) => {
          if (!cache[id]) {
            try {
              const j = await steamJson(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic&l=english`);
              const d = j?.[id]?.data; cache[id] = d ? { name: d.name, type: d.type } : { type: 'none' };
            } catch { return; }
          }
          const c = cache[id];
          if (c.type !== 'game' || !c.name || SKIP.test(c.name) || /\b(playtest|demo|beta|test server)\b/i.test(c.name)) return;
          const cdn = `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}`;
          out.push({ name: c.name, target: `steam://install/${id}`, image: `${cdn}/library_600x900.jpg`, hero: `${cdn}/library_hero.jpg`, source: 'steam' });
        }));
      }
    }
  } catch (e) { log('owned steam', e.message); }
  try { fs.writeFileSync(cacheF, JSON.stringify(cache)); } catch {}
  // Epic: the launcher keeps your owned games' catalog in catcache.bin (base64 JSON)
  try {
    const bin = path.join(process.env.LOCALAPPDATA || '', 'EpicGamesLauncher', 'Saved', 'Data', 'Catalog', 'catcache.bin');
    if (fs.existsSync(bin) && !skip.has('epic')) {
      const list = JSON.parse(Buffer.from(fs.readFileSync(bin, 'utf8'), 'base64').toString('utf8'));
      const instApps = new Set();
      try { for (const f of fs.readdirSync('C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests')) { try { instApps.add(JSON.parse(readText(path.join('C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests', f))).AppName); } catch {} } } catch {}
      const seen = new Set();
      for (const it of Array.isArray(list) ? list : []) {
        const cats = (it.categories || []).map((c) => c.path);
        if (!cats.includes('games') || it.mainGameItem || cats.includes('addons') || !it.title) continue;
        const appId = it.releaseInfo?.[0]?.appId;
        if (!appId || instApps.has(appId) || seen.has(it.title.toLowerCase()) || SKIP.test(it.title)) continue;
        seen.add(it.title.toLowerCase());
        const img = (it.keyImages || []).find((k) => k.type === 'DieselGameBoxTall') || (it.keyImages || []).find((k) => k.type === 'DieselGameBox');
        const id = [it.namespace, it.id, appId].map(encodeURIComponent).join('%3A');
        out.push({ name: it.title, target: `com.epicgames.launcher://apps/${id}?action=install`, image: img?.url || '', hero: '', source: 'epic' });
      }
    }
  } catch (e) { log('owned epic', e.message); }
  log('owned games found', out.length);
  return { games: out };
});

// Tabs inside the app: open same-site popups in place, block the rest (mostly ads).
// small fixes for the sites themselves (cut-off episode numbers, seasons without a number, server buttons): webfix.js
let webFixCode = null;
const noTrack = require('./notrack');
let adBlocker = null; const offHere = (wc) => { try { return !!adBlocker?.isOff(wc?.getURL()); } catch { return false; } }; const pageUrl = (d) => { try { return d.frame?.url && /^http/.test(d.frame.url) ? d.frame.url : d.referrer || d.webContents?.getURL() || ''; } catch { return d.referrer || ''; } };
let noAdsCode = null; const noAds = () => { if (noAdsCode === null) try { noAdsCode = fs.readFileSync(path.join(__dirname, 'noads.js'), 'utf8'); } catch { noAdsCode = ''; } return noAdsCode; }, AD_SITE = /(^|\.)(youtube(-nocookie)?\.com|soundcloud\.com|deezer\.com|anghami\.com|spotify\.com|tidal\.com|audiomack\.com|pandora\.com|jiosaavn\.com|gaana\.com)$/i;
const webFix = () => { if (webFixCode === null) { try { webFixCode = fs.readFileSync(path.join(__dirname, 'webfix.js'), 'utf8'); } catch { webFixCode = ''; } } return webFixCode; };
// an address that looks like a video player ("site.com/e/abc", "/embed-abc.html"): a server you pick, not an ad
const PLAYER_URL = /\/(e|v|d|f|embed|player|play|iframe|watch|stream|video)\/[\w%=.-]{3,}|\/embed-[\w-]+|\/(embed|player|iframe)[\w-]*\.(html?|php)|[?&](vid|video|file|embed)=/i;
const SHOP_HOST = /(aliexpress|shein|temu|amazon|noon|onelink|affiliate|click|promo|offer|casino|1xbet|melbet|(^|\.)ads?\d*\.)/i; // shops and ad links use the same short addresses ("s.click.aliexpress.com/e/…")
const looksPlayer = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !SHOP_HOST.test(x.hostname) && PLAYER_URL.test(x.pathname + x.search); } catch { return false; } };
// "Verify you're human" pages (Cloudflare, hCaptcha, reCAPTCHA…). They refuse a browser whose page was changed, and the app's own
// fixes (full screen, ad layers, smoothness) changed them too, so the check never passed however often you pressed it. On these pages the
// app touches nothing: only the real services by name, or a page Cloudflare itself marks as a check. An ad dressed up as one gets nothing.
const CHECK_URL = /^https:\/\/(challenges\.cloudflare\.com\/|([\w-]+\.)*hcaptcha\.com\/|(www\.)?(google\.com|recaptcha\.net|gstatic\.com)\/recaptcha\/|(www|ipv4|ipv6)\.google\.[a-z.]{2,6}\/sorry\/|([\w-]+\.)*(arkoselabs|funcaptcha|captcha-delivery|geetest|geevisit|awswaf|friendlycaptcha|mtcaptcha|px-captcha)\.com\/|([\w-]+\.)*(px-cdn|px-cloud|perimeterx)\.net\/|[\w.-]+\/cdn-cgi\/challenge-platform\/)/i;
const checkPages = new Set(), pageOf = (u) => String(u || '').split(/[?#]/)[0]; // pages that answered with a check, until they answer with themselves
const isCheck = (u) => CHECK_URL.test(u || '') || checkPages.has(pageOf(u));
const inCheck = (f) => { try { for (let i = 0; f && i < 6; i++, f = f.parent) { if (isCheck(f.url)) return true; if (/^https?:/.test(f.url)) return false; } } catch {} return false; }; // (a blank frame belongs to the one it's in)
const lastTap = new Map(); // web tab id → when you last clicked or typed in it
// ---------- Picture quality (quality.js): only in the tab you watch in ----------
const OWN_PLAYER = /(^|\.)(netflix\.com|disneyplus\.com|primevideo\.com)$/i; // left as they are
const lookOf = new Map(); let qualityCode = null; // web tab id → [look 0-2, highest quality 0/1]
const qualityJs = () => { if (qualityCode === null) { try { qualityCode = fs.readFileSync(path.join(__dirname, 'quality.js'), 'utf8'); } catch { qualityCode = ''; } } return qualityCode; };
// How much of it this PC manages: it's tried for real (__sbQtest in quality.js) in a window as big as the screen that can't be
// seen or clicked, for a few seconds, once. Kept in look.json for each screen and way of drawing.
// max = how many pixels each part may cover: [, colours, sharper, depth]. live = what turned out too heavy while watching
const LOOK_FILE = path.join(app.getPath('userData'), 'look.json'); let lookAll = readJson(LOOK_FILE) || {}, lookRun = null;
const lookSoft = () => { try { return !/^enabled/.test(app.getGPUFeatureStatus().gpu_compositing || ''); } catch { return true; } }; // the processor puts this app's picture together, not the graphics card (that's how it is with Vulkan)
const lookScreen = () => { try { return screen.getDisplayMatching(mainWin.getBounds()); } catch { return screen.getPrimaryDisplay(); } };
const lookSize = () => { const d = lookScreen(); return [Math.round(d.size.width * d.scaleFactor), Math.round(d.size.height * d.scaleFactor)]; };
const lookKey = () => [lookSoft() ? 'cpu' : 'gpu', ...lookSize(), require('os').cpus()[0]?.model || ''].join('|');
const lookTried = (p = lookAll[lookKey()]) => !!p?.max && Date.now() - p.at < (p.base < 24 ? 1 : 90) * 864e5;
const lookBudget = () => {
  if (gpuSafe) return [0, 0, 0, 0]; const p = lookAll[lookKey()], max = lookTried(p) ? p.max : lookSoft() ? [0, 1e9, 2.4e6, 0] : [0, 1e9, 1e9, 1e9]; // (not tried yet: a careful guess)
  return p?.live && Date.now() - p.liveAt < 7 * 864e5 ? max.map((x, i) => Math.min(x, p.live[i])) : max;
};
const lookHeavy = (px, part) => {
  if (!(px > 1e5) || ![1, 2, 3].includes(part)) return; const live = lookBudget(), k = lookKey(); live[part] = Math.min(live[part], Math.floor(px * .9)); lookAll[k] = { ...lookAll[k], live, liveAt: Date.now() };
  writeJson(LOOK_FILE, lookAll); log('web: the picture was too heavy for this PC at', px, ['', 'colours', 'sharper', 'depth'][part]);
};
const lookTry = () => lookRun ||= (async () => {
  let w = null; const gone = () => { try { w?.destroy(); } catch {} };
  try {
    if (gpuSafe || restState.game) return null; const { bounds } = lookScreen(), key = lookKey(); mainWin.once('closed', gone);
    w = new BrowserWindow({ ...bounds, show: false, frame: false, focusable: false, skipTaskbar: true, hasShadow: false, resizable: false, enableLargerThanScreen: true, title: 'Silver Bullet', webPreferences: { backgroundThrottling: false, sandbox: true, partition: 'look' } });
    w.setIgnoreMouseEvents(true); w.setOpacity(.01); await w.loadURL('data:text/html,<!doctype html><meta charset=utf8><body style="margin:0;overflow:hidden;background:%23000">'); w.setAlwaysOnTop(true); w.showInactive(); w.setBounds(bounds);
    await w.webContents.executeJavaScript(qualityJs() + ';0'); const r = await Promise.race([w.webContents.executeJavaScript('window.__sbQtest()', true), new Promise((z) => setTimeout(z, 20000))]);
    if (!r || restState.game || key !== lookKey()) return null; lookAll[key] = { at: Date.now(), max: r.max, base: r.base }; writeJson(LOOK_FILE, lookAll);
    log('web: what this PC manages for the picture:', key, JSON.stringify(r.max), 'pictures a second (part/size/count):', r.fps.map((x) => x.join('/')).join(' ')); return lookInfo();
  } catch (e) { log('web: the picture test failed', e.message); return null; } finally { gone(); mainWin?.off?.('closed', gone); lookRun = null; }
})();
const lookInfo = () => { const [w, h] = lookSize(); return { tried: lookTried(), max: lookBudget(), px: w * h, safe: !!gpuSafe }; }; // for the ✨ menu
ipcMain.handle('look:info', () => lookInfo()); ipcMain.handle('look:try', () => lookTry()); ipcMain.on('look:heavy', (_e, px, part) => lookHeavy(Number(px), Number(part)));
const improve = async (f, l) => {
  if (inCheck(f) || !/^https?:/.test(f.url) || OWN_PLAYER.test(hostName(f.url))) return null;
  const call = `window.__sbQ ? window.__sbQ(${l[0]}, ${l[1]}, undefined, ${JSON.stringify(lookBudget())}) : 0`, js = (c) => Promise.race([f.executeJavaScript(c).catch(() => null), nap(1500)]);
  return (await js(call)) || ((l[0] || l[1]) && qualityJs() ? js(qualityJs() + ';' + call) : null);
};
ipcMain.handle('video:look', async (_e, wcId, look, best) => {
  const wc = webContents.fromId(wcId); if (!wc || wc.isDestroyed()) return null;
  const l = [gpuSafe ? 0 : Math.max(0, Math.min(4, Number(look) || 0)), best ? 1 : 0]; lookOf.set(wcId, l); // (no graphics card: sharpening would be done by the processor)
  let fr = []; try { fr = wc.mainFrame.framesInSubtree; } catch {}
  return (await Promise.all(fr.map((f) => improve(f, l)))).filter(Boolean).sort((a, b) => b.h - a.h)[0] || {};
});
// A site that only plays protected video (Netflix, Shahid…) can't play it here: the browser can. It's noticed when the
// page asks for the protection and is refused
const DRM_JS = `(() => { if (window.__sbDrm) return; window.__sbDrm = 1; const say = () => console.debug('__sbdrm');
  document.addEventListener('encrypted', say, true);
  const was = navigator.requestMediaKeySystemAccess; if (was) try { navigator.requestMediaKeySystemAccess = function (k) { const p = was.apply(this, arguments); if (/widevine|playready/i.test(k)) p.catch(say); return p; }; } catch {}
})()`;
app.on('web-contents-created', (_e, contents) => {
  if (contents.getType() !== 'webview') return;
  const tabId = contents.id; contents.once('destroyed', () => lastTap.delete(tabId));
  contents.once('destroyed', () => { fillOn.delete(tabId); lookOf.delete(tabId); });
  // "Leave this site?": here nobody can answer it, and the next episode never opened
  contents.on('will-prevent-unload', (e) => e.preventDefault());
  // the page crashed (it used to stay black): the app opens it again in a new tab and puts you back at your minute.
  // (Never contents.reload() here: loading a crashed tab again takes the whole app down with it)
  contents.on('render-process-gone', (_e2, d) => { if (d.reason !== 'clean-exit') { log('web: page crashed', d.reason); tell('gone:' + tabId); } });
  // full screen: permission for every frame as soon as it opens, and a player whose button is refused is stretched by the app instead
  const prep = (f) => { try { if (!f || inCheck(f)) return; f.executeJavaScript(FS_PREP).catch(() => {}); if ((AD_SITE.test(hostName(f.url)) || (tabId === musicWcId && !musicCfg.native)) && contents.session !== session.fromPartition('persist:songs')) !offHere(contents) && f.executeJavaScript(noAds() + ';0').catch(() => {}); if (f !== contents.mainFrame && contents.session !== session.fromPartition('persist:songs')) { const o = !offHere(contents) && adBlocker?.page(f.url); if (o) { if (o.js.length) f.executeJavaScript("(()=>{if(window.__sbA)return;Object.defineProperty(window,'__sbA',{value:1});" + o.js.map((x) => `try{${x}\n}catch{}`).join('\n') + '})();0').catch(() => {}); if (o.css) f.executeJavaScript(`(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(o.css)};const a=()=>{const r=document.head||document.documentElement;r?r.append(s):setTimeout(a,50)};a()})()`).catch(() => {}); } } if (isMusic(tabId)) return; f.executeJavaScript(DRM_JS).catch(() => {}); const l = lookOf.get(tabId); if (l) improve(f, l); } catch {} };
  const tell = (w) => { try { mainWin?.webContents.send('web:fill', w); } catch {} };
  contents.on('did-frame-navigate', (_e2, _u, _c, _s, _main, pid, rid) => { try { prep(require('electron').webFrameMain.fromId(pid, rid)); } catch {} });
  contents.on('dom-ready', () => { try { for (const f of contents.mainFrame.framesInSubtree) prep(f); } catch {} });
  contents.on('did-navigate', () => fillOn.delete(tabId));
  // a page that only asks whether you're a robot: the app says so, with a way on in Brave (app.js). Answering it is yours
  let asked = false; const robot = (u) => { if (contents.session !== session.fromPartition('persist:preview') || isMusic(tabId)) return; const now = isCheck(u); if (now === asked) return; asked = now; try { const w = contents.hostWebContents || mainWin?.webContents; w?.send('web:check', now ? contents.getURL() || u : '', tabId); } catch {} if (now) log('web: asks whether you are a robot', hostName(u)); };
  contents.on('did-navigate', (_e2, u) => robot(u));
  // the site says it won't work without its ads and tracking: you're asked (main screen), and only if it's really the site saying so
  let wallT = []; contents.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { wallT.forEach(clearTimeout); wallT = []; } }); contents.once('destroyed', () => wallT.forEach(clearTimeout));
  contents.on('did-finish-load', () => {
    if (contents.session !== session.fromPartition('persist:preview')) return; wallT.forEach(clearTimeout);
    wallT = [2500, 8000, 20000].map((ms) => setTimeout(async () => {
      const u = contents.isDestroyed() ? '' : contents.getURL(), h = hostName(u).replace(/^www\./, ''); if (!h || offHere(contents) || inCheck(contents.mainFrame) || trackAsk.said(h)) return;
      for (const f of contents.mainFrame.framesInSubtree) { let t = ''; try { t = inCheck(f) ? '' : await f.executeJavaScript(noTrack.WALL); } catch {} if (t && !contents.isDestroyed() && contents.getURL() === u) { wallT.forEach(clearTimeout); return trackAsk.ask(h, contents, t); } }
    }, ms));
  });
  contents.on('console-message', (...a) => { const m = said(a).message; if (m === '__sbdrm') return tell('drm'); const hv = /^__sbq:heavy:(\d+):([123])$/.exec(m); if (hv) return lookHeavy(Number(hv[1]), Number(hv[2])); const k = /^__sbfs:(on|off)$/.exec(m); if (k && Date.now() - lastInput < 4000) tell(k[1]); }); // (only right after you pressed something)
  contents.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return;
    if (k.key === 'F11') { e.preventDefault(); tell('toggle'); } else if (k.key === 'Escape' && fillOn.has(tabId)) { e.preventDefault(); tell('off'); }
  });
  let mvAt = 0, moved = 0;
  contents.on('dom-ready', () => { const code = webFix(); if (code && !isCheck(contents.getURL())) contents.executeJavaScript(code).catch(() => {}); });
  // The page itself sent somewhere else (a full-page ad: "Use VPN to fix…", a betting site…) without you touching
  // anything: stopped, you stay on the episode. A link or button you pressed still works, and so does a site
  // moving to its own new address (topcinema.guru → topcinema.cam).
  let lastInput = 0;
  contents.on('input-event', (_ev, ie) => { if (ie.type === 'mouseMove') { moved = Date.now(); if (peekOn.delete(tabId)) tell('page'); if (moved - mvAt > 800 && fillOn.has(tabId)) { mvAt = moved; tell('move'); } return; } if (/^(mouseDown|mouseUp|keyDown|rawKeyDown|char|touchStart|gestureTap)$/.test(ie.type)) { lastInput = Date.now(); lastTap.set(tabId, lastInput); } });
  const AD_HOST = /(doubleclick|googlesyndication|popads|popcash|propellerads|exoclick|exosrv|juicyads|adsterra|a-ads|hilltopads|adcash|onclickads|clickadu|trafficjunky|mgid|revcontent|taboola|outbrain|adnxs|monetag|highperformanceformat|bidgear|yllix|vpnapp|toggle-?vpn|bet|casino|1xbet|melbet|linebet|dating|clk|trk|track|redirect|go2|offer|promo|landing)/i;
  const brand = (h) => h.replace(/^www\./, '').split('.').slice(-2, -1)[0] || h;
  const near = (a, b) => { // two spellings of one site's name ("topcinema" / "topcineema"): at most one letter added or removed
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    const [x, y] = a.length <= b.length ? [a, b] : [b, a]; let i = 0, j = 0, miss = 0;
    while (i < x.length && j < y.length) { if (x[i] === y[j]) { i++; j++; } else { miss++; if (x.length === y.length) i++; j++; if (miss > 1) return false; } }
    return miss + (y.length - j) + (x.length - i) <= 1;
  };
  // where this navigation started (the page the app asked for): a server redirect happens before the page has an address
  let navStart = '', redirecting = false, detour = { to: '', t: 0, n: 0 }, deadAt = 0;
  const goBackTo = () => { if (!detour.to) return; const to = detour.to; detour.to = ''; setTimeout(() => { try { contents.loadURL(to); } catch {} }, 300); };
  contents.on('did-start-navigation', (ev, url, inPlace, isMainFrame) => { if ((ev.isMainFrame ?? isMainFrame) !== false && !redirecting) navStart = url || ev.url || ''; });
  const settled = () => { redirecting = false; };
  contents.on('did-fail-load', settled);
  contents.on('did-navigate', (_e, url) => { settled();
    try { if (detour.to && !near(brand(new URL(url).hostname), brand(new URL(detour.to).hostname))) { log(`web: landed on ad ${new URL(url).hostname}, going back`); goBackTo(); } else if (detour.to) detour.to = ''; } catch {} });
  const AD_URL = /(zoneid=|campaign|clickid|subid=|cost=|[?&]var=\d|[?&]z=\d{5,}|afu\.php|\/lander\/|popunder|smartlink)/i;
  const guard = (ev, url, kind) => {
    if (isMusic(contents.id)) return; // music sites send you to their own sign-in pages
    try {
      const base = kind === 'redirect' ? (navStart || contents.getURL()) : (contents.getURL() || navStart);
      const cur = new URL(base), next = new URL(url);
      if (!/^https?:$/.test(next.protocol) || !/^https?:$/.test(cur.protocol)) return;
      const same = cur.hostname === next.hostname || next.hostname.endsWith('.' + cur.hostname.replace(/^www\./, '')) || near(brand(cur.hostname), brand(next.hostname));
      if (same) return;
      const touched = Date.now() - lastInput < 2500;
      let curPath = ''; try { curPath = decodeURIComponent(cur.pathname); } catch {}
      let nextAll = ''; try { nextAll = decodeURIComponent(next.href); } catch { nextAll = next.href; }
      // an ad redirect carries the page you wanted inside its own address ("hai8g.com/4/1037…/مشاهدة-مسلسل-friends…") or campaign tags
      // (a mirror of the same site keeps the exact same path: "topcineema.com/x" → "web6.topcinema.fan/x" is the site, not an ad)
      const plain = (p) => { try { return decodeURIComponent(p).replace(/\/$/, '').toLowerCase(); } catch { return p.replace(/\/$/, '').toLowerCase(); } };
      const samePath = plain(next.pathname) === plain(cur.pathname) && cur.pathname.length > 1;
      const adLike = AD_HOST.test(next.hostname) || AD_URL.test(next.href) || (!samePath && curPath.length >= 15 && nextAll.includes(curPath));
      if (!detour.to && (touched || (kind === 'redirect' && !adLike))) return;
      // the page you wanted got swapped for an ad on the way in: let the site's first hop happen (that's how it marks the ad as "seen"),
      // then cut the chain at the next step and ask for the page again
      if (kind === 'redirect' && !detour.to && navStart && near(brand(new URL(navStart).hostname), brand(cur.hostname))) {
        if (Date.now() - detour.t > 60000) detour.n = 0;
        if (detour.n < 3) { detour = { to: navStart, t: Date.now(), n: detour.n + 1 }; log(`web: ad detour ${cur.hostname} → ${next.hostname}, going back`); try { mainWin?.webContents.send('web:blocked', next.hostname); } catch {} return; }
        // every visit goes to the ad, homepage included: the site has most likely moved to a new address
        if (Date.now() - deadAt > 60000) { deadAt = Date.now(); log(`web: ${cur.hostname} sends every visit to ads — site moved?`); try { mainWin?.webContents.send('web:dead', cur.hostname); } catch {} }
      }
      ev.preventDefault();
      log(`web: blocked ${kind} ${cur.hostname} → ${next.hostname}`);
      if (!detour.to) try { mainWin?.webContents.send('web:blocked', next.hostname); } catch {}
      goBackTo();
    } catch {}
  };
  // Inside a video player (a frame with a big <video>), ad layers are laid over the picture: an empty frame the same
  // size as the video (black when the ad doesn't load: the episode "vanishes") and an invisible one that catches your
  // click. Every frame that covers most of the video is hidden, checked again every second (they come later too).
  try { contents.setBackgroundThrottling(false); } catch {}
  const PLAYER_FIX = `(() => { const has = () => [...document.querySelectorAll('video')].some((v) => v.getBoundingClientRect().width > 200); if (window.__sbPlayerFix) return has(); window.__sbPlayerFix = { hid: 0, runs: 0, err: '' };
    const S = window.__sbPlayerFix;
    // a rule in the page itself: a layer stays hidden even if the site rewrites its style
    const css = document.createElement('style'); css.textContent = '[data-sb-hid]{display:none!important;visibility:hidden!important;pointer-events:none!important;width:0!important;height:0!important}';
    (document.head || document.documentElement).appendChild(css);
    const tick = window.setTimeout.bind(window), raf = window.requestAnimationFrame?.bind(window);
    // what could sit over the video: frames anywhere, and boxes/links next to the video (siblings of it and of its
    // parents, a few levels up) — never a walk over the whole page, so playing stays smooth
    const near = (v) => { const out = new Set(document.querySelectorAll('iframe')); let p = v; for (let i = 0; i < 5 && p && p.parentElement; i++) { for (const c of p.parentElement.children) if (c !== p && (c.tagName === 'DIV' || c.tagName === 'A')) out.add(c); p = p.parentElement; } return out; };
    const AD = /(doubleclick|googlesyndication|popads|popcash|propellerads|exoclick|exosrv|juicyads|adsterra|a-ads|hilltopads|adcash|onclick|clickadu|trafficjunky|mgid|revcontent|taboola|outbrain|adnxs|monetag|bidgear|yllix|aliexpress|shein|temu|affiliate|banner|\\bads?\\b)/i;
    // another video server opened over this one (a page with its own list of servers): a real address that looks like a
    // player, or a frame that came right after you pressed something. Never hidden.
    let tapped = 0; addEventListener('pointerdown', (e) => { if (e.isTrusted && !(e.target && e.target.closest && e.target.closest('video'))) tapped = Date.now(); }, true);
    const isServer = (f) => { if (f.tagName !== 'IFRAME') return false; const src = f.src || ''; if (${CHECK_URL}.test(src)) return true; if (!/^https?:/.test(src) || AD.test(src)) return false;
      if (Date.now() - tapped < 4000) f.__sbMine = 1;
      return !!f.__sbMine || ${PLAYER_URL}.test(src.replace(/^https?:\\/\\/[^/]+/, '')); };
    const PROPS = ['display', 'pointer-events', 'visibility', 'width', 'height'];
    const show = (f) => { f.removeAttribute('data-sb-hid'); if (f.__sbSt) { for (const k of PROPS) { f.style.removeProperty(k); if (f.__sbSt[k]) f.style.setProperty(k, f.__sbSt[k]); } f.__sbSt = null; } };
    const clean = () => {
      try {
        S.runs++;
        for (const f of document.querySelectorAll('iframe[data-sb-hid]')) if (isServer(f)) { show(f); S.back = (S.back || 0) + 1; }
        if (!css.isConnected) (document.head || document.documentElement).appendChild(css);
        // the site wrote "show" straight into a hidden layer's own style (that beats the rule above): hide it the same way
        for (const f of document.querySelectorAll('[data-sb-hid]')) { const b = f.getBoundingClientRect(); if (b.width || b.height) { if (!f.__sbSt) { f.__sbSt = {}; for (const k of PROPS) f.__sbSt[k] = f.style.getPropertyValue(k); } for (const [k, v] of [['display', 'none'], ['pointer-events', 'none'], ['visibility', 'hidden'], ['width', '0'], ['height', '0']]) f.style.setProperty(k, v, 'important'); } }
        const vids = [...document.querySelectorAll('video')].filter((v) => { const b = v.getBoundingClientRect(); return b.width > 200 && b.height > 120; });
        for (const v of vids) {
          const vb = v.getBoundingClientRect();
          for (const f of near(v)) {
            if (f.contains(v) || f.hasAttribute('data-sb-hid') || isServer(f)) continue;
            const b = f.getBoundingClientRect(); if (b.width < 50 || b.height < 50) continue;
            const w = Math.max(0, Math.min(b.right, vb.right) - Math.max(b.left, vb.left)), h = Math.max(0, Math.min(b.bottom, vb.bottom) - Math.max(b.top, vb.top));
            if (w * h < (f.tagName === 'IFRAME' ? 0.08 : 0.4) * vb.width * vb.height) continue; // a frame over even part of the picture is an ad
            if (f.tagName !== 'IFRAME') {
              if (/jw|vjs|plyr|control|player|video|caption|subtit|poster|play|seek|volume|progress|menu|setting|spinner|loading/i.test(String(f.className && f.className.baseVal !== undefined ? f.className.baseVal : f.className) + ' ' + f.id) || f.querySelector('video,button,input,[class*="control"],[class*="jw-"],[class*="vjs-"],[class*="plyr"]')) continue; // the player's own controls
              const cs = getComputedStyle(f);
              if (cs.position === 'static' || !(Number(cs.opacity) < 0.1 || (f.tagName === 'A' && !f.textContent.trim()))) continue; // only see-through click catchers
            }
            f.setAttribute('data-sb-hid', '1'); S.hid++;
          }
        }
      } catch (e) { S.err = String(e && e.message || e).slice(0, 80); }
    };
    // its own clock (the page can replace setInterval); new things on the page are looked at a moment later, once
    const moving = () => Date.now() - (window.__sbMv || 0) < 700; // the mouse is on the player's bar: measuring the page now is what made the episode stop for a moment
    let last = 0; const look = () => { if (moving() && Date.now() - last < 6000) return false; last = Date.now(); clean(); return true; };
    const loop = () => { look(); tick(loop, 1000); }; loop();
    let soon = 0;
    const OWN = '[class*="control" i],[class*="jw-"],[class*="vjs-"],[class*="plyr"],[class*="tooltip" i],[class*="progress" i],[class*="slider" i],[class*="time" i],[class*="thumb" i]';
    // only new boxes, links or frames, and not the player's own bar (its time and preview change with every move of the mouse)
    const news = (ms) => ms.some((x) => { if (!x.addedNodes.length || (x.target.closest && x.target.closest(OWN))) return false; for (const n of x.addedNodes) if (n.nodeType === 1 && /^(IFRAME|DIV|A)$/.test(n.tagName)) return true; return false; });
    try { new MutationObserver((ms) => { if (!soon && news(ms)) soon = tick(() => { soon = 0; look(); }, 300); }).observe(document.documentElement, { childList: true, subtree: true }); } catch {}
    return has();
  })()`;
  // also every 2 s into every frame (a player can load in ways that skip the event above); it runs once per page
  const playerFrames = new Set(); const fkey = (f) => { try { return f.processId + ':' + f.routingId; } catch { return ''; } };
  const runFix = (f, key = fkey(f)) => inCheck(f) ? null : f.executeJavaScript(PLAYER_FIX).then((v) => { if (v) playerFrames.add(key); else playerFrames.delete(key); }).catch(() => {});
  // Sites loop decoration animations forever (a pulsing button over a full-screen background): in the app that made the
  // whole page redraw, and the episode dropped half its frames (the page drew 20 times a second instead of 160). Endless
  // loops are paused, every 2 s; nothing near the video is touched, and one-time animations (menus opening) still run.
  const SMOOTH_FIX = `(() => { if (window.__sbSmooth) return; window.__sbSmooth = { paused: 0 };
    addEventListener('pointermove', () => { window.__sbMv = Date.now(); }, { capture: true, passive: true });
    const near = (el) => { for (const v of document.querySelectorAll('video')) { const p = v.closest('[class*="player" i],[id*="player" i],[class*="video" i],[id*="video" i]') || v.parentElement; if (p && (p.contains(el) || el.contains(p))) return true; } return false; };
    const go = () => {
      if (Date.now() - (window.__sbMv || 0) < 700) return void setTimeout(go, 1000);
      try { for (const a of document.getAnimations()) { if (a.playState !== 'running' || !a.effect || !a.effect.getTiming) continue; if (a.effect.getTiming().iterations !== Infinity) continue; const el = a.effect.target; if (el && near(el)) continue; a.pause(); window.__sbSmooth.paused++; } } catch {}
      setTimeout(go, 2000);
    };
    go();
  })()`;
  // (each frame gets them a few times while it loads, then only a look now and then; and never while the mouse is moving over the page:
  // on a site full of ad frames this was a burst of work every 2 s, felt when you moved over the player's bar)
  const seenF = new Map(); contents.on('did-frame-navigate', (_e2, _u, _c, _s, _main, pid, rid) => seenF.delete(pid + ':' + rid)); let round = 0;
  const pfT = setInterval(() => {
    if (contents.isDestroyed()) return clearInterval(pfT); if (Date.now() - moved < 700) return; round++;
    try { const l = contents.mainFrame.framesInSubtree; if (seenF.size > 400) seenF.clear(); for (const f of l) { if (inCheck(f)) continue; const k = fkey(f), n = seenF.get(k) || 0; if (n >= 4 && (round + k.length) % 6) continue; seenF.set(k, n + 1); if (n < 4) f.executeJavaScript(SMOOTH_FIX).catch(() => {}); const q = lookOf.get(tabId); if (q) improve(f, q); if (f !== contents.mainFrame) runFix(f, k); } } catch {}
  }, 2000);
  contents.once('destroyed', () => clearInterval(pfT));
  // a player that notices its ads aren't showing sends its own frame away (to google.com…): the episode vanishes.
  // A frame inside the page leaving for another site's front page by itself (you didn't click) is stopped.
  contents.on('will-frame-navigate', (e) => {
    try {
      if (e.isMainFrame || isCheck(e.url) || inCheck(e.frame)) return;
      // the page around the player gave the frame a new address: that's you picking another server
      if (e.initiator && e.frame && fkey(e.initiator) !== fkey(e.frame)) return;
      const cur = new URL(e.frame?.url || 'about:blank'), next = new URL(e.url);
      if (!/^https?:$/.test(cur.protocol) || !/^https?:$/.test(next.protocol)) return;
      if (near(brand(cur.hostname), brand(next.hostname))) return;
      // the frame playing your episode never leaves for another site: a tap on the video is play/pause, not an ad
      if (looksPlayer(e.url)) return; // from one player to another: a server picked inside the player
      if (e.frame && playerFrames.has(fkey(e.frame))) { e.preventDefault(); log(`web: kept the player (${cur.hostname} tried to go to ${next.hostname})`); return; }
      const touched = Date.now() - lastInput < 2500;
      if (!touched && (next.pathname === '/' || next.pathname === '') && !next.search) { e.preventDefault(); log(`web: kept the player (${cur.hostname} tried to leave for ${next.hostname})`); }
    } catch {}
  });
  contents.on('did-frame-finish-load', (_e, isMain, pid, rid) => {
    if (isMain) return;
    try { const { webFrameMain } = require('electron'); const f = webFrameMain.fromId(pid, rid); if (f) runFix(f); } catch {}
  });
  contents.on('will-navigate', (ev, url) => { if ((ev.isMainFrame ?? true) !== false) guard(ev, url || ev.url, 'navigate'); });
  contents.on('will-redirect', (ev, url, inPlace, isMainFrame) => { if ((ev.isMainFrame ?? isMainFrame) !== false) { redirecting = true; guard(ev, url || ev.url, 'redirect'); } });
  contents.setWindowOpenHandler(({ url }) => {
    // a music site's own sign-in window (Google, Apple, Facebook): a real window you can use
    if (isMusic(contents.id)) return /^https:/i.test(url) && Date.now() - lastInput < 5000 ? { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, parent: mainWin || undefined, title: 'Silver Bullet', webPreferences: { contextIsolation: true, nodeIntegration: false } } } : { action: 'deny' };
    try {
      const cur = new URL(contents.getURL()).hostname.replace(/^www\./, '');
      const next = new URL(url).hostname.replace(/^www\./, '');
      if (cur && (next === cur || next.endsWith('.' + cur))) { contents.loadURL(url); return { action: 'deny' }; }
    } catch {}
    // a server that opens in its own window (you pressed it): offered inside the app instead of being lost with the ads
    if (looksPlayer(url) && Date.now() - lastInput < 1500 && !AD_HOST.test((() => { try { return new URL(url).hostname; } catch { return ''; } })())) { try { mainWin?.webContents.send('web:popup', url); } catch {} }
    // An ad window from a player: players wait for their ad to "open" before they play, and a refused window kept the
    // episode locked (every tap swallowed). So the window opens hidden, muted, and is closed straight away.
    return { action: 'allow', overrideBrowserWindowOptions: { show: false, width: 200, height: 200, skipTaskbar: true, focusable: false, webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: true } } };
  });
  contents.on('did-create-window', (w, d) => {
    if (isMusic(contents.id)) return;
    try { w.webContents.setAudioMuted(true); } catch {}
    log('web: ad window closed unseen', String(d?.url || '').slice(0, 60));
    setTimeout(() => { try { w.destroy(); } catch {} }, 400);
  });
  // right-click inside a site: copy the link / text, paste, open it in your browser (sites in the app had no menu at all)
  contents.on('context-menu', (_ev, p) => {
    const { Menu, clipboard } = require('electron');
    const t = [];
    if (p.linkURL) t.push({ label: '🔗 انسخ الرابط', click: () => clipboard.writeText(p.linkURL) }, { label: '🌐 افتح الرابط بالمتصفح', click: () => { if (/^(https?|mailto):/i.test(p.linkURL)) shell.openExternal(p.linkURL); } });
    if (p.selectionText) t.push({ label: '📋 نسخ', click: () => clipboard.writeText(p.selectionText) });
    if (p.isEditable) t.push({ label: '📥 لصق', click: () => contents.paste() });
    if (p.mediaType === 'image' && p.srcURL) t.push({ label: '🖼 انسخ رابط الصورة', click: () => clipboard.writeText(p.srcURL) });
    t.push({ type: 'separator' }, { label: '🔗 انسخ رابط الصفحة', click: () => clipboard.writeText(contents.getURL()) }, { label: '↻ تحديث', click: () => contents.reload() });
    Menu.buildFromTemplate(t).popup();
  });
});
ipcMain.handle('clip:image', async (_e, src) => { try { const { nativeImage } = require('electron'); const img = /^data:/.test(src) ? nativeImage.createFromDataURL(src) : nativeImage.createFromPath(String(src).replace(/^file:\/+/, '')); if (img.isEmpty()) return false; await copyPicture(img); return true; } catch { return false; } });
ipcMain.handle('clip:write', async (_e, text) => { try { await require('electron').clipboard.writeText(String(text || '')); return true; } catch { return false; } });
// open the current page in the user's real browser (e.g. to pass a "verify you're human" check there)
// "this site doesn't work without tracking. Do you agree?" A no is kept, a yes opens it again with the blocker off for that site alone
const trackAsk = (() => {
  const f = path.join(app.getPath('userData'), 'track-no.json'), no = new Set(readJson(f) || []), on = new Map();
  ipcMain.handle('track:answer', (_e, h, yes) => { const c = on.get(h); on.delete(h); log('tracking:', h, yes ? 'you agreed' : yes === false ? 'you said no' : 'not answered'); if (yes === false) { no.add(h); writeJson(f, [...no]); } if (yes && adBlocker && !adBlocker.isOff('https://' + h)) { adBlocker.toggle('https://' + h); try { if (c && !c.isDestroyed()) c.reload(); } catch {} } return true; });
  // what you decided for each site, and changing it: t = tracking and ads (ask | no | yes), p = keeping its password (ask | no)
  ipcMain.handle('site:perm', (_e, h, k, v) => {
    const bare = (x) => String(x).replace(/^www\./, ''), ok = (x) => /^[a-z0-9.-]+(:\d+)?$/i.test(x || ''), name = bare(h || '').replace(/:\d+$/, '');
    if (ok(h) && k === 't') { no.delete(name); if (v === 'no') no.add(name); writeJson(f, [...no]); if (adBlocker && adBlocker.isOff('https://' + name) !== (v === 'yes')) adBlocker.toggle('https://' + name); }
    if (ok(h) && k === 'p') logins.never.set(bare(h), v === 'no');
    const offs = adBlocker?.offs() || [], nv = logins.never.list(); return [...new Set([...no, ...offs, ...nv])].sort().map((x) => ({ h: x, t: offs.includes(x) ? 'yes' : no.has(x) ? 'no' : 'ask', p: nv.includes(x) ? 'no' : 'ask' }));
  });
  return { said: (h) => no.has(h) || on.has(h), ask(h, c, t) { on.set(h, c); log('tracking:', h, 'says it needs it:', t.replace(/\s+/g, ' ').slice(0, 90)); try { mainWin?.webContents.send('track:ask', h); } catch {} } };
})();
ipcMain.handle('web:openExternal', (_e, url) => { try { if (/^https?:\/\//i.test(String(url))) { shell.openExternal(String(url)); return true; } } catch {} return false; });

// Only one Preview window: opening it again just brings the existing one to the front.
const gotLock = !isSecondCopy;
if (!gotLock) app.quit();
const MAIN_FILES = ['main.js', 'guard.js', 'playclock.js', 'notrack.js', 'browse.js', 'logins.js', 'spquiet.js', 'noads.js', 'adblock.js', 'adengine.js', 'adpre.js', 'engine.js', 'engineswap.js', 'preload.js', 'roms.js', 'retronames.js', 'modkit.js', 'bioskit.js', 'boot.js', 'remote.js', 'line.js', 'torrent.js', 'deals.js', 'webfix.js', 'quality.js', 'songs.js', 'songsrc.js', 'discord.js', 'keep.js'];
const codeStamp = () => MAIN_FILES.map((f) => { try { return fs.statSync(path.join(SRC_DIR, f)).size + ':' + Math.round(fs.statSync(path.join(SRC_DIR, f)).mtimeMs / 1000); } catch { return 0; } }).join();
function copyPageFiles() { // html / css / js / ps from the project folder into the running app
  if (path.resolve(SRC_DIR) === path.resolve(__dirname)) return;
  for (const [from, to] of [[SRC_DIR, __dirname], [path.join(SRC_DIR, 'ps'), path.join(__dirname, 'ps')], [path.join(SRC_DIR, 'assets'), path.join(__dirname, 'assets')], [path.join(SRC_DIR, 'fonts'), path.join(__dirname, 'fonts')]]) {
    let list = []; try { list = fs.readdirSync(from); } catch { continue; }
    try { fs.mkdirSync(to, { recursive: true }); } catch {}
    for (const f of list.filter((x) => /\.(html|css|js|ps1|cs|png|ico|svg)$/i.test(x) && !/^(main|preload|roms|boot)\.js$/i.test(x))) { try { fs.copyFileSync(path.join(from, f), path.join(to, f)); } catch {} }
  }
}
const STARTED_STAMP = codeStamp();
// the screen's own files, by what's in them (their dates change when they're only copied again)
const pageStamp = () => { const h = require('crypto').createHash('md5'); for (const d of [__dirname, path.join(__dirname, 'assets'), path.join(__dirname, 'fonts')]) { try { for (const f of fs.readdirSync(d).sort()) if (/\.(html|css|js|svg|png)$/i.test(f)) h.update(f).update(fs.readFileSync(path.join(d, f))); } catch {} } return h.digest('hex'); };
let shownStamp = ''; setTimeout(() => { shownStamp ||= pageStamp(); }, 6000); // (not while the app is starting)
app.on('second-instance', () => {
  if (!mainWin) return;
  if (codeStamp() !== STARTED_STAMP) {
    log('code updated, restarting');
    app.relaunch(fs.existsSync(INSTALLED_EXE) ? { execPath: INSTALLED_EXE, args: [] } : undefined); app.exit(0); return;
  }
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show(); mainWin.focus();
  // opening the icon again only brings the window up. It's loaded again only when its files really changed: loading it for
  // nothing closed the episode you were watching and "watch with me"
  copyPageFiles();
  const now = pageStamp(); if (now === (shownStamp ||= now)) return;
  shownStamp = now; mainWin.webContents.reload();
});

// Diagnostics: dropping a "snap-request.txt" next to the project makes Preview save a
// screenshot of itself (preview-snap.png). The file may name a view, e.g. "page:games".
let roms = null, remoteApi = null;
function watchSnapRequests() {
  const req = path.join(SRC_DIR, 'snap-request.txt');
  const look = async () => {
    if (!mainWin || !fs.existsSync(req)) return;
    let cmd = '';
    try { cmd = fs.readFileSync(req, 'utf8').trim(); fs.unlinkSync(req); } catch { return; }
    try {
      if (/^restart\b/.test(cmd)) {
        log('restart requested');
        if (!process.env.SB_INSTALLED && path.resolve(SRC_DIR) !== path.resolve(__dirname)) { // running from the copy: bring every file over first
          copyPageFiles();
          for (const f of MAIN_FILES) { try { fs.copyFileSync(path.join(SRC_DIR, f), path.join(__dirname, f)); } catch {} }
        }
        app.relaunch(fs.existsSync(INSTALLED_EXE) ? { execPath: INSTALLED_EXE, args: [] } : undefined); app.exit(0); return; }
      if (/^log\b/.test(cmd)) { fs.copyFileSync(LOG_FILE, path.join(SRC_DIR, 'preview-log.txt')); try { const o = fs.readFileSync(LOG_FILE + '.old', 'utf8').split('\n').filter((l) => /songs|an ad|ad blocker|verification|robot/i.test(l)); fs.appendFileSync(path.join(SRC_DIR, 'preview-log.txt'), '\n--- before (songs and ads only)\n' + o.slice(-400).join('\n')); } catch {} return; }
      if (/^adstats\b/.test(cmd)) { log('adstats', JSON.stringify(global.__adStats?.() || null)); cmd = ''; }
      if (/^wvfix\b/.test(cmd)) { (async () => { const out = []; for (const w of webContents.getAllWebContents()) { if (w.getType() !== 'webview') continue; for (const f of w.mainFrame.framesInSubtree) { if (f === w.mainFrame) continue; try { const r = await f.executeJavaScript(`JSON.stringify({ fix: window.__sbPlayerFix || null, vids: document.querySelectorAll('video').length, layers: [...document.querySelectorAll('iframe')].map((x) => x.getAttribute('data-sb-hid') ? 'hid' : (getComputedStyle(x).display + ' ' + Math.round(x.getBoundingClientRect().width))) })`, false); out.push((f.url || '').slice(0, 45) + ' ' + r); } catch (e) { out.push((f.url || '').slice(0, 45) + ' err ' + e.message.slice(0, 50)); } } } log('wvfix ' + out.join(' || ')); })(); cmd = ''; }
      if (/^bwtest\b/.test(cmd)) { (async () => { // (diagnostics) the same player in a plain window: smooth there = the embedded <webview> is the slow part
        const url = cmd.split(/\s+/)[1] || 'https://down.vidtube.one/embed-v3ft18uqdh7a.html';
        const MEASURE = `(async () => { const v = [...document.querySelectorAll('video')].find((x) => x.videoWidth); if (v && v.paused) { try { v.muted = true; await v.play(); } catch {} } const q0 = v && v.getVideoPlaybackQuality(); let n = 0; const t0 = performance.now(); await Promise.race([new Promise((r) => { const f = (t) => { n++; if (t - t0 < 4000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }), new Promise((r) => setTimeout(r, 4500))]); const q1 = v && v.getVideoPlaybackQuality(); return 'rafFps=' + Math.round(n / 4) + (v ? ' dropped=' + (q1.droppedVideoFrames - q0.droppedVideoFrames) + '/' + (q1.totalVideoFrames - q0.totalVideoFrames) + ' paused=' + v.paused : ' no video'); })()`;
        const w = new BrowserWindow({ width: 1280, height: 760, show: true, title: 'Silver Bullet test', webPreferences: { partition: 'persist:preview', backgroundThrottling: false, contextIsolation: true } });
        setTimeout(() => { try { w.destroy(); } catch {} }, 30000); // closes by itself whatever happens
        w.loadURL(url).catch(() => {});
        await new Promise((r) => setTimeout(r, 9000));
        const out = [];
        for (const f of w.webContents.mainFrame.framesInSubtree) { try { const r = await Promise.race([f.executeJavaScript(MEASURE, true), new Promise((z) => setTimeout(() => z(''), 7000))]); if (r) out.push((f.url || '').slice(0, 40) + ' :: ' + r); } catch {} }
        log('bwtest plain window: ' + out.join(' || '));
        try { w.destroy(); } catch {}
      })(); cmd = ''; }
      if (/^wveval\b/.test(cmd)) { (async () => { let code = ''; try { code = fs.readFileSync(path.join(SRC_DIR, 'snap-eval.js'), 'utf8'); } catch {} if (!code) return log('wveval: no snap-eval.js'); const out = []; try { const r = await Promise.race([mainWin.webContents.executeJavaScript(code, true), new Promise((z) => setTimeout(() => z('timeout'), 7000))]); out.push('APP WINDOW :: ' + String(r).slice(0, 400) + ' focused=' + mainWin.isFocused()); } catch (e) { out.push('APP WINDOW err ' + e.message.slice(0, 60)); } for (const w of webContents.getAllWebContents()) { if (w.getType() !== 'webview') continue; for (const f of w.mainFrame.framesInSubtree) { try { const r = await f.executeJavaScript(code, true); if (r) out.push((f.url || '').slice(0, 45) + ' :: ' + String(r).slice(0, 800)); } catch (e) { out.push((f.url || '').slice(0, 45) + ' err ' + e.message.slice(0, 80)); } } } log('wveval ' + out.join(' || ')); })(); cmd = ''; } // (diagnostics: runs snap-eval.js in every frame of the web tab)
      if (/^gpuinfo\b/.test(cmd)) { (async () => { let info = {}; try { info = await app.getGPUInfo('basic'); } catch {} const devs = (info.gpuDevice || []).map((g) => `${g.vendorId}:${g.deviceId} active=${g.active} ${g.driverVersion || ''}`); const disp = screen.getAllDisplays().map((d) => `${d.label || d.id} ${d.size.width}x${d.size.height}@${d.displayFrequency}Hz x${d.scaleFactor}${d.id === screen.getPrimaryDisplay().id ? ' primary' : ''}`); let win = ''; try { const b = mainWin.getBounds(); win = JSON.stringify(screen.getDisplayMatching(b).label || screen.getDisplayMatching(b).id); } catch {} log('gpuinfo devices: ' + devs.join(' | ') + '\n displays: ' + disp.join(' | ') + '\n app on: ' + win + '\n features: ' + JSON.stringify(app.getGPUFeatureStatus())); })(); cmd = ''; }
      if (/^wvplay\b/.test(cmd)) { for (const w of webContents.getAllWebContents()) { if (w.getType() !== 'webview') continue; for (const f of w.mainFrame.framesInSubtree) f.executeJavaScript(`(() => { const v = [...document.querySelectorAll('video')].find((x) => x.videoWidth); if (v) { v.play(); return 'playing'; } return ''; })()`, true).then((r) => r && log('wvplay', r)).catch(() => {}); } cmd = ''; }
      if (/^wvstats\b/.test(cmd)) { (async () => { const out = []; for (const w of webContents.getAllWebContents()) { if (w.getType() !== 'webview') continue; for (const f of w.mainFrame.framesInSubtree) { try { const r = await f.executeJavaScript(`(() => { const v = [...document.querySelectorAll('video')].find((x) => x.videoWidth); if (!v) return ''; if (!v.__sbS) { v.__sbS = { w: 0, st: 0, since: Date.now(), t0: v.currentTime }; v.addEventListener('waiting', () => v.__sbS.w++); v.addEventListener('stalled', () => v.__sbS.st++); } const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : {}; let ahead = 0; for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime && v.buffered.end(i) >= v.currentTime) ahead = v.buffered.end(i) - v.currentTime; const S = v.__sbS; return 'secs=' + Math.round((Date.now() - S.since) / 1000) + ' played=' + Math.round(v.currentTime - S.t0) + ' waiting=' + S.w + ' stalled=' + S.st + ' dropped=' + (q.droppedVideoFrames || 0) + '/' + (q.totalVideoFrames || 0) + ' ahead=' + ahead.toFixed(1) + 's rate=' + v.playbackRate + ' paused=' + v.paused + ' ' + v.videoWidth + 'x' + v.videoHeight + ' src=' + String(v.currentSrc).slice(0, 50); })()`, false); if (r) out.push((f.url || '').slice(0, 50) + ' :: ' + r); } catch {} } } let cpu = ''; try { cpu = app.getAppMetrics().map((m) => m.type + ' ' + Math.round(m.cpu?.percentCPUUsage || 0) + '%').join(', '); } catch {} log('wvstats ' + (out.join(' || ') || 'no video') + ' | cpu ' + cpu); })(); cmd = ''; }
      if (/^wvprobe\b/.test(cmd)) { (async () => { const out = []; for (const w of webContents.getAllWebContents()) { if (w.getType() !== 'webview') continue; out.push('page ' + w.getURL().slice(0, 80) + ' audible=' + w.isCurrentlyAudible() + ' painting=' + (w.isPainting?.() ?? '?')); for (const f of w.mainFrame.framesInSubtree) { try { const r = await f.executeJavaScript(`(() => { const v = [...document.querySelectorAll('video')].map((x) => { const b = x.getBoundingClientRect(); const cs = getComputedStyle(x); return 'video ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' t=' + x.currentTime.toFixed(0) + ' paused=' + x.paused + ' rs=' + x.readyState + ' vis=' + cs.visibility + ' disp=' + cs.display + ' op=' + cs.opacity + ' vw=' + x.videoWidth; }); const i = [...document.querySelectorAll('iframe')].map((x) => { const b = x.getBoundingClientRect(); const cs = getComputedStyle(x); return 'iframe ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' ' + cs.display + '/' + cs.visibility + '/' + cs.opacity + ' ' + (x.src || '').slice(0, 70); }); return [...v, ...i].join(' | '); })()`, false); out.push('  frame ' + (f.url || '').slice(0, 70) + ' :: ' + r); } catch (e) { out.push('  frame ' + (f.url || '').slice(0, 60) + ' :: err ' + e.message.slice(0, 60)); } } } let gpu = ''; try { gpu = JSON.stringify(app.getGPUFeatureStatus()).slice(0, 300); } catch {} log('wvprobe\n' + out.join('\n') + '\ngpu ' + gpu); })(); cmd = ''; }
      if (/^emutest\b/.test(cmd)) { emuSelfTest(); cmd = ''; }
      if (/^themeshots\b/.test(cmd)) { (async () => { // (diagnostics) a picture of every theme, home + games, in _themeshots; your theme comes back after
        const views = (cmd.split(/\s+/)[2] || 'home,page:games').split(',');
        let ids = []; const was = await mainWin.webContents.executeJavaScript('data.theme').catch(() => '');
        try { ids = await mainWin.webContents.executeJavaScript('THEMES.map((t) => t.id)'); } catch {}
        const only = (cmd.split(/\s+/)[1] || '').split(',').filter((x) => x && x !== 'all'); if (only.length) ids = ids.filter((x) => only.includes(x));
        const dir = path.join(SRC_DIR, '_themeshots'); fs.mkdirSync(dir, { recursive: true });
        for (const id of ids) for (const v of views) {
          mainWin.webContents.send('debug:goto', `theme:${id} ${v}`);
          await new Promise((r) => setTimeout(r, 3200));
          try { const img = await mainWin.webContents.capturePage(); fs.writeFileSync(path.join(dir, `${id}-${v.replace(/\W+/g, '_')}.jpg`), img.resize({ width: 1280 }).toJPEG(80)); } catch (e) { log('themeshot failed', id, e.message); }
        }
        if (was) mainWin.webContents.send('debug:goto', `theme:${was} home`);
        log('themeshots done', ids.length, 'themes ×', views.length);
      })(); cmd = ''; }
      if (/^scrtest\b/.test(cmd)) { (async () => { const out = []; for (let i = 0; i < 8; i++) { const t = Date.now(); const r = await screenFrame(1920, 0.8); out.push(`${Date.now() - t}ms ${Math.round((r?.d?.length || 0) * 0.75 / 1024)}KB`); } let wh = ''; try { wh = await capWin?.webContents.executeJavaScript('(() => { const v = document.querySelector("video"); return v ? v.videoWidth + "x" + v.videoHeight : "none"; })()'); } catch {} log('screen test', wh || 'snapshots', out.join(', ')); const r = await screenFrame(1920, 0.8); if (r?.d) fs.writeFileSync(path.join(SRC_DIR, 'scr-test.jpg'), Buffer.from(r.d.split(',')[1], 'base64')); })(); cmd = ''; }
      if (cmd === 'mixer') { mixer({}).then((r) => log('mixer test', JSON.stringify({ ok: r?.ok, err: r?.err, msg: r?.msg, master: r?.master, apps: (r?.apps || []).map((x) => x.name + ' ' + Math.round(x.vol * 100) + '%' + (x.mute ? ' muted' : '') + (x.ico ? ' +icon' : '')) }))); cmd = ''; }
      if (/^ps:/.test(cmd)) { const f = path.join(SRC_DIR, 'ps', cmd.slice(3).trim().replace(/[^\w.-]/g, '') + '.ps1'); execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { windowsHide: true, timeout: /gitpush/.test(f) ? 300000 : 60000, maxBuffer: 4e6 }, (err, out, er) => log('ps result', path.basename(f), String(out || '').slice(0, 6000), String(er || (err && err.message) || '').slice(0, 1500))); cmd = ''; }
      if (/^emulog:/.test(cmd)) { emuLogTail(cmd.slice(7).trim()); cmd = ''; }
      if (/^playrom:/.test(cmd)) { const f = cmd.slice(8).trim(); roms?.launchFile?.(f).then((r) => log('playrom result:', r || 'started')); cmd = ''; }
      if (/^importdir:/.test(cmd)) { const d = cmd.slice(10).trim(); const n = roms?.importDir?.(d); log('import dir', d, n); cmd = ''; }
      if (/^(sonyfw:(ps3|vita)|emuprepare:.*)$/.test(cmd.trim())) { mainWin.webContents.send('debug:goto', cmd.trim()); cmd = ''; }
      if (/^emuinstall:/.test(cmd)) { const ids = cmd.slice(11).trim().split(','); mainWin.webContents.send('debug:goto', 'emuinstall:' + ids.join(',')); cmd = ''; }
      if (/^reload\b/.test(cmd)) { // copy updated page files from the desktop folder and reload
        copyPageFiles(); shownStamp = pageStamp();
        mainWin.webContents.reload();
        await new Promise((r) => setTimeout(r, 4000));
        cmd = cmd.replace(/^reload\s*/, '');
      }
      if (cmd) { mainWin.webContents.send('debug:goto', cmd); await new Promise((r) => setTimeout(r, 2500)); }
      const img = await mainWin.webContents.capturePage();
      fs.writeFileSync(path.join(SRC_DIR, 'preview-snap.png'), img.toPNG());
      log('snap saved', cmd);
    } catch (e) { log('snap failed', e.message); }
  };
  let t = 0; try { fs.watch(SRC_DIR, (_e, f) => { if (f === 'snap-request.txt') { clearTimeout(t); t = setTimeout(look, 400); } else if (/\.(js|css|html)$/i.test(f || '')) srcDirty = Date.now(); }); fs.watch(path.join(SRC_DIR, 'ps'), () => { srcDirty = Date.now(); }); } catch { srcWatched = false; } setInterval(look, srcWatched ? 60000 : 5000); look();
}

app.whenReady().then(async () => {
  if (!gotLock) return;
  if (await newestFirst()) return;
  createWindow(); try { splashWin?.destroy(); } catch {}
  watchSnapRequests();
  roms = null;
  let tor = null;
  try {
    roms = require('./roms').setupRoms({ ipcMain, app, net, log, isPaused: () => isPaused(), EMU_ROOT, installedEmus, foundExe, run, sevenZip, download, trackSpawn, getWin: () => mainWin, repairTorrent: (f) => tor?.repair?.(f), steamGameDir, epicGameDir, readLnk, phones: () => friends?.pads() || [], extraBios: [path.join(SRC_DIR, 'bios'), path.join(SRC_DIR, 'BIOS')] });
  } catch (e) { log('roms setup failed', e.message); }
  setTimeout(() => scanForEmus().catch((e) => log('emu scan', e.message)), 15000);
  setTimeout(() => backupSaves().catch((e) => log('saves', e.message)), 45000);
  try {
    tor = torApi = require('./torrent').setupTorrents({ ipcMain, app, net, log, download, run, EMU_ROOT, phoneNote: (t, m) => remoteApi?.notifyPhone?.(t, m), getWin: () => mainWin, importGame: (f, mv) => roms?.importFile(f, mv) });
  } catch (e) { log('torrent setup failed', e.message); }
  const sendUi = (c, m) => { try { mainWin?.webContents.send(c, m); } catch {} };
  try {
    const keep = require('./keep')({ ipcMain, app, log, EMU_ROOT, sevenZip, send: sendUi });
    const steam = {
      async find(id) { // { dir, lib, libs }: where the game is, and every Steam library
        const root = await steamRoot(); if (!root) return null; const libs = new SteamLibs([root]), lf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
        if (lf) for (const v of Object.values(getCI(parseVdf(lf), 'libraryfolders') || {})) { const p = typeof v === 'object' ? getCI(v, 'path') : null; if (p) libs.add(p); }
        for (const lib of libs) { const a = getCI(parseVdf(readText(path.join(lib, 'steamapps', `appmanifest_${id}.acf`)) || ''), 'AppState'), d = a && getCI(a, 'installdir'); if (!d) continue; if (Number(getCI(a, 'StateFlags')) !== 4) return null; const dir = path.join(lib, 'steamapps', 'common', d); return fs.existsSync(dir) ? { dir, lib, libs: [...libs].filter((x) => fs.existsSync(path.join(x, 'steamapps'))) } : null; }
        return null;
      },
      async change(fn) { const root = await steamRoot(), was = await steamRunning(); if (was) await steamStop(root); try { await fn(); } finally { if (was) steamStart(root); } }, // Steam writes its own list again when it closes, so it's closed for this moment
    };
    require('./mover')({ ipcMain, app, log, send: sendUi, keep, romFootprint, epicGameDir, steam, busy: () => gamesRunning || restState.game });
  } catch (e) { log('keep setup failed', e.message); }
  try { friends = require('./friends')({ ipcMain, app, log, helperExe, lanAddress, qrSvgOf, download, run, send: sendUi, test: TEST_COPY }); } catch (e) { log('friends setup failed', e.message); }
  try { require('./songs')({ ipcMain, app, net, log, base: TEST_COPY ? process.env.SB_SONGS : '' }); } catch (e) { log('songs setup failed', e.message); }
  try { require('./deals')({ ipcMain, app, net, log, shell, phoneNote: (t, m) => remoteApi?.notifyPhone?.(t, m) }); } catch (e) { log('deals setup failed', e.message); }
  ipcMain.handle('phone:note', (_e, t, m) => remoteApi?.notifyPhone?.(String(t).slice(0, 80), String(m).slice(0, 400)));
  // the phone page works even if the torrent part failed to start
  // the phone's "from anywhere" page (docs/remote.html) is rebuilt from the current code whenever it changed, in the project
  // folder and in the GitHub copy next to it, so the next push carries it and the online page is never behind
  setTimeout(() => {
    try {
      const html = require('./remote').page(true);
      for (const dir of [path.join(SRC_DIR, 'docs'), path.join(SRC_DIR, '_GitHub (Silver Bullet)', 'docs')]) {
        const f = path.join(dir, 'remote.html');
        if (!fs.existsSync(dir)) continue;
        let cur = ''; try { cur = fs.readFileSync(f, 'utf8'); } catch {}
        if (cur !== html) { fs.writeFileSync(f, html); log('phone page rebuilt:', f); }
      }
    } catch (e) { log('phone page rebuild failed', e.message); }
  }, 20000);
  try { remoteApi = require('./remote')({ ipcMain, app, net, log, wakeHelper, webResolve, webMedia, getWin: () => mainWin, mediaAsk, mediaKey: mediaKeyPress, setVolume: setAppVolume, torAdd: (w) => tor?.add?.(w) || { ok: false }, lanAddress, qrSvgOf, pcAction, pcInfo, steamInstall: steamRemoteInstall, steamDl: () => steamDlList, steamAct, steamUpdates: () => steamUpdates, steamUpdateNow, pcInput, mixer, deckGet: () => deckCfg(), deckSet: (d) => { deckCache = { ...deckClean(d), kairos: 1 }; fs.writeFileSync(deckFile(), JSON.stringify(deckCache)); try { mainWin?.webContents.send('deck:changed'); } catch {} return deckCache; }, screenFrame, playInfo, setPlayLimit, shareFile, sharedList, sharedDel, phoneVersion, phoneSmall, phoneClip, clipMeta, videoFrame, steamClear: () => { for (const [id, t] of steamTracked) if (t.doneAt) steamTracked.delete(id); steamDlList = steamDlList.filter((x) => x.st !== 'done'); } }); } catch (e) { log('phone remote failed', e.message); }
  unpackTools();
  // Block common ad / pop-up networks inside the in-app web tabs (movie sites are full of them).
  // Only requests to those networks are looked at: every other request (the video itself) goes straight through,
  // instead of every single video piece stopping by here first (that made videos and "watch with me" stutter).
  const AD_HOSTS = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'popads.net', 'popcash.net', 'propellerads.com', 'exoclick.com', 'exosrv.com', 'juicyads.com', 'adsterra.com', 'a-ads.com', 'hilltopads.net', 'adcash.com', 'onclickads.net', 'clickadu.com', 'trafficjunky.net', 'mgid.com', 'revcontent.com', 'taboola.com', 'outbrain.com', 'adnxs.com', 'rubiconproject.com', 'pubmatic.com', 'criteo.com', 'zedo.com', 'yllix.com', 'monetag.com', 'highperformanceformat.com', 'bidgear.com'];
  // hundreds of thousands of names, kept as one number each (53 bits, sorted) instead of as words: the same answers in a tenth of the memory
  const hostSet = require('./hostset');
  try {
    const wses = session.fromPartition('persist:preview');
    // 🛡 an ad blocker like Brave's: the public ad-server lists (AdGuard's and Peter Lowe's, tens of thousands of
    // names), downloaded once a week and kept on disk. Only scripts, frames, pictures and pings are checked (that's how
    // ads arrive); the video itself never stops here, so nothing stutters.
    const blockFile = path.join(app.getPath('userData'), 'adblock-hosts.json');
    let trackN = 0; const topUrl = (d) => { try { return d.webContents?.getURL() || ''; } catch { return ''; } }, frameUrl = (d) => { try { return d.frame?.url || ''; } catch { return ''; } };
    let blockSet = hostSet(AD_HOSTS), allowSet = new Set(), blockedN = 0, seenTypes = {}; const frameSaid = new Set();
    const loadLists = (j) => { if (j?.block?.length > 1000) { blockSet = hostSet(AD_HOSTS.concat(j.block)); allowSet = new Set(j.allow || []); log('ad blocker:', blockSet.size, 'ad servers,', allowSet.size, 'exceptions'); } };
    try { loadLists(JSON.parse(fs.readFileSync(blockFile, 'utf8'))); } catch {}
    const refreshLists = async () => {
      let old = {}; try { old = JSON.parse(fs.readFileSync(blockFile, 'utf8')); } catch {}
      if (old.at && Date.now() - old.at < 7 * 864e5) return;
      const block = new Set(), allow = new Set();
      const LISTS = ['https://adguardteam.github.io/AdGuardSDNSFilter/Filters/filter.txt', 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext'];
      for (const u of LISTS) {
        try {
          const r = await net.fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status);
          for (let line of (await r.text()).split(/\r?\n/)) {
            line = line.trim(); if (!line || /^[!#[]/.test(line)) continue;
            let m = /^@@\|\|([a-z0-9.-]+)\^/i.exec(line); if (m) { allow.add(m[1].toLowerCase()); continue; }
            m = /^\|\|([a-z0-9.-]+)\^(\$.*)?$/i.exec(line) || /^([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/i.exec(line);
            if (m && !(m[2] && /badfilter|denyallow|dnsrewrite|client=|ctag=/.test(m[2]))) block.add(m[1].toLowerCase());
          }
        } catch (e) { log('ad blocker: list failed', u.slice(0, 60), e.message); }
      }
      if (block.size > 1000) { const j = { at: Date.now(), block: [...block], allow: [...allow] }; try { fs.writeFileSync(blockFile, JSON.stringify(j)); } catch {} loadLists(j); }
    };
    setTimeout(() => refreshLists().catch(() => {}), 15000); setInterval(() => refreshLists().catch(() => {}), 24 * 3600e3);
    const isAd = (host) => { // the name or any parent domain is on the list ("x.ads.example.com" → "ads.example.com" → "example.com")
      host = String(host || '').toLowerCase(); let h = host;
      for (let i = 0; i < 6 && h.includes('.'); i++) { if (allowSet.has(h)) return false; if (blockSet.has(h)) return true; h = h.slice(h.indexOf('.') + 1); }
      return false;
    };
    // a site that forbids full screen in its headers: that line alone is dropped, the rest stays
    // (and another company's picture or script can't leave a cookie. Never the video's own pieces: they don't pass by here)
    wses.webRequest.onHeadersReceived({ urls: ['*://*/*'], types: ['mainFrame', 'subFrame', 'image', 'script', 'stylesheet', 'font', 'ping'] }, (d, cb) => {
      const h = d.responseHeaders || {}; let hit = false;
      if (!/Frame$/.test(d.resourceType)) {
        const k = Object.keys(h).filter((x) => /^set-cookie2?$/i.test(x)); if (!k.length || CHECK_URL.test(d.url) || offHere(d.webContents) || !noTrack.other(d.url, topUrl(d), frameUrl(d))) return cb({});
        for (const x of k) delete h[x]; trackN++; return cb({ responseHeaders: h });
      }
      if (Object.keys(h).some((k) => /^cf-mitigated$/i.test(k) && /challenge/i.test(h[k]))) { checkPages.add(pageOf(d.url)); log('web: verification page', pageOf(d.url).slice(0, 80)); } else checkPages.delete(pageOf(d.url));
      for (const k of Object.keys(h)) if (/^(permissions|feature)-policy$/i.test(k) && h[k].some((x) => /fullscreen/i.test(x))) { hit = true; const sep = /^p/i.test(k) ? ',' : ';'; h[k] = h[k].map((x) => x.split(sep).filter((y) => !/^\s*fullscreen/i.test(y)).join(sep)).filter((x) => x.trim()); if (!h[k].length) delete h[k]; }
      cb(hit ? { responseHeaders: h } : {});
    });
    wses.webRequest.onBeforeRequest({ urls: ['*://*/*'], types: ['mainFrame', 'script', 'subFrame', 'image', 'ping', 'stylesheet', 'webSocket'] }, (d, cb) => {
      if (d.resourceType === 'mainFrame') { const u = d.method === 'GET' && !CHECK_URL.test(d.url) ? noTrack.clean(d.url) : d.url; if (u !== d.url) trackN++; return cb(u !== d.url ? { redirectURL: u } : {}); } // (the codes in a link that say who you are)
      seenTypes[d.resourceType] = (seenTypes[d.resourceType] || 0) + 1;
      if (CHECK_URL.test(d.url)) return cb({}); // a real check always loads
      if (/^https:\/\/static\.doubleclick\.net\/instream\/ad_status\.js/.test(d.url)) return cb({}); // YouTube looks whether this small file loads (it shows no ad itself), and holds the video back when it doesn't
      let host = ''; try { host = new URL(d.url).hostname; } catch {}
      if (offHere(d.webContents)) return cb({});
      if (d.resourceType === 'ping' && noTrack.other(d.url, topUrl(d), frameUrl(d))) { trackN++; return cb({ cancel: true }); }
      if (isAd(host)) {
        if (d.resourceType === 'subFrame') {
          const mine = looksPlayer(d.url) && Date.now() - (lastTap.get(d.webContentsId) || 0) < 3000;
          if (!frameSaid.has(host)) { frameSaid.add(host); log('ad blocker:', mine ? 'let through (you picked it)' : 'stopped a frame', host); }
          if (mine) return cb({});
        }
        blockedN++; return cb({ cancel: true });
      }
      if (d.resourceType !== 'subFrame' || !looksPlayer(d.url)) { const r = adBlocker?.ask(d, pageUrl(d)); if (r) { blockedN++; return cb(r); } } // (a video server's own frame is never stopped)
      cb({});
    });
    // what they left before this: cookies of the companies on the lists, once a day
    setTimeout(() => { for (const f of [path.join(app.getPath('userData'), 'brave-songs'), path.join(SRC_DIR, 'bravesongs.js'), path.join(__dirname, 'bravesongs.js')]) try { fs.rmSync(f, { recursive: true, force: true }); } catch {} }, 40000); // (left over from a try on 2 January)
    const sweep = async () => { try { let n = 0; for (const c of await wses.cookies.get({})) { const h = String(c.domain).replace(/^\./, ''); if (!isAd(h)) continue; await wses.cookies.remove(`http${c.secure ? 's' : ''}://${h}${c.path || '/'}`, c.name).then(() => n++).catch(() => {}); } if (n) log('tracking:', n, 'old cookies taken out'); } catch {} }; setTimeout(sweep, 90000); setInterval(sweep, 24 * 3600e3);
    setInterval(() => { if (trackN) { log('tracking: stopped', trackN, 'in the last 10 min'); trackN = 0; } }, 600000);
    setInterval(() => { if (blockedN) { log('ad blocker: stopped', blockedN, 'ad requests in the last 10 min', JSON.stringify(seenTypes)); blockedN = 0; seenTypes = {}; } }, 600000);
    global.__adStats = () => ({ servers: blockSet.size, blocked: blockedN, types: seenTypes });
    ipcMain.handle('adblock:stats', () => global.__adStats());
    // 🛡 Brave's lists on top (adblock.js): the engine is asked about the same kinds of requests, and about the few "xhr" ones whose address looks like an ad's
    // (never the video's own pieces: each of those stopping by here made videos stutter)
    const adb = adBlocker = require('./adblock')({ net, log, seed: path.join(__dirname, 'adlists'), dir: path.join(app.getPath('userData'), 'adblock'), skip: (u) => isCheck(u) || CHECK_URL.test(u), ...(TEST_COPY && process.env.SB_LISTS ? JSON.parse(process.env.SB_LISTS) : {}) });
    const adbLook = () => { if (!restState.game && !gamesRunning && (!adb.on || Date.now() > adbNext)) { adbNext = Date.now() + 6 * 3600e3; adb.refresh().catch(() => {}); } }; let adbNext = Date.now() + 60000; setTimeout(adbLook, 1500); setInterval(adbLook, 5 * 60000); // (never while you play)
    const pre = (s) => { const f = path.join(__dirname, 'adpre.js'); if (s.registerPreloadScript) s.registerPreloadScript({ type: 'frame', id: 'sb-ads', filePath: f }); else s.setPreloads([...s.getPreloads(), f]); }; pre(wses);
    // the songs' player stays as it was until YouTube really puts an ad in it: from then on its page gets the lists' fixes too (only those: no request of its is stopped).
    // If a song then stands still around its first minute, that's YouTube holding it back, and they're taken away again for good
    const SF = path.join(app.getPath('userData'), 'songs-ads-2.json'), sf = readJson(SF) || {}, sses = session.fromPartition('persist:songs'); let sfOn = false; const songsOn = () => { if (!sfOn) { sfOn = true; pre(sses); } }; if (sf.on) songsOn();
    ipcMain.on('songs:ad', (_e, what, v) => { if (what === 'ad' && !sf.on && !sf.no) { sf.on = Date.now(); writeJson(SF, sf); songsOn(); log("songs: an ad got in, the player gets Brave's fixes from the next song"); } if (what === 'stuck' && sf.on && v > 50 && v < 66) { sf.on = 0; sf.no = Date.now(); writeJson(SF, sf); log('songs: stopped at', Math.round(v), 's, the fixes are taken away'); } });
    ipcMain.on('adblock:page', (e) => { let o = null; try { const u = e.senderFrame?.url || e.sender.getURL(), s = e.sender.session === sses; o = s && (!sf.on || !/^https:\/\/music\.youtube\.com\//.test(u)) ? null : adb.page(u); if (o && s) o = { js: o.js, css: '', only: true }; } catch {} e.returnValue = o; });
    ipcMain.handle('adblock:names', (e, _u, n) => (e.sender.session === wses ? adb.names(e.senderFrame?.url, n) : ''));
    ipcMain.handle('adblock:off', (_e, u, flip) => (flip ? adb.toggle(u) : { off: adb.isOff(u) }));
    // SoundCloud asks for its ads at one address: that question isn't sent. (Only SoundCloud's own requests are looked at, so YouTube's page in the songs' session stays as it is)
    // the companies that only serve ads and the video ads themselves: whatever kind of request it is (also the ones a page makes quietly, and the ad's own video file). Chromium
    // matches the names itself, so a film's own pieces still never pass by here
    const AD_CO = 'adnxs.com adsrvr.org rubiconproject.com pubmatic.com openx.net criteo.com criteo.net casalemedia.com indexww.com smartadserver.com adform.net 3lift.com sharethrough.com bidswitch.net teads.tv spotxchange.com spotx.tv springserve.com tremorhub.com adsafeprotected.com moatads.com amazon-adsystem.com taboola.com outbrain.com mgid.com revcontent.com adskeeper.com magsrv.com realsrv.com exoclick.com exosrv.com exdynsrv.com juicyads.com trafficjunky.net trafficstars.com tsyndicate.com clickadu.com hilltopads.net hilltopads.com popads.net popcash.net propellerads.com onclickads.net adsterra.com adcash.com a-ads.com ad-maven.com admaven.com monetag.com galaksion.com evadav.com richads.com adspyglass.com yllix.com vidoomy.com aniview.com primis.tech connatix.com sonobi.com yieldmo.com gumgum.com media.net lijit.com contextweb.com emxdgt.com adcolony.com applovin.com unityads.unity3d.com inmobi.com serving-sys.com 2mdn.net googletagservices.com googleadservices.com innovid.com flashtalking.com adroll.com undertone.com improvedigital.com onetag-sys.com adtelligent.com admixer.net bidgear.com vidcrunch.com videoo.tv'.split(' '), AD_HOST = new RegExp(`(^|\\.)(${AD_CO.join('|').replace(/\./g, '\\.')})$`, 'i');
    for (const s of [wses, sses]) s.webRequest.onBeforeSendHeaders({ urls: ['*://*.soundcloud.com/*', ...(s === wses ? [...AD_CO.map((h) => `*://*.${h}/*`), '*://*/*vast*', '*://*/*vmap*', '*://*/*preroll*', '*://*/*/ads?*', '*://*/*/ads/*', '*://*/*audio-ad*', '*://*.doubleclick.net/*', '*://*.googlesyndication.com/*'] : [])] }, (d, cb) => { if (CHECK_URL.test(d.url)) return cb({ requestHeaders: d.requestHeaders }); const u = new URL(d.url); if (s === wses && /^(xhr|media|object|other)$/.test(d.resourceType) && !offHere(d.webContents) && (AD_HOST.test(u.hostname) || adb.ask(d, pageUrl(d)))) { blockedN++; return cb({ cancel: true }); } if (/^\/audio-ads?\b/.test(u.pathname) || u.hostname === 'promoted.soundcloud.com') { log('ad blocker: SoundCloud ad stopped'); return cb({ cancel: true }); } cb({ requestHeaders: d.requestHeaders }); });
    // sites see a normal Chrome browser: some video servers refuse to play inside anything that says "Electron"
    const ua = wses.getUserAgent().replace(/\s+(Electron|silver-bullet|Silver Bullet|preview)\/[^\s]+/gi, '');
    wses.setUserAgent(ua);
    log('web tabs: browser name', ua.slice(0, 140));
    // Every site you opened was given the camera, the microphone, your location, what you copied and Windows notifications without asking (that's
    // what happens when nobody answers). Only chat sites get them; opening another program needs a press from you
    const CHAT = /(^|\.)(discord\.com|whatsapp\.com|telegram\.org|messenger\.com|slack\.com|teams\.microsoft\.com|teams\.live\.com|meet\.google\.com|zoom\.us)$/i, ASK = /^(media|geolocation|notifications|midi|midiSysex|hid|serial|usb|display-capture|idle-detection|clipboard-read)$/;
    const may = (wc, p, u) => (p === 'openExternal' ? Date.now() - (lastTap.get(wc?.id) || 0) < 4000 : !ASK.test(p) || CHAT.test(hostName(u)));
    wses.setPermissionRequestHandler((wc, p, cb, d) => { const u = d?.requestingUrl || wc?.getURL() || '', ok = may(wc, p, u); if (!ok) log('web: refused', p, hostName(u)); cb(ok); });
    wses.setPermissionCheckHandler((wc, p, origin) => may(wc, p, origin || wc?.getURL() || ''));
    sses.setPermissionRequestHandler((_wc, p, cb) => cb(p !== 'openExternal' && !ASK.test(p))); sses.setPermissionCheckHandler((_wc, p) => p !== 'openExternal' && !ASK.test(p)); // (the songs' pages: never the microphone, the clipboard or where you are)
  } catch (e) { log('web tab setup failed', e.message); }
  if (installDone) {} else installApp().finally(() => { installDone = true; });
  // Downloads from sites opened inside the app go straight to the Downloads folder (with progress),
  // where game files are picked up automatically
  const passThrough = new Set();
  const formSent = new Map(), liveItems = new Set(); // files a site only gives to a form it sent: asking for their address again gets nothing, so those stay with the normal download
  for (const ses of [session.fromPartition('persist:preview'), session.defaultSession]) ses.webRequest.onSendHeaders({ urls: ['*://*/*'], types: ['mainFrame', 'subFrame'] }, (d) => { if (d.method === 'POST') { formSent.set(d.url, Date.now()); if (formSent.size > 40) formSent.delete(formSent.keys().next().value); } else formSent.delete(d.url); });
  app.on('before-quit', () => { for (const i of liveItems) try { i.cancel(); } catch {} }); // (half a file left behind looked like a whole game)
  const onDownload = async (_e, item, wc) => {
    // Big files (games) go to the fast downloader: many connections at once instead of one
    const url = item.getURL();
    // "download.htm": the site answered with a web page (an ad, a link that ran out) instead of the file
    if (/^text\/html|xhtml/i.test(item.getMimeType()) && /^download( \(\d+\))?(\.x?html?)?$/i.test(item.getFilename() || 'download')) { item.cancel(); log('download: a page came instead of the file', url.slice(0, 160)); const busy = await tor?.siteBusy?.(url).catch(() => '') || ''; mainWin?.webContents.send('dl:progress', { name: item.getFilename(), state: 'page', busy }); return; }
    if (tor?.fastGet && /^https?:/i.test(url) && !(Date.now() - (formSent.get(url) || 0) < 120000) && item.getTotalBytes() > (tor.turbo() ? 5e6 : 30e6) && !passThrough.has(url)) {
      const name = item.getFilename() || 'download', total = item.getTotalBytes(), page = wc && !wc.isDestroyed() ? wc.getURL() : '';
      item.cancel();
      try {
        const ses = wc?.session || session.defaultSession;
        const cookies = (await ses.cookies.get({ url })).map((c) => `${c.name}=${c.value}`).join('; ');
        const header = [`User-Agent: ${ses.getUserAgent()}`, ...(cookies ? [`Cookie: ${cookies}`] : []), ...(wc?.getURL?.() ? [`Referer: ${wc.getURL()}`] : [])];
        const got = await tor.fastGet(url, { dir: app.getPath('downloads'), out: name, header, total, page: /^https?:/.test(page) ? page : '', slow: () => { passThrough.add(url); try { (wc && !wc.isDestroyed() ? wc : mainWin.webContents).downloadURL(url); } catch {} } });
        log('fast download', name, got.had ? '(already going)' : got.more ? '(carried on)' : '');
        mainWin?.webContents.send('dl:progress', { name, state: 'fast', had: got.had, more: got.more, after: got.after });
        return;
      } catch (err) {
        log('fast download failed, normal one instead', err.message);
        passThrough.add(url); (wc || mainWin.webContents).downloadURL(url); return;
      }
    }
    passThrough.delete(url);
    try {
      const dir = app.getPath('downloads');
      let file = path.join(dir, item.getFilename() || 'download');
      for (let i = 2; fs.existsSync(file); i++) file = path.join(dir, item.getFilename().replace(/(\.[^.]+)?$/, ` (${i})$1`));
      item.setSavePath(file);
      const name = path.basename(file);
      log('download start', name, item.getTotalBytes());
      mainWin?.webContents.send('dl:progress', { name, state: 'start', total: item.getTotalBytes() });
      let last = 0, back = 0; liveItems.add(item);
      item.on('updated', (_ev, state) => {
        if (state === 'interrupted') { if (item.canResume() && back++ < 8) { log('download interrupted, going on', name); setTimeout(() => { try { item.resume(); } catch {} }, 1500 * back); } else item.cancel(); return; }
        if (Date.now() - last < 700) return; last = Date.now();
        mainWin?.webContents.send('dl:progress', { name, state, got: item.getReceivedBytes(), total: item.getTotalBytes() });
      });
      item.once('done', (_ev, state) => { liveItems.delete(item); if (state !== 'completed') { try { fs.rmSync(file, { force: true }); } catch {} } log('download', state, name); mainWin?.webContents.send('dl:progress', { name, state: state === 'completed' ? 'done' : 'fail', file }); });
    } catch (err) { log('download failed', err.message); }
  };
  try { session.fromPartition('persist:preview').on('will-download', onDownload); session.defaultSession.on('will-download', onDownload); } catch (e) { log('download hook failed', e.message); }
  // Controllers: let the page talk to PlayStation pads directly (battery, light bar, rumble)
  session.defaultSession.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    const sony = details.deviceList.find((d) => d.vendorId === 0x054c);
    callback(sony ? sony.deviceId : '');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'hid' || permission === 'media' || permission === 'notifications' || true);
  session.defaultSession.setDevicePermissionHandler((d) => d.deviceType === 'hid' && d.device.vendorId === 0x054c);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
