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
  const isOmv = (r) => /_(OMV|OFFICIAL_SOURCE_MUSIC)$/.test(find(r, 'musicVideoType')[0] || ''); // the artist's own clip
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
    return { k: 'song', v, t, a, al: album?.text || '', aid: people[0]?.navigationEndpoint.browseEndpoint.browseId || '', d: secs(fixed[0]) || secs(parts.find((x) => secs(x))), th: pic(r), ...(isVid(r) ? { vid: 1 } : {}), ...(isOmv(r) ? { omv: 1 } : {}) };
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
  const queue = (j) => find(j, 'playlistPanelVideoRenderer').map((r) => ({ k: 'song', v: r.videoId, t: runs(r.title), a: (r.longBylineText?.runs || []).map((x) => x.text).join('').split(' • ')[0], aid: (r.longBylineText?.runs || []).map((x) => x.navigationEndpoint).find((x) => kindOf(x) === 'artist')?.browseEndpoint.browseId || '', al: (r.longBylineText?.runs || []).find((x) => kindOf(x.navigationEndpoint) === 'album')?.text || '', d: secs(runs(r.lengthText)), th: pic(r), ...(isVid(r) ? { vid: 1 } : {}) })).filter((x) => x.v);
  return { find, runs, shelves, open, queue, more, list, secs };
})();

module.exports = function setupSongs({ ipcMain, net, log, app, base }) {
  const YT = base || 'https://music.youtube.com', LRC = base ? base + '/lrc' : 'https://lrclib.net', SP = base ? base + '/sp' : 'https://open.spotify.com';
  const WANT = { songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', artists: 'EgWKAQIgAWoKEAkQChAFEAMQBA==', albums: 'EgWKAQIYAWoKEAkQChAFEAMQBA==', lists: 'EgeKAQQoAEABagoQAxAEEAoQCRAF' };
  let hl = 'ar', gl = 'SA'; try { gl = app.getLocaleCountryCode() || 'SA'; } catch {}
  const memo = new Map(); // what was asked a moment ago is answered at once
  const keep = (k, ms, fn) => { const m = memo.get(k); if (m && Date.now() - m.at < ms) return m.p; const p = fn(); memo.set(k, { at: Date.now(), p }); p.then((x) => { if (x === null) memo.delete(k); }, () => memo.delete(k)); if (memo.size > 250) memo.delete(memo.keys().next().value); return p; };
  const timed = async (url, o = {}, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await net.fetch(url, { ...o, signal: c.signal }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(t); } };
  const json = async (url, o, ms) => JSON.parse(await timed(url, o, ms));
  const day = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  // Never more than a few questions at a time, a moment apart; when YouTube says "enough", the quiet lookups (which recording, which clip) rest for a while
  let going = 0, lastAt = 0, restTill = 0; const line = [], step = () => { if (!line.length || going >= 3) return; const wait = lastAt + (base ? 0 : 130) - Date.now(); if (wait > 0) { clearTimeout(step.t); step.t = setTimeout(step, wait); return; } lastAt = Date.now(); going++; const [fn, ok, no] = line.shift(); fn().then(ok, no).finally(() => { going--; step(); }); step(); };
  const calm = (fn) => new Promise((ok, no) => { line.push([fn, ok, no]); step(); });
  const ask = (what, body, q = '', l = hl) => calm(() => ask1(what, body, q, l)).catch((e) => { if (/HTTP (403|429)/.test(e.message)) { if (Date.now() > restTill) log('songs: YouTube wants a pause', what); restTill = Date.now() + 120e3; } throw e; });
  const ask1 = (what, body, q, l) => json(`${YT}/youtubei/v1/${what}?prettyPrint=false${q}`, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: `1.${day()}.01.00`, hl: l, gl } }, ...body }) });
  const find = async (q, kind, l = hl) => (parse.shelves(await ask('search', { query: q, params: WANT[kind] }, '', l)).flatMap((s) => s.items));
  const songsOf = (q, h = hl) => keep('s|' + h + q, 36e5, () => find(q, 'songs', h).then((l) => l.filter((x) => x.k === 'song')));

  // a song known only by its name (from a Spotify list): the one with the same name, singer and length
  const flat = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0640\u0670]/g, '').replace(/\(.*?\)|\[.*?\]|\s-\s.*$|\bfeat\b.*$/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Is it really that song? YouTube writes an Arabic song in Arabic letters or in English ones depending on who asks, so everything is asked for in
  // both. Names are compared by their letters, then by their sound ("Wehbe", "Wahbe"). Remixes, covers, 8D and the like are other songs
  const bones = (x) => flat(x).replace(/[aeiouwy'h]/g, '').replace(/(.)\1+/g, '$1').replace(/ /g, ''), latin = (x) => /[a-z]/.test(flat(x));
  const near = (a, b) => { const x = flat(a), y = flat(b); return !x || !y ? 0 : x === y ? 3 : (x.length > 2 && ` ${y} `.includes(` ${x} `)) || (y.length > 2 && ` ${x} `.includes(` ${y} `)) ? 2 : latin(a) && latin(b) && bones(a).length > 2 && bones(a) === bones(b) ? 2 : 0; };
  const ODD = [/re-?mix|rmx|ريمكس|رمكس|ريميكس/i, /mash-?up|megamix|medley|ميدلي/i, /\b[89]d\b|\b16d\b/i, /slowed|reverb|بطيء|مبطأ/i, /sped ?up|speed ?up|nightcore|مسرع/i, /\bcovers?\b|كوفر|كفر(?=\s|$)|tribute/i, /karaoke|كاريوكي|instrumental|بدون موسيقى|موسيقى فقط|عزف/i, /\blive\b|حفل|جلسة|لايف|concert/i, /reaction|ردة فعل|tutorial|تعليم/i, /bass ?boost/i, /\b(piano|guitar|violin|oud) (version|ver)/i, /\b(ai|a\.i\.) (cover|version)/i, /\b1 ?hour|ساعة كاملة|loop\b/i];
  const odd = (title, want) => ODD.some((x) => x.test(title) && !x.test(want)), whoIn = (who, l) => who.some((w) => l.some((a) => near(w, a)));
  // Asked in the language the title is written in; in the other one only when that gave nothing. (YouTube turns you away for a while when it's asked too much)
  const wrap = (l) => (l || []).map((x, i) => ({ x, i, ts: [x.t], as: String(x.a).split(/[,،&]/) }));
  const inTurn = async (q, title, pick, fn = songsOf) => { const l = latin(title) ? ['en', 'ar'] : ['ar', 'en']; let bad = null, seen = []; for (const h of l) { try { const got = wrap(await again(() => fn(q, h), 2)); for (const o of got) { const w = seen.find((y) => y.x.v === o.x.v); if (w) { o.ts.push(...w.ts); o.as.push(...w.as); } } seen = got; const best = pick(got); if (best) return best; } catch (e) { bad = e; } } if (bad && !seen.length) throw bad; return null; };
  // is there anything in this title besides the song and the singer? ("Official Video", "Lyrics", "HD" say nothing; any other word means it's something else)
  const words = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0640\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const PLAIN = new Set(words('official music video audio lyrics lyric videoclip clip hd hq 4k uhd 1080p 720p full song original mv m v the ft feat featuring and with by from album single exclusive new visualizer visualiser topic vevo remastered remaster explicit clean version كليب فيديو الكليب الفيديو كلمات اغنيه رسمي الرسمي حصري حصريا جوده عاليه من البوم اداء غناء النسخه الاصليه مع و'));
  const extra = (title, names, who) => { const ok = new Set([...names, ...who].flatMap(words)), bn = new Set(who.flatMap(words).filter((w) => /[a-z]/.test(w)).map(bones).filter((w) => w.length > 1)); return words(title).filter((w) => !ok.has(w) && !PLAIN.has(w) && !/^(19|20)\d\d$/.test(w) && !(/[a-z]/.test(w) && bn.has(bones(w)))); };
  async function match(t) { // looked for among the songs first; when it isn't one of them, in all of YouTube and on SoundCloud. No song is better than another song
    const who = String(t.a || '').split(/[,،&]/).map((x) => x.trim()).filter(Boolean), q = `${t.t} ${who[0] || ''}`.trim(), bare = String(t.t || '').replace(/\(.*?\)|\[.*?\]|\s-\s.*$/g, '').trim();
    const gap = (x) => (t.d && x.d ? Math.abs(t.d - x.d) : -1), pick = (l) => l.map((o) => { const n = Math.max(...o.ts.map((y) => near(t.t, y))), a = !who.length || whoIn(who, o.as), g = gap(o.x); if (!n || o.ts.some((y) => odd(y, t.t))) return null; if (!a && !(n === 3 && g >= 0 && g <= 2 && !t.sure)) return null; if (g > 45 || (n < 3 && g > 12)) return null; return [n + (a ? 4 : 0) + (g < 0 ? 0 : g <= 3 ? 3 : g > 20 ? -2 : 0) - o.i * .1, o.x]; }).filter(Boolean).sort((a, b) => b[0] - a[0])[0];
    let best = await inTurn(q, t.t, pick); if (!best && bare && bare !== t.t) best = await inTurn(`${bare} ${who[0] || ''}`, bare, pick).catch(() => null); if (best || t.sure) return best?.[1] || null;
    // (there the title is "Singer - Song (Official Audio)" and the name beside it is whoever put it up: the singer has to be in one of them)
    const loose = (l) => l.map((x, i) => ({ x, i, ts: [x.t], as: [x.a, x.t] })).filter((o) => who.length && whoIn(who, o.as) && (gap(o.x) < 0 || gap(o.x) <= 12)), [vids, own] = await Promise.all([DO.videos({ q }).catch(() => []), scFind(q, 40).catch(() => [])]);
    return (pick(loose(vids).slice(0, 10)) || pick(loose(own).slice(0, 10)) || pick(loose(await quiet_(src.auFind(q))).slice(0, 10)))?.[1] || null;
  }
  // Spotify's page for other sites describes the first 100 songs only. The list itself (every song's number, in order) is open to the same
  // page, so the rest are asked for by their numbers, a few at a time
  const prog = { n: 0, of: 0 }, B62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', hex = (id) => { let n = 0n; for (const c of id) n = n * 62n + BigInt(B62.indexOf(c)); return n.toString(16).padStart(32, '0'); };
  const pool = async (l, n, fn) => { let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) { const k = i++; await fn(l[k], k); } })); };
  const again = async (fn, n = 4) => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n || /HTTP 40[0134]/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 600 * 2 ** i)); } } };
  async function spotifyAll(id, token, have) {
    const SC_ = base ? base + '/spc' : 'https://spclient.wg.spotify.com', o = { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } }; let uris = [], of = 0;
    for (let n = 0; n < 40; n++) { const j = await again(() => json(`${SC_}/playlist/v2/playlist/${id}?format=json${uris.length ? `&from=${uris.length}&length=500` : ''}`, o)), got = (j.contents?.items || []).map((x) => x.uri); of = j.length || of; if (uris.length && (j.contents?.pos || 0) < uris.length) break; uris = uris.concat(got); if (!got.length || uris.length >= of) break; }
    const un = (x) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch { return x; } }, known = new Map(have.map((x) => [x.uri, x])), out = new Array(uris.length).fill(null); prog.of = uris.length; prog.n = 0; let lost = 0;
    await pool(uris, 8, async (u, i) => {
      const [, kind, x] = u.split(':');
      if (known.has(u) && known.get(u).cv) out[i] = known.get(u);
      else if (kind === 'local') { const [, , a, al, t, d] = u.split(':'); if (t) out[i] = { k: 'song', v: '', t: un(t), a: un(a || ''), d: Number(d) || 0, th: '', cv: '' }; } // (a file of theirs: its name is in the address)
      else if (kind === 'track') {
        const m = await again(() => json(`${SC_}/metadata/4/track/${hex(x)}?market=from_token`, o)).catch(() => null);
        if (m?.name) { const im = (m.album?.cover_group?.image || []).find((y) => y.size === 'DEFAULT')?.file_id; out[i] = { k: 'song', uri: u, v: '', t: m.name, a: (m.artist || []).map((y) => y.name).join(', '), d: Math.round((m.duration || 0) / 1000), th: '', cv: im ? 'https://i.scdn.co/image/' + im : '' }; }
        else if (known.has(u)) out[i] = known.get(u);
        else { const e = await spEntity('track', x).catch(() => null); if (e?.e) out[i] = { ...spSong(e.e, ''), uri: u }; else lost++; }
      }
      prog.n++;
    });
    prog.of = 0; return { tracks: out.filter(Boolean), of: uris.filter((u) => /^spotify:(track|local):/.test(u)).length, lost };
  }
  const spSong = (x, th) => ({ k: 'song', v: '', t: x.title || x.name || '', a: String(x.subtitle || (x.artists || []).map((y) => y.name).join(', ')).replace(/\u00a0/g, ' '), d: Math.round((x.duration || 0) / 1000), th: '', cv: th, uri: x.uri || '' });
  async function spEntity(kind, id) { const nd = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(await timed(`${SP}/embed/${kind}/${id}`)); if (!nd) return null; return { e: JSON.parse(nd[1])?.props?.pageProps?.state?.data?.entity, token: /"accessToken":"([^"]+)"/.exec(nd[1])?.[1] || '' }; }
  async function spotify(link) { // a public Spotify playlist / album / song, read from the page Spotify gives to other sites
    const m = /(playlist|album|track|artist)[/:](\w+)/.exec(link); if (!m) return { error: 'link' };
    const E = await again(() => spEntity(m[1], m[2])), e = E?.e;
    if (!e) return { error: 'private' };
    const th = e.coverArt?.sources?.[0]?.url || e.visualIdentity?.image?.slice(-1)[0]?.url || '';
    let tracks = m[1] === 'track' ? [spSong(e, th)] : (e.trackList || []).filter((x) => !x.entityType || x.entityType === 'track').map((x) => spSong(x, m[1] === 'playlist' ? '' : th)), full = tracks.length < 100;
    if (m[1] === 'playlist' && E.token) { try { const r = await spotifyAll(m[2], E.token, tracks); if (r.tracks.length >= tracks.length) { tracks = r.tracks; full = !r.lost && tracks.length >= r.of; } log('songs: spotify list', tracks.length, 'of', r.of); } catch (x) { prog.of = 0; log('songs: spotify, only the first songs', tracks.length, String(x.message || x).slice(0, 80)); } }
    return { t: e.name || e.title || '', s: 'Spotify', th, tracks: tracks.filter((x) => x.t).map(({ uri, ...x }) => ({ ...x, ...(/^spotify:track:\w{22}$/.test(uri || '') ? { o: uri } : {}) })), full };
  }
  // ---------- SoundCloud: songs, remixes and covers people put up themselves ----------
  // the same answers its own site reads (the page says which key to use). A song that only gives 30 seconds is left out
  const scKey = () => keep('sckey', 6 * 36e5, async () => { if (base) return 'x'; const m = /"hydratable":"apiClient","data":\{"id":"(\w+)"/.exec(await timed('https://soundcloud.com/search')); if (!m) throw new Error('soundcloud key'); return m[1]; });
  const sc = async (p, again) => { const key = await scKey(); try { return await json(`${base ? base + '/sc' : 'https://api-v2.soundcloud.com'}${p}${p.includes('?') ? '&' : '?'}client_id=${key}`); } catch (e) { if (again || !/HTTP 40[13]/.test(e.message)) throw e; memo.delete('sckey'); return sc(p, true); } };
  const plain = (x) => String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(), scPic = (u) => String(u || '').replace(/-large\.(\w+)/, '-t300x300.$1');
  const scSong = (t) => (t?.title && t.id && !/BLOCK|SNIP/.test(t.policy || '') && t.streamable !== false ? { k: 'song', v: 'sc:' + t.id, t: plain(t.title), a: plain(t.publisher_metadata?.artist || t.user?.username), aid: t.user?.id ? 'sc:u:' + t.user.id : '', d: Math.round((t.full_duration || t.duration || 0) / 1000), th: scPic(t.artwork_url || t.user?.avatar_url), u: t.permalink_url || '' } : null);
  const scCard = (p) => (p?.title && (p.urn || p.id) ? { k: 'list', id: p.kind === 'system-playlist' ? 'sc:s:' + (p.urn || p.id) : 'sc:p:' + p.id, t: plain(p.title), s: 'SoundCloud' + (p.user?.username && p.kind !== 'system-playlist' ? ' • ' + plain(p.user.username) : ''), th: scPic(p.artwork_url || p.calculated_artwork_url || p.tracks?.find((x) => x.artwork_url)?.artwork_url || p.user?.avatar_url) } : null);
  async function scTracks(l) { // a list names all its songs but describes only the first few: the rest are asked for, 50 at a time
    const want = (l || []).filter((x) => x?.id), have = new Map(want.filter((x) => x.title).map((x) => [x.id, x])), miss = want.filter((x) => !x.title).map((x) => x.id), parts = []; for (let i = 0; i < miss.length; i += 50) parts.push(miss.slice(i, i + 50));
    for (let i = 0; i < parts.length; i += 4) for (const r of await Promise.all(parts.slice(i, i + 4).map((p) => again(() => sc('/tracks?ids=' + p.join(','))).catch(() => [])))) for (const x of r || []) have.set(x.id, x);
    return want.map((x) => scSong(have.get(x.id))).filter(Boolean);
  }
  const scList = async (p) => ({ t: plain(p.title), s: 'SoundCloud', th: scPic(p.artwork_url || p.calculated_artwork_url), tracks: await scTracks(p.tracks), full: true });
  const scPages = async (p, max = 25) => { const r = await sc(p); let next = r.next_href; for (let n = 0; next && n < max; n++) { const u = new URL(next), q = await sc(u.pathname + u.search).catch(() => null); if (!q?.collection?.length) break; r.collection.push(...q.collection); next = q.next_href; } return r; };
  async function scUser(id) { const [u, t, p] = await Promise.all([sc('/users/' + id), scPages(`/users/${id}/tracks?limit=200`), sc(`/users/${id}/playlists?limit=20`).catch(() => null)]); return { t: plain(u.username), s: 'SoundCloud', th: scPic(u.avatar_url), tracks: (t.collection || []).map(scSong).filter(Boolean), shelves: [{ t: 'قوائم', items: (p?.collection || []).map(scCard).filter(Boolean) }].filter((x) => x.items.length), full: true }; }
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
    return { t: name, th, tracks, full: Number(ld?.numTracks) > 0 ? tracks.length >= Number(ld.numTracks) : !tracks.length || tracks.length % 100 !== 0 }; // (100 at most come with the page: a longer list is read to its end from the page itself)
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
    const r = await again(() => apple(page), 2).catch((e) => { log('songs: apple', String(e.message || e).slice(0, 80)); return null; }); if (r?.tracks.length) return { ...r, src: p, ...(r.full ? {} : { page }) }; return { page, src: p };
  }
  async function deezer(kind, id) {
    const j = await json(`${base ? base + '/dz' : 'https://api.deezer.com'}/${kind}/${id}`); if (j.error) return { error: 'private' }; const th = j.picture_medium || j.cover_medium || ''; let l = j.tracks?.data || [], next = j.tracks?.next || (l.length < (j.nb_tracks || 0) ? `https://api.deezer.com/${kind}/${id}/tracks?index=${l.length}&limit=100` : ''), n = 0;
    while (next && n++ < 60) { const p = await again(() => json(next)).catch(() => null); if (!p?.data?.length) break; l = l.concat(p.data); next = p.next; }
    return { t: j.title || '', th, tracks: l.map((x) => ({ k: 'song', v: '', t: x.title, a: x.artist?.name || j.artist?.name || '', d: x.duration || 0, th: '', cv: x.album?.cover_medium || th })), full: l.length >= (j.nb_tracks || 0) };
  }
  // a list a site writes in its page for search engines (schema.org)
  const pageOf = (url) => keep('pg|' + url, 6e4, () => timed(url, { headers: { 'Accept-Language': hl } }));
  async function listed(url) {
    const html = await pageOf(url), un = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&'), all = [];
    for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) { try { const j = JSON.parse(m[1]); all.push(...[].concat(j['@graph'] || j)); } catch {} }
    const o = all.find((x) => /MusicPlaylist|MusicAlbum/.test(x?.['@type']) || (x?.track && x.name)); if (!o) return null; const who = (x) => [].concat(x?.byArtist || []).map((y) => y.name || y).join(', '), T = [].concat(o.track?.itemListElement || o.track || o.tracks || []).map((x) => x.item || x), th = /property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
    const len = (d) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return m ? (m[1] || 0) * 3600 + (m[2] || 0) * 60 + Number(m[3] || 0) : 0; }, tracks = T.filter((x) => x?.name).map((x) => ({ k: 'song', v: '', t: un(x.name), a: un(who(x) || who(o)), d: len(x.duration), th: '', cv: un(th) }));
    return tracks.length ? { t: un(o.name), th: un(th), tracks, full: tracks.length >= Number(o.numTracks || o.numtracks || 0) } : null;
  }
  // one song's page on any site: what it says about itself for sharing (title, singer, cover)
  async function lone(url) {
    const html = await pageOf(url), un = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&amp;/g, '&').trim(), meta = (k) => un((new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html) || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i').exec(html) || [])[1]);
    let ld = null; for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) { try { const j = JSON.parse(m[1]); ld ||= [].concat(j['@graph'] || j).find((x) => /MusicRecording/.test(x?.['@type'])); } catch {} }
    if (!ld && !/song/.test(meta('og:type')) && !/\/(tracks?|songs?)\//i.test(new URL(url).pathname)) return null;
    let t = un(ld?.name) || meta('og:title') || meta('twitter:title'), a = [].concat(ld?.byArtist || ld?.inAlbum?.byArtist || []).map((x) => un(x.name || x)).join(', ') || meta('music:musician_name'); if (!t) return null;
    t = t.replace(/\s*[|–—-]\s*(TIDAL|Qobuz|Amazon Music|Audiomack|Anghami|Bandcamp|Boomplay|Napster|Deezer)\b.*$/i, ''); if (!a) { const m = /^(.+?)\s+(?:by|-|–|من)\s+(.+)$/.exec(t); if (m) { const by = / by /.test(t); [t, a] = by ? [m[1], m[2]] : [m[2], m[1]]; } }
    return { t, one: true, tracks: [{ k: 'song', v: '', t, a, d: 0, th: '', cv: meta('og:image') }] };
  }
  const src = require('./songsrc')({ net, log, json, timed, pageOf, base }), quiet_ = (p) => p.catch(() => []), isYt = (v) => /^[\w-]{11}$/.test(v || '');
  // a list a friend sent from Silver Bullet (docs/list.html#...): the songs' numbers are in the link itself, and their names too when they fit
  async function shared(u) {
    const q = new URLSearchParams(u.hash.slice(1)), ids = (q.get('l') || '').match(/\.\d+\.|[\w-]{11}/g) || []; if (!ids.length) return { error: 'link' }; let names = [];
    try { if (q.get('t')) names = require('zlib').inflateRawSync(Buffer.from(q.get('t'), 'base64url'), { maxOutputLength: 1 << 20 }).toString('utf8').split('\n').map((x) => x.split('\t')); } catch {}
    const out = ids.map((id, i) => { const [t = '', a = '', d = 0] = names[i] || [], sc_ = id[0] === '.'; return { k: 'song', v: sc_ ? 'sc:' + id.slice(1, -1) : id, t: t.slice(0, 120), a: a.slice(0, 80), d: Number(d) || 0, th: sc_ ? '' : `https://i.ytimg.com/vi/${id}/mqdefault.jpg` }; }), yt = out.filter((x) => !/^sc:/.test(x.v));
    for (let i = 0; i < yt.length; i += 50) { const l = yt.slice(i, i + 50), j = await ask('music/get_queue', { videoIds: l.map((x) => x.v) }).catch(() => null), by = new Map((j ? parse.queue(j) : []).map((x) => [x.v, x])); for (const x of l) { const y = by.get(x.v); if (y) Object.assign(x, { t: y.t || x.t, a: y.a || x.a, d: y.d || x.d, th: y.th || x.th }); } } // (their real covers)
    await pool(yt.filter((x) => !x.t), 3, async (x) => { const y = await DO.video({ v: x.v }).catch(() => null); if (y) Object.assign(x, { t: y.t, a: y.a }); });
    await pool(out.filter((x) => /^sc:/.test(x.v)), 3, async (x) => { const y = scSong(await sc('/tracks/' + x.v.slice(3)).catch(() => null)); if (y) Object.assign(x, y); });
    const tracks = out.filter((x) => x.t); return { t: (q.get('n') || 'قائمة من صديق').slice(0, 60), tracks, th: tracks[0]?.th || '', full: true, src: 'share:' + require('crypto').createHash('md5').update(ids.join('')).digest('hex').slice(0, 16) };
  }
  // a link from anywhere. { page } = the app has to open the page itself and read it
  async function link(url) {
    let u = new URL(url); if (/(^|\.)(spotify\.link|spoti\.fi|link\.deezer\.com|deezer\.page\.link|on\.soundcloud\.com|snd\.sc|link\.tidal\.com|tidal\.link|apple\.co|open\.anghami\.com|amzn\.to|album\.link|song\.link|youtu\.be)$/.test(u.hostname) && !/youtu/.test(u.hostname)) { const r = await net.fetch(url); u = new URL(r.url); }
    const h = u.hostname.replace(/^www\./, ''), p = u.pathname; let m;
    const own_ = await src.first(u).catch((e) => { log('songs: link', h, String(e.message || e).slice(0, 80)); return null; }); if (own_?.tracks.length) return own_;
    if (/silver-bullet\/.*docs\/list\.html$/i.test(p + u.search) && /[#&]l=/.test(u.hash)) return shared(u);
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) { const l = u.searchParams.get('list'), v = u.searchParams.get('v') || (/^\/(?:shorts\/|embed\/)?([\w-]{11})$/.exec(p) || [])[1]; if (l && !/^(RD|LL|WL|LM)/.test(l)) return { ...(await open(/^(OLAK|PL|UU|FL|VL)/.test(l) ? 'VL' + l.replace(/^VL/, '') : l)), src: l }; if (v) { const x = await DO.video({ v }); return { t: x.t, one: true, tracks: [x] }; } return { page: u.href }; }
    if (h === 'open.spotify.com' && (m = /(playlist|album|track|artist)\/(\w+)/.exec(p))) { const r = await spotify(`spotify:${m[1]}:${m[2]}`); if (r.error) return { ...r, page: `https://open.spotify.com/${m[1]}/${m[2]}` }; return { ...r, src: m[2], one: m[1] === 'track', ...(r.full === false ? { page: `https://open.spotify.com/${m[1]}/${m[2]}` } : {}) }; }
    if (/(^|\.)deezer\.com$/.test(h) && (m = /\/(playlist|album)\/(\d+)/.exec(p))) return { ...(await deezer(m[1], m[2])), src: 'dz' + m[2] };
    if (h === 'soundcloud.com' && !/^\/(you|discover|search)\b/.test(p)) { const r = await scLink(u.href).catch(() => null); if (r?.tracks.length) return r; return { page: u.href, src: h + p }; }
    if (/(^|\.)(music|itunes)\.apple\.com$/.test(h)) return appleLink(u);
    const r = await listed(u.href).catch(() => null); if (r) return { ...r, src: h + p, ...(r.full ? {} : { page: u.href }) }; // (Anghami and others)
    const x = await lone(u.href).catch(() => null), f = await src.pageLink(u).catch(() => null); if (f && (!x || f.one)) return f; if (x) return x; // (the sound is on the page itself: a podcast, a small label, an artist's own site)
    return { page: u.href, src: h + p };
  }
  // the real music video of a song (songs themselves come with a still picture)
  // The very same song: the artist's own clip first; otherwise any video with exactly this title and singer, nothing added, and the same length
  const facts = (v, l) => keep('f|' + l + v, 24 * 36e5, () => again(() => ask('next', { videoId: v, isAudioOnly: true }, '', l), 2).then((j) => parse.queue(j)[0] || null));
  async function clipOf(t) {
    const names = [t.t], who = String(t.a || '').split(/[,،&]/).map((x) => x.trim()).filter(Boolean), ids = new Set(); let d = t.d || 0;
    const learn = async (l) => { const f = isYt(t.v) ? await facts(t.v, l).catch(() => null) : null; if (!f) return; names.push(f.t); who.push(...String(f.a).split(/[,،&]/).map((x) => x.trim()).filter(Boolean)); if (f.aid) ids.add(f.aid); d = f.d || d; };
    const pick = (l) => l.map((o) => {
      const title = o.x.t, want = names.join(' '), n = Math.max(...names.map((a) => near(a, title))), more = extra(title, names, who), has = names.some((a) => { const w = words(a.replace(/\(.*?\)|\[.*?\]/g, '')), y = words(title); return w.length && w.every((z) => y.includes(z)); }), g = d && o.x.d ? Math.abs(d - o.x.d) : 99;
      const one = ids.has(o.x.aid) || whoIn(who, o.as) || who.some((a) => near(a, title) >= 2 || words(a).every((z) => words(title).includes(z))); if (!(n || has) || !one || odd(title, want)) return null;
      if (o.x.omv ? g > 75 && g !== 99 : more.length || g > 4) return null; // (someone else's upload: the same title, the same length, or not at all)
      return [(o.x.omv ? 6 : 0) + (more.length ? 0 : 3) + (n === 3 ? 1 : 0) - Math.min(g, 60) / 20 - o.i * .1, o.x]; }).filter(Boolean).sort((a, b) => b[0] - a[0])[0];
    const vids = (q, l) => ask('search', { query: q, params: 'EgWKAQIQAWoKEAkQChAFEAMQBA==' }, '', l).then((j) => parse.find(j, 'musicShelfRenderer').flatMap((s) => parse.list(s.contents)).filter((x) => x.k === 'song').slice(0, 15));
    await learn('en'); let best = pick(wrap(await again(() => vids(`${names[1] || t.t} ${who[who.length - 1] || ''}`, 'en'), 2)));
    if (!best) { await learn('ar'); best = pick(wrap(await again(() => vids(`${t.t} ${who[0] || ''}`, 'ar'), 2).catch(() => []))); }
    if (!best) best = pick(wrap((await DO.videos({ q: `${t.t} ${who[0] || ''}` }).catch(() => [])).slice(0, 15))); // all of YouTube
    return best ? { v: best[1].v, d: best[1].d } : { v: '' };
  }
  async function open(id) {
    const j = await ask('browse', { browseId: id }), r = parse.open(j); let token = r.more, n = 0;
    while (token && r.tracks.length && n++ < 60) { // long lists come in pages of about 100
      const c = await again(() => ask('browse', { continuation: token })).catch(() => null); if (!c) break;
      const items = parse.find(c, 'continuationItems')[0] || parse.find(c, 'musicPlaylistShelfContinuation')[0]?.contents || [];
      const add = parse.list(items).filter((x) => x.k === 'song'); if (!add.length) break;
      r.tracks.push(...add.map((x) => ({ ...x, th: x.th || r.th }))); token = parse.more(items);
    }
    delete r.more; return r;
  }
  async function lyrics(t) {
    const clean = String(t.t || '').replace(/\(.*?\)|\[.*?\]/g, '').trim() || t.t, who = String(t.a || '').split(/[,،&]/)[0].trim();
    const off = (x) => (t.d && x.duration ? Math.abs(x.duration - t.d) : 3), close = (l) => (Array.isArray(l) ? l : []).filter((x) => off(x) <= 6).sort((a, b) => off(a) - off(b)); // (the same song has several versions there: the one as long as yours comes first, or its lines run late)
    for (const q of [`track_name=${encodeURIComponent(clean)}&artist_name=${encodeURIComponent(who)}`, `q=${encodeURIComponent(clean + ' ' + who)}`]) {
      const l = close(await json(`${LRC}/api/search?${q}`, { headers: { 'User-Agent': 'SilverBullet (github.com/xkai7k/silver-bullet)' } }, 9000).catch(() => []));
      const hit = l.find((x) => x.syncedLyrics) || l.find((x) => x.plainLyrics);
      if (hit?.syncedLyrics) return { lines: hit.syncedLyrics.split('\n').map((x) => /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(x)).filter(Boolean).map((m) => ({ at: m[1] * 60 + Number(m[2]), x: m[3] })) };
      if (hit) return { text: hit.plainLyrics };
    }
    if (!isYt(t.v)) return null; const nx = await ask('next', { videoId: t.v, isAudioOnly: true }), id = parse.find(nx, 'browseId').find((x) => /^MPLY/.test(x)); if (!id) return null;
    const d = parse.find(await ask('browse', { browseId: id }), 'musicDescriptionShelfRenderer')[0]; const text = parse.runs(d?.description);
    return text ? { text } : null;
  }
  // what was found once is written down (userData\\songs-found.json) and never asked again: a song for good, "no clip" for a week
  const FILE = (() => { try { return require('path').join(app.getPath('userData'), 'songs-found.json'); } catch { return ''; } })(), fs_ = require('fs'); let kept = null, wT = 0;
  const book = () => { if (!kept) { kept = {}; try { const j = JSON.parse(fs_.readFileSync(FILE, 'utf8')); if (j.n === 1) kept = j.k || {}; } catch {} } return kept; }, note = () => { if (!FILE || wT) return; wT = setTimeout(() => { wT = 0; const e = Object.entries(kept); if (e.length > 4000) kept = Object.fromEntries(e.slice(-3000)); fs_.promises.writeFile(FILE, JSON.stringify({ n: 1, k: kept })).catch(() => {}); }, 3000); };
  const found = (k, fn) => { const b = book()[k]; if (b && (b.r?.v || Date.now() - b.at < 7 * 864e5)) return Promise.resolve(b.r); return keep(k, 6e5, async () => { if (Date.now() < restTill) throw new Error('resting'); const r = await fn(); if (r) { book()[k] = { r, at: Date.now() }; note(); } return r; }); };
  const DO = {
    async search({ q }) {
      const [songs, artists, albums, lists] = await Promise.all([songsOf(q), ...['artists', 'albums', 'lists'].map((k) => keep(k + '|' + hl + q, 36e5, () => find(q, k)).catch(() => []))]);
      return { songs, artists: artists.filter((x) => x.k === 'artist').slice(0, 8), albums: albums.filter((x) => x.k === 'album').slice(0, 12), lists: lists.filter((x) => x.k === 'list').slice(0, 12) };
    },
    songs: ({ q }) => songsOf(q),
    sc: ({ q }) => scFind(q),
    more: ({ q }) => keep('more|' + q, 36e5, async () => { const [songs, lists, items] = await Promise.all([src.auFind(q), src.auLists(q), src.iaFind(q)].map(quiet_)); return { songs, lists, items }; }), // Audius and the Internet Archive
    files: (o, sender) => src.files(o, sender),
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
    open: ({ id }) => keep('o|' + hl + id, 36e5, () => (/^sc:/.test(id) ? scOpen(id) : /^au:/.test(id) ? src.auOpen(id.slice(3)) : /^ia:/.test(id) ? src.iaOpen(id.slice(3)) : open(String(id)))),
    radio: ({ v, t }) => keep('r|' + v, 36e5, async () => { if (!isYt(v) && !/^sc:/.test(v)) { v = (t?.t && (await DO.match({ t }).catch(() => null))?.v) || ''; if (!isYt(v) && !/^sc:/.test(v)) return []; } /* (the same song on YouTube says what's like it) */ return /^sc:/.test(v) ? ((await sc(`/tracks/${v.slice(3)}/related?limit=30`)).collection || []).map(scSong).filter(Boolean) : parse.queue(await ask('next', { videoId: v, playlistId: 'RDAMVM' + v, isAudioOnly: true })); }),
    match: ({ t }) => found('m|' + (t.sure ? 1 : '') + t.t + '|' + t.a + '|' + (t.d || ''), () => match(t)),
    lyrics: ({ t }) => keep('l|' + t.v, 24 * 36e5, () => lyrics(t)),
    translate: ({ l, to }) => keep('tr|' + to + '|' + (l || []).join('\n').slice(0, 9000), 24 * 36e5, async () => { // the words of a song, line by line
      const out = [], L = (l || []).slice(0, 300).map((x) => String(x).replace(/\s+/g, ' ').trim().slice(0, 300)); for (let i = 0; i < L.length;) { const from = i; let q = ''; while (i < L.length && q.length + L[i].length < 1500) q += (i++ > from ? '\n' : '') + (L[i - 1] || '-'); const j = await json(`${process.env.SB_TR || 'https://translate.googleapis.com'}/translate_a/single?client=gtx&sl=auto&tl=${to === 'en' ? 'en' : 'ar'}&dt=t&q=${encodeURIComponent(q)}`, {}, 9000), t = (j?.[0] || []).map((x) => x?.[0] || '').join('').split('\n'); for (let k = 0; k < i - from; k++) out.push(L[from + k] ? (t[k] || '').trim() : ''); }
      return out; }),
    progress: () => (prog.of ? { n: prog.n, of: prog.of } : null),
    spotify: ({ link }) => keep('sp|' + link, 6e5, () => spotify(String(link))),
    link: ({ url }) => keep('u|' + url, 6e5, () => link(String(url))),
    clip: ({ t }) => found('c|' + (t.v || '') + t.t + '|' + t.a, () => clipOf(t)),
    video: async ({ v }) => { const o = await json(`${base || 'https://www.youtube.com'}/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`); return { k: 'song', v, t: o.title || '', a: String(o.author_name || '').replace(/ - Topic$/, ''), d: 0, th: `https://i.ytimg.com/vi/${v}/mqdefault.jpg` }; },
  };
  // a song's picture, from whoever has it: the addresses are tried in turn on the page (one that doesn't open on this connection is passed over)
  DO.cover = ({ t: x }) => keep('pic|' + x.t + '|' + x.a, 6 * 36e5, async () => {
    const who_ = String(x.a || '').split(/[,،&]/)[0].trim(), q = encodeURIComponent(`${x.t} ${who_}`.trim()), ok = (t, a) => near(t, x.t) && (!who_ || near(a, who_)), quiet = (p) => p.catch(() => []), dz = base ? base + '/dz' : 'https://api.deezer.com', it = base ? base + '/it' : 'https://itunes.apple.com';
    const all = await Promise.all([
      /^spotify:track:\w+$/.test(x.o || '') ? quiet(json(`${SP}/oembed?url=${encodeURIComponent(x.o)}`, {}, 8000).then((j) => [j.thumbnail_url])) : [],
      quiet(json(`${dz}/search?limit=8&q=${q}`, {}, 8000).then((j) => (j.data || []).filter((y) => ok(y.title, y.artist?.name)).slice(0, 1).map((y) => y.album?.cover_medium))),
      quiet(json(`${it}/search?media=music&entity=song&limit=8&term=${q}`, {}, 8000).then((j) => (j.results || []).filter((y) => ok(y.trackName, y.artistName)).slice(0, 1).map((y) => String(y.artworkUrl100 || '').replace('100x100', '300x300'))))]);
    return [...new Set(all.flat().filter((u) => /^https?:/.test(u || '')))];
  });
  ipcMain.handle('songs:ask', async (ev, what, o = {}) => {
    if (!Object.hasOwn(DO, what)) return { error: 'what' };
    hl = o.lang === 'en' ? 'en' : 'ar';
    try { return { ok: true, r: await DO[what](o, ev.sender) }; } catch (e) { log('songs:', what, String(e.message || e).slice(0, 120)); return { error: 'net' }; }
  });
};
module.exports.parse = parse;
