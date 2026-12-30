// "Candlelight in the Keep" is the song the game plays, on the title and in matches: original, played live by Web Audio on
// smooth tones and plucked strings. The other pieces here wait to be used; pick one with `track`.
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

  // Five more pieces, one for each season and one for a siege. A note is a pitch and its length in beats; bars are split by |.
  // All of them live around D, G and A, so the game's own bells and horns fit on top of any of them.
  const TRACKS = {
    meadow: { name: 'The King’s Meadow', beat: 0.6, bar: 3, soft: 1,
      A: 'F#5 1.5 E5 .5 D5 1|F#5 1 B5 2|B5 1.5 A5 .5 G5 1|E5 3|F#5 1.5 G5 .5 A5 1|B5 1 D6 2|A5 1 G5 1 E5 1|D5 3', a: 'D Bm G A D G A D',
      B: 'B5 1 D6 1 B5 1|A5 2 F#5 1|G5 1.5 F#5 .5 E5 1|F#5 3|B5 1 D6 1 E6 1|F#6 1.5 E6 .5 D6 1|B5 1.5 C#6 .5 D6 1|C#6 2 A5 1', b: 'G D Em Bm G D Em A',
      C: 'D5 2 F#5 1|C#5 2 A4 1|B4 1 D5 1 G5 1|F#5 3|G5 2 B5 1|F#5 2 D5 1|B4 1 C#5 1 D5 1|E5 3', c: 'Bm F#m G D Em Bm G A',
      X: 'A4 3|F#4 2 B4 1|G4 2 B4 1|A4 2 C#5 1|A4 3|G4 2 B4 1|C#5 2 A4 1|F#4 3',
      form: [['A', { harp: 1 }], ['A', { flute: 1, roll: 1, second: .7 }], ['B', { strings: 1, roll: 1, pad: .7, low: .7 }], ['C', { bells: .9, pad: .8, roll: .4 }], ['A', { flute: 1, second: 1, roll: 1, pad: .8, low: .8, tap: .5 }], ['B', { strings: .8, flute: .8, roll: 1, pad: 1, low: 1, tap: .6 }], ['A', { harp: .9, flute: .5, pad: .5 }]] },
    riders: { name: 'Riders at Dawn', beat: 0.205, bar: 6, soft: 1,
      A: 'E5 2 B4 1 E5 1 F#5 1 G5 1|F#5 2 D5 1 A4 3|E5 2 B4 1 E5 1 G5 1 B5 1|A5 3 C#6 2 A5 1|B5 2 G5 1 D5 1 G5 1 B5 1|A5 2 F#5 1 D5 2 F#5 1|F#5 1 G5 1 F#5 1 D5 2 B4 1|E5 6', a: 'Em D Em A2 G D Bm Em',
      B: 'D6 3 B5 2 G5 1|A5 2 B5 1 A5 2 F#5 1|C#6 3 A5 2 E5 1|G5 2 F#5 1 E5 3|B5 1 A5 1 G5 1 D6 2 B5 1|C#6 1 B5 1 A5 1 E6 3|D6 2 A5 1 F#5 2 A5 1|B5 3 F#5 3', b: 'G D A2 Em G A2 D Bm',
      C: 'B4 3 E5 3|D5 3 G5 3|F#5 6|E5 3 C#5 3|G5 3 B5 3|D6 3 B5 3|A5 6|F#5 3 D5 3', c: 'Em G D A2 Em G D Bm',
      form: [['A', { dulc: 1, gallop: .5 }], ['A', { flute: 1, dulcimer: 1, gallop: .8 }], ['B', { flute: 1, dulcimer: 1, pad: .7, low: .8, gallop: 1 }], ['C', { horn: 1, dulcimer: 1, pad: .7, low: .8, gallop: .7 }], ['A', { dulc: 1, flute: .8, dulcimer: .7, low: .8, gallop: 1 }], ['B', { strings: 1, flute: .8, dulcimer: 1, pad: .9, low: 1, gallop: 1 }], ['C', { flute: .9, pad: .9, dulcimer: .5 }], ['A', { strings: .9, dulc: .8, horn: .5, dulcimer: .8, pad: .8, low: 1, gallop: 1 }]] },
    candle: { name: 'Candlelight in the Keep', beat: 0.74, bar: 4, soft: 1,
      A: 'E5 1.5 D5 .5 C5 1 A4 1|C5 2 F5 1 E5 1|G5 1.5 F5 .5 E5 1 C5 1|D5 3 B4 1|C5 1 E5 1 A5 1.5 G5 .5|A5 2 F5 1 C5 1|F5 1.5 E5 .5 D5 1 F5 1|E5 2 G#4 1 B4 1', a: 'Am F C G Am F Dm E',
      B: 'A5 2 C6 1 A5 1|B5 1.5 A5 .5 G5 2|A5 2 E5 2|G5 3 E5 1|F5 1 G5 1 A5 1 C6 1|G5 2 E5 1 C5 1|D5 1 E5 1 F5 1 D5 1|A4 4', b: 'F G Am Em F C Dm Am',
      form: [['A', { harp: 1, roll: .5 }], ['A', { flute: .9, roll: .9, pad: .6 }], ['B', { strings: 1, roll: .9, pad: .7, low: .6 }], ['A', { bells: 1, pad: .8 }], ['B', { flute: 1, horn: .5, roll: .9, pad: .9, low: .8 }], ['A', { harp: 1, roll: .5, pad: .6, second: 0 }]] },
    // The main theme. A harp alone, then a flute, then strings; a quiet middle with bells; the whole court together; and quiet again.
    reign: { name: 'A Year to Reign', beat: 0.65, bar: 4,
      A: 'A4 1 D5 1.5 E5 .5 F5 1|G5 1.5 F5 .5 E5 1 C5 1|D5 1 F5 1 A#5 1.5 A5 .5|A5 2 F5 1 C5 1|D5 1 G5 1.5 A5 .5 A#5 1|A5 1.5 G5 .5 F5 1 D5 1|E5 1.5 F5 .5 E5 1 C#5 1|D5 4', a: 'Dm C Bb F Gm Dm A Dm',
      B: 'C6 2 A5 1 F5 1|G5 1.5 A5 .5 G5 1 E5 1|A#5 1 A5 .5 G5 .5 D5 1 G5 1|A5 3 D5 1|D6 1.5 C6 .5 A#5 1 F5 1|C6 1.5 A#5 .5 A5 1 F5 1|A#5 1 A5 1 G5 1 D5 1|A5 2 C#5 1 E5 1', b: 'F C Gm Dm Bb F Gm A',
      C: 'F5 2 D5 2|E5 2 G5 2|F5 1 E5 1 D5 2|E5 2 A4 2|D5 1 E5 1 F5 2|G5 1 F5 1 E5 1 G5 1|A5 2 G5 1 E5 1|C#5 1 E5 1 A5 2', c: 'Bb C Dm Am Bb C A A',
      X: 'D6 4|C6 3 D6 1|F6 2 D6 2|C6 4|D6 3 C6 1|D6 4|C#6 4|D6 4',
      form: [['A', { harp: 1 }], ['A', { pipe: 1, harp: .35, pad: .7 }], ['B', { viol: 1, harp: .5, pad: 1, bass: .7, tap: .8 }], ['C', { bells: .9, pad: .9 }], ['A', { brass: 1, fiddle: .8, desc: 1, pad: 1.1, bass: 1, march: .75, toll: .8 }], ['B', { brass: .9, fiddle: 1, pipe: .5, pad: 1.1, bass: 1, march: .85 }], ['A', { pipe: .9, harp: .6, pad: .7 }]], roll: 'arp8' },
    spring: { name: 'First Thaw', beat: 0.27, bar: 6,
      A: 'G4 1 B4 1 D5 1 G5 2 F#5 1|E5 2 G5 1 E5 2 D5 1|B4 2 D5 1 B4 2 G4 1|A4 2 B4 1 A4 3|G4 1 B4 1 D5 1 G5 2 A5 1|B5 2 G5 1 E5 2 F#5 1|G5 2 E5 1 D5 1 C5 1 A4 1|B4 2 A4 1 G4 3', a: 'G C G D G Em C G',
      B: 'B5 3 G5 2 B5 1|A5 3 F#5 3|G5 2 E5 1 G5 2 A5 1|B5 3 D5 3|E5 1 F#5 1 G5 1 B5 2 A5 1|G5 2 E5 1 C5 3|D5 1 E5 1 F#5 1 A5 2 F#5 1|G5 5 D5 1', b: 'Em D C G Em C D G',
      form: [['A', { harp: 1 }], ['A', { harp: .5, pipe: 1 }], ['B', { harp: .5, pipe: 1, pad: .7 }], ['B', { viol: 1, pipe2: .5, pad: 1, tap: .5 }], ['A', { pipe: .9, harp: .6, pad: .8, tap: .5 }], ['B', { harp: .9, pad: .5 }]], roll: 'arp6' },
    summer: { name: 'Banners on the Road', beat: 0.54, bar: 4,
      A: 'D5 1.5 E5 .5 F#5 1 A5 1|G5 1.5 F#5 .5 E5 1 C5 1|D5 1 B4 .5 C5 .5 D5 1 G5 1|F#5 1.5 E5 .5 D5 2|D5 1.5 E5 .5 F#5 1 A5 1|C6 1.5 B5 .5 G5 1 E5 1|G5 1 A5 .5 G5 .5 E5 1 C5 1|F#5 .5 E5 .5 D5 3', a: 'D C G D D C C D',
      B: 'B5 1 B5 .5 A5 .5 G5 1 D5 1|A5 1 A5 .5 G5 .5 F#5 1 D5 1|G5 1 E5 .5 F#5 .5 G5 1 C6 1|A5 3 A4 1|D5 1 F#5 1 B5 1.5 A5 .5|G5 1 B5 1 D6 1.5 B5 .5|C6 .5 B5 .5 A5 .5 G5 .5 E5 1 G5 1|F#5 .5 E5 .5 D5 3', b: 'G D C D Bm G C D',
      form: [['A', { march: .7, reed: .8 }], ['A', { march: 1, reed: .8, pipe: .8, bass: 1 }], ['B', { march: 1, brass: 1, bass: 1, pad: .7 }], ['A', { march: .8, viol: 1, harp: .5, bass: .8, pad: .8 }], ['B', { march: 1, brass: 1, pipe2: .7, bass: 1, pad: .9 }], ['A', { march: .6, harp: 1, bass: .7 }]], roll: 'strum4' },
    autumn: { name: 'Harvest Home', beat: 0.185, bar: 6,
      A: 'A4 1 C5 1 E5 1 A5 2 G5 1|G5 1 F#5 1 G5 1 D5 2 B4 1|C5 1 B4 1 C5 1 E5 2 D5 1|B4 1 C5 1 B4 1 G4 3|A4 1 C5 1 E5 1 A5 2 B5 1|C6 1 B5 1 A5 1 G5 2 E5 1|D5 1 E5 1 D5 1 B4 1 G4 1 B4 1|A4 3 A4 3', a: 'Am G Am Em Am C G Am',
      B: 'E5 2 G5 1 C6 2 B5 1|B5 1 A5 1 G5 1 D5 3|E5 2 A5 1 A5 1 B5 1 C6 1|B5 3 G5 2 E5 1|C6 1 B5 1 C6 1 G5 2 E5 1|F#5 1 G5 1 A5 1 D5 2 F#5 1|G5 1 F#5 1 E5 1 B4 1 D5 1 B4 1|A4 6', b: 'C G Am Em C D Em Am',
      form: [['A', { pipe: 1, jig: .5 }], ['A', { fiddle: 1, jig: .8, drone: 1 }], ['B', { fiddle: 1, pipe: .6, jig: 1, bass: 1 }], ['B', { harp: 1, pipe2: .7, jig: .8, bass: 1 }], ['A', { reed: .8, jig: 1, drone: 1, bass: 1 }], ['A', { fiddle: 1, pipe2: .7, jig: 1, drone: 1, bass: 1 }], ['B', { fiddle: 1, reed: .5, jig: 1, bass: 1 }], ['B', { harp: 1, jig: .6 }]], roll: 'jig6' },
    winter: { name: 'The Long Frost', beat: 0.8, bar: 4,
      A: 'D5 2 F5 1 E5 1|D5 3 A#4 1|C5 2 A4 1 C5 1|E5 3 D5 1|F5 2 A5 1 G5 1|A#5 2 G5 1 D5 1|E5 1 F5 1 E5 1 C#5 1|D5 4', a: 'Dm Bb F C Dm Gm A Dm',
      B: 'A5 2 C6 1 A5 1|G5 3 E5 1|A#5 1 A5 1 G5 2|F5 3 D5 1|D5 1 F5 1 A#5 2|A5 2 F5 1 C5 1|C#5 1 E5 1 G5 1 E5 1|D5 4', b: 'F C Gm Dm Bb F A Dm',
      form: [['A', { bells: 1, pad: .8 }], ['B', { bells: .5, viol: 1, pad: 1 }], ['A', { pipe: .8, pad: 1, harp: 0 }], ['B', { bells: .7, viol: .9, pad: 1, toll: 1 }]], roll: 'slow4' },
    siege: { name: 'The Breach', beat: 0.46, bar: 4,
      A: 'D5 1 F5 .5 D#5 .5 D5 2|A4 1 D5 .5 F5 .5 A5 2|G5 1 A#5 .5 A5 .5 G5 2|F5 1 D#5 1 D5 2|D5 1 F5 .5 G5 .5 A5 2|A#5 1 D6 1 A#5 1 F5 1|G5 .5 F5 .5 D#5 1 G5 1 D#5 1|D5 4', a: 'Dm Dm Eb Dm Dm Bb Eb Dm',
      B: 'A#5 1.5 A5 .5 G5 2|A5 1.5 G5 .5 F5 2|G5 1 F5 1 D#5 1 A#4 1|D5 3 D#5 .5 F5 .5|G5 1 A#5 1 D6 2|D6 1.5 C6 .5 A#5 1 F5 1|C#6 1 A5 1 E5 1 G5 1|D5 4', b: 'Gm Dm Eb Dm Gm Bb A Dm',
      form: [['A', { war: .7, ost: 1, pad: .4 }], ['A', { war: 1, ost: 1, brass: .9 }], ['B', { war: 1, ost: 1, brass: .8, pad: .9 }], ['A', { war: .8, ost: 1, fiddle: 1, pad: .7 }], ['B', { war: 1, ost: 1, brass: 1, fiddle: .6, pad: 1 }]], roll: 'none' }
  };
  const STEP = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const TRIAD = { G: [43, 50, 55, 59, 62], C: [36, 48, 52, 55, 60], D: [38, 50, 54, 57, 62], Em: [40, 47, 52, 55, 59], Am: [45, 52, 57, 60, 64], Bm: [47, 54, 59, 62, 66], Dm: [38, 50, 53, 57, 62], Bb: [46, 53, 58, 62, 65], F: [41, 48, 53, 57, 60], Gm: [43, 50, 55, 58, 62], A: [45, 52, 57, 61, 64], Eb: [39, 51, 55, 58, 63], 'F#m': [42, 49, 54, 57, 61], E: [40, 47, 52, 56, 59], A2: [45, 52, 57, 61, 64] };
  const midi = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 12 * (+m[2] + 1) + STEP[m[1]]; };
  for (const k in TRACKS) for (const p of ['A', 'B', 'C', 'X']) if (TRACKS[k][p]) {
    const t = TRACKS[k]; t[p] = t[p].split('|').map(b => { const w = b.trim().split(/\s+/), l = []; for (let i = 0; i < w.length; i += 2) l.push([midi(w[i]), +w[i + 1]]); return l; });
    if (p !== 'X') t[p.toLowerCase()] = t[p.toLowerCase()].split(' ').map(c => TRIAD[c]);
  }
  const LOUD = { meadow: 1, riders: 0.95, candle: 1.12, year: 1, reign: 1.1, spring: 1, summer: 1.18, autumn: 0.97, winter: 1.38, siege: 1.42 };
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
    stone = ac.createGain(); music.connect(stone); stone.connect(wet); newBus();
  }
  // The theme plays into a bus of its own. If the phone stalls and the beat is lost, the old bus fades out before the tune picks up
  // again on a fresh one, so two stretches of it can never sound together.
  function newBus() {
    if (tune) { const old = tune; old.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => old.disconnect(), 400); }
    tune = ac.createGain(); tune.gain.value = LOUD[track]; tune.connect(music);
    const soft = track !== 'year' && TRACKS[track].soft; if (soft && !waves) softHall(); stone.gain.value = soft ? 0 : 1; if (warm) warm.gain.value = soft ? 1 : 0;      // each kind of piece has its own hall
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
  function whoosh(t, len, v) {                            // air: it swells and fades, and never starts with a click
    noise(fx, t, 0.01, 0.0009, 400); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(820, t + len * 0.35); f.frequency.linearRampToValueAtTime(300, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.3); g.gain.linearRampToValueAtTime(0, t + len); s.connect(f); f.connect(g); g.connect(fx); s.start(t, Math.random() * 0.4); s.stop(t + len);
  }
  function drum(t, v, dest) {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); g.connect(dest || music); o.start(t); o.stop(t + 0.32); noise(dest || music, t, 0.06, v * 0.35, 900);
  }
  // ---- voices for the newer pieces
  function bow(m, t, len, v, cut, vib) {                 // a fiddle: quick to speak, with a little shake on long notes
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.7; env(g, t, len, v, 0.025, 0.05); f.connect(g); g.connect(music);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(len > 0.4 ? hz(m) * vib : 0, t + Math.min(0.5, len)); lfo.connect(lg); lfo.start(t); lfo.stop(t + len + 0.1);
    for (const c of [-4, 4]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c; lg.connect(o.frequency); o.connect(f); o.start(t); o.stop(t + len + 0.1); }
  }
  function reed(m, t, len, v) {                          // a shawm: nasal and bright
    const g = ac.createGain(), f = ac.createBiquadFilter(), h = ac.createBiquadFilter(), o = ac.createOscillator(); f.type = 'peaking'; f.frequency.value = 1300; f.Q.value = 1.4; f.gain.value = 9; h.type = 'lowpass'; h.frequency.value = 3200;
    env(g, t, len, v, 0.02, 0.04); o.type = 'sawtooth'; o.frequency.value = hz(m); o.connect(f); f.connect(h); h.connect(g); g.connect(music); o.start(t); o.stop(t + len + 0.1);
  }
  function brass(m, t, len, v) {                         // a horn whose tone opens as it speaks
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1900, t + 0.05); f.frequency.linearRampToValueAtTime(1100, t + Math.max(0.12, len));
    env(g, t, len, v, 0.03, 0.06); f.connect(g); g.connect(music);
    for (const d of [-5, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len + 0.1); }
  }
  function chime(m, t, v) {
    for (const [h, a, l] of [[1, 1, 2.6], [2.76, 0.3, 1.2], [5.4, 0.12, 0.5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + l); o.connect(g); g.connect(music); o.start(t); o.stop(t + l); }
  }
  const boom = (t, v) => drum(t, v), tick2 = (t, v) => noise(music, t, 0.05, v, 5200, 'highpass'), snare = (t, v) => { noise(music, t, 0.11, v, 2300); drum(t, v * 0.25); };
  // ---- the soft band: no buzzing waves and no raw static anywhere, only smooth tones, plucked strings and a dark, warm hall
  let waves, warm, stone;
  function softHall() {
    const sr = ac.sampleRate, n = sr * 2.6 | 0, ir = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let a = 0, b = 0; for (let i = 0, k = 0, e = 0; i < n; i++) { if (i % 64 === 0) { const q = 1 - i / n; k = 0.32 * q * q + 0.03; e = Math.pow(q, 2.6) * Math.min(1, i / (sr * 0.012)); } a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; d[i] = b * e; } }
    const hall = ac.createConvolver(), send = ac.createGain(); hall.buffer = ir; send.gain.value = 0.5; send.connect(hall); hall.connect(master); warm = ac.createGain(); music.connect(warm); warm.connect(send);
    const w = l => ac.createPeriodicWave(new Float32Array(l.length + 1), Float32Array.from([0, ...l]));
    waves = { strings: w([1, 0.42, 0.2, 0.1, 0.05, 0.02]), horn: w([1, 0.55, 0.22, 0.07, 0.02]), flute: w([1, 0.12, 0.05, 0.01]), low: w([1, 0.3, 0.08]) };
  }
  function place(g, x) { let o = g; if (ac.createStereoPanner && x) { o = ac.createStereoPanner(); o.pan.value = x; g.connect(o); } o.connect(music); }
  function smooth(kind, m, t, len, v, a, r, x, shake) {
    const g = ac.createGain(), top = v; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top, t + Math.min(a, len * 0.5)); g.gain.linearRampToValueAtTime(top * 0.82, Math.max(t + len * 0.55, t + a)); g.gain.setTargetAtTime(0, t + len - r * 0.4, r * 0.35); place(g, x);
    const o = ac.createOscillator(); o.setPeriodicWave(waves[kind]); o.frequency.value = hz(m); o.connect(g); const end = t + len + r * 1.6;
    if (shake && len > 0.4) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 4.9 + Math.random() * 0.5; lg.gain.setValueAtTime(0, t + 0.15); lg.gain.linearRampToValueAtTime(hz(m) * shake, t + Math.min(0.7, len)); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(end); }
    o.start(t); o.stop(end);
  }
  const harps = {};
  function string(m, bright) {                           // a plucked string with a rounded attack, rendered once per pitch
    const key = m + (bright ? 'b' : ''); if (harps[key]) return harps[key];
    const sr = ac.sampleRate, p = sr / hz(m) - 0.5, N = Math.floor(p), fr = p - N, len = sr * 3 | 0, b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), x = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) x[i] = Math.random() * 2 - 1;
    for (let k = 0; k < (bright ? 3 : m < 60 ? 12 : 7); k++) { let q = x[N]; for (let i = 0; i <= N; i++) { const o = x[i]; x[i] = (q + o) / 2; q = o; } }
    let mean = 0; for (const q of x) mean += q / (N + 1); for (let i = 0; i <= N; i++) d[i] = x[i] - mean;
    const damp = Math.pow(0.001, 1 / (hz(m) * (m > 72 ? 2.2 : 3.4)));
    for (let i = N + 2; i < len; i++) { const a = d[i - N] * (1 - fr) + d[i - N - 1] * fr, c = d[i - N - 1] * (1 - fr) + d[i - N - 2] * fr; d[i] = damp * (a + c) / 2; }
    let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i])); const up = sr * (m < 60 ? 0.007 : 0.004);
    for (let i = 0; i < len; i++) d[i] *= 0.9 / pk * Math.min(1, i / up) * Math.min(1, (len - i) / (sr * 0.5));
    return harps[key] = b;
  }
  function harp(m, t, v, x, bright) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = string(m, bright); g.gain.value = v; s.connect(g); place(g, x); s.start(Math.max(0, t)); }
  function skin(t, v, f) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.28); o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.3); }
  function softBar(T, i, t) {
    const [p, w] = T.form[(i / 8 | 0) % T.form.length], b = i % 8, ch = T[p.toLowerCase()][b], B = T.beat, L = T.bar * B, human = () => (Math.random() - 0.5) * 0.012; let at = t, pos = 0;
    for (const [m, n] of T[p][b]) {
      const d = n * B, hit = (pos === 0 ? 1.08 : pos % (T.bar / 2) === 0 ? 1 : 0.88) * (0.95 + Math.random() * 0.1), u = at + human() + 0.006;
      if (w.harp) harp(m, u, 0.85 * w.harp * hit, -0.1);
      if (w.dulc) { harp(m, u, 0.5 * w.dulc * hit, 0.2, 1); harp(m, u + 0.009, 0.28 * w.dulc * hit, 0.3, 1); }
      if (w.flute) smooth('flute', m, u, d * 0.95, 0.17 * w.flute * hit, 0.05, 0.12, 0.12, 0.005);
      if (w.strings) smooth('strings', m, u - 0.02 > 0 ? u - 0.02 : u, d * 1.02, 0.115 * w.strings * hit, 0.07, 0.16, -0.22, 0.004);
      if (w.horn) smooth('horn', m - 12, u, d * 0.97, 0.13 * w.horn * hit, 0.06, 0.16, 0.25, 0);
      if (w.bells) for (const [h, a, l] of [[1, 1, 2.4], [2, 0.18, 1.4], [3.01, 0.07, 0.7]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(0, u); g.gain.linearRampToValueAtTime(0.13 * a * w.bells * hit, u + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, u + l); o.connect(g); place(g, 0.15); o.start(u); o.stop(u + l); }
      at += d; pos += n;
    }
    if (w.second && T.X) { let x = t; for (const [m, n] of T.X[b]) { smooth('strings', m, x + 0.01, n * B, 0.075 * w.second, 0.12, 0.2, -0.3, 0.003); x += n * B; } }
    if (w.roll) { const o = T.bar === 3 ? [0, 2, 3, 4, 3, 2] : [0, 1, 2, 3, 4, 3, 2, 3]; o.forEach((x, k) => harp(ch[x], t + k * L / o.length + human() + 0.006, (k ? 0.2 : 0.38) * w.roll, -0.25)); }
    if (w.dulcimer) [0, 2, 3, 1, 3, 4].forEach((x, k) => harp(ch[x] + (x ? 0 : 0), t + k * B + 0.003, (k % 3 ? 0.13 : 0.24) * w.dulcimer, k % 2 ? 0.35 : -0.35, 1));
    if (w.pad) [[1, 0.036, -0.4], [3, 0.03, 0.4], [4, 0.024, 0]].forEach(([x, v, o]) => smooth('strings', ch[x], t, L * 1.03, v * w.pad, L * 0.3, 0.4, o, 0));
    if (w.low) smooth('low', ch[0], t, L * 0.98, 0.1 * w.low, 0.05, 0.25, 0, 0);
    if (w.tap) { skin(t, 0.2 * w.tap, 82); skin(t + 2 * B, 0.09 * w.tap, 110); }
    if (w.gallop) for (const [k, v, f] of [[0, 0.26, 84], [2, 0.09, 128], [3, 0.17, 98], [5, 0.09, 128]]) skin(t + k * B, v * w.gallop, f);
  }
  // One bar of one of the newer pieces.
  function scoreBar(key, i, t) {
    const T = TRACKS[key], [p, w] = T.form[(i / 8 | 0) % T.form.length], b = i % 8, ch = T[p.toLowerCase()][b], B = T.beat, L = T.bar * B; let at = t, pos = 0;
    for (const [m, n] of T[p][b]) {
      const d = n * B, hit = pos === 0 ? 1.12 : pos % (T.bar / 2) === 0 ? 1 : 0.86;      // the strong beats lean a little
      if (w.harp) lute(m, at, 0.5 * w.harp * hit);
      if (w.pipe) pipe(m, at, d * 0.93, 0.15 * w.pipe * hit);
      if (w.reed) reed(m, at, d * 0.88, 0.09 * w.reed * hit);
      if (w.fiddle) bow(m, at, d * 0.94, 0.105 * w.fiddle * hit, 3000, 0.006);
      if (w.viol) bow(m - 12, at, d * 0.97, 0.095 * w.viol * hit, 1500, 0.004);
      if (w.brass) brass(m - 12, at, d * 0.9, 0.115 * w.brass * hit);
      if (w.bells) chime(m, at, 0.13 * w.bells * hit);
      at += d; pos += n;
    }
    // Underneath: how the chord is rolled.
    const soft = (x, k, v) => lute(ch[x], t + k * B, v);
    if (T.roll === 'arp6') [0, 2, 3, 4, 3, 2].forEach((x, k) => soft(x, k, k ? 0.17 : 0.36));
    else if (T.roll === 'arp8') [0, 2, 3, 4, 3, 4, 3, 2].forEach((x, k) => { if (!w.harp || w.harp < 1 || k % 2 === 0) soft(x, k / 2, k ? (k % 4 ? 0.13 : 0.18) : 0.34); });
    else if (T.roll === 'strum4') { soft(0, 0, 0.36); soft(1, 2, 0.28); for (const k of [1, 3]) [2, 3, 4].forEach((x, j) => lute(ch[x], t + k * B + j * 0.012, 0.13)); }
    else if (T.roll === 'jig6') { soft(0, 0, 0.34); soft(1, 3, 0.26); for (const k of [2, 5]) [2, 3].forEach(x => soft(x, k, 0.15)); }
    else if (T.roll === 'slow4') [0, 2, 3, 4, 3, 2].forEach((x, k) => lute(ch[x], t + k * L / 6, k ? 0.13 : 0.3));
    if (w.pad) for (const [x, v] of [[1, 0.034], [2, 0.026], [3, 0.022]]) viol(ch[x], t, L, v * w.pad);
    if (w.drone) for (const m of [45, 52]) viol(m, t, L, 0.017 * w.drone);
    if (w.bass) { bow(ch[0], t, L * 0.45, 0.075 * w.bass, 600, 0); bow(ch[1] - (ch[1] > 50 ? 12 : 0), t + L / 2, L * 0.42, 0.055 * w.bass, 600, 0); }
    if (w.pipe2) pipe(ch[4] + (ch[4] < 64 ? 12 : 0), t, L * 0.96, 0.05 * w.pipe2);          // a held note above
    if (w.desc) { let x = t; for (const [m, n] of T.X[b]) { pipe(m, x, n * B * 0.96, 0.05 * w.desc); x += n * B; } }      // a second flute above the tune
    if (w.toll && b % 4 === 0) chime(50, t, 0.2);
    // Drums.
    if (w.tap) { boom(t, 0.18 * w.tap); boom(t + 3 * B, 0.1 * w.tap); }
    if (w.march) { boom(t, 0.36 * w.march); boom(t + 2 * B, 0.28 * w.march); for (const [k, v] of [[1, 0.13], [1.5, 0.06], [3, 0.13], [3.25, 0.05], [3.5, 0.08], [3.75, 0.05]]) snare(t + k * B, v * w.march); }
    if (w.jig) { boom(t, 0.3 * w.jig); boom(t + 3 * B, 0.2 * w.jig); boom(t + 5 * B, 0.09 * w.jig); for (let k = 0; k < 6; k++) tick2(t + k * B, (k % 3 ? 0.022 : 0.045) * w.jig); }
    if (w.war) { for (const [k, v] of [[0, 0.5], [0.75, 0.2], [1.5, 0.3], [2, 0.42], [3, 0.3], [3.5, 0.24]]) boom(t + k * B, v * w.war); if (b % 4 === 3) for (let k = 0; k < 4; k++) snare(t + (3 + k / 4) * B, (0.05 + k * 0.025) * w.war); }
    if (w.ost) [0, 0, 12, 0, 7, 0, 12, 7].forEach((x, k) => bow((ch[0] > 43 ? ch[0] - 12 : ch[0]) + x, t + k * B / 2, B * 0.34, 0.075 * w.ost * (k % 4 ? 0.75 : 1), 850, 0));
  }
  let track = 'candle';      // the song the game plays
  const barsIn = () => track === 'year' ? BARS : TRACKS[track].form.length * 8, barLen = () => track === 'year' ? BEAT * 3 : TRACKS[track].bar * TRACKS[track].beat;
  function playBar(i, t) { const m = music; music = tune; if (track === 'year') bars(i, t); else if (TRACKS[track].soft) softBar(TRACKS[track], i, t); else scoreBar(track, i, t); music = m; }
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
    while (next < ac.currentTime + 1.5) { playBar(bar, next); bar = (bar + 1) % barsIn(); next += barLen(); }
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
    sling: t => { drum(t, 0.4, fx); noise(fx, t + 0.02, 0.05, 0.16, 700, 'lowpass'); whoosh(t + 0.05, 0.5, 0.2); },      // the arm knocks against the frame, and the stone is away
    smash: t => { drum(t, 0.65, fx); noise(fx, t, 0.28, 0.5, 420, 'lowpass'); for (let i = 0; i < 5; i++) noise(fx, t + 0.1 + i * 0.07 + Math.random() * 0.04, 0.05, 0.11 - i * 0.015, 700 + Math.random() * 500); },      // a thud, then stones rattling down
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
    render(ctx, name) { track = name || 'year'; build(ctx); for (let i = 0; i < barsIn(); i++) playBar(i, 0.05 + i * barLen()); return ctx.startRendering(); },
    length(name) { track = name; return barsIn() * barLen(); }, names: Object.assign({ year: 'The King’s Year' }, ...Object.keys(TRACKS).map(k => ({ [k]: TRACKS[k].name }))),
    seconds: BARS * BEAT * 3, on, parts: { A, B }
  };
})(self);
