// Deleting a Retro Project game: its files are packed into one .7z and the game stays in "مكتبتي"; one press unpacks it
// exactly where it was, ready to play. Nothing is deleted before the archive is finished, tested and the game is unchanged.
// Retro keeps two names for some files ("x.exe" and "x.rpsaexe", one file on the disk): packed once, both names come back.
const path = require('path'), fs = require('fs'), os = require('os');
const { spawn } = require('child_process');
const fsp = fs.promises;
module.exports = ({ ipcMain, app, log, EMU_ROOT, sevenZip, send }) => {
  const TOP = /^(.*?[\\/]Retro Project)[\\/]([^\\/]+)[\\/](.+)$/i;
  const low = (p) => String(p || '').toLowerCase();
  const hiddenName = (f) => f.replace(/\.([a-z0-9]{1,6})$/i, '.rpsa$1');
  const realName = (f) => f.replace(/\.rpsa([a-z0-9]{1,6})$/i, '.$1');
  const workDir = (base) => { const m = /^(.*?[\\/]Retro Project)([\\/]|$)/i.exec(base); return path.join(m[1], '_silver bullet'); }; // same disk as the game: a move there is instant (folders with "_" are skipped by the Retro watch)
  const driveOf = (p) => path.parse(p).root.toLowerCase();
  const home = (drive) => (drive === driveOf(EMU_ROOT) ? path.join(EMU_ROOT, 'Kept') : path.join(drive, 'Silver Bullet Kept'));
  const free = async (p) => { let d = p; while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); try { const s = await fsp.statfs(d); return s.bavail * s.bsize; } catch { return 0; } };
  const drives = () => (process.platform === 'win32' ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((d) => (d + ':\\').toLowerCase()).filter((d) => fs.existsSync(d)) : ['/']);

  // What belongs to the game: a PC game's numbered folder, a console game's own folder, or only its files when other games sit beside it
  function footprint(it) {
    const p = String(it.rom || it.target || '').replace(/^"|"$/g, ''), m = TOP.exec(p);
    if (!m || /^(Playnite|Retro Books|Downloadable-Content|_.*)$/i.test(m[2])) return null;
    const parts = m[3].split(/[\\/]/), top = path.join(m[1], m[2]);
    if (parts.length > 1) {
      const dir = path.join(top, parts[0]);
      if (/^PC Game$/i.test(m[2]) || !(it.others || []).some((o) => low(o).startsWith(low(dir + path.sep)))) return { kind: 'dir', base: dir };
    } else if (/^PC Game$/i.test(m[2])) return null;
    const files = new Set(), dir = path.dirname(p);
    (function add(f) {
      if (files.has(f) || path.relative(dir, f).startsWith('..')) return;
      const has = [f, hiddenName(f)].filter((x) => fs.existsSync(x)); if (!has.length) return;
      has.forEach((x) => files.add(x));
      if (/\.(cue|gdi|m3u)$/i.test(f)) {
        let txt = ''; try { txt = fs.readFileSync(has[0], 'utf8'); } catch {}
        const refs = /\.m3u$/i.test(f) ? txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
          : [...txt.matchAll(/FILE\s+"([^"]+)"/gi), ...txt.matchAll(/^\s*\d+\s+\d+\s+\d+\s+\d+\s+"?([^"\r\n]+?\.(?:bin|raw))"?\s+\d+/gim)].map((x) => x[1]);
        refs.forEach((r) => add(path.resolve(dir, r)));
      }
    })(realName(p));
    return files.size ? { kind: 'files', base: dir, only: [...files] } : null;
  }
  // every file of it, once: { files: [{rel,size}], links: [[real, hidden]], empty: [dirs], size, sign }
  async function survey(fp) {
    const all = [], empty = []; let odd = '';
    if (fp.kind === 'files') all.push(...fp.only.map((f) => path.relative(fp.base, f)));
    else await (async function walk(d, rel) {
      const xs = await fsp.readdir(d, { withFileTypes: true });
      if (!xs.length && rel) empty.push(rel);
      for (const x of xs) { const r = path.join(rel, x.name); if (x.isSymbolicLink()) odd = r; else if (x.isDirectory()) await walk(path.join(d, x.name), r); else all.push(r); }
    })(fp.base, '');
    if (odd) throw new Error('link inside the game: ' + odd);
    const st = new Map(); for (const r of all) st.set(r, await fsp.stat(path.join(fp.base, r), { bigint: true }));
    const files = [], links = []; let size = 0, newest = 0n;
    for (const [r, s] of st) {
      if (s.mtimeNs > newest) newest = s.mtimeNs;
      const real = realName(r), t = real !== r && st.get(real);
      if (t && t.ino === s.ino && t.dev === s.dev && s.ino) { links.push([real, r]); continue; }
      files.push(r); size += Number(s.size);
    }
    return { files, links, empty, size, sign: [files.length, size, newest].join('/') };
  }

  let child = null, line = Promise.resolve(), stopping = false;
  const turn = (fn) => { const r = line.then(fn); line = r.catch(() => {}); return r; }; // one game at a time: two together only fight over the disk
  const kill = () => { stopping = true; try { child?.kill(); } catch {} };
  app.on('before-quit', kill);
  async function seven(args, cwd, onPct) {
    const exe = await sevenZip();
    return new Promise((res) => {
      let tail = '', last = -1;
      const p = child = spawn(exe, [...args, '-bsp1', '-bso0', '-y'], { cwd, windowsHide: true });
      try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW); } catch {}
      p.stdout.on('data', (d) => { const m = [...String(d).matchAll(/(\d{1,3})%/g)].pop(); if (m && +m[1] !== last) onPct?.(last = +m[1]); });
      p.stderr.on('data', (d) => { tail = (tail + d).slice(-600); });
      p.on('error', (e) => { child = null; res({ code: -1, err: e.message }); });
      p.on('exit', (code) => { child = null; res({ code, err: tail.trim() }); });
    });
  }
  const rm = (p) => fsp.rm(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
  // the game leaves its place in one step (a rename), so a game that is open stays whole; what was moved is deleted after
  async function takeAway(fp) {
    const w = workDir(fp.base), to = path.join(w, 'del-' + Date.now()); await fsp.mkdir(w, { recursive: true });
    if (fp.kind === 'dir') await fsp.rename(fp.base, to);
    else {
      await fsp.mkdir(to); const moved = [];
      try { for (const f of fp.only) { const t = path.join(to, String(moved.length)); await fsp.rename(f, t); moved.push([f, t]); } }
      catch (e) { for (const [f, t] of moved) await fsp.rename(t, f).catch((x) => log('keep: could not put back', f, x.message)); throw e; }
    }
    await rm(to).catch((e) => log('keep: leftovers stay until the next start', e.message));
    await fsp.rmdir(w).catch(() => {});
  }
  const say = (e) => (/EPERM|EBUSY|EACCES/.test(e.code || e.message) ? 'اللعبة أو ملف منها مفتوح الحين. سكّرها وجرّب مرة ثانية' : /ENOSPC|no space|disk full/i.test(e.message) ? 'المساحة ما تكفي' : e.code === 'ENOENT' ? 'ما لقيت ملفات اللعبة' : e.message);
  const noteOf = (file) => file.replace(/\.7z$/i, '.json');
  const insideHome = (f) => /\.7z$/i.test(f || '') && drives().some((d) => low(path.dirname(f)) === low(home(d))); // only our own archives are ever opened or deleted

  ipcMain.handle('keep:info', async (_e, it) => {
    try { const fp = footprint(it); if (!fp || !fs.existsSync(fp.base)) return { ok: false }; const s = await survey(fp); return { ok: true, size: s.size }; } catch (e) { return { ok: false, msg: e.message }; }
  });

  ipcMain.handle('keep:pack', (_e, it) => turn(async () => {
    let part = '', list = '';
    try {
      const fp = footprint(it); if (!fp) return { ok: false, msg: 'ما لقيت ملفات اللعبة' };
      send('keep:progress', { id: it.id, step: 'pack', pct: 0 });
      const s = await survey(fp); if (!s.files.length) return { ok: false, msg: 'ما لقيت ملفات اللعبة' };
      // room for the archive: the game's own disk first, else the one with the most room
      const need = s.size * 1.01 + 2e9, own = driveOf(fp.base); let dir = home(own);
      if (await free(own) < need) {
        const o = []; for (const d of drives()) if (d !== own) o.push([await free(d), d]); o.sort((a, b) => b[0] - a[0]);
        if (!o.length || o[0][0] < need) return { ok: false, noRoom: true, need, msg: `المساحة ما تكفي للضغط: يحتاج ${Math.ceil(need / 1073741824)} GB فاضية مؤقتًا` };
        dir = home(o[0][1]);
      }
      await fsp.mkdir(dir, { recursive: true });
      const nm = String(it.name || 'game').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').slice(0, 80) || 'game';
      const file = path.join(dir, `${nm} [${String(it.id).replace(/[^\w-]/g, '')}].7z`); part = file + '.part'; list = file + '.txt';
      await rm(part); await fsp.writeFile(list, s.files.join('\n'), 'utf8');
      const cores = Math.max(1, Math.floor(os.cpus().length / 2));
      let r = await seven(['a', '-t7z', '-mx=3', '-spd', '-mmt=' + cores, '-scsUTF-8', part, '@' + list], fp.base, (pct) => send('keep:progress', { id: it.id, step: 'pack', pct: Math.round(pct * .9) }));
      if (r.code !== 0) throw new Error(stopping ? 'البرنامج تسكّر قبل ما يخلص' : 'الضغط ما كمل: ' + (r.err || r.code));
      r = await seven(['t', '-t7z', part], dir, (pct) => send('keep:progress', { id: it.id, step: 'pack', pct: 90 + Math.round(pct * .09) }));
      if (r.code !== 0) throw new Error('الملف المضغوط طلع خربان، فما حذفت شي');
      if ((await survey(fp)).sign !== s.sign) throw new Error('ملفات اللعبة تغيّرت وأنا أضغطها. جرّب مرة ثانية وهي مسكّرة');
      const size = (await fsp.stat(part)).size;
      const note = { id: it.id, name: it.name, file, kind: fp.kind, base: fp.base, links: s.links, empty: s.empty, names: fp.kind === 'files' ? s.files : [], count: s.files.length, full: s.size, size, target: it.target || '', rom: it.rom || '', at: Date.now() };
      await rm(file); await fsp.rename(part, file); await fsp.writeFile(noteOf(file), JSON.stringify(note));
      try { await takeAway(fp); } catch (e) { await rm(file); await rm(noteOf(file)); throw e; }
      log('keep: packed', it.name, s.size, '->', size, file);
      return { ok: true, keep: { file, size, full: s.size, target: note.target, rom: note.rom } };
    } catch (e) { log('keep: pack failed', it.name, e.message); return { ok: false, msg: say(e) }; }
    finally { if (part) await rm(part).catch(() => {}); if (list) await rm(list).catch(() => {}); send('keep:progress', { id: it.id, step: 'end' }); }
  }));

  ipcMain.handle('keep:restore', (_e, { id, file }) => turn(async () => {
    let tmp = '';
    try {
      if (!insideHome(file) || !fs.existsSync(file)) return { ok: false, gone: true, msg: 'ما لقيت الملف المضغوط، يمكن انحذف أو انتقل' };
      const n = JSON.parse(await fsp.readFile(noteOf(file), 'utf8'));
      const names = n.kind === 'files' ? [...n.names, ...n.links.map((l) => l[1])] : [];
      const there = n.kind === 'dir' ? fs.existsSync(n.base) : names.some((r) => fs.existsSync(path.join(n.base, r)));
      if (there) return { ok: false, there: true, target: n.target, rom: n.rom, msg: 'اللعبة موجودة من جديد في مكانها' };
      if (await free(n.base) < n.full * 1.01 + 1e9) return { ok: false, msg: `المساحة ما تكفي: تحتاج ${Math.ceil(n.full / 1073741824) + 1} GB فاضية` };
      send('keep:progress', { id, step: 'unpack', pct: 0 });
      const w = workDir(n.base); tmp = path.join(w, 'in-' + Date.now()); await fsp.mkdir(tmp, { recursive: true });
      const r = await seven(['x', '-t7z', file, '-o' + tmp], w, (pct) => send('keep:progress', { id, step: 'unpack', pct }));
      if (r.code !== 0) throw new Error(stopping ? 'البرنامج تسكّر قبل ما يخلص' : 'فك الضغط ما كمل: ' + (r.err || r.code));
      for (const d of n.empty) await fsp.mkdir(path.join(tmp, d), { recursive: true });
      for (const [real, hid] of n.links) await fsp.link(path.join(tmp, real), path.join(tmp, hid)).catch(() => fsp.copyFile(path.join(tmp, real), path.join(tmp, hid)));
      if (n.kind === 'dir') { await fsp.mkdir(path.dirname(n.base), { recursive: true }); await fsp.rename(tmp, n.base); }
      else for (const f of names) { const to = path.join(n.base, f); await fsp.mkdir(path.dirname(to), { recursive: true }); await fsp.rename(path.join(tmp, f), to); }
      await rm(file).catch(() => {}); await rm(noteOf(file)).catch(() => {});
      log('keep: back in its place', n.name, n.base);
      return { ok: true, target: n.target, rom: n.rom };
    } catch (e) { log('keep: restore failed', file, e.message); return { ok: false, msg: say(e) }; }
    finally { if (tmp) { await rm(tmp).catch(() => {}); await fsp.rmdir(path.dirname(tmp)).catch(() => {}); } send('keep:progress', { id, step: 'end' }); }
  }));

  // gone from the disk for good (you were asked)
  ipcMain.handle('keep:wipe', (_e, it) => turn(async () => {
    try {
      const fp = footprint(it); if (!fp || !fs.existsSync(fp.base)) return { ok: false, msg: 'ما لقيت ملفات اللعبة' };
      await takeAway(fp); log('keep: deleted from the disk', it.name, fp.base); return { ok: true };
    } catch (e) { log('keep: delete failed', it.name, e.message); return { ok: false, msg: say(e) }; }
  }));
  ipcMain.handle('keep:drop', async (_e, file) => { if (!insideHome(file)) return false; await rm(file).catch(() => {}); await rm(noteOf(file)).catch(() => {}); log('keep: archive deleted', file); return !fs.existsSync(file); });
  // the archives on the disks, for the library to check itself against at start
  ipcMain.handle('keep:list', async () => {
    const out = [];
    for (const d of drives()) {
      let xs = []; try { xs = await fsp.readdir(home(d)); } catch { continue; }
      for (const x of xs) if (/\.json$/i.test(x)) try { const n = JSON.parse(await fsp.readFile(path.join(home(d), x), 'utf8')); if (fs.existsSync(n.file)) out.push({ id: n.id, name: n.name, keep: { file: n.file, size: n.size, full: n.full, target: n.target, rom: n.rom }, still: fs.existsSync(n.rom || n.target) || fs.existsSync(hiddenName(n.rom || n.target)) }); } catch {}
    }
    return out;
  });
  // the app was closed in the middle: halves of an archive and moved leftovers go
  line = (async () => {
    for (const d of drives()) {
      try { for (const x of await fsp.readdir(home(d))) if (/\.7z\.(part|txt)$/i.test(x)) await rm(path.join(home(d), x)); } catch {}
      const w = path.join(d, 'Retro Project', '_silver bullet');
      try { for (const x of await fsp.readdir(w)) if (/^(del|in)-\d+$/.test(x)) await rm(path.join(w, x)); await fsp.rmdir(w); } catch {}
    }
  })().catch(() => {});
};
