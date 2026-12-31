// Faces. The more a marble is damaged, the bigger and redder the eyes of its playerand the redder the head.
// On top of that comes the mood of the moment, which changes all the time and at every hit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth } from './util.js';
// brow: turn (+ angry, - worried) and height; one: one brow up; eye: size; lid: 0 open .. 1 shut, below 0 wide open; dot: small pupils; curl: mouth 1 smile .. -1 down; open, wide: the mouth; teeth: clenched; tongue; pale; steam; shake
const Z = { brow: 0, up: 0, one: 0, eye: 0, odd: 0, lid: 0, dot: 0, curl: .8, open: 0, wide: 1, teeth: 0, tongue: 0, pale: 0, steam: 0, shake: 0 };
export const MOODS = {
  calm: {}, happy: { curl: 1.3, up: .03, wide: 1.1 }, grin: { teeth: 1, curl: 1.2, wide: 1.15, lid: .25, up: .04 }, laugh: { open: 1, curl: 1.5, lid: .8, up: .09, wide: 1.25, shake: .4 }, proud: { one: 1, curl: 1.2, lid: .4, wide: .8 }, cheeky: { tongue: 1, curl: 1.3, one: .6, odd: .2 },
  focus: { brow: .35, lid: .38, tongue: .6, curl: .2, wide: .6, up: -.03 }, think: { one: .8, brow: .1, lid: .2, curl: -.1, wide: .55 }, worried: { brow: -.5, up: .07, curl: -.5, wide: .8, eye: .06 }, scared: { brow: -.7, up: .13, eye: .3, lid: -.5, dot: 1, open: .7, wide: .75, pale: .8, shake: .7 }, shock: { up: .17, eye: .38, lid: -.6, dot: 1, open: 1, wide: .55, curl: 0, pale: .3 },
  hurt: { brow: .45, lid: .92, teeth: 1, curl: -.6, wide: 1.1, up: -.05, shake: .8 }, dizzy: { odd: .45, eye: .1, brow: -.3, tongue: 1, curl: -.3, open: .4, lid: .12, one: .5 }, sulk: { brow: .3, curl: -1.1, lid: .35, wide: .75, up: -.03 }, cry: { brow: -.85, up: .05, curl: -1.4, open: .8, lid: .45, wide: 1.05, shake: .3 },
  angry: { brow: .75, curl: -1, lid: .22, up: -.07, wide: .9, eye: .05 }, furious: { brow: 1, curl: -.8, teeth: 1, wide: 1.2, up: -.09, eye: .16, lid: -.1, steam: 1, shake: .6 },
};
/** What goes through a player's head by itself, from a whole marble to one that is about to break. */
const IDLE = [['calm', 'happy', 'grin', 'think', 'cheeky', 'proud'], ['think', 'worried', 'angry', 'sulk', 'focus'], ['angry', 'worried', 'furious', 'scared', 'sulk'], ['furious', 'scared', 'furious', 'angry', 'shock', 'cry']];
let shared; const std = (color, roughness = .6, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }), KEYS = Object.keys(Z);
/** The white of the eye with red veins, and the frightened one with a tiny pupil. */
function eyes(veins, dot) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), cx = 64, cy = 64; x.fillStyle = veins ? '#ffd9d2' : '#f7f1e8'; x.fillRect(0, 0, 256, 128);
  if (veins) { x.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = i / 17 * 6.283, r = 58; x.strokeStyle = `rgba(${200 + i % 3 * 18},20,14,.8)`; x.lineWidth = 2.4; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); while (r > (i % 2 ? 34 : 27)) { r -= 6; a += Math.sin(i * 7 + r) * .13; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke(); } const g = x.createRadialGradient(cx, cy, 26, cx, cy, 62); g.addColorStop(0, 'rgba(230,30,10,0)'); g.addColorStop(1, 'rgba(225,20,8,.75)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const R = dot ? 13 : 24, g = x.createRadialGradient(cx, cy, 3, cx, cy, R); g.addColorStop(0, '#5a3216'); g.addColorStop(.75, '#3a1d0b'); g.addColorStop(1, '#170a04'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.fillStyle = '#050202'; x.beginPath(); x.arc(cx, cy, R * .5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - R * .33, cy - R * .4, R * .22, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeFace({ put, S, skull, lidM, eyes: E, lids, brows, smile, shades = [], eye = 1, tint = '#ffffff', muzzle, droop = 0, worry = 0, lid = S }) {
  shared ||= { map: [[eyes(0, 0), eyes(0, 1)], [eyes(1, 0), eyes(1, 1)]], ball: new THREE.SphereGeometry(1, 16, 12), dark: std('#3a0c0c', .8), pink: std('#e2606a', .5), white: std('#fffaf0', .35), gap: std('#5a2a22', .8), steam: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false }) };
  if (!shared.gaps) shared.gaps = mergeGeometries([-.72, -.36, 0, .36, .72].map(x => new THREE.BoxGeometry(.04, 1.25 - Math.abs(x) * .65, .12).translate(x, 0, Math.sqrt(1 - x * x * .98) * .93)).concat([-.5, 0, .5].map(x => new THREE.BoxGeometry(.52, .09, .1).rotateY(x * .95).translate(x, 0, Math.sqrt(1 - x * x) * .97))));
  const mat = new THREE.MeshStandardMaterial({ map: shared.map[0][0], roughness: .12 }), add = (g, m, x, y, z) => { const o = put('head', new THREE.Mesh(g, m), x, y, z); o.castShadow = false; o.visible = false; return o; }; for (const o of E) o.material = mat;
  const mouth = add(shared.ball, shared.dark, 0, 6.9, .57), tongue = add(shared.ball, shared.pink, 0, 6.85, .62), row = add(shared.ball, shared.white, 0, 6.92, .565), top = add(shared.ball, shared.white, 0, 6.98, .6), gaps = new THREE.Mesh(shared.gaps, shared.gap); row.add(gaps);
  const puffs = [-1, 1].flatMap(e => [0, .33, .66].map(o => [add(shared.ball, shared.steam, e * .7, 7.3, 0), e, o]));
  if (muzzle) { const [dy, dz, k] = muzzle, jaw = new THREE.Group(), y = yOf(6.92), z = zOf(.6); jaw.scale.setScalar(k); jaw.position.set(0, y * (1 - k) + dy, z * (1 - k) + dz); smile.parent.add(jaw); jaw.add(mouth, tongue, row, top, smile); } // an animal has its mouth further out: [up, forward, size]
  const f = { ...Z }, base = { ...lids[0].position }, my = smile.position.y, homes = shades.map(o => o.position.y); let hurt = 0, h = 0, mood = 'calm', left = 0, idle = 'calm', next = 0, seed = Math.random() * 9, still = false;
  const white = new THREE.Color(tint), drawn = v => new THREE.Color(lid).multiplyScalar(.9).lerp(new THREE.Color('#d01808'), v * .8);
  return {
    /** 0: the marble is whole, 1: it is about to break. */
    rage(v) { hurt = clamp(v); }, /** A feeling for some seconds. */ mood(name, secs = 2) { if (MOODS[name]) { mood = name; left = secs; } }, get now() { return left > 0 ? mood : idle; }, hold(name) { still = !!name; idle = name || idle; },
    /** After the head and the lids have been set for this frame. */
    tick(time, dt, head) {
      h += (hurt - h) * (1 - Math.exp(-5 * dt)); if ((left -= dt) <= 0 && !still && (next -= dt) <= 0) { const l = IDLE[h < .22 ? 0 : h < .48 ? 1 : h < .74 ? 2 : 3]; idle = l[Math.random() * l.length | 0]; next = 1.6 + Math.random() * 2.8; }
      const t = MOODS[left > 0 ? mood : idle], k = 1 - Math.exp(-13 * dt); for (const n of KEYS) f[n] += ((t[n] ?? Z[n]) - f[n]) * k;
      const red = smooth(.12, .95, h) * (1 - f.pale * .5), pulse = 1 + Math.sin(time * 9 + seed) * .035 * smooth(.6, 1, h), size = (1 + h * .52 + f.eye) * pulse, blood = smooth(.3, .8, h);
      skull.material.color.setRGB(lerp(1 + red * 1.5, .82, f.pale * .5), lerp(1 - red * .62, .96, f.pale * .5), lerp(1 - red * .7, 1.12, f.pale * .5)); lidM.color.copy(drawn(red));
      mat.map = shared.map[h > .42 ? 1 : 0][f.dot > .5 ? 1 : 0]; mat.color.setRGB(white.r, white.g * (1 - blood * .28), white.b * (1 - blood * .32));
      E.forEach((o, i) => { const q = Math.min(1.68, size + (i ? 1 : -1) * f.odd * .5) * eye, z = zOf(.52 - (q - 1) * .06); o.scale.setScalar(q); o.position.z += (z - o.position.z); const l = lids[i]; l.scale.setScalar(q); const shut = Math.max(f.lid, droop); if (shut > .02) l.rotation.x = Math.max(l.rotation.x, lerp(-.72, .55, shut)); else if (l.rotation.x < 0) l.rotation.x += f.lid * .5; });
      if (f.dot > .3 || f.shake > .3) for (const o of E) o.rotation.y += Math.sin(time * 31) * .05 * f.shake;
      for (const [b, e, y] of brows) { const w = f.brow - worry + h * .25 * (f.brow > -.1 ? 1 : 0); b.rotation.z = Math.PI / 2 + e * (.1 + w * .55); const dy = Math.min(.085, (w > 0 ? -w * .05 : 0) + Math.min(.1, f.up + (size - 1) * .1) + Math.max(0, w) * (size - 1) * .24 + (e > 0 ? f.one * .07 : -f.one * .02)); b.position.y = y + dy; /* the forehead leans back: a brow that rises goes back with it */ b.position.z = zOf(.585 + (size - 1) * .1 - Math.max(0, dy) * .75); }
      const o1 = smooth(.08, .5, f.open), th = smooth(.3, .7, f.teeth) * (1 - o1), jit = Math.sin(time * 37 + seed) * .006 * f.shake; smile.visible = o1 < .5 && th < .5; smile.scale.set(f.wide, f.curl, 1); smile.position.y = my - (1 - f.curl) * .034; smile.rotation.z = f.one * .12 + jit * 2;
      mouth.visible = o1 > .02; mouth.scale.set(.2 * f.wide * (.6 + .4 * o1), .03 + .155 * f.open, .11); mouth.position.y = -.0 + yOf(6.9 - f.open * .05); top.visible = o1 > .4 && f.curl > .5; top.scale.set(.15 * f.wide, .035, .1); top.position.y = yOf(6.9 - f.open * .05 + .1 * f.open);
      row.visible = th > .02; row.scale.set(.2 * f.wide, .085 * th, .115); row.rotation.z = jit * 3; row.position.y = yOf(6.93) + jit; tongue.visible = f.tongue > .1; tongue.scale.set(.075, .035 + .07 * f.tongue, .06); tongue.position.y = yOf(6.88 - .07 * f.tongue); tongue.position.x = .05 * Math.sin(time * 3 + seed); tongue.position.z = zOf(.63);
      for (const [o, e, off] of puffs) { o.visible = f.steam > .3 && h > .4; if (!o.visible) continue; const u = (time * 1.5 + off + seed) % 1; o.position.set(e * (.68 + u * .55), yOf(7.34 + u * .35), zOf(-.02)); o.scale.setScalar((.05 + u * .17) * Math.sin(u * Math.PI) ** .6 * f.steam); }
      const slip = smooth(.12, .4, h) + f.eye; shades.forEach((o, i) => { o.position.y = homes[i] - Math.min(1, slip) * .27; }); // dark glasses slide down the nose when the eyes behind them get big
      head.rotation.z += Math.sin(time * 33 + seed) * .018 * (f.shake + smooth(.7, 1, h) * .6);
    },
  };
}
const yOf = y => y - 6.62, zOf = z => z - .03; // from the figure to the head bone
