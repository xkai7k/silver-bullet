// The real name of a game that's saved under a number ("02547.chd", "PC Game\03189").
// 1) Retro Project writes down every download: which game it is and where its files went (installs.json). That is where a
//    name comes from first, for any console. What it says is kept here too, so a name stays after it drops it from its list.
//    Only that list is read: never its sign-in or its settings.
// 2) For the ones it has no line for, the game's own file says it: .chd discs are opened here (readChd).
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const NUMBER = /^[\d\s._-]+$/;
// "D:\Retro Project\Nintendo Switch\02669.rpsaxci" → "nintendo switch\02669"; a file inside a game's folder → that folder
function spot(file) {
  const m = /[\\/]Retro Project[\\/]([^\\/]+)[\\/]([^\\/]+)/i.exec(String(file || '')); if (!m) return '';
  return (m[1] + '\\' + m[2].replace(/\.[a-z0-9]{2,8}$/i, '')).toLowerCase();
}
function retroNames({ appData, userData, log = () => {} }) {
  const LIST = path.join(appData, 'retro-project', 'game-prerequisites', 'installs.json'), KEPT = path.join(userData, 'retro-names.json');
  let kept = {}, stamp = '', old = null;
  try { const k = JSON.parse(fs.readFileSync(KEPT, 'utf8')); if (k && typeof k === 'object') kept = k; } catch {}
  function refresh() {
    let st; try { st = fs.statSync(LIST); } catch { return; }
    const s = st.size + ':' + st.mtimeMs; if (s === stamp) return;
    let j; try { j = JSON.parse(fs.readFileSync(LIST, 'utf8')); } catch { return; } // being written right now: the next look reads it
    stamp = s; let n = 0;
    for (const row of Object.values(j || {}).sort((a, b) => (a?.completedAt || Infinity) - (b?.completedAt || Infinity))) {
      const i = row?.installation, name = String(i?.gameName || row?.gameId || '').trim(), k = spot(i?.installPath);
      if (!k || !name || NUMBER.test(name)) continue;
      const pic = /^file:\/\/\//i.test(i.coverUrl || '') ? i.coverUrl : '';
      const exe = /^(?!.*\.\.)[^:*?"<>|]+\.(exe|bat|cmd)$/i.test(i.executable || '') ? i.executable : ''; // the file it starts the game with
      if (kept[k]?.name !== name || (pic && kept[k].pic !== pic) || (exe && kept[k].exe !== exe)) { kept[k] = { name, ...(pic ? { pic } : {}), ...(exe ? { exe } : {}) }; n++; }
    }
    if (n) { try { fs.writeFileSync(KEPT + '.new', JSON.stringify(kept)); fs.renameSync(KEPT + '.new', KEPT); } catch (e) { log('retro names: not saved', e.message); } log('retro names: learned', n, 'of', Object.keys(kept).length); }
  }
  // the number → name list Retro came with when it renamed its PC games: a second choice, for a PC game with no name of its own
  function oldName(k) {
    if (!k.startsWith('pc game\\')) return '';
    if (!old) {
      old = new Map();
      for (const d of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
        try { for (const x of JSON.parse(fs.readFileSync(d + ':\\Retro Project\\Playnite\\Software\\Scripts\\legacy-name-map.json', 'utf8'))) if (x?.newName && x.gameName) old.set(String(x.newName), old.has(String(x.newName)) ? '' : x.gameName); break; } catch {} // (a number used twice tells nothing)
      }
    }
    return old.get(k.slice(8)) || '';
  }
  // a download Retro marks as finished (every file in its place): said once, with where the game is
  function onDone(cb) {
    const done = () => { try { return Object.values(JSON.parse(fs.readFileSync(LIST, 'utf8'))).filter((r) => r?.status === 'done' && r.installation?.installPath).map((r) => [`${r.installation.installPath}|${r.completedAt}`, r.installation.installPath]); } catch { return null; } };
    let seen = new Set((done() || []).map((x) => x[0])), t = null, tries = 0;
    const look = () => { const l = done(); if (!l) { if (fs.existsSync(LIST) && ++tries < 5) { clearTimeout(t); t = setTimeout(look, 3000); } return; } tries = 0; for (const [k, p] of l) if (!seen.has(k)) { seen.add(k); cb(p); } };
    let on = null; const start = () => { if (on) return; try { on = fs.watch(path.dirname(LIST), (_e, f) => { if (f && !/installs\.json/i.test(f)) return; clearTimeout(t); t = setTimeout(look, 2000); }); on.on('error', () => { try { on.close(); } catch {} on = null; }); } catch {} };
    start(); return () => { start(); look(); }; // (called when something lands in Retro's folder: also starts the watch if Retro was installed after the app)
  }
  return { onDone, of(file) { const k = spot(file); if (!k) return null; refresh(); return kept[k] || null; }, guess(file) { const k = spot(file); return k ? oldName(k) : ''; } };
}

// ---------- .chd: a disc kept compressed. Any of its sectors, unpacked in memory ----------
function bitsOf(buf) { let pos = 0; return (n) => { let v = 0; for (let i = 0; i < n; i++, pos++) v = v * 2 + (((buf[pos >> 3] || 0) >> (7 - (pos & 7))) & 1); return v; }; }
function lzma(src, outLen) { // CHD's LZMA: no header, lc 3, lp 0, pb 2
  const out = Buffer.alloc(outLen), P = () => new Uint16Array(0x300 << 3).fill(1024), A = (n) => new Uint16Array(n).fill(1024);
  let range = 0xFFFFFFFF, code = 0, ip = 1; for (let i = 0; i < 4; i++) code = ((code << 8) | src[ip++]) >>> 0;
  const norm = () => { if (range < 0x1000000) { range = (range << 8) >>> 0; code = ((code << 8) | (src[ip++] || 0)) >>> 0; } };
  const bit = (p, i) => { const b = (range >>> 11) * p[i]; let r; if (code < b) { range = b; p[i] += (2048 - p[i]) >> 5; r = 0; } else { range -= b; code -= b; p[i] -= p[i] >> 5; r = 1; } norm(); return r; };
  const tree = (p, o, n) => { let m = 1; for (let i = 0; i < n; i++) m = (m << 1) | bit(p, o + m); return m - (1 << n); };
  const rev = (p, o, n) => { let m = 1, s = 0; for (let i = 0; i < n; i++) { const b = bit(p, o + m); m = (m << 1) | b; s |= b << i; } return s; };
  const lit = P(), isMatch = A(192), isRep = A(12), g0 = A(12), g1 = A(12), g2 = A(12), r0l = A(192), slot = A(256), spec = A(128), align = A(16);
  const mkLen = () => ({ c: A(2), lo: A(128), mid: A(128), hi: A(256) });
  const ln = (l, ps) => !bit(l.c, 0) ? tree(l.lo, ps << 3, 3) : !bit(l.c, 1) ? 8 + tree(l.mid, ps << 3, 3) : 16 + tree(l.hi, 0, 8);
  const len1 = mkLen(), len2 = mkLen(); let st = 0, d0 = 0, d1 = 0, d2 = 0, d3 = 0, op = 0;
  while (op < outLen) {
    const ps = op & 3;
    if (!bit(isMatch, (st << 4) + ps)) {
      const o = 0x300 * ((op ? out[op - 1] : 0) >> 5); let s = 1;
      if (st >= 7) { let m = out[op - d0 - 1]; do { const mb = (m >> 7) & 1; m <<= 1; const b = bit(lit, o + ((1 + mb) << 8) + s); s = (s << 1) | b; if (mb !== b) break; } while (s < 0x100); }
      while (s < 0x100) s = (s << 1) | bit(lit, o + s);
      out[op++] = s & 255; st = st < 4 ? 0 : st < 10 ? st - 3 : st - 6; continue;
    }
    let len;
    if (bit(isRep, st)) {
      if (!bit(g0, st)) { if (!bit(r0l, (st << 4) + ps)) { st = st < 7 ? 9 : 11; if (d0 >= op) throw Error('lzma'); out[op] = out[op - d0 - 1]; op++; continue; } }
      else { let d; if (!bit(g1, st)) d = d1; else { if (!bit(g2, st)) d = d2; else { d = d3; d3 = d2; } d2 = d1; } d1 = d0; d0 = d; }
      len = ln(len2, ps); st = st < 7 ? 8 : 11;
    } else {
      d3 = d2; d2 = d1; d1 = d0; len = ln(len1, ps); st = st < 7 ? 7 : 10;
      const sl = tree(slot, Math.min(len, 3) << 6, 6);
      if (sl < 4) d0 = sl;
      else { const n = (sl >> 1) - 1; d0 = ((2 | (sl & 1)) << n) >>> 0;
        if (sl < 14) d0 += rev(spec, d0 - sl, n);
        else { let r = 0; for (let i = n - 4; i; i--) { range >>>= 1; const t = code >= range ? 1 : 0; if (t) code -= range; norm(); r = (r << 1) | t; } d0 = (d0 + (r << 4) + rev(align, 0, 4)) >>> 0; } }
      if (d0 === 0xFFFFFFFF) break;
    }
    if (d0 >= op) throw Error('lzma');
    for (len += 2; len && op < outLen; len--, op++) out[op] = out[op - d0 - 1];
  }
  return out;
}
// → { ss, read(n) }: the sector size (2048 for a DVD, 2352 for a CD) and sector n
function readChd(fd) {
  const at = (pos, len) => { const b = Buffer.alloc(len); return b.subarray(0, fs.readSync(fd, b, 0, len, pos)); };
  const h = at(0, 124); if (h.toString('latin1', 0, 8) !== 'MComprHD' || h.readUInt32BE(12) !== 5) return null;
  const comp = [0, 1, 2, 3].map((i) => h.toString('latin1', 16 + i * 4, 20 + i * 4)), logical = Number(h.readBigUInt64BE(32)), mapAt = Number(h.readBigUInt64BE(40)), hunk = h.readUInt32BE(56), unit = h.readUInt32BE(60);
  const n = Math.ceil(logical / hunk), cd = unit === 2448; if (!hunk || n > 4e6 || hunk > 4 << 20) return null;
  let map;
  if (!h.readUInt32BE(16)) { const m = at(mapAt, n * 4); map = (i) => ({ t: 4, off: m.readUInt32BE(i * 4) * hunk, len: hunk }); } // nothing compressed
  else {
    const mh = at(mapAt, 16), bit = bitsOf(at(mapAt + 16, mh.readUInt32BE(0))), lb = mh[12], sb = mh[13], pb = mh[14]; let off = mh.readUIntBE(4, 6);
    const lens = []; while (lens.length < 16) { let v = bit(4); if (v !== 1) lens.push(v); else if ((v = bit(4)) === 1) lens.push(1); else for (let r = bit(4) + 3; r-- && lens.length < 16;) lens.push(v); }
    const hist = Array(33).fill(0); for (const l of lens) if (l) hist[l]++;
    let start = 0; for (let l = 32; l > 0; l--) { const nx = Math.floor((start + hist[l]) / 2); hist[l] = start; start = nx; }
    const codes = new Map(); lens.forEach((l, i) => { if (l) codes.set(l * 65536 + hist[l]++, i); });
    const sym = () => { let v = 0; for (let l = 1; l <= 8; l++) { v = v * 2 + bit(1); const c = codes.get(l * 65536 + v); if (c !== undefined) return c; } throw Error('chd map'); };
    const t = new Uint8Array(n); let rep = 0, last = 0;
    for (let i = 0; i < n; i++) { if (rep) { t[i] = last; rep--; continue; } const c = sym(); if (c === 7) { t[i] = last; rep = 2 + sym(); } else if (c === 8) { t[i] = last; rep = 18 + sym() * 16; rep += sym(); } else t[i] = last = c; }
    const rows = []; let self = 0;
    for (let i = 0; i < n; i++) {
      const c = t[i];
      if (c < 4) { const len = bit(lb); bit(16); rows.push({ t: c, off, len }); off += len; } else if (c === 4) { bit(16); rows.push({ t: 4, off, len: hunk }); off += hunk; }
      else if (c === 5) rows.push({ t: 5, off: self = bit(sb) }); else if (c === 9) rows.push({ t: 5, off: self }); else if (c === 10) rows.push({ t: 5, off: ++self });
      else { if (c === 6) bit(pb); rows.push({ t: 6 }); } // (a piece that's in another .chd)
      if (i > 4000) break; // the start of the disc is enough: its name is there
    }
    map = (i) => rows[i];
  }
  const unpack = (kind, b, len) => kind === 'zlib' ? zlib.inflateRawSync(b, { finishFlush: zlib.constants.Z_SYNC_FLUSH }).subarray(0, len) : kind === 'lzma' ? lzma(b, len) : kind === 'zstd' && zlib.zstdDecompressSync ? zlib.zstdDecompressSync(b) : null;
  const memo = new Map();
  const get = (i, deep = 0) => {
    if (memo.has(i)) return memo.get(i); const m = map(i); let out = null;
    if (m && m.t === 5 && deep < 8) out = get(m.off, deep + 1);
    else if (m && m.t === 4) out = m.off ? at(m.off, hunk) : Buffer.alloc(hunk);
    else if (m && m.t < 4) {
      const b = at(m.off, m.len), c = comp[m.t], inner = { cdzl: 'zlib', cdlz: 'lzma', cdzs: 'zstd' }[c];
      if (inner && cd) { // the sectors together first, then their 96 extra bytes each
        const fr = hunk / 2448, ecc = (fr + 7) >> 3, w = hunk < 65536 ? 2 : 3, data = unpack(inner, b.subarray(ecc + w, ecc + w + b.readUIntBE(ecc, w)), fr * 2352);
        if (data) { out = Buffer.alloc(hunk); for (let f = 0; f < fr; f++) data.copy(out, f * 2448, f * 2352, (f + 1) * 2352); }
      } else out = unpack(c, b, hunk);
    }
    if (memo.size > 64) memo.clear(); memo.set(i, out); return out;
  };
  const u = cd ? 2448 : 2048, ss = cd ? 2352 : 2048;
  return { ss, read(s) { const o = s * u, b = get(Math.floor(o / hunk)); if (!b) throw Error('chd: packed in a way not read here'); return b.subarray(o % hunk, (o % hunk) + ss); } };
}
module.exports = { retroNames, readChd, spot, NUMBER };
