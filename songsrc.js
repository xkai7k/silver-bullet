// Songs from outside YouTube and SoundCloud: Audius, the Internet Archive, a page or a link that carries a sound file itself (Bandcamp, a podcast's feed,
// an .mp3 address), and the files on this PC. A song's number says where it's from:
//   au:<id>            Audius                       ia:<item>/<file>   Internet Archive
//   pg:<address>|<n>   the n-th sound on a page     ur:<address>       a sound file's address      pc:<path>   a file here
// They play in a small page of the app's own (sbsong://), driven by tuneview.js like the other two. The sound passes through here, so the sound tools work on it
const fs = require('fs'), path = require('path');
const AUDIO = /\.(mp3|m4a|m4b|aac|ogg|oga|opus|flac|wav|weba)$/i, MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', m4b: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav', weba: 'audio/webm' };
const EX = /^(au|ia|pg|ur|pc):/, isAudio = (u) => { try { return AUDIO.test(new URL(u).pathname); } catch { return false; } };
const un = (x) => String(x || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const secs = (x) => { const p = String(x || '').split(':').map(Number); return p.some(isNaN) ? 0 : Math.round(p.reduce((a, b) => a * 60 + b, 0)); };

// "03 - Singer - Song.mp3"
const named = (f) => { const b = path.basename(f).replace(/\.\w+$/, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-.)]\s*/, '').trim(), m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(b); return m ? { a: m[1], t: m[2] } : { a: '', t: b || path.basename(f) }; };
// the name and singer written inside the file (mp3, flac)
async function tags(f) {
  let h; try {
    h = await fs.promises.open(f, 'r'); const b = Buffer.alloc(65536), { bytesRead: n } = await h.read(b, 0, b.length, 0), out = {};
    if (b.toString('latin1', 0, 3) === 'ID3') {
      const v = b[3], syn = (i) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3], end = Math.min(n, 10 + syn(6)), old = v === 2; let i = 10; if (b[5] & 64 && v > 2) i += v === 4 ? syn(10) : b.readUInt32BE(10) + 4;
      while (i + (old ? 6 : 10) < end) {
        const id = b.toString('latin1', i, i + (old ? 3 : 4)); if (!/^[A-Z0-9]+$/.test(id)) break; const len = old ? b.readUIntBE(i + 3, 3) : v === 4 ? syn(i + 4) : b.readUInt32BE(i + 4), at = i + (old ? 6 : 10), k = { TIT2: 't', TT2: 't', TPE1: 'a', TP1: 'a' }[id];
        if (k && len > 1 && at + len <= n) { const e = b[at], x = b.subarray(at + 1, at + len); let s; if (e === 1 || e === 2) { const be = e === 2 || (x[0] === 0xfe && x[1] === 0xff), y = Buffer.from(x.subarray(0, x.length & ~1)); s = (be ? y.swap16() : y).toString('utf16le').replace(/^\ufeff/, ''); } else s = e === 3 ? x.toString('utf8') : new TextDecoder(/[\xc0-\xff]{3}/.test(x.toString('latin1')) ? 'windows-1256' : 'latin1').decode(x); /* (old Arabic files) */ s = s.split('\0')[0].trim(); if (s) out[k] = s; }
        i = at + len;
      }
    } else if (b.toString('latin1', 0, 4) === 'fLaC') {
      for (let i = 4; i + 4 < n;) { const last = b[i] & 128, kind = b[i] & 127, len = b.readUIntBE(i + 1, 3), at = i + 4; if (kind === 0) { const rate = b.readUIntBE(at + 10, 3) >> 4, all = (b[at + 13] & 15) * 2 ** 32 + b.readUInt32BE(at + 14); if (rate) out.d = Math.round(all / rate); } if (kind === 4 && at + len <= n) { let p = at + 4 + b.readUInt32LE(at); for (let c = b.readUInt32LE(p), q = p += 4; c-- > 0 && p + 4 <= at + len; q = p) { const l = b.readUInt32LE(q), s = b.toString('utf8', q + 4, q + 4 + l), m = /^(title|artist)=(.+)$/is.exec(s); if (m) out[m[1][0].toLowerCase()] ||= m[2].trim(); p = q + 4 + l; } } if (last) break; i = at + len; }
    }
    return out;
  } catch { return {}; } finally { await h?.close().catch(() => {}); }
}

module.exports = function sources({ net, log, json, timed, pageOf, base }) {
  const AU = base ? base + '/au' : 'https://api.audius.co/v1', IA = base ? base + '/ia' : 'https://archive.org', app_ = 'app_name=SilverBullet';
  // ---------- Audius ----------
  const auPic = (x) => x?.['480x480'] || x?.['150x150'] || '';
  const auSong = (x) => (x?.id && x.title && !x.is_delete && !x.is_stream_gated && x.is_streamable !== false && x.access?.stream !== false ? { k: 'song', v: 'au:' + x.id, t: x.title, a: x.user?.name || '', d: Math.round(x.duration || 0), th: auPic(x.artwork) || auPic(x.user?.profile_picture), u: x.permalink ? 'https://audius.co' + x.permalink : '' } : null);
  const auCard = (x) => (x?.id && x.playlist_name ? { k: 'list', id: 'au:' + x.id, t: x.playlist_name, s: 'Audius' + (x.user?.name ? ' • ' + x.user.name : ''), th: auPic(x.artwork) } : null);
  const au = async (p) => (await json(`${AU}${p}${p.includes('?') ? '&' : '?'}${app_}`)).data;
  const auFind = async (q) => ((await au('/tracks/search?query=' + encodeURIComponent(q))) || []).map(auSong).filter(Boolean).slice(0, 40);
  const auLists = async (q) => ((await au('/playlists/search?query=' + encodeURIComponent(q))) || []).map(auCard).filter(Boolean).slice(0, 12);
  const auOpen = async (id) => { const [p, l] = await Promise.all([au('/playlists/' + id), au(`/playlists/${id}/tracks`)]), o = [].concat(p)[0] || {}; return { t: o.playlist_name || 'Audius', s: 'Audius', th: auPic(o.artwork), tracks: (l || []).map(auSong).filter(Boolean), full: true }; };
  async function auLink(u) {
    const o = [].concat(await au('/resolve?url=' + encodeURIComponent('https://audius.co' + u.pathname)))[0]; if (!o) return null;
    if (o.playlist_name) return { ...(await auOpen(o.id)), src: 'audius.co' + u.pathname }; if (o.title) { const x = auSong(o); return x && { t: x.t, one: true, tracks: [x] }; }
    if (o.handle) return { t: o.name || o.handle, th: auPic(o.profile_picture), tracks: ((await au(`/users/${o.id}/tracks?limit=100`)) || []).map(auSong).filter(Boolean), full: true, src: 'audius.co' + u.pathname }; return null;
  }
  // ---------- Internet Archive ----------
  const iaPic = (id) => `https://archive.org/services/img/${encodeURIComponent(id)}`, one = (x) => String([].concat(x || '')[0]);
  const iaFind = async (q) => {
    const words = q.replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim(); if (!words) return []; const j = await json(`${IA}/advancedsearch.php?q=${encodeURIComponent(`(title:(${words}) OR creator:(${words})) AND mediatype:audio AND NOT access-restricted-item:true`)}&fl=identifier,title,creator&sort=downloads+desc&rows=24&output=json`);
    return (j.response?.docs || []).map((x) => ({ k: 'list', id: 'ia:' + x.identifier, t: one(x.title) || x.identifier, s: 'Internet Archive' + (x.creator ? ' • ' + one(x.creator) : ''), th: iaPic(x.identifier) }));
  };
  async function iaOpen(id) {
    const j = await json(`${IA}/metadata/${encodeURIComponent(id)}`), m = j.metadata || {}, who = one(m.creator), th = iaPic(id), l = (j.files || []).filter((f) => AUDIO.test(f.name || '') && f.private !== 'true'), kind = ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav'].find((x) => l.some((f) => f.name.toLowerCase().endsWith('.' + x))), seen = new Set();
    const tracks = l.filter((f) => f.name.toLowerCase().endsWith('.' + kind)).sort((a, b) => /_(64kb|vbr)\.\w+$/i.test(a.name) - /_(64kb|vbr)\.\w+$/i.test(b.name) || a.name.localeCompare(b.name, 'en', { numeric: true })).filter((f) => { const k = f.name.replace(/(_(64kb|vbr))?\.\w+$/i, ''); return !seen.has(k) && seen.add(k); }).map((f) => { const n = named(f.name); return { k: 'song', v: `ia:${id}/${f.name}`, t: one(f.title) || n.t, a: one(f.creator || f.artist) || who || n.a, d: secs(f.length), th, u: `https://archive.org/details/${encodeURIComponent(id)}` }; });
    return { t: one(m.title) || id, s: 'Internet Archive' + (who ? ' • ' + who : ''), th, tracks, full: true, src: 'archive.org/details/' + id };
  }
  // ---------- a page that carries the sound itself ----------
  async function sounds(url) {
    const html = await pageOf(url), abs = (x) => { if (!x) return ''; try { const u = new URL(un(x), url); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } }, meta = (k) => un((new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html) || [])[1]);
    const tr = /data-tralbum="([^"]+)"/.exec(html); // Bandcamp, on its own address or the artist's
    if (tr) { let j = null; try { j = JSON.parse(un(tr[1])); } catch {} if (j?.trackinfo) return { t: j.current?.title || meta('og:title'), th: j.art_id ? `https://f4.bcbits.com/img/a${String(j.art_id).padStart(10, '0')}_2.jpg` : meta('og:image'), l: j.trackinfo.map((x) => ({ t: x.title, a: x.artist || j.artist || '', d: Math.round(x.duration || 0), f: abs(Object.values(x.file || {})[0] || '') })) }; }
    const tag = (s, k) => un((new RegExp(`<${k}(?:\\s[^>]*)?>([\\s\\S]*?)</${k}>`, 'i').exec(s) || [])[1]);
    if (/<rss[\s>]/i.test(html.slice(0, 3000))) { const top = html.split(/<item[\s>]/i)[0], th = un((/<itunes:image[^>]+href="([^"]+)"/i.exec(top) || [])[1]), t = tag(top, 'title'); return { t, th, l: html.split(/<item[\s>]/i).slice(1, 501).map((s) => { const e = /<enclosure[^>]+>/i.exec(s)?.[0] || ''; return { t: tag(s, 'title'), a: t, d: secs(tag(s, 'itunes:duration')), f: /type="audio|\.(mp3|m4a)/i.test(e) ? abs((/url="([^"]+)"/i.exec(e) || [])[1] || '') : '' }; }).filter((x) => x.f) }; } // (a podcast)
    const all = [...html.matchAll(/<(?:audio|source)[^>]+src=["']([^"']+)["']/gi), ...html.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)].map((m) => abs(m[1])).filter((x) => x && isAudio(x)), og = abs(meta('og:audio')), l = [...new Set([...(og && isAudio(og) ? [og] : []), ...all])].slice(0, 300); if (!l.length) return null;
    const t = meta('og:title') || tag(html, 'title') || new URL(url).hostname; return { t, th: abs(meta('og:image')), l: l.map((f) => { const n = named(decodeURIComponent(new URL(f).pathname)); return { t: l.length === 1 ? t : n.t, a: n.a || meta('og:site_name'), d: 0, f }; }) };
  }
  async function pageLink(u) {
    const url = u.href.split('#')[0], r = await sounds(url); if (!r) return null; const tracks = r.l.map((x, i) => ({ k: 'song', v: `pg:${url}|${i}`, t: x.t, a: x.a, d: x.d, th: r.th, u: url, ok: !!x.f && !!x.t })).filter((x) => x.ok).map(({ ok, ...x }) => x);
    return tracks.length ? { t: r.t, th: r.th, tracks, one: tracks.length === 1, full: tracks.length === r.l.length, src: u.hostname.replace(/^www\./, '') + u.pathname } : null;
  }
  const direct = (u) => { const n = named(decodeURIComponent(u.pathname)), x = { k: 'song', v: 'ur:' + u.href, t: n.t, a: n.a || u.hostname.replace(/^www\./, ''), d: 0, th: '', u: u.href }; return { t: x.t, one: true, tracks: [x] }; };
  // a link that belongs here: the sites with their own songs first, the rest only when nothing else knew it (see link in songs.js)
  async function first(u) {
    const h = u.hostname.replace(/^www\./, ''); let m; if (isAudio(u.href) && !/(^|\.)archive\.org$/.test(h)) return direct(u); if (h === 'audius.co') return auLink(u);
    if (h === 'archive.org' && (m = /^\/(?:details|download|embed)\/([^/]+)(?:\/(.+))?/.exec(u.pathname))) { const r = await iaOpen(decodeURIComponent(m[1])), x = m[2] && r.tracks.find((y) => y.v.endsWith('/' + decodeURIComponent(m[2]))); return x ? { t: x.t, one: true, tracks: [x] } : r; }
    if (/(^|\.)bandcamp\.com$/.test(h)) return pageLink(u); return null;
  }
  // ---------- the files on this PC ----------
  async function files({ dir, kind }, sender) {
    let l = [], name = 'من جهازك', src = ''; const { dialog, BrowserWindow } = require('electron'), pick = (o) => dialog.showOpenDialog(BrowserWindow.fromWebContents(sender), o);
    if (!dir && kind !== 'dir') { const r = await pick({ properties: ['openFile', 'multiSelections'], filters: [{ name: 'Audio', extensions: Object.keys(MIME) }] }); if (r.canceled) return { canceled: true }; l = r.filePaths; }
    else {
      if (!dir) { const r = await pick({ properties: ['openDirectory'] }); if (r.canceled) return { canceled: true }; dir = r.filePaths[0]; } name = path.basename(dir) || dir; src = 'pc:' + dir;
      const walk = async (d, n) => { for (const e of (await fs.promises.readdir(d, { withFileTypes: true }).catch(() => [])).sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }))) { if (l.length >= 5000) return; const f = path.join(d, e.name); if (e.isDirectory()) { if (n < 6 && !/^[.$]/.test(e.name)) await walk(f, n + 1); } else if (AUDIO.test(e.name)) l.push(f); } }; await walk(dir, 0);
    }
    const tracks = new Array(l.length); let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < l.length) { const k = i++, g = await tags(l[k]), n = named(l[k]); tracks[k] = { k: 'song', v: 'pc:' + l[k], t: g.t || n.t, a: g.a || (g.t ? '' : n.a), d: g.d || 0, th: '' }; } }));
    return { t: name, tracks: tracks.filter((x) => AUDIO.test(x.v)), full: true, src };
  }
  // ---------- playing ----------
  async function where(v) { // the address of the sound, asked for when it's needed (Bandcamp's only last a while)
    const x = v.slice(3); switch (v.slice(0, 2)) {
      case 'au': return `${AU}/tracks/${encodeURIComponent(x)}/stream?${app_}`;
      case 'ia': { const i = x.indexOf('/'); return `${IA}/download/${encodeURIComponent(x.slice(0, i))}/${x.slice(i + 1).split('/').map(encodeURIComponent).join('/')}`; }
      case 'ur': return /^https?:\/\//.test(x) ? x : '';
      case 'pg': { const i = x.lastIndexOf('|'), r = await sounds(x.slice(0, i)); return r?.l[Number(x.slice(i + 1))]?.f || ''; } default: return ''; }
  }
  const PAGE = '<!doctype html><meta charset="utf-8"><title>song</title><button class="playButton">play</button><audio preload="auto"></audio><script>const a=document.querySelector("audio");a.src="/a"+location.search;document.querySelector("button").onclick=()=>a.paused?a.play().catch(()=>{}):a.pause();const t=setInterval(()=>{if(window.__sbMus){clearInterval(t);a.play().catch(()=>{});}},30)</script>';
  async function local(f, range) {
    if (!AUDIO.test(f)) return new Response('', { status: 404 }); const { size } = await fs.promises.stat(f), m = /^bytes=(\d*)-(\d*)$/.exec(range || ''); let from = 0, to = size - 1; if (m && (m[1] || m[2])) { if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, size - Number(m[2])); }
    if (from > to) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    return new Response(require('stream').Readable.toWeb(fs.createReadStream(f, { start: from, end: to })), { status: m ? 206 : 200, headers: { 'Content-Type': MIME[path.extname(f).slice(1).toLowerCase()], 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes', ...(m ? { 'Content-Range': `bytes ${from}-${to}/${size}` } : {}) } });
  }
  const said = new Map();
  async function answer(req) {
    const u = new URL(req.url), v = u.searchParams.get('v') || ''; if (!EX.test(v)) return new Response('', { status: 404 });
    if (u.pathname !== '/a') return new Response(PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); const range = req.headers.get('range');
    try {
      if (v.startsWith('pc:')) return await local(v.slice(3), range);
      let to = said.get(v); if (!to || Date.now() - to.at > 10 * 60e3) { to = { at: Date.now(), u: await where(v) }; if (said.size > 60) said.clear(); said.set(v, to); } if (!to.u) throw new Error('no address');
      const r = await net.fetch(to.u, { headers: range ? { Range: range } : {}, signal: req.signal }); if (r.status >= 400 && r.status !== 416) { said.delete(v); throw new Error('HTTP ' + r.status); } const kind = r.headers.get('content-type') || ''; if (/^text\//.test(kind)) throw new Error('not a sound');
      const h = { 'Content-Type': /^(audio|video)\//.test(kind) ? kind : 'audio/mpeg' }; for (const k of ['content-length', 'content-range', 'accept-ranges']) { const y = r.headers.get(k); if (y && !(k === 'content-length' && r.headers.get('content-encoding'))) h[k] = y; } return new Response(r.body, { status: r.status, headers: h });
    } catch (e) { if (!/abort/i.test(e.name + e.message)) log('songs: no sound', v.slice(0, 80), String(e.message || e).slice(0, 80)); return new Response('', { status: 404 }); }
  }
  try { const s = require('electron').session.fromPartition('persist:songs'); if (!s.protocol.isProtocolHandled('sbsong')) s.protocol.handle('sbsong', answer); } catch (e) { log('songs: own player', e.message); }
  return { auFind, auLists, auOpen, iaFind, iaOpen, first, pageLink, files };
};
module.exports.EX = EX; module.exports.named = named; module.exports.tags = tags;
// (before the app is ready: the page above is a real page, with a sound that can be moved through)
module.exports.scheme = () => require('electron').protocol.registerSchemesAsPrivileged([{ scheme: 'sbsong', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);
