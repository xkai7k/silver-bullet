// Small fixes put into the sites you open inside Silver Bullet (web tabs). Runs in the site's page.
//  - Episode buttons whose number got cut off by the site ("الحلـ…"): the whole label shows.
//  - Season buttons the site left without a number ("الموسم"): each one asks the site which season it is
//    (the same request the site makes when you click it) and gets its number, and the list is put in order.
//  - window.__sbNext(): the address of the next episode (the site's own "next" button, or episode n+1 in its list,
//    or episode 1 of the next season), for the app's "▶ الحلقة التالية" button.
(() => {
  if (window.__sbFix) return; window.__sbFix = 1;
  const css = document.createElement('style');
  css.textContent = 'episodetitle,[class*="pisode"] [class*="itle"]{overflow:visible!important;text-overflow:clip!important;max-width:none!important;width:auto!important}'
    + '.EpisodesList a,[class*="pisodes"] a{min-width:max-content!important}';
  (document.head || document.documentElement).appendChild(css);
  const ORD = ['', 'الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي-عشر', 'الثاني-عشر', 'الثالث-عشر', 'الرابع-عشر', 'الخامس-عشر', 'السادس-عشر', 'السابع-عشر', 'الثامن-عشر', 'التاسع-عشر', 'العشرون'];
  const numOf = (href) => {
    let u = ''; try { u = decodeURIComponent(href); } catch { return 0; }
    u = u.replace(/[أإآ]/g, 'ا');
    const m = /(?:الموسم|season)[-\s_]+([^/]+?)[-\s_]+(?:الحلقة|episode)/i.exec(u); if (!m) return 0;
    const w = m[1].replace(/\s+/g, '-'); if (/^\d+$/.test(w)) return +w;
    const i = ORD.indexOf(w); return i > 0 ? i : 0;
  };
  async function seasons() {
    const links = [...document.querySelectorAll('a[data-season]')].filter((a) => /^\s*(الموسم|season)\s*$/i.test(a.textContent));
    if (!links.length) return;
    const pid = (/post_id:\s*'?(\d+)/.exec([...document.scripts].map((s) => s.textContent).join(' ')) || [])[1];
    if (!pid) return;
    const url = (typeof window.AjaxtURL === 'string' ? window.AjaxtURL : '/wp-content/themes/weegy/Ajaxt/') + 'Single/Episodes.php';
    const cacheK = 'sbSeasons:' + pid; let cache = {}; try { cache = JSON.parse(localStorage.getItem(cacheK) || '{}'); } catch {}
    window.__sbSeasonLinks = links; window.__sbAjax = { url, pid };
    await Promise.all(links.map(async (a) => {
      const id = a.dataset.season; let n = cache[id];
      if (!n) {
        try {
          const h = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: 'season=' + encodeURIComponent(id) + '&post_id=' + pid })).text();
          const m = /href="([^"]+)"/.exec(h); n = m ? numOf(m[1]) : 0; if (n) cache[id] = n;
        } catch {}
      }
      if (n) { a.textContent = 'الموسم ' + n; a.dataset.sbn = n; }
    }));
    try { localStorage.setItem(cacheK, JSON.stringify(cache)); } catch {}
    const ul = links[0].closest('ul');
    if (ul && links.every((a) => /\d/.test(a.textContent))) [...ul.children].sort((x, y) => (+(x.textContent.match(/\d+/) || [0])[0]) - (+(y.textContent.match(/\d+/) || [0])[0])).forEach((li) => ul.appendChild(li));
  }
  let seasonsDone = null;
  const startSeasons = () => { seasonsDone = seasons().catch(() => {}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startSeasons); else startSeasons();

  // ---- the next episode ----
  const digits = (x) => String(x || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); // ٦ → 6
  const norm = (x) => digits(x).replace(/[أإآ]/g, 'ا').replace(/ه(?=\s|$)/g, 'ة').replace(/\s+/g, ' ').trim();
  const epIn = (x) => { const m = /(?:s\d{1,3}\s*[-_.]?\s*e|الحلقة|حلقة|episode|\bep)\s*[-_.]?\s*(\d{1,4})/i.exec(norm(x)); return m ? +m[1] : 0; };
  const hrefText = (a) => { let h = ''; try { h = decodeURIComponent(a.href); } catch { h = a.href; } return digits(h).replace(/[-_/]+/g, ' '); };
  // the show an address belongs to: its path (and query) without the season/episode part and without numbers, so
  // "مسلسل-friends-الموسم-4-الحلقة-6" and "…-الحلقة-7" match, and "مسلسل-lost-…" from a sidebar doesn't
  const showKey = (href) => {
    let u; try { u = new URL(href, location.href); } catch { return ''; }
    let t = ''; try { t = decodeURIComponent(u.pathname + u.search); } catch { t = u.pathname + u.search; }
    return norm(t).toLowerCase().replace(/(?:s\d{1,3}\s*e\d{1,4})|(?:الموسم|موسم|season|الحلقة|حلقة|episode|\bep)[-\s_=]*[\w\u0600-\u06ff]*?(?:[-\s_]+(?:عشر|و?العشرون|و?العشرين))?(?=[-_/&?]|$)/gi, '')
      .replace(/\d+/g, '').replace(/[^a-z\u0621-\u064a]+/g, '');
  };
  window.__sbKit = { epIn, showKey, hrefText }; // used by the phone/iPad player (main.js PEEK_JS)
  window.__sbNext = async () => {
    const here = location.href.split('#')[0];
    const links = [...document.querySelectorAll('a[href]')].filter((a) => a.host === location.host && a.href.split('#')[0] !== here);
    const myShow = showKey(here);
    const sameShow = (a) => !!myShow && showKey(a.href) === myShow;
    let hereText = ''; try { hereText = digits(decodeURIComponent(here)).replace(/[-_/]+/g, ' '); } catch {}
    const cur = epIn(document.title) || epIn(hereText);
    if (!cur && !numOf(here)) return null; // not an episode (a movie, a list): "next page" / "next article" isn't a next episode
    const EP_WORD = /(الحلقة|حلقة|episode|\bep\b|capitulo|épisode|episodio)/i;
    const txt = (a) => norm(a.textContent + ' ' + (a.title || '') + ' ' + (a.getAttribute('aria-label') || ''));
    const NEXT_RE = /(التالية|التاليه|الجايه|القادمة|القادمه|next\b|siguiente|pr[oó]ximo|suivant|prossimo|下一|次の|다음)/i;
    const PREV_RE = /(السابق|السابقة|السابقه|previous|\bprev\b|anterior|pr[eé]c[eé]dent|이전)/i;
    // 0) an explicit rel="next" link (many sites set one)
    const rel = [...document.querySelectorAll('a[rel~="next" i][href]')].find((a) => a.host === location.host && a.href.split('#')[0] !== here && sameShow(a)); // (on blogs it's the next post, often another show)
    if (rel) return rel.href;
    // 1) the site's own "next" button, in any language
    const own = links.find((a) => NEXT_RE.test(txt(a)) && !PREV_RE.test(txt(a)) && sameShow(a)) // the same show's next one,
      || links.find((a) => NEXT_RE.test(txt(a)) && !PREV_RE.test(txt(a)) && EP_WORD.test(txt(a))); // or a button that says "next episode"
    if (own) return own.href;
    // 2) episode n+1 in the list — by the number in the link text OR in its address
    if (cur) {
      const mine = links.filter(sameShow); // this show's own episodes; other shows' episodes in a sidebar never count
      const pool = mine.length ? mine : links; // (a site whose addresses don't follow the show: its whole page)
      const next = pool.find((a) => epIn(a.textContent) === cur + 1 && epIn(hrefText(a)) === cur + 1)
        || pool.find((a) => epIn(a.textContent) === cur + 1)
        || pool.find((a) => epIn(hrefText(a)) === cur + 1);
      if (next) return next.href;
    }
    // 3) the last episode of a season: episode 1 of the next season
    if (seasonsDone) await seasonsDone;
    const ajax = window.__sbAjax, seas = window.__sbSeasonLinks || [...document.querySelectorAll('a[data-season]')];
    const sNow = numOf(here) || +(document.querySelector('li.active > a[data-season]')?.dataset.sbn || 0);
    const nextSeason = sNow && seas.find((a) => +a.dataset.sbn === sNow + 1);
    if (nextSeason && ajax?.pid) {
      try {
        const h = await (await fetch(ajax.url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: 'season=' + encodeURIComponent(nextSeason.dataset.season) + '&post_id=' + ajax.pid })).text();
        const doc = new DOMParser().parseFromString(h, 'text/html');
        const eps = [...doc.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), n: epIn(a.textContent) })).filter((x) => x.n).sort((a, b) => a.n - b.n);
        if (eps.length) return new URL(eps[0].href, location.href).href;
      } catch {}
    }
    return null;
  };
  // ---- auto-play after the app moves to the next episode: scroll to the player and start it ----
  // The app calls this (with a real user-gesture) right after it loads the next episode, so the video
  // starts on its own instead of making you scroll down and press play. Retries a few times while the
  // page/player finishes loading. Only plays what's already on the page; never changes servers.
  window.__sbAutoplay = () => {
    let tries = 0, moved = false, pressed = false, stop = false;
    const off = (e) => { if (e.isTrusted) stop = true; };
    for (const ev of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(ev, off, { capture: true, passive: true, once: true }); // you took over: leave the page alone
    const go = () => {
      if (stop) return;
      tries++;
      try {
        const v = [...document.querySelectorAll('video')].find((x) => x.getBoundingClientRect().width > 200);
        const frame = [...document.querySelectorAll('iframe[allowfullscreen],iframe[src*="embed"],iframe[src*="player"]')].find((x) => x.getBoundingClientRect().width > 200);
        const target = v || frame || document.querySelector('#player,.player,[class*="player"]');
        if (target && !moved && (v || frame || tries > 2)) { moved = true; target.scrollIntoView({ block: 'center' }); } // once: scrolling again and again made the page jump
        if (v && !v.paused) return;
        if (v) { try { v.play(); } catch (e) {} }
        // the site's own play button, pressed once, and only when the player is on this page (a player in a frame is started by the app)
        if (!frame && !pressed && tries > 1) {
          const mid = window.innerWidth / 2;
          const btn = [...document.querySelectorAll('.vjs-big-play-button,.jw-icon-display,.plyr__control--overlaid,button[class*="play" i],[class~="play" i]')]
            .find((b) => { const r = b.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 && b.offsetParent && r.left <= mid && r.right >= mid && r.top < window.innerHeight && r.bottom > 0; });
          if (btn) { pressed = true; btn.click(); }
        }
      } catch (e) {}
      if (tries < 6) setTimeout(go, 1200);
    };
    go();
  };
  // ---- ✓ on the episodes you already finished (the app hands the list in window.__sbWatched) ----
  const key = (u) => String(u || '').split('#')[0].split('?')[0].replace(/\/+$/, '');
  css.textContent += 'a.sbSeen{opacity:.6}a.sbSeen::after{content:" ✓";color:#4ade80;font-weight:700}';
  window.__sbMark = () => {
    const seen = new Set((window.__sbWatched || []).map(key)); if (!seen.size) return;
    for (const a of document.querySelectorAll('a[href]')) if (!a.classList.contains('sbSeen') && seen.has(key(a.href)) && epIn(a.textContent + ' ' + hrefText(a))) a.classList.add('sbSeen');
  };
  let markT = 0;
  new MutationObserver((ms) => { // only when links were added (an episode list loading), not the player redrawing
    if (!window.__sbWatched || markT || !ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.tagName === 'A' || n.getElementsByTagName('a').length)))) return;
    markT = setTimeout(() => { markT = 0; window.__sbMark(); }, 1500);
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.__sbMark();
  // Download / watch servers on another site ("تحميل من voe.sx"…) open in a new window, which the app blocks
  // (that's how most pop-up ads come). A real button you clicked opens right here in the same tab instead.
  const AD = /(doubleclick|googlesyndication|popads|popcash|propellerads|exoclick|exosrv|juicyads|adsterra|a-ads|hilltopads|adcash|onclickads|clickadu|trafficjunky|mgid|revcontent|taboola|outbrain|adnxs|monetag|highperformanceformat|bidgear|yllix)\./i;
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented) return;
    const href = a.href; let u; try { u = new URL(href); } catch { return; }
    if (!/^https?:$/.test(u.protocol) || u.host === location.host || AD.test(u.host)) return;
    if (a.target !== '_blank' && !a.hasAttribute('target')) return; // a normal link already opens here
    const r = a.getBoundingClientRect();
    if (r.width * r.height > innerWidth * innerHeight * 0.5 || !(a.textContent.trim() || a.querySelector('img'))) return; // an invisible full-page ad layer, not a button
    e.preventDefault(); e.stopPropagation();
    location.href = href;
  }, true);

  // ---- remember the video server you settle on, and reopen it next time ----
  // These sites list several servers; some carry a cut copy, some the full one. The app can't tell which is
  // which (that's inside the video) — but it remembers the server you actually stay and watch on, and clicks
  // it again on the next episode, so you don't land back on the cut one. If it can't find it, it does nothing.
  (() => {
    const site = location.hostname.replace(/^www\./, '');
    const KEY = 'sbSrv:' + site;
    // the host of the main video embed on the page right now (biggest cross-site, non-ad iframe)
    const playerHost = () => {
      let best = null, area = 0;
      for (const f of document.querySelectorAll('iframe[src]')) {
        let h = ''; try { h = new URL(f.src).hostname.replace(/^www\./, ''); } catch { continue; }
        if (!h || h === site || h.endsWith('.' + site) || AD.test(h)) continue;
        const r = f.getBoundingClientRect(); const a = r.width * r.height;
        if (a > area) { area = a; best = h; }
      }
      return best;
    };
    // record: the server that stays the player for ~25 s (you stuck with it → it's the copy you wanted)
    let steadyHost = null, steadySince = 0;
    setInterval(() => {
      const h = playerHost();
      if (!h) { steadyHost = null; return; }
      if (h !== steadyHost) { steadyHost = h; steadySince = Date.now(); return; }
      if (Date.now() - steadySince > 25000) { try { if (localStorage.getItem(KEY) !== h) localStorage.setItem(KEY, h); } catch {} }
    }, 4000);
    // reopen: as soon as the server buttons are on the page (not seconds later, over an episode that already started),
    // and never after you touched the page yourself: the server you pick is the one that stays.
    let mine = false, tries = 0, waits = 0;
    const touched = (e) => { if (e.isTrusted) mine = true; };
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'keydown']) document.addEventListener(ev, touched, { capture: true, passive: true });
    const findBtn = (want) => {
      const base = want.split('.').slice(-2).join('.');
      const KS = ['data-src', 'data-watch', 'data-embed', 'data-link', 'data-url', 'data-frame', 'onclick'];
      for (const el of document.querySelectorAll(KS.map((k) => '[' + k + ']').join())) {
        if (/^(IFRAME|IMG|SCRIPT|VIDEO|SOURCE)$/.test(el.tagName)) continue;
        if (!KS.some((k) => (el.getAttribute(k) || '').includes(base))) continue;
        const r = el.getBoundingClientRect(); if (r.width >= 8 && r.height >= 8 && el.offsetParent) return el;
      }
      return null;
    };
    const reopen = () => {
      let want = ''; try { want = localStorage.getItem(KEY) || ''; } catch {}
      if (!want || mine || playerHost() === want || ++waits > 30) return;
      const el = document.readyState === 'loading' ? null : findBtn(want);
      if (el && tries < 2) { tries++; try { el.click(); } catch (e) {} setTimeout(reopen, 1500); return; } // (the site's own script may not be listening yet: looked at once more)
      if (!el) setTimeout(reopen, 250);
    };
    reopen();
  })();
})();
