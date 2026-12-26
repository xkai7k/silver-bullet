// "تغيير الغلاف": one window for every picture in the app (pages, games, sites, song lists). Pick from the game's own pictures,
// any other game's cover, your Wallpaper Engine wallpapers, your captures, a file or a link.
(() => {
  const VID = /\.(mp4|webm|mov|mkv)$/i;
  const steamId = (i) => (/(?:rungameid\/|run\/)(\d{3,7})\b/.exec(i?.target || '') || /\/apps\/(\d{3,7})\//.exec(`${i?.image || ''} ${i?.hero || ''}`) || [])[1];
  // o: { title, now, item (a game or a site), pick(file, video, slot) , clear, clearLabel, slots, slot }
  function open(o) {
    const tabs = [...(o.item && !isWeb(o.item.target) ? [['own', 'صورها']] : []), ['games', 'من ألعابي'], ...(inElectron ? [['we', 'Wallpaper Engine']] : []), ['shots', 'لقطاتي']];
    let tab = tabs[0][0], slot = o.slot || o.slots?.[0]?.[0] || '', q = '', seq = 0;
    const d = document.createElement('dialog'); d.className = 'cv-dlg';
    d.innerHTML = `<div class="cv-top"><h2>تغيير الغلاف <small dir="auto">${esc(o.title || '')}</small></h2>${o.slots ? `<div class="seg">${o.slots.map(([k, n]) => `<button type="button" data-slot="${k}">${n}</button>`).join('')}</div>` : ''}</div>
      <div class="cv-bar"><div class="seg">${tabs.map(([k, n]) => `<button type="button" data-tab="${k}">${n}</button>`).join('')}</div><input type="search" dir="auto" autocomplete="off"></div>
      <div class="cv-grid"></div>
      <div class="actions"><button type="button" class="btn ghost" data-x>إغلاق</button>${o.clear ? `<button type="button" class="btn ghost" data-clear>${esc(o.clearLabel || 'رجّع الأصلي')}</button>` : ''}<button type="button" class="btn ghost" data-link>من رابط</button><button type="button" class="btn ghost" data-file>من جهازك</button></div>`;
    document.body.appendChild(d); d.addEventListener('close', () => { seq++; d.remove(); }); d.showModal();
    const grid = d.querySelector('.cv-grid'), inp = d.querySelector('input');
    const done = (file, video) => { d.close(); o.pick(file, video || '', slot); toast('تغيّر الغلاف'); };
    const note = (t) => { grid.innerHTML = `<p class="cv-note">${esc(t)}</p>`; };
    const show = (l, none) => {
      if (!l.length) return note(none);
      grid.innerHTML = l.map((x, i) => `<button type="button" class="cv-it" data-i="${i}" title="${esc(x.n || '')}"><span class="${x.wide ? 'wide' : ''}"><img src="${esc(toImageUrl(x.pv || x.f))}" alt="" loading="lazy" decoding="async">${x.tag ? `<em>${esc(x.tag)}</em>` : ''}</span>${x.n ? `<b dir="auto">${esc(x.n)}</b>` : ''}</button>`).join('');
      grid.querySelectorAll('.cv-it').forEach((b) => { const x = l[Number(b.dataset.i)]; b.querySelector('img').onerror = () => (x.keep ? b.classList.add('nopic') : b.remove()); b.onclick = () => (x.go ? x.go(b) : done(x.f)); });
    };
    const has = (n) => { const k = searchKey(q); return !k || searchKey(n).includes(k); };
    async function draw() {
      const me = ++seq; d.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab)); d.querySelectorAll('[data-slot]').forEach((b) => b.classList.toggle('on', b.dataset.slot === slot));
      inp.placeholder = tab === 'own' ? 'دوّر باسم ثاني…' : 'دوّر…';
      if (tab === 'own') {
        const i = o.item, l = [], add = (f, n, wide) => { if (f && !l.some((x) => x.f === f)) l.push({ f, n, wide }); };
        add(i.image, 'الحالي'); add(i.hero, 'الخلفية', true);
        const s = !q && steamId(i); if (s) for (const [f, n, w] of [['library_600x900_2x.jpg', 'طولي'], ['library_hero.jpg', 'عريض', 1], ['capsule_616x353.jpg', 'بطاقة', 1], ['header.jpg', 'صفحة المتجر', 1], ['page_bg_raw.jpg', 'خلفية المتجر', 1]]) add(`https://cdn.cloudflare.steamstatic.com/steam/apps/${s}/${f}`, n, w);
        for (const x of (window.Shots?.recent?.(4000) || []).filter((x) => !x.video && x.game === i.name).slice(0, 12)) add(x.file, 'لقطة', true);
        show(l, 'أدوّر…');
        const got = (await Promise.all([pv.findCover(q || i.name), pv.findCover(q || i.name, true)].map((p) => Promise.resolve(p).catch(() => null)))).filter(Boolean); if (me !== seq) return;
        for (const g of got) { add(g.image, g.matched || ''); add(g.hero, g.matched || '', true); } show(l, 'ما لقيت لها صور. جرّب تكتب اسمها بالإنجليزي');
      } else if (tab === 'games') {
        const seen = new Set(), l = [];
        for (const p of data.pages) for (const i of p.items || []) { const f = slot === 'hero' || o.wide ? i.hero || i.image : itemPic(i); if (!f || i.noArt || seen.has(f) || !has(i.name)) continue; seen.add(f); l.push({ f, pv: i.image || f, n: niceName(i.name) }); }
        show(l.slice(0, 400), 'ما لقيت شي بهالاسم');
      } else if (tab === 'we') {
        note('أدوّر على خلفياتك…'); const r = await pv.bgWallpaperEngine().catch(() => null); if (me !== seq) return;
        if (!r || r.error || !r.list?.length) return note(r?.error || 'ما لقيت خلفيات Wallpaper Engine على الجهاز');
        show(r.list.filter((w) => w.preview && has(w.title)).map((w) => ({ f: w.preview, n: w.title, wide: true, keep: true, tag: w.ok && VID.test(w.file) ? 'فيديو' : '', go: async (b) => {
          if (!VID.test(w.file) || !w.ok) return done(w.preview); // (a "scene" only runs inside Wallpaper Engine: its picture is used)
          b.classList.add('busy'); const f = await pv.coverFrame(w.file).catch(() => ''); if (d.open) done(f || w.preview, w.file); } })), 'ما لقيت خلفية بهالاسم');
      } else {
        const l = (window.Shots?.recent?.(400) || []).filter((x) => !x.video && has(x.game)).slice(0, 200).map((x) => ({ f: x.file, n: x.game, wide: true })); show(l, 'ما فيه لقطات');
      }
    }
    d.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; q = inp.value = ''; draw(); });
    d.querySelectorAll('[data-slot]').forEach((b) => b.onclick = () => { slot = b.dataset.slot; draw(); });
    let t = 0; inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { q = inp.value.trim(); draw(); }, tab === 'own' ? 600 : 120); };
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('[data-clear]')?.addEventListener('click', () => { d.close(); o.clear(slot); toast('رجع الأصلي'); });
    d.querySelector('[data-file]').onclick = async () => { const f = await pv.pickFile('image'); if (f) done(f); };
    d.querySelector('[data-link]').onclick = () => { const r = d.querySelector('.cv-link'); if (r) return r.remove(); const b = document.createElement('div'); b.className = 'cv-link'; b.innerHTML = '<input dir="ltr" placeholder="https://…"><button type="button" class="btn primary">تم</button>'; grid.before(b); const i = b.querySelector('input'); i.focus();
      const ok = () => { const u = i.value.trim(); if (!/^https?:\/\/\S+$/i.test(u)) return toast('الرابط مو صحيح'); const im = new Image(); im.onload = () => d.open && done(u); im.onerror = () => toast('الرابط هذا مو صورة'); im.src = u; }; b.querySelector('button').onclick = ok; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }; };
    draw();
  }
  window.Covers = {
    open,
    item(i) { // a game, a site or a program: its cover, and for games also the wide picture behind it
      const game = isGameItem(i, findItem(i.id)?.page), redraw = () => { save(); render(); pushRemote(); };
      const was = () => { i.coverWas ||= { image: i.image || '', hero: i.hero || '' }; };
      open({ title: i.name, item: i, slots: game ? [['image', 'الغلاف'], ['hero', 'الخلفية']] : null, slot: 'image',
        pick(f, _v, s) { was(); if (s === 'hero') i.hero = f; else { i.image = f; delete i.noArt; delete i.imgBad; } i.artOk = true; redraw(); },
        clear: i.coverWas ? () => { Object.assign(i, i.coverWas); delete i.coverWas; delete i.noArt; redraw(); } : null });
    },
    page(p) {
      open({ title: p.name, wide: true, pick(f, video) { p.cover = f; if (video) p.coverVid = video; else delete p.coverVid; p.noAutoArt = false; save(); render(); }, clear: p.cover ? () => { p.cover = ''; delete p.coverVid; save(); render(); } : null, clearLabel: 'رجّع الغلاف التلقائي' });
    },
    // a page whose cover is a moving wallpaper: it moves only while that page is the chosen one
    live(card, p) {
      view.querySelectorAll('.shelf-card video.cov').forEach((v) => { if (!card?.contains(v)) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } });
      if (!card || !p?.coverVid || !p.cover || card.querySelector('video.cov')) return;
      const v = document.createElement('video'); v.className = 'cov'; v.muted = v.loop = v.autoplay = v.playsInline = true; v.src = toImageUrl(p.coverVid); v.onerror = () => v.remove(); card.querySelector('.art')?.appendChild(v);
    },
  };
})();
