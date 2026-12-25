// Riders and Seasons: game rules. No drawing or sound in here, so the same
// code runs in the browser and in the Node match simulator (tools/simulate.js).
// The whole match lives in one plain JSON object, which is what makes saving easy.
(function (root) {
  'use strict';

  const T = 16, W = 36, H = 60;            // tile size and map size in tiles
  const STEP = 0.05;                       // seconds of game time per step
  const SEASON = 240, YEAR = SEASON * 4;   // one match is one 16 minute year
  const FREEZE = SEASON * 3 + 20;          // the river turns to ice
  const THAW = YEAR - 45;                  // the ice breaks
  const COMMAND = 108;                     // orders inside this radius are instant
  const RIDERS = 4, RIDER_SPEED = 95, RIDER_HP = 12, RIDER_RESPAWN = 25;
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

  const TYPES = {
    spear:  { name: 'Spearmen', men: 10, hp: 10, dps: 0.5,  speed: 22, range: 20, aggro: 70, cost: 60,  food: 15, power: 1,
              vs: { knight: 2.2, archer: 1, spear: 1, king: 1, keep: 1 } },
    archer: { name: 'Archers',  men: 8,  hp: 7,  dps: 0.5,  speed: 23, range: 88, aggro: 105, cost: 80, food: 15, power: 1.15,
              vs: { spear: 1.5, archer: 1, knight: 0.6, king: 0.8, keep: 0.3 } },
    knight: { name: 'Knights',  men: 6,  hp: 21, dps: 1.15, speed: 38, range: 20, aggro: 80, cost: 130, food: 30, power: 1.9,
              vs: { archer: 1.8, spear: 0.7, knight: 1, king: 1, keep: 0.6 } },
    king:   { name: 'King',     men: 1,  hp: 260, dps: 7,   speed: 36, range: 20, aggro: 40, cost: 0, food: 0, power: 0.8,
              vs: { spear: 1, archer: 1.2, knight: 1, king: 1, keep: 0.6 } }
  };
  const KEEP_HP = 1800, KEEP_RANGE = 120, KEEP_DPS = 13;
  const SHELTER = 95, SHELTERED = 0.45;        // a king this close to his keep takes 45% damage
  const FOOD_YIELD = [0.16, 0.22, 0.56, 0];     // per village per second, by season
  const KEEP_FOOD = [0.32, 0.32, 0.45, 0.1];
  const EAT = 0.2;                             // per squad per second
  const GOLD_KEEP = 0.72, GOLD_VILLAGE = 0.3;

  // ---------------------------------------------------------------- the map
  // The lower half is written out; the upper half is the same thing turned
  // 180 degrees, so neither side has the better ground.
  const VILLAGES = [
    { name: 'Ashby',   tx: 8,  ty: 45 }, { name: 'Oakham',  tx: 27, ty: 42 }, { name: 'Millbrook', tx: 12, ty: 35 },
    { name: 'Thorne',  tx: 27, ty: 14 }, { name: 'Westerly', tx: 8, ty: 17 }, { name: 'Fenwick',   tx: 23, ty: 24 }
  ];
  const KEEPS = [{ tx: 17.5, ty: 52 }, { tx: 17.5, ty: 7 }];
  const half = [
    [[17.5, 53], [17.5, 47], [17.5, 40], [17.5, 29.5]],
    [[17.5, 48], [13, 47], [8, 46]],
    [[17.5, 45], [22, 44], [27, 43]],
    [[17.5, 38], [15, 37], [12, 36]],
    [[8, 46], [5.5, 41], [5.5, 29.5]],
    [[27, 43], [29.5, 38], [29.5, 29.5]]
  ];
  const ROADS = half.concat(half.map(l => l.map(p => [35 - p[0], 59 - p[1]])));
  const riverY = x => 29.5 + 2.2 * Math.sin((x - 17.5) * 0.28);   // in tiles
  const GRASS = 0, TREE = 1, RIVER = 2, BRIDGE = 3, FORD = 4, ROAD = 5, WALL = 6;

  function segDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - a[0] - dx * k, py - a[1] - dy * k);
  }
  function roadDist(x, y) {
    let d = 99;
    for (const l of ROADS) for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, y, l[i - 1], l[i]));
    return d;
  }
  function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), s = v => v * v * (3 - 2 * v);
    const fx = s(x - xi), fy = s(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  const grid = new Uint8Array(W * H);
  (function build() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lower = y >= 30, mx = lower ? x : 35 - x, my = lower ? y : 59 - y;
      const rd = roadDist(x, y), inRiver = Math.abs(y - riverY(x)) < 1.7;
      let v = GRASS;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      if (inRiver) v = (x === 17 || x === 18) ? BRIDGE : (x === 5 || x === 6 || x === 29 || x === 30) ? FORD : RIVER;
      else if (rd < 0.75) v = ROAD;
      else if (edge) v = TREE;
      else {
        const nearV = VILLAGES.some(q => Math.abs(q.tx - x) < 4 && Math.abs(q.ty - y) < 4);
        const nearK = KEEPS.some(q => Math.hypot(q.tx - x, q.ty - y) < 7);
        const shore = Math.abs(y - riverY(x)) < 3;
        if (!nearV && !nearK && !shore && rd > 1.6 && noise(mx * 0.27 + 40, my * 0.27 + 7) > 0.57) v = TREE;
      }
      grid[y * W + x] = v;
    }
    for (const k of KEEPS) for (let y = -1; y <= 0; y++) for (let x = 0; x < 4; x++) grid[(k.ty + y) * W + 16 + x] = WALL;
    for (const v of VILLAGES) for (let x = -1; x <= 1; x++) grid[(v.ty - 2) * W + v.tx + x] = WALL;
  })();

  const seasonAt = t => Math.min(3, Math.floor(t / SEASON));
  const riverAt = t => t < SEASON ? 'flood' : t < FREEZE ? 'low' : t < THAW ? 'ice' : 'flood';
  function tileAt(x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    return tx < 0 || ty < 0 || tx >= W || ty >= H ? TREE : grid[ty * W + tx];
  }
  function open(v, river) {
    if (v === TREE || v === WALL) return false;
    if (v === RIVER) return river === 'ice';
    if (v === FORD) return river !== 'flood';
    return true;
  }
  function openTile(tx, ty, river) { return tx >= 0 && ty >= 0 && tx < W && ty < H && open(grid[ty * W + tx], river); }
  function nearestOpen(x, y, river) {
    const cx = Math.max(0, Math.min(W - 1, Math.floor(x / T))), cy = Math.max(0, Math.min(H - 1, Math.floor(y / T)));
    if (openTile(cx, cy, river)) return { x, y };
    let best = null, bd = 1e9;
    for (let r = 1; r < 9 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !openTile(cx + dx, cy + dy, river)) continue;
      const px = (cx + dx + 0.5) * T, py = (cy + dy + 0.5) * T, d = Math.hypot(px - x, py - y);
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    return best || { x, y };
  }

  // A* over tiles. Always returns a route, to the closest reachable tile if need be.
  const gs = new Float32Array(W * H), from = new Int32Array(W * H), shut = new Uint8Array(W * H);
  function findPath(x0, y0, x1, y1, river) {
    const goal = nearestOpen(x1, y1, river), start = nearestOpen(x0, y0, river);
    const sx = Math.floor(start.x / T), sy = Math.floor(start.y / T), ex = Math.floor(goal.x / T), ey = Math.floor(goal.y / T);
    gs.fill(1e9); shut.fill(0); from.fill(-1);
    const heap = [], push = (f, i) => {
      let c = heap.push([f, i]) - 1;
      while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
    }, pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let p = 0; ;) {
          let c = p * 2 + 1; if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[p][0] <= heap[c][0]) break;
          [heap[p], heap[c]] = [heap[c], heap[p]]; p = c;
        }
      }
      return top;
    };
    const h = (x, y) => { const a = Math.abs(x - ex), b = Math.abs(y - ey); return (Math.max(a, b) + 0.41 * Math.min(a, b)) * 0.8; };
    const si = sy * W + sx; gs[si] = 0; push(h(sx, sy), si);
    let best = si, bh = h(sx, sy);
    while (heap.length) {
      const i = pop()[1]; if (shut[i]) continue; shut[i] = 1;
      const x = i % W, y = (i / W) | 0, hh = h(x, y);
      if (hh < bh) { bh = hh; best = i; }
      if (x === ex && y === ey) { best = i; break; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy || !openTile(x + dx, y + dy, river)) continue;
        if (dx && dy && (!openTile(x + dx, y, river) || !openTile(x, y + dy, river))) continue;
        const n = (y + dy) * W + x + dx; if (shut[n]) continue;
        const v = grid[n], c = gs[i] + (dx && dy ? 1.41 : 1) * (v === ROAD || v === BRIDGE ? 0.8 : 1);
        if (c < gs[n]) { gs[n] = c; from[n] = i; push(c + h(x + dx, y + dy), n); }
      }
    }
    const tiles = []; for (let i = best; i >= 0; i = from[i]) tiles.push(i);
    tiles.reverse();
    const pts = tiles.map(i => ({ x: (i % W + 0.5) * T, y: (((i / W) | 0) + 0.5) * T }));
    if (pts.length) { pts[0] = { x: x0, y: y0 }; if (best === ey * W + ex) pts.length > 1 ? pts[pts.length - 1] = goal : pts.push(goal); }
    // Cut corners where the straight line stays on the same kind of ground.
    const out = []; let a = 0;
    while (a < pts.length - 1) {
      let b = a + 1;
      while (b + 1 < pts.length && clear(pts[a], pts[b + 1], river)) b++;
      out.push(pts[b]); a = b;
    }
    return out;
  }
  function clear(a, b, river) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 5), k0 = tileAt(b.x, b.y) === ROAD;
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      for (const o of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) if (i && i < n && !open(tileAt(x + o[0], y + o[1]), river)) return false;
      if ((tileAt(x, y) === ROAD) !== k0) return false;
    }
    return true;
  }

  // ------------------------------------------------------------ match state
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function rnd(S) {
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    let r = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }
  function newMatch(opts) {
    opts = opts || {};
    const S = { v: 1, t: 0, n: 10, seed: opts.seed || (Date.now() & 0x7fffffff), level: opts.level == null ? 1 : opts.level, versus: !!opts.versus,
      units: [], riders: [], events: [], over: null, river: 'flood',
      keeps: KEEPS.map((k, i) => ({ id: i + 1, side: i, type: 'keep', x: (k.tx + 0.5) * T, y: (k.ty + 0.5) * T, hp: KEEP_HP, max: KEEP_HP, aim: 0 })),
      villages: VILLAGES.map((v, i) => ({ i, name: v.name, x: (v.tx + 0.5) * T, y: (v.ty + 0.5) * T, owner: i === 0 ? 0 : i === 3 ? 1 : -1, taker: -1, take: 0 })),
      sides: [0, 1].map(() => ({ gold: 90, food: 85, free: RIDERS, respawn: [], queue: [], ai: {}, hungry: false,
        stat: { trained: 0, lost: 0, ridersLost: 0, ridersCut: 0, sent: 0 } })) };
    for (let s = 0; s < 2; s++) {
      const k = S.keeps[s], d = s ? 1 : -1;
      addUnit(S, s, 'king', k.x, k.y + d * 66);
      addUnit(S, s, 'spear', k.x - 34, k.y + d * 78);
      addUnit(S, s, 'spear', k.x + 34, k.y + d * 78);
      addUnit(S, s, 'archer', k.x, k.y + d * 102);
    }
    return S;
  }
  function addUnit(S, side, type, x, y) {
    const d = TYPES[type], p = nearestOpen(x, y, S.river);
    const u = { id: ++S.n, side, type, x: p.x, y: p.y, hp: d.men * d.hp, max: d.men * d.hp, mode: 'hold', gx: p.x, gy: p.y,
      path: [], tid: 0, foe: 0, fight: 0, stamp: 0, calm: 0, look: rnd(S) * 0.3, repath: 0, face: side ? 1 : -1, moving: false, cold: false };
    S.units.push(u); return u;
  }
  const kingOf = (S, s) => S.units.find(u => u.side === s && u.type === 'king');
  const squadsOf = (S, s) => S.units.filter(u => u.side === s && u.type !== 'king');
  const entity = (S, id) => id < 10 ? S.keeps.find(k => k.id === id && k.hp > 0) : S.units.find(u => u.id === id);
  const menOf = u => Math.ceil(u.hp / TYPES[u.type].hp);
  const owned = (S, s) => S.villages.filter(v => v.owner === s).length;
  const capOf = (S, s) => 4 + owned(S, s);
  const powerOf = u => TYPES[u.type].power * u.hp / u.max;
  function income(S, s) {
    const q = seasonAt(S.t), o = owned(S, s), n = squadsOf(S, s).length;
    return { gold: GOLD_KEEP + GOLD_VILLAGE * o, food: KEEP_FOOD[q] + FOOD_YIELD[q] * o - EAT * n * (q === 3 ? 1.35 : 1) };
  }
  function whyNot(S, side, type) {             // what stops this side raising a squad, if anything
    const d = TYPES[type], p = S.sides[side];
    return S.over || p.gold < d.cost ? 'gold' : squadsOf(S, side).length >= capOf(S, side) ? 'cap' : p.food < d.food ? 'food' : null;
  }
  function train(S, side, type) {
    const d = TYPES[type], p = S.sides[side], no = whyNot(S, side, type); if (no) return no;
    p.gold -= d.cost; p.food -= d.food; p.stat.trained++;
    const k = S.keeps[side], dir = side ? 1 : -1, n = p.stat.trained;
    const u = addUnit(S, side, type, k.x + ((n * 37) % 90) - 45, k.y + dir * (38 + (n % 2) * 24));
    S.events.push({ e: 'trained', side, id: u.id, x: u.x, y: u.y });
    return u;
  }

  // ----------------------------------------------------------------- orders
  // order = { kind:'go', x, y } | { kind:'attack', tid } | { kind:'back' } | { kind:'join' }
  // Squads near the king obey at once. The rest wait for a rider.
  function issue(S, side, ids, order) {
    const king = kingOf(S, side), p = S.sides[side];
    if (!king || S.over) return { near: 0, far: 0 };
    order = Object.assign({}, order, { stamp: ++S.n });
    const us = ids.map(i => entity(S, i)).filter(u => u && u.side === side && u.type !== 'keep');
    if (order.kind === 'go') {
      // Give each squad its own place, so they do not all stand on one spot.
      order.slots = {};
      const cols = Math.min(3, Math.ceil(Math.sqrt(us.length)));
      us.forEach((u, i) => {
        const row = (i / cols) | 0, inRow = Math.min(cols, us.length - row * cols), c = i % cols;
        order.slots[u.id] = nearestOpen(order.x + (c - (inRow - 1) / 2) * 36, order.y + row * 28 * (side ? -1 : 1), S.river);
      });
    }
    const far = [];
    for (const u of us) {
      if (u === king || dist(u, king) <= COMMAND) obey(S, u, order);
      else far.push(u.id);
      for (const q of p.queue) q.ids = q.ids.filter(i => i !== u.id);
    }
    p.queue = p.queue.filter(q => q.ids.length);
    if (!far.length) return { near: us.length, far: 0 };
    let queued = false;
    if (p.free > 0) sendRider(S, side, far, order); else { p.queue.push({ ids: far, order }); queued = true; }
    return { near: us.length - far.length, far: far.length, queued };
  }
  function sendRider(S, side, ids, order) {
    const king = kingOf(S, side), p = S.sides[side];
    let at = king; const left = ids.map(i => entity(S, i)).filter(Boolean), stops = [];
    while (left.length) { left.sort((a, b) => dist(a, at) - dist(b, at)); at = left.shift(); stops.push(at.id); }
    if (!stops.length) return;
    p.free--; p.stat.sent++;
    S.riders.push({ id: ++S.n, side, x: king.x, y: king.y, hp: RIDER_HP, stops, order, back: false, path: [], repath: 0, face: 1 });
    S.events.push({ e: 'rider', side, x: king.x, y: king.y });
  }
  function obey(S, u, o) {
    if (o.stamp < u.stamp) return;             // an older order that arrived late
    u.stamp = o.stamp; u.foe = 0; u.tid = 0;
    if (o.kind === 'attack') { u.mode = 'attack'; u.tid = o.tid; u.path = []; u.repath = 0; return; }
    let g;
    if (o.kind === 'go') { g = o.slots && o.slots[u.id] || o; u.calm = u.fight ? 4 : 0; u.mode = 'go'; }
    else {
      const k = o.kind === 'back' ? S.keeps[u.side] : kingOf(S, u.side) || S.keeps[u.side];
      const a = (u.id * 2.4) % 6.28, dir = u.side ? 1 : -1;
      g = o.kind === 'back' ? { x: k.x + ((u.id * 31) % 100) - 50, y: k.y + dir * (42 + (u.id % 2) * 22) } : { x: k.x + Math.cos(a) * 38, y: k.y + Math.sin(a) * 38 };
      u.mode = 'back';
    }
    const q = nearestOpen(g.x, g.y, S.river);
    u.gx = q.x; u.gy = q.y; u.path = findPath(u.x, u.y, q.x, q.y, S.river);
  }

  // ------------------------------------------------------------------- step
  function step(S) {
    if (S.over) return;
    const dt = STEP, was = seasonAt(S.t);
    S.t += dt;
    const q = seasonAt(S.t), river = riverAt(S.t);
    if (q !== was) S.events.push({ e: 'season', q });
    if (river !== S.river) {
      const old = S.river; S.river = river;
      S.events.push({ e: 'river', river });
      if (old === 'ice') for (const u of S.units.concat(S.riders)) {
        const v = tileAt(u.x, u.y);
        if (v === RIVER || v === FORD) { u.hp = 0; S.events.push({ e: 'drown', side: u.side, type: u.type || 'rider', x: u.x, y: u.y }); }
      }
      for (const u of S.units) if (u.path.length) u.path = findPath(u.x, u.y, u.gx, u.gy, river);
      for (const r of S.riders) r.repath = 0;
    }
    economy(S, q, dt);
    for (const u of S.units) if (u.hp > 0) think(S, u, dt);
    for (const u of S.units) if (u.hp > 0) act(S, u, q, dt);
    separate(S, dt);
    for (const k of S.keeps) keepFire(S, k, dt);
    for (const r of S.riders) ride(S, r, q, dt);
    for (const v of S.villages) capture(S, v, dt);
    bury(S);
    if (S.over) return;
    for (let s = 0; s < 2; s++) {
      const p = S.sides[s];
      p.respawn = p.respawn.map(x => x - dt).filter(x => x > 0 || !(p.free++, true));
      while (p.free > 0 && p.queue.length) {
        const o = p.queue.shift(), king = kingOf(S, s), far = [];
        for (const id of o.ids) { const u = entity(S, id); if (u) dist(u, king) <= COMMAND ? obey(S, u, o.order) : far.push(id); }
        if (far.length) sendRider(S, s, far, o.order);
      }
    }
    if (S.t >= YEAR) yearEnd(S);
  }
  function economy(S, q, dt) {
    for (let s = 0; s < 2; s++) {
      const p = S.sides[s], i = income(S, s), boost = s === 1 && !S.versus ? [0.62, 0.88, 1.15][S.level] : 1;
      p.gold = Math.min(999, p.gold + i.gold * dt * boost);
      p.food = Math.max(0, Math.min(999, p.food + i.food * dt));
      const h = p.food <= 0 && i.food < 0;
      if (h && !p.hungry) S.events.push({ e: 'hungry', side: s });
      p.hungry = h;
    }
    for (const u of S.units) {
      const p = S.sides[u.side], home = supplied(S, u);
      u.cold = u.type !== 'king' && q === 3 && !home;
      if (u.type !== 'king' && (p.hungry || u.cold)) u.hp -= u.max * (p.hungry ? 0.004 : 0) * dt + u.max * (u.cold ? 0.0035 : 0) * dt;
      else if (home && !u.fight && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * 0.014 * dt);
    }
  }
  function supplied(S, u) {
    return dist(u, S.keeps[u.side]) < 190 || S.villages.some(v => v.owner === u.side && dist(u, v) < 120);
  }
  function think(S, u, dt) {
    u.calm = Math.max(0, u.calm - dt);
    if ((u.look -= dt) > 0) return;
    u.look = 0.3;
    const d = TYPES[u.type];
    if (u.mode === 'back' || u.calm > 0) { u.foe = 0; return; }
    if (u.mode === 'attack') {
      const t = entity(S, u.tid);
      if (!t) { u.mode = 'hold'; u.tid = 0; u.gx = u.x; u.gy = u.y; u.path = []; }
      else if (t.type === 'keep' || dist(t, u) < d.aggro) {
        // Deal with whoever is in the way before striking the walls.
        const near = t.type === 'keep' ? nearestFoe(S, u, d.range + 26) : null;
        u.foe = near ? near.id : t.id; return;
      }
    }
    let foe = nearestFoe(S, u, d.aggro);
    if (foe && u.mode === 'hold' && Math.hypot(foe.x - u.gx, foe.y - u.gy) > d.aggro + 45) foe = null;
    if (!foe && u.mode === 'hold') { const k = S.keeps[1 - u.side]; if (k.hp > 0 && dist(k, u) < d.range + 60) foe = k; }
    if (u.mode === 'attack' && !foe) foe = entity(S, u.tid);
    u.foe = foe ? foe.id : 0;
  }
  function nearestFoe(S, u, r) {
    let best = null, bd = r;
    for (const v of S.units) if (v.side !== u.side && v.hp > 0) { const d = dist(u, v); if (d < bd) { bd = d; best = v; } }
    return best;
  }
  function act(S, u, q, dt) {
    const d = TYPES[u.type], foe = u.foe ? entity(S, u.foe) : null;
    u.fight = 0; u.moving = false;
    if (foe && foe.hp > 0) {
      const reach = d.range + (foe.type === 'keep' ? 26 : 0), gap = dist(u, foe);
      if (gap <= reach) {
        u.fight = foe.id; u.face = foe.x >= u.x ? 1 : -1;
        foe.hp -= d.dps * (u.type === 'king' ? 1 : menOf(u)) * d.vs[foe.type] * (S.sides[u.side].hungry || u.cold ? 0.75 : 1) * guarded(S, foe) * dt;
        if (foe.type === 'keep') foe.hit = 1;
        return;
      }
      if (gap < 60 && walk(S, u, foe.x, foe.y, d.speed, q, dt)) { u.repath = 0; return; }
      u.repath -= dt;
      if (u.repath <= 0) { u.repath = 1; u.path = findPath(u.x, u.y, foe.x, foe.y, S.river); u.chase = true; }
      follow(S, u, d.speed, q, dt); return;
    }
    if (u.chase || (!u.path.length && Math.hypot(u.gx - u.x, u.gy - u.y) > 12)) {
      u.chase = false; u.path = findPath(u.x, u.y, u.gx, u.gy, S.river);
    }
    if (follow(S, u, d.speed, q, dt)) return;
    if (u.mode === 'go' || u.mode === 'back') { u.mode = 'hold'; u.gx = u.x; u.gy = u.y; }
  }
  function guarded(S, u) { return u.type === 'king' && dist(u, S.keeps[u.side]) < SHELTER ? SHELTERED : 1; }
  function pace(q, x, y) {
    const v = tileAt(x, y), road = v === ROAD || v === BRIDGE;
    return (road ? (q === 1 ? 1.4 : 1.25) : 1) * (q === 3 && !road ? 0.85 : 1) * (v === FORD && q !== 3 ? 0.7 : 1);
  }
  function walk(S, u, x, y, speed, q, dt) {
    const dx = x - u.x, dy = y - u.y, l = Math.hypot(dx, dy); if (l < 0.01) return true;
    const m = Math.min(l, speed * pace(q, u.x, u.y) * dt), nx = u.x + dx / l * m, ny = u.y + dy / l * m;
    if (!open(tileAt(nx, ny), S.river) && open(tileAt(u.x, u.y), S.river)) return false;
    u.x = nx; u.y = ny; u.moving = true; if (Math.abs(dx) > 1) u.face = dx > 0 ? 1 : -1;
    return true;
  }
  function follow(S, u, speed, q, dt) {
    while (u.path.length && Math.hypot(u.path[0].x - u.x, u.path[0].y - u.y) < 3) u.path.shift();
    if (!u.path.length) return false;
    if (!walk(S, u, u.path[0].x, u.path[0].y, speed, q, dt)) {
      const g = u.path[u.path.length - 1]; u.path = findPath(u.x, u.y, g.x, g.y, S.river);
    }
    return true;
  }
  function separate(S, dt) {
    for (let i = 0; i < S.units.length; i++) for (let j = i + 1; j < S.units.length; j++) {
      const a = S.units[i], b = S.units[j]; if (a.side !== b.side) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.1, want = a.type === 'king' || b.type === 'king' ? 20 : 27;
      if (d >= want) continue;
      const m = (want - d) * 1.5 * dt, ux = d < 0.2 ? 1 : dx / d, uy = d < 0.2 ? 0 : dy / d;
      for (const [w, k] of [[a, -1], [b, 1]]) {
        const nx = w.x + ux * m * k, ny = w.y + uy * m * k;
        if (open(tileAt(nx, ny), S.river)) { w.x = nx; w.y = ny; if (w.mode === 'hold' && !w.foe) { w.gx = nx; w.gy = ny; } }
      }
    }
  }
  function keepFire(S, k, dt) {
    k.hit = Math.max(0, (k.hit || 0) - dt); k.aim = 0;
    if (k.hp <= 0) return;
    let best = null, bd = KEEP_RANGE;
    for (const u of S.units) if (u.side !== k.side && u.hp > 0) { const d = dist(u, k); if (d < bd) { bd = d; best = u; } }
    if (best) { best.hp -= KEEP_DPS * dt; k.aim = best.id; }
    else if (k.hp < k.max && !k.hit) k.hp = Math.min(k.max, k.hp + 2 * dt);
  }
  function ride(S, r, q, dt) {
    if (r.hp <= 0) return;
    // Squads that are not already fighting cut down riders who pass too close.
    for (const u of S.units) if (u.side !== r.side && !u.fight && u.hp > 0) {
      const d = dist(u, r);
      if (u.type === 'archer' ? d < 62 : d < 27) { r.hp -= (u.type === 'archer' ? 10 : 42) * dt; r.by = u.id; }
    }
    if (r.hp <= 0) return;
    const king = kingOf(S, r.side); if (!king) return;
    let to = null;
    while (!r.back && r.stops.length && !(to = entity(S, r.stops[0]))) r.stops.shift();
    if (!to) { r.back = true; to = king; }
    if (dist(r, to) < (r.back ? 14 : 30)) {
      if (r.back) { r.home = true; return; }
      obey(S, to, r.order); S.events.push({ e: 'deliver', side: r.side, id: to.id, x: to.x, y: to.y });
      r.stops.shift(); r.repath = 0; return;
    }
    r.repath -= dt;
    if (r.repath <= 0) { r.repath = 1; r.path = findPath(r.x, r.y, to.x, to.y, S.river); }
    follow(S, r, RIDER_SPEED, q, dt);
  }
  function capture(S, v, dt) {
    let a = 0, b = 0;
    for (const u of S.units) if (dist(u, v) < 46) u.side ? b++ : a++;
    v.contested = a > 0 && b > 0;
    const s = a && !b ? 0 : b && !a ? 1 : -1;
    if (s < 0) { if (!a && !b && v.take > 0) v.take = Math.max(0, v.take - dt / 8); return; }
    if (v.owner === s) { v.take = Math.max(0, v.take - dt / 4); return; }
    if (v.taker !== s) { v.taker = s; v.take = 0; }
    v.take += dt / (v.owner < 0 ? 7 : 11);
    if (v.take >= 1) {
      const old = v.owner; v.owner = s; v.take = 0; v.taker = -1;
      S.events.push({ e: 'village', side: s, old, i: v.i, x: v.x, y: v.y });
    }
  }
  function bury(S) {
    for (const r of S.riders) if (r.hp <= 0) {
      const p = S.sides[r.side]; p.respawn.push(RIDER_RESPAWN); p.stat.ridersLost++; S.sides[1 - r.side].stat.ridersCut++;
      S.events.push({ e: 'riderLost', side: r.side, x: r.x, y: r.y, ids: r.back ? [] : r.stops.slice() });
    } else if (r.home) S.sides[r.side].free++;
    S.riders = S.riders.filter(r => r.hp > 0 && !r.home);
    let dead = null;
    for (const u of S.units) if (u.hp <= 0) {
      if (u.type === 'king') dead = dead === null ? u.side : dead;
      else { S.sides[u.side].stat.lost++; S.events.push({ e: 'dead', side: u.side, type: u.type, x: u.x, y: u.y }); }
    }
    S.units = S.units.filter(u => u.hp > 0);
    if (dead !== null) return finish(S, 1 - dead, 'king');
    for (const k of S.keeps) if (k.hp <= 0) return finish(S, 1 - k.side, 'keep');
  }
  function yearEnd(S) {
    const v = [owned(S, 0), owned(S, 1)], a = [0, 1].map(s => squadsOf(S, s).reduce((n, u) => n + powerOf(u), 0));
    if (v[0] !== v[1]) finish(S, v[0] > v[1] ? 0 : 1, 'villages');
    else finish(S, a[0] >= a[1] ? 0 : 1, 'army');
  }
  function finish(S, winner, why) { S.over = { winner, why }; S.events.push({ e: 'over', winner, why }); }

  const api = { T, W, H, STEP, SEASON, YEAR, FREEZE, THAW, COMMAND, RIDERS, RIDER_SPEED, SEASONS, TYPES, KEEP_RANGE, VILLAGES, KEEPS, ROADS,
    GRASS, TREE, RIVER, BRIDGE, FORD, ROAD, WALL, grid, riverY, roadDist, hash, noise, tileAt, open, nearestOpen, findPath, seasonAt, riverAt,
    newMatch, step, issue, train, whyNot, kingOf, squadsOf, entity, menOf, owned, capOf, powerOf, income, supplied, dist, rnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
