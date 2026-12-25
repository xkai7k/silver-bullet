// 💳 كاشف الاشتراكات: every subscription you pay for (games, apps, watching), how much they cost a month together,
// a reminder a few days before each one renews, and how long it's been since you used it — so you cancel what you
// don't use. Cancelling happens on the service's own page (it needs your sign-in), one press away.
(() => {
  const SVC = [
    { id: 'gamepass', name: 'Xbox Game Pass', ico: '🟩', kind: 'ألعاب', url: 'https://account.microsoft.com/services', apps: /xbox|gamingapp/i, games: /xboxgames|windowsapps|ms-xbl|shell:appsfolder/i },
    { id: 'psplus', name: 'PlayStation Plus', ico: '🟦', kind: 'ألعاب', url: 'https://www.playstation.com/support/store/cancel-ps-store-subscription/', hint: 'سجّل دخول ← Subscription ← Cancel' },
    { id: 'nso', name: 'Nintendo Switch Online', ico: '🟥', kind: 'ألعاب', url: 'https://accounts.nintendo.com/portal', hint: 'Nintendo Switch Online ← إيقاف التجديد التلقائي (قبل ٤٨ ساعة)' },
    { id: 'eaplay', name: 'EA Play', ico: '🎮', kind: 'ألعاب', url: 'https://myaccount.ea.com', apps: /\bea( app|desktop)|electronic arts/i },
    { id: 'ubisoft', name: 'Ubisoft+', ico: '🌀', kind: 'ألعاب', url: 'https://account.ubisoft.com', apps: /ubisoft connect|uplay/i },
    { id: 'discord', name: 'Discord Nitro', ico: '💬', kind: 'تطبيقات', url: 'https://discord.com/app', hint: 'الإعدادات ← الاشتراكات', apps: /discord/i, hosts: ['discord.com'] },
    { id: 'spotify', name: 'Spotify', ico: '🎵', kind: 'تطبيقات', url: 'https://www.spotify.com/account/subscription/', apps: /spotify/i, hosts: ['spotify.com'] },
    { id: 'youtube', name: 'YouTube Premium', ico: '▶️', kind: 'مشاهدة', url: 'https://www.youtube.com/paid_memberships', hosts: ['youtube.com'] },
    { id: 'netflix', name: 'Netflix', ico: '🎬', kind: 'مشاهدة', url: 'https://www.netflix.com/cancelplan', apps: /netflix/i, hosts: ['netflix.com'] },
    { id: 'shahid', name: 'شاهد VIP', ico: '📺', kind: 'مشاهدة', url: 'https://shahid.mbc.net', hint: 'حسابي ← إدارة الاشتراك ← إلغاء', hosts: ['shahid.mbc.net', 'shahid.net'] },
    { id: 'disney', name: 'Disney+', ico: '✨', kind: 'مشاهدة', url: 'https://www.disneyplus.com/account/subscription', apps: /disney/i, hosts: ['disneyplus.com'] },
    { id: 'prime', name: 'Prime Video', ico: '📦', kind: 'مشاهدة', url: 'https://www.amazon.sa/mc', apps: /prime video|amazon/i, hosts: ['primevideo.com', 'amazon.sa'] },
    { id: 'osn', name: 'OSN+', ico: '🎞️', kind: 'مشاهدة', url: 'https://osnplus.com', hint: 'حسابي ← الاشتراك', hosts: ['osnplus.com'] },
    { id: 'crunchyroll', name: 'Crunchyroll', ico: '🍥', kind: 'مشاهدة', url: 'https://www.crunchyroll.com/account/membership', apps: /crunchyroll/i, hosts: ['crunchyroll.com'] },
    { id: 'twitch', name: 'Twitch', ico: '🟪', kind: 'مشاهدة', url: 'https://www.twitch.tv/subscriptions', hosts: ['twitch.tv'] },
    { id: 'apple', name: 'اشتراكات أبل', ico: '🍎', kind: 'متاجر', url: 'https://apps.apple.com/account/subscriptions' },
    { id: 'gplay', name: 'اشتراكات قوقل بلاي', ico: '▶', kind: 'متاجر', url: 'https://play.google.com/store/account/subscriptions' },
  ];
  const CYCLE = { week: ['أسبوعي', 7 / 30.44], month: ['شهري', 1], quarter: ['كل ٣ شهور', 3], year: ['سنوي', 12] };
  const DAY = 86400000;
  const list = () => (data.subs ||= []);
  const svcOf = (s) => SVC.find((x) => x.id === s.svc);
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const parseDay = (v) => { const [y, m, d] = String(v || '').split('-').map(Number); return y ? new Date(y, m - 1, d).getTime() : 0; };
  const fmtDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  // n renewals after a date. Months are counted from the first date, and a month that's too short takes its last day
  // (31 Jan → 28 Feb → 31 Mar): one after the other, "31" slipped to the 1st and stayed there
  const addCycle = (t, c, n = 1, dom = 0) => {
    const d = new Date(t); if (c === 'week') { d.setDate(d.getDate() + 7 * n); return d.getTime(); }
    const m = d.getMonth() + n * (c === 'quarter' ? 3 : c === 'year' ? 12 : 1), last = new Date(d.getFullYear(), m + 1, 0).getDate();
    return new Date(d.getFullYear(), m, Math.min(dom || d.getDate(), last)).getTime();
  };
  const daysTo = (s) => Math.round((parseDay(s.next) - today0()) / DAY);
  const money = (n, cur) => `${Math.round(n * 100) / 100} ${cur === 'USD' ? '$' : 'ر.س'}`;
  // a renewal date that has passed: it renewed, move to the next one (a cancelled one just ends)
  function roll() {
    let changed = false;
    for (const s of list()) {
      if (!s.next || s.cancelled) continue;
      const from = parseDay(s.next); if (!from || from >= today0()) continue;
      const day = new Date(from).getDate(); if (!s.dom || (s.dom !== day && day < 28)) s.dom = day; // the day of the month it's really on
      let t = from; for (let n = 1; t < today0() && n < 600; n++) t = addCycle(from, s.cycle, n, s.dom);
      s.next = fmtDay(t); changed = true;
    }
    for (const s of list()) if (s.cancelled && s.next && parseDay(s.next) < today0() - 30 * DAY) s.ended = true;
    if (changed) save();
  }
  // when you last used it: the tiles of that site in the app, the games from that store, or the app itself
  function lastUsed(s) {
    const v = svcOf(s); if (!v) return s.lastUsed || 0;
    let best = s.lastUsed || 0;
    for (const i of allItems()) {
      const t = i.target || '';
      let host = ''; try { host = new URL(i.lastUrl || t).hostname.replace(/^www\./, ''); } catch {}
      const hit = (v.hosts && host && v.hosts.some((h) => host === h || host.endsWith('.' + h))) || (v.apps && v.apps.test(i.name + ' ' + t) && !isWeb(t)) || (v.games && v.games.test(t));
      if (hit) best = Math.max(best, i.lastOpened || 0, i.lastPlayed || 0);
    }
    return best;
  }
  const monthly = (s) => (Number(s.price) || 0) * (1 / (CYCLE[s.cycle]?.[1] || 1));

  // ---------- reminders: a few days before it renews (and on the day), here, over a game and on the phone ----------
  function check() {
    if (typeof data === 'undefined' || !data) return;
    roll();
    for (const s of list()) {
      if (s.cancelled || s.ended || !s.next) continue;
      const d = daysTo(s), before = Number(s.remind ?? 3);
      const key = s.next + ':' + (d <= 0 ? 0 : d <= 1 ? 1 : before);
      if (d > before || s.reminded === key) continue;
      s.reminded = key; save();
      const lu = lastUsed(s), idle = lu ? Math.floor((Date.now() - lu) / DAY) : null;
      const when = d <= 0 ? 'يتجدد اليوم' : d === 1 ? 'يتجدد بكرا' : `يتجدد بعد ${cnt(d, 'يوم')}`;
      const use = idle === null ? '' : idle >= 14 ? ` — ما استخدمته من ${cnt(idle, 'يوم')}` : '';
      const body = `${when} (${money(Number(s.price) || 0, s.cur)})${use}`;
      toast(`💳 ${s.name}: ${body}`, 9000);
      pv.overlayNote?.('💳', `اشتراك ${s.name}`, body);
      pv.phoneNote?.(`💳 اشتراك ${s.name}`, body + (use ? '. تلغيه؟' : ''));
      pv.log?.(`subs: reminded ${s.name} ${body}`);
    }
  }
  setTimeout(check, 25000); setInterval(check, 3 * 3600e3);

  // ---------- the window ----------
  let dlg = null;
  function open() {
    roll();
    dlg?.remove();
    dlg = document.createElement('dialog'); dlg.dir = 'rtl'; dlg.className = 'subs-dlg';
    document.body.appendChild(dlg); draw(); dlg.showModal();
    dlg.addEventListener('close', () => { dlg?.remove(); dlg = null; });
    detect();
  }
  function draw() {
    if (!dlg) return;
    const subs = list().filter((s) => !s.ended).sort((a, b) => (a.cancelled - b.cancelled) || (daysTo(a) - daysTo(b)));
    const cur = subs.find((s) => s.cur)?.cur || 'SAR';
    const total = subs.filter((s) => !s.cancelled).reduce((a, s) => a + monthly(s), 0);
    const rows = subs.map((s) => {
      const v = svcOf(s), d = daysTo(s), lu = lastUsed(s), idle = lu ? Math.floor((Date.now() - lu) / DAY) : null;
      const unused = !s.cancelled && (idle === null ? false : idle >= 21);
      const due = s.cancelled ? `ملغي — ينتهي ${s.next}` : !s.next ? 'حط تاريخ التجديد' : d <= 0 ? 'يتجدد اليوم' : d === 1 ? 'يتجدد بكرا' : `يتجدد بعد ${cnt(d, 'يوم')} • ${s.next}`;
      return `<div class="sb-row${s.cancelled ? ' off' : ''}${unused ? ' idle' : ''}${!s.cancelled && d <= (s.remind ?? 3) ? ' soon' : ''}" data-id="${esc(s.id)}">
        <span class="sb-ico">${v?.ico || '💳'}</span>
        <div class="sb-main"><b>${esc(s.name)}</b><small>${esc(due)}</small>
          <small class="sb-use">${idle === null ? (v?.hosts || v?.apps || v?.games ? 'ما شفتك تستخدمه من البرنامج' : '') : idle === 0 ? '✓ استخدمته اليوم' : `آخر استخدام قبل ${cnt(idle, 'يوم')}`}${unused ? ' — تلغيه؟' : ''}</small></div>
        <div class="sb-price"><b>${money(Number(s.price) || 0, s.cur)}</b><small>${CYCLE[s.cycle]?.[0] || ''}</small></div>
        <div class="sb-acts">
          ${s.cancelled ? '<button class="btn ghost sm" data-a="undo" title="رجعت اشتركت">↩︎</button>' : `<button class="btn ${unused ? 'primary' : 'ghost'} sm" data-a="cancel" title="${esc(v?.hint || 'يفتح صفحة الإلغاء في المتصفح')}">🚫 إلغاء</button>`}
          <button class="btn ghost sm" data-a="edit" title="تعديل">✏️</button>
        </div></div>`;
    }).join('');
    dlg.innerHTML = `<div class="sb-head"><h2>💳 اشتراكاتي</h2><button class="btn ghost sm" data-a="close">✕</button></div>
      <div class="sb-total"><div><small>تدفع بالشهر</small><b>${money(total, cur)}</b></div><div><small>بالسنة</small><b>${money(total * 12, cur)}</b></div><div><small>اشتراكات شغالة</small><b>${subs.filter((s) => !s.cancelled).length}</b></div></div>
      <div class="sb-list">${rows || '<p class="hint" style="text-align:center;padding:18px 0">ما أضفت اشتراكات للحين. اختر من تحت أو أضف واحد من عندك.</p>'}</div>
      <div class="sb-found" id="sbFound"></div>
      <div class="actions"><button class="btn primary" data-a="add">＋ اشتراك جديد</button></div>
      <p class="hint" style="margin-top:10px">أنبهك قبل التجديد بكم يوم (هنا وفوق اللعبة وعلى الجوال). الإلغاء يصير في صفحة الخدمة نفسها لأنه يحتاج تسجيل دخولك — أوديك لها بضغطة، وبعدها اضغط "لغيته" عشان أوقف التنبيهات.</p>`;
    dlg.querySelector('[data-a="close"]').onclick = () => dlg.close();
    dlg.querySelector('[data-a="add"]').onclick = () => edit(null);
    dlg.querySelectorAll('.sb-row').forEach((r) => {
      const s = list().find((x) => x.id === r.dataset.id); if (!s) return;
      r.querySelector('[data-a="edit"]').onclick = () => edit(s);
      const c = r.querySelector('[data-a="cancel"]'); if (c) c.onclick = () => cancel(s);
      const u = r.querySelector('[data-a="undo"]'); if (u) u.onclick = () => { s.cancelled = false; delete s.reminded; save(); draw(); };
    });
    drawFound();
  }
  function cancel(s) {
    const v = svcOf(s), url = s.url || v?.url;
    if (url) { pv.openExternal(url); toast(`🚫 فتحت صفحة ${s.name}${v?.hint ? ' — ' + v.hint : ''}`, 8000); }
    const box = dlg.querySelector(`.sb-row[data-id="${CSS.escape(s.id)}"] .sb-acts`);
    if (box) box.innerHTML = `<button class="btn primary sm" data-a="done">✓ لغيته</button><button class="btn ghost sm" data-a="later">مو الحين</button>`;
    box?.querySelector('[data-a="done"]')?.addEventListener('click', () => { s.cancelled = true; s.cancelledAt = Date.now(); save(); toast(`✓ ${s.name}: وقفت التنبيهات، وينتهي ${s.next || 'آخر المدة'}`); draw(); });
    box?.querySelector('[data-a="later"]')?.addEventListener('click', draw);
  }
  function edit(s, preset) {
    const isNew = !s; s = s || { id: 'sub' + Date.now().toString(36), svc: preset?.id || '', name: preset?.name || '', price: '', cur: list().find((x) => x.cur)?.cur || 'SAR', cycle: 'month', next: '', remind: 3, url: '' };
    const f = document.createElement('dialog'); f.dir = 'rtl'; f.className = 'subs-edit';
    f.innerHTML = `<h3>${isNew ? '＋ اشتراك جديد' : '✏️ ' + esc(s.name)}</h3>
      ${isNew && !preset ? `<div class="sb-pick">${SVC.map((v) => `<button type="button" class="chip" data-svc="${v.id}">${v.ico} ${esc(v.name)}</button>`).join('')}<button type="button" class="chip" data-svc="">✍️ غيره</button></div>` : ''}
      <label>الاسم<input name="name" value="${esc(s.name)}" placeholder="مثلاً: Netflix"></label>
      <div class="row"><label style="flex:1">السعر<input name="price" type="number" min="0" step="0.01" value="${esc(String(s.price ?? ''))}"></label>
        <label style="flex:0 0 110px">العملة<select name="cur"><option value="SAR"${s.cur !== 'USD' ? ' selected' : ''}>ر.س</option><option value="USD"${s.cur === 'USD' ? ' selected' : ''}>$</option></select></label>
        <label style="flex:0 0 150px">كل<select name="cycle">${Object.entries(CYCLE).map(([k, [t]]) => `<option value="${k}"${s.cycle === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <div class="row"><label style="flex:1">يتجدد يوم<input name="next" type="date" value="${esc(s.next || '')}"></label>
        <label style="flex:0 0 170px">نبهني قبله بـ<select name="remind">${[1, 2, 3, 5, 7].map((n) => `<option value="${n}"${Number(s.remind ?? 3) === n ? ' selected' : ''}>${n} ${n === 1 ? 'يوم' : n === 2 ? 'يومين' : 'أيام'}</option>`).join('')}</select></label></div>
      <label>صفحة الإلغاء (اختياري)<input name="url" value="${esc(s.url || '')}" placeholder="${esc(svcOf(s)?.url || 'https://…')}" dir="ltr"></label>
      <div class="actions"><button class="btn primary" data-a="save">حفظ</button><button class="btn ghost" data-a="x">إلغاء</button>${isNew ? '' : '<button class="btn ghost danger-text" data-a="del">🗑 احذفه من القائمة</button>'}</div>`;
    document.body.appendChild(f); f.showModal(); f.addEventListener('close', () => f.remove());
    const q = (n) => f.querySelector(`[name="${n}"]`);
    f.querySelectorAll('[data-svc]').forEach((b) => b.onclick = () => { f.querySelectorAll('[data-svc]').forEach((x) => x.classList.toggle('on', x === b)); const v = SVC.find((x) => x.id === b.dataset.svc); s.svc = v?.id || ''; if (v) q('name').value = v.name; q('url').placeholder = v?.url || 'https://…'; q('price').focus(); });
    f.querySelector('[data-a="x"]').onclick = () => f.close();
    const del = f.querySelector('[data-a="del"]'); if (del) del.onclick = () => { data.subs = list().filter((x) => x.id !== s.id); save(); f.close(); draw(); toast('🗑 شلته من القائمة'); };
    f.querySelector('[data-a="save"]').onclick = () => {
      const name = q('name').value.trim(); if (!name) return toast('اكتب اسم الاشتراك');
      const nextChanged = s.next !== q('next').value;
      Object.assign(s, { name, price: Number(q('price').value) || 0, cur: q('cur').value, cycle: q('cycle').value, next: q('next').value, remind: Number(q('remind').value), url: q('url').value.trim() });
      if (nextChanged) { delete s.reminded; delete s.dom; }
      if (isNew) list().push(s);
      save(); f.close(); draw(); check();
      toast(isNew ? `💳 أضفت ${name}${s.next ? '' : ' — حط تاريخ التجديد عشان أنبهك'}` : '✓ انحفظ');
    };
  }
  // ---------- what looks like a subscription on this PC: the apps installed, and the sites you watch in the app ----------
  let found = [];
  async function detect() {
    const have = new Set(list().map((s) => s.svc));
    const hits = new Set();
    for (const i of allItems()) {
      let host = ''; try { host = new URL(i.target || '').hostname.replace(/^www\./, ''); } catch {}
      for (const v of SVC) if (v.hosts && host && v.hosts.some((h) => host === h || host.endsWith('.' + h))) hits.add(v.id);
      for (const v of SVC) if (v.games && v.games.test(i.target || '')) hits.add(v.id);
    }
    try { const apps = await pv.subsApps?.(); for (const v of SVC) if (v.apps && (apps || []).some((a) => v.apps.test(a))) hits.add(v.id); } catch {}
    found = SVC.filter((v) => hits.has(v.id) && !have.has(v.id) && !(data.subsSkip || []).includes(v.id));
    drawFound();
  }
  function drawFound() {
    const box = dlg?.querySelector('#sbFound'); if (!box) return;
    box.innerHTML = found.length ? `<h3>🔎 لقيت في جهازك أشياء ممكن تكون مشترك فيها</h3><div class="sb-pick">${found.map((v) => `<span class="chip sb-sug"><button type="button" data-add="${v.id}">${v.ico} ${esc(v.name)} ＋</button><button type="button" data-skip="${v.id}" title="مو مشترك">✕</button></span>`).join('')}</div>` : '';
    box.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => edit(null, SVC.find((v) => v.id === b.dataset.add)));
    box.querySelectorAll('[data-skip]').forEach((b) => b.onclick = () => { (data.subsSkip ||= []).push(b.dataset.skip); save(); found = found.filter((v) => v.id !== b.dataset.skip); drawFound(); });
  }
  window.Subs = { open, check, SVC };
})();
