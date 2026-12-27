// My series & movies: folders of videos on this PC, shown as posters under the Watch page,
// with an in-app player that remembers the minute you stopped at and moves to the next episode.
(() => {
  const S = (window.Series = {});
  const prog = () => (data.seriesProgress ||= {});      // file -> { t, d, at }
  const showState = () => (data.seriesLast ||= {});     // show dir -> last file
  let shows = [], scanKey = '', scanAt = 0, scanning = null;
  // The folders are read off the disk once, then kept: every redraw of the page (and every "carry on") used to read them all again.
  // Older than a minute: what's known is used right away, and they're read again behind it
  const scan = (folders) => (scanning ||= pv.seriesScan(folders || []).then((r) => { shows = r || []; scanKey = JSON.stringify(folders || []); scanAt = Date.now(); return shows; }).finally(() => { scanning = null; }));
  const known = (folders) => scanAt && scanKey === JSON.stringify(folders || []);
  const fmt = (t) => fmtClock(t);
  const cleanEp = (n) => n.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').replace(/\s*(1080p|720p|2160p|480p|x26[45]|hevc|web-?dl|bluray|webrip|hdtv|aac|ddp?5\.1|-\w+$).*$/i, '').trim();
  const epCode = (n) => { const m = /s(\d{1,2})\s*e(\d{1,3})/i.exec(n) || /(\d{1,2})x(\d{2,3})/.exec(n); return m ? `م${+m[1]} ح${+m[2]}` : ''; };
  const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

  S.addFolder = async (p) => {
    const dir = await pv.pickDir(); if (!dir) return;
    p.folders ||= [];
    if (!p.folders.includes(dir)) p.folders.push(dir);
    save(); renderPage(); toast('انضاف المجلد');
  };
  S.render = async (box, p) => {
    const folders = p.folders || [];
    if (!folders.length) { box.innerHTML = '<p class="w-none">اضغط "أضف مجلد" واختر المجلد اللي فيه مسلسلاتك أو أفلامك. كل مجلد داخله يصير مسلسل لحاله، ويحفظ لك وين وقفت.</p>'; return; }
    const look = () => JSON.stringify(shows.map((s) => [s.dir, s.poster, s.episodes.length])), was = known(folders) ? look() : null;
    if (was !== null) draw(box, p, folders);
    if (was !== null && Date.now() - scanAt < 60000) return;
    if (scanning) await scanning.catch(() => {});
    if (!known(folders) || Date.now() - scanAt > 60000) await scan(folders).catch(() => {});
    if (box.isConnected && look() !== was) draw(box, p, folders);
    if (box.isConnected && pageQuery.q) applySearch(p);
  };
  function draw(box, p, folders) {
    if (!shows.length) { box.innerHTML = '<div class="empty small">ما لقيت فيديوهات في المجلدات اللي اخترتها.</div>'; return; }
    box.innerHTML = `<div class="w-grid series-row">${shows.map((sh, n) => {
      const last = showState()[sh.dir], lp = last && prog()[last];
      const done = sh.episodes.filter((e) => (prog()[e.file]?.t || 0) > (prog()[e.file]?.d || 1) * 0.9).length;
      const pct = lp && lp.d ? Math.round((lp.t / lp.d) * 100) : 0;
      const seen = !sh.movie && done ? `شفت ${done} من ${sh.episodes.length}` : sh.movie ? 'فيلم' : cnt(sh.episodes.length, 'حلقة');
      return `<div class="show" tabindex="0" data-show="${n}" title="${esc(sh.name)}">
        <div class="show-poster" style="--h:${hue(sh.name)}">${sh.poster ? `<img src="${esc(toImageUrl(sh.poster))}" alt="" loading="lazy" decoding="async">` : `<span dir="auto">${esc(sh.name)}</span>`}</div>
        <div class="w-tx"><div class="label" dir="auto">${esc(sh.name)}</div>
          ${last && !sh.movie ? `<div class="w-ep" dir="auto">${esc(S.epName(last))}</div>` : ''}<div class="sub">${seen}</div>
          ${pct ? `<i class="w-bar" style="--p:${pct}%"></i>` : ''}</div>
      </div>`;
    }).join('')}</div>
    <div class="series-dirs">${folders.map((f, i) => `<span class="sdir" dir="ltr">${esc(f)}<button data-rm="${i}" title="شيل المجلد">✕</button></span>`).join('')}</div>`;
    box.querySelectorAll('[data-show]').forEach((el) => { el.onclick = () => openShow(shows[Number(el.dataset.show)]); });
    box.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { p.folders.splice(Number(b.dataset.rm), 1); save(); renderPage(); });
  }
  // "الموسم 1 • الحلقة 3" out of a file's name, or the name itself
  S.epName = (file) => { const n = String(file).split(/[\\/]/).pop(), m = /s(\d{1,2})\s*e(\d{1,3})/i.exec(n) || /(\d{1,2})x(\d{2,3})/.exec(n); return m ? `الموسم ${+m[1]} • الحلقة ${+m[2]}` : cleanEp(n); };


  // ---------- take episodes to the phone / iPad (download over Wi-Fi, watch later without the PC) ----------
  function toPhone(sh) {
    const last = showState()[sh.dir];
    let from = Math.max(0, sh.episodes.findIndex((e) => e.file === last));
    while (from < sh.episodes.length - 1 && (prog()[sh.episodes[from].file]?.d && prog()[sh.episodes[from].file].t / prog()[sh.episodes[from].file].d > 0.9)) from++;
    const pick = new Set(sh.episodes.slice(from, from + 3).map((e) => e.file));
    const draw = () => {
      dlg.innerHTML = `
        <div class="sd-head"><h2>📱 ${esc(sh.name)} للجوال</h2><span class="spacer"></span>
          <button class="btn primary" data-go ${pick.size ? '' : 'disabled'}>جهّز الباركود (${pick.size})</button><button class="btn ghost" data-back>رجوع</button></div>
        <p class="hint" style="margin:4px 0 10px">اختر الحلقات، امسح الباركود بالجوال أو الآيباد ونزّلها. بعدها تتابعها في أي مكان بدون الكمبيوتر.</p>
        <div class="ep-list">${sh.episodes.map((e, i) => `<button class="ep ${pick.has(e.file) ? 'cur' : ''}" data-pk="${i}"><span class="ep-n">${pick.has(e.file) ? '✓' : i + 1}</span><span class="ep-t">${esc(epCode(e.name) ? epCode(e.name) + ' • ' : '')}${esc(cleanEp(e.name))}</span></button>`).join('')}</div>`;
      dlg.querySelector('[data-back]').onclick = () => openShow(sh);
      dlg.querySelectorAll('[data-pk]').forEach((b) => b.onclick = () => { const f = sh.episodes[Number(b.dataset.pk)].file; pick.has(f) ? pick.delete(f) : pick.add(f); draw(); });
      dlg.querySelector('[data-go]').onclick = go;
    };
    const go = async () => {
      dlg.innerHTML = '<h2>📱 أجهّز…</h2>';
      const r = await pv.shareStart([{ game: sh.name, files: sh.episodes.filter((e) => pick.has(e.file)).map((e) => ({ f: e.file, video: true })) }], { kind: 'episodes' });
      if (!r || r.error) { dlg.innerHTML = `<h2>📱 للجوال</h2><p class="hint">${esc(r?.error || 'يشتغل داخل البرنامج')}</p><div class="actions"><button class="btn ghost" data-back>رجوع</button></div>`; dlg.querySelector('[data-back]').onclick = () => openShow(sh); return; }
      dlg.innerHTML = `
        <h2>📱 ${esc(sh.name)} — ${cnt(r.count, 'حلقة')}</h2>
        <div class="share-body">
          <div class="qr">${r.qr || ''}</div>
          <div><ol class="share-steps">
            <li>خل الجوال أو الآيباد على <b>نفس الواي فاي</b>.</li>
            <li>صوّر الباركود بالكاميرا.</li>
            <li>اضغط <b>"⬇ نزّل الكل"</b> وانتظر لين يخلص.</li>
            <li>خلاص: تتابعها بعدين بدون الكمبيوتر وبدون نت.</li>
          </ol>
          <p class="hint">أو اكتب الرابط:<br><b dir="ltr" class="share-url">${esc(r.url)}</b></p>
          <p class="hint">تقدر أكثر من جهاز ياخذها بنفس الباركود. الرابط يتقفل بعد 3 ساعات.</p></div>
        </div>
        <div class="actions"><button class="btn ghost" data-stop>إيقاف</button><button class="btn primary" data-x>تم</button></div>`;
      dlg.querySelector('[data-x]').onclick = () => dlg.close();
      dlg.querySelector('[data-stop]').onclick = async () => { await pv.shareStop(); dlg.close(); toast('وقفت المشاركة'); };
    };
    draw();
  }
  // ---------- a show: episodes list ----------
  const dlg = document.createElement('dialog'); dlg.id = 'showDlg'; document.body.appendChild(dlg);
  function openShow(sh) {
    if (sh.movie) return play(sh, sh.episodes[0]);
    const last = showState()[sh.dir];
    dlg.innerHTML = `
      <div class="sd-head"><h2>${esc(sh.name)}</h2><span class="spacer"></span>
        ${last ? `<button class="btn primary" data-cont>▶ كمّل ${esc(epCode(last.split(/[\\/]/).pop()))}</button>` : `<button class="btn primary" data-first>▶ ابدأ</button>`}
        <button class="btn ghost" data-phone title="نزّل حلقات على الجوال أو الآيباد وتابعها بدون الكمبيوتر">📱 للجوال</button>
        <button class="btn ghost" data-x>إغلاق</button></div>
      <div class="ep-list">${sh.episodes.map((e, i) => {
        const pr = prog()[e.file]; const pct = pr && pr.d ? Math.min(100, Math.round((pr.t / pr.d) * 100)) : 0;
        return `<button class="ep ${pct > 90 ? 'seen' : ''} ${e.file === last ? 'cur' : ''}" data-ep="${i}"><span class="ep-n">${i + 1}</span><span class="ep-t">${esc(epCode(e.name) ? epCode(e.name) + ' • ' : '')}${esc(cleanEp(e.name))}</span>
          <span class="ep-p">${pct > 90 ? '✓' : pr?.t ? fmt(pr.t) : ''}</span><i style="--p:${pct}%"></i></button>`;
      }).join('')}</div>`;
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-phone]').onclick = () => toPhone(sh);
    dlg.querySelector('[data-cont]')?.addEventListener('click', () => { dlg.close(); play(sh, sh.episodes.find((e) => e.file === last) || sh.episodes[0]); });
    dlg.querySelector('[data-first]')?.addEventListener('click', () => { dlg.close(); play(sh, sh.episodes[0]); });
    dlg.querySelectorAll('[data-ep]').forEach((b) => b.onclick = () => { dlg.close(); play(sh, sh.episodes[Number(b.dataset.ep)]); });
    // right-click an episode: send it to the folder shared with the phone (OneDrive)
    dlg.querySelectorAll('[data-ep]').forEach((b) => b.oncontextmenu = (e) => window.showCtx?.(e, [
      { label: '☁️ حطها في المجلد المشترك (تطلع في جوالك)', run: async () => { const r = await pv.sharedAdd(sh.episodes[Number(b.dataset.ep)].file); toast(r?.ok ? (r.already ? 'موجودة هناك من قبل' : '☁️ تنسخ الحين، وتطلع في OneDrive بجوالك أول ما ترتفع') : (r?.msg || 'ما قدرت')); } },
      { label: '📁 افتح المجلد المشترك', run: () => pv.sharedOpen() },
    ]));
    dlg.showModal();
    dlg.querySelector('.ep.cur')?.scrollIntoView({ block: 'center' });
  }

  // ---------- player ----------
  const pl = document.createElement('section'); pl.id = 'player'; pl.hidden = true;
  pl.innerHTML = `<video playsinline></video>
    <div class="pl-top"><button class="btn ghost" data-close>→ رجوع</button><b class="pl-title"></b><span class="spacer"></span><button class="btn ghost" data-vq title="جودة الصورة">✨</button><button class="btn ghost" data-ext title="إذا ما اشتغل هنا">🎬 افتح بمشغّل الجهاز</button></div>
    <div class="pl-next" hidden><span></span><button class="btn primary" data-next>الحلقة الجاية ▶</button></div>
    <div id="seIntro" hidden><button class="btn primary" data-skip>⏭ تخطي المقدمة</button></div>`;
  document.body.appendChild(pl);
  const video = pl.querySelector('video');
  video.controls = true;
  let cur = null, curShow = null, saveT = 0, liveT = 0;
  // the bar over the picture (and the pointer) leave once the mouse rests, and come back when it moves
  const live = () => { pl.classList.add('live'); clearTimeout(liveT); liveT = setTimeout(() => { if (!pl.querySelector('.pl-top').matches(':hover')) pl.classList.remove('live'); }, 2600); };
  pl.addEventListener('pointermove', live); pl.addEventListener('focusin', live);
  const look = () => window.__sbQ?.(pl.hidden ? 0 : vqLook(), 0, video, vqPc?.max); // ✨ (quality.js)
  window.__sbqTell = async (px, part) => { pv.lookHeavy?.(px, part); await vqRead(); look(); };
  function play(sh, ep) {
    curShow = sh; cur = ep;
    introKey = 'dir:' + String(sh.dir || '').toLowerCase(); introBox.hidden = true;
    findIntro(sh, ep).catch((e) => pv.log('intro: ' + e.message));
    window.Music?.pauseForApp();
    pl.hidden = false; document.body.classList.add('playing-video');
    pl.querySelector('.pl-title').textContent = `${sh.movie ? '' : sh.name + ' • '}${cleanEp(ep.name)}`;
    pl.querySelector('.pl-next').hidden = true;
    video.src = toImageUrl(ep.file);
    const pr = prog()[ep.file];
    video.onloadedmetadata = () => { if (pr?.t && pr.t < video.duration - 20) { video.currentTime = pr.t; toast(`رجعتك للدقيقة ${fmt(pr.t)}`); } };
    video.play().catch(() => {}); look();
    showState()[sh.dir] = ep.file; save();
    clearInterval(saveT); saveT = setInterval(remember, 3000);
    pl.querySelector('[data-close]').focus();
  }
  function remember() {
    if (!cur || !video.duration) return;
    prog()[cur.file] = { t: Math.floor(video.currentTime), d: Math.floor(video.duration), at: Date.now() };
    save();
  }
  // ---------- ⏭ skip intro: this show's episodes are compared (ahead of time, ffmpeg) to find the intro ----------
  const introBox = pl.querySelector('#seIntro');
  let introKey = '';
  const packScan = (bytes) => { const out = []; for (let i = 0; i + 72 <= bytes.length; i += 72) { const r = Intro.hashGrey(bytes.slice(i, i + 72)); out.push((r.f ? '-' : '') + r.h); } return out; };
  async function scanInto(key, e) {
    if (!e || Intro.hasEp(key, e.file)) return;
    if (window.SB_PAUSED?.() === 'game') return; // never while a game runs
    const bytes = await pv.introScan(e.file).catch(() => null);
    if (bytes && bytes.length) Intro.addEpisode(key, e.file, packScan(bytes));
  }
  async function findIntro(sh, ep) {
    if (!inElectron || !pv.introScan || !window.Intro || sh.movie || (sh.episodes || []).length < 2) return;
    const key = 'dir:' + String(sh.dir || '').toLowerCase(), i = sh.episodes.indexOf(ep);
    await scanInto(key, ep);
    // not known yet for this show: compare with the episodes around it (up to two more)
    for (const j of [i + 1, i - 1, i + 2, i - 2]) { if (Intro.has(key)) break; await scanInto(key, sh.episodes[j]); }
    if (cur === ep) drawIntro();
    // ready ahead for the next one
    if (Intro.has(key)) await scanInto(key, sh.episodes[i + 1]);
  }
  function drawIntro() {
    const k = cur && introKey && window.Intro ? Intro.intro(introKey, cur.file) : null;
    const t = video.currentTime;
    const show = !!k && t >= k.start - 0.5 && t < k.end - 3;
    if (introBox.hidden === show) introBox.hidden = !show;
  }
  introBox.querySelector('[data-skip]').onclick = () => {
    const k = cur && Intro.intro(introKey, cur.file); if (!k) return;
    video.currentTime = k.end; introBox.hidden = true; video.play().catch(() => {});
  };
  function nextEp() { if (!curShow) return null; const i = curShow.episodes.indexOf(cur); return curShow.episodes[i + 1] || null; }
  video.ontimeupdate = () => {
    drawIntro();
    const n = nextEp();
    const near = video.duration && video.duration - video.currentTime < 40;
    const box = pl.querySelector('.pl-next');
    if (n && near && box.hidden) { box.hidden = false; box.querySelector('span').textContent = cleanEp(n.name); }
    else if (!near && !box.hidden) box.hidden = true; // you went back: the button waits for the end again
  };
  video.onended = () => { remember(); const n = nextEp(); if (n) play(curShow, n); };
  video.onerror = () => { toast('هالملف ما يشتغل داخل البرنامج، بفتحه لك بمشغّل الجهاز'); external(); };
  function external() { if (cur) { remember(); pv.launch(cur.file); close(); } }
  function close() {
    remember(); clearInterval(saveT); setTimeout(() => window.pushRemote?.(), 500);
    video.pause(); video.removeAttribute('src'); video.load();
    pl.hidden = true; document.body.classList.remove('playing-video'); look();
    window.Music?.resumeIfPaused();
    if (currentPageId) renderPage(); else render();
  }
  pl.querySelector('[data-close]').onclick = close;
  pl.querySelector('[data-ext]').onclick = external;
  pl.querySelector('[data-vq]').onclick = (e) => { e.stopPropagation(); vqMenu(e, look()?.h, look); };
  pl.querySelector('[data-next]').onclick = () => { const n = nextEp(); if (n) { remember(); play(curShow, n); } };
  window.addEventListener('keydown', (e) => {
    if (pl.hidden) return; live();
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    else if (e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); video.paused ? video.play() : video.pause(); }
    else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); video.currentTime = Math.max(0, video.currentTime - 10); }
    else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); video.currentTime += 10; }
  }, true);
  S.isOpen = () => !pl.hidden;
  S.close = close;
  // for the home screen's "continue watching" row
  S.resumeList = () => Object.entries(showState()).map(([dir, file]) => ({ dir, file, p: prog()[file] })).filter((x) => x.p && x.p.t > 30 && x.p.t < x.p.d * 0.95).sort((a, b) => (b.p.at || 0) - (a.p.at || 0)).slice(0, 4);
  S.posterOf = (dir) => shows.find((x) => x.dir === dir)?.poster || window.showPoster?.(dir) || '';
  S.resume = async (dir) => {
    const w = data.pages.find((p) => p.id === 'watch'); if (!w) return;
    const sh = await find(dir); if (!sh) return toast('ما لقيت المجلد');
    play(sh, sh.episodes.find((e) => e.file === showState()[dir]) || sh.episodes[0]);
  };
  const find = async (dir) => { const at = () => shows.find((x) => x.dir === dir); if (!at()) await scan(page('watch')?.folders).catch(() => {}); return at(); };
  S.openDir = async (dir) => { const sh = await find(dir); sh ? openShow(sh) : toast('ما لقيت المجلد'); };
  // the phone: a fresh list of shows (with where you are in each), play one on the PC, and keep its progress
  S.scanAll = async () => { const w = data.pages.find((p) => p.id === 'watch'); if (!w?.folders?.length) return []; return scan(w.folders); };
  S.playFile = async (dir, file) => {
    if (!shows.some((x) => x.dir === dir)) await S.scanAll();
    const sh = shows.find((x) => x.dir === dir); if (!sh) return toast('ما لقيت المجلد');
    play(sh, sh.episodes.find((e) => e.file === file) || sh.episodes[0]);
  };
  S.progress = (dir, file, t, d) => {
    if (!file || !d) return;
    const was = prog()[file]; if (was && was.at > Date.now() - 4000 && cur?.file === file) return; // the PC player is on it right now
    prog()[file] = { t: Math.floor(t), d: Math.floor(d), at: Date.now() };
    if (dir) showState()[dir] = file;
    save();
  };
  S.progOf = (file) => prog()[file];
  S.lastOf = (dir) => showState()[dir];
})();
