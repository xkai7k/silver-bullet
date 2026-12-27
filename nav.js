// Game detail screen, arrow-key / controller navigation.
(() => {
  // ---------- Game detail ----------
  const det = document.createElement('section');
  det.id = 'detail'; det.hidden = true;
  document.body.appendChild(det);
  let detItem = null;

  window.openDetail = function openDetail(item) {
    if (detItem === item && !det.hidden) return; // clicked again while it's open: don't rebuild the whole screen
    detItem = item;
    const f = findItem(item.id);
    const a = avgRating(item), m = playMinutes(item);
    const art = item.hero || item.image;
    const accT = typeof accHours === 'function' ? accHours(item) : '';
    const meta = [item.platformLabel, m ? `⏱ ${fmtTime(m)}${accT ? ` (${accT})` : ''}` : 'ما لعبتها للحين', a !== null ? `★ ${a.toFixed(1)}` : ''].filter(Boolean);
    det.innerHTML = `
      <div class="d-bg"${art ? ` style="background-image:url('${esc(toImageUrl(art))}')"` : ''}></div>
      <div class="d-shade"></div>
      <div class="d-top">
        <button class="btn ghost" data-act="back">→ رجوع</button>
        <div class="spacer"></div>
        ${padLayoutOk(item) ? '<button class="btn ghost" data-act="layout" id="dLayout" title="ترتيب أزرار اليد في هاللعبة">🎮 الأزرار…</button>' : ''}
        <button class="btn ghost" data-act="rate" title="تقييم">★ تقييم</button>
        <button class="btn ghost" data-act="card" title="بطاقة تقييم تنزلها انستا أو إكس">📤 شارك التقييم</button>
        <button class="btn ghost" data-act="edit" title="إعدادات اللعبة">⚙</button>
      </div>
      <div class="d-body">
        ${coverHtml(item, 'd-cover')}
        <div class="d-info">
          <div class="d-page">${f ? pageIcon(f.page) : ''} ${esc(f?.page.name || '')}</div>
          <h1>${esc(item.name)}</h1>
          <div class="d-meta">${meta.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
          ${item.ratings && Object.keys(item.ratings).length ? `<div class="d-ratings">${Object.entries(item.ratings).map(([k, v]) => `
            <div class="d-rate"><span>${esc(k)}</span><i style="--v:${v * 10}%"></i><b>${v}</b></div>`).join('')}</div>` : ''}
          ${item.ratingNote ? `<p class="d-note">“${esc(item.ratingNote)}”</p>` : ''}
          <p class="d-about" id="dAbout"></p>
          <button class="btn primary d-play" data-act="play">${isKept(item) ? `📦 رجّعها وجهّزها (${torHuman(item.keep.full)})` : goneRetro(item) ? '⬇️ حمّلها من ريترو' : item.owned && !item.target ? '🛒 مو مثبتة: افتح صفحتها' : '▶ تشغيل'}</button>
          ${item.owned && !item.target ? '' : `<div class="d-mods" id="dMods" tabindex="0">
            <b>🧩 مودات وتعريب</b><span>اسحب هنا أي تعريب أو تكستشر باك أو مود (ملف أو مجلد أو zip)، وأحطه في مكانه الصح لحالي.</span>
            <div class="dm-acts"><button class="btn ghost sm" data-mod="file">📄 اختر ملف</button><button class="btn ghost sm" data-mod="dir">📁 اختر مجلد</button></div>
          </div>`}
          <div class="d-trophies" id="dTrophies"></div>
          <div class="d-shots" id="dShots"></div>
        </div>
      </div>`;
    wireImages(det);
    det.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const act = b.dataset.act;
        if (act === 'back') closeDetail();
        else if (act === 'play') { closeDetail(); launchItem(item); }
        else if (act === 'rate') openRater(item.id);
        else if (act === 'card') window.RateCard?.open(item);
        else if (act === 'edit') openEditor(item.id);
        else if (act === 'layout') flipLayout(item, b);
        else if (act === 'music') window.Music?.itemMenu({ preventDefault() {}, clientX: b.getBoundingClientRect().left, clientY: b.getBoundingClientRect().bottom + 6 }, item);
      };
    });
    // mods: drop or pick, then it's put where this game / emulator reads it
    const dm = det.querySelector('#dMods');
    if (dm) {
      const install = async (src) => {
        dm.classList.add('busy'); dm.querySelector('span').textContent = 'أحطه في مكانه…';
        const r = (await safeFile(src)) ? await installMods(item, [src]) : { ok: false, msg: 'ما ركّبته' };
        dm.classList.remove('busy'); dm.classList.toggle('ok', !!r.ok); dm.classList.toggle('bad', !r.ok);
        dm.querySelector('span').textContent = (r.ok ? '✓ ' : '✗ ') + r.msg;
      };
      dm.ondragover = (e) => { e.preventDefault(); e.stopPropagation(); dm.classList.add('over'); };
      dm.ondragleave = () => dm.classList.remove('over');
      dm.ondrop = async (e) => { e.preventDefault(); e.stopPropagation(); dm.classList.remove('over'); for (const f of e.dataTransfer.files) { const p = pv.pathForFile(f); if (p) await install(p); } };
      dm.querySelectorAll('[data-mod]').forEach((b) => b.onclick = async (e) => { e.stopPropagation(); const p = b.dataset.mod === 'dir' ? await pv.pickDir() : await pv.pickFile(); if (p) install(p); });
    }
    if (padLayoutOk(item)) drawLayout(item, det.querySelector('#dLayout'));
    det.hidden = false;
    window.Shots?.renderInto(item, det.querySelector('#dShots'));
    fillInfo(item);
    requestAnimationFrame(() => det.classList.add('show'));
    window.Music?.hoverItem(item);
    det.querySelector('.d-play').focus();
  };
  // 🎮 buttons per game (Nintendo consoles): "نينتندو" = A on the right like a real Nintendo pad, "عادي" = the letter on your pad
  // is the one the game gets (A at the bottom). Remembered for this game and set every time it starts.
  const NIN = ['nes', 'snes', 'gb', 'gbc', 'gba', 'nds', 'switch', 'wiiu'];
  function padLayoutOk(item) { return inElectron && !!item.rom && NIN.includes(item.console) && !!pv.padLayout; }
  const LAYOUT_TXT = { nintendo: '🎮 أزرار نينتندو (A يمين)', xbox: '🎮 أزرار عادية (A تحت)' };
  async function drawLayout(item, b) { if (!b) return; const l = await pv.padLayout(item.rom).catch(() => 'nintendo'); b.textContent = LAYOUT_TXT[l] || LAYOUT_TXT.nintendo; b.dataset.layout = l; }
  async function flipLayout(item, b) {
    const next = b.dataset.layout === 'xbox' ? 'nintendo' : 'xbox';
    await pv.padLayout(item.rom, next).catch(() => null);
    await drawLayout(item, b);
    toast(next === 'xbox' ? '🎮 هاللعبة: الحرف اللي على يدك هو اللي ينضغط (A تحت)' : '🎮 هاللعبة: زي يد نينتندو (A يمين، B تحت)', 4500);
  }
  // What the game is about + your hardest trophies (kept for a day)
  async function fillInfo(item) {
    const fresh = item.info && Date.now() - (item.info.at || 0) < 86400000;
    const draw = (info) => {
      if (detItem !== item) return;
      const a = det.querySelector('#dAbout'), t = det.querySelector('#dTrophies');
      if (a) a.innerHTML = info.desc ? `${esc(info.desc)}${info.genres?.length ? `<span class="d-tags">${info.genres.map((g) => `<i>${esc(g)}</i>`).join('')}${info.dev ? `<i>${esc(info.dev)}${info.year ? ' • ' + esc(info.year) : ''}</i>` : ''}</span>` : ''}` : '';
      if (t) t.innerHTML = info.trophies?.length ? `<h3>🏆 أصعب إنجازاتك <small>${esc(info.trophyCount || '')}</small></h3><div class="tro-row">${info.trophies.map((x) => `
          <div class="tro" title="${esc(x.desc)}"><img src="${esc(x.icon)}" alt=""><b>${esc(x.name)}</b><small>${x.pct !== null ? `${x.pct.toFixed(1)}% من اللاعبين` : ''}</small></div>`).join('')}</div>`
        : info.trophyNote ? `<p class="hint">🏆 ${esc(info.trophyNote)}</p>` : '';
    };
    if (item.info) draw(item.info);
    if (fresh || !inElectron) return;
    const info = await pv.gameInfo({ target: item.target, name: item.name }).catch(() => null);
    if (!info) return;
    item.info = { ...info, at: Date.now() }; save();
    draw(item.info);
  }
  window.closeDetail = function closeDetail() {
    if (det.hidden) return;
    det.classList.remove('show');
    window.Music?.leaveItems();
    setTimeout(() => { det.hidden = true; det.innerHTML = ''; }, 220);
    const back = detItem && view.querySelector(`.tile[data-item="${detItem.id}"]`);
    detItem = null;
    back?.focus();
  };
  // Refresh the detail screen after rating / editing
  const refreshDetail = () => { if (!det.hidden && detItem) openDetail(detItem); };
  document.addEventListener('close', (e) => { if (e.target.tagName === 'DIALOG') setTimeout(refreshDetail, 50); }, true);

  // ---------- Spatial navigation ----------
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight + 400; };
  // the top bar and the dock are reachable with the pad too (menu, ratings, help, Spotify, themes)
  const bars = () => [...document.querySelectorAll('.topbar button, .topbar .bchip, #dock button')].filter((b) => !b.hidden && b.offsetParent !== null && visible(b));
  function candidates() {
    if (!det.hidden) return [...det.querySelectorAll('[data-act], #dMods button')];
    if (!currentPageId) return [...view.querySelectorAll('#openFocused, .mini, .recent, .resume, .pin, [data-pin]'), ...bars()].filter(visible);
    return [...view.querySelectorAll('.w-big, .w-more .resume, .show, .chip, .tile, .pod, .ranklist li, .cal-cell[data-day], .cd, [data-cal], .seg button, .tabs button, .tn button, .tn-row, .tn-q input'), ...bars()].filter(visible);
  }
  // inside a window (settings, the controller center, help…): every button, box and list in it
  const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea, a[href], summary, [tabindex]:not([tabindex="-1"])';
  const inside = (root) => [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null && !el.closest('[hidden]') && el.getBoundingClientRect().width > 0);
  function step(el, dir) { // a slider or a list moves with left / right
    if (el.type === 'range') { const st = +el.step || 1; el.value = +el.value + (dir === 'right' ? st : -st) * (document.dir === 'rtl' ? -1 : 1); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    if (el.tagName === 'SELECT') { const n = el.options.length; if (!n) return false; el.selectedIndex = (el.selectedIndex + ((dir === 'right') === (document.dir !== 'rtl') ? 1 : -1) + n) % n; el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    return false;
  }
  function press(el) {
    if (!el) return;
    if (el.tagName === 'SELECT') return step(el, document.dir === 'rtl' ? 'left' : 'right');
    if (el.tagName === 'INPUT' && !/checkbox|radio|button|submit|color|file/.test(el.type) || el.tagName === 'TEXTAREA') { el.focus(); el.select?.(); return; }
    el.click();
  }
  function move(dir, only) {
    const list = only || candidates();
    if (!list.length) return false;
    const cur = list.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) { focusEl(list.find((x) => x.classList.contains('tile') || x.classList.contains('mini') || x.classList.contains('d-play')) || list[0]); return true; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      const ok = dir === 'right' ? dx > 8 : dir === 'left' ? dx < -8 : dir === 'down' ? dy > 8 : dy < -8;
      if (!ok) continue;
      const main = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy);
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      const score = main + side * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) { focusEl(best); return true; }
    return false;
  }
  function focusEl(el) {
    if (!el.hasAttribute('tabindex') && !/BUTTON|A|INPUT/.test(el.tagName)) el.setAttribute('tabindex', '0');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  // ---------- Actions shared by keyboard and controller ----------
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  const anyDialog = () => document.querySelector('dialog[open]');
  function act(a, src) {
    // the controller center and the bluetooth window show the live pad on a diagram, so the pad must NOT navigate or close them — only touch/keyboard does
    if (src === 'pad' && document.querySelector('#padCenter[open], #btCenter[open]')) return;
    if (window.Series?.isOpen()) { if (a === 'back') Series.close(); return; }
    if (document.body.classList.contains('afk')) return; // first touch just wakes the screen
    if (window.Shots?.isOpen()) return Shots.navigate(a);
    if (anyDialog()) {
      const d = anyDialog();
      if (a === 'back') { if (typing()) document.activeElement.blur(); else d.close(); return; }
      const list = inside(d);
      if (a === 'ok') { if (list.includes(document.activeElement)) press(document.activeElement); else if (list[0]) focusEl(list[0]); return; }
      if ((a === 'left' || a === 'right') && list.includes(document.activeElement) && step(document.activeElement, a)) return;
      if (['up', 'down', 'left', 'right'].includes(a)) { if (!list.includes(document.activeElement)) { if (list[0]) focusEl(list[0]); } else move(a, list); }
      return;
    }
    if (!ctx.hidden) { if (a === 'back') hideCtx(); return; }
    if (document.body.classList.contains('drawer-open')) {
      if (a === 'back' || a === 'menu') return closeDrawer();
      const items = [...document.querySelectorAll('#drawerNav button, #drawerClose')].filter((b) => b.offsetParent !== null);
      if (!items.includes(document.activeElement)) { if (['up', 'down', 'left', 'right', 'ok'].includes(a)) focusEl(items.find((b) => b.dataset.nav) || items[0]); return; }
      if (a === 'ok') return document.activeElement.click();
      if (['up', 'down', 'left', 'right'].includes(a) && !move(a, items) && (a === 'up' || a === 'down')) { // past the end: wrap around
        const i = items.indexOf(document.activeElement); focusEl(items[(i + (a === 'down' ? 1 : -1) + items.length) % items.length]);
      }
      return;
    }
    if (!$('#webWrap').hidden) { if (a === 'back') closeWeb(); return; }
    const onHome = !currentPageId && det.hidden;
    const inStrip = onHome && !candidates().includes(document.activeElement);
    switch (a) {
      case 'left': case 'right':
        if (inStrip) setHomeFocus(homeFocus + ((a === 'right') === (document.dir !== 'rtl') ? 1 : -1)); else move(a);
        break;
      case 'down':
        move('down');
        break;
      case 'up':
        if (onHome && !move('up')) { document.activeElement?.blur(); }
        else if (!onHome) move('up');
        break;
      case 'ok':
        if (inStrip) goPage(data.pages[homeFocus].id);
        else document.activeElement?.click();
        break;
      case 'back':
        if (!det.hidden) closeDetail();
        else if (currentPageId) goHome();
        break;
      case 'menu': openDrawer(); setTimeout(() => document.querySelector('#drawerNav button.on, #drawerNav button')?.focus(), 50); break;
      case 'prevTheme': case 'nextTheme': {
        const i = THEMES.findIndex((t) => t.id === data.theme);
        const t = THEMES[(i + (a === 'nextTheme' ? 1 : -1) + THEMES.length) % THEMES.length];
        setTheme(t.id); toast(`ثيم ${t.name}`); break;
      }
      case 'music': if (typeof spKey === 'function') spKey('playpause'); break;
      case 'home': closeDetail(); goHome(); break;
    }
  }
  window.navAct = act;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') { e.preventDefault(); if (typeof wvFill === 'function' && !$('#webWrap').hidden) wvFill(); else pv.fullscreen(); return; }
    if (e.key === 'Escape' && document.body.classList.contains('wv-full') && typeof wvFill === 'function') { e.preventDefault(); wvFill(false); return; }
    if (typing() && e.key !== 'Escape') return;
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'back', Backspace: 'back', Enter: 'ok' };
    let a = map[e.key];
    if (!a && window.controls) {
      const k = controls().keys;
      a = Object.keys(k).find((x) => k[x] && k[x].toLowerCase() === e.key.toLowerCase());
      if (a && (e.ctrlKey || e.altKey || e.metaKey)) a = null;
    }
    if (!a) return;
    if (anyDialog() && a !== 'back') return; // in a window the keyboard keeps its own behaviour (Tab, arrows, Enter); the pad moves through it
    if (a === 'back' && e.key === 'Backspace' && anyDialog()) return;
    e.preventDefault();
    act(a);
  });

  // ---------- Game controller (Xbox / PlayStation pads) ----------
  const DIRS = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const btnMap = () => {
    const m = { ...DIRS };
    const p = window.controls ? controls().pad : { ok: 0, back: 1, music: 2, prevTheme: 4, nextTheme: 5, menu: 9 };
    for (const [a, i] of Object.entries(p)) if (i !== null && i !== undefined && i !== '') m[i] = a;
    return m;
  };
  const held = {};
  let padSeen = false;
  let pauseHeld = false;
  function poll() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    // the app is paused for a game: the pad does nothing here, except holding "back" 3 seconds to bring it back
    if (window.SB_PAUSED?.() === 'game') {
      const backBtn = (window.controls ? controls().pad.back : 1) ?? 1;
      const down = document.hasFocus() && pads.some((p) => p.buttons[backBtn]?.pressed);
      if (down && !pauseHeld) window.PauseHold?.start(); else if (!down && pauseHeld) window.PauseHold?.cancel();
      pauseHeld = down; for (const k in held) delete held[k];
      setTimeout(poll, document.hasFocus() && pads.length ? 100 : 1000);
      return;
    }
    pauseHeld = false;
    if (pads.length && document.hasFocus()) {
      if (!padSeen) { padSeen = true; pv.log('gamepad: ' + pads[0].id); }
      const now = performance.now();
      const pressed = {};
      const BTN = btnMap();
      for (const pad of pads) {
        pad.buttons.forEach((b, i) => { if (b.pressed && BTN[i]) pressed[BTN[i]] = true; });
        const [lx, ly] = pad.axes;
        if (lx < -0.6) pressed.left = true; if (lx > 0.6) pressed.right = true;
        if (ly < -0.6) pressed.up = true; if (ly > 0.6) pressed.down = true;
      }
      for (const a of new Set([...Object.keys(pressed), ...Object.keys(held)])) {
        if (pressed[a]) {
          const h = held[a];
          const repeatable = ['left', 'right', 'up', 'down'].includes(a);
          if (!h) { held[a] = { t: now, last: now }; act(a, 'pad'); }
          else if (repeatable && now - h.t > 420 && now - h.last > 130) { h.last = now; act(a, 'pad'); }
        } else delete held[a];
      }
    }
    // a pad in hand and the app in front: every frame; otherwise a few times a second (no pad, or a game in front: nothing to do)
    if (pads.length && document.hasFocus() && !window.SB_PAUSED?.()) requestAnimationFrame(poll); else setTimeout(poll, pads.length ? 250 : 800);
  }
  window.addEventListener('gamepadconnected', () => { padSeen = false; });
  // Mouse side buttons
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 3 && e.button !== 4) return;
    const m = window.controls ? controls().mouse : { side1: 'back', side2: 'ok' };
    const a = e.button === 3 ? m.side1 : m.side2;
    if (a) { e.preventDefault(); act(a); }
  });
  requestAnimationFrame(poll);
})();
