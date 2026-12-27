// The title screen: a rider crosses the country while the year turns around him.
(function (root) {
  'use strict';
  const { Art, Sim } = root, box = Art.box;
  const SKY = [
    { a: '#6fb3dc', b: '#f7d9d0', far: '#8fb4cf', mid: '#7fb06a', hill: '#6aa04a', near: '#4f8a3c', road: '#c9a56c' },
    { a: '#4f9fd6', b: '#dff0d8', far: '#7aa7cc', mid: '#5f9f56', hill: '#4c8c3d', near: '#39733a', road: '#d6b77c' },
    { a: '#e0a26c', b: '#fbe2ac', far: '#b58f9e', mid: '#b99a4c', hill: '#a5803c', near: '#855f33', road: '#bd9961' },
    { a: '#93adcf', b: '#eef3fa', far: '#a9bcd6', mid: '#d3deed', hill: '#e6eef6', near: '#f6f9fc', road: '#c4bfca' }
  ];
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const mix = (a, b, k) => { a = hex(a); b = hex(b); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const ridge = (x, f, s) => Sim.noise(x * f + s, s) * 0.65 + Sim.noise(x * f * 2.7 + s, s + 9) * 0.35;

  root.Title = function (c, t) {
    const free = innerHeight - document.querySelector('#title .go').offsetHeight - document.querySelector('#title .card').offsetHeight;
    const px = Math.max(1, Math.min(Math.floor(free / 100), Math.round(innerWidth / 125))), w = Math.ceil(innerWidth / px), h = Math.ceil(innerHeight / px);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; c.style.width = w * px + 'px'; c.style.height = h * px + 'px'; }
    const g = c.getContext('2d'), turn = t / 8, q = Math.floor(turn) % 4, k = Math.max(0, (turn % 1 - 0.7) / 0.3), n = (q + 1) % 4, P = {};
    for (const key in SKY[0]) P[key] = mix(SKY[q][key], SKY[n][key], k);
    const foot = document.querySelector('#title .go').offsetHeight / px, ground = Math.round(h - foot - 18), x0 = t * 16;
    for (let i = 0; i < 14; i++) box(g, 0, Math.floor(ground * i / 14), w, Math.ceil(ground / 14) + 1, mix(P.a, P.b, i / 13));
    const sx = Math.round(w * 0.78), sy = Math.round(ground - 74);
    g.fillStyle = '#fff6d8'; for (let y = -8; y <= 8; y++) { const r = Math.round(Math.sqrt(70 - y * y)); g.fillRect(sx - r, sy + y, r * 2, 1); }
    const layer = (f, s, amp, base, sp, col, lit) => { for (let x = 0; x < w; x++) { const y = Math.round(ground - base - ridge(x + Math.floor(x0 * sp), f, s) * amp); g.fillStyle = col; g.fillRect(x, y, 1, h - y); if (lit) { g.fillStyle = lit; g.fillRect(x, y, 1, 2); } } };
    layer(0.035, 3, 58, 14, 0.08, P.far, mix(P.far, '#ffffff', 0.35));
    layer(0.02, 30, 40, 8, 0.2, P.mid);
    // the rival's keep slides slowly by
    const span = w + 150, kx = Math.round(span - ((x0 * 0.28 + span * 0.45) % span)) - 75;
    g.drawImage(Art.keeps[1][q === 3 || n === 3 && k > 0.5 ? 1 : 0], kx, ground - 92);
    layer(0.03, 60, 16, 5, 0.28, P.hill);
    const row = (gap, sp, y, seed) => {
      const off = x0 * sp, first = Math.floor(off / gap) - 1;
      for (let i = first; i < first + w / gap + 3; i++) {
        const r = Sim.hash(i, seed); if (r < 0.25) continue;
        const s = Sim.hash(i, seed + 5) < k ? n : q; g.drawImage(Art.trees[s][(r * 40 | 0) % 4], Math.round(i * gap + r * 9 - off), y - 28 + (r * 5 | 0));
      }
    };
    row(19, 0.6, ground - 2, 4);
    box(g, 0, ground - 3, w, h, P.near); box(g, 0, ground + 3, w, 7, P.road); box(g, 0, ground + 3, w, 1, mix(P.road, '#2a1b2e', 0.25));
    for (let i = 0; i < w / 5; i++) { const x = ((i * 37 - x0) % w + w) % w | 0; box(g, x, ground + 5 + i % 4, 3, 1, mix(P.road, '#2a1b2e', 0.14)); }
    const f = Math.floor(t * 7) % 2, rx = Math.round(w * 0.36), ry = ground - 13 - f;
    box(g, rx + 3, ground + 6, 16, 1, 'rgba(42,27,46,.35)'); g.drawImage(Art.sprites[0].rider[f][0], rx, ry);
    for (let i = 0; i < 3; i++) box(g, rx - 3 - i * 5 - (t * 20 % 5 | 0), ground + 4 - i, 2, 2, mix(P.road, '#ffffff', 0.4));
    row(47, 1.35, ground + 36, 11);
    const bits = [['#f7c5d5', 16], ['#fff6b0', 6], ['#d9542f', 22], ['#ffffff', 60]][k > 0.5 ? n : q];
    for (let i = 0; i < bits[1]; i++) { const a = Sim.hash(i, 1), b = Sim.hash(i, 2); box(g, ((a * w + Math.sin(t + i) * 5 - x0 * 0.7) % w + w) % w | 0, (b * h + t * (12 + a * 12)) % h | 0, 1, 1, bits[0]); }
  };
})(self);
