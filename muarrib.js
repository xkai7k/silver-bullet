// ربط معرّب (Muarrib): علامة ✓ على الألعاب المعرّبة + زر "عرّب" يفتح اللعبة في معرّب
// إضافة مستقلة — لو معرّب مو شغال ما يصير شيء
(() => {
  const API = 'http://127.0.0.1:47800';
  let games = null, lastFetch = 0, busy = false;

  const css = document.createElement('style');
  css.textContent = `
    .mu-badge{position:absolute;top:8px;left:8px;z-index:3;background:#1fb37a;color:#fff;font:700 11px/1 system-ui,sans-serif;padding:4px 7px;border-radius:999px;box-shadow:0 2px 6px #0006;pointer-events:none}
    .mu-btn{position:absolute;bottom:44px;left:8px;z-index:4;border:0;border-radius:999px;padding:5px 10px;background:#0d0f14e6;color:#fff;font:700 12px system-ui,sans-serif;cursor:pointer;opacity:0;transition:opacity .15s}
    .tile:hover .mu-btn,.tile:focus-within .mu-btn{opacity:1}
    .mu-btn:hover{background:#1fb37a}`;
  document.head.appendChild(css);

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, '');
  async function load() {
    if (busy || Date.now() - lastFetch < 60000) return;
    busy = true;
    try {
      const r = await fetch(API + '/api/games');
      if (r.ok) {
        const list = await r.json();
        games = { bySb: new Map(), byApp: new Map(), byName: new Map() };
        for (const g of list) {
          if (g.sbId) games.bySb.set(String(g.sbId), g);
          if (g.appid) games.byApp.set(String(g.appid), g);
          if (!games.byName.has(norm(g.name))) games.byName.set(norm(g.name), g);
        }
      }
    } catch { games = null; }
    lastFetch = Date.now(); busy = false;
    paint();
  }

  function itemById(id) {
    try { for (const p of data.pages) { const it = (p.items || []).find((i) => i.id === id); if (it) return { p, it }; } } catch {}
    return null;
  }
  function match(it) {
    if (!games) return null;
    const m = String(it.target || '').match(/steam:\/\/(?:rungameid|install)\/(\d+)/);
    return games.bySb.get(String(it.id)) || (m && games.byApp.get(m[1])) || games.byName.get(norm(it.name)) || null;
  }

  function paint() {
    if (!games) return;
    for (const el of document.querySelectorAll('.tile[data-item]')) {
      if (el.dataset.mu) continue;
      const f = itemById(el.dataset.item);
      if (!f || (f.p.type || f.p.id) !== 'games') { el.dataset.mu = '0'; continue; }
      const g = match(f.it);
      el.dataset.mu = g ? '1' : '0';
      if (!g) continue;
      if (g.patched) el.insertAdjacentHTML('beforeend', '<span class="mu-badge" title="معرّبة بمعرّب">✓ معرّبة</span>');
      const b = document.createElement('button');
      b.className = 'mu-btn'; b.textContent = g.patched ? 'معرّب' : 'عرّب'; b.title = 'افتحها في معرّب';
      b.onclick = (e) => {
        e.stopPropagation(); e.preventDefault();
        fetch(API + '/api/show', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ view: 'game', gameId: g.id }) }).catch(() => {});
      };
      b.onmousedown = (e) => e.stopPropagation();
      el.appendChild(b);
    }
  }

  let t;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { paint(); load(); }, 250); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('focus', () => { lastFetch = 0; document.querySelectorAll('.tile[data-mu]').forEach((el) => { delete el.dataset.mu; el.querySelector('.mu-badge')?.remove(); el.querySelector('.mu-btn')?.remove(); }); load(); });
  setTimeout(load, 1500);
})();
