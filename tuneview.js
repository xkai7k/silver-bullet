// Loaded inside the hidden page that plays the songs (YouTube Music's own player). It plays exactly the song the app asks for and
// tells the app what's going on; what comes next is the app's queue, never the page's. Same shape as musicview.js (get/key/seek/vol),
// so the bar at the top, the pad and the phone drive it like any other listening site.
const hook = function () {
  if (window.__sbMus) return;
  // SoundCloud's own small player (w.soundcloud.com/player) instead of YouTube's: made to look like the same player, so everything below works on both
  let SC = null, SC_take = null; const site = /[#&]sbid=(\d+)/.exec(location.hash)?.[1] || '', own = location.protocol === 'sbsong:', scOn = own || location.hostname === 'w.soundcloud.com' || location.pathname === '/scplay' || !!site; // (site: the song's page on soundcloud.com itself, where you're signed in and it counts as your listening)
  if (scOn) {
    const id = own ? new URLSearchParams(location.search).get('v') : 'sc:' + (site || (/tracks(?:%2F|\/)(\d+)/i.exec(location.href) || [])[1]); let a = null, vol_ = 1, rate_ = 1, seek = 0, played = false; const btn = () => (site ? document.querySelector('.fullHero .sc-button-play:not(.sc-button-disabled), .fullListenHero .sc-button-play:not(.sc-button-disabled), .l-listen-hero .sc-button-play:not(.sc-button-disabled)') : document.querySelector('.playButton')), fix = () => { if (!a) return; if (a.volume !== vol_) a.volume = vol_; if (a.playbackRate !== rate_) a.playbackRate = rate_; };
    const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (a !== this) { a = this; for (const e of ['playing', 'volumechange', 'ratechange']) a.addEventListener(e, fix); a.addEventListener('timeupdate', () => { if (seek && a.duration > seek) { const t = seek; seek = 0; a.currentTime = t; } if (a.currentTime > 1) played = true; if (a.duration && a.duration - a.currentTime < .8) tick(); }); } fix(); return play.apply(this, arguments); };
    // its page already takes the sound through a node of its own, and a player can only have one: the page gets a stand-in, and the app's chain sits between the two
    const take = AudioContext.prototype.createMediaElementSource; AudioContext.prototype.createMediaElementSource = function (el) { const src = take.call(this, el), tap = this.createGain(); src.connect(tap); try { Object.defineProperty(tap, 'mediaElement', { value: el }); } catch {} el.__sbSrc = { c: this, src, tap }; return tap; }; SC_take = take;
    let tapped = 0; const born = Date.now(), want_ = (on) => { if (!a) { if (!on) return; const b = btn(); if (site ? b && Date.now() - tapped > 5000 : Date.now() - born > 5000) { tapped = Date.now(); b?.click(); } return; } if (a.paused === on) { btn()?.click(); setTimeout(() => { if (a.paused === on) on ? play.call(a).catch(() => {}) : a.pause(); }, 250); } };
    SC = { asks: () => (own ? !!document.querySelector('audio')?.error : !!site && !a && !!document.querySelector('.auth-modal')), classList: { contains: (c) => c === 'ad-showing' && scAd() }, addEventListener() {}, querySelector: () => a, unMute() {}, setPlaybackQualityRange() {}, getVideoData: () => ({ video_id: id }), loadVideoById(o) { seek = o.startSeconds || 0; if (a && a.duration) { a.currentTime = seek; seek = 0; } want_(true); },
      getPlayerState: () => (!a ? -1 : played && a.paused && !(a.duration > 0) ? 0 : a.paused ? 2 : a.readyState < 3 ? 3 : 1), getCurrentTime: () => a?.currentTime || 0, getDuration: () => (a?.duration > 0 && isFinite(a.duration) ? a.duration : 0), playVideo: () => want_(true), pauseVideo: () => want_(false), seekTo(t) { if (a) a.currentTime = t; else seek = t; }, setVolume(v) { vol_ = v / 100; fix(); }, setPlaybackRate(x) { rate_ = x; fix(); }, getPlaybackRate: () => rate_ };
  }
  // SoundCloud's own ads come through the same player: short, and not as long as the song that was asked for (or it says so itself)
  let adK = '', adT = 0, adStop = 0, notAd = ''; const scAd = () => {
    const a = SC && SC.querySelector(); if (!a || own || !(a.duration > 0) || !isFinite(a.duration)) { adK = ''; return false; }
    if (!/^\s*(advertisement|ads?|sponsored)\s*$/i.test(navigator.mediaSession?.metadata?.title || '') && !(cur?.d > 70 && a.duration <= 65)) { adK = ''; return false; }
    const k = (a.currentSrc || '') + a.duration; if (k === notAd) return false; if (k !== adK) { adK = k; adT = Date.now(); adStop = 0; }
    if (!a.paused) adStop = 0; else if (!want) adStop = 0; else if (!adStop) adStop = Date.now(); else if (Date.now() - adStop > 4000) { notAd = k; return false; } // (nothing came after it: it was the song itself, a short piece of it)
    return Date.now() - adT > 300; // (a moment first: a song's length can take a while to be known)
  };
  // ads: they're listed inside the answer that describes the song. The list is taken out before the player reads it
  const AD = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
  const clean = (o) => { try { if (o && typeof o === 'object') for (const y of Array.isArray(o) ? o.slice(0, 20) : [o]) if (y && typeof y === 'object') for (const x of [y, y.playerResponse, y.response, y.response?.playerResponse]) if (x && typeof x === 'object') for (const k of AD) if (k in x) delete x[k]; } catch {} return o; };
  let cuts = 0, cutT = 0; const cut = () => { cuts++; cutT ||= setTimeout(() => { cutT = 0; say({ e: 'cut', n: cuts }); cuts = 0; }, 3000); }; // (said once in a while: these never reached the player)
  const ADS = /"(?:adPlacements|playerAds|adSlots|adBreakHeartbeatParams)"/, deep = (o, n = 0) => { if (o && typeof o === 'object' && n < 40) { if (!Array.isArray(o)) for (const k of AD) if (k in o) { delete o[k]; cut(); } for (const k in o) deep(o[k], n + 1); } return o; }; // (wherever in the answer it is; only looked for when the answer mentions it)
  const parse = JSON.parse; JSON.parse = function (t) { const o = parse.apply(this, arguments); try { return typeof t === 'string' && ADS.test(t) ? deep(o) : o; } catch { return o; } };
  const rj = Response.prototype.json; Response.prototype.json = function () { return rj.apply(this, arguments).then((o) => { try { return deep(o); } catch { return clean(o); } }); };
  try { const g = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'response'); Object.defineProperty(XMLHttpRequest.prototype, 'response', { ...g, get() { const o = g.get.call(this); try { return this.responseType === 'json' ? deep(o) : o; } catch { return o; } } }); } catch {}
  let first; try { Object.defineProperty(window, 'ytInitialPlayerResponse', { configurable: true, get: () => first, set: (v) => { first = deep(v); } }); } catch {}
  const ms = navigator.mediaSession, set = ms && ms.setActionHandler.bind(ms), say = (o) => window.postMessage({ __sbTune: o }, '*');
  if (ms) ms.setActionHandler = () => {}; // the keyboard's media keys go to the app's queue
  let cur = null, want = false, rate = 1, ab = null, fade = false, mult = 1, at = 0, over = false, since = 0, vol = 70, clip = false, cover = false, nudges = 0, rose = 0, lastSay = '', hooked = null, moved = 0, was = '';
  const mp = () => { if (SC) return document.body ? SC : null; const p = document.getElementById('movie_player'); return p && p.loadVideoById && p.getPlayerState ? p : null; };
  const data = (p) => { try { return p.getVideoData() || {}; } catch { return {}; } };
  const isAd = (p) => p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting');
  const skip = () => document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button');
  const quality = (p) => { try { p.setPlaybackQualityRange(clip ? 'hd1080' : 'small', clip ? 'hd1080' : 'small'); } catch {} };
  const loud = (p) => { try { if (!isAd(p)) p.unMute(); p.setVolume(Math.round(vol * mult * low)); } catch {} };
  // an ad that still gets through: silent, and over at once, also while the song waits for its turn. (cur.d is the song's own length: when that's what is on, it isn't jumped right away)
  let adOn = 0, adEye = null, adSrc = '', adAt = 0;
  const noAd = () => {
    const p = mp(); if (!p) return; if (adEye !== p) { adEye = p; if (p.nodeType) new MutationObserver(noAd).observe(p, { attributes: true, attributeFilter: ['class'] }); } // (told the moment the player says "ad", before any of it is heard)
    const v = p.querySelector('video'); if (!v) return;
    if (isAd(p)) {
      if (!adOn) adOn = Date.now(); if (!v.muted) v.muted = true; skip()?.click(); const d = v.duration, k = v.currentSrc + d; if (k !== adSrc) { adSrc = k; adAt = Date.now(); } if (!(d > 0) || !isFinite(d) || v.paused || (cur?.d && Math.abs(d - cur.d) <= 2 && Date.now() - adAt < 1500)) return; // (as long as the song: a moment first, it may be the song itself taking over)
      if (v.playbackRate !== 16) try { v.playbackRate = 16; } catch {} if (cur?.d && d < 400 && d - v.currentTime > .4) v.currentTime = d - .1;
    } else if (adOn) { say({ e: 'ad', v: cur?.v, ms: Date.now() - adOn }); adOn = 0; adSrc = ''; v.muted = false; try { v.playbackRate = rate; } catch {} loud(p); }
  };
  setInterval(noAd, 100); for (const e of ['loadstart', 'play', 'playing']) document.addEventListener(e, noAd, true);
  // somebody is talking: the song steps back quickly, and comes back slowly when they're done
  let low = 1, lowTo = 1; setInterval(() => { if (low === lowTo) return; low = lowTo < low ? Math.max(lowTo, low - .16) : Math.min(lowTo, low + .045); const p = mp(); if (p) loud(p); }, 50);
  // a soft change from song to song: down over the last seconds, up over the first one
  setInterval(() => { const p = mp(); if (!p || (!fade && mult === 1)) return; let m = 1; if (fade && cur && want && !isAd(p)) { const t = p.getCurrentTime() || 0, d = p.getDuration() || 0; m = d > 20 && d - t < 4 && !ab ? Math.max(0, (d - t) / 4) : Math.min(1, .15 + (Date.now() - (rose || (p.getPlayerState() === 1 ? rose = Date.now() : Date.now()))) / 1600); } if (Math.abs(m - mult) > .02 || (m === 1 && mult !== 1)) { mult = m; loud(p); } }, 120);
  // the sound: an equaliser, a wider stage and an even loudness, with a limiter at the end so nothing cracks. Off = the sound as it came
  const HZ = [60, 170, 400, 1000, 3500, 10000]; let fx = null, A = null;
  function sound() {
    const v = mp()?.querySelector('video'); if (!v || !fx || (!A && !fx.on && !deck)) return;
    if (!A || A.v !== v) {
      try {
        const own = v.__sbSrc, c = own?.c || (!SC && A?.c) || new AudioContext({ latencyHint: 'playback' }), src = own?.src || (SC_take ? SC_take.call(c, v) : c.createMediaElementSource(v)), end = own?.tap || c.destination, n = { c, v, src, dry: c.createGain(), pre: c.createGain(), out: c.createGain() };
        n.eq = HZ.map((f, i) => { const b = c.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === HZ.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = .9; return b; });
        n.even = c.createDynamicsCompressor(); n.lim = c.createDynamicsCompressor(); n.lim.threshold.value = -1.5; n.lim.knee.value = 0; n.lim.ratio.value = 20; n.lim.attack.value = .002; n.lim.release.value = .12;
        const split = c.createChannelSplitter(2), join = c.createChannelMerger(2); n.same = [c.createGain(), c.createGain()]; n.cross = [c.createGain(), c.createGain()]; // wider: each side minus a little of the other
        for (const s of [n.pre, split]) { s.channelCount = 2; s.channelCountMode = 'explicit'; }
        if (own) src.disconnect(own.tap); src.connect(n.dry); n.dry.connect(end); src.connect(n.pre); let at = n.pre; for (const b of n.eq) { at.connect(b); at = b; } at.connect(n.even); n.even.connect(split);
        for (const i of [0, 1]) { split.connect(n.same[i], i); n.same[i].connect(join, 0, i); split.connect(n.cross[i], i); n.cross[i].connect(join, 0, 1 - i); }
        const room = c.createConvolver(), len = Math.round(c.sampleRate * .5), ir = c.createBuffer(2, len, c.sampleRate); for (const ch of [0, 1]) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5); } room.buffer = ir; n.wet = c.createGain();
        join.connect(n.lim); join.connect(room); room.connect(n.wet); n.wet.connect(n.lim); n.lim.connect(n.out); n.meter = c.createAnalyser(); n.lim.connect(n.meter); n.out.connect(end); A = n; if (deck) tape();
      } catch (e) { fx = { on: false }; say({ e: 'nosound', why: String(e.message || e) }); return; }
    }
    if (A.c.state === 'suspended' && want) A.c.resume().catch(() => {});
    const k = JSON.stringify(fx); if (A.k === k) return; A.k = k; const t = A.c.currentTime, to = (p, x) => p.setTargetAtTime(x, t, .04), eq = fx.eq || [0, 0, 0, 0, 0, 0];
    to(A.dry.gain, fx.on ? 0 : 1); to(A.out.gain, fx.on ? 1 : 0); to(A.pre.gain, Math.pow(10, -Math.max(0, ...eq) * .6 / 20)); A.eq.forEach((b, i) => to(b.gain, eq[i] || 0));
    const w = fx.wide ? .28 : 0; for (const i of [0, 1]) { to(A.same[i].gain, 1 + w * .5); to(A.cross[i].gain, -w); } to(A.wet.gain, fx.wide ? .06 : 0);
    A.even.threshold.value = fx.even ? -28 : 0; A.even.ratio.value = fx.even ? 4 : 1; A.even.knee.value = 24; A.even.attack.value = .01; A.even.release.value = .3;
  }
  // the record player: the last seconds you heard are kept, and while your hand is on the record they're played from under it, backwards and forwards
  let deck = false, T = null;
  function tape() {
    if (!A || T?.c === A.c && T.of === A) return; const c = A.c, n = Math.round(c.sampleRate * 8), r = c.createScriptProcessor(4096, 2, 2); T?.r.disconnect();
    T = { c, of: A, r, n, w: 0, full: 0, b: [new Float32Array(n), new Float32Array(n)], hand: false };
    r.onaudioprocess = (e) => { if (!T || T.r !== r || T.hand || !want) return; const x = e.inputBuffer, k = x.length, L = x.getChannelData(0), R = x.getChannelData(1); for (let i = 0; i < k; i++) { T.b[0][T.w] = L[i]; T.b[1][T.w] = R[i]; T.w = (T.w + 1) % n; } T.full = Math.min(n, T.full + k); };
    A.dry.connect(r); A.out.connect(r); r.connect(c.destination);
  }
  let H = null; // the hand
  function grab(on) {
    if (!on) { if (H) { H.off = true; const h = H; setTimeout(() => { if (H === h) { H = null; h.out.disconnect(); h.c.close().catch(() => {}); } }, 90); } if (T) { T.hand = false; T.full = 0; } return true; }
    if (H) { H.out.disconnect(); H.c.close().catch(() => {}); H = null; } if (!T || T.full < T.c.sampleRate * .5) return false;
    const len = T.full, sr = T.c.sampleRate, from = (T.w - len + T.n) % T.n, s = T.b.map((b) => { const o = new Float32Array(len); for (let i = 0; i < len; i++) o[i] = b[(from + i) % T.n]; return o; }); T.hand = true;
    const c = new AudioContext({ latencyHint: 'interactive', sampleRate: sr }), out = c.createScriptProcessor(512, 1, 2), h = H = { c, out, want: len - 1, at: len - 1, v: 0, g: 0, sr, len, peak: 0, off: false };
    const fold = (x) => { const m = 2 * (len - 1); x = ((x % m) + m) % m; return x < len - 1 ? x : m - x; }; // (past either end it turns round, so there's always music under the hand)
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 11000; lp.Q.value = .5;
    out.onaudioprocess = (e) => { const L = e.outputBuffer.getChannelData(0), R = e.outputBuffer.getChannelData(1); for (let i = 0; i < L.length; i++) { h.v += ((h.want - h.at) / (sr * .028) - h.v) * .004; h.v = Math.max(-6, Math.min(6, h.v)); h.at += h.v; h.g += ((h.off ? 0 : Math.min(1, Math.abs(h.v) * 2.2)) - h.g) * .004; const p = fold(h.at), j = Math.min(len - 2, p | 0), f = p - j; L[i] = (s[0][j] + (s[0][j + 1] - s[0][j]) * f) * h.g; R[i] = (s[1][j] + (s[1][j + 1] - s[1][j]) * f) * h.g; const q = Math.abs(L[i]); if (q > h.peak) h.peak = q; } };
    out.connect(lp).connect(c.destination); return true;
  }
  const css = document.createElement('style');
  css.textContent = `html.sb-clip body{overflow:hidden!important}html.sb-clip body :has(#movie_player){display:block!important;transform:none!important;contain:none!important;filter:none!important;will-change:auto!important;overflow:visible!important;opacity:1!important;visibility:visible!important}
    html.sb-clip #movie_player{position:fixed!important;left:var(--sbx,0px)!important;top:var(--sby,0px)!important;width:100vw!important;height:100vh!important;z-index:2147483000!important;background:#000}
    html.sb-clip #movie_player .html5-video-container{width:100%!important;height:100%!important}html.sb-clip #movie_player video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:contain!important}
    html.sb-clip.sb-cover #movie_player video{object-fit:cover!important}
    html.sb-clip body *{visibility:hidden!important}html.sb-clip :is(#movie_player,#movie_player .html5-video-container,#movie_player video,#movie_player .ytp-caption-window-container,#movie_player .ytp-caption-window-container *){visibility:visible!important}
    html.sb-clip :is(ytmusic-nav-bar,ytmusic-player-bar,ytmusic-guide-renderer,#guide-wrapper,#song-image,#av-id,.song-media-controls,ytmusic-popup-container){display:none!important}`;
  const place = () => { // whatever the page moves around it, the video sits on the whole view
    const p = mp(); if (!clip || !p) return; const b = p.getBoundingClientRect(), s = document.documentElement.style;
    if (Math.abs(b.left) > 1 || Math.abs(b.top) > 1) { s.setProperty('--sbx', (parseFloat(s.getPropertyValue('--sbx')) || 0) - b.left + 'px'); s.setProperty('--sby', (parseFloat(s.getPropertyValue('--sby')) || 0) - b.top + 'px'); }
  };
  function go() {
    const p = mp(); if (!p || !cur) return false;
    since = Date.now(); over = false; nudges = 0; loud(p); quality(p);
    was = data(p).video_id || ''; still = -1;
    if (was === cur.v) { was = ''; if (at || p.getCurrentTime() > .6) p.seekTo(at || 0, true); p.playVideo(); } // this page was opened for this song
    else p.loadVideoById({ videoId: cur.v, startSeconds: at || 0 });
    return true;
  }
  const finish = (why) => { if (over || !cur) return; over = true; try { mp().pauseVideo(); } catch {} say({ e: why || 'end', v: cur.v }); };
  let held = false, still = -1, stillAt = 0;
  function tick() {
    const p = mp(); if (!cur) return;
    if (held) { if (p && data(p).video_id === cur.v && !isAd(p) && p.getPlayerState() === 1) { p.pauseVideo(); if (p.getCurrentTime() > .3) p.seekTo(0, true); } return; } // the next song, waiting for its turn
    if (!p) { if (Date.now() - since > 25000) { since = Date.now(); say({ e: 'noplayer', v: cur.v }); } return; }
    if (hooked !== p) { hooked = p; p.addEventListener('onError', (c) => { if (!over && cur) { over = true; say({ e: 'bad', v: cur.v, code: Number(c) || 0, bot: robot() }); } }); if (data(p).video_id !== cur.v || at) go(); else { loud(p); quality(p); } }
    if (want && !over && SC?.asks?.()) { over = true; say({ e: 'bad', v: cur.v, code: -2 }); return; } // (its site only plays for someone signed in, or the file isn't there any more)
    if (want && !over && !SC && Date.now() - since > 3000 && p.getPlayerState() !== 1 && robot()) { over = true; say({ e: 'bad', v: cur.v, code: -3, bot: true }); return; }
    const st = p.getPlayerState(), ad = isAd(p), id = data(p).video_id, t = ad ? 0 : p.getCurrentTime() || 0, d = ad ? 0 : p.getDuration() || 0, old = Date.now() - since;
    if (!ad && !over && old > 2500) {
      if (id && id === was) { if (old > 25000) { over = true; say({ e: 'bad', v: cur.v, code: -1 }); } return; } // slow internet: the last song's still there
      if (id && id !== cur.v) { if (moved++ > 1) { moved = 0; finish(); } return; } // the page went on by itself
      moved = 0; if (ab && t >= ab[1]) p.seekTo(ab[0], true); if (st === 1 && p.getPlaybackRate && p.getPlaybackRate() !== rate) p.setPlaybackRate(rate);
      if (st === 0 || (st === 1 && d > 5 && d - t < .5)) return finish();
      if (want && st === 2 && nudges < 4) { nudges++; const b = document.querySelector('ytmusic-you-there-renderer button, ytmusic-you-there-renderer yt-button-renderer'); if (b) b.click(); p.playVideo(); }
      if (want && (st === -1 || st === 5) && old > 6000 && nudges < 4) { nudges++; p.playVideo(); }
      if (want && st === -1 && old > (SC ? 12000 : 20000)) { over = true; say({ e: 'bad', v: cur.v, code: -1 }); }
    }
    // buffering that never ends: said once every few seconds, and the app opens the song again
    if (want && !over && !ad && st === 3 && old > 4000) { if (Math.abs(t - still) > .05) { still = t; stillAt = Date.now(); } else if (Date.now() - stillAt > 6000) { stillAt = Date.now() + 6000; say({ e: 'stuck', v: cur.v, pos: t }); } } else still = -1;
    place(); sound();
    const o = { e: 'st', v: cur.v, on: want && !over, wait: want && (st === 3 || st === -1 || st === 5), pos: t, dur: d, ad, skip: ad && !!skip() }, k = JSON.stringify(o); if (k !== lastSay) { lastSay = k; say(o); }
  }
  setInterval(tick, 500); document.addEventListener('timeupdate', (e) => { const v = e.target; if (ab ? v.currentTime >= ab[1] : v.duration && v.duration - v.currentTime < .8) tick(); }, true);
  // why a song didn't start: YouTube wants to know you're not a robot (said in the player's own answer). Only noticed here, answering it is yours
  const robot = () => { try { const s = mp()?.getPlayerResponse?.()?.playabilityStatus; return !!s && /LOGIN_REQUIRED|ERROR|UNPLAYABLE/.test(s.status) && /\bbot\b|robot|روبوت/i.test(JSON.stringify([s.reason, s.messages, s.errorScreen])); } catch { return false; } };
  const S = window.__sbMus = {
    hold(o) { cur = o; held = true; want = false; tick(); return true; },
    load(o) { if (!cur || cur.id !== o.id) ab = null; held = false; cur = o; if (fade) mult = .15; rose = 0; at = Number(o.at) || 0; want = true; over = false; since = Date.now(); if (hooked) go(); for (const n of [90, 220, 380]) setTimeout(tick, n); if (ms && !o.still) try { ms.metadata = new MediaMetadata({ title: o.t, artist: o.a, album: o.al || '', artwork: o.th ? [{ src: o.th }] : [] }); } catch {} return true; },
    get() { const p = mp(); if (!cur) return { ok: true, none: true }; const ad = p && isAd(p); return { ok: true, title: cur.t, artist: cur.a, album: cur.al || '', thumb: cur.th || '', pos: p && !ad ? p.getCurrentTime() || 0 : 0, dur: (p && !ad && p.getDuration()) || cur.d || 0, updated: Date.now(), playing: want && !over }; },
    key(k) {
      const p = mp();
      if (k === 'playpause') k = want ? 'pause' : 'play';
      if (k === 'next' || k === 'prev') { say({ e: 'key', k }); return true; }
      want = k === 'play'; nudges = 0; try { if (want) p.playVideo(); else p.pauseVideo(); } catch {} tick(); return true;
    },
    seek(t) { try { mp().seekTo(t, true); } catch {} over = false; tick(); setTimeout(tick, 120); return true; },
    vol(v) { vol = Math.round(Math.max(0, Math.min(1, v)) * 100); const p = mp(); if (p) loud(p); say({ e: 'vol', vol }); return true; },
    duck(x) { lowTo = Math.max(0, Math.min(1, Number(x))); return true; }, rate(x) { rate = Number(x) || 1; tick(); return true; }, ab(x) { ab = x; if (x) S.seek(x[0]); return true; }, fade(x) { fade = !!x; return true; },
    fx(o) { fx = o; sound(); return true; }, info() { const p = mp(); let s = {}; try { s = p.getStatsForNerds() || {}; } catch {} let level = null; if (A) { const d = new Float32Array(2048); A.meter.getFloatTimeDomainData(d); level = +Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length).toFixed(4); } return { codecs: s.codecs, ctx: A?.c.state, on: !!fx?.on, level }; },
    deck(on) { deck = !!on; if (deck) { sound(); tape(); } else if (T) { try { T.r.disconnect(); T.of.dry.disconnect(T.r); T.of.out.disconnect(T.r); } catch {} T = null; } return true; }, grab, turn(deg) { if (H) H.want += deg / 360 * 1.8 * H.sr; return true; }, hand: () => ({ tape: T ? +(T.full / T.c.sampleRate).toFixed(1) : null, on: !!H, peak: H ? +H.peak.toFixed(3) : 0, v: H ? +H.v.toFixed(2) : 0, vol: mp()?.getVolume?.(), mult, low }),
    clip(on, fill) { clip = !!on; cover = clip && !!fill; document.documentElement.classList.toggle('sb-clip', clip); document.documentElement.classList.toggle('sb-cover', cover); // (fill: it's a background, no black edges)
      const p = mp(); if (p) quality(p); place(); setTimeout(place, 400); return true; },
    skip() { const b = skip(); if (b) b.click(); return !!b; }, // (the ad's own "skip", when it shows one)
  };
  if (set) for (const [a, f] of [['play', () => S.key('play')], ['pause', () => S.key('pause')], ['nexttrack', () => S.key('next')], ['previoustrack', () => S.key('prev')], ['seekto', (e) => S.seek(e.seekTime)]]) try { set(a, f); } catch {}
  const add = () => (document.head || document.documentElement) ? (document.head || document.documentElement).append(css) : setTimeout(add, 50); add();
};
try {
  const { webFrame, ipcRenderer } = require('electron');
  window.addEventListener('message', (e) => { if (e.source === window && e.data && e.data.__sbTune) ipcRenderer.sendToHost('tune', e.data.__sbTune); });
  webFrame.executeJavaScript('(' + hook + ')()');
} catch {}
