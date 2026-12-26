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
  const isVid = (r) => /_(OMV|UGC|OFFICIAL_SOURCE_MUSIC)$/.test(find(r, 'musicVideoType')[0] || ''); // a clip, not a song with a still picture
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
    return { k: 'song', v, t, a, al: album?.text || '', aid: people[0]?.navigationEndpoint.browseEndpoint.browseId || '', d: secs(fixed[0]) || secs(parts.find((x) => secs(x))), th: pic(r), ...(isVid(r) ? { vid: 1 } : {}) };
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
  const queue = (j) => find(j, 'playlistPanelVideoRenderer').map((r) => ({ k: 'song', v: r.videoId, t: runs(r.title), a: (r.longBylineText?.runs || []).map((x) => x.text).join('').split(' • ')[0], al: (r.longBylineText?.runs || []).find((x) => kindOf(x.navigationEndpoint) === 'album')?.text || '', d: secs(runs(r.lengthText)), th: pic(r), ...(isVid(r) ? { vid: 1 } : {}) })).filter((x) => x.v);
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
    const best = l.map((x, i) => [score(x, i), x]).sort((a, b) => b[0] - a[0])[0]; if (t.sure) return best[0] >= 6 ? best[1] : null; if (best[0] >= 4) return best[1];
    const own = (await scFind(`${t.t} ${String(t.a || '').split(/[,،]/)[0]}`, 40).catch(() => [])).slice(0, 8).map((x, i) => [score({ ...x, a: x.a + ' ' + x.t }, i), x]).sort((a, b) => b[0] - a[0])[0]; // (not there: a remix or a cover may be on SoundCloud)
    return own && own[0] >= 6 ? own[1] : best[1];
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
  // ---------- SoundCloud: songs, remixes and covers people put up themselves ----------
  // the same answers its own site reads (the page says which key to use). A song that only gives 30 seconds is left out
  const scKey = () => keep('sckey', 6 * 36e5, async () => { if (base) return 'x'; const m = /"hydratable":"apiClient","data":\{"id":"(\w+)"/.exec(await timed('https://soundcloud.com/search')); if (!m) throw new Error('soundcloud key'); return m[1]; });
  const sc = async (p, again) => { const key = await scKey(); try { return await json(`${base ? base + '/sc' : 'https://api-v2.soundcloud.com'}${p}${p.includes('?') ? '&' : '?'}client_id=${key}`); } catch (e) { if (again || !/HTTP 40[13]/.test(e.message)) throw e; memo.delete('sckey'); return sc(p, true); } };
  const plain = (x) => String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(), scPic = (u) => String(u || '').replace(/-large\.(\w+)/, '-t300x300.$1');
  const scSong = (t) => (t?.title && t.id && !/BLOCK|SNIP/.test(t.policy || '') && t.streamable !== false ? { k: 'song', v: 'sc:' + t.id, t: plain(t.title), a: plain(t.publisher_metadata?.artist || t.user?.username), aid: t.user?.id ? 'sc:u:' + t.user.id : '', d: Math.round((t.full_duration || t.duration || 0) / 1000), th: scPic(t.artwork_url || t.user?.avatar_url), u: t.permalink_url || '' } : null);
  const scCard = (p) => (p?.title && (p.urn || p.id) ? { k: 'list', id: p.kind === 'system-playlist' ? 'sc:s:' + (p.urn || p.id) : 'sc:p:' + p.id, t: plain(p.title), s: 'SoundCloud' + (p.user?.username && p.kind !== 'system-playlist' ? ' • ' + plain(p.user.username) : ''), th: scPic(p.artwork_url || p.calculated_artwork_url || p.tracks?.find((x) => x.artwork_url)?.artwork_url || p.user?.avatar_url) } : null);
  async function scTracks(l) { // a list names all its songs but describes only the first few: the rest are asked for, 50 at a time
    const want = (l || []).filter((x) => x?.id), have = new Map(want.filter((x) => x.title).map((x) => [x.id, x])), miss = want.filter((x) => !x.title).map((x) => x.id).slice(0, 1000), parts = []; for (let i = 0; i < miss.length; i += 50) parts.push(miss.slice(i, i + 50));
    for (let i = 0; i < parts.length; i += 4) for (const r of await Promise.all(parts.slice(i, i + 4).map((p) => sc('/tracks?ids=' + p.join(',')).catch(() => [])))) for (const x of r || []) have.set(x.id, x);
    return want.map((x) => scSong(have.get(x.id))).filter(Boolean);
  }
  const scList = async (p) => ({ t: plain(p.title), s: 'SoundCloud', th: scPic(p.artwork_url || p.calculated_artwork_url), tracks: await scTracks(p.tracks), full: true });
  async function scUser(id) { const [u, t, p] = await Promise.all([sc('/users/' + id), sc(`/users/${id}/tracks?limit=50`), sc(`/users/${id}/playlists?limit=20`).catch(() => null)]); return { t: plain(u.username), s: 'SoundCloud', th: scPic(u.avatar_url), tracks: (t.collection || []).map(scSong).filter(Boolean), shelves: [{ t: 'قوائم', items: (p?.collection || []).map(scCard).filter(Boolean) }].filter((x) => x.items.length), full: true }; }
  const scOpen = async (id) => { const m = /^sc:([psu]):(.+)$/.exec(id); return m[1] === 'u' ? scUser(m[2]) : scList(await sc(m[1] === 's' ? '/system-playlists/' + encodeURIComponent(m[2]) : '/playlists/' + m[2])); };
  const scFind = (q, n = 40) => keep('sc|' + n + q, 36e5, async () => ((await sc(`/search/tracks?limit=${n}&q=${encodeURIComponent(q)}`)).collection || []).map(scSong).filter(Boolean));
  const scLists = (q) => keep('scl|' + q, 6 * 36e5, async () => ((await sc('/search/playlists_without_albums?limit=18&q=' + encodeURIComponent(q))).collection || []).map(scCard).filter(Boolean));
  const scHome = async () => ((await sc('/mixed-selections?limit=12')).collection || []).map((s) => ({ t: { 'Trending by genre': 'الترند في SoundCloud', 'Curated by SoundCloud': 'مختارات SoundCloud' }[s.title], items: (s.items?.collection || []).map(scCard).filter(Boolean) })).filter((s) => s.t && s.items.length);
  async function scLink(url) { const r = await sc('/resolve?url=' + encodeURIComponent(url)); if (r.kind === 'track') { const x = scSong(r); return x ? { t: x.t, one: true, tracks: [x] } : null; } if (r.kind === 'user') return { ...(await scUser(r.id)), src: 'scu' + r.id }; return r.tracks ? { ...(await scList(r)), src: 'sc' + r.id } : null; }
  // a list on Apple Music or Deezer, read from what the site itself gives. (The others are read from their page: see READ in tunes.js)
  async function apple(url) {
    const html = await timed(url, { headers: { 'Accept-Language': 'en' } }), m = /<script type="application\/json" id="serialized-server-data">([\s\S]*?)<\/script>/.exec(html); if (!m) return null;
    const j = JSON.parse(m[1]), secs = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (o.itemKind === 'trackLockup' && Array.isArray(o.items)) secs.push(...o.items); else for (const v of Object.values(o)) walk(v); })(j);
    const pic = (a) => String(a?.dictionary?.url || a?.url || '').replace('{w}x{h}', '300x300').replace('{f}', 'jpg').replace('{c}', 'bb');
    const ld = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((x) => { try { return JSON.parse(x[1]); } catch { return null; } }).find((x) => x && /MusicPlaylist|MusicAlbum/.test(x['@type'])), th = /property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
    const who = ld?.byArtist?.[0]?.name || ld?.byArtist?.name || '', tracks = secs.filter((x) => x.title).map((x) => ({ k: 'song', v: '', t: x.title, a: x.artistName || (x.subtitleLinks || []).map((y) => y.title).join(', ') || who, d: Math.round((x.duration || 0) / 1000), th: '', cv: pic(x.artwork) || th }));
    const un = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim(), name = un(ld?.name || /property="og:title" content="([^"]+)"/.exec(html)?.[1] || /<title>([^<]*?)(?: - [^<]*)?<\/title>/.exec(html)?.[1]).replace(/ (on|على) Apple Music$/i, '').replace(/ by [^]+$/, (m) => (/pl\.u-/.test(url) ? '' : m));
    return { t: name, th, tracks, full: tracks.length < 100 && (!ld?.numTracks || tracks.length >= ld.numTracks) }; // (100 at most come with the page: a longer list is read to its end from the page itself)
  }
  // one song, or a singer's songs, by Apple's own open lookup
  const appleLook = async (id, cc, more = '') => ((await json(`${base ? base + '/it' : 'https://itunes.apple.com'}/lookup?id=${id}&country=${cc}${more}`)).results || []);
  const appleSong = (x) => ({ k: 'song', v: '', t: x.trackName, a: x.artistName || '', d: Math.round((x.trackTimeMillis || 0) / 1000), th: '', cv: String(x.artworkUrl100 || '').replace('100x100', '300x300') });
  async function appleLink(u) { // every kind of Apple Music link: playlist, album, one song, a singer, and your own library
    const p = u.pathname, cc = (/^\/([a-z]{2})(?=\/)/.exec(p) || [])[1] || gl.toLowerCase(), one = u.searchParams.get('i') || (/\/song\/(?:[^/]+\/)?(\d+)/.exec(p) || [])[1], who = (/\/artist\/(?:[^/]+\/)?(?:id)?(\d+)/.exec(p) || [])[1], page = `https://music.apple.com${p}`;
    if (/^\/([a-z]{2}\/)?library\b/.test(p)) return { page, src: p, sign: 'apple' };
    const tryAll = async (f) => { for (const c of [...new Set([cc, 'us'])]) { const l = await f(c).catch(() => []); if (l.length) return l; } return []; };
    if (one) { const x = (await tryAll((c) => appleLook(one, c))).find((y) => y.trackName); if (x) return { t: x.trackName, one: true, tracks: [appleSong(x)] }; }
    if (who) { const l = await tryAll((c) => appleLook(who, c, '&entity=song&limit=100')), a = l.find((x) => x.wrapperType === 'artist'), T = l.filter((x) => x.trackName).map(appleSong); if (T.length) return { t: a?.artistName || T[0].a, th: T[0].cv, tracks: T, full: true, src: p }; }
    const r = await apple(page).catch((e) => { log('songs: apple', String(e.message || e).slice(0, 80)); return null; }); if (r?.tracks.length) return { ...r, src: p, ...(r.full ? {} : { page }) }; return { page, src: p };
  }
  async function deezer(kind, id) {
    const j = await json(`${base ? base + '/dz' : 'https://api.deezer.com'}/${kind}/${id}`); if (j.error) return { error: 'private' }; const th = j.picture_medium || j.cover_medium || ''; let l = j.tracks?.data || [], next = j.tracks?.next || (l.length < (j.nb_tracks || 0) ? `https://api.deezer.com/${kind}/${id}/tracks?index=${l.length}&limit=100` : ''), n = 0;
    while (next && n++ < 20) { const p = await json(next).catch(() => null); if (!p?.data?.length) break; l = l.concat(p.data); next = p.next; }
    return { t: j.title || '', th, tracks: l.map((x) => ({ k: 'song', v: '', t: x.title, a: x.artist?.name || j.artist?.name || '', d: x.duration || 0, th: '', cv: x.album?.cover_medium || th })), full: true };
  }
  // a list a site writes in its page for search engines (schema.org)
  async function listed(url) {
    const html = await timed(url, { headers: { 'Accept-Language': hl } }), un = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&'), all = [];
    for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) { try { const j = JSON.parse(m[1]); all.push(...[].concat(j['@graph'] || j)); } catch {} }
    const o = all.find((x) => /MusicPlaylist|MusicAlbum/.test(x?.['@type']) || (x?.track && x.name)); if (!o) return null; const who = (x) => [].concat(x?.byArtist || []).map((y) => y.name || y).join(', '), T = [].concat(o.track?.itemListElement || o.track || o.tracks || []).map((x) => x.item || x), th = /property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
    const len = (d) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return m ? (m[1] || 0) * 3600 + (m[2] || 0) * 60 + Number(m[3] || 0) : 0; }, tracks = T.filter((x) => x?.name).map((x) => ({ k: 'song', v: '', t: un(x.name), a: un(who(x) || who(o)), d: len(x.duration), th: '', cv: un(th) }));
    return tracks.length ? { t: un(o.name), th: un(th), tracks, full: tracks.length >= Number(o.numTracks || o.numtracks || 0) } : null;
  }
  // a link from anywhere. { page } = the app has to open the page itself and read it
  async function link(url) {
    let u = new URL(url); if (/(^|\.)(spotify\.link|spoti\.fi|link\.deezer\.com|deezer\.page\.link|on\.soundcloud\.com|snd\.sc|link\.tidal\.com|apple\.co|open\.anghami\.com|youtu\.be)$/.test(u.hostname) && !/youtu/.test(u.hostname)) { const r = await net.fetch(url); u = new URL(r.url); }
    const h = u.hostname.replace(/^www\./, ''), p = u.pathname; let m;
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) { const l = u.searchParams.get('list'), v = u.searchParams.get('v') || (/^\/(?:shorts\/|embed\/)?([\w-]{11})$/.exec(p) || [])[1]; if (l && !/^(RD|LL|WL)/.test(l)) return { ...(await open(/^(OLAK|PL|UU|FL|VL)/.test(l) ? 'VL' + l.replace(/^VL/, '') : l)), src: l }; if (v) { const x = await DO.video({ v }); return { t: x.t, one: true, tracks: [x] }; } return { page: u.href }; }
    if (h === 'open.spotify.com' && (m = /(playlist|album|track|artist)\/(\w+)/.exec(p))) { const r = await spotify(`spotify:${m[1]}:${m[2]}`); if (r.error) return { ...r, page: `https://open.spotify.com/${m[1]}/${m[2]}` }; return { ...r, src: m[2], one: m[1] === 'track', ...(r.full === false ? { page: `https://open.spotify.com/${m[1]}/${m[2]}` } : {}) }; }
    if (/(^|\.)deezer\.com$/.test(h) && (m = /\/(playlist|album)\/(\d+)/.exec(p))) return { ...(await deezer(m[1], m[2])), src: 'dz' + m[2] };
    if (h === 'soundcloud.com' && !/^\/(you|discover|search)\b/.test(p)) { const r = await scLink(u.href).catch(() => null); if (r?.tracks.length) return r; return { page: u.href, src: h + p }; }
    if (/(^|\.)(music|itunes)\.apple\.com$/.test(h)) return appleLink(u);
    const r = await listed(u.href).catch(() => null); if (r) return { ...r, src: h + p, ...(r.full ? {} : { page: u.href }) }; // (Anghami and others)
    return { page: u.href, src: h + p };
  }
  // the real music video of a song (songs themselves come with a still picture)
  async function clipOf(t) {
    const who = flat(String(t.a || '').split(/[,،&]/)[0]), name = flat(t.t), l = parse.find(await ask('search', { query: `${t.t} ${String(t.a || '').split(/[,،]/)[0]}`, params: 'EgWKAQIQAWoKEAkQChAFEAMQBA==' }), 'musicShelfRenderer').flatMap((s) => parse.list(s.contents)).filter((x) => x.k === 'song').slice(0, 10);
    const all = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // (the whole title: "Coldplay - Yellow (Official Video)")
    const s = l.map((x, i) => { const n = all(x.t), a = all(x.a); return [(n === name ? 5 : name && n.includes(name) ? 4 : 0) + (who && (a.includes(who) || n.includes(who) || (a && who.includes(a))) ? 3 : 0) + (x.vid ? 1 : 0) - (/live|cover|reaction|karaoke|حفل|جلسة|كاريوكي/i.test(x.t) && !/live|حفل|جلسة/i.test(t.t) ? 3 : 0) - i * .2, x]; }).sort((x, y) => y[0] - x[0])[0];
    return s && s[0] >= 6 ? { v: s[1].v, d: s[1].d } : null;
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
    if (/^sc:/.test(t.v)) return null; const nx = await ask('next', { videoId: t.v, isAudioOnly: true }), id = parse.find(nx, 'browseId').find((x) => /^MPLY/.test(x)); if (!id) return null;
    const d = parse.find(await ask('browse', { browseId: id }), 'musicDescriptionShelfRenderer')[0]; const text = parse.runs(d?.description);
    return text ? { text } : null;
  }
  const DO = {
    async search({ q }) {
      const [songs, artists, albums, lists] = await Promise.all([songsOf(q), ...['artists', 'albums', 'lists'].map((k) => keep(k + '|' + hl + q, 36e5, () => find(q, k)).catch(() => []))]);
      return { songs, artists: artists.filter((x) => x.k === 'artist').slice(0, 8), albums: albums.filter((x) => x.k === 'album').slice(0, 12), lists: lists.filter((x) => x.k === 'list').slice(0, 12) };
    },
    songs: ({ q }) => songsOf(q),
    sc: ({ q }) => scFind(q),
    scLists: ({ q }) => scLists(q),
    videos: ({ q }) => keep('v|' + hl + q, 36e5, async () => { // all of YouTube: covers, remixes, live, whatever isn't a "song"
      const j = await json(`${base || 'https://www.youtube.com'}/youtubei/v1/search?prettyPrint=false`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: `2.${day()}.01.00`, hl, gl } }, query: q, params: 'EgIQAQ%3D%3D' }) });
      return parse.find(j, 'videoRenderer').map((r) => ({ k: 'song', v: r.videoId, t: parse.runs(r.title), a: parse.runs(r.ownerText || r.longBylineText), d: parse.secs(r.lengthText?.simpleText || parse.runs(r.lengthText)), vid: 1, th: `https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg` })).filter((x) => x.v && x.t && x.d); // (no live streams)
    }),
    // the colour a cover leaves in the eye: strong colours count more than greys
    tone: ({ u }) => keep('t|' + u, 24 * 36e5, async () => {
      const { nativeImage } = require('electron'); let b; if (/^https?:/.test(u)) { const r = await net.fetch(u, { headers: { Accept: 'image/jpeg,image/png' } }); b = Buffer.from(await r.arrayBuffer()); } else b = require('fs').readFileSync(/^file:/.test(u) ? require('url').fileURLToPath(u) : u);
      const im = nativeImage.createFromBuffer(b); if (im.isEmpty()) return null; const p = im.resize({ width: 20, height: 20, quality: 'good' }).toBitmap(); let R = 0, G = 0, B = 0, W = 0;
      for (let i = 0; i + 3 < p.length; i += 4) { const [c, g, r] = [p[i], p[i + 1], p[i + 2]], hi = Math.max(r, g, c), lo = Math.min(r, g, c), w = .04 + ((hi - lo) / (hi || 1)) ** 2 * (hi / 255); R += r * w; G += g * w; B += c * w; W += w; }
      return [R / W, G / W, B / W].map(Math.round);
    }),
    lists: ({ q }) => keep('lists|' + hl + q, 6 * 36e5, () => find(q, 'lists')),
    suggest: async ({ q }) => parse.find(await ask('music/get_search_suggestions', { input: q }), 'searchSuggestionRenderer').map((x) => parse.runs(x.suggestion)).filter(Boolean).slice(0, 7),
    home: () => keep('home|' + hl, 36e5, async () => { const l = (await Promise.all(['FEmusic_home', 'FEmusic_charts'].map((b) => ask('browse', { browseId: b }).then(parse.shelves).catch((e) => { log('songs:', b, String(e.message || e)); return []; })))).flat(); if (!l.length) throw new Error('empty'); const s = await Promise.race([scHome().catch(() => []), new Promise((r) => setTimeout(r, 6000, []))]); l.splice(3, 0, ...s); return l; }),
    open: ({ id }) => keep('o|' + hl + id, 36e5, () => (/^sc:/.test(id) ? scOpen(id) : open(String(id)))),
    radio: ({ v }) => keep('r|' + v, 36e5, async () => /^sc:/.test(v) ? ((await sc(`/tracks/${v.slice(3)}/related?limit=30`)).collection || []).map(scSong).filter(Boolean) : parse.queue(await ask('next', { videoId: v, playlistId: 'RDAMVM' + v, isAudioOnly: true }))),
    match: ({ t }) => keep('m|' + (t.sure ? 1 : '') + t.t + '|' + t.a, 24 * 36e5, () => match(t)),
    lyrics: ({ t }) => keep('l|' + t.v, 24 * 36e5, () => lyrics(t)),
    spotify: ({ link }) => keep('sp|' + link, 6e5, () => spotify(String(link))),
    link: ({ url }) => keep('u|' + url, 6e5, () => link(String(url))),
    clip: ({ t }) => keep('c|' + t.t + '|' + t.a, 24 * 36e5, () => clipOf(t)),
    video: async ({ v }) => { const o = await json(`${base || 'https://www.youtube.com'}/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`); return { k: 'song', v, t: o.title || '', a: String(o.author_name || '').replace(/ - Topic$/, ''), d: 0, th: `https://i.ytimg.com/vi/${v}/mqdefault.jpg` }; },
  };
  ipcMain.handle('songs:ask', async (_e, what, o = {}) => {
    if (!Object.hasOwn(DO, what)) return { error: 'what' };
    hl = o.lang === 'en' ? 'en' : 'ar';
    try { return { ok: true, r: await DO[what](o) }; } catch (e) { log('songs:', what, String(e.message || e).slice(0, 120)); return { error: 'net' }; }
  });
};
module.exports.parse = parse;
