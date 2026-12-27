// Head-to-head connection. Both browsers talk through a free public message
// relay (MQTT over a secure WebSocket), so it works on Wi-Fi and mobile data.
// Two relays are used: if one is down or blocked, the other carries on.
// Written without a library so that older iOS browsers can run it.
(function (root) {
  'use strict';
  const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const LETTERS = 'ABCDEFGHJKMNPRSTWXYZ';        // nothing that looks like another letter or a digit
  const now = () => Date.now();
  function random(n) {
    const a = new Uint32Array(n), c = root.crypto; if (c && c.getRandomValues) c.getRandomValues(a); else for (let i = 0; i < n; i++) a[i] = Math.random() * 4294967296;
    return Array.from(a, v => LETTERS[v % LETTERS.length]).join('');
  }
  // Everything from the other side is data only: odd strings are blanked, never shown.
  const clean = s => JSON.parse(s, (k, v) => typeof v === 'string' && !/^[\w \-]{0,40}$/.test(v) ? '' : v);

  // ---------------------------------------------------- the few MQTT packets we need
  const bytes = s => { const o = []; for (let i = 0; i < s.length; i++) o.push(s.charCodeAt(i) & 255); return o; };
  const field = s => [s.length >> 8, s.length & 255].concat(bytes(s));
  function packet(type, body) {
    const head = [type]; let n = body.length;
    do { let b = n % 128; n = n / 128 | 0; if (n) b |= 128; head.push(b); } while (n);
    const u = new Uint8Array(head.length + body.length); u.set(head); u.set(body, head.length); return u;
  }
  function Relay(url, listen, on) {
    let ws = null, ready = false, heard = 0, closed = false, tries = 0, buf = new Uint8Array(0), timer = 0;
    function open() {
      if (closed) return; clearTimeout(timer); let w;
      try { w = ws = new WebSocket(url, 'mqtt'); } catch (e) { timer = setTimeout(open, 3000); return; }
      w.binaryType = 'arraybuffer'; ready = false; heard = now(); buf = new Uint8Array(0);
      w.onopen = () => { if (w === ws) w.send(packet(0x10, field('MQTT').concat([4, 2, 0, 30], field('rs' + random(16).toLowerCase())))); };
      w.onmessage = e => { if (w !== ws) return; heard = now(); const d = new Uint8Array(e.data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j; read(); };
      w.onclose = () => { if (w === ws) again(); };
      w.onerror = () => {};
    }
    function again() { const w = ws; ws = null; ready = false; if (w) try { w.close(); } catch (e) {} if (!closed) { clearTimeout(timer); timer = setTimeout(open, Math.min(6000, 600 * ++tries)); } }
    function read() {
      for (;;) {
        let n = 0, m = 1, i = 1, b; if (buf.length < 2) return;
        do { if (i >= buf.length) return; if (i > 4) return again(); b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
        if (n > 300000) return again(); if (buf.length < i + n) return;
        const type = buf[0] >> 4, body = buf.subarray(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { if (body[1]) return again(); subscribe(); }
        else if (type === 9) { if (body[2] === 128) return again(); const first = !ready; ready = true; tries = 0; if (first) on.ready(); }
        else if (type === 3) { const at = 2 + (body[0] << 8 | body[1]); let s = ''; for (let k = at; k < body.length; k += 4096) s += String.fromCharCode.apply(null, body.subarray(k, k + 4096)); on.text(s); }
      }
    }
    // Asking again also proves the line is alive, and renews a listener the relay may have dropped.
    let asked = 0; function subscribe() { asked = now(); ws.send(packet(0x82, [0, 1].concat(field(listen), [0]))); }
    open();
    return {
      get ready() { return ready; }, peer: 0,
      send(topic, text) { if (!ready || !ws || ws.readyState !== 1) return false; if (ws.bufferedAmount > 60000) return false; try { ws.send(packet(0x30, field(topic).concat(bytes(text)))); return true; } catch (e) { return false; } },
      check() { if (!ws) return; const q = now() - heard; if (q > (ready ? 14000 : 9000)) again(); else if (ready && (q > 4000 || now() - asked > 10000) && now() - asked > 3000) try { subscribe(); } catch (e) {} },
      wake() { tries = 0; again(); },
      close() { closed = true; clearTimeout(timer); if (ws) try { ws.close(); } catch (e) {} ws = null; ready = false; }
    };
  }

  // ------------------------------------------------------ one player's end of the line
  function badge(code) {                         // one guest name per tab and code, so a reload can rejoin
    const k = 'rs-guest-' + code; let v = null; try { v = sessionStorage.getItem(k); } catch (e) {}
    if (!v) { v = random(8); try { sessionStorage.setItem(k, v); } catch (e) {} }
    return v;
  }
  // The host can have up to three friends. What he sends goes to all of them,
  // or to one. A friend only ever talks to the host.
  function Link(role, code, version, seats, on) {
    const base = 'riders-and-seasons/7/' + code + '/', to = base + (role === 'host' ? 'guest' : 'host'), listen = base + role;
    const isHost = role === 'host', me = isHost ? 'host' : badge(code), session = random(6), born = now();
    const friends = new Map();                 // name -> { session, last, heard, open, by: [when each relay last brought word] }
    let n = 0, told = false, closed = false, count = 0, asks = 0, woke = 0;
    if (!isHost) friends.set('host', meet());
    function meet() { return { session: '', last: 0, heard: 0, open: false, by: RELAYS.map(() => 0) }; }
    const relays = RELAYS.map((u, i) => Relay(u, listen, {
      ready() { if (!told) { told = true; on.ready(code); } if (!isHost && !friends.get('host').open) hello('host'); },
      text(s) { let m; try { m = clean(s); } catch (e) { return; } if (m && typeof m === 'object' && m.m && typeof m.m === 'object') take(m, i); }
    }));
    function pack(m, dst) { return JSON.stringify({ f: me, to: dst, s: session, n: ++n, m }, (k, v) => typeof v === 'number' ? (Math.abs(v) >= 20 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100) : v).replace(/[\u0080-\uffff]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)); }
    function everywhere(m, dst) { const s = pack(m, dst); let ok = false; for (const r of relays) if (r.send(to, s)) ok = true; return ok; }
    const hello = dst => ++asks && everywhere({ k: 'hi', v: version }, dst);
    function take(p, i) {
      if (closed || p.to !== me && (isHost || p.to !== 'all')) return;
      let f = friends.get(p.f);
      if (!f) {
        if (!isHost || p.m.k !== 'hi') return;
        if (friends.size >= seats) { everywhere({ k: 'busy' }, p.f); return; }
        friends.set(p.f, f = meet());
      }
      f.by[i] = now();
      if (p.s !== f.session) { f.session = p.s; f.last = 0; }     // the other page was reloaded
      if (!(p.n > f.last)) return; f.last = p.n; f.heard = now(); count++;   // else: the same message by the other relay
      if (p.m.k === 'busy') { if (!f.open) on.fail('busy'); return; }
      if (p.m.k === 'hi') {
        if (p.m.v !== version) { hello(p.f); if (isHost) friends.delete(p.f); return on.fail('version'); }
        if (isHost) hello(p.f);
        if (!f.open || isHost) { f.open = true; on.open(p.f); }
        return;
      }
      if (f.open) on.data(p.m, p.f);
    }
    const clock = setInterval(() => {
      for (const r of relays) r.check();
      const reached = relays.some(r => r.ready);
      if (!isHost && !friends.get('host').open) hello('host');
      if (isHost ? !friends.size : !friends.get('host').open) on.waiting(now() - born, reached);
      if (on.info) on.info(`relays ${relays.filter(r => r.ready).length} of ${relays.length}, sent ${asks}, received ${count}`);
    }, 1000);
    return {
      role, code, me,
      send(m, dst) {                             // by one relay that everybody was just heard on, or by all of them
        const t = now(), all = [...friends.values()].filter(f => f.open && t - f.heard < 9000); if (![...friends.values()].some(f => f.open)) return false;
        const good = relays.filter((r, i) => r.ready && all.length && all.every(f => t - f.by[i] < 4000)), who = isHost ? dst || 'all' : 'host';
        return good.length && m.k !== 'p' && m.k !== 'quit' ? good[0].send(to, pack(m, who)) : everywhere(m, who);
      },
      up(name) { const f = friends.get(name || 'host'); return !!f && f.open && relays.some(r => r.ready) && now() - f.heard < 9000; },
      drop(name) { friends.delete(name); },
      wake() { if (now() - woke < 1500) return; woke = now(); for (const r of relays) r.wake(); },   // phones drop connections when you switch apps
      paths: () => relays.map(r => r.ready),     // which relays answered, for check.html
      close() { closed = true; clearInterval(clock); for (const r of relays) r.close(); }
    };
  }
  root.Net = { relays: RELAYS.map(u => u.split('/')[2].split(':')[0]), host: (v, seats, on) => Link('host', random(5), v, seats, on), join: (code, v, on) => Link('guest', code, v, 1, on), able: !!(root.WebSocket && root.Uint8Array),
    tidy: s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) };
})(self);
