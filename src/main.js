// Drawing, touch controls and the panels around the field.
{
  'use strict';
  const { Sim, AI, Art, Music, Net, Title } = self, { T, W, H, TYPES } = Sim, { box, BASE, TEAM } = Art;
  const $ = s => document.querySelector(s), WW = W * T, WH = H * T, DARK = '#2a1b2e';
  const stage = $('#stage'), view = $('#view'), g = view.getContext('2d'), mini = $('#mini'), mg = mini.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let S = null, mode = 'title', sel = new Set(), level = 1, dirty = true, clock = 0;
  let ME = 0;                                         // 0 plays blue from the south, 1 plays red from the north
  let link = null, duel = null;                       // the connection to a friend, and the match played over it
  const cam = { x: WW / 2, y: WH * 0.8, s: 0, to: null }, tips = { on: true, i: 0, at: 0, orders: 0, king: false };
  const store = { get(k) { try { return localStorage.getItem('rs-' + k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('rs-' + k) : localStorage.setItem('rs-' + k, v); } catch (e) {} } };

  // ---------------------------------------------------------------- icons
  const ICON = {
    coin: ['..kkkk..', '.kggggk.', 'kgGggggk', 'kgGgkggk', 'kgggkggk', 'kggggggk', '.kggggk.', '..kkkk..'],
    food: ['...kk...', '..kGgk..', '.kGgkgk.', '.kgkGgk.', '.kGgkgk.', '.kgkGgk.', '..kkbk..', '...kbk..'],
horse: ['..k.k...', '.kykyk..', '.kyyyyk.', 'kykyyyyk', 'kyyyyhyk', 'kyykyyhk', '.kkkyyyk', '..kyyyyk'],
    scroll: ['.kkkkkk.', 'kwwwwwwk', '.kwkkwk.', '.kwwwwk.', '.kwkkwk.', 'kwwwwwwk', '.kkkkkk.'],
    sword: ['......kk', '.....kMk', '....kMk.', '.k.kMk..', '.kkMk...', '..kkk...', '.kbk.k..', '.kk.....'],
    cold: ['...M....', '.M.M.M..', '..MMM...', 'MMMwMMM.', '..MMM...', '.M.M.M..', '...M....'],
    flag: ['.kk.....', '.kTTTTk.', '.kTLTTTk', '.kTTTTk.', '.kkkkk..', '.kk.....', '.kk.....', '.kk.....'],
    bars: ['.ww..ww.', '.ww..ww.', '.ww..ww.', '.ww..ww.', '.ww..ww.', '.ww..ww.', '.ww..ww.', '.ww..ww.']
  };
  const icon = {}; for (const k in ICON) { icon[k] = Art.canvas(8, 8); Art.paint(icon[k], ICON[k], Object.assign({}, BASE, TEAM[0]), 0, 0); }
  const flags = TEAM.map(t => { const c = Art.canvas(8, 8); Art.paint(c, ICON.flag, Object.assign({}, BASE, t), 0, 0); return c; });
  const src = {}, img = (k, s) => `<img alt="" width="${s || 20}" height="${s || 20}" style="image-rendering:pixelated" src="${src[k] || (src[k] = icon[k].toDataURL())}">`;
  const face = [{}, {}]; for (const s of [0, 1]) for (const k of ['king', 'spear', 'archer', 'knight']) { const c = Art.sprites[s][k][0][0]; face[s][k] = `<img alt="" style="image-rendering:pixelated;margin-bottom:6px" width="${c.width * 2}" height="${c.height * 2}" src="${c.toDataURL()}">`; }

  // --------------------------------------------------------------- camera
  let dpr = 1, seenW = 0, seenH = 0, vw = 0, vh = 0;                        // view size in map pixels
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; seenW = w; seenH = h;
    dpr = Math.min(3, devicePixelRatio || 1);
    if (!cam.s) cam.s = Math.max(1, Math.round((w > 900 ? 2 : 1.6) * dpr));
    cam.s = clamp(cam.s, Math.max(1, Math.round(0.95 * dpr)), Math.round(3.4 * dpr));
    vw = w * dpr / cam.s; vh = h * dpr / cam.s;
    const bw = Math.ceil(vw) + 2, bh = Math.ceil(vh) + 2;
    if (view.width !== bw || view.height !== bh) { view.width = bw; view.height = bh; }
    view.style.width = bw * cam.s / dpr + 'px'; view.style.height = bh * cam.s / dpr + 'px';
  }
  if (self.ResizeObserver) new ResizeObserver(size).observe(stage);
  addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 300));
  function frameCam(dt) {
    if (cam.to) { const k = 1 - Math.pow(0.002, dt); cam.x += (cam.to.x - cam.x) * k; cam.y += (cam.to.y - cam.y) * k; if (Math.hypot(cam.to.x - cam.x, cam.to.y - cam.y) < 2) cam.to = null; }
    cam.x = vw >= WW ? WW / 2 : clamp(cam.x, vw / 2, WW - vw / 2); cam.y = vh >= WH ? WH / 2 : clamp(cam.y, vh / 2, WH - vh / 2);
  }
  const toWorld = (px, py) => { const r = stage.getBoundingClientRect(); return { x: cam.x - vw / 2 + (px - r.left) * dpr / cam.s, y: cam.y - vh / 2 + (py - r.top) * dpr / cam.s }; };
  const go = p => { cam.to = { x: p.x, y: p.y }; };

  // -------------------------------------------------------------- effects
  let men = new Map(), fallen = [], shots = [], pings = [], puffs = [], flakes = [];
  let ground = null, fade = null;
  const GRID = { spear: [5, 8, 9], archer: [4, 9, 9], knight: [3, 17, 13], king: [1, 0, 0] };
  function slot(type, i, n) {
    const [c, w, h] = GRID[type], row = i / c | 0, rows = Math.ceil(n / c), inRow = Math.min(c, n - row * c);
    return [((i % c) - (inRow - 1) / 2) * w + (row % 2) * 2, (row - (rows - 1) / 2) * h];
  }
  function moveMen(dt) {
    const seen = new Set();
    for (const u of S.units) {
      seen.add(u.id);
      let m = men.get(u.id); const n = Sim.menOf(u);
      if (!m) men.set(u.id, m = { type: u.type, side: u.side, l: [] });
      while (m.l.length < n) { const [ox, oy] = slot(u.type, m.l.length, n); m.l.push({ x: u.x + ox, y: u.y + oy, cd: Math.random() * 1.4, face: u.face }); }
      while (m.l.length > n) drop(m, m.l.splice(Math.random() * m.l.length | 0, 1)[0]);
      const foe = u.fight ? Sim.entity(S, u.fight) : null, range = TYPES[u.type].range > 40;
      m.l.forEach((p, i) => {
        let [ox, oy] = slot(u.type, i, n), k = 7;
        if (foe && !range) {
          const dx = foe.x - u.x, dy = foe.y - u.y + (foe.type === 'keep' ? 14 : 0), d = Math.hypot(dx, dy) || 1, push = Math.min(11, d * 0.45) + Math.sin(clock * 9 + i * 2.1) * 2.6;
          ox = ox * 0.85 + dx / d * push; oy = oy * 0.85 + dy / d * push;
          if (Math.random() < dt * 0.9) { puffs.push({ x: p.x + dx / d * 6, y: p.y - 5, t: 0.18, c: '#fff6c9' }); near(u) && Music.play('clash'); }
        }
        const tx = u.x + ox, ty = u.y + oy, a = 1 - Math.exp(-k * dt), mx = (tx - p.x) * a, my = (ty - p.y) * a;
        p.x += mx; p.y += my; p.go = Math.hypot(mx, my) > dt * 6; p.face = foe ? (foe.x > p.x ? 1 : -1) : Math.abs(tx - p.x) > 2 && u.moving ? (tx > p.x ? 1 : -1) : u.face;
        if (foe && range && (p.cd -= dt) < 0) { p.cd = 1.3 + Math.random() * 0.7; shoot(p.x, p.y - 7, foe.x + (Math.random() - 0.5) * 18, foe.y - 4 + (Math.random() - 0.5) * 12); near(u) && Music.play('arrow'); }
      });
    }
    for (const [id, m] of men) if (!seen.has(id)) { m.l.forEach(p => drop(m, p)); men.delete(id); }
    for (const k of S.keeps) if (k.aim && Math.random() < dt * 9) { const u = Sim.entity(S, k.aim); if (u) { shoot(k.x + (Math.random() - 0.5) * 44, k.y - 34, u.x + (Math.random() - 0.5) * 16, u.y - 4); near(k) && Music.play('arrow'); } }
    for (const l of [fallen, shots, pings, puffs]) { for (const o of l) o.t -= dt; for (let i = l.length; i--;) if (l[i].t <= 0) l.splice(i, 1); }
  }
  const near = u => Math.abs(u.x - cam.x) < vw / 2 + 20 && Math.abs(u.y - cam.y) < vh / 2 + 20;
  function drop(m, p) { if (fallen.length < 90) fallen.push({ x: p.x + (Math.random() - 0.5) * 9, y: p.y + (Math.random() - 0.5) * 12, side: m.side, horse: m.type === 'knight' || m.type === 'king', t: 9 }); }
  function shoot(x, y, tx, ty) { if (shots.length < 160) { const d = 0.25 + Math.hypot(tx - x, ty - y) / 260; shots.push({ x, y, tx, ty, d, t: d }); } }

  // -------------------------------------------------------------- drawing
  const pendingCache = { t: -1, m: null };
  function pending() {                                // squads still waiting for an order
    if (pendingCache.t === clock) return pendingCache.m;
    const m = new Map();
    for (const r of S.riders) if (r.side === ME && !r.back) for (const id of r.stops) m.set(id, r.order);
    for (const q of S.sides[ME].queue) for (const id of q.ids) m.set(id, q.order);
    pendingCache.t = clock; return pendingCache.m = m;
  }
  function dots(x0, y0, x1, y1, col, off, gap) {
    const d = Math.hypot(x1 - x0, y1 - y0); g.fillStyle = col;
    for (let i = gap - off % gap; i < d; i += gap) g.fillRect(x0 + (x1 - x0) * i / d | 0, y0 + (y1 - y0) * i / d | 0, 2, 2);
  }
  function route(from, path, col, gap, moving) { let p = from; for (const q of path) { dots(p.x, p.y, q.x, q.y, col, moving ? clock * 18 : 0, gap); p = q; } return p; }
  const goalOf = (o, id) => o.kind === 'go' ? o.slots && o.slots[id] || o : o.kind === 'attack' ? Sim.entity(S, o.tid) : o.kind === 'back' ? S.keeps[ME] : Sim.kingOf(S, ME);

  function draw(dt) {
    const q = Sim.seasonAt(S.t), key = Math.min(q, 3) + S.river;
    if (!ground || ground.key !== key) { const c = Art.land(q, S.river); if (ground) fade = { c: ground.c, t: 0 }; ground = { key, c }; dirty = true; }
    const ox = cam.x - vw / 2, oy = cam.y - vh / 2, ix = Math.floor(ox), iy = Math.floor(oy);
    view.style.transform = `translate(${-(ox - ix) * cam.s / dpr}px,${-(oy - iy) * cam.s / dpr}px)`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = DARK; g.fillRect(0, 0, view.width, view.height);
    g.translate(-ix, -iy);
    const x0 = Math.max(0, ix), y0 = Math.max(0, iy), x1 = Math.min(WW, ix + view.width), y1 = Math.min(WH, iy + view.height);
    g.drawImage(ground.c, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    if (fade) {
      fade.t += dt / 2.4;
      for (let y = y0 >> 4; y < y1 / 16; y++) for (let x = x0 >> 4; x < x1 / 16; x++) if (Sim.hash(x * 7, y * 3) > fade.t) g.drawImage(fade.c, x * 16, y * 16, 16, 16, x * 16, y * 16, 16, 16);
      if (fade.t > 1) fade = null;
    }
    const onSnow = q === 3, sees = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    if (S.river !== 'ice') {                          // glints drifting downstream
      g.fillStyle = 'rgba(225,242,250,.75)';
      for (let i = 0; i < 46; i++) { const x = (Sim.hash(i, 5) * WW + clock * (S.river === 'flood' ? 17 : 8)) % WW; if (x > 270 && x < 306) continue; g.fillRect(x | 0, (Sim.riverY(x / T - 0.5) + 0.5 + (Sim.hash(i, 8) - 0.5) * 2.3) * T | 0, 3 + i % 3, 1); }
    } else if (S.t > Sim.THAW - 30) {                 // cracks spread before the thaw
      const k = (S.t - Sim.THAW + 30) / 30; g.fillStyle = '#2d6ba2';
      for (let i = 0; i < 260 * k; i++) { const x = Sim.hash(i, 15) * WW; if (x > 270 && x < 306) continue; const y = (Sim.riverY(x / T - 0.5) + 0.5 + (Sim.hash(i, 18) - 0.5) * 3) * T; g.fillRect(x | 0, y | 0, 4 + i % 7, 1 + i % 2); }
    }
    const king = Sim.kingOf(S, ME), picked = sel.size > 0;
    if (king) {                                       // the ring in which orders are instant
      const a0 = calm ? 0 : clock * 0.03;
      ring(king.x, king.y, Sim.COMMAND, onSnow ? '#274a9c' : '#fff6cf', picked ? 1 : 0.7, picked ? 3 : 2, a0, 10);
    }
    for (const v of S.villages) ring(v.x, v.y, 44, v.owner < 0 ? '#e9e2d6' : TEAM[v.owner].T, 0.75, 2, 0, 6);
    for (const id of sel) { const u = Sim.entity(S, id); if (u && u.path.length) { const e = route(u, u.path, '#fff', 7); g.drawImage(flags[ME], e.x - 2 | 0, e.y - 8 | 0); } }
    for (const r of S.riders) if (r.side === ME && !r.back) {
      let p = route(r, r.path, BASE.g, 6, true);
      for (const id of r.stops.slice(1)) { const u = Sim.entity(S, id); if (u) { dots(p.x, p.y, u.x, u.y, BASE.g, 0, 8); p = u; } }
    }
    for (const [id, o] of pending()) { const e = goalOf(o, id), u = Sim.entity(S, id); if (e && u) { dots(u.x, u.y, e.x, e.y, 'rgba(255,255,255,.6)', 0, 9); g.drawImage(flags[ME], e.x - 2 | 0, e.y - 8 | 0); } }
    for (const f of fallen) { if (!sees(f.x, f.y, 10)) continue; g.globalAlpha = Math.min(1, f.t / 3); const t = TEAM[f.side], w = f.horse ? 13 : 8; box(g, f.x - w / 2 | 0, f.y - 2 | 0, w, 4, DARK); box(g, (f.x - w / 2 | 0) + 1, f.y - 1 | 0, w - 2, 2, f.horse ? '#6b5a58' : t.t); box(g, (f.x + w / 2 | 0) - 2, f.y - 1 | 0, 2, 2, BASE.s); g.globalAlpha = 1; }

    // Everything that stands upright, back to front.
    const list = [];
    for (const p of Art.props) if (sees(p.x, p.y, 30)) list.push({ y: p.y, p });
    for (const k of S.keeps) if (sees(k.x, k.y, 90)) list.push({ y: k.y + 8, k });
    for (const v of S.villages) if (sees(v.x, v.y, 80)) { list.push({ y: v.y - 22, v }); list.push({ y: v.y + 1, f: v }); }
    for (const u of S.units) { const m = men.get(u.id); if (m && sees(u.x, u.y, 40)) for (const o of m.l) list.push({ y: o.y, o, u }); }
    for (const r of S.riders) if (sees(r.x, r.y, 20)) list.push({ y: r.y, r });
    list.sort((a, b) => a.y - b.y);
    for (const u of S.units) if (sel.has(u.id)) { const w = u.type === 'king' ? 13 : u.type === 'knight' ? 30 : 25, h = w * 0.62; g.fillStyle = BASE.g; for (let i = 0; i < 48; i++) g.fillRect(u.x + Math.cos(i / 48 * 6.283) * w | 0, u.y + Math.sin(i / 48 * 6.283) * h | 0, 2, 2); }
    const beat = Math.floor(clock * 7);
    for (const e of list) {
      if (e.p) { const s = Art.trees[q][e.p.v]; g.drawImage(s, e.p.x - 12, e.p.y - 28); }
      else if (e.k) { const k = e.k, sh = k.hit ? (beat % 2) : 0; g.drawImage(Art.keeps[k.side][onSnow ? 1 : 0], k.x - 36 + sh | 0, k.y - 60 | 0); if (k.hp < k.max) meter(k.x - 26, k.y - 66, 52, k.hp / k.max, k.side); }
      else if (e.v) { const v = e.v; for (const [dx, dy, t] of [[-24, 0, v.i % 2], [0, -5, 1 - v.i % 2], [22, 1, v.i % 2]]) g.drawImage(Art.cottages[t][onSnow ? 1 : 0], v.x + dx - 10 | 0, v.y - 38 + dy | 0); }
      else if (e.f) flag(e.f, beat);
      else if (e.r) { const r = e.r, s = Art.sprites[r.side].rider[beat % 2][r.face > 0 ? 0 : 1]; box(g, r.x - 7 | 0, r.y - 1 | 0, 14, 2, 'rgba(42,27,46,.3)'); g.drawImage(s, r.x - 11 | 0, r.y - 18 - beat % 2 | 0); if (!r.back) g.drawImage(icon.scroll, r.x - 4 | 0, r.y - 29 | 0); }
      else { const o = e.o, u = e.u, s = Art.sprites[u.side][u.type][o.go ? (beat + (o.x | 0)) % 2 : 0][o.face > 0 ? 0 : 1], big = s.width > 12; box(g, o.x - (big ? 7 : 4) | 0, o.y - 1 | 0, big ? 14 : 8, 2, 'rgba(42,27,46,.3)'); g.drawImage(s, o.x - s.width / 2 | 0, o.y - s.height + 1 | 0); }
    }
    for (const u of S.units) if (sees(u.x, u.y, 40)) {
      const y = u.y - (u.type === 'king' ? 27 : u.type === 'knight' ? 31 : 28);
      if (u.type !== 'king' || u.hp < u.max) meter(u.x - 11, y, 22, u.hp / u.max, u.side);
      const mark = u.side === ME && pending().has(u.id) ? 'scroll' : u.cold || S.sides[u.side].hungry && u.type !== 'king' ? 'cold' : null;
      if (mark) { const b = Math.sin(clock * 5) > 0 ? 1 : 0; if (mark === 'cold') box(g, u.x - 5 | 0, y - 11 + b | 0, 9, 9, '#3d5f9c'); g.drawImage(icon[mark], u.x - 4 | 0, y - 10 + b | 0); }
    }
    g.fillStyle = DARK;
    for (const a of shots) { const k = 1 - a.t / a.d, x = a.x + (a.tx - a.x) * k, y = a.y + (a.ty - a.y) * k - Math.sin(k * 3.14) * 16; g.fillStyle = DARK; g.fillRect(x | 0, y | 0, 4, 1); g.fillStyle = '#f2efe6'; g.fillRect(x + (a.tx > a.x ? 4 : -1) | 0, y | 0, 1, 1); }
    for (const p of puffs) { g.fillStyle = p.c; const s = p.t > 0.09 ? 3 : 2; g.fillRect(p.x | 0, p.y | 0, s, s); }
    for (const p of pings) { const r = 5 + (0.6 - p.t) * 22; g.fillStyle = p.c; for (let i = 0; i < 16; i++) g.fillRect(p.x + Math.cos(i * 0.393) * r | 0, p.y + Math.sin(i * 0.393) * r * 0.7 | 0, 2, 2); }
    weather(q, ix, iy, dt);
  }
  function ring(x, y, r, col, alpha, size, turn, dash) {  // a dashed circle, one pixel step at a time
    const n = Math.round(r * 6.2832 / dash) * dash; g.globalAlpha = alpha * 0.5; g.fillStyle = DARK;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) if (i % dash < dash * 0.6) { const a = turn + i / n * 6.2832; g.fillRect(x + Math.cos(a) * r | 0, (y + Math.sin(a) * r | 0) + 1 - pass, size, size); }
      g.globalAlpha = alpha; g.fillStyle = col;
    }
    g.globalAlpha = 1;
  }
  function meter(x, y, w, k, side) { x |= 0; y |= 0; box(g, x, y, w, 4, DARK); box(g, x + 1, y + 1, Math.max(1, (w - 2) * k | 0), 2, side ? '#ff7a63' : '#7fb0ff'); }
  function flag(v, beat) {
    const x = v.x | 0, y = v.y | 0, t = v.owner < 0 ? { T: '#cfc8bd', t: '#a39c96', L: '#f2efe6' } : TEAM[v.owner], w = beat % 2;
    box(g, x - 3, y - 1, 7, 2, 'rgba(42,27,46,.3)'); box(g, x - 1, y - 27, 3, 28, DARK); box(g, x, y - 26, 1, 26, '#b98a55');
    box(g, x + 1, y - 27, 14, 10, DARK); box(g, x + 2, y - 26, 12, 8, t.T); box(g, x + 2, y - 26, 12, 2, t.L); box(g, x + 5 + w * 3, y - 24, 2, 6, t.t); box(g, x + 14, y - 25 + w, 1, 6, DARK);
    if (v.take > 0.01) { const c = v.taker < 0 ? 0 : v.taker; box(g, x - 13, y + 5, 28, 5, DARK); box(g, x - 12, y + 6, 26 * v.take | 0, 3, TEAM[c].L); }
  }
  function weather(q, ix, iy, dt) {
    if (calm) return;
    const n = [14, 0, 26, 90][q], c = [['#f9cbd8', '#fff'], [], ['#e0702f', '#c3472f', '#edb03f'], ['#fff']][q], w = view.width, h = view.height;
    while (flakes.length < n) flakes.push({ x: Math.random() * w, y: Math.random() * h, v: 0.5 + Math.random() });
    flakes.length = Math.min(flakes.length, n);
    flakes.forEach((f, i) => { f.y += dt * (q === 3 ? 26 : 14) * f.v; f.x += dt * (Math.sin(clock + i) * 9 - 7); g.fillStyle = c[i % c.length]; const s = q === 3 && i % 3 ? 1 : 2; g.fillRect(ix + ((f.x - ix) % w + w) % w | 0, iy + ((f.y - iy) % h + h) % h | 0, s, s === 2 && q !== 3 ? 1 : s); });
  }
  let miniLand = null;
  function drawMini() {
    if (!ground) return;
    if (!miniLand || miniLand.key !== ground.key) { const c = Art.canvas(108, 180); const m = c.getContext('2d'); m.drawImage(ground.c, 0, 0, 108, 180); miniLand = { key: ground.key, c }; }
    const k = 108 / WW; mg.drawImage(miniLand.c, 0, 0);
    const dot = (o, s, c) => { mg.fillStyle = DARK; mg.fillRect(o.x * k - s / 2 - 1, o.y * k - s / 2 - 1, s + 2, s + 2); mg.fillStyle = c; mg.fillRect(o.x * k - s / 2, o.y * k - s / 2, s, s); };
    for (const v of S.villages) { mg.fillStyle = DARK; mg.fillRect(v.x * k - 6, v.y * k - 6, 12, 12); mg.fillStyle = v.owner < 0 ? '#e9e2d6' : TEAM[v.owner].T; mg.fillRect(v.x * k - 4.5, v.y * k - 4.5, 9, 9); }
    for (const p of S.keeps) dot(p, 11, TEAM[p.side].t);
    for (const u of S.units) dot(u, u.type === 'king' ? 6 : 5, u.type === 'king' ? BASE.G : TEAM[u.side].L);
    for (const r of S.riders) { mg.fillStyle = r.side ? '#ffb3a3' : '#fff'; mg.fillRect(r.x * k - 1.5, r.y * k - 1.5, 3, 3); }
    mg.strokeStyle = '#fff'; mg.lineWidth = 2; mg.strokeRect((cam.x - vw / 2) * k, (cam.y - vh / 2) * k, vw * k, vh * k);
  }

  // ---------------------------------------------------------------- input
  const ptr = new Map(); let drag = null, lastTap = { t: 0 };
  const down = e => {
    if (e.target !== view || mode !== 'play' && mode !== 'look') return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    cam.to = null;
    if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
    else { const [a, b] = [...ptr.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), s: cam.s, moved: true }; }
  };
  const move = e => {
    const p = ptr.get(e.pointerId); if (!p || !drag) return; p.x = e.clientX; p.y = e.clientY;
    if (drag.pinch && ptr.size > 1) { const [a, b] = [...ptr.values()]; cam.s = Math.round(drag.s * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch); size(); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 9) drag.moved = true;
    if (drag.moved && drag.cx != null) { cam.x = drag.cx - dx * dpr / cam.s; cam.y = drag.cy - dy * dpr / cam.s; frameCam(0); }
  };
  const lift = (e, tap) => {
    if (!ptr.delete(e.pointerId)) return;
    if (tap && drag && !drag.moved && mode === 'play') tapped(toWorld(e.clientX, e.clientY));
    if (ptr.size === 1) { const a = [...ptr.values()][0]; drag = { x: a.x, y: a.y, cx: cam.x, cy: cam.y, moved: true }; } else if (!ptr.size) drag = null;
  };
  stage.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'title') return; cam.s += e.deltaY < 0 ? 1 : -1; size(); }, { passive: false });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
  const jump = e => { const r = mini.getBoundingClientRect(); cam.to = null; cam.x = (e.clientX - r.left) / r.width * WW; cam.y = (e.clientY - r.top) / r.height * WH; };
  if (self.PointerEvent) {
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', e => lift(e, true)); stage.addEventListener('pointercancel', e => lift(e, false));
    mini.addEventListener('pointerdown', e => { e.stopPropagation(); try { mini.setPointerCapture(e.pointerId); } catch (_) {} jump(e); });
    mini.addEventListener('pointermove', e => { if (e.buttons) jump(e); });
  } else {                                            // iOS 12 and older have touch events only
    const each = f => e => { e.preventDefault(); for (const t of [...e.changedTouches]) f({ pointerId: t.identifier, clientX: t.clientX, clientY: t.clientY, target: view }); };
    view.addEventListener('touchstart', each(down), { passive: false }); view.addEventListener('touchmove', each(move), { passive: false });
    view.addEventListener('touchend', each(t => lift(t, true)), { passive: false }); view.addEventListener('touchcancel', each(t => lift(t, false)), { passive: false });
    for (const k of ['touchstart', 'touchmove']) mini.addEventListener(k, each(jump), { passive: false });
  }
  addEventListener('keydown', e => {
    if (mode !== 'play' && mode !== 'menu') return;
    if (e.key === ' ' || e.key === 'p') { e.preventDefault(); pause(mode === 'play'); }
    if (e.key === 'Escape') { sel.clear(); dirty = true; }
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (d) { e.preventDefault(); cam.to = null; cam.x += d[0] * 40; cam.y += d[1] * 40; }
  });

  const pick = (list, p, r) => { let b = null, bd = r; for (const u of list) { const d = Math.hypot(u.x - p.x, u.y - 6 - p.y); if (d < bd) { bd = d; b = u; } } return b; };
  function tapped(p) {
    const r = Math.max(22, 26 * dpr / cam.s), own = pick(S.units.filter(u => u.side === ME), p, r), foe = pick(S.units.filter(u => u.side !== ME), p, r);
    const inKeep = k => Math.abs(p.x - k.x) < 36 && p.y > k.y - 60 && p.y < k.y + 16;
    if (sel.size) {
      if (foe && !(own && Math.hypot(own.x - p.x, own.y - p.y) < Math.hypot(foe.x - p.x, foe.y - p.y))) return order({ kind: 'attack', tid: foe.id }, foe);
      const theirs = S.keeps[1 - ME]; if (inKeep(theirs)) return order({ kind: 'attack', tid: theirs.id }, theirs);
      if (!own && inKeep(S.keeps[ME])) return order({ kind: 'back' }, S.keeps[ME]);
    }
    const now = performance.now();
    if (own) {
      if (own.type !== 'king' && lastTap.id === own.id && now - lastTap.t < 380) { sel = new Set(Sim.squadsOf(S, ME).filter(u => Sim.dist(u, own) < 115).map(u => u.id)); }
      else if (sel.size === 1 && sel.has(own.id)) sel.clear(); else sel = new Set([own.id]);
      lastTap = { id: own.id, t: now }; dirty = true; Music.play('pick'); return;
    }
    if (!sel.size) return;
    const v = S.villages.find(v => Math.hypot(v.x - p.x, v.y - 10 - p.y) < 28);
    order({ kind: 'go', x: v ? v.x : clamp(p.x, 20, WW - 20), y: v ? v.y + 8 : clamp(p.y, 20, WH - 20) }, v || p);
  }
  function order(o, at) {
    const king = Sim.kingOf(S, ME), ids = [...sel]; if (!king) return;
    if (duel && ME && !tell({ k: 'o', ids, o })) return say('Waiting for the connection. The order was not sent.', 'bad');
    const r = Sim.issue(S, ME, ids, o); if (!r.near && !r.far) return;
    if (at) pings.push({ x: at.x, y: at.y, t: 0.6, c: o.kind === 'attack' ? '#ff8a72' : '#fff' });
    if (r.queued) say('No rider is free. The order waits for the next one.', '', king); else if (r.far) Music.play('rider');
    Music.play('order'); if (ids.some(i => i !== king.id)) tips.orders++; else tips.king = true;
    sel.clear(); dirty = true;
  }

  // --------------------------------------------------------------- panels
  function say(text, kind, at) {
    const n = $('#news'), b = document.createElement('button'); b.textContent = text; b.className = kind || '';
    b.onclick = () => { if (at) go(at); b.remove(); }; n.prepend(b); while (n.children.length > 3) n.lastChild.remove(); setTimeout(() => b.remove(), 6500);
  }
  let bannerT = 0;
  function banner(a, b) { const n = $('#banner'); n.children[0].textContent = a; n.children[1].textContent = b; n.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => n.classList.remove('on'), 3400); }
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  const sign = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1);
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
  function hud() {
    const p = S.sides[ME], i = Sim.income(S, ME), t = S.t, q = Sim.seasonAt(t);
    put($('#gold'), img('coin') + (p.gold | 0)); put($('#food'), img('food') + (p.food | 0) + `<small class="${i.food < 0 ? 'bad' : ''}">${sign(i.food)}</small>`);
    put($('#horses'), img('horse') + `${p.free | 0}<small>/${Sim.RIDERS}</small>`);
    $('#hand').style.left = $('#past').style.width = t / Sim.YEAR * 100 + '%';
    const [txt, at] = q === 0 ? ['River in flood, bridge only. Fords open in', Sim.SEASON] : q === 1 ? ['Roads are fast, fords are open. Harvest in', Sim.SEASON * 2] : q === 2 ? ['Harvest time, fill your stores. Winter in', Sim.SEASON * 3]
      : t < Sim.FREEZE ? ['The river freezes in', Sim.FREEZE] : t < Sim.THAW ? ['Frozen river, cross anywhere. Ice breaks in', Sim.THAW] : ['Most villages wins. The year ends in', Sim.YEAR];
    put($('#when'), `${txt} <b>${mmss(at - t)}</b>`); $('#when').className = q === 3 && at - t < 45 ? 'warn' : '';
    const us = [Sim.kingOf(S, ME), ...Sim.squadsOf(S, ME)].filter(Boolean), wait = pending();
    const key = us.map(u => u.id + (sel.has(u.id) ? 's' : '')).join();
    if (dirty || $('#chips')._k !== key) {
      $('#chips')._k = key;
      $('#chips').innerHTML = us.map(u => `<button data-id="${u.id | 0}" class="${sel.has(u.id) ? 'on' : ''}" aria-label="${TYPES[u.type].name}">${face[ME][u.type]}<span class="mark"></span><span class="bar"><i></i></span></button>`).join('') + (us.length > 2 ? '<button data-id="all">All</button>' : '');
    }
    us.forEach((u, n) => { const b = $('#chips').children[n]; b.querySelector('i').style.width = u.hp / u.max * 100 + '%'; put(b.querySelector('.mark'), wait.has(u.id) ? img('scroll', 16) : u.fight ? img('sword', 16) : u.cold ? img('cold', 16) : ''); });
    acts(p); dirty = false; tip();
  }
  function acts(p) {
    const us = [...sel].map(i => Sim.entity(S, i)).filter(Boolean), king = Sim.kingOf(S, ME) || S.keeps[ME]; let line, h;
    if (us.length) {
      const only = us.length === 1 ? us[0] : null, far = us.filter(u => u !== king && Sim.dist(u, king) > Sim.COMMAND);
      const name = only ? (only === king ? 'The king' : `${TYPES[only.type].name}, ${Sim.menOf(only)} ${Sim.menOf(only) === 1 ? 'man' : 'men'}`) : us.length + ' squads';
      line = only === king ? 'The king: tap where he should ride. Keep him safe.' : far.length ? `${name}: a rider needs about ${Math.max(1, Math.round((Math.min(...far.map(u => Sim.dist(u, king))) * 1.1 - 30) / Sim.RIDER_SPEED))} s to reach them` : `${name}: close to the king, will obey at once`;
      h = `<button data-a="${only === king ? 'find' : 'join'}">${only === king ? 'Find him' : 'Come to me'}<small>${only === king ? 'Centre the view' : 'Without fighting'}</small></button><button data-a="back">Fall back<small>To the keep</small></button><button data-a="none">Cancel<small>Deselect</small></button>`;
    } else {
      const n = Sim.squadsOf(S, ME).length, cap = Sim.capOf(S, ME);
      line = n >= cap ? `${n} of ${cap} squads. Take villages to lead more.` : `Raise a squad at your keep (${n} of ${cap})`;
      h = ['spear', 'archer', 'knight'].map(k => { const d = TYPES[k]; return `<button data-t="${k}" class="${p.gold < d.cost || p.food < d.food || n >= cap ? 'no' : ''}">${d.name}<small>${img('coin', 16)}${d.cost}<span>${img('food', 16)}</span>${d.food}</small></button>`; }).join('');
    }
    put($('#line'), line); put($('#acts'), h);
  }
  $('#chips').onclick = e => {
    const b = e.target.closest('button'); if (!b || mode !== 'play') return; const id = b.dataset.id;
    if (id === 'all') { const all = Sim.squadsOf(S, ME).map(u => u.id); sel = sel.size === all.length ? new Set() : new Set(all); }
    else { const n = +id, u = Sim.entity(S, n), king = u.type === 'king'; if (sel.has(n)) sel.delete(n); else { for (const i of [...sel]) if (king || Sim.entity(S, i).type === 'king') sel.delete(i); sel.add(n); if (!near(u)) go(u); } }
    dirty = true; Music.play('pick'); hud();
  };
  $('#acts').onclick = e => {
    const b = e.target.closest('button'); if (!b || mode !== 'play') return;
    if (b.dataset.t) {
      const guest = duel && ME, r = guest ? Sim.whyNot(S, ME, b.dataset.t) || (tell({ k: 't', t: b.dataset.t }) ? null : 'link') : Sim.train(S, ME, b.dataset.t);
      if (r === 'link') say('Waiting for the connection. Try again in a moment.', 'bad'); else if (r === 'gold') say('Not enough gold yet.'); else if (r === 'food') say('Not enough food to raise a squad.'); else if (r === 'cap') say('Take another village before you raise more squads.'); else Music.play('train');
    } else if (b.dataset.a === 'none') { sel.clear(); dirty = true; } else if (b.dataset.a === 'find') go(Sim.kingOf(S, ME) || S.keeps[ME]); else order({ kind: b.dataset.a }, null);
    hud();
  };

  const TIPS = [
    [() => `Tap a squad of spearmen, then tap the village of ${ME ? 'Westerly to the south-west' : 'Oakham to the north-east'}. Holding it brings food and gold.`, () => tips.orders > 0],
    ['Raise another squad below. Every village you hold lets you lead one more.', () => S.sides[ME].stat.trained > 0],
    ['Inside the king’s ring, troops obey at once. Send an order to a squad outside it and watch your rider go.', () => S.sides[ME].stat.sent > 0],
    ['Tap the king, then the ground, to move him up. A shorter ride means faster orders, but if he falls you lose.', () => tips.king],
    ['Now take the villages, watch the year bar, and be off the river before the ice breaks.', () => clock - tips.at > 14]
  ];
  function tip() {
    const el = $('#tip'); if (!tips.on || tips.i >= TIPS.length || S.over) { el.hidden = true; return; }
    while (tips.i < TIPS.length && TIPS[tips.i][1]()) { tips.i++; tips.at = clock; if (tips.i >= TIPS.length) { tips.on = false; store.set('tips', 'done'); el.hidden = true; return; } }
    const text = TIPS[tips.i][0], t = typeof text === 'function' ? text() : text;
    el.hidden = false; if (el.firstChild.textContent !== t) el.firstChild.textContent = t;
  }
  $('#tip button').onclick = () => { tips.on = false; store.set('tips', 'done'); $('#tip').hidden = true; };

  // --------------------------------------------------------------- events
  let warned = {}, alarmAt = -99;
  function news() {
    for (const e of S.events) {
      const mine = e.side === ME, vis = () => near(e);
      if (e.e === 'season') { Music.season(e.q); Music.play('season'); banner(Sim.SEASONS[e.q], ['', 'The fords are open and the roads are fast', 'The harvest begins. Villages now give the most food', 'No more food will grow, and the river will soon freeze'][e.q]); }
      else if (e.e === 'river' && e.river === 'ice') { Music.play('crack'); banner('The river is frozen', 'Armies can cross anywhere'); }
      else if (e.e === 'river' && e.river === 'flood') { Music.play('crack'); banner('The ice breaks', 'Only the bridge is left. Most villages wins'); }
      else if (e.e === 'drown') { for (let i = 0; i < 12; i++) puffs.push({ x: e.x + (Math.random() - 0.5) * 34, y: e.y + (Math.random() - 0.5) * 24, t: 0.5 + Math.random() * 0.6, c: '#dff2f9' }); if (mine) say('Men lost under the ice.', 'bad', e); }
      else if (e.e === 'village') { const v = S.villages[e.i]; if (mine) { say(`${v.name} is yours.`, 'good', v); Music.play('village'); } else if (e.old === ME) { say(`${v.name} has fallen.`, 'bad', v); Music.play('alarm'); } }
      else if (e.e === 'riderLost') { const u = mine && e.ids.length && Sim.entity(S, e.ids[0]); if (mine) { say(u ? `Rider cut down. Your ${TYPES[u.type].name.toLowerCase()} never got the order.` : 'Rider cut down on his way back.', 'bad', e); Music.play('lost'); } else { say('You cut down an enemy rider.', 'good', e); Music.play('cut'); } fallen.push({ x: e.x, y: e.y, side: e.side, horse: true, t: 9 }); }
      else if (e.e === 'deliver' && mine) { pings.push({ x: e.x, y: e.y, t: 0.6, c: BASE.G }); Music.play('deliver'); }
      else if (e.e === 'hungry' && mine) { say('Your stores are empty. Men are starving.', 'bad'); Music.play('alarm'); }
      else if (e.e === 'dead' && mine) say(`You lost a squad of ${TYPES[e.type].name.toLowerCase()}.`, 'bad', e);
      else if (e.e === 'over') finish(e);
    }
    S.events.length = 0;
    if (S.over) return;
    const once = (k, at, f) => { if (S.t > at && S.t < at + 5 && !warned[k]) { warned[k] = 1; f(); } };
    once('ice', Sim.THAW - 30, () => { say('The ice breaks in 30 seconds. Get off the river!', 'bad'); Music.play('alarm'); });
    once('ice2', Sim.THAW - 10, () => { say('10 seconds until the ice breaks!', 'bad'); Music.play('alarm'); });
    if (S.t - alarmAt > 22) {
      const at = S.keeps[ME].hit ? S.keeps[ME] : S.villages.find(v => v.owner === ME && v.taker === 1 - ME && v.take > 0.05), k = Sim.kingOf(S, ME);
      if (k && k.hp < k.max * 0.45 && !k._w) { alarmAt = S.t; say('Your king is badly hurt!', 'bad', k); Music.play('alarm'); }
      else if (at) { alarmAt = S.t; say(at.name ? `${at.name} is under attack.` : 'Your keep is under attack!', 'bad', at); Music.play('alarm'); }
    }
  }
  function finish(e) {
    const won = e.winner === ME, a = S.sides[ME].stat, b = S.sides[1 - ME].stat; mode = 'look'; sel.clear(); if (!duel) store.set('save', null); $('#menu').hidden = true; $('#tip').hidden = true;
    Music.play(won ? 'win' : 'lose');
    const why = { king: won ? 'The rival king is dead.' : 'Your king has fallen.', keep: won ? 'The rival keep lies in ruins.' : 'Your keep lies in ruins.', villages: won ? 'The year is over and more villages fly your flag.' : 'The year is over and the rival holds more villages.', army: won ? 'Villages were even at the year’s end, but your army is stronger.' : 'Villages were even at the year’s end, but the rival’s army is stronger.', left: won ? 'Your friend has left the field.' : 'You left the field.' }[e.why];
    const n = $('#end'); n.querySelector('h2').textContent = won ? 'Victory' : 'Defeat'; n.querySelector('p').textContent = why;
    const row = (k, x, y) => `<dt>${k}</dt><dd>${x}</dd><dd>${y}</dd>`;
    n.querySelector('dl').innerHTML = row('', 'You', 'Rival') + row('Villages held', Sim.owned(S, ME), Sim.owned(S, 1 - ME)) + row('Squads raised', a.trained, b.trained) + row('Squads lost', a.lost, b.lost) + row('Riders sent', a.sent, b.sent) + row('Riders cut down', a.ridersLost, b.ridersLost) + row('Time', mmss(S.t), '');
    setTimeout(() => { if (mode === 'look') n.hidden = false; }, 1600);
    $('#again').textContent = duel ? 'Play your friend again' : 'Play another year'; $('#again').disabled = false; $('#leave').hidden = !duel;
  }

  // ----------------------------------------------------------------- flow
  function begin(state, fresh) {
    if (!duel) ME = 0;
    S = state || Sim.newMatch({ level }); mode = 'play'; sel.clear(); men = new Map(); fallen = []; shots = []; pings = []; puffs = []; ground = fade = null; warned = {}; alarmAt = S.t; dirty = true;
    Object.assign(tips, { on: store.get('tips') !== 'done' && (!state || !!fresh), i: 0, at: clock, orders: 0, king: false });
    for (const k of ['#title', '#menu', '#end', '#friend']) $(k).hidden = true; $('#mhead').textContent = duel ? 'Menu' : 'Paused'; $('#mnote').hidden = !duel; $('#news').innerHTML = '';
    cam.s = 0; size(); const k = Sim.kingOf(S, ME); cam.x = k.x; cam.y = k.y + (tips.on ? Math.min(50, vh * 0.16) + (ME ? 20 : 0) : ME ? 30 : -30); cam.to = null; Music.start(); Music.season(Sim.seasonAt(S.t));
    if (!state || fresh) banner(duel ? (ME ? 'You are red' : 'You are blue') : 'Spring', 'The river is in flood. Only the bridge crosses it'); hud(); size();
  }
  const pack = () => S && !duel && !S.over && mode !== 'title' ? JSON.stringify(S) : null;
  function unpack(s) { try { const o = JSON.parse(s); return o && o.v === 1 && !o.over ? o : null; } catch (e) { return null; } }
  function pause(yes) { if (yes && mode === 'play') { mode = 'menu'; $('#menu').hidden = false; keep(); } else if (!yes && mode === 'menu') { mode = 'play'; $('#menu').hidden = true; Music.start(); } }
  function keep() { const s = pack(); if (s) store.set('save', s); }
  function toTitle() { hangUp(); mode = 'title'; S = null; ME = 0; for (const k of ['#menu', '#end', '#friend']) $(k).hidden = true; $('#title').hidden = false; $('#resume').hidden = !unpack(store.get('save')); }
  const seg = () => [...$('#level').children].forEach((b, i) => b.setAttribute('aria-pressed', i === level));
  [...$('#level').children].forEach((b, i) => b.onclick = () => { level = i; store.set('level', i); seg(); });
  $('#start').onclick = () => { store.set('save', null); begin(); };
  $('#resume').onclick = () => { const s = unpack(store.get('save')); s ? begin(s) : toTitle(); };
  $('#pause').innerHTML = img('bars', 24); $('#pause').onclick = () => mode === 'look' ? $('#end').hidden = false : pause(true); $('#back').onclick = () => pause(false);
  $('#quit').onclick = () => { if (duel) { const l = link; for (const t of [0, 200, 500]) setTimeout(() => l && l.send({ k: 'quit' }), t); link = null; setTimeout(() => l && l.close(), 900); } else store.set('save', null); toTitle(); };
  $('#again').onclick = () => duel ? again() : toTitle(); $('#leave').onclick = () => $('#quit').onclick(); $('#look').onclick = () => { $('#end').hidden = true; };
  const labels = () => { $('#tmusic').textContent = 'Music ' + (Music.on.music ? 'on' : 'off'); $('#tsound').textContent = 'Sounds ' + (Music.on.sound ? 'on' : 'off'); };
  for (const k of ['music', 'sound']) { if (store.get(k) === '0') Music.set(k, false); $('#t' + k).onclick = () => { Music.set(k, !Music.on[k]); store.set(k, Music.on[k] ? '1' : '0'); labels(); }; }
  document.addEventListener('visibilitychange', () => {
    if (link && !document.hidden) link.wake();
    if (duel) { tell({ k: 'hold', on: document.hidden }); duel.heard = performance.now(); } else if (document.hidden) pause(true);
    Music.sleep(document.hidden);
  });
  addEventListener('pagehide', keep); addEventListener('pageshow', e => { if (link) link.wake(); else if (e.persisted) freshen(); });

  // --------------------------------------------------------- playing a friend
  // The host's browser runs the match and sends the field to the guest four
  // times a second. The guest sends orders, and guesses the motion in between.
  const VERSION = 6, PROTO = 6, WEB = 'https://joikerlol.github.io/riders-and-seasons/';
  const status = (t, bad) => { const p = $('#fstat'); p.textContent = t; p.className = bad ? 'bad' : ''; };
  function friendly(yes) {
    $('#friend').hidden = !yes; if (!yes) return;
    const inApp = /claude/.test(location.hostname), can = !inApp && Net.able;
    $('#fpick').hidden = !can; $('#fhost').hidden = true; $('#fweb').hidden = can; $('#fweb a').hidden = !inApp; $('#fweb a').href = WEB;
    $('#fweb p').textContent = inApp ? 'Friend matches run on the web version of the game. Open it in Safari or Chrome:' : 'This browser cannot connect to a friend. A newer version of Safari or Chrome can.'; status(''); $('#fdiag').textContent = 'Version ' + VERSION;
  }
  function mark(code) { try { history.replaceState(null, '', location.pathname + location.search + (code ? '#join-' + code : '')); } catch (e) {} }   // so a reload can rejoin
  function hangUp() { $('#wait').hidden = true; if (!link && !duel) return; if (link) link.close(); link = duel = null; mark(''); }
  function tell(m) {
    if (!link) return false; if (duel) m.g = duel.no;
    if (m.k === 'o' || m.k === 't') { m.n = ++duel.seq; duel.sentAt = performance.now(); duel.todo.push({ m, at: duel.sentAt }); link.send(m); return true; }   // sent again until the host confirms it
    return link.send(m);
  }
  function connect(host, code) {
    if (link) link.close(); Music.start();
    const only = f => (...a) => { if (link === me) f(...a); }, on = {
      ready: only(c => { if (!host || duel) return; $('#fpick').hidden = true; $('#fhost').hidden = false; $('#fcode').textContent = c; status('Waiting for your friend to join. You can leave to send the code, then come back here.'); }),
      waiting: only((ms, reached) => {
        if (duel || ms < 6000) return;
        if (!reached) status('Cannot reach the connection service yet. Still trying.', true);
        else if (!host) status('Still looking. Ask your friend to open the game and stay on the screen that shows the code.');
        else if ($('#fstat').className) status('Waiting for your friend to join.');
      }),
      open: only(() => { if (duel) { duel.heard = performance.now(); duel.away = false; if (!ME) duel.at = 0; } else if (host) duelStart(); else status('Found your friend. Starting the match.'); }),
      info: only(t => { if (!duel) $('#fdiag').textContent = `Version ${VERSION}, ${t}`; }),
      fail: only(why => { if (duel) return; link.close(); link = null; $('#fpick').hidden = false; $('#fhost').hidden = true; status(why === 'busy' ? 'That match already has two players.' : 'You are on different versions of the game. Both reload the page, then try again.', true); }),
      data: only(m => { if (duel) { duel.heard = performance.now(); duel.away = m.k === 'hold' && !!m.on; } if (m.k === 's') { if (!host && m.s) receive(m); } else if (duel) hear(m, host); })
    };
    const me = link = host ? Net.host(PROTO, on) : Net.join(code, PROTO, on);
  }
  function duelStart() { const n = duel ? duel.no + 1 : 1; ME = 0; duel = { no: n, seq: 0, ack: 0, heard: performance.now(), at: 0, out: [], count: 0, away: false }; begin(Sim.newMatch({ versus: true }), true); }
  function receive(m) {
    const now = performance.now();
    if (!duel || duel.no !== m.m) { ME = 1; mark(link.code); duel = { no: m.m, seq: m.a | 0, got: 0, todo: [], heard: now, inbox: [], away: false }; m.s.events = [];
      for (const e of m.e || []) duel.got = Math.max(duel.got, e.i); if (m.s.over) duel.inbox.push(Object.assign({ e: 'over' }, m.s.over)); begin(m.s, true); }
    for (const e of Array.isArray(m.e) ? m.e : []) if (e && e.i > duel.got) { duel.got = e.i; duel.inbox.push(e.v); }
    duel.todo = duel.todo.filter(t => t.m.n > m.a); if (m.r) wants();
    if (m.a < duel.seq && now - duel.sentAt < 1500) return;      // sent before our last order arrived
    m.s.events = []; S = m.s; duel.stop = false;
  }
  function guess() {                                  // the guest's own step, until the host's next word
    if (duel.stop) return; const before = S.units; Sim.step(S); S.events.length = 0;
    if (S.over) { S.over = null; S.units = before; duel.stop = true; }
  }
  function hear(m, host) {
    if (m.k === 'p') { if (m.g !== duel.no) return; duel.out = duel.out.filter(e => e.i > m.e); if (m.r) { wants(); if (duel.mine && host) duelStart(); } }
    else if (m.k === 'quit') { const w = ME; if (!S.over) { S.over = { winner: w, why: 'left' }; (duel.inbox || S.events).push({ e: 'over', winner: w, why: 'left' }); } duel.gone = true; $('#again').disabled = true; $('#again').textContent = 'Your friend has left'; }
    else if (host && !S.over && (m.k === 'o' || m.k === 't') && m.g === duel.no) {
      duel.at = 0;                                    // answer at once
      if (m.n !== duel.ack + 1) return; duel.ack = m.n;
      if (m.k === 't') { if (['spear', 'archer', 'knight'].includes(m.t)) Sim.train(S, 1, m.t); }
      else {
        const o = m.o || {}, ids = Array.isArray(m.ids) ? m.ids.filter(i => { const u = typeof i === 'number' && Sim.entity(S, i); return u && u.side === 1; }).slice(0, 20) : [], t = o.kind === 'attack' && Sim.entity(S, o.tid);
        if (o.kind === 'go' && isFinite(o.x) && isFinite(o.y)) Sim.issue(S, 1, ids, { kind: 'go', x: clamp(+o.x, 8, WW - 8), y: clamp(+o.y, 8, WH - 8) });
        else if (t && t.side === 0) Sim.issue(S, 1, ids, { kind: 'attack', tid: t.id }); else if (o.kind === 'back' || o.kind === 'join') Sim.issue(S, 1, ids, { kind: o.kind });
      }
    }
  }
  function wants() { if (!duel.mine && !duel.theirs && S.over) $('#again').textContent = 'Your friend is ready. Play again'; duel.theirs = true; }
  function again() { duel.mine = true; $('#again').disabled = true; $('#again').textContent = 'Waiting for your friend'; if (duel.theirs && !ME) duelStart(); }
  function talk(now) {                                // true while the match must wait
    const quiet = now - duel.heard; let text = '';
    if (mode !== 'look' && !duel.gone) {
      if (duel.away) text = 'Your friend has stepped away. The match will wait.'; else if (!link || !link.up) text = 'Connection lost. Trying to reach your friend again.'; else if (quiet > 3000) text = 'Waiting for your friend.';
    }
    $('#wait').hidden = !text; if (text && $('#wait').textContent !== text) $('#wait').textContent = text;
    return !!text;
  }
  function relay(now) {
    if (document.hidden) return;
    if (ME) {
      if (now - (duel.at || 0) > 500) { duel.at = now; tell({ k: 'p', e: duel.got, r: duel.mine ? 1 : 0 }); }
      for (const t of duel.todo) if (now - t.at > 700) { t.at = now; link && link.send(t.m); }
      S.events = duel.inbox; duel.inbox = []; return;
    }
    for (const v of S.events) duel.out.push({ i: ++duel.count, v }); duel.out = duel.out.slice(-60);
    if (now - duel.at < 260 || !link) return; duel.at = now;
    const s = Object.assign({}, S, { events: [], sides: S.sides.map(p => Object.assign({}, p, { ai: {} })) });
    link.send({ k: 's', m: duel.no, a: duel.ack, r: duel.mine ? 1 : 0, e: duel.out, s });      // events repeat until the guest confirms them
  }
  $('#duel').onclick = () => friendly(true); $('#fclose').onclick = () => { hangUp(); friendly(false); };
  $('#hostit').onclick = () => { status('Setting up your match.'); connect(true); };
  const joinIt = () => { const c = Net.tidy($('#code').value); if (c.length < 5) return status('The code has five letters.', true); status('Looking for your friend.'); connect(false, c); };
  $('#joinit').onclick = joinIt; $('#code').onkeydown = e => { if (e.key === 'Enter') joinIt(); };
  $('#invite').onclick = () => {
    const url = location.origin + location.pathname + '?v=' + VERSION + '#join-' + link.code, done = () => status('Link copied. Send it to your friend and keep this page open.');
    if (navigator.share) navigator.share({ title: 'Riders and Seasons', text: 'Play me at Riders and Seasons. Code: ' + link.code, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => status(url)); else status(url);
  };

  let last = 0, acc = 0, hudAt = 0, saveAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000 || 0); last = now; clock += dt;
    if (mode === 'title') { Title($('#scene'), calm ? 3 : clock); return; }
    const held = duel && talk(now), live = !held && (mode === 'play' || duel && mode === 'menu');
    if (live) {
      acc += dt;
      while (acc >= Sim.STEP) { acc -= Sim.STEP; if (!duel) AI.run(S, 1); if (duel && ME) guess(); else Sim.step(S); if (S.over) { acc = 0; break; } }
      for (const id of sel) if (!Sim.entity(S, id)) sel.delete(id);
    }
    if (duel) relay(now);
    news(); if (live || mode === 'look') moveMen(dt); frameCam(dt); draw(live || mode === 'look' ? dt : 0);
    if (now - hudAt > 160 || dirty) { hudAt = now; hud(); if (stage.clientWidth !== seenW || stage.clientHeight !== seenH) size(); drawMini(); }
    if (now - saveAt > 5000 && mode === 'play' && !duel) { saveAt = now; keep(); }
  }
  function invited() { const m = /^#join-([a-z]{5})$/i.exec(location.hash); if (m) { friendly(true); $('#code').value = m[1].toUpperCase(); } }
  // Phones like to keep old copies of a page. If a newer version is out, load it.
  function freshen() {
    if (!self.fetch || /claude/.test(location.hostname)) return;
    fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(o => {
      if (o && +o.version > VERSION && mode === 'title' && !link && !location.search.includes('v=' + (o.version | 0))) location.replace(location.pathname + '?v=' + (o.version | 0) + location.hash);
    }).catch(() => {});
  }
  function boot(data) {
    const l = store.get('level'); level = l == null ? 1 : clamp(+l || 0, 0, 2); seg(); labels(); toTitle();
    const s = data && data.save && unpack(data.save); if (s) { begin(s); pause(true); }
    if (!s) invited(); freshen();
    addEventListener('hashchange', () => { if (mode === 'title' && !link) invited(); });
    requestAnimationFrame(frame);
  }
  const hot = self.claude && self.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save: pack() }));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  self.__game = { get S() { return S; }, get link() { return link; }, get duel() { return duel; }, get mode() { return mode; }, get sel() { return sel; }, cam, hud, toScreen: p => { const r = stage.getBoundingClientRect(); return { x: r.left + (p.x - cam.x + vw / 2) * cam.s / dpr, y: r.top + (p.y - cam.y + vh / 2) * cam.s / dpr }; } };
}
