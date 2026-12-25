// Head-to-head connection. The two browsers talk to each other directly (WebRTC).
// The free PeerJS cloud service only introduces them, using a short code.
// Written without a library so that older iOS browsers can run it.
(function (root) {
  'use strict';
  const HOST = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4';
  const ICE = { iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }
  ] };
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', PIECE = 12000;
  const nameOf = code => 'riders-and-seasons-' + code;
  function random(n, set) {
    const a = new Uint32Array(n), c = root.crypto; if (c && c.getRandomValues) c.getRandomValues(a); else for (let i = 0; i < n; i++) a[i] = Math.random() * 4294967296;
    return Array.from(a, v => set[v % set.length]).join('');
  }
  // Everything from the other side is data only: odd strings are blanked, never shown.
  const clean = s => JSON.parse(s, (k, v) => typeof v === 'string' && !/^[\w \-]{0,40}$/.test(v) ? '' : v);

  function badge(code) {                       // one guest name per tab and code, so a reload can rejoin
    const k = 'rs-guest-' + code; let v = null; try { v = sessionStorage.getItem(k); } catch (e) {}
    if (!v) { v = random(20, LETTERS).toLowerCase(); try { sessionStorage.setItem(k, v); } catch (e) {} }
    return v;
  }
  function Link(role, code, on) {
    const mark = role === 'host' ? random(20, LETTERS).toLowerCase() : badge(code);
    const me = role === 'host' ? nameOf(code) : nameOf(code) + '-' + mark.slice(0, 8), token = mark.slice(8);
    let ws = null, beat = 0, pc = null, ch = null, friend = role === 'host' ? null : nameOf(code), early = [], closed = false, buf = '', dialing = 0, up = false, tries = 0;

    function server() {
      if (closed || ws) return;
      const w = ws = new WebSocket(`${HOST}&id=${me}&token=${token}`);
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } heard(m); };
      w.onclose = () => { clearInterval(beat); if (ws === w) ws = null; if (!closed && !up) { if (++tries > 4) on.fail('server'); else setTimeout(server, 2000); } };
      w.onerror = () => {};
    }
    const post = (type, payload, dst) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, payload, dst: dst || friend })); };
    function heard(m) {
      if (closed) return;
      if (m.type === 'OPEN') {
        tries = 0; clearInterval(beat); beat = setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000);
        if (role === 'host') on.ready(code); else if (!up) dial();
      } else if (m.type === 'ID-TAKEN') { on.fail('taken'); }
      else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') on.fail('server');
      else if (m.type === 'EXPIRE') { if (role === 'guest' && !up && m.src === friend) on.fail('nobody'); }
      else if (m.type === 'OFFER' && role === 'host' && m.payload && m.payload.sdp) {
        if (friend && m.src !== friend) return post('ANSWER', { busy: true }, m.src);      // one friend at a time
        friend = m.src; answer(m.payload.sdp);
      } else if (m.src !== friend || !pc || !m.payload) return;
      else if (m.type === 'ANSWER' && role === 'guest') { if (m.payload.busy) return on.fail('busy'); if (pc.signalingState === 'have-local-offer') pc.setRemoteDescription(m.payload.sdp).then(flush, () => {}); }
      else if (m.type === 'CANDIDATE') { if (pc.remoteDescription && pc.remoteDescription.type) pc.addIceCandidate(m.payload.candidate).catch(() => {}); else early.push(m.payload.candidate); }
    }
    function flush() { const l = early; early = []; for (const c of l) pc.addIceCandidate(c).catch(() => {}); }
    function fresh() {
      drop(); early = [];
      const p = pc = new RTCPeerConnection(ICE);
      p.onicecandidate = e => { if (e.candidate && p === pc) post('CANDIDATE', { candidate: e.candidate }); };
      p.oniceconnectionstatechange = () => { if (p === pc && p.iceConnectionState === 'failed') lost(); };
      return p;
    }
    function dial() {
      const p = fresh(); wire(p.createDataChannel('match'));
      p.createOffer().then(o => p.setLocalDescription(o)).then(() => { if (p === pc) post('OFFER', { sdp: p.localDescription }); }).catch(() => on.fail('blocked'));
      clearTimeout(dialing); dialing = setTimeout(() => { if (!up && !closed && p === pc) lost(true); }, 15000);
    }
    function answer(sdp) {
      const p = fresh(); p.ondatachannel = e => wire(e.channel);
      p.setRemoteDescription(sdp).then(flush).then(() => p.createAnswer()).then(a => p.setLocalDescription(a)).then(() => { if (p === pc) post('ANSWER', { sdp: p.localDescription }); }).catch(() => {});
    }
    function wire(c) {
      ch = c; buf = '';
      c.onopen = () => { if (c !== ch) return; up = true; clearTimeout(dialing); on.open(); };
      c.onclose = () => { if (c === ch) lost(); };
      c.onmessage = e => {
        if (c !== ch || typeof e.data !== 'string') return;
        buf += e.data.slice(1); if (buf.length > 400000) { buf = ''; return; }
        if (e.data[0] === '.') { const s = buf; buf = ''; let m; try { m = clean(s); } catch (x) { return; } if (m && typeof m === 'object') on.data(m); }
      };
    }
    function drop() { const p = pc, c = ch; pc = ch = null; up = false; clearTimeout(dialing); try { c && c.close(); } catch (x) {} try { p && p.close(); } catch (x) {} }
    function lost(never) {
      const was = up; drop(); if (closed) return;
      if (!was && never) return on.fail('blocked');
      on.lost(); if (!ws) { tries = 0; server(); }
    }
    server();
    return {
      role, code,
      send(o) {
        if (!up || !ch || ch.readyState !== 'open') return false;
        const s = JSON.stringify(o, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v);
        try { for (let i = 0; i < s.length; i += PIECE) ch.send((i + PIECE >= s.length ? '.' : '+') + s.slice(i, i + PIECE)); } catch (x) { return false; }
        return true;
      },
      crowded: () => !!ch && ch.bufferedAmount > 60000,
      get up() { return up; },
      redial() { if (role === 'guest' && !up && !closed) { if (ws && ws.readyState === 1) dial(); else server(); } },
      hangUp() { lost(); },
      close() { closed = true; clearInterval(beat); drop(); if (ws) try { ws.close(); } catch (x) {} ws = null; }
    };
  }
  root.Net = { host: on => Link('host', random(5, LETTERS), on), join: (code, on) => Link('guest', code, on), able: !!(root.RTCPeerConnection && root.WebSocket),
    tidy: s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) };
})(self);
