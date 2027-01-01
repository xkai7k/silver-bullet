// A big list of names that is only ever asked "is this one in it?": each name becomes one 53-bit number in a sorted row.
const num = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return 4294967296 * (2097151 & b) + (a >>> 0); };
module.exports = (list) => {
  const all = Float64Array.from(list, num).sort(); let n = 0; for (let i = 0; i < all.length; i++) if (!i || all[i] !== all[i - 1]) all[n++] = all[i]; const row = all.slice(0, n);
  return { size: n, has(s) { const x = num(s); let lo = 0, hi = n - 1; while (lo <= hi) { const m = (lo + hi) >> 1, v = row[m]; if (v === x) return true; if (v < x) lo = m + 1; else hi = m - 1; } return false; } };
};
