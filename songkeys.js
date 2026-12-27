// Shortcuts for the songs: off until you switch them on, every one can be changed or cleared, and they can also work while you're in a game
// (or any other program). The big set is the same in the app and in the songs' own window.
(() => {
  const ACTS = [['pp', 'تشغيل / إيقاف', 'Control+Alt+P'], ['next', 'الأغنية الجاية', 'Control+Alt+Right'], ['prev', 'الأغنية اللي قبل', 'Control+Alt+Left'], ['volup', 'ارفع الصوت', 'Control+Alt+Up'], ['voldown', 'وطّ الصوت', 'Control+Alt+Down'],
    ['listnext', 'القائمة الجاية', 'Control+Alt+PageDown'], ['listprev', 'القائمة اللي قبل', 'Control+Alt+PageUp'], ['list1', 'قائمة 1', 'Control+Alt+1'], ['list2', 'قائمة 2', 'Control+Alt+2'], ['list3', 'قائمة 3', 'Control+Alt+3'], ['list4', 'قائمة 4', 'Control+Alt+4'],
    ['like', 'عجبتني', 'Control+Alt+L'], ['shuffle', 'عشوائي', 'Control+Alt+X'], ['repeat', 'تكرار', 'Control+Alt+R'], ['lyrics', 'الكلمات أو الطابور', 'Control+Alt+K']];
  const T = () => (typeof data !== 'undefined' && data?.tunes) || {}, cfg = () => ({ on: false, out: false, map: {}, ...T().keys }), keyOf = (id) => { const m = cfg().map; return id in m ? m[id] : ACTS.find((a) => a[0] === id)[2]; };
  const NICE = { Control: 'Ctrl', Right: '→', Left: '←', Up: '↑', Down: '↓', PageDown: 'PgDn', PageUp: 'PgUp', Space: 'مسافة' }, nice = (k) => (k ? k.split('+').map((x) => NICE[x] || x).join(' + ') : 'بدون');
  const NAMES = { ArrowRight: 'Right', ArrowLeft: 'Left', ArrowUp: 'Up', ArrowDown: 'Down', PageUp: 'PageUp', PageDown: 'PageDown', Space: 'Space', Home: 'Home', End: 'End', Insert: 'Insert', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`' };
  function read(e) { // by the key's place, so it's the same with the keyboard in Arabic
    const c = e.code, k = /^Key([A-Z])$/.exec(c)?.[1] || /^Digit(\d)$/.exec(c)?.[1] || (/^F\d{1,2}$/.test(c) ? c : '') || (/^Numpad(\d)$/.exec(c) ? 'num' + c.slice(6) : '') || NAMES[c]; if (!k) return '';
    return [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
  }
  const wide = (k) => /^(Control|Alt)\+|^F\d/.test(k); // (a bare letter is only for the songs' page: outside it would eat your typing)
  let last = ''; async function sync() { const c = cfg(), l = c.on && c.out && window.Tunes?.on() ? ACTS.map(([id]) => [id, keyOf(id)]).filter(([, k]) => k && wide(k)) : [], k = JSON.stringify(l); if (k === last) return []; last = k; return (await pv.songsKeys?.(l).catch(() => [])) || []; }
  const put = (o) => { const v = { ...cfg(), ...o }; if (window.Tunes?.away?.()) { data.tunes.keys = v; pv.soloCmd('patch', { keys: v }); } else { (data.tunes ||= {}).keys = v; } save(); };
  const run = (id) => { if (window.Tunes?.away?.()) return pv.soloCmd('do', 'keys', id); window.Tunes?.quickKey(id); };
  const seen = () => !!document.querySelector('#view > .tn, #tnPanel.show > .tn, .pop-songs > .tn');
  function press(e) {
    if (box || !cfg().on || !window.Tunes?.on() || e.target.closest?.('input:not([type=range]), textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]:not(.lk)')) return;
    const k = read(e); if (!k || (!wide(k) && !seen())) return; const a = ACTS.find(([id]) => keyOf(id) === k); if (!a) return; e.preventDefault(); e.stopImmediatePropagation(); run(a[0]);
  }
  let box = null; window.addEventListener('keydown', (e) => press(e), true);
  pv.onSongsAct?.((id) => window.Tunes?.quickKey(id));
  function open() {
    if (box) return; const d = box = document.createElement('dialog'); d.className = 'tn-fx sk'; let wait = '', note = '';
    const sw = (k, t, s, v) => `<button type="button" class="tn-sw2" data-s="${k}" role="switch" aria-checked="${!!v}"><span><b>${t}</b><small>${s}</small></span><i></i></button>`;
    const names = () => (window.Tunes?.listNames?.() || []);
    const draw = () => { const c = cfg(), n = names(); d.innerHTML = `<h2>اختصارات الأغاني</h2>${sw('on', 'الاختصارات', 'شغّلها أو طفّها متى ما تبي', c.on)}${c.on ? sw('out', 'تشتغل من أي مكان', 'حتى وأنت داخل لعبة أو برنامج ثاني', c.out) : ''}
      <div class="sk-l ${c.on ? '' : 'off'}">${ACTS.map(([id, t]) => { const m = /^list(\d)$/.exec(id), nm = m && n[m[1] - 1]; return `<div><span>${m ? `قائمة ${m[1]}` : t}${nm ? ` <small dir="auto">${esc(nm)}</small>` : ''}</span><button type="button" class="btn ghost sm ${wait === id ? 'on' : ''}" data-k="${id}" ${wait === id ? '' : 'dir="ltr"'}>${wait === id ? 'اضغط الزر…' : esc(nice(keyOf(id)))}</button><button type="button" class="tn-ib" data-c="${id}" title="شيل الاختصار" aria-label="شيل الاختصار" ${keyOf(id) ? '' : 'disabled'}>✕</button></div>`; }).join('')}</div>
      <p class="hint">${esc(note) || 'اضغط على أي اختصار وغيّره. وترتيب القوائم زي ترتيبها في مكتبتك'}</p><div class="actions"><button type="button" class="btn ghost" data-r>رجّع الأصلي</button><button type="button" class="btn primary" data-x>تم</button></div>`;
      d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-r]').onclick = () => { put({ map: {} }); note = ''; go(); };
      d.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { put({ [b.dataset.s]: !cfg()[b.dataset.s] }); note = ''; go(); });
      d.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { wait = wait === b.dataset.k ? '' : b.dataset.k; draw(); }); d.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { put({ map: { ...cfg().map, [b.dataset.c]: '' } }); go(); }); };
    const go = async () => { draw(); last = ''; const bad = await sync(); if (bad.length && box) { note = 'ماخوذة من برنامج ثاني: ' + bad.map((id) => nice(keyOf(id))).join('، '); draw(); } };
    const key = (e) => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') { wait = ''; return draw(); } const k = read(e); if (!k) return; const id = wait, was = ACTS.find(([x]) => x !== id && keyOf(x) === k), m = { ...cfg().map, [id]: k }; if (was) { m[was[0]] = ''; note = `انشال من "${was[1]}"`; } else note = cfg().out && !wide(k) ? 'هالزر يشتغل في صفحة الأغاني بس. لأي مكان ثاني لازم معه Ctrl أو Alt' : ''; wait = ''; put({ map: m }); go(); };
    const W = window; W.addEventListener('keydown', key, true); document.body.append(d); d.addEventListener('close', () => { W.removeEventListener('keydown', key, true); box = null; d.remove(); }); draw(); d.showModal();
  }
  window.SongKeys = { open, sync, run: (id) => window.Tunes?.quickKey(id) };
  const w = setInterval(() => { if (typeof data === 'undefined' || !data?.settings || !window.Tunes) return; clearInterval(w); if (!window.SOLO) sync(); else last = ''; }, 500);
})();
