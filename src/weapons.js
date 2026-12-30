// Things to fight with: marbles, a stone, a slipper, a coconut and a stick. They lie in the hand, fly through the air and land on the sand.
import * as THREE from 'three';
import { height } from './physics.js';
export const NAMES = { egg: 'Eggs', goli: 'Marbles', stone: 'Stone', slipper: 'Slipper', coconut: 'Coconut', stick: 'Stick' };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
function rough(r, k, seed) { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * 9 / r + seed) * .4 + Math.sin(y * 7 / r + seed * 2) * .4 + Math.sin(z * 8 / r) * .3); p.setXYZ(i, x * n, y * n * .86, z * n); } g.computeVertexNormals(); return g; }
const MAKE = {
  egg() { const g = new THREE.Group(), geo = new THREE.SphereGeometry(.27, 18, 14); for (const [c, x, z] of [['#f6e3c8', 0, 0], ['#fff6e6', .36, .14], ['#e9c9a0', .1, -.36]]) { const m = new THREE.Mesh(geo, std(c, { roughness: .45 })); m.scale.y = 1.3; m.position.set(x, 0, z); g.add(m); } return g; },
  goli() { const g = new THREE.Group(), geo = new THREE.SphereGeometry(.2, 16, 12); [['#d6245f', 0, 0], ['#2f7fd6', .3, .1], ['#39b36b', .12, -.28]].forEach(([c, x, z]) => { const m = new THREE.Mesh(geo, std(c, { roughness: .08, metalness: .1 })); m.position.set(x, 0, z); g.add(m); }); return g; },
  stone() { return new THREE.Mesh(rough(.42, .16, 2), std('#8d8579', { roughness: 1, flatShading: true })); },
  coconut() { const g = new THREE.Group(); g.add(new THREE.Mesh(rough(.6, .05, 5), std('#6d9a3a', { roughness: .55 }))); const cap = new THREE.Mesh(new THREE.ConeGeometry(.24, .2, 8), std('#8a6b3c')); cap.position.y = .53; g.add(cap); return g; },
  slipper() {
    const s = new THREE.Shape(); s.moveTo(-.2, -.55); s.bezierCurveTo(-.32, -.1, -.34, .35, -.18, .55); s.bezierCurveTo(0, .72, .26, .6, .28, .3); s.bezierCurveTo(.3, 0, .2, -.2, .2, -.55); s.bezierCurveTo(.14, -.74, -.14, -.74, -.2, -.55);
    const g = new THREE.Group(), sole = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false }), std('#2467b8')), top = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }), std('#f2eee4')); top.position.z = .12; g.add(sole, top);
    for (const x of [-.24, .24]) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .34, .13), new THREE.Vector3(x * .7, .2, .42), new THREE.Vector3(x, -.12, .13)); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, .045, 6), std('#e0245e'))); } g.scale.setScalar(1.15); return g;
  },
  stick() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 5.2, 8), std('#b98546')); m.position.y = 1.5; g.add(m); for (const y of [-.9, .3, 1.6, 2.9]) { const k = new THREE.Mesh(new THREE.TorusGeometry(.105, .03, 5, 10).rotateX(Math.PI / 2), std('#7a5226')); k.position.y = y; g.add(k); } return g; },
};
export function makeArms(scene) {
  const make = k => { const m = MAKE[k](); m.traverse(o => { o.castShadow = true; }); m.visible = false; scene.add(m); return m; }, held = [0, 1].map(() => Object.fromEntries(Object.keys(MAKE).map(k => [k, make(k)]))), air = Object.fromEntries(['egg', 'goli', 'stone', 'slipper', 'coconut'].map(k => [k, Array.from({ length: k === 'goli' || k === 'egg' ? 4 : 2 }, () => ({ m: make(k), id: -1 }))]));
  for (const { m } of [...air.goli, ...air.egg]) m.children.forEach((c, i) => { c.visible = !i; }); // one marble at a time
  const all = () => [...held.flatMap(h => Object.values(h)), ...Object.values(air).flat().map(a => a.m)];
  return {
    /** What a fighter holds: at `at`, looking along `dir`; swing 0..1 moves the stick, drop 1..0 lets it fall into the hand from above. */
    hold(s, item, at, dir, swing, drop, time) {
      for (const k in held[s]) { const m = held[s][k], on = item?.k === k; m.visible = on; if (!on) continue; m.position.copy(at); m.position.y += drop * drop * 9; m.scale.setScalar(k === 'stick' ? 1.1 : k === 'coconut' ? 1.15 : 1.45); if (k === 'stick') { const a = swing == null ? .5 + Math.sin(time * 3 + s) * .06 : swing < .3 ? .5 - swing / .3 * 1.3 : -.8 + Math.min(1, (swing - .3) / .2) * 2.9; m.rotation.set(0, 0, -dir * (a + drop * 5)); } else m.rotation.set(drop * 7, dir * .5, drop * 5 + (k === 'slipper' ? .5 : 0)); if (k === 'goli' || k === 'egg') m.children.forEach((c, i) => { c.visible = i < item.n; }); }
    },
    /** Things in the air: shots as in duel.js, `from` the height of the two chins. */
    fly(shots, x, z, chins, time, dt) {
      for (const a of Object.values(air).flat()) { if (shots.some(q => q.id === a.id)) continue; if (a.id >= 0 && a.m.visible && air.egg.includes(a)) { a.id = -1; a.m.visible = false; } /* an egg breaks */ if (a.id >= 0 && a.m.visible) { a.id = -1; a.fall = 1.1; a.vy = 2.5; a.vx = -a.way * 2.2; } if (a.fall > 0) { a.fall -= dt; a.vy -= 22 * dt; const p = a.m.position; p.x += a.vx * dt; p.y += a.vy * dt; const g = height(p.x, p.z) + .15; if (p.y < g) { p.y = g; a.vy *= -.3; a.vx *= .7; } else a.m.rotation.z += dt * 6; if (a.fall <= 0) a.m.visible = false; } }
      for (const q of shots) { const l = air[q.k]; if (!l) continue; let a = l.find(a => a.id === q.id); if (!a) { a = l.find(a => a.id < 0 && !(a.fall > 0)) || l[0]; a.id = q.id; a.fall = 0; a.m.visible = true; a.m.scale.setScalar(q.k === 'coconut' ? 1.15 : 1.45); } const w = q.s ? -1 : 1, k = Math.min(1, q.d / 7); a.way = w; a.m.position.set(x + q.x, chins[q.s] * .86 + Math.sin(k * Math.PI) * (q.k === 'coconut' ? 1.1 : .5) - k * .35, z + .15); a.m.rotation.set(0, q.k === 'slipper' ? 0 : time * 5, -w * time * (q.k === 'slipper' ? 16 : 9)); }
    },
    get all() { return [...all()]; }, warm(at) { for (const m of all()) { m.visible = true; m.position.copy(at); } },
    clear() { for (const m of all()) m.visible = false; for (const a of Object.values(air).flat()) { a.id = -1; a.fall = 0; } },
  };
}
