// 🎛️ Stream Deck editor: set up the buttons here, press them on the phone / iPad (Settings → الجوال → ستريم ديك).
// Every change is saved straight away and the phone picks it up by itself.
(() => {
  const api = window.api || {};
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  let D = null, pg = 0, sel = null, saveT = 0, dlg = null;

  const ACTS = [
    ['media', '🎵 وسائط وصوت'], ['key', '⌨️ اختصار كيبورد'], ['text', '✍️ اكتب نص'], ['launch', '🎮 شغّل لعبة أو برنامج من مكتبتي'],
    ['url', '🌐 افتح رابط'], ['open', '📂 افتح ملف أو مجلد'], ['pc', '💻 أوامر الجهاز'], ['mic', '🎙️ اكتم / شغّل المايك'],
    ['appmute', '🔇 اكتم برنامج معيّن'], ['page', '📄 روح لصفحة ثانية'],
  ];
  const MEDIA = [['playpause', '⏯ تشغيل / إيقاف'], ['next', '⏭ التالي'], ['prev', '⏮ السابق'], ['stop', '⏹ إيقاف'], ['volup', '🔊 علّي الصوت'], ['voldown', '🔉 وطّي الصوت'], ['mute', '🔇 كتم الصوت']];
  const PC = [['lock', '🔒 قفل الجهاز'], ['sleep', '😴 سكون'], ['monoff', '🌑 طفّ الشاشة'], ['closeall', '🧹 سكّر كل النوافذ'], ['kill', '✖ سكّر اللعبة']];
  const COLORS = ['#3a4152', '#e8c26a', '#d9443a', '#b3402e', '#3e7bfa', '#2b3a55', '#5865f2', '#5a3fa0', '#107c10', '#1db954', '#0f9d9a', '#e66b2e', '#c2185b', '#7a2e3a', '#111318'];
  const EMOJI = ['⏯', '⏭', '⏮', '🔊', '🔉', '🔇', '🎙️', '🎧', '📸', '⏺', '🎞️', '🎮', '🕹️', '💬', '🎵', '🖥️', '🔒', '🧹', '🌐', '📂', '⭐', '🔥', '❤️', '😂', '👋', '🚀', '⚡', '🎬', '📺', '🟢', '🔴', '🏆'];

  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(async () => { const r = await api.deckSet?.(D); if (r?.ok) { D = r.deck; } else window.toast?.('ما قدرت أحفظ: ' + (r?.msg || '')); }, 350);
  }
  const page = () => D.pages[pg];
  const btn = () => page()?.btns.find((b) => b.id === sel);

  function draw() {
    if (!dlg) return;
    if (pg >= D.pages.length) pg = 0;
    $('.dke-pages', dlg).innerHTML = D.pages.map((p, i) => `<button type="button" class="dke-pg${i === pg ? ' on' : ''}" data-pg="${i}">${esc(p.name)}</button>`).join('') + `<button type="button" class="dke-pg add" data-addpg>＋ صفحة</button>`;
    $('.dke-cols', dlg).value = String(D.cols || 4);
    $('.dke-pname', dlg).value = page().name;
    const g = $('.dke-grid', dlg); g.style.setProperty('--cols', D.cols || 4);
    g.innerHTML = page().btns.map((b) => `<button type="button" class="dke-b${b.id === sel ? ' sel' : ''}" draggable="true" data-id="${b.id}" style="--c:${esc(b.color)}"><span class="ic">${b.img ? `<img src="${esc(b.img)}" alt="">` : esc(b.icon || '•')}</span><span class="lb">${esc(b.label)}</span></button>`).join('') + `<button type="button" class="dke-b add" data-addb>＋<span class="lb">زر جديد</span></button>`;
    drawSide();
  }

  function drawSide() {
    const side = $('.dke-side', dlg), b = btn();
    if (!b) { side.innerHTML = '<p class="hint">اختر زر من اليسار عشان تعدّله، أو اضغط «＋ زر جديد».<br><br>اسحب الأزرار عشان ترتّبها.</p>'; return; }
    const a = b.act || { t: 'media', k: 'playpause' };
    const opt = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
    let fields = '';
    if (a.t === 'media') fields = `<select data-f="k">${opt(MEDIA, a.k)}</select>`;
    else if (a.t === 'key') fields = `<div class="dke-rec"><input data-f="k" value="${esc(a.k || '')}" placeholder="مثلاً ctrl+shift+m" dir="ltr"><button type="button" class="btn ghost sm" data-rec>⏺ سجّل الاختصار</button></div><p class="hint">اضغط «سجّل» ثم اضغط الأزرار مع بعض في الكيبورد.</p>`;
    else if (a.t === 'text') fields = `<textarea data-f="s" rows="3" placeholder="النص اللي ينكتب">${esc(a.s || '')}</textarea>`;
    else if (a.t === 'launch') {
      const items = (typeof allItems === 'function' ? allItems() : []).filter((i) => i && i.name && !i.owned).slice(0, 600).sort((x, y) => x.name.localeCompare(y.name));
      fields = `<input class="dke-q" placeholder="🔍 دوّر…"><select data-f="id" size="7" class="dke-items">${items.map((i) => `<option value="${esc(i.id)}"${i.id === a.id ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select>`;
    }
    else if (a.t === 'url') fields = `<input data-f="u" value="${esc(a.u || '')}" placeholder="https://… أو steam://…" dir="ltr">`;
    else if (a.t === 'open') fields = `<div class="dke-rec"><input data-f="p" value="${esc(a.p || '')}" placeholder="C:\\…" dir="ltr"><button type="button" class="btn ghost sm" data-pickp>📂</button></div>`;
    else if (a.t === 'pc') fields = `<select data-f="a">${opt(PC, a.a)}</select>`;
    else if (a.t === 'appmute') fields = `<input data-f="name" value="${esc(a.name || '')}" placeholder="مثلاً discord أو spotify"><p class="hint">اسم البرنامج (أو جزء منه). الزر يكتمه ويرجّع صوته.</p>`;
    else if (a.t === 'page') fields = `<select data-f="to">${D.pages.map((p) => `<option value="${esc(p.id)}"${p.id === a.to ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
    side.innerHTML = `
      <div class="dke-prev" style="--c:${esc(b.color)}"><span class="ic">${b.img ? `<img src="${esc(b.img)}" alt="">` : esc(b.icon || '•')}</span><span class="lb">${esc(b.label)}</span></div>
      <label>الاسم<input data-b="label" value="${esc(b.label)}" maxlength="40"></label>
      <label>الأيقونة<div class="dke-rec"><input data-b="icon" value="${esc(b.icon)}" maxlength="16" class="dke-emo"><button type="button" class="btn ghost sm" data-img>🖼️ صورة</button>${b.img ? '<button type="button" class="btn ghost sm" data-noimg>✕ شيل الصورة</button>' : ''}</div></label>
      <div class="dke-emos">${EMOJI.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>
      <label>اللون<div class="dke-colors">${COLORS.map((c) => `<button type="button" data-col="${c}" style="background:${c}"${c === b.color ? ' class="on"' : ''}></button>`).join('')}<input type="color" data-b="color" value="${esc(/^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#3a4152')}"></div></label>
      <label>وش يسوي<select data-t>${opt(ACTS, a.t)}</select></label>
      <div class="dke-fields">${fields}</div>
      <div class="dke-row"><button type="button" class="btn ghost sm" data-test>▶ جرّبه الحين</button><button type="button" class="btn ghost sm" data-dup>⧉ نسخة</button><button type="button" class="btn ghost sm danger" data-del>🗑 احذف</button></div>`;
  }

  function onInput(e) {
    const b = btn(); if (!b) return;
    const t = e.target;
    if (t.dataset.b) { b[t.dataset.b] = t.value; if (t.dataset.b === 'icon' && t.value) b.img = ''; refreshTile(b); save(); }
    else if (t.dataset.f) { b.act = { ...(b.act || {}), [t.dataset.f]: t.value }; if (t.dataset.f === 'id') { const it = allItems().find((i) => i.id === t.value); b.act.name = it?.name || ''; if (it && !b.img) { const src = [it.icon, it.image, it.target].find((x) => x && !/^(https?|data|steam|com\.epicgames):/i.test(x)); if (src) api.deckImg?.(String(src).replace(/^file:\/\/\/?/, '')).then((u) => { if (u && !b.img) { b.img = u; refreshTile(b); save(); } }); } if (!b.label || b.label === 'زر جديد') { b.label = it?.name || b.label; $('[data-b=label]', dlg).value = b.label; refreshTile(b); } } save(); }
    else if (t.hasAttribute('data-t')) { b.act = { t: t.value, ...(t.value === 'media' ? { k: 'playpause' } : t.value === 'pc' ? { a: 'lock' } : t.value === 'page' ? { to: D.pages[0].id } : {}) }; save(); drawSide(); }
    else if (t.classList.contains('dke-q')) { const q = t.value.trim().toLowerCase(); for (const o of $('.dke-items', dlg).options) o.hidden = q && !o.textContent.toLowerCase().includes(q); }
    else if (t.classList.contains('dke-pname')) { page().name = t.value.slice(0, 24) || 'صفحة'; $(`.dke-pg[data-pg="${pg}"]`, dlg).textContent = page().name; save(); }
    else if (t.classList.contains('dke-cols')) { D.cols = Number(t.value) || 4; $('.dke-grid', dlg).style.setProperty('--cols', D.cols); save(); }
  }
  function refreshTile(b) {
    const el = $(`.dke-b[data-id="${b.id}"]`, dlg); if (el) { el.style.setProperty('--c', b.color); el.querySelector('.ic').innerHTML = b.img ? `<img src="${esc(b.img)}" alt="">` : esc(b.icon || '•'); el.querySelector('.lb').textContent = b.label; }
    const pv = $('.dke-prev', dlg); if (pv) { pv.style.setProperty('--c', b.color); pv.querySelector('.ic').innerHTML = b.img ? `<img src="${esc(b.img)}" alt="">` : esc(b.icon || '•'); pv.querySelector('.lb').textContent = b.label; }
  }

  async function onClick(e) {
    const t = e.target.closest('button'); if (!t || !dlg.contains(t)) return;
    const b = btn();
    if (t.dataset.pg) { pg = Number(t.dataset.pg); sel = null; draw(); }
    else if (t.hasAttribute('data-addpg')) { D.pages.push({ id: 'p' + uid(), name: 'صفحة ' + (D.pages.length + 1), btns: [] }); pg = D.pages.length - 1; sel = null; save(); draw(); }
    else if (t.hasAttribute('data-delpg')) { if (D.pages.length < 2) { window.toast?.('لازم تبقى صفحة وحدة على الأقل'); return; } if (!confirm(`أحذف صفحة «${page().name}» بكل أزرارها؟`)) return; D.pages.splice(pg, 1); pg = 0; sel = null; save(); draw(); }
    else if (t.classList.contains('dke-b')) {
      if (t.hasAttribute('data-addb')) { const nb = { id: uid(), icon: '⭐', label: 'زر جديد', color: '#3a4152', img: '', act: { t: 'media', k: 'playpause' } }; page().btns.push(nb); sel = nb.id; save(); draw(); return; }
      sel = t.dataset.id; dlg.querySelectorAll('.dke-b').forEach((x) => x.classList.toggle('sel', x === t)); drawSide();
    }
    else if (t.dataset.emo && b) { b.icon = t.dataset.emo; b.img = ''; $('[data-b=icon]', dlg).value = b.icon; refreshTile(b); save(); drawSide(); }
    else if (t.dataset.col && b) { b.color = t.dataset.col; refreshTile(b); save(); dlg.querySelectorAll('[data-col]').forEach((x) => x.classList.toggle('on', x === t)); }
    else if (t.hasAttribute('data-img') && b) { const u = await api.deckImg?.(); if (u) { b.img = u; refreshTile(b); save(); drawSide(); } }
    else if (t.hasAttribute('data-noimg') && b) { b.img = ''; refreshTile(b); save(); drawSide(); }
    else if (t.hasAttribute('data-pickp') && b) { const p = await api.pickFile?.('any'); if (p) { b.act = { ...b.act, p }; $('[data-f=p]', dlg).value = p; save(); } }
    else if (t.hasAttribute('data-rec') && b) recordKeys(t);
    else if (t.hasAttribute('data-del') && b) { page().btns = page().btns.filter((x) => x.id !== b.id); sel = null; save(); draw(); }
    else if (t.hasAttribute('data-dup') && b) { const c = JSON.parse(JSON.stringify(b)); c.id = uid(); const i = page().btns.indexOf(b); page().btns.splice(i + 1, 0, c); sel = c.id; save(); draw(); }
    else if (t.hasAttribute('data-test') && b) { clearTimeout(saveT); const r = await api.deckSet?.(D); if (r?.ok) D = r.deck; const x = await api.deckTest?.(b.id).catch(() => null); window.toast?.(x?.msg || (x?.ok ? '✓ اشتغل' : '✕ ما اشتغل')); }
    else if (t.hasAttribute('data-reset')) { if (!confirm('أرجّع الأزرار الافتراضية؟ بتروح أزرارك.')) return; const r = await api.deckSet?.('reset'); if (r?.ok) { D = r.deck; pg = 0; sel = null; draw(); } }
    else if (t.hasAttribute('data-close')) dlg.close();
  }

  function recordKeys(btnEl) {
    const inp = $('[data-f=k]', dlg); btnEl.textContent = '⌨️ اضغط الاختصار…'; btnEl.classList.add('primary');
    const names = { Control: 'ctrl', Shift: 'shift', Alt: 'alt', Meta: 'win', ' ': 'space', Enter: 'enter', Escape: 'esc', Backspace: 'back', Tab: 'tab', Delete: 'del', Insert: 'ins', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', PrintScreen: 'prtsc', CapsLock: 'caps', Pause: 'pause', ContextMenu: 'menu' };
    const codeKey = (e) => { if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase(); if (/^Digit\d$/.test(e.code)) return e.code.slice(5); if (/^Numpad\d$/.test(e.code)) return 'num' + e.code.slice(6); if (/^F\d+$/.test(e.code)) return e.code.toLowerCase(); return ({ Minus: 'minus', Equal: 'plus', Comma: 'comma', Period: 'period', Slash: 'slash', Backquote: 'backtick', BracketLeft: 'lbracket', BracketRight: 'rbracket', Backslash: 'backslash', Semicolon: 'semicolon', Quote: 'quote' })[e.code] || names[e.key] || ''; };
    const onKey = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; // wait for the main key
      const k = codeKey(e); if (!k) return;
      const combo = [e.ctrlKey && 'ctrl', e.shiftKey && 'shift', e.altKey && 'alt', e.metaKey && 'win', k].filter(Boolean).join('+');
      inp.value = combo; inp.dispatchEvent(new Event('input', { bubbles: true }));
      done();
    };
    const done = () => { window.removeEventListener('keydown', onKey, true); btnEl.textContent = '⏺ سجّل الاختصار'; btnEl.classList.remove('primary'); };
    window.addEventListener('keydown', onKey, true);
    setTimeout(done, 8000);
  }

  // drag to reorder
  let dragId = null;
  function onDrag(e) {
    const el = e.target.closest?.('.dke-b[data-id]');
    if (e.type === 'dragstart' && el) { dragId = el.dataset.id; e.dataTransfer.effectAllowed = 'move'; el.classList.add('drag'); }
    else if (e.type === 'dragover' && el && dragId) { e.preventDefault(); }
    else if (e.type === 'drop' && el && dragId && el.dataset.id !== dragId) {
      e.preventDefault(); const list = page().btns, from = list.findIndex((b) => b.id === dragId), to = list.findIndex((b) => b.id === el.dataset.id);
      const [m] = list.splice(from, 1); list.splice(to, 0, m); dragId = null; save(); draw();
    } else if (e.type === 'dragend') { dragId = null; dlg.querySelectorAll('.drag').forEach((x) => x.classList.remove('drag')); }
  }

  async function open() {
    D = JSON.parse(JSON.stringify(await api.deckGet?.() || { cols: 4, pages: [{ id: 'p1', name: 'عام', btns: [] }] }));
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'deckEditor';
      dlg.innerHTML = `
        <div class="dke-head"><h2>🎛️ ستريم ديك</h2><p class="hint">الأزرار اللي تطلع في جوالك أو الآيباد (تبويب «🎛️ ستريم ديك»). أي تغيير ينحفظ ويوصل الجوال لحاله.</p></div>
        <div class="dke-bar"><div class="dke-pages"></div></div>
        <div class="dke-bar2"><label>اسم الصفحة <input class="dke-pname" maxlength="24"></label><button type="button" class="btn ghost sm" data-delpg>🗑 احذف الصفحة</button>
          <label>عدد الأعمدة <select class="dke-cols">${[3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}">${n}</option>`).join('')}</select></label></div>
        <div class="dke-main"><div class="dke-grid"></div><div class="dke-side"></div></div>
        <div class="actions"><button type="button" class="btn ghost" data-reset>↺ الأزرار الافتراضية</button><button type="button" class="btn primary" data-close>تم</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener('click', onClick);
      dlg.addEventListener('input', onInput); dlg.addEventListener('change', onInput);
      ['dragstart', 'dragover', 'drop', 'dragend'].forEach((ev) => dlg.addEventListener(ev, onDrag));
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    }
    pg = 0; sel = null; draw(); dlg.showModal();
  }

  const CSS = `
  #deckEditor{width:min(1100px,94vw);max-height:92vh;padding:22px;overflow:auto}
  #deckEditor .dke-head h2{margin:0 0 4px}
  .dke-bar{display:flex;gap:8px;margin:14px 0 8px;flex-wrap:wrap}.dke-pages{display:flex;gap:6px;flex-wrap:wrap}
  .dke-pg{padding:7px 14px;border-radius:999px;border:1px solid var(--line,#333);background:transparent;color:inherit;cursor:pointer;font:inherit;font-weight:700}.dke-pg.on{background:var(--accent,#e8c26a);color:#1a1408;border-color:transparent}.dke-pg.add{opacity:.75;border-style:dashed}
  .dke-bar2{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.dke-bar2 label{display:flex;gap:8px;align-items:center;margin:0}.dke-bar2 input{width:180px}
  .dke-main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;align-items:start}
  .dke-grid{display:grid;grid-template-columns:repeat(var(--cols,4),1fr);gap:10px;padding:14px;border-radius:18px;background:#0b0d12;border:1px solid #ffffff12}
  .dke-b,.dke-prev{position:relative;aspect-ratio:1;border:0;border-radius:16px;color:#fff;cursor:pointer;padding:0;overflow:hidden;font:inherit;background:radial-gradient(120% 90% at 30% 15%,color-mix(in srgb,var(--c) 78%,#fff 22%),var(--c) 55%,color-mix(in srgb,var(--c) 70%,#000 30%));box-shadow:0 6px 16px -8px #000,inset 0 1px 0 #ffffff30;transition:transform .12s,outline-color .15s;outline:3px solid transparent;outline-offset:2px}
  .dke-b:hover{transform:translateY(-2px)}.dke-b.sel{outline-color:var(--accent,#e8c26a)}.dke-b.drag{opacity:.4}
  .dke-b .ic,.dke-prev .ic{position:absolute;inset:0 0 26% 0;display:grid;place-items:center;font-size:34px;filter:drop-shadow(0 3px 6px #0006)}.dke-b .ic img,.dke-prev .ic img{width:58%;height:58%;object-fit:contain}
  .dke-b .lb,.dke-prev .lb{position:absolute;left:6%;right:6%;bottom:8%;font-size:12px;font-weight:700;text-align:center;line-height:1.2;max-height:2.4em;overflow:hidden;text-shadow:0 1px 3px #0008}
  .dke-b.add{background:transparent;border:2px dashed #ffffff30;color:#ffffff90;font-size:30px;box-shadow:none}
  .dke-side{position:sticky;top:0;display:flex;flex-direction:column;gap:10px;background:#ffffff06;border:1px solid #ffffff10;border-radius:16px;padding:14px}
  .dke-side label{display:flex;flex-direction:column;gap:6px;margin:0;font-weight:600}
  .dke-prev{width:110px;align-self:center;cursor:default}
  .dke-rec{display:flex;gap:6px;align-items:center}.dke-rec input{flex:1}.dke-emo{max-width:90px;font-size:20px;text-align:center}
  .dke-emos{display:flex;flex-wrap:wrap;gap:4px}.dke-emos button{width:32px;height:32px;border-radius:8px;border:0;background:#ffffff0d;cursor:pointer;font-size:17px}.dke-emos button:hover{background:#ffffff20}
  .dke-colors{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dke-colors button{width:26px;height:26px;border-radius:50%;border:2px solid #ffffff25;cursor:pointer}.dke-colors button.on{border-color:#fff;transform:scale(1.15)}.dke-colors input[type=color]{width:34px;height:28px;padding:0;border:0;background:none}
  .dke-items{width:100%}.dke-row{display:flex;gap:6px;flex-wrap:wrap}.dke-row .danger{color:#ff8a8a}
  .dke-fields{display:flex;flex-direction:column;gap:6px}
  @media (max-width:860px){.dke-main{grid-template-columns:1fr}.dke-side{position:static}}`;

  window.DeckEditor = { open };
})();
