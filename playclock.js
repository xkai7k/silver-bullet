// The play clock: every game's time, wherever it was opened from (here, Steam, Epic, a shortcut, Retro Project, an emulator).
// The little helper (ps/sbwatch.cs) says which program is in front and where it lives; this file works out which card that is,
// counts only while the game is really running (not while the PC sleeps), and writes the running total to the disk every half
// minute, so a crash or a shutdown in the middle of a game loses nothing.
const fs = require('fs'), path = require('path');
const W = path.win32;

const EMU = /^(pcsx2[^\\/]*|rpcs3|ryujinx|lichii|eden|citron|sudachi|suyu|torzu|yuzu|dolphin(-emu|qt2)?|cemu|duckstation[^\\/]*|ppsspp[^\\/]*|melonds|desmume[^\\/]*|retroarch|xemu|xenia[^\\/]*|vita3k|citra(-qt)?|lime3ds|azahar|shadps4[^\\/]*|snes9x[^\\/]*|mgba|project64|flycast|redream|mednafen|emuhawk|mesen|simple64[^\\/]*|ares|cxbx[^\\/]*|epsxe|visualboyadvance[^\\/]*)\.exe$/i;
const SIDE = /crash|unins|setup|redist|dxweb|easyanticheat|battleye|beservice|prereq|updater/i; // not the game itself
const flat = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const bare = (s) => flat(String(s || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')); // without [0100...] and (USA)
const low = (p) => W.normalize(String(p || '')).toLowerCase().replace(/\.rpsaexe(?=$|\.)/, '.exe').replace(/\.exe\.exe$/, '.exe'); // Retro's hidden "x.rpsaexe" is x.exe
const exeName = (p) => flat(W.basename(low(p), '.exe').replace(/[-_ ]?(win(32|64)|wingdk|shipping|x64|x86|dx1[12]|vulkan|playerbeta|launcher|game|client)\b/g, '').replace(/playerbeta$/, ''));

module.exports = ({ userData, dataFile, readLnk, cmdLine, send, notGame, log, now = Date.now }) => {
  const OPEN = path.join(userData, 'play-open.json'), KNOWN = path.join(userData, 'play-known.json');
  const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const put = (f, v) => { try { fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f); } catch (e) { log('play clock: ' + e.message); } };
  let known = readJ(KNOWN, {}), left = readJ(OPEN, []), ready = false, tell = null, pend = null, savedAt = 0, asked = '';
  if (!Array.isArray(left)) left = [];
  const runs = new Map(); // card id -> { secs, exes: Map(exe -> secs), at, tick, sure }

  // ---- the cards, read again only when the library was saved since
  let lib = null, libAt = -1; const links = new Map();
  function cards() {
    let at = 0; try { at = fs.statSync(dataFile()).mtimeMs; } catch {}
    if (lib && at === libAt) return lib;
    const d = readJ(dataFile(), null); if (!d?.pages) return lib || (lib = { exe: new Map(), dirs: [], all: [], roms: [] });
    libAt = at; const L = { exe: new Map(), dirs: [], all: [], roms: [] };
    const addExe = (i, t) => {
      const f = low(t), dir = W.dirname(f); if (notGame(W.basename(f)) || EMU.test(W.basename(f))) return;
      if (!L.exe.has(f)) L.exe.set(f, i.id);
      // the folder counts as the game's own only when it isn't a shared one (C:\Games, the desktop, downloads)
      if (dir.split('\\').filter(Boolean).length >= 3 && !/\\(desktop|downloads|documents|program files( \(x86\))?|games|emulators)$/.test(dir)) L.dirs.push([dir + '\\', i.id]);
    };
    for (const p of d.pages) {
      if (!['games', 'emu'].includes(p.type) && !['games', 'emu'].includes(p.id)) continue;
      for (const i of p.items || []) {
        if (i.store || /^https?:/i.test(i.target || '')) continue;
        const t = String(i.target || ''); L.all.push(i);
        if (i.rom) { L.roms.push(i); continue; }
        if (/\.(rpsa)?exe$/i.test(t)) addExe(i, t);
        else if (/\.lnk$/i.test(t)) {
          if (links.has(t)) { if (links.get(t)) addExe(i, links.get(t)); }
          else { links.set(t, ''); Promise.resolve(readLnk(t)).then((l) => { if (l?.target) { links.set(t, l.target); libAt = -1; seen = ''; } }).catch(() => {}); }
        }
      }
    }
    return (lib = L);
  }
  const steamId = (f) => { // ...\steamapps\common\<folder>\... -> the game's number, from Steam's own file
    const m = /^(.*\\steamapps)\\common\\([^\\]+)\\/i.exec(f); if (!m) return '';
    try { for (const n of fs.readdirSync(m[1])) { if (!/^appmanifest_\d+\.acf$/i.test(n)) continue; const d = /"installdir"\s+"([^"]+)"/i.exec(fs.readFileSync(path.join(m[1], n), 'utf8')); if (d && d[1].toLowerCase() === m[2].toLowerCase()) return n.match(/\d+/)[0]; } } catch {}
    return '';
  };
  const epicApp = (f) => {
    const dir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
    try { for (const n of fs.readdirSync(dir)) { if (!/\.item$/i.test(n)) continue; const j = readJ(path.join(dir, n), {}); if (j.InstallLocation && f.startsWith(low(j.InstallLocation).replace(/\\$/, '') + '\\')) return j.AppName || ''; } } catch {}
    return '';
  };
  const ofStore = (f) => (i) => { // shell:AppsFolder\Name_hash!App
    const m = /^shell:AppsFolder\\([^!]+)_([a-z0-9]+)!/i.exec(i.target || ''); if (!m) return false;
    const n = m[1].toLowerCase(), h = m[2].toLowerCase(); return (f.includes(`\\${n}_`) && f.includes(`_${h}\\`));
  };
  function find(full) {
    const f = low(full), base = W.basename(f), L = cards(); if (!f || SIDE.test(base)) return '';
    if (L.exe.has(f)) return L.exe.get(f);
    const s = steamId(f); if (s) { const i = L.all.find((x) => new RegExp(`^steam://[a-z]+/${s}(\\D|$)`, 'i').test(x.target || '')); if (i) return i.id; }
    const e = epicApp(f); if (e) { const i = L.all.find((x) => /^com\.epicgames/i.test(x.target || '') && decodeURIComponent(x.target.split('?')[0]).split(/[:/]/).includes(e)); if (i) return i.id; }
    const st = L.all.find(ofStore(f)); if (st) return st.id;
    const inDir = L.dirs.filter(([d]) => f.startsWith(d)).sort((a, b) => b[0].length - a[0].length);
    if (inDir.length && new Set(inDir.filter(([d]) => d === inDir[0][0]).map((x) => x[1])).size === 1) return inDir[0][1];
    const names = new Set([exeName(f), ...W.dirname(f).split('\\').slice(1).map(flat)].filter((x) => x.length >= 4));
    const byName = L.all.filter((i) => !i.rom && names.has(flat(i.name))); if (new Set(byName.map((i) => i.id)).size === 1) return byName[0].id;
    const k = known[base]; return k && L.all.some((i) => i.id === k) ? k : '';
  }
  const findRom = (title, line) => { // a game inside an emulator: the file it was given, or the name in its window
    const L = cards(), c = String(line || '').toLowerCase().replace(/\//g, '\\');
    const a = c && L.roms.find((i) => c.includes(W.normalize(i.rom).toLowerCase())); if (a) return a.id;
    const t = bare(title); if (!t) return '';
    const hit = L.roms.map((i) => [i, Math.max(...[bare(i.name), bare(W.basename(i.rom).replace(/\.\w+$/, ''))].map((n) => (n.length >= 5 && !/^\d+$/.test(n) && t.includes(n) ? n.length : 0)))]).filter((x) => x[1]).sort((x, y) => y[1] - x[1])[0];
    return hit ? hit[0].id : '';
  };

  // ---- counting
  const watch = () => { const l = [...new Set([...runs.values()].flatMap((r) => [...r.exes.keys()]))].join('|'); if (l !== asked) { asked = l; tell?.('play ' + l); } };
  const keep = () => { savedAt = now(); put(OPEN, [...left, ...[...runs].filter(([, r]) => r.secs > 20).map(([id, r]) => ({ id, secs: Math.round(r.secs) }))]); };
  function flush() { if (!ready || !left.length) return; const l = left; left = []; keep(); for (const x of l) if (x?.id && x.secs > 20) { if (send(x.id, Math.round(x.secs))) log(`play clock: ${x.id} +${Math.round(x.secs)}s`); else left.push(x); } if (left.length) keep(); }
  function begin(id, exe, sure, from) {
    for (const [o, r] of runs) if (o !== id && r.exes.has(exe)) { if (r.sure && !sure) return; end(o); } // another game in the same emulator
    let r = runs.get(id);
    if (!r) { runs.set(id, r = { secs: from ? Math.min(60, (now() - from) / 1000) : 0, exes: new Map(), tick: now(), at: now(), sure, blind: new Set() }); log('play clock: counting', id, exe); }
    if (!r.exes.has(exe)) { r.exes.set(exe, 0); r.at = now(); }
    if (sure) r.sure = true;
    watch();
  }
  function end(id) {
    const r = runs.get(id); if (!r) return; runs.delete(id);
    if (r.sure) for (const [x, s] of r.exes) if (s >= 180 && r.blind.has(x) && known[x] !== id) { known[x] = id; put(KNOWN, known); log('play clock: learned', x, id); }
    if (r.secs > 20) left.push({ id, secs: r.secs });
    watch(); keep(); flush();
  }
  let seen = '', hit = '', lineFor = '', lineGot = '';
  function line(m, ours) { // one report from the helper
    const t = now(), on = new Set(String(m.on || '').toLowerCase().split('|').filter(Boolean));
    for (const [id, r] of [...runs]) {
      const gap = Math.min(45, Math.max(0, (t - r.tick) / 1000)); r.tick = t; // (a longer gap is the PC asleep)
      const live = [...r.exes.keys()].filter((x) => on.has(x));
      if (live.length) { r.secs += gap; for (const x of live) r.exes.set(x, r.exes.get(x) + gap); }
      else if (t - r.at > 6000) end(id);
    }
    if (pend && (t - pend.at > 600000 || (runs.get(pend.id)?.secs || 0) > 240)) pend = null;
    const fg = low(m.fg || '');
    if (fg && !ours && !notGame(fg)) {
      const emu = EMU.test(fg), key = `${m.exe || fg}|${emu ? m.t || '' : ''}|${libAt}`;
      if (key !== seen || pend) {
        seen = key;
        if (emu && !pend && lineFor !== m.pid) { lineFor = m.pid; lineGot = ''; Promise.resolve(cmdLine?.(m.pid)).then((l) => { if (l && lineFor === m.pid) { lineGot = l; seen = ''; const id = findRom('', l); if (id) begin(id, fg); } }).catch(() => {}); }
        hit = emu ? findRom(m.t, lineFor === m.pid ? lineGot : '') : find(m.exe || '');
      }
      const full = m.fs === 2 || m.fs === 3, mine = pend && runs.get(pend.id), near = t - pend?.at < (mine ? 90000 : 180000);
      if (pend && (hit === pend.id || (emu && pend.rom) || (!hit && !SIDE.test(fg) && (full || near || mine?.exes.has(fg))))) {
        begin(pend?.id, fg, true, pend.at); if (full && !hit && !emu) runs.get(pend.id)?.blind.add(fg); // (a program nobody knew, full screen right after you opened the game: that's its own program, remembered for next time)
      }
      else if (hit) begin(hit, fg);
    }
    if (runs.size && t - savedAt > 30000) keep();
  }
  return {
    line,
    launch: (id, rom) => { if (id) { pend = { id, at: now(), rom: !!rom }; seen = ''; } },
    helper: (fn) => { tell = fn; asked = ''; if (fn) watch(); else for (const id of [...runs.keys()]) end(id); },
    ready: () => { ready = true; flush(); },
    isEmu: (x) => EMU.test(W.basename(String(x || ""))), keep, _find: find, _rom: findRom, _runs: runs,
  };
};
module.exports.EMU = EMU;
