// "التحكم من الجوال": a small page on your home Wi-Fi. Open it on the phone (QR in Settings) and you can
// start a game, pick up a series on the PC or right on the phone/iPad, start a download
// from your torrent library — while the PC does the work.
// Only reachable on your network, and only with the secret key in the link.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

module.exports = function setupRemote({ ipcMain, app, net, log, wakeHelper, webResolve, webMedia, getWin, mediaAsk, mediaKey, setVolume, torAdd, lanAddress, qrSvgOf, pcAction, pcInfo, steamInstall, steamDl, steamClear, steamAct, shareFile, sharedList, sharedDel, phoneVersion, phoneSmall, phoneClip, clipMeta, videoFrame, steamUpdates, steamUpdateNow, pcInput, mixer, deckGet, deckSet, screenFrame, playInfo, setPlayLimit }) {
  const PORT = 8766;
  const cfgFile = path.join(app.getPath('userData'), 'remote.json');
  const box = require('./guard').vault(cfgFile, log); let cfg = box.read(); // (the link's key, the PIN, your YouTube key: locked on the disk)
  const saveCfg = () => box.write(cfg);
  const newKey = () => crypto.randomBytes(16).toString('hex');
  // 30 Dec: the old key could be read by anyone on the same Wi-Fi (manifest.json gave it), so every PC gets a new one, once
  const oldKey = cfg.key && cfg.keyV !== 2;
  if (!cfg.key || cfg.keyV !== 2) { cfg.key = newKey(); cfg.keyV = 2; cfg.devices = {}; saveCfg(); if (oldKey) log('phone remote: new link (the old one was not safe)'); }
  let server = null, state = { games: [], lib: [], watch: [], shows: [], name: '', torrents: [], lang: 'ar' };
  let imgs = new Map(), eps = new Map(), sharedIds = new Map(), xfer = new Map(); // id -> picture source / episode file (only these can be read from the phone)
  const IMG = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.bmp': 'image/bmp' };
  const VID = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo', '.ts': 'video/mp2t' };
  const hid = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
  const host = () => `${os.hostname()}.local`.toLowerCase();

  const send = (cmd) => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send('remote:cmd', cmd); };
  const json = (res, o, code = 200, extra = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(o)); };
  const body = (req) => new Promise((r) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });

  // Web pictures are fetched once and kept on the disk, tried again when an answer is slow or lost, and looked for at Steam's other
  // addresses when one is gone; many tiles asking for the same one wait for the same answer. (Before, one slow answer = no picture.)
  const picDir = path.join(app.getPath('userData'), 'pics'), picWait = new Map(), picBad = new Map(); let picNow = 0; const picLine = [];
  const others = (u) => { const m = /steamstatic\.com\/(?:store_item_assets\/)?steam\/apps\/(\d+)\/(library_600x900(?:_2x)?|library_hero|header|capsule_616x353)\.jpg/.exec(u); return m ? ['https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/', 'https://cdn.cloudflare.steamstatic.com/steam/apps/'].map((b) => b + m[1] + '/' + m[2] + '.jpg').concat('https://cdn.cloudflare.steamstatic.com/steam/apps/' + m[1] + '/header.jpg').filter((x) => x !== u) : []; };
  const picGet = async (u, ms) => { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms); try { const x = await (net?.fetch || fetch)(u, { signal: ctl.signal }); if (!x.ok) { const e = new Error('http ' + x.status); e.gone = x.status === 404 || x.status === 403 || x.status === 410; throw e; } const type = x.headers.get('content-type') || 'image/jpeg'; if (/^text\//i.test(type)) { const e = new Error('not a picture'); e.gone = true; throw e; } return { buf: Buffer.from(await x.arrayBuffer()), type }; } finally { clearTimeout(t); } };
  async function webPic(u) {
    if (picWait.has(u)) return picWait.get(u);
    if (Date.now() - (picBad.get(u) || 0) < 10 * 60000) throw new Error('gone');
    const job = (async () => {
      const f = path.join(picDir, hid(u));
      try { const buf = await fs.promises.readFile(f); const n = buf.indexOf(10); if (n > 0 && n < 100) return { type: buf.subarray(0, n).toString(), buf: buf.subarray(n + 1) }; } catch {}
      if (picNow >= 8) await new Promise((go) => picLine.push(go)); picNow++;
      try {
        let got = null, gone = false;
        for (let i = 0; i < 3 && !got && !gone; i++) { if (i) await new Promise((z) => setTimeout(z, 700 * i)); try { got = await picGet(u, 9000 + i * 5000); } catch (e) { gone = !!e.gone; } }
        for (const o of got ? [] : others(u)) { try { got = await picGet(o, 9000); break; } catch {} }
        if (!got) { if (gone) picBad.set(u, Date.now()); throw new Error('no picture'); }
        if (got.buf.length < 8e6) fs.promises.mkdir(picDir, { recursive: true }).then(() => fs.promises.writeFile(f, Buffer.concat([Buffer.from(got.type.split(';')[0] + '\n'), got.buf]))).catch(() => {});
        return got;
      } finally { picNow--; picLine.shift()?.(); }
    })();
    picWait.set(u, job); job.catch(() => {}).finally(() => picWait.delete(u)); return job;
  }
  setTimeout(async () => { // kept to about 300 MB: the ones not used for longest go first
    try { const l = await Promise.all((await fs.promises.readdir(picDir)).map(async (n) => { const f = path.join(picDir, n), s = await fs.promises.stat(f); return { f, size: s.size, at: s.mtimeMs }; })); let sum = l.reduce((a, x) => a + x.size, 0); for (const x of l.sort((a, b) => a.at - b.at)) { if (sum < 3e8) break; sum -= x.size; await fs.promises.unlink(x.f).catch(() => {}); } } catch {}
  }, 120000);
  // a picture the app shows can be a file on the PC, a file:// link, a web link or inline data: the phone gets all of them from here
  async function sendImg(res, src) {
    try {
      if (!src) { res.writeHead(404); return res.end(); }
      if (/^data:image\//i.test(src)) { const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(src); if (!m) throw 0; res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'max-age=86400' }); return res.end(m[2] ? Buffer.from(m[3], 'base64') : decodeURIComponent(m[3])); }
      if (/^https?:\/\//i.test(src)) {
        const p = await webPic(src);
        res.writeHead(200, { 'Content-Type': p.type, 'Cache-Control': 'max-age=604800' }); return res.end(p.buf);
      }
      let p = src;
      if (/^file:/i.test(p)) p = decodeURIComponent(p.replace(/^file:\/*/i, '')).replace(/\//g, '\\');
      else if (!path.isAbsolute(p)) p = path.join(__dirname, p.replace(/^\.?[\\/]/, ''));
      if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': IMG[path.extname(p).toLowerCase()] || 'image/jpeg', 'Cache-Control': 'max-age=86400' });
      fs.createReadStream(p).pipe(res);
    } catch { try { res.writeHead(404); res.end(); } catch {} }
  }
  // an episode, streamed with seeking (Range) so the phone/iPad player can jump around; ?dl=1 downloads it
  // fingerprint of a file, so the phone can tell whether what arrived is exactly what was sent
  const shaCache = new Map();
  function fileSha(file, st) {
    const k = file + st.mtimeMs; if (shaCache.has(k)) return shaCache.get(k);
    const p = new Promise((r) => { const h = require('crypto').createHash('sha256'); fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => r(h.digest('hex'))).on('error', () => r('')); });
    shaCache.set(k, p); if (shaCache.size > 50) shaCache.delete(shaCache.keys().next().value); return p;
  }
  function sendVideo(req, res, file, dl, shownAs) {
    let st; try { st = fs.statSync(file); } catch { res.writeHead(404); return res.end(); }
    const type = VID[path.extname(file).toLowerCase()] || IMG[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const head = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    if (dl) head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(shownAs || file).replace(/\.[^.]+$/, '') + path.extname(file))}`;
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (m) {
      let a = m[1] ? Number(m[1]) : st.size - Number(m[2]), b = m[1] && m[2] ? Number(m[2]) : st.size - 1;
      a = Math.max(0, a); b = Math.min(st.size - 1, b);
      if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 });
      return fs.createReadStream(file, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, { ...head, 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  }

  // 🔒 the PIN: seeing the screen, mouse & keyboard and shutting down need it (set on the PC, kept as a hash)
  const SENSITIVE = new Set(['pc', 'input', 'screen', 'pinCheck', 'clipGet', 'clipSet', 'deckPress', 'deckSave']);
  // ١٢٣٤ (Arabic keyboard) and 1234 are the same PIN
  const pinNorm = (pin) => String(pin || '').replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0).replace(/\s+/g, '');
  // (slow on purpose: a few digits are found in a moment with a quick one. A PIN from before is made again the first time it's right)
  const pinHash = (pin, v = 2) => (v === 2 ? crypto.scryptSync(pinNorm(pin), String(cfg.pinSalt || ''), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex') : crypto.createHash('sha256').update((cfg.pinSalt || '') + ':' + pinNorm(pin)).digest('hex'));
  const pinSet = (pin) => { cfg.pinSalt = crypto.randomBytes(16).toString('hex'); cfg.pinV = 2; cfg.pinHash = pinHash(pin); pinSeen = ''; saveCfg(); };
  const pinQuick = crypto.randomBytes(32), quick = (pin) => crypto.createHmac('sha256', pinQuick).update(pinNorm(pin)).digest('hex'); // (the right one, once it was right, isn't worked out again for every move of the mouse; only in memory)
  let pinFails = 0, pinLockUntil = 0, pinLocks = 0, pinSeen = '';
  const pinRight = (pin) => { if (pinSeen && quick(pin) === pinSeen) return true; const a = Buffer.from(pinHash(pin, cfg.pinV === 2 ? 2 : 1), 'hex'), b = Buffer.from(String(cfg.pinHash), 'hex'); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false; if (cfg.pinV !== 2) pinSet(pin); pinSeen = quick(pin); return true; };
  function pinOk(pin) {
    if (!cfg.pinHash) return { ok: false, needPin: 'unset', msg: '🔒 حط رمز للتحكم من الكمبيوتر أول (الإعدادات ← التحكم من الجوال)' };
    if (Date.now() < pinLockUntil) return { ok: false, needPin: 'locked', msg: `🔒 غلطت كثير، جرّب بعد ${Math.ceil((pinLockUntil - Date.now()) / 60000)} دقيقة` };
    if (!pinNorm(pin)) return { ok: false, needPin: 'ask', msg: '🔒 اكتب رمز التحكم' }; // not a wrong try: the phone just hasn't got it yet
    if (!pinRight(pin)) {
      if (++pinFails >= 5) { const m = Math.min(60, 3 * 2 ** pinLocks++); pinFails = 0; pinLockUntil = Date.now() + m * 60e3; log('phone PIN: locked after wrong tries,', m, 'min'); notifyPhone('🔒 محاولات غلط', `أحد كتب رمز التحكم غلط ٥ مرات، وقفته ${m} دقيقة`); return { ok: false, needPin: 'locked', msg: `🔒 غلطت كثير، جرّب بعد ${m} دقيقة` }; }
      else log('phone PIN: wrong (' + pinFails + '/5)');
      return { ok: false, needPin: 'wrong', msg: `🔒 الرمز غلط (باقي ${5 - pinFails} محاولات)` };
    }
    pinFails = pinLocks = 0; return null;
  }
  ipcMain.handle('remote:pin', (_e, pin) => {
    pin = String(pin || '').trim();
    if (!pin) { delete cfg.pinHash; pinSeen = ''; saveCfg(); log('phone PIN removed'); return info(); }
    pin = pinNorm(pin);
    if (!/^\d{4,8}$/.test(pin)) return { ...info(), error: 'الرمز لازم ٤ إلى ٨ أرقام' };
    pinSet(pin); pinFails = pinLocks = 0; pinLockUntil = 0; log('phone PIN set'); return info();
  });

  // 🌙 night downloads: with it on, what you start from the phone waits until the night hours (until 8 in the morning)
  // the hours are yours to pick (any of the 24): from → to; the same hour for both = all day
  const nFrom = () => cfg.night?.from ?? 0, nTo = () => cfg.night?.to ?? 8;
  const inNight = () => { const h = new Date().getHours(), f = nFrom(), t = nTo(); return f === t ? true : f < t ? h >= f && h < t : h >= f || h < t; };
  const hourAr = (h) => (h % 12 || 12) + ' ' + (h < 4 ? 'بالليل' : h < 12 ? 'الصبح' : h < 15 ? 'الظهر' : h < 18 ? 'العصر' : h < 19 ? 'المغرب' : 'بالليل');
  const nightWait = () => !!cfg.night?.on && !inNight();
  function nightAdd(x) {
    cfg.nightQ = (cfg.nightQ || []).filter((y) => !(y.k === x.k && y.id === x.id)); cfg.nightQ.push({ ...x, at: Date.now() }); saveCfg();
    const at = hourAr(nFrom());
    log('night queue +', x.name);
    return { ok: true, msg: `⏰ ${x.name}: بيبدأ تحميلها الساعة ${at}`, night: true };
  }
  // every minute: when your hours come, start what's waiting (and carry on what was paused);
  // when they end, pause what it started, to carry on next time
  const stillGoing = (x) => x.k === 'steam' ? (steamDl?.() || []).some((d) => String(d.id) === String(x.id) && d.st !== 'done') : (state.lib || []).some((g) => g.id === String(x.id) && g.state === 'downloading');
  setInterval(async () => {
    if (!cfg.night?.on) return;
    if (inNight()) {
      const held = cfg.nightHeld || [];
      if (held.length) { cfg.nightHeld = []; cfg.nightRun = [...(cfg.nightRun || []), ...held]; saveCfg();
        for (const x of held) { try { if (x.k === 'steam') await steamAct?.(x.id, 'resume'); else send({ type: 'torAct', id: x.id, act: 'resume' }); } catch {} }
        log('timed downloads resumed:', held.map((x) => x.name).join(', ')); }
      if (!cfg.nightQ?.length) return;
      const q = cfg.nightQ; cfg.nightQ = []; saveCfg();
      for (const x of q) { try { if (x.k === 'steam') { const r = await steamInstall?.(x.id, x.name); if (!r?.ok) { cfg.nightQ.push(x); saveCfg(); continue; } } else send({ type: 'torDl', id: x.id }); (cfg.nightRun ||= []).push(x); saveCfg(); } catch (e) { log('timed start failed', x.name, e.message); } }
      log('timed downloads started:', q.map((x) => x.name).join(', '));
      notifyPhone('⏰ بدأ التحميل في وقتك', q.map((x) => x.name).join('، '));
    } else if (cfg.nightRun?.length && nFrom() !== nTo()) {
      const run = cfg.nightRun.filter(stillGoing); cfg.nightRun = [];
      for (const x of run) { try { if (x.k === 'steam') await steamAct?.(x.id, 'pause'); else send({ type: 'torAct', id: x.id, act: 'pause' }); } catch {} }
      cfg.nightHeld = [...(cfg.nightHeld || []), ...run]; saveCfg();
      if (run.length) { log('timed downloads paused until', nFrom() + ':00:', run.map((x) => x.name).join(', ')); notifyPhone('⏸ خلص وقت التحميل', run.map((x) => x.name).join('، ') + ' • تكمل الساعة ' + hourAr(nFrom())); }
    }
  }, 60000);

  // what the phone can ask: the state, or a command. Used by the page on your Wi-Fi and by the internet link (through the app)
  // 📱 which devices use the link: each phone page has its own id; a new one is told to you at once
  function seen(dev, via, ip) {
    if (!dev || !/^[a-z0-9]{6,24}$/.test(String(dev.id || ''))) return;
    cfg.devices ||= {};
    const d = cfg.devices[dev.id], now = Date.now(), name = String(dev.name || 'جهاز').slice(0, 40);
    if (!d) {
      cfg.devices[dev.id] = { name, first: now, last: now, via, ip: ip || '' }; saveCfg();
      log('phone remote: new device', name, via, ip || '');
      notifyPhone('📱 جهاز جديد دخل', `${name} (${via === 'net' ? 'من برا البيت' : 'من واي فاي البيت'}) الساعة ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. لو مو أنت: الإعدادات ← التحكم من الجوال ← اطرد كل الأجهزة`);
      return;
    }
    if (now - d.last > 60000 || d.via !== via) { d.last = now; d.via = via; d.name = name; if (ip) d.ip = ip; saveCfg(); } else d.last = now;
  }
  const devList = () => Object.entries(cfg.devices || {}).map(([id, d]) => ({ id, ...d })).sort((a, b) => b.last - a.last).slice(0, 30);

  // 🎛️ a Stream Deck button pressed on the phone
  async function deckPress(c) {
    const d = deckGet?.(); if (!d) return { ok: false };
    const b = d.pages.flatMap((p) => p.btns).find((x) => x.id === String(c.id)); if (!b) return { ok: false, msg: 'الزر تغيّر، حدّث الصفحة' };
    const a = b.act || {}; log('deck:', b.label || b.icon, a.t);
    const el = require('electron');
    switch (a.t) {
      case 'media': case 'key': return (await pcInput?.({ a: 'key', k: a.k }, true)) || { ok: false };
      case 'text': return (await pcInput?.({ a: 'text', t: a.s }, true)) || { ok: false };
      case 'launch': send({ type: 'launch', id: a.id }); return { ok: true };
      case 'url': await el.shell.openExternal(a.u).catch(() => {}); return { ok: true };
      case 'open': { const e = await el.shell.openPath(a.p).catch((x) => x.message); return e ? { ok: false, msg: e } : { ok: true }; }
      case 'pc': return (await pcAction?.(a.a)) || { ok: false };
      case 'kairos': {
        // Kairos keeps its own shortcuts; read them at the moment you press, so a change in Kairos is followed
        let hk = ''; try { hk = (JSON.parse(fs.readFileSync(path.join(process.env.APPDATA || '', 'Kairos', 'settings.json'), 'utf8')).hotkeys || {})[a.k] || ''; } catch {}
        if (!hk) return { ok: false, msg: 'ما لقيت اختصار لهالشي في كايروس. حطه من إعدادات كايروس' };
        const OEM = { oem1: 'vkba', oemplus: 'vkbb', oemcomma: 'vkbc', oemminus: 'vkbd', oemperiod: 'vkbe', oem2: 'vkbf', oemquestion: 'vkbf', oem3: 'vkc0', oemtilde: 'vkc0', oem4: 'vkdb', oemopenbrackets: 'vkdb', oem5: 'vkdc', oempipe: 'vkdc', oem6: 'vkdd', oemclosebrackets: 'vkdd', oem7: 'vkde', oemquotes: 'vkde', oem8: 'vkdf', oem102: 'vke2', oembackslash: 'vke2', printscreen: 'prtsc', snapshot: 'prtsc', return: 'enter', escape: 'esc', control: 'ctrl', menu: 'alt', lwin: 'win', rwin: 'win', meta: 'win', super: 'win', delete: 'del', insert: 'ins', pageup: 'pgup', pagedown: 'pgdn', capital: 'caps', capslock: 'caps', back: 'back', backspace: 'back' };
        const k = String(hk).split('+').map((x) => { x = x.trim().toLowerCase().replace(/\s+/g, ''); if (/^d\d$/.test(x)) return x.slice(1); if (/^numpad\d$/.test(x)) return 'num' + x.slice(6); return OEM[x] || x; }).join('+');
        if (!/^[a-z0-9]+(\+[a-z0-9]+)*$/.test(k)) return { ok: false, msg: 'اختصار كايروس غريب: ' + hk };
        log('deck kairos', a.k, hk, '->', k);
        return (await pcInput?.({ a: 'key', k }, true)) || { ok: false };
      }
      case 'mic': { const r = (await mixer?.({ a: 'mic' })) || { ok: false }; return r.ok ? { ok: true, on: !r.mute, msg: r.mute ? '🎙️ المايك مكتوم' : '🎙️ المايك شغّال' } : r; }
      case 'appmute': {
        const m = (await mixer?.({ have: ['*'] })) || {}; const want = String(a.name).toLowerCase();
        const hits = (m.apps || []).filter((x) => x.key.includes(want) || String(x.name).toLowerCase().includes(want));
        if (!hits.length) return { ok: false, msg: 'ما لقيت ' + a.name + ' يشغّل صوت الحين' };
        const mute = hits.some((x) => !x.mute);
        for (const x of hits) await mixer?.({ a: 'mute', key: x.key, on: mute });
        return { ok: true, on: !mute, msg: (mute ? '🔇 ' : '🔊 ') + hits[0].name };
      }
      default: return { ok: false };
    }
  }
  let toldUse = 0, lastUse = 0; // the phone page asks every few seconds while it's open
  async function api(kind, c = {}, via = 'net', ip = '') {
    lastUse = Date.now(); if (lastUse - toldUse > 30000) { toldUse = lastUse; send({ type: 'phoneHere' }); } seen(c?.dev, via, ip);
    if (kind === 'state') {
      const shared = (sharedList?.() || []).map((x) => { const id = hid(x.file); sharedIds.set(id, { file: x.file, shared: true }); return { id, name: x.name, size: x.size, video: x.video, up: x.up }; });
      return { ...state, deckV: deckGet?.()?.v || 0, shared, host: host(), port: PORT, pc: pcInfo?.() || {}, steam: steamDl?.() || [], updates: steamUpdates?.() || [], play: playInfo?.() || {}, devices: devList().map((d) => ({ name: d.name, last: d.last, via: d.via, me: d.id === c?.dev?.id })), night: { to: 8, ...(cfg.night || { on: false, from: 0 }), q: (cfg.nightQ || []).map((x) => x.name) }, page: pageSha }; // music isn't on the phone page any more: no Spotify lookup on every refresh
    }
    c = c || {};
    if (SENSITIVE.has(c.type)) { const bad = pinOk(c.pin); if (bad) return bad; if (c.type === 'pinCheck') return { ok: true }; }
    if (c.type === 'webMedia') { // the video of a server (several at once: the first that works)
      const list = (Array.isArray(c.srcs) ? c.srcs : [{ i: 0, src: c.src }]).slice(0, 4).map((x) => ({ i: Number(x?.i) || 0, src: String(x?.src || '').slice(0, 2000), video: !!x?.video })).filter((x) => /^https?:\/\//i.test(x.src));
      const ref = /^https?:\/\//i.test(c.ref || '') ? String(c.ref).slice(0, 2000) : '';
      const give = (r) => { const tok = crypto.randomBytes(9).toString('hex'); wvMedia.set(tok, { h: r.headers, at: Date.now() }); for (const [k, v] of wvMedia) if (Date.now() - v.at > 8 * 3600000) wvMedia.delete(k); return { ok: true, i: r.i || 0, kind: r.kind, tok, url: r.url }; };
      const own = list.find((x) => x.video); if (own) return give({ i: own.i, kind: /\.m3u8(\?|$)/i.test(own.src) ? 'hls' : 'mp4', url: own.src, headers: ref ? { Referer: ref } : {} }); // the site's own video: nothing to look for
      const r = await webMedia?.(list, ref, !!c.fresh); return r?.ok ? give(r) : { ok: false };
    }
    if (c.type === 'webPause' && c.id) { send({ type: 'webPause', id: String(c.id) }); return { ok: true }; }
    if (c.type === 'webResolve' && /^https?:\/\//i.test(c.url || '')) return (await webResolve?.(String(c.url).slice(0, 2000), /^https?:\/\//i.test(c.home || '') ? String(c.home).slice(0, 500) : '')) || { ok: false };
    if (c.type === 'webProg' && c.id && /^https?:\/\//i.test(c.url || '')) { send({ type: 'webProg', id: String(c.id), url: String(c.url).slice(0, 2000), t: Number.isFinite(c.t) && c.t >= 0 ? Math.floor(c.t) : null, d: Number.isFinite(c.d) && c.d > 0 ? Math.floor(c.d) : 0 }); return ({ ok: true }); }
    if (c.type === 'pc' && /^(lock|sleep|shutdown|cancel|kill|closeall|monoff|monon)$/.test(c.act || '')) { const r = (await pcAction?.(c.act)) || { ok: false }; if (r.ok) send({ type: 'toast', msg: '📱 ' + (r.msg || c.act) }); return r; }
    if (c.type === 'install' && c.id) {
      const g = (state.lib || []).find((x) => x.id === String(c.id) && x.owned);
      if (!g) return { ok: false };
      if (!g.sid) return { ok: false, msg: '🚫 لا تستطيع تحميلها عن بعد' };
      if (nightWait()) return nightAdd({ k: 'steam', id: g.sid, name: g.name });
      const r = (await steamInstall?.(g.sid, g.name)) || { ok: false };
      if (r.ok) send({ type: 'toast', msg: '📱 ' + r.msg });
      return r;
    }
    if (c.type === 'clipGet') { const { clipboard } = require('electron'); return { ok: true, text: String(await clipboard.readText()).slice(0, 20000) }; }
    if (c.type === 'clipSet') { const { clipboard } = require('electron'); clipboard.writeText(String(c.text || '').slice(0, 20000)); send({ type: 'toast', msg: '📋 وصل من الجوال، الصقه (Ctrl+V)' }); log('phone: clipboard set', String(c.text || '').length, 'chars'); return { ok: true }; }
    if (c.type === 'input') return (await pcInput?.(c)) || { ok: false };
    if (c.type === 'screen') return (await screenFrame?.(c.w, c.q)) || { ok: false };
    if (c.type === 'steamUpdate') { const r = (await steamUpdateNow?.(c.ids)) || { ok: false }; if (r.ok) send({ type: 'toast', msg: '📱 ' + r.msg }); return r; }
    if (c.type === 'playLimit') return { ok: true, play: setPlayLimit?.(c.min) };
    if (c.type === 'nightSet') { const hr = (v, d) => { const n = Math.round(Number(v)); return n >= 0 && n <= 23 ? n : d; }; cfg.night = { on: !!c.on, from: hr(c.from, 0), to: hr(c.to, 8) }; if (!cfg.night.on && cfg.nightHeld?.length) { const held = cfg.nightHeld; cfg.nightHeld = []; for (const x of held) { try { if (x.k === 'steam') steamAct?.(x.id, 'resume'); else send({ type: 'torAct', id: x.id, act: 'resume' }); } catch {} } } saveCfg(); return { ok: true }; }
    if (c.type === 'nightDel') { cfg.nightQ = (cfg.nightQ || []).filter((_x, i) => i !== Number(c.i)); saveCfg(); return { ok: true }; }
    if (c.type === 'steamAct' && /^(pause|resume|cancel)$/.test(c.act || '')) { const r = (await steamAct?.(c.id, c.act)) || { ok: false }; if (r.ok) send({ type: 'toast', msg: '📱 ' + r.msg }); return r; }
    if (c.type === 'torAct' && c.id && /^(pause|resume|remove)$/.test(c.act || '')) { send({ type: 'torAct', id: String(c.id), act: c.act }); return { ok: true }; }
    if (c.type === 'fileInfo' && c.id) {
      const f = eps.get(String(c.id)) || sharedIds.get(String(c.id)); if (!f) return { ok: false };
      const isVid = /\.(mp4|mkv|mov|webm|avi)$/i.test(f.file);
      const file = (f.shot && isVid && phoneClip ? await phoneClip(f.file, !!c.small) : c.small && isVid ? await phoneSmall?.(f.file) : await phoneVersion?.(f.file)) || f.file; let st; try { st = fs.statSync(file); } catch { return { ok: false }; }
      if (st.size > 1024 ** 3) return { ok: false, msg: 'المقطع كبير (أكثر من ١ جيجا) يتحمّل من برا. حمّله وأنت على واي فاي البيت، أو حطه في OneDrive ☁️' };
      xfer.set(String(c.id) + (c.small ? ':s' : ''), file); log('phone: sending', path.basename(f.file), Math.round(st.size / 1048576) + 'MB');
      const ext = path.extname(file).toLowerCase();
      return { ok: true, size: st.size, sha: await fileSha(file, st), name: path.basename(f.file).replace(/\.[^.]+$/, '') + ext, mime: VID[ext] || IMG[ext] || 'application/octet-stream' };
    }
    if (c.type === 'dlCheck') { log('phone: download check', String(c.name || '').slice(0, 80), c.ok ? 'matches ✓' : 'DIFFERENT ✗', String(c.via || ''), String(c.ua || '').slice(0, 60)); return { ok: true }; }
    if (c.type === 'fileChunk' && c.id) {
      const file = xfer.get(String(c.id) + (c.small ? ':s' : '')); if (!file) return { ok: false };
      const off = Math.max(0, Number(c.off) || 0), len = Math.min(512 * 1024, Math.max(1, Number(c.len) || 0));
      const fd = await fs.promises.open(file, 'r'); try { const b = Buffer.alloc(len); const { bytesRead } = await fd.read(b, 0, len, off); return { ok: true, d: b.subarray(0, bytesRead).toString('base64') }; } finally { await fd.close(); }
    }
    if (c.type === 'toCloud' && c.ep) { const f = eps.get(String(c.ep)); if (!f) return { ok: false }; return (await shareFile?.(f.file)) || { ok: false }; }
    if (c.type === 'sharedDel' && c.id) { const f = sharedIds.get(String(c.id)); if (!f?.shared) return { ok: false }; return (await sharedDel?.(f.file)) || { ok: false }; }
    if (c.type === 'hideShow' && c.dir && (state.shows || []).some((x) => x.dir === c.dir)) { send({ type: 'hideShow', dir: String(c.dir) }); return { ok: true }; }
    if (c.type === 'dlClear') { try { steamClear?.(); } catch {} send({ type: 'dlClear' }); return { ok: true }; }
    if (c.type === 'fav' && c.id) { send({ type: 'fav', id: String(c.id), on: !!c.on }); return ({ ok: true }); }
    if (c.type === 'mixer') return (await mixer?.(c)) || { ok: false };
    if (c.type === 'deck') return { ok: true, deck: deckGet?.() || null };
    if (c.type === 'deckPress') return deckPress(c);
    if (c.type === 'deckSave' && c.deck && typeof c.deck === 'object') { try { const old = new Map((deckGet?.()?.pages || []).flatMap((p) => p.btns).map((b) => [b.id, b.img])); for (const p of c.deck.pages || []) for (const b of p.btns || []) if (b.img === '@') b.img = old.get(b.id) || ''; const d = deckSet?.(c.deck); log('deck saved from the phone'); return { ok: true, deck: d }; } catch (e) { return { ok: false, msg: e.message }; } }
    if (c.type === 'launch' && c.id) {
      // sites open inside the app: bring the window up so it shows, even if it was minimized or behind other windows
      const w = getWin(); if (w && !w.isDestroyed()) { try { if (w.isMinimized()) w.restore(); if (!w.isVisible()) w.show(); w.focus(); } catch {} }
      send({ type: 'launch', id: String(c.id) }); return ({ ok: true });
    }
    if (c.type === 'music') { // Spotify on the PC: what's playing, its cover, where it is in the song
      const r = await mediaAsk('get', 6000);
      if (!r || !r.ok || r.none) return { ok: true, running: false, vol: cfg.vol ?? null };
      return { ok: true, running: true, playing: !!r.playing, title: r.title || '', artist: r.artist || '', album: r.album || '', pos: Number(r.pos) || 0, dur: Number(r.dur) || 0, at: Number(r.updated) || Date.now(), art: await songArt(r.title, r.artist), vol: cfg.vol ?? null };
    }
    if (c.type === 'spPc') { // a playlist from the phone opens in Spotify on the PC
      if (!c.uri && !/^spotify:/.test((state.spl || [])[Number(c.i)]?.uri || '')) { send({ type: 'musicPlay', i: Number(c.i) }); return { ok: true }; }
      const x = c.uri && /^spotify:[a-z]+(:[\w]+)*$/.test(c.uri) ? { uri: c.uri, name: '💚' } : (state.spl || [])[Number(c.i)]; if (!x || !/^spotify:/.test(x.uri)) return { ok: false };
      if (state.musicApp === 'sb') { send({ type: 'musicPlay', uri: x.uri, name: x.name }); return { ok: true }; }
      if (state.spWeb && global.sbSpWeb) await global.sbSpWeb(x.uri); else await require('electron').shell.openExternal(x.uri).catch(() => {});
      send({ type: 'toast', msg: `📱 🎵 ${x.name}` }); return { ok: true };
    }
    if (c.type === 'spAdd') { // one or several Spotify links at once (kept on the PC, with real name + cover)
      const links = (Array.isArray(c.urls) ? c.urls : [c.url]).map((x) => String(x || '')).filter(Boolean);
      const items = []; let bad = 0;
      for (const link of links) {
        const m = link.match(/open\.spotify\.com\/(?:intl-\w+\/)?(playlist|album|artist|track|show|episode)\/(\w+)/) || link.match(/^spotify:(playlist|album|artist|track|show|episode):(\w+)/);
        if (!m) { bad++; continue; }
        const meta = await spMetaGet(`https://open.spotify.com/${m[1]}/${m[2]}`);
        items.push({ uri: `spotify:${m[1]}:${m[2]}`, name: (links.length === 1 && String(c.name || '').slice(0, 40)) || meta?.title || '🎵', icon: String(c.icon || '🎵').slice(0, 4) });
      }
      if (items.length) send({ type: 'spAdd', items });
      return { ok: items.length > 0, added: items.length, bad };
    }
    if (c.type === 'spDel') { send({ type: 'spDel', i: Number(c.i) }); return { ok: true }; }
    if (c.type === 'spMove') { send({ type: 'spMove', from: Number(c.from), to: Number(c.to) }); return { ok: true }; }
    // ======== YouTube music engine (full songs, free; the phone plays them, the PC resolves/searches) ========
    if (c.type === 'ytSearch') { // find songs by name (needs a free YouTube Data API key in settings)
      const q = String(c.q || '').trim(); if (!q) return { ok: true, items: [] };
      if (!cfg.ytKey) return { ok: false, needKey: true };
      try {
        const u = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=' + (c.max || 12) + '&q=' + encodeURIComponent(q) + '&key=' + cfg.ytKey;
        const j = await (await net.fetch(u)).json();
        if (j.error) { log('yt search: ' + (j.error.message || '').slice(0, 80)); return { ok: false, needKey: /key|quota|disabled/i.test(j.error.message || ''), msg: j.error.message }; }
        const items = (j.items || []).map((x) => ({ v: x.id.videoId, t: ytClean(x.snippet.title), a: x.snippet.channelTitle.replace(/ - Topic$/, ''), th: x.snippet.thumbnails?.medium?.url || ('https://i.ytimg.com/vi/' + x.id.videoId + '/mqdefault.jpg') })).filter((x) => x.v);
        return { ok: true, items };
      } catch (e) { return { ok: false, msg: String(e).slice(0, 80) }; }
    }
    if (c.type === 'ytImport') { // a YouTube video or playlist link -> tracks; or a line of song names (one per line)
      const text = String(c.text || '').trim(); if (!text) return { ok: true, items: [] };
      const lines = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      const pl = text.match(/[?&]list=([\w-]+)/);
      const vid = text.match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})/);
      try {
        if (pl) { // expand a playlist (needs the key)
          if (!cfg.ytKey) return { ok: false, needKey: true };
          let items = [], page = '', guard = 0;
          do {
            const u = 'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=' + pl[1] + (page ? '&pageToken=' + page : '') + '&key=' + cfg.ytKey;
            const j = await (await net.fetch(u)).json();
            if (j.error) return { ok: false, needKey: /key|quota|disabled/i.test(j.error.message || ''), msg: j.error.message };
            for (const x of j.items || []) { const v = x.snippet?.resourceId?.videoId; if (v && x.snippet.title !== 'Private video' && x.snippet.title !== 'Deleted video') items.push({ v, t: ytClean(x.snippet.title), a: (x.snippet.videoOwnerChannelTitle || '').replace(/ - Topic$/, ''), th: 'https://i.ytimg.com/vi/' + v + '/mqdefault.jpg' }); }
            page = j.nextPageToken || ''; guard++;
          } while (page && guard < 6);
          const title = await ytOembedTitle('https://www.youtube.com/playlist?list=' + pl[1]);
          return { ok: true, items, name: title };
        }
        if (vid && lines.length <= 1) { // a single video link, no key needed
          const o = await ytOembed('https://youtu.be/' + vid[1]);
          return { ok: true, items: [{ v: vid[1], t: ytClean(o?.title || vid[1]), a: (o?.author_name || '').replace(/ - Topic$/, ''), th: 'https://i.ytimg.com/vi/' + vid[1] + '/mqdefault.jpg' }] };
        }
        // otherwise treat each line as a song name to search (needs the key)
        if (!cfg.ytKey) return { ok: false, needKey: true, names: lines.length };
        const items = [];
        for (const name of lines.slice(0, 60)) {
          const u = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=1&q=' + encodeURIComponent(name) + '&key=' + cfg.ytKey;
          const j = await (await net.fetch(u)).json();
          if (j.error) return { ok: items.length > 0, items, needKey: /key|quota|disabled/i.test(j.error.message || ''), msg: j.error.message };
          const x = (j.items || [])[0]; if (x) items.push({ v: x.id.videoId, t: ytClean(x.snippet.title), a: x.snippet.channelTitle.replace(/ - Topic$/, ''), th: 'https://i.ytimg.com/vi/' + x.id.videoId + '/mqdefault.jpg' });
        }
        return { ok: true, items };
      } catch (e) { return { ok: false, msg: String(e).slice(0, 80) }; }
    }
    if (c.type === 'ytAdd') { send({ type: 'ytAdd', name: String(c.name || '').slice(0, 60), tracks: (c.tracks || []).slice(0, 500) }); return { ok: true }; }
    if (c.type === 'ytAddTracks') { send({ type: 'ytAddTracks', i: Number(c.i), tracks: (c.tracks || []).slice(0, 500) }); return { ok: true }; }
    if (c.type === 'ytRmTrack') { send({ type: 'ytRmTrack', i: Number(c.i), ti: Number(c.ti) }); return { ok: true }; }
    if (c.type === 'ytDel') { send({ type: 'ytDel', i: Number(c.i) }); return { ok: true }; }
    if (c.type === 'ytMove') { send({ type: 'ytMove', from: Number(c.from), to: Number(c.to) }); return { ok: true }; }
    if (c.type === 'ytRename') { send({ type: 'ytRename', i: Number(c.i), name: String(c.name || '').slice(0, 60) }); return { ok: true }; }
    if (c.type === 'ytPlayed') { send({ type: 'ytPlayed', v: String(c.v || ''), t: String(c.t || '').slice(0, 120), a: String(c.a || '').slice(0, 80), sec: Math.max(0, Math.min(1800, Number(c.sec) || 0)) }); return { ok: true }; }

    if (c.type === 'spFind') { // look for a song in Spotify on the PC
      const q = String(c.q || '').slice(0, 100).trim(); if (!q) return { ok: false };
      if (state.musicApp && state.musicApp !== 'spotify') { send({ type: 'musicFind', q }); return { ok: true }; }
      if (state.spWeb && global.sbSpWeb) await global.sbSpWeb('https://open.spotify.com/search/' + encodeURIComponent(q)); else await require('electron').shell.openExternal('spotify:search:' + encodeURIComponent(q)).catch(() => {});
      return { ok: true };
    }
    if (c.type === 'musicSeek') { const r = await mediaAsk('seek ' + Math.max(0, Number(c.t) || 0)); return { ok: !!r?.ok }; }
    if (c.type === 'musicOpen') { if (state.musicApp && state.musicApp !== 'spotify') { send({ type: 'musicOpen' }); return { ok: true }; } if (state.spWeb && global.sbSpWeb) await global.sbSpWeb('spotify:'); else await require('electron').shell.openExternal('spotify:').catch(() => {}); send({ type: 'toast', msg: '📱 🎵 فتحت سبوتيفاي' }); return { ok: true }; }
    if (c.type === 'media' && /^(playpause|next|prev)$/.test(c.key)) { await mediaKey(c.key); return ({ ok: true }); }
    if (c.type === 'volume') { const v = Math.max(0, Math.min(100, Math.round(Number(c.level) || 0))); cfg.vol = v; saveCfg(); const r = await setVolume(v, 'spotify'); if (r === 'none') await setVolume(v, 'master'); return ({ ok: true, vol: v }); }
    if (c.type === 'magnet' && /^magnet:\?/i.test(c.link || '')) { const r = await torAdd(c.link); send({ type: 'toast', msg: '📱 بدأ تحميل من الجوال' }); return (r || { ok: false }); }
    if (c.type === 'torDl' && c.id) { if (nightWait()) { const g = (state.lib || []).find((x) => x.id === String(c.id)); return nightAdd({ k: 'tor', id: String(c.id), name: g?.name || 'تورنت' }); } send({ type: 'torDl', id: String(c.id) }); return ({ ok: true }); }
    if (c.type === 'showPlay' && c.ep) { const f = eps.get(String(c.ep)); if (!f) return ({ ok: false }); send({ type: 'showPlay', dir: f.dir, file: f.file }); return ({ ok: true }); }
    if (c.type === 'epProg' && c.ep) { const f = eps.get(String(c.ep)); if (!f) return ({ ok: false }); send({ type: 'epProg', dir: f.dir, file: f.file, t: Number(c.t) || 0, d: Number(c.d) || 0 }); return ({ ok: true }); }
    return ({ ok: false, error: 'unknown', code: 400 });
  }

  // the phone's player asks for the video (and each piece of it) here; the PC fetches it with the headers the
  // video's server wants, and rewrites a .m3u8 list so every piece also comes through here
  const wvMedia = new Map();
  // one piece of the video from its server. Asked twice before giving up; "identity" because a squeezed answer with the
  // unsqueezed length left the phone waiting for bytes that never come
  async function wvFetch(m, target, range, signal) {
    let err;
    for (let i = 0; i < 2; i++) {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000), off = () => ac.abort();
      signal?.addEventListener('abort', off);
      try {
        const r = await fetch(target, { headers: { ...m.h, 'Accept-Encoding': 'identity', ...(range ? { Range: range } : {}) }, redirect: 'follow', signal: ac.signal });
        clearTimeout(t);
        if (r.status >= 500 && i === 0) { r.body?.cancel().catch(() => {}); continue; }
        r._stop = off; return r;
      } catch (e) { clearTimeout(t); err = e; if (signal?.aborted) break; }
    }
    throw err || new Error('no answer');
  }
  const isList = (ct, u) => /mpegurl/.test(ct) || /\.m3u8(\?|$)/i.test(u);
  async function wvProxy(req, res, tok, target) {
    const m = wvMedia.get(tok);
    if (!m || !/^https?:\/\//i.test(target || '')) { res.writeHead(404); return res.end(); }
    const gone = new AbortController(); res.on('close', () => gone.abort()); // the phone moved on: stop fetching
    let r; try { r = await wvFetch(m, target, req.headers.range, gone.signal); } catch (e) { if (!gone.signal.aborted) log('phone video fetch', e.message, target.slice(0, 80)); try { res.writeHead(504); res.end(); } catch {} return; }
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (r.ok && isList(ct, target)) {
      let txt; try { txt = await r.text(); } catch { try { res.writeHead(504); res.end(); } catch {} return; }
      const base = r.url || target;
      const via = (x) => { try { return `/wv/${tok}?k=${cfg.key}&u=${encodeURIComponent(new URL(x, base).href)}`; } catch { return x; } };
      const out = txt.split(/\r?\n/).map((l) => { const t = l.trim(); if (!t) return l; if (t.startsWith('#')) return l.replace(/URI="([^"]+)"/g, (_, x) => `URI="${via(x)}"`); return via(t); }).join('\n');
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      return res.end(out);
    }
    if (!r.ok) log('phone video: server said', r.status, target.slice(0, 80));
    const isFile = /\.(mp4|m4v)(\?|$)/i.test(target);
    const head = { 'Content-Type': isFile && !/^video\//.test(ct) ? 'video/mp4' : !ct || /^(image|text|application\/octet)/.test(ct) ? 'video/mp2t' : ct, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
    const packed = !/^(|identity)$/i.test(r.headers.get('content-encoding') || '');
    for (const k of ['content-length', 'content-range', 'accept-ranges']) { const v = r.headers.get(k); if (v && !(packed && k === 'content-length')) head[k] = v; }
    res.writeHead(r.status, head);
    if (!r.body) return res.end();
    const { Readable } = require('stream');
    const s = Readable.fromWeb(r.body);
    let last = Date.now(); s.on('data', () => { last = Date.now(); });
    const idle = setInterval(() => { if (res.writableNeedDrain) last = Date.now(); else if (Date.now() - last > 12000) { log('phone video: piece stopped halfway', target.slice(0, 80)); r._stop(); try { res.destroy(); } catch {} } }, 3000); // cut it, so the player asks again instead of waiting forever
    const end = () => clearInterval(idle);
    s.on('error', () => { end(); try { res.destroy(); } catch {} }); s.on('end', end); res.on('close', () => { end(); try { s.destroy(); } catch {} });
    s.pipe(res);
  }
  // the same piece as bytes, for the direct line to the phone (away from home)
  async function wvBytes(c) {
    const m = wvMedia.get(String(c.tok || '')), target = String(c.u || '').slice(0, 4000);
    if (!m || !/^https?:\/\//i.test(target)) return { ok: false, st: 404 };
    try {
      const r = await wvFetch(m, target, /^bytes=\d*-\d*$/.test(c.r || '') ? c.r : '', AbortSignal.timeout(40000));
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok) { r.body?.cancel().catch(() => {}); return { ok: false, st: r.status }; }
      if (c.r && r.status === 200 && Number(r.headers.get('content-length')) > 8e6) { r.body?.cancel().catch(() => {}); return { ok: false, st: 416 }; } // it won't give parts: never the whole film at once
      return { ok: true, st: r.status, tot: Number(/\/(\d+)$/.exec(r.headers.get('content-range') || '')?.[1]) || 0, url: r.url || target, list: isList(ct, target), buf: new Uint8Array(await r.arrayBuffer()) };
    } catch (e) { return { ok: false, st: 504, msg: e.message }; }
  }
  function start() {
    if (server) return true;
    server = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, 'http://x');
        // "is the PC there?" (also asked across addresses, so the phone can move to the fixed name)
        if (u.pathname === '/api/ping') return json(res, u.searchParams.get('k') === cfg.key ? { ok: true, host: host() } : { ok: false }, 200, { 'Access-Control-Allow-Origin': '*' });
        if (u.searchParams.get('k') !== cfg.key) { res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<meta name="viewport" content="width=device-width"><body style="font-family:system-ui;background:#0d0f14;color:#eee;padding:24px;text-align:center" dir="rtl"><h2>🔒 الرابط قديم</h2><p>صوّر الباركود من جديد: الإعدادات ← التحكم من الجوال</p><p dir="ltr">Old link: scan the QR again (Settings → Phone)</p></body>'); }
        if (u.pathname === '/manifest.json') { res.writeHead(200, { 'Content-Type': 'application/manifest+json' }); return res.end(JSON.stringify({ name: 'Silver Bullet', short_name: 'Silver Bullet', start_url: '/?k=' + cfg.key, display: 'standalone', background_color: '#0d0f14', theme_color: '#0d0f14' })); }
        // معرّب (Muarrib): يحوّلك لنسخة الجوال حقته (الخرائط والدليل) — لو مو شغال يقول لك
        if (u.pathname === '/muarrib') {
          try {
            const a = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA || '', 'Muarrib', 'api.json'), 'utf8'));
            const r = await fetch(`http://127.0.0.1:${a.port || 47800}/api/mobile`, { headers: { 'X-Muarrib-Token': a.token } });
            const j = await r.json();
            if (j && j.url) { res.writeHead(302, { Location: j.url }); return res.end(); }
          } catch {}
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          return res.end('<meta name="viewport" content="width=device-width"><body style="font-family:system-ui;background:#0d0f14;color:#eee;padding:24px;text-align:center" dir="rtl"><h2>معرّب مو شغال</h2><p>شغّله على الكمبيوتر وجرب مرة ثانية</p><p><a style="color:#7cc" href="javascript:history.back()">رجوع</a></p></body>');
        }
        if (u.pathname === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(page().replace('href="/manifest.json"', `href="/manifest.json?k=${cfg.key}"`)); }
        const ipOf = () => String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
        const wvm = /^\/wv\/(\w+)$/.exec(u.pathname);
        if (wvm) return wvProxy(req, res, wvm[1], u.searchParams.get('u'));
        if (u.pathname === '/api/state') return json(res, await api('state', { dev: { id: u.searchParams.get('d'), name: u.searchParams.get('n') } }, 'wifi', ipOf()));
        const im = /^\/img\/([\w-]+)$/.exec(u.pathname);
        if (im) { let src = imgs.get(im[1]); if (/^vthumb:/.test(src || '')) src = await videoFrame?.(src.slice(7)); return sendImg(res, src); }
        const ev = /^\/ep\/([\w-]+)$/.exec(u.pathname);
        if (ev) { const f = eps.get(ev[1]) || sharedIds.get(ev[1]); if (!f) { res.writeHead(404); return res.end(); } if (IMG[path.extname(f.file).toLowerCase()] && u.searchParams.get('dl') !== '1') return sendImg(res, f.file); return sendVideo(req, res, (f.shot && phoneClip && /\.(mp4|mkv|mov|webm|avi)$/i.test(f.file) ? await phoneClip(f.file, false) : await phoneVersion?.(f.file)) || f.file, u.searchParams.get('dl') === '1', f.file); }
        if (u.pathname === '/api/cmd' && req.method === 'POST') { const r = await api('cmd', await body(req), 'wifi', ipOf()); return json(res, r, r.code || 200); }
        res.writeHead(404); res.end();
      } catch (e) { log('remote error', e.message); try { json(res, { ok: false }, 500); } catch {} }
    });
    server.on('error', (e) => {
      // busy: the start-from-phone helper (asked to let go) or the copy that is still closing after a restart: try a few times
      // quickly, and then once a minute for as long as it takes (it used to give up after half a minute: no phone link until the next start)
      if (e.code === 'EADDRINUSE') { const n = start.retried = (start.retried || 0) + 1; server = null; http.get(`http://127.0.0.1:${PORT}/release?k=${cfg.key}`, (r) => r.resume()).on('error', () => {}); if (n === 7) log('phone remote: the address is still taken, trying every minute'); clearTimeout(start.t); start.t = setTimeout(start, n < 7 ? 1500 * n : 60000); return; }
      log('remote server failed', e.message); server = null;
    });
    server.listen(PORT, '0.0.0.0', () => { start.retried = 0; log('phone remote on', lanAddress(), PORT, host()); });
    return true;
  }
  function stop() { clearTimeout(start.t); try { server?.close(); } catch {} server = null; }
  const url = () => `http://${lanAddress() || 'localhost'}:${PORT}/?k=${cfg.key}`;
  // githack keeps an old copy of a branch link for hours, so the link names the commit that last changed the page
  let pageSha = cfg.pageSha || 'main';
  const refreshSha = () => net.fetch('https://api.github.com/repos/xkai7k/silver-bullet/commits?path=docs/remote.html&per_page=1', { headers: { 'User-Agent': 'SilverBullet' } })
    .then((r) => r.json()).then((j) => { const sha = j?.[0]?.sha; if (/^[0-9a-f]{40}$/.test(sha || '') && sha !== pageSha) { pageSha = cfg.pageSha = sha; saveCfg(); log('phone remote page', sha.slice(0, 7)); } }).catch(() => {});
  let shaAt = 0; const shaLook = (old) => { if (Date.now() - shaAt > old) { shaAt = Date.now(); refreshSha(); } }; setTimeout(() => shaLook(0), 15000); setInterval(() => shaLook(0), 12 * 3600e3); // (and when you open the link's window: see info)
  const netUrl = () => `https://raw.githack.com/xkai7k/silver-bullet/${pageSha}/docs/remote.html#k=${cfg.key}`;
  const info = () => (cfg.on && shaLook(5 * 60000), { on: !!cfg.on, url: url(), fixed: `http://${host()}:${PORT}/?k=${cfg.key}`, qr: cfg.on ? qrSvgOf(url()) : '', net: !!cfg.net, ntfyOn: !!cfg.ntfyOn, ntfy: cfg.ntfy || '', pinSet: !!cfg.pinHash, ytKeySet: !!cfg.ytKey, devices: devList(), key: cfg.key, netUrl: netUrl(), netQr: cfg.on && cfg.net ? qrSvgOf(netUrl()) : '' });

  ipcMain.handle('deck:test', (_e, id) => deckPress({ id }).catch((e) => ({ ok: false, msg: e.message }))); // ▶ try a button from the editor on the PC
  ipcMain.handle('remote:bytes', (_e, c) => (cfg.on && cfg.net ? wvBytes(c || {}) : { ok: false }));
  ipcMain.handle('remote:call', (_e, kind, c) => (!(cfg.on && cfg.net) ? { ok: false, error: 'off' } : kind === 'img' ? thumb(imgs.get(String(c?.id || '')) || ((f) => (f && IMG[path.extname(f.file).toLowerCase()] ? f.file : null))(eps.get(String(c?.id || '')))) : api(kind === 'state' ? 'state' : 'cmd', c)));
  // a small JPEG of a picture, as text (the relay carries text only); kept so the next phone gets it at once
  const thumbs = new Map();
  async function thumb(src) {
    if (/^vthumb:/.test(src || '')) src = await videoFrame?.(src.slice(7)); // a clip: a frame from it
    if (!src) return { ok: false };
    if (thumbs.has(src)) return { ok: true, d: thumbs.get(src) };
    try {
      let buf;
      if (/^data:image\//i.test(src)) { const m = /^data:[^;,]+(;base64)?,(.*)$/s.exec(src); buf = m[1] ? Buffer.from(m[2], 'base64') : Buffer.from(decodeURIComponent(m[2])); }
      else if (/^https?:\/\//i.test(src)) buf = (await webPic(src)).buf;
      else { let p = src; if (/^file:/i.test(p)) p = decodeURIComponent(p.replace(/^file:\/*/i, '')).replace(/\//g, '\\'); else if (!path.isAbsolute(p)) p = path.join(__dirname, p.replace(/^\.?[\\/]/, '')); buf = fs.readFileSync(p); }
      const { nativeImage } = require('electron');
      let im = nativeImage.createFromBuffer(buf);
      if (im.isEmpty()) return { ok: false };
      const sz = im.getSize(); if (sz.width > 400) im = im.resize({ width: 400, quality: 'best' });
      const d = 'data:image/jpeg;base64,' + im.toJPEG(82).toString('base64'); // sharp enough for a tablet tile
      if (thumbs.size > 500) thumbs.clear();
      thumbs.set(src, d);
      return { ok: true, d };
    } catch (e) { return { ok: false }; }
  }
  ipcMain.handle('remote:net', (_e, on) => { cfg.net = !!on; saveCfg(); return info(); });
  // the song's cover: Windows' own picture is too big to send every few seconds, so the public iTunes catalogue (kept)
  const artMemo = new Map();
  async function songArt(title, artist) {
    const k = `${title}|${artist}`; if (artMemo.has(k)) return artMemo.get(k);
    let url = '';
    try {
      const q = encodeURIComponent(`${artist || ''} ${title || ''}`.replace(/\(.*?\)|\[.*?\]|feat\..*$/gi, '').trim());
      const j = await (await net.fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=1`)).json();
      url = (j.results || [])[0]?.artworkUrl100?.replace('100x100bb', '600x600bb') || '';
    } catch {}
    if (artMemo.size > 200) artMemo.clear();
    artMemo.set(k, url); return url;
  }
  // a note on the phone when a download finishes: the free ntfy app, following a secret topic only this PC knows
  ipcMain.handle('remote:ytkey', (_e, k) => { cfg.ytKey = String(k || '').trim(); saveCfg(); return { ok: true, set: !!cfg.ytKey }; });
  ipcMain.handle('remote:ntfy', (_e, on) => { if (on && !cfg.ntfy) cfg.ntfy = 'sb-' + crypto.randomBytes(10).toString('hex'); cfg.ntfyOn = !!on; saveCfg(); if (on) notifyPhone('🔔 Silver Bullet', 'التنبيهات شغّالة: بيوصلك هنا لما يخلص أي تحميل'); return info(); });
  function notifyPhone(title, message) {
    if (!cfg.ntfyOn || !cfg.ntfy) return;
    net.fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: cfg.ntfy, title: String(title).slice(0, 120), message: String(message).slice(0, 500) }) })
      .then((r) => log('phone note', r.status)).catch((e) => log('phone note failed', e.message));
  }
  ipcMain.handle('remote:set', (_e, on) => { cfg.on = !!on; saveCfg(); if (on) start(); else stop(); try { wakeHelper?.(!!on, cfg.key, PORT); } catch {} return info(); });
  ipcMain.handle('remote:info', () => info());
  ipcMain.handle('remote:newkey', () => { // "🚫 اطرد كل الأجهزة": every old link (and every phone on it) stops working at once
    cfg.key = newKey(); cfg.devices = {}; saveCfg(); pinFails = 0; pinLockUntil = 0;
    if (cfg.on) try { wakeHelper?.(false); setTimeout(() => wakeHelper?.(true, cfg.key, PORT), 1500); } catch {}
    log('phone remote: new link, all devices out');
    notifyPhone('🔗 رابط الجوال تغيّر', 'افتح البرنامج وصوّر الباركود من جديد: الإعدادات ← التحكم من الجوال'); // (never the link itself: alerts go through a public server)
    return info();
  });
  // clean "Official Video", "(Lyrics)" etc. off YouTube titles for a tidy track name
  function ytClean(t) { return String(t || '').replace(/\((?:official|lyric|audio|visuali[sz]er|hd|hq|mv|m\/v|4k|explicit|music\s*video)[^)]*\)/gi, '').replace(/\[(?:official|lyric|audio|visuali[sz]er|hd|hq|mv|4k|explicit)[^\]]*\]/gi, '').replace(/\b(official\s*(music\s*)?video|official\s*audio|lyrics?\s*video|visuali[sz]er)\b/gi, '').replace(/\s{2,}/g, ' ').replace(/\s*[-–|]\s*$/, '').trim() || String(t || ''); }
  async function ytOembed(url) { try { return await (await net.fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url))).json(); } catch { return null; } }
  async function ytOembedTitle(url) { const o = await ytOembed(url); return o?.title ? String(o.title).slice(0, 60) : ''; }
  const spMeta = new Map(); // uri -> { img, title } from open.spotify.com/oembed
  async function spMetaGet(url) {
    if (spMeta.has(url)) return spMeta.get(url);
    spMeta.set(url, null);
    try { const j = await (await net.fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(url))).json(); spMeta.set(url, { img: j.thumbnail_url || '', title: j.title || '' }); } catch { spMeta.delete(url); }
    return spMeta.get(url);
  }
  ipcMain.on('remote:state', (_e, s) => {
    if (!s || !Array.isArray(s.games)) return;
    for (const x of s.spl || []) { const m = spMeta.get(x.url); if (m) x.img = m.img; else if (!spMeta.has(x.url) && !/collection/.test(x.url)) spMetaGet(x.url); }
    // pictures and episodes become short ids; the phone only ever sees the ids
    const ni = new Map(), ne = new Map();
    const pic = (src) => { if (!src) return ''; const id = hid(src); ni.set(id, src); return id; };
    const web = (src) => (/^https?:\/\//i.test(src || '') ? src : '');
    for (const list of [s.games, s.lib || [], s.watch || []]) for (const g of list) { g.pic = pic(g.img); g.web = web(g.img); delete g.img; }
    for (const sh of s.shows || []) {
      sh.pic = pic(sh.poster); delete sh.poster;
      for (const e of sh.eps || []) { const id = hid(e.file); ne.set(id, { file: e.file, dir: sh.dir }); e.id = id; e.ext = path.extname(e.file).slice(1).toLowerCase(); delete e.file; }
      sh.dir = hid(sh.dir);
    }
    for (const x of s.shots || []) { const id = hid(x.file); ne.set(id, { file: x.file, shot: true }); x.id = id; x.name = path.basename(x.file); x.src = /kairos|لقطات الألعاب/i.test(x.file) ? 'kairos' : ''; x.pic = pic(x.video ? 'vthumb:' + x.file : x.file); if (x.video) x.dur = clipMeta?.(x.file)?.dur || 0; delete x.file; }
    // a page on the phone drawn a moment ago still asks for the ids it has: the old ones keep working
    for (const [k, v] of imgs) if (!ni.has(k) && ni.size < 4000) ni.set(k, v);
    imgs = ni; eps = ne; state = s;
  });
  if (cfg.on && oldKey) { try { wakeHelper?.(false); } catch {} setTimeout(() => notifyPhone('🔗 رابط الجوال تغيّر', 'صار أأمن. افتح البرنامج وصوّر الباركود من جديد: الإعدادات ← التحكم من الجوال'), 9000); } // (the helper that runs still has the old key)
  if (cfg.on) { start(); setTimeout(() => { try { wakeHelper?.(true, cfg.key, PORT); } catch {} }, 20000); }

  return { start, stop, notifyPhone, lastUse: () => lastUse };
};

// the page itself (also saved as docs/remote.html for the "from anywhere" link, with relay = true)
function page(relay = false) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Silver Bullet"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="theme-color" content="#0e1116"><link rel="apple-touch-icon" href="https://raw.githubusercontent.com/xkai7k/silver-bullet/main/assets/icon.png"><link rel="icon" href="https://raw.githubusercontent.com/xkai7k/silver-bullet/main/assets/icon.png">
<meta name="theme-color" content="#0d0f14"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.json"><title>Silver Bullet</title><style>
:root{--bg:#0d0f14;--card:#171a22;--line:#262b37;--text:#eef1f6;--dim:#a7afbd;--acc:#e8c26a}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}[hidden]{display:none!important}html,body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,system-ui,"Segoe UI",Tahoma,sans-serif}
header{position:sticky;top:0;z-index:8;background:#0d0f14ee;backdrop-filter:blur(10px);padding:calc(12px + env(safe-area-inset-top)) 16px 8px}
h1{margin:0;font-size:20px;display:flex;align-items:center;gap:8px}h1 small{color:var(--dim);font-weight:400;font-size:13px}
.tabs{display:flex;gap:6px;margin-top:10px;overflow-x:auto;scrollbar-width:none}.tabs button{flex:1 0 auto;padding:10px 12px;border-radius:12px;border:0;background:var(--card);color:var(--text);font:inherit;font-weight:700;font-size:14px}.tabs button.on{background:var(--acc);color:#1a1408}
.sub{display:flex;gap:6px;margin:4px 0 0}.sub button{padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--text);font:inherit;font-size:13px}.sub button.on{border-color:var(--acc);color:var(--acc)}
main{padding:12px 16px calc(40px + env(safe-area-inset-bottom));max-width:1100px;margin:0 auto}header>*{max-width:1100px;margin-left:auto;margin-right:auto}@media(min-width:700px){.pcb{grid-template-columns:repeat(4,1fr)}}input{width:100%;padding:12px;border-radius:12px;border:1px solid var(--line);background:#0f1218;color:var(--text);font:inherit;font-size:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(96px,27vw,168px),1fr));gap:clamp(8px,1.6vw,14px);margin-top:12px}
.g{position:relative;isolation:isolate;border:0;padding:0;border-radius:12px;overflow:hidden;aspect-ratio:3/4;background:linear-gradient(160deg,hsl(var(--h,220) 30% 26%),#141820);color:#fff;font:inherit;text-align:center}
.g.wide{aspect-ratio:16/10}.g img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.g.hasbg::before{content:'';position:absolute;inset:-20px;background:var(--bg) center/cover;filter:blur(18px) brightness(.55)}.g img.fit{object-fit:contain;padding:12% 10% 26%;filter:drop-shadow(0 4px 10px #0009)}.g img.fitb{object-fit:contain;padding:4% 4% 18%;filter:drop-shadow(0 4px 12px #000a)}.g span,.g em{z-index:2}.g .ini{z-index:0}.g.has .ini{display:none}.g .ini{position:absolute;inset:0;display:grid;place-items:center;font-size:34px;font-weight:800;opacity:.5}
.g span{position:absolute;inset:auto 0 0;padding:18px 6px 6px;font-size:clamp(11px,1.1vw + 7px,14px);font-weight:700;background:linear-gradient(transparent,rgba(0,0,0,.88));unicode-bidi:plaintext}
.g em{position:absolute;top:6px;inset-inline-start:6px;font-style:normal;font-size:11px;padding:2px 7px;border-radius:999px;background:rgba(0,0,0,.6)}
.g.go{outline:3px solid var(--acc)}.card{background:var(--card);border-radius:16px;padding:16px;margin-top:12px}
.now b{display:block;font-size:18px}.now small{color:var(--dim)}.ctrl{display:flex;justify-content:center;gap:16px;margin:14px 0}
.ctrl button{width:62px;height:62px;border-radius:50%;border:0;background:#222735;color:#fff;font-size:22px}.ctrl .pp{background:#1ed760;color:#000;width:72px;height:72px}
input[type=range]{padding:0;height:34px;accent-color:#1ed760;border:0;background:none}.row{display:flex;gap:8px;flex-wrap:wrap}.row>button:not(.opt):not(.sw):not(.gh),.btn{padding:11px 14px;border-radius:12px;border:0;background:var(--acc);color:#1a1408;font:inherit;font-weight:800;text-decoration:none;display:inline-block}
.btn.gh{background:#222735;color:var(--text)}
.sp{padding:4px 0 96px}.sp svg{display:block}
.sp-top{display:flex;align-items:center;justify-content:space-between;margin:4px 2px 14px}.sp-hi{font-size:25px;font-weight:800;margin:0;letter-spacing:-.01em}
.sp-ico{background:none;border:0;color:var(--text);width:40px;height:40px;padding:8px}.sp-ico svg{width:24px;height:24px}
.sp-search{display:flex;align-items:center;gap:8px;background:#fff;color:#121212;border-radius:8px;padding:4px 4px 4px 10px}.sp-search>svg{width:22px;height:22px;flex:none;margin-inline-start:4px}
.sp-search input{flex:1;min-width:0;border:0;background:none;font-weight:600;font-size:15px;font-family:inherit;color:#121212;outline:0;padding:9px 0}.sp-search input::placeholder{color:#535353}
.sp-search button{border:0;border-radius:6px;background:#121212;color:#fff;padding:8px 10px;font-size:15px}
.sp-h{font-size:21px;font-weight:800;margin:24px 2px 12px}
.sp-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sp-tile{display:flex;align-items:center;gap:10px;background:#ffffff1a;border-radius:6px;overflow:hidden;height:58px;border:0;color:#fff;font-weight:700;font-size:13.5px;font-family:inherit;text-align:start;padding:0;transition:background .15s,transform .1s}
.sp-tile:active{transform:scale(.97);background:#ffffff2e}.sp-tile i{width:58px;height:58px;display:grid;place-items:center;font-size:24px;font-style:normal;flex:none;box-shadow:0 4px 12px #0006}
.sp-tile b{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;padding-inline-end:8px;line-height:1.3}
.sp-off{background:#ffffff14;border-radius:10px;padding:16px;margin-top:14px;display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.sp-pill{border:0;border-radius:999px;background:#1ed760;color:#000;font-weight:800;font-size:15px;font-family:inherit;padding:12px 22px}
.sp-link{display:block;text-align:center;margin-top:22px;color:var(--dim);font-size:13px;text-decoration:underline}
.sp-now.sp-ph{background:linear-gradient(180deg,var(--phc,#2a6b47) 0%,color-mix(in srgb,var(--phc,#2a6b47) 30%,#121212) 50%,#121212 90%)}.sp-pht{font-size:24px;font-weight:800;margin:14px 2px 12px}.sp-phw{flex:1;position:relative;min-height:0}.sp-phw iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px;background:#000;box-shadow:0 18px 50px #0009}.sp-ph .sp-hint{margin:10px 2px 0;font-size:12px}
.sp-phm{background:color-mix(in srgb,var(--phc,#2a6b47) 75%,#000)}.sp-phi{width:42px;height:42px;border-radius:4px;display:grid;place-items:center;font-size:22px;flex:none}
body.sp-phone #bats{display:none}
.sp-mini{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:5;display:flex;align-items:center;gap:10px;padding:8px 8px 10px;border-radius:8px;background:color-mix(in srgb,var(--spc,#535353) 75%,#000);box-shadow:0 8px 28px #000b;overflow:hidden;transition:background .6s}
.sp-mini[hidden]{display:none}.sp-mini img{width:42px;height:42px;border-radius:4px;object-fit:cover;background:#282828;flex:none}
.sp-mini div{flex:1;min-width:0}.sp-mini b,.sp-mini small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-mini b{font-size:14px}.sp-mini small{color:#ffffffb3;font-size:12.5px}
.sp-mini button{background:none;border:0;color:#fff;width:42px;height:42px;padding:8px;flex:none}.sp-mini button svg{fill:#fff;width:26px;height:26px}
.sp-mp{position:absolute;left:10px;right:10px;bottom:3px;height:2px;background:#ffffff40;border-radius:2px;direction:ltr}.sp-mp i{display:block;height:100%;background:#fff;width:0;border-radius:2px}
.sp-now{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;gap:6px;padding:calc(8px + env(safe-area-inset-top)) 24px calc(20px + env(safe-area-inset-bottom));background:linear-gradient(180deg,var(--spc,#535353) 0%,color-mix(in srgb,var(--spc,#535353) 35%,#121212) 45%,#121212 85%);color:#fff;transition:background .8s;overflow:hidden}
.sp-now[hidden]{display:none}body.sp-focus{overflow:hidden}
.sp-nt{display:flex;align-items:center;justify-content:space-between;text-align:center}.sp-nt small{display:block;font-size:10.5px;letter-spacing:.1em;color:#ffffffb3;text-transform:uppercase}.sp-nt b{font-size:13px}
.sp-nt button{background:none;border:0;color:#fff;width:40px;height:40px;padding:6px}.sp-nt svg{width:28px;height:28px}
.sp-artw{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;padding:18px 0}
.sp-art{width:100%;max-width:min(420px,52vh);aspect-ratio:1;object-fit:cover;border-radius:8px;box-shadow:0 22px 60px #000a;background:#282828;transition:transform .35s}
.sp-now.paused .sp-art{transform:scale(.9)}
.sp-meta b{display:block;font-size:23px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-meta small{display:block;font-size:16px;color:#ffffffb3;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-prog{margin-top:14px}
input.sp-r{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:2px;background:linear-gradient(to right,#fff var(--p,0%),#ffffff4d var(--p,0%));outline:0;margin:8px 0}
input.sp-r::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;border-radius:50%;background:#fff;box-shadow:0 2px 6px #0008}
input.sp-r::-moz-range-thumb{width:13px;height:13px;border:0;border-radius:50%;background:#fff}
.sp-now:not(.drag) input#musSeek:active{background:linear-gradient(to right,#1ed760 var(--p,0%),#ffffff4d var(--p,0%))}
.sp-times{display:flex;justify-content:space-between;font-size:11.5px;color:#ffffffb3;font-variant-numeric:tabular-nums}
.sp-ctl{display:flex;align-items:center;justify-content:space-between;direction:ltr;margin:10px 18px}
.sp-ctl button{background:none;border:0;color:#fff;padding:6px}.sp-ctl svg{width:36px;height:36px;fill:#fff}
.sp-ctl button:active{transform:scale(.92)}
.sp-ctl .sp-pp{width:70px;height:70px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 8px 22px #0007}.sp-ctl .sp-pp svg{fill:#000;width:32px;height:32px}
.sp-vol{display:flex;align-items:center;gap:12px;color:#ffffffb3;margin-top:6px}.sp-vol svg{width:20px;height:20px;fill:currentColor;flex:none}
.sp-dev{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;color:#1ed760;font-size:13.5px;font-weight:700;min-height:20px}
.sp-dev .lo{color:#ff8a8a}
/* ===== YouTube music player (phone/iPad) ===== */
#music{color:#fff}
.ymx{padding:calc(10px + env(safe-area-inset-top)) 16px 150px;max-width:760px;margin:0 auto}
body.ym-open #music{position:fixed;inset:0;z-index:40;background:#0b0d10;overflow-y:auto;-webkit-overflow-scrolling:touch}
body.ym-open header,body.ym-open #fix,body.ym-open #inst,body.ym-open #bats,body.ym-open .tabs{display:none!important}
.yp{display:none}
body.ym-open[data-yp="home"] .yp-home,body.ym-open[data-yp="search"] .yp-search,body.ym-open[data-yp="lib"] .yp-lib{display:block}
.ym-top{display:flex;align-items:center;justify-content:space-between;margin:2px 0 16px}
.ym-top h2{font-size:26px;font-weight:800;margin:0;letter-spacing:-.01em}
.ym-ic{background:none;border:0;color:#fff;width:42px;height:42px;padding:9px}.ym-ic svg{width:100%;height:100%;fill:currentColor}
.ym-h2{font-size:24px;font-weight:800;margin:4px 0 14px}
.ym-quick{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.ym-quick{flex-wrap:wrap}.ym-pill.ym-brv{background:#2a2a2a;color:#fff}.ym-pill.ym-brv[aria-checked=true]{background:#fb542b;color:#1a0700}#ymBrvH{margin:8px 0 0}#ymBrvN{display:block;margin:14px auto 0;min-height:44px}
.ym-pill{border:0;border-radius:999px;background:#1db954;color:#06140b;font-weight:800;font-size:14px;padding:11px 20px}
.ym-week{color:#9aa3b2;font-size:13px}
.ym-h{font-size:21px;font-weight:800;margin:22px 2px 12px}
.ym-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(min-width:560px){.ym-grid{grid-template-columns:1fr 1fr 1fr}}
.ym-tile{position:relative;display:flex;align-items:center;gap:10px;background:#ffffff14;border:0;border-radius:8px;overflow:hidden;height:60px;color:#fff;font-weight:700;font-size:13.5px;text-align:start;padding:0;transition:background .15s,transform .1s}
.ym-tile:active{transform:scale(.97);background:#ffffff26}
.ym-tile i{width:60px;height:60px;flex:none;background:#282828 center/cover;display:grid;place-items:center;font-size:24px;font-style:normal}
.ym-tile b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding-inline-end:26px;line-height:1.25}
.ym-tile.add i{background:#ffffff14;color:#9aa3b2;font-size:26px}
.ym-rec{display:flex;gap:14px;overflow-x:auto;scrollbar-width:none;padding-bottom:4px}.ym-rec::-webkit-scrollbar{display:none}
.ym-rc{flex:none;width:130px;background:none;border:0;color:#fff;text-align:start;padding:0}
.ym-rc img{width:130px;height:130px;border-radius:8px;object-fit:cover;background:#282828;box-shadow:0 6px 18px #0007}
.ym-rc b,.ym-rc small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:6px;font-size:13px}.ym-rc small{margin-top:1px;color:#9aa3b2;font-size:12px}
.ym-sb{display:flex;align-items:center;gap:8px;background:#fff;color:#121212;border-radius:8px;padding:4px 6px 4px 12px}
.ym-sb svg{width:22px;height:22px;flex:none}.ym-sb input{flex:1;min-width:0;border:0;background:none;outline:0;font:600 15px inherit;color:#121212;padding:10px 0}.ym-sb input::placeholder{color:#555}
.ym-sb button{border:0;border-radius:6px;background:#121212;color:#fff;padding:9px 12px;font-size:15px}
.ym-hint{color:#9aa3b2;font-size:13px;line-height:1.6;margin:10px 2px}
.ym-track{display:flex;align-items:center;gap:12px;padding:8px 2px;border-radius:8px;width:100%;background:none;border:0;color:#fff;text-align:start;font-family:inherit}
.ym-track:active{background:#ffffff14}
.ym-track img{width:52px;height:52px;border-radius:5px;object-fit:cover;background:#282828;flex:none}
.ym-track .tk{flex:1;min-width:0}.ym-track b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}.ym-track small{display:block;color:#9aa3b2;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ym-track.on b{color:#1db954}
.ym-tadd,.ym-trm{background:none;border:0;color:#9aa3b2;font-size:20px;padding:6px 8px;flex:none}
.ym-nav{display:none}
body.ym-open .ym-nav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:45;justify-content:space-around;padding:8px 0 calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#0b0d1000,#0b0d10f2 35%,#0b0d10)}
.ym-nav button{background:none;border:0;color:#8891a0;display:flex;flex-direction:column;align-items:center;gap:3px;font-family:inherit;padding:4px 20px}
.ym-nav svg{width:25px;height:25px;fill:currentColor}.ym-nav small{font-size:11px;font-weight:600}.ym-nav button.on{color:#fff}
.ym-mini{position:fixed;left:8px;right:8px;bottom:calc(64px + env(safe-area-inset-bottom));z-index:46;display:flex;align-items:center;gap:10px;padding:8px;border-radius:9px;background:#282828f5;box-shadow:0 10px 30px #000a;overflow:hidden}
.ym-mini[hidden]{display:none}
.ym-mini img{width:44px;height:44px;border-radius:5px;object-fit:cover;background:#111;flex:none}
.ym-mini div{flex:1;min-width:0}.ym-mini b,.ym-mini small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ym-mini b{font-size:14px}.ym-mini small{color:#ffffffb0;font-size:12.5px}
.ym-mini button{background:none;border:0;color:#fff;width:44px;height:44px;padding:9px;flex:none}.ym-mini button svg{fill:#fff;width:100%;height:100%}
.ym-mp{position:absolute;left:8px;right:8px;bottom:2px;height:2px;background:#ffffff33;border-radius:2px}.ym-mp i{display:block;height:100%;width:0;background:#1db954;border-radius:2px}
.ym-now{position:fixed;inset:0;z-index:55;display:flex;flex-direction:column;padding:calc(8px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom));background:linear-gradient(180deg,var(--yc,#333) 0%,#0b0d10 62%);color:#fff}
.ym-now[hidden]{display:none}
.ym-nbar{display:flex;align-items:center;justify-content:space-between;text-align:center;gap:10px}
.ym-nbar button{background:none;border:0;color:#fff;width:40px;height:40px;padding:7px;flex:none}.ym-nbar svg{width:100%;height:100%}
.ym-ncap{flex:1;min-width:0}.ym-ncap small{display:block;font-size:10.5px;letter-spacing:.12em;color:#ffffffb0;text-transform:uppercase}.ym-ncap b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.ym-art{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;padding:16px 0}
#ytpSlot{width:100%;max-width:min(460px,70vw);aspect-ratio:16/10;border-radius:14px;background:#000;box-shadow:0 22px 60px #000b}
#wvp{scroll-margin-top:118px}#wvp a:not(.btn){color:#e8c26a}
#watch .wmore{display:flex;flex-wrap:wrap;gap:6px;padding:0 0 12px;border-bottom:1px solid #ffffff12;margin-top:-4px}
#ytpBox{position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;overflow:hidden;z-index:-1;pointer-events:none}
#ytpBox.big{opacity:1;z-index:56;border-radius:14px}
#ytp,#ytp iframe{width:100%;height:100%;border:0;display:block}
.ym-meta{text-align:start}.ym-meta b{display:block;font-size:22px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ym-meta small{display:block;font-size:15px;color:#ffffffb0;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ym-prog{margin-top:14px}
input#ymSeek,input#ymMiBar{-webkit-appearance:none;appearance:none}
input#ymSeek{width:100%;height:4px;border-radius:2px;background:linear-gradient(to right,#fff var(--p,0%),#ffffff40 var(--p,0%));outline:0;margin:6px 0}
input#ymSeek::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;border-radius:50%;background:#fff}
input#ymSeek::-moz-range-thumb{width:13px;height:13px;border:0;border-radius:50%;background:#fff}
.ym-times{display:flex;justify-content:space-between;font-size:11.5px;color:#ffffffb0;font-variant-numeric:tabular-nums}
.ym-ctl{display:flex;align-items:center;justify-content:space-between;margin:14px 6px 2px}
.ym-ctl button{background:none;border:0;color:#fff;padding:6px}.ym-ctl svg{width:34px;height:34px;fill:#fff}
.ym-ctl button:active{transform:scale(.9)}
.ym-ctl .ym-pp{width:68px;height:68px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 8px 22px #0007}.ym-ctl .ym-pp svg{fill:#000;width:30px;height:30px}
.ym-tog{position:relative;opacity:.65}.ym-tog svg{width:26px;height:26px;fill:none;stroke:#fff}.ym-tog.on{opacity:1}.ym-tog.on svg{stroke:#1db954}
.ym-tog.on::after{content:'';position:absolute;left:50%;bottom:-2px;width:4px;height:4px;border-radius:50%;background:#1db954;transform:translateX(-50%)}
.ym-one{position:absolute;top:2px;right:4px;font-size:10px;font-weight:800;color:#1db954;display:none}
.ym-tog.one .ym-one{display:block}
.ym-pp svg{pointer-events:none}
.ym-sheet{position:fixed;inset:0;z-index:60;background:#000a;display:flex;align-items:flex-end}.ym-sheet[hidden]{display:none}
.ym-sh{width:100%;max-height:86vh;overflow-y:auto;background:#1c1c1e;border-radius:16px 16px 0 0;padding:10px 14px calc(16px + env(safe-area-inset-bottom));animation:ymUp .22s ease-out}
@keyframes ymUp{from{transform:translateY(100%)}to{transform:none}}
.ym-shh{display:flex;align-items:center;justify-content:space-between;margin:6px 2px 12px}.ym-shh b{font-size:17px;font-weight:800}
.ym-x2{background:none;border:0;color:#9aa3b2;font-size:20px;padding:4px 8px}
.ym-in{width:100%;box-sizing:border-box;margin:6px 0;padding:12px;border-radius:9px;border:1px solid #ffffff26;background:#111;color:#fff;font-size:15px;font-family:inherit}
.ym-ta{min-height:110px;resize:vertical;line-height:1.7}
.ym-pill2{border:0;border-radius:999px;background:#1db954;color:#06140b;font-weight:800;font-size:15px;padding:11px 22px}.ym-pill2.gh{background:#ffffff1f;color:#fff}.ym-pill2.big{width:100%;margin-top:8px;padding:14px}
.ym-dhead{display:flex;gap:14px;margin-bottom:10px}.ym-dhead img{width:96px;height:96px;border-radius:10px;object-fit:cover;background:#282828;flex:none}
.ym-dhead h3{margin:2px 0 2px;font-size:19px}.ym-dhead small{color:#9aa3b2;font-size:13px}
.ym-dbtns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.ym-stats .stat-big{display:flex;gap:10px;margin:4px 0 16px}
.stat-card{flex:1;background:#ffffff12;border-radius:12px;padding:14px;text-align:center}.stat-card b{display:block;font-size:26px;font-weight:800;color:#1db954}.stat-card small{color:#9aa3b2;font-size:12px}
.ym-stats h4{margin:16px 2px 8px;font-size:15px;color:#cfd4dc}
.sp-topb{display:flex;gap:2px}.sp-appx{display:none}.p-only{display:none}
body.sp-app header,body.sp-app #fix,body.sp-app #inst,body.sp-app #bats{display:none!important}body.sp-app main{padding-top:calc(10px + env(safe-area-inset-top))}
html:has(body.sp-app),body.sp-app{background:#121212;min-height:100vh}body.sp-app .sp{padding-bottom:150px}body.sp-app .sp-appb{display:none}body.sp-app .sp-appx{display:block}
body.sp-app[data-pn="home"] .p-search:not(.p-home),body.sp-app[data-pn="home"] .p-lib:not(.p-home),body.sp-app[data-pn="search"] .p-home:not(.p-search),body.sp-app[data-pn="search"] .p-lib:not(.p-search),body.sp-app[data-pn="lib"] .p-home:not(.p-lib),body.sp-app[data-pn="lib"] .p-search:not(.p-lib){display:none!important}
body.sp-app[data-pn="search"] .p-search.p-only,body.sp-app[data-pn="lib"] .p-lib.p-only{display:block}body.sp-app[data-pn="lib"] .sp-libl{display:flex}body.sp-app[data-pn="search"] .sp-search{margin-top:6px}
.sp-nav{display:none}body.sp-app .sp-nav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:6;justify-content:space-around;padding:8px 0 calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#12121200,#121212f2 30%,#121212)}
.sp-nav button{background:none;border:0;color:#ffffffa6;display:flex;flex-direction:column;align-items:center;gap:3px;font-family:inherit;padding:4px 18px}.sp-nav svg{width:26px;height:26px;fill:currentColor}.sp-nav small{font-size:11px;font-weight:600}.sp-nav button.on{color:#fff}
body.sp-app .sp-mini{bottom:calc(66px + env(safe-area-inset-bottom))}
.sp-libl{flex-direction:column;gap:4px;margin-top:10px}.sp-lr{display:flex;align-items:center;gap:12px;background:none;border:0;color:#fff;padding:6px 2px;text-align:start;font-family:inherit;width:100%;border-radius:8px}.sp-lr:active{background:#ffffff14}.sp-lr i{width:60px;height:60px;border-radius:6px;display:grid;place-items:center;font-size:26px;font-style:normal;flex:none}.sp-lr.liked i{border-radius:6px}.sp-lr div{flex:1;min-width:0}.sp-lr b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-lr small{color:#ffffffa6;font-size:13px}.sp-lr .sp-more{position:static;margin:0}.sp-grip{color:#ffffff66;font-size:22px;padding:0 6px;cursor:grab;touch-action:none;line-height:1}.sp-lr.drag{opacity:.85;background:#ffffff1f;box-shadow:0 8px 24px #0008}
.sp-where{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;font-weight:700;font-size:14px}.sp-seg{display:flex;background:#ffffff14;border-radius:999px;padding:3px}.sp-seg button{border:0;background:none;color:#ffffffb3;padding:8px 14px;border-radius:999px;font-size:14px;font-family:inherit;transition:background .2s,color .2s}.sp-seg button b{font-weight:700}.sp-seg button.on{background:#1ed760;color:#000}
.sp-tile{position:relative}.sp-tile b{padding-inline-end:26px!important}.sp-more{position:absolute;inset-inline-end:2px;top:50%;margin-top:-14px;width:28px;height:28px;display:grid;place-items:center;color:#ffffffb3;font-size:16px;border-radius:50%}
.sp-lib{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px}.sp-lib1{background:#ffffff1a;color:#fff;padding:10px 16px;font-size:14px}
.sp-sw{display:flex;align-items:center;gap:8px;font-size:13px;color:#ffffffb3}.sp-sw input{display:none}.sp-sw i{width:38px;height:22px;border-radius:11px;background:#ffffff33;position:relative;transition:background .2s;flex:none}.sp-sw i::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:inset-inline-start .2s}.sp-sw input:checked+i{background:#1ed760}.sp-sw input:checked+i::after{inset-inline-start:19px}
.sp-rec{display:flex;gap:12px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none}.sp-rec::-webkit-scrollbar{display:none}
.sp-rc{flex:none;width:120px;background:none;border:0;color:#fff;text-align:start;padding:0}.sp-rc img{width:120px;height:120px;border-radius:6px;object-fit:cover;background:#282828;box-shadow:0 6px 18px #0007}.sp-rc b,.sp-rc small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:6px;font-size:13px}.sp-rc small{margin-top:2px;color:#ffffffb3;font-size:12px}
.sp-tile.add i{background:#ffffff14!important;box-shadow:none;font-size:28px;color:#ffffffb3}
textarea.sp-ta{min-height:92px;resize:vertical;line-height:1.6;font-family:inherit}.sp-mini2{margin:2px 12px 2px!important;font-size:12px}.sp-in{width:100%;margin:6px 0;padding:12px;border-radius:8px;border:1px solid #ffffff2e;background:#121212;color:#fff;font-size:15px;font-family:inherit}
.sp-hint{color:#ffffffb3;font-size:13px;margin:0 12px 8px;line-height:1.5}.sp-sheet .sp-pill{background:#1ed760!important;color:#000!important;font-weight:800;width:auto;justify-content:center;margin:8px auto 0;padding:12px 28px;color:#000}
.sp-emo{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.sp-emo button{width:42px!important;height:42px;padding:0!important;justify-content:center;font-size:20px!important;background:#ffffff14!important;border-radius:8px}.sp-emo button.on{outline:2px solid #1ed760}
.sp-sheet .sp-del{color:#ff8a8a}
.sp-sheet{position:fixed;inset:0;z-index:60;background:#000a;display:flex;align-items:flex-end}.sp-sheet[hidden]{display:none}
.sp-sheet>div{width:100%;background:#282828;border-radius:14px 14px 0 0;padding:10px 8px calc(12px + env(safe-area-inset-bottom));animation:spUp .22s ease-out}
@keyframes spUp{from{transform:translateY(100%)}to{transform:none}}
.sp-sheet h4{margin:8px 12px 8px;font-size:16px;color:#fff}
.sp-sheet button,.sp-sheet a{display:flex;align-items:center;gap:14px;width:100%;padding:14px 12px;background:none;border:0;color:#fff;font-weight:600;font-size:16px;font-family:inherit;text-decoration:none;border-radius:8px}
.sp-sheet button:active,.sp-sheet a:active{background:#ffffff14}.sp-sheet .sp-x{justify-content:center;color:#ffffffb3;margin-top:6px}
#bats{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}#bats:empty{display:none}.bt{display:inline-flex;align-items:center;gap:4px;direction:ltr;padding:3px 9px;border-radius:999px;background:#222735;font-size:13px;font-variant-numeric:tabular-nums}.bt.low{background:#5a1f24;color:#ffb4b4}.bt svg{width:20px;height:14px}
#musPhone{display:flex;flex-direction:column;gap:8px;margin-top:12px}#musPhone a.btn{text-align:center;text-decoration:none;background:#1ed760;color:#06140b}.spl{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#222735}.spl b{flex:1}.spl .btn{padding:6px 10px;text-decoration:none}.musFind{display:flex;gap:6px}#musEmbed iframe{width:100%;height:380px;border:0;border-radius:14px;background:#000}#musEmbed:empty{display:none}.musFind input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:#11141b;color:var(--text);font:inherit}
.mus{display:flex;flex-direction:column;align-items:center;gap:14px;padding:18px}.mus img{width:min(78vw,320px);aspect-ratio:1;object-fit:cover;border-radius:16px;background:#222735;box-shadow:0 12px 40px #0008}.mus img:not([src]),.mus img[src=""]{display:none}.musT{text-align:center;width:100%}.musT b{display:block;font-size:19px;unicode-bidi:plaintext}.musT small{color:var(--dim);font-size:14px;unicode-bidi:plaintext}.musBar{display:flex;align-items:center;gap:8px;width:100%;font-size:12px;color:var(--dim);font-variant-numeric:tabular-nums;direction:ltr}.musBar input{flex:1}.musBtns{display:flex;gap:14px;direction:ltr}.musBtns .btn{width:62px;height:62px;border-radius:50%;font-size:22px;padding:0;display:grid;place-items:center}.musBtns #musPP{width:74px;height:74px;background:#1ed760;color:#06140b}.musVol{display:flex;align-items:center;gap:8px;width:100%;direction:ltr}.musVol input{flex:1}
.t{display:flex;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}.t i{font-style:normal;color:var(--acc);font-weight:800}.t span{flex:1;min-width:0}.t small{color:var(--dim);font-weight:400}.t .ctl{display:flex;gap:6px;flex:none}
.deck{display:grid;gap:var(--gap,10px);justify-content:center;align-content:center;height:100%;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
body.locked{position:fixed;inset:0;overflow:hidden;overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}body.locked input,body.locked textarea{-webkit-user-select:text;user-select:text}body.locked main{padding-bottom:0}body.locked #inst,body.locked #fix{display:none!important}
.wsbar{display:flex;gap:8px;align-items:center;margin:10px 0 8px}.wsl{display:flex;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:3px;flex:none}.wsl button{width:38px;height:32px;border:0;border-radius:9px;background:transparent;color:var(--dim);font-size:18px;line-height:1}.wsl button.on{background:var(--acc);color:#1a1408}
.wsb{height:38px;padding:0 12px;flex:none}.wsb.on{background:var(--acc);color:#1a1408}#dkfs{margin-inline-start:auto;width:42px;padding:0}
.ws{display:grid;gap:0;width:100%;touch-action:none;overscroll-behavior:none}
.pane{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column;background:#ffffff05;border:1px solid var(--line);border-radius:18px;overflow:hidden}
.phd{display:flex;gap:6px;align-items:center;padding:6px 8px;flex:none}.phd select{flex:1;min-width:0;padding:6px 10px;border-radius:10px;border:1px solid var(--line);background:#0f1218;color:var(--text);font:inherit;font-size:13px;font-weight:700}.phd .btn{padding:6px 10px;font-size:12px;border-radius:10px}
.pbody{flex:1;min-height:0;position:relative;padding:4px 8px 8px}
.dvd{position:relative;z-index:5;touch-action:none;cursor:col-resize;display:grid;place-items:center}.dvd::before{content:'';position:absolute;inset:0 -22px}.dvd.h::before{inset:-22px 0}.dvd.h{cursor:row-resize}.dvd::after{content:'';width:8px;height:72px;border-radius:5px;background:#ffffff45;box-shadow:0 0 0 4px #0d0f14;transition:background .15s,transform .15s}.dvd.h::after{width:72px;height:8px}.dvd:active::after,.dvd.drag::after{background:var(--acc);transform:scale(1.25)}
.dk.add{background:transparent;border:2px dashed #ffffff35;box-shadow:none;color:#ffffffa0}.dk.add .ic{font-size:clamp(22px,5vw,40px)}
.ws.edit .dk:not(.add){animation:wig .35s ease-in-out infinite alternate}.ws.edit .dk:not(.add)::before{content:'✎';position:absolute;top:6px;left:6px;z-index:3;width:22px;height:22px;border-radius:50%;background:#000a;font-size:12px;display:grid;place-items:center}
@keyframes wig{from{transform:rotate(-1.2deg)}to{transform:rotate(1.2deg)}}
.ch{position:relative;touch-action:pan-x}.ch .fd{touch-action:none}.ch .cn small{display:block;direction:ltr;font-size:10px;font-weight:600;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ch.micch{border-color:#b3402e55}.ch.micch .tr i{background:linear-gradient(0deg,#e0574a,#f29a8f)}.ws.edit .mxbox .ch{animation:wig .35s ease-in-out infinite alternate;cursor:grab}.ch.lifted{transform:scale(1.04)}.dragghost{opacity:.9;transform:scale(1.08) rotate(2deg);box-shadow:0 18px 40px #000c;transition:none!important;animation:none!important}.dragsrc{opacity:.3}.dropon{outline:3px solid var(--acc);outline-offset:3px}.deck.dropon,.mxbox.dropon{outline-offset:-3px;border-radius:14px;background:#e8c26a10}.ch .chx{position:absolute;top:6px;left:6px;width:26px;height:26px;border-radius:50%;border:0;background:#ffffff14;color:var(--dim);font-size:12px;line-height:1;z-index:2}.ch .chx:active{background:#b3402e;color:#fff}
.mxmore{flex:none;width:clamp(70px,16vw,96px);border:2px dashed #ffffff25;border-radius:18px;background:transparent;color:var(--dim);font:inherit;font-size:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}.mxmore small{font-size:11px;font-weight:700}
.mxbox{display:flex;gap:10px;height:100%;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;padding:2px;scrollbar-width:thin}.mxbox .ch{height:100%;box-sizing:border-box}.mxbox .ch .fd{flex:1;height:auto;min-height:80px}
.esh label{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:14px}.esh input,.esh select,.esh textarea{width:100%;padding:11px;border-radius:12px;border:1px solid var(--line);background:#0f1218;color:var(--text);font:inherit;font-size:16px;box-sizing:border-box}
.esh option,.phd option,select option{background:#151a24;color:#eef2f8}.esh input::placeholder,.esh textarea::placeholder{color:#ffffff70}
.esh .emos{display:flex;gap:4px;flex-wrap:wrap}.esh .emos button{width:38px;height:38px;border-radius:10px;border:0;background:#ffffff10;font-size:19px}
.esh .cols{display:flex;gap:7px;flex-wrap:wrap}.esh .cols button{width:32px;height:32px;border-radius:50%;border:2px solid #ffffff30}.esh .cols button.on{border-color:#fff;transform:scale(1.15)}
.esh .mods{display:flex;gap:6px;flex-wrap:wrap}.esh .mods button{padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:#0f1218;color:var(--text);font:inherit;font-weight:700}.esh .mods button.on{background:var(--acc);color:#1a1408}
.asheet .ash{touch-action:pan-y;overscroll-behavior:contain}.esh .rowb{display:flex;gap:8px}.esh .rowb .btn{flex:1}.ash.esh{max-height:88vh;overflow:auto}
.dk{position:relative;aspect-ratio:1;border:0;border-radius:clamp(14px,3vw,22px);color:#fff;font:inherit;padding:0;overflow:hidden;cursor:pointer;background:radial-gradient(120% 90% at 30% 15%,color-mix(in srgb,var(--c) 78%,#fff 22%),var(--c) 55%,color-mix(in srgb,var(--c) 70%,#000 30%));box-shadow:0 6px 18px -6px color-mix(in srgb,var(--c) 70%,#000),inset 0 1px 0 #ffffff30;transition:transform .12s cubic-bezier(.2,.8,.3,1.4),filter .2s,box-shadow .2s;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.dk:active,.dk.down{transform:scale(.92);filter:brightness(1.15)}.dk .ic{position:absolute;inset:0 0 26% 0;display:grid;place-items:center;font-size:var(--fs,clamp(26px,8.5vw,58px));line-height:1;filter:drop-shadow(0 3px 6px #0006)}.dk .ic img{width:62%;height:62%;object-fit:contain}
.dk .lb{position:absolute;left:6%;right:6%;bottom:8%;font-size:var(--ls,clamp(10px,2.6vw,14px));font-weight:700;text-align:center;line-height:1.2;max-height:2.4em;overflow:hidden;text-shadow:0 1px 3px #0008}
.dk.dkoff{filter:grayscale(.85) brightness(.7)}.dk.dkoff::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,#0000 0 10px,#0002 10px 20px)}
.dk .fx{position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(24px,7vw,44px);background:#0007;opacity:0;transition:opacity .2s;pointer-events:none}.dk.dkok .fx,.dk.dkbad .fx{opacity:1}.dk.dkbad{animation:shake .35s}
@keyframes shake{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
.dkbar{display:flex;gap:8px;align-items:center;margin-top:12px}.dkp{display:flex;gap:6px;overflow-x:auto;flex:1;scrollbar-width:none}.dkp button{flex:none;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--text);font:inherit;font-size:13px;font-weight:700}.dkp button.on{background:var(--acc);color:#1a1408;border-color:var(--acc)}.dkfs{width:40px;height:38px;padding:0;flex:none}
body.dkfull header,body.dkfull .dkhint,body.dkfull #inst,body.dkfull #off{display:none!important}body.dkfull main{padding-top:calc(8px + env(safe-area-inset-top))}
.dkexit{position:fixed;top:calc(10px + env(safe-area-inset-top));left:12px;z-index:65;width:40px;height:40px;border-radius:50%;border:0;background:#0009;color:#fff;font-size:16px;backdrop-filter:blur(8px)}
.mx{display:flex;gap:clamp(8px,2vw,14px);overflow-x:auto;padding:12px 2px 8px;scroll-snap-type:x proximity;scrollbar-width:thin;user-select:none;-webkit-user-select:none}
.ch{flex:none;width:clamp(86px,24vw,118px);scroll-snap-align:start;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px 8px 10px;display:flex;flex-direction:column;align-items:center;gap:8px;transition:opacity .3s,border-color .2s}
.ch.master{background:linear-gradient(180deg,color-mix(in srgb,var(--acc) 16%,var(--card)),var(--card));border-color:color-mix(in srgb,var(--acc) 45%,var(--line))}
.ch.mut{opacity:.6}.ch .ci{width:40px;height:40px;border-radius:11px;display:grid;place-items:center;font-size:22px;background:#ffffff10;overflow:hidden}.ch .ci img{width:32px;height:32px}
.ch .cn{font-size:12px;font-weight:700;text-align:center;line-height:1.25;height:2.5em;overflow:hidden;width:100%;word-break:break-word}
.ch .fd{position:relative;width:100%;height:clamp(190px,42vh,340px);display:flex;justify-content:center;gap:8px;touch-action:none;cursor:ns-resize}
.ch .tr{position:relative;width:14px;height:100%;border-radius:8px;background:#ffffff12;overflow:hidden}.ch .tr i{position:absolute;left:0;right:0;bottom:0;border-radius:8px;background:linear-gradient(0deg,var(--acc),#f6dc9b);will-change:height}
.ch .th{position:absolute;left:50%;width:44px;height:22px;margin-left:-26px;border-radius:7px;background:linear-gradient(180deg,#f4f6fb,#c9ced9);box-shadow:0 3px 10px #0008,inset 0 -2px 0 #0002;transform:translateY(50%);will-change:bottom;pointer-events:none}.ch .th::after{content:'';position:absolute;left:8px;right:8px;top:50%;height:2px;margin-top:-1px;background:#0004;border-radius:1px}
.ch .pk{width:5px;height:100%;border-radius:3px;background:#ffffff0d;position:relative;overflow:hidden}.ch .pk i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(0deg,#3ecf8e 0%,#3ecf8e 60%,#f3c54b 80%,#ff5d5d 100%);background-size:100% var(--fh,300px);background-position:bottom;transition:height .25s linear}
.ch .cv{font-size:14px;font-weight:800;font-variant-numeric:tabular-nums}.ch .cm{width:100%;height:36px;padding:0;border-radius:11px;font-size:16px}.ch .cm.on{background:#b3402e;color:#fff}
.asheet{position:fixed;inset:0;z-index:70;background:#0008;display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}.asheet.on{opacity:1}.ash{width:100%;max-width:520px;background:var(--card);border:1px solid var(--line);border-radius:20px 20px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;transform:translateY(30px);transition:transform .25s}.asheet.on .ash{transform:none}.ashh{display:flex;align-items:center;justify-content:space-between;gap:10px}.ashh b{font-size:17px}.ash>.btn{padding:15px;font-size:16px}
.dli{padding:12px 0;border-bottom:1px solid var(--line)}.dli:last-child{border-bottom:0}.dli.done{opacity:.75}
.dlh{display:flex;align-items:center;gap:10px}.dln{flex:1;min-width:0;font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dlp{font-weight:800;color:var(--acc);font-size:15px;font-variant-numeric:tabular-nums}.dlb{font-size:12px;padding:3px 9px;border-radius:999px;background:#ffffff12;color:var(--dim);white-space:nowrap}.dlb.ok{background:#3ecf8e22;color:#3ecf8e}.dlb.bad{background:#ff6b6b22;color:#ff8a8a}
.dli .ctl{display:flex;gap:6px;flex:none}.dli .ctl .btn{min-width:36px;height:36px;padding:0 10px;display:grid;place-items:center;font-size:15px;border-radius:10px}
.dbar{display:block;height:6px;border-radius:4px;background:#ffffff14;overflow:hidden;margin:10px 0 8px}.dbar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,var(--acc),#f3d48f);transition:width .6s ease}.pz .dbar i{background:#7d8597}
.dlm{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--dim);font-variant-numeric:tabular-nums}.dlm>*{white-space:nowrap}.t .ctl .btn{padding:6px 10px;font-size:14px}.t [data-arm="1"]{background:#b3402e!important;color:#fff!important}.t .bar{display:block;height:5px;border-radius:3px;background:var(--line);margin-top:6px;overflow:hidden}.t .bar i{display:block;height:100%;background:var(--acc)}
.it{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}html[dir="rtl"] .it b,html[dir="rtl"] .it small{text-align:right}.it img,.it .ph{width:54px;height:54px;border-radius:12px;object-fit:cover;background:#222735;flex:none;display:grid;place-items:center;font-size:22px}
.it div{flex:1;min-width:0}.it b{display:block;unicode-bidi:plaintext}.it small{color:var(--dim);font-size:12px;display:block;unicode-bidi:plaintext;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.it .row{flex-wrap:nowrap;flex:none;gap:6px}@media(max-width:420px){.it .btn{padding:7px 8px}}.it .btn{padding:8px 10px;font-size:13px}
.ep{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}.ep b{flex:1;font-weight:600;unicode-bidi:plaintext}.ep .bar{height:3px;background:#2a2f3d;border-radius:3px;overflow:hidden;margin-top:6px}.ep .bar i{display:block;height:100%;background:var(--acc)}
.ep.done b{opacity:.55}.ep .btn{padding:7px 10px;font-size:12px}
video{width:100%;border-radius:12px;background:#000;margin-top:10px}
.toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#222735;padding:10px 16px;border-radius:12px;opacity:0;transition:opacity .2s;pointer-events:none}.toast.show{opacity:1}
.hint{color:var(--dim);font-size:13px;line-height:1.6}.ban{background:#22314a;border-radius:12px;padding:10px 12px;margin-top:10px;font-size:13px;display:flex;gap:8px;align-items:center}.ban b{flex:1}
.off{position:fixed;inset:auto 12px calc(12px + env(safe-area-inset-bottom));background:#3a1518;color:#ffd0d0;padding:12px;border-radius:12px;font-size:14px;text-align:center}
.g .src{position:absolute;top:5px;left:5px;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;letter-spacing:.3px}.g .src.rz{background:#44d62c;color:#000}.sg{grid-template-columns:repeat(auto-fill,minmax(100px,1fr))}.sg .g{aspect-ratio:16/10}.shh{margin:18px 2px 6px;font-size:16px}.shh small{color:var(--dim);font-weight:400}.g .play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:30px;color:#fff;text-shadow:0 2px 12px #000;z-index:2;pointer-events:none}.g .dur{position:absolute;bottom:6px;left:6px;background:#000c;color:#fff;font-size:11px;font-weight:700;padding:2px 6px;border-radius:6px;z-index:3;direction:ltr}#dlp{width:min(420px,90%);text-align:center}#dlp .bar{display:block;height:6px;border-radius:3px;background:#ffffff22;overflow:hidden;margin-bottom:6px}#dlp .bar i{display:block;height:100%;width:0;background:var(--acc)}
.sv{position:fixed;inset:0;z-index:9;background:#000e;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}.sv img,.sv video{max-width:100%;max-height:75vh;border-radius:10px}.sv .row{justify-content:center}
.keys{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.keys .btn{padding:8px 10px;min-width:44px}#tp{height:210px;margin-top:10px;border-radius:14px;border:1px dashed var(--line);background:#ffffff08;display:flex;align-items:center;justify-content:center;color:var(--dim);font-size:13px;text-align:center;padding:10px;touch-action:none;user-select:none;-webkit-user-select:none}#scr{width:100%;border-radius:10px;margin-top:10px;display:block;touch-action:manipulation}select{background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:8px;font:inherit}
.pinsheet{position:fixed;inset:auto 10px calc(10px + env(safe-area-inset-bottom));z-index:60;box-shadow:0 10px 40px #000a;border:1px solid var(--acc)}.pinsheet .x{float:left;background:none;border:0;color:var(--dim);font-size:20px}
.pcb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.pcb .btn{padding:14px 8px;font-size:15px}.pcb [data-arm="1"]{background:#b3402e!important;color:#fff!important}
.sw{width:34px;height:34px;border-radius:50%;border:2px solid transparent!important;padding:0!important}.sw.on,.opt.on{border-color:var(--acc)!important}.opt{padding:8px 12px;border-radius:12px;border:2px solid var(--line);background:none;color:var(--text);font:inherit}
/* ===== 23 Dec: the page redrawn. Phone: a bar of tabs under the thumb. iPad: a side menu. ===== */
:root{--bg:#0b0d11;--card:#14171e;--raise:#1e222b;--line:#ffffff12;--text:#f1f3f7;--dim:#9ba4b3;--bar:calc(64px + env(safe-area-inset-bottom));--acct:#14110a}
body{font-size:16px;line-height:1.5;-webkit-font-smoothing:antialiased}
button{cursor:pointer}:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
svg.ic{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
header{background:var(--bg);backdrop-filter:none;padding:calc(14px + env(safe-area-inset-top)) 18px 8px;display:flex;align-items:center;justify-content:space-between;gap:12px}
header>*{margin:0!important}h1{font-size:27px;font-weight:700;line-height:1.3;display:block}h1 small{display:block;font-size:13px;line-height:1.4}.hbrand{display:none}
#bats{margin:0;flex-wrap:nowrap;gap:6px}.bt{background:var(--raise);font-size:12.5px;padding:4px 10px}
main{padding:6px 18px calc(var(--bar) + 28px)}
.tabs{position:fixed;inset:auto 0 0;z-index:40;max-width:none!important;display:grid;grid-template-columns:repeat(5,1fr);gap:0;padding:6px 6px env(safe-area-inset-bottom);height:var(--bar);background:#10131a;border-top:1px solid var(--line);overflow:visible}
.tabs button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;height:52px;padding:0;background:none;color:var(--dim);font-size:11.5px;font-weight:600;border-radius:12px;transition:color .15s}
.tabs button.on{background:none;color:var(--acc)}.tabs .mr{display:none}.tabs button .ic{width:24px;height:24px}
h3{font-size:19px;font-weight:700;margin:26px 0 12px}#wst h3:first-child{margin-top:8px}
.card{background:var(--card);border-radius:18px;padding:18px;margin-top:14px}.card>b,.card .row>b{font-size:17px;font-weight:700}
.hint{font-size:14px;color:var(--dim)}
.btn,.row>button:not(.opt):not(.sw):not(.gh){display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 16px;border-radius:12px;font-weight:700;font-size:15px;color:var(--acct);transition:background-color .15s,transform .1s}.btn:active{transform:scale(.97)}
.btn.gh,.row>button.gh{background:var(--raise);color:var(--text)}.btn .ic{width:20px;height:20px}.btn[hidden]{display:none}
.rnd{width:44px;padding:0!important;border-radius:50%!important}.pl{color:var(--acc)!important}.pl .ic path{fill:currentColor}
input,select,textarea{border-radius:12px}input:not([type=range]):not([type=checkbox]){min-height:46px;background:var(--card);border:1px solid var(--line)}.card input:not([type=range]):not([type=checkbox]),.card select,.card textarea{background:var(--bg)!important}select{min-height:44px;padding:8px 12px}
input[type=checkbox]{appearance:none;-webkit-appearance:none;width:50px;height:30px;min-height:0;padding:0;margin:0;flex:none;border:0;border-radius:99px;background:#39404d;position:relative;transition:background-color .18s}input[type=checkbox]::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .18s}input[type=checkbox]:checked{background:var(--acc)}input[type=checkbox]:checked::after{transform:translateX(20px)}[dir=rtl] input[type=checkbox]:checked::after{transform:translateX(-20px)}
.swl,#brvC{display:flex;align-items:center;justify-content:space-between;gap:16px}#brvC{flex-direction:row-reverse;margin-top:28px}#brvC .hint{display:block;margin-top:2px}
/* games */
.sub{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;padding:4px;border-radius:14px;background:var(--card);margin:6px 0 0}.sub button{border:0;border-radius:10px;min-height:38px;font-size:15px;font-weight:600;color:var(--dim)}.sub button.on{background:var(--raise);color:var(--text)}
.find{position:relative;margin-top:12px}.find svg{position:absolute;inset-inline-start:14px;top:13px;width:20px;height:20px;fill:none;stroke:var(--dim);stroke-width:2;stroke-linecap:round;pointer-events:none}.find input{padding-inline-start:44px}
.grid{grid-template-columns:repeat(auto-fill,minmax(clamp(100px,27vw,150px),1fr));gap:18px 12px;margin-top:18px;align-items:start}
.ga{position:relative;isolation:isolate;display:block;overflow:hidden;aspect-ratio:3/4;border-radius:14px;font-style:normal;background:linear-gradient(160deg,hsl(var(--h,220) 26% 27%),hsl(var(--h,220) 24% 14%));transition:transform .12s}
.ga img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ga.hasbg::before{content:'';position:absolute;inset:-20px;background:var(--bg) center/cover;filter:blur(18px) brightness(.55)}.ga img.fit{object-fit:contain;padding:22%}.ga img.fitb{object-fit:contain;padding:0}.ga.has .ini{display:none}
.ga .ini{position:absolute;inset:0;display:grid;place-items:center;font-size:34px;font-weight:700;color:#ffffff70;padding:0;background:none}
.ga em{position:absolute;top:8px;inset-inline-start:8px;z-index:2;font-style:normal;font-size:12px;font-weight:600;line-height:1.3;padding:3px 8px;border-radius:8px;background:#0b0d11d9;color:#fff}
.g.n{overflow:visible;aspect-ratio:auto;background:none;border-radius:14px;color:var(--text);text-align:start;min-width:0}.g.n>b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:8px;font-size:14px;font-weight:600;line-height:1.35;unicode-bidi:plaintext}[dir=rtl] .g.n>b,[dir=rtl] .cc b,[dir=rtl] .cc small{text-align:right}
.g.n:active .ga{transform:scale(.97)}.g.go{outline:0}.g.go .ga{box-shadow:0 0 0 3px var(--acc)}
/* watch */
.cont{display:flex;gap:14px;overflow-x:auto;margin:0 -18px;padding:0 18px 4px;scroll-snap-type:x proximity;scroll-padding:18px;scrollbar-width:none}.cont::-webkit-scrollbar{display:none}
.cc{position:relative;flex:0 0 min(70vw,280px);scroll-snap-align:start}.ccm{display:block;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:start}.ccm .ga{aspect-ratio:16/9;margin-bottom:10px}.cc b{display:block;font-size:16px;font-weight:700;padding-inline-end:52px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cc small{display:block;font-size:13px;color:var(--dim);padding-inline-end:52px;min-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cc>.rnd{position:absolute;bottom:0;inset-inline-end:0}.ccm u{position:absolute;inset:0;margin:auto;width:52px;height:52px;z-index:2;display:grid;place-items:center;border-radius:50%;background:#0b0d11c9;color:#fff}.ccm u .ic{width:26px;height:26px}
.ccm s{position:absolute;inset:auto 0 0;height:5px;z-index:2;background:#ffffff38}.ccm q{display:block;height:100%;background:var(--acc);quotes:none}.ga em.live{background:#1d7a46}
.it{padding:12px 0;gap:14px}.it .ph{width:56px;height:56px;border-radius:14px;background:var(--raise)}.it b{font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.it small{font-size:13px}.it .epn{color:var(--acc);font-weight:600}.it .btn{padding:0}.it .acts{flex:none}
.wmore{display:flex;flex-wrap:wrap;gap:8px;padding:10px 0 14px;border-bottom:1px solid var(--line)}.wmore[hidden]{display:none}.wmore [data-on] .ic path{fill:var(--acc);stroke:var(--acc)}
.shd{display:flex;align-items:center;gap:12px;margin:4px 0 10px}.shd b{flex:1;font-size:20px;font-weight:700}[dir=ltr] #wb .ic{transform:scaleX(-1)}
.ep{padding:12px 0;gap:8px}.ep .btn{width:44px;padding:0;font-size:14px}.ep .btn[data-here]{width:auto;padding:0 14px}.ep b{font-size:15px}
/* the PC */
.pcb{gap:10px;margin-top:14px;grid-template-columns:repeat(3,1fr)}.pcb .btn{flex-direction:column;gap:6px;min-height:84px;padding:12px 6px;font-size:13.5px;font-weight:600;line-height:1.3;background:var(--raise);color:var(--text);border-radius:16px;text-align:center}.pcb .btn .ic{width:24px;height:24px;color:var(--acc)}.pcb .btn[data-pca=shutdown] .ic,.pcb .btn[data-pca=kill] .ic{color:#ff8b80}.pcb .btn[data-ck],.pcb #clipto,.pcb #clipfrom{min-height:48px;flex-direction:row}.pcb:has([data-ck]),.pcb:has(#clipto){grid-template-columns:1fr 1fr}
.keys{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.keys .btn{padding:0;min-width:0;font-size:14px;font-weight:600}#tp{height:230px;border-radius:16px;border-style:solid;background:var(--bg)}
.t{padding:12px 0;font-size:15px}.dln{font-size:16px;font-weight:600}.dbar i,.t .bar i{background:var(--acc)}.dli .ctl .btn{min-width:44px;height:44px}
.shh{font-size:18px;margin:24px 0 10px}.sg{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.sg .g{border-radius:14px}
/* panels that slide up; on the iPad they sit in the middle */
.asheet{background:#000000a8}.ash{background:#171b23;border:0;border-radius:24px 24px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));gap:12px}.ashh b{font-size:19px}.ashh .btn,.gx{width:40px;min-height:40px;padding:0;border-radius:50%}.ash>.btn{min-height:52px;font-size:16px}
.mgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.mgrid button{display:flex;align-items:center;gap:12px;min-height:64px;padding:0 16px;border:0;border-radius:16px;background:var(--raise);color:var(--text);font:inherit;font-weight:600}.mgrid button .ic{color:var(--acc);width:24px;height:24px}.mgrid button.on{box-shadow:inset 0 0 0 2px var(--acc)}
.gsh{position:relative}.ash.gsh>.gx{position:absolute;top:16px;inset-inline-end:16px;z-index:2;min-height:40px;font-size:15px;padding:0}.gtop{display:flex;gap:16px;align-items:center;padding-inline-end:48px;margin-bottom:6px}.gtop .ga{width:96px;flex:none}.gtop b{font-size:20px;line-height:1.35}.gtop p{margin:4px 0 0}
.toast{bottom:calc(var(--bar) + 14px);z-index:90;background:#f1f3f7;color:#14171e;font-weight:600;max-width:88vw;text-align:center}.off{bottom:calc(var(--bar) + 12px);z-index:39;border-radius:16px;background:#3b1c1f}.pinsheet{inset:auto 12px calc(var(--bar) + 12px);background:#1b1f28}
.wsl{background:var(--card);border:0}.wsl button.on,.wsb.on{color:var(--acct)}.pane{border-radius:20px;background:var(--card);border:0}.dk{box-shadow:inset 0 1px 0 #ffffff26}.dk .lb{text-shadow:none;font-weight:600}.ch{background:var(--raise);border:0}.phd select{min-height:36px}.phd .btn{min-height:36px}
body.locked main{padding-bottom:0}body.dkfull{--bar:0px}
/* iPad and wider: the menu at the side */
@media(min-width:820px){
 :root{--bar:0px;--side:232px}
 header{position:fixed;inset-block:0;inset-inline-start:0;width:var(--side);flex-direction:column;align-items:stretch;justify-content:flex-start;gap:20px;padding:calc(24px + env(safe-area-inset-top)) 14px 20px;background:#10131a;border-inline-end:1px solid var(--line)}
 h1{padding-inline:12px;font-size:20px}.hbrand{display:block}#hT{display:none}#bats{order:3;margin-top:auto!important;flex-wrap:wrap;padding-inline:8px}
 .tabs{position:static;height:auto;display:flex;flex-direction:column;gap:4px;padding:0;background:none;border:0}.tabs button,.tabs .mr{display:flex;flex-direction:row;justify-content:flex-start;gap:12px;height:48px;flex:none;padding:0 14px;font-size:16px;color:#c3c9d4}.tabs button.on{background:var(--raise);color:var(--text)}.tabs button.on .ic{color:var(--acc)}#moreB{display:none!important}
 main{margin:0;margin-inline-start:var(--side);padding:26px 30px 40px;max-width:none}body.dkfull main{margin:0}
 #games{display:grid;grid-template-columns:260px minmax(0,1fr);gap:0 16px;align-items:center}#games .sub,#games .find{margin:0}#games .grid{grid-column:1/-1}
 .grid{grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:24px 18px}.cont{margin:0 -30px;padding-inline:30px;scroll-padding:30px}.cc{flex-basis:300px}
 .pcb{grid-template-columns:repeat(4,1fr)}#dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}#dl>.card{margin:0}#pc{columns:2;column-gap:16px}#pc>.card:not(.pinsheet){margin:0 0 16px;break-inside:avoid}#dl>.card:last-child{grid-column:1/-1}
 .asheet{align-items:center}.ash{border-radius:24px;max-width:460px;padding-bottom:20px}.toast,.off{bottom:24px}.off{inset-inline:calc(var(--side) + 24px) 24px}.pinsheet{inset:auto;bottom:24px;inset-inline-end:24px;width:380px}
 .sg{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
/* a tap = the PC, "here" = this device */
.itb{flex:1;min-width:0;display:flex;align-items:center;gap:14px;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}.itb:active{opacity:.7}.ep .itb{display:block}.ep .itb b{display:block}
.btn.hr{display:inline-flex;align-items:center;gap:6px;min-width:0;height:44px;min-height:44px;padding:0 14px!important;font-size:14px;font-weight:600}.hr .ic,.ep .btn .ic{width:19px;height:19px}.ep .btn[data-here]{display:inline-flex;align-items:center;gap:6px}
.cc>.hr{position:absolute;bottom:0;inset-inline-end:0}.cc b,.cc small{padding-inline-end:92px}.tw{margin:2px 0 14px}
/* the player */
.wvh{display:flex;align-items:center;gap:8px}.wvh b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;unicode-bidi:plaintext;text-align:start}
.wvs{position:relative;aspect-ratio:16/9;margin-top:10px;border-radius:14px;overflow:hidden;background:#000}.wvs video,.wvs iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
.wvo{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;text-align:center;background:#0b0d11;color:#dfe3ea;font-size:15px;line-height:1.5}.wvo[hidden]{display:none}.wvo.lite{background:none;pointer-events:none}.wvo.err{background:#0b0d11e8}.wvo .row{justify-content:center}.wvo .btn{min-height:44px}
.spin{width:38px;height:38px;border-radius:50%;border:3px solid #ffffff2e;border-top-color:var(--acc);animation:spin .9s linear infinite}@keyframes spin{to{transform:rotate(1turn)}}
.wvbig{width:76px;height:76px;border-radius:50%;border:0;background:var(--acc);color:#14100a;display:grid;place-items:center}.wvbig .ic{width:38px;height:38px}.wvbig .ic path{fill:currentColor}
#wvc .hint{margin:12px 0 6px}.wvb{margin-top:12px}.wvn{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;max-height:240px;overflow:auto}.wvn .btn{min-width:52px;min-height:44px}.wvn .nogo{opacity:.45}
</style></head><body>
<header><h1><span class="hbrand">Silver Bullet</span><span id="hT"></span><small id="who"></small></h1><div id="bats"></div>
<nav class="tabs"><button data-t="games" class="on" data-i="games"></button><button data-t="watch" data-i="watch"></button><button data-t="dl" data-i="dl"></button><button data-t="shots" data-i="shots"></button><button data-t="deck" class="mr" data-i="deck"></button><button data-t="mixer" class="mr" data-i="mixer"></button><button data-t="pc" class="mr" data-i="pc"></button>${relay ? '' : `<button type="button" class="mr" data-i="muarrib" onclick="location.href='/muarrib'+location.search"></button>`}<button type="button" id="moreB" data-i="more"></button></nav></header>
<main>
<div id="fix"></div><div id="inst" class="card" hidden></div>
<section id="games"><div class="sub"><button data-g="inst" class="on" data-i="inst"></button><button data-g="lib" data-i="lib"></button></div>
<div class="find"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input id="q" type="search" enterkeyhint="search"></div><div class="grid" id="grid"></div></section>
<section id="watch" hidden><div id="wback" class="card" hidden></div><div id="ytp"></div><div id="wvp"></div><div id="wst"></div><div id="wsh"></div><label class="card" id="brvC"><input type="checkbox" id="brv"><span><b data-i="bravet"></b><small class="hint" data-i="braveh"></small></span></label></section>
<section id="dl" hidden><div class="card"><b><span data-i="startdl"></span></b><p class="hint" data-i="maghint"></p><div class="row"><input id="mag" placeholder="magnet:?xt=…" dir="ltr" style="flex:1"><button id="go" data-i="go"></button></div></div>
<div class="card" id="updc" hidden><div class="row" style="justify-content:space-between;align-items:center"><b><span data-i="updt"></span></b><button class="btn" id="updgo" data-i="updall"></button></div><div id="updl"></div></div>
<div class="card"><label class="swl"><b data-i="nightt"></b><input type="checkbox" id="ngt"></label><p class="hint" data-i="nighth"></p><div class="row" style="align-items:center;gap:8px"><span data-i="nightfrom"></span><select id="ngf"></select><span data-i="nightto"></span><select id="ngto"></select></div><p class="hint" id="ngnow" style="margin:8px 0 0"></p><div id="ngq"></div></div>
<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b><span data-i="dls"></span></b><button class="btn gh" id="dlc" data-i="clearall"></button></div><div id="tl"></div></div></section>
<section id="shots" hidden><p class="hint" data-i="shothint"></p><div id="sg"></div><div id="sv" class="sv" hidden></div></section>
<section id="files" hidden><div class="card"><b><span data-i="sharedt"></span></b><p class="hint" data-i="sharedh"></p><div id="fl"></div></div></section>
<section id="deck" hidden><div class="wsbar"><div class="wsl" id="wsl"><button data-n="1" title="1">▢</button><button data-n="2h" title="2">◫</button><button data-n="2v" title="2">⊟</button><button data-n="3" title="3">◧</button><button data-n="4" title="4">⊞</button></div><button class="btn gh wsb" id="wsed" data-i="dkedit"></button><button class="btn gh wsb" id="dkfs">⛶</button></div><div class="ws" id="ws"></div></section>
<section id="mixer" hidden><div class="ws" id="wsm"></div></section>
<section id="music" hidden><div class="ymx" id="ymx">
<div class="yp yp-home">
  <div class="ym-top"><h2 id="ymHi"></h2><button class="ym-ic" id="ymStatsB" aria-label="stats"><svg viewBox="0 0 24 24"><rect x="3" y="12" width="4" height="8" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="17" rx="1"/></svg></button></div>
  <div class="ym-quick"><button class="ym-pill" id="ymAddBtn">＋ <span data-i="yadd"></span></button><button class="ym-pill ym-brv" id="ymBrv" role="switch"></button><span class="ym-week" id="ymWeek"></span></div><p class="ym-hint" id="ymBrvH"></p>
  <h3 class="ym-h" data-i="ylists"></h3><div class="ym-grid" id="ymGrid"></div>
  <div id="ymRecW" hidden><h3 class="ym-h" data-i="yrecent"></h3><div class="ym-rec" id="ymRec"></div></div>
</div>
<div class="yp yp-search">
  <h2 class="ym-h2" data-i="ysearch"></h2>
  <div class="ym-sb"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5l5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><input id="ymQ" enterkeyhint="search"><button id="ymGo">↵</button></div>
  <p class="ym-hint" id="ymSearchHint" data-i="ysearchh"></p><div id="ymRes"></div>
</div>
<div class="yp yp-lib">
  <h2 class="ym-h2" data-i="ylib"></h2><div id="ymLib"></div>
</div>
</div>
<nav class="ym-nav" id="ymNav"><button data-pn="home"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg><small data-i="yhome"></small></button><button data-pn="search"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5l5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><small data-i="ysearch"></small></button><button data-pn="lib"><svg viewBox="0 0 24 24"><path d="M4 4h2.5v16H4zM9 4h2.5v16H9zM14 5.2l2.4-.7 4.3 14.9-2.4.7z"/></svg><small data-i="ylib"></small></button></nav>
<div class="ym-mini" id="ymMini" hidden><img id="ymMiImg" alt=""><div><b id="ymMiTi" dir="auto"></b><small id="ymMiAr" dir="auto"></small></div><button id="ymMiPP" aria-label="play"></button><button id="ymMiNx" aria-label="next"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18V6l8.5 6z"/></svg></button><span class="ym-mp"><i id="ymMiBar"></i></span></div>
<div class="ym-now" id="ymNow" hidden>
  <div class="ym-nbar"><button id="ymDown" aria-label="close"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="ym-ncap"><small data-i="ynp"></small><b id="ymNList" dir="auto"></b></div><button id="ymQueueB" aria-label="queue"><svg viewBox="0 0 24 24"><path d="M4 6h11M4 12h11M4 18h7M17 14v6l5-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
  <div class="ym-art"><div id="ytpSlot"></div></div>
  <div class="ym-meta"><b id="ymTi" dir="auto"></b><small id="ymAr" dir="auto"></small></div>
  <button class="ym-pill ym-brv" id="ymBrvN"><span data-i="ybrvn"></span></button>
  <div class="ym-prog" dir="ltr"><input type="range" id="ymSeek" min="0" max="100" value="0"><div class="ym-times"><span id="ymP">0:00</span><span id="ymD">0:00</span></div></div>
  <div class="ym-ctl" dir="ltr"><button id="ymShuf" class="ym-tog" aria-label="shuffle"><svg viewBox="0 0 24 24"><path d="M3 5h4l10 14h4M3 19h4l3-4M14 7l3-2-3-2M14 19l3 2-3 2M17 5h4M17 19h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="ymPrev" aria-label="prev"><svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM9.5 12L18 6v12z"/></svg></button><button class="ym-pp" id="ymPP" aria-label="play"></button><button id="ymNext" aria-label="next"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18V6l8.5 6z"/></svg></button><button id="ymRep" class="ym-tog" aria-label="repeat"><svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4M3 11V9a4 4 0 014-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 01-4 4H3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="ym-one" id="ymRepOne">1</span></button></div>
</div>
<div class="ym-sheet" id="ymQueueS" hidden><div class="ym-sh"><div class="ym-shh"><b data-i="yqueue"></b><button class="ym-x2" id="ymQX">✕</button></div><div id="ymQueueList"></div></div></div>
<div class="ym-sheet" id="ymDetail" hidden><div class="ym-sh ym-det"><div class="ym-dhead"><img id="ymDImg" alt=""><div><h3 id="ymDName" dir="auto"></h3><small id="ymDCount"></small><div class="ym-dbtns"><button class="ym-pill2" id="ymDPlay">▶ <span data-i="yplay"></span></button><button class="ym-pill2 gh" id="ymDShuf">🔀 <span data-i="yshuffle"></span></button></div></div><button class="ym-x2" id="ymDX">✕</button></div><div id="ymDTracks"></div></div></div>
<div class="ym-sheet" id="ymAddS" hidden><div class="ym-sh"><div class="ym-shh"><b data-i="yimport"></b><button class="ym-x2" id="ymAddX">✕</button></div><p class="ym-hint" data-i="yimporth"></p><textarea id="ymAddU" class="ym-in ym-ta" dir="ltr" placeholder="https://youtube.com/playlist?list=...  /  Eminem - Lose Yourself"></textarea><input id="ymAddN" class="ym-in" dir="auto"><button class="ym-pill2 big" id="ymAddGo">＋ <span data-i="yimportgo"></span></button></div></div>
<div class="ym-sheet" id="ymPickS" hidden><div class="ym-sh"><div class="ym-shh"><b data-i="yaddto"></b><button class="ym-x2" id="ymPickX">✕</button></div><div id="ymPickList"></div></div></div>
<div class="ym-sheet" id="ymStatsS" hidden><div class="ym-sh ym-stats"><div class="ym-shh"><b data-i="ystatst"></b><button class="ym-x2" id="ymStatsX">✕</button></div><div id="ymStatsBody"></div></div></div>
<div id="ytpBox"><div id="ytp"></div></div>
</section>
<button class="dkexit" id="dkexit" hidden>✕</button>
<section id="pc" hidden><div class="card pinsheet" id="pinbox" hidden><button class="x" id="pinx">✕</button><b><span data-i="pint"></span></b><p class="hint" id="pinmsg"></p><div class="row" id="pinrow"><input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" style="flex:1" dir="ltr"><button class="btn" id="pingo" data-i="okk"></button></div></div><div class="card"><b><span data-i="pcnow"></span></b><p class="hint" id="pcg"></p><div class="pcb"><button class="btn" data-pca="monoff" data-i="monoff"></button><button class="btn" data-pca="monon" data-i="monon"></button><button class="btn" data-pca="lock" data-i="lock"></button><button class="btn" data-pca="sleep" data-i="sleep"></button><button class="btn" data-pca="kill" data-i="kill" hidden></button><button class="btn" data-pca="closeall" data-i="closeall"></button><button class="btn" data-pca="shutdown" data-i="shut"></button><button class="btn gh" data-pca="cancel" data-i="cancel" hidden></button></div><p class="hint" data-i="pchint"></p></div><div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b><span data-i="scrt"></span></b><button class="btn" id="scrgo" data-i="scron"></button></div><div id="scrbox" hidden><img id="scr" alt=""><p class="hint" data-i="scrh"></p></div></div>
<div class="card"><b><span data-i="mouset"></span></b><div id="tp"><span data-i="tph"></span></div><div class="pcb"><button class="btn" data-ck="l" data-i="lclick"></button><button class="btn" data-ck="r" data-i="rclick"></button></div>
<div class="row" style="margin-top:10px"><input id="kb" dir="auto" style="flex:1"><button class="btn" id="kbgo" data-i="send"></button></div>
<div class="keys"><button class="btn gh" data-k="enter">⏎</button><button class="btn gh" data-k="back">⌫</button><button class="btn gh" data-k="esc">Esc</button><button class="btn gh" data-k="tab">Tab</button><button class="btn gh" data-k="space">␣</button><button class="btn gh" data-k="up">↑</button><button class="btn gh" data-k="down">↓</button><button class="btn gh" data-k="left">←</button><button class="btn gh" data-k="right">→</button><button class="btn gh" data-k="win">⊞</button><button class="btn gh" data-k="alt+tab">Alt+Tab</button><button class="btn gh" data-k="f11">F11</button><button class="btn gh" data-k="voldown">🔉</button><button class="btn gh" data-k="volup">🔊</button><button class="btn gh" data-k="playpause">⏯</button></div></div>
<div class="card"><b><span data-i="playt"></span></b><p class="hint" id="playn"></p><select id="playl"><option value="0" data-i="nolimit"></option><option value="60">1h</option><option value="120">2h</option><option value="180">3h</option><option value="240">4h</option><option value="300">5h</option><option value="360">6h</option></select></div>
<div class="card"><b><span data-i="clipt"></span></b><p class="hint" data-i="cliph"></p><textarea id="clip" rows="3" dir="auto" style="width:100%;margin-top:8px;background:var(--bg,#0d0f14);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:8px;font:inherit"></textarea><div class="pcb"><button class="btn" id="clipto" data-i="clipto"></button><button class="btn" id="clipfrom" data-i="clipfrom"></button></div></div>
<div class="card"><b><span data-i="devt"></span></b><div id="devl"></div><p class="hint" data-i="devh"></p></div>
</section>
</main><div class="toast" id="toast"></div><div class="off" id="off" hidden></div>
<script>
const RELAY=${relay ? 'true' : 'false'};const K=new URLSearchParams(location.hash.slice(1)).get('k')||new URLSearchParams(location.search).get('k');const $=(s)=>document.querySelector(s);let S={games:[],lib:[],watch:[],shows:[]},gt='inst',openShow=null;
try{localStorage.setItem('sbk',K)}catch{}
const T={ar:{ybrv0:"بدون إعلانات: مطفي",ybrv1:"بدون إعلانات: شغّال",ybrvh:"إعلانات الجوال من يوتيوب نفسه. شغّل هالزر وكل قائمة تفتح في تطبيق Brave بدون إعلانات",ybrvn:"كمّلها في Brave بدون إعلانات",ybrvx:"ما انفتح؟ ركّب تطبيق Brave على هالجهاز",hereB:"هنا",hereT:"شغّلها على هالجهاز",tapwhere:"اضغط على اللي تبيه يفتح في الكمبيوتر، و«هنا» يشغّله على هالجهاز.",pcoffhere:"الكمبيوتر مو متصل، بشغّلها هنا",wvstart:"يبدأ الفيديو…",wvline:"يوصّلك بالكمبيوتر مباشرة…",wvnone:"ما اشتغل ولا سيرفر على هالجهاز",wvlate:"الكمبيوتر ما رد. تأكد إنه شغّال والبرنامج مفتوح",wvother:"هالسيرفر ما ضبط، أجرّب غيره",wvretry:"جرّب مرة ثانية",wvsite:"مشغّل الموقع نفسه",wvours:"رجّع مشغّلي",wvadv:"لو ما ضبط معك شي:",more:'المزيد',onpc2:'شغّلها على الكمبيوتر',contw:'كمّل من وين وقفت',nowpc:'يشتغل الحين على الكمبيوتر',muarrib:'🗺️ معرّب',yadd:'أضف',ylists:'قوائمك',yrecent:'سمعتها مؤخراً',ysearch:'بحث',ylib:'مكتبتك',yhome:'الرئيسية',ynp:'يشتغل الحين',yqueue:'قائمة التشغيل',ysearchh:'دوّر على أي أغنية أو فنان، وتشتغل كاملة من يوتيوب.',yplay:'تشغيل',yshuffle:'عشوائي',yimport:'أضف قائمة أو أغاني',yimporth:'الصق رابط قائمة يوتيوب، أو رابط أغنية، أو اكتب أسماء أغاني (كل وحدة بسطر) وأنا أدوّرها.',yimportgo:'أضف',yaddto:'أضفها لـ',ygm:'صباح الخير',yga:'مساء الخير',yge:'مساء الخير',ythisweek:'هالأسبوع',ytotal:'المجموع',yhr:'س',ymin:'د',yemptylib:'ما عندك قوائم. اضغط ＋ وأضف أول قائمة.',ysongs:'أغنية',yemptylist:'القائمة فاضية.',ynew:'قائمة جديدة',yname:'اسم القائمة',yneedkey:'للبحث: حط مفتاح يوتيوب في الكمبيوتر (الإعدادات ← متقدم).',yneedkey2:'استيراد القوائم يحتاج مفتاح يوتيوب (الإعدادات ← متقدم). روابط الأغاني المفردة تشتغل بدونه.',yerr:'صار خطأ، جرّب بعدين.',yerr2:'الأغنية ما تشتغل، أروح اللي بعدها.',ynores:'ما لقيت شي.',ystatst:'ملخص استماعك',ytopsongs:'أكثر أغاني',ytopartists:'أكثر الفنانين',ytimes:'مرة',ynostats:'ما فيه شي للحين — سمّع شوي ويظهر هنا.',games:'🎮 ألعاب',watch:'🎬 مشاهدة',dl:'⬇ تحميل',clearall:'🧹 نظّف الكل',linking:'⚡ يحاول يتصل بالكمبيوتر مباشرة…',checking:'🔍 يتأكد إن المقطع وصل سليم…',again:'المقطع وصل ناقص، يعيد تحميله…',willgo:'يكمل من نفس المكان أول ما ترجع',fastdl:'حمّل بسرعة (720p)',origdl:'الجودة الأصلية',other:'غيرها',save:'حمّل',savenow:'احفظ (اختر وين)',preparing:'يجهّز المقطع…',secleft:'ثانية باقية',staging:'يركّب الملفات',updating:'تحديث',deck:'🎛️ ستريم ديك',dkedit:'تعديل',dkdone:'تم',dkadd:'زر جديد',dkpage:'صفحة',dkpgname:'اسم الصفحة',dkpgdel:'امسح الاسم عشان تحذفها',dkpgdelq:'أحذف صفحة',dkeditb:'تعديل الزر',dkdelq:'أحذف هالزر؟',e_name:'الاسم',e_icon:'الأيقونة',e_color:'اللون',e_does:'وش يسوي',e_save:'احفظ',keyhint:'اختر Ctrl/Shift/Alt/Win واكتب الزر (حرف أو f5 أو space…)',keybad:'الاختصار ناقص',pickgame:'اختر لعبة',t_media:'وسائط وصوت',t_key:'اختصار كيبورد',t_kairos:'كايروس',t_launch:'شغّل لعبة',t_text:'اكتب نص',t_url:'افتح رابط',t_pc:'أوامر الجهاز',t_mic:'اكتم المايك',t_appmute:'اكتم برنامج',t_page:'روح لصفحة',a_pp:'تشغيل / إيقاف',a_next:'التالي',a_prev:'السابق',a_vu:'علّي',a_vd:'وطّي',a_mute:'كتم',k_shot:'لقطة',k_save:'احفظ مقطع',k_rec:'سجّل',k_pause:'إيقاف مؤقت',k_buf:'التسجيل الدائم',p_lock:'قفل',p_sleep:'سكون',p_mon:'طفّ الشاشة',p_close:'سكّر كل النوافذ',p_kill:'سكّر اللعبة',mixer:'🎚️ ميكسر',music:'🎵 سبوتيفاي',musoff:'سبوتيفاي مو شغّال في الكمبيوتر. تقدر تشغّله منه، أو تسمع على جوالك من تحت.',musopen:'🎵 افتح سبوتيفاي في الكمبيوتر',musphone:'🎵 قوائمك والبحث',musphonehint:'▶ تشتغل هنا في الصفحة (بدون ما تطلع منها)، 💻 في الكمبيوتر، و📱 في تطبيق سبوتيفاي بجوالك.',musapp:'🎵 افتح سبوتيفاي في الجوال',musq:'وش تبي تسمع؟',spgm:'صباح الخير',spge:'مساء الخير',spyours:'قوائمك',spon:'يشتغل على',sppc:'الكمبيوتر',sppcplay:'شغّلها في الكمبيوتر (الصوت من الكمبيوتر)',sphere:'شغّلها في الجوال (الصوت من الجوال)',spapp:'افتحها في سبوتيفاي بالجوال',spcancel:'إغلاق',spphone:'الجوال',offsp:'الكمبيوتر مطفي، بس تقدر تسمع قوائمك من هنا.',spup:'نقّلها فوق',spdn:'نقّلها تحت',spaddmulti:'تقدر تلصق أكثر من رابط مرة وحدة (كل رابط بسطر)، وأجيب أسماءها وصورها.',spaddbad:'بعض الروابط مو روابط سبوتيفاي صحيحة.',spmoved:'رتّبتها',sphome:'الرئيسية',spsearch:'بحث',splibt:'مكتبتك',spliked2:'قائمة • أغانيك',spplaylist:'قائمة',spsearchh:'اكتب اسم الأغنية أو الفنان. 💻 يدوّر في سبوتيفاي الكمبيوتر، و📱 يفتح البحث في Brave.',spnoliked:'سبوتيفاي ما يسمح "الأغاني اللي عجبتني" تشتغل داخل الصفحة. حطها بقائمة عادية وأضفها بـ ＋، وتشتغل هنا.',spwhere:'🔊 وين تسمع؟',splib:'مكتبتي',spbrave:'افتح سبوتيفاي بالجوال في Brave',spliked:'الأغاني اللي عجبتني',spadd:'أضف قائمة',spaddt:'＋ أضف قائمة من سبوتيفاي',spaddh:'في تطبيق سبوتيفاي: افتح القائمة ← ⋯ ← مشاركة ← نسخ الرابط، والصقه هنا.',spaddn:'اسمها (مثلاً: سواقة)',spaddgo:'أضف',spdel:'شيلها من قوائمك',spdelq:'أشيل',sprec:'سمعتها مؤخراً',sprecpc:'دوّر عليها في الكمبيوتر',sprecph:'دوّر عليها في الجوال',musemb:'يشتغل هنا في الصفحة نفسها. لو سمعت ٣٠ ثانية بس من كل أغنية: سجّل دخولك في open.spotify.com بنفس المتصفح.',muspc:'💻',musph:'📱',dkhint:'تقدر تغيّر الأزرار وصورها وألوانها من البرنامج في الكمبيوتر: الإعدادات ← 🎛️ ستريم ديك.',dkempty:'ما فيه أزرار للحين. ضيفها من البرنامج في الكمبيوتر.',mxload:'يجيب أصوات البرامج…',mxhint:'كل برنامج يطلع فيه صوت يظهر هنا. اسحب لفوق وتحت، و🔇 يكتمه. عشان تنقل قناة اضغط عليها مطوّل.',mxmaster:'الصوت العام',mxmic:'صوتك (المايك)',mxhideq:'تخفي',mxhidet:'اخفيه هالمرة بس (يرجع إذا فتحت الصفحة من جديد)',mxhidep:'اخفيه دايمًا',mxhidden:'المخفية',mxforever:'(دايمًا)',mxnow:'(هالمرة)',mxback:'رجّعه',mxnone:'ما فيه شي مخفي',mxfail:'ما قدرت أوصل لأصوات الكمبيوتر',hasupd:'فيه تحديث جديد',playpc:'شغّلها على الكمبيوتر',updnow:'حدّثها الحين',chkupd:'شيّك على تحديث وحدّثها',updwait:'يجهّز التحديث…',upd1:'حدّث',left:'باقي',paused:'موقّف',dldone:'خلص',awayclip2:'وأنت برا البيت ما يشتغل هنا، بس تقدر تحمّله ⬇ وتحطه وين ما تبي.',awayclip:'وأنت برا البيت ما يشتغل المقطع هنا. اضغط ☁️ وينحط في OneDrive بصوت واحد، وشغّله من تطبيقه.',tocloud2:'للجوال (OneDrive)',clipt:'الحافظة المشتركة',cliph:'اكتب أو الصق هنا وأرسله للكمبيوتر (يصير جاهز تلصقه هناك)، أو خذ اللي منسوخ في الكمبيوتر.',clipto:'أرسل للكمبيوتر',clipfrom:'خذ من الكمبيوتر',clipempty:'الصق النص في الخانة أول',clipsent:'📋 وصل، الصقه في الكمبيوتر (Ctrl+V)',clipgot:'📋 نسخته في جوالك',clipshown:'📋 هذا اللي منسوخ في الكمبيوتر',clipnone:'الحافظة في الكمبيوتر فاضية',devt:'الأجهزة اللي تستخدم الرابط',devh:'🏠 = من واي فاي البيت، 🌍 = من برا. لو فيه جهاز مو لك: الإعدادات في الكمبيوتر ← الجوال ← اطرد كل الأجهزة.',thisdev:'هذا الجهاز',now:'الحين',minago:'دقيقة',hago:'ساعة',pint:'رمز التحكم',pinh:'اكتب الرمز اللي حطيته في إعدادات الكمبيوتر. ينحفظ في هذا الجوال.',pinok2:'🔓 تمام، الرمز انحفظ في جوالك',scrt:'شاشة الجهاز',scron:'شوف',scroff:'وقّف',scrh:'اضغط على أي مكان في الصورة ويضغط عليه في الكمبيوتر. توقف لحالها بعد ٣ دقايق بدون لمس.',mouset:'الماوس والكيبورد',tph:'حرّك إصبع = الماوس • لمسة = ضغطة • إصبعين = تمرير • لمسة بإصبعين = يمين',lclick:'ضغطة يسار',rclick:'ضغطة يمين',send:'أرسل',playt:'وقت اللعب اليوم',nolimit:'بدون حد',playmin:'لعبت اليوم',limitset:'✓ انحفظ الحد',updt:'تحديثات جاهزة',updall:'حدّث الكل',updsure:'ستيم بيعيد تشغيله، متأكد؟',nightt:'⏰ حمّل في وقت تختاره',nighth:'أي ساعة تناسبك، الصبح أو الليل. لما يكون شغّال، أي تحميل تبدأه من الجوال يستنى لين يجي الوقت، ولما يخلص الوقت يوقف ويكمل في وقته الجاي.',nightto:'إلى',ngall:'✓ يحمّل طول اليوم (نفس الساعة للبداية والنهاية)',ngwin:'✓ يحمّل من %a إلى %b',nightfrom:'من',nightq:'ينتظر وقته:',awayeps:'وأنت برا البيت ما تقدر تشغّل الحلقة هنا مباشرة. اضغط ☁️ وتنحط في OneDrive وشغّلها من تطبيقه، أو 🖥 وتشتغل على الكمبيوتر.',bravet:'🛡️ افتح المواقع بدون إعلانات (Brave)',braveh:'المواقع تنفتح في متصفح Brave اللي يحجب الإعلانات. لازم يكون Brave مثبت في جوالك.',braveon:'🛡️ المواقع بتنفتح في Brave',braveoff:'المواقع بتنفتح في المتصفح العادي',files:'📁 مشترك',sharedt:'الملفات المشتركة',sharedh:'مجلد في OneDrive بين جهازك وجوالك. افتحه من تطبيق OneDrive في جوالك وتقدر تحمّل الحلقة وتتابعها حتى بدون نت. وأي ملف تحطه فيه من الجوال يوصل للجهاز. الحلقة تنحذف لحالها بعد ما تتابعها، أو بعد أسبوعين.',noshared:'فاضي. اضغط ☁️ جنب أي حلقة وتنحط هنا.',tocloud:'حطها في المجلد المشترك',cloudok:'☁️ انحطت في المجلد المشترك، تطلع في OneDrive بجوالك أول ما ترتفع',uploading:'يرتفع',deleted:'🗑 انحذف',hideit:'شيله من القائمة',hidden:'✓ شلته، الملف نفسه ما انحذف',cantdl:'🚫 لا تستطيع تحميلها عن بعد',sure2:'متأكد؟ ✕',pauseall:'يوقف كل ستيم؟',cleared:'✓ نظّفت القائمة',queued:'⏳ بالطابور',pc:'💻 الجهاز',pcnow:'جهازك',pcgame:'شغّال الحين:',pcidle:'ما فيه لعبة شغّالة',lock:'🔒 قفل الشاشة',sleep:'😴 سكون',kill:'✖ سكّر اللعبة',closeall:'🧹 سكّر كل النوافذ',shut:'⏻ إطفاء',cancel:'↩ ألغِ الإطفاء',sure:'متأكد؟ اضغط مرة ثانية',pcok:'تم',pchint:'الإطفاء يصير بعد ٣٠ ثانية، وتقدر تلغيه من هنا قبلها. السكون ما تقدر تلغيه من الجوال، لأن الجهاز وهو نايم ما يسمع أحد. لو تبي ترجع بسرعة، طفّ الشاشة بداله.',monoff:'🌑 طفّ الشاشة',monon:'💡 شغّل الشاشة',shots:'📸 لقطاتي',shothint:'مرتبة حسب اللعبة. اضغط أي لقطة أو مقطع، وبعدها ⬇ حمّل، وبعدها تختار وين تحطه (الصور، الملفات، أي تطبيق).',inst:'مثبتة',lib:'مكتبتي',search:'دوّر على لعبة…',none:'ما فيه شي هنا',vol:'الصوت',startdl:'ابدأ تحميل',maghint:'الصق رابط magnet وأنا أبدأ التحميل في الكمبيوتر.',go:'ابدأ',dls:'التحميلات',nodl:'ما فيه تحميلات',onpc:'يشتغل في الكمبيوتر',fail:'ما قدرت',lunch:'▶ في الكمبيوتر',cont:'كمّل هنا',here:'▶ هنا',down:'⬇ نزّلها',back:'→ رجوع',sites:'📺 مواقعك',favs:'⭐ المفضلة',others:'📺 الباقي',nofav:'اضغط ☆ جنب أي موقع عشان يطلع هنا.',favt:'مفضلة',instc:'حطه على شاشة جوالك',instios:'من زر المشاركة تحت ← "إضافة إلى الشاشة الرئيسية". يصير له أيقونة ويفتح مثل التطبيق.',instand:'من ⋮ فوق ← "إضافة إلى الشاشة الرئيسية". يصير له أيقونة ويفتح مثل التطبيق.',insta:'يصير له أيقونة ويفتح مثل التطبيق.',instgo:'📲 ثبّته',savebtn:'احفظ',pastehint:'اضغط مطولاً على الخانة واختر لصق',pin:'وين وصلت',pastelink:'رابط الحلقة اللي وصلتها (من المتصفح: مشاركة ← نسخ الرابط، وبعدين 📋)',usecopied:'أحفظ الرابط اللي نسخته؟',minute:'الدقيقة (اختياري)',pinok:'✓ انحفظ، الكمبيوتر بيكمل من هنا',badlink:'هذا مو رابط',wasat:'وين وصلت في',shows:'🎞️ حلقاتي ومقاطعي',ep:'حلقة',nomusic:'ما فيه شي شغّال',hi:'هلا',dlstart:'⬇ بدأ التحميل في الكمبيوتر',install:'⬇ نزّل',saved:'محفوظ',dead:'ميت',fixed:'📌 فيه رابط ثابت ما يتغير لو تغيّر عنوان الكمبيوتر',use:'استخدمه',offline:'البرنامج مو متصل… لو الكمبيوتر شغّال تقدر تشغّله من هنا',startpc:'شغّل البرنامج',nomkv:'لو ما اشتغلت هنا (mkv) نزّلها وافتحها بـ VLC',hat:'على الراس',color:'لونه',hair:'الشعر',kind:'الشكل',boy:'👦 ولد',girl:'👧 بنت',def:'افتراضي',okk:'تم ✓',wtch:'🌐 كمّل بالمتصفح',onpcw:'🖥 افتحه بالكمبيوتر',wvplay:'شغّل',offlast:'هذي آخر معلومات وصلتني من الكمبيوتر:',wvhint:'تشتغل هنا بدون إعلانات: الكمبيوتر يفتح الموقع ويعطيك المشغّل بس',wvget:'الكمبيوتر يجيب الفيديو بدون إعلانات…',wvload:'الكمبيوتر يفتح الحلقة ويجهّز المشغّل… (أول مرة تاخذ ثواني)',wvfail:'ما قدرت أطلع المشغّل من هالصفحة',wvopen:'افتحها بالمتصفح',wvsrv:'السيرفرات (لو واحد ما اشتغل جرّب غيره، وأتذكر اللي تختاره):',wvsrv1:'سيرفر',wvnext:'الحلقة التالية',wvprev:'السابقة',wveps:'الحلقات',ep1:'الحلقة',wvnosbh:'المشغّل مقفول عشان ما يفتح إعلانات.',wvnosb:'ما اشتغل؟ افتح القفل',wvsafe:'رجّع القفل'},
en:{ybrv0:"No ads: off",ybrv1:"No ads: on",ybrvh:"On the phone the ads come from YouTube itself. Turn this on and every list opens in the Brave app, without ads",ybrvn:"Carry on in Brave, without ads",ybrvx:"Nothing opened? Install the Brave app on this device",hereB:"Here",hereT:"Play on this device",tapwhere:"Tap one to open it on the PC, or Here to play it on this device.",pcoffhere:"The PC is not connected, playing here",wvstart:"Starting…",wvline:"Connecting straight to the PC…",wvnone:"No server would play on this device",wvlate:"The PC did not answer. Check it is on and the app is open",wvother:"That server did not work, trying another",wvretry:"Try again",wvsite:"The site's own player",wvours:"Back to my player",wvadv:"If nothing works:",more:'More',onpc2:'Play on the PC',contw:'Continue watching',nowpc:'Playing on the PC now',muarrib:'🗺️ Muarrib',yadd:'Add',ylists:'Your playlists',yrecent:'Recently played',ysearch:'Search',ylib:'Your Library',yhome:'Home',ynp:'Now playing',yqueue:'Queue',ysearchh:'Search any song or artist — plays in full from YouTube.',yplay:'Play',yshuffle:'Shuffle',yimport:'Add a playlist or songs',yimporth:'Paste a YouTube playlist link, a song link, or type song names (one per line) and I will find them.',yimportgo:'Add',yaddto:'Add to',ygm:'Good morning',yga:'Good evening',yge:'Good evening',ythisweek:'This week',ytotal:'All time',yhr:'h',ymin:'m',yemptylib:'No playlists yet. Press + to add your first one.',ysongs:'songs',yemptylist:'This playlist is empty.',ynew:'New playlist',yname:'Playlist name',yneedkey:'To search: add a YouTube key on the PC (Settings, Advanced).',yneedkey2:'Importing playlists needs a YouTube key (Settings, Advanced). Single song links work without it.',yerr:'Something went wrong, try again.',yerr2:'That track would not play, skipping.',ynores:'Nothing found.',ystatst:'Your listening',ytopsongs:'Top songs',ytopartists:'Top artists',ytimes:'plays',ynostats:'Nothing yet — listen a bit and it shows here.',games:'🎮 Games',watch:'🎬 Watch',dl:'⬇ Downloads',clearall:'🧹 Clear all',linking:'⚡ Trying a direct line to the PC…',checking:'🔍 Checking the clip arrived intact…',again:'The clip arrived damaged, fetching it again…',willgo:'carries on from here when you come back',fastdl:'Fast download (720p)',origdl:'Original quality',other:'Other',save:'Download',savenow:'Save (choose where)',preparing:'Getting the clip ready…',secleft:'s left',staging:'Installing files',updating:'Update',deck:'🎛️ Stream Deck',dkedit:'Edit',dkdone:'Done',dkadd:'New button',dkpage:'Page',dkpgname:'Page name',dkpgdel:'clear the name to delete it',dkpgdelq:'Delete page',dkeditb:'Edit button',dkdelq:'Delete this button?',e_name:'Name',e_icon:'Icon',e_color:'Colour',e_does:'What it does',e_save:'Save',keyhint:'Pick Ctrl/Shift/Alt/Win and type the key (a letter, f5, space…)',keybad:'The shortcut is incomplete',pickgame:'Pick a game',t_media:'Media & volume',t_key:'Keyboard shortcut',t_kairos:'Kairos',t_launch:'Launch a game',t_text:'Type text',t_url:'Open a link',t_pc:'PC commands',t_mic:'Mute the mic',t_appmute:'Mute an app',t_page:'Go to a page',a_pp:'Play / pause',a_next:'Next',a_prev:'Previous',a_vu:'Louder',a_vd:'Quieter',a_mute:'Mute',k_shot:'Screenshot',k_save:'Save clip',k_rec:'Record',k_pause:'Pause recording',k_buf:'Replay buffer',p_lock:'Lock',p_sleep:'Sleep',p_mon:'Screen off',p_close:'Close all windows',p_kill:'Close the game',mixer:'🎚️ Mixer',music:'🎵 Spotify',musoff:'Spotify is not running on the PC. Start it there, or listen on your phone below.',musopen:'🎵 Open Spotify on the PC',musphone:'🎵 Playlists & search',musphonehint:'▶ plays right here in this page (you stay on it), 💻 on the PC, 📱 in the Spotify app on your phone.',musapp:'🎵 Open Spotify on the phone',musq:'What do you want to listen to?',spgm:'Good morning',spge:'Good evening',spyours:'Your playlists',spon:'Playing on',sppc:'PC',sppcplay:'Play on the PC (sound from the PC)',sphere:'Play on the phone (sound from the phone)',spapp:'Open in the Spotify app on the phone',spcancel:'Close',spphone:'Phone',offsp:'The PC is off, but you can still play your playlists here.',spup:'Move up',spdn:'Move down',spaddmulti:'Paste several links at once (one per line) and I will fetch their names and covers.',spaddbad:'Some links are not valid Spotify links.',spmoved:'Reordered',sphome:'Home',spsearch:'Search',splibt:'Your Library',spliked2:'Playlist • your songs',spplaylist:'Playlist',spsearchh:'Type a song or artist. 💻 searches Spotify on the PC, 📱 opens the search in Brave.',spnoliked:'Spotify does not let Liked Songs play inside a page. Put them in a normal playlist and add it with ＋, then it plays here.',spwhere:'🔊 Listen on',splib:'My library',spbrave:'Open Spotify on the phone in Brave',spliked:'Liked Songs',spadd:'Add playlist',spaddt:'＋ Add a Spotify playlist',spaddh:'In the Spotify app: open the playlist ← ⋯ ← Share ← Copy link, and paste it here.',spaddn:'Name (e.g. Driving)',spaddgo:'Add',spdel:'Remove from your playlists',spdelq:'Remove',sprec:'Recently played',sprecpc:'Find it on the PC',sprecph:'Find it on the phone',musemb:'Plays right here in this page. If you only hear 30 seconds of each song: sign in at open.spotify.com in this same browser.',muspc:'💻',musph:'📱',dkhint:'Change the buttons, pictures and colours in the app on the PC: Settings → 🎛️ Stream Deck.',dkempty:'No buttons yet. Add them in the app on the PC.',mxload:'Getting the apps’ sound…',mxhint:'Every app playing sound shows up here. Slide up and down; 🔇 mutes it.',mxmaster:'Main volume',mxmic:'Your mic',mxhideq:'Hide',mxhidet:'Hide for now (back when the page opens again)',mxhidep:'Hide for good',mxhidden:'Hidden',mxforever:'(for good)',mxnow:'(for now)',mxback:'Show',mxnone:'Nothing is hidden',mxfail:'Couldn’t reach the PC’s sound',hasupd:'An update is out',playpc:'Play it on the PC',updnow:'Update now',chkupd:'Check for an update',updwait:'Getting it ready…',upd1:'Update',left:'',paused:'Paused',dldone:'Done',awayclip2:'Away from home it cannot play here, but you can download ⬇ it and put it wherever you like.',awayclip:'Away from home the clip cannot play here. Tap ☁️ to put it in OneDrive (one sound track) and play it from its app.',tocloud2:'To phone (OneDrive)',clipt:'Shared clipboard',cliph:'Type or paste here and send it to the PC (ready to paste there), or take what is copied on the PC.',clipto:'Send to PC',clipfrom:'Take from PC',clipempty:'Paste the text in the box first',clipsent:'📋 Sent, paste it on the PC (Ctrl+V)',clipgot:'📋 Copied to your phone',clipshown:'📋 This is what the PC has copied',clipnone:'The PC clipboard is empty',devt:'Devices using the link',devh:'🏠 = home Wi-Fi, 🌍 = from outside. If one is not yours: PC settings → Phone → kick all devices.',thisdev:'this device',now:'now',minago:'min ago',hago:'h ago',pint:'Control PIN',pinh:'Type the PIN you set in the PC settings. It is kept on this phone.',pinok2:'🔓 Done, the PIN is saved on this phone',scrt:'PC screen',scron:'View',scroff:'Stop',scrh:'Tap anywhere on the picture to click there on the PC. Stops by itself after 3 minutes without a touch.',mouset:'Mouse & keyboard',tph:'Move a finger = mouse • tap = click • two fingers = scroll • two-finger tap = right click',lclick:'Left click',rclick:'Right click',send:'Send',playt:'Play time today',nolimit:'No limit',playmin:'Played today',limitset:'✓ Limit saved',updt:'Updates ready',updall:'Update all',updsure:'Steam will restart, sure?',nightt:'⏰ Download at a time you pick',nighth:'Any hours you like, morning or night. When on, downloads you start from the phone wait for your hours, pause when they end and carry on next time.',nightto:'to',ngall:'✓ Downloads all day (same start and end hour)',ngwin:'✓ Downloads from %a to %b',nightfrom:'From',nightq:'Waiting for its time:',awayeps:'Away from home an episode cannot play here directly. Tap ☁️ to put it in OneDrive and play it from its app, or 🖥 to play it on the PC.',bravet:'🛡️ Open sites without ads (Brave)',braveh:'Sites open in the Brave browser, which blocks ads. Brave must be installed on your phone.',braveon:'🛡️ Sites will open in Brave',braveoff:'Sites will open in your usual browser',files:'📁 Shared',sharedt:'Shared files',sharedh:'A OneDrive folder between your PC and your phone. Open it in the OneDrive app to download an episode and watch it even offline. Anything you put there from the phone reaches the PC. An episode is removed by itself once you watch it, or after two weeks.',noshared:'Empty. Tap ☁️ next to any episode to put it here.',tocloud:'Put it in the shared folder',cloudok:'☁️ In the shared folder; it shows in OneDrive on your phone once uploaded',uploading:'uploading',deleted:'🗑 Deleted',hideit:'Hide it',hidden:'✓ Hidden, the file itself is kept',cantdl:'🚫 This game cannot be downloaded remotely',sure2:'Sure? ✕',pauseall:'Pause all Steam?',cleared:'✓ List cleared',queued:'⏳ Queued',pc:'💻 PC',pcnow:'Your PC',pcgame:'Running now:',pcidle:'No game running',lock:'🔒 Lock',sleep:'😴 Sleep',kill:'✖ Close game',closeall:'🧹 Close all windows',shut:'⏻ Shut down',cancel:'↩ Cancel shutdown',sure:'Sure? Tap again',pcok:'Done',pchint:'Shutdown waits 30 seconds, and you can cancel it from here. Sleep cannot be undone from the phone (a sleeping PC hears nobody); to come back quickly, turn the screen off instead.',monoff:'🌑 Screen off',monon:'💡 Screen on',shots:'📸 Captures',shothint:'Tap a capture to see it big, then ⬇ saves it to your phone (iPhone: long-press the picture → Save).',inst:'Installed',lib:'Library',search:'Search games…',none:'Nothing here',vol:'Volume',startdl:'Start a download',maghint:'Paste a magnet link and the PC starts downloading.',go:'Start',dls:'Downloads',nodl:'No downloads',onpc:'Starting on the PC',fail:'Could not do it',lunch:'▶ On PC',cont:'Continue here',here:'▶ Here',down:'⬇ Download',back:'← Back',sites:'📺 Your sites',favs:'⭐ Favourites',others:'📺 Everything else',nofav:'Tap ☆ next to a site to pin it here.',favt:'Favourite',instc:'Put it on your home screen',instios:'Share button → "Add to Home Screen". It gets an icon and opens like an app.',instand:'⋮ menu → "Add to Home screen". It gets an icon and opens like an app.',insta:'It gets an icon and opens like an app.',instgo:'📲 Install',savebtn:'Save',pastehint:'Long-press the box and choose Paste',pin:'Where I got to',pastelink:'Link of the episode you reached (browser: Share → Copy link, then 📋)',usecopied:'Save the link you copied?',minute:'Minute (optional)',pinok:'✓ Saved, the PC will continue from here',badlink:'That is not a link',wasat:'Where did you get to in',shows:'🎞️ My episodes & videos',ep:'episodes',nomusic:'Nothing playing',hi:'Hi',dlstart:'⬇ Download started on the PC',install:'⬇ Get',saved:'Saved',dead:'Dead',fixed:'📌 A fixed link exists that keeps working if the PC address changes',use:'Use it',offline:'The app is not reachable… if the PC is on you can start it from here',startpc:'Start the app',nomkv:'If it will not play here (mkv), download it and open it in VLC',hat:'Headwear',color:'Colour',hair:'Hair',kind:'Look',boy:'👦 Boy',girl:'👧 Girl',def:'Default',okk:'Done ✓',wtch:'🌐 Continue in browser',onpcw:'🖥 Open on PC',wvplay:'Play',offlast:'This is the last list the PC sent:',wvhint:'Plays here without ads: the PC opens the site and hands you just the player',wvget:'The PC is getting the video, without ads…',wvload:'The PC is opening the episode and getting the player ready… (the first time takes a few seconds)',wvfail:'Could not find the player on this page',wvopen:'Open in the browser',wvsrv:'Servers (if one will not play, try another; I remember your pick):',wvsrv1:'Server',wvnext:'Next episode',wvprev:'Previous',wveps:'Episodes',ep1:'Episode',wvnosbh:'The player is locked so it cannot open ads.',wvnosb:'Not playing? Unlock it',wvsafe:'Lock it again'}};
let L=T.ar;const t=(k)=>L[k]||T.ar[k]||k;
/* one set of line icons for the whole page */
const IP={phone:'M8 3h8a1.8 1.8 0 0 1 1.8 1.8v14.4A1.8 1.8 0 0 1 16 21H8a1.8 1.8 0 0 1-1.8-1.8V4.8A1.8 1.8 0 0 1 8 3zM11 18h2',tab:'M5.5 3.5h13A1.5 1.5 0 0 1 20 5v14a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V5a1.5 1.5 0 0 1 1.5-1.5zM11 17.8h2',web:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17',pin:'M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.300-6.500 11-6.500 11zM12 7.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z',games:'M7 8h10a5 5 0 0 1 4.8 3.7l.9 3.6a2.6 2.6 0 0 1-4.4 2.4L16.5 16h-9l-1.8 1.7a2.6 2.6 0 0 1-4.4-2.4l.9-3.6A5 5 0 0 1 7 8zM8 10.5v3M6.5 12h3M15.5 11.2v.1M17.8 13v.1',watch:'M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5zM8 20.5h8M10.2 8.5v5l4.3-2.5z',dl:'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15',shots:'M4 7.5h3l1.5-2.5h7L17 7.5h3A1.5 1.5 0 0 1 21.5 9v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5zM12 9.7a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',deck:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',mixer:'M6 4v8M6 16v4M12 4v3M12 11v9M18 4v10M18 18v2M3.5 14h5M9.5 9h5M15.5 16h5',pc:'M4 4.5h16A1.5 1.5 0 0 1 21.5 6v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 15V6A1.5 1.5 0 0 1 4 4.5zM9 20.5h6M12 16.5v4',muarrib:'M9 4L3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5zM9 4v13M15 6.5v13',more:'M5 12h.01M12 12h.01M19 12h.01',monoff:'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',monon:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',sleep:'M4 7h7l-7 9h7M14 4.5h6l-6 7h6',kill:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6',closeall:'M4 7h11v11H4zM8 7V4h12v12h-5M7.5 10.5l4 4M11.5 10.5l-4 4',shut:'M12 3.5v8M7 6.5a7.5 7.5 0 1 0 10 0',cancel:'M4 9h10a5.5 5.5 0 0 1 0 11H8M8 5L4 9l4 4',play:'M8 5.5v13l10.5-6.5z',cloud:'M7 18.5a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 8zM12 17v-5M9.8 13.8L12 11.6l2.2 2.2',back:'M9 5l7 7-7 7',star:'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.8l-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z'};
const ico=(k)=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(IP[k]||'')+'"/></svg>';
const bare=(s)=>String(s).replace(/^[^\\p{L}\\p{N}(＋«]+/u,'');
const put=(e)=>{const k=e.dataset.i,x=bare(t(k));if(IP[k]&&e.closest('.tabs,.pcb'))e.innerHTML=ico(k)+'<span>'+esc(x)+'</span>';else e.textContent=x};
const hTitle=()=>{const b=document.querySelector('.tabs button.on');$('#hT').textContent=b?bare(t(b.dataset.i)):''};
/* the colour of the theme you're on, on the PC, here too (dark ones are lifted so they read on this background) */
function setAcc(h){const m=/^#([0-9a-f]{6})$/i.exec(String(h||'').trim());if(!m)return;let c=[0,2,4].map((i)=>parseInt(m[1].slice(i,i+2),16));const lum=()=>(c[0]*299+c[1]*587+c[2]*114)/255000;for(let i=0;i<8&&lum()<.55;i++)c=c.map((v)=>Math.round(v+(255-v)*.18));document.documentElement.style.setProperty('--acc','rgb('+c.join()+')');try{localStorage.setItem('sbAcc',h)}catch(e){}}
try{setAcc(localStorage.getItem('sbAcc'))}catch(e){}
function lang(l){L=T[l]||T.ar;document.documentElement.lang=l;document.documentElement.dir=l==='en'?'ltr':'rtl';document.querySelectorAll('[data-i]').forEach(put);hTitle();$('#q').placeholder=t('search');const mq=$('#musQ');if(mq)mq.placeholder=t('musq');}
const esc=(s)=>String(s??'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hue=(s)=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,7);
const img=(p,w)=>RELAY?(w||''):(p?'/img/'+p+'?k='+K:'');
/* from anywhere, pictures kept on the PC come through the relay as small thumbnails (and stand in for web pictures that fail) */
/* sites open in Brave (ad-free) when you turn it on */
let brave=false;try{brave=localStorage.getItem('sbBrave')==='1'}catch{}
const viaBrave=(u)=>brave&&/^https?:/i.test(u)?'brave://open-url?url='+encodeURIComponent(u):u;
const pimg=(p,w)=>{if(!RELAY)return p?'<img loading="lazy" src="/img/'+p+'?k='+K+'" onerror="imAgain(this)" onload="fitImg(this)">':'';if(w)return '<img loading="lazy" src="'+esc(w)+'"'+(p?' data-fb="'+p+'"':'')+' onerror="rpFail(this)" onload="fitImg(this)">';return p?'<img data-rp="'+p+'" alt="" onload="fitImg(this)">':'';};
/* a picture that didn't come is asked for again (3 times, a little later each time) before its letter stands in */
function imAgain(el){const n=el._n=(el._n||0)+1;if(n>3){el.remove();return}el.style.opacity=0;el.addEventListener('load',()=>{el.style.opacity=''},{once:true});const u=el.src.replace(/&r=\\d+$/,'');setTimeout(()=>{if(el.isConnected)el.src=u+(u.indexOf('/img/')>=0?'&r='+n:'')},1300*n)}
/* a picture much wider than its tile (a banner, a logo) or a small icon is shown whole on a soft backdrop instead of cropped and blown up */
function fitImg(el){const w=el.naturalWidth,h=el.naturalHeight,b=el.parentNode;if(!w||!h||!b)return;b.classList.add('has');const tr=b.clientWidth/Math.max(1,b.clientHeight),ir=w/h;if(w<160||ir>tr*1.3||ir<tr/1.3){el.classList.add(w<160?'fit':'fitb');b.style.setProperty('--bg','url('+JSON.stringify(el.src)+')');b.classList.add('hasbg')}}
const RC={},RQ=[];let RN=0;
/* pictures through the relay: three at a time (all at once, some got lost on the way), asked for again when lost, and kept on this device so they show with the PC off too */
const rpBox=('caches' in window)?caches.open('sbimg').catch(()=>null):Promise.resolve(null);
function rpLoad(el){const id=el.dataset.rp;if(!id)return;el.removeAttribute('data-rp');if(RC[id]){el.src=RC[id];return}rpBox.then((c)=>c&&c.match('/sbimg/'+id)).then((x)=>x?x.text():'').catch(()=>'').then((d)=>{if(d){RC[id]=d;el.src=d}else{RQ.push({el:el,id:id,n:0});rpPump()}})}
function rpPump(){while(RN<3&&RQ.length){const q=RQ.shift();if(!q.el.isConnected)continue;if(RC[q.id]){q.el.src=RC[q.id];continue}RN++;
 call('img',{id:q.id}).then((r)=>{if(r&&r.d){RC[q.id]=r.d;q.el.src=r.d;rpBox.then((c)=>c&&c.put('/sbimg/'+q.id,new Response(r.d))).catch(()=>{});return true}return false}).catch(()=>false).then((ok)=>{RN--;if(!ok){if(++q.n<4)setTimeout(()=>{RQ.push(q);rpPump()},2000*q.n);else q.el.remove()}rpPump()})}}
const rpObs=('IntersectionObserver' in window)?new IntersectionObserver((es)=>es.forEach((e)=>{if(e.isIntersecting){rpObs.unobserve(e.target);rpLoad(e.target)}}),{rootMargin:'400px'}):null;
let rpT=0;function rpScan(){clearTimeout(rpT);rpT=setTimeout(()=>document.querySelectorAll('img[data-rp]').forEach((el)=>rpObs?rpObs.observe(el):rpLoad(el)),50)}
function rpFail(el){const f=el.dataset.fb;if(f){el.removeAttribute('data-fb');el.removeAttribute('onerror');el.removeAttribute('src');el.dataset.rp=f;rpScan()}else imAgain(el)}
if(RELAY)new MutationObserver(rpScan).observe(document.documentElement,{childList:true,subtree:true});
const clock=(s)=>{s=Math.floor(s||0);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};
const toast=(m)=>{const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(e._h);e._h=setTimeout(()=>e.classList.remove('show'),2200)};
// on your Wi-Fi the page talks to the PC directly; from anywhere else it goes through a free relay (the app on the PC answers)
const SIG='wss://0.peerjs.com/peerjs?key=peerjs';let ws=null,wsOpen=false,wq=[],calls=new Map(),skew=0,parts=new Map();
${relay ? fs.readFileSync(path.join(__dirname, 'line.js'), 'utf8').replace(/\r/g, '').replace(/^\/\/.*\n/gm, '') : ''}const LINE=RELAY?SBLine(K||''):null;
function relayConn(){const r=()=>Math.random().toString(36).slice(2,12);ws=new WebSocket(SIG+'&id=sbp'+r()+'&token='+r()+'&version=1.5.4');let hb=0;
 ws.onopen=()=>{hb=setInterval(()=>{try{ws.send('{"type":"HEARTBEAT"}')}catch{}},5000)};
 ws.onmessage=(e)=>{wsAt=Date.now();let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN'){wsOpen=true;wq.splice(0).forEach((f)=>f())}
  else if(m.type==='CANDIDATE'&&m.payload&&m.payload.sb&&m.payload.sb.t==='res'){const x=m.payload.sb,c=calls.get(x.id);if(!c)return;const p=parts.get(x.id)||[];p[x.i]=x.d;parts.set(x.id,p);if(p.filter((v)=>v!=null).length===x.n){parts.delete(x.id);calls.delete(x.id);LINE.then((L)=>L.open(p.join(''),'r'+x.id)).then(c.res,c.rej)}}};
 const me=ws;ws.onclose=()=>{if(me!==ws)return;me.onclose=null;wsOpen=false;clearInterval(hb);for(const c of calls.values())c.rej(new Error('line'));calls.clear();parts.clear();setTimeout(relayConn,1200)};}
/* back to this page after a while: the phone closed the line behind it without a word, so a new one is opened right away */
let wsAt=0;if(RELAY)document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ws&&Date.now()-wsAt>7000){const o=ws;try{o.close()}catch{}o.onclose&&o.onclose()}});
if(RELAY)relayConn();
let DEVID='';try{DEVID=localStorage.getItem('sbDev')||''}catch{}if(!DEVID){DEVID=Math.random().toString(36).slice(2,14);try{localStorage.setItem('sbDev',DEVID)}catch{}}
const DEVNAME=(()=>{const u=navigator.userAgent;if(/iPad/.test(u))return'iPad';if(/iPhone/.test(u))return'iPhone';const a=/Android[^;)]*;[ ]*([^;)]+?)[ ]*(Build|[)])/.exec(u);if(a)return a[1].trim().slice(0,30);if(/Android/.test(u))return'Android';if(/Windows/.test(u))return'Windows';if(/Mac/.test(u))return'Mac';return'جهاز'})();
const DEV={id:DEVID,name:DEVNAME};
function call(kind,body){body=Object.assign({},body||{},{dev:DEV});if(!RELAY)return kind==='state'?fetch('/api/state?k='+K+'&d='+DEVID+'&n='+encodeURIComponent(DEVNAME),{cache:'no-store'}).then((r)=>r.json()):fetch('/api/cmd?k='+K,{method:'POST',body:JSON.stringify(body)}).then((r)=>r.json());
 return new Promise((res,rej)=>{const go=async(again)=>{const L=await LINE,id=L.rid();
  /* the PC only takes a fresh question; when the two clocks differ it answers with its own time, and the question goes again */
  calls.set(id,{rej,res:(r)=>{if(r&&r.clock&&again!==1){skew=r.clock-Date.now();go(1).catch(rej)}else res(r)}});
  try{ws.send(JSON.stringify({type:'CANDIDATE',dst:L.id,payload:{type:'data',candidate:{candidate:'',sdpMid:'0',sdpMLineIndex:0},sb:{t:'api',id,e:await L.seal({kind,body,at:Date.now()+skew,z:L.canZip},'q'+id)},connectionId:'sb'}}))}catch(err){}setTimeout(()=>{if(calls.has(id)){calls.delete(id);parts.delete(id);rej(new Error('timeout'))}},body.type==='webResolve'||body.type==='webMedia'?45000:15000)};const run=()=>go().catch(rej);wsOpen?run():wq.push(run)});}
const cmd=(o)=>call('cmd',o).catch(()=>({ok:false}));
document.querySelectorAll('.tabs button[data-t]').forEach((b)=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach((x)=>x.classList.toggle('on',x===b));hTitle();$('#moreB').classList.toggle('on',b.classList.contains('mr'));scrollTo(0,0);for(const s of ['games','watch','dl','shots','files','deck','mixer','pc'])$('#'+s).hidden=s!==b.dataset.t;onTab(b.dataset.t);try{localStorage.setItem('sbtab',b.dataset.t)}catch{}});
function sheet(html){document.querySelector('.asheet')?.remove();const d=document.createElement('div');d.className='asheet';d.innerHTML='<div class="ash">'+html+'</div>';document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('on'));d.shut=()=>{d.classList.remove('on');setTimeout(()=>d.remove(),200)};d.addEventListener('click',(e)=>{if(e.target===d||e.target.closest('[data-x]'))d.shut()});return d}
$('#moreB').onclick=()=>{const L=[...document.querySelectorAll('.tabs .mr')],d=sheet('<div class="ashh"><b>'+esc(t('more'))+'</b><button class="btn gh" data-x aria-label="close">✕</button></div><div class="mgrid">'+L.map((b,i)=>'<button data-m="'+i+'"'+(b.classList.contains('on')?' class="on"':'')+'>'+b.innerHTML+'</button>').join('')+'</div>');d.querySelectorAll('[data-m]').forEach((x)=>x.onclick=()=>{d.shut();L[x.dataset.m].click()})};
document.querySelectorAll('[data-g]').forEach((b)=>b.onclick=()=>{gt=b.dataset.g;document.querySelectorAll('[data-g]').forEach((x)=>x.classList.toggle('on',x===b));drawGames();});
const tile=(g,extra)=>'<button class="g n" style="--h:'+hue(g.name)+'" data-id="'+esc(g.id)+'" data-kind="'+(g.tor?'tor':g.owned?'own':'game')+'"><i class="ga"><span class="ini">'+esc((g.name||'?')[0])+'</span>'+pimg(g.pic,g.web)+(extra?'<em>'+extra+'</em>':'')+'</i><b>'+esc(g.name)+'</b></button>';
const gb=(n)=>(n/1073741824).toFixed(n>10737418240?0:1)+' GB';
/* one download as a tidy card: name and % on top, the bar, then size • speed • time left (numbers kept left-to-right) */
const SPD={};const rate=(id,done)=>{const now=Date.now(),p=SPD[id];if(!p||done<p.d){SPD[id]={d:done,at:now,v:0};return 0}const dt=(now-p.at)/1000;if(dt>=1.5){const v=Math.max(0,(done-p.d)/dt);p.v=p.v?p.v*.6+v*.4:v;p.d=done;p.at=now}return p.v};
const sz=(n)=>n>=1073741824?(n/1073741824).toFixed(n>=107374182400?0:1)+' GB':Math.max(0,Math.round(n/1048576))+' MB';
const spdTxt=(v)=>v>=1048576?(v/1048576).toFixed(v>=10485760?0:1)+' MB/s':Math.round(v/1024)+' KB/s';
const leftTxt=(sec)=>{sec=Math.round(sec);if(!isFinite(sec)||sec<=0)return '';const ar=document.documentElement.lang!=='en';if(sec<60)return ar?'أقل من دقيقة':'< 1 min';const m=Math.round(sec/60),h=Math.floor(m/60),mm=m%60;if(h>=24)return ar?'أكثر من يوم':'> 1 day';return ar?(h?h+' س '+(mm?mm+' د':''):m+' د'):(h?h+'h '+(mm?mm+'m':''):m+' min')};
const ctl=(k,id,paused)=>'<span class="ctl"><button class="btn gh" data-k="'+k+'" data-id="'+esc(id)+'" data-a="'+(paused?'resume':'pause')+'">'+(paused?'▶':'⏸')+'</button><button class="btn gh" data-k="'+k+'" data-id="'+esc(id)+'" data-a="'+(k==='s'?'cancel':'remove')+'">✕</button></span>';
const dlRow=(x)=>{const on=x.st==='on',done=x.st==='done';const v=x.speed!=null?x.speed:(on&&x.total?rate(x.k+x.id+(x.phase||''),x.done||0):0);
 const left=on&&v>1024&&x.total?leftTxt((x.total-(x.done||0))/v):'';
 const badge=done?'<span class="dlb ok">✓ '+t('dldone')+'</span>':x.st==='queued'?'<span class="dlb">'+t('queued')+'</span>':x.st==='dead'?'<span class="dlb bad">'+t('dead')+'</span>':'<span class="dlp"><bdi>'+(x.pct||0)+'%</bdi></span>';
 const meta=[x.upd||x.phase==='stage'?'<span>'+(x.phase==='stage'?t('staging'):t('updating'))+'</span>':'',x.total?'<bdi dir="ltr">'+sz(x.done||0)+' / '+sz(x.total)+'</bdi>':'',on&&v>1024?'<span>⚡ <bdi dir="ltr">'+spdTxt(v)+'</bdi></span>':'',left?'<span>⏱ '+t('left')+' '+left+'</span>':'',x.st==='paused'?'<span>⏸ '+t('paused')+'</span>':''].filter(Boolean);
 return '<div class="dli'+(done?' done':'')+(x.st==='paused'?' pz':'')+'"><div class="dlh"><span class="dln">'+esc(x.name)+'</span>'+badge+(done||x.st==='dead'?'':ctl(x.k,x.id,x.st==='paused'))+'</div>'+(done?'':'<b class="dbar"><i style="width:'+(x.pct||0)+'%"></i></b>')+(meta.length?'<div class="dlm">'+meta.join('')+'</div>':'')+'</div>'};
const sdl=(g)=>g.sid&&(S.steam||[]).find((x)=>x.id===g.sid);
const sbadge=(g)=>{if(!g.sid)return '🚫';const d=sdl(g);return !d?'📚':d.st==='done'?'✓':d.total?d.pct+'%':'⏳'};
const AR_SND = { 'ب': 'b', 'پ': 'b', 'ت': 't', 'ط': 't', 'ث': 's', 'ج': 'k', 'چ': 's', 'خ': 'k', 'د': 'd', 'ض': 'd', 'ذ': 'z', 'ز': 'z', 'ظ': 'z', 'ر': 'r', 'س': 's', 'ص': 's', 'ش': 's', 'غ': 'k', 'ف': 'f', 'ڤ': 'f', 'ق': 'k', 'ك': 'k', 'گ': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n' };
const AR_V = { 'ا': 'aei', 'أ': 'aei', 'آ': 'aei', 'ى': 'aei', 'و': 'ouwa', 'ؤ': 'ouwa', 'ي': 'ieya', 'ئ': 'ieya' };
const sndAr = (w) => [...w].map((c) => AR_SND[c] || '').join('').replace(/(.)\\1+/g, '$1');
const sndEn = (w) => w.toLowerCase().replace(/ph/g, 'f').replace(/ch|sh/g, 's').replace(/ck|[cqgjx]/g, 'k').replace(/p/g, 'b').replace(/v/g, 'f').replace(/[^a-z]/g, '').replace(/[aeiouywh]/g, '').replace(/(.)\\1+/g, '$1');
const AR_RE = /[ء-ي]/;
function soundsLike(name, q) {
  q = String(q || '').trim();
  if (!AR_RE.test(q)) return false;
  const qs = q.split(/\\s+/).map(sndAr).join('');
  if (qs.length < 2) return false;
  const first = [...q.split(/\\s+/)[0]]; const ci = first.findIndex((c) => AR_SND[c]);
  const hint = ci >= 0 ? AR_V[first[ci + 1]] || '' : ''; // "ما…" → a/e/i, "مو…" → o/u
  const raw = String(name).replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9À-ɏ]+/).filter(Boolean).map((w) => w.normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const words = raw.map(sndEn);
  for (let i = 0; i < (qs.length <= 2 ? 2 : words.length); i++) {
    if (!words[i] || !words.slice(i).join('').startsWith(qs)) continue;
    const v = /^[^aeiouy]*([aeiouy])/i.exec(raw[i])?.[1]?.toLowerCase();
    if (hint && v && !hint.includes(v)) continue;
    return true;
  }
  return false;
}
function drawGames(){const q=$('#q').value.trim().toLowerCase();const list=(gt==='inst'?S.games:S.lib).filter((g)=>!q||g.name.toLowerCase().includes(q)||soundsLike(g.name,q));
const upIds=new Set((S.updates||[]).map((u)=>String(u.id)));
$('#grid').innerHTML=list.map((g)=>tile(g,!g.owned&&!g.tor&&g.sid&&upIds.has(String(g.sid))?esc(t('updating')):g.tor?(g.state==='downloading'?Math.round(g.pct||0)+'%':g.state==='saved'?'🧲':''):g.owned?sbadge(g):'')).join('')||'<p class="hint">'+t('none')+'</p>';
document.querySelectorAll('#grid .g').forEach((b)=>b.onclick=async()=>{const k=b.dataset.kind;if(k==='game'&&!b._sheet){const g=(S.games||[]).find((x)=>x.id===b.dataset.id);if(g){gameSheet(g,b);return}}b._sheet=false;if(k==='own'){const g=(S.lib||[]).find((x)=>x.id===b.dataset.id);if(g&&!g.sid){toast(t('cantdl'));return;}}b.classList.add('go');const r=await cmd(k==='tor'?{type:'torDl',id:b.dataset.id}:k==='own'?{type:'install',id:b.dataset.id}:{type:'launch',id:b.dataset.id});toast(r.msg||(r.ok?(k==='tor'?t('dlstart'):'▶ '+t('onpc')):t('fail')));if(r.ok&&(k==='own'||k==='tor'))setTimeout(()=>{document.querySelector('.tabs [data-t=dl]')?.click();poll()},1800);setTimeout(()=>b.classList.remove('go'),1500)});}
/* a Steam game on the PC: play it, or update it */
function gameSheet(g,tileBtn){document.querySelector('.asheet')?.remove();const up=(S.updates||[]).find((u)=>String(u.id)===String(g.sid));
 const d=document.createElement('div');d.className='asheet';d.innerHTML='<div class="ash gsh"><button class="btn gh gx" data-x aria-label="close">✕</button><div class="gtop"><i class="ga" style="--h:'+hue(g.name)+'"><span class="ini">'+esc((g.name||'?')[0])+'</span>'+pimg(g.pic,g.web)+'</i><div><b dir="auto">'+esc(g.name)+'</b>'+(up?'<p class="hint">'+esc(bare(t('hasupd')))+(up.size?' • <bdi dir="ltr">'+sz(up.size)+'</bdi>':'')+'</p>':'')+'</div></div><button class="btn" data-play>'+ico('play')+'<span>'+esc(t('onpc2'))+'</span></button>'+(g.sid?'<button class="btn gh" data-upd>'+ico('dl')+'<span>'+esc(bare(t(up?'updnow':'chkupd')))+'</span></button>':'')+'</div>';
 document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('on'));const close=()=>{d.classList.remove('on');setTimeout(()=>d.remove(),200)};
 d.onclick=(e)=>{if(e.target===d||e.target.closest('[data-x]'))close()};
 d.querySelector('[data-play]').onclick=()=>{close();tileBtn._sheet=true;tileBtn.click()};
 if(d.querySelector('[data-upd]'))d.querySelector('[data-upd]').onclick=async(e)=>{const b=e.currentTarget;b.disabled=true;b.textContent='⏳ '+t('updwait');const r=await cmd({type:'steamUpdate',ids:[String(g.sid)]});toast(r.msg||(r.ok?t('pcok'):t('fail')));close();if(r.ok)setTimeout(()=>{document.querySelector('.tabs [data-t=dl]')?.click();poll()},1500)}}
$('#q').oninput=drawGames;
function drawWatch(){
 if(openShow){const sh=S.shows.find((x)=>x.dir===openShow);if(!sh){openShow=null;return drawWatch();}
$('#wst').innerHTML='';$('#wsh').innerHTML='<div class="shd"><button class="btn gh rnd" id="wb" aria-label="'+esc(bare(t('back')))+'">'+ico('back')+'</button><b dir="auto">'+esc(sh.name)+'</b><button class="btn gh" id="whide">'+esc(bare(t('hideit')))+'</button></div><div id="vp"></div>'+(RELAY?'<p class="ban"><b>'+t('awayeps')+'</b></p>':'<p class="hint">'+t('nomkv')+'</p>')+''+sh.eps.map((e)=>{const p=e.d?Math.min(100,Math.round(e.t/e.d*100)):0;return '<div class="ep '+(p>90?'done':'')+'"><button class="itb" data-pc="'+e.id+'"><b>'+esc(e.name)+'</b>'+(p?'<div class="bar"><i style="width:'+p+'%"></i></div>':'')+'</button>'+(RELAY?'':'<button class="btn gh" data-here="'+e.id+'">'+ico(DEVNAME==='iPad'?'tab':'phone')+'<span>'+esc(t('hereB'))+'</span></button>')+(RELAY?'':'<a class="btn gh" href="/ep/'+e.id+'?k='+K+'&dl=1" download aria-label="download">'+ico('dl')+'</a>')+'<button class="btn gh" data-cloud="'+e.id+'" title="'+t('tocloud')+'">'+ico('cloud')+'</button></div>'}).join('');
$('#wb').onclick=()=>{openShow=null;drawWatch()};
$('#whide').onclick=async()=>{const b=$('#whide');if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent=t('sure');return;}const r=await cmd({type:'hideShow',dir:sh.dir});if(r.ok){S.shows=S.shows.filter((x)=>x.dir!==sh.dir);openShow=null;drawWatch();toast(t('hidden'))}else toast(t('fail'))};
document.querySelectorAll('[data-pc]').forEach((b)=>b.onclick=async()=>{const r=await cmd({type:'showPlay',ep:b.dataset.pc});toast(r.ok?'▶ '+t('onpc'):t('fail'))});
document.querySelectorAll('[data-here]').forEach((b)=>b.onclick=()=>playHere(sh,sh.eps.find((e)=>e.id===b.dataset.here)));
document.querySelectorAll('[data-cloud]').forEach((b)=>b.onclick=async()=>{b.disabled=true;const r=await cmd({type:'toCloud',ep:b.dataset.cloud});toast(r.ok?t('cloudok'):(r.msg||t('fail')));b.disabled=false});return;}
 $('#wsh').innerHTML=S.shows.length?'<h3>'+esc(bare(t('shows')))+'</h3><div class="grid">'+S.shows.map((sh)=>'<button class="g n" style="--h:'+hue(sh.name)+'" data-show="'+sh.dir+'"><i class="ga"><span class="ini">'+esc(sh.name[0])+'</span>'+pimg(sh.pic,sh.web)+'<em>'+sh.eps.filter((e)=>e.d&&e.t/e.d>.9).length+'/'+sh.eps.length+'</em></i><b>'+esc(sh.name)+'</b></button>').join('')+'</div>':'';
 document.querySelectorAll('[data-show]').forEach((b)=>b.onclick=()=>{openShow=b.dataset.show;drawWatch();scrollTo(0,0)});
 const wPic=(w)=>{const st=' alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit"';return '<span class="ph" style="position:relative;overflow:hidden">🎬'+(!RELAY?(w.pic?'<img src="/img/'+w.pic+'?k='+K+'" onerror="imAgain(this)"'+st+'>':''):w.web?'<img src="'+esc(w.web)+'"'+(w.pic?' data-fb="'+w.pic+'"':'')+' onerror="rpFail(this)"'+st+'>':w.pic?'<img data-rp="'+w.pic+'"'+st+'>':'')+'</span>'};
 const hereBtn=(w)=>'<button class="btn gh hr" data-hr="'+esc(w.id)+'" title="'+esc(t('hereT'))+'">'+ico(DEVNAME==='iPad'?'tab':'phone')+'<span>'+esc(t('hereB'))+'</span></button>';
 const wRow=(w)=>'<div class="it"><button class="itb" data-w="'+esc(w.id)+'" title="'+esc(t('onpc2'))+'">'+wPic(w)+'<div><b>'+esc(w.name)+'</b>'+(w.ep?'<small class="epn">'+esc(epTr(w.ep))+'</small>':'')+'<small>'+esc([/just a moment|page not found|not found|404|نتائج البحث/i.test(w.note||'')?'':epTr(w.note),w.time?'⏱ '+clock(w.time):''].filter(Boolean).join(' • '))+'</small></div></button><div class="row acts">'+(w.url?hereBtn(w):'')+'<button class="btn gh rnd" data-more="'+esc(w.id)+'" aria-label="'+esc(t('more'))+'">'+ico('more')+'</button></div></div>'+'<div class="wmore" data-morebox="'+esc(w.id)+'" hidden><button class="btn gh" data-fav="'+esc(w.id)+'"'+(w.fav?' data-on="1"':'')+'>'+ico('star')+'<span>'+esc(bare(t('favt')))+'</span></button>'+(w.url?'<a class="btn gh" data-site="'+esc(w.id)+'" target="_blank" rel="noopener" href="'+esc(viaBrave(ytAt(w.url,w.time)))+'">'+ico('web')+'<span>'+esc(t('wvopen'))+'</span></a>':'')+(w.url&&!ytId(w.url)?'<button class="btn gh" data-pin="'+esc(w.id)+'">'+ico('pin')+'<span>'+esc(t('pin'))+'</span></button>':'')+'</div>';
 const favs=S.watch.filter((w)=>w.fav&&!w.x),rest=S.watch.filter((w)=>!w.fav&&!w.x);
 /* what you're watching: sites and episodes on the PC together, the latest first (the one on the PC's screen right now on top) */
 const cc=(o)=>'<div class="cc"><button class="ccm" '+o.act+'><i class="ga" style="--h:'+hue(o.name)+'"><span class="ini">'+esc((o.name||'?')[0])+'</span>'+pimg(o.pic,o.web)+(o.now?'<em class="live">'+esc(t('nowpc'))+'</em>':'')+'<u>'+ico('pc')+'</u>'+(o.d?'<s><q style="width:'+Math.min(100,Math.round(o.t/o.d*100))+'%"></q></s>':'')+'</i><b dir="auto">'+esc(o.name)+'</b><small>'+esc(o.sub)+'</small></button>'+o.here+'</div>';
 const going=S.watch.filter((w)=>(w.at||w.now)&&w.url).map((w)=>({at:w.now?1e15:w.at,h:cc({act:'data-w="'+esc(w.id)+'"',here:hereBtn(w),name:w.name,pic:w.pic,web:w.web,now:w.now,t:w.time,d:w.dur,sub:[epTr(w.ep||''),w.time?clock(w.time)+(w.dur?' / '+clock(w.dur):''):''].filter(Boolean).join(' • ')})}))
  .concat(S.shows.map((sh)=>{const e=sh.eps.filter((x)=>x.at&&x.t>30&&x.t<x.d*.95).sort((a,b)=>b.at-a.at)[0];return e?{at:e.at,h:cc({act:'data-pc="'+e.id+'"',here:'<button class="btn gh hr" data-show="'+sh.dir+'">'+ico('more')+'</button>',name:sh.name,pic:sh.pic,web:sh.web,t:e.t,d:e.d,sub:clock(e.t)+' / '+clock(e.d)})}:null}).filter(Boolean)).sort((a,b)=>b.at-a.at).slice(0,8);
 const sc=$('#wst .cont')?.scrollLeft||0;
 $('#wst').innerHTML=(S.watch.length?'<p class="hint tw">'+esc(t('tapwhere'))+'</p>':'')+(going.length?'<h3>'+t('contw')+'</h3><div class="cont">'+going.map((x)=>x.h).join('')+'</div>':'')+(S.watch.length?'<h3>'+esc(bare(t('favs')))+'</h3>'+(favs.length?favs.map(wRow).join(''):'<p class="hint">'+t('nofav')+'</p>')+(rest.length?'<h3>'+esc(bare(t('others')))+'</h3>'+rest.map(wRow).join(''):''):'');
 if(sc&&$('#wst .cont'))$('#wst .cont').scrollLeft=sc;
 $('#wst').querySelectorAll('[data-pc]').forEach((b)=>b.onclick=async()=>{const x=await cmd({type:'showPlay',ep:b.dataset.pc});toast(x.ok?t('onpc'):t('fail'))});
 $('#wst').querySelectorAll('[data-show]').forEach((b)=>b.onclick=()=>{openShow=b.dataset.show;drawWatch();scrollTo(0,0)});
 document.querySelectorAll('[data-w]').forEach((b)=>b.onclick=()=>pcOpen(S.watch.find((x)=>x.id===b.dataset.w)));
 document.querySelectorAll('[data-hr]').forEach((b)=>b.onclick=()=>hereOpen(S.watch.find((x)=>x.id===b.dataset.hr)));
 document.querySelectorAll('[data-more]').forEach((b)=>b.onclick=()=>{const m=b.closest('.it').nextElementSibling;if(m&&m.dataset.morebox)m.hidden=!m.hidden});
 document.querySelectorAll('[data-pin]').forEach((b)=>b.onclick=()=>pinWhere(S.watch.find((x)=>x.id===b.dataset.pin)));
 document.querySelectorAll('[data-site]').forEach((a)=>a.addEventListener('click',()=>{leftFor=a.dataset.site;leftAt=Date.now()}));
 document.querySelectorAll('[data-fav]').forEach((b)=>b.onclick=async()=>{const w=S.watch.find((x)=>x.id===b.dataset.fav);if(!w)return;w.fav=!w.fav;drawWatch();const r=await cmd({type:'fav',id:w.id,on:w.fav});if(!r.ok){w.fav=!w.fav;drawWatch();toast(t('fail'))}});
}
// "where did I get to", on the phone too. YouTube plays here and its minute is saved as you watch;
// other sites open in the phone's browser, where the page can't see the minute: coming back, one tap saves the episode
const ytId=(u)=>{const m=/(?:youtube\\.com\\/(?:watch\\?(?:.*&)?v=|shorts\\/|live\\/|embed\\/)|youtu\\.be\\/)([\\w-]{11})/.exec(u||'');return m?m[1]:''};
const ytAt=(u,s)=>ytId(u)&&s>5?'https://www.youtube.com/watch?v='+ytId(u)+'&t='+Math.floor(s)+'s':u;
const clk=(v)=>{v=String(v||'').trim();if(!v)return null;const p=v.split(/[:٫.]/).map((x)=>Number(x.replace(/[٠-٩]/g,(d)=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))));if(p.some(isNaN))return null;return p.length>=3?p[0]*3600+p[1]*60+p[2]:p.length===2?p[0]*60+p[1]:p[0]*60};
let leftFor='',leftAt=0,ytT=0,ytApi=null;
function pinWhere(w){if(!w)return;const b=$('#wback');
 b.innerHTML='<b>📍 '+esc(t('pin'))+': '+esc(w.name)+'</b><p class="hint" style="margin:6px 0">'+esc(t('pastelink'))+'</p><div class="row"><input id="wbU" dir="ltr" inputmode="url" placeholder="https://…" style="flex:1"><button class="btn gh" id="wbP">📋</button></div><p class="hint" style="margin:8px 0 4px">'+esc(t('minute'))+'</p><input id="wbT" inputmode="numeric" placeholder="12:30" dir="ltr" style="width:110px"><div class="row" style="margin-top:10px"><button class="btn" id="wbS">'+esc(t('savebtn'))+'</button><button class="btn gh" id="wbX">✕</button></div>';
 b.hidden=false;scrollTo(0,0);
 $('#wbX').onclick=()=>{b.hidden=true};
 $('#wbP').onclick=async()=>{try{const c=await Promise.race([navigator.clipboard.readText(),new Promise((_,j)=>setTimeout(j,2500))]);if(c)$('#wbU').value=c.trim()}catch{toast(t('pastehint'))}};
 $('#wbS').onclick=async()=>{const u=$('#wbU').value.trim();if(!/^https?:\\/\\//.test(u)){toast(t('badlink'));return}const tm=clk($('#wbT').value);
  const r=await cmd({type:'webProg',id:w.id,url:u,t:tm});toast(r.ok?t('pinok'):t('fail'));if(r.ok){b.hidden=true;w.url=u;if(tm!=null)w.time=tm;drawWatch()}};}
document.addEventListener('visibilitychange',()=>{if(document.hidden||!leftFor||Date.now()-leftAt<60000)return;const w=S.watch.find((x)=>x.id===leftFor);leftFor='';if(!w)return;
 const b=$('#wback');b.innerHTML='<b>'+esc(t('wasat'))+' '+esc(w.name)+'؟</b><div class="row" style="margin-top:8px"><button class="btn" id="wbPin">📍 '+esc(t('pin'))+'</button><button class="btn gh" id="wbNo">✕</button></div>';b.hidden=false;
 $('#wbPin').onclick=()=>pinWhere(w);$('#wbNo').onclick=()=>{b.hidden=true}});
// ▶ a site's episode right here: the PC opens it (your logins + its ad blocker), finds the video itself, and this page
// plays it in its own player. One <video> lives as long as the card: changing the server, the episode or opening the list
// never rebuilds it. Trouble (black, stuck, an address that died) is noticed and fixed from the same minute, one step at a time.
const hostOf=(u)=>{try{return new URL(u).hostname.replace(/^www[.]/,'')}catch(e){return ''}};
let WVS=null,wvN=0;
const wvKept=(u,max)=>{try{const c=JSON.parse(localStorage.getItem('sbWv2:'+u)||'null');return c&&c.r&&c.r.ok&&Date.now()-c.at<max?c.r:null}catch(e){return null}};
function wvKeep(u,r){const v=JSON.stringify({at:Date.now(),r:r});try{localStorage.setItem('sbWv2:'+u,v)}catch(e){try{for(const k of Object.keys(localStorage))if(/^sbWv/.test(k))localStorage.removeItem(k);localStorage.setItem('sbWv2:'+u,v)}catch(e2){}}}
/* a slow question is asked again when the line drops: the PC gives the same answer, it doesn't start over */
async function ask(o,ms,n){for(let i=0;i<n;i++){const r=await Promise.race([call('cmd',o).catch(()=>null),new Promise((r)=>setTimeout(()=>r(null),ms))]);if(r)return r;await new Promise((r)=>setTimeout(r,800))}return {ok:false,late:true}}
/* the direct line to the PC, for when you're away: pieces of the video come straight from it */
let P2=null;
function p2line(){if(P2&&!P2.dead)return P2.ready;const L=P2={dead:false,req:new Map(),n:0};
 const die=()=>{if(L.dead)return;L.dead=true;try{L.pc.close()}catch(e){}for(const q of L.req.values())q.no(new Error('line'));L.req.clear()};L.die=die;
 L.ready=(async()=>{const pc=L.pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
  const ch=L.ch=pc.createDataChannel('v',{ordered:true});ch.binaryType='arraybuffer';let sh=0;
  pc.onconnectionstatechange=()=>{clearTimeout(sh);if(/failed|closed/.test(pc.connectionState))die();else if(pc.connectionState==='disconnected')sh=setTimeout(die,8000)};ch.onclose=die;
  ch.onmessage=(m)=>{if(typeof m.data==='string'){const x=JSON.parse(m.data),q=L.req.get(x.id);if(!q)return;q.last=Date.now();
    if(x.t==='wvh'){q.h=x;q.buf=new Uint8Array(x.len);q.got=0;q.prog&&q.prog(0,x.len);if(!x.len){L.req.delete(x.id);q.yes(q)}}else if(x.t==='wve'){L.req.delete(x.id);const e=new Error('st '+x.st);e.st=x.st;q.no(e)}return}
   const id=new DataView(m.data).getUint32(0),q=L.req.get(id);if(!q||!q.buf)return;const b=new Uint8Array(m.data,4);q.buf.set(b,q.got);q.got+=b.length;q.last=Date.now();q.prog&&q.prog(q.got,q.h.len);if(q.got>=q.h.len){L.req.delete(id);q.yes(q)}};
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((r)=>{if(pc.iceGatheringState==='complete')return r();const tm=setTimeout(r,2500);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(tm);r()}}});
  const a=await call('rtc',{sdp:pc.localDescription.sdp});if(!a||!a.ok||!a.sdp)throw new Error('no answer');
  await pc.setRemoteDescription({type:'answer',sdp:a.sdp});
  if(ch.readyState!=='open')await new Promise((r,j)=>{const tm=setTimeout(()=>j(new Error('no line')),10000);ch.onopen=()=>{clearTimeout(tm);r()}});
  return L})();
 L.ready.catch(die);return L.ready}
function p2get(tok,u,range,prog){let L,id,cut=false;const p=p2line().then((x)=>{if(cut)throw new Error('cut');L=x;id=++L.n;return new Promise((yes,no)=>{const q={yes:yes,no:no,prog:prog,last:Date.now()};L.req.set(id,q);
  q.tm=setInterval(()=>{if(!L.req.has(id))clearInterval(q.tm);else if(Date.now()-q.last>20000){clearInterval(q.tm);L.req.delete(id);no(new Error('slow'))}},2000);
  try{L.ch.send(JSON.stringify({t:'wv',id:id,tok:tok,u:u,r:range||''}))}catch(e){L.req.delete(id);no(e)}})});
 return {p:p,cut:()=>{cut=true;if(L&&L.req.delete(id)){try{L.ch.send(JSON.stringify({t:'wvx',id:id}))}catch(e){}}}}}
const p2loader=(tok)=>class{constructor(){this.stats={aborted:false,loaded:0,retry:0,total:0,chunkCount:0,bwEstimate:0,loading:{start:0,first:0,end:0},parsing:{start:0,end:0},buffering:{start:0,first:0,end:0}};this.context=null}
 load(c,cfg,cb){this.context=c;const s=this.stats,T=()=>performance.now();s.loading.start=T();
  this.j=p2get(tok,c.url,c.rangeEnd?'bytes='+(c.rangeStart||0)+'-'+(c.rangeEnd-1):'',(g,n)=>{if(!s.loading.first)s.loading.first=T();s.loaded=g;s.total=n});
  this.j.p.then((q)=>{if(s.aborted)return;s.loading.first=s.loading.first||T();s.loading.end=Math.max(s.loading.first+1,T());s.loaded=s.total=q.buf.length;cb.onSuccess({url:q.h.url,code:q.h.st,data:c.responseType==='arraybuffer'?q.buf.buffer:new TextDecoder().decode(q.buf)},s,c,null)},
   (e)=>{if(!s.aborted)cb.onError({code:e.st||0,text:String(e.message)},c,null,s)})}
 abort(){this.stats.aborted=true;this.j&&this.j.cut()}destroy(){this.abort()}getCacheAge(){return null}getResponseHeader(){return null}};
/* one big file through the same line: sw.js turns the player's requests into questions for this page */
const VF={};let swJob=null;const swOn=()=>swJob||(swJob=(async()=>{const s=navigator.serviceWorker;if(!s)throw new Error('sw');
 s.addEventListener('message',(e)=>{const m=e.data||{},f=VF[m.sbv],p=e.ports[0];if(!m.sbv||!p)return;if(!f)return p.postMessage({ok:false});
  const g=(a,b,n)=>p2get(f.tok,f.u,'bytes='+a+'-'+b).p.catch((x)=>{if(n)return new Promise((r)=>setTimeout(r,700)).then(()=>g(a,b,n-1));throw x});
  if(m.info){if(f.size)return p.postMessage({ok:true,size:f.size});g(0,1,2).then((q)=>{f.size=q.h.tot;p.postMessage({ok:f.size>0,size:f.size})},()=>p.postMessage({ok:false}));return}
  g(m.a,m.b,3).then((q)=>p.postMessage({ok:true,buf:q.buf.buffer},[q.buf.buffer]),()=>p.postMessage({ok:false}))});
 await s.register('sw.js');await s.ready;if(!s.controller)await new Promise((y,n)=>{const t=setTimeout(()=>n(new Error('sw')),5000);s.addEventListener('controllerchange',()=>{clearTimeout(t);y()})})})().catch((e)=>{swJob=null;throw e}));
let hlsJob=null;const hlsLib=()=>window.Hls?Promise.resolve(window.Hls):hlsJob||(hlsJob=new Promise((yes,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js';s.integrity='sha384-OYXwUsBNRex9vwWB4Qxhv5BJQXmysScivKT6Q/AC3xiCOcczxtUcVMrTZ4DbM7M2';s.crossOrigin='anonymous';s.onload=()=>yes(window.Hls);s.onerror=()=>{hlsJob=null;s.remove();no(new Error('hls'))};document.head.appendChild(s)}));

/* on the PC (what a tap does), and "here" */
async function pcOpen(w){if(!w)return;if(S.offline){toast(t('pcoffhere'));return hereOpen(w)}const on=WVS||$('#ytx');if(WVS){wvSave(WVS,true);wvStop()}ytOff();if(on)await new Promise((r)=>setTimeout(r,300));const r=await cmd({type:'launch',id:w.id});toast(r.ok?t('onpc'):t('fail'))}
function hereOpen(w){if(!w||!w.url)return;if(ytId(w.url)){if(w.now)cmd({type:'webPause',id:w.id});ytPlay(w)}else webHere(w)}
function ytOff(){if($('#ytx'))$('#ytx').click()}
const wvV=()=>$('#wvv');
function wvStop(){const P=WVS;WVS=null;if(!P)return;clearInterval(P.tick);wvDrop(P);const v=wvV();if(v){try{v.pause();v.removeAttribute('src');v.load()}catch(e){}}$('#wvp').innerHTML='';if(P2&&!P2.dead)setTimeout(()=>{if(!WVS&&P2)P2.die()},30000)}
function wvDrop(P){P.gen++;if(P.hls){try{P.hls.destroy()}catch(e){}P.hls=null}}
function wvSave(P,force){const v=wvV();if(!P||!v||!P.live)return;const s=Math.floor(v.currentTime||0),d=isFinite(v.duration)?Math.floor(v.duration):0;if(s<5||(!force&&Math.abs(s-P.saved)<14)||s===P.saved)return;P.saved=s;P.w.time=s;P.w.dur=d;cmd({type:'webProg',id:P.w.id,url:P.r.url||P.u,t:s,d:d})}
const wvSay=(html,cls)=>{const o=$('#wvo');if(!o)return;o.className='wvo'+(cls?' '+cls:'');o.innerHTML=html;o.hidden=!html};
const wvWait=(m)=>wvSay('<i class="spin"></i>'+(m?'<span>'+esc(m)+'</span>':''),m?'':'lite');

async function webHere(w,url,keep){if(!w)return;const u=url||w.url;
 if(WVS&&WVS.w.id===w.id&&WVS.u===u&&!WVS.over){$('#wvp').scrollIntoView({behavior:'smooth',block:'start'});return} /* pressed again while it's getting ready */
 ytOff();const same=!url||url===w.url;let start=same?w.time||0:0;if(w.dur&&start>w.dur*.96)start=0;
 const old=keep&&WVS?WVS:null;if(!old)wvStop();else{clearInterval(old.tick);wvDrop(old);try{wvV().pause()}catch(e){}}
 const P=WVS={w:w,u:u,start:start,r:null,si:0,fail:{},gen:0,n:++wvN,live:false,saved:0,bad:{},steps:0,fresh:0,open:false,over:false,hls:null,at:start,moved:Date.now()};
 if(!old)wvShell();wvUi(P);wvWait(t('wvload'));
 const v=wvV();if(!old){try{v.load();const p=v.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}} /* inside the tap: the phone then lets this player start with sound when the video is ready */
 $('#wvp').scrollIntoView({behavior:'smooth',block:'start'});
 if(w.now)cmd({type:'webPause',id:w.id});
 let r=wvKept(u,4*3600000);if(!r){r=await ask({type:'webResolve',url:u,home:w.home||''},40000,3);if(WVS!==P)return;if(r.ok&&(r.servers||[]).length)wvKeep(u,r);else r=wvKept(u,30*864e5)||r}
 if(!r.ok||!(r.servers||[]).length){P.r=r;return wvErr(P,t('wvfail'))}
 P.r=r;const nu=r.url||u;if(!same||nu!==w.url){w.url=nu;w.time=start;cmd({type:'webProg',id:w.id,url:nu,t:start})}
 let pref='';try{pref=localStorage.getItem('sbSrv:'+hostOf(r.url))||''}catch(e){}
 const i=r.servers.findIndex((x)=>hostOf(x.src)===pref);P.si=i<0?0:i;wvUi(P);P.tick=setInterval(()=>wvTick(P),1000);wvPick(P);}

/* which server: yours first, then the others; the PC tries up to three at once and says which one works */
async function wvPick(P,fresh){const L=P.r.servers.map((x,i)=>({i:i,src:x.src,video:!!x.video})).filter((x)=>!P.fail[x.i]).sort((a,b)=>(b.i===P.si)-(a.i===P.si)||a.i-b.i).slice(0,P.only?1:3);P.only=false;
 if(!L.length)return wvErr(P,t('wvnone'));
 wvDrop(P);P.live=false;P.busy=true;const g=P.gen;wvWait(t('wvget'));
 const m=await ask({type:'webMedia',srcs:L,ref:P.r.url||'',fresh:!!fresh},40000,2);if(WVS!==P||P.gen!==g)return;P.busy=false;
 if(!m.ok){if(m.late)return wvErr(P,t('wvlate'));for(const x of L)P.fail[x.i]=1;wvUi(P);return wvPick(P)}
 P.si=m.i;P.md=m;P.bad={};wvUi(P);wvPlay(P);}
function wvWays(P){const h=hostOf(P.md.url);if(!RELAY)return ['lan'];let k='';try{k=localStorage.getItem('sbWay:'+h)||''}catch(e){}return k==='line'?['line','net']:['net','line']}
async function wvPlay(P){const way=P.way=wvWays(P).find((x)=>!P.bad[x]);if(!way)return wvNext(P);
 wvDrop(P);P.live=false;P.t0=Date.now();const g=P.gen,v=wvV(),at=P.at||0,hls=P.md.kind==='hls',mine=()=>WVS===P&&P.gen===g;
 wvWait(t(way==='line'?'wvline':'wvstart'));
 const src=way==='lan'?'/wv/'+P.md.tok+'?k='+K+'&u='+encodeURIComponent(P.md.url):P.md.url;
 const nat=v.canPlayType('application/vnd.apple.mpegurl')&&way!=='line'&&!/Chrome|Android/.test(navigator.userAgent);
 const go=()=>{if(!mine())return;const p=v.play();if(p&&p.catch)p.catch((e)=>{if(mine()&&e&&e.name==='NotAllowedError')wvTap(P)})};
 if(hls&&!nat){let H=null;try{H=await hlsLib()}catch(e){}if(!mine())return;
  if(H&&H.isSupported()){const o={startPosition:at>1?at:-1,maxBufferLength:45,maxMaxBufferLength:120,backBufferLength:30,capLevelToPlayerSize:true,startLevel:-1,abrEwmaDefaultEstimate:way==='line'?1500000:4000000,fragLoadPolicy:{default:{maxTimeToFirstByteMs:14000,maxLoadTimeMs:60000,timeoutRetry:{maxNumRetry:3,retryDelayMs:0,maxRetryDelayMs:0},errorRetry:{maxNumRetry:4,retryDelayMs:800,maxRetryDelayMs:6000}}}};
   if(way==='line')o.loader=p2loader(P.md.tok);const h=P.hls=new H(o);let med=0;
   h.on(H.Events.ERROR,(e,d)=>{if(!mine()||!d.fatal)return;if(d.type===H.ErrorTypes.MEDIA_ERROR&&med++<2){h.recoverMediaError();return}wvBad(P,d.details)});
   h.on(H.Events.MANIFEST_PARSED,go);h.loadSource(src);h.attachMedia(v);return}
  if(way==='line'){P.bad.line=1;return wvPlay(P)}}
 let one=src;if(way==='line'&&!hls){try{await swOn();await p2line()}catch(e){if(mine()){P.bad.line=1;wvPlay(P)}return}if(!mine())return;const k='f'+P.n+'x'+g;VF[k]={tok:P.md.tok,u:P.md.url};one=new URL('sbv/'+k,location.href.split('?')[0]).href}
 v.onloadedmetadata=()=>{if(mine()&&at>1&&at<v.duration-10)v.currentTime=at};v.src=one;v.load();go();}
/* it stopped or never came. From the lightest fix to the heaviest: another way in, a new address, the next server */
function wvBad(P,why){if(WVS!==P||P.busy)return;P.steps++;const v=wvV();if(P.live&&v.currentTime>3)P.at=v.currentTime;
 if(P.live&&P.steps===1&&!P.hls){return wvPlay(P)}
 P.bad[P.way]=1;if(P.way==='line')try{localStorage.removeItem('sbWay:'+hostOf(P.md.url))}catch(e){}
 if(wvWays(P).some((x)=>!P.bad[x]))return wvPlay(P);
 if(Date.now()-P.fresh>90000&&P.steps<4){P.fresh=Date.now();P.only=P.live;P.bad={};return wvPick(P,true)}
 wvNext(P);}
function wvNext(P){P.fail[P.si]=1;P.steps=0;P.fresh=0;const n=P.r.servers.findIndex((x,i)=>!P.fail[i]);if(n>=0){P.si=n;toast(t('wvother'))}wvUi(P);wvPick(P)}
function wvTick(P){if(WVS!==P)return clearInterval(P.tick);const v=wvV();if(!v||P.busy||P.over||P.site||P.cd||document.hidden){P.moved=P.t0=Date.now();return}
 const now=Date.now(),lim=P.way==='line'?22000:P.way==='net'?9000:16000;
 if(!P.live){if(P.t0&&now-P.t0>lim&&!P.tap)wvBad(P,'slow');return}
 if(v.paused||v.ended||v.seeking&&now-P.moved<9000){if(v.paused)P.moved=now;return}
 if(Math.abs(v.currentTime-(P.lt||0))>.05){P.lt=v.currentTime;P.at=v.currentTime;P.moved=now;if($('#wvo').className==='wvo lite')wvSay('');P.good=(P.good||0)+1;if(P.good>60){P.steps=0;P.good=0}
  if(!v.videoWidth&&P.good>5){P.live=true;return wvBad(P,'black')}wvSave(P);if(P.good===45)wvAhead(P)}
 else{P.good=0;if(now-P.moved>1500&&$('#wvo').hidden)wvWait('');if(now-P.moved>(P.way==='line'?25000:15000)){P.moved=now;wvBad(P,'stuck')}}}
/* the next episode is looked up while you watch this one, so it opens at once */
function wvAhead(P){const n=P.r.next;if(!n||P.ahead||wvKept(n,3*3600000))return;P.ahead=true;ask({type:'webResolve',url:n,home:P.w.home||''},45000,1).then((r)=>{if(r.ok&&(r.servers||[]).length)wvKeep(n,r)})}
function wvTap(P){P.tap=true;wvSay('<button class="wvbig" id="wvgo" aria-label="'+esc(t('wvplay'))+'">'+ico('play')+'</button>');$('#wvgo').onclick=()=>{P.tap=false;P.t0=Date.now();wvWait('');wvV().play().catch(()=>wvTap(P))}}
function wvErr(P,msg){wvDrop(P);P.over=true;P.live=false;const u=(P.r&&P.r.url)||P.u,s=P.r&&P.r.servers&&P.r.servers[0];
 wvSay('<b>'+esc(msg)+'</b><div class="row"><button class="btn" id="wvre">'+esc(t('wvretry'))+'</button><button class="btn gh" id="wvpc">'+ico('pc')+esc(t('onpc2'))+'</button>'+(s?'<button class="btn gh" id="wvst">'+esc(t('wvsite'))+'</button>':'<a class="btn gh" target="_blank" rel="noopener" href="'+esc(viaBrave(u))+'">'+esc(t('wvopen'))+'</a>')+'</div>','err');
 $('#wvre').onclick=()=>{try{localStorage.removeItem('sbWv2:'+P.u)}catch(e){}const w=P.w,at=P.at;wvStop();w.time=at||w.time;webHere(w,P.u===w.url?'':P.u)};$('#wvpc').onclick=()=>pcOpen(P.w);if($('#wvst'))$('#wvst').onclick=()=>wvSite(P,true)}
/* the site's own player, when you ask for it: locked in a box (no pop-ups) unless you unlock it */
function wvSite(P,on){P.site=on;P.over=false;wvDrop(P);const f=$('#wvf');if(on){try{wvV().pause()}catch(e){}wvSay('');const s=P.r.servers[P.si]||P.r.servers[0];f.innerHTML='<iframe src="'+esc(s.src)+'" '+(P.free?'':'sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" ')+'allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="origin"></iframe>'}else{f.innerHTML='';P.fail={};P.steps=0;wvPick(P)}wvUi(P)}
function wvShell(){$('#wvp').innerHTML='<div class="card" id="wvcard"><div class="wvh"><b id="wvt"></b><button class="btn gh rnd" id="wvtopc" aria-label="'+esc(t('onpc2'))+'" title="'+esc(t('onpc2'))+'">'+ico('pc')+'</button><button class="btn gh rnd" id="wvx" aria-label="close">✕</button></div>'
  +'<div class="wvs"><video id="wvv" controls playsinline preload="auto"></video><div id="wvf"></div><div id="wvo" class="wvo"></div></div><div id="wvc"></div></div>';
 $('#wvx').onclick=()=>{wvSave(WVS,true);wvStop()};$('#wvtopc').onclick=()=>WVS&&pcOpen(WVS.w);
 const v=wvV();
 v.onplaying=()=>{const P=WVS;if(!P||!P.md||P.busy)return;P.tap=false;P.live=true;P.moved=Date.now();wvSay('');if(P.way==='line')try{localStorage.setItem('sbWay:'+hostOf(P.md.url),'line')}catch(e){}};
 v.onpause=()=>wvSave(WVS,true);
 v.onerror=()=>{const P=WVS;if(P&&P.md&&!P.hls&&!P.busy&&v.getAttribute('src'))wvBad(P,'error')};
 v.onended=()=>{const P=WVS;if(!P||!P.live)return;wvSave(P,true);if(P.r.next)wvCount(P)};}
function wvCount(P){let n=6;const end=()=>{clearInterval(P.cd);P.cd=0};const go=()=>{end();if(WVS===P)webHere(P.w,P.r.next,true)};const d=()=>{const e=$('#wvcn');if(e)e.textContent=n};
 wvSay('<span>'+esc(t('wvnext'))+' <b id="wvcn">'+n+'</b></span><div class="row"><button class="btn" id="wvnow">'+esc(t('wvplay'))+'</button><button class="btn gh" id="wvno">✕</button></div>','err');
 $('#wvnow').onclick=go;$('#wvno').onclick=()=>{end();wvSay('')};P.cd=setInterval(()=>{if(WVS!==P)return end();if(--n<=0)go();else d()},1000)}
/* the title and the buttons, apart from the player */
function wvUi(P){const r=P.r||{},w=P.w,c=$('#wvc');if(!c)return;
 const nice=String(r.title||w.name).split(/ [-|–] /)[0].replace(/(مشاهدة|مسلسل|فيلم|انمي|مترجمة|مترجم|اون لاين|كاملة|HD)/g,' ').replace(/ +/g,' ').trim()||w.name;
 $('#wvt').textContent=(r.ep&&!/الحلقة|episode/i.test(nice)?t('ep1')+' '+r.ep+' • ':'')+nice;
 if(!r.servers){c.innerHTML='';return}
 c.innerHTML='<div class="row wvb">'+(r.prev?'<button class="btn gh" data-epu="'+esc(r.prev)+'">'+esc(t('wvprev'))+'</button>':'')+(r.next?'<button class="btn" data-epu="'+esc(r.next)+'">'+esc(t('wvnext'))+'</button>':'')+(r.eps&&r.eps.length>1?'<button class="btn gh" id="wveps">'+esc(t('wveps'))+'</button>':'')+'</div>'
  +(P.open?'<div class="wvn">'+r.eps.map((e)=>'<button class="btn '+(e.n===r.ep?'':'gh')+'" data-epu="'+esc(e.u)+'">'+e.n+'</button>').join('')+'</div>':'')
  +(r.servers.length>1?'<p class="hint">'+esc(t('wvsrv'))+'</p><div class="wvn">'+r.servers.map((x,i)=>'<button class="btn '+(i===P.si?'':'gh')+(P.fail[i]?' nogo':'')+'" data-si="'+i+'">'+esc(x.name||(t('wvsrv1')+' '+(i+1)))+'</button>').join('')+'</div>':'')
  +'<p class="hint">'+(P.site?'<a href="#" id="wvours">'+esc(t('wvours'))+'</a> • <a href="#" id="wvfree">'+esc(P.free?t('wvsafe'):t('wvnosb'))+'</a>':esc(t('wvadv'))+' <a href="#" id="wvsi">'+esc(t('wvsite'))+'</a>')+'</p>';
 c.querySelectorAll('[data-epu]').forEach((b)=>b.onclick=()=>{wvSave(P,true);if(P.cd){clearInterval(P.cd);P.cd=0}$('#wvf').innerHTML='';webHere(w,b.dataset.epu,true)});
 if($('#wveps'))$('#wveps').onclick=()=>{P.open=!P.open;wvUi(P)};
 c.querySelectorAll('[data-si]').forEach((b)=>b.onclick=()=>{const i=+b.dataset.si,v=wvV();if(P.live&&v.currentTime>3)P.at=v.currentTime;P.si=i;P.fail={};P.steps=0;P.fresh=0;P.over=false;P.only=true;P.site=false;$('#wvf').innerHTML='';try{localStorage.setItem('sbSrv:'+hostOf(P.r.url),hostOf(P.r.servers[i].src))}catch(e){}wvUi(P);wvPick(P)});
 const l=(id,f)=>{const a=$(id);if(a)a.onclick=(e)=>{e.preventDefault();f()}};l('#wvsi',()=>wvSite(P,true));l('#wvours',()=>wvSite(P,false));l('#wvfree',()=>{P.free=!P.free;wvSite(P,true)});}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&WVS)wvSave(WVS,true)});addEventListener('pagehide',()=>{if(WVS)wvSave(WVS,true)});
function ytPlay(w){wvStop();const id=w&&ytId(w.url);if(!id)return;clearInterval(ytT);
 $('#ytp').innerHTML='<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b>'+esc(w.name)+'</b><button class="btn gh" id="ytx">✕</button></div><div style="position:relative;padding-top:56.25%;margin-top:8px"><div id="ytf" style="position:absolute;inset:0"></div></div></div>';
 $('#ytx').onclick=()=>{save();clearInterval(ytT);$('#ytp').innerHTML=''};scrollTo(0,0);
 let pl=null;const save=()=>{try{const s=Math.floor(pl?.getCurrentTime?.()||0);const vid=pl?.getVideoData?.().video_id||id;if(s>3){w.time=s;w.url='https://www.youtube.com/watch?v='+vid;cmd({type:'webProg',id:w.id,url:w.url,t:s,d:Math.floor(pl?.getDuration?.()||0)})}}catch{}};
 const go=()=>{pl=new YT.Player('ytf',{width:'100%',height:'100%',videoId:id,playerVars:{start:Math.floor(w.time||0),autoplay:1,playsinline:1,rel:0},events:{onStateChange:(e)=>{if(e.data===2||e.data===0)save()}}});ytT=setInterval(()=>{if(!document.getElementById('ytf'))return clearInterval(ytT);save()},10000)};
 if(window.YT?.Player)go();else{window.onYouTubeIframeAPIReady=go;if(!ytApi){ytApi=document.createElement('script');ytApi.src='https://www.youtube.com/iframe_api';document.head.appendChild(ytApi)}}}
let pt=0;function playHere(sh,e){const vp=$('#vp');vp.innerHTML='<b>'+esc(e.name)+'</b><video controls playsinline autoplay src="/ep/'+e.id+'?k='+K+'"></video>';const v=vp.querySelector('video');
 v.onloadedmetadata=()=>{if(e.t&&e.t<v.duration-20)v.currentTime=e.t};clearInterval(pt);pt=setInterval(()=>{if(!v.isConnected)return clearInterval(pt);if(v.duration&&!v.paused){e.t=v.currentTime;e.d=v.duration;cmd({type:'epProg',ep:e.id,t:Math.floor(v.currentTime),d:Math.floor(v.duration)})}},5000);
 v.onended=()=>{cmd({type:'epProg',ep:e.id,t:Math.floor(v.duration),d:Math.floor(v.duration)});const n=sh.eps[sh.eps.indexOf(e)+1];if(n)playHere(sh,n)};scrollTo(0,0);}
const mmss=(n)=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
function drawShots(){const l=S.shots||[];
 /* one shelf per game, the game with the newest capture first */
 const by=new Map();l.forEach((x,i)=>{const g=x.game||t('other');if(!by.has(g))by.set(g,[]);by.get(g).push(i)});
 const tileOf=(x,i)=>'<button class="g wide" data-sh="'+i+'"><span class="ini">'+(x.video?'▶':'🖼')+'</span>'+pimg(x.pic,'')+(x.video?'<i class="play">▶</i>'+(x.dur?'<b class="dur">'+mmss(x.dur)+'</b>':''):'')+(x.src==='kairos'?'<b class="src">Kairos</b>':'')+'</button>';
 $('#sg').innerHTML=l.length?[...by].map(([g,ix])=>'<h3 class="shh">'+esc(g)+' <small>'+ix.length+'</small></h3><div class="grid sg">'+ix.map((i)=>tileOf(l[i],i)).join('')+'</div>').join(''):'<p class="hint">'+t('none')+'</p>';
 document.querySelectorAll('[data-sh]').forEach((b)=>b.onclick=()=>openShot(l[Number(b.dataset.sh)]));}
function openShot(x){const sv=$('#sv');const src='/ep/'+x.id+'?k='+K;
 sv.innerHTML=(RELAY?(x.video?'<img id="svi" alt=""><p class="hint">'+t('awayclip2')+'</p>':'<img id="svi">'):(x.video?'<video controls playsinline autoplay src="'+src+'"></video>':'<img src="'+src+'">'))+'<b>'+esc(x.game)+(x.dur?' • '+mmss(x.dur):'')+'</b><div id="dlp" hidden><b class="bar"><i></i></b><small></small></div><div class="row">'+(RELAY&&x.video?'<button class="btn" id="shq">⚡ '+t('fastdl')+'</button>':'')+'<button class="btn'+(RELAY&&x.video?' gh':'')+'" id="shd">⬇ '+t(RELAY&&x.video?'origdl':'save')+'</button><button class="btn gh" id="shc">☁️</button><button class="btn gh" id="shx">✕</button></div>';sv.hidden=false;
 if(RELAY)call('img',{id:x.pic}).then((r)=>{if(r&&r.d&&$('#svi'))$('#svi').src=r.d});
 $('#shx').onclick=()=>{sv.hidden=true;sv.innerHTML='';dlStop=true};
 $('#shc').onclick=async()=>{$('#shc').disabled=true;const r=await cmd({type:'toCloud',ep:x.id});toast(r.ok?t('cloudok'):(r.msg||t('fail')))};
 $('#shd').onclick=()=>getFile(x,false,$('#shd'));if($('#shq'))$('#shq').onclick=()=>getFile(x,true,$('#shq'));}
/* ⬇ the file comes to the phone in pieces (through the relay when away), then you pick where it goes: Photos, Files, any app */
let dlStop=false,dlBlob=null,dlName='';
/* the download keeps what it already got: if you leave the app and it stops, it carries on from the same spot when you're back */
let DL=null,wl=null;
const keepAwake=async(on)=>{try{if(on&&!wl&&navigator.wakeLock){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}else if(!on&&wl){wl.release();wl=null}}catch{}};
const dlProg=(via)=>{if(!$('#dlp'))return;const d=DL,pct=Math.round(d.got/d.size*100),sp=(d.got-d.g0)/Math.max(.5,(Date.now()-d.t0)/1000);$('#dlp i').style.width=pct+'%';$('#dlp small').textContent=via+' '+pct+'% • '+mb(d.got)+' / '+mb(d.size)+(sp>0?' • '+Math.max(1,Math.round((d.size-d.got)/sp))+' '+t('secleft'):'')};
const dlPush=(u)=>{DL.parts.push(u);DL.got+=u.byteLength};
async function getFile(x,small,b){const key=x.id+(small?':s':'');if(dlBlob&&dlName===x.name+(small?':s':'')){return saveBlob()}document.querySelectorAll('#shd,#shq').forEach((y)=>{if(y!==b)y.hidden=true});
 if(!RELAY){const a=document.createElement('a');a.href='/ep/'+x.id+'?k='+K+'&dl=1';a.download=x.name;document.body.appendChild(a);a.click();a.remove();return}
 b.disabled=true;dlStop=false;$('#dlp').hidden=false;
 if(!DL||DL.key!==key){$('#dlp small').textContent=t('preparing');
  const info=await cmd({type:'fileInfo',id:x.id,small:!!small});if(!info.ok){toast(info.msg||t('fail'));b.disabled=false;$('#dlp').hidden=true;return}
  DL={key,x,small,b,size:info.size,sha:info.sha,mime:info.mime,name:info.name,parts:[],got:0,run:false,fails:0,tries:0}}
 DL.b=b;return dlRun()}
async function dlRun(){const d=DL;if(!d||d.run||dlStop)return;d.run=true;keepAwake(true);d.t0=Date.now();d.g0=d.got;
 try{while(d.got<d.size&&!dlStop&&DL===d){
  if(!d.noDirect){$('#dlp small').textContent=t('linking');const r=await directGet(d).catch(()=>'x');if(r==='none')d.noDirect=true;if(d.got>=d.size||dlStop)break;if(r==='ok')continue;if(document.hidden)break}
  const ok=await relayGet(d);if(!ok){if(document.hidden)break;if(++d.fails>3){toast(t('fail'));break}}}
 }finally{d.run=false;keepAwake(false)}
 if(dlStop||DL!==d||!$('#dlp'))return;d.b.disabled=false;
 if(d.got>=d.size){const blob=new Blob(d.parts,{type:d.mime});
  /* make sure it arrived exactly as sent; if not, fetch it again the plain way */
  if(d.sha&&window.crypto&&crypto.subtle){$('#dlp small').textContent=t('checking');let same=true;try{const h=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());same=[...new Uint8Array(h)].map((v)=>v.toString(16).padStart(2,'0')).join('')===d.sha}catch{}
   cmd({type:'dlCheck',name:d.name,ok:same,via:d.noDirect?'relay':'direct',ua:navigator.userAgent}).catch(()=>{});
   if(!same&&d.tries<2){d.tries++;d.parts=[];d.got=0;d.noDirect=true;toast(t('again'));return dlRun()}}
  dlBlob=blob;dlName=d.x.name+(d.small?':s':'');d.x.saveAs=d.name;DL=null;d.b.hidden=false;d.b.textContent='💾 '+t('savenow');$('#dlp i').style.width='100%';$('#dlp small').textContent='✓ '+mb(dlBlob.size);if(document.hidden)try{navigator.vibrate&&navigator.vibrate(200)}catch{}}
 else $('#dlp small').textContent='⏸ '+Math.round(d.got/d.size*100)+'% • '+t('willgo')}
/* back in the app, or the net came back: carry on by itself */
['visibilitychange','pageshow','online'].forEach((e)=>(e==='visibilitychange'?document:window).addEventListener(e,()=>{if(!document.hidden&&DL&&!DL.run&&!dlStop)setTimeout(dlRun,400)}));
/* four pieces travel at once over the relay (each waits on the relay, so together they fill the line) */
async function relayGet(d){const CH=384*1024,base=d.got,n=Math.ceil((d.size-base)/CH),have=new Map();let next=0,flushed=0,bad=false;
 const flush=()=>{while(have.has(flushed)){dlPush(have.get(flushed));have.delete(flushed);flushed++}dlProg('🌍')};
 const one=async(i)=>{let r=null;for(let k=0;k<4&&!(r&&r.ok)&&!dlStop;k++)r=await cmd({type:'fileChunk',id:d.x.id,small:!!d.small,off:base+i*CH,len:CH});if(!r||!r.ok){bad=true;return}
  const bin=atob(r.d),u=new Uint8Array(bin.length);for(let q=0;q<bin.length;q++)u[q]=bin.charCodeAt(q);have.set(i,u);flush()};
 const worker=async()=>{while(!bad&&!dlStop&&next<n&&DL===d){await one(next++)}};
 await Promise.all([worker(),worker(),worker(),worker()]);return !bad&&d.got>=d.size}
/* ⚡ direct line to the PC (WebRTC): 'ok' finished, 'x' broke midway (try again), 'none' can't link on this network */
async function directGet(d){if(!window.RTCPeerConnection)return 'none';
 const pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
 const done=()=>{try{pc.close()}catch{}};
 try{const ch=pc.createDataChannel('f',{ordered:true});ch.binaryType='arraybuffer';
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((r)=>{if(pc.iceGatheringState==='complete')return r();const tm=setTimeout(r,4000);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(tm);r()}}});
  const a=await call('rtc',{sdp:pc.localDescription.sdp});if(!a||!a.ok||!a.sdp){done();return 'none'}
  await pc.setRemoteDescription({type:'answer',sdp:a.sdp});
  const open=await new Promise((r)=>{if(ch.readyState==='open')return r(true);const tm=setTimeout(()=>r(false),9000);ch.onopen=()=>{clearTimeout(tm);r(true)}});
  if(!open){done();return 'none'}
  return await new Promise((res)=>{let last=Date.now(),fin=false;const end=(v)=>{if(fin)return;fin=true;clearInterval(watch);done();res(v)};
   const watch=setInterval(()=>{if(dlStop||DL!==d||Date.now()-last>15000)end('x')},1000);
   ch.onmessage=(m)=>{last=Date.now();if(typeof m.data==='string'){const q=JSON.parse(m.data);if(q.t==='end')end(d.got>=d.size?'ok':'x');else if(q.t==='err')end('x');return}
    dlPush(new Uint8Array(m.data));dlProg('⚡')};
   ch.onclose=()=>end(d.got>=d.size?'ok':'x');
   ch.send(JSON.stringify({t:'get',id:d.x.id,small:!!d.small,off:d.got}))});
 }catch(e){done();return 'x'}}
async function saveBlob(){const nm=dlName.replace(/:s$/,'');const f=new File([dlBlob],nm,{type:dlBlob.type});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e&&e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(dlBlob);a.download=nm;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);}
$('#go').onclick=async()=>{const l=$('#mag').value.trim();if(!/^magnet:/i.test(l))return toast('magnet:…');const r=await cmd({type:'magnet',link:l});toast(r.ok?t('dlstart'):t('fail'));if(r.ok)$('#mag').value='';};
// the fixed address (pc-name.local): offer it once it answers, so the saved home-screen app keeps working if the PC's address changes
let fixChecked=false;async function checkFixed(s){if(RELAY||fixChecked||!s.host||location.hostname===s.host)return;fixChecked=true;try{const r=await fetch('http://'+s.host+':'+s.port+'/api/ping?k='+K,{mode:'cors'});const j=await r.json();if(j.ok)$('#fix').innerHTML='<div class="ban"><b>'+t('fixed')+'</b><a class="btn" href="http://'+s.host+':'+s.port+'/?k='+K+'">'+t('use')+'</a></div>';}catch{}}
$('#tl').onclick=async(e)=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;if((a==='cancel'||a==='remove'||(a==='pause'&&b.dataset.k==='s'))&&b.dataset.arm!=='1'){b.dataset.arm='1';b._t=b.textContent;b.textContent=t(a==='pause'?'pauseall':'sure2');setTimeout(()=>{if(b.isConnected){b.dataset.arm='';b.textContent=b._t}},4000);return;}
 b.disabled=true;const r=await cmd(b.dataset.k==='s'?{type:'steamAct',id:b.dataset.id,act:a}:{type:'torAct',id:b.dataset.id,act:a});toast(r.msg||(r.ok?t('pcok'):t('fail')));setTimeout(poll,1500);};
$('#dlc').onclick=async()=>{const r=await cmd({type:'dlClear'});toast(r.ok?t('cleared'):t('fail'));setTimeout(poll,1500);};
const mb=(n)=>n>1073741824?(n/1073741824).toFixed(1)+' GB':Math.max(1,Math.round(n/1048576))+' MB';
function drawFiles(){const l=S.shared||[];if(document.querySelector('#fl [data-arm="1"]'))return;$('#fl').innerHTML=l.length?l.map((f)=>'<div class="t"><span>'+(f.video?'🎬 ':'📄 ')+esc(f.name)+'<small> '+mb(f.size)+(f.up?' • ☁️ '+t('uploading'):'')+'</small></span><span class="ctl">'+(RELAY?'':'<a class="btn gh" href="/ep/'+f.id+'?k='+K+'&dl=1" download>⬇</a>')+'<button class="btn gh" data-fdel="'+f.id+'">🗑</button></span></div>').join(''):'<p class="hint">'+t('noshared')+'</p>';
 document.querySelectorAll('[data-fdel]').forEach((b)=>b.onclick=async()=>{if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent=t('sure2');setTimeout(()=>{if(b.isConnected){b.dataset.arm='';b.textContent='🗑'}},4000);return;}const r=await cmd({type:'sharedDel',id:b.dataset.fdel});toast(r.ok?t('deleted'):t('fail'));b.dataset.arm='';setTimeout(poll,800)});}
$('#brv').checked=brave;$('#brv').onchange=()=>{brave=$('#brv').checked;try{localStorage.setItem('sbBrave',brave?'1':'0')}catch{}drawWatch();toast(brave?t('braveon'):t('braveoff'))};
/* 🔒 PIN for the PC controls: asked once, kept on this phone */
let PIN='';try{PIN=localStorage.getItem('sbPin')||''}catch{}
function askPin(r){$('#pinbox').hidden=false;$('#pinmsg').textContent=r&&r.msg?r.msg:t('pinh');$('#pinrow').hidden=!!(r&&(r.needPin==='unset'||r.needPin==='locked'));if(!$('#pinrow').hidden)setTimeout(()=>$('#pin').focus(),50);if(r&&r.needPin==='wrong'){PIN='';try{localStorage.removeItem('sbPin')}catch{}}}
let busyAt=0;const scmd=(o)=>!PIN?(askPin(),Promise.resolve({ok:false,needPin:'ask'})):cmd(Object.assign({},o,{pin:PIN})).then((r)=>{if(r&&r.needPin){askPin(r);if(scrOn)scrStop()}if(r&&r.busy&&Date.now()-busyAt>2500){busyAt=Date.now();toast(r.msg)}return r});
$('#pingo').onclick=async()=>{const v=$('#pin').value.replace(/[٠-٩]/g,(d)=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,(d)=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[ ]/g,'');if(!v)return;const r=await cmd({type:'pinCheck',pin:v});if(r.ok){PIN=v;try{localStorage.setItem('sbPin',v)}catch{}$('#pinbox').hidden=true;$('#pin').value='';toast(t('pinok2'))}else{$('#pinmsg').textContent=r.msg||t('fail')}};
$('#pinx').onclick=()=>{$('#pinbox').hidden=true};
$('#pin').onkeydown=(e)=>{if(e.key==='Enter')$('#pingo').click()};
document.querySelector('.tabs [data-t=pc]').addEventListener('click',()=>{if(!PIN)askPin()});
/* 👁 screen: frames only while you look at it */
let scrOn=false,scrTouch=0;
async function scrLoop(){const im=$('#scr');while(scrOn){if(document.hidden||$('#pc').hidden||Date.now()-scrTouch>180000){scrStop();break}const want=Math.min(1920,Math.max(1280,Math.round((im.clientWidth||innerWidth)*(devicePixelRatio||1)*1.5)));const t0=Date.now();const r=await scmd({type:'screen',w:RELAY?Math.min(960,want):want,q:RELAY?.6:.8});if(!scrOn)break;if(r&&r.d){const n=new Image();n.src=r.d;try{await n.decode()}catch{}if(!scrOn)break;im.src=r.d}const took=Date.now()-t0;await new Promise((z)=>setTimeout(z,RELAY?Math.max(150,600-took):Math.max(30,90-took)))}}
function scrStop(){scrOn=false;$('#scrbox').hidden=true;$('#scrgo').textContent=t('scron')}
$('#scrgo').onclick=()=>{if(scrOn){scrStop();return}scrOn=true;scrTouch=Date.now();$('#scrbox').hidden=false;$('#scrgo').textContent=t('scroff');scrLoop()};
$('#scr').onclick=(e)=>{const r=$('#scr').getBoundingClientRect();scrTouch=Date.now();scmd({type:'input',a:'abs',x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}).then(()=>scmd({type:'input',a:'click',b:'l'}))};
/* 🖱 touchpad: moves are added up and sent one at a time, so nothing piles up */
const tp=$('#tp');let tl=null,tacc={x:0,y:0,w:0},tbusy=false,tmoved=false,tstart=0,tfing=0;
const tavg=(ts)=>{let x=0,y=0;for(const q of ts){x+=q.clientX;y+=q.clientY}return{x:x/ts.length,y:y/ts.length}};
async function tflush(){if(tbusy)return;const x=Math.round(tacc.x),y=Math.round(tacc.y),w=Math.trunc(tacc.w);if(!x&&!y&&!w)return;tbusy=true;tacc.x-=x;tacc.y-=y;tacc.w-=w;if(w)await scmd({type:'input',a:'wheel',n:w});if(x||y)await scmd({type:'input',a:'rel',x,y});tbusy=false;tflush()}
tp.addEventListener('touchstart',(e)=>{e.preventDefault();tfing=Math.max(tfing,e.touches.length);if(e.touches.length===e.changedTouches.length){tfing=e.touches.length;tmoved=false;tstart=Date.now()}tl=tavg(e.touches);scrTouch=Date.now()},{passive:false});
tp.addEventListener('touchmove',(e)=>{e.preventDefault();const c=tavg(e.touches);const dx=c.x-tl.x,dy=c.y-tl.y;tl=c;if(Math.abs(dx)+Math.abs(dy)>1.5)tmoved=true;if(e.touches.length>=2)tacc.w-=dy/18;else{const f=Math.min(3.2,1.6+Math.hypot(dx,dy)/12);tacc.x+=dx*f;tacc.y+=dy*f}tflush()},{passive:false});
tp.addEventListener('touchend',(e)=>{e.preventDefault();if(e.touches.length)return;if(!tmoved&&Date.now()-tstart<300)scmd({type:'input',a:'click',b:tfing>=2?'r':'l'});tfing=0},{passive:false});
document.querySelectorAll('[data-ck]').forEach((b)=>b.onclick=()=>scmd({type:'input',a:'click',b:b.dataset.ck}));
document.querySelectorAll('[data-k]').forEach((b)=>b.onclick=()=>scmd({type:'input',a:'key',k:b.dataset.k}));
$('#kbgo').onclick=async()=>{const v=$('#kb').value;if(!v)return;const r=await scmd({type:'input',a:'text',t:v});if(r.ok)$('#kb').value='';else toast(t('fail'))};
$('#kb').onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();$('#kbgo').click()}};
/* ⏱ play time */
$('#playl').onchange=async()=>{const r=await cmd({type:'playLimit',min:Number($('#playl').value)});toast(r.ok?t('limitset'):t('fail'))};
/* 🌙 night & 🔄 updates */
const epTr=(n)=>document.documentElement.lang==='en'&&n?String(n).replace(/الموسم\\s*(\\d+)/g,'S$1').replace(/الحلقة\\s*(\\d+)/g,'Ep $1').replace(/الفيلم/g,'Movie'):n;
const hrName=(h)=>document.documentElement.lang==='en'?((h%12||12)+(h<12?' AM':' PM')):((h%12||12)+' '+(h<4?'بالليل':h<12?'الصبح':h<15?'الظهر':h<18?'العصر':h<19?'المغرب':'بالليل'));
const hrFill=()=>{for(const id of ['#ngf','#ngto']){const sel=$(id),v=sel.value;sel.innerHTML=Array.from({length:24},(_,h)=>'<option value="'+h+'">'+hrName(h)+'</option>').join('');if(v)sel.value=v}};hrFill();
$('#ngt').onchange=$('#ngf').onchange=$('#ngto').onchange=async()=>{const r=await cmd({type:'nightSet',on:$('#ngt').checked,from:Number($('#ngf').value),to:Number($('#ngto').value)});if(!r.ok)toast(t('fail'));else{S.night={...(S.night||{}),on:$('#ngt').checked,from:Number($('#ngf').value),to:Number($('#ngto').value)};drawExtra()}};
$('#updl').onclick=async(e)=>{const b=e.target.closest('[data-u1]');if(!b)return;b.disabled=true;b.textContent='⏳';const r=await cmd({type:'steamUpdate',ids:[b.dataset.u1]});toast(r.msg||(r.ok?t('pcok'):t('fail')));setTimeout(poll,1500)};
$('#updgo').onclick=async()=>{const b=$('#updgo');if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent=t('updsure');setTimeout(()=>{b.dataset.arm='';b.textContent=t('updall')},4000);return}b.dataset.arm='';b.textContent=t('updall');const r=await cmd({type:'steamUpdate'});toast(r.msg||(r.ok?t('pcok'):t('fail')));setTimeout(poll,2000)};
$('#clipto').onclick=async()=>{let v=$('#clip').value;if(!v){try{v=await Promise.race([navigator.clipboard.readText(),new Promise((z)=>setTimeout(()=>z(''),2500))])}catch{v=''}}if(!v){toast(t('clipempty'));$('#clip').focus();return}const r=await scmd({type:'clipSet',text:v});if(r.ok){toast(t('clipsent'));$('#clip').value=''}else if(!r.needPin)toast(t('fail'))};
$('#clipfrom').onclick=async()=>{const r=await scmd({type:'clipGet'});if(!r.ok)return;$('#clip').value=r.text||'';let ok=false;try{await navigator.clipboard.writeText(r.text||'');ok=true}catch{}toast(r.text?(ok?t('clipgot'):t('clipshown')):t('clipnone'))};
function drawExtra(){const dv=S.devices||[];const ago=(x)=>{const m=Math.round((Date.now()-x)/60000);return m<2?t('now'):m<60?m+' '+t('minago'):Math.round(m/60)+' '+t('hago')};$('#devl').innerHTML=dv.map((d)=>'<div class="t"><span>'+(d.via==='wifi'?'🏠 ':'🌍 ')+esc(d.name)+(d.me?' <small>('+t('thisdev')+')</small>':'')+'</span><i style="font-weight:400;color:var(--dim)">'+ago(d.last)+'</i></div>').join('');const p=S.play||{};const hm=(m)=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0');$('#playn').textContent=t('playmin')+' '+hm(p.min||0)+(p.limit?' / '+hm(p.limit):'');if(document.activeElement!==$('#playl'))$('#playl').value=String(p.limit||0);
 const n=S.night||{};if(document.activeElement!==$('#ngt'))$('#ngt').checked=!!n.on;if(!$('#ngf').options.length||$('#ngf').dataset.l!==document.documentElement.lang){hrFill();$('#ngf').dataset.l=document.documentElement.lang}if(document.activeElement!==$('#ngf'))$('#ngf').value=String(n.from??0);if(document.activeElement!==$('#ngto'))$('#ngto').value=String(n.to??8);$('#ngnow').textContent=n.on?((n.from??0)===(n.to??8)?t('ngall'):t('ngwin').replace('%a',hrName(n.from??0)).replace('%b',hrName(n.to??8))):'';$('#ngq').innerHTML=(n.q||[]).length?'<p class="hint">'+t('nightq')+'</p>'+n.q.map((x,i)=>'<div class="t"><span>⏰ '+esc(x)+'</span><button class="btn gh" data-nq="'+i+'">✕</button></div>').join(''):'';
 document.querySelectorAll('[data-nq]').forEach((b)=>b.onclick=async()=>{await cmd({type:'nightDel',i:Number(b.dataset.nq)});poll()});
 const u=S.updates||[];$('#updc').hidden=!u.length;$('#updl').innerHTML=u.map((x)=>'<div class="t" style="align-items:center"><span>'+esc(x.name)+(x.size?' <small><bdi dir="ltr">'+sz(x.size)+'</bdi></small>':'')+'</span><button class="btn gh" data-u1="'+esc(x.id)+'">'+esc(bare(t('upd1')))+'</button></div>').join('');}
function drawPc(){const p=S.pc||{};$('#pcg').textContent=p.game?t('pcgame')+' '+p.game:t('pcidle');$('[data-pca=kill]').hidden=!p.game;$('[data-pca=cancel]').hidden=!p.shut;}
document.querySelectorAll('[data-pca]').forEach((b)=>b.onclick=async()=>{const a=b.dataset.pca;if(a!=='lock'&&a!=='cancel'&&b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent=t('sure');clearTimeout(b._a);b._a=setTimeout(()=>{b.dataset.arm='';put(b)},4000);return;}clearTimeout(b._a);b.dataset.arm='';put(b);const r=await scmd({type:'pc',act:a});toast(r.ok?(r.msg||t('pcok')):(r.msg||t('fail')));poll();});
/* ---------- 🎛️ Stream Deck & 🎚️ Mixer: one screen split into 1–4 panes; all the drawing and dragging happens here, on the phone ---------- */
let DECK=null,dkState={},curTab='',mxT=0,mxBusy=false,mxHold={},MX=null,mxIco={},EDIT=false;
try{mxIco=JSON.parse(localStorage.getItem('sbMxIco')||'{}')}catch{}
try{DECK=JSON.parse(localStorage.getItem('sbDeck')||'null')}catch{}
let WS={n:'2h',c:.62,r:.5,panes:[{k:'deck',pg:0},{k:'mix'},{k:'deck',pg:1},{k:'mix'}]};
try{WS=Object.assign(WS,JSON.parse(localStorage.getItem('sbWs')||'{}'))}catch{}
const wsSave=()=>{try{localStorage.setItem('sbWs',JSON.stringify(WS))}catch{}};
const paneCount=()=>WS.n==='1'?1:WS.n==='3'?3:WS.n==='4'?4:2;
/* ===================== YouTube music player (phone/iPad) ===================== */
var yt=null,ytReady=false,ytPend=[],ytPlaying=false,ytElapsed=0,ytTimer=0,reported=true;
var curList=null,curTracks=[],order=[],opos=0,curTrack=null,shuffle=false,repeat='off';
var ymResults=[],ymRecent=[],ymPn='home',ymPickTracks=null;
try{ymRecent=JSON.parse(localStorage.getItem('ymRecent')||'[]')}catch(e){}
function ymLib(){return (S&&S.ytl)||[];}
function ymThumb(v){return 'https://i.ytimg.com/vi/'+v+'/mqdefault.jpg';}
function ymss(x){x=Math.max(0,Math.floor(x||0));return Math.floor(x/60)+':'+String(x%60).padStart(2,'0');}
function ymHue(n){var h=0,str=String(n||'');for(var i=0;i<str.length;i++)h=(h*31+str.charCodeAt(i))%360;return h;}
/* ---- the YouTube IFrame player, loaded once ---- */
function ytLoad(){if(window.YT&&window.YT.Player)return ytInit();if(document.getElementById('ytapi'))return;var s=document.createElement('script');s.id='ytapi';s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s);window.onYouTubeIframeAPIReady=ytInit;}
function ytInit(){if(yt)return;try{yt=new YT.Player('ytp',{width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,controls:0,modestbranding:1,iv_load_policy:3,fs:0},events:{onReady:function(){ytReady=true;var q=ytPend.splice(0);for(var i=0;i<q.length;i++)q[i]();},onStateChange:ytState,onError:function(){toast(t('yerr2'));setTimeout(function(){ytNext(true)},800);}}});}catch(e){}}
function ytDo(f){if(ytReady&&yt)f();else{ytPend.push(f);ytLoad();}}
function ytState(e){var P=YT.PlayerState;if(e.data===P.PLAYING){ytPlaying=true;ytTick();}else if(e.data===P.PAUSED){ytPlaying=false;}else if(e.data===P.ENDED){ytReport();ytNext(true);}ymDraw();}
function ytTick(){clearInterval(ytTimer);ytTimer=setInterval(function(){if(!ytPlaying)return;ytElapsed++;ymProgress();if((ytElapsed%15)===0&&!reported&&ytElapsed>=25)ytReport(true);},1000);}
function ytReport(keep){if(!reported&&curTrack&&ytElapsed>=20)cmd({type:'ytPlayed',v:curTrack.v,t:curTrack.t,a:curTrack.a,sec:ytElapsed});if(!keep)reported=true;}
function ytCur(){try{return yt.getCurrentTime()||0}catch(e){return 0}}
function ytDur(){try{return yt.getDuration()||0}catch(e){return 0}}
/* ---- queue ---- */
/* the phone plays through YouTube's own small player, and nothing of ours reaches the ads in it. Brave (the app on the phone) takes them out: the songs open there, this one first */
var ymBrave=false;try{ymBrave=localStorage.getItem('ymBrave')==='1'}catch(e){}
function ymBraveGo(){var ids=[];for(var i=0;i<order.length&&ids.length<50;i++){var x=curTracks[order[(opos+i)%order.length]];if(x&&/^[\\w-]{11}$/.test(x.v||'')&&ids.indexOf(x.v)<0)ids.push(x.v)}if(!ids.length)return false;try{if(yt&&ytPlaying)yt.pauseVideo()}catch(e){}
 var u=ids.length>1?'https://www.youtube.com/watch_videos?video_ids='+ids.join(','):'https://www.youtube.com/watch?v='+ids[0];if(navigator.brave){window.open(u,'_blank')||(location.href=u);return true}
 var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);setTimeout(function(){if(!document.hidden)toast(t('ybrvx'))},2500);
 if(ios)location.href='brave://open-url?url='+encodeURIComponent(u);else if(/Android/.test(navigator.userAgent))location.href='intent://'+u.slice(8)+'#Intent;scheme=https;package=com.brave.browser;S.browser_fallback_url='+encodeURIComponent('https://play.google.com/store/apps/details?id=com.brave.browser')+';end';else window.open(u,'_blank');return true}
function ymBraveDraw(){var b=$('#ymBrv');if(!b)return;b.setAttribute('aria-checked',ymBrave);b.textContent=t(ymBrave?'ybrv1':'ybrv0');$('#ymBrvH').textContent=ymBrave?'':t('ybrvh');$('#ymBrvH').hidden=ymBrave}
function playList(list,startIdx){curList=list;curTracks=(list&&list.tracks)||[];if(!curTracks.length)return;buildOrder(startIdx||0);if(ymBrave){if(shuffle===false)opos=Math.max(0,Math.min(startIdx||0,order.length-1));if(ymBraveGo())return}loadAt(0,true);ymOpenNow();}
function buildOrder(startIdx){var idx=[];for(var i=0;i<curTracks.length;i++)idx.push(i);if(shuffle){for(var j=idx.length-1;j>0;j--){var k=Math.floor(Math.random()*(j+1));var tmp=idx[j];idx[j]=idx[k];idx[k]=tmp;}var p=idx.indexOf(startIdx);if(p>=0){idx.splice(p,1);idx.unshift(startIdx);}order=idx;opos=0;}else{order=idx;opos=Math.max(0,Math.min(startIdx,idx.length-1));}}
function loadAt(p,fresh){if(curTrack&&!fresh)ytReport();if(!order.length)return;opos=((p%order.length)+order.length)%order.length;curTrack=curTracks[order[opos]];if(!curTrack)return;if(!curTrack.v){loadAt.n=(loadAt.n||0)+1;if(loadAt.n<order.length)return loadAt(opos+1,true);loadAt.n=0;return}loadAt.n=0;reported=false;ytElapsed=0;ytPlaying=true;ytDo(function(){try{yt.loadVideoById(curTrack.v)}catch(e){}});ymRemember(curTrack);ymDraw();}
function ytNext(auto){if(auto&&repeat==='one')return loadAt(opos,true);if(opos+1<order.length)return loadAt(opos+1);if(repeat!=='off'||!auto)return loadAt(0);ytPlaying=false;try{yt.pauseVideo()}catch(e){}ymDraw();}
function ytPrev(){if(ytCur()>3)return ytDo(function(){yt.seekTo(0,true)});loadAt(opos-1);}
function ytToggle(){if(!curTrack)return;ytDo(function(){if(ytPlaying)yt.pauseVideo();else yt.playVideo();});}
function ytShuffleToggle(){shuffle=!shuffle;if(curTracks.length){var cur=order[opos];buildOrder(cur);}ymDraw();}
function ytRepeatToggle(){repeat=repeat==='off'?'all':repeat==='all'?'one':'off';ymDraw();}
/* ---- recents ---- */
function ymRemember(tr){if(!tr||!tr.v)return;ymRecent=[{v:tr.v,t:tr.t,a:tr.a}].concat(ymRecent.filter(function(x){return x.v!==tr.v}));ymRecent=ymRecent.slice(0,24);try{localStorage.setItem('ymRecent',JSON.stringify(ymRecent))}catch(e){}}
/* ---- colour the now-playing from the thumbnail ---- */
function ymColor(v){if(!v)return;var im=new Image();im.crossOrigin='anonymous';im.onload=function(){try{var c=document.createElement('canvas');c.width=c.height=16;var g=c.getContext('2d');g.drawImage(im,0,0,16,16);var d=g.getImageData(0,0,16,16).data,r=0,gr=0,b=0,w=0;for(var i=0;i<d.length;i+=4){var mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]),s2=(mx-mn)*(mx-mn)+30;r+=d[i]*s2;gr+=d[i+1]*s2;b+=d[i+2]*s2;w+=s2;}r/=w;gr/=w;b/=w;var kk=Math.min(1.5,120/Math.max(r,gr,b,1));document.documentElement.style.setProperty('--yc','rgb('+Math.round(r*kk)+','+Math.round(gr*kk)+','+Math.round(b*kk)+')');}catch(e){}};im.src=ymThumb(v);}
/* ---- now playing + mini ---- */
function ymPlaceBox(){var box=$('#ytpBox');if(!box)return;var open=!$('#ymNow').hidden;if(open){var r=$('#ytpSlot').getBoundingClientRect();box.className='big';box.style.left=r.left+'px';box.style.top=r.top+'px';box.style.width=r.width+'px';box.style.height=r.height+'px';}else{box.className='';box.style.cssText='';}}
function ymOpenNow(){$('#ymNow').hidden=false;document.body.classList.add('ym-focus');ymPlaceBox();ymDraw();}
function ymCloseNow(){$('#ymNow').hidden=true;document.body.classList.remove('ym-focus');ymPlaceBox();ymDraw();}
function ymProgress(){var d=ytDur(),c=ytCur(),p=d?Math.min(100,c/d*100):0;if($('#ymSeek')&&document.activeElement!==$('#ymSeek')){$('#ymSeek').value=Math.round(p);$('#ymSeek').style.setProperty('--p',p+'%');$('#ymP').textContent=ymss(c);$('#ymD').textContent=ymss(d);}if($('#ymMiBar'))$('#ymMiBar').style.width=p+'%';}
function ymDraw(){
 var has=!!curTrack;$('#ymMini').hidden=!has||!document.body.classList.contains('ym-open')||!$('#ymNow').hidden;
 if(has){ymColorApply();
  var ic=ytPlaying?SVG_PAUSE:SVG_PLAY;
  $('#ymPP').innerHTML=ic;$('#ymMiPP').innerHTML=ytPlaying?SVG_PAUSE_S:SVG_PLAY_S;
  $('#ymTi').textContent=curTrack.t||'';$('#ymAr').textContent=curTrack.a||'';
  $('#ymMiTi').textContent=curTrack.t||'';$('#ymMiAr').textContent=curTrack.a||'';
  if($('#ymMiImg').getAttribute('src')!==ymThumb(curTrack.v))$('#ymMiImg').setAttribute('src',ymThumb(curTrack.v));
  $('#ymNList').textContent=curList?curList.name:'';
 }
 $('#ymShuf').classList.toggle('on',shuffle);
 $('#ymRep').classList.toggle('on',repeat!=='off');$('#ymRep').classList.toggle('one',repeat==='one');
 ymProgress();
}
var _yc='';function ymColorApply(){if(curTrack&&curTrack.v!==_yc){_yc=curTrack.v;ymColor(curTrack.v);}}
var SVG_PLAY='<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',SVG_PAUSE='<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
var SVG_PLAY_S='<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',SVG_PAUSE_S='<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
/* ---- home ---- */
function ymGreet(){var h=new Date().getHours();$('#ymHi').textContent=t(h>=4&&h<12?'ygm':h<18?'yga':'yge');}
function ymRender(){
 if(document.querySelector('#music').hidden)return;
 ymGreet();
 var wk=(S&&S.ytStats&&S.ytStats.week)||0;$('#ymWeek').textContent=wk?('📊 '+t('ythisweek')+': '+ymDur2(wk)):'';
 var L=ymLib();
 $('#ymGrid').innerHTML=L.map(function(x,i){var bg=x.cover?'#282828 url(&quot;'+esc(x.cover)+'&quot;) center/cover':'linear-gradient(135deg,hsl('+ymHue(x.name)+',65%,48%),hsl('+((ymHue(x.name)+40)%360)+',60%,26%))';return '<button class="ym-tile" data-ml="'+i+'"><i style="background:'+bg+'">'+(x.cover?'':'🎵')+'</i><b dir="auto">'+esc(x.name)+'</b></button>'}).join('')+'<button class="ym-tile add" id="ymAddT"><i>＋</i><b>'+esc(t('yadd'))+'</b></button>';
 Array.prototype.forEach.call($('#ymGrid').querySelectorAll('[data-ml]'),function(b){b.onclick=function(){ymOpenDetail(+b.dataset.ml)}});
 if($('#ymAddT'))$('#ymAddT').onclick=ymAddOpen;
 var R=ymRecent.slice(0,20);$('#ymRecW').hidden=!R.length;
 $('#ymRec').innerHTML=R.map(function(x,i){return '<button class="ym-rc" data-rc="'+i+'"><img src="'+ymThumb(x.v)+'" alt="" loading="lazy"><b dir="auto">'+esc(x.t)+'</b><small dir="auto">'+esc(x.a||'')+'</small></button>'}).join('');
 Array.prototype.forEach.call($('#ymRec').querySelectorAll('[data-rc]'),function(b){b.onclick=function(){var x=ymRecent[+b.dataset.rc];playList({name:x.t,tracks:[{v:x.v,t:x.t,a:x.a,th:ymThumb(x.v)}]},0)}});
 ymDrawLib();
 ymDraw();
}
function ymDur2(min){min=min||0;var h=Math.floor(min/60),m=min%60;return h?(h+t('yhr')+' '+m+t('ymin')):(m+t('ymin'));}
/* ---- library pane ---- */
function ymDrawLib(){var el=$('#ymLib');if(!el)return;var L=ymLib();if(!L.length){el.innerHTML='<p class="ym-hint">'+esc(t('yemptylib'))+'</p>';return;}
 el.innerHTML=L.map(function(x,i){var bg=x.cover?'#282828 url(&quot;'+esc(x.cover)+'&quot;) center/cover':'linear-gradient(135deg,hsl('+ymHue(x.name)+',65%,48%),hsl('+((ymHue(x.name)+40)%360)+',60%,26%))';return '<div class="ym-track" data-ml="'+i+'" data-si="'+i+'"><img style="background:'+bg+'" src="'+(x.cover||'')+'" class="ym-fb"><div class="tk"><b dir="auto">'+esc(x.name)+'</b><small>'+(x.tracks?x.tracks.length:0)+' '+esc(t('ysongs'))+'</small></div><span class="ym-grip2" data-grip="'+i+'">≡</span></div>'}).join('');
 Array.prototype.forEach.call(el.querySelectorAll('[data-ml]'),function(b){b.onclick=function(e){if(ymDrag||e.target.closest('.ym-grip2'))return;ymOpenDetail(+b.dataset.ml)};var g=b.querySelector('.ym-grip2');if(g)g.onpointerdown=function(e){ymDragStart(e,b)}});
}
/* drag to reorder playlists */
var ymDrag=false,ymDragEl=null,ymDragI=-1;
function ymDragStart(e,el){e.preventDefault();ymDrag=true;ymDragEl=el;ymDragI=+el.dataset.si;el.classList.add('drag');try{el.setPointerCapture(e.pointerId)}catch(x){}
 var move=function(ev){var rows=[].slice.call($('#ymLib').querySelectorAll('.ym-track'));var y=ev.clientY,me=rows.indexOf(el);for(var k=0;k<rows.length;k++){if(k===me)continue;var r=rows[k].getBoundingClientRect();if(y>r.top&&y<r.bottom){if(k<me)rows[k].before(el);else rows[k].after(el);break;}}};
 var up=function(){el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.classList.remove('drag');var rows=[].slice.call($('#ymLib').querySelectorAll('.ym-track'));var to=rows.indexOf(el);if(to>=0&&to!==ymDragI){cmd({type:'ytMove',from:ymDragI,to:to}).then(function(){setTimeout(poll,500)});}setTimeout(function(){ymDrag=false},60);};
 el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
}
/* ---- playlist detail ---- */
var detI=-1;
function ymOpenDetail(i){var x=ymLib()[i];if(!x)return;detI=i;$('#ymDName').textContent=x.name;$('#ymDCount').textContent=(x.tracks?x.tracks.length:0)+' '+t('ysongs');$('#ymDImg').src=x.cover||ymThumb((x.tracks[0]||{}).v||'');
 $('#ymDTracks').innerHTML=(x.tracks||[]).map(function(tr,ti){return '<div class="ym-track" data-dt="'+ti+'"><img src="'+(tr.th||ymThumb(tr.v))+'" alt="" loading="lazy"><div class="tk"><b dir="auto">'+esc(tr.t)+'</b><small dir="auto">'+esc(tr.a||'')+'</small></div><button class="ym-trm" data-rm="'+ti+'">✕</button></div>'}).join('')||'<p class="ym-hint">'+esc(t('yemptylist'))+'</p>';
 Array.prototype.forEach.call($('#ymDTracks').querySelectorAll('[data-dt]'),function(b){b.onclick=function(e){if(e.target.closest('[data-rm]'))return;playList(ymLib()[detI],+b.dataset.dt)}});
 Array.prototype.forEach.call($('#ymDTracks').querySelectorAll('[data-rm]'),function(b){b.onclick=function(){cmd({type:'ytRmTrack',i:detI,ti:+b.dataset.rm}).then(function(){setTimeout(function(){poll().then(function(){ymOpenDetail(detI)})},500)})}});
 $('#ymDetail').hidden=false;
}
/* ---- search ---- */
function ymDrawRes(){$('#ymRes').innerHTML=ymResults.map(function(x,i){return '<div class="ym-track" data-sr="'+i+'"><img src="'+(x.th||ymThumb(x.v))+'" alt="" loading="lazy"><div class="tk"><b dir="auto">'+esc(x.t)+'</b><small dir="auto">'+esc(x.a||'')+'</small></div><button class="ym-tadd" data-add="'+i+'">＋</button></div>'}).join('');
 Array.prototype.forEach.call($('#ymRes').querySelectorAll('[data-sr]'),function(b){b.onclick=function(e){if(e.target.closest('[data-add]'))return;var x=ymResults[+b.dataset.sr];playList({name:x.t,tracks:[x]},0)}});
 Array.prototype.forEach.call($('#ymRes').querySelectorAll('[data-add]'),function(b){b.onclick=function(){ymPick([ymResults[+b.dataset.add]])}});
}
async function ymSearch(){var q=$('#ymQ').value.trim();if(!q)return;$('#ymRes').innerHTML='<p class="ym-hint">…</p>';var r=await cmd({type:'ytSearch',q:q});if(!r||r.needKey){$('#ymRes').innerHTML='<p class="ym-hint">'+esc(t('yneedkey'))+'</p>';return;}if(!r.ok){$('#ymRes').innerHTML='<p class="ym-hint">'+esc(r.msg||t('yerr'))+'</p>';return;}ymResults=r.items||[];if(!ymResults.length){$('#ymRes').innerHTML='<p class="ym-hint">'+esc(t('ynores'))+'</p>';return;}ymDrawRes();}
/* ---- add tracks to a playlist (chooser) ---- */
function ymPick(tracks){ymPickTracks=tracks;var L=ymLib();$('#ymPickList').innerHTML=L.map(function(x,i){return '<button class="ym-track" data-pk="'+i+'"><img src="'+(x.cover||'')+'" class="ym-fb"><div class="tk"><b dir="auto">'+esc(x.name)+'</b></div></button>'}).join('')+'<button class="ym-track" id="ymPickNew"><img style="visibility:hidden"><div class="tk"><b>＋ '+esc(t('ynew'))+'</b></div></button>';
 Array.prototype.forEach.call($('#ymPickList').querySelectorAll('[data-pk]'),function(b){b.onclick=function(){cmd({type:'ytAddTracks',i:+b.dataset.pk,tracks:ymPickTracks});$('#ymPickS').hidden=true;toast('➕');setTimeout(poll,500)}});
 $('#ymPickNew').onclick=function(){var n=prompt(t('yname'));if(n){cmd({type:'ytAdd',name:n,tracks:ymPickTracks});$('#ymPickS').hidden=true;toast('🎵');setTimeout(poll,500)}};
 $('#ymPickS').hidden=false;
}
/* ---- import ---- */
function ymAddOpen(){$('#ymAddU').value='';$('#ymAddN').value='';$('#ymAddN').placeholder=t('yname');$('#ymAddS').hidden=false;}
async function ymImport(){var text=$('#ymAddU').value.trim();if(!text)return;var nm=$('#ymAddN').value.trim();$('#ymAddGo').disabled=true;var r=await cmd({type:'ytImport',text:text});$('#ymAddGo').disabled=false;
 if(!r||!r.ok||!(r.items&&r.items.length)){if(r&&r.needKey)toast(t('yneedkey2'));else toast(t('ynores'));return;}
 await cmd({type:'ytAdd',name:nm||r.name||r.items[0].t,tracks:r.items});$('#ymAddS').hidden=true;toast('🎵 '+r.items.length);setTimeout(poll,600);
}
/* ---- queue sheet ---- */
function ymQueue(){var el=$('#ymQueueList');el.innerHTML=order.map(function(oi,p){var tr=curTracks[oi];return '<button class="ym-track'+(p===opos?' on':'')+'" data-q="'+p+'"><img src="'+(tr.th||ymThumb(tr.v))+'" alt="" loading="lazy"><div class="tk"><b dir="auto">'+esc(tr.t)+'</b><small dir="auto">'+esc(tr.a||'')+'</small></div></button>'}).join('');
 Array.prototype.forEach.call(el.querySelectorAll('[data-q]'),function(b){b.onclick=function(){loadAt(+b.dataset.q);$('#ymQueueS').hidden=true}});
 $('#ymQueueS').hidden=false;
}
/* ---- stats sheet ---- */
function ymStats(){var st=(S&&S.ytStats)||{songs:[],artists:[],week:0,total:0};var b=$('#ymStatsBody');
 b.innerHTML='<div class="stat-big"><div class="stat-card"><b>'+ymDur2(st.week||0)+'</b><small>'+esc(t('ythisweek'))+'</small></div><div class="stat-card"><b>'+ymDur2(st.total||0)+'</b><small>'+esc(t('ytotal'))+'</small></div></div>'
 +'<h4>'+esc(t('ytopsongs'))+'</h4>'+((st.songs||[]).map(function(x,i){return '<div class="ym-track"><img src="'+ymThumb(x.v)+'" alt="" loading="lazy"><div class="tk"><b dir="auto">'+esc(x.t)+'</b><small dir="auto">'+esc(x.a||'')+' · '+x.n+' '+esc(t('ytimes'))+'</small></div></div>'}).join('')||'<p class="ym-hint">'+esc(t('ynostats'))+'</p>')
 +'<h4>'+esc(t('ytopartists'))+'</h4>'+((st.artists||[]).map(function(x){return '<div class="ym-track"><div class="tk"><b dir="auto">'+esc(x.a)+'</b><small>'+x.n+' '+esc(t('ytimes'))+' · '+ymDur2(x.m)+'</small></div></div>'}).join('')||'');
 $('#ymStatsS').hidden=false;
}
/* ---- panes + wiring ---- */
function ymPane(p){ymPn=p;document.body.dataset.yp=p;Array.prototype.forEach.call(document.querySelectorAll('#ymNav [data-pn]'),function(b){b.classList.toggle('on',b.dataset.pn===p)});window.scrollTo(0,0);if(p==='search')setTimeout(function(){$('#ymQ').focus()},60);if(p==='lib')ymDrawLib();}
function ymWire(){
 document.addEventListener('error',function(e){if(e.target&&e.target.tagName==='IMG'&&e.target.className==='ym-fb')e.target.style.visibility='hidden';},true);
 Array.prototype.forEach.call(document.querySelectorAll('#ymNav [data-pn]'),function(b){b.onclick=function(){ymPane(b.dataset.pn)}});
 $('#ymBrv').onclick=function(){ymBrave=!ymBrave;try{localStorage.setItem('ymBrave',ymBrave?'1':'0')}catch(e){}ymBraveDraw()};$('#ymBrvN').onclick=ymBraveGo;ymBraveDraw();$('#ymAddBtn').onclick=ymAddOpen;$('#ymStatsB').onclick=ymStats;
 $('#ymGo').onclick=ymSearch;$('#ymQ').onkeydown=function(e){if(e.key==='Enter')ymSearch()};
 $('#ymAddGo').onclick=ymImport;$('#ymAddX').onclick=function(){$('#ymAddS').hidden=true};$('#ymAddS').onclick=function(e){if(e.target===$('#ymAddS'))$('#ymAddS').hidden=true};
 $('#ymDX').onclick=function(){$('#ymDetail').hidden=true};$('#ymDetail').onclick=function(e){if(e.target===$('#ymDetail'))$('#ymDetail').hidden=true};
 $('#ymDPlay').onclick=function(){if(shuffle)ytShuffleToggle();playList(ymLib()[detI],0);$('#ymDetail').hidden=true};
 $('#ymDShuf').onclick=function(){if(!shuffle)shuffle=true;playList(ymLib()[detI],0);$('#ymDetail').hidden=true};
 $('#ymPickX').onclick=function(){$('#ymPickS').hidden=true};$('#ymPickS').onclick=function(e){if(e.target===$('#ymPickS'))$('#ymPickS').hidden=true};
 $('#ymQX').onclick=function(){$('#ymQueueS').hidden=true};$('#ymQueueS').onclick=function(e){if(e.target===$('#ymQueueS'))$('#ymQueueS').hidden=true};
 $('#ymStatsX').onclick=function(){$('#ymStatsS').hidden=true};$('#ymStatsS').onclick=function(e){if(e.target===$('#ymStatsS'))$('#ymStatsS').hidden=true};
 $('#ymQueueB').onclick=ymQueue;
 $('#ymDown').onclick=ymCloseNow;
 $('#ymMini').onclick=function(e){if(e.target.closest('button'))return;ymOpenNow()};
 $('#ymMiPP').onclick=function(e){e.stopPropagation();ytToggle()};$('#ymMiNx').onclick=function(e){e.stopPropagation();ytNext(false)};
 $('#ymPP').onclick=ytToggle;$('#ymPrev').onclick=ytPrev;$('#ymNext').onclick=function(){ytNext(false)};
 $('#ymShuf').onclick=ytShuffleToggle;$('#ymRep').onclick=ytRepeatToggle;
 $('#ymSeek').oninput=function(){$('#ymSeek').style.setProperty('--p',$('#ymSeek').value+'%');};
 $('#ymSeek').onchange=function(){var d=ytDur();ytDo(function(){yt.seekTo(d*(+$('#ymSeek').value)/100,true)})};
 window.addEventListener('resize',function(){if(!$('#ymNow').hidden)ymPlaceBox()});
}
var ymWired=false;
window.MUS={render:ymRender,onTab:function(open){document.body.classList.toggle('ym-open',open);if(open){if(!ymWired){ymWired=true;ymWire();}if(!document.body.dataset.yp)ymPane('home');ymRender();}else{document.body.classList.remove('ym-focus');}ymDraw();}};
/* the battery of the PC's controllers and headsets, fixed at the top */
const PICO={xb:'<svg viewBox="0 0 32 22"><path d="M8 2h16c3 0 5 2 6 5l1.6 9c.5 3-2 5-4.2 3.6L24 16H8l-3.4 3.6C2.4 21 0 19 .4 16L2 7c1-3 3-5 6-5z" fill="#ddd"/><circle cx="9" cy="8" r="2.6" fill="#0008"/><circle cx="19.5" cy="12.5" r="2.6" fill="#0008"/></svg>',ps:'<svg viewBox="0 0 32 22"><path d="M7 2h18c3 0 4.6 1.6 5.4 4.6L32 16c.4 3.4-2.6 5.4-5 3.6L23 15H9l-4 4.6C2.6 21.4-.4 19.4 0 16L1.6 6.6C2.4 3.6 4 2 7 2z" fill="#ddd"/><rect x="12" y="3.5" width="8" height="4.5" rx="1.2" fill="#0006"/><circle cx="12" cy="12" r="2.4" fill="#0008"/><circle cx="20" cy="12" r="2.4" fill="#0008"/></svg>',ns:'<svg viewBox="0 0 32 22"><rect x="1" y="2" width="13" height="18" rx="6" fill="#00b8e6"/><rect x="18" y="2" width="13" height="18" rx="6" fill="#ff5a4e"/></svg>'};
function drawBats(){const el=$('#bats');if(!el)return;const b=(S&&S.bat)||[];el.innerHTML=b.map((d)=>'<span class="bt'+(d.pct!=null&&d.pct<=20&&!d.charging?' low':'')+'" title="'+esc(d.name)+'">'+(PICO[d.ic]||esc(d.ic||'🔋'))+(d.wired?' 🔌':d.pct==null?'':' '+(d.approx?'~':'')+d.pct+'%')+(d.charging?'⚡':'')+'</span>').join('')}
function onTab(tb){curTab=tb;MUS.onTab(tb==='music');const lock=tb==='deck'||tb==='mixer';document.body.classList.toggle('locked',lock);
 if(tb==='deck'){deckLoad();wsBuild()}else if(tb==='mixer'){wsBuild()}else deckFull(false);
 keepAwake(lock);mxPoll()}
/* the panes fill exactly what's left of the screen: nothing to scroll */
function wsFit(){const el=curTab==='mixer'?$('#wsm'):$('#ws');if(!el||el.offsetParent===null)return;const top=el.getBoundingClientRect().top;el.style.height=Math.max(200,innerHeight-top-(innerWidth<820&&!document.body.classList.contains('dkfull')?$('.tabs').offsetHeight:0)-Math.max(10,parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sab'))||10))+'px';fitAll()}
addEventListener('resize',()=>{if(curTab==='deck'||curTab==='mixer')wsFit()});
const F=(x)=>'minmax(0,'+x.toFixed(3)+'fr)';
function wsBuild(){
 if(curTab==='mixer'){const m=$('#wsm');if(!m.querySelector('.pane')){m.innerHTML='<div class="pane"><div class="pbody"><div class="mxbox"></div></div></div>';m.style.gridTemplate='minmax(0,1fr) / minmax(0,1fr)'}requestAnimationFrame(()=>{wsFit();mxDraw()});return}
 const ws=$('#ws'),n=paneCount();ws.classList.toggle('edit',EDIT);
 document.querySelectorAll('#wsl button').forEach((b)=>b.classList.toggle('on',b.dataset.n===WS.n));$('#wsed').classList.toggle('on',EDIT);$('#wsed').textContent=EDIT?'✓ '+t('dkdone'):''+t('dkedit');
 const c=Math.max(.15,Math.min(.85,WS.c)),r=Math.max(.15,Math.min(.85,WS.r)),G='16px';
 let tpl,place;
 if(n===1){tpl='minmax(0,1fr) / minmax(0,1fr)';place=[[1,1]]}
 else if(WS.n==='2v'){tpl=F(r)+' '+G+' '+F(1-r)+' / 1fr';place=[[1,1],[3,1]]}
 else if(n===2){tpl='minmax(0,1fr) / '+F(c)+' '+G+' '+F(1-c);place=[[1,1],[1,3]]}
 else if(n===3){tpl=F(r)+' '+G+' '+F(1-r)+' / '+F(c)+' '+G+' '+F(1-c);place=[['1 / 4',1],[1,3],[3,3]]}
 else{tpl=F(r)+' '+G+' '+F(1-r)+' / '+F(c)+' '+G+' '+F(1-c);place=[[1,1],[1,3],[3,1],[3,3]]}
 ws.style.gridTemplate=tpl;
 const opts=(sel)=>(DECK&&DECK.pages||[]).map((p,i)=>'<option value="d'+i+'"'+(sel==='d'+i?' selected':'')+'>🎛️ '+esc(p.name)+'</option>').join('')+'<option value="m"'+(sel==='m'?' selected':'')+'>🎚️ '+t('mixer').replace(/^\\S+\\s/,'')+'</option>';
 let h='';for(let i=0;i<n;i++){const pn=WS.panes[i]||{k:'deck',pg:0};const v=pn.k==='mix'?'m':'d'+(pn.pg||0);
  h+='<div class="pane" data-p="'+i+'" style="grid-row:'+place[i][0]+';grid-column:'+place[i][1]+'"><div class="phd"><select data-ps="'+i+'">'+opts(v)+'</select>'+(EDIT&&pn.k!=='mix'?'<button class="btn gh" data-pgadd>＋ '+t('dkpage')+'</button><button class="btn gh" data-pgren="'+i+'">✎</button>':'')+'</div><div class="pbody">'+(pn.k==='mix'?'<div class="mxbox"></div>':'<div class="deck" data-pane="'+i+'"></div>')+'</div></div>'}
 if(n>=2&&WS.n!=='2v')h+='<div class="dvd" data-dv="c" style="grid-column:2;grid-row:1 / -1"></div>';
 if(WS.n==='2v')h+='<div class="dvd h" data-dv="r" style="grid-row:2;grid-column:1 / -1"></div>';
 if(n===3)h+='<div class="dvd h" data-dv="r" style="grid-row:2;grid-column:3"></div>';
 if(n===4)h+='<div class="dvd h" data-dv="r" style="grid-row:2;grid-column:1 / -1"></div>';
 ws.innerHTML=h;
 requestAnimationFrame(()=>{wsFit();drawDecks();mxDraw()})}
$('#wsl').onclick=(e)=>{const b=e.target.closest('[data-n]');if(!b)return;WS.n=b.dataset.n;wsSave();wsBuild();mxPoll()};
$('#wsed').onclick=()=>{EDIT=!EDIT;wsBuild()};
$('#ws').addEventListener('change',(e)=>{const s=e.target.closest('[data-ps]');if(!s)return;const i=Number(s.dataset.ps);WS.panes[i]=s.value==='m'?{k:'mix'}:{k:'deck',pg:Number(s.value.slice(1))};wsSave();wsBuild();mxPoll()});
/* drag a divider: one side bigger, the other smaller */
$('#ws').addEventListener('pointerdown',(e)=>{const d=e.target.closest('.dvd');if(!d)return;e.preventDefault();d.setPointerCapture(e.pointerId);d.classList.add('drag');const r=$('#ws').getBoundingClientRect(),dir=d.dataset.dv;
 const mv=(ev)=>{if(dir==='c'){let f=(ev.clientX-r.left)/r.width;if(getComputedStyle($('#ws')).direction==='rtl')f=1-f;WS.c=Math.max(.12,Math.min(.88,f))}else WS.r=Math.max(.15,Math.min(.85,(ev.clientY-r.top)/r.height));const c=WS.c,rr=WS.r,G='16px',n=paneCount();
  $('#ws').style.gridTemplate=n===1?'minmax(0,1fr) / minmax(0,1fr)':WS.n==='2v'?F(rr)+' '+G+' '+F(1-rr)+' / 1fr':n===2?'minmax(0,1fr) / '+F(c)+' '+G+' '+F(1-c):F(rr)+' '+G+' '+F(1-rr)+' / '+F(c)+' '+G+' '+F(1-c);fitAll()};
 const up=()=>{d.classList.remove('drag');d.removeEventListener('pointermove',mv);d.removeEventListener('pointerup',up);d.removeEventListener('pointercancel',up);wsSave()};
 d.addEventListener('pointermove',mv);d.addEventListener('pointerup',up);d.addEventListener('pointercancel',up)});
async function deckLoad(force){if(DECK&&!force&&DECK.v===S.deckV){return}const r=await cmd({type:'deck'});if(r&&r.deck){DECK=r.deck;try{localStorage.setItem('sbDeck',JSON.stringify(DECK))}catch{}if(curTab==='deck')wsBuild()}}
const btnHtml=(b)=>'<button class="dk'+(dkState[b.id]===false?' dkoff':'')+'" data-dk="'+esc(b.id)+'" style="--c:'+esc(b.color||'#3a4152')+'"><span class="ic">'+(b.img?'<img src="'+esc(b.img)+'" alt="">':esc(b.icon||'•'))+'</span><span class="lb">'+esc(b.label||'')+'</span><span class="fx"></span></button>';
function drawDecks(){document.querySelectorAll('#ws .deck[data-pane]').forEach((box)=>{const i=Number(box.dataset.pane),pn=WS.panes[i]||{};const pg=DECK&&DECK.pages[pn.pg||0];
 if(!pg){box.innerHTML='<p class="hint">'+t(DECK?'dkempty':'mxload')+'</p>';return}
 box.innerHTML=pg.btns.map(btnHtml).join('')+(EDIT?'<button class="dk add" data-add="'+i+'"><span class="ic">＋</span><span class="lb">'+t('dkadd')+'</span></button>':'');fitDeck(box)})}
/* buttons as big as the pane allows: tries every column count and keeps the one with the biggest buttons */
function fitDeck(box){const n=box.children.length;if(!n)return;const W=box.clientWidth,H=box.clientHeight;if(!W||!H)return;const gap=Math.max(6,Math.min(14,W/60));let best=0,bc=1;
 for(let c=1;c<=Math.min(10,n);c++){const r=Math.ceil(n/c);const sz=Math.min((W-gap*(c-1))/c,(H-gap*(r-1))/r);if(sz>best){best=sz;bc=c}}
 box.style.setProperty('--gap',gap+'px');box.style.gridTemplateColumns='repeat('+bc+','+Math.floor(best)+'px)';box.style.gridAutoRows=Math.floor(best)+'px';
 box.style.setProperty('--fs',Math.max(18,best*.36)+'px');box.style.setProperty('--ls',Math.max(9,Math.min(15,best*.11))+'px')}
function fitAll(){document.querySelectorAll('#ws .deck[data-pane]').forEach(fitDeck)}
$('#ws').addEventListener('pointerdown',(e)=>{const b=e.target.closest('.dk');if(b)b.classList.add('down')});
['pointerup','pointercancel','pointerleave'].forEach((ev)=>$('#ws').addEventListener(ev,(e)=>{const b=e.target.closest&&e.target.closest('.dk');if(b)b.classList.remove('down')}));
$('#ws').addEventListener('click',async(e)=>{
 if(e.target.closest('[data-pgadd]')){if(!DECK)return;const name=prompt(t('dkpgname'),t('dkpage')+' '+(DECK.pages.length+1));if(!name)return;DECK.pages.push({id:'p'+Math.random().toString(36).slice(2,8),name:name.slice(0,24),btns:[]});await deckSave();return}
 const ren=e.target.closest('[data-pgren]');if(ren){const pn=WS.panes[Number(ren.dataset.pgren)];const pg=DECK&&DECK.pages[pn.pg||0];if(!pg)return;const name=prompt(t('dkpgname')+' ('+t('dkpgdel')+')',pg.name);if(name===null)return;if(!name.trim()){if(DECK.pages.length>1&&confirm(t('dkpgdelq')+' «'+pg.name+'»?')){DECK.pages.splice(pn.pg||0,1);WS.panes.forEach((p)=>{if(p.k==='deck'&&(p.pg||0)>=DECK.pages.length)p.pg=0});wsSave();await deckSave()}return}pg.name=name.trim().slice(0,24);await deckSave();return}
 const add=e.target.closest('[data-add]');if(add){const pn=WS.panes[Number(add.dataset.add)];editBtn(pn.pg||0,null);return}
 const el=e.target.closest('.dk');if(!el||!DECK)return;const box=el.closest('[data-pane]');const pn=WS.panes[Number(box.dataset.pane)];const pg=DECK.pages[pn.pg||0];const b=pg&&pg.btns.find((x)=>x.id===el.dataset.dk);if(!b)return;
 if(EDIT){editBtn(pn.pg||0,b);return}
 if(b.act&&b.act.t==='page'){const i=DECK.pages.findIndex((p)=>p.id===b.act.to||p.name===b.act.to);if(i>=0){pn.pg=i;wsSave();wsBuild()}return}
 try{navigator.vibrate&&navigator.vibrate(12)}catch{}
 const r=await scmd({type:'deckPress',id:b.id});if(r&&r.needPin)return;
 el.classList.remove('dkok','dkbad');void el.offsetWidth;el.classList.add(r&&r.ok?'dkok':'dkbad');el.querySelector('.fx').textContent=r&&r.ok?'✓':'✕';setTimeout(()=>el.classList.remove('dkok','dkbad'),650);
 if(r&&typeof r.on==='boolean'){dkState[b.id]=r.on;document.querySelectorAll('.dk[data-dk="'+b.id+'"]').forEach((x)=>x.classList.toggle('dkoff',!r.on))}
 if(r&&r.msg&&(!r.ok||typeof r.on==='boolean'))toast(r.msg)});
function deckFull(on){document.body.classList.toggle('dkfull',!!on);$('#dkexit').hidden=!on;if(on){try{document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen().catch(()=>{})}catch{}}else if(document.fullscreenElement){try{document.exitFullscreen()}catch{}}setTimeout(wsFit,250)}
$('#dkfs').onclick=()=>deckFull(true);$('#dkexit').onclick=()=>deckFull(false);
async function deckSave(){const slim=JSON.parse(JSON.stringify(DECK));for(const p of slim.pages)for(const b of p.btns)if(b.img&&b.img.indexOf('data:')===0)b.img='@';/* pictures stay on the PC: only the changes travel */const r=await scmd({type:'deckSave',deck:slim});if(r&&r.ok&&r.deck){DECK=r.deck;try{localStorage.setItem('sbDeck',JSON.stringify(DECK))}catch{}wsBuild();return true}if(!(r&&r.needPin))toast((r&&r.msg)||t('fail'));return false}
/* edit a button right here on the iPad / phone */
const ACTS=[['media','🎵'],['key','⌨️'],['kairos','🎬'],['launch','🎮'],['text','✍️'],['url','🌐'],['pc','💻'],['mic','🎙️'],['appmute','🔇'],['page','📄']];
const EMO=['⏯','⏭','⏮','🔊','🔉','🔇','🎙️','🎧','📸','⏺','🎞️','🎮','💬','🎵','🖥️','🔒','🧹','🌐','⭐','🔥','❤️','😂','👋','🚀','⚡','🏆'];
const COLS=['#3a4152','#e8c26a','#d9443a','#3e7bfa','#2b3a55','#5865f2','#5a3fa0','#107c10','#1db954','#0f9d9a','#e66b2e','#c2185b','#111318'];
function editBtn(pgi,orig){const pg=DECK.pages[pgi];const b=orig?JSON.parse(JSON.stringify(orig)):{id:Math.random().toString(36).slice(2,9),icon:'⭐',label:'',color:'#3a4152',img:'',act:{t:'media',k:'playpause'}};
 document.querySelector('.asheet')?.remove();const d=document.createElement('div');d.className='asheet';document.body.appendChild(d);
 const sel=(list,v,f)=>'<select data-f="'+f+'">'+list.map(([k,l])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';
 const draw=()=>{const a=b.act||{};let f='';
  if(a.t==='media')f=sel([['playpause','⏯ '+t('a_pp')],['next','⏭ '+t('a_next')],['prev','⏮ '+t('a_prev')],['volup','🔊 '+t('a_vu')],['voldown','🔉 '+t('a_vd')],['mute','🔇 '+t('a_mute')]],a.k,'k');
  else if(a.t==='key'){const parts=String(a.k||'').split('+');const mods=['ctrl','shift','alt','win'];const main=parts.filter((x)=>!mods.includes(x)).join('+');f='<div class="mods">'+mods.map((m)=>'<button type="button" data-mod="'+m+'"'+(parts.includes(m)?' class="on"':'')+'>'+m+'</button>').join('')+'</div><input data-key value="'+esc(main)+'" placeholder="m  /  f5  /  space" dir="ltr" autocapitalize="off" autocorrect="off"><p class="hint" style="margin:0">'+t('keyhint')+'</p>'}
  else if(a.t==='kairos')f=sel([['screenshot','📸 '+t('k_shot')],['save','🎞️ '+t('k_save')],['record','⏺ '+t('k_rec')],['pauseRecord','⏸ '+t('k_pause')],['toggleBuffer','🌀 '+t('k_buf')]],a.k,'k');
  else if(a.t==='launch')f=sel([['','—']].concat((S.games||[]).map((g)=>[g.id,g.name])),a.id||'','id');
  else if(a.t==='text')f='<textarea data-f="s" rows="3">'+esc(a.s||'')+'</textarea>';
  else if(a.t==='url')f='<input data-f="u" value="'+esc(a.u||'')+'" placeholder="https://…" dir="ltr" autocapitalize="off">';
  else if(a.t==='pc')f=sel([['lock','🔒 '+t('p_lock')],['sleep','😴 '+t('p_sleep')],['monoff','🌑 '+t('p_mon')],['closeall','🧹 '+t('p_close')],['kill','✖ '+t('p_kill')]],a.a,'a');
  else if(a.t==='appmute')f='<input data-f="name" value="'+esc(a.name||'')+'" placeholder="discord">';
  else if(a.t==='page')f=sel(DECK.pages.map((p)=>[p.id,p.name]),a.to,'to');
  d.innerHTML='<div class="ash esh"><div class="ashh"><b>'+t(orig?'dkeditb':'dkadd')+'</b><button class="btn gh" data-x>✕</button></div>'+
   '<div style="display:flex;justify-content:center"><div class="dk" style="--c:'+esc(b.color)+';width:96px;--fs:36px;--ls:12px"><span class="ic">'+(b.img?'<img src="'+esc(b.img)+'" alt="">':esc(b.icon||'•'))+'</span><span class="lb">'+esc(b.label)+'</span></div></div>'+
   '<label>'+t('e_name')+'<input data-b="label" value="'+esc(b.label)+'" maxlength="40"></label>'+
   '<label>'+t('e_icon')+'<input data-b="icon" value="'+esc(b.icon)+'" maxlength="16" style="font-size:22px;text-align:center"></label><div class="emos">'+EMO.map((x)=>'<button type="button" data-emo="'+x+'">'+x+'</button>').join('')+'</div>'+
   '<label>'+t('e_color')+'</label><div class="cols">'+COLS.map((c)=>'<button type="button" data-col="'+c+'" style="background:'+c+'"'+(c===b.color?' class="on"':'')+'></button>').join('')+'</div>'+
   '<label>'+t('e_does')+sel(ACTS.map(([k,i])=>[k,i+' '+t('t_'+k)]),a.t,'t').replace('data-f="t"','data-t')+'</label>'+f+
   (orig?'<div class="rowb"><button class="btn gh" data-mv="-1">◀</button><button class="btn gh" data-mv="1">▶</button><button class="btn gh" data-del style="color:#ff8a8a">🗑</button></div>':'')+
   '<button class="btn" data-save>✓ '+t('e_save')+'</button></div>';
  requestAnimationFrame(()=>d.classList.add('on'))};
 const close=()=>{d.classList.remove('on');setTimeout(()=>d.remove(),200)};
 const keyCombo=()=>{const mods=[...d.querySelectorAll('[data-mod].on')].map((x)=>x.dataset.mod);const k=(d.querySelector('[data-key]')?.value||'').trim().toLowerCase().replace(/\\s+/g,'');return mods.concat(k?[k]:[]).join('+')};
 d.oninput=(e)=>{const x=e.target;if(x.dataset.b){b[x.dataset.b]=x.value;if(x.dataset.b==='icon')b.img='';const pv=d.querySelector('.ash .dk');pv.querySelector('.lb').textContent=b.label;if(x.dataset.b==='icon')pv.querySelector('.ic').textContent=b.icon}
  else if(x.dataset.f){b.act[x.dataset.f]=x.value;if(x.dataset.f==='id'){const g=(S.games||[]).find((y)=>y.id===x.value);b.act.name=g?g.name:'';if(g&&!b.label){b.label=g.name;d.querySelector('[data-b=label]').value=g.name}}}
  else if(x.hasAttribute('data-key'))b.act.k=keyCombo()};
 d.onchange=(e)=>{const x=e.target;if(x.hasAttribute('data-t')){const v=x.value;b.act={t:v};if(v==='media')b.act.k='playpause';if(v==='pc')b.act.a='lock';if(v==='kairos')b.act.k='screenshot';if(v==='page')b.act.to=DECK.pages[0].id;draw()}else d.oninput(e)};
 d.onclick=async(e)=>{const x=e.target;if(x===d||x.closest('[data-x]'))return close();
  if(x.dataset.emo){b.icon=x.dataset.emo;b.img='';draw();return}
  if(x.dataset.col){b.color=x.dataset.col;draw();return}
  if(x.dataset.mod){x.classList.toggle('on');b.act.k=keyCombo();return}
  if(x.dataset.mv){const i=pg.btns.findIndex((y)=>y.id===b.id),j=i+Number(x.dataset.mv);if(i<0||j<0||j>=pg.btns.length)return;const [m]=pg.btns.splice(i,1);pg.btns.splice(j,0,m);close();await deckSave();return}
  if(x.hasAttribute('data-del')){if(!confirm(t('dkdelq')))return;pg.btns=pg.btns.filter((y)=>y.id!==b.id);close();await deckSave();return}
  if(x.hasAttribute('data-save')){if(b.act.t==='key'&&!/^[a-z0-9]+(\\+[a-z0-9]+)*$/.test(b.act.k||'')){toast(t('keybad'));return}if(b.act.t==='launch'&&!b.act.id){toast(t('pickgame'));return}
   const i=pg.btns.findIndex((y)=>y.id===b.id);if(i>=0)pg.btns[i]=b;else pg.btns.push(b);x.disabled=true;if(await deckSave())close();else x.disabled=false}};
 draw()}
/* mixer: asks the PC about once a second while a mixer is on screen; your finger moves the slider right away, the PC follows */
const mxVisible=()=>(curTab==='mixer')||(curTab==='deck'&&!!document.querySelector('#ws .mxbox'));
async function mxPoll(){clearTimeout(mxT);if(!mxVisible()||document.hidden)return;
 if(!mxBusy){mxBusy=true;const r=await cmd({type:'mixer',all:true,have:Object.keys(mxIco)}).catch(()=>null);mxBusy=false;
  if(r&&r.ok){let newIco=false;for(const a of r.apps||[]){if(a.ico){mxIco[a.key]=a.ico;newIco=true}}if(newIco){try{localStorage.setItem('sbMxIco',JSON.stringify(mxIco))}catch{}}MX=r;mxDraw()}
  else if(!MX)document.querySelectorAll('.mxbox').forEach((b)=>{b.innerHTML='<p class="hint">'+esc((r&&r.msg)||t('mxfail'))+'</p>'})}
 mxT=setTimeout(mxPoll,900)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mxPoll()});
/* hide what you don't need: just this time (back when the page opens again) or for good (saved on the PC) */
const mxTemp=new Set();
const mxHidden=()=>(MX&&MX.apps||[]).filter((a)=>a.hidden||mxTemp.has(a.key));
function mxHideAsk(key){const a=(MX.apps||[]).find((x)=>x.key===key);if(!a)return;document.querySelector('.asheet')?.remove();const d=document.createElement('div');d.className='asheet';
 d.innerHTML='<div class="ash"><div class="ashh"><b>'+esc(t('mxhideq'))+' «'+esc(a.name)+'»</b><button class="btn gh" data-x>✕</button></div><button class="btn gh" data-h="t">🙈 '+t('mxhidet')+'</button><button class="btn" data-h="p">🗑 '+t('mxhidep')+'</button></div>';
 document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('on'));const close=()=>{d.classList.remove('on');setTimeout(()=>d.remove(),200)};
 d.onclick=async(e)=>{if(e.target===d||e.target.closest('[data-x]'))return close();const h=e.target.closest('[data-h]');if(!h)return;
  if(h.dataset.h==='t')mxTemp.add(key);else{a.hidden=true;cmd({type:'mixer',a:'hide',key,on:true}).catch(()=>{})}close();mxDraw()}}
function mxShowHidden(){document.querySelector('.asheet')?.remove();const d=document.createElement('div');d.className='asheet';const list=mxHidden();
 d.innerHTML='<div class="ash"><div class="ashh"><b>👁 '+t('mxhidden')+'</b><button class="btn gh" data-x>✕</button></div>'+(list.length?list.map((a)=>'<div class="t" style="align-items:center"><span>'+(mxIco[a.key]?'<img src="'+mxIco[a.key]+'" style="width:22px;height:22px;vertical-align:middle"> ':'🎵 ')+esc(a.name)+' <small>'+(a.hidden?t('mxforever'):t('mxnow'))+'</small></span><button class="btn gh" data-u="'+esc(a.key)+'">↩ '+t('mxback')+'</button></div>').join(''):'<p class="hint">'+t('mxnone')+'</p>')+'</div>';
 document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add('on'));const close=()=>{d.classList.remove('on');setTimeout(()=>d.remove(),200)};
 d.onclick=(e)=>{if(e.target===d||e.target.closest('[data-x]'))return close();const u=e.target.closest('[data-u]');if(!u)return;const k=u.dataset.u;mxTemp.delete(k);const a=(MX.apps||[]).find((x)=>x.key===k);if(a&&a.hidden){a.hidden=false;cmd({type:'mixer',a:'hide',key:k,on:false}).catch(()=>{})}u.closest('.t').remove();mxDraw();if(!mxHidden().length)close()}}
document.addEventListener('click',(e)=>{const x=e.target.closest('.ch .chx');if(x){e.stopPropagation();mxHideAsk(x.closest('.ch').dataset.key);return}if(e.target.closest('.mxmore'))mxShowHidden()});
/* which mixer pane each channel lives in, and their order (you move them by dragging) */
WS.mixAssign||={};WS.mixOrder||=[];
const mixPanes=()=>[...document.querySelectorAll('#ws .pane[data-p] .mxbox')].map((b)=>Number(b.closest('.pane').dataset.p));
function mxFor(box,chans){const pe=box.closest('.pane[data-p]');const ord=(k)=>{const i=WS.mixOrder.indexOf(k);return i<0?1e6:i};let list=chans;
 if(pe){const me=Number(pe.dataset.p),panes=mixPanes(),first=Math.min(...panes);list=chans.filter((c)=>{const a=WS.mixAssign[c.key];return panes.includes(a)?a===me:me===first})}
 return list.map((c,i)=>[c,i]).sort((x,y)=>(ord(x[0].key)-ord(y[0].key))||(x[1]-y[1])).map((x)=>x[0])}
function mxDraw(){if(!MX)return;const all=[{key:'@master',name:t('mxmaster'),dev:MX.master.dev,vol:MX.master.vol,mute:MX.master.mute,peak:MX.master.peak,master:true}].concat(MX.mic?[{key:'@mic',name:t('mxmic'),dev:MX.mic.name,vol:MX.mic.vol,mute:MX.mic.mute,peak:MX.mic.peak,mic:true}]:[]).concat((MX.apps||[]).filter((a)=>!a.hidden&&!mxTemp.has(a.key)));const nh=mxHidden().length;
 document.querySelectorAll('.mxbox').forEach((box)=>{if(box.querySelector('p.hint'))box.innerHTML='';box._ch||=new Map();const seen=new Set();const chans=mxFor(box,all);
 for(const c of chans){seen.add(c.key);let el=box._ch.get(c.key);
  if(!el||!el.isConnected){el=document.createElement('div');el.className='ch'+(c.master?' master':'')+(c.mic?' micch':'');el.dataset.key=c.key;
   el.innerHTML=(c.master||c.mic?'':'<button class="chx" aria-label="✕">✕</button>')+'<div class="ci">'+(c.mic?'🎙️':c.master?'🔊':mxIco[c.key]?'<img src="'+mxIco[c.key]+'" alt="">':c.key==='system'?'🔔':'🎵')+'</div><div class="cn"></div><div class="fd"><div class="pk"><i></i></div><div class="tr"><i></i></div><div class="th"></div></div><div class="cv"></div><button class="btn gh cm">🔇</button>';
   box.appendChild(el);box._ch.set(c.key,el);mxBind(el)}
  {const cn=el.querySelector('.cn'),h=esc(c.name)+(c.dev?'<small>'+esc(c.dev)+'</small>':'');if(cn._h!==h){cn.innerHTML=h;cn._h=h;cn.title=c.dev||c.name}}
  if(!c.master&&!c.mic&&mxIco[c.key]&&!el.querySelector('.ci img'))el.querySelector('.ci').innerHTML='<img src="'+mxIco[c.key]+'" alt="">';
  if(!(mxHold[c.key]>Date.now()))mxSet(el,c.vol,c.mute);
  const pk=Math.min(1,Math.sqrt(c.peak||0)*(c.mute?0:1));el.querySelector('.pk i').style.height=(pk*100)+'%'}
 for(const [k,el] of box._ch)if(!seen.has(k)){el.remove();box._ch.delete(k)}
 const want=chans.map((c)=>c.key),now=[...box.querySelectorAll(':scope>.ch')].map((x)=>x.dataset.key);if(want.join('|')!==now.join('|'))for(const k of want)box.appendChild(box._ch.get(k));
 let more=box.querySelector('.mxmore');if(nh){if(!more){more=document.createElement('button');more.className='mxmore';box.appendChild(more)}else box.appendChild(more);more.innerHTML='👁<small>'+t('mxhidden')+' ('+nh+')</small>'}else if(more)more.remove()})}
function mxSet(el,v,mute){v=Math.max(0,Math.min(1,v));el._v=v;el.querySelector('.tr i').style.height=(v*100)+'%';el.querySelector('.th').style.bottom=(v*100)+'%';el.querySelector('.cv').innerHTML='<bdi>'+Math.round(v*100)+'%</bdi>';if(mute!==undefined){el._m=mute;el.classList.toggle('mut',!!mute);el.querySelector('.cm').classList.toggle('on',!!mute);el.querySelector('.cm').textContent=mute?'🔇':'🔈'}}
/* ✋ drag & drop: hold a deck button (or drag it straight away in edit mode) and drop it on any page on screen;
   drag a mixer channel by its icon/name to another mixer, or to another spot */
let DRAG=null;
function dragStart(src,e,kind,data){const r=src.getBoundingClientRect();const g=src.cloneNode(true);g.classList.add('dragghost');g.style.cssText+=';position:fixed;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;margin:0;z-index:90;pointer-events:none';document.body.appendChild(g);src.classList.add('dragsrc');
 DRAG={src,g,kind,data,dx:e.clientX-r.left,dy:e.clientY-r.top,over:null};try{navigator.vibrate&&navigator.vibrate(15)}catch{}}
function dragMove(e){if(!DRAG)return;DRAG.g.style.left=(e.clientX-DRAG.dx)+'px';DRAG.g.style.top=(e.clientY-DRAG.dy)+'px';
 const el=document.elementFromPoint(e.clientX,e.clientY);const tgt=el&&(DRAG.kind==='dk'?(el.closest('.dk[data-dk]')||el.closest('.deck[data-pane]')):(el.closest('.ch')||el.closest('.mxbox')));
 if(DRAG.over!==tgt){DRAG.over&&DRAG.over.classList.remove('dropon');DRAG.over=tgt&&tgt!==DRAG.src?tgt:null;DRAG.over&&DRAG.over.classList.add('dropon')}}
async function dragEnd(e){if(!DRAG)return;const d=DRAG;DRAG=null;d.g.remove();d.src.classList.remove('dragsrc');d.over&&d.over.classList.remove('dropon');const tgt=d.over;if(!tgt)return;
 if(d.kind==='dk'){const box=tgt.closest('.deck[data-pane]');if(!box||!DECK)return;const dp=DECK.pages[(WS.panes[Number(box.dataset.pane)]||{}).pg||0];if(!dp)return;
  let sp=null,si=-1;for(const p of DECK.pages){const i=p.btns.findIndex((b)=>b.id===d.data);if(i>=0){sp=p;si=i;break}}if(!sp)return;
  const [b]=sp.btns.splice(si,1);let ti=tgt.dataset.dk?dp.btns.findIndex((x)=>x.id===tgt.dataset.dk):dp.btns.length;if(ti<0)ti=dp.btns.length;if(sp===dp&&si<ti&&tgt.dataset.dk)ti++;
  dp.btns.splice(Math.min(ti,dp.btns.length),0,b);drawDecks();await deckSave();if(sp!==dp)toast('✓ '+(b.label||b.icon)+' → '+dp.name)}
 else{const box=tgt.closest('.mxbox');if(!box)return;const pe=box.closest('.pane[data-p]');const key=d.data;if(pe)WS.mixAssign[key]=Number(pe.dataset.p);
  const all=[...new Set([...WS.mixOrder,...[...document.querySelectorAll('.mxbox .ch')].map((x)=>x.dataset.key)])].filter((k)=>k!==key);
  const ti=tgt.classList.contains('ch')?all.indexOf(tgt.dataset.key):-1;if(ti<0)all.push(key);else all.splice(ti,0,key);WS.mixOrder=all;wsSave();mxDraw()}}
addEventListener('pointermove',dragMove,{passive:true});addEventListener('pointerup',dragEnd);addEventListener('pointercancel',()=>{if(DRAG){DRAG.g.remove();DRAG.src.classList.remove('dragsrc');DRAG.over&&DRAG.over.classList.remove('dropon');DRAG=null}});
/* deck: hold ~half a second (or just move, in edit mode) */
let holdT=0,holdAt=null,dragged=false;
$('#ws').addEventListener('pointerdown',(e)=>{const b=e.target.closest('.dk[data-dk]');if(!b)return;dragged=false;holdAt={x:e.clientX,y:e.clientY,b,e};clearTimeout(holdT);holdT=setTimeout(()=>{if(holdAt&&!DRAG){dragged=true;b.classList.remove('down');dragStart(b,holdAt.e,'dk',b.dataset.dk)}},450)});
$('#ws').addEventListener('pointermove',(e)=>{if(!holdAt||DRAG)return;const m=Math.hypot(e.clientX-holdAt.x,e.clientY-holdAt.y);if(m>10){clearTimeout(holdT);if(EDIT){dragged=true;holdAt.b.classList.remove('down');dragStart(holdAt.b,holdAt.e,'dk',holdAt.b.dataset.dk);dragMove(e)}holdAt=null}});
addEventListener('pointerup',()=>{clearTimeout(holdT);holdAt=null});
$('#ws').addEventListener('click',(e)=>{if(dragged){dragged=false;e.stopImmediatePropagation();e.preventDefault()}},true);
/* mixer: drag a channel by its top (icon / name) */
/* moving a channel never gets in the way of the volume: hold it ~half a second (anywhere but the slider and buttons),
   or turn on edit and just drag it */
document.addEventListener('pointerdown',(e)=>{const ch=e.target.closest('.mxbox .ch');if(!ch||e.target.closest('.fd,.cm,.chx'))return;const st={x:e.clientX,y:e.clientY,e};let tm=0;
 const go=()=>{cleanup();ch.classList.add('lifted');setTimeout(()=>ch.classList.remove('lifted'),200);dragStart(ch,st.e,'ch',ch.dataset.key)};
 const mv=(ev)=>{const d=Math.hypot(ev.clientX-st.x,ev.clientY-st.y);if(d>10){if(EDIT&&curTab==='deck'){go();dragMove(ev)}else cleanup()}};
 const cleanup=()=>{clearTimeout(tm);removeEventListener('pointermove',mv);removeEventListener('pointerup',cleanup);removeEventListener('pointercancel',cleanup)};
 tm=setTimeout(go,450);addEventListener('pointermove',mv);addEventListener('pointerup',cleanup);addEventListener('pointercancel',cleanup)});
const mxEach=(key,fn)=>document.querySelectorAll('.mxbox').forEach((b)=>{const el=b._ch&&b._ch.get(key);if(el)fn(el)});
function mxBind(el){const fd=el.querySelector('.fd'),key=el.dataset.key;let drag=false,last=0,pend=null,tm=0;
 const send=(v)=>{pend=null;last=Date.now();cmd(key==='@master'?{type:'mixer',a:'mvol',v}:key==='@mic'?{type:'mixer',a:'micvol',v}:{type:'mixer',a:'vol',key,v}).catch(()=>{})};
 const at=(e)=>{const r=fd.getBoundingClientRect();return 1-(e.clientY-r.top)/r.height};
 const move=(e)=>{const v=Math.max(0,Math.min(1,at(e)));mxEach(key,(x)=>mxSet(x,v));mxHold[key]=Date.now()+2500;const wait=90-(Date.now()-last);clearTimeout(tm);if(wait<=0)send(v);else{pend=v;tm=setTimeout(()=>pend!=null&&send(pend),wait)}};
 fd.addEventListener('pointerdown',(e)=>{drag=true;fd.setPointerCapture(e.pointerId);move(e)});
 fd.addEventListener('pointermove',(e)=>{if(drag)move(e)});
 const up=()=>{if(!drag)return;drag=false;clearTimeout(tm);send(el._v);mxHold[key]=Date.now()+2000};
 fd.addEventListener('pointerup',up);fd.addEventListener('pointercancel',up);
 el.querySelector('.cm').onclick=()=>{const m=!el._m;mxEach(key,(x)=>mxSet(x,x._v,m));mxHold[key]=Date.now()+2000;cmd(key==='@master'?{type:'mixer',a:'mmute',on:m}:key==='@mic'?{type:'mixer',a:'mic',on:m}:{type:'mixer',a:'mute',key,on:m}).catch(()=>{});try{navigator.vibrate&&navigator.vibrate(10)}catch{}}}
let first=true,fails=0,lastKey='';async function poll(){try{const s=await call('state');if(!s||!Array.isArray(s.games))throw new Error('closed');fails=0;$('#off').hidden=true;
const key=JSON.stringify([s.lang,s.games.map((g)=>g.id+g.pic),(s.lib||[]).map((g)=>g.id+g.state+Math.round(g.pct||0)),(s.watch||[]).map((w)=>[w.id,Math.round((w.time||0)/60),w.fav,w.now,w.url,w.pic].join()),(s.shows||[]).map((x)=>x.dir+x.eps.length+x.eps.reduce((a,e)=>Math.max(a,e.at||0),0)),(s.shots||[]).map((x)=>x.id),(s.steam||[]).map((x)=>x.id+x.st+x.pct)]);
S=s;S.live=true;setAcc(s.acc);S.shots||=[];S.lib||=[];S.watch||=[];S.shows||=[];try{if(S.ytl)localStorage.setItem('sbYtl',JSON.stringify(S.ytl))}catch(e){}if(first||s.lang!==document.documentElement.lang){lang(s.lang||'ar');try{localStorage.setItem('sblang',s.lang||'ar')}catch(e){}}$('#who').textContent=s.name?t('hi')+' '+s.name:'';
if(RELAY&&!WVS&&!$('#ytx')&&s.page&&/^[0-9a-f]{40}$/.test(s.page)&&location.pathname.indexOf(s.page)<0&&!sessionStorage.getItem('sbup'+s.page)){try{sessionStorage.setItem('sbup'+s.page,'1')}catch{}location.replace('https://raw.githack.com/xkai7k/silver-bullet/'+s.page+'/docs/remote.html#k='+K);return;}
drawPc();drawFiles();drawExtra();drawBats();if(curTab==='deck'&&s.deckV&&(!DECK||s.deckV!==DECK.v))deckLoad(true);if(key!==lastKey){lastKey=key;try{localStorage.setItem('sbLast',JSON.stringify({games:s.games,watch:s.watch,shows:s.shows,name:s.name,lang:s.lang,at:Date.now()}))}catch(e){}drawGames();drawShots();if(!document.querySelector('#vp video'))drawWatch();}
if(first){first=false;try{const tb=localStorage.getItem('sbtab');if(tb)document.querySelector('.tabs [data-t="'+tb+'"]')?.click()}catch{}}
if(!document.querySelector('#tl [data-arm="1"]'))$('#tl').innerHTML=(s.steam||[]).map((x)=>dlRow({k:'s',id:x.id,icon:'🎮',name:x.name,done:x.done,total:x.total,pct:x.pct,phase:x.phase,upd:x.upd,st:x.st==='done'?'done':x.st==='queued'?'queued':x.st==='paused'?'paused':'on'})).join('')+(s.torrents||[]).map((x)=>dlRow({k:'t',id:x.id,icon:'🧲',name:x.title,done:x.done,total:x.total,speed:x.speed,pct:Math.round(x.pct||0),st:x.state==='done'?'done':x.state==='dead'?'dead':x.paused?'paused':x.state==='downloading'?'on':'queued'})).join('')||'<p class="hint">'+t('nodl')+'</p>';checkFixed(s);}
catch{if(++fails>=2){let snapAt=0;if(!S||(!S.live&&!S.offline)){let snap=null;try{snap=JSON.parse(localStorage.getItem('sbLast')||'null')}catch(e){}S={games:(snap&&snap.games)||[],lib:[],watch:(snap&&snap.watch)||[],shows:(snap&&snap.shows)||[],shots:[],torrents:[],name:(snap&&snap.name)||''};snapAt=(snap&&snap.at)||0;S.offline=true;try{S.ytl=JSON.parse(localStorage.getItem('sbYtl')||'[]')}catch(e){S.ytl=[]}if(first){first=false;lang((()=>{try{return localStorage.getItem('sblang')}catch(e){}})()||'ar')}MUS&&MUS.render()}const sp=!document.querySelector('#music').hidden;$('#off').innerHTML=esc(t(sp?'offsp':'offline'))+(RELAY?'':' <a class="btn" style="margin-top:8px" href="/start?k='+K+'">▶ '+esc(t('startpc'))+'</a>');$('#off').hidden=sp&&(S.ytl||[]).length>0;if(S.offline&&!S.drawnOff){S.drawnOff=true;try{drawGames();drawWatch()}catch(e){}}if(S.offline){const at=(()=>{try{return (JSON.parse(localStorage.getItem('sbLast')||'{}').at)||0}catch(e){return 0}})();if(at)$('#off').innerHTML+='<br><small>'+esc(t('offlast'))+' '+esc(new Date(at).toLocaleString(document.documentElement.lang==='en'?'en-GB':'ar-SA',{weekday:'short',hour:'numeric',minute:'2-digit'}))+'</small>';}}}}
// put it on the phone's home screen, like an app (asked once; ✕ hides it for good)
(()=>{const box=$('#inst');let ev=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 let off=false;try{off=!!localStorage.getItem('sbInst')}catch{}if(standalone||off)return;
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
 const draw=()=>{box.innerHTML='<div class="row" style="justify-content:space-between;align-items:center"><b>📲 '+esc(t('instc'))+'</b><button class="btn gh" id="instX">✕</button></div><p class="hint" style="margin:6px 0 0">'+esc(ev?t('insta'):ios?t('instios'):t('instand'))+'</p>'+(ev?'<button class="btn" id="instGo" style="margin-top:8px">'+esc(t('instgo'))+'</button>':'');box.hidden=false;
  $('#instX').onclick=()=>{box.hidden=true;try{localStorage.setItem('sbInst','1')}catch{}};
  const g=$('#instGo');if(g)g.onclick=async()=>{ev.prompt();try{await ev.userChoice}catch{}box.hidden=true;try{localStorage.setItem('sbInst','1')}catch{}}};
 window.addEventListener('beforeinstallprompt',(e)=>{e.preventDefault();ev=e;draw()});setTimeout(draw,1500);})();
lang('ar');poll();setInterval(poll,3000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
</script></body></html>`;
}
module.exports.page = page;
