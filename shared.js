// The small things every window of the app uses (the main page, and the songs' own window: solo.js): text, menus, messages, what you listen with.
// Loaded before app.js. `data`, `save` and `pv` come from the page that loads it.
// counting the way it's said: لعبة وحدة، لعبتين، 3 ألعاب، 11 لعبة
const COUNT = { مرة: ['مرة وحدة', 'مرتين', 'مرات'], أغنية: ['أغنية وحدة', 'أغنيتين', 'أغاني'], لعبة: ['لعبة وحدة', 'لعبتين', 'ألعاب'], لقطة: ['لقطة وحدة', 'لقطتين', 'لقطات'], موعد: ['موعد واحد', 'موعدين', 'مواعيد'], مود: ['مود واحد', 'مودين', 'مودات'], عنصر: ['عنصر واحد', 'عنصرين', 'عناصر'], يوم: ['يوم', 'يومين', 'أيام'], دقيقة: ['دقيقة', 'دقيقتين', 'دقايق'], مصدر: ['مصدر واحد', 'مصدرين', 'مصادر'], صورة: ['صورة وحدة', 'صورتين', 'صور'], مقطع: ['مقطع واحد', 'مقطعين', 'مقاطع'], ملف: ['ملف واحد', 'ملفين', 'ملفات'], حلقة: ['حلقة وحدة', 'حلقتين', 'حلقات'], شي: ['شي واحد', 'شيين', 'أشياء'] };
const cnt = (n, w) => { const f = COUNT[w], k = Math.abs(Number(n)) % 100; if (!f || !Number.isFinite(Number(n)) || window.I18n?.en?.()) return `${n} ${w}`; return Number(n) === 1 ? f[0] : Number(n) === 2 ? f[1] : k >= 3 && k <= 10 ? `${n} ${f[2]}` : `${n} ${w}`; };
const isWeb = (t) => /^https?:\/\//i.test(t || '');
const isDrivePath = (t) => /^[a-zA-Z]:[\\/]/.test(t || '') || (t || '').startsWith('\\\\');
const toImageUrl = (p) => !p ? '' : isDrivePath(p) ? 'file:///' + encodeURI(p.replace(/\\/g, '/')).replace(/#/g, '%23').replace(/\?/g, '%3F') : p; // a "#" in a file's name cut the address short: no picture
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtClock = (sec) => { sec = Math.floor(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s).padStart(2, '0')}`; };
const $ = (s) => document.querySelector(s) || window.POP?.q(s) || null; // (a part of the app can be out in a window of its own)
const rtl = () => document.dir === 'rtl' || document.documentElement.dir === 'rtl';
const ctx = $('#ctx');
// every line in a menu carries its little picture: its own (ic), the one written at its start, or the one that fits its words
const CTX_IC = [[/^تشغيل بمحاكي/, '🕹️'], [/^تشغيل|^فتح$|^افتح/, '▶️'], [/^عشوائي|^شفل/, '🔀'], [/^كرّر/, '🔁'], [/^ميكس/, '✨'], [/^فتح في المتصفح/, '🌐'], [/^فتح داخل/, '🖥️'], [/للطابور$/, '➕'], [/حدّثها/, '🔄'], [/الغلاف…|^حط غلاف|^البحث عن صورة/, '🖼️'], [/^شيل الغلاف|^إزالة الصورة/, '🚫'], [/^غيّر الاسم|^تعديل/, '✏️'], [/^رتّب/, '↕️'], [/المكرر$/, '🧹'], [/نسخة/, '📋'], [/^قدّمها/, '⬆️'], [/^احفظها/, '💾'], [/^قائمة جديدة/, '➕'], [/سنتي/, '🎁'], [/ينحسب/, '📈'], [/^شكل الصفحة/, '🎨'], [/^جودة الصوت/, '🎧'], [/^مميزات/, '🎛️'], [/^زر النافذة/, '⌨️'], [/^غيّر برنامج/, '🎵'], [/^قيّمها/, '⭐'], [/المفضلة$/, '❤️'], [/تثبيت|^شيله من المثبتة/, '📌'], [/للشريط العلوي/, '🔝'], [/^إضافة لمزاج/, '😌'], [/^تغيير التصنيف/, '🏷️'], [/^البدء من أول/, '⏮️'], [/^نقل|^انقلها/, '📂'], [/^إخفاء/, '🙈'], [/^رجّع|^تراجع/, '↩️'], [/^نافذة|^الكليب فوق/, '🪟'], [/^سكّر|^اطلع/, '❌'], [/^حذف|^شيل/, '🗑️'], [/^من /, '🎮']],
  CTX_MARK = { '→': '➡️', '←': '⬅️', '＋': '➕', '✓': '✅' };
function ctxParts(en) {
  const l = String(en.label), m = l.match(/^((?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D)+|[→←＋✓])\s+(.+)$/u);
  return { ic: en.ic ?? (m ? CTX_MARK[m[1]] || m[1] : (CTX_IC.find(([r]) => r.test(l)) || [])[1] || ''), text: m ? m[2] : l };
}
function showCtx(e, entries) {
  e.preventDefault(); { const d = window.POP?.doc(e) || document; if (ctx.ownerDocument !== d) d.body.append(ctx); }
  ctx.innerHTML = ''; const tips = new Map();
  const button = (en) => {
    const b = document.createElement('button'), { ic, text } = ctxParts(en), i = document.createElement('i'), s = document.createElement('span');
    i.textContent = ic; i.setAttribute('aria-hidden', 'true'); s.textContent = text; s.dir = 'auto'; b.append(i, s); if (en.count != null) { const n = document.createElement('small'); n.textContent = en.count; b.append(n); } { const t = tipFor(en, text); if (t) tips.set(b, t); }
    b.className = (en.danger ? 'danger ' : '') + (en.on ? 'on' : '');
    b.onclick = (ev) => { ev.stopPropagation(); if (!en.keepOpen) hideCtx(); en.run(); }; return b;
  };
  let line = false; // (a line only between two groups, never first, last or twice)
  for (const en of entries) {
    if (en.sec) { line = false; const h = document.createElement('h6'); h.textContent = en.sec; ctx.appendChild(h); continue; }
    if (en === '-') { line = !!ctx.childElementCount; continue; }
    if (line) { ctx.appendChild(document.createElement('hr')); line = false; }
    if (en.head) { const h = document.createElement('div'); h.className = 'ctx-head'; h.innerHTML = en.head; ctx.appendChild(h); continue; }
    if (en.tiles) { const t = document.createElement('div'); t.className = 'ctx-tiles'; t.append(...en.tiles.map(button)); ctx.appendChild(t); continue; }
    ctx.appendChild(button(en));
  }
  ctx.classList.toggle('bare', ![...ctx.querySelectorAll('button > i')].some((x) => x.textContent));
  ctxTips(ctx, tips); ctx.hidden = false; ctx.scrollTop = 0;
  const r = ctx.getBoundingClientRect();
  const V = ctx.ownerDocument.defaultView; ctx.style.left = Math.max(8, Math.min(e.clientX, V.innerWidth - r.width - 8)) + 'px';
  ctx.style.top = Math.max(8, Math.min(e.clientY, V.innerHeight - r.height - 8)) + 'px';
}
function hideCtx() { ctx.hidden = true; }
document.addEventListener('click', (e) => { if (!ctx.contains(e.target)) hideCtx(); });
const MUSIC = [
  { id: 'sb', name: 'أغاني Silver Bullet', kind: 'web', native: true, color: '#7c5cff', url: 'https://music.youtube.com/' }, // our own player (tunes.js)
  { id: 'spotify', name: 'Spotify', kind: 'app', color: '#1db954', match: 'Spotify', proc: 'spotify' },
  { id: 'apple', name: 'Apple Music', kind: 'app', color: '#fa2d48', match: 'AppleMusic|iTunes', proc: 'AppleMusic', find: /^(apple music|itunes)/i, get: 'ms-windows-store://search/?query=Apple%20Music' },
  { id: 'cider', name: 'Cider', kind: 'app', color: '#e0245e', match: 'Cider', proc: 'Cider', find: /^cider/i, get: 'https://cider.sh' },
  { id: 'soundcloud', name: 'SoundCloud', kind: 'web', color: '#ff5500', url: 'https://soundcloud.com/discover', search: 'https://soundcloud.com/search?q=', host: /(^|\.)soundcloud\.com$/ },
  { id: 'ytmusic', name: 'YouTube Music', kind: 'web', color: '#ff0033', url: 'https://music.youtube.com/', search: 'https://music.youtube.com/search?q=', host: /^music\.youtube\.com$/ },
  { id: 'youtube', name: 'YouTube', kind: 'web', color: '#cc0000', url: 'https://www.youtube.com/', search: 'https://www.youtube.com/results?search_query=', host: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { id: 'anghami', name: 'Anghami', kind: 'web', color: '#8d00f2', url: 'https://play.anghami.com/', search: 'https://play.anghami.com/search/', host: /(^|\.)anghami\.com$/ },
  { id: 'deezer', name: 'Deezer', kind: 'web', color: '#a238ff', url: 'https://www.deezer.com/', search: 'https://www.deezer.com/search/', host: /(^|\.)deezer\.com$/ },
  { id: 'tidal', name: 'TIDAL', kind: 'app', color: '#333', match: 'TIDAL', proc: 'TIDAL', find: /^tidal/i, get: 'https://tidal.com/download' },
  { id: 'amazon', name: 'Amazon Music', kind: 'app', color: '#0aa5b8', match: 'AmazonMusic|Amazon Music', proc: 'Amazon Music', find: /^amazon music/i, get: 'ms-windows-store://search/?query=Amazon%20Music' },
];
const musicDot = (m) => `<span class="mus-dot" style="--c:${esc(m.color || '#777')}"></span>`;
let toastTimer;
const toastEl = $('#toast');
// a window that closes gives the message back to the page, so it stays until its time is up
document.addEventListener('close', (e) => { if (e.target !== document && e.target.contains?.(toastEl)) { const up = toastEl.classList.contains('show'); document.body.append(toastEl); if (up) try { toastEl.showPopover(); } catch {} } }, true);
function toast(msg, ms = 2600, act) { // act: { label, run } puts a button in it ("تراجع")
  const t = toastEl;
  t.textContent = msg; t.classList.toggle('has-act', !!act);
  if (act) { const b = document.createElement('button'); b.className = 'btn primary sm'; b.textContent = act.label; b.onclick = () => { t.classList.remove('show', 'has-act'); act.run(); }; t.append(b); }
  // on top of everything, an open window included (it used to show behind it: you pressed something and saw nothing)
  const D_ = window.POP?.doc() || document, host = [...D_.querySelectorAll('dialog[open]')].pop() || D_.body; if (t.parentElement !== host) host.append(t); // inside the open window, or its button couldn't be pressed
  try { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch {}
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show', 'has-act'), ms);
}
function ytTrim(x) { return { v: String(x.v || ''), t: String(x.t || '').slice(0, 120), a: String(x.a || '').slice(0, 80), th: String(x.th || '') }; }
function ytDayKey(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function ytStat(c) {
  const st = (data.ytStats ||= { days: {}, songs: {}, artists: {} });
  const sec = Math.max(0, Math.min(1800, Number(c.sec) || 0)); if (sec < 20) return; // ignore quick skips
  const k = ytDayKey(); (st.days[k] ||= [0, 0]); st.days[k][0] += sec; st.days[k][1] += 1;
  const keys = Object.keys(st.days); if (keys.length > 420) keys.sort((a, b) => new Date(a) - new Date(b)).slice(0, keys.length - 420).forEach((x) => delete st.days[x]);
  if (c.v) { const sg = (st.songs[c.v] ||= { t: c.t, a: c.a, n: 0, sec: 0 }); sg.n++; sg.sec += sec; sg.t = c.t || sg.t; if (c.th) sg.th = c.th; sg.a = c.a || sg.a; }
  if (c.a) { const ar = (st.artists[c.a] ||= { n: 0, sec: 0 }); ar.n++; ar.sec += sec; }
  { const w = new Date(); w.setHours(0, 0, 0, 0); w.setDate(w.getDate() - w.getDay()); const k = ytDayKey(w), W = (st.wk ||= {})[k] ||= { sec: 0, n: 0, s: {} }; W.sec += sec; W.n++; if (c.v) { const x = (W.s[c.v] ||= { t: c.t, a: c.a, n: 0, sec: 0 }); x.n++; x.sec += sec; if (c.th) x.th = c.th; if (c.d) x.d = c.d; } // (week by week too, for the summary of the week: Sunday to Saturday, five of them kept)
    Object.keys(st.wk).sort((a, b) => new Date(b.replace(/-/g, '/')) - new Date(a.replace(/-/g, '/'))).slice(5).forEach((x) => delete st.wk[x]); }
  save();
}
