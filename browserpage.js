// The browser page: the real browser you pick sits inside it (browse.js). It steps aside whenever something of the app's has to be on top, and when you leave
(() => {
  if (typeof pv === 'undefined' || !pv.bwList) return;
  const o = document.createElement('div'); o.id = 'bwPage'; o.hidden = true; document.body.append(o);
  let L = [], id = '', key = '', on = false, busy = false, t = 0;
  const blocked = () => !!(window.SB_PAUSED?.() === 'game' || document.querySelector('dialog[open]') || document.body.classList.contains('drawer-open') || !$('#ctx')?.hidden || ($('#detail') && !$('#detail').hidden) || document.hidden);
  const box = () => { const r = o.querySelector('.bw-area').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; };
  const say = (b, s, again) => { const m = o.querySelector('.bw-msg'); if (m) m.innerHTML = `<b>${b}</b><small>${s || ''}</small>${again ? '<button class="btn primary" data-again>افتحه من جديد</button>' : ''}`; };
  function draw() {
    o.innerHTML = `<header><button class="btn ghost" data-back>→ رجوع</button><div class="bw-pick" role="radiogroup" aria-label="المتصفح">${L.map((b) => `<button role="radio" aria-checked="${b.id === id}" data-b="${esc(b.id)}">${b.icon ? `<img src="${b.icon}" alt="">` : ICO('globe')}<bdi>${esc(b.name)}</bdi></button>`).join('')}</div><button class="btn ghost" data-out title="يطلع من البرنامج ويصير نافذة عادية">افتحه في نافذة لحاله</button><button class="btn ghost" data-close>أغلق المتصفح</button></header><div class="bw-area"><div class="bw-msg"></div></div>`;
  }
  async function start(url) {
    if (busy) return; const b = L.find((x) => x.id === id); if (!b) return; busy = true; say(`أفتح ${esc(b.name)}…`, 'المتصفح الأصلي نفسه، بحساباتك وإضافاتك'); const r = await pv.bwOpen(id, box(), url || '').catch(() => null); busy = false;
    if (o.hidden) { pv.bwHide(); return; } on = !!r?.ok; key = ''; if (!on) say(`ما قدرت أفتح ${esc(b.name)}`, 'جرّب مرة ثانية أو اختر متصفح ثاني', true); else { say('', ''); sync(); }
  }
  async function sync() {
    if (o.hidden || busy) return; if (!on) return; if (blocked()) { if (key) { key = ''; pv.bwHide(); } return; }
    const r = box(), k = [r.x, r.y, r.width, r.height].map(Math.round).join(); if (k !== key) { key = k; await pv.bwMove(r); return; }
    const s = await pv.bwState().catch(() => null); if (s && !s.ok && !s.timeout && !o.hidden && on && !busy) { on = false; key = ''; say('قفلت المتصفح', '', true); }
  }
  function leave() { o.hidden = true; document.body.classList.remove('bw-on'); clearInterval(t); key = ''; if (on) pv.bwHide(); }
  async function open(url, want) { // want: this one, whichever you picked last
    if (want && !o.hidden && id !== want && L.some((b) => b.id === want)) { if (on) { on = false; key = ''; pv.bwHide(); } id = want; draw(); }
    if (!o.hidden) return url ? start(url) : undefined; o.hidden = false; document.body.classList.add('bw-on'); if (!L.length) { draw(); say('أشوف المتصفحات اللي عندك…'); L = await pv.bwList().catch(() => []); if (o.hidden) return; }
    if (!L.length) { draw(); return say('ما لقيت متصفح على الجهاز', 'ركّب Brave أو أي متصفح وارجع هنا'); }
    if (want && L.some((b) => b.id === want)) id = want; else if (!L.some((b) => b.id === id)) id = (L.find((b) => b.id === data.settings.browser) || L[0]).id; draw(); clearInterval(t); t = setInterval(window.keepAwake(sync), 700); start(url);
  }
  o.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; if ('back' in b.dataset) return leave(); if ('again' in b.dataset) return start();
    if ('out' in b.dataset || 'close' in b.dataset) { if (busy) return; on = false; leave(); await pv.bwOut('close' in b.dataset ? 'close' : 'free'); return; }
    if (b.dataset.b && b.dataset.b !== id && !busy) { if (on) { on = false; key = ''; pv.bwHide(); } id = b.dataset.b; data.settings.browser = id; save(); draw(); start(); }
  });
  const top = document.createElement('button'); top.id = 'bwBtn'; top.className = 'btn ghost icon round tb-big'; top.title = 'المتصفح'; top.setAttribute('aria-label', 'المتصفح'); top.innerHTML = ICO('globe'); top.onclick = () => open(); $('#searchBtn').before(top);
  window.Browser = { open, leave, has: async (x) => { if (!L.length) L = await pv.bwList().catch(() => []); return L.some((b) => b.id === x); }, get on() { return !o.hidden; } };
})();
