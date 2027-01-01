// Controllers & devices: battery chips (Bluetooth + PlayStation pads), the controller center,
// PlayStation light bar / rumble, and the custom control settings (controller, keyboard, mouse).
(() => {
  // ---------- default controls ----------
  const PAD_NAMES = { 0: 'A / ✕', 1: 'B / ○', 2: 'X / □', 3: 'Y / △', 4: 'LB / L1', 5: 'RB / R1', 6: 'LT / L2', 7: 'RT / R2', 8: 'Back / Share', 9: 'Start / Options', 10: 'L3', 11: 'R3', 16: 'Home / PS' };
  const ACTIONS = {
    ok: 'تشغيل / اختيار', back: 'رجوع (مطوّل ٣ ثواني وقت اللعب: يرجّع البرنامج)', menu: 'القائمة ☰', music: 'الموسيقى (تشغيل / إيقاف)',
    prevTheme: 'الثيم السابق', nextTheme: 'الثيم التالي', home: 'الرئيسية',
  };
  const DEFAULTS = {
    pad: { ok: 0, back: 1, music: 2, prevTheme: 4, nextTheme: 5, menu: 9, home: 16 },
    keys: { ok: 'Enter', back: 'Escape', menu: 'm', music: 'p', prevTheme: '[', nextTheme: ']', home: 'h' },
    mouse: { side1: 'back', side2: 'ok', wheelStrip: true, clickPlays: false },
  };
  window.controls = () => {
    data.controls ||= {};
    for (const k of Object.keys(DEFAULTS)) data.controls[k] = { ...DEFAULTS[k], ...(data.controls[k] || {}) };
    return data.controls;
  };

  // ---------- battery chips ----------
  const chips = document.createElement('div');
  chips.id = 'battery';
  document.querySelector('.topbar .spacer')?.after(chips);
  let btList = [], padBattery = null, wireless = [];
  const iconFor = (n, kind) => kind === 'audio' || /head|bud|air|pods|sound|audio|سماع|wh-|wf-|jbl|beats|g435|g535|g733|arctis|cloud/i.test(n) ? '🎧'
    : /controller|gamepad|xbox|dualsense|dualshock|wireless controller|ds4|joy-?con|057e/i.test(n) ? '🎮'
    : /mouse|ماوس|mx /i.test(n) ? '🖱' : /keyboard|كيبورد/i.test(n) ? '⌨' : '🔋';
  // a PlayStation pad, also when DS4Windows shows it to games as an Xbox 360 one
  const PS_RE = /054c|playstation|dualsense|dualshock|wireless controller|ds4/i;
  let ds4On = false;
  const isPs = (id) => (PS_RE.test(id) && !/xbox|045e/i.test(id)) || (ds4On && /xbox 360|xinput/i.test(id) && !hid); // "Xbox Wireless Controller" is not a PlayStation pad
  // the controller in the top bar is drawn as the one you hold: Xbox (sticks offset) or PlayStation (sticks side by side, light bar)
  const PAD_ICO = {
    xb: '<svg class="pico" viewBox="0 0 32 22"><path d="M8 2h16c3 0 5 2 6 5l1.6 9c.5 3-2 5-4.2 3.6L24 16H8l-3.4 3.6C2.4 21 0 19 .4 16L2 7c1-3 3-5 6-5z" fill="currentColor" opacity=".9"/><circle cx="9" cy="8" r="2.6" fill="#0008"/><circle cx="19.5" cy="12.5" r="2.6" fill="#0008"/><circle cx="24" cy="7" r="1.3" fill="#0008"/></svg>',
    ps: '<svg class="pico" viewBox="0 0 32 22"><path d="M7 2h18c3 0 4.6 1.6 5.4 4.6L32 16c.4 3.4-2.6 5.4-5 3.6L23 15H9l-4 4.6C2.6 21.4-.4 19.4 0 16L1.6 6.6C2.4 3.6 4 2 7 2z" fill="currentColor" opacity=".9"/><rect x="12" y="3.5" width="8" height="4.5" rx="1.2" fill="#0006"/><circle cx="12" cy="12" r="2.4" fill="#0008"/><circle cx="20" cy="12" r="2.4" fill="#0008"/></svg>',
  };
  PAD_ICO.ns = '<svg class="pico" viewBox="0 0 32 22"><rect x="1" y="2" width="13" height="18" rx="6" fill="#00b8e6"/><rect x="18" y="2" width="13" height="18" rx="6" fill="#ff5a4e"/><circle cx="7.5" cy="8" r="2.4" fill="#0008"/><circle cx="24.5" cy="14" r="2.4" fill="#0008"/></svg>';
  // clean line icons in the top bar instead of emoji (emoji draw as coloured boxes on Windows)
  const TI = (inner) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
  const CHIP_SVG = {
    '🎧': TI('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>'),
    '🖱': TI('<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M12 7v3"/>'),
    '⌨': TI('<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8"/>'),
    '🔋': TI('<rect x="3" y="7.5" width="16" height="9" rx="2"/><path d="M21 11v2"/>'),
  };
  const chipSvg = (ic) => CHIP_SVG[ic] || ic;
  const chipIcon = (d) => {
    if (!(d.kind === 'pad' || iconFor(d.name, d.kind) === '🎮')) return iconFor(d.name, d.kind);
    if (d === padBattery || isPs(d.name)) return PAD_ICO.ps;
    return /057e|joy-?con|pro controller|nintendo|switch/i.test(d.name) ? PAD_ICO.ns : PAD_ICO.xb;
  };
  let lastAll = []; // what the top bar shows, also sent to the phone
  const batteryOn = () => (typeof data === 'undefined' || (data.settings?.plugins || {}).battery !== false);
  function drawChips() {
    if (!batteryOn()) { chips.innerHTML = ''; return; }
    // Some devices report a fake/stale battery Windows can't refresh: Xbox 360 pads (the receiver gives a fixed
    // "full"), and Bluetooth "Hands-Free" headset profiles (Windows keeps the number from when they paired). Show
    // those as just "connected" (the icon) instead of a misleading number, so the reading is honest, not wrong.
    const pinned = (typeof data !== 'undefined' && data.settings && data.settings.btHeadset) || '';
    const flatN = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    const isPinned = (n) => !!pinned && (flatN(n).includes(flatN(pinned).slice(0, 8)) || flatN(pinned).includes(flatN(n).slice(0, 8)));
    // Xbox 360 pads and Bluetooth "Hands-Free" headsets report a fake/stale number → show just the icon, UNLESS you
    // picked that headset yourself (then we show its number, marked ~ because it may be an estimate).
    const fakePct = (n) => !isPinned(n) && /xbox 360|360 controller for windows/i.test(n); // only the Xbox 360 pad is truly fake; headsets do update
    const all = [...btList.map((d) => ({ name: d.name, pct: fakePct(d.name) ? null : d.battery, approx: d.approx || isPinned(d.name) || /hands-?free/i.test(d.name), wired: d.wired, charging: d.charging, kind: d.kind })), ...(padBattery && !btList.some((d) => /dualsense|dualshock|playstation|wireless controller/i.test(d.name)) ? [padBattery] : [])];
    // wireless things that don't tell their battery still show up (just the icon; hover for the name)
    const flat = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean).map((g) => ({ name: g.id.replace(/\s*\(.*$/, ''), kind: 'pad' }));
    for (const w of [...wireless, ...pads]) {
      if (w.kind === 'receiver' || w.kind === 'phone' || w.wired) continue;
      // already one of that kind with a real number (a headset, a pad): no second icon without a number next to it
      const kindOf = (a) => a.kind || (iconFor(a.name) === '🎧' ? 'audio' : iconFor(a.name) === '🎮' ? 'pad' : iconFor(a.name) === '🖱' ? 'mouse' : '');
      if (all.some((a) => a.pct != null && kindOf(a) === (w.kind === 'audio' ? 'audio' : w.kind))) continue;
      if (all.some((a) => flat(a.name).includes(flat(w.name).slice(0, 8)) || flat(w.name).includes(flat(a.name).slice(0, 8)) || (w.kind === 'pad' && /controller|xbox|dualsense|wireless controller/i.test(a.name)))) continue;
      all.push({ name: w.name, pct: null });
    }
    if (all.length > 6) all.length = 6;
    lastAll = all.map((d) => { const ic = chipIcon(d); return { name: d.name, pct: d.pct ?? null, charging: !!d.charging, wired: !!d.wired, approx: !!d.approx, ic: ic === PAD_ICO.ps ? 'ps' : ic === PAD_ICO.ns ? 'ns' : ic === PAD_ICO.xb ? 'xb' : ic }; });
    chips.innerHTML = all.map((d) => { const aud = iconFor(d.name, d.kind) === '🎧'; return `<span class="bchip ${d.pct != null && d.pct <= 20 ? 'low' : ''}" data-name="${esc(d.name)}" data-aud="${aud ? 1 : 0}" title="${esc(d.name)}${d.charging ? ' (يشحن)' : ''}${aud ? ' — اضغط لاختيار السماعة' : ''}" style="cursor:${aud ? 'pointer' : 'default'}">
      ${chipSvg(chipIcon(d))}${d.wired ? TI('<path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5"/>') : d.pct == null ? '' : d.approx ? ` ~${d.pct}%` : ` ${d.pct}%`}${d.charging ? TI('<path d="M13 3L6 13h5l-1 8 7-10h-5z"/>') : ''}</span>`; }).join('');
  }
  // ---------- 🩺 the PC's health next to the batteries: temperatures, and a dot when something needs a look ----------
  const tchip = document.createElement('span'); tchip.className = 'temp-chip'; tchip.hidden = true; tchip.style.cursor = 'pointer';
  chips.before(tchip);
  let lastTemps = null, healthLive = null;
  const WARN_TXT = { ram: 'الذاكرة شبه مليانة', gpu: 'كرت الشاشة حار', cpu: 'المعالج حار', disk: 'مساحة قرص قربت تخلص', 'disk-health': 'قرص حالته مو سليمة', uptime: 'الجهاز له أكثر من أسبوع ما طفى' };
  const drawTemps = (t) => {
    lastTemps = t || lastTemps; t = lastTemps;
    if (!t) { tchip.hidden = true; return; }
    healthLive?.(t);
    const w = t.health?.warn || [];
    const part = (lbl, v, what) => (v == null ? '' : `<span title="${what}"><i class="tc-l">${lbl}</i> ${Math.round(v)}°</span>`);
    const temp = `${part('CPU', t.cpu, 'المعالج')}${t.cpu != null && t.gpu != null ? '<i class="tc-sep"></i>' : ''}${part('GPU', t.gpu, 'كرت الشاشة')}`;
    tchip.innerHTML = `${w.length ? '<b class="hc-dot"></b>' : TI('<path d="M10 4a2 2 0 0 1 4 0v9.3a4 4 0 1 1-4 0z"/><path d="M12 11v5"/>')}${temp}`;
    const hot = (t.gpu ?? 0) >= 83 || (t.cpu ?? 0) >= 90 || w.some((x) => x !== 'uptime'), warm = (t.gpu ?? 0) >= 75 || (t.cpu ?? 0) >= 80 || w.length;
    tchip.classList.toggle('hot', !!hot); tchip.classList.toggle('warm', !hot && !!warm);
    tchip.title = w.length ? '🩺 ' + w.map((x) => WARN_TXT[x] || x).join(' • ') : '🩺 حالة الجهاز: كل شي تمام';
    tchip.hidden = false;
  };
  if (inElectron && pv.onTemps) { pv.onTemps(drawTemps); pv.tempsGet().then(drawTemps).catch(() => {}); }
  const bar = (pct, bad) => `<i class="hp-bar${bad ? ' bad' : ''}"><i style="width:${Math.max(2, Math.min(100, pct))}%"></i></i>`;
  function healthPanel() {
    const t = lastTemps || {}, h = t.health || {};
    const row = (ico, name, val, extra = '', bad = false, lv = null) => `<div class="hp-row${bad ? ' bad' : ''}"${lv ? ` data-lv="${lv[0]}"` : ''}><span class="hp-ico">${ico}</span><b>${name}</b>${lv ? `<span class="hp-lv">${lv[1]}</span>` : ''}<span class="hp-val">${val}</span>${extra}</div>`;
    const tc = (v) => (v == null ? '—' : `${Math.round(v)}°`);
    // a word for each number; the last step is where the app warns you (TEMP_LIMIT and healthTick in main.js)
    const level = (v, [a, b, c], top = 'خطر') => (v == null ? null : v < a ? [1, 'ممتاز'] : v < b ? [2, 'طبيعي'] : v < c ? [3, 'فوق الطبيعي'] : [4, top]);
    const live = (t, h = t.health || {}) => `
      ${row('🖥', 'حرارة المعالج', t.cpu != null ? tc(t.cpu) : '<button class="btn ghost sm" data-x="setup">فعّلها</button>', '', (t.cpu ?? 0) >= 90, level(t.cpu, [60, 80, 90]))}
      ${row('🎞', `حرارة كرت الشاشة${t.gpuName ? ` <small>${esc(t.gpuName)}</small>` : ''}`, tc(t.gpu), '', (t.gpu ?? 0) >= 83, level(t.gpu, [60, 75, 83]))}
      ${row('⚙️', 'ضغط المعالج', h.cpu != null ? h.cpu + '%' : '—', h.cpu != null ? bar(h.cpu, h.cpu >= 95) : '', false, level(h.cpu, [40, 80, 95], 'ضغط عالي'))}
      ${row('🧠', 'الذاكرة', h.ram != null ? `${h.ramUsedGB} من ${h.ramTotalGB} GB` : '—', h.ram != null ? bar(h.ram, h.ram >= 92) : '', h.ram >= 92, level(h.ram, [60, 80, 92], 'شبه مليانة'))}`;
    const d = document.createElement('dialog'); d.dir = 'rtl'; d.className = 'health-dlg';
    d.innerHTML = `<h2>🩺 حالة الجهاز</h2>
      <section class="hp-live">${live(t)}</section>
      ${(h.drives || []).map((x) => { const low = x.root === 'C:' ? x.free < 20 || x.pct < 8 : x.free < 15 || x.pct < 5; return row('💾', `القرص ${x.root}`, `باقي ${x.free} من ${x.total} GB`, bar(100 - x.pct, low), low); }).join('')}
      ${(h.disks || []).map((x) => { const ok = /^healthy$/i.test(x.health || ''); return row(ok ? '✅' : '🚨', esc(x.name), ok ? 'سليم' : /warning/i.test(x.health) ? 'تحذير' : 'مو سليم', `<small class="hp-sub">${esc(x.type || '')} • ${x.size} GB</small>`, !ok); }).join('')}
      ${row('🔄', 'من آخر تشغيل', h.uptimeDays ? `${cnt(h.uptimeDays, 'يوم')}` : 'أقل من يوم', '', h.uptimeDays >= 8)}
      <section class="hp-use"></section>
      <p class="hint" style="margin-top:14px">أراقب هالأشياء لحالي، وإذا قرب شي يصير مشكلة يجيك تنبيه هنا وفوق اللعبة وعلى الجوال.</p>
      <div class="actions"><button class="btn primary" data-x="close">تمام</button></div>`;
    healthLive = (n) => { d.querySelector('.hp-live').innerHTML = live(n); }; // (new numbers, and their words, while it's open)
    document.body.appendChild(d); d.showModal(); pv.tempsNow?.();
    d.addEventListener('close', () => { healthLive = null; d.remove(); });
    d.querySelector('[data-x="close"]').onclick = () => d.close();
    // what the app itself takes, each part under its own name. Counted only while this window is open
    const use = d.querySelector('.hp-use'), paint = async () => { if (!d.isConnected) return; const u = await pv.usage?.().catch(() => null); if (!u || !d.isConnected) return; const all = u.reduce((a, x) => a + x.mb, 0), max = Math.max(1, ...u.map((x) => x.mb));
      use.innerHTML = `<h3>استهلاك البرنامج</h3>` + u.map((x) => `<div class="hp-row"><span class="hp-ico">${{ app: '🏠', watching: '🎬', music: '🎵' }[x.id]}</span><b dir="ltr">${x.name}</b><span class="hp-val">${x.on ? `<bdi dir="ltr">${x.mb >= 1000 ? (x.mb / 1024).toFixed(1) + ' GB' : x.mb + ' MB'}</bdi> · <bdi dir="ltr">${x.cpu}%</bdi>` : 'مو شغّال'}</span>${x.on ? bar((x.mb / max) * 100) : ''}</div>`).join('') + `<p class="hint">المجموع <bdi dir="ltr">${(all / 1024).toFixed(1)} GB</bdi>. الرقم الأول الذاكرة والثاني المعالج.</p>`; setTimeout(paint, 2000); }; if (use && inElectron) paint();
    d.addEventListener('click', (e) => { if (e.target.closest('[data-x="setup"]')) { d.close(); cpuSetup(); } });
  }
  function cpuSetup() {
    const d = document.createElement('dialog'); d.dir = 'rtl'; d.style.maxWidth = '520px';
    d.innerHTML = `<h3>🌡️ حرارة المعالج</h3>
      <p>كرت الشاشة أقرا حرارته لحالي. المعالج يحتاج برنامج صغير مجاني (LibreHardwareMonitor) يشتغل مخفي مع الويندوز ويعطيني الحرارة على جهازك بس.</p>
      <p class="hint">الويندوز بيسألك مرة وحدة تسمح له. ولو طلع لك سؤال عن <b>PawnIO</b> اضغط OK (هو اللي يخليه يقرا حرارة المعالج).</p>
      <div class="actions"><button class="btn primary" data-x="go">فعّلها</button><button class="btn ghost" data-x="no">لا</button></div>`;
    document.body.appendChild(d); d.showModal();
    d.addEventListener('close', () => d.remove());
    d.querySelector('[data-x="no"]').onclick = () => d.close();
    d.querySelector('[data-x="go"]').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'أجهّزه… (دقيقة تقريبًا)';
      const r = await pv.tempsSetup().catch(() => 'failed');
      d.close();
      toast(r === 'ok' ? '🌡️ تمام! حرارة المعالج بتطلع فوق خلال ثواني' : r === 'cancelled' ? 'ما سمحت له، فما تفعّلت' : r === 'download' ? 'ما قدرت أحمّله، تأكد من النت وجرّب مرة ثانية' : 'ما زبط، شف السجل', 6000);
    };
  }
  tchip.onclick = healthPanel;
  window.Health = { open: healthPanel };
  // click a 🎧 chip → pick which Bluetooth audio device to show the battery for
  chips.onclick = (e) => { const s = e.target.closest && e.target.closest('.bchip'); if (s && s.dataset.aud === '1') openHeadsetPicker(); };
  function openHeadsetPicker() {
    const flatN = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    const src = [];
    const add = (name, kind) => {
      if (!name) return;
      if (!(kind === 'audio' || iconFor(name) === '🎧')) return;
      const k = flatN(name);
      const i = src.findIndex((x) => { const xk = flatN(x.name); return xk.includes(k.slice(0, 10)) || k.includes(xk.slice(0, 10)); });
      if (i >= 0) { if (name.length < src[i].name.length) src[i].name = name; return; } // same device under two names (e.g. "…Hands-Free") → keep the cleaner one
      src.push({ name, kind: kind || 'audio' });
    };
    for (const d of btList) add(d.name, d.kind);
    for (const w of wireless) add(w.name, w.kind);
    try { for (const w of (data.device && data.device.wireless) || []) add(w.name, w.kind); } catch {}
    const pinned = (typeof data !== 'undefined' && data.settings && data.settings.btHeadset) || '';
    const sel = (n) => !!pinned && (flatN(n).includes(flatN(pinned).slice(0, 8)) || flatN(pinned).includes(flatN(n).slice(0, 8)));
    const bat = (name) => { const d = btList.find((b) => flatN(b.name).includes(flatN(name).slice(0, 8)) || flatN(name).includes(flatN(b.name).slice(0, 8))); return d && d.battery != null ? `${d.approx ? '~' : ''}${d.battery}%` : ''; };
    const ov = document.createElement('div'); ov.id = 'hsPick';
    ov.style.cssText = 'position:fixed;inset:0;z-index:400;background:#0009;display:flex;align-items:flex-start;justify-content:center;padding:14vh 16px';
    const rows = src.map((d) => `<button class="hs-row" data-name="${esc(d.name)}" style="display:flex;gap:10px;align-items:center;width:100%;text-align:start;padding:11px 12px;border:0;border-radius:10px;background:${sel(d.name) ? '#2a3550' : '#1b1f28'};color:#fff;font:inherit;cursor:pointer">🎧<b dir="auto" style="flex:1">${esc(d.name)}</b><small style="opacity:.6">${esc(bat(d.name) || '—')}</small>${sel(d.name) ? '<span style="color:#4ade80">✓</span>' : ''}</button>`).join('');
    ov.innerHTML = `<div style="width:100%;max-width:520px;background:#12151c;border:1px solid #2a2f3a;border-radius:16px;padding:16px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="flex:1;font-size:17px">🎧 اختر السماعة</b><button id="hsClose" class="btn ghost sm">✕</button></div><div style="display:flex;flex-direction:column;gap:6px;max-height:58vh;overflow:auto">${rows || '<div style="opacity:.6;text-align:center;padding:16px">ما لقيت سماعة بلوتوث. وصّلها وجرّب.</div>'}</div><button id="hsAuto" class="btn ghost" style="margin-top:10px;width:100%">↩︎ رجّع التلقائي</button><div class="hint" style="margin-top:8px">بعض السماعات (زي G435) تعطي ويندوز رقم تقريبي بس، فيطلع بعلامة ~.</div></div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.onclick = (e) => { if (e.target === ov) close(); };
    ov.querySelector('#hsClose').onclick = close;
    ov.querySelector('#hsAuto').onclick = () => { if (typeof data !== 'undefined' && data.settings) { delete data.settings.btHeadset; save(); } close(); drawChips(); toast('↩︎ رجّعت التلقائي'); };
    ov.querySelectorAll('.hs-row').forEach((b) => b.onclick = () => { if (data.settings) data.settings.btHeadset = b.dataset.name; save(); close(); refreshBattery(true).then(drawChips).catch(drawChips); toast('🎧 ثبّت ' + b.dataset.name); });
  }
  // ---------- low battery: one alert at 30% (again at 15%), bottom-left, even while you're in a game ----------
  // remembered between launches, so opening the app again doesn't repeat the same alert
  const warned = (() => { try { return JSON.parse(localStorage.getItem('sb-lowbat') || '{}'); } catch { return {}; } })();
  const keepWarned = () => { try { localStorage.setItem('sb-lowbat', JSON.stringify(warned)); } catch {} };
  function lowBatteryCheck(list) {
    for (const d of list) {
      const k = d.name, w = warned[k] || 0;
      if (d.pct == null || d.wired) continue; // no level known (a cable, or a device that doesn't tell): never a false alarm
      if (d.charging || d.pct > 35) { if (warned[k]) { delete warned[k]; keepWarned(); } continue; }
      const level = d.pct <= 5 ? 3 : d.pct <= 15 ? 2 : d.pct <= 30 ? 1 : 0;
      if (level > w) {
        warned[k] = level; keepWarned();
        const msg = `${d.name}: باقي ${d.pct}% — اشحنه ${level >= 2 ? 'الحين' : 'قريب'}`;
        // everywhere at once: a note on top of whatever is in front (the game too), a Windows notification,
        // and the phone (if the ntfy notes are on)
        if (pv.batLow) pv.batLow(iconFor(d.name, d.kind), d.name, d.pct, level, !document.hasFocus());
        else if (!document.hasFocus() && pv.overlayNote) pv.overlayNote(iconFor(d.name), 'الشحن قرب يخلص', `${d.name} • ${d.pct}%`);
        let box = document.getElementById('lowBat');
        if (!box) { box = document.createElement('div'); box.id = 'lowBat'; document.body.appendChild(box); }
        box.innerHTML = `<span class="lb-ico">${iconFor(d.name)}</span><div><b>الشحن قرب يخلص</b><small>${esc(d.name)} • ${d.pct}%</small></div><i style="--p:${d.pct}%"></i>`;
        box.classList.add('show');
        clearTimeout(box._t); box._t = setTimeout(() => box.classList.remove('show'), 12000);
        box.onclick = () => box.classList.remove('show');
        pv.log('low battery ' + msg);
      }
    }
  }
  // asked now and then (every 10 minutes during a game, for the low-battery note only), and right away
  // when something is switched on: a controller connects, a headset shows up as a sound device, a USB / HID device appears
  let batT = null, batBusy = false, lastAsk = 0;
  async function refreshBattery(force) {
    if (!inElectron || !batteryOn()) { drawChips(); return; }
    if (batBusy) return;
    batBusy = true; lastAsk = Date.now();
    if (!refreshBattery.asked) { refreshBattery.asked = true; pv.log('battery: asking'); }
    try { btList = await pv.btBattery(force); if (!Array.isArray(btList)) btList = []; } catch (e) { btList = []; pv.log('battery error ' + e.message); }
    batBusy = false;
    drawChips();
    lowBatteryCheck([...btList.map((d) => ({ name: d.name, pct: d.battery, charging: d.charging, wired: d.wired, kind: d.kind })), ...(padBattery ? [padBattery] : [])]);
    if (!refreshBattery.logged || force) { refreshBattery.logged = true; pv.log(`battery: ${JSON.stringify(btList).slice(0, 400)}`); }
  }
  function batteryLoop() {
    clearTimeout(batT);
    const paused = window.SB_PAUSED?.() === 'game';
    batT = setTimeout(async () => { await refreshBattery(false); batteryLoop(); }, paused ? 10 * 60e3 : !document.hasFocus() ? 15 * 60e3 : 3 * 60e3); // (each look starts a PowerShell: every 3 minutes while you're in the app, rarely when you aren't. Coming back to it asks at once, and so does a device you switch on)
  }
  // a device was just switched on / off: ask now, and again a bit later (Windows takes a few seconds to know its battery)
  let soonT = [];
  function batterySoon() {
    if (window.SB_PAUSED?.() === 'game') return;
    soonT.forEach(clearTimeout);
    soonT = [setTimeout(() => refreshBattery(true), 2500), setTimeout(() => refreshBattery(true), 15000)];
  }
  window.addEventListener('focus', () => { if (Date.now() - lastAsk > 60e3) refreshBattery(false); });

  // ---------- PlayStation pads over WebHID ----------
  let hid = null, hidInfo = null; // { type: 'ds4'|'ds5', bt: bool }
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const hexToRgb = (h) => { const m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(h || ''); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : [80, 120, 255]; };
  const accentHex = () => {
    const c = getComputedStyle(document.body).getPropertyValue('--accent').trim();
    if (c.startsWith('#')) return c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c;
    const m = c.match(/\d+/g); return m ? '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('') : '#5078ff';
  };

  async function attach(dev) {
    try {
      if (!dev.opened) await dev.open();
      hid = dev;
      hidInfo = { type: [0x0ce6, 0x0df2].includes(dev.productId) ? 'ds5' : 'ds4', bt: null };
      try { await dev.receiveFeatureReport(hidInfo.type === 'ds4' ? 0x05 : 0x05); } catch {} // asks a Bluetooth pad for full reports
      dev.addEventListener('inputreport', onReport);
      pv.log(`pad: ${dev.productName} (${hidInfo.type})`);
      toast(`🎮 ربطت ${hidInfo.type === 'ds5' ? 'DualSense' : 'DualShock 4'} ✓ الشحن وضوء اليد صاروا يشتغلون`);
      setTimeout(() => syncLight(), 600);
      drawCenter();
    } catch (e) { pv.log(`pad attach failed: ${e.message}`); }
  }
  let lastBatteryDraw = 0;
  function onReport(e) {
    const d = e.data, id = e.reportId;
    if (hidInfo.bt === null) hidInfo.bt = id === 0x11 || id === 0x31;
    let level = null, charging = false;
    if (hidInfo.type === 'ds4') {
      const b = id === 0x11 ? d.getUint8(31) : id === 0x01 && d.byteLength > 30 ? d.getUint8(29) : null;
      if (b !== null) { charging = !!(b & 0x10); level = Math.min(100, Math.round((b & 0x0f) * (charging ? 100 / 11 : 100 / 8))); }
    } else {
      const off = id === 0x31 ? 53 : id === 0x01 && d.byteLength > 53 ? 52 : null;
      if (off !== null) { const b = d.getUint8(off); level = Math.min(100, (b & 0x0f) * 10 + 5); charging = ((b & 0xf0) >> 4) === 1; }
    }
    if (level !== null && Date.now() - lastBatteryDraw > 5000) {
      lastBatteryDraw = Date.now();
      padBattery = { name: hid.productName || 'PlayStation Controller', pct: level, charging };
      drawChips();
      lowBatteryCheck([padBattery]);
      const el = document.getElementById('pcBattery'); if (el) el.textContent = `${level}%${charging ? ' ⚡ يشحن' : ''}`;
    }
  }
  async function output({ rgb = null, rumble = [0, 0] } = {}) {
    if (!hid) return false;
    const [r, g, b] = rgb || hexToRgb(data.pad?.color || accentHex());
    try {
      if (hidInfo.type === 'ds4' && !hidInfo.bt) {
        const p = new Uint8Array(31); p[0] = 0x07; p[3] = rumble[1]; p[4] = rumble[0]; p[5] = r; p[6] = g; p[7] = b;
        await hid.sendReport(0x05, p);
      } else if (hidInfo.type === 'ds4' && hidInfo.bt) {
        const p = new Uint8Array(77); p[0] = 0xa2; p[1] = 0x11; p[2] = 0xc0; p[3] = 0x20; p[4] = 0x07; p[7] = rumble[1]; p[8] = rumble[0]; p[9] = r; p[10] = g; p[11] = b;
        const c = crc32(p.subarray(0, 73)); p[73] = c & 0xff; p[74] = (c >>> 8) & 0xff; p[75] = (c >>> 16) & 0xff; p[76] = (c >>> 24) & 0xff;
        await hid.sendReport(0x11, p.subarray(2));
      } else if (hidInfo.type === 'ds5' && !hidInfo.bt) {
        const p = new Uint8Array(47); p[0] = 0x03; p[1] = 0x04; p[2] = rumble[1]; p[3] = rumble[0]; p[43] = 0x02; p[44] = r; p[45] = g; p[46] = b;
        await hid.sendReport(0x02, p);
      } else {
        const p = new Uint8Array(79); p[0] = 0xa2; p[1] = 0x31; p[2] = 0x10; p[3] = 0x03; p[4] = 0x04; p[5] = rumble[1]; p[6] = rumble[0]; p[46] = 0x02; p[47] = r; p[48] = g; p[49] = b;
        const c = crc32(p.subarray(0, 75)); p[75] = c & 0xff; p[76] = (c >>> 8) & 0xff; p[77] = (c >>> 16) & 0xff; p[78] = (c >>> 24) & 0xff;
        await hid.sendReport(0x31, p.subarray(2));
      }
      return true;
    } catch (e) { pv.log(`pad output failed: ${e.message}`); return false; }
  }
  function syncLight() { if (hid && (data.pad?.autoColor ?? true)) output({ rgb: hexToRgb(accentHex()) }); else if (hid) output(); }
  async function connectPad() {
    if (!navigator.hid) return toast('هذي الميزة تشتغل داخل البرنامج');
    try {
      const [dev] = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x054c }] });
      if (dev) await attach(dev); else toast('ما لقيت يد بلايستيشن متصلة');
    } catch (e) { toast('ما قدرت أوصل لليد'); pv.log(`pad request failed: ${e.message}`); }
  }

  // ---------- Bluetooth: every device paired with the PC, remove one, pair a new one (by hand or by itself) ----------
  const btDlg = document.createElement('dialog'); btDlg.id = 'btCenter'; document.body.appendChild(btDlg);
  let btPaired = null, btFound = [], btScanning = false, btAuto = false, btAutoT = 0, btBusy = '';
  const AUTO_RE = /controller|gamepad|xbox|dualsense|dualshock|wireless controller|joy-?con|pro controller|8bitdo|head|bud|pods|audio|sound|g435|pro x|arctis|wh-|wf-|jbl|beats|mouse|keyboard/i;
  const btIcon = (n) => { const i = iconFor(n); return i === '🔋' ? '📶' : i; };
  const btBattery = (n) => { const f = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, ''); const d = btList.find((b) => f(b.name).includes(f(n).slice(0, 8)) || f(n).includes(f(b.name).slice(0, 8))); return d && d.battery != null ? `${d.approx ? '~' : ''}${d.battery}%` : ''; };
  function drawBt() {
    if (!btDlg.open) return;
    const row = (d, found) => `<div class="bt-row ${d.connected ? 'on' : ''}"><span class="bt-ico">${btIcon(d.name)}</span>
      <div class="bt-name"><b dir="auto">${esc(d.name)}</b><small>${found ? (d.type === 'le' ? 'Bluetooth LE' : 'Bluetooth') + ' • جاهز للاقتران' : d.connected ? '● متصل' : '○ مو متصل'}${!found && btBattery(d.name) ? ' • 🔋 ' + btBattery(d.name) : ''}</small></div>
      ${found ? `<button class="btn primary sm" data-pair="${esc(d.id)}" ${btBusy ? 'disabled' : ''}>${btBusy === d.id ? '⏳ يقترن…' : '🔗 اقتران'}</button>`
        : `<button class="btn ghost sm" data-conn="1" title="ويندوز ما يسمح للبرامج تتصل بالجهاز مباشرة: يفتح لك صفحة البلوتوث تضغط عليه">${d.connected ? '⏏ فصل' : '🔌 اتصال'}</button><button class="btn ghost sm danger" data-unpair="${esc(d.id)}" data-name="${esc(d.name)}" ${btBusy ? 'disabled' : ''}>${btBusy === d.id ? '⏳' : '🗑 احذف'}</button>`}</div>`;
    btDlg.innerHTML = `<h2>📶 أجهزة البلوتوث</h2>
      <div class="pc-sec"><h3>المقترنة بجهازك ${btPaired ? `(${btPaired.length})` : ''} <button class="btn ghost sm" id="btRe">↻</button></h3>
        ${btPaired === null ? '<p class="hint">أجيب الأجهزة…</p>' : btPaired.length ? btPaired.map((d) => row(d)).join('') : '<p class="hint">ما فيه أجهزة مقترنة.</p>'}</div>
      <div class="pc-sec"><h3>جهاز جديد</h3>
        <p class="hint">حط الجهاز على وضع الاقتران (اليد: زر المشاركة + PS، أو زر الاقتران في يد إكس بوكس والسماعة)، بعدين دوّر.</p>
        <div class="pc-row"><button class="btn primary" id="btScan" ${btScanning ? 'disabled' : ''}>${btScanning ? '⏳ أدوّر… (تقريباً ٢٠ ثانية)' : '🔍 دوّر على أجهزة قريبة'}</button>
          <label class="check"><input type="checkbox" id="btAuto" ${btAuto ? 'checked' : ''}> 🤖 اقتران تلقائي: أي يد أو سماعة أو ماوس يطلع، أقترن فيه لحالي</label></div>
        ${btFound.length ? btFound.map((d) => row(d, true)).join('') : btScanning ? '' : '<p class="hint">ما فيه أجهزة جديدة للحين.</p>'}</div>
      <div class="actions"><button class="btn ghost" id="btWin">⚙ إعدادات البلوتوث في ويندوز</button><button class="btn ghost" id="btClose">تم</button></div>`;
    btDlg.querySelector('#btClose').onclick = () => btDlg.close();
    btDlg.querySelector('#btWin').onclick = () => pv.btSettings();
    btDlg.querySelector('#btRe').onclick = () => btLoad();
    btDlg.querySelector('#btScan').onclick = () => btScan();
    btDlg.querySelector('#btAuto').onchange = (e) => { btAuto = e.target.checked; if (btAuto) { toast('🤖 الاقتران التلقائي شغّال: حط الجهاز على وضع الاقتران'); btScan(); } else clearTimeout(btAutoT); };
    btDlg.querySelectorAll('[data-conn]').forEach((b) => b.onclick = () => { pv.btSettings(); toast('فتحت لك بلوتوث ويندوز: اضغط الجهاز واختر اتصال أو فصل'); });
    btDlg.querySelectorAll('[data-unpair]').forEach((b) => b.onclick = async () => {
      if (!confirm(`أحذف ${b.dataset.name} من أجهزة البلوتوث؟ عشان يرجع لازم تقترن فيه من جديد.`)) return;
      btBusy = b.dataset.unpair; drawBt();
      const r = await pv.btUnpair(b.dataset.unpair); btBusy = '';
      toast(r.ok ? `🗑 انحذف ${b.dataset.name}` : `ما قدرت أحذفه (${r.status})`); btLoad();
    });
    btDlg.querySelectorAll('[data-pair]').forEach((b) => b.onclick = () => btPair(btFound.find((d) => d.id === b.dataset.pair)));
  }
  async function btLoad() { const r = await pv.btList(); btPaired = r.ok ? r.devices || [] : []; if (!r.ok) toast(`ما قدرت أقرأ البلوتوث (${r.status})`); drawBt(); }
  async function btPair(d) {
    if (!d || btBusy) return;
    btBusy = d.id; drawBt(); toast(`🔗 أقترن بـ ${d.name}… لو طلع لك طلب من ويندوز وافق عليه`);
    const r = await pv.btPair(d.id); btBusy = '';
    toast(r.ok ? `✓ اقترنت بـ ${d.name}` : `✗ ما اقترن ${d.name} (${r.status}). تأكد إنه على وضع الاقتران`);
    if (r.ok) { btFound = btFound.filter((x) => x.id !== d.id); batterySoon(); }
    btLoad();
  }
  async function btScan() {
    if (btScanning || !btDlg.open) return;
    btScanning = true; drawBt();
    const r = await pv.btScan(10); btScanning = false;
    btFound = r.ok ? (r.devices || []).filter((d) => !(btPaired || []).some((p) => p.name === d.name)) : [];
    drawBt();
    if (btAuto && btDlg.open) {
      const want = btFound.find((d) => AUTO_RE.test(d.name));
      if (want) await btPair(want);
      btAutoT = setTimeout(btScan, 4000); // keeps looking while the window is open
    }
  }
  btDlg.addEventListener('close', () => { clearTimeout(btAutoT); btAuto = false; });
  window.openBtCenter = () => { if (!pv.btList) return toast('هذي الميزة تشتغل داخل البرنامج'); btPaired = null; btFound = []; btDlg.showModal(); drawBt(); btLoad(); };

  // ---------- controller center ----------
  const dlg = document.createElement('dialog');
  dlg.id = 'padCenter';
  document.body.appendChild(dlg);
  let liveTimer = null;
  async function drawCenter() {
    if (!dlg.open) return;
    const ds4 = inElectron ? await pv.ds4Path() : null;
    data.pad ||= { autoColor: true, color: '#5078ff' };
    dlg.innerHTML = `
      <h2>🎮 مركز اليد والأجهزة</h2>
      <div class="pc-sec">
        <h3>جرّب يدك</h3>
        <div id="pcPads"><p class="hint">حرّك اليد أو اضغط أي زر عشان تظهر هنا.</p></div>
        <div class="pc-row"><button class="btn primary" id="pcStandard">✓ اضبطها على الإعدادات العادية</button>
          <span class="hint">A / ✕ للاختيار والدخول، B / ○ للرجوع، والباقي على المعتاد.</span></div>
      </div>
      <div class="pc-sec">
        <h3>الأيادي والأجهزة اللي يعرفها البرنامج</h3>
        <div id="pcGal">${padGallery(((g) => (g ? padType(g.id) : ''))([...(navigator.getGamepads?.() || [])].filter(Boolean)[0]))}</div>
      </div>
      <div class="pc-sec">
        <h3>يد بلايستيشن (DualShock 4 / DualSense)</h3>
        ${hid ? `<div class="pc-row"><b>${esc(hid.productName || 'PlayStation Controller')}</b> <span class="pc-tag">${hidInfo.bt ? 'بلوتوث' : 'سلك'}</span>
            <span>الشحن: <b id="pcBattery">${padBattery ? `${padBattery.pct}%` : '…'}</b></span></div>
          <div class="pc-row"><label class="check"><input type="checkbox" id="pcAuto" ${data.pad.autoColor ? 'checked' : ''}> لون الضوء يمشي مع الثيم</label>
            <input type="color" id="pcColor" value="${data.pad.color}" ${data.pad.autoColor ? 'disabled' : ''}>
            <button class="btn ghost" id="pcRumble">📳 جرّب الاهتزاز</button></div>`
          : `<p class="hint">اربط يد البلايستيشن عشان تشوف شحنها وتغيّر لون ضوئها.</p><button class="btn primary" id="pcConnect">ربط يد بلايستيشن</button>`}
      </div>
      <div class="pc-sec">
        <h3>شحن أجهزة البلوتوث</h3>
        <div>${btList.length ? btList.map((d) => `<div class="pc-row">${iconFor(d.name, d.kind)} ${esc(d.name)} <b>${d.wired ? '🔌 على السلك' : d.battery == null ? '—' : d.approx ? `~${d.battery}%` : `${d.battery}%`}${d.charging ? ' ⚡' : ''}</b></div>`).join('') : '<p class="hint">ما لقيت جهاز يعطي نسبة شحنه الحين. شغّل اليد أو السماعة وتطلع خلال ثواني. (سماعات ولوجيتك تنقرى من الدونقل نفسه، ويد إكس بوكس من ويندوز مباشرة)</p>'}</div>
      </div>
      <div class="pc-sec">
        <h3>DS4Windows</h3>
        <p class="hint">يخلي يد البلايستيشن تشتغل في كل الألعاب كأنها يد إكس بوكس. أول تشغيل يطلب منك يثبّت تعريف ViGEmBus و.NET، وهذي تحتاج موافقتك.</p>
        ${ds4 ? `<button class="btn primary" id="pcDs4">تشغيل DS4Windows</button>` : '<p class="hint">يتجهز… افتح البرنامج من جديد بعد شوي.</p>'}
      </div>
      <div class="actions"><button class="btn ghost" id="pcClose">تم</button><button class="btn ghost" id="pcBt">📶 أجهزة البلوتوث</button><button class="btn ghost" id="pcSettings">⚙ تخصيص الأزرار</button></div>`;
    dlg.querySelector('#pcBt').onclick = () => { dlg.close(); window.openBtCenter(); };
    dlg.querySelector('#pcClose').onclick = () => dlg.close();
    dlg.querySelector('#pcStandard').onclick = async () => {
      data.controls = { ...(data.controls || {}), pad: { ...DEFAULTS.pad } }; controls(); save();
      const r = await (pv.padStandard?.() || Promise.resolve({}));
      toast(r?.cemu ? '✓ رجعت الأزرار العادية، وعدّلت محاكي Wii U عشان A يختار وB يرجع' : '✓ رجعت الأزرار للعادي: A يختار وB يرجع');
    };
    dlg.querySelector('#pcSettings').onclick = () => { dlg.close(); openSettings('controls'); };
    dlg.querySelector('#pcConnect')?.addEventListener('click', connectPad);
    dlg.querySelector('#pcDs4')?.addEventListener('click', () => {
      pv.launch(ds4); toast('▶ فتحت DS4Windows… لو ما بدأ لحاله اضغط Start فيه');
      let done = false; const ok = () => { done = true; toast('✓ DS4Windows شغّال: يدك صارت تشتغل في كل الألعاب'); };
      window.addEventListener('sb-pad', ok, { once: true });
      setTimeout(async () => { window.removeEventListener('sb-pad', ok); if (done) return; ds4On = !!(await pv.ds4On?.().catch(() => false)); toast(ds4On ? '✓ DS4Windows شغّال. لو اليد ما تتحرك: شغّلها (زر PS) أو اضغط Start فيه' : '✗ DS4Windows ما اشتغل، جرّب تفتحه مرة ثانية'); }, 15000);
    });
    dlg.querySelector('#pcRumble')?.addEventListener('click', async () => { await output({ rumble: [200, 120] }); setTimeout(() => output(), 500); });
    dlg.querySelector('#pcAuto')?.addEventListener('change', (e) => { data.pad.autoColor = e.target.checked; save(); dlg.querySelector('#pcColor').disabled = e.target.checked; syncLight(); });
    dlg.querySelector('#pcColor')?.addEventListener('input', (e) => { data.pad.color = e.target.value; save(); output(); });
  }
  // A drawn controller that lights up as you press, in the layout of the one you hold:
  // Xbox, PlayStation, Switch Pro, two Joy-Cons, one Joy-Con held sideways, or any other pad
  const padType = (id) => {
    const t = String(id || '');
    if (/057e/i.test(t) || /joy-?con|pro controller|nintendo|switch/i.test(t)) {
      if (/joy-?con \(l\/r\)|200e/i.test(t)) return 'ns2';
      if (/joy-?con \(l\)|2006/i.test(t)) return 'nsl';
      if (/joy-?con \(r\)|2007/i.test(t)) return 'nsr';
      return 'nspro';
    }
    if (isPs(t)) return 'ps';
    if (/xbox|xinput|045e/i.test(t)) return 'xb';
    return 'gen';
  };
  const PAD_TYPES = {
    xb: { name: 'يد إكس بوكس', sub: 'Xbox Series / One / 360 — سلك أو بلوتوث أو دونقل', works: 'الأزرار • الشحن من ويندوز • الاهتزاز' },
    ps: { name: 'يد بلايستيشن', sub: 'DualShock 4 / DualSense / DualSense Edge', works: 'الأزرار • الشحن • لون الضوء • الاهتزاز • DS4Windows للألعاب' },
    nspro: { name: 'يد سويتش برو', sub: 'Nintendo Switch Pro Controller', works: 'الأزرار • تنقرى بالبلوتوث أو السلك' },
    ns2: { name: 'جوي كون (ثنتين مع بعض)', sub: 'Joy-Con L + R كيد وحدة', works: 'الأزرار • تحتاج BetterJoy أو Steam عشان تصير يد وحدة' },
    nsl: { name: 'جوي كون يسار (بالعرض)', sub: 'Joy-Con (L) لحالها', works: 'الأزرار • مناسبة للعب ثنين' },
    nsr: { name: 'جوي كون يمين (بالعرض)', sub: 'Joy-Con (R) لحالها', works: 'الأزرار • مناسبة للعب ثنين' },
    gen: { name: 'أي يد ثانية', sub: '8BitDo، Logitech F310، يد عامة…', works: 'الأزرار (تقدر تعيّنها من تخصيص الأزرار)' },
  };
  const padSvg = (type) => {
    const stick = (n, x, y, r = 22) => `<circle class="pad-ring" cx="${x}" cy="${y}" r="${r + 12}"/><circle id="ps${n}" class="pad-stick" data-x="${x}" data-y="${y}" cx="${x}" cy="${y}" r="${r}"/>`;
    const dpad = (x, y) => `<g id="pdpad"><rect id="pb12" class="pad-btn" x="${x - 11}" y="${y - 38}" width="22" height="28" rx="4"/><rect id="pb13" class="pad-btn" x="${x - 11}" y="${y + 10}" width="22" height="28" rx="4"/>
      <rect id="pb14" class="pad-btn" x="${x - 38}" y="${y - 11}" width="28" height="22" rx="4"/><rect id="pb15" class="pad-btn" x="${x + 10}" y="${y - 11}" width="28" height="22" rx="4"/></g>`;
    const arrows = (x, y) => [[12, 0, -26], [14, -26, 0], [15, 26, 0], [13, 0, 26]].map(([i, dx, dy]) => `<circle id="pb${i}" class="pad-btn" cx="${x + dx}" cy="${y + dy}" r="12"/>`).join(''); // Joy-Con: four round buttons
    // positions: top, left, right, bottom (the browser numbers them 3, 2, 1, 0 on every pad)
    const face = (x, y, L, r = 16, g = 30) => [[3, 0, -g], [2, -g, 0], [1, g, 0], [0, 0, g]].map(([i, dx, dy], k) =>
      `<circle id="pb${i}" class="pad-btn face f${i}" cx="${x + dx}" cy="${y + dy}" r="${r}"/><text x="${x + dx}" y="${y + dy + 6}" class="pad-lbl">${L[k]}</text>`).join('');
    const top = (l1 = 'LB', l2 = 'LT', r1 = 'RB', r2 = 'RT') => `<rect id="pb6" class="pad-trig" x="96" y="20" width="80" height="26" rx="10"/><rect id="pb6f" class="pad-trig-fill" x="96" y="20" width="0" height="26" rx="10"/>
      <rect id="pb7" class="pad-trig" x="344" y="20" width="80" height="26" rx="10"/><rect id="pb7f" class="pad-trig-fill" x="344" y="20" width="0" height="26" rx="10"/>
      <rect id="pb4" class="pad-btn" x="100" y="52" width="90" height="16" rx="8"/><rect id="pb5" class="pad-btn" x="330" y="52" width="90" height="16" rx="8"/>
      <text x="136" y="38" class="pad-sm">${l2}</text><text x="384" y="38" class="pad-sm">${r2}</text>`;
    const XB_BODY = 'M120 70 C90 70 70 85 58 110 C40 150 22 225 24 268 C26 300 46 318 74 316 C100 314 116 290 132 262 C146 238 162 226 190 226 L330 226 C358 226 374 238 388 262 C404 290 420 314 446 316 C474 318 494 300 496 268 C498 225 480 150 462 110 C450 85 430 70 400 70 Z';
    const open = (c) => `<svg class="pad-svg ${c}" data-type="${c}" viewBox="0 0 520 330">`;
    switch (type) {
      case 'ps': return `${open('ps')}${top('L1', 'L2', 'R1', 'R2')}
        <path class="pad-body" d="M130 74 L390 74 C430 74 455 90 468 120 C488 170 500 240 498 280 C496 312 474 326 450 320 C428 314 416 294 402 268 L372 228 L148 228 L118 268 C104 294 92 314 70 320 C46 326 24 312 22 280 C20 240 32 170 52 120 C65 90 90 74 130 74 Z"/>
        <rect id="pb17" class="pad-btn" x="205" y="84" width="110" height="60" rx="10"/><rect class="pad-light" x="215" y="78" width="90" height="5" rx="2"/>
        <rect id="pb8" class="pad-btn" x="176" y="86" width="12" height="22" rx="5"/><rect id="pb9" class="pad-btn" x="332" y="86" width="12" height="22" rx="5"/>
        ${dpad(132, 140)}${face(388, 140, ['△', '□', '○', '✕'])}${stick(0, 205, 196)}${stick(1, 315, 196)}
        <circle id="pb16" class="pad-btn" cx="260" cy="170" r="12"/></svg>`;
      case 'nspro': return `${open('nspro')}${top('L', 'ZL', 'R', 'ZR')}
        <path class="pad-body" d="${XB_BODY}"/>
        ${stick(0, 140, 132)}${dpad(198, 196)}${stick(1, 322, 196)}${face(392, 132, ['X', 'Y', 'A', 'B'])}
        <rect id="pb8" class="pad-btn" x="222" y="100" width="20" height="8" rx="3"/><rect id="pb9" class="pad-btn" x="278" y="96" width="8" height="20" rx="3"/><rect class="pad-btn" x="272" y="102" width="20" height="8" rx="3" pointer-events="none"/>
        <circle id="pb16" class="pad-btn" cx="286" cy="140" r="11"/><rect id="pb17" class="pad-btn" x="226" y="132" width="16" height="16" rx="3"/></svg>`;
      case 'ns2': return `${open('ns2')}${top('L', 'ZL', 'R', 'ZR')}
        <path class="pad-body joy-l" d="M180 70 L240 70 L240 300 L180 300 C130 300 100 270 100 230 L100 140 C100 100 130 70 180 70 Z"/>
        <path class="pad-body joy-r" d="M280 70 L340 70 C390 70 420 100 420 140 L420 230 C420 270 390 300 340 300 L280 300 Z"/>
        ${stick(0, 170, 125, 20)}${arrows(170, 215)}${face(350, 125, ['X', 'Y', 'A', 'B'], 13, 25)}${stick(1, 350, 215, 20)}
        <rect id="pb8" class="pad-btn" x="214" y="88" width="18" height="7" rx="3"/><rect id="pb9" class="pad-btn" x="300" y="84" width="7" height="18" rx="3"/>
        <rect id="pb17" class="pad-btn" x="212" y="262" width="14" height="14" rx="3"/><circle id="pb16" class="pad-btn" cx="300" cy="268" r="10"/></svg>`;
      case 'nsl': case 'nsr': return `${open(type)}
        <rect class="pad-body ${type === 'nsl' ? 'joy-l' : 'joy-r'}" x="110" y="110" width="300" height="130" rx="62"/>
        <rect id="pb4" class="pad-btn" x="170" y="102" width="60" height="10" rx="4"/><rect id="pb5" class="pad-btn" x="290" y="102" width="60" height="10" rx="4"/>
        <text x="200" y="96" class="pad-sm">SL</text><text x="320" y="96" class="pad-sm">SR</text>
        ${stick(0, 190, 175, 20)}${face(330, 175, ['', '', '', ''], 12, 24)}
        <rect id="pb9" class="pad-btn" x="128" y="168" width="8" height="16" rx="3"/><circle id="pb16" class="pad-btn" cx="390" cy="175" r="9"/></svg>`;
      default: { const gen = type === 'gen'; return `${open(gen ? 'gen' : 'xb')}${top()}
        <path class="pad-body" d="${XB_BODY}"/>
        ${stick(0, 140, 132)}${dpad(198, 196)}${stick(1, 322, 196)}${face(392, 132, gen ? ['4', '3', '2', '1'] : ['Y', 'X', 'B', 'A'])}
        <rect id="pb8" class="pad-btn" x="222" y="124" width="24" height="14" rx="7"/><rect id="pb9" class="pad-btn" x="274" y="124" width="24" height="14" rx="7"/>
        <circle id="pb16" class="pad-btn guide" cx="260" cy="92" r="15"/></svg>`; }
    }
  };
  // every kind of controller the app knows, drawn, with what works on each
  const padGallery = (cur) => `<div class="pad-gal">${Object.entries(PAD_TYPES).map(([k, t]) => `
    <div class="pg-card ${k === cur ? 'on' : ''}">${padSvg(k).replace(/ id="[^"]*"/g, '')}<b>${t.name}${k === cur ? ' <span class="pc-tag">متصلة ✓</span>' : ''}</b><small dir="auto">${t.sub}</small><small class="pg-works" dir="auto">${t.works}</small></div>`).join('')}
    <div class="pg-card"><div class="pg-ico">🎧</div><b>سماعات وماوسات</b><small>Logitech (PRO X 2، G435…)، وأي سماعة بلوتوث</small><small class="pg-works">الشحن فوق • تنبيه لما يقرب يخلص</small></div>
  </div>`;
  let lastPressed = '';
  function livePads() {
    const box = document.getElementById('pcPads');
    if (!box || !dlg.open) return;
    const p = [...(navigator.getGamepads?.() || [])].filter(Boolean)[0];
    if (!p) { if (!box.querySelector('.hint')) box.innerHTML = '<p class="hint">حرّك اليد أو اضغط أي زر عشان تظهر هنا.</p>'; return; }
    const type = padType(p.id), ps = type === 'ps';
    if (box.querySelector('.pad-svg')?.dataset.type !== (type === 'gen' ? 'gen' : type)) {
      box.innerHTML = padSvg(type) + `<div class="pad-name"></div><div class="pad-kind">${PAD_TYPES[type].name}</div><div class="pad-last">اضغط أي زر…</div>`;
      const g = document.getElementById('pcGal'); if (g) g.innerHTML = padGallery(type);
    }
    box.classList.toggle('ps', ps); box.classList.toggle('ns', type.startsWith('ns'));
    box.querySelector('.pad-name').textContent = p.id.replace(/\(.*?\)/g, '').trim() || 'يد تحكم';
    p.buttons.forEach((b, i) => {
      const el = box.querySelector('#pb' + i); if (el) el.classList.toggle('on', b.pressed || b.value > 0.5);
      if (b.pressed && lastPressed !== i) { lastPressed = i; box.querySelector('.pad-last').textContent = `ضغطت: ${PAD_NAMES[i] || 'زر ' + i}${controls().pad ? (Object.entries(controls().pad).find(([, v]) => v === i) ? ` ← ${ACTIONS[Object.entries(controls().pad).find(([, v]) => v === i)[0]]}` : '') : ''}`; }
    });
    [6, 7].forEach((i) => { const f = box.querySelector(`#pb${i}f`); if (f) f.setAttribute('width', String(80 * (p.buttons[i]?.value || 0))); });
    [0, 1].forEach((n) => {
      const s2 = box.querySelector('#ps' + n); if (!s2) return;
      const cx = +s2.dataset.x, cy = +s2.dataset.y;
      s2.setAttribute('cx', String(cx + (p.axes[n * 2] || 0) * 14)); s2.setAttribute('cy', String(cy + (p.axes[n * 2 + 1] || 0) * 14));
      s2.classList.toggle('on', !!p.buttons[10 + n]?.pressed || Math.hypot(p.axes[n * 2] || 0, p.axes[n * 2 + 1] || 0) > 0.3);
    });
  }
  window.openPadCenter = () => { dlg.showModal(); drawCenter(); clearInterval(liveTimer); liveTimer = setInterval(livePads, 50); refreshBattery(true).then(drawCenter); };
  dlg.addEventListener('close', () => clearInterval(liveTimer));

  // ---------- custom controls (settings tab) ----------
  window.renderControlSettings = (box) => {
    const c = controls();
    const padSel = (act) => `<select data-pad="${act}"><option value="">—</option>${Object.entries(PAD_NAMES).map(([i, n]) => `<option value="${i}" ${String(c.pad[act]) === i ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const mouseSel = (k) => `<select data-mouse="${k}"><option value="">لا شي</option>${Object.entries(ACTIONS).map(([a, n]) => `<option value="${a}" ${c.mouse[k] === a ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    box.innerHTML = `
      <h3>🎮 اليد</h3>
      <div class="ctl-grid">${Object.entries(ACTIONS).map(([a, n]) => `<span>${n}</span>${padSel(a)}`).join('')}</div>
      <p class="hint">الأسهم وعصا التحكم اليسار للتنقل دايماً.</p>
      <h3>⌨ الكيبورد</h3>
      <div class="ctl-grid">${Object.entries(ACTIONS).map(([a, n]) => `<span>${n}</span><button type="button" class="btn ghost keycap" data-key="${a}">${esc(c.keys[a] || '—')}</button>`).join('')}</div>
      <p class="hint">اضغط على الزر ثم اضغط المفتاح اللي تبغاه. (Delete يمسحه)</p>
      <h3>🖱 الماوس</h3>
      <div class="ctl-grid">
        <span>زر الماوس الجانبي الخلفي</span>${mouseSel('side1')}
        <span>زر الماوس الجانبي الأمامي</span>${mouseSel('side2')}
      </div>
      <label class="check"><input type="checkbox" data-opt="wheelStrip" ${c.mouse.wheelStrip ? 'checked' : ''}> عجلة الماوس تتنقل بين الصفحات في الرئيسية</label>
      <label class="check"><input type="checkbox" data-opt="clickPlays" ${c.mouse.clickPlays ? 'checked' : ''}> الضغط على اللعبة يشغّلها على طول (بدل صفحة اللعبة)</label>
      <div class="actions"><button type="button" class="btn ghost" id="ctlReset">↺ رجّع الافتراضي</button></div>`;
    box.querySelectorAll('[data-pad]').forEach((s) => s.onchange = () => { c.pad[s.dataset.pad] = s.value === '' ? null : Number(s.value); save(); });
    box.querySelectorAll('[data-mouse]').forEach((s) => s.onchange = () => { c.mouse[s.dataset.mouse] = s.value; save(); });
    box.querySelectorAll('[data-opt]').forEach((s) => s.onchange = () => { c.mouse[s.dataset.opt] = s.checked; save(); });
    box.querySelectorAll('.keycap').forEach((b) => b.onclick = () => {
      b.textContent = 'اضغط مفتاح…'; b.classList.add('wait');
      const h = (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        window.removeEventListener('keydown', h, true);
        c.keys[b.dataset.key] = e.key === 'Delete' ? '' : e.key; save();
        b.textContent = c.keys[b.dataset.key] || '—'; b.classList.remove('wait');
      };
      window.addEventListener('keydown', h, true);
    });
    box.querySelector('#ctlReset').onclick = () => { data.controls = {}; controls(); save(); window.renderControlSettings(box); toast('رجعت الأزرار للافتراضي'); };
  };

  window.Pad = {
    init() {
      controls();
      data.pad ||= { autoColor: true, color: '#5078ff' };
      // older versions switched the battery off on first start when the headset / pad happened to be off: on again, once
      if (!data.settings.batteryBack) { data.settings.batteryBack = 1; if (data.settings.plugins?.battery === false) delete data.settings.plugins.battery; save(); }
      pv.log('battery: init');
      refreshBattery(true).then(batteryLoop);
      // say so when a controller connects or drops, and what kind it is (also a PlayStation pad going through DS4Windows)
      const padNote = (msg) => { toast(msg); pv.log('controller: ' + msg); if (!document.hasFocus()) pv.overlayNote?.('🎮', msg, ''); };
      const padLabel = (id) => { const t = padType(id); return t === 'ps' && !PS_RE.test(id) ? 'يد بلايستيشن (عن طريق DS4Windows)' : PAD_TYPES[t].name; };
      const seenPads = new Set();
      window.addEventListener('gamepadconnected', async (e) => {
        ds4On = !!(await pv.ds4On?.().catch(() => false));
        if (!seenPads.has(e.gamepad.index)) { seenPads.add(e.gamepad.index); padNote(`🎮 ${padLabel(e.gamepad.id)} اتصلت ✓`); }
        window.dispatchEvent(new Event('sb-pad'));
        drawChips(); batterySoon();
      });
      window.addEventListener('gamepaddisconnected', (e) => { seenPads.delete(e.gamepad.index); padNote(`🎮 ${padLabel(e.gamepad.id)} انفصلت`); drawChips(); batterySoon(); });
      navigator.mediaDevices?.addEventListener?.('devicechange', batterySoon); // a headset switched on shows up as a sound device
      navigator.usb?.addEventListener?.('connect', batterySoon);
      navigator.hid?.getDevices().then((ds) => { const d = ds.find((x) => x.vendorId === 0x054c); if (d) attach(d); }).catch(() => {});
      navigator.hid?.addEventListener('connect', (e) => { if (e.device.vendorId === 0x054c) attach(e.device); batterySoon(); });
      navigator.hid?.addEventListener('disconnect', (e) => { if (e.device === hid) { hid = null; padBattery = null; drawChips(); } });
    },
    syncLight,
    setWireless(list) { wireless = list || []; drawChips(); },
    refresh: (force) => refreshBattery(force), redraw: () => drawChips(), list: () => btList, chips: () => (batteryOn() ? lastAll : []),
    PAD_NAMES, ACTIONS,
  };
  // safety net: if the start-up didn't ask for the batteries (it happened), ask 10 s after the window opens
  setTimeout(() => { if (!lastAsk && inElectron) { pv.log('battery: late start'); refreshBattery(true).then(batteryLoop); } }, 10000);
})();
