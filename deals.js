// "🎁 عروض": free games on Epic / Steam (GamerPower), and price drops for games on your wishlist (CheapShark).
// Checked every 6 hours; anything new pops up on the PC and, if phone alerts are on, on the phone too.
const fs = require('fs');
const path = require('path');

module.exports = function setupDeals({ ipcMain, app, net, log, phoneNote, shell }) {
  const file = path.join(app.getPath('userData'), 'deals.json');
  let st = { seen: [], free: [], wish: [], checkedAt: 0 };
  try { st = { ...st, ...JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) }; } catch {}
  const save = () => { try { fs.writeFileSync(file, JSON.stringify(st)); } catch {} };
  const getJson = async (url) => { const r = await net.fetch(url, { headers: { 'User-Agent': 'SilverBullet' } }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return r.json(); };
  const usd = (n) => '$' + Number(n || 0).toFixed(2);

  function pop(title, body, url) {
    try {
      const { Notification } = require('electron');
      const n = new Notification({ title, body });
      if (url) n.on('click', () => shell.openExternal(url));
      n.show();
    } catch {}
    try { phoneNote?.(title, body); } catch {}
  }

  async function checkFree() {
    // one store at a time: a store with nothing free answers with a note instead of a list (or an error), the other still counts
    const list = [];
    for (const pf of ['epic-games-store', 'steam']) {
      try { const r = await getJson(`https://www.gamerpower.com/api/giveaways?platform=${pf}&type=game`); if (Array.isArray(r)) list.push(...r); } catch (e) { log('deals:', pf, e.message); }
    }
    st.free = list.slice(0, 30).map((g) => ({
      id: String(g.id), title: String(g.title || '').replace(/\s*(\((Epic Games|Epic|Steam)\))?\s*(Key|Giveaway)?\s*(Giveaway)?$/i, '').trim(),
      store: /epic/i.test(g.platforms || '') ? 'Epic' : 'Steam', worth: g.worth && g.worth !== 'N/A' ? g.worth : '',
      image: g.image || g.thumbnail || '', url: g.open_giveaway_url || g.gamerpower_url || '', ends: g.end_date && g.end_date !== 'N/A' ? g.end_date : '',
    })).filter((g) => g.title && g.url);
    const fresh = st.free.filter((g) => !st.seen.includes(g.id));
    if (fresh.length) {
      st.seen = [...st.seen, ...fresh.map((g) => g.id)].slice(-400);
      pop('🎁 ألعاب ببلاش', fresh.slice(0, 4).map((g) => `${g.title} (${g.store})`).join('، ') + (fresh.length > 4 ? ` و${fresh.length - 4} غيرها` : ''), fresh[0].url);
      log('deals: new free games', fresh.map((g) => g.title).join(' | ').slice(0, 300));
    }
  }

  // prices only from the big official stores; Steam first, the others only when the game isn't on Steam
  const TRUSTED = /^(steam|epic games( store)?|gog|humble( store)?|ubisoft( (store|connect))?|uplay|origin|ea( app)?|microsoft( store)?|battle\.?net|blizzard( shop)?)$/i;
  let stores = { at: 0, names: { 1: 'Steam' } };
  async function storeNames() {
    if (Date.now() - stores.at < 24 * 3600e3) return stores.names;
    try { const r = await getJson('https://www.cheapshark.com/api/1.0/stores'); const names = {}; for (const x of r || []) names[String(x.storeID)] = x.storeName; if (Object.keys(names).length) stores = { at: Date.now(), names }; }
    catch (e) { log('deals: store list failed', e.message); stores.at = Date.now() - 23 * 3600e3; }
    return stores.names;
  }
  // the deal to show for a game: Steam's if it sells it, else the cheapest trusted store, else nothing
  function pickDeal(deals, names) {
    const ok = (deals || []).filter((d) => TRUSTED.test(String(names[String(d.storeID)] || '').trim()));
    const steam = ok.find((d) => /^steam$/i.test(names[String(d.storeID)] || ''));
    const best = steam || ok.reduce((a, d) => (!a || Number(d.price) < Number(a.price) ? d : a), null);
    return best ? { ...best, store: names[String(best.storeID)] } : null;
  }
  const linkFor = (w) => (/^steam$/i.test(w.store || '') && w.steamAppID ? `https://store.steampowered.com/app/${w.steamAppID}/` : w.dealID ? 'https://www.cheapshark.com/redirect?dealID=' + w.dealID : '');

  async function checkWish() {
    if (!st.wish.length) return;
    const names = await storeNames();
    const ids = st.wish.map((w) => w.gameID).join(',');
    const res = await getJson('https://www.cheapshark.com/api/1.0/games?ids=' + encodeURIComponent(ids));
    for (const w of st.wish) {
      const g = res?.[w.gameID]; if (!g) continue;
      if (g.info?.steamAppID) w.steamAppID = String(g.info.steamAppID);
      const best = pickDeal(g.deals, names); w.checkedAt = Date.now();
      if (!best) { w.store = ''; w.price = null; w.dealID = ''; continue; } // only sold in stores you don't use: no price
      const price = Number(best.price), retail = Number(best.retailPrice) || price;
      const sameStore = w.store === best.store;
      w.retail = retail; w.dealID = best.dealID; w.store = best.store; w.url = linkFor(w);
      if (sameStore && w.price != null && price < w.price - 0.01) {
        pop('📉 نزل السعر', `${w.title}: ${usd(price)} في ${best.store} (كان ${usd(w.price)})`, w.url);
        log('deals: price drop', w.title, best.store, w.price, '->', price);
      }
      w.price = price;
    }
  }

  async function check(force) {
    if (!force && Date.now() - st.checkedAt < 6 * 3600e3 && st.free.length) return;
    st.checkedAt = Date.now();
    try { await checkFree(); } catch (e) { log('deals: free games failed', e.message); st.checkedAt = Date.now() - 5.5 * 3600e3; } // failed: try again in half an hour
    try { await checkWish(); } catch (e) { log('deals: wishlist failed', e.message); }
    save();
  }
  setTimeout(() => check(false), 90 * 1000);
  setInterval(() => check(false), 30 * 60 * 1000);

  ipcMain.handle('deals:get', async (_e, refresh) => { if (refresh) await check(true); else if (st.wish.some((w) => w.store === undefined)) await checkWish().then(save).catch(() => {}); return { free: st.free, wish: st.wish, checkedAt: st.checkedAt }; });
  ipcMain.handle('deals:search', async (_e, q) => {
    try {
      const r = (await getJson('https://www.cheapshark.com/api/1.0/games?limit=8&title=' + encodeURIComponent(String(q || '').slice(0, 80)))) || [];
      // the search's own "cheapest" can be any small store: look each one up and keep the Steam (or big store) price
      const names = await storeNames(); let full = {};
      try { if (r.length) full = await getJson('https://www.cheapshark.com/api/1.0/games?ids=' + r.map((g) => g.gameID).join(',')); } catch {}
      return r.map((g) => { const best = pickDeal(full?.[g.gameID]?.deals, names); return { gameID: String(g.gameID), title: g.external, thumb: g.thumb, price: best ? Number(best.price) : null, store: best?.store || '' }; })
        .sort((a, b) => (b.store ? 1 : 0) - (a.store ? 1 : 0));
    } catch (e) { log('deals: search failed', e.message); return { error: e.message }; }
  });
  ipcMain.handle('deals:wish', async (_e, g, on) => {
    st.wish = st.wish.filter((w) => w.gameID !== String(g.gameID));
    if (on) st.wish.unshift({ gameID: String(g.gameID), title: String(g.title || '').slice(0, 120), thumb: g.thumb || '', price: g.price == null ? null : Number(g.price), store: g.store || '', at: Date.now() });
    save();
    if (on) checkWish().then(save).catch(() => {});
    return st.wish;
  });
  ipcMain.handle('deals:open', (_e, url) => { if (/^https:\/\//i.test(url || '')) shell.openExternal(url); });
  return { check };
};
