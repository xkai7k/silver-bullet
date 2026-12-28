// Mods: which game is this mod for, put it in place, and take it out again cleanly.
//  - match():   ids first (Switch title id, disc serial, the patch's own checksum), then names, then the folder's shape
//  - tracker(): every file a mod adds or replaces is written down (the old one is kept), so one button undoes it,
//               and a mod that fails half way is taken back out by itself
//  - patch():   IPS / BPS / UPS translation patches for old console games
const fs = require('fs');
const path = require('path');

// ---------- names ----------
const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', xi: '11', xii: '12', xiii: '13', xiv: '14', xv: '15', xvi: '16' };
const WEAK = new Set(['the', 'of', 'and', 'a', 'an', 'in', 'to', 'for', 'edition', 'remastered', 'remaster', 'definitive', 'goty', 'complete', 'deluxe', 'ultimate', 'game', 'pc', 'steam']);
const words = (s) => String(s || '').replace(/[™®©'’]/g, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([a-zA-Z])(\d)/g, '$1 $2')
  .toLowerCase().split(/[^a-z0-9\u0621-\u064a]+/).filter(Boolean).map((w) => ROMAN[w] || w);
const acronyms = (name) => {
  const out = new Set();
  for (const part of [name, ...String(name).split(/\s*[:–—]\s*|\s+-\s+/)]) {
    const w = words(part); if (w.length < 3) continue;
    out.add(w.map((x) => (/^\d+$/.test(x) ? x : x[0])).join('')); // "Grand Theft Auto V" → gta5
  }
  return [...out].filter((x) => x.length >= 3);
};
// words that only say "this is a mod": what's left of a file's name after them is the game
const MODISH = /^(\d+|v|k|x|hd|uhd|4k|fps|ar|arabic|arab|arabization|translation|translated|patch|mods?|texture|textures|pack|fix|update|final|new|full|by|تعريب|عربي|معرب|مود|ترجمه|ترجمة|العربيه|العربية)$/;
function nameScore(base, inner, name) { // the whole name, or its part after the ":" ("Black Ops III")
  const parts = String(name).split(/\s*[:–—]\s*|\s+-\s+/).filter((p) => words(p).filter((w) => !WEAK.has(w)).length > 1);
  return Math.max(oneScore(base, inner, name), ...(parts.length > 1 || String(name) !== parts[0] ? parts.map((p) => oneScore(base, new Set(), p) - 3) : [0]));
}
function oneScore(base, inner, name) {
  const all = words(name), key = all.filter((w) => !WEAK.has(w)); if (!key.length) return 0;
  const b = words(base), bs = new Set(b), joined = b.join('');
  const hit = key.filter((w) => bs.has(w)).length;
  let s = 0;
  if (hit === key.length) s = 55 + Math.min(30, key.join('').length * 2) + Math.min(12, key.length * 3);
  else if (key.join('').length >= 6 && joined.includes(key.join(''))) s = 75; // "eldenring_arabic"
  else if (acronyms(name).some((a) => bs.has(a) || (/\d$/.test(a) && joined.includes(a)))) s = 72; // "botw", "gta5"
  else s = (hit / key.length) * 35;
  if (hit === key.length && b.every((w) => key.includes(w) || WEAK.has(w) || MODISH.test(w))) s += 12;
  if (s >= 55) { // "black ops 2" isn't "Black Ops": a sequel's number the game doesn't have
    const last = Math.max(...key.map((w) => b.lastIndexOf(w))); const nx = b[last + 1];
    if (last >= 0 && /^\d{1,2}$/.test(nx || '') && !key.includes(nx) && !/^\d+$/.test(b[last + 2] || '')) s -= 35;
  } else if (inner.size && key.length > 1 && key.every((w) => inner.has(w))) s = Math.max(s, 62);
  return s;
}

// ---------- which game ----------
// mod: { base, names: every file / folder name inside }, games: [{ id, name, rom, console, target }]
// probe: { tid(game), serial(game), crc(game) → {size, crc}, dir(game) → folder } — asked only when it can settle the matter
async function match(mod, games, probe = {}) {
  const names = mod.names || [], low = names.map((n) => String(n).toLowerCase()), ext = (re) => low.some((n) => re.test(n));
  const base = mod.base.replace(/\.(zip|7z|rar|exe|pnach|ips|bps|ups|pak|asi|nsp)$/i, '');
  const inner = new Set(names.slice(0, 600).flatMap(words));
  const text = [mod.base, ...names].join('\n');
  const tids = new Set((text.match(/\b0100[0-9a-f]{12}\b/gi) || []).map((x) => x.toUpperCase().slice(0, 13)));
  const serials = new Set((text.match(/\b(?:S[CL][UEKP][SMA]|SLPM|SCPS|U[CL][UEJAK][SM]|NP[UEJH][HGX])[-_]?\d{5}\b/gi) || []).map((x) => x.toUpperCase().replace(/[-_]/g, '')));
  const kind = low.includes('rules.txt') ? 'wiiu' : low.some((n) => n === 'romfs' || n === 'exefs') ? 'switch' : ext(/\.pnach$/) || /\.pnach$/i.test(mod.base) ? 'ps2'
    : /\.(ips|bps|ups)$/i.test(mod.base) ? 'rom' : ext(/\.(pak|utoc|asi|dll)$/) || /\.(pak|utoc|ucas|asi)$/i.test(mod.base) ? 'pc' : '';
  const fits = (g) => { const c = g.rom ? g.console || '' : 'pc';
    if (kind === 'wiiu') return c === 'wiiu'; if (kind === 'ps2') return c === 'ps2'; if (kind === 'pc') return c === 'pc'; if (kind === 'rom') return !!g.rom;
    if (kind === 'switch') return c === 'switch' || c === 'pc' || c === '3ds'; return true; };
  const list = games.filter(fits).map((g) => ({ g, id: g.id, name: g.name, score: nameScore(base, inner, g.name), why: 'name' }));
  const set = (x, score, why) => { if (score > x.score) { x.score = score; x.why = why; } };
  for (const x of list) {
    if (tids.size && x.g.console === 'switch') { const t = probe.tid?.(x.g); if (t && tids.has(t.toUpperCase().slice(0, 13))) set(x, 200, 'id'); }
    if (serials.size && /^(ps1|ps2|psp)$/.test(x.g.console || '')) { const s = probe.serial?.(x.g); if (s && serials.has(s.toUpperCase().replace(/[-_]/g, ''))) set(x, 200, 'id'); }
  }
  if (mod.source) for (const x of list) { const f = probe.crc?.(x.g, mod.source.size); if (f && f.crc === mod.source.crc) set(x, 200, 'id'); }
  // PC: does the mod's own layout sit on the game's folder? (asked for the likely ones, and for every game with a plain path)
  if (!list.some((x) => x.score >= 200)) {
    const GENERIC = /^(data|bin|content|engine|readme.*|mods?|plugins|scripts|config|win64|x64|assets?|resources|localization|languages?|textures?|fonts?|audio|video|movies|license.*|__macosx|\.ds_store)$/i;
    const own = new Set(low.filter((n) => !GENERIC.test(n)));
    const ask = list.filter((x) => !x.g.rom).sort((a, b) => b.score - a.score);
    let steam = 0;
    for (const x of ask) {
      if (!/^[a-z]:\\|^\//i.test(x.g.target || '') && (x.score < 30 || ++steam > 6)) continue;
      let dir = null; try { dir = await probe.dir?.(x.g); } catch {}
      let ents = []; try { ents = dir ? fs.readdirSync(dir).map((n) => n.toLowerCase()) : []; } catch {}
      const same = ents.filter((n) => own.has(n));
      if (same.some((n) => /\.exe$|_data$/.test(n))) set(x, 130, 'files'); else if (same.length && x.score >= 35) { x.score += Math.min(25, same.length * 8); x.why = 'files'; }
    }
  }
  list.sort((a, b) => b.score - a.score);
  const [a, b] = list;
  const sure = !!a && a.score >= 70 && (!b || a.score - b.score >= 10 || (a.name === b.name && a.g.rom === b.g.rom));
  return { sure, kind, best: list.filter((x) => x.score >= 30).slice(0, 5).map(({ id, name, score, why }) => ({ id, name, score: Math.round(score), why })) };
}

// ---------- putting files in place, with a way back ----------
const stamp = (f) => { const s = fs.statSync(f); return s.size + ':' + Math.round(s.mtimeMs); };
const copySame = (a, b) => { fs.copyFileSync(a, b); try { const s = fs.statSync(a); fs.utimesSync(b, s.atime, s.mtime); } catch {} }; // with its date, so it's still known as the same file
function tracker(store, info = {}) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), home = path.join(store, id);
  const files = [], dirs = [], seen = new Map();
  const mkdir = (d) => { const miss = []; let p = d; while (!fs.existsSync(p)) { miss.push(p); const up = path.dirname(p); if (up === p) break; p = up; } fs.mkdirSync(d, { recursive: true }); dirs.push(...miss.reverse()); };
  const before = (to) => { // remember what was there (once per file)
    if (seen.has(to)) return seen.get(to);
    let old = null;
    if (fs.existsSync(to)) { fs.mkdirSync(home, { recursive: true }); old = path.join(home, files.length + path.extname(to)); copySame(to, old); }
    else mkdir(path.dirname(to));
    const e = { to, old, now: '' }; files.push(e); seen.set(to, e); return e;
  };
  const T = {
    id, files,
    copy(from, to) { const e = before(to); fs.copyFileSync(from, to); const t = new Date(); try { fs.utimesSync(to, t, t); } catch {} e.now = stamp(to); },
    write(to, data) { const e = before(to); fs.writeFileSync(to, data); e.now = stamp(to); },
    copyDir(from, to) { for (const x of fs.readdirSync(from, { withFileTypes: true })) { const a = path.join(from, x.name), b = path.join(to, x.name); if (x.isDirectory()) T.copyDir(a, b); else if (x.isFile()) T.copy(a, b); } },
    save() { if (!files.length) return null; fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, 'mod.json'), JSON.stringify({ ...info, id, at: Date.now(), files, dirs })); return id; },
    undo() { return undoList({ files, dirs }, home, true); },
  };
  return T;
}
function undoList(m, home, force) {
  let back = 0, kept = 0;
  for (const e of [...m.files].reverse()) {
    try {
      const here = fs.existsSync(e.to);
      if (here && !force && e.now && stamp(e.to) !== e.now) { kept++; continue; } // changed since (another mod, a game update): left as it is
      if (e.old) { copySame(e.old, e.to); back++; } else if (here) { fs.unlinkSync(e.to); back++; }
    } catch (err) { if (/EBUSY|EPERM|EACCES/.test(err.code || '')) throw err; kept++; }
  }
  for (const d of [...(m.dirs || [])].reverse()) { try { fs.rmdirSync(d); } catch {} } // only the empty ones it made
  try { fs.rmSync(home, { recursive: true, force: true }); } catch {}
  return { back, kept };
}
// Two mods on the same file, and the first one is taken out first: the copy the second one kept is the first mod's file, not the
// game's. The game's own file is handed to it, so taking the second one out brings the real one back (it used to be lost).
function handOver(store, id, m, home) {
  let others = []; try { others = fs.readdirSync(store).filter((x) => x !== id && /^[a-z0-9]+$/.test(x)).map((x) => { try { return { home: path.join(store, x), m: JSON.parse(fs.readFileSync(path.join(store, x, 'mod.json'), 'utf8')) }; } catch { return null; } }).filter(Boolean); } catch { return; }
  others = others.filter((o) => o.m.at >= m.at).sort((a, b) => a.m.at - b.m.at);
  for (const e of m.files) {
    const next = others.find((o) => o.m.files.some((x) => x.to === e.to)); if (!next) continue;
    const x = next.m.files.find((y) => y.to === e.to);
    try {
      if (!x.old || !e.now) continue;
      if (stamp(x.old) !== e.now) continue; // what it kept isn't this mod's file (a game update in between): that copy is the newer real one, it stays
      if (e.old) copySame(e.old, x.old); else { fs.rmSync(x.old, { force: true }); x.old = null; }
      next.m.dirs = [...new Set([...(m.dirs || []), ...(next.m.dirs || [])])].sort((a, b) => a.length - b.length);
      fs.writeFileSync(path.join(next.home, 'mod.json'), JSON.stringify(next.m));
    } catch (err) { if (/EBUSY|EPERM|EACCES/.test(err.code || '')) throw err; }
  }
}
function uninstall(store, id) {
  if (!/^[a-z0-9]+$/.test(String(id || ''))) return null;
  const home = path.join(store, id);
  let m; try { m = JSON.parse(fs.readFileSync(path.join(home, 'mod.json'), 'utf8')); } catch { return null; }
  handOver(store, id, m, home);
  return { ...undoList(m, home, false), mod: m.mod, game: m.game };
}
const errAr = (e) => /EBUSY|EPERM|EACCES/.test(e?.code || '') ? 'ملفات اللعبة مقفولة. سكّر اللعبة (أو المحاكي) وجرّب مرة ثانية' : e?.code === 'ENOSPC' ? 'المساحة ما تكفي على القرص' : String(e?.message || e);

// ---------- translation patches for old console games ----------
const TBL = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TBL[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const vlq = (p, o) => { let v = 0, s = 1; for (;;) { if (o.i >= p.length) throw new Error('ملف الترقيع خربان'); const x = p[o.i++]; v += (x & 0x7f) * s; if (x & 0x80) return v; s *= 128; v += s; } };
const MAX = 512 << 20;
function patchSource(p) { // the size and checksum of the exact game a BPS / UPS patch is made for
  const m = p.toString('latin1', 0, 4); if (m !== 'BPS1' && m !== 'UPS1') return null;
  return { size: vlq(p, { i: 4 }), crc: p.readUInt32LE(p.length - 12) };
}
function patch(rom, p) {
  const bad = (m) => { throw new Error(m); };
  if (p.toString('latin1', 0, 5) === 'PATCH') { // IPS
    let i = 5, out = Buffer.from(rom);
    const grow = (n) => { if (n > MAX) bad('ملف الترقيع خربان'); if (n > out.length) out = Buffer.concat([out, Buffer.alloc(n - out.length)]); };
    while (i + 3 <= p.length) {
      if (p.toString('latin1', i, i + 3) === 'EOF' && i + 3 >= p.length - 3) { if (p.length - i === 6) out = out.subarray(0, p.readUIntBE(i + 3, 3)); return out; }
      const at = p.readUIntBE(i, 3), n = p.readUInt16BE(i + 3); i += 5;
      if (n) { grow(at + n); p.copy(out, at, i, i + n); i += n; } else { const r = p.readUInt16BE(i); grow(at + r); out.fill(p[i + 2], at, at + r); i += 3; }
    }
    bad('ملف الترقيع ناقص');
  }
  const src = patchSource(p); if (!src) bad('نوع الترقيع غير معروف');
  const wrong = 'هالترقيع لنسخة ثانية من اللعبة (رقم التحقق مختلف)، فما لمست لعبتك';
  if (crc32(rom) !== src.crc) bad(wrong);
  if (crc32(p.subarray(0, p.length - 4)) !== p.readUInt32LE(p.length - 4)) bad('ملف الترقيع خربان، نزّله مرة ثانية');
  const o = { i: 4 }; vlq(p, o); const size = vlq(p, o); if (size > MAX) bad('ملف الترقيع خربان');
  const out = Buffer.alloc(size), end = p.length - 12;
  if (p.toString('latin1', 0, 4) === 'UPS1') {
    rom.copy(out, 0, 0, Math.min(rom.length, size)); let at = 0;
    while (o.i < end) { at += vlq(p, o); while (o.i < end) { const x = p[o.i++]; if (at < size) out[at] ^= x; at++; if (!x) break; } }
  } else {
    const notes = vlq(p, o); o.i += notes; let at = 0, sr = 0, tr = 0;
    while (o.i < end) {
      const d = vlq(p, o), n = Math.floor(d / 4) + 1, how = d % 4;
      if (how === 0) rom.copy(out, at, at, at + n); else if (how === 1) { p.copy(out, at, o.i, o.i + n); o.i += n; }
      else { const v = vlq(p, o), off = (v % 2 ? -1 : 1) * Math.floor(v / 2); if (how === 2) { sr += off; rom.copy(out, at, sr, sr + n); sr += n; } else { tr += off; for (let k = 0; k < n; k++) out[at + k] = out[tr++]; } }
      at += n;
    }
  }
  if (crc32(out) !== p.readUInt32LE(p.length - 8)) bad('ما ضبط الترقيع (النتيجة ما طابقت)، فما لمست لعبتك');
  return out;
}
// ---------- zip files, read here ----------
// (Windows' own tar stops at Arabic file names inside a zip, and that's exactly what Arabic mods have)
function zipList(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, rd = (pos, len) => { const b = Buffer.alloc(len); let n = 0; while (n < len) { const k = fs.readSync(fd, b, n, len - n, pos + n); if (!k) break; n += k; } return b.subarray(0, n); };
    const tail = rd(Math.max(0, size - 66000), Math.min(size, 66000)), e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (e < 0) throw new Error('not a zip');
    let n = tail.readUInt16LE(e + 10), len = tail.readUInt32LE(e + 12), at = tail.readUInt32LE(e + 16);
    if (at === 0xFFFFFFFF || n === 0xFFFF || len === 0xFFFFFFFF) { const l = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 6, 7])); if (l < 0) throw new Error('zip64'); const z = rd(Number(tail.readBigUInt64LE(l + 8)), 56); n = Number(z.readBigUInt64LE(32)); len = Number(z.readBigUInt64LE(40)); at = Number(z.readBigUInt64LE(48)); }
    if (len > 200 << 20) throw new Error('zip too big');
    const c = rd(at, len), out = [];
    for (let i = 0, o = 0; i < n && o + 46 <= c.length && c.readUInt32LE(o) === 0x02014b50; i++) {
      const flags = c.readUInt16LE(o + 8), nl = c.readUInt16LE(o + 28), xl = c.readUInt16LE(o + 30), cl = c.readUInt16LE(o + 32);
      const raw = c.subarray(o + 46, o + 46 + nl); let name = raw.toString('utf8'); if (name.includes('\ufffd')) { try { name = new TextDecoder('windows-1256').decode(raw); } catch { name = raw.toString('latin1'); } }
      const x = { name: name.replace(/\\/g, '/'), method: c.readUInt16LE(o + 10), locked: !!(flags & 1), csize: c.readUInt32LE(o + 20), size: c.readUInt32LE(o + 24), at: c.readUInt32LE(o + 42) };
      for (let p = o + 46 + nl, end = p + xl; p + 4 <= end;) { const id = c.readUInt16LE(p), l = c.readUInt16LE(p + 2); if (id === 1) { let q = p + 4; for (const f of ['size', 'csize', 'at']) if (x[f] === 0xFFFFFFFF && q + 8 <= p + 4 + l) { x[f] = Number(c.readBigUInt64LE(q)); q += 8; } } p += 4 + l; }
      out.push(x); o += 46 + nl + xl + cl;
    }
    return out;
  } finally { fs.closeSync(fd); }
}
async function unzip(file, dir) {
  const zlib = require('zlib'), { pipeline } = require('stream/promises'), root = path.resolve(dir);
  const list = zipList(file);
  if (list.some((x) => x.locked)) throw new Error('الملف مقفول بكلمة سر. فكّه أنت وأفلت المجلد');
  if (list.some((x) => x.method !== 0 && x.method !== 8)) throw new Error('zip method');
  const fh = await fs.promises.open(file, 'r');
  try {
    for (const x of list) {
      const to = path.resolve(root, x.name.replace(/[<>:"|?*\x00-\x1f]/g, '_')); if (to !== root && !to.startsWith(root + path.sep)) continue; // never outside its folder
      if (x.name.endsWith('/')) { fs.mkdirSync(to, { recursive: true }); continue; }
      fs.mkdirSync(path.dirname(to), { recursive: true });
      const h = Buffer.alloc(30); await fh.read(h, 0, 30, x.at); const start = x.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
      if (!x.csize) { fs.writeFileSync(to, ''); continue; }
      const src = fs.createReadStream(file, { start, end: start + x.csize - 1 });
      if (x.method === 8) await pipeline(src, zlib.createInflateRaw(), fs.createWriteStream(to)); else await pipeline(src, fs.createWriteStream(to));
    }
  } finally { await fh.close(); }
  return list.length;
}
// ---------- a folder: is it a whole game, and which file starts it ----------
// (a tile that points at a folder only opens it in Windows. The picks follow ps/retro.ps1)
const HELPER = /unins|crash|redist|setup|install|dxsetup|dotnet|directx|helper|reporter|easyanticheat|eac_|battleye|be_?service|prereq|cefsharp|ffmpeg|7z|quicksfv|update|patch|config|settings|benchmark|server|arabi[csz]|تعريب|معر[ّ]?ب/i;
const PLAIN_EXE = /^(game|play|start|run|app|application|main|client|launcher|electron|nw|unity|windows)\.exe$/i; // names many games share: they say nothing about which game it is
const MOD_NAME = /arabi[csz]|\barab\b|ta3r[ie]|taar[ie]*b|تعريب|معر[ّ]?ب/i;
function gameExe(dir) {
  const exes = []; let seen = 0;
  (function w(d, n) {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const x of ents) {
      if (++seen > 30000) return; const f = path.join(d, x.name);
      if (x.isDirectory()) { if (n < 5 && !/^(_?commonredist|redist|support|directx|thirdparty|__macosx)$/i.test(x.name)) w(f, n + 1); }
      else if (/\.exe$/i.test(x.name) && !HELPER.test(x.name)) { let size = 0; try { size = fs.statSync(f).size; } catch {} exes.push({ f, n, size, data: ents.some((y) => y.isDirectory() && y.name.toLowerCase() === x.name.slice(0, -4).toLowerCase() + '_data') }); }
    }
  })(dir, 0);
  const by = exes.sort((a, b) => a.n - b.n || b.size - a.size);
  return (by.find((x) => x.data) || by.filter((x) => /shipping/i.test(x.f)).sort((a, b) => b.size - a.size)[0] || by[0])?.f || '';
}
function folderSize(dir) { let n = 0, left = 40000; (function w(d) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents) { if (--left < 0) return; const f = path.join(d, x.name); if (x.isDirectory()) w(f); else try { n += fs.statSync(f).size; } catch {} } })(dir); return n; }
// ---------- the file that really starts a game ----------
// A tile can end up on a translation instead of its game: the translation's folder or notes inside the game's folder, its .zip, or its own
// installer. Pressing it opened those files. From wherever it points, the game's own .exe is looked for: there, in the folders above it, then
// in the usual places on every drive. ok: it's fine as it is · exe: the right one · pick: it can't tell, so you choose
const BAD_EXE = /arabi[csz]|تعريب|معر[ّ]?ب|\btranslat|^(set-?up|install|unins|patch|update)|patch(er)?\.exe$/i, SIDE_DIR = /^(patch(es)?|translation|mods?|crack|fix|_?backup|extras?|docs?|readme)\b/i;
const STOP_DIR = /^(downloads?|desktop|documents|onedrive|games?|my games|new folder( \(\d+\))?|program files.*|programs|common|steamapps|steamlibrary|epic games|gog games|users|pc game|retro project|التنزيلات|سطح المكتب|المستندات|ألعاب|العاب|الألعاب|الالعاب|مجلد جديد)$/i;
const plainTitle = (s) => String(s || '').replace(/\.(exe|lnk|zip|rar|7z|txt)$/i, '').replace(/[([][^)\]]*[)\]]/g, ' ').replace(/arabi[csz]\w*|\barab\b|(?:ال)?تعريب|(?:ال)?معر[ّ]?ب[ةه]?|بالعربي|عربي[ةه]?|\b(?:translat\w*|patch(?:ed)?|repack|fitgirl|dodi|setup|v\d+(?:[._]\d+)*)\b/gi, ' ').toLowerCase().replace(/[^a-z0-9\u0621-\u064a]/g, '');
function usualPlaces(home) {
  const out = [home && path.join(home, 'Desktop'), home && path.join(home, 'Downloads'), home && path.join(home, 'OneDrive', 'Desktop'), home && path.join(home, 'Documents'), home && path.join(home, 'Games')];
  if (process.platform === 'win32') for (const d of 'CDEFGHIJKLMNOPQRSTUVWXYZ') { const r = d + ':\\'; if (!fs.existsSync(r)) continue; for (const x of ['', 'Games', 'Game', 'ألعاب', 'Program Files', 'Program Files (x86)', 'Program Files (x86)\\Steam\\steamapps\\common', 'SteamLibrary\\steamapps\\common', 'Program Files\\Epic Games', 'Epic Games', 'GOG Games', 'Program Files (x86)\\Rockstar Games', 'Program Files\\Rockstar Games', 'Silver Bullet Games']) out.push(path.join(r, x)); }
  return [...new Set(out.filter(Boolean))];
}
function startOf(name, target, o = {}) {
  const T = plainTitle(name), low = (x) => String(x).toLowerCase(), at = path.normalize(target), base = path.basename(at); let st = null; try { st = fs.statSync(at); } catch {}
  if (st?.isFile() && /\.(exe|bat|cmd|com)$/i.test(base) && !BAD_EXE.test(base)) return { ok: true };
  if (!st && !o.gone) return { ok: true }; // (a file that isn't there is asked about elsewhere)
  const mine = (exe, dir) => { const a = plainTitle(path.basename(exe)), b = plainTitle(path.basename(dir)); return !!T && [a, b].some((x) => x && (x === T || (x.length > 3 && T.includes(x)) || (T.length > 3 && x.includes(T)))); };
  const seen = [], add = (e) => { if (e && !seen.some((x) => low(x) === low(e))) seen.push(e); };
  let d = st?.isDirectory() ? at : path.dirname(at), side = false;
  for (let up = 0; up < 5; up++) {
    const n = path.basename(d); if (!n || STOP_DIR.test(n) || path.dirname(d) === d || (o.home && low(d) === low(o.home))) break;
    const exe = gameExe(d); if (exe && !BAD_EXE.test(path.basename(exe))) { add(exe); if (up === 0 || mine(exe, d) || (side && low(path.dirname(exe)) === low(d))) return { exe }; }
    side = MOD_NAME.test(n) || SIDE_DIR.test(n) || up === 0; d = path.dirname(d); // (the folder right above is the game's when the .exe sits right in it. Any other .exe up there is only offered: it can be another game's)
  }
  const found = []; if (T.length > 2) for (const r of o.places || usualPlaces(o.home)) { let ents = []; try { ents = fs.readdirSync(r, { withFileTypes: true }); } catch { continue; } for (const x of ents) if (x.isDirectory() && plainTitle(x.name) === T && low(path.join(r, x.name)) !== low(at)) { const e = gameExe(path.join(r, x.name)); if (e && !BAD_EXE.test(path.basename(e)) && !found.some((y) => low(y) === low(e))) found.push(e); } }
  if (found.length === 1) return { exe: found[0] }; found.forEach(add);
  if (st?.isFile() && /\.exe$/i.test(base) && !seen.length && !/^(set-?up|install|unins)/i.test(base) && !/patch/i.test(base)) return { ok: true }; // (the only thing that starts it, whatever its name)
  return { pick: seen.slice(0, 12) };
}
module.exports = { startOf, usualPlaces, gameExe, folderSize, MOD_NAME, PLAIN_EXE, zipList, unzip, match, tracker, uninstall, patch, patchSource, crc32, errAr, words, nameScore };
