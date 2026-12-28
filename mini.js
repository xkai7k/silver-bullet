// The small songs window: draws what the app tells it, and moves the time by itself in between (so the app has nothing extra to do)
const $ = (s) => document.querySelector(s), clock = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const EN = { back: 'Open the app', close: 'Close', shuffle: 'Shuffle', prev: 'Previous', pp: 'Play / pause', next: 'Next', repeat: 'Repeat', like: 'Like', fold: 'Hide at the edge' };
let S = null, at = 0, drag = false; const PLAY = '<svg viewBox="0 0 24 24" fill="1"><path d="M8 5v14l11-7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="1"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const pos = () => (S ? Math.min(S.dur || 1e9, S.pos + (S.on && !S.wait ? (Date.now() - at) / 1000 * (S.rate || 1) : 0)) : 0), [t0, t1] = document.querySelectorAll('#bar span'), seek = $('#bar input');
function time() { if (!S) return; const p = drag ? Number(seek.value) : pos(); seek.max = Math.max(1, S.dur || 1); if (!drag) seek.value = p; seek.style.setProperty('--v', (S.dur ? p / S.dur * 100 : 0) + '%'); t0.textContent = clock(p); t1.textContent = clock(S.dur); if (S.lines) { let l = ''; for (const x of S.lines) { if (x.at > p + .25) break; l = x.x; } if ($('#ly').textContent !== l) $('#ly').textContent = l; } else if ($('#ly').textContent) $('#ly').textContent = ''; }
mini.on((s) => {
  const was = S; S = s; at = Date.now(); const r = document.documentElement; for (const [k, v] of Object.entries(s.css || {})) r.style.setProperty(k, v); r.dir = s.rtl === false ? 'ltr' : 'rtl'; if (s.rtl === false && !EN.done) { EN.done = 1; document.querySelectorAll('[data-c]').forEach((b) => { b.title = EN[b.dataset.c] || b.title; }); $('#tab').title = 'Bring the song window back'; }
  $('#tx b').textContent = s.t || ''; $('#tx small').textContent = s.a || ''; document.title = s.t || 'Silver Bullet'; for (const a of document.querySelectorAll('#art, #bg, #tab img')) if (s.th && a.getAttribute('src') !== s.th) a.src = s.th;
  if (!was || was.on !== s.on) $('.pp').innerHTML = s.on ? PAUSE : PLAY; $('#like').classList.toggle('on', !!s.liked); $('#shuf').classList.toggle('on', !!s.shuffle); $('#rep').classList.toggle('on', !!s.rep); $('#rep sup').textContent = s.rep === 'one' ? '1' : '';
  r.classList.toggle('plain', !!s.plain); const vo = $('#vol input'); if (!vo.matches(':active')) vo.value = s.vol ?? 70; vo.style.setProperty('--v', vo.value + '%'); $('#vol small').textContent = s.next ? (s.rtl === false ? 'Next: ' : 'بعدها: ') + s.next : '';
  const k = JSON.stringify(s.q); if ($('#q').dataset.k !== k) { const q = $('#q'); q.dataset.k = k; q.textContent = ''; for (const x of s.q || []) { const b = document.createElement('button'), i = document.createElement('img'), w = document.createElement('span'), n = document.createElement('b'), m = document.createElement('small'); i.alt = ''; if (x.th) i.src = x.th; n.textContent = x.t; m.textContent = x.a; n.dir = m.dir = 'auto'; w.append(n, m); b.append(i, w); b.onclick = () => mini.send('play', x.i); q.append(b); } }
  time();
});
$('#bg').onload = () => $('#bg').classList.add('in'); $('#bg').onerror = () => $('#bg').classList.remove('in');
// ---------- folded to a tab, unfolded, dragged ----------
const R = document.documentElement; let since = 0;
mini.look((l) => { R.style.setProperty('--w', l.w + 'px'); R.style.setProperty('--h', l.h + 'px'); if (R.classList.contains('tab') && !l.tab) since = Date.now(); R.classList.toggle('l', (l.tab || l.side) === 'left'); R.classList.toggle('slide', l.moving); R.classList.toggle('tab', !!l.tab && !l.moving); });
// the arrow pressed twice: the second press lands on the window that just came out, and must not press anything in it
window.addEventListener('click', (e) => { if (Date.now() - since < 500) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
let from = null; const grab = (el) => {
  el.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('#win')) return; from = { x: e.screenX, y: e.screenY, far: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!from || from.far || Math.hypot(e.screenX - from.x, e.screenY - from.y) < 4) return; from.far = true; R.classList.add('drag'); mini.send('grab'); });
  const end = () => { if (!from) return; const far = from.far; from = null; R.classList.remove('drag'); if (far) { mini.send('drop'); el.dataset.far = '1'; setTimeout(() => { delete el.dataset.far; }, 60); } };
  el.addEventListener('pointerup', end); el.addEventListener('lostpointercapture', end);
};
grab($('#top')); grab($('#tab')); $('#tab').onclick = (e) => { if (!e.currentTarget.dataset.far) mini.send('unfold'); }; $('#top').ondblclick = (e) => { if (!e.target.closest('#win')) mini.send('corner'); };
document.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => mini.send(b.dataset.c)); seek.onpointerdown = () => { drag = true; }; seek.oninput = time; seek.onchange = () => { drag = false; if (S) { S.pos = Number(seek.value); at = Date.now(); } mini.send('seek', Number(seek.value)); };
window.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); mini.send('pp'); } else if (e.key === 'Escape') mini.send('close'); });
$('#vol input').oninput = (e) => { e.target.style.setProperty('--v', e.target.value + '%'); mini.send('vol', Number(e.target.value)); };
setInterval(() => { if (S?.on && !document.hidden) time(); }, 500);
// it came for a moment (with your key): it waits while the mouse is on it
document.documentElement.addEventListener('pointerenter', () => mini.send('over', true)); document.documentElement.addEventListener('pointerleave', () => mini.send('over', false));
