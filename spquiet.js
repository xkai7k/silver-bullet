// Spotify's own program plays its ads itself, so they can't be taken out from here: while one is on, Spotify is silent in Windows' volume mixer, and
// its sound is back the moment the music is. If the app closed in the middle of one, the sound comes back when it opens again.
const fs = require('fs');
const NAME = /^\s*(advertisement|ads?|spotify|spotify free|sponsored|إعلان|اعلان)\s*$/i;
const isAd = (r) => !!r && r.ok !== false && !r.none && !!r.playing && (NAME.test(r.title || '') || NAME.test(r.artist || '') || (!r.artist && !!r.title && r.dur > 0 && r.dur <= 61));
module.exports = ({ ask, hush, log, file, every = 1500 }) => {
  let ad = false, t = 0, idle = 0, busy = false, last = Promise.resolve();
  const run = (n) => (last = last.then(() => hush(n)).catch(() => null));
  async function set(on) {
    if (on) { const first = !ad; ad = true; if (first) try { fs.writeFileSync(file, '1'); } catch {} const r = await run(1); if (first) log('spotify: an ad,', r?.ok ? 'its sound is off till it ends' : 'but its sound was not found'); return; }
    if (!ad) return; ad = false; const r = await run(0); if (r?.ok !== false && !ad) try { fs.rmSync(file, { force: true }); } catch {}
  }
  const look = async () => { if (busy) return; busy = true; const r = await ask().catch(() => null); busy = false; if (r) hear(r); };
  function hear(r) { // whatever was just heard about Spotify, from anybody who asked
    if (!r || r.timeout || (r.ok === false)) return; const plays = !r.none && !!r.playing; if (plays || !ad) set(isAd(r)); else if (r.none || (r.title && !isAd({ ...r, playing: true }))) set(false);
    if (plays || ad) { idle = 0; t ||= setInterval(look, every); } else if (t && ++idle > 20) { clearInterval(t); t = 0; idle = 0; }
  }
  if (fs.existsSync(file)) setTimeout(async () => { if (ad) return; const r = await run(2); if (r?.ok) try { fs.rmSync(file, { force: true }); } catch {} }, every * 4);
  return { hear, off: () => { clearInterval(t); t = 0; return set(false); }, get ad() { return ad; }, get on() { return !!t; } };
};
module.exports.isAd = isAd;
