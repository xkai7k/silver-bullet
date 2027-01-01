// Moving a game to another disk. Everything is copied and read back first; only when every file matches does the old copy go.
// The old place then becomes a link to the new one (a Windows "junction"), so the store, the shortcuts and the game itself still find it.
// Steam keeps its own list of disks, so its games move into the Steam library that is on that disk instead.
// Cut off half way (power, the disk pulled out): the game is still where it was, and the next start tidies up what was half copied.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), fsp = fs.promises;
module.exports = ({ ipcMain, app, log, send, keep, romFootprint, epicGameDir, steam, busy, rootOf = (p) => path.parse(p).root }) => {
  const NOTE = path.join(app.getPath('userData'), 'move.json'), WIN = process.platform === 'win32', GB = 1073741824;
  const low = (p) => String(p || '').toLowerCase();
  const stop = (m) => { throw Object.assign(new Error(m), { plain: true }); };
  const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };
  const rm = (p) => fsp.rm(p, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
  const note = (n) => { try { if (n) fs.writeFileSync(NOTE, JSON.stringify(n)); else fs.rmSync(NOTE, { force: true }); } catch {} };
  // the folder that is the whole game: up from the program to the one that sits in a folder made for games
  const SHELF = /^(games|my games|pc games?|program files( \(x86\))?|epic games|ea games|origin games|ea|ubisoft|gog games|gog galaxy|rockstar games|riot games|battle\.net|downloads|desktop|documents|common|emulators|silver bullet games|ألعاب|العاب)$/i;
  function gameTop(exe) { let d = path.dirname(exe); for (let i = 0; i < 5; i++) { const up = path.dirname(d); if (up === d) return null; if (SHELF.test(path.basename(up)) || path.dirname(up) === up) return d; d = up; } return path.dirname(exe); }
  function filesOf(rom) { // a disc and its tracks, or a list of discs
    const out = new Set(), dir = path.dirname(rom);
    (function add(f) { if (out.has(f) || !fs.existsSync(f) || path.relative(dir, f).startsWith('..')) return; out.add(f); if (!/\.(cue|gdi|m3u)$/i.test(f)) return; let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch {}
      for (const r of /\.m3u$/i.test(f) ? t.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : [...t.matchAll(/FILE\s+"([^"]+)"/gi), ...t.matchAll(/^\s*\d+\s+\d+\s+\d+\s+\d+\s+"?([^"\r\n]+?\.(?:bin|raw))"?\s+\d+/gim)].map((x) => x[1])) add(path.resolve(dir, r)); })(rom);
    return [...out];
  }
  async function plan(it) {
    const target = String(it.target || '').replace(/^"|"$/g, ''), sid = /^steam:\/\/rungameid\/(\d+)/.exec(target)?.[1];
    if (sid) { const s = await steam.find(sid); return s ? { kind: 'steam', sid, base: s.dir, ...s } : stop('ما لقيت ملفات اللعبة في ستيم'); }
    if (/^shell:AppsFolder|[\\/](WindowsApps|XboxGames)[\\/]/i.test(target)) stop('ألعاب Xbox تنتقل من ويندوز: الإعدادات ← التطبيقات ← اللعبة ← نقل');
    const r = keep.footprint(it); if (r) return r.kind === 'dir' ? { kind: 'dir', base: r.base } : { kind: 'files', base: r.base, only: r.only, rom: it.rom || it.target };
    if (it.rom && fs.existsSync(it.rom)) { const f = romFootprint(it.rom); return f.kind === 'dir' ? { kind: 'dir', base: f.path } : { kind: 'files', base: path.dirname(it.rom), only: filesOf(it.rom), rom: it.rom }; }
    if (/^com\.epicgames/i.test(target)) { const d = await epicGameDir(target); return d ? { kind: 'dir', base: d } : stop('ما لقيت ملفات اللعبة في إيبك'); }
    if (!path.isAbsolute(target) || !fs.existsSync(target) || !/\.(exe|bat|cmd)$/i.test(target)) stop('هذي اللعبة تنتقل من برنامجها نفسه');
    const top = gameTop(target); if (!top || (WIN && /^[a-z]:\\(windows|program files( \(x86\))?|users|programdata)(\\[^\\]+)?\\?$/i.test(top) && !/^[a-z]:\\program files( \(x86\))?\\[^\\]+/i.test(top))) stop('ما أقدر أحدد مجلد اللعبة لحالها');
    return { kind: 'dir', base: top };
  }
  async function list(base, only) { // every file once; two names of one file (Retro's) stay two names
    const files = [], twins = [], empty = []; let size = 0; const seen = new Map();
    const one = async (f) => { const s = await fsp.stat(f, { bigint: true }), rel = path.relative(base, f), k = s.nlink > 1n ? s.dev + ':' + s.ino : ''; if (k && seen.has(k)) return twins.push([seen.get(k), rel]); if (k) seen.set(k, rel); files.push({ rel, size: Number(s.size), at: Number(s.mtimeMs) }); size += Number(s.size); };
    if (only) for (const f of only) await one(f);
    else await (async function walk(d) { const xs = await fsp.readdir(d, { withFileTypes: true }); if (!xs.length && d !== base) empty.push(path.relative(base, d)); for (const x of xs) { const f = path.join(d, x.name); if (x.isSymbolicLink()) stop('داخل اللعبة رابط لمجلد ثاني، فما أنقلها: ' + x.name); if (x.isDirectory()) await walk(f); else await one(f); } })(base);
    return { files, twins, empty, size };
  }
  const others = (p, it) => (it.others || []).filter((o) => o && p.kind === 'dir' && low(o).startsWith(low(p.base) + path.sep));
  let job = null;
  const info = async (it) => {
    try { const p = await plan(it); if (others(p, it).length) stop('في نفس المجلد ألعاب ثانية، فما أقدر أنقل هذي لحالها'); const src = p.kind === 'files' ? p.base : real(p.base), l = await list(src, p.only); return { ok: true, kind: p.kind, base: p.base, now: rootOf(src), size: l.size, n: l.files.length, name: path.basename(p.kind === 'files' ? p.rom : p.base), libs: p.libs || null }; } catch (e) { if (!e.plain) log('move: look', e.message); return { ok: false, msg: e.plain ? e.message : 'ما قدرت أقرا ملفاتها: ' + e.message }; }
  };
  ipcMain.handle('move:info', (_e, it) => info(it));
  ipcMain.handle('move:cancel', () => { if (job) job.off = true; return !!job; });
  ipcMain.handle('move:now', () => (job ? { id: job.id, pct: job.pct } : null));

  async function copyAll(src, dst, l, j) {
    let done = 0, last = 0; const t0 = Date.now(), total = l.size * 2 || 1, buf = Buffer.allocUnsafe(4 << 20), old = Buffer.allocUnsafe(4 << 20);
    const tell = (phase, force) => { if (!force && Date.now() - last < 350) return; last = Date.now(); j.pct = Math.min(99, Math.round(done / total * 100)); const sec = (last - t0) / 1000, rate = done / Math.max(sec, .5); send('move:progress', { id: j.id, phase, pct: j.pct, left: sec > 3 ? Math.round((total - done) / rate) : 0 }); };
    const off = () => { if (j.off) throw Object.assign(new Error('وقّفت النقل، واللعبة مكانها'), { plain: true, off: true }); };
    for (const f of l.files) {
      const a = path.join(src, f.rel), b = path.join(dst, f.rel); await fsp.mkdir(path.dirname(b), { recursive: true });
      const r = await fsp.open(a, 'r'), w = await fsp.open(b, 'w'); let sum = 0, at = 0;
      try { for (;;) { off(); const { bytesRead: n } = await r.read(buf, 0, buf.length, at); if (!n) break; sum = zlib.crc32(buf.subarray(0, n), sum); let o = 0; while (o < n) o += (await w.write(buf, o, n - o, at + o)).bytesWritten; at += n; done += n; tell('copy'); } await w.sync(); } finally { await r.close(); await w.close(); }
      if (at !== f.size) stop('ملف تغيّر وأنا أنسخه: ' + f.rel); f.sum = sum; await fsp.utimes(b, new Date(f.at), new Date(f.at)).catch(() => {});
    }
    for (const f of l.files) { // read back from the new disk
      const r = await fsp.open(path.join(dst, f.rel), 'r'); let sum = 0, at = 0; try { for (;;) { off(); const { bytesRead: n } = await r.read(old, 0, old.length, at); if (!n) break; sum = zlib.crc32(old.subarray(0, n), sum); at += n; done += n; tell('check'); } } finally { await r.close(); }
      if (at !== f.size || sum !== f.sum) stop('نسخة ملف طلعت مو مطابقة، ووقّفت قبل ما أحذف شي: ' + f.rel);
    }
    for (const [a, b] of l.twins) { const to = path.join(dst, b); await fsp.mkdir(path.dirname(to), { recursive: true }); try { await fsp.link(path.join(dst, a), to); } catch { await fsp.copyFile(path.join(dst, a), to); } }
    for (const d of l.empty) await fsp.mkdir(path.join(dst, d), { recursive: true });
    off(); tell('check', true);
  }
  const room = async (root, need) => { const s = await fsp.statfs(root); if (s.bavail * s.bsize < need + GB) stop(`القرص ${root} ما فيه مساحة: تحتاج ${(need / GB).toFixed(1)} GB وشوي زيادة`); };
  const clean = (s) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/, '').slice(0, 80) || 'Game';

  async function move(it, drive) {
    if (job) stop('فيه لعبة تنتقل الحين، انتظرها'); if (busy()) stop('سكّر اللعبة اللي شغّالة أول');
    const j = job = { id: it.id, pct: 0, off: false }, p = await plan(it); if (others(p, it).length) stop('في نفس المجلد ألعاب ثانية، فما أقدر أنقل هذي لحالها');
    const to = low(drive), temp = []; let putBack = null;
    try {
      const src = p.kind === 'files' ? p.base : real(p.base); if (low(rootOf(src)) === to) stop('هي أصلًا على هالقرص');
      const l = await list(src, p.only); await room(drive, l.size); log('move:', it.name, src, '->', drive, l.files.length, 'files', (l.size / GB).toFixed(1), 'GB');
      if (p.kind === 'steam') {
        const lib = p.libs.find((x) => low(rootOf(x)) === to); if (!lib) stop('ما فيه مكتبة ستيم على هالقرص. افتح ستيم ← الإعدادات ← التخزين وأضف القرص مرة وحدة، وبعدها انقل من هنا');
        const dst = path.join(lib, 'steamapps', 'common', path.basename(p.base)); if (fs.existsSync(dst) && fs.readdirSync(dst).length) stop('فيه مجلد بنفس الاسم على القرص الثاني: ' + dst);
        const half = dst + '.sbmoving'; temp.push(half); note({ temp, src }); await rm(half); await copyAll(src, half, l, j);
        await steam.change(async () => {
          const man = `appmanifest_${p.sid}.acf`, a = path.join(p.lib, 'steamapps', man), b = path.join(lib, 'steamapps', man); await rm(dst); await fsp.rename(half, dst); await fsp.copyFile(a, b);
          if (fs.readFileSync(a, 'utf8') !== fs.readFileSync(b, 'utf8')) stop('ما انكتب ملف ستيم على القرص الجديد');
          note({ drop: [src, a], ok: [dst, b] }); await fsp.rm(a); await rm(src);
          const ws = path.join('workshop', 'content', p.sid), wa = path.join(p.lib, 'steamapps', ws); if (fs.existsSync(wa)) { const wb = path.join(lib, 'steamapps', ws), wl = await list(wa); if (!fs.existsSync(wb)) { await copyAll(wa, wb, wl, { ...j, off: false }); const am = path.join('workshop', `appworkshop_${p.sid}.acf`); try { await fsp.copyFile(path.join(p.lib, 'steamapps', am), path.join(lib, 'steamapps', am)); await fsp.rm(path.join(p.lib, 'steamapps', am)); } catch {} await rm(wa); } }
        });
        note(null); return { ok: true, to: dst, size: l.size, paths: {} };
      }
      // a folder that becomes a link. A game that is only a file (one disc among others) first gets a folder of its own beside them
      const stem = p.kind === 'files' ? clean(path.basename(p.rom).replace(/\.[^.]+$/, '')) : '', link = p.kind === 'files' ? path.join(p.base, stem) : p.base;
      if (p.kind === 'files' && fs.existsSync(link)) stop('فيه مجلد بنفس اسم اللعبة جنبها: ' + link);
      const home = low(rootOf(link)) === to, dst = home ? link : await (async () => { const b = path.join(drive, 'Silver Bullet Games', clean(path.basename(link))); for (let i = 1; ; i++) { const x = i > 1 ? `${b} (${i})` : b; if (!fs.existsSync(x)) return x; } })();
      const half = dst + '.sbmoving', aside = link + '.sbold'; temp.push(half); note({ temp }); await rm(half); await fsp.mkdir(half, { recursive: true }); await copyAll(src, half, l, j);
      note({ temp, link, aside, dst, src, home, files: p.kind === 'files' });
      if (home) { await fsp.unlink(link); putBack = async () => { if (!fs.existsSync(link)) await fsp.symlink(src, link, 'junction'); }; await fsp.rename(half, link); putBack = null; note({ drop: [src], ok: [link] }); await rm(src); note(null); return { ok: true, to: link, size: l.size, paths: {} }; }
      await fsp.rename(half, dst); temp.push(dst);
      if (p.kind === 'files') { await fsp.symlink(dst, link, 'junction'); putBack = () => fsp.unlink(link); } else if (isLink(link)) { await fsp.unlink(link); putBack = async () => { try { await fsp.unlink(link); } catch {} await fsp.symlink(src, link, 'junction'); }; await fsp.symlink(dst, link, 'junction'); } else { await fsp.rename(link, aside); putBack = async () => { try { await fsp.unlink(link); } catch {} await fsp.rename(aside, link); }; await fsp.symlink(dst, link, 'junction'); }
      const look = l.files[0]; if (look && (await fsp.stat(path.join(link, look.rel))).size !== look.size) stop('الرابط الجديد ما اشتغل');
      putBack = null; temp.length = 0; const dead = p.kind === 'files' ? p.only : [fs.existsSync(aside) ? aside : src]; note({ drop: dead, ok: [dst, link] });
      for (const d of dead) await rm(d); note(null);
      return { ok: true, to: dst, size: l.size, paths: p.kind === 'files' ? Object.fromEntries(p.only.map((f) => [f, path.join(link, path.relative(p.base, f))])) : {} };
    } catch (e) { if (putBack) try { await putBack(); } catch (x) { log('move: put back failed', x.message); } for (const t of temp) await rm(t).catch(() => {}); note(null); throw e; } finally { job = null; }
  }
  ipcMain.handle('move:start', async (_e, it, drive) => {
    const mine = !job;
    try { if (!/^[a-z]:\\$/i.test(drive) && WIN) stop('قرص غير معروف'); const r = await move(it, drive); log('move: done', r.to); send('move:progress', { id: it.id, phase: 'done', pct: 100 }); return r; }
    catch (e) { if (mine) job = null; log('move: stopped', e.message); send('move:progress', { id: it.id, phase: 'stop', pct: 0 }); const c = e.code; return { ok: false, off: e.off, msg: e.plain ? e.message : c === 'EBUSY' || c === 'EPERM' || c === 'EACCES' ? 'ملف من اللعبة مفتوح في برنامج ثاني (أو يحتاج صلاحية). سكّر اللعبة ومتجرها وجرّب. ما انحذف شي' : 'ما كمل النقل، واللعبة مكانها: ' + e.message }; }
  });
  // cut off half way last time
  async function tidy() {
    let n; try { n = JSON.parse(fs.readFileSync(NOTE, 'utf8')); } catch { return; }
    try {
      if (n.drop && (n.ok || []).every((x) => fs.existsSync(x))) { for (const d of n.drop) await rm(d); log('move: the old copy left behind last time is gone'); }
      else if (n.temp) {
        if (n.link && !n.files && fs.existsSync(n.aside || '') && isLink(n.link)) { await fsp.unlink(n.link); await fsp.rename(n.aside, n.link); } else if (n.aside && fs.existsSync(n.aside) && !fs.existsSync(n.link)) await fsp.rename(n.aside, n.link);
        else if (n.home && !fs.existsSync(n.link) && fs.existsSync(n.src)) await fsp.symlink(n.src, n.link, 'junction');
        for (const t of n.temp) await rm(t); if (n.dst && !n.home && n.dst !== n.src && fs.existsSync(n.dst) && !(isLink(n.link) && low(real(n.link)) === low(real(n.dst)))) await rm(n.dst); log('move: a half copy from last time was cleared; the game is where it was');
      }
      note(null);
    } catch (e) { log('move: tidy', e.message); }
  }
  const ready = tidy();
  return { ready, move, plan, tidy, real, isLink };
};
// deleting a game that was moved: the files behind the link go too, not only the link
module.exports.behind = (p) => { try { return fs.lstatSync(p).isSymbolicLink() ? fs.realpathSync.native(p) : null; } catch { return null; } };
