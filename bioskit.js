// Is this file really a PlayStation 1 / 2 BIOS? By what's inside it, never by its name: people's own dumps are called all sorts
// of things, and other consoles' files (Sega's are 512 KB too) or a PS2's DVD player (4 MB too) must not pass for one.
const fs = require('fs');
const KB = 1024, MB = 1024 * KB;
const memo = new Map(); // path|size|time → answer (a folder can hold dozens of 4 MB files)

function read(fd, at, n) { const b = Buffer.alloc(n); return b.subarray(0, fs.readSync(fd, b, 0, n, at)); }

// PS2: the ROM starts a list of its parts at "RESET"; the part called ROMVER says version, region and date ("0220AC20060905"),
// the same thing PCSX2 looks for.
function ps2(fd, size) {
  let list = -1;
  for (let at = 0; at < size && list < 0; at += MB) {
    const b = read(fd, at, Math.min(MB, size - at));
    for (let i = b.indexOf('RESET\0', 0, 'latin1'); i >= 0; i = b.indexOf('RESET\0', i + 1, 'latin1')) if ((at + i) % 16 === 0) { list = at + i; break; }
  }
  if (list < 0) return null;
  const dir = read(fd, list, 64 * KB);
  for (let i = 0, off = 0; i + 16 <= dir.length && dir[i]; i += 16) {
    const name = dir.toString('latin1', i, i + 10).replace(/\0.*$/s, ''), len = dir.readUInt32LE(i + 12);
    if (name === 'ROMVER') {
      const m = /^(\d{4})([A-Z])([A-Z])(\d{8})/.exec(read(fd, off, 14).toString('latin1'));
      return m ? { kind: 'ps2', ver: +m[1], region: m[2], retail: m[3] === 'C' && /[AEJHC]/.test(m[2]), date: +m[4] } : null;
    }
    off += Math.ceil(len / 16) * 16; if (off > size) return null;
  }
  return null;
}
function ps1(fd, size) {
  const b = read(fd, 0, size);
  return b.includes('Sony Computer Entertainment', 0, 'latin1') || b.includes('PS-X Realtime Kernel', 0, 'latin1') ? { kind: 'ps1' } : null;
}
function info(file) {
  let st; try { st = fs.statSync(file); } catch { return null; }
  if (!st.isFile() || !(st.size === 512 * KB || (st.size >= 4 * MB && st.size <= 8 * MB))) return null;
  const key = `${file}|${st.size}|${st.mtimeMs}`; if (memo.has(key)) return memo.get(key);
  let r = null, fd; try { fd = fs.openSync(file, 'r'); r = st.size === 512 * KB ? ps1(fd, st.size) : ps2(fd, st.size); } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  memo.set(key, r); return r;
}
// the one to run games with: from a real console before a developer's or a test one, American / European before the rest, then the newest
function best(files) {
  const rank = (i) => (i.retail ? 1e6 : 0) + ({ A: 3e5, E: 2e5, J: 1e5 }[i.region] || 0) + i.ver;
  return files.map((f) => ({ f, i: info(f) })).filter((x) => x.i?.kind === 'ps2').sort((a, b) => rank(b.i) - rank(a.i))[0]?.f || '';
}
// a zip / 7z / rar with nothing in it but console files (a game's .bin always comes with its .cue, .iso…)
function archiveLooks(names, title = '') {
  const files = names.filter((n) => !/[\\/]$/.test(n) && !/\.(txt|nfo|md|html?|url|jpe?g|png|pdf|dat|sfv|md5)$/i.test(n) && !/(^|[\\/])(__MACOSX|\.)/.test(n));
  const real = files.filter((n) => /\.\w{1,5}$/.test(n));
  return real.length > 0 && real.every((n) => /\.(bin|rom\d?|erom|mec|nvm|pce|bios|keys)$/i.test(n))
    && (/bios|scph|(^|[^a-z])ps[12x]([^a-z]|$)/i.test(title) || real.some((n) => /scph|bios|ps2-\d{4}|rom0|syscard|dc_(boot|flash)/i.test(n)));
}
// a console's own file, not a game: a PS1 / PS2 BIOS by what's inside, the rest (DVD player, Sega, PC Engine, GBA…) by the names they go by
const NAMED = /^(ps2-dvd-.*|scph[-_ ]?\d{4,5}.*|dc_(boot|flash)|bios[79]|gba_bios|syscard\d|bios_cd_[uej]|sega_10[01]a?|mpr-1\d{4}.*|saturn_bios|disksys|rom[012]|erom)\.\w{1,5}$|(^|[^a-z])bios([^a-z]|$)/i;
function isBios(file) {
  if (!/\.(bin|img|rom\d?|pce|erom|bios)$/i.test(file)) return false;
  let st; try { st = fs.statSync(file); } catch { return false; }
  return st.isFile() && st.size <= 16 * MB && (NAMED.test(file.split(/[\\/]/).pop()) || !!info(file));
}
// a real CD / DVD image says "CD001" in its 17th sector, whichever way the sectors were saved. A console's own files never do
function isDisc(file) {
  let fd; try { fd = fs.openSync(file, 'r'); return [16 * 2048 + 1, 16 * 2352 + 17, 16 * 2352 + 25, 166 * 2352 + 17, 166 * 2352 + 25].some((at) => read(fd, at, 5).toString('latin1') === 'CD001'); }
  catch { return false; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}
module.exports = { info, best, archiveLooks, isBios, isDisc };
