// Small fixes put into the sites you open inside Silver Bullet (web tabs). Runs in the site's page.
//  - Episode buttons whose number got cut off by the site ("الحلـ…"): the whole label shows.
//  - Season buttons the site left without a number ("الموسم"): each one asks the site which season it is
//    (the same request the site makes when you click it) and gets its number, and the list is put in order.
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
    await Promise.all(links.map(async (a) => {
      const id = a.dataset.season; let n = cache[id];
      if (!n) {
        try {
          const h = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: 'season=' + encodeURIComponent(id) + '&post_id=' + pid })).text();
          const m = /href="([^"]+)"/.exec(h); n = m ? numOf(m[1]) : 0; if (n) cache[id] = n;
        } catch {}
      }
      if (n) a.textContent = 'الموسم ' + n;
    }));
    try { localStorage.setItem(cacheK, JSON.stringify(cache)); } catch {}
    const ul = links[0].closest('ul');
    if (ul && links.every((a) => /\d/.test(a.textContent))) [...ul.children].sort((x, y) => (+(x.textContent.match(/\d+/) || [0])[0]) - (+(y.textContent.match(/\d+/) || [0])[0])).forEach((li) => ul.appendChild(li));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', seasons); else seasons();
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
