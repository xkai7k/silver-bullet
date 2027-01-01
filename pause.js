// Dates follow the language (set here because this file loads first): an Arabic locale becomes the English one, same calendar and options
window.LOC = (loc) => ((typeof data !== 'undefined' && data?.settings?.lang) === 'en' ? String(loc).replace(/^ar(-SA)?/, 'en-GB') : loc);
window.DTF = (loc, opts) => { const c = {}; return { format: (d) => { const l = window.LOC(loc); return (c[l] ||= new Intl.DateTimeFormat(l, opts)).format(d); } }; };
// Full pause ("إيقاف كامل") while you play. Loaded first, so every part of the app follows it.
//  - game: a game started (from here, or any full-screen game in front). Everything stops: timers, drawing,
//    animations, videos, background tunes, the controller and the keyboard. It stays stopped even if you come back
//    into the app during the game. It comes back by itself when the game closes, or hold Esc (or B / ○ on the pad)
//    for 3 seconds inside the app.
//  - watch: a video full screen inside the app: only the rest of the app rests (the video's own timers keep going).
(() => {
  let mode = '', seeing = false; // (seeing: something is open to watch, in its usual place: nothing looks different, but what isn't seen rests)
  window.SB_PAUSED = () => mode || (seeing ? 'watch' : '');

  // ---- every repeating timer skips its turn while a game is on (the few that must keep going are marked keepAwake) ----
  const _setInterval = window.setInterval.bind(window);
  window.setInterval = (fn, ms, ...a) => (typeof fn !== 'function' ? _setInterval(fn, ms, ...a)
    : _setInterval(() => { if (mode === 'game' && !fn.keepAwake) return; if (fn.rests && asleep()) { missed.add(fn); return; } fn(...a); }, ms));
  window.keepAwake = (fn) => { fn.keepAwake = true; return fn; };
  // ---- minimised, or by the clock: the timers that only tidy what you see (marked restsAway) wait, and take their turn the moment the window is back.
  // Songs, reminders, the phone, downloads and the looking for new games aren't marked: they go on. A video open here, "watch with me" or a part out in
  // its own window: nothing waits
  const missed = new Set(), asleep = () => !!document.body?.classList.contains('win-away') && !seeing && mode !== 'watch' && !window.Party?.on && !window.wvOff && !window.POP?.any?.() && document.getElementById('webWrap')?.hidden !== false;
  window.restsAway = (fn) => { fn.rests = true; return fn; };
  const back = () => { if (!missed.size || asleep() || mode === 'game') return; const l = [...missed]; missed.clear(); for (const f of l) try { f(); } catch {} };
  window.addEventListener('DOMContentLoaded', () => new MutationObserver(back).observe(document.body, { attributes: true, attributeFilter: ['class'] }));

  // ---- the curtain you see if you open the app during a game ----
  let veil = null;
  function showVeil(on) {
    if (on && !veil) {
      veil = document.createElement('div');
      veil.id = 'pauseVeil';
      veil.innerHTML = `<div class="pv-card"><div class="pv-ico">⏸</div>
        <b>البرنامج موقّف وأنت تلعب</b>
        <span>عشان اللعبة تاخذ كل قوة الجهاز. يرجع لحاله أول ما تقفل اللعبة.</span>
        <small>تبيه يرجع الحين؟ اضغط <kbd>Esc</kbd> مطوّل ٣ ثواني (أو زر الرجوع في اليد)</small>
        <div class="pv-bar"><i></i></div></div>
        <button type="button" class="pv-songs"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/></svg><span><b>الأغاني</b><small dir="auto"></small></span></button>`;
      // your songs, in their own window (a process of its own): the app stays stopped and the game keeps the PC
      veil.querySelector('.pv-songs').onclick = () => { pv.log?.('songs opened from the pause screen'); document.getElementById('soloBtn')?.click(); };
      // the last things you watched: they play here (on your other screen, say) and the rest of the app stays stopped
      const late = document.createElement('div'); late.className = 'pv-late'; late.hidden = true; veil.querySelector('.pv-card').after(late); window.Lately?.wire(late, () => pv.log?.('watching opened from the pause screen'));
      document.body.appendChild(veil);
    }
    if (veil) { veil.hidden = !on; if (on) { songName(); lateNow(); } }
  }
  const lateNow = () => { const box = veil?.querySelector('.pv-late'); if (!box) return; const l = window.Lately?.list() || [], h = l.length ? '<b>كمّل متابعة</b><div>' + window.Lately.html(l) + '</div>' : ''; if (box._h === h) return; box._h = h; box.innerHTML = h; box.hidden = !h; if (h) window.wireImages?.(box); };
  const bar = () => veil?.querySelector('.pv-bar i');
  const songName = () => { const s = veil?.querySelector('.pv-songs small'); if (!s) return; let c = null; try { c = window.Tunes?.state?.()?.cur; } catch {} const t = c ? [c.t, c.a].filter(Boolean).join(' · ') : 'تفتح قوائمك والبرنامج يبقى موقّف'; if (s.textContent !== t) s.textContent = t; };
  setInterval(window.keepAwake(() => { if (veil && !veil.hidden && !document.hidden) { songName(); lateNow(); } }), 2000);

  // ---- videos on the page (your own background video…) stop, and start again after ----
  const stopped = new Set();
  function videos(play) {
    if (!play) { document.querySelectorAll('video').forEach((v) => { if (!v.paused) { stopped.add(v); try { v.pause(); } catch {} } }); return; }
    for (const v of stopped) if (v.isConnected) v.play().catch(() => {});
    stopped.clear();
  }

  // ---- after the game: a small card with how long you played and what the batteries did ----
  let session = null;
  const batNow = () => { try { return Object.fromEntries((window.Pad?.list?.() || []).filter((d) => d.battery != null).map((d) => [d.name, d.battery])); } catch { return {}; } };
  async function summary() {
    const s = session; session = null; if (!s) return;
    const min = Math.round((Date.now() - s.at) / 60000); if (min < 2) { toast?.('⚡ رجع البرنامج'); return; }
    await window.Pad?.refresh?.(true).catch?.(() => {});
    const now = batNow();
    const h = min >= 60 ? `${Math.floor(min / 60)} ساعة${min % 60 ? ` و${min % 60} دقيقة` : ''}` : `${cnt(min, 'دقيقة')}`;
    const bats = Object.keys(s.bat).filter((k) => now[k] != null).map((k) => `🔋 ${k}: ${s.bat[k]}% ← ${now[k]}%`);
    let el = document.getElementById('gameSum'); if (!el) { el = document.createElement('div'); el.id = 'gameSum'; document.body.appendChild(el); }
    el.innerHTML = `<b>🎮 خلصت اللعب</b><div>⏱ لعبت ${h}</div>${bats.map((x) => `<div>${x.replace(/[<>&]/g, '')}</div>`).join('')}`;
    el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 12000); el.onclick = () => el.classList.remove('show');
    pv.log?.(`game summary: ${min} min; ${bats.join(', ')}`);
  }
  function apply(next, why) {
    if (next === mode) return;
    const was = mode; mode = next;
    document.body.classList.toggle('sb-rest', !!next);
    document.body.classList.toggle('sb-rest-watch', next === 'watch');
    showVeil(next === 'game');
    holdCancel();
    if (next === 'game') {
      pv.log?.(`pause on${why ? ' (' + why + ')' : ''}`);
      session ||= { at: Date.now(), bat: batNow() };
      try { window.Music?.pauseForApp?.(); } catch {}
      try { typeof spDockSync === 'function' && spDockSync(false); } catch {} // Spotify docked in its page steps aside
      videos(false);
      document.querySelectorAll('dialog[open]').forEach((d) => { if (!d.classList.contains('keep-open')) try { d.close(); } catch {} });
      setTimeout(() => { if (mode === 'game') pv.freeMemory?.(); }, 4000); // the game is loading: give memory back
    } else if (next === 'watch') {
      setTimeout(() => { if (mode) pv.freeMemory?.(); }, 4000);
    } else if (was) {
      if (was === 'game') { pv.log?.(`pause off${why ? ' (' + why + ')' : ''}`); videos(true); if (/closed/.test(why || '')) summary(); else toast?.('⚡ رجع البرنامج'); }
      else if (was === 'watch' && /closed/.test(why || '')) summary();
      // waking up: draw the page again calmly, once the window is idle
      const redraw = () => { try { if (typeof renderPage === 'function' && currentPageId) renderPage(); else if (typeof render === 'function') render(); } catch {} };
      (window.requestIdleCallback || setTimeout)(redraw, { timeout: 800 });
    }
  }
  let gameOn = false;
  window.Rest = { set: apply, get: () => mode, game: () => gameOn };
  window.addEventListener('DOMContentLoaded', () => {
    // A game started while you watch something here (on a second screen): the video keeps playing at full speed and only
    // the rest of the app rests. Close the video and the full pause takes over.
    const webOpen = () => { const w = document.getElementById('webWrap') || window.POP?.q('#webWrap'); return (!!w && (!w.hidden || w.classList.contains('wv-off'))) || !!window.Series?.isOpen?.(); }; // (wv-off: the video is out in its own small window)
    const settle = (why) => {
      if (gameOn && webOpen()) { pv.restWeb?.(true); apply('watch', why || 'game + video'); }
      else if (gameOn) { pv.restWeb?.(false); apply('game', why); }
      else if (mode === 'game' || (mode === 'watch' && !document.body.classList.contains('wv-full'))) apply('', why);
    };
    pv.onRest?.((m, why) => { gameOn = m === 'game'; if (gameOn && !session) session = { at: Date.now(), bat: batNow() }; settle(why); });
    const ww = document.getElementById('webWrap');
    // a site open in the app: everything behind it (moving scenery, blur, animations) stops drawing, so moving the mouse
    // over the video or its bar (which makes the player redraw) doesn't make it stutter
    const pl = document.getElementById('player'); let seeT = 0;
    const webOn = () => { // (and a file from this PC: the same)
      const on = (!!ww && !ww.hidden) || (!!pl && !pl.hidden); document.body.classList.toggle('web-on', on); clearTimeout(seeT);
      if (!on) { if (seeing) { seeing = false; pv.restSee?.(false); } return; }
      if (!seeing) seeT = setTimeout(() => { seeing = true; pv.restSee?.(true); pv.freeMemory?.(); }, 6000); };
    if (pl) new MutationObserver(() => { webOn(); if (gameOn) settle('video ' + (webOpen() ? 'opened' : 'closed')); }).observe(pl, { attributes: true, attributeFilter: ['hidden'] });
    if (ww) { new MutationObserver(webOn).observe(ww, { attributes: true, attributeFilter: ['hidden'] }); webOn(); }
    if (ww) new MutationObserver(() => { if (gameOn) settle('video ' + (webOpen() ? 'opened' : 'closed')); }).observe(ww, { attributes: true, attributeFilter: ['hidden', 'class'] });
    pv.restGet?.().then((m) => { if (m) { gameOn = true; settle('already on'); } }).catch(() => {});
    // watching full screen inside the app: the rest of the app rests
    new MutationObserver(() => {
      const full = document.body.classList.contains('wv-full');
      if (full && !mode) apply('watch', 'full-screen video');
      else if (!full && mode === 'watch' && !gameOn) apply('', 'video done');
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  });

  // ---- hold Esc (or the pad's back button) 3 seconds: back now ----
  let holdT = null, holdAt = 0, raf = 0;
  function holdStart() {
    if (holdT || mode !== 'game') return;
    holdAt = performance.now();
    holdT = setTimeout(() => { holdT = null; holdCancel(); pv.restWake?.(); apply('', 'esc held'); }, 3000);
    const step = () => { if (!holdT) return; const b = bar(); if (b) b.style.width = Math.min(100, ((performance.now() - holdAt) / 3000) * 100) + '%'; raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function holdCancel() { clearTimeout(holdT); holdT = null; cancelAnimationFrame(raf); const b = bar(); if (b) b.style.width = '0'; }
  window.PauseHold = { start: holdStart, cancel: holdCancel };
  // while paused, the keyboard does nothing else in the app
  window.addEventListener('keydown', (e) => {
    if (mode !== 'game') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === 'Escape' && !e.repeat) holdStart();
  }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Escape') holdCancel(); if (mode === 'game') { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  window.addEventListener('blur', holdCancel);
})();
