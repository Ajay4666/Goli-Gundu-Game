// Where a player can stand to shoot. A marble may lie anywhere, also close to a pot, a wall or a tree; the player then steps to the side or leans over, and never stands inside a thing.
import * as THREE from 'three';
import { height } from './physics.js';
import { clamp, lerp } from './util.js';
const C = .4, HALF = 40, N = Math.ceil(HALF * 2 / C), TALL = 5.6, LOW = .6, at = v => Math.floor((v + HALF) / C);
/** Everything that stands in a place, seen from above: for each small square the lowest and the highest point of what is there, over the ground. */
function survey(root) {
  const lo = new Float32Array(N * N).fill(99), hi = new Float32Array(N * N), ground = new Float32Array(N * N).fill(NaN), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4();
  const mark = (x, y, z) => { const i = at(x), j = at(z); if (i < 0 || j < 0 || i >= N || j >= N) return; const k = j * N + i; if (ground[k] !== ground[k]) ground[k] = height(-HALF + (i + .5) * C, -HALF + (j + .5) * C); const h = y - ground[k]; if (h < LOW || h > TALL) return; if (h < lo[k]) lo[k] = h; if (h > hi[k]) hi[k] = h; };
  const ball = new THREE.Sphere(), mesh = (g, m) => {
    if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(m); if (Math.abs(ball.center.x) - ball.radius > HALF || Math.abs(ball.center.z) - ball.radius > HALF) return; // too far away to be in anybody's way
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      A.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); B.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(m); D.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(m);
      if (Math.min(A.x, B.x, D.x) > HALF || Math.max(A.x, B.x, D.x) < -HALF || Math.min(A.z, B.z, D.z) > HALF || Math.max(A.z, B.z, D.z) < -HALF || Math.min(A.y, B.y, D.y) > 12) continue;
      const s = Math.min(160, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(D), D.distanceTo(A)) / .35)); for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) { const a = u / s, b = v / s, c = 1 - a - b; mark(A.x * c + B.x * a + D.x * b, A.y * c + B.y * a + D.y * b, A.z * c + B.z * a + D.z * b); }
    }
  };
  root.traverse(o => { const mat = [].concat(o.material)[0]; if (!o.isMesh || !o.geometry?.attributes.position || mat.transparent || mat.userData.sway === 1) return; /* grass gives way */ if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); mesh(o.geometry, M.premultiply(o.matrixWorld)); } } else mesh(o.geometry, o.matrixWorld); });
  return { lo, hi };
}
const maps = new Map(); let map = null;
/** Looks at a place once, when it is first played there. */
export function lookAt(name, root) { map = maps.get(name); if (!map) maps.set(name, map = survey(root)); }
/** How much is in the way of something of this width between two heights (0: nothing). */
function full(x, z, r, y0, y1) { if (!map) return 0; let n = 0; for (let j = at(z - r); j <= at(z + r); j++) for (let i = at(x - r); i <= at(x + r); i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = j * N + i; if (map.hi[k] && map.lo[k] < y1 && map.hi[k] > y0) n++; } return n; }
const SIDES = [0]; for (let i = 1; i <= 9; i++) SIDES.push(i * .2, -i * .2);
/** A squatting figure: how far it turns round the marble (radians) so that its body and its arms are free. */
export function squat(x, z, ang, size = 1, was = 0) {
  let best = 0, least = 1e9; for (const d of SIDES) { const a = ang + d, s = -Math.sin(a), c = Math.cos(a); let n = full(x + s * 2.7 * size, z + c * 2.7 * size, .95 * size, LOW, 4.8 * size) * 2; for (let t = .8; t < 2; t += .4) n += full(x + s * t, z + c * t, .2, LOW, 1.5); const v = n * 3 + Math.abs(d) + Math.abs(d - was) * .2; if (v < least) { least = v; best = d; } if (!n && !was && !d) break; } return best;
}
/** The highest thing at a point, 0 when there is only ground. */
function top(x, z) { let h = 0; for (let j = at(z - .15); j <= at(z + .15); j++) for (let i = at(x - .15); i <= at(x + .15); i++) if (i >= 0 && j >= 0 && i < N && j < N && map.lo[j * N + i] < 2.6) h = Math.max(h, map.hi[j * N + i]); return h; }
export const FREE = { turn: 0, bend: 0, back: 4.9 }, eyeHigh = p => 3.15 + p.bend * .7 - (FREE.back - p.back) * .15;
/** Your own eyes and hands. back: how far behind the marble you squat (nearer with a wall in your back), bend: how steeply the arms come down over a low thing, turn: how far you step round the marble, only as much as needed: you aim along the line. */
export function own(x, z, ang, was = FREE) {
  let best = FREE, least = 1e9; if (!map) return best;
  for (const d of [0, .2, -.2, .4, -.4, .6, -.6, .8, -.8]) {
    const a = ang + d, s = -Math.sin(a), c = Math.cos(a); let need = 0, tall = 0, r = .4;
    for (const back of [.7, 1.2, 1.7, 2.2, 2.8, 3.4, 4.1, 4.9]) {
      if (back > 3.4 && Math.abs(d) > .5) break; // from the side the eyes are nearer, or you would see where your own sleeves end
      for (; r < back; r += .3) { const h = top(x + s * r, z + c * r); if (h > 2.3) tall++; else if (h && r < 2.7) need = Math.max(need, Math.atan2(h - .2, r + .35)); }
      if (back > 2.2 && need > .35) break; // arms that come down steeply: the same
      const p = { turn: d, back, bend: Math.min(.8, need) }, H = eyeHigh(p), v = Math.abs(d) * (Math.abs(d) > .6 ? 1.5 : .9) + (FREE.back - back) * .17 + (back < 1 ? .3 : 0) + p.bend * .25 + (d === was.turn ? 0 : .08) + tall * 6 + full(x + s * back, z + c * back, .15, H - .7, H + .5) * 3; if (v < least) { least = v; best = p; }
    }
  } return best;
}
/** A place for watching eyes: as wanted, or nearer to what they look at when something stands in between or around them. */
export function watch(goal, to) {
  const dx = goal.x - to.x, dz = goal.z - to.z, d = Math.hypot(dx, dz); if (d < 1) return; let ok = 1; for (let t = .15; t <= 1.001; t += .05) { const x = to.x + dx * t, z = to.z + dz * t, y = lerp(.8, goal.y, t); if (full(x, z, .5, y - .4, y + .4)) break; ok = t; } if (ok < .999) { const k = clamp(ok - .06, Math.min(1, 2.6 / d), 1); goal.x = to.x + dx * k; goal.z = to.z + dz * k; goal.y += (1 - k) * 1.2; }
}
