// ---------- Storage (Electron API, or localStorage when opened in a plain browser) ----------
const pv = {
  load: async () => { try { return JSON.parse(localStorage.getItem('preview-data')); } catch { return null; } },
  save: async (d) => { try { localStorage.setItem('preview-data', JSON.stringify(d)); } catch {} },
  launch: async (t) => { window.open(t, '_blank'); return ''; },
  pickFile: async () => null,
  pickDir: async () => null, torShareSet: async () => '', torShareGet: async () => '', torSharePut: async () => false, onTorShare: () => {},
  fileIcon: async () => null,
  fileInfo: async () => ({ exists: false }),
  pathForFile: () => '',
  paths: async () => ({ mods: '' }),
  importSteam: async () => ({ error: 'الاستيراد يشتغل داخل البرنامج' }),
  importEpic: async () => ({ error: 'الاستيراد يشتغل داخل البرنامج' }),
  detectEmulators: async () => [],
  scanRoms: async () => [],
  findCover: async () => null,
  webMeta: async () => null,
  steamApp: async () => null,
  checkImage: async () => true,
  consoleArt: async () => null,
  videoState: async () => null,
  videoSeek: async () => null,
  gameRunning: async () => false, openDataDir: async () => false, remoteSet: async () => ({}), remoteInfo: async () => ({}), remoteNewKey: async () => ({}), remoteState: () => {}, onRemote: () => {}, onUpdate: () => {}, updateWas: async () => false, updateRestart: async () => false, setVolume: async () => 'none', notify: async () => true, quitNow: async () => window.close(), onBye: () => {}, biosAdd: async () => ({ got: [] }),
  mediaKey: async () => false,
  onPlaytime: () => {},
  onVoiceStart: () => {},
  log: () => {},
  onDebugGoto: () => {},
  btBattery: async () => [],
  scanShots: async () => ({}),
  shotsFolder: async () => '',
  spotifyNow: async () => ({ running: false }), musicSet: async () => true, songs: async () => null, coverFrame: async () => '', musicApps: async () => [],
  mediaNow: async () => ({ ok: false }),
  mediaSeek: async () => ({ ok: false }),
  spDockShow: async () => ({ ok: false }),
  spDockMove: async () => ({ ok: false }),
  spDockHide: async () => ({ ok: false }),
  shareStart: async () => ({ error: 'يشتغل داخل البرنامج' }),
  shareStop: async () => true,
  emuCatalog: async () => [],
  romLaunch: async () => 'يشتغل داخل البرنامج',
  romsList: async () => ({ list: [] }),
  romImport: async () => null,
  romsFolder: async () => {},
  emuPrepare: async () => [],
  biosStatus: async () => ({}),
  importMore: async () => ({ games: [] }),
  onRomAdded: () => {},
  onRomStatus: () => {},
  imgData: async (s) => s,
  saveCard: async () => '',
  showCard: async () => {},
  emuInstall: async () => [],
  emuUpdate: async () => [],
  onEmuUpdateProgress: () => {},
  discordSong: async () => {}, discordGame: async () => {},
  openExternal: async () => {},
  onEmuProgress: () => {},
  discoverEmus: async () => ({ folders: [], emus: [] }),
  fullscreen: async () => false, videoFill: async () => false, videoLook: async () => null, onWebFill: () => {},
  autostart: async () => false,
  ds4Path: async () => null,
  onDownload: () => {},
  gameInfo: async () => null,
  seriesScan: async () => [],
  photosScan: async () => [],
  torAdd: async () => ({ error: 'يشتغل داخل البرنامج' }),
  torAct: async () => false,
  torFolder: async () => {},
  onTorrent: () => {},
  padStandard: async () => ({}),
  storageScan: async (items) => items.map((i, n) => ({ id: i.id, size: (n + 1) * 3.1e9, where: '', can: !!i.rom })),
  storageDelete: async () => ({ ok: true }),
  savesBackup: async () => '',
  savesOpen: async () => {},
  modsInstall: async () => ({ ok: false, msg: 'يشتغل داخل البرنامج' }),
  logsGet: async () => ({ events: [], history: [] }),
  logsOpen: async () => {},
  storesScan: async () => [],
  torlibSave: async () => null,
  ...(window.api || {}), // real functions from the app; the stubs above only fill gaps
};
const inElectron = !!window.api;
// ---------- where a downloaded game goes: ask which drive (when there's more than one), or use the one you said to always use ----------
async function pickInstallDrive(quiet) {
  const drives = (await pv.drivesList?.().catch(() => [])) || [];
  if (drives.length < 2) return '';
  const always = data.settings.installDrive;
  if (always && drives.some((d) => d.root === always)) return always;
  if (quiet) return '';
  const gb = (b) => (b / 1073741824).toFixed(b > 1073741824 * 100 ? 0 : 1);
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'drive-pick'; d.dir = 'rtl';
    d.innerHTML = `<h2>💾 وين أنزّل اللعبة؟</h2><div class="dp-list">${drives.map((x) => `<button class="dp" data-r="${esc(x.root)}"><b dir="ltr">${esc(x.root)}</b><i style="--p:${Math.round((1 - x.free / x.total) * 100)}%"></i><small>فاضي ${gb(x.free)} من ${gb(x.total)} GB</small></button>`).join('')}</div>
      <label class="check"><input type="checkbox" id="dpAlways"> استخدمه دايماً (تقدر تغيّره من الإعدادات ← متقدم)</label>
      <div class="actions"><button class="btn ghost" data-x>إلغاء</button></div>`;
    document.body.appendChild(d); d.showModal();
    let pick = null;
    d.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { pick = b.dataset.r; if (d.querySelector('#dpAlways').checked) { data.settings.installDrive = pick; save(); } d.close(); });
    d.querySelector('[data-x]').onclick = () => d.close();
    d.onclose = () => { d.remove(); res(pick); };
  });
}
if (window.api?.torAdd) { const raw = pv.torAdd; pv.torAdd = async (w, opts = {}) => { const dir = await pickInstallDrive(opts.quiet); if (dir === null) return { ok: false, error: 'ألغيت' }; return raw(w, dir || undefined); }; }

const uid = () => Math.random().toString(36).slice(2, 10);
// what a page's card says under its name
function pageCount(p, long) {
  if (p.type === 'gallery') { const n = window.Shots?.total?.(); return n ? `${cnt(n, 'لقطة')}` : 'لقطاتك'; }
  if (p.type === 'calendar') { const n = (data.events || []).length; return n ? `${cnt(n, 'موعد')}` : (long ? 'هجري وميلادي، مع تذكير وعد تنازلي' : 'ما فيه مواعيد'); }
  if (p.type === 'jalsa') return long ? 'مافيا، سين جيم، برا السالفة وغيرها، وكل واحد من جواله' : 'لك ولأصحابك';
  if (p.type === 'mods') { const n = (data.modsLog || []).length; const on = (data.modsLog || []).filter((m) => m.ok && !m.off).length; return n ? `${cnt(on, 'مود')}` : 'اسحب المود هنا'; }
  return p.items.length ? `${cnt(p.items.length, 'عنصر')}` : 'فاضية';
}

// ---------- Emulator platforms ----------
const PLATFORMS = {
  ps1: { label: 'بلايستيشن 1', exts: 'cue,chd,pbp,m3u,iso', args: '{rom}', thumbs: 'Sony - PlayStation' },
  ps2: { label: 'بلايستيشن 2', exts: 'iso,chd,cso,gz', args: '-fullscreen {rom}', thumbs: 'Sony - PlayStation 2' },
  ps3: { label: 'بلايستيشن 3', exts: 'eboot.bin', args: '--no-gui {rom}', thumbs: 'Sony - PlayStation 3' },
  psp: { label: 'PSP', exts: 'iso,cso,pbp,chd', args: '{rom}', thumbs: 'Sony - PlayStation Portable' },
  gc: { label: 'جيم كيوب / وي', exts: 'iso,rvz,gcm,wbfs,ciso,gcz', args: '-b -e {rom}', thumbs: 'Nintendo - GameCube' },
  switch: { label: 'سويتش', exts: 'nsp,xci', args: '{rom}', thumbs: '' },
  ps4: { label: 'بلايستيشن 4', exts: 'eboot.bin', args: '{rom}', thumbs: 'Sony - PlayStation 4' },
  '3ds': { label: 'نينتندو 3DS', exts: '3ds,cci,cxi', args: '{rom}', thumbs: 'Nintendo - Nintendo 3DS' },
  wiiu: { label: 'Wii U', exts: 'wua,wud,wux,rpx', args: '-f -g {rom}', thumbs: 'Nintendo - Wii U' },
  dc: { label: 'دريم كاست', exts: 'gdi,cdi,chd', args: '{rom}', thumbs: 'Sega - Dreamcast' },
  xbox: { label: 'إكس بوكس', exts: 'iso,xiso', args: '-full-screen -dvd_path {rom}', thumbs: 'Microsoft - Xbox' },
  x360: { label: 'إكس بوكس 360', exts: 'iso,xex,zar', args: '{rom} --fullscreen=true', thumbs: 'Microsoft - Xbox 360' },
  n64: { label: 'نينتندو 64', exts: 'z64,n64,v64', args: '{rom}', thumbs: 'Nintendo - Nintendo 64' },
  snes: { label: 'سوبر نينتندو', exts: 'sfc,smc', args: '{rom}', thumbs: 'Nintendo - Super Nintendo Entertainment System' },
  gba: { label: 'جيم بوي أدفانس', exts: 'gba', args: '{rom}', thumbs: 'Nintendo - Game Boy Advance' },
  nds: { label: 'نينتندو DS', exts: 'nds', args: '{rom}', thumbs: 'Nintendo - Nintendo DS' },
  other: { label: 'أخرى', exts: 'iso', args: '{rom}', thumbs: '' },
};
const splitArgs = (s) => (s.match(/"[^"]*"|\S+/g) || []).map((x) => x.replace(/^"|"$/g, ''));
// a game that only has its file's number for a name ("02547"), or the stand-in it shows until its name is known
const isNumberName = (n) => /^[\d\s._-]{4,}$/.test(String(n || '')) || /^لعبة .+ \(بدون اسم\)$/.test(String(n || ''));
const cleanRomName = (raw) => (raw.replace(/\s*[([].*?[)\]]/g, '').replace(/_/g, ' ').trim() || raw).replace(/^(.+?), (The|A|An)\b/, '$2 $1'); // "Legend of Zelda, The - X" -> "The Legend of Zelda - X"
const libretroCover = (sys, raw) => !sys ? '' :
  `https://raw.githubusercontent.com/libretro-thumbnails/${sys.replace(/ /g, '_')}/master/Named_Boxarts/${encodeURIComponent(raw.replace(/[&*/:`<>?\\|"]/g, '_'))}.png`;

// Steam artwork lives at a few addresses; newer games and demos only have some of them.
function nextSteamArt(url) {
  // Console box art (libretro): file names often lack the region tag the archive uses
  const lr = /^(https:\/\/raw\.githubusercontent\.com\/libretro-thumbnails\/[^/]+\/master\/Named_Boxarts\/)(.+)\.png$/.exec(url);
  if (lr) {
    const name = decodeURIComponent(lr[2]);
    const base = name.replace(/\s*\((USA|Europe|USA, Europe|Japan)\)$/, '');
    const order = ['', ' (USA)', ' (Europe)', ' (USA, Europe)', ' (Japan)'];
    const cur = order.findIndex((suf) => base + suf === name);
    const next = order[cur + 1];
    return next === undefined ? null : lr[1] + encodeURIComponent(base + next) + '.png';
  }
  let m = /cdn\.cloudflare\.steamstatic\.com\/steam\/apps\/(\d+)\/(library_600x900|library_hero)\.jpg/.exec(url);
  if (m) return `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${m[1]}/${m[2]}.jpg`;
  m = /store_item_assets\/steam\/apps\/(\d+)\/library_600x900\.jpg/.exec(url);
  if (m) return `https://cdn.cloudflare.steamstatic.com/steam/apps/${m[1]}/header.jpg`;
  m = /store_item_assets\/steam\/apps\/(\d+)\/library_hero\.jpg/.exec(url);
  if (m) return `https://cdn.cloudflare.steamstatic.com/steam/apps/${m[1]}/page_bg_generated_v6b.jpg`;
  return null;
}
// A picture that didn't come is asked for again (twice, a moment apart; or when the internet is back) before anything else is
// tried: one slow answer used to take it off the page, and the game was marked "no picture" for good.
const triedArt = (v) => typeof v === 'number' && Date.now() - v < 7 * 864e5; // looked elsewhere this week
function picAgain(img) {
  const src = img.getAttribute('src') || ''; if (!/^(https?|file):/i.test(src)) return false;
  const again = () => { if (!img.isConnected || img.getAttribute('src') !== src) return; img.removeAttribute('src'); img.src = src; };
  if (/^http/i.test(src) && !navigator.onLine) { img.classList.add('pic-wait'); img.addEventListener('load', () => img.classList.remove('pic-wait'), { once: true }); window.addEventListener('online', () => setTimeout(again, 1500), { once: true }); return true; }
  if ((img._again || 0) >= (/^file/i.test(src) ? 1 : 2)) return false;
  img.classList.add('pic-wait'); img.addEventListener('load', () => img.classList.remove('pic-wait'), { once: true }); // no broken-picture sign meanwhile
  img._again = (img._again || 0) + 1; setTimeout(again, img._again * 1500); return true;
}
// every other picture in the app (lists, windows, icons) gets the same second chance
document.addEventListener('error', (e) => { const t = e.target; if (t instanceof HTMLImageElement && !t.classList.contains('cov') && !t.closest('.collage')) if (picAgain(t)) e.stopImmediatePropagation(); }, true);
// a picture whose shape doesn't match its spot (a wide banner in a tall tile, tall box art in a wide or square one, a small logo) is
// shown whole over a blurred copy of itself, instead of a zoomed-in crop. All that just arrived are measured together, then changed
// together: one by one, each made the page measure itself again (239 covers = the page stuck for a moment).
const picQ = new Set(); let picT = 0;
function fitSoonPic(img) {
  picQ.add(img); if (picT) return;
  picT = requestAnimationFrame(() => {
    picT = 0;
    const all = [...picQ].filter((i) => i.isConnected).map((i) => { const c = i.closest('.cover'); return { i, c, w: c?.clientWidth || 0, h: c?.clientHeight || 0 }; }); picQ.clear();
    for (const { i, c, w, h } of all) {
      if (!c) continue;
      const ir = i.naturalWidth / Math.max(1, i.naturalHeight), tr = (w || 1) / Math.max(1, h || 1);
      const slack = tr < .9 ? 1.08 : 1.3, wide = !!w && (ir > tr * slack || ir < tr / slack || i.naturalWidth < 160); // (box art: whole, always)
      if (wide) c.style.setProperty('--wbg', `url("${i.src.replace(/"/g, '%22')}")`);
      c.classList.toggle('wide', wide);
      c.classList.toggle('logo', /logo/i.test(i.src)); // just a logo (no box art anywhere): put it on a light card so it reads
    }
  });
}
function wireImages(root) {
  root.querySelectorAll('img.app-icon').forEach((img) => { img.onerror = () => { const c = img.parentElement; img.remove(); if (c && !c.querySelector('.initial')) c.insertAdjacentHTML('beforeend', `<span class="initial">${esc((c.closest('[data-item]') && findItem(c.closest('[data-item]').dataset.item)?.item.name || '?')[0])}</span>`); }; });
  root.querySelectorAll('img.cov, .collage img').forEach((img) => {
    // Some art addresses never answer instead of failing: one you're looking at that is still empty after a while counts as failed.
    const inSight = () => { const r = img.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
    const watch = () => { clearTimeout(img._t); img._t = setTimeout(() => { if (img.isConnected && !img.naturalWidth && (img.complete || inSight())) img.onerror(); }, 20000); };
    img.onload = () => { clearTimeout(img._t); fitSoonPic(img); };
    if (img.complete && img.naturalWidth) img.onload();
    watch();
    img.onerror = () => {
      clearTimeout(img._t);
      if (picAgain(img)) { watch(); return; }
      if (img._failed?.has(img.src)) return;
      (img._failed ||= new Set()).add(img.src);
      const n = nextSteamArt(img.src);
      if (n) { img._again = 0; img.src = n; watch(); return; }
      const id = img.closest('[data-item]')?.dataset.item; // read before the picture leaves the page
      img.remove();
      const it = id && findItem(id)?.item;
      if (it && isWeb(it.target) && it.image && toImageUrl(it.image) !== '' && navigator.onLine && it.imgBad !== it.image && img._failed.has(toImageUrl(it.image))) { it.imgBad = it.image; save(); if (it.epImg) { renderSoon(); return; } }
      // a Steam game, or a picture from Steam's store (newer games keep theirs at another address the store API knows)
      const m = it && (/^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(it.target || '') || /steamstatic\.com\/steam\/apps\/(\d+)\//.exec(it.image || ''));
      if (it && !triedArt(it.artTried) && !triedArt(it.artTried2) && !it.rom) pv.log(`art: ${it.name} has no Steam picture, looking elsewhere (${it.target})`);
      if (!it) return;
      if (it.rom) { // a console game whose box art isn't in the archive under that name: look it up by name and console
        if (triedArt(it.artTried2)) return; it.artTried2 = Date.now(); save();
        pv.findCover(`${it.name} ${it.platformLabel || ''}`.trim()).then((a) => { pv.log(`art (console): ${it.name} -> ${a?.image || 'none'}`); if (a?.image) { it.image = a.image; save(); renderSoon(); } });
        return;
      }
      const use = (a) => { if (!a?.image || a.image === it.image) return false; it.image = a.image; if (a.hero) it.hero = a.hero; save(); renderSoon(); return true; };
      if (m && !triedArt(it.artTried)) {
        it.artTried = Date.now(); save();
        pv.steamApp(m[1]).then(async (a) => { if (!use(a) && !use(await pv.findCover(it.name))) { it.artTried2 = Date.now(); use(await pv.findCover(it.name, true)); } });
      } else if (!triedArt(it.artTried2)) {
        // even the store pictures failed: look past Steam (Wikipedia, then a web picture search)
        it.artTried2 = Date.now(); save();
        pv.findCover(it.name, /steamstatic|steampowered/.test(it.image || '')).then((a) => { pv.log(`art: ${it.name} -> ${a?.image || 'none'}`); use(a); });
      }
    };
  });
}
const APP_LIKE = /wallpaper engine|soundpad|steamvr|obs studio|aseprite|blender|rpg maker|fps monitor|lossless scaling|spacewar/i;

const DEFAULT_DATA = () => ({
  version: 2,
  theme: 'glass',
  settings: { voiceModel: 'small' },
  ratingCriteria: ['الجرافيكس', 'الجيم بلاي', 'القصة', 'الساوند تراك'],
  pages: [
    { id: 'games', type: 'games', name: 'ألعاب', icon: '🎮', items: [] },
    { id: 'emu', type: 'emu', name: 'محاكيات', icon: '🕹️', items: [], platforms: [] },
    { id: 'watch', name: 'مشاهدة', icon: '🎬', items: [
      { id: uid(), name: 'YouTube', target: 'https://www.youtube.com', image: '', categories: [], voice: 'يوتيوب' },
      { id: uid(), name: 'Netflix', target: 'https://www.netflix.com', image: '', categories: [], voice: 'نتفلكس', external: true },
      { id: uid(), name: 'Disney+', target: 'https://www.disneyplus.com', image: '', categories: [], voice: 'ديزني', external: true },
      { id: uid(), name: 'Shahid', target: 'https://shahid.mbc.net', image: '', categories: [], voice: 'شاهد', external: true },
      { id: uid(), name: 'Prime Video', target: 'https://www.primevideo.com', image: '', categories: [], voice: 'برايم', external: true },
      { id: uid(), name: 'OSN+', target: 'https://osnplus.com', image: '', categories: [], voice: 'او اس ان' },
      { id: uid(), name: 'Crunchyroll', target: 'https://www.crunchyroll.com', image: '', categories: [], voice: 'كرنشي رول' },
      { id: uid(), name: 'Twitch', target: 'https://www.twitch.tv', image: '', categories: [], voice: 'تويتش' },
    ] },
    { id: 'music', name: 'الموسيقى', icon: '🎵', items: [] },
    { id: 'apps', type: 'apps', name: 'تطبيقات', icon: '🧰', items: [] },
    { id: 'mods', type: 'mods', name: 'مودات وتعريبات', icon: '🧩', items: [] },
    { id: 'gallery', type: 'gallery', name: 'اللقطات', icon: '📸', items: [] },
  ],
});

function migrate(d) {
  if (!d || !Array.isArray(d.pages)) return DEFAULT_DATA();
  const def = DEFAULT_DATA();
  d.settings = { ...def.settings, ...(d.settings || {}) };
  if (d.settings.spWeb && !d.settings.spWebAsked) d.settings.spWeb = false; // asked: Spotify plays in the app, not Brave (can still re-enable in settings)
  d.settings.spWebAsked = true;
  { const m = d.pages.find((p) => p.id === 'music'); if (m && /^(سبوتيفاي|spotify)$/i.test(m.name || '')) m.name = 'الموسيقى'; } // (any program now, not only Spotify)
  { const g = d.pages.find((p) => p.id === 'gallery'); if (g?.name === 'الصور') g.name = 'اللقطات'; } // (a name you typed yourself stays)
  if (!d.settings.music && d.spLists?.length) d.settings.music = { id: 'spotify' }; // already uses it
  // asked (26 Dec): songs are picked and played inside the app, with nothing opening behind it. Once; any other program is still a press away
  if (!d.tunesV1) { d.tunesV1 = true; if (!d.settings.music || d.settings.music.id === 'spotify') { d.settings.music = { id: 'sb' }; d.settings.spWeb = false; if (d.pages && !d.pages.some((p) => p.id === 'music') && !(d.removedPages || []).includes('music')) d.pages.push({ id: 'music', name: 'الموسيقى', icon: '🎵', items: [] }); } }
  if (!d.settings.voiceChosen) d.settings.voiceModel = 'small'; // better Arabic; user can switch in settings
  if (!d.ratingCriteria) d.ratingCriteria = def.ratingCriteria;
  const games = d.pages.find((p) => p.id === 'games'); if (games && !games.type) games.type = 'games';
  for (const id of ['emu', 'apps', 'mods', 'gallery']) {
    if (d.pages.some((p) => p.id === id) || (d.removedPages || []).includes(id)) continue;
    const tpl = def.pages.find((p) => p.id === id);
    const at = id === 'emu' ? Math.min(1, d.pages.length) : d.pages.length;
    d.pages.splice(at, 0, tpl);
  }
  d.version = 2;
  return d;
}

// Names in order: the Arabic ones first, then the English ones (numbers and the rest go with the English)
const byName = (a, b) => /^[^\p{L}\p{N}]*\p{Script=Arabic}/u.test(b) - /^[^\p{L}\p{N}]*\p{Script=Arabic}/u.test(a) || String(a).localeCompare(String(b), 'ar', { numeric: true, sensitivity: 'base' });
const avgRating = (i) => {
  const v = Object.values(i.ratings || {}).filter((n) => typeof n === 'number');
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
// a Steam game played on more than one account of this PC: "each on its own" shows every account's hours
const accHours = (i) => {
  if ((data.steamTimeMode || 'split') !== 'split') return '';
  const off = new Set(data.skipAccounts || []);
  const e = Object.entries(i.steamByAcc || {}).filter(([k, v]) => v > 0 && !off.has(k));
  if (e.length < 2) return '';
  return e.sort((a, b) => b[1] - a[1]).map(([k, v]) => `${accName(k)}: ${fmtTime(v)}`).join(' | ');
};
// The hours of a game. Steam keeps its own count, which already has the time you played from here, so the two are never
// added together (that doubled the hours): the bigger one counts. With an account taken out, only Steam's count of the
// accounts that stay is used (this app can't tell whose account was signed in when it timed a game).
// Games from other stores (Battle.net, EA, Ubisoft, emulators…) only have the time this app timed.
const playMinutes = (i) => {
  const mine = Math.round((i.playtime || 0) / 60);
  if (i.steamMinutes === undefined) return mine;
  return (data.skipAccounts || []).some((k) => k.startsWith('steam:')) && i.steamByAcc ? (i.steamMinutes || 0) : Math.max(mine, i.steamMinutes || 0);
};
// an account's name, never an e-mail address
const accName = (k) => { const n = String((data.accNames || {})[k] || ''); return !n || n.includes('@') ? 'حساب ' + k.replace('steam:', '').slice(-4) : n; };
const fmtTime = (m) => m >= 60 ? `${Math.floor(m / 60)} س${m % 60 ? ` ${m % 60} د` : ''}` : `${m} د`;
// Which season / episode a site is on, read from the page's title and address ("الموسم الاول الحلقة 17", "S02E05",
// ".../season-1/episode-10", "الحلقة-10"). Shown on the Watch tiles, "كمّل من وين وقفت" and the "watch with me" page.
const decodeURIComponentSafe = (u) => { try { return decodeURIComponent(u || ''); } catch { return u || ''; } };
const AR_ONES = ['', 'الاول|الحادي', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'].map((x) => new RegExp(`^(${x || '-'})$`)), AR_TENS = { 'عشر': 10, 'العشرون': 20, 'العشرين': 20, 'الثلاثون': 30, 'الثلاثين': 30 };
// "الثاني" → 2, "الثاني عشر" → 12, "الحادي والعشرون" → 21, "العشرون" → 20
function arNum(words) {
  const [a, b] = String(words || '').replace(/[أإآ]/g, 'ا').replace(/ى(?=\s|$)/g, 'ي').trim().split(/\s+و?\s*/), n = Math.max(0, AR_ONES.findIndex((re) => re.test(a)));
  return AR_TENS[a] || (n ? n + (n < 10 && AR_TENS[b] || 0) : null);
}
function epOf(title, url) {
  let u = ''; try { u = decodeURIComponent(url || ''); } catch { u = url || ''; }
  const t = `${title || ''} ${u.replace(/[/_+.=?&-]+/g, ' ')}`.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/الحلقه/g, 'الحلقة'); // ٥ → 5
  const num = (x) => (x == null ? null : /^\d+$/.test(x) ? Number(x) : arNum(x)), W = '(\\d{1,2}|ال\\S+(?:\\s+(?:عشر|و\\s?ال(?:عشر|ثلاث)(?:ون|ين)))?)';
  let se = /\bs(?:eason)?\s*0*(\d{1,2})\s*e(?:p(?:isode)?)?\s*0*(\d{1,4})\b/i.exec(t) || /\b(\d{1,2})x(\d{2,3})\b/i.exec(t);
  let e = se ? Number(se[2]) : num((/(?:الحلقة|حلقة)\s*(\d{1,4})/.exec(t) || /\b(?:episode|ep)\.?\s*#?\s*0*(\d{1,4})\b/i.exec(t) || [])[1]);
  let s = se ? Number(se[1]) : num((new RegExp('(?:الموسم|موسم)\\s*' + W).exec(t) || /\bseason\s*0*(\d{1,2})\b/i.exec(t) || (e && new RegExp('الجزء\\s*' + W).exec(t)) || [])[1]); // ("الجزء الثاني" is a season only next to an episode: a film has parts too)
  if (!s && !e) return '';
  return [s ? `الموسم ${s}` : '', e ? `الحلقة ${e}` : ''].filter(Boolean).join(' • ');
}
window.epOf = epOf;
const niceName = (n) => String(n || '').replace(/\s*[™®©]\s*/g, ' ').replace(/\s+([:,])/g, '$1').trim(); // "Rocket League®": the mark jumped to the wrong side in Arabic
const coverHtml = (i, cls = '') => {
  if (i.noArt) return `<div class="cover ${cls}"><span class="initial nm"><b dir="auto">${esc(niceName(i.name) || '?')}</b></span></div>`; // you took the picture off: just the name
  if (!i.image && i.icon) return `<div class="cover icon-cover ${cls}"><div class="icon-glow" style="background-image:url('${esc(i.icon)}')"></div><img class="app-icon" src="${esc(i.icon)}" alt=""></div>`;
  return `<div class="cover ${cls}">${itemPic(i) ? `<img class="cov" src="${esc(toImageUrl(itemPic(i)))}" alt="" loading="lazy" decoding="async">` : ''}<span class="initial nm"><b dir="auto">${esc(niceName(i.name) || '?')}</b></span></div>`;
};

const THEMES = [ // the ids are saved in people's data: keep the ids
  { id: 'glass', name: 'زجاجي', about: 'زجاج شفاف وأضواء هادية' },
  { id: 'aero', name: 'Frutiger Aero', about: 'سماء صافية وأزرار لمّاعة' },
  { id: 'wood', name: 'كلاسيك خشبي', about: 'خشب ونحاس وشمس العصر' },
  { id: 'jazz', name: 'جاز', about: 'ستارة مخمل ومايك قديم' },
  { id: 'neon', name: 'نيون', about: 'شمس نيون وشبكة بنفسجية' },
  { id: 'calm', name: 'هادئ', about: 'بحيرة وجبال بألوان ناعمة' },
  { id: 'classic', name: 'ويندوز قديم', about: 'نوافذ رمادية وغيوم بكسل' },
  { id: 'cyber', name: 'سايبربانك', about: 'أبراج تحت المطر وخط أصفر' },
  { id: 'miami', name: 'غروب ميامي (ستايل GTA 6)', about: 'نخل وبحر وقت المغرب' },
  { id: 'farm', name: 'مزرعة (ستايل ستاردو)', about: 'مزرعة بكسل ونهار مشمس' },
  { id: 'blocks', name: 'مكعبات (ستايل ماينكرافت)', about: 'جزيرة مبنية مكعب مكعب' },
  { id: 'arcade', name: 'أركيد قديم', about: 'صف أجهزة وشاشات مضيئة' },
  { id: 'souls', name: 'ظلام ونار (ستايل سولز)', about: 'قلعة مهجورة ونار وحيدة' },
  { id: 'pirate', name: 'بحر القراصنة (ستايل ون بيس)', about: 'سفينة شراعية وبحر مفتوح' },
  { id: 'najdi', name: 'نجدي', about: 'بيوت طين ونخل وهلال' },
  { id: 'vintage', name: 'كلاسيك غامق (فينتج)', about: 'فينيل على طاولة خشب' },
  { id: 'night', name: 'المناوبة الليلية (رعب خفيف)', about: 'ممر فاضي ولمبة وحدة' },
  { id: 'wizard', name: 'مدرسة السحر', about: 'قلعة مضيئة تحت القمر' },
  { id: 'plain', name: 'بدون ثيم (فاتح وبسيط)', about: 'فاتح وبدون رسمات' },
  { id: 'plaindark', name: 'بدون ثيم (غامق وبسيط)', about: 'غامق وبدون رسمات' },
];

let data;
let currentPageId = null;
let currentFilter = 'all'; // 'all' | category | '__top'
let openItem = null;
const selection = new Set(); // items picked with Shift / Ctrl + click
let lastPicked = null;
let saveTimer;
let paths = { mods: '' };

const view = $('#view');

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => pv.save(data), 250);
}
function page(id = currentPageId) { return data.pages.find((p) => p.id === id); }
function findItem(itemId) {
  for (const p of data.pages) { const it = (p.items || []).find((i) => i.id === itemId); if (it) return { page: p, item: it }; }
  return null;
}
const allItems = () => data.pages.flatMap((p) => p.items || []);
// Anything you delete is remembered, so imports and folder scans never bring it back
const itemKey = (i) => i.emuId ? 'emu:' + i.emuId : i.rom ? 'rom:' + i.rom.toLowerCase() : 't:' + String(i.target || '').toLowerCase() + (i.args ? '|' + JSON.stringify(i.args) : '');
// a Retro Project game is the same game whichever of its files it points at ("x.exe", "x.rpsaexe", another copy inside): its folder
const retroKey = (i) => { const m = /[\\/]Retro Project[\\/]PC Game[\\/]([^\\/]+)/i.exec(i.target || ''); return m ? 'retro:' + m[1].toLowerCase() : ''; };
const isRemoved = (i) => !!(data.removed && (data.removed[itemKey(i)] || (retroKey(i) && data.removed[retroKey(i)]) || data.removed[itemKey(i).replace(/\.(exe|bin|iso|md)$/, '.rpsa$1')] || data.removed[itemKey(i).replace(/\.rpsa(\w+)$/, '.$1')]));
// a Retro Project game you want again: its "deleted" mark goes, whichever of the folder's files it was written for
function retroForgive(i) {
  const k = retroKey(i); if (!k || !data.removed) return;
  const dir = '\\retro project\\pc game\\' + k.slice(6) + '\\';
  for (const x of Object.keys(data.removed)) if (x === k || (x.startsWith('t:') && x.includes(dir))) delete data.removed[x];
}
const retroSkipSaid = new Set(); // a Retro game left out is written in the log, once each
function forgetItem(i) {
  (data.removed ||= {})[itemKey(i)] = Date.now();
  if (retroKey(i)) data.removed[retroKey(i)] = Date.now();
  const sid = /^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(i.target || '')?.[1] || i.wasSteam; // a Steam game is remembered by its id, installed or not
  if (sid) data.removed['t:steam://rungameid/' + sid] = data.removed['t:steam://install/' + sid] = Date.now();
}
function deleteItems(list) {
  const set = new Set(list);
  for (const i of list) forgetItem(i);
  for (const p of data.pages) p.items = p.items.filter((i) => !set.has(i));
  save();
}
// ---------- A Retro Project game you delete: packed and kept, or gone from the disk, or only off the list (keep.js) ----------
const isRetroGame = (i) => !!pv.keepWipe && !i.owned && !i.store && /^[a-z]:[\\/]Retro Project[\\/](?!Playnite[\\/])[^\\/]+[\\/]/i.test(i.rom || i.target || '');
const fromRetro = (i) => i.source === 'Retro Project' || !!i.keep || /^[a-z]:[\\/]Retro Project[\\/](?!Playnite[\\/])/i.test(i.rom || i.target || i.romWas || ''); // the "ريترو" chip: installed, packed or in the library
const isKept = (i) => !!(i.keep && i.owned && !i.target && !i.rom); // packed, waiting for you
const keepJobs = new Map(); // id → { step, pct } while it packs or unpacks
const keepText = (i) => { const j = keepJobs.get(i.id); return j ? (j.step === 'wait' ? '⏳ بالدور' : j.step === 'wipe' ? '🗑 تنحذف' : `📦 تتجهز ${j.pct || 0}%`) : isKept(i) ? '📦 مضغوطة' : ''; };
const keepBadge = (i) => { const t = keepText(i); return t ? `<span class="keep-badge" data-keep="${i.id}">${t}</span>` : ''; };
const keepAsk = (i) => ({ id: i.id, name: i.name, target: i.target || '', rom: i.rom || '', others: allItems().filter((x) => x !== i && /[\\/]Retro Project[\\/]/i.test(x.rom || x.target || '')).map((x) => x.rom || x.target) });
pv.onKeep?.((m) => {
  const i = findItem(m.id)?.item; if (!i) return;
  if (m.step !== 'end' && keepJobs.has(m.id)) { keepJobs.set(m.id, m); document.querySelectorAll(`[data-keep="${m.id}"]`).forEach((b) => { b.textContent = keepText(i); }); }
});
const keepDraw = () => { save(); if (currentPageId === 'games') renderPage(); };
// off the installed list, down to "مكتبتي", with its play time, rating and picture
function toLibrary(i, keep) { i.retroAt = i.rom || i.target || i.retroAt || ''; i.target = ''; delete i.rom; delete i.romWas; delete i.icon; i.source ||= 'Retro Project'; i.owned = true; i.down = Date.now(); if (keep) i.keep = keep; else delete i.keep; }
// Deleting means deleting: every file of it leaves the disk. Its tile stays (hours, rating, picture, the saves inside its folder),
// and downloading it from Retro again brings the same tile back ready. "forever": the tile goes too
async function retroDelete(list, forever) {
  list = list.filter((i) => !keepJobs.has(i.id)); if (!list.length) return toast('شغّال عليها الحين، انتظر لين يخلص');
  const one = list.length === 1, d = document.createElement('dialog'); d.className = 'risk-dlg keep-dlg'; d.dir = 'rtl';
  d.innerHTML = `<h2>${one ? `تحذف "${esc(list[0].name)}"؟` : `تحذف ${cnt(list.length, 'لعبة')}؟`}</h2><p class="kd-size">أحسب المساحة…</p>
    <p>${forever ? 'تنمسح ملفاتها من الجهاز، ويروح كرتها وساعاتها من البرنامج.' : 'تنمسح ملفاتها كلها من الجهاز. يبقى كرتها وساعاتك وتقدّمك بس، ولما تحمّلها من ريترو مرة ثانية ترجع جاهزة لحالها (تحميلها يحتاج اشتراكك شغّال).'}</p>
    <button class="btn ghost danger" data-do="wipe"><b>🗑 احذفها</b></button>
    <button class="btn ghost" data-do=""><b>إلغاء</b></button>`;
  document.body.appendChild(d); d.showModal();
  Promise.all(list.map((i) => pv.keepInfo(keepAsk(i)).catch(() => null))).then((r) => { const n = r.reduce((t, x) => t + (x?.size || 0), 0), e = d.querySelector('.kd-size'); if (n) e.innerHTML = `يفضى لك <bdi dir="ltr">${torHuman(n) || '<1 MB'}</bdi>`; else e.textContent = r.some((x) => x?.ok) ? '' : 'ملفاتها مو موجودة في الجهاز أصلًا.'; });
  d.querySelectorAll('[data-do]').forEach((b) => { b.onclick = () => d.close(b.dataset.do); });
  const pick = await new Promise((res) => { d.onclose = () => { d.remove(); res(d.returnValue); }; });
  if (!pick) return;
  selection.clear(); drawSelection();
  await pv.savesBackup?.().catch(() => {});
  for (const i of list) keepJobs.set(i.id, { step: 'wipe' }); renderPage();
  await Promise.all(list.map(async (i) => {
    const r = await pv.keepWipe(keepAsk(i)).catch((e) => ({ ok: false, msg: e.message }));
    keepJobs.delete(i.id);
    if (r?.ok || r?.gone) {
      if (forever) { if (r.saves) pv.keepDrop(r.saves); deleteItems([i]); } else { toLibrary(i); if (r.saves) i.saves = r.saves; }
      data.missing = (data.missing || []).filter((x) => x !== i.id);
      toast(`🗑 انحذفت ${i.name}${r.size ? `، وفضى لك ${torHuman(r.size)}` : ''}`, 7000);
    } else toast(`${i.name}: ${r?.msg || 'ما قدرت'}. ما انحذف منها شي`, 8000);
    keepDraw();
  }));
  pushRemote();
}
// deleted here (or inside Retro), and downloaded again: the same tile, with its hours, rating and saves
const goneRetro = (i) => i.owned && !i.target && !i.rom && !isKept(i) && !!(i.retroAt || i.source === 'Retro Project');
async function retroBack(i, target, rom) {
  i.target = target; if (rom) i.rom = rom; i.owned = false; delete i.down; delete i.retroAt;
  data.missing = (data.missing || []).filter((x) => x !== i.id); retroForgive(i); if (data.removed) delete data.removed[itemKey(i)];
  if (i.saves) { const r = await pv.keepSaves({ file: i.saves, target }).catch(() => null); if (r?.ok) delete i.saves; }
  save(); render(); toast(`✅ ${i.name} رجعت جاهزة، بساعاتها وتقدّمك`, 8000); pv.log(`retro: back again ${i.name}`);
}
// pressing it: Retro opens, and its name is ready to paste in the search there
async function openRetro(i) {
  const root = /^(.*?[\\/]Retro Project)[\\/]/i.exec(i.retroAt || '')?.[1] || 'C:\\Retro Project';
  const err = await pv.launch(root + '\\Playnite\\Retro Project.exe'); if (err) return toast('ما لقيت برنامج ريترو في جهازك');
  await pv.copyText?.(i.name); toast(`فتحت لك ريترو ونسخت اسم "${i.name}". الصقه في البحث وحمّلها، وترجع هنا جاهزة لحالها`, 9000);
}
// a packed game you press: unpacked where it was, ready to play
async function keepBack(i) {
  if (keepJobs.has(i.id)) return toast('شغّال عليها الحين، انتظر لين يخلص');
  if (!confirm(`"${i.name}" مضغوطة عندك. أفك الضغط وأجهّزها؟ (تاخذ ${torHuman(i.keep.full)})`)) return;
  keepJobs.set(i.id, { step: 'wait' }); renderPage(); toast(`📦 أجهّز ${i.name}، وأقول لك لما تصير جاهزة`, 5000);
  const r = await pv.keepRestore({ id: i.id, file: i.keep.file }).catch((e) => ({ ok: false, msg: e.message }));
  keepJobs.delete(i.id);
  if (r?.ok || r?.there) {
    i.target = r.target; if (r.rom) i.rom = r.rom; i.owned = false; delete i.down; if (r.ok) delete i.keep;
    retroForgive(i); if (data.removed) { delete data.removed[itemKey(i)]; delete data.removed['t:' + i.target.toLowerCase()]; }
    data.missing = (data.missing || []).filter((x) => x !== i.id);
    toast(`✅ ${i.name} جاهزة، شغّلها متى ما تبي`, 8000);
  } else { if (r?.gone) delete i.keep; toast(`${i.name}: ${r?.msg || 'ما قدرت أفك الضغط'}`, 8000); }
  keepDraw(); pushRemote();
}
const keptNote = (list) => (list.some(isKept) ? '\n\nملفها المضغوط ينحذف معها، وما ترجع إلا بتحميل جديد.' : '');
const keepDropAll = (list) => list.forEach((i) => { if (isKept(i)) pv.keepDrop(i.keep.file); if (i.saves) pv.keepDrop(i.saves); });
// at start: every archive on the disk has its game in the library (the app was closed right as it finished, a merged tile…)
async function keepCheck() {
  let n = 0;
  for (const k of await pv.keepList?.().catch(() => []) || []) {
    if (keepJobs.has(k.id) || allItems().some((i) => i.keep?.file === k.keep.file)) continue;
    const i = findItem(k.id)?.item || allItems().find((x) => isGameItem(x) && gameKey(x.name) === gameKey(k.name));
    if (i && (k.still || (!i.owned && i.id !== k.id))) i.keep = k.keep; // still installed: only remembered
    else if (i) toLibrary(i, k.keep);
    else { const it = { id: k.id, name: k.name, categories: [], voice: '', source: 'Retro Project' }; toLibrary(it, k.keep); page('games')?.items.push(it); autoCoverFor(it, false); }
    n++;
  }
  if (n) { pv.log(`keep: ${n} packed games put back in the library`); keepDraw(); }
}
if (pv.keepList) setTimeout(function go() { data ? keepCheck() : setTimeout(go, 3000); }, 12000);

// Ratings, trophies and play time belong to games (not programs or websites)
const isGameItem = (i, p = findItem(i.id)?.page) => !!p && !i.store && (p.type === 'games' || (p.type === 'emu' && !i.emuId) || p.type === 'owned');

// ---------- Background (game artwork crossfade) ----------
const layers = [...document.querySelectorAll('.bg-layer')];
let activeLayer = 0, currentBg = '';
function setBackground(url) {
  if (url === currentBg) return;
  currentBg = url;
  const bg = $('#bg');
  if (!url) { layers.forEach((l) => l.classList.remove('on')); bg.classList.remove('has-image'); return; }
  const next = layers[1 - activeLayer];
  const img = new Image();
  img.onerror = () => { const n = nextSteamArt(img.src); if (n && currentBg === url) img.src = n; };
  img.onload = () => {
    if (currentBg !== url) return;
    next.style.backgroundImage = `url("${img.src}")`;
    next.classList.add('on');
    layers[activeLayer].classList.remove('on');
    activeLayer = 1 - activeLayer;
    bg.classList.add('has-image');
  };
  img.src = url;
}

// ---------- Navigation ----------
function clearSpecialViews() { if (window.SB) { SB.moodView = null; SB.ratingsView = null; } }
var musWant = ''; // 'pick' = the music page is showing the list of programs
function goHome() { musWant = ''; currentPageId = null; clearSpecialViews(); closeWebIfOpen(); window.closeDetail?.(); render(); }
const jalsaPage = () => ({ id: 'jalsa', type: 'jalsa', name: 'ألعاب الجلسة', icon: '🎲', items: [] });
function openJalsa() { let p = data.pages.find((x) => x.type === 'jalsa'); if (!p) { p = jalsaPage(); data.pages.push(p); data.removedPages = (data.removedPages || []).filter((x) => x !== 'jalsa'); save(); } goPage(p.id); }
function goPage(id, filter = 'all') { if (!page(id)) return; if (id !== 'music') musWant = ''; clearSpecialViews(); currentPageId = id; currentFilter = filter; closeWebIfOpen(); if (!document.getElementById('detail')?.hidden) window.closeDetail?.(); render(); }

// ---------- Rendering ----------
// Things that finish in the background (a cover found, a game added, a sync…) draw the page again. That used to throw you back
// to the top and drop the artwork you were looking at. Now the same page drawn again keeps its scroll, its background and
// what you had selected; and while a site is open nothing behind it is drawn at all (it's drawn when you come back).
let viewKey = '', renderWaits = false;
const viewNow = () => [currentPageId || 'home', currentFilter, currentPageId === 'games' ? gamesTab + gameDev : '', window.SB?.moodView || '', window.SB?.ratingsView || ''].join('|');
function keepPlace(draw) {
  const key = viewNow(), same = key === viewKey && view.children.length > 0;
  const at = same ? view.scrollTop : 0, f = same && view.contains(document.activeElement) ? document.activeElement : null;
  const mark = f && (f.dataset?.item ? `[data-item="${f.dataset.item}"]` : f.id ? '#' + CSS.escape(f.id) : ''), sel = f && f.id === 'pgSearch' ? f.selectionStart : null;
  viewKey = key;
  draw(same);
  if (!same) { view.scrollTop = 0; return; }
  if (view.scrollTop !== at) view.scrollTop = at;
  if (mark) { const el = view.querySelector(mark); if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); if (sel !== null) try { el.setSelectionRange(sel, sel); } catch {} } }
}
let soonT = 0;
const renderSoon = () => { clearTimeout(soonT); soonT = setTimeout(render, 400); }; // covers arrive one after another: drawn together, not once each
function render() {
  if (!$('#webWrap').hidden) { renderWaits = true; document.body.dataset.theme = data.theme; return; }
  renderWaits = false;
  keepPlace(renderNow);
}
function renderNow(same) {
  document.body.dataset.theme = data.theme;
  window.applyScene?.(data.theme);
  document.body.classList.toggle('art-strong', !!data.settings?.artStrong);
  const p = currentPageId ? page() : null; window.Jalsa?.place?.(p?.type === 'jalsa');
  document.body.classList.toggle('home', !p);
  $('#backBtn').hidden = !p;
  $('#importBtn').hidden = !(p && (p.type === 'games' || p.type === 'apps'));
  $('#emuBtn').hidden = !(p && p.type === 'emu');
  $('#addBtn').hidden = true; // adding happens from the + tile / card
  if (p) $('#title').innerHTML = `${pageIcon(p, 'title-ico')}<span>${esc(p.name)}</span>`; else $('#title').textContent = greeting();
  $('#subtitle').textContent = p ? pageCount(p, true) : [new Date().toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { weekday: 'long', day: 'numeric', month: 'long' }), new Date().toLocaleDateString(LOC('ar-SA-u-ca-islamic-umalqura-nu-latn'), { day: 'numeric', month: 'long' }), window.nextEventLine?.() || ''].filter(Boolean).join(window.I18n?.en?.() ? ' • ' : '، ');
  if (!same) setBackground('');
  renderDrawer();
  window.SB?.drawTop();
  document.body.classList.toggle('special-view', !!(window.SB && (SB.moodView || SB.ratingsView)));
  if (!p && window.SB?.ratingsView && SB.renderRatings()) return;
  if (!p && window.SB?.moodView && SB.renderMood()) return;
  p ? drawPage() : renderHome();
  readTone();
}
// light or dark writing in this theme: the soft layer between the drawing and the page follows it
function readTone() { try { const m = getComputedStyle(view).color.match(/[\d.]+/g).map(Number); document.body.classList.toggle('dark-ink', (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000 < 128); } catch {} }

function greeting() {
  const h = new Date().getHours(), n = data?.user?.name ? ` يا ${data.user.name}` : '';
  return h < 5 ? `سهران${n}؟ 🌙` : h < 12 ? `صباح الخير${n} ☀️` : h < 18 ? `هلا${n} 👋` : `مساء الخير${n} 🌆`;
}

let homeFocus = 0;
const itemPic = (i) => (i.image && i.imgBad !== i.image ? i.image : i.epImg || ''); // its own picture, unless that address is dead
const pageArt = (p) => p.items.find((i) => !i.noArt && (i.hero || (i.image && i.imgBad !== i.image)));

// one thing to carry on with: its picture, the episode, and a bar with how much is left
function resumeCard({ attrs, name, img, ep, t, d }) {
  const pct = t && d ? Math.min(100, Math.round((t / d) * 100)) : 0, left = t && d && d > t ? Math.round((d - t) / 60) : 0;
  return `<div class="resume" tabindex="0" draggable="true" data-row="resume" ${attrs}>
      <div class="thumb">${img ? `<img class="cov" src="${esc(toImageUrl(img))}" alt="" decoding="async">` : ''}<span>${esc([...String(name || '?')][0])}</span></div>
      <div class="rs-tx"><b dir="auto">${esc(niceName(name))}</b><small dir="auto">${esc(ep)}</small>
        ${pct ? `<i class="rs-bar" style="--p:${pct}%"></i><small class="rs-left">${pct >= 93 ? 'خلصت تقريبًا' : left >= 1 ? `باقي ${cnt(left, 'دقيقة')}` : 'باقي أقل من دقيقة'}</small>` : t ? `<small class="rs-left">وقفت عند <bdi>${fmtClock(t)}</bdi></small>` : ''}</div>
      <span class="rs-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
    </div>`;
}
const NOT_TITLE = /^\s*(just a moment|attention required|please wait|one moment|checking your browser|لحظة)/i; // the site's guard page, not the episode's name
function renderHome() {
  const items = allItems();
  // "آخر ما فتحت" / "كمّل من وين وقفت": you can take a card off the row (it comes back the next time you open it)
  // and drag cards into your own order; nothing is deleted from the PC
  const hidden = (row, key, at) => { const h = data.homeHide?.[row]?.[key]; return h && (at || 0) <= h; };
  const arrange = (row, list, key) => { const o = data.homeOrder?.[row] || []; const pos = (x) => { const i = o.indexOf(key(x)); return i < 0 ? -1 : i; }; return list.map((x, n) => [x, n]).sort(([a, n1], [b, n2]) => { const pa = pos(a), pb = pos(b); if (pa < 0 && pb < 0) return n1 - n2; if (pa < 0) return -1; if (pb < 0) return 1; return pa - pb; }).map(([x]) => x); };
  const resumable = arrange('resume', items.filter((i) => isWeb(i.target) && i.lastUrl && (i.lastUrl !== i.target || i.lastTime) && !hidden('resume', i.id, i.lastOpened))
    .sort((a, b) => (b.lastOpened || 0) - (a.lastOpened || 0)).slice(0, 6), (i) => i.id);
  const recent = arrange('recent', items.filter((i) => !isWeb(i.target) && i.lastOpened && findItem(i.id)?.page.type !== 'mods' && !(data.missing || []).includes(i.id) && !hidden('recent', i.id, i.lastOpened)) // gone from the disk: not offered again
    .sort((a, b) => b.lastOpened - a.lastOpened).slice(0, 7), (i) => i.id);
  const sres = arrange('resume', (window.Series?.resumeList() || []).filter((r) => !hidden('resume', 's:' + r.dir, r.p?.at)), (r) => 's:' + r.dir);
  homeFocus = Math.max(0, Math.min(data.homeFocus ?? 0, data.pages.length - 1));

  const artFor = (p) => {
    const a = pageArt(p);
    return a ? `<img class="cov" src="${esc(toImageUrl(a.image || a.hero))}" alt="">` : '';
  };

  view.innerHTML = `
    <div class="shelf" id="shelf"><div class="shelf-track" id="shelfTrack" dir="ltr">
      ${data.pages.map((p, n) => `
        <div class="shelf-card" data-idx="${n}" data-page="${p.id}" dir="rtl" tabindex="-1">
          <div class="art">${pageCardBg(p)}</div>
          <div class="shade"></div>
          <div class="icon">${pageIcon(p)}</div>
          <div class="meta"><div class="name">${esc(p.name)}</div><div class="count">${pageCount(p)}</div></div>
        </div>`).join('')}
      <div class="shelf-card add" id="addPageCard" title="صفحة جديدة"><span>+</span></div>
    </div></div>
    <div class="shelf-info" id="shelfInfo"></div>
    <div class="home-low">
    ${(resumable.length || sres.length) ? `<section class="hl-resume">
      <div class="section-title">كمّل من وين وقفت</div>
      <div class="resume-row">
        ${sres.slice(0, 2).map((r) => resumeCard({ attrs: `data-key="${esc('s:' + r.dir)}" data-sres="${esc(r.dir)}"`, name: r.dir.split(/[\\/]/).pop(), img: window.Series?.posterOf?.(r.dir), ep: r.file.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''), t: r.p.t, d: r.p.d })).join('')}
        ${resumable.slice(0, 4 - Math.min(2, sres.length)).map((i) => resumeCard({ attrs: `data-key="${i.id}" data-item="${i.id}"`, name: i.name, img: itemPic(i), ep: epOf(i.lastNote, i.lastUrl) || (NOT_TITLE.test(i.lastNote || '') ? '' : i.lastNote) || 'آخر مكان فتحته', t: i.lastTime, d: i.lastDuration })).join('')}
      </div></section>` : ''}
    ${recent.length ? `<section class="hl-recent">
      <div class="section-title">آخر ما فتحت</div>
      <div class="recent-row">
        ${recent.map((i) => `
          <div class="recent" tabindex="0" draggable="true" data-row="recent" data-key="${i.id}" data-item="${i.id}" title="${esc(i.name)}">
            ${coverHtml(i)}
            <div class="label" dir="auto">${esc(niceName(i.name))}</div>
          </div>`).join('')}
      </div></section>` : ''}
    </div>`;

  wireImages(view);
  // hover the calendar card: a small live countdown pops up right under it
  view.querySelectorAll('.shelf-card[data-page]').forEach((el) => {
    const pg = data.pages.find((p) => p.id === el.dataset.page);
    if (pg?.type !== 'calendar') return;
    let tip = null, tick = 0;
    const paint = () => {
      const up = window.Calendar?.upcoming?.(3) || [];
      if (!tip) return;
      tip.innerHTML = up.length ? up.map((u) => `<div class="cdt-row"><b>${esc(u.title || 'موعد')}</b><span>${esc(u.left)}</span></div>`).join('') : '<div class="cdt-row"><span>ما فيه مواعيد جاية</span></div>';
      const r = el.getBoundingClientRect();
      tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.style.top = `${Math.min(innerHeight - tip.offsetHeight - 8, r.bottom + 8)}px`;
    };
    el.addEventListener('mouseenter', () => {
      tip?.remove(); tip = document.createElement('div'); tip.className = 'cal-tip'; tip.dir = 'rtl';
      document.body.appendChild(tip); paint(); clearInterval(tick); tick = setInterval(() => (document.body.contains(el) ? paint() : (tip?.remove(), clearInterval(tick))), 1000);
    });
    el.addEventListener('mouseleave', () => { clearInterval(tick); tip?.remove(); tip = null; });
  });
  view.querySelectorAll('.shelf-card[data-idx]').forEach((el) => {
    const n = Number(el.dataset.idx);
    el.onclick = (e) => { if (el._dragged) { el._dragged = false; e.preventDefault(); return; } if (data.homeFocus !== n) { data.homeFocus = homeFocus = n; save(); } goPage(el.dataset.page); }; // one press opens it
    // press and hold a page, then slide it left / right to move it (mouse or finger)
    el.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const x0 = e.clientX, y0 = e.clientY; let lifted = false, target = null, chip = null;
      const hold = setTimeout(() => {
        lifted = true; el._dragged = true; el.classList.add('lifting'); document.body.classList.add('reordering');
        try { el.setPointerCapture(e.pointerId); } catch {}
        chip = document.createElement('div'); chip.className = 'reorder-chip'; chip.textContent = `↔ ${data.pages[n].name}`; document.body.appendChild(chip);
        chip.style.left = x0 + 'px'; chip.style.top = y0 + 'px';
        navigator.vibrate?.(20);
      }, 420);
      const move = (ev) => {
        if (!lifted) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) cleanup(); return; }
        chip.style.left = ev.clientX + 'px'; chip.style.top = ev.clientY + 'px';
        const under = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.classList?.contains('shelf-card') && x.dataset.idx && x !== el);
        view.querySelectorAll('.shelf-card.drop-here').forEach((x) => x !== under && x.classList.remove('drop-here'));
        target = under || null; target?.classList.add('drop-here');
      };
      const up = () => {
        if (lifted && target) {
          const to = Number(target.dataset.idx);
          const [pg] = data.pages.splice(n, 1); data.pages.splice(to, 0, pg); save();
          homeFocus = to; renderHome(); setHomeFocus(to, true); toast(`انتقلت ${pg.name}`);
        }
        cleanup();
      };
      const cleanup = () => {
        clearTimeout(hold); el.classList.remove('lifting'); document.body.classList.remove('reordering'); chip?.remove();
        view.querySelectorAll('.drop-here').forEach((x) => x.classList.remove('drop-here'));
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cleanup);
        if (!lifted) el._dragged = false;
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cleanup);
    };
    el.oncontextmenu = (e) => el._dragged || document.body.classList.contains('reordering') ? e.preventDefault() : showCtx(e, [
      { label: 'فتح', run: () => goPage(el.dataset.page) },
      { label: 'تغيير الغلاف…', run: () => window.Covers.page(page(el.dataset.page)) },
      { label: 'تعديل الاسم والأيقونة', run: () => openPageEditor(el.dataset.page) },
      { label: rtl() ? '→ قدّمها' : '← قدّمها', run: () => { movePage(el.dataset.page, -1); setHomeFocus(Math.max(0, n - 1)); } },
      { label: rtl() ? '← أخّرها' : '→ أخّرها', run: () => { movePage(el.dataset.page, 1); setHomeFocus(Math.min(data.pages.length - 1, n + 1)); } },
      '-',
      { label: 'حذف الصفحة', danger: true, run: () => deletePage(el.dataset.page) },
    ]);
  });
  $('#addPageCard').onclick = () => openPageEditor(null);
  view.querySelectorAll('[data-sres]').forEach((el) => { el.onclick = () => window.Series?.resume(el.dataset.sres); });
  view.querySelectorAll('.resume[data-item], .recent').forEach((el) => {
    const f = findItem(el.dataset.item);
    el.onclick = () => { if (f) launchItem(f.item); };
  });
  // right-click: take it off the row, or move it; drag a card onto another to swap places
  const rowKeys = (row) => [...view.querySelectorAll(`[data-row="${row}"]`)].map((x) => x.dataset.key);
  const setOrder = (row, keys) => { (data.homeOrder ||= {})[row] = keys; save(); renderHome(); };
  view.querySelectorAll('[data-row]').forEach((el) => {
    const row = el.dataset.row, key = el.dataset.key;
    const move = (d) => { const k = rowKeys(row), i = k.indexOf(key), j = i + d; if (j < 0 || j >= k.length) return; [k[i], k[j]] = [k[j], k[i]]; setOrder(row, k); };
    el.oncontextmenu = (e) => { const k = rowKeys(row), i = k.indexOf(key); showCtx(e, [
      ...(findItem(key) ? [{ label: 'تغيير الغلاف…', run: () => window.Covers.item(findItem(key).item) }] : []),
      { label: 'إخفاء من هنا', run: () => { ((data.homeHide ||= {})[row] ||= {})[key] = Date.now(); if (data.homeOrder?.[row]) data.homeOrder[row] = data.homeOrder[row].filter((x) => x !== key); save(); renderHome(); } },
      '-',
      ...(i > 0 ? [{ label: rtl() ? '→ قدّمها' : '← قدّمها', run: () => move(-1) }] : []),
      ...(i < k.length - 1 ? [{ label: rtl() ? '← أخّرها' : '→ أخّرها', run: () => move(1) }] : []),
      ...(data.homeOrder?.[row]?.length ? [{ label: 'رجّع الترتيب الأصلي', run: () => { delete data.homeOrder[row]; save(); renderHome(); } }] : []),
    ]); };
    el.ondragstart = (e) => { e.dataTransfer.setData('text/sb-row', row + '|' + key); e.dataTransfer.effectAllowed = 'move'; el.classList.add('row-drag'); };
    el.ondragend = () => { el.classList.remove('row-drag'); view.querySelectorAll('.row-over').forEach((x) => x.classList.remove('row-over')); };
    el.ondragover = (e) => { if (![...e.dataTransfer.types].includes('text/sb-row')) return; e.preventDefault(); e.stopPropagation(); el.classList.add('row-over'); };
    el.ondragleave = () => el.classList.remove('row-over');
    el.ondrop = (e) => {
      const [r, from] = (e.dataTransfer.getData('text/sb-row') || '').split('|'); el.classList.remove('row-over');
      if (r !== row || !from || from === key) return; e.preventDefault(); e.stopPropagation();
      const k = rowKeys(row).filter((x) => x !== from); k.splice(k.indexOf(key) + (rowKeys(row).indexOf(from) < rowKeys(row).indexOf(key) ? 1 : 0), 0, from); setOrder(row, k);
    };
  });
  // Mouse wheel over the strip moves between pages
  let wheelLock = 0;
  $('#shelf').addEventListener('wheel', (e) => {
    if (e.ctrlKey || (window.controls && !controls().mouse.wheelStrip)) return; // Ctrl + wheel is the size of everything
    e.preventDefault();
    const now = Date.now(); if (now - wheelLock < 180) return; wheelLock = now;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    setHomeFocus(homeFocus + (d > 0 ? 1 : -1));
  }, { passive: false });
  setHomeFocus(homeFocus, true);
}

// "بكرا"، "بعد ٣ أيام"، "بعد ٥ ساعات": short enough for the small cards on the home page
function calLeftShort(at) {
  const en = window.I18n?.en?.(), ms = at - Date.now(), h = Math.round(ms / 3600000);
  const d = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (d <= 0) return ms <= 0 ? (en ? 'today' : 'اليوم') : h <= 1 ? (en ? 'within the hour' : 'خلال ساعة') : (en ? `today, in ${h} hours` : `اليوم، بعد ${h === 2 ? 'ساعتين' : h <= 10 ? h + ' ساعات' : h + ' ساعة'}`);
  if (d === 1) return en ? 'tomorrow' : 'بكرا';
  if (d === 2) return en ? 'in 2 days' : 'بعد يومين';
  return en ? `in ${d} days` : d <= 10 ? `بعد ${d} أيام` : `بعد ${cnt(d, 'يوم')}`;
}
function setHomeFocus(n, instant = false) {
  if (currentPageId || !data.pages.length) return;
  n = Math.max(0, Math.min(n, data.pages.length - 1));
  homeFocus = n;
  if (data.homeFocus !== n) { data.homeFocus = n; save(); }
  const cards = [...view.querySelectorAll('.shelf-card[data-idx]')];
  cards.forEach((c, i) => c.classList.toggle('focus', i === n));
  // Every card is placed by its own transform; position and size animate with the same timing
  // curve, so neighbours stay glued together for the whole slide and nothing jumps or wobbles.
  const track = $('#shelfTrack');
  if (track && cards[0]) {
    // the row runs from edge to edge: the pages share the width, the chosen one takes about double. Only with too many pages does it slide.
    const W = track.clientWidth, all = [...track.children], k = cards.length, gap = 16, add = 72, dir = rtl() ? -1 : 1;
    const free = W - add - gap * k, small = Math.max(118, k > 1 ? free / (k + .5) : 0), big = Math.max(220, free - small * (k - 1));
    const full = big + (k - 1) * small + gap * k + add;
    track.style.setProperty('--sm', small + 'px'); track.style.setProperty('--bg-w', big + 'px');
    if (instant) all.forEach((c) => { c.style.transition = 'none'; });
    let x = full <= W + 1 ? 0 : Math.max(W - full, Math.min(0, W * .3 - n * (small + gap)));
    all.forEach((c, i) => { c.style.transform = `translate3d(${x * dir}px,0,0)`; x += (i === n ? big : small) + gap; });
    if (instant) { void track.offsetWidth; all.forEach((c) => { c.style.transition = ''; }); }
  }
  const p = data.pages[n]; window.Covers?.live(cards[n], p);
  const a = p.noAutoArt ? null : pageArt(p);
  setBackground(p.cover ? toImageUrl(p.cover) : a ? toImageUrl(a.hero || a.image) : '');
  const preview = (['games', 'apps', 'emu', 'mods'].includes(p.type) ? [...p.items].filter((i) => !i.owned && !i.store).sort((x, y) => byName(x.name, y.name)) : p.items).slice(0, Math.max(7, Math.round($('#shelfTrack').clientWidth / 112) - 1)); // as many as fill the row
  const info = $('#shelfInfo');
  info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap');
  info.innerHTML = `
    <div class="info-head">
      <h2>${pageIcon(p, 'h-ico')} ${esc(p.name)}</h2>
    </div>
    ${preview.length ? `<div class="mini-row">${preview.map((i) => `
      <div class="mini ${['games', 'emu', 'owned'].includes(p.type) && !i.emuId ? '' : 'app'}" tabindex="0" data-item="${i.id}" title="${esc(i.name)}">${coverHtml(i)}</div>`).join('')}
      ${p.items.length > preview.length ? `<div class="mini more" id="seeAll">+${p.items.filter((i) => !i.owned).length - preview.length > 0 ? p.items.filter((i) => !i.owned).length - preview.length : p.items.length - preview.length}</div>` : ''}</div>`
      : p.type === 'calendar' && (window.Calendar?.upcoming?.(4) || []).length ? `<div class="mini-row cal-mini-row">${window.Calendar.upcoming(4).map((u) => `<button class="cal-mini" style="--c:${esc(u.color || 'var(--accent)')}" data-go="${p.id}"><b>${esc(u.title || 'موعد')}</b><span>⏳ ${esc(calLeftShort(u.at))}</span><small>${esc(new Date(u.at).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { weekday: 'long', day: 'numeric', month: 'long' }))}</small></button>`).join('')}</div>`
      : `<div class="empty small">${p.type === 'calendar' ? esc(window.nextEventLine?.() || 'ادخل وأضف مواعيدك، ويطلع لك عد تنازلي لكل واحد') : p.type === 'gallery' ? 'لقطاتك من كل الألعاب' : p.type === 'jalsa' ? 'مافيا، سين جيم، برا السالفة وغيرها. على شاشتك، وكل واحد من جواله' : 'الصفحة فاضية، ادخلها وأضف أشياء.'}</div>`}`;
  wireImages($('#shelfInfo'));
  $('#openFocused')?.addEventListener('click', () => goPage(p.id));
  const seeAll = $('#seeAll'); if (seeAll) seeAll.onclick = () => goPage(p.id);
  $('#shelfInfo').querySelectorAll('.cal-mini').forEach((b) => { b.onclick = () => goPage(b.dataset.go); });
  $('#shelfInfo').querySelectorAll('.mini[data-item]').forEach((m) => {
    const f = findItem(m.dataset.item);
    m.onclick = () => f && launchItem(f.item);
    // the backdrop changes only once the pointer rests on a card (sweeping across the row used to swap a full-screen
    // blurred picture for every card it crossed, and the row stuttered)
    m.onmouseenter = () => { clearTimeout(window._bgHoverT); if (f && (f.item.hero || f.item.image)) window._bgHoverT = setTimeout(() => setBackground(toImageUrl(f.item.hero || f.item.image)), 260); };
    m.onmouseleave = () => clearTimeout(window._bgHoverT);
  });
}

// ---------- "جديد": anything added after today wears a gold frame until you hover it ----------
function isNewItem(i) { return !!data.seenInit && !(data.seen || {})[i.id]; }
function markSeen(ids) { data.seen ||= {}; let n = 0; for (const id of ids) if (!data.seen[id]) { data.seen[id] = 1; n++; } if (n) save(); return n; }
function newCount() { return allItems().filter(isNewItem).length; }
function tileHtml(i, p = page()) {
  const game = isGameItem(i, p);
  const a = game ? avgRating(i) : null, m = playMinutes(i);
  return `
    <div class="tile ${selection.has(i.id) ? 'picked' : ''} ${isNewItem(i) ? 'is-new' : ''} ${(data.missing || []).includes(i.id) ? 'missing' : ''} ${game ? 'gc' : ''}" ${game ? window.Online?.card(i, m) || '' : ''} tabindex="0" data-item="${i.id}" draggable="true">
      ${coverHtml(i)}${i.pinTop ? '<span class="pin-badge" title="مثبّتة أول القائمة">📍</span>' : ''}${isNewItem(i) ? '<span class="new-badge">جديد</span>' : ''}${(data.missing || []).includes(i.id) ? '<span class="miss-badge" title="ملفه انحذف أو انتقل">⚠ مو موجود</span>' : ''}${keepBadge(i)}
      ${a !== null ? `<div class="badge">★ ${a.toFixed(1)}</div>` : ''}
      ${game ? `<button class="rate-btn" data-rate="${i.id}" title="تقييم">★</button>` : ''}
      <div class="label" dir="auto">${esc(niceName(i.name))}</div>
      ${!game && i.lastUrl && isWeb(i.lastUrl) && (epOf(i.lastNote, i.lastUrl) || i.lastTime) ? `<div class="sub ep">📺 ${esc([epOf(i.lastNote, i.lastUrl), i.lastTime ? `⏱ ${fmtClock(i.lastTime)}` : ''].filter(Boolean).join(' • '))}</div>` : ''}
      ${i.desc ? `<div class="sub desc">${esc(i.desc)}</div>` : `<div class="sub">${esc([...(i.categories || []).filter((c) => c !== i.platformLabel), m ? fmtTime(m) : ''].filter(Boolean).join(' • '))}</div>`}
    </div>`;
}

function renderPage() { if (!$('#webWrap').hidden) { renderWaits = true; return; } keepPlace(() => drawPage()); }
function drawPage() {
  const p = page();
  if (p.type === 'gallery') { window.Shots ? Shots.renderGallery(view) : (view.innerHTML = ''); return; }
  if (p.type === 'mods') { renderMods(p); return; }
  if (p.type === 'jalsa') { $('#subtitle').textContent = ''; window.Jalsa ? Jalsa.render(view) : (view.innerHTML = ''); return; }
  if (p.type === 'calendar') { $('#subtitle').textContent = 'هجري وميلادي، مع تذكير وعد تنازلي'; window.Calendar ? Calendar.render() : (view.innerHTML = ''); return; }
  if (p.id === 'music') {
    drawMusicPage();
    return;
  }
  const isGames = p.type === 'games', gc = isGames ? gameKinds(p) : null; // games: a few kinds, and the device on its own button
  const cats = isGames ? gc.all : [...new Set(p.items.flatMap((i) => i.categories || []))].sort(byName);
  const hasRetro = p.type === 'games' && p.items.some(fromRetro);
  if (currentFilter !== 'all' && currentFilter !== '__top' && !(isGames && currentFilter === '__online') && !(currentFilter === '__retro' && hasRetro) && !cats.includes(currentFilter)) currentFilter = 'all';
  const showTop = p.items.length && p.type !== 'apps' && p.type !== 'mods';

  const chips = (cats.length || showTop) ? `<div class="chips">
      <button class="chip ${currentFilter === 'all' ? 'on' : ''}" data-cat="all">الكل</button>
      ${showTop ? `<button class="chip ${currentFilter === '__top' ? 'on' : ''}" data-cat="__top">${ICO('cup')}<span>الأفضل</span></button>` : ''}
      ${isGames ? `<button class="chip ${currentFilter === '__online' ? 'on' : ''}" data-cat="__online">${ICO('globe')}<span>أونلاين</span></button>` : ''}
      ${hasRetro ? `<button class="chip ${currentFilter === '__retro' ? 'on' : ''}" data-cat="__retro">${ICO('stick')}<span>ريترو</span></button>` : ''}
      ${isGames ? gameKindsHtml(gc) : cats.map((c) => `<button class="chip ${currentFilter === c ? 'on' : ''} ${GENRES.includes(c) ? 'genre' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>` : '<div style="height:10px"></div>';

  const addTile = `<div class="tile add" id="addTile"><div class="cover"><span class="initial">+</span></div><div class="label">إضافة</div></div>`;
  const emptyMsg = {
    games: 'الصفحة فاضية. اضغط "⤓ ألعابي من المتاجر" لجلب ألعابك من ستيم وإبيك وغيرها، أو + لإضافة لعبة.',
    emu: 'اضغط "⚙ المحاكيات" فوق، واختر المحاكي ومجلد الألعاب لكل منصة، وتنضاف الألعاب لحالها.',
    apps: 'اسحب أي برنامج أو اختصار من سطح المكتب وأفلته هنا، أو اضغط +.',
    mods: 'حط مودات وتعريبات ألعابك في مجلد المودات، أو أضف هنا أي ملف أو مجلد.',
  }[p.type] || 'الصفحة فاضية. اضغط + وأضف أول شي.';

  if (currentFilter === '__top') {
    view.innerHTML = chips + leaderboardHtml(p);
  } else {
    let items = currentFilter === 'all' ? p.items : currentFilter === '__retro' ? p.items.filter(fromRetro) : isGames && currentFilter === '__online' ? Online.list(p.items) : p.items.filter((i) => (isGames ? kindsOf(i).includes(currentFilter) : (i.categories || []).includes(currentFilter)));
    if (isGames && gameDev) items = items.filter((i) => !i.store && devOf(i) === gameDev);
    if (['games', 'apps', 'emu', 'mods'].includes(p.type)) items = [...items].sort((a, b) => (b.emuId ? 1 : 0) - (a.emuId ? 1 : 0) || byName(a.name, b.name));
    // 📍 pinned ones first, in the order you pinned them
    items = [...items.filter((i) => i.pinTop).sort((a, b) => a.pinTop - b.pinTop), ...items.filter((i) => !i.pinTop)];
    let body;
    if (p.type === 'emu' && currentFilter === 'all' && items.length) {
      const groups = new Map();
      for (const i of items) { const g = i.platformLabel || (i.emuId ? 'المحاكيات' : 'أخرى'); /* emulators have no label: they used to land in "أخرى" */ if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); }
      body = [...groups].sort(([a], [b]) => (b === 'المحاكيات') - (a === 'المحاكيات') || byName(a, b)).map(([g, list]) => `
        <div class="group-title">${esc(g)} <small>${list.length}</small></div>
        <div class="tiles ${g === 'المحاكيات' || list.every((i) => i.emuId) ? 'square' : 'portrait'}">${list.map((i) => tileHtml(i, p)).join('')}</div>`).join('') + `<div class="tiles portrait" style="margin-top:22px">${addTile}</div>`;
    } else if (isGames) {
      const retro = currentFilter === '__retro';
      const pinned = items.filter((i) => i.pinTop);
      const stores = items.filter((i) => i.store && !i.pinTop);
      const inst = items.filter((i) => !i.owned && !i.store && !i.pinTop), instNames = new Set(inst.map((i) => gameKey(i.name)));
      const owned = items.filter((i) => i.owned && !i.pinTop && !instNames.has(gameKey(i.name)));
      body = (pinned.length ? `<div class="group-title group-pinned">${ICO('pin')}<span>المثبّتة</span> <small>${pinned.length}</small></div>
        <div class="tiles portrait">${pinned.map((i) => tileHtml(i, p)).join('')}</div>` : '') + (stores.length ? `<div class="group-title">${ICO('cart')}<span>المتاجر</span> <small>${stores.length}</small></div>
        <div class="tiles square stores-row">${stores.map((i) => tileHtml(i, p)).join('')}</div>` : '') + `<div class="group-title">${ICO('screen')}<span>مثبتة على جهازك</span> <small>${inst.length}</small></div>
        <div class="tiles portrait">${inst.map((i) => tileHtml(i, p)).join('')}${addTile}</div>
        <div class="group-title">${ICO('books')}<span>مكتبتي</span> <small>ألعاب عندي بس مو مثبتة • ${owned.length}</small><button class="btn ghost sm" id="ownedSync" title="${retro ? 'يقرأ اللي حمّلته من ريترو' : 'يقرأ مكتبة ستيم وإيبك من جهازك'}">⟳ ${retro ? 'جيب ألعابي من ريترو' : 'جيب ألعابي من ستيم وإيبك'}</button></div>
        <div class="tiles portrait">${owned.map((i) => tileHtml(i, p)).join('')}<div class="tile add" id="addOwned"><div class="cover"><span class="initial">+</span></div><div class="label">لعبة عندي</div></div></div>`;
    } else if (p.id === 'watch' || p.type === 'watch') {
      body = window.Watch.html(p, items, addTile, currentFilter === 'all'); // watch.js
    } else {
      body = `<div class="tiles ${['games', 'emu', 'owned'].includes(p.type) ? 'portrait' : 'square'}">${items.map((i) => tileHtml(i, p)).join('')}${addTile}</div>`;
    }
    const nNew = p.items.filter(isNewItem).length; // only this page's new ones
    const tools = p.items.length > 8 || nNew ? `<div class="pg-tools">
        ${p.items.length > 8 ? `<label class="pg-search"><span>${ICO('search')}</span><input id="pgSearch" type="search" autocomplete="off" placeholder="${p.type === 'games' ? 'دوّر على لعبة…' : 'دوّر…'}  (Ctrl+F)" value="${esc(pageQuery.id === p.id ? pageQuery.q : '')}"><b id="pgCount"></b></label>` : ''}
        ${nNew ? `<button class="btn ghost sm new-clear" id="clearNew">✓ شيل علامة "جديد" عن الكل (${nNew})</button>` : ''}
      </div>` : '';
    const seg = p.type === 'games' ? `<div class="seg pg-seg"><button data-gt="games" class="${gamesTab === 'games' ? 'on' : ''}">${ICO('pad')}<span>الألعاب</span></button><button data-gt="tor" class="${gamesTab === 'tor' ? 'on' : ''}">${ICO('magnet')}<span>التورنت</span> <small>${(data.torLib || []).filter((t) => t.state !== 'done').length || ''}</small></button><button data-gt="space" class="${gamesTab === 'space' ? 'on' : ''}">${ICO('disk')}<span>المساحة</span></button><button data-gt="stats" class="${gamesTab === 'stats' ? 'on' : ''}">${ICO('chart')}<span>وقتي</span></button><button data-gt="deals" class="${gamesTab === 'deals' ? 'on' : ''}">${ICO('gift')}<span>عروض</span></button>${inElectron ? '<button data-acc-open title="شيل حساب خويك أو رجّعه، واختر الساعات مجموعة أو كل حساب لحاله">' + ICO('user') + '<span>الحسابات</span></button>' : ''}</div>` : '';
    view.innerHTML = `<div class="pg-head">${seg || chips}${tools}</div>` + (seg ? chips : '') + (isGames && currentFilter === '__online' ? Online.bar(p.items) : '') + body + (p.items.length ? '' : `<div class="empty">${emptyMsg}</div>`) + '<div class="empty small" id="noHits" hidden>ما لقيت شي بهالاسم</div>';
    view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { gamesTab = b.dataset.gt; renderPage(); });
    view.querySelector('[data-acc-open]')?.addEventListener('click', openAccounts);
    if (p.type === 'games' && gamesTab === 'tor') { renderTorLib(seg); return; }
    if (p.type === 'games' && gamesTab === 'space') { renderSpace(seg, p); return; }
    if (p.type === 'games' && gamesTab === 'stats') { renderStats(seg); return; }
    if (p.type === 'games' && gamesTab === 'deals') { renderDeals(seg); return; }
  }

  wireImages(view);
  view.querySelectorAll('.chip[data-cat]').forEach((el) => {
    el.onclick = () => { currentFilter = el.dataset.cat; if (isGames && ['all', '__top', '__online'].includes(currentFilter)) gameDev = ''; setBackground(''); renderPage(); };
  });
  if (isGames) { wireGameKinds(gc); Online.wire(); }
  view.querySelectorAll('[data-rate]').forEach((el) => {
    el.onclick = (e) => { e.stopPropagation(); openRater(el.dataset.rate); };
  });
  const watching = !!window.Watch?.is(p);
  view.querySelectorAll('[data-item]').forEach((el) => {
    const item = p.items.find((i) => i.id === el.dataset.item);
    if (!item) return;
    const hover = () => { if (el.classList.contains('is-new')) { markSeen([item.id]); el.classList.add('seen-now'); setTimeout(() => { el.classList.remove('is-new', 'seen-now'); el.querySelector('.new-badge')?.remove(); const c = $('#clearNew'); const n = document.querySelectorAll('.tile.is-new').length; if (c) { if (n) c.textContent = `✓ شيل علامة "جديد" عن الكل (${n})`; else c.remove(); } }, 600); } const bg = () => setBackground(item.hero || item.image ? toImageUrl(item.hero || item.image) : ''); clearTimeout(window._bgHoverT); if (watching) window._bgHoverT = setTimeout(() => { if (el.isConnected) bg(); }, 260); /* (only once the pointer rests: see the home cards) */ else bg(); window.Music?.hoverItem(item); };
    el.onmouseenter = hover; el.onfocus = hover;
    el.onmouseleave = () => { if (watching) clearTimeout(window._bgHoverT); window.Music?.leaveItems(); };
    // Games open their detail screen first (play, rating, settings); apps and sites open straight away
    el.onclick = (ev) => {
      if (ev.shiftKey || ev.ctrlKey) { // pick several, then move or delete them together
        ev.preventDefault();
        const order = [...view.querySelectorAll('.tile[data-item]')].map((t) => t.dataset.item);
        if (ev.shiftKey && lastPicked && order.includes(lastPicked)) {
          const [a, b] = [order.indexOf(lastPicked), order.indexOf(item.id)].sort((x, y) => x - y);
          order.slice(a, b + 1).forEach((id) => selection.add(id));
        } else selection.has(item.id) ? selection.delete(item.id) : selection.add(item.id);
        lastPicked = item.id;
        drawSelection();
        return;
      }
      if (selection.size) { selection.clear(); drawSelection(); }
      (isGameItem(item, p) && !item.store && window.openDetail && !window.controls?.().mouse.clickPlays ? openDetail(item) : launchItem(item));
    };
    el.ondblclick = () => { window.closeDetail?.(); launchItem(item); };
    el.oncontextmenu = (e) => showCtx(e, [
      { label: 'فتح', run: () => launchItem(item) },
      ...(isGameItem(item, p) ? [{ label: 'قيّمها', run: () => openRater(item.id) }] : []),
      ...(p.type === 'games' && !item.owned && !item.store && !item.rom && !isWeb(item.target) ? [{ label: '🎯  حدد ملف التشغيل…', run: async () => { const f = await pickStart(item, []); if (f) { setStart(item, f); item.mineStart = f; save(); toast(`✓ ${niceName(item.name)} صارت تفتح ${f.split(/[\\/]/).pop()}`); } } }] : []),
      ...(item.other ? [{ label: '🔁  بدّل للنسخة الثانية', run: () => swapVersion(item) }] : []),
      ...(isGameItem(item, p) && !item.store ? Online.menu(item) : []),
      ...(p.type === 'games' && !item.owned && !item.store ? [{ label: '🔗  ادمجها مع بطاقة ثانية…', run: () => joinWith(item) }] : []),
      '-', { label: 'تعديل', run: () => openEditor(item.id) },
      ...(p.id === 'watch' || p.type === 'watch' ? [{ label: item.fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة', run: () => { item.fav = !item.fav; save(); renderPage(); pushRemote(); } }, ...(isWeb(item.target) ? [{ label: window.Watch.isSite(item) ? 'نقله لقسم المسلسلات' : 'نقله لقسم المواقع', run: () => { item.kind = window.Watch.isSite(item) ? 'show' : 'site'; save(); renderPage(); } }] : [])] : []),
      { label: item.pinTop ? 'إلغاء التثبيت' : 'تثبيت أول الصفحة', run: () => { if (item.pinTop) delete item.pinTop; else item.pinTop = Date.now(); save(); renderPage(); pushRemote(); toast(item.pinTop ? `📍 ${item.name} صارت أول القائمة` : 'رجعت لمكانها'); } },
      { label: 'إضافة للشريط العلوي', run: () => window.SB?.pin(item.id) },
      ...((data.moods || []).length ? [{ label: 'إضافة لمزاج…', run: () => setTimeout(() => showCtx(e, data.moods.map((m) => ({ label: `${m.emoji || ''} ${m.name}${m.items.includes(item.id) ? ' ✓' : ''}`, run: () => { m.items = m.items.includes(item.id) ? m.items.filter((x) => x !== item.id) : [...m.items, item.id]; save(); toast(m.items.includes(item.id) ? `انضاف لمود ${m.name}` : `انشال من مود ${m.name}`); } }))), 0) }] : []),
      '-', { label: 'تغيير الغلاف…', run: () => window.Covers.item(item) },
      ...(!isWeb(item.target) && (!item.image || item.noArt) ? [{ label: 'البحث عن صورة', run: () => { delete item.noArt; autoCoverFor(item, true); } }] : []),
      ...(isGameItem(item, findItem(item.id)?.page) && !item.store ? [{ label: 'تغيير التصنيف…', run: () => editGenres(item) }] : []),
      '-', ...(item.rom && /\.(nsp|xci)$/i.test(item.rom) ? [{ label: item.emuPref === 'lichii' ? 'تشغيل بمحاكي Ryujinx' : 'تشغيل بمحاكي Lichii (لو ما اشتغلت)', run: () => { item.emuPref = item.emuPref === 'lichii' ? '' : 'lichii'; save(); toast(item.emuPref ? 'هاللعبة تشتغل الحين بـ Lichii' : 'رجعت تشتغل بـ Ryujinx'); } }] : []),
      ...((item.image || item.icon) && !item.noArt ? [{ label: 'إزالة الصورة', run: () => { item.noArt = true; save(); renderPage(); } }] : []),
      ...(isWeb(item.target) ? [{ label: item.external ? 'فتح داخل البرنامج' : 'فتح في المتصفح', run: () => { item.external = !item.external; save(); toast(item.external ? 'بيفتح في المتصفح' : 'بيفتح داخل البرنامج'); } }] : []),
      ...(item.lastUrl ? [{ label: 'البدء من أول', run: () => { if (item.spots && item.lastUrl) delete item.spots[pageKey(item.lastUrl)]; delete item.lastUrl; delete item.lastNote; delete item.lastTime; save(); launchItem(item); } }] : []),
      { label: selection.size > 1 && selection.has(item.id) ? `نقل المحدد (${selection.size}) لصفحة ثانية` : 'نقل لصفحة ثانية…', run: () => moveItemMenu(e, item) },
      '-',
      { label: selection.size > 1 && selection.has(item.id) ? `حذف المحدد (${selection.size})` : p.type === 'games' && isRetroGame(item) ? 'حذف من الجهاز' : p.type === 'games' && !item.owned && !item.store ? 'حذف (تنزل لـ "مكتبتي")' : 'حذف', danger: true, run: () => {
        let list = selection.size > 1 && selection.has(item.id) ? p.items.filter((i) => selection.has(i.id)) : [item];
        const retro = p.type === 'games' ? list.filter(isRetroGame) : []; // its files stay on the disk unless you say so: asked
        list = list.filter((i) => !retro.includes(i));
        const drop = (list) => {
        // a game you delete isn't forgotten: it moves down to "مكتبتي" (yours, not installed). Deleting it there removes it for good.
        const keep = p.type === 'games' ? list.filter((i) => !i.owned && !i.store) : [];
        const gone = list.filter((i) => !keep.includes(i));
        if (!confirm(keep.length && !gone.length ? `"${list.length > 1 ? list.length + ' ألعاب' : list[0].name}" تنشال من المثبتة وتنزل لـ "مكتبتي"؟` : list.length > 1 ? `حذف ${list.length} عناصر؟${keptNote(gone)}` : `حذف "${list[0].name}" نهائياً؟${keptNote(gone)}`)) return;
        keepDropAll(gone);
        down(keep); if (gone.length) deleteItems(gone); else save();
        selection.clear(); renderPage();
        toast(keep.length ? `نزلت لـ "مكتبتي"${gone.length ? ` وانحذف ${gone.length}` : ''}` : list.length > 1 ? `انحذف ${list.length}` : 'انحذف');
        };
        const down = (keep) => { for (const i of keep) {
          if (i.rom) { data.removed ||= {}; data.removed['rom:' + i.rom.toLowerCase()] = Date.now(); i.romWas = i.rom; delete i.rom; }
          const sid = /^steam:\/\/rungameid\/(\d+)/.exec(i.target || '')?.[1];
          i.target = sid ? `steam://install/${sid}` : ''; i.owned = true; delete i.icon;
          i.down = Date.now(); // you took it down yourself: it stays in "مكتبتي" even though it's still installed
        } };
        if (list.length) drop(list);
        if (retro.length) retroDelete(retro);
      } },
      ...(p.type === 'games' && !item.owned && !item.store && pv.moveInfo && selection.size < 2 ? [{ label: 'انقلها لقرص ثاني…', run: () => window.MoveGame.open(item) }] : []),
      ...(item.keep && !isKept(item) ? [{ label: `حذف النسخة المضغوطة (${torHuman(item.keep.size)})`, run: () => { if (!confirm('اللعبة موجودة في جهازك. أحذف نسختها المضغوطة القديمة؟')) return; pv.keepDrop(item.keep.file); delete item.keep; save(); toast('انحذفت'); } }] : []),
      ...(p.type === 'games' && !item.owned && !item.store ? [{ label: selection.size > 1 && selection.has(item.id) ? `حذف نهائي (${selection.size})` : 'حذف نهائي (ما ترجع)', danger: true, run: () => {
        let list = selection.size > 1 && selection.has(item.id) ? p.items.filter((i) => selection.has(i.id)) : [item];
        const retro = list.filter(isRetroGame); if (retro.length) { retroDelete(retro, true); list = list.filter((i) => !retro.includes(i)); if (!list.length) return; }
        if (!confirm(list.length > 1 ? `حذف ${cnt(list.length, 'لعبة')} نهائياً؟ ما ترجع لا بالمثبتة ولا بـ "مكتبتي".${keptNote(list)}` : `حذف "${list[0].name}" نهائياً؟ ما ترجع لا بالمثبتة ولا بـ "مكتبتي".`)) return;
        for (const i of list) if (i.rom) { (data.removed ||= {})['rom:' + i.rom.toLowerCase()] = Date.now(); }
        keepDropAll(list); deleteItems(list); selection.clear(); renderPage(); pushRemote();
        pv.log('deleted for good: ' + list.map((i) => i.name).join(', '));
        toast(list.length > 1 ? `انحذف ${list.length} نهائياً` : 'انحذفت نهائياً');
      } }] : []),
    ]);
  });
  const at = $('#addTile');
  if (at) at.onclick = () => openEditor(null);
  $('#clearNew')?.addEventListener('click', () => { markSeen(allItems().map((i) => i.id)); renderPage(); toast('تم'); });
  const sb = $('#pgSearch');
  if (sb) { let st = 0; sb.oninput = () => { pageQuery = { id: p.id, q: sb.value }; clearTimeout(st); st = setTimeout(() => applySearch(p), 90); }; /* typing stays smooth: the list is filtered when you pause */ sb.onkeydown = (e) => { if (e.key === 'Escape') { sb.value = ''; sb.oninput(); sb.blur(); } else if (e.key === 'Enter') { view.querySelector('.tile[data-item]:not([hidden])')?.click(); } e.stopPropagation(); }; if (pageQuery.id === p.id && pageQuery.q) applySearch(p); }
  $('#addOwned')?.addEventListener('click', addOwnedGame);
  $('#ownedSync')?.addEventListener('click', () => (currentFilter === '__retro' ? importRetro() : importOwned(true)));
  if ($('#seriesBox')) window.Series?.render($('#seriesBox'), p);
  if (window.Watch?.is(p)) Watch.wire(p);
  $('#addSeriesDir')?.addEventListener('click', () => window.Series?.addFolder(p));
}
// ---------- Torrent library (Games ← 🧲): game torrents kept for later; one press downloads, unpacks and adds the game ----------
let gamesTab = 'games';
const torClean = (n) => String(n || '').replace(/\.torrent$/i, '').replace(/[\[(][^\])]*[\])]/g, ' ').replace(/[._]+/g, ' ').replace(/\b(fitgirl|dodi|repack|elamigos|gog|codex|plaza|empress|rune|tenoke|multi\d*|v?\d+(\.\d+){1,3}|build \d+|nsz|nsp|xci|iso|pc|ps\d|switch)\b/gi, ' ').replace(/[-+]+\s*$/, '').replace(/\s+/g, ' ').trim();
const ltr = (t) => t ? '\u2066' + t + '\u2069' : t; // sizes stay "20 GB" inside Arabic text, not "GB 20"
const torHuman = (b) => ltr(b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : '');
async function addToTorLib(file, downloadingNow, fromShare) {
  const r = await pv.torlibSave(file); if (!r) return downloadingNow ? null : toast('ما قدرت أقرأ ملف التورنت');
  data.torLib ||= [];
  const had = data.torLib.find((t) => t.name === r.name);
  if (had) { if (downloadingNow) { had.state = 'downloading'; had.pct = 0; save(); } else toast('موجود من قبل في التورنت'); return; }
  const t = { id: uid(), name: r.name, title: torClean(r.name) || r.name, file: r.file, size: r.size, image: '', state: downloadingNow ? 'downloading' : 'saved', pct: 0, added: Date.now() };
  data.torLib.unshift(t); save();
  if (torShareDir && !fromShare) pv.torSharePut(r.file || file);
  if (fromShare) toast(`👥 وصلك تورنت مشترك: ${t.title}`); else if (!downloadingNow) toast(`🧲 انحفظ "${t.title}": اضغط تنزيل متى ما بغيت`);
  if (currentPageId === 'games' && gamesTab === 'tor') renderPage();
  pv.findCover(t.title).then((a) => { if (a?.image) { t.image = a.image; save(); if (currentPageId === 'games' && gamesTab === 'tor') renderPage(); } });
}
function renderTorLib(seg) {
  const lib = data.torLib || [];
  view.innerHTML = seg + `<p class="hint tl-hint">احفظ هنا ملفات التورنت حق الألعاب بدون ما تحملها. لما تضغط ⬇ تنزيل يحملها ويفكها ويجهزها، وتنضاف للألعاب لحالها.</p>
    <div class="tor-share"><span>👥 ${torShareDir ? `مشترك مع مجلد: <b dir="ltr">${esc(torShareDir.split(/[\\/]/).slice(-2).join('/'))}</b> — أي تورنت ينحط فيه يوصل للكل` : 'شارك التورنتات مع أخوك أو خويك: اختر مجلد مشترك بينكم (OneDrive / Google Drive)'}</span><button class="btn ghost sm" id="torShareBtn">${torShareDir ? 'غيّر' : '📁 اختر مجلد مشترك'}</button>${torShareDir ? '<button class="btn ghost sm" id="torShareOff">إيقاف</button>' : ''}</div>
    <div class="tiles portrait">${lib.map((t) => `
      <div class="tile tor-tile ${t.state}" data-tor="${t.id}" title="${esc(t.name)}">
        ${coverHtml({ name: t.title, image: t.image })}
        <div class="label">${esc(t.title)}</div>
        <div class="sub">${t.state === 'done' ? '✓ نزلت وانضافت' : t.state === 'downloading' ? `<i class="tor-bar" style="--p:${t.pct || 0}%"></i><span class="tor-pct">${t.pct || 0}%</span>` : torHuman(t.size)}</div>
        <div class="tor-acts">${t.state === 'saved' ? '<button class="btn primary sm" data-dl>⬇ تنزيل</button>' : ''}<button class="btn ghost sm" data-rm title="شيله من القائمة">🗑</button></div>
      </div>`).join('')}
      <div class="tile add" id="torAddFile"><div class="cover"><span class="initial">+</span></div><div class="label">أضف ملف تورنت</div></div>
    </div>`;
  wireImages(view);
  view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { gamesTab = b.dataset.gt; renderPage(); }); // the Games / Torrent switch works from here too
  $('#torAddFile').onclick = async () => { const f = await pv.pickFile('torrent'); if (f) addToTorLib(f); };
  $('#torShareBtn')?.addEventListener('click', async () => { const dir = await pv.pickDir(); if (!dir) return; torShareDir = await pv.torShareSet(dir); for (const t of data.torLib || []) if (t.file) pv.torSharePut(t.file); toast('👥 صار مشترك: أي تورنت تحطه يوصل لهم، واللي يحطونه يوصلك'); renderPage(); });
  $('#torShareOff')?.addEventListener('click', async () => { torShareDir = await pv.torShareSet(''); toast('وقّفت المشاركة'); renderPage(); });
  view.querySelectorAll('[data-tor]').forEach((el) => {
    const t = lib.find((x) => x.id === el.dataset.tor);
    el.querySelector('[data-dl]')?.addEventListener('click', async (e) => { e.stopPropagation(); const r = await pv.torAdd(t.file); if (r.ok) { t.state = 'downloading'; t.pct = 0; save(); renderPage(); toast(`⬇ بدأ تحميل ${t.title}`); } else toast('ما قدرت: ' + r.error); });
    el.querySelector('[data-rm]').onclick = (e) => { e.stopPropagation(); if (!confirm(`شيل "${t.title}" من قائمة التورنت؟ (ما ينحذف شي من اللعبة لو نزلت)`)) return; data.torLib = lib.filter((x) => x !== t); save(); renderPage(); };
  });
}
// ---------- Space (Games ← 💾): what each installed game takes on the disk; delete the files, keep the progress ----------
let spaceCache = null;
async function renderSpace(seg, p) {
  const games = p.items.filter((i) => !i.owned && !i.store && (i.rom || /^steam:|^[a-z]:\\/i.test(i.target || '')));
  view.innerHTML = seg + `<div class="sp-head"><div><b id="spTotal">أحسب المساحة…</b><small>حذف اللعبة هنا يمسح ملفاتها من الجهاز بس. تقدّمك (الحفظ) يبقى، وينحفظ نسخة منه في OneDrive، وترجع لـ "مكتبتي" تقدر تنزلها بعدين.</small></div>
      <span class="spacer"></span><button class="btn ghost sm" id="spSaves">☁️ مجلد الحفظ</button></div>
    <div class="sp-list" id="spList">${games.map(() => '<div class="sp-row sk"></div>').join('')}</div>`;
  $('#spSaves').onclick = () => pv.savesOpen();
  view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { gamesTab = b.dataset.gt; renderPage(); });
  const res = await pv.storageScan(games.filter((i) => !isRetroGame(i)).map((i) => ({ id: i.id, rom: i.rom || '', target: i.target || '' })));
  await Promise.all(games.filter(isRetroGame).map(async (i) => { const r = await pv.keepInfo(keepAsk(i)).catch(() => null); if (r?.ok) res.push({ id: i.id, size: r.size, can: true }); })); // (a file Retro also keeps under its hidden name counts once)
  if (gamesTab !== 'space' || currentPageId !== p.id) return;
  const by = new Map(res.map((r) => [r.id, r]));
  const rows = games.map((i) => ({ i, r: by.get(i.id) || { size: 0 } })).filter((x) => x.r.size > 0).sort((a, b) => b.r.size - a.r.size);
  const total = rows.reduce((t, x) => t + x.r.size, 0), max = rows[0]?.r.size || 1;
  $('#spTotal').innerHTML = `ألعابك المثبتة تاخذ <bdi dir="ltr">${torHuman(total) || '0'}</bdi> (${cnt(rows.length, 'لعبة')})`;
  $('#spList').innerHTML = rows.map(({ i, r }) => `
    <div class="sp-row" data-sp="${i.id}">
      ${coverHtml(i, 'sp-cov')}
      <div class="sp-info"><b>${esc(i.name)}</b><small>${esc(i.platformLabel || (i.rom ? '' : 'كمبيوتر'))}</small><i class="sp-bar" style="--p:${Math.max(3, Math.round((r.size / max) * 100))}%"></i></div>
      <span class="sp-size" dir="ltr">${torHuman(r.size) || '<1 MB'}</span>
      ${r.can ? `<button class="btn ghost sm danger" data-del>🗑 احذفها من الجهاز</button>` : '<span class="sp-na" title="تنحذف من برنامجها">—</span>'}
    </div>`).join('') || '<div class="empty small">ما لقيت ألعاب أقدر أحسب مساحتها</div>';
  wireImages(view);
  view.querySelectorAll('[data-sp]').forEach((row) => {
    const i = games.find((g) => g.id === row.dataset.sp);
    row.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (isRetroGame(i)) return retroDelete([i]);
      if (!confirm(`تحذف ملفات "${i.name}" من الجهاز؟\n\nتقدّمك ما ينحذف، والحفظ ينسخ في OneDrive. اللعبة تنزل لـ "مكتبتي" وتقدر تنزلها بعدين.`)) return;
      row.classList.add('busy');
      const r = await pv.storageDelete({ rom: i.rom || '', target: i.target || '', name: i.name });
      if (!r.ok) { row.classList.remove('busy'); return toast(r.msg || 'ما قدرت أحذفها'); }
      if (r.steam) { toast('فتحت لك ستيم عشان يحذفها'); row.classList.remove('busy'); return; }
      if (i.rom) { data.removed ||= {}; data.removed['rom:' + i.rom.toLowerCase()] = Date.now(); i.romWas = i.rom; delete i.rom; }
      i.target = ''; i.owned = true; save();
      toast(`🗑 انحذفت ${i.name} من الجهاز ونزلت لـ "مكتبتي"`);
      renderPage();
    });
  });
}
// keep the library's progress in step with the downloader
const torLive = new Map(); // id → { done, total, speed } for the phone (not saved)
function torLibProgress(items) {
  if (!data) return; // a message that came in before the library loaded
  let changed = false, redraw = false;
  for (const t of data.torLib || []) {
    const x = items.find((i) => (t.gid && i.gid === t.gid) || i.name === t.name); if (!x) continue;
    if (t.state === 'saved' && x.status === 'active') { t.state = 'downloading'; redraw = changed = true; }
    if (t.state !== 'downloading') continue;
    if (x.status === 'error') { t.state = 'saved'; redraw = changed = true; continue; } // stopped with an error: ready to press again, instead of "downloading" forever
    t.seenAt = Date.now(); if (t.gid !== x.gid) { t.gid = x.gid; changed = true; } t.paused = x.status === 'paused';
    const pct = x.total ? Math.floor((x.done / x.total) * 100) : 0;
    torLive.set(t.id, { done: x.done || 0, total: x.total || 0, speed: x.speed || 0 });
    if (x.status === 'complete') { t.state = 'done'; t.pct = 100; t.doneAt = Date.now(); changed = redraw = true; }
    else if (pct !== t.pct) { t.pct = pct; if (pct % 10 === 0) changed = true; }
  }
  if (changed) save();
  if (currentPageId !== 'games' || gamesTab !== 'tor') return;
  if (redraw) return renderPage();
  for (const t of data.torLib || []) { // only the bar and the number move; the page itself stays still
    if (t.state !== 'downloading') continue; const el = view.querySelector(`[data-tor="${t.id}"]`); if (!el) continue;
    el.querySelector('.tor-bar')?.style.setProperty('--p', (t.pct || 0) + '%'); const n = el.querySelector('.tor-pct'); if (n) n.textContent = (t.pct || 0) + '%';
  }
}
// ---------- search inside a page ----------
let pageQuery = { id: '', q: '' };
// Arabic typed for an English name ("ماين" → Minecraft, "زيلدا" → Zelda): both sides become their consonant sounds,
// and the long vowel after the first letter (ا / و / ي) has to fit the English one (Mario, not Murky)
const AR_SND = { 'ب': 'b', 'پ': 'b', 'ت': 't', 'ط': 't', 'ث': 's', 'ج': 'k', 'چ': 's', 'خ': 'k', 'د': 'd', 'ض': 'd', 'ذ': 'z', 'ز': 'z', 'ظ': 'z', 'ر': 'r', 'س': 's', 'ص': 's', 'ش': 's', 'غ': 'k', 'ف': 'f', 'ڤ': 'f', 'ق': 'k', 'ك': 'k', 'گ': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n' };
const AR_V = { 'ا': 'aei', 'أ': 'aei', 'آ': 'aei', 'ى': 'aei', 'و': 'ouwa', 'ؤ': 'ouwa', 'ي': 'ieya', 'ئ': 'ieya' };
const sndAr = (w) => [...w].map((c) => AR_SND[c] || '').join('').replace(/(.)\1+/g, '$1');
const sndEn = (w) => w.toLowerCase().replace(/ph/g, 'f').replace(/ch|sh/g, 's').replace(/ck|[cqgjx]/g, 'k').replace(/p/g, 'b').replace(/v/g, 'f').replace(/[^a-z]/g, '').replace(/[aeiouywh]/g, '').replace(/(.)\1+/g, '$1');
const AR_RE = /[ء-ي]/;
function soundsLike(name, q) {
  q = String(q || '').trim();
  if (!AR_RE.test(q)) return false;
  const qs = q.split(/\s+/).map(sndAr).join('');
  if (qs.length < 2) return false;
  const first = [...q.split(/\s+/)[0]]; const ci = first.findIndex((c) => AR_SND[c]);
  const hint = ci >= 0 ? AR_V[first[ci + 1]] || '' : ''; // "ما…" → a/e/i, "مو…" → o/u
  const raw = String(name).replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9À-ɏ]+/).filter(Boolean).map((w) => w.normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const words = raw.map(sndEn);
  for (let i = 0; i < (qs.length <= 2 ? 2 : words.length); i++) {
    if (!words[i] || !words.slice(i).join('').startsWith(qs)) continue;
    const v = /^[^aeiouy]*([aeiouy])/i.exec(raw[i])?.[1]?.toLowerCase();
    if (hint && v && !hint.includes(v)) continue;
    return true;
  }
  return false;
}
const searchKey = (x) => String(x || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^a-z0-9\u0600-\u06ff]/g, '');
function applySearch(p) {
  const q = searchKey(pageQuery.id === p.id ? pageQuery.q : '');
  let hits = 0;
  view.querySelectorAll('.tile[data-item]').forEach((t) => {
    const it = p.items.find((i) => i.id === t.dataset.item);
    const ok = !q || (it && (searchKey(it.name).includes(q) || searchKey(it.voice).includes(q) || soundsLike(it.name, pageQuery.q)));
    t.hidden = !ok; if (ok) hits++;
  });
  view.querySelectorAll('.tile.add, .series-dirs').forEach((t) => { t.hidden = !!q; });
  // hide group titles whose row is now empty
  view.querySelectorAll('.group-title').forEach((g) => { const row = g.nextElementSibling; if (row?.classList.contains('tiles')) { const any = row.querySelector('.tile[data-item]:not([hidden])'); g.hidden = !!q && !any; row.hidden = !!q && !any; } });
  if (window.Watch?.is(p)) hits += window.Watch.search(q);
  const c = $('#pgCount'); if (c) c.textContent = q ? `${hits}` : '';
  const nh = $('#noHits'); if (nh) nh.hidden = !q || hits > 0;
}
// Ctrl+F, or just start typing on a page, to search it
document.addEventListener('keydown', (e) => {
  const sb = $('#pgSearch'); if (!sb || !currentPageId) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');
  if ((e.ctrlKey && e.key.toLowerCase() === 'f') || (!typing && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key))) {
    e.preventDefault(); sb.focus();
    if (!e.ctrlKey) { sb.value += e.key; sb.dispatchEvent(new Event('input')); }
  }
}, true);
// A game you own but haven't installed: just its name and cover, kept in your library
const gameKey = (n) => String(n || '').toLowerCase().replace(/[™®©*:'’.,!-]/g, '').replace(/\s+/g, ' ').trim();
async function importOwned(announce) {
  const g = page('games'); if (!g || !inElectron) return;
  if (announce) toast('أقرأ مكتبة ستيم وإيبك…');
  const r = await pv.importOwned({ skip: data.skipAccounts || [] }).catch(() => null);
  const have = new Set(g.items.map((i) => gameKey(i.name)));
  let n = 0;
  for (const x of r?.games || []) {
    const it = { id: uid(), name: x.name, target: x.target, owned: true, image: x.image, hero: x.hero || '', categories: [], voice: '', source: x.source };
    if (have.has(gameKey(x.name)) || isRemoved(it)) continue;
    have.add(gameKey(x.name)); g.items.push(it); n++;
  }
  save(); if (currentPageId === 'games') renderPage();
  pv.log(`owned import: ${r?.games?.length || 0} found, ${n} new`);
  if (announce || n) toast(n ? `📚 انضاف ${cnt(n, 'لعبة')} لمكتبتك (عندك بس مو مثبتة)` : 'ما لقيت ألعاب جديدة. روكستار ما يحفظ قائمة على الجهاز، فألعابه تضيفها بزر "لعبة عندي".');
}
async function addOwnedGame() {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog" class="owned-form"><h2>📚 لعبة عندي</h2><p class="hint">اكتب اسم اللعبة (بالإنجليزي أفضل) وأجيب صورتها. تنحفظ في مكتبتك حتى لو مو مثبتة.</p>
    <input name="n" required placeholder="مثلاً: Red Dead Redemption 2" autocomplete="off"><div class="owned-prev"></div>
    <div class="actions"><button type="button" class="btn ghost" data-x>إلغاء</button><button class="btn primary">إضافة</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const f = d.querySelector('form'); let found = null, t = 0;
  f.n.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const q = f.n.value.trim(); if (q.length < 3) return; found = await pv.findCover(q); d.querySelector('.owned-prev').innerHTML = found ? `<img src="${esc(found.image)}" alt=""><small>${esc(found.matched)}</small>` : '<small>ما لقيت صورة، بس تقدر تضيفها</small>'; }, 500); };
  d.querySelector('[data-x]').onclick = () => d.close();
  f.onsubmit = (e) => {
    e.preventDefault();
    const name = found?.matched || f.n.value.trim(); if (!name) return;
    const g = page('games'); if (!g) return;
    g.items.push({ id: uid(), name, target: '', owned: true, image: found?.image || '', hero: found?.hero || '', categories: [], voice: '' });
    save(); d.close(); renderPage(); toast(`انضافت ${name} لمكتبتك`);
  };
  d.addEventListener('close', () => d.remove());
}

function leaderboardHtml(p) {
  const board = (title, list, value) => {
    if (!list.length) return `<div class="board"><h3>${title}</h3><div class="empty">ما فيه بيانات للحين.</div></div>`;
    const [top, rest] = [list.slice(0, 3), list.slice(3, 10)];
    return `<div class="board"><h3>${title}</h3>
      <div class="podium">
        ${top.map((i, n) => `
          <div class="pod rank${n + 1}" data-item="${i.id}">
            <div class="rank">${n + 1}</div>
            ${coverHtml(i)}
            <div class="label" dir="auto">${esc(niceName(i.name))}</div>
            <div class="val">${value(i)}</div>
          </div>`).join('')}
      </div>
      ${rest.length ? `<ol class="ranklist" start="4">${rest.map((i) => `
        <li data-item="${i.id}"><span>${esc(i.name)}</span><b>${value(i)}</b></li>`).join('')}</ol>` : ''}
    </div>`;
  };
  const played = p.items.filter((i) => playMinutes(i) > 0).sort((a, b) => playMinutes(b) - playMinutes(a));
  const rated = p.items.filter((i) => avgRating(i) !== null).sort((a, b) => avgRating(b) - avgRating(a));
  return `<div class="boards">
    ${board('⏱ الأكثر لعباً', played, (i) => fmtTime(playMinutes(i)))}
    ${board('★ الأعلى تقييماً', rated, (i) => `★ ${avgRating(i).toFixed(1)}`)}
  </div>`;
}

// ---------- Drawer (☰) ----------
function renderDrawer() {
  const nav = $('#drawerNav');
  // One short list: what you play, your devices, the rest. Nothing here that already has its own card on the home page
  // (mods, emulators), its own button on the top bar (themes) or its own place in the settings (keys, features, logs).
  const row = (k, i, t) => `<button data-nav="${k}" class="dr-item"><span class="dr-ic">${ICO(i)}</span><span class="dr-tx"><b>${t}</b></span></button>`;
  const group = (t, rows) => `<div class="nav-sep">${t}</div>${rows.map((r) => row(...r)).join('')}`;
  nav.innerHTML = `
    ${currentPageId ? row('home', 'home', 'الرئيسية') : ''}
    ${group('ألعابك', [['online', 'globe', 'ألعاب الأونلاين'], ['backlog', 'flag', 'ألعاب ما كمّلتها'], ['jalsa', 'users', 'ألعاب الجلسة'], ['ratings', 'star', 'تقييماتك'], ['stores', 'cart', 'أضف ألعابك من المتاجر'], ['downloads', 'down', 'التنزيلات']])}
    ${group('أجهزتك', [['pad', 'pad', 'يد التحكم والسماعة'], ['friends', 'phone', 'جوال خويك يصير يد'], ['bt', 'bt', 'البلوتوث'], ['phone', 'phone', 'التحكم من الجوال'], ['health', 'pulse', 'حالة الكمبيوتر']])}
    ${group('غيرها', [['subs', 'card', 'اشتراكاتك'], ['look', 'palette', 'خصّص الشكل'], ['settings', 'gear', 'الإعدادات'], ['help', 'help', 'المساعدة']])}
    <div class="dr-end"><button data-nav="restart"><span>${ICO('restart')}</span><span>أعد التشغيل</span></button><button data-nav="quit" class="danger"><span>${ICO('power')}</span><span>إغلاق</span></button></div>`;
  nav.querySelectorAll('[data-nav]').forEach((b) => {
    b.onclick = () => {
      const v = b.dataset.nav;
      closeDrawer();
      if (v === 'home') goHome();
      else if (v.startsWith('page:')) goPage(v.slice(5));
      else if (v === 'newpage') openPageEditor(null);
      else if (v === 'emu') { goPage('emu'); openEmuDialog(); }
      else if (v === 'mods') { const mp = data.pages.find((x) => x.type === 'mods'); if (mp) goPage(mp.id); else if (paths.mods) pv.launch(paths.mods); }
      else if (v === 'restart') { toast('🔄 أعيد تشغيل البرنامج…'); save(); setTimeout(() => pv.updateRestart(), 400); }
      else if (v === 'quit') window.close();
      else if (v === 'keys') openSettings('keys');
      else if (v === 'phone') openSettings('phone');
      else if (v === 'plugins') openSettings('plugins');
      else if (v === 'deck') window.DeckEditor?.open();
      else if (v === 'mixer') window.MixerEditor?.open();
      else if (v === 'gamesdir') pv.romsFolder('games');
      else if (v === 'theme') openThemePicker();
      else if (v === 'subs') window.Subs?.open();
      else if (v === 'look') window.Look?.open('app');
      else if (v === 'friends') window.Friends?.open();
      else if (v === 'jalsa') openJalsa();
      else if (v === 'health') window.Health?.open();
      else if (v === 'settings') openSettings();
      else if (v === 'pad') window.openPadCenter?.();
      else if (v === 'bt') window.openBtCenter?.();
      else if (v === 'ratings') window.SB?.openRatings('tiers');
      else if (v === 'help') window.Help?.open();
      else if (v === 'backlog') openBacklog();
      else if (v === 'online') Online.open();
      else if (v === 'features') window.Help?.features();
      else if (v === 'logs') openLogs();
      else if (v === 'downloads') { const b = $('#torBox'); if (b && b.innerHTML && b._doneAt !== 1) { b.hidden = false; b.classList.add('tb-open'); } else openLogs('dl'); }
      else if (v === 'stores') addStores(true);
    };
  });
}
// ---------- Logs: what you downloaded, and everything that happened (errors in red) ----------
const logsDlg = document.createElement('dialog'); logsDlg.id = 'logsDlg'; document.body.appendChild(logsDlg);
// What probably went wrong, and what to do — shown under each error in the log
const LOG_FIXES = [
  [/path missing/i, 'اللعبة أو البرنامج مو موجود بمكانه: انحذف أو انتقل. افتح بطاقته وعدّل المسار، أو احذفه.'],
  [/prod\.keys|keys? (file|not found)|Could not load keys/i, 'مفاتيح السويتش ناقصة: الإعدادات ← ملفات المحاكيات، واسحب ملف prod.keys.'],
  [/firmware/i, 'فيرموير السويتش: اسحب ملف الفيرموير (zip) في الإعدادات ← ملفات المحاكيات.'],
  [/bios/i, 'البايوس ناقص لهذا الجهاز: اسحب ملفات البايوس في الإعدادات ← ملفات المحاكيات.'],
  [/DeviceLost|ErrorDeviceLost|vulkan/i, 'كرت الشاشة ما تحمّل طريقة الرسم: البرنامج يحوّلها لـ OpenGL لحاله، شغّل اللعبة مرة ثانية. لو تكرر حدّث تعريف كرت الشاشة.'],
  [/ENOSPC|no space|disk full/i, 'المساحة خلصت: افتح الألعاب ← المساحة واحذف اللي ما تحتاجه.'],
  [/EACCES|EPERM|denied|access is denied/i, 'ويندوز منع الوصول للملف: سكّر أي برنامج فاتحه، أو جرّب تشغّل البرنامج كمسؤول.'],
  [/ENOENT|not found|no such file|ما لقيت/i, 'الملف انتقل أو انحذف: تأكد إنه موجود، أو اسحبه للبرنامج مرة ثانية.'],
  [/timeout|timed out|ETIMEDOUT|ECONNRESET|ENOTFOUND|network|fetch failed/i, 'مشكلة نت: تأكد من الاتصال (أو طفّ الـ VPN) وجرّب بعد شوي.'],
  [/torrent.*\b(dead|stalled|no peers)\b/i, 'التورنت ما له مصادر (ميت): جرّب ملف تورنت ثاني لنفس اللعبة.'],
  [/corrupt|checksum|hash|invalid/i, 'الملف خربان أو ناقص: احذفه ونزّله مرة ثانية (التورنت يصلحه لحاله لو كان من عندنا).'],
  [/crash|exited|code -?\d{3,}/i, 'المحاكي طاح: جرّب محاكي ثاني (كليك يمين على اللعبة)، أو حدّث المحاكي من صفحة المحاكيات.'],
  [/volume failed/i, 'ما قدرت أغيّر الصوت: تأكد إن سبوتيفاي شغّال ويطلع منه صوت.'],
  [/voice|microphone|getUserMedia/i, 'المايك: تأكد إنه موصول ومسموح له في إعدادات الخصوصية بالويندوز.'],
];
const logFix = (l) => (LOG_FIXES.find(([re]) => re.test(l)) || [])[1] || 'جرّب تسوي الشي مرة ثانية. لو تكرر، صوّر السطر هذا وأرسله.';
async function openLogs(tab = 'dl') {
  const r = await pv.logsGet();
  const when = (t) => new Date(t).toLocaleString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  // whole words only ("Terrors" or "Deadly Sins" in a game name aren't errors), and normal notes (pictures, a site that moved) aren't either
  const isErr = (l) => !/\b(ui: )?(console )?art: |ERR_ABORTED|ui froze|transformers@|gpu hiccup/i.test(l) && /\b(fail(ed|ure)?|errors?|exception|crash(ed)?|corrupt|invalid|refused|denied|not found|path missing)\b|ما قدرت/i.test(l) || (!/ERR_ABORTED/.test(l) && /\b[A-Z][a-z]*Error\b|rejection:|Uncaught/.test(l));
  let onlyErr = false;
  const draw = () => {
    const ev = r.events.filter((l) => !onlyErr || isErr(l));
    logsDlg.innerHTML = `
      <div class="lg-head"><h2>📜 السجلات</h2><span class="spacer"></span>
        <div class="seg"><button class="${tab === 'dl' ? 'on' : ''}" data-tab="dl">⬇ اللي حمّلته</button><button class="${tab === 'ev' ? 'on' : ''}" data-tab="ev">📋 كل اللي صار</button></div>
        <button class="btn ghost sm" data-x>✕</button></div>
      ${tab === 'dl' ? (r.history.length ? `<div class="lg-list">${r.history.map((h) => `<div class="lg-row"><time>${when(h.t)}</time><b>${esc(h.kind)}</b><span dir="auto">${esc(h.what)}</span></div>`).join('')}</div>` : '<div class="empty small">لسا ما حمّلت شي من هنا</div>')
        : `<div class="lg-tools"><label><input type="checkbox" id="lgErr" ${onlyErr ? 'checked' : ''}> الأخطاء بس</label><span class="spacer"></span><button class="btn ghost sm" id="lgOpen">📂 افتح ملف السجل</button></div>
        <div class="lg-list lg-ev">${ev.map((l) => { const m = /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(l); return `<div class="lg-row ${isErr(l) ? 'bad' : ''}"><time>${m ? when(m[1]) : ''}</time><span dir="ltr">${esc((m ? m[2] : l).slice(0, 600))}</span>${isErr(l) ? `<em class="lg-fix">💡 ${esc(logFix(l))}</em>` : ''}</div>`; }).join('') || '<div class="empty small">ما فيه أخطاء 👌</div>'}</div>`}`;
    logsDlg.querySelector('[data-x]').onclick = () => logsDlg.close();
    logsDlg.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; draw(); });
    const c = logsDlg.querySelector('#lgErr'); if (c) c.onchange = () => { onlyErr = c.checked; draw(); };
    logsDlg.querySelector('#lgOpen')?.addEventListener('click', () => pv.logsOpen());
  };
  draw();
  if (!logsDlg.open) logsDlg.showModal();
}
// ---------- Game stores (Steam, Epic, EA, Ubisoft, ...) as tiles on the Apps page ----------
async function addStores(announce) {
  const list = await pv.storesScan();
  const ap = page('games') || data.pages.find((p) => p.type === 'games'); if (!ap) return; // stores sit at the top of the Games page
  let n = 0;
  for (const s of list) {
    if (allItems().some((i) => String(i.target).toLowerCase() === s.exe.toLowerCase()) || data.removed?.['t:' + s.exe.toLowerCase()]) continue;
    const it = { id: uid(), name: s.name, target: s.exe, image: '', categories: ['المتاجر'], voice: s.name, store: true };
    if (!s.exe.startsWith('shell:')) { try { it.icon = await pv.fileIcon(s.exe); } catch {} }
    ap.items.push(it); n++;
  }
  save();
  if (announce) { toast(n ? `🛒 انضاف ${n} متجر لصفحة ${ap.name}` : list.length ? 'المتاجر اللي عندك موجودة من قبل' : 'ما لقيت متاجر ألعاب مثبتة'); goPage(ap.id); }
  else if (n) pv.log(`stores added: ${n}`);
}
function openDrawer() { renderDrawer(); document.body.classList.add('drawer-open'); }
function closeDrawer() { document.body.classList.remove('drawer-open'); }
$('#menuBtn').onclick = (e) => { e.stopPropagation(); document.body.classList.contains('drawer-open') ? closeDrawer() : openDrawer(); };
$('#drawerClose').onclick = closeDrawer;
$('#drawerShade').onclick = closeDrawer;
// 🔍 one search across everything — games, watch, apps, emulators — from any page (Ctrl+K, or the top-bar button)
function openSearch() {
  if (document.getElementById('uniSearch')) { document.getElementById('uniSearchInp')?.focus(); return; }
  const ov = document.createElement('div');
  ov.id = 'uniSearch';
  ov.innerHTML = `<div class="us-box"><label class="us-in">${ICO('search')}<input id="uniSearchInp" placeholder="دوّر في الألعاب والمشاهدة والتطبيقات" dir="auto"></label><div id="uniSearchRes"></div></div>`;
  document.body.appendChild(ov);
  const inp = ov.querySelector('#uniSearchInp'), res = ov.querySelector('#uniSearchRes');
  const close = () => ov.remove();
  ov.onclick = (e) => { if (e.target === ov) close(); };
  const norm = (s) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  const badge = (p) => ICO(({ games: 'pad', watch: 'screen', apps: 'folder', emu: 'stick', mods: 'tools' })[p && (p.type || p.id)] || 'folder');
  const run = () => {
    const q = norm(inp.value);
    if (!q) { res.innerHTML = ''; return; }
    const hits = allItems().map((i) => ({ i, f: findItem(i.id) })).filter((x) => norm(x.i.name).includes(q) || soundsLike(x.i.name, inp.value)).slice(0, 40);
    res.innerHTML = hits.map((x) => `<button class="uni-hit" data-id="${esc(x.i.id)}">${coverHtml(x.i, 'us-cov')}<b dir="auto">${esc(niceName(x.i.name))}</b><small>${badge(x.f?.page)}<span>${esc(x.f?.page?.name || '')}</span></small></button>`).join('') || '<div class="us-none">ما لقيت شي بهالاسم</div>'; wireImages(res);
    res.querySelectorAll('.uni-hit').forEach((b) => b.onclick = () => { const f = findItem(b.dataset.id); close(); if (f) window.openDetail ? window.openDetail(f.item) : launchItem(f.item); });
  };
  inp.oninput = run;
  inp.onkeydown = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'Enter') res.querySelector('.uni-hit') && res.querySelector('.uni-hit').click(); };
  setTimeout(() => inp.focus(), 50);
}
$('#searchBtn') && ($('#searchBtn').onclick = openSearch);
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); } });

// games you started and didn't finish: online.js
const openBacklog = () => window.Online.openBacklog();
$('#backlogBtn') && ($('#backlogBtn').onclick = openBacklog);

// ---------- Rating ----------
const rater = $('#rater');
let ratingItem = null, draft = {};
function openRater(itemId) {
  ratingItem = findItem(itemId).item;
  draft = { ...(ratingItem.ratings || {}) };
  $('#raterTitle').textContent = `تقييم: ${ratingItem.name}`;
  $('#raterNote').value = ratingItem.ratingNote || '';
  drawRaterRows();
  rater.showModal();
}
function drawRaterRows() {
  const crits = [...new Set([...(data.ratingCriteria || []), ...Object.keys(draft)])];
  $('#raterRows').innerHTML = crits.map((c) => `
    <div class="crit">
      <span class="cname">${esc(c)}</span>
      <input type="range" min="0" max="10" step="0.5" value="${draft[c] ?? 5}" data-crit="${esc(c)}" class="${draft[c] === undefined ? 'unset' : ''}">
      <b class="cval">${draft[c] ?? '–'}</b>
    </div>`).join('');
  $('#raterRows').querySelectorAll('input').forEach((r) => {
    r.oninput = () => {
      draft[r.dataset.crit] = Number(r.value);
      r.classList.remove('unset');
      r.nextElementSibling.textContent = r.value;
      updateRaterAvg();
    };
  });
  updateRaterAvg();
}
function updateRaterAvg() {
  const a = avgRating({ ratings: draft });
  $('#raterAvg').textContent = a === null ? '–' : a.toFixed(1);
}
$('#addCrit').onclick = () => {
  const name = $('#newCrit').value.trim();
  if (!name) return;
  if (!data.ratingCriteria.includes(name)) data.ratingCriteria.push(name);
  $('#newCrit').value = '';
  save(); drawRaterRows();
};
$('#raterCancel').onclick = () => rater.close();
$('#raterClear').onclick = () => {
  delete ratingItem.ratings; delete ratingItem.ratingNote;
  save(); rater.close(); render();
};
$('#raterForm').onsubmit = (e) => {
  e.preventDefault();
  ratingItem.ratings = draft;
  ratingItem.ratingNote = $('#raterNote').value.trim();
  save(); rater.close(); renderPage();
  toast(`تم حفظ تقييم ${ratingItem.name}`);
};

// ---------- Auto cover art ----------
// Websites: use the page's share picture, else its icon
async function webArt(item) {
  if (!inElectron || item.image || item.icon) return;
  const fav = () => { try { return `https://www.google.com/s2/favicons?domain=${new URL(item.target).hostname}&sz=128`; } catch { return null; } };
  const m = /youtube\.com|youtu\.be/i.test(item.target) ? null : await pv.webMeta(item.target);
  if (m?.image) item.image = m.image; else item.icon = fav() || m?.icon;
  if (!item.image && !item.icon) return;
  save(); render();
}

// Make sure every Steam game points at artwork that actually exists (new games use other addresses).
async function fixSteamArt(force = false) {
  const list = allItems().filter((i) => /^steam:\/\/rungameid\/\d+/.test(i.target || '') && (force || !i.artOk));
  let fixed = 0;
  await Promise.all(list.map(async (it) => {
    const id = /rungameid\/(\d+)/.exec(it.target)[1];
    if (it.image && await pv.checkImage(it.image)) { it.artOk = true; return; }
    let a = await pv.steamApp(id);
    if (!a?.image) a = await pv.findCover(it.name);
    if (a?.image) { it.image = a.image; if (a.hero) it.hero = a.hero; it.artOk = true; fixed++; }
  }));
  if (list.length) { save(); render(); pv.log(`art check: ${list.length} games, fixed ${fixed}`); }
}

async function autoCoverFor(item, announce) {
  if (item.noArt && !announce) return;
  // programs and stores keep their own icon; pictures are for games (unless you ask for one)
  if (!announce && (item.store || ['apps', 'watch'].includes(findItem(item.id)?.page?.type) || findItem(item.id)?.page?.id === 'apps')) return false;
  const r = await pv.findCover(item.name);
  if (!r) { if (announce) toast(`ما لقيت صورة لـ ${item.name}`); return false; }
  item.image = r.image; item.hero = r.hero;
  save();
  if (currentPageId) renderPage();
  if (announce) toast(`لقيت صورة ${r.matched}`);
  return true;
}

// ---------- Import (Steam / Epic) ----------
async function runImport(kind, target = null, quiet = false) {
  if (!quiet) toast('جاري البحث عن الألعاب…');
  const res = (await (kind === 'steam' ? pv.importSteam({ skip: data.skipAccounts || [], mode: data.steamTimeMode || 'split' }) : kind === 'epic' ? pv.importEpic() : pv.importMore(kind)).catch((e) => ({ error: 'ما قدرت أدوّر: ' + (e?.message || e) }))) || {};
  if (res.error) { if (!quiet) toast(res.error); return 0; }
  res.games = Array.isArray(res.games) ? res.games : [];
  if (res.accNames) data.accNames = { ...(data.accNames || {}), ...res.accNames };
  const p = target || page();
  let added = 0, updated = 0;
  const needCovers = [];
  const pics = new Map(); // Retro's own picture of a game: for one that no store has
  for (const { at = 0, was = '', sid = '', pic = '', ...g } of res.games) { // "at": when Retro Project downloaded it, "was": the name its .exe alone gives
    if (sid) { const a = await pv.steamApp(sid).catch(() => null); if (a?.name) g.name = a.name; }
    const tk = (t) => String(t || '').toLowerCase().replace(/\.rpsa(\w+)$/, '.$1'); // Retro Project's hidden "x.rpsaexe" is the same game as "x.exe"
    const rk = kind === 'retro' ? retroKey(g) : ''; if (rk && pic) pics.set(rk, pic);
    const again = rk && allItems().find((i) => goneRetro(i) && retroKey({ target: i.retroAt }) === rk); if (again) { await retroBack(again, g.target); added++; continue; }
    const existing = allItems().find((i) => (tk(i.target) === tk(g.target) && JSON.stringify(i.args || null) === JSON.stringify(g.args || null)) || (rk && retroKey(i) === rk));
    if (existing) {
      if (g.steamMinutes !== undefined) {
        const grew = g.steamMinutes - (existing.steamMinutes ?? g.steamMinutes);
        // Steam's count also holds what the play clock already wrote down: only what's new goes in, or a day's hours come out double
        if (grew > 0 && grew < 7 * 24 * 60) { const s = grew * 60 - (existing.clocked || 0); if (s >= 120) (data.playLog ||= []).push({ id: existing.id, t: Date.now(), s, steam: 1 }); existing.clocked = 0; existing.lastPlayed = Date.now(); }
        existing.steamMinutes = g.steamMinutes;
        if (g.steamByAcc) existing.steamByAcc = g.steamByAcc;
      }
      // it came in under a start file's name ("Game Direct", "Americas Launcher"), maybe while it was still unpacking: the
      // game's own name now. A name you wrote yourself stays
      const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const auto = [was, String(existing.target || '').split(/[\\/]/).pop().replace(/\.\w+$/, '')].map(flat);
      if (rk && was && flat(g.name) !== flat(was) && flat(existing.name) !== flat(g.name) && (auto.includes(flat(existing.name)) || isNumberName(existing.name))) {
        pv.log(`retro: "${existing.name}" is "${g.name}"`);
        existing.name = g.name; existing.image = ''; existing.hero = ''; delete existing.artTried; delete existing.artTried2; needCovers.push(existing);
      }
      if (!existing.image && g.image) existing.image = g.image;
      if (!existing.hero && g.hero) existing.hero = g.hero;
      updated++;
    } else {
      // the same game from two stores (e.g. EA app + Steam) shows once
      const key = (x) => String(x).toLowerCase().replace(/[™®©*]/g, '').replace(/^ea sports\s*/, '').replace(/[^a-z0-9\u0600-\u06ff]/g, '');
      const k = key(g.name);
      const twins = k.length > 2 ? allItems().filter((i) => { const k2 = key(i.name); return k2 && (k2 === k || (kind !== 'retro' && k2.length > 3 && k.length > 3 && (k2.endsWith(k) || k.endsWith(k2)))); }) : [];
      const leftOut = (why) => { if (kind === 'retro' && !retroSkipSaid.has(g.target)) { retroSkipSaid.add(g.target); pv.log(`retro: ${g.name} left out, ${why} (${g.target})`); } };
      // a Retro game that only sits in "مكتبتي" (yours, not installed) is installed now. One you moved down yourself stays
      // there, unless you ask for it from the menu or download it again
      const inTheWay = twins.find((i) => kind !== 'retro' || (!i.owned && !i.rom) || (i.down && quiet && at <= i.down));
      if (inTheWay) { leftOut(`"${inTheWay.name}" is already here`); continue; }
      const it = { id: uid(), categories: [], voice: '', ...g };
      if (isRemoved(it)) { // deleted before: it comes back when you ask from the menu, or when you downloaded it again after that
        if (!rk || (quiet && at <= (data.removed[rk] || 0))) { leftOut('you deleted it from here'); continue; }
        retroForgive(it);
      }
      // a file that isn't there (or a shortcut to nothing) never comes in: every game added by itself opens
      if (isDrivePath(it.target) && pv.pathsCheck) { const bad = await pv.pathsCheck([{ id: it.id, target: it.target }]).catch(() => null); if (bad?.length) { pv.log(`import ${kind}: skipped ${it.name}, its file isn't there (${it.target})`); continue; } }
      const back = rk && twins.find((i) => i.owned && !i.target && key(i.name) === k); // the same tile, with its play time and rating
      if (back) { back.target = g.target; back.source = g.source; back.owned = false; delete back.down; if (!back.image) needCovers.push(back); added++; continue; }
      const apps = page('apps');
      if (apps && kind !== 'apps' && APP_LIKE.test(it.name)) { apps.items.push(it); added++; continue; }
      if (kind === 'apps' || /\.lnk$/i.test(it.target) || /^shell:/i.test(it.target)) { if (pv.fileIcon && isDrivePath(it.target)) it.icon = await pv.fileIcon(it.target); }
      p.items.push(it);
      if (!it.image) needCovers.push(it);
      added++;
    }
  }
  save(); render();
  if (!quiet) toast(added ? `انضافت ${cnt(added, 'لعبة')}${updated ? `، وتحدثت ${updated}` : ''}` : `ما فيه ألعاب جديدة${updated ? ` (تحدث وقت اللعب لـ ${updated})` : ''}`);
  for (const it of needCovers) await autoCoverFor(it, false); // Epic games: look their art up
  if (pics.size) { let n = 0; for (const it of p.items) { const u = !it.image && !it.noArt && pics.get(retroKey(it)); if (u) { it.image = u; n++; } } if (n) { save(); render(); } }
  if (kind === 'retro') nameNumbers();
  if (kind === 'steam' && inElectron) fixSteamArt();
  return added;
}

// "من Retro Project": everything on the disk there, PC and console games, also ones deleted from here before
async function importRetro() {
  for (const k of Object.keys(data.removed || {})) if (/^rom:[a-z]:\\retro project\\/.test(k)) delete data.removed[k];
  const c = await syncRomGames(), n = await runImport('retro', page('games'));
  if (c) toast(`انضافت ${cnt(c + n, 'لعبة')}`);
  return c + n;
}

// First launch: bring in installed games and known programs automatically.
async function firstRunSetup() {
  if (!inElectron || data.firstRunDone) return;
  data.firstRunDone = true; save();
  const games = page('games');
  let steam = 0, epic = 0;
  // every store on this PC: Steam, Epic, Rockstar, Ubisoft, EA, Battle.net, GOG, Riot, Xbox
  if (games) {
    steam = await runImport('steam', games, true);
    epic = await runImport('epic', games, true);
    for (const k of ['rockstar', 'ubisoft', 'ea', 'battlenet', 'gog', 'riot', 'xbox', 'retro']) epic += await runImport(k, games, true);
  }
  const apps = page('apps');
  const known = [
    ['C:\\Retro Project\\Playnite\\Retro Project.exe', 'Retro Project'],
    ['C:\\Program Files\\PCSX2\\pcsx2-qt.exe', 'PCSX2'],
  ];
  let appsAdded = 0;
  if (apps) for (const [p, name] of known) {
    const info = await pv.fileInfo(p);
    if (!info.exists || apps.items.some((i) => i.target.toLowerCase() === p.toLowerCase())) continue;
    apps.items.push({ id: uid(), name, target: p, image: '', categories: [], voice: '', icon: await pv.fileIcon(p) });
    appsAdded++;
  }
  save(); render();
  pv.log(`first run: steam ${steam}, epic ${epic}, apps ${appsAdded}`);
  if (steam + epic) toast(`جبت ${steam + epic} لعبة من جهازك تلقائياً 🎮`);
}
$('#importBtn').onclick = (e) => {
  e.stopPropagation();
  const r = e.currentTarget.getBoundingClientRect();
  showCtx({ preventDefault() {}, clientX: r.left, clientY: r.bottom + 6 }, [
    { label: '⭐ كل الألعاب المثبتة (كل المتاجر)', run: () => importAllGames() },
    '-',
    { label: 'من Steam', run: () => runImport('steam') },
    { label: 'من Epic Games', run: () => runImport('epic') },
    { label: 'من Rockstar Games', run: () => runImport('rockstar') },
    { label: 'من Ubisoft Connect', run: () => runImport('ubisoft') },
    { label: 'من Retro Project (اللي حمّلتها)', run: () => importRetro() },
    { label: 'من EA app', run: () => runImport('ea') },
    { label: 'من Battle.net', run: () => runImport('battlenet') },
    { label: 'من GOG Galaxy', run: () => runImport('gog') },
    { label: 'من Riot (فالورانت، ليغ)', run: () => runImport('riot') },
    { label: 'من Xbox / Game Pass', run: () => runImport('xbox') },
    '-',
    { label: '🧰 البرامج المشهورة اللي عندك', run: () => importApps() },
    { label: '🧲 لعبة من تورنت أو رابط ماغنت…', run: () => openTorrentAdd() },
    { label: '📁 أخرى: اختر ملف من جهازك', run: () => openEditor(null) },
  ]);
};

async function importAllGames() {
  const g = page('games') || data.pages.find((p) => p.type === 'games');
  if (!g) return;
  toast('أدور على ألعابك بكل المتاجر…');
  let n = 0;
  for (const k of ['steam', 'epic', 'rockstar', 'ubisoft', 'ea', 'battlenet', 'gog', 'riot', 'xbox', 'retro']) n += await runImport(k, g, true);
  toast(n ? `✓ انضافت ${cnt(n, 'لعبة')} جديدة` : 'كل ألعابك موجودة من قبل');
}
async function importApps() {
  let apps = page('apps');
  if (!apps) { // the user removed it before; asking for programs brings it back
    apps = { id: 'apps', type: 'apps', name: 'تطبيقات', icon: '🧰', items: [] };
    data.pages.push(apps);
    data.removedPages = (data.removedPages || []).filter((x) => x !== 'apps');
  }
  toast('أدور على البرامج المشهورة…');
  const n = await runImport('apps', apps, true);
  goPage(apps.id);
  toast(n ? `✓ انضاف ${n} برنامج` : 'ما لقيت برامج جديدة');
}

// ---------- Emulators ----------
const emuDialog = $('#emuDialog');
const emuForm = $('#emuForm');
let editingPlatformId = null;
$('#emuPlatform').innerHTML = Object.entries(PLATFORMS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
$('#emuPlatform').onchange = () => {
  const pr = PLATFORMS[emuForm.platform.value];
  emuForm.exts.value = pr.exts; emuForm.args.value = pr.args;
};
// ---------- Console games: files found in Downloads / Emulators\Games, played without opening an emulator ----------
const BACKUP_CAT = 'احتياط (بدون محاكي هنا)'; // games kept for another device: nothing on this PC plays them
function addRomGame(r, quiet) {
  const g = page('games') || data.pages.find((p) => p.type === 'games');
  if (!g || !r?.file) return false;
  const all = allItems();
  const key = r.file.toLowerCase();
  if (all.some((i) => i.rom && i.rom.toLowerCase() === key)) { if (r.raw && !/^[\d\s._-]+$/.test(r.raw)) nameRomGame(r.file, cleanRomName(r.raw)); return false; }
  const again = all.find((i) => goneRetro(i) && String(i.retroAt || '').toLowerCase() === key); if (again) { retroBack(again, r.file, r.file); return true; }
  const kept = all.find((i) => isKept(i) && String(i.keep.rom || '').toLowerCase() === key); // packed before, and downloaded again: the same tile
  if (kept) { if (keepJobs.has(kept.id)) return false; kept.rom = kept.target = r.file; kept.owned = false; delete kept.down; if (data.removed) delete data.removed['rom:' + key]; save(); render(); return false; }
  const same = all.find((i) => !i.rom && String(i.target || '').toLowerCase() === key); // added before by its path: it just learns it's a console game
  if (same) { same.rom = r.file; same.console ||= r.console; same.platform ||= r.console; save(); if (r.raw && !isNumberName(r.raw)) nameRomGame(r.file, cleanRomName(r.raw)); return false; }
  // a shortcut that opened this game through another launcher's emulator (Retro Project / Playnite): it becomes this game
  const nm = cleanRomName(r.raw).toLowerCase();
  const alias = all.find((i) => !i.rom && /\\emulators?\\|playnite/i.test(i.target || '') && /\.exe$/i.test(i.target || '') && i.name.toLowerCase() === nm);
  if (alias) { alias.rom = r.file; alias.target = r.file; alias.console = r.console; alias.platform = r.console; alias.platformLabel = r.label; save(); return false; }
  if (data.removed && (!quiet || r.at > data.removed['rom:' + key])) delete data.removed['rom:' + key]; // you added it yourself, or downloaded it again: it comes back
  if (data.removed?.['rom:' + r.file.toLowerCase()]) return false;
  const name = cleanRomName(r.raw);
  g.items.push({ id: uid(), name, target: r.file, rom: r.file, console: r.console, platform: r.console, platformLabel: r.label,
    image: r.thumbs ? libretroCover(r.thumbs, r.raw) : '', categories: r.noEmu ? [BACKUP_CAT, r.label] : [r.label], voice: '', ...(r.noEmu ? { noEmu: true } : {}) });
  save();
  if (!r.thumbs && !/^[\d\s._-]+$/.test(name)) { const it = g.items[g.items.length - 1]; pv.findCover(name).then((a) => { if (a?.image) { it.image = a.image; save(); if (currentPageId === g.id) renderPage(); } }); }
  joinSoon(); // (a translated copy of one that's here: one tile)
  if (isNumberName(name)) { clearTimeout(numT); numT = setTimeout(nameNumbers, 1500); }
  if (!quiet) toast(`🎮 انضافت ${name} (${r.label}) — جاهزة، افتحها من الألعاب`);
  if (currentPageId === g.id || !currentPageId) render();
  return true;
}
pv.onRomAdded((r) => addRomGame(r));
// a game first shown by its number ("02669") learns its real name: rename it and find its picture
function nameRomGame(file, name, pic) {
  const key = String(file).toLowerCase(), it = allItems().find((i) => String(i.rom || i.romFile || '').toLowerCase() === key) || allItems().find((i) => String(i.target || i.retroAt || '').toLowerCase() === key);
  if (!it || !name || it.name === name || !(isNumberName(it.name) || /[\r\n]/.test(it.name))) return;
  it.name = name; it.image = ''; delete it.hero; delete it.artOk; delete it.artTried; delete it.artTried2; save(); render();
  pv.log(`console game named: ${file} -> ${name}`);
  const sys = PLATFORMS[it.console || it.platform]?.thumbs; // its own console's box first
  return (sys ? pv.consoleArt(sys, name).catch(() => null) : Promise.resolve(null)).then(async (u) => u || (await pv.findCover(name))?.image || pic || '').then((u) => { if (u && !it.image) { it.image = u; if (sys) it.artOk = true; save(); render(); } }).catch(() => {});
}
// No game keeps a number for a name, whichever way it came in: each one is asked about again until something knows it (Retro's
// record of its downloads, the disc itself). One nothing knows says what console it's for, and is asked about at every sync
let numT = 0, numBusy = false;
async function nameNumbers() {
  if (numBusy || !pv.realName) return; numBusy = true;
  try {
    for (const i of allItems().filter((x) => isNumberName(x.name))) {
      const file = i.rom || i.romFile || i.target || i.retroAt || ''; if (!/^[a-z]:[\\/]/i.test(file)) continue;
      const num = file.split(/[\\/]/).some((x) => x.replace(/\.\w+$/, '') === i.name.trim()); if (!num && !/بدون اسم/.test(i.name)) continue; // ("2048" is a real game: only a name that is its file's number)
      const r = await pv.realName(file).catch(() => null);
      if (r?.name) { await nameRomGame(file, cleanRomName(r.name), r.pic); continue; }
      const stand = `لعبة ${i.platformLabel || PLATFORMS[i.console || i.platform]?.label || 'ريترو'} (بدون اسم)`;
      if (i.name !== stand) { pv.log(`no name yet: ${file}`); i.name = stand; if (/\/Named_Boxarts\/[\d._-]+\.png$/.test(i.image || '')) i.image = ''; save(); render(); }
    }
  } finally { numBusy = false; }
}
pv.onRomRenamed?.((m) => nameRomGame(m.file, m.name));
let blockedToastAt = 0;
// a link pasted on top of another ("https://site.com/https://site.com/page"): keep the last full address
function cleanLink(u) { const m = String(u || '').match(/^https?:\/\/[^\s]*?(https?:\/\/\S+)$/i); return m ? m[1] : u; }
// a site that moved (its old address now sends everything to ads): move every saved link of it to the new address
function moveSite(oldHost, newHost) {
  const bare = (h) => h.replace(/^www\./, '');
  const re = new RegExp('(//|domain=)(www\\.)?' + bare(oldHost).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[/:?#&]|$)', 'gi');
  const fix = (v) => (typeof v === 'string' ? v.replace(re, (_m, a) => a + newHost) : v);
  let n = 0;
  for (const pg of data.pages || []) for (const i of pg.items || []) {
    const before = JSON.stringify([i.target, i.lastUrl, i.image, i.icon, i.watched]);
    i.target = fix(i.target); if (i.lastUrl) i.lastUrl = fix(i.lastUrl); if (i.image) i.image = fix(i.image); if (i.icon) i.icon = fix(i.icon);
    if (Array.isArray(i.watched)) i.watched = i.watched.map(fix);
    if (JSON.stringify([i.target, i.lastUrl, i.image, i.icon, i.watched]) !== before) n++;
  }
  save(); pv.log(`site moved: ${oldHost} -> ${newHost} (${n} items)`);
  return n;
}
// words to look the episode up with on the new address (sites often change their page names when they move)
function slugWords(u) { try { const seg = decodeURIComponent(new URL(u).pathname).split('/').filter(Boolean).pop() || ''; return seg.replace(/[-_+]+/g, ' ').replace(/^(مشاهدة|watch)\s+/i, '').replace(/\s+\S$/, '').trim(); } catch { return ''; } }
pv.onWebDead?.((h) => {
  const item = openItem, host = $('#wvHost'); if (!item || !host || $('#wvMoved')) return;
  const box = document.createElement('div'); box.id = 'wvMoved';
  box.innerHTML = `<b>⚠️ ${esc(h)}</b><p>${'هالموقع صار يحوّل كل زيارة لإعلان — غالبًا انتقل لرابط جديد. حط رابطه الجديد وأنقل له كل حلقاتك المحفوظة.'}</p>
    <div class="row"><input id="wvMovedUrl" dir="ltr" placeholder="${'الرابط الجديد'} (site.com)"><button class="btn" id="wvMovedGo">${'انقل'}</button></div>
    <div class="row"><button class="btn ghost" id="wvMovedFind">🔎 ${'دوّر على رابطه الجديد'}</button><button class="btn ghost" id="wvMovedX">✕</button></div>`;
  host.appendChild(box);
  const wv = host.querySelector('webview');
  $('#wvMovedX').onclick = () => box.remove();
  $('#wvMovedFind').onclick = () => { const b = h.replace(/^www\./, '').split('.')[0]; try { wv?.loadURL(`https://duckduckgo.com/?q=${encodeURIComponent(b + ' الرابط الجديد')}`); } catch {} };
  const go = () => {
    let nh = $('#wvMovedUrl').value.trim(); if (!nh) return;
    try { nh = new URL(/^https?:/i.test(nh) ? nh : 'https://' + nh).hostname; } catch { return toast('هذا مو رابط'); }
    if (nh.replace(/^www\./, '') === h.replace(/^www\./, '')) return toast('هذا نفس الرابط القديم');
    const oldUrl = item.lastUrl || item.target;
    moveSite(h, nh); box.remove();
    item._moveQ = { words: slugWords(oldUrl), host: nh }; item._rehome = true;
    toast(`✓ نقلت روابط ${h} للرابط الجديد`, 5000);
    try { wv?.loadURL(item.lastUrl || item.target); } catch {}
  };
  $('#wvMovedGo').onclick = go; $('#wvMovedUrl').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  setTimeout(() => $('#wvMovedUrl')?.focus(), 50);
});
// a site that says it won't work without tracking you: your word, for that site alone
pv.onTrackAsk?.((h) => {
  const d = document.createElement('dialog'); d.className = 'trk-ask'; let said;
  d.innerHTML = `<h2>هالموقع ما يشتغل إلا بالتتبع</h2><p class="hint"><bdi dir="ltr">${esc(h)}</bdi></p><p class="hint">لو وافقت، يرجع التتبع والإعلانات لهالموقع بس، والباقي يبقى محجوب. وتقدر تغيّر قرارك من زر الدرع فوق يسار.</p><div class="actions"><button type="button" class="btn ghost" data-y>أوافق</button><button type="button" class="btn primary" data-n>لا، خلّه محجوب</button></div>`;
  d.querySelector('[data-y]').onclick = () => { said = true; d.close(); }; d.querySelector('[data-n]').onclick = () => { said = false; d.close(); };
  d.addEventListener('close', () => { pv.trackAnswer(h, said); d.remove(); if (said) toast('وافقت، أفتح الموقع من جديد', 3500); }); document.body.append(d); d.showModal(); d.querySelector('[data-n]').focus();
});
// a server that wanted its own window: a small button over the page opens it here (✕ or 15 s hides it)
pv.onWebFill?.((w) => { if (w === 'page') { window.Watch.closeMenu?.(); return $('#webWrap').classList.remove('wv-peek'); } if (!openItem || !wvFill) return; if (w === 'move' || w === 'drm') return wvFill[w](); if (/^gone:/.test(w)) return Number(w.slice(5)) === wvTab() ? wvCrash() : undefined; wvFill(w === 'on' ? true : w === 'off' ? false : undefined); });
pv.onWebPopup?.((u) => {
  const host = $('#wvHost'), wv = host?.querySelector('webview'); if (!wv || !/^https?:/i.test(u)) return;
  let h = ''; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch {}
  wvAsk(`▶ افتح السيرفر هنا <bdi dir="ltr">${esc(h)}</bdi>`, () => wv.loadURL(u).catch(() => {}), 15000);
});
// the page crashed: the same show again, at your minute. More than three times in two minutes: only when you ask
let crashes = [];
function wvCrash() {
  const item = openItem, full = wvBody().classList.contains('wv-full'), again = () => { if (openItem !== item) return; openWeb(item, true); if (!full) return; let n = 0; const t = setInterval(() => { if (openItem !== item || ++n > 20) return clearInterval(t); if (window.__wvVideo?.wcId === wvTab() && window.__wvVideo.st?.playing) { clearInterval(t); wvFill?.(true); } }, 1500); }; // (it filled the screen: it does again once it plays) if (window.wvOff && window.wvOff !== 'win') attachWatch(true);
  crashes = crashes.filter((t) => Date.now() - t < 120000); if (crashes.push(Date.now()) > 3) return wvAsk('↻ الصفحة تطيح كل شوي، جرّبها مرة ثانية', () => { crashes = []; again(); });
  setTimeout(again, 700);
}
// one button over the page (✕ hides it)
function wvAsk(html, run, ms) {
  const host = $('#wvHost'); if (!host) return; $('#wvPop')?.remove();
  const box = document.createElement('div'); box.id = 'wvPop'; box.innerHTML = `<button class="btn primary">${html}</button><button class="btn ghost" title="إخفاء">✕</button>`;
  host.appendChild(box); const t = ms ? setTimeout(() => box.remove(), ms) : 0, end = () => { clearTimeout(t); box.remove(); };
  box.children[0].onclick = () => { end(); run(); }; box.children[1].onclick = end;
}
pv.onWebBlocked?.((h) => { if (Date.now() - blockedToastAt > 8000) { blockedToastAt = Date.now(); toast(`🛡 الموقع حاول يحوّلك لإعلان (${h})، وقّفته`, 4000); } });
pv.onRomStatus((m) => {
  if (m.step === 'bios') { toast(`🔑 لقيت بايوس ${m.name === 'ps1' ? 'PS1' : 'PS2'} وركّبته في مكانه`, 5000); return; }
  if (m.step === 'extract') toast(`📦 أفك ضغط ${m.name}…`);
  else if (m.step === 'convert') toast(`🔄 أجهّز ${m.name} للسويتش (يحوّل الصيغة، ياخذ كم دقيقة)…`);
  else if (m.step === 'keys') toast(`🔑 ${cnt(m.name, 'لعبة')} سويتش: حط ملف prod.keys من جهازك في مجلد BIOS، وأكمل الباقي لحالي`);
  else if (m.step === 'compat') toast('🎮 المحاكي طاح بهاللعبة، صلحتها: المرة الجاية تشتغل بطريقة رسم ثانية (OpenGL). شغّلها مرة ثانية');
  else if (m.step === 'firmware') toast('✅ ركّبت فيرموير السويتش لكل محاكيات السويتش');
  else if (m.step === 'fail') toast(`ما قدرت أجهّز ${m.name}`);
});
async function syncRomGames() {
  const r = await pv.romsList();
  let added = 0;
  for (const x of r.list || []) if (addRomGame(x, true)) added++;
  // games whose file was deleted from the Games folder leave the library too
  if (r.games) {
    // a removed duplicate ("Game (2).nsp"): the tile moves to the copy that stayed, keeping its playtime and rating
    const have = new Set((r.list || []).map((x) => x.file.toLowerCase()));
    for (const i of allItems()) {
      if (!i.rom || have.has(i.rom.toLowerCase())) continue;
      const alt = i.rom.replace(/( \(\d+\))+(\.[^.]+)$/, '$2');
      if (alt !== i.rom && have.has(alt.toLowerCase())) {
        const twin = allItems().find((x) => x !== i && x.rom && x.rom.toLowerCase() === alt.toLowerCase());
        if (twin) { twin.playtime = (twin.playtime || 0) + (i.playtime || 0); if (!twin.ratings && i.ratings) twin.ratings = i.ratings; }
        else { i.rom = alt; i.target = alt; }
        save();
      }
    }
    const gone = (i) => i.rom && i.rom.toLowerCase().startsWith(r.games.toLowerCase()) && !(r.list || []).some((x) => x.file.toLowerCase() === i.rom.toLowerCase());
    for (const p of data.pages) { const before = p.items.length; p.items = p.items.filter((i) => !gone(i)); if (p.items.length !== before) save(); }
  }
  // a console's own files (BIOS) that an earlier version took for games, wherever they are: out of the library
  const sys = new Set();
  for (const i of allItems()) { const f = i.rom || i.target || ''; if (/^([a-z]:)?[\\/].*\.(bin|img|pce)$/i.test(f) && await pv.biosIs?.(f).catch(() => false) && !(await pv.romImport(f).catch(() => true))) sys.add(i.id); }
  if (sys.size) { for (const p of data.pages) p.items = p.items.filter((i) => !sys.has(i.id)); save(); render(); pv.log(`BIOS files taken out of the games: ${sys.size}`); }
  if (added) { save(); render(); pv.log(`console games synced: +${added}`); }
  nameNumbers();
  return added;
}

// ---------- Emulator programs: download + keep them on the emulators page ----------
async function addEmulatorTiles(list) {
  const ep = emuPage(); if (!ep) return 0;
  let added = 0;
  for (const r of list) {
    if (!r.exe) continue;
    let it = ep.items.find((i) => i.emuId === r.id || i.target === r.exe);
    if (!it && data.removed?.['emu:' + r.id]) continue;
    if (!it) {
      it = { id: uid(), name: r.name, target: r.exe, image: '', categories: ['المحاكيات'], voice: r.name, emuId: r.id };
      ep.items.push(it); added++;
    }
    it.emuId = r.id; it.desc = r.desc; it.target = r.exe;
    if (!it.icon) { try { it.icon = await pv.fileIcon(r.exe); } catch {} }
  }
  // Emulators first, then games
  ep.items.sort((a, b) => (b.emuId ? 1 : 0) - (a.emuId ? 1 : 0));
  save();
  return added;
}
const emuProg = document.createElement('div');
emuProg.id = 'emuProg'; emuProg.hidden = true;
document.body.appendChild(emuProg);
const emuRows = {};
let emuPlan = null; // { n, t0 } from the main side: how many emulators have to come down
const emb = (b) => (b / 1048576).toFixed(b > 104857600 ? 0 : 1);
const emins = (s) => s < 60 ? 'أقل من دقيقة' : s < 3600 ? `${Math.ceil(s / 60)} دقيقة` : `${Math.floor(s / 3600)} ساعة و${Math.ceil((s % 3600) / 60)} دقيقة`;
pv.onEmuProgress((m) => {
  if (m.step === 'plan') { emuPlan = { n: m.n, t0: Date.now() }; if (!m.n) return; for (const k in emuRows) delete emuRows[k]; for (const nm of m.names || []) emuRows[nm] = { name: nm, step: 'wait' }; }
  else { const o = emuRows[m.name]; if (m.step === 'download' && m.got) { m.t0 = o?.t0 || Date.now(); m.speed = m.got / Math.max(0.5, (Date.now() - m.t0) / 1000); } emuRows[m.name] = { ...(o || {}), ...m }; }
  emuProg.hidden = !!emuProg.dataset.gone;
  const rows = Object.values(emuRows);
  const label = (r) => r.step === 'wait' ? '⏳ بالدور' : r.step === 'download' ? (r.cores ? `${r.cores[0]} من ${r.cores[1]}` : `⬇ ${r.pct || 0}%` + (r.total ? ` • ${emb(r.got || 0)} من ${emb(r.total)} MB` : r.got ? ` • ${emb(r.got)} MB` : '')) : r.step === 'extract' ? '📦 فك الضغط' : r.step === 'done' ? '✓ جاهز' : '✗ ما نزل';
  // the big line on top: how far along all of it is, and roughly how long is left
  const emus = rows.filter((r) => r.id !== 'cores');
  const n = emuPlan?.n || emus.length;
  const fin = emus.filter((r) => r.step === 'done' || r.step === 'fail').length;
  const cur = emus.find((r) => r.step === 'download' || r.step === 'extract');
  const frac = n ? Math.min(1, (fin + (cur ? (cur.step === 'extract' ? 0.95 : (cur.pct || 0) / 100) : 0)) / n) : 1;
  const secs = emuPlan && frac > 0.02 ? ((Date.now() - emuPlan.t0) / 1000) * (1 - frac) / frac : 0;
  const cores = rows.find((r) => r.id === 'cores');
  let head, sub;
  if (n && fin < n) { head = `أجهّز المحاكيات… ${Math.min(n, fin + 1)} من ${n}`; sub = (secs ? `باقي تقريباً ${emins(secs)}` : 'أحسب الوقت الباقي…') + (cur?.speed ? ` • ${emb(cur.speed)} MB/ث` : ''); }
  else if (cores && cores.step !== 'done') { head = 'آخر خطوة: أجهّز أجهزة RetroArch'; sub = `${cores.cores?.[0] || 0} من ${cores.cores?.[1] || '…'}`; }
  else { head = '✓ كل شي جاهز'; sub = 'تقدر تلعب الحين'; }
  const all = cores && cores.step !== 'done' && (!n || fin >= n) ? (cores.pct || 0) : Math.round(frac * 100);
  emuProg.innerHTML = `<button class="ep-x" title="صغّرها">–</button><button class="ep-x ep-hide" title="خبّها (تكمل بالخلفية)">✕</button><b>${esc(head)}</b><div class="ep-sub">${esc(sub)} <span>${all}%</span></div><div class="ep-bar"><i style="width:${all}%"></i></div>` +
    `<div class="ep-list">` + rows.map((r) =>
    `<div class="ep-row ${r.step}"><span>${esc(r.name)}</span><small>${label(r)}</small>${r.step === 'download' ? `<i style="--p:${r.pct || 0}%"></i>` : ''}</div>`).join('') + `</div>`;
  emuProg.classList.toggle('mini', !!emuProg.dataset.mini);
  emuProg.querySelector('.ep-x').onclick = () => { emuProg.dataset.mini = emuProg.dataset.mini ? '' : '1'; emuProg.classList.toggle('mini', !!emuProg.dataset.mini); };
  // hidden: it keeps going in the background, and a small chip shows how far it is (click it to bring the box back)
  emuProg.querySelector('.ep-hide').onclick = () => { emuProg.dataset.gone = '1'; emuProg.hidden = true; toast('يكمل التحميل بالخلفية 👍'); };
  let chip = $('#emuChip');
  if (emuProg.dataset.gone && !head.startsWith('✓')) {
    if (!chip) { chip = document.createElement('button'); chip.id = 'emuChip'; chip.onclick = () => { delete emuProg.dataset.gone; emuProg.hidden = false; chip.remove(); }; document.body.appendChild(chip); }
    chip.textContent = `⬇ ${all}%`; chip.title = head + ' • ' + sub;
  } else chip?.remove();
  // the very first setup finished: offer a restart so everything that came down is picked up cleanly. Never by itself: with
  // the app behind another window nobody saw the countdown, and it looked like the app had closed on its own
  if (head.startsWith('✓') && !data.emuSetupRestarted && emuPlan?.n) {
    data.emuSetupRestarted = true; save();
    const bar = document.createElement('div'); bar.className = 'upd-bar';
    bar.innerHTML = '<span>✓ خلص التجهيز. أعد تشغيل البرنامج لما يناسبك عشان يشتغل كل شي صح</span><button class="btn primary sm">الحين</button><button class="btn ghost sm">لا، بعدين</button>';
    document.body.appendChild(bar);
    const [now, later] = bar.querySelectorAll('button');
    now.onclick = () => pv.updateRestart();
    later.onclick = () => bar.remove();
  }
  const cl = emuProg.querySelector('.ep-list'); const act = cl.querySelector('.download, .extract'); if (act) act.scrollIntoView({ block: 'nearest' });
  if (head.startsWith('✓')) setTimeout(() => { if (!Object.values(emuRows).some((r) => ['download', 'extract', 'wait'].includes(r.step))) emuProg.hidden = true; }, 8000);
});
async function installEmulators(ids) {
  toast('🕹️ أحمّل المحاكيات المعروفة… تقدر تكمل شغلك عادي');
  await addEmulatorTiles(((await pv.emuCatalog().catch(() => [])) || []).filter((x) => x.exe)); // ones already on the PC show up right away
  if (currentPageId === emuPage()?.id) render();
  let res = await pv.emuInstall(ids).catch((e) => { pv.log('emu install failed ' + (e?.message || e)); return []; });
  if (!Array.isArray(res)) res = [];
  await addEmulatorTiles(res.filter((r) => r.ok));
  const ok = res.filter((r) => r.ok).length, bad = res.filter((r) => !r.ok);
  pv.log(`emulators: ${ok} ready, failed: ${bad.map((b) => b.name + ' (' + b.error + ')').join(', ') || 'none'}`);
  if (!ids && (ok || !bad.length)) { data.emusV1 = true; save(); } // (no internet: tried again next time)
  pv.emuPrepare().then((c) => { pv.log('emulators prepared, cores: ' + [].concat(c || []).join(',')); data.emuPrepV1 = true; save(); });
  render();
  toast(bad.length && !ok ? '⚠️ ما قدرت أنزّل المحاكيات. تأكد من النت وجرّب من ⚙ المحاكيات' : bad.length ? `✓ ${ok} محاكي جاهز، وما نزل: ${bad.map((b) => b.name).join('، ')}` : `✓ كل المحاكيات جاهزة (${ok})`);
}
window.installEmulators = installEmulators;

function emuPage() { return page('emu') || data.pages.find((p) => p.type === 'emu'); }
async function openEmuDialog(platformId = null) {
  const ep = emuPage();
  if (!ep) return;
  ep.platforms ||= [];
  editingPlatformId = platformId;
  const pl = ep.platforms.find((x) => x.id === platformId);
  emuForm.reset();
  emuForm.platform.value = pl?.platform || 'ps2';
  $('#emuPlatform').onchange();
  if (pl) { emuForm.exe.value = pl.exe; emuForm.romDir.value = pl.romDir; emuForm.exts.value = pl.exts; emuForm.args.value = pl.args; }
  else {
    const found = (await pv.detectEmulators()).find((d) => !ep.platforms.some((x) => x.exe === d.exe));
    if (found) { emuForm.platform.value = found.platform; $('#emuPlatform').onchange(); emuForm.exe.value = found.exe; }
  }
  $('#emuFormTitle').textContent = pl ? `تعديل ${PLATFORMS[pl.platform]?.label || ''}` : 'إضافة منصة';
  drawEmuList();
  if (!emuDialog.open) emuDialog.showModal();
}
async function discoverEmus(auto = false) {
  const ep = emuPage();
  const box = $('#emuFound');
  if (box && !auto) box.innerHTML = '<p class="hint">أدوّر في جهازك…</p>';
  const r = await pv.discoverEmus();
  const emuFor = (pl) => r.emus.find((e) => e.platform === pl);
  const pairs = [], lonely = [];
  for (const f of r.folders) {
    if (f.platform === '?' || ep.platforms.some((x) => x.romDir === f.dir)) continue;
    const e = emuFor(f.platform);
    (e ? pairs : lonely).push({ ...f, exe: e?.exe });
  }
  if (auto) {
    for (const p of pairs) { const pl = { id: uid(), platform: p.platform, exe: p.exe, romDir: p.dir, exts: PLATFORMS[p.platform].exts, args: PLATFORMS[p.platform].args }; ep.platforms.push(pl); await scanPlatform(pl); }
    pv.log(`emu auto: added ${pairs.length}, ${lonely.length} folders without emulator, ${r.emus.length} emulators`);
    save(); return;
  }
  if (!box) return;
  if (!pairs.length && !lonely.length) {
    box.innerHTML = `<p class="hint">ما لقيت مجلدات ألعاب محاكيات واضحة.${r.emus.length ? ` لقيت محاكيات: ${[...new Set(r.emus.map((e) => PLATFORMS[e.platform]?.label || 'RetroArch'))].join('، ')}، حدّد مجلد ألعابها تحت.` : ''}</p>`;
    return;
  }
  box.innerHTML = `<h3>لقيت في جهازك</h3>` + [...pairs, ...lonely].map((f, n) => `
    <div class="emu-row"><div><b>${esc(PLATFORMS[f.platform]?.label || f.platform)}</b> <small dir="ltr">${esc(f.dir)}</small><small>${cnt(f.count, 'لعبة')}${f.exe ? '' : ' • محتاج تختار المحاكي'}</small></div>
      <div class="emu-actions"><button type="button" class="btn ${f.exe ? 'primary' : 'ghost'}" data-found="${n}">${f.exe ? 'إضافة' : 'اختيار المحاكي…'}</button></div></div>`).join('');
  const all = [...pairs, ...lonely];
  box.querySelectorAll('[data-found]').forEach((b) => b.onclick = async () => {
    const f = all[Number(b.dataset.found)];
    if (!f.exe) { emuForm.platform.value = f.platform; $('#emuPlatform').onchange(); emuForm.romDir.value = f.dir; editingPlatformId = null; toast('اختر برنامج المحاكي واضغط حفظ'); return; }
    const pl = { id: uid(), platform: f.platform, exe: f.exe, romDir: f.dir, exts: PLATFORMS[f.platform].exts, args: PLATFORMS[f.platform].args };
    ep.platforms.push(pl); save(); b.disabled = true; b.textContent = '✓';
    await scanPlatform(pl);
  });
}

function drawEmuList() {
  const ep = emuPage();
  $('#emuList').innerHTML = ep.platforms.length ? ep.platforms.map((pl) => `
    <div class="emu-row">
      <div><b>${esc(PLATFORMS[pl.platform]?.label || pl.platform)}</b>
        <small dir="ltr">${esc(pl.romDir)}</small>
        <small>${ep.items.filter((i) => i.platformId === pl.id).length} لعبة</small></div>
      <div class="emu-actions">
        <button type="button" class="btn ghost" data-rescan="${pl.id}">⟳ تحديث</button>
        <button type="button" class="btn ghost" data-edit="${pl.id}">تعديل</button>
        <button type="button" class="btn ghost danger-text" data-del="${pl.id}">حذف</button>
      </div>
    </div>`).join('') : '<p class="hint">ما فيه منصات للحين.</p>';
  $('#emuList').querySelectorAll('[data-rescan]').forEach((b) => b.onclick = () => scanPlatform(ep.platforms.find((x) => x.id === b.dataset.rescan)));
  $('#emuList').querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openEmuDialog(b.dataset.edit));
  $('#emuList').querySelectorAll('[data-del]').forEach((b) => b.onclick = () => {
    const pl = ep.platforms.find((x) => x.id === b.dataset.del);
    if (!confirm(`حذف ${PLATFORMS[pl.platform]?.label} وألعابها من القائمة؟ (ملفات الألعاب ما تنحذف)`)) return;
    ep.platforms = ep.platforms.filter((x) => x !== pl);
    ep.items = ep.items.filter((i) => i.platformId !== pl.id);
    save(); drawEmuList(); if (currentPageId === ep.id) renderPage();
  });
}
$('#emuPickExe').onclick = async () => { const f = await pv.pickFile('file'); if (f) emuForm.exe.value = f; };
$('#emuPickDir').onclick = async () => { const d = await pv.pickDir(); if (d) emuForm.romDir.value = d; };
$('#emuClose').onclick = () => emuDialog.close();
emuForm.onsubmit = async (e) => {
  e.preventDefault();
  const ep = emuPage();
  const fields = {
    platform: emuForm.platform.value,
    exe: emuForm.exe.value.trim().replace(/^"(.*)"$/, '$1'),
    romDir: emuForm.romDir.value.trim().replace(/^"(.*)"$/, '$1'),
    exts: emuForm.exts.value.trim() || PLATFORMS[emuForm.platform.value].exts,
    args: emuForm.args.value.trim() || '{rom}',
  };
  let pl = ep.platforms.find((x) => x.id === editingPlatformId);
  if (pl) Object.assign(pl, fields); else { pl = { id: uid(), ...fields }; ep.platforms.push(pl); }
  editingPlatformId = pl.id;
  save();
  await scanPlatform(pl);
};
// Find real box art for emulator games (matched against the archive's file list)
async function fixConsoleArt(force = false) {
  // console games live on the games page now (item.rom + item.console), not only on the emulator page
  const list = allItems().filter((it) => (it.rom && it.console) || (findItem(it.id)?.page?.type === 'emu' && it.platform));
  let fixed = 0, tried = 0;
  for (const it of list) {
    if (it.artOk && !force) continue;
    if (it.image && !/libretro-thumbnails/.test(it.image)) continue; // a picture it already has (or you picked) stays
    const sys = PLATFORMS[it.console || it.platform]?.thumbs; if (!sys) continue;
    const file = it.rom || it.romFile;
    const raw = file ? file.split(/[\\/]/).pop().replace(/\.[^.]+$/, '') : it.name;
    tried++;
    const url = (await pv.consoleArt(sys, raw)) || (raw !== it.name ? await pv.consoleArt(sys, it.name) : null);
    if (url) { it.image = url; fixed++; } else if (!it.image) it.image = libretroCover(sys, raw); // let the region-name guesses try
    it.artOk = true;
  }
  if (tried) { save(); if (currentPageId) renderPage(); pv.log(`console art: ${tried} games, found ${fixed}`); }
}

async function scanPlatform(pl) {
  const ep = emuPage();
  const pr = PLATFORMS[pl.platform] || PLATFORMS.other;
  toast(`أدور على ألعاب ${pr.label}…`);
  const found = await pv.scanRoms(pl.romDir, pl.exts.split(/[,\s]+/).filter(Boolean));
  const argT = splitArgs(pl.args);
  let added = 0;
  const seen = new Set();
  for (const f of found) {
    seen.add(f.file);
    const args = argT.map((a) => a === '{rom}' ? f.file : a.replace('{rom}', f.file));
    const existing = ep.items.find((i) => i.romFile === f.file);
    if (existing) { Object.assign(existing, { target: pl.exe, args, platformLabel: pr.label }); continue; }
    ep.items.push({
      id: uid(), name: cleanRomName(f.raw), target: pl.exe, args, romFile: f.file,
      platformId: pl.id, platform: pl.platform, platformLabel: pr.label,
      image: libretroCover(pr.thumbs, f.raw), categories: [pr.label], voice: '',
    });
    added++;
  }
  // Remove games whose files are gone
  const before = ep.items.length;
  ep.items = ep.items.filter((i) => i.platformId !== pl.id || seen.has(i.romFile));
  const removed = before - ep.items.length;
  save();
  if (emuDialog.open) drawEmuList();
  if (currentPageId === ep.id) render();
  fixConsoleArt();
  toast(found.length ? `${pr.label}: ${cnt(found.length, 'لعبة')}${added ? ` (جديدة ${added})` : ''}${removed ? `، انشال ${removed}` : ''}` : `ما لقيت ألعاب ${pr.label} في المجلد`);
}
$('#emuBtn').onclick = () => openEmuDialog();
$('#emuDiscover').onclick = () => discoverEmus();
$('#emuGet').onclick = () => { $('#emuDialog').close(); installEmulators(); };
$('#emuGames').onclick = () => pv.romsFolder('games');
$('#emuTorrent').onclick = () => { $('#emuDialog').close(); openTorrentAdd(); };
$('#emuBios').onclick = () => pv.romsFolder('bios');

// ---------- Launching ----------
const launchedAt = new Map(); let launchesInFlight = 0;
async function launchItem(item) {
  // pressed two or three times fast (or a double-click right after a click): open it once, not three times
  if (Date.now() - (launchedAt.get(item.id) || 0) < 2500 || launchesInFlight > 1) return;
  launchedAt.set(item.id, Date.now());
  launchesInFlight++;
  try { return await launchItemNow(item); } finally { launchesInFlight--; }
}
// A download is running and you start a game: keep it at full speed, or slow it down so the game's ping stays clean?
// Asked once (unless you tick "don't ask again"); the answer also covers games started from outside the app.
async function askTorSpeed() {
  const set = data.settings.torGame;
  if (set === 'normal' || set === 'slow') { pv.torGameSpeed?.(set); return; }
  const n = await pv.torActive?.().catch(() => 0);
  if (!n) return;
  const pick = await new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'tor-ask'; d.dir = 'rtl';
    d.innerHTML = `<h2>⬇ فيه تحميل شغّال</h2><p>وقت اللعب، تبي التحميل يكمّل:</p>
      <div class="actions"><button class="btn primary" data-v="normal">بسرعته العادية</button><button class="btn ghost" data-v="slow">أبطأ (عشان البنق)</button></div>
      <label class="check"><input type="checkbox" id="torRemember"> لا تسألني مرة ثانية (تغيّره من الإعدادات ← متقدم)</label>`;
    document.body.appendChild(d); d.showModal();
    d.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { if (d.querySelector('#torRemember').checked) { data.settings.torGame = b.dataset.v; save(); } d.close(b.dataset.v); });
    d.onclose = () => { d.remove(); res(d.returnValue || 'normal'); };
  });
  await pv.torGameSpeed?.(pick);
}
async function launchItemNow(item) {
  if (isKept(item)) return keepBack(item);
  if (keepJobs.has(item.id)) return toast('شغّال عليها الحين، انتظر لين يخلص');
  // its file was deleted or moved: say so and offer to point at the new place, instead of failing quietly
  if ((data.missing || []).includes(item.id)) {
    if (confirm(`ما لقيت ملف "${item.name}" (انحذف أو انتقل).\nتبي تختار مكانه الجديد؟`)) {
      const f = await pv.pickFile('file');
      if (f) { if (item.rom) item.rom = f; else item.target = f; data.missing = data.missing.filter((x) => x !== item.id); save(); render(); toast(`✓ ${item.name} رجع`); }
    }
    return;
  }
  item.lastOpened = Date.now();
  save();
  window.Music?.pauseForApp();
  // Paid streaming sites protect their videos, so they play in the normal browser
  if (isWeb(item.target) && item.external) { await pv.launch(item.target, item.id); return toast(`جاري فتح ${item.name} في المتصفح…`); }
  if (isWeb(item.target)) return openWeb(item);
  if (item.owned && !item.target) { // got its torrent saved? download it again from there
    const t = (data.torLib || []).find((x) => gameKey(x.title) && (gameKey(item.name).includes(gameKey(x.title)) || gameKey(x.title).includes(gameKey(item.name))));
    if (t && confirm(`${item.name} مو محمّلة. أنزّلها من التورنت المحفوظ؟`)) { const r = await pv.torAdd(t.file); if (r.ok) { t.state = 'downloading'; t.pct = 0; save(); toast('🔎 جاري البحث عن مصادر…'); } else toast('ما قدرت: ' + r.error); return; }
  }
  if (goneRetro(item)) return openRetro(item);
  if (item.owned && !item.target) { toast(`${item.name} مو مثبتة، أفتح لك صفحتها في ستيم`); return pv.launch(`https://store.steampowered.com/search/?term=${encodeURIComponent(item.name)}`); }
  if (item.rom && item.noEmu) await rightStart(item, false);
  if (item.rom && item.noEmu) { // a backup copy for another device: show where the file is
    toast(`📦 ${item.name} (${item.platformLabel || 'جهاز ثاني'}) محفوظة احتياط، ما لها محاكي بهالجهاز. فتحت لك مكان الملف`);
    return pv.showCard?.(item.rom);
  }
  if (item.rom) { // console game: straight into the right emulator
    await askTorSpeed();
    toast(`🎮 جاري تشغيل ${item.name}…`);
    const e2 = await pv.romLaunch(item.id, item.rom, item.console, item.emuPref || '');
    if (e2) toast(e2); else { pv.restStart?.(item.name); dcGame(item); } // the game is starting: the whole app stops until it closes
    return;
  }
  // a game (games / emulators page): the app stops completely while you play
  const pt = findItem(item.id)?.page?.type || findItem(item.id)?.page?.id;
  const isGame = ['games', 'emu'].includes(pt);
  if (pt === 'games' && !isWeb(item.target) && !(await rightStart(item, true))) return; // it would only open a translation's files
  if (isGame) await askTorSpeed();
  const err = await pv.launch(item.target, item.id, item.args, isGame);
  toast(err ? `ما قدرت أفتح: ${err}` : `جاري فتح ${item.name}…`);
  if (!err && isGame) { setTimeout(() => pv.restStart?.(item.name), 1500); dcGame(item); }
}

let videoPoll = null, eyePoll = null, introPoll = null, wvKeep = null, wvFill = null;
// ---------- ✨ The picture: how sharp, and the site's highest quality by itself (quality.js) ----------
// How strong it gets goes by the PC: main.js tries it out once (look:try), and only what this PC manages is offered. 'auto' takes
// the best of it. Off while a game runs (the video on the second screen), so nothing is taken from the game
let vqGame = false, vqPc = null, vqBusy = false; const VQ = { 0: 'بدون تحسين', 4: 'ألوان أوضح', 1: 'تحسين خفيف', 2: 'تحسين قوي', 3: 'تحسين فائق' }, VQ_IC = { 0: '🚫', 4: '🎨', 1: '✨', 2: '💎', 3: '🚀' }, VQ_PART = { 4: 1, 1: 2, 2: 2, 3: 3 };
const vqRead = async () => { vqPc = await pv.lookInfo?.().catch(() => null) || vqPc; }; vqRead();
const vqFits = (n) => { const m = vqPc ? vqPc.max[VQ_PART[n]] : 1e9; return !n || m >= vqPc?.px * .98 || !vqPc ? 2 : m > 3e5 ? 1 : 0; }; // 2 over the whole screen, 1 only in a window, 0 not at all
const vqAuto = () => (vqPc?.tried && vqFits(2) === 2 ? 2 : vqFits(1) ? 1 : vqFits(4) ? 4 : 0), vqLevel = () => { const n = data.settings.vq ?? 'auto'; return n === 'auto' || !vqFits(n) ? vqAuto() : n; }, vqLook = () => (vqGame || vqBusy || data.settings.vlight ? 0 : vqLevel());
const vqTry = async () => { vqBusy = true; if (openItem) await wvLook(); const r = await pv.lookTry?.().catch(() => null); vqBusy = false; await vqRead(); if (openItem) wvLook(); return !!r; };
const wvTab = () => { try { return $('#wvHost webview').getWebContentsId(); } catch { return 0; } }; // (0: nothing open)
const wvLook = () => { const id = wvTab(); const light = !!data.settings.vlight; $('#wvLook').classList.toggle('on', !light && vqLevel() > 0); return id ? pv.videoLook(id, vqLook(), light ? 2 : data.settings.vbest !== false).catch(() => null) : null; };
async function vqMenu(e, now, apply, site) {
  await vqRead(); if (vqPc && !vqPc.tried && !vqPc.safe && !vqGame) { toast('أقيس قوة جهازك عشان أعرض لك اللي يناسبه، ثواني…', 8000); await vqTry(); toast('خلص القياس ✓', 1500); }
  const cur = data.settings.vq ?? 'auto', best = data.settings.vbest !== false, set = (k, v) => () => { data.settings[k] = v; save(); apply(); };
  const fit = [4, 1, 2, 3].filter(vqFits), full = fit.filter((n) => vqFits(n) === 2).pop() || 0;
  showCtx(e, [
    { ic: cur === 'auto' ? '✅' : '🖥️', label: `تلقائي حسب جهازك: ${VQ[vqAuto()]}`, run: set('vq', 'auto') }, '-',
    ...[0, ...fit].map((n) => ({ ic: cur === n ? '✅' : VQ_IC[n], label: VQ[n] + (vqFits(n) === 1 ? ' (بالنافذة بس)' : ''), run: set('vq', n) })),
    ...(site ? ['-', { ic: best && !data.settings.vlight ? '✅' : '⬆️', label: 'أعلى جودة لحالها', run: () => { data.settings.vlight = false; set('vbest', !best)(); } }, { ic: data.settings.vlight ? '✅' : '🪶', label: 'متابعة خفيفة: 720p وبدون تحسين', run: set('vlight', !data.settings.vlight) }] : []), ...(now ? ['-', { ic: '📺', label: `الجودة الحين ${now}p`, run: () => {} }] : []),
    ...(vqPc?.tried ? ['-', { ic: '💪', label: full ? `بملء الشاشة: ${VQ[full]}` : fit.length ? 'التحسين عندك بالنافذة بس' : 'جهازك ما يتحمّل تحسين الصورة', run: () => {} }, { ic: '📏', label: 'قِس قوة جهازي من جديد', run: async () => { toast('أقيس قوة جهازك، ثواني…', 8000); const ok = await vqTry(); apply(); toast(ok ? `خلص القياس، والمناسب لجهازك: ${VQ[vqAuto()]}` : 'ما قدرت أقيس الحين، جرّب بعد شوي'); } }] : [])]);
}
setTimeout(async function go() { // by itself the first time, when nothing else is going on (after the drawing speed below is known)
  await vqRead(); if (!inElectron || !vqPc || vqPc.tried || vqPc.safe) return;
  if (document.hidden || !document.hasFocus() || window.SB_PAUSED?.() || !$('#webWrap').hidden || musWv || vqGame || document.body.classList.contains('playing-video') || (await pv.gpuDue?.().catch(() => false))) return void setTimeout(go, 60000);
  if (!(await vqTry())) setTimeout(go, 600000);
}, 40000);
pv.onRest?.((m) => { vqGame = m === 'game'; if (openItem) { wvLook(); pv.videoMend?.(wvTab(), 0); } }); pv.restGet?.().then((m) => { vqGame = !!m; }).catch(() => {});
// ---------- Where you stopped, page by page ----------
// Every page you watch something on keeps its own minute (item.spots), so one site can hold many shows and films, and going
// to the front page, a search or another title doesn't lose the one you were on.
const PAGE_NOISE = /^(t|time|start|time_continue|ts|pos|position|utm_.*|ref|si|feature|pp|list|index|autoplay|fbclid|gclid|server|srv|player|quality|res)$/i;
function pageKey(u, withHost) {
  try {
    const x = new URL(u), q = [...x.searchParams], ep = q.some(([k]) => /^(e|ep|episode)$/i.test(k));
    const keep = q.filter(([k, v]) => !PAGE_NOISE.test(k) && !(/^s$/i.test(k) && !ep && /^\d+$/.test(v))).map(([k, v]) => k + '=' + v).sort().join('&'); // ("s" is a second on some sites, a season next to an episode)
    let p = x.pathname; try { p = decodeURIComponent(p); } catch {}
    return (withHost ? x.host.replace(/^www\./, '') : '') + (p.replace(/\/+$/, '') || '/') + (keep ? '?' + keep : '') + (/^#!?\//.test(x.hash) ? x.hash : ''); // (sites whose pages live after the #)
  } catch { return String(u || ''); }
}
function keepSpot(item, key, t, d) {
  if (!key || !(d >= 120)) return;
  const all = (item.spots ||= {}); all[key] = { t: Math.round(t), d: Math.round(d), at: Date.now() };
  const ks = Object.keys(all); if (ks.length > 150) for (const k of ks.sort((a, b) => all[a].at - all[b].at).slice(0, ks.length - 120)) delete all[k];
}
const OWN_RESUME = /(^|\.)(netflix\.com|disneyplus\.com|primevideo\.com)$/i; // they put you back themselves, and their players break when moved from outside
const PLAY_PAGE = /\/(watch|video|videos|play|player|movie|movies|film|films|title|embed|episode|episodes)([\/\-_.?]|$)|فيلم|مشاهدة|مسلسل/i;
// 😴 sleep timer for watching: after the chosen time (or at the end of the current episode) the player closes
// on its own — it saves where you stopped first — so a late-night binge doesn't run till morning.
const watchSleep = { timer: null, warn: null, mode: 0, afterEp: false };
const SLEEP_STEPS = [{ m: 0 }, { m: 30 }, { m: 60 }, { m: 90 }, { m: -1 }];
const wvSleepTag = (t) => { const b = $('#wvSleep'); if (!b) return; b.querySelector('em').textContent = t || 'مطفي'; b.classList.toggle('on', !!t); $('#wvMore')?.classList.toggle('on', !!t); };
function clearWatchSleep() { clearTimeout(watchSleep.timer); clearTimeout(watchSleep.warn); watchSleep.timer = watchSleep.warn = null; watchSleep.mode = 0; watchSleep.afterEp = false; wvSleepTag(''); }
function cycleWatchSleep() {
  clearTimeout(watchSleep.timer); clearTimeout(watchSleep.warn); watchSleep.timer = watchSleep.warn = null; watchSleep.afterEp = false;
  watchSleep.mode = (watchSleep.mode + 1) % SLEEP_STEPS.length;
  const s = SLEEP_STEPS[watchSleep.mode]; wvSleepTag(s.m === -1 ? 'آخر الحلقة' : s.m ? cnt(s.m, 'دقيقة') : '');
  if (s.m === 0) { toast('أُلغي مؤقّت النوم'); return; }
  if (s.m === -1) { watchSleep.afterEp = true; toast('😴 بيوقف بعد ما تخلص هالحلقة'); return; }
  toast(`😴 بيوقف بعد ${cnt(s.m, 'دقيقة')}`);
  watchSleep.warn = setTimeout(() => toast('😴 باقي دقيقة ويوقف — غيّره من ⋯ فوق لو تبي تكمّل'), Math.max(0, s.m - 1) * 60000);
  watchSleep.timer = setTimeout(() => { toast('😴 تصبح على خير'); if (!$('#webWrap').hidden) closeWeb(); }, s.m * 60000);
}
// ---------- The video out in a window of its own, while you use the rest of the app ----------
// pip: Chrome's small window (it stays on top of games and other programs). mini: when a site doesn't allow that, a small frame in
// the corner of the app. Either way it's the same page still playing, so the minute goes on being kept
window.wvOff = ''; let wvOffT = 0;
const wvId = () => { try { return $('#wvHost webview').getWebContentsId(); } catch { return 0; } };
// the watch page's own window (app or popped out): its body, and full screen for it
const wvPop = () => window.POP?.has('watch'), wvBody = () => ($('#webWrap')?.ownerDocument || document).body;
const wvFullOn = (on) => { if (wvPop()) return window.POP.full('watch', on); wvBody().classList.toggle('wv-full', on); }, winFull = (on) => (wvPop() ? Promise.resolve(true) : pv.fullscreen?.(on) || Promise.resolve()), isWinFull = async () => (wvPop() ? false : !!(await pv.isFullscreen?.().catch(() => false)));
// out as a window of its own: the page moves over and opens again at the same minute. Another thing you open to watch goes into the same window
function popWatch() {
  if (!openItem || !inElectron) return null; if (window.wvOff) attachWatch(); const item = openItem; lastVideoState(); clearInterval(videoPoll); save(); wvFullOn(false); document.body.classList.remove('wv-full'); const w = $('#webWrap');
  if (!window.POP.open('watch', w, { title: item.name + ' · Silver Bullet Watching', closed: (byX) => { window.wvOff = ''; w.classList.remove('wv-off', 'wv-pop', 'wv-clean', 'wv-peek'); $('#wvOffPill').hidden = true; if (!byX) return; clearInterval(videoPoll); clearWatchSleep(); save(); $('#wvHost').innerHTML = ''; w.hidden = true; const n = openItem?.name; openItem = null; window.Music?.resumeIfPaused(); render(); pushRemote(); if (n) toast(`وقفت "${n}" ومكانك محفوظ`); },
    key: (e) => { if (e.key === 'F11') { e.preventDefault(); wvFill?.(); } else if (e.key === 'Escape' && wvBody().classList.contains('wv-full')) wvFill?.(false); } })) return null;
  window.wvOff = 'win'; openWeb(item); render(); return 'watch';
}
function wvOffEnd() { window.wvOff = ''; clearInterval(wvOffT); $('#webWrap').classList.remove('wv-off', 'wv-mini'); $('#wvOffPill').hidden = true; }
async function detachWatch() {
  if (!openItem || !inElectron) return; if (window.wvOff === 'win') { const r = await pv.videoPip(wvId(), true).catch(() => null); if (r !== 'on') toast('شغّل الفيديو أول، وبعدها افصله'); return; } if (window.wvOff) return; await wvFill?.(false); if (wvBody().classList.contains('wv-full')) { wvFullOn(false); winFull(false).catch(() => {}); }
  const id = wvId(), item = openItem, r = await pv.videoPip(id, true).catch(() => null); if (openItem !== item) return; if (r === null) return toast('شغّل الفيديو أول، وبعدها افصله');
  const pip = r === 'on'; if (!pip) { pv.log('pip: ' + r); await pv.videoFill(id, true).catch(() => {}); }
  window.wvOff = pip ? 'pip' : 'mini'; const w = $('#webWrap'); w.classList.add('wv-off'); w.classList.toggle('wv-mini', !pip); w.hidden = true;
  const b = $('#wvOffPill'); b.hidden = false; b.querySelector('b').textContent = item.name; render(); pushRemote();
  let gone = 0, last = ''; clearInterval(wvOffT); if (pip) wvOffT = setInterval(window.keepAwake(async () => { // its ✕ stops it, its "back" button brings it back here
    if (window.wvOff !== 'pip') return; const s = await pv.videoPip(id).catch(() => null); if (window.wvOff !== 'pip') return; if (s?.on) { gone = 0; last = s.id; return; } if (s && last && s.id !== last) gone ||= Date.now(); // (another video than the one that was out)
    if (!s) { gone ||= Date.now(); return; } if (gone) { if (s.paused && Date.now() - gone < 40000) return; if ((await pv.videoPip(id, true).catch(() => null)) === 'on') { gone = 0; return; } } // the next episode: a new page, so it goes out again by itself
    if (s.paused) { attachWatch(true); closeWeb(); toast(`وقفت "${item.name}" ومكانك محفوظ`); } else attachWatch(true); }), 900);
}
function attachWatch(gone) { if (!window.wvOff) return; if (window.wvOff === 'win') { const item = openItem; lastVideoState(); clearInterval(videoPoll); window.POP.done('watch'); if (item) openWeb(item); return; } const id = wvId(), was = window.wvOff; wvOffEnd(); $('#webWrap').hidden = false; closeDrawer(); if (was === 'mini') pv.videoFill(id, false).catch(() => {}); else if (!gone) pv.videoPip(id, false).catch(() => {}); }
const openPageAt = (u) => { let h = u; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch {} openWeb({ id: uid(), name: h, target: u }); }; // one page of a site, without keeping it as a card
// in Brave instead: a site you chose that for, or all of them (settings). Where you reached in an episode isn't followed there, Brave is a program of its own
const siteHost = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };
const braveSite = (u) => { const h = siteHost(u); return !!h && inElectron && !!window.Browser && (!!data.settings.braveAll || (data.settings.braveSites || []).some((x) => h === x || h.endsWith('.' + x))); };
async function inBrave(u) { if (!(await window.Browser.has('brave'))) return toast('ما لقيت Brave على الجهاز'), false; if (openItem) { if (window.wvOff === 'win') window.POP.done('watch'); closeWebIfOpen(); } window.Browser.open(u, 'brave'); return true; }
// a site that asks whether you're a robot: pressing its box is yours, and if it won't let you through the same page opens in your Brave, where it knows you
pv.onWebCheck?.((u, id) => {
  $('#wvCheck')?.remove(); if (!u || id !== wvTab()) return; const host = $('#wvHost'); if (!host) return; const h = siteHost(u), b = document.createElement('div'); b.id = 'wvCheck';
  b.innerHTML = '<span><b>الموقع يبي يتأكد إنك مو روبوت</b><small>اضغط المربع حقه. لو ما عدّاك، افتحه في Brave</small></span><button class="btn primary" data-b>افتحه في Brave</button><button class="btn ghost" data-all>دايم من Brave</button><button class="btn ghost" data-x aria-label="إخفاء" title="إخفاء">✕</button>';
  b.onclick = (e) => { const k = e.target.closest('button')?.dataset; if (!k) return; if ('x' in k) return b.remove(); let to = u; try { to = $('#wvHost webview').getURL() || u; } catch {} if ('all' in k && h) { data.settings.braveSites = [...new Set([...(data.settings.braveSites || []), h])]; save(); } inBrave(to).then((ok) => { if (ok && 'all' in k) toast(`${h} صار يفتح من Brave. ترجّعه من الإعدادات ← متقدم ← السماح والرفض للمواقع`, 6000); }); };
  host.appendChild(b);
});
function openWeb(item, go) { // go: starts playing by itself
  if (braveSite(item.lastUrl || item.target)) { inBrave(siteNow(item.lastUrl || item.target)); return; }
  if (window.wvOff === 'win') { lastVideoState(); window.POP.win('watch').document.title = item.name + ' · Silver Bullet Watching'; if (openItem !== item) pv.popFocus('watch'); } else if (window.wvOff) { lastVideoState(); wvOffEnd(); }
  wvFill?.leave(); // (the phone opened another show over one that filled the screen: the app stayed stuck without its bar)
  openItem = item; item._openAt = Date.now(); item._away = false;
  const host = $('#wvHost');
  host.innerHTML = '';
  $('#wvZoom')?.classList.remove('on'); // fresh zoom state each time a show opens
  const saved = item.lastUrl || item.target;
  const url = inElectron ? siteNow(saved) : saved; // the site moved before: straight to its new address, instead of loading the old one first
  const resumeAt = item.lastTime && item.lastUrl === saved ? item.lastTime : 0;
  $('#wvTitle').textContent = item.name; window.Watch.title(item, item.lastNote, item.lastUrl);
  $('#wvUrl').value = url;
  const note = $('#wvNote');
  note.hidden = true; // no resume prompt: the episode just plays normally from where the site starts it
  if (window.wvOff === 'win') { const w = $('#webWrap'), p = $('#wvOffPill'); w.hidden = true; w.classList.add('wv-off', 'wv-pop'); p.hidden = false; p.querySelector('b').textContent = item.name; } else $('#webWrap').hidden = false;
  closeDrawer();

  if (!inElectron) { // plain browser fallback (for testing the layout)
    const f = document.createElement('iframe');
    f.src = url; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff';
    host.appendChild(f);
    return;
  }
  const wv = host.ownerDocument.createElement('webview');
  wv.setAttribute('partition', 'persist:preview'); // keeps your logins (YouTube, etc.)
  wv.setAttribute('allowpopups', '');
  wv.setAttribute('webpreferences', 'backgroundThrottling=no,safeDialogs=yes'); // keeps playing smoothly on a second screen while a game has the focus. (A site that keeps throwing messages at you can be silenced)
  wv.setAttribute('src', url);
  host.appendChild(wv);

  // open an address in this tab. A site that's down answers with an error of its own (did-fail-load says it in plain words):
  // without this it also came up as "صار خلل بسيط"
  const goTo = (u) => { try { wv.loadURL(u)?.catch?.(() => {}); } catch {} };
  const nav = (f) => () => { try { f(); } catch {} }; // the bar's buttons, pressed before the page is ready: nothing happens instead of an error
  let wcId = null;
  // the place to put you back at. It waits for the video however long that takes (a slow line, an ad first, a server to pick):
  // it used to give up after 30 seconds, and the new minute was then written over the one you had
  const noSeek = (u) => { try { return OWN_RESUME.test(new URL(u).hostname); } catch { return false; } };
  let pend = null, navAt = 0, before = null, looks = 0, strange = 0;
  const wantSpot = (t, d, u) => { pend = t > 10 && !noSeek(u) && !(d && t > d - Math.min(90, d * .1)) ? { t, d: d || 0, tries: 0, ok: 0, told: false, at: Date.now() } : null; strange = 0; };
  wantSpot(resumeAt, item.lastDuration, url);
  if (resumeAt > 10 && !pend && !noSeek(url)) toast('✓ هالحلقة خلصتها تقريبًا آخر مرة', 4000);
  let watchPos = 0, watchEpKey = '', lastD = 0, lastK = ''; // to put you back where you were when you switch the server
  let zoomOn = false, zoomPick = null; // pick-a-region zoom (works on any site, since it's the webview's own zoom)
  // the top bar: away while something big plays, on any site; back in its place on a page with no video. (Paused: it stays away)
  let plays = 0, none = 0;
  const barClean = (on) => { if (wvPop()) on = false; /* (out on its own, the bar is the window's top) */ const ww = $('#webWrap'); if (ww.classList.contains('wv-clean') === on) return; ww.classList.toggle('wv-clean', on); if (!on) return ww.classList.remove('wv-peek'); try { if (!localStorage.getItem('sb-bar-told')) { localStorage.setItem('sb-bar-told', 1); toast('الشريط يختفي وأنت تتابع. ودّ الماوس لفوق الشاشة ويطلع لك', 6000); } } catch {} };
  const barLook = (st) => { if (st?.big && st.d > 60 && (st.playing || plays > 1)) { plays++; none = 0; } else if (++none > 2) plays = 0; if (plays > 1 || !plays) barClean(plays > 1 || !!zoomOn); };
  $('#webWrap').classList.remove('wv-clean', 'wv-peek');
  const applyZoomUI = () => { const ww = $('#webWrap'); if (!ww) return; barClean(!!zoomOn || plays > 1); }; // (the top bar is out of the way while zoomed)
  let zoomBase = 1; // the size the site was at before (the app's own size, or what Ctrl + scroll made it)
  const resetZoom = () => { if (zoomOn) { wv.style.cssText = ''; try { wv.setZoomFactor(zoomBase); } catch {} } zoomOn = false; $('#wvZoom')?.classList.remove('on'); applyZoomUI(); if (zoomPick) { zoomPick.remove(); zoomPick = null; } };
  // Bigger, with that part (of the place the site sits in) in the middle. The tab itself grows with the site, so the page isn't laid out
  // again: with the zoom alone a page that fits itself to the window just rearranged, and on Arabic sites you ended up on an empty corner
  const zoomTo = (l, t, w, h) => {
    const W = host.clientWidth, H = host.clientHeight; if (!zoomOn) zoomBase = wv.getZoomFactor();
    const s = Math.min(Math.max(1.2, Math.min(W / w, H / h)), 5 / zoomBase), at = (a, b, all) => (Math.min(0, Math.max(1 - s, .5 - (a + b / 2) * s / all)) * 100).toFixed(2) + '%';
    wv.style.cssText = `width:${s * 100}%;height:${s * 100}%;right:auto;bottom:auto;left:${at(l, w, W)};top:${at(t, h, H)}`; wv.setZoomFactor(s * zoomBase);
    zoomOn = true; $('#wvZoom')?.classList.add('on'); applyZoomUI();
  };
  // auto-zoom to the player (used when carrying your zoom to the next episode): find the biggest video/iframe and fill the view with it
  async function autoZoomToVideo() {
    try {
      const r = await wv.executeJavaScript(`(() => { const b = [...document.querySelectorAll('iframe,video')].map((x) => x.getBoundingClientRect()).filter((b) => b.width > 200 && b.height > 140).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return b && [b.left / innerWidth, b.top / innerHeight, b.width / innerWidth, b.height / innerHeight]; })()`);
      if (r && !zoomOn && Math.min(1 / r[2], 1 / r[3]) >= 1.08) zoomTo(r[0] * host.clientWidth, r[1] * host.clientHeight, r[2] * host.clientWidth, r[3] * host.clientHeight); // (less: the player already fills the view)
    } catch {}
  }
  wv.addEventListener('dom-ready', () => { try { wcId = wv.getWebContentsId(); wvLook(); } catch {} });
  // no picture on this one, or its address died: the show's poster from its page stands in ("carry on" cards, the phone)
  wv.addEventListener('did-finish-load', () => { if (item._away) return; wv.executeJavaScript(`(() => { const m = document.querySelector('meta[property="og:image"],meta[name="twitter:image"]'); return m && m.content ? new URL(m.content, location.href).href : ''; })()`).then((u) => { if (/^https?:/.test(u || '') && !/logo|default|favicon/i.test(u) && !item._away && u !== item.epImg) { item.epImg = u; save(); } }).catch(() => {}); });
  // the site's own full-screen button: the video takes the whole screen, no bar or line above it
  let wasFull = false;
  wv.addEventListener('enter-html-full-screen', async () => { if (filled) return; wvFullOn(true); resetZoom(); wasFull = await isWinFull(); /* (measuring the window got this wrong on a scaled screen: leaving the video also threw the app out of full screen) */ if (!wasFull) winFull(true).catch(() => {}); });
  // the next episode is another page, and that ends the site's own full screen: the app keeps the screen full and stretches the new video
  let navStart = 0; wv.addEventListener('did-start-navigation', (e) => { if (e.isMainFrame && !e.isInPlace) navStart = Date.now(); });
  wv.addEventListener('leave-html-full-screen', () => { if (filled) return;
    if (Date.now() - navStart < 10000 && openItem === item) { filled = true; fillK = '?'; fillWas = wasFull; const t = navStart; setTimeout(() => { if (filled && fillK === '?' && openItem === item && navStart === t) wvFill(false); }, 25000); showX(); return; }
    wvFullOn(false); if (!wasFull) winFull(false).catch(() => {}); });

  // ⛶ the app's own full screen, for sites whose button is missing or does nothing (see videoFill in main.js)
  let filled = false, fillK = '', fillBusy = false, fillWas = false, xT = 0;
  const showX = () => { const x = $('#wvFullX'); x.hidden = false; x.classList.add('on'); clearTimeout(xT); xT = setTimeout(() => x.classList.remove('on'), 2500); };
  wvFill = async (on) => {
    if (on === undefined) on = !filled;
    if (on === filled || fillBusy || !wcId) return;
    fillBusy = true;
    try {
      if (on) {
        resetZoom(); await new Promise((r) => setTimeout(r, 60));
        if (!(await pv.videoFill(wcId, true).catch(() => false))) { toast('شغّل الفيديو أول، وبعدها اضغط ملء الشاشة'); return; }
        if (openItem !== item) return;
        filled = true; fillK = window.__wvVideo?.st?.k || ''; wvFullOn(true); showX();
        fillWas = await isWinFull(); if (!fillWas) winFull(true).catch(() => {});
      } else {
        filled = false; clearTimeout(xT); $('#wvFullX').hidden = true; wvFullOn(false);
        if (!fillWas) winFull(false).catch(() => {});
        await pv.videoFill(wcId, false).catch(() => {});
      }
    } finally { fillBusy = false; }
  };
  wvFill.move = () => { if (filled) showX(); };
  wvFill.leave = () => { if (filled) return wvFill(false); if (!wvBody().classList.contains('wv-full')) return; wvFullOn(false); if (!appFull) winFull(false).catch(() => {}); }; // (the site's own full screen: it doesn't say it ended when its page is taken away)
  // whether the app itself was full screen before the video: looked at while it isn't (asked later, the video's own full screen counts as the app's)
  let appFull = false; const seeFull = () => { const off = () => !wvBody().classList.contains('wv-full'); if (off()) isWinFull().then((v) => { if (off()) appFull = v; }); }; seeFull();
  // protected videos (Netflix, Shahid…) never play here: after a moment with nothing playing, your browser is offered
  let drmT = 0; wvFill.drm = () => { clearTimeout(drmT); drmT = setTimeout(() => {
    if (openItem !== item || window.__wvVideo?.wcId === wcId && window.__wvVideo.st?.playing) return; pv.log('web: protected video, ' + siteOf(curUrl()));
    wvAsk('🔒 هالفيديو محمي وما يشتغل هنا، افتحه بمتصفحك', () => { const u = curUrl(); item.external = true; save(); pv.openExternal(/^https?:/.test(u) ? u : item.target); closeWeb(); toast(`من الحين "${item.name}" يفتح في متصفحك. ترجّعه بكليك يمين عليه`, 6000); });
  }, 6000); };
  $('#wvLook').onclick = async (e) => vqMenu(e, (await wvLook())?.h, wvLook, true);
  $('#wvOut').onclick = detachWatch; $('#wvSplit').onclick = () => (wvPop() ? attachWatch() : popWatch()); $('#wvSplit span').textContent = wvPop() ? 'رجّعها' : 'افصلها'; $('#wvFull').onclick = () => wvFill(); $('#wvFullX').onclick = () => wvFill(false); $('#wvFullX').hidden = true;
  // the next episode, or another server, while the screen is full: it's stretched again as soon as its video is there
  const refill = async (st) => { if (!filled || fillBusy || !st || st.k === fillK) return; fillBusy = true; try { if (await pv.videoFill(wcId, true).catch(() => false)) fillK = st.k; } finally { fillBusy = false; } };
  wv.addEventListener('did-navigate', () => { if (filled) fillK = '?'; });

  // Sites change the address while a video plays (time stamps, tracking bits): only a different
  // page/episode starts the minute counter over
  const samePage = (a, b) => pageKey(a, true) === pageKey(b, true);
  // where you are is kept only for the item's own site: a download or watch server on another site ("mixdrop", "voe"…)
  // doesn't replace the episode and minute you were at
  const siteOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.'); } catch { return ''; } };
  let homeSite = siteOf(url), firstPage = true;
  const spotKey = (u) => pageKey(u, siteOf(u) !== homeSite);
  const curUrl = () => { try { return wv.getURL(); } catch { return ''; } };
  const timedLink = (u) => { try { return [...new URL(u).searchParams.keys()].some((k) => /^(t|time|start|time_continue)$/i.test(k)); } catch { return false; } }; // the link itself says where to start
  // a page becomes "the one you're on"; the minute you had on it comes with it
  const settleOn = (u) => {
    const s = item.spots?.[spotKey(u)];
    item.lastTime = s?.t || 0; item.lastDuration = s?.d || 0; item.lastUrl = u; item.lastOpened = Date.now();
    wantSpot(timedLink(u) ? 0 : item.lastTime, item.lastDuration, u);
  };
  let shown = pageKey(url, true);
  const remember = (e) => {
    if (e.url && !e.url.startsWith('about:') && pageKey(e.url, true) !== shown) { shown = pageKey(e.url, true); navAt = Date.now(); before = window.__wvVideo?.wcId === wcId ? window.__wvVideo.st : null; if (e.type !== 'did-navigate-in-page') before = null; looks = 0; }
    if (e.url && !e.url.startsWith('about:')) $('#wvUrl').value = e.url;
    if (!e.url || e.url.startsWith('about:')) return;
    // the first page the item's own address lands on is where the site lives now (sites hop between addresses;
    // ad redirects are already stopped before they land), so its episodes still count as "your" site
    if (item._rehome) { delete item._rehome; firstPage = true; }
    if (firstPage) { firstPage = false; const s = siteOf(e.url); if (s && homeSite && s !== homeSite) { pv.log(`web: ${homeSite} lives at ${s} now`); try { (data.siteMoves ||= {})[homeSite] = new URL(e.url).host; save(); } catch {} homeSite = s; } }
    if (homeSite && siteOf(e.url) !== homeSite && siteOf(item.lastUrl || item.target) !== siteOf(e.url)) { // a server on another site: what you watch there counts for the episode you came from
      item._away = 'site'; const s = item.spots?.[spotKey(e.url)]; if (!pend) { if (s) wantSpot(s.t, s.d, e.url); else wantSpot(item.lastTime, item.lastDuration, e.url); } return;
    }
    const was = item._away;
    item._away = false;
    // looking around (a search, the front page from 🏠, a sign-in, a list) doesn't lose what you're on, its minute or its name:
    // a page like that takes over only when something long really plays on it
    const front = !epOf('', e.url) && (() => { try { return new URL(e.url).pathname === '/' || samePage(e.url, siteNow(item.target)); } catch { return false; } })();
    const same = item.lastUrl && (samePage(e.url, item.lastUrl) || samePage(e.url, siteNow(item.lastUrl)));
    const looking = front || /[?&](s|q|search)=|\/search\b|\/(login|signin|sign-in|account|auth|profiles?)\b/i.test(e.url) || !(epOf('', e.url) || PLAY_PAGE.test(decodeURIComponentSafe(e.url)));
    if (!same && looking && item.lastUrl && (item.lastTime > 60 || epOf(item.lastNote, item.lastUrl))) { item._away = 'look'; return; }
    if (!same) settleOn(e.url);
    else { item.lastUrl = e.url; item.lastOpened = Date.now(); if (!pend && (was || (e.type === 'did-navigate' && !timedLink(e.url)))) wantSpot(item.lastTime, item.lastDuration, e.url); } // back on it, or loaded again (⟳, a crash): back to its minute
    save();
  };
  let backAt = 0, triedOld = false;
  // a server that doesn't open (down, or blocked where you are): say so and go back, instead of a black page
  wv.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return; // -3 = cancelled by the site itself (a redirect): not a failure
    let host = ''; try { host = new URL(e.validatedURL).host; } catch {}
    pv.log(`web: ${host} did not open (${e.errorCode} ${e.errorDescription})`);
    if (!triedOld && url !== saved && samePage(e.validatedURL, url)) { triedOld = true; goTo(saved); return; } // the address it moved to is down: the old one may know a newer one
    toast(`⚠️ ${host || 'الصفحة'} ما فتح (ممكن السيرفر واقف أو محجوب عندك). جرّب سيرفر ثاني`, 6000);
    const again = () => goTo(e.validatedURL); wvAsk('↻ جرّب مرة ثانية', again); if (!navigator.onLine) window.addEventListener('online', () => { if (openItem === item && $('#wvPop')) { $('#wvPop').remove(); again(); } }, { once: true }); // (the line is back: it opens by itself)
    if (Date.now() - backAt < 10000) return; // went back once already: no jumping back and forth between two dead pages
    backAt = Date.now(); try { if (wv.canGoBack()) { $('#wvPop')?.remove(); wv.goBack(); } } catch {}
  });
  wv.addEventListener('did-navigate', () => $('#wvPop')?.remove());
  wv.addEventListener('did-navigate', remember);
  wv.addEventListener('did-navigate', () => { if (pend) { pend.ok = 0; pend.tries = 0; } });
  // your saved episode is gone from the site (it moved or renamed its pages): look it up there instead of a "not found" page
  let looked = false;
  wv.addEventListener('did-finish-load', () => {
    const q = item._moveQ; delete item._moveQ;
    if (looked && !q) return;
    let title = '', cur = ''; try { title = wv.getTitle(); cur = wv.getURL(); } catch {}
    if (!/not found|404|غير موجود|الصفحة غير/i.test(title)) {
      if (!q && !looked) { try { const sq = new URL(cur).searchParams.get('s'); if (sq && /\d/.test(sq) && epOf(sq, '')) { pickFrom = sq; looked = true; setTimeout(() => { if (pickFrom) wv.dispatchEvent(new Event('did-finish-load')); }, 0); return; } } catch {} }
      if (!q) looked = true; return;
    }
    const words = q?.words || slugWords(url); let host = ''; try { host = new URL(cur).host; } catch {}
    if (!words || !host) return;
    looked = true;
    pv.log(`web: saved page missing, searching "${words}" on ${host}`); toast('الحلقة تغيّر رابطها هناك — دوّرت لك عليها', 5000);
    pickFrom = words;
    goTo(`https://${host}/?s=${encodeURIComponent(words)}`);
  });
  // on that search page: the result that has every word of the episode (and the same number, not 10 for 1) opens by itself
  let pickFrom = '';
  wv.addEventListener('did-finish-load', () => {
    if (!pickFrom) return; const w = pickFrom; pickFrom = '';
    wv.executeJavaScript(`(() => { const words = ${JSON.stringify(w.toLowerCase().split(/\s+/).filter(Boolean))};
      const has = (t) => words.every((x) => /^\\d+$/.test(x) ? new RegExp('(^|[^0-9])' + x + '([^0-9]|$)').test(t) : t.includes(x));
      const a = [...document.querySelectorAll('a[href]')].find((l) => l.href.startsWith(location.origin) && !/[?&]s=/.test(l.href) && has((l.textContent + ' ' + (l.title || '')).toLowerCase().replace(/\\s+/g, ' ')));
      return a ? a.href : ''; })()`).then((href) => { if (href) { pv.log(`web: found it again → ${decodeURIComponent(href).slice(0, 120)}`); goTo(href); } }).catch(() => {});
  });

  // ▶ next episode: a button over the video near the end; when the episode ends it counts 10 s and goes on (✕ stops it)
  const epBox = document.createElement('div'); epBox.id = 'wvEp'; epBox.hidden = true; host.appendChild(epBox);
  let nextUrl = null, nextFor = '', epShown = '', cdTimer = null, cdLeft = 0, cdOff = false, autoPlayUntil = go ? Date.now() + 20000 : 0, wasZoomed = false;
  const epKey = (u) => String(u || '').split('#')[0].split('?')[0].replace(/\/+$/, '');
  const markWatched = () => { try { wv.executeJavaScript(`window.__sbWatched=${JSON.stringify(item.watched || [])};window.__sbMark&&window.__sbMark()`).catch(() => {}); } catch {} };
  wv.addEventListener('dom-ready', markWatched);
  const stopCd = () => { clearTimeout(cdTimer); cdTimer = null; cdLeft = 0; };
  let lastNext = { u: '', t: 0 };
  const here = () => openItem === item && wv.isConnected; // still open? (the countdown used to go on after you closed the episode, and wiped its minute)
  const goNext = () => {
    if (!nextUrl || !here()) return stopCd(); stopCd();
    if (lastNext.u === nextUrl && Date.now() - lastNext.t < 8000) return; // the countdown and the video's end both asked: go once
    lastNext = { u: nextUrl, t: Date.now() };
    pv.log('next episode -> ' + nextUrl); toast('▶ الحلقة التالية…');
    wasZoomed = zoomOn; // carry your zoom over to the next episode
    item.lastTime = 0; autoPlayUntil = Date.now() + 20000; goTo(nextUrl);
  };
  // after moving to the next episode: actually start the player — the video sits in a cross-origin iframe, so the
  // top-page __sbAutoplay can't reach it; pv.videoCtl plays it in whatever frame it lives in (with a real gesture).
  wv.addEventListener('dom-ready', () => {
    if (Date.now() >= autoPlayUntil) return;
    try { wv.executeJavaScript('window.__sbAutoplay&&window.__sbAutoplay()', true).catch(() => {}); } catch {}
    let tries = 0;
    const tryPlay = async () => {
      if (openItem !== item || Date.now() >= autoPlayUntil) return;
      tries++;
      try { await pv.videoCtl(wcId, 'play'); } catch {}
      let st = null; try { st = await pv.videoState(wcId); } catch {}
      if (st && st.playing) { if (wasZoomed) setTimeout(autoZoomToVideo, 700); wasZoomed = false; return; }
      if (tries < 10) setTimeout(tryPlay, 1300);
      else if (wasZoomed) { setTimeout(autoZoomToVideo, 700); wasZoomed = false; }
    };
    setTimeout(tryPlay, 900);
  });
  const drawEp = () => {
    const want = cdLeft ? 'c' + cdLeft : nextUrl ? 'n' : '';
    if (want === epShown) return;
    epShown = want; epBox.hidden = !want;
    epBox.innerHTML = cdLeft
      ? `<button class="btn primary" data-ep="next">▶ الحلقة التالية بعد ${cdLeft}</button><button class="btn ghost" data-ep="stop">✕</button>`
      : nextUrl ? '<button class="btn primary" data-ep="next">▶ الحلقة التالية</button>' : '';
  };
  const tick = () => { if (!cdLeft) return; if (!here()) return stopCd(); cdLeft--; if (!cdLeft) return goNext(); drawEp(); cdTimer = setTimeout(tick, 1000); };
  wv.addEventListener('did-navigate', () => { nextUrl = null; nextFor = ''; stopCd(); cdOff = false; epBox.hidden = true; epShown = ''; resetZoom(); });
  const epButtons = (st) => {
    if (!st || !st.d || st.d < 300 || item._away) { if (!cdLeft && !epBox.hidden) { epBox.hidden = true; epShown = ''; } return; }
    const url = wv.getURL();
    let title = ''; try { title = wv.getTitle(); } catch {}
    if (!/الحلقة|الحلقه|حلقة|episode|\bep\s*\d|s\d{1,2}e\d/i.test(`${title} ${decodeURIComponentSafe(url)}`)) { if (!epBox.hidden) { epBox.hidden = true; epShown = ''; } return; } // only on an episode
    const near = st.d - st.t < 150 || st.t / st.d > 0.93;
    if (!near) { if (cdLeft) stopCd(); if (!epBox.hidden) { epBox.hidden = true; epShown = ''; } return; }
    // watched: kept so the episode gets a ✓ in the site's list
    const k = epKey(url); item.watched = item.watched || [];
    if (!item.watched.includes(k)) { item.watched.push(k); watchAdd(item, 0, 1); if (item.watched.length > 600) item.watched.splice(0, item.watched.length - 600); save(); markWatched(); }
    if (nextFor !== url) { nextFor = url; nextUrl = null; wv.executeJavaScript('window.__sbNext ? window.__sbNext() : null').then((u) => { if (nextFor === url) { nextUrl = u || null; drawEp(); } }).catch(() => {}); }
    const over = st.ended || (st.d - st.t < 2 && !st.playing);
    if (over && watchSleep.afterEp) { toast('😴 خلّصت الحلقة — تصبح على خير'); clearWatchSleep(); closeWeb(); return; }
    if (over && nextUrl && !cdLeft && !cdOff && data.settings.autoNext !== false) { cdLeft = 10; cdTimer = setTimeout(tick, 1000); }
    drawEp();
  };
  epBox.onclick = (e) => {
    const b = e.target.closest('[data-ep]'); if (!b) return;
    if (b.dataset.ep === 'stop') { stopCd(); cdOff = true; epShown = ''; drawEp(); }
    else if (b.dataset.ep === 'next') goNext();
  };
  wv.addEventListener('did-navigate-in-page', (e) => { if (e.isMainFrame) remember(e); });
  wv.addEventListener('page-title-updated', (e) => {
    $('#wvTitle').textContent = `${item.name} — ${e.title}`; window.Watch.title(item, e.title, curUrl());
    if (item._away) return; // a page on another site (a server): not the episode you're on
    if (!NOT_TITLE.test(e.title)) item.lastNote = e.title;
    save();
  });

  // writes the minute down, for this episode and in this page's own place. Not while you're still being put back.
  wvKeep = (st) => {
    if (!st || !(st.t > 5) || pend || item._away === 'look' || !(st.playing || !(item._phoneAt > item._openAt))) return false; // (paused here while you carried on on the phone: the phone's minute stays)
    if (item.lastTime > 120 && item.lastDuration >= 600 && st.d < 120) return false; // a short ad isn't the episode
    item.lastTime = st.t; item.lastDuration = st.d;
    keepSpot(item, spotKey(item.lastUrl || curUrl()), st.t, st.d);
    if (item._away === 'site') keepSpot(item, spotKey(curUrl()), st.t, st.d);
    return true;
  };
  clearInterval(videoPoll);
  setTimeout(pushRemote, 3000); // the phone hears about it now, not at the next round
  videoPoll = setInterval(async () => {
    if (!wcId || openItem !== item) return;
    if (window.SB_PAUSED?.() === 'game') return; // a game with no video open. (Full screen counts as "watch": the minute is kept there too; it used to stop, so the home and the phone showed an old place)
    const st = await pv.videoState(wcId).catch(() => null);
    if (openItem !== item || !wv.isConnected) return; // closed while it was being asked
    window.__wvVideo = { st, at: Date.now(), wcId }; // "watch with me" reads this instead of asking the page a second time
    refill(st); barLook(st); seeFull();
    // the site changed page without loading a new one: the old video can still be there for a moment, and isn't this page's
    const old = st && before && Date.now() - navAt < 15000 && Math.abs(st.d - before.d) < 0.5 && st.t > 8 && st.t >= before.t - 1;
    if (old) return;
    if (before && st) before = null;
    if (item._away === 'look') { // something long plays on a page that looked like a list or a front page: that's what you're watching now
      const u = curUrl(), long = st && st.playing && st.d >= (PLAY_PAGE.test(decodeURIComponentSafe(u)) ? 90 : 600);
      looks = long ? looks + 1 : 0;
      if (looks < 4) return;
      item._away = false; settleOn(u); let ti = ''; try { ti = wv.getTitle(); } catch {} if (ti && !NOT_TITLE.test(ti)) item.lastNote = ti;
    }
    if (pend) {
      const fits = st && st.d > pend.t - 5 && (!pend.d || st.d > pend.d * 0.6); // (an ad or a trailer isn't it)
      if (!fits) {
        if (st && st.playing && st.d >= 300 && ++strange > 45) pend = null; // a different long video, watched for a minute and a half: let go
        if (pend && !pend.told && Date.now() - pend.at > 30000) { pend.told = true; toast(`وقفت عند الدقيقة ${fmtClock(pend.t)}، وأرجّعك لها أول ما يشتغل الفيديو`, 5000); }
        return;
      }
      if (st.t >= pend.t - 8) { // there (put back by the site itself, or by us): it has to hold, some players jump to the start once more when they begin
        if (++pend.ok < (pend.tries ? 3 : 1)) return;
        if (pend.tries) toast(`رجعتك للدقيقة ${fmtClock(pend.t)}`);
        pend = null;
      } else if (pend.tries < 6) { pend.tries++; pend.ok = 0; await pv.videoSeek(wcId, pend.t).catch(() => null); return; }
      else { toast(`وقفت عند الدقيقة ${fmtClock(pend.t)}`, 6000); pend = null; }
    }
    // you switched the server: the player is another one (its address, or a clearly different length) and it started from
    // the top → back to your minute. Normal buffering and your own seeking keep the same player, so they're never touched.
    if (st && st.d) {
      const epNow = item._away ? spotKey(item.lastUrl || '') : spotKey(curUrl());
      if (epNow !== watchEpKey) { watchEpKey = epNow; watchPos = 0; lastD = st.d; lastK = st.k; } // a different episode: start fresh, no jump
      else if (((lastK && st.k && st.k !== lastK && st.t < 30) || (lastD && Math.abs(st.d - lastD) > 30 && st.t < 8)) && watchPos > 60 && !noSeek(curUrl()) && Date.now() > autoPlayUntil + 4000) {
        if (watchPos < st.d - 30) wantSpot(watchPos, 0, curUrl()); // (the minute isn't saved from the new player's first seconds)
        else if (st.d < watchPos) return; // an ad in the middle of the episode: its seconds aren't the episode's
        lastD = st.d; lastK = st.k;
        if (pend) return;
      } else {
        if (st.t > 5) watchPos = st.t;
        lastD = st.d; lastK = st.k;
      }
    }
    if (wvKeep(st)) {
      note.hidden = false; note.textContent = `⏱ ${fmtClock(st.t)} / ${fmtClock(st.d)}`;
      // the minute is kept every 15 s (and when you leave), not every 2 s: writing all your data that often made videos stutter
      if (!item._savedAt || Date.now() - item._savedAt > 15000 || !st.playing) { item._savedAt = Date.now(); save(); }
    }
    if (st && st.playing && item._away !== 'look') watchAdd(item, 2);
    epButtons(st);
  }, 2000);

  // the picture gone black while the sound goes on: noticed by itself and brought back, the lightest way first (see video:seen in main.js):
  // drawn again, then decoded anew, then the page opened again at your minute. A scene that really is dark is left alone
  let eyeBusy = false, eyeBad = 0, eyeDark = 0, eyeStep = 0, eyeLast = null, eyeAt = 0, eyeRest = 0, eyeOk = 0; clearInterval(eyePoll);
  const mend = async (hard) => {
    eyeBad = eyeDark = 0; eyeLast = null; eyeStep++; eyeAt = Date.now() + 3000; if (eyeStep < 3) return pv.videoMend(wcId, eyeStep, !!hard).catch(() => null);
    eyeStep = 0; if (Date.now() - (item._eyeOpen || 0) < 5 * 60000) { eyeRest = Date.now() + 5 * 60000; return; } // (opened again a moment ago and still black: it isn't us)
    item._eyeOpen = Date.now(); pv.log('web: the picture stays black, opening the page again'); lastVideoState?.(); save(); wvCrash();
  };
  $('#wvBlack').onclick = () => { eyeRest = 0; item._eyeOpen = 0; toast('أرجّع الصورة…', 2500); if (Date.now() - eyeOk < 60000) eyeStep = 2; else if (!eyeStep) eyeStep = 1; eyeOk = Date.now(); mend(true); }; // (pressed again within a minute: the page opens again)
  eyePoll = setInterval(async () => {
    if (openItem !== item || !wv.isConnected) return clearInterval(eyePoll);
    const now = Date.now(); if (eyeBusy || !wcId || now < eyeAt || now < eyeRest || zoomOn || pend || (window.wvOff && window.wvOff !== 'win') || window.SB_PAUSED?.() === 'game') return;
    const st = window.__wvVideo?.wcId === wcId ? window.__wvVideo.st : null; if (!st?.playing || st.d < 120) { eyeLast = null; return; }
    eyeBusy = true; eyeAt = now + (eyeBad || eyeDark || eyeStep ? 2500 : 8000);
    try {
      const s = await pv.videoSeen(wcId).catch(() => null), was = eyeLast; if (openItem !== item) return; eyeLast = s?.playing ? { ...s, at: Date.now() } : null; if (!s?.playing || !was) return;
      const stuck = s.n >= 0 && s.n === was.n && s.t - was.t > 1.5, black = s.shown >= 0 && s.shown < 14 && s.big; // (its pictures stopped while the sound goes on | nothing on the screen)
      if (stuck || (black && s.lum > 45)) eyeBad++; else eyeBad = 0; eyeDark = black && !eyeBad ? eyeDark + 1 : 0;
      if (!stuck && s.shown >= 14) { if (eyeStep) pv.log('web: the picture is back, step ' + eyeStep); eyeStep = 0; }
      if (eyeBad >= 2 || eyeDark >= 20) await mend(); // (dark in the player too: only after almost a minute of nothing at all)
    } finally { eyeBusy = false; }
  }, 1000);

  // ⏭ skip intro: while an episode plays, a fingerprint of the picture every second (first 11 minutes). After two
  // episodes of a show the intro is known, and from then on a button jumps over it. Runs on the second screen too
  // while you play (it's tiny), but not while the app is fully stopped.
  const introBox = document.createElement('div'); introBox.id = 'wvIntro'; introBox.hidden = true;
  introBox.innerHTML = '<button class="btn primary">⏭ تخطي المقدمة</button>'; host.appendChild(introBox);
  let inKey = null, inT = 0, inBusy = false, inPage = false;
  const introWho = () => { // which show and episode is playing (a server page on another site: the episode page you came from)
    let title = '', url = ''; try { title = wv.getTitle(); url = wv.getURL(); } catch {}
    if (item._away || !epOf(title, url)) { title = item.lastNote || ''; url = item.lastUrl || ''; }
    const ep = epOf(title, url), show = ep && showNameOf(title, url);
    return show ? { show: 'web:' + show.toLowerCase().trim(), ep } : null;
  };
  const introDone = () => { if (inKey && window.Intro) Intro.finish(inKey.show, inKey.ep); inKey = null; };
  const introTick = async () => {
    if (openItem !== item) { clearInterval(introPoll); introDone(); return; }
    if (inBusy || !wcId || !window.Intro || !pv.videoHash || window.SB_PAUSED?.() === 'game') return;
    if (inPage && Date.now() - inT < 1900) return; // reading the whole tab: every 2 s is enough
    // past the first minutes there's no intro to look for: the picture isn't read any more (it used to be, all episode long, and that made it stutter)
    const now = window.__wvVideo?.wcId === wcId ? window.__wvVideo.st : null;
    if (now && now.t > Intro.MAX_T + 10) { introDone(); if (!introBox.hidden) introBox.hidden = true; return; }
    inBusy = true;
    try {
      const r = await pv.videoHash(wcId).catch(() => null);
      inT = Date.now();
      const who = introWho();
      if (!who || !r) { introBox.hidden = true; return; }
      if (!inKey || inKey.show !== who.show || inKey.ep !== who.ep) { introDone(); inKey = who; }
      if (r.g && r.playing) { inPage = !!r.page; const h = Intro.hashGrey(r.g); Intro.sample(who.show, who.ep, r.t, h.h, h.f); }
      if (r.t > Intro.MAX_T + 5) introDone();
      const k = Intro.intro(who.show, who.ep);
      const show = !!k && r.t >= k.start - 0.5 && r.t < k.end - 3;
      if (introBox.hidden === show) introBox.hidden = !show;
      introBox._end = k ? k.end : 0;
    } finally { inBusy = false; }
  };
  clearInterval(introPoll); introPoll = setInterval(introTick, 1000);
  introBox.onclick = () => { if (!introBox._end || !wcId) return; pv.videoSeek(wcId, introBox._end).then((ok) => { if (ok) toast('⏭ تخطيت المقدمة'); }).catch(() => {}); introBox.hidden = true; };

  $('#wvBack').onclick = nav(() => wv.canGoBack() && wv.goBack());
  $('#wvFwd').onclick = nav(() => wv.canGoForward() && wv.goForward());
  $('#wvReload').onclick = nav(() => wv.reload());
  // the ad blocker, for this site only
  const shieldTag = (r) => { const b = $('#wvShield'); if (b) { b.querySelector('em').textContent = r?.off ? 'مطفي هنا' : 'شغّال'; b.classList.toggle('on', !!r?.off); } }, shieldUrl = () => { try { return wv.getURL(); } catch { return ''; } };
  $('#wvMore').onpointerdown = () => { pv.adsOff?.(shieldUrl()).then(shieldTag).catch(() => {}); };
  $('#wvShield').onclick = async () => { const r = await pv.adsOff?.(shieldUrl(), true).catch(() => null); if (!r) return; shieldTag(r); toast(r.off ? 'وقّفت الحاجب لهالموقع، أفتحه من جديد' : 'رجّعت الحاجب لهالموقع', 3500); $('#wvReload').click(); };
  $('#wvSite').onclick = () => window.SitePerm?.open(shieldUrl());
  $('#wvBrave').onclick = () => { const u = shieldUrl(); if (siteHost(u)) inBrave(u); };
  $('#wvHome').onclick = () => goTo(siteNow(item.target));
  $('#wvExternal') && ($('#wvExternal').onclick = () => { let u = ''; try { u = wv.getURL(); } catch {} if (!/^https?:/i.test(u)) return toast('ما فيه صفحة أفتحها'); pv.openExternal(u); toast('🌐 فتحتها في متصفحك — كمّل التحقق هناك'); });
  $('#wvZoom').onclick = () => {
    if (zoomOn || zoomPick) return resetZoom(); // already zoomed (or picking) → back to normal
    const host = $('#wvHost');
    const layer = document.createElement('div'); layer.id = 'wvZoomPick'; layer.tabIndex = -1; zoomPick = layer;
    layer.innerHTML = '<div class="wvZoomHint">حدّد الجزء اللي تبي تكبّره — Esc للإلغاء</div><div class="wvZoomBox" hidden></div>';
    host.appendChild(layer); layer.focus();
    const box = layer.querySelector('.wvZoomBox');
    let ox = 0, oy = 0, drawing = false;
    // safety: never let the full-screen picker get stuck blocking clicks if a pointerup is missed over the webview
    const killPick = () => { clearTimeout(pickSafety); try { layer.remove(); } catch {} if (zoomPick === layer) zoomPick = null; };
    const pickSafety = setTimeout(killPick, 20000);
    const rel = (e) => { const r = host.getBoundingClientRect(); return { r, x: e.clientX - r.left, y: e.clientY - r.top }; };
    layer.onpointerdown = (e) => { const p = rel(e); ox = p.x; oy = p.y; drawing = true; box.hidden = false; box.style.cssText = `left:${ox}px;top:${oy}px;width:0;height:0`; try { layer.setPointerCapture(e.pointerId); } catch {} };
    layer.onpointermove = (e) => { if (!drawing) return; const p = rel(e); const l = Math.min(ox, p.x), t = Math.min(oy, p.y), w = Math.abs(p.x - ox), h = Math.abs(p.y - oy); box.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px`; };
    layer.onkeydown = (e) => { if (e.key === 'Escape') killPick(); };
    layer.onpointercancel = killPick;
    layer.onpointerup = async (e) => {
      if (!drawing) { killPick(); return; } drawing = false;
      const p = rel(e), l = Math.min(ox, p.x), t = Math.min(oy, p.y), w = Math.abs(p.x - ox), h = Math.abs(p.y - oy);
      killPick();
      if (w < 30 || h < 30) return; // too small → treat as a cancel
      try { zoomTo(l, t, w, h); } catch { return; }
      toast('🔍 كبّرت الجزء اللي حددته — اضغط زر التكبير ترجّع الحجم');
    };
  };
  clearWatchSleep(); $('#wvSleep').onclick = cycleWatchSleep; // fresh sleep timer each time you open a show
}

async function lastVideoState() { // one last look at the player before the tab closes
  try {
    const wv = $('#wvHost webview'); const item = openItem;
    if (!wv || !item) return;
    const st = await pv.videoState(wv.getWebContentsId());
    if (wvKeep?.(st)) save();
  } catch {}
}
async function closeWeb() {
  const item = openItem, at = item?._openAt;
  await wvFill?.leave();
  wvFullOn(false); document.body.classList.remove('wv-full'); if (window.wvOff === 'win') { const w = $('#webWrap'); await lastVideoState(); clearInterval(videoPoll); clearWatchSleep(); $('#wvHost').innerHTML = ''; openItem = null; window.POP.done('watch'); w.hidden = true; window.Music?.resumeIfPaused(); render(); pushRemote(); return; }
  clearWatchSleep();
  await lastVideoState();
  if (openItem !== item || item?._openAt !== at) return; // another one was opened in that moment: it stays
  clearInterval(videoPoll);
  window.Music?.resumeIfPaused();
  $('#webWrap').hidden = true;
  $('#wvHost').innerHTML = '';
  openItem = null;
  render(); pushRemote();
}
function closeWebIfOpen() { if (!$('#webWrap').hidden) { wvFill?.leave(); clearWatchSleep(); lastVideoState(); save(); clearInterval(videoPoll); $('#webWrap').hidden = true; $('#wvHost').innerHTML = ''; openItem = null; if (renderWaits) setTimeout(() => { if (renderWaits) render(); }, 0); } }
$('#wvClose').onclick = closeWeb;
{ // the top bar over a page that's playing: it comes when the mouse touches the top edge, and goes a moment after it leaves
  const ww = $('#webWrap'), bar = ww.querySelector('.webbar'); let t = 0; const show = () => { clearTimeout(t); ww.classList.add('wv-peek'); setTimeout(() => pv.webPeek?.(wvId()), 250); }, go = () => { clearTimeout(t); t = setTimeout(() => { if (!bar.matches(':hover')) ww.classList.remove('wv-peek'); }, 450); };
  $('#wvEdge').onpointerenter = show; bar.onpointerenter = show; bar.onpointerleave = go; $('#wvEdge').onpointerleave = go; }
{ const b = document.createElement('div'); b.id = 'wvOffPill'; b.hidden = true; b.innerHTML = '<button data-b title="رجّعها للبرنامج"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg><b dir="auto"></b></button><button data-x title="وقّفها وسكّرها"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'; document.body.append(b);
  b.querySelector('[data-b]').onclick = () => attachWatch(); b.querySelector('[data-x]').onclick = () => { if (window.wvOff !== 'win') attachWatch(); closeWeb(); }; }
window.POP?.grab($('#webWrap .webbar'), popWatch);
// how fast this PC really draws the app (see gpu:speed in main.js): three seconds, when nothing else is going on
setTimeout(async function look() {
  if (!inElectron || !pv.gpuDue || !(await pv.gpuDue().catch(() => false))) return; if (document.hidden || !document.hasFocus() || window.SB_PAUSED?.() || !$('#webWrap').hidden || musWv) return void setTimeout(look, 60000);
  const d = document.createElement('i'); d.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;z-index:9;pointer-events:none'; document.body.append(d);
  const run = async (f) => { let n = 0; const t = performance.now(); while (performance.now() - t < 600) { await new Promise(requestAnimationFrame); n++; f?.(n); } return Math.round(n / .6); };
  const flip = (n) => { d.style.background = n % 2 ? '#0001' : '#0002'; }, idle = Math.max(await run(), await run()), drawn = Math.max(await run(flip), await run(flip), await run(flip)); d.remove(); const r = await pv.gpuSpeed({ idle, draw: drawn }); if (r?.busy) return void setTimeout(look, 120000); if (r?.better) toast('لقيت طريقة عرض أسرع لجهازك، تشتغل من الفتحة الجاية', 6000);
}, 14000);

// ---------- Category picker (tap to choose; no typing needed) ----------
const CAT_PRESETS = {
  games: ['أكشن', 'مغامرة', 'عالم مفتوح', 'قتال', 'سباق', 'رياضة', 'رعب', 'تعاون', 'أونلاين', 'استراتيجية', 'ألغاز', 'RPG', 'ريلاكس', 'مع الشباب', 'قصة'],
  emu: ['أكشن', 'مغامرة', 'قتال', 'سباق', 'رياضة', 'RPG', 'ألغاز', 'كلاسيك'],
  watch: ['مسلسلات', 'أفلام', 'أنمي', 'بث', 'بودكاست', 'يوتيوب', 'وثائقي', 'رياضة'],
  apps: ['أدوات', 'تواصل', 'متصفحات', 'تصميم', 'صوت وفيديو', 'عمل', 'ألعاب'],
  mods: ['تعريب', 'مود', 'أداة'],
};
function drawCatChips() {
  const p = editingId ? findItem(editingId)?.page : page();
  const chosen = form.categories.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  const pool = [...new Set([...(CAT_PRESETS[p?.type] || CAT_PRESETS[p?.id] || CAT_PRESETS.games), ...(p?.items || []).flatMap((i) => i.categories || []), ...chosen])].sort(byName);
  $('#catChips').innerHTML = pool.map((c) => `<button type="button" class="chip ${chosen.includes(c) ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')
    + `<button type="button" class="chip add" data-new>＋ جديد</button>`;
  $('#catChips').querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => {
    const c = b.dataset.c, now = new Set(chosen);
    now.has(c) ? now.delete(c) : now.add(c);
    form.categories.value = [...now].join('، '); drawCatChips();
  }; });
  $('#catChips').querySelector('[data-new]').onclick = (ev) => {
    const b = ev.currentTarget;
    b.outerHTML = '<input class="chip-input" placeholder="اسم التصنيف ↵" maxlength="24">';
    const inp = $('#catChips .chip-input'); inp.focus();
    const done = () => { const v = inp.value.trim(); if (v) form.categories.value = [...chosen, v].join('، '); drawCatChips(); };
    inp.onkeydown = (k) => { if (k.key === 'Enter') { k.preventDefault(); done(); } if (k.key === 'Escape') drawCatChips(); };
    inp.onblur = done;
  };
}

// ---------- Downloads from the in-app browser ----------
const mb = (b) => ltr((b / 1048576).toFixed(b > 1073741824 ? 0 : 1) + ' MB');
pv.onDownload((m) => {
  if (m.state === 'page' && m.busy) { const b = $('#torBox'); if (b) { b.hidden = false; b.classList.add('tb-open'); } toast(`هالموقع يعطي تحميل واحد في نفس الوقت، و"${m.busy}" لسا يتحمّل. خلّه يخلص، أو ألغه من صندوق التحميلات وجرّب مرة ثانية`, 9000); return; }
  if (m.state === 'page') { toast('الموقع عطاك صفحة بدل الملف، فوقّفت التحميل. ارجع لصفحة التحميل واضغط الزر مرة ثانية', 8000); return; }
  if (m.state === 'fast') { toast(m.had ? `${m.name}: يتحمّل الحين من قبل، شوفه تحت يسار` : m.more ? `${m.name}: يكمّل من المكان اللي وقف عنده` : m.after ? `${m.name}: يبدأ لحاله بعد ما يخلص "${m.after}"، الموقع يعطي واحد في نفس الوقت` : `⚡ ${m.name}: يتحمّل بالتحميل السريع (تحت يسار)`, 6000); $('#dlBox') && ($('#dlBox').hidden = true); return; }
  let box = $('#dlBox');
  if (!box) { box = document.createElement('div'); box.id = 'dlBox'; document.body.appendChild(box); }
  box.hidden = false;
  const pct = m.total ? Math.round((m.got || 0) / m.total * 100) : 0;
  box.innerHTML = `<b>⬇ ${esc(m.name)}</b><small>${m.state === 'done' ? '✓ نزل في التنزيلات' : m.state === 'fail' ? '✗ ما كمل التحميل' : m.total ? `${pct}% • ${mb(m.got || 0)} من ${mb(m.total)}` : 'بدأ التحميل…'}</small><i style="--p:${m.state === 'done' ? 100 : pct}%"></i>`;
  if (m.state === 'done' && /\.torrent$/i.test(m.name) && m.file) pv.torAdd(m.file).then((r) => r.ok && toast('🧲 بدأ تحميل التورنت'));
  if (m.state === 'done' || m.state === 'fail') { toast(m.state === 'done' ? `✓ نزل ${m.name}` : `ما كمل تحميل ${m.name}`); clearTimeout(box._t); box._t = setTimeout(() => { box.hidden = true; }, 5000); }
});

// ---------- Torrents ----------
function openTorrentAdd() {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog" class="owned-form"><h2>🧲 تحميل تورنت</h2>
    <p class="hint">الصق رابط magnet أو رابط ملف .torrent، أو اختر الملف من جهازك. وتقدر تفلت الملف على البرنامج من أي صفحة.</p>
    <input name="m" placeholder="magnet:?xt=…" dir="ltr" autocomplete="off">
    <div class="actions"><button type="button" class="btn ghost" data-f>📁 اختر ملف تورنت</button><button type="button" class="btn ghost" data-dir>📂 مجلد التحميلات</button><button type="button" class="btn ghost" data-x>إلغاء</button><button class="btn primary">ابدأ</button></div></form>`;
  document.body.appendChild(d); d.showModal();
  const f = d.querySelector('form');
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-dir]').onclick = () => pv.torFolder();
  d.querySelector('[data-f]').onclick = async () => { const p = await pv.pickFile('torrent'); if (!p) return; const r = await pv.torAdd(p); toast(r.ok ? (r.had ? 'موجود من قبل، وكمّلته لك' : '🧲 بدأ التحميل') : `ما قدرت: ${r.error}`); if (r.ok) d.close(); };
  f.onsubmit = async (e) => { e.preventDefault(); const m = f.m.value.trim(); if (!/^magnet:/i.test(m) && !/^https?:\/\/\S+\.torrent(\?|$)/i.test(m) && !/^[a-f0-9]{40}$/i.test(m)) return toast('الصق رابط magnet، أو رابط ينتهي بـ .torrent'); const r = await pv.torAdd(m); toast(r.ok ? (r.had ? 'موجود من قبل، وكمّلته لك' : '🧲 بدأ التحميل') : `ما قدرت: ${r.error}`); if (r.ok) d.close(); };
  d.addEventListener('close', () => d.remove());
}
const human = (b) => ltr(b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : (b / 1048576).toFixed(b > 104857600 ? 0 : 1) + ' MB');
const fmtLeft = (sec) => sec < 60 ? 'أقل من دقيقة' : sec < 3600 ? `${Math.ceil(sec / 60)} د` : `${Math.floor(sec / 3600)} س ${Math.round((sec % 3600) / 60)} د`;
pv.onTorrent((m) => {
  if (m.status === 'done') { toast(`✅ خلص تحميل ${m.name}`); return; }
  if (m.status === 'note') { toast(m.text, 12000); return; }
  if (m.status === 'dead') { toast(`⏸ ${m.name}: ما لقيت أحد ينشره الحين، فوقّفته. جرّبه بعدين من ▶، أو جرّب تورنت ثاني`, 9000); return; }
  if (m.status === 'relink') { toast(`${m.name}: رابط التحميل انتهى. افتح صفحته واضغط تحميل${m.some ? '، ويكمّل من نفس المكان' : ''}`, 14000, m.page ? { label: 'افتح صفحته', run: () => openPageAt(m.page) } : undefined); return; }
  if (m.status === 'off') { const b = $('#torBox'); if (b) b.hidden = true; return; }
  if (m.status === 'list') torLibProgress(m.items || []);
  let box = $('#torBox');
  if (!box) { box = document.createElement('div'); box.id = 'torBox'; document.body.appendChild(box); box.addEventListener('click', (e) => { if (!e.target.closest('button')) box.classList.toggle('tb-open'); }); } // a tap opens / tucks it (for touch)
  if (m.status === 'setup') { box.hidden = false; box.innerHTML = '<b>🧲 أجهّز برنامج التورنت (مرة وحدة)…</b>'; return; }
  const items = (m.items || []).filter((x) => x.status !== 'removed');
  const live = items.filter((x) => ['active', 'waiting', 'paused'].includes(x.status));
  if (!items.length || (!live.length && Date.now() - (box._doneAt || 0) > 15000 && box._doneAt)) { box.hidden = true; return; }
  if (!live.length && !box._doneAt) box._doneAt = Date.now();
  if (live.length) box._doneAt = 0;
  box.hidden = false;
  const cur = items.find((x) => x.status === 'active');
  box.dataset.peek = cur && cur.total ? `⬇ ${Math.floor((cur.done / cur.total) * 100)}%` : live.length ? '⬇' : '✓';
  const rows = items.slice(0, 8).map((x) => {
    const pct = x.status === 'complete' ? 100 : x.total ? Math.floor((x.done / x.total) * 100) : 0, live1 = ['active', 'waiting', 'paused'].includes(x.status);
    const st = x.checking ? '🔎 يتأكد من الملفات…' : x.status === 'active' && !x.done && !x.peers ? '🔎 يدوّر على مصادر…' : x.status === 'waiting' ? '⏳ ينتظر دوره' : x.status === 'complete' ? '✓ خلص' : x.status === 'error' ? `✗ ${x.error || 'وقف'}` : x.status === 'paused' ? `⏸ موقّف${x.total ? ` • ${pct}%` : ''}` : !x.total ? 'يجيب معلومات الملف…' : `${pct}% • ${human(x.done)} من ${human(x.total)} • ${human(x.speed)}/ث${x.speed > 0 ? ` • باقي ${fmtLeft((x.total - x.done) / x.speed)}` : ''} • ${cnt(x.peers, 'مصدر')}`;
    return { x, pct, live1, st };
  });
  // the list is built again only when a download starts, stops or finishes; in between just its numbers change (a button never slips from under the mouse)
  const shape = rows.map((r) => r.x.gid + r.x.status + r.x.name).join('|');
  if (box._shape !== shape || !box.querySelector('.tb-row')) {
    box._shape = shape;
    box.innerHTML = `<div class="tb-head"><b>⬇ التحميلات</b><button class="btn ghost sm" data-turbo></button><button class="btn ghost sm" data-dir title="مجلد التحميلات">📂</button><button class="btn ghost sm" data-hide title="إخفاء">✕</button></div>` + rows.map(({ x, live1 }) => `<div class="tb-row ${x.status}" data-row="${x.gid}"><span class="tb-name" dir="auto">${esc(x.name)}</span><small></small>
      <span class="tb-acts">${live1 ? `<button data-g="${x.gid}" data-a="${x.status === 'paused' ? 'resume' : 'pause'}" title="${x.status === 'paused' ? 'كمّل' : 'وقّف مؤقتاً'}">${x.status === 'paused' ? '▶' : '⏸'}</button><button data-g="${x.gid}" data-a="remove" title="ألغِ التحميل">✕</button>` : x.status === 'complete' ? `<button data-g="${x.gid}" data-open title="افتح مجلده">📂</button>` : `<button data-g="${x.gid}" data-a="remove" title="شيله من القائمة">✕</button>`}</span><i></i></div>`).join('');
    box.querySelector('[data-turbo]').onclick = () => setTurbo(!torFast()); drawTurbo();
    box.querySelector('[data-dir]').onclick = () => pv.torFolder();
    box.querySelector('[data-hide]').onclick = () => { box.hidden = true; box._doneAt = 1; box.classList.remove('tb-open'); };
    box.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => pv.torFolder(b.dataset.g));
    box.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { b.disabled = true; pv.torAct(b.dataset.g, b.dataset.a); });
  }
  for (const r of rows) { const el = box.querySelector(`[data-row="${r.x.gid}"]`); if (!el) continue; const s = el.querySelector('small'); if (s.textContent !== r.st) s.textContent = r.st; el.querySelector('i').style.setProperty('--p', r.pct + '%'); }
});
document.addEventListener('paste', async (e) => {
  const t = (e.clipboardData?.getData('text') || '').trim();
  if (!/^magnet:\?/i.test(t) || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
  if (confirm('لصقت رابط ماغنت. أبدأ تحميله؟')) { const r = await pv.torAdd(t); toast(r.ok ? (r.had ? 'موجود من قبل، وكمّلته لك' : '🧲 بدأ التحميل') : `ما قدرت: ${r.error}`); }
});

// ---------- Item editor ----------
const editor = $('#editor');
const form = $('#editorForm');
let editingId = null;

function openEditor(itemId) {
  if (!itemId && !page()?.items) goPage((page('apps') || data.pages.find((p) => p.items))?.id); // from the home screen: it's added to the apps page
  editingId = itemId;
  const item = itemId ? findItem(itemId).item : null;
  $('#editorTitle').textContent = item ? `تعديل: ${item.name}` : `إضافة إلى ${page().name}`;
  form.name.value = item?.name || '';
  form.target.value = item?.target || '';
  form.image.value = item?.image || '';
  form.categories.value = (item?.categories || []).join('، ');
  drawCatChips();
  form.voice.value = item?.voice || '';
  editor.showModal();
  form.name.focus();
}
form.querySelectorAll('[data-pick]').forEach((b) => {
  b.onclick = async () => {
    if (!inElectron) return toast('اختيار الملفات يشتغل داخل البرنامج');
    const kind = b.dataset.pick;
    const path = await pv.pickFile(kind);
    if (!path) return;
    if (kind === 'image') form.image.value = path;
    else {
      form.target.value = path;
      if (!form.name.value) form.name.value = path.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
    }
  };
});
$('#autoCover').onclick = async () => {
  const name = form.name.value.trim();
  if (!name) return toast('اكتب اسم اللعبة أول');
  toast('أدور على صورة…');
  const r = await pv.findCover(name);
  if (!r) return toast('ما لقيت صورة، جرّب تكتب الاسم بالإنجليزي كامل');
  form.image.value = r.image;
  form.dataset.hero = r.hero;
  toast(`لقيت: ${r.matched}`);
};
$('#editorCancel').onclick = () => editor.close();
form.onsubmit = async (e) => {
  e.preventDefault();
  const fields = {
    name: form.name.value.trim(),
    target: cleanLink(form.target.value.trim().replace(/^"(.*)"$/, '$1')),
    image: form.image.value.trim().replace(/^"(.*)"$/, '$1'),
    categories: form.categories.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean),
    voice: form.voice.value.trim(),
  };
  if (!fields.name || !fields.target) return;
  if (isWeb(fields.target) && !(await safeLink(fields.target))) return;
  if (/^[a-z]:[\\/]/i.test(fields.target) && !(await safeFile(fields.target))) return;
  const hero = form.dataset.hero; delete form.dataset.hero;
  let item;
  if (editingId) {
    item = findItem(editingId).item;
    if (item.target !== fields.target) { delete item.lastUrl; delete item.lastNote; delete item.lastTime; delete item.spots; delete item.args; }
    if (item.image !== fields.image) delete item.hero;
    Object.assign(item, fields);
  } else {
    item = { id: uid(), ...fields };
    (page() || page('apps') || data.pages[0]).items.push(item);
    if (data.removed) delete data.removed[itemKey(item)];
    pv.log(`added by hand: ${fields.name} -> ${fields.target}`);
  }
  if (hero && fields.image) item.hero = hero;
  save();
  editor.close();
  render();
  // Fill in artwork automatically when none was given
  if (!item.image && isWeb(item.target)) webArt(item);
  if (!item.image && !isWeb(item.target)) {
    if (page()?.type === 'games' || page()?.type === 'emu') await autoCoverFor(item, false);
    if (!item.image && !item.icon && isDrivePath(item.target)) { item.icon = await pv.fileIcon(item.target); save(); render(); }
  }
};

// ---------- Drag & drop programs / shortcuts / files ----------
let dragDepth = 0;
// Only real files from Windows count: dragging covers inside the app (tier list, pins) is not "adding"
let innerDrag = false;
document.addEventListener('dragstart', () => { innerDrag = true; }, true);
document.addEventListener('dragend', () => { innerDrag = false; }, true);
const hasFiles = (e) => { const t = [...(e.dataTransfer?.types || [])]; return !innerDrag && (t.includes('Files') || t.includes('text/uri-list')) && !t.includes('text/sb-item') && !t.includes('text/sb-tier'); }; // files, or a link dragged from a browser
// Where a dropped file goes: the page you're on; from the home screen, a best guess (game / emulator / program)
const WATCH_RE = /(youtube\.com|youtu\.be|netflix|disneyplus|shahid|primevideo|osnplus|crunchyroll|twitch\.tv|anime|hulu|hbomax|max\.com|tod\.tv|starz|appletv|kick\.com|vimeo|dailymotion|movie|series|watch)/i;
const VIDEO_FILE = /\.(mp4|mkv|webm|m4v|mov|avi|wmv|ts)$/i;
// websites you drop: watching → مشاهدة, game launchers → الألعاب, the rest → مواقع (made the first time)
function siteTarget(u) {
  if (/^(steam:\/\/(rungameid|run)|com\.epicgames\.launcher:\/\/apps|uplay:|origin2?:|battlenet:)/i.test(u) && page('games')) return page('games');
  if (WATCH_RE.test(u) && !/^https?:\/\/music\./i.test(u) && page('watch')) return page('watch');
  let sites = data.pages.find((x) => x.id === 'sites');
  if (!sites) { sites = { id: 'sites', name: 'مواقع', icon: '🌐', items: [] }; const ai = data.pages.findIndex((x) => x.id === 'apps'); data.pages.splice(ai >= 0 ? ai + 1 : data.pages.length, 0, sites); }
  return sites;
}
// Where a dropped thing belongs, whatever page you're on: a game → الألعاب, an emulator → المحاكيات, a website → its page.
// Only a plain program with no clear home stays on the page you dropped it on (or goes to التطبيقات from the home screen).
function dropTarget(path, sn) {
  const cur = currentPageId ? page() : null;
  const p = String(path || '').toLowerCase();
  const emuNames = /(retroarch|duckstation|pcsx2|rpcs3|shadps4|ppsspp|vita3k|dolphin|cemu|gopher64|snes9x|mesen|mgba|melonds|azahar|citra|lime3ds|flycast|xemu|xenia|ryujinx|yuzu|eden|citron|sudachi|suyu|torzu)[^\\/]*$/;
  if (sn?.kind === 'url') return siteTarget(sn.url);
  if (emuNames.test(p) && emuPage()) return emuPage();
  if (sn?.game && page('games')) return page('games');
  if (/steamapps|epic games|riot games|ubisoft|ea games|rockstar games|gog galaxy|\\games\\|xboxgames|battle\.net/.test(p) && !/launcher/.test(p) && page('games')) return page('games');
  if (cur && cur.items && !['games', 'emu', 'mods'].includes(cur.type)) return cur; // a program dropped inside a page of yours: it goes there
  return page('apps') || data.pages.find((x) => x.items) || data.pages[0];
}
// The "drop here" curtain: shown while a file hovers over the window, gone the moment the drag ends or leaves (even when cancelled)
let lastOver = 0;
const dz = () => $('#dropZone');
function showDrop() {
  if ($('#detail') && !$('#detail').hidden) return; // on a game's page, files go to its mods box instead
  const t = currentPageId ? page() : null;
  dz().querySelector('div').textContent = 'أفلته هنا وأنا أحطه في مكانه: الألعاب للألعاب، المحاكيات للمحاكيات، ملفات المحاكيات لمجلدها، مجلدات المسلسلات للمشاهدة، والبرامج ' + (t?.items && !['games', 'emu', 'mods'].includes(t.type) ? `لـ${t.name}` : 'للتطبيقات');
  dz().hidden = false;
}
function hideDrop() { dragDepth = 0; if (dz()) dz().hidden = true; }
window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; lastOver = Date.now(); showDrop(); });
window.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); lastOver = Date.now(); } });
window.addEventListener('dragleave', (e) => { if (--dragDepth <= 0 || !e.relatedTarget) hideDrop(); });
setInterval(window.restsAway(() => { if (dz() && !dz().hidden && Date.now() - lastOver > 400) hideDrop(); }), 1000); // a cancelled drag sends no "leave": this catches it
['mousemove', 'keydown', 'blur', 'mouseup'].forEach((ev) => window.addEventListener(ev, () => { if (dz() && !dz().hidden && Date.now() - lastOver > 150) hideDrop(); }, true));
// ---------- freeze finder: anything that blocks the screen for long gets written in the log, with what you did just before ----------
try {
  let lastFreezeLog = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 400 && Date.now() - lastFreezeLog > 5000) { lastFreezeLog = Date.now(); pv.log(`freeze ${Math.round(e.duration)}ms (page ${currentPageId || 'home'}, after: ${window._lastAct || '?'})`); } }).observe({ entryTypes: ['longtask'] });
  const note = (k) => (e) => { const t = e.target?.closest?.('[id]')?.id || String(e.target?.className || e.target?.tagName || '').slice(0, 30); window._lastAct = `${k} ${t}`; };
  document.addEventListener('click', note('click'), true); document.addEventListener('input', note('typing in'), true);
} catch {}
// ---------- safety check: files go through Windows Defender, links through a few warning signs; a warning needs a clear "yes" ----------
const RISKY_EXT = /\.(exe|msi|bat|cmd|scr|ps1|vbs|js|jar|com|pif|zip|rar|7z|dll|asi|lnk)$/i;
function riskDialog(title, why) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'risk-dlg'; d.dir = 'rtl';
    d.innerHTML = `<div class="rk-ic">⚠️</div><h2>${esc(title)}</h2><p>${why}</p>
      <label class="check"><input type="checkbox" id="rkOk"> فاهم الخطر، وأبي أكمل على مسؤوليتي</label>
      <div class="actions"><button class="btn primary" data-no>لا، لا تضيفه</button><button class="btn ghost" data-yes disabled>كمّل على أي حال</button></div>`;
    document.body.appendChild(d); d.showModal();
    const yes = d.querySelector('[data-yes]');
    d.querySelector('#rkOk').onchange = (e) => { yes.disabled = !e.target.checked; };
    d.querySelector('[data-no]').onclick = () => d.close('no');
    yes.onclick = () => d.close('yes');
    d.onclose = () => { d.remove(); res(d.returnValue === 'yes'); };
  });
}
async function safeFile(p) {
  if (!RISKY_EXT.test(p) || !pv.scanFile) return true;
  const tt = setTimeout(() => toast('🛡 أفحص الملف بالحماية قبل ما أضيفه…', 2500), 1200);
  const r = await pv.scanFile(p).catch(() => ({ ok: true })); clearTimeout(tt);
  if (r.ok) return true;
  return riskDialog('ويندوز ديفندر لقى خطر في الملف', `<b dir="ltr">${esc(p.split(/[\\/]/).pop())}</b><br>التهديد: <b dir="ltr">${esc(r.threat)}</b><br>أنصحك ما تضيفه وتحذفه.`);
}
function linkRisk(u) {
  let x; try { x = new URL(u); } catch { return ''; }
  const why = [];
  if (x.protocol === 'http:') why.push('الرابط مو مشفّر (http بدل https)');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(x.hostname)) why.push('الرابط رقم عنوان بدل اسم موقع');
  if (/(^|\.)xn--/.test(x.hostname)) why.push('اسم الموقع فيه حروف متنكرة (ممكن يقلّد موقع معروف)');
  if (/\.(exe|msi|scr|bat|cmd|vbs|ps1|apk)(\?|$)/i.test(x.pathname)) why.push('الرابط ينزّل برنامج مباشرة');
  if (/^(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|shorturl\.at|rb\.gy|adf\.ly|ouo\.io|shrinkme\.io)$/i.test(x.hostname)) why.push('رابط مختصر يخفي وين يوديك');
  if (/(free.*(robux|vbucks|nitro|steam)|login|verify|gift-?card)/i.test(x.hostname + x.pathname) && !/(steampowered|epicgames|discord|roblox)\.com$/i.test(x.hostname)) why.push('شكله صفحة تصيّد (تطلب دخول أو هدايا)');
  return why.join('، ');
}
async function safeLink(u) {
  const why = linkRisk(u); if (!why) return true;
  return riskDialog('الرابط فيه علامات خطر', `<b dir="ltr">${esc(u.slice(0, 120))}</b><br>${esc(why)}.`);
}
window.addEventListener('drop', async (e) => {
  if (!hasFiles(e)) { innerDrag = false; hideDrop(); return; }
  // what came along with the drag (read now: it's gone after the first wait)
  const dtx = {}; try { for (const t of e.dataTransfer.types) if (t !== 'Files') dtx[t] = String(e.dataTransfer.getData(t) || '').slice(0, 400); } catch {}
  pv.log('drop data: ' + JSON.stringify({ types: [...e.dataTransfer.types], files: [...e.dataTransfer.files].map((f) => f.name + ' ' + f.size + ' ' + f.type), dtx }).slice(0, 1500));
  // e.dataTransfer is wiped the moment this handler awaits anything, so grab everything now, synchronously:
  const dropFiles = [...e.dataTransfer.files];
  const dropPaths = dropFiles.map((f) => { try { return pv.pathForFile(f) || f.path || ''; } catch { return f.path || ''; } });
  let dropUri = '', dropHtml = '';
  try { dropUri = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || ''; } catch {}
  try { dropHtml = e.dataTransfer.getData('text/html') || ''; } catch {}
  if ($('#detail') && !$('#detail').hidden) { e.preventDefault(); hideDrop(); return; } // the game page handles its own drops (mods)
  e.preventDefault();
  hideDrop();
  if (!inElectron) return toast('السحب والإفلات يشتغل داخل البرنامج');
  if (currentPageId && page()?.type === 'mods') { modsDrop(dropPaths.filter(Boolean)); return; } // the Mods page: install them on a game
  // mods / translations / texture packs dropped anywhere: they go to a game, not into the apps page
  const dropped = dropPaths.filter(Boolean);
  const sniffs = await Promise.all(dropped.map((p) => pv.modsSniff?.(p).catch(() => null)));
  // next to the games you have: a translation of one of them, a second copy of one, or a new game's folder
  const twins = await Promise.all(dropPaths.map((p) => (p && dropPaths.length <= 6 && !VIDEO_FILE.test(p) ? pv.dropTwin?.(p, twinGames()).catch(() => null) : null)));
  dropPaths.filter(Boolean).forEach((p, i) => { const w = twins[dropPaths.indexOf(p)]; if (!w?.kind) return; if (w.kind === 'mod') sniffs[i] = { mod: true }; else if (w.kind !== 'game' || !w.small) sniffs[i] = { mod: false }; });
  if (dropped.length && sniffs.some((x) => x?.mod)) {
    // everything dropped together from one mod folder (an installer + its licenses folder…) is one mod
    const modFiles = sniffs.every((x) => x?.mod) || dropped.length <= 4 ? dropped : dropped.filter((_, i) => sniffs[i]?.mod);
    pv.log('drop: looks like a mod → ' + modFiles.map((x) => x.split(/[\\/]/).pop()).join(', '));
    modsDrop(modFiles.length > 1 && modFiles.every((x) => x.startsWith(modFiles[0].replace(/[\\/][^\\/]+$/, ''))) ? [modFiles.find((x) => /\.exe$/i.test(x)) || modFiles[0].replace(/[\\/][^\\/]+$/, '')] : modFiles);
    return;
  }
  let target = null, lastTarget = null;
  let n = 0, busyN = 0, dupN = 0, why = ''; // added now / downloading or being prepared / already there / why the last one failed
  const files = dropFiles;
  // a link dragged in from a browser (no file): add it as a website
  if (!files.length) {
    const raw = String(dropUri || '').split(/\r?\n/).find((x) => x && !x.startsWith('#'));
    const u = String(raw || '').trim();
    if (!/^(https?|steam|com\.epicgames\.launcher|spotify):/i.test(u)) { pv.log('drop: no file or link'); return toast('ما عرفت وش هذا 🤔 اسحب ملف أو برنامج أو رابط موقع'); }
    if (!(await safeLink(u))) return toast('ما أضفته 👍');
    const html = dropHtml || '';
    const title = (/>([^<>]{2,80})<\/a>/i.exec(html)?.[1] || '').trim();
    const r = await addDroppedLink(u, title);
    if (r === 'dup') return;
    save(); if (!currentPageId) goPage(r.id); else render();
    return toast(`🌐 انضاف الموقع إلى ${r.name}`);
  }
  for (let fi = 0; fi < files.length; fi++) {
    const f = files[fi];
    let p = '';
    try {
      p = dropPaths[fi] || f.path || '';
      if (!p) {
        // dragged out of a game library (Playnite and the like): the picture comes with the game's name in the page's text
        const alt = (/<img[^>]*\balt="([^"]{2,120})"/i.exec(dropHtml || '') || [])[1];
        const src = (/<img[^>]*\bsrc="file:\/\/\/([^"]+)"/i.exec(dropHtml || '') || [])[1] || (/^file:\/\/\/(.+)$/i.exec((dropUri || '').trim()) || [])[1];
        const cover = src ? decodeURIComponent(src).replace(/\//g, '\\') : '';
        if (alt && /\.(jpe?g|png|webp|bmp)$/i.test(f.name)) {
          const name = alt.replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
          const gp = page('games') || dropTarget('', { game: true });
          if (gp.items.some((i) => gameKey(i.name) === gameKey(name) && !i.owned && !i.store)) { toast(`${name} موجودة من قبل في ${gp.name}`); dupN++; continue; }
          // find it on this PC (Steam, Epic, Ubisoft, EA, GOG…) so it starts straight away
          toast(`🔎 أدوّر على ${name} في جهازك…`, 3000);
          const lists = await Promise.all([pv.importSteam?.({ skip: data.skipAccounts || [], mode: data.steamTimeMode || 'split' }), pv.importEpic?.(), pv.importMore?.('all')].map((x) => Promise.resolve(x).catch(() => null)));
          const found = lists.flatMap((r) => r?.games || []).find((g) => gameKey(g.name) === gameKey(name)) || lists.flatMap((r) => r?.games || []).find((g) => gameKey(g.name).startsWith(gameKey(name)) || gameKey(name).startsWith(gameKey(g.name)));
          const owned = gp.items.find((i) => i.owned && gameKey(i.name) === gameKey(name));
          const item = { id: uid(), name, target: found?.target || '', args: found?.args, image: cover || found?.image || '', categories: [], voice: '' };
          if (owned) gp.items.splice(gp.items.indexOf(owned), 1); // it was in "مكتبتي": now it's on the PC
          gp.items.push(item); lastTarget = gp; n++;
          pv.log(`drop: library game "${name}" -> ${found ? found.source || found.target : 'not found on this PC'}`);
          if (!found) toast(`أضفت ${name}، بس ما لقيتها مثبتة: حدد ملف تشغيلها من كليك يمين ← تعديل`, 6000);
          if (!item.image) autoCoverFor(item, false);
          continue;
        }
        const pn = /\.(jpe?g|png|webp|bmp|ico)$/i.test(f.name) ? await pv.playniteFind?.(f.name).catch(() => null) : null;
        if (pn) {
          const gp = page('games') || dropTarget('', { game: true });
          const name = pn.name || 'لعبة من Playnite';
          if (pn.name && gp.items.some((i) => gameKey(i.name) === gameKey(name) && !i.owned)) { toast(`${name} موجودة من قبل في ${gp.name}`); dupN++; continue; }
          const item = { id: uid(), name, target: pn.exe || `playnite://playnite/start/${pn.id}`, args: pn.exe ? ['--start', pn.id] : undefined, image: pn.cover, categories: [], voice: '', playnite: pn.id };
          gp.items.push(item); lastTarget = gp; n++;
          if (!pn.name) toast('ما عرفت اسمها: عدّل الاسم من كليك يمين ← تعديل');
          continue;
        }
        why = 'ويندوز ما عطاني مكان الملف'; pv.log('drop: no path for ' + f.name); continue;
      }
      const info = await pv.fileInfo(p);
      if (!info.exists) { why = 'الملف مو موجود'; pv.log('drop: missing ' + p); continue; }
      if (!(await safeFile(p))) { toast('ما أضفته 👍'); dupN++; continue; }
      const tw = twins[fi], mine = tw?.id && findItem(tw.id)?.item;
      if (mine && tw.kind === 'same') { toast(`${niceName(mine.name)} موجودة من قبل`); dupN++; continue; }
      if (mine && tw.kind === 'packed') { toast(`${niceName(mine.name)}: هذي نسخة كاملة مضغوطة. فكّها وأفلت المجلد، وبطاقتك نفسها تفتحها`, 8000); dupN++; continue; }
      if (mine && tw.kind === 'copy') { useCopy(mine, tw.exe); busyN++; continue; } // one game, one tile
      const whole = tw?.kind === 'game' ? tw.exe : '';
      // keys / BIOS / firmware: straight to the BIOS folder, where every emulator finds them (never into the games)
      if (!/\.(exe|lnk|url|torrent)$/i.test(p) && await pv.biosIs?.(p).catch(() => false)) {
        const r = await pv.biosAdd([p]).catch(() => null);
        pv.log('drop: key / BIOS -> ' + p);
        if (r?.bad?.length) toast(`⚠️ ${r.bad[0]}: مو بايوس كامل. بايوس PS1 حجمه ٥١٢ كيلو، وPS2 أربعة ميقا`, 8000);
        else toast(r?.got?.length ? `🔑 ${info.name}: حطيته في مجلد البايوس، والمحاكيات تلقاه لحالها` : 'ما قدرت أحط الملف في مجلد البايوس'); busyN++; continue;
      }
      // videos: a folder of episodes or movies (or a video inside one) goes to المشاهدة ← مسلسلاتي وأفلامي
      if ((info.dir || VIDEO_FILE.test(p)) && page('watch')) {
        const dir = info.dir ? p : p.replace(/[\\/][^\\/]+$/, '');
        const general = /^[a-z]:[\\/]?$|[\\/](downloads|desktop|videos|documents|onedrive)[\\/]?$/i.test(dir);
        const gameDir = info.dir && (await pv.dropSniff?.(p).catch(() => null))?.game; // a game's folder (its cutscene videos don't make it a series)
        const shows = !general && !gameDir ? await pv.seriesScan?.([dir]).catch(() => []) : [];
        if (shows?.length) {
          const w = page('watch'); w.folders ||= [];
          if (w.folders.some((f) => f.toLowerCase() === dir.toLowerCase())) { toast(`${info.dir ? info.name : 'المجلد'} موجود من قبل في ${w.name}`); dupN++; continue; }
          w.folders.push(dir); lastTarget = w; n++;
          pv.log('drop: videos -> watch folders ' + dir);
          continue;
        }
        if (!info.dir) { pv.launch(p); toast(`▶ فتحت ${info.name}. (عشان ينحفظ وين وقفت: اسحب المجلد اللي فيه بدل الملف)`, 6000); busyN++; continue; }
      }
      if (/\.torrent$/i.test(p) && currentPageId === 'games' && gamesTab === 'tor') { await addToTorLib(p); busyN++; continue; }
      if (/\.torrent$/i.test(p)) { addToTorLib(p, true);
        const r = await pv.torAdd(p); toast(r.ok ? '🔎 جاري البحث عن مصادر… تشوف التقدم تحت يسار' : `ما قدرت: ${r.error}`); busyN++; continue; }
      const rom = await pv.romImport(p).catch((x) => { pv.log('drop: rom check failed ' + x.message); return null; });
      if (rom?.pending) { toast(`⏳ جاري تجهيز ${rom.name}… تنضاف للألعاب لحالها لما تخلص`); busyN++; continue; }
      if (rom) { if (addRomGame(rom, true)) { n++; lastTarget = page('games'); } else { dupN++; toast(`${cleanRomName(rom.raw || '')} موجودة من قبل في مكتبتك`); } continue; }
      const sn = await pv.dropSniff?.(p).catch(() => null) || {};
      if (sn.kind === 'url') { // an internet shortcut (.url) or a shortcut to a site / launcher
        const r = await addDroppedLink(sn.url, info.name);
        if (r === 'dup') { dupN++; continue; }
        n++; lastTarget = r; continue;
      }
      if (/\.(zip|7z|rar)$/i.test(p)) { // a packed file never becomes a tile: pressing it only opened its files
        toast(`${info.name} ملف مضغوط. لو هو تعريب أو مود أركّبه على لعبته، ولو هو لعبة فكّه وأفلت مجلده`, 10000, { label: 'ركّبه على لعبة', run: () => modsDrop([p], true) }); busyN++; continue; }
      if (whole) { p = whole; sn.game = true; } // a game's folder: the tile starts the game, it doesn't open the folder
      const dup = data.pages.find((pg) => (pg.items || []).some((i) => String(i.target).toLowerCase() === p.toLowerCase()));
      target = dropTarget(p, sn); if (info.dir && !whole && target?.type === 'games') target = page('apps') || target; // no file starts it: it isn't a game
      pv.log(`drop: ${p} (${sn.kind || '?'}${sn.game ? ', game' : ''}) -> ${target?.id}${dup ? ' (already in ' + dup.id + ')' : ''}`);
      if (dup) { toast(`${info.name} موجود من قبل في ${dup.name}`); dupN++; continue; }
      if (!target) { why = 'ما لقيت صفحة أحطه فيها'; continue; }
      target.items ||= [];
      if (data.removed) delete data.removed['t:' + p.toLowerCase()];
      const item = { id: uid(), name: info.name, target: p, image: '', categories: [], voice: '' };
      item.icon = await pv.fileIcon(p).catch(() => '');
      target.items.push(item); lastTarget = target;
      n++;
      if (target.type === 'games' || target.type === 'emu') autoCoverFor(item, false);
    } catch (x) { why = x.message; pv.log('drop failed: ' + (p || f.name) + ' ' + x.message); }
  }
  save();
  if (!currentPageId && lastTarget) goPage(lastTarget.id); else render();
  if (n && lastTarget?.type === 'games') joinSoon();
  if (n) toast(lastTarget ? `انضاف ${n} إلى ${lastTarget.name}` : `انضاف ${n}`);
  else if (!busyN && !dupN) toast('ما قدرت أضيف هذا' + (why ? ': ' + why : ''));
});
// a website (or a launcher link) dropped in: named after the page or its address, with its picture fetched after
async function addDroppedLink(u, title) {
  const t = siteTarget(u);
  if (data.pages.some((pg) => (pg.items || []).some((i) => String(i.target).toLowerCase() === u.toLowerCase()))) { toast('الموقع موجود من قبل'); return 'dup'; }
  let name = String(title || '').trim();
  if (!name) { try { const h = new URL(u).hostname.replace(/^www\./, ''); name = h.split('.')[0]; name = name.charAt(0).toUpperCase() + name.slice(1); } catch { name = u.slice(0, 40); } }
  const item = { id: uid(), name: name.slice(0, 60), target: u, image: '', categories: [], voice: '' };
  t.items.push(item); pv.log('drop: link ' + u + ' -> ' + t.id);
  if (/^https?:/i.test(u)) setTimeout(() => webArt(item).catch(() => {}), 50);
  return t;
}

// ---------- Page editor ----------
const pageEditor = $('#pageEditor');
const pageForm = $('#pageForm');
let editingPageId = null;
function openPageEditor(pageId) {
  editingPageId = pageId;
  const p = pageId ? page(pageId) : null;
  $('#pageEditorTitle').textContent = p ? 'تعديل الصفحة' : 'صفحة جديدة';
  pageForm.name.value = p?.name || '';
  pageForm.icon.value = p?.iconStyle === 'emoji' ? p.icon || '' : '';
  peDraft = { iconKind: p ? (p.iconImg || p.iconStyle === 'emoji' ? null : (p.iconKind || null)) : 'folder', iconImg: p?.iconImg || '', cover: p?.cover || '', coverVid: p?.coverVid || '', noAutoArt: !!p?.noAutoArt, type: p?.type, id: p?.id || 'new', items: p?.items || [] };
  drawPageEditorArt();
  pageEditor.showModal();
  pageForm.name.focus();
}
$('#pageCancel').onclick = () => pageEditor.close();
let peDraft = {};
function drawPageEditorArt() {
  const cur = peDraft.iconImg ? 'img' : pageForm.icon.value.trim() ? 'emoji' : (peDraft.iconKind || (PAGE_ICON_KINDS.includes(peDraft.type) ? peDraft.type : PAGE_ICON_KINDS.includes(peDraft.id) ? peDraft.id : 'folder'));
  $('#peIcons').innerHTML = PAGE_ICON_KINDS.map((k) => `<button type="button" class="pe-ico ${cur === k ? 'on' : ''}" data-k="${k}">${pageIconSvg(k)}</button>`).join('')
    + (peDraft.iconImg ? `<button type="button" class="pe-ico on"><img src="${esc(toImageUrl(peDraft.iconImg))}" alt=""></button>` : '');
  $('#peIcons').querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { peDraft.iconKind = b.dataset.k; peDraft.iconImg = ''; pageForm.icon.value = ''; drawPageEditorArt(); }; });
  $('#peCover').innerHTML = `<div class="shelf-card pe-prev"><div class="art">${pageCardBg({ ...peDraft, iconKind: cur !== 'img' && cur !== 'emoji' ? cur : peDraft.iconKind })}</div><div class="shade"></div></div>`;
}
$('#peIconImg').onclick = async () => { const f = await pv.pickFile('image'); if (f) { peDraft.iconImg = f; pageForm.icon.value = ''; drawPageEditorArt(); } };
pageForm.icon.oninput = () => { if (pageForm.icon.value.trim()) { peDraft.iconImg = ''; } drawPageEditorArt(); };
$('#peCoverPick').onclick = () => window.Covers.open({ title: pageForm.name.value, wide: true, pick(f, video) { peDraft.cover = f; peDraft.coverVid = video; peDraft.noAutoArt = false; drawPageEditorArt(); } });
$('#peCoverAuto').onclick = () => { peDraft.cover = peDraft.coverVid = ''; peDraft.noAutoArt = false; drawPageEditorArt(); };
$('#peCoverPlain').onclick = () => { peDraft.cover = peDraft.coverVid = ''; peDraft.noAutoArt = true; drawPageEditorArt(); };
pageForm.onsubmit = (e) => {
  e.preventDefault();
  const name = pageForm.name.value.trim();
  if (!name) return;
  const emoji = pageForm.icon.value.trim();
  const look = { name, icon: emoji || page(editingPageId)?.icon || '📁', iconStyle: emoji ? 'emoji' : 'art', iconImg: emoji ? '' : peDraft.iconImg || '',
    iconKind: peDraft.iconKind || undefined, cover: peDraft.cover || '', coverVid: (peDraft.cover && peDraft.coverVid) || '', noAutoArt: !!peDraft.noAutoArt };
  if (editingPageId) Object.assign(page(editingPageId), look);
  else { data.pages.push({ id: uid(), ...look, items: [] }); data.homeFocus = data.pages.length - 1; }
  save();
  pageEditor.close();
  render();
};
function deletePage(id) {
  const p = page(id);
  if (!confirm(`حذف صفحة "${p.name}" وكل اللي فيها (${p.items.length})؟`)) return;
  data.pages = data.pages.filter((x) => x.id !== id);
  data.removedPages = [...new Set([...(data.removedPages || []), id])]; // built-in pages don't come back by themselves
  if (currentPageId === id) currentPageId = null;
  if (data.homeFocus >= data.pages.length) data.homeFocus = Math.max(0, data.pages.length - 1);
  save(); render();
}
function movePage(id, dir) {
  const i = data.pages.findIndex((p) => p.id === id);
  const j = i + dir;
  if (j < 0 || j >= data.pages.length) return;
  [data.pages[i], data.pages[j]] = [data.pages[j], data.pages[i]];
  save(); render();
}
function moveItemMenu(e, item) {
  const from = page();
  const list = selection.size > 1 && selection.has(item.id) ? from.items.filter((i) => selection.has(i.id)) : [item];
  setTimeout(() => showCtx(e, data.pages.filter((p) => p !== from && !['calendar', 'gallery', 'jalsa'].includes(p.type)).map((p) => ({
    label: p.name,
    run: () => {
      from.items = from.items.filter((i) => !list.includes(i)); p.items.push(...list);
      for (const i of list) { if (p.categories && i.categories) i.categories = i.categories.filter((c) => p.items.some((o) => o !== i && (o.categories || []).includes(c))); }
      selection.clear(); save(); renderPage(); toast(list.length > 1 ? `انتقلت ${list.length} إلى ${p.name}` : `انتقل إلى ${p.name}`);
    },
  }))), 0);
}
function drawSelection() {
  view.querySelectorAll('.tile[data-item]').forEach((t) => t.classList.toggle('picked', selection.has(t.dataset.item)));
  let bar = $('#selBar');
  if (!selection.size) { bar?.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'selBar'; document.body.appendChild(bar); }
  bar.innerHTML = `<b>${selection.size} محدد</b><button class="btn ghost sm" data-s="move">نقل إلى…</button><button class="btn ghost sm" data-s="del">حذف</button><button class="btn ghost sm" data-s="clear">إلغاء</button><small>Shift للمدى • Ctrl للواحد</small>`;
  bar.querySelector('[data-s=move]').onclick = (e) => { const first = page()?.items.find((i) => selection.has(i.id)); if (first) moveItemMenu(e, first); };
  bar.querySelector('[data-s=del]').onclick = () => { const list = page().items.filter((i) => selection.has(i.id)); const retro = page().type === 'games' ? list.filter(isRetroGame) : [], rest = list.filter((i) => !retro.includes(i)); if (rest.length && confirm(`حذف ${rest.length} عناصر؟${keptNote(rest)}`)) { keepDropAll(rest); deleteItems(rest); selection.clear(); renderPage(); drawSelection(); } if (retro.length) retroDelete(retro); };
  bar.querySelector('[data-s=clear]').onclick = () => { selection.clear(); drawSelection(); };
}

// ---------- Context menu ----------
// ---------- Game genres: filled in by themselves (Steam / Wikipedia), and you can change them ----------
const GENRES = ['أكشن', 'مغامرة', 'آر بي جي', 'منصات', 'قتال', 'تصويب', 'سباق', 'رياضة', 'ألغاز', 'استراتيجية', 'محاكاة', 'رعب', 'حفلات', 'عالم مفتوح', 'نجاة', 'تخفي', 'موسيقى', 'روغلايك', 'أونلاين', 'عائلية', 'خفيفة', 'مستقلة', 'كوميدي', 'قصة'];
// What the page shows of them: a few kinds, each made of the ones that belong together ("مستقلة" says who made it, not what it is, so it's in none)
const KINDS = { 'أكشن': ['أكشن', 'قتال', 'تصويب', 'تخفي'], 'مغامرات': ['مغامرة', 'منصات', 'عالم مفتوح', 'قصة'], 'خفيفة': ['خفيفة', 'كوميدي', 'موسيقى', 'عائلية'], 'محاكاة': ['محاكاة'], 'آر بي جي': ['آر بي جي', 'روغلايك'], 'استراتيجية وألغاز': ['استراتيجية', 'ألغاز'], 'رياضة وسباق': ['رياضة', 'سباق'], 'حفلات': ['حفلات'], 'رعب ونجاة': ['رعب', 'نجاة'] };
const KIND_OF = Object.fromEntries(Object.entries(KINDS).flatMap(([k, l]) => l.map((g) => [g, k]))), PC_DEV = 'كمبيوتر', KINDS_SHOWN = 6;
let gameDev = ''; // the device picked on the games page ('' = all of them)
const devOf = (i) => i.platformLabel || PC_DEV;
// (your own categories stay as you wrote them; the device and "المتاجر" have their own places)
const kindsOf = (i) => [...new Set([...(i.genres || []), ...(i.categories || [])].map((g) => KIND_OF[g] || (GENRES.includes(g) || g === 'المتاجر' || g === i.platformLabel ? '' : g)).filter(Boolean))];
function gameKinds(p) {
  const games = p.items.filter((i) => !i.store), devs = new Map(), n = new Map(); for (const i of games) devs.set(devOf(i), (devs.get(devOf(i)) || 0) + 1); if (gameDev && !devs.has(gameDev)) gameDev = '';
  for (const i of games) { const here = !gameDev || devOf(i) === gameDev; for (const k of kindsOf(i)) n.set(k, (n.get(k) || 0) + (here ? 1 : 0)); }
  const all = [...n.keys()], list = all.filter((k) => n.get(k) || k === currentFilter).sort(byName);
  const front = list.slice(0, KINDS_SHOWN + (list.length === KINDS_SHOWN + 1 ? 1 : 0)), rest = list.slice(front.length); return { all, n, front, rest, devs: [...devs].sort((a, b) => (b[0] === PC_DEV) - (a[0] === PC_DEV) || byName(a[0], b[0])) };
}
const gameKindsHtml = (g) => { const more = g.rest.includes(currentFilter) ? currentFilter : ''; return `<i class="chip-line"></i>${g.front.map((k) => `<button class="chip ${currentFilter === k ? 'on' : ''}" data-cat="${esc(k)}">${esc(k)}<small>${g.n.get(k)}</small></button>`).join('')}
      ${g.rest.length ? `<button class="chip pick ${more ? 'on' : ''}" data-morekinds aria-haspopup="menu">${esc(more || 'أنواع ثانية')}</button>` : ''}
      ${g.devs.length > 1 ? `<i class="chip-line"></i><button class="chip pick ${gameDev ? 'on' : ''}" data-gamedev aria-haspopup="menu">${esc(gameDev || 'كل الأجهزة')}</button>` : ''}`; };
function wireGameKinds(g) {
  const under = (b, l) => { const r = b.getBoundingClientRect(); setTimeout(() => showCtx({ preventDefault() {}, clientX: document.documentElement.dir === 'rtl' ? r.right - 220 : r.left, clientY: r.bottom + 6 }, l), 0); }, go = () => { setBackground(''); renderPage(); };
  view.querySelector('[data-morekinds]')?.addEventListener('click', (e) => under(e.currentTarget, g.rest.map((k) => ({ label: k, ic: currentFilter === k ? '✅' : '', count: g.n.get(k), run: () => { currentFilter = k; go(); } }))));
  view.querySelector('[data-gamedev]')?.addEventListener('click', (e) => under(e.currentTarget, [{ label: 'كل الأجهزة', ic: gameDev ? '' : '✅', run: () => { gameDev = ''; go(); } }, '-', ...g.devs.map(([d, n]) => ({ label: d, ic: gameDev === d ? '✅' : '', count: n, run: () => { gameDev = d; if (currentFilter === '__top') currentFilter = 'all'; go(); } }))]));
}
let genreBusy = false;
async function fillGenres() {
  if (genreBusy || !inElectron) return; genreBusy = true;
  try {
    const todo = (page('games')?.items || []).filter((i) => !i.genres && !i.genresTried && !i.store && !APP_LIKE.test(i.name)).slice(0, 25);
    for (const i of todo) {
      const appid = (/^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(i.target || '') || [])[1];
      const g = await pv.gameGenres(cleanRomName ? cleanRomName(i.name) : i.name, appid).catch(() => []);
      i.genresTried = true; if (g?.length) i.genres = g;
      save();
    }
    if (todo.length && currentPageId === 'games') renderPage();
  } finally { genreBusy = false; }
}
function editGenres(item) {
  const d = document.createElement('dialog'); d.className = 'genre-dlg';
  const cur = new Set(item.genres || []);
  const draw = () => {
    d.innerHTML = `<h2>🏷 تصنيف ${esc(item.name)}</h2><p class="hint">العنوان هو اللي يطلع فوق في صفحة الألعاب، واللي جنبه تفاصيله. اختر لين ٣</p>
      ${[...Object.entries(KINDS), ['غيرها', GENRES.filter((g) => !KIND_OF[g])]].map(([k, l]) => `<div class="genre-row"><b>${esc(k)}</b><div class="genre-pick">${l.map((g) => `<button class="chip ${cur.has(g) ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div></div>`).join('')}
      <div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>حفظ</button></div>`;
    d.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => { const g = b.dataset.g; cur.has(g) ? cur.delete(g) : cur.add(g); draw(); });
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('[data-ok]').onclick = () => { item.genres = [...cur]; item.genresTried = true; save(); d.close(); renderPage(); toast('تم'); };
  };
  document.body.appendChild(d); d.addEventListener('close', () => d.remove()); draw(); d.showModal();
}

// ---------- Themes ----------
function setTheme(id) {
  if (!THEMES.some((t) => t.id === id)) return;
  data.theme = id;
  document.body.dataset.theme = id;
  setTimeout(applyEmoji, 0);
  window.applyScene?.(id);
  save();
  window.Music?.themeChanged();
  window.Pad?.syncLight();
}
function openThemePicker() {
  drawBgNow();
  $('#themeGrid').innerHTML = THEMES.map((t) => `
    <button type="button" class="theme-card ${data.theme === t.id ? 'on' : ''}" data-theme-pick="${t.id}">
      <div class="sw th-${t.id}" data-theme="${t.id}"><i></i><i></i><i></i><i class="acc"></i></div>
      <div class="tn">${t.name}</div><div class="td">${t.about}</div>
    </button>`).join('');
  $('#themeGrid').querySelectorAll('[data-theme-pick]').forEach((el) => {
    el.onclick = () => {
      setTheme(el.dataset.themePick);
      $('#themeGrid').querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('on', c === el));
    };
  });
  $('#themePicker').showModal();
  // the dialog focuses its first card, which looked picked too: focus (and show) the theme you're on instead
  const cur = $('#themeGrid .theme-card.on'); if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'center' }); }
}
$('#themeBtn').onclick = (e) => { e.stopPropagation(); openThemePicker(); };
{ let st = 0; document.addEventListener('scroll', () => { document.body.classList.add('scrolling'); clearTimeout(st); st = setTimeout(() => document.body.classList.remove('scrolling'), 700); }, { capture: true, passive: true }); } // any scrolling list or page
$('#themeClose').onclick = () => $('#themePicker').close();
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

// ---------- Music (Spotify) ----------
async function media(k, label) {
  if (k === 'playpause' || k === 'next' || k === 'prev') window.Music?.pauseForApp(); // Spotify takes over
  const ok = await pv.mediaKey(k);
  if (label) toast(ok ? label : 'التحكم بالموسيقى يشتغل داخل البرنامج');
}
// ---------- What you listen with ----------
// web: plays inside the app, and goes on while you're on other pages. app: a program on the PC, opened and controlled from here.
// (Spotify, Apple Music, TIDAL and Amazon Music refuse to play whole songs inside another app's page: those use their own program)
const musicNow = () => { const m = data?.settings?.music; if (!m?.id) return null; return MUSIC.find((x) => x.id === m.id) ? { ...MUSIC.find((x) => x.id === m.id), ...m } : m.name ? m : null; };
let musWv = null, musApps = null;
const musHost = document.createElement('div'); musHost.id = 'musHost'; musHost.className = 'away'; document.body.appendChild(musHost);
const musTell = () => { const m = musicNow(); let id = 0; try { id = musWv?.getWebContentsId() || 0; } catch {} return pv.musicSet(m ? { kind: m.kind, native: !!m.native, match: m.match || m.name, proc: m.proc || '' } : { kind: 'app', match: 'Spotify', proc: 'spotify' }, id); };
function musStop() { window.Tunes?.leave(); if (musWv) { musWv.remove(); musWv = null; } musHost.classList.add('away'); }
// the site itself. It lives outside the page, so changing pages never stops the song
function musLoad(url) {
  const m = musicNow(); if (m?.kind !== 'web' || m.native || !inElectron) return;
  const want = url || data.settings.musicAt?.[m.id] || m.url;
  if (musWv) { if (url) musWv.loadURL(url).catch(() => {}); return; }
  const wv = musWv = document.createElement('webview');
  wv.setAttribute('partition', 'persist:preview'); wv.setAttribute('allowpopups', ''); wv.setAttribute('webpreferences', 'backgroundThrottling=no');
  wv.setAttribute('preload', new URL('musicview.js', location.href).href); wv.src = want;
  const at = (e) => { if (musWv !== wv || !/^https?:/.test(e.url) || (e.isMainFrame === false) || /accounts\.|\/(login|signin|auth)/i.test(e.url)) return; (data.settings.musicAt ||= {})[musicNow()?.id] = e.url; save(); };
  wv.addEventListener('did-navigate', at); wv.addEventListener('did-navigate-in-page', at);
  wv.addEventListener('dom-ready', () => { if (musWv === wv) musTell(); });
  for (const ev of ['media-started-playing', 'media-paused']) wv.addEventListener(ev, () => { setTimeout(pollSpotify, 400); setTimeout(pollSpotify, 2500); });
  wv.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) toast('ما قدرت أفتح الموقع، تأكد من النت'); });
  musHost.appendChild(wv);
}
function musPlace() { // the site sits exactly over its place on the music page
  const clip = window.Tunes?.on() ? window.Tunes.clipArea() : null, full = clip === 'full';
  const out = musHost.ownerDocument !== document, area = full ? musHost.ownerDocument.documentElement : clip || (currentPageId === 'music' && document.querySelector('#spDockArea.mus-web'));
  const on = !!area && !!musWv && (out || $('#webWrap').hidden || !!clip && window.Tunes.side());
  musHost.classList.toggle('side', !!clip && window.Tunes.side());
  musHost.classList.toggle('away', !on); if (!on) return;
  const b = area.getBoundingClientRect();
  Object.assign(musHost.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
}
window.addEventListener('resize', () => musPlace()); setInterval(window.restsAway(() => musPlace()), 500);
async function pickMusic(m) {
  const was = musicNow();
  data.settings.music = MUSIC.some((x) => x.id === m.id) ? { id: m.id, ...(m.app ? { app: m.app } : {}) } : m;
  if (was?.id !== m.id) { musStop(); spState = { running: false }; spMediaKey = ''; $('#spotifyBar').classList.remove('has-art'); if (was?.id === 'spotify') { spDock.on = false; spDock.rect = ''; pv.spDockHide?.(); } }
  if (!page('music')) { data.pages.push({ id: 'music', name: 'الموسيقى', icon: '🎵', items: [] }); data.removedPages = (data.removedPages || []).filter((x) => x !== 'music'); }
  save(); await musTell(); pushRemote(); drawSpotify(); spPop.classList.remove('has-art');
  musWant = ''; if (currentPageId === 'music') renderPage(); else goPage('music');
}
async function musAppOf(m) { // the program on this PC, as the Start menu knows it
  if (m.exe) return m.exe; if (m.app) return 'shell:AppsFolder\\' + m.app;
  musApps = await pv.musicApps().catch(() => []); const hit = m.find && musApps.find((a) => m.find.test(a.name)); return hit ? 'shell:AppsFolder\\' + hit.id : '';
}
async function openMusicApp(m) {
  const t = await musAppOf(m);
  if (!t) { toast(`${m.name} مو مثبت على الجهاز`); return false; }
  const err = await pv.launch(t); if (err) { toast(err); return false; }
  toast(`🎵 فتحت ${m.name}`); for (const s of [2500, 6000]) setTimeout(pollSpotify, s); return true;
}
function drawMusicPicker() {
  const now = musicNow(), card = (m, sub) => `<button class="mus-card ${now?.id === m.id ? 'on' : ''}" data-mus="${esc(m.id)}" style="--c:${esc(m.color || '#777')}"><i>♪</i><span><b dir="ltr">${esc(m.name)}</b><small>${sub}</small></span></button>`;
  view.innerHTML = `<div class="mus-pick"><h3>وش تسمع منه؟</h3><div class="mus-grid">${MUSIC.map((m) => card(m, m.native ? 'بدون أي برنامج ثاني ولا حساب' : m.kind === 'web' ? 'يشتغل داخل البرنامج' : 'برنامجه على جهازك')).join('')}</div>
    <h3 id="musMineH" hidden>موجود على جهازك</h3><div class="mus-grid" id="musMine"></div>
    <h3>غيرها</h3><div class="mus-grid"><button class="mus-card" id="musExe"><i>＋</i><span><b>برنامج ثاني</b><small>اختره من جهازك</small></span></button><button class="mus-card" id="musSite"><i>＋</i><span><b>موقع ثاني</b><small>حط رابطه</small></span></button></div></div>`;
  view.querySelectorAll('[data-mus]').forEach((b) => b.onclick = () => pickMusic({ id: b.dataset.mus }));
  $('#musExe').onclick = async () => { const f = await pv.pickFile('file'); if (!f) return; const n = f.split(/[\\/]/).pop().replace(/\.\w+$/, ''); pickMusic({ id: 'my:' + n, name: n, kind: 'app', exe: f, match: n, proc: n }); };
  $('#musSite').onclick = () => {
    const d = document.createElement('dialog'); d.innerHTML = `<h2>🎵 موقع سمع</h2><label>الرابط<input dir="ltr" placeholder="https://…"></label><div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>اختره</button></div>`;
    document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal(); d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('[data-ok]').onclick = () => { let u; try { let t = d.querySelector('input').value.trim(); if (!/^https?:\/\//i.test(t)) t = 'https://' + t; u = new URL(t); if (!u.hostname.includes('.')) throw 0; } catch { return toast('الرابط مو صحيح'); } d.close(); const k = MUSIC.find((m) => m.host?.test(u.hostname)); const n = u.hostname.replace(/^www\./, ''); pickMusic(k ? { id: k.id } : { id: 'my:' + n, name: n, kind: 'web', url: u.href }); };
  };
  pv.musicApps().then((l) => {
    musApps = l || []; const mine = musApps.filter((a) => !MUSIC.some((m) => m.find?.test(a.name) || m.name.toLowerCase() === a.name.toLowerCase())), box = $('#musMine'); if (!box || !mine.length) return;
    $('#musMineH').hidden = false; box.innerHTML = mine.map((a, i) => `<button class="mus-card" data-mine="${i}"><i>♪</i><span><b dir="auto">${esc(a.name)}</b><small>برنامجه على جهازك</small></span></button>`).join('');
    box.querySelectorAll('[data-mine]').forEach((b) => b.onclick = () => { const a = mine[Number(b.dataset.mine)]; pickMusic({ id: 'my:' + a.name, name: a.name, kind: 'app', app: a.id, match: a.name, proc: a.name }); });
  }).catch(() => {});
}
function drawMusicPage() {
  const m = musicNow(); $('#subtitle').textContent = m && !musWant ? m.name : 'اختر اللي تسمع منه';
  if (!m || musWant === 'pick') { drawMusicPicker(); musPlace(); spDockSync(false); return; }
  if (m.native) { spDockSync(false); $('#subtitle').textContent = ''; window.Tunes.page(view); return; }
  const bar = `<div class="mus-bar"><button class="chip" id="musSb">رجوع لأغاني Silver Bullet</button><span class="chip on" dir="ltr">${musicDot(m)}${esc(m.name)}</span><button class="chip" id="musChange">غيّر برنامج السمع</button>${m.kind === 'web' ? '<button class="chip" id="musHome">الرئيسية</button><button class="chip" id="musBack">رجوع</button>' : ''}</div>`;
  if (m.kind === 'web') { view.innerHTML = bar + '<div id="spDockArea" class="mus-web"></div>'; musLoad(); musPlace(); $('#musHome').onclick = () => musLoad(m.url); $('#musBack').onclick = () => { try { if (musWv?.canGoBack()) musWv.goBack(); } catch {} }; }
  else if (m.id === 'spotify') {
    view.innerHTML = bar + `<div id="spDockArea"><div class="spd-msg"><span class="mus-dot" style="--c:#1db954;width:44px;height:44px"></span><b>جاري فتح سبوتيفاي…</b><small>لو ما طلع خلال ثواني، تأكد إن برنامج سبوتيفاي مثبت</small></div></div>`; spDockSync(true);
  } else {
    view.innerHTML = bar + `<div id="spDockArea" class="mus-web"><div class="mus-now" style="--c:${esc(m.color || '#777')}"></div></div>`; drawMusicNow();
    musAppOf(m).then((t) => { if (!t && currentPageId === 'music' && m.get) { const b = view.querySelector('.mus-now [data-open]'); if (b) { b.textContent = `${m.name} مو مثبت، حمّله`; b.onclick = () => pv.launch(m.get); } } });
  }
  $('#musSb').onclick = () => pickMusic({ id: 'sb' });
  $('#musChange').onclick = () => { musWant = 'pick'; renderPage(); };
}
function drawMusicNow() { // a program of its own: what it's playing, and its buttons
  const box = currentPageId === 'music' && view.querySelector('.mus-now'), m = musicNow(); if (!box || !m) return;
  const key = JSON.stringify([m.id, spState.running, spState.playing, spState.track, spArtNow]); if (box.dataset.k === key) return; box.dataset.k = key;
  box.innerHTML = `${spState.running && spArtNow ? `<img alt="" src="${esc(spArtNow)}">` : '<i class="big">♪</i>'}<b dir="auto">${esc(spState.running ? spState.track || m.name : m.name)}</b><small dir="auto">${esc(spState.running ? spState.artist || '' : 'افتحه وشغّل اللي تبي، وتتحكم فيه من هنا ومن الشريط فوق')}</small>
    <div class="mus-ctrl">${spState.running ? `<button class="btn ghost" data-k="prev">⏮</button><button class="btn primary" data-k="playpause">${spState.playing ? '⏸' : '▶'}</button><button class="btn ghost" data-k="next">⏭</button>` : ''}<button class="btn ${spState.running ? 'ghost' : 'primary'}" data-open>افتح ${esc(m.name)}</button></div>`;
  box.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => spKey(b.dataset.k));
  box.querySelector('[data-open]').onclick = () => openMusicApp(m);
}
function openSpotify() { // the listening page (or the program, when the page was removed)
  const m = musicNow(); if (window.Tunes?.on()) return void window.Tunes.open();
  if (m?.id === 'spotify' && data.settings.spWeb && pv.spWebOpen && !page('music')) { toast('🎵 أشغّل سبوتيفاي في Brave بالخلفية…'); pv.spWebOpen('spotify:').then((r) => { if (!r?.ok) toast(r?.msg || 'ما قدرت أفتح Brave'); }); return; }
  if (!page('music')) { if (m?.id === 'spotify') return void pv.launch('spotify:'); if (m?.kind === 'app') return void openMusicApp(m); return void pickMusic(m || { id: '' }); }
  goPage('music');
}
// ---------- Spotify bar (always at the top) ----------
let spState = { running: false };
function drawSpotify() {
  const t = $('#spText');
  const bar = $('#spotifyBar');
  bar.classList.toggle('playing', !!spState.playing);
  bar.classList.toggle('own', !!window.Tunes?.on());
  bar.classList.toggle('off', !spState.running);
  t.innerHTML = !spState.running ? `<span>${esc(window.Tunes?.on() ? 'اختر أغنية' : musicNow() ? 'افتح ' + musicNow().name : 'اختر برنامج السمع')}</span>`
    : spState.playing ? `<span class="sp-track">${esc(spState.track)}</span><small>${esc(spState.artist || '')}</small>`
    : '<span>متوقف مؤقتاً</span>';
  { const m = musicNow(), l = $('#spOpen'); drawSpotify.logo ||= l.innerHTML; const k = !m || m.id === 'spotify' ? 'sp' : m.id; if (l.dataset.k !== k) { l.dataset.k = k; l.innerHTML = m && m.id !== 'spotify' ? `<span class="mus-logo" style="--c:${esc(m.color || '#777')}">♪</span>` : drawSpotify.logo; } }
  drawMusicNow();
  t.title = spState.playing ? `${spState.track} — ${spState.artist}` : '';
}
async function pollSpotify() {
  if (!inElectron || document.hidden || !musicNow()) return;
  const was = spState.playing;
  try { spState = await pv.spotifyNow(); } catch { spState = { running: false }; }
  if (!!spState.playing !== !!was) window.Music?.spotifyChanged(!!spState.playing); // Spotify takes the stage; the tunes wait
  if (spState.running && inElectron) { // keep the cover in the bar current even when the card is closed
    const r = await pv.mediaNow(false).catch(() => null);
    if (r?.ok && !r.none) { const key = `${r.title}|${r.artist}`; if (key !== spMediaKey) { spMediaKey = key; spArtTries = 0; spArtNow = ''; $('#spotifyBar').classList.remove('has-art'); spPop.classList.remove('has-art'); } if (!$('#spotifyBar').classList.contains('has-art') && !spArtBusy && spArtTries < 4) loadSpArt(); }
  } else $('#spotifyBar').classList.remove('has-art');
  drawSpotify();
}
async function spKey(k) {
  if (window.Tunes?.on()) return window.Tunes.key(k);
  if (!spState.running) { const m = musicNow(); openSpotify(); if (m?.kind === 'app' && m.id !== 'spotify' && k === 'playpause') openMusicApp(m); return; }
  await media(k);
  setTimeout(pollSpotify, 700);
}
$('#spOpen').onclick = (e) => { e.stopPropagation(); openSpotify(); };
$('#spText').onclick = (e) => { e.stopPropagation(); openSpotify(); };
$('#spPrev').onclick = (e) => { e.stopPropagation(); spKey('prev'); };
$('#spPlay').onclick = (e) => { e.stopPropagation(); spKey('playpause'); };
$('#spNext').onclick = (e) => { e.stopPropagation(); spKey('next'); };
$('#spotifyBar').oncontextmenu = (e) => showCtx(e, [
  { label: '🔊  علّ الصوت', run: () => media('volup'), keepOpen: true },
  { label: '🔉  وطّ الصوت', run: () => media('voldown'), keepOpen: true },
  { label: '🎵  افتح الموسيقى', run: openSpotify },
  { label: '🔁  غيّر برنامج السمع', run: () => { musWant = 'pick'; if (!page('music')) pickMusic(musicNow() || { id: 'spotify' }).then(() => { musWant = 'pick'; renderPage(); }); else goPage('music'); } },
]);
// ---------- Spotify docked inside the Spotify page ----------
// The real Spotify window sits exactly over #spDockArea. It hides whenever something of ours
// (menu, dialog, detail screen, web tab...) needs to be on top, and when you leave the page.
let spDock = { on: false, rect: '' };
function spDockBlocked() {
  return !!(window.SB_PAUSED?.() === 'game' || document.querySelector('dialog[open]') || document.body.classList.contains('drawer-open')
    || !$('#ctx')?.hidden || !$('#webWrap').hidden || ($('#detail') && !$('#detail').hidden)
    || document.querySelector('#viewer:not([hidden])') || document.hidden);
}
async function spDockSync(force) {
  const area = currentPageId === 'music' && document.querySelector('#spDockArea:not(.mus-web)');
  const want = !!area && !spDockBlocked();
  if (!want) { if (spDock.on) { spDock.on = false; spDock.rect = ''; pv.spDockHide(); } return; }
  const r = area.getBoundingClientRect();
  const rect = { x: r.left, y: r.top, width: r.width, height: r.height };
  const key = [rect.x, rect.y, rect.width, rect.height].map(Math.round).join(',');
  if (spDock.on && key === spDock.rect && !force) return;
  const first = !spDock.on;
  spDock.on = true; spDock.rect = key;
  const res = await (first ? pv.spDockShow(rect) : pv.spDockMove(rect));
  if (first && res && !res.ok && res.none && document.getElementById('spDockArea')) {
    spDock.on = false;
    area.querySelector('.spd-msg b').textContent = res.notInstalled ? 'برنامج سبوتيفاي مو مثبت على الجهاز' : 'ما قدرت أفتح سبوتيفاي';
    area.querySelector('.spd-msg small').textContent = res.notInstalled ? 'ثبّته من متجر مايكروسوفت، وبعدها يفتح هنا داخل البرنامج' : 'ارجع لهالصفحة وجرب مرة ثانية';
  }
}
setInterval(window.restsAway(() => { if (!window.SB_PAUSED?.()) spDockSync(false); }), 1000);

// ---------- Hover card: album art + seek bar ----------
const spPop = document.createElement('div');
spPop.id = 'spPop'; spPop.hidden = true;
spPop.innerHTML = `
  <div class="spp-art"><img alt=""><span>♪</span></div>
  <div class="spp-info"><b class="spp-title">—</b><small class="spp-artist"></small><small class="spp-album"></small></div>
  <input type="range" class="spp-seek" min="0" max="100" step="0.5" value="0">
  <div class="spp-times"><span class="spp-cur">0:00</span><span class="spp-dur">0:00</span></div>
  <div class="spp-ctrl" dir="ltr"><button data-tn="shuffle" title="عشوائي"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3.500c5 0 5 10 10 10H20M4 17h3.500c1.700 0 2.800-1.200 3.700-2.600M13.300 9.300C14.200 8 15.500 7 17.500 7H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/></svg></button><button data-k="prev" title="السابقة"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button><button data-k="playpause" class="spp-pp" title="تشغيل / إيقاف"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none"><path class="ic-play" d="M8 5v14l11-7z"/><path class="ic-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button><button data-k="next" title="التالية"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button><button data-tn="repeat" title="تكرار"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12V9.500A2.500 2.500 0 0 1 7.500 7H19M16.500 4.500L19 7l-2.500 2.500M19 12v2.500a2.500 2.500 0 0 1-2.500 2.500H5M7.500 14.500L5 17l2.500 2.500"/></svg><sup>1</sup></button></div>
  <div class="spp-more" dir="ltr"><button data-tn="likenow" title="عجبتني"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/></svg></button><label title="الصوت"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.200a4 4 0 0 1 0 5.600M17.800 7a7 7 0 0 1 0 10"/></svg><input type="range" class="spp-vol" min="0" max="100" aria-label="الصوت"></label><button data-tn="fx" title="جودة الصوت"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9v6M9.500 5v14M14.500 8v8M19 10.500v3"/></svg></button><button data-tn="tools" title="السرعة، كرّر مقطع، مؤقت"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg></button><button data-tn="popout" title="افصلها في نافذة صغيرة"><svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 5h6v6M19 5l-8 8M11 6H6v12h12v-5"/></svg></button></div>
  <small class="spp-next" dir="auto"></small>
  <div class="spp-lists"><div class="spp-lh"><b>قوائمك</b><button class="spp-add" title="أضف قائمة">＋</button></div><div class="spp-ll"></div></div>`;
$('#spotifyBar').appendChild(spPop);
// ---- your playlists: pick what to listen to right from the bar ----
function spListId(link) { const m = /(playlist|album|artist|collection)[/:]([A-Za-z0-9]+)?/.exec(String(link)); if (!m) return null; return m[1] === 'collection' ? 'spotify:collection:tracks' : `spotify:${m[1]}:${m[2]}`; }
// any other service: its own link is kept as it is
function musicLink(link) { const s = spListId(/spotify/i.test(link) ? link : ''); if (s) return s; try { const u = new URL(link); return u.protocol === 'https:' && MUSIC.some((m) => m.kind === 'web' && m.host.test(u.hostname)) ? u.href : null; } catch { return null; } }
async function playList(x) {
  if (window.Tunes?.on() && /^spotify:/.test(x.uri || '')) return window.Tunes.spotify(x);
  const web = /^https:/.test(x.uri) && MUSIC.find((m) => { try { return m.host?.test(new URL(x.uri).hostname); } catch { return false; } });
  window.Music?.pauseForApp();
  if (web) { if (musicNow()?.id !== web.id) { (data.settings.musicAt ||= {})[web.id] = x.uri; await pickMusic({ id: web.id }); } else { musLoad(x.uri); if (!musWv) goPage('music'); } }
  else { if (musicNow()?.id !== 'spotify') { data.settings.music = { id: 'spotify' }; musStop(); save(); await musTell(); drawSpotify(); if (currentPageId === 'music') renderPage(); } if (data.settings.spWeb && pv.spWebOpen) await pv.spWebOpen(x.uri); else await pv.launch(x.uri); }
  toast(`🎵 فتحت "${x.name}"`); setTimeout(pollSpotify, 2500);
}
function drawSpLists() {
  const box = spPop.querySelector('.spp-ll'); const l = data.spLists || [];
  if (window.Tunes?.on()) return window.Tunes.quick(box);
  box.innerHTML = l.length ? l.map((x, i) => `<button class="spp-li" data-i="${i}" title="شغّلها"><span>${x.icon || '🎵'}</span><b dir="auto">${esc(x.name)}</b><i data-rm="${i}" title="شيلها">✕</i></button>`).join('')
    : '<small class="spp-hint">اضغط ＋ وحط رابط أي قائمة: سبوتيفاي، SoundCloud، يوتيوب، أنغامي أو ديزر</small>';
  box.querySelectorAll('.spp-li').forEach((b) => b.onclick = async (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { e.stopPropagation(); data.spLists.splice(Number(rm.dataset.rm), 1); save(); drawSpLists(); return; }
    const x = data.spLists[Number(b.dataset.i)];
    playList(x);
  });
}
spPop.querySelector('.spp-add').onclick = (e) => {
  e.stopPropagation(); if (window.Tunes?.on()) return window.Tunes.importLink();
  const d = document.createElement('dialog'); d.className = 'sp-add-dlg';
  d.innerHTML = `<h2>🎵 أضف قائمة</h2><label>رابط القائمة أو الألبوم<input id="spaLink" dir="ltr" placeholder="https://…"></label>
    <label>اسمها<input id="spaName" placeholder="مثلاً: سواقة، نوم، جيم…" maxlength="30"></label>
    <div class="spp-pre"><button class="chip" data-pre="spotify:collection:tracks|💚 الأغاني اللي عجبتني">💚 الأغاني اللي عجبتني</button></div>
    <div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-ok>أضف</button></div>`;
  document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-pre]').onclick = (ev) => { const [u, n] = ev.target.dataset.pre.split('|'); (data.spLists ||= []).push({ uri: u, name: n.replace(/^\S+\s/, ''), icon: '💚' }); save(); drawSpLists(); d.close(); };
  d.querySelector('[data-ok]').onclick = () => {
    const uri = musicLink(d.querySelector('#spaLink').value.trim());
    if (!uri) { toast('ما عرفت الرابط. جرّب رابط من سبوتيفاي أو SoundCloud أو يوتيوب أو أنغامي أو ديزر'); return; }
    (data.spLists ||= []).push({ uri, name: d.querySelector('#spaName').value.trim() || 'قائمة' }); save(); drawSpLists(); d.close(); toast('ضفتها ✓');
  };
};
let spMedia = null, spMediaKey = '', spPopTimer = 0, spPopPoll = 0, spDragging = false, spArtBusy = false, spArtTries = 0, spArtNow = '';
// The song's cover, shown in the card and as the little picture in the bar
async function loadSpArt() {
  spArtBusy = true; spArtTries++;
  try {
    const t = await pv.mediaNow(true);
    let art = t?.thumb || '';
    if (!art && t?.title && pv.mediaArt) art = await pv.mediaArt(t.title, t.artist); // Windows didn't give it: find it online
    if (art && `${t.title}|${t.artist}` === spMediaKey) {
      spArtNow = art; drawMusicNow(); spPop.querySelector('.spp-art img').src = art; spPop.classList.add('has-art');
      $('#spotifyBar').style.setProperty('--sp-art', `url("${art}")`); $('#spotifyBar').classList.add('has-art');
    } else if (t?.thumbError && spArtTries === 1) pv.log('spotify cover: ' + t.thumbError);
  } catch {} finally { spArtBusy = false; }
}
const spClock = (t) => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
function spPos() {
  if (!spMedia) return 0;
  let p = spMedia.pos || 0;
  if (spMedia.playing && spMedia.updated) p += (Date.now() - spMedia.updated) / 1000;
  return Math.min(p, spMedia.dur || p);
}
function drawPopTime() {
  if (spPop.hidden || !spMedia) return;
  const seek = spPop.querySelector('.spp-seek');
  const dur = spMedia.dur || 0, pos = spPos();
  seek.max = Math.max(1, dur);
  if (!spDragging) seek.value = pos;
  seek.style.setProperty('--p', (dur ? (Number(seek.value) / dur) * 100 : 0) + '%');
  spPop.querySelector('.spp-cur').textContent = spClock(spDragging ? seek.value : pos);
  spPop.querySelector('.spp-dur').textContent = spClock(dur);
}
async function refreshPop() {
  let r;
  try { r = await pv.mediaNow(false); } catch { r = null; }
  if (!r || !r.ok || r.none) {
    spMedia = null;
    spPop.classList.add('empty');
    spPop.querySelector('.spp-title').textContent = spState.running ? 'ما فيه شي شغّال' : musicNow() ? `${musicNow().name} مقفل` : 'الموسيقى';
    spPop.querySelector('.spp-artist').textContent = spState.running ? 'شغّل أغنية' : 'اضغط الشعار عشان تفتحه';
    spPop.querySelector('.spp-album').textContent = '';
    return;
  }
  spPop.classList.remove('empty'); // (the bar may have met this song first: the names are written every time)
  spPop.querySelector('.spp-title').textContent = r.title || ''; spPop.querySelector('.spp-artist').textContent = r.artist || ''; spPop.querySelector('.spp-album').textContent = r.album && r.album !== r.title ? r.album : '';
  const key = `${r.title}|${r.artist}`;
  if (key !== spMediaKey) {
    spMediaKey = key;
    spPop.querySelector('.spp-art img').removeAttribute('src'); spPop.classList.remove('has-art');
    spArtTries = 0;
  }
  if (!spPop.classList.contains('has-art') && !spArtBusy && spArtTries < 4) loadSpArt();
  spMedia = r;
  spPop.classList.toggle('playing', !!r.playing);
  drawPopTime();
}
// the same card under the small song button on the other pages
function popAt(el) { const pill = el?.id === 'tnPill', bar = document.querySelector('.topbar'); if (pill) { const r = el.getBoundingClientRect(), b = bar.getBoundingClientRect(); if (spPop.parentElement !== bar) bar.appendChild(spPop); spPop.classList.add('pill'); spPop.style.left = Math.max(12, Math.min(innerWidth - 342, r.left + r.width / 2 - 165)) - b.left + 'px'; spPop.style.top = r.bottom - b.top + 10 + 'px'; } else { if (spPop.parentElement !== $('#spotifyBar')) $('#spotifyBar').appendChild(spPop); spPop.classList.remove('pill'); spPop.style.left = spPop.style.top = ''; } }
function openPop(e) {
  clearTimeout(spPopTimer);
  if (currentPageId === 'music' || document.querySelector('#tnPanel.show')) return; // the music itself is on screen
  if (!spPop.hidden) return;
  popAt(e?.currentTarget); spPop.dir = data.settings.lang === 'en' ? 'ltr' : 'rtl'; spPop.hidden = false; window.spPopSync();
  requestAnimationFrame(() => spPop.classList.add('show'));
  drawSpLists();
  refreshPop();
  clearInterval(spPopPoll);
  spPopPoll = setInterval(() => { refreshPop(); }, 2000);
  spPop._tick = setInterval(drawPopTime, 250);
}
function closePop(now) {
  clearTimeout(spPopTimer);
  spPopTimer = setTimeout(() => {
    spPop.classList.remove('show');
    clearInterval(spPopPoll); clearInterval(spPop._tick);
    setTimeout(() => { if (!spPop.classList.contains('show')) spPop.hidden = true; }, 180);
  }, now ? 0 : 350);
}
window.spPopOpen = openPop; window.spPopClose = closePop;
$('#spotifyBar').addEventListener('mouseenter', openPop);
$('#spotifyBar').addEventListener('mouseleave', () => { if (!spDragging) closePop(); });
spPop.addEventListener('mouseenter', () => clearTimeout(spPopTimer)); spPop.addEventListener('mouseleave', () => { if (!spDragging && spPop.classList.contains('pill')) closePop(); });
// the mouse can leave without a mouseleave (window hidden, another app in front): the popup (and its Spotify polling) doesn't stay stuck open
window.addEventListener('blur', () => { if (!spDragging) closePop(true); });
document.documentElement.addEventListener('mouseleave', () => { if (!spDragging) closePop(); });
spPop.addEventListener('click', (e) => e.stopPropagation());
{
  const seek = spPop.querySelector('.spp-seek');
  seek.addEventListener('pointerdown', () => { spDragging = true; });
  seek.addEventListener('input', drawPopTime);
  seek.addEventListener('change', async () => {
    const sec = Number(seek.value);
    spDragging = false;
    if (spMedia) { spMedia.pos = sec; spMedia.updated = Date.now(); }
    drawPopTime();
    await pv.mediaSeek(sec);
    setTimeout(refreshPop, 500);
  });
  window.addEventListener('pointerup', () => { if (spDragging) setTimeout(() => { spDragging = false; if (!$('#spotifyBar').matches(':hover')) closePop(); }, 50); });
}
// our own player: everything it can do, right here (window.Tunes.bar says how things stand)
window.spPopSync = () => {
  const s = window.Tunes?.on() ? window.Tunes.bar() : null; spPop.classList.toggle('tunes', !!s); if (!s || spPop.hidden) return; spPop.classList.toggle('playing', s.on);
  const T = (k) => spPop.querySelector(`[data-tn="${k}"]`); T('shuffle').classList.toggle('on', s.shuffle); T('repeat').classList.toggle('on', !!s.rep); T('repeat').classList.toggle('one', s.rep === 'one'); T('likenow').classList.toggle('on', s.liked); T('fx').classList.toggle('on', s.fx); T('tools').classList.toggle('on', s.tools);
  const v = spPop.querySelector('.spp-vol'); if (document.activeElement !== v || !v.matches(':active')) v.value = s.vol; v.style.setProperty('--p', v.value + '%'); const n = spPop.querySelector('.spp-next'); n.textContent = s.next ? `بعدها: ${s.next}` : ''; n.hidden = !s.next;
};
spPop.querySelectorAll('[data-tn]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); window.Tunes?.act(b.dataset.tn, e); window.spPopSync(); }; });
spPop.querySelector('.spp-vol').oninput = (e) => { window.Tunes?.setVol(Number(e.target.value)); e.target.style.setProperty('--p', e.target.value + '%'); };
spPop.querySelectorAll('.spp-ctrl [data-k]').forEach((b) => {
  b.onclick = async (e) => { e.stopPropagation(); await spKey(b.dataset.k); spMediaKey = ''; setTimeout(refreshPop, 600); setTimeout(refreshPop, 1500); };
});

drawSpotify();
setInterval(() => { if (!window.SB_PAUSED?.() && !document.hidden) pollSpotify(); }, 60000);
setInterval(() => { const m = musicNow(); if (m && m.id !== 'spotify' && !window.SB_PAUSED?.() && !document.hidden && (m.kind === 'web' ? musWv : spState.running || currentPageId === 'music')) pollSpotify(); }, 4000);
setTimeout(() => { musTell(); drawSpotify(); }, 1200);
window.addEventListener('focus', pollSpotify);
setTimeout(pollSpotify, 1500);

// ---------- Settings ----------
function openSettings(tab = 'general') {
  drawBgNow();
  $('#setAutostart').checked = !!data.settings.autostart;
  document.querySelectorAll('#settings .tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
  const pane = $('#settings .set-pane'); if (pane && pane.dataset.tab !== tab) { pane.dataset.tab = tab; pane.scrollTop = 0; }
  for (const [t, id] of [['general', 'setGeneral'], ['controls', 'setControls'], ['moods', 'setMoods'], ['look', 'setLook'], ['keys', 'setKeys'], ['plugins', 'setPlugins'], ['advanced', 'setAdvanced'], ['phone', 'setPhone']]) $('#' + id).hidden = tab !== t;
  if (tab === 'phone') drawRemote();
  if (tab === 'keys') keysStatus();
  if (tab === 'plugins') drawPlugins();
  if (tab === 'advanced') { $('#advBraveAll').checked = !!data.settings.braveAll; pv.drivesList?.().then((ds) => { const sel = $('#advDrive'); if (!sel || !ds) return; sel.innerHTML = '<option value="">اسألني كل مرة</option>' + ds.map((x) => `<option value="${esc(x.root)}">${esc(x.root)} — فاضي ${(x.free / 1073741824).toFixed(0)} GB</option>`).join(''); sel.value = data.settings.installDrive || ''; }); drawDevice(); $('#advSongKey').textContent = SongKey.name(); $('#advSongPeek').checked = data.settings.songPeek !== false; $('#advOnClose').value = data.settings.onClose || ''; $('#advLite').checked = !!data.settings.lite; $('#advTorGame').value = data.settings.torGame || ''; drawTurbo(); $('#advReduceFx').checked = !!data.settings.noBlur; $('#advAutoNext').checked = data.settings.autoNext !== false; $('#advSpWeb').checked = !!data.settings.spWeb; $('#advYtKey').value = data.settings.ytKey || ''; $('#advYtHint').textContent = data.settings.ytKey ? '✓ البحث واستيراد القوائم شغّال' : 'بدونه تقدر بس تلصق روابط يوتيوب. للبحث: فعّل YouTube Data API v3 في console.cloud.google.com وانسخ المفتاح.'; if ($('#advDiscordId')) { $('#advDiscordId').value = data.settings.discordId || ''; $('#advDcSong').checked = dcOn('dcSong') && !!dcId(); $('#advDcGame').checked = dcOn('dcGame') && !!dcId(); if (DISCORD_APP) $('#advDiscordId').closest('label').hidden = $('#advDiscordHint').hidden = true; } }
  $('#setLang').value = data.settings.lang || 'ar';
  if (tab === 'moods') window.renderMoodSettings?.($('#setMoods'));
  if (tab === 'controls') window.renderControlSettings?.($('#setControls'));
  $('#setArtStrong').checked = !!data.settings.artStrong;
  $('#setEmoji').checked = !!data.settings.phoneEmoji;
  $('#setName').value = data.user?.name || '';
  $('#setBright').value = Math.round((data.settings.brightness ?? 1) * 100);
  $('#setAfk').checked = data.settings.afk !== false;
  if (!$('#settings').open) $('#settings').showModal();
}
$('#settingsClose').onclick = () => $('#settings').close();
$('#setAutostart').onchange = async () => { data.settings.autostart = $('#setAutostart').checked; save(); const on = await pv.autostart(data.settings.autostart); autostartSaid(on, true); };
function autostartSaid(on, loud) {
  if (on === 'blocked') { toast(`⚠️ ويندوز موقف تشغيله مع الجهاز: فعّله من إعدادات ويندوز ← Startup ← Silver Bullet${loud ? ' (فتحتها لك)' : ''}`, 8000); if (loud) pv.startupSettings?.(); return; }
  if (loud) toast(on ? 'Silver Bullet بيشتغل مع ويندوز' : 'ما راح يشتغل مع ويندوز');
}
// every start: point Windows at where the app is now (after an update or a move), and check Windows didn't switch it off
setTimeout(async () => { if (inElectron && data.settings.autostart) autostartSaid(await pv.autostart(true).catch(() => true), false); }, 20000);
document.querySelectorAll('#settings .tab').forEach((t) => t.onclick = () => { openSettings(t.dataset.tab); t.blur(); $('#settings .set-pane')?.scrollTo(0, 0); });
// "phone-style emoji": colour emoji drawn like on phones (Google's Noto, free to use) instead of Windows' flat ones
function applyEmoji() {
  if (!data || !data.settings) return; // startup: the 300ms timer can fire before data loads — it re-runs once data is ready
  const on = !!data.settings.phoneEmoji, b = document.body;
  b.style.removeProperty('--font'); b.style.removeProperty('--title-font');
  if (!on) return;
  if (!document.getElementById('notoEmoji')) { const l = document.createElement('link'); l.id = 'notoEmoji'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap'; document.head.appendChild(l); }
  const cs = getComputedStyle(b);
  for (const v of ['--font', '--title-font']) {
    const f = cs.getPropertyValue(v).trim(); if (!f) continue;
    const parts = f.split(',').filter((x) => !/Noto Color Emoji/.test(x));
    parts.splice(Math.max(1, parts.length - 1), 0, " 'Noto Color Emoji'"); // last before the generic one: the emoji font has its own very wide digits and spaces, and those must never be used
    b.style.setProperty(v, parts.join(','));
  }
}
setTimeout(applyEmoji, 300);
$('#advDrive') && ($('#advDrive').onchange = () => { const v = $('#advDrive').value; if (v) data.settings.installDrive = v; else delete data.settings.installDrive; save(); });
$('#setEmoji').onchange = () => { data.settings.phoneEmoji = $('#setEmoji').checked; save(); applyEmoji(); };
$('#setArtStrong').onchange = () => { data.settings.artStrong = $('#setArtStrong').checked; save(); document.body.classList.toggle('art-strong', data.settings.artStrong); };
$('#setName').onchange = () => { data.user = { ...(data.user || {}), name: $('#setName').value.trim() }; save(); if (!currentPageId) $('#title').textContent = greeting(); };
$('#setBright').oninput = () => { data.settings.brightness = Number($('#setBright').value) / 100; save(); window.SB?.applyLook(); };
$('#setAfk').onchange = () => { data.settings.afk = $('#setAfk').checked; save(); };
$('#setBgPick').onclick = async () => { const f = await pv.pickFile('media'); if (f) { data.settings.customBg = f; save(); window.SB?.applyLook(); drawBgNow(); toast('صارت خلفيتك'); } };
$('#setAccounts') && ($('#setAccounts').onclick = () => openAccounts());
$('#setBgDesk').onclick = async () => { const r = await pv.bgDesktop?.().catch(() => null); if (!r?.file) return toast(r?.error || 'ما قدرت'); data.settings.customBg = r.file; save(); window.SB?.applyLook(); drawBgNow(); toast('🖥 صارت خلفية سطح المكتب'); };
$('#setBgWE').onclick = async () => {
  const r = await pv.bgWallpaperEngine?.().catch(() => null);
  if (!r || r.error) return toast(r?.error || 'ما قدرت أدوّر');
  if (!r.list.length) return toast('ما لقيت خلفيات Wallpaper Engine على الجهاز');
  const d = document.createElement('dialog'); d.className = 'we-pick';
  d.innerHTML = `<h3 style="margin:0 0 4px">🖼 خلفياتك في Wallpaper Engine</h3><p class="hint" style="margin:0 0 12px">الفيديو والويب تشتغل هنا. خلفيات "Scene" تشتغل بس داخل Wallpaper Engine نفسه.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;max-height:60vh;overflow:auto;padding:2px">${r.list.map((w, n) => `<button type="button" class="we-item" data-n="${n}" ${w.ok ? '' : 'disabled'} style="display:grid;gap:6px;padding:6px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);text-align:start;cursor:${w.ok ? 'pointer' : 'not-allowed'};opacity:${w.ok ? 1 : .45};color:inherit">
      <span style="aspect-ratio:16/9;border-radius:6px;background:#111 center/cover no-repeat url('${esc(toImageUrl(w.preview))}')"></span><b dir="auto" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(w.title)}</b><small style="opacity:.6">${w.type === 'video' ? 'فيديو' : w.type === 'web' ? 'ويب' : w.type === 'scene' ? 'Scene (ما يشتغل هنا)' : esc(w.type)}</small></button>`).join('')}</div>
    <div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="btn ghost" data-close>إغلاق</button></div>`;
  document.body.appendChild(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.querySelector('[data-close]').onclick = () => d.close();
  d.querySelectorAll('.we-item').forEach((b) => b.onclick = () => { const w = r.list[+b.dataset.n]; if (!w?.ok) return; data.settings.customBg = w.file; save(); window.SB?.applyLook(); drawBgNow(); d.close(); toast('🖼 صارت خلفيتك: ' + w.title); });
};
const bgOff = () => { if (!data.settings.customBg) return toast('ما فيه خلفية من عندك، هذي رسمة الثيم نفسه'); const was = data.settings.customBg; delete data.settings.customBg; save(); window.SB?.applyLook(); drawBgNow(); toast('شلت الخلفية ورجعت رسمة الثيم', 6000, { label: 'تراجع', run: () => { data.settings.customBg = was; save(); window.SB?.applyLook(); drawBgNow(); } }); };
function drawBgNow() { // what's behind the app now, and the button that takes it off (in the settings and in the themes window)
  const f = data?.settings?.customBg || '';
  const n = $('#bgNow'); if (n) n.textContent = !f ? 'رسمة الثيم' : /431960|wallpaper_engine/i.test(f) ? 'من Wallpaper Engine' : /desktop-wallpaper-/.test(f) ? 'خلفية سطح المكتب' : 'من جهازك';
  for (const id of ['#setBgClear', '#setBgOff']) { const b = $(id); if (b) b.hidden = !f; }
}
$('#setBgClear').onclick = bgOff; $('#setBgOff').onclick = bgOff; $('#setBgChange').onclick = () => { $('#settings').close(); openThemePicker(); };
// ---- Ctrl + wheel (or Ctrl and + / - / 0): the size of everything, with a small tag that says how big ----
let zoomAcc = 0;
window.addEventListener('wheel', (e) => { if (!e.ctrlKey || !pv.zoomBy) return; e.preventDefault(); zoomAcc += e.deltaY; if (Math.abs(zoomAcc) >= 50) { pv.zoomBy(-zoomAcc); zoomAcc = 0; } }, { passive: false, capture: true });
pv.onZoom?.((pct, site) => {
  let b = $('#zoomTag'); if (!b) { b = document.createElement('div'); b.id = 'zoomTag'; document.body.append(b); b.onclick = () => { pv.zoomReset(); }; }
  b.innerHTML = `<b>${pct}%</b>${pct !== 100 && !site ? '<button type="button" class="btn ghost sm">رجّعه 100%</button>' : ''}`;
  b.classList.add('show'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 1800);
});
// ---- your look: avatar top-right ----
function drawAvatar() { const b = $('#avatarBtn'); const a = data.settings?.avatar; b.hidden = !a; if (a) { const im = b.querySelector('img'); im.onerror = () => { b.hidden = true; }; im.src = toImageUrl(a); } } // the picture was deleted or moved: no broken icon
$('#setAvatarPick').onclick = async () => { const f = await pv.pickFile('image'); if (f) { data.settings.avatar = f; save(); drawAvatar(); toast('حطيت صورتك'); } };
$('#setAvatarClear').onclick = () => { delete data.settings.avatar; save(); drawAvatar(); };
$('#avatarBtn').onclick = () => openSettings('look');
// ---- keys & BIOS: drop them here, they go where every emulator looks ----
async function keysStatus() {
  const r = await pv.biosStatus?.().catch(() => null);
  const row = (ok, t) => `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${t}</span>`;
  const fw = (id, v, none) => { $(id + 'S').textContent = v == null ? `(${none} مو مثبت)` : v ? `✓ مركّب${v === true ? '' : ' ' + v}` : ''; $(id).hidden = v == null || !!v; };
  if (r) { fw('#fwPs3', r.ps3, 'RPCS3'); fw('#fwVita', r.vita, 'Vita3K'); }
  $('#keysStatus').innerHTML = r ? [row(r.switchKeys, 'مفاتيح السويتش'), row(r.switchFw, 'فيرموير السويتش'), row(r.ps2, 'بايوس PS2'), row(r.ps1, 'بايوس PS1')].join('') : '<span class="no">يشتغل داخل البرنامج</span>';
}
async function sonyFw(which) {
  const b = $(which === 'ps3' ? '#fwPs3' : '#fwVita'), was = b.textContent; b.disabled = true; b.textContent = 'أبدأ…';
  const r = await pv.sonyFw(which).catch(() => ({ ok: false, msg: 'ما ضبطت، جرّب مرة ثانية' }));
  b.disabled = false; b.textContent = was; toast(r.msg, 5000); keysStatus(); pv.log('sony firmware ' + which + ' ' + JSON.stringify(r)); return r;
}
$('#fwPs3').onclick = () => sonyFw('ps3'); $('#fwVita').onclick = () => sonyFw('vita');
pv.onSonyFw?.((m) => { const b = $(m.which === 'ps3' ? '#fwPs3' : '#fwVita'), n = m.of > 1 ? ` (${m.n} من ${m.of})` : ''; b.textContent = m.step === 'down' ? `أنزّل ${m.pct}%${n}` : `أركّب${n}…`; });
async function addKeys(files) {
  if (!files.length) return;
  $('#keysStatus').innerHTML = '<span>أرتّبها<span class="dots"></span></span>';
  const r = await pv.biosAdd(files);
  if (r.bad?.length) toast(`⚠️ ${r.bad[0]}: مو بايوس كامل. بايوس PS1 حجمه ٥١٢ كيلو، وPS2 أربعة ميقا`, 8000);
  else toast(r.got?.length ? `🔑 ضفت ${cnt(r.got.length, 'ملف')} وحطيتها في مكانها` : 'ما قدرت أضيفها');
  setTimeout(keysStatus, 1500);
}
{
  const dz = $('#keysDrop');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); dz.classList.remove('over'); addKeys([...e.dataTransfer.files].map((f) => pv.pathForFile?.(f) || f.path).filter(Boolean)); });
  $('#keysPick').onclick = async () => { const f = await pv.pickFile('file'); if (f) addKeys([f]); };
  $('#keysOpen').onclick = () => pv.romsFolder('bios');
}
// ---- plugins: optional extras, switch off what you don't need (lighter app) ----
const PLUGINS = [
  ['scenes', '🌄', 'مناظر الثيمات', 'الرسمة اللي خلف الصفحات'],
  ['party', '👥', 'تابع معي', 'زر المتابعة مع غيرك في صفحة المشاهدة'],
  ['battery', '🔋', 'شحن اليد والسماعة', 'يعرض نسبة الشحن فوق، وينبهك إذا قرب يخلص'],
];
const plugOn = (k) => (data.settings.plugins || {})[k] !== false;
function applyPlugins() {
  document.body.classList.toggle('no-scenes', !plugOn('scenes'));
  document.body.classList.toggle('no-party', !plugOn('party'));
  document.body.classList.toggle('lite', !!data.settings.lite);
  document.body.classList.toggle('no-blur', !!data.settings.noBlur);
  window.Pad?.redraw?.();
}
// ---------- Self test: walk through every screen and the read-only parts of the PC side; anything that breaks goes in the log ----------
async function selfTest() {
  const errs = []; const t0 = Date.now();
  const onErr = (e) => errs.push(String(e.message || e.reason?.message || e.reason || e));
  window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const step = async (name, fn) => { const n = errs.length; const s0 = performance.now(); try { await fn(); } catch (e) { errs.push(String(e?.message || e)); } await wait(250); const ms = Math.round(performance.now() - s0 - 250); if (errs.length > n) pv.log(`selftest ✗ ${name}: ${errs.slice(n).join(' | ')}`); else if (ms > 800) pv.log(`selftest slow ${name}: ${ms}ms`); };
  const closeAll = () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); window.closeDetail?.(); closeDrawer(); try { if (!$('#webWrap').hidden) closeWeb(); } catch {} };
  for (const p of data.pages) {
    await step('page ' + p.id, () => goPage(p.id));
    await step('detail ' + p.id, () => { const t = document.querySelector('#view .tile[data-item]'); if (t) openDetail(findItem(t.dataset.item).item); });
    closeAll();
  }
  await step('home', () => goHome());
  await step('settings', () => openSettings());
  for (const t of ['general', 'controls', 'moods', 'look', 'keys', 'plugins', 'advanced', 'phone']) await step('settings tab ' + t, () => openSettings(t));
  closeAll();
  for (const [n, fn] of [['logs', () => openLogs('ev')], ['ratings', () => window.SB?.openRatings('tiers')], ['help', () => window.Help?.open()], ['themes', () => openThemePicker()], ['pad', () => window.openPadCenter?.()], ['drawer', () => openDrawer()], ['spotify pop', () => window.spPopOpen?.()]]) { await step(n, fn); closeAll(); }
  const ipc = [['emuCatalog'], ['romsList'], ['btBattery'], ['sysScan'], ['spotifyNow'], ['logsGet'], ['seriesScan', page('watch')?.folders || []], ['torList'], ['remoteGet'], ['modsPaths']];
  for (const [f, ...a] of ipc) if (pv[f]) await step('pc ' + f, () => pv[f](...a));
  await step('paths', () => checkPaths());
  goHome();
  window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onErr);
  pv.log(`selftest done in ${Math.round((Date.now() - t0) / 1000)}s: ${errs.length} problems`);
}

// ---------- Saved paths that no longer exist: pictures get fetched again, missing games are written in the log ----------
async function checkPaths() {
  const items = allItems().map((i) => ({ id: i.id, target: i.target, args: i.args, image: i.image, hero: i.hero, icon: i.icon, rom: i.rom }));
  const res = await pv.pathsCheck?.(items).catch(() => null);
  if (!res) return;
  let pics = 0; const gone = [];
  for (const r of res) {
    const it = allItems().find((i) => i.id === r.id); if (!it) continue;
    for (const k of ['image', 'hero', 'icon']) if (r.bad.includes(k)) { it[k] = ''; delete it.artTried; pics++; }
    if (r.bad.includes('target') || r.bad.includes('rom') || r.bad.includes('arg')) gone.push(it);
  }
  // a Retro game deleted from inside Retro itself: nothing of it is left here, so it goes down to "مكتبتي" by itself
  for (const it of gone.filter(isRetroGame)) { const r = await pv.keepInfo?.(keepAsk(it)).catch(() => ({ ok: true })); if (!r || r.ok || r.msg) continue; gone.splice(gone.indexOf(it), 1); toLibrary(it); pics++; pv.log(`retro: ${it.name} was deleted from Retro, down to the library`); }
  if (pics) { save(); render(); }
  for (const it of gone) pv.log(`path missing: ${it.name} → ${it.rom || it.target}`);
  pv.log(`paths checked: ${items.length} items, ${pics} pictures to fetch again, ${gone.length} games/apps not on disk`);
  const was = JSON.stringify(data.missing || []);
  data.missing = gone.map((i) => i.id);
  setTimeout(offerCleanup, 4000);
  if (JSON.stringify(data.missing) !== was) { save(); render(); }
}
// once a week: games/apps whose files are gone get offered for tidying (nothing is removed without a yes)
function offerCleanup() {
  const gone = (data.missing || []).map((id) => findItem(id)?.item).filter(Boolean);
  if (!gone.length || Date.now() - (data.cleanAskAt || 0) < 7 * 864e5 || document.getElementById('cleanCard')) return;
  const c = document.createElement('div'); c.id = 'cleanCard';
  const names = gone.slice(0, 4).map((i) => esc(i.name)).join('، ') + (gone.length > 4 ? ` و${gone.length - 4} غيرها` : '');
  c.innerHTML = `<b>🧹 ${gone.length === 1 ? 'شي واحد ما لقيت ملفه' : `${cnt(gone.length, 'شي')} ما لقيت ملفاتها`}</b><small>${names}</small><div class="cc-row"><button class="btn primary sm" id="ccYes">شيلها</button><button class="btn ghost sm" id="ccNo">خلها</button></div>`;
  document.body.appendChild(c); requestAnimationFrame(() => c.classList.add('show'));
  const done = () => { data.cleanAskAt = Date.now(); save(); c.classList.remove('show'); setTimeout(() => c.remove(), 400); };
  c.querySelector('#ccYes').onclick = () => { deleteItems(gone); data.missing = []; done(); render(); toast(`🧹 شلت ${gone.length}`); };
  c.querySelector('#ccNo').onclick = done;
}

// ---------- This PC: look at it once, then set the app up to fit it (not every PC is like the one it was made on) ----------
const KIND_ICON = { audio: '🎧', pad: '🎮', mouse: '🖱', keyboard: '⌨', receiver: '📡', phone: '📱', other: '📶' };
async function deviceScan(fresh) {
  const d = await pv.sysScan?.(fresh).catch(() => null);
  if (!d) return null;
  data.device = { ...d, at: undefined };
  window.Pad?.setWireless?.(d.wireless || []);
  let gpu = (d.gpus || []).map((g) => g.name).join(' + ');
  const strongGpu = /nvidia|geforce|rtx|gtx|radeon rx|arc a/i.test(gpu);
  let mics = 1;
  if (!data.settings.deviceTuned) {
    try { mics = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'audioinput').length; } catch {}
    // first look at this PC: pick the settings that suit it, and say what was found
    const did = [];
    const weak = (d.ramGB && d.ramGB <= 8) || (d.cores && d.cores <= 4) || (!strongGpu && !navigator.gpu);
    if (weak) { data.settings.lite = true; data.settings.noBlur = true; did.push('وضع خفيف'); }
    if (d.laptop && !weak) { data.settings.noBlur = true; did.push('أخف على البطارية'); }
    if (weak) (data.settings.plugins ||= {}).scenes = false;
    data.settings.deviceTuned = Date.now();
    save(); applyPlugins();
    const wl = (d.wireless || []).map((w) => KIND_ICON[w.kind] + ' ' + w.name);
    toast(`🖥 عرفت جهازك: ${d.ramGB || '?'}GB رام${gpu ? ' • ' + gpu : ''}${wl.length ? ' • ' + wl.length + ' جهاز لاسلكي' : ''}${did.length ? ' — ضبطته: ' + did.join('، ') : ''}`, 9000);
    pv.log(`device tuned: ${did.join(', ') || 'nothing to change'}; wireless: ${wl.join(', ') || 'none'}; mics ${mics}`);
  }
  drawDevice();
  return d;
}
// which controller is plugged in: PlayStation, Xbox, Nintendo or other (the button names on screen follow it)
function padBrand(id) { return /054c|playstation|dualsense|dualshock|wireless controller/i.test(id) ? 'sony' : /045e|xbox|xinput/i.test(id) ? 'xbox' : /057e|pro controller|joy-?con|nintendo/i.test(id) ? 'nintendo' : 'other'; }
function padSeen() {
  const p = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  const name = { sony: 'بلايستيشن', xbox: 'إكس بوكس', nintendo: 'نينتندو', other: 'يد عامة' };
  if (p.length) return p.map((x) => `${name[padBrand(x.id)]} — ${x.id.replace(/\(.*?\)/g, '').trim()}`).join(' • ');
  return data.settings.padBrand ? `${name[data.settings.padBrand]} (آخر مرة)` : 'حرّك اليد عشان أعرفها';
}
window.addEventListener('gamepadconnected', (e) => {
  const b = padBrand(e.gamepad.id);
  document.body.dataset.pad = b;
  if (data?.settings && data.settings.padBrand !== b) { data.settings.padBrand = b; save(); pv.log(`controller: ${b} (${e.gamepad.id})`); }
});
setTimeout(() => { if (data?.settings?.padBrand) document.body.dataset.pad = data.settings.padBrand; }, 1500);
function drawDevice() {
  const box = $('#advDevice'); if (!box) return;
  const d = data.device;
  if (!d) { box.innerHTML = `<div class="set-row"><span>🖥 جهازي</span><button type="button" class="btn ghost sm" id="advScan">🔍 افحص جهازي</button></div>`; }
  else box.innerHTML = `<div class="set-row"><span>🖥 جهازي</span><button type="button" class="btn ghost sm" id="advScan">🔍 افحص من جديد</button></div>
    <div class="dev-grid">
      <span>المعالج</span><b dir="auto">${esc(d.cpu || '—')}${d.cores ? ` (${d.cores})` : ''}</b>
      <span>الرام</span><b>${d.ramGB || '—'} GB</b>
      <span>كرت الشاشة</span><b dir="auto">${esc((d.gpus || []).map((g) => g.name).join(' + ') || '—')}</b>
      <span>النوع</span><b>${d.laptop ? 'لابتوب' : 'كمبيوتر مكتبي'} • ${d.wifi ? 'واي فاي ✓' : 'بدون واي فاي'} • ${d.bluetooth ? 'بلوتوث ✓' : 'بدون بلوتوث'}</b>
      <span>اللاسلكي</span><b dir="auto">${(d.wireless || []).map((w) => `<i class="dev-w">${KIND_ICON[w.kind] || '📶'} ${esc(w.name)}</i>`).join('') || 'ما لقيت شي متصل'}</b>
      <span>الكيبورد</span><b dir="auto">${esc((d.keyboards || []).join(' • ') || 'كيبورد عادي')}</b>
      <span>الماوس</span><b dir="auto">${esc((d.mice || []).join(' • ') || 'ماوس عادي')}</b>
      <span>يد التحكم</span><b dir="auto">${esc(padSeen())}</b>
    </div>`;
  box.querySelector('#advScan').onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = '⏳ أفحص…';
    const r = await deviceScan(true);
    if (!r) toast('ما قدرت أفحص الجهاز'); else toast('✓ فحصت جهازك');
    drawDevice();
  };
}

function drawPlugins() {
  $('#pluginList').innerHTML = PLUGINS.map(([k, i, t, d]) => `<label class="plug"><span class="pi">${i}</span><span class="pt"><b>${t}</b><small>${d}</small></span><input type="checkbox" data-plug="${k}" ${(k === 'wake' ? !!data.settings.wakeOn : plugOn(k)) ? 'checked' : ''}></label>`).join('');
  $('#pluginList').querySelectorAll('[data-plug]').forEach((c) => c.onchange = () => {
    const k = c.dataset.plug;
    (data.settings.plugins ||= {})[k] = c.checked; save(); applyPlugins();
    toast(c.checked ? 'تشغّلت' : 'طفّيتها');
  });
}
// ---- advanced ----
$('#advAutoNext').onchange = () => { data.settings.autoNext = $('#advAutoNext').checked; save(); };
$('#advYtKey').onchange = () => { data.settings.ytKey = $('#advYtKey').value.trim(); save(); pv.remoteYtKey?.(data.settings.ytKey); $('#advYtHint').textContent = data.settings.ytKey ? '✓ انحفظ المفتاح' : 'انشال المفتاح'; pushRemote(); };
$('#advDiscordId') && ($('#advDiscordId').onchange = () => { data.settings.discordId = $('#advDiscordId').value.replace(/\D/g, ''); save(); $('#advDiscordHint').textContent = data.settings.discordId ? '✓ انحفظ' : 'انشال'; window.dcSong(true); });
for (const [id, k] of [['advDcSong', 'dcSong'], ['advDcGame', 'dcGame']]) $('#' + id).onchange = (e) => { data.settings[k] = e.target.checked; save(); if (k === 'dcSong') window.dcSong(true); else if (!e.target.checked) dcGame(null); else if (dcItem) dcGame(dcItem); if (e.target.checked && !dcId()) toast('حط معرّف تطبيق ديسكورد تحت أول'); };
// ---------- Discord: people see what you listen to and what you play (each one on or off; off until you ask for it) ----------
const DISCORD_APP = '1586472298603487284'; // the app's own id (a public number), so nobody has to make one
function dcId() { return data?.settings?.discordId || DISCORD_APP; }
const dcOn = (k) => (data?.settings?.[k] ?? !!data?.settings?.discordId);
// everybody has it, and everybody is asked once, when Discord is open: it's their profile. No answer = off; it's in the settings
// a window that waits for an answer (it used to be a message that went by in seconds: whoever missed it never had Discord at all)
async function dcAsk() {
  const S = data?.settings; if (!S || S.dcAsked2 || S.dcSong != null || S.dcGame != null || S.discordId || dcAsk.on || window.SB_PAUSED?.() || document.hidden || document.querySelector('dialog[open]') || !$('#webWrap').hidden || !(await pv.discordHere?.())) return; dcAsk.on = true;
  const d = document.createElement('dialog'); d.className = 'tn-ask'; d.innerHTML = `<h2>يطلع في ديسكورد؟</h2><p class="hint">أصحابك في ديسكورد يشوفون الأغنية اللي تسمعها واللعبة اللي تلعبها، ومنها ألعاب المحاكيات. تقدر تطفيها متى ما تبي من الإعدادات ← متقدم.</p><div class="actions"><button type="button" class="btn ghost" data-n>لا</button><button type="button" class="btn primary" data-y>إيه، شغّلها</button></div>`;
  document.body.append(d); d.addEventListener('close', () => { dcAsk.on = false; d.remove(); }); const end = (v) => { S.dcAsked2 = 1; S.dcSong = S.dcGame = v; save(); d.close(); if (v) { window.dcSong(true); if (dcItem) dcGame(dcItem); toast('تمام. لو ما طلع لأصحابك، شغّل Share my activity في ديسكورد: الإعدادات ← Activity Privacy', 15000); } }; d.querySelector('[data-y]').onclick = () => end(true); d.querySelector('[data-n]').onclick = () => end(false); d.showModal();
}
if (inElectron) { setTimeout(dcAsk, 25000); setInterval(dcAsk, 90000); }
let dcItem = null;
const dcPic = (i) => { const id = (/^steam:\/\/(?:rungameid|run|launch)\/(\d+)/.exec(i.target || '') || [])[1]; return [i.image, i.hero, i.cover, id && `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_600x900.jpg`].find((x) => /^https:\/\//.test(x || '')) || ''; };
// a launcher (RecompLauncher…) isn't the game: nothing shows until the game it opens comes in front, then the game's own name does
const dcExe = (i) => (isDrivePath(i?.target) ? i.target.toLowerCase().split(/[\\/]/).pop().replace(/\.exe$/, '') : ''), dcLauncher = (i) => !i?.rom && /launcher/i.test(dcExe(i));
const dcFind = (exe) => { const e = String(exe || '').toLowerCase().replace(/\.exe$/, ''); return e && [...(page('games')?.items || []), ...(page('emu')?.items || [])].find((x) => dcExe(x) === e); };
const dcTell = (item) => pv.discordGame?.(dcId(), item && dcOn('dcGame') ? { t: item.name, th: dcPic(item), on: item.rom ? PLATFORMS[item.console]?.label || item.platformLabel || '' : '', at: Date.now() } : null);
let dcIn = null; // the game that the launcher opened
function dcGame(item) { if (!dcId() || (!item && !dcItem)) return; if (!item || item !== dcItem) dcIn = null; dcItem = item || null; dcTell(dcLauncher(item) ? dcIn : item); }
pv.onGameFront?.((exe, full) => { if (!dcLauncher(dcItem)) return; const e = String(exe).replace(/\.exe$/i, ''); if (e.toLowerCase() === dcExe(dcItem) || /launcher|setup|install|update|crash/i.test(e)) return;
  const i = dcFind(e) || (full && { name: e.replace(/[-_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b[a-z]/g, (c) => c.toUpperCase()) }); if (!i || dcIn?.name === i.name) return; /* (a program you don't have in the library counts only when it fills the screen) */ dcIn = i; dcTell(i); });
// the game goes from your profile when it closes (not when its launcher does, and not when you only wake the app up with Esc). One you opened
// from outside the app is known by its program's name
pv.onRest?.((m, why) => { if (m) { if (dcItem) return; const i = !/^launch /.test(String(why || '')) && dcFind(why); if (i) dcGame(i); } else if (why !== 'esc held') dcGame(null); });
// ---------- A key of your choice brings the song's small window at the bottom right, from anywhere, for five seconds ----------
const SongKey = {
  get: () => data?.settings?.songKey ?? 'Control+Alt+S', name: (k = SongKey.get()) => (k ? k.replace('Control', 'Ctrl').replace(/\bnum(\d)/, 'Num $1').replace(/\+/g, ' + ') : 'بدون'),
  of(e) { const c = e.code, M = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec', ScrollLock: 'Scrolllock' };
    const k = /^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : /^F\d+$/.test(c) ? c : /^Numpad\d$/.test(c) ? 'num' + c[6] : M[c]; if (!k) return null;
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean); return { k: [...mods, k].join('+'), free: /^(F\d+|num|Insert|Home|End|Page|Scroll)/.test(k) || e.ctrlKey || e.altKey }; },
  // at the start: your key. One you never chose is picked from a few, the first that no other program holds (NVIDIA's overlay keeps Ctrl+Alt+M)
  async first() {
    const S = data.settings; if (S.songKey === '') return; if (S.songKey === 'Control+Alt+M' && !S.songKeyMine) delete S.songKey; const mine = S.songKey != null && !S.songKeyAuto, was = S.songKey;
    for (const k of mine ? [S.songKey] : [...new Set([S.songKey, 'Control+Alt+S', 'Control+Alt+J', 'Control+Alt+K', 'Control+Shift+F9', 'F8'].filter(Boolean))]) if ((await pv.songHotkey?.(k)) !== false) { if (!mine && was !== k) { S.songKey = k; S.songKeyAuto = 1; save(); pv.log?.('song key: ' + k); } return; }
    pv.log?.('song key taken: ' + SongKey.get()); if (S.songKeyTold !== SongKey.get()) { S.songKeyTold = SongKey.get(); save(); setTimeout(() => toast(`زر نافذة الأغنية (${SongKey.name()}) ماخوذ من برنامج ثاني`, 12000, { label: 'غيّره', run: () => SongKey.ask() }), 6000); }
  },
  async set(k) { const ok = await pv.songHotkey?.(k); if (ok === false) { toast('هالزر ماخوذ من برنامج ثاني، جرّب غيره'); pv.songHotkey?.(SongKey.get()); return false; } data.settings.songKey = k; data.settings.songKeyMine = 1; delete data.settings.songKeyAuto; save(); const b = $('#advSongKey'); if (b) b.textContent = SongKey.name(); toast(k ? `اضغط ${SongKey.name()} من أي مكان وتطلع لك` : 'شلت الزر'); return true; },
  ask() {
    const d = document.createElement('dialog'); d.className = 'tn-ask song-key'; d.innerHTML = `<h2>زر نافذة الأغنية</h2><p class="hint">اضغط الزر اللي تبيه الحين (مثلًا F8 أو Ctrl مع حرف). تطلع لك نافذة الأغنية تحت يمين، وتختفي بعد 5 ثواني إذا ما جاها الماوس.</p><b class="sk-now" dir="ltr">${SongKey.name()}</b><div class="actions"><button class="btn ghost" data-n>بدون زر</button><button class="btn ghost" data-x>إلغاء</button></div>`; pv.songHotkey?.('');
    const key = async (e) => { if (e.code === 'Escape' || e.code === 'Tab') return; e.preventDefault(); e.stopImmediatePropagation(); const r = SongKey.of(e); if (!r) return; d.querySelector('.sk-now').textContent = SongKey.name(r.k); if (!r.free) return toast('هذا تستخدمه بالكتابة. اضغطه مع Ctrl أو Alt'); if (await SongKey.set(r.k)) d.close(); };
    window.addEventListener('keydown', key, true); d.addEventListener('close', () => { window.removeEventListener('keydown', key, true); pv.songHotkey?.(SongKey.get()); d.remove(); }); document.body.appendChild(d); d.showModal(); d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-n]').onclick = async () => { await SongKey.set(''); d.close(); };
  },
};
$('#advSongPeek').onchange = (e) => { data.settings.songPeek = e.target.checked; save(); trayTell(); }; $('#advOnClose').onchange = (e) => { data.settings.onClose = e.target.value; save(); trayTell(); };
$('#advSongKey').onclick = () => SongKey.ask(); window.SongKey = SongKey; { const w = setInterval(() => { if (typeof data === 'undefined' || !data?.settings) return; clearInterval(w); SongKey.first(); }, 500); }
// another music program (Spotify, Apple Music…): the small window shows and drives that one instead
{ let t = 0; const send = async () => { const r = await pv.mediaNow(false).catch(() => null), g = getComputedStyle(document.body), v = (n) => g.getPropertyValue(n).trim(); pv.miniState?.({ flash: true, t: r?.title || (musicNow() ? musicNow().name : 'ما فيه شي شغّال'), a: r?.artist || '', th: spArtNow, on: !!r?.playing, pos: r?.pos && r.playing && r.updated ? r.pos + (Date.now() - r.updated) / 1000 : r?.pos || 0, dur: r?.dur || 0, plain: true, rtl: data.settings.lang !== 'en', css: { '--p': v('--panel'), '--t': v('--panel-text'), '--a': v('--accent'), '--at': v('--accent-text') } }); };
  pv.onMini?.((c, v) => { if (window.Tunes?.on()) return; if (c === 'flash') { clearInterval(t); for (const m of [0, 400, 1200]) setTimeout(send, m); t = setInterval(window.keepAwake(send), 1500); } else if (c === 'hidden' || c === 'closed') clearInterval(t); else if (c === 'pp' || c === 'next' || c === 'prev') { spKey(c === 'pp' ? 'playpause' : c); setTimeout(send, 700); } else if (c === 'seek') pv.mediaSeek(Number(v)); else if (c === 'back') openSpotify(); }); }
// another music program (Spotify, Apple Music, Cider…): asked what it's playing now and then, during a game too. The Spotify program counts
// also when you listen with the app's own songs: whichever of the two is playing shows, and the app's own song comes first
let dcOther = null; setInterval(keepAwake(async () => {
  const mine = window.Tunes?.on(), was = !!dcOther; if (!inElectron || !data?.settings || !dcOn('dcSong') || (mine && window.Tunes.state().on)) { dcOther = null; if (was) window.dcSong?.(true); return; }
  const r = await (mine || !musicNow() ? pv.mediaSpotify?.() : pv.mediaNow(false))?.catch(() => null), art = !mine && /^https:/.test(spArtNow || '') ? spArtNow : ''; if (mine && window.Tunes.state().on) return;
  dcOther = r?.playing && r.title ? { on: true, wait: false, ad: false, pos: (r.pos || 0) + (r.pos && r.updated ? (Date.now() - r.updated) / 1000 : 0), dur: r.dur || 0, cur: { t: r.title, a: r.artist || musicNow()?.name || '', th: art, other: 1 } } : null; if (dcOther || was) window.dcSong();
}), 12000);
{ let k = '', t = 0; window.dcSong = (now) => { // called whenever the player changes; Discord hears only about a new song, a jump or a stop
  if (t && !now) return; clearTimeout(t); t = setTimeout(() => { t = 0; // (it's called twice a second: the first call counts, the rest wait for it)
    if (!dcId()) return; const own = window.Tunes?.on() ? window.Tunes.state() : null, s = own?.on ? own : dcOther; const c = dcOn('dcSong') && s?.on && !s.wait && !s.ad ? s.cur : null, from = c ? Math.round((Date.now() / 1000 - s.pos) / 4) : 0, key = c ? c.t + c.a + s.dur + '|' + from : ''; if (!now && (key === k || (c && k.startsWith(c.t + c.a + s.dur + '|') && Math.abs(from - Number(k.split('|').pop())) < 2))) return; k = key;
    pv.discordSong?.(dcId(), c ? { t: c.t, a: c.a, al: c.al || '', th: String(c.th || '').replace(/=w\d+-h\d+/, '=w500-h500'), pos: s.pos, dur: s.dur, u: c.other ? '' : window.Tunes.linkOf(c), btn: data.settings.lang === 'en' ? 'Listen' : 'اسمعها' } : null);
  }, 1200); }; }
let emuUpdating = false;
pv.onEmuUpdateProgress?.((m) => { const h = $('#advEmuUpdateHint'); if (!h) return;
  if (m.step === 'download') h.textContent = `⬇ ${m.name}… ${m.pct || 0}% (${m.idx}/${m.n})`;
  else if (m.step === 'extract') h.textContent = `📦 ${m.name}… (${m.idx}/${m.n})`;
  else if (m.step === 'check') h.textContent = `🔎 أفحص ${m.name}… (${m.idx}/${m.n})`;
  else if (m.step === 'uptodate') h.textContent = `✓ ${m.name} محدّث`;
});
$('#advEmuUpdate') && ($('#advEmuUpdate').onclick = async () => {
  if (emuUpdating) return; emuUpdating = true;
  const btn = $('#advEmuUpdate'), h = $('#advEmuUpdateHint');
  btn.disabled = true; if (h) h.textContent = '🔎 أفحص التحديثات…'; toast('🔄 أفحص تحديثات المحاكيات…');
  try {
    const res = await pv.emuUpdate() || [];
    const upd = res.filter((r) => r.updated).length, fail = res.filter((r) => !r.ok).length;
    const msg = upd ? `✓ حدّثت ${upd} محاكي${fail ? ` — فشل ${fail}` : ''}` : (fail ? `ما قدرت أحدّث ${fail}` : '✓ كل المحاكيات محدّثة');
    if (h) h.textContent = msg; toast(msg, 5000);
  } catch (e) { if (h) h.textContent = 'ما قدرت أحدّث'; toast('ما قدرت أحدّث المحاكيات', 4000); }
  finally { emuUpdating = false; btn.disabled = false; }
});
$('#advMusic').onclick = (e) => { e.preventDefault(); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); musWant = 'pick'; if (page('music')) goPage('music'); else pickMusic(musicNow() || { id: 'spotify' }).then(() => { musWant = 'pick'; renderPage(); }); };
$('#advBraveAll').onchange = async () => { const on = $('#advBraveAll').checked; if (on && !(await window.Browser?.has('brave'))) { $('#advBraveAll').checked = false; return toast('ما لقيت Brave على الجهاز'); } data.settings.braveAll = on; save(); toast(on ? 'كل المواقع صارت تفتح من Brave' : 'رجعت المواقع تفتح داخل البرنامج'); };
$('#advSpWeb').onchange = async () => { const on = $('#advSpWeb').checked; if (on && !(await pv.spWebHas?.())) { $('#advSpWeb').checked = false; return toast('ما لقيت Brave على الجهاز'); } data.settings.spWeb = on; save(); pushRemote(); toast(on ? '🎵 سبوتيفاي صار يفتح من Brave' : '🎵 سبوتيفاي يشتغل بالتطبيق'); };
$('#advLite').onchange = () => { data.settings.lite = $('#advLite').checked; save(); applyPlugins(); };
// ⚡ fast (the default) or normal downloads: the button on the downloads box, and Settings
const torFast = () => data.settings.torFast !== false;
function setTurbo(on) {
  data.settings.torFast = !!on; save(); pv.torTurbo?.(!!on); drawTurbo();
  toast(on ? '⚡ التحميل السريع شغّال' : 'رجّعت التحميل للسرعة العادية');
}
function drawTurbo() {
  const b = $('#torBox [data-turbo]'); if (b) { b.textContent = torFast() ? '⚡ سريع' : 'عادي'; b.title = torFast() ? 'رجّعه للسرعة العادية' : 'خلّه يحمّل أسرع'; b.setAttribute('aria-pressed', torFast()); }
  const s = $('#advTurbo'); if (s) s.value = torFast() ? 'fast' : 'normal';
}
$('#advTurbo').onchange = () => setTurbo($('#advTurbo').value === 'fast');
$('#advTorGame').onchange = () => { data.settings.torGame = $('#advTorGame').value; save(); if (data.settings.torGame) pv.torGameSpeed?.(data.settings.torGame); };
$('#advReduceFx').onchange = () => { data.settings.noBlur = $('#advReduceFx').checked; save(); applyPlugins(); };
$('#advOpenData').onclick = () => pv.openDataDir?.();
$('#mixOpen').onclick = () => { $('#settings').close(); window.MixerEditor?.open(); };
$('#advFeatures').onclick = () => { $('#settings').close(); window.Help?.features(); };
$('#advLogs').onclick = () => { $('#settings').close(); openLogs('ev'); };

// ---------- Keyboard ----------
$('#addBtn').onclick = () => (currentPageId ? openEditor(null) : openPageEditor(null));
$('#backBtn').onclick = () => { if (!$('#detail')?.hidden) return window.closeDetail?.(); goHome(); };

// Keyboard and controller navigation live in nav.js

// the window: minimised → everything decorative stops; while its size changes → no blur and no animation, so it follows at once
pv.onAway?.((on) => document.body.classList.toggle('win-away', on)); window.addEventListener('focus', () => document.body.classList.remove('win-away')); // (in front again, however it got there)
{ let t = 0; window.addEventListener('resize', () => { document.body.classList.add('resizing'); clearTimeout(t); t = setTimeout(() => { document.body.classList.remove('resizing'); if (!currentPageId && $('#shelfTrack')) setHomeFocus(homeFocus, true); }, 220); }); }

// Unexpected errors: the details go to the log; on screen, one calm line (not raw English, and not again and again)
let oopsAt = 0;
const oops = () => { if (Date.now() - oopsAt < 60000) return; oopsAt = Date.now(); toast('صار خلل بسيط وانكتب في السجلات. لو شي وقف، أعد فتح البرنامج', 5000); };
window.addEventListener('error', (e) => { oops(); pv.log(`error: ${e.message} @${e.filename}:${e.lineno}`); });
window.addEventListener('unhandledrejection', (e) => { if (/ERR_ABORTED|\(-3\)/.test(String(e.reason?.message || e.reason))) { e.preventDefault(); return; } /* a site that sends you on to its new address: not an error */ oops(); pv.log(`rejection: ${e.reason?.stack || e.reason}`); });

// ---------- Start ----------
(async () => {
  if (inElectron) {
    // An app process started before an update can't serve the new features: close it so the next launch is fresh.
    let v = 0; try { v = await window.api.version(); } catch {}
    // (it used to just close. Now it opens again by itself, once; a version that couldn't be read doesn't close anything)
    if (v && v < 15 && Date.now() - (+localStorage.getItem('sb-old-restart') || 0) > 120000) { localStorage.setItem('sb-old-restart', Date.now()); pv.log('app process is outdated, opening again'); pv.updateRestart(); return; }
  }
  data = migrate(await pv.load());
  if (!THEMES.some((t) => t.id === data.theme)) data.theme = 'glass';
  try { paths = await pv.paths(); } catch {}
  try { drawAvatar(); applyPlugins(); applyEmoji(); } catch (e) { pv.log('look init: ' + e.message); }
  if (!data.genresV2) { allItems().forEach((i) => { delete i.genres; delete i.genresTried; }); data.genresV2 = true; save(); } // better names for Steam's "Casual" / "Indie"
  { // a game added twice (once by its path, once as a console game): keep the first, with its picture and play time
    const byPath = new Map(); let gone = 0;
    for (const p of data.pages) p.items = p.items.filter((i) => { const k = String(i.rom || i.target || '').toLowerCase(); if (!k || !/\.(iso|chd|cue|nsp|xci|rvz|wbfs|cso|gcm|bin|wua)$/.test(k)) return true; const first = byPath.get(k); if (!first) { byPath.set(k, i); return true; } if (!first.rom && i.rom) first.rom = i.rom; first.playtime = (first.playtime || 0) + (i.playtime || 0); gone++; return false; });
    // the same game as an emulator shortcut (from Retro Project) and as a console game: one tile, using our launcher
    for (const p of data.pages) {
      const roms = p.items.filter((i) => i.rom);
      p.items = p.items.filter((i) => {
        if (i.rom || !/\.exe$/i.test(i.target || '') || !/\\emulators?\\|playnite/i.test(i.target || '')) return true;
        const twin = roms.find((x) => x.name.toLowerCase() === i.name.toLowerCase());
        if (!twin) return true;
        if (i.image && (!twin.image || twin.noArt)) { twin.image = i.image; delete twin.noArt; } if (i.hero) twin.hero ||= i.hero;
        twin.playtime = (twin.playtime || 0) + (i.playtime || 0); if (i.ratings && !twin.ratings) twin.ratings = i.ratings;
        gone++; return false;
      });
    }
    if (gone) { save(); pv.log(`removed ${gone} doubled games`); }
  }
  setTimeout(() => fillGenres(), 20000); setInterval(() => fillGenres(), 10 * 60 * 1000);
  const mods = page('mods');
  if (mods && paths.mods && !mods.items.some((i) => i.target === paths.mods) && !data.removed?.['t:' + paths.mods.toLowerCase()]) {
    mods.items.unshift({ id: uid(), name: 'مجلد المودات', target: paths.mods, image: '', categories: [], voice: 'مجلد المودات', icon: await pv.fileIcon(paths.mods) });
  }
  pv.onPlaytime((itemId, secs) => {
    const f = findItem(itemId);
    if (!f) return;
    f.item.playtime = (f.item.playtime || 0) + secs; if (f.item.steamMinutes !== undefined) f.item.clocked = (f.item.clocked || 0) + secs;
    if (secs >= 30) { f.item.lastPlayed = Date.now(); (data.playLog ||= []).push({ id: f.item.id, t: Date.now(), s: secs }); if (data.playLog.length > 3000) data.playLog.splice(0, data.playLog.length - 3000); }
    save();
    if (window.SB_PAUSED?.() !== 'game') dcGame(null);
    if (currentPageId === f.page.id) renderPage();
    if (secs >= 60) toast(`لعبت ${f.item.name} ${fmtTime(Math.round(secs / 60))}`);
  });
  save();
  render();
  backFromUpdate();
  pv.log(`ui ready: ${data.pages.length} pages, ${allItems().length} items, theme ${data.theme}`);
  if (inElectron) setTimeout(() => deviceScan(false), 5000);
  if (inElectron) setTimeout(checkPaths, 25000);
  if (inElectron) setTimeout(() => tidyGames().catch(() => {}).then(fixStarts).catch(() => {}).then(joinDoubles), 7000);
  // mods an older version left loose in a Switch port's folder: into its mods folder, once
  if (inElectron && !data.settings.modsRepairedV1) setTimeout(async () => {
    const games = allItems().filter((i) => (data.modsLog || []).some((l) => l.game === i.name) || /\.lnk$/i.test(i.target || ''));
    const moved = await pv.modsRepair?.(games.map((i) => ({ id: i.id, name: i.name, target: i.target }))).catch(() => null);
    if (Array.isArray(moved)) { data.settings.modsRepairedV1 = Date.now(); save(); if (moved.length) toast(`🧩 صلّحت مكان المود: ${moved.join('، ')} صار في مجلد mods حق اللعبة`, 7000); }
  }, 12000);
  pv.log(`env: webgpu ${!!navigator.gpu}`); // (no device listing here: it starts a 140 MB camera helper for nothing)
  // what makes the screen stop answering clicks: anything that holds it for over a second gets written down
  try {
    let lastLT = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 1000 && Date.now() - lastLT > 5000) { lastLT = Date.now(); pv.log(`ui froze ${Math.round(e.duration)}ms (page ${currentPageId}, web ${!$('#webWrap').hidden}, dialogs ${document.querySelectorAll('dialog[open]').length})`); } }).observe({ type: 'longtask', buffered: false });
  } catch {}
  // clicks that land on nothing: an invisible leftover cover on top; take it away
  document.addEventListener('pointerdown', (e) => {
    const d = e.target.closest?.('dialog[open]');
    if (d && !d.innerHTML.trim()) { d.close(); pv.log('closed an empty dialog that was blocking clicks'); }
  }, true);
  pv.onDebugGoto((cmd) => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    closeDrawer();
    for (const part of cmd.split(/\s+/)) {
      const [k, v] = part.split(':');
      if (k === 'home') goHome();
      else if (k === 'page') goPage(v);
      else if (k === 'filter') { currentFilter = v; renderPage(); }
      else if (k === 'theme') setTheme(v);
      else if (k === 'hover') document.querySelectorAll('.tile[data-item]')[Number(v) || 0]?.dispatchEvent(new Event('mouseenter'));
      else if (k === 'drawer') openDrawer();
      else if (k === 'emuget') installEmulators();
      else if (k === 'rmitem') { const n = decodeURIComponent(v || '').toLowerCase(); const hit = allItems().filter((i) => i.name.toLowerCase() === n); deleteItems(hit); render(); pushRemote(); pv.log('removed ' + hit.length + ' item(s) named ' + n); }
      else if (k === 'hidevid') { const n = decodeURIComponent(v || '').toLowerCase(); const hit = remoteShows.filter((x) => x.name.toLowerCase().startsWith(n)); (data.hiddenShows ||= []).push(...hit.map((x) => x.dir)); save(); remoteShowsAt = 0; pushRemote(); pv.log('hid ' + hit.map((x) => x.dir).join(', ')); }
      else if (k === 'rnames') { const g = allItems().filter((i) => isGameItem(i) && !i.owned && !i.store), l = allItems().filter((i) => isGameItem(i) && i.owned); pv.log('phone games: ' + g.map((i) => i.name + ' <' + String(i.target || i.rom || '').slice(0, 60) + '>').join(' | ')); pv.log('phone lib: ' + l.map((i) => i.name + ' <' + String(i.target || '').slice(0, 40) + '>').join(' | ')); pv.videosLocal?.([]).then((v) => pv.log('phone videos: ' + (v || []).map((x) => x.name + ' <' + x.dir.slice(0, 70) + '> ' + x.episodes.length).join(' | '))); }
      else if (k === 'emuprep') pv.emuPrepare().then((c) => pv.log('emulators prepared, cores: ' + [].concat(c || []).join(',')));
      else if (k === 'importall') importAllGames();
      else if (k === 'pedit') openPageEditor(v || 'games');
      else if (k === 'romsync') syncRomGames();
      else if (k === 'gt') { goPage('games'); gamesTab = v || 'games'; renderPage(); }
      else if (k === 'card') { const g = allItems().find((i) => i.ratings && Object.keys(i.ratings).length) || { ...(page('games')?.items[0] || {}), ratings: { 'الجرافيكس': 9, 'الجيم بلاي': 8, 'القصة': 7, 'الساوند تراك': 9 }, ratingNote: 'لعبة ممتعة مع الشباب' }; window.RateCard?.draw(g).then((u) => { const d = document.createElement('dialog'); d.innerHTML = `<img src="${u}" style="max-height:80vh;display:block">`; document.body.appendChild(d); d.showModal(); }); }
      else if (k === 'showart') pv.showCover?.(decodeURIComponent(v)).then((r) => pv.log('showart ' + v + ' → ' + JSON.stringify(r) + ' name=' + showNameOf('مشاهدة مسلسل Friends الموسم الاول الحلقة 1 مترجمة - توب سينما', '')));
      else if (k === 'selftest') selfTest();
      else if (k === 'heap') { const m = performance.memory || {}; const c = {}; for (const el of document.getElementsByTagName('*')) c[el.tagName] = (c[el.tagName] || 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => t + ' ' + n).join(', '); pv.log(`heap ${Math.round((m.usedJSHeapSize || 0) / 1048576)} MB of ${Math.round((m.totalJSHeapSize || 0) / 1048576)}; nodes ${document.getElementsByTagName('*').length} (${top}); imgs ${document.images.length}; toasts ${document.querySelectorAll('.toast,#cleanCard').length}`); }
      else if (k === 'free') { pv.memLog?.('before free'); pv.freeMemory?.(); setTimeout(() => pv.memLog?.('after free'), 4000); }
      else if (k === 'open') { const q = searchKey(decodeURIComponent(v)); const it = allItems().find((i) => searchKey(i.name).includes(q)); if (it) launchItem(it); pv.log('debug open ' + (it?.name || 'none')); }
      else if (k === 'click') { const el = document.querySelector(decodeURIComponent(v)); pv.log('debug click ' + decodeURIComponent(v) + ': ' + (el ? 'ok' : 'not found')); el?.click(); }
      else if (k === 'state') pv.log('debug state: party ' + JSON.stringify({ on: window.Party?.on, panel: !!document.querySelector('#partyPanel'), web: !$('#webWrap').hidden, btn: (() => { const b = $('#wvParty'); return b ? [b.hidden, b.offsetParent !== null, getComputedStyle(b).display] : 'none'; })() }));
      else if (k === 'lnk') { const it = allItems().find((i) => searchKey(i.name).includes(searchKey(decodeURIComponent(v)))); if (it) pv.lnkRead(it.target).then((r) => pv.log('lnk ' + it.name + ': ' + JSON.stringify(r))); }
      else if (k === 'shows') pv.seriesScan(page('watch')?.folders || []).then((r) => pv.log('shows ' + JSON.stringify((page('watch')?.folders || [])) + ' :: ' + r.map((x) => x.name + ' [' + x.episodes.length + (x.poster ? ', poster' : '') + '] ' + x.episodes.slice(0, 2).map((e) => e.file).join(' ; ')).join(' | ')));
      else if (k === 'show') setTimeout(() => document.querySelectorAll('#seriesBox [data-show]')[Number(v) || 0]?.click(), 1500);
      else if (k === 'party') { const it = page('watch')?.items.find((i) => /youtube/i.test(i.target || '')); if (it) openWeb(it); setTimeout(() => window.Party?.start(), 2500); }
      else if (k === 'find') pv.log('find ' + v + ': ' + JSON.stringify(allItems().filter((i) => searchKey(i.name).includes(searchKey(v))).map((i) => [i.name, findItem(i.id)?.page?.id, i.target, i.rom, i.console, i.emuId || ''])));
      else if (k === 'roms') pv.romsList().then((r) => pv.log('roms ' + (r.games || '') + ' :: ' + (r.list || []).filter((x) => !v || x.console === v).map((x) => x.file.split(/[\\/]/).slice(-2).join('/') + (allItems().some((i) => i.rom && i.rom.toLowerCase() === x.file.toLowerCase()) ? '' : ' [NOT IN LIBRARY]') + (data.removed?.['rom:' + x.file.toLowerCase()] ? ' [REMOVED]' : '')).join(' | ')));
      else if (k === 'vol') pv.setVolume(Number(v), 'spotify').then((r) => pv.log('vol test → ' + r));
      else if (k === 'genres') fillGenres().then(() => pv.log('genres: ' + JSON.stringify((page('games')?.items || []).filter((i) => i.genres).slice(0, 12).map((i) => [i.name, i.genres]))));
      else if (k === 'gallist') { window._galView = 'list'; window._galSort = 'big'; goPage('gallery'); }
      else if (k === 'remote') pv.remoteSet(v === 'on').then((r) => pv.log('remote ' + JSON.stringify({ on: r.on, url: r.url })));
      else if (k === 'lang') window.I18n?.set(v);
      else if (k === 'logs') openLogs(v || 'dl');
      else if (k === 'settings') openSettings();
      else if (k === 'ratings') window.SB?.openRatings('tiers');
      else if (k === 'helpme') window.Help?.open();
      else if (k === 'search') { const i = $('#pgSearch'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } }
      else if (k === 'sppop') window.spPopOpen?.();
      else if (k === 'themes') openThemePicker();
      else if (k === 'emu') openEmuDialog();
      else if (k === 'detail') { const t = document.querySelectorAll('.tile[data-item]')[Number(v) || 0]; if (t) openDetail(findItem(t.dataset.item).item); }
      else if (k === 'artdiag') (async () => {
        for (const it of (page('emu')?.items || []).slice(0, 4)) {
          let u = it.image; const res = [];
          while (u) { res.push(`${decodeURIComponent(u.split('/').pop())}=${await pv.checkImage(u)}`); u = nextSteamArt(u); }
          pv.log(`artdiag ${it.name}: ${res.join(' | ')}`);
        }
      })();
      else if (k === 'wvnext') { const wv = $('#wvHost webview'); if (!wv) pv.log('wvnext: no site open'); else wv.executeJavaScript('(async()=>({t:document.title,u:location.href,n:window.__sbNext?await window.__sbNext():"no webfix"}))()').then((r) => pv.log(`wvnext: "${r.t}" | show "${showNameOf(r.t, r.u)}" | ${epOf(r.t, r.u) || 'no episode'} | next → ${r.n ? decodeURIComponent(r.n) : 'none'}`)).catch((e) => pv.log('wvnext failed ' + e.message)); }
      else if (k === 'wvclose') closeWeb();
      else if (k === 'wvmove') { const i = $('#wvMovedUrl'); if (!i) pv.log('wvmove: no prompt'); else { i.value = v; $('#wvMovedGo').click(); } }
      else if (k === 'artpass') window.__artPass?.();
      else if (k === 'retroimport') runImport('retro', page('games')).then((n) => pv.log('retro import added ' + n));
      else if (k === 'battery') pv.btBattery().then((r) => pv.log('battery dbg ' + JSON.stringify(r)));
      else if (k === 'pad') window.openPadCenter?.();
      else if (k === 'click') setTimeout(() => document.querySelector(part.slice(6))?.click(), 1200);
      else if (k === 'key') document.dispatchEvent(new KeyboardEvent('keydown', { key: v, bubbles: true }));
      else if (k === 'sonyfw') sonyFw(v);
      else if (k === 'emuprepare') pv.emuPrepare().then((r) => pv.log('emuprepare ' + JSON.stringify(r)));
      else if (k === 'emuinstall') pv.emuInstall(v.split(',')).then((r) => pv.log('emuinstall ' + JSON.stringify(r)));
      else if (k === 'dumpimgs') document.querySelectorAll('.tile[data-item]').forEach((t) => {
        const it = findItem(t.dataset.item)?.item; const img = t.querySelector('img');
        if (!t.querySelector('img.cov') || !img || img.naturalWidth < 50) pv.log(`img: ${it?.name} | ${it?.image} | ${img ? img.naturalWidth + 'x' + img.naturalHeight + ' ' + img.src : 'no img'} | done=${img?.complete}`);
      });
    }
  });
  if (!data.toolsMoved) {
    const g = page('games'), apps = page('apps');
    if (g && apps) { const tools = g.items.filter((i) => APP_LIKE.test(i.name)); g.items = g.items.filter((i) => !tools.includes(i)); apps.items.push(...tools); }
    data.toolsMoved = true; save(); render();
  }
  if (inElectron && !data.iconsV2) { // earlier icons came out generic; fetch the real ones once
    data.iconsV2 = true;
    for (const i of allItems()) if (i.icon && isDrivePath(i.target)) { const ic = await pv.fileIcon(i.target); if (ic) i.icon = ic; }
    save(); render();
  }
  if (!data.artV4) { allItems().forEach((i) => delete i.artTried); data.artV4 = true; save(); }
  if (inElectron) {
    fixSteamArt();
    const again = !data.consoleArtV5; // box art moved to a new address: look everything up again once
    if (again) (emuPage()?.items || []).forEach((i) => { if (/thumbnails\.libretro\.com/.test(i.image || '')) i.image = ''; });
    setTimeout(async () => { await fixConsoleArt(again); if (again) { data.consoleArtV5 = true; save(); } }, 6000);
  }
  window.Music?.init();
  window.Pad?.init();
  if (data.settings.torGame) pv.torGameSpeed?.(data.settings.torGame);
  pv.torTurbo?.(torFast());
  setTimeout(() => window.Shots?.scan(true), 3000);
  pv.ds4Path().then(async (exe) => {
    const apps = page('apps');
    if (!exe || !apps || apps.items.some((i) => /DS4Windows\.exe$/i.test(i.target)) || data.removed?.['t:' + exe.toLowerCase()]) return;
    apps.items.push({ id: uid(), name: 'DS4Windows', target: exe, image: '', categories: ['يد التحكم'], voice: 'دي اس فور', icon: await pv.fileIcon(exe) });
    save(); render(); pv.log('ds4windows added to apps');
  });
  window.addEventListener('focus', () => { if ($('#webWrap').hidden) window.Music?.resumeIfPaused(); });
  if (inElectron && data.firstRunDone) setTimeout(() => { const g = page('games'); if (g) runImport('steam', g, true); }, 12000); // new installs & play time
  // First automatic search picked up shader caches as games: clean those out, then search again.
  if (!data.emuCleanV2 && emuPage()) {
    const ep = emuPage(), bad = /reshade|shader|cache|[\\/]temp|firmware|[\\/]dlc/i;
    const badIds = new Set((ep.platforms || []).filter((x) => bad.test(x.romDir)).map((x) => x.id));
    ep.platforms = (ep.platforms || []).filter((x) => !badIds.has(x.id));
    ep.items = ep.items.filter((i) => !badIds.has(i.platformId));
    data.emuCleanV2 = true; data.emuAutoDone = false; save();
    pv.log(`emu cleanup: removed ${badIds.size} wrong folders`);
  }
  // The user doesn't want retro / emulator games added automatically: clear what the auto search added, and never search on its own.
  if (!data.retroRemoved && emuPage()) {
    const ep = emuPage(); const n = ep.items.length;
    ep.items = []; ep.platforms = [];
    data.retroRemoved = true; data.emuAutoDone = true; save();
    pv.log(`retro games removed: ${n}`);
  }
  if (inElectron) { setTimeout(syncRomGames, 2500); setTimeout(syncRomGames, 12000); } // again after the startup tidy-up
  if (inElectron && data.emusV1 && !data.emuPrepV1) setTimeout(async () => { const c = await pv.emuPrepare(); pv.log('emulators prepared, cores: ' + c.join(',')); data.emuPrepV1 = true; save(); }, 9000);
  // The emulators themselves (programs, no games): download the well-known ones once, each with a line saying what it's for
  if (!data.emusV1 && emuPage()) setTimeout(() => installEmulators(), 4000);
  // emulators you installed yourself (Lichii, your own Ryujinx...) get a tile too, once the PC has been looked through
  if (inElectron) setTimeout(async () => { const n = await addEmulatorTiles((await pv.emuCatalog()).filter((x) => x.exe)); if (n) { pv.log(`emulators found on PC: +${n}`); if (currentPageId === emuPage()?.id) renderPage(); } }, 30000);
  if (!data.streamingAdded && page('watch')) {
    const fav = (d) => `https://www.google.com/s2/favicons?domain=${d}&sz=128`;
    const list = [
      ['Netflix', 'https://www.netflix.com', 'netflix.com', 'نتفلكس'], ['شاهد', 'https://shahid.mbc.net', 'shahid.mbc.net', 'شاهد'],
      ['OSN+', 'https://www.osnplus.com', 'osnplus.com', 'او اس ان'], ['Prime Video', 'https://www.primevideo.com', 'primevideo.com', 'برايم'],
      ['Disney+', 'https://www.disneyplus.com', 'disneyplus.com', 'ديزني'], ['Apple TV+', 'https://tv.apple.com', 'tv.apple.com', 'ابل تي في'],
      ['Crunchyroll', 'https://www.crunchyroll.com', 'crunchyroll.com', 'كرنشي رول'], ['TOD', 'https://www.tod.tv', 'tod.tv', 'تود'],
      ['STC tv', 'https://www.stctv.com', 'stctv.com', 'اس تي سي'],
    ];
    const w = page('watch');
    for (const [name, url, dom, voice] of list) if (!w.items.some((i) => i.target.includes(dom))) w.items.push({ id: uid(), name, target: url, image: '', icon: fav(dom), categories: ['بث'], voice, external: true });
    data.streamingAdded = true; save();
  }
  // protected sites that were opened inside the app, where they can't play (unless you chose that yourself)
  if (!data.vqV1) { data.vqV1 = true; if (data.settings.vq) delete data.settings.vq; } // (from now on it goes by the PC)
  if (!data.drmV1) { for (const i of allItems()) if (i.external === undefined && /^https?:\/\/([\w-]+\.)*(netflix\.com|disneyplus\.com|shahid\.mbc\.net|primevideo\.com|osnplus\.com|tv\.apple\.com|crunchyroll\.com|tod\.tv|stctv\.com|starzplay\.com|hbomax\.com|max\.com|hulu\.com|paramountplus\.com|peacocktv\.com|watchit\.com)([/:]|$)/i.test(i.target || '')) i.external = true; data.drmV1 = true; save(); }
  if (!data.jalsaV1) { // asked (1 Jan): the party game is part of the app
    if (!data.pages.some((p) => p.type === 'jalsa') && !(data.removedPages || []).includes('jalsa')) data.pages.splice(Math.max(0, data.pages.findIndex((p) => p.type === 'games')) + 1, 0, jalsaPage());
    data.jalsaV1 = true; save();
  }
  if (!data.calendarAdded) {
    if (!data.pages.some((p) => p.type === 'calendar') && !(data.removedPages || []).includes('calendar')) {
      const at = Math.max(0, data.pages.findIndex((p) => p.id === 'music') + 1) || data.pages.length;
      data.pages.splice(at, 0, { id: 'calendar', type: 'calendar', name: 'التقويم', icon: '📅', items: [], voice: 'التقويم' });
    }
    data.calendarAdded = true; save();
  }
  if (!data.dupStoresV1) {
    const g = page('games');
    if (g) {
      const key = (x) => String(x).toLowerCase().replace(/[™®©*]/g, '').replace(/^ea sports\s*/, '').replace(/[^a-z0-9]/g, '');
      g.items = g.items.filter((i) => !(i.source === 'ea' && g.items.some((o) => o !== i && o.source !== 'ea' && key(o.name).endsWith(key(i.name)))));
    }
    data.dupStoresV1 = true; save();
  }
  if (!data.artV9) { const g = page('games'); if (g) g.items = g.items.filter((i) => !(i.owned && /\b(playtest|demo|beta)\b/i.test(i.name))); allItems().forEach((i) => { delete i.artTried; delete i.artTried2; }); data.artV9 = true; save(); }
  if (!data.artV10) { allItems().forEach((i) => { delete i.artTried; delete i.artTried2; if (/linecad\.com|Shrimp_Jesus/i.test(i.image || '') || (/^(steam|com\.epicgames)/.test(i.target || '') && /^https?:/.test(i.image || '') && !/steamstatic|steampowered|akamaihd|wikimedia|epicgames|unrealengine/.test(i.image))) i.image = ''; }); data.artV10 = true; save(); }
  // Retro Project on this PC: its downloaded PC games come in by themselves, at start and once a day (its console games
  // already come in through the Retro folder watch). A game you deleted stays deleted.
  if (inElectron) {
    const retroRun = async () => { const g = page('games'); if (!g) return; const n = await runImport('retro', g, true).catch(() => 0); if (n) pv.retroPrepare?.(); if (n) { pv.log('retro auto import added ' + n); toast(`🎮 انضافت ${cnt(n, 'لعبة')} من Retro Project`); pushRemote(); } };
    let retroQ = Promise.resolve(); const autoRetro = () => (retroQ = retroQ.then(retroRun).catch(() => {})); // one at a time: two together could add a game twice
    setTimeout(autoRetro, 40000); setInterval(autoRetro, 24 * 60 * 60 * 1000);
    // a download there just finished: it comes in now, not at the next round
    pv.onRetroNew?.(async (dir) => {
      const m = /[\\/]PC Game[\\/]([^\\/]+)$/i.exec(dir);
      if (m) { const here = () => allItems().some((i) => retroKey(i) === 'retro:' + m[1].toLowerCase()); if (!here()) { await autoRetro(); for (const min of [2, 5, 15, 30]) setTimeout(() => { if (!here()) autoRetro(); }, min * 60000); } return; } // tried again, if its last file was still being written
      const n = await syncRomGames(); if (n) { toast(`🎮 انضافت ${cnt(n, 'لعبة')} من Retro Project`); pushRemote(); }
    });
  }
  // every start: games still without a picture get one more search (one at a time, in the background)
  // a server page (another site) had replaced where you were in a series: back to the episode and minute
  if (!data.awayFixV1) {
    for (const i of allItems()) {
      if (!i.lastUrl || !/mixdrop|mxdrop|voe\.sx|file not found/i.test(`${i.lastUrl} ${i.lastNote || ''}`)) continue;
      if (/topcinema/.test(i.target || '') && /friends/i.test(i.name + (i.target || '') + JSON.stringify(i.categories || '')) || i.name === 'فريندز') {
        i.lastUrl = 'https://topcinema.guru/%d9%85%d8%b4%d8%a7%d9%87%d8%af%d8%a9-%d9%85%d8%b3%d9%84%d8%b3%d9%84-friends-%d8%a7%d9%84%d9%85%d9%88%d8%b3%d9%85-%d8%a7%d9%84%d8%a7%d9%88%d9%84-%d8%a7%d9%84%d8%ad%d9%84%d9%82%d8%a9-17-%d8%a7%d9%84/';
        i.lastNote = 'مشاهدة مسلسل Friends الموسم الاول الحلقة 17 السابعة عشر مترجمة (مشاهدة عائلية) | توب سينما'; i.lastTime = i.lastTime || 582;
      } else { delete i.lastUrl; delete i.lastNote; }
    }
    data.awayFixV1 = true; save();
  }
  if (!data.artV11) { allItems().forEach((i) => { if (i.artTried2 === true && !i.image) delete i.artTried2; }); data.artV11 = true; save(); }
  if (inElectron) setTimeout(artPass, 30000);
  async function artPass() {
    // games still without a picture (console games too); one that found nothing is tried again after a week
    const weekAgo = Date.now() - 7 * 864e5;
    const todo = (page('games')?.items || []).filter((x) => !x.image && !x.noArt && !x.store && !x.owned && !(x.artTried2 && (x.artTried2 === true || x.artTried2 > weekAgo)) && !/^[\d\s._-]+$/.test(x.name || ''));
    pv.log(`art pass: ${todo.length} games without a picture`);
    const capped = (pr) => Promise.race([pr.catch(() => null), new Promise((r) => setTimeout(() => r(null), 40000))]);
    for (const i of todo) {
      i.artTried2 = Date.now();
      const m = /^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(i.target || '');
      let a = m ? await capped(pv.steamApp(m[1])) : null;
      if (!a?.image) a = await capped(pv.findCover(i.rom ? `${i.name} ${i.platformLabel || ''}`.trim() : i.name));
      pv.log(`art pass: ${i.name} -> ${a?.image || 'none'}`);
      if (a?.image) { i.image = a.image; if (a.hero) i.hero = a.hero; if (currentPageId === 'games') renderPage(); }
      save();
    }
  }
  window.__artPass = artPass;
  // Pictures that came out wrong, put right once: Steam addresses that don't answer any more, wide store banners where the tall cover exists,
  // bare logos, and Store apps with no icon. A picture you chose yourself stays
  if (inElectron && !data.coversV2) setTimeout(async () => {
    const pic = (i) => i.image || '', sid = (i) => (/^steam:\/\/(?:rungameid|install)\/(\d+)/.exec(i.target || '') || /steam\/apps\/(\d+)\//.exec(pic(i)))?.[1], /* (a game from elsewhere with Steam's picture: the same) */ its = allItems().filter((i) => !i.noArt), put = (i, a) => { if (!a?.image || a.image === i.image) return 0; i.image = a.image; if (a.hero) i.hero = a.hero; delete i.imgBad; delete i.artTried; delete i.artTried2; return 1; };
    const St = its.filter((i) => sid(i) && (!pic(i) || /steamstatic|steampowered|wikimedia|wikipedia/.test(pic(i)))), got = await pv.steamPics(St.map(sid)).catch(() => null); if (!got || (St.length && !Object.keys(got).length)) return; /* no internet: next time */ let n = 0;
    await Promise.all(St.map(async (i) => { const g = got[sid(i)], auto = !pic(i) || /store_item_assets\/.*\/header\.jpg\?t=|wikimedia|wikipedia/.test(pic(i)), dead = !auto && !(await pv.checkImage(pic(i)).catch(() => true)); if (!auto && !dead) return;
      const a = g?.image ? g : dead || !pic(i) ? (g?.header ? { image: g.header, hero: g.hero } : await pv.findCover(i.name).catch(() => null)) : null; n += put(i, a); }));
    for (const i of its.filter((x) => !sid(x) && /wikimedia/.test(pic(x)) && !/logo/i.test(pic(x)))) { const a = await pv.findCover(i.name).catch(() => null); if (/steamstatic/.test(a?.image || '')) n += put(i, a); } // (a small one from Wikipedia, and it's on Steam after all)
    for (const i of its.filter((x) => !sid(x) && /wikimedia.*logo/i.test(pic(x)))) n += put(i, await pv.findCover(i.name, true).then((a) => (/logo/i.test(a?.image || '') ? null : a)).catch(() => null));
    for (const i of page('games')?.items || []) if (!i.noArt && (!i.image || (/libretro-thumbnails/.test(i.image) && !(await pv.checkImage(i.image).catch(() => true)))) && !i.icon && !i.store && !sid(i) && !/^[\d\s._-]+$/.test(i.name || '')) {
      const sys = { 'sony playstation': 'Sony - PlayStation', 'sony playstation 2': 'Sony - PlayStation 2', 'sony playstation 3': 'Sony - PlayStation 3', 'sony playstation portable': 'Sony - PlayStation Portable' }[/retro project[\\/]([^\\/]+)[\\/]/i.exec(i.target || '')?.[1]?.toLowerCase()];
      const u = sys && await pv.consoleArt(sys, i.name).catch(() => null); n += put(i, u ? { image: u } : await pv.findCover(i.name).catch(() => null)); }
    for (const i of page('watch')?.items || []) if (!i.noArt && !itemPic(i) && !i.icon && /^https?:/.test(i.target || '')) n += put(i, await pv.showCover?.(i.name).catch(() => null)); // (a show you pinned)
    for (const i of its) if (!i.icon && !i.image && /^shell:AppsFolder/i.test(i.target || '')) { const u = await pv.storeIcon(i.target).catch(() => ''); if (u) { i.icon = u; n++; } }
    data.coversV2 = true; save(); pv.log(`art: ${n} pictures put right`); if (n) { if (currentPageId) renderPage(); else render(); }
  }, 9000);
  // Retro Project's cover numbers aren't its folder numbers: the pictures taken by number were other games' covers.
  // Drop them (a cover you dragged in yourself stays) and look again by name; a name read wrongly ("PokÃ©mon") is fixed too.
  if (!data.retroArtV1) {
    for (const i of allItems()) {
      if (/Ã.|Â/.test(i.name || '')) { try { i.name = decodeURIComponent(escape(i.name)); } catch {} }
      if (/[\\/]PC Game[\\/]/i.test(i.target || '') && /retrolibrary/i.test(i.image || '')) { i.image = ''; delete i.hero; delete i.artTried; delete i.artTried2; }
    }
    data.retroArtV1 = true; save();
  }
  // the wrong Retro pictures you took off: they get the right one now (by the game's name)
  if (!data.retroArtV2) { for (const i of allItems()) if (/[\\/]PC Game[\\/]/i.test(i.target || '') && !i.image && i.noArt) { delete i.noArt; delete i.artTried2; } data.retroArtV2 = true; save(); }
  if (!data.retroRemovedV1) {
    for (const k of Object.keys(data.removed || {})) { const m = /[\\/]retro project[\\/]pc game[\\/]([^\\/]+)/i.exec(k); if (k.startsWith('t:') && m) data.removed['retro:' + m[1]] = data.removed[k]; }
    for (const p of data.pages) p.items = p.items.filter((i) => !(retroKey(i) && data.removed?.[retroKey(i)]));
    data.retroRemovedV1 = true; save();
  }
  // Retro Project console games that dropped out while Retro had their files hidden (all in the same minute): they come back
  if (!data.retroBackV1) { for (const k of Object.keys(data.removed || {})) if (/^rom:[a-z]:\\retro project\\/i.test(k)) delete data.removed[k]; data.retroBackV1 = true; save(); }
  if (inElectron) setTimeout(gamesFix, 15000); // every start: a game deleted while another copy of it is installed shouldn't stay twice
  if (!data.artV12) { (page('games')?.items || []).forEach((i) => { if (!i.rom && /^https?:/.test(i.image || '') && !/steamstatic|steampowered|akamaihd|wikimedia|wikipedia|epicgames|unrealengine|libretro|githubusercontent/.test(i.image)) { i.image = ''; delete i.artTried2; } }); data.artV12 = true; save(); }
  if (!data.appsV3) { const ap = page('apps'); if (ap) { ap.items = ap.items.filter((i) => !/reset|skinned|updater|safe mode|for business/i.test(i.name)); ap.items.forEach((i) => { if (i.image && !i.noArt) i.image = ''; if (/\.lnk$/i.test(i.target || '')) delete i.icon; }); } data.appsV3 = true; save(); setTimeout(async () => { for (const i of page('apps')?.items || []) if (!i.icon && !/^shell:/i.test(i.target)) { try { i.icon = await pv.fileIcon(i.target); } catch {} } save(); if (currentPageId === 'apps') renderPage(); }, 5000); }
  if (!data.appsArtV1) { (page('apps')?.items || []).forEach((i) => { if (/wikimedia|wikipedia/.test(i.image || '')) i.image = ''; }); allItems().forEach((i) => { if (i.store) i.image = ''; }); data.appsArtV1 = true; save(); }
  if (!data.storesArtV1) { allItems().forEach((i) => { if (i.store) { i.image = ''; i.artTried2 = true; } }); data.storesArtV1 = true; save(); } // stores show their own icon, not a picture from the web
  // programs (Discord, Overwolf, OBS, ...) from the Start menu on their own page, once
  if (inElectron && !data.appsV2) setTimeout(async () => {
    data.appsV2 = true;
    let apps = page('apps');
    if (!apps) { apps = { id: 'apps', type: 'apps', name: 'تطبيقات', icon: '🧰', items: [] }; const gi = data.pages.findIndex((p) => p.id === 'games'); data.pages.splice(gi + 1, 0, apps); data.removedPages = (data.removedPages || []).filter((x) => x !== 'apps'); }
    const n = await runImport('apps', apps, true);
    apps.items = apps.items.filter((i) => !/^(steam|epic games( launcher)?|ubisoft connect|rockstar games launcher|battle\.net|ea|ea app|gog galaxy|xbox|microsoft store)$/i.test(i.name));
    save(); pv.log(`apps page: +${n}`); if (!currentPageId) render();
  }, 26000);
  if (inElectron && !data.storesV2) setTimeout(() => { data.storesV2 = true; save(); addStores(false); }, 20000);
  if (!data.namesV2) { allItems().forEach((i) => { if (i.rom) i.name = i.name.replace(/^(.+?), (The|A|An)\b/, '$2 $1'); }); data.namesV2 = true; save(); }
  if (!data.seenInit) {
    data.seen = {}; allItems().forEach((i) => { data.seen[i.id] = 1; }); data.seenInit = true; save();
    // first start: what the setup itself adds in the next moments (stores, your games) isn't "new" either
    setTimeout(() => { allItems().forEach((i) => { data.seen[i.id] = 1; }); save(); render(); }, 45000);
  }
  if (!data.artV18) { allItems().forEach((i) => { if (!i.image) delete i.artTried2; }); data.artV18 = true; save(); }
  if (!data.artV17) { allItems().forEach((i) => { if (!i.image) delete i.artTried2; }); data.artV17 = true; save(); }
  if (!data.artV16) { allItems().forEach((i) => { if (!i.image) delete i.artTried2; }); data.artV16 = true; save(); }
  if (!data.artV15) { allItems().forEach((i) => { if (!i.image) delete i.artTried2; }); data.artV15 = true; save(); }
  if (!data.artV14) { allItems().forEach((i) => { if (/Holocaust_Museum|Minecraft_Legends|Delaware_Street/.test(i.image || '')) { i.image = ''; delete i.artTried; delete i.artTried2; } }); data.artV14 = true; save(); }
  if (!data.artV13) { allItems().forEach((i) => { if (!i.image) { delete i.artTried; delete i.artTried2; } }); data.artV13 = true; save(); }
  if (!data.artV11) { allItems().forEach((i) => { delete i.artTried2; }); data.artV11 = true; save(); }
  if (inElectron && !data.ownedV1) setTimeout(() => { data.ownedV1 = true; save(); importOwned(false); }, 25000);
  if (inElectron && !data.coversV8) setTimeout(async () => {
    // games with no picture, or whose picture no longer loads: search Steam, Wikipedia, then the web
    for (const i of (page('games')?.items || []).filter((x) => !x.rom)) {
      delete i.artTried;
      if (i.image && await pv.checkImage(toImageUrl(i.image)).catch(() => true)) continue;
      if (i.image && /^[a-z]:\\|^file:/i.test(i.image)) continue;
      await autoCoverFor(i, false);
    }
    data.coversV8 = true; save();
  }, 12000);
  if (!data.thmanyahAdded && page('watch')) {
    const w = page('watch');
    if (!w.items.some((i) => /thmanyah/.test(i.target))) w.items.push({ id: uid(), name: 'ثمانية', target: 'https://thmanyah.com', image: '', icon: 'https://www.google.com/s2/favicons?domain=thmanyah.com&sz=128', categories: ['بودكاست'], voice: 'ثمانيه' });
    data.thmanyahAdded = true; save();
  }
  if (!data.stcIcon) { allItems().forEach((i) => { if (/stctv\.com/.test(i.target)) i.icon = 'https://www.google.com/s2/favicons?domain=stc.com.sa&sz=128'; }); data.stcIcon = true; save(); }
  if (!data.webIconsV2) { allItems().forEach((i) => { if (/youtube\.com\/s\/desktop/.test(i.icon || '')) delete i.icon; }); data.webIconsV2 = true; save(); }
  if (inElectron) allItems().filter((i) => isWeb(i.target) && !i.image && !i.icon).forEach((i) => webArt(i));
  firstRunSetup();
  setInterval(() => { if (!currentPageId) $('#title').textContent = greeting(); }, 60000);
})();

// While dragging something, holding it near the top or bottom edge scrolls the page (so a game can go all the way up the tier list)
(() => {
  let vy = 0, el = null, raf = 0;
  const scroller = (n) => { for (; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n; } return document.scrollingElement; };
  const step = () => { if (!vy || !el) { raf = 0; return; } el.scrollTop += vy; raf = requestAnimationFrame(step); };
  document.addEventListener('dragover', (e) => {
    const h = window.innerHeight, edge = Math.min(140, h * 0.18);
    vy = e.clientY < edge ? -Math.ceil((edge - e.clientY) / 6) : e.clientY > h - edge ? Math.ceil((e.clientY - (h - edge)) / 6) : 0;
    if (vy) { el = scroller(e.target); if (!raf) raf = requestAnimationFrame(step); }
  }, true);
  const stop = () => { vy = 0; };
  document.addEventListener('dragend', stop, true); document.addEventListener('drop', stop, true);
})();

// ---------- The small logo by the clock, and what closing the window does ----------
const trayTell = () => { // (main.js draws it: the song's name and buttons are in its menu)
  if (!data?.settings) return; const T = window.Tunes?.on() ? window.Tunes.state() : null, S = data.settings, o = { on: T ? !!T.on : !!spState.playing, any: T ? !!T.cur : !!(spState.running && spState.track), t: (T ? T.cur?.t : spState.track) || '', a: (T ? T.cur?.a : spState.artist) || '', en: S.lang === 'en', close: S.onClose || '', peek: S.songPeek !== false };
  const k = JSON.stringify(o); if (k !== trayTell.k) { trayTell.k = k; pv.trayState?.(o); }
};
if (inElectron) setInterval(keepAwake(trayTell), 3000);
pv.onAskClose?.(() => {
  pv.closeAnswer('asked'); document.querySelector('.close-ask')?.remove(); let how = ''; const d = document.createElement('dialog'); d.className = 'tn-ask close-ask';
  d.innerHTML = '<h2>تقفله نهائي؟</h2><p class="hint">تقدر تخليه شغال جنب الساعة تحت يمين: الأغاني تكمل، وتضغط الشعار ويرجع لك. وتغيّر اختيارك من الإعدادات ← متقدم.</p><div class="actions"><button class="btn ghost" data-h="quit">اقفله</button><button class="btn primary" data-h="tray">خله تحت يمين</button></div>';
  d.addEventListener('close', () => { d.remove(); pv.closeAnswer(how); }); d.querySelectorAll('[data-h]').forEach((b) => b.onclick = () => { how = b.dataset.h; data.settings.onClose = how; save(); trayTell(); d.close(); }); document.body.appendChild(d); d.showModal(); d.querySelector('[data-h="tray"]').focus();
});
pv.onHid?.(() => { if (openItem && !window.wvOff && !window.Party?.on) closeWeb(); }); // (the window is gone: an episode doesn't go on talking by itself. Its minute is kept)
pv.onSave?.(() => { if (openItem) lastVideoState(); save(); });

// ---------- Closing: a goodbye, then the app really quits ----------
pv.onBye(() => {
  if (openItem) lastVideoState(); // the app closed in the middle of an episode: its last seconds count too
  // a little "boo!" before closing (funny, not a horror film)
  const d = document.createElement('div'); d.id = 'byeScreen'; d.className = 'boo';
  const face = null;
  d.innerHTML = `<div class="boo-face"></div><h1 class="boo-t">بـــــخ! 👻</h1><p class="boo-s">هههه خوفتك؟ مع السلامة${data?.user?.name ? ' يا ' + esc(data.user.name) : ''} 👋</p>`;
  if (face) { face.classList.remove('ak-face'); face.classList.add('boo-svg'); d.querySelector('.boo-face').appendChild(face); }
  document.body.appendChild(d);
  try { // a short "boo" sound, made right here (no file)
    const c = new AudioContext(), o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(180, c.currentTime); o.frequency.exponentialRampToValueAtTime(90, c.currentTime + 0.45);
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.55);
  } catch {}
  requestAnimationFrame(() => d.classList.add('show'));
  setTimeout(() => d.classList.add('laugh'), 900);
  setTimeout(() => pv.quitNow(), 2300);
});

// ---------- Updates go in by themselves (main.js decides when; this says whether you're in the middle of something) ----------
const hiddenPage = () => document.hidden;
window.sbBusy = async (opening) => {
  if (!data) return 'loading';
  if (!$('#webWrap').hidden || window.wvOff) return 'watching';
  if ([...document.querySelectorAll('video,audio')].some((v) => !v.paused && !v.muted && !v.ended)) return 'playing';
  if ((musWv || window.Tunes?.away()) && (spState.playing || window.Tunes?.state().on)) return 'music';
  if (window.Party?.on) return 'party';
  if (document.querySelector('dialog[open]')) return 'dialog';
  if (Object.values(emuRows).some((r) => ['download', 'extract', 'wait'].includes(r.step))) return 'emulators';
  if (dlBusy > Date.now()) return 'download';
  if (keepJobs.size) return 'packing a game';
  if (window.MoveGame?.busy) return 'moving a game';
  if (currentPageId && page()?.type === 'jalsa' && !hiddenPage()) return 'party game';
  if (await pv.torActive?.().catch(() => 0)) return 'torrent';
  if (opening && (currentPageId || document.activeElement?.matches?.('input,textarea'))) return 'in use';
  return '';
};
let dlBusy = 0; pv.onDownload?.((m) => { dlBusy = m.state === 'done' || m.state === 'fail' ? 0 : Date.now() + 30000; });
pv.onUpdate(() => {
  try { localStorage.setItem('sb-return', JSON.stringify({ page: currentPageId, at: Date.now() })); } catch {}
  const b = document.createElement('div'); b.className = 'upd-cover'; b.innerHTML = '<div><b>⬆️ يتحدّث البرنامج</b><span>ثواني ويرجع لحاله</span></div>'; document.body.appendChild(b);
});
async function backFromUpdate() { // back on the page you were on
  let r = null; try { r = JSON.parse(localStorage.getItem('sb-return')); localStorage.removeItem('sb-return'); } catch {}
  if (!(await pv.updateWas?.().catch(() => false))) return;
  if (r?.page && Date.now() - r.at < 120000 && page(r.page) && !currentPageId) goPage(r.page);
  pv.log(`back after an update, page ${currentPageId || 'home'}`);
  toast('✓ تحدّث البرنامج لآخر نسخة', 4000);
}

// ---------- Phone remote: settings + what the phone sees + what it asks for ----------
async function drawRemote(r) {
  r ||= await pv.remoteInfo();
  $('#remoteOn').checked = !!r.on;
  $('#remoteBox').innerHTML = r.on ? `<div class="share-body"><div class="qr">${r.qr || ''}</div><div><p class="hint">صوّره بكاميرا الجوال، أو افتح:</p><b dir="ltr" class="share-url">${esc(r.url || '')}</b><p class="hint">نصيحة: من الجوال اضغط "إضافة للشاشة الرئيسية" ويصير مثل تطبيق. ولو تغيّر عنوان الكمبيوتر، الصفحة نفسها تعرض لك الرابط الثابت (باسم جهازك) عشان ما تحتاج تصوّر من جديد.</p>${r.fixed ? `<p class="hint">الرابط الثابت: <b dir="ltr">${esc(r.fixed)}</b></p>` : ''}<button class="btn ghost sm" id="remoteNew">🚫 اطرد كل الأجهزة (رابط جديد)</button></div></div>` : '';
  $('#remoteNew')?.addEventListener('click', async () => { if (!confirm('كل جوال أو جهاز يتحكم الحين بينطرد، والرابط القديم يوقف. الرابط الجديد تلقاه هنا. أكمّل؟')) return; drawRemote(await pv.remoteNewKey()); toast('🚫 انطردت كل الأجهزة، وهذا رابطك الجديد'); });
  $('#remoteNetOn').checked = !!r.net; $('#remoteNetOn').disabled = !r.on;
  $('#remoteNetBox').innerHTML = r.on && r.net ? `<div class="share-body"><div class="qr">${r.netQr || ''}</div><div><p class="hint">هذا الرابط يشتغل من أي مكان (البرنامج لازم يكون شغّال على الكمبيوتر). الصور والحلقات تفتح بس على شبكة البيت.</p><b dir="ltr" class="share-url">${esc(r.netUrl || '')}</b></div></div>` : '';
  remoteNet(r.on && r.net, r.key);
  drawNtfy(r);
  try { drawDevs(r); } catch {}
}
$('#remoteNetOn').onchange = async () => { const r = await pv.remoteNet($('#remoteNetOn').checked); drawRemote(r); };
// download finished → a note on the phone (free ntfy app, a secret topic made for this PC)
function drawNtfy(r) {
  const c = $('#remoteNtfy'), box = $('#remoteNtfyBox'); if (!c || !box) return;
  c.checked = !!r.ntfyOn;
  box.innerHTML = r.ntfyOn && r.ntfy ? `<p class="hint">نزّل تطبيق <b>ntfy</b> (مجاني، آيفون وأندرويد)، اضغط <b>+</b> واكتب هالاسم بالضبط:</p><b dir="ltr" class="share-url">${esc(r.ntfy)}</b><p class="hint">أو افتح من الجوال: <span dir="ltr">ntfy.sh/${esc(r.ntfy)}</span>. وصلتك رسالة تجربة الحين. لا تعطي الاسم لأحد.</p>` : '';
}
// 🔒 the PIN the phone asks for before the PC controls
const drawDevs = (r) => { const el = $('#remoteDevs'); if (!el) return; const ds = r?.devices || []; const ago = (x) => { const m = Math.round((Date.now() - x) / 60000); return m < 2 ? 'الحين' : m < 60 ? `قبل ${cnt(m, 'دقيقة')}` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : new Date(x).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn')); };
  el.innerHTML = ds.length ? `<p class="hint">📱 الأجهزة اللي استخدمت الرابط (🏠 من البيت، 🌍 من برا):</p>${ds.map((d) => `<div class="hint">${d.via === 'wifi' ? '🏠' : '🌍'} <b dir="auto">${esc(d.name)}</b> — آخر مرة ${ago(d.last)}</div>`).join('')}` : ''; };
const drawPin = (r) => { const el = $('#remotePinState'); drawDevs(r); if (el) el.textContent = r?.pinSet ? '✓ فيه رمز محفوظ. اكتب رمز جديد وتغيّره، أو خلها فاضية واحفظ عشان تشيله.' : '⚠ ما فيه رمز، فالتحكم من الجوال مقفول لين تحط واحد.'; };
pv.remoteInfo?.().then(drawPin).catch(() => {});
$('#deckOpen') && ($('#deckOpen').onclick = () => window.DeckEditor?.open());
$('#remotePinGo') && ($('#remotePinGo').onclick = async () => { const r = await pv.remotePin?.($('#remotePin').value.trim()); if (r?.error) { toast(r.error); return; } $('#remotePin').value = ''; drawPin(r); toast(r?.pinSet ? '🔒 انحفظ الرمز' : 'انشال الرمز'); });
$('#remoteNtfy') && ($('#remoteNtfy').onchange = async () => { const r = await pv.remoteNtfy?.($('#remoteNtfy').checked); if (r) drawNtfy(r); });
// ⚡ direct line to the phone for big files (WebRTC): the relay only carries the hello; the file then goes straight
// from this PC to the phone. If the networks can't see each other, the phone falls back to the relay by itself.
const RTC_CFG = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const rtcPeers = new Set();
const iceDone = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
// a piece of a video for the phone away from home: a line saying what it is, then its bytes (each packet starts with the piece's number)
async function wvLine(ch, q) {
  ch._drop ||= new Set();
  const r = await pv.remoteBytes({ tok: q.tok, u: q.u, r: q.r }).catch(() => null);
  try {
    if (ch._drop.delete(q.id) || ch.readyState !== 'open') return;
    if (!r?.ok) { ch.send(JSON.stringify({ t: 'wve', id: q.id, st: r?.st || 0 })); return; }
    const b = r.buf, MSG = 48 * 1024;
    ch.send(JSON.stringify({ t: 'wvh', id: q.id, tot: r.tot || 0, len: b.length, url: r.url, st: r.st }));
    ch.bufferedAmountLowThreshold = 1 << 20;
    for (let o = 0; o < b.length; o += MSG) {
      while (ch.bufferedAmount > 4 << 20 && ch.readyState === 'open') await new Promise((res) => { const t = setTimeout(res, 1000); ch.addEventListener('bufferedamountlow', () => { clearTimeout(t); res(); }, { once: true }); });
      if (ch.readyState !== 'open' || ch._drop.delete(q.id)) return;
      const p = new Uint8Array(4 + Math.min(MSG, b.length - o)); new DataView(p.buffer).setUint32(0, q.id); p.set(b.subarray(o, o + MSG), 4);
      ch.send(p);
    }
  } catch (e) { pv.log('phone video line: ' + e.message); }
}
async function rtcAnswer(body) {
  if (!body?.sdp || rtcPeers.size > 9) return { ok: false };
  const pc = new RTCPeerConnection(RTC_CFG); rtcPeers.add(pc);
  const bye = () => { try { pc.close(); } catch {} rtcPeers.delete(pc); };
  setTimeout(() => { if (pc.connectionState !== 'connected') bye(); }, 30000);
  let shaky = 0; // a short drop comes back by itself: only a long one ends the line
  pc.onconnectionstatechange = () => { clearTimeout(shaky); if (/failed|closed/.test(pc.connectionState)) bye(); else if (pc.connectionState === 'disconnected') shaky = setTimeout(bye, 12000); };
  pc.ondatachannel = (ev) => {
    const ch = ev.channel; ch.binaryType = 'arraybuffer';
    ch.onmessage = async (m) => {
      let q; try { q = JSON.parse(m.data); } catch { return; }
      if (q.t === 'wv') { wvLine(ch, q); return; } // a piece of the episode you're watching on the phone
      if (q.t === 'wvx') { ch._drop?.add(q.id); return; }
      if (q.t !== 'get') return;
      try {
        const info = await pv.remoteCall('cmd', { type: 'fileInfo', id: q.id, small: !!q.small });
        if (!info?.ok) { ch.send(JSON.stringify({ t: 'err', msg: info?.msg || '' })); return; }
        ch.send(JSON.stringify({ t: 'info', size: info.size, name: info.name, mime: info.mime }));
        pv.log('phone: direct line, sending ' + info.name + ' ' + Math.round(info.size / 1048576) + 'MB');
        ch.bufferedAmountLowThreshold = 1 << 20;
        const PIECE = 512 * 1024, MSG = 64 * 1024;
        for (let off = Math.max(0, Math.min(info.size, +q.off || 0)); off < info.size && ch.readyState === 'open';) {
          const r = await pv.remoteCall('cmd', { type: 'fileChunk', id: q.id, small: !!q.small, off, len: PIECE });
          if (!r?.ok) throw new Error('read');
          const bin = atob(r.d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          if (!u.length) throw new Error('short'); off += u.length; // move on by what was actually read (the reader hands back at most 512 KB)
          for (let o = 0; o < u.length; o += MSG) {
            if (ch.bufferedAmount > 8 << 20) await new Promise((res) => { ch.onbufferedamountlow = () => { ch.onbufferedamountlow = null; res(); }; });
            ch.send(u.subarray(o, o + MSG));
          }
        }
        ch.send(JSON.stringify({ t: 'end' }));
      } catch (e) { try { ch.send(JSON.stringify({ t: 'err', msg: e.message })); } catch {} }
    };
  };
  await pc.setRemoteDescription({ type: 'offer', sdp: String(body.sdp) });
  await pc.setLocalDescription(await pc.createAnswer());
  await iceDone(pc);
  return { ok: true, sdp: pc.localDescription.sdp };
}
// "from anywhere": the phone talks through a free relay; the app here answers it (same key as the Wi-Fi link)
let rnet = null;
pv.onBeat?.(() => rnet?.beat()); // (main.js says when: every 20 s, during a game too. The server lets go of a line that's silent for a minute)
function remoteNet(on, key) {
  if (!on || !key) { rnet?.close(); rnet = null; return; }
  if (rnet && rnet.key === key) return;
  rnet?.close();
  const o = { key, ws: null, closed: false, tries: 0, up: 0, close() { this.closed = true; try { this.ws?.close(); } catch {} } };
  rnet = o;
  let me = '', lock = null; const took = new Map(); // (questions already answered: the same one sent again by someone in the middle is dropped)
  const say = (dst, sb) => o.ws?.readyState === 1 && o.ws.send(JSON.stringify({ type: 'CANDIDATE', dst, payload: { type: 'data', candidate: { candidate: '', sdpMid: '0', sdpMLineIndex: 0 }, sb, connectionId: 'sb' } }));
  // "I'm here", now and then: all it takes for the phone to find the PC. (A note to ourselves used to go through the server too, to see that the line is
  // alive. The server throws out whoever does that now: the line broke and opened again every 40 seconds.) Words that don't leave the PC mean a dead line
  o.beat = () => {
    const ws = o.ws; if (o.closed || ws?.readyState !== 1) return;
    o.stuck = ws.bufferedAmount > 0 ? (o.stuck || 0) + 1 : 0; if (o.stuck > 2) { o.stuck = 0; pv.log('phone remote: the line went quiet, opening it again'); try { ws.close(); } catch {} ws.onclose?.(); return; }
    try { ws.send('{"type":"HEARTBEAT"}'); } catch {}
  };
  const connect = () => {
    if (o.closed) return;
    const ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${me}&token=${Math.random().toString(36).slice(2, 12)}&version=1.5.4`);
    o.ws = ws; o.stuck = 0;
    ws.onmessage = async (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { o.up = Date.now(); if (Date.now() - (remoteNet.told || 0) > 3600e3) { remoteNet.told = Date.now(); pv.log('phone remote: reachable from anywhere'); } }
      else if (m.type === 'ID-TAKEN') { ws.onclose = null; ws.close(); setTimeout(connect, 8000); }
      else if (m.type === 'CANDIDATE' && m.payload?.sb?.t === 'api') {
        const b = m.payload.sb, id = String(b.id); let q; try { q = await lock.open(b.e, 'q' + id); } catch { return; } // not locked with our key: not from your phone
        const now = Date.now(); if (took.has(id)) return; took.set(id, now); for (const [k, at] of took) { if (now - at < 700000) break; took.delete(k); }
        if (!remoteNet.seen) { remoteNet.seen = true; pv.log('phone remote: first call from anywhere (' + q.kind + ')'); }
        const r = !(Math.abs(now - q.at) < 300000) ? { clock: now } : q.kind === 'rtc' ? await rtcAnswer(q.body).catch((e) => ({ ok: false, msg: e.message })) : await pv.remoteCall(q.kind, q.body).catch(() => ({ ok: false }));
        const txt = await lock.seal(r, 'r' + id, q.z), size = 12000, n = Math.max(1, Math.ceil(txt.length / size));
        for (let i = 0; i < n; i++) say(m.src, { t: 'res', id, i, n, d: txt.slice(i * size, (i + 1) * size) }); // on the line that is open now (it may have been reopened while the PC was working on the answer)
      }
    };
    ws.onclose = () => { ws.onclose = null; if (o.closed) return; o.tries = o.up && Date.now() - o.up > 120000 ? 0 : o.tries + 1; o.up = 0; setTimeout(connect, Math.min(120000, 3000 * 2 ** Math.min(6, o.tries))); }; // (it breaks at once, again and again: asked less and less often)
  };
  SBLine(key).then((l) => { lock = l; me = l.id; connect(); }).catch((e) => pv.log('phone remote: ' + e.message));
}
setTimeout(() => { if (inElectron) pv.remoteInfo().then((r) => remoteNet(r.on && r.net, r.key)).catch(() => {}); }, 6000);
$('#remoteOn').onchange = async () => { const r = await pv.remoteSet($('#remoteOn').checked); drawRemote(r); pushRemote(); };
let remoteShows = [], remoteShowsAt = 0;
// a site that moved house (topcinema.guru → topcinema.fan): its old address now sends you to ads, so the phone gets
// the new one. Known from when the app followed the move; a site of the same name that moved counts too.
function siteNow(u) {
  try {
    const x = new URL(u), moves = data.siteMoves || {}, b = (h) => h.replace(/^www\./, '').split('.').slice(-2).join('.'), brand = (h) => b(h).split('.')[0];
    for (let i = 0; i < 4; i++) {
      const here = b(x.hostname);
      const kin = (x, y) => { let i = 0; while (i < x.length && x[i] === y[i]) i++; return x === y || i >= Math.max(6, Math.min(x.length, y.length) * 0.75); };
      const to = moves[here] || Object.values(moves).find((v) => kin(brand(v), brand(here)) && b(v) !== here && !moves[b(v)]);
      if (!to || b(to) === here) break; x.host = to;
    }
    return x.href;
  } catch { return u; }
}
window.showPoster = (dir) => remoteShows.find((x) => x.dir === dir)?.poster || '';
async function pushRemote() {
  const pic = (i) => (i.noArt ? '' : (i.image || i.hero || ''));
  // the phone shows games only: no launchers, installers, emulators, tools or web links, and nothing whose file is gone
  const notGame = (i) => (/launcher|setup|installer|benchmark|steamvr|source filmmaker|video player|soundtrack|dedicated server|\bsdk\b|redist|wallpaper engine|\btool\b/i.test(i.name) && !/minecraft/i.test(i.name))
    || /^(ryujinx|eden|yuzu|citron|sudachi|suyu|torzu|lichii|retroarch|dolphin|pcsx2|duckstation|rpcs3|ppsspp|cemu|xemu|xenia|azahar|melonds|mgba|flycast)$/i.test(i.name.trim())
    || /setup|install|unins/i.test(String(i.target || '').split(/[\\/]/).pop()) || isWeb(i.target);
  const gone = new Set(data.missing || []);
  const games = allItems().filter((i) => isGameItem(i) && !i.owned && !i.store && !notGame(i) && !gone.has(i.id)).sort((a, b) => (a.pinTop ? 0 : 1) - (b.pinTop ? 0 : 1) || (a.pinTop || 0) - (b.pinTop || 0)).slice(0, 400).map((i) => ({ id: i.id, name: i.name, img: pic(i), sid: /^steam:\/\/rungameid\/(\d+)/.exec(i.target || '')?.[1] || '' }));
  const lib = [
    ...(data.torLib || []).filter((t) => t.state !== 'done').map((t) => ({ id: t.id, name: t.title, img: t.image || '', tor: true, state: t.state, pct: t.pct })),
    ...allItems().filter((i) => isGameItem(i) && i.owned && !notGame(i)).slice(0, 300).map((i) => ({ id: i.id, name: i.name, img: pic(i), owned: true, sid: /^steam:\/\/(?:install|rungameid)\/(\d+)/.exec(i.target || '')?.[1] || '' })),
  ];
  const w = page('watch');
  // what you carry on with can sit on any page (sites, a page you made), not only "watch": those go too, marked x
  const hid0 = data.homeHide?.resume || {}, going = (i) => isWeb(i.target) && i.lastUrl && (i.lastUrl !== i.target || i.lastTime) && !(hid0[i.id] && (i.lastOpened || 0) <= hid0[i.id]);
  const onWatch = new Set((w?.items || []).map((i) => i.id));
  const watch = [...(w?.items || []), ...allItems().filter((i) => !onWatch.has(i.id) && going(i)).sort((x, y) => (y.lastOpened || 0) - (x.lastOpened || 0)).slice(0, 8)].map((i) => ({ id: i.id, x: !onWatch.has(i.id), at: going(i) ? i.lastOpened || 0 : 0, dur: i.lastDuration || 0, now: openItem === i && !$('#webWrap').hidden, name: i.name, img: i.noArt ? '' : itemPic(i) || i.hero || '', url: isWeb(i.lastUrl || i.target) ? siteNow(i.lastUrl || i.target) : '', home: isWeb(i.target) ? siteNow(i.target) : '', note: i.lastNote || '', ep: epOf(i.lastNote, i.lastUrl), time: i.lastTime || 0, fav: !!i.fav }));
  if (window.Series && Date.now() - remoteShowsAt > 10 * 60000 && !window.SB_PAUSED?.()) { // looking through the folders can take a while (a sleeping disk): the phone gets the rest now, the shows after
    remoteShowsAt = Date.now(); (async () => {
    let mine = []; try { mine = w?.folders?.length ? await Series.scanAll() : []; } catch {}
    // plus what you downloaded (Downloads, Videos, the torrent folder), even without adding a folder
    let local = []; try { local = (await pv.videosLocal?.([...(w?.folders || []), ...mine.map((x) => x.dir)])) || []; } catch {}
    const seen = new Set(mine.map((x) => x.dir.toLowerCase()));
    const hid = new Set((data.hiddenShows || []).map((d) => d.toLowerCase()));
    remoteShows = [...mine, ...local.filter((x) => !seen.has(x.dir.toLowerCase()))].filter((x) => !hid.has(x.dir.toLowerCase()));
    pushRemote(); })().catch(() => {});
  }
  const shows = remoteShows.map((sh) => ({ dir: sh.dir, name: sh.name, poster: sh.poster || '', eps: sh.episodes.slice(0, 300).map((e) => { const p = Series.progOf(e.file); return { file: e.file, name: e.name.replace(/\.[^.]+$/, ''), t: p?.t || 0, d: p?.d || 0, at: p?.at || 0 }; }) }));
  // only real downloads: running now (the downloader saw it in the last 2 minutes), or finished/failed in the last day, and not cleared
  const torrents = (data.torLib || []).filter((t) => !t.cleared && (t.state === 'downloading' ? Date.now() - (t.seenAt || 0) < 120000 : (t.state === 'done' || t.state === 'dead') && Date.now() - (t.doneAt || t.seenAt || 0) < 864e5)).slice(0, 20).map((t) => ({ id: t.id, title: t.title, state: t.state, pct: t.pct, paused: !!t.paused, ...(torLive.get(t.id) || {}) }));
  const shots = window.Shots?.recent?.(300) || [];
  // the battery of the controllers and headsets (shown fixed at the top of the phone page) and your Spotify playlists (playable on the phone itself)
  const bat = window.Pad?.chips?.() || [];
  const spl = (data.spLists || []).map((x) => ({ name: x.name, icon: x.icon || '🎵', uri: String(x.uri || ''), url: String(x.uri || '').replace(/^spotify:collection:tracks$/, 'https://open.spotify.com/collection/tracks').replace(/^spotify:(playlist|album|artist|track|show|episode):(\w+).*$/, 'https://open.spotify.com/$1/$2') })).filter((x) => /^https:/.test(x.url));
  pv.remoteState({ acc: getComputedStyle(document.body).getPropertyValue('--accent').trim(), games, lib, watch, shows, shots, torrents, bat, spl, spWeb: !!data.settings.spWeb, musicApp: musicNow()?.id || 'spotify', ytl: (data.ytLists || []).map((l) => (l.tracks.some((x) => /^\w\w:/.test(x.v)) ? { ...l, tracks: l.tracks.map((x) => (/^\w\w:/.test(x.v) ? { ...x, v: '' } : x)) } : l)), ytStats: ytLite(), /* (the phone plays from YouTube only) */ name: data.user?.name || '', lang: data.settings.lang || 'ar' });
}
let phoneAt = 0; setInterval(() => { if (Date.now() - phoneAt < 90000) pushRemote(); }, 15000); setInterval(() => pushRemote(), 10 * 60000); setTimeout(pushRemote, 4000); // (the phone's page is open: kept fresh. It isn't: what changes is sent when it changes, and that's all)
 setTimeout(() => { if (data?.settings?.ytKey) pv.remoteYtKey?.(data.settings.ytKey); }, 2500);
// keep each stored track tiny
// listening stats, for a year-end recap — counts only what plays inside Silver Bullet
function ytLite() {
  const st = data.ytStats; const week = ytWeekMin();
  if (!st) return { week, total: 0, songs: [], artists: [] };
  let total = 0; for (const k in st.days) total += st.days[k][0];
  const top = (o) => Object.entries(o || {}).sort((a, b) => b[1].sec - a[1].sec).slice(0, 8);
  return { week, total: Math.round(total / 60), songs: top(Object.fromEntries(Object.entries(st.songs || {}).filter(([v]) => !/^\w\w:/.test(v)))).map(([v, x]) => ({ v, t: x.t, a: x.a, n: x.n, m: Math.round(x.sec / 60) })), artists: top(st.artists).map(([a, x]) => ({ a, n: x.n, m: Math.round(x.sec / 60) })) };
}
function ytWeekMin() { const st = data.ytStats; if (!st) return 0; let s = 0; for (let i = 0; i < 7; i++) { const d = st.days[ytDayKey(Date.now() - i * 864e5)]; if (d) s += d[0]; } return Math.round(s / 60); }
window.ytStats = () => data.ytStats || { days: {}, songs: {}, artists: {} };
pv.onRemote((c) => {
  // where you got to, from the phone: the PC opens that episode (at that minute) next time
  if (c.type === 'webProg') {
    const f = findItem(c.id); if (!f || !isWeb(c.url)) return;
    const it = f.item, ep = c.url !== it.lastUrl;
    it.lastUrl = c.url; if (c.t != null) it.lastTime = c.t; else if (ep) delete it.lastTime;
    if (c.d) it.lastDuration = c.d; else if (ep) delete it.lastDuration;
    if (ep) it.lastNote = '📱 ' + (c.t != null ? 'من الجوال' : 'حلقة من الجوال');
    if (it.lastTime > 5) keepSpot(it, pageKey(c.url), it.lastTime, it.lastDuration || 0);
    it.lastOpened = Date.now(); it._phoneAt = Date.now(); save();
    clearTimeout(window._wpT); window._wpT = setTimeout(() => { pushRemote(); if (ep && page()?.id === f.page.id) renderPage(); }, 1500);
    if (ep || !(Date.now() - (window._wpL || 0) < 60000)) { window._wpL = Date.now(); pv.log(`phone: progress ${it.name} ${c.t ?? ''}`); }
    return;
  }
  // started on the phone while it was playing here: this one waits
  if (c.type === 'webPause') { if (openItem?.id === c.id && (window.wvOff || !$('#webWrap').hidden)) { try { pv.videoCtl($('#wvHost webview').getWebContentsId(), 'pause'); } catch {} } return; }
  if (c.type === 'musicOpen') { openSpotify(); const m = musicNow(); if (m?.kind === 'app' && m.id !== 'spotify') openMusicApp(m); return; }
  if (c.type === 'musicPlay') { if (c.uri) return void playList({ uri: c.uri, name: c.name || '' }); const x = (data.spLists || [])[c.i]; if (x) playList(x); return; }
  if (c.type === 'musicFind') { const m = musicNow(); if (window.Tunes?.on()) return void window.Tunes.find(c.q); if (m?.search) { if (musWv) musLoad(m.search + encodeURIComponent(c.q)); else (data.settings.musicAt ||= {})[m.id] = m.search + encodeURIComponent(c.q); goPage('music'); } else if (m) openMusicApp(m); return; }
  if (c.type === 'spAdd') { const items = c.items || [{ uri: c.uri, name: c.name, icon: c.icon || '🎵' }]; (data.spLists ||= []).push(...items.map((x) => ({ uri: x.uri, name: x.name, icon: x.icon || '🎵' }))); save(); window.drawSpLists?.(); toast(items.length > 1 ? `📱 🎵 انضافت ${items.length} قوائم` : `📱 🎵 انضافت "${items[0].name}" لقوائمك`); pushRemote(); return; }
  if (c.type === 'spDel') { const x = (data.spLists || [])[c.i]; if (x) { data.spLists.splice(c.i, 1); save(); window.drawSpLists?.(); toast(`📱 🗑 شلت "${x.name}"`); } pushRemote(); return; }
  if (c.type === 'spMove') { const L = data.spLists || []; if (L[c.from] && c.to >= 0 && c.to < L.length) { const [x] = L.splice(c.from, 1); L.splice(c.to, 0, x); save(); window.drawSpLists?.(); pushRemote(); } return; }
  // ---- YouTube music library (the phone plays; the PC just stores the lists and keeps the listening stats) ----
  if (c.type === 'phoneHere') { const was = phoneAt; phoneAt = Date.now(); if (phoneAt - was > 30000) pushRemote(); return; }
  if (c.type === 'ytAdd') { (data.ytLists ||= []).push({ name: c.name || 'قائمة', tracks: (c.tracks || []).map(ytTrim), cover: (c.tracks || [])[0]?.th || '' }); save(); window.Tunes?.sentLists?.(); toast(`📱 🎵 انضافت "${c.name}" (${(c.tracks || []).length} أغنية)`); pushRemote(); return; }
  if (c.type === 'ytAddTracks') { const L = (data.ytLists || [])[c.i]; if (L) { L.tracks.push(...(c.tracks || []).map(ytTrim)); if (!L.cover) L.cover = L.tracks[0]?.th || ''; save(); window.Tunes?.sentLists?.(); toast(`📱 ➕ ${(c.tracks || []).length} أغنية`); pushRemote(); } return; }
  if (c.type === 'ytRmTrack') { const L = (data.ytLists || [])[c.i]; if (L && L.tracks[c.ti]) { L.tracks.splice(c.ti, 1); save(); window.Tunes?.sentLists?.(); pushRemote(); } return; }
  if (c.type === 'ytDel') { const x = (data.ytLists || [])[c.i]; if (x) { data.ytLists.splice(c.i, 1); save(); window.Tunes?.sentLists?.(); toast(`📱 🗑 شلت "${x.name}"`); pushRemote(); } return; }
  if (c.type === 'ytMove') { const L = data.ytLists || []; if (L[c.from] && c.to >= 0 && c.to < L.length) { const [x] = L.splice(c.from, 1); L.splice(c.to, 0, x); save(); window.Tunes?.sentLists?.(); pushRemote(); } return; }
  if (c.type === 'ytRename') { const L = (data.ytLists || [])[c.i]; if (L && c.name) { L.name = c.name; save(); window.Tunes?.sentLists?.(); pushRemote(); } return; }
  if (c.type === 'ytPlayed') { ytStat(c); return; }
  if (c.type === 'fav') { const f = findItem(c.id); if (f) { f.item.fav = !!c.on; save(); if (page()?.id === f.page.id) renderPage(); pushRemote(); } return; }
  if (c.type === 'launch') { const f = findItem(c.id); pv.log('phone: open ' + (f ? f.item.name : 'missing ' + c.id)); if (f) {
    // already on the screen at that episode: it plays, instead of loading all over again (unless you moved on on the phone)
    if (openItem === f.item && (window.wvOff || !$('#webWrap').hidden) && !(f.item._phoneAt > (f.item._openAt || 0))) { try { pv.videoCtl($('#wvHost webview').getWebContentsId(), 'play'); } catch {} }
    else launchItem(f.item);
    toast(`📱 ${f.item.name} من الجوال`);
  } }
  else if (c.type === 'torAct') { // ⏸ / ▶ / ✕ on a torrent from the phone
    const t = (data.torLib || []).find((x) => x.id === c.id);
    if (t?.gid) pv.torAct(t.gid, c.act).then(() => {
      if (c.act === 'remove') { t.state = 'saved'; t.pct = 0; t.paused = false; delete t.gid; } else t.paused = c.act === 'pause';
      save(); pushRemote(); if (currentPageId === 'games' && gamesTab === 'tor') renderPage();
      toast(`📱 ${c.act === 'pause' ? '⏸ وقّفت' : c.act === 'resume' ? '▶ كمّلت' : '✕ لغيت'} ${t.title}`);
    });
  }
  else if (c.type === 'hideShow' && c.dir) { (data.hiddenShows ||= []).push(String(c.dir)); save(); remoteShowsAt = 0; pushRemote(); pv.log('phone: hid ' + c.dir); }
  else if (c.type === 'dlClear') { // "🧹 نظّف الكل" on the phone: finished, failed and stuck ones leave the list (the games stay)
    let n = 0;
    for (const t of data.torLib || []) {
      if (t.state === 'done' || t.state === 'dead') { if (!t.cleared) { t.cleared = true; n++; } }
      else if (t.state === 'downloading' && Date.now() - (t.seenAt || 0) > 120000) { t.state = 'saved'; t.pct = 0; n++; }
    }
    save(); pushRemote(); if (currentPageId === 'games' && gamesTab === 'tor') renderPage();
    pv.log('phone: downloads list cleared (' + n + ')');
  }
  else if (c.type === 'torDl') { const t = (data.torLib || []).find((x) => x.id === c.id); if (t && t.state === 'saved') pv.torAdd(t.file, { quiet: true }).then((r) => { if (r.ok) { t.state = 'downloading'; t.pct = 0; save(); toast(`📱 ⬇ بدأ تحميل ${t.title}`); if (currentPageId === 'games' && gamesTab === 'tor') renderPage(); } else toast('ما قدرت: ' + r.error); }); }
  else if (c.type === 'showPlay') { window.Series?.playFile(c.dir, c.file); toast('📱 من الجوال'); }
  else if (c.type === 'epProg') window.Series?.progress(c.dir, c.file, c.t, c.d);
  else if (c.type === 'toast') toast(c.msg);
});

// ---------- Shared torrents (a folder you share with your people) ----------
let torShareDir = '';
pv.torShareGet().then((d) => { torShareDir = d || ''; }).catch(() => {});
pv.onTorShare((f) => addToTorLib(f, false, true));

$('#setLang').onchange = () => window.I18n?.set($('#setLang').value);
$('#setPlayLimit') && ($('#setPlayLimit').onchange = async () => { await pv.playLimit?.(Number($('#setPlayLimit').value)); toast('⏱ انحفظ'); });
pv.playInfo?.().then((p) => { if (p && $('#setPlayLimit')) $('#setPlayLimit').value = String(p.limit || 0); }).catch(() => {});

// ---------- 📁 Shared folder tidies itself: an episode goes once you've watched it (on the PC or the phone page), or after two weeks ----------
async function tidyShared() {
  const list = await pv.sharedList?.().catch(() => null); if (!Array.isArray(list)) return;
  for (const f of list) {
    if (!f.src || f.up) continue; // only what we sent there, and not while it's still copying
    const p = window.Series?.progOf?.(f.src);
    const watched = p?.d && p.t / p.d > 0.9;
    const old = f.sentAt && Date.now() - f.sentAt > 14 * 864e5;
    if (watched || old) { const r = await pv.sharedDel(f.file, watched ? 'watched' : '14 days'); if (r?.ok) toast(`🗑 ${f.name} انحذفت من المجلد المشترك (${watched ? 'تابعتها' : 'مر أسبوعين'})`); }
  }
}
setTimeout(tidyShared, 90000); setInterval(tidyShared, 30 * 60 * 1000);

// ---------- Games tidy (once): every game opens with the right file, nothing twice ----------
// - the same game twice where one copy has no file left: the working one keeps the play time, rating and picture
// - an emulator listed twice (a second copy in Downloads): the one in the Emulators folder stays
// - a console game that dropped to "مكتبتي" while its file is still there (Retro Project had hidden it): back to the games
async function gamesFix() {
  const lines = [];
  for (const p of data.pages) for (const i of p.items || []) { const c = cleanLink(i.target); if (c !== i.target) { lines.push(`link fixed: ${i.name} ${i.target} -> ${c}`); i.target = c; } }
  const hasFile = (i) => !!(i.rom || i.target || i.emuId);
  const flat = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '');
  const merge = (keep, gone) => {
    keep.playtime = (keep.playtime || 0) + (gone.playtime || 0);
    for (const k of ['lastOpened', 'lastPlayed']) if ((gone[k] || 0) > (keep[k] || 0)) keep[k] = gone[k];
    for (const k of ['ratings', 'image', 'hero', 'genres', 'info']) if (!keep[k] && gone[k]) keep[k] = gone[k];
    if (gone.fav) keep.fav = true; if (gone.pinTop && !keep.pinTop) keep.pinTop = gone.pinTop;
  };
  for (const p of data.pages) {
    if (!['games', 'emu', 'owned'].includes(p.type)) continue;
    const groups = {};
    for (const i of p.items) (groups[flat(i.name)] ||= []).push(i);
    for (const list of Object.values(groups)) {
      if (list.length < 2) continue;
      const good = list.filter(hasFile);
      if (!good.length) continue;
      const keep = p.type === 'emu' ? (good.find((i) => /[\\/]Emulators[\\/]/i.test(i.target || '')) || good[0]) : good[0];
      const drop = list.filter((i) => i !== keep && (!hasFile(i) || (p.type === 'emu' && /[\\/]Downloads[\\/]/i.test(i.target || ''))));
      for (const g of drop) { merge(keep, g); p.items.splice(p.items.indexOf(g), 1); lines.push(`twice: ${keep.name} (kept ${keep.rom || keep.target})`); }
    }
  }
  const back = allItems().filter((i) => i.owned && i.romWas && !i.rom && !i.down); // not one you moved down yourself
  if (back.length && pv.pathsCheck) {
    const bad = new Set(((await pv.pathsCheck(back.map((i) => ({ id: i.id, rom: i.romWas })))) || []).map((x) => x.id));
    for (const i of back) if (!bad.has(i.id)) {
      i.rom = i.romWas; delete i.romWas; i.owned = false; delete i.down;
      if (data.removed) delete data.removed['rom:' + i.rom.toLowerCase()];
      lines.push(`file still there, back in the games: ${i.name}`);
    }
  }
  if (lines.length) { save(); render(); }
  pv.log('games tidy: ' + (lines.length ? lines.join(' | ') : 'nothing to fix'));
}
window.__gamesFix = gamesFix;

// ---------- A Steam game from "مكتبتي" that is now installed moves up to the installed games ----------
function promoteSteam(ids) {
  if (!data || !Array.isArray(ids)) return;
  const have = new Set(ids.map(String)); let moved = [];
  for (const p of data.pages) for (const i of [...p.items]) {
    const sid = i.owned && !i.down && /^steam:\/\/install\/(\d+)/.exec(i.target || '')?.[1];
    if (!sid || !have.has(sid)) continue;
    const twin = allItems().find((x) => !x.owned && x.target === `steam://rungameid/${sid}`);
    if (twin) { // the Steam sync already added it: keep one tile, with everything you gave it
      twin.playtime = (twin.playtime || 0) + (i.playtime || 0); if (i.ratings && !twin.ratings) twin.ratings = i.ratings; if (i.fav) twin.fav = true; if (!twin.image && i.image) twin.image = i.image;
      p.items.splice(p.items.indexOf(i), 1);
    } else { i.owned = false; i.target = `steam://rungameid/${sid}`; if (data.seen) delete data.seen[i.id]; } // shows as "جديد"
    moved.push(i.name);
  }
  if (!moved.length) return;
  save(); render(); pushRemote();
  pv.log('steam: installed now, moved out of the library: ' + moved.join(', '));
  toast(`✅ ${moved.join('، ')} صارت مثبتة`);
}
pv.onSteamInstalled?.(promoteSteam);
setTimeout(() => pv.steamInstalled?.().then(promoteSteam).catch(() => {}), 20000);

// ---------- "📊 وقتي": how much you play, and what ----------
// the last 7 days, per game (games opened from here, plus Steam time as it grows)
function weekGames() {
  const by = new Map();
  for (const x of data.playLog || []) {
    if (x.t < Date.now() - 7 * 864e5) continue;
    const f = findItem(x.id); if (!f) continue;
    const e = by.get(x.id) || { item: f.item, s: 0, n: 0 }; e.s += x.s; e.n++; by.set(x.id, e);
  }
  return [...by.values()].map((e) => ({ ...e, m: Math.round(e.s / 60) })).filter((e) => e.m > 0).sort((a, b) => b.m - a.m);
}
// once a week (Friday evening) the week's summary goes to the phone
function weeklyNote() {
  const d = new Date();
  if (d.getDay() !== 5 || d.getHours() < 18 || Date.now() - (data.weekNoteAt || 0) < 5 * 864e5) return;
  data.weekNoteAt = Date.now(); save();
  const wk = weekGames(); if (!wk.length) return;
  const total = wk.reduce((a, x) => a + x.m, 0);
  pv.phoneNote?.('📊 أسبوعك في الألعاب', `لعبت ${fmtTime(total)}. أكثر لعبة: ${wk[0].item.name} (${fmtTime(wk[0].m)})` + (wk[1] ? `، بعدها ${wk[1].item.name}` : ''));
}
setTimeout(weeklyNote, 60000); setInterval(weeklyNote, 30 * 60 * 1000);

// ---------- "🎁 عروض": free games now, and your wishlist with price-drop alerts ----------
async function renderDeals(seg) {
  const d = await pv.dealsGet(false).catch(() => ({ free: [], wish: [] }));
  if (currentPageId !== 'games' || gamesTab !== 'deals') return;
  const usd = (n) => (n == null ? '' : '$' + Number(n).toFixed(2));
  const ends = (t) => { const x = Date.parse(String(t).replace(' ', 'T')); if (!x) return ''; const days = Math.ceil((x - Date.now()) / 864e5); return days <= 0 ? 'آخر يوم' : days === 1 ? 'باقي يوم' : `باقي ${days} أيام`; };
  view.innerHTML = seg + `
    <h3 class="st-h">🎁 ببلاش الحين <button class="btn sm" id="dlRef">↻ حدّث</button></h3>
    <p class="hint">اضغط اللعبة يفتح صفحتها في المتجر، وتضيفها لحسابك من هناك وتصير لك للأبد.</p>
    <div class="dl-free">${(d.free || []).map((g) => `<button class="dl-g" data-url="${esc(g.url)}">${g.image ? `<img src="${esc(g.image)}" loading="lazy" alt="">` : ''}<b dir="auto">${esc(g.title)}</b><small>${esc(g.store)}${g.worth ? ` • كانت ${esc(g.worth)}` : ''}${g.ends ? ` • ${ends(g.ends)}` : ''}</small></button>`).join('') || '<div class="empty small">ما فيه ألعاب ببلاش الحين، أو ما قدرت أوصل للموقع. بيوصلك تنبيه أول ما تنزل وحدة.</div>'}</div>
    <h3 class="st-h">📉 قائمة أمنياتي</h3>
    <p class="hint">ضيف لعبة، وإذا نزل سعرها يوصلك تنبيه هنا وعلى الجوال. السعر من Steam، وإذا مو موجودة فيه من Epic أو GOG أو المتاجر الكبيرة بس. الأسعار بالدولار.</p>
    <div class="dl-add"><input id="dlQ" type="search" placeholder="اسم اللعبة بالإنجليزي…" dir="auto"><button class="btn primary" id="dlFind">دوّر</button></div>
    <div class="dl-res" id="dlRes"></div>
    <div class="st-list">${(d.wish || []).map((w) => `<div class="st-row dl-w" data-id="${esc(w.gameID)}">${w.thumb ? `<img src="${esc(w.thumb)}" alt="">` : '<span></span>'}<b dir="auto">${esc(w.title)}</b> <span class="st-t">${w.price == null ? '—' : usd(w.price)}</span><small>${w.store ? esc(w.store) + ' ' : w.price == null && w.checkedAt ? 'مو في المتاجر الكبيرة ' : ''}${w.retail && w.price != null && w.price < w.retail ? `خصم ${Math.round((1 - w.price / w.retail) * 100)}%` : ''}</small><button class="btn sm danger" data-un="${esc(w.gameID)}">✕</button></div>`).join('') || '<div class="empty small">القائمة فاضية</div>'}</div>`;
  view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { gamesTab = b.dataset.gt; renderPage(); });
  view.querySelectorAll('.dl-g').forEach((b) => b.onclick = () => pv.dealsOpen(b.dataset.url));
  view.querySelectorAll('.dl-w').forEach((r) => r.onclick = (e) => { if (e.target.closest('[data-un]')) return; const w = (d.wish || []).find((x) => x.gameID === r.dataset.id); const u = w?.url || (w?.dealID ? 'https://www.cheapshark.com/redirect?dealID=' + w.dealID : ''); if (u) pv.dealsOpen(u); });
  view.querySelectorAll('[data-un]').forEach((b) => b.onclick = async () => { await pv.dealsWish({ gameID: b.dataset.un }, false); toast('شلتها من القائمة'); renderDeals(seg); });
  $('#dlRef').onclick = async () => { $('#dlRef').disabled = true; await pv.dealsGet(true).catch(() => {}); renderDeals(seg); };
  const find = async () => {
    const q = $('#dlQ').value.trim(); if (!q) return;
    $('#dlRes').innerHTML = '<div class="empty small">أدوّر…</div>';
    const r = await pv.dealsSearch(q).catch(() => ({ error: 1 }));
    if (!Array.isArray(r)) { $('#dlRes').innerHTML = '<div class="empty small">ما قدرت أوصل لموقع الأسعار، جرّب بعدين</div>'; return; }
    $('#dlRes').innerHTML = r.map((g, i) => `<button class="dl-pick" data-i="${i}">${g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : ''}<b dir="auto">${esc(g.title)}</b><small>${g.store ? `${usd(g.price)} • ${esc(g.store)}` : 'مو في المتاجر الكبيرة'}</small><span>＋</span></button>`).join('') || '<div class="empty small">ما لقيت شي بهالاسم</div>';
    $('#dlRes').querySelectorAll('.dl-pick').forEach((b) => b.onclick = async () => { const g = r[b.dataset.i]; await pv.dealsWish(g, true); toast(`📉 ضفت ${g.title}: بنبهك إذا نزل سعرها`); renderDeals(seg); });
  };
  $('#dlFind').onclick = find; $('#dlQ').onkeydown = (e) => { if (e.key === 'Enter') find(); };
}
// every game you played and its hours, no limit: search, order, and which stretch of time
let hoursOn = false; const hours = { q: '', by: 'time', days: 0 };
function renderHours(seg) {
  const PER = [[0, 'كل الوقت'], [365, 'آخر سنة'], [30, 'آخر ٣٠ يوم'], [7, 'آخر ٧ أيام']], BY = [['time', 'الأكثر لعب'], ['last', 'آخر ما لعبت'], ['name', 'الاسم']];
  const from = Date.now() - hours.days * 864e5, inLog = new Map();
  if (hours.days) for (const x of data.playLog || []) if (x.t >= from) inLog.set(x.id, (inLog.get(x.id) || 0) + x.s);
  const all = allItems().filter((i) => isGameItem(i)).map((i) => ({ i, m: hours.days ? Math.round((inLog.get(i.id) || 0) / 60) : playMinutes(i) })).filter((x) => x.m > 0);
  const byTime = (a, b) => b.m - a.m; all.sort(byTime); all.forEach((x, n) => { x.n = n + 1; });
  const max = all[0]?.m || 1, total = all.reduce((t, x) => t + x.m, 0);
  if (hours.by === 'last') all.sort((a, b) => (b.i.lastPlayed || 0) - (a.i.lastPlayed || 0) || byTime(a, b));
  if (hours.by === 'name') all.sort((a, b) => byName(niceName(a.i.name), niceName(b.i.name)));
  const when = (t) => !t ? '' : new Date(t).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short', year: 'numeric' });
  view.innerHTML = seg + `<div class="sp-head"><button class="btn ghost sm" id="hrBack">→ رجوع لوقتي</button><div><b>كل ساعات لعبي</b><small>${cnt(all.length, 'لعبة')} • <bdi>${fmtTime(total)}</bdi></small></div><span class="spacer"></span>
      <label class="pg-search"><span>🔍</span><input id="hrQ" type="search" autocomplete="off" placeholder="دوّر على لعبة…" value="${esc(hours.q)}"></label></div>
    <div class="chips">${PER.map(([d, t]) => `<button class="chip ${hours.days === d ? 'on' : ''}" data-days="${d}">${t}</button>`).join('')}<span class="hr-gap"></span>${BY.map(([k, t]) => `<button class="chip ${hours.by === k ? 'on' : ''}" data-by="${k}">${t}</button>`).join('')}</div>
    <div class="st-list hr-list">${all.map(({ i, m, n }) => `<div class="st-row" tabindex="0" data-item="${i.id}" data-name="${esc(`${i.name} ${niceName(i.name)}`.toLowerCase())}"><span class="st-n">${n}</span>${coverHtml(i, 'hr-cov')}<b dir="auto">${esc(niceName(i.name))}</b><span class="st-bar"><i style="width:${Math.max(2, Math.round((m / max) * 100))}%"></i></span><span class="st-t">${fmtTime(m)}</span><small>${i.lastPlayed ? 'آخر مرة ' + when(i.lastPlayed) : ''}</small></div>`).join('') || '<div class="empty">ما لعبت شي بهالفترة.</div>'}</div>
    <div class="empty small" id="hrNone" hidden>ما لقيت شي بهالاسم</div>
    ${hours.days ? '<p class="hint">الفترات من سجل البرنامج، فاللي لعبته قبل ما تستخدمه يطلع في "كل الوقت" بس.</p>' : ''}`;
  wireImages(view);
  const again = () => renderHours(seg), find = () => { let n = 0; view.querySelectorAll('.hr-list .st-row').forEach((x) => { x.hidden = !x.dataset.name.includes(hours.q.trim().toLowerCase()); if (!x.hidden) n++; }); $('#hrNone').hidden = !!n || !all.length; };
  view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { hoursOn = false; gamesTab = b.dataset.gt; renderPage(); });
  $('#hrBack').onclick = () => { hoursOn = false; renderPage(); };
  $('#hrQ').oninput = (e) => { hours.q = e.target.value; find(); }; $('#hrQ').onkeydown = (e) => e.stopPropagation(); if (hours.q) find();
  view.querySelectorAll('[data-days]').forEach((b) => b.onclick = () => { hours.days = +b.dataset.days; again(); });
  view.querySelectorAll('[data-by]').forEach((b) => b.onclick = () => { hours.by = b.dataset.by; again(); });
  view.querySelectorAll('.hr-list .st-row').forEach((x) => { x.onclick = () => { const f = findItem(x.dataset.item); if (f) window.openDetail?.(f.item); }; x.onkeydown = (e) => { if (e.key === 'Enter') x.click(); }; });
}
function renderStats(seg) {
  if (hoursOn) return renderHours(seg);
  const pic = (i) => (i.noArt ? '' : (i.image || i.hero || '')); // the top game's picture (was only defined inside pushRemote: the stats page crashed)
  const games = allItems().filter((i) => isGameItem(i) && playMinutes(i) > 0).sort((a, b) => playMinutes(b) - playMinutes(a));
  const total = games.reduce((a, i) => a + playMinutes(i), 0);
  const log = data.playLog || [];
  const since = (days) => Math.round(log.filter((x) => x.t > Date.now() - days * 864e5).reduce((a, x) => a + x.s, 0) / 60);
  const week = since(7), month = since(30);
  // last 14 days, minutes per day
  const days = Array.from({ length: 14 }, (_, k) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - k)); const a = d.getTime(), b = a + 864e5; return { d, m: Math.round(log.filter((x) => x.t >= a && x.t < b).reduce((s, x) => s + x.s, 0) / 60) }; });
  const maxD = Math.max(1, ...days.map((x) => x.m)), max = Math.max(1, ...games.map(playMinutes));
  const when = (t) => !t ? '' : new Date(t).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short' });
  const wk = weekGames();
  const wkMax = Math.max(1, ...wk.map((x) => x.m));
  // 🎁 your year, Spotify-Wrapped style: the headline numbers from this year's play log, with your #1 game
  const yr = new Date().getFullYear(), yStart = new Date(yr, 0, 1).getTime();
  const yLog = log.filter((x) => x.t >= yStart), byG = {};
  for (const x of yLog) byG[x.id] = (byG[x.id] || 0) + x.s;
  const yAll = Object.entries(byG).map(([id, s]) => { const f = findItem(id); return { item: f?.item, emu: f?.page?.type === 'emu', m: Math.round(s / 60) }; }).filter((x) => x.item && x.m > 0).sort((a, b) => b.m - a.m);
  // time in an emulator opened by itself (PCSX2, a launcher…) is its own line, not a "game" in the top five
  const yTop = yAll.filter((x) => !x.emu), yEmu = yAll.filter((x) => x.emu), yEmuMin = yEmu.reduce((a, x) => a + x.m, 0);
  const yMin = yAll.reduce((a, x) => a + x.m, 0) || total; // the log is capped, so fall back to all-time when it's short
  const yGames = yTop.length || games.length;
  const yDays = new Set(yLog.map((x) => new Date(x.t).toDateString())).size;
  const yWatch = Math.round(Object.entries(data.watchLog || {}).filter(([k]) => +String(k).split('-')[0] === yr).reduce((a, [, day]) => a + Object.values(day).reduce((s, e) => s + (e[0] || 0), 0), 0) / 60);
  const gamesOnly = games.filter((i) => findItem(i.id)?.page?.type !== 'emu');
  const top1 = yTop[0] || (gamesOnly[0] ? { item: gamesOnly[0], m: playMinutes(gamesOnly[0]) } : null);
  const cell = (b, s) => `<div><div style="font-size:18px;font-weight:800">${b}</div><div style="opacity:.85;font-size:12px">${s}</div></div>`;
  const wrap = (yMin > 0 || top1) ? `<div id="yearCard" style="position:relative;margin:12px 0;padding:18px;border-radius:18px;background:linear-gradient(135deg,#6d28d9,#db2777,#f59e0b);color:#fff;box-shadow:0 10px 30px #0005">
    ${inElectron ? `<button type="button" class="btn ghost" id="yearShare" style="position:absolute;top:14px;inset-inline-end:14px;color:#fff;border-color:#ffffff66;background:#0003">📤 صورة للمشاركة</button>` : ''}
    <div style="font-size:20px;font-weight:800;margin-bottom:12px">🎁 ملخص سنتك ${yr}</div>
    ${top1 ? `<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">${pic(top1.item) ? `<img src="${esc(pic(top1.item))}" style="width:64px;height:84px;object-fit:cover;border-radius:10px;box-shadow:0 4px 12px #0007" alt="">` : ''}<div><div style="opacity:.85;font-size:13px">👑 أكثر لعبة لعبتها</div><div dir="auto" style="font-size:20px;font-weight:800">${esc(top1.item.name)}</div><div style="opacity:.9">${fmtTime(top1.m)}</div></div></div>` : ''}
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center">${cell(fmtTime(yMin), 'لعب')}${cell(yGames, 'لعبة')}${cell(yDays, 'يوم')}${cell(fmtTime(yWatch), '📺 مشاهدة')}</div>
    ${yTop.length > 1 ? `<div style="margin-top:14px;display:flex;flex-direction:column;gap:6px">${yTop.slice(0, 5).map((x, n) => `<div style="display:flex;gap:8px;align-items:center;background:#ffffff22;border-radius:8px;padding:6px 10px"><span style="font-weight:800;width:18px">${n + 1}</span><b dir="auto" style="flex:1">${esc(x.item.name)}</b><span style="opacity:.9">${fmtTime(x.m)}</span></div>`).join('')}</div>` : ''}
    ${yEmuMin ? `<div style="margin-top:10px;opacity:.92;font-size:13px">🕹 في المحاكيات: <b>${fmtTime(yEmuMin)}</b> <span style="opacity:.85">(${yEmu.slice(0, 3).map((x) => `<bdi>${esc(x.item.name)}</bdi> <bdi>${fmtTime(x.m)}</bdi>`).join('، ')})</span></div>` : ''}
    <div style="margin-top:10px;opacity:.7;font-size:11px;text-align:end">Silver Bullet</div>
  </div>` : '';
  view.innerHTML = seg + (games.length ? `<button class="btn primary hr-open" data-hours>📋 كل ساعات لعبي (${cnt(games.length, 'لعبة')})</button>` : '') + wrap + `
    <div class="st-cards"><div><b>${fmtTime(total)}</b><small>كل وقتك</small></div><div><b>${fmtTime(week)}</b><small>آخر ٧ أيام</small></div><div><b>${fmtTime(month)}</b><small>آخر ٣٠ يوم</small></div><div><b>${games.length}</b><small>لعبة لعبتها</small></div><div><b>${fmtTime(weekWatch().reduce((a, x) => a + x.m, 0))}</b><small>📺 تابعت آخر ٧ أيام</small></div></div>
    <div class="st-days">${days.map((x) => `<div title="${when(x.d)}: ${fmtTime(x.m)}"><i style="height:${Math.round((x.m / maxD) * 100)}%"></i><small>${x.d.getDate()}</small></div>`).join('')}</div>
    <h3 class="st-h">🗓 هالأسبوع${wk[0] ? ` <small>أكثر لعبة: <b dir="auto">${esc(wk[0].item.name)}</b></small>` : ''}</h3>
    <div class="st-list st-week">${wk.slice(0, 10).map((x, n) => `<div class="st-row" data-item="${x.item.id}"><span class="st-n">${n + 1}</span><b dir="auto">${esc(x.item.name)}</b><span class="st-bar"><i style="width:${Math.max(2, Math.round((x.m / wkMax) * 100))}%"></i></span><span class="st-t">${fmtTime(x.m)}</span><small>${x.n} ${x.n === 1 ? 'مرة' : 'مرات'}</small></div>`).join('') || '<div class="empty small">ما لعبت شي آخر ٧ أيام</div>'}</div>
    <h3 class="st-h">🏆 كل الوقت${games.length > 10 ? ' <button class="btn sm" data-hours>عرض الكل</button>' : ''}</h3>
    <div class="st-list">${games.slice(0, 10).map((i, n) => `<div class="st-row" data-item="${i.id}"><span class="st-n">${n + 1}</span><b dir="auto">${esc(i.name)}</b><span class="st-bar"><i style="width:${Math.max(2, Math.round((playMinutes(i) / max) * 100))}%"></i></span><span class="st-t">${fmtTime(playMinutes(i))}</span><small>${i.lastPlayed ? 'آخر مرة ' + when(i.lastPlayed) : ''}</small></div>`).join('') || '<div class="empty">لسا ما لعبت شي من هنا. وقت اللعب ينحسب لحاله لما تفتح اللعبة من البرنامج.</div>'}</div>
    <p class="hint">وقت ستيم ينحسب من ستيم نفسه، والباقي من البرنامج لما تفتح اللعبة منه.</p>
    ${inElectron ? `<h3 class="st-h">👤 الحسابات اللي تنحسب</h3><p class="hint">لو فيه حساب خويك أو حساب ما تبيه على جهازك، اضغطه وتختفي ألعابه وساعاته. اضغطه مرة ثانية وترجع.</p><div class="acc-list" id="accList"><div class="empty small">أدوّر على الحسابات…</div></div>` : ''}`;
  view.querySelectorAll('[data-gt]').forEach((b) => b.onclick = () => { gamesTab = b.dataset.gt; renderPage(); });
  view.querySelectorAll('.st-row').forEach((r) => r.onclick = () => { const f = findItem(r.dataset.item); if (f) window.openDetail?.(f.item); });
  view.querySelectorAll('[data-hours]').forEach((b) => b.onclick = () => { hoursOn = true; renderPage(); view.scrollTop = 0; });
  $('#yearShare')?.addEventListener('click', shareYearCard);
  if (inElectron) drawAccounts(seg);
}
// 👤 which Steam / Epic accounts on this PC count toward your hours and library
async function drawAccounts(seg, box = $('#accList')) {
  if (!box || !pv.accountsList) return;
  const list = await pv.accountsList().catch(() => []);
  if (!box.isConnected) return;
  const redraw = () => { if (box.closest('dialog')) { drawAccounts(seg, box); if (currentPageId === 'games') renderPage(); } else if (currentPageId === 'games' && gamesTab === 'stats') renderStats(seg); else drawAccounts(seg, box); };
  const off = new Set(data.skipAccounts || []);
  for (const a of list) if (a.key.startsWith('steam:') && a.name) (data.accNames ||= {})[a.key] = a.name;
  const mode = data.steamTimeMode || 'split';
  const modeHtml = list.filter((a) => a.kind === 'Steam').length > 1 ? `<div class="acc-mode" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px"><small style="opacity:.7">وقت اللعبة اللي لعبتها من أكثر من حساب:</small>
      <button type="button" class="chip ${mode === 'sum' ? 'on' : ''}" data-mode="sum" title="ساعات الحسابات تنجمع في رقم واحد">➕ مجموع</button>
      <button type="button" class="chip ${mode === 'split' ? 'on' : ''}" data-mode="split" title="كل حساب وساعاته لحاله (الرقم الكبير = أكثر حساب لعبها)">👥 كل حساب لحاله</button></div>` : '';
  box.innerHTML = modeHtml + list.map((a) => `<button type="button" class="acc ${off.has(a.key) ? 'off' : 'on'}" data-k="${esc(a.key)}" title="${off.has(a.key) ? 'اضغط يرجع ينحسب' : 'اضغط يطلع من وقتك'}">
      <span class="acc-ic">${off.has(a.key) ? '✕' : '✓'}</span><b dir="auto">${esc(String(a.name || '').includes('@') ? (a.kind + ' ' + String(a.key).slice(-4)) : a.name)}</b>
      <small dir="rtl" style="display:flex;flex-wrap:wrap;gap:4px 10px;unicode-bidi:isolate">${[a.kind + (a.recent ? ' (المسجّل الحين)' : ''), a.kind === 'Steam' ? `${cnt(a.games, 'لعبة')} على جهازك` : '', a.minutes ? `${a.minutes >= 60 ? Math.round(a.minutes / 60) + ' ساعة لعب' : a.minutes + ' دقيقة لعب'}` : ''].filter(Boolean).map((t) => `<span dir="rtl" style="unicode-bidi:isolate">${esc(t)}</span>`).join('<span style="opacity:.4">|</span>')}</small></button>`).join('') || '<div class="empty small">ما لقيت حسابات ستيم أو إيبك على الجهاز</div>';
  box.querySelectorAll('[data-mode]').forEach((b) => b.onclick = async () => {
    if (data.steamTimeMode === b.dataset.mode) return;
    data.steamTimeMode = b.dataset.mode; save();
    const g = page('games'); if (g) await runImport('steam', g, true);
    toast(b.dataset.mode === 'sum' ? '➕ صارت ساعات الحسابات مجموعة' : '👥 صار كل حساب وساعاته لحاله');
    redraw();
  });
  box.querySelectorAll('.acc').forEach((b) => b.onclick = async () => {
    const k = b.dataset.k, a = list.find((x) => x.key === k);
    const s = new Set(data.skipAccounts || []); const out = !s.has(k);
    if (out) s.add(k); else s.delete(k);
    data.skipAccounts = [...s]; save();
    b.disabled = true;
    const g = page('games');
    if (k.startsWith('steam:') && g) {
      if (out) { // its games go away (not into "removed": they come back when you bring the account back)
        const own = await pv.accountsOwners?.().catch(() => null) || {};
        const sid = (i) => (/^steam:\/\/(?:rungameid|install|run)\/(\d+)/.exec(i.target || '') || [])[1];
        const gone = (i) => { const id = sid(i); const o = id && own[id]; return !!(o && o.length && o.every((x) => s.has(x))); };
        for (const pg of data.pages) { const before = pg.items.length; pg.items = pg.items.filter((i) => !gone(i)); if (pg.items.length !== before) pv.log(`accounts: ${k} out, ${before - pg.items.length} games hidden from ${pg.id}`); }
        save();
      }
      await runImport('steam', g, true); // hours worked out again; brought back: its installed games come back
      if (!out) await importOwned(false); // …and the ones it owns but hasn't installed
    }
    if (k === 'epic' && g) {
      if (out) { const before = g.items.length; g.items = g.items.filter((i) => !(i.owned && i.source === 'epic' && /action=install/.test(i.target || ''))); pv.log(`accounts: epic out, ${before - g.items.length} not-installed games hidden`); save(); }
      else await importOwned(false);
    }
    pv.log(`accounts: ${k} ${out ? 'out' : 'back in'}`);
    toast(out ? `✕ شلت ${a?.name || k} من حسابك` : `✓ رجّعت ${a?.name || k}`);
    redraw();
  });
}
// 👤 the accounts window: from the games page (next to the tabs) or the settings
function openAccounts() {
  const d = document.createElement('dialog'); d.className = 'acc-dlg';
  d.innerHTML = `<h2 style="margin:0 0 6px">👤 حسابات الألعاب على جهازك</h2>
    <p class="hint" style="margin:0 0 12px">اضغط على أي حساب (مثل حساب خويك) وتختفي ألعابه وساعاته. اضغطه مرة ثانية وترجع.</p>
    <style>#accListDlg{display:grid;grid-template-columns:1fr;gap:8px;min-width:440px}#accListDlg .acc{width:100%}#accListDlg .acc-mode{grid-column:1/-1}</style><div class="acc-list" id="accListDlg"><div class="empty small">أدوّر على الحسابات…</div></div>
    <div class="actions"><button type="button" class="btn ghost" data-close>تم</button></div>`;
  document.body.appendChild(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.querySelector('[data-close]').onclick = () => d.close();
  drawAccounts(null, d.querySelector('#accListDlg'));
}
window.openAccounts = openAccounts;
// 📤 the year summary as a picture: saved in Pictures ← Silver Bullet Cards and copied, ready to paste in Discord or WhatsApp
async function shareYearCard() {
  const card = $('#yearCard'); if (!card || !pv.shotRegion) return;
  card.scrollIntoView({ block: 'center' });
  document.body.classList.add('shooting'); // the button and the theme button aren't in the picture
  await new Promise((r) => setTimeout(r, 450));
  const b = card.getBoundingClientRect();
  const r = await pv.shotRegion({ x: b.left - 6, y: b.top - 6, width: b.width + 12, height: b.height + 12 }, `ملخص سنتي ${new Date().getFullYear()}`).catch(() => null);
  document.body.classList.remove('shooting');
  if (!r?.ok) return toast('ما قدرت أصوّرها');
  toast('📤 انحفظت الصورة وانتسخت: الصقها في الديسكورد أو الواتساب', 5000);
}

// ---------- the watch screen: its link (copy it, or pin it as its own tile) ----------
$('#wvCopy').onclick = async () => { const u = $('#wvUrl').value; if (!u) return; const ok = pv.copyText ? await pv.copyText(u) : await navigator.clipboard.writeText(u).then(() => true, () => false); toast(ok ? '🔗 نسخت الرابط: الصقه وين ما تبي' : 'ما قدرت أنسخ'); };
$('#wvUrl').onclick = () => $('#wvUrl').select();
// The show's name out of a watch-site page: "مشاهدة مسلسل Friends الموسم الاول الحلقة 1 مترجمة - توب سينما" → "Friends"
function showNameOf(title, url) {
  let slug = ''; try { slug = decodeURIComponent(new URL(url).pathname).replace(/[-_/+]+/g, ' '); } catch {}
  // the part of "site | show - episode" that names the show: the part with the episode in it, or the one just before it
  // (the site's own name can be first: "ثمانية | بودكاست فنجان - الحلقة ٣٠٠"), else the first part
  const MARK = /(الموسم|موسم|الحلقة|الحلقه|حلقة|season|episode|\bep\b|\bs\d{1,2}\s*e\d)/i;
  const part = (t) => {
    const segs = String(t || '').split(/\s[-|–—•]\s|\s\|\s|\|/).map((x) => x.trim()).filter(Boolean);
    const i = segs.findIndex((x) => MARK.test(x));
    if (i < 0) return segs[0] || '';
    const rest = segs[i].replace(new RegExp(MARK.source, 'gi'), '').replace(/\b(s\d+e\d+|e\d+)\b/gi, '').replace(/[\d٠-٩\s.,:#]+/g, ''); // only "Season 5 Episode 7" in it?
    return rest.length > 1 ? segs[i] : segs[i - 1] || segs[i];
  };
  const strip = (t) => part(t)
    .replace(/^\s*(watch|مشاهدة)\s+/i, '')
    .replace(/\b(s\d{1,2}\s*e\d{1,3}|season\s*\d+|episode\s*\d+|ep\.?\s*\d+|\d{3,4}p|web-?dl|bluray)\b.*$/i, '')
    .replace(/\b(hd|full|online|watch|series|movie|free|arabic|english|sub(bed|title)?s?)\b/gi, ' ')
    .replace(/(مشاهدة|تحميل|مسلسل|فيلم|انمي|أنمي|برنامج|اون ?لاين|أون ?لاين|مترجم[ةه]?|مدبلج[ةه]?|كامل[ةه]?|بجودة\s*\S+|حصري[اً]*)/g, ' ')
    .replace(/(الموسم|موسم|الحلقة|حلقة|الجزء|جزء|الحلقه)\s*.*$/, '')
    .replace(/\s+/g, ' ').replace(/^[\s:,.\-–|]+|[\s:,.\-–|]+$/g, '').trim();
  // an English name inside an Arabic title is the best search word ("Friends")
  const latin = (t) => { const m = strip(t).match(/[A-Za-z][A-Za-z0-9'&:.!]*(?:\s+[A-Za-z0-9'&:.!]+)*/); return m && m[0].length >= 2 ? m[0].replace(/\s+(19|20)\d\d$/, '').replace(/[:.,!]+$/, '').trim() : ''; };
  return latin(title) || strip(title).replace(/\s+(19|20)\d\d$/, '') || latin(slug) || strip(slug);
}
const GENRE_AR = { Comedy: 'كوميدي', Drama: 'دراما', Action: 'أكشن', Anime: 'أنمي', Horror: 'رعب', Crime: 'جريمة', 'Science-Fiction': 'خيال علمي', 'Sci-Fi & Fantasy': 'خيال علمي', 'Sci-Fi': 'خيال علمي', Romance: 'رومانسي', Thriller: 'إثارة', Adventure: 'مغامرة', Family: 'عائلي', Fantasy: 'فانتازيا', Mystery: 'غموض', Documentary: 'وثائقي', Kids: 'أطفال', Animation: 'أنمي', Sports: 'رياضة', War: 'حرب', History: 'تاريخ' };
// give a pinned series its poster, real name and kind, like a tile you made by hand
async function dressShow(it, title) {
  if (!pv.showCover || it.showArt) return;
  it.showArt = 1;
  const q = showNameOf(title || it.name, it.target);
  const r = q && await pv.showCover(q).catch(() => null);
  pv.log(`show art: "${q}" → ${r ? r.name + ' ' + r.image : 'none'}`);
  if (r) {
    if (!it.image) it.image = r.image;
    it.name = r.name;
    const g = (r.genres || []).map((x) => GENRE_AR[x]).find(Boolean);
    if (g && !(it.categories || []).length) it.categories = [g];
  } else if (q) it.name = q.slice(0, 40);
  save(); if (currentPageId === (page('watch') || {}).id) renderPage();
}
$('#wvPin').onclick = () => {
  const u = $('#wvUrl').value; if (!u) return;
  const w = page('watch') || data.pages.find((p) => p.type === 'watch'); if (!w) return;
  if (w.items.some((i) => i.target === u)) { toast('📌 مثبّت من قبل'); return; }
  const t = ($('#wvTitle').textContent.split(' — ').pop() || '').trim();
  const it = { id: uid(), name: (showNameOf(t, u) || new URL(u).hostname.replace(/^www\./, '')).slice(0, 40), target: u, image: '', categories: [], added: Date.now() };
  w.items.push(it);
  save(); toast(`📌 ثبّته في المشاهدة: ${it.name}`);
  dressShow(it, t);
};
// series pinned before this: fix their look once (poster + name)
setTimeout(() => { for (const it of (page('watch')?.items || [])) if (it.added && !it.image && !it.showArt && /^https?:/.test(it.target || '') && new URL(it.target).pathname.length > 3) dressShow(it, it.name); }, 9000);

// ---------- One game, one tile ----------
// A translation dropped with a name the app didn't know came in as a second "game" that only opened a folder
const twinGames = () => allItems().filter((i) => !i.owned && !i.store && !i.emuId && !isWeb(i.target || '') && isGameItem(i) && !isPackOrFolder(i)).map((i) => ({ id: i.id, name: i.name, rom: i.rom || '', console: i.console || i.platform || '', target: i.target || '' }));
const isPackOrFolder = (i) => !i.rom && !i.emuId && isDrivePath(i.target) && !/\.(exe|lnk|url|bat|cmd|rpsa\w+)$/i.test(i.target);
function useCopy(item, exe) { // a whole second copy (a translated one): the same tile opens it from now on
  const was = { target: item.target, args: item.args }; if (item.target && !isPackOrFolder(item)) item.other = verOf(item); item.target = exe; delete item.args; data.missing = (data.missing || []).filter((x) => x !== item.id); save(); render();
  pv.log(`one tile: ${item.name} opens ${exe} (was ${was.target})`);
  toast(`✓ ${niceName(item.name)}: بطاقتك نفسها صارت تفتح النسخة اللي أفلتّها`, 10000, { label: 'تراجع', run: () => { Object.assign(item, was); if (!was.args) delete item.args; delete item.other; save(); render(); } });
}
async function tidyGames() { // the ones that came in like that before: joined with the real game, or pointed at the file that starts it
  const odd = data.pages.filter((p) => p.type === 'games' || p.id === 'apps').flatMap((p) => p.items || []).filter(isPackOrFolder); if (!odd.length || !pv.gamesTidy) return 0;
  const res = await pv.gamesTidy(odd.map((i) => ({ id: i.id, name: i.name, target: i.target })), twinGames()).catch(() => []); let n = 0; const loose = [];
  for (const { id, arabic, r } of res || []) {
    const f = findItem(id), it = f?.item; if (!it || !r?.kind) continue; const real = r.id && r.id !== id && findItem(r.id)?.item, inGames = f.page.type === 'games';
    if (!inGames && !(real && arabic)) continue; // a folder you keep on the apps page is yours
    if (real) {
      if (r.kind === 'copy' && arabic) { real.other = verOf(real); real.target = r.exe; delete real.args; } // the translated copy is the one you want to play
      real.playtime = (real.playtime || 0) + (it.playtime || 0); if (!real.ratings && it.ratings) { real.ratings = it.ratings; real.ratingNote = it.ratingNote; } if (!real.image && it.image) real.image = it.image;
      (data.tidied ||= []).push({ t: Date.now(), into: real.id, item: it }); data.tidied = data.tidied.slice(-20); f.page.items.splice(f.page.items.indexOf(it), 1); n++; if (r.kind === 'mod' && arabic) loose.push([real, it.target]); pv.log(`one tile: "${it.name}" (${it.target}) joined "${real.name}" → ${real.target}`);
    } else if (r.exe) { pv.log(`one tile: "${it.name}" starts ${r.exe} now, it used to open ${it.target}`); it.target = r.exe; n++; }
  }
  if (n) { save(); render(); toast(`🎮 رتّبت ${cnt(n, 'لعبة')} كانت تفتح ملفات بدل ما تشتغل`, 7000); }
  // that tile was a translation that never went into its game: it can now
  if (loose.length) setTimeout(() => toast(`🧩 لقيت تعريب ${niceName(loose[0][0].name)}، وما كان مركّب عليها`, 20000, { label: 'ركّبه', run: () => installMods(loose[0][0], [loose[0][1]]) }), n ? 7500 : 0);
  return n;
}
// Two tiles of one game that both start (the plain one and a translated one): joined into one that opens the translated one. When nothing
// tells them apart you're asked, once. The other one stays on the disk, and the tile's menu changes over to it
const AR_WORD = /arabi[csz]\w*|\barab\b|ta3r[ie]\w*|(?:ال)?تعريب|(?:ال)?معر[ّ]?ب[ةه]?|بالعربي|عربي[ةه]?/gi, isAr = (s) => new RegExp(AR_WORD.source, 'i').test(String(s || ''));
const DISC = /\b(?:dis[ck]|cd|part|vol(?:ume)?)[\s._-]*\d/i;
const titleKey = (s) => String(s || '').replace(/[([][^)\]]*[)\]]/g, ' ').replace(AR_WORD, ' ').replace(/\b(?:translat\w*|patch(?:ed)?|repack|fitgirl|dodi)\b|\bv\d+(?:[._]\d+)*\b|(?:ال)?نسخ[ةه]/gi, ' ').toLowerCase().replace(/[^a-z0-9\u0621-\u064a]/g, '');
const VER = ['target', 'args', 'rom', 'console', 'platform', 'platformLabel', 'source', 'noEmu', 'emuPref', 'icon'], verOf = (i) => Object.fromEntries(VER.filter((k) => i[k] !== undefined).map((k) => [k, i[k]])), verSet = (i, v) => { for (const k of VER) { if (v[k] === undefined) delete i[k]; else i[k] = v[k]; } };
const verOff = (v, on) => { data.removed ||= {}; const k = itemKey(v), rk = retroKey(v); data.removed[k] = Date.now(); if (rk && rk !== retroKey(on)) data.removed[rk] = Date.now(); delete data.removed[itemKey(on)]; if (retroKey(on)) delete data.removed[retroKey(on)]; }; // the imports don't bring the other one back as a second tile
function joinGames(keep, lose, quiet) {
  const page_ = findItem(lose.id)?.page, k0 = JSON.stringify(keep), at = page_?.items.indexOf(lose); if (!page_ || at < 0 || keep === lose) return;
  if (!isPackOrFolder(lose)) { keep.other = verOf(lose); verOff(lose, keep); }
  keep.playtime = (keep.playtime || 0) + (lose.playtime || 0); if (!keep.ratings && lose.ratings) { keep.ratings = lose.ratings; keep.ratingNote = lose.ratingNote; } for (const k of ['image', 'hero', 'steamMinutes', 'lastPlayed', 'lastOpened', 'pinTop', 'fav']) if (!keep[k] && lose[k]) keep[k] = lose[k];
  if (titleKey(keep.name) === titleKey(lose.name) && (isAr(keep.name) || (!isAr(lose.name) && lose.name.length < keep.name.length))) keep.name = lose.name; // the plain name
  const log = (data.playLog || []).filter((x) => x.id === lose.id); for (const x of log) x.id = keep.id; for (const m of data.moods || []) if (m.items?.includes(lose.id)) m.items = [...new Set(m.items.map((x) => (x === lose.id ? keep.id : x)))];
  page_.items.splice(at, 1); (data.tidied ||= []).push({ t: Date.now(), into: keep.id, item: lose }); data.tidied = data.tidied.slice(-20); save(); render(); pushRemote();
  pv.log(`one tile: ${keep.name} opens ${keep.rom || keep.target}, the other was ${lose.rom || lose.target}`);
  if (!quiet) toast(`✓ ${niceName(keep.name)}: صارت بطاقة وحدة${isAr(keep.name + (keep.rom || keep.target)) ? ' تفتح المعرّبة' : ''}`, 12000, { label: 'تراجع', run: () => { for (const k of Object.keys(keep)) delete keep[k]; Object.assign(keep, JSON.parse(k0)); page_.items.splice(at, 0, lose); for (const x of log) x.id = lose.id; if (data.removed) { delete data.removed[itemKey(lose)]; delete data.removed[retroKey(lose)]; } keepTwo(keep, lose); save(); render(); } });
}
// A game's tile starts the game, never a translation's folder, notes, zip or installer. When it can't be worked out you choose the file, once
const startAsk = (i) => ({ name: i.name, target: i.target || '', rom: i.rom || '', noEmu: !!i.noEmu });
async function rightStart(i, ask) { // true: go on and start it
  if (i.mineStart && i.mineStart === i.target) return true; // (you chose this file yourself)
  const r = await pv.gameStart?.(startAsk(i)).catch(() => null); if (!r || r.ok) return true;
  if (r.rom) { pv.log(`right start: ${i.name} was on ${i.rom}, now ${r.rom.file}`); Object.assign(i, { target: r.rom.file, rom: r.rom.file, console: r.rom.console, platform: r.rom.console, platformLabel: r.rom.label }); delete i.noEmu; save(); return true; }
  if (r.exe) { pv.log(`right start: ${i.name} was on ${i.target}, now ${r.exe}`); setStart(i, r.exe); return true; }
  if (!ask) return false; const f = await pickStart(i, r.pick || []); if (!f) return false; setStart(i, f); i.mineStart = f; save(); toast(`✓ ${niceName(i.name)} صارت تفتح اللعبة نفسها`); return true;
}
function setStart(i, f) { i.target = f; delete i.args; delete i.icon; if (data.removed) delete data.removed[itemKey(i)]; data.missing = (data.missing || []).filter((x) => x !== i.id); save(); render(); }
function pickStart(i, list) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'mods-pick'; d.innerHTML = `<h2>أي ملف يشغّل <bdi>${esc(niceName(i.name))}</bdi>؟</h2><p class="hint">${list.length ? 'اختر ملف اللعبة، وأحفظه لها.' : 'البطاقة مربوطة بملف مو اللعبة نفسها. اختر ملف تشغيلها (exe) من مجلدها، مرة وحدة بس.'}</p><div class="mp-list">${list.map((f, n) => `<button class="mp-g" data-n="${n}"><span>🎮</span><b dir="ltr">${esc(f.split(/[\\/]/).pop())}</b><small dir="ltr" class="mp-at">${esc(f.split(/[\\/]/).slice(-3, -1).join('\\'))}</small></button>`).join('')}</div><div class="actions"><button class="btn ghost" data-x>إلغاء</button><button class="btn primary" data-f>اختر من جهازي…</button></div>`;
    let out = ''; d.addEventListener('close', () => { d.remove(); res(out); }); d.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { out = list[b.dataset.n]; d.close(); }); d.querySelector('[data-x]').onclick = () => d.close(); d.querySelector('[data-f]').onclick = async () => { const f = await pv.pickFile('file'); if (!f) return; if (!/\.(exe|bat|cmd|lnk)$/i.test(f)) return toast('هذا مو ملف تشغيل. اختر ملف نهايته exe'); out = f; d.close(); }; document.body.appendChild(d); d.showModal();
  });
}
async function fixStarts() { let n = 0; for (const i of data.pages.filter((p) => p.type === 'games').flatMap((p) => p.items || [])) { if (i.owned || i.store || i.emuId || (!i.noEmu && (i.rom || !isDrivePath(i.target)))) continue; const was = i.target; await rightStart(i, false); if (i.target !== was) n++; } if (n) { render(); toast(`🎮 صلّحت ${cnt(n, 'لعبة')} كانت تفتح ملفات بدل ما تشتغل`, 7000); } return n; }
const pairKey = (a, b) => [a.id, b.id].sort().join('|'), keepTwo = (a, b) => { (data.twoOk ||= {})[pairKey(a, b)] = 1; };
function swapVersion(i) { const o = i.other; if (!o) return; i.other = verOf(i); verSet(i, o); verOff(i.other, i); data.missing = (data.missing || []).filter((x) => x !== i.id); save(); render(); toast(`✓ ${niceName(i.name)} صارت تفتح النسخة الثانية`, 8000, { label: 'رجّعها', run: () => swapVersion(i) }); }
let joinBusy = false, joinT = 0; const joinSoon = () => { clearTimeout(joinT); joinT = setTimeout(joinDoubles, 4000); };
async function joinDoubles() {
  if (joinBusy || !inElectron) return 0; joinBusy = true; let n = 0;
  try {
    const titles = new Set(data.pages.filter((p) => p.type === 'games').flatMap((p) => p.items || []).filter((i) => !i.owned).map((i) => titleKey(i.name)).filter((k) => k.length > 2));
    const all = data.pages.filter((p) => p.type === 'games' || p.id === 'apps').flatMap((p) => (p.items || []).filter((i) => !i.owned && !i.store && !i.emuId && (i.target || i.rom) && !isWeb(i.target || '') && (p.type === 'games' || (isPackOrFolder(i) && (isAr(i.name + i.target) || titles.has(titleKey(i.name)))))));
    const key = new Map(all.map((i) => [i, titleKey(i.name)])), kind = (i) => (isPackOrFolder(i) ? '*' : i.rom ? i.console || 'rom' : 'pc'), fileOf = (i) => String(i.rom || i.target || ''), base = (i) => fileOf(i).split(/[\\/]/).pop();
    const maybe = []; all.forEach((a, x) => { for (const b of all.slice(x + 1)) { const A = kind(a), B = kind(b); if ((A !== B && A !== '*' && B !== '*') || (A === '*' && B === '*') || data.twoOk?.[pairKey(a, b)] || (DISC.test(base(a)) && DISC.test(base(b)))) continue; const same = key.get(a).length > 2 && key.get(a) === key.get(b), dirs = A === 'pc' && B === 'pc' && /[\\/]/.test(fileOf(a)) && fileOf(a).replace(/[\\/][^\\/]*$/, '').toLowerCase() === fileOf(b).replace(/[\\/][^\\/]*$/, '').toLowerCase() && isAr(a.name + base(a)) !== isAr(b.name + base(b)); if (same || dirs || (A === 'pc' && B === 'pc' && fileOf(a).toLowerCase() === fileOf(b).toLowerCase() && JSON.stringify(a.args || 0) === JSON.stringify(b.args || 0))) maybe.push([a, b]); } });
    if (!maybe.length) return 0;
    const look = new Map(((await pv.gamesLook?.([...new Set(maybe.flat())].map((i) => ({ id: i.id, target: i.target || '', rom: i.rom || '' }))).catch(() => [])) || []).map((x) => [x.id, x]));
    for (const [a, b] of maybe) {
      if (!findItem(a.id) || !findItem(b.id)) continue; const A = isPackOrFolder(a), B = isPackOrFolder(b);
      if (A !== B) { joinGames(A ? b : a, A ? a : b, n > 0); n++; continue; } // one of them only opened a folder
      if (fileOf(a).toLowerCase() === fileOf(b).toLowerCase() && JSON.stringify(a.args || 0) === JSON.stringify(b.args || 0)) { joinGames(a, b, true); n++; continue; }
      const la = look.get(a.id) || {}, lb = look.get(b.id) || {}, said = [a, b].map((i) => isAr(i.name + ' ' + fileOf(i))), ar = said[0] !== said[1] ? said : la.dir && la.dir !== lb.dir ? [la.ar, lb.ar] : [false, false];
      if (la.dir && la.dir === lb.dir && said[0] !== said[1]) { joinGames(said[0] ? b : a, said[0] ? a : b, n > 0); n++; continue; } // in the same folder: the translation went into the game, and the other .exe is only its installer
      if (ar[0] !== ar[1]) { joinGames(ar[0] ? a : b, ar[0] ? b : a, n > 0); n++; continue; }
      if (document.querySelector('dialog[open]') || !$('#webWrap').hidden || document.hidden || window.SB_PAUSED?.() === 'game') { setTimeout(joinSoon, 60000); continue; } // not in the middle of something
      const pick = await askWhich(a, b); if (pick === 'two') { keepTwo(a, b); save(); } else if (pick) { joinGames(pick, pick === a ? b : a); n++; }
    }
  } finally { joinBusy = false; }
  return n;
}
const whereIs = (i) => { const f = String(i.rom || i.target || ''); return /^steam:/i.test(f) ? 'Steam' : /^com\.epicgames/i.test(f) ? 'Epic Games' : f.split(/[\\/]/).slice(-3).join('\\'); };
function askWhich(a, b) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.className = 'mods-pick two-pick'; d.innerHTML = `<h2>عندك بطاقتين لـ <bdi>${esc(niceName(a.name))}</bdi></h2><p class="hint">أي وحدة تبي البطاقة تفتحها؟ الثانية تبقى على جهازك، وتبدّل لها بكليك يمين.</p><div class="mp-list">${[a, b].map((i, n) => `<button class="mp-g" data-n="${n}">${i.image && !i.noArt ? `<img src="${esc(toImageUrl(i.image))}" alt="">` : '<span>🎮</span>'}<b dir="auto">${esc(niceName(i.name))}</b><small dir="ltr" class="mp-at">${esc(whereIs(i))}</small></button>`).join('')}</div><div class="actions"><button class="btn ghost" data-two>خلهم بطاقتين</button></div>`;
    let out = null; d.addEventListener('close', () => { d.remove(); res(out); }); d.querySelectorAll('[data-n]').forEach((x) => x.onclick = () => { out = x.dataset.n === '0' ? a : b; d.close(); }); d.querySelector('[data-two]').onclick = () => { out = 'two'; d.close(); }; document.body.appendChild(d); d.showModal();
  });
}
function joinWith(item) { // by hand: any two tiles you say are the same game
  const key = titleKey(item.name), list = twinGames().filter((g) => g.id !== item.id).map((g) => findItem(g.id).item).sort((x, y) => (titleKey(y.name).includes(key) || key.includes(titleKey(y.name))) - (titleKey(x.name).includes(key) || key.includes(titleKey(x.name))));
  const d = document.createElement('dialog'); d.className = 'mods-pick'; d.innerHTML = `<h2>ادمج ${esc(niceName(item.name))} مع أي بطاقة؟</h2><input placeholder="دوّر على اللعبة…" autocomplete="off"><div class="mp-list"></div><div class="actions"><button class="btn ghost" data-x>إلغاء</button></div>`; const q = d.querySelector('input');
  const draw = () => { const k = searchKey(q.value); d.querySelector('.mp-list').innerHTML = list.filter((g) => !k || searchKey(g.name).includes(k)).slice(0, 60).map((g) => `<button class="mp-g" data-id="${g.id}"><span>🎮</span><b dir="auto">${esc(niceName(g.name))}</b><small dir="ltr" class="mp-at">${esc(whereIs(g))}</small></button>`).join('') || '<div class="empty small">ما لقيت لعبة بهالاسم</div>'; d.querySelectorAll('.mp-g').forEach((b) => b.onclick = async () => { const o = findItem(b.dataset.id)?.item; d.close(); if (!o) return; const w = await askWhich(item, o); if (w && w !== 'two') joinGames(w, w === item ? o : item); }); };
  q.oninput = draw; d.querySelector('[data-x]').onclick = () => d.close(); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); draw(); q.focus();
}

// ---------- Mods & translations page: drop the file, pick the game, done ----------
function renderMods(p) {
  const all = data.modsLog || [], log = [...all].reverse();
  const when = (t) => new Date(t).toLocaleDateString(LOC('ar-SA-u-ca-gregory-nu-latn'), { day: 'numeric', month: 'short' });
  view.innerHTML = `
    <div class="mods-drop" id="modsDrop">
      <div class="md-ic">🧩</div>
      <h2>أفلت المود أو التعريب هنا</h2>
      <p>أعرف لعبته وأركّبه على طول</p>
      <div class="row-btns"><button class="btn primary" id="modsPick">اختر ملف…</button><button class="btn ghost" id="modsPickDir">اختر مجلد…</button></div>
    </div>
    <p class="hint md-kinds">ألعاب الكمبيوتر، سويتش، 3DS، Wii U، GameCube و Wii، PS2، PSP، وترقيعات IPS و BPS للألعاب القديمة. الملفات: zip و rar و 7z أو مجلد.</p>
    <h3 class="md-h">اللي ركّبته</h3>
    <div class="md-list">${log.length ? log.slice(0, 60).map((m) => `<div class="md-row ${m.off ? 'off' : m.ok ? '' : 'bad'}"><span>${m.off ? '↩' : m.ok ? '✓' : '✗'}</span><b dir="auto">${esc(m.mod)}</b><small>${esc(niceName(m.game))} • ${when(m.t)}</small>${m.ok && m.id && !m.off ? `<button class="btn ghost sm" data-moff="${m.id}">شيل المود</button>` : ''}<em>${esc(m.off ? 'انشال ورجعت الملفات الأصلية' : m.msg || '')}</em></div>`).join('') : '<div class="empty small">ما ركّبت شي للحين.</div>'}</div>
    <div class="md-foot"><button class="btn ghost sm" id="modsFolder">📂 مجلد المودات</button></div>`;
  $('#modsPick').onclick = async () => { const f = await pv.pickFile('file'); if (f) modsDrop([f]); };
  $('#modsPickDir').onclick = async () => { const f = await pv.pickDir(); if (f) modsDrop([f]); };
  $('#modsFolder').onclick = () => paths.mods && pv.launch(paths.mods);
  view.querySelectorAll('[data-moff]').forEach((b) => b.onclick = () => removeMod(b.dataset.moff));
}
async function removeMod(id) {
  const m = (data.modsLog || []).find((x) => x.id === id); if (!m || m.off) return;
  const r = await pv.modsRemove(id).catch((e) => ({ ok: false, msg: e.message }));
  if (r.ok) { m.off = Date.now(); save(); } else if (r.gone) { delete m.id; save(); }
  toast(r.ok ? `↩ ${r.msg}` : `✗ ${r.msg}`, 6000);
  if (currentPageId && page()?.type === 'mods') renderPage();
}
async function modsDrop(files, pick = false) {
  if (!files.length) return;
  for (const f of files) if (!(await safeFile(f))) return toast('ما ركّبته 👍');
  // games first, then anything else on this PC (a game added as a shortcut on the apps page counts too)
  const games = allItems().filter((i) => !i.owned && !i.store && !isWeb(i.target || '') && (isGameItem(i) || /^[a-z]:\\|^steam:/i.test(i.target || ''))).sort((a, b) => (isGameItem(b) - isGameItem(a)) || (b.lastOpened || b.lastPlayed || 0) - (a.lastOpened || a.lastPlayed || 0));
  // which game it's for: its own ids, its name, or its files. When that's clear it goes straight in (an installer never does: it's a program)
  const all = games.map((i) => ({ id: i.id, name: i.name, rom: i.rom || '', console: i.console || i.platform || '', target: i.target || '', args: [].concat(i.args || []) }));
  const m = pick ? null : await pv.modsMatch?.(files[0], all).catch(() => null);
  const near = (m?.best || []).map((x) => games.find((g) => g.id === x.id)).filter(Boolean);
  if (m?.sure && near[0] && !files.some((f) => /\.(exe|msi|bat|cmd)$/i.test(f))) return installMods(near[0], files, true);
  const d = document.createElement('dialog'); d.className = 'mods-pick';
  d.innerHTML = `<h2>🧩 على أي لعبة؟</h2><p class="hint">${files.map((f) => esc(f.split(/[\\/]/).pop())).join('، ')}</p>
    <input id="mpQ" placeholder="دوّر على اللعبة…" autocomplete="off">
    <div class="mp-list"></div>
    <div class="actions"><button class="btn ghost" data-x>إلغاء</button></div>`;
  document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
  const draw = () => {
    const q = searchKey(d.querySelector('#mpQ').value);
    d.querySelector('.mp-list').innerHTML = (q ? games : [...near, ...games.filter((g) => !near.includes(g))]).filter((g) => !q || searchKey(g.name).includes(q) || soundsLike(g.name, d.querySelector('#mpQ').value)).slice(0, 60).map((g) => `<button class="mp-g ${!q && near.includes(g) ? 'near' : ''}" data-id="${g.id}">${g.image && !g.noArt ? `<img src="${esc(toImageUrl(g.image))}" alt="">` : '<span>🎮</span>'}<b dir="auto">${esc(niceName(g.name))}</b><small>${!q && near.includes(g) ? 'الأقرب' : esc(g.platformLabel || g.console || '')}</small></button>`).join('') || '<div class="empty small">ما لقيت لعبة بهالاسم</div>';
    d.querySelectorAll('.mp-g img').forEach((im) => { im.onerror = () => { const s = document.createElement('span'); s.textContent = '🎮'; im.replaceWith(s); }; }); // (written in the page itself, the app's own safety rules ignored it: broken pictures stayed)
    d.querySelectorAll('.mp-g').forEach((b) => b.onclick = () => { const g = findItem(b.dataset.id)?.item; d.close(); if (g) installMods(g, files); });
  };
  d.querySelector('#mpQ').oninput = draw; d.querySelector('[data-x]').onclick = () => d.close();
  draw(); d.querySelector('#mpQ').focus();
}
async function installMods(g, files, auto = false) {
  const info = { rom: g.rom || '', console: g.console || g.platform || '', target: g.target || '', args: [].concat(g.args || []), name: g.name };
  // online games watch their files: a mod can get the account banned, so that one is asked about first
  const ac = await pv.modsGuard?.(info).catch(() => '');
  if (ac && !(await riskDialog('هاللعبة فيها حماية ضد الغش', `<b dir="auto">${esc(niceName(g.name))}</b> تستخدم <b dir="ltr">${esc(ac)}</b>.<br>لو لعبت أونلاين والمود مركّب، ممكن ينحظر حسابك. شيل المود قبل اللعب أونلاين.`))) { toast('ما ركّبته 👍'); return { ok: false, msg: 'ما ركّبته' }; }
  let last = null;
  for (const src of files) {
    const name = src.split(/[\\/]/).pop();
    toast(`🧩 أركّب ${name} على ${niceName(g.name)}…`, 60000);
    const r = last = await pv.modsInstall(info, src).catch((e) => ({ ok: false, msg: e.message }));
    (data.modsLog ||= []).push({ t: Date.now(), mod: name, game: g.name, ok: !!r?.ok, msg: r?.msg || '', id: r?.id || '' });
    if (data.modsLog.length > 300) data.modsLog = [...data.modsLog.slice(0, -200).filter((x) => x.id && !x.off), ...data.modsLog.slice(-200)]; // old lines go, except mods that can still be taken out
    save();
    const other = () => { (r?.id ? removeMod(r.id) : Promise.resolve()).then(() => modsDrop([src], true)); };
    if (r?.ok) toast(`✓ ${niceName(g.name)}: ${r.msg || 'تركّب'}`, 9000, auto ? { label: 'مو هاللعبة', run: other } : r.id ? { label: 'تراجع', run: () => removeMod(r.id) } : null);
    else toast(`✗ ${r?.msg || 'ما قدرت أركّبه'}`, 9000, auto ? { label: 'اختر لعبة ثانية', run: () => modsDrop([src], true) } : null);
  }
  if (currentPageId && page()?.type === 'mods') renderPage();
  return last || { ok: false, msg: '' };
}

// ---------- Memory: while the app sits in the background, hand back what it can draw again later ----------
// (picture caches and loose JavaScript memory). Nothing you see changes.
{
  let idleT = null;
  const goIdle = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (document.hasFocus()) return; if (!document.hidden && !document.body.classList.contains('win-away') && !document.body.classList.contains('sb-rest')) return goIdle(); /* still on screen: handing its pictures back made it stutter when you came back to it */ pv.freeMemory?.(); pv.log('memory: background, caches handed back'); }, 90 * 1000); };
  window.addEventListener('blur', goIdle);
  document.addEventListener('visibilitychange', () => { if (document.hidden) goIdle(); });
  window.addEventListener('focus', () => clearTimeout(idleT));
}

// ---------- watching time (per day, per show) and the weekly summary ----------
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function watchAdd(item, sec, eps = 0) {
  const log = data.watchLog ||= {}; const k = dayKey();
  const day = log[k] ||= {}; const e = day[item.id] ||= [0, 0]; e[0] += sec; e[1] += eps;
  const keys = Object.keys(log); if (keys.length > 60) keys.sort((a, b) => new Date(a) - new Date(b)).slice(0, keys.length - 60).forEach((x) => delete log[x]);
}
function weekWatch() {
  const by = new Map();
  for (let i = 0; i < 7; i++) {
    const day = (data.watchLog || {})[dayKey(Date.now() - i * 864e5)]; if (!day) continue;
    for (const [id, [s, n]] of Object.entries(day)) { const f = findItem(id); if (!f) continue; const e = by.get(id) || { item: f.item, s: 0, n: 0 }; e.s += s; e.n += n; by.set(id, e); }
  }
  return [...by.values()].map((e) => ({ ...e, m: Math.round(e.s / 60) })).filter((e) => e.m > 0 || e.n > 0).sort((a, b) => b.m - a.m);
}
function weeklySummary(force) {
  const last = data.settings.weeklyAt || 0;
  if (!force && (document.body.classList.contains('sb-rest') || Date.now() - last < 7 * 864e5)) return;
  if (!last && !force) { data.settings.weeklyAt = Date.now(); save(); return; } // the first week starts counting now
  data.settings.weeklyAt = Date.now(); save();
  const g = weekGames(), w = weekWatch();
  const gm = g.reduce((a, x) => a + x.m, 0), wm = w.reduce((a, x) => a + x.m, 0), eps = w.reduce((a, x) => a + x.n, 0);
  if (!gm && !wm && !force) return;
  const lines = [
    `🎮 لعبت ${fmtTime(gm)}${g[0] ? ` — أكثر شي ${g[0].item.name} (${fmtTime(g[0].m)})` : ''}`,
    `📺 تابعت ${fmtTime(wm)}${eps ? ` و${cnt(eps, 'حلقة')}` : ''}${w[0] ? ` — أكثر شي ${w[0].item.name}` : ''}`,
  ];
  let el = document.getElementById('gameSum'); if (!el) { el = document.createElement('div'); el.id = 'gameSum'; document.body.appendChild(el); }
  el.innerHTML = `<b>🗓 ملخص أسبوعك</b>${lines.map((x) => `<div dir="auto">${esc(x)}</div>`).join('')}`;
  el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 30000); el.onclick = () => el.classList.remove('show');
  pv.phoneNote?.('🗓 ملخص أسبوعك', lines.join('\n')).catch?.(() => {});
  pv.log(`weekly summary: games ${gm} min, watch ${wm} min, ${eps} eps`);
}
setTimeout(() => weeklySummary(), 90000);
setInterval(() => weeklySummary(), 3600000);
