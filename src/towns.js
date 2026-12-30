// New looks for the villages (concept). Every town is drawn in code, in every season, with its cloth in its owner's colours.
(function (root) {
  'use strict';
  const { canvas, box, TEAM } = root.Art, K = '#2a1b2e', W = 84, H = 72, FOOT = 68;
  const NONE = { T: '#d9d1c4', t: '#a39c96', L: '#f6f2e8' };
  const TILE = ['#dd7d52', '#bf5a3e', '#8e3c34'], SLATE = ['#93a0c4', '#6d7aa1', '#4a5478'], THATCH = ['#e8c470', '#c99e4e', '#96703a'], PLUM = ['#b07a9c', '#8a5679', '#5f3a58'], SNOW = ['#ffffff', '#e1ebf5', '#b9c9dc'];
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
  const brace = (g, x, y, n, d) => { for (let i = 0; i < n; i++) box(g, x + i * d, y + i, 1, 1, '#7a4c2c'); };
  const pane = (g, x, y, w, h) => { box(g, x - 1, y - 1, w + 2, h + 2, '#5a3724'); box(g, x, y, w, h, '#fbd878'); box(g, x, y, w, 1, '#fff3b8'); if (w > 3) box(g, x + (w >> 1), y, 1, h, '#b87f28'); box(g, x - 1, y + h + 1, w + 2, 1, '#b98a55'); };
  function door(g, x, y, w, h) { box(g, x - 1, y - 1, w + 2, h + 1, K); box(g, x, y - 1, w, h + 1, '#5a3724'); box(g, x, y, 1, h, '#8a5636'); box(g, x + (w >> 1), y, 1, h, '#3d2430'); box(g, x + w - 2, y + (h >> 1), 1, 1, '#f0bd55'); }
  function stone(g, x, y, w, h, warm) {
    const c = warm ? ['#e9dcc4', '#d3c2a6', '#a8957f', '#bdaa8f'] : ['#cfcac8', '#ada6aa', '#7f7886', '#918a94'];
    box(g, x, y, w, h, K); box(g, x + 1, y + 1, w - 2, h - 1, c[1]); box(g, x + 1, y + 1, 2, h - 1, c[0]); box(g, x + w - 4, y + 1, 3, h - 1, c[2]);
    for (let j = 0; j < h - 3; j += 4) for (let i = (j / 4) % 2 * 4; i < w - 6; i += 8) { box(g, x + 2 + i, y + 3 + j, 4, 1, c[3]); if (h2(x + i, j) > 0.6) box(g, x + 2 + i, y + 1 + j, 3, 1, c[0]); }
  }
  const chimney = (g, x, y, h, q) => { box(g, x, y, 5, h, K); box(g, x + 1, y + 1, 3, h - 1, '#8d8790'); box(g, x + 1, y + 1, 1, h - 1, '#b9b1b4'); box(g, x - 1, y, 7, 2, K); if (q === 3) box(g, x, y - 1, 5, 1, '#fff'); };
  function banner(g, x, y, w, h, t) { box(g, x - 1, y - 1, w + 2, h + 1, K); box(g, x, y, w, h, t.T); box(g, x, y, w, 1, t.L); box(g, x + w - 1, y, 1, h, t.t); box(g, x, y + h, 1, 1, K); for (let i = 0; i < w; i++) { const d = Math.abs(i - (w - 1) / 2) < w / 4 ? 0 : 2; box(g, x + i, y + h, 1, d, t.T); box(g, x + i, y + h + d, 1, 1, K); } }
  const barrel = (g, x, y) => { box(g, x, y, 7, 8, K); box(g, x + 1, y + 1, 5, 6, '#9c6a3c'); box(g, x + 1, y + 1, 1, 6, '#c08a4e'); box(g, x + 1, y + 2, 5, 1, '#6b6470'); box(g, x + 1, y + 5, 5, 1, '#6b6470'); };
  const sack = (g, x, y) => { box(g, x, y + 1, 7, 6, K); box(g, x + 2, y, 3, 2, K); box(g, x + 1, y + 2, 5, 4, '#d9c39a'); box(g, x + 1, y + 2, 2, 3, '#f0e0ba'); };
  const bale = (g, x, y) => { box(g, x, y, 11, 8, K); box(g, x + 1, y + 1, 9, 6, '#d2a94e'); box(g, x + 1, y + 1, 9, 1, '#f0d078'); box(g, x + 3, y + 1, 1, 6, '#8f6a34'); box(g, x + 7, y + 1, 1, 6, '#8f6a34'); };
  function garden(g, x, y, w, q) {             // what grows by the door this season
    if (q === 3) { for (let i = 0; i < w; i++) box(g, x + i, y - (h2(i, x) * 2 | 0), 1, 2, '#fff'); return; }
    if (q === 2) { for (let i = 0; i + 5 < w; i += 7) { box(g, x + i, y - 3, 6, 5, K); box(g, x + i + 1, y - 2, 4, 3, '#e98a2e'); box(g, x + i + 1, y - 2, 1, 2, '#ffc065'); box(g, x + i + 2, y - 4, 1, 2, '#477f3a'); } return; }
    for (let i = 0; i < w; i++) { box(g, x + i, y - 1 - (h2(i, x) * 2 | 0), 1, 3, h2(i, 1) > 0.5 ? '#4f8f3c' : '#336b34'); if (i % 3 === 1) box(g, x + i, y - 2 - (i % 2), 1, 1, q ? ['#fbe08a', '#e95a4a'][i % 2] : ['#f6b9cb', '#fff'][i % 2]); }
  }
  const spire = (g, cx, y, h, s, c, q) => { for (let j = 0; j < h; j++) { const a = Math.round(1 + j * s); box(g, cx - a - 1, y + j, a * 2 + 3, 1, K); for (let i = -a; i <= a; i++) tile(g, cx + i, y + j, j, h, c, i > a * 0.4, q); } box(g, cx - 1, y - 1, 3, 1, K); };
  const shade = (g, x, w) => box(g, x, FOOT - 1, w, 3, 'rgba(30,20,40,.28)');

  const LOOK = [
    function timberTown(g, q, t) {
      shade(g, 4, 76);
      timber(g, 5, 50, 20, 17, [6]); gable(g, 15, 33, 22, 18, TILE, q); pane(g, 13, 42, 4, 4); pane(g, 8, 55, 3, 4); door(g, 15, 57, 5, 10);
      ridge(g, 54, 39, 26, 13, 4, SLATE, q); timber(g, 57, 51, 21, 16, [7, 14]); chimney(g, 72, 32, 11, q); pane(g, 59, 56, 4, 4); door(g, 66, 57, 5, 10); pane(g, 73, 56, 3, 4);
      timber(g, 28, 50, 27, 17, [8, 19]); box(g, 26, 48, 31, 3, K); box(g, 27, 49, 29, 1, '#9c6a3c'); timber(g, 26, 33, 31, 16, [7, 15, 23]); chimney(g, 51, 11, 16, q); gable(g, 41, 8, 36, 26, TILE, q);
      for (const x of [29, 36, 44, 51]) pane(g, x, 38, 3, 5); pane(g, 38, 20, 6, 6); box(g, 32, 30, 19, 1, '#7a4c2c'); door(g, 37, 56, 9, 11); pane(g, 31, 55, 3, 5); pane(g, 49, 55, 3, 5);
      banner(g, 32, 45, 4, 8, t); banner(g, 47, 45, 4, 8, t);
      box(g, 77, 52, 6, 1, K); box(g, 78, 53, 5, 6, K); box(g, 79, 54, 3, 4, t.T); box(g, 79, 54, 3, 1, t.L); barrel(g, 22, 61); garden(g, 5, 67, 8, q); garden(g, 55, 67, 9, q);
    },
    function chapelTown(g, q, t) {
      shade(g, 2, 79);
      ridge(g, 1, 45, 22, 12, 4, THATCH, q); timber(g, 4, 56, 17, 11, []); chimney(g, 15, 39, 8, q); pane(g, 7, 59, 3, 4); door(g, 13, 59, 4, 8);
      ridge(g, 62, 47, 20, 11, 4, THATCH, q); timber(g, 65, 57, 15, 10, []); pane(g, 74, 60, 3, 3); door(g, 68, 60, 4, 7);
      stone(g, 37, 50, 28, 17, 1); ridge(g, 35, 34, 33, 17, 3, SLATE, q);
      for (const x of [42, 49, 56]) { box(g, x - 1, 53, 5, 10, K); box(g, x, 52, 3, 1, K); const c = ['#5fb7d9', '#f0bd55', '#e0685a', '#7ccf8a']; for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) box(g, x + i, 54 + j, 1, 1, c[(i + (j >> 1) * 3) % 4]); box(g, x, 53, 3, 1, '#fff3b8'); }
      stone(g, 22, 30, 17, 37, 1); box(g, 20, 28, 21, 4, K); box(g, 21, 29, 19, 2, '#d3c2a6'); box(g, 21, 29, 19, 1, q === 3 ? '#fff' : '#f3e8d2');
      spire(g, 30, 8, 20, 0.38, SLATE, q); box(g, 29, 0, 3, 9, K); box(g, 30, 1, 1, 8, '#f0bd55'); box(g, 27, 2, 7, 3, K); box(g, 28, 3, 5, 1, '#fbe08a');
      box(g, 26, 34, 9, 10, K); box(g, 27, 33, 7, 1, K); box(g, 27, 35, 7, 8, '#3d2b48'); box(g, 28, 36, 5, 4, '#e9b44c'); box(g, 29, 36, 2, 3, '#fbe08a'); box(g, 27, 40, 7, 1, '#b87f28'); box(g, 30, 41, 1, 1, '#fbe08a');
      box(g, 26, 56, 9, 11, K); box(g, 27, 55, 7, 1, K); box(g, 27, 57, 7, 10, '#7a4c2c'); box(g, 30, 57, 1, 10, K); box(g, 27, 57, 7, 1, '#b98a55'); banner(g, 28, 46, 5, 6, t);
      for (let x = 40; x < 64; x += 6) { box(g, x, 63, 6, 5, K); box(g, x, 64, 5, 3, '#b9b1b4'); box(g, x, 64, 5, 1, q === 3 ? '#fff' : '#d8d2d0'); } garden(g, 4, 67, 8, q); garden(g, 73, 67, 8, q);
    },
    function millTown(g, q, t, f) {
      shade(g, 1, 80);
      ridge(g, 0, 43, 29, 14, 3, THATCH, q); box(g, 3, 56, 24, 11, K); for (let x = 4; x < 26; x += 3) { box(g, x, 57, 2, 10, '#9c5a3c'); box(g, x, 57, 1, 10, '#bf7a50'); } box(g, 8, 57, 11, 10, K); box(g, 9, 58, 9, 9, '#6f4030'); for (let i = 0; i < 9; i++) { box(g, 9 + i, 58 + i, 1, 1, '#d9b48a'); box(g, 17 - i, 58 + i, 1, 1, '#d9b48a'); }
      ridge(g, 57, 46, 25, 11, 4, TILE, q); timber(g, 60, 56, 19, 11, []); chimney(g, 74, 39, 8, q); pane(g, 63, 60, 3, 3); door(g, 68, 60, 4, 7); pane(g, 74, 60, 3, 3);
      for (let j = 0; j < 38; j++) { const a = Math.round(7 + j * 0.14 + (j > 32 ? (j - 32) * 0.2 : 0)); box(g, 42 - a - 1, 29 + j, a * 2 + 2, 1, K); box(g, 42 - a, 29 + j, a * 2, 1, '#eadcc0'); box(g, 42 - a, 29 + j, 2, 1, '#fff6e2'); box(g, 42 + (a >> 1), 29 + j, a - (a >> 1), 1, '#cdb996'); if (j % 6 === 5) for (let i = -a + 3 + (j % 4); i < a - 3; i += 7) box(g, 42 + i, 29 + j, 3, 1, '#bfa983'); }
      box(g, 29, 51, 27, 3, K); box(g, 30, 52, 25, 1, q === 3 ? '#fff' : '#c08a4e'); for (let x = 30; x < 55; x += 4) box(g, x, 47, 1, 4, K); box(g, 29, 46, 27, 2, K); box(g, 30, 46, 25, 1, '#b98a55');
      for (let j = 0; j < 10; j++) { const a = Math.round(Math.sqrt(1 - Math.pow(1 - (j + 1) / 11, 2)) * 8) + 1; box(g, 42 - a - 1, 19 + j, a * 2 + 2, 1, K); for (let i = -a; i < a; i++) tile(g, 42 + i, 19 + j, j, 10, PLUM, i > a * 0.45, q); } box(g, 32, 29, 20, 1, K);
      door(g, 39, 58, 6, 9); pane(g, 40, 37, 4, 4);
      const cx = 42, cy = 25;                   // four sails, their cloth in the owner's colours
      for (let s = 0; s < 4; s++) { const a = f * Math.PI / 8 + s * Math.PI / 2 + 0.25, ux = Math.cos(a), uy = Math.sin(a), dot = (d, w, c, n) => box(g, Math.round(cx + ux * d - uy * w), Math.round(cy + uy * d + ux * w), n || 1, n || 1, c);
        for (let d = 5; d < 22.5; d += 0.5) for (let w = -1; w < 6.5; w += 0.5) dot(d, w, K, 2); for (let d = 6; d < 22; d += 0.5) for (let w = 1; w < 5.6; w += 0.5) dot(d, w, (d | 0) % 6 === 5 ? t.t : w < 2.2 ? t.L : t.T); for (let d = 0; d < 22; d += 0.5) { dot(d, -1, K, 2); dot(d, 0, '#b98a55'); } }
      box(g, cx - 2, cy - 2, 6, 6, K); box(g, cx - 1, cy - 1, 4, 4, '#f0bd55'); box(g, cx, cy, 1, 1, '#fff6b0');
      bale(g, 19, 61); bale(g, 27, 61); bale(g, 23, 55); sack(g, 47, 61); sack(g, 53, 61); garden(g, 61, 67, 7, q);
    },
    function greatHall(g, q, t) {
      shade(g, 5, 75);
      const x0 = 9, x1 = 75, u = x => Math.pow(Math.abs(x + 0.5 - 42) / 33, 2), top = x => 27 - Math.round(u(x) * 9), low = x => 52 + Math.round(u(x) * 2);
      box(g, 13, 50, 58, 17, K); for (let x = 14; x < 70; x += 4) { box(g, x, 52, 3, 15, '#8a5636'); box(g, x, 52, 1, 15, '#ad7446'); }
      for (let x = x0; x < x1; x++) { const a = top(x), b = low(x); box(g, x, a - 1, 1, b - a + 3, K); for (let y = a; y <= b; y++) straw(g, x, y, y - a, b - a, x > x1 - 5, q); box(g, x, a, 1, 2, q === 3 ? '#fff' : '#9c6a3c'); if (q !== 3 && x % 6 < 2) box(g, x, a, 1, 4, '#7a4c2c'); if (q !== 3) box(g, x, Math.round(38 - u(x) * 4), 1, 1, '#7a4c2c'); }
      for (const x of [x0 - 1, x1]) box(g, x, top(x) - 1, 1, low(x) - top(x) + 3, K);
      for (const [x, m] of [[x0, -1], [x1 - 1, 1]]) {            // carved beasts on the gable ends
        const p = [[0, 0, 3], [1, -3, 3], [1, -6, 3], [2, -9, 3], [4, -11, 5], [6, -10, 3]]; for (const [a, b, w] of p) box(g, x + m * a - (w >> 1) - 1, 16 + b - 1, w + 2, 5, K); for (const [a, b, w] of p) { box(g, x + m * a - (w >> 1), 16 + b, w, 3, '#b98a55'); box(g, x + m * a - (w >> 1), 16 + b, w, 1, '#d9b06e'); } box(g, x + m * 4, 6, 1, 1, K); }
      gable(g, 42, 31, 26, 20, THATCH, q, '#9c6a3c'); box(g, 32, 50, 20, 17, K); for (const x of [33, 49]) { box(g, x, 50, 2, 17, '#c08a4e'); box(g, x, 50, 1, 17, '#e0b274'); }
      box(g, 36, 52, 12, 15, '#3a2028'); box(g, 37, 57, 10, 10, '#7c3a28'); box(g, 39, 60, 6, 7, '#e08a3a'); box(g, 40, 63, 4, 4, '#fbe08a');
      const shield = (x, y, c) => { box(g, x, y - 1, 6, 8, K); box(g, x - 1, y, 8, 6, K); box(g, x, y, 6, 6, c.T); box(g, x, y, 3, 2, c.L); box(g, x, y + 5, 6, 1, c.t); box(g, x + 2, y + 2, 2, 2, '#f0bd55'); for (const [i, j] of [[0, 0], [5, 0], [0, 5], [5, 5]]) box(g, x + i, y + j, 1, 1, K); }; shield(39, 40, t);
      for (const [i, x] of [15, 24, 54, 63].entries()) shield(x, 56, i % 3 ? NONE : t);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) { const x = 68 + i * 4 + r * 2, y = 63 - r * 4; box(g, x, y, 5, 5, K); box(g, x + 1, y + 1, 3, 3, '#d9b48a'); box(g, x + 2, y + 2, 1, 1, '#9c6a3c'); }
      garden(g, 14, 67, 14, q); garden(g, 53, 67, 13, q);
    },
    function walledTown(g, q, t) {
      shade(g, 2, 80);
      stone(g, 36, 23, 12, 26, 1); spire(g, 41, 7, 16, 0.38, SLATE, q); box(g, 39, 28, 6, 6, K); box(g, 40, 29, 4, 4, '#f6f2e8'); box(g, 41, 29, 1, 3, K); box(g, 41, 31, 2, 1, K);
      ridge(g, 46, 27, 22, 11, 4, PLUM, q); timber(g, 49, 38, 17, 14, []); pane(g, 52, 42, 3, 4); pane(g, 59, 42, 3, 4);
      timber(g, 18, 39, 18, 14, []); gable(g, 27, 23, 20, 17, TILE, q); pane(g, 25, 32, 4, 4); pane(g, 21, 44, 3, 4); pane(g, 29, 44, 3, 4); chimney(g, 33, 24, 12, q);
      stone(g, 12, 51, 60, 16); for (let x = 16; x < 70; x += 7) { box(g, x, 47, 5, 6, K); box(g, x + 1, 48, 3, 5, '#ada6aa'); box(g, x + 1, 48, 1, 5, '#cfcac8'); if (q === 3) box(g, x, 46, 5, 2, '#fff'); }
      stone(g, 31, 43, 23, 24); for (const x of [30, 37, 43, 50]) { box(g, x, 38, 5, 7, K); box(g, x + 1, 39, 3, 6, '#ada6aa'); box(g, x + 1, 39, 1, 6, '#cfcac8'); if (q === 3) box(g, x, 37, 5, 2, '#fff'); }
      box(g, 37, 53, 11, 14, K); box(g, 38, 51, 9, 2, K); box(g, 38, 54, 9, 13, '#3a2028'); for (let x = 39; x < 47; x += 3) box(g, x, 52, 1, 9, '#918a94'); box(g, 38, 56, 9, 1, '#918a94');
      banner(g, 32, 47, 3, 9, t); banner(g, 50, 47, 3, 9, t);
      for (const x of [2, 66]) { stone(g, x, 40, 16, 28); box(g, x - 1, 38, 18, 4, K); box(g, x, 39, 16, 2, '#cfcac8'); spire(g, x + 8, 22, 17, 0.42, [t.L, t.T, t.t], q); box(g, x + 7, 17, 3, 6, K); box(g, x + 8, 17, 1, 5, '#f0bd55'); box(g, x + 7, 47, 3, 7, K); box(g, x + 8, 48, 1, 5, '#fbd878'); }
      garden(g, 19, 67, 10, q); garden(g, 56, 67, 9, q);
    }
  ];
  // ------------------------------------------------ villages of three separate buildings: each stands on (0, 0)
  const ground = (g, w) => box(g, -w - 1, -1, w * 2 + 3, 3, 'rgba(30,20,40,.28)');
  const pennant = (g, x, y, t) => { box(g, x - 1, y - 9, 3, 10, K); box(g, x, y - 8, 1, 9, '#d9b06e'); for (let j = 0; j < 5; j++) { const n = 7 - Math.abs(2 - j) * 2; box(g, x + 1, y - 9 + j, n + 1, 1, K); } box(g, x + 1, y - 10, 4, 1, K); box(g, x + 1, y - 4, 4, 1, K); for (let j = 0; j < 5; j++) { const n = 7 - Math.abs(2 - j) * 2; box(g, x + 1, y - 9 + j, n, 1, j < 1 ? t.L : j > 3 ? t.t : t.T); } };
  const B = {
    beam(g, q, t) { ground(g, 9); chimney(g, 4, -29, 12, q); timber(g, -9, -13, 18, 13, [6, 11]); gable(g, 0, -28, 20, 16, TILE, q); pane(g, -2, -19, 4, 4); box(g, -5, -13, 10, 1, '#7a4c2c'); door(g, -2, -9, 5, 9); pane(g, -7, -9, 3, 4); banner(g, 5, -10, 3, 5, t); garden(g, -9, -1, 6, q); },
    thatch(g, q, t) { ground(g, 10); ridge(g, -12, -24, 24, 13, 4, THATCH, q); timber(g, -10, -12, 20, 12, [9]); chimney(g, 4, -29, 8, q); pane(g, -7, -8, 4, 4); door(g, 1, -8, 4, 8); banner(g, 7, -9, 2, 5, t); garden(g, -9, -1, 8, q); },
    slate(g, q, t) { ground(g, 10); ridge(g, -12, -25, 24, 13, 4, SLATE, q); stone(g, -10, -12, 20, 12, 1); chimney(g, -9, -30, 9, q); for (let j = 0; j < 4; j++) { box(g, 1 - j, -25 + j, 4 + j * 2, 1, K); if (j) box(g, 2 - j, -25 + j, 2 + j * 2, 1, q === 3 ? '#fff' : SLATE[j > 2 ? 1 : 0]); } box(g, -1, -21, 8, 7, K); box(g, 0, -20, 6, 6, '#eadcc0'); box(g, 1, -20, 4, 5, '#5a3724'); box(g, 2, -19, 2, 3, '#fbd878'); pane(g, 4, -8, 4, 4); door(g, -3, -8, 4, 8); banner(g, -8, -9, 3, 5, t); garden(g, 3, -1, 7, q); },
    barn(g, q, t) { ground(g, 10); box(g, -10, -14, 21, 14, K); for (let x = -9; x < 10; x += 3) { box(g, x, -13, 2, 13, '#a85f42'); box(g, x, -13, 1, 13, '#c87d58'); } gable(g, 0, -27, 22, 14, THATCH, q, '#a85f42'); box(g, -3, -20, 6, 6, K); box(g, -2, -19, 4, 5, '#d2a94e'); box(g, -2, -19, 4, 1, '#f0d078'); box(g, -6, -11, 12, 11, K); box(g, -5, -10, 10, 10, '#6f4030'); for (let i = 0; i < 10; i++) { box(g, -5 + i, -10 + i, 1, 1, '#e6c8a0'); box(g, 4 - i, -10 + i, 1, 1, '#e6c8a0'); } box(g, -5, -10, 10, 1, '#e6c8a0'); banner(g, -9, -11, 2, 5, t); banner(g, 7, -11, 2, 5, t); bale(g, 4, -6); },
    mill(g, q, t, f) {
      ground(g, 8); for (let j = 0; j < 27; j++) { const a = Math.round(5 + j * 0.13); box(g, -a - 1, -27 + j, a * 2 + 2, 1, K); box(g, -a, -27 + j, a * 2, 1, '#eadcc0'); box(g, -a, -27 + j, 2, 1, '#fff6e2'); box(g, a >> 1, -27 + j, a - (a >> 1), 1, '#cdb996'); if (j % 6 === 5) box(g, -3 + j % 4, -27 + j, 3, 1, '#bfa983'); }
      for (let j = 0; j < 8; j++) { const a = Math.round(Math.sqrt(1 - Math.pow(1 - (j + 1) / 9, 2)) * 6) + 1; box(g, -a - 1, -35 + j, a * 2 + 2, 1, K); for (let i = -a; i < a; i++) tile(g, i, -35 + j, j, 8, TILE, i > a * 0.45, q); } box(g, -8, -27, 16, 1, K); door(g, -2, -8, 5, 8);
      for (let s = 0; s < 4; s++) { const a = f * Math.PI / 8 + s * Math.PI / 2 + 0.25, ux = Math.cos(a), uy = Math.sin(a), dot = (d, w, c, n) => box(g, Math.round(ux * d - uy * w), Math.round(-30 + uy * d + ux * w), n || 1, n || 1, c);
        for (let d = 4; d < 15.5; d += 0.5) for (let w = -1; w < 4.5; w += 0.5) dot(d, w, K, 2); for (let d = 5; d < 15; d += 0.5) for (let w = 1; w < 4; w += 0.5) dot(d, w, (d | 0) % 5 === 4 ? t.t : w < 2 ? t.L : t.T); for (let d = 0; d < 15; d += 0.5) { dot(d, -1, K, 2); dot(d, 0, '#b98a55'); } }
      box(g, -2, -32, 5, 5, K); box(g, -1, -31, 3, 3, '#f0bd55'); sack(g, 5, -6);
    },
    farm(g, q, t) { ground(g, 10); ridge(g, -12, -24, 24, 13, 4, TILE, q); timber(g, -10, -12, 20, 12, [10]); chimney(g, -8, -29, 8, q); pane(g, 3, -8, 4, 4); door(g, -4, -8, 4, 8); banner(g, -9, -9, 2, 5, t); garden(g, 1, -1, 8, q); },
    smithy(g, q, t) { ground(g, 11); box(g, 3, -33, 8, 14, K); box(g, 4, -32, 6, 13, '#8d8790'); box(g, 4, -32, 2, 13, '#b9b1b4'); box(g, 2, -34, 10, 3, K); box(g, 3, -33, 8, 1, q === 3 ? '#fff' : '#a9a3a6'); ridge(g, -12, -24, 24, 12, 3, SLATE, q); stone(g, -10, -12, 20, 12); box(g, -8, -10, 11, 10, K); box(g, -7, -9, 9, 9, '#3a2028'); box(g, -6, -6, 7, 4, '#c8452e'); box(g, -5, -6, 5, 3, '#f0913a'); box(g, -4, -5, 3, 2, '#fbe08a'); banner(g, 5, -9, 3, 5, t); box(g, 3, -4, 8, 3, K); box(g, 4, -4, 6, 1, '#b9c0cf'); box(g, 5, -2, 4, 2, K); },
    inn(g, q, t) { ground(g, 9); chimney(g, 5, -36, 12, q); timber(g, -8, -12, 17, 12, []); timber(g, -10, -22, 20, 11, [6, 13]); gable(g, 0, -36, 22, 15, TILE, q); pane(g, -2, -28, 4, 4); pane(g, -7, -18, 3, 4); pane(g, -1, -18, 3, 4); pane(g, 5, -18, 3, 4); door(g, -3, -8, 6, 8); pane(g, 5, -8, 2, 4); banner(g, -7, -10, 3, 5, t); barrel(g, 7, -6); },
    baker(g, q, t) { ground(g, 10); ridge(g, -12, -25, 24, 12, 4, PLUM, q); timber(g, -10, -13, 20, 13, []); chimney(g, -9, -30, 8, q); door(g, 4, -8, 4, 8); box(g, -9, -8, 11, 8, K); box(g, -8, -7, 9, 3, '#5a3724'); for (let i = 0; i < 3; i++) { box(g, -8 + i * 3, -6, 2, 2, '#e8b060'); box(g, -8 + i * 3, -6, 2, 1, '#ffdf98'); } box(g, -8, -3, 9, 3, '#9c6a3c'); box(g, -8, -3, 9, 1, '#c08a4e'); for (let j = 0; j < 4; j++) { box(g, -10 - (j >> 1), -12 + j, 13 + (j >> 1) * 2, 1, K); for (let i = 0; i < 11 + (j >> 1) * 2; i++) box(g, -9 - (j >> 1) + i, -12 + j, 1, 1, (i >> 1) % 2 ? '#f6f2e8' : j ? t.T : t.L); } box(g, -11, -8, 15, 1, K); },
    chapel(g, q, t) { ground(g, 10); stone(g, -10, -14, 20, 14, 1); gable(g, 0, -29, 22, 16, SLATE, q, '#d3c2a6'); box(g, -4, -39, 9, 11, K); box(g, -3, -38, 7, 10, '#d3c2a6'); box(g, -3, -38, 2, 10, '#f3e8d2'); box(g, -1, -36, 4, 6, '#3d2b48'); box(g, -1, -35, 4, 3, '#e9b44c'); box(g, 0, -35, 1, 2, '#fbe08a'); spire(g, 0, -45, 6, 0.7, SLATE, q); box(g, -1, -50, 3, 6, K); box(g, 0, -50, 1, 5, '#f0bd55'); box(g, -2, -49, 5, 1, '#fbe08a');
      box(g, -3, -21, 6, 6, K); box(g, -2, -20, 4, 4, '#5fb7d9'); box(g, -2, -20, 2, 2, '#f0bd55'); box(g, 0, -18, 2, 2, '#e0685a'); box(g, -3, -10, 7, 10, K); box(g, -2, -11, 5, 1, K); box(g, -2, -9, 5, 9, '#7a4c2c'); box(g, 0, -9, 1, 9, K); banner(g, -8, -11, 3, 6, t); banner(g, 6, -11, 3, 6, t); }
  };
  const three = (l, m, r) => (g, q, t, f, swap) => { for (const [k, x, y] of [[m, 42, 60], [swap ? r : l, 15, 68], [swap ? l : r, 69, 67]]) { g.save(); g.translate(x, y); B[k](g, q, t, f); g.restore(); } };
  LOOK.push(three('thatch', 'beam', 'slate'), three('farm', 'mill', 'barn'), three('smithy', 'inn', 'baker'), three('thatch', 'chapel', 'farm'));
  const SMOKE = [[[53, 9], [74, 30]], [[17, 37]], [[76, 37]], [[42, 25]], [[35, 22]], [[48, 29], [21, 37]], [[9, 37]], [[49, 22], [21, 32]], [[21, 37], [63, 36]]], cache = {};
  root.Towns = {
    pick: -1, look(i) { return this.pick === 'mix3' ? (i > 7 ? 8 : 5 + i % 4) : this.pick === 'mix' ? i > 7 ? 4 : this.mix[i % 4] : this.pick; }, mix: [0, 1, 2, 3],      // -1 is today's three cottages
    names: ['Timber Town', 'Chapel Town', 'Mill Town', 'The Great Hall', 'Walled Town', 'Cottages', 'Farm village', 'Craft village', 'Chapel village'], W, H, FOOT,
    art(kind, q, owner, f, swap) { const k = [kind, q, owner, f, swap].join(); if (!cache[k]) { cache[k] = canvas(W, H); LOOK[kind](cache[k].getContext('2d'), q, owner < 0 ? NONE : TEAM[owner], f, swap); } return cache[k]; },
    draw(g, kind, x, y, q, owner, clock, calm, swap) {
      const f = (kind === 2 || kind === 6) && !calm ? Math.floor(clock * 3) % 4 : 0; x = (x | 0) - (W >> 1); y = (y | 0) - FOOT; g.drawImage(this.art(kind, q, owner, f, swap ? 1 : 0), x, y);
      for (const [sx, sy] of swap && kind > 4 ? [] : SMOKE[kind]) for (let i = 0; i < 4; i++) { const p = ((calm ? 0.3 : clock * 0.22) + i / 4 + sx * 0.13) % 1, r = 2 + p * 3 | 0; g.globalAlpha = 0.5 * (1 - p); box(g, x + sx + Math.sin(p * 5 + sx) * 1.5 + p * 4 | 0, y + sy - p * 14 | 0, r, r, '#f2efe6'); } g.globalAlpha = 1;
    }
  };
})(self);
