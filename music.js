// Spurwerk – Hintergrundmusik. Drei eigene Stücke, live im Browser gespielt; keine Tondateien.
const SONGS = [
  {n: 'Morgenzug', bpm: 96, beats: 4, shuffle: 1,
    ch: ['g2 g3 b3 d4', 'f#2 a3 d4 f#4', 'e2 g3 b3 e4', 'c3 g3 c4 e4', 'g2 g3 b3 d4', 'd3 f#3 a3 d4', 'c3 g3 c4 e4', 'd3 f#3 a3 c4', 'e2 g3 b3 e4', 'b2 f#3 b3 d4', 'c3 g3 c4 e4', 'g2 g3 b3 d4', 'a2 a3 c4 e4', 'c3 g3 c4 e4', 'd3 f#3 a3 c4', 'd3 f#3 a3 d4'],
    mel: 'b4 1 d5 1 g5 1.5 f#5 .5 | a5 1.5 f#5 .5 d5 2 | e5 1 g5 1 b5 1.5 a5 .5 | g5 1 e5 1 c5 2 | b4 1 d5 1 g5 1 b5 1 | a5 2 f#5 1 d5 1 | e5 1 g5 1 e5 1 c5 1 | d5 3 r 1 | g5 1.5 f#5 .5 e5 1 b4 1 | d5 1.5 e5 .5 f#5 2 | e5 1 c5 1 g5 1 e5 1 | d5 2 b4 2 | c5 1 e5 1 a5 1.5 g5 .5 | e5 1 g5 1 c6 1 b5 1 | a5 1.5 g5 .5 f#5 1 e5 1 | d5 3 r 1'},
  {n: 'Über Land', bpm: 112, beats: 3, shuffle: 0,
    ch: ['d3 f#3 a3 d4', 'g2 g3 b3 d4', 'd3 f#3 a3 d4', 'a2 e3 a3 c#4', 'b2 f#3 b3 d4', 'g2 g3 b3 d4', 'e2 g3 b3 e4', 'a2 e3 a3 c#4', 'd3 f#3 a3 d4', 'f#2 f#3 a3 c#4', 'g2 g3 b3 d4', 'd3 f#3 a3 d4', 'g2 g3 b3 d4', 'a2 e3 a3 c#4', 'd3 f#3 a3 d4', 'd3 f#3 a3 d4'],
    mel: 'f#5 2 a5 1 | b5 2 g5 1 | a5 1 f#5 1 d5 1 | e5 3 | d5 2 f#5 1 | g5 1 b5 1 a5 1 | g5 2 e5 1 | c#5 2 e5 1 | f#5 2 a5 1 | c#6 2 a5 1 | b5 1 a5 1 g5 1 | f#5 3 | g5 1 a5 1 b5 1 | a5 2 c#5 1 | d5 3 | r 3'},
  {n: 'Abendfahrt', bpm: 76, beats: 4, shuffle: 0,
    ch: ['f2 a3 c4 e4', 'd3 a3 c4 f4', 'a#2 a3 d4 f4', 'c3 g3 c4 e4', 'a2 g3 c4 e4', 'd3 a3 c4 f4', 'g2 a#3 d4 f4', 'c3 g3 c4 e4', 'f2 a3 c4 e4', 'a2 g3 c4 e4', 'a#2 a3 d4 f4', 'f2 a3 c4 f4', 'g2 a#3 d4 f4', 'c3 g3 a#3 e4', 'f2 a3 c4 f4', 'f2 a3 c4 f4'],
    mel: 'a4 2 c5 2 | f5 1.5 e5 .5 d5 2 | d5 1 f5 1 a5 2 | g5 3 r 1 | e5 1 g5 1 c6 1.5 a5 .5 | a5 1 f5 1 d5 2 | a#4 1 d5 1 g5 1 f5 1 | e5 3 r 1 | c5 1 e5 1 a5 2 | g5 1.5 e5 .5 c5 2 | d5 1 f5 1 a#5 1 a5 1 | a5 1 f5 1 c5 2 | d5 1 g5 1 a#5 1 a5 1 | g5 1.5 f5 .5 e5 2 | f5 4 | r 4'}];
const HZ = n => { const m = /^([a-g])(#?)(\d)$/.exec(n); return 440 * 2 ** (({c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11}[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };

const music = {on: true, vol: .5, song: Math.floor(Math.random() * SONGS.length), ctx: null, out: null, wet: null, noise: null, q: [], end: 0, timer: 0};
try { const s = JSON.parse(localStorage.getItem('spurwerk-ton')); if (s) { music.on = s.on !== false; music.vol = Math.min(1, Math.max(0, +s.vol || 0)); } } catch (e) {}
const musicKeep = () => { try { localStorage.setItem('spurwerk-ton', JSON.stringify({on: music.on, vol: music.vol})); } catch (e) {} };

// Alle Noten eines Stücks: vier Durchgänge, die sich aufbauen und wieder leiser werden
function songNotes(s) { const b = 60 / s.bpm, L = [], bar = s.beats * b, add = (at, k, f, d, v) => L.push([at, k, f, d, v]);
  const mel = s.mel.split('|').map(q => { const w = q.trim().split(/\s+/), r = []; for (let i = 0; i < w.length; i += 2) r.push([w[i], +w[i + 1]]); return r; });
  for (let p = 0; p < 4; p++) s.ch.forEach((c, i) => { const n = c.split(' ').map(HZ), t = (p * s.ch.length + i) * bar;
    add(t, 'pad', n.slice(1), bar * 1.08, p ? .05 : .04); add(t, 'bass', n[0], b * (p === 2 ? .9 : s.beats * .8), .2); if (p === 2) add(t + b * (s.beats - 2), 'bass', n[0] * 1.5, b * .8, .13);
    const up = s.beats === 3 ? [0, 2, 3, 2, 3, 2] : [0, 1, 2, 3, 2, 3, 2, 1]; up.forEach((k, j) => { if (p === 3 && j % 2) return; add(t + j * b / 2 + (Math.random() - .5) * .012, 'piano', n[k] * (k ? 1 : 2), b * 1.6, (j ? .05 : .075) * (p === 1 ? .8 : 1)); });
    if (p) { let u = t; for (const [m, d] of mel[i]) { if (m !== 'r') add(u + (Math.random() - .5) * .014, p === 2 ? 'flute' : 'piano', HZ(m) * (p === 3 ? .5 : 1), d * b * (p === 2 ? .96 : 1.5), p === 2 ? .085 : .15); u += d * b; } }
    // Leises Fahrgeräusch wie Räder auf Schienenstößen
    if (s.shuffle && p === 2) for (let q = 0; q < s.beats; q++) { add(t + q * b, 'brush', 0, .05, .05); add(t + (q + .5) * b, 'brush', 0, .03, .022); add(t + (q + .75) * b, 'brush', 0, .03, .03); } });
  L.sort((x, y) => x[0] - y[0]); return {notes: L, len: 4 * s.ch.length * bar}; }

function musicPlay(ctx, [, k, f, d, v], t) { const {out, wet} = music, env = (g, a, peak, rel) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0002, t + rel); };
  const osc = (type, hz, g, end, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.detune.value = det; o.connect(g); o.start(t); o.stop(end); return o; };
  const g = ctx.createGain(); g.connect(out);
  if (k === 'piano') { const r = Math.min(3.2, d + .7), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(7000, f * 7), t); lp.frequency.exponentialRampToValueAtTime(f * 2 + 200, t + r * .6); lp.connect(g); g.connect(wet); env(g, .006, v, r); osc('triangle', f, lp, t + r); const h = ctx.createGain(); h.gain.value = .22; h.connect(lp); osc('sine', f * 2.002, h, t + r); const h3 = ctx.createGain(); h3.gain.value = .08; h3.connect(lp); osc('sine', f * 3.004, h3, t + r); }
  else if (k === 'flute') { const o1 = osc('sine', f, g, t + d + .15), h = ctx.createGain(); h.gain.value = .18; h.connect(g); osc('triangle', f * 2, h, t + d + .15); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .005, t + Math.min(.6, d)); l.connect(lg).connect(o1.frequency); l.start(t); l.stop(t + d + .15); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .07); g.gain.setValueAtTime(v, t + Math.max(.08, d - .06)); g.gain.linearRampToValueAtTime(0, t + d + .1); g.connect(wet); }
  else if (k === 'bass') { env(g, .02, v, d + .25); osc('sine', f, g, t + d + .3); const h = ctx.createGain(); h.gain.value = .25; h.connect(g); osc('triangle', f * 2, h, t + d + .3); }
  else if (k === 'pad') { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g); g.connect(wet); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d + .4); for (const q of f) { osc('sawtooth', q, lp, t + d + .4, -6); osc('sawtooth', q, lp, t + d + .4, 6); } }
  else { const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(); s.buffer = music.noise; hp.type = 'bandpass'; hp.frequency.value = 5200; hp.Q.value = .7; s.connect(hp).connect(g); env(g, .004, v, d + .05); s.start(t, Math.random() * .5, d + .1); } }

function musicInit(ctx) { music.ctx = ctx; const out = music.out = ctx.createGain(), wet = music.wet = ctx.createGain(), cv = ctx.createConvolver(), lim = ctx.createDynamicsCompressor(), n = ctx.sampleRate * 2.2 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .35; a[i] = y * (1 - i / n) ** 3; } } cv.buffer = ir; music.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const a = music.noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  wet.gain.value = .32; out.gain.value = 0; wet.connect(cv).connect(out); out.connect(lim).connect(ctx.destination); }
function musicLevel() { if (!music.ctx) return; const g = music.out.gain, t = music.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(music.on ? music.vol * music.vol * 1.6 : 0, t, .25); }
function musicTick() { const {ctx} = music; if (!ctx || !music.on || ctx.state !== 'running') return; const t = ctx.currentTime;
  if (!music.q.length && t > music.end + 3) { const s = songNotes(SONGS[music.song = (music.song + 1) % SONGS.length]), a = t + .3; music.q = s.notes.map(n => [a + Math.max(0, n[0]), n]); music.end = a + s.len; }
  while (music.q.length && music.q[0][0] < t + 1.5) { const [at, n] = music.q.shift(); if (at > t - .05) musicPlay(ctx, n, Math.max(at, t + .01)); } }
// Browser erlauben Ton erst nach einem Klick oder Tastendruck
function musicStart(ctx) { if (!ctx || music.ctx) return; musicInit(ctx); music.end = ctx.currentTime - 3; musicLevel(); music.timer = setInterval(musicTick, 300); musicTick(); }
function musicSet(on, vol) { if (on !== undefined) { if (on && !music.on && music.ctx) { music.q = []; music.end = music.ctx.currentTime - 3; } music.on = on; } if (vol !== undefined) music.vol = vol; musicLevel(); musicKeep(); }
document.addEventListener('visibilitychange', () => { const c = music.ctx; if (c) document.hidden ? c.suspend() : c.resume(); });
