// Players two to four in the emulators. Each one keeps its controllers in a file of its own, and out of the box only player one is set.
// Right before a game starts with friends' phones connected, the other players are filled in (player number = Windows' controller number,
// the same number the phone shows). Player one is left as you set it. The next start without phones puts back whatever was there.
const fs = require('fs'), path = require('path');
module.exports = ({ app, log, emuExe, pcsx2Home, RYU, phones }) => {
  const MEMO = path.join(app.getPath('userData'), 'pads-multi.json');
  const memo = () => { try { return JSON.parse(fs.readFileSync(MEMO, 'utf8')); } catch { return {}; } };
  const read = (f) => fs.readFileSync(f, 'utf8');
  const write = (f, t) => { const tmp = f + '.sbtmp'; fs.writeFileSync(tmp, t); fs.renameSync(tmp, f); };
  const nl = (t) => (/\r\n/.test(t) ? '\r\n' : '\n');
  // a whole [section]: its lines before, and the new ones in their place (null = take the section away)
  function section(text, name, body) {
    const ls = text.split(/\r?\n/), at = ls.findIndex((l) => l.trim().toLowerCase() === `[${name.toLowerCase()}]`); let end = at + 1, old = null;
    if (at >= 0) { while (end < ls.length && !/^\s*\[/.test(ls[end])) end++; old = ls.slice(at + 1, end); while (old.length && !old[old.length - 1].trim()) old.pop(); }
    if (body) { const put = [`[${name}]`, ...body, '']; if (at >= 0) ls.splice(at, end - at, ...put); else { while (ls.length && !ls[ls.length - 1].trim()) ls.pop(); ls.push('', ...put); } } else if (at >= 0) ls.splice(at, end - at);
    return [ls.join(nl(text)), old];
  }
  // single keys of a section (null = take the key away)
  function keys(text, name, kv) {
    const ls = text.split(/\r?\n/), old = {}; let at = ls.findIndex((l) => l.trim().toLowerCase() === `[${name.toLowerCase()}]`);
    if (at < 0) { while (ls.length && !ls[ls.length - 1].trim()) ls.pop(); ls.push('', `[${name}]`, ''); at = ls.length - 2; }
    const eq = ls.some((l) => / = /.test(l)) ? ' = ' : '=';
    for (const [k, v] of Object.entries(kv)) {
      let i = at + 1; while (i < ls.length && !/^\s*\[/.test(ls[i]) && ls[i].split('=')[0].trim().toLowerCase() !== k.toLowerCase()) i++;
      const have = i < ls.length && !/^\s*\[/.test(ls[i]); old[k] = have ? ls[i].slice(ls[i].indexOf('=') + 1).trim() : null;
      if (v === null) { if (have) ls.splice(i, 1); } else if (have) ls[i] = k + eq + v; else ls.splice(at + 1, 0, k + eq + v);
    }
    return [ls.join(nl(text)), old];
  }
  const DS = { Up: 'DPadUp', Right: 'DPadRight', Down: 'DPadDown', Left: 'DPadLeft', Triangle: 'Y', Circle: 'B', Cross: 'A', Square: 'X', Select: 'Back', Start: 'Start', L1: 'LeftShoulder', R1: 'RightShoulder', L2: '+LeftTrigger', R2: '+RightTrigger', L3: 'LeftStick', R3: 'RightStick', LLeft: '-LeftX', LRight: '+LeftX', LUp: '-LeftY', LDown: '+LeftY', RLeft: '-RightX', RRight: '+RightX', RUp: '-RightY', RDown: '+RightY' };
  const P2 = { ...DS, Triangle: 'FaceNorth', Circle: 'FaceEast', Cross: 'FaceSouth', Square: 'FaceWest' };
  const sdl = (type, map, i) => [`Type = ${type}`, ...Object.entries(map).map(([k, v]) => `${k} = SDL-${i}/${v}`), `LargeMotor = SDL-${i}/LargeMotor`, `SmallMotor = SDL-${i}/SmallMotor`];
  const GC = { 'Buttons/A': '`Button A`', 'Buttons/B': '`Button B`', 'Buttons/X': '`Button X`', 'Buttons/Y': '`Button Y`', 'Buttons/Z': '`Shoulder R`', 'Buttons/Start': 'Start', 'Main Stick/Up': '`Left Y+`', 'Main Stick/Down': '`Left Y-`', 'Main Stick/Left': '`Left X-`', 'Main Stick/Right': '`Left X+`', 'C-Stick/Up': '`Right Y+`', 'C-Stick/Down': '`Right Y-`', 'C-Stick/Left': '`Right X-`', 'C-Stick/Right': '`Right X+`', 'Triggers/L': '`Trigger L`', 'Triggers/R': '`Trigger R`', 'Triggers/L-Analog': '`Trigger L`', 'Triggers/R-Analog': '`Trigger R`', 'D-Pad/Up': '`Pad N`', 'D-Pad/Down': '`Pad S`', 'D-Pad/Left': '`Pad W`', 'D-Pad/Right': '`Pad E`', 'Rumble/Motor': '`Motor L`|`Motor R`' };
  // a Wii Remote with its Nunchuk on an ordinary controller: the right stick points, LB shakes the remote, the left stick is the Nunchuk's
  const WII = { 'Buttons/A': '`Button A`', 'Buttons/B': '`Trigger R`|`Button B`', 'Buttons/1': '`Button X`', 'Buttons/2': '`Button Y`', 'Buttons/-': 'Back', 'Buttons/+': 'Start', 'Buttons/Home': 'Guide', 'D-Pad/Up': '`Pad N`', 'D-Pad/Down': '`Pad S`', 'D-Pad/Left': '`Pad W`', 'D-Pad/Right': '`Pad E`', 'IR/Up': '`Right Y+`', 'IR/Down': '`Right Y-`', 'IR/Left': '`Right X-`', 'IR/Right': '`Right X+`', 'Shake/X': '`Shoulder L`', 'Shake/Y': '`Shoulder L`', 'Shake/Z': '`Shoulder L`', Extension: 'Nunchuk', 'Nunchuk/Buttons/C': '`Shoulder R`', 'Nunchuk/Buttons/Z': '`Trigger L`', 'Nunchuk/Stick/Up': '`Left Y+`', 'Nunchuk/Stick/Down': '`Left Y-`', 'Nunchuk/Stick/Left': '`Left X-`', 'Nunchuk/Stick/Right': '`Left X+`', 'Nunchuk/Shake/X': '`Thumb L`', 'Nunchuk/Shake/Y': '`Thumb L`', 'Nunchuk/Shake/Z': '`Thumb L`', 'Rumble/Motor': '`Motor L`|`Motor R`', Source: '1' };
  const dolphin = (i, map) => [`Device = XInput/${i}/Gamepad`, ...Object.entries(map).map(([k, v]) => `${k} = ${v}`)];
  const CEMU = { 1: 13, 2: 12, 3: 15, 4: 14, 5: 8, 6: 9, 7: 42, 8: 43, 9: 4, 10: 5, 12: 0, 13: 1, 14: 2, 15: 3, 16: 6, 17: 7, 18: 39, 19: 45, 20: 44, 21: 38, 22: 41, 23: 47, 24: 46, 25: 40 }; // Wii U Pro Controller
  const cemuPad = (i) => ['<?xml version="1.0" encoding="UTF-8"?>', '<!-- Silver Bullet: a friend -->', '<emulated_controller>', '<type>Wii U Pro Controller</type>', '<controller>', '<api>XInput</api>', `<uuid>${i}</uuid>`, `<display_name>Controller ${i + 1}</display_name>`, '<rumble>0.5</rumble>', ...['axis', 'rotation', 'trigger'].map((k) => `<${k}><deadzone>${k === 'trigger' ? 0.1 : 0.2}</deadzone><range>1</range></${k}>`), '<mappings>', ...Object.entries(CEMU).map(([k, v]) => `<entry><mapping>${k}</mapping><button>${v}</button></entry>`), '</mappings>', '</controller>', '</emulated_controller>', ''].join('\n');

  // each: what it changed is noted in m (the memo of this emulator), so it can be put back
  const change = (m, file, edits) => { // edits: [name, lines | null] whole section, or [name, {key: value}]
    if (!fs.existsSync(file)) return; let t = read(file); const was = t, f = ((m.files ||= {})[file] ||= {});
    for (const [name, x] of edits) { const all = Array.isArray(x), [nt, old] = all ? section(t, name, x) : keys(t, name, x); t = nt; if (all) { if (!(('s:' + name) in f)) f['s:' + name] = old; } else for (const k in old) if (!((name + '|' + k) in f)) f[name + '|' + k] = old[k]; }
    if (t !== was) write(file, t);
  };
  const putBack = (m) => {
    for (const [file, f] of Object.entries(m.files || {})) try { if (!fs.existsSync(file)) continue; let t = read(file); for (const [k, v] of Object.entries(f)) { if (k.startsWith('s:')) [t] = section(t, k.slice(2), v); else { const i = k.indexOf('|'); [t] = keys(t, k.slice(0, i), { [k.slice(i + 1)]: v }); } } write(file, t); } catch (e) { log('pads: put back', path.basename(file), e.message); }
    for (const f of m.made || []) try { if (/Silver Bullet: a friend/.test(read(f))) fs.unlinkSync(f); } catch {}
    if (m.ryu) try { const f = path.join(RYU, 'Config.json'), c = JSON.parse(read(f).replace(/^\uFEFF/, '')); c.input_config = m.ryu; write(f, JSON.stringify(c, null, 2)); } catch (e) { log('pads: put back ryujinx', e.message); }
  };
  const EMU = {
    duckstation(m, n, exe) { const dir = path.dirname(exe), f = [path.join(dir, 'settings.ini'), path.join(app.getPath('documents'), 'DuckStation', 'settings.ini')].find((x) => fs.existsSync(x)); if (!f) return;
      change(m, f, [['Pad2', sdl('AnalogController', DS, 1)], ...(n > 2 ? [['ControllerPorts', { MultitapMode: 'Port1Only' }], ...[3, 4, 5].slice(0, n - 1).map((p) => [`Pad${p}`, sdl('AnalogController', DS, p - 2)])] : [])]); },
    pcsx2(m, n, exe) { const f = path.join(pcsx2Home(exe), 'inis', 'PCSX2.ini');
      change(m, f, [['Pad2', sdl('DualShock2', P2, 1)], ...(n > 2 ? [['Pad', { MultitapPort1: 'true' }], ...[3, 4, 5].slice(0, n - 1).map((p) => [`Pad${p}`, sdl('DualShock2', P2, p - 2)])] : [])]); },
    dolphin(m, n, exe) { const d = [path.join(path.dirname(exe), 'User', 'Config'), path.join(process.env.APPDATA || '', 'Dolphin Emulator', 'Config'), path.join(app.getPath('documents'), 'Dolphin Emulator', 'Config')].find((x) => fs.existsSync(path.join(x, 'Dolphin.ini'))); if (!d) return;
      const gc = path.join(d, 'GCPadNew.ini'), wii = path.join(d, 'WiimoteNew.ini'); for (const f of [gc, wii]) if (!fs.existsSync(f)) fs.writeFileSync(f, '');
      const more = [1, 2, 3].slice(0, n - 1), own = /\[Wiimote1\][^[]*?Device\s*=\s*(?!DInput\/0\/Keyboard)\S/i.test(read(wii));
      change(m, gc, more.map((i) => [`GCPad${i + 1}`, dolphin(i, GC)])); change(m, wii, [...(own ? [] : [0]), ...more].map((i) => [`Wiimote${i + 1}`, dolphin(i, WII)])); change(m, path.join(d, 'Dolphin.ini'), [['Core', Object.fromEntries([1, 2, 3].map((i) => [`SIDevice${i}`, i < n ? '6' : '0']))]]); },
    cemu(m, n, exe) { const dir = ['portable', ''].map((p) => path.join(path.dirname(exe), p, 'controllerProfiles')).find((x) => fs.existsSync(x)); if (!dir) return;
      for (let i = 1; i < 4; i++) { const f = path.join(dir, `controller${i}.xml`), ours = fs.existsSync(f) && /Silver Bullet: a friend/.test(read(f)); if (i < n && !fs.existsSync(f)) { fs.writeFileSync(f, cemuPad(i)); (m.made ||= []).push(f); } else if (i >= n && ours) fs.unlinkSync(f); } },
    rpcs3(m, n, exe) { const f = path.join(path.dirname(exe), 'config', 'input_configs', 'global', 'Default.yml'); if (!fs.existsSync(f)) return; let t = read(f).replace(/\s*$/, '\n'); const one = /^Player 1 Input:\n(?:[ \t].*\n)+/m.exec(t.replace(/\r/g, ''))?.[0]; if (!one || !/Handler:\s*XInput/.test(one)) return; // (the other players copy yours; a pad that isn't there just shows as not connected)
      t = t.replace(/\r/g, ''); let did = false; for (let i = 2; i <= 4; i++) { const re = new RegExp(`^Player ${i} Input:\\n(?:[ \\t].*\\n)*`, 'm'), mine = one.replace('Player 1', 'Player ' + i).replace(/XInput Pad #\d/, 'XInput Pad #' + i), cur = re.exec(t)?.[0]; if (!cur) { t += mine; did = true; } else if (/Handler:\s*"?Null/i.test(cur)) { t = t.replace(re, () => mine); did = true; } } if (did) write(f, t); },
    ryujinx(m, n) { const f = path.join(RYU, 'Config.json'); if (!fs.existsSync(f)) return; const c = JSON.parse(read(f).replace(/^\uFEFF/, '')), all = c.input_config || [], one = all.find((p) => p.player_index === 'Player1' && /^Gamepad/i.test(p.backend || '')) || all.find((p) => /^Gamepad/i.test(p.backend || '')); if (!one) return;
      m.ryu ||= all; const id = (i) => `${i}-` + (/8e02/i.test(one.id) ? one.id.replace(/^\d+-/, '') : '00000003-045e-0000-8e02-000010017801');
      c.input_config = [...all.filter((p) => p === one || !/^Player[1-4]$/.test(p.player_index)), ...[1, 2, 3].slice(0, n - 1).map((i) => ({ ...JSON.parse(JSON.stringify(one)), id: id(i), name: `XInput Controller (${i})`, controller_type: 'ProController', player_index: 'Player' + (i + 1) }))]; write(f, JSON.stringify(c, null, 2)); },
    yuzu(m, n, exe) { const id = path.basename(exe).replace(/\.exe$/i, '').toLowerCase(), f = [path.join(path.dirname(exe), 'user', 'config', 'qt-config.ini'), path.join(process.env.APPDATA || '', id, 'config', 'qt-config.ini')].find((x) => fs.existsSync(x)); if (!f) return;
      const mine = read(f).split(/\r?\n/).filter((l) => /^player_0_/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }); if (!mine.some(([k, v]) => k === 'player_0_button_a' && /engine:sdl/.test(v))) return;
      const kv = {}; for (let i = 1; i < 4; i++) { const k = `player_${i}_connected`; kv[k] = String(i < n); kv[k + '\\default'] = 'false'; if (i < n) for (const [a, v] of mine) if (!/_connected/.test(a)) kv[a.replace('player_0', 'player_' + i)] = v.replace(/port:\d+/g, 'port:' + i); } change(m, f, [['Controls', kv]]); },
    flycast(m, n, exe) { change(m, path.join(path.dirname(exe), 'emu.cfg'), [['input', Object.fromEntries([2, 3, 4].map((i) => ['device' + i, i <= n ? '0' : '10']))]]); },
    xemu(m, n, exe) { const f = [path.join(path.dirname(exe), 'xemu.toml'), path.join(process.env.APPDATA || '', 'xemu', 'xemu', 'xemu.toml')].find((x) => fs.existsSync(x)); if (!f) return; const t = read(f), id = /^port1\s*=\s*(.+)$/m.exec(t)?.[1], dr = /^port1_driver\s*=\s*(.+)$/m.exec(t)?.[1]; if (!id || !/8e02/i.test(id)) return;
      change(m, f, [['input.bindings', Object.fromEntries([2, 3, 4].slice(0, n - 1).flatMap((i) => [['port' + i, id.trim()], ...(dr ? [[`port${i}_driver`, dr.trim()]] : [])]))]]); },
  };
  const kindOf = (exe) => { const b = path.basename(String(exe || '')).toLowerCase(); return /^(lichii|eden|citron|sudachi|suyu|torzu|yuzu)/.test(b) ? 'yuzu' : Object.keys(EMU).find((k) => b.startsWith(k)); };
  return (exe) => { // (RetroArch, Xenia and PPSSPP hand out the players by themselves)
    const k = kindOf(exe); if (!k) return;
    const key = k === 'yuzu' ? path.basename(exe).toLowerCase() : k, all = memo(), list = phones(), had = all[key];
    try {
      if (had) { putBack(had); delete all[key]; }
      if (list.length) { const n = Math.min(4, Math.max(2, list.length + 1, ...list.map((p) => p.no || 0))), m = all[key] = {}; try { EMU[k](m, n, exe); } finally { if (!Object.keys(m).length) delete all[key]; } log('pads:', key, 'ready for', n, 'players'); }
      if (had || all[key]) fs.writeFileSync(MEMO, JSON.stringify(all));
    } catch (e) { log('pads: could not set up', key, e.message); try { fs.writeFileSync(MEMO, JSON.stringify(all)); } catch {} }
  };
};
