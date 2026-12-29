// The rival king. He plays by the same rules as the player: his orders go
// through Sim.issue, so his distant squads also wait for riders you can stop.
(function (root) {
  'use strict';
  const Sim = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.Sim;
  const { dist } = Sim;

  function run(S, side) {
    if (S.over) return;
    const me = S.sides[side], ai = me.ai, level = me.lvl, mid = Sim.H * 8;   // the river, in map pixels
    if (me.out || S.t < (ai.next || 0)) return;
    ai.next = S.t + [6, 3, 2][level];
    ai.told = ai.told || {};
    const king = Sim.kingOf(S, side), keep = S.keeps[side]; if (!king) return;
    const mine = Sim.squadsOf(S, side), theirs = S.units.filter(u => Sim.foes(u.side, side) && u.type !== 'farmer' && Sim.spots(S, side, u)), ally = Sim.allyOf(S, side);
    const q = Sim.seasonAt(S.t), dir = Sim.dirOf(side), against = S.sides.filter((p, s) => !p.out && Sim.foes(s, side)).length || 1;
    if (level === 2 && !ai.plan) { const l = Object.keys(PLANS).flatMap(k => Array(PLANS[k].odds || 1).fill(k)); ai.plan = S.sides.length > 2 ? 'hold' : l[Sim.rnd(S) * l.length | 0]; }
    if (ai.plan && ai.plan !== 'hold' && !ai.wave && me.stat.lost - S.sides.reduce((n, p, i) => n + (Sim.foes(i, side) ? p.stat.lost : 0), 0) >= 3) ai.plan = 'hold';      // it is not working: back to holding ground
    const P = level === 2 && PLANS[ai.plan] || {};
    const near = (p, list, r) => list.filter(u => dist(u, p) < r);
    const sum = l => l.reduce((n, u) => n + Sim.powerOf(u), 0);

    // The market: built once there is gold to spare or food runs short, then used to even things out.
    const inc0 = Sim.income(S, side).food, short = me.food < 50 || me.food < 110 && inc0 < -0.2, stall = S.markets[side];
    if (!stall && S.t > 150 && me.gold >= 120 && (short || me.gold > 230) && !near(keep, theirs, 200).length) Sim.train(S, side, 'market');
    else if (stall && short && me.gold >= (me.food < 20 ? 60 : 130) && Sim.offer(S, side, 'buy') >= 16) Sim.train(S, side, 'buy');
    else if (stall && me.food > 280 && me.gold < 80 && inc0 > -0.5 && Sim.offer(S, side, 'sell') >= 12) Sim.train(S, side, 'sell');

    // Scout towers go up at villages his voice does not reach, once things are calm there.
    if (S.t > 170 && me.gold > 130 && me.food > 40 && S.towers.filter(w => w.side === side).length < Sim.TOWER.most && S.t > (ai.tower || 0)) {
      const u = mine.find(u => u.mode === 'hold' && u.type !== 'trebuchet' && dist(u, keep) > 215 && dir * (mid - u.y) > 0 && !near(u, theirs, 190).length && !Sim.whyTower(S, side, u) && !S.towers.some(w => w.side === side && dist(w, u) < 170) && S.villages.some(v => v.owner === side && dist(v, u) < 60));
      if (u) { ai.tower = S.t + 60; Sim.issue(S, side, [u.id], { kind: 'tower' }); ai.told[u.id] = { key: 'tower', t: S.t + 6 }; }
    }

    const farmers = Sim.farmersOf(S, side); recruit(S, side, me, mine, theirs, level, farmers, against);

    // Never repeat an order, and never pester a squad that was just told something.
    const tell = (us, order, key, wait) => {
      const go = us.filter(u => { const o = ai.told[u.id]; return !o || o.key !== key && S.t - o.t > (wait || 0); });
      if (!go.length) return;
      for (const u of go) ai.told[u.id] = { key, t: S.t };
      Sim.issue(S, side, go.map(u => u.id), order);
    };
    for (const id in ai.told) if (!mine.some(u => u.id == id) && !farmers.some(u => u.id == id)) delete ai.told[id];

    // Workers run from soldiers, and go back to a safe place to work afterwards.
    for (const u of farmers) {
      if (near(u, theirs, [70, 95, 110][level]).length) { if (dist(u, keep) > 90) tell([u], { kind: 'back' }, 'flee', 3); continue; }
      if (u.path.length) continue;
      // Plenty stored: dig for gold. Running low: back to the fields.
      const F = Sim.FIELDS, digging = u.field >= 0 && F[u.field].gold, rate = Sim.income(S, side).food;
      const poor = me.food < 60 || me.food < 120 && rate < -0.4, rich = !poor && me.food > (q === 0 ? 110 : 150) && rate > -0.9;
      if (u.field >= 0 && !(digging ? poor : rich) || S.t < (u.shift || 0)) continue;
      // The far mines only once we hold ground there.
      const pick = gold => { const bad = new Set(); F.forEach((f, i) => { if (!!f.gold !== gold || near(f, theirs, 170).length) bad.add(i); }); return Sim.freeField(S, side, keep.x, keep.y, gold && S.villages.some(v => v.owner >= 0 && !Sim.foes(v.owner, side) && dir * (mid - v.y) < 0) ? 640 : 430, u, bad); };
      let i = pick(rich); if (i < 0 && u.field < 0) i = pick(!rich);
      if (i >= 0) { u.shift = S.t + 25; tell([u], { kind: 'go', x: F[i].x, y: F[i].y }, 'work' + i + (S.t / 25 | 0), 3); }
    }

    // Get off the ice before it breaks.
    const iceSoon = S.river === 'ice' && S.t > Sim.THAW - 22;
    const wet = u => { const v = Sim.tileAt(u.x, u.y); return v === Sim.RIVER || v === Sim.FORD; };

    // 1. Defend: answer the most dangerous intruder near something we own.
    const hard = level === 2;                               // the hard king keeps his army in one body
    const engines = mine.filter(u => u.type === 'trebuchet'), free = new Set(mine.filter(u => u.type !== 'trebuchet'));
    const posts = S.villages.filter(v => v.owner === side).map(v => ({ x: v.x, y: v.y, r: 125, w: 1, k: 'v' + v.i }));
    posts.push({ x: keep.x, y: keep.y, r: 190, w: 3, k: 'keep' });
    if (ally >= 0) posts.push({ x: S.keeps[ally].x, y: S.keeps[ally].y, r: 150, w: 1.2, k: 'ally' });
    const alarms = posts.map(p => ({ p, us: near(p, theirs, p.r) })).filter(a => a.us.length)
      .sort((a, b) => sum(b.us) * b.p.w - sum(a.us) * a.p.w);
    // What the enemy must have, going by who has lost more squads so far.
    const slain = S.sides.reduce((n, p, i) => n + (Sim.foes(i, side) ? p.stat.lost : 0), 0) / against, guess = Math.max(sum(mine) * 0.3, (sum(mine) + 1.35 * (me.stat.lost - slain)) * 0.9);
    // In fog he goes by the squads he has seen lately, and never thinks a rival much weaker than himself without a look.
    let known = sum(theirs.filter(u => u.type !== 'king'));
    if (S.fog) {
      const memo = ai.memo = ai.memo || {}; known = 0;
      for (const u of theirs) if (u.type !== 'king') memo[u.id] = { p: Sim.powerOf(u), t: S.t, k: u.type };
      for (const i in memo) if (S.t - memo[i].t > (hard ? 120 : 75) || hard && !S.units.some(u => u.id == i)) delete memo[i]; else known += memo[i].p;
      known = Math.max(known, hard ? guess * against : sum(mine) * 0.75 * against);
    }
    ai.known = known / against;
    // The hard king never answers with a squad or two. His whole army waits at one spot in front of the castle, on home ground.
    // It strikes as one when it is at least as strong as anything he knows of, and otherwise lets them come.
    // That spot is his forward village, the one nearest the river: standing there he keeps the fields and the mine, and heals.
    // Only when what he has seen is clearly too much for him does he give the ground up and wait in front of the castle.
    const seen = hard ? sum(theirs.filter(u => u.type !== 'king')) + Object.keys(ai.memo || {}).reduce((n, i) => n + (theirs.some(u => u.id == i) || S.t - ai.memo[i].t > 90 ? 0 : ai.memo[i].p), 0) : 0;
    const force = sum(mine.filter(u => u.type !== 'trebuchet')), homeV = S.villages.filter(v => dir * (mid - v.y) > 0).sort((a, b) => dir * (b.y - a.y) || dist(a, keep) - dist(b, keep));
    const fwd = homeV.filter(v => dist(v, keep) < 340 * (S.sides.length === 2 ? Math.max(1, Sim.H / 60) : 1)).sort((a, b) => dir * (b.y - a.y))[0] || homeV[0];
    if (P.home && S.t < P.home && slain - me.stat.lost < 2) ai.shy = true; else if (hard) { const few = S.t > 60 && mine.length < (ai.shy ? 4 : 3) && known > force * 0.7; if (ai.shy) { if (seen < force * 1.05 && !few) ai.shy = false; } else if ((seen > force * 1.3 || few) && S.t > 14 && !(mine.some(u => u.fight) && force > seen * 0.55)) ai.shy = true; }
    // Winning, he keeps the ground he has won: the army stands at the foremost village it holds across the river.
    const adv = hard && !ai.shy && S.sides.length === 2 && force > known * 1.2 && S.villages.filter(v => v.owner === side && dir * (mid - v.y) < 0).sort((a, b) => dir * (a.y - b.y))[0];
    const front = hard && !ai.shy && (adv || fwd), choke = adv && S.villages.filter(v => v.owner === side).length >= 4 && S.keeps.find(k => k.hp > 0 && Sim.foes(k.side, side));
    const rally = choke ? Sim.nearestOpen(choke.x, choke.y - dir * 170, S.river) : front ? Sim.nearestOpen(front.x, front.y - dir * 14, S.river) : Sim.nearestOpen(keep.x, keep.y + dir * 125, S.river);
    function stand() {
      const hits = [...new Set(alarms.flatMap(a => a.us))].filter(u => dir * (mid - u.y) > 24 || adv && dist(u, rally) < 210); if (!hits.length || front && !hits.some(u => dist(u, rally) < 210 || dist(u, keep) < Sim.HOME + 30 || S.villages.some(v => v.owner === side && dist(u, v) < 125))) return;      // a king showing himself at the bridge is bait: only what stands on this side counts
      const home = hits.some(u => dist(u, keep) < Sim.HOME - 10), body = [...free].filter(u => home || !ai.wave || !ai.wave.ids.includes(u.id)); if (!body.length) return;
      const men = hits.filter(u => u.type !== 'king'), fear = Math.max(sum(men), known), near1 = body.filter(u => dist(u, rally) < 95), ready = near1.length >= body.length * 0.75;
      const worry = u => dist(u, home ? keep : rally) - (u.type === 'trebuchet' ? 1000 : 0), t = (men.length ? men : hits).slice().sort((x, y) => worry(x) - worry(y))[0];
      const on = S.t < (ai.strike || 0) || body.some(u => u.fight), go = home || front && body.length > 1 && men.some(m => dist(m, rally) < 175 || body.some(u => dist(u, m) < 130)) && sum(body) >= sum(men) * 0.7 || (on ? sum(body) >= sum(men) * 0.65 : body.length >= 2 && ready && sum(body) >= fear * 1.05);
      if (go && men.length && body.some(u => near(u, men, 175).length)) {     // in reach: everyone on one squad, the nearest and weakest
        const c = center(body), v = men.slice().sort((x, y) => dist(x, c) + x.hp / x.max * 40 - dist(y, c) - y.hp / y.max * 40)[0]; ai.strike = S.t + 12; tell(body, { kind: 'attack', tid: v.id }, 'hit' + v.id, 1);
      } else if (go) { if (!home) ai.strike = S.t + 12; tell(body, { kind: 'go', x: t.x, y: t.y }, 'def' + ((t.x / 60) | 0) + ((t.y / 60) | 0), 5); }
      else tell(body, { kind: 'go', x: rally.x, y: rally.y }, 'rally', 8);
      body.forEach(u => free.delete(u));
    }
    if (hard) stand();
    else for (const a of alarms) {
      const need = sum(a.us) * (hard ? 2.2 : 1.35), team = []; let have = 0;
      const pool = [...free].filter(u => !ai.wave || !ai.wave.ids.includes(u.id) || a.p.k === 'keep').sort((x, y) => dist(x, a.p) - dist(y, a.p));
      for (const u of pool) { if (have >= need) break; team.push(u); have += Sim.powerOf(u); }
      if (have < sum(a.us) * (hard ? 0.85 : 0.55) && a.p.k !== 'keep' && a.p.k !== 'ally') {     // hopeless: save the men
        tell(team, { kind: 'back' }, 'home', 10); team.forEach(u => free.delete(u)); continue;
      }
      const worry = u => dist(u, a.p) - (u.type === 'trebuchet' ? 1000 : 0), t = a.us.slice().sort((x, y) => worry(x) - worry(y))[0];   // wreck siege engines first
      tell(team, { kind: 'go', x: t.x, y: t.y }, 'def' + a.p.k + ((t.x / 60) | 0) + ((t.y / 60) | 0), 6);
      team.forEach(u => free.delete(u));
    }

    // Enemy workers on our side of the river take our fields and mines: run them off.
    const thief = S.units.filter(u => u.type === 'farmer' && Sim.foes(u.side, side) && dir * (mid - u.y) > 20 && Sim.spots(S, side, u)).sort((a, b) => dist(a, keep) - dist(b, keep))[0];
    if (thief && (!hard || known < sum(mine) * 0.5)) { const us = [...free].filter(u => !ai.wave || !ai.wave.ids.includes(u.id)).sort((a, b) => dist(a, thief) - dist(b, thief))[0]; if (us) { tell([us], { kind: 'attack', tid: thief.id }, 'thief' + thief.id, 4); free.delete(us); } }

    // 2. Attack in waves, once strong enough.
    // The hard king never marches blind into a fresh army: he sets out in summer, or earlier once he has beaten off an attack.
    const total = sum(mine), rival = known / against, foesLost = S.sides.reduce((n, p, i) => n + (Sim.foes(i, side) ? p.stat.lost : 0), 0);
    if (ai.wave) {
      const w = ai.wave, us = mine.filter(u => w.ids.includes(u.id));
      let goal = target(S, side, w);
      // Every village taken and men enough to break the walls: on to the castle, not home.
      if (hard && w.kind === 'village' && us.length && S.sides.length === 2 && !iceSoon && !goal && breach(us.concat(engines)) >= 20) { w.kind = 'keep'; w.burn = 0; goal = target(S, side, w); if (goal) w.aim = goal.keep.id; }
      const foesNear = us.length ? near(center(us), theirs, 170) : [];
      if (hard && w.kind === 'keep' && !w.burn && us.length) for (const u of engines) if (!w.ids.includes(u.id)) { w.ids.push(u.id); us.push(u); }
      if (hard && w.stage !== 'gather' && us.length) {          // fresh squads follow the army, so a long fight is fed instead of starved
        const fit = [...free].filter(u => !w.ids.includes(u.id) && u.hp > u.max * 0.6 && !near(u, theirs, 120).length);
        if (fit.length >= (us.some(u => u.fight) || foesNear.length ? 1 : 2)) for (const u of fit) { w.ids.push(u.id); us.push(u); w.start += Sim.powerOf(u); }
      }
      const lost = hard ? losing(us, foesNear, sum, w, known) : sum(us) < w.start * (w.kind === 'keep' ? 0.3 : 0.45) || sum(us) < sum(foesNear) * 0.5;
      const spent = hard && w.kind === 'village' && !foesNear.length && us.length && w.leg && goal && w.leg !== 'v' + goal.i && us.reduce((n, u) => n + u.hp / u.max, 0) / us.length < 0.55 && known > sum(us) * 0.6;     // one step taken: home to heal before the next
      if (!us.length || !goal || lost || spent || (iceSoon && w.kind !== 'village')) {
        if (!hard || lost || iceSoon) tell(us, { kind: 'back' }, 'home'); ai.wave = null; ai.rest = S.t + [80, 42, lost ? 26 : 8][level];
      } else {
        if (hard && w.stage === 'gather' && w.kind === 'village') for (const u of [...free]) if (!w.ids.includes(u.id) && u.hp > u.max * 0.6 && dist(u, w.gather) < 330) { w.ids.push(u.id); us.push(u); w.start += Sim.powerOf(u); }     // fresh squads fall in while the army forms up
        us.forEach(u => free.delete(u));
        if (hard) lead(S, w, us, goal, foesNear, tell, side);
        else if (w.stage === 'gather') {
          const g = w.gather;
          tell(us, { kind: 'go', x: g.x, y: g.y }, 'gather' + w.t);
          if (us.filter(u => dist(u, g) < 75).length >= us.length * 0.8 || S.t - w.t > 40) { w.stage = 'march'; w.go = S.t; }
        } else if (goal.keep) {                      // slow engines leave first
          const slow = us.filter(u => u.type === 'trebuchet');
          tell(slow.length && S.t - w.go < 16 ? slow : us, { kind: 'attack', tid: goal.keep.id }, 'siege' + w.t);
        }
        else {
          tell(us, { kind: 'go', x: goal.x, y: goal.y }, 'take' + goal.i + w.t);
          if (S.villages[goal.i].owner === side) w.done = goal.i;
        }
      }
    }
    if (!ai.wave && !iceSoon && S.t > (ai.rest || P.start || [210, 130, 95][level]) && S.t < Sim.YEAR - 70) {
      const pool = [...free], strong = sum(pool), late = q >= 2;
      if (pool.length >= 3 && (!hard || (S.t > (P.start || 240) || !P.start && S.t > 150 && Object.keys(ai.memo || {}).length > 0 || foesLost - me.stat.lost >= 2) && (P.start < 120 || homeV.every(v => v.owner === side || v.owner === ally)) && !pool.some(u => u.hp < u.max * 0.5)) && (!P.look || S.t > 240 || slain > me.stat.lost || seen < strong * P.look) && (strong > rival * (late ? 0.95 : hard ? P.edge || 1.2 : 1.1) || (pool.length >= Sim.capOf(S, side) - 1 && strong > rival * 0.8))) {
        const enemyHolds = S.villages.filter(v => v.owner >= 0 && Sim.foes(v.owner, side)).length;
        // Two on two: join an ally who is already at the walls, and go for the same castle.
        const four = S.sides.length > 2, pal = ally >= 0 && S.sides[ally].ai.wave, joint = pal && pal.kind === 'keep' && strong > rival * 0.8;
        const siege = (!hard || S.sides.length > 2 || breach(pool.concat(engines)) >= 20) && S.t > [600, 480, hard && engines.length ? 245 : 400][level] && (hard && engines.length && strong > rival * (P.engine ? 0.9 : 1.1) || strong > rival * 1.25 + 0.6 || enemyHolds === 0 || (late && strong > rival * 1.0 + 0.3) || joint || (four && late && strong > rival * 1.1)) && (!hard || four || strong >= 7.5 || engines.length && strong > rival * (P.engine ? 0.9 : 1.1) && strong >= 2.6 || S.t > Sim.YEAR - 200 && strong >= 5);
        if (siege) for (const u of engines) pool.push(u);
        const stalls = S.markets.concat(S.towers).filter(m => m && Sim.foes(m.side, side)), burn = !siege && stalls.length && Sim.rnd(S) < 0.4 ? stalls.sort((a, b) => dist(a, keep) - dist(b, keep))[0].id : 0;   // now and then, go and burn a market or tower
        // Which way: the plan may send the first march round the side, and later ones sometimes go that way too, so he is hard to read.
        const side2 = () => (S.river !== 'flood' || Sim.SHAPE !== 'river') && Sim.rnd(S) < 0.5 ? 'ford' : 'bridge', by = siege || adv || S.sides.length > 2 ? '' : P.by && !ai.waves ? P.by === 'side' ? side2() : P.by : Sim.rnd(S) < 0.35 ? side2() : '';
        const way = by && { x: (by === 'ford' ? Sim.WAYS[0] : Sim.WAYS[1]) * 16 + 16, y: mid - dir * 75 };
        ai.wave = { burn, aim: siege && (joint && pal.aim || (target(S, side, { kind: 'keep' }) || {}).keep && target(S, side, { kind: 'keep' }).keep.id), ids: pool.map(u => u.id), start: strong, t: S.t, stage: 'gather', kind: siege ? 'keep' : 'village',
          gather: adv ? { x: center(pool).x, y: center(pool).y } : Sim.nearestOpen(keep.x + (Sim.rnd(S) - 0.5) * 80, mid - dir * 152, S.river) };
        if (way) {
          const g = Sim.nearestOpen(way.x, way.y, S.river); ai.wave.from = { x: way.x, y: mid + dir * 75 };
          if (by === 'both') { const l = pool.slice().sort((a, b) => dist(a, g) - dist(b, g)); ai.wave.two = l.slice(0, l.length >> 1).map(u => u.id); ai.wave.g2 = g; } else ai.wave.gather = g;
        }
        ai.waves = (ai.waves || 0) + 1; pool.forEach(u => free.delete(u));
      }
    }

    // 3. Take empty villages, then leave the odd squad on watch.
    const wanted = S.villages.filter(v => (v.owner < 0 || Sim.foes(v.owner, side) && !near(v, theirs, 130).length) && dir * (mid - v.y) > 0 && !(ally >= 0 && S.units.some(u => u.side === ally && dist(u, v) < 90)))
      .sort((a, b) => dist(a, keep) - dist(b, keep));
    // A village on his own half that the enemy took is worth the whole army, not one squad.
    if (hard && !ai.wave && S.t > 40 && !ai.shy) {
      const gone = homeV.filter(v => v.owner !== side && !(ally >= 0 && v.owner === ally)).sort((a, b) => dist(a, rally) - dist(b, rally))[0], body = [...free];
      if (gone && body.length >= 2 && sum(body) >= Math.max(sum(near(gone, theirs, 200)), seen * 0.9)) { 
        let team = body; if (adv) { const need = Math.max(1, sum(near(gone, theirs, 200)) * 1.4); let have = 0; team = []; for (const u of body.sort((a, b) => dist(a, gone) - dist(b, gone))) { if (have >= need) break; team.push(u); have += Sim.powerOf(u); } }      // the army stays forward and sends just enough
        tell(team, { kind: 'go', x: gone.x, y: gone.y }, 'back' + gone.i, 8); team.forEach(u => free.delete(u)); wanted.length = 0; }
    }
    if (hard && S.t > 30) for (let i = wanted.length; i--;) if (wanted[i].owner >= 0 || seen > force * 0.8) wanted.splice(i, 1);     // lone squads only take empty ground nobody fights for
    // Outmatched, he sends no lone squad out to be picked off, but builds up at home until he can go out in force.
    if (hard && S.t > 25 && total < rival * (S.t > 150 ? 0.85 : 0.5)) wanted.length = 0;
    for (const v of wanted) {
      const us = [...free].sort((a, b) => dist(a, v) - dist(b, v))[0]; if (!us) break;
      tell([us], { kind: 'go', x: v.x, y: v.y }, 'cap' + v.i, hard ? 15 : 4); free.delete(us);
    }
    const watch = (hard ? [] : S.villages).filter(v => v.owner === side).sort((a, b) => dir * (b.y - a.y));
    for (const v of watch) {
      if (free.size < 2) break;
      const us = [...free].sort((a, b) => dist(a, v) - dist(b, v))[0];
      tell([us], { kind: 'go', x: v.x, y: v.y + dir * 8 }, 'watch' + v.i, 25); free.delete(us);
    }
    for (const u of [...free]) if (u.hp < u.max * (adv ? 0.45 : 0.7) && u.type !== 'trebuchet') {           // the wounded rest at the nearest safe village
      const v = S.villages.filter(v => Sim.mends(S, side, v) && !near(v, theirs, 150).length).sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (v) { if (dist(u, v) > 42) tell([u], { kind: 'go', x: v.x, y: v.y + dir * 8 }, 'rest' + v.i, 8); free.delete(u); }
    }
    if (hard) { const w = front ? Sim.nearestOpen(rally.x + (keep.x - rally.x) * 0.2, rally.y - dir * 45, S.river) : Sim.nearestOpen(keep.x, keep.y + dir * 95, S.river), us = engines.filter(u => !(ai.wave && ai.wave.ids.includes(u.id)) && dist(u, w) > 60); if (us.length) tell(us, { kind: 'go', x: w.x, y: w.y }, 'park', 15); }      // an engine waits behind the army until it goes for the castle
    const idle = [...free].filter(u => hard ? dist(u, rally) > 70 : dist(u, keep) > 170);
    if (idle.length) tell(idle, hard ? { kind: 'go', x: rally.x, y: rally.y } : { kind: 'back' }, hard ? 'rally' : 'home', hard ? 12 : 20);

    const onIce = iceSoon ? mine.filter(wet) : [];
    // Where there is ice on every side the way home may cross it, so everyone makes for the nearest shore instead, the king first.
    const lakes = Sim.SHAPE !== 'river', shore = u => Sim.nearestOpen(u.x, u.y, 'flood');
    if (lakes) for (const u of onIce) { const p = shore(u); tell([u], { kind: 'go', x: p.x, y: p.y }, 'shore', 6); }
    else if (onIce.length) tell(onIce, { kind: 'back' }, 'ice');
    if (lakes && S.river === 'ice' && S.t > Sim.THAW - 45) {
      if (!king.inside && S.t > (ai.kice || 0)) { ai.kice = S.t + 5; const p = shore(king); if (dist(p, king) > 20 || king.path.length) Sim.issue(S, side, [king.id], { kind: 'go', x: p.x, y: p.y }); ai.kx = p.x; ai.ky = p.y; }
      return;
    }

    // 4. The king stays behind his army, close enough to command it.
    let post = null;                                        // null: inside the castle
    if (ai.wave && king.hp > king.max * 0.7) {
      const us = mine.filter(u => ai.wave.ids.includes(u.id));
      if (us.length) {
        const c = center(us); post = { x: c.x, y: c.y - dir * 95 };
        const line = mid - dir * 40;                    // he does not cross the river himself
        if (dir * (post.y - line) > 0) post.y = line;
      }
    }
    if (hard && !post && front && !ai.wave && S.t > 30 && king.hp > king.max * 0.8 && near(rally, mine, 110).length >= 2) post = { x: rally.x + (keep.x - rally.x) * 0.4, y: rally.y - dir * 100 };
    if (near(king, theirs, hard ? 150 : 125).length || post && near(post, theirs, 125).length) post = null;
    if (!post) { if (!king.inside && king.mode !== 'back') Sim.issue(S, side, [king.id], { kind: 'back' }); ai.kx = keep.x; ai.ky = keep.y; return; }
    const safe = Sim.nearestOpen(post.x, post.y, lakes && S.river === 'ice' ? 'flood' : S.river);
    if (Math.hypot(safe.x - (ai.kx || king.x), safe.y - (ai.ky || king.y)) > 34) {
      ai.kx = safe.x; ai.ky = safe.y; Sim.issue(S, side, [king.id], { kind: 'go', x: safe.x, y: safe.y });
    }
  }

  // The hard king has more than one way to win, and picks one in secret at the start of a match. A plan only changes how he
  // opens and where he strikes first; holding ground, the chokehold and the siege are the same for all of them.
  const PLANS = {
    hold: { odds: 2 },                                          // the forward village first, then step by step
    ambush: { odds: 2, home: 300, work: 1 },                    // looks weak: waits at the castle, breaks the attack there and follows it back
    rush: { start: 60, edge: 0.9, look: 0.35 },                 // straight at the enemy's forward village, unless scouts see an army there
    flank: { by: 'side' },                                      // round by the outer bridge or the ford, into the villages behind the front
    pincer: { by: 'both' },                                     // half through the middle and half round the side, together
    siege: { engine: 236, edge: 0.95 },                         // a trebuchet on the first day of summer
    boom: { work: 2, home: 240 },                               // more workers first, a bigger army later
    cavalry: { comp: { knight: 3 } },                           // knights in numbers
    volley: { comp: { archer: 2.5, spear: 2 } }                 // archers behind a wall of spears
  };
  // When does the hard king break off? Not because he has lost men, only because this fight is lost:
  // as long as the odds on the spot are fair he sees it through, and fresh squads keep joining him.
  function losing(us, foesNear, sum, w, known) { return foesNear.length ? sum(us) < sum(foesNear) * 0.65 : sum(us) < w.start * 0.45 && sum(us) < known * 1.1; }
  // The hard king's marches: everyone gathers first, slow squads set out before fast ones so that all
  // arrive together, and after each village the army closes up again before it goes on.
  function lead(S, w, us, goal, foesNear, tell, side) {
    const spot = goal.keep || goal, name = goal.keep ? 'k' + goal.keep.id : 'v' + goal.i, order = goal.keep ? { kind: 'attack', tid: goal.keep.id } : { kind: 'go', x: goal.x, y: goal.y };
    if (w.leg !== name) {
      if (w.leg) { const c = center(us); w.gather = Sim.nearestOpen(c.x, c.y, S.river); w.stage = 'gather'; w.t = S.t; w.two = null; }
      w.leg = name;
    }
    // A trebuchet never walks alone: the army goes just ahead of it, at its pace, until it stands before the walls.
    const slow = goal.keep ? us.filter(u => u.type === 'trebuchet') : [];
    if (slow.length && w.stage !== 'gather' && !(us.length > slow.length && dist(center(us.filter(u => u.type !== 'trebuchet')), spot) < 230)) {
      const e = slow[0], d = dist(e, spot), men = us.filter(u => u.type !== 'trebuchet');
      tell(slow, order, 'haul' + name);
      if (foesNear.length) { const f = foesNear.slice().sort((a, b) => dist(a, e) - dist(b, e))[0]; tell(men, { kind: 'go', x: f.x, y: f.y }, 'guard' + f.id, 3); return; }
      if (d > 190) { const k = Math.min(1, 90 / d), p = Sim.nearestOpen(e.x + (spot.x - e.x) * k, e.y + (spot.y - e.y) * k, S.river); tell(men, { kind: 'go', x: p.x, y: p.y }, 'escort' + (d / 70 | 0), 3); return; }
      tell(men, order, 'storm' + name, 3); return;
    }
    const g = w.gather, eta = u => dist(u, spot) * 1.15 / Sim.TYPES[u.type].speed;
    if (w.stage === 'gather' && !foesNear.length) {
      const at = u => w.two && w.two.includes(u.id) ? w.g2 : g, late = us.filter(u => dist(u, at(u)) > 70);
      if (late.length && S.t - w.t < 45) { for (const p of w.two ? [g, w.g2] : [g]) { const l = us.filter(u => at(u) === p); if (l.length) tell(l, { kind: 'go', x: p.x, y: p.y }, 'gather' + name + (w.t | 0)); } return; }
    }
    if (w.stage === 'gather') { w.stage = 'march'; w.go = S.t; w.eta = {}; const most = Math.max(...us.map(eta)); for (const u of us) w.eta[u.id] = most - eta(u) + (u.type === 'archer' ? 4 : 0); }        // spears and knights arrive first, archers just behind them
    const off = us.filter(u => foesNear.length || S.t - w.go >= (w.eta[u.id] || 0) - 1);
    if (off.length) tell(off, order, 'go' + name + (w.go | 0));
  }

  // How fast these squads break a castle wall: archers hardly scratch it.
  function breach(us) { return us.reduce((n, u) => { const d = Sim.TYPES[u.type]; return n + Sim.menOf(u) * d.dps * d.vs.keep; }, 0); }
  function center(us) { return { x: us.reduce((n, u) => n + u.x, 0) / us.length, y: us.reduce((n, u) => n + u.y, 0) / us.length }; }
  function target(S, side, w) {
    const me = S.keeps[side], stall = w.burn && Sim.entity(S, w.burn); if (stall) return { keep: stall };
    if (w.kind === 'keep') { const set = w.aim && S.keeps.find(k => k.id === w.aim && k.hp > 0 && Sim.foes(k.side, side)); if (set) return { keep: set }; const k = S.keeps.filter(k => k.hp > 0 && Sim.foes(k.side, side)).sort((a, b) => a.hp - b.hp || dist(a, me) - dist(b, me))[0]; return k ? { keep: k } : null; }
    const v = S.villages.filter(v => v.owner < 0 || Sim.foes(v.owner, side)).sort((a, b) => dist(a, w.from || me) - dist(b, w.from || me))[0];
    return v ? { x: v.x, y: v.y, i: v.i } : null;
  }
  function recruit(S, side, me, mine, theirs, level, farmers, against) {
    const ai = me.ai, inc = Sim.income(S, side), q = Sim.seasonAt(S.t), arrived = farmers.filter(u => u.work >= 1).length;
    // Enough hands in the fields to feed the army, with some to store. The hard king keeps one team fewer and buys soldiers sooner.
    const want = Math.min(Sim.farmCap(S, side), (level === 2 ? -1 + (S.t < 400 && (PLANS[ai.plan] || {}).work || 0) : 0) + Math.ceil((mine.length + 1) * (q === 3 ? 0.9 : 0.62)) + (q === 0 && level || me.food < 60 ? 1 : me.food > 260 ? -1 : 0) + (me.hungry || inc.food < -0.4 && me.food < 120 ? 2 : 0) + (level === 2 && mine.length >= 4 && S.t < 600 ? 1 : 0));
    if (farmers.length < want && mine.length >= 2 && !theirs.some(u => dist(u, S.keeps[side]) < 200)) { if (me.gold >= 45) Sim.train(S, side, 'farmer'); if (farmers.length < want - 1 || inc.food < 0 && arrived === farmers.length) return; }
    if (mine.length >= Sim.capOf(S, side)) return;
    if (me.food < 45 && inc.food < 0 || q >= 2 && me.food < 80 && inc.food < -0.5) return;
    if (level === 2) {                                      // the hard king pays for an engine only when he is winning and about to march on the castle
      const f = mine.filter(u => u.type !== 'trebuchet'), p = f.reduce((n, u) => n + Sim.powerOf(u), 0), m = Object.values(ai.memo || {}).reduce((n, o) => n + o.p, 0) || theirs.reduce((n, u) => n + (u.type === 'king' ? 0 : Sim.powerOf(u)), 0);
      const own = S.villages.filter(v => v.owner === side).length, foe = S.villages.filter(v => v.owner >= 0 && Sim.foes(v.owner, side)).length / against, home = S.villages.filter(v => Sim.homeSide(side, v)).every(v => v.owner >= 0 && !Sim.foes(v.owner, side));
      const E = (PLANS[ai.plan] || {}).engine, ripe = E && S.t > E && S.t < Sim.YEAR - 150 && f.length >= 3 && home && me.stat.lost <= S.sides.reduce((n, p, i) => n + (Sim.foes(i, side) ? p.stat.lost : 0), 0) && !mine.some(u => u.type === 'trebuchet') || S.t > 260 && S.t < Sim.YEAR - 150 && (f.length >= 4 && p >= 4.5 && p > m / against * 1.25 || f.length >= 2 && p >= 2.6 && p > (ai.known || 0) * 1.5) && home && own > foe && !mine.some(u => u.type === 'trebuchet');
      if (ripe && ai.want !== 'trebuchet' && me.food > 60) ai.want = 'trebuchet';
      else if (!ripe && ai.want === 'trebuchet') ai.want = null;
    }
    else if (S.t > [560, 430, 320][level] && mine.length >= 3 && !mine.some(u => u.type === 'trebuchet') && me.food > 60 && ai.want !== 'trebuchet' && (ai.nextEngine || 0) < S.t) { ai.want = 'trebuchet'; ai.nextEngine = S.t + 150; }
    if (!ai.want) {
      const n = t => theirs.filter(u => u.type === t).length + 0.6;
      const w = { spear: n('knight') * 1.3 + 0.5, archer: n('spear') * 1.1, knight: n('archer') * 1.2 };
      if (mine.filter(u => u.type === 'spear').length < 2) w.spear += 1.5;
      if (level === 2) {                                    // archers at the core, knights beside them, and an answer to what he has seen
        const seen = {}; for (const i in ai.memo || {}) if (!theirs.some(u => u.id == i)) seen[ai.memo[i].k] = (seen[ai.memo[i].k] || 0) + 1;
        const m = t => theirs.filter(u => u.type === t).length + (seen[t] || 0);
        const k = m('knight'); w.archer = 2 + m('spear') * 1.2; w.knight = 1 + m('archer') * 2; w.spear = 0.6 + k * (S.t < 150 ? 3 : 1.2); if (S.t > 150 && mine.filter(u => u.type === 'spear').length > mine.length / 2) w.spear = 0
      }
      const P = level === 2 && PLANS[ai.plan] || {}, open = P.open || ['archer', 'knight', 'archer'];
      if (P.comp) for (const t in P.comp) w[t] *= P.comp[t];
      if (level === 2 && (ai.raised || 0) < open.length) {      // the first three squads: archers with knights to stand before them
        for (const t in w) w[t] = t === open[ai.raised || 0] ? 1 : 0;
      }
      let r = Sim.rnd(S) * (w.spear + w.archer + w.knight);
      ai.want = (r -= w.spear) < 0 ? 'spear' : (r -= w.archer) < 0 ? 'archer' : 'knight';
    }
    if (me.gold >= Sim.TYPES[ai.want].cost + (level ? 0 : 15) && typeof Sim.train(S, side, ai.want) === 'object') { ai.raised = (ai.raised || 0) + 1; ai.want = null; }
  }

  const api = { run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AI = api;
})(typeof self !== 'undefined' ? self : this);
