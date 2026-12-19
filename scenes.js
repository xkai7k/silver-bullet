// Animated background scenes, one per theme. Everything is drawn here (SVG + CSS), no outside images.
(() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = (a, b) => a + rnd() * (b - a);
  const svg = (inner, extra = '') => `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" ${extra}>${inner}</svg>`;
  const parts = (cls, n, style) => Array.from({ length: n }, (_, i) => `<i class="${cls}" style="${style(i)}"></i>`).join('');

  function skyline(y, color, minH, maxH, windows, wColor) {
    let x = -20, out = '';
    while (x < 1620) {
      const w = R(40, 110), h = R(minH, maxH);
      out += `<rect x="${x.toFixed(0)}" y="${(y - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 200).toFixed(0)}" fill="${color}"/>`;
      if (rnd() < 0.3) out += `<rect x="${(x + w / 2 - 2).toFixed(0)}" y="${(y - h - R(20, 60)).toFixed(0)}" width="3" height="80" fill="${color}"/>`;
      if (windows) for (let wy = y - h + 12; wy < y - 8; wy += 14) for (let wx = x + 8; wx < x + w - 8; wx += 12) {
        if (rnd() < windows) out += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="5" height="6" fill="${wColor}" opacity="${R(0.35, 0.95).toFixed(2)}"/>`;
      }
      x += w + R(2, 14);
    }
    return out;
  }
  function hills(y, amp, color, n = 5) {
    let d = `M0 900 L0 ${y}`;
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 1600, cy = y + R(-amp, amp);
      d += ` Q ${x - 1600 / n / 2} ${cy - amp} ${x} ${cy}`;
    }
    return `<path d="${d} L1600 900 Z" fill="${color}"/>`;
  }
  // a palm in silhouette: a curved, tapering, ringed trunk and drooping fronds made of many leaflets (not sticks)
  function palm(x, y, s, color) {
    const lean = R(-60, 60) * s, h = 330 * s, tx = x + lean, ty = y - h;
    const q = (t, a, c, b) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b; // quadratic bezier
    const cx = x + lean * 0.15, cy = y - h * 0.55;
    // trunk: left and right edges of a tapering band along the curve
    const L = [], Rr = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, px = q(t, x, cx, tx), py = q(t, y, cy, ty), w = (17 - 8 * t) * s;
      const dx = q(Math.min(1, t + 0.01), x, cx, tx) - px, dy = q(Math.min(1, t + 0.01), y, cy, ty) - py, n = Math.hypot(dx, dy) || 1;
      L.push(`${(px - (dy / n) * -w / 2).toFixed(1)},${(py + (dx / n) * -w / 2).toFixed(1)}`);
      Rr.unshift(`${(px + (dy / n) * -w / 2).toFixed(1)},${(py - (dx / n) * -w / 2).toFixed(1)}`);
    }
    let out = `<polygon points="${L.concat(Rr).join(' ')}" fill="${color}"/>`;
    for (let i = 1; i < 14; i++) { const t = i / 14, px = q(t, x, cx, tx), py = q(t, y, cy, ty), w = (17 - 8 * t) * s; out += `<path d="M${(px - w / 2).toFixed(1)} ${py.toFixed(1)} q${(w / 2).toFixed(1)} ${(3 * s).toFixed(1)} ${w.toFixed(1)} 0" stroke="rgba(255,255,255,.07)" stroke-width="${(1.4 * s).toFixed(1)}" fill="none"/>`; }
    // fronds
    const angles = [-172, -150, -128, -104, -80, -56, -32, -10, 8];
    for (const a0 of angles) {
      const a = (a0 + R(-6, 6)) * Math.PI / 180, len = R(150, 200) * s;
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.55 + len * 0.42; // tips droop
      const mx = tx + Math.cos(a) * len * 0.5, my = ty + Math.sin(a) * len * 0.5 - 18 * s;
      out += `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="${color}" stroke-width="${(4 * s).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
      let leaves = '';
      for (let k = 2; k <= 16; k++) {
        const t = k / 17, px = q(t, tx, mx, ex), py = q(t, ty, my, ey);
        const dx = q(t + 0.02, tx, mx, ex) - px, dy = q(t + 0.02, ty, my, ey) - py, n = Math.hypot(dx, dy) || 1;
        const ll = (30 - 18 * t) * s, nx = -dy / n, ny = dx / n;
        for (const side of [1, -1]) {
          const lx = px + nx * ll * side + dx / n * ll * 0.5, ly = py + ny * ll * side + Math.abs(ny * ll) * 0.6 + 6 * s; // leaflets hang down a little
          leaves += `M${px.toFixed(1)} ${py.toFixed(1)} L${lx.toFixed(1)} ${ly.toFixed(1)} L${(px + dx / n * 5 * s).toFixed(1)} ${(py + dy / n * 5 * s).toFixed(1)} Z `;
        }
      }
      out += `<path d="${leaves}" fill="${color}"/>`;
    }
    out += `<circle cx="${tx.toFixed(1)}" cy="${(ty + 4 * s).toFixed(1)}" r="${(11 * s).toFixed(1)}" fill="${color}"/>`;
    return out;
  }
  function pixelTerrain(base, block) {
    let out = '', h = 4;
    for (let x = 0; x < 1600; x += block) {
      h = Math.max(2, Math.min(9, h + Math.round(R(-1.4, 1.4))));
      const top = base - h * block;
      out += `<rect x="${x}" y="${top}" width="${block}" height="${block}" fill="#5d9b32"/><rect x="${x}" y="${top + block * 0.7}" width="${block}" height="${block * 0.3}" fill="#4f8a2a"/>`;
      for (let y = top + block; y < 900; y += block) { const stone = y > base + block * 2; out += `<rect x="${x}" y="${y}" width="${block}" height="${block}" fill="${stone ? '#7a7a7a' : '#8a6446'}"/><rect x="${x}" y="${y}" width="${block}" height="${block * 0.12}" fill="${stone ? '#8c8c8c' : '#9a7152'}"/>`; }
      if (rnd() < 0.12) { // a little tree
        out += `<rect x="${x + block * 0.35}" y="${top - block * 3}" width="${block * 0.3}" height="${block * 3}" fill="#6b4a2b"/>`;
        out += `<rect x="${x - block}" y="${top - block * 5}" width="${block * 3}" height="${block * 2.4}" fill="#3f7d22"/>`;
      }
    }
    return out;
  }

  function najdiTown(base, color, light) {
    // Najdi mud houses: flat roofs with stepped triangle crenellations and small triangle vents
    let x = -30, out = '';
    while (x < 1640) {
      const w = R(90, 210), h = R(110, 260), top = base - h;
      out += `<rect x="${x.toFixed(0)}" y="${top.toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 300).toFixed(0)}" fill="${color}"/>`;
      for (let cx = x + 4; cx < x + w - 10; cx += 18) out += `<polygon points="${cx},${top} ${cx + 7},${top - 12} ${cx + 14},${top}" fill="${color}"/>`;
      for (let r = 0; r < 2; r++) for (let vx = x + 16; vx < x + w - 20; vx += 30) {
        if (rnd() < 0.55) out += `<polygon points="${vx},${top + 30 + r * 18} ${vx + 6},${top + 20 + r * 18} ${vx + 12},${top + 30 + r * 18}" fill="${light}" opacity="${R(0.5, 0.95).toFixed(2)}"/>`;
      }
      if (rnd() < 0.5) out += `<rect x="${(x + w / 2 - 14).toFixed(0)}" y="${(base - 54).toFixed(0)}" width="28" height="54" rx="2" fill="#2a1406"/>`;
      if (rnd() < 0.18) { const tw = 46; out += `<rect x="${(x + w - tw).toFixed(0)}" y="${(top - 90).toFixed(0)}" width="${tw}" height="92" fill="${color}"/>`; for (let cx = x + w - tw + 3; cx < x + w - 8; cx += 14) out += `<polygon points="${cx},${top - 90} ${cx + 5},${top - 100} ${cx + 10},${top - 90}" fill="${color}"/>`; }
      x += w + R(-6, 24);
    }
    return out;
  }
  function ship(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})" class="ship">
      <path d="M-160 0 Q-150 46 -110 52 L120 52 Q170 40 190 -6 Z" fill="#3b2412"/>
      <path d="M-160 0 L190 -6" stroke="#5c3a1c" stroke-width="6"/>
      <rect x="-12" y="-250" width="10" height="250" fill="#4a2e16"/><rect x="-102" y="-170" width="8" height="170" fill="#4a2e16"/><rect x="88" y="-150" width="8" height="150" fill="#4a2e16"/>
      <path d="M-70 -236 Q0 -210 64 -236 L60 -110 Q0 -90 -66 -110 Z" fill="#f1e6cf"/><path d="M-140 -160 Q-98 -146 -56 -160 L-58 -70 Q-98 -60 -138 -70 Z" fill="#efe2c8"/>
      <path d="M56 -140 Q92 -128 128 -140 L126 -64 Q92 -54 58 -64 Z" fill="#efe2c8"/>
      <path d="M-4 -250 L40 -262 L-4 -274 Z" fill="#c8102e"/>
      ${Array.from({ length: 6 }, (_, i) => `<circle cx="${-110 + i * 42}" cy="24" r="6" fill="#1d1209"/>`).join('')}
    </g>`;
  }

  const SCENES = {
    glass: () => `<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>`,
    aero: () => svg(hills(760, 30, 'rgba(110,200,90,.85)', 4) + hills(820, 20, 'rgba(70,170,70,.95)', 5)) +
      parts('bubble', 16, () => `left:${R(0, 100)}%;width:${R(18, 70)}px;animation-duration:${R(14, 30)}s;animation-delay:-${R(0, 30)}s`),
    wood: () => `<div class="lamp"></div>` + parts('mote', 26, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(10, 22)}s;animation-delay:-${R(0, 20)}s`),
    jazz: () => `<div class="spot s1"></div><div class="spot s2"></div>` + svg(`<rect x="0" y="800" width="1600" height="100" fill="rgba(80,30,40,.55)"/><rect x="0" y="796" width="1600" height="4" fill="rgba(212,175,55,.5)"/>`) +
      parts('note', 14, (i) => `left:${R(4, 96)}%;animation-duration:${R(12, 22)}s;animation-delay:-${R(0, 22)}s;font-size:${R(18, 34)}px`).replace(/<\/i>/g, (m, o) => (rnd() < 0.5 ? '♪' : '♫') + m),
    neon: () => `<div class="horizon"></div><div class="grid-floor"></div>`,
    calm: () => svg(hills(640, 40, 'rgba(170,200,160,.55)', 3) + hills(720, 35, 'rgba(130,175,125,.7)', 4) + hills(800, 25, 'rgba(95,143,107,.85)', 5)) +
      parts('cloud', 4, () => `top:${R(5, 30)}%;animation-duration:${R(70, 120)}s;animation-delay:-${R(0, 100)}s;transform:scale(${R(0.6, 1.3).toFixed(2)})`),
    classic: () => parts('star', 60, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(2, 5)}s;animation-delay:-${R(0, 5)}s`),
    cyber: () => svg(
      `<defs><linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff003c" stop-opacity=".0"/><stop offset="1" stop-color="#ff003c" stop-opacity=".25"/></linearGradient></defs>` +
      skyline(860, '#0f1020', 180, 520, 0, '') + skyline(900, '#06060c', 120, 360, 0.18, '#fcee0a') +
      `<rect x="0" y="600" width="1600" height="300" fill="url(#cf)"/>` +
      `<rect x="1180" y="330" width="150" height="46" rx="4" fill="none" stroke="#00f0ff" stroke-width="3" class="flicker"/><rect x="230" y="400" width="110" height="34" rx="4" fill="none" stroke="#ff003c" stroke-width="3" class="flicker f2"/>`) +
      parts('rain', 70, () => `left:${R(0, 100)}%;animation-duration:${R(0.5, 1.1).toFixed(2)}s;animation-delay:-${R(0, 1).toFixed(2)}s;opacity:${R(0.2, 0.6).toFixed(2)}`),
    miami: () => `<div class="sun"></div>` + svg(
      `<rect x="0" y="640" width="1600" height="260" fill="rgba(40,10,70,.85)"/>` +
      palm(170, 900, 1.25, '#1a0626') + palm(330, 900, 0.9, '#1a0626') + palm(1430, 900, 1.35, '#1a0626') + palm(1270, 900, 0.85, '#1a0626')) +
      `<div class="grid-floor miami-grid"></div>`,
    farm: () => `<div class="sun farm-sun"></div>` + svg(
      hills(560, 40, '#8cc56a', 3) + hills(650, 30, '#6fb043', 4) +
      `<g fill="#9c6a3a">${Array.from({ length: 34 }, (_, i) => `<rect x="${i * 48}" y="690" width="10" height="60"/>`).join('')}<rect x="0" y="702" width="1600" height="8"/><rect x="0" y="728" width="1600" height="8"/></g>` +
      `<g>${Array.from({ length: 5 }, () => { const x = R(60, 1540), s = R(0.7, 1.2); return `<rect x="${x - 6 * s}" y="${600 - 60 * s}" width="${12 * s}" height="${60 * s}" fill="#7a4e2a"/><circle cx="${x}" cy="${600 - 80 * s}" r="${36 * s}" fill="#3f8a2e"/><circle cx="${x - 20 * s}" cy="${600 - 64 * s}" r="${24 * s}" fill="#4d9a34"/>`; }).join('')}</g>` +
      hills(780, 18, '#5a9a36', 6)) +
      parts('cloud pixel', 4, () => `top:${R(4, 26)}%;animation-duration:${R(60, 110)}s;animation-delay:-${R(0, 100)}s`) +
      parts('leaf', 10, () => `left:${R(0, 100)}%;animation-duration:${R(9, 16)}s;animation-delay:-${R(0, 16)}s`),
    blocks: () => svg(pixelTerrain(780, 52), 'shape-rendering="crispEdges"') +
      parts('cloud block', 4, () => `top:${R(4, 22)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s`),
    arcade: () => parts('star', 80, () => `left:${R(0, 100)}%;top:${R(0, 70)}%;animation-duration:${R(1.5, 4)}s;animation-delay:-${R(0, 4)}s`) +
      svg(`<g fill="#2a1a66" shape-rendering="crispEdges">${Array.from({ length: 40 }, (_, i) => { const h = R(60, 220); return `<rect x="${i * 40}" y="${640 - h}" width="40" height="${h}"/>`; }).join('')}</g>`) +
      `<div class="grid-floor arcade-grid"></div>`,
    souls: () => svg(
      hills(560, 70, '#17130f', 4) +
      `<g fill="#0c0a08"><rect x="980" y="300" width="70" height="330"/><rect x="1060" y="380" width="120" height="250"/><polygon points="980,300 1015,230 1050,300"/><rect x="1190" y="260" width="55" height="370"/><polygon points="1190,260 1217,190 1245,260"/><rect x="1250" y="420" width="150" height="210"/>` +
      `<rect x="1100" y="340" width="12" height="40"/><rect x="1130" y="340" width="12" height="40"/></g>` +
      hills(700, 40, '#0e0c0a', 5) + hills(800, 25, '#080706', 6)) +
      `<div class="moon"></div><div class="fog f1"></div><div class="fog f2"></div>` +
      parts('ember', 34, () => `left:${R(0, 100)}%;animation-duration:${R(6, 14)}s;animation-delay:-${R(0, 14)}s;--dx:${R(-80, 80).toFixed(0)}px`),
  };

  // ----- new themes -----
  SCENES.pirate = () => `<div class="sun pirate-sun"></div>` + parts('cloud', 5, () => `top:${R(4, 30)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s;transform:scale(${R(0.6, 1.2).toFixed(2)})`) +
    parts('gull', 5, () => `top:${R(8, 34)}%;animation-duration:${R(22, 40)}s;animation-delay:-${R(0, 40)}s`).replace(/<\/i>/g, 'ˇ</i>') +
    svg(`<defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b8fb0"/><stop offset="1" stop-color="#0b3e5c"/></linearGradient></defs>
      <rect x="0" y="600" width="1600" height="300" fill="url(#sea)"/>
      <path d="M1180 600 Q1260 520 1330 560 Q1400 470 1480 540 Q1540 520 1600 560 L1600 600 Z" fill="#2c6b3f" opacity=".85"/>
      <g class="sway">${ship(820, 700, 0.6)}</g>`) +
    `<div class="wave w1"></div><div class="wave w2"></div><div class="wave w3"></div>`;
  SCENES.najdi = () => `<div class="najdi-sky"></div><div class="moon najdi-moon"></div>` +
    parts('star', 50, () => `left:${R(0, 100)}%;top:${R(0, 40)}%;animation-duration:${R(2, 6)}s;animation-delay:-${R(0, 6)}s`) +
    svg(hills(720, 22, '#7a4a26', 4) + najdiTown(760, '#a8683a', '#ffcf7a') +
      palm(120, 820, 0.9, '#2d1a0c') + palm(260, 840, 0.7, '#2d1a0c') + palm(1470, 830, 1, '#2d1a0c') + palm(1330, 850, 0.75, '#2d1a0c') +
      `<path d="M0 820 Q400 780 800 815 T1600 805 L1600 900 L0 900 Z" fill="#c8925a"/>`) +
    `<div class="sadu"></div>` + parts('sand', 30, () => `left:${R(0, 100)}%;top:${R(50, 95)}%;animation-duration:${R(8, 18)}s;animation-delay:-${R(0, 18)}s`);
  SCENES.vintage = () => `<div class="lamp vintage-lamp"></div><div class="frames"><i></i><i></i><i></i></div><div class="grain"></div><div class="vignette"></div>` +
    parts('mote', 34, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(10, 24)}s;animation-delay:-${R(0, 20)}s`);
  // ----- the night shift: a dark security office, a flickering lamp, static on the monitor, eyes in the doorway -----
  SCENES.night = () => `<div class="nt-lamp"></div><div class="nt-dark"></div>` + svg(`
      <rect x="0" y="0" width="1600" height="900" fill="#0b0a0d"/>
      <path d="M0 0 H1600 V120 H0 Z" fill="#141118"/>
      ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100}" y="0" width="98" height="118" fill="${i % 2 ? '#17131b' : '#1b1620'}"/>`).join('')}
      <rect x="120" y="230" width="250" height="520" fill="#050406"/><rect x="110" y="220" width="270" height="10" fill="#2a2430"/><rect x="110" y="220" width="10" height="530" fill="#2a2430"/><rect x="370" y="220" width="10" height="530" fill="#2a2430"/>
      <rect x="1230" y="230" width="250" height="520" fill="#050406"/><rect x="1220" y="220" width="270" height="10" fill="#2a2430"/><rect x="1220" y="220" width="10" height="530" fill="#2a2430"/><rect x="1480" y="220" width="10" height="530" fill="#2a2430"/>
      <g class="nt-eyes nt-e1"><circle cx="225" cy="420" r="7" fill="#fff4b0"/><circle cx="265" cy="420" r="7" fill="#fff4b0"/></g>
      <g class="nt-eyes nt-e2"><circle cx="1335" cy="460" r="6" fill="#ff5a4a"/><circle cx="1372" cy="460" r="6" fill="#ff5a4a"/></g>
      ${Array.from({ length: 12 }, (_, i) => `<rect x="${i * 134}" y="750" width="67" height="40" fill="#e9e6df" opacity=".08"/><rect x="${i * 134 + 67}" y="790" width="67" height="40" fill="#e9e6df" opacity=".08"/>`).join('')}
      <rect x="0" y="760" width="1600" height="140" fill="#18141c" opacity=".7"/>
      <rect x="560" y="720" width="480" height="24" fill="#2b2420"/><rect x="590" y="744" width="20" height="156" fill="#221c19"/><rect x="990" y="744" width="20" height="156" fill="#221c19"/>
      <rect x="690" y="590" width="220" height="130" rx="10" fill="#1f1c22"/><rect x="704" y="602" width="192" height="104" fill="#0d1a12" class="nt-screen"/><rect x="782" y="720" width="36" height="10" fill="#1f1c22"/>
      <text x="712" y="622" fill="#4cff86" font-family="monospace" font-size="14" class="nt-rec">● REC  CAM 04</text>
      <circle cx="630" cy="706" r="12" fill="#3a3330"/><rect x="618" y="690" width="24" height="16" fill="#463c37"/>`) +
    `<div class="nt-static"></div>`;
  // ----- the magic school: a castle on a cliff under the moon, floating candles, shooting stars -----
  SCENES.wizard = () => `<div class="moon wz-moon"></div>` + parts('star', 70, () => `left:${R(0, 100)}%;top:${R(0, 55)}%;animation-duration:${R(2, 6)}s;animation-delay:-${R(0, 6)}s`) +
    `<i class="wz-shoot"></i>` + svg(`
      <path d="M0 900 L0 690 Q300 640 560 700 Q760 740 980 660 L1600 640 L1600 900 Z" fill="#1a1530"/>
      <g fill="#120f24">
        <rect x="1040" y="430" width="380" height="240"/><rect x="1080" y="330" width="60" height="340"/><polygon points="1072,330 1110,240 1148,330"/>
        <rect x="1210" y="290" width="70" height="380"/><polygon points="1200,290 1245,180 1290,290"/><rect x="1340" y="370" width="54" height="300"/><polygon points="1332,370 1367,290 1402,370"/>
        <rect x="980" y="500" width="70" height="170"/><polygon points="972,500 1015,430 1058,500"/>
      </g>
      ${[[1100, 380], [1100, 430], [1236, 330], [1236, 390], [1236, 450], [1360, 410], [1160, 520], [1300, 520], [1010, 540], [1390, 470]].map(([x, y]) => `<rect x="${x}" y="${y}" width="10" height="16" rx="5" fill="#ffcf6b" class="wz-win"/>`).join('')}
      <path d="M0 900 L0 780 Q400 740 800 790 T1600 770 L1600 900 Z" fill="#0d0b1a"/>`) +
    parts('candle', 14, () => `left:${R(4, 70)}%;top:${R(8, 50)}%;animation-duration:${R(6, 11)}s;animation-delay:-${R(0, 10)}s`);
  // ----- extra life for older themes -----
  const add = (id, extra) => { const base = SCENES[id]; SCENES[id] = () => base() + extra(); };
  add('glass', () => parts('spark', 26, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(6, 14)}s;animation-delay:-${R(0, 14)}s`));
  add('calm', () => parts('bird', 4, () => `top:${R(10, 30)}%;animation-duration:${R(30, 50)}s;animation-delay:-${R(0, 50)}s`).replace(/<\/i>/g, 'ˇ</i>'));
  add('neon', () => parts('star', 40, () => `left:${R(0, 100)}%;top:${R(0, 45)}%;animation-duration:${R(2, 5)}s;animation-delay:-${R(0, 5)}s`) + `<div class="sun neon-sun"></div>`);
  add('jazz', () => svg(skyline(800, 'rgba(25,8,14,.9)', 60, 240, 0.12, '#ffcf6b')));
  add('souls', () => parts('ash', 30, () => `left:${R(0, 100)}%;animation-duration:${R(10, 20)}s;animation-delay:-${R(0, 20)}s`));
  add('wood', () => `<div class="shelves"></div>`);

  // ================= 19 Dec: every theme closer to what it's named after =================
  const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  // --- the magic school: the great hall at night — an open starry ceiling, tall arched windows,
  //     four house banners, long tables, and a hall full of floating candles ---
  function hallWindow(x, y, w, h) {
    const r = w / 2;
    let o = `<path d="M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y - r * 0.55} Q${x + w} ${y} ${x + w} ${y + r} V${y + h} Z" fill="#1c2a55" class="wz-glass"/>`;
    o += `<path d="M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y - r * 0.55} Q${x + w} ${y} ${x + w} ${y + r} V${y + h} Z" fill="none" stroke="#2b2240" stroke-width="10"/>`;
    o += `<path d="M${x + r} ${y - r * 0.5} V${y + h} M${x} ${y + h * 0.42} H${x + w} M${x} ${y + h * 0.72} H${x + w}" stroke="#2b2240" stroke-width="5"/>`;
    return o;
  }
  function banner(x, y, w, h, bg, trim) {
    return `<g class="wz-banner"><rect x="${x - 6}" y="${y - 8}" width="${w + 12}" height="8" rx="3" fill="#6b5320"/>
      <path d="M${x} ${y} H${x + w} V${y + h} L${x + w / 2} ${y + h - w * 0.45} L${x} ${y + h} Z" fill="${bg}"/>
      <path d="M${x + 7} ${y} V${y + h - 12} M${x + w - 7} ${y} V${y + h - 12}" stroke="${trim}" stroke-width="4" opacity=".9"/>
      <path d="M${x + w / 2} ${y + h * 0.22} l${w * 0.2} ${w * 0.26} l${-w * 0.2} ${w * 0.26} l${-w * 0.2} ${-w * 0.26} Z" fill="${trim}"/>
      <circle cx="${x + w / 2}" cy="${y + h * 0.22 + w * 0.26}" r="${w * 0.07}" fill="${bg}"/></g>`;
  }
  SCENES.wizard = () => `<div class="moon wz-moon"></div>` +
    parts('star', 90, () => `left:${R(0, 100)}%;top:${R(0, 48)}%;animation-duration:${R(2, 6)}s;animation-delay:-${R(0, 6)}s`) +
    `<i class="wz-shoot"></i><i class="wz-shoot s2"></i>` + svg(`
      <defs><linearGradient id="wzWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#231c3a"/><stop offset="1" stop-color="#140f22"/></linearGradient>
        <linearGradient id="wzFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a12"/><stop offset="1" stop-color="#140c08"/></linearGradient>
        <radialGradient id="wzGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient></defs>
      <path d="M0 420 H1600 V900 H0 Z" fill="url(#wzWall)"/>
      ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 22 }, (_, c) => `<rect x="${c * 76 + (r % 2) * 38 - 20}" y="${430 + r * 26}" width="72" height="22" fill="none" stroke="#2c2446" stroke-width="2" opacity=".55"/>`).join('')).join('')}
      <path d="M0 420 H1600" stroke="#3a2f58" stroke-width="12"/>
      ${[120, 470, 820, 1170].map((x) => hallWindow(x + 70, 470, 170, 300)).join('')}
      ${[[60, '#7f0909', '#d4a017'], [400, '#1a472a', '#c0c0c0'], [1100, '#0e1a40', '#a77b3d'], [1450, '#e3b32a', '#1d1d1d']].map(([x, bg, tr]) => banner(x, 440, 96, 300, bg, tr)).join('')}
      <rect x="0" y="770" width="1600" height="130" fill="url(#wzFloor)"/>
      ${[0, 1, 2, 3].map((i) => { const x = 140 + i * 360; return `<path d="M${x} 900 L${x + 70} 790 L${x + 160} 790 L${x + 150} 900 Z" fill="#3a2414"/><path d="M${x + 70} 790 L${x + 160} 790" stroke="#5a3a20" stroke-width="4"/>` +
        Array.from({ length: 4 }, (_, k) => `<rect x="${x + 82 + k * 18}" y="${812 + k * 22}" width="5" height="10" fill="#f4ecd6"/><circle cx="${x + 84.5 + k * 18}" cy="${806 + k * 22}" r="16" fill="url(#wzGlow)"/>`).join(''); }).join('')}`) +
    parts('candle', 30, () => `left:${R(2, 98)}%;top:${R(6, 52)}%;animation-duration:${R(5, 11)}s;animation-delay:-${R(0, 10)}s;transform:scale(${R(0.6, 1.1).toFixed(2)})`);

  // --- the farm: a pixel-art farm in the morning — farmhouse, tilled rows with crops, fence, trees ---
  function pixTree(x, base, u) {
    let o = px(x + u * 2, base - u * 6, u * 2, u * 6, '#6b4226') + px(x + u * 2.5, base - u * 6, u * 0.5, u * 6, '#7f5230');
    const rows = [[1, 5], [0, 7], [0, 7], [0, 7], [1, 5], [2, 3]];
    rows.forEach(([a, n], r) => { for (let i = 0; i < n; i++) o += px(x + (a + i - 0.5) * u, base - u * (12 - r), u, u, rnd() < 0.25 ? '#2f7a2a' : rnd() < 0.3 ? '#57a83a' : '#3f8f30'); });
    return o;
  }
  function farmhouse(x, base, u) {
    let o = '';
    o += px(x, base - u * 12, u * 22, u * 12, '#c7884a');
    for (let r = 0; r < 12; r += 2) o += px(x, base - u * 12 + r * u, u * 22, u * 0.35, '#a96d38');
    o += px(x + u * 16, base - u * 22, u * 2.5, u * 5, '#7a3b2a') + px(x + u * 15.6, base - u * 22.6, u * 3.3, u * 0.8, '#5c2c20');
    o += px(x + u * 9, base - u * 7, u * 4, u * 7, '#6b3d22') + px(x + u * 12, base - u * 4, u * 0.6, u * 0.6, '#e8c15a');
    for (const wx of [x + u * 2.5, x + u * 15.5]) o += px(wx, base - u * 9, u * 4, u * 4, '#5a3418') + px(wx + u * 0.5, base - u * 8.5, u * 3, u * 3, '#ffe08a') + px(wx + u * 1.75, base - u * 8.5, u * 0.5, u * 3, '#5a3418') + px(wx + u * 0.5, base - u * 7.25, u * 3, u * 0.5, '#5a3418');
    return o;
  }
  function roof(x, base, u) { // stepped red roof
    let o = '';
    for (let i = 0; i < 8; i++) o += px(x - u * 2 + i * u * 1.5, base - u * 12 - (i + 1) * u, u * 25 - i * u * 3, u, i % 2 ? '#c24f37' : '#b5432f');
    return o;
  }
  SCENES.farm = () => `<div class="sun farm-sun"></div>` + parts('cloud pixel', 5, () => `top:${R(4, 26)}%;animation-duration:${R(60, 110)}s;animation-delay:-${R(0, 100)}s`) +
    parts('leaf', 8, () => `left:${R(0, 100)}%;animation-duration:${R(9, 16)}s;animation-delay:-${R(0, 16)}s`) + svg((() => {
      const u = 10; let o = '';
      // far hills in steps
      let h = 0; for (let x = 0; x < 1600; x += 40) { h = Math.max(4, Math.min(14, h + Math.round(R(-2, 2)))); o += px(x, 600 - h * u, 40, h * u + 300, '#8fcf6a'); }
      for (let x = 0; x < 1600; x += 40) { const hh = 4 + Math.round(R(0, 3)); o += px(x, 650 - hh * u, 40, hh * u + 300, '#74b84a'); }
      for (const tx of [60, 230, 470, 1490]) o += pixTree(tx, 660, u);
      // the farmhouse on the right
      o += farmhouse(1150, 680, u) + roof(1150, 680, u);
      // ground
      o += px(0, 660, 1600, 240, '#5fae3a');
      for (let i = 0; i < 140; i++) o += px(Math.round(R(0, 160)) * u, Math.round(R(67, 89)) * u, u, u, rnd() < 0.5 ? '#4f9a30' : '#7cc451');
      // tilled field with crops
      for (let r = 0; r < 5; r++) {
        const y = 700 + r * 36;
        o += px(240, y, 760, 24, '#6b4226') + px(240, y, 760, 5, '#8a5a34');
        for (let c = 0; c < 19; c++) {
          const x = 256 + c * 40, k = (r * 7 + c * 3) % 6;
          if (k === 5) continue;
          o += px(x + 8, y - 10, 4, 12, '#3f8f30') + px(x + 2, y - 14, 8, 5, '#57a83a') + px(x + 12, y - 16, 8, 5, '#57a83a');
          if (k === 1) o += px(x + 4, y - 4, 12, 8, '#f2f0e6') + px(x + 6, y - 6, 8, 4, '#ffffff'); // cauliflower
          if (k === 2) o += px(x + 6, y - 2, 8, 8, '#f0b23a'); // pumpkin-ish
          if (k === 3) o += px(x + 6, y - 4, 7, 7, '#d8465a'); // berries
        }
      }
      // fence
      for (let x = 0; x < 1600; x += 48) o += px(x, 640, 10, 50, '#9c6a3a') + px(x, 640, 10, 4, '#b98450');
      o += px(0, 652, 1600, 7, '#9c6a3a') + px(0, 674, 1600, 7, '#9c6a3a');
      // a dirt path to the house
      o += px(1240, 680, 40, 220, '#c9a26b') + px(1240, 680, 6, 220, '#b48d58');
      return o;
    })(), 'shape-rendering="crispEdges"');

  // --- blocks: textured grass/dirt/stone with ore, blocky trees, a square sun ---
  function blockFace(x, y, b, base, shades) {
    const q = b / 4; let o = px(x, y, b, b, base);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (rnd() < 0.45) o += px(x + i * q, y + j * q, q, q, pick(shades));
    return o;
  }
  SCENES.blocks = () => `<div class="mc-sun"></div>` + parts('cloud block', 5, () => `top:${R(4, 22)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s`) + svg((() => {
    const b = 52, base = 780; let o = '', h = 4;
    for (let x = 0; x < 1600; x += b) {
      h = Math.max(2, Math.min(9, h + Math.round(R(-1.4, 1.4))));
      const top = base - h * b, q = b / 4;
      // grass block: green top with drips over the dirt
      o += blockFace(x, top, b, '#866043', ['#79553a', '#96704f', '#6c4b32']);
      o += px(x, top, b, q, '#5d9b32');
      for (let i = 0; i < 4; i++) { o += px(x + i * q, top, q, q, pick(['#5d9b32', '#6aab3a', '#548d2d'])); if (rnd() < 0.55) o += px(x + i * q, top + q, q, q * (rnd() < 0.4 ? 2 : 1), '#5d9b32'); }
      for (let y = top + b, d = 1; y < 900; y += b, d++) {
        if (d < 3) o += blockFace(x, y, b, '#866043', ['#79553a', '#96704f', '#6c4b32']);
        else {
          o += blockFace(x, y, b, '#7f7f7f', ['#747474', '#8e8e8e', '#6a6a6a']);
          const ore = rnd(); const oc = ore < 0.08 ? '#1d1d1d' : ore < 0.12 ? '#d8af93' : ore < 0.135 ? '#5decf5' : null;
          if (oc) for (let k = 0; k < 4; k++) o += px(x + Math.floor(R(0, 3.99)) * q, y + Math.floor(R(0, 3.99)) * q, q, q, oc);
        }
      }
      if (rnd() < 0.14 && h > 2) { // oak tree
        for (let k = 1; k <= 4; k++) o += blockFace(x, top - k * b, b, '#6b5130', ['#5c4428', '#7a5d38']);
        for (let lx = -2; lx <= 2; lx++) for (let ly = 5; ly <= 7; ly++) { if ((Math.abs(lx) === 2 && ly === 7) || rnd() < 0.08) continue; o += blockFace(x + lx * b, top - ly * b, b, '#3f7d22', ['#356b1c', '#4a8f2a', '#2e5f18']); }
        o += blockFace(x, top - 8 * b, b, '#3f7d22', ['#356b1c', '#4a8f2a']);
      }
      if (rnd() < 0.18) o += px(x + q * 1.5, top - q, q, q, rnd() < 0.5 ? '#e8d22a' : '#d8322a') + px(x + q * 1.75, top - q * 0.2, q * 0.5, q * 0.2, '#3f7d22'); // a flower
    }
    return o;
  })(), 'shape-rendering="crispEdges"');

  // --- souls: add a bonfire (a sword in the ashes) in the foreground ---
  add('souls', () => svg(`
      <ellipse cx="800" cy="852" rx="120" ry="20" fill="#1a1410"/>
      <g fill="#2a221b">${Array.from({ length: 14 }, (_, i) => `<ellipse cx="${700 + i * 15}" cy="${846 - Math.sin(i / 13 * Math.PI) * 18}" rx="18" ry="9"/>`).join('')}</g>
      <path d="M770 850 Q790 790 800 790 Q812 792 830 850" fill="none" stroke="#3a2c20" stroke-width="7"/>
      <g transform="rotate(8 800 760)"><rect x="796" y="650" width="8" height="190" fill="#8b8f96"/><rect x="782" y="700" width="36" height="7" fill="#5a4a3a"/><rect x="797" y="655" width="3" height="185" fill="#c9ced6" opacity=".6"/></g>`) +
    `<div class="bonfire"><i></i><i></i><i></i></div>`);

  // --- jazz: a club stage — red velvet curtains, wooden stage, a piano and a vintage microphone ---
  SCENES.jazz = () => `<div class="spot s1"></div><div class="spot s2"></div>` + svg(`
      <defs><linearGradient id="jzCur" x1="0" y1="0" x2="1" y2="0">${Array.from({ length: 9 }, (_, i) => `<stop offset="${i / 8}" stop-color="${i % 2 ? '#5a0c16' : '#8e1a28'}"/>`).join('')}</linearGradient>
        <linearGradient id="jzStage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2a16"/><stop offset="1" stop-color="#1e0f07"/></linearGradient></defs>
      ${skyline(720, 'rgba(25,8,14,.9)', 60, 240, 0.12, '#ffcf6b')}
      <rect x="0" y="720" width="1600" height="180" fill="url(#jzStage)"/>
      ${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 100} 720 L${i * 100 - 60} 900" stroke="#2a160a" stroke-width="2"/>`).join('')}
      <rect x="0" y="716" width="1600" height="6" fill="#d4af37" opacity=".55"/>
      <path d="M0 0 H260 Q230 300 250 560 Q200 600 0 640 Z" fill="url(#jzCur)"/>
      <path d="M1600 0 H1340 Q1370 300 1350 560 Q1400 600 1600 640 Z" fill="url(#jzCur)"/>
      <path d="M0 0 H1600 V70 Q1200 110 800 80 Q400 110 0 70 Z" fill="#7a1422"/><path d="M0 70 Q400 110 800 80 Q1200 110 1600 70" fill="none" stroke="#d4af37" stroke-width="5"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${40 + i * 80}" cy="${86 + (i % 2) * 8}" r="6" fill="#d4af37"/>`).join('')}
      <g fill="#120709"><path d="M330 720 V600 Q330 560 380 560 H560 Q600 560 600 600 V720 Z"/><rect x="340" y="700" width="16" height="70"/><rect x="574" y="700" width="16" height="70"/>
        <rect x="380" y="620" width="200" height="10" fill="#e9e2d0" opacity=".7"/>${Array.from({ length: 14 }, (_, i) => `<rect x="${384 + i * 14}" y="620" width="6" height="6" fill="#120709"/>`).join('')}</g>
      <g stroke="#1a0b0e" fill="#1a0b0e"><rect x="1096" y="560" width="6" height="160"/><path d="M1070 720 L1128 720" stroke-width="6"/><rect x="1086" y="520" width="26" height="40" rx="12"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="1088" y="${526 + i * 8}" width="22" height="3" fill="#5a4a2a"/>`).join('')}</g>
      <g fill="#140709"><ellipse cx="1260" cy="660" rx="44" ry="60"/><ellipse cx="1260" cy="590" rx="32" ry="36"/><rect x="1256" y="440" width="8" height="250"/><rect x="1252" y="430" width="16" height="22" rx="4"/></g>`) +
    parts('note', 14, () => `left:${R(4, 96)}%;animation-duration:${R(12, 22)}s;animation-delay:-${R(0, 22)}s;font-size:${R(18, 34)}px`).replace(/<\/i>/g, () => (rnd() < 0.5 ? '♪' : '♫') + '</i>');

  // --- cyberpunk: neon shop signs, a giant ad screen, flying cars between the towers ---
  add('cyber', () => svg(`
      ${[[90, 260, '#ff2a6d', 'ラーメン'], [1460, 220, '#05d9e8', 'ホテル'], [300, 330, '#fcee0a', '24H'], [1240, 300, '#ff2a6d', 'BAR']].map(([x, y, c, t]) => `<g class="flicker"><rect x="${x}" y="${y}" width="${t.length > 3 ? 54 : 64}" height="${t.length > 3 ? 220 : 56}" rx="6" fill="rgba(5,5,12,.85)" stroke="${c}" stroke-width="3"/>
        <text x="${x + (t.length > 3 ? 27 : 32)}" y="${y + (t.length > 3 ? 46 : 38)}" fill="${c}" font-family="monospace" font-size="${t.length > 3 ? 34 : 26}" text-anchor="middle" ${t.length > 3 ? 'writing-mode="tb"' : ''} style="filter:drop-shadow(0 0 6px ${c})">${t}</text></g>`).join('')}
      <rect x="560" y="170" width="300" height="150" fill="rgba(0,240,255,.08)" stroke="#00f0ff" stroke-width="2"/><rect x="570" y="180" width="280" height="130" fill="url(#cf)" class="cy-ad"/>
      <text x="710" y="262" fill="#fcee0a" font-family="monospace" font-size="44" text-anchor="middle" class="flicker f2">NEO//2077</text>`) +
    parts('car', 5, () => `top:${R(20, 45)}%;animation-duration:${R(9, 18)}s;animation-delay:-${R(0, 18)}s`));
  // --- Windows 95: the teal desktop with a few icons, instead of only stars ---
  add('classic', () => `<div class="w95-icons">${[['🖥️', 'My Computer'], ['🗑️', 'Recycle Bin'], ['📁', 'My Documents'], ['🌐', 'Internet']].map(([i, t]) => `<span><b>${i}</b><small>${t}</small></span>`).join('')}</div>`);

  // --- pirates: a black flag with a skull on the main mast, a palm island; arcade: CRT lines and a blinking coin prompt ---
  add('pirate', () => svg(`
      <path d="M1340 598 Q1420 560 1500 598 Z" fill="#e8d39a"/>
      <g fill="#2c5a2a"><rect x="1416" y="500" width="8" height="98" transform="rotate(6 1420 598)" fill="#6b4a2b"/>
        <path d="M1430 500 q-40 -10 -70 14 q34 -8 70 -6 Z"/><path d="M1430 500 q40 -14 76 8 q-36 -4 -76 0 Z"/><path d="M1430 500 q-14 -32 -44 -40 q26 22 36 42 Z"/><path d="M1430 500 q20 -30 52 -30 q-30 14 -44 34 Z"/></g>
      <g class="sway"><g transform="translate(820 700) scale(.6)">
        <path d="M0 -300 H96 Q86 -276 96 -252 H0 Z" fill="#111"/>
        <circle cx="48" cy="-280" r="13" fill="#f4f1e8"/><rect x="40" y="-272" width="16" height="9" rx="2" fill="#f4f1e8"/>
        <circle cx="43" cy="-282" r="3.5" fill="#111"/><circle cx="53" cy="-282" r="3.5" fill="#111"/>
        <path d="M28 -262 L68 -246 M68 -262 L28 -246" stroke="#f4f1e8" stroke-width="5" stroke-linecap="round"/></g></g>`));
  add('arcade', () => `<div class="crt-lines"></div><div class="coin">INSERT COIN</div>`);

  let current = '';
  window.applyScene = function applyScene(themeId) {
    if (themeId === current) return;
    current = themeId;
    seed = 7 + themeId.length * 31;
    const host = document.getElementById('scene');
    if (!host) return;
    host.className = `scene scene-${themeId}`;
    host.innerHTML = (SCENES[themeId] || (() => ''))();
  };
})();
