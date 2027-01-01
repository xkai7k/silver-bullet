// Watching costs as little as it can, and the last things you watched are one press away.
//  - while a site or a file plays, the rest of the app rests: its polling, its pictures in memory, its moving background, the temperature readings
//  - a video left paused is let go (its page is the big part: often more than half a gigabyte). Its place is kept, and one press brings it back
//  - the last three things you watched: in the watching bar, and on the screen you see while a game has the app stopped
(() => {
  const I = (d) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, CLOCK = I('<path d="M4.500 12a7.500 7.500 0 1 0 2.400-5.500M4.500 4.500V8.500h4M12 8v4.300l3 1.800"/>'), MOON = I('<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>');
  const ww = () => $('#webWrap'), game = () => window.SB_PAUSED?.() === 'game' || window.Rest?.game?.();
  const wvNow = () => $('#wvHost webview');

  // ---------- the last things you watched ----------
  // the same things as "continue watching" (what you took off that row stays off), newest first, without the one that's on
  function list(n = 3) {
    if (typeof data === 'undefined' || !data?.pages) return [];
    const off = data.homeHide?.resume || {}, hid = (k, at) => off[k] && (at || 0) <= off[k], ep = (i) => (i.lastUrl && isWeb(i.lastUrl) ? epOf(i.lastNote, i.lastUrl) : ''), on = openItem;
    const web = allItems().filter((i) => i !== on && isWeb(i.target) && !i.external && i.lastUrl && (i.lastTime > 10 || ep(i)) && !hid(i.id, i.lastOpened))
      .map((i) => ({ key: i.id, at: i.lastOpened || 0, name: niceName(i.name), img: i.noArt ? '' : itemPic(i), ep: ep(i) || (NOT_TITLE.test(i.lastNote || '') ? '' : i.lastNote || ''), t: i.lastTime, d: i.lastDuration }));
    const mine = (window.Series?.resumeList?.() || []).filter((r) => !hid('s:' + r.dir, r.p?.at))
      .map((r) => ({ key: 's:' + r.dir, at: r.p.at || 0, name: r.dir.split(/[\\/]/).pop(), img: window.Series.posterOf?.(r.dir), ep: window.Series.epName?.(r.file) || '', t: r.p.t, d: r.p.d }));
    return [...web, ...mine].sort((a, b) => b.at - a.at).slice(0, n);
  }
  const html = (l) => l.map((x) => resumeCard({ attrs: `data-late="${esc(x.key)}"`, name: x.name, img: x.img, ep: x.ep, t: x.t, d: x.d }).replace('draggable="true" data-row="resume"', 'role="button"')).join('');
  let busy = false;
  async function go(key) { // from one to the other: where you were is kept first, and the one you left is closed, so there's only ever one page to feed
    if (busy) return; busy = true;
    try {
      const was = openItem; if (was && wvNow()) { await lastVideoState(); save(); }
      if (window.Series?.isOpen?.()) window.Series.close();
      if (key.startsWith('s:')) { if (openItem) await closeWeb(); await window.Series?.resume(key.slice(2)); return; }
      const it = findItem(key)?.item; if (!it) return; it.lastOpened = Date.now(); save(); window.Music?.pauseForApp?.(); openWeb(it, true);
    } catch (e) { pv.log?.('lately: ' + e.message); } finally { busy = false; }
  }
  const wire = (box, before) => { const hit = (e) => { const c = e.target.closest('[data-late]'); if (!c || (e.type === 'keydown' && !['Enter', ' '].includes(e.key))) return; e.preventDefault(); e.stopPropagation(); before?.(); go(c.dataset.late); }; box.addEventListener('click', hit); box.addEventListener('keydown', hit); };

  // ---------- a paused video is let go ----------
  const WAIT = window.SB_NAP || [12 * 60000, 3 * 60000]; // (the second while a game is on: it needs the memory more)
  const TOUCH = `(() => { if (!window.__sbT) { window.__sbT = 1; for (const k of ['wheel', 'pointerdown', 'keydown', 'pointermove']) addEventListener(k, () => { window.__sbT = Date.now(); }, { passive: true, capture: true }); } return window.__sbT; })()`;
  let still = null;
  async function napLook() {
    const wv = wvNow(), item = openItem, v = window.__wvVideo;
    if (!wv || !item || window.wvOff || window.Party?.on || item._away === 'look' || !(item.lastTime > 30) || !v?.st || Date.now() - v.at > 15000) { still = null; return; }
    if (v.st.playing || still?.wc !== v.wcId || Math.abs(still.t - v.st.t) > 1) { still = { wc: v.wcId, t: v.st.t, at: Date.now() }; if (v.st.playing) still = null; return; }
    const need = game() ? WAIT[1] : WAIT[0]; const touched = await wv.executeJavaScript(TOUCH).catch(() => 0); // (reading the comments under it isn't leaving it)
    if (Date.now() - still.at < need || Date.now() - touched < need || openItem !== item || wvNow() !== wv) return;
    still = null; nap(item);
  }
  async function nap(item) {
    await wvFill?.leave(); await lastVideoState(); if (openItem !== item) return; save(); clearInterval(videoPoll); clearInterval(eyePoll); clearInterval(introPoll); clearWatchSleep(); window.__wvVideo = null;
    const host = $('#wvHost'), img = item.noArt ? '' : itemPic(item), d = host.ownerDocument.createElement('button'); d.type = 'button'; d.id = 'wvNap';
    d.innerHTML = `${img ? `<img src="${esc(toImageUrl(img))}" alt="">` : ''}<span class="nap-i">${MOON}</span><b dir="auto">${esc(niceName(item.name))}</b><small>${esc(epOf(item.lastNote, item.lastUrl) || '')}</small><span>نوّمتها لأنك موقّفها من فترة، عشان ما تاخذ من جهازك</span><em>كمّل من <bdi>${fmtClock(item.lastTime)}</bdi></em>`;
    d.onclick = () => { if (openItem === item) openWeb(item, true); };
    ww().classList.remove('wv-clean', 'wv-peek'); host.innerHTML = ''; host.append(d); pv.log?.(`watching: "${item.name}" paused for long, let go at ${Math.round(item.lastTime)}`); setTimeout(() => pv.freeMemory?.(), 500);
  }
  setInterval(() => napLook().catch(() => {}), window.SB_NAP ? 500 : 10000);

  // ---------- the button in the watching bar ----------
  window.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('#webWrap .webbar'), party = bar?.querySelector('#wvParty'); if (!party) return;
    const b = document.createElement('button'); b.className = 'btn ghost'; b.id = 'wvLate'; b.title = 'آخر ٣ أشياء تابعتها: تنتقل بينها ومكانك محفوظ'; b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = CLOCK + '<span>آخر ما تابعت</span>'; party.before(b);
    const box = document.createElement('div'); box.id = 'wvLateBox'; box.hidden = true; bar.append(box);
    let t = 0; const show = (on) => { clearTimeout(t); if (on) { window.Watch?.closeMenu?.(); const l = list(); box.innerHTML = l.length ? html(l) : '<p>ما فيه شي ثاني تابعته للحين</p>'; wireImages?.(box); } box.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    b.onclick = () => show(box.hidden); wire(box, () => show(false));
    bar.addEventListener('pointerleave', () => { clearTimeout(t); if (!box.hidden) t = setTimeout(() => { if (!bar.matches(':hover')) show(false); }, 900); }); bar.addEventListener('pointerenter', () => clearTimeout(t));
    bar.addEventListener('click', (e) => { if (!box.hidden && !box.contains(e.target) && !b.contains(e.target)) show(false); });
    bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); show(false); b.focus(); } });
  });
  window.Lately = { list, html, wire, go };
})();
