// Finds units and strategies that are too strong. It plays computer matches and
// writes down what every unit type costs, hurts and loses, then stages
// even-gold fights and pits one-trick strategies against the normal computer.
// Usage: node tools/balance.js [matches] [duel|teams] [report|fights|tricks|all]
const fs = require('fs'), path = require('path'), Module = require('module');
const dir = path.join(__dirname, '../src');

// A copy of the rules that also reports who hurt whom.
function loadRules() {
  let s = fs.readFileSync(path.join(dir, 'sim.js'), 'utf8');
  const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('balance.js no longer matches sim.js: ' + a); s = s.replace(a, b); };
  rep('        foe.hp -= d.dps', '        const h0 = foe.hp; foe.hp -= d.dps');
  rep("        if (foe.type === 'keep') foe.hit = 1;", "        api.tally && api.tally(S, u, foe, h0);\n        if (foe.type === 'keep') foe.hit = 1;");
  rep('best.hp -= KEEP_DPS * dt;', "const h0 = best.hp; best.hp -= KEEP_DPS * dt; api.tally && api.tally(S, k, best, h0);");
  const file = path.join(dir, 'sim.js'), m = new Module(file); m.filename = file; m.paths = module.paths; m._compile(s, file); m.loaded = true; require.cache[file] = m; return m.exports;
}
const Sim = loadRules(), AI = require('../src/ai.js');
const KINDS = ['spear', 'archer', 'knight', 'trebuchet', 'king', 'keep'], cost = t => (Sim.TYPES[t] || { cost: 0 }).cost, pad = (v, n) => String(v).padStart(n);

function play(map, seed, extra, watch) {
  const n = map === 'teams' ? 4 : 2, S = Sim.newMatch({ map, seed, level: 1, bots: Array(n).fill(false) });
  while (!S.over) {
    for (let s = 0; s < n; s++) { if (extra && s === 0) extra(S); else AI.run(S, s); }
    Sim.step(S); if (watch) watch(S); S.events.length = 0;
  }
  return S;
}

function report(matches, map) {
  const hurt = {}, made = {}, lost = {}, rows = []; let farmLoss = 0;
  Sim.tally = (S, u, foe, h0) => {                    // value destroyed, in gold
    const v = foe.type === 'keep' ? 0 : Math.max(0, h0 - Math.max(0, foe.hp)) / foe.max * cost(foe.type), h = hurt[u.type] = hurt[u.type] || { value: 0, keep: 0, farm: 0 };
    if (foe.type === 'keep') h.keep += h0 - Math.max(0, foe.hp); else { h.value += v; if (foe.type === 'farmer') h.farm += v; }
  };
  for (let i = 0; i < matches; i++) {
    let flips = 0, cut = 0, hungry = [0, 0], out = [];
    const S = play(map, 4000 + i * 97, null, S => {
      for (const e of S.events) {
        if (e.e === 'trained') { const u = Sim.entity(S, e.id); if (u) made[u.type] = (made[u.type] || 0) + 1; }
        if (e.e === 'dead') lost[e.type] = (lost[e.type] || 0) + 1; if (e.e === 'village' && e.old >= 0) flips++; if (e.e === 'riderLost') cut++;
      }
      S.sides.forEach((p, s) => { if (p.hungry) hungry[s & 1] += Sim.STEP; });
    });
    rows.push({ minutes: +(S.t / 60).toFixed(1), winner: S.over.winner ? 'north' : 'south', by: S.over.why, villages: Sim.teamOwns(S, 0) + '-' + Sim.teamOwns(S, 1), 'changed hands': flips, 'squads raised': S.sides.map(p => p.stat.trained).join('/'),
      'squads lost': S.sides.map(p => p.stat.lost).join('/'), 'riders lost': cut, 'hungry s': hungry.map(Math.round).join('/'), 'gold left': S.sides.map(p => p.gold | 0).join('/'), 'food left': S.sides.map(p => p.food | 0).join('/') });
  }
  Sim.tally = null; if (matches <= 12) console.table(rows);
  const m = rows.map(r => r.minutes).sort((a, b) => a - b), by = {}; for (const r of rows) by[r.by] = (by[r.by] || 0) + 1;
  console.log(`${matches} ${map} matches: ${m[0]} to ${m[m.length - 1]} min, median ${m[m.length >> 1]}; south won ${rows.filter(r => r.winner === 'south').length}; decided by`, JSON.stringify(by));
  console.log('unit        raised/match  lost %   gold destroyed per gold spent   castle damage/match');
  for (const k of KINDS) { const h = hurt[k] || { value: 0, keep: 0, farm: 0 }, n = made[k] || 0; console.log(k.padEnd(11), pad((n / matches).toFixed(1), 12), pad(n ? Math.round((lost[k] || 0) / n * 100) + '%' : '-', 8), pad(n ? (h.value / (n * cost(k))).toFixed(2) : Math.round(h.value / matches) + ' gold/match', 24), pad(Math.round(h.keep / matches), 28)); }
  console.log('workers     raised/match', ((made.farmer || 0) / matches).toFixed(1), ' killed/match', ((lost.farmer || 0) / matches).toFixed(1));
}

// Both armies cost the same and meet in the open. Shows how much of the winner is left.
function clash(a, b, gold) {
  Sim.load('duel'); const S = Sim.newMatch({ seed: 9 }); S.t = 250; S.river = 'low'; S.units = []; const y0 = 640;
  S.keeps.forEach((k, i) => { k.x = i ? 9000 : -9000; });
  const put = (side, t) => { let n = gold / cost(t), i = 0; const all = Math.ceil(n - 0.01); while (n > 0.01) { const d = Sim.TYPES[t], hp = d.men * d.hp, col = i % 4, row = i / 4 | 0; S.units.push({ id: ++S.n, side, type: t, x: 210 + col * 40 + (all < 4 ? 40 : 0), y: y0 + (side ? -1 : 1) * (75 + row * 28), hp: hp * Math.min(1, n), max: hp, mode: 'hold', gx: 270, gy: y0, path: [], tid: 0, foe: 0, fight: 0, stamp: 0, calm: 0, look: 0, repath: 0, face: 1, moving: false, cold: false, work: 0, field: -1 }); n--; i++; } };
  put(0, a); put(1, b); for (const u of S.units) { u.mode = 'go'; u.gx = u.x; u.gy = y0; u.path = [{ x: u.x, y: y0 }]; }
  const worth = s => S.units.filter(u => u.side === s && u.hp > 0).reduce((n, u) => n + u.hp / u.max * cost(u.type), 0);
  for (let i = 0; i < 20 * 150 && worth(0) > 0 && worth(1) > 0; i++) { Sim.step(S); S.over = null; S.sides.forEach(p => { p.food = 300; }); S.events.length = 0; S.t = 250; }
  return (worth(0) - worth(1)) / gold;
}
function fights() {
  const T = ['spear', 'archer', 'knight'];
  for (const g of [240, 480]) { console.log(`Even fights with ${g} gold each: how much of the row's army is left (minus: the column won with that much left)`); console.log(''.padEnd(9), T.map(t => pad(t, 8)).join('')); for (const a of T) console.log(a.padEnd(9), T.map(b => pad(a === b ? '-' : Math.round(clash(a, b, g) * 100) + '%', 8)).join('')); }
}

// One-trick players against the normal computer, with equal income.
const real = Sim.squadsOf, away = new Set();
const TRICKS = {
  'normal (check)': null,
  'only spearmen': S => { S.sides[0].ai.want = 'spear'; AI.run(S, 0); }, 'only archers': S => { S.sides[0].ai.want = 'archer'; AI.run(S, 0); }, 'only knights': S => { S.sides[0].ai.want = 'knight'; AI.run(S, 0); },
  'farm raids': S => {                                // one squad of knights hunting farmers, once there are four squads
    if (!S.raid) S.raid = { next: 0, ids: [] }; const R = S.raid; R.ids = R.ids.filter(i => Sim.entity(S, i));
    if (real(S, 0).length >= 4 && !R.ids.length) { const k = real(S, 0).find(u => u.type === 'knight' && !R.ids.includes(u.id)); if (k) R.ids.push(k.id); else S.sides[0].ai.want = 'knight'; }
    away.clear(); R.ids.forEach(i => away.add(i)); AI.run(S, 0); away.clear();
    if (S.t > R.next && R.ids.length) { R.next = S.t + 6; const u = Sim.entity(S, R.ids[0]), prey = S.units.filter(f => f.side === 1 && f.type === 'farmer').map(f => [f, Sim.dist(f, u) + 400 * S.units.filter(e => e.side === 1 && e.type !== 'farmer' && Sim.dist(e, f) < 110).length + (Sim.dist(f, S.keeps[1]) < 120 ? 200 : 0)]).sort((a, b) => a[1] - b[1])[0];
      if (prey && (!R.last || R.last !== prey[0].id)) { R.last = prey[0].id; Sim.issue(S, 0, R.ids, { kind: 'attack', tid: prey[0].id }); } }
  },
  'first-chance trebuchet': S => rush(S, 'trebuchet'), 'early army rush': S => rush(S, null),
  'market first': S => { if (!S.markets[0]) { Sim.train(S, 0, 'market'); if (S.t < 60) return; } AI.run(S, 0); },
  'few farmers, buys food': S => { const p = S.sides[0]; if (S.t > 20 && !S.markets[0]) Sim.train(S, 0, 'market'); if (p.food < 70 && p.gold > 90) Sim.train(S, 0, 'buy'); const cap = Sim.farmCap; Sim.farmCap = () => 1; AI.run(S, 0); Sim.farmCap = cap; },
  'grows food to sell': S => { const p = S.sides[0]; if (!S.markets[0] && S.t > 60) Sim.train(S, 0, 'market'); if (Sim.farmersOf(S, 0).length < Sim.farmCap(S, 0)) Sim.train(S, 0, 'farmer'); if (p.food > 150) Sim.train(S, 0, 'sell'); AI.run(S, 0); },
  'farm first': S => { if (S.t < 150 && Sim.farmersOf(S, 0).length < Sim.farmCap(S, 0)) { Sim.train(S, 0, 'farmer'); if (Sim.farmersOf(S, 0).length < 4) S.sides[0].ai.want = 'knight'; } AI.run(S, 0); }
};
function rush(S, engine) {                            // everything at the castle, king close behind
  const R = S.rush || (S.rush = { next: 0, go: false }), p = S.sides[0], us = real(S, 0), king = Sim.kingOf(S, 0);
  const has = us.some(u => u.type === 'trebuchet'); if (engine && !has && S.t > Sim.SEASON - 60) { if (S.t >= Sim.SEASON) Sim.train(S, 0, engine); } else if (p.food < 40 && Sim.farmersOf(S, 0).length < 3) Sim.train(S, 0, 'farmer'); else Sim.train(S, 0, us.length % 2 ? 'spear' : 'archer');
  if (!R.go && (engine ? has : us.length >= 5)) R.go = true;
  if (!R.go) { for (const i of [1, 2]) if (S.t > 3 && !R['v' + i] && us[i - 1]) { R['v' + i] = 1; Sim.issue(S, 0, [us[i - 1].id], { kind: 'go', x: S.villages[i].x, y: S.villages[i].y }); } return; }
  if (S.t < R.next) return; R.next = S.t + 12;
  const idle = us.filter(u => u.mode === 'hold' && !u.fight || !R[u.id]); idle.forEach(u => { R[u.id] = 1; }); if (idle.length) Sim.issue(S, 0, idle.map(u => u.id), { kind: 'attack', tid: 2 });
  const f = us.filter(u => u.type !== 'king').sort((a, b) => a.y - b.y)[us.length >> 1]; if (f) Sim.issue(S, 0, [king.id], { kind: 'go', x: f.x, y: Math.min(800, f.y + 70) });
}
Sim.squadsOf = (S, s) => real(S, s).filter(u => !away.has(u.id));
function tricks(matches) {
  console.log(`One-trick strategies against the normal computer, ${matches} matches each`);
  for (const k in TRICKS) { let w = 0, t = [], why = {}; for (let i = 0; i < matches; i++) { const S = play('duel', 700 + i * 53, TRICKS[k]); if (!S.over.winner) { w++; why[S.over.why] = (why[S.over.why] || 0) + 1; } t.push(S.t / 60); } t.sort((a, b) => a - b); console.log(k.padEnd(22), pad(Math.round(w / matches * 100) + '% won', 9), ' median', t[t.length >> 1].toFixed(1), 'min, shortest', t[0].toFixed(1), JSON.stringify(why)); }
}
const [, , n = 10, map = 'duel', what = 'all'] = process.argv;
if (what === 'all' || what === 'report') report(+n, map);
if (what === 'all' || what === 'fights') fights();
if (what === 'all' || what === 'tricks') tricks(+n);
