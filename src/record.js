// Keeps a small diary of the match so a player can share it and have it looked at afterwards:
// every order, and where everyone stood every five seconds. Nothing leaves the device unless he shares it.
(function (root) {
  'use strict';
  const Sim = root.Sim, KEY = 'rs-record', EVERY = 5, KIND = ['king', 'spear', 'archer', 'knight', 'trebuchet', 'farmer'];
  let r = null, next = 0, saved = 0;
  const put = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} };
  const text = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const n = v => Math.round(v), at = S => n(S.t * 10) / 10;

  function start(S, me, version, fresh) {
    let old = null; if (!fresh) { try { old = JSON.parse(text()); } catch (e) {} }
    r = old && old.seed === S.seed0 && !old.end ? old : { game: 'A Year to Reign', version, seed: S.seed0, map: S.map, fog: S.fog, me, bots: S.sides.map(p => p.bot ? 1 : 0), levels: S.sides.map(p => p.lvl), from: at(S), kinds: KIND, snaps: [], orders: [], events: [] };
    next = 0; saved = 0;
  }
  function tick(S) {
    if (!r || S.t < next) return; next = S.t + EVERY;
    r.snaps.push([n(S.t), S.sides.map(p => [n(p.gold), n(p.food), p.free]), S.keeps.map(k => n(k.hp)), S.villages.map(v => v.owner), S.units.map(u => [u.id, u.side, KIND.indexOf(u.type), n(u.x), n(u.y), n(u.hp / u.max * 100), u.fight ? 1 : 0, u.stance === 'a' ? 1 : 0])]);
    if (S.t - saved > 20) { saved = S.t; put(JSON.stringify(r)); }
  }
  function order(S, side, ids, o) { if (r) r.orders.push([at(S), side, o.kind, ids.slice(), n(o.x || 0), n(o.y || 0), o.tid || o.v || 0]); }
  function train(S, side, what, ok) { if (r && ok) r.orders.push([at(S), side, 'raise', what]); }
  function event(S, e) { if (r && (e.e === 'dead' || e.e === 'village' || e.e === 'riderLost' || e.e === 'hungry' || e.e === 'tower' || e.e === 'market')) r.events.push([at(S), e.e, e.side, e.type || (e.i == null ? '' : e.i), n(e.x || 0), n(e.y || 0)]); }
  function end(S) { if (!r) return; next = 0; tick(S); r.end = [at(S), S.over]; r.stat = S.sides.map(p => p.stat); put(JSON.stringify(r)); r = null; }
  // Every order goes through these two, the player's and the computer's alike.
  const issue = Sim.issue, raise = Sim.train;
  Sim.issue = (S, side, ids, o) => { order(S, side, ids, o); return issue(S, side, ids, o); };
  Sim.train = (S, side, what) => { const x = raise(S, side, what); train(S, side, what, typeof x === 'object'); return x; };

  // Hand the diary over as a small text file: the phone's own share sheet, or a download.
  async function share() {
    const t = text(); if (!t) return 'none';
    const file = typeof File === 'function' ? new File([t], 'reign-match.txt', { type: 'text/plain' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'no'; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = 'reign-match.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return 'saved';
  }
  root.Record = { start, tick, event, end, share, stop: () => { r = null; }, any: () => { const t = text(); return !!t && t.includes('"end"'); } };
})(self);
