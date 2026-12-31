// The players you see. Skin, clothes and hair are separate surfaces on one skeleton. Feet, knees, elbows and hands are
// solved from where they have to be (on the ground, on a knee, at the marble), so walking, squatting and shooting join up.
import * as THREE from 'three';
import { pose, jolt } from './brawler.js';
import { buildCreature, cap, ell } from './sdf.js';
import { smallHand, smallHands, skinMaterial, bow, GOLI } from './hand.js';
import { ahead } from './ahead.js';
import { damp, dampAng, clamp, lerp, smooth } from './util.js';
import { height, R } from './physics.js';
import { makeFace } from './face.js';
import { wearing } from './fancy.js';
import { FORMS } from './fans.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BONES = { root: [null, 0, 0, 0], pelvis: ['root', 0, 4, 0], spine: ['pelvis', 0, 4.6, 0], chest: ['spine', 0, 5.4, 0], head: ['chest', 0, 6.62, .03], 'arm*': ['chest', .8, 6.05, 0], 'fore*': ['arm*', .98, 4.72, 0], 'hand*': ['fore*', 1.04, 3.45, .06], 'leg*': ['pelvis', .36, 3.95, 0], 'shin*': ['leg*', .4, 2.1, .06], 'foot*': ['shin*', .4, .35, 0] };

function eyeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f7f1e8'; x.fillRect(0, 0, 256, 128); const cx = 64, cy = 64; // u = .25 faces +z
  let g = x.createRadialGradient(cx, cy, 6, cx, cy, 25); g.addColorStop(0, '#5a3216'); g.addColorStop(.75, '#3a1d0b'); g.addColorStop(1, '#170a04'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 25, 25, 0, 0, 7); x.fill(); x.fillStyle = '#050202'; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - 8, cy - 10, 5, 0, 7); x.arc(cx + 9, cy + 8, 2.2, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let eyeMat; const std = (color, rough = .8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...o }), shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

function build(s, G, only) {
  G *= 1.2; // a little coarser than it could be: nobody sees it, and people are the heaviest thing in a fight
  const S = s.skin, dark = shade(S, .78), lip = '#' + new THREE.Color(S).lerp(new THREE.Color('#a8322e'), .45).getHexString(), H = s.hairc || (s.grey ? '#d9d5cc' : '#17100d'), long = s.low === 'veshti' || s.low === 'long', skirt = s.low === 'skirt', form = FORMS[s.form] || {};
  // suits: `arm`, `leg`, `shoe`, `hand`, `neck` have their own colour; `arms` makes the arms thicker; `flat`: a mask without nose, lips and ears
  const A = s.arm || S, W = s.leg || (long && s.shoe) || S, N = s.neck || S, K = s.arms || 1;
  const part = (prims, o) => { const g = buildCreature({ size: 1, k: .1, cell: .076 * G, rough: .6, fur: .05, glow: '#5a2210', crisp: !!s.form, bones: BONES, prims, ...o }); let m; g.traverse(q => { if (q.isSkinnedMesh) m = q; }); return [g, m]; };
  const [g, skin] = part([
    cap('chest', [0, 6.1, -.02], [0, 6.5, 0], .25, .22, N), cap('head', [0, 6.5, 0], [0, 6.95, .04], .22, .24, N), ...(form.skin?.(S) || []),
    cap('arm*', [.88, 5.5, 0], [.98, 4.72, 0], .185 * K, .155 * K, A), cap('fore*', [.98, 4.72, 0], [1.0, 4.3, .02], .16 * K, .165 * K, A), cap('fore*', [1.0, 4.3, .02], [1.04, 3.42, .06], .165 * K, .112 * Math.sqrt(K), A),
    cap('leg*', [.39, 2.85, .03], [.4, 2.1, .06], .25, .205, W), ell('shin*', [.4, 2.08, .14], [.17, .19, .15], W), cap('shin*', [.4, 2.05, .04], [.4, 1.2, -.04], .2, .185, W), cap('shin*', [.4, 1.25, -.04], [.4, .35, 0], .175, .125, W),
    ...(s.shoe ? [ell('foot*', [.4, .2, -.08], [.2, .2, .2], s.shoe), cap('foot*', [.4, .2, .05], [.42, .16, .54], .19, .17, s.shoe), ell('foot*', [.42, .05, .24], [.22, .06, .5], s.sole || s.shoe), cap('shin*', [.4, .72, 0], [.4, .35, 0], .17, .16, s.sock || s.shoe)] : [ell('foot*', [.4, .2, -.08], [.15, .17, .17], s.foot || S), cap('foot*', [.4, .2, .05], [.42, .12, .5], .15, .125, s.foot || S), ...[-.13, -.045, .035, .105].map((x, i) => ell('foot*', [.44 + x, .09, .64 - i * .035], [.052, .06, .095], s.foot || S))]),
  ]);
  const skel = skin.skeleton, B = Object.fromEntries(skel.bones.map(b => [b.name, b])), join = ([, m]) => { m.bind(skel, m.bindMatrix); g.add(m); return m; };
  // a mask with a web: threads that run from the nose around the head, and rings between them that hang a little
  const web = s.web ? '{ float wx=vBind.x, wy=vBind.y-7.25, wz=vBind.z-.05, wr=length(vec2(wx,wy)), wa=atan(wx,wy)*1.9099, wt=atan(wr,wz)*3.1+.22*abs(sin(wa*3.1416)); float wl=min(abs(fract(wa+.5)-.5)*.5236*max(wr,.05),abs(fract(wt)-.5)*.2); diffuseColor.rgb*=1.-.94*(1.-smoothstep(.012,.024,wl)); }' : '';
  // head: skull, jaw, cheeks, nose, lips and ears
  const skull = join(part([
    ell('head', [0, 7.38, .02], [.6, .68, .64], S), ell('head', [0, 7.0, .2], [.4, .36, .4], S), ell('head|', [.25, 7.1, .4], [.2, .18, .17], S), ...(s.flat ? [ell('head', [0, 7.24, .3], [.4, .3, .34], S)] : [cap('head', [0, 7.4, .62], [0, 7.18, .74], .055, .085, S), ell('head|', [.075, 7.14, .67], [.068, .055, .075], S),
    ell('head|', [.6, 7.27, -.02], [.075, .17, .12], S), ell('head|', [.625, 7.27, .01], [.045, .1, .07], dark), ell('head', [0, 6.94, .585], [.12, .034, .055], shade(lip, .85)), ell('head', [0, 6.885, .575], [.11, .042, .055], lip), cap('head|', [.09, 6.915, .575], [.215, 6.985, .5], .032, .022, lip)]), ell('head', [0, 6.74, .46], [.15, .11, .12], S), ell('head|', [.24, 7.52, .52], [.17, .05, .07], S),
    ...(form.skull?.(S) || []), ...(web ? [cap('head', [0, 7.5, -.02], [0, 8.24, -.26], .66, .52, S)] : []),
  ], { cell: .05 * Math.min(G, 1.3), k: web ? .12 : .05, ...(web ? { glsl: web } : {}) }));
  // shirt or blouse
  // patterns and borders are painted per pixel, so they stay sharp
  const rgb = c => { const q = new THREE.Color(c); return `vec3(${[q.r, q.g, q.b].map(n => n.toFixed(4)).join(',')})`; }, on = (c, test) => `diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(c)},${test});`, top = s.shirt, prims = [
    ell('chest', [0, 5.62, 0], [.74, .66, .44], top), ell('spine', [0, 4.85, .02], [.6, .72, .42], top), cap('chest|', [.15, 6.12, -.02], [.72, 6.03, 0], .3, .25, top), cap('chest|', [.12, 6.34, -.05], [.5, 6.12, -.03], .16, .17, top), cap('arm*', [.76, 6.02, 0], [.9, 5.3, 0], .27, .262, top), ell('pelvis', [0, 4.28, 0], [.63, .34, .44], top)];
  if (s.belly) prims.push(ell('spine', [0, 4.78, .2], [.72, .66, .56], top), ell('pelvis', [0, 4.35, .1], [.7, .34, .5], top));
  if (form.shirt) prims.push(...form.shirt(top, S));
  const edging = s.edge || s.trim, pat = (s.print === 'stripe' ? on(s.print2, 'smoothstep(.36,.4,abs(fract(vBind.y*2.6)-.5))') : s.print === 'check' ? on(s.print2, '.75*max(smoothstep(.36,.4,abs(fract(vBind.y*2.7)-.5)),smoothstep(.36,.4,abs(fract(vBind.x*2.7)-.5)))') : '') + (s.web ? on(s.web, 'step(.72-.22*(1.-smoothstep(5.2,5.9,vBind.y)),abs(vBind.x))') : edging ? on(edging, 'max(max(step(vBind.y,4.12),step(.74,abs(vBind.x))*step(vBind.y,5.3)),step(6.3,vBind.y))') : on(shade(top, .6), 'step(abs(abs(vBind.x)-.05),.012)*step(0.,vBind.z)') + on('#f4efe2', 'step(length(vec2(vBind.x,fract(vBind.y*2.2)-.5)/vec2(1.,2.2)),.032)*step(0.,vBind.z)'));
  join(part(prims, { cell: .07 * G, k: .09, rough: .88, fur: .09, glsl: pat }));
  // shorts, skirt or veshti
  const L = s.legs, edge = long ? 1.02 : skirt ? 2.32 : 2.66; join(part([
    ell('pelvis', [0, 3.98, 0], [.66, .44, .48], L), cap('leg*', [.33, 3.9, 0], [.38, long || skirt ? 2.35 : 2.8, .03], .385, skirt ? .43 : long ? .37 : .36, L), ...(long ? [cap('shin*', [.38, 2.2, .04], [.38, .95, 0], .36, .32, L)] : []), ...(skirt ? [cap('leg*', [.1, 3.5, .02], [.12, 2.45, .05], .36, .41, L)] : []), ...(form.legs?.(L) || []),
  ], { cell: .075 * G, k: .1, crisp: !!s.form, rough: .9, fur: .1, glsl: on(s.trim || shade(L, .7), `step(vBind.y,vec3(${edge.toFixed(4)},0.0000,0.0000).x)`) + (long ? on(s.trim, 'step(abs(abs(vBind.x)-.69),.05)') : '') }));
  // hair
  const hair = []; const q = (...a) => hair.push(...a);
  if (form.hair) q(...form.hair(H)); else if (s.hair !== 'bald') q(ell('head', [0, 7.64, -.07], [.645, .5, .66], H), ell('head', [0, 7.36, -.22], [.61, .56, .5], H), ell('head|', [.55, 7.5, .1], [.09, .24, .2], H)); else q(ell('head', [0, 7.22, -.34], [.6, .3, .36], H), ell('head|', [.55, 7.32, -.02], [.1, .2, .2], H));
  if (s.hair === 'short') q(cap('head', [-.35, 7.88, .4], [.3, 7.92, .42], .13, .15, H)); if (s.hair === 'side') q(cap('head', [.3, 7.92, .38], [-.38, 7.76, .46], .17, .11, H), ell('head', [.1, 8.02, .1], [.5, .2, .46], H));
  if (s.hair === 'curly') for (let i = 0; i < 26; i++) { const a = i * 2.4, u = i / 26, r = Math.sqrt(1 - u * u * .8); q(ell('head', [Math.cos(a) * .58 * r, 7.6 + u * .5, Math.sin(a) * .56 * r - .06], [.17, .16, .17], H)); }
  if (s.hair === 'bob') q(ell('head|', [.52, 7.1, -.1], [.17, .5, .32], H), ell('head', [0, 7.05, -.38], [.5, .46, .28], H), cap('head', [-.36, 7.76, .46], [.36, 7.76, .46], .12, .12, H)); if (s.hair === 'long') q(ell('head|', [.5, 7.1, -.12], [.15, .5, .28], H), cap('head', [0, 7.1, -.42], [0, 6.1, -.5], .42, .3, H), cap('head|', [.05, 7.9, .36], [.42, 7.66, .36], .12, .1, H));
  if (s.hair === 'braids') { q(cap('head|', [.04, 7.92, .34], [.44, 7.64, .34], .12, .1, H)); for (let i = 0; i < 6; i++) q(ell('head|', [.6 + Math.sin(i) * .02, 7.0 - i * .2, -.12 + i * .02], [.125 - i * .007, .13, .125 - i * .007], i === 5 ? s.trim : H)); }
  if (s.hair === 'spike') for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i / 15) * .56, x = Math.cos(a) * r, z = Math.sin(a) * r - .04, y = 8.1 - r * r * .9; q(cap('head', [x, y - .1, z], [x * 1.45, y + .3 - r * .2, z * 1.45 + .06], .13, .035, H)); }
  if (s.hair === 'mohawk') for (let i = 0; i < 7; i++) { const a = i / 6 * 2.3 - .35, y = Math.sin(a + .5) * .55, z = Math.cos(a + .5) * .6; q(cap('head', [0, 7.58 + y, z - .04], [0, 7.62 + y * 1.55, z * 1.3 - .04], .15, .07, H)); }
  if (s.hair === 'afro') for (let i = 0; i < 34; i++) { const a = i * 2.4, u = i / 34, r = Math.sqrt(1 - u * u * .85); q(ell('head', [Math.cos(a) * .74 * r, 7.62 + u * .74, Math.sin(a) * .62 * r - .14], [.24, .23, .24], H)); }
  if (s.hair === 'pony') { q(ell('head', [0, 7.86, -.66], [.2, .2, .2], s.trim), cap('head', [0, 7.8, -.8], [0, 6.5, -1], .23, .09, H), cap('head|', [.04, 7.92, .34], [.44, 7.64, .34], .12, .1, H)); }
  if (s.hair === 'puffs') q(ell('head|', [.54, 8.08, -.1], [.3, .29, .29], H), ell('head|', [.42, 7.94, -.08], [.16, .16, .16], s.trim), cap('head|', [.04, 7.92, .34], [.44, 7.64, .34], .12, .1, H));
  if (s.hair === 'turban') { for (let i = 0; i < 4; i++) q(ell('head', [0, 7.76 + i * .13, -.03 - i * .02], [[.74, .75, .66, .46][i], .17, [.75, .75, .66, .46][i]], i % 2 ? shade(s.capc, .82) : s.capc)); q(ell('head', [.12, 8.0, .6], [.16, .2, .12], s.capc)); }
  if (s.hair === 'bun') q(ell('head', [0, 7.5, -.78], [.28, .27, .24], H), cap('head|', [.04, 7.92, .34], [.44, 7.64, .34], .12, .1, H));
  if (hair.length) join(part(hair, { cell: .062 * G, k: .05, rough: .5, fur: web || s.sleek ? .05 : .55, ...(web ? { glsl: web } : {}) }));
  if (only) return; // the surfaces were listed
  // rigid details
  const put = (bone, m, x, y, z) => { const b = BONES[bone.replace(/[LR]$/, '*')], sx = /R$/.test(bone) ? -1 : 1; m.position.set(x - b[1] * sx, y - b[2], z - b[3]); m.castShadow = m.geometry.type === 'SphereGeometry' && m.geometry.parameters.radius > .5; B[bone].add(m); return m; }; // of the small things only a cap throws a shadow
  const smat = skinMaterial(s.hand || S), X = s.ex || .235, hm = std(H, .6), eyes = [], lids = [], brows = [], dark2 = []; let smile;
  eyeMat ||= new THREE.MeshStandardMaterial({ map: eyeTexture(), roughness: .12 }); const eyeG = put.eye ||= new THREE.SphereGeometry(.135, 24, 16), lidG = new THREE.SphereGeometry(.15, 20, 8, 0, Math.PI * 2, 0, Math.PI * .5), lidM = std(shade(S, .9), .6);
  for (const e of [-1, 1]) {
    const o = put('head', new THREE.Mesh(eyeG, eyeMat), e * X, 7.36, .52); o.castShadow = false; eyes.push(o); const l = put('head', new THREE.Mesh(lidG, lidM), e * X, 7.36, .52); l.castShadow = false; lids.push(l);
    const line = new THREE.Mesh(new THREE.TorusGeometry(.151, .013, 6, 20, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI), std('#120806', .6)); line.scale.setScalar(1); l.add(line);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(.032, .22, 4, 8), hm); br.rotation.z = Math.PI / 2 + e * .1; br.rotation.y = e * .35; br.scale.set(s.brow || 1, 1, s.brow || 1); put('head', br, e * (X + .015), 7.6, .6); br.visible = s.brow !== 0; brows.push([br, e, br.position.y]);
    if (s.specs) put('head', new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 8, 28), std('#2a2420', .3)), e * .235, 7.35, .72);
  }
  if (s.specs) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .1, 6), std('#2a2420', .3)); b.rotation.z = Math.PI / 2; put('head', b, 0, 7.38, .74); }
  if (s.shades) { const m = std('#0d0d12', .12); for (const e of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.2, 18, 12), m); o.scale.set(1.05, .82, .3); o.rotation.y = e * .2; dark2.push(put('head', o, e * .235, 7.36, .68)); } const b = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .16, 6), m); b.rotation.z = Math.PI / 2; dark2.push(put('head', b, 0, 7.42, .73)); }
  if (s.beard) for (let i = -3; i < 4; i++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .2 - Math.abs(i) * .02, 4, 8), hm); put('head', m, i * .115, 6.68 + i * i * .035, .5 - i * i * .025); }
  if (s.tash) for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .17, 4, 8), hm); m.rotation.z = Math.PI / 2 - e * .3; put('head', m, e * .11, 7.03, .655); }
  { const C = new THREE.CatmullRomCurve3([[-.225, 7.02, .555], [-.13, 6.935, .615], [0, 6.905, .642], [.13, 6.935, .615], [.225, 7.02, .555]].map(p => new THREE.Vector3(...p))); const m = new THREE.Mesh(put.smile ||= new THREE.TubeGeometry(C, 20, .017, 6).translate(0, -7, 0), std('#4a130f', .7)); put('head', m, 0, 7, 0); m.castShadow = false; smile = m; }
  if (s.girl && s.dot !== false) put('head', new THREE.Mesh(new THREE.SphereGeometry(.036, 10, 8), std('#b3101c', .5)), 0, 7.57, .635); if (s.flower) for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; put('head', new THREE.Mesh(new THREE.SphereGeometry(.085, 8, 6), std('#fffdf4', .7)), Math.cos(a) * .34, 7.5 + Math.sin(a) * .3, -.72); }
  if (s.hair === 'cap') { const m = std(s.capc, .85), dome = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 12, 0, 6.3, 0, 1.45), m); dome.scale.set(.98, .84, 1.02); put('head', dome, 0, 7.6, -.03); const peak = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .05, 24, 1, false, -Math.PI / 2, Math.PI), m); peak.scale.z = 1.05; peak.rotation.x = .14; put('head', peak, 0, 7.66, .48); }
  if (s.band) { const b = new THREE.Mesh(new THREE.TorusGeometry(.635, .055, 8, 32), std(s.band)); b.rotation.x = Math.PI / 2 - .12; put('head', b, 0, 7.72, -.02); }
  wearing(s, BONES, B);
  const hands = {}; for (const [n, m] of [['L', -1], ['R', 1]]) { const h = hands[n] = {}; for (const p of n === 'R' ? ['rest', 'bow', 'drawn', 'sprung', 'fist'] : ['rest', 'pinch', 'let', 'fist']) { const o = smallHand(p, smat); o.scale.set(m, 1, 1); o.visible = p === 'rest'; if (m < 0) { o.material = smat.clone(); o.material.onBeforeCompile = smat.onBeforeCompile; o.material.customProgramCacheKey = smat.customProgramCacheKey; } B['hand' + n].add(o); h[p] = o; } }
  g.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; } }); const mien = makeFace({ put, S, skull, lidM, eyes, lids, brows, smile, shades: dark2, eye: s.eye, tint: s.tint });
  return { g, B, hands, eyes, lids, mien };
}

// ---------- joints ----------
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), a = V(), t = V(), d = V(), p = V(), k = V(), u = V(), l = V(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S1 = V();
/** Bend a two-bone limb so its end is at `target`; `pole` is the side the joint points to. Both in the space of the figure. */
function reach(g, upper, lower, end, target, pole) {
  upper.parent.updateWorldMatrix(true, false); M1.copy(g.matrixWorld).invert().multiply(upper.parent.matrixWorld).invert(); t.copy(target).applyMatrix4(M1); p.copy(pole).transformDirection(M1); a.copy(upper.position);
  const lu = lower.position.length(), ll = end.position.length(); d.copy(t).sub(a); const len = clamp(d.length(), Math.abs(lu - ll) + .08, lu + ll - .01); d.normalize(); p.addScaledVector(d, -p.dot(d)).normalize();
  const c = clamp((lu * lu + len * len - ll * ll) / (2 * lu * len), -1, 1), s = Math.sqrt(1 - c * c); k.copy(d).multiplyScalar(c).addScaledVector(p, s); u.copy(lower.position).normalize(); upper.quaternion.setFromUnitVectors(u, k);
  l.copy(d).multiplyScalar(len).addScaledVector(k, -lu).normalize().applyQuaternion(Q1.copy(upper.quaternion).invert()); u.copy(end.position).normalize(); lower.quaternion.setFromUnitVectors(u, l);
}
/** Turn a hand or foot to a given direction in the space of the figure. */
function face(g, bone, q) { bone.parent.updateWorldMatrix(true, false); M2.copy(g.matrixWorld).invert().multiply(bone.parent.matrixWorld).decompose(S1, Q2, k); bone.quaternion.copy(Q2.invert()).multiply(q); }
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
const HANG = { R: basis([0, 0, 1], [-1, 0, 0], [0, -1, 0]), L: basis([0, 0, -1], [1, 0, 0], [0, -1, 0]) }, DROOP = new THREE.Quaternion().setFromEuler(new THREE.Euler(.75, 0, 0)), FLAT = new THREE.Quaternion(), UPR = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.45, 0, 0));
const AT = V(-.5, 0, 2.55); // where the marble lies when this figure shoots

/** `coarse` above 1 gives a lighter figure, for crowded matches. */
/** Begins with a player beside the page; after that makeKid() has little to do. */
export const kidAhead = (spec, coarse = 1) => ahead(() => { build(spec, coarse, true); smallHands(); });
const HEAD = 1.2; // everybody has a rather big head; damage makes it bigger still
export function makeKid(spec, coarse = 1) {
  const { g, B, hands, eyes, lids, mien } = build(spec, coarse), Z = spec.size || 1, st = { up: 0, aim: 0, joy: 0, sad: 0, y: 0, x: 0, pull: 0, flick: 9, ph: 0, blink: 2, seed: Math.random() * 9, first: true }, to = { x: 0, z: 0, face: null }, foot = V(), pole = V(), T = V(), q = new THREE.Quaternion(); g.scale.setScalar(Z); g.rotation.order = 'YXZ'; let size = HEAD, grow = HEAD, spring = 0; const swell = dt => { spring += ((grow - size) * 260 - spring * 13) * dt; size = clamp(size + spring * dt, .9, 2.4); B.head.scale.setScalar(size); }, body = { g, B, hands, eyes, lids, Z, st, reach, face };
  const egg = { t: 9, g: null }; /** A broken egg on the forehead: it runs down over the face and drops off. */
  const splat = () => { if (!egg.g) { const w = egg.g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#fbf7ea', roughness: .12 }), yolk = new THREE.MeshStandardMaterial({ color: '#ffab12', roughness: .1, emissive: '#5a2c00' }), shell = new THREE.MeshStandardMaterial({ color: '#f3dcc0', roughness: .7, side: THREE.DoubleSide }), ball = new THREE.SphereGeometry(1, 18, 12), put = (m, x, y, z, a, b, c) => { const o = new THREE.Mesh(ball, m); o.position.set(x, y, z); o.scale.set(a, b, c); w.add(o); return o; };
    put(white, 0, 0, 0, .4, .3, .1); put(white, -.26, -.2, -.03, .16, .3, .08); put(white, .22, -.3, -.02, .13, .36, .08); put(white, .36, .08, -.09, .18, .15, .08); put(yolk, .02, .03, .07, .19, .18, .13); egg.drop = put(yolk, .1, -.3, .05, .06, .16, .06); const s = new THREE.Mesh(new THREE.SphereGeometry(.24, 9, 6, 0, 6.3, 0, 1.4), shell); s.position.set(-.12, .5, -.12); s.rotation.z = .35; w.add(s); B.head.add(w); } egg.t = 0; egg.g.visible = true; };
  const runEgg = dt => { if (egg.t > 5) return; egg.t += dt; const k = egg.t / 4.2; if (k >= 1) { egg.t = 9; egg.g.visible = false; return; } const pop = Math.min(1, egg.t * 14), end = 1 - smooth(.85, 1, k); egg.g.scale.set(pop * end, pop * (1 + k * .7) * end, pop * end); egg.g.position.set(0, 1.08 - k * .5, .5 + k * .08); egg.drop.position.y = -.3 - (egg.t * .5) % .5; };
  const calm = () => { if (st.body) { st.body = null; st.yaw = null; g.rotation.x = g.rotation.z = 0; g.scale.setScalar(Z); for (const n of ['handL', 'handR', 'footR']) B[n].scale.setScalar(1); egg.t = 9; egg.g && (egg.g.visible = false); for (const n of ['L', 'R']) for (const h in hands[n]) hands[n][h].visible = h === 'rest'; } st.act = null; };
  return {
    g, spec, rage: mien.rage, mood: mien.mood, get feels() { return mien.now; }, still: mien.hold, /** 0: usual size, 1: swollen to almost twice that. */ head(v, now) { grow = HEAD * (1 + v * .8); if (now) { size = grow; spring = 0; } }, 
    /** Before the fight: 'stand' or 'angry', at a place and facing a way. */
    act(name, x, z, face) { calm(); st.act = name; to.x = x; to.z = z; to.face = face; },
    /** One frame of the fight, see pose() in brawler.js. */
    fight(f, time, dt) { st.act = 'fight'; swell(dt); st.up = 1; to.x = f.x; to.z = f.z; to.face = f.face; const b = st.body; if (b?.slid) { g.position.x += b.slid[0]; g.position.z += b.slid[1]; } pose(body, f, time, dt); if (f.m === 'hurt') mien.mood('hurt', .35); else if (f.fall != null && f.u > .5) mien.mood('dizzy', .5); mien.tick(time, dt, B.head); runEgg(dt); }, splat, squash(k) { if (st.body) st.body.spring.sq[1] -= k; }, hurt(move, from, k) { spring += 3 * k; if (st.body) jolt(st.body, move, from, k); }, get chin() { return (6.35 + size * .55) * Z; }, headAt(v) { return B.head.getWorldPosition(v); }, limbAt(n, v) { return B[n].getWorldPosition(v); },
    cheer() { st.joy = 2; mien.mood('laugh', 2.4); }, sulk() { st.sad = 1.8; mien.mood(Math.random() < .5 ? 'sulk' : 'cry', 2.2); }, flick() { st.flick = 0; }, sit(x, z) { calm(); to.x = x; to.z = z; to.face = null; if (st.first) this.jump(); }, jump() { g.position.set(to.x, height(to.x, to.z), to.z); st.first = false; },
    /** Squat behind a marble: the right hand stands on its thumb with the finger drawn, the left hand pinches the marble to its tip. */
    shootFrom(b, ang, pull) { calm(); const f = Math.PI - ang, s = Math.sin(f) * Z, c = Math.cos(f) * Z; to.x = b.x - (AT.x * c + AT.z * s); to.z = b.z - (-AT.x * s + AT.z * c); to.face = f; st.pull = pull; },
    /** Where the marble is held, in the world; null when it is not in the hands. */
    holds(v) { if (st.act || st.aim * (1 - st.up) < .6) return null; g.updateMatrixWorld(); return g.localToWorld(v.copy(bow(st.pull > .35 ? 1 : 0, 1).marble).add(AT)); },
    /** How big it is there. */
    goli: GOLI, // a tall player holds the same marble as everybody else
    /** Height of the top of the head, for the name. */
    get top() { return g.position.y + (lerp(5.35, 8.6, st.up) + (size - 1) * 1.5) * Z; }, get near() { return Math.hypot(to.x - g.position.x, to.z - g.position.z) < .12 && st.up < .2 && st.aim > .85; },
    tick(time, dt, look) {
      if (st.act === 'fight') return;
      const P = g.position, dx = to.x - P.x, dz = to.z - P.z, far = Math.hypot(dx, dz), act = st.act, walk = !act && far > (to.face != null && st.up < .1 ? .9 : .15), v = Math.min(9.5, 2.5 + far * 3), moved = walk ? Math.min(far, v * dt * smooth(.35, .8, st.up)) : 0; st.flick += dt; st.joy = Math.max(0, st.joy - dt); st.sad = Math.max(0, st.sad - dt);
      if (walk) { P.x += dx / far * moved; P.z += dz / far * moved; st.ph += moved * 1.55; } else { P.x = damp(P.x, to.x, 9, dt); P.z = damp(P.z, to.z, 9, dt); }
      const joy = clamp(st.joy * 2.5) * (walk ? 0 : 1); st.up = damp(st.up, walk || act || joy > .1 ? 1 : 0, walk ? 9 : act ? 14 : 6, dt); st.aim = damp(st.aim, to.face != null && !walk && !act ? 1 : 0, 7, dt);
      const yawTo = walk && far > .5 ? Math.atan2(dx, dz) : to.face ?? Math.atan2(look.x - P.x, look.z - P.z); g.rotation.y = dampAng(g.rotation.y, yawTo, walk ? 9 : 6, dt); const up = st.up, aim = st.aim * (1 - up), breath = Math.sin(time * 1.7 + st.seed), hop = Math.abs(Math.sin(time * 7)) * .9 * joy * up + (act === 'angry' ? Math.abs(Math.sin(time * 11)) * .28 : 0) * up; P.y = height(P.x, P.z) + hop; g.updateMatrixWorld();
      const stride = walk ? up : 0, snap = st.flick < .35 ? Math.sin(st.flick / .35 * Math.PI) : 0, sway = Math.sin(time * .6 + st.seed) * .05 * (1 - up);
      // trunk
      B.pelvis.position.set(sway, lerp(lerp(1.12, 1.02, aim), 3.93 - Math.abs(Math.sin(st.ph)) * .1 * stride, up), lerp(-.42, 0, up)); const lean = lerp(lerp(.5, .86, aim), .05 + stride * .12, up) + breath * .012 + (st.sad ? .12 : 0); B.pelvis.rotation.set(lean * .3, Math.sin(st.ph) * .12 * stride, 0); B.spine.rotation.set(lean * .4, -Math.sin(st.ph) * .1 * stride, 0); B.chest.rotation.set(lean * .3, -Math.sin(st.ph) * .12 * stride + st.y * .22, 0); B.chest.scale.setScalar(1 + breath * .007);
      swell(dt);
      // legs
      for (const [n, e] of [['L', 1], ['R', -1]]) { const w = st.ph + (e > 0 ? 0 : Math.PI), lift = Math.max(0, Math.cos(w)) * .55 * stride; foot.set(e * lerp(.66, .36, up), lift, lerp(aim ? lerp(.3, e > 0 ? .55 : .1, aim) : .3, Math.sin(w) * .95 * stride, up)); T.copy(foot).setY(foot.y + .35); pole.set(e * lerp(.42, .04, up), lerp(.25, 0, up), 1); reach(g, B['leg' + n], B['shin' + n], B['foot' + n], T, pole); q.setFromEuler(E1.set(lift * .7, e * lerp(.35, .06, up), 0)); face(g, B['foot' + n], q); }
      // arms
      const s = joy * up; for (const [n, e] of [['L', 1], ['R', -1]]) {
        const w = st.ph + (e > 0 ? Math.PI : 0), own = aim, bowed = own && bow(st.pull > .35 ? 1 : 0, 1); T.set(e * .72, 2.12, 1.55).lerp(HR.set(e * 1.12, 3.6 + Math.abs(Math.sin(w)) * .12 * stride, Math.sin(w) * .85 * stride + .1), up); if (s) T.lerp(HR.set(e * (1.25 + Math.sin(time * 13) * .15), 7.9, .5), s);
        if (act === 'angry') T.lerp(HR.set(e * 1.3, 5.3 + Math.sin(time * 24 + e) * .35, 1.15), up);
        if (own) { HR.copy(n === 'R' ? bowed.right : bowed.left).add(AT); if (n === 'L') { const go = smooth(0, .12, st.flick) * (1 - smooth(.6, 1, st.flick)); HR.x += go * .24; HR.y += go * .05; HR.z -= go * .26; } T.lerp(HR, own); } pole.set(e * (.7 + own * .5), own ? .15 : -.3, -1 + own * .5); reach(g, B['arm' + n], B['fore' + n], B['hand' + n], T, pole); q.copy(DROOP).slerp(HANG[n], up); if (s) q.slerp(UPR, s); if (own) q.slerp(n === 'R' ? bowed.rightTurn : bowed.leftTurn, own); face(g, B['hand' + n], q);
      }
      const held = aim > .5 ? { R: st.flick < .6 ? 'sprung' : st.pull > .35 ? 'drawn' : 'bow', L: st.flick < .6 ? 'let' : 'pinch' } : { R: 'rest', L: 'rest' }; for (const s of ['R', 'L']) for (const n in hands[s]) hands[s][n].visible = n === held[s];
      // head and eyes follow the marble
      const an = Math.atan2(look.x - P.x, look.z - P.z) - g.rotation.y, want = Math.atan2(Math.sin(an), Math.cos(an)), dist = Math.hypot(look.x - P.x, look.z - P.z), eyeY = lerp(4.1, 7.3, up) * Z, tilt = clamp(Math.atan2(eyeY - .3, Math.max(1.5, dist)), 0, .75); st.y = dampAng(st.y, clamp(walk ? want * .3 : want, -1.15, 1.15), 5, dt); st.x = damp(st.x, st.sad ? .65 : joy ? -.15 : tilt * .8, 6, dt); B.head.rotation.set(st.x - lean, st.y * .78, Math.sin(time * .5 + st.seed) * .03);
      for (const o of eyes) o.rotation.set(clamp(tilt * .3, 0, .25), clamp((want - st.y) * .5, -.4, .4), 0); if ((st.blink -= dt) < -.13) st.blink = 1.6 + Math.random() * 3.4; const shut = st.blink < 0 ? 1 : joy ? .22 : st.sad ? .35 : 0; for (const o of lids) o.rotation.x = lerp(-.72, .55, shut); mien.tick(time, dt, B.head);
    },
  };
}
const E1 = new THREE.Euler(), HR = V();
