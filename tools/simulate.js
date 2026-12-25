// Plays whole matches, computer against computer, to check length and balance.
// Usage: node tools/simulate.js [matches] [level 0-2] [duel|teams]
const Sim = require('../src/sim.js'), AI = require('../src/ai.js');
const n = +process.argv[2] || 20, level = process.argv[3] == null ? 1 : +process.argv[3], map = process.argv[4] || 'duel';
Sim.load(map);

for (let y = 0, s = ''; y < Sim.H && process.argv.includes('--map'); y++, console.log(s), s = '')
  for (let x = 0; x < Sim.W; x++) s += '.T~=-+#'[Sim.grid[y * Sim.W + x]];
for (const r of ['flood', 'low', 'ice']) for (const v of Sim.VILLAGES.concat(Sim.KEEPS)) {
  const p = Sim.findPath((Sim.KEEPS[0].tx + 0.5) * 16, (Sim.KEEPS[0].ty - 4) * 16, (v.tx + 0.5) * 16, (v.ty + 2.5) * 16, r), e = p[p.length - 1];
  if (Math.hypot(e.x - (v.tx + 0.5) * 16, e.y - (v.ty + 2.5) * 16) > 20) console.log('UNREACHABLE', r, v);
}
const res = [], t0 = Date.now();
for (let i = 0; i < n; i++) {
  // The lower side always gets full income, like a steady human player.
  const S = Sim.newMatch({ map, seed: 1000 + i * 77, level, bots: map === 'teams' ? [false, true, false, true] : [false, true], gentle: [true, false, true, false] }), log = [];
  let fa = S.sides.map(() => 0), fw = S.sides.map(() => 999), outs = [], peak = 0, flips = 0, hungry = 0;
  while (!S.over) {
    S.sides.forEach((_, s) => AI.run(S, s)); Sim.step(S);
    peak = Math.max(peak, S.units.length);
    for (const e of S.events) { if (e.e === 'village' && e.old >= 0) flips++; if (e.e === 'hungry') hungry++; if (e.e === 'fallen') outs.push((S.t / 60).toFixed(0)); }
    S.events.length = 0;
    S.sides.forEach((p, s) => { if (Math.abs(S.t - Sim.SEASON * 3) < 0.03) fa[s] = Math.round(p.food); if (S.t > Sim.SEASON * 3) fw[s] = Math.min(fw[s], Math.round(p.food)); });
    if (S.units.some(u => !isFinite(u.x) || !isFinite(u.hp))) throw new Error('bad number');
  }
  res.push({ min: +(S.t / 60).toFixed(1), win: S.over.winner, why: S.over.why, peak, flips, hungry, barn: fa.join('/'), low: fw.join('/'), v: Sim.teamOwns(S, 0) + '-' + Sim.teamOwns(S, 1), outs: outs.join(),
    lost: S.sides.map(p => p.stat.lost).join('/'), sent: S.sides.map(p => p.stat.sent).join('/'), cut: S.sides.map(p => p.stat.ridersLost).join('/') });
}
console.table(res);
const m = res.map(r => r.min).sort((a, b) => a - b);
console.log('minutes: shortest', m[0], 'median', m[m.length >> 1], 'longest', m[m.length - 1], '| lower side won', res.filter(r => r.win === 0).length, 'of', n, '|', Date.now() - t0, 'ms');
