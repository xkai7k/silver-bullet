// Torrents: drop a .torrent file (or paste a magnet link) and it downloads with aria2 (a small, open
// source downloader fetched once from its official GitHub releases). When it finishes, game files are
// handed to the console-games importer, so they land in the library ready to play.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

function setupTorrents(ctx) {
  const { ipcMain, app, net, log, download, run, EMU_ROOT, getWin, importGame, phoneNote } = ctx;
  const TOOL = path.join(EMU_ROOT, '_tools', 'aria2');
  const OUT = path.join(app.getPath('downloads'), 'Silver Bullet Torrents');
  const PORT = process.env.SB_TEST === '1' ? 6816 : 6815, SECRET = crypto.randomBytes(8).toString('hex');
  // how hard downloads pull: fast (the default) or easy on the line, so others in the house can use it too
  let turbo = true;
  const SPEED = {
    fast: { 'max-concurrent-downloads': '3', 'bt-max-peers': '500', up: '1M' }, // (sharing back without a limit chokes the line and slows the download itself)
    normal: { 'max-concurrent-downloads': '1', 'bt-max-peers': '55', up: '200K' },
  };
  const pace = () => SPEED[turbo ? 'fast' : 'normal'];
  const webOpts = () => (turbo ? { split: '16', 'max-connection-per-server': '16', 'min-split-size': '1M' } : { split: '4', 'max-connection-per-server': '4', 'min-split-size': '4M' });
  let proc = null, starting = null, poll = 0, ticking = false, idleAt = 0;
  // ---- downloads from a site (games mostly). What's known about each is kept on the disk too: after the app closes in the middle of one,
  // the next start (or pressing download on the site again) carries on with the same file instead of starting a second one beside it
  const WEB = path.join(TOOL, 'web.json'); let webs = []; try { webs = JSON.parse(fs.readFileSync(WEB, 'utf8')); if (!Array.isArray(webs)) webs = []; } catch {}
  const slows = new Map(); // gid → the normal download, for when this way doesn't work (only while the page's link is fresh)
  const keepWebs = () => { try { webs = webs.slice(-60); fs.mkdirSync(TOOL, { recursive: true }); fs.writeFileSync(WEB, JSON.stringify(webs)); } catch {} };
  const hostOf = (u) => { try { return new URL(u).hostname.split('.').slice(-2).join('.'); } catch { return ''; } };
  const single = new Set(['vimm.net']); for (const w of webs) if (w.one) single.add(w.host); // sites that give one connection at a time: asking for sixteen gets you refused, or stuck
  const webOf = (x) => { const f = x.files?.[0]?.path; return webs.find((w) => w.gid === x.gid) || (f && !x.bittorrent ? webs.find((w) => path.join(w.dir, w.out) === path.normalize(f)) : null); };
  const send = (m) => { try { getWin()?.webContents.send('tor:progress', m); } catch {} };

  async function exe() {
    const found = (function find(d, depth) {
      let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; }
      for (const e of ents) if (e.isFile() && /^aria2c\.exe$/i.test(e.name)) return path.join(d, e.name);
      if (depth > 0) for (const e of ents) if (e.isDirectory()) { const f = find(path.join(d, e.name), depth - 1); if (f) return f; }
      return null;
    })(TOOL, 2);
    if (found) return found;
    send({ status: 'setup' });
    const rel = await (await net.fetch('https://api.github.com/repos/aria2/aria2/releases/latest', { headers: { 'User-Agent': 'SilverBullet' } })).json();
    const a = (rel.assets || []).find((x) => /win-64bit.*\.zip$/i.test(x.name));
    if (!a) throw new Error('aria2 build not found');
    fs.mkdirSync(TOOL, { recursive: true });
    const zip = path.join(app.getPath('temp'), 'sb-aria2.zip');
    await download(a.browser_download_url, zip, () => {});
    const r = await run('tar', ['-xf', zip, '-C', TOOL]);
    try { fs.unlinkSync(zip); } catch {}
    if (r.code !== 0) throw new Error('unzip aria2: ' + r.err);
    log('aria2 ready', a.name);
    return exe();
  }
  // aria2's messages, in words that say what to do
  const errAr = (m) => { m = String(m || ''); 
    if (/already registered/i.test(m)) return 'هالتورنت موجود في التحميلات من قبل';
    if (/not enough disk|no space/i.test(m)) return 'المساحة ما تكفي على القرص';
    if (/could not|failed to (open|write|create)|permission|access is denied/i.test(m)) return 'ما قدرت أكتب في مجلد التحميل. جرّب قرص ثاني';
    if (/checksum|integrity|hash/i.test(m)) return 'الملفات طلعت خربانة. جرّبه مرة ثانية';
    if (/bencode|torrent file|unrecognized|parse/i.test(m)) return 'ملف التورنت خربان. نزّله مرة ثانية';
    if (/tls|ssl|certificate/i.test(m)) return 'الموقع شهادته مو سليمة';
    if (/status=(403|429|503)|too many/i.test(m)) return 'الموقع رفض الحين. افتح صفحة اللعبة واضغط تحميل، ويكمّل من نفس المكان';
    if (/404|not found/i.test(m)) return 'الملف ما عاد موجود على الموقع';
    if (/timeout|name resolution|network|connect|fetch failed|ERR_/i.test(m)) return 'ما قدرت أتصل. تأكد من النت وجرّب مرة ثانية';
    return m; };
  async function rpc(method, params = []) {
    const res = await net.fetch(`http://127.0.0.1:${PORT}/jsonrpc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 'sb', method, params: [`token:${SECRET}`, ...params] }) });
    const j = await res.json();
    if (j.error) throw new Error(j.error.message);
    return j.result;
  }
  async function ensure() {
    if (proc) return;
    if (starting) return starting;
    starting = (async () => {
      const bin = await exe();
      fs.mkdirSync(OUT, { recursive: true });
      const sess = path.join(TOOL, 'session.txt'); if (!fs.existsSync(sess)) fs.writeFileSync(sess, '');
      const trackers = ['udp://tracker.opentrackr.org:1337/announce', 'udp://open.stealth.si:80/announce', 'udp://tracker.torrent.eu.org:451/announce', 'udp://exodus.desync.com:6969/announce',
        'udp://tracker.openbittorrent.com:6969/announce', 'udp://open.demonii.com:1337/announce', 'udp://explodie.org:6969/announce', 'udp://tracker.dler.org:6969/announce',
        'udp://tracker.tiny-vps.com:6969/announce', 'udp://tracker.theoks.net:6969/announce', 'udp://tracker.qu.ax:6969/announce', 'udp://tracker.0x7c0.com:6969/announce',
        'udp://opentracker.io:6969/announce', 'udp://tracker.bittor.pw:1337/announce', 'udp://public.popcorn-tracker.org:6969/announce', 'udp://tracker.moeking.me:6969/announce',
        'udp://p4p.arenabg.com:1337/announce', 'udp://tracker.cyberia.is:6969/announce', 'https://tracker.tamersunion.org:443/announce', 'http://tracker.openbittorrent.com:80/announce'].join(',');
      proc = spawn(bin, ['--enable-rpc', `--rpc-listen-port=${PORT}`, `--rpc-secret=${SECRET}`, '--rpc-listen-all=false', `--dir=${OUT}`,
        '--seed-time=0', '--continue=true', '--auto-save-interval=15', '--retry-wait=5', '--max-tries=6', '--connect-timeout=20', '--timeout=40', `--max-concurrent-downloads=${pace()['max-concurrent-downloads']}`, `--bt-max-peers=${pace()['bt-max-peers']}`, `--max-overall-upload-limit=${pace().up}`, '--dht-entry-point=router.bittorrent.com:6881', '--follow-torrent=mem', '--file-allocation=none',
        '--summary-interval=0', '--console-log-level=warn',
        '--enable-dht=true', '--enable-dht6=true', '--disk-cache=64M', '--bt-request-peer-speed-limit=50M', '--bt-tracker-connect-timeout=10', '--bt-tracker-interval=120', '--bt-max-open-files=200', '--bt-enable-lpd=true', '--enable-peer-exchange=true', '--listen-port=6881-6889', '--dht-listen-port=6881-6889',
        `--dht-file-path=${path.join(TOOL, 'dht.dat')}`, '--bt-save-metadata=true', '--stop-with-process=' + process.pid, `--bt-tracker=${trackers}`,
        `--input-file=${sess}`, `--save-session=${sess}`, '--save-session-interval=20', '--force-save=false', '--max-connection-per-server=8', '--split=8'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
      proc.stderr.on('data', (d) => log('aria2:', String(d).slice(0, 200)));
      const me = proc; proc.on('error', (e) => { log('aria2 could not start', e.message); if (proc === me) proc = null; });
      proc.on('exit', (c) => { log('aria2 exited', c); if (proc === me) { proc = null; clearInterval(poll); poll = 0; } });
      let up = false; for (let i = 0; i < 30 && !up && proc; i++) { try { await rpc('aria2.getVersion'); up = true; } catch { await new Promise((r) => setTimeout(r, 300)); } }
      if (!up) { try { me.kill(); } catch {} proc = null; throw new Error('برنامج التورنت ما اشتغل. سكّر Silver Bullet وافتحه مرة ثانية'); }
      idleAt = 0; slowed = false; if (playing) gameMode(true); // started in the middle of a game: your slow speed holds here too
      if (!poll) poll = setInterval(tick, 1500);
    })().finally(() => { starting = null; });
    return starting;
  }
  const finished = new Set();
  const folderOf = (x) => { const d = x.dir || OUT, f = x.files?.[0]?.path || ''; const top = f ? path.relative(d, f).split(/[\\/]/) : []; const own = top.length > 1 && top[0] !== '..' ? path.join(d, top[0]) : d; return fs.existsSync(own) ? own : d; }; // its own folder, on whichever drive it went to
  async function tick() {
    if (ticking) return; ticking = true;
    try {
      const keys = ['gid', 'status', 'totalLength', 'completedLength', 'downloadSpeed', 'numSeeders', 'connections', 'files', 'bittorrent', 'errorMessage', 'errorCode', 'followedBy', 'dir', 'verifiedLength', 'verifyIntegrityPending'];
      const list = [...await rpc('aria2.tellActive', [keys]), ...await rpc('aria2.tellWaiting', [0, 20, keys]), ...await rpc('aria2.tellStopped', [0, 20, keys])];
      const items = list.filter((x) => !(x.followedBy && x.followedBy.length)).map((x) => ({
        gid: x.gid, status: x.status, name: x.bittorrent?.info?.name || path.basename(x.files?.[0]?.path || '') || decodeURIComponent(String(x.files?.[0]?.uris?.[0]?.uri || '').split('/').pop().split('?')[0]) || 'تحميل', checking: !!(x.verifiedLength || x.verifyIntegrityPending === 'true'),
        total: Number(x.totalLength), done: Number(x.completedLength), speed: Number(x.downloadSpeed), peers: Number(x.numSeeders || x.connections || 0), error: x.errorMessage ? errAr(x.errorMessage) : '', ...(x.bittorrent ? {} : { web: 1, page: webOf(x)?.page || '' }),
      }));
      send({ status: 'list', items: [...soloItems(), ...items] });
      // not enough room on the drive for what's left: pause it before the disk fills up
      tick.full ||= {};
      for (const x of list) {
        if (x.status !== 'active' || !(Number(x.totalLength) > 0) || tick.full[x.gid]) continue;
        let free = Infinity; try { const f = fs.statfsSync(x.dir || OUT); free = f.bavail * f.bsize; } catch {}
        const left = Number(x.totalLength) - Number(x.completedLength);
        if (left > free - 512 * 1048576) {
          tick.full[x.gid] = 1;
          const name = x.bittorrent?.info?.name || 'التحميل', gb = (n) => (n / 1073741824).toFixed(1) + ' GB';
          rpc('aria2.pause', [x.gid]).catch(() => {});
          const msg = `${name} يحتاج ${gb(left)} والفاضي ${gb(Math.max(0, free))} بس. وقّفته؛ فضّ مساحة وكمّله من صفحة التورنت.`;
          log('torrent paused: disk full', name, gb(left), 'needed', gb(free), 'free');
          send({ status: 'note', text: '💾 ' + msg });
          try { const { Notification } = require('electron'); new Notification({ title: '💾 المساحة ما تكفي', body: msg }).show(); } catch {}
          try { phoneNote?.('💾 المساحة ما تكفي', msg); } catch {}
        }
      }
      // nobody sharing it: say so instead of sitting at 0% forever
      tick.zero ||= {};
      for (const i of items) {
        if (i.web || i.status !== 'active' || i.done > 0 || i.peers > 0 || i.checking || !net.isOnline()) { delete tick.zero[i.gid]; continue; }
        tick.zero[i.gid] ||= Date.now();
        if (Date.now() - tick.zero[i.gid] > 5 * 60e3) { delete tick.zero[i.gid]; log('torrent has no peers, paused', i.name); rpc('aria2.pause', [i.gid]).catch(() => {}); send({ status: 'dead', name: i.name }); } // paused, not thrown away: sources come and go
      }
      const sig = items.map((i) => `${i.name}:${i.status}:${Math.round(i.done / 1048576)}MB/${Math.round(i.total / 1048576)}MB:${i.peers}p:${Math.round(i.speed / 1024)}KB/s${i.error ? ':' + i.error : ''}`).join(' | ');
      if (Date.now() - (tick.lastLog || 0) > 30000 || items.some((i) => i.status === 'error') && sig !== tick.sig) { tick.lastLog = Date.now(); tick.sig = sig; if (sig) log('torrents:', sig.slice(0, 600)); }
      for (const x of list) {
        // added again after it already finished: aria2 refuses; it's done, so tidy it away and use the files
        if (x.status === 'error' && /control file/i.test(x.errorMessage || '') && !finished.has(x.gid)) {
          finished.add(x.gid); rpc('aria2.removeDownloadResult', [x.gid]).catch(() => {});
          const files = (x.files || []).map((f) => f.path).filter((f) => f && fs.existsSync(f));
          log('torrent was already downloaded', files.length, 'files');
          for (const f of files) importGame(f, true);
          continue;
        }
        if (x.status !== 'complete' || finished.has(x.gid) || (x.followedBy && x.followedBy.length)) continue;
        finished.add(x.gid);
        const files = (x.files || []).map((f) => f.path).filter((f) => f && fs.existsSync(f));
        log('torrent done', x.bittorrent?.info?.name || '', files.length, 'files');
        for (const f of files) importGame(f, true);
        try { const { Notification, shell } = require('electron'); const n = new Notification({ title: '✅ خلص التحميل', body: `${x.bittorrent?.info?.name || path.basename(files[0] || 'التحميل')}: اضغط وافتح مجلده` }); n.on('click', () => shell.openPath(folderOf(x))); n.show(); } catch {}
        { const w = webOf(x); if (w) { webs = webs.filter((y) => y !== w); slows.delete(x.gid); keepWebs(); } }
        send({ status: 'done', name: x.bittorrent?.info?.name || path.basename(files[0] || '') });
        try { phoneNote?.('✅ خلص التحميل', x.bittorrent?.info?.name || 'التورنت'); } catch {}
      }
      await webCare(list);
      // nothing left to do for 3 minutes: the downloader closes, and opens again by itself when it's needed
      if (list.some((x) => ['active', 'waiting', 'paused'].includes(x.status))) idleAt = 0;
      else if (!idleAt) idleAt = Date.now();
      else if (Date.now() - idleAt > 3 * 60e3 && !starting) { idleAt = 0; log('aria2: nothing to do, closing it'); if (!solos.size) send({ status: 'off' }); const p = proc; clearInterval(poll); poll = 0; await rpc('aria2.shutdown').catch(() => {}); await new Promise((r) => { const k = setTimeout(() => { try { p?.kill(); } catch {} r(); }, 6000); if (!p || p.exitCode !== null) { clearTimeout(k); return r(); } p.once('exit', () => { clearTimeout(k); r(); }); }); }
    } catch (e) { if (!tick.warned) { tick.warned = true; log('torrent poll', e.message); } } finally { ticking = false; }
  }
  ipcMain.handle('tor:add', (_e, what, dir) => addTorrent(what, dir));
  // a torrent's own fingerprint (its infohash), to know when the same one is added twice
  function infoHash(buf) {
    const at = buf.indexOf('4:info'); if (at < 0) return ''; let i = at + 6;
    const skip = (d) => { if (d > 50) throw 0; const c = buf[i]; if (c === 0x69) { i = buf.indexOf(0x65, i) + 1; return; } if (c === 0x6c || c === 0x64) { i++; while (buf[i] !== 0x65) { if (i >= buf.length) throw 0; skip(d + 1); } i++; return; } const k = buf.indexOf(0x3a, i), n = Number(buf.toString('latin1', i, k)); if (k < 0 || !(n >= 0)) throw 0; i = k + 1 + n; };
    try { skip(0); return crypto.createHash('sha1').update(buf.subarray(at + 6, i)).digest('hex'); } catch { return ''; }
  }
  async function known(h) { // already in the list: carry on with it (and wake it if it was paused)
    if (!h) return null;
    try { const k = ['gid', 'infoHash', 'status']; const x = [...await rpc('aria2.tellActive', [k]), ...await rpc('aria2.tellWaiting', [0, 100, k])].find((y) => (y.infoHash || added.get(y.gid)) === h); if (!x) return null; if (x.status === 'paused') await rpc('aria2.unpause', [x.gid]); return { ok: true, gid: x.gid, had: true }; } catch { return null; }
  }
  const added = new Map(); // gid → infohash (a waiting download doesn't tell its own yet)
  async function addTorrent(what, dir) {
    try {
      what = String(what || '').trim();
      if (/^[a-f0-9]{40}$/i.test(what)) what = 'magnet:?xt=urn:btih:' + what;
      if (/^https?:\/\//i.test(what)) { // a link to a .torrent file
        const res = await net.fetch(what, { signal: AbortSignal.timeout(20000) }); if (!res.ok) return { error: res.status === 404 ? 'الملف ما عاد موجود على الموقع' : `الموقع رفض (${res.status}). نزّل الملف من المتصفح وأفلته هنا` };
        const buf = Buffer.from(await res.arrayBuffer()); if (buf[0] !== 0x64 || !buf.includes('4:info')) return { error: 'الرابط ما يعطي ملف تورنت. نزّله من المتصفح وأفلته هنا' };
        fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, (torrentName(buf) || 'torrent').replace(/[<>:"/\\|?*]/g, '_').slice(0, 120) + '.torrent'); fs.writeFileSync(f, buf); what = f;
      }
      await ensure();
      let gid; const hash = /^magnet:/i.test(what) ? (/btih:([a-f0-9]{40})/i.exec(what)?.[1] || '').toLowerCase() : (() => { try { return infoHash(fs.readFileSync(what)); } catch { return ''; } })();
      const had = await known(hash); if (had) return had;
      // a drive you picked for this game: its own "Silver Bullet Games" folder there
      const opt = { 'check-integrity': 'true' };
      if (dir && /^[a-z]:\\?$/i.test(dir)) { const d = path.join(dir.slice(0, 2) + '\\', 'Silver Bullet Games'); try { fs.mkdirSync(d, { recursive: true }); opt.dir = d; } catch (e) { log('install drive', e.message); } }
      if (/^magnet:/i.test(what)) gid = await rpc('aria2.addUri', [[what], opt]);
      else if (fs.existsSync(what)) {
        try { fs.mkdirSync(OUT, { recursive: true }); const keep = path.join(OUT, path.basename(what)); if (keep !== what) fs.copyFileSync(what, keep); } catch {} // a copy, for repairs later
        gid = await rpc('aria2.addTorrent', [fs.readFileSync(what).toString('base64'), [], opt]); // already downloaded? it's checked, not refused
      } else return { error: 'الرابط أو الملف مو صحيح' };
      if (hash) added.set(gid, hash);
      log('torrent added', gid);
      return { ok: true, gid };
    } catch (e) {
      log('torrent add failed', e.message);
      const h = /InfoHash ([a-f0-9]{40}) is already/i.exec(e.message)?.[1]; if (h) { const x = await known(h); if (x) return x; }
      if (h) { try { const k = ['gid', 'infoHash', 'status']; const x = [...await rpc('aria2.tellWaiting', [0, 50, k]), ...await rpc('aria2.tellActive', [k])].find((y) => y.infoHash === h); if (x?.status === 'paused') await rpc('aria2.unpause', [x.gid]); if (x) return { ok: true, gid: x.gid, had: true }; } catch {} }
      return { error: errAr(e.message) };
    }
  }
  ipcMain.handle('tor:act', async (_e, gid, act) => {
    if (act === 'resume' && tick.full) delete tick.full[gid]; // checked again: still no room → paused again
    if (/^solo-/.test(gid)) return soloAct(gid, act);
    if (act === 'remove') { try { await ensure(); const x = await rpc('aria2.tellStatus', [gid, KEYS]), w = webOf(x), f = x.files?.[0]?.path; if (w && x.status !== 'complete') { await drop(gid); webs = webs.filter((y) => y !== w); keepWebs(); if (f) for (const z of [f, f + '.aria2']) fs.rmSync(z, { force: true }); return true; } } catch {} } // (cancelled: the half file goes too)
    try { await ensure(); await rpc(act === 'pause' ? 'aria2.pause' : act === 'resume' ? 'aria2.unpause' : 'aria2.remove', [gid]); if (act === 'remove') await rpc('aria2.removeDownloadResult', [gid]).catch(() => {}); return true; }
    catch { try { await rpc('aria2.removeDownloadResult', [gid]); } catch {} return false; }
  });
  ipcMain.handle('tor:folder', async (_e, gid) => {
    let d = OUT; const so = [...solos.values()].find((j) => j.gid === gid); if (so) return require('electron').shell.openPath(so.w.dir); if (gid && proc) { try { d = folderOf(await rpc('aria2.tellStatus', [String(gid), ['dir', 'files']])); } catch {} }
    if (d === OUT) fs.mkdirSync(OUT, { recursive: true }); return require('electron').shell.openPath(d);
  });
  // Normal web downloads, split into 16 connections (a lot faster on most game hosts)
  const KEYS = ['gid', 'status', 'totalLength', 'completedLength', 'downloadSpeed', 'files', 'bittorrent', 'dir'];
  const allNow = async (keys = KEYS) => [...await rpc('aria2.tellActive', [keys]), ...await rpc('aria2.tellWaiting', [0, 100, keys]), ...await rpc('aria2.tellStopped', [0, 100, keys])];
  const drop = async (gid) => { // out of the list; what it got so far stays on the disk
    await rpc('aria2.forceRemove', [gid]).catch(() => {}); for (let i = 0; i < 20; i++) { const s = await rpc('aria2.tellStatus', [gid, ['status']]).catch(() => null); if (!s || !/active|waiting|paused/.test(s.status)) break; await new Promise((r) => setTimeout(r, 150)); }
    await rpc('aria2.removeDownloadResult', [gid]).catch(() => {}); slows.delete(gid);
  };
  const clean = (n) => String(n || 'download').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  let line = Promise.resolve(); const fastGet = (url, o) => { const p = line.then(() => fastGet1(url, o)); line = p.catch(() => {}); return p; }; // (one at a time: a double click is one download)
  async function fastGet1(url, opts) {
    if (single.has(hostOf(url))) return soloGet(url, opts);
    await ensure(); const out = clean(opts.out), host = hostOf(url), file = path.join(opts.dir, out), list = await allNow();
    const part = fs.existsSync(file + '.aria2'), old = list.filter((x) => !x.bittorrent && x.status !== 'complete' && path.normalize(x.files?.[0]?.path || '') === file);
    const run_ = old.find((x) => x.status === 'active' && Number(x.downloadSpeed) > 0 && Number(x.completedLength) > 0); if (run_) return { gid: run_.gid, had: true }; // it's really coming down already
    for (const x of old) await drop(x.gid); // stuck, paused or failed: the same file goes on, with the new link
    webs = webs.filter((w) => path.join(w.dir, w.out) !== file);
    const same = !part || !opts.total || (() => { try { const h = fs.readFileSync(file + '.aria2'); const n = Number(h.readBigUInt64BE(10 + h.readUInt32BE(6) + 4)); return !n || n === opts.total; } catch { return false; } })(); // (another file by the same name: it gets a name of its own)
    const gid = await rpc('aria2.addUri', [[url], { dir: opts.dir, out, header: opts.header, ...webOpts(), 'auto-file-renaming': 'true', ...(part && !same ? { continue: 'false', out: out.replace(/(\.[^.]+)?$/, ` (${Date.now() % 1000})$1`) } : {}) }]);
    webs.push({ gid, url, host, dir: opts.dir, out, page: opts.page || '', header: opts.header, total: opts.total || 0, at: Date.now() }); keepWebs(); if (opts.slow) slows.set(gid, opts.slow); await rpc('aria2.saveSession').catch(() => {});
    if (part && same) log('download carries on from where it was', out); return { gid, more: part && same };
  }
  // looked at with every tick: one that stands still or was refused is handed to the one-connection way below
  const still = new Map();
  async function webCare(list) {
    for (const w of webs) if (!w.solo && !list.some((x) => x.gid === w.gid)) { const x = list.find((y) => !y.bittorrent && path.normalize(y.files?.[0]?.path || '') === path.join(w.dir, w.out)); if (x) w.gid = x.gid; } // (numbers change when the app opens again)
    for (const x of list) {
      if (x.bittorrent || x.followedBy?.length) continue; const w = webOf(x); if (!w || w.solo) continue; const s = still.get(x.gid) || { done: -1, at: Date.now() }; still.set(x.gid, s);
      if (x.status === 'active') { if (Number(x.completedLength) !== s.done || !net.isOnline()) { s.done = Number(x.completedLength); s.at = Date.now(); continue; } if (Date.now() - s.at < STALL) continue; }
      else if (x.status !== 'error') { s.at = Date.now(); continue; }
      if (/disk|space|permission|denied/i.test(x.errorMessage || '')) continue; if (!net.isOnline()) continue;
      log(`download ${x.status === 'error' ? 'refused' : 'stands still'}, over one connection instead`, w.out, String(x.errorMessage || '').slice(0, 120));
      const slow = slows.get(x.gid); await drop(x.gid); still.delete(x.gid); webs = webs.filter((y) => y !== w); for (const f of ['', '.aria2']) try { fs.rmSync(path.join(w.dir, w.out) + f, { force: true }); } catch {}
      single.add(w.host); await soloGet(w.url, { dir: w.dir, out: w.out, header: w.header, page: w.page, total: w.total, slow }).catch((e) => log('download again failed', e.message));
    }
  }
  // ---- one connection, for sites that give no more than that (Vimm's among them). One request at a time and never two, and it carries on
  // from the last byte: after a cut, after the app was closed, and when you press download on the site again (with the fresh link)
  const STALL = +process.env.SB_STALL || 45e3, solos = new Map(); let soloT = 0; // name on the disk → what it's doing
  const partOf = (w) => path.join(w.dir, w.out) + '.sbpart', sizeOf = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
  const soloItems = () => [...solos.values()].map((j) => ({ gid: j.gid, status: j.status, name: j.w.out, total: j.w.total || 0, done: j.done, speed: j.status === 'active' ? j.speed : 0, peers: 1, error: j.error || '', web: 1, page: j.w.page || '' }));
  const soloTell = () => { if (!poll) send({ status: 'list', items: soloItems() }); };
  function soloTick() { if (soloT) return; let quiet = 0; soloT = setInterval(() => { const l = [...solos.values()]; for (const j of l) { const now = Date.now(); j.speed = Math.round((j.done - (j.d0 ?? j.done)) / Math.max(.5, (now - (j.t0 || now - 1500)) / 1000)); j.d0 = j.done; j.t0 = now; } soloTell(); quiet = l.some((j) => /active|waiting/.test(j.status)) ? 0 : quiet + 1; if (quiet > 10) { clearInterval(soloT); soloT = 0; } }, 1500); }
  function soloGet(url, o) {
    const dir = o.dir, out = clean(o.out), key = path.join(dir, out), host = hostOf(url), was = solos.get(key);
    if (was?.status === 'active' && was.speed > 0) return Promise.resolve({ gid: was.gid, had: true });
    was?.stop(); const old = webs.find((w) => w.solo && path.join(w.dir, w.out) === key); webs = webs.filter((w) => path.join(w.dir, w.out) !== key);
    const w = { solo: 1, one: 1, url, host, dir, out, page: o.page || old?.page || '', header: o.header || [], total: o.total || old?.total || 0, tag: old?.tag || '', at: Date.now() }; if (old && o.total && old.total && old.total !== o.total) { try { fs.rmSync(partOf(w), { force: true }); } catch {} w.tag = ''; }
    webs.push(w); keepWebs(); const j = { gid: 'solo-' + crypto.randomBytes(4).toString('hex'), w, status: 'waiting', done: sizeOf(partOf(w)), speed: 0, tries: 0, req: null, slow: o.slow }; solos.set(key, j); const more = j.done > 0;
    j.stop = () => { j.dead = true; clearTimeout(j.t); try { j.req?.destroy(); } catch {} }; soloTick(); soloNext(o.slow ? 1500 : 0); // (the browser's own connection has to be let go first)
    const ahead = [...solos.values()].find((x) => x !== j && x.w.host === host && x.status === 'active'); if (more) log('download carries on from', Math.round(j.done / 1048576) + ' MB', out); return Promise.resolve({ gid: j.gid, more, after: ahead?.w.out || '' });
  }
  const soloNext = (ms = 0) => setTimeout(() => { for (const j of solos.values()) if (j.status === 'waiting' && !j.t && ![...solos.values()].some((x) => x !== j && x.w.host === j.w.host && x.status === 'active')) soloRun(j); }, ms); // (one from each site, the rest wait their turn)
  async function soloRun(j) {
    const w = j.w, f = partOf(w); j.status = 'active'; j.error = ''; j.done = sizeOf(f); let url = w.url, fd = null, why = '', fin = false;
    try {
      let free = Infinity; try { const s = fs.statfsSync(w.dir); free = s.bavail * s.bsize; } catch {} if (w.total && w.total - j.done > free - 512 * 1048576) { j.status = 'paused'; j.error = ''; send({ status: 'note', text: `💾 ${w.out}: المساحة ما تكفي على القرص. فضّ مساحة وكمّله من ▶` }); return; }
      const head = { Accept: '*/*' }; for (const h of w.header || []) { const i = h.indexOf(':'); if (i > 0) head[h.slice(0, i)] = h.slice(i + 1).trim(); } if (j.done) { head.Range = `bytes=${j.done}-`; if (w.tag) head['If-Range'] = w.tag; }
      let res; for (let hop = 0; ; hop++) { res = await new Promise((ok, no) => { const rq = j.req = require(/^https:/.test(url) ? 'https' : 'http').get(url, { headers: head, timeout: 30000 }, ok); rq.on('error', no); rq.on('timeout', () => rq.destroy(new Error('timeout'))); }); if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hop < 6) { res.resume(); url = new URL(res.headers.location, url).href; continue; } break; }
      if (j.dead) { res.destroy(); return; }
      if (res.statusCode === 416 && w.total && j.done === w.total) { res.destroy(); fin = true; }
      else {
        if (res.statusCode !== 200 && res.statusCode !== 206) { res.destroy(); throw new Error('status=' + res.statusCode); } if (/^text\/html/i.test(res.headers['content-type'] || '')) { res.destroy(); throw new Error('page'); }
        const cr = /bytes (\d+)-\d+\/(\d+)/.exec(res.headers['content-range'] || ''), size = cr ? Number(cr[2]) : Number(res.headers['content-length']) || 0;
        if (res.statusCode === 206 && cr && Number(cr[1]) !== j.done) { res.destroy(); throw new Error('range'); } if (res.statusCode === 200) j.done = 0; else if (w.total && size && size !== w.total) { res.destroy(); fs.rmSync(f, { force: true }); throw new Error('another file'); }
        w.total = size || w.total; const tag = res.headers.etag && !/^W\//.test(res.headers.etag) ? res.headers.etag : res.headers['last-modified'] || ''; if (tag !== w.tag) { w.tag = tag; } keepWebs(); j.d0 = j.done;
        fd = fs.createWriteStream(f, { flags: j.done ? 'a' : 'w' });
        await new Promise((ok, no) => { let last = Date.now(), t = setInterval(() => { if (Date.now() - last > STALL) { log('download stands still', w.out); res.destroy(new Error('still')); } }, 1000); const end = (e) => { clearInterval(t); e ? no(e) : ok(); }; res.on('data', (b) => { last = Date.now(); j.done += b.length; if (j.done > j.from0 + 5e6) j.tries = 0; if (!fd.write(b)) { res.pause(); fd.once('drain', () => res.resume()); } }); j.from0 = j.done; fd.on('error', end); res.on('error', end); res.on('aborted', () => end(new Error('cut'))); res.on('end', () => end()); });
        await new Promise((ok) => fd.end(ok)); fd = null; fin = !w.total || sizeOf(f) === w.total; if (!fin) throw new Error('short');
      }
    } catch (e) { why = String(e.message || e); } finally { if (fd) await new Promise((ok) => fd.end(ok)); j.req = null; }
    if (j.dead || solos.get(path.join(w.dir, w.out)) !== j) return; j.done = sizeOf(f);
    if (fin) {
      let to = path.join(w.dir, w.out); for (let i = 2; fs.existsSync(to); i++) to = path.join(w.dir, w.out.replace(/(\.[^.]+)?$/, ` (${i})$1`)); fs.renameSync(f, to); j.status = 'complete'; webs = webs.filter((x) => x !== w); keepWebs(); log('download done', w.out); importGame(to, true); send({ status: 'done', name: w.out });
      try { const { Notification, shell } = require('electron'); const n = new Notification({ title: '✅ خلص التحميل', body: w.out }); n.on('click', () => shell.openPath(w.dir)); n.show(); } catch {} try { phoneNote?.('✅ خلص التحميل', w.out); } catch {} setTimeout(() => { if (solos.get(path.join(w.dir, w.out)) === j) solos.delete(path.join(w.dir, w.out)); }, 60e3); soloTell(); return soloNext(800);
    }
    if (j.status === 'paused') return soloNext(500);
    if (/ENOSPC|EACCES|EPERM/.test(why)) { j.status = 'paused'; send({ status: 'note', text: `${w.out}: ${errAr(why)}` }); return soloNext(500); }
    j.tries++; log('download stopped', w.out, why, `at ${Math.round(j.done / 1048576)} MB (${j.tries})`);
    const dead = /page|status=40[0134]|status=410|another/.test(why); // the link itself has run out (these sites make a new one for every press)
    if (!dead && j.tries < 8) { j.status = 'waiting'; j.t = setTimeout(() => { j.t = 0; soloNext(); }, net.isOnline() ? Math.min(60e3, 3000 * 2 ** (j.tries - 1)) : 20e3); return soloNext(500); }
    if (!j.done && j.slow) { solos.delete(path.join(w.dir, w.out)); webs = webs.filter((x) => x !== w); keepWebs(); const s = j.slow; j.slow = null; try { s(); } catch {} return soloNext(500); }
    j.status = 'paused'; j.error = ''; w.url = w.url; send({ status: 'relink', name: w.out, page: w.page, some: j.done > 0 }); soloTell(); soloNext(500);
  }
  function soloAct(gid, act) { const e = [...solos.entries()].find(([, j]) => j.gid === gid); if (!e) return false; const [key, j] = e;
    if (act === 'remove') { j.stop(); solos.delete(key); webs = webs.filter((x) => x !== j.w); keepWebs(); if (j.status !== 'complete') setTimeout(() => { try { fs.rmSync(partOf(j.w), { force: true }); } catch {} }, 400); }
    else if (act === 'pause') { clearTimeout(j.t); j.t = 0; j.status = 'paused'; try { j.req?.destroy(); } catch {} } else if (act === 'resume') { j.tries = 0; j.t = 0; j.status = 'waiting'; soloTick(); }
    soloTell(); soloNext(300); return true; }
  // the ones left from last time go on by themselves (a link that has run out asks for a new press, and nothing that came down is lost)
  setTimeout(() => { for (const w of webs.filter((x) => x.solo)) { const key = path.join(w.dir, w.out); if (!solos.has(key) && sizeOf(partOf(w))) soloGet(w.url, w); } }, 8000);
  // the site answered with a page instead of the file: is one from it still going?
  const siteBusy = async (url) => { const h = hostOf(url); return [...solos.values()].find((j) => j.w.host === h && j.status === 'active')?.w.out || ''; };
  // A downloaded game that turns out damaged: check it against its torrent and fetch only the broken pieces
  function torrentName(buf) { const s = buf.toString('latin1'); const m = /4:name(\d+):/.exec(s); return m ? Buffer.from(s.substr(m.index + m[0].length, Number(m[1])), 'latin1').toString('utf8') : ''; }
  async function repair(file) {
    const folder = path.dirname(file), want = path.basename(folder);
    const torrents = []; for (const d of [OUT, app.getPath('downloads'), app.getPath('desktop'), path.join(require('os').homedir(), 'OneDrive', 'Desktop'), app.getPath('documents')]) { try { for (const f of fs.readdirSync(d)) if (/\.torrent$/i.test(f)) torrents.push(path.join(d, f)); } catch {} }
    const t = torrents.find((f) => { try { return torrentName(fs.readFileSync(f)) === want; } catch { return false; } });
    if (!t) { log('repair: no .torrent for', want); return false; }
    await ensure();
    // remove leftovers of the same torrent, then re-check the files where they are now
    const keys = ['gid', 'bittorrent']; for (const x of [...await rpc('aria2.tellStopped', [0, 50, keys]), ...await rpc('aria2.tellActive', [keys])]) { if (x.bittorrent?.info?.name === want) { await rpc('aria2.remove', [x.gid]).catch(() => {}); await rpc('aria2.removeDownloadResult', [x.gid]).catch(() => {}); } }
    const gid = await rpc('aria2.addTorrent', [fs.readFileSync(t).toString('base64'), [], { dir: path.dirname(folder), 'check-integrity': 'true', 'allow-overwrite': 'false', 'bt-seed-unverified': 'false' }]);
    log('repair: re-checking', want, gid);
    send({ status: 'note', text: `${want}: بعض الملفات ناقصة أو خربانة، أعيد فحصها وأحمّل الناقص بس، وبعدها تتجهز لحالها` });
    return true;
  }
  app.on('will-quit', () => { try { rpc('aria2.saveSession').catch(() => {}); setTimeout(() => { try { proc?.kill(); } catch {} }, 300); } catch {} });
  // downloads from last time carry on by themselves
  if (fs.existsSync(path.join(TOOL, 'session.txt')) && fs.statSync(path.join(TOOL, 'session.txt')).size > 0) setTimeout(() => ensure().catch(() => {}), 8000);
  // while you play: downloads keep going but slowly (1 MB/s down, 50 KB/s up), so the game's connection and ping stay clean;
  // full speed again when the game closes. Nothing is started if no download is running.
  let gameSpeed = 'normal', slowed = false; // you choose: keep full speed while you play, or slow down for a clean ping
  let playing = false; // a game is on right now (a change of mind while playing counts at once)
  ipcMain.handle('tor:gamespeed', (_e, m) => { gameSpeed = m === 'slow' ? 'slow' : 'normal'; if (slowed && gameSpeed === 'normal') gameMode(false); else if (playing && gameSpeed === 'slow') gameMode(true); return gameSpeed; });
  // the ⚡ button: counts at once, for what's downloading now too (it carries on from where it is)
  ipcMain.handle('tor:turbo', async (_e, on) => {
    if (turbo === !!on) return turbo; turbo = !!on;
    if (proc) {
      const { up, ...o } = pace();
      try { await rpc('aria2.changeGlobalOption', [slowed ? o : { ...o, 'max-overall-upload-limit': up }]); } catch (e) { log('download speed change failed', e.message); }
      try { const k = ['gid', 'bittorrent', 'files']; for (const x of [...await rpc('aria2.tellActive', [k]), ...await rpc('aria2.tellWaiting', [0, 50, k])]) await rpc('aria2.changeOption', [x.gid, x.bittorrent ? { 'bt-max-peers': o['bt-max-peers'] } : webOpts()]).catch((e) => log('download speed change failed', e.message)); } catch {}
    }
    log('downloads:', turbo ? 'fast' : 'normal'); return turbo;
  });
  ipcMain.handle('tor:active', async () => { const so = [...solos.values()].filter((j) => /active|waiting/.test(j.status)).length; if (so) return so; if (!proc) return 0; try { const r = await rpc('aria2.tellActive', [['gid']]); return Array.isArray(r) ? r.length : 0; } catch { return 0; } });
  async function gameMode(on) {
    playing = !!on; if (!proc) return;
    if (on && gameSpeed !== 'slow') return;
    if (!on && !slowed) return;
    slowed = !!on;
    try { await rpc('aria2.changeGlobalOption', [on ? { 'max-overall-download-limit': '1M', 'max-overall-upload-limit': '50K' } : { 'max-overall-download-limit': '0', 'max-overall-upload-limit': pace().up }]); log(on ? 'torrents slowed for the game' : 'torrents back to full speed'); }
    catch (e) { log('torrent speed change failed', e.message); }
  }
  return { dir: OUT, turbo: () => turbo, fastGet, siteBusy, repair, add: addTorrent, gameMode };
}
module.exports = { setupTorrents };
