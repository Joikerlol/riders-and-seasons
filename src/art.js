// All pixel art, drawn in code: sprites from little text grids, land from noise.
(function (root) {
  'use strict';
  const Sim = root.Sim, { T } = Sim;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const BASE = { k: '#2a1b2e', s: '#e8b48a', m: '#b9c0cf', M: '#e6eaf2', w: '#f2efe6', b: '#7a4c2c', B: '#9c6a3c', g: '#e9b44c', G: '#fbe08a', h: '#8a5636', H: '#6a3f2a', y: '#d9c39a', l: '#a8713f', D: '#6f4526', r: '#f2efe6', S: '#8f97a8' };
  const TEAM = [{ T: '#3f74d8', t: '#274a9c', L: '#84aaf2' }, { T: '#d8473a', t: '#932a30', L: '#f29078' },
    { T: '#2fb3b8', t: '#1a7480', L: '#92e8e2' }, { T: '#ee9a2e', t: '#a85a1c', L: '#ffd083' }];   // blue, red, teal, orange

  function paint(c, rows, pal, ox, oy) {
    const g = c.getContext('2d');
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const p = pal[r[x]]; if (p) { g.fillStyle = p; g.fillRect(ox + x, oy + y, 1, 1); } } });
  }
  function both(c) {       // [facing right, facing left]
    const f = canvas(c.width, c.height), g = f.getContext('2d');
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return [c, f];
  }

  const LEGS = [['..kbkbk....', '..kbkbk....', '..kk.kk....'], ['..kbbk.....', '.kbkkbk....', '.kk..kk....']];
  const STRIDE = [['.kbk.kbk', '.kbk.kbk', '.kkk.kkk'], ['.kbbkbk.', 'kbk..kbk', 'kkk..kkk']];
  const BODY = {
    farmer: ['..gGGg.....', '.gGGGGg.mm.', 'gggggggg.b.', '..kssk...b.', '..kssk..kb.', '.kTwTTk.sb.', 'kTTwTTtskb.', 'kTTwwTtkkb.', '.kTTTtk..b.', '.kTttk...b.', '.kttttk..b.'],
    spear: ['.........w..', '.........wM.', '.........wM.', '..kkkk...b..', '.kMMmmk..b..', '.kMkkkk..b..', '.kmssmk..b..', 'kmmmmmmk.b..', 'kMmTTmmk.b..', 'kMmTTmmkkb..', 'kmmTTmmssb..', 'kSmTTmSkkb..', '.kmTTmk..b..', '.kSTTSk..b..', '..kttk...b..'],
    archer: ['.........r.....', '...kkkk.rr.....', '.kkTTTTrr......', 'kTTTTTTTk...k..', '.kkkssskk...Bk.', '.w.ksssk....wB.', 'wrwkkkk.....w.B', 'kDkllllk.kk.w.B', 'kDDlllllkssbbbbM', 'kDDlTTllksk.w.B', 'kDDlTTlkk...w.B', '.kklllDk....wB.', '..kTTTtk....Bk.', '..kTTttk....k..', '...ktttk.......']
  };
  const HORSE = ['................kk..', '...............khhk.', '..............khhhhk', '..kkkkkkkkkkkkhhhkhk', '.khhhhhhhhhhhhhhk.k.', 'khkhhhhhhhhhhhhk....', 'kHkhhhhhhhhhhhHk....', 'kk.kHhhhhhhhhHk.....'];
  const HLEGS = [['....khkHk.khkHk.....', '....khkHk.khkHk.....', '....khkkk.khkkk.....', '....kk....kk........'], ['...khkkHk.khkkHk....', '..khk..kHkkhk.kHk...', '.khk....kkhk...khk..', '.kk......kk.....kk..']];
  const TOP = {
    knight: ['..kkkk....w', '.kmMMmk...w', '.kmmkkk..b.', '.kmmmmk..b.', 'kTTTTTk.b..', 'kTLTTTtkb..', 'kTTgTTtsb..', '.kTTTtkbk..', '..kttk.....'],
    king: ['.G.G.G.....', '.GGGGG.....', '.ksssk...M.', '.kysyk..M..', 'gTTTTTk.M..', 'gTLGTTtkM..', 'gTTGTTtsg..', 'gTTTTtk....', 'ggkttk.....'],
    rider: ['...kkk.....', '..kbbbk.LT.', '..kkssk.LTT', '...kssk.bT.', '..kTTTk.b..', '.kBTTTtkb..', '.kBTTTtsb..', '..kTTtkb...', '..kttk.....']
  };
  const COATS = { knight: { h: '#6b5a58', H: '#4a3d42' }, king: { h: '#ece5d8', H: '#bfb4ac' }, rider: { h: '#a9683a', H: '#7c4629' } };

  function engine(g, pal, fired) {             // a trebuchet, arm down or arm thrown up
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, bar = (x0, y0, x1, y1, w, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w); };
    px(3, 28, 28, 4, BASE.k); px(4, 29, 26, 2, BASE.B);
    for (const x of [5, 24]) { px(x, 28, 6, 6, BASE.k); px(x + 1, 29, 4, 4, '#8d8790'); px(x + 2, 30, 2, 2, BASE.k); }
    bar(8, 28, 16, 12, 4, BASE.k); bar(25, 28, 17, 12, 4, BASE.k); bar(9, 28, 17, 13, 2, BASE.B); bar(26, 28, 18, 13, 2, BASE.b); px(12, 21, 12, 3, BASE.k); px(13, 22, 10, 1, BASE.B);
    const a = fired ? [27, 14, 9, 1] : [24, 7, 2, 24];           // short end with the weight, long end with the sling
    bar(a[0], a[1], a[2], a[3], 4, BASE.k); bar(a[0] + 1, a[1] + 1, a[2] + 1, a[3] + 1, 2, '#b98a55');
    const wy = fired ? 15 : 8; px(a[0] - 3, wy, 9, 8, BASE.k); px(a[0] - 2, wy + 1, 7, 6, pal.T); px(a[0] - 2, wy + 1, 7, 2, pal.L); px(a[0] - 2, wy + 6, 7, 1, pal.t);
    if (!fired) { px(0, 24, 5, 5, BASE.k); px(1, 25, 3, 3, '#a9a3a6'); }
  }
  const sprites = [0, 1, 2, 3].map(side => {
    const out = {}, pal = Object.assign({}, BASE, TEAM[side]);
    for (const k in BODY) out[k] = (k === 'farmer' ? LEGS : STRIDE).map(l => { const h = BODY[k].length, c = canvas({ farmer: 11, spear: 12, archer: 16 }[k], h + 3); paint(c, BODY[k], pal, 0, 0); paint(c, l, pal, k === 'archer' ? 1 : 0, h); return both(c); });
    out.trebuchet = [0, 1].map(f => { const c = canvas(34, 34); engine(c.getContext('2d'), pal, f); return both(c); });
    for (const k in TOP) out[k] = HLEGS.map((l, i) => {
      const c = canvas(22, 20), p = Object.assign({}, pal, COATS[k]);
      paint(c, HORSE, p, 1, 8 - 0); paint(c, l, p, 1, 16);
      if (k !== 'rider') {                                     // a cloth in the lord's colours
        const g = c.getContext('2d');
        g.fillStyle = pal.T; g.fillRect(5, 12, 9, 4); g.fillStyle = pal.t; g.fillRect(5, 15, 9, 1);
        g.fillStyle = k === 'king' ? BASE.g : pal.L; for (let x = 5; x < 14; x += 2) g.fillRect(x, 16, 1, 1);
      }
      paint(c, TOP[k], p, 5, 2 + (i ? 0 : 0)); return both(c);
    });
    return out;
  });

  // ----------------------------------------------------------- buildings
  function box(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function stone(g, x, y, w, h) {
    box(g, x, y, w, h, '#2a1b2e'); box(g, x + 1, y + 1, w - 2, h - 2, '#a9a3a6');
    box(g, x + 1, y + 1, 2, h - 2, '#c9c4c2'); box(g, x + w - 4, y + 1, 3, h - 2, '#7f7886');
    for (let j = 0; j < h - 4; j += 4) for (let i = (j / 4) % 2 * 3; i < w - 5; i += 7) box(g, x + 2 + i, y + 3 + j, 3, 1, '#8d8790');
  }
  function crown(g, x, y, w) { for (let i = 0; i < w; i += 4) { box(g, x + i, y - 3, 3, 4, '#2a1b2e'); box(g, x + i, y - 2, 2, 3, '#c9c4c2'); } }
  function keepArt(side, snow) {
    const c = canvas(72, 76), g = c.getContext('2d'), t = TEAM[side];
    box(g, 3, 70, 66, 5, 'rgba(30,20,40,.28)');
    stone(g, 22, 12, 28, 40); crown(g, 22, 12, 28);
    stone(g, 10, 38, 52, 34); crown(g, 14, 38, 44);
    stone(g, 3, 28, 16, 45); crown(g, 2, 28, 18); stone(g, 53, 28, 16, 45); crown(g, 52, 28, 18);
    box(g, 29, 53, 14, 19, '#2a1b2e'); box(g, 31, 52, 10, 2, '#2a1b2e'); box(g, 31, 55, 10, 17, '#5a3724');
    for (let i = 32; i < 41; i += 3) box(g, i, 55, 1, 17, '#3d2420'); box(g, 31, 61, 10, 1, '#2a1b2e');
    for (const [x, y] of [[9, 38], [59, 38], [33, 20], [9, 52], [59, 52]]) { box(g, x, y, 3, 6, '#2a1b2e'); box(g, x + 1, y + 1, 1, 4, '#fbe08a'); }
    for (const x of [21, 45]) { box(g, x, 44, 7, 15, '#2a1b2e'); box(g, x + 1, 45, 5, 12, t.T); box(g, x + 1, 45, 1, 12, t.L); box(g, x + 2, 48, 3, 3, BASE.g); box(g, x + 1, 57, 2, 2, t.T); box(g, x + 4, 57, 2, 2, t.t); }
    if (snow) for (const [x, y, w] of [[23, 9, 26], [3, 25, 16], [53, 25, 16], [20, 37, 32]]) { box(g, x, y, w, 2, '#fff'); box(g, x + 2, y + 2, w - 6, 1, '#d9e5f2'); }
    return c;
  }
  function marketArt(side, snow) {            // two striped stalls with their wares
    const c = canvas(50, 40), g = c.getContext('2d'), t = TEAM[side];
    box(g, 2, 35, 46, 4, 'rgba(30,20,40,.28)');
    const stall = (x, y, w) => {
      for (const p of [x + 1, x + w - 3]) { box(g, p, y + 8, 3, 20, '#2a1b2e'); box(g, p + 1, y + 8, 1, 19, '#9c6a3c'); }
      box(g, x, y + 17, w, 11, '#2a1b2e'); box(g, x + 1, y + 18, w - 2, 9, '#7a4c2c'); box(g, x + 1, y + 18, w - 2, 2, '#b98a55');
      box(g, x - 2, y, w + 4, 12, '#2a1b2e'); for (let i = 0; i < w + 2; i++) { const a = (i / 4 | 0) % 2, col = a ? '#f2efe6' : t.T; box(g, x - 1 + i, y + 1, 1, 8 + (a ? 0 : 2), col); box(g, x - 1 + i, y + 7, 1, 1, a ? '#cfc8bd' : t.t); }
      if (snow) { box(g, x - 1, y, w + 2, 2, '#fff'); box(g, x + 2, y + 2, w - 8, 1, '#d9e5f2'); }
    };
    stall(24, 2, 22); stall(4, 8, 24);
    for (const [x, y, a, b] of [[7, 22, '#e9b44c', '#fbe08a'], [13, 22, '#d9543a', '#f29078'], [19, 22, '#6aa646', '#8cc45a'], [31, 16, '#e9b44c', '#fbe08a'], [37, 16, '#e8b48a', '#f2efe6']]) { box(g, x, y, 5, 4, '#2a1b2e'); box(g, x + 1, y, 3, 3, a); box(g, x + 1, y, 1, 1, b); }
    box(g, 34, 30, 7, 7, '#2a1b2e'); box(g, 35, 31, 5, 5, '#d9c39a'); box(g, 36, 29, 3, 2, '#2a1b2e'); box(g, 42, 31, 6, 6, '#2a1b2e'); box(g, 43, 32, 4, 4, '#9c6a3c');
    return c;
  }
  function towerArt(side, snow) {             // a tall wooden lookout with a brazier on top
    const c = canvas(28, 52), g = c.getContext('2d'), t = TEAM[side]; box(g, 3, 48, 22, 4, 'rgba(30,20,40,.28)');
    for (const [a, b] of [[6, 9], [20, 17]]) for (let y = 18; y < 50; y++) { const x = Math.round(b + (a - b) * (y - 18) / 31); box(g, x - 1, y, 4, 1, '#2a1b2e'); box(g, x, y, 2, 1, a < b ? '#b98a55' : '#7a4c2c'); }
    for (let i = 0; i < 3; i++) { const y = 26 + i * 8, w = 4 + i; for (let k = 0; k <= w * 2; k++) box(g, 14 - w + k, y + Math.round(k / (w * 2) * 5), 1, 2, '#9c6a3c'); box(g, 13 - w, y + 6, w * 2 + 3, 2, '#2a1b2e'); }
    box(g, 4, 13, 21, 7, '#2a1b2e'); box(g, 5, 14, 19, 5, '#9c6a3c'); box(g, 5, 14, 19, 1, '#d2a955'); for (let x = 7; x < 24; x += 4) box(g, x, 14, 1, 5, '#7a4c2c');
    box(g, 10, 16, 9, 12, '#2a1b2e'); box(g, 11, 17, 7, 9, t.T); box(g, 11, 17, 7, 2, t.L); box(g, 13, 20, 3, 3, BASE.g); box(g, 11, 26, 2, 1, t.T); box(g, 16, 26, 2, 1, t.t);
    box(g, 10, 9, 9, 5, '#2a1b2e'); box(g, 11, 10, 7, 3, '#8d8790'); if (snow) box(g, 4, 12, 5, 2, '#fff'), box(g, 20, 12, 5, 2, '#fff'); return c;
  }
  function mineArt(snow) {                    // a rocky mound with a timbered way in, and gold in the stone
    const c = canvas(58, 44), g = c.getContext('2d'), hump = [[29, 22, 21], [14, 29, 13], [45, 30, 12]], inside = (x, y, d) => y < 41 && hump.some(h => Math.hypot(x - h[0], (y - h[1]) * 1.15) < h[2] + d);
    box(g, 2, 39, 54, 4, 'rgba(30,20,40,.28)');
    for (let y = 0; y < 44; y++) for (let x = 0; x < 58; x++) {
      if (!inside(x, y, 0)) { if (inside(x, y, 1)) box(g, x, y, 1, 1, '#2a1b2e'); continue; }
      const n = Sim.noise(x / 5 + 3, y / 4), l = (x - 29) * 0.4 + (y - 20) + (n - 0.5) * 22; box(g, x, y, 1, 1, snow && y < 13 + n * 9 ? (l < -4 ? '#fff' : '#d9e5f2') : l < -7 ? '#b9b1b4' : l < 6 ? '#8f8790' : '#6b6470');
    }
    for (const [x, y] of [[13, 24], [40, 18], [46, 29], [22, 9], [8, 32], [35, 11], [50, 35]]) { box(g, x, y, 4, 3, '#2a1b2e'); box(g, x + 1, y, 2, 2, '#f0bd55'); box(g, x + 1, y, 1, 1, '#fff6b0'); }
    box(g, 20, 21, 18, 20, '#2a1b2e'); box(g, 22, 24, 14, 17, '#1a1020'); for (const x of [20, 35]) { box(g, x, 22, 3, 19, '#7a4c2c'); box(g, x, 22, 1, 19, '#b98a55'); } box(g, 18, 19, 22, 5, '#2a1b2e'); box(g, 19, 20, 20, 3, '#9c6a3c'); box(g, 19, 20, 20, 1, '#d2a955');
    box(g, 25, 33, 9, 7, '#2a1b2e'); box(g, 26, 35, 7, 3, '#7f7886'); for (const [x, y] of [[26, 33], [28, 32], [30, 33]]) { box(g, x, y, 2, 2, '#f0bd55'); box(g, x, y, 1, 1, '#fff6b0'); } box(g, 26, 39, 2, 2, '#c9c4c2'); box(g, 31, 39, 2, 2, '#c9c4c2');
    return c;
  }
  function frameArt() {                       // the bare posts while it goes up
    const c = canvas(50, 40), g = c.getContext('2d'); box(g, 2, 35, 46, 4, 'rgba(30,20,40,.28)');
    for (const [x, y, h] of [[5, 16, 21], [25, 16, 21], [44, 9, 22], [26, 9, 8]]) { box(g, x, y, 4, h, '#2a1b2e'); box(g, x + 1, y + 1, 2, h - 2, '#b98a55'); }
    for (const [x, y, w] of [[4, 15, 26], [25, 8, 24], [5, 26, 24]]) { box(g, x, y, w, 4, '#2a1b2e'); box(g, x + 1, y + 1, w - 2, 2, '#9c6a3c'); }
    box(g, 32, 31, 14, 5, '#2a1b2e'); box(g, 33, 32, 12, 3, '#b98a55'); return c;
  }
  function ruinArt() {
    const c = canvas(72, 76), g = c.getContext('2d');
    box(g, 3, 70, 66, 5, 'rgba(30,20,40,.28)'); stone(g, 5, 52, 14, 20); stone(g, 24, 58, 20, 14); stone(g, 52, 46, 15, 26);
    for (const [x, y, w] of [[5, 50, 5], [13, 47, 4], [26, 55, 6], [38, 53, 4], [53, 42, 5], [61, 38, 5]]) stone(g, x, y, w + 3, 9);
    for (const [x, y] of [[20, 68], [46, 67], [34, 71], [12, 72], [58, 72], [27, 72]]) { box(g, x, y, 6, 4, '#2a1b2e'); box(g, x + 1, y, 4, 3, '#a9a3a6'); }
    return c;
  }
  function cottageArt(kind, snow) {
    const c = canvas(20, 22), g = c.getContext('2d'), r = snow ? ['#f7fafd', '#d6e2ef', '#b9c9dc'] : kind ? ['#c2603f', '#a04a35', '#7c3730'] : ['#d2a955', '#b38a40', '#8f6a34'];
    box(g, 2, 20, 17, 2, 'rgba(30,20,40,.25)');
    box(g, 2, 10, 16, 11, '#2a1b2e'); box(g, 3, 11, 14, 9, '#eadcc0'); box(g, 13, 11, 4, 9, '#c9b694');
    box(g, 3, 14, 14, 1, '#7a4c2c'); box(g, 7, 11, 1, 9, '#7a4c2c'); box(g, 9, 14, 4, 6, '#5a3724'); box(g, 4, 16, 2, 2, '#fbe08a'); box(g, 14, 16, 2, 2, '#fbe08a');
    for (let y = 0; y < 9; y++) { const w = 6 + y * 1.6 | 0, x = 10 - (w >> 1) - 1; box(g, x - 1, 2 + y, w + 4, 1, '#2a1b2e'); box(g, x, 2 + y, w + 2, 1, y % 3 === 2 ? r[1] : r[0]); box(g, x + w - 1, 2 + y, 3, 1, r[2]); }
    box(g, 14, 0, 3, 5, '#2a1b2e'); box(g, 15, 1, 1, 4, '#8d8790');
    return c;
  }

  // --------------------------------------------------------------- trees
  const LEAF = [
    [['#8cc45a', '#6aa646', '#477f3a'], ['#f3b6c6', '#e08fa9', '#b0637f'], ['#a5cf5c', '#7eb146', '#557f38']],
    [['#5fa443', '#42843a', '#2b6234'], ['#74b04a', '#4f8f3c', '#336b34'], ['#5fa443', '#3f7d38', '#2b6234']],
    [['#eda03f', '#cf7431', '#96492c'], ['#d9543a', '#ac3a31', '#742a30'], ['#efc04e', '#cf9336', '#94642c']]
  ];
  function treeArt(q, v) {
    const c = canvas(24, 30), g = c.getContext('2d'), pine = v === 3;
    box(g, 6, 27, 13, 3, 'rgba(30,20,40,.25)');
    box(g, 10, 19, 4, 10, '#2a1b2e'); box(g, 11, 19, 2, 9, q === 3 && !pine ? '#4b3442' : '#7a4c2c');
    if (pine) {
      const p = q === 3 ? ['#f4f8fc', '#3f6f5b', '#2a5148'] : ['#4f8f5a', '#377048', '#25533d'];
      for (let l = 0; l < 3; l++) for (let y = 0; y < 9; y++) { const w = 1 + y + l * 1.4 | 0, yy = 1 + l * 6 + y; box(g, 12 - w - 1, yy, w * 2 + 2, 1, '#2a1b2e'); box(g, 12 - w, yy, w * 2, 1, y < 3 + l % 2 ? p[0] : p[1]); box(g, 12 + (w >> 1), yy, w - (w >> 1), 1, p[2]); }
      return c;
    }
    if (q === 3) {
      const twig = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) { const px = Math.round(x + dx * i), py = Math.round(y + dy * i); box(g, px, py, i < n * 0.4 ? 2 : 1, 1, '#4b3442'); if (i % 3 && Math.abs(dx) > 0.3) box(g, px, py - 1, 1, 1, '#fff'); } };
      box(g, 11, 8, 2, 12, '#4b3442'); const m = v % 2 ? -1 : 1;
      twig(12, 18, 0.8 * m, -0.75, 10); twig(12, 15, -0.85 * m, -0.7, 10); twig(12, 10, 0.55 * m, -0.9, 8); twig(12, 9, -0.4 * m, -1, 8);
      twig(12 + 5 * m, 13, 0.95 * m, -0.2, 5); twig(12 - 5 * m, 11, -0.9 * m, -0.1, 5); twig(12 + 3 * m, 15, 0.1, -1, 6);
      return c;
    }
    const p = LEAF[q][v], blobs = [[[12, 10, 9], [7, 13, 6], [17, 13, 6]], [[11, 9, 8], [16, 12, 7], [7, 14, 5]], [[12, 8, 7], [8, 13, 7], [16, 14, 6]]][v];
    const inside = (x, y, d) => blobs.some(b => Math.hypot(x - b[0], y - b[1]) < b[2] + d);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      if (!inside(x, y, 0)) { if (inside(x, y, 1)) box(g, x, y, 1, 1, '#2a1b2e'); continue; }
      const s = (x - 12) * 0.5 + (y - 10) + (Sim.hash(x + v * 31, y) - 0.5) * 6;
      box(g, x, y, 1, 1, s < -3 ? p[0] : s < 4.5 ? p[1] : p[2]);
    }
    return c;
  }
  const trees = [0, 1, 2, 3].map(q => [0, 1, 2, 3].map(v => treeArt(q, v)));

  // ---------------------------------------------------------------- land
  const LAND = [
    { grass: ['#6ba047', '#78b04f', '#86bd59'], road: ['#b8955f', '#cbaa72', '#a07f50'], shore: '#a8935c', dots: ['#fff', '#f7c5d5', '#f6e27a'] },
    { grass: ['#4f8c3b', '#5b9b41', '#69a848'], road: ['#c4a267', '#d6b77c', '#ab8953'], shore: '#cdb57a', dots: ['#e6d34f', '#8fc756', '#d94f45'] },
    { grass: ['#8d8a3c', '#9f9843', '#b2a64e'], road: ['#a9854f', '#bd9961', '#8f6e43'], shore: '#b89e64', dots: ['#d9702f', '#c3472f', '#edb03f'] },
    { grass: ['#cfdbea', '#e0e9f3', '#f1f5fa'], road: ['#bdb6bd', '#cdc8cd', '#a9a2ae'], shore: '#c3cbd9', dots: ['#fff', '#b9c8dd', '#fff'] }
  ];
  const WATER = { flood: ['#22598c', '#2d6ba2', '#3f80b6'], low: ['#2f78a8', '#3d8cba', '#5ba6cb'], ice: ['#a9d2e6', '#c3e3f0', '#dff2f9'] };
  const FIELD = [['#8a6038', '#73502f', '#7fb04c'], ['#6da03c', '#548531', '#93bf4f'], ['#e3b548', '#c4933a', '#f5d673'], ['#dbe3ee', '#a99a92', '#f4f7fb']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.length === 4 ? h[(i + 1) / 2] + h[(i + 1) / 2] : h.substr(i, 2), 16));

  const landCache = {};
  let job = null;
  // Painting a season takes a while on a phone, so the next one is prepared a
  // few rows per frame, ahead of time.
  function prepare(q, river, ms) {
    const key = Sim.map + q + river; if (landCache[key]) return true;
    if (!job || job.key !== key) job = { key, run: paintLand(q, river, key) };
    const end = performance.now() + ms; do { if (job.run.next().done) { job = null; return true; } } while (performance.now() < end);
    return false;
  }
  function land(q, river) { while (!prepare(q, river, 1e6)); return landCache[Sim.map + q + river]; }
  // The same bridge drawn at a slant, pixel by pixel, so it stays crisp.
  function slantBridge(g, s, q) {
    const L0 = s.a * T - 9, L1 = s.b * T + 9, cx = (s.x + 0.5) * T, cy = (s.y + 0.5) * T, r = Math.max(-L0, L1) + 26 | 0, mod = (n, m) => ((n % m) + m) % m;
    for (const pass of [0, 1]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = dx, y = dy - (pass ? 0 : 4), u = x * s.ux + y * s.uy, v = y * s.ux - x * s.uy, a = Math.abs(v); if (u < L0 - 2 || u > L1 + 2 || a > 21) continue; const px = cx + dx | 0, py = cy + dy | 0;
      if (!pass) { if (a < 19) box(g, px, py, 1, 1, 'rgba(20,15,40,.35)'); continue; }
      const knob = mod(u - L0 + 2, 11) < 5 && a > 15.5 && a < 21;
      if (knob) box(g, px, py, 1, 1, '#c0bab9');
      else if (a > 16.4 && a < 19.4) box(g, px, py, 1, 1, '#6b6470');
      else if (a <= 16.4) { const plank = Math.floor((u - L0) / 4), gap = mod(u - L0, 4) >= 3 || u < L0 || u > L1, snow = q === 3 && !gap && mod(u - L0, 4) < 2 && v + 13 > plank * 7 % 9 && v + 13 < plank * 7 % 9 + 15; box(g, px, py, 1, 1, gap ? '#2a1b2e' : snow ? '#eef3f9' : plank % 2 ? '#96683f' : '#a8794a'); }
    }
  }
  function* paintLand(q, river, key) {
    const W = Sim.W, H = Sim.H; for (const k in landCache) if (!k.startsWith(Sim.map)) delete landCache[k];
    const c = canvas(W * T, H * T), g = c.getContext('2d'), img = g.createImageData(c.width, c.height), px = img.data;
    const L = LAND[q], P = { grass: L.grass.map(rgb), road: L.road.map(rgb), shore: rgb(L.shore), dots: L.dots.map(rgb), water: WATER[river].map(rgb) };
    const widths = { flood: 1.95, low: 1.5, ice: 1.7 }, { hash, noise } = Sim;
    const gapDist = x => Sim.GAPS.reduce((d, b) => Math.min(d, Math.abs(x - b - 1)), 99);      // how far from the middle of the nearest mountain pass
    const rd = []; for (let y = 0; y <= H * 2; y++) for (let x = 0; x <= W * 2; x++) rd.push(Sim.roadDist(x / 2 - 0.5, y / 2 - 0.5));
    for (let y = 0; y < c.height; y++) { if (y % 8 === 0) yield; for (let x = 0; x < c.width; x++) {
      const fx = x / T, fy = y / T, h = hash(x, y), n = noise(fx * 0.55, fy * 0.55) * 0.7 + noise(x / 5, y / 5) * 0.3;
      const even = (x + y) & 1, i = (y * c.width + x) * 4;
      const level = v => v < 0.4 ? 0 : v < 0.46 ? even : v < 0.62 ? 1 : v < 0.67 ? 1 + even : 2;
      const wob = (noise(fx * 1.3 + 9, fy * 1.3) - 0.5) * 0.7;
      const river2 = Sim.waterDist(fx - 0.5, fy - 0.5) + wob * 0.6, stone = Sim.stoneDist(fx - 0.5, fy - 0.5) + wob * 0.8, wide = widths[river];
      const hx = Math.min(W * 2 - 1, fx * 2 | 0), hy = Math.min(H * 2 - 1, fy * 2 | 0), ax = fx * 2 - hx, ay = fy * 2 - hy, k = hy * (W * 2 + 1) + hx, s = W * 2 + 1;
      const road = (rd[k] * (1 - ax) + rd[k + 1] * ax) * (1 - ay) + (rd[k + s] * (1 - ax) + rd[k + s + 1] * ax) * ay + wob * 0.5;
      const ford = Sim.fordAt(fx, fy), pass = stone < 2.35 && Sim.SNOW.length ? Sim.SNOW.find(s => fx > s.x0 - 0.1 && fx < s.x1 + 1.1 && fy > s.y0 - 0.1 && fy < s.y1 + 1.1) : null, buried = !!pass;
      let col;
      if (river2 < wide) {
        col = P.water[level(noise(fx * 0.9 + 5, fy * 2.2) * 0.8 + 0.1)];
        if (river === 'ice' && Math.abs(noise(fx * 0.8, fy * 0.8 + 50) - 0.5) < 0.012) col = [255, 255, 255];
        if (river === 'low' && ford) col = noise(x / 4, y / 3 + 80) > 0.52 ? (even ? [168, 160, 150] : [146, 138, 134]) : [120, 176, 196];
        if (river2 > wide - 0.12 && river !== 'ice') col = [206, 230, 240];
      } else if (river2 < wide + 0.35) col = P.shore.map(v => v - (h > 0.75 ? 14 : 0));
      else if (!buried && stone < 2.35 && gapDist(fx) > 1.15 + noise(fx * 2 + 3, fy * 1.6) * 0.5) col = q === 3 ? (n > 0.5 ? [196, 204, 220] : [168, 174, 194]) : n > 0.55 ? [134, 124, 126] : even && n > 0.4 ? [122, 112, 116] : [108, 99, 106];
      else if (buried || stone < 2.35 && Sim.HIGH.some(b => Math.abs(fx - b - 1) < 1.8)) col = river === 'ice' && !(pass && pass.open) ? (n > 0.55 ? [250, 252, 255] : even ? [226, 235, 246] : [238, 244, 251]) : P.road[h > 0.9 ? 2 : level(n) > 1 ? 1 : 0];      // the high road, buried in winter
      else if (road < 0.62) col = P.road[h > 0.93 ? 2 : level(n) > 1 ? 1 : 0];
      else if (road < 0.74 && even) col = P.road[2];
      else { col = P.grass[level(n)]; if (h > 0.985) col = P.grass[2].map(v => Math.min(255, v + 12)); else if (h < 0.0032 && (q !== 2 || h < 0.0026)) col = P.dots[(h * 1e6 | 0) % 3]; else if (h < 0.02) col = P.grass[0].map(v => v - 12); }
      px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
    } }
    g.putImageData(img, 0, 0);
    // the stone and timber bridge
    for (const bx of Sim.BRIDGES) for (const cy of Sim.crossings(bx + 0.5)) { const by = cy * T + 8;
    box(g, bx * T - 3, by - 34, 38, 70, 'rgba(20,15,40,.35)'); box(g, bx * T - 2, by - 35, 36, 68, '#2a1b2e');
    for (let y = 0; y < 66; y += 4) { box(g, bx * T, by - 34 + y, 32, 3, y % 8 ? '#a8794a' : '#96683f'); if (q === 3) box(g, bx * T + 3 + (y * 7) % 9, by - 34 + y, 15, 2, '#eef3f9'); }
    for (const x of [bx * T - 2, (bx + 2) * T - 1]) { box(g, x, by - 35, 3, 68, '#6b6470'); for (let y = 0; y < 66; y += 11) box(g, x - 1, by - 36 + y, 5, 5, '#c0bab9'); }
    }
    for (const s of Sim.SPANS) {                          // bridges on free-form maps run up and down, across or at a slant, as long as the water is wide
      if (s.d === 'd') { slantBridge(g, s, q); continue; }
      const v = s.d === 'v', x = s.x0 * T - (v ? 0 : 7), y = s.y0 * T - (v ? 7 : 0), w = v ? 32 : (s.x1 - s.x0 + 1) * T + 14, l = v ? (s.y1 - s.y0 + 1) * T + 14 : 32;
      box(g, x - 3, y + 1, w + 7, l + 4, 'rgba(20,15,40,.35)'); box(g, x - 2, y - 1, w + 4, l + 2, '#2a1b2e');
      for (let k = 0; k < (v ? l : w); k += 4) { const c = k % 8 ? '#a8794a' : '#96683f'; if (v) box(g, x, y + k, w, Math.min(3, l - k), c); else box(g, x + k, y, Math.min(3, w - k), l, c); if (q === 3) { if (v) box(g, x + 3 + (k * 7) % 9, y + k, 15, 2, '#eef3f9'); else box(g, x + k, y + 3 + (k * 7) % 9, 2, 15, '#eef3f9'); } }
      for (const e of [0, 1]) { if (v) { const a = e ? x + w - 1 : x - 2; box(g, a, y - 1, 3, l + 2, '#6b6470'); for (let k = 0; k < l; k += 11) box(g, a - 1, y - 2 + k, 5, 5, '#c0bab9'); } else { const a = e ? y + l - 1 : y - 2; box(g, x - 1, a, w + 2, 3, '#6b6470'); for (let k = 0; k < w; k += 11) box(g, x - 2 + k, a - 1, 5, 5, '#c0bab9'); } }
    }
    // mountains: overlapping peaks, lit from the west, with snow on the high ones
    if (Sim.grid.includes(Sim.ROCK)) {
      const pk = [];
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (Sim.grid[ty * W + tx] === Sim.ROCK) { const a = hash(tx * 7 + 3, ty * 5 + 1); if (a < 0.62) pk.push({ x: tx * T + 8 + (hash(tx, ty + 40) - 0.5) * 9 | 0, y: ty * T + 15, h: 15 + a * 22 | 0 }); }
      const D = q === 3 ? ['#5b5870', '#8f93ab', '#c3cbdc', '#f7fafd'] : ['#4a4250', '#7a6f78', '#a59a9b', '#f3f1ee'];
      for (const m of pk.sort((a, b) => a.y - b.y)) {
        let room = (gapDist(m.x / T) - 1.1) * T; if (Sim.SHAPE === 'free') { const clear = d => [2, 8, 14].every(u => { const t = Sim.tileAt(m.x + d, m.y - u); return t !== Sim.ROAD && t !== Sim.PASS && t !== Sim.BRIDGE; }); room = 26; for (let d = 2; d < 26; d += 2) if (!clear(d) || !clear(-d)) { room = d - 2; break; } } if (room < 6) continue; m.h = Math.min(m.h, Math.floor(room / 0.62));      // peaks grow smaller toward a pass, so none is cut off
        for (let r = 0; r <= m.h; r++) {
          const half = Math.round(r * 0.62) + 1, y = m.y - m.h + r, jag = hash(m.x + r, m.y) * 3 | 0, cap = q === 3 ? m.h * 0.62 : m.h > 23 ? m.h * 0.27 : 0, snow = r < cap + (r % 3) - 1;
          for (let x = -half; x <= half; x++) { const edge = x === -half || x === half || r === 0; box(g, m.x + x, y, 1, 1, edge ? D[0] : x < jag - 1 ? (snow ? D[3] : D[2]) : snow ? (q === 3 ? '#cfd9e8' : '#c9ccd6') : D[1]); }
        }
      }
      if (river === 'ice') for (const s of Sim.SNOW) if (!s.open) for (let k = 0; k < 3; k++) for (const e of [0, 1]) { const v = s.d === 'v', x = v ? (e ? (s.x1 + 1) * T + 1 : s.x0 * T - 3) : s.x0 * T + 4 + k * (s.x1 - s.x0) * T / 2, y = v ? s.y0 * T + 12 + k * (s.y1 - s.y0) * T / 2 : (e ? (s.y1 + 1) * T + 8 : s.y0 * T); box(g, x, y - 9, 2, 10, '#7a4a2c'); box(g, x, y - 9, 2, 2, '#d9542f'); }
      if (river === 'ice') for (const b of Sim.HIGH) for (const s of [-3, 33]) for (let k = -2; k <= 2; k += 2) { const y = (Sim.riverY(b + 0.5) + 0.5 + k) * T; box(g, b * T + s, y - 9, 2, 10, '#7a4a2c'); box(g, b * T + s, y - 9, 2, 2, '#d9542f'); }      // marker poles beside the buried road
    }
    // the fixed fields that farmers work
    for (const f of Sim.FIELDS) {
      if (f.gold) { for (let i = 0; i < 150; i++) { const a = hash(i, f.x) * 6.283, d = Math.sqrt(hash(i, f.y)) * 17; box(g, f.x + Math.cos(a) * d | 0, f.y - 4 + Math.sin(a) * d * 0.6 | 0, 2, 1, ['#8f7a6a', '#7a6658', '#a9998a'][i % 3]); } continue; }   // trodden rubble before the mine
      const x = f.x - 14 | 0, y = f.y - 17 | 0, F = FIELD[q];
      box(g, x - 1, y - 1, 30, 36, 'rgba(40,25,30,.35)');
      for (let r = 0; r < 34; r++) for (let i = 0; i < 28; i++) { const z = hash(i + x, r + y); box(g, x + i, y + r, 1, 1, r % 4 === 3 ? F[1] : z > 0.8 ? F[2] : F[0]); }
    }
    landCache[key] = c;
  }

  // -------------------------------------------------------------- props
  const propCache = {};
  function props() {
    if (propCache[Sim.map]) return propCache[Sim.map];
    const l = propCache[Sim.map] = [], W = Sim.W;
    for (let y = 0; y < Sim.H; y++) for (let x = 0; x < W; x++) if (Sim.grid[y * W + x] === Sim.TREE) {
      const h = Sim.hash(x * 3 + 1, y * 5 + 2);
      l.push({ x: x * T + 8 + (Sim.hash(x, y + 99) - 0.5) * 7 | 0, y: y * T + 14 + (h * 5 | 0), v: h < 0.24 ? 0 : h < 0.32 ? 1 : h < 0.62 ? 2 : 3 });
    }
    return l.sort((a, b) => a.y - b.y);
  }

  root.Art = { canvas, paint, both, BASE, TEAM, sprites, trees, props, land, prepare, LAND, WATER, box,
    keeps: [0, 1, 2, 3].map(s => [keepArt(s, false), keepArt(s, true)]), ruin: ruinArt(), frame: frameArt(), mine: [mineArt(false), mineArt(true)], towers: [0, 1, 2, 3].map(s => [towerArt(s, false), towerArt(s, true)]), markets: [0, 1, 2, 3].map(s => [marketArt(s, false), marketArt(s, true)]), cottages: [0, 1].map(k => [cottageArt(k, false), cottageArt(k, true)]) };
})(self);
