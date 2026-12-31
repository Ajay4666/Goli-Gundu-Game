// Hands. One description of the bones and flesh gives your own large hand (with a working flicking finger)
// and the small hands of the other players. A right hand: wrist at 0, fingers along +z, palm down, thumb at +x.
import * as THREE from 'three';
import { buildCreature, furMaterial, cap, ell } from './sdf.js';
import { ahead } from './ahead.js';
import { lerp } from './util.js';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
//           knuckle           lengths of the three bones   thickness  sideways
const F = { i: [[.17, .02, .47], [.25, .16, .12], .064, .09], m: [[.055, .04, .5], [.28, .18, .13], .067, 0], r: [[-.062, .03, .47], [.26, .16, .12], .062, -.08], p: [[-.17, 0, .41], [.19, .12, .1], .053, -.2] };
export const POSE = {
  fist: { i: [1.35, 1.55, 1.1], m: [1.38, 1.55, 1.1], r: [1.4, 1.55, 1.1], p: [1.42, 1.5, 1.1], t: [[.15, -.04, .1], [.25, -.15, .27], [.2, -.27, .42], [.05, -.31, .5]] },
  rest: { i: [.3, .4, .25], m: [.38, .45, .3], r: [.45, .5, .3], p: [.5, .5, .3], t: [[.15, -.03, .1], [.29, -.1, .28], [.33, -.16, .44], [.31, -.2, .57]] },
  hold: { i: [.1, .5, .35], m: [.72, 1.5, .72], r: [.62, .95, .5], p: [.6, .85, .5], t: [[.15, -.04, .1], [.26, -.15, .29], [.19, -.27, .47], [.085, -.345, .6]] }, // the thumb holds the bent middle finger back
  open: { i: [.05, .4, .3], m: [.42, .12, .08], r: [.6, .9, .5], p: [.6, .85, .5], t: [[.15, -.04, .1], [.28, -.13, .29], [.27, -.22, .47], [.22, -.28, .61]] },
};
// The way goli is shot. The right hand stands low on its thumb and its last fingers; its middle finger is bent back like the string of a bow.
// The marble lies on the inside of that fingertip. The left hand pinches both together, its thumb on the nail and its forefinger on
// the marble, and pulls them back. When it opens, the finger springs forward and throws the marble.
// The angles of the left hand come from a search for a grip where thumb, fingertip, marble and forefinger touch and nothing goes through anything else.
const TILT = .5, SIDE = .6, V3 = (...a) => new THREE.Vector3(...a), UPRIGHT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-TILT, 0, -SIDE, 'ZYX')); // the fingers point a little up, and the hand leans over to the side of the other hand
/** Size of a marble beside a hand of size 1: just the size it has on the ground (R in physics.js), so it never changes when it is taken up or shot. */
export const GOLI = .2, SIT = V3(-0.019, -0.246, 0.025); // SIT: its middle, seen from the drawn fingertip
const PROP = (() => { const t = [V3(.15, -.04, .1)], stand = UPRIGHT.clone().invert(); for (const [x, y, z, l] of [[.6, -.35, .7, .24], [.3, -.55, .75, .2], [.05, -.3, .95, .16]]) t.push(V3(x, y, z).setLength(l).applyQuaternion(stand).add(t.at(-1))); return t.map(p => p.toArray()); })();
const LIMP = { i: [.55, .38, .22], r: [1.02, .55, .3], p: [1.3, .5, .3], t: PROP };
/** Bend of the drawn finger: `p` 0 lightly bent back, 1 as far as it goes. */
export const drawn = p => [-1.04, -.24, -.16].map(v => v * lerp(1, 1.36, p));
const SPRUNG = [.34, .32, .18];
POSE.bow = { ...LIMP, m: drawn(0) }; POSE.drawn = { ...LIMP, m: drawn(1) }; POSE.sprung = { ...LIMP, m: SPRUNG };
POSE.pinch = { i: [0.114, 0.835, 0.319], yaw: { i: 0.117 }, m: [.55, .72, .43], r: [.85, .94, .56], p: [.92, 1.11, .66], t: [[0.13, -0.04, 0.1], [0.263, -0.233, 0.211], [0.328, -0.389, 0.319], [0.368, -0.522, 0.397]] };
const GRIP = { at: V3(0.653, -0.186, -0.324), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.181, 1.217, -1.335, 'ZYX')) }; // the left wrist, seen from the drawn fingertip
const PART = { i: [-.5, -.3, -.15], t: .4 }; // how far forefinger and thumb open to let go
{ const P = POSE.pinch, c = Math.cos(PART.t), s = Math.sin(PART.t), [k, ...rest] = P.t; POSE.let = { ...P, i: P.i.map((v, j) => v + PART.i[j]), t: [k, ...rest.map(([x, y, z]) => { y -= k[1]; z -= k[2]; return [x, k[1] + y * c - z * s, k[2] + y * s + z * c]; })] }; }
const AXIS = V3(1, 0, 0);
/** Where both hands and the marble are, over the place of the marble on the ground: x to the left, y up, z the way it will go. `p`: how far it is drawn, K: size of the hands. */
export function bow(p, K) {
  const m = drawn(p), k = F.m[0], tip = V3(...k); let a = 0; F.m[1].forEach((l, j) => { a += m[j]; tip.y -= Math.sin(a) * l; tip.z += Math.cos(a) * l; });
  const right = V3(-.3, .05 - V3(...PROP[3]).applyQuaternion(UPRIGHT).y, -.72), turn = UPRIGHT.clone().multiply(new THREE.Quaternion().setFromAxisAngle(AXIS, a)); tip.applyQuaternion(UPRIGHT).add(right);
  const on = v => v.applyQuaternion(turn).add(tip).multiplyScalar(K);
  return { marble: on(SIT.clone()), left: on(GRIP.at.clone()), leftTurn: turn.clone().multiply(GRIP.turn), right: right.multiplyScalar(K), rightTurn: UPRIGHT };
}

function flesh(pose, S, rig) {
  const P = POSE[pose], dark = mix(S, '#2a0f06', .2), pale = mix(S, '#ffd9bd', .28), nail = mix(S, '#ffe2d4', .5), out = [], joints = {};
  out.push(ell('root', [0, -.005, .27], [.215, .1, .27], S), ell('root', [.05, .012, .44], [.18, .075, .1], S), ell('root', [-.12, -.01, .38], [.1, .075, .12], S), cap('root', [0, 0, -.06], [0, 0, .12], .125, .13, S), ell('root', [.13, -.045, .2], [.1, .085, .17], S), ell('root', [-.02, -.075, .3], [.15, .04, .19], pale));
  for (const [n, [k, len, r, side]] of Object.entries(F)) {
    const yaw = P.yaw?.[n] ?? side; let p = k, a = 0; len.forEach((l, j) => {
      const b = rig === n ? n + (j + 1) : 'root'; a += P[n][j]; const q = [p[0] + Math.sin(yaw) * Math.cos(a) * l, p[1] - Math.sin(a) * l, p[2] + Math.cos(a) * Math.cos(yaw) * l], w = r * (1 - j * .1), up = [0, Math.cos(a), Math.sin(a)]; joints[n + (j + 1)] = p;
      out.push(cap(b, p, q, w, w * .9, S)); out.push(ell(b, [p[0], p[1] + up[1] * w * .42, p[2] + up[2] * w * .42], [w * .82, w * .72, w * .82], j ? dark : S)); // knuckle
      if (j === 2) out.push(ell(b, [lerp(p[0], q[0], .8), lerp(p[1], q[1], .8) + up[1] * w * .62, lerp(p[2], q[2], .8) + up[2] * w * .62], [w * .62, w * .4, w * .75], nail, -a));
      p = q;
    });
  }
  const t = P.t, tb = rig === 'i' ? 't1' : 'root'; joints.t1 = t[0]; out.push(cap(tb, t[0], t[1], .098, .08, S), cap(tb, t[1], t[2], .076, .066, S), cap(tb, t[2], t[3], .066, .054, S));
  { const d = V3(...t[3]).sub(V3(...t[2])).normalize(), o = V3(.5, .8, .2); o.addScaledVector(d, -o.dot(d)).setLength(.036); o.add(V3(...t[2]).lerp(V3(...t[3]), .85)); out.push(ell(tb, o.toArray(), [.04, .035, .055], nail)); }
  return { out, joints };
}
const cache = {};
const smallShape = pose => buildCreature({ size: 1, cell: .044, k: .035, bones: { root: [null, 0, 0, 0] }, prims: flesh(pose, '#ffffff').out });
/** Lists the small hands that are not there yet, see ahead(). */
export const smallHands = () => { for (const p of ['rest', 'pinch', 'let', 'fist', 'bow', 'drawn', 'sprung']) if (!cache[p]) smallShape(p); };
/** A small hand for a player on the court. The shape is shared; the material gives the skin colour. */
export function smallHand(pose, material) {
  cache[pose] ||= (() => { const g = smallShape(pose); let m; g.traverse(o => { if (o.isMesh) m = o.geometry; }); m.deleteAttribute('skinIndex'); m.deleteAttribute('skinWeight'); return m; })();
  const o = new THREE.Mesh(cache[pose], material); o.castShadow = true; return o;
}
export const skinMaterial = S => { const m = furMaterial({ rough: .58, fur: .05, size: 1, skin: 1, glow: '#5a2210' }); m.color.set(S); return m; };

export const handAhead = () => ahead(() => { makeHand(undefined, undefined, true); });
/** Your own two hands. The origin is the ground under the marble, +z the way it will go. `userData.dress` gives them a skin and shirt colour. */
export function makeHand(skin = '#8a5232', cloth = '#c81e5b', only = false) {
  const S = '#c4c4c4', K = 1, g = new THREE.Group(), skins = [], sleeves = [], clothM = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), rest = bow(0, K), WR = V3(0, 0, -.05);
  /** One hand with its arm. `at`, `turn`: how the hand stands at rest; `arm`: points from the wrist to the shoulder; the left hand (`side` 1) is a right one in the mirror. */
  const make = (pose, at, turn, side, rig, arm) => {
    const { out, joints: J } = flesh(pose, S, rig), M = new THREE.Matrix4().compose(at, turn, V3(side > 0 ? -K : K, K, K)), back = M.clone().invert(), elbow = arm.map(p => V3(...p).multiplyScalar(K).add(at)), [b, c, d] = elbow.map(p => p.clone().applyMatrix4(back));
    out.push(cap('arm', WR.toArray(), b.toArray(), .125, .185, S), cap('arm', b.toArray(), c.toArray(), .185, .24, S));
    const h = buildCreature({ size: 1, cell: .031, k: .034, rough: .55, fur: .045, skin: 1, glow: '#5a2210', bones: { root: [null, 0, 0, 0], arm: ['root', ...WR.toArray()], [rig + 1]: ['root', ...J[rig + 1]], [rig + 2]: [rig + 1, ...J[rig + 2]], [rig + 3]: [rig + 2, ...J[rig + 3]], ...(rig === 'i' && { t1: ['root', ...J.t1] }) }, prims: out }), B = {}; if (only) return; h.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) o.frustumCulled = false; if (o.isSkinnedMesh) skins.push(o); });
    const from = b.clone().lerp(c, .9), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.4, .32, from.distanceTo(d), 24, 1, true), clothM); sleeve.position.lerpVectors(from, d, .5).sub(WR); sleeve.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().sub(from).normalize()); sleeve.castShadow = true; sleeve.frustumCulled = false; B.arm.add(sleeve); sleeves.push(sleeve);
    if (side < 0) { const tie = new THREE.Mesh(new THREE.TorusGeometry(.152, .022, 8, 30), new THREE.MeshStandardMaterial({ color: '#b3202a', roughness: .9 })); tie.position.lerpVectors(WR, b, .3).sub(WR); tie.quaternion.setFromUnitVectors(V3(0, 0, 1), b.clone().sub(WR).normalize()); tie.castShadow = true; B.arm.add(tie); }
    const dir = b.clone().sub(WR).normalize(), T = V3(), I = new THREE.Matrix4(); h.scale.set(side > 0 ? -K : K, K, K); g.add(h);
    /** Put the hand somewhere; the elbow stays where it is, so the wrist bends. */
    const put = (at, turn) => { h.position.copy(at); h.quaternion.copy(turn); h.updateMatrix(); T.copy(elbow[0]).applyMatrix4(I.copy(h.matrix).invert()).sub(WR).normalize(); B.arm.quaternion.setFromUnitVectors(dir, T); };
    return { B, put };
  };
  const right = make('bow', rest.right, rest.rightTurn, -1, 'm', [[-.5, .2, -.85], [-1.5, .72, -2.2], [-2.5, 1.3, -3.3]]), left = make('pinch', rest.left, rest.leftTurn, 1, 'i', [[.72, .06, -.7], [2.1, .25, -2], [3.2, .5, -3]]); if (only) return; const base = new THREE.Color(S);
  g.userData.dress = (skin, cloth) => { const c = new THREE.Color(skin); for (const o of skins) o.material.color.setRGB(c.r / base.r, c.g / base.g, c.b / base.b); clothM.color.set(cloth); }; g.userData.dress(skin, cloth);
  const marble = g.userData.marble = V3(); g.userData.goli = GOLI * K; // where the marble is held, and how big it is there
  const turnBy = (h, n, v) => { const y = POSE.pinch.yaw[n] || 0; h.quaternion.setFromAxisAngle(AXIS.set(Math.cos(y), 0, -Math.sin(y)), v); AXIS.set(1, 0, 0); };
  /** `p` 0..1 draws the finger back. `f` 0..1 lets go: the left hand opens and the finger springs; up to 2 both come to rest. */
  g.userData.pull = (p, f = 0) => {
    const o = bow(p, K), m = drawn(p), go = Math.min(1, f), calm = Math.max(0, f - 1), open = Math.min(1, f * 2); ['m1', 'm2', 'm3'].forEach((n, i) => { right.B[n].rotation.x = lerp(m[i], SPRUNG[i] * (1.5 - .5 * calm), go) - POSE.bow.m[i]; });
    ['i1', 'i2', 'i3'].forEach((n, i) => turnBy(left.B[n], 'i', PART.i[i] * open)); left.B.t1.rotation.x = PART.t * open;
    right.put(o.right, o.rightTurn); marble.copy(o.marble); o.left.x += .1 * open + .12 * calm; o.left.y += .03 * open; o.left.z -= .1 * open + .12 * calm; left.put(o.left, o.leftTurn);
  };
  g.userData.pull(0); return g;
}
