// One set of line icons for the app's own buttons, menus and headings (they take the colour of the text beside them).
// ICO('name') gives the svg as text. In index.html: <i data-ico="name"></i>, filled in once at the start.
(() => {
  const P = {
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c2.600 2.400 3.900 5.200 3.900 8.500s-1.300 6.100-3.900 8.500c-2.600-2.400-3.900-5.200-3.900-8.500S9.400 5.900 12 3.500z"/>',
    flag: '<path d="M6 20.500V4M6 5c4-2.200 7.500 2.200 12 0v8.500c-4.500 2.200-8-2.200-12 0"/>',
    star: '<path d="M12 3.800l2.500 5.200 5.700.800-4.100 4 1 5.600-5.100-2.700-5.100 2.700 1-5.600-4.100-4 5.700-.800z"/>',
    cart: '<path d="M3.500 5h2.300l2.300 10h9.700l2.200-7.500H6.600"/><circle cx="9.500" cy="18.800" r="1.200"/><circle cx="16.500" cy="18.800" r="1.200"/>',
    down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14"/>',
    pad: '<path d="M8 7.500h8a4.500 4.500 0 0 1 4.400 3.700l.700 4.100a2.400 2.400 0 0 1-4.300 1.800L15.300 15H8.700l-1.500 2.100a2.400 2.400 0 0 1-4.300-1.800l.700-4.100A4.500 4.500 0 0 1 8 7.500z"/><path d="M8.300 10v3M6.800 11.500h3M15.200 10.800h.01M17.200 12.300h.01"/>',
    bt: '<path d="M7.500 8l9 8L12 20V4l4.500 4-9 8"/>',
    phone: '<rect x="7" y="3.500" width="10" height="17" rx="2.200"/><path d="M11 17.800h2"/>',
    pulse: '<path d="M3.500 12.500h4l2-5.500 4 10.500 2.300-5h4.700"/>',
    card: '<rect x="3.500" y="6" width="17" height="12" rx="2.200"/><path d="M3.500 10h17M7 14.500h3"/>',
    palette: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.300 0 1.900-.900 1.600-2-.400-1.500.400-2.600 1.900-2.600h1.900c1.900 0 3.100-1.300 3.100-3.200 0-5-3.800-9.200-8.500-9.200z"/><path d="M7.800 12h.01M9.800 8.300h.01M14.200 8.300h.01"/>',
    gear: '<circle cx="12" cy="12" r="2.800"/><path d="M12 3.500v2.700M12 17.800v2.700M3.500 12h2.700M17.800 12h2.700M6 6l1.900 1.900M16.100 16.100L18 18M18 6l-1.900 1.900M7.900 16.100L6 18"/>',
    help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.600a2.400 2.400 0 0 1 4.700.700c0 1.700-2.400 2-2.400 3.500M12 16.600h.01"/>',
    restart: '<path d="M19 12a7 7 0 1 1-2.300-5.200M19 4.500v4h-4"/>',
    power: '<path d="M12 4v7.500M7.300 7a7 7 0 1 0 9.400 0"/>',
    home: '<path d="M4 11l8-6.500 8 6.500v8.500h-5.500V14h-5v5.500H4z"/>',
    search: '<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>',
    cup: '<path d="M8 4.500h8v5a4 4 0 0 1-8 0zM8 6H4.800c0 2.700 1.200 4.300 3.400 4.500M16 6h3.200c0 2.700-1.200 4.300-3.400 4.500M12 13.500v3.500M8.500 19.500h7M10 17h4"/>',
    stick: '<circle cx="12" cy="6.300" r="2.800"/><path d="M12 9.100v5.400M5 14.500h14v5H5zM8 17h2"/>',
    magnet: '<path d="M6 4.500v7.500a6 6 0 0 0 12 0V4.500h-4V12a2 2 0 0 1-4 0V4.500zM6 8h4M14 8h4"/>',
    disk: '<rect x="3.500" y="6" width="17" height="12" rx="2.200"/><path d="M3.500 13.500h17M16.800 15.800h.01M14 15.800h.01"/>',
    chart: '<path d="M4.500 19.500h15M7 16v-4.500M12 16V6.500M17 16v-7"/>',
    gift: '<path d="M4.500 11h15v8.500h-15zM3.500 7.500h17V11h-17zM12 7.500v12M12 7.500c-1-3.500-5-4-5-1.600C7 7.300 9.500 7.500 12 7.500zm0 0c1-3.500 5-4 5-1.600 0 1.400-2.500 1.600-5 1.600z"/>',
    user: '<circle cx="12" cy="8.500" r="3.700"/><path d="M4.800 19.500c.800-3.500 3.600-5.300 7.200-5.300s6.400 1.800 7.200 5.300"/>',
    users: '<circle cx="9" cy="9" r="3.200"/><path d="M3.500 19c.400-3.200 2.700-5 5.500-5s5.100 1.800 5.500 5M15.500 6.200a3 3 0 0 1 0 5.600M17 14.300c2 .600 3.300 2.200 3.600 4.700"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
    books: '<path d="M4.500 5h4v14.500h-4zM8.500 5h4v14.500h-4zM13.300 6.500l3.700-1 3 13-3.700 1z"/>',
    screen: '<rect x="3.500" y="5" width="17" height="11.500" rx="2"/><path d="M8.500 20h7M12 16.500V20"/>',
    split: '<rect x="3.500" y="5" width="17" height="11.500" rx="2"/><path d="M12 5v11.500M8.500 20h7"/>',
    key: '<circle cx="8" cy="15.500" r="3.700"/><path d="M10.700 12.800L19 4.500M15.500 8l2.700 2.700"/>',
    plug: '<path d="M9 3.500V8M15 3.500V8M6.500 8h11v3.500a5.500 5.500 0 0 1-11 0zM12 17v3.500"/>',
    tools: '<path d="M14.500 6.500a4 4 0 0 1 5-1.500l-2.700 2.700 1.500 1.500L21 6.500a4 4 0 0 1-5.500 5L8 19a2 2 0 0 1-3-3l7.500-7.500a4 4 0 0 1 2-2z"/>',
    spark: '<path d="M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 15.500l.700 1.800 1.800.700-1.800.700-.700 1.800-.700-1.800-1.800-.700 1.800-.700z"/>',
    image: '<rect x="3.500" y="5" width="17" height="14" rx="2.200"/><circle cx="8.700" cy="10" r="1.600"/><path d="M4 17l5-4.500 3.500 3 3-2.500 4.500 4"/>',
    folder: '<path d="M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    x: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
    play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke="none"/>',
    undo: '<path d="M8.500 5.500L4.500 9.500l4 4M4.500 9.500h9a5.500 5.500 0 0 1 0 11H10"/>',
    trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.800 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>',
    share: '<path d="M12 14V4.500M8.500 8L12 4.500 15.500 8M7 11H5v8.500h14V11h-2"/>',
    save: '<path d="M5 5h11l3 3v11H5zM8.500 5v4.500h6V5M8.500 19v-5h7v5"/>',
    list: '<path d="M8.500 6.500h11M8.500 12h11M8.500 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>',
    grid: '<rect x="4.500" y="4.500" width="6" height="6" rx="1.200"/><rect x="13.500" y="4.500" width="6" height="6" rx="1.200"/><rect x="4.500" y="13.500" width="6" height="6" rx="1.200"/><rect x="13.500" y="13.500" width="6" height="6" rx="1.200"/>',
    next: '<path d="M6 5.500v13l9-6.500z" fill="currentColor"/><path d="M18 6v12"/>',
    prev: '<path d="M18 5.500v13L9 12z" fill="currentColor"/><path d="M6 6v12"/>',
    pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3"/>',
    time: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    note: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.800" cy="17.500" r="2.300"/><circle cx="16.800" cy="15.500" r="2.300"/>',
    ears: '<path d="M4.500 15v-2.500a7.500 7.500 0 0 1 15 0V15"/><rect x="3.800" y="13.500" width="3.700" height="6" rx="1.500"/><rect x="16.500" y="13.500" width="3.700" height="6" rx="1.500"/>',
    link: '<path d="M10 14a3.500 3.500 0 0 0 5 0l3.500-3.500a3.500 3.500 0 0 0-5-5L12 7M14 10a3.500 3.500 0 0 0-5 0l-3.500 3.500a3.500 3.500 0 0 0 5 5L12 17"/>',
    eject: '<path d="M12 5l6.500 8h-13zM5.500 18h13"/>',
    block: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>',
    film: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M8 5v14M16 5v14M3.500 9.500H8M3.500 14.500H8M16 9.500h4.500M16 14.500h4.500"/>',
    camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.300"/>',
    puzzle: '<path d="M5 8h4.200a2 2 0 1 1 3.600 0H17v4a2 2 0 1 1 0 3.700V19.500H5z"/>',
    clip: '<rect x="6" y="5.500" width="12" height="14.500" rx="2"/><path d="M9.500 5.500V4h5v1.500M9 11h6M9 15h4"/>',
    bell: '<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10.500 20.500h3"/>',
    cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="2.200"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
    wave: '<path d="M5 9v6M8.500 6.500v11M12 9.500v5M15.500 6.500v11M19 9v6"/>',
    bolt: '<path d="M13 3.500L6 13.500h5l-1 7 7-10h-5z"/>',
    crown: '<path d="M4 8l4 3.500L12 5l4 6.500L20 8l-1.500 10h-13z"/>',
  };
  const ICO = (n, cls = '') => (P[n] ? `<svg class="ti ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>` : '');
  window.ICO = ICO;
  // Buttons and headings written with a picture sign in front ("📁 مجلد الألعاب") get the line icon instead, wherever they're drawn.
  // (the right-click menu keeps its coloured ones, and so does anything you named yourself)
  const SIGN = { '📁': 'folder', '📄': 'clip', '📂': 'folder', '🔍': 'search', '🔎': 'search', '🖼': 'image', '🔑': 'key', '🧲': 'magnet', '⬇': 'down', '⤓': 'down', '⚙': 'gear', '✕': 'x', '✖': 'x', '🗑': 'trash', '📤': 'share', '📲': 'phone', '📱': 'phone', '💾': 'save', '☁': 'save', '📋': 'list', '📜': 'list', '☰': 'list', '▦': 'grid', '⏭': 'next', '⏮': 'prev', '⏸': 'pause', '▶': 'play', '⏳': 'time', '⏱': 'time', '🎵': 'note', '♪': 'note', '🎧': 'ears', '🔗': 'link', '⏏': 'eject', '🚫': 'block', '🎬': 'film', '📺': 'screen', '🖥': 'screen', '📷': 'camera', '📸': 'camera', '🧩': 'puzzle', '📶': 'bt', '🎮': 'pad', '🕹': 'stick', '🏆': 'cup', '⭐': 'star', '🎁': 'gift', '👤': 'user', '👥': 'users', '📚': 'books', '📊': 'chart', '💳': 'card', '🔄': 'restart', '⟳': 'restart', '↻': 'restart', '🔌': 'plug', '🛒': 'cart', '📍': 'pin', '📌': 'pin', '🎨': 'palette', '✓': 'check', '🏠': 'home', '🌐': 'globe', '📅': 'cal', '🔔': 'bell', '📳': 'wave', '⚡': 'bolt', '⬆': 'share', '👑': 'crown' };
  const WHERE = 'button, h2, h3, .group-title, .d-mods b', SKIP = '#ctx, .tn, #tnPanel, #moodBar, .mood, .no-ico, [data-emoji], #webWrap, .pad-key, #pauseVeil', START = /^(\s*)(\p{Extended_Pictographic}|[✕✖✓☰▦♪⤓⟳↻▶⏸⏭⏮⏏])\uFE0F?\s*/u;
  function signs(root) {
    if (root.nodeType !== 1) return; const list = root.matches(WHERE) ? [root] : []; if (root.firstElementChild) list.push(...root.querySelectorAll(WHERE));
    for (const b of list) { const t = b.firstChild; if (!t || t.nodeType !== 3 || t.nodeValue.trimStart().charCodeAt(0) < 0x2190) continue; const m = START.exec(t.nodeValue), n = m && SIGN[m[2]]; if (!n || b.closest(SKIP)) continue;
      const rest = t.nodeValue.slice(m[0].length); t.nodeValue = rest; if (rest) { const s = document.createElement('span'); t.replaceWith(s); s.append(t); } b.insertAdjacentHTML('afterbegin', ICO(n)); }
  }
  const watch = () => { signs(document.body); new MutationObserver((l) => { const seen = new Set(); for (const m of l) { if (m.target.nodeType === 1 && m.target.matches(WHERE)) seen.add(m.target); for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) seen.add(n); } seen.forEach(signs); }).observe(document.body, { childList: true, subtree: true }); };
  const fill = () => document.querySelectorAll('i[data-ico]').forEach((e) => { e.outerHTML = ICO(e.dataset.ico); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { fill(); watch(); }); else { fill(); watch(); }
})();
