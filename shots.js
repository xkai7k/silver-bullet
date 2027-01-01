// Screenshots & clips per game: gathered from Steam, NVIDIA, Medal, Xbox Game Bar and Preview's own captures.
(() => {
  let shots = {};          // itemId -> [{ f, src, t, video }]
  let scanning = null, lastScan = 0;
  const steamId = (i) => (/^steam:\/\/rungameid\/(\d+)/.exec(i.target || '') || [])[1];
  const gameItems = () => data.pages.filter((p) => p.type === 'games' || p.type === 'emu').flatMap((p) => p.items);
  const fileUrl = (f) => 'file:///' + encodeURI(f.replace(/\\/g, '/')).replace(/#/g, '%23');

  async function scan(force = false) {
    if (!inElectron) return shots;
    if (scanning) return scanning;
    if (!force && Date.now() - lastScan < 60000) return shots;
    scanning = (async () => {
      const games = gameItems().map((i) => ({ id: i.id, name: i.name, appid: steamId(i) }));
      try { shots = await pv.scanShots(games); } catch { shots = {}; }
      lastScan = Date.now();
      const n = Object.values(shots).reduce((a, l) => a + l.length, 0);
      pv.log(`shots: ${n} files for ${Object.keys(shots).length} games`);
      scanning = null;
      return shots;
    })();
    return scanning;
  }

  const ic = (d) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const LOCK = ic('M6.500 11h11A1.500 1.500 0 0 1 19 12.500v6A1.500 1.500 0 0 1 17.500 20h-11A1.500 1.500 0 0 1 5 18.500v-6A1.500 1.500 0 0 1 6.500 11zM8 11V8a4 4 0 0 1 8 0v3'), OPENED = ic('M6.500 11h11A1.500 1.500 0 0 1 19 12.500v6A1.500 1.500 0 0 1 17.500 20h-11A1.500 1.500 0 0 1 5 18.500v-6A1.500 1.500 0 0 1 6.500 11zM8 11V8a4 4 0 0 1 7.700-1.500');
  const DISK = ic('M6 5h12l2.500 8v5A1.500 1.500 0 0 1 19 19.500H5A1.500 1.500 0 0 1 3.500 18v-5zM3.500 13h17M16.500 16.300h.5');
  const BIN = ic('M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500'), PHONE = ic('M8 3h8a1.800 1.800 0 0 1 1.800 1.800v14.400A1.800 1.800 0 0 1 16 21H8a1.800 1.800 0 0 1-1.800-1.800V4.800A1.800 1.800 0 0 1 8 3zM11 18h2');
  const PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 5.200v13.600L19 12z"/></svg>'; // (the letter ▶ comes out as a blue emoji on Windows)
  // kept left-to-right inside Arabic text, or "20.73 GB" shows up as "GB 20.73"
  const size = (b) => !b ? '' : '\u2066' + (b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(b >= 1e8 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB') + '\u2069';
  const sum = (l) => l.reduce((a, f) => a + (f.s || 0), 0);

  // ---------- What never gets deleted ----------
  // One capture (known by its size with its name or its time, so it stays locked when the sorter moves it to another
  // folder), or everything of a game or a program
  const keeps = () => { const k = (data.shotKeep ||= {}); k.f ||= {}; k.g ||= {}; return k; };
  const marks = (x) => [`n:${x.f.split(/[\\/]/).pop().toLowerCase()}|${x.s}`, `t:${x.s}|${Math.round(x.t)}`];
  let cats = []; // the kinds of "all my photos", once looked for
  const keptSets = () => { const g = keeps().g, set = new Set(); for (const [id, l] of Object.entries(shots)) if (g[id]) l.forEach((x) => set.add(x.f.toLowerCase())); for (const c of cats) if (g['cat:' + c.id]) c.files.forEach((x) => set.add(x.f.toLowerCase())); return set; };
  let keptMemo = null; const inKept = (x) => (keptMemo ||= keptSets()).has(x.f.toLowerCase());
  const keptOne = (x) => { const f = keeps().f; return marks(x).some((m) => f[m]); };
  const isKept = (x) => keptOne(x) || inKept(x);
  const setKept = (x, on) => { const f = keeps().f; for (const m of marks(x)) if (on) f[m] = 1; else delete f[m]; save(); };
  const setGroup = (id, on) => { const g = keeps().g; if (on) g[id] = 1; else delete g[id]; keptMemo = null; save(); };
  // the lock on one capture: a locked game's captures open only with the game
  function flip(x, groupName) {
    if (!keptOne(x) && inKept(x)) { toast(`${groupName ? `"${groupName}"` : 'اللعبة'} مقفلة كلها. افتح قفلها أول`); return null; }
    const on = !keptOne(x); setKept(x, on); toast(on ? '🔒 مقفل، ما ينحذف' : '🔓 انفتح القفل'); return on;
  }
  const lockBtn = (x, attr) => { const k = isKept(x); return `<button class="lockb ${k ? 'on' : ''}" ${attr} title="${k ? 'مقفل: ما ينحذف. اضغط عشان تفتحه' : 'اقفله عشان ما ينحذف'}" aria-pressed="${k}">${k ? LOCK : OPENED}</button>`; };
  const paintLock = (b, k) => { b.classList.toggle('on', k); b.setAttribute('aria-pressed', k); b.title = k ? 'مقفل: ما ينحذف. اضغط عشان تفتحه' : 'اقفله عشان ما ينحذف'; b.innerHTML = k ? LOCK : OPENED; };
  // Every delete goes through here, and a locked one never passes, whichever button asked
  async function remove(list, forGood) {
    if (Object.keys(keeps().g).some((k) => k.startsWith('cat:')) && !cats.length) cats = await pv.photosScan().catch(() => []); // a locked kind has to be known first
    keptMemo = null; const go = list.filter((x) => !isKept(x)), held = list.length - go.length; if (!go.length) { toast('🔒 كلها مقفلة، ما انحذف شي'); return 0; }
    const r = await pv.shotsDelete(go.map((x) => x.f), !!forGood), gone = new Set(r.ok), freed = sum(go.filter((x) => gone.has(x.f)));
    for (const id of Object.keys(shots)) shots[id] = shots[id].filter((x) => !gone.has(x.f)); for (const c of cats) c.files = c.files.filter((x) => !gone.has(x.f));
    keptMemo = null; lastScan = 0;
    toast(gone.size ? `🗑 ${forGood ? 'انحذف' : 'راح للسلة'} ${cnt(gone.size, 'ملف')} (${size(freed)})${held ? `، وبقى ${cnt(held, 'ملف')} مقفل` : ''}${r.bad.length ? `. ${cnt(r.bad.length, 'ملف')} ما انحذف، يمكن مفتوح في برنامج` : ''}` : 'ما انحذف شي: الملف مفتوح في برنامج ثاني أو ما عاد موجود', 7000);
    return gone.size;
  }

  // ---------- Clear the big clips ----------
  const bigDlg = document.createElement('dialog'); bigDlg.id = 'bigDlg'; document.body.appendChild(bigDlg);
  const STEPS = [...[500, 600, 700, 800, 900].map((n) => [n * 1e6, `${n} ميجا`]), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n * 1e9, `${n} جيجا`])];
  function bigClips(groups, done) {
    let min = Number(window._bigMin) || 1e9, where = 'all', forGood = false, busy = false;
    const seen = new Set(), vids = groups.flatMap((g) => g.files.filter((x) => x.video && !seen.has(x.f) && seen.add(x.f)).map((x) => ({ ...x, gid: g.id, game: g.name })));
    const names = [...new Map(vids.map((x) => [x.gid, x.game]))];
    const draw = () => {
      const top = bigDlg.querySelector('.bc-list')?.scrollTop || 0;
      const fit = vids.filter((x) => x.s >= min && (where === 'all' || x.gid === where)).sort((a, b) => b.s - a.s), go = fit.filter((x) => !isKept(x)), held = fit.length - go.length, shown = fit.slice(0, 200);
      const count = (v) => vids.filter((x) => x.s >= v && (where === 'all' || x.gid === where)).length;
      bigDlg.innerHTML = `<h2>وفّر مساحة</h2>
        <p class="hint">اختر الحجم: كل مقطع قده أو أكبر ينحذف. المقفل يبقى.</p>
        <div class="bc-steps">${STEPS.map(([v, l]) => { const c = count(v); return `<button class="bc-step ${v === min ? 'on' : ''}" data-m="${v}" ${c ? '' : 'data-none'}><b>${l}</b><small>${c ? cnt(c, 'مقطع') : 'ما فيه'}</small></button>`; }).join('')}</div>
        <label class="bc-where">من وين <select id="bcWhere"><option value="all">كل الألعاب والبرامج</option>${names.map(([id, n]) => `<option value="${esc(id)}" ${id === where ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${where !== 'all' ? `<button class="btn ghost sm" id="bcGame">${keeps().g[where] ? '🔓 افتح قفلها' : '🔒 اقفلها كلها'}</button>` : ''}</label>
        <div class="bc-list">${shown.map((x, i) => `<div class="bc-row ${isKept(x) ? 'kept' : ''}">${lockBtn(x, `data-k="${i}"`)}<span class="gl-name"><b dir="auto">${esc(x.f.split(/[\\/]/).pop())}</b><small>${esc(x.game)} • ${new Date(x.t).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="gl-size">${size(x.s)}</span></div>`).join('') || '<div class="empty">ما فيه مقاطع بهالحجم.</div>'}${fit.length > shown.length ? `<p class="hint">و${cnt(fit.length - shown.length, 'مقطع')} غيرها</p>` : ''}</div>
        <div class="bc-how"><label><input type="radio" name="bcHow" value="" ${forGood ? '' : 'checked'}> لسلة المحذوفات <small>تقدر ترجعها، والمساحة ترجع لما تفضّي السلة</small></label><label><input type="radio" name="bcHow" value="1" ${forGood ? 'checked' : ''}> حذف نهائي <small>المساحة ترجع على طول، وما ترجع المقاطع</small></label></div>
        <div class="actions"><button class="btn danger" id="bcGo" ${go.length ? '' : 'disabled'}>${go.length ? `احذف ${cnt(go.length, 'مقطع')} (${size(sum(go))})` : 'ما فيه شي ينحذف'}</button><button class="btn ghost" id="bcNo">إلغاء</button>${held ? `<span class="bc-held">🔒 مقفل وما ينحذف: ${cnt(held, 'مقطع')}</span>` : ''}</div>`;
      const q = (s) => bigDlg.querySelector(s); q('.bc-list').scrollTop = top;
      bigDlg.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { min = window._bigMin = Number(b.dataset.m); draw(); q('.bc-list').scrollTop = 0; q(`[data-m="${min}"]`)?.focus(); });
      q('#bcWhere').onchange = (e) => { where = e.target.value; draw(); };
      if (q('#bcGame')) q('#bcGame').onclick = () => { setGroup(where, !keeps().g[where]); draw(); };
      bigDlg.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { const x = shown[Number(b.dataset.k)]; if (flip(x, x.game) !== null) draw(); });
      bigDlg.querySelectorAll('[name=bcHow]').forEach((r) => r.onchange = () => { forGood = !!r.value; });
      q('#bcNo').onclick = () => bigDlg.close();
      q('#bcGo').onclick = async () => {
        if (busy || (forGood && !confirm(`تحذف ${cnt(go.length, 'مقطع')} (${size(sum(go))}) نهائي؟ ما ترجع أبد.`))) return;
        busy = true; q('#bcGo').disabled = true; q('#bcGo').textContent = 'أحذف…'; await remove(go, forGood); bigDlg.close();
      };
    };
    bigDlg.onclose = () => done?.();
    draw(); bigDlg.showModal();
  }

  // ---------- send to phone ----------
  const shareDlg = document.createElement('dialog');
  shareDlg.id = 'shareDlg';
  document.body.appendChild(shareDlg);
  let qrLib = null;
  async function qrSvg(text) {
    if (!qrLib) qrLib = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; sc.onload = () => res(window.qrcode); sc.onerror = rej; document.head.appendChild(sc); });
    try { const q = (await qrLib)(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); }
    catch { return ''; }
  }
  async function sendToPhone(groups, label) {
    if (!inElectron) return toast('النقل للجوال يشتغل داخل البرنامج');
    shareDlg.innerHTML = '<h2>📲 انقل للجوال</h2><p class="hint">أجهّز…</p>';
    if (!shareDlg.open) shareDlg.showModal();
    const r = await pv.shareStart(groups);
    if (r.error) { shareDlg.innerHTML = `<h2>📲 انقل للجوال</h2><p class="hint">${esc(r.error)}</p><div class="actions"><button class="btn ghost" id="shClose">تم</button></div>`; shareDlg.querySelector('#shClose').onclick = () => shareDlg.close(); return; }
    shareDlg.innerHTML = `
      <h2>📲 انقل للجوال</h2>
      <div class="share-body">
        <div class="qr">${r.qr || await qrSvg(r.url)}</div>
        <div>
          <ol class="share-steps">
            <li>خل الجوال على <b>نفس الواي فاي</b> اللي عليه الكمبيوتر.</li>
            <li>افتح كاميرا الجوال وامسح الكود.</li>
            <li>تطلع لك صفحة فيها ${r.count} ${label ? `لقطة من ${esc(label)}` : 'لقطة مرتبة حسب اللعبة'}، اضغط "حفظ" على اللي تبغاه.</li>
          </ol>
          <p class="hint">أو اكتب الرابط في متصفح الجوال:<br><b dir="ltr" class="share-url">${esc(r.url)}</b></p>
          <p class="hint">أول مرة ممكن ويندوز يسألك عن الجدار الناري: اختر <b>السماح</b> للشبكات الخاصة. المشاركة تتقفل لحالها بعد 30 دقيقة.</p>
        </div>
      </div>
      <div class="actions"><button class="btn ghost" id="shStop">إيقاف المشاركة</button><button class="btn primary" id="shClose">تم</button></div>`;
    shareDlg.querySelector('#shClose').onclick = () => shareDlg.close();
    shareDlg.querySelector('#shStop').onclick = async () => { await pv.shareStop(); shareDlg.close(); toast('وقفت المشاركة'); };
  }
  const groupFor = (item) => [{ game: item.name, files: shots[item.id] || [] }];
  const allGroups = () => gameItems().filter((i) => (shots[i.id] || []).length).map((i) => ({ game: i.name, files: shots[i.id] }));

  // ---------- viewer ----------
  const v = document.createElement('section');
  v.id = 'viewer'; v.hidden = true;
  document.body.appendChild(v);
  let list = [], idx = 0, title = '';
  function show() {
    const s = list[idx];
    if (!s) return;
    v.querySelector('.v-stage').innerHTML = s.video
      ? `<video src="${fileUrl(s.f)}" controls autoplay></video>`
      : `<img src="${fileUrl(s.f)}" alt="">`;
    const lk = v.querySelector('[data-v=lock]'), k = isKept(s); lk.innerHTML = k ? `${LOCK} مقفل` : `${OPENED} اقفله`; lk.classList.toggle('kept', k); v.querySelector('[data-v=del]').disabled = k;
    v.querySelector('.v-count').textContent = `${idx + 1} / ${list.length}`;
    v.querySelector('.v-src').textContent = `${s.src} • ${new Date(s.t).toLocaleDateString(LOC('ar-SA-u-ca-gregory'), { day: 'numeric', month: 'short', year: 'numeric' })}${s.s ? ` • ${size(s.s)}` : ''}`;
  }
  function open(items, start = 0, name = '') {
    list = items; idx = start; title = name;
    v.innerHTML = `
      <div class="v-top"><b>📸 ${esc(title)}</b><span class="v-count"></span><span class="v-src"></span><div class="spacer"></div>
        <button class="btn ghost" data-v="lock"></button><button class="btn ghost" data-v="del">${BIN} احذف</button><button class="btn ghost" data-v="phone">📲 للجوال</button><button class="btn ghost" data-v="folder">📂 افتح المجلد</button><button class="btn ghost" data-v="close">✕</button></div>
      <button class="v-nav prev" data-v="prev">›</button><div class="v-stage"></div><button class="v-nav next" data-v="next">‹</button>`;
    v.querySelectorAll('[data-v]').forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const a = b.dataset.v;
      if (a === 'close') close();
      else if (a === 'lock') { if (flip(list[idx], title) !== null) { touched = true; show(); } }
      else if (a === 'del') askOne(list[idx], async () => { v.querySelector('.v-stage').innerHTML = ''; if (!(await remove([list[idx]]))) return show(); touched = true; list = list.filter((_, i) => i !== idx); if (!list.length) return close(); idx = Math.min(idx, list.length - 1); show(); });
      else if (a === 'next') { idx = (idx + 1) % list.length; show(); }
      else if (a === 'prev') { idx = (idx - 1 + list.length) % list.length; show(); }
      else if (a === 'folder') pv.launch(list[idx].f.replace(/[\\/][^\\/]+$/, ''));
      else if (a === 'phone') sendToPhone([{ game: title, files: list }], title);
    });
    v.hidden = false;
    show();
  }
  let touched = false; // something was locked or deleted in the viewer: the page behind it is drawn again
  const askOne = (x, run) => { if (confirm(`أرسل "${x.f.split(/[\\/]/).pop()}" لسلة المحذوفات؟`)) run(); };
  function close() { v.hidden = true; v.innerHTML = ''; if (touched) { touched = false; if (page()?.type === 'gallery') Shots.renderGallery(view); } }
  document.addEventListener('keydown', (e) => {
    if (v.hidden) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.key === 'Escape' || e.key === 'Backspace') close();
    else if (e.key === 'ArrowLeft') { idx = (idx + 1) % list.length; show(); }
    else if (e.key === 'ArrowRight') { idx = (idx - 1 + list.length) % list.length; show(); }
  }, true);

  const thumb = (s, i) => `<div class="shot-w ${isKept(s) ? 'kept' : ''}">${s.video
    ? `<button class="shot video" data-i="${i}"><video data-src="${fileUrl(s.f)}#t=1" preload="none" muted></video><span>${PLAY}</span></button>`
    : `<button class="shot" data-i="${i}"><img src="${fileUrl(s.f)}" loading="lazy" alt=""></button>`}${lockBtn(s, `data-lk="${i}"`)}${s.video && s.s ? `<i class="shot-s">${size(s.s)}</i>` : ''}</div>`;
  const wireLocks = (root, files, name) => root.querySelectorAll('[data-lk]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const on = flip(files[Number(b.dataset.lk)], name); if (on === null) return; paintLock(b, on); b.parentElement.classList.toggle('kept', on); });

  // video previews load only when they scroll into view, a few at a time: opening the gallery used to
  // read the start of every clip at once (the app stalled for a second or two, and most stayed black)
  let vidBusy = 0; const vidQueue = [];
  const vidNext = () => {
    while (vidBusy < 3 && vidQueue.length) {
      const v = vidQueue.shift(); if (!v.isConnected || v.src) continue;
      vidBusy++; let fin = false; const done = () => { if (fin) return; fin = true; vidBusy--; vidNext(); };
      v.addEventListener('loadeddata', done, { once: true }); v.addEventListener('error', done, { once: true });
      setTimeout(done, 8000); v.preload = 'metadata'; v.src = v.dataset.src;
    }
  };
  const lazyVideos = (root) => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); vidQueue.push(e.target); } vidNext(); }, { rootMargin: '300px' });
    root.querySelectorAll('video[data-src]').forEach((v) => io.observe(v));
  };

  window.Shots = {
    sendToPhone,
    scan,
    // the newest captures from every game (the phone page shows these)
    recent(n = 60) {
      const names = Object.fromEntries(gameItems().map((i) => [i.id, i.name]));
      return Object.entries(shots).flatMap(([id, l]) => l.map((x) => ({ file: x.f, t: x.t || 0, video: !!x.video, game: names[id] || '' }))).sort((a, b) => b.t - a.t).slice(0, n);
    },
    isOpen: () => !v.hidden,
    close,
    navigate(a) { if (a === 'back') close(); else if (a === 'left') { idx = (idx + 1) % list.length; show(); } else if (a === 'right') { idx = (idx - 1 + list.length) % list.length; show(); } },
    count: (id) => (shots[id] || []).length,
    total: () => Object.values(shots).reduce((a, l) => a + l.length, 0),
    // Strip of thumbnails inside a game's detail screen
    async renderInto(item, box) {
      if (!box) return;
      await scan();
      const l = shots[item.id] || [];
      if (!l.length) { box.innerHTML = `<div class="d-shots-empty">ما فيه لقطات لهذي اللعبة للحين.</div>`; return; }
      const imgs = l.filter((s) => !s.video).length, vids = l.length - imgs;
      box.innerHTML = `<div class="d-shots-head">📸 لقطاتك <small>${imgs} صورة${vids ? ` • ${vids} مقطع` : ''}</small> <button class="btn ghost sm" data-phone>📲 انقلها للجوال</button></div>
        <div class="d-shots-row">${l.slice(0, 14).map(thumb).join('')}${l.length > 14 ? `<button class="shot more" data-i="14">+${l.length - 14}</button>` : ''}</div>`;
      lazyVideos(box); wireLocks(box, l, item.name);
      box.querySelectorAll('.shot').forEach((b) => b.onclick = (e) => { e.stopPropagation(); open(l, Number(b.dataset.i), item.name); });
      box.querySelector('[data-phone]').onclick = (e) => { e.stopPropagation(); sendToPhone(groupFor(item), item.name); };
    },
    // The gallery page: tabs for game captures and every photo / video on the PC, sorted by kind
    async renderGallery(viewEl) {
      const turn = this._turn = (this._turn || 0) + 1, stale = () => turn !== this._turn || page()?.type !== 'gallery';
      const tab = window._galTab || 'games', look = window._galView || 'grid', sort = window._galSort || 'new', kind = window._galKind || 'all'; let only = window._galOnly || '';
      const again = () => this.renderGallery(viewEl);
      const seg = (k, cur, list) => `<div class="seg" role="group">${list.map(([v, l]) => `<button data-${k}="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
      const top = (groups) => `<div class="cap-head">${seg('g', tab, [['games', 'لقطات الألعاب'], ['all', 'كل صوري ومقاطعي']])}<span class="spacer"></span>${groups?.length ? `<button class="btn ghost" id="capBig">${DISK} وفّر مساحة</button><button class="btn ghost" id="phoneAll">${PHONE} للجوال</button>` : ''}</div>
        <div class="cap-tools">${seg('k', kind, [['all', 'الكل'], ['vid', 'مقاطع'], ['img', 'صور']])}${seg('s', sort, [['new', 'الأحدث'], ['old', 'الأقدم'], ['big', 'الأكبر']])}${seg('v', look, [['grid', 'شبكة'], ['list', 'قائمة']])}${groups?.length > 1 || only ? `<select id="capOnly" aria-label="لعبة أو برنامج"><option value="">${tab === 'all' ? 'كل الأنواع' : 'كل الألعاب والبرامج'}</option>${(groups || []).map((g) => `<option value="${esc(g.id)}" ${g.id === only ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}</div>`;
      const wireTop = (groups) => {
        for (const [k, name] of [['g', '_galTab'], ['v', '_galView'], ['s', '_galSort'], ['k', '_galKind']]) viewEl.querySelectorAll(`.seg [data-${k}]`).forEach((b) => b.onclick = () => { window[name] = b.dataset[k]; if (k === 'g') window._galOnly = ''; again(); });
        const on = viewEl.querySelector('#capOnly'); if (on) on.onchange = () => { window._galOnly = on.value; again(); };
        viewEl.querySelector('#capBig')?.addEventListener('click', () => bigClips(groups, again));
        viewEl.querySelector('#phoneAll')?.addEventListener('click', () => sendToPhone((only ? groups.filter((g) => g.id === only) : groups).map((g) => ({ game: g.name, files: g.files.slice(0, 300) }))));
      };
      const pick = (l) => l.filter((x) => kind === 'all' || (kind === 'vid' ? x.video : !x.video));
      const order = (l) => pick(l).slice().sort((a, b) => sort === 'old' ? a.t - b.t : sort === 'big' ? (b.s || 0) - (a.s || 0) : b.t - a.t);
      const when = (t) => new Date(t).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short', year: 'numeric' });
      if (!viewEl.querySelector('.cap-head')) { viewEl.innerHTML = top() + `<div class="empty">${tab === 'all' ? 'أجمع صورك من الجهاز…' : 'أجمع لقطاتك…'}</div>`; wireTop([]); }
      let raw; // groups: [{ id, name, files }]
      await scan(); if (stale()) return;
      if (tab === 'all') { const c = await pv.photosScan(); if (stale()) return; cats = c; raw = cats.map((c) => ({ id: 'cat:' + c.id, name: c.name, files: c.files })); }
      else {
        raw = gameItems().filter((i) => (shots[i.id] || []).length).map((i) => ({ id: i.id, name: niceName(i.name), files: shots[i.id] }));
        for (const [id, files] of Object.entries(shots)) if (id.startsWith('app:') && files.length) raw.push({ id, name: id.slice(4), files });
      }
      keptMemo = null; if (only && !raw.some((g) => g.id === only)) only = window._galOnly = '';
      const groups = raw.filter((g) => !only || g.id === only).map((g) => ({ ...g, files: order(g.files) })).filter((g) => g.files.length);
      if (!groups.length) {
        viewEl.innerHTML = top(raw) + `<div class="empty">${raw.length ? 'ما فيه شي بهالاختيار.' : tab === 'all' ? 'ما لقيت صور في مجلداتك المعتادة.' : 'ما لقيت لقطات ألعاب للحين. البرنامج يجمعها من ستيم وNVIDIA وMedal وXbox Game Bar تلقائياً حسب اللعبة.'}</div>`; wireTop(raw);
        return;
      }
      const all = groups.flatMap((g) => g.files.map((f) => ({ ...f, game: g.name })));
      const val = (g) => sort === 'big' ? -sum(g.files) : sort === 'old' ? g.files[0].t : -g.files[0].t; groups.sort((a, b) => val(a) - val(b));
      const nV = all.filter((x) => x.video).length, nI = all.length - nV;
      const head = `<p class="cap-sum"><b>${size(sum(all))}</b> ${[nV && cnt(nV, 'مقطع'), nI && cnt(nI, 'صورة')].filter(Boolean).join(' • ')}</p>`;

      if (look === 'list') { // every file in one list, like the Space tab: see the biggest, delete from here
        const flat = order(all), shown = flat.slice(0, 400);
        viewEl.innerHTML = top(raw) + head + `<div class="gl-bar"><label><input type="checkbox" id="glAll"> حدد الكل</label><span id="glSel"></span><button class="btn ghost sm" id="glLock" disabled>${LOCK} اقفل المحدد</button><button class="btn danger sm" id="glDel" disabled>احذف المحدد</button></div>
          <div class="gl-list">${shown.map((f, i) => { const k = isKept(f); return `<div class="gl-row ${k ? 'kept' : ''}"><input type="checkbox" data-c="${i}" ${k ? 'disabled' : ''} aria-label="حدد"><button class="gl-th" data-o="${i}">${f.video ? `<video data-src="${fileUrl(f.f)}#t=1" preload="none" muted></video><span>${PLAY}</span>` : `<img src="${fileUrl(f.f)}" loading="lazy" alt="">`}</button>
            <span class="gl-name" title="${esc(f.f)}"><b dir="auto">${esc(f.f.split(/[\\/]/).pop())}</b><small>${esc(f.game)} • ${when(f.t)}</small></span><span class="gl-size">${size(f.s)}</span>${lockBtn(f, `data-k="${i}"`)}<button class="btn ghost sm" data-del="${i}" title="للسلة" ${k ? 'disabled' : ''}>${BIN}</button></div>`; }).join('')}</div>
          ${flat.length > shown.length ? `<p class="hint">يعرض أول ${shown.length} من ${flat.length}.</p>` : ''}`;
        wireTop(raw); lazyVideos(viewEl);
        const sel = new Set(), q = (s) => viewEl.querySelector(s);
        const sync = () => { q('#glDel').disabled = q('#glLock').disabled = !sel.size; q('#glSel').textContent = sel.size ? `${sel.size} محدد • ${size(sum([...sel].map((i) => shown[i])))}` : ''; };
        const mark = (c, on) => { if (c.disabled) return; c.checked = on; on ? sel.add(Number(c.dataset.c)) : sel.delete(Number(c.dataset.c)); };
        const boxes = [...viewEl.querySelectorAll('[data-c]')]; boxes.forEach((c) => c.onchange = () => { mark(c, c.checked); sync(); });
        q('#glAll').onchange = (e) => { boxes.forEach((c) => mark(c, e.target.checked)); sync(); };
        viewEl.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => open(shown, Number(b.dataset.o), 'لقطاتك'));
        viewEl.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
          const i = Number(b.dataset.k), on = flip(shown[i], shown[i].game); if (on === null) return; const row = b.closest('.gl-row');
          paintLock(b, on); row.classList.toggle('kept', on); if (on) mark(boxes[i], false); boxes[i].disabled = on; row.querySelector('[data-del]').disabled = on; sync();
        });
        q('#glLock').onclick = () => { const n = sel.size; for (const i of sel) setKept(shown[i], true); toast(`🔒 انقفل ${cnt(n, 'ملف')}، ما تنحذف`); again(); };
        const del = async (idx) => { if (confirm(`أرسل ${cnt(idx.length, 'ملف')} لسلة المحذوفات؟ (تقدر ترجعها من السلة)`) && await remove(idx.map((i) => shown[i]))) again(); };
        viewEl.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del([Number(b.dataset.del)]));
        q('#glDel').onclick = () => del([...sel]);
        return;
      }
      const many = only ? 120 : 14; // one game alone: a full page of it
      viewEl.innerHTML = top(raw) + head + groups.map((g, n) => {
        const l = g.files, k = !!keeps().g[g.id];
        return `<section class="g-row ${k ? 'kept' : ''}" data-n="${n}"><div class="group-title"><span dir="auto">${esc(g.name)}</span> <small>${cnt(l.length, 'ملف')} • ${size(sum(l))}</small><span class="spacer"></span><button class="btn ghost sm lockg ${k ? 'on' : ''}" aria-pressed="${k}" title="كل لقطاتها ما تنحذف">${k ? `${LOCK} مقفلة` : `${OPENED} اقفلها كلها`}</button><button class="btn ghost sm" data-ph title="انقلها للجوال" aria-label="انقلها للجوال">${PHONE}</button></div>
          <div class="d-shots-row big ${only ? 'wrap' : ''}">${l.slice(0, many).map(thumb).join('')}${l.length > many ? `<button class="shot more" data-i="${many}">+${l.length - many}</button>` : ''}</div></section>`;
      }).join('');
      wireTop(raw); lazyVideos(viewEl);
      viewEl.querySelectorAll('.g-row').forEach((row) => {
        const g = groups[Number(row.dataset.n)];
        row.querySelectorAll('.shot').forEach((b) => b.onclick = () => open(g.files, Number(b.dataset.i), g.name));
        wireLocks(row, g.files, g.name);
        row.querySelector('.lockg').onclick = () => { const on = !keeps().g[g.id]; setGroup(g.id, on); toast(on ? `🔒 "${g.name}" مقفلة كلها، ما ينحذف منها شي` : `🔓 انفتح قفل "${g.name}"`); again(); };
        row.querySelector('[data-ph]').onclick = () => sendToPhone([{ game: g.name, files: g.files.slice(0, 200) }], g.name);
      });
    },
    async openFolder() { const d = await pv.shotsFolder(); pv.launch(d); },
  };

})();
