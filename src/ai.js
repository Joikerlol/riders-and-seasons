// The rival king. He plays by the same rules as the player: his orders go
// through Sim.issue, so his distant squads also wait for riders you can stop.
(function (root) {
  'use strict';
  const Sim = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.Sim;
  const { dist } = Sim;

  function run(S, side) {
    if (S.over) return;
    const me = S.sides[side], ai = me.ai, foe = 1 - side;
    if (S.t < (ai.next || 0)) return;
    const level = side === 1 ? S.level : 1;
    ai.next = S.t + [6, 3, 2][level];
    ai.told = ai.told || {};
    const king = Sim.kingOf(S, side), keep = S.keeps[side]; if (!king) return;
    const mine = Sim.squadsOf(S, side), theirs = S.units.filter(u => u.side === foe);
    const q = Sim.seasonAt(S.t), dir = side ? 1 : -1;
    const near = (p, list, r) => list.filter(u => dist(u, p) < r);
    const sum = l => l.reduce((n, u) => n + Sim.powerOf(u), 0);

    recruit(S, side, me, mine, theirs, level);

    // Never repeat an order, and never pester a squad that was just told something.
    const tell = (us, order, key, wait) => {
      const go = us.filter(u => { const o = ai.told[u.id]; return !o || o.key !== key && S.t - o.t > (wait || 0); });
      if (!go.length) return;
      for (const u of go) ai.told[u.id] = { key, t: S.t };
      Sim.issue(S, side, go.map(u => u.id), order);
    };
    for (const id in ai.told) if (!mine.some(u => u.id == id)) delete ai.told[id];

    // Get off the ice before it breaks.
    const iceSoon = S.river === 'ice' && S.t > Sim.THAW - 22;
    const wet = u => { const v = Sim.tileAt(u.x, u.y); return v === Sim.RIVER || v === Sim.FORD; };

    // 1. Defend: answer the most dangerous intruder near something we own.
    const free = new Set(mine);
    const posts = S.villages.filter(v => v.owner === side).map(v => ({ x: v.x, y: v.y, r: 125, w: 1, k: 'v' + v.i }));
    posts.push({ x: keep.x, y: keep.y, r: 190, w: 3, k: 'keep' });
    const alarms = posts.map(p => ({ p, us: near(p, theirs, p.r) })).filter(a => a.us.length)
      .sort((a, b) => sum(b.us) * b.p.w - sum(a.us) * a.p.w);
    for (const a of alarms) {
      const need = sum(a.us) * 1.35, team = []; let have = 0;
      const pool = [...free].filter(u => !ai.wave || !ai.wave.ids.includes(u.id) || a.p.k === 'keep').sort((x, y) => dist(x, a.p) - dist(y, a.p));
      for (const u of pool) { if (have >= need) break; team.push(u); have += Sim.powerOf(u); }
      if (have < sum(a.us) * 0.55 && a.p.k !== 'keep') {     // hopeless: save the men
        tell(team, { kind: 'back' }, 'home', 10); team.forEach(u => free.delete(u)); continue;
      }
      const t = a.us.slice().sort((x, y) => dist(x, a.p) - dist(y, a.p))[0];
      tell(team, { kind: 'go', x: t.x, y: t.y }, 'def' + a.p.k + ((t.x / 60) | 0) + ((t.y / 60) | 0), 6);
      team.forEach(u => free.delete(u));
    }

    // 2. Attack in waves, once strong enough.
    const total = sum(mine), rival = sum(theirs.filter(u => u.type !== 'king'));
    if (ai.wave) {
      const w = ai.wave, us = mine.filter(u => w.ids.includes(u.id));
      const goal = target(S, side, w);
      const foesNear = us.length ? near(center(us), theirs, 170) : [];
      if (!us.length || !goal || sum(us) < w.start * 0.45 || sum(us) < sum(foesNear) * 0.5 || (iceSoon && w.kind !== 'village')) {
        tell(us, { kind: 'back' }, 'home'); ai.wave = null; ai.rest = S.t + [80, 42, 26][level];
      } else {
        us.forEach(u => free.delete(u));
        if (w.stage === 'gather') {
          const g = w.gather;
          tell(us, { kind: 'go', x: g.x, y: g.y }, 'gather' + w.t);
          if (us.filter(u => dist(u, g) < 75).length >= us.length * 0.8 || S.t - w.t > 40) w.stage = 'march';
        } else if (goal.keep) tell(us, { kind: 'attack', tid: goal.keep.id }, 'siege' + w.t);
        else {
          tell(us, { kind: 'go', x: goal.x, y: goal.y }, 'take' + goal.i + w.t);
          if (S.villages[goal.i].owner === side) w.done = goal.i;
        }
      }
    }
    if (!ai.wave && !iceSoon && S.t > (ai.rest || [210, 130, 95][level]) && S.t < Sim.YEAR - 70) {
      const pool = [...free], strong = sum(pool), late = q >= 2;
      if (pool.length >= 3 && (strong > rival * (late ? 0.95 : 1.1) || (pool.length >= Sim.capOf(S, side) - 1 && strong > rival * 0.8))) {
        const enemyHolds = S.villages.filter(v => v.owner === foe).length;
        const siege = S.t > [600, 480, 360][level] && (strong > rival * 1.6 + 1.5 || enemyHolds === 0 || (late && strong > rival * 1.35 + 1));
        ai.wave = { ids: pool.map(u => u.id), start: strong, t: S.t, stage: 'gather', kind: siege ? 'keep' : 'village',
          gather: Sim.nearestOpen(17.5 * 16 + (Sim.rnd(S) - 0.5) * 80, (side ? 20 : 39.5) * 16, S.river) };
        pool.forEach(u => free.delete(u));
      }
    }

    // 3. Take empty villages, then leave the odd squad on watch.
    const wanted = S.villages.filter(v => v.owner !== side && (v.owner < 0 || !near(v, theirs, 130).length) && (side ? v.y < 30 * 16 : v.y > 30 * 16))
      .sort((a, b) => dist(a, keep) - dist(b, keep));
    for (const v of wanted) {
      const us = [...free].sort((a, b) => dist(a, v) - dist(b, v))[0]; if (!us) break;
      tell([us], { kind: 'go', x: v.x, y: v.y }, 'cap' + v.i, 4); free.delete(us);
    }
    const watch = S.villages.filter(v => v.owner === side).sort((a, b) => dir * (b.y - a.y));
    for (const v of watch) {
      if (free.size < 2) break;
      const us = [...free].sort((a, b) => dist(a, v) - dist(b, v))[0];
      tell([us], { kind: 'go', x: v.x, y: v.y + 10 }, 'watch' + v.i, 25); free.delete(us);
    }
    const idle = [...free].filter(u => dist(u, keep) > 170);
    if (idle.length) tell(idle, { kind: 'back' }, 'home', 20);

    const onIce = iceSoon ? mine.filter(wet) : [];
    if (onIce.length) tell(onIce, { kind: 'back' }, 'ice');

    // 4. The king stays behind his army, close enough to command it.
    let post = { x: keep.x, y: keep.y + dir * 46 };
    if (ai.wave && king.hp > king.max * 0.6) {
      const us = mine.filter(u => ai.wave.ids.includes(u.id));
      if (us.length) {
        const c = center(us); post = { x: c.x, y: c.y - dir * 95 };
        const line = 30 * 16 - dir * 40;                    // he does not cross the river himself
        if (dir * (post.y - line) > 0) post.y = line;
      }
    }
    if (near(king, theirs, 100).length || king.hp < king.max * 0.5) post = { x: keep.x, y: keep.y + dir * 40 };
    const safe = Sim.nearestOpen(post.x, post.y, S.river);
    if (Math.hypot(safe.x - (ai.kx || king.x), safe.y - (ai.ky || king.y)) > 34) {
      ai.kx = safe.x; ai.ky = safe.y; Sim.issue(S, side, [king.id], { kind: 'go', x: safe.x, y: safe.y });
    }
  }

  function center(us) { return { x: us.reduce((n, u) => n + u.x, 0) / us.length, y: us.reduce((n, u) => n + u.y, 0) / us.length }; }
  function target(S, side, w) {
    if (w.kind === 'keep') return { keep: S.keeps[1 - side] };
    const me = S.keeps[side], v = S.villages.filter(v => v.owner !== side).sort((a, b) => dist(a, me) - dist(b, me))[0];
    return v ? { x: v.x, y: v.y, i: v.i } : null;
  }
  function recruit(S, side, me, mine, theirs, level) {
    if (mine.length >= Sim.capOf(S, side)) return;
    const inc = Sim.income(S, side), q = Sim.seasonAt(S.t);
    if (me.food < 45 && inc.food < 0 || q === 3 && me.food < 90 && inc.food < -0.3) return;
    const ai = me.ai;
    if (!ai.want) {
      const n = t => theirs.filter(u => u.type === t).length + 0.6;
      const w = { spear: n('knight') * 1.3 + 0.5, archer: n('spear') * 1.1, knight: n('archer') * 1.2 };
      if (mine.filter(u => u.type === 'spear').length < 2) w.spear += 1.5;
      let r = Sim.rnd(S) * (w.spear + w.archer + w.knight);
      ai.want = (r -= w.spear) < 0 ? 'spear' : (r -= w.archer) < 0 ? 'archer' : 'knight';
    }
    if (me.gold >= Sim.TYPES[ai.want].cost + (level ? 0 : 15) && typeof Sim.train(S, side, ai.want) === 'object') ai.want = null;
  }

  const api = { run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AI = api;
})(typeof self !== 'undefined' ? self : this);
