// Before a site's own code: what the ad blocker (adblock.js) has for this page. The site can't see it was here.
(() => {
  if (!/^https?:$/.test(location.protocol)) return; const { ipcRenderer, webFrame } = require('electron'); let o = null; try { o = ipcRenderer.sendSync('adblock:page', location.href); } catch {} if (!o) return;
  for (const s of o.js || []) /* each in a room of its own: they use the same names, and one over another broke YouTube */ try { webFrame.executeJavaScript('(() => {' + s + '\n})();0').catch(() => {}); } catch {} if (o.css) try { webFrame.insertCSS(o.css, { cssOrigin: 'user' }); } catch {}
  if (o.only) return; const seen = new Set(); let t = 0, runs = 0; // the page's own boxes: looked at when it's there, and a few times later when it grew. Never all the time: a video is playing
  const look = () => { t = 0; if (runs++ > 25) return; const c = [], i = [], h = []; for (const e of document.querySelectorAll('[class],[id]')) { if (typeof e.className === 'string') for (const x of e.classList) if (!seen.has('.' + x)) { seen.add('.' + x); c.push(x); } if (e.id && !seen.has('#' + e.id)) { seen.add('#' + e.id); i.push(e.id); } } if (runs < 4) for (const a of document.querySelectorAll('a[href^="http"]')) if (a.host !== location.host && !seen.has(a.href)) { seen.add(a.href); h.push(a.href); } if (c.length + i.length + h.length) ipcRenderer.invoke('adblock:names', location.href, { c, i, h }).then((s) => { if (s) webFrame.insertCSS(s, { cssOrigin: 'user' }); }).catch(() => {}); };
  const soon = () => { t ||= setTimeout(() => (window.requestIdleCallback || setTimeout)(look), runs < 3 ? 400 : 4000); };
  window.addEventListener('DOMContentLoaded', () => { look(); new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true }); }, { once: true });
})();
// Your sign-ins (logins.js): pressing the sign-in box puts your name and password in, and a new one you type is offered to be kept. This runs out of the page's reach
(() => {
  if (!/^https?:$/.test(location.protocol) || window.top !== window) return; const { ipcRenderer } = require('electron'), all = (q, r = document) => [...r.querySelectorAll(q)];
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 20 && r.height > 8 && s.visibility !== 'hidden' && Number(s.opacity) > .1; }, pass = (r) => all('input[type=password]', r).filter(seen), TXT = 'input:not([type]),input[type=text],input[type=email],input[type=tel]';
  const nameOf = (p) => { const l = all(TXT + ',input[type=password]', p.form || document).filter((x) => x === p || (x.type !== 'password' && seen(x))), i = l.indexOf(p); return i > 0 ? l[i - 1] : null; };
  const isName = (e) => e.matches?.(TXT) && (/username/.test(e.autocomplete || '') || /(^|[^a-z])(user|login|identifier|account)|userloginid|username/i.test(e.name + ' ' + e.id) || pass(e.form || document).some((p) => nameOf(p) === e));
  const set = (e, v) => { if (!e || !v || e.value === v) return; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); };
  let busy = false; const press = async (ev) => {
    const e = ev.composedPath?.()[0]; if (!ev.isTrusted || busy || !(e instanceof HTMLInputElement) || e.value || e.readOnly || e.disabled) return; const isP = e.type === 'password'; if (!isP && !isName(e)) return; if (isP && /new-password/.test(e.autocomplete || '')) return;
    const p = isP ? e : pass(e.form || document).find((x) => nameOf(x) === e); if (pass((p || e).form || document).length > 1) return; busy = true; try { const r = await ipcRenderer.invoke('login:fill', p ? 'both' : 'name'); if (r) { const n = isP ? nameOf(p) : e; if (n && !n.value) set(n, r.u); if (p) set(p, r.p); } } catch {} busy = false;
  };
  document.addEventListener('click', press, true);
  let name = ''; try { name = sessionStorage.getItem('__sbn') || ''; } catch {} let last = '';
  const typed = () => { const l = pass(document).filter((x) => x.value); if (!l.length) { const n = all(TXT).filter((x) => seen(x) && x.value && isName(x))[0]; if (n) { name = n.value; try { sessionStorage.setItem('__sbn', name); } catch {} } return; } const p = l[l.length - 1]; if (l.length > 1 && l[l.length - 2].value !== p.value) return; const u = nameOf(l[0])?.value || name, k = u + '\n' + p.value; if (k === last) return; last = k; ipcRenderer.send('login:typed', { u, p: p.value }); };
  document.addEventListener('submit', typed, true); document.addEventListener('keydown', (e) => { if (e.isTrusted && e.key === 'Enter' && e.target instanceof HTMLInputElement) typed(); }, true);
  document.addEventListener('click', (e) => { if (e.isTrusted && e.target.closest?.('button,[type=submit],[role=button]')) typed(); }, true);
})();
