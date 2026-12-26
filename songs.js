// The songs player's catalogue: search, home shelves, playlists, albums, artists, "more like this", lyrics and Spotify lists.
// All of it is read here (no key, no sign-in); the page (tunes.js) only draws it. Playing itself happens in tunes.js.
const PLAYS = /\b(plays|views)\b|مشاهد|عملية تشغيل|عمليات تشغيل|مرات التشغيل/i;
const parse = (() => {
  const find = (o, k, out = []) => { if (o && typeof o === 'object') { if (o[k]) out.push(o[k]); for (const v of Object.values(o)) find(v, k, out); } return out; };
  const runs = (x) => (x?.runs || []).map((r) => r.text).join('');
  const pic = (o, px = 226) => { const l = find(o?.thumbnail || o?.thumbnailRenderer || o, 'thumbnails')[0] || []; const u = l[l.length - 1]?.url || ''; return u.replace(/=w\d+-h\d+/, `=w${px}-h${px}`); };
  const secs = (s) => { const m = /^(\d+:)?\d{1,2}:\d{2}$/.exec(String(s || '').trim()); return m ? s.trim().split(':').reduce((a, b) => a * 60 + Number(b), 0) : 0; };
  const pageType = (e) => find(e, 'pageType')[0] || '';
  const kindOf = (e) => { const t = pageType(e); return /ARTIST|USER_CHANNEL/.test(t) ? 'artist' : /ALBUM/.test(t) ? 'album' : /PLAYLIST/.test(t) ? 'list' : ''; };
  // one line of a list: a song, or an album / artist / playlist in the search results
  function row(r) {
    const cols = (r.flexColumns || []).map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text), fixed = (r.fixedColumns || []).map((c) => runs(c.musicResponsiveListItemFixedColumnRenderer?.text));
    const t = runs(cols[0]), rest = cols.slice(1).flatMap((c) => c?.runs || []);
    const v = r.playlistItemData?.videoId || find(r.overlay, 'videoId')[0] || find(cols[0], 'videoId')[0] || '';
    const nav = r.navigationEndpoint?.browseEndpoint;
    if (nav && kindOf(nav)) return { k: kindOf(nav), id: nav.browseId, t, s: rest.map((x) => x.text).join(''), th: pic(r) };
    if (!v || !t || r.musicItemRendererDisplayPolicy === 'MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT') return null;
    const people = rest.filter((x) => kindOf(x.navigationEndpoint) === 'artist'), album = rest.find((x) => kindOf(x.navigationEndpoint) === 'album');
    const parts = rest.map((x) => x.text.trim()).filter((x) => x && !/^[•,&]$/.test(x));
    const a = people.length ? people.map((x) => x.text).join('، ') : parts.filter((x) => !/^(song|video|episode|أغنية|فيديو|حلقة)$/i.test(x) && !secs(x))[0] || '';
    return { k: 'song', v, t, a, al: album?.text || '', aid: people[0]?.navigationEndpoint.browseEndpoint.browseId || '', d: secs(fixed[0]) || secs(parts.find((x) => secs(x))), th: pic(r) };
  }
  // one square card on a shelf
  function card(r) {
    const nav = r.navigationEndpoint, t = runs(r.title), s = runs(r.subtitle), th = pic(r);
    const v = nav?.watchEndpoint?.videoId; if (v) return { k: 'song', v, t, a: (r.subtitle?.runs || []).filter((x) => kindOf(x.navigationEndpoint) === 'artist').map((x) => x.text).join('، ') || s.split(' • ').find((x) => !/^(song|video|أغنية|فيديو)$/i.test(x)) || '', d: 0, th };
    const b = nav?.browseEndpoint; if (!b || !kindOf(b)) return null;
    return { k: kindOf(b), id: b.browseId, t, s, th };
  }
  const any = (c) => { const r = c.musicResponsiveListItemRenderer, w = c.musicTwoRowItemRenderer; return r ? row(r) : w ? card(w) : null; };
  const list = (c) => (c || []).map(any).filter(Boolean);
  function shelves(j) {
    const out = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      const s = o.musicCarouselShelfRenderer || o.musicShelfRenderer || o.musicPlaylistShelfRenderer;
      if (s) { const items = list(s.contents); const h = s.header?.musicCarouselShelfBasicHeaderRenderer?.title || s.title; if (items.length) out.push({ t: runs(h), items }); return; }
      for (const v of Object.values(o)) walk(v);
    };
    walk(j?.contents || j); return out;
  }
  const more = (j) => find(j, 'continuationItemRenderer').map((c) => find(c, 'token')[0]).filter(Boolean)[0] || find(j, 'nextContinuationData')[0]?.continuation || '';
  function open(j) {
    const h = find(j, 'musicResponsiveHeaderRenderer')[0] || find(j, 'musicDetailHeaderRenderer')[0] || find(j, 'musicImmersiveHeaderRenderer')[0] || find(j, 'musicVisualHeaderRenderer')[0] || {};
    const sh = shelves(j), th = pic(h, 500), who = runs(h.straplineTextOne);
    const songs = find(j, 'musicPlaylistShelfRenderer')[0] || find(j, 'musicShelfRenderer')[0];
    const tracks = list(songs?.contents).filter((x) => x.k === 'song').map((x) => ({ ...x, a: x.a && !PLAYS.test(x.a) ? x.a : who || runs(h.title), th: x.th || th }));
    return { t: runs(h.title), s: [who, runs(h.subtitle)].filter(Boolean).join(' • '), th, tracks, more: more(songs), shelves: sh.filter((s) => !s.items.some((i) => tracks.some((t) => t.v === i.v))) };
  }
  const queue = (j) => find(j, 'playlistPanelVideoRenderer').map((r) => ({ k: 'song', v: r.videoId, t: runs(r.title), a: (r.longBylineText?.runs || []).map((x) => x.text).join('').split(' • ')[0], al: (r.longBylineText?.runs || []).find((x) => kindOf(x.navigationEndpoint) === 'album')?.text || '', d: secs(runs(r.lengthText)), th: pic(r) })).filter((x) => x.v);
  return { find, runs, shelves, open, queue, more, list, secs };
})();

module.exports = function setupSongs({ ipcMain, net, log, app, base }) {
  const YT = base || 'https://music.youtube.com', LRC = base ? base + '/lrc' : 'https://lrclib.net', SP = base ? base + '/sp' : 'https://open.spotify.com';
  const WANT = { songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', artists: 'EgWKAQIgAWoKEAkQChAFEAMQBA==', albums: 'EgWKAQIYAWoKEAkQChAFEAMQBA==', lists: 'EgeKAQQoAEABagoQAxAEEAoQCRAF' };
  let hl = 'ar', gl = 'SA'; try { gl = app.getLocaleCountryCode() || 'SA'; } catch {}
  const memo = new Map(); // what was asked a moment ago is answered at once
  const keep = (k, ms, fn) => { const m = memo.get(k); if (m && Date.now() - m.at < ms) return m.p; const p = fn(); memo.set(k, { at: Date.now(), p }); p.catch(() => memo.delete(k)); if (memo.size > 250) memo.delete(memo.keys().next().value); return p; };
  const timed = async (url, o = {}, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await net.fetch(url, { ...o, signal: c.signal }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(t); } };
  const json = async (url, o, ms) => JSON.parse(await timed(url, o, ms));
  const day = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const ask = (what, body, q = '') => json(`${YT}/youtubei/v1/${what}?prettyPrint=false${q}`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: `1.${day()}.01.00`, hl, gl } }, ...body }) });
  const find = async (q, kind) => (parse.shelves(await ask('search', { query: q, params: WANT[kind] })).flatMap((s) => s.items));
  const songsOf = (q) => keep('s|' + hl + q, 36e5, () => find(q, 'songs').then((l) => l.filter((x) => x.k === 'song')));

  // a song known only by its name (from a Spotify list): the one with the same name, singer and length
  const flat = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').replace(/\(.*?\)|\[.*?\]|\s-\s.*$|\bfeat\b.*$/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  async function match(t) {
    const l = (await songsOf(`${t.t} ${String(t.a || '').split(/[,،]/)[0]}`)).slice(0, 8); if (!l.length) return null;
    const name = flat(t.t), who = flat(String(t.a || '').split(/[,،]/)[0]);
    const score = (x, i) => { const n = flat(x.t); return (n === name ? 5 : n.includes(name) || name.includes(n) ? 3 : 0) + (who && flat(x.a).includes(who) ? 3 : 0) + (t.d && x.d ? (Math.abs(t.d - x.d) <= 3 ? 3 : Math.abs(t.d - x.d) > 25 ? -3 : 0) : 0) - i * .3; };
    return l.map((x, i) => [score(x, i), x]).sort((a, b) => b[0] - a[0])[0][1];
  }
  async function spotify(link) { // a public Spotify playlist / album / song, read from the page Spotify gives to other sites
    const m = /(playlist|album|track|artist)[/:](\w+)/.exec(link); if (!m) return { error: 'link' };
    const html = await timed(`${SP}/embed/${m[1]}/${m[2]}`);
    const nd = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html); const e = nd && JSON.parse(nd[1])?.props?.pageProps?.state?.data?.entity;
    if (!e) return { error: 'private' };
    const th = e.coverArt?.sources?.[0]?.url || e.visualIdentity?.image?.slice(-1)[0]?.url || '';
    const one = (x) => ({ k: 'song', v: '', t: x.title || x.name || '', a: String(x.subtitle || (x.artists || []).map((y) => y.name).join(', ')).replace(/\u00a0/g, ' '), d: Math.round((x.duration || 0) / 1000), th: '', cv: th });
    const tracks = m[1] === 'track' ? [one(e)] : (e.trackList || []).filter((x) => !x.entityType || x.entityType === 'track').map(one);
    return { t: e.name || e.title || '', s: 'Spotify', th, tracks: tracks.filter((x) => x.t), full: tracks.length < 100 };
  }
  async function open(id) {
    const j = await ask('browse', { browseId: id }), r = parse.open(j); let token = r.more, n = 0;
    while (token && r.tracks.length && n++ < 9) { // long lists come in pages of about 100
      const c = await ask('browse', { continuation: token }).catch(() => null); if (!c) break;
      const items = parse.find(c, 'continuationItems')[0] || parse.find(c, 'musicPlaylistShelfContinuation')[0]?.contents || [];
      const add = parse.list(items).filter((x) => x.k === 'song'); if (!add.length) break;
      r.tracks.push(...add.map((x) => ({ ...x, th: x.th || r.th }))); token = parse.more(items);
    }
    delete r.more; return r;
  }
  async function lyrics(t) {
    const clean = String(t.t || '').replace(/\(.*?\)|\[.*?\]/g, '').trim() || t.t, who = String(t.a || '').split(/[,،&]/)[0].trim();
    const near = (l) => (Array.isArray(l) ? l : []).filter((x) => !t.d || !x.duration || Math.abs(x.duration - t.d) <= 6);
    for (const q of [`track_name=${encodeURIComponent(clean)}&artist_name=${encodeURIComponent(who)}`, `q=${encodeURIComponent(clean + ' ' + who)}`]) {
      const l = near(await json(`${LRC}/api/search?${q}`, { headers: { 'User-Agent': 'SilverBullet (github.com/xkai7k/silver-bullet)' } }, 9000).catch(() => []));
      const hit = l.find((x) => x.syncedLyrics) || l.find((x) => x.plainLyrics);
      if (hit?.syncedLyrics) return { lines: hit.syncedLyrics.split('\n').map((x) => /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(x)).filter(Boolean).map((m) => ({ at: m[1] * 60 + Number(m[2]), x: m[3] })) };
      if (hit) return { text: hit.plainLyrics };
    }
    const nx = await ask('next', { videoId: t.v, isAudioOnly: true }), id = parse.find(nx, 'browseId').find((x) => /^MPLY/.test(x)); if (!id) return null;
    const d = parse.find(await ask('browse', { browseId: id }), 'musicDescriptionShelfRenderer')[0]; const text = parse.runs(d?.description);
    return text ? { text } : null;
  }
  const DO = {
    async search({ q }) {
      const [songs, artists, albums, lists] = await Promise.all([songsOf(q), ...['artists', 'albums', 'lists'].map((k) => keep(k + '|' + hl + q, 36e5, () => find(q, k)).catch(() => []))]);
      return { songs, artists: artists.filter((x) => x.k === 'artist').slice(0, 8), albums: albums.filter((x) => x.k === 'album').slice(0, 12), lists: lists.filter((x) => x.k === 'list').slice(0, 12) };
    },
    songs: ({ q }) => songsOf(q),
    lists: ({ q }) => keep('lists|' + hl + q, 6 * 36e5, () => find(q, 'lists')),
    suggest: async ({ q }) => parse.find(await ask('music/get_search_suggestions', { input: q }), 'searchSuggestionRenderer').map((x) => parse.runs(x.suggestion)).filter(Boolean).slice(0, 7),
    home: () => keep('home|' + hl, 36e5, async () => { const l = (await Promise.all(['FEmusic_home', 'FEmusic_charts'].map((b) => ask('browse', { browseId: b }).then(parse.shelves).catch((e) => { log('songs:', b, String(e.message || e)); return []; })))).flat(); if (!l.length) throw new Error('empty'); return l; }),
    open: ({ id }) => keep('o|' + hl + id, 36e5, () => open(String(id))),
    radio: ({ v }) => keep('r|' + v, 36e5, async () => parse.queue(await ask('next', { videoId: v, playlistId: 'RDAMVM' + v, isAudioOnly: true }))),
    match: ({ t }) => keep('m|' + t.t + '|' + t.a, 24 * 36e5, () => match(t)),
    lyrics: ({ t }) => keep('l|' + t.v, 24 * 36e5, () => lyrics(t)),
    spotify: ({ link }) => keep('sp|' + link, 6e5, () => spotify(String(link))),
    video: async ({ v }) => { const o = await json(`${base || 'https://www.youtube.com'}/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`); return { k: 'song', v, t: o.title || '', a: String(o.author_name || '').replace(/ - Topic$/, ''), d: 0, th: `https://i.ytimg.com/vi/${v}/mqdefault.jpg` }; },
  };
  ipcMain.handle('songs:ask', async (_e, what, o = {}) => {
    if (!Object.hasOwn(DO, what)) return { error: 'what' };
    hl = o.lang === 'en' ? 'en' : 'ar';
    try { return { ok: true, r: await DO[what](o) }; } catch (e) { log('songs:', what, String(e.message || e).slice(0, 120)); return { error: 'net' }; }
  });
};
module.exports.parse = parse;
