// Games you play with others, all in one place (Games ← أونلاين), and "ما كمّلتها" without the ones that never end.
//   item.modes = { on, co, same, solo, vs, free, tags, t } : on = online, co = co-op, same = one screen / one PC, solo = a single-player mode.
//   Filled by itself from Steam (many at once) and, for what isn't there, Wikipedia. What you set by hand (item.mine) always wins.
(() => {
  const clean = (n) => String(n || '').toLowerCase().replace(/[™®©]/g, '').replace(/\s*[-–:]?\s*(demo|launcher|legacy|enhanced|steam edition|pc)$/i, '').replace(/\s+/g, ' ').trim();
  // Known ones: the store alone can't tell "there is a story to finish" from "there is a practice mode"
  const ENDLESS = /^(fortnite|rocket league|overwatch( 2)?|minecraft|roblox|valorant|league of legends|teamfight tactics|counter-strike.*|dota 2|team fortress 2|apex legends|marvel rivals|the finals|deadlock|brawlhalla|among us|vrchat|dead by daylight|tom clancy's rainbow six siege.*|call of duty|call of duty: warzone.*|battlefield redsec|arc raiders|delta force|skate\.?|ea sports fc.*|fifa \d+|nba 2k.*|efootball.*|garry's mod|gang beasts|pummel party|stick fight.*|ultimate chicken horse|golf with your friends|golf it|crab game|phasmophobia|lethal company|content warning|r\.?e\.?p\.?o\.?|peak|buckshot roulette|lockdown protocol|deceit 2|geoguessr.*|genshin impact|honkai.*|zenless.*|world of warcraft.*|final fantasy xiv.*|destiny 2|warframe|war thunder|world of tanks.*|pubg.*|escape from tarkov.*|rust|dayz|sea of thieves|helldivers 2|fall guys.*|tekken.*|street fighter.*|guilty gear.*|umamusume.*|once human|polygon|toxikk|strikers club|who's your daddy.*|mario party.*|super mario party.*|mario kart.*|super smash.*|lego party.*|risk: global domination|guilty as sock.*|supermarket together|just volleyball|mimic party|scam with your friends|gamble with your friends|grapples galore|neighbors: suburban warfare|bunny guys.*)$/;
  const ENDS = /^(it takes two|split fiction|a way out|unravel two|portal 2|cuphead|overcooked.*|moving out.*|we were here.*|operation: tango|call of duty: (black ops|modern|world|infinite|advanced|ghosts|wwii|vanguard|mw).*|battlefield( 1| 3| 4| 6| v| 2042)?|halo.*|gears.*|borderlands.*|red dead redemption.*|grand theft auto (iv|v).*|assassin's creed.*|the outlast trials|escape the backrooms|sons of the forest|the forest|green hell|stardew valley|baldur's gate.*|divinity.*|resident evil.*|lego (?!party).*|dark souls.*|elden ring.*|chained together|carry the glass|rv there yet.*|uncharted.*|the last of us.*)$/;
  const KNOWN = [ // when the store hasn't answered, or the game isn't in it
    [/^(it takes two|split fiction|a way out)$/, { on: 1, co: 1, same: 1 }], [/^(fortnite|roblox|minecraft)$/, { on: 1, co: 1, vs: 1 }], [/^(rocket league)$/, { on: 1, same: 1, vs: 1, co: 1 }],
    [/^(overwatch( 2)?|valorant|league of legends)$/, { on: 1, vs: 1 }], [/^(mario party|super mario party|mario kart|super smash)/, { on: 1, same: 1, vs: 1 }], [/^(pummel party|lego party)/, { on: 1, same: 1, vs: 1 }], [/^ea sports fc|^fifa/, { on: 1, same: 1, vs: 1, co: 1, solo: 1 }],
  ];
  const appid = (i) => (/^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(i.target || '') || /steam\/apps\/(\d+)\//.exec(i.image || '') || [])[1] || '';
  const modes = (i) => {
    const n = clean(niceName(i.name)), k = (KNOWN.find(([r]) => r.test(n)) || [])[1], m = { ...(k || {}), ...(i.modes || {}) };
    if (k) for (const x of ['on', 'co', 'same', 'vs']) if (k[x]) m[x] = 1;
    if (!k && (!i.modes || i.modes.no) && ((i.genres || []).includes('أونلاين') || ENDLESS.test(n))) m.on = 1;
    if (i.mine?.with === 1) { if (!m.on && !m.co && !m.same) m.on = 1; } else if (i.mine?.with === 0) return { solo: 1 };
    return m;
  };
  const withOthers = (i) => { const m = modes(i); return !!(m.on || m.co || m.same); };
  // nothing to finish: only when it's sure. A game with a story, or one nobody can tell about, stays in the list
  function endless(i) {
    if (i.mine?.ends !== undefined) return !i.mine.ends;
    const n = clean(niceName(i.name)); if (ENDS.test(n)) return false; if (ENDLESS.test(n)) return true;
    const m = modes(i); if (!m.on && !m.same) return false;
    if (m.story) return false; if (m.forever) return true;
    return !m.solo && !m.co ? true : !m.solo && !!m.vs;
  }
  const SUBS = [['all', 'الكل', 'users', withOthers], ['on', 'أونلاين', 'globe', (i) => !!modes(i).on], ['co', 'تعاوني', 'users', (i) => !!modes(i).co], ['vs', 'ضد بعض', 'flag', (i) => !!modes(i).vs], ['same', 'على نفس الجهاز', 'split', (i) => !!modes(i).same]];
  let sub = 'all';
  const games = () => allItems().filter((i) => { const p = findItem(i.id)?.page; return isGameItem(i, p) && !APP_LIKE.test(i.name); });
  const list = (items) => items.filter((i) => !i.store && !APP_LIKE.test(i.name) && withOthers(i) && (SUBS.find((s) => s[0] === sub) || SUBS[0])[3](i));
  const label = (i) => { const m = modes(i); return [m.on && 'أونلاين', m.co && 'تعاوني', m.same && 'نفس الجهاز'].filter(Boolean).join('، '); };
  const bar = (items) => { const all = items.filter((i) => !i.store && !APP_LIKE.test(i.name) && withOthers(i)); return `<div class="chips on-subs" role="group" aria-label="طريقة اللعب">${SUBS.map(([k, t, ic, f]) => { const n = all.filter(f).length; return n || k === 'all' ? `<button class="chip ${sub === k ? 'on' : ''}" data-onsub="${k}">${ICO(ic)}<span>${t}</span><small>${n}</small></button>` : ''; }).join('')}</div>`; };
  const wire = () => view.querySelectorAll('[data-onsub]').forEach((b) => { b.onclick = () => { sub = b.dataset.onsub; renderPage(); }; });
  const open = () => { sub = 'all'; gamesTab = 'games'; gameDev = ''; goPage('games'); currentFilter = '__online'; renderPage(); };

  // right click on a game: your word over the store's
  const menu = (i) => {
    const set = (k, v, t) => { (i.mine ||= {})[k] = v; if (k === 'ends' && v) i.backlog = true; save(); if (currentFilter === '__online') renderPage(); toast(t); };
    const w = withOthers(i);
    return [
      { label: w ? 'شيلها من «أونلاين»' : 'أضفها لـ «أونلاين»', ic: '🌐', run: () => set('with', w ? 0 : 1, w ? 'انشالت من أونلاين' : 'انضافت لأونلاين') },
      inBacklog(i) ? { label: 'ما لها نهاية: شيلها من «ما كمّلتها»', ic: '🏁', run: () => { delete i.backlog; set('ends', 0, 'انشالت من «ما كمّلتها»'); } }
        : { label: 'أضفها لـ «ما كمّلتها»', ic: '🏁', run: () => { delete i.finished; set('ends', 1, 'انضافت لـ «ما كمّلتها»'); } },
    ];
  };

  // ---------- ما كمّلتها ----------
  const DAY = 86400000;
  const started = (i) => (playMinutes(i) || 0) >= 20 || !!i.lastPlayed;
  const inBacklog = (i) => !i.finished && !(data.missing || []).includes(i.id) && !/launcher$/i.test(i.name) && !APP_LIKE.test(i.name) && !endless(i) && (!!i.backlog || (started(i) && (!i.lastPlayed || Date.now() - i.lastPlayed > 14 * DAY)));
  const since = (t) => { if (!t) return ''; const d = Math.floor((Date.now() - t) / DAY); return d < 1 ? 'اليوم' : d === 1 ? 'أمس' : d < 30 ? `قبل ${cnt(d, 'يوم')}` : d < 60 ? 'قبل شهر' : d < 90 ? 'قبل شهرين' : d < 365 ? `قبل ${Math.floor(d / 30)} ${Math.floor(d / 30) < 11 ? 'شهور' : 'شهر'}` : 'قبل أكثر من سنة'; };
  function openBacklog() {
    let dlg = document.getElementById('backlogDlg'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'backlogDlg'; dlg.className = 'bk-dlg'; document.body.appendChild(dlg); dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); }; }
    const all = games(), mine = all.filter(inBacklog).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || playMinutes(b) - playMinutes(a)), away = all.filter((i) => !i.finished && started(i) && endless(i)).length;
    dlg.innerHTML = `<div class="bk-head"><h2>ما كمّلتها</h2><small>${mine.length ? cnt(mine.length, 'لعبة') : ''}</small><span class="spacer"></span><button class="btn ghost icon round" data-x title="إغلاق (Esc)">${ICO('x')}</button></div>
      <div class="bk-list">${mine.map((i) => `<div class="bk-row" data-id="${esc(i.id)}"><button class="bk-open" title="افتح صفحتها">${coverHtml(i, 'bk-cov')}<span class="bk-tx"><b dir="auto">${esc(niceName(i.name))}</b><small>${[playMinutes(i) ? fmtTime(playMinutes(i)) : '', since(i.lastPlayed), ...label(i).split('، ')].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join(' • ')}</small></span></button>
        <button class="btn ghost sm" data-done>${ICO('check')}<span>خلّصتها</span></button><button class="btn ghost sm" data-go>${ICO('play')}<span>كمّل</span></button></div>`).join('') || `<div class="bk-none">${ICO('flag')}<b>ما عندك لعبة واقفة</b><span>أي لعبة لها نهاية وتتركها أسبوعين تطلع هنا</span></div>`}</div>
      ${away ? `<div class="bk-foot"><span>ألعاب الأونلاين اللي ما لها نهاية ما تنحسب هنا</span><button class="btn ghost sm" data-online>${ICO('globe')}<span>شوفها</span></button></div>` : ''}`;
    wireImages(dlg);
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-online]')?.addEventListener('click', () => { dlg.close(); open(); });
    dlg.querySelectorAll('.bk-row').forEach((r) => {
      const f = findItem(r.dataset.id); if (!f) return;
      r.querySelector('.bk-open').onclick = () => { dlg.close(); window.openDetail ? openDetail(f.item) : launchItem(f.item); };
      r.querySelector('[data-go]').onclick = () => { dlg.close(); launchItem(f.item); };
      const d = r.querySelector('[data-done]'); d.onclick = () => { const on = !f.item.finished; if (on) f.item.finished = true; else delete f.item.finished; save(); r.classList.toggle('done', on); d.innerHTML = on ? `${ICO('undo')}<span>تراجع</span>` : `${ICO('check')}<span>خلّصتها</span>`; };
    });
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('[data-go]')?.focus({ preventScroll: true });
  }

  // ---------- filling it in ----------
  let busy = false;
  async function fill() {
    if (busy || !pv.gameModes || document.body.classList.contains('sb-rest')) return; busy = true;
    try {
      const todo = games().filter((i) => !i.modes || (i.modes.no && Date.now() - i.modes.t > 30 * DAY)); if (!todo.length) return;
      for (let k = 0; k < todo.length; k += 40) {
        const part = todo.slice(k, k + 40), got = await pv.gameModes(part.map((i) => ({ id: i.id, name: cleanRomName(i.name), appid: appid(i), pc: !i.platformLabel }))).catch(() => null); if (!got) break;
        for (const i of part) if (got[i.id]) i.modes = { ...got[i.id], t: Date.now() };
        save(); if (currentPageId === 'games' && currentFilter === '__online') renderPage();
      }
      pv.log(`online: ${todo.length} games looked up, ${games().filter(withOthers).length} with others, ${games().filter(endless).length} without an end`);
    } finally { busy = false; }
  }
  setTimeout(fill, 26000); setInterval(fill, 60 * 60 * 1000); // (only games that came in since: nothing is asked twice)
  // what each theme writes on a game's card (cards.css): its number on the shelf, and your minutes as a bounty, a score or souls
  const card = (i, m) => { let h = 7; for (const c of String(i.id)) h = (h * 31 + c.charCodeAt(0)) % 997; const f = (n) => n.toLocaleString('en-US'); return `data-no="${String(h + 1).padStart(3, '0')}" data-score="${String(m * 10).padStart(6, '0')}" data-souls="${f(m)}" data-bounty="${m ? f(m * 1000) : '???'}"`; };
  window.Online = { card, modes, withOthers, endless, inBacklog, list, bar, wire, open, menu, label, fill, openBacklog };
})();
