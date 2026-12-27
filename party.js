// "تابع معي" (watch with me): friends open a link / scan a code and watch along from anywhere.
// They either see this window live (screen + sound), or play the same thing on their own account in sync (YouTube plays right in their page).
// They can ask you to pause/play or go back a bit; you decide. And a light chat: short messages and quick emoji
// that float over the video for a few seconds and go (can be hidden).
// Connection: WebRTC straight between the two devices; the free PeerJS server only introduces them.
(() => {
  // githack keeps an old copy of a branch link for hours, so the link names the commit that last changed the page
  let GUEST_PAGE = 'https://raw.githack.com/xkai7k/silver-bullet/main/docs/watch.html';
  fetch('https://api.github.com/repos/xkai7k/silver-bullet/commits?path=docs/watch.html&per_page=1').then((r) => r.json())
    .then((j) => { const sha = j?.[0]?.sha; if (/^[0-9a-f]{40}$/.test(sha || '')) GUEST_PAGE = `https://raw.githack.com/xkai7k/silver-bullet/${sha}/docs/watch.html`; }).catch(() => {});
  const SIG = 'wss://0.peerjs.com/peerjs?key=peerjs';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' },
    // a free relay for when the two networks can't reach each other directly (mobile data, strict routers): without it the
    // picture never arrived there, only the "what's playing" messages
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turns:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }];
  const $ = (s) => document.querySelector(s) || window.POP?.q(s) || null;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = window.api || {};

  let party = null; // { id, ws, hb, guests: Map, stream, sharing, poll, link, qr }

  const ytId = (u) => { try { const x = new URL(u); if (/youtu\.be$/.test(x.hostname)) return x.pathname.slice(1, 12); if (/youtube\.com$/.test(x.hostname)) return x.searchParams.get('v') || (x.pathname.match(/\/(shorts|live|embed)\/([\w-]{11})/) || [])[2] || null; } catch {} return null; };
  const wv = () => $('#wvHost webview');
  const wcId = () => { try { return wv()?.getWebContentsId(); } catch { return null; } };

  function send(type, dst, payload) { try { party?.ws?.readyState === 1 && party.ws.send(JSON.stringify({ type, dst, payload })); } catch {} }

  // "I'm here" every few seconds or the server forgets us. Kept going during a game and with the window hidden (it used to
  // stop there: friends were cut off every minute and a half). A note to ourselves now and then tells a dead line from a quiet one.
  function beat() {
    const p = party, ws = p?.ws; if (!p || ws?.readyState !== 1) return;
    try { ws.send('{"type":"HEARTBEAT"}'); } catch {}
    const now = Date.now();
    if (p.probed && now - p.probed > 15000 && p.heard < p.probed) { p.probed = 0; api.log?.('party line went quiet, opening it again'); const f = ws.onclose; ws.onclose = null; try { ws.close(); } catch {} f?.(); return; }
    if (now - (p.probed || 0) > 30000) { p.probed = now; send('CANDIDATE', p.id, { type: 'data', candidate: { candidate: '', sdpMid: '0', sdpMLineIndex: 0 }, sb: { t: 'me' }, connectionId: 'sb' }); }
  }
  api.onBeat?.(beat);
  function connectSig() {
    const ws = new WebSocket(`${SIG}&id=${party.id}&token=${Math.random().toString(36).slice(2, 12)}&version=1.5.4`);
    party.ws = ws;
    
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!party) return; party.heard = Date.now();
      if (m.type === 'OPEN') { party.online = true; api.log?.('party online ' + party.id); drawViewers(); }
      else if (m.type === 'ID-TAKEN') { // the old session hasn't timed out on the server yet: wait a little, then take it back
        api.log?.('party id busy, retrying'); ws.onclose = null; ws.close();
        if ((party.taken = (party.taken || 0) + 1) > 6) { party.id = newId(); try { data.settings.partyId = party.id; save(); } catch {} party.link = `${GUEST_PAGE}?r=${party.id}`; api.qrSvg?.(party.link).then((q) => { party.qr = q; drawPanel(); }); }
        setTimeout(() => party && connectSig(), 5000);
      }
      else if (m.type === 'OFFER') { api.log?.('party offer from ' + m.src + ' (' + (m.payload?.name || '?') + ')'); onOffer(m.src, m.payload).catch((e) => api.log?.('party offer failed: ' + e.message)); }
      else if (m.type === 'CANDIDATE' && m.payload?.sb) onRelay(m.src, m.payload.sb);
      else if (m.type === 'CANDIDATE') { const g = party.guests.get(m.src); if (g && m.payload?.c) { if (g.pc.remoteDescription) g.pc.addIceCandidate(m.payload.c).catch(() => {}); else g.early.push(m.payload.c); } }
      else if (m.type === 'LEAVE') { const g = party.guests.get(m.src); if (g && g.dc?.readyState !== 'open') dropGuest(m.src); } // (their line to the server blinked: the picture goes straight to them and stays)
    };
    ws.onerror = () => api.log?.('party signal error');
    ws.onclose = () => { ws.onclose = null; if (!party) return; party.online = false; drawPanel(); setTimeout(() => party && connectSig(), 3000); };
  }
  // Backup path through the signal server: works even when the two networks can't connect directly
  // (mobile data, strict routers). Requests, answers and "what's playing" go this way; only the live screen needs the direct link.
  function onRelay(src, m) {
    let g = party.guests.get(src);
    if (m.t === 'me') return;
    if (m.t === 'hello') {
      if (!g) { g = { id: src, name: String(m.name || 'ضيف').slice(0, 24), pc: null, dc: null, early: [], relay: true, joined: true }; party.guests.set(src, g); api.log?.('party guest joined (relay): ' + g.name); toastP(`👀 ${g.name} دخل يتابع معك`); drawViewers(); }
      if (!g.joined) { g.joined = true; api.log?.('party guest here: ' + g.name); toastP(`👀 ${g.name} دخل يتابع معك`); drawViewers(); }
      g.seen = Date.now(); if (!g.name || g.name === 'ضيف') g.name = String(m.name || 'ضيف').slice(0, 24);
      sendTo(g, stateMsg || '{"t":"state"}');
    } else if (m.t === 'req' && g) { g.seen = Date.now(); api.log?.(`party request from ${g.name} (relay): ${m.what}`); try { ask(g, m.what); } catch (e) { api.log?.('party ask failed: ' + e.message); } }
    else if (m.t === 'bye' && g) dropGuest(src);
    else if ((m.t === 'chat' || m.t === 'react') && g) { g.seen = Date.now(); chatIn(g, m); }
  }
  const isOpen = (g) => g.dc?.readyState === 'open' || (g.relay && Date.now() - (g.seen || 0) < 20000);
  function sendTo(g, msg) {
    if (g.dc?.readyState === 'open') { try { g.dc.send(msg); return; } catch {} }
    send('CANDIDATE', g.id, { type: 'data', candidate: { candidate: '', sdpMid: '0', sdpMLineIndex: 0 }, sb: JSON.parse(msg), connectionId: 'sb' });
  }
  let stateMsg = '';
  const newId = () => 'sb' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

  async function onOffer(src, p) {
    if (!p?.sdp) return;
    const was = party.guests.get(src)?.joined;
    dropGuest(src, true);
    // the same friend's page opened again (or came back from sleep): its old copy would sit in the list, still being sent the picture
    for (const o of [...party.guests.values()]) if (p.who && o.who === p.who) dropGuest(o.id, true);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const g = { id: src, who: p.who || '', n: p.n, name: String(p.name || 'ضيف').slice(0, 24), pc, dc: null, early: [], relay: true, seen: Date.now(), joined: was };
    party.guests.set(src, g); drawViewers();
    pc.onicecandidate = (e) => e.candidate && send('CANDIDATE', src, { type: 'media', candidate: e.candidate, c: e.candidate, connectionId: 'sb' });
    pc.onconnectionstatechange = () => { api.log?.(`party link to ${g.name}: ${pc.connectionState}`); if (pc.connectionState === 'connected') tuneAll(); if (pc.connectionState === 'failed' && g.pc === pc) { try { pc.close(); } catch {} g.pc = null; g.dc = null; g.relay = true; /* direct link failed: keep them on the backup path */ } };
    pc.ondatachannel = (e) => {
      g.dc = e.channel;
      g.dc.onopen = () => { api.log?.('party guest joined (direct): ' + g.name); if (!g.joined) toastP(`👀 ${g.name} دخل يتابع معك`); g.joined = true; drawViewers(); pushState(); };
      g.dc.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; } if (m.t === 'chat' || m.t === 'react') { chatIn(g, m); return; } if (m.t === 'req') { api.log?.(`party request from ${g.name}: ${m.what}`); try { ask(g, m.what); } catch (e) { api.log?.('party ask failed: ' + e.message); toastP(`🙋 ${g.name} ${WHAT[m.what] || ''}`); } } };
      g.dc.onclose = () => { if (!g.relay || Date.now() - (g.seen || 0) > 20000) dropGuest(src); };
    };
    // start clear: the line normally begins at a tiny speed and the first half minute is a blur
    let sdp = typeof p.sdp === 'string' ? p.sdp : p.sdp.sdp; const FAST = 'x-google-start-bitrate=1800;x-google-min-bitrate=300';
    for (const [line, n] of sdp.matchAll(/^a=rtpmap:(\d+) (?:VP8|VP9|H264|AV1)\/90000/gim)) {
      const f = new RegExp(`^(a=fmtp:${n} [^\\r\\n]*)`, 'm');
      sdp = f.test(sdp) ? sdp.replace(f, `$1;${FAST}`) : sdp.replace(line, `${line}\r\na=fmtp:${n} ${FAST}`);
    }
    await pc.setRemoteDescription({ type: 'offer', sdp });
    for (const c of g.early.splice(0)) pc.addIceCandidate(c).catch(() => {});
    // the friend's page made room for one picture and one sound: fill them with this window (or leave empty until you share)
    for (const t of pc.getTransceivers()) {
      t.direction = 'sendonly';
      const kind = t.receiver.track?.kind;
      const tr = party.stream?.getTracks().find((x) => x.kind === kind);
      if (tr) await t.sender.replaceTrack(tr).catch(() => {});
    }
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    send('ANSWER', src, { type: 'media', sdp: { type: 'answer', sdp: ans.sdp }, n: p.n, connectionId: 'sb' });
  }
  // the friend gets a smooth picture: keep the frame rate, let sharpness drop a little on a weak connection
  function tuneAll() { for (const g of party?.guests.values() || []) g.pc?.getSenders().forEach(tuneSender); }
  function tuneSender(sender) {
    try {
      if (sender.track?.kind !== 'video') return;
      const p = sender.getParameters(); p.degradationPreference = 'maintain-framerate';
      p.encodings = (p.encodings && p.encodings.length ? p.encodings : [{}]).map((e) => ({ ...e, maxBitrate: Math.round(Math.min(2500000, 5500000 / Math.max(1, [...(party?.guests.values() || [])].filter((g) => g.pc?.connectionState === 'connected').length))), /* shared between the friends, so your upload isn't choked (that delayed everyone) */ maxFramerate: 30, priority: 'high', networkPriority: 'high' })); // a phone on mobile data can't take more: past this it stutters instead of getting sharper
      sender.setParameters(p).catch(() => {});
    } catch {}
  }
  function dropGuest(id, quiet) {
    const g = party?.guests.get(id); if (!g) return;
    party.guests.delete(id);
    try { g.pc?.close(); } catch {}
    if (!quiet && g.joined) toastP(`${g.name} طلع`);
    drawViewers(); tuneAll();
  }

  async function shareScreen(on) {
    if (!party) return;
    if (on && !party.stream) {
      try { party.stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 }, width: { max: 1280 }, height: { max: 720 } }, audio: true }); /* 720p: the PC encodes it without effort and the friend's picture keeps up instead of lagging behind */ }
      catch (e) { toastP('ما قدرت أشارك الشاشة: ' + e.message); party.sharing = false; drawPanel(); return; }
      party.stream.getVideoTracks()[0]?.addEventListener('ended', () => shareScreen(false));
      try { const v = party.stream.getVideoTracks()[0]; if (v) v.contentHint = 'motion'; } catch {} // a moving picture (video), not text: smooth beats sharp
    }
    if (!on && party.stream) { party.stream.getTracks().forEach((t) => t.stop()); party.stream = null; }
    party.sharing = !!on;
    try { api.partySharing?.(party.sharing); } catch {}
    for (const g of party.guests.values()) for (const t of g.pc?.getTransceivers() || []) {
      const kind = t.receiver.track?.kind;
      t.sender.replaceTrack(party.stream?.getTracks().find((x) => x.kind === kind) || null).then(() => tuneSender(t.sender)).catch(() => {});
    }
    drawPanel(); pushState();
  }

  // The friends hear from you every 2 s no matter what: their page treats a long silence as "connection lost" and
  // reconnects (that was the freezing). So the message never waits on the site: it uses the last known video position,
  // and a fresh one is asked for in the background (at most one question at a time, given up after 1.5 s).
  let asking = false, lastSt = null, lastStAt = 0;
  function refreshVideo(id) {
    if (asking || !id) return;
    asking = true;
    Promise.race([api.videoState?.(id), new Promise((r) => setTimeout(() => r(undefined), 1500))])
      .then((st) => { if (st !== undefined) { lastSt = st; lastStAt = Date.now(); } }).catch(() => {}).finally(() => { asking = false; });
  }
  async function pushState(force) {
    if (!party) return;
    // nobody watching yet: nothing to send, so the page isn't asked anything (no extra load while you browse)
    if (!force && ![...party.guests.values()].some(isOpen) && stateMsg) return;
    pushStateNow();
  }
  function pushStateNow() {
    const id = wcId();
    // the watch page already asks the video where it is every 2 s: use that answer when it's fresh
    const c = window.__wvVideo;
    let st;
    if (c && c.wcId === id && Date.now() - c.at < 3000) st = c.st && c.st.playing ? { ...c.st, t: c.st.t + (Date.now() - c.at) / 1000 } : c.st; // (moved on by the time since it was read: it was up to 3 s old, so friends kept being pulled back)
    else { refreshVideo(id); st = Date.now() - lastStAt < 8000 ? lastSt : null; }
    // a position a little old moves on by itself while the video plays
    if (st && st === lastSt && st.playing && lastStAt) st = { ...st, t: st.t + (Date.now() - lastStAt) / 1000 };
    const url = (() => { try { return wv()?.getURL(); } catch { return ''; } })() || '';
    const title = ($('#webWrap')?.hidden ? '' : $('#wvTitle')?.textContent) || '';
    for (const g of [...party.guests.values()]) if (g.relay && !g.dc && Date.now() - (g.seen || 0) > 25000) dropGuest(g.id); // backup-path friends who went quiet
    const ep = window.epOf?.(title, url) || '';
    const msg = stateMsg = JSON.stringify({ t: 'state', title, ep, url, yt: ytId(url), time: st?.t || 0, dur: st?.d || 0, playing: !!st?.playing, at: Date.now(), sharing: !!party.sharing, viewers: [...party.guests.values()].filter(isOpen).map((g) => g.name) });
    for (const g of party.guests.values()) if (isOpen(g)) sendTo(g, msg);
  }

  // ---- requests: they ask, you decide ----
  const WHAT = { toggle: '⏯ يطلب إيقاف / تشغيل', back: '⏪ يطلب ترجّع شوي' };
  // A big box in the middle of the screen (it shows even over a full-screen video): you say yes or no
  let askDlg = null; const askQ = [];
  function ask(g, what) {
    if (!WHAT[what]) return;
    askQ.push({ g, what, at: Date.now() });
    try { const c = new AudioContext(), o = c.createOscillator(), v = c.createGain(); o.frequency.value = 880; v.gain.value = 0.08; o.connect(v).connect(c.destination); o.start(); o.frequency.setValueAtTime(1175, c.currentTime + 0.12); o.stop(c.currentTime + 0.28); } catch {}
    if (!document.hasFocus()) api.notify?.(`${g.name} ${WHAT[what]}`);
    drawAsk();
  }
  function drawAsk() {
    while (askQ.length && Date.now() - askQ[0].at > 30000) askQ.shift();
    if (!askQ.length) { try { askDlg?.close(); } catch {} return; }
    if (!askDlg) {
      askDlg = document.createElement('dialog'); askDlg.className = 'party-ask';
      askDlg.addEventListener('cancel', (e) => { e.preventDefault(); answer(false); });
      document.body.appendChild(askDlg);
    }
    const { g, what } = askQ[0];
    askDlg.innerHTML = `<div class="pa-ic">${what === 'back' ? '⏪' : '⏯'}</div><h2><b>${esc(g.name)}</b> ${WHAT[what].replace(/^\S+\s/, '')}</h2>
      ${askQ.length > 1 ? `<p class="pa-more">+${askQ.length - 1} طلب ثاني</p>` : ''}
      <div class="pa-btns"><button class="btn primary pa-yes">✓ سوّها</button><button class="btn ghost pa-no">✕ لا</button></div><p class="pa-hint">Enter = سوّها • Esc = لا</p>`;
    askDlg.querySelector('.pa-yes').onclick = () => answer(true);
    askDlg.querySelector('.pa-no').onclick = () => answer(false);
    if (!askDlg.open) askDlg.showModal(); // the top layer: above a full-screen webview too
    askDlg.querySelector('.pa-yes').focus();
    clearTimeout(drawAsk.t); drawAsk.t = setTimeout(drawAsk, 30500);
  }
  async function answer(yes) {
    const q = askQ.shift(); if (!q) return;
    if (yes) { const id = wcId(); if (id) await api.videoCtl?.(id, q.what, 10); setTimeout(pushState, 300); }
    try { sendTo(q.g, JSON.stringify({ t: 'answer', what: q.what, yes })); } catch {}
    drawAsk();
  }

  // ---- 💬 chat: messages and quick emoji, passed on to everyone watching ----
  const QUICK = ['😂', '😭', '❤️', '🔥', '😮', '👏', '💀', '😡'];
  let chatHidden = false; try { chatHidden = !!data.settings.partyChatOff; } catch {}
  const lastFrom = new Map();
  function chatIn(g, m) {
    const now = Date.now(), k = g.id + m.t; if (now - (lastFrom.get(k) || 0) < 500) return; lastFrom.set(k, now); // no flooding
    if (m.t === 'react') { const e = String(m.e || '').slice(0, 8); if (!QUICK.includes(e)) return; floatReact(e, g.name); broadcast({ t: 'react', from: g.name, e }, g.id); }
    else { const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!text) return; showMsg(g.name, text); broadcast({ t: 'chat', from: g.name, text }, g.id); }
  }
  function broadcast(msg, except) { if (!party) return; const s = JSON.stringify(msg); for (const g of party.guests.values()) if (g.id !== except && isOpen(g)) sendTo(g, s); }
  function chatOut(kind, v) {
    if (!party) return; const me = (typeof data !== 'undefined' && data.user?.name) || 'أنا';
    if (kind === 'react') { floatReact(v, me); broadcast({ t: 'react', from: me, e: v, host: true }); }
    else { const text = String(v || '').trim().slice(0, 200); if (!text) return; showMsg(me, text, true); broadcast({ t: 'chat', from: me, text, host: true }); }
  }
  // the floating layer: on top of everything, even a full-screen video
  function layer() {
    let L = $('#partyChat');
    if (!L) {
      L = document.createElement('div'); L.id = 'partyChat'; L.setAttribute('popover', 'manual');
      L.innerHTML = '<div class="pc-msgs"></div><div class="pc-fx"></div>';
      document.body.appendChild(L);
      document.addEventListener('fullscreenchange', () => { if (L.matches(':popover-open')) { try { L.hidePopover(); L.showPopover(); } catch {} } }); // stay above whatever just went full screen
    }
    if (!chatHidden && !L.matches(':popover-open')) { try { L.showPopover(); } catch {} }
    return L;
  }
  function showMsg(from, text, mine) {
    if (chatHidden) { drawChatLog(from, text); return; }
    const L = layer(), box = L.querySelector('.pc-msgs');
    const el = document.createElement('div'); el.className = 'pc-m' + (mine ? ' me' : '');
    el.innerHTML = `<b>${esc(from)}</b> <span>${esc(text)}</span>`;
    box.appendChild(el); while (box.children.length > 5) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 7000);
    drawChatLog(from, text);
  }
  function floatReact(e, from) {
    if (chatHidden) return;
    const L = layer(), fx = L.querySelector('.pc-fx');
    const el = document.createElement('div'); el.className = 'pc-r'; el.style.setProperty('--x', (10 + Math.random() * 25) + 'vw'); el.style.setProperty('--d', (2.6 + Math.random()) + 's');
    el.innerHTML = `${esc(e)}<small>${esc(from)}</small>`; fx.appendChild(el); setTimeout(() => el.remove(), 4000);
  }
  const chatLog = [];
  function drawChatLog(from, text) { if (from) { chatLog.push({ from, text, at: Date.now() }); if (chatLog.length > 40) chatLog.shift(); } const box = $('#partyPanel .pp-log'); if (box) { box.innerHTML = chatLog.slice(-12).map((x) => `<div><b>${esc(x.from)}:</b> ${esc(x.text)}</div>`).join('') || '<i>ما فيه رسايل للحين</i>'; box.scrollTop = box.scrollHeight; } }
  function setChatHidden(off) { chatHidden = !!off; try { data.settings.partyChatOff = chatHidden; save(); } catch {} const L = $('#partyChat'); if (L && chatHidden) { try { L.hidePopover(); } catch {} } }
  const chatCss = document.createElement('style'); chatCss.textContent = `
    #partyChat{inset:auto auto 0 0;margin:0;padding:0 0 28px 24px;border:0;background:transparent;width:min(440px,60vw);height:70vh;overflow:visible;pointer-events:none;color:#fff}
    #partyChat .pc-msgs{position:absolute;left:24px;bottom:28px;display:flex;flex-direction:column;gap:6px;align-items:flex-start;max-width:100%}
    #partyChat .pc-m{background:#0d0f14e6;border:1px solid #ffffff1a;padding:7px 12px;border-radius:14px;font-size:15px;line-height:1.4;max-width:100%;word-break:break-word;animation:pcIn .25s ease-out;transition:opacity .6s,transform .6s;box-shadow:0 4px 12px #0005}
    #partyChat .pc-m b{color:var(--accent,#e8c26a)}#partyChat .pc-m.me b{color:#8fd3ff}#partyChat .pc-m.out{opacity:0;transform:translateY(-6px)}
    #partyChat .pc-fx{position:absolute;inset:0}#partyChat .pc-r{position:absolute;left:var(--x);bottom:20px;font-size:42px;display:flex;flex-direction:column;align-items:center;animation:pcUp var(--d) ease-out forwards;text-shadow:0 3px 8px #000a;will-change:transform,opacity}
    #partyChat .pc-r small{font-size:11px;background:#0009;padding:1px 6px;border-radius:6px;margin-top:2px;font-weight:700}
    @keyframes pcIn{from{opacity:0;transform:translateY(8px)}}@keyframes pcUp{0%{opacity:0;transform:translateY(20px) scale(.6)}15%{opacity:1;transform:translateY(0) scale(1.1)}100%{opacity:0;transform:translateY(-55vh) scale(1)}}
    #partyPanel .pp-chat{display:flex;flex-direction:column;gap:8px;margin:10px 0}#partyPanel .pp-emo{display:flex;gap:4px;flex-wrap:wrap}#partyPanel .pp-emo button{font-size:20px;width:38px;height:38px;border-radius:10px;border:0;background:#ffffff10;cursor:pointer}#partyPanel .pp-emo button:hover{background:#ffffff22;transform:scale(1.08)}
    #partyPanel .pp-send{display:flex;gap:6px}#partyPanel .pp-send input{flex:1}#partyPanel .pp-log{max-height:120px;overflow:auto;font-size:13px;line-height:1.5;opacity:.85}`;
  document.head.appendChild(chatCss);

  // ---- your side: the panel and the "watching with you" strip ----
  function toastP(m) { try { window.toast ? window.toast(m) : null; } catch {} const t = $('#toast'); if (t && !window.toast) { t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); } }
  const PARTY_IC = '<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="3.200"/><path d="M3.500 19c.400-3.200 2.700-5 5.500-5s5.100 1.800 5.500 5M15.500 6.200a3 3 0 0 1 0 5.600M17 14.300c2 .600 3.200 2.200 3.500 4.700"/></svg>';
  function drawViewers() {
    // it's told on the "watch with me" button itself (a strip of its own used to stay over the video, in full screen too)
    const btn = $('#wvParty'); if (!btn) return;
    const names = party ? [...party.guests.values()].filter(isOpen).map((g) => g.name) : [];
    btn.innerHTML = party ? `<span class="pb-dot ${party.sharing ? 'live' : party.online ? 'on' : ''}"></span>${PARTY_IC}<span>تابع معي</span>${names.length ? ` <b>${names.length}</b>` : ''}` : PARTY_IC + '<span>تابع معي</span>';
    btn.title = !party ? 'خل غيرك يتابع معك برابط أو باركود' : names.length ? names.join('، ') : 'محد دخل للحين';
    drawPanel();
  }
  function drawPanel() {
    const p = $('#partyPanel'); if (!p || !party) return;
    const oldIn = p.querySelector('.pp-in'), keepTxt = oldIn?.value || '', keepFocus = document.activeElement === oldIn;
    const names = [...party.guests.values()].filter(isOpen).map((g) => g.name);
    p.innerHTML = `
      <div class="pp-head"><b>👥 تابع معي</b><button class="btn ghost icon pp-x" title="سكّر">✕</button></div>
      <div class="pp-qr">${party.qr || ''}</div>
      <div class="pp-link"><input readonly value="${esc(party.link)}"><button class="btn small pp-copy">نسخ</button></div>
      <p class="pp-sub">${party.online ? 'جاهز: أرسل الرابط أو خلهم يصوّرون الباركود. يشتغل من أي مكان.' : 'يتصل… <span class="dots"></span>'}</p>
      <label class="pp-row"><input type="checkbox" class="pp-share" ${party.sharing ? 'checked' : ''}> 📺 شارك شاشتي (الصورة والصوت)</label>
      <p class="pp-hint">${party.sharing ? 'يشوفون شاشة البرنامج نفسها مع الصوت.' : 'بدون مشاركة: يشوفون وش تتابع ووين وصلت، ويشغلونه على حسابهم متزامن معك (يوتيوب يشتغل عندهم مباشرة).'}</p>
      <div class="pp-who">${names.length ? names.map((n) => `<span>👤 ${esc(n)}</span>`).join('') : '<i>محد دخل للحين</i>'}</div>
      <div class="pp-chat"><b>💬 الشات</b><div class="pp-log"></div>
        <div class="pp-emo">${QUICK.map((e) => `<button type="button" data-re="${e}">${e}</button>`).join('')}</div>
        <div class="pp-send"><input class="pp-in" maxlength="200" placeholder="اكتب رسالة…"><button class="btn small pp-go">إرسال</button></div>
        <label class="pp-row"><input type="checkbox" class="pp-hide" ${chatHidden ? 'checked' : ''}> 🙈 اخفِ الشات من فوق الفيديو</label></div>
      <button class="btn ghost pp-stop">⏹ إنهاء المتابعة</button>`;
    p.querySelector('.pp-x').onclick = () => p.remove();
    p.querySelector('.pp-copy').onclick = async () => { const ok = api.copyText ? await api.copyText(party.link) : await navigator.clipboard.writeText(party.link).then(() => true, () => false); toastP(ok ? 'نسخت الرابط: أرسله لهم' : 'ما قدرت أنسخ'); };
    p.querySelector('.pp-share').onchange = (e) => shareScreen(e.target.checked);
    p.querySelectorAll('[data-re]').forEach((b) => b.onclick = () => chatOut('react', b.dataset.re));
    const inp = p.querySelector('.pp-in'), go = () => { chatOut('chat', inp.value); inp.value = ''; inp.focus(); };
    p.querySelector('.pp-go').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); e.stopPropagation(); };
    p.querySelector('.pp-hide').onchange = (e) => setChatHidden(e.target.checked);
    drawChatLog(); if (keepTxt) inp.value = keepTxt; if (keepFocus) inp.focus();
    p.querySelector('.pp-stop').onclick = () => { stop(); p.remove(); };
  }
  function openPanel() {
    let p = $('#partyPanel');
    if (p) { p.remove(); return; }
    p = document.createElement('div'); p.id = 'partyPanel';
    // on the page itself (not inside the watch area), so nothing - fullscreen video, the site, a theme - can hide it
    document.body.appendChild(p);
    drawPanel();
    toastP('👥 تابع معي: صوّر الباركود أو أرسل الرابط');
  }

  async function start() {
    try { return await startInner(); } catch (e) { console.warn('[party] start failed', e); toastP('تعذر تشغيل تابع معي: ' + (e?.message || e)); }
  }
  async function startInner() {
    if (party) { if (!$('#partyPanel')) openPanel(); else drawPanel(); return; }
    // the same link every time (so a friend's page reconnects by itself after the app restarts)
    let id = (typeof data !== 'undefined' && data.settings?.partyId) || newId();
    try { data.settings.partyId = id; save(); } catch {}
    party = { id, guests: new Map(), sharing: false, online: false };
    party.link = `${GUEST_PAGE}?r=${party.id}`;
    party.qr = await api.qrSvg?.(party.link).catch(() => '') || '';
    connectSig(); party.hb = setInterval(window.keepAwake ? keepAwake(beat) : beat, 5000);
    party.poll = setInterval(window.keepAwake ? keepAwake(() => pushState()) : () => pushState(), 2000); pushState(true);
    api.throttle?.(false); // while friends watch, the window keeps its pace even in the background (Chrome slows hidden windows down)
    drawViewers(); openPanel();
  }
  function stop() {
    if (!party) return;
    const p = party; party = null;
    clearInterval(p.poll); clearInterval(p.hb);
    api.throttle?.(true);
    for (const g of p.guests.values()) { try { g.dc?.readyState === 'open' ? g.dc.send('{"t":"end"}') : p.ws?.send(JSON.stringify({ type: 'CANDIDATE', dst: g.id, payload: { type: 'data', candidate: { candidate: '', sdpMid: '0', sdpMLineIndex: 0 }, sb: { t: 'end' }, connectionId: 'sb' } })); } catch {} try { g.pc?.close(); } catch {} }
    p.stream?.getTracks().forEach((t) => t.stop());
    try { p.ws.onclose = null; p.ws.close(); } catch {}
    drawViewers(); $('#partyPanel')?.remove(); const rq = $('#partyReqs'); if (rq) rq.innerHTML = '';
    try { $('#partyChat')?.hidePopover(); } catch {} chatLog.length = 0;
  }

  // the app is closing / reloading: tell the friends, so their page reconnects instead of waiting
  window.addEventListener('beforeunload', () => { if (!party) return; for (const g of party.guests.values()) { try { sendTo(g, '{"t":"restart"}'); } catch {} } });
  const btn = $('#wvParty'); if (btn) btn.onclick = () => (party && $('#partyPanel') ? $('#partyPanel').remove() : start());
  // leaving the watch screen ends it
  $('#wvClose')?.addEventListener('click', () => stop());
  window.Party = { start, stop, get on() { return !!party; } };
})();
