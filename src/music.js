// "The King's Year": an original theme in D Dorian, 3/4 time, played live by
// Web Audio. A lute carries it, then recorder, viols and a small drum join in.
(function (root) {
  'use strict';
  const BPM = 100, BEAT = 60 / BPM;
  // [midi note, beats]. Every inner list is one bar of three beats.
  const A = [
    [[69, 1], [74, 1.5], [76, 0.5]], [[72, 1], [67, 1], [72, 1]], [[74, 0.5], [76, 0.5], [77, 1], [74, 1]], [[76, 2], [69, 1]],
    [[77, 1.5], [76, 0.5], [74, 1]], [[76, 0.5], [74, 0.5], [72, 1], [67, 1]], [[69, 1], [71, 0.5], [72, 0.5], [73, 1]], [[74, 3]]
  ];
  const B = [
    [[81, 1], [77, 1], [79, 0.5], [81, 0.5]], [[79, 1.5], [77, 0.5], [76, 1]], [[79, 1], [74, 1], [71, 1]], [[77, 1.5], [76, 0.5], [74, 1]],
    [[77, 1], [81, 1], [84, 1]], [[83, 0.5], [81, 0.5], [79, 1], [76, 1]], [[77, 0.5], [76, 0.5], [73, 1], [69, 1]], [[74, 3]]
  ];
  const CH = { Dm: [38, 50, 53, 57], C: [36, 48, 52, 55], Am: [33, 45, 48, 52], F: [41, 53, 57, 60], G: [43, 50, 55, 59], A: [33, 45, 49, 52] };
  const CA = ['Dm', 'C', 'Dm', 'Am', 'F', 'C', 'A', 'Dm'], CB = ['F', 'C', 'G', 'Dm', 'F', 'G', 'A', 'Dm'];
  // Which instruments play in each pass of the tune.
  const FORM = [
    { m: A, c: CA, lute: 1 }, { m: A, c: CA, lute: 0.5, pipe: 1, drum: 0.6 },
    { m: B, c: CB, lute: 0.6, viol: 1, drum: 0.8 }, { m: B, c: CB, pipe: 1, viol: 0.9, drum: 1, high: 1 },
    { m: A, c: CA, lute: 1, viol: 0.8, drum: 0.7 }, { m: B, c: CB, lute: 0.8, soft: 1 }      // ends on the second tune, so the first is never heard four times running where the loop joins
  ];
  const BARS = FORM.length * 8;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  let ac, master, music, tune, fx, wet, timer, bar = 0, next = 0, season = 0;
  const plucks = {};
  let on = { music: true, sound: true };

  function build(ctx) {
    ac = ctx;
    master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; master.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.85; music.connect(master);
    fx = ac.createGain(); fx.gain.value = 0.6; fx.connect(master);
    const hall = ac.createConvolver(), n = ac.sampleRate * 1.4 | 0, ir = ac.createBuffer(1, n, ac.sampleRate);
    for (let c = 0; c < 1; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    hall.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(hall); hall.connect(master);
    music.connect(wet); newBus();
  }
  // The theme plays into a bus of its own. If the phone stalls and the beat is lost, the old bus fades out before the tune picks up
  // again on a fresh one, so two stretches of it can never sound together.
  function newBus() {
    if (tune) { const old = tune; old.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => old.disconnect(), 400); }
    tune = ac.createGain(); tune.connect(music);
  }
  function pluck(m) {                     // Karplus-Strong string, rendered once per pitch. The filter itself delays by 0.38 of a sample: without taking that off, high notes are flat
    if (plucks[m]) return plucks[m];
    const sr = ac.sampleRate, p = sr / hz(m) - 0.38, N = Math.floor(p), len = sr * 2.2 | 0, b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i <= N; i++) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; d[i] = last; }
    const fr = p - N, damp = m > 70 ? 0.994 : 0.997;
    for (let i = N + 2; i < len; i++) { const a = d[i - N] * (1 - fr) + d[i - N - 1] * fr, c = d[i - N - 1] * (1 - fr) + d[i - N - 2] * fr; d[i] = damp * (a * 0.62 + c * 0.38); }
    let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i]));
    for (let i = 0; i < len; i++) d[i] *= 0.9 / pk * Math.min(1, (len - i) / (sr * 0.3));
    return plucks[m] = b;
  }
  function lute(m, t, v) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = pluck(m); g.gain.value = v; s.connect(g); g.connect(music); s.start(t);
  }
  function env(g, t, len, v, a, r) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v * 0.85, Math.max(t + a, t + len - r)); g.gain.linearRampToValueAtTime(0, t + len + r * 0.5);
  }
  function pipe(m, t, len, v) {
    const g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
    env(g, t, len, v, 0.045, 0.07); g.connect(music);
    vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * 0.006, t + Math.min(0.5, len)); vib.connect(vg);
    for (const [h, a] of [[1, 1], [2, 0.16], [3, 0.07]]) {
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = hz(m) * h; og.gain.value = a; vg.connect(o.frequency); o.connect(og); og.connect(g); o.start(t); o.stop(t + len + 0.1);
    }
    vib.start(t); vib.stop(t + len + 0.1);
  }
  function viol(m, t, len, v, tune) {      // chords swell slowly; a viol playing the tune must speak at once, or it trails the lute like an echo
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(2200, hz(m) * 4.5); f.Q.value = 0.4;
    if (tune) env(g, t, len, v, 0.03, 0.06); else env(g, t, len, v, 0.22, 0.25); f.connect(g); g.connect(music);
    for (const c of [-5, 4]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 0.2); }
  }
  let hiss;
  function noise(dest, t, len, v, freq, type) {
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = type || 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + len);
  }
  function drum(t, v, dest) {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); g.connect(dest || music); o.start(t); o.stop(t + 0.32); noise(dest || music, t, 0.06, v * 0.35, 900);
  }
  function playBar(i, t) { const m = music; music = tune; bars(i, t); music = m; }
  function bars(i, t) {
    const part = FORM[(i / 8 | 0) % FORM.length], b = i % 8, ch = CH[part.c[b]], cold = season === 3;
    let at = t;
    for (const [m, len] of part.m[b]) {
      const d = len * BEAT;
      if (part.lute) lute(m, at, 0.5 * part.lute);
      if (part.pipe) pipe(m + (part.high ? 0 : 0), at, d * 0.94, 0.17 * part.pipe);
      if (part.viol && !part.pipe) viol(m - 12, at, d, 0.05 * part.viol, true);
      at += d;
    }
    // Rolling lute accompaniment underneath.
    const order = [0, 1, 2, 3, 2, 1];
    for (let k = 0; k < 6; k++) if (!part.soft || k % 2 === 0) lute(ch[order[k]], t + k * BEAT / 2 + Math.random() * 0.008, k ? 0.2 : 0.4);
    if (part.viol) { viol(ch[1], t, BEAT * 3, 0.032 * part.viol); viol(ch[3], t, BEAT * 3, 0.026 * part.viol); }
    if (part.drum && !cold) { drum(t, 0.34 * part.drum); drum(t + BEAT * 1.5, 0.13 * part.drum); drum(t + BEAT * 2, 0.2 * part.drum); }
  }
  function tick() {
    if (!ac || !on.music) return;
    if (next < ac.currentTime || next > ac.currentTime + 9) { newBus(); next = ac.currentTime + 0.12; }
    while (next < ac.currentTime + 1.5) { playBar(bar, next); bar = (bar + 1) % BARS; next += BEAT * 3; }
  }

  const SFX = {
    order: t => { noise(fx, t, 0.05, 0.25, 1400); lute2(62, t, 0.3); },
    pick: t => lute2(69, t, 0.3),
    rider: t => { for (let i = 0; i < 9; i++) noise(fx, t + i * 0.105 + (i % 3 === 2 ? 0.03 : 0), 0.05, 0.5 - i * 0.045, 520 + (i % 3) * 120); },
    deliver: t => { lute2(74, t, 0.35); lute2(81, t + 0.09, 0.3); },
    lost: t => { viol2(57, t, 0.5, 0.2); viol2(56, t + 0.28, 0.7, 0.2); noise(fx, t, 0.2, 0.4, 1900); },
    cut: t => { noise(fx, t, 0.16, 0.5, 3200); lute2(74, t + 0.05, 0.3); },
    clash: t => { noise(fx, t, 0.07, 0.16, 2600 + Math.random() * 2400); },
    arrow: t => noise(fx, t, 0.09, 0.07, 3800, 'highpass'),
    coin: t => { bell(88, t, 0.12); bell(93, t + 0.07, 0.12); },
    sling: t => { noise(fx, t, 0.35, 0.3, 420); lute2(38, t, 0.5); },
    smash: t => { noise(fx, t, 0.3, 0.8, 300); noise(fx, t + 0.04, 0.4, 0.4, 900); drum(t, 0.8, fx); },
    village: t => { for (const [m, d] of [[62, 0], [69, 0.12], [74, 0.24], [81, 0.36]]) bell(m, t + d, 0.2); },
    alarm: t => { bell(76, t, 0.26); bell(76, t + 0.3, 0.26); bell(76, t + 0.6, 0.26); },
    season: t => { horn(50, t, 0.45); horn(57, t + 0.42, 0.45); horn(62, t + 0.84, 1.3); },
    train: t => { drum(t, 0.6, fx); drum(t + 0.16, 0.5, fx); drum(t + 0.32, 0.7, fx); },
    crack: t => { noise(fx, t, 0.5, 0.9, 700); noise(fx, t + 0.25, 0.9, 0.8, 380); },
    win: t => [[62, 0], [66, 0.2], [69, 0.4], [74, 0.6]].forEach(([m, d]) => horn(m, t + d, 1.6 - d)),
    lose: t => [[62, 0], [57, 0.5], [53, 1], [50, 1.5]].forEach(([m, d]) => horn(m, t + d, 0.9))
  };
  function out(f) { const m = music; music = fx; f(); music = m; }
  const lute2 = (m, t, v) => out(() => lute(m, t, v)), viol2 = (m, t, l, v) => out(() => viol(m, t, l, v));
  function bell(m, t, v) {
    for (const [h, a, l] of [[1, 1, 1.4], [2.76, 0.4, 0.8], [5.4, 0.2, 0.4]]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(v * a, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); o.connect(g); g.connect(fx); o.start(t); o.stop(t + l);
    }
  }
  function horn(m, t, len) {
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1300, t + 0.12);
    env(g, t, len, 0.16, 0.06, 0.12); f.connect(g); g.connect(fx); g.connect(wet);
    for (const d of [-6, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len + 0.1); }
  }
  const last = {};
  root.Music = {
    start() {
      try {
        if (!ac) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return; build(new C()); }
        const go = () => { if (!timer) { next = ac.currentTime + 0.1; timer = setInterval(tick, 200); tick(); } };
        const p = ac.resume(); p && p.then ? p.then(go, () => {}) : go();
      } catch (e) { ac = null; }
    },
    sleep(yes) { if (ac) { const p = yes ? ac.suspend() : ac.resume(); if (p && p.catch) p.catch(() => {}); } },
    play(name) {
      if (!ac || !on.sound || ac.state !== 'running') return;
      const t = ac.currentTime, gap = name === 'clash' || name === 'arrow' ? 0.09 : 0.15;
      if (t - (last[name] || -9) < gap) return; last[name] = t; SFX[name](t + 0.01);
    },
    set(k, v) { on[k] = v; if (ac && k === 'music') music.gain.setTargetAtTime(v ? 0.85 : 0, ac.currentTime, 0.1); },
    season(q) { season = q; },
    // For tests: write the whole theme into an offline context.
    render(ctx) { build(ctx); for (let i = 0; i < BARS; i++) playBar(i, 0.05 + i * BEAT * 3); return ctx.startRendering(); },
    seconds: BARS * BEAT * 3, on, parts: { A, B }
  };
})(self);
