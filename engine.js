// The newest Electron (the browser the app is built on) for copies that are already installed. The code updates itself from GitHub, but the
// program around it stayed the one it was first downloaded with. This fetches the new one, checks it byte for byte against its known sum, and
// puts it in when the app isn't being used. The new program does the swap itself (engineswap.js), so if it can't even start on this PC nothing
// has been touched; and if the app doesn't open with it, the old one goes back.
const path = require('path'), fs = require('fs');
const VER = '45.8.3', SUM = 'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600';
const older = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
module.exports = ({ net, log, unzip, installDir, exe, userData, ver = VER, sum = SUM, url = `https://github.com/electron/electron/releases/download/v${ver}/electron-v${ver}-win32-x64.zip`, bin = 'electron.exe', on = () => true, hold = () => false }) => {
  const ofs = require('original-fs'), home = installDir + '-engine', zip = home + '.zip', noteF = path.join(userData, 'engine.json'), readyF = path.join(home, 'ready.txt');
  const note = () => { try { return JSON.parse(fs.readFileSync(noteF, 'utf8')); } catch { return {}; } }, keep = (o) => { try { fs.writeFileSync(noteF, JSON.stringify({ ...note(), ...o })); } catch {} };
  const need = () => on() && older(process.versions.electron, ver) && !(note().failed === ver && Date.now() - note().at < 14 * 864e5);
  const ready = () => { try { return need() && fs.readFileSync(readyF, 'utf8').trim() === ver && fs.existsSync(path.join(home, bin)); } catch { return false; } };
  const sumOf = (f) => new Promise((ok, no) => { const h = require('crypto').createHash('sha256'); ofs.createReadStream(f).on('data', (b) => h.update(b)).on('error', no).on('end', () => ok(h.digest('hex'))); });
  let busy = false;
  async function fetchIt() { // true: it's here, waiting for a quiet moment. A download that was cut goes on from where it stopped
    if (busy || !need() || hold() || Date.now() - (note().bad || 0) < 864e5) return false; if (ready()) return true; busy = true; // (a wrong file: not the whole download again before tomorrow)
    try {
      try { const d = await fs.promises.statfs(path.dirname(installDir)); if (d.bavail * d.bsize < 1.5e9) { log('new Electron: not enough space on the disk'); return false; } } catch {}
      const part = zip + '.' + ver; let have = 0; try { have = fs.statSync(part).size; } catch {}
      if (!have || (await sumOf(part)) !== sum) {
        const r = await net.fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, cache: 'no-store' });
        if (r.status === 416) { fs.rmSync(part, { force: true }); throw new Error('starting over'); } if (!r.ok) throw new Error('HTTP ' + r.status);
        log('new Electron', ver, have && r.status === 206 ? `going on from ${Math.round(have / 1e6)} MB` : 'downloading');
        const f = await fs.promises.open(part, r.status === 206 ? 'a' : 'w'), rd = r.body.getReader();
        try { for (;;) { let t; const x = await Promise.race([rd.read(), new Promise((_ok, no) => { t = setTimeout(() => no(new Error('the internet stopped')), 60000); })]).finally(() => clearTimeout(t)); if (x.done) break; await f.write(x.value); if (hold()) throw new Error('a game started, the rest comes after it'); } } catch (e) { rd.cancel().catch(() => {}); throw e; } finally { await f.close(); }
        if ((await sumOf(part)) !== sum) { fs.rmSync(part, { force: true }); keep({ bad: Date.now() }); throw new Error('the file is not the right one, thrown away'); }
      }
      await ofs.promises.rm(home, { recursive: true, force: true }); await ofs.promises.mkdir(home, { recursive: true });
      await unzip(part, home); if (!fs.existsSync(path.join(home, bin))) throw new Error('unzip');
      const a = path.join(home, 'resources', 'app'); fs.mkdirSync(a, { recursive: true });
      fs.writeFileSync(path.join(a, 'package.json'), JSON.stringify({ name: 'silver-bullet-engine', version: '1.0.0', main: 'engineswap.js' })); fs.copyFileSync(path.join(__dirname, 'engineswap.js'), path.join(a, 'engineswap.js'));
      fs.writeFileSync(readyF, ver); fs.rmSync(part, { force: true }); log('new Electron', ver, 'is here, it goes in when nobody is using the app'); return true;
    } catch (e) { log('new Electron:', e.message); return false; } finally { busy = false; }
  }
  // the app is about to close: the new program takes over, swaps the files, and opens the app again. It has to say it's up first (hello.txt):
  // if it doesn't, it's left alone for two weeks. false: nothing happened, open the app the usual way
  async function start(args = [], extra = []) {
    if (!ready() || hold()) return false; let c = null; const no = (why) => { log('new Electron does not run here:', why); try { c?.kill(); } catch {} keep({ failed: ver, at: Date.now(), why }); return false; };
    try {
      const hello = path.join(home, 'hello.txt'), job = path.join(home, 'job.json');
      fs.writeFileSync(job, JSON.stringify({ dir: installDir, home, exe, bin, ver, from: process.versions.electron, pid: process.pid, args, extra, note: noteF, quiet: args.includes('--sb-min') }));
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ELECTRON_|PREVIEW_|CHROME_|SB_INSTALLED)/i.test(k)));
      fs.rmSync(hello, { force: true }); let gone = ''; c = require('child_process').spawn(path.join(home, bin), extra, { cwd: home, detached: true, stdio: 'ignore', env }); c.on('error', (e) => { gone = e.message; }); c.on('exit', (x) => { gone ||= 'closed at once, ' + x; });
      for (let i = 0; i < 80 && !gone; i++) { await new Promise((r) => setTimeout(r, 250)); if (fs.existsSync(hello)) { c.unref(); log('new Electron', ver, 'goes in now'); return true; } }
      return no(gone || 'no answer');
    } catch (e) { return no(e.message); }
  }
  // the app opened and its page is up: the swap (if there was one) worked, and what it left behind goes
  function opened() {
    const v = process.versions.electron; if (!on()) return; keep({ ok: v, at: note().failed ? note().at : Date.now() }); if (older(v, ver)) return;
    setTimeout(() => { for (const d of [home, installDir + '-old']) ofs.promises.rm(d, { recursive: true, force: true }).catch(() => {}); }, 3 * 60000);
  }
  return { need, ready, fetch: fetchIt, start, opened };
};
module.exports.older = older; module.exports.VER = VER;
