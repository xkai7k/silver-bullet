// The ad blocker of the sites inside the app. It works the way Brave's does, with Brave's own lists (its default ones and the Arabic one, straight from
// Brave's catalogue, renewed every few days): ad requests never leave, the places they'd take are hidden, and what a site does to put ads into its
// player (YouTube, SoundCloud, Deezer…) is taken out before the page starts. The engine is adengine.js; it's built in a thread of its own.
const RES = 'https://raw.githubusercontent.com/ghostery/adblocker/623a42f4cd690e754801b189f475b5f8ea151858/packages/adblocker/assets/ublock-origin/resources.json', RES_SUM = 'b5454f31315ab56bc9fbfd88ca57adb3ac511ee8b8909beab9ea7596f8d8f40f';
const CATALOG = 'https://raw.githubusercontent.com/brave/adblock-resources/master/filter_lists/list_catalog.json', FORM = 1; // (FORM goes up when the engine or how it's built changes: everybody builds theirs again)
const { isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path');
if (!isMainThread && workerData?.sbAdblock) {
  const { FiltersEngine } = require('./adengine.js'), e = FiltersEngine.parse(workerData.lists.map((f) => fs.readFileSync(f, 'utf8')).join('\n'), { enableCompression: true, loadCSPFilters: false });
  e.updateResources(fs.readFileSync(workerData.res, 'utf8'), 'sb'); const b = e.serialize(); fs.writeFileSync(workerData.out + '.tmp', b); fs.renameSync(workerData.out + '.tmp', workerData.out); parentPort.postMessage({ size: b.length });
} else module.exports = ({ net, log, dir, skip = () => false, seed = '', catalog = CATALOG, res = RES, resSum = RES_SUM }) => {
  let E = null, A = null, busy = false; const file = path.join(dir, 'engine.bin'), infoF = path.join(dir, 'info.json'), offF = path.join(dir, 'off.json');
  const json = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }, off = new Set(json(offF, [])), host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const isOff = (u) => { let h = host(u); for (let i = 0; i < 5 && h.includes('.'); i++, h = h.slice(h.indexOf('.') + 1)) if (off.has(h)) return true; return false; };
  const load = () => { try { A ||= require('./adengine.js'); E = A.FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(file))); cache.clear(); return true; } catch (e) { log('ad blocker: engine', e.message); try { fs.rmSync(file, { force: true }); } catch {} return false; } };
  const cache = new Map(), get = async (u) => { const r = await net.fetch(u, { signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); };
  async function refresh(force) {
    const was = json(infoF, {}); if (busy || (!force && E && was.form === FORM && Date.now() - was.at < 4 * 864e5)) return !!E; busy = true;
    try {
      fs.mkdirSync(dir, { recursive: true }); if (!E && seed) await fromSeed();
      const cat = JSON.parse(await get(catalog)), pick = cat.filter((l) => /^Brave (Default Adblock|Default Privacy|First Party Adblock) Filters$/.test(l.title) || (l.langs || []).includes('ar')), urls = [...new Set(pick.flatMap((l) => l.sources.map((s) => s.url)))].filter((u) => /^https?:/.test(u));
      const lists = []; let old = 0; await Promise.all(urls.map(async (u, i) => { const f = path.join(dir, 'l-' + u.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(-110)); try { const t = await get(u); if (t.length < 5 || /^\s*<(!doctype|html)/i.test(t)) throw new Error('not a list'); fs.writeFileSync(f, t); } catch { if (!fs.existsSync(f)) { const s = seeded(f); if (!s) return; fs.copyFileSync(s, f); } old++; } lists[i] = f; })); // (one that doesn't answer: the copy from last time)
      const have = lists.filter(Boolean); if (have.length < urls.length * .6) throw new Error(`only ${have.length} of ${urls.length} lists came`);
      const rf = path.join(dir, 'resources.json'), sum = (t) => require('crypto').createHash('sha256').update(t).digest('hex'); let ok = false; try { ok = sum(fs.readFileSync(rf)) === resSum; } catch {}
      if (!ok) { let t = ''; try { t = fs.readFileSync(path.join(seed, 'resources.json'), 'utf8'); } catch {} if (sum(t) !== resSum) t = await get(res); if (sum(t) !== resSum) throw new Error('the small fixes file is not the right one'); fs.writeFileSync(rf, t); }
      const t0 = Date.now(), r = await build(have, rf);
      for (const f of fs.readdirSync(dir)) if (/^l-/.test(f) && !have.includes(path.join(dir, f))) fs.rmSync(path.join(dir, f), { force: true });
      fs.writeFileSync(infoF, JSON.stringify({ at: Date.now(), form: FORM })); if (!load()) return false; log(`ad blocker: Brave's lists, ${have.length} of ${urls.length}${old ? ` (${old} from last time)` : ''}, ${(r.size / 1e6).toFixed(1)} MB, built in ${Date.now() - t0} ms`); return true;
    } catch (e) { log('ad blocker: lists not renewed,', e.message); return !!E; } finally { busy = false; }
  }
  // the copy that comes with the app (adlists): it blocks from the first minute, with no internet too, until the newest ones arrive
  const seeded = (f) => { const s = seed && path.join(seed, path.basename(f)); return s && fs.existsSync(s) ? s : ''; };
  const build = (have, rf) => new Promise((yes, no) => { const w = new (require('worker_threads').Worker)(__filename, { workerData: { sbAdblock: true, lists: have, res: rf, out: file } }); w.once('message', yes); w.once('error', no); w.once('exit', () => no(new Error('the builder stopped'))); });
  async function fromSeed() {
    try {
      const l = fs.readdirSync(seed).filter((f) => /^l-.*\.txt$/.test(f)).map((f) => path.join(seed, f)), rf = path.join(seed, 'resources.json'); if (l.length < 10 || require('crypto').createHash('sha256').update(fs.readFileSync(rf)).digest('hex') !== resSum) return;
      const t0 = Date.now(), r = await build(l, rf); fs.writeFileSync(infoF, JSON.stringify({ at: 0, form: FORM })); if (load()) log(`ad blocker: the lists that came with the app, ${l.length}, ${(r.size / 1e6).toFixed(1)} MB, built in ${Date.now() - t0} ms`);
    } catch (e) { log('ad blocker: the lists that came with the app:', e.message); }
  }
  const TYPE = { mainFrame: 'main_frame', subFrame: 'sub_frame', stylesheet: 'stylesheet', script: 'script', image: 'image', font: 'font', object: 'object', xhr: 'xhr', ping: 'ping', cspReport: 'csp_report', media: 'media', webSocket: 'websocket' };
  // null: let it through; { cancel } or { redirectURL } (an empty stand-in, for sites that look whether their ad script came)
  function ask(d, from) {
    if (!E || d.resourceType === 'mainFrame') return null; from ||= d.referrer || ''; if (isOff(from)) return null;
    try { const m = E.match(A.Request.fromRawDetails({ url: d.url, type: TYPE[d.resourceType] || 'other', sourceUrl: from })); if (!m.match) return null; const r = m.redirect; return r && d.resourceType !== 'webSocket' ? { redirectURL: r.dataUrl || `data:${r.contentType};base64,${Buffer.from(r.body).toString('base64')}` } : { cancel: true }; } catch { return null; }
  }
  // what goes into a page as it starts: { js, css }
  function page(u) {
    if (!E || !/^https?:/.test(u || '') || isOff(u) || skip(u)) return null; const h = new URL(u).hostname; if (cache.has(h)) return cache.get(h);
    let o = null; try { const c = E.getCosmeticsFilters({ url: `https://${h}/`, hostname: h, domain: dom(h), classes: [], hrefs: [], ids: [], getBaseRules: false }); if (c.active !== false) o = { js: c.scripts || [], css: c.styles || '' }; } catch (e) { log('ad blocker: page', h, e.message); }
    if (cache.size > 200) cache.clear(); cache.set(h, o); return o;
  }
  // the names the page uses (asked once it's there): which of them are ad boxes on any site
  function names(u, n) { if (!E || !/^https?:/.test(u || '') || isOff(u) || skip(u)) return ''; try { const h = new URL(u).hostname, l = (x) => (Array.isArray(x) ? x.slice(0, 4000).map(String) : []); return E.getCosmeticsFilters({ url: u, hostname: h, domain: dom(h), classes: l(n?.c), ids: l(n?.i), hrefs: l(n?.h), getBaseRules: false, getInjectionRules: false, getRulesFromHostname: false }).styles || ''; } catch { return ''; } }
  const dom = (h) => { try { return A.Request.fromRawDetails({ url: `https://${h}/`, type: 'main_frame' }).domain || h; } catch { return h; } };
  fs.mkdirSync(dir, { recursive: true }); if (fs.existsSync(file) && json(infoF, {}).form === FORM) load();
  return { ask, page, names, refresh, get on() { return !!E; }, isOff, offs: () => [...off], toggle(u) { const h = host(u); if (!h) return null; const now = isOff(u); if (now) { for (const x of [...off]) if (h === x || h.endsWith('.' + x)) off.delete(x); } else off.add(h); try { fs.writeFileSync(offF, JSON.stringify([...off])); } catch {} return { host: h, off: !now }; } };
};
