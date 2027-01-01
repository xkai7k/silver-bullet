// Ads that a site plays between what you came for (YouTube, SoundCloud, Deezer, Anghami…): silent and over at once. It only ever touches the ad
// itself: the player says so (YouTube marks it), or the site calls what's playing "Advertisement". Runs inside the page; nothing is taken from it.
(() => {
  if (window.__sbNoAds) return; window.__sbNoAds = true;
  const YT = /(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname), NAME = /^\s*(advertisement|ad|ads|sponsored|إعلان|اعلان|publicité|werbung|anuncio)\s*$/i;
  if (YT) { const s = document.createElement('style'); s.textContent = '.ytp-ad-overlay-container,#masthead-ad,#player-ads,ytd-ad-slot-renderer,ytd-in-feed-ad-layout-renderer,ytd-promoted-sparkles-web-renderer,ytmusic-mealbar-promo-renderer{display:none!important}'; const add = () => { const r = document.head || document.documentElement; r ? r.append(s) : setTimeout(add, 50); }; add(); }
  const media = () => { const l = window.__sbMedia ? window.__sbMedia() : [...document.querySelectorAll('audio,video')]; return l.find((e) => !e.paused && e.currentTime > 0) || l.find((e) => !e.paused); };
  const ad = () => (YT ? document.querySelector('.html5-video-player.ad-showing video, .html5-video-player.ad-interrupting video') : NAME.test(navigator.mediaSession?.metadata?.title || '') ? media() : null);
  let on = null, was = '', n = 0;
  const tick = () => {
    const e = ad();
    if (!e || (on && on.e !== e)) { if (on) { try { on.e.muted = on.m; on.e.playbackRate = on.r; } catch {} on = null; } was = ''; if (!e) return; }
    if (!on) on = { e, m: e.muted, r: e.playbackRate }; if (!e.muted) e.muted = true;
    document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button')?.click();
    const d = e.duration, k = (e.currentSrc || '') + d; if (k !== was) { was = k; n = 0; return; } // (looked at twice before it's touched: the ad may have just handed over to the video)
    if (++n < 2 || e.paused || !(d > 0) || !isFinite(d) || d > 200) return;
    try { if (e.playbackRate !== 16) e.playbackRate = 16; if (d - e.currentTime > .4) e.currentTime = d - .1; } catch {}
  };
  setInterval(tick, 100);
})();
