// Friends' phones as controllers (the window with the barcode), the party game's page, and moving a game to another disk.
(() => {
  const pv = window.api || {}, $q = (s, r = document) => r.querySelector(s), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LOOK = { xbox: 'إكس بوكس', ps: 'بلايستيشن', nintendo: 'نينتندو', retro: 'ريترو' };
  let st = null, dlg = null, myPads = 0;
  const speed = (ms) => (!ms ? '' : ms <= 12 ? 'ممتازة' : ms <= 30 ? 'زينة' : 'بطيئة');
  const slot = (i) => {
    const p = (st.list || [])[i]; if (!p) return `<li class="fr-slot none"><span class="fr-no">+</span><span>مكان فاضي</span></li>`;
    return `<li class="fr-slot ${p.here ? '' : 'away'}"><span class="fr-no">${p.no || '·'}</span><span class="fr-who"><b>${esc(p.name || 'لاعب ' + (p.no || p.pad))}</b><small>${p.bad ? 'ما اشتغلت اليد' : !p.here ? 'انقطع، مكانه محفوظ' : !p.ready ? 'يشبك…' : `${LOOK[p.look] || ''}${p.ms ? `، الاستجابة ${speed(p.ms)} (<bdi>${p.ms} ms</bdi>)` : ''}`}</small></span><button class="btn ghost" data-kick="${esc(p.id)}" aria-label="طلّعه">✕</button></li>`;
  };
  function draw() {
    if (!dlg?.open || !st) return;
    const n = (st.list || []).filter((p) => p.here).length, slow = (st.list || []).some((p) => p.here && p.ms > 30);
    dlg.innerHTML = `<div class="fr-top"><h2>جوال خويك يصير يد</h2><button class="btn ghost" data-x>إغلاق</button></div>
      <div class="fr-body"><div class="fr-scan">${st.on ? `<div class="fr-qr">${st.qr}</div><p>يصوّرها بكاميرا الجوال، ويختار شكل يده ويبدأ.</p><p class="hint">لازم يكون على نفس الواي فاي.</p><div class="fr-row"><button class="btn ghost" data-copy>انسخ الرابط</button><button class="btn ghost" data-key>غيّر الباركود</button></div>` : st.err ? `<p>ما اشتغل الخط: ${esc(st.err)}</p><button class="btn primary" data-again>جرّب مرة ثانية</button>` : '<p>أجهّز الخط…</p>'}</div>
      <div class="fr-side"><h3>اللاعبين <small>${n} من 4</small></h3><ul class="fr-list">${[0, 1, 2, 3].map(slot).join('')}</ul>
        ${st.bus === false ? `<div class="fr-note"><b>ناقص تعريف اليد (ViGEmBus)</b><span>مجاني، ويندوز يسألك قبل ما يتثبّت.</span><button class="btn primary" data-driver>ثبّته</button></div>` : ''}
        ${slow ? '<div class="fr-note"><span>فيه جوال استجابته بطيئة: قرّبه من الراوتر أو خله على شبكة 5G.</span></div>' : ''}
        ${n && !myPads ? '<p class="hint">تلعب معهم بيد البلايستيشن؟ شغّل DS4Windows قبل ما يدخلون، عشان تكون لاعب 1. <button class="btn ghost" data-ds4>شغّله</button></p>' : ''}
        <label class="fr-kind">اللعبة تشوف اليد كأنها<select data-kind><option value="x" ${st.kind === 'x' ? 'selected' : ''}>إكس بوكس (يشتغل مع كل الألعاب)</option><option value="d" ${st.kind === 'd' ? 'selected' : ''}>بلايستيشن 4</option></select></label>
        <p class="hint">رقم اللاعب في الجوال هو رقمه في اللعبة. شغّل اللعبة بعد ما يدخلون، عشان المحاكيات تتجهز بعددهم.</p></div></div>`;
    const on = (s, f) => { const e = $q(s, dlg); if (e) e.onclick = f; };
    on('[data-x]', () => dlg.close()); on('[data-again]', () => go('start')); on('[data-key]', () => { if (!n || confirm('اللي داخلين الحين بيطلعون ويصوّرون الجديد. أغيّره؟')) go('key'); });
    on('[data-copy]', () => { pv.copyText?.(st.url); toast('انتسخ الرابط'); });
    on('[data-driver]', async (e) => { e.target.disabled = true; e.target.textContent = 'أحمّله…'; const r = await pv.friends('driver'); toast(r?.ok ? 'كمّل التثبيت من النافذة اللي طلعت، وبعدها يدخلون من جديد' : r?.msg || 'ما ضبط', 6000); draw(); });
    on('[data-ds4]', async () => { const f = await pv.ds4Path?.(); if (f) pv.launch(f); else toast('DS4Windows مو موجود للحين'); });
    dlg.querySelectorAll('[data-kick]').forEach((b) => b.onclick = () => go('kick', b.dataset.kick)); $q('[data-kind]', dlg).onchange = (e) => go('kind', e.target.value);
  }
  const go = async (w, v) => { st = await pv.friends(w, v); draw(); };
  const countMine = () => { myPads = [...(navigator.getGamepads?.() || [])].filter((g) => g && /xinput|xbox/i.test(g.id)).length - (st?.list || []).filter((p) => p.here && p.ready).length; };
  pv.onFriends?.((m) => { const had = (st?.list || []).filter((p) => p.here).map((p) => p.id); st = m; countMine(); draw(); window.Jalsa?.line?.(m); for (const p of m.list || []) if (p.here && p.ready && !had.includes(p.id) && !dlg?.open) toast(`دخل ${p.name || 'لاعب'} (لاعب ${p.no || p.pad})`); });
  window.Friends = { open() { if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'fr-dlg'; dlg.dir = 'rtl'; document.body.append(dlg); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); } if (!dlg.open) dlg.showModal(); st ||= { list: [] }; countMine(); draw(); go('start'); }, get state() { return st; } };

  // ---------- the party game: a page of its own, filling the window. The same page on the friends' phones, joined by a barcode ----------
  // It lives beside the pages, not in them: the app draws a page again whenever something finishes in the background, and that must never restart a game.
  let frame = null, host = null;
  const fit = () => { if (host && !host.hidden) host.style.top = Math.max(0, document.getElementById('view').getBoundingClientRect().top) + 'px'; };
  addEventListener('resize', fit);
  window.Jalsa = {
    place(on) { if (on || !host || host.hidden) return; host.hidden = true; if (!(st?.rooms || []).length) { host.remove(); host = frame = null; } },
    async render(view) {
      view.innerHTML = ''; if (host) { host.hidden = false; return fit(); }
      host = document.createElement('div'); host.className = 'jl-wrap'; host.innerHTML = '<p class="jl-wait">أجهّز الجلسة…</p>'; document.body.append(host); fit(); const mine = host, s = await pv.friends?.('start').catch(() => null); if (host !== mine) return; st = s || st;
      const q = new URLSearchParams(s?.on ? { app: 1, port: s.port, k: s.key, join: s.gameUrl } : { app: 1 });
      frame = document.createElement('iframe'); frame.className = 'jl-frame'; frame.allow = 'autoplay; fullscreen; clipboard-write'; frame.src = 'jalsa/index.html?' + q; frame.title = 'ألعاب الجلسة'; host.replaceChildren(frame); frame.onload = () => { if (!host?.hidden) frame?.contentWindow?.focus(); }; setTimeout(fit, 400);
    },
  };
  addEventListener('message', (e) => { if (!frame || e.source !== frame.contentWindow) return; if (e.data?.jalsa === 'home') goHome(); else if (e.data?.jalsa === 'full') pv.fullscreen?.(!!e.data.on); else if (e.data?.jalsa === 'qr') pv.qrSvg?.(String(e.data.text)).then((svg) => frame?.contentWindow?.postMessage({ jalsa: 'qr', text: e.data.text, svg }, '*')); });

  // ---------- moving a game ----------
  const size = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(b > 1e11 ? 0 : 1) + ' GB' : Math.max(1, Math.round(b / 1048576)) + ' MB');
  const ask = (i) => ({ id: i.id, name: i.name, target: i.target, rom: i.rom, others: (data.pages.find((p) => p.type === 'games')?.items || []).filter((x) => x !== i && !x.owned).map((x) => x.rom || x.target).filter((x) => /^[a-z]:\\/i.test(x || '')) });
  let moving = null;
  pv.onMove?.((m) => { if (!moving || moving.id !== m.id) return; moving.pct = m.pct; moving.phase = m.phase; moving.left = m.left; paint(); });
  const left = (s) => (!s ? '' : s < 60 ? 'أقل من دقيقة' : s < 3600 ? `باقي ${Math.round(s / 60)} د` : `باقي ${Math.floor(s / 3600)} س و${Math.round(s % 3600 / 60)} د`);
  function paint() {
    let b = $q('#mvBar'); if (!moving) { b?.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mvBar'; b.dir = 'rtl'; b.innerHTML = '<b></b><i><u></u></i><small></small><button class="btn ghost">وقّف</button>'; b.querySelector('button').onclick = () => { if (confirm('أوقف النقل؟ اللعبة تبقى مكانها.')) pv.moveCancel(); }; document.body.append(b); }
    b.querySelector('b').textContent = `أنقل ${moving.name}`; b.querySelector('u').style.width = (moving.pct || 0) + '%'; b.querySelector('small').textContent = `${moving.pct || 0}٪ ${moving.phase === 'check' ? 'أتأكد من الملفات' : 'أنسخ'} ${left(moving.left)}`;
  }
  window.MoveGame = {
    get busy() { return !!moving; },
    async open(item) {
      if (moving) return toast('فيه لعبة تنتقل الحين، انتظرها');
      const d = document.createElement('dialog'); d.className = 'drive-pick mv-dlg'; d.dir = 'rtl'; d.innerHTML = `<h2>انقل "${esc(item.name)}"</h2><p class="hint">أحسب حجمها…</p><div class="actions"><button class="btn ghost" data-x>إلغاء</button></div>`;
      document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); };
      const [r, drives] = await Promise.all([pv.moveInfo(ask(item)), pv.drivesList()]); if (!d.isConnected) return; const hint = d.querySelector('.hint');
      if (!r.ok) { hint.textContent = r.msg; return; }
      const to = (drives || []).filter((x) => x.root.toLowerCase() !== r.now.toLowerCase());
      hint.innerHTML = `حجمها <bdi>${size(r.size)}</bdi>، وهي الحين على القرص <bdi>${esc(r.now)}</bdi><br><small dir="ltr">${esc(r.base)}</small>`;
      if (!to.length) return hint.insertAdjacentHTML('afterend', '<p>ما فيه إلا قرص واحد في الجهاز. ركّب قرص ثاني (داخلي أو USB) ويطلع هنا.</p>');
      hint.insertAdjacentHTML('afterend', `<div class="dp-list">${to.map((x) => { const ok = x.free > r.size + 1073741824, lib = r.kind !== 'steam' || (r.libs || []).some((l) => l.slice(0, 3).toLowerCase() === x.root.toLowerCase()); return `<button class="dp" data-r="${esc(x.root)}" ${ok && lib ? '' : 'disabled'}><b dir="ltr">${esc(x.root)}</b><i style="--p:${Math.round((1 - x.free / x.total) * 100)}%"></i><small>${!ok ? 'المساحة ما تكفي، ' : !lib ? 'أضفه في ستيم أول (الإعدادات ← التخزين)، ' : ''}فاضي ${size(x.free)}</small></button>`; }).join('')}</div><p class="hint">أنسخها وأتأكد من كل ملف، وبعدها أحذف القديم. لا تفتحها لين تخلص.${r.kind === 'steam' ? ' ستيم يتسكّر لحظة ويرجع.' : ''}</p>`);
      d.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { d.close(); run(item, b.dataset.r); });
    },
  };
  async function run(item, drive) {
    moving = { id: item.id, name: item.name, pct: 0 }; paint(); const r = await pv.moveStart(ask(item), drive); moving = null; paint();
    if (!r?.ok) return toast(r?.msg || 'ما كمل النقل، واللعبة مكانها', 9000);
    const swap = (v) => { if (typeof v !== 'string') return v; const k = Object.keys(r.paths || {}).find((x) => x.toLowerCase() === v.toLowerCase()); return k ? r.paths[k] : v; }; // a single-file game got a folder of its own
    for (const k of ['rom', 'target']) if (item[k]) item[k] = swap(item[k]); if (Array.isArray(item.args)) item.args = item.args.map(swap); save(); render(); toast(`انتقلت ${item.name} إلى ${drive} وفضى ${size(r.size)} من القرص القديم`, 7000);
  }
})();
