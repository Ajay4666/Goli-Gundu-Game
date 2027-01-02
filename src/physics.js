// The rules of motion: marbles rolling on uneven sand. No graphics in here, so the computer players
// can run the same simulation in their head before they shoot.
import { noise, smooth } from './util.js';
export const R = .2, LINE = 8, EDGE = 18, PIT_R = .66, PIT_D = .4, VMAX = 21;
export const PITS = [{ x: 0, z: 3 }, { x: 0, z: -1.2 }, { x: 0, z: -5.4 }];
export const ROLL = 4.6;
// One-hole game: thrown from FAR to HOLE. That stretch stands for 30 metres.
// HOLE is where the hole is now: in 'Moving hole' it changes (setHole), in all other games it stays at HOME. One server plays many matches, so setCourt comes before everything that asks for it.
export const HOME = { x: 0, z: -8 }, HOLE = { ...HOME, r: .95 }, FAR = 14, METRES = 30 / (FAR - HOME.z);
export const setHole = h => { HOLE.x = (h || HOME).x; HOLE.z = (h || HOME).z; };
const GRAV = 21, DRAG = .3;
// Browsers may round Math.sin and Math.hypot differently in the last digit, and after a few knocks two screens would show
// different places. These use only operations that are exact everywhere.
/** The places to play. solid: things a marble bounces off (x, z, radius); arena: where a fight may happen (x, z, name); far: how hilly the land around is. */
export const MAPS = {
  village: { name: 'Village', solid: [[21, -25, 4.5], [-24, -13, .7], [28, 34, .8]], arena: [[2, -21, 'By the temple wall'], [-11, -15, 'In front of the houses']], far: 1.6 }, // the seat round the neem tree and two palms
  beach: { name: 'Beach', solid: [[22.5, -12, 1.2], [-23, -8, .7], [-22.5, 14, 1.2]], arena: [[0, -25, 'At the edge of the sea'], [-9, -22, 'By the fishing boats']], far: .9 }, // two parasols and a palm
  tea: { name: 'Tea stall', solid: [[-24, -22, 4.5], [-20.5, -13, 2.4], [21, -20.5, 1.5]], arena: [[4, -21, 'In front of the tea stall'], [-7, -21, 'By the tea benches']], far: .12 }, // the seat round the neem tree, the soda cart and the sleeping dog
  amazon: { name: 'Amazon', solid: [[26, -27, 6], [-21.6, -27.2, 1.5], [-23.6, -25.3, 1.5], [-25.6, -23.3, 1.5], [-27.6, -21.4, 1.5]], arena: [[2, -20, 'In front of the waterfall'], [-5, -20, 'By the forest camp']], far: .1 }, // the giant tree and the fallen one
  bazaar: { name: 'Bazaar', solid: [[-22.5, -15.5, 1.7], [22.5, -16, 1.7], [-20.4, -9, .3], [20.4, -9, .3], [-20.4, 9.5, .3], [20.4, 9.5, .3]], arena: [[2, -20, 'At the end of the bazaar street'], [-7, -20, 'By the fruit cart']], far: .03 }, // two push-carts and the street lamps
  school: { name: 'School', solid: [[-23, -19, 3.4], [22.5, 4, .5], [23, -14, .5]], arena: [[-3, -22, 'In front of the school'], [10, -21, 'By the open-air stage']], far: .12 }, // the seat round the tree, a lamp post and the hoop
};
let map = MAPS.village;
const len = (x, y) => Math.sqrt(x * x + y * y);
const sine = a => { a -= Math.round(a / 6.283185307179586) * 6.283185307179586; if (a > 1.5707963267948966) a = 3.141592653589793 - a; else if (a < -1.5707963267948966) a = -3.141592653589793 - a; const q = a * a; return a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210))))))); }, cosine = a => sine(a + 1.5707963267948966);
let pits = [], long = false, wet = 0, water = 0;
export const THROW = .42; // usual angle of the opening throw, in radians
/** Fastest shot in the current game: enough to roll from one end of the court to the other. */
export const vmax = () => long ? 26 : VMAX;
/** The weather changes how the ground rolls: wet 0..1, and how full of rain water the holes are, 0..1. */
export const setSky = s => { wet = s?.wet || 0; water = s?.water || 0; };
export const setCourt = (kind, where, sky, hole) => { setSky(sky); setHole(hole); map = MAPS[where] || MAPS.village; long = kind !== 'pits'; pits = long ? [HOLE] : PITS; };
/** A new place for the hole: 5 to 9 away from the old one (7 to 12 m), in any direction, but not on a marble or at something solid, and not farther from the middle of the marbles than now. So it gets everywhere in a match but never runs away from everybody: with any place on the court a match with 10 players took four times as many shots. */
export function otherPlace(balls, name) {
  const n = balls.length || 1, cx = balls.reduce((q, b) => q + b.x, 0) / n, cz = balls.reduce((q, b) => q + b.z, 0) / n, now = len(HOLE.x - cx, HOLE.z - cz) + 1; let best = null, room = -1e9; for (let i = 0; i < 400; i++) {
    const x = Math.round((Math.random() * 2 - 1) * 1300) / 100, z = Math.round((Math.random() * 31 - 19) * 100) / 100, far = len(x - HOLE.x, z - HOLE.z), free = Math.min(far - 5, 9 - far, now - len(x - cx, z - cz), ...balls.map(b => len(x - b.x, z - b.z) - 2.6), ...MAPS[name || 'village'].solid.map(([a, b, r]) => len(x - a, z - b) - r - 3)); if (free >= 0) return { x, z }; if (free > room) { room = free; best = { x, z }; }
  }
  return best;
}
/** How far a point is outside the playing area (0 or less: inside). */
export const outside = (x, z) => long ? Math.max(Math.abs(x) - 18, -25 - z, z - 23) : len(x, z) - EDGE;
export const activePits = () => pits;

export function height(x, z) {
  let h = noise(x * .21 + 3.3, z * .21 + 8.1) * .07 + noise(x * .6 + 31, z * .6) * .012;
  const far = len(x, z); if (far > 14) h += smooth(14, 60, far) * noise(x * .04, z * .04) * map.far; if (map === MAPS.beach && z < -32) h -= 4.2 * smooth(32, 62, -z); // down into the sea
  for (const p of pits) { const r = p.r || PIT_R, d = len(x - p.x, z - p.z); if (d < r * 1.7) h += d < r ? -PIT_D * (.5 + .5 * cosine(d / r * Math.PI)) + .045 * smooth(r * .6, r, d) : .045 * (1 - smooth(r, r * 1.7, d)); }
  return h;
}
/** How big a marble is: nearly always R. Only in Bomb marble one may be a giant or tiny for a while (`r`). */
export const big = b => b.r || R;
export const inPit = (b, p) => len(b.x - p.x, b.z - p.z) < (p.r || PIT_R) * .8;
export const ball = (x, z, o = {}) => ({ x, z, vx: 0, vz: 0, ...o });
const E = .02;

/** Small stones on the ground: [x, z, radius] while they lie still, then also [.., vx, vz, height, speed upwards]. None in the way of the first throw, or near a pit. */
export function scatter(kind, name, n = 64) {
  const all = kind !== 'pits', out = [], near = all ? [[HOLE.x, HOLE.z, 2.4]] : PITS.map(p => [p.x, p.z, 1.5]), start = all ? FAR : LINE;
  for (let k = 0; k < 900 && out.length < n; k++) {
    const x = (Math.random() * 2 - 1) * 17, z = all ? -24 + Math.random() * 46 : (Math.random() * 2 - 1) * 17; if (!all && len(x, z) > 17 || Math.abs(z - start) < 2.2 && Math.abs(x) < 6.5 || near.some(([a, b, r]) => len(x - a, z - b) < r) || out.some(s => len(s[0] - x, s[1] - z) < .5)) continue;
    const lane = Math.abs(x) < 4; out.push([x, z, lane ? .04 + Math.random() * .035 : .045 + Math.random() ** 2 * .095]); // big ones lie at the sides
  }
  return out;
}
/** A marble meets the stones: a light one flies away, a heavy one turns the marble. Their weight goes with the size. */
function pebbles(balls, dt, stones, onTouch) {
  let busy = false;
  for (const s of stones) {
    const r = s[2], moves = s.length > 3;
    if (moves) {
      busy = true; if (s[5] > 0 || s[6] > 0) { s[6] -= GRAV * dt; s[5] += s[6] * dt; if (s[5] <= 0) { s[5] = 0; s[6] = s[6] < -2.2 ? s[6] * -.32 : 0; s[3] *= .62; s[4] *= .62; } }
      else { const w = len(s[3], s[4]), k = w > 0 ? Math.max(0, w - (12 + .4 * w) * dt) / w : 0; s[3] *= k; s[4] *= k; }
      s[0] += s[3] * dt; s[1] += s[4] * dt;
    }
    for (const b of balls) {
      if (b.rest && !moves) continue; const dx = s[0] - b.x, dz = s[1] - b.z; const e = b.r || R, w = e > R ? .6 : .5; if (dx > w || dx < -w || dz > w || dz < -w) continue; const dy = r + (moves ? s[5] : 0) - e - (b.h || 0), reach = (e + r) * (e + r) - dy * dy, d2 = dx * dx + dz * dz; if (reach <= 0 || d2 >= reach) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = dx / d, nz = dz / d, o = Math.sqrt(reach) - d; s[0] += nx * o; s[1] += nz * o; const rel = (b.vx - (s[3] || 0)) * nx + (b.vz - (s[4] || 0)) * nz; if (rel <= 0) continue;
      const q = r / e, m = Math.min(.55, q * q * q * 2.4), hit = rel * 1.45 / (1 + m); b.vx -= nx * hit * m; b.vz -= nz * hit * m; b.rest = false; // 2.4: a stone sits in the sand and does not give way at once
      if (rel > .25) { s[3] = (s[3] || 0) + nx * hit * .8; s[4] = (s[4] || 0) + nz * hit * .8; s[5] = s[5] || 0; s[6] = (s[6] || 0) + Math.min(6, hit * (.16 + q * .3)); busy = true; }
      if (rel > 5 && !(b.h > 0)) b.vy = Math.min(2.4, rel * q * .24); // the marble hops over it
      onTouch?.('stone', b, rel, s);
    }
    if (s.length > 3 && !s[5] && !(s[6] > 0) && len(s[3], s[4]) < .12) s.length = 3;
  }
  return busy;
}

/** Two marbles that are not the same size touch: the heavy one hardly moves, the light one flies. */
function uneven(a, b, onHit) {
  const ra = big(a), rb = big(b), s = ra + rb; let dx = b.x - a.x, dz = b.z - a.z; if (dx > s || dx < -s) return; const ha = a.h || 0, hb = b.h || 0; let dy = ha || hb ? hb + rb - ha - ra : 0; const d2 = dx * dx + dz * dz + dy * dy; if (d2 >= s * s) return;
  const d = Math.sqrt(d2) || 1e-6, ma = ra * ra * ra, mb = rb * rb * rb, wa = mb / (ma + mb), wb = ma / (ma + mb), o = s - d + 2e-5; dx /= d; dz /= d; dy /= d; a.x -= dx * o * wa; a.z -= dz * o * wa; b.x += dx * o * wb; b.z += dz * o * wb;
  if (dy) { a.h = Math.max(0, ha - dy * o * wa); b.h = Math.max(0, hb + dy * o * wb); }
  const rel = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz + ((a.vy || 0) - (b.vy || 0)) * dy; if (rel <= 0) return; const all = len(len(a.vx - b.vx, a.vz - b.vz), (a.vy || 0) - (b.vy || 0));
  const imp = rel * 1.86, ia = imp * wa, ib = imp * wb; a.vx -= dx * ia; a.vz -= dz * ia; b.vx += dx * ib; b.vz += dz * ib; if (dy) { a.vy = (a.vy || 0) - dy * ia; b.vy = (b.vy || 0) + dy * ib; }
  if (rel > 7) { const q = ma < mb ? a : b; if (ma !== mb) q.vy = Math.min(6, (q.vy || 0) + rel * .2); }
  a.rest = b.rest = false; for (const q of [a, b]) if (!(q.h > 0) && q.vy < 0) q.vy = 0;
  onHit?.(a, b, rel, rel / all);
}

/** Moves every ball by dt. onHit(a, b, speed, centre) fires for each collision; centre is 1 for a full hit in the middle and near 0 for a graze. `stones` lie in the way (left out when a player only thinks about a shot). onTouch('solid' | 'land' | 'stone', ball, speed, stone). Returns true while something moves. */
export function step(balls, dt, onHit, stones, onTouch) {
  let busy = false;
  for (const b of balls) {
    if (b.rest && !b.vx && !b.vz) continue; // already settled: clear `rest` after moving a ball by hand
    b.rest = false;
    if (b.h > 0 || b.vy > 0) { // in the air after a throw
      busy = true; b.vy -= GRAV * dt; b.h += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt;
      if (b.h <= 0) { b.h = 0; onTouch?.('land', b, -b.vy); b.vy = b.vy < -2.5 ? b.vy * -.35 * (1 - .45 * wet) : 0; const soft = (outside(b.x, b.z) > 0 ? .4 : .75) * (1 - .12 * wet); b.vx *= soft; b.vz *= soft; } continue;
    }
    if (outside(b.x, b.z) > -6) for (const [x, z, r] of map.solid) { const dx = b.x - x, dz = b.z - z, d = len(dx, dz), e = b.r || R; if (d < r + e) { const nx = dx / d, nz = dz / d, v = b.vx * nx + b.vz * nz; b.x = x + nx * (r + e); b.z = z + nz * (r + e); if (v < 0) { onTouch?.('solid', b, -v); b.vx -= nx * v * 1.5; b.vz -= nz * v * 1.5; } } }
    const v = len(b.vx, b.vz), gx = (height(b.x + E, b.z) - height(b.x - E, b.z)) / (2 * E), gz = (height(b.x, b.z + E) - height(b.x, b.z - E)) / (2 * E);
    let mu = ROLL * (1 - .1 * wet), drag = DRAG; for (const p of pits) if (len(b.x - p.x, b.z - p.z) < (p.r || PIT_R)) { mu = 7; drag += water * 2.4; } // wet sand is firm, water slows
    const off = outside(b.x, b.z); if (off > 0 && outside(b.x + b.vx * .01, b.z + b.vz * .01) > off) mu = off > 4 ? 45 : 16; // loose sand round the court: it brakes a marble that leaves, not one that is shot back in
    if (v < .12 && len(gx, gz) * GRAV < mu) { b.vx = b.vz = 0; b.rest = true; continue; }
    busy = true; b.vx -= gx * GRAV * dt; b.vz -= gz * GRAV * dt;
    const w = len(b.vx, b.vz), k = w > 0 ? Math.max(0, w - (mu + drag * w) * dt) / w : 0; b.vx *= k; b.vz *= k;
    // marbles leaning on each other in a pit would tremble for ever: barely moving for a while counts as stopped
    b.still = w * k < .3 ? (b.still || 0) + dt : 0; if (b.still > .4) { b.vx = b.vz = 0; b.rest = true; continue; }
    b.x += b.vx * dt; b.z += b.vz * dt;
  }
  if (stones && pebbles(balls, dt, stones, onTouch)) busy = true;
  if (busy) for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j]; if (a.r || b.r) { uneven(a, b, onHit); continue; } let dx = b.x - a.x; if (dx > .41 || dx < -.41) continue; /* more than 2 R: most of them */ let dz = b.z - a.z, dy = (b.h || 0) - (a.h || 0); const d2 = dx * dx + dz * dz + dy * dy; if (d2 >= 4 * R * R) continue;
    const d = Math.sqrt(d2) || 1e-6; dx /= d; dz /= d; dy /= d; const o = (2 * R - d) / 2 + 1e-5; a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o;
    if (dy) { a.h = Math.max(0, (a.h || 0) - dy * o); b.h = Math.max(0, (b.h || 0) + dy * o); }
    const rel = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz + ((a.vy || 0) - (b.vy || 0)) * dy; if (rel <= 0) continue; const all = len(len(a.vx - b.vx, a.vz - b.vz), (a.vy || 0) - (b.vy || 0));
    const imp = rel * (long ? .93 : .82); a.vx -= dx * imp; a.vz -= dz * imp; b.vx += dx * imp; b.vz += dz * imp; // equal weights: speed along the line of contact is handed over
    if (dy) { a.vy = (a.vy || 0) - dy * imp; b.vy = (b.vy || 0) + dy * imp; }
    if (long && rel > 7) { const q = len(a.vx, a.vz) < len(b.vx, b.vz) ? b : a; q.vy = (q.vy || 0) + rel * .2; } // a hard knock kicks the marble off the sand
    for (const q of [a, b]) if (!(q.h > 0) && q.vy < 0) q.vy = 0;
    onHit?.(a, b, rel, rel / all);
  }
  return busy;
}
/** `up` is the angle above the ground. `thrown`: from the arm, a little faster than a flick. */
export const launch = (b, a, power, up = 0, thrown = false) => { const s = (thrown ? 22 : vmax()) * power, v = s * cosine(up); b.vx = sine(a) * v; b.vz = -cosine(a) * v; b.h = 0; b.vy = s * sine(up); };

/** Plays a shot out on a copy. `me` is the index of the shooter. */
export function simulate(balls, me, a, power, up = 0, thrown = false, max = 7) {
  const c = balls.map(b => ({ ...b })), hits = new Set(); let force = 0; launch(c[me], a, power, up, thrown);
  const cb = (p, q, v) => { if (p === c[me] || q === c[me]) force = Math.max(force, v); if (p === c[me]) hits.add(c.indexOf(q)); else if (q === c[me]) hits.add(c.indexOf(p)); };
  for (let t = 0; t < max; t += 1 / 120) if (!step(c, 1 / 120, cb)) break;
  return { balls: c, hits, force };
}
/** The path of the shooter until it touches something, for the aiming dots. */
export function trace(balls, me, a, power, up = 0, thrown = false) {
  const s = { ...balls[me] }, rest = balls.filter((_, i) => i !== me), out = []; launch(s, a, power, up, thrown); let run = 0;
  for (let t = 0; t < 5; t += 1 / 120) {
    const x = s.x, z = s.z; if (!step([s], 1 / 120)) break; run += len(s.x - x, s.z - z); if (run > .2) { run = 0; out.push([s.x, s.z, s.h]); }
    if (rest.some(b => s.h < big(b) * 2 && len(b.x - s.x, b.z - s.z) < big(b) + big(s))) return { dots: out, hit: [s.x, s.z] };
  }
  return { dots: out, hit: null };
}
