// The painting behind each theme (assets/scene-<id>.svg) and the few things that move in it.
// The paintings are finished pictures, so they cost the graphics card nothing; only the small dots below are alive.
(() => {
  const PAINTED = ['glass', 'aero', 'wood', 'jazz', 'neon', 'calm', 'classic', 'cyber', 'miami', 'farm', 'blocks', 'arcade', 'souls', 'pirate', 'najdi', 'vintage', 'night', 'wizard'];
  const R = (a, b) => a + Math.random() * (b - a);
  const dots = (n, cls, f) => Array.from({ length: n }, () => { const d = f(); return `<div class="pt ${cls}" style="left:${d.x}%;top:${d.y}%;width:${d.s}px;height:${d.h || d.s}px;--dx:${R(-50, 50).toFixed(0)}px;animation-duration:${d.t.toFixed(1)}s;animation-delay:-${R(0, d.t).toFixed(1)}s"></div>`; }).join('');
  const LIVE = {
    aero: () => dots(7, 'bubble', () => ({ x: R(4, 96), y: R(70, 100), s: R(10, 30), t: R(16, 28) })),
    wood: () => dots(14, 'mote', () => ({ x: R(12, 66), y: R(15, 90), s: R(2, 4), t: R(7, 14) })),
    jazz: () => dots(8, 'lamp', () => ({ x: R(2, 96), y: R(80, 94), s: R(16, 40), t: R(4, 8) })),
    calm: () => dots(3, 'haze', () => ({ x: R(-10, 60), y: R(60, 74), s: 900, h: 90, t: R(26, 44) })),
    souls: () => dots(16, 'ember', () => ({ x: R(12, 40), y: R(70, 92), s: R(2, 4), t: R(7, 15) })),
    najdi: () => dots(14, 'star', () => ({ x: R(1, 99), y: R(1, 34), s: R(1.5, 3), t: R(3, 7) })) + dots(6, 'ember', () => ({ x: R(57, 63), y: R(86, 93), s: R(2, 3), t: R(8, 15) })),
    neon: () => dots(8, 'star', () => ({ x: R(2, 98), y: R(2, 30), s: R(1.5, 2.6), t: R(4, 9) })),
    wizard: () => dots(12, 'lamp', () => ({ x: R(3, 97), y: R(40, 72), s: R(16, 30), t: R(3, 7) })),
  };
  let current = '';
  window.applyScene = function applyScene(id) {
    if (id === current) return;
    current = id;
    document.body.classList.toggle('t2', PAINTED.includes(id) && id !== 'classic');
    const host = document.getElementById('scene');
    if (!host) return;
    host.className = `scene scene-${id}`;
    host.style.setProperty('--art', PAINTED.includes(id) ? `url("assets/scene-${id}.svg")` : 'none');
    host.style.setProperty('--soft', PAINTED.includes(id) ? `var(--th-${id})` : 'none');
    host.innerHTML = (LIVE[id] || (() => ''))();
  };
})();
