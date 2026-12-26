// Loaded inside the hidden page that plays the songs (YouTube Music's own player). It plays exactly the song the app asks for and
// tells the app what's going on; what comes next is the app's queue, never the page's. Same shape as musicview.js (get/key/seek/vol),
// so the bar at the top, the pad and the phone drive it like any other listening site.
const hook = function () {
  if (window.__sbMus) return;
  const ms = navigator.mediaSession, set = ms && ms.setActionHandler.bind(ms), say = (o) => window.postMessage({ __sbTune: o }, '*');
  if (ms) ms.setActionHandler = () => {}; // the keyboard's media keys go to the app's queue
  let cur = null, want = false, at = 0, over = false, since = 0, vol = 70, clip = false, nudges = 0, lastSay = '', hooked = null, moved = 0, was = '';
  const mp = () => { const p = document.getElementById('movie_player'); return p && p.loadVideoById && p.getPlayerState ? p : null; };
  const data = (p) => { try { return p.getVideoData() || {}; } catch { return {}; } };
  const isAd = (p) => p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting');
  const skip = () => document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button');
  const quality = (p) => { try { p.setPlaybackQualityRange(clip ? 'hd1080' : 'small', clip ? 'hd1080' : 'small'); } catch {} };
  const loud = (p) => { try { p.unMute(); p.setVolume(vol); } catch {} };
  const css = document.createElement('style');
  css.textContent = `html.sb-clip body{overflow:hidden!important}html.sb-clip body :has(#movie_player){display:block!important;transform:none!important;contain:none!important;filter:none!important;will-change:auto!important;overflow:visible!important;opacity:1!important;visibility:visible!important}
    html.sb-clip #movie_player{position:fixed!important;left:var(--sbx,0px)!important;top:var(--sby,0px)!important;width:100vw!important;height:100vh!important;z-index:2147483000!important;background:#000}
    html.sb-clip #movie_player .html5-video-container{width:100%!important;height:100%!important}html.sb-clip #movie_player video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:contain!important}
    html.sb-clip :is(ytmusic-nav-bar,ytmusic-player-bar,ytmusic-guide-renderer,#guide-wrapper,#song-image,#av-id,.song-media-controls,ytmusic-popup-container){display:none!important}`;
  const place = () => { // whatever the page moves around it, the video sits on the whole view
    const p = mp(); if (!clip || !p) return; const b = p.getBoundingClientRect(), s = document.documentElement.style;
    if (Math.abs(b.left) > 1 || Math.abs(b.top) > 1) { s.setProperty('--sbx', (parseFloat(s.getPropertyValue('--sbx')) || 0) - b.left + 'px'); s.setProperty('--sby', (parseFloat(s.getPropertyValue('--sby')) || 0) - b.top + 'px'); }
  };
  function go() {
    const p = mp(); if (!p || !cur) return false;
    since = Date.now(); over = false; nudges = 0; loud(p); quality(p);
    was = data(p).video_id || ''; if (was === cur.v) was = '';
    p.loadVideoById({ videoId: cur.v, startSeconds: at || 0 });
    return true;
  }
  const finish = (why) => { if (over || !cur) return; over = true; try { mp().pauseVideo(); } catch {} say({ e: why || 'end', v: cur.v }); };
  function tick() {
    const p = mp(); if (!cur) return;
    if (!p) { if (Date.now() - since > 25000) { since = Date.now(); say({ e: 'noplayer', v: cur.v }); } return; }
    if (hooked !== p) { hooked = p; p.addEventListener('onError', (c) => { if (!over && cur) { over = true; say({ e: 'bad', v: cur.v, code: Number(c) || 0 }); } }); if (data(p).video_id !== cur.v || at) go(); else { loud(p); quality(p); } }
    const st = p.getPlayerState(), ad = isAd(p), id = data(p).video_id, t = ad ? 0 : p.getCurrentTime() || 0, d = ad ? 0 : p.getDuration() || 0, old = Date.now() - since;
    if (!ad && !over && old > 2500) {
      if (id && id === was) { if (old > 25000) { over = true; say({ e: 'bad', v: cur.v, code: -1 }); } return; } // slow internet: the last song's still there
      if (id && id !== cur.v) { if (moved++ > 1) { moved = 0; finish(); } return; } // the page went on by itself
      moved = 0;
      if (st === 0 || (st === 1 && d > 5 && d - t < .5)) return finish();
      if (want && st === 2 && nudges < 4) { nudges++; const b = document.querySelector('ytmusic-you-there-renderer button, ytmusic-you-there-renderer yt-button-renderer'); if (b) b.click(); p.playVideo(); }
      if (want && (st === -1 || st === 5) && old > 6000 && nudges < 4) { nudges++; p.playVideo(); }
      if (want && st === -1 && old > 20000) { over = true; say({ e: 'bad', v: cur.v, code: -1 }); }
    }
    place();
    const o = { e: 'st', v: cur.v, on: want && !over, wait: want && (st === 3 || st === -1 || st === 5), pos: t, dur: d, ad, skip: ad && !!skip() }, k = JSON.stringify(o); if (k !== lastSay) { lastSay = k; say(o); }
  }
  setInterval(tick, 500); document.addEventListener('timeupdate', (e) => { const v = e.target; if (v.duration && v.duration - v.currentTime < .8) tick(); }, true);
  const S = window.__sbMus = {
    load(o) { cur = o; at = Number(o.at) || 0; want = true; over = false; since = Date.now(); if (hooked) go(); if (ms) try { ms.metadata = new MediaMetadata({ title: o.t, artist: o.a, album: o.al || '', artwork: o.th ? [{ src: o.th }] : [] }); } catch {} return true; },
    get() { const p = mp(); if (!cur) return { ok: true, none: true }; const ad = p && isAd(p); return { ok: true, title: cur.t, artist: cur.a, album: cur.al || '', thumb: cur.th || '', pos: p && !ad ? p.getCurrentTime() || 0 : 0, dur: (p && !ad && p.getDuration()) || cur.d || 0, updated: Date.now(), playing: want && !over }; },
    key(k) {
      const p = mp();
      if (k === 'playpause') k = want ? 'pause' : 'play';
      if (k === 'next' || k === 'prev') { say({ e: 'key', k }); return true; }
      want = k === 'play'; nudges = 0; try { if (want) p.playVideo(); else p.pauseVideo(); } catch {} tick(); return true;
    },
    seek(t) { try { mp().seekTo(t, true); } catch {} over = false; tick(); return true; },
    vol(v) { vol = Math.round(Math.max(0, Math.min(1, v)) * 100); const p = mp(); if (p) loud(p); say({ e: 'vol', vol }); return true; },
    clip(on) { clip = !!on; document.documentElement.classList.toggle('sb-clip', clip); const p = mp(); if (p) quality(p); place(); setTimeout(place, 400); return true; },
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
