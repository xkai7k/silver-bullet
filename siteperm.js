// What you allowed or refused for a site, and changing your mind: the button at the top left while a site is open, and the full list in the settings
(() => {
  if (typeof pv === 'undefined' || !pv.sitePerm) return;
  const T = { ask: 'اسألني', no: 'ممنوع', yes: 'مسموح' }, P = { ask: 'اسألني', no: 'لا تحفظ' };
  const pick = (h, k, now, O, t) => `<div class="pm-row"><span>${t}</span><div class="seg" role="radiogroup" aria-label="${t}">${Object.entries(O).map(([v, n]) => `<button type="button" role="radio" aria-checked="${v === now}" class="${v === now ? 'on' : ''}" data-h="${esc(h)}" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div></div>`;
  const both = (x) => pick(x.h, 't', x.t, T, 'التتبع والإعلانات') + pick(x.h, 'p', x.p, P, 'حفظ الباسورد');
  async function open(url) {
    let h = ''; try { const u = new URL(url); if (/^https?:$/.test(u.protocol)) h = u.host.replace(/^www\./, ''); } catch {}
    let L = await pv.sitePerm(), changed = false; const d = document.createElement('dialog'); d.className = 'pm-box';
    const draw = () => { const me = h && (L.find((x) => x.h === h) || { h, t: 'ask', p: 'ask' }), rest = L.filter((x) => x.h !== h);
      d.innerHTML = (me ? `<h2>إعدادات هالموقع</h2><p class="hint">&rlm;<bdi dir="ltr">${esc(h)}</bdi></p>${both(me)}<p class="hint">"اسألني": محجوبة، ولو الموقع ما اشتغل إلا فيها يسألك.</p>` : '<h2>المواقع اللي قررت عليها</h2>')
        + (rest.length ? `${me ? '<h3>مواقع ثانية قررت عليها</h3>' : ''}<div class="pm-all">${rest.map((x) => `<section><b><bdi dir="ltr">${esc(x.h)}</bdi></b>${both(x)}</section>`).join('')}</div>` : me ? '' : '<p class="hint">ما قررت على أي موقع للحين. أول ما توافق أو ترفض يطلع هنا وتقدر تغيّره.</p>')
        + ((data.settings.braveSites || []).length ? `<h3>تفتح من Brave دايم</h3><div class="pm-all">${data.settings.braveSites.map((x) => `<div class="pm-row"><span><bdi dir="ltr">${esc(x)}</bdi></span><button type="button" class="btn ghost sm" data-back="${esc(x)}">رجّعه للبرنامج</button></div>`).join('')}</div>` : '')
        + `<div class="actions">${pv.logins ? '<button type="button" class="btn ghost" data-pw>باسورداتك</button>' : ''}<button type="button" class="btn primary" data-x>تم</button></div>`; };
    d.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close(); if (b.dataset.back) { data.settings.braveSites = data.settings.braveSites.filter((x) => x !== b.dataset.back); save(); return draw(); } if ('pw' in b.dataset) { d.close(); return window.Logins?.open(); }
      if (!b.dataset.k || b.classList.contains('on')) return; const { h: s, k, v } = b.dataset; L = await pv.sitePerm(s, k, v); if (s === h && k === 't') changed = true; draw(); d.querySelector(`[data-h="${CSS.escape(s)}"][data-k="${k}"][data-v="${v}"]`)?.focus(); });
    d.addEventListener('close', () => { d.remove(); if (changed) { toast('تم، أفتح الموقع من جديد', 2500); $('#wvReload')?.click(); } });
    draw(); document.body.append(d); d.showModal();
  }
  window.SitePerm = { open }; const b = $('#advSites'); if (b) b.onclick = () => { b.closest('dialog')?.close(); open(''); };
})();
