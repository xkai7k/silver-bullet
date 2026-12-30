// The "from anywhere" phone link goes through a public relay that can read what passes. This locks every message with the link's own
// key, which only the PC and the phone have; the relay sees an address made from the key (not the key) and scrambled text.
// One file for both ends: index.html loads it, and remote.js puts it inside the phone page.
const SBLine = async (key) => {
  const enc = new TextEncoder(), dec = new TextDecoder(), S = crypto.subtle;
  const hash = async (what) => new Uint8Array(await S.digest('SHA-256', enc.encode('silver-bullet ' + what + ':' + key)));
  const id = 'sbr-' + [...await hash('address')].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  const k = await S.importKey('raw', await hash('lock'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const through = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  const canZip = typeof DecompressionStream !== 'undefined' && typeof CompressionStream !== 'undefined';
  return {
    id, canZip,
    rid: () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''),
    // tag: what this message is ("q" question / "r" answer + its number), so one can't be passed off as another
    async seal(o, tag, zip) {
      let u = enc.encode(JSON.stringify(o)); const z = zip && canZip && u.length > 600; if (z) u = await through(u, new CompressionStream('gzip'));
      const p = new Uint8Array(u.length + 1); p[0] = z ? 1 : 0; p.set(u, 1);
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(tag) }, k, p));
      let s = String.fromCharCode(...iv); for (let i = 0; i < c.length; i += 32768) s += String.fromCharCode(...c.subarray(i, i + 32768));
      return btoa(s);
    },
    async open(s, tag) { // throws when it wasn't locked with this key
      const u = Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
      const p = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(tag) }, k, u.subarray(12)));
      return JSON.parse(dec.decode(p[0] ? await through(p.subarray(1), new DecompressionStream('gzip')) : p.subarray(1)));
    },
  };
};
