// The Watch page: what you're in the middle of on top, then your favourites, your shows and films, the sites, and the
// folders on this PC. (The player itself is openWeb in app.js, and the player for files on this PC is series.js.)
// Every card is still a .tile[data-item], so right-click, picking several, dragging, search and the controller work as on other pages.
(() => {
  const I = (d, fill) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' fill="currentColor" stroke="none"' : ''}>${d}</svg>`;
  const IC = {
    play: I('<path d="M8 5v14l11-7z"/>', 1), dots: I('<circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/>', 1),
    star: I('<path d="M12 4l2.500 5.100 5.600.800-4.050 3.950.950 5.550L12 16.750 7 19.400l.950-5.550L3.900 9.900l5.600-.800z"/>'), again: I('<path d="M5 12a7 7 0 1 0 2.300-5.200M5 4.500V8.500h4"/>'),
    out: I('<path d="M13 5h6v6M19 5l-8 8M11 6H6v12h12v-5"/>'), list: I('<path d="M9 7h11M9 12h11M9 17h11M4.500 7h.01M4.500 12h.01M4.500 17h.01"/>'), folder: I('<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
  };
  const W = (window.Watch = { IC });
  W.is = (p) => !!p && (p.id === 'watch' || p.type === 'watch');
  // a show or a film, or a whole site? A site's address is its front page and it only has its small logo. (Right-click moves it if this guessed wrong)
  W.isSite = (i) => {
    if (i.kind) return i.kind === 'site';
    if (!isWeb(i.target)) return false;
    if (i.image && !i.noArt) return false;
    let path = ''; try { path = new URL(i.target).pathname; } catch {}
    return !!i.icon || path.replace(/\/+/g, '').length < 3;
  };
  const epLine = (i) => (i.lastUrl && isWeb(i.lastUrl) ? epOf(i.lastNote, i.lastUrl) : '');
  const pctOf = (t, d) => (t && d ? Math.min(100, Math.round((t / d) * 100)) : 0);
  const leftOf = (t, d) => { const p = pctOf(t, d), m = d > t ? Math.round((d - t) / 60) : 0; return !p ? (t ? `<span>وقفت عند</span> <bdi>${fmtClock(t)}</bdi>` : '') : p >= 93 ? 'خلصت تقريبًا' : m >= 1 ? `باقي ${cnt(m, 'دقيقة')}` : 'باقي أقل من دقيقة'; };
  const bar = (p) => (p ? `<i class="w-bar" style="--p:${p}%"></i>` : '');
  const badges = (i) => { const gone = (data.missing || []).includes(i.id); return `${i.pinTop ? '<span class="pin-badge" title="مثبّتة أول القائمة">📍</span>' : ''}${isNewItem(i) ? '<span class="new-badge">جديد</span>' : ''}${gone ? '<span class="miss-badge" title="ملفه انحذف أو انتقل">⚠ مو موجود</span>' : ''}`; };
  const cls = (i) => `${selection.has(i.id) ? 'picked' : ''} ${isNewItem(i) ? 'is-new' : ''} ${(data.missing || []).includes(i.id) ? 'missing' : ''}`;
  const art = (i) => (i.noArt ? '' : itemPic(i) || '');

  // ---------- what you're in the middle of ----------
  // the same rule as the home row (what you took off it stays off), without sites you only looked around in
  function going(p) {
    const off = data.homeHide?.resume || {}, hid = (k, at) => off[k] && (at || 0) <= off[k];
    const web = p.items.filter((i) => isWeb(i.target) && i.lastUrl && (i.lastTime > 10 || epLine(i)) && !hid(i.id, i.lastOpened)).map((i) => ({ at: i.lastOpened || 0, i }));
    const mine = (p.id === 'watch' ? window.Series?.resumeList() || [] : []).filter((r) => !hid('s:' + r.dir, r.p?.at)).map((r) => ({ at: r.p.at || 0, r }));
    return [...web, ...mine].sort((a, b) => b.at - a.at).slice(0, 5);
  }
  const facts = ({ i, r }) => (i
    ? { attrs: `data-item="${i.id}"`, name: niceName(i.name), img: art(i), ep: epLine(i) || (NOT_TITLE.test(i.lastNote || '') ? '' : i.lastNote || ''), t: i.lastTime, d: i.lastDuration }
    : { attrs: `data-sres="${esc(r.dir)}"`, name: r.dir.split(/[\\/]/).pop(), img: window.Series?.posterOf?.(r.dir), ep: window.Series?.epName?.(r.file) || '', t: r.p.t, d: r.p.d });
  function nowHtml(p) {
    const list = going(p); if (!list.length) return '';
    const f = facts(list[0]), src = f.img ? esc(toImageUrl(f.img)) : '', pct = pctOf(f.t, f.d), done = pct >= 93;
    const rest = list.slice(1);
    return `<section class="w-now n${rest.length}">
      <div class="w-big" tabindex="0" ${f.attrs}>
        ${src ? `<div class="w-bg"><img src="${src}" alt="" decoding="async"></div>` : ''}
        <div class="cover w-post">${src ? `<img class="cov" src="${src}" alt="" decoding="async">` : ''}<span class="initial nm"><b dir="auto">${esc(f.name || '?')}</b></span></div>
        <div class="w-tx"><small class="w-kick">كمّل من وين وقفت</small><h2 dir="auto">${esc(f.name)}</h2>${f.ep ? `<p class="w-ep" dir="auto">${esc(f.ep)}</p>` : ''}
          ${bar(pct)}<small class="w-left">${leftOf(f.t, f.d)}</small>
          <div class="w-do"><button class="btn primary" data-w="go">${IC.play}<span>كمّل</span>${f.t > 10 && !done ? `<bdi>${fmtClock(f.t)}</bdi>` : ''}</button>
            ${list[0].i ? (f.t > 10 ? `<button class="btn ghost" data-w="again">${IC.again}<span>${epLine(list[0].i) ? 'الحلقة من أولها' : 'من البداية'}</span></button>` : '') + `<button class="btn ghost icon" data-w="menu" title="خيارات">${IC.dots}</button>` : `<button class="btn ghost" data-w="eps">${IC.list}<span>الحلقات</span></button>`}</div></div>
      </div>
      ${rest.length ? `<div class="w-more">${rest.map((x) => { const y = facts(x); return resumeCard({ attrs: y.attrs, name: y.name, img: y.img, ep: y.ep, t: y.t, d: y.d }); }).join('')}</div>` : ''}
    </section>`;
  }

  // ---------- the cards ----------
  const starBtn = (i) => `<button class="w-star ${i.fav ? 'on' : ''}" data-star="${i.id}" tabindex="-1" title="${i.fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}">${IC.star}</button>`;
  function card(i) {
    const ep = epLine(i), p = pctOf(i.lastTime, i.lastDuration), sub = i.desc || (i.categories || []).join(' • ');
    return `<div class="tile w-card ${cls(i)}" tabindex="0" data-item="${i.id}" draggable="true">
      ${coverHtml(i)}${badges(i)}
      <div class="w-tx"><div class="label" dir="auto">${esc(niceName(i.name))}</div>
        ${ep ? `<div class="w-ep" dir="auto">${esc(ep)}</div>` : ''}${sub ? `<div class="sub" dir="auto">${esc(sub)}</div>` : ''}
        ${p || i.lastTime > 10 ? `${bar(p)}<small class="w-left">${leftOf(i.lastTime, i.lastDuration)}</small>` : ''}</div>${starBtn(i)}</div>`;
  }
  const site = (i) => `<div class="tile w-site ${cls(i)}" tabindex="0" data-item="${i.id}" draggable="true" data-l="${esc([...String(niceName(i.name) || '?')][0])}" title="${i.external ? 'يفتح في متصفحك' : esc(i.name)}">
      ${coverHtml(i)}${badges(i)}<div class="label" dir="auto">${esc(niceName(i.name))}</div>${i.external ? `<span class="w-ext">${IC.out}</span>` : ''}${starBtn(i)}</div>`;
  const sec = (title, n, grid, inner, grow) => `<section class="w-sec"${grow ? ` style="--n:${grow}"` : ''}><div class="group-title">${title} <small>${n}</small></div><div class="${grid}">${inner}</div></section>`;

  // items: what the chosen category leaves. addTile: the "+" card
  W.html = (p, items, addTile, all) => {
    const favs = items.filter((i) => i.fav), rest = items.filter((i) => !i.fav), shows = rest.filter((i) => !W.isSite(i)), sites = rest.filter(W.isSite);
    const add = addTile.replace('tile add', 'tile w-site add');
    const cols = Math.max(1, Math.floor((view.clientWidth || 1400) / 340));
    // a few favourites and a few shows share one line, so no line is left half empty
    const share = favs.length && shows.length && favs.length < cols, a = share && sec(IC.star + 'المفضلة', favs.length, 'w-grid', favs.map(card).join(''), favs.length);
    const top = share ? `<div class="w-pair">${a}${sec('مسلسلات وأفلام', shows.length, 'w-grid', shows.map(card).join(''), Math.min(shows.length, cols - favs.length))}</div>`
      : (favs.length ? sec(IC.star + 'المفضلة', favs.length, 'w-grid', favs.map(card).join('')) : '') + (shows.length ? sec('مسلسلات وأفلام', shows.length, 'w-grid', shows.map(card).join('')) : '');
    return `<div class="w-page">${all ? nowHtml(p) : ''}${top}
      ${sec('المواقع', sites.length, 'w-sites', sites.map(site).join('') + add)}
      <section class="w-sec w-mine"><div class="group-title">من جهازك <small>مسلسلاتك وأفلامك في مجلداتك</small><span class="spacer"></span><button class="btn ghost sm" id="addSeriesDir">${IC.folder}<span>أضف مجلد</span></button></div>
      <div id="seriesBox"><p class="hint">أدوّر في مجلداتك…</p></div></section></div>`;
  };

  W.wire = (p) => {
    view.querySelectorAll('[data-star]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); const i = p.items.find((x) => x.id === b.dataset.star); if (!i) return; i.fav = !i.fav; save(); renderPage(); pushRemote(); }; b.ondblclick = (e) => e.stopPropagation(); });
    view.querySelectorAll('.w-more [data-sres], .w-big[data-sres]').forEach((el) => { el.onclick = () => window.Series?.resume(el.dataset.sres); });
    const big = view.querySelector('.w-big'); if (!big) return;
    const item = p.items.find((i) => i.id === big.dataset.item);
    big.querySelectorAll('[data-w]').forEach((b) => { b.ondblclick = (e) => e.stopPropagation(); b.onclick = (e) => {
      e.stopPropagation(); const k = b.dataset.w;
      if (k === 'go') return big.click();
      if (k === 'eps') return window.Series?.openDir?.(big.dataset.sres);
      if (k === 'menu') { const r = b.getBoundingClientRect(); return big.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left, clientY: r.bottom + 6 })); }
      if (k === 'again' && item) { if (item.spots) delete item.spots[pageKey(item.lastUrl)]; item.lastTime = 0; save(); launchItem(item); } // the same episode, from its first minute
    }; });
  };
  // search: the section whose cards are all hidden goes too. Shows on this PC are searched as well
  W.search = (q) => {
    const box = view.querySelector('.w-page'); if (!box) return 0; let n = 0;
    const now = box.querySelector('.w-now'); if (now) now.hidden = !!q;
    box.querySelectorAll('.show').forEach((s) => { const ok = !q || searchKey(s.title).includes(q); s.hidden = !ok; if (ok && q) n++; });
    box.querySelectorAll('.w-sec').forEach((s) => { s.hidden = !!q && !s.querySelector('.tile[data-item]:not([hidden]), .show:not([hidden])'); });
    return n;
  };

  // ---------- the player's bar: what isn't used every minute sits behind ⋯ ----------
  window.addEventListener('DOMContentLoaded', () => {
    const ww = document.getElementById('webWrap'), top = ww?.querySelector('.webbar'), more = ww?.querySelector('#wvMore'), menu = ww?.querySelector('#wvMenu'); if (!menu) return;
    let t = 0; const show = (on) => { clearTimeout(t); menu.hidden = !on; more.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    more.onclick = () => show(menu.hidden); W.closeMenu = () => show(false);
    // (the page under it is another process: a press there never reaches us, so leaving the bar closes the menu)
    top.addEventListener('pointerleave', () => { clearTimeout(t); if (!menu.hidden) t = setTimeout(() => { if (!top.matches(':hover')) show(false); }, 900); });
    top.addEventListener('pointerenter', () => clearTimeout(t));
    menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !['wvSleep', 'wvCopy'].includes(b.id)) show(false); });
    top.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && !more.contains(e.target)) show(false); });
    top.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); e.stopPropagation(); show(false); more.focus(); } });
    new MutationObserver(() => { if (ww.hidden && !menu.hidden) show(false); }).observe(ww, { attributes: true, attributeFilter: ['hidden'] });
  });
  // the show's name, and under it the episode (or the page's own title)
  W.title = (item, title, url) => {
    const n = $('#wvName'), s = $('#wvSub'); if (!n) return;
    const ep = epOf(title, url), t = NOT_TITLE.test(title || '') ? '' : String(title || '').trim();
    n.textContent = item.name; s.textContent = ep || (t === item.name ? '' : t); s.title = t;
  };
})();
