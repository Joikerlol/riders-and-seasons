// Drawing, touch controls and the panels around the field.
{
  'use strict';
  const { Sim, AI, Art, Music, Net, Title } = self, { T, TYPES, foes } = Sim, { box, BASE, TEAM } = Art;
  const COLOR = ['Blue', 'Red', 'Teal', 'Orange'];
  let WW = Sim.W * T, WH = Sim.H * T;                 // the loaded map, in pixels
  const $ = s => document.querySelector(s), DARK = '#2a1b2e';
  const stage = $('#stage'), view = $('#view'), g = view.getContext('2d'), mini = $('#mini'), mg = mini.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let S = null, mode = 'title', sel = new Set(), level = 1, dirty = true, clock = 0;
  let ME = 0;                                         // which side this player leads: even sides are the south team, odd the north
  let shop = false;                                   // is the market panel open?
  const LANDS = ['duel', 'quarters'];                  // the one on one maps to choose from
  let land = LANDS[0], four = false;                  // two on two?
  let fog = true;                                     // fog of war in the next match?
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
  const face = [{}, {}, {}, {}]; for (const s of [0, 1, 2, 3]) for (const k of ['king', 'spear', 'archer', 'knight', 'farmer', 'trebuchet']) { const c = Art.sprites[s][k][0][0], z = k === 'trebuchet' ? 1.2 : 2; face[s][k] = `<img alt="" style="image-rendering:pixelated;margin-bottom:6px" width="${c.width * z}" height="${c.height * z}" src="${c.toDataURL()}">`; }

  // --------------------------------------------------------------- camera
  let dpr = 1, seenW = 0, seenH = 0, vw = 0, vh = 0;                        // view size in map pixels
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; seenW = w; seenH = h;
    dpr = Math.min(3, devicePixelRatio || 1);
    if (!cam.s) cam.s = Math.max(1, Math.round((w > 900 ? 2 : 1.6) * dpr));
    cam.s = clamp(cam.s, Math.max(1, Math.round(0.95 * dpr)), Math.round(3.4 * dpr));
    vw = w * dpr / cam.s; vh = h * dpr / cam.s;
    const bw = Math.ceil(vw) + 2, bh = Math.ceil(vh) + 2;
    const wipe = view.width !== bw || view.height !== bh; if (wipe) { view.width = bw; view.height = bh; }
    view.style.width = bw * cam.s / dpr + 'px'; view.style.height = bh * cam.s / dpr + 'px';
    if (wipe && last && S && mode !== 'title') { frameCam(0); draw(0); }      // resizing empties the canvas, so fill it before the phone shows it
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
  const GRID = { farmer: [2, 14, 13], trebuchet: [1, 0, 0], spear: [5, 7, 8], archer: [4, 14, 11], knight: [3, 17, 13], king: [1, 0, 0] };
  function slot(type, i, n) {
    const [c, w, h] = GRID[type], row = i / c | 0, rows = Math.ceil(n / c), inRow = Math.min(c, n - row * c);
    return [((i % c) - (inRow - 1) / 2) * w + (row % 2) * 2, (row - (rows - 1) / 2) * h];
  }
  function moveMen(dt) {
    const seen = new Set();
    for (const u of S.units) {
      seen.add(u.id);
      let m = men.get(u.id); const n = Sim.menOf(u);
      if (m) m.side = u.side;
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
        if (u.type === 'farmer' && u.work >= 1 && digging(u)) { oy = oy * 0.6 + Math.max(0, Math.sin(clock * 5 + i * 1.6)) * -3; ox *= 0.9; }   // swinging picks
        else if (u.type === 'farmer' && u.work >= 1) { oy += Math.sin(clock * 0.5 + i * 1.7 + u.id) * 7; ox += (i % 2 ? 1 : -1) * 1; }   // up and down the rows
        const tx = u.x + ox, ty = u.y + oy, a = 1 - Math.exp(-k * dt), mx = (tx - p.x) * a, my = (ty - p.y) * a;
        p.x += mx; p.y += my; p.go = Math.hypot(mx, my) > dt * 6; p.face = foe ? (foe.x > p.x ? 1 : -1) : Math.abs(tx - p.x) > 2 && u.moving ? (tx > p.x ? 1 : -1) : u.face;
        if (foe && u.type === 'trebuchet') { if ((p.cd -= dt) < 0) { p.cd = 3; p.fired = 1.1; const d = 1.1; shots.push({ x: p.x, y: p.y - 30, tx: foe.x + (Math.random() - 0.5) * 26, ty: foe.y - 18 + (Math.random() - 0.5) * 18, d, t: d, stone: true }); near(u) && Music.play('sling'); } }
        else if (foe && range && (p.cd -= dt) < 0) { p.cd = 1.3 + Math.random() * 0.7; shoot(p.x, p.y - 7, foe.x + (Math.random() - 0.5) * 18, foe.y - 4 + (Math.random() - 0.5) * 12); near(u) && Music.play('arrow'); }
      });
    }
    for (const m of men.values()) for (const p of m.l) if (p.fired) p.fired = Math.max(0, p.fired - dt);
    for (const a of shots) if (a.stone && a.t < dt * 1.5 && !a.hit) { a.hit = true; for (let i = 0; i < 9; i++) puffs.push({ x: a.tx + (Math.random() - 0.5) * 16, y: a.ty + (Math.random() - 0.5) * 12, t: 0.2 + Math.random() * 0.3, c: i % 2 ? '#c9c4c2' : '#8d8790' }); near({ x: a.tx, y: a.ty }) && Music.play('smash'); }
    for (const [id, m] of men) if (!seen.has(id)) { m.l.forEach(p => drop(m, p)); men.delete(id); }
    for (const k of S.keeps) if (k.cut && k.hp > 0 && !calm && Math.random() < dt * 6) puffs.push({ x: k.x + (Math.random() - 0.5) * 60, y: k.y - Math.random() * 46, t: 0.35 + Math.random() * 0.4, c: Math.random() < 0.5 ? '#c9c4c2' : '#8d8790' });      // stones coming loose
    for (const k of S.keeps) if (k.aim && Math.random() < dt * 9) { const u = Sim.entity(S, k.aim); if (u) { shoot(k.x + (Math.random() - 0.5) * 44, k.y - 34, u.x + (Math.random() - 0.5) * 16, u.y - 4); near(k) && Music.play('arrow'); } }
    for (const l of [fallen, shots, pings, puffs]) { for (const o of l) o.t -= dt; for (let i = l.length; i--;) if (l[i].t <= 0) l.splice(i, 1); }
  }
  // Fog of war: is this enemy out of sight? A little slack keeps men at the edge from flickering.
  let lit = new Set();
  const foggy = () => !!S.fog && !S.over && mode !== 'look';
  function watch() { const l = new Set(); if (foggy()) for (const u of S.units.concat(S.riders)) if (foes(u.side, ME) && Sim.spots(S, ME, u, lit.has(u.id) ? 12 : 0)) l.add(u.id); lit = l; }
  const hidden = u => foggy() && foes(u.side, ME) && !lit.has(u.id);
  const CELL = 8, shade = { w: 0, h: 0, now: null, goal: null, c: null, at: -9, on: false };
  function drawFog(dt) {
    const w = WW / CELL, h = WH / CELL, f = foggy();
    if (shade.w !== w || shade.h !== h || shade.map !== S.map) { Object.assign(shade, { w, h, map: S.map, now: new Float32Array(w * h).fill(-1), goal: new Float32Array(w * h), c: Art.canvas(w, h), at: -9 }); shade.g = shade.c.getContext('2d'); shade.img = shade.g.createImageData(w, h); }
    if (!f && !shade.on) return;
    if (Math.abs(clock - shade.at) > 0.12) {
      shade.at = clock; const goal = shade.goal.fill(f ? 1 : 0);
      if (f) Sim.eyes(S, ME, (o, r) => {               // fully clear inside, then a soft edge
        const a = Math.max(0, (o.x - r - 14) / CELL | 0), b = Math.min(w - 1, (o.x + r + 14) / CELL | 0), c = Math.max(0, (o.y - r - 14) / CELL | 0), d = Math.min(h - 1, (o.y + r + 14) / CELL | 0);
        for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const k = (Math.hypot(x * CELL + 4 - o.x, y * CELL + 4 - o.y) - r + 10) / 24; if (k < goal[y * w + x]) goal[y * w + x] = Math.max(0, k); }
      });
      const step = dt ? 0.34 : 1, now = shade.now, px = shade.img.data; let any = false;
      for (let i = 0; i < goal.length; i++) { now[i] = now[i] < 0 ? goal[i] : now[i] + (goal[i] - now[i]) * step; if (now[i] < 0.01) now[i] = 0; else any = true; px[i * 4] = 34; px[i * 4 + 1] = 20; px[i * 4 + 2] = 44; px[i * 4 + 3] = now[i] * 138; }
      shade.g.putImageData(shade.img, 0, 0); shade.on = any;
    }
    g.imageSmoothingEnabled = true; g.drawImage(shade.c, 0, 0, WW, WH); g.imageSmoothingEnabled = false;
  }
  const digging = u => u.field >= 0 && !!(Sim.FIELDS[u.field] || {}).gold, job = u => digging(u) ? 'coin' : 'food';
  const onBridge = (x, y) => Sim.SHAPE === 'free' ? Sim.SPANS.some(s => s.d === 'd' ? Sim.onSlant(s, x / T - 0.5, y / T - 0.5, 1.5, 1) : x > s.x0 * T - 8 && x < s.x1 * T + 20 && y > s.y0 * T - 9 && y < s.y1 * T + 24) : Sim.BRIDGES.some(b => x > b * T - 5 && x < b * T + 35);
  // A spot on the water at x, or -1 where there is none.
  const waterY = (x, r, wide) => { if (Sim.SHAPE === 'river') return (Sim.riverY(x / T - 0.5) + 0.5 + (r - 0.5) * wide) * T; const y = Sim.SHAPE === 'free' ? r * WH : WH / 2 + (r - 0.5) * (Sim.H > 70 ? 26 : 18) * T; return Sim.waterDist(x / T - 0.5, y / T - 0.5) < 1.3 ? y : -1; };
  const near = u => Math.abs(u.x - cam.x) < vw / 2 + 20 && Math.abs(u.y - cam.y) < vh / 2 + 20;
  function drop(m, p) { if (foggy() && foes(m.side, ME) && !Sim.spots(S, ME, p, 20)) return; if (fallen.length < 90) fallen.push({ x: p.x + (Math.random() - 0.5) * 9, y: p.y + (Math.random() - 0.5) * 12, side: m.side, horse: m.type === 'knight' || m.type === 'king', t: 9 }); }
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
  const goalOf = (o, id) => o.kind === 'go' ? o.slots && o.slots[id] || o : o.kind === 'attack' ? (t => t && TYPES[t.type] && hidden(t) ? o : t)(Sim.entity(S, o.tid)) : o.kind === 'back' ? S.keeps[ME] : Sim.kingOf(S, ME);

  function draw(dt) {
    const q = Sim.seasonAt(S.t), key = S.map + q + S.river;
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
    watch();
    const onSnow = q === 3, sees = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    if (S.river !== 'ice') {                          // glints drifting downstream
      g.fillStyle = 'rgba(225,242,250,.75)';
      for (let i = 0; i < WW / 12; i++) { const x = (Sim.hash(i, 5) * WW + clock * (S.river === 'flood' ? 17 : 8)) % WW; const y = waterY(x, Sim.hash(i, 8), 2.3); if (y < 0 || onBridge(x, y)) continue; g.fillRect(x | 0, y | 0, 3 + i % 3, 1); }
    } else if (S.t > Sim.THAW - 30) {                 // cracks spread before the thaw
      const k = (S.t - Sim.THAW + 30) / 30; g.fillStyle = '#2d6ba2';
      for (let i = 0; i < WW * 0.45 * k; i++) { const x = Sim.hash(i, 15) * WW; const y = waterY(x, Sim.hash(i, 18), 3); if (y < 0 || onBridge(x, y)) continue; g.fillRect(x | 0, y | 0, 4 + i % 7, 1 + i % 2); }
    }
    const king = Sim.kingOf(S, ME), picked = sel.size > 0, a1 = calm ? 0 : -clock * 0.02;
    if (king) {                                       // the ring in which orders are instant
      const a0 = calm ? 0 : clock * 0.03;
      ring(king.x, king.y, Sim.COMMAND, onSnow ? '#274a9c' : '#fff6cf', picked ? 1 : 0.7, picked ? 3 : 2, a0, 10);
    }
    for (const w of S.towers) if (w.built >= 1 && w.side === ME) ring(w.x, w.y + 14, Sim.COMMAND, onSnow ? '#274a9c' : '#fff6cf', picked ? 0.9 : 0.45, 2, a1, 14);
    // Home ground, where troops hit harder: shown for every castle while soldiers are picked.
    if ([...sel].some(i => { const u = Sim.entity(S, i); return u && u.type !== 'farmer' && u.type !== 'king'; })) for (const k of S.keeps) if (k.hp > 0) ring(k.x, k.y, Sim.HOME, TEAM[k.side].T, 0.8, 3, 0, 12);
    for (const v of S.villages) ring(v.x, v.y, 44, v.owner < 0 ? '#e9e2d6' : TEAM[v.owner].T, 0.75, 2, 0, 6);
    if ([...sel].some(i => { const u = Sim.entity(S, i); return u && u.type === 'farmer'; })) Sim.FIELDS.forEach((f, i) => {      // where these workers could go
      if (sees(f.x, f.y, 30) && Sim.mayFarm(S, ME, f) && !S.units.some(u => u.field === i)) { const b = calm ? 0 : Math.sin(clock * 4) * 2 | 0; for (const [x, y] of [[-17, -20], [13, -20], [-17, 17], [13, 17]]) box(g, f.x + x | 0, f.y + y | 0, 4, 4, BASE.G); g.drawImage(f.gold ? icon.coin : icon.food, f.x - 4 | 0, f.y - 5 + b | 0); }
    });
    for (const id of sel) { const u = Sim.entity(S, id); if (u && u.path.length) { const e = route(u, u.path, '#fff', 7); g.drawImage(flags[ME], e.x - 2 | 0, e.y - 8 | 0); } }
    for (const r of S.riders) if (r.side === ME && !r.back) {
      let p = route(r, r.path, BASE.g, 6, true);
      for (const id of r.stops.slice(1)) { const u = Sim.entity(S, id); if (u) { dots(p.x, p.y, u.x, u.y, BASE.g, 0, 8); p = u; } }
    }
    for (const [id, o] of pending()) { const e = goalOf(o, id), u = Sim.entity(S, id); if (e && u) { dots(u.x, u.y, e.x, e.y, 'rgba(255,255,255,.6)', 0, 9); g.drawImage(flags[ME], e.x - 2 | 0, e.y - 8 | 0); } }
    for (const f of fallen) { if (!sees(f.x, f.y, 10)) continue; g.globalAlpha = Math.min(1, f.t / 3); const t = TEAM[f.side], w = f.horse ? 13 : 8; box(g, f.x - w / 2 | 0, f.y - 2 | 0, w, 4, DARK); box(g, (f.x - w / 2 | 0) + 1, f.y - 1 | 0, w - 2, 2, f.horse ? '#6b5a58' : t.t); box(g, (f.x + w / 2 | 0) - 2, f.y - 1 | 0, 2, 2, BASE.s); g.globalAlpha = 1; }

    // Everything that stands upright, back to front.
    const list = [];
    for (const p of Art.props()) if (sees(p.x, p.y, 30)) list.push({ y: p.y, p });
    for (const k of S.keeps) if (sees(k.x, k.y, 90)) list.push({ y: k.y + 8, k });
    for (const m of S.markets) if (m && sees(m.x, m.y, 40)) list.push({ y: m.y + 8, m });
    for (const m of Sim.MINES) if (sees(m.x, m.y, 50)) list.push({ y: m.y + 4, mine: m });
    for (const w of S.towers) if (sees(w.x, w.y, 60)) list.push({ y: w.y + 4, w });
    for (const v of S.villages) if (sees(v.x, v.y, 80)) { list.push({ y: v.y - 22, v }); list.push({ y: v.y + 1, f: v }); }
    for (const u of S.units) { const m = men.get(u.id); if (m && !u.inside && sees(u.x, u.y, 40) && !hidden(u)) for (const o of m.l) list.push({ y: o.y, o, u }); }
    for (const r of S.riders) if (sees(r.x, r.y, 20) && !hidden(r)) list.push({ y: r.y, r });
    list.sort((a, b) => a.y - b.y);
    for (const u of S.units) if (sel.has(u.id) && !u.inside) { const w = u.type === 'king' ? 13 : u.type === 'knight' ? 30 : u.type === 'farmer' || u.type === 'trebuchet' ? 19 : 25, h = w * 0.62; g.fillStyle = BASE.g; for (let i = 0; i < 48; i++) g.fillRect(u.x + Math.cos(i / 48 * 6.283) * w | 0, u.y + Math.sin(i / 48 * 6.283) * h | 0, 2, 2); }
    const beat = Math.floor(clock * 7);
    for (const e of list) {
      if (e.p) { const s = Art.trees[q][e.p.v]; g.drawImage(s, e.p.x - 12, e.p.y - 28); }
      else if (e.mine) g.drawImage(Art.mine[onSnow ? 1 : 0], e.mine.x - 29 | 0, e.mine.y - 36 | 0);
      else if (e.w) {
        const w = e.w, art = Art.towers[w.side][onSnow ? 1 : 0], x = w.x - 14 | 0, y = w.y - 44 | 0, h = w.built < 1 ? Math.max(6, 52 * w.built | 0) : 52;      // it rises from the ground up
        g.drawImage(art, 0, 52 - h, 28, h, x, y + 52 - h, 28, h);
        if (w.built < 1) { box(g, x + 1, w.y + 10 | 0, 26, 4, DARK); box(g, x + 2, w.y + 11 | 0, 24 * w.built | 0, 2, BASE.G); }
        else { const f = calm ? 0 : (clock * 8 + w.id | 0) % 3; box(g, x + 11, y + 4 - f % 2, 7, 6 + f % 2, '#d9542f'); box(g, x + 12 + f % 2, y + 3 - f, 4, 6 + f, '#f0bd55'); box(g, x + 13, y + 6, 3, 3, '#fff6b0'); if (w.hp < w.max) meter(w.x - 13, w.y - 54, 26, w.hp / w.max, w.side); }
      }
      else if (e.m) { const m = e.m; g.drawImage(m.built < 1 ? Art.frame : Art.markets[m.side][onSnow ? 1 : 0], m.x - 25 | 0, m.y - 28 | 0); if (m.built < 1) { box(g, m.x - 15 | 0, m.y - 36 | 0, 30, 4, DARK); box(g, m.x - 14 | 0, m.y - 35 | 0, 28 * m.built | 0, 2, BASE.G); } else if (m.hp < m.max) meter(m.x - 16, m.y - 36, 32, m.hp / m.max, m.side); }
      else if (e.k) { const k = e.k, sh = k.hit ? (beat % 2) : 0; g.drawImage(k.hp > 0 ? Art.keeps[k.side][onSnow ? 1 : 0] : Art.ruin, k.x - 36 + sh | 0, k.y - 60 | 0); if (k.hp < k.max && k.hp > 0) meter(k.x - 26, k.y - 66, 52, k.hp / k.max, k.side); }
      else if (e.v) Village.draw(g, e.v, q, clock, calm);
      else if (e.f) flag(e.f, beat);
      else if (e.r) { const r = e.r, s = Art.sprites[r.side].rider[beat % 2][r.face > 0 ? 0 : 1]; box(g, r.x - 7 | 0, r.y - 1 | 0, 14, 2, 'rgba(42,27,46,.3)'); g.drawImage(s, r.x - 11 | 0, r.y - 18 - beat % 2 | 0); if (!r.back) g.drawImage(icon.scroll, r.x - 4 | 0, r.y - 29 | 0); }
      else { const o = e.o, u = e.u, s = Art.sprites[u.side][u.type][u.type === 'trebuchet' ? (o.fired ? 1 : 0) : o.go ? (beat + (o.x | 0)) % 2 : 0][o.face > 0 ? 0 : 1], big = s.width > 12, wide = s.width > 30 ? 26 : big ? 14 : 8; box(g, o.x - wide / 2 | 0, o.y - 1 | 0, wide, 2, 'rgba(42,27,46,.3)'); g.drawImage(s, o.x - s.width / 2 | 0, o.y - s.height + 1 | 0); }
    }
    drawFog(dt);
    for (const u of S.units) if (u.inside && sees(u.x, u.y, 90) && !hidden(u)) {           // a crown above the castle: the king is at home
      const k = S.keeps[u.side], x = k.x - 7 | 0, y = k.y - 78 + (calm ? 0 : Math.sin(clock * 2) * 1.5) | 0; box(g, x - 1, y - 1, 17, 11, DARK); for (const [a, b, w, h] of [[0, 2, 3, 7], [6, 0, 3, 9], [12, 2, 3, 7], [0, 6, 15, 3]]) box(g, x + a, y + b, w, h, BASE.g); box(g, x, y + 7, 15, 1, '#b87f28'); box(g, x + 7, y + 6, 1, 1, TEAM[u.side].T);
      if (u.hp < u.max) meter(x - 3, y + 11, 21, u.hp / u.max, u.side);
    }
    for (const u of S.units) if (!u.inside && sees(u.x, u.y, 40) && !hidden(u)) {
      const y = u.y - (u.type === 'king' ? 27 : u.type === 'knight' ? 31 : u.type === 'trebuchet' ? 40 : 28);
      if (u.type !== 'king' && u.type !== 'farmer' || u.hp < u.max) meter(u.x - 11, y, 22, u.hp / u.max, u.side);
      if ((u.fight || sel.has(u.id)) && u.type !== 'trebuchet' && Sim.atHome(S, u)) { const x = u.x - 21 | 0, t = y - 3 | 0; box(g, x, t, 9, 7, DARK); box(g, x + 1, t + 7, 7, 2, DARK); box(g, x + 3, t + 9, 3, 1, DARK); box(g, x + 1, t + 1, 7, 5, BASE.G); box(g, x + 2, t + 6, 5, 2, BASE.G); box(g, x + 4, t + 1, 1, 7, TEAM[u.side].T); }      // a shield: home ground
      if ((u.type === 'farmer' && u.field >= 0 || u.type === 'trebuchet') && u.work > 0 && u.work < 1) { box(g, u.x - 11 | 0, y - 5 | 0, 22, 4, DARK); box(g, u.x - 10 | 0, y - 4 | 0, 20 * u.work | 0, 2, BASE.G); }
      if (u.type === 'farmer' && u.work >= 1) g.drawImage(icon[job(u)], u.x - 4 | 0, y + 8 - (calm ? 0 : clock * 5 + u.id) % 6 | 0);
      if (u.heal && u.side === ME) { const b = calm ? 0 : (clock * 9 + u.id * 3) % 10 | 0; box(g, u.x + 13 | 0, y + 9 - b | 0, 7, 3, DARK); box(g, u.x + 15 | 0, y + 7 - b | 0, 3, 7, DARK); box(g, u.x + 14 | 0, y + 10 - b | 0, 5, 1, '#9be07a'); box(g, u.x + 16 | 0, y + 8 - b | 0, 1, 5, '#9be07a'); }
      if (u.side === ME && u.stance === 'a') { const x = u.x + 13 | 0, t = y - 3 | 0; box(g, x, t, 8, 9, DARK); box(g, x + 1, t + 1, 2, 7, '#ff6a55'); box(g, x + 3, t + 2, 2, 5, '#ff6a55'); box(g, x + 5, t + 3, 2, 3, '#ff6a55'); }      // a red arrowhead: this squad gives chase
      const mark = u.side === ME && pending().has(u.id) ? 'scroll' : u.cold ? 'cold' : null;
      if (mark) { const b = Math.sin(clock * 5) > 0 ? 1 : 0; if (mark === 'cold') box(g, u.x - 5 | 0, y - 11 + b | 0, 9, 9, '#3d5f9c'); g.drawImage(icon[mark], u.x - 4 | 0, y - 10 + b | 0); }
    }
    g.fillStyle = DARK;
    for (const a of shots) { const k = 1 - a.t / a.d, x = a.x + (a.tx - a.x) * k, y = a.y + (a.ty - a.y) * k - Math.sin(k * 3.14) * (a.stone ? 46 : 16); if (a.stone) { box(g, x - 3 | 0, y - 3 | 0, 6, 6, DARK); box(g, x - 2 | 0, y - 2 | 0, 4, 4, '#a9a3a6'); continue; } g.fillStyle = DARK; g.fillRect(x | 0, y | 0, 4, 1); g.fillStyle = '#f2efe6'; g.fillRect(x + (a.tx > a.x ? 4 : -1) | 0, y | 0, 1, 1); }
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
  function meter(x, y, w, k, side) { x |= 0; y |= 0; box(g, x, y, w, 4, DARK); box(g, x + 1, y + 1, Math.max(1, (w - 2) * k | 0), 2, TEAM[side].L); }
  function flag(v, beat) {
    const x = v.x | 0, y = v.y | 0, t = v.owner < 0 ? { T: '#cfc8bd', t: '#a39c96', L: '#f2efe6' } : TEAM[v.owner], w = beat % 2;
    box(g, x - 3, y - 1, 7, 2, 'rgba(42,27,46,.3)'); box(g, x - 1, y - 27, 3, 28, DARK); box(g, x, y - 26, 1, 26, '#b98a55');
    box(g, x + 1, y - 27, 14, 10, DARK); box(g, x + 2, y - 26, 12, 8, t.T); box(g, x + 2, y - 26, 12, 2, t.L); box(g, x + 5 + w * 3, y - 24, 2, 6, t.t); box(g, x + 14, y - 25 + w, 1, 6, DARK);
    if (v.owner >= 0 && !foes(v.owner, ME)) {                  // can squads heal here? A green cross, or a grey one struck through
      const ok = Sim.mends(S, ME, v), c = ok ? '#9be07a' : '#a39c96', X = x - 17, Y = y - 30; box(g, X, Y, 13, 13, DARK); box(g, X + 5, Y + 2, 3, 9, c); box(g, X + 2, Y + 5, 9, 3, c);
      if (!ok) for (let i = 0; i < 9; i++) box(g, X + 2 + i, Y + 10 - i, 2, 1, '#ff6a55');
    }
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
    if (!miniLand || miniLand.key !== ground.key) { const c = Art.canvas(mini.width, mini.height); const m = c.getContext('2d'); m.drawImage(ground.c, 0, 0, c.width, c.height); miniLand = { key: ground.key, c }; }
    const k = 3 / T; mg.drawImage(miniLand.c, 0, 0);
    const dot = (o, s, c) => { mg.fillStyle = DARK; mg.fillRect(o.x * k - s / 2 - 1, o.y * k - s / 2 - 1, s + 2, s + 2); mg.fillStyle = c; mg.fillRect(o.x * k - s / 2, o.y * k - s / 2, s, s); };
    for (const v of S.villages) { mg.fillStyle = DARK; mg.fillRect(v.x * k - 6, v.y * k - 6, 12, 12); mg.fillStyle = v.owner < 0 ? '#e9e2d6' : TEAM[v.owner].T; mg.fillRect(v.x * k - 4.5, v.y * k - 4.5, 9, 9); }
    for (const m of S.markets) if (m) { mg.fillStyle = DARK; mg.fillRect(m.x * k - 4, m.y * k - 3, 8, 7); mg.fillStyle = BASE.g; mg.fillRect(m.x * k - 3, m.y * k - 2, 6, 5); }
    for (const m of Sim.MINES) { mg.fillStyle = DARK; mg.fillRect(m.x * k - 4, m.y * k - 4, 8, 7); mg.fillStyle = '#8f8790'; mg.fillRect(m.x * k - 3, m.y * k - 3, 6, 5); mg.fillStyle = BASE.G; mg.fillRect(m.x * k - 1, m.y * k - 2, 2, 2); }
    for (const w of S.towers) { mg.fillStyle = DARK; mg.fillRect(w.x * k - 3, w.y * k - 5, 6, 10); mg.fillStyle = TEAM[w.side].L; mg.fillRect(w.x * k - 2, w.y * k - 4, 4, 8); }
    for (const p of S.keeps) dot(p, 11, p.hp > 0 ? TEAM[p.side].t : '#8d8790');
    if (shade.on && shade.c) { mg.imageSmoothingEnabled = true; mg.drawImage(shade.c, 0, 0, mini.width, mini.height); }
    for (const u of S.units) if (hidden(u)) continue; else if (u.type === 'farmer') { mg.fillStyle = TEAM[u.side].L; mg.fillRect(u.x * k - 1.5, u.y * k - 1.5, 3, 3); } else dot(u, u.type === 'king' ? 6 : 5, u.type === 'king' ? BASE.G : TEAM[u.side].L);
    for (const r of S.riders) if (!hidden(r)) { mg.fillStyle = foes(r.side, ME) ? '#ffb3a3' : '#fff'; mg.fillRect(r.x * k - 1.5, r.y * k - 1.5, 3, 3); }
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
    const r = Math.max(22, 26 * dpr / cam.s), own = pick(S.units.filter(u => u.side === ME && !u.inside), p, r), foe = pick(S.units.filter(u => foes(u.side, ME) && !u.inside && !hidden(u)), p, r);
    const atStall = m => m && Math.abs(p.x - m.x) < 27 && p.y > m.y - 30 && p.y < m.y + 13;
    const inKeep = k => Math.abs(p.x - k.x) < 36 && p.y > k.y - 60 && p.y < k.y + 16;
    if (sel.size) {
      const strike = [...sel].some(i => { const u = Sim.entity(S, i); return u && u.type !== 'farmer' && u.type !== 'trebuchet'; });
      if (foe && !strike) return say('Workers cannot fight, and trebuchets only strike castles.');
      if (foe && !(own && Math.hypot(own.x - p.x, own.y - p.y) < Math.hypot(foe.x - p.x, foe.y - p.y))) return order({ kind: 'attack', tid: foe.id }, foe);
      const theirs = S.keeps.find(k => k.hp > 0 && foes(k.side, ME) && inKeep(k)); if (theirs) return order({ kind: 'attack', tid: theirs.id }, theirs);
      const stall = S.markets.find(m => atStall(m) && foes(m.side, ME)) || S.towers.find(w => foes(w.side, ME) && Math.abs(p.x - w.x) < 18 && p.y > w.y - 48 && p.y < w.y + 10); if (stall && strike) return order({ kind: 'attack', tid: stall.id }, stall);
      if (!own && inKeep(S.keeps[ME])) return order({ kind: 'back' }, S.keeps[ME]);
    }
    const now = performance.now();
    if (!own && !sel.size && atStall(S.markets[ME])) { shop = true; dirty = true; Music.play('pick'); return; }
    const k0 = Sim.kingOf(S, ME); if (!own && !sel.size && k0 && k0.inside && inKeep(S.keeps[ME])) { sel = new Set([k0.id]); dirty = true; Music.play('pick'); return; }     // tap your castle to pick the king inside
    if (own) {
      shop = false;
      if (own.type !== 'king' && lastTap.id === own.id && now - lastTap.t < 380) { sel = new Set(Sim.squadsOf(S, ME).filter(u => Sim.dist(u, own) < 115).map(u => u.id)); }
      else if (sel.size === 1 && sel.has(own.id)) sel.clear(); else sel = new Set([own.id]);
      lastTap = { id: own.id, t: now }; dirty = true; Music.play('pick'); return;
    }
    if (!sel.size) { if (shop) { shop = false; dirty = true; } return; }
    const farm = [...sel].every(i => { const u = Sim.entity(S, i); return u && u.type === 'farmer'; }) && (Sim.FIELDS.find(f => Math.abs(f.x - p.x) < 22 && Math.abs(f.y - p.y) < 25) || (m => m && (Sim.FIELDS.find(f => f.gold && Math.hypot(f.x - m.x, f.y - m.y) < 40 && !S.units.some(u => u.field === Sim.FIELDS.indexOf(f))) || 'full'))(Sim.MINES.find(m => Math.abs(m.x - p.x) < 30 && p.y > m.y - 38 && p.y < m.y + 12)));
    if (farm === 'full') return say('Both places at this mine are taken.');
    if (farm) {
      if (!Sim.mayFarm(S, ME, farm)) return say('A rival holds that village. Take it before you farm there.');
      return order({ kind: 'go', x: farm.x, y: farm.y }, farm);
    }
    const v = S.villages.find(v => Math.hypot(v.x - p.x, v.y - 10 - p.y) < 28);
    order({ kind: 'go', x: v ? v.x : clamp(p.x, 20, WW - 20), y: v ? v.y + 8 : clamp(p.y, 20, WH - 20) }, v || p);
  }
  const NOTOWER = { gold: 'A tower costs 80 gold.', most: 'You can have two towers. One must fall before you build another.', river: 'Towers need dry land.', near: 'Too close to another tower.', who: '' };
  const fighters = () => [...sel].map(i => Sim.entity(S, i)).filter(u => u && u.stance), angry = () => { const l = fighters(); return l.length > 0 && l.every(u => u.stance === 'a'); };
  function towerHere() {                              // the first soldiers picked build where they stand
    const u = [...sel].map(i => Sim.entity(S, i)).find(u => u && u.type !== 'king' && u.type !== 'farmer'); if (!u) return;
    const no = Sim.whyTower(S, ME, u); if (no) return say(NOTOWER[no], '', u);
    sel = new Set([u.id]); order({ kind: 'tower' }, u);
  }
  function order(o, at) {
    const king = Sim.kingOf(S, ME), ids = [...sel]; if (!king) return;
    if (duel && !duel.host && !tell({ k: 'o', ids, o })) return say('Waiting for the connection. The order was not sent.', 'bad');
    const r = Sim.issue(S, ME, ids, o); if (!r.near && !r.far) return;
    if (o.kind === 'stance') { dirty = true; Music.play('deliver'); return; }        // they stay picked, ready for the order that follows
    if (at) pings.push({ x: at.x, y: at.y, t: 0.6, c: o.kind === 'attack' ? '#ff8a72' : '#fff' });
    if (o.kind === 'out') { say('Your king rides out of the castle.', '', king); go(king); }
    if (o.kind === 'attack' && ids.includes(king.id)) say('Your king charges!', 'bad', king);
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
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
  function hud() {
    const p = S.sides[ME], i = Sim.income(S, ME), t = S.t, q = Sim.seasonAt(t);
    put($('#gold'), img('coin') + (p.gold | 0) + `<small>+${i.gold.toFixed(1)}</small>`); put($('#food'), img('food') + (p.food | 0) + `<small>+${i.food.toFixed(1)}</small>` + (p.mend > 0.04 ? `<small class="bad" style="margin-left:4px">−${p.mend.toFixed(1)}</small>` : ''));
    put($('#horses'), img('horse') + `${p.free | 0}<small>/${Sim.RIDERS}</small>`);
    $('#hand').style.left = $('#past').style.width = t / Sim.YEAR * 100 + '%';
    const [txt, at] = q === 0 ? ['Harvest ×2. Bridges only until the fords open in', Sim.SEASON] : q === 1 ? ['Harvest ×1. Fast roads, open fords. Autumn in', Sim.SEASON * 2] : q === 2 ? ['Harvest ×1. Fill your stores. Winter in', Sim.SEASON * 3]
      : t < Sim.FREEZE ? ['Harvest ×½. The river freezes in', Sim.FREEZE] : t < Sim.THAW ? ['Harvest ×½. Cross the ice before it breaks in', Sim.THAW] : ['Most villages wins. The year ends in', Sim.YEAR];
    put($('#when'), `${txt} <b>${mmss(at - t)}</b>`); $('#when').className = q === 3 && at - t < 45 ? 'warn' : '';
    const us = [Sim.kingOf(S, ME), ...Sim.squadsOf(S, ME), ...Sim.farmersOf(S, ME)].filter(Boolean), wait = pending();
    const key = ME + us.map(u => u.type + u.id).join();
    if ($('#chips')._k !== key) {
      $('#chips')._k = key;
      $('#chips').innerHTML = us.map(u => `<button data-id="${u.id | 0}" aria-label="${TYPES[u.type].name}">${face[ME][u.type]}<span class="mark"></span><span class="bar"><i></i></span></button>`).join('') + (Sim.squadsOf(S, ME).length > 1 ? '<button data-id="all" aria-label="All soldiers">All</button>' : '');
    }
    us.forEach((u, n) => { const b = $('#chips').children[n], on = (sel.has(u.id) ? 'on' : '') + (u.stance === 'a' ? ' angry' : ''); if (b.className !== on) b.className = on; b.querySelector('i').style.width = u.hp / u.max * 100 + '%'; put(b.querySelector('.mark'), wait.has(u.id) ? img('scroll', 16) : u.fight ? img('sword', 16) : u.type === 'farmer' && u.work >= 1 ? img(job(u), 16) : u.cold ? img('cold', 16) : ''); });
    acts(p); dirty = false; tip();
  }
  const us0 = () => [...sel].some(i => Sim.entity(S, i)), stallImg = () => src['stall' + ME] || (src['stall' + ME] = `<img alt="" width="50" height="40" style="image-rendering:pixelated" src="${Art.markets[ME][0].toDataURL()}">`);
  function acts(p) {
    if (us0()) shop = false; const stall = S.markets[ME], b = $('#shop'); b.hidden = S.sides[ME].out || !!S.over; b.className = shop ? 'on' : ''; put(b, stallImg() + `<span>${stall ? stall.built < 1 ? 'Building' : 'Market' : img('coin', 14) + Sim.MARKET.cost}</span>`);
    if (S.sides[ME].out) { put($('#line'), S.over ? '' : 'Your king has fallen, but your ally fights on.'); put($('#acts'), ''); return; }
    const us = [...sel].map(i => Sim.entity(S, i)).filter(Boolean), king = Sim.kingOf(S, ME) || S.keeps[ME]; let line, h;
    if (us.length) {
      const soldiers = us.some(u => u !== king && u.type !== 'farmer'), only = us.length === 1 ? us[0] : null, far = us.filter(u => u !== king && u.type !== 'farmer' && !Sim.inReach(S, ME, u)), from = u => Math.min(...Sim.posts(S, ME).map(p => Sim.dist(p, u)));
      const name = only ? (only === king ? 'The king' : `${TYPES[only.type].name}, ${Sim.menOf(only)} ${Sim.menOf(only) === 1 ? 'man' : 'men'}`).replace('Trebuchet, 1 man', 'Trebuchet').replace('Workers, ', only.type === 'farmer' && only.work >= 1 ? (digging(only) ? 'Mining gold, ' : 'Growing food, ') : 'Workers, ') : us.length + ' squads';
      line = only === king ? (king.inside ? (king.hp < king.max ? `The king is inside, healing: ${Math.floor(king.hp / king.max * 100)}% health.` : 'The king is inside, at full health.') : king.fight ? `The king is fighting: he takes ${Math.round((Sim.KING_OPEN - 1) * 100)}% more harm!` : king.mode === 'attack' ? 'The king is charging. Tap ground to stop him.' : 'The king: tap ground to ride, a foe to charge.') : far.length ? `${name}: rider needs about ${Math.max(1, Math.round((Math.min(...far.map(from)) * 1.1 - 30) / Sim.RIDER_SPEED))} s` : `${name}: ${us.length > 1 || only.type !== 'trebuchet' ? 'obey' : 'obeys'} at once${only && soldiers && only.type !== 'trebuchet' && Sim.atHome(S, only) ? `. Home +${Math.round((Sim.HOME_HIT - 1) * 100)}%` : ''}`;
      if (only && soldiers && only.hp < only.max * 0.95 && !only.fight && S.villages.some(v => v.owner >= 0 && !foes(v.owner, ME) && !Sim.mends(S, ME, v) && Sim.dist(v, only) < 50)) line += '. Cannot heal here';
      h = `<button data-a="${only === king ? 'find' : 'join'}">${only === king ? 'Find him' : 'Come to me'}<small>${only === king ? 'Centre the view' : 'Without fighting'}</small></button><button data-a="${only === king && king.inside ? 'out' : 'back'}">${only !== king ? 'Fall back' : king.inside ? 'Ride out' : 'Go inside'}<small>${only !== king ? 'To the castle' : king.inside ? 'Leave the castle' : 'Safe in the castle'}</small></button>${soldiers ? `<button data-a="tower" class="${S.sides[ME].gold < Sim.TOWER.cost || S.towers.filter(w => w.side === ME).length >= Sim.TOWER.most ? 'no' : ''}">Tower<small>${img('coin', 14)}${Sim.TOWER.cost}</small></button>` : ''}${fighters().length ? `<button data-a="stance" class="${angry() ? 'red' : ''}">${angry() ? 'Aggressive' : fighters().some(u => u.stance === 'a') ? 'Mixed' : 'Defensive'}<small>Stance</small></button>` : ''}<button data-a="none">Cancel<small>Deselect</small></button>`;
    } else if (shop) {
      const no = k => Sim.whyNot(S, ME, k) ? 'no' : '', lot = Sim.MARKET.lot, close = '<button data-a="none">Close<small>Back to units</small></button>';
      if (!stall) { line = 'A market trades gold and food. Rivals can burn it.'; h = `<button data-t="market" class="wide ${no('market')}">Build a market<small>${img('coin', 14)}${Sim.MARKET.cost}, takes ${Sim.MARKET.time} s</small></button>` + close; }
      else if (stall.built < 1) { line = `Your market opens in ${Math.ceil((1 - stall.built) * Sim.MARKET.time)} s`; h = '<button class="wide no">Building<small>Beside your castle</small></button>' + close; }
      else { line = 'Each deal worsens the price. It recovers in time.'; h = `<button data-t="buy" class="${no('buy')}">Buy food<small>${img('coin', 14)}${lot} for ${img('food', 14)}${Sim.offer(S, ME, 'buy')}</small></button><button data-t="sell" class="${no('sell')}">Sell food<small>${img('food', 14)}${lot} for ${img('coin', 14)}${Sim.offer(S, ME, 'sell')}</small></button>` + close; }
    } else {
      const n = Sim.squadsOf(S, ME).length, cap = Sim.capOf(S, ME), f = Sim.farmersOf(S, ME).length, fcap = Sim.farmCap(S, ME);
      line = `Raise units: ${n} of ${cap} squads, ${f} of ${fcap} worker teams`;
      h = ['farmer', 'spear', 'archer', 'knight', 'trebuchet'].map(k => { const d = TYPES[k]; return `<button data-t="${k}" class="${Sim.whyNot(S, ME, k) ? 'no' : ''}">${d.name}${d.from && Sim.seasonAt(S.t) < d.from ? `<small>from</small><small>${Sim.SEASONS[d.from].toLowerCase()}</small>` : `<small>${img('coin', 14)}${d.cost}</small><small>${d.food ? img('food', 14) + d.food : 'no food'}</small>`}</button>`; }).join('');
    }
    put($('#line'), line); put($('#acts'), h); $('#acts').className = us.length ? (us.some(u => u !== king && u.type !== 'farmer') ? fighters().length ? 'five squad' : 'four' : '') : shop ? '' : 'five';
  }
  $('#shop').onclick = () => { if (mode !== 'play') return; shop = !shop; sel.clear(); dirty = true; Music.play('pick'); hud(); };
  $('#chips').onclick = e => {
    const b = e.target.closest('button'); if (!b || mode !== 'play') return; const id = b.dataset.id;
    if (id === 'all') { const all = Sim.squadsOf(S, ME).map(u => u.id); sel = sel.size === all.length ? new Set() : new Set(all); }
    else { const n = +id, u = Sim.entity(S, n), king = u.type === 'king'; if (sel.has(n)) sel.delete(n); else { for (const i of [...sel]) if (king || Sim.entity(S, i).type === 'king') sel.delete(i); sel.add(n); if (!near(u)) go(u); } }
    dirty = true; Music.play('pick'); hud();
  };
  $('#acts').onclick = e => {
    const b = e.target.closest('button'); if (!b || mode !== 'play') return;
    if (b.dataset.t) {
      const guest = duel && !duel.host, r = guest ? Sim.whyNot(S, ME, b.dataset.t) || (tell({ k: 't', t: b.dataset.t }) ? null : 'link') : Sim.train(S, ME, b.dataset.t);
      if (r === 'has' || r === 'none') return; if (Sim.DEALS.includes(b.dataset.t) && !(typeof r === 'string')) { Music.play(b.dataset.t === 'market' ? 'train' : 'coin'); dirty = true; return hud(); }
      if (r === 'food' && b.dataset.t === 'sell') say('You need 50 food to sell.'); else if (r === 'link') say('Waiting for the connection. Try again in a moment.', 'bad'); else if (r === 'early') say('Trebuchets can be built from summer on.'); else if (r === 'gold') say('Not enough gold yet.'); else if (r === 'food') say(S.markets[ME] ? 'Not enough food. You can buy some at your market.' : 'Not enough food. Put workers in the fields, or build a market to buy some.'); else if (r === 'cap') say('Take another village before you raise more squads.'); else if (r === 'farms') say('Take another village to support more workers.'); else Music.play('train');
    } else if (b.dataset.a === 'none') { sel.clear(); shop = false; dirty = true; } else if (b.dataset.a === 'find') go(Sim.kingOf(S, ME) || S.keeps[ME]); else if (b.dataset.a === 'tower') towerHere(); else if (b.dataset.a === 'stance') order({ kind: 'stance', v: angry() ? 'd' : 'a' }, null); else order({ kind: b.dataset.a }, null);
    hud();
  };

  const TIPS = [
    ['You start with workers and gold, but no army. Raise soldiers below, or more workers for a richer summer.', () => S.sides[ME].stat.trained > 0],
    [() => tips.first, () => tips.orders > 0],
    ['Every village you hold brings gold and lets you lead one more squad and one more team of workers.', () => S.sides[ME].stat.trained > 2 || clock - tips.at > 12],
    ['Workers grow food in fields or dig gold at a mine. Tap a team, then tap where they should work.', () => Sim.farmersOf(S, ME).length > 1 || clock - tips.at > 25],
    ['Inside the king’s ring, troops obey at once. Send an order to a squad outside it and watch your rider go.', () => S.sides[ME].stat.sent > 0],
    ['Tap the king, then the ground, to move him up. A shorter ride means faster orders, but if he falls you lose.', () => tips.king],
    ['Now take the villages, watch the year bar, and be off the river before the ice breaks.', () => clock - tips.at > 14]
  ];
  function firstTip() {                               // points at the nearest free village
    const k = S.keeps[ME], v = S.villages.filter(v => v.owner < 0).sort((a, b) => Sim.dist(a, k) - Sim.dist(b, k))[0]; if (!v) return 'Tap a squad, then tap where it should go.';
    const x = v.x - k.x, y = v.y - k.y, way = (Math.abs(y) > Math.abs(x) * 0.4 ? (y < 0 ? 'north' : 'south') : ''), side = Math.abs(x) > Math.abs(y) * 0.4 ? (x < 0 ? 'west' : 'east') : '';
    return `Tap a squad, then tap the village of ${v.name} to the ${way && side ? way + '-' + side : way || side}. Holding it brings gold and room for more squads.`;
  }
  function tip() {
    const el = $('#tip'); if (!tips.on || tips.i >= TIPS.length || S.over) { el.hidden = true; return; }
    while (tips.i < TIPS.length && TIPS[tips.i][1]()) { tips.i++; tips.at = clock; if (tips.i >= TIPS.length) { tips.on = false; store.set('tips', 'done'); el.hidden = true; return; } }
    const text = TIPS[tips.i][0], t = typeof text === 'function' ? text() : text;
    el.hidden = false; if (el.firstChild.textContent !== t) el.firstChild.textContent = t;
  }
  $('#tip button').onclick = () => { tips.on = false; store.set('tips', 'done'); $('#tip').hidden = true; };

  // --------------------------------------------------------------- events
  let warned = {}, alarmAt = -99, kingAt = -99, seenAt = {};
  function news() {
    for (const e of S.events) {
      Record.event(S, e);
      const mine = e.side === ME, vis = () => near(e);
      if (e.e === 'season') { Music.season(e.q); Music.play('season'); banner(Sim.SEASONS[e.q], ['', 'The fords open and roads are fast. Fields give half of what they did in spring', 'Fields still give a normal harvest. Winter will halve it', 'Fields give half as much, and the river will soon freeze'][e.q]); }
      else if (e.e === 'river' && e.river === 'ice') { Music.play('crack'); banner('The river is frozen', 'Armies can cross anywhere'); }
      else if (e.e === 'river' && e.river === 'flood') { Music.play('crack'); banner('The ice breaks', 'Only the bridges are left. Most villages wins'); }
      else if (e.e === 'drown') { for (let i = 0; i < 12; i++) puffs.push({ x: e.x + (Math.random() - 0.5) * 34, y: e.y + (Math.random() - 0.5) * 24, t: 0.5 + Math.random() * 0.6, c: '#dff2f9' }); if (mine) say('Men lost under the ice.', 'bad', e); }
      else if (e.e === 'village') { const v = S.villages[e.i]; if (mine) { say(`${v.name} is yours.${Sim.mends(S, ME, v) ? '' : ' Squads cannot heal this far from home.'}`, 'good', v); Music.play('village'); } else if (e.old === ME) { say(`${v.name} has fallen.`, 'bad', v); Music.play('alarm'); } else if (four && !foes(e.side, ME)) say(`${COLOR[e.side]} took ${v.name}.`, '', v); }
      else if (e.e === 'riderLost') { const u = mine && e.ids.length && Sim.entity(S, e.ids[0]); if (mine) { say(u ? `Rider cut down. Your ${TYPES[u.type].name.toLowerCase()} never got the order.` : 'Rider cut down on his way back.', 'bad', e); Music.play('lost'); } else if (foes(e.side, ME)) { say('You cut down an enemy rider.', 'good', e); Music.play('cut'); } fallen.push({ x: e.x, y: e.y, side: e.side, horse: true, t: 9 }); }
      else if (e.e === 'deliver' && mine) { pings.push({ x: e.x, y: e.y, t: 0.6, c: BASE.G }); Music.play('deliver'); }
      else if (e.e === 'cut') { if (mine) { say('You hold no village, so your castle is crumbling. Take one back!', 'bad', e); Music.play('alarm'); } else if (foes(e.side, ME)) say('The rival holds no village. His castle is crumbling.', 'good', S.keeps[e.side]); }
      else if (e.e === 'hungry' && mine) { say('No food left, so your hurt squads cannot heal.', 'bad'); }
      else if (e.e === 'dead' && mine) say(e.type === 'trebuchet' ? 'You lost a trebuchet.' : e.type === 'farmer' ? 'Your workers were killed.' : `You lost a squad of ${TYPES[e.type].name.toLowerCase()}.`, 'bad', e);
      else if (e.e === 'dead' && e.type === 'farmer' && foes(e.side, ME) && near(e)) say('Enemy workers killed.', 'good', e);
      else if (e.e === 'fallen') {
        if (mine) { sel.clear(); banner('Your king has fallen', `${COLOR[e.ally]} leads your men now. You can watch the rest`); Music.play('lose'); }
        else if (e.ally === ME) { banner(`${COLOR[e.side]} has fallen`, 'Your ally’s men and villages are yours to lead'); Music.play('alarm'); }
        else { banner(`${COLOR[e.side]} has fallen`, foes(e.side, ME) ? 'One rival left' : ''); Music.play('win'); }
        dirty = true;
      }
      else if (e.e === 'tower') {
        if (e.up < 0) { if (mine && NOTOWER[e.why]) say('No tower built. ' + NOTOWER[e.why], 'bad', e); }
        else if (e.up) { if (mine) { say('Your scout tower is lit. Troops near it obey at once.', 'good', e); Music.play('village'); } }
        else { for (let i = 0; i < 12; i++) puffs.push({ x: e.x + (Math.random() - 0.5) * 24, y: e.y - 16 + (Math.random() - 0.5) * 44, t: 0.4 + Math.random() * 0.6, c: ['#f0bd55', '#d9543a', '#8d8790'][i % 3] }); if (mine) { say('A scout tower has burned down.', 'bad', e); Music.play('alarm'); } else if (foes(e.side, ME)) say('A rival tower has burned down.', 'good', e); }
      }
      else if (e.e === 'market') { if (e.up) { if (mine) { say('Your market is open.', 'good', e); Music.play('village'); } } else { for (let i = 0; i < 14; i++) puffs.push({ x: e.x + (Math.random() - 0.5) * 44, y: e.y - 8 + (Math.random() - 0.5) * 30, t: 0.4 + Math.random() * 0.6, c: ['#f0bd55', '#d9543a', '#8d8790'][i % 3] }); if (mine) { say('Your market has burned down.', 'bad', e); Music.play('alarm'); shop = false; } else say(foes(e.side, ME) ? 'A rival market has burned down.' : `${COLOR[e.side]}’s market has burned down.`, foes(e.side, ME) ? 'good' : 'bad', e); } }
      else if (e.e === 'sub' && !mine) say(e.on ? `The computer now plays ${COLOR[e.side].toLowerCase()}.` : `${COLOR[e.side]} is back.`);
      else if (e.e === 'over') finish(e);
    }
    S.events.length = 0;
    if (S.over) return;
    const once = (k, at, f) => { if (S.t > at && S.t < at + 5 && !warned[k]) { warned[k] = 1; f(); } };
    once('ice', Sim.THAW - 30, () => { say('The ice breaks in 30 seconds. Get off the river!', 'bad'); Music.play('alarm'); });
    once('ice2', Sim.THAW - 10, () => { say('10 seconds until the ice breaks!', 'bad'); Music.play('alarm'); });
    for (const w of S.towers) if (w.side === ME && w.built >= 1 && S.t - (seenAt[w.id] || -99) > 40) {       // lookouts call out who is coming
      const n = S.units.filter(u => foes(u.side, ME) && u.type !== 'farmer' && Sim.dist(u, w) < 190).length; if (n) { seenAt[w.id] = S.t; say(`Tower: ${n} enemy ${n > 1 ? 'squads' : 'squad'} in sight.`, 'bad', w); Music.play('alarm'); }
    }
    const kg = Sim.kingOf(S, ME);                       // he does not defend himself, so warn at the first blow
    if (kg && !kg.fight && Math.abs(S.t - kingAt) > 12 && S.units.some(w => w.fight === kg.id && foes(w.side, ME))) { kingAt = S.t; say('Your king is under attack!', 'bad', kg); Music.play('alarm'); }
    if (S.t - alarmAt > 22) {
      const at = S.keeps[ME].hit ? S.keeps[ME] : S.villages.find(v => v.owner === ME && v.taker >= 0 && v.take > 0.05), pal = S.keeps.find(p => p.side !== ME && !foes(p.side, ME) && p.hit && p.hp > 0), k = Sim.kingOf(S, ME);
      const raid = Sim.farmersOf(S, ME).find(u => u.hp < u.max && S.units.some(w => foes(w.side, ME) && w.fight === u.id));
      if (raid) { alarmAt = S.t; say(digging(raid) ? 'Raiders are at your mine!' : 'Raiders are at your farm!', 'bad', raid); Music.play('alarm'); }
      else if (k && k.hp < k.max * 0.45 && !k._w) { alarmAt = S.t; say('Your king is badly hurt!', 'bad', k); Music.play('alarm'); }
      else if (at) { alarmAt = S.t; say(at.name ? `${at.name} is under attack.` : 'Your keep is under attack!', 'bad', at); Music.play('alarm'); }
      else if (pal) { alarmAt = S.t; say(`${COLOR[pal.side]}’s keep is under attack.`, 'bad', pal); Music.play('alarm'); }
    }
  }
  function finish(e) {
    const won = e.winner === (ME & 1), none = e.winner < 0; mode = 'look'; sel.clear(); if (!duel) store.set('save', null); $('#menu').hidden = true; $('#tip').hidden = true;
    Music.play(won ? 'win' : 'lose'); Record.end(S); $('#share').hidden = !Record.any(); $('#share').textContent = 'Share match record';
    const we = four ? 'Your team' : 'You', why = { king: won ? (four ? 'Both rival lords have fallen.' : 'The rival king is dead.') : four ? 'Both lords of your team have fallen.' : 'Your king has fallen.', keep: won ? (four ? 'Both rival lords have fallen.' : 'The rival keep lies in ruins.') : four ? 'Both lords of your team have fallen.' : 'Your keep lies in ruins.',
      villages: won ? `The year is over and more villages fly your ${four ? 'team’s flags' : 'flag'}.` : 'The year is over and the rivals hold more villages.', army: won ? 'Villages were even at the year’s end, but your army is stronger.' : 'Villages were even at the year’s end, but the rival army is stronger.',
      left: none ? 'The host left, so the match is over.' : won ? 'Your friend has left the field.' : 'You left the field.' }[e.why];
    const n = $('#end'); n.querySelector('h2').textContent = none ? 'Match over' : won ? 'Victory' : 'Defeat'; n.querySelector('p').textContent = why;
    const row = (k, x, y) => `<dt>${k}</dt><dd>${x}</dd><dd>${y}</dd>`, sum = (key, them) => S.sides.reduce((t, p, i) => t + (foes(i, ME) === them ? +p.stat[key] || 0 : 0), 0), line = (k, key) => row(k, sum(key, false), sum(key, true));
    n.querySelector('dl').innerHTML = row('', we, four ? 'Rivals' : 'Rival') + row('Villages held', Sim.teamOwns(S, ME), Sim.teamOwns(S, ME ^ 1)) + line('Squads raised', 'trained') + line('Squads lost', 'lost') + line('Riders sent', 'sent') + line('Riders cut down', 'ridersLost') + row('Time', mmss(S.t), '');
    setTimeout(() => { if (mode === 'look') n.hidden = false; }, 1600);
    $('#again').textContent = duel ? (four ? 'Play again' : 'Play your friend again') : 'Play another year'; $('#again').disabled = none; $('#leave').hidden = !duel;
  }

  // ----------------------------------------------------------------- flow
  function begin(state, fresh) {
    if (!duel) ME = 0;
    S = state || Sim.newMatch(four ? { map: 'teams', level, fog, bots: [false, true, true, true], gentle: [false, false, true, false] } : { map: land, level, fog });
    if (duel && !duel.host) Record.stop(); else Record.start(S, ME, VERSION, !state || !!fresh);
    Sim.load(S.map); four = S.sides.length > 2; WW = Sim.W * T; WH = Sim.H * T; miniLand = null;
    mini.width = Sim.W * 3; mini.height = Sim.H * 3; const mw = Math.min(104, Sim.W * 2); stage.style.setProperty('--mw', mw + 'px'); stage.style.setProperty('--mh', mw * Sim.H / Sim.W + 'px'); mode = 'play'; sel.clear(); shop = false; men = new Map(); lit = new Set(); shade.w = 0; shade.on = false; fallen = []; shots = []; pings = []; puffs = []; ground = fade = null; warned = {}; seenAt = {}; alarmAt = S.t; dirty = true;
    Object.assign(tips, { on: store.get('tips') !== 'done' && (!state || !!fresh), i: 0, at: clock, orders: 0, king: false, first: firstTip() });
    for (const k of ['#title', '#menu', '#end', '#friend']) $(k).hidden = true; $('#mhead').textContent = duel ? 'Menu' : 'Paused'; $('#mnote').hidden = !duel; $('#news').innerHTML = '';
    cam.s = 0; size(); const k = Sim.kingOf(S, ME) || S.keeps[ME]; cam.x = k.x; cam.y = k.y + (tips.on ? Math.min(50, vh * 0.16) + (ME & 1 ? 20 : 0) : ME & 1 ? 30 : -30); cam.to = null; Music.start(); Music.season(Sim.seasonAt(S.t));
    if (!state || fresh) banner(duel || four ? `You are ${COLOR[ME].toLowerCase()}` : 'Spring', four ? `${COLOR[ME ^ 2]} is your ally. Both ${ME & 1 ? 'southern' : 'northern'} kings are rivals${S.fog ? '. Fog hides troops out of your sight' : ''}` : S.fog ? 'Fog hides enemy troops out of your sight' : 'The river is in flood. Only the bridges cross it'); hud(); size();
  }
  const pack = () => S && !duel && !S.over && mode !== 'title' ? JSON.stringify(S) : null;
  function unpack(s) { try { const o = JSON.parse(s); return o && o.v === 5 && !o.over ? o : null; } catch (e) { return null; } }
  function pause(yes) { if (yes && mode === 'play') { mode = 'menu'; $('#menu').hidden = false; keep(); } else if (!yes && mode === 'menu') { mode = 'play'; $('#menu').hidden = true; Music.start(); } }
  function keep() { const s = pack(); if (s) store.set('save', s); }
  $('#learn').onclick = () => Guide.open(); $('#learn2').onclick = () => Guide.open();
  function toTitle() { hangUp(); mode = 'title'; S = null; ME = 0; four = store.get('four') === '1'; seg(); for (const k of ['#menu', '#end', '#friend']) $(k).hidden = true; $('#title').hidden = false; $('#resume').hidden = !unpack(store.get('save')); }
  const seg = () => { [...$('#level').children].forEach((b, i) => b.setAttribute('aria-pressed', i === level)); [...$('#mode').children].forEach((b, i) => b.setAttribute('aria-pressed', !!i === four)); for (const f of document.querySelectorAll('.fog')) [...f.children].forEach((b, i) => b.setAttribute('aria-pressed', !!i === fog)); for (const f of document.querySelectorAll('.land')) [...f.children].forEach((b, i) => b.setAttribute('aria-pressed', LANDS[i] === land)); $('#title .land').hidden = four; };
  for (const f of document.querySelectorAll('.fog')) [...f.children].forEach((b, i) => b.onclick = () => { fog = !!i; store.set('fog', i); seg(); });
  for (const f of document.querySelectorAll('.land')) [...f.children].forEach((b, i) => b.onclick = () => { land = LANDS[i]; store.set('land', land); seg(); });
  [...$('#mode').children].forEach((b, i) => b.onclick = () => { four = !!i; store.set('four', i); seg(); });
  [...$('#level').children].forEach((b, i) => b.onclick = () => { level = i; store.set('level', i); seg(); });
  $('#start').onclick = () => { store.set('save', null); begin(); };
  $('#resume').onclick = () => { const s = unpack(store.get('save')); s ? begin(s) : toTitle(); };
  $('#pause').innerHTML = img('bars', 24); $('#pause').onclick = () => mode === 'look' ? $('#end').hidden = false : pause(true); $('#back').onclick = () => pause(false);
  $('#quit').onclick = () => { if (duel) { const l = link; for (const t of [0, 200, 500]) setTimeout(() => l && l.send({ k: 'quit' }), t); link = null; setTimeout(() => l && l.close(), 900); } else store.set('save', null); toTitle(); };
  $('#again').onclick = () => duel ? again() : toTitle(); $('#leave').onclick = () => $('#quit').onclick(); $('#look').onclick = () => { $('#end').hidden = true; };
  $('#share').onclick = () => Record.share().then(r => { if (r === 'saved') $('#share').textContent = 'Saved as reign-match.txt'; });
  const labels = () => { $('#tmusic').textContent = 'Music ' + (Music.on.music ? 'on' : 'off'); $('#tsound').textContent = 'Sounds ' + (Music.on.sound ? 'on' : 'off'); };
  for (const k of ['music', 'sound']) { if (store.get(k) === '0') Music.set(k, false); $('#t' + k).onclick = () => { Music.set(k, !Music.on[k]); store.set(k, Music.on[k] ? '1' : '0'); labels(); }; }
  document.addEventListener('visibilitychange', () => {
    if (link && !document.hidden) link.wake();
    if (duel) { tell({ k: 'hold', on: document.hidden }); duel.heard = performance.now(); if (duel.host) duel.friends.forEach(f => { f.heard = duel.heard; }); } else if (document.hidden) pause(true);
    Music.sleep(document.hidden);
  });
  addEventListener('pagehide', keep); addEventListener('pageshow', e => { if (link) link.wake(); else if (e.persisted) freshen(); });

  // -------------------------------------------------------- playing friends
  // The host's browser runs the match and sends the field to everyone about
  // four times a second. Guests send orders, and guess the motion in between.
  const VERSION = 33, PROTO = 33, WEB = 'https://joikerlol.github.io/riders-and-seasons/', TAKEOVER = 20000;
  let lobby = null;                                   // { four, seats: per side 'host', a guest's name, or '' for the computer }
  const status = (t, bad) => { const p = $('#fstat'); p.textContent = t; p.className = bad ? 'bad' : ''; };
  function friendly(yes) {
    $('#friend').hidden = !yes; if (!yes) return;
    const inApp = /claude/.test(location.hostname), can = !inApp && Net.able;
    $('#fpick').hidden = !can; $('#fhost').hidden = $('#fseats').hidden = $('#go').hidden = true; $('#fweb').hidden = can; $('#fweb a').hidden = !inApp; $('#fweb a').href = WEB;
    $('#fweb p').textContent = inApp ? 'Friend matches run on the web version of the game. Open it in Safari or Chrome:' : 'This browser cannot connect to friends. A newer version of Safari or Chrome can.'; status(''); $('#fdiag').textContent = 'Version ' + VERSION;
  }
  function mark(code) { try { history.replaceState(null, '', location.pathname + location.search + (code ? '#join-' + code : '')); } catch (e) {} }   // so a reload can rejoin
  function hangUp() { $('#wait').hidden = true; lobby = null; if (!link && !duel) return; if (link) link.close(); link = duel = null; mark(''); }
  function tell(m) {
    if (!link) return false; if (duel) m.g = duel.no;
    if (m.k === 'o' || m.k === 't') { m.n = ++duel.seq; duel.sentAt = performance.now(); duel.todo.push({ m, at: duel.sentAt }); link.send(m); return true; }   // sent again until the host confirms it
    return link.send(m);
  }
  function connect(seats, code) {                     // seats: 2 or 4 to host, or 0 to join with a code
    if (link) link.close(); Music.start(); lobby = null; const host = seats > 0;
    if (host) lobby = { four: seats > 2, seats: ['host'].concat(Array(seats - 1).fill('')), at: 0 };
    const only = f => (...a) => { if (link === me) f(...a); }, on = {
      ready: only(c => { if (!host || duel) return; $('#fpick').hidden = true; $('#fhost').hidden = false; $('#fcode').textContent = c; status(lobby.four ? 'Start when everyone you want is here.' : 'Waiting for your friend to join. You can leave to send the code, then come back here.'); showSeats(); }),
      waiting: only((ms, reached) => {
        if (duel || ms < 6000) return;
        if (!reached) status('Cannot reach the connection service yet. Still trying.', true);
        else if (!host) status('Still looking. Ask your friend to open the game and stay on the screen that shows the code.');
        else if ($('#fstat').className) status(lobby.four ? 'Start when everyone you want is here.' : 'Waiting for your friend to join.');
      }),
      info: only(t => { if (!duel) $('#fdiag').textContent = `Version ${VERSION}, ${t}`; }),
      open: only(who => host ? arrive(who) : duel ? (duel.heard = performance.now()) : status('Found your friend. Starting the match.')),
      fail: only(why => {
        if (host && why === 'version') return status('A friend has an older version of the game. Ask them to reload the page.', true);
        if (duel) return; link.close(); link = lobby = null; friendly(true);
        status(why === 'busy' ? 'That match is already full.' : 'You are on different versions of the game. Everyone reload the page, then try again.', true);
      }),
      data: only((m, who) => host ? fromGuest(m, who) : fromHost(m))
    };
    const me = link = host ? Net.host(PROTO, seats - 1, on) : Net.join(code, PROTO, on);
  }

  // ------------------------------------------------ the host's side of the line
  const newFriend = seat => ({ seat, ack: 0, got: 0, heard: performance.now(), away: false, bad: 0, ready: false });
  function arrive(who) {
    if (duel) {
      const f = duel.friends.get(who), open = i => i !== ME && S.sides[i] && S.sides[i].bot && !S.sides[i].out, was = lobby.was && lobby.was[who], free = f ? -1 : open(was) ? was : S.sides.findIndex((p, i) => open(i)); duel.at = 0;   // his old seat first
      if (f) { f.heard = performance.now(); f.away = false; }
      else if (four && free >= 0 && !S.over) { duel.friends.set(who, newFriend(free)); S.sides[free].bot = false; lobby.seats[free] = who; S.events.push({ e: 'sub', side: free, on: 0 }); }   // a friend may drop in on a computer's seat
      return;
    }
    if (!lobby.seats.includes(who)) { const i = (lobby.four ? [2, 1, 3, 0] : [1]).find(i => !lobby.seats[i]); if (i == null) return; lobby.seats[i] = who; }
    if (!lobby.four) return duelStart();
    lobby.at = 0; showSeats(); Music.play('deliver');
  }
  function fromGuest(m, who) {
    if (!duel) { if (m.k === 'seat') sit(who, m.i | 0); if (m.k === 'quit') { leave(who); } return; }
    const f = duel.friends.get(who); if (!f) return;
    f.heard = performance.now(); f.away = m.k === 'hold' && !!m.on;
    if (m.k === 'quit') return gone(who, f);
    if (m.g !== duel.no) return;
    if (m.k === 'p') { f.got = Math.max(f.got, +m.e || 0); if (m.r && !f.ready) { f.ready = true; if (!four) wants(); if (!four && duel.mine) duelStart(); } }
    else if (!S.over && (m.k === 'o' || m.k === 't')) {
      duel.at = 0;                                    // answer at once
      if (m.n !== f.ack + 1) return; f.ack = m.n; const side = f.seat;
      if (m.k === 't') { if (['farmer', 'spear', 'archer', 'knight', 'trebuchet', ...Sim.DEALS].includes(m.t)) Sim.train(S, side, m.t); return; }
      const o = m.o || {}, ids = Array.isArray(m.ids) ? m.ids.filter(i => { const u = typeof i === 'number' && Sim.entity(S, i); return u && u.side === side; }).slice(0, 30) : [], t = o.kind === 'attack' && Sim.entity(S, o.tid);
      if (o.kind === 'go' && isFinite(o.x) && isFinite(o.y)) Sim.issue(S, side, ids, { kind: 'go', x: clamp(+o.x, 8, WW - 8), y: clamp(+o.y, 8, WH - 8) });
      else if (t && foes(t.side, side)) Sim.issue(S, side, ids, { kind: 'attack', tid: t.id }); else if (o.kind === 'back' || o.kind === 'join' || o.kind === 'tower' && ids.length === 1 || o.kind === 'out' || o.kind === 'stance') Sim.issue(S, side, ids, { kind: o.kind, v: o.v === 'a' ? 'a' : 'd' });
    }
  }
  function gone(who, f) {                             // a guest gave up
    duel.friends.delete(who); link.drop(who); lobby.seats[f.seat] = ''; (lobby.was = lobby.was || {})[who] = f.seat;
    if (four) { Object.assign(S.sides[f.seat], { bot: true, sub: false, lvl: 1, boost: 1 }); S.events.push({ e: 'sub', side: f.seat, on: 1 }); return; }
    if (!S.over) { S.over = { winner: ME & 1, why: 'left' }; S.events.push({ e: 'over', winner: ME & 1, why: 'left' }); }
    duel.gone = true; setTimeout(() => { $('#again').disabled = true; $('#again').textContent = 'Your friend has left'; }, 0);
  }
  function leave(who) { const i = lobby.seats.indexOf(who); if (i >= 0) lobby.seats[i] = ''; link.drop(who); showSeats(); }
  function sit(who, i) { if (!lobby || !lobby.four || i < 0 || i > 3 || lobby.seats[i]) return; const old = lobby.seats.indexOf(who); if (old < 0) return; lobby.seats[old] = ''; lobby.seats[i] = who; lobby.at = 0; showSeats(); }
  function duelStart() {
    const seats = lobby.seats, held = team => seats.some((w, i) => w && (i & 1) === team), n = duel ? duel.no + 1 : 1;
    ME = seats.indexOf('host'); duel = { host: true, no: n, friends: new Map(), heard: performance.now(), at: 0, out: [], count: 0 };
    seats.forEach((w, i) => { if (w && w !== 'host') duel.friends.set(w, newFriend(i)); });
    begin(Sim.newMatch({ map: lobby.four ? 'teams' : land, level, fog, bots: seats.map(w => !w), gentle: seats.map((w, i) => held(i & 1)) }), true);
  }

  // ----------------------------------------------- a guest's side of the line
  function fromHost(m) {
    if (duel) { duel.heard = performance.now(); duel.away = m.k === 'hold' && !!m.on; }
    if (m.k === 's' && m.s && m.seats && m.seats[link.me] != null) receive(m);
    else if (m.k === 'l' && !duel && Array.isArray(m.seats)) { lobby = { four: true, seats: m.seats.slice(0, 4).map(String), at: 0, guest: true }; $('#fpick').hidden = true; status('Waiting for the host to start.'); showSeats(); }
    else if (m.k === 'quit') {
      if (!duel) { hangUp(); friendly(true); return status('The host closed the match.', true); }
      const w = four ? -1 : ME & 1; duel.gone = true; if (!S.over) { S.over = { winner: w, why: 'left' }; duel.inbox.push({ e: 'over', winner: w, why: 'left' }); }
      setTimeout(() => { $('#again').disabled = true; $('#again').textContent = 'The host has left'; }, 50);
    }
  }
  function receive(m) {
    const now = performance.now(), ack = m.a && +m.a[link.me] || 0;
    if (!duel || duel.no !== m.m) {
      ME = m.seats[link.me] & 3; mark(link.code); duel = { host: false, no: m.m, seq: ack, got: 0, todo: [], heard: now, inbox: [], away: false }; m.s.events = [];
      for (const e of m.e || []) duel.got = Math.max(duel.got, e.i); if (m.s.over) duel.inbox.push(Object.assign({ e: 'over' }, m.s.over)); begin(m.s, true);
    }
    for (const e of Array.isArray(m.e) ? m.e : []) if (e && e.i > duel.got) { duel.got = e.i; duel.inbox.push(e.v); }
    duel.todo = duel.todo.filter(t => t.m.n > ack); duel.w = m.w | 0; if (m.r && !four) wants();
    if (ack < duel.seq && now - duel.sentAt < 1500) return;      // sent before our last order arrived
    m.s.events = []; S = m.s; duel.stop = false;
  }
  function guess() {                                  // a guest's own step, until the host's next word
    if (duel.stop) return; const before = S.units; Sim.step(S); S.events.length = 0;
    if (S.over) { S.over = null; S.units = before; duel.stop = true; }
  }

  // ------------------------------------------------------------- both of them
  function showSeats() {
    const on = !!lobby && lobby.four, all = on ? lobby.seats : [], me = link && link.me, pals = all.filter(w => w && w !== 'host').sort();
    $('#fseats').hidden = !on; $('#go').hidden = !on || !!lobby.guest; if (!on) return;
    const seat = i => { const w = all[i], who = w === me ? 'You' : w === 'host' ? 'The host' : w ? 'Friend ' + (pals.length > 1 ? pals.indexOf(w) + 1 : '') : 'Computer'; return `<button data-i="${i}" class="${w === me ? 'me' : ''}" style="--c:${TEAM[i].T}">${who}<small>${COLOR[i]}</small></button>`; };
    put($('#seats'), '<span>North team</span>' + seat(3) + seat(1) + '<span>South team</span>' + seat(0) + seat(2));
  }
  function lobbyTick(now) {                           // while people are gathering
    if (!lobby || !link || duel || now - lobby.at < 1000) return; lobby.at = now;
    if (lobby.guest) return void link.send({ k: 'p' });
    for (const w of lobby.seats) if (w && w !== 'host' && !link.up(w) && !document.hidden) leave(w);
    if (lobby.four) link.send({ k: 'l', seats: lobby.seats });
  }
  function wants() { if (!duel.mine && !duel.theirs && S.over) $('#again').textContent = 'Your friend is ready. Play again'; duel.theirs = true; }
  function again() {
    if (duel.host && four) return duelStart();
    duel.mine = true; $('#again').disabled = true; $('#again').textContent = four ? 'Waiting for the host' : 'Waiting for your friend'; if (duel.theirs && duel.host) duelStart();
  }
  function talk(now) {                                // true while the match must wait
    let text = ''; duel.wait = 0;
    if (mode !== 'look' && !duel.gone) {
      if (duel.host) duel.friends.forEach((f, who) => {
        const p = S.sides[f.seat], bad = f.away || !link.up(who) || now - f.heard > 3000; if (!bad) { f.bad = 0; if (p.sub) { p.sub = false; S.events.push({ e: 'sub', side: f.seat, on: 0 }); } return; }
        f.bad = f.bad || now; if (p.out || p.sub) return;
        if (four && now - f.bad > TAKEOVER) { p.sub = true; S.events.push({ e: 'sub', side: f.seat, on: 1 }); return; }
        duel.wait = f.seat + 1; text = four ? `Waiting for ${COLOR[f.seat].toLowerCase()}. The computer steps in after 20 seconds.` : f.away ? 'Your friend has stepped away. The match will wait.' : link.up(who) ? 'Waiting for your friend.' : 'Connection lost. Trying to reach your friend again.';
      });
      else if (duel.away) text = four ? 'The host has stepped away. The match will wait.' : 'Your friend has stepped away. The match will wait.';
      else if (!link || !link.up()) text = `Connection lost. Trying to reach ${four ? 'the host' : 'your friend'} again.`;
      else if (now - duel.heard > 3000) text = `Waiting for ${four ? 'the host' : 'your friend'}.`;
      else if (duel.w && duel.w - 1 !== ME) text = `Waiting for ${(COLOR[duel.w - 1] || 'a player').toLowerCase()}.`;
    }
    $('#wait').hidden = !text; if (text && $('#wait').textContent !== text) $('#wait').textContent = text;
    return !!text;
  }
  function relay(now) {
    if (document.hidden) return;
    if (!duel.host) {
      if (now - (duel.at || 0) > 500) { duel.at = now; tell({ k: 'p', e: duel.got, r: duel.mine ? 1 : 0 }); }
      for (const t of duel.todo) if (now - t.at > 700) { t.at = now; link && link.send(t.m); }
      S.events = duel.inbox; duel.inbox = []; return;
    }
    for (const v of S.events) duel.out.push({ i: ++duel.count, v });
    let seen = duel.count; const seats = {}, acks = {};
    duel.friends.forEach((f, who) => { seats[who] = f.seat; acks[who] = f.ack; if (now - f.heard < 9000) seen = Math.min(seen, f.got); });
    duel.out = duel.out.filter(e => e.i > seen).slice(-60);      // events repeat until every guest confirms them
    if (now - duel.at < (four ? 300 : 260) || !link || !duel.friends.size) return; duel.at = now;
    const short = (u, n) => Object.assign({}, u, { path: u.path.slice(0, n) });
    const s = Object.assign({}, S, { events: [], units: S.units.map(u => short(u, 4)), riders: S.riders.map(r => short(r, 8)), sides: S.sides.map(p => Object.assign({}, p, { ai: {} })) });
    link.send({ k: 's', m: duel.no, seats, a: acks, r: duel.mine ? 1 : 0, w: duel.wait | 0, e: duel.out, s });
  }
  $('#duel').onclick = () => friendly(true);
  $('#fclose').onclick = () => { if (link) { const l = link; l.send({ k: 'quit' }); link = null; setTimeout(() => l.close(), 400); } hangUp(); friendly(false); };
  for (const [id, n] of [['#host1', 2], ['#host2', 4]]) $(id).onclick = () => { status('Setting up your match.'); connect(n); };
  $('#go').onclick = () => { if (lobby && link && !duel) duelStart(); };
  $('#seats').onclick = e => { const b = e.target.closest('button'); if (!b || !lobby || !link) return; const i = +b.dataset.i; if (lobby.seats[i]) return; if (lobby.guest) link.send({ k: 'seat', i }); else sit('host', i); };
  const joinIt = () => { const c = Net.tidy($('#code').value); if (c.length < 5) return status('The code has five letters.', true); status('Looking for your friend.'); connect(0, c); };
  $('#joinit').onclick = joinIt; $('#code').onkeydown = e => { if (e.key === 'Enter') joinIt(); };
  $('#invite').onclick = () => {
    const url = location.origin + location.pathname + '?v=' + VERSION + '#join-' + link.code, done = () => status('Link copied. Send it to your friend and keep this page open.');
    if (navigator.share) navigator.share({ title: 'A Year to Reign', text: 'Play me in A Year to Reign. Code: ' + link.code, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => status(url)); else status(url);
  };

  let last = 0, acc = 0, hudAt = 0, saveAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000 || 0); last = now; clock += dt;
    if (mode === 'title') { lobbyTick(now); Title($('#scene'), calm ? 3 : clock); return; }
    const held = duel && talk(now), live = !held && (mode === 'play' || duel && mode === 'menu');
    if (live) {
      acc += dt;
      while (acc >= Sim.STEP) { acc -= Sim.STEP; if (duel && !duel.host) guess(); else { S.sides.forEach((p, i) => { if (p.bot || p.sub) AI.run(S, i); }); Sim.step(S); Record.tick(S); } if (S.over) { acc = 0; break; } }
      for (const id of sel) if (!Sim.entity(S, id)) sel.delete(id);
    }
    if (duel) relay(now);
    news(); if (live || mode === 'look') moveMen(dt); frameCam(dt); Art.prepare(Sim.seasonAt(S.t + 40), Sim.riverAt(S.t + 40), 3); draw(live || mode === 'look' ? dt : 0);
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
    const l = store.get('level'); level = l == null ? 1 : clamp(+l || 0, 0, 2); four = store.get('four') === '1'; fog = store.get('fog') !== '0'; land = LANDS.includes(store.get('land')) ? store.get('land') : LANDS[0]; seg(); labels(); toTitle();
    const s = data && data.save && unpack(data.save); if (s) { begin(s); pause(true); }
    if (!s) invited(); freshen();
    addEventListener('hashchange', () => { if (mode === 'title' && !link) invited(); });
    requestAnimationFrame(frame);
  }
  const hot = self.claude && self.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save: pack() }));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  self.__game = { get S() { return S; }, get link() { return link; }, get duel() { return duel; }, get shop() { return shop; }, get lobby() { return lobby; }, get ME() { return ME; }, get mode() { return mode; }, get sel() { return sel; }, cam, hud, toScreen: p => { const r = stage.getBoundingClientRect(); return { x: r.left + (p.x - cam.x + vw / 2) * cam.s / dpr, y: r.top + (p.y - cam.y + vh / 2) * cam.s / dpr }; } };
}
