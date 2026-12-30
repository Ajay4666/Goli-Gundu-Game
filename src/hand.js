// Hands. One description of the bones and flesh gives your own large hand (with a working flicking finger)
// and the small hands of the other players. A right hand: wrist at 0, fingers along +z, palm down, thumb at +x.
import * as THREE from 'three';
import { buildCreature, furMaterial, cap, ell } from './sdf.js';
import { lerp } from './util.js';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
//           knuckle           lengths of the three bones   thickness  sideways
const F = { i: [[.17, .02, .47], [.25, .16, .12], .064, .09], m: [[.055, .04, .5], [.28, .18, .13], .067, 0], r: [[-.062, .03, .47], [.26, .16, .12], .062, -.08], p: [[-.17, 0, .41], [.19, .12, .1], .053, -.2] };
const POSE = {
  fist: { i: [1.35, 1.55, 1.1], m: [1.38, 1.55, 1.1], r: [1.4, 1.55, 1.1], p: [1.42, 1.5, 1.1], t: [[.15, -.04, .1], [.25, -.15, .27], [.2, -.27, .42], [.05, -.31, .5]] },
  rest: { i: [.3, .4, .25], m: [.38, .45, .3], r: [.45, .5, .3], p: [.5, .5, .3], t: [[.15, -.03, .1], [.29, -.1, .28], [.33, -.16, .44], [.31, -.2, .57]] },
  hold: { i: [.1, .5, .35], m: [.72, 1.5, .72], r: [.62, .95, .5], p: [.6, .85, .5], t: [[.15, -.04, .1], [.26, -.15, .29], [.19, -.27, .47], [.085, -.345, .6]] }, // the thumb holds the bent middle finger back
  open: { i: [.05, .4, .3], m: [.42, .12, .08], r: [.6, .9, .5], p: [.6, .85, .5], t: [[.15, -.04, .1], [.28, -.13, .29], [.27, -.22, .47], [.22, -.28, .61]] },
};
export const GRIP = [.055, -.2, 1.03]; // where the marble sits in front of the held finger

function flesh(pose, S, rig) {
  const P = POSE[pose], dark = mix(S, '#2a0f06', .2), pale = mix(S, '#ffd9bd', .28), nail = mix(S, '#ffe2d4', .5), out = [], joints = {};
  out.push(ell('root', [0, -.005, .27], [.215, .1, .27], S), ell('root', [.05, .012, .44], [.18, .075, .1], S), ell('root', [-.12, -.01, .38], [.1, .075, .12], S), cap('root', [0, 0, -.06], [0, 0, .12], .125, .13, S), ell('root', [.13, -.045, .2], [.1, .085, .17], S), ell('root', [-.02, -.075, .3], [.15, .04, .19], pale));
  for (const [n, [k, len, r, yaw]] of Object.entries(F)) {
    let p = k, a = 0; len.forEach((l, j) => {
      const b = rig && n === 'm' ? 'm' + (j + 1) : 'root'; a += P[n][j]; const q = [p[0] + Math.sin(yaw) * Math.cos(a) * l, p[1] - Math.sin(a) * l, p[2] + Math.cos(a) * Math.cos(yaw) * l], w = r * (1 - j * .1), up = [0, Math.cos(a), Math.sin(a)]; joints[n + (j + 1)] = p;
      out.push(cap(b, p, q, w, w * .9, S)); out.push(ell(b, [p[0], p[1] + up[1] * w * .42, p[2] + up[2] * w * .42], [w * .82, w * .72, w * .82], j ? dark : S)); // knuckle
      if (j === 2) out.push(ell(b, [lerp(p[0], q[0], .8), lerp(p[1], q[1], .8) + up[1] * w * .62, lerp(p[2], q[2], .8) + up[2] * w * .62], [w * .62, w * .4, w * .75], nail, -a));
      p = q;
    });
  }
  const t = P.t; out.push(cap('root', t[0], t[1], .092, .08, S), cap('root', t[1], t[2], .076, .068, S), cap('root', t[2], t[3], .07, .056, S), ell('root', [t[3][0] + .035, t[3][1] + .035, t[3][2] - .01], [.04, .035, .055], nail));
  return { out, joints };
}
const cache = {};
/** A small hand for a player on the court. The shape is shared; the material gives the skin colour. */
export function smallHand(pose, material) {
  cache[pose] ||= (() => { const g = buildCreature({ size: 1, cell: .044, k: .035, bones: { root: [null, 0, 0, 0] }, prims: flesh(pose, '#ffffff').out }); let m; g.traverse(o => { if (o.isMesh) m = o.geometry; }); m.deleteAttribute('skinIndex'); m.deleteAttribute('skinWeight'); return m; })();
  const o = new THREE.Mesh(cache[pose], material); o.castShadow = true; return o;
}
export const skinMaterial = S => { const m = furMaterial({ rough: .58, fur: .05, size: 1, glow: '#5a2210' }); m.color.set(S); return m; };

/** Your own hand. Its origin is the centre of the marble. `userData.dress` gives it a skin and shirt colour. */
export function makeHand(skin = '#8a5232', cloth = '#c81e5b') {
  const S = '#c4c4c4';   const { out, joints: J } = flesh('hold', S, true), thread = '#b3202a';
  out.push(cap('root', [0, 0, -.05], [-.34, .36, -.95], .13, .2, S), cap('root', [-.34, .36, -.95], [-1.25, .95, -2.3], .2, .25, S), ell('root', [-.09, .1, -.22], [.12, .1, .12], S));
  const h = buildCreature({ size: 1, cell: .026, k: .032, rough: .55, fur: .045, glow: '#5a2210', bones: { root: [null, 0, 0, 0], m1: ['root', ...J.m1], m2: ['m1', ...J.m2], m3: ['m2', ...J.m3] }, prims: out });
  const B = {}, g = new THREE.Group(), K = 1.02; h.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) o.frustumCulled = false; }); h.scale.setScalar(K); g.add(h);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(.158, .022, 8, 30), new THREE.MeshStandardMaterial({ color: thread, roughness: .9 })); tie.position.set(-.115, .12, -.33); tie.lookAt(-.34, .36, -.95); tie.castShadow = true; B.root.add(tie);
  const from = new THREE.Vector3(-1.2, .92, -2.22), to = new THREE.Vector3(-2.1, 1.5, -3.5), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.42, .34, from.distanceTo(to), 24, 1, true), new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }));
  sleeve.position.lerpVectors(from, to, .5); sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); sleeve.castShadow = true; sleeve.frustumCulled = false; B.root.add(sleeve);
  const base = new THREE.Color(S); g.userData.dress = (skin, cloth) => { const c = new THREE.Color(skin); h.traverse(o => { if (o.isSkinnedMesh) o.material.color.setRGB(c.r / base.r, c.g / base.g, c.b / base.b); }); sleeve.material.color.set(cloth); }; g.userData.dress(skin, cloth);
  g.userData.pull = p => { // 0..1 bends the finger further back, below 0 it springs open
    const f = Math.max(0, -p), b = Math.max(0, p); B.m1.rotation.x = b * .16 - f * .42; B.m2.rotation.x = b * .14 - f * 1.4; B.m3.rotation.x = b * .1 - f * .62;
    h.position.set(-GRIP[0] * K, -GRIP[1] * K, -GRIP[2] * K - b * .12 + f * .1); h.rotation.x = -b * .05 + f * .06;
  };
  g.userData.pull(0); return g;
}
