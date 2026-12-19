// Theme fonts: each theme has its own lettering, bundled in fonts/ (works offline). Only the fonts the current theme
// uses are loaded, the moment the theme changes (body[data-theme]).
(() => {
  const FONTS = {
    glass: ['tajawal'], aero: ['cairo'], wood: ['el-messiri', 'almarai'], jazz: ['cinzel', 'reem-kufi', 'almarai'],
    neon: ['orbitron', 'kufam'], calm: ['almarai'], classic: [], cyber: ['orbitron', 'changa'], miami: ['lalezar', 'cairo'],
    farm: ['baloo-bhaijaan-2'], blocks: ['press-start-2p', 'jomhuria', 'cairo'], arcade: ['press-start-2p', 'lemonada', 'cairo'],
    souls: ['cinzel', 'rakkas', 'amiri'], pirate: ['marhey', 'cairo'], najdi: ['amiri', 'reem-kufi'], vintage: ['cinzel', 'mirza', 'amiri'],
    night: ['vt323', 'changa'], wizard: ['cinzel', 'aref-ruqaa', 'amiri'], plain: [], plaindark: [],
  };
  const have = new Set();
  const load = (f) => {
    if (have.has(f)) return; have.add(f);
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `fonts/${f}.css`; document.head.appendChild(l);
  };
  load('tajawal'); // the everyday one, under every theme
  const apply = () => { for (const f of FONTS[document.body?.dataset.theme] || []) load(f); };
  const start = () => { apply(); new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.ThemeFonts = { load, FONTS };
})();
