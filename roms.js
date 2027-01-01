// Console games without opening an emulator: a game file lands in Downloads (or the Games folder),
// Preview works out which console it's for, files it, and starts the right emulator straight into it.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const kit = require('./modkit');

const ROM_EXT = /\.(sg|ngp|ngc|ws|wsc|a78|lnx|j64|jag|sgx|nes|fds|unf|sfc|smc|gb|gbc|gba|n64|z64|v64|nds|3ds|cci|cxi|md|gen|smd|sms|gg|32x|pce|a26|cso|pbp|rvz|wbfs|gcz|wia|gcm|ciso|wua|wud|wux|gdi|cdi|xex|iso|cue|chd|m3u|nsp|xci|nsz|xcz)$/i;
const ARCHIVE = /\.(zip|7z|rar)$/i;
const bk = require('./bioskit');
const { retroNames, readChd, NUMBER } = require('./retronames');
const BUSY = /\.(crdownload|part|tmp|download|opdownload)$/i;

const CONSOLES = {
  nes: { label: 'نينتندو NES', dir: 'NES', thumbs: 'Nintendo - Nintendo Entertainment System', core: 'fceumm' },
  snes: { label: 'سوبر نينتندو', dir: 'SNES', thumbs: 'Nintendo - Super Nintendo Entertainment System', core: 'snes9x' },
  gb: { label: 'جيم بوي', dir: 'Game Boy', thumbs: 'Nintendo - Game Boy', core: 'gambatte' },
  gbc: { label: 'جيم بوي كلر', dir: 'Game Boy Color', thumbs: 'Nintendo - Game Boy Color', core: 'gambatte' },
  gba: { label: 'جيم بوي أدفانس', dir: 'GBA', thumbs: 'Nintendo - Game Boy Advance', core: 'mgba' },
  n64: { label: 'نينتندو 64', dir: 'N64', thumbs: 'Nintendo - Nintendo 64', core: 'mupen64plus_next' },
  nds: { label: 'نينتندو DS', dir: 'NDS', thumbs: 'Nintendo - Nintendo DS', core: 'melondsds', coreAlt: 'melonds' },
  '3ds': { label: 'نينتندو 3DS', dir: '3DS', thumbs: 'Nintendo - Nintendo 3DS', emu: 'azahar', args: ['-f', '{rom}'] },
  genesis: { label: 'سيغا ميغا درايف', dir: 'Genesis', thumbs: 'Sega - Mega Drive - Genesis', core: 'genesis_plus_gx' },
  sms: { label: 'سيغا ماستر سيستم', dir: 'Master System', thumbs: 'Sega - Master System - Mark III', core: 'genesis_plus_gx' },
  gg: { label: 'سيغا جيم جير', dir: 'Game Gear', thumbs: 'Sega - Game Gear', core: 'genesis_plus_gx' },
  '32x': { label: 'سيغا 32X', dir: '32X', thumbs: 'Sega - 32X', core: 'picodrive' },
  pce: { label: 'PC Engine', dir: 'PC Engine', thumbs: 'NEC - PC Engine - TurboGrafx 16', core: 'mednafen_pce_fast' },
  a2600: { label: 'أتاري 2600', dir: 'Atari 2600', thumbs: 'Atari - 2600', core: 'stella2014' },
  a7800: { label: 'أتاري 7800', dir: 'Atari 7800', thumbs: 'Atari - 7800', core: 'prosystem' },
  lynx: { label: 'أتاري لينكس', dir: 'Atari Lynx', thumbs: 'Atari - Lynx', core: 'handy' },
  jaguar: { label: 'أتاري جاغوار', dir: 'Atari Jaguar', thumbs: 'Atari - Jaguar', core: 'virtualjaguar' },
  sg1000: { label: 'سيغا SG-1000', dir: 'SG-1000', thumbs: 'Sega - SG-1000', core: 'genesis_plus_gx' },
  segacd: { label: 'سيغا CD', dir: 'Sega CD', thumbs: 'Sega - Mega-CD - Sega CD', core: 'genesis_plus_gx' },
  saturn: { label: 'سيغا ساتورن', dir: 'Saturn', thumbs: 'Sega - Saturn', core: 'yabasanshiro', coreAlt: 'mednafen_saturn' },
  sgx: { label: 'PC Engine SuperGrafx', dir: 'SuperGrafx', thumbs: 'NEC - PC Engine SuperGrafx', core: 'mednafen_supergrafx' },
  ngp: { label: 'نيو جيو بوكيت', dir: 'Neo Geo Pocket', thumbs: 'SNK - Neo Geo Pocket', core: 'mednafen_ngp' },
  ngc: { label: 'نيو جيو بوكيت كلر', dir: 'Neo Geo Pocket Color', thumbs: 'SNK - Neo Geo Pocket Color', core: 'mednafen_ngp' },
  ws: { label: 'وندر سوان', dir: 'WonderSwan', thumbs: 'Bandai - WonderSwan', core: 'mednafen_wswan' },
  wsc: { label: 'وندر سوان كلر', dir: 'WonderSwan Color', thumbs: 'Bandai - WonderSwan Color', core: 'mednafen_wswan' },
  ps1: { label: 'بلايستيشن 1', dir: 'PS1', thumbs: 'Sony - PlayStation', emu: 'duckstation', args: ['-batch', '-fullscreen', '--', '{rom}'], bios: 'ps1' },
  ps2: { label: 'بلايستيشن 2', dir: 'PS2', thumbs: 'Sony - PlayStation 2', emu: 'pcsx2', args: ['-batch', '-nogui', '-fullscreen', '--', '{rom}'], bios: 'ps2' },
  psp: { label: 'PSP', dir: 'PSP', thumbs: 'Sony - PlayStation Portable', emu: 'ppsspp', args: ['--fullscreen', '{rom}'] },
  gc: { label: 'جيم كيوب', dir: 'GameCube', thumbs: 'Nintendo - GameCube', emu: 'dolphin', args: ['-b', '-C', 'Dolphin.Display.Fullscreen=True', '-e', '{rom}'] },
  wii: { label: 'Wii', dir: 'Wii', thumbs: 'Nintendo - Wii', emu: 'dolphin', args: ['-b', '-C', 'Dolphin.Display.Fullscreen=True', '-e', '{rom}'] },
  wiiu: { label: 'Wii U', dir: 'Wii U', thumbs: 'Nintendo - Wii U', emu: 'cemu', args: ['-f', '-g', '{rom}'] },
  dc: { label: 'دريم كاست', dir: 'Dreamcast', thumbs: 'Sega - Dreamcast', emu: 'flycast', args: ['{rom}'] },
  xbox: { label: 'إكس بوكس', dir: 'Xbox', thumbs: 'Microsoft - Xbox', emu: 'xemu', args: ['-full-screen', '-dvd_path', '{rom}'] },
  switch: { label: 'نينتندو سويتش', dir: 'Switch', thumbs: '', emu: 'ryujinx', args: ['--fullscreen', '{rom}'], keys: true },
  ps3: { label: 'بلايستيشن 3', dir: 'PS3', thumbs: 'Sony - PlayStation 3', emu: 'rpcs3', args: ['--no-gui', '{rom}'] },
  x360: { label: 'إكس بوكس 360', dir: 'Xbox 360', thumbs: 'Microsoft - Xbox 360', emu: 'xenia', args: ['{rom}', '--fullscreen=true'] },
};
const BY_EXT = {
  nes: 'nes', fds: 'nes', unf: 'nes', sfc: 'snes', smc: 'snes', gb: 'gb', gbc: 'gbc', gba: 'gba', n64: 'n64', z64: 'n64', v64: 'n64',
  nds: 'nds', '3ds': '3ds', cci: '3ds', cxi: '3ds', md: 'genesis', gen: 'genesis', smd: 'genesis', sms: 'sms', gg: 'gg', '32x': '32x',
  pce: 'pce', a26: 'a2600', a78: 'a7800', lnx: 'lynx', j64: 'jaguar', jag: 'jaguar', sg: 'sg1000', sgx: 'sgx', ngp: 'ngp', ngc: 'ngc', ws: 'ws', wsc: 'wsc', cso: 'psp', rvz: 'gc', wbfs: 'wii', gcz: 'gc', wia: 'gc', gcm: 'gc', ciso: 'gc',
  wua: 'wiiu', wud: 'wiiu', wux: 'wiiu', gdi: 'dc', cdi: 'dc', xex: 'x360', nsp: 'switch', xci: 'switch', nsz: 'switch', xcz: 'switch',
};

// ---------- What console is this file for? ----------
function readAt(fd, pos, len) { const b = Buffer.alloc(len); const n = fs.readSync(fd, b, 0, len, pos); return b.subarray(0, n); }
function sniffDisc(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    const head = readAt(fd, 0, 0x40);
    if (head.length >= 0x20 && head.readUInt32BE(0x1C) === 0xC2339F3D) return 'gc';
    if (head.length >= 0x20 && head.readUInt32BE(0x18) === 0x5D1C9EA3) return 'wii';
    if (head.toString('latin1', 0, 15) === 'SEGA SEGAKATANA') return 'dc';
    // Xbox discs (XDVDFS): find the volume, then look at the names in its root folder
    for (const base of [0, 0xFD90000, 0x2080000, 0x18300000]) {
      if (base + 0x10020 > size) continue;
      const h = readAt(fd, base + 0x10000, 0x20);
      if (h.toString('latin1', 0, 20) !== 'MICROSOFT*XBOX*MEDIA') continue;
      const root = readAt(fd, base + h.readUInt32LE(20) * 2048, Math.min(h.readUInt32LE(24), 1 << 20)).toString('latin1').toLowerCase();
      return root.includes('default.xex') ? 'x360' : 'xbox';
    }
    // CD/DVD images: look through the start of the disc for the console's own marks
    const chunk = readAt(fd, 0, Math.min(size, 12 << 20)).toString('latin1');
    if (chunk.includes('SEGA SEGAKATANA')) return 'dc';
    const head2 = chunk.slice(0, 0x400);
    if (head2.includes('SEGA SEGASATURN')) return 'saturn';
    if (head2.includes('SEGADISCSYSTEM')) return 'segacd';
    if (size < 10 << 20 && /^SEGA/.test(chunk.slice(0x100, 0x104))) return 'genesis'; // a Mega Drive cartridge saved as .bin
    if (chunk.includes('PSP GAME') || chunk.includes('PSP_GAME')) return 'psp';
    if (/BOOT2\s*=\s*cdrom0:/i.test(chunk)) return 'ps2';
    if (/BOOT\s*=\s*cdrom:/i.test(chunk) || chunk.includes('Sony Computer Entertainment')) return 'ps1';
    if (chunk.includes('PLAYSTATION')) return size > 900 << 20 ? 'ps2' : 'ps1';
    return null;
  } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}
function sniffChd(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const h = readAt(fd, 0, 124);
    if (h.toString('latin1', 0, 8) !== 'MComprHD') return null;
    let meta = Number(h.readBigUInt64BE(0x30));
    for (let i = 0; i < 300 && meta; i++) {
      const e = readAt(fd, meta, 16);
      const tag = e.toString('latin1', 0, 4);
      if (tag === 'CHGD') return 'dc';
      if (tag === 'DVD ') return 'ps2';
      if (tag === 'CHT2' || tag === 'CHTR' || tag === 'CHCD') return 'ps1';
      meta = Number(e.readBigUInt64BE(8));
    }
    return 'ps1';
  } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}
// ".md" is both a Mega Drive game and a text note (README.md that comes inside downloads)
function notMegaDrive(file) {
  if (/^(readme|changelog|license|contributing|notes?|install|history)\b/i.test(path.basename(file))) return true;
  try {
    const st = fs.statSync(file); if (st.size < 32 * 1024) return true;
    const fd = fs.openSync(file, 'r'); const b = readAt(fd, 0, 512); fs.closeSync(fd);
    return !b.includes(0) && /^[\s\S]*$/.test(b.toString('utf8')) && b.toString('latin1', 0x100, 0x104) !== 'SEGA';
  } catch { return false; }
}
function classify(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (isRpx(file)) return 'wiiu';
  if (isPs3(file)) return 'ps3'; // a PS3 game folder: RPCS3 starts it from its EBOOT.BIN
  if (bk.isBios(file)) return null; // the console's own file (it says "Sony Computer Entertainment" inside, so it used to pass for a PS1 game)
  if (ext === 'md' && notMegaDrive(file)) return null; // README.md / notes, not a Mega Drive game
  if (BY_EXT[ext]) return BY_EXT[ext];
  if (ext === 'pbp') { const b = (() => { try { const fd = fs.openSync(file, 'r'); const x = readAt(fd, 0, 1 << 20).toString('latin1'); fs.closeSync(fd); return x; } catch { return ''; } })(); return b.includes('PSISOIMG') || b.includes('PSTITLEIMG') ? 'ps1' : 'psp'; }
  if (ext === 'chd') return sniffChd(file);
  if (ext === 'cue') {
    try {
      const m = /FILE\s+"([^"]+)"/i.exec(fs.readFileSync(file, 'utf8'));
      const bin = m && path.join(path.dirname(file), m[1]);
      return (bin && fs.existsSync(bin) && sniffDisc(bin)) || 'ps1';
    } catch { return 'ps1'; }
  }
  if (ext === 'm3u') {
    try { const first = fs.readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#')); return first ? classify(path.join(path.dirname(file), first.trim())) : null; } catch { return null; }
  }
  if (ext === 'iso' || ext === 'bin' || ext === 'img') {
    const con = sniffDisc(file);
    if (ext !== 'iso' && /^(ps1|ps2|psp|saturn|segacd)$/.test(con || '')) { try { if (fs.statSync(file).size <= 16 << 20 && !bk.isDisc(file)) return null; } catch { return null; } } // small, and no disc in it: a piece of the console
    return con;
  }
  return null;
}
// Games that are a folder: a Wii U one starts from code\<name>.rpx, a PS3 one from USRDIR\EBOOT.BIN (with PS3_GAME around it on a disc, without it from the store)
const isRpx = (f) => /[\\/]code[\\/][^\\/]+\.rpx$/i.test(f);
const isPs3 = (f) => { if (!/[\\/]USRDIR[\\/]EBOOT\.BIN$/i.test(f)) return false; if (/[\\/]PS3_GAME[\\/]/i.test(f)) return true; return /^(HG|DG)$/.test(sfoTitle(path.join(path.dirname(path.dirname(f)), 'PARAM.SFO'), 'CATEGORY') || ''); }; // (GD is only a game's update)
// Which file in a folder is "the game" (a .cue rather than its .bin tracks, the first disc of an .m3u...)
// A PS3 game's name lives in its PARAM.SFO
function sfoTitle(file, key = 'TITLE') {
  try {
    const b = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
    if (b.readUInt32LE(0) !== 0x46535000) return null;
    const keys = b.readUInt32LE(8), vals = b.readUInt32LE(12), n = b.readUInt32LE(16);
    for (let i = 0; i < n; i++) {
      const e = 20 + i * 16;
      const kOff = b.readUInt16LE(e), len = b.readUInt32LE(e + 4), vOff = b.readUInt32LE(e + 12);
      const kEnd = b.indexOf(0, keys + kOff);
      if (b.toString('utf8', keys + kOff, kEnd) === key) return b.toString('utf8', vals + vOff, vals + vOff + len).replace(/\0[\s\S]*$/, '').replace(/[™®]/g, '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
    }
  } catch {}
  return null;
}
// a folder, or a link to one (a game moved to another disk leaves a link in its place: mover.js)
const isDir = (x, f) => x.isDirectory() || (x.isSymbolicLink() && (() => { try { return fs.statSync(f).isDirectory(); } catch { return false; } })());
function mainFiles(list) {
  const lower = new Set(list.map((f) => f.toLowerCase()));
  return list.filter((f) => {
    if (isRpx(f)) return true;
    if (!ROM_EXT.test(f) && !/\.(bin|img)$/i.test(f)) return false;
    if (/\.(bin|img)$/i.test(f)) {
      const stem = f.replace(/( \(Track \d+\))?\.(bin|img)$/i, '').toLowerCase();
      if (lower.has(stem + '.cue') || lower.has(stem + '.gdi')) return false;
      if (/\(Track \d+\)/i.test(f)) return false;
    }
    if (/\.cue$/i.test(f)) {
      const stem = f.replace(/ \(Disc \d+\)\.cue$/i, '').toLowerCase();
      if (lower.has(stem + '.m3u') && / \(Disc \d+\)\.cue$/i.test(f)) return false;
    }
    return true;
  });
}

function setupRoms(ctx) {
  const { ipcMain, app, net, log, EMU_ROOT, installedEmus, run, sevenZip, download, trackSpawn, getWin } = ctx;
  const GAMES = path.join(EMU_ROOT, 'Games');
  const BIOS = path.join(EMU_ROOT, 'BIOS');
  for (const d of [GAMES, BIOS]) try { fs.mkdirSync(d, { recursive: true }); } catch {}
  try {
    const readme = path.join(BIOS, 'اقرأني.txt');
    if (!fs.existsSync(readme)) fs.writeFileSync(readme, 'حط هنا ملفات BIOS من أجهزتك (بلايستيشن 1 و 2)، وPreview يوزعها على المحاكيات لحاله.\r\nPut your console BIOS files here (PS1: scph*.bin, PS2: the .bin dump). Preview copies them to the right emulator.\r\n');
  } catch {}
  const send = (ch, m) => { try { getWin()?.webContents.send(ch, m); } catch {} };

  const emuExe = (id) => {
    const e = installedEmus().find((x) => x.id === id && fs.existsSync(x.exe));
    if (e) return e.exe;
    const fixed = { pcsx2: 'C:\\Program Files\\PCSX2\\pcsx2-qt.exe', ppsspp: 'C:\\Program Files\\PPSSPP\\PPSSPPWindows64.exe' }[id];
    if (fixed && fs.existsSync(fixed)) return fixed;
    return ctx.foundExe ? ctx.foundExe(new RegExp(`^${id}(-qt[\\w-]*)?\\.exe$`, 'i')) : null;
  };

  // ---------- One-time setup of each emulator: portable, fullscreen, controller ready, no first-run questions ----------
  const writeOnce = (file, text) => { try { if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); } } catch {} };
  function prepare(id) {
    const exe = emuExe(id); if (!exe) return;
    const dir = path.dirname(exe);
    if (id === 'duckstation') {
      writeOnce(path.join(dir, 'portable.txt'), '');
      const pad = { Up: 'DPadUp', Right: 'DPadRight', Down: 'DPadDown', Left: 'DPadLeft', Triangle: 'Y', Circle: 'B', Cross: 'A', Square: 'X', Select: 'Back', Start: 'Start',
        L1: 'LeftShoulder', R1: 'RightShoulder', L2: '+LeftTrigger', R2: '+RightTrigger', L3: 'LeftStick', R3: 'RightStick',
        LLeft: '-LeftX', LRight: '+LeftX', LUp: '-LeftY', LDown: '+LeftY', RLeft: '-RightX', RRight: '+RightX', RUp: '-RightY', RDown: '+RightY' };
      writeOnce(path.join(dir, 'settings.ini'), [
        '[Main]', 'SetupWizardIncomplete = false', 'StartFullscreen = true', 'ConfirmPowerOff = false', 'PauseOnFocusLoss = false', '',
        '[BIOS]', 'SearchDirectory = bios', '',
        '[InputSources]', 'SDL = true', 'XInput = false', '',
        '[Pad1]', 'Type = AnalogController', ...Object.entries(pad).map(([k, v]) => `${k} = SDL-0/${v}`), '',
        '[Hotkeys]', 'OpenPauseMenu = Keyboard/Escape', 'ToggleFullscreen = Keyboard/F11', '',
      ].join('\r\n'));
      fs.mkdirSync(path.join(dir, 'bios'), { recursive: true });
    } else if (id === 'dolphin') {
      writeOnce(path.join(dir, 'portable.txt'), '');
      writeOnce(path.join(dir, 'User', 'Config', 'Dolphin.ini'), '[Interface]\r\nConfirmStop = False\r\n[Display]\r\nFullscreen = True\r\n[Analytics]\r\nPermissionAsked = True\r\nEnabled = False\r\n[Core]\r\nAutoDiscChange = True\r\n');
      const m = { 'Buttons/A': '`Button A`', 'Buttons/B': '`Button B`', 'Buttons/X': '`Button X`', 'Buttons/Y': '`Button Y`', 'Buttons/Z': '`Shoulder R`', 'Buttons/Start': 'Start',
        'Main Stick/Up': '`Left Y+`', 'Main Stick/Down': '`Left Y-`', 'Main Stick/Left': '`Left X-`', 'Main Stick/Right': '`Left X+`',
        'C-Stick/Up': '`Right Y+`', 'C-Stick/Down': '`Right Y-`', 'C-Stick/Left': '`Right X-`', 'C-Stick/Right': '`Right X+`',
        'Triggers/L': '`Trigger L`', 'Triggers/R': '`Trigger R`', 'Triggers/L-Analog': '`Trigger L`', 'Triggers/R-Analog': '`Trigger R`',
        'D-Pad/Up': '`Pad N`', 'D-Pad/Down': '`Pad S`', 'D-Pad/Left': '`Pad W`', 'D-Pad/Right': '`Pad E`' };
      writeOnce(path.join(dir, 'User', 'Config', 'GCPadNew.ini'), ['[GCPad1]', 'Device = XInput/0/Gamepad', ...Object.entries(m).map(([k, v]) => `${k} = ${v}`), ''].join('\r\n'));
    } else if (id === 'cemu') {
      try { fs.mkdirSync(path.join(dir, 'portable'), { recursive: true }); } catch {}
      // an Xbox-type pad, in Nintendo's layout (A on the right). Left: Cemu's button, right: the pad's
      const map = { 1: 13, 2: 12, 3: 15, 4: 14, 5: 8, 6: 9, 7: 42, 8: 43, 9: 4, 10: 5, 11: 0, 12: 1, 13: 2, 14: 3, 15: 6, 16: 7, 17: 39, 18: 45, 19: 44, 20: 38, 21: 41, 22: 47, 23: 46, 24: 40 };
      const pads = ['portable', ''].map((p) => path.join(dir, p, 'controllerProfiles', 'controller0.xml'));
      if (!pads.some((f) => fs.existsSync(f))) writeOnce(pads[0], ['<?xml version="1.0" encoding="UTF-8"?>', '<emulated_controller>', '<type>Wii U GamePad</type>', '<controller>', '<api>XInput</api>', '<uuid>0</uuid>', '<display_name>Controller 1</display_name>', '<rumble>0.5</rumble>',
        ...['axis', 'rotation', 'trigger'].map((k) => `<${k}><deadzone>${k === 'trigger' ? 0.1 : 0.2}</deadzone><range>1</range></${k}>`), '<mappings>',
        ...Object.entries(map).map(([k, v]) => `<entry><mapping>${k}</mapping><button>${v}</button></entry>`), '</mappings>', '</controller>', '</emulated_controller>', ''].join('\n'));
    } else if (id === 'rpcs3') {
      const pad = { 'Left Stick Left': 'LS X-', 'Left Stick Down': 'LS Y-', 'Left Stick Right': 'LS X+', 'Left Stick Up': 'LS Y+', 'Right Stick Left': 'RS X-', 'Right Stick Down': 'RS Y-', 'Right Stick Right': 'RS X+', 'Right Stick Up': 'RS Y+',
        Start: 'Start', Select: 'Back', 'PS Button': 'Guide', Square: 'X', Cross: 'A', Circle: 'B', Triangle: 'Y', Left: 'Left', Down: 'Down', Right: 'Right', Up: 'Up', R1: 'RB', R2: 'RT', R3: 'RS', L1: 'LB', L2: 'LT', L3: 'LS' };
      writeOnce(path.join(dir, 'config', 'input_configs', 'global', 'Default.yml'), ['Player 1 Input:', '  Handler: XInput', '  Device: "XInput Pad #1"', '  Config:', ...Object.entries(pad).map(([k, v]) => `    ${k}: ${v}`), '  Buddy Device: ""', ''].join('\n'));
    } else if (id === 'pcsx2') {
      preparePcsx2(exe);
    } else if (id === 'flycast') {
      writeOnce(path.join(dir, 'emu.cfg'), '[window]\r\nfullscreen = yes\r\n');
    } else if (id === 'ppsspp') {
      // PPSSPP picks up Xbox / PlayStation pads by itself
    }
  }

  // ---------- BIOS files: dropped in Emulators\BIOS, copied where each emulator looks ----------
  // BIOS can sit in Emulators\BIOS or in a "bios" folder next to Preview itself (sub-folders are fine)
  const biosDirs = () => [BIOS, ...(ctx.extraBios || [])];
  function walkBios(each) {
    const walk = (d, depth) => {
      let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of ents) { const f = path.join(d, x.name); if (x.isDirectory()) { if (depth < 4) walk(f, depth + 1); } else each(f, x.name, depth); }
    };
    for (const d of biosDirs()) walk(d, 0);
  }
  // by name for the other consoles; for PS1 / PS2 any name will do (own dumps: "SCPH-70012", "ps2 bios.BIN", "rom0"…), what's inside decides
  function biosFiles() { const out = []; walkBios((f, n) => { if (/\.(bin|rom|rom0|mec|nvm|pce)$/i.test(n) || (!ARCHIVE.test(n) && bk.info(f))) out.push(f); }); return out; }
  async function unpackTo(file, to) {
    fs.mkdirSync(to, { recursive: true });
    if (/\.zip$/i.test(file)) { try { await kit.unzip(file, to); return true; } catch (e) { log('bios: unzip here failed, trying tar', e.message); } }
    let r = { code: 1 }; if (/\.7z$/i.test(file)) { try { r = await run(await sevenZip(), ['x', file, '-o' + to, '-y']); } catch {} }
    if (r.code !== 0) r = await run('tar', ['-xf', file, '-C', to]); // (Windows' own opens 7z and rar as well)
    return r.code === 0;
  }
  // zipped files left in the BIOS folder: opened there once
  const unpacked = new Set();
  async function unpackBios() {
    const zs = []; walkBios((f, n, depth) => { if (depth < 2 && ARCHIVE.test(n) && !/firm(ware)?/i.test(n)) zs.push(f); });
    for (const f of zs) {
      const to = f.replace(ARCHIVE, ''); if (unpacked.has(f) || fs.existsSync(to)) continue; unpacked.add(f);
      try { if (!bk.archiveLooks(await listArchive(f), path.basename(f))) continue; if (!(await unpackTo(f, to))) { fs.rmSync(to, { recursive: true, force: true }); log('bios: could not open', path.basename(f)); } else log('bios: unpacked', path.basename(f)); } catch (e) { log('bios: unpack failed', path.basename(f), e.message); }
    }
  }
  const iniGet = (file, sec, key) => { try { let on = false; for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const h = /^\s*\[(.+)\]\s*$/.exec(l); if (h) on = h[1].toLowerCase() === sec.toLowerCase(); else if (on) { const m = /^\s*([^=]+?)\s*=\s*(.*?)\s*$/.exec(l); if (m && m[1].toLowerCase() === key.toLowerCase()) return m[2]; } } } catch {} return ''; };
  // where this PCSX2 keeps its settings: next to it (portable), or in Documents
  function pcsx2Home(exe) {
    const dir = path.dirname(exe);
    if (fs.existsSync(path.join(dir, 'portable.txt')) || fs.existsSync(path.join(dir, 'portable.ini'))) { let sub = ''; try { sub = fs.readFileSync(path.join(dir, 'portable.txt'), 'utf8').trim(); } catch {} return path.resolve(dir, sub); }
    return path.join(app.getPath('documents'), 'PCSX2');
  }
  const pcsx2Bios = (home) => path.resolve(home, iniGet(path.join(home, 'inis', 'PCSX2.ini'), 'Folders', 'Bios') || 'bios');
  // PCSX2 never looks for a BIOS by itself: it wants its first-run questions answered and the file's name in its settings.
  // A copy that was never opened gets all of it (pad, keyboard, full screen); one you set up yourself keeps everything it has,
  // and only a missing BIOS name is filled in.
  function preparePcsx2(exe) {
    const home = pcsx2Home(exe), ini = path.join(home, 'inis', 'PCSX2.ini'), dir = pcsx2Bios(home);
    let have = []; try { have = fs.readdirSync(dir).map((x) => path.join(dir, x)); } catch {}
    const pick = path.basename(bk.best(have));
    if (!fs.existsSync(ini)) {
      const pad = { Up: ['DPadUp', 'Up'], Right: ['DPadRight', 'Right'], Down: ['DPadDown', 'Down'], Left: ['DPadLeft', 'Left'], Triangle: ['FaceNorth', 'I'], Circle: ['FaceEast', 'L'], Cross: ['FaceSouth', 'K'], Square: ['FaceWest', 'J'],
        Select: ['Back', 'Backspace'], Start: ['Start', 'Return'], L1: ['LeftShoulder', 'Q'], L2: ['+LeftTrigger', '1'], R1: ['RightShoulder', 'E'], R2: ['+RightTrigger', '3'], L3: ['LeftStick', '2'], R3: ['RightStick', '4'],
        LUp: ['-LeftY', 'W'], LRight: ['+LeftX', 'D'], LDown: ['+LeftY', 'S'], LLeft: ['-LeftX', 'A'], RUp: ['-RightY', 'T'], RRight: ['+RightX', 'H'], RDown: ['+RightY', 'G'], RLeft: ['-RightX', 'F'] };
      writeOnce(ini, ['[UI]', 'SettingsVersion = 1', 'SetupWizardIncomplete = false', 'StartFullscreen = true', 'ConfirmShutdown = false', '', '[AutoUpdater]', 'CheckAtStartup = false', '',
        '[Folders]', 'Bios = bios', '', '[Filenames]', `BIOS = ${pick}`, '', '[EmuCore]', 'EnableFastBoot = true', '', '[InputSources]', 'Keyboard = true', 'Mouse = true', 'SDL = true', 'SDLControllerEnhancedMode = true', '',
        '[Pad1]', 'Type = DualShock2', ...Object.entries(pad).flatMap(([k, [a, b]]) => [`${k} = SDL-0/${a}`, `${k} = Keyboard/${b}`]), 'LargeMotor = SDL-0/LargeMotor', 'SmallMotor = SDL-0/SmallMotor', '',
        '[Hotkeys]', 'OpenPauseMenu = Keyboard/Escape', 'ToggleFullscreen = Keyboard/F11', 'SaveStateToSlot = Keyboard/F1', 'LoadStateFromSlot = Keyboard/F3', ''].join('\r\n'));
      log('PCSX2 set up, BIOS', pick || 'none yet'); return;
    }
    if (!pick) return;
    const now = iniGet(ini, 'Filenames', 'BIOS'), fix = {};
    if (!now || !bk.info(path.resolve(dir, now))) fix.Filenames = { BIOS: pick };
    if (/^true$/i.test(iniGet(ini, 'UI', 'SetupWizardIncomplete'))) fix.UI = { SetupWizardIncomplete: 'false' };
    if (Object.keys(fix).length) { setIni(ini, fix); log('PCSX2 settings filled in', JSON.stringify(fix)); }
  }
  function placeBios(kind) {
    const list = biosFiles().filter((f) => bk.info(f)?.kind === kind);
    let dirs = []; const p2 = kind === 'ps2' ? emuExe('pcsx2') : null;
    if (kind === 'ps1') { const d = emuExe('duckstation'); if (d) dirs.push(path.join(path.dirname(d), 'bios')); const ra = emuExe('retroarch'); if (ra) dirs.push(path.join(path.dirname(ra), 'system')); }
    if (kind === 'ps2') dirs = p2 ? [pcsx2Bios(pcsx2Home(p2))] : [];
    let have = !dirs.length && list.length > 0; // the emulator isn't here yet: the file waits for it
    for (const d of dirs) {
      try { fs.mkdirSync(d, { recursive: true }); } catch { continue; }
      for (const f of list) {
        const name = /\.\w{1,5}$/.test(f) ? path.basename(f) : path.basename(f) + '.bin', to = path.join(d, name);
        try { if (!fs.existsSync(to)) fs.copyFileSync(f, to); } catch (e) { log('bios place failed', name, e.message); }
        // the parts that go with it, when the dump has them (same name, other endings)
        if (kind === 'ps2') for (const x of ['rom1', 'rom2', 'erom', 'mec', 'nvm']) { const s = f.replace(/\.[^.\\/]+$/, '') + '.' + x, t = to.replace(/\.[^.\\/]+$/, '') + '.' + x; try { if (fs.existsSync(s) && !fs.existsSync(t)) fs.copyFileSync(s, t); } catch {} }
      }
      try { if (fs.readdirSync(d).some((x) => bk.info(path.join(d, x))?.kind === kind)) have = true; } catch {}
    }
    try {
      if (p2) preparePcsx2(p2);
      const ds = kind === 'ps1' && have && emuExe('duckstation'), di = ds && path.join(path.dirname(ds), 'settings.ini'); // its first-run questions, left half way
      if (di && /^true$/i.test(iniGet(di, 'Main', 'SetupWizardIncomplete'))) setIni(di, { Main: { SetupWizardIncomplete: 'false' } });
    } catch (e) { log('bios settings failed', e.message); }
    return have;
  }

  // ---------- Nintendo Switch: keys from your own console, NSZ -> NSP, updates and DLC ----------
  const RYU = path.join(process.env.APPDATA || '', 'Ryujinx');
  const HOME = require('os').homedir();
  const SW_EXTRA = path.join(GAMES, 'Switch', '_تحديثات و DLC');
  function switchKeyFiles() {
    const out = {};
    const walk = (d, depth) => { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of ents) { const f = path.join(d, x.name); if (x.isDirectory()) { if (depth < 3) walk(f, depth + 1); } else if (/^(prod|title)\.keys$/i.test(x.name)) out[x.name.toLowerCase()] ||= f;
        else if (/^(prod\.keys\.txt|keys\.txt|prod\.txt|keys)$/i.test(x.name) && fs.statSync(f).size < 200e3 && /header_key|master_key/i.test(fs.readFileSync(f, 'utf8'))) out['prod.keys'] ||= f; } };
    for (const d of switchSearchDirs()) walk(d, 0);
    return out;
  }
  // copy prod.keys / title.keys where Ryujinx and the NSZ tool look for them
  const YUZU_FAMILY = ['lichii', 'eden', 'citron', 'sudachi', 'suyu', 'torzu', 'yuzu'];
  // each yuzu-style emulator keeps keys in %APPDATA%\<name>\keys and firmware in ...\nand\system\Contents\registered
  const yuzuHomes = () => {
    const out = [];
    for (const id of YUZU_FAMILY) {
      const exe = emuExe(id);
      if (exe && fs.existsSync(path.join(path.dirname(exe), 'user'))) out.push(path.join(path.dirname(exe), 'user')); // portable copy keeps its data next to the exe
      if (exe || fs.existsSync(path.join(process.env.APPDATA || '', id))) out.push(path.join(process.env.APPDATA || '', id));
    }
    return out;
  };
  // where people usually leave keys / firmware they copied from their Switch (besides the BIOS folder)
  const switchSearchDirs = () => [...biosDirs(), ...['Desktop', 'OneDrive\\Desktop', 'Downloads', 'Documents', 'OneDrive\\Documents'].map((d) => path.join(HOME, d))];
  function placeSwitchKeys() {
    const k = switchKeyFiles();
    for (const [name, f] of Object.entries(k)) for (const d of [path.join(RYU, 'system'), path.join(require('os').homedir(), '.switch'), ...yuzuHomes().map((h) => path.join(h, 'keys'))]) {
      try { fs.mkdirSync(d, { recursive: true }); const to = path.join(d, name); if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(f).size) fs.copyFileSync(f, to); } catch {}
    }
    // whichever copy exists (one you put in Ryujinx yourself counts too) goes everywhere the tools look
    const have = [path.join(RYU, 'system', 'prod.keys'), path.join(HOME, '.switch', 'prod.keys'), ...yuzuHomes().map((h) => path.join(h, 'keys', 'prod.keys'))].find((f) => fs.existsSync(f));
    if (have) for (const d of [path.join(RYU, 'system'), path.join(HOME, '.switch'), ...yuzuHomes().map((h) => path.join(h, 'keys'))]) { try { fs.mkdirSync(d, { recursive: true }); if (!fs.existsSync(path.join(d, 'prod.keys'))) fs.copyFileSync(have, path.join(d, 'prod.keys')); } catch {} }
    if (!placeSwitchKeys.logged) { placeSwitchKeys.logged = true; log('switch keys:', Object.values(k).join(', ') || 'none found', have ? '(ready)' : ''); }
    return !!have;
  }
  const RYU_FW = path.join(RYU, 'bis', 'system', 'Contents', 'registered');
  const switchFirmware = () => { installSwitchFirmware(); try { return fs.readdirSync(RYU_FW).length > 10; } catch { return false; } };
  // Firmware from your Switch (a .zip, or a folder full of .nca files) in the BIOS folder: installed for every Switch emulator, once
  let fwBusy = false;
  function findFirmware() {
    let zip = null, dir = null;
    const walk = (d, depth) => { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      const ncas = ents.filter((x) => x.isFile() && /\.nca$/i.test(x.name)).length;
      if (ncas >= 20 && !dir) dir = d;
      for (const x of ents) { const f = path.join(d, x.name);
        if (x.isFile() && /\.zip$/i.test(x.name) && /firm/i.test(x.name) && !zip) zip = f;
        else if (x.isDirectory() && depth < 3) walk(f, depth + 1); } };
    for (const d of switchSearchDirs()) walk(d, 0);
    return dir || zip;
  }
  function installSwitchFirmware() {
    if (fwBusy) return;
    const src = findFirmware(); if (!src) return;
    const stampF = path.join(RYU, 'sb-firmware.txt');
    const stamp = `${src}|${fs.statSync(src).mtimeMs}|${yuzuHomes().join(',')}`;
    try { if (fs.readFileSync(stampF, 'utf8') === stamp) return; } catch {}
    fwBusy = true;
    return (async () => {
      let dir = src, tmp = null;
      if (/\.zip$/i.test(src)) { tmp = path.join(app.getPath('temp'), 'sb-fw'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); const r = await run('tar', ['-xf', src, '-C', tmp]); if (r.code !== 0) throw new Error('unzip firmware ' + r.err); dir = tmp; }
      const ncas = []; (function w(d) { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, x.name); if (x.isDirectory()) w(f); else if (/\.nca$/i.test(x.name)) ncas.push(f); } })(dir);
      if (ncas.length < 20) throw new Error('firmware has only ' + ncas.length + ' files');
      // Ryujinx: registered\<id>.nca\00 (".cnmt" dropped from the name, the way Ryujinx's own installer does it)
      fs.rmSync(RYU_FW, { recursive: true, force: true }); fs.mkdirSync(RYU_FW, { recursive: true });
      for (const f of ncas) { const d = path.join(RYU_FW, path.basename(f).replace('.cnmt', '')); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(f, path.join(d, '00')); }
      // yuzu family: the .nca files as they are
      for (const h of yuzuHomes()) { const reg = path.join(h, 'nand', 'system', 'Contents', 'registered'); fs.mkdirSync(reg, { recursive: true }); for (const f of ncas) fs.copyFileSync(f, path.join(reg, path.basename(f))); }
      if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
      fs.mkdirSync(RYU, { recursive: true }); fs.writeFileSync(stampF, stamp);
      log('switch firmware installed', ncas.length, 'files from', src);
      send('rom:status', { step: 'firmware', name: path.basename(src) });
    })().catch((e) => log('firmware install failed', e.message)).finally(() => { fwBusy = false; });
  }
  setTimeout(() => { placeSwitchKeys(); installSwitchFirmware(); }, 8000);
  setInterval(() => { if (ctx.isPaused?.()) return; if (!fs.existsSync(path.join(RYU, 'system', 'prod.keys')) || !fs.existsSync(path.join(RYU, 'sb-firmware.txt'))) { placeSwitchKeys(); installSwitchFirmware(); } }, 120000); // only looks around again while something is still missing
  // the NSZ tool (open source, github.com/nicoboss/nsz), fetched once
  async function nszTool() {
    const dir = path.join(EMU_ROOT, '_tools', 'nsz');
    const find = () => { let hit = null; (function w(d, depth) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents) { const f = path.join(d, x.name); if (x.isFile() && /^nsz.*\.exe$/i.test(x.name)) hit ||= f; else if (x.isDirectory() && depth < 3) w(f, depth + 1); } })(dir, 0); return hit; };
    if (find()) return find();
    const rel = await (await net.fetch('https://api.github.com/repos/nicoboss/nsz/releases/latest', { headers: { 'User-Agent': 'SilverBullet', Accept: 'application/vnd.github+json' } })).json();
    const assets = rel.assets || [];
    const a = assets.find((x) => /win.*\.zip$/i.test(x.name)) || assets.find((x) => /\.exe$/i.test(x.name)) || assets.find((x) => /windows/i.test(x.name));
    if (!a) { log('nsz assets', assets.map((x) => x.name).join(' | ')); throw new Error('nsz windows build not found'); }
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(app.getPath('temp'), 'sb-' + a.name);
    await download(a.browser_download_url, tmp, () => {});
    if (/\.exe$/i.test(a.name)) fs.copyFileSync(tmp, path.join(dir, 'nsz.exe'));
    else { const r = await run('tar', ['-xf', tmp, '-C', dir]); if (r.code !== 0) throw new Error('unzip nsz ' + r.err); }
    try { fs.unlinkSync(tmp); } catch {}
    log('nsz tool ready', a.name);
    if (!find()) throw new Error('nsz.exe missing after unzip');
    return find();
  }
  // title id in the file name: base games end in 000, updates in 800, the rest are DLC
  const switchKind = (f) => {
    const n = path.basename(f);
    const id = /\[(0100[0-9a-f]{12})\]/i.exec(n)?.[1];
    if (id) return /800$/i.test(id) ? 'update' : /000$/i.test(id) ? 'base' : 'dlc';
    return /\b(update|upd|dlc|v\d{5,})\b/i.test(n) ? 'update' : 'base';
  };
  function addAutoloadDir() {
    try {
      const cfgF = path.join(RYU, 'Config.json'); if (!fs.existsSync(cfgF)) return;
      const cfg = JSON.parse(fs.readFileSync(cfgF, 'utf8'));
      let changed = false;
      for (const key of ['autoload_dirs', 'game_dirs']) {
        const want = key === 'autoload_dirs' ? SW_EXTRA : path.join(GAMES, 'Switch');
        if (!Array.isArray(cfg[key])) cfg[key] = [];
        if (!cfg[key].includes(want)) { cfg[key].push(want); changed = true; }
      }
      if (changed) { fs.writeFileSync(cfgF, JSON.stringify(cfg, null, 2)); log('ryujinx folders set'); }
    } catch (e) { log('ryujinx config', e.message); }
  }
  const repairAsked = new Set();
  // tidy up copies made when the same Switch game was downloaded twice ("Game (2).nsp" next to "Game.nsp", same size)
  setTimeout(() => {
    for (const d of [path.join(GAMES, 'Switch'), SW_EXTRA]) {
      let names = []; try { names = fs.readdirSync(d); } catch { continue; }
      for (const n of names) {
        const orig = n.replace(/( \(\d+\))+(\.[^.]+)$/, '$2'); if (orig === n) continue;
        const a = path.join(d, n), b = path.join(d, orig);
        try { if (fs.existsSync(b) && fs.statSync(a).size === fs.statSync(b).size) { fs.unlinkSync(a); log('removed duplicate', n); } else if (!fs.existsSync(b)) fs.renameSync(a, b); } catch {}
      }
    }
  }, 6000);
  let swQueue = Promise.resolve();
  function switchPrepare(file) { const job = swQueue.then(() => switchPrepareNow(file)); swQueue = job.catch(() => {}); return job; } // one big conversion at a time
  async function switchPrepareNow(file) {
    let f = file;
    if (/\.(nsz|xcz)$/i.test(f)) {
      if (!placeSwitchKeys()) { log('switch: no keys yet, waiting', f); pendingSwitch.add(f); send('rom:status', { step: 'keys', name: path.basename(f) }); return null; }
      send('rom:status', { step: 'convert', name: path.basename(f) });
      const tool = await nszTool();
      const out = path.join(path.dirname(f), '_nsp');
      fs.mkdirSync(out, { recursive: true });
      const r = await run(tool, ['-D', '-w', '-o', out, f]);
      const made = fs.readdirSync(out).map((x) => path.join(out, x)).find((x) => /\.(nsp|xci)$/i.test(x) && path.basename(x).replace(/\.[^.]+$/, '') === path.basename(f).replace(/\.[^.]+$/, ''))
        || fs.readdirSync(out).map((x) => path.join(out, x)).find((x) => /\.(nsp|xci)$/i.test(x) && fs.statSync(x).mtimeMs > Date.now() - 3600e3);
      if (r.code !== 0 || !made) {
        log('nsz convert failed', f, r.code, r.err, '| out:', r.out);
        // damaged / unfinished download: have the torrent check it and fetch the missing pieces (it comes back here when done)
        if (/corrupt|Not a valid PFS0|decompress error/i.test(r.err + r.out) && ctx.repairTorrent && !repairAsked.has(path.dirname(f))) { repairAsked.add(path.dirname(f)); ctx.repairTorrent(f); }
        else send('rom:status', { step: 'fail', name: path.basename(f) });
        return null;
      }
      log('nsz converted', path.basename(f));
      try { fs.unlinkSync(f); } catch {}
      f = made;
    }
    if (f.toLowerCase().startsWith(SW_EXTRA.toLowerCase())) return null; // already where it belongs
    const kind = switchKind(f);
    if (kind !== 'base') { // updates and DLC load by themselves from this folder
      fs.mkdirSync(SW_EXTRA, { recursive: true });
      const same = path.join(SW_EXTRA, path.basename(f));
      if (fs.existsSync(same) && fs.statSync(same).size === fs.statSync(f).size) { try { fs.unlinkSync(f); } catch {} return null; } // already there
      const to = uniq(same);
      try { fs.renameSync(f, to); } catch { fs.copyFileSync(f, to); fs.unlinkSync(f); }
      addAutoloadDir();
      log('switch extra', kind, path.basename(to));
      return null;
    }
    return f;
  }
  // Switch games waiting for keys are remembered between launches; they get ready the moment prod.keys shows up
  const PEND_F = path.join(app.getPath('userData'), 'switch-pending.json');
  try { for (const n of fs.readdirSync(SW_EXTRA)) { const clean = n.replace(/( \(2\))+(\.[^.]+)$/, '$2'); if (clean !== n) { const to = path.join(SW_EXTRA, clean); if (!fs.existsSync(to)) fs.renameSync(path.join(SW_EXTRA, n), to); else fs.unlinkSync(path.join(SW_EXTRA, n)); } } } catch {}
  const pendingSwitch = new Set((() => { try { return JSON.parse(fs.readFileSync(PEND_F, 'utf8')); } catch { return []; } })().filter((f) => fs.existsSync(f)));
  const _add = pendingSwitch.add.bind(pendingSwitch);
  pendingSwitch.add = (f) => { _add(f); try { fs.writeFileSync(PEND_F, JSON.stringify([...pendingSwitch])); } catch {} return pendingSwitch; };
  setInterval(() => {
    if (!pendingSwitch.size || ctx.isPaused?.() || !placeSwitchKeys()) return;
    const l = [...pendingSwitch]; pendingSwitch.clear(); try { fs.writeFileSync(PEND_F, '[]'); } catch {}
    for (const f of l) { handled.clear(); importFile(f, true); }
  }, 20000);



  // ---------- Best settings for this PC: sharper picture, smooth frame rate, no stutter (shaders built in the background) ----------
  let gpuTier = null;
  async function gpu() {
    if (gpuTier) return gpuTier;
    const r = await new Promise((res) => require('child_process').execFile('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join ";"'], { windowsHide: true, timeout: 15000 }, (_e, out) => res(String(out || ''))));
    gpuTier = /RTX\s*(40|50)\d\d|RX\s*(79|9\d)\d\d/i.test(r) ? 'top' : /RTX\s*(20|30)\d\d|RX\s*(6[789]|7[0-8])\d\d|Arc\s*B/i.test(r) ? 'high' : /GTX\s*1[06]\d\d|RX\s*(5[5-9]|6[0-6])\d\d|Arc/i.test(r) ? 'mid' : 'low';
    log('graphics card:', r.trim(), '->', gpuTier);
    return gpuTier;
  }
  function setIni(file, changes) { // changes: { 'Section': { Key: value } }; only touches those keys
    if (!fs.existsSync(file)) return false;
    if (!fs.existsSync(file + '.sb-backup')) fs.copyFileSync(file, file + '.sb-backup');
    let lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    const eq = lines.some((l) => / = /.test(l)) ? ' = ' : '=';
    for (const [sec, kv] of Object.entries(changes)) {
      let start = lines.findIndex((l) => l.trim().toLowerCase() === `[${sec.toLowerCase()}]`);
      if (start < 0) { lines.push('', `[${sec}]`); start = lines.length - 1; }
      let end = lines.findIndex((l, i) => i > start && /^\s*\[/.test(l)); if (end < 0) end = lines.length;
      for (const [k, v] of Object.entries(kv)) {
        const i = lines.findIndex((l, j) => j > start && j < end && new RegExp(`^\\s*${k.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}\\s*=`, 'i').test(l));
        if (i >= 0) lines[i] = `${k}${eq}${v}`; else { lines.splice(end, 0, `${k}${eq}${v}`); end++; }
      }
    }
    fs.writeFileSync(file, lines.join('\r\n'));
    return true;
  }
  const TUNED_F = path.join(app.getPath('userData'), 'tuned.json');
  async function tune(id) {
    let done = {}; try { done = JSON.parse(fs.readFileSync(TUNED_F, 'utf8')); } catch {}
    if (done[id] === (id === 'ryujinx' ? 3 : 2)) return;
    const exe = emuExe(id); if (!exe) return;
    const dir = path.dirname(exe), t = await gpu();
    const scale = { top: 4, high: 3, mid: 2, low: 1 }[t];
    let ok = false;
    try {
      if (id === 'duckstation') ok = setIni(path.join(dir, 'settings.ini'), { GPU: { Renderer: 'Vulkan', ResolutionScale: String({ top: 6, high: 5, mid: 3, low: 2 }[t]), PGXPEnable: 'true', TrueColor: 'true' } });
      else if (id === 'dolphin') {
        ok = setIni(path.join(dir, 'User', 'Config', 'GFX.ini'), { Settings: { InternalResolution: String(scale), ShaderCompilationMode: '2', WaitForShadersBeforeStarting: 'True' } }) || ok;
        setIni(path.join(dir, 'User', 'Config', 'Dolphin.ini'), { Core: { GFXBackend: 'Vulkan' } });
      } else if (id === 'pcsx2') {
        const f = [path.join(dir, 'inis', 'PCSX2.ini'), path.join(pcsx2Home(exe), 'inis', 'PCSX2.ini')].find((x) => fs.existsSync(x));
        if (f) ok = setIni(f, { 'EmuCore/GS': { Renderer: '14', upscale_multiplier: String(Math.max(1, scale)) } });
      } else if (id === 'ppsspp') {
        const f = [path.join(dir, 'memstick', 'PSP', 'SYSTEM', 'ppsspp.ini'), path.join(HOME, 'Documents', 'PPSSPP', 'PSP', 'SYSTEM', 'ppsspp.ini')].find((x) => fs.existsSync(x));
        if (f) ok = setIni(f, { Graphics: { GraphicsBackend: '3 (VULKAN)', InternalResolution: String({ top: 6, high: 5, mid: 3, low: 2 }[t]) } });
      } else if (id === 'azahar') {
        const f = path.join(process.env.APPDATA || '', 'Azahar', 'config', 'qt-config.ini');
        ok = setIni(f, { Renderer: { 'resolution_factor\\default': 'false', resolution_factor: String(scale), 'async_shader_compilation\\default': 'false', async_shader_compilation: 'true' } });
      } else if (id === 'ryujinx') {
        const f = path.join(RYU, 'Config.json');
        if (fs.existsSync(f)) {
          if (!fs.existsSync(f + '.sb-backup')) fs.copyFileSync(f, f + '.sb-backup');
          const c = JSON.parse(fs.readFileSync(f, 'utf8'));
          Object.assign(c, { graphics_backend: 'Vulkan', res_scale: t === 'top' ? 2 : 1, docked_mode: true, enable_shader_cache: true, enable_texture_recompression: false, backend_threading: 'Auto', enable_vsync: true }); // native resolution: a 2x picture made Super Mario Party crash the graphics driver on an RTX 3060
          fs.writeFileSync(f, JSON.stringify(c, null, 2)); ok = true;
        }
      } else if (id === 'cemu') {
        const f = [path.join(dir, 'portable', 'settings.xml'), path.join(dir, 'settings.xml')].find((x) => fs.existsSync(x));
        if (f) { let x = fs.readFileSync(f, 'utf8'); if (!fs.existsSync(f + '.sb-backup')) fs.writeFileSync(f + '.sb-backup', x); x = x.replace(/<api>\d<\/api>/, '<api>1</api>').replace(/<AsyncCompile>\w+<\/AsyncCompile>/, '<AsyncCompile>true</AsyncCompile>'); fs.writeFileSync(f, x); ok = true; }
      }
    } catch (e) { log('tune', id, e.message); }
    if (ok) { done[id] = id === 'ryujinx' ? 3 : 2; fs.writeFileSync(TUNED_F, JSON.stringify(done)); log('emulator tuned', id, t); }
  }
  ipcMain.handle('emu:tune', async () => { for (const id of ['duckstation', 'dolphin', 'pcsx2', 'ppsspp', 'azahar', 'ryujinx', 'cemu']) await tune(id); return gpuTier; });
  setTimeout(() => ipcMain.emit && ['duckstation', 'dolphin', 'pcsx2', 'ppsspp', 'azahar', 'ryujinx', 'cemu'].reduce((p, id) => p.then(() => tune(id)), Promise.resolve()), 40000);
  // ---------- Mods, translations and texture packs: drop it on the game, it goes where that game/emulator reads it ----------
  const copyDir = (from, to) => { fs.mkdirSync(to, { recursive: true }); for (const x of fs.readdirSync(from, { withFileTypes: true })) { const a = path.join(from, x.name), b = path.join(to, x.name); if (x.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b); } };
  const findDirs = (root, test, depth = 5) => { const out = []; (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents) if (x.isDirectory()) { const f = path.join(d, x.name); if (test(x.name, f)) out.push(f); else if (n > 0) w(f, n - 1); } })(root, depth); return out; };
  const listFiles = (root) => { const out = []; (function w(d) { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, x.name); if (x.isDirectory()) w(f); else out.push(f); } })(root); return out; };
  function dolphinUserDir(exe) { const d = path.dirname(exe); return fs.existsSync(path.join(d, 'portable.txt')) ? path.join(d, 'User') : path.join(HOME, 'Documents', 'Dolphin Emulator'); }
  function discId(rom) { try { const fd = fs.openSync(rom, 'r'); const b = Buffer.alloc(6); const off = /\.wbfs$/i.test(rom) ? 0x200 : 0; fs.readSync(fd, b, 0, 6, off); fs.closeSync(fd); const id = b.toString('latin1'); return /^[A-Z0-9]{6}$/.test(id) ? id : null; } catch { return null; } }
  async function unpackMod(src) {
    if (fs.statSync(src).isDirectory()) return { dir: src, tmp: null };
    if (!/\.(zip|7z|rar)$/i.test(src)) return { dir: null, file: src, tmp: null };
    const tmp = path.join(app.getPath('temp'), 'sb-mod-' + Date.now());
    fs.mkdirSync(tmp, { recursive: true });
    if (/\.zip$/i.test(src)) { try { await kit.unzip(src, tmp); return { dir: tmp, tmp }; } catch (e) { if (/كلمة سر/.test(e.message)) throw e; log('mod unzip here failed, trying tar', e.message); } }
    const r = /\.7z$/i.test(src) ? await run(await sevenZip(), ['x', src, '-o' + tmp, '-y']) : await run('tar', ['-xf', src, '-C', tmp]);
    if (r.code !== 0) { log('mod unpack failed', path.basename(src), r.err); throw new Error('ما قدرت أفك الملف (خربان، أو مقفول بكلمة سر). فكّه أنت وأفلت المجلد'); }
    return { dir: tmp, tmp };
  }
  // Is this dropped thing a mod / translation / texture pack (and not a game or a program to add)?
  const MOD_WORDS = /(^|[\s._\-\[(])(mods?|patch(es)?|translation|translat|arabic|arab|تعريب|عربي|مود|texture(s)?|retexture|hd[\s._-]?pack|graphic[\s._-]?pack|reshade|enb|fix|trainer|cheats?|dlc[\s._-]?unlock)([\s._\-\])]|$)/i;
  const MOD_DIRS = /^(romfs|exefs|graphicpacks?|textures|replacements|~mods|mods|bepinex|plugins|scripts|reshade-shaders|load)$/i;
  const MODS = path.join(app.getPath('userData'), 'mods'); // what each mod changed (for taking it out)
  // every file and folder name inside a mod (a folder, an archive, or just the file itself)
  async function modNames(p) {
    const name = path.basename(p), names = [];
    if (fs.statSync(p).isDirectory()) (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents.slice(0, 400)) { names.push(x.name); if (x.isDirectory() && n > 0) w(path.join(d, x.name), n - 1); } })(p, 4);
    else if (ARCHIVE.test(name)) for (const l of await listArchive(p)) names.push(...l.split(/[\\/]/).filter(Boolean));
    return [...new Set(names)].slice(0, 6000);
  }
  const romTid = (rom) => (/\[(0100[0-9a-f]{12})\]/i.exec(path.basename(rom)) || [])[1] || switchTitleId(rom);
  function threeDsTid(rom) { // .3ds / .cci: the first partition's program id
    let fd; try { fd = fs.openSync(rom, 'r'); const at = readAt(fd, 0x100, 4).toString('latin1') === 'NCSD' ? readAt(fd, 0x120, 4).readUInt32LE(0) * 0x200 : 0; if (readAt(fd, at + 0x100, 4).toString('latin1') !== 'NCCH') return null; return readAt(fd, at + 0x118, 8).readBigUInt64LE(0).toString(16).padStart(16, '0').toUpperCase(); } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  }
  async function pcGameDir(info) { // → { dir, args }
    const t = info.target || '';
    let m = /^steam:\/\/(?:rungameid|run)\/(\d+)/.exec(t); if (m) return { dir: await ctx.steamGameDir(m[1]), args: '' };
    if (/^com\.epicgames\.launcher:/i.test(t)) return { dir: ctx.epicGameDir?.(t) || null, args: '' };
    if (/\.lnk$/i.test(t)) { const l = await ctx.readLnk(t); return l?.target ? { dir: path.dirname(l.target), args: l.args || '' } : { dir: null, args: '' }; }
    if (/^([a-z]:[\\/]|\/)/i.test(t) && fs.existsSync(t)) return { dir: fs.statSync(t).isDirectory() ? t : path.dirname(t), args: '' };
    return { dir: null, args: '' };
  }
  // which of your games a mod belongs to: { sure, best: [{ id, name, score, why }] }
  ipcMain.handle('mods:match', async (_e, src, games) => {
    try {
      const mod = { base: path.basename(src), names: await modNames(src) };
      if (/\.(bps|ups)$/i.test(src)) try { mod.source = kit.patchSource(fs.readFileSync(src)); } catch {}
      const tidMemo = new Map();
      const r = await kit.match(mod, games || [], {
        tid: (g) => { if (!tidMemo.has(g.rom)) tidMemo.set(g.rom, romTid(g.rom)); return tidMemo.get(g.rom); },
        serial: (g) => discSerial(g.rom),
        crc: (g, size) => { try { if (fs.statSync(g.rom).size !== size) return null; return { crc: kit.crc32(fs.readFileSync(g.rom)) }; } catch { return null; } },
        dir: async (g) => (await pcGameDir(g)).dir,
      });
      log('mod match', mod.base, r.sure ? 'sure' : 'not sure', r.best.map((x) => `${x.name} ${x.score} ${x.why}`).join(' | ') || 'nothing');
      return r;
    } catch (e) { log('mod match failed', e.message); return { sure: false, best: [] }; }
  });
  // Something dropped on the app next to the games it already has: { kind, id, exe }
  //   mod  = files for a game that's here (a translation without the word in its name), it goes into that game
  //   same = that very game, already here · copy = a whole second copy of it (a translated one): the tile that's here opens it
  //   game = a new game's folder, with the file that starts it · '' = none of these, or it can't tell
  const inDir = (f, d) => { const r = path.relative(d, f); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
  async function dropTwin(p, games) {
    const st = fs.statSync(p), dir = st.isDirectory(), base = path.basename(p), pack = !dir && ARCHIVE.test(base), exe = dir ? kit.gameExe(p) : /\.exe$/i.test(base) ? p : '';
    if (!dir && !pack && !exe) return { kind: '' };
    const names = exe === p ? [] : await modNames(p);
    if (names.some((n) => ROM_EXT.test(n) && !/\.md$/i.test(n)) || (!exe && names.some((n) => /\.(mkv|mp4|avi|webm|m4v)$/i.test(n)) && !names.some((n) => /\.(dll|exe|pak)$/i.test(n)))) return { kind: '' }; // a console game, or episodes
    const pc = (games || []).filter((g) => !g.rom), dirs = new Map(), dirOf = async (g) => { if (!dirs.has(g.id)) dirs.set(g.id, await pcGameDir(g).then((r) => r.dir).catch(() => null)); return dirs.get(g.id); };
    const file = (g) => (/\.exe$/i.test(g.target || '') ? g.target : '');
    const here = pc.find((g) => file(g) && (file(g).toLowerCase() === p.toLowerCase() || (dir && inDir(file(g), p)))); if (here) return { kind: 'same', id: here.id };
    let twin = exe && !kit.PLAIN_EXE.test(path.basename(exe)) ? pc.find((g) => file(g) && path.basename(file(g)).toLowerCase() === path.basename(exe).toLowerCase()) : null;
    if (!twin && exe !== p) { const m = await kit.match({ base, names }, pc, { dir: dirOf }); if (m.sure) twin = pc.find((g) => g.id === m.best[0].id); }
    if (exe === p) return twin ? { kind: 'copy', id: twin.id, exe } : { kind: '' };
    const size = dir ? kit.folderSize(p) : st.size;
    if (!twin) return !exe ? { kind: '' } : kit.MOD_NAME.test(base) && size < 1.5e9 ? { kind: 'mod' } : { kind: 'game', exe, small: size < 2e8 };
    const d = await dirOf(twin), whole = d && fs.existsSync(d) ? size >= kit.folderSize(d) * 0.6 : size > 1.5e9;
    if (pack) return whole && names.some((n) => /\.exe$/i.test(n)) ? { kind: 'packed', id: twin.id } : { kind: 'mod', id: twin.id };
    return exe && whole ? { kind: 'copy', id: twin.id, exe } : { kind: 'mod', id: twin.id };
  }
  ipcMain.handle('drop:twin', async (_e, p, games) => { try { const r = await dropTwin(p, games); log('drop: next to your games', path.basename(p), JSON.stringify(r)); return r; } catch (e) { log('drop twin failed', e.message); return { kind: '' }; } });
  // tiles that point at a folder or a packed file: which game each one really is
  ipcMain.handle('games:tidy', async (_e, odd, games) => {
    const out = [];
    for (const o of odd || []) try { if (!fs.existsSync(o.target)) continue; const st = fs.statSync(o.target); if (!st.isDirectory() && !ARCHIVE.test(o.target)) continue; out.push({ id: o.id, arabic: kit.MOD_NAME.test(path.basename(o.target)), r: await dropTwin(o.target, games) }); } catch (e) { log('tidy', o.name, e.message); }
    return out;
  });
  // is this tile on the game itself? (see startOf in modkit.js). Also for a "backup copy" tile that sits next to the game it belongs to
  ipcMain.handle('game:start', async (_e, g) => {
    try {
      let t = g.target || '';
      if (g.rom) { if (!g.noEmu) return { ok: true }; const d = path.dirname(g.rom); if (/^retro project$/i.test(path.basename(path.dirname(d)))) return { ok: true }; const r = mainFiles(listFiles(d)).map(report).find((x) => x && x.file !== g.rom); return r ? { rom: r } : { ok: true }; }
      if (!/^([a-z]:[\\/]|\\\\|\/)/i.test(t)) return { ok: true };
      if (/\.lnk$/i.test(t)) { const l = await ctx.readLnk(t); if (!l?.target || !fs.existsSync(l.target) || l.args) return { ok: true }; t = l.target; if (/\.(exe|bat|cmd)$/i.test(t) && !fs.statSync(t).isDirectory() && kit.startOf(g.name, t, { places: [] }).ok) return { ok: true }; }
      if (/\.(url|rpsa\w+)$/i.test(t)) return { ok: true };
      const r = kit.startOf(g.name, t, { home: HOME }); if (!r.ok) log('game start:', g.name, '|', g.target, '→', JSON.stringify(r)); return r;
    } catch (e) { log('game start failed', g.name, e.message); return { ok: true }; }
  });
  // where each game is, and whether something Arabic sits next to it (two tiles of one game: the translated one is the one to open)
  ipcMain.handle('games:look', async (_e, games) => {
    const out = [];
    for (const g of games || []) { let dir = '', ar = false; try { dir = g.rom ? path.dirname(g.rom) : (await pcGameDir(g)).dir || ''; if (dir && !g.rom) { let left = 1500; (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents) { if (ar || --left < 0) return; if (kit.MOD_NAME.test(x.name)) ar = true; else if (x.isDirectory() && n > 0) w(path.join(d, x.name), n - 1); } })(dir, 2); } } catch {} out.push({ id: g.id, dir, ar }); }
    return out;
  });
  // an anti-cheat next to the game (a mod there can get an online account banned)
  ipcMain.handle('mods:guard', async (_e, info) => {
    if (info.rom) return '';
    try { const { dir } = await pcGameDir(info); if (!dir) return ''; let found = '';
      (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents.slice(0, 300)) { if (found) return; if (/^easyanticheat/i.test(x.name)) found = 'Easy Anti-Cheat'; else if (/^(battleye|beservice|beclient)/i.test(x.name)) found = 'BattlEye'; else if (x.isDirectory() && n > 0) w(path.join(d, x.name), n - 1); } })(dir, 2);
      return found; } catch { return ''; }
  });
  ipcMain.handle('mods:remove', (_e, id) => {
    try { const r = kit.uninstall(MODS, id); if (!r) return { ok: false, gone: true, msg: 'ما لقيت سجل ملفات هالمود' }; log('mod removed', r.mod, r.game, r.back, 'files back,', r.kept, 'left alone'); return { ok: true, msg: r.kept ? `شلت المود. ${r.kept} ملف تغيّر بعده (تحديث أو مود ثاني) فخليته مثل ما هو` : 'شلت المود ورجّعت الملفات الأصلية' }; }
    catch (e) { log('mod remove failed', e.message); return { ok: false, msg: kit.errAr(e) }; }
  });
  ipcMain.handle('mods:sniff', async (_e, p) => {
    try {
      const st = fs.statSync(p); const name = path.basename(p);
      if (/\.(pnach|ips|bps|ups|xdelta|asi|pak|utoc|ucas)$/i.test(name)) return { mod: true, why: 'file' };
      if (/\.(nsp|xci|iso|cso|chd|rvz|wbfs|wua|rpx|cia|3ds|nds|gba|gbc|gb|sfc|smc|nes|n64|z64|v64|gcm|pbp|cue|bin|torrent|lnk|url)$/i.test(name)) return { mod: false };
      if (kit.MOD_NAME.test(name) && (st.isDirectory() || ARCHIVE.test(name) || /\.exe$/i.test(name)) && !(await modNames(p)).some((n) => ROM_EXT.test(n) && !/\.md$/i.test(n))) return { mod: true, why: 'name' }; // "Arabization", "ArabicPatch", "معرّب": the list above only knew "arabic" on its own, so these came in as a second game
      if (/\.exe$/i.test(name)) return { mod: MOD_WORDS.test(name.replace(/\.exe$/i, '')) && !/setup|install/i.test(name) ? true : MOD_WORDS.test(name), why: 'installer' };
      if (!st.isDirectory() && !ARCHIVE.test(name)) return { mod: false };
      const names = await modNames(p);
      if (names.some((n) => ROM_EXT.test(n) && !/\.md$/i.test(n)) && !MOD_WORDS.test(name)) return { mod: false }; // a zipped game, whatever folders are next to it
      if (names.some((n) => MOD_DIRS.test(n) || /^rules\.txt$|\.pnach$|\.pak$|\.asi$|\.ips$/i.test(n))) return { mod: true, why: 'inside' };
      if (MOD_WORDS.test(name)) return { mod: true, why: 'name' };
      // an archive of a game / program (has an .exe and lots of files) is not a mod
      return { mod: false };
    } catch { return { mod: false }; }
  });
  // The folder of a PC port of a Switch game: it has romfs and a language.txt or an *_options.ini (Longshot, Hookshot…)
  function portDir(gameDir, args) {
    const isPort = (d) => { try { return fs.existsSync(path.join(d, 'romfs')) && (fs.existsSync(path.join(d, 'language.txt')) || fs.readdirSync(d).some((f) => /_options\.ini$/i.test(f)) || fs.existsSync(path.join(d, 'mods'))); } catch { return false; } };
    const cands = [...(args || []).filter((a) => /^[a-z]:[\\/]/i.test(a)).map((a) => path.normalize(a)), gameDir];
    try { for (const x of fs.readdirSync(gameDir, { withFileTypes: true })) if (x.isDirectory()) cands.push(path.join(gameDir, x.name)); } catch {}
    return cands.find((d) => fs.existsSync(d) && isPort(d)) || null;
  }
  // Switch-style mods an older version copied loose into such a game's folder: move them to its mods folder (once)
  ipcMain.handle('mods:repair', async (_e, items) => {
    const moved = [];
    for (const it of items || []) {
      try {
        let dir = null, args = [];
        if (/\.lnk$/i.test(it.target || '')) { const l = await ctx.readLnk(it.target); if (!l?.target) continue; dir = path.dirname(l.target); args = [...String(l.args || '').matchAll(/"([^"]+)"|(\S+)/g)].map((x) => x[1] || x[2]); }
        else if (/^[a-z]:\\.*\.exe$/i.test(it.target || '')) dir = path.dirname(it.target);
        if (!dir) continue;
        const port = portDir(dir, args); if (!port) continue;
        for (const x of fs.readdirSync(dir, { withFileTypes: true })) {
          const f = path.join(dir, x.name);
          if (!x.isDirectory() || f === port || /^(mods|romfs|exefs)$/i.test(x.name)) continue;
          if (!fs.existsSync(path.join(f, 'romfs')) && !fs.existsSync(path.join(f, 'exefs'))) continue;
          const to = path.join(port, 'mods', x.name);
          if (fs.existsSync(to)) continue;
          fs.mkdirSync(path.dirname(to), { recursive: true });
          fs.renameSync(f, to); moved.push(x.name); log('mod repaired', x.name, '→', to);
        }
      } catch (e) { log('mod repair failed', it.name, e.message); }
    }
    return moved;
  });
  ipcMain.handle('mods:install', async (_e, info, src) => {
    const tr = kit.tracker(MODS, { mod: path.basename(src), game: info.name || '' });
    const res = await installMod(info, src, tr);
    if (res.ok) { const id = tr.save(); if (id) res.id = id; }
    else if (tr.files.length) { try { tr.undo(); } catch (e) { log('mod roll-back failed', e.message); } }
    return res;
  });
  async function installMod(info, src, tr) {
    let tmp = null, keep = null;
    const copyDir = (from, to) => tr.copyDir(from, to);
    try {
      const modName = path.basename(src).replace(/\.(zip|7z|rar)$/i, '').replace(/[<>:"/\\|?*]/g, '').trim() || 'mod';
      const con = info.rom ? (info.console || classify(info.rom)) : null;
      // a Switch update / DLC dropped on the game
      if (con === 'switch' && /\.(nsp|nsz|xci|xcz)$/i.test(src)) { await importFile(src, false); return { ok: true, msg: 'انحط كتحديث / DLC للعبة، ويشتغل لحاله' }; }
      const u = await unpackMod(src); tmp = u.tmp;
      const inMod = u.dir ? listFiles(u.dir) : [src];
      const pats = inMod.filter((f) => /\.(ips|bps|ups)$/i.test(f));
      if (pats.length && (info.rom || !u.dir)) {
        if (pats.length > 1) return { ok: false, msg: 'المود فيه أكثر من ملف ترقيع. فكّه وأفلت الملف اللي يناسب نسختك' };
        if (!info.rom) return { ok: false, msg: 'هذا ترقيع لألعاب الأجهزة القديمة (مثل سوبر نينتندو)، مو للعبة كمبيوتر' };
        if (ARCHIVE.test(info.rom) || /\.(chd|rvz|cso|nsz|xcz)$/i.test(info.rom)) return { ok: false, msg: 'اللعبة مضغوطة. فكّها أول عشان أقدر أرقّعها' };
        if (fs.statSync(info.rom).size > 512 << 20) return { ok: false, msg: 'اللعبة كبيرة على هالنوع من الترقيع' };
        tr.write(info.rom, kit.patch(fs.readFileSync(info.rom), fs.readFileSync(pats[0])));
        log('mod installed', 'rom patch', path.basename(pats[0])); return { ok: true, msg: 'رقّعت اللعبة. النسخة الأصلية محفوظة' };
      }
      const pn = inMod.filter((f) => /\.pnach$/i.test(f));
      if (pn.length && con === 'ps2') {
        for (const f of pn) tr.copy(f, path.join(HOME, 'Documents', 'PCSX2', 'patches', path.basename(f)));
        log('mod installed', 'pnach', modName); return { ok: true, msg: 'انحط في باتشات PCSX2. فعّله من خصائص اللعبة ← Patches' };
      }
      if (!u.dir) { // one loose file
        if (/\.xdelta3?$/i.test(src)) return { ok: false, msg: 'ترقيع xdelta ما أدعمه للحين. دوّر على نسخة BPS أو IPS منه' };
        if (!info.rom && /\.exe$/i.test(src)) { require('electron').shell.openPath(src); log('mod installed', 'installer', path.basename(src)); return { ok: true, msg: 'هذا مثبّت: فتحته لك، كمّل خطواته واختر مجلد اللعبة.' }; }
      }
      const dir = u.dir || path.dirname(src);
      if (con === 'switch') {
        const inside = findDirs(dir, (n) => /^0100[0-9a-f]{12}$/i.test(n)).map((d) => path.basename(d)); // the mod's own folder often carries the game's id
        const tid = romTid(info.rom) || (/0100[0-9a-f]{12}/i.exec(path.basename(src)) || [])[0] || (inside.length === 1 ? inside[0] : '');
        if (!tid) return { ok: false, msg: 'ما عرفت رقم اللعبة. تأكد إن مفاتيح السويتش (prod.keys) محطوطة، أو إن اسم الملف فيه الرقم بين قوسين [0100…]' };
        const parts = findDirs(dir, (n) => /^(romfs|exefs)$/i.test(n));
        if (!parts.length) return { ok: false, msg: 'ما لقيت داخل المود مجلد romfs أو exefs (هذا شكل مودات السويتش)' };
        const targets = [path.join(RYU, 'mods', 'contents', tid.toLowerCase(), modName), ...yuzuHomes().map((h) => path.join(h, 'load', tid.toUpperCase(), modName))];
        for (const t of targets) for (const p of parts) copyDir(p, path.join(t, path.basename(p).toLowerCase()));
        log('mod installed', 'switch', modName, tid);
        return { ok: true, msg: `انحط المود "${modName}" للعبة، ويشتغل تلقائي أول ما تفتحها` };
      }
      if (con === '3ds') {
        const tid = threeDsTid(info.rom) || path.basename(findDirs(dir, (n) => /^000400[0-9a-f]{10}$/i.test(n))[0] || '');
        const parts = findDirs(dir, (n) => /^(romfs|exefs)$/i.test(n));
        if (!tid) return { ok: false, msg: 'ما عرفت رقم اللعبة من ملفها' };
        if (!parts.length) return { ok: false, msg: 'ما لقيت داخل المود مجلد romfs أو exefs (هذا شكل مودات 3DS)' };
        const az = emuExe('azahar'), user = az && fs.existsSync(path.join(path.dirname(az), 'user')) ? path.join(path.dirname(az), 'user') : path.join(process.env.APPDATA || '', 'Azahar');
        for (const p of parts) copyDir(p, path.join(user, 'load', 'mods', tid.toUpperCase(), path.basename(p).toLowerCase()));
        log('mod installed', '3ds', modName, tid);
        return { ok: true, msg: `انحط المود "${modName}"، ويشتغل أول ما تفتح اللعبة` };
      }
      if (con === 'wiiu') {
        const packs = findDirs(dir, (_n, f) => fs.existsSync(path.join(f, 'rules.txt')));
        const cemu = emuExe('cemu'); if (!cemu) return { ok: false, msg: 'Cemu مو مثبت' };
        if (!packs.length) return { ok: false, msg: 'هذا مو graphic pack (ما فيه rules.txt)' };
        for (const p of packs) copyDir(p, path.join(path.dirname(cemu), 'graphicPacks', 'SilverBullet', path.basename(p)));
        log('mod installed', 'wiiu', modName);
        return { ok: true, msg: 'انحط في graphic packs. فعّله مرة من Cemu ← Options ← Graphic packs.' };
      }
      if (con === 'gc' || con === 'wii') {
        const dol = emuExe('dolphin'); if (!dol) return { ok: false, msg: 'Dolphin مو مثبت' };
        const id = discId(info.rom);
        const named = findDirs(dir, (n) => /^[A-Z0-9]{6}$/.test(n) || (id && n.toUpperCase().startsWith(id.slice(0, 3))));
        const dest = path.join(dolphinUserDir(dol), 'Load', 'Textures');
        if (named.length) for (const n of named) copyDir(n, path.join(dest, path.basename(n)));
        else if (id) copyDir(dir, path.join(dest, id));
        else return { ok: false, msg: 'ما عرفت رقم اللعبة عشان أحط التكستشرات' };
        log('mod installed', 'dolphin textures', modName);
        return { ok: true, msg: 'انحطت التكستشرات. تأكد إن "Load Custom Textures" مفعّل في Dolphin ← Graphics ← Advanced.' };
      }
      if (con === 'ps2' || con === 'psp') {
        const re = /^(SLUS|SLES|SCUS|SCES|SLPS|SLPM|SCPS|SLKA|ULUS|ULES|UCUS|UCES|ULJM|ULJS|NPUH|NPEH)[-_]?\d{5}$/i;
        const named = findDirs(dir, (n) => re.test(n));
        if (!named.length) return { ok: false, msg: 'ما لقيت مجلد باسم رقم اللعبة (مثل SLUS-21050) داخل الملف' };
        const dest = con === 'ps2' ? path.join(HOME, 'Documents', 'PCSX2', 'textures') : path.join(HOME, 'Documents', 'PPSSPP', 'PSP', 'TEXTURES');
        for (const n of named) copyDir(n, path.join(dest, path.basename(n)));
        log('mod installed', con + ' textures', modName);
        return { ok: true, msg: 'انحطت التكستشرات في مكانها.' };
      }
      if (info.rom) return { ok: false, msg: 'ما أعرف وين تنحط مودات هالجهاز للحين' };
      // PC game: into its own folder (what gets overwritten is backed up first)
      if (/^[a-z]:\\/i.test(info.target || '') && !fs.existsSync(info.target)) return { ok: false, msg: `ما ركبته: اللعبة مو موجودة بمكانها (${path.basename(info.target)} انحذف أو انتقل). عدّل مسار اللعبة من بطاقتها وجرب مرة ثانية.` };
      const { dir: gameDir, args: lnkArgs } = await pcGameDir(info);
      if (!gameDir || !fs.existsSync(gameDir)) return { ok: false, msg: 'ما ركبته: ما لقيت مجلد اللعبة (هل هي لعبة كمبيوتر مثبتة؟)' };
      // A Switch-style mod (romfs / exefs) on a PC port of a Switch game (Longshot, Hookshot, NX2navi…): it goes in the port's mods folder
      const swParts = u.dir ? findDirs(u.dir, (n) => /^(romfs|exefs)$/i.test(n)) : [];
      if (swParts.length) {
        const port = portDir(gameDir, [...String(lnkArgs || '').matchAll(/"([^"]+)"|(\S+)/g)].map((x) => x[1] || x[2]).concat(info.args || []));
        if (!port) return { ok: false, msg: 'هذا مود سويتش (romfs/exefs)، وما لقيت مجلد mods للعبة. حطه في مجلد mods حق اللعبة يدوي.' };
        const modsDir = path.join(port, 'mods');
        const roots = [...new Set(swParts.map((p) => path.dirname(p)))];
        const names = [];
        for (const r of roots) { const nm = r === u.dir ? modName : path.basename(r); copyDir(r, path.join(modsDir, nm)); names.push(nm); }
        // a mod that asks for the game in English (language.txt): set it
        const notes = listFiles(u.dir).filter((f) => /\.(txt|md)$/i.test(f)).map((f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }).join('\n');
        const lang = path.join(port, 'language.txt');
        if (/language\.txt/i.test(notes) && /en-US/.test(notes) && fs.existsSync(lang)) {
          const t = fs.readFileSync(lang, 'utf8'); const lines = t.split(/\r?\n/); const i = lines.findIndex((l) => l.trim() && !l.trim().startsWith('#'));
          if (i >= 0 && lines[i].trim() !== 'en-US') { lines[i] = 'en-US'; tr.write(lang, lines.join(t.includes('\r\n') ? '\r\n' : '\n')); }
        }
        log('mod installed', 'switch port', names.join(', '), '→', modsDir);
        return { ok: true, msg: `انحط "${names.join('، ')}" في مجلد mods حق اللعبة، ويشتغل أول ما تفتحها` };
      }
      // where things go in a PC game: Unreal .pak → Content/Paks/~mods, .asi → next to the game (or scripts), BepInEx plugins → BepInEx/plugins
      const findUnder = (root, test, depth = 4) => { let hit = null; (function w(d, n) { if (hit) return; let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of ents) { if (!x.isDirectory()) continue; const f = path.join(d, x.name); if (test(x.name, f)) { hit = f; return; } if (n > 0) w(f, n - 1); } })(root, depth); return hit; };
      const files0 = u.dir ? listFiles(u.dir) : [src];
      const backupCopy = (from, to) => tr.copy(from, to);
      const paks = files0.filter((f) => /\.(pak|utoc|ucas|sig)$/i.test(f));
      if (paks.length && paks.length === files0.filter((f) => !/\.(txt|md|png|jpe?g|url|nfo)$/i.test(f)).length) {
        const pd = findUnder(gameDir, (n, f) => /^paks$/i.test(n) && /content/i.test(path.dirname(f)), 5);
        if (!pd) return { ok: false, msg: 'ما ركبته: المود ملفات .pak (لعبة Unreal) وما لقيت مجلد Content/Paks داخل مجلد اللعبة' };
        for (const f of paks) backupCopy(f, path.join(pd, '~mods', path.basename(f)));
        log('mod installed', 'pc paks', modName, paks.length); return { ok: true, msg: `انحط ${paks.length} ملف pak في مجلد مودات اللعبة (~mods)` };
      }
      const asis = files0.filter((f) => /\.asi$/i.test(f));
      if (asis.length) {
        const loader = files0.find((f) => /[\\/](dinput8|winmm|version|dsound|xlive|vorbisfile)\.dll$/i.test(f)); // it brings its own loader: that one has to sit next to the game
        const sd = !loader && fs.existsSync(path.join(gameDir, 'scripts')) ? path.join(gameDir, 'scripts') : gameDir;
        const from = path.dirname(loader || asis[0]); // folders inside the mod keep their shape
        for (const f of files0.filter((x) => !/\.(txt|md|url|nfo)$/i.test(x))) { const rel = path.relative(from, f); backupCopy(f, path.join(sd, rel.startsWith('..') ? path.basename(f) : rel)); }
        const hasLoader = fs.readdirSync(gameDir).some((x) => /^(dinput8|winmm|version|dsound|xlive|vorbisfile)\.dll$/i.test(x));
        log('mod installed', 'pc asi', modName);
        return { ok: true, msg: hasLoader ? 'انحط مود .asi جنب اللعبة.' : 'انحط مود .asi، بس هالنوع يحتاج "ASI Loader" (ملف dinput8.dll) جنب اللعبة، وما لقيته. نزّله وحطه وبيشتغل.' };
      }
      if (!u.dir) { // a single file goes in only when the game already has one with that name (that's what a fix / translation file replaces)
        const same = (function find(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; } for (const x of ents) { const f = path.join(d, x.name); if (!x.isDirectory() && x.name.toLowerCase() === path.basename(src).toLowerCase()) return f; } if (n > 0) for (const x of ents) if (x.isDirectory()) { const r = find(path.join(d, x.name), n - 1); if (r) return r; } return null; })(gameDir, 3);
        if (!same) return { ok: false, msg: `ما ركبته: ما لقيت داخل مجلد اللعبة ملف اسمه ${path.basename(src)} يتبدّل، فما أعرف وين مكانه. شوف تعليمات المود.` };
        backupCopy(src, same); log('mod installed', 'pc file', path.basename(src)); return { ok: true, msg: `تبدّل ${path.basename(src)} داخل اللعبة. القديم محفوظ` };
      }
      // mod loaders and what goes in them: BepInEx / MelonLoader themselves go next to the game; a plugin goes in the loader's folder
      const LOADER = /^(bepinex|melonloader|winhttp\.dll|doorstop_config\.ini|dinput8\.dll|dxgi\.dll|d3d11\.dll|reshade-shaders|reframework)$/i;
      const loaderRoot = (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; } if (ents.some((x) => LOADER.test(x.name))) return d; if (n > 0) for (const x of ents) if (x.isDirectory()) { const r = w(path.join(d, x.name), n - 1); if (r) return r; } return null; })(dir, 2);
      const docs = (f) => /^(readme|license|licence|credits|changelog|manifest\.json|icon\.png)/i.test(path.basename(f));
      if (loaderRoot) {
        let k = 0; for (const f of listFiles(loaderRoot)) { if (docs(f) && path.dirname(f) === loaderRoot) continue; backupCopy(f, path.join(gameDir, path.relative(loaderRoot, f))); k++; }
        log('mod installed', 'pc loader', modName, k); return { ok: true, msg: `انحط (${k} ملف) جنب اللعبة، ويشتغل معها` };
      }
      const dlls = files0.filter((f) => /\.dll$/i.test(f));
      const plug = fs.existsSync(path.join(gameDir, 'BepInEx')) ? path.join(gameDir, 'BepInEx', 'plugins', modName) : fs.existsSync(path.join(gameDir, 'MelonLoader')) ? path.join(gameDir, 'Mods') : '';
      if (dlls.length && plug && !fs.readdirSync(gameDir).some((x) => files0.some((f) => path.basename(f).toLowerCase() === x.toLowerCase() && !docs(f)))) {
        const from = path.dirname(dlls.sort((a, b) => a.split(path.sep).length - b.split(path.sep).length)[0]);
        for (const f of listFiles(from)) if (!docs(f)) backupCopy(f, path.join(plug, path.relative(from, f)));
        log('mod installed', 'pc plugin', modName); return { ok: true, msg: `انحط المود "${modName}" مع إضافات اللعبة` };
      }
      const installer = listFiles(dir).find((f) => /(setup|install|patch|arabic|تعريب).*\.exe$/i.test(path.basename(f)));
      // archives often wrap everything in one extra folder: line the mod up with the game folder by the names they share
      const gameNames = new Set(fs.readdirSync(gameDir).map((x) => x.toLowerCase()));
      let root = null, best = 0;
      (function w(d, n) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } const score = ents.filter((x) => gameNames.has(x.name.toLowerCase())).length; if (score > best) { best = score; root = d; } if (n > 0) for (const x of ents) if (x.isDirectory()) w(path.join(d, x.name), n - 1); })(dir, 3);
      if (!root || !best) {
        if (installer) { keep = tmp; tmp = null; require('electron').shell.openPath(installer); // its files stay while it runs (they used to be deleted under it the moment it opened)
          log('mod installed', 'installer', path.basename(installer)); return { ok: true, msg: 'فيه برنامج تثبيت داخل المود، فتحته لك: كمّل خطواته واختر مجلد اللعبة. (ما أقدر أتأكد إنه ركب إلا إذا كمّلته)' }; }
        return { ok: false, msg: 'ما ركبته: ملفات المود ما تشبه ملفات اللعبة (ولا مجلد ولا ملف بنفس الأسماء)، فما أعرف وين مكانها. اقرأ تعليمات المود أو جرّب لعبة ثانية.' };
      }
      let n = 0;
      for (const f of listFiles(root)) { if (/^(readme|license|licence|credits)/i.test(path.basename(f)) && path.dirname(f) === root) continue; backupCopy(f, path.join(gameDir, path.relative(root, f))); n++; }
      log('mod installed', 'pc', modName, n, 'files (lined up by', best, 'names)');
      return { ok: true, msg: `انحط (${n} ملف) في مكانها داخل مجلد اللعبة. القديم محفوظ` };
    } catch (err) { log('mod install failed', err.message); return { ok: false, msg: kit.errAr(err) }; }
    finally { if (tmp) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} if (keep) setTimeout(() => fs.rm(keep, { recursive: true, force: true }, () => {}), 2 * 3600e3); }
  }
  // ---------- RetroArch cores (small, fetched the first time a console needs one) ----------
  async function core(name) {
    const ra = emuExe('retroarch'); if (!ra) return null;
    const dll = path.join(path.dirname(ra), 'cores', `${name}_libretro.dll`);
    if (fs.existsSync(dll)) return dll;
    const zip = path.join(app.getPath('temp'), `preview-${name}.zip`);
    await download(`https://buildbot.libretro.com/nightly/windows/x86_64/latest/${name}_libretro.dll.zip`, zip, () => {});
    fs.mkdirSync(path.dirname(dll), { recursive: true });
    const r = await run('tar', ['-xf', zip, '-C', path.dirname(dll)]);
    try { fs.unlinkSync(zip); } catch {}
    if (r.code !== 0 || !fs.existsSync(dll)) throw new Error('core ' + name);
    log('retroarch core ready', name);
    return dll;
  }

  // ---------- Launch ----------
// Retro Project hides the files of its games by renaming them: "game.iso" → "game.rpsaiso", "game.exe" → "game.rpsaexe"
  // (it puts the real name back only while it runs the game). When the real name is missing, give it back the same way:
  // a link to the same file (no extra space, the original isn't touched). A .cue / .gdi / .m3u also gets its track files back.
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
  async function launchRom(e, itemId, rom, con, emuPref) {
    try {
      rom = retroUnhide(rom);
      if (!fs.existsSync(rom)) { const alt = rom.replace(/( \(\d+\))+(\.[^.]+)$/, '$2'); if (alt !== rom && fs.existsSync(alt)) { log('launch: using', path.basename(alt), 'instead of the removed copy'); rom = alt; } } // the extra copy was tidied away: play the one that stayed
      if (!fs.existsSync(rom)) return 'ملف اللعبة مو موجود: ' + rom;
      con = con || classify(rom);
      const c = CONSOLES[con];
      if (!c) return 'ما عرفت هذي اللعبة لأي جهاز';
      if (c.core) {
        const ra = emuExe('retroarch');
        if (!ra) return 'RetroArch مو مثبت. حمّله من إعدادات المحاكيات.';
        let dll;
        try { dll = await core(c.core); } catch { if (c.coreAlt) dll = await core(c.coreAlt); else throw new Error('ما قدرت أحمّل نواة ' + c.core); }
        applyLayout(rom, con, ra, dll);
        trackSpawn(e, ra, ['-L', dll, '-f', rom], itemId);
        return '';
      }
      let exe = emuExe(c.emu), args = c.args;
      if (con === 'switch' && emuPref && YUZU_FAMILY.includes(emuPref) && emuExe(emuPref)) { exe = emuExe(emuPref); args = ['-f', '-g', '{rom}']; } // you picked another Switch emulator for this game
      if (con === 'switch' && exe && /ryujinx/i.test(path.basename(exe))) { // games that crashed the graphics card in Vulkan start in OpenGL
        const tid = ((/\[(0100[0-9a-f]{12})\]/i.exec(path.basename(rom)) || [])[1] || '').toLowerCase();
        let cmp = {}; try { cmp = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'switch-compat.json'), 'utf8')); } catch {}
        if (tid && cmp[tid] === 'opengl') args = ['--graphics-backend', 'OpenGl', ...args];
      }
      if (con === 'switch' && !exe) {
        for (const id of YUZU_FAMILY) { const x = emuExe(id); if (x) { exe = x; args = ['-f', '-g', '{rom}']; break; } }
      }
      if (!exe) return `محاكي ${c.label} مو مثبت. حمّله من إعدادات المحاكيات.`;
      prepare(c.emu);
      await tune(c.emu);
      padsReady(exe);
      applyLayout(rom, con, exe, null);
      if (c.keys) {
        addAutoloadDir();
        // newest update for this game picked in Ryujinx's own list (in case its auto-load folder isn't read yet)
        try {
          const tid = (/\[(0100[0-9a-f]{12})\]/i.exec(path.basename(rom)) || [])[1];
          if (tid && /ryujinx/i.test(path.basename(exe || ''))) {
            const upd = (fs.existsSync(SW_EXTRA) ? fs.readdirSync(SW_EXTRA) : []).filter((n) => new RegExp(`\\[${tid.slice(0, 13)}800\\]`, 'i').test(n)).map((n) => ({ f: path.join(SW_EXTRA, n), v: Number((/\[v(\d+)\]/i.exec(n) || [])[1] || 0) })).sort((a, b) => b.v - a.v);
            if (upd.length) { const d = path.join(RYU, 'games', tid.toLowerCase()); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'updates.json'), JSON.stringify({ selected: upd[0].f, paths: upd.map((x) => x.f) }, null, 2)); }
          }
        } catch (err) { log('switch update list', err.message); }
        if (!placeSwitchKeys()) { shell().openPath((ctx.extraBios || []).find((d) => fs.existsSync(d)) || BIOS); return 'السويتش يحتاج ملف prod.keys من جهازك. فتحت لك مجلد BIOS: حطه فيه وشغّل اللعبة مرة ثانية.'; }
        if (!/ryujinx/i.test(path.basename(exe))) await installSwitchFirmware(); // a yuzu-style emulator found later gets the firmware too
        const yuzuOk = !/ryujinx/i.test(path.basename(exe)) && yuzuHomes().some((h) => { try { return fs.readdirSync(path.join(h, 'nand', 'system', 'Contents', 'registered')).length > 10; } catch { return false; } });
        if (!switchFirmware() && !yuzuOk) { trackSpawn(e, exe, [], itemId); return 'باقي خطوة وحدة: فتحت لك Ryujinx، اختر من فوق Tools ← Install Firmware ← Install a firmware from XCI or ZIP، واختر ملف الفيرموير حقك. بعدها شغّل اللعبة.'; }
      }
      if (c.bios) await unpackBios();
      if (c.bios && !placeBios(c.bios)) {
        shell().openPath((ctx.extraBios || []).find((d) => fs.existsSync(d)) || BIOS);
        return `${c.label} يحتاج ملف BIOS من جهازك (${c.bios === 'ps2' ? '٤ ميقا' : '٥١٢ كيلو'}). فتحت لك مجلد BIOS: حط الملف فيه، حتى لو مضغوط، وشغّل اللعبة مرة ثانية.`;
      }
      trackSpawn(e, exe, args.map((a) => (a === '{rom}' ? rom : a)), itemId);
      return '';
    } catch (err) { log('rom launch failed', err.message); return String(err.message || err); }
  }
  ipcMain.handle('rom:launch', async (e, itemId, rom, con, emuPref) => { const r = await launchRom(e, itemId, rom, con, emuPref); log('launch', path.basename(rom), '->', r || 'started'); return r; });
  const shell = () => require('electron').shell;

  // ---------- Importing: Downloads + the Games folder ----------
  const seen = new Map(); // file -> last size (to wait until a download finishes)
  const busy = new Set();
  // A Switch game named only with numbers (Retro Project): its title id from inside the file, then its name from nlib.cc.
  // NSP: the ticket's name is the title id. XCI: the game's main NCA header, decrypted with header_key from prod.keys.
  const swNames = (() => { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'switch-names.json'), 'utf8')); } catch { return {}; } })();
  const swAsked = new Set();
  // AES-128-XTS by hand (Electron's crypto has no XTS): AES-ECB per 16-byte block, the tweak doubled in GF(2^128) each block
  function xtsDecrypt(key, iv, data) {
    const ecb = (k, enc) => { const c = (enc ? crypto.createCipheriv : crypto.createDecipheriv)('aes-128-ecb', k, null); c.setAutoPadding(false); return c; };
    const t = Buffer.concat([ecb(key.subarray(16, 32), true).update(iv)]);
    const out = Buffer.alloc(data.length), dk = key.subarray(0, 16);
    for (let o = 0; o < data.length; o += 16) {
      const blk = Buffer.alloc(16); for (let i = 0; i < 16; i++) blk[i] = data[o + i] ^ t[i];
      const p = ecb(dk, false).update(blk);
      for (let i = 0; i < 16; i++) out[o + i] = p[i] ^ t[i];
      let carry = 0; for (let i = 0; i < 16; i++) { const nc = t[i] >> 7; t[i] = ((t[i] << 1) | carry) & 0xff; carry = nc; } if (carry) t[0] ^= 0x87;
    }
    return out;
  }
  function switchTitleId(file) {
    let fd; try {
      fd = fs.openSync(file, 'r');
      const rd = (pos, len) => readAt(fd, pos, len);
      const pfs = (base, entrySize) => { // PFS0 (NSP) or HFS0 (XCI partitions): list of { name, off, size } with absolute offsets
        const h = rd(base, 16); const n = h.readUInt32LE(4), strSize = h.readUInt32LE(8);
        const ents = rd(base + 16, n * entrySize), strs = rd(base + 16 + n * entrySize, strSize), data = base + 16 + n * entrySize + strSize;
        const out = [];
        for (let i = 0; i < n; i++) { const e = i * entrySize; const nameOff = ents.readUInt32LE(e + 16); out.push({ name: strs.toString('utf8', nameOff, strs.indexOf(0, nameOff)), off: data + Number(ents.readBigUInt64LE(e)), size: Number(ents.readBigUInt64LE(e + 8)) }); }
        return out;
      };
      let ncas = [];
      if (rd(0, 4).toString('latin1') === 'PFS0') {
        const list = pfs(0, 24);
        const tik = list.find((x) => /^[0-9a-f]{32}\.tik$/i.test(x.name));
        if (tik) return tik.name.slice(0, 16).toUpperCase();
        ncas = list.filter((x) => /\.nca$/i.test(x.name));
      } else if (rd(0x100, 4).toString('latin1') === 'HEAD') {
        const root = Number(rd(0x130, 8).readBigUInt64LE(0));
        const secure = pfs(root, 0x40).find((x) => x.name === 'secure');
        if (secure) ncas = pfs(secure.off, 0x40).filter((x) => /\.nca$/i.test(x.name));
      }
      const big = ncas.sort((a, b) => b.size - a.size)[0];
      if (!big) return null;
      const keysTxt = [path.join(RYU, 'system', 'prod.keys')].map((f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }).join('\n');
      const hk = /^\s*header_key\s*=\s*([0-9a-f]{64})/im.exec(keysTxt)?.[1];
      if (!hk) return null;
      const enc = rd(big.off, 0x400), key = Buffer.from(hk, 'hex'), dec = Buffer.alloc(0x400);
      for (let sec = 0; sec < 2; sec++) { // AES-XTS, Nintendo's tweak is the sector number big-endian
        const iv = Buffer.alloc(16); iv.writeBigUInt64BE(BigInt(sec), 8);
        xtsDecrypt(key, iv, enc.subarray(sec * 0x200, sec * 0x200 + 0x200)).copy(dec, sec * 0x200);
      }
      if (!/^NCA[0-3]$/.test(dec.toString('latin1', 0x200, 0x204))) return null;
      return dec.readBigUInt64LE(0x210).toString(16).padStart(16, '0').toUpperCase();
    } catch (e) { log('switch title id failed', path.basename(file), e.message); return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  }
  function switchName(file) {
    let tid = switchTitleId(file);
    if (!tid) return null;
    tid = tid.replace(/[0-9A-F]{3}$/, (x) => (parseInt(x, 16) & 0x000).toString(16).padStart(3, '0')).toUpperCase(); // an update / DLC id → its game
    if (swNames[tid]) return swNames[tid];
    if (!swAsked.has(tid)) {
      swAsked.add(tid);
      net.fetch(`https://api.nlib.cc/nx/${tid}`, { signal: AbortSignal.timeout(15000) }).then((r) => r.json()).then((j) => {
        if (!j?.name) return;
        swNames[tid] = String(j.name).replace(/[™®©]/g, '').trim();
        try { fs.writeFileSync(path.join(app.getPath('userData'), 'switch-names.json'), JSON.stringify(swNames)); } catch {}
        log('switch name', path.basename(file), tid, swNames[tid]);
        send('rom:renamed', { file, name: swNames[tid] });
      }).catch((e) => log('switch name lookup failed', tid, e.message));
    }
    return null;
  }
  // A game saved under a number: Retro Project's own record of it, else what the file says about itself
  const retro = retroNames({ appData: app.getPath('appData'), userData: app.getPath('userData'), log });
  const nameFor = (file, con) => retro.of(file)?.name || discTitle(file, con) || (con === 'switch' ? switchName(file) : null);
  ipcMain.handle('game:realname', (_e, file) => {
    file = String(file || ''); if (!file) return null;
    const r = retro.of(file); if (r) return r;
    let con = null; try { if (fs.statSync(file).isFile()) con = classify(file); } catch {}
    const name = (con && nameFor(file, con)) || retro.guess(file); return name && !NUMBER.test(name) ? { name } : null;
  });
  // a Wii U game's title, from its meta.xml ("THE LEGEND OF ZELDA\nThe Wind Waker HD")
  function wiiuMeta(file) { try { return fs.readFileSync(path.resolve(file, '..', '..', 'meta', 'meta.xml'), 'utf8'); } catch { return ''; } }
  const wiiuName = (file) => (/<longname_en[^>]*>([^<]+)</i.exec(wiiuMeta(file))?.[1] || '').replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/[™®]/g, '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
  const wiiuExtra = (file) => /<title_id[^>]*>\s*0005000[ce]/i.test(wiiuMeta(file)); // an update or a DLC, not a game
  function report(file) {
    const con = classify(file);
    if (!con || !CONSOLES[con]) return null;
    const c = CONSOLES[con];
    let raw = path.basename(file).replace(/\.[^.]+$/, '');
    if (NUMBER.test(raw)) raw = nameFor(file, con) || raw; // "02602.iso" → the game's real name
    if (isRpx(file)) raw = retro.of(file)?.name || wiiuName(file) || path.basename(path.resolve(file, '..', '..'));
    if (con === 'ps3') raw = (sfoTitle(path.resolve(file, '..', '..', 'PARAM.SFO')) || '').replace(/\s+v?\d\.\d\d$/, '') || path.basename(path.resolve(file, '..', '..', '..')); // its name from PARAM.SFO
    return { file, console: con, label: c.label, thumbs: c.thumbs, raw };
  }
  // A disc named only with numbers (packs like Retro Project do that): read its serial (SLUS-20946…) and look it up
  // in the game list PCSX2 / DuckStation ship with
  const titleMemo = new Map(), discLists = {};
  const discIndex = (con) => { // the emulator's own list of games by serial
    if (discLists[con]) return discLists[con];
    const [id, f] = con === 'ps2' ? ['pcsx2', 'GameIndex.yaml'] : ['duckstation', 'gamedb.yaml'], dirs = [emuExe(id)].filter(Boolean).map((x) => path.dirname(x)).concat(RETRO_ROOTS.map((r) => path.join(r, 'Playnite', 'Emulators', con === 'ps2' ? 'PCSX2' : 'DuckStation')));
    for (const d of dirs) try { const t = fs.readFileSync(path.join(d, 'resources', f), 'utf8').replace(/\r/g, ''); if (t) { setTimeout(() => { delete discLists[con]; }, 60000); return (discLists[con] = t); } } catch {} // (a few megabytes: not kept in memory)
    return '';
  };
  function discSerial(file) {
    let fd; try {
      fd = fs.openSync(file, 'r');
      const chd = /\.(rpsa)?chd$/i.test(file) ? readChd(fd) : null; if (!chd && /chd$/i.test(file)) return null;
      // plain 2048-byte sectors (most .iso), or raw 2352-byte CD sectors (data 24 bytes in for mode 2, 16 for mode 1)
      for (const [ss, off] of [[2048, 0], [2352, 24], [2352, 16]]) {
        if (chd && chd.ss !== ss) continue;
        const sec = (n, len) => { if (chd) { const parts = []; for (let i = 0; i * 2048 < len; i++) parts.push(chd.read(n + i).subarray(off, off + 2048)); return Buffer.concat(parts).subarray(0, len); } if (ss === 2048) return readAt(fd, n * 2048, len); const parts = []; for (let i = 0; i * 2048 < len; i++) parts.push(readAt(fd, (n + i) * ss + off, 2048)); return Buffer.concat(parts).subarray(0, len); };
        const pvd = sec(16, 2048);
        if (pvd.toString('latin1', 1, 6) !== 'CD001') continue;
        const lba = pvd.readUInt32LE(156 + 2), len = pvd.readUInt32LE(156 + 10);
        const dir = sec(lba, Math.min(len, 65536));
        for (let o = 0; o < dir.length;) {
          const rl = dir[o]; if (!rl) { o = (Math.floor(o / 2048) + 1) * 2048; continue; }
          const nl = dir[o + 32], name = dir.toString('latin1', o + 33, o + 33 + nl);
          if (/^SYSTEM\.CNF/i.test(name)) {
            const at = dir.readUInt32LE(o + 2), sz = dir.readUInt32LE(o + 10);
            const txt = sec(at, Math.min(sz, 4096)).toString('latin1');
            const m = /(?:BOOT2?)\s*=\s*cdrom0?:\\*(?:[^\r\n;]*\\)?([A-Z]{4})[_-](\d{3})\.?(\d{2})/i.exec(txt);
            return m ? `${m[1].toUpperCase()}-${m[2]}${m[3]}` : null;
          }
          o += rl;
        }
        return null;
      }
    } catch (e) { log('disc serial failed', path.basename(file), e.message); } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
    return null;
  }
  function discTitle(file, con) {
    if (titleMemo.has(file)) return titleMemo.get(file);
    let name = null;
    try {
      if (con === 'ps2' || con === 'ps1') {
        const main = /\.cue$/i.test(file) ? path.join(path.dirname(file), /FILE\s+"([^"]+)"/i.exec(fs.readFileSync(file, 'utf8'))?.[1] || '') : file, serial = discSerial(main);
        if (serial) {
          const m = new RegExp(`^${serial}:\\s*\\n\\s*name:\\s*(?:"((?:[^"\\\\]|\\\\.)+)"|([^\\n]+))`, 'm').exec(discIndex(con));
          name = m ? (m[1] || m[2]).replace(/\\(.)/g, '$1').trim() : null;
          log('disc name', path.basename(file), serial, name || '(not in the list)');
        }
      } else if (/\.(iso|gcm|rvz|wia|wbfs|ciso)$/i.test(file) && (con === 'gc' || con === 'wii')) { // the disc's first bytes carry its title
        const fd = fs.openSync(file, 'r'); try { const at = /\.(rvz|wia)$/i.test(file) ? 0x58 : /\.wbfs$/i.test(file) ? 0x200 : /\.ciso$/i.test(file) ? 0x8000 : 0, t = readAt(fd, at, 0x80); if (t.readUInt32BE(0x1C) === 0xC2339F3D || t.readUInt32BE(0x18) === 0x5D1C9EA3) name = t.toString('latin1', 0x20, 0x60).replace(/\0[\s\S]*$/, '').trim() || null; } finally { fs.closeSync(fd); }
      } else if (con === 'nds') { // its menu title, in English ("Game\nMaker")
        const fd = fs.openSync(file, 'r'); try { const at = readAt(fd, 0x68, 4).readUInt32LE(0); if (at) { const l = readAt(fd, at + 0x340, 0x100).toString('utf16le').replace(/\0[\s\S]*$/, '').split('\n').map((x) => x.trim()).filter(Boolean); name = (l.length > 2 ? l.slice(0, -1).join(' ') : l[0]) || null; } } finally { fs.closeSync(fd); }
      } else if (con === 'psp' && /\.iso$/i.test(file)) { // PARAM.SFO, near the start
        const fd = fs.openSync(file, 'r'); try { const b = readAt(fd, 0, 8 << 20), i = b.indexOf(Buffer.from([0, 0x50, 0x53, 0x46, 1, 1, 0, 0])); if (i >= 0) name = sfoTitle(b.subarray(i, i + 4096)); } finally { fs.closeSync(fd); }
      }
    } catch (e) { log('disc name failed', e.message); }
    if (name) titleMemo.set(file, name); // (nothing found: asked again next time, the emulator may come later)
    return name;
  }
  function uniq(p) { let q = p, i = 2; while (fs.existsSync(q)) { q = p.replace(/(\.[^.\\/]+)?$/, ` (${i++})$1`); } return q; }
  async function listArchive(file) {
    if (/\.zip$/i.test(file)) { try { return kit.zipList(file).map((x) => x.name); } catch {} }
    const r = /\.7z$/i.test(file)
      ? await runOut(await sevenZip(), ['l', '-ba', '-slt', file])
      : await runOut('tar', ['-tf', file]);
    if (/\.7z$/i.test(file)) return [...r.matchAll(/^Path = (.+)$/gm)].map((m) => m[1].trim());
    return r.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  }
  function runOut(cmd, args) {
    return new Promise((resolve) => {
      const p = require('child_process').spawn(cmd, args, { windowsHide: true });
      let out = '';
      p.stdout.on('data', (d) => { out += d; });
      p.on('error', () => resolve(''));
      p.on('exit', () => resolve(out));
    });
  }
  // BIOS files found among the games: to the BIOS folder, and on to their emulators
  function bringBios(files, dir) {
    let n = 0; try { fs.mkdirSync(dir, { recursive: true }); } catch {}
    for (const f of files) {
      const to = path.join(dir, path.basename(f)); if (fs.existsSync(to)) continue;
      try { try { fs.renameSync(f, to); } catch { fs.copyFileSync(f, to); fs.unlinkSync(f); } n++; } catch (e) { log('bios move failed', path.basename(f), e.message); }
    }
    if (n) { log('bios: not games, moved to the BIOS folder:', n); placeBios('ps1'); placeBios('ps2'); placeOthers(); }
  }
  const handled = new Set(); // file|size|time: the same download is only taken once
  const knownRoms = new Set(); // games already in the library (so a touched file isn't "added" again)
  async function importFile(file, fromDownloads) {
    if (busy.has(file)) return;
    let key = file;
    try { const st = fs.statSync(file); key = `${file.toLowerCase()}|${st.size}|${Math.round(st.mtimeMs)}`; } catch { return; }
    if (handled.has(key)) return;
    handled.add(key);
    busy.add(file);
    try {
      // a BIOS that was downloaded, zipped or not: to the BIOS folder and on to its emulator. It used to be taken for a game
      if (!ARCHIVE.test(file) && bk.info(file)) {
        const to = path.join(BIOS, path.basename(file)); fs.mkdirSync(BIOS, { recursive: true }); if (!fs.existsSync(to)) fs.copyFileSync(file, to);
        const k = bk.info(file).kind; placeBios(k); log('bios found', path.basename(file), k); send('rom:status', { step: 'bios', name: k }); return;
      }
      if (ARCHIVE.test(file)) {
        const names = await listArchive(file);
        if (bk.archiveLooks(names, path.basename(file))) {
          const to = path.join(BIOS, path.basename(file).replace(ARCHIVE, '')); if (!fs.existsSync(to)) await unpackTo(file, to);
          const kinds = new Set(); (function walk(d) { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, x.name); if (x.isDirectory()) walk(f); else { const k = bk.info(f)?.kind; if (k) kinds.add(k); } } })(to);
          if (kinds.size) { for (const k of kinds) { placeBios(k); send('rom:status', { step: 'bios', name: k }); } placeOthers(); log('bios found in', path.basename(file), [...kinds].join(' ')); return; }
        }
        const romish = (n) => (ROM_EXT.test(n) || /\.(bin|img)$/i.test(n)) && !/(^|[\\/])(readme|changelog|license|contributing|notes?)[^\\/]*\.md$/i.test(n);
        if (!names.some(romish)) return;
        if (names.some((n) => /(^|[\\/])(package\.json|index\.html|main\.js)$/i.test(n))) return; // source code / a website, not a game
        if (names.some((n) => /\.(exe|dll|msi)$/i.test(n))) return; // a program, not a game
        send('rom:status', { step: 'extract', name: path.basename(file) });
        const base = path.basename(file).replace(ARCHIVE, '');
        const tmp = path.join(GAMES, '_incoming', base);
        fs.mkdirSync(tmp, { recursive: true });
        let r = null; if (/\.zip$/i.test(file)) { try { await kit.unzip(file, tmp); r = { code: 0 }; } catch (e) { log('unzip here failed, trying tar', e.message); } }
        r ||= /\.7z$/i.test(file) ? await run(await sevenZip(), ['x', file, '-o' + tmp, '-y']) : await run('tar', ['-xf', file, '-C', tmp]);
        const drop = () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} }; // nothing came of it: the unpacked copy doesn't stay on the disk
        if (r.code !== 0) { drop(); log('rom extract failed', file, r.err); send('rom:status', { step: 'fail', name: base }); return; }
        const all = [];
        (function walk(d) { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, x.name); if (x.isDirectory()) walk(f); else all.push(f); } })(tmp);
        const mains = mainFiles(all);
        const first = mains.map(report).find(Boolean);
        const sys = all.filter((f) => bk.info(f)); if (sys.length) { bringBios(sys, path.join(BIOS, base)); send('rom:status', { step: 'bios', name: bk.info(path.join(BIOS, base, path.basename(sys[0])))?.kind || 'ps2' }); }
        if (!first) { drop(); log('archive had no game we know', file); return; }
        const dest = uniq(path.join(GAMES, CONSOLES[first.console].dir, base));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(tmp, dest);
        for (const m of mains) { const rep = report(path.join(dest, path.relative(tmp, m))); if (rep) { send('rom:added', rep); log('game added', rep.console, rep.file); } }
        return;
      }
      if (!ROM_EXT.test(file) && !/\.(bin|img)$/i.test(file)) return;
      if (/\.(nsp|xci|nsz|xcz)$/i.test(file)) { const f2 = await switchPrepare(file); if (!f2) return; file = f2; }
      const rep = report(file);
      if (!rep) return;
      let final = file;
      if (fromDownloads) {
        // Keep the Downloads folder tidy: the game moves into Emulators\Games\<console>
        // (with its .bin tracks when it's a .cue / .gdi)
        const destDir = path.join(GAMES, CONSOLES[rep.console].dir);
        fs.mkdirSync(destDir, { recursive: true });
        const extra = [];
        if (/\.(cue|gdi)$/i.test(file)) {
          const txt = fs.readFileSync(file, 'utf8');
          for (const m of txt.matchAll(/FILE\s+"([^"]+)"|^\s*\d+\s+\d+\s+\d+\s+\d+\s+"?([^"\r\n]+?)"?\s+\d+\s*$/gim)) extra.push(m[1] || m[2]);
        }
        const same = path.join(destDir, path.basename(file));
        if (fs.existsSync(same) && fs.statSync(same).size === fs.statSync(file).size) { // the same game downloaded twice: keep one copy
          try { fs.unlinkSync(file); } catch {}
          log('already in the library', path.basename(file));
          const again = report(same); if (again) send('rom:added', again); // if you had removed it from the library, it comes back
          return;
        }
        final = uniq(same);
        try { fs.renameSync(file, final); } catch { fs.copyFileSync(file, final); fs.unlinkSync(file); }
        for (const x of extra) { const s = path.join(path.dirname(file), x); if (fs.existsSync(s)) try { fs.renameSync(s, path.join(destDir, x)); } catch {} }
      } else if (/\.(bin|img)$/i.test(file) && mainFiles(fs.readdirSync(path.dirname(file)).map((x) => path.join(path.dirname(file), x))).indexOf(file) < 0) return;
      if (!fromDownloads && knownRoms.has(final.toLowerCase())) return; // already in the library: an emulator just touched the file
      const out = report(final);
      if (out) { knownRoms.add(final.toLowerCase()); send('rom:added', out); log('game added', out.console, out.file); }
    } catch (err) { log('import failed', file, err.message); } finally { busy.delete(file); }
  }
  // A download is finished when its size stops changing
  function settle(file, fromDownloads) {
    if (BUSY.test(file)) return;
    const check = () => {
      let st; try { st = fs.statSync(file); } catch { seen.delete(file); return; }
      if (!st.isFile()) return;
      const prev = seen.get(file);
      seen.set(file, st.size);
      if (prev === st.size && st.size > 0) { seen.delete(file); importFile(file, fromDownloads); } else setTimeout(check, 2500);
    };
    setTimeout(check, 1500);
  }
  const DOWNLOADS = app.getPath('downloads');
  try {
    fs.watch(DOWNLOADS, (_ev, name) => {
      if (!name) return;
      const f = path.join(DOWNLOADS, name);
      if (ROM_EXT.test(name) || ARCHIVE.test(name) || /\.(bin|img)$/i.test(name)) settle(f, true);
    });
  } catch (e) { log('downloads watch failed', e.message); }
  try {
    fs.watch(GAMES, { recursive: true }, (_ev, name) => {
      if (!name || /^_incoming/i.test(name) || /^Switch[\\/]_/i.test(name)) return; // our own work folders
      const f = path.join(GAMES, name);
      if (ROM_EXT.test(name) || ARCHIVE.test(name)) settle(f, false);
    });
  } catch (e) { log('games watch failed', e.message); }

  // An earlier version could unpack the same download twice ("Game (2)"): drop exact copies
  function removeDuplicateCopies() {
    const sig = (d) => { const out = []; (function w(x, rel) { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const f = path.join(x, e.name); if (e.isDirectory()) w(f, rel + e.name + '/'); else out.push(rel + e.name + ':' + fs.statSync(f).size); } })(d, ''); return out.sort().join('|'); };
    for (const c of Object.values(CONSOLES)) {
      const dir = path.join(GAMES, c.dir);
      let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        const m = /^(.*) \((\d+)\)$/.exec(e.name);
        if (!e.isDirectory() || !m) continue;
        const orig = path.join(dir, m[1]), dup = path.join(dir, e.name);
        try { if (fs.existsSync(orig) && sig(orig) === sig(dup)) { fs.rmSync(dup, { recursive: true, force: true }); log('removed duplicate copy', dup); } } catch (err) { log('dup check failed', err.message); }
      }
    }
  }
  try { removeDuplicateCopies(); } catch {}
  // ---------- Retro Project: games downloaded there show up here too, right where they are (nothing is copied) ----------
  const RETRO_ROOTS = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((d) => d + ':\\Retro Project').filter((d) => fs.existsSync(d));
  const RETRO_SKIP = /^(Playnite|Retro Books|PC Game|Downloadable-Content|_.*)$/i;
  // Retro Project hides the games it downloads by renaming them: "02669.xci" → "02669.rpsaxci", "EBOOT.BIN" → "EBOOT.rpsaBIN",
  // and a PS3 game's data files too. Each one gets its real name back as a link to the same file (no extra space), so the
  // game shows up and its emulator finds everything it needs.
  function retroUnhideTree(dir, maxDepth) {
    let n = 0, seen = 0;
    (function walk(d, depth) {
      let xs = []; try { xs = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of xs) {
        if (++seen > 80000) return;
        const f = path.join(d, x.name);
        if (isDir(x, f)) { if (depth < maxDepth) walk(f, depth + 1); continue; }
        const r = /\.rpsa([a-z0-9]{1,6})$/i.exec(x.name);
        if (!r) continue;
        const orig = f.slice(0, -r[0].length) + '.' + r[1];
        if (fs.existsSync(orig)) continue;
        try { fs.linkSync(f, orig); n++; } catch { try { if (fs.statSync(f).size < 3e8) { fs.copyFileSync(f, orig); n++; } } catch (e) { log('retro: could not give back', orig, e.message); } }
      }
    })(dir, 0);
    return n;
  }
  function retroExtras() {
    const out = [];
    const SKIP = /\.(rpsa\w*|dll|exe|txt|nfo|pdf|epub|mp3|mp4|jpg|jpeg|png|webp|json|xml|ini|cfg|sav|srm|log|db|url|lnk|torrent|part|crdownload|tmp)$/i;
    for (const root of RETRO_ROOTS) {
      let ents = []; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        if (!isDir(e, path.join(root, e.name)) || RETRO_SKIP.test(e.name)) continue;
        (function walk(dd, depth) {
          let xs = []; try { xs = fs.readdirSync(dd, { withFileTypes: true }); } catch { return; }
          if (xs.some((x) => x.isDirectory() && /^PS3_GAME$/i.test(x.name))) return; // a PS3 game folder: its EBOOT is the game
          for (const x of xs) {
            const f = path.join(dd, x.name);
            if (isDir(x, f)) { if (depth < 1) walk(f, depth + 1); continue; }
            if (SKIP.test(x.name) || ROM_EXT.test(x.name) || /\.(bin|img|cue)$/i.test(x.name) || kit.MOD_NAME.test(x.name)) continue;
            if (depth && xs.some((y) => ROM_EXT.test(y.name) || /\.exe$/i.test(y.name))) continue; // a piece of the game next to it, not a game
            let size = 0; try { size = fs.statSync(f).size; } catch {}
            if (size < 30e6) continue;
            let raw = path.basename(f).replace(/\.[^.]+$/, '');
            if (NUMBER.test(raw)) raw = nameFor(f, 'switch') || raw; // a Switch-style package may still carry its title id
            out.push({ file: f, console: 'other', label: e.name, thumbs: '', raw, noEmu: true });
          }
        })(path.join(root, e.name), 0);
      }
    }
    return out;
  }
  function retroFiles() {
    const all = [];
    for (const root of RETRO_ROOTS) {
      let ents = []; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
      let shown = 0;
      for (const e of ents) if (isDir(e, path.join(root, e.name)) && !RETRO_SKIP.test(e.name)) shown += retroUnhideTree(path.join(root, e.name), 8);
      if (shown) log('retro: gave back', shown, 'hidden console game files');
      for (const e of ents) {
        if (!isDir(e, path.join(root, e.name)) || RETRO_SKIP.test(e.name)) continue;
        (function walk(dd, depth) {
          let xs = []; try { xs = fs.readdirSync(dd, { withFileTypes: true }); } catch { return; }
          for (const x of xs) { const f = path.join(dd, x.name); if (isDir(x, f)) { if (depth < 3) walk(f, depth + 1); } else if (ROM_EXT.test(x.name) || /\.(bin|img)$/i.test(x.name)) all.push(f); else if (isRpx(f) && !all.some((y) => isRpx(y) && path.dirname(y) === path.dirname(f)) && !wiiuExtra(f)) all.push(f); }
        })(path.join(root, e.name), 0);
      }
    }
    return mainFiles(all);
  }
  // Something new there (a PC game's folder, or anything in a console's folder): once its size has stopped growing the
  // download is done, and the app brings it in right away. During a game it waits until you finish playing.
  const retroWait = new Map();
  async function treeSize(dir) {
    let n = 0, left = 40000;
    await (async function walk(d) {
      let xs = []; try { xs = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const x of xs) { if (--left < 0) return; const f = path.join(d, x.name); if (x.isDirectory()) await walk(f); else try { n += (await fs.promises.stat(f)).size + 1; } catch {} }
    })(dir);
    return n;
  }
  function retroNews(dir) {
    const w = retroWait.get(dir) || { size: -1 }; retroWait.set(dir, w);
    clearTimeout(w.t);
    w.t = setTimeout(async () => {
      const size = ctx.isPaused?.() ? -1 : await treeSize(dir);
      if (size < 0 || size !== w.size) { w.size = size; return retroNews(dir); }
      retroWait.delete(dir);
      if (size) { log('retro: finished', dir); send('retro:new', dir); }
    }, 10000);
  }
  // Windows drops these notices when a big game unpacks thousands of files at once (it then sends one without a name): one
  // look at the list of folders finds the new PC game. Otherwise a look once a day, no more (his choice)
  let retroLook = () => {};
  const pcDirs = () => RETRO_ROOTS.flatMap((r) => { const d = path.join(r, 'PC Game'); try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => isDir(e, path.join(d, e.name))).map((e) => path.join(d, e.name)); } catch { return []; } });
  if (RETRO_ROOTS.length) {
    let seen = new Set(pcDirs());
    retroLook = () => { const now = pcDirs(); for (const d of now) if (!seen.has(d) && !retroWait.has(d)) retroNews(d); seen = new Set(now); };
    setInterval(retroLook, 24 * 60 * 60 * 1000);
  }
  // Retro itself says when a download is done: that brings the game in even when Windows gave no notice
  const retroDone = retro.onDone((p) => { const m = /^(.*?[\\/]Retro Project)[\\/]([^\\/]+)[\\/]([^\\/]+)/i.exec(p); if (!m || (RETRO_SKIP.test(m[2]) && !/^PC Game$/i.test(m[2]))) return; log('retro: says it is done', p); retroNews(/^PC Game$/i.test(m[2]) ? path.join(m[1], m[2], m[3]) : path.join(m[1], m[2])); });
  let lookT = null, doneT = null;
  for (const root of RETRO_ROOTS) {
    try {
      fs.watch(root, { recursive: true }, (_ev, name) => {
        clearTimeout(doneT); doneT = setTimeout(retroDone, 20000);
        if (!name) { clearTimeout(lookT); lookT = setTimeout(() => retroLook(), 5000); return; }
        const [top, game, ...rest] = String(name).split(/[\\/]/);
        if (/^PC Game$/i.test(top) && game) { const dir = path.join(root, top, game); if (!rest.length || /\.(exe|rpsaexe)$/i.test(name) || retroWait.has(dir)) retroNews(dir); }
        else if (game && !RETRO_SKIP.test(top)) retroNews(path.join(root, top));
        if (RETRO_SKIP.test(String(name).split(/[\\/]/)[0])) return;
        const rp = /\.rpsa([a-z0-9]{1,6})$/i.exec(String(name));
        if (rp) { const f = path.join(root, name), orig = f.slice(0, -rp[0].length) + '.' + rp[1]; // a game Retro just finished downloading
          setTimeout(() => { if (fs.existsSync(f) && !fs.existsSync(orig)) { try { fs.linkSync(f, orig); } catch {} } if (fs.existsSync(orig) && ROM_EXT.test(orig)) settle(orig, false); }, 5000); return; }
        if (ROM_EXT.test(name) || ARCHIVE.test(name)) settle(path.join(root, name), false);
      });
      log('watching Retro Project', root);
    } catch (e) { log('retro watch failed', e.message); }
  }
  // Everything already in the Games folder (startup sync)
  ipcMain.handle('roms:list', () => {
    const all = [];
    (function walk(d, depth) {
      let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const x of ents) { const f = path.join(d, x.name); if (isDir(x, f)) { if (depth < 4 && !x.name.startsWith('_')) walk(f, depth + 1); } else all.push(f); }
    })(GAMES, 0);
    const sys = all.filter((f) => bk.isBios(f)); if (sys.length) setTimeout(() => bringBios(sys, path.join(BIOS, 'من مجلد الألعاب')), 1000);
    const list = [...mainFiles(all), ...retroFiles()].map(report).filter(Boolean);
    // files in Retro Project's console folders that nothing on this PC can play (a Switch 2 game, a console with no
    // emulator here): listed anyway, as a backup, so they're there to copy to the device that can
    const known = new Set(list.map((x) => x.file.toLowerCase()));
    for (const x of retroExtras()) if (!known.has(x.file.toLowerCase())) list.push(x);
    for (const x of list) knownRoms.add(x.file.toLowerCase());
    // when Retro Project downloaded it: one you deleted here and downloaded again there comes back
    const born = (f) => { try { return fs.statSync(f).birthtimeMs; } catch { return Infinity; } };
    for (const x of list) if (/[\\/]Retro Project[\\/]/i.test(x.file)) { const at = Math.min(born(x.file), born(x.file.replace(/\.([a-z0-9]{1,6})$/i, '.rpsa$1'))); if (at < Infinity) x.at = at; }
    return { games: GAMES, bios: BIOS, list };
  });
  // "Standard buttons": Wii U games on Cemu use Nintendo's layout (A on the right). Swap A/B and X/Y in its
  // controller profile once, so the bottom button (A / ✕) confirms and the right one (B / ○) goes back.
  ipcMain.handle('pad:standard', () => {
    const exe = emuExe('cemu'); if (!exe) return { cemu: false };
    const dir = path.dirname(exe);
    let done = false;
    for (const f of [path.join(dir, 'portable', 'controllerProfiles', 'controller0.xml'), path.join(dir, 'controllerProfiles', 'controller0.xml')]) {
      try {
        if (!fs.existsSync(f)) continue;
        let x = fs.readFileSync(f, 'utf8');
        if (x.includes('sb-standard')) { done = true; continue; }
        const val = (id) => { const m = new RegExp(`<entry>\\s*<mapping>${id}</mapping>\\s*<button>(\\d+)</button>`).exec(x); return m && m[1]; };
        const set = (id, v) => { x = x.replace(new RegExp(`(<entry>\\s*<mapping>${id}</mapping>\\s*<button>)\\d+(</button>)`), `$1${v}$2`); };
        const [a, b, xx, y] = [val(1), val(2), val(3), val(4)];
        if (a && b) { set(1, b); set(2, a); }
        if (xx && y) { set(3, y); set(4, xx); }
        x = x.replace(/(<\?xml[^>]*>)/, '$1\n<!-- sb-standard: A/B and X/Y swapped by Silver Bullet -->');
        fs.copyFileSync(f, f + '.bak');
        fs.writeFileSync(f, x);
        log('cemu buttons set to standard', f);
        done = true;
      } catch (e) { log('cemu pad fix failed', e.message); }
    }
    return { cemu: done };
  });
  // ---------- Button layout per game: "nintendo" (A on the right, like a real Nintendo pad — the emulators' own default)
  // or "xbox" (the letter printed on your pad is the one the game gets: A at the bottom). Set just before the game starts.
  const LAYOUT_F = path.join(app.getPath('userData'), 'pad-layouts.json');
  const NINTENDO = new Set(['nes', 'snes', 'gb', 'gbc', 'gba', 'nds', 'switch', 'wiiu']);
  const readLayouts = () => { try { return JSON.parse(fs.readFileSync(LAYOUT_F, 'utf8')); } catch { return {}; } };
  const layoutOf = (rom) => readLayouts()[String(rom || '').toLowerCase()] || 'nintendo';
  ipcMain.handle('pad:layout', (_e, rom, want) => {
    const all = readLayouts(), k = String(rom || '').toLowerCase();
    if (want === 'nintendo' || want === 'xbox') { if (want === 'nintendo') delete all[k]; else all[k] = want; try { fs.writeFileSync(LAYOUT_F, JSON.stringify(all)); } catch {} }
    return all[k] || 'nintendo';
  });
  const padsReady = require('./padmulti')({ app, log, emuExe, pcsx2Home, RYU, phones: () => ctx.phones?.() || [] });
  const RA_NAMES = { fceumm: 'FCEUmm', snes9x: 'Snes9x', gambatte: 'Gambatte', mgba: 'mGBA', melondsds: 'melonDS DS', melonds: 'melonDS' };
  function applyLayout(rom, con, exe, dll) {
    if (!NINTENDO.has(con)) return;
    const want = layoutOf(rom), xbox = want === 'xbox';
    try {
      if (dll) { // RetroArch: its pad is already Nintendo's layout; "xbox" = a remap file for this one game that swaps A/B and X/Y
        const ra = path.dirname(emuExe('retroarch') || ''); const coreId = path.basename(dll).replace(/_libretro\.dll$/i, '');
        let name = RA_NAMES[coreId] || coreId;
        try { const m = /^corename\s*=\s*"([^"]+)"/m.exec(fs.readFileSync(path.join(ra, 'info', coreId + '_libretro.info'), 'utf8')); if (m) name = m[1]; } catch {}
        const f = path.join(ra, 'config', 'remaps', name, path.basename(rom).replace(/\.[^.]+$/, '') + '.rmp');
        if (xbox) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '# sb-layout: Silver Bullet swapped A/B and X/Y for this game\ninput_player1_btn_b = "8"\ninput_player1_btn_a = "0"\ninput_player1_btn_y = "9"\ninput_player1_btn_x = "1"\n'); }
        else if (fs.existsSync(f) && /sb-layout|input_player1_btn_b = "8"/.test(fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f);
        log('pad layout', want, 'retroarch', name);
      } else if (con === 'switch' && /ryujinx/i.test(path.basename(exe || ''))) {
        const f = path.join(RYU, 'Config.json'); if (!fs.existsSync(f)) return;
        const c = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); let n = 0;
        for (const p of c.input_config || []) {
          if (!/^Gamepad/i.test(p.backend || '') || !p.right_joycon) continue;
          Object.assign(p.right_joycon, xbox ? { button_a: 'A', button_b: 'B', button_x: 'X', button_y: 'Y' } : { button_a: 'B', button_b: 'A', button_x: 'Y', button_y: 'X' }); n++;
        }
        if (n) { fs.writeFileSync(f, JSON.stringify(c, null, 2)); log('pad layout', want, 'ryujinx', n, 'pad(s)'); }
      } else if (con === 'wiiu') {
        const dir = path.dirname(emuExe('cemu') || '');
        for (const f of [path.join(dir, 'portable', 'controllerProfiles', 'controller0.xml'), path.join(dir, 'controllerProfiles', 'controller0.xml')]) {
          if (!fs.existsSync(f)) continue;
          let x = fs.readFileSync(f, 'utf8'); const swapped = x.includes('sb-standard');
          if (swapped === xbox) continue; // already the way you want it
          const val = (id) => { const m = new RegExp(`<entry>\\s*<mapping>${id}</mapping>\\s*<button>(\\d+)</button>`).exec(x); return m && m[1]; };
          const set = (id, v) => { x = x.replace(new RegExp(`(<entry>\\s*<mapping>${id}</mapping>\\s*<button>)\\d+(</button>)`), `$1${v}$2`); };
          const [a, b, xx, y] = [val(1), val(2), val(3), val(4)];
          if (a && b) { set(1, b); set(2, a); } if (xx && y) { set(3, y); set(4, xx); }
          x = xbox ? x.replace(/(<\?xml[^>]*>)/, '$1\n<!-- sb-standard: A/B and X/Y swapped by Silver Bullet -->') : x.replace(/\n?<!-- sb-standard[^>]*-->/, '');
          fs.writeFileSync(f, x); log('pad layout', want, 'cemu');
        }
      }
    } catch (e) { log('pad layout failed', con, e.message); }
  }
  // ---------- PS3 / Vita system software: Sony gives it to everyone from its own update servers ----------
  // The newest address is read from Sony's update list (the one the consoles read), and each emulator installs the file itself.
  const ps3Fw = () => { const x = emuExe('rpcs3'); if (!x) return null; try { return (/release:0*([\d.]+?)0*:/.exec(fs.readFileSync(path.join(path.dirname(x), 'dev_flash', 'vsh', 'etc', 'version.txt'), 'utf8')) || [])[1] || true; } catch { return false; } };
  const vitaRoots = () => { const x = emuExe('vita3k'); return [path.join(app.getPath('appData'), 'Vita3K', 'Vita3K'), ...(x ? [path.join(path.dirname(x), 'portable', 'fs'), path.join(path.dirname(x), 'portable')] : [])]; };
  const vitaFw = () => (emuExe('vita3k') ? vitaRoots().some((d) => fs.existsSync(path.join(d, 'vs0', 'vsh')) || fs.existsSync(path.join(d, 'os0', 'kd'))) : null);
  const vitaFont = () => vitaRoots().some((d) => fs.existsSync(path.join(d, 'sa0', 'data', 'font')));
  const SONY = /^https?:\/\/[\w.-]+\.playstation\.(net|com)\//i;
  const isPup = (f) => { try { const h = fs.openSync(f, 'r'), b = Buffer.alloc(5); fs.readSync(h, b, 0, 5, 0); fs.closeSync(h); return b.toString('latin1') === 'SCEUF'; } catch { return false; } };
  const waitFor = async (ok, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (ok()) return true; await new Promise((r) => setTimeout(r, 1500)); } return !!ok(); };
  const startEmu = (exe, args) => { const p = require('child_process').spawn(exe, args, { cwd: path.dirname(exe), stdio: 'ignore' }); p.on('error', (e) => log('firmware: emulator did not start', e.message)); let over = false; p.on('exit', (c) => { over = true; log('firmware: emulator closed', path.basename(exe), c); }); return () => over; };
  let sonyBusy = false;
  ipcMain.handle('fw:sony', async (ev, which) => {
    if (sonyBusy) return { ok: false, msg: 'التنزيل شغّال، انتظره يخلص' };
    const ps3 = which === 'ps3', exe = emuExe(ps3 ? 'rpcs3' : 'vita3k');
    if (!exe) return { ok: false, msg: `${ps3 ? 'RPCS3' : 'Vita3K'} مو مثبت. حمّله من إعدادات المحاكيات.` };
    sonyBusy = true;
    const tell = (m) => { try { ev.sender.send('fw:progress', { which, ...m }); } catch {} };
    const tmp = path.join(app.getPath('temp'), 'sb-sony-fw'), done = [];
    try {
      fs.mkdirSync(tmp, { recursive: true });
      const listUrl = ps3 ? 'http://fus01.ps3.update.playstation.net/update/ps3/list/us/ps3-updatelist.txt' : 'http://fus01.psp2.update.playstation.net/update/psp2/list/us/psp2-updatelist.xml';
      const res = await net.fetch(listUrl); if (!res.ok) throw new Error('list HTTP ' + res.status);
      const urls = [...new Set((await res.text()).match(/https?:\/\/[^\s"'<>;]+?\.PUP/gi) || [])].filter((u) => SONY.test(u));
      if (!urls.length) throw new Error('no address in the list');
      // Vita: the system itself first, then the fonts (some games show no text without them)
      const want = ps3 ? urls.slice(0, 1) : [...urls.filter((u) => /\/image\//.test(u) && !/\/(sd|pre)_/.test(u)).slice(0, 1), ...urls.filter((u) => /\/sd_/.test(u)).slice(0, 1)];
      log('firmware: from Sony', which, want.join(' '));
      for (const [n, u] of want.entries()) {
        const f = path.join(tmp, ps3 ? 'PS3UPDAT.PUP' : n ? 'PSP2UPDAT.PUP' : 'PSVUPDAT.PUP');
        await download(u, f, (pct) => tell({ step: 'down', pct, n: n + 1, of: want.length }));
        if (!isPup(f)) throw new Error('not a system file');
        tell({ step: 'install', n: n + 1, of: want.length });
        if (ps3) prepare('rpcs3');
        const over = startEmu(exe, ps3 ? ['--installfw', f] : ['--firmware', f]);
        const got = ps3 ? ps3Fw : n ? vitaFont : vitaFw;
        const ok = await waitFor(() => got() || over(), 300000) && (got() || await waitFor(got, 4000));
        log('firmware: installed', which, n, !!ok); if (ok) done.push(path.basename(f)); else if (!n) return { ok: false, msg: `${ps3 ? 'RPCS3' : 'Vita3K'} ما كمّل التركيب. افتحه وشف وش مكتوب، وجرّب مرة ثانية.` };
        if (!ps3) await waitFor(over, 60000);
      }
      return { ok: true, done, msg: ps3 ? 'تركّب نظام PS3' : done.length > 1 ? 'تركّب نظام فيتا وخطوطه' : 'تركّب نظام فيتا، بس الخطوط ما ركبت' };
    } catch (e) { log('firmware failed', which, e.message); return { ok: false, msg: 'ما قدرت أجيبه من سوني. تأكد من النت وجرّب مرة ثانية.' }; }
    finally { sonyBusy = false; setTimeout(() => fs.rm(tmp, { recursive: true, force: true }, () => {}), 20000); }
  });
  // the rest of the consoles' files: put in Emulators\BIOS once, copied to where each emulator reads them
  const PLACES = [
    [/^dc_(boot|flash)\.bin$/i, [['flycast', 'data'], ['retroarch', 'system', 'dc']]], [/^(bios7|bios9|firmware)\.bin$/i, [['melonds'], ['retroarch', 'system']]],
    [/^(gba_bios\.bin|syscard\d\.pce|bios_cd_[uej]\.bin|sega_101\.bin|mpr-17933\.bin|disksys\.rom)$/i, [['retroarch', 'system']]],
  ];
  function placeOthers() {
    for (const f of biosFiles()) for (const [re, to] of PLACES) if (re.test(path.basename(f))) for (const [id, ...sub] of to) {
      const x = emuExe(id); if (!x) continue; const d = path.join(path.dirname(x), ...sub, path.basename(f));
      try { if (!fs.existsSync(d)) { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(f, d); log('bios placed', path.basename(f), '->', id); } } catch (e) { log('bios place failed', e.message); }
    }
  }
  setTimeout(async () => { try { await unpackBios(); placeBios('ps1'); placeBios('ps2'); placeOthers(); } catch (e) { log('bios check failed', e.message); } }, 15000);
  ipcMain.handle('bios:status', async () => (await unpackBios().catch(() => {}), { ps3: ps3Fw(), vita: vitaFw(), ps1: placeBios('ps1'), ps2: placeBios('ps2'), switchKeys: placeSwitchKeys(), switchFw: switchFirmware(), dir: BIOS, games: GAMES }));
  // Settings → "ملفات المحاكيات": drop keys / firmware / BIOS files and they go where every emulator looks
  ipcMain.handle('bios:add', async (_e, files) => {
    const dir = (ctx.extraBios || []).find((d) => fs.existsSync(d)) || BIOS;
    fs.mkdirSync(dir, { recursive: true });
    const got = [], bad = [];
    for (const f of files || []) {
      try {
        const name = path.basename(f), to = path.join(dir, name), st = fs.statSync(f);
        if (ARCHIVE.test(name) && !/firm(ware)?/i.test(name) && bk.archiveLooks(await listArchive(f), name)) {
          const into = path.join(dir, name.replace(ARCHIVE, '')); if (await unpackTo(f, into)) got.push(name); else bad.push(name);
          continue;
        }
        // called a PlayStation BIOS, but it isn't a whole one (half a download, a different part of the console)
        if (st.isFile() && /scph|ps[-_ ]?[12x]|playstation|bios/i.test(name) && /\.(bin|rom0?|bios)$/i.test(name) && !bk.info(f) && !PLACES.some(([re]) => re.test(name))) bad.push(name);
        if (path.resolve(f) === path.resolve(to)) { got.push(name); continue; }
        if (st.isDirectory()) fs.cpSync(f, to, { recursive: true, force: true }); else fs.copyFileSync(f, to);
        got.push(name);
      } catch (err) { log('bios add failed', f, err.message); }
    }
    await unpackBios();
    const keys = placeSwitchKeys(); installSwitchFirmware(); placeOthers();
    log('bios added', got.join(', '), bad.length ? 'not a BIOS: ' + bad.join(', ') : '');
    return { got, bad, dir, ps1: placeBios('ps1'), ps2: placeBios('ps2'), switchKeys: keys };
  });
  // Is a dropped file a key / BIOS / firmware? (then it goes to the BIOS folder, not into the games)
  ipcMain.handle('bios:is', async (_e, f) => {
    try {
      const st = fs.statSync(f); const n = path.basename(f).toLowerCase();
      if (st.isDirectory()) { const xs = fs.readdirSync(f); return xs.filter((x) => /\.nca$/i.test(x)).length >= 20 || (xs.length > 0 && xs.every((x) => /^(prod|title)\.keys$|\.(bin|rom0?|mec|nvm)$/i.test(x)) && xs.some((x) => /scph|bios|ps[12]|\.keys$/i.test(x))); }
      if (/^(prod|title)\.keys$/.test(n)) return true;
      if (/^(prod\.keys\.txt|keys\.txt|prod\.txt)$/.test(n) && st.size < 200e3) return /header_key|master_key/i.test(fs.readFileSync(f, 'utf8'));
      if (/\.zip$/.test(n) && /firm(ware)?/.test(n)) return true;
      if (/\.(rom0?|mec|nvm)$/.test(n)) return true;
      if (/\.bin$/.test(n) && (/scph|bios|ps1|ps2|psx|rom1|erom|dc_?boot|dc_?flash|gba_bios|bios7|bios9|firmware/.test(n) ) && st.size <= 16 << 20) return true; // (a game's .bin is far bigger)
      if (bk.info(f)) return true;
      if (ARCHIVE.test(n) && st.size < 400e6 && bk.archiveLooks(await listArchive(f), n)) return true;
    } catch {}
    return false;
  });
  ipcMain.handle('rom:import', async (_e, file) => {
    // archives and compressed Switch games need unpacking / converting first: that runs in the background and the game shows up when it's ready
    if (ARCHIVE.test(file)) { // nothing of a console in it: it isn't being prepared (the app said it was, and nothing ever came)
      const names = await listArchive(file).catch(() => []); if (names.length && !bk.archiveLooks(names, path.basename(file)) && (names.some((n) => /\.(exe|dll|msi)$/i.test(n)) || !names.some((n) => (ROM_EXT.test(n) && !/\.md$/i.test(n)) || /\.(bin|img)$/i.test(n)))) return null;
    }
    if (ARCHIVE.test(file) || /\.(nsz|xcz)$/i.test(file)) { importFile(file, false); return { pending: true, name: path.basename(file) }; }
    return report(file);
  });
  ipcMain.handle('roms:folder', (_e, which) => shell().openPath(which === 'bios' ? ((ctx.extraBios || []).find((d) => fs.existsSync(d)) || BIOS) : GAMES));
  // Get everything ready ahead of time: configs + the RetroArch cores
  ipcMain.handle('emu:prepare', async (ev) => {
    for (const id of ['duckstation', 'dolphin', 'cemu', 'flycast', 'rpcs3', 'pcsx2']) prepare(id);
    try { await unpackBios(); placeBios('ps1'); placeBios('ps2'); placeOthers(); } catch (e) { log('bios check failed', e.message); } // BIOS files that were waiting for their emulator
    const done = [];
    const list = [...new Set(Object.values(CONSOLES).filter((x) => x.core).map((x) => x.core))];
    const send = (m) => { try { ev.sender.send('emu:progress', { id: 'cores', name: 'أجهزة RetroArch', ...m }); } catch {} };
    let i = 0;
    for (const c of list) {
      send({ step: 'download', pct: Math.round((i / list.length) * 100), cores: [i, list.length] });
      try { await core(c); done.push(c); } catch (e) { log('core failed', c, e.message); }
      i++;
    }
    send({ step: 'done' });
    placeBios('ps1'); placeBios('ps2');
    return done;
  });
  return { classify, CONSOLES, importFile, launchFile: (f) => launchRom({ sender: { send: () => {}, isDestroyed: () => false } }, '', f),  importDir: (d) => { const all = []; (function w(x, depth) { let ents = []; try { ents = fs.readdirSync(x, { withFileTypes: true }); } catch { return; } for (const e of ents) { const f = path.join(x, e.name); if (e.isDirectory()) { if (depth < 3 && e.name !== '_nsp') w(f, depth + 1); } else all.push(f); } })(d, 0); for (const f of mainFiles(all)) importFile(f, true); return all.length; } };
}
module.exports = { setupRoms, classify, mainFiles };
