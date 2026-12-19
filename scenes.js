// Animated background scenes, one per theme. Everything is drawn here (SVG + CSS), no outside images.
(() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = (a, b) => a + rnd() * (b - a);
  const svg = (inner, extra = '') => `<svg class="scene-svg" direction="ltr" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" ${extra}>${inner}</svg>`;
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
      '') +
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
    svg(hills(720, 22, '#7a4a26', 4) + najdiTown(814, '#a8683a', '#ffcf7a') +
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
    [[12, 0.75, 9], [22, 0.9, 8], [33, 1.05, 7]].map(([top, sc, n], r) => Array.from({ length: n }, (_, k) => {
      const left = 44 + (k + (r % 2) * 0.5) * (54 / n);
      return `<i class="candle" style="left:${left.toFixed(1)}%;top:${top}%;scale:${sc};animation-duration:${(6 + ((k * 7 + r * 3) % 5)).toFixed(1)}s;animation-delay:-${((k * 1.7 + r) % 6).toFixed(1)}s"></i>`; }).join('')).join('');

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
  SCENES.farm = () => `<div class="sun farm-sun"></div>` + parts('cloud pixel', 5, () => `top:${R(12, 28)}%;animation-duration:${R(60, 110)}s;animation-delay:-${R(0, 100)}s`) +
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
  SCENES.blocks = () => `<div class="mc-sun"></div>` + parts('cloud block', 5, () => `top:${R(12, 24)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s`) + svg((() => {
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
      ${[[930, 250, '#ff2a6d', 'ラーメン'], [1460, 220, '#05d9e8', 'ホテル'], [1340, 430, '#fcee0a', '24H'], [1080, 380, '#ff2a6d', 'BAR']].map(([x, y, c, t]) => `<g class="flicker"><rect x="${x}" y="${y}" width="${t.length > 3 ? 54 : 64}" height="${t.length > 3 ? 220 : 56}" rx="6" fill="rgba(5,5,12,.85)" stroke="${c}" stroke-width="3"/>
        <text x="${x + (t.length > 3 ? 27 : 32)}" y="${y + (t.length > 3 ? 46 : 38)}" fill="${c}" font-family="monospace" font-size="${t.length > 3 ? 34 : 26}" text-anchor="middle" ${t.length > 3 ? 'writing-mode="tb"' : ''} style="filter:drop-shadow(0 0 6px ${c})">${t}</text></g>`).join('')}
      <rect x="1040" y="150" width="300" height="150" fill="rgba(0,240,255,.08)" stroke="#00f0ff" stroke-width="2"/><rect x="1050" y="160" width="280" height="130" fill="url(#cf)" class="cy-ad"/>
      <text x="1190" y="242" fill="#fcee0a" font-family="monospace" font-size="44" text-anchor="middle" class="flicker f2">NEO//2077</text>`) +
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


  // ================= 19 Dec (v3): every scene redrawn as a proper illustration =================
  const f1 = (n) => (+n).toFixed(1);
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  // a soft ridge line (mountains / hills) from a few random points, smoothed
  function ridge(y, amp, n, color, extra = '') {
    const pts = Array.from({ length: n + 1 }, (_, i) => [i / n * 1700 - 50, y + R(-amp, amp)]);
    let d = `M-50 900 L${pts[0][0]} ${f1(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += ` C${f1(x0 + (x1 - x0) / 2)} ${f1(y0)} ${f1(x0 + (x1 - x0) / 2)} ${f1(y1)} ${f1(x1)} ${f1(y1)}`; }
    return `<path d="${d} L1650 900 Z" fill="${color}" ${extra}/>`;
  }
  // sharp mountains (peaks), for the calm lake and the neon range
  function peaks(y, hMin, hMax, n, color, extra = '') {
    let d = `M-60 900 L-60 ${y}`, x = -60;
    const step = 1720 / n;
    for (let i = 0; i < n; i++) { const top = y - R(hMin, hMax); d += ` L${f1(x + step * R(0.35, 0.6))} ${f1(top)} L${f1(x + step)} ${f1(y - R(0, hMin * 0.5))}`; x += step; }
    return `<path d="${d} L1660 900 Z" fill="${color}" ${extra}/>`;
  }
  function pine(x, base, h, c) {
    const w = h * 0.36; let d = `M${f1(x - 2)} ${base}V${f1(base - h * 0.18)}H${f1(x + 2)}V${base}Z`;
    for (let t = 0; t < 4; t++) { const ty = base - h * 0.14 - t * h * 0.21, tw = w * (1 - t * 0.2); d += `M${f1(x - tw)} ${f1(ty)}L${f1(x)} ${f1(ty - h * 0.36)}L${f1(x + tw)} ${f1(ty)}Z`; }
    return `<path d="${d}" fill="${c}"/>`;
  }

  // ---------------------------------------------------------------- souls: the bonfire and the coiled sword
  function lancet(x, y, w, h) { const r = w / 2; return `M${f1(x)} ${f1(y + h)}V${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y - r * 0.7)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + r)}V${f1(y + h)}Z`; }
  function gothTower(x, base, w, h, c, spire = 2.2) {
    let o = `<rect x="${f1(x)}" y="${f1(base - h)}" width="${f1(w)}" height="${f1(h + 60)}" fill="${c}"/>`;
    o += `<polygon points="${f1(x - 5)},${f1(base - h)} ${f1(x + w / 2)},${f1(base - h - w * spire)} ${f1(x + w + 5)},${f1(base - h)}" fill="${c}"/>`;
    for (const px_ of [x - 8, x + w]) o += `<rect x="${f1(px_)}" y="${f1(base - h - 6)}" width="8" height="${f1(h * 0.5)}" fill="${c}"/><polygon points="${f1(px_ - 1)},${f1(base - h - 6)} ${f1(px_ + 4)},${f1(base - h - 46)} ${f1(px_ + 9)},${f1(base - h - 6)}" fill="${c}"/>`;
    for (let k = 0; k < 3; k++) { const ww = w * 0.32, wy = base - h + 30 + k * h * 0.27; o += `<path d="${lancet(x + w / 2 - ww / 2, wy, ww, h * 0.15)}" fill="${k === 1 && rnd() < 0.6 ? 'url(#slWin)' : '#070605'}"/>`; }
    return o;
  }
  function deadTree(x, y, len, ang, w, depth, c) {
    if (depth === 0 || len < 5) return '';
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    let o = `<path d="M${f1(x)} ${f1(y)}Q${f1((x + x2) / 2 + R(-6, 6))} ${f1((y + y2) / 2)} ${f1(x2)} ${f1(y2)}" stroke="${c}" stroke-width="${f1(w)}" stroke-linecap="round" fill="none"/>`;
    const n = depth > 4 ? 2 : rnd() < 0.55 ? 2 : 1;
    for (let i = 0; i < n; i++) o += deadTree(x2, y2, len * R(0.62, 0.8), ang + (n === 1 ? R(-0.35, 0.35) : (i ? 1 : -1) * R(0.25, 0.6)), w * 0.68, depth - 1, c);
    return o;
  }
  function grave(x, base, kind, c) {
    if (kind === 0) return `<path d="M${x - 16} ${base}V${base - 38}Q${x - 16} ${base - 56} ${x} ${base - 56}Q${x + 16} ${base - 56} ${x + 16} ${base - 38}V${base}Z" fill="${c}"/>`;
    if (kind === 1) return `<g fill="${c}"><rect x="${x - 4}" y="${base - 66}" width="8" height="66"/><rect x="${x - 18}" y="${base - 52}" width="36" height="8"/></g>`;
    const t = R(-14, 14); // a sword left in the ground
    return `<g transform="rotate(${f1(t)} ${x} ${base})" fill="${c}"><path d="M${x - 2.5} ${base}V${base - 62}H${x + 2.5}V${base}Z"/><rect x="${x - 12}" y="${base - 66}" width="24" height="5"/><rect x="${x - 2}" y="${base - 84}" width="4" height="18"/><circle cx="${x}" cy="${base - 86}" r="3.5"/></g>`;
  }
  SCENES.souls = () => `<div class="sl-sign"></div>` +
    parts('ash', 26, () => `left:${R(0, 100)}%;animation-duration:${R(12, 24)}s;animation-delay:-${R(0, 24)}s`) + svg(`
      <defs>${lg('slSky', [[0, '#060505'], [0.55, '#141110'], [0.75, '#2a211a'], [1, '#100d0b']])}
        ${lg('slWin', [[0, '#ff9a3c', 0.55], [1, '#7a2c08', 0.25]])}
        ${lg('slMist', [[0, '#7d7266', 0], [0.5, '#7d7266', 0.22], [1, '#7d7266', 0]])}
        ${lg('slBlade', [[0, '#4a4640'], [0.45, '#9a958c'], [0.55, '#6f6a62'], [1, '#3a3631']], 1, 0)}
        ${lg('slAsh', [[0, '#5a5048'], [1, '#221c17']])}
        ${rg('slGlow', [[0, '#ff8a2a', 0.55], [0.35, '#ff6a14', 0.18], [1, '#ff5a10', 0]])}
        ${rg('slFire', [[0, '#fff1b8'], [0.35, '#ffb347'], [0.75, '#e8520f'], [1, '#a32204', 0]], 0.5, 0.85, 0.75)}</defs>
      <rect width="1600" height="900" fill="url(#slSky)"/>
      ${ridge(600, 40, 5, '#1b1713')}
      <g opacity=".95">
        <rect x="900" y="430" width="560" height="200" fill="#16120f"/>
        <path d="M900 430 L1180 300 L1460 430 Z" fill="#16120f"/>
        <circle cx="1180" cy="400" r="46" fill="#0a0807"/><circle cx="1180" cy="400" r="40" fill="url(#slWin)" opacity=".7"/>
        ${Array.from({ length: 8 }, (_, i) => `<path d="M1180 400 L${f1(1180 + Math.cos(i * Math.PI / 4) * 40)} ${f1(400 + Math.sin(i * Math.PI / 4) * 40)}" stroke="#0a0807" stroke-width="4"/>`).join('')}
        ${[0, 1, 2, 3, 4].map((k) => `<path d="${lancet(940 + k * 102, 500, 34, 100)}" fill="${k % 2 ? '#090706' : 'url(#slWin)'}"/>`).join('')}
        ${gothTower(1060, 440, 70, 260, '#16120f')}${gothTower(1250, 440, 70, 290, '#16120f')}${gothTower(1400, 470, 54, 190, '#16120f', 1.8)}
        <path d="M880 630 V360 L896 340 L904 380 L916 330 L928 370 L940 630 Z" fill="#16120f"/>
        ${[[960, 520], [1340, 520]].map(([x, y]) => `<path d="M${x} ${y} Q${x + (x < 1180 ? 60 : -60)} ${y - 90} ${x + (x < 1180 ? 100 : -100)} ${y - 110}" stroke="#16120f" stroke-width="12" fill="none"/>`).join('')}
      </g>
      <rect x="0" y="520" width="1600" height="160" fill="url(#slMist)"/>
      ${ridge(700, 26, 6, '#120f0c')}
      ${deadTree(240, 760, 120, -1.62, 16, 7, '#0d0b09')}${deadTree(1480, 770, 100, -1.5, 13, 6, '#0d0b09')}
      <g>${Array.from({ length: 9 }, (_, i) => grave(130 + i * 165 + R(-30, 30), 790 + R(-10, 14), i % 3, '#151210')).join('')}</g>
      <rect x="0" y="690" width="1600" height="120" fill="url(#slMist)" opacity=".7"/>
      <path d="M0 900 V820 Q400 790 800 812 Q1200 790 1600 818 V900 Z" fill="#0b0908"/>
      <ellipse cx="800" cy="840" rx="380" ry="120" fill="url(#slGlow)" class="sl-glow"/>
      <g transform="translate(0 6)">
        <g transform="translate(0 26) rotate(4 800 830)">
          <path d="M795 836 V668 H805 V836 L800 848 Z" fill="url(#slBlade)"/>
          <path d="M800 672 V836" stroke="#2c2925" stroke-width="1.4"/>
          ${Array.from({ length: 11 }, (_, k) => { const y = 712 + k * 11; return `<path d="M793 ${y + 4} Q800 ${y - 3} 807 ${y - 6}" stroke="#1d130c" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M794 ${y + 3} Q800 ${y - 3} 806 ${y - 6}" stroke="#ff8a2a" stroke-width="1.3" fill="none" opacity="${f1(0.25 + k * 0.06)}" class="sl-coil"/>`; }).join('')}
          <path d="M776 664 Q800 656 824 664 L822 670 Q800 664 778 670 Z" fill="#3a332c"/>
          <rect x="796" y="614" width="8" height="48" rx="2" fill="#2a211a"/>
          ${Array.from({ length: 6 }, (_, k) => `<path d="M796 ${620 + k * 7} L804 ${624 + k * 7}" stroke="#4a3c2e" stroke-width="2"/>`).join('')}
          <circle cx="800" cy="610" r="7" fill="#3a332c"/><circle cx="798" cy="608" r="2.2" fill="#6f6658"/>
        </g>
        <path d="M672 856 Q700 810 760 800 Q800 794 842 800 Q900 810 928 856 Z" fill="url(#slAsh)"/>
        ${Array.from({ length: 11 }, (_, i) => { const a = Math.PI + i / 10 * Math.PI; return `<ellipse cx="${f1(800 + Math.cos(a) * 140)}" cy="${f1(856 + Math.sin(a) * -8 + 2)}" rx="${f1(R(14, 20))}" ry="${f1(R(8, 11))}" fill="${i % 2 ? '#2c2520' : '#3a322b'}"/>`; }).join('')}
        <path d="M712 846 l70 -26 M888 846 l-74 -24" stroke="#1f150e" stroke-width="12" stroke-linecap="round"/>
        <path d="M712 846 l70 -26 M888 846 l-74 -24" stroke="#ff6a14" stroke-width="2" stroke-linecap="round" opacity=".55" class="sl-embers"/>
        <g fill="#cbbfa8" opacity=".75"><path d="M694 840 q8 -10 22 -4 q4 8 -4 12 q-10 2 -18 -8Z"/><circle cx="700" cy="836" r="2" fill="#1a1410"/><circle cx="708" cy="836" r="2" fill="#1a1410"/>
          <path d="M868 846 l36 -6" stroke="#cbbfa8" stroke-width="5" stroke-linecap="round"/><circle cx="868" cy="846" r="4"/><circle cx="904" cy="840" r="4"/></g>
        <g class="sl-flames">
          <path d="M800 832 C760 800 778 752 792 724 C796 752 812 760 814 742 C830 772 842 806 800 832Z" fill="url(#slFire)" class="sl-f1"/>
          <path d="M786 832 C760 812 764 786 772 770 C780 790 790 792 790 780 C800 800 806 820 786 832Z" fill="url(#slFire)" class="sl-f2"/>
          <path d="M816 832 C838 816 836 790 828 776 C824 794 814 796 814 786 C806 806 800 822 816 832Z" fill="url(#slFire)" class="sl-f3"/>
        </g>

      </g>`) +
    `<div class="fog f1"></div><div class="fog f2"></div>` +
    parts('ember', 30, () => `left:${R(43, 57)}%;animation-duration:${R(4, 9)}s;animation-delay:-${R(0, 9)}s;--dx:${R(-90, 90).toFixed(0)}px`);

  // ---------------------------------------------------------------- blocks: clean 16×16 block textures, a lake, a cottage
  function mcTex(id, b, base, fn) {
    const p = b / 16; let o = `<pattern id="${id}" width="${b}" height="${b}" patternUnits="userSpaceOnUse"><rect width="${b}" height="${b}" fill="${base}"/>`;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = fn(i, j); if (c) o += `<rect x="${f1(i * p)}" y="${f1(j * p)}" width="${f1(p + 0.1)}" height="${f1(p + 0.1)}" fill="${c}"/>`; }
    return o + '</pattern>';
  }
  const dirtPx = () => { const r = rnd(); return r < 0.13 ? '#6e4d33' : r < 0.25 ? '#977050' : r < 0.28 ? '#5c4029' : null; };
  const stonePx = () => { const r = rnd(); return r < 0.15 ? '#757575' : r < 0.27 ? '#8a8a8a' : r < 0.3 ? '#686868' : null; };
  function blocksDefs(b) {
    const drip = Array.from({ length: 16 }, () => 3 + Math.floor(R(0, 3)));
    const ore = (id, c1, c2) => { const spots = [[3, 3], [9, 2], [5, 9], [11, 10], [2, 12]]; return mcTex(id, b, '#7f7f7f', (i, j) => { for (const [x, y] of spots) if (i >= x && i < x + 2 && j >= y && j < y + 2) return (i + j) % 2 ? c1 : c2; return stonePx(); }); };
    return [
      mcTex('mcGrass', b, '#866043', (i, j) => j < drip[i] ? ['#5f9e35', '#6aab3a', '#579330'][Math.floor(rnd() * 3)] : j === drip[i] && rnd() < 0.5 ? '#4f8a2a' : dirtPx()),
      mcTex('mcDirt', b, '#866043', dirtPx),
      mcTex('mcStone', b, '#7f7f7f', stonePx),
      ore('mcCoal', '#2a2a2a', '#3d3d3d'), ore('mcIron', '#d8af93', '#b98d70'), ore('mcDia', '#5decf5', '#2fb7c4'),
      mcTex('mcSand', b, '#dcd29d', () => { const r = rnd(); return r < 0.18 ? '#cfc48c' : r < 0.28 ? '#e7deb0' : null; }),
      mcTex('mcLog', b, '#6b5132', (i) => i % 4 === 0 ? '#57412a' : i % 4 === 2 && rnd() < 0.5 ? '#7a5e3a' : rnd() < 0.08 ? '#4a3722' : null),
      mcTex('mcLeaf', b, '#3c7d24', () => { const r = rnd(); return r < 0.2 ? '#2e641a' : r < 0.36 ? '#4b9030' : r < 0.42 ? '#24501a' : null; }),
      mcTex('mcPlank', b, '#a6834f', (i, j) => j % 4 === 3 ? '#7f6238' : i === [4, 12, 0, 8][Math.floor(j / 4)] ? '#8c6d3f' : rnd() < 0.1 ? '#b38f58' : null),
      mcTex('mcGlass', b, 'rgba(190,225,245,.28)', (i, j) => (i === 0 || j === 0 || i === 15 || j === 15) ? '#e3f2f8' : ((i === 3 && j > 2 && j < 6) || (i === 4 && j === 2) || (j === 3 && i === 5)) ? 'rgba(255,255,255,.8)' : null),
      mcTex('mcWater', b, 'rgba(48,92,214,.82)', (i, j) => j === 0 ? 'rgba(120,170,255,.85)' : (j % 5 === 2 && (i + j) % 7 < 3) ? 'rgba(90,140,240,.85)' : null),
      mcTex('mcCobble', b, '#7a7a7a', (i, j) => ((i * 7 + j * 3) % 11 === 0 || (j % 5 === 0 && i % 3 !== 1)) ? '#5a5a5a' : rnd() < 0.15 ? '#8e8e8e' : null),
    ].join('');
  }
  SCENES.blocks = () => `<div class="mc-sun"></div>` + parts('cloud block', 5, () => `top:${R(12, 24)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s`) + svg((() => {
    const b = 48, cols = 34; let o = `<defs>${blocksDefs(b)}${lg('mcSky', [[0, '#79a6ff'], [1, '#bcd6ff']])}</defs><rect width="1600" height="900" fill="url(#mcSky)"/>`;
    const blk = (c, r, fill, w = 1, h = 1) => `<rect x="${c * b}" y="${r * b}" width="${w * b}" height="${h * b}" fill="url(#${fill})"/>`;
    // far mountains (same blocks, hazed by the sky)
    for (let c = 0; c < cols; c++) { const t = Math.round(6.5 + 2.6 * Math.sin(c * 0.3 + 1) + 1.4 * Math.sin(c * 0.75)); o += blk(c, t, 'mcGrass') + blk(c, t + 1, 'mcDirt') + blk(c, t + 2, 'mcStone', 1, 19 - t); }
    o += `<rect width="1600" height="900" fill="#a9c6ff" opacity=".5"/>`;
    // the ground: a lake in the middle-left, a flat spot on the right for the cottage
    const top = []; for (let c = 0; c < cols; c++) top[c] = Math.round(11 + 1.1 * Math.sin(c * 0.45) + 0.9 * Math.sin(c * 1.1 + 2));
    for (let c = 9; c <= 15; c++) top[c] = 15; top[8] = top[16] = 13;
    for (let c = 23; c <= 30; c++) top[c] = 11;
    const ores = { '3,16': 'mcCoal', '20,15': 'mcCoal', '21,15': 'mcCoal', '27,17': 'mcIron', '6,17': 'mcDia', '32,15': 'mcCoal', '12,17': 'mcIron' };
    for (let c = 0; c < cols; c++) {
      const t = top[c], lake = c >= 9 && c <= 15, shore = c === 8 || c === 16;
      o += blk(c, t, lake || shore ? 'mcSand' : 'mcGrass') + blk(c, t + 1, 'mcDirt', 1, 2) + blk(c, t + 3, 'mcStone', 1, 19 - t - 3);
      for (let r = t + 3; r < 19; r++) if (ores[`${c},${r}`]) o += blk(c, r, ores[`${c},${r}`]);
      if (lake) o += blk(c, 13, 'mcWater', 1, 2);
    }
    // oak trees
    const tree = (c) => { const t = top[c]; let s = blk(c, t - 4, 'mcLog', 1, 4); s += blk(c - 2, t - 6, 'mcLeaf', 5, 2) + blk(c - 1, t - 7, 'mcLeaf', 3, 1) + blk(c, t - 8, 'mcLeaf'); return s; };
    for (const c of [3, 19, 32]) o += tree(c);
    // the cottage: cobble base, plank walls, log corners, glass, door, a stepped roof
    const g = 11; // ground row on the right
    o += blk(23, g - 1, 'mcCobble', 7, 1) + blk(24, g - 4, 'mcPlank', 5, 3) + blk(23, g - 4, 'mcLog', 1, 3) + blk(29, g - 4, 'mcLog', 1, 3);
    o += blk(25, g - 3, 'mcGlass') + blk(28, g - 3, 'mcGlass') + `<rect x="${26.5 * b}" y="${(g - 3) * b}" width="${b}" height="${2 * b}" fill="#6b4a26"/><rect x="${26.5 * b + 4}" y="${(g - 3) * b + 4}" width="${b - 8}" height="${b - 8}" fill="#82592e"/><rect x="${26.5 * b + b - 12}" y="${(g - 2) * b + 6}" width="5" height="5" fill="#2a1d10"/>`;
    for (let k = 0; k < 4; k++) o += blk(22 + k, g - 5 - k, 'mcPlank', 9 - 2 * k, 1);
    o += `<rect x="${22 * b}" y="${(g - 5) * b + b - 6}" width="${9 * b}" height="6" fill="rgba(0,0,0,.18)"/>`;
    // a torch by the door, flowers and grass tufts
    o += `<rect x="${25.6 * b}" y="${(g - 1) * b - 30}" width="7" height="30" fill="#6b5132"/><rect x="${25.6 * b}" y="${(g - 1) * b - 38}" width="7" height="9" fill="#ffd34a" class="mc-torch"/>`;
    for (const c of [1, 5, 6, 18, 21, 31]) { const y = top[c] * b; o += c % 2 ? `<rect x="${c * b + 20}" y="${y - 22}" width="5" height="22" fill="#3d7a22"/><rect x="${c * b + 15}" y="${y - 32}" width="15" height="12" fill="${c % 4 === 1 ? '#d8302a' : '#f2d22a'}"/><rect x="${c * b + 20}" y="${y - 28}" width="5" height="5" fill="#3a2410"/>` : `<path d="M${c * b + 8} ${y} v-14 h6 v8 h6 v-18 h6 v18 h6 v-10 h6 v16 Z" fill="#5c9c34"/>`; }
    return o;
  })(), 'shape-rendering="crispEdges"');

  // ---------------------------------------------------------------- glass: a night aurora seen through floating panes of glass
  SCENES.glass = () => `<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>` +
    parts('spark', 18, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(10, 20)}s;animation-delay:-${R(0, 20)}s`);

  // ---------------------------------------------------------------- aero: glossy hills, Vista swooshes, water, leaves and bubbles
  SCENES.aero = () => `<div class="ae-flare"></div>` + svg(`
      <defs>${lg('aeSky', [[0, '#1b8fe8'], [0.45, '#5cc2ff'], [0.75, '#bfeaff'], [1, '#e9fbff']])}
        ${lg('aeHill1', [[0, '#a6ec5a'], [1, '#3f9e1f']])}${lg('aeHill2', [[0, '#8fe04a'], [1, '#2c7f12']])}
        ${lg('aeWater', [[0, '#7fe3ff', 0.95], [1, '#0a8fd8']])}${lg('aeSw', [[0, '#ffffff', 0], [0.5, '#ffffff', 0.55], [1, '#ffffff', 0]], 1, 0)}
        ${lg('aeLeaf', [[0, '#c8ff7a'], [1, '#2f9a1c']], 1, 1)}${rg('aeSun', [[0, '#ffffff'], [0.2, '#ffffff', 0.85], [1, '#ffffff', 0]])}</defs>
      <rect width="1600" height="900" fill="url(#aeSky)"/>
      <circle cx="1240" cy="150" r="260" fill="url(#aeSun)"/>
      <path d="M-100 360 C300 250 700 420 1100 300 S1600 220 1750 280" stroke="url(#aeSw)" stroke-width="26" fill="none" class="ae-sw"/>
      <path d="M-100 400 C350 300 750 460 1150 340 S1600 270 1750 330" stroke="url(#aeSw)" stroke-width="8" fill="none" class="ae-sw s2"/>
      <path d="M-100 330 C250 280 650 360 1050 270" stroke="url(#aeSw)" stroke-width="3" fill="none"/>
      <path d="M-50 900 V620 C250 520 520 560 820 610 S1350 560 1650 520 V900 Z" fill="url(#aeHill1)"/>
      <path d="M-50 620 C250 520 520 560 820 610 S1350 560 1650 520" stroke="#ffffff" stroke-opacity=".55" stroke-width="5" fill="none"/>
      <path d="M-50 900 V700 C300 640 600 700 900 690 S1400 640 1650 660 V900 Z" fill="url(#aeHill2)"/>
      <path d="M-50 700 C300 640 600 700 900 690 S1400 640 1650 660" stroke="#e8ffd0" stroke-opacity=".5" stroke-width="4" fill="none"/>
      <path d="M-50 900 V790 C200 760 450 820 800 790 S1350 760 1650 790 V900 Z" fill="url(#aeWater)"/>
      <path d="M-50 792 C200 762 450 822 800 792 S1350 762 1650 792" stroke="#fff" stroke-opacity=".8" stroke-width="3" fill="none"/>
      ${Array.from({ length: 7 }, (_, i) => `<path d="M${100 + i * 220} ${830 + (i % 2) * 22} q40 -10 80 0" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" fill="none" class="ae-ripple"/>`).join('')}
      ${[[180, 590, 30], [1380, 560, -20], [700, 640, 10]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x} ${y} q40 -46 96 -6 q-50 40 -96 6Z" fill="url(#aeLeaf)"/><path d="M${x} ${y} q46 -10 92 -6" stroke="#eaffc8" stroke-width="2" fill="none" opacity=".7"/></g>`).join('')}`) +
    parts('bubble', 18, () => `left:${R(0, 100)}%;width:${R(18, 70)}px;animation-duration:${R(14, 30)}s;animation-delay:-${R(0, 30)}s`) +
    parts('ae-leaf', 6, () => `left:${R(0, 100)}%;animation-duration:${R(14, 24)}s;animation-delay:-${R(0, 24)}s`);

  // ---------------------------------------------------------------- wood: a cozy cabin room at night
  SCENES.wood = () => `<div class="lamp"></div>` + svg(`
      <defs><pattern id="wdPlank" width="240" height="900" patternUnits="userSpaceOnUse">
          <rect width="120" height="900" fill="#6b4224"/><rect x="120" width="120" height="900" fill="#74482a"/>
          ${Array.from({ length: 14 }, (_, k) => { const x = 8 + (k % 7) * 16 + (k > 6 ? 120 : 0); return `<path d="M${x} 0 C${x + 6} 200 ${x - 6} 400 ${x + 4} 600 S${x - 4} 800 ${x} 900" stroke="${k % 3 ? '#5c381e' : '#83532f'}" stroke-width="${k % 3 ? 1.4 : 2.2}" fill="none" opacity=".55"/>`; }).join('')}
          <ellipse cx="60" cy="330" rx="5" ry="14" fill="#4e2f18" opacity=".5"/><ellipse cx="180" cy="690" rx="4" ry="11" fill="#4e2f18" opacity=".5"/>
          <rect x="0" width="3" height="900" fill="#3b2312"/><rect x="120" width="3" height="900" fill="#3b2312"/></pattern>
        ${lg('wdFloor', [[0, '#4a2c16'], [1, '#2a170a']])}${lg('wdNight', [[0, '#0b1530'], [1, '#27406b']])}${rg('wdFire', [[0, '#ffcf6b', 0.55], [1, '#ff8a2a', 0]])}</defs>
      <rect width="1600" height="900" fill="url(#wdPlank)"/>
      <rect width="1600" height="900" fill="#000" opacity=".12"/>
      <g transform="translate(1150 170)">
        <rect x="-18" y="-18" width="376" height="336" fill="#3b2312"/><rect width="340" height="300" fill="url(#wdNight)"/>
        <circle cx="250" cy="70" r="26" fill="#fff4d0"/><circle cx="262" cy="64" r="24" fill="url(#wdNight)" opacity=".0"/>
        ${Array.from({ length: 18 }, () => `<circle cx="${f1(R(10, 330))}" cy="${f1(R(10, 160))}" r="${f1(R(0.8, 1.8))}" fill="#fff" opacity="${f1(R(0.4, 0.9))}"/>`).join('')}
        <path d="M0 230 Q80 200 170 225 T340 215 V300 H0Z" fill="#16264a"/>
        ${Array.from({ length: 9 }, (_, k) => pine(20 + k * 38 + R(-8, 8), 300, R(60, 110), '#0b1428')).join('')}
        <rect x="163" y="0" width="14" height="300" fill="#4a2c16"/><rect x="0" y="143" width="340" height="14" fill="#4a2c16"/>
        <rect x="-30" y="300" width="400" height="22" fill="#5a3519"/><rect x="-30" y="318" width="400" height="6" fill="#2a170a"/>
        <path d="M-40 -30 H40 Q20 150 50 330 H-40 Z" fill="#8a2a22"/><path d="M380 -30 H300 Q320 150 290 330 H380 Z" fill="#8a2a22"/>
        <path d="M-40 -30 H40 Q20 150 50 330" stroke="#5e1a14" stroke-width="3" fill="none"/><path d="M380 -30 H300 Q320 150 290 330" stroke="#5e1a14" stroke-width="3" fill="none"/>
        <rect x="-50" y="-40" width="440" height="12" rx="6" fill="#2a170a"/>
        <g transform="translate(150 270)"><path d="M0 30 h40 l-6 -30 h-28Z" fill="#a0522d"/><path d="M20 0 q-30 -40 -10 -70 q10 30 10 70 q4 -50 30 -60 q-10 40 -30 60" fill="#3f7d3a"/></g>
      </g>
      <g transform="translate(660 600)">
        <rect x="0" y="0" width="420" height="16" fill="#4a2c16"/><rect x="0" y="16" width="420" height="5" fill="#2a170a"/>
        <path d="M20 21 l14 30 h8 l-14 -30Z M392 21 l-14 30 h-8 l14 -30Z" fill="#3b2312"/>
        ${(() => { let x = 24, s = ''; const cs = ['#7a1f1f', '#1f4a6b', '#c9a227', '#2f5e33', '#5b3a6b', '#8a5a2b', '#a33', '#264653', '#e9c46a']; while (x < 300) { const w = R(14, 26), h = R(70, 110); s += `<rect x="${f1(x)}" y="${f1(-h)}" width="${f1(w)}" height="${f1(h)}" fill="${pick(cs)}"/><rect x="${f1(x + 2)}" y="${f1(-h + 12)}" width="${f1(w - 4)}" height="3" fill="#e9d8a6" opacity=".7"/><rect x="${f1(x + 2)}" y="${f1(-h * 0.3)}" width="${f1(w - 4)}" height="3" fill="#e9d8a6" opacity=".5"/>`; x += w + 2; } return s + `<rect x="${f1(x + 2)}" y="-96" width="22" height="96" fill="#5b3a6b" transform="rotate(14 ${f1(x + 2)} 0)"/>`; })()}
        <g transform="translate(350 0)"><rect x="-4" y="-30" width="34" height="30" rx="3" fill="#b8865b"/><path d="M13 -30 q-26 -30 -6 -50 q8 26 6 50 q10 -40 30 -40 q-14 22 -30 40" fill="#4a8a3a"/></g>
      </g>
      <g transform="translate(730 245)"><rect x="-10" y="-10" width="240" height="170" fill="#3b2312"/><rect x="-2" y="-2" width="224" height="154" fill="#c79a4a"/>
        <rect width="220" height="150" fill="#9cc6d8"/><path d="M0 120 L50 60 L80 90 L130 40 L190 100 L220 80 V150 H0Z" fill="#5d7b88"/><path d="M130 40 L145 58 L128 62 L115 56Z" fill="#eef4f6"/>
        <path d="M0 150 L0 120 Q60 100 110 125 T220 115 V150Z" fill="#3e6b3a"/></g>
      <rect x="0" y="770" width="1600" height="130" fill="url(#wdFloor)"/>
      ${Array.from({ length: 5 }, (_, k) => `<rect x="0" y="${790 + k * 24}" width="1600" height="2" fill="#1c0f05" opacity=".7"/>`).join('')}
      <rect x="0" y="764" width="1600" height="10" fill="#3b2312"/>
      <ellipse cx="820" cy="860" rx="420" ry="40" fill="#7a2a1e" opacity=".85"/><ellipse cx="820" cy="860" rx="380" ry="32" fill="none" stroke="#d9a34a" stroke-width="4" stroke-dasharray="14 10" opacity=".7"/>
      <g transform="translate(800 0)"><path d="M0 0 V110" stroke="#1c0f05" stroke-width="3"/><path d="M-46 150 Q0 96 46 150 Z" fill="#2e1a0c"/><ellipse cx="0" cy="152" rx="14" ry="8" fill="#ffe7a6" class="wd-bulb"/></g>`) +
    parts('mote', 24, () => `left:${R(30, 70)}%;top:${R(10, 70)}%;animation-duration:${R(10, 22)}s;animation-delay:-${R(0, 20)}s`);

  // ---------------------------------------------------------------- calm: a misty lake at dawn
  SCENES.calm = () => parts('cloud', 3, () => `top:${R(5, 20)}%;animation-duration:${R(90, 140)}s;animation-delay:-${R(0, 100)}s;transform:scale(${R(0.6, 1.1).toFixed(2)})`) + svg((() => {
    let mt = '';
    mt += peaks(470, 120, 220, 5, '#c9c2d6');
    mt += `<rect x="0" y="380" width="1600" height="120" fill="url(#caMist)"/>`;
    mt += peaks(520, 80, 160, 7, '#a7b3c4');
    mt += `<rect x="0" y="450" width="1600" height="100" fill="url(#caMist)"/>`;
    mt += ridge(560, 26, 5, '#7f99a0');
    let trees = ''; for (let x = -10; x < 560; x += R(16, 30)) trees += pine(x, 600, R(70, 150) * (1 - x / 900), '#3f5a55');
    for (let x = 1610; x > 1080; x -= R(16, 30)) trees += pine(x, 600, R(70, 160) * (1 - (1600 - x) / 900), '#3f5a55');
    return `<defs>${lg('caSky', [[0, '#9fb4d6'], [0.45, '#e9d6dc'], [0.8, '#ffe0c2'], [1, '#fff0dc']])}${lg('caMist', [[0, '#fff3e6', 0], [0.5, '#fff3e6', 0.65], [1, '#fff3e6', 0]])}
        ${lg('caLake', [[0, '#e6d7d8'], [0.4, '#a9bcc7'], [1, '#6b8794']])}${rg('caSun', [[0, '#fff7e0'], [0.25, '#ffe9c2', 0.8], [1, '#ffd9a8', 0]])}</defs>
      <rect width="1600" height="900" fill="url(#caSky)"/><circle cx="800" cy="520" r="300" fill="url(#caSun)"/><circle cx="800" cy="540" r="46" fill="#fff6e2" opacity=".9"/>
      ${mt}${trees}<rect x="0" y="560" width="1600" height="60" fill="url(#caMist)" opacity=".6"/>
      <rect x="0" y="600" width="1600" height="300" fill="url(#caLake)"/>
      <g transform="translate(0 1200) scale(1 -1)" opacity=".28">${trees}</g>
      <ellipse cx="800" cy="640" rx="70" ry="6" fill="#fff6e2" opacity=".7"/>
      ${Array.from({ length: 22 }, () => `<rect x="${f1(R(0, 1500))}" y="${f1(R(620, 880))}" width="${f1(R(40, 160))}" height="1.6" fill="#fff" opacity="${f1(R(0.15, 0.4))}" class="ca-shim"/>`).join('')}
      <g fill="#4a3a2c"><rect x="1080" y="720" width="420" height="16"/>${[1100, 1200, 1300, 1400, 1490].map((x) => `<rect x="${x}" y="726" width="10" height="70"/>`).join('')}</g>
      <g transform="translate(1440 690)"><rect x="-2" y="0" width="4" height="30" fill="#2c241c"/><rect x="-9" y="-18" width="18" height="20" rx="3" fill="#2c241c"/><rect x="-6" y="-15" width="12" height="14" fill="#ffc96b" class="ca-lantern"/></g>
      <g transform="translate(1200 700)"><path d="M-70 0 Q0 18 70 0 L60 12 Q0 26 -60 12 Z" fill="#5a3b26"/></g>`;
  })()) + parts('bird', 5, () => `top:${R(12, 32)}%;animation-duration:${R(30, 50)}s;animation-delay:-${R(0, 50)}s`).replace(/<\/i>/g, 'ˇ</i>');

  // ---------------------------------------------------------------- classic: the old Windows desktop, real icons and a solitaire win
  function w95Icon(kind) {
    if (kind === 0) return `<rect x="6" y="4" width="36" height="28" fill="#c3c3c3" stroke="#000" stroke-width="1"/><rect x="10" y="8" width="28" height="19" fill="#000080"/><rect x="12" y="10" width="10" height="2" fill="#6ff"/><rect x="18" y="32" width="12" height="4" fill="#808080"/><rect x="10" y="36" width="28" height="6" fill="#c3c3c3" stroke="#000" stroke-width="1"/>`;
    if (kind === 1) return `<path d="M12 12 H36 L33 42 H15 Z" fill="#dfdfdf" stroke="#000" stroke-width="1"/><rect x="9" y="8" width="30" height="5" fill="#c3c3c3" stroke="#000" stroke-width="1"/>${[18, 24, 30].map((x) => `<path d="M${x} 17 V38" stroke="#808080" stroke-width="1.5"/>`).join('')}`;
    if (kind === 2) return `<path d="M4 12 H18 L21 16 H44 V40 H4 Z" fill="#ffd34a" stroke="#000" stroke-width="1"/><rect x="10" y="6" width="22" height="16" fill="#fff" stroke="#000" stroke-width="1"/><path d="M13 10 H28 M13 13 H26 M13 16 H28" stroke="#000080" stroke-width="1"/><path d="M4 20 H44 V40 H4 Z" fill="#ffe27a" stroke="#000" stroke-width="1"/>`;
    if (kind === 3) return `<g stroke="#000" stroke-width="1"><rect x="2" y="6" width="20" height="15" fill="#c3c3c3"/><rect x="5" y="9" width="14" height="9" fill="#008080"/><rect x="26" y="6" width="20" height="15" fill="#c3c3c3"/><rect x="29" y="9" width="14" height="9" fill="#008080"/></g><path d="M12 22 V34 H36 V22 M24 34 V42" stroke="#000" stroke-width="2" fill="none"/>`;
    return `<circle cx="24" cy="24" r="18" fill="#2f7fd8" stroke="#000" stroke-width="1"/><path d="M12 16 q8 -2 10 4 q-2 6 -8 6 q-4 6 -2 10 M30 10 q6 8 2 14 q6 4 8 8" fill="#3fae3a" stroke="#2a7a26" stroke-width="2"/><ellipse cx="24" cy="24" rx="8" ry="18" fill="none" stroke="#fff" stroke-opacity=".4"/>`;
  }
  function card(x, y, n) {
    const suit = ['♥', '♠', '♦', '♣'][n % 4], red = n % 2 === 0;
    return `<g transform="translate(${f1(x)} ${f1(y)})"><rect width="58" height="80" rx="4" fill="#fff" stroke="#000" stroke-width="1"/><text x="6" y="17" font-family="Arial" font-size="14" font-weight="700" fill="${red ? '#c00' : '#000'}">${'A23456789'[n % 9]}</text><text x="29" y="54" font-family="Arial" font-size="28" text-anchor="middle" fill="${red ? '#c00' : '#000'}">${suit}</text></g>`;
  }
  SCENES.classic = () => svg(`
      <rect width="1600" height="900" fill="#008080"/>
      ${['My Computer', 'Recycle Bin', 'My Documents', 'Network', 'The Internet'].map((t, k) => `<g transform="translate(1470 ${130 + k * 112})" font-family="Tahoma, 'MS Sans Serif', Arial" font-size="15"><g transform="translate(9 0) scale(1.4)">${w95Icon(k)}</g>
        <text x="42" y="86" text-anchor="middle" fill="#fff">${t}</text></g>`).join('')}
`);

  // ---------------------------------------------------------------- arcade: a dark arcade hall, cabinets glowing, a cosmic carpet
  function cabinet(x, w, c1, c2, k) {
    const top = 330, h = 470;
    let s = `<g transform="translate(${x} 0)">`;
    s += `<path d="M0 ${top + 20} L10 ${top} H${w - 10} L${w} ${top + 20} V${top + h} H0 Z" fill="#14102a"/>`;
    s += `<path d="M0 ${top + 20} L10 ${top} H${w - 10} L${w} ${top + 20} V${top + h} H0 Z" fill="none" stroke="${c1}" stroke-width="3" opacity=".8"/>`;
    s += `<rect x="12" y="${top + 10}" width="${w - 24}" height="46" rx="4" fill="${c1}" class="ar-marq m${k % 3}"/><text x="${w / 2}" y="${top + 42}" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="14" fill="#14102a">${['STAR RUN', 'BLOCKO', 'RALLY', 'ZAP!', 'MAZE X'][k % 5]}</text>`;
    s += `<rect x="18" y="${top + 72}" width="${w - 36}" height="170" rx="10" fill="#05040c"/><rect x="26" y="${top + 80}" width="${w - 52}" height="154" rx="8" fill="${c2}" opacity=".35" class="ar-scr"/>`;
    const sx = 26, sy = top + 80, sw = w - 52;
    if (k % 3 === 0) s += Array.from({ length: 3 }, (_, r) => Array.from({ length: 5 }, (_, i) => `<rect x="${sx + 14 + i * (sw - 28) / 5}" y="${sy + 18 + r * 22}" width="14" height="10" fill="${['#ff4d8d', '#ffe14d', '#4dffd2'][r]}"/>`).join('')).join('') + `<path d="M${sx + sw / 2 - 12} ${sy + 140} h24 l-6 -10 h-12z" fill="#4dffd2"/>`;
    else if (k % 3 === 1) s += Array.from({ length: 4 }, (_, r) => `<rect x="${sx + 10}" y="${sy + 100 + r * 12}" width="${sw - 20 - r * 14}" height="10" fill="${['#ff4d8d', '#ffe14d', '#4d9dff', '#4dff7a'][r]}"/>`).join('') + `<rect x="${sx + sw / 2 - 7}" y="${sy + 20}" width="14" height="14" fill="#ffe14d"/>`;
    else s += `<path d="M${sx + 10} ${sy + 20} h${sw - 20} v40 h-${sw - 60} v40 h${sw - 60} v40" stroke="#4d9dff" stroke-width="4" fill="none"/>${Array.from({ length: 6 }, (_, i) => `<circle cx="${sx + 20 + i * (sw - 40) / 5}" cy="${sy + 40}" r="3" fill="#fff"/>`).join('')}<circle cx="${sx + 30}" cy="${sy + 80}" r="10" fill="#ffe14d"/>`;
    s += `<path d="M-6 ${top + 262} H${w + 6} L${w - 4} ${top + 300} H4 Z" fill="#1e1840"/><circle cx="${w * 0.3}" cy="${top + 276}" r="7" fill="#222"/><rect x="${w * 0.3 - 2}" y="${top + 262}" width="4" height="14" fill="#111"/><circle cx="${w * 0.3}" cy="${top + 260}" r="7" fill="${c1}"/>`;
    s += [0.58, 0.7, 0.82].map((f, i) => `<circle cx="${w * f}" cy="${top + 280}" r="6" fill="${['#ff4d8d', '#ffe14d', '#4dffd2'][i]}"/>`).join('');
    s += `<rect x="${w / 2 - 26}" y="${top + 330}" width="52" height="70" rx="3" fill="#0d0a1e" stroke="#2c2458"/><rect x="${w / 2 - 14}" y="${top + 344}" width="10" height="16" fill="#ff8a1a" class="ar-coin"/><rect x="${w / 2 + 4}" y="${top + 344}" width="10" height="16" fill="#ff8a1a" class="ar-coin"/>`;
    return s + '</g>';
  }
  SCENES.arcade = () => parts('star', 40, () => `left:${R(0, 100)}%;top:${R(0, 30)}%;animation-duration:${R(1.5, 4)}s;animation-delay:-${R(0, 4)}s`) + svg(`
      <defs>${lg('arWall', [[0, '#07051a'], [1, '#1a1040']])}${lg('arGlow', [[0, '#ff2bd6', 0], [1, '#ff2bd6', 0.25]])}
        <pattern id="arCarpet" width="160" height="160" patternUnits="userSpaceOnUse"><rect width="160" height="160" fill="#0c0820"/>
          <path d="M10 30 q20 -20 40 0 t40 0" stroke="#ff2bd6" stroke-width="4" fill="none"/><circle cx="120" cy="40" r="12" fill="none" stroke="#2bf3ff" stroke-width="4"/><path d="M30 110 l12 -22 l12 22 z" fill="#ffe14d"/>
          <path d="M100 120 l6 -6 l6 6 l-6 6z M140 100 l4 -4 l4 4 l-4 4z M70 70 l3 -3 l3 3 l-3 3z" fill="#fff"/><path d="M110 150 q14 -18 30 -6" stroke="#7a5cff" stroke-width="4" fill="none"/></pattern></defs>
      <rect width="1600" height="900" fill="url(#arWall)"/>
      <rect x="0" y="0" width="1600" height="300" fill="#05040e" opacity=".5"/>
      ${Array.from({ length: 24 }, (_, i) => `<circle cx="${30 + i * 68}" cy="${46 + Math.sin(i / 23 * Math.PI) * 30}" r="6" fill="${['#ff2bd6', '#ffe14d', '#2bf3ff'][i % 3]}" class="ar-bulb b${i % 3}"/>`).join('')}
      <path d="M0 40 Q800 110 1600 40" stroke="#2c2458" stroke-width="2" fill="none"/>
      <g class="ar-sign"><text x="1120" y="230" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="56" fill="none" stroke="#ff2bd6" stroke-width="4" style="filter:drop-shadow(0 0 12px #ff2bd6)">ARCADE</text>
        <text x="1120" y="275" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="18" fill="#2bf3ff" style="filter:drop-shadow(0 0 8px #2bf3ff)">★ HIGH SCORE 999990 ★</text></g>
      <rect x="0" y="780" width="1600" height="120" fill="url(#arCarpet)"/><rect x="0" y="780" width="1600" height="120" fill="#000" opacity=".25"/>
      <rect x="0" y="700" width="1600" height="100" fill="url(#arGlow)"/>
      ${[['#ff2bd6', '#ff7ae0'], ['#2bf3ff', '#4dd2ff'], ['#ffe14d', '#ffd04d'], ['#7a5cff', '#9a85ff'], ['#4dff7a', '#7aff9e']].slice(0, 4).map(([a, c], k) => cabinet(720 + k * 220, 190, a, c, k)).join('')}`) +
    `<div class="crt-lines"></div><div class="coin">INSERT COIN</div>`;

  // ---------------------------------------------------------------- vintage: a sepia parlour with a gramophone
  SCENES.vintage = () => `<div class="lamp vintage-lamp"></div>` + svg(`
      <defs><pattern id="vtPaper" width="120" height="160" patternUnits="userSpaceOnUse"><rect width="120" height="160" fill="#5a3f26"/>
          <g fill="#6d4f31" opacity=".8"><path d="M60 20 q20 20 0 50 q-20 -30 0 -50z M60 70 q26 10 30 30 q-30 0 -30 -30z M60 70 q-26 10 -30 30 q30 0 30 -30z"/><circle cx="60" cy="110" r="6"/>
          <path d="M0 100 q10 20 0 40 q-10 -20 0 -40z M120 100 q10 20 0 40 q-10 -20 0 -40z"/></g><rect x="58" y="0" width="4" height="160" fill="#4e3520" opacity=".25"/></pattern>
        ${lg('vtBrass', [[0, '#f4d58a'], [0.5, '#b8862f'], [1, '#6b4a16']], 1, 1)}${lg('vtWood', [[0, '#4a2a14'], [1, '#26140a']])}${rg('vtShade', [[0, '#ffe3a8', 0.9], [1, '#d9963e', 0.6]])}</defs>
      <rect width="1600" height="900" fill="url(#vtPaper)"/>
      <rect x="0" y="560" width="1600" height="340" fill="url(#vtWood)"/><rect x="0" y="552" width="1600" height="14" fill="#7a5530"/>
      ${Array.from({ length: 8 }, (_, k) => `<rect x="${30 + k * 200}" y="600" width="160" height="150" rx="4" fill="none" stroke="#5e381c" stroke-width="5"/>`).join('')}
      <rect x="0" y="780" width="1600" height="120" fill="#1d0f06"/>
      ${[[650, 150, 130, 170], [1380, 150, 120, 160]].map(([x, y, w, h]) => `<g><rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" fill="#8a6528"/><rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" fill="#3b2410"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c9ab7a"/>
        <path d="M${x} ${y + h} L${x} ${y + h * 0.6} Q${x + w * 0.3} ${y + h * 0.4} ${x + w * 0.55} ${y + h * 0.62} T${x + w} ${y + h * 0.5} V${y + h} Z" fill="#8a6a44"/><circle cx="${x + w * 0.7}" cy="${y + h * 0.3}" r="${w * 0.1}" fill="#efe0bd"/></g>`).join('')}
      <g transform="translate(1040 560)">
        <rect x="-150" y="0" width="300" height="20" fill="#3b2410"/><rect x="-130" y="20" width="14" height="200" fill="#2a170a"/><rect x="116" y="20" width="14" height="200" fill="#2a170a"/>
        <rect x="-90" y="-70" width="180" height="70" rx="6" fill="#5a3319"/><rect x="-90" y="-70" width="180" height="70" rx="6" fill="none" stroke="#b8862f" stroke-width="3"/>
        <ellipse cx="0" cy="-74" rx="80" ry="12" fill="#141414"/><ellipse cx="0" cy="-74" rx="22" ry="4" fill="#a33"/>
        <path d="M40 -80 Q60 -120 30 -150" stroke="url(#vtBrass)" stroke-width="12" fill="none" stroke-linecap="round"/>
        <path d="M30 -150 Q10 -200 -60 -250 Q-120 -300 -170 -280 Q-150 -220 -160 -170 Q-110 -180 -60 -170 Q0 -160 30 -150Z" fill="url(#vtBrass)"/>
        <path d="M-170 -280 Q-150 -220 -160 -170" stroke="#6b4a16" stroke-width="4" fill="none"/>${[0.3, 0.55, 0.8].map((t) => `<path d="M30 -150 Q${f1(-40 - t * 60)} ${f1(-200 - t * 40)} ${f1(-170 + (1 - t) * 30)} ${f1(-280 + t * 110)}" stroke="#7a5418" stroke-width="2" fill="none" opacity=".7"/>`).join('')}
        <path d="M70 -30 h20 v-8 h10" stroke="#b8862f" stroke-width="5" fill="none"/></g>
      <g transform="translate(1330 780)"><path d="M0 0 V-330" stroke="#2a170a" stroke-width="8"/><ellipse cx="0" cy="0" rx="40" ry="8" fill="#2a170a"/>
        <path d="M-70 -320 H70 L50 -400 H-50 Z" fill="url(#vtShade)" class="vt-shade"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${-70 + i * 10.7} -320 v14" stroke="#b8862f" stroke-width="2"/>`).join('')}</g>
      <g transform="translate(600 780)" fill="#1c0e05"><rect x="-10" y="-60" width="300" height="60" rx="6"/><rect x="0" y="-150" width="280" height="90" rx="8" fill="#5a3319"/>
        ${Array.from({ length: 6 }, (_, i) => `<rect x="${18 + i * 44}" y="-140" width="10" height="72" fill="#${['7a1f1f', '1f4a6b', 'c9a227', '2f5e33', '5b3a6b', '8a5a2b'][i]}"/>`).join('')}</g>`) +
    `<div class="grain"></div><div class="vignette"></div>` +
    parts('mote', 30, () => `left:${R(0, 100)}%;top:${R(0, 100)}%;animation-duration:${R(10, 24)}s;animation-delay:-${R(0, 20)}s`);

  // ---------------------------------------------------------------- jazz: a speakeasy stage — brick wall, a neon sign, instruments, candle-lit tables
  SCENES.jazz = () => `<div class="spot s1"></div><div class="spot s2"></div>` + svg(`
      <defs>${lg('jzCur', Array.from({ length: 9 }, (_, i) => [i / 8, i % 2 ? '#5a0c16' : '#8e1a28']), 1, 0)}
        ${lg('jzStage', [[0, '#5a3418'], [1, '#1e0f07']])}${lg('jzGold', [[0, '#ffe39a'], [0.5, '#d4a640'], [1, '#7a5518']], 1, 1)}${rg('jzBok', [[0, '#ffcf6b', 0.55], [1, '#ffcf6b', 0]])}${rg('jzCandle', [[0, '#ffcf6b', 0.6], [1, '#ff8a2a', 0]])}
        <pattern id="jzBrick" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#2a0d10"/><rect x="2" y="2" width="76" height="16" fill="#3a1216"/><rect x="-38" y="22" width="76" height="16" fill="#35101a"/><rect x="42" y="22" width="76" height="16" fill="#3d1418"/></pattern></defs>
      <rect width="1600" height="720" fill="url(#jzBrick)"/><rect width="1600" height="720" fill="#000" opacity=".35"/>
      ${Array.from({ length: 14 }, () => `<circle cx="${f1(R(280, 1320))}" cy="${f1(R(160, 520))}" r="${f1(R(18, 46))}" fill="url(#jzBok)"/>`).join('')}
      <g class="jz-neon"><text x="1060" y="250" text-anchor="middle" font-family="'Cinzel', Georgia, serif" font-style="italic" font-weight="700" font-size="110" fill="none" stroke="#ff4fa3" stroke-width="4" style="filter:drop-shadow(0 0 14px #ff4fa3)">Jazz</text>
        <text x="1060" y="300" text-anchor="middle" font-family="'Cinzel', Georgia, serif" font-size="26" fill="#ffd27a" style="filter:drop-shadow(0 0 8px #ffb347)" letter-spacing="10">LIVE TONIGHT</text></g>
      <rect x="0" y="720" width="1600" height="180" fill="url(#jzStage)"/>
      ${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 100} 720 L${i * 100 - 60} 900" stroke="#2a160a" stroke-width="2"/>`).join('')}
      <rect x="0" y="714" width="1600" height="8" fill="#d4af37" opacity=".6"/>
      <g transform="translate(360 0)">
        <path d="M0 720 V600 Q0 560 50 560 H230 Q290 560 300 610 Q310 650 360 660 Q380 668 380 690 V720 Z" fill="#0d0507"/>
        <path d="M10 560 L120 470 L130 480 L40 566Z" fill="#0d0507"/><path d="M10 570 Q190 556 360 662" stroke="#3a1d20" stroke-width="3" fill="none"/>
        <rect x="20" y="604" width="250" height="12" fill="#efe7d4" opacity=".85"/>${Array.from({ length: 17 }, (_, i) => `<rect x="${24 + i * 14.5}" y="604" width="7" height="7" fill="#0d0507"/>`).join('')}
        ${[30, 200, 350].map((x) => `<rect x="${x}" y="700" width="12" height="74" fill="#0d0507"/>`).join('')}</g>
      <g transform="translate(1000 720)" fill="#140709">
        <path d="M0 -200 C-36 -200 -40 -160 -24 -140 C-50 -120 -50 -60 -20 -40 L20 -40 C50 -60 50 -120 24 -140 C40 -160 36 -200 0 -200Z" fill="#4a1e10"/>
        <path d="M0 -200 C-36 -200 -40 -160 -24 -140 C-50 -120 -50 -60 -20 -40 L20 -40 C50 -60 50 -120 24 -140 C40 -160 36 -200 0 -200Z" fill="none" stroke="#7a3a1c" stroke-width="3"/>
        <path d="M-12 -120 q-6 12 0 24 M12 -120 q6 12 0 24" stroke="#1a0805" stroke-width="3" fill="none"/><rect x="-3" y="-340" width="6" height="150" fill="#1a0805"/><circle cx="0" cy="-344" r="8" fill="#1a0805"/><rect x="-2" y="-40" width="4" height="40" fill="#1a0805"/></g>
      <g transform="translate(1160 720)"><path d="M0 0 L-16 0 L0 -12 L16 0Z M0 -12 V-120" stroke="#1a0b0e" stroke-width="4" fill="#1a0b0e"/>
        <path d="M6 -126 C30 -128 34 -100 30 -60 C28 -20 0 -10 -10 -26 C-20 -40 -4 -56 8 -50" stroke="url(#jzGold)" stroke-width="16" fill="none" stroke-linecap="round"/>
        <ellipse cx="6" cy="-50" rx="16" ry="10" fill="#7a5518"/><path d="M6 -126 Q-10 -150 -24 -146" stroke="url(#jzGold)" stroke-width="6" fill="none"/>
        ${[-110, -96, -82, -68].map((y) => `<circle cx="28" cy="${y}" r="3" fill="#ffe39a"/>`).join('')}</g>
      <g transform="translate(1290 720)"><circle cx="0" cy="-60" r="58" fill="#1a0b0e" stroke="#d4af37" stroke-width="3"/><circle cx="0" cy="-60" r="40" fill="#2a0d10"/>
        <text x="0" y="-52" text-anchor="middle" font-family="'Cinzel', serif" font-size="18" fill="#d4af37">JAZZ</text>
        <ellipse cx="-70" cy="-120" rx="44" ry="8" fill="url(#jzGold)"/><path d="M-70 -120 V0" stroke="#1a0b0e" stroke-width="4"/><ellipse cx="80" cy="-140" rx="40" ry="7" fill="url(#jzGold)"/><path d="M80 -140 V0" stroke="#1a0b0e" stroke-width="4"/>
        <rect x="46" y="-110" width="50" height="28" rx="6" fill="#1a0b0e" stroke="#d4af37" stroke-width="2"/></g>
      <g transform="translate(800 720)"><path d="M-14 0 H14 M0 0 V-170" stroke="#1a0b0e" stroke-width="5"/><rect x="-10" y="-206" width="20" height="38" rx="9" fill="#8f8f8f"/>${[0, 1, 2, 3].map((i) => `<rect x="-9" y="${-200 + i * 8}" width="18" height="2" fill="#333"/>`).join('')}</g>
      <path d="M0 0 H270 Q230 300 260 600 Q200 640 0 660 Z" fill="url(#jzCur)"/><path d="M1600 0 H1330 Q1370 300 1340 600 Q1400 640 1600 660 Z" fill="url(#jzCur)"/>
      <path d="M0 0 H1600 V70 Q1200 110 800 80 Q400 110 0 70 Z" fill="#7a1422"/><path d="M0 70 Q400 110 800 80 Q1200 110 1600 70" fill="none" stroke="#d4af37" stroke-width="5"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${40 + i * 80}" cy="${86 + (i % 2) * 8}" r="6" fill="#ffd27a" class="jz-bulb"/>`).join('')}
      ${[200, 620, 1000, 1420].map((x) => `<g transform="translate(${x} 900)"><ellipse cx="0" cy="-70" rx="90" ry="16" fill="#0a0405"/><rect x="-6" y="-70" width="12" height="70" fill="#0a0405"/><circle cx="0" cy="-90" r="60" fill="url(#jzCandle)"/><rect x="-6" y="-96" width="12" height="20" rx="3" fill="#d94a2a" opacity=".9"/><circle cx="0" cy="-100" r="4" fill="#ffe7a0" class="jz-flame"/></g>`).join('')}`) +
    parts('note', 12, () => `left:${R(20, 80)}%;animation-duration:${R(12, 22)}s;animation-delay:-${R(0, 22)}s;font-size:${R(18, 34)}px`).replace(/<\/i>/g, () => (rnd() < 0.5 ? '♪' : '♫') + '</i>');

  // ---------------------------------------------------------------- neon: synthwave — a striped sun and glowing wireframe mountains
  SCENES.neon = () => parts('star', 50, () => `left:${R(0, 100)}%;top:${R(0, 45)}%;animation-duration:${R(2, 5)}s;animation-delay:-${R(0, 5)}s`) + svg((() => {
    const range = (y, hMin, hMax, n, stroke, fill) => { const p = peaks(y, hMin, hMax, n, fill); const d = /d="([^"]+)"/.exec(p)[1]; return p + `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5" style="filter:drop-shadow(0 0 6px ${stroke})"/>`; };
    return `<defs>${lg('nnSky', [[0, '#05010f'], [0.55, '#2a0645'], [1, '#6a0f6e']])}${lg('nnSun', [[0, '#ffe45e'], [0.5, '#ff8a3d'], [1, '#ff2bd6']])}
        <mask id="nnCut"><rect width="1600" height="900" fill="#fff"/>${Array.from({ length: 9 }, (_, i) => `<rect x="0" y="${330 + i * 22}" width="1600" height="${3 + i * 1.6}" fill="#000"/>`).join('')}</mask></defs>
      <rect width="1600" height="900" fill="url(#nnSky)"/>
      <circle cx="800" cy="440" r="200" fill="url(#nnSun)" mask="url(#nnCut)" style="filter:drop-shadow(0 0 40px rgba(255,43,214,.6))"/>
      ${range(460, 90, 200, 6, '#2bf3ff', '#0d0424')}${range(460, 40, 110, 9, '#ff2bd6', '#140630')}`;
  })()) + `<div class="horizon"></div><div class="grid-floor"></div>`;

  // ---------------------------------------------------------------- pirate: a proper galleon off a palm island
  function galleon() {
    const sail = (x, y, w, h, bulge) => `<path d="M${x} ${y} Q${x + w / 2} ${y - 10} ${x + w} ${y} Q${x + w + bulge} ${y + h / 2} ${x + w - 4} ${y + h} Q${x + w / 2} ${y + h + 14} ${x + 4} ${y + h} Q${x + bulge} ${y + h / 2} ${x} ${y}Z" fill="url(#prSail)" stroke="#bfa77a" stroke-width="2"/>`;
    return `<g class="pr-ship">
      <path d="M-260 -20 L-290 -110 L-210 -110 L-190 -40 Z" fill="#4a2a12"/>
      <path d="M-300 -40 Q-280 60 -200 80 L200 80 Q280 60 300 -10 L240 -20 L-220 -30 Z" fill="url(#prHull)"/>
      <path d="M-296 -30 L300 -14" stroke="#c9a24a" stroke-width="5"/><path d="M-280 20 Q0 34 290 14" stroke="#c9a24a" stroke-width="3"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${-220 + i * 56}" y="-4" width="18" height="14" fill="#1a0e06" stroke="#c9a24a" stroke-width="1.5"/>`).join('')}
      <path d="M-300 -40 L-300 -120 L-200 -120 L-200 -36Z" fill="#5c3618"/>${[0, 1, 2].map((i) => `<rect x="${-290 + i * 30}" y="-104" width="20" height="26" fill="#ffd27a" opacity=".8"/>`).join('')}
      <path d="M300 -10 L400 -60" stroke="#4a2a12" stroke-width="8"/>
      ${[[-120, 360], [40, 420], [190, 330]].map(([x, h]) => `<rect x="${x - 5}" y="${-20 - h}" width="10" height="${h}" fill="#3b2410"/><rect x="${x - 60}" y="${-20 - h * 0.92}" width="120" height="6" fill="#3b2410"/><rect x="${x - 70}" y="${-20 - h * 0.55}" width="140" height="6" fill="#3b2410"/>`).join('')}
      ${[[-120, 360], [40, 420], [190, 330]].map(([x, h]) => sail(x - 58, -20 - h * 0.92 + 6, 116, h * 0.34, 14) + sail(x - 68, -20 - h * 0.55 + 6, 136, h * 0.42, 18)).join('')}
      <path d="M-120 -380 L-300 -30 M40 -440 L-200 -30 M40 -440 L300 -20 M190 -350 L400 -60" stroke="#2a1a0c" stroke-width="1.6" opacity=".7"/>
      <rect x="36" y="-520" width="8" height="84" fill="#3b2410"/><circle cx="40" cy="-522" r="6" fill="#3b2410"/><g class="pr-flag"><path d="M44 -514 H150 Q138 -490 150 -466 H44Z" fill="#111"/><circle cx="96" cy="-496" r="10" fill="#f4f1e8"/><rect x="89" y="-490" width="14" height="8" rx="2" fill="#f4f1e8"/><circle cx="92" cy="-497" r="2.8" fill="#111"/><circle cx="100" cy="-497" r="2.8" fill="#111"/><path d="M78 -480 L114 -470 M114 -480 L78 -470" stroke="#f4f1e8" stroke-width="4" stroke-linecap="round"/></g>
    </g>`;
  }
  SCENES.pirate = () => parts('cloud', 5, () => `top:${R(4, 26)}%;animation-duration:${R(80, 140)}s;animation-delay:-${R(0, 120)}s;transform:scale(${R(0.6, 1.2).toFixed(2)})`) +
    parts('gull', 5, () => `top:${R(8, 30)}%;animation-duration:${R(22, 40)}s;animation-delay:-${R(0, 40)}s`).replace(/<\/i>/g, 'ˇ</i>') + svg(`
      <defs>${lg('prSky', [[0, '#3b9be0'], [0.7, '#a8dcf5'], [1, '#fff1cf']])}${lg('prSea', [[0, '#2bb3c9'], [0.4, '#1580a6'], [1, '#08395a']])}
        ${lg('prHull', [[0, '#6b3e1c'], [1, '#2e170a']])}${lg('prSail', [[0, '#fbf4e2'], [1, '#d9c7a0']], 1, 0)}${rg('prSun', [[0, '#fffbe6'], [0.3, '#fff0b0', 0.8], [1, '#ffd36b', 0]])}</defs>
      <rect width="1600" height="900" fill="url(#prSky)"/><circle cx="420" cy="560" r="180" fill="url(#prSun)"/>
      <path d="M1120 600 Q1240 520 1330 560 Q1420 470 1520 540 Q1570 520 1640 560 V600Z" fill="#3c7a48" opacity=".75"/>
      <rect x="0" y="600" width="1600" height="300" fill="url(#prSea)"/>
      ${Array.from({ length: 7 }, (_, i) => `<rect x="${f1(420 - (30 + i * 12) / 2)}" y="${612 + i * 16}" width="${30 + i * 12}" height="3" rx="1.5" fill="#fff3c4" opacity="${f1(0.55 - i * 0.06)}"/>`).join('')}
      <path d="M1240 612 Q1380 560 1520 612 Z" fill="#ecd59a"/>${palm(1340, 612, 0.42, '#2c5a2a')}${palm(1420, 612, 0.55, '#2c5a2a')}
      <g transform="translate(860 720) scale(.78)">${galleon()}</g>
      ${Array.from({ length: 18 }, () => `<path d="M${f1(R(0, 1550))} ${f1(R(630, 880))} q14 -8 28 0" stroke="#fff" stroke-opacity="${f1(R(0.25, 0.6))}" stroke-width="2" fill="none" class="pr-glint"/>`).join('')}`) +
    `<div class="wave w1"></div><div class="wave w2"></div><div class="wave w3"></div>`;

  // ---------------------------------------------------------------- night: the security office gets its posters, fan, door buttons and checkered wall
  add('night', () => svg(`
      <g opacity=".9">${Array.from({ length: 40 }, (_, i) => `<rect x="${i * 40}" y="560" width="20" height="20" fill="#e9e6df" opacity=".12"/><rect x="${i * 40 + 20}" y="580" width="20" height="20" fill="#e9e6df" opacity=".12"/>`).join('')}</g>
      <g transform="translate(720 290) rotate(-3)"><rect width="140" height="190" fill="#d9cfa8" opacity=".55"/><text x="70" y="40" text-anchor="middle" font-family="monospace" font-size="18" fill="#7a1a1a" opacity=".8">SAFETY</text><text x="70" y="62" text-anchor="middle" font-family="monospace" font-size="18" fill="#7a1a1a" opacity=".8">FIRST</text><circle cx="70" cy="120" r="34" fill="none" stroke="#7a1a1a" stroke-width="6" opacity=".7"/><path d="M70 98 V124 M70 134 V138" stroke="#7a1a1a" stroke-width="7" opacity=".7"/></g>
      <g transform="translate(990 280) rotate(4)"><rect width="150" height="120" fill="#efe9d8" opacity=".45"/><path d="M20 90 L75 25 L130 90Z" fill="#e0a83a" opacity=".6"/><circle cx="75" cy="60" r="8" fill="#b33" opacity=".6"/><circle cx="60" cy="74" r="7" fill="#b33" opacity=".6"/><circle cx="92" cy="76" r="7" fill="#b33" opacity=".6"/><text x="75" y="112" text-anchor="middle" font-family="cursive" font-size="14" fill="#335" opacity=".7">best pizza!!</text></g>
      ${[[390, 470], [1205, 470]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect width="26" height="70" rx="3" fill="#2a2430"/><circle cx="13" cy="20" r="8" fill="#c22" class="nt-btn"/><circle cx="13" cy="48" r="8" fill="#ddd" opacity=".7"/></g>`).join('')}
      <g transform="translate(930 650)"><rect x="-4" y="0" width="8" height="70" fill="#2b2420"/><ellipse cx="0" cy="70" rx="26" ry="6" fill="#2b2420"/><circle cx="0" cy="-8" r="42" fill="none" stroke="#4a4240" stroke-width="3"/>
        <g class="nt-fan">${[0, 120, 240].map((a) => `<ellipse cx="0" cy="-28" rx="11" ry="22" fill="#5a524e" transform="rotate(${a} 0 -8)"/>`).join('')}</g><circle cx="0" cy="-8" r="7" fill="#3a3330"/></g>
      <g transform="translate(640 700)"><rect width="60" height="20" fill="#ece6d6" opacity=".7" transform="rotate(-6)"/><rect x="10" y="-6" width="60" height="20" fill="#f6f1e2" opacity=".6" transform="rotate(4)"/></g>
      <path d="M0 140 Q400 170 800 150 T1600 160" stroke="#1d1a20" stroke-width="5" fill="none"/>`));

  // ---------------------------------------------------------------- farm: a red barn, a windmill and chickens join the pixel farm
  add('farm', () => svg((() => {
    const u = 10; let o = '';
    // barn (left of the field)
    const bx = 760; o += px(bx, 560, 150, 100, '#b5432f') + px(bx, 560, 150, 6, '#8c2f20');
    for (let i = 0; i < 6; i++) o += px(bx + i * u * 1.5 - 6, 560 - (i + 1) * u, 162 - i * u * 3, u, i % 2 ? '#6b3a2a' : '#5c3022');
    o += px(bx + 45, 600, 60, 60, '#f2efe6') + px(bx + 51, 606, 48, 54, '#8c2f20') + `<path d="M${bx + 51} 606 L${bx + 99} 660 M${bx + 99} 606 L${bx + 51} 660" stroke="#f2efe6" stroke-width="6"/>`;
    o += px(bx + 60, 572, 30, 20, '#f2efe6') + px(bx + 64, 576, 22, 12, '#3a2410');
    // windmill (far)
    o += `<g transform="translate(1040 600)"><path d="M-14 0 L-8 -120 L8 -120 L14 0Z" fill="#e8dcc0"/><rect x="-10" y="-130" width="20" height="14" fill="#b5432f"/><g class="fm-mill">${[0, 90, 180, 270].map((a) => `<rect x="-4" y="-200" width="8" height="76" fill="#f4efe2" transform="rotate(${a} 0 -124)"/><rect x="4" y="-196" width="14" height="60" fill="#d9cfb6" transform="rotate(${a} 0 -124)"/>`).join('')}</g></g>`;
    // chickens
    for (const [x, y] of [[1060, 760], [1100, 790], [980, 820]]) o += `<g class="fm-chick" transform="translate(${x} ${y})">${px(0, 0, 20, 14, '#fff')}${px(14, -10, 10, 12, '#fff')}${px(24, -6, 5, 4, '#f0b23a')}${px(16, -14, 5, 4, '#d8323a')}${px(4, 14, 3, 6, '#f0b23a')}${px(12, 14, 3, 6, '#f0b23a')}${px(19, -6, 2, 2, '#111')}</g>`;
    return o;
  })(), 'shape-rendering="crispEdges"'));

  // ---------------------------------------------------------------- cyber: a wet street that mirrors the neon, and a holographic koi
  add('cyber', () => svg(`
      <defs>${lg('cyStreet', [[0, '#0a0a18'], [1, '#02020a']])}${lg('cyHolo', [[0, '#2bf3ff', 0.75], [1, '#ff2bd6', 0.35]], 1, 1)}</defs>
      <rect x="0" y="820" width="1600" height="80" fill="url(#cyStreet)"/>
      ${Array.from({ length: 26 }, () => { const x = R(0, 1600); return `<rect x="${f1(x)}" y="${f1(R(826, 890))}" width="${f1(R(20, 90))}" height="2" fill="${pick(['#ff2a6d', '#05d9e8', '#fcee0a'])}" opacity="${f1(R(0.25, 0.6))}"/>`; }).join('')}
      <g class="cy-koi" style="filter:drop-shadow(0 0 10px #2bf3ff)" transform="translate(0 130)"><path d="M1040 470 C1100 420 1200 430 1240 470 C1200 510 1100 520 1040 470Z" fill="url(#cyHolo)"/><path d="M1240 470 L1290 440 L1280 470 L1290 500Z" fill="url(#cyHolo)"/>
        <path d="M1120 440 q20 -30 50 -20 M1120 500 q20 30 50 20" stroke="#2bf3ff" stroke-width="3" fill="none" opacity=".8"/><circle cx="1070" cy="464" r="4" fill="#fff"/>
        ${Array.from({ length: 5 }, (_, i) => `<path d="M${1090 + i * 26} 452 q10 18 0 36" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" fill="none"/>`).join('')}</g>
      `));

  // ---------------------------------------------------------------- miami: the palms reflected in a glossy sea, and a pastel car on the road
  add('miami', () => svg(`<g opacity=".18" transform="translate(0 1540) scale(1 -1)">${palm(170, 900, 1.25, '#ff4fa3') + palm(1430, 900, 1.35, '#ff4fa3')}</g>`));


  // ================= 19 Dec (v4): blocks, jazz, vintage, najdi and the pirate sea, drawn again with more care =================

  // ---------------------------------------------------------------- blocks: a small floating block island at sunset (a nod, not a whole world)
  SCENES.blocks = () => parts('cloud block', 4, () => `top:${R(14, 30)}%;animation-duration:${R(90, 150)}s;animation-delay:-${R(0, 120)}s`) + svg((() => {
    const a = 40, ox = 1120, oy = 520;
    const P = (x, y, z) => [ox + (x - y) * a, oy + (x + y) * a / 2 - z * a];
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    // a face split into 4×4 "pixels": c(u, v) gives each one's colour (u across, v down)
    const face = (A, B, C, D, c, shade) => {
      let o = '';
      for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) {
        const q = (uu, vv) => lerp(lerp(A, B, uu), lerp(D, C, uu), vv);
        const p1 = q(u / 4, v / 4), p2 = q((u + 1) / 4, v / 4), p3 = q((u + 1) / 4, (v + 1) / 4), p4 = q(u / 4, (v + 1) / 4);
        o += `<polygon points="${[p1, p2, p3, p4].map((p) => p.map(f1).join(',')).join(' ')}" fill="${c(u, v)}" ${shade ? `opacity="1"` : ''}/>`;
      }
      return o;
    };
    const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16); const ch = (s) => Math.round(((n >> s) & 255) * k); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
    const KIND = {
      grass: { top: ['#6aab3a', '#5f9e35', '#76b843'], side: (v) => v === 0 ? ['#5f9e35', '#6aab3a'] : ['#8a6446', '#7a573b', '#96704c'] },
      dirt: { top: ['#8a6446', '#7a573b'], side: () => ['#8a6446', '#7a573b', '#96704c'] },
      stone: { top: ['#8a8a8a', '#7d7d7d'], side: () => ['#858585', '#7a7a7a', '#909090'] },
      log: { top: ['#a5824f', '#8a6a3c'], side: () => ['#6b5132', '#5c442a', '#765a37'] },
      leaf: { top: ['#3f8a28', '#357a20', '#4b9a30'], side: () => ['#3f8a28', '#30701c', '#4b9a30'] },
      water: { top: ['#3f76e4', '#4a82ee'], side: () => ['#3f76e4', '#3a6cd4'] },
      gold: { top: ['#f6d33c', '#e8b923'], side: () => ['#7f7f7f', '#f6d33c', '#8a8a8a'] },
      glow: { top: ['#ffe28a', '#ffd25a'], side: () => ['#e9b44c', '#ffd25a', '#c98d32'] },
    };
    const cubes = [];
    const put = (i, j, k, kind) => cubes.push({ i, j, k, kind });
    // the island: grass on top, dirt under it, stone tapering below; a little pond; one higher step
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      if ((i === 0 || i === 5) && (j === 0 || j === 5)) continue;
      put(i, j, 0, (i === 3 || i === 4) && j === 4 ? 'water' : 'grass');
      put(i, j, -1, 'dirt');
    }
    put(1, 1, 1, 'grass'); put(1, 2, 1, 'grass');
    // the tree
    for (let k = 1; k <= 3; k++) put(2, 2, k, 'log');
    for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) { put(i, j, 4, 'leaf'); if (Math.abs(i - 2) + Math.abs(j - 2) < 2) put(i, j, 5, 'leaf'); }
    put(4, 1, 1, 'glow'); // a lamp block
    cubes.sort((p, q) => (p.i + p.j) - (q.i + q.j) || p.k - q.k || p.i - q.i);
    const cube = ({ i, j, k, kind }, dx = 0, dy = 0) => {
      const K = KIND[kind], sh = (p) => [p[0] + dx, p[1] + dy];
      const t = [P(i, j, k + 1), P(i + 1, j, k + 1), P(i + 1, j + 1, k + 1), P(i, j + 1, k + 1)].map(sh);
      const L = [P(i, j + 1, k + 1), P(i + 1, j + 1, k + 1), P(i + 1, j + 1, k), P(i, j + 1, k)].map(sh);
      const Rf = [P(i + 1, j, k + 1), P(i + 1, j + 1, k + 1), P(i + 1, j + 1, k), P(i + 1, j, k)].map(sh);
      const pickc = (arr) => arr[Math.floor(rnd() * arr.length)];
      return face(...t, () => pickc(K.top)) + face(...L, (u, v) => mix(pickc(K.side(v)), 0.82)) + face(...Rf, (u, v) => mix(pickc(K.side(v)), 0.66));
    };
    let island = cubes.map((c) => cube(c)).join('');
    // flowers and tall grass on top
    for (const [i, j, c] of [[4, 2, '#d8302a'], [0, 3, '#f2d22a'], [3, 1, '#ffffff'], [1, 4, '#d8302a']]) {
      const [x, y] = P(i + 0.5, j + 0.5, 1);
      island += `<rect x="${f1(x - 1.5)}" y="${f1(y - 14)}" width="3" height="14" fill="#3d7a22"/><rect x="${f1(x - 4)}" y="${f1(y - 20)}" width="8" height="7" fill="${c}"/>`;
    }
    const [lx, ly] = P(4.5, 1.5, 2); island += `<circle cx="${f1(lx)}" cy="${f1(ly - 10)}" r="46" fill="url(#mcLamp)"/>`;
    // a few small blocks floating near it
    const floaters = '';
    const bands = ['#2b2a5e', '#3d3270', '#5a3a7a', '#83457e', '#b2557a', '#d9706e', '#ee9466', '#f6b56a', '#f9cf7c'];
    return `<defs>${rg('mcLamp', [[0, '#ffe28a', 0.45], [1, '#ffe28a', 0]])}</defs>
      ${bands.map((c, n) => `<rect x="0" y="${n * 100 - 10}" width="1600" height="110" fill="${c}"/>`).join('')}
      ${Array.from({ length: 30 }, () => `<rect x="${f1(R(0, 1600))}" y="${f1(R(0, 260))}" width="4" height="4" fill="#fff" opacity="${f1(R(0.3, 0.8))}"/>`).join('')}
      <rect x="1400" y="470" width="110" height="110" fill="#ffe08a"/><rect x="1384" y="454" width="142" height="142" fill="#ffd27a" opacity=".25"/>
      <rect x="0" y="780" width="1600" height="120" fill="#3a5a8a"/><rect x="0" y="780" width="1600" height="6" fill="#f9cf7c" opacity=".6"/>
      ${Array.from({ length: 14 }, () => `<rect x="${f1(R(600, 1600))}" y="${f1(R(800, 880))}" width="${f1(R(30, 90))}" height="4" fill="#f6b56a" opacity=".35"/>`).join('')}
      <g>${island}</g>
      <path d="${(() => { const pts = [P(-0.6, -0.6, -0.5), P(6.6, -0.6, -0.5), P(6.6, 6.6, -0.5), P(-0.6, 6.6, -0.5)]; return 'M' + pts.map((p) => p.map(f1).join(' ')).join(' L') + ' Z'; })()}" fill="#3a5a8a" opacity=".0"/>
      <rect x="0" y="${f1(P(6, 6, -1)[1] - 18)}" width="1600" height="400" fill="#3a5a8a" opacity=".92"/>
      <rect x="0" y="${f1(P(6, 6, -1)[1] - 18)}" width="1600" height="4" fill="#f9cf7c" opacity=".5"/>
      ${Array.from({ length: 8 }, (_, n) => `<rect x="${f1(ox - 260 + n * 70)}" y="${f1(P(6, 6, -1)[1] - 10 + (n % 3) * 8)}" width="${36 + (n % 2) * 20}" height="4" fill="#cfe3ff" opacity=".45"/>`).join('')}`;
  })(), 'shape-rendering="crispEdges"');

  // ---------------------------------------------------------------- jazz: real-looking instruments on the club stage
  function grandPiano(x, y) { // side view, keyboard on the left, lid up on its prop; y = floor
    return `<g transform="translate(${x} ${y})">
      <path d="M0 -120 H300 Q350 -120 360 -100 L360 -76 H0 Z" fill="url(#jzLac)"/>
      <path d="M0 -120 H300 Q350 -120 360 -100" stroke="#5a2a2e" stroke-width="2" fill="none"/>
      <path d="M8 -122 L300 -122 L250 -250 L40 -150 Z" fill="#120609"/><path d="M40 -150 L250 -250" stroke="#5a2a2e" stroke-width="2"/>
      <path d="M210 -122 L228 -214" stroke="#2a1214" stroke-width="4"/>
      <rect x="-30" y="-110" width="34" height="22" fill="#120609"/><rect x="-30" y="-110" width="34" height="5" fill="#f1ead8"/><rect x="-30" y="-105" width="34" height="3" fill="#120609"/>
      <path d="M-8 -122 L4 -150 L14 -150 L4 -122 Z" fill="#1f0d10"/>
      ${[[6, 0], [326, 0]].map(([lx]) => `<path d="M${lx} -76 h22 l-4 66 h-14 Z" fill="#120609"/><rect x="${lx + 2}" y="-12" width="18" height="6" rx="3" fill="#d4a640"/>`).join('')}
      <path d="M150 -76 v58 M160 -76 v58" stroke="#1f0d10" stroke-width="4"/><path d="M140 -18 h32" stroke="#d4a640" stroke-width="4" stroke-linecap="round"/>
      <g transform="translate(-110 0)"><rect x="0" y="-52" width="70" height="12" rx="2" fill="#120609"/><rect x="6" y="-40" width="6" height="40" fill="#120609"/><rect x="58" y="-40" width="6" height="40" fill="#120609"/></g>
    </g>`;
  }
  function uprightBass(x, y) { // standing on its end pin; y = floor
    const half = [[0, -340], [6, -300], [10, -250], [30, -232], [44, -196], [42, -164], [30, -148], [34, -124], [56, -96], [62, -60], [52, -26], [20, -12], [0, -10]];
    const pts = (s) => half.map(([dx, dy]) => `${f1(x + s * dx)},${f1(y + dy)}`);
    const body = `M${pts(1).slice(3).join(' L')} L${pts(-1).slice(3).reverse().join(' L')} Z`;
    return `<g><path d="${body}" fill="url(#jzWood)"/><path d="${body}" fill="none" stroke="#2a1006" stroke-width="3"/>
      <path d="M${x - 16} ${y - 118} q-8 22 0 46 M${x + 16} ${y - 118} q8 22 0 46" stroke="#1a0805" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <rect x="${x - 6}" y="${y - 372}" width="12" height="140" rx="4" fill="#1d0e08"/>
      <path d="M${x - 6} ${y - 372} q-2 -22 10 -26 q14 2 8 16 q-6 8 -12 2" stroke="#3a1c0c" stroke-width="7" fill="none"/>
      <path d="M${x - 14} ${y - 84} h28" stroke="#c8a878" stroke-width="4"/>
      ${[-4.5, -1.5, 1.5, 4.5].map((d) => `<path d="M${f1(x + d)} ${y - 366} L${f1(x + d * 2.2)} ${y - 40}" stroke="#d9cfb8" stroke-width=".9" opacity=".8"/>`).join('')}
      <path d="M${x - 9} ${y - 44} h18 l-4 -30 h-10 Z" fill="#1a0805"/><path d="M${x} ${y - 10} V${y}" stroke="#8a8a8a" stroke-width="3"/></g>`;
  }
  function saxophone(x, y) { // an alto sax on a low stand; y = floor
    const seg = [[x, y - 250, x, y - 180, 9], [x, y - 180, x, y - 110, 12], [x, y - 110, x + 4, y - 70, 15]];
    return `<g><path d="M${x - 24} ${y} L${x} ${y - 46} L${x + 24} ${y} M${x} ${y - 46} V${y - 64}" stroke="#1a0b0e" stroke-width="4" fill="none"/>
      ${seg.map(([x1, y1, x2, y2, w]) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#cf9f3a" stroke-width="${w}" stroke-linecap="round"/>`).join('')}
      <path d="M${x + 4} ${y - 70} Q${x + 8} ${y - 40} ${x + 28} ${y - 42} Q${x + 46} ${y - 46} ${x + 46} ${y - 80}" stroke="#cf9f3a" stroke-width="19" fill="none" stroke-linecap="round"/>
      <path d="M${x + 46} ${y - 80} L${x + 52} ${y - 132}" stroke="#cf9f3a" stroke-width="22" stroke-linecap="round"/>
      <ellipse cx="${x + 53}" cy="${y - 138}" rx="22" ry="7" fill="#7a5518" transform="rotate(-6 ${x + 53} ${y - 138})"/><ellipse cx="${x + 53}" cy="${y - 139}" rx="15" ry="4" fill="#3a2808" transform="rotate(-6 ${x + 53} ${y - 139})"/>
      <path d="M${x} ${y - 250} Q${x - 4} ${y - 270} ${x - 22} ${y - 268}" stroke="#cf9f3a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${x - 22} ${y - 268} l-12 2" stroke="#1a0b0e" stroke-width="5" stroke-linecap="round"/>
      ${[-226, -204, -182, -160, -138, -116].map((dy) => `<circle cx="${x + 3}" cy="${y + dy}" r="3.2" fill="#ffe7a8" stroke="#7a5518" stroke-width="1"/>`).join('')}
      <path d="M${x - 3} ${y - 246} V${y - 90}" stroke="#ffe7a8" stroke-width="2" opacity=".55"/><path d="M${x + 40} ${y - 88} L${x + 45} ${y - 128}" stroke="#ffe7a8" stroke-width="2.5" opacity=".5"/></g>`;
  }
  function drumKit(x, y) { // bass drum facing us, toms, snare, hi-hat, crash, floor tom; y = floor
    const leg = (x1, y1, x2) => `<path d="M${x1} ${y1} L${x2} ${y}" stroke="#2a2a2e" stroke-width="3"/>`;
    return `<g>
      <path d="M${x - 120} ${y - 132} V${y} M${x - 150} ${y} L${x - 120} ${y - 30} L${x - 90} ${y}" stroke="#2a2a2e" stroke-width="3" fill="none"/>
      <ellipse cx="${x - 120}" cy="${y - 134}" rx="30" ry="5" fill="url(#jzGold)"/><ellipse cx="${x - 120}" cy="${y - 128}" rx="30" ry="5" fill="url(#jzGold)" opacity=".85"/>
      <path d="M${x + 120} ${y - 190} V${y} M${x + 92} ${y} L${x + 120} ${y - 30} L${x + 148} ${y}" stroke="#2a2a2e" stroke-width="3" fill="none"/>
      <ellipse cx="${x + 112}" cy="${y - 196}" rx="44" ry="7" fill="url(#jzGold)" transform="rotate(-10 ${x + 112} ${y - 196})"/>
      <rect x="${x - 96}" y="${y - 96}" width="56" height="26" rx="4" fill="#7a1422"/><ellipse cx="${x - 68}" cy="${y - 96}" rx="28" ry="5" fill="#e9e2d0"/>${leg(x - 80, y - 70, x - 92)}${leg(x - 56, y - 70, x - 46)}
      <rect x="${x + 60}" y="${y - 92}" width="62" height="70" rx="4" fill="#7a1422"/><ellipse cx="${x + 91}" cy="${y - 92}" rx="31" ry="6" fill="#e9e2d0"/>${leg(x + 66, y - 22, x + 64)}${leg(x + 116, y - 22, x + 118)}
      <circle cx="${x}" cy="${y - 58}" r="58" fill="#7a1422"/><circle cx="${x}" cy="${y - 58}" r="50" fill="#efe6d2"/><circle cx="${x}" cy="${y - 58}" r="58" fill="none" stroke="#c9c9c9" stroke-width="4"/>
      ${Array.from({ length: 10 }, (_, k) => { const t = k / 10 * Math.PI * 2; return `<rect x="${f1(x + Math.cos(t) * 56 - 2)}" y="${f1(y - 58 + Math.sin(t) * 56 - 2)}" width="4" height="4" fill="#c9c9c9"/>`; }).join('')}
      <text x="${x}" y="${y - 52}" text-anchor="middle" font-family="'Cinzel', Georgia, serif" font-size="18" font-style="italic" fill="#7a1422">Quartet</text>
      <rect x="${x - 58}" y="${y - 150}" width="48" height="34" rx="4" fill="#7a1422"/><ellipse cx="${x - 34}" cy="${y - 150}" rx="24" ry="5" fill="#e9e2d0"/>
      <rect x="${x + 10}" y="${y - 150}" width="48" height="34" rx="4" fill="#7a1422"/><ellipse cx="${x + 34}" cy="${y - 150}" rx="24" ry="5" fill="#e9e2d0"/>
      <path d="M${x - 34} ${y - 116} V${y - 104} M${x + 34} ${y - 116} V${y - 104}" stroke="#c9c9c9" stroke-width="3"/>
      <path d="M${x - 22} ${y} l-6 8 M${x + 22} ${y} l6 8" stroke="#c9c9c9" stroke-width="3"/>
    </g>`;
  }
  SCENES.jazz = () => `<div class="spot s1"></div><div class="spot s2"></div>` + svg(`
      <defs>${lg('jzCur', Array.from({ length: 9 }, (_, i) => [i / 8, i % 2 ? '#5a0c16' : '#8e1a28']), 1, 0)}
        ${lg('jzStage', [[0, '#5a3418'], [1, '#1e0f07']])}${lg('jzGold', [[0, '#ffe39a'], [0.5, '#d4a640'], [1, '#7a5518']], 1, 1)}${lg('jzLac', [[0, '#2a1014'], [1, '#0a0405']])}
        ${lg('jzWood', [[0, '#a8551e'], [0.5, '#7a3410'], [1, '#4a1e08']], 1, 0)}${rg('jzBok', [[0, '#ffcf6b', 0.45], [1, '#ffcf6b', 0]])}${rg('jzCandle', [[0, '#ffcf6b', 0.55], [1, '#ff8a2a', 0]])}
        <pattern id="jzBrick" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#2a0d10"/><rect x="2" y="2" width="76" height="16" fill="#3a1216"/><rect x="-38" y="22" width="76" height="16" fill="#35101a"/><rect x="42" y="22" width="76" height="16" fill="#3d1418"/></pattern></defs>
      <rect width="1600" height="720" fill="url(#jzBrick)"/><rect width="1600" height="720" fill="#000" opacity=".4"/>
      ${Array.from({ length: 10 }, () => `<circle cx="${f1(R(700, 1320))}" cy="${f1(R(140, 460))}" r="${f1(R(16, 40))}" fill="url(#jzBok)"/>`).join('')}
      <g class="jz-neon"><text x="1060" y="250" text-anchor="middle" font-family="'Cinzel', Georgia, serif" font-style="italic" font-weight="700" font-size="110" fill="none" stroke="#ff4fa3" stroke-width="4" style="filter:drop-shadow(0 0 14px #ff4fa3)">Jazz</text>
        <text x="1060" y="300" text-anchor="middle" font-family="'Cinzel', Georgia, serif" font-size="26" fill="#ffd27a" style="filter:drop-shadow(0 0 8px #ffb347)" letter-spacing="10">LIVE TONIGHT</text></g>
      <rect x="0" y="720" width="1600" height="180" fill="url(#jzStage)"/>
      ${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 100} 720 L${i * 100 - 60} 900" stroke="#2a160a" stroke-width="2"/>`).join('')}
      <rect x="0" y="714" width="1600" height="8" fill="#d4af37" opacity=".6"/>
      ${grandPiano(560, 720)}
      <g transform="translate(980 720)"><path d="M-16 0 H16 M0 0 V-178" stroke="#1a0b0e" stroke-width="5"/><path d="M0 -178 q0 -14 -12 -20" stroke="#1a0b0e" stroke-width="4" fill="none"/>
        <rect x="-24" y="-232" width="22" height="36" rx="10" fill="url(#jzGold)"/>${[0, 1, 2, 3].map((i) => `<rect x="-23" y="${-226 + i * 7}" width="20" height="2" fill="#5a4318"/>`).join('')}</g>
      ${uprightBass(1100, 720)}${saxophone(1210, 720)}${drumKit(1400, 720)}
      <path d="M0 0 H270 Q230 300 260 600 Q200 640 0 660 Z" fill="url(#jzCur)"/><path d="M1600 0 H1500 Q1530 300 1510 600 Q1550 640 1600 660 Z" fill="url(#jzCur)"/>
      <path d="M0 0 H1600 V70 Q1200 110 800 80 Q400 110 0 70 Z" fill="#7a1422"/><path d="M0 70 Q400 110 800 80 Q1200 110 1600 70" fill="none" stroke="#d4af37" stroke-width="5"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${40 + i * 80}" cy="${86 + (i % 2) * 8}" r="6" fill="#ffd27a" class="jz-bulb"/>`).join('')}
      ${[820, 1180, 1480].map((x) => `<g transform="translate(${x} 900)"><ellipse cx="0" cy="-60" rx="80" ry="14" fill="#0a0405"/><rect x="-6" y="-60" width="12" height="60" fill="#0a0405"/><circle cx="0" cy="-80" r="56" fill="url(#jzCandle)"/><rect x="-6" y="-86" width="12" height="20" rx="3" fill="#b2301a" opacity=".9"/><circle cx="0" cy="-90" r="4" fill="#ffe7a0" class="jz-flame"/></g>`).join('')}`) +
    parts('note', 10, () => `left:${R(45, 85)}%;animation-duration:${R(14, 24)}s;animation-delay:-${R(0, 24)}s;font-size:${R(18, 30)}px`).replace(/<\/i>/g, () => (rnd() < 0.5 ? '♪' : '♫') + '</i>');

  // ---------------------------------------------------------------- vintage: a warm 1920s parlour — panelled wall, window, armchair, gramophone
  function gramophone(x, y) { // y = table top: a wooden case, the record, the tone arm, and a brass horn on its bracket
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="0" cy="2" rx="96" ry="6" fill="#000" opacity=".35"/>
      <path d="M-84 0 H84 V-60 H-84 Z" fill="url(#vtBox)"/><path d="M-88 -60 H88 V-68 H-88 Z" fill="#7a4a24"/><path d="M-84 -8 H84" stroke="#2a160a" stroke-width="2" opacity=".6"/>
      <rect x="-70" y="-50" width="140" height="34" rx="3" fill="none" stroke="#b8862f" stroke-width="2" opacity=".7"/>
      ${[-70, 70].map((fx) => `<rect x="${fx - 6}" y="0" width="12" height="6" fill="#2a160a"/>`).join('')}
      <path d="M84 -34 h12 v10 h8" stroke="#b8862f" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="-10" cy="-72" rx="62" ry="9" fill="#111"/>${[52, 42, 32].map((r) => `<ellipse cx="-10" cy="-72" rx="${r}" ry="${(r * 0.145).toFixed(1)}" fill="none" stroke="#2c2c2c" stroke-width="1"/>`).join('')}<ellipse cx="-10" cy="-72" rx="14" ry="2.4" fill="#8b1e1e"/><circle cx="-10" cy="-72" r="1.6" fill="#d4a640"/>
      <rect x="58" y="-120" width="12" height="52" rx="3" fill="url(#vtBrass)"/><ellipse cx="64" cy="-68" rx="12" ry="4" fill="#8a6528"/>
      <path d="M64 -84 Q40 -84 18 -78" stroke="url(#vtBrass)" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="16" cy="-78" r="6" fill="#c9a24a"/><path d="M16 -74 v4" stroke="#333" stroke-width="2"/>
      <path d="M64 -120 Q64 -140 58 -150" stroke="url(#vtBrass)" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M63.0 -154.9 L-27.3 -341.9 L-132.7 -238.1 L53.0 -145.1 Z" fill="url(#vtBrass)"/><path d="M55.0 -147.1 L-111.6 -258.8" stroke="#7a5418" stroke-width="1.6" opacity=".55"/><path d="M57.0 -149.0 L-90.5 -279.6" stroke="#7a5418" stroke-width="1.6" opacity=".55"/><path d="M59.0 -151.0 L-69.5 -300.4" stroke="#7a5418" stroke-width="1.6" opacity=".55"/><path d="M61.0 -152.9 L-48.4 -321.2" stroke="#7a5418" stroke-width="1.6" opacity=".55"/><path d="M60.5 -152.5 L-51.0 -318.6" stroke="#fff6d8" stroke-width="4" opacity=".4"/>
      <ellipse cx="-80" cy="-290" rx="74" ry="24" transform="rotate(-44.6 -80 -290)" fill="#c99a3c"/>
      <ellipse cx="-80" cy="-290" rx="66" ry="18" transform="rotate(-44.6 -80 -290)" fill="#4a300c"/>
      <ellipse cx="-77.2" cy="-287.2" rx="44" ry="9" transform="rotate(-44.6 -80 -290)" fill="#24160a"/>
    </g>`;
  }
  SCENES.vintage = () => svg(`
      <defs><pattern id="vtPaper" width="90" height="120" patternUnits="userSpaceOnUse"><rect width="90" height="120" fill="#6b4a2c"/>
          <g fill="#7a5735" opacity=".9"><path d="M45 14 q14 16 0 38 q-14 -22 0 -38z"/><path d="M45 52 q20 6 24 22 q-22 0 -24 -22z M45 52 q-20 6 -24 22 q22 0 24 -22z"/><circle cx="45" cy="84" r="4"/></g>
          <g fill="#5e4026" opacity=".6"><circle cx="0" cy="100" r="3"/><circle cx="90" cy="100" r="3"/></g></pattern>
        ${lg('vtBrass', [[0, '#f4d58a'], [0.5, '#b8862f'], [1, '#6b4a16']], 1, 1)}${lg('vtBox', [[0, '#7a4a24'], [1, '#3e2210']])}${lg('vtWain', [[0, '#5a3418'], [1, '#2e1a0a']])}
        ${lg('vtWin', [[0, '#f6e2b0'], [1, '#e0b878']])}${lg('vtLight', [[0, '#ffe2a6', 0.32], [1, '#ffe2a6', 0]], 1, 1)}${rg('vtShade', [[0, '#ffe9b8'], [1, '#d99a48']])}${rg('vtPool', [[0, '#ffd89a', 0.35], [1, '#ffd89a', 0]])}
        ${lg('vtChair', [[0, '#6b2a22'], [1, '#3a120e']])}</defs>
      <rect width="1600" height="900" fill="url(#vtPaper)"/>
      <rect x="0" y="0" width="1600" height="40" fill="#4a2c16"/><rect x="0" y="40" width="1600" height="8" fill="#8a6530"/>
      <g transform="translate(700 130)"><rect x="-14" y="-14" width="268" height="368" fill="#3e2410"/><rect width="240" height="340" fill="url(#vtWin)"/>
        <path d="M0 0 H240 V340 H0 Z M120 0 V340 M0 170 H240" stroke="#3e2410" stroke-width="10" fill="none"/>
        <path d="M-40 -20 Q-10 160 -30 380 H40 Q20 180 50 -20 Z" fill="#c9b38a" opacity=".85"/><path d="M280 -20 Q250 160 270 380 H200 Q220 180 190 -20 Z" fill="#c9b38a" opacity=".85"/>
        <rect x="-60" y="-30" width="360" height="12" rx="6" fill="#6b4a1e"/><rect x="-24" y="340" width="288" height="16" fill="#5a3418"/></g>
      <path d="M700 470 L380 900 H1240 L940 470 Z" fill="url(#vtLight)"/>
      <rect x="0" y="560" width="1600" height="230" fill="url(#vtWain)"/><rect x="0" y="552" width="1600" height="12" fill="#8a6530"/>
      ${Array.from({ length: 8 }, (_, k) => `<rect x="${20 + k * 200}" y="592" width="160" height="160" rx="3" fill="#4a2a14" stroke="#2a160a" stroke-width="3"/><rect x="${26 + k * 200}" y="598" width="148" height="148" rx="2" fill="none" stroke="#7a5228" stroke-width="2" opacity=".6"/>`).join('')}
      <rect x="0" y="780" width="1600" height="120" fill="#24130a"/>
      <ellipse cx="1040" cy="850" rx="360" ry="34" fill="#6a2a1e"/><ellipse cx="1040" cy="850" rx="330" ry="26" fill="none" stroke="#c8963a" stroke-width="3" opacity=".7"/>
      <g transform="translate(1460 190)"><defs><clipPath id="vtOval"><ellipse cx="0" cy="0" rx="50" ry="68"/></clipPath></defs>
        <ellipse cx="0" cy="4" rx="64" ry="82" fill="#000" opacity=".3"/><ellipse cx="0" cy="0" rx="62" ry="80" fill="#8a6528"/><ellipse cx="0" cy="0" rx="56" ry="74" fill="#5e4218"/><ellipse cx="0" cy="0" rx="50" ry="68" fill="#d8c29a"/>
        <g clip-path="url(#vtOval)" fill="#5a4028" opacity=".8"><circle cx="2" cy="-14" r="20"/><path d="M-6 4 Q2 12 10 4 L12 14 Q40 22 46 70 H-42 Q-36 22 -8 14 Z"/></g>
        <path d="M0 -82 V-110" stroke="#2a170a" stroke-width="2"/><circle cx="0" cy="-112" r="3" fill="#8a6528"/></g>
      <g transform="translate(1190 560)"><rect x="-130" y="0" width="260" height="16" rx="3" fill="#3e2210"/><path d="M-110 16 l-10 204 M110 16 l10 204 M-96 16 l-4 200 M96 16 l4 200" stroke="#2a160a" stroke-width="9"/></g>
      ${gramophone(1190, 560)}
      <g transform="translate(1440 780)"><path d="M0 0 V-370" stroke="#2a170a" stroke-width="7"/><ellipse cx="0" cy="0" rx="38" ry="7" fill="#2a170a"/>
        <path d="M-74 -360 H74 L54 -440 H-54 Z" fill="url(#vtShade)" class="vt-shade"/>${Array.from({ length: 15 }, (_, i) => `<path d="M${f1(-74 + i * 10.5)} -360 v12" stroke="#b8862f" stroke-width="2"/>`).join('')}
        <ellipse cx="0" cy="-300" rx="160" ry="120" fill="url(#vtPool)"/></g>
      <g transform="translate(860 780)">
        <path d="M-20 0 V-20 M150 0 V-20" stroke="#24130a" stroke-width="10"/>
        <path d="M-30 -20 H160 V-90 H-30 Z" fill="url(#vtChair)"/><path d="M-10 -90 Q-14 -250 66 -256 Q146 -250 140 -90 Z" fill="url(#vtChair)"/>
        <path d="M-46 -20 Q-56 -140 -20 -150 Q0 -150 -2 -90 V-20 Z" fill="#5a2018"/><path d="M176 -20 Q186 -140 150 -150 Q130 -150 132 -90 V-20 Z" fill="#5a2018"/>
        <path d="M0 -100 Q66 -110 130 -100" stroke="#2a0a06" stroke-width="3" fill="none" opacity=".6"/>${[10, 40, 70, 100, 125].map((x) => `<circle cx="${x}" cy="-200" r="3" fill="#2a0a06" opacity=".6"/>`).join('')}</g>`) +
    `<div class="grain"></div><div class="vignette"></div>` +
    parts('mote', 26, () => `left:${R(40, 70)}%;top:${R(15, 80)}%;animation-duration:${R(12, 26)}s;animation-delay:-${R(0, 20)}s`);

  // ---------------------------------------------------------------- najdi: a minaret, carved doors, lanterns and a coffee fire in front
  add('najdi', () => svg(`
      <defs>${lg('njMin', [[0, '#b77a46'], [1, '#8a552c']], 1, 0)}${lg('njBrass', [[0, '#f4d58a'], [0.5, '#c9a24a'], [1, '#7a5418']], 1, 1)}${rg('njFire', [[0, '#ffcf6b', 0.65], [1, '#ff8a2a', 0]])}${rg('njLamp', [[0, '#ffd98a', 0.6], [1, '#ffb347', 0]])}</defs>
      <g transform="translate(1180 826)"><path d="M-34 0 L-22 -330 H22 L34 0 Z" fill="url(#njMin)"/>
        <path d="M-28 -330 H28 V-350 H-28 Z" fill="#9a6236"/>${Array.from({ length: 5 }, (_, i) => `<polygon points="${-28 + i * 12},-350 ${-22 + i * 12},-364 ${-16 + i * 12},-350" fill="#9a6236"/>`).join('')}
        ${[-280, -220, -160].map((y) => `<polygon points="-8,${y} 0,${y - 14} 8,${y}" fill="#ffcf7a" opacity=".9"/>`).join('')}
        <rect x="-2" y="-392" width="4" height="30" fill="#6b3e1c"/><circle cx="0" cy="-396" r="5" fill="#d4a640"/></g>
      ${[[860, 818], [1360, 808]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-26" y="-74" width="52" height="74" rx="3" fill="#5a2e12"/>
        <rect x="-22" y="-70" width="21" height="66" fill="#7a3e18"/><rect x="1" y="-70" width="21" height="66" fill="#7a3e18"/>
        ${[-60, -44, -28].map((yy) => `<polygon points="-18,${yy} -12,${yy - 8} -6,${yy}" fill="#e8c27a"/><polygon points="6,${yy} 12,${yy - 8} 18,${yy}" fill="#e8c27a"/>`).join('')}
        <path d="M-30 -74 H30" stroke="#e8d2a8" stroke-width="4"/><circle cx="-4" cy="-36" r="2" fill="#e8c27a"/><circle cx="4" cy="-36" r="2" fill="#e8c27a"/>
        <circle cx="40" cy="-80" r="30" fill="url(#njLamp)"/><rect x="34" y="-92" width="12" height="16" rx="3" fill="#ffd98a"/><path d="M40 -92 v-8" stroke="#3a1c0c" stroke-width="2"/></g>`).join('')}
      <g transform="translate(1000 850)"><ellipse cx="0" cy="0" rx="140" ry="40" fill="url(#njFire)"/>
        <path d="M-30 4 L30 -4 M-30 -4 L30 4" stroke="#3a1c0c" stroke-width="7" stroke-linecap="round"/>
        <path d="M0 -2 C-14 -20 -6 -40 2 -50 C6 -36 16 -30 12 -14 C10 -6 6 -2 0 -2Z" fill="#ffb347" class="nj-flame"/>
        <g transform="translate(60 -4) scale(1.3)"><path d="M-16 0 Q-22 -10 -14 -22 Q-8 -30 -8 -38 L-6 -46 L6 -46 L8 -38 Q8 -30 14 -22 Q22 -10 16 0 Z" fill="url(#njBrass)"/>
          <path d="M-6 -46 L0 -60 L6 -46 Z" fill="#c9a24a"/><circle cx="0" cy="-62" r="2.6" fill="#e8c86a"/><path d="M-8 -38 H8" stroke="#8a6a24" stroke-width="1.5"/>
          <path d="M12 -20 Q24 -28 28 -44 L37 -54 L31 -41 Q27 -22 15 -13 Z" fill="url(#njBrass)"/><path d="M-12 -38 Q-28 -28 -16 -8" stroke="#b58a32" stroke-width="3" fill="none"/>
          <path d="M-10 -18 Q-12 -10 -8 -4" stroke="#fff3c4" stroke-width="1.5" fill="none" opacity=".6"/></g>
        ${[-70, -54].map((x) => `<path d="M${x} 0 h12 l-2 -12 h-8 Z" fill="#f4ecd6"/>`).join('')}</g>`));

  // ---------------------------------------------------------------- pirate: the sea drawn behind and around the hull, the flag on top of the mainmast
  {
    const base = SCENES.pirate;
    SCENES.pirate = () => base().replace(/<div class="wave w1"><\/div><div class="wave w2"><\/div><div class="wave w3"><\/div>/, '') + svg(`
      <defs>${lg('prFront', [[0, '#1a8fb0'], [1, '#0b4a6a']])}</defs>
      <path d="M0 780 ${Array.from({ length: 33 }, (_, i) => `Q${i * 50 + 25} ${i % 2 ? 772 : 788} ${(i + 1) * 50} 780`).join(' ')} V900 H0 Z" fill="url(#prFront)" class="pr-front"/>
      <path d="M0 780 ${Array.from({ length: 33 }, (_, i) => `Q${i * 50 + 25} ${i % 2 ? 772 : 788} ${(i + 1) * 50} 780`).join(' ')}" stroke="#d8f4ff" stroke-width="2.5" fill="none" opacity=".55" class="pr-front"/>
      <path d="M640 778 Q700 770 760 780 Q860 772 960 780 Q1040 772 1110 778" stroke="#fff" stroke-width="4" fill="none" opacity=".6" class="pr-foam"/>
      ${Array.from({ length: 10 }, () => `<path d="M${f1(R(0, 1550))} ${f1(R(810, 890))} q16 -6 32 0" stroke="#fff" stroke-opacity="${f1(R(0.2, 0.45))}" stroke-width="2" fill="none"/>`).join('')}`);
  }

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
