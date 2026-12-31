// All sound is made here with Web Audio. Each place has its own air: wind in the palms, the sea, a school yard. Nothing is loud or shrill: the wind and the sea lie far below the marbles.
let C, out, sfx, air, room, white, pink, brown, rollG, rollF, rollS, on = true, where = 'village', beds = null, bed = null, next = 3, wave = 0, gust = 0, blow = .4, busy = false;
const LEVEL = .85, now = () => C.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
/** Noise without a click where the loop closes. White is sharp, pink is like air, brown is like the sea or something rolling. */
function noise(kind, secs = 6) {
  const n = C.sampleRate * secs | 0, f = C.sampleRate * .5 | 0, raw = new Float32Array(n + f), b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); let p0 = 0, p1 = 0, p2 = 0, br = 0, top = 0;
  for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; if (kind === 'pink') { p0 = .99765 * p0 + w * .099046; p1 = .963 * p1 + w * .2965164; p2 = .57 * p2 + w * 1.0526913; raw[i] = p0 + p1 + p2 + w * .1848; } else if (kind === 'brown') raw[i] = br = br * .985 + w * .1; else raw[i] = w; top = Math.max(top, Math.abs(raw[i])); }
  for (let i = 0; i < n; i++) { const k = i < f ? i / f : 1; d[i] = (raw[i] * Math.sqrt(k) + (k < 1 ? raw[n + i] * Math.sqrt(1 - k) : 0)) / top; } return b;
}
const gain = (g, to) => { const v = C.createGain(); v.gain.value = g; v.connect(to); return v; };
const filter = (type, f, q, to) => { const l = C.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; l.connect(to); return l; };
const side = (x, to) => { if (!C.createStereoPanner) return to; const p = C.createStereoPanner(); p.pan.value = x; p.connect(to); return p; };
const loop = (b, to, rate = 1) => { const s = C.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * b.duration); return s; };
export function start() {
  if (C) { if (C.state !== 'running' && !document.hidden) C.resume(); return; }
  C = new (window.AudioContext || window.webkitAudioContext)(); out = C.createGain(); out.gain.value = on ? LEVEL : 0;
  const calm = C.createDynamicsCompressor(); calm.threshold.value = -20; calm.knee.value = 14; calm.ratio.value = 5; calm.attack.value = .003; calm.release.value = .2; out.connect(calm).connect(C.destination); // many sounds together never get too loud
  const soft = filter('highshelf', 3800, .7, out); soft.gain.value = -7; sfx = gain(1.6, soft); /* no sharp edge on any sound */ air = gain(1, out);
  white = noise('white', 2); pink = noise('pink'); brown = noise('brown');
  const echo = C.createConvolver(), n = C.sampleRate * 1.3 | 0, ib = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q += ((Math.random() * 2 - 1) - q) * .35; d[i] = q * Math.exp(-i / n * 6); } } echo.buffer = ib; echo.connect(gain(.5, air)); room = gain(1, echo); // far away things: birds, bells, children
  make(); rollG = gain(0, sfx); rollF = filter('lowpass', 1200, .4, rollG); rollS = loop(B.run[0], rollF, .8);
  // the wind: a low breath, and the leaves it moves
  const w = (b, type, f, q, x, r) => { const v = gain(0, side(x, air)), l = filter(type, f, q, v); loop(b, l, r); return { v, l, f }; };
  beds = { low: w(brown, 'lowpass', 320, .3, -.25, .9), mid: w(pink, 'bandpass', 480, .5, .3, .7), leaf: w(pink, 'bandpass', 2300, .4, .1, 1), sea: w(brown, 'lowpass', 480, .2, 0, 1.1), kids: w(pink, 'bandpass', 760, 1.3, -.4, .9), rain: w(pink, 'bandpass', 1500, .25, .2, 1.05), patter: w(B.run[0], 'lowpass', 2600, .3, -.2, 1.5) };
  document.addEventListener('visibilitychange', () => { document.hidden ? C.suspend() : C.resume(); }); // a phone in the pocket is quiet
}
export const mute = m => { on = !m; if (C) out.gain.setTargetAtTime(on ? LEVEL : 0, now(), .05); };
export const place = name => { if (name === where) return; where = name; next = 2; wave = gust = 0; };

function tone(f, g, d, { to = f, t = 0, type = 'sine', att = .003, via = sfx } = {}) { const o = C.createOscillator(), v = C.createGain(), s = now() + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, s + d); v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(g, s + att); v.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(v).connect(via); o.start(s); o.stop(s + d + .02); }
/** A short breath of noise. Everything on sand uses 'lowpass': dull and soft. */
function puff(f, g, d, { t = 0, type = 'lowpass', b = pink, q = .5, att = .004, to = f, via = sfx } = {}) { const s = C.createBufferSource(), l = C.createBiquadFilter(), v = C.createGain(), a = now() + t; s.buffer = b; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, a); if (to !== f) l.frequency.exponentialRampToValueAtTime(to, a + d); v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g, a + att); v.gain.exponentialRampToValueAtTime(.0001, a + d); s.connect(l).connect(v).connect(via); s.start(a, Math.random()); s.stop(a + d + .02); }

// ---------- things that touch ----------
// These are not notes. Each one is worked out sample by sample, the way it happens: a very short push where two hard things meet, a few
// tones that die at once, and the grains of sand that are thrown up.
const B = {}, bake = (name, secs, n, draw) => { B[name] = Array.from({ length: n }, (_, k) => { const sr = C.sampleRate, b = C.createBuffer(1, sr * secs | 0, sr), d = b.getChannelData(0); draw(d, sr, k); let top = 1e-6; for (const v of d) top = Math.max(top, Math.abs(v)); const end = Math.min(400, d.length >> 2); for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / end) / top; return b; }); };
/** The push between two hard things: short for a hard knock (bright), longer for a soft one (dull). `w` in seconds. */
const push = (d, sr, at, w, g) => { const c = (at + w * 3) * sr, n = w * 3 * sr | 0; for (let i = Math.max(0, c - n | 0); i < Math.min(d.length, c + n); i++) { const x = (i - c) / (w * sr); d[i] += g * (1 - x * x) * Math.exp(-x * x / 2); } };
const ring = (d, sr, at, f, g, life) => { const w = 6.2832 * f / sr, k = Math.exp(-1 / (life * sr)), p = Math.random() * 6; let a = g; for (let i = at * sr | 0, j = 0; i < d.length && a > 1e-4; i++, j++, a *= k) d[i] += Math.sin(w * j + p) * a * Math.min(1, j / 14); };
/** Noise round one pitch that dies away; q small: wide. */
const hiss = (d, sr, at, f, q, g, life, rise = .001) => { const w = 6.2832 * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = at * sr | 0, j = 0; i < d.length; i++, j++) { const x = Math.random() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2, t = j / sr; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y * g * 3 * Math.min(1, t / rise) * Math.exp(-t / life); if (t > life * 7) break; } };
const grains = (d, sr, at, n, spread, g, f0 = 1400, f1 = 4200) => { for (let i = 0; i < n; i++) { const t = at - Math.log(1 - Math.random() * .98) * spread; if (t * sr < d.length - 200) hiss(d, sr, t, rnd(f0, f1), 1.6, g * Math.random() ** 2 * Math.exp(-(t - at) / spread * .5), rnd(.0006, .0022), .0002); } };
/** A dull blow with no note in it: how sand, earth and a body sound. */
const dull = (d, sr, at, f, g, life) => { let y = 0, z = 0; const k = 1 - Math.exp(-6.2832 * f / sr); for (let i = at * sr | 0, j = 0; i < d.length; i++, j++) { y += ((Math.random() * 2 - 1) - y) * k; z += (y - z) * k; const t = j / sr; d[i] += z * g * Math.sqrt(sr / f) * .9 * Math.min(1, t / .0015) * Math.exp(-t / life); if (t > life * 7) break; } };
function make() {
  bake('soft', .07, 3, (d, sr) => { push(d, sr, 0, 1.5e-4, 1); ring(d, sr, .0004, rnd(3500, 3900), .16, .005); push(d, sr, .0031, 1.3e-4, .2); dull(d, sr, 0, 500, .16, .008); });
  bake('mid', .09, 3, (d, sr) => { push(d, sr, 0, 9e-5, 1); ring(d, sr, .0003, rnd(4300, 4800), .22, .006); ring(d, sr, .0003, rnd(6400, 7100), .12, .004); push(d, sr, rnd(.002, .003), 9e-5, .26); hiss(d, sr, 0, 3200, .8, .16, .004); dull(d, sr, .001, 420, .24, .012); });
  bake('hard', .16, 3, (d, sr) => { push(d, sr, 0, 6e-5, 1); push(d, sr, rnd(.0012, .002), 7e-5, .5); ring(d, sr, .0002, rnd(4500, 5200), .3, .008); ring(d, sr, .0002, rnd(7000, 7900), .2, .005); ring(d, sr, .0002, rnd(2700, 3000), .12, .007); hiss(d, sr, 0, 4000, .7, .3, .006); dull(d, sr, .001, 360, .5, .02); grains(d, sr, .012, 16, .03, .1); });
  bake('sand', .34, 4, (d, sr) => { dull(d, sr, 0, 190, 1, .03); dull(d, sr, 0, 620, .45, .014); hiss(d, sr, 0, 1500, .6, .22, .012); grains(d, sr, .006, 90, .055, .34); });
  bake('hole', .6, 3, (d, sr) => { dull(d, sr, 0, 150, 1, .045); dull(d, sr, 0, 420, .4, .02); grains(d, sr, .01, 60, .07, .22, 900, 2800); for (const [t, g] of [[.13, .5], [.225, .26], [.29, .13]]) { dull(d, sr, t, 210, g, .024); grains(d, sr, t, 16, .025, .16 * g, 900, 2600); } });
  bake('stone', .12, 5, (d, sr) => { push(d, sr, 0, rnd(1.4, 2.1) * 1e-4, 1); ring(d, sr, .0004, rnd(1900, 2500), .3, .0045); ring(d, sr, .0004, rnd(3100, 3900), .18, .003); hiss(d, sr, 0, 2100, .8, .3, .004); dull(d, sr, .001, 300, .34, .014); grains(d, sr, .008, 22, .022, .22); });
  bake('wood', .2, 3, (d, sr) => { push(d, sr, 0, 3e-4, .8); const k = rnd(.94, 1.06); ring(d, sr, 0, 412 * k, .5, .016); ring(d, sr, 0, 930 * k, .3, .01); ring(d, sr, 0, 1540 * k, .16, .006); dull(d, sr, 0, 260, .5, .02); hiss(d, sr, 0, 1200, .7, .3, .008); });
  bake('crack', .5, 2, (d, sr) => { for (let i = 0; i < 7; i++) push(d, sr, i * rnd(.0008, .003), rnd(4, 9) * 1e-5, 1 - i * .1); hiss(d, sr, 0, 5200, .5, .8, .02); hiss(d, sr, .002, 2600, .6, .5, .035); dull(d, sr, 0, 240, .7, .03); });
  bake('shard', .16, 7, (d, sr) => { const f = rnd(3200, 6800); push(d, sr, 0, rnd(5, 9) * 1e-5, .6); for (const [m, g, l] of [[1, .5, .022], [1.63, .34, .014], [2.31, .2, .009]]) if (f * m < sr * .45) ring(d, sr, .0002, f * m, g, l * rnd(.6, 1.7)); grains(d, sr, .003, 8, .012, .16); });
  bake('clap', .16, 6, (d, sr) => { const f = rnd(850, 1500), g = rnd(.006, .011); for (const t of [0, g, g * 1.9]) hiss(d, sr, t, f, 1.1, .7, .0045); hiss(d, sr, g * 1.9, f * .92, .9, 1, .022); dull(d, sr, g * 1.9, 500, .3, .012); });
  bake('blow', .22, 4, (d, sr) => { dull(d, sr, 0, 130, 1, .045); dull(d, sr, 0, 480, .7, .022); hiss(d, sr, 0, rnd(900, 1500), .7, .55, .012); });
  bake('body', .6, 2, (d, sr) => { dull(d, sr, 0, 95, 1, .08); dull(d, sr, .05, 160, .5, .06); hiss(d, sr, 0, 700, .5, .3, .03); grains(d, sr, .02, 120, .12, .22, 900, 3000); });
  bake('snap', .06, 3, (d, sr) => { push(d, sr, 0, 2.4e-4, .8); hiss(d, sr, 0, 1700, .9, .6, .005); dull(d, sr, 0, 400, .35, .01); });
  bake('run', 2.6, 1, (d, sr) => { for (let i = 0; i < 1300; i++) hiss(d, sr, Math.random() * 2.58, rnd(700, 2900), 1.4, Math.random() ** 3, rnd(.0008, .003), .0003); let y = 0; for (let i = 0; i < d.length; i++) { y += ((Math.random() * 2 - 1) - y) * .03; d[i] += y * .5; } const f = 2400; for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[d.length - f + i] * (1 - k); } });
}
const play = (name, g, { t = 0, rate = 1, via = sfx, low = 0 } = {}) => { const l = B[name], q = C.createBufferSource(), v = C.createGain(); q.buffer = l[Math.random() * l.length | 0]; q.playbackRate.value = rate * rnd(.95, 1.05); v.gain.value = g; if (low) { const f = filter('lowpass', low, .4, via); v.connect(f); } else v.connect(via); q.connect(v); q.start(now() + t); };

// ---------- marbles ----------
let lastTouch = -1; const often = d => { const t = now(); if (t - lastTouch < d) return true; lastTouch = t; return false; };
/** Glass on glass: a click, brighter and louder the harder they meet. */
export function clack(v) { if (!C) return; const h = Math.min(1, v / 14); play(v < 2.5 ? 'soft' : v < 8 ? 'mid' : 'hard', .1 + h ** .8 * .75, { rate: .94 + h * .1 }); if (v > 5) play('sand', .05 + h * .1, { t: .004 }); }
/** A hit that hurts: the same glass, with weight behind it. */
export function smash(f) { if (!C) return; play('hard', .5 * f, { rate: .84 }); play('sand', .42 * f, { t: .003, rate: .86 }); }
/** Glass breaking: one crack, then the pieces falling on the sand, fewer and fewer. */
export function shatter() { if (!C) return; play('crack', .8); play('blow', .28, { rate: 1.1 }); for (let i = 0; i < 26; i++) { const t = .02 + (i / 26) ** 1.7 * 1.15 + Math.random() * .04; play('shard', .22 * (1 - i / 30) * rnd(.4, 1), { t, rate: rnd(.8, 1.15) }); if (i % 4 === 0) play('sand', .09, { t: t + .01, rate: 1.35 }); } }
/** The marble comes down on the sand; v: how fast it falls. */
export function sand(v) { if (!C || often(.03)) return; const k = Math.min(1, v / 11); play('sand', .1 + k * .6, { rate: 1.22 - k * .3 }); }
/** On a small stone: a dry tock, deeper for a big one. */
export function stone(v, r) { if (!C || v < .3 || often(.012)) return; const k = Math.min(1, v / 12); play('stone', .07 + k * .6, { rate: 1.42 - Math.min(.6, r * 4.4) }); }
export function wood(v) { if (!C || often(.03)) return; const k = Math.min(1, v / 12); play('wood', .16 + k * .6, { rate: 1.05 - k * .1 }); }
/** Glass coming together again: the pieces ring, more and more, higher and higher, and then it is whole. */
export function mend(d) { if (!C) return; for (let i = 0; i < 20; i++) { const k = i / 20, t = d * (1 - (1 - k) ** 1.6) * .96; tone(900 + k * 1500 + Math.random() * 300, .02 + k * .035, .09, { t, att: .004 }); } [523, 659, 784, 1047].forEach((f, i) => { tone(f, .07, .7, { t: d + i * .05, att: .01 }); tone(f, .04, .8, { t: d + i * .05, att: .01, via: room }); }); tone(130, .2, .3, { t: d, to: 70 }); }
/** The finger lets go. */
export function flick(p) { if (!C) return; play('snap', .22 + p * .3, { rate: 1.1 }); play('soft', .1 + p * .12, { t: .002 }); puff(900, .04 + p * .08, .09, { to: 380, t: .004 }); }
/** The marble drops into the hole. */
export function pot() { if (!C) return; play('hole', .62); }
export function tick() { if (!C) return; play('snap', .13, { rate: 1.3 }); }
/** Rolling on sand: a low murmur that follows the speed. */
export function roll(v) { if (!C) return; const k = Math.min(1, v / 16); rollG.gain.setTargetAtTime(v > .05 ? .018 + k * .15 : 0, now(), v > .05 ? .06 : .09); rollS.playbackRate.setTargetAtTime(.62 + k * .75, now(), .08); rollF.frequency.setTargetAtTime(900 + k * 2600, now(), .08); }

// ---------- the fight ----------
export function thump(f) { if (!C) return; play('blow', .75 * f, { rate: 1.12 - f * .16 }); play('clap', .22 * f, { rate: .8 }); }
export function stop() { if (!C) return; play('blow', .3, { rate: 1.35 }); play('snap', .2, { rate: .8 }); }
export function whoosh(f) { if (!C) return; puff(420, .16 * f, .17, { type: 'bandpass', q: .9, to: 900, att: .06 }); }
export function land() { if (!C) return; play('body', .85); puff(700, .08, .45, { t: .05, to: 300 }); }
/** The watching crowd: a shout that swells and dies away. */
export function crowd(f) { if (!C) return; for (const [q, g, d] of [[480, .2, 1.1], [820, .15, .95], [1350, .05, .7]]) puff(q * .85, g * f, d, { type: 'bandpass', q: 1.8, to: q * 1.1, att: .16 }); }
let bar = 0, due = 0;
/** Drums under a fight; `rush` 0..1 makes them faster and fuller. They stay behind the blows. */
export function drums(dt, rush) { if (!C || (due -= dt) > 0) return; due = Math.max(-.05, due) + .172 - rush * .042; const s = bar++ % 16, low = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0][s], hi = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1][s]; if (low) { tone(108, .05, .2, { to: 60 }); puff(420, .015, .05); } if (hi) { tone(330 + (s % 3) * 28, .008 + rush * .009, .06, { to: 270 }); puff(1300, .006 + rush * .007, .03); } }
export function gong() { if (!C) return; for (const [f, g, d] of [[392, .13, 1.6], [591, .08, 1.2], [934, .045, .8], [1390, .018, .5]]) tone(f, g, d, { att: .006 }); puff(1200, .07, .05); }

// ---------- the children who watch ----------
/** Clapping: every pair of hands has its own beat. */
const claps = (people, secs, g, t0 = 0) => { for (let p = 0; p < people; p++) { const gap = rnd(.2, .29), k = rnd(.85, 1.2), x = side(rnd(-.7, .7), p % 3 ? sfx : room); for (let t = t0 + Math.random() * gap; t < t0 + secs; t += gap * rnd(.93, 1.07)) play('clap', g * rnd(.6, 1) * Math.min(1, (t0 + secs - t) / (secs * .4)), { t, rate: k, via: x }); } };
export function good() { if (!C) return; claps(4, .75, .13); }
export function win() { if (!C) return; claps(11, 3.4, .12); for (const t of [0, .5, 1.3, 2.1]) for (const [f, g] of [[620, .1], [1150, .07], [2400, .018]]) puff(f * .9, g, 1.1, { t: t + Math.random() * .15, type: 'bandpass', q: 2.2, to: f * 1.12, att: .14 }); }
export function lose() { if (!C) return; for (const [f, g] of [[520, .11], [900, .06]]) puff(f, g, 1.2, { type: 'bandpass', q: 2.6, to: f * .68, att: .16 }); }

// ---------- the air of each place ----------
/** How strong each part of the air is: low wind, wind, leaves, sea far out, children far away. */
const AIR = { bazaar: { low: .034, mid: .016, leaf: .001, sea: 0, kids: .009 }, village: { low: .03, mid: .018, leaf: .007, sea: 0, kids: 0 }, beach: { low: .036, mid: .018, leaf: .003, sea: .022, kids: 0 }, amazon: { low: .016, mid: .009, leaf: .009, sea: .013, kids: 0 }, tea: { low: .024, mid: .013, leaf: .005, sea: 0, kids: .006 }, school: { low: .024, mid: .014, leaf: .006, sea: 0, kids: .007 } };
const bird = (f, to, g, d, t, att = .04) => { tone(f, g, d, { to, t, att, via: air }); tone(f, g * 1.6, d, { to, t, att, via: room }); };
const CALLS = {
  koel() { for (let i = 0; i < 3 + Math.random() * 2; i++) { const t = i * .95; bird(700 + i * 28, 740 + i * 28, .008, .16, t); bird(800 + i * 32, 1130 + i * 40, .012, .4, t + .2, .08); } },
  sparrow() { for (let i = 0, n = rnd(3, 7); i < n; i++) bird(rnd(2300, 2700), rnd(2700, 3000), .0035, .07, i * rnd(.16, .24), .015); },
  dove() { for (const [t, d] of [[0, .22], [.34, .5], [1, .3]]) bird(430, 395, .013, d, t, .07); },
  temple() { for (const [f, g, d] of [[466, .012, 3], [702, .007, 2.2], [1120, .003, 1.4]]) for (const t of [0, 1.6]) tone(f, g, d, { t, att: .01, via: room }); },
  gull() { const k = rnd(.92, 1.05); for (let i = 0, n = rnd(2, 4); i < n; i++) { bird(880 * k, 1180 * k, .006, .12, i * .42, .03); bird(1180 * k, 800 * k, .007, .3, i * .42 + .1, .03); } },
  glasses() { const x = side(rnd(-.4, .4), air), f = rnd(2500, 3000); for (let i = 0; i < rnd(5, 9); i++) { tone(f * rnd(.985, 1.015), .009, .13, { t: i * .13, att: .001, via: x }); tone(f * 2.42, .004, .06, { t: i * .13, att: .001, via: x }); } }, // a spoon in a glass of tea
  pour() { puff(900, .014, 1.7, { type: 'bandpass', q: 1.4, to: 1900, att: .3, via: air }); puff(2600, .006, 1.6, { type: 'bandpass', q: 1, to: 3400, att: .4, via: air }); },
  horn() { for (const t of [0, .32]) for (const f of [392, 494, 587]) tone(f, .0045, t ? .5 : .2, { t, type: 'triangle', att: .02, via: room }); },
  cycle() { for (let i = 0; i < 9; i++) for (const [f, g] of [[2380, .004], [3710, .002]]) tone(f, g, .16, { t: i * .055, att: .001, via: room }); },
  crow() { for (let i = 0, n = rnd(2, 4); i < n; i++) { puff(1150, .03, .3, { t: i * .5, type: 'bandpass', q: 5, to: 900, att: .03, via: room }); puff(1900, .012, .26, { t: i * .5, type: 'bandpass', q: 6, to: 1600, att: .03, via: room }); } },
  frog() { for (let i = 0, n = rnd(3, 7); i < n; i++) for (let j = 0; j < 5; j++) puff(620, .035, .035, { t: i * .42 + j * .034, type: 'bandpass', q: 6, to: 760, att: .006, via: room }); }, // after the rain
  macaw() { const x = side(rnd(-.8, .8), room); for (let i = 0, n = rnd(2, 5); i < n; i++) { const t = i * rnd(.34, .5); puff(1250, .03, .26, { t, type: 'bandpass', q: 4, to: 960, att: .02, via: x }); puff(2100, .010, .22, { t, type: 'bandpass', q: 5, to: 1650, att: .02, via: x }); } },
  toucan() { for (let i = 0; i < 6; i++) puff(640, .028, .1, { t: i * .32, type: 'bandpass', q: 7, to: 520, att: .015, via: room }); },
  howler() { for (let i = 0; i < 3; i++) { puff(260, .05, 1.5, { t: i * 1.2, b: brown, type: 'bandpass', q: 2.4, to: 340, att: .5, via: room }); puff(520, .016, 1.3, { t: i * 1.2, type: 'bandpass', q: 3, to: 640, att: .5, via: room }); } }, // far away, deep
  drops() { for (let i = 0; i < 5; i++) { const f = rnd(620, 1100); tone(f, .007, .08, { t: i * rnd(.3, .6), to: f * 1.45, att: .006, via: room }); } },
  boat() { tone(196, .012, 1.5, { att: .3, via: room }); tone(294, .006, 1.4, { att: .3, via: room }); },
  bell() { for (let i = 0; i < 4; i++) for (const [f, g] of [[820, .006], [1230, .003]]) tone(f, g, .8, { t: i * .5, att: .004, via: room }); },
  cheer() { for (const q of [640, 980]) puff(q, .05, 1.6, { type: 'bandpass', q: 2.5, to: q * 1.15, att: .5, via: room }); },
};
const WHO = { bazaar: ['horn', 'cycle', 'glasses', 'horn', 'temple', 'cycle', 'pour', 'horn'], village: ['koel', 'sparrow', 'dove', 'sparrow', 'koel', 'temple'], beach: ['gull', 'gull', 'gull', 'boat'], amazon: ['macaw', 'frog', 'koel', 'howler', 'toucan', 'drops', 'sparrow', 'macaw', 'frog'], tea: ['glasses', 'pour', 'glasses', 'crow', 'cycle', 'horn', 'sparrow'], school: ['sparrow', 'cheer', 'dove', 'sparrow', 'cheer', 'bell'] };
/** One wave: it comes in low, breaks softly on one side, and runs back over the sand. */
function breaker() { const x = rnd(-.6, .6), size = rnd(.6, 1), to = side(x, air), run = (b, f0, f1, g, up, down, t) => { const s = C.createBufferSource(), l = C.createBiquadFilter(), v = C.createGain(), a = now() + t; s.buffer = b; s.loop = true; l.type = 'lowpass'; l.Q.value = .3; l.frequency.setValueAtTime(f0, a); l.frequency.exponentialRampToValueAtTime(f1, a + up); l.frequency.exponentialRampToValueAtTime(f0, a + up + down); v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g * .35, a + up * .6); v.gain.linearRampToValueAtTime(g, a + up); v.gain.setTargetAtTime(0, a + up + .15, down / 4); s.connect(l).connect(v).connect(to); s.start(a, Math.random() * 4); s.stop(a + up + down + .6); };
  run(brown, 220, 900, .075 * size, 2.4, 3.6, 0); run(pink, 400, 1900, .03 * size, 1.6, 4.4, 1); }
/** Called on every frame. `fight` true: the air steps back. */
let gale = .15, wetness = 0, pour = 0, drip = 0;
/** The weather outside: how hard the wind blows, how hard it rains, how wet the ground is (all 0..1). */
export const weather = (w, r, wet) => { gale = w; pour = r; wetness = wet; };
/** Far thunder: it rolls, it does not crack. */
export function thunder() { if (!C) return; for (let i = 0, t = 0; i < 6; i++) { puff(rnd(130, 240), rnd(.10, .2) * (1 - i * .12), rnd(1.1, 2.4), { t, b: brown, to: 60, att: rnd(.05, .4), via: air }); t += rnd(.2, .6); } }
/** A marble drops into water: a slap, the drops, and the air that comes up. */
export function splash(v) { if (!C) return; const k = Math.min(1, .3 + v / 12); play('sand', .22 * k, { rate: .8 }); puff(1500, .26 * k, .2, { to: 500, att: .006 }); puff(2600, .08 * k, .34, { t: .05, type: 'bandpass', q: .7, to: 1500, att: .03 }); for (let i = 0; i < 5; i++) { const f = rnd(420, 900); tone(f, .035 * k, .06, { t: .06 + i * rnd(.03, .06), to: f * 1.5, att: .006 }); } }
export function ambience(dt, fight = false) {
  if (!C) return; const A = AIR[where] || AIR.village;
  if ((gust -= dt) <= 0 || bed !== where || busy !== fight) { // the wind breathes: it rises and falls slowly, never in a rhythm
    const quick = bed !== where; bed = where; busy = fight; gust = rnd(.5, .9); blow = Math.min(1, Math.max(.1, gale * 1.05 + rnd(-.1, .1))); const t = now(), T = quick ? .5 : 1.3, k = fight ? .45 : 1;
    const set = (n, g, f = 1) => { beds[n].v.gain.setTargetAtTime(g * k, t, T); beds[n].l.frequency.setTargetAtTime(beds[n].f * f, t, T); };
    set('low', A.low * (.4 + blow * .9), .7 + blow * .6); set('mid', A.mid * (.2 + blow * 1.1), .75 + blow * .6); set('leaf', A.leaf * blow * blow * 1.6, .85 + blow * .3); set('sea', A.sea); set('kids', A.kids * rnd(.5, 1.2) * (1 - pour), rnd(.85, 1.2)); set('rain', pour * .05, .8 + pour * .5); set('patter', pour * .12);
  }
  if (where === 'beach' && (wave -= dt) <= 0) { wave = rnd(5.5, 8.5); if (!fight) breaker(); }
  if ((next -= dt) > 0) return; next = rnd(9, 20); if (fight) return; if (where !== 'bazaar') { if (pour > .1) return; if (wetness > .3) return CALLS.frog(); } const L = WHO[where] || WHO.village; CALLS[L[Math.random() * L.length | 0]]();
}
export function splat() { if (!C) return; puff(900, .3, .16, { to: 220, q: .8 }); tone(240, .16, .12, { to: 90 }); puff(3200, .08, .06, { type: 'bandpass', t: .01 }); }
export function boing() { if (!C) return; tone(150, .2, .42, { to: 460, type: 'triangle' }); tone(300, .08, .4, { to: 930, t: .02 }); }
