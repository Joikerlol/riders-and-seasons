// The villages: a farmhouse, a windmill and a barn, drawn in code for every season, with their cloth in the owner's colours.
(function (root) {
  'use strict';
  const { canvas, box, TEAM } = root.Art, K = '#2a1b2e', W = 84, H = 72, FOOT = 68;
  const NONE = { T: '#d9d1c4', t: '#a39c96', L: '#f6f2e8' };
  const TILE = ['#dd7d52', '#bf5a3e', '#8e3c34'], THATCH = ['#e8c470', '#c99e4e', '#96703a'], SNOW = ['#ffffff', '#e1ebf5', '#b9c9dc'];
  const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };

  // one pixel of roof: courses of tiles, light from the left, snow lying on the upper part
  function tile(g, x, y, j, h, c, dark, q) {
    if (q === 3 && j < h * 0.62 + Math.sin(x * 0.9) * 1.6 + h2(x, 3) * 2) { box(g, x, y, 1, 1, dark ? SNOW[2] : j < 2 ? SNOW[0] : h2(x >> 1, j) > 0.1 ? SNOW[0] : SNOW[1]); return; }
    const row = Math.floor(j / 3), seam = j % 3 === 2 || (x + row * 2) % 4 === 0 && j % 3 === 1;
    box(g, x, y, 1, 1, dark ? (seam ? K : c[2]) : j === 0 ? c[0] : seam ? c[2] : h2(x >> 2, row) > 0.62 ? c[0] : c[1]);
  }
  function straw(g, x, y, j, h, dark, q) {
    if (q === 3 && j < h * 0.62 + Math.sin(x * 0.7) * 1.8 + h2(x, 5) * 2) { box(g, x, y, 1, 1, dark ? SNOW[2] : h2(x >> 1, j) > 0.1 ? SNOW[0] : SNOW[1]); return; }
    const n = h2(x, j >> 2); box(g, x, y, 1, 1, dark ? (n > 0.7 ? THATCH[1] : THATCH[2]) : j >= h - 2 ? THATCH[2] : n > 0.72 ? THATCH[0] : n < 0.2 ? THATCH[2] : THATCH[1]);
  }
  // a roof seen from its long side
  function ridge(g, x, y, w, h, inset, c, q) {
    for (let j = -1; j <= h; j++) { const k = inset * (1 - Math.max(0, j) / (h - 1)), a = Math.round(x + Math.max(0, k)), b = Math.round(x + w - Math.max(0, k)); box(g, a - 1, y + j, b - a + 2, 1, K); if (j >= 0 && j < h) for (let i = a; i < b; i++) (c === THATCH ? (straw(g, i, y + j, j, h, i > b - 4, q)) : tile(g, i, y + j, j, h, c, i > b - 4, q)); }
  }
  // a gable end: the wall runs up into a point, with the roof showing along both slopes
  function gable(g, cx, y, w, h, c, q, wall) {
    for (let j = -1; j < h; j++) { const a = Math.round((j + 1) / h * w / 2) + 1; box(g, cx - a - 1, y + j, a * 2 + 2, 1, K);
      if (j >= 0) { box(g, cx - a, y + j, a * 2, 1, wall || '#eadcc0'); if (!wall) box(g, cx + (a >> 1), y + j, a - (a >> 1), 1, '#cdb996'); const t = Math.min(a, 4);
        box(g, cx - a, y + j, t, 1, q === 3 ? SNOW[0] : c[0]); box(g, cx - a + t - 1, y + j, 1, 1, c[2]); box(g, cx + a - t, y + j, t, 1, q === 3 ? SNOW[1] : c[1]); box(g, cx + a - t, y + j, 1, 1, c[2]); } }
    box(g, cx - (w >> 1) - 2, y + h - 1, 5, 2, K); box(g, cx + (w >> 1) - 3, y + h - 1, 5, 2, K);
  }
  function timber(g, x, y, w, h, posts) {      // plaster between dark beams
    box(g, x, y, w, h, K); box(g, x + 1, y + 1, w - 2, h - 1, '#eadcc0'); box(g, x + 1, y + 1, 1, h - 1, '#fbf2dc'); box(g, x + w - 5, y + 1, 4, h - 1, '#cdb996');
    box(g, x + 1, y + 1, w - 2, 2, '#7a4c2c'); box(g, x + 1, y + 1, w - 2, 1, '#9c6a3c'); for (const p of posts || []) box(g, x + p, y + 1, 1, h - 1, '#7a4c2c');
  }
  const pane = (g, x, y, w, h) => { box(g, x - 1, y - 1, w + 2, h + 2, '#5a3724'); box(g, x, y, w, h, '#fbd878'); box(g, x, y, w, 1, '#fff3b8'); if (w > 3) box(g, x + (w >> 1), y, 1, h, '#b87f28'); box(g, x - 1, y + h + 1, w + 2, 1, '#b98a55'); };
  function door(g, x, y, w, h) { box(g, x - 1, y - 1, w + 2, h + 1, K); box(g, x, y - 1, w, h + 1, '#5a3724'); box(g, x, y, 1, h, '#8a5636'); box(g, x + (w >> 1), y, 1, h, '#3d2430'); box(g, x + w - 2, y + (h >> 1), 1, 1, '#f0bd55'); }
  const chimney = (g, x, y, h, q) => { box(g, x, y, 5, h, K); box(g, x + 1, y + 1, 3, h - 1, '#8d8790'); box(g, x + 1, y + 1, 1, h - 1, '#b9b1b4'); box(g, x - 1, y, 7, 2, K); if (q === 3) box(g, x, y - 1, 5, 1, '#fff'); };
  function banner(g, x, y, w, h, t) { box(g, x - 1, y - 1, w + 2, h + 1, K); box(g, x, y, w, h, t.T); box(g, x, y, w, 1, t.L); box(g, x + w - 1, y, 1, h, t.t); box(g, x, y + h, 1, 1, K); for (let i = 0; i < w; i++) { const d = Math.abs(i - (w - 1) / 2) < w / 4 ? 0 : 2; box(g, x + i, y + h, 1, d, t.T); box(g, x + i, y + h + d, 1, 1, K); } }
  const sack = (g, x, y) => { box(g, x, y + 1, 7, 6, K); box(g, x + 2, y, 3, 2, K); box(g, x + 1, y + 2, 5, 4, '#d9c39a'); box(g, x + 1, y + 2, 2, 3, '#f0e0ba'); };
  const bale = (g, x, y) => { box(g, x, y, 11, 8, K); box(g, x + 1, y + 1, 9, 6, '#d2a94e'); box(g, x + 1, y + 1, 9, 1, '#f0d078'); box(g, x + 3, y + 1, 1, 6, '#8f6a34'); box(g, x + 7, y + 1, 1, 6, '#8f6a34'); };
  function garden(g, x, y, w, q) {             // what grows by the door this season
    if (q === 3) { for (let i = 0; i < w; i++) box(g, x + i, y - (h2(i, x) * 2 | 0), 1, 2, '#fff'); return; }
    if (q === 2) { for (let i = 0; i + 5 < w; i += 7) { box(g, x + i, y - 3, 6, 5, K); box(g, x + i + 1, y - 2, 4, 3, '#e98a2e'); box(g, x + i + 1, y - 2, 1, 2, '#ffc065'); box(g, x + i + 2, y - 4, 1, 2, '#477f3a'); } return; }
    for (let i = 0; i < w; i++) { box(g, x + i, y - 1 - (h2(i, x) * 2 | 0), 1, 3, h2(i, 1) > 0.5 ? '#4f8f3c' : '#336b34'); if (i % 3 === 1) box(g, x + i, y - 2 - (i % 2), 1, 1, q ? ['#fbe08a', '#e95a4a'][i % 2] : ['#f6b9cb', '#fff'][i % 2]); }
  }
  const ground = (g, w) => box(g, -w - 1, -1, w * 2 + 3, 3, 'rgba(30,20,40,.28)');
  // each building stands on (0, 0)
  const B = {
    barn(g, q, t) { ground(g, 10); box(g, -10, -14, 21, 14, K); for (let x = -9; x < 10; x += 3) { box(g, x, -13, 2, 13, '#a85f42'); box(g, x, -13, 1, 13, '#c87d58'); } gable(g, 0, -27, 22, 14, THATCH, q, '#a85f42'); box(g, -3, -20, 6, 6, K); box(g, -2, -19, 4, 5, '#d2a94e'); box(g, -2, -19, 4, 1, '#f0d078'); box(g, -6, -11, 12, 11, K); box(g, -5, -10, 10, 10, '#6f4030'); for (let i = 0; i < 10; i++) { box(g, -5 + i, -10 + i, 1, 1, '#e6c8a0'); box(g, 4 - i, -10 + i, 1, 1, '#e6c8a0'); } box(g, -5, -10, 10, 1, '#e6c8a0'); banner(g, -9, -11, 2, 5, t); banner(g, 7, -11, 2, 5, t); bale(g, 4, -6); },
    mill(g, q, t, f) {
      ground(g, 8); for (let j = 0; j < 27; j++) { const a = Math.round(5 + j * 0.13); box(g, -a - 1, -27 + j, a * 2 + 2, 1, K); box(g, -a, -27 + j, a * 2, 1, '#eadcc0'); box(g, -a, -27 + j, 2, 1, '#fff6e2'); box(g, a >> 1, -27 + j, a - (a >> 1), 1, '#cdb996'); if (j % 6 === 5) box(g, -3 + j % 4, -27 + j, 3, 1, '#bfa983'); }
      for (let j = 0; j < 8; j++) { const a = Math.round(Math.sqrt(1 - Math.pow(1 - (j + 1) / 9, 2)) * 6) + 1; box(g, -a - 1, -35 + j, a * 2 + 2, 1, K); for (let i = -a; i < a; i++) tile(g, i, -35 + j, j, 8, TILE, i > a * 0.45, q); } box(g, -8, -27, 16, 1, K); door(g, -2, -8, 5, 8);
      for (let s = 0; s < 4; s++) { const a = f * Math.PI / 8 + s * Math.PI / 2 + 0.25, ux = Math.cos(a), uy = Math.sin(a), dot = (d, w, c, n) => box(g, Math.round(ux * d - uy * w), Math.round(-30 + uy * d + ux * w), n || 1, n || 1, c);
        for (let d = 4; d < 15.5; d += 0.5) for (let w = -1; w < 4.5; w += 0.5) dot(d, w, K, 2); for (let d = 5; d < 15; d += 0.5) for (let w = 1; w < 4; w += 0.5) dot(d, w, (d | 0) % 5 === 4 ? t.t : w < 2 ? t.L : t.T); for (let d = 0; d < 15; d += 0.5) { dot(d, -1, K, 2); dot(d, 0, '#b98a55'); } }
      box(g, -2, -32, 5, 5, K); box(g, -1, -31, 3, 3, '#f0bd55'); sack(g, 5, -6);
    },
    farm(g, q, t) { ground(g, 10); ridge(g, -12, -24, 24, 13, 4, TILE, q); timber(g, -10, -12, 20, 12, [10]); chimney(g, -8, -29, 8, q); pane(g, 3, -8, 4, 4); door(g, -4, -8, 4, 8); banner(g, -9, -9, 2, 5, t); garden(g, 1, -1, 8, q); }
  };
  const cache = {};
  function art(q, owner, f, swap) {
    const k = [q, owner, f, swap].join(); if (cache[k]) return cache[k];
    const c = cache[k] = canvas(W, H), g = c.getContext('2d'), t = owner < 0 ? NONE : TEAM[owner];
    for (const [b, x, y] of [['mill', 42, 60], ['farm', swap ? 69 : 15, swap ? 67 : 68], ['barn', swap ? 15 : 69, swap ? 68 : 67]]) { g.save(); g.translate(x, y); B[b](g, q, t, f); g.restore(); }
    return c;
  }
  root.Village = {
    draw(g, v, q, clock, calm) {               // every other village has its farmhouse and barn the other way round
      const swap = v.i % 2, f = calm ? 0 : Math.floor(clock * 3 + v.i) % 4, x = (v.x | 0) - (W >> 1), y = (v.y - 15 | 0) - FOOT, sx = swap ? 63 : 9;
      g.drawImage(art(q, v.owner, f, swap), x, y);
      for (let i = 0; i < 4; i++) { const p = ((calm ? 0.3 : clock * 0.22) + i / 4 + v.i * 0.13) % 1, r = 2 + p * 3 | 0; g.globalAlpha = 0.5 * (1 - p); box(g, x + sx + Math.sin(p * 5 + sx) * 1.5 + p * 4 | 0, y + 37 - p * 14 | 0, r, r, '#f2efe6'); }
      g.globalAlpha = 1;
    }
  };
})(self);
