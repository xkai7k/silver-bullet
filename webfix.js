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
  const norm = (x) => String(x || '').replace(/[أإآ]/g, 'ا').replace(/ه(?=\s|$)/g, 'ة').replace(/\s+/g, ' ').trim();
  const epIn = (x) => { const m = /(?:الحلقة|حلقة|episode|ep)\s*[-_.]?\s*(\d{1,4})/i.exec(norm(x)); return m ? +m[1] : 0; };
  const hrefText = (a) => { let h = ''; try { h = decodeURIComponent(a.href); } catch { h = a.href; } return h.replace(/[-_/]+/g, ' '); };
  window.__sbNext = async () => {
    const here = location.href.split('#')[0];
    const links = [...document.querySelectorAll('a[href]')].filter((a) => a.host === location.host && a.href.split('#')[0] !== here);
    // 1) the site's own "next episode" button
    const own = links.find((a) => /(الحلقة التالية|next episode|episode suivant|التالي)/i.test(norm(a.textContent + ' ' + (a.title || '') + ' ' + (a.getAttribute('aria-label') || ''))) && !/(السابق|previous|prev)/i.test(norm(a.textContent)));
    if (own) return own.href;
    // 2) episode n+1 in the list of episodes
    let hereText = ''; try { hereText = decodeURIComponent(here).replace(/[-_/]+/g, ' '); } catch {}
    const cur = epIn(document.title) || epIn(hereText);
    if (cur) {
      const next = links.find((a) => epIn(a.textContent) === cur + 1 && epIn(hrefText(a)) === cur + 1) || links.find((a) => epIn(a.textContent) === cur + 1);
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
})();
