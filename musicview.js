// Loaded inside a music site before the site itself (SoundCloud, YouTube Music, Anghami…): remembers its player and what its own
// "next / previous" buttons do, so the bar at the top, the pad and the phone can drive any of them the same way.
const hook = function () {
  if (window.__sbMus) return;
  const els = new Set(), act = {}, ms = navigator.mediaSession;
  const play = HTMLMediaElement.prototype.play; // (some players never put their <audio> on the page)
  HTMLMediaElement.prototype.play = function () { els.add(this); if (window.__sbVol != null) try { this.volume = window.__sbVol; } catch {} return play.apply(this, arguments); };
  if (ms) { const set = ms.setActionHandler.bind(ms); ms.setActionHandler = (k, f) => { act[k] = f; return set(k, f); }; }
  const all = () => [...new Set([...els, ...document.querySelectorAll('audio,video')])].filter((e) => e.src || e.currentSrc || e.srcObject);
  window.__sbMedia = all; // (noads.js looks here: some players keep theirs off the page)
  const cur = () => { const l = all(); return l.find((e) => !e.paused && !e.muted) || l.find((e) => !e.paused) || l.sort((a, b) => (b.currentTime || 0) - (a.currentTime || 0))[0] || null; };
  const press = (sel) => { for (const s of sel) { const b = document.querySelector(s); if (b && !b.disabled) { b.click(); return true; } } return false; };
  const NEXT = ['.ytmusic-player-bar.next-button', '.ytp-next-button', '.skipControl__next', '[data-testid="next_track_button"]', '[aria-label="Next" i]', '[aria-label^="Next " i]', '[title="Next" i]', '[aria-label*="التالي"]', '[class*="next" i][role="button"]'];
  const PREV = ['.ytmusic-player-bar.previous-button', '.skipControl__previous', '[data-testid="previous_track_button"]', '[aria-label="Previous" i]', '[aria-label^="Previous " i]', '[title="Previous" i]', '[aria-label*="السابق"]', '[class*="prev" i][role="button"]'];
  const run = (k, d) => { if (typeof act[k] !== 'function') return false; try { act[k]({ action: k, ...d }); return true; } catch { return false; } };
  window.__sbMus = {
    get() {
      const e = cur(), m = ms && ms.metadata;
      if (!m && !(e && (!e.paused || e.currentTime > 0))) return { ok: true, none: true };
      const dur = e && isFinite(e.duration) ? e.duration : 0;
      const art = m && m.artwork && m.artwork.length ? m.artwork[m.artwork.length - 1].src : '';
      return { ok: true, title: (m && m.title) || document.title.replace(/^\(\d+\)\s*/, '').replace(/\s[-|–]\s(YouTube( Music)?|SoundCloud|Anghami|Deezer).*$/i, ''), artist: (m && m.artist) || '', album: (m && m.album) || '',
        pos: e ? e.currentTime || 0 : 0, dur, updated: Date.now(), playing: e ? !e.paused : ms.playbackState === 'playing', thumb: art };
    },
    key(k) {
      const e = cur();
      if (k === 'playpause') { const on = e ? !e.paused : ms && ms.playbackState === 'playing'; return on ? this.key('pause') : this.key('play'); }
      if (k === 'play' || k === 'pause') { if (run(k)) return true; if (!e) return false; if (k === 'play') e.play().catch(() => {}); else e.pause(); return true; }
      if (k === 'next') return run('nexttrack') || press(NEXT);
      if (k === 'prev') return run('previoustrack') || press(PREV);
      return false;
    },
    seek(t) { const e = cur(); if (run('seekto', { seekTime: t })) return true; if (!e) return false; e.currentTime = t; return true; },
    vol(v) { window.__sbVol = v; for (const e of all()) e.volume = v; return true; },
  };
};
try { require('electron').webFrame.executeJavaScript('(' + hook + ')()'); } catch {}
