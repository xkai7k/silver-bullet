// The app's side of the songs' own window (solo.js): what it needs to open, how the app looks right now, and the button at the bottom left of the home page.
(() => {
  const B = document.body, H = document.documentElement;
  const look = () => ({ theme: B.dataset.theme || '', cls: [...B.classList].filter((c) => /^(lite|reduce-fx|no-blur|emoji|lang-|my-|d-)/.test(c)).join(' '), css: B.style.cssText, html: H.style.cssText, dir: H.dir, lang: H.lang });
  window.soloPack = () => JSON.parse(JSON.stringify({ settings: data.settings, user: data.user || null, theme: data.theme || '', tunes: data.tunes || {}, ytLists: data.ytLists || [], spLists: data.spLists || [], tunesYear: data.tunesYear || null, ytStats: data.ytStats || null, look: look() }));
  let t = 0, was = ''; const tell = () => { clearTimeout(t); t = setTimeout(() => { if (!window.Tunes?.away?.()) return; const l = look(), k = JSON.stringify(l); if (k !== was) { was = k; pv.soloCmd('look', l); } }, 250); };
  new MutationObserver(tell).observe(B, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] }); new MutationObserver(tell).observe(H, { attributes: true, attributeFilter: ['dir', 'lang'] });

  // straight to the songs, in their own window on the other screen
  const dock = document.createElement('div'); dock.id = 'dock'; dock.innerHTML = '<button type="button" id="soloBtn" title="الأغاني في نافذة لحالها، على الشاشة الثانية"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/></svg><span>الأغاني</span></button>'; B.append(dock);
  dock.firstChild.onclick = async () => { if (!inElectron) return goPage('music'); if (!window.Tunes.on()) { if (musicNow()) toast('حوّلتك لأغاني Silver Bullet'); await pickMusic({ id: 'sb' }); goHome(); } window.Tunes.openSolo(); };
})();
