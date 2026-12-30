import './style.css';
import * as THREE from 'three';
import { scatter, R, RING, PITS, height, step, launch, trace, setCourt, setSky, activePits, MAPS, HOLE, METRES, THROW } from './physics.js';
import { makeWeather } from './weather.js';
import { AIR } from './wind.js';
import { sky as newSky, newGame, mine, target, left, forAI, crossed, touched, damage, settle, aimedAt, hunters, COURSE, lineOf, fromHole, SHOT, TEAMS, SIZES, foe, points, verdict, BACK, BONUS, WORST, goalOf } from './rules.js';
import { think } from './ai.js';
import { marble, LOOKS, SUN, SUN0 } from './marble.js';
import { holeGlow } from './glow.js';
import { makeHand } from './hand.js';
import { Sand } from './sand.js';
import { buildWorld } from './world.js';
import { makeKid } from './kids.js';
import { PEOPLE } from './people.js';
import { newDuel, order, tickDuel, brain, LIMIT } from './duel.js';
import { makeArms, NAMES } from './weapons.js';
import { makeShatter } from './shatter.js';
import { makeStage } from './stage.js';
import { makeFx } from './fx.js';
import * as snd from './audio.js';
import { makeLook } from './look.js';
import * as net from './net.js';
import { clamp, damp, dampAng, lerp, sleepy, smooth } from './util.js';
const $ = s => document.querySelector(s), v3 = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- choices kept in this browser ----------
const store = { get() { try { return JSON.parse(localStorage.getItem('goli-gundu')) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem('goli-gundu', JSON.stringify(v)); } catch {} } };
const opt = { map: 'village', size: 0, kind: 'hole', goal: 30, vs: 'ai', n: 2, skill: 0, name: '', sound: true, wins: 0, played: 0, taught: false, ...store.get() }; const save = () => store.set(opt);
if (!Object.hasOwn(MAPS, opt.map)) opt.map = 'village'; if (!SIZES.includes(opt.size)) opt.size = 0;
const whole = (v, n) => Number.isInteger(v) && v >= 0 && v < n; // four people can share this screen, each with a character and a marble of their own
if (!Array.isArray(opt.team) || opt.team.length !== 4 || opt.team.some((t, i, a) => !whole(t?.char, PEOPLE.length) || !whole(t.look, LOOKS.length) || a.some((q, j) => j < i && (q.char === t.char || q.look === t.look)))) opt.team = [0, 1, 2, 3].map(i => ({ char: i, look: i }));
const face = c => `<i class="face" style="--x:${c % 8};--y:${c >> 3}"></i>`, gem = i => { const [k, a, b, t] = LOOKS[i]; return `background:${k === 3 ? `radial-gradient(circle at 30% 30%,${b} 0 15%,#0000 17%),radial-gradient(circle at 70% 42%,${b} 0 14%,#0000 16%),radial-gradient(circle at 42% 74%,${b} 0 15%,#0000 17%),radial-gradient(circle at 82% 82%,${b} 0 12%,#0000 14%),${a}` : k === 1 ? `repeating-linear-gradient(118deg,${a} 0 7px,${b} 7px 12px)` : k === 2 ? `radial-gradient(circle at 38% 34%,${b},${a} 72%)` : `linear-gradient(112deg,${t} 26%,${a} 27% 46%,${b} 47% 60%,${a} 61% 72%,${t} 73%)`}`; };

// ---------- scene ----------
// Soft shadow edges from 4 smoothly mixed samples instead of 17: this is worked out for every pixel of the ground.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/, `$1
  vec2 tx = 2. / shadowMapSize, sf = fract( shadowCoord.xy / tx + .5 ), su = shadowCoord.xy - sf * tx;
  shadow = mix( mix( texture2DCompare( shadowMap, su, shadowCoord.z ), texture2DCompare( shadowMap, su + vec2( tx.x, 0. ), shadowCoord.z ), sf.x ), mix( texture2DCompare( shadowMap, su + vec2( 0., tx.y ), shadowCoord.z ), texture2DCompare( shadowMap, su + tx, shadowCoord.z ), sf.x ), sf.y );
$2`);
const cv = $('#view'), gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
gl.debug.checkShaderErrors = location.hash === '#test'; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .82; const view = makeLook(gl, matchMedia('(pointer: coarse)').matches);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .08, 900), eye = v3(3, 2, 14), look = v3(0, 1, 0); let scaleDown = Math.min(1, Math.sqrt(1.5e6 / (innerWidth * innerHeight || 1)) / Math.min(devicePixelRatio, 1.75)); // a big window starts a little softer and gets sharper when the computer has power to spare
let filmed = false;
/** A fight fills the picture with people and torches: draw it with a few less pixels, and without the shadows of the trees behind, so that it never stutters. */
function film(on) { if (on === filmed) return; filmed = on; world.leaves(!on); resize(); }
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; const pr = Math.min(devicePixelRatio, 1.75) * scaleDown; gl.setPixelRatio(filmed ? Math.min(pr, Math.sqrt(8e5 / (w * h))) : pr); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 50; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let world, stand, sand, kids = [], hand; // kids: the people, by character number, made when they are needed
const meshes = new Map(), line = ribbon(24), rim = ribbon(48), shine = holeGlow(scene); // line: where the marble will go; rim: the white circle round the hole to play for; shine: the light in it
scene.add(line, rim); Object.assign(rim.material, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }); rim.material.color.setScalar(1.7); /* brighter than white: it shines a little by itself */ // from far away the sand must not cut through it
/** A flat strip on the sand with a soft dark edge, so that it can be seen on bright and dark ground. */
function ribbon(n) {
  const g = new THREE.BufferGeometry(), idx = []; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (k * (n + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 12), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array((n + 1) * 16), 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3;
  /** pts: [x, y, z, sideways x, sideways z, half width, strength 0..1] */
  m.userData.draw = pts => { const P = g.attributes.position, C = g.attributes.color; for (let k = 0; k < 2; k++) pts.forEach(([x, y, z, sx, sz, w, v], i) => { const j = (k * (n + 1) + i) * 2, h = k ? w : w * 1.9; P.setXYZ(j, x + sx * h, y + k * .004, z + sz * h); P.setXYZ(j + 1, x - sx * h, y + k * .004, z - sz * h); for (const q of [j, j + 1]) k ? C.setXYZW(q, 1, 1, 1, v) : C.setXYZW(q, .12, .04, .02, v * .4); }); P.needsUpdate = C.needsUpdate = true; };
  return m;
}
const DUST = 160, dust = { p: new Float32Array(DUST * 3).fill(-99), v: Array.from({ length: DUST }, () => [0, 0, 0]), i: 0 }, dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dust.p, 3));
{ const d = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#c98c55', size: .06 })); d.frustumCulled = false; scene.add(d); }
function puff(x, z, vx, vz, n) { n *= 1 - .7 * (G?.sky?.wet || 0); for (let k = 0; k < n; k++) { const i = dust.i = (dust.i + 1) % DUST; dust.p.set([x, height(x, z) + .06, z], i * 3); dust.v[i] = [vx * .25 * Math.random() + (Math.random() - .5) * 1.4, .6 + Math.random() * 1.9, vz * .25 * Math.random() + (Math.random() - .5) * 1.4]; } }

// ---------- impact: flying chips, a flash ring, a jolt and a moment of slow motion ----------
const CHIPS = 70, chips = Array.from({ length: CHIPS }, () => ({ t: 0, p: v3(0, 0, 0), v: v3(0, 0, 0), r: v3(0, 0, 0), s: 1 })), chipMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.1), new THREE.MeshStandardMaterial({ roughness: .1, transparent: true, opacity: .92 }), CHIPS), wave = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, depthWrite: false })); let chipI = 0, slow = 0, jolt = 0, waveT = 9;
chipMesh.frustumCulled = false; for (let i = 0; i < CHIPS; i++) { chipMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); chipMesh.setColorAt(i, new THREE.Color('#fff')); } wave.visible = false; scene.add(chipMesh, wave);
function impact(x, y, z, power, look, n) { // power 0..1
  const col = [LOOKS[look][1], LOOKS[look][2], '#ffffff'].map(c => new THREE.Color(c));
  for (let k = 0; k < n; k++) { const i = chipI = (chipI + 1) % CHIPS, c = chips[i], a = Math.random() * 6.283, q = 1.5 + Math.random() * 7 * power; c.t = .9 + Math.random() * .6; c.p.set(x, y, z); c.v.set(Math.cos(a) * q, 2 + Math.random() * 6 * power, Math.sin(a) * q); c.r.set(Math.random() * 9, Math.random() * 9, 0); c.a = 0; c.lie = false; c.s = .35 + Math.random() * (n > 20 ? 1.3 : .6); chipMesh.setColorAt(i, col[k % 3]); }
  chipMesh.instanceColor.needsUpdate = true; wave.position.set(x, height(x, z) + .06, z); wave.userData.k = .8 + power * 2.6; waveT = 0; if (!calm) { slow = Math.max(slow, power * .5); jolt = Math.max(jolt, power); } puff(x, z, 0, 0, 8 + power * 30 | 0);
}
const fx = makeFx(scene), arms = makeArms(scene), shards = makeShatter(scene), BP = v3(0, 0, 0);
/** The marble bursts: big pieces of glass, small splinters among them, and sand thrown up. Seen slowly and from close by. */
function burst(ball, dx, dz, v) {
  const x = ball.x, z = ball.z, y = height(x, z) + R + (ball.h || 0), col = [LOOKS[ball.look][3], '#dfeaea', '#f4fbff'].map(c => new THREE.Color(c)); shards.burst(BP.set(x, y, z), ball.look, dx, dz, v);
  for (let k = 0; k < 44; k++) { const i = chipI = (chipI + 1) % CHIPS, c = chips[i], a = Math.random() * 6.283, q = .8 + Math.random() * 3.6; c.t = 5 + Math.random() * 4; c.a = 0; c.lie = false; c.p.set(x + Math.cos(a) * .1, y, z + Math.sin(a) * .1); c.v.set(Math.cos(a) * q + dx * 2.4, .8 + Math.random() * 3.8, Math.sin(a) * q + dz * 2.4); c.r.set(Math.random() * 9, Math.random() * 9, 0); c.s = .06 + Math.random() ** 2 * .26; chipMesh.setColorAt(i, col[k % 3]); }
  chipMesh.instanceColor.needsUpdate = true; if (!calm) { slow = 1.5; jolt = .55; } puff(x, z, dx * 5, dz * 5, 26);
}
const CM = new THREE.Matrix4(), CE = new THREE.Euler(), CS = v3(1, 1, 1);
function effects(dt) {
  fx.tick(dt, cam);
  shards.tick(dt);
  waveT += dt; wave.visible = waveT < .45; if (wave.visible) { const k = waveT / .45; wave.scale.setScalar(.2 + wave.userData.k * (1 - (1 - k) ** 2)); wave.material.opacity = (1 - k) * .9; }
  let live = false; chips.forEach((c, i) => { if (c.t <= 0) return; live = true; c.t -= dt; c.v.y -= 17 * dt; c.p.addScaledVector(c.v, dt); const g = height(c.p.x, c.p.z) + .04; if (c.p.y < g) { c.p.y = g; c.lie = Math.abs(c.v.y) < 1; c.v.y *= -.35; c.v.x *= .6; c.v.z *= .6; } if (!c.lie) c.a += dt; const s = c.s * clamp(c.t * 3); chipMesh.setMatrixAt(i, CM.compose(c.p, Q.setFromEuler(CE.set(c.r.x + c.a * 9, c.r.y + c.a * 7, 0)), CS.setScalar(s))); }); if (live) chipMesh.instanceMatrix.needsUpdate = true;
}
let sky, told = 'sun'; const dips = new Set(), RAINY = location.hash === '#rain', airNow = newSky(RAINY ? 'rain' : 'sun', .5); // the air of the title picture; with #rain behind the address a match on this computer starts in the rain
const NEWS = { cloud: ['Clouds', 'Maybe it will rain'], drizzle: ['Light rain', 'A little water runs into the hole'], rain: ['Rain!', 'Water fills the hole and slows the marbles in it'], storm: ['Thunderstorm!', 'Strong wind, and much water in the hole'], clear: ['The rain is over', 'The sand dries slowly'] };
/** Says it once when the weather has changed, and never on top of other news. */
function news() { const k = G?.sky?.k; if (!k || k === told || mode === 'fight' || brawl || $('#toast').classList.contains('on')) return; told = k; if (NEWS[k]) toast(...NEWS[k]); }
/** Two teams, or 0 when everybody plays alone. Four friends on one screen can play 2 v 2. */
const teamSize = () => opt.vs === 'pals' ? (opt.size === 2 ? 2 : 0) : opt.size, count = () => teamSize() ? teamSize() * 2 : +opt.n;
function court(kind, map = 'village') { // smooth the sand, then draw the lines in it with a finger
  const was = world.place; world.show(map); snd.place(map); sand.tint(map); stand.dress(map); sky.settle(G?.sky || airNow, []); if (was && was !== world.place) gl.compile(scene, cam);
  setCourt(kind, map, G?.sky); sky.settle(G?.sky || airNow, activePits()); dips.clear(); const L = lineOf(kind); sand.clear(); sand.shape(); const wob = i => 1 + Math.sin(i * 1.7) * .006;
  if (kind === 'ring') for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, b = (i + 1) / 72 * 6.2832; sand.press(Math.cos(a) * RING * wob(i), Math.sin(a) * RING * wob(i), Math.cos(b) * RING * wob(i + 1), Math.sin(b) * RING * wob(i + 1), .1, .09); }
  sand.press(-5.7, L + .35, 5.8, L + .3, .1, .09);
  for (let i = 0; i < 9; i++) { const a = 1.9 + i * .52, x = Math.cos(a) * 11.5, z = Math.sin(a) * 9.5, s = i % 2 * .5, t = a + 1.57; sand.press(x + s, z, x + s + Math.cos(t) * .7, z + Math.sin(t) * .7, .32, .035); for (let k = 0; k < 4; k++) { const q = (k - 1.5) * .17; sand.press(x + s + Math.cos(t) * 1.15 - Math.sin(t) * q, z + Math.sin(t) * 1.15 + Math.cos(t) * q, x + s + Math.cos(t) * 1.2 - Math.sin(t) * q, z + Math.sin(t) * 1.2 + Math.cos(t) * q, .085, .03); } }
}
// ---------- the small stones on the court ----------
const STONES = 64, SHADES = { amazon: ['#7c7a6e', '#8f8a78', '#65705a', '#a08b70'], village: ['#8d7a68', '#a08f7c', '#6f6257', '#b09a80'], beach: ['#fff4e4', '#e9b49c', '#d9c3e0', '#cbb89c'], school: ['#8c8a86', '#a39d92', '#77716a', '#b3a48c'], tea: ['#8a7667', '#a5917c', '#6b5d54', '#b7a084'] };
const stoneMesh = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * 3.1 + y * 2) + .1 * Math.sin(z * 4.3 - x * 1.7) + .05 * Math.sin(y * 9 + z * 7); p.setXYZ(i, x * k, y * k * .82, z * k); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#fff' }), STONES); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color('#fff')); scene.add(m); return m; })();
let titleStones = [], laid = null, laidAt = ''; const SM = new THREE.Matrix4(), SQ = new THREE.Quaternion(), SE = new THREE.Euler(), SP = new THREE.Vector3(), SS = new THREE.Vector3(), SC = new THREE.Color();
function layStones() {
  const list = G ? G.stones || [] : titleStones, fresh = list !== laid || laidAt !== world.place; if (!fresh && !list.some(s => s.length > 3 || s.was)) return; laid = list; laidAt = world.place; stoneMesh.count = Math.min(STONES, list.length);
  list.slice(0, STONES).forEach((s, i) => { s.was = s.length > 3; const [x, z, r] = s; SE.set(z / r, i * 1.7, -x / r); SQ.setFromEuler(SE); SM.compose(SP.set(x, height(x, z) + r * .62 + (s[5] || 0), z), SQ, SS.set(r * (1 + i % 3 * .1), r, r)); stoneMesh.setMatrixAt(i, SM); if (fresh) { const k = SHADES[world.place] || SHADES.village; stoneMesh.setColorAt(i, SC.set(k[i % k.length])); } });
  stoneMesh.instanceMatrix.needsUpdate = true; if (fresh) stoneMesh.instanceColor.needsUpdate = true;
}
/** Trees and grass between your eyes and the marble step aside. */
function clear() {
  const b = G && !paused && /^(aim|think|roll|rest)$/.test(mode) && brawl?.step !== 'go' ? mine(G) : null; if (!b) return world.cut(null); cam.updateMatrixWorld(); SP.set(b.x, height(b.x, b.z) + R + (b.h || 0), b.z).applyMatrix4(cam.matrixWorldInverse); world.cut(SP, mode === 'aim' ? 2.3 : 1.7);
}
function sync(list) {
  const ids = new Set(list.map(b => b.id)); for (const [id, m] of meshes) if (!ids.has(id)) { scene.remove(m, m.userData.glow); m.material.dispose(); m.userData.glow.material.dispose(); meshes.delete(id); }
  for (const b of list) { if (!meshes.has(b.id)) { const m = marble(LOOKS[b.look]); m.quaternion.random(); scene.add(m, m.userData.glow); meshes.set(b.id, m); } pose(b); }
}
const Q = new THREE.Quaternion(), AX = v3(0, 0, 0);
function pose(b, dx = 0, dz = 0) {
  const m = meshes.get(b.id), y = height(b.x, b.z), d = Math.hypot(dx, dz); m.position.set(b.x, y + R - .015 + (b.h || 0), b.z); m.scale.setScalar(1); if (d > 1e-6) m.quaternion.premultiply(Q.setFromAxisAngle(AX.set(dz / d, 0, -dx / d), d / R));
  if (lift && lift.id === b.id) { const q = clamp(lift.t / lift.T); m.position.x += lift.v.x * (1 - q); m.position.z += lift.v.z * (1 - q); m.position.y += lift.v.y * (1 - q * q); m.scale.setScalar(lerp(lift.k, 1, q)); if (q >= 1) lift = null; }
  under(m);
}
let lift = null, inHand = null, grab = 0; const HELD = v3(0, 0, 0); // lift: the marble has just left the fingers, higher than the ground; inHand: the marble somebody holds now
/** The marble goes from the ground into the hands, in a moment; `at` is where they hold it, null puts it back. */
function take(b, at, dt, r = R) {
  if (inHand && (!at || inHand !== b)) { if (meshes.has(inHand.id) && !lift) pose(inHand); inHand = null; grab = 0; } if (!at || !meshes.has(b.id)) return;
  inHand = b; grab = Math.min(1, grab + dt * 5); const m = meshes.get(b.id); m.position.set(b.x, height(b.x, b.z) + R - .015, b.z).lerp(at, smooth(0, 1, grab)); m.scale.setScalar(lerp(1, r / R, smooth(0, 1, grab))); under(m);
}
/** The light that falls through the glass, on the side away from the sun. */
function under(m) { const g = m.userData.glow, k = R / SUN.y, gx = m.position.x - SUN.x * k, gz = m.position.z - SUN.z * k; g.position.set(gx, height(gx, gz) + .015, gz); g.scale.setScalar(m.scale.x); g.rotation.y = SUN0 - Math.atan2(SUN.z, SUN.x); }

// ---------- the match ----------
let G = null, mode = 'load', ang = 0, pow = 0, wait = 0, plan = null, el = 0, acc = 0, flick = 9, lastRoll = null, shots = 0, held = 0; // mode: load | title | aim | think | roll | rest | over
const cur = () => G.players[G.turn], isAI = () => room ? G.turn !== me : cur().ai; // true when somebody else, computer or online friend, is shooting
let watchFront = false, room = null, me = 0, seq = 0, waited = 0; const shotsIn = [], seen = { a: 0, p: 0, e: 0, on: false }, vs = () => room ? 'net' : opt.vs, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LOTS = 'The order is random. 20 seconds for each throw.';
let tLeft = 0, theirs = { seq: -1, left: 0 }; // seconds left for me, seconds left for the one I am watching
const opening = () => G.phase === 'throw', own = () => vs() === 'pals' ? G.turn : room ? me : 0;
/** The 20 seconds are over: a shot already pulled back goes off, otherwise the computer shoots. */
function late() {
  drag = null; charge = 0; if (pow <= .05) { const s = think(forAI(G), 1); ang = s.a; pow = s.p; el = s.e || 0; toast('Time is up!', 'The computer shot for you', 'hit'); } shoot(); if (mode === 'aim') tLeft = 2;
}
function timer(gone) {
  theirs.left -= gone; if (mode === 'aim' && (!paused || room)) { const was = Math.ceil(tLeft); tLeft -= gone; if (Math.ceil(tLeft) < was && was <= 6 && tLeft > 0) snd.tick(); if (tLeft <= 0) late(); }
  const e = $('#time'), l = mode === 'aim' ? tLeft : mode === 'think' && room && theirs.seq === seq ? theirs.left : 0; e.hidden = l <= 0; if (l <= 0) return;
  const n = String(Math.min(SHOT, Math.ceil(l))), c = mode !== 'aim' ? 'wait' : l <= 5 ? 'low' : ''; if (e.textContent !== n) { e.textContent = n; e.style.setProperty('--t', Math.min(100, (n - 1) / (SHOT - 1) * 100) + '%'); } if (e.className !== c) e.className = c;
}
function begin() {
  if (opt.vs === 'net') return;
  snd.start(); snd.mute(!opt.sound); const n = count(), size = teamSize(), pals = opt.vs === 'pals', team = pals ? opt.team.slice(0, n) : [opt.team[0], ...foes().slice(0, n - 1)];
  const players = team.map((t, i) => ({ ...t, ai: !pals && i > 0, ...(size ? { team: pals ? i % 2 : i < size ? 0 : 1 } : {}), name: !pals && !i ? 'You' : (pals && t.name) || PEOPLE[t.char].name }));
  players.forEach((p, i) => { if (players.some((q, j) => j < i && q.name === p.name)) p.name += ' ' + (i + 1); });
  G = newGame(opt.kind, players, +opt.goal, opt.map); if (RAINY) Object.assign(G.sky = newSky('rain', 1), { wet: 1, water: .3 }); people(); shots = 0; open(); if (!opt.taught) help(); else if (size && !pals) myTeam(); else opt.kind === 'hole' ? toast(cur().name === 'You' ? 'You throw first!' : `${cur().name} throws first`, LOTS, 'go', 2600) : opt.kind === 'ring' ? toast('Break the ring!', 'Knock marbles out and keep them', 'go', 2400) : toast('Go!', 'Roll into the first pit', 'go', 2400);
}
/** Says whose side you are on. */
const myTeam = () => { const t = G.players[own()].team, l = G.players.filter((p, i) => p.team === t && i !== own()).map(p => p.name); toast(`${TEAMS[t]} team!`, l.length ? `You play with ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' : ''}${l.at(-1)}` : '', 'go', 3400); };
function open() { settled = prize = null; court(G.kind, G.map); sync(G.balls); G.players.forEach((_, i) => wear(i)); $('#title').hidden = $('#card').hidden = true; $('#hud').hidden = false; $('#bRoom').hidden = !room; $('#bRoom').textContent = room ? `Room ${room.code}` : ''; turn(); }
/** A turn starts with the aim at the target, but only 85 to 100 % right, different every time: 85 % is 9 degrees to one side. The player does the rest. */
const astray = () => Math.random() * .15 * 1.047 * (Math.random() < .5 ? -1 : 1);
function turn() {
  endFight(); reborn = null; pow = 0; plan = null; if (G.pend != null) { if (!room) { verdict(G, null); if (G.over) return over(); } else { mode = 'wait'; seats(viewer()); hand.visible = line.visible = false; $('#pad').hidden = true; draw(); $('#hint').textContent = 'A fight is going on. The match goes on after it.'; return; } }
  const b = mine(G), t = G.kind === 'hole' ? (G.stage === 'hit' ? rival(b) : HOLE) : G.kind === 'pits' ? PITS[target(G)] : nearest(b); ang = Math.atan2(t.x - b.x, -(t.z - b.z)) + astray(); /* nobody starts with a perfect aim */
  el = lob() ? THROW * (.85 + Math.random() * .3) : 0; seats(b);
  hand.visible = false; { const p = PEOPLE[cur().char]; hand.userData.dress(p.skin, p.shirt); } hand.userData.pull(0); mode = isAI() ? 'think' : 'aim'; wait = isAI() ? .9 : 0; tLeft = SHOT; if (room && mode === 'aim') net.send({ t: 'ready', seq }); draw(); hint(); remember();
}
const rival = b => G.balls.filter(q => q !== b && (q.p < 0 || foe(G, q.p, b.p))).reduce((p, q) => Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(p.x - b.x, p.z - b.z) ? q : p), lob = () => G.stage === 'throw';
// Only the person who is shooting is on the court, and only when you are watching them. While you aim, nobody is in the way: the marbles carry the names.
function seats(b) {
  const who = viewer() !== b ? cur().char : -1; kids.forEach((k, i) => { k.g.visible = i === who; });
  if (who >= 0) { const k = kids[who]; k.rage(fury(G.turn)); k.head(fury(G.turn) * .6, true); k.shootFrom(b, ang, 0); k.jump(); k.mood(fury(G.turn) > .6 ? 'furious' : 'think', 1.4); }
}
const fury = i => 1 - G.players[i].life / 100; // the more a marble is damaged, the redder and angrier its player
/** Whose eyes we look through: yours against the children, otherwise the player whose turn it is. */
const viewer = () => (vs() === 'ai' && mine(G, 0)) || (room && mine(G, me)) || mine(G);
function nearest(b) { const c = G.balls.filter(q => q.p < 0); if (Math.hypot(b.x, b.z) > RING + 1.5 || !c.length) return { x: 0, z: 0 }; return c.reduce((p, q) => Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(p.x - b.x, p.z - b.z) ? q : p); }
function shoot() {
  if (room && !isAI() && !shotsIn.length) { if (!net.send({ t: 'shoot', a: ang, p: pow, e: el, seq })) { cancel(); return toast('No connection', 'Trying to reach the server', 'hit'); } } waited = 0;
  setSky(G.sky); const b = mine(G); aimedAt(G, ang); launch(b, ang, pow, el, lob()); b.rest = false; if (inHand === b && meshes.has(b.id)) { const p = meshes.get(b.id).position; const up = p.y - height(b.x, b.z) - R + .015; lift = { id: b.id, t: 0, T: Math.sqrt(2 * Math.max(.1, up) / 21), k: meshes.get(b.id).scale.x, v: v3(p.x - b.x, up, p.z - b.z) }; /* it falls as every thing falls */ } inHand = null; grab = 0; if (isAI()) { kids[cur().char]?.flick(); kids[cur().char]?.mood('focus', .8); } else jolt = calm ? 0 : pow * .25; mode = 'roll'; acc = 0; flick = 0; lastRoll = null; shots++; snd.flick(pow); puff(b.x, b.z, b.vx, b.vz, 10 + pow * 26); line.visible = false; $('#pad').hidden = true; $('#hint').textContent = '';
}
function rolled(dt) {
  if (lift) lift.t += dt; acc = Math.min(acc + dt, .06); let busy = true, top = 0; for (const b of G.balls) { b.px = b.x; b.pz = b.z; }
  while (acc >= 1 / 120 && busy) {
    acc -= 1 / 120; busy = step(G.balls, 1 / 120, (a, b, v, c) => { snd.clack(v); if (v > 2) puff((a.x + b.x) / 2, (a.z + b.z) / 2, 0, 0, 4); const first = touched(G, a, b), hit = damage(G, a, b, v, c); if (hit) struck(hit, a, b, v); else if (first && G.kind === 'pits') toast('Hit!', `${whose(G.struck)} marble. Extra shot.`, 'hit'); else if (v > 6) impact((a.x + b.x) / 2, height(a.x, a.z) + R, (a.z + b.z) / 2, clamp((v - 4) / 16), b.look, 5); }, G.stones, touch3);
    for (const b of crossed(G)) { snd.good(); pop(b, '+1'); draw(); }
  }
  for (const [id, m] of meshes) if (!G.balls.some(b => b.id === id)) m.visible = m.userData.glow.visible = false;
  G.balls.forEach(b => { const x = b.px, z = b.pz, dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d < 1e-5) return; pose(b, dx, dz); if (b.h > 0) { b.flew = true; return; } if (b.flew) { b.flew = false; puff(b.x, b.z, b.vx, b.vz, 14); sand.press(b.x, b.z, b.x, b.z, .24, .06); return; } top = Math.max(top, Math.hypot(b.vx, b.vz)); sand.press(x, z, b.x, b.z, .115, .034); for (const p of activePits()) if (!b.sunk && Math.hypot(b.x - p.x, b.z - p.z) < .4 && Math.hypot(b.vx, b.vz) < 1.6) { b.sunk = true; if (!(G.sky?.water > .12)) snd.pot(); } });
  if (G.sky?.water > .12) for (const b of G.balls) { const p = activePits().find(p => Math.hypot(b.x - p.x, b.z - p.z) < (p.r || .66) * .75), v = Math.hypot(b.vx, b.vz); if (!p) dips.delete(b.id); else if (!dips.has(b.id) && !(b.h > 0)) { dips.add(b.id); if (v > .5) { sky.splash(b.x, b.z, v); snd.splash(v); } } }
  snd.roll(top); if (!busy) { snd.roll(0); mode = 'rest'; wait = brawl ? Math.max(.55, 3.4 - brawl.t) : .55; }
}
/** A marble comes down on the sand, or strikes a stone or a tree. */
function touch3(kind, b, v, s) {
  if (kind === 'land') { if (v > .9) snd.sand(v); return; } if (kind === 'solid') { snd.wood(v); if (v > 2) puff(b.x, b.z, b.vx, b.vz, 5); return; }
  snd.stone(v, s[2]); if (v > 1.5) puff(s[0], s[1], s[3] || 0, s[4] || 0, Math.min(9, 2 + v * .6 | 0)); if (v > 9 && s[2] > .09) jolt = Math.max(jolt, calm ? 0 : .12);
}
const whose = i => G.players[i].name === 'You' ? 'Your' : G.players[i].name + "'s";
function struck({ who, d, centre = 1, broken, ball }, a, b, v) {
  const part = d / WORST, full = centre > .94, p = clamp(part * 1.1, .12, 1), hitter = ball === a ? b : a, dx = ball.x - hitter.x, dz = ball.z - hitter.z, l = Math.hypot(dx, dz) || 1; if (broken) burst(ball, dx / l, dz / l, v); else { impact((a.x + b.x) / 2, height(ball.x, ball.z) + R + (ball.h || 0), (a.z + b.z) / 2, p, ball.look, 6 + p * 14 | 0); snd.smash(p); } if (!broken) pop(ball, `-${d}`, 'dmg'); wear(who); draw();
  if (broken) { snd.shatter(); toast('Shattered!', `-${d}. ${whose(who)} marble is broken`, "hit", 2600); } else toast(full && part >= .8 ? 'Perfect hit!' : full && part >= .3 ? 'Centre hit!' : part >= .6 ? 'Smash!' : part < .12 ? 'Light touch' : centre < .65 ? 'Side hit' : 'Hit!', who === own() ? `Your marble loses ${d} life` : `${whose(who)} marble loses ${d} life`, 'hit', 1700);
  kids[cur().char]?.mood(broken || part >= .8 ? 'laugh' : part >= .4 ? 'grin' : 'cheeky', 3); if (kids[G.players[who].char]?.g.visible) kids[G.players[who].char].mood('shock', 2); ouch = { who, t: performance.now() };
  if (broken) brawl = { a: hunters(G, who)[0]?.who ?? G.turn, last: G.turn, b: who, x: 0, z: 0, t: 0, step: 'due', spot: [ball.x, ball.z, dx / l, dz / l] };
}
let ouch = null;
const wear = i => { const b = mine(G, i), m = b && meshes.get(b.id); if (m) m.material.uniforms.hurt.value = 1 - G.players[i].life / 100; };

// ---------- a marble is broken: its player may start a short, silly fight (the winner gets life for the marble, and a broken marble comes back) ----------
let brawl = null, settled = null, prize = null, ruleIn = null, reborn = null; const SIGN_NAMES = ['Flying kick', 'Whirlwind', 'Rocket punch', 'Double palm']; const stars = new THREE.Group(); {
  const sh = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin(i * .6283) * (i % 2 ? .13 : .32), Math.cos(i * .6283) * (i % 2 ? .13 : .32)))), sg = new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }), sm = new THREE.MeshStandardMaterial({ color: '#ffd034', emissive: '#7a5200', roughness: .5 });
  for (let i = 0; i < 10; i++) stars.add(new THREE.Mesh(sg, sm)); stars.visible = false; scene.add(stars);
}
let ruling = null; // online: what the server last said about the fight
const human = i => room ? i === me : !G.players[i].ai, others = () => G.players.map((_, i) => i).filter(i => i !== brawl.b), nameOf = i => G.players[i].name;
function askFight() { // the player of the broken marble asks for a fight with whoever went for it most; the others vote
  brawl.a = shotsIn[0]?.foe ?? brawl.a; { const l = MAPS[G.map || 'village'].arena; [brawl.x, brawl.z, brawl.at] = l[(room ? shotsIn[0]?.seq ?? seq + 1 : shots) % l.length]; } brawl.who = hunters(G, brawl.b); const { a, b } = brawl; person(G.players[a].char); person(G.players[b].char); mode = 'fight'; Object.assign(brawl, { step: 'ask', t: 0, votes: G.players.map(() => null), A: kids[G.players[a].char], B: kids[G.players[b].char], seq: shotsIn[0]?.seq ?? seq + 1 }); kids.forEach(k => { k.g.visible = k === brawl.A || k === brawl.B; }); crowd();
  brawl.A.rage(fury(a) * .5); brawl.B.rage(1); brawl.A.head(fury(a) * .3, true); brawl.B.head(.3, true); duelIn.length = 0; brawl.A.act('stand', brawl.x - 3.2, brawl.z, .6); brawl.B.act('angry', brawl.x + 3.2, brawl.z, -.6); brawl.A.jump(); brawl.B.jump(); $('#toast').classList.remove('on'); hand.visible = false; $('#steps').hidden = true; $('#hint').textContent = ''; $('#brawl').hidden = false; ruled(); panel();
}
/** The other players stand behind the circle and watch. */
function crowd() { const f = brawl, all = others().filter(i => i !== f.a), n = all.length; film(true); stand.open(f.x, f.z); f.fans = all; f.crowd = all.map((p, i) => { person(G.players[p].char); const k = kids[G.players[p].char], a = (i - (n - 1) / 2) * Math.min(.36, 2 / n) + (n === 1 ? .3 : 0), x = f.x + Math.sin(a) * 10.4, z = f.z - Math.cos(a) * 10.4; k.g.visible = true; k.rage(0); k.head(0, true); k.act('stand', x, z, -a); k.jump(); return k; }); }
function panel() {
  const { a, b, step, votes } = brawl, many = n => n === 1 ? '1 hit' : `${n} hits`, you = nameOf(b) === 'You', foe = nameOf(a) === 'You' ? 'you' : nameOf(a), here = !room && vs() === 'pals', yes = votes.filter(v => v === true).length, no = votes.filter(v => v === false).length, voter = others().find(i => human(i) && votes[i] == null), goer = `${nameOf(a)} targeted it the most.`, gain = here || !human(b) ? '' : ` Win, and your marble comes back with ${BACK} life.`; let t, y = '', n = ''; brawl.voter = voter;
  if (step === 'ask') { if (human(b)) { t = here ? `${nameOf(b)}, your marble is broken! ${goer} Ask to fight ${foe}?` : `Your marble is broken! ${goer} Ask to fight ${foe}?${gain}`; y = 'Ask for a fight'; n = 'No fight'; } else t = `${nameOf(b)}'s marble is broken. ${goer} Will they ask for a fight?`; }
  else if (step === 'vote') { if (voter != null) { t = `${here ? nameOf(voter) + ', vote: ' : ''}${you ? 'You want' : nameOf(b) + ' wants'} to fight ${foe}!`; y = 'Fight!'; n = 'No fight'; } else t = you ? 'The others are voting on your fight' : 'Waiting for the other votes'; }
  else if (step === 'result') t = `${yes} for, ${no} against: ${brawl.go ? 'fight!' : 'no fight'}`; else { t = ''; n = mySides().length ? '' : 'Skip'; if (n) t = `${nameOf(b)} against ${foe}`; }
  $('#brawl').classList.toggle('go', step === 'go'); $('#brawl').hidden = !t; $('#bT').textContent = t; $('#fYes').textContent = y; $('#fYes').hidden = !y; $('#fNo').textContent = n; $('#fNo').hidden = !n; $('#votes').hidden = step === 'go'; $('#votes').innerHTML = step === 'ask' ? brawl.who.slice(0, 5).map(h => `<li class="${h.who === a ? 'yes' : ''}">${face(G.players[h.who].char)}<span>${esc(nameOf(h.who))}</span><b>${h.hits ? `${many(h.hits)}, -${h.life}` : `aimed ${h.aims}`}</b></li>`).join('') : others().map(i => `<li class="${votes[i] == null ? '' : votes[i] ? 'yes' : 'no'}">${face(G.players[i].char)}<span>${esc(nameOf(i))}</span><b>${votes[i] == null ? '...' : votes[i] ? 'Fight' : 'No'}</b></li>`).join('');
}
function decide(go) { brawl.step = 'result'; brawl.go = go; brawl.t = 0; panel(); if (go) snd.good(); else snd.pot(); }
function wish(v) { // a button was pressed
  const f = brawl; if (!f) return; if (f.step === 'go') return skip(); if (f.step === 'ask' && human(f.b)) { if (room) { net.send({ t: 'fight', yes: v, seq: f.seq }); $('#fYes').hidden = $('#fNo').hidden = true; } else if (v) { f.step = 'vote'; f.t = 0; panel(); } else endFight(); }
  else if (f.step === 'vote' && f.voter != null) { f.votes[f.voter] = v; if (room) net.send({ t: 'fight', yes: v, seq: f.seq }); panel(); }
}
/** Not watching to the end: the computer fighters finish it at once, so that somebody still wins. */
function skip() { const f = brawl, D = f.D; if (!room && D) { for (let i = 0; i < 4000 && !D.over; i++) { brain(D, 0, 1 / 30, .4); brain(D, 1, 1 / 30, .4); tickDuel(D, 1 / 30); } won(D); } endFight(); }
const won = D => { prize = D.lose === 2 || D.lose == null ? null : D.lose ? brawl.a : brawl.b; };
function ruled() { const f = brawl, m = ruling; if (!f?.votes || !m || m.seq !== f.seq || /result|go/.test(f.step)) return; const mine = f.votes[me]; f.votes = m.votes.map((v, i) => i === me && v == null ? mine : v); if (m.done) { if (f.step === 'ask') return endFight(); return decide(m.go); } if (f.step === 'ask') { f.step = 'vote'; f.t = 0; } panel(); }
function fighting(dt) {
  const f = brawl, { A, B, x, z } = f, was = f.t; f.t += dt; const at = s => was < s && f.t >= s, q = f.t; if (room && shotsIn.length > 2) return endFight();
  if (f.step === 'ask') { if (room ? q > 40 : human(f.b) ? q > 12 : q > 1.6 && Math.random() > .85) return endFight(); if (!room && !human(f.b) && q > 1.6) { f.step = 'vote'; f.t = 0; panel(); } return; }
  if (f.step === 'vote') { if (room) { if (q > 40) endFight(); return; } others().forEach((i, n) => { if (!human(i) && f.votes[i] == null && q > .9 + n * .6) { f.votes[i] = Math.random() < (G.teams && !foe(G, i, f.b) ? .9 : .65); snd.pot(); panel(); } }); if (q > 15 || others().every(i => f.votes[i] != null)) decide(f.votes.filter(v => v === true).length > f.votes.filter(v => v === false).length); return; }
  if (f.step === 'result') { if (q > 1.7) { if (!f.go) return endFight(); f.step = 'go'; f.t = 0; f.D = newDuel(2, [f.a, f.b].map(p => G.players[p].char)); f.giftT = -9; arms.clear(); f.low = [null, null]; f.held = [{}, {}]; f.by = ['jab', 'jab']; f.from = [1, 1]; f.stop = 0; f.zoom = 0; f.said = {}; panel(); gloves(); } return; }
  const D = f.D, evs = []; if (room) { tickDuel(D, dt, true); while (duelIn.length) { const m = duelIn.shift(); if (m.stop) return endFight(); if (m.seq !== f.seq) continue; Object.assign(D, m.D); evs.push(...m.ev); } if (!D.over) for (const s of mySides()) steer(s, true); if (!D.over && q > LIMIT + 8) return endFight(); }
  else { for (const s of [0, 1]) if (!human(s ? f.b : f.a)) brain(D, s, dt, .02 + opt.skill * .3); evs.push(...tickDuel(D, dt)); }
  if (!f.rung && D.t > -.35 && !f.off) { f.off = true; $('#versus').classList.add('off'); } if (!f.rung && D.t >= 0) { f.rung = true; toast('Fight!', '', 'hit', 700); snd.gong(); snd.crowd(.8); }
  if (D.t > 0 && f.end == null) { const left = LIMIT - D.t, once = (k, ...a) => { if (!f.said[k]) { f.said[k] = true; toast(...a); } }; snd.drums(dt, clamp(1 - (left - 6) / 14)); if (left < 10) once('ten', 'Last 10 seconds!', '', 'hit', 1100); if (Math.random() < dt * .8) { const k = f.crowd[Math.random() * f.crowd.length | 0]; k?.cheer(); } for (const s of mySides()) if (D.pw[s] >= 100) { if (!f.said['s' + s]) { f.said['s' + s] = true; shout(s, 'Super ready!'); snd.good(); } } else f.said['s' + s] = false; }
  f.stop = Math.max(0, f.stop - dt); f.zoom = Math.max(0, f.zoom - dt * 3.2);
  for (const e of evs) {
    if (e.k === 'gift') { f.giftT = q; const mineS = mySides(); toast('Weapons!', mineS.length === 1 ? `You got: ${NAMES[e.kinds[mineS[0]]]}` : `${NAMES[e.kinds[0]]} and ${NAMES[e.kinds[1]]}`, 'go', 1700); snd.good(); snd.crowd(.7); continue; }
    if (e.k === 'throw') { snd.whoosh(1); continue; }
    if (e.k === 'over') { won({ lose: e.lose }); const n = nameOf(e.lose ? f.a : f.b); f.end = q; f.lose = e.lose; f.crowd.forEach(k => k.cheer()); [0, 1].forEach(s => { if (e.lose !== s && e.lose !== 2) return f.low[s] = null; const l = f.low[s]; if (!l || q - l.from > 1.3) f.low[s] = { kind: D.fall[s], from: q }; }); toast(e.ko ? 'Knock-out!' : 'Time is up!', e.lose === 2 ? 'Nobody wins' : `${n} ${n === 'You' ? 'win' : 'wins'} the fight${prize == null ? '' : G.players[prize].out ? `. The marble comes back with ${BACK} life!` : `. +${BONUS} life for the marble!`}`, 'good', 3600); snd.gong(); snd.crowd(1.2); if (e.ko) { snd.thump(1); { const h = $('#duel'); h.classList.remove('rush'); void h.offsetWidth; h.classList.add('rush'); } if (!calm) { slow = 1.25; jolt = .8; } } continue; }
    const s = e.s, foe = e.k === 'air' || e.k === 'miss' ? null : 1 - s, K = s ? B : A; if (foe == null) { snd.whoosh(1); if (e.k === 'miss') { (s ? A : B).headAt(HP); bam(HP, WORDS.miss, 'soft'); } continue; }
    if (e.k === 'parry') { (s ? A : B).hurt('hook', D.arm[foe] ? -1 : 1, .8); f.by[foe] = 'jab'; K.limbAt('handL', HP); fx.hit(HP, 2.2, '#9fe0ff'); bam(HP, WORDS.parry, 'big', s ? 1 : -1); shout(s, 'Parry! Hit now!'); snd.stop(); snd.gong(); f.stop = Math.max(f.stop, .12); if (!calm) slow = Math.max(slow, .22); continue; }
    const heavy = e.arm ? e.arm !== 'goli' : e.m !== 'jab', from = D.arm[foe] ? -1 : 1, foot = /kick|dive/.test(e.m) || (e.m === 'super' && D.sig[foe] < 2), F = s ? A : B; if (e.arm || e.m === 'stick') K.limbAt('chest', HP); else F.limbAt(foot ? 'footR' : D.arm[foe] ? 'handR' : 'handL', HP); if (e.k === 'block') { K.hurt(e.m, from, heavy ? .5 : .2); snd.stop(); fx.hit(HP, heavy ? 1.1 : .7, '#8fd0ff'); if (heavy) bam(HP, WORDS.block, 'soft'); f.stop = Math.max(f.stop, .04); continue; }
    if (e.m === 'grab' && !f.said.grab) { f.said.grab = true; shout(foe, 'Block broken!'); } if (heavy && G.teams) f.crowd.forEach((k, i) => { if (!foe2(f.fans[i], s ? f.a : f.b)) k.cheer(); });
    const top = e.k === 'down', big = e.m === 'super'; f.by[s] = e.m; f.from[s] = from; if (top) { f.low[s] = { kind: D.fall[s], from: q }; f.crowd.forEach(k => k.cheer()); } K.hurt(e.m, from, heavy ? 1.6 : 1); fx.hit(HP, big ? 3.4 : top ? 2.6 : heavy ? 1.9 : 1, big ? '#ffd034' : heavy ? '#ff7a2c' : '#ffc46b'); spray(HP, s ? 1 : -1, heavy ? 12 : 4); if (heavy) puff(x + D.x[s], z, s ? 3 : -3, 0, 14); snd.thump(heavy ? 1 : .6); if (heavy) snd.crowd(top ? 1 : .45);
    if (heavy || Math.random() < .4) bam(HP, WORDS[e.arm || e.m], big ? 'huge' : heavy ? 'big' : '', s ? 1 : -1); if (e.row > 2) shout(foe, `${e.row} hits!`);
    f.stop = Math.max(f.stop, big ? .16 : top ? .13 : heavy ? .085 : .035); f.zoom = Math.max(f.zoom, big ? 1.5 : top ? 1.1 : heavy ? .6 : .15); if (!calm) { jolt = Math.max(jolt, big ? 1 : top ? .8 : heavy ? .6 : .25); if (big) shout(foe, `${SIGN_NAMES[D.sig[foe]]}!`); if (big || top) slow = Math.max(slow, big ? .4 : .2); if (big) { const h = $('#duel'); h.classList.remove('rush'); void h.offsetWidth; h.classList.add('rush'); } }
  }
  [A, B].forEach((K, s) => { const m = D.m[s], harm = 1 - D.hp[s] / 100, dir = s ? -1 : 1, lost = f.end != null && (f.lose === s || f.lose === 2), won = f.end != null && !lost; if (f.end == null) { if (m !== 'down') f.low[s] = null; else f.low[s] ||= { kind: D.fall[s], from: q - D.mt[s] }; } const l = f.low[s], u = l ? (q - l.from) * 1.3 : 0, hold = f.stop > 0 ? .05 : 1, shake = f.stop > 0 && m === 'hurt' ? Math.sin(time * 160) * .07 : 0;
    K.head(.1 + harm * .5); K.rage(won ? 0 : clamp(.25 + harm * .75)); if (l && !l.hit && u > [.62, 1.22, 1.32, 1.5, .42, 1.5, 1.55, .5, .55, .84][l.kind]) { l.hit = true; snd.land(); K.limbAt('chest', HP); bam(HP, WORDS.fall, 'big', dir); fx.hit(HP, 1.6, '#ffb070'); puff(K.g.position.x - dir * 2, z, -dir * 3, 0, 34); if (!calm) jolt = Math.max(jolt, .5); } if (l && l.kind > 6 && l.kind < 9 && u > .4 && u < 1.4 && Math.random() < dt * 30) puff(K.g.position.x, K.g.position.z, (Math.random() - .5) * 4, 2, 5); // dust where a body rolls
    K.fight({ sig: D.sig?.[s] ?? 0, x: x + D.x[s] + shake, z, by: f.by[s], from: f.from[s], face: won ? dir * .45 : dir * 1.42, m: l || won || m === 'down' ? null : m, go: D.roll[s] * dir, k: m ? clamp(D.mt[s] / D.long[s]) : 0, arm: D.arm[s], guard: D.guard[s], gap: D.x[1] - D.x[0], chin: (s ? A : B).chin, fall: l ? l.kind : null, u, rise: l && !lost ? clamp((D.mt[s] - 1.3) / .95) : 0, end: won && q > f.end + .5, style: D.fall[s], tired: 1 - D.sp[s] / 100 }, calm ? 0 : time, dt * hold); { const h = D.item?.[s], free = !l && !won && f.end == null; K.limbAt('handR', HP); HP.y += .12; arms.hold(s, h && free ? h : m === 'stick' && free ? { k: 'stick' } : null, HP, dir, m === 'stick' ? D.mt[s] / D.long[s] : null, clamp(1 - (q - f.giftT) / .55), time); } const hits = /jab|hook|upper|kick|super|dive|grab/.test(m) && !l && D.mt[s] > D.long[s] * .18 && D.mt[s] < D.long[s] * .68; fx.trail(s, hits && !f.stop ? K.limbAt(/kick|dive/.test(m) || (m === 'super' && D.sig[s] < 2) ? 'footR' : D.arm[s] ? 'handR' : 'handL', HP) : null, m === 'super' ? '#ffd034' : m === 'jab' ? '#ffdca8' : '#ff8a3c'); });
  arms.fly(f.end == null ? D.shots || [] : [], x, z, [A.chin, B.chin], time, dt * (f.stop > 0 ? .05 : 1));
  stars.visible = f.end != null && q > f.end + 1.7; if (stars.visible) stars.children.forEach((m, i) => { const s = i < 5 ? 0 : 1, a = time * 3.4 + i * 1.2566; m.visible = !!f.low[s]; if (!m.visible) return; (s ? B : A).headAt(HP); m.position.set(HP.x + Math.cos(a) * 1.25, HP.y + 1.25 + Math.sin(a * 2) * .12, HP.z + Math.sin(a) * 1.25); m.rotation.y = a; });
  bars(); if (f.end != null) { $('#pads').hidden = true; if (q > f.end + 4.6) endFight(); }
}
const foe2 = (a, b) => foe(G, a, b), HP = v3(0, 0, 0), SWEAT = new THREE.Color('#e9f6ff');
const WORDS = { jab: ['Tup!', 'Tak!', 'டப்!', 'Pat!'], hook: ['Dishum!', 'டிஷும்!', 'பளார்!', 'Palaar!'], upper: ['Dhoom!', 'டமால்!', 'Boom!'], kick: ['Kabaal!', 'படார்!', 'Padaar!'], dive: ['Paarra!', 'பாய்ச்சல்!', 'Whaaam!'], grab: ['தூக்கு!', 'Thookku!', 'Podu!'], parry: ['Parry!', 'தடுத்தாச்சு!'], stick: ['சிலம்பம்!', 'Silambam!', 'Patteer!'], goli: ['Tik!', 'டிக்!', 'Tok!'], stone: ['கல்லு!', 'Thud!', 'Nangu!'], slipper: ['செருப்பு!', 'Pattaak!', 'Sappu!'], coconut: ['தேங்காய்!', 'Doink!', 'Thengaai!'], super: ['சூப்பர்!', 'Massu!', 'Dhool!'], fall: ['தொபுக்கடீர்!', 'Thud!', 'Aiyo!'], miss: ['Miss!', 'Escape!'], block: ['Block!', 'Tight!'] }; let lastWord = '';
const shout = (s, t) => { const c = $('#row' + s); c.textContent = t; c.className = 'row'; void c.offsetWidth; c.classList.add('on'); };
/** A comic word that bursts out where the blow lands. */
function bam(p, list, cls, side = Math.random() < .5 ? -1 : 1) { let w; do w = list[Math.random() * list.length | 0]; while (w === lastWord && list.length > 1); lastWord = w; proj.copy(p).project(cam); if (proj.z > 1) return; const box = $('#bams'), e = document.createElement('b'), i = document.createElement('span'); while (box.children.length > 3) box.firstChild.remove(); i.textContent = w; e.append(i); e.className = cls; const W = innerWidth, off = cls === 'soft' || !cls ? .08 : .17; e.style.left = clamp((proj.x + 1) / 2 * W + side * W * off, W * (cls === 'huge' ? .3 : .2), W * (cls === 'huge' ? .7 : .8)) + 'px'; e.style.top = clamp((1 - proj.y) / 2 * innerHeight - 70 - Math.random() * 50, 190, innerHeight - 190) + 'px'; e.style.setProperty('--a', (Math.random() * 26 - 13) + 'deg'); box.append(e); setTimeout(() => e.remove(), 900); }
function spray(p, dir, n) { for (let k = 0; k < n; k++) { const i = chipI = (chipI + 1) % CHIPS, c = chips[i]; c.t = .45 + Math.random() * .3; c.a = 0; c.lie = false; c.p.copy(p); c.v.set(dir * (2 + Math.random() * 5), 1 + Math.random() * 3.5, (Math.random() - .5) * 5); c.s = .16 + Math.random() * .3; chipMesh.setColorAt(i, SWEAT); } chipMesh.instanceColor.needsUpdate = true; }
// ---------- fight controls: walk and block while held, everything else once per press ----------
const duelIn = [], KEYS = [{ KeyA: 'left', KeyD: 'right', KeyS: 'guard', KeyW: 'duck', KeyF: 'jab', KeyG: 'hook', KeyR: 'upper', KeyT: 'kick', KeyE: 'super', KeyQ: 'use' }, { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'guard', ArrowUp: 'duck', KeyK: 'jab', KeyL: 'hook', KeyI: 'upper', KeyO: 'kick', KeyP: 'super', KeyU: 'use' }];
const BUTTONS = [['left', '←', 'Walk left'], ['right', '→', 'Walk right'], ['guard', 'Block'], ['duck', 'Duck'], ['jab', 'Punch'], ['hook', 'Hook'], ['upper', 'Upper'], ['kick', 'Kick'], ['super', 'Super'], ['use', 'Throw']], HOLD = /left|right|guard/, SIGN = { ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓', ArrowUp: '↑' }, mySides = () => !brawl ? [] : [brawl.a, brawl.b].map((p, s) => human(p) ? s : -1).filter(s => s >= 0);
const tell = (s, move, v) => { if (room) net.send({ t: 'punch', move, v, seq: brawl.seq }); return order(brawl.D, s, move, v); }, fightOn = s => brawl?.step === 'go' && !paused && brawl.end == null && mySides().includes(s);
function steer(s, quiet) { const h = brawl.held[s], v = (h.right ? 1 : 0) - (h.left ? 1 : 0), g = !!h.guard, D = brawl.D; if (quiet) { D.dir[s] = v; D.guard[s] = g; return; } if (h.v !== v) { h.v = v; tell(s, 'walk', v); } if (!!h.g !== g) { h.g = g; tell(s, 'guard', g); } }
function press(s, what, on = true) { if (on ? !fightOn(s) : brawl?.step !== 'go') return; if (HOLD.test(what)) { brawl.held[s][what] = on; steer(s); } else if (on && tell(s, what)) snd.whoosh(what === 'jab' ? .5 : .9); }
function dropAll() { if (brawl?.step === 'go') for (const s of mySides()) { Object.assign(brawl.held[s], { left: false, right: false, guard: false }); steer(s); } fingers.clear(); } const fingers = new Map();
function gloves() { // the bars above, and buttons for each person who fights on this screen
  const sides = mySides(), two = sides.length > 1, f = brawl; $('#hud').classList.add('fighting'); $('#duel').hidden = false; $('#pads').hidden = !sides.length; $('#pads').className = two ? 'two' : '';
  const bar = (p, s) => `<li data-s="${s}">${face(G.players[p].char)}<b>${esc(nameOf(p))}</b><u><i></i></u><u class="sp"><i></i></u><u class="pw"><i></i></u><em id="row${s}" class="row"></em></li>`; $('#bams').textContent = ''; $('#bars').innerHTML = bar(f.a, 0) + `<li id="left" role="timer">${LIMIT}</li>` + bar(f.b, 1);
  const card2 = (p, s) => { const t = G.players[p].team; return `<div class="side s${s}${t == null ? '' : ' t' + t}">${face(G.players[p].char)}<b>${esc(nameOf(p))}</b></div>`; }; $('#versus').className = ''; $('#versus').innerHTML = `${card2(f.a, 0)}<i>VS</i>${card2(f.b, 1)}<p><b>${f.at}</b>${sides.length ? `<span>Run in and Kick: flying knee. Hook against a long Block: throw. Block at the last moment: parry. Two times weapons will drop: use them!</span>` : ''}</p>`; $('#versus').hidden = false;
  $('#pads').innerHTML = sides.map(s => `<div role="group" aria-label="${esc(nameOf(s ? f.b : f.a))}">${two ? `<b>${esc(nameOf(s ? f.b : f.a))}</b>` : ''}${BUTTONS.map(([m, t, l]) => { const c = Object.entries(KEYS[two ? s : 0]).find(k => k[1] === m)[0]; return `<button data-s="${s}" data-m="${m}"${l ? ` aria-label="${l}"` : ''}>${t}${touch ? '' : `<span>${SIGN[c] || c.slice(3)}</span>`}</button>`; }).join('')}</div>`).join('');
}
function bars() { const D = brawl.D, t = String(Math.ceil(clamp(LIMIT - Math.max(0, D.t), 0, LIMIT))), c = $('#left'); if (c.textContent !== t) { c.textContent = t; c.className = +t <= 10 ? 'low' : ''; if (+t <= 5 && brawl.end == null) snd.tick(); }
  document.querySelectorAll('#bars [data-s]').forEach(e => { const s = e.dataset.s, hp = D.hp[s], [life, sp, pw] = e.querySelectorAll('u'); pw.firstChild.style.width = D.pw[s] + '%'; pw.classList.toggle('full', D.pw[s] >= 100); life.firstChild.style.width = hp + '%'; life.className = hp < 35 ? 'low' : ''; sp.firstChild.style.width = D.sp[s] + '%'; e.firstChild.style.setProperty('--r', 1 - hp / 100); e.firstChild.style.scale = 1 + (1 - hp / 100) * .4; });
  document.querySelectorAll('#pads button').forEach(b => { const { s, m } = b.dataset; b.classList.toggle('on', HOLD.test(m) ? !!brawl.held[s][m] : D.m[s] === m || (m === 'kick' && D.m[s] === 'dive') || (m === 'hook' && D.m[s] === 'grab')); if (m === 'use') { const h = D.item?.[s], w = h ? `${h.k === 'stick' ? 'Swing' : 'Throw'} ${NAMES[h.k].toLowerCase()}${h.n > 1 ? ' ×' + h.n : ''}` : ''; b.hidden = !h; if (h && b.dataset.w !== w) { b.dataset.w = w; b.firstChild.textContent = w; } } if (m === 'super') { b.style.setProperty('--p', D.pw[s] + '%'); b.classList.toggle('full', D.pw[s] >= 100); } }); }
$('#pads').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); const { s, m } = b.dataset; if (HOLD.test(m)) fingers.set(e.pointerId, [+s, m]); press(+s, m); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const h = fingers.get(e.pointerId); if (h) { fingers.delete(e.pointerId); press(...h, false); } });
$('#pads').addEventListener('contextmenu', e => e.preventDefault()); $('#pads').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || e.detail) return; const s = +b.dataset.s, m = b.dataset.m; press(s, m); if (HOLD.test(m)) setTimeout(() => press(s, m, false), 350); });
for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (mode !== 'fight' || e.repeat || brawl?.step !== 'go' || e.target.closest?.('input')) return; const mine = mySides(); if (mine.length) KEYS.forEach((k, i) => { if (k[e.code]) { e.preventDefault(); press(mine.length > 1 ? i : mine[0], k[e.code], n === 'keydown'); } }); }); addEventListener('blur', dropAll);
function endFight() { const live = mode === 'fight'; dropAll(); brawl = null; fx.clear(); arms.clear(); $('#bams').textContent = ''; film(false); stand.close(); stars.visible = false; $('#brawl').hidden = $('#duel').hidden = $('#versus').hidden = true; $('#hud').classList.remove('fighting'); if (live) { kids.forEach(k => { k.g.visible = false; }); mode = 'rest'; wait = .05; cv.focus(); } }
$('#fYes').onclick = () => wish(true); $('#fNo').onclick = () => wish(false);
/** Online: replace our copy of the match with the server's. */
function adopt() { const m = shotsIn.shift(); load(m.after); seq = m.seq; return m.ev; }
function load(g) { G = g; G.players.forEach((p, i) => { if (i === me) p.name = 'You'; }); }
function finish() {
  if (room && !shotsIn.length && !settled) { wait = .05; if ((waited += .05) > 3) { waited = 0; net.send({ t: 'sync' }); } return; }
  const before = new Map(G.balls.map(b => [b.id, b])), ev = room ? adopt() : settled || settle(G), who = G.players[ev.who], n = who.name === 'You' ? 'You' : who.name; G.balls.forEach(b => { b.sunk = false; }); before.clear(); settled = null; sync(G.balls);
  for (const p of ev.sunk) { snd.good(); pop(G.kind === 'hole' ? HOLE : mine(G, p), ev.points ? '+10' : 'In!'); }
  draw(); if (G.over) return over();
  if (G.pend != null) { if (room) { if (ruleIn?.from === seq) return judged(); return turn(); } const v = verdict(G, prize); prize = null; if (v.win != null) return reward(v); if (G.over) return over(); }
  if (G.kind === 'hole') { said(ev, n); return turn(); }
  if (ev.gained) toast(ev.gained > 1 ? `${ev.gained} marbles!` : 'Knocked out!', `${n} ${n === 'You' ? 'shoot' : 'shoots'} again`, 'good');
  else if (ev.sunk.includes(ev.who)) { const k = who.score; toast('In the pit!', k === 3 ? 'That was the far one. Now back again.' : `${n} ${n === 'You' ? 'shoot' : 'shoots'} again`, 'good'); }
  else if (!ev.again) toast(cur().name === 'You' ? 'Your turn' : `${cur().name}'s turn`, '', '', 1300);
  turn();
}
/** Online: the server has said how the fight changed the match. */
function judged() { const m = ruleIn; ruleIn = null; load(m.G); seq = m.seq; if (m.win != null) return reward(m); sync(G.balls); draw(); G.over ? over() : turn(); }
/** The winner of the fight gets more life, or a broken marble comes together again in the place where it broke. */
function reward(v) {
  const i = v.win, b = mine(G, i), who = nameOf(i), you = who === 'You'; sync(G.balls); G.players.forEach((_, k) => wear(k)); draw(); line.visible = false; hand.visible = false; $('#pad').hidden = true; kids.forEach(k => { k.g.visible = false; });
  reborn = { t: 0, x: b.x, z: b.z, id: b.id, i, back: v.back != null, long: v.back != null ? 2.1 : .5, done: false }; mode = 'relife'; const m = meshes.get(b.id); if (!reborn.back) return;
  m.visible = m.userData.glow.visible = false; shards.gather(BP.set(b.x, height(b.x, b.z) + R - .015, b.z), b.look, reborn.long); snd.mend(reborn.long); toast('Coming back!', you ? 'Your marble is whole again' : `${whose(i)} marble is whole again`, 'good', 2000);
}
function relife(dt) {
  const f = reborn, b = mine(G, f.i); f.t += dt; if (!f.done && f.t >= f.long) { f.done = true; const m = meshes.get(f.id); m.visible = m.userData.glow.visible = true; BP.set(f.x, height(f.x, f.z) + R, f.z); fx.hit(BP, f.back ? 1.5 : 1, '#8ff06a'); puff(f.x, f.z, 0, 0, 12); if (!f.back) snd.good(); pop(b, `+${f.back ? BACK : BONUS}`, 'life'); toast(f.back ? `${BACK} life!` : `+${BONUS} life!`, f.back ? (nameOf(f.i) === 'You' ? 'You are back. Shoot now!' : `${nameOf(f.i)} is back and shoots now`) : `${whose(f.i)} marble got stronger`, 'good', 2200); }
  if (f.t > f.long + 1.5) { reborn = null; G.over ? over() : turn(); }
}
function said(ev, n) { // what just happened in the one-hole game
  const you = n === 'You', me = cur().name === 'You', next = me ? 'Your turn' : `${cur().name}'s turn`, need = G.stage === 'hit' ? `${me ? 'You are' : cur().name + ' is'} in the hole and can attack` : `${me ? 'Get' : cur().name + ' must get'} into the hole first`;
  if (ev.rethrow) return toast('Throw again!', `${ev.rethrow.length} marbles in the hole: ${ev.rethrow.map(i => G.players[i].name).join(' and ')}`, 'go', 3000);
  if (G.duel?.length && !ev.order) { const foe = whose(G.duel[0]).toLowerCase() === 'your' ? 'your' : whose(G.duel[0]); return toast(ev.reply ? (me ? 'Your chance!' : `${cur().name} strikes back`) : ev.points ? '+10, hole fight!' : 'Hole fight!', `${me ? 'Knock' : cur().name + ' must knock'} ${foe} marble out of the hole`, ev.points ? 'good' : 'hit', 2800); }
  if (ev.order) toast(me ? 'You go first!' : `${cur().name} goes first`, 'Nearest to the hole', 'go', 2600);
  else if (ev.stage === 'throw') toast(ev.sunk.length ? 'In the hole!' : metres(fromHole(mine(G, ev.who))), me ? 'Your turn to throw' : `${cur().name} throws next`, '', 1700);
  else if (ev.points) toast('+10 points!', `${you ? 'Attack' : n + ' attacks'} again`, 'good');
  else if (ev.again && ev.stage === 'hole') toast('In the hole!', you ? 'Now hit a marble' : `${n} can attack`, 'good');
  else if (ev.again) toast('Back to the hole!', you ? 'Get in for 10 points' : `${n} needs it for 10 points`, 'go');
  else toast(next, `${ev.stage === 'back' ? `${n} did not get back, no points` : `${n} missed`}. ${need}.`, '', 1900);
}
const metres = d => (d * METRES).toFixed(1).replace(/\.0$/, '') + ' m';
function over() {
  endFight(); mode = 'over'; $('#toast').classList.remove('on'); $('#steps').hidden = $('#pad').hidden = true; hand.visible = false; const w = G.winners, youWon = vs() !== 'pals' && w.includes(room ? me : 0), tie = G.teams ? !!G.tie : w.length > 1; if (vs() === 'ai') { opt.played++; if (youWon && !tie) opt.wins++; save(); } remember();
  kids.forEach(k => { k.g.visible = false; }); w.forEach((i, n) => { const k = kids[G.players[i].char]; if (k) { k.g.visible = true; k.rage(0); k.head(0, true); k.sit(...(cam.aspect > 1.2 ? [(n % 2 ? 1 : -1) * (6.4 + (n >> 1) * 2.3), -4 - (n >> 1) * 1.6] : G.teams ? [(n - (w.length - 1) / 2) * 1.9, -4 - n % 2 * 1.5] : [n * 2.6, -4])); k.jump(); k.cheer(); } }); // the winner celebrates
  if (vs() === 'pals' || youWon) snd.win(); else snd.lose(); wait = 1.4; $('#hint').textContent = '';
  const rows = G.players.map((p, i) => ({ p, i })).sort((a, b) => w.includes(b.i) - w.includes(a.i) || (G.teams ? points(G, b.i) - points(G, a.i) || a.p.team - b.p.team : 0) || b.p.score - a.p.score).map(({ p, i }, n, all) => `${G.teams && (!n || all[n - 1].p.team !== p.team) ? `<li class="team t${p.team}">${TEAMS[p.team]} team<b>${points(G, i)}</b></li>` : ''}<li${G.teams ? ` class="t${p.team}"` : ''}><i class="gem" style="${gem(p.look)}"></i>${esc(p.name)}<b>${p.score} ${G.kind === 'ring' ? (p.score === 1 ? 'marble' : 'marbles') : G.kind === 'hole' ? `points${p.out ? ', broken' : ''}` : `of ${COURSE.length} pits`}</b></li>`).join('');
  card(tie ? "It's a draw" : G.teams ? (youWon ? 'Your team wins!' : `${TEAMS[G.players[w[0]].team]} team wins!`) : vs() !== 'pals' ? (youWon ? 'You win!' : `${G.players[w[0]].name} wins`) : `${G.players[w[0]].name} wins!`, `<ol>${rows}</ol>${vs() === 'ai' ? `<p>You have won ${opt.wins} of ${opt.played} ${opt.played === 1 ? 'match' : 'matches'} against the village.</p>` : ''}`, ...(room ? ['Play again', lobby, 'Leave room', leave] : ['Play again', () => { title(); picker(0); }, '', null]), 1500); // never straight into the next match: first everybody chooses a marble and says they are ready
}

// ---------- words on screen ----------
function label(id, t, on) { const b = $(id); b.title = t; b.setAttribute('aria-label', t); b.classList.toggle('on', !!on); }
let toastT = 0; function toast(big, small = '', cls = '', ms = 1900) { const t = $('#toast'), [b, s] = t.children; b.textContent = big; s.textContent = small; s.hidden = !small; t.className = cls; void t.offsetWidth; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
const proj = v3(0, 0, 0); function screen(b, up) { proj.set(b.x, height(b.x, b.z) + up, b.z).project(cam); return proj.z < 1 ? [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight] : null; }
const losses = [], tagAt = new Map();
/** The life a marble has just lost goes along with it, above its name, or beside the name when there is no room above. */
function follow() {
  for (let i = losses.length; i--;) { const { e, b } = losses[i]; if (!e.isConnected) { losses.splice(i, 1); continue; } const t = tagAt.get(b.id), p = t || screen(b, .7); if (!p) continue; const w = e.offsetWidth, h = e.offsetHeight, up = p[1] - (t ? 46 : 0) - h, low = up < 124; e.style.left = clamp(p[0] + (low ? t ? 90 : 30 : -w / 2), 12, innerWidth - w - 12) + 'px'; e.style.top = clamp(low ? p[1] - h * .8 : up, 124, innerHeight - h - 12) + 'px'; }
}
function pop(b, s, cls = '', up = .7) { const p = screen(b, up) || [innerWidth / 2, innerHeight * .4]; /* behind the camera: in the middle, never left out */ const e = document.createElement('b'); e.textContent = s; e.className = cls; e.style.left = clamp(p[0] - 18, 12, innerWidth - (cls ? 190 : 60)) + 'px'; e.style.top = clamp(p[1] - 30, 80, innerHeight - 60) + 'px'; $('#pops').append(e); if (cls === 'dmg') { losses.push({ e, b }); follow(); } setTimeout(() => e.remove(), cls === 'dmg' ? 1700 : 1100); }
function draw() { const line = G.order || G.line || G.players.map((_, i) => i); $('#score').className = G.players.length > 4 ? G.teams ? 'many duo' : 'many' : ''; $('#score').style.setProperty('--rows', G.teams ? G.players.length / 2 + 1 : Math.ceil(G.players.length / 2)); $('#score').innerHTML = (G.teams ? [0, 1].flatMap(t => [-1 - t, ...line.filter(i => G.players[i].team === t)]) : line).map(i => [G.players[i], i]).map(([p, i]) => i < 0 ? `<li class="team t${-1 - i}"><span>${TEAMS[-1 - i]}${vs() !== 'pals' && G.players[own()].team === -1 - i ? ' (you)' : ''}</span><b>${points(G, G.players.findIndex(q => q.team === -1 - i))}</b></li>` : `<li data-t="${p.team ?? ''}"${i === G.turn && !G.over ? ' class="now" aria-current="true"' : p.out ? ' class="dead"' : ''}><i class="gem" style="${gem(p.look)}"></i><span>${esc(p.name)}</span><b>${opening() && !G.queue.includes(i) ? '✓' : p.score}${G.kind === 'pits' ? '/' + COURSE.length : ''}</b>${G.kind === 'hole' ? `<u class="${p.life < 35 ? 'low' : p.life < 65 ? 'mid' : ''}" data-n="${Math.ceil(p.life)}"><i style="width:${p.life}%"></i></u>` : ''}</li>`).join(''); }
const touch = matchMedia('(pointer: coarse)').matches;
function hint() { const st = $('#steps'), on = G.kind === 'hole' && G.stage !== 'throw'; st.hidden = !on; if (on) st.children[1].textContent = G.duel?.length ? 'Knock it out' : 'Hit a marble'; if (on) [...st.children].forEach((e, i) => { const k = ['hole', 'hit', 'back'].indexOf(G.stage); e.className = i === k ? 'now' : i < k ? 'did' : ''; }); const mineIn = opening() ? G.queue.indexOf(own()) : -1; $('#hint').textContent = opening() && isAI() ? `${cur().name} throws now${mineIn > 1 ? `. ${mineIn - 1} more before you` : mineIn === 1 ? '. You are next' : ''}` : isAI() ? `${cur().name} is aiming` : ''; }
let onGo, onAlt; function card(t, html, a, fa, b, fb, delay = 0, wide = false) { clearTimeout(card.t); card.t = setTimeout(() => { $('#cT').textContent = t; $('#cB').innerHTML = html; $('#cGo').textContent = a; $('#cAlt').textContent = b || ''; $('#cAlt').hidden = !b; $('#card').classList.toggle('wide', !!wide); onGo = fa; onAlt = fb; $('#card').hidden = false; $('#cGo').focus({ preventScroll: true }); $('#card').scrollTop = 0; }, delay); }
$('#cGo').onclick = () => { $('#card').hidden = true; cv.focus({ preventScroll: true }); onGo(); }; $('#cAlt').onclick = () => { $('#card').hidden = true; cv.focus({ preventScroll: true }); onAlt(); }; // a hidden button must not swallow the next press of Space
const TEAMRULE = ' In team play the points of the whole team count together. Hitting a marble of your own team counts for nothing and does no damage. A team loses when all its marbles are broken.', rules = () => RULES[G.kind] + (G.teams ? TEAMRULE : '');
const RULES = { hole: 'Everyone throws from the line, 30 m away, one after the other. The order is random, and the next player throws when the marble has stopped. You have 20 seconds for each shot. The nearest to the hole plays first, then the next nearest. On your turn, get into the hole, then hit any marble from there, then get back in the hole: that is 10 points, and you go again. If two marbles are in the hole together, the shooter must knock the other one out, and after a miss the other player answers. If two or more land in the hole on the opening throw, they throw again. A hard hit in the centre from close by takes the most life: a perfect full-power hit takes 20 of 100, never more; a slower hit, one from far away or one on the side takes less, but always at least 1. Only a hit from the hole does damage. When it rains, water fills the hole and slows the marbles in it. At zero a marble shatters and is out, and its player may ask for a fight with whoever targeted that marble the most. Who wins the fight gets a prize: a broken marble comes back in the same place with 20 life and shoots at once, the other player gets 10 more life. When only two marbles are left there is no fight. If you miss any step you get no points and the next player shoots from where their marble lies. The first player to reach the points target wins.', ring: 'Knock marbles out of the ring. You keep each one that leaves it, and you shoot again. Your marble stays where it stops, so plan the next shot. The player with the most marbles wins.', pits: 'Get into the first, second and third pit, then the second and first again. Each pit gives you another shot. So does hitting a rival marble, once per rival until your next pit. The first player to finish wins.' };
let paused = false; function menu() { if (room && G && mode !== 'over') { if (!$('#card').hidden) { $('#card').hidden = true; return; } cancel(); return card('Match menu', `<p>Room code: <b>${esc(room.code)}</b>. If someone goes out by mistake, they open the game again and press Go back in, or type this code with the same name.</p><p>${rules()}</p><p>The match goes on while this is open. You have 20 seconds for each shot, then the computer shoots for you.</p>`, 'Resume', () => {}, 'Leave match', leave); } if (!G || mode === 'over' || mode === 'title') return; if (paused) { paused = false; $('#card').hidden = true; return; } paused = true; cancel(); snd.roll(0); card('Paused', `<p>${rules()}</p>`, 'Resume', () => { paused = false; }, 'Leave match', () => { paused = false; title(); }); }
const pic = d => `<svg viewBox="0 0 120 76" aria-hidden="true">${d}</svg>`, ball2 = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#c81e5b"/><circle cx="${x - 3}" cy="${y - 3}" r="2.500" fill="#fff"/>`, tip = (x, y, a) => `<path d="M-7-6 6 0-7 6z" transform="translate(${x} ${y}) rotate(${a})" fill="#2b130b"/>`;
const LESSON = [
  ['Aim', touch ? 'Left and right buttons turn you all the way round. Hold to turn faster.' : 'Left and right buttons or arrow keys turn you all the way round. Hold to turn faster.', pic(`<path d="M60 50 46 12M60 50 74 12" stroke="#2b130b" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/><path d="M36 28Q60 2 84 28" fill="none" stroke="#2b130b" stroke-width="4"/>${tip(35, 30, 130)}${tip(85, 30, 50)}${ball2(60, 58)}`)],
  ['Height', touch ? 'Up button: shoot through the air. Down button: roll on the sand.' : 'Up and down buttons, arrow keys or the wheel. High flies, low rolls.', pic(`<path d="M8 67h104" stroke="#b98a55" stroke-width="4"/><path d="M22 54Q60-14 100 54" fill="none" stroke="#2b130b" stroke-width="4"/>${tip(101, 56, 64)}${ball2(18, 56)}`)],
  ['Power', touch ? 'Pull the pink knob down. The further you pull, the harder the shot.' : 'Pull the pink knob down, or hold Space. Further is harder.', pic(`<rect x="50" y="4" width="20" height="68" rx="10" fill="#d9c7ac"/><rect x="50" y="4" width="20" height="44" rx="10" fill="#ffd034"/><circle cx="60" cy="46" r="14" fill="#c81e5b"/><path d="M94 14v34" stroke="#2b130b" stroke-width="4"/>${tip(94, 52, 90)}`)],
  ['Grab and shoot', 'Or grab anywhere on the screen, pull back in any direction and let go. The marble flies the opposite way. To cancel, go back to where you started, or to the Cancel button.', pic(`<path d="M8 67h104" stroke="#b98a55" stroke-width="4"/><path d="M20 58h26M28 48h18M28 68h18" stroke="#2b130b" stroke-width="4" stroke-linecap="round"/>${ball2(64, 56)}<path d="M80 56h18" stroke="#2b130b" stroke-width="4"/>${tip(102, 56, 0)}`)],
];
function help() { // how to shoot, with pictures; shown by itself before the first match
  if (!G || mode === 'over') return; if (!$('#card').hidden) return; cancel(); snd.roll(0); if (!room) paused = true; opt.taught = true; save();
  card('How to shoot', `<ol class="lesson">${LESSON.map(([t, d, p]) => `<li>${p}<b>${t}</b><span>${d}</span></li>`).join('')}</ol><p>The white line shows only the start of the path. You judge the rest.</p>`, 'Got it', () => { paused = false; cv.focus(); }, 'Game rules', () => card({ hole: 'One hole', ring: 'Ring', pits: 'Three pits' }[G.kind], `<p>${rules()}</p>`, 'Play', () => { paused = false; cv.focus(); }), 0, true);
}
function title() { clearTimeout(card.t); $('#lobby').hidden = true; endFight(); mode = 'title'; G = null; remember(); $('#hud').hidden = $('#card').hidden = true; $('#title').hidden = false; hand.visible = false; line.visible = false; $('#tags').innerHTML = ''; figures(); stage(); }
// The people in front of the houses on the first screen: you and two others.
const mix = PEOPLE.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
const foes = () => { const c = mix.filter(i => i !== opt.team[0].char), l = LOOKS.map((_, i) => (opt.team[0].look + 1 + i * 5) % LOOKS.length); return c.slice(0, 9).map((char, i) => ({ char, look: l[i] })); };
const SPOTS = [[3.7, 1], [8.2, -2.6], [-1.6, -4.6]];
function figures() { if (mode !== 'title') return; const now = opt.vs === 'pals' ? opt.team.slice(0, Math.min(3, count())) : [opt.team[0], ...foes().slice(0, 2)]; kids.forEach((k, i) => { const j = now.findIndex(t => t.char === i), was = k.g.visible; k.g.visible = j >= 0; if (j >= 0) { k.rage(0); k.head(0, true); k.sit(...SPOTS[j]); if (!was) k.jump(); } }); now.forEach(t => later(t.char)); }
function person(c) { if (kids[c]) return; const k = makeKid(PEOPLE[c], (G?.players || room?.players || []).length > 4 ? 1.5 : 1); k.g.visible = false; kids[c] = k; scene.add(sleepy(k.g)); }
const todo = []; let busy = 0; function later(c) { if (!kids[c] && !todo.includes(c)) todo.push(c); if (!busy && todo.length) busy = setTimeout(() => { busy = 0; const c = todo.shift(); if (mode === 'title') { person(c); if (!room) figures(); } if (todo.length) later(todo[0]); }, 60); }
function stage() { court(opt.kind, room?.map || opt.map); const show = [[1.5, 9.6, opt.team[0].look], [2.35, 8.9, 1], [2.5, 10.2, 4], [.75, 8.3, 9], [3.5, 8.2, 2], [3.3, 9.5, 5]]; const o = show.map(([x, z, l], i) => ({ x, z, id: 'show' + i + '-' + l, look: l })); if (opt.kind === 'ring') newGame('ring', [{ look: 0 }, { look: 1 }]).balls.slice(2).forEach(b => o.push(b)); sync(o); titleStones = scatter('hole', opt.map).filter(s => s[1] < 7); }

// ---------- controls ----------
let drag = null, charge = 0; const keys = {};
/** Takes the shot back: the aim is again as it was before the pull. */
function cancel() { if (drag?.base != null && mode === 'aim') ang = drag.base; drag = null; charge = 0; pow = 0; }
const pulling = () => !!drag || charge > 0; function callOff() { if (!pulling()) return false; keys.Space = false; cancel(); snd.pot(); return true; }
/** The finger is on the Cancel button, or close to it: letting go there does not shoot. */
const onCancel = e => { const b = $('#bCancel').getBoundingClientRect(), m = 14; return drag.off = b.width > 0 && e.clientX > b.left - m && e.clientX < b.right + m && e.clientY > b.top - m && e.clientY < b.bottom + 8; };
$('#bCancel').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); callOff(); });
addEventListener('mousedown', e => { if (e.button === 2) callOff(); }); // the right button too
const PULL = () => $('#track').clientHeight - 56; // how far the knob travels
$('#track').addEventListener('pointerdown', e => { e.preventDefault(); if (mode !== 'aim' || paused || drag || e.button) return; snd.start(); snd.mute(!opt.sound); drag = { id: e.pointerId, y: e.clientY, knob: true }; try { $('#track').setPointerCapture(e.pointerId); } catch {} });
$('#track').addEventListener('pointermove', e => { if (drag?.knob && e.pointerId === drag.id && mode === 'aim') pow = onCancel(e) ? 0 : clamp((e.clientY - drag.y - 16) / (PULL() - 12)); });
const letGo = e => { if (!drag || e.pointerId !== drag.id) return; if (mode === 'aim' && pow > .05 && !paused) { drag = null; shoot(); } else cancel(); }; $('#track').addEventListener('pointerup', letGo); $('#track').addEventListener('pointercancel', cancel);
for (const b of document.querySelectorAll('#dpad button')) { const k = b.dataset.k, on = v => { keys[k] = v; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', e => { e.preventDefault(); if (mode !== 'aim' || paused) return; try { b.setPointerCapture(e.pointerId); } catch {} on(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => on(false)); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); on(true); } }); b.addEventListener('keyup', () => on(false)); b.addEventListener('blur', () => on(false)); }
cv.addEventListener('pointerdown', e => { if (G) { snd.start(); snd.mute(!opt.sound); } if (drag && !drag.knob && e.pointerId !== drag.id) return void callOff(); /* a second finger takes the shot back */ if (mode !== 'aim' || paused || drag || e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, base: ang }; try { cv.setPointerCapture(e.pointerId); } catch {} });
cv.addEventListener('pointermove', e => { if (!drag || drag.knob || e.pointerId !== drag.id || mode !== 'aim') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, l = Math.hypot(dx, dy); if (onCancel(e)) { pow = 0; ang = drag.base; return; } pow = clamp((l - 34) / Math.min(innerHeight * .36, 280)); // the first 5 mm do nothing, so that it is easy to go back; like a catapult: the marble goes the opposite way, all around
  if (l > 34) { const t = Math.atan2(-dx, dy); ang = drag.base + Math.sign(t) * Math.max(0, Math.abs(t) - .05); } });
cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', cancel);
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.code === 'Escape' && G) return void (callOff() || menu()); if (mode === 'title' || paused || e.target.matches?.('button,input')) return; if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; });
addEventListener('keyup', e => { const was = keys[e.code]; keys[e.code] = false; if (e.code === 'Space' && was && mode === 'aim' && !drag && !paused && pow > .05) { charge = 0; shoot(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; cancel(); });
const tilt = d => { if (mode === 'aim' && !paused) el = clamp(el + d, 0, 1.2); }; cv.addEventListener('wheel', e => { e.preventDefault(); tilt(e.deltaY < 0 ? .044 : -.044); }, { passive: false });
const soundText = () => { label('#bSound', opt.sound ? 'Sound on' : 'Sound off'); $('#bSound').classList.toggle('off', !opt.sound); };
$('#bSound').onclick = () => { opt.sound = !opt.sound; snd.mute(!opt.sound); soundText(); save(); cv.focus(); }; $('#bMenu').onclick = menu; $('#bRoom').onclick = () => { copy($('#bRoom'), room.code); toast(`Room ${room.code}`, 'Tell your friends this code', 'go', 1800); cv.focus(); }; soundText(); $('#bHelp').onclick = help;
const faces = (own, by) => [['Boys', p => !p.girl], ['Girls', p => p.girl]].map(([t, f]) => `<h4>${t}</h4>` + PEOPLE.map((p, i) => { if (!f(p)) return ''; const who = own === i ? '' : by(i); return `<button type="button" data-c="${i}" aria-pressed="${own === i}" aria-label="${p.name}${who ? ', taken by ' + esc(who) : ''}"${who ? ' disabled' : ''}>${face(i)}<b>${who ? esc(who) : p.name}</b></button>`; }).join('')).join('');
const gems = (own, by) => LOOKS.map((_, i) => { const who = own === i ? '' : by(i); return `<button type="button" data-i="${i}" aria-pressed="${own === i}" aria-label="Marble ${i + 1}${who ? ', taken by ' + esc(who) : ''}"${who ? ' disabled' : ''}><i class="gem" style="${gem(i)}"></i>${who ? `<span>${esc(who)}</span>` : ''}</button>`; }).join('');
let pickFor = 0; const seatsHere = () => opt.vs === 'pals' ? count() : 1;
function showChips() { const n = seatsHere(), net = opt.vs === 'net'; $('#fMe h3').textContent = n > 1 ? 'Players: tap to change' : ''; $('#chips').innerHTML = opt.team.slice(0, n).map((t, i) => `<button type="button" data-w="${i}">${face(t.char)}<span>${n > 1 ? `Player ${i + 1}` : 'You are'}<b>${n > 1 && t.name ? esc(t.name) : PEOPLE[t.char].name}</b></span>${net ? '' : `<i class="gem" style="${gem(t.look)}"></i>`}<em>Change</em></button>`).join(''); $('#chips').className = n > 1 ? 'more' : ''; }
function picker(i) { // choose a character and a marble; what another player here has is not offered
  pickFor = i; const n = seatsHere(), t = opt.team[i], other = key => v => { const j = opt.team.findIndex((q, j) => j < n && j !== i && q[key] === v); return j < 0 ? '' : `Player ${j + 1}`; }, net = opt.vs === 'net'; $('#pT').textContent = n > 1 ? `Player ${i + 1}` : 'Choose your player';
  $('#pShow').innerHTML = `${face(t.char)}<b>${PEOPLE[t.char].name}</b>${net ? '' : `<i class="gem" style="${gem(t.look)}"></i>`}`; $('#pFaces').innerHTML = faces(t.char, other('char')); $('#pGems').innerHTML = gems(t.look, other('look')); $('#pMarble').hidden = net; $('#pName').hidden = n < 2; if (document.activeElement !== $('#nick')) $('#nick').value = t.name || ''; $('#nick').placeholder = PEOPLE[t.char].name; $('#pNext').hidden = i + 1 >= n; $('#pick').hidden = false;
}
$('#chips').onclick = e => { const b = e.target.closest('button'); if (b) { picker(+b.dataset.w); $('#pDone').focus({ preventScroll: true }); $('#pick').scrollTop = 0; } };
$('#pick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const { c, i } = b.dataset, t = opt.team[pickFor], swap = (k, v) => { const o = opt.team.find(q => q[k] === v); if (o) o[k] = t[k]; t[k] = v; };
  if (b.id === 'pDone') { $('#pick').hidden = true; return $('#chips').children[pickFor]?.focus(); } if (b.id === 'pNext') return picker(pickFor + 1); if (c) swap('char', +c); else if (i) swap('look', +i); else return; save(); picker(pickFor); showChips(); stage(); figures(); document.querySelector(`#pick [data-${c ? 'c' : 'i'}="${c || i}"]`)?.focus({ preventScroll: true }); });
$('#nick').addEventListener('input', e => { opt.team[pickFor].name = e.target.value.trim(); save(); showChips(); });
$('#pick').addEventListener('keydown', e => { if (e.code === 'Escape' || (e.code === 'Enter' && e.target.id === 'nick')) $('#pDone').click(); });
for (const k of ['kind', 'vs', 'n', 'skill', 'map']) { const e = document.querySelector(`[name=${k}][value="${opt[k]}"]`); if (e) e.checked = true; }
/** The slider for the points to win: the bar fills up as the number grows. */
const slide = (e, v) => { e.value = v; e.style.setProperty('--at', (e.value - e.min) / (e.max - e.min)); e.nextElementSibling.textContent = e.value; };
opt.goal = goalOf(opt.goal); slide($('#goal'), opt.goal); for (const e of [$('#goal'), $('#goal2')]) e.addEventListener('input', () => slide(e, e.value)); $('#goal2').addEventListener('change', e => net.send({ t: 'set', goal: +e.target.value }));
const skillRow = () => { for (const s of SIZES) { const e = $('#z-' + s); e.checked = s === teamSize(); e.parentElement.hidden = opt.vs === 'pals' && s > 2; } $('#fSkill').hidden = opt.vs !== 'ai'; $('#fNet').hidden = $('#fName').hidden = opt.vs !== 'net'; $('#quick').hidden = opt.vs === 'net' || $('#v-net').parentElement.hidden; $('#fN').hidden = opt.vs === 'net' || !!teamSize(); $('#go').hidden = opt.vs === 'net' && !$('#go').disabled; if (!$('#go').disabled) $('#go').textContent = 'Play'; $('#fGoal').hidden = opt.kind !== 'hole' || opt.vs === 'net'; $('#fKind').hidden = opt.vs === 'net'; showChips(); }; skillRow();
$('#setup').addEventListener('change', e => { const { name, value } = e.target; if (!name) return; opt[name] = /^(n|skill|goal|size)$/.test(name) ? +value : value; save(); skillRow(); if (mode === 'title') { if (name === 'kind' || name === 'map') stage(); else figures(); } });
$('#setup').addEventListener('submit', e => { e.preventDefault(); if (mode !== 'title') return; if (opt.vs === 'net') { return $('#code').value ? join() : create(); } begin(); cv.focus(); });

// ---------- online rooms ----------
const host = () => room && room.host === room.you, problem = s => { $('#netMsg').textContent = s || ''; };
function enter(m) { problem('Connecting'); snd.start(); snd.mute(!opt.sound); opt.name = $('#name').value.trim(); save(); net.enter({ ...m, name: opt.name || 'Player', char: opt.team[0].char, kind: opt.kind, goal: +opt.goal, map: opt.map, size: opt.size }); }
const named = () => { if (!$('#name').value.trim()) $('#name').value = PEOPLE[opt.team[0].char].name.slice(0, 14); return true; }; // no name typed: the name of the character
/** What was typed or pasted, as a code: a whole invite link, spaces and small letters are fine. */
const tidy = s => (/room=(\w+)/i.exec(s)?.[1] || s).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 5);
function create() { if (named()) enter({ t: 'create' }); }
function join() { if (!named()) return; const code = tidy($('#code').value); $('#code').value = code; if (code.length < 5) return problem('Type the 5-letter code from your friend'); enter({ t: 'join', code }); }
function leave() { invite(''); net.leave(); setTimeout(comeBack, 500); room = null; crew = ''; shotsIn.length = 0; problem(''); title(); }
const link = () => `${/^(localhost|127\.)/.test(location.hostname) && room.lan ? room.lan : location.origin}/?room=${room.code}`;
const people = () => { G.players.forEach((p, i) => { p.char ??= i; if (vs() === 'pals' || i !== (room ? me : 0)) person(p.char); }); gl.compile(scene, cam); };
let crew = '';
function lobby() { // who is here, who is ready, and the code to share
  if (!room) return; if (mode !== 'title') title(); $('#title').hidden = true; $('#lobby').hidden = false;
  const { players: P, you } = room, n = P.length, late = P.filter(p => p.look < 0).length, pick = P[you]?.look ?? -1, boss = host(), chief = P[room.host]?.name || 'the host';
  $('#rHow').innerHTML = `Friends open <b>${esc(link().split('/')[2])}</b> and type the code`; $('#rCode').textContent = room.code; if (!$('#rLink').classList.contains('msg')) $('#rLink').textContent = link(); P.forEach((p, i) => i !== you && later(p.char));
  if (world.place !== room.map) stage(); const { size, teams, limit } = room, picks = size && teams === 'pick', bots = size ? limit - n : 0;
  $('#rGame').textContent = `${boss ? 'You are the host' : `${chief} is the host`}. ${{ hole: `One hole, first to ${room.goal} points`, ring: 'Ring', pits: 'Three pits' }[room.kind]}, ${size ? `${size} v ${size}` : 'everyone alone'}, at the ${MAPS[room.map].name.toLowerCase()}.`;
  $('#rCount').textContent = `${n - late} of ${n} ready`; $('#rBar i').style.width = (n - late) / n * 100 + '%';
  const was = crew.split('|'); $('#rWho').className = picks ? 'teams' : ''; const rows = picks ? Array.from({ length: size }, (_, k) => [0, 1].map(t => P.map((p, i) => i).filter(i => P[i].team === t)[k] ?? -1)).flat() : Array.from({ length: limit }, (_, i) => i); $('#rWho').innerHTML = (picks ? [0, 1].map(t => { const c = P.filter(p => p.team === t).length; return `<li class="head t${t}"><b>${TEAMS[t]} ${c}/${size}</b>${P[you]?.team === t ? '<span>Your team</span>' : `<button data-t="${t}"${c >= size && !boss ? ' disabled' : ''}>${c >= size && !boss ? 'Full' : 'Join'}</button>`}</li>`; }).join('') : '') + rows.map(i => { const p = P[i]; if (!p) return `<li class="free"><u></u><b>${size ? 'Friend or computer' : 'Free place'}</b></li>`; const ok = p.look >= 0, on = p.on; return `<li class="${ok ? 'ready' : 'wait'}${i === you ? ' me' : ''}${was.includes(p.name) ? '' : ' new'}">${face(p.char)}<b>${esc(p.name)}</b>${picks && boss && i !== you ? `<button data-w="${i}" data-t="${1 - p.team}" aria-label="Move ${esc(p.name)} to the ${TEAMS[1 - p.team]} team">To ${TEAMS[1 - p.team]}</button>` : `<small>${[i === you && 'You', i === room.host && 'Host'].filter(Boolean).join(', ')}</small>`}${ok ? `<i class="gem" style="${gem(p.look)}"></i>` : ''}<em>${!on ? 'Away' : ok ? 'Ready' : 'Choosing'}</em></li>`; }).join('');
  $('#rNote').textContent = !size ? '' : `${picks ? boss ? 'Tap Join to change your team. You can move the others too.' : 'Tap Join to change your team.' : 'Random teams: everybody is mixed when the match starts.'}${bots > 0 ? ` The computer plays the ${bots === 1 ? 'empty place' : bots + ' empty places'}.` : ''}`;
  const now = P.map(p => p.name).join('|'), r = String(n - late); if (crew && now !== crew && n > was.length) { snd.good(); said2(`${P[n - 1].name} joined`); } else if (crew && r > (lobby.r || '0')) snd.pot(); crew = now; lobby.r = r;
  $('#rPick').textContent = pick < 0 ? '2. Pick your marble to get ready' : 'You are ready'; $('#rPick').className = pick < 0 ? 'ask' : 'ok';
  const by = key => v => P.find((p, i) => i !== you && p[key] === v)?.name; $('#rFaces').innerHTML = faces(P[you]?.char, by('char')); $('#rLooks').innerHTML = gems(pick, by('look'));
  $('#rSet').hidden = !boss; { const row = (id, k, l, on) => { $(id).innerHTML = l.map(([v, t, off]) => `<button data-${k}="${v}" aria-pressed="${on === v}"${off ? ' disabled' : ''}>${t}</button>`).join(''); }; row('#rSize', 'size', [[0, 'No teams'], ...SIZES.slice(1).map(s => [s, `${s} v ${s}`, s * 2 < n])], size); $('#rTeams').hidden = !size; row('#rTeams', 'teams', [['pick', 'Choose your team'], ['random', 'Random teams']], teams); row('#rMap', 'map', Object.entries(MAPS).map(([k, m]) => [k, m.name]), room.map); row('#rOpen', 'open', [['', 'Only with the code'], ['1', 'Anyone, by random match']], room.open ? '1' : ''); }
  $('#rKind').innerHTML = [['hole', 'One hole'], ['ring', 'Ring'], ['pits', 'Three pits']].map(([k, t]) => `<button data-kind="${k}" aria-pressed="${room.kind === k}">${t}</button>`).join(''); $('#rGoal').hidden = room.kind !== 'hole'; if (!$('#goal2').matches(':active')) slide($('#goal2'), room.goal);
  $('#rGo').hidden = !boss; $('#rGo').disabled = n < 2 || late > 0; $('#rGo').textContent = n > 1 && !late ? size ? `Start ${size} v ${size}` : `Start with ${n} players` : 'Start';
  $('#rWait').textContent = pick < 0 ? 'Pick a marble first' : n < 2 ? room.open ? 'Waiting for another player' : 'Waiting for a friend to join' : late ? `Waiting for ${P.filter(p => p.look < 0).map(p => p.name).slice(0, 2).join(' and ')}${late > 2 ? ` and ${late - 2} more` : ''} to pick a marble` : boss ? 'Everyone is ready' : `Everyone is ready. Waiting for ${chief} to start.`;
}
function fresh(m) { clearTimeout(card.t); shotsIn.length = 0; settled = ruleIn = prize = null; endFight(); me = m.you; seq = m.seq; seen.on = false; G = null; load(m.G); people(); shots = 0; $('#lobby').hidden = true; open(); if (!seq && G.teams) myTeam(); else if (!seq) toast(cur().name === 'You' ? (G.kind === 'hole' ? 'You throw first!' : 'You start!') : `${cur().name} ${G.kind === 'hole' ? 'throws first' : 'starts'}`, { hole: LOTS, ring: 'Knock marbles out and keep them', pits: 'Roll into the first pit' }[G.kind], 'go', 2600); cv.focus(); } // the pictures of the controls do not open by themselves here: the clock is running
/** Left or closed the game in the middle of an online match: one button to go back to your own marble. */
async function comeBack(ask = false) { const u = await net.unfinished(), e = $('#again'); if (room) return; e.hidden = !u; if (!u) return; e.firstChild.textContent = `Your match in room ${u.code} is still going on`; const go = () => { e.hidden = true; opt.vs = 'net'; $('#v-net').checked = true; $('#name').value = u.name; skillRow(); enter({ t: 'join', code: u.code }); }; e.lastChild.onclick = go; if (ask) card('Go back to your match?', `<p>Room <b>${esc(u.code)}</b> is still playing, and your place is kept, ${esc(u.name)}.</p>`, 'Go back in', go, 'Not now', () => {}); }
net.listen(m => {
  if (m.t === 'no') { room = null; crew = ''; shotsIn.length = 0; if (mode !== 'title' || !$('#lobby').hidden) title(); return problem(/^No room/.test(m.why) ? `No room has the code ${$('#code').value}. Check it, and check that your friend has the same address open: ${location.host}` : m.why); }
  if (m.t === 'note') return said2(m.text);
  if (m.t === 'lost') { if (G) toast('Connection lost', 'Trying again', 'hit', 3000); return; }
  if (m.t === 'room') { const old = room; room = m; m.players.forEach((p, i) => { p.char ??= i; }); problem(''); if (G && old && mode !== 'over') m.players.forEach((p, i) => { if (old.players[i]?.on && !p.on && m.playing) toast(`${p.name} left`, 'The computer shoots until they come back', '', 2200); else if (old.players[i] && !old.players[i].on && p.on && m.playing) toast(`${p.name} is back`, 'They play their own marble again', 'good', 2200); }); if (!G || !$('#lobby').hidden) lobby(); return; }
  if (!room) return; if (m.t === 'state') return fresh(m); if (m.t === 'verdict') { ruleIn = m; if (mode === 'wait' && m.from === seq) judged(); return; } if (m.t === 'duel') return void duelIn.push(m); if (m.t === 'fight') { ruling = m; return ruled(); } if (m.t === 'clock') return void (theirs = { seq: m.seq, left: m.ms / 1000 }); if (m.t === 'shot') { if (m.seq > seq) shotsIn.push(m); return; } if (m.t === 'aim' && G && m.who === G.turn) Object.assign(seen, m, { on: true });
});
$('#join').onclick = join; $('#create').onclick = create; $('#any').onclick = () => { if (named()) enter({ t: 'quick' }); };
$('#rWho').onclick = e => { const b = e.target.closest('button'); if (b) net.send({ t: 'team', team: +b.dataset.t, ...(b.dataset.w ? { who: +b.dataset.w } : {}) }); }; $('#own').onclick = () => { invite(''); problem(''); }; $('#rCode').onclick = () => copy($('#rCode'), room.code);
$('#rSet').onclick = e => { const b = e.target.closest('button'); if (!b) return; const { kind, size, teams, map, open } = b.dataset; net.send({ t: 'set', ...(kind && { kind }), ...(size && { size: +size }), ...(teams && { teams }), ...(map && { map }), ...(open != null && { open: !!open }) }); };
function invite(code) { $('#setup').classList.toggle('invited', !!code); $('#inv').hidden = $('#own').hidden = !code; $('#invCode').textContent = code; $('#code').value = code; if (!code && location.search) history.replaceState(null, '', location.pathname + location.hash); } $('#rGo').onclick = () => net.send({ t: 'start' }); $('#rLeave').onclick = leave; $('#rFaces').onclick = e => { const b = e.target.closest('button'); if (!b) return; net.send({ t: 'pick', char: +b.dataset.c }); opt.team.forEach(t => { if (t.char === +b.dataset.c) t.char = opt.team[0].char; }); opt.team[0].char = +b.dataset.c; save(); }; $('#rLooks').onclick = e => { const b = e.target.closest('button'); if (b) net.send({ t: 'pick', look: +b.dataset.i }); }; for (const id of ['#code', '#code2']) $(id).addEventListener('input', e => { const v = tidy(e.target.value); if (v !== e.target.value) e.target.value = v; });
function quick() { const c = tidy($('#code2').value); opt.vs = 'net'; $('#v-net').checked = true; skillRow(); $('#code').value = c; $('#code2').value = ''; join(); }
$('#join2').onclick = quick; $('#code2').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); quick(); } }); $('#name').value = opt.name || '';
async function copy(b, text) { // the clipboard is blocked on plain http addresses, so fall back to selecting
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch {} t.remove(); }
  said2(ok ? 'Copied. Now send it to your friends.' : 'Could not copy. Read it out or type it.'); b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 900);
}
let said2T = 0; function said2(s) { $('#rLink').textContent = s; $('#rLink').classList.add('msg'); clearTimeout(said2T); said2T = setTimeout(() => { $('#rLink').classList.remove('msg'); if (room) $('#rLink').textContent = link(); }, 2600); }
$('#rCopy').onclick = () => copy($('#rCopy'), link());
async function online() { // offer rooms only when a game server is there
  const ok = await net.available(), code = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5); $('#v-net').parentElement.hidden = !ok; if (!ok && opt.vs === 'net') { opt.vs = 'ai'; $('#v-ai').checked = true; } if (ok && code) { opt.vs = 'net'; $('#v-net').checked = true; invite(code); } skillRow();
}

// ---------- every frame ----------
let turned = 0; const MARK = .8, goal = v3(0, 0, 0), aimAt = v3(0, 0, 0), watch = v3(0, 0, 0), M = new THREE.Matrix4(); let time = 0;
const UP = v3(0, 0, 1), DIR = v3(0, 0, 0);
function aimHelp(b) { // one short line in front of the marble, never as far as another marble: judging the rest is the game
  const p = pow > .05 ? pow : .6, all = trace([b], 0, ang, p, el, lob()).dots.map(([x, z, h]) => [x, height(x, z) + .05 + (h || 0), z]), near = Math.min(...G.balls.map(o => { const x = o.x - b.x, z = o.z - b.z, on = x * Math.sin(ang) - z * Math.cos(ang); return o === b || o.dead || on < 0 || Math.abs(x * Math.cos(ang) + z * Math.sin(ang)) > .7 ? 99 : on; })); // the first marble in the way
  const at = [0]; for (let i = 1; i < all.length; i++) at.push(at[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1], all[i][2] - all[i - 1][2]));
  const whole = at.at(-1) || 0, close = near < 3, from = close ? R + .08 : Math.min(.8, whole * .4), end = Math.min(whole, close ? Math.max(.55, near * .5) : from + Math.min(clamp(whole * .12, 1, lob() ? 1.6 : 1.4), near - 1.3)), pts = []; line.material.depthTest = !close; /* it begins in front of the hands, so that they do not hide it; beside a marble there is no room for that, and it is drawn over them */ line.visible = end > from + .05; if (!line.visible) return;
  const sx = Math.cos(ang), sz = Math.sin(ang); let k = 1;
  for (let i = 0; i <= 24; i++) { const t = i / 24, d = lerp(from, end, t); while (k < all.length - 1 && at[k] < d) k++; const a = all[k - 1], c = all[k], q = clamp((d - at[k - 1]) / (at[k] - at[k - 1] || 1)), x = lerp(a[0], c[0], q), y = lerp(a[1], c[1], q), z = lerp(a[2], c[2], q); pts.push([x, y, z, sx, sz, .0036 * Math.hypot(x - eye.x, y - eye.y, z - eye.z), smooth(0, .06, t) * (1 - t) ** .7]); }
  line.userData.draw(pts);
}
/** The sun goes as slowly as the real one: 15 degrees in an hour, from one side to the other in ten hours. */
let day = 0; const DAY = 36000;
function sunMove(dt) { if (!G) day = 0; else if (!paused) day += dt; if (mode !== 'aim') world.sunAt(Math.min(1, day / DAY)); /* while you aim nothing on the ground moves */ for (const m of meshes.values()) if (m.visible) under(m); }
let rimOf = ''; const holeAt = [0, 0, 0]; // where the hole to play for is in the picture: x, y, size
/** A thin white circle round the hole to reach while it is your turn, and light in the hole, only for the player who shoots and only while they pull. Nothing stands in front of the hole; only when it is outside the picture a small word at the edge tells the side. */
function markHole() {
  const t = !G || G.over || G.kind === 'ring' || mode === 'roll' || mode === 'rest' || mode === 'fight' || G.stage === 'hit' ? null : G.kind === 'hole' ? HOLE : PITS[target(G)], sp = $('#spot'); rim.visible = !!t && mode === 'aim'; holeAt[2] = 0; { const on = G && !G.over && G.kind !== 'ring' && mode !== 'fight' && mode !== 'over' ? G.kind === 'hole' ? HOLE : PITS[target(G)] : null; shine.show(on, mode === 'aim' && !paused && pow > .02 && pulling() && G.stage !== 'hit', on ? Math.hypot(on.x - eye.x, on.z - eye.z, eye.y) : 0, calm ? 0 : time); } if (!t) return void (sp.hidden = true);
  const far = Math.hypot(t.x - eye.x, t.z - eye.z, eye.y), w = Math.round(clamp(far * .0027, .013, .055) * 200) / 200, flat = Math.round(clamp(far * .11 - .6, 0, 2.4) * 5) / 5, way = Math.round(Math.atan2(eye.z - t.z, eye.x - t.x) * 8) / 8, /* seen from far away the front and the back of the circle get wider, or they would be thinner than a pixel */ key = [t.x, t.z, w, flat, way].join(); if (key !== rimOf) { rimOf = key; rim.userData.draw(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), v = w * (1 + flat * Math.abs(Math.cos(a - way))), r = (t.r || .66) + .1 + v, x = t.x + c * r, z = t.z + s * r; return [x, height(x, z) + .02 + w, z, c, s, v, .95]; })); }
  proj.set(t.x, height(t.x, t.z), t.z).applyMatrix4(cam.matrixWorldInverse); const ahead = proj.z < 0, right = proj.x > 0, p = ahead && screen(t, .1), inside = p && p[0] > 0 && p[0] < innerWidth; if (inside) { holeAt[0] = p[0]; holeAt[1] = p[1]; holeAt[2] = (t.r || .66) / far * innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); }
  sp.hidden = !!inside || mode !== 'aim'; if (!sp.hidden) { const n = right ? 'r' : 'l'; if (sp.className !== n) { sp.className = n; sp.textContent = right ? 'Hole ›' : '‹ Hole'; } }
}
function tags() { // every marble carries the name of its player; the person who is shooting carries it while you watch
  tagAt.clear(); const box = $('#tags'), own = G && viewer(), list = !G || G.over || mode === 'fight' ? [] : G.balls.filter(b => b.p >= 0 && b !== own && !b.dead);
  while (box.children.length > list.length) box.lastChild.remove(); while (box.children.length < list.length) { const e = document.createElement('div'); e.innerHTML = '<span><i class="face"></i><b></b><i class="gem"></i></span><u data-n="100"><i></i></u>'; box.append(e); }
  const put = [], far = b => Math.hypot(b.x - eye.x, b.z - eye.z), roof = innerWidth < 620 ? 165 : innerHeight < 500 ? 128 : 96; list.sort((a, b) => far(a) - far(b)).forEach((b, n) => { const e = box.children[n], p = G.players[b.p], k = kids[p.char], up = mode === 'think' && b.p === G.turn && k?.g.visible;
    if (up) proj.set(k.g.position.x, k.top + .15, k.g.position.z); else proj.set(b.x, height(b.x, b.z) + .6 + (b.h || 0), b.z); proj.project(cam); const x = (proj.x + 1) / 2 * innerWidth; let y = (1 - proj.y) / 2 * innerHeight; e.hidden = proj.z > 1 || x < 0 || x > innerWidth || y > innerHeight + 40; if (e.hidden) return;
    y = clamp(y, roof, innerHeight - 40); if (holeAt[2] && Math.abs(x - holeAt[0]) < 84 + holeAt[2] && y > holeAt[1] - 12 - holeAt[2] * .5 && y - 40 < holeAt[1] + 8 + holeAt[2] * .5) y = Math.max(roof, holeAt[1] - 12 - holeAt[2] * .5); /* a name never covers the hole */ const y0 = y, wide = innerWidth < 620 || innerHeight < 500 ? 84 : 116, high = wide < 100 ? 34 : 42, hit = () => put.some(q => Math.abs(q[0] - x) < wide && Math.abs(q[1] - y) < high); let up2 = 0; while (up2 < 3 && hit()) { y -= high; up2++; } const tight = up2 === 3 || y < roof - 10; if (tight) y = y0; else put.push([x, y]); e.classList.toggle('tight', tight); /* no room for one more name: only the life bar */ e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; tagAt.set(b.id, [x, y]);
    { const c = G.teams ? 't' + p.team : '', u = e.lastChild, w = p.life + '%'; if (e.dataset.t !== c) { e.dataset.t = c; e.classList.remove('t0', 't1'); if (c) e.classList.add(c); } u.hidden = G.kind !== 'hole'; if (u.firstChild.style.width !== w) { u.firstChild.style.width = w; u.dataset.n = Math.ceil(p.life); u.className = p.life < 35 ? 'low' : p.life < 65 ? 'mid' : ''; } } if (e.dataset.of !== p.name + p.look) { e.dataset.of = p.name + p.look; e.querySelector('b').textContent = p.name; e.querySelector('.gem').style.cssText = gem(p.look); const f = e.querySelector('.face').style; f.setProperty('--x', p.char % 8); f.setProperty('--y', p.char >> 3); } e.querySelector('.face').style.setProperty('--r', 1 - p.life / 100); e.querySelector('.face').style.scale = 1 + (1 - p.life / 100) * .5; e.classList.toggle('ouch', ouch?.who === b.p && performance.now() - ouch.t < 900);  });
  follow();
}
function camera(dt) {
  let k = 4;
  if (mode === 'title') { const a = calm ? 0 : Math.sin(time * .12) * .35, wide = innerWidth > 1000; goal.set(1.2 + a, 1.25, 12.6); aimAt.set(wide ? -.9 : cam.aspect < 1 ? 2.6 : 1.2, wide ? 1.35 : cam.aspect < 1 ? -2 : .5, 2); k = 2; }
  else if (G) {
    const b = mine(G); turned = mode === 'aim' ? dampAng(turned, ang, 7, Math.max(0, dt)) : ang; const s = Math.sin(turned), c = -Math.cos(turned);
    if (mode === 'relife' && reborn) { const f = reborn, a = .6 + (calm ? 0 : f.t * .5), d = f.back ? 3.7 - Math.min(1, f.t / f.long) * .9 : 3.4; goal.set(f.x + Math.sin(a) * d, height(f.x, f.z) + 1.25, f.z + Math.cos(a) * d); aimAt.set(f.x, height(f.x, f.z) + .4, f.z); k = 6; }
    else if (mode === 'fight') { // from the side, close when they are close, wider when somebody lies on the ground
      const f = brawl, D = f.D, tall = cam.aspect < 1, gap = D ? D.x[1] - D.x[0] : 6.4, lies = f.low ? [f.low[0], f.low[1]].map(Boolean) : [false, false], span = 2 * Math.tan((tall ? 66 : 50) * Math.PI / 360) * cam.aspect, down = lies[0] || lies[1], mx = f.x + (D ? (D.x[0] + D.x[1]) / 2 : 0) + [f.A, f.B].reduce((n, K, s) => n + (lies[s] ? (s ? 2.8 : -2.8) + (K.g.position.x - f.x - D.x[s]) * .55 : 0), 0), a = calm || !D ? 0 : Math.sin(f.t * .23) * .32, start = D && !calm ? 1 - smooth(-2, 0, D.t) : 0, done = f.end != null && !calm ? smooth(2, 4.5, f.t - f.end) : 0, far = Math.max(tall ? 13 : 13.4, (gap + 4 + (down ? 7 : 0)) / span) * (1 - start * .38 - (calm ? 0 : Math.min(1.2, f.zoom || 0) * .1)) + (f.end != null ? 1 : 0), turnA = a - start * .95 + done * .4;
      goal.set(mx + Math.sin(turnA) * far, lerp(down ? 3.1 : 4.9, 1.7, start), f.z + Math.cos(turnA) * far); aimAt.set(mx, tall ? (down ? 4.4 : 2.9) : lerp(f.end != null ? 5.2 : down ? 4.1 : 4.8, 5, start), f.z); k = down ? 3.4 : 6.5; if (f.step === 'go' && !f.cut2) { f.cut2 = true; if (!calm) { eye.copy(goal); look.copy(aimAt); } } } // it opens low and close, then swings round
    else if (brawl?.step === 'due') { // the broken marble, from close by
      const [x, z, dx, dz] = brawl.spot, t = brawl.t; goal.set(x + dx * .9 - dz * (2.1 + t * .16), height(x, z) + 1.15 + t * .1, z + dz * .9 + dx * (2.1 + t * .16)); aimAt.set(x + dx * Math.min(.8, t * .5), height(x, z) + .5, z + dz * Math.min(.8, t * .5)); k = 9; if (!brawl.cut) { brawl.cut = true; eye.copy(goal); look.copy(aimAt); } }
    else if (isAI() && viewer() !== b) { // your own eyes, watching the other player
      const v = viewer(); let dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz) || 1; if (mode === 'think') watchFront = d < 4 || (dx * Math.sin(ang) - dz * Math.cos(ang)) / d < -.2; if (watchFront) { dx = Math.sin(ang + .55); dz = -Math.cos(ang + .55); d = 1; } const f = Math.max(d + 3.2, 7.5) / d; lastRoll ||= [b.x + dx * f, b.z + dz * f];
      const [x, z] = mode === 'think' ? (lastRoll = [b.x + dx * f, b.z + dz * f]) : lastRoll; const coming = mode === 'think' && !kids[cur().char]?.near; goal.set(clamp(x, -28, 28), coming ? 4 : 3.3, clamp(z, -34, 33)); aimAt.set(b.x, coming ? 2.3 : 1.3 * (mode === 'think') + .7 + (b.h || 0), b.z); k = coming ? 2.5 : 4; }
    else if (mode === 'roll' || mode === 'rest') { // stay where you squat and turn your head after the marble
      lastRoll ||= [goal.x, goal.z]; goal.set(lastRoll[0], 2.9, lastRoll[1]); aimAt.set(b.x, .2 + (b.h || 0) * .8, b.z); k = 6; }
    else if (mode === 'over') { goal.set(0, 3.8, 11); aimAt.set(0, 3.6, -5); k = 3; }
    else { goal.set(b.x - s * 4.9 - c * .7, 3.15 + pow * .3, b.z - c * 4.9 + s * .7); /* a little from the left: the hold is seen from its side, and the line runs free on the right of it */ aimAt.set(b.x + s * 4.6, .95, b.z + c * 4.6); k = 12; }
    goal.y = Math.max(goal.y, height(goal.x, goal.z) + .6);
  }
  const far = G && brawl?.step !== 'due' && (mode === 'roll' || mode === 'rest' || mode === 'think') ? Math.hypot(aimAt.x - eye.x, aimAt.z - eye.z) : 0, wideFov = cam.aspect < 1 ? 66 : 50, fov = far > 9 ? Math.max(24, wideFov * 9 / far) : wideFov; cam.fov = dt < 0 ? fov : damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix();
  if (dt < 0) { eye.copy(goal); look.copy(aimAt); } else for (const a of 'xyz') { eye[a] = damp(eye[a], goal[a], k, dt); look[a] = damp(look[a], aimAt[a], k * 1.2, dt); }
  cam.position.copy(eye); cam.lookAt(look); if (jolt > 0) { const j = jolt * jolt; cam.rotateZ(Math.sin(time * 90) * .02 * j); cam.position.y += Math.sin(time * 120) * .09 * j; cam.position.x += Math.cos(time * 105) * .07 * j; } cam.updateMatrixWorld();
}
function showHand(b, dt) {
  if (isAI() && (mode === 'think' || mode === 'roll' || mode === 'rest')) { if (mode === 'think') { const k = kids[cur().char]; k?.shootFrom(b, ang, pow); take(b, k?.g.visible && k.near ? k.holds(HELD) : null, dt, k?.goli); } hand.visible = false; return; }
  flick += dt; if (mode === 'aim' || mode === 'think') { hand.visible = !isAI() && eye.distanceToSquared(goal) < 1.7; /* not while the camera is still on its way: you would look into your own sleeve */ hand.position.set(b.x, height(b.x, b.z), b.z); hand.rotation.y = Math.PI - ang; hand.userData.pull(pow); hand.updateMatrixWorld(); take(b, hand.visible ? hand.localToWorld(HELD.copy(hand.userData.marble)) : null, dt, hand.userData.goli); }
  else if (mode === 'roll') { const t = flick / .5; hand.userData.pull(pow, t < .12 ? t / .12 : 1 + smooth(.12, .7, t)); if (t > 1) { hand.position.y += dt * 5; hand.translateZ(-dt * 9); if (t > 2) hand.visible = false; } }
}
function pad() { const e = $('#pad'); e.hidden = false; $('#deg').textContent = Math.round(el * 57.3) + '°'; const d = pow * PULL(); $('#knob').style.transform = `translateY(${d}px)`; $('#track i').style.height = d + 44 + 'px'; $('#pct').textContent = pow > .05 ? `${Math.round(pow * 100)}%` : 'Power'; { const on = pulling(), c = $('#bCancel'); c.hidden = !on; c.classList.toggle('hot', !!drag?.off); if (on && drag && pow <= .05) $('#pct').textContent = '0% Cancel'; } $('#say').textContent = pow > .05 ? 'Let go to shoot' : drag ? 'Let go to cancel' : touch ? 'Pull down' : 'Pull down or hold Space'; e.classList.toggle('demo', shots < 2 && !drag && pow < .02); e.classList.toggle('known', shots > 1 && pow <= .05 && !drag); }
const there = () => { const k = kids[cur().char]; if (!k?.g.visible || k.near) return true; if (wait > -2.5) return false; k.jump(); return true; }; // the other player has walked up to the marble
function catchUp() { const m = shotsIn.at(-1); shotsIn.length = 0; load(m.after); seq = m.seq; sync(G.balls); G.players.forEach((_, i) => wear(i)); if (G.pend != null && ruleIn?.from === seq) return judged(); G.over ? over() : turn(); } // this window was asleep
function tick(real, gone = real) {
  if (G) timer(gone); else $('#time').hidden = true;
  slow = Math.max(0, slow - real); jolt = Math.max(0, jolt - real * 2.2); const dt = slow > 0 ? real * .22 : real; time += dt; effects(dt); setSky(G?.sky); sunMove(real); sky.tick(real, G?.sky || airNow, eye, watch, mode === 'fight' ? 1 : 0); world.tick(calm ? 0 : time, sky.now.blow, AIR.uWd.value); snd.weather(sky.now.blow, sky.now.rain, sky.now.wet); news(); stand?.tick(calm ? 0 : time, real);
  if (G && !paused) {
    if (brawl?.step === 'due') brawl.t += real;
    const b = mine(G);
    if (mode === 'aim') { const turnK = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); const upK = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); held = turnK || upK ? held + dt : 0; const quick = lerp(.12, 1, smooth(.1, 1.1, held)) + 1.6 * smooth(1, 2, held); ang += turnK * dt * lerp(.8, .3, pow) * quick; tilt(upK * dt * .7 * Math.max(.4, quick)); if (keys.Space && !drag) { charge += dt; pow = .5 - .5 * Math.cos(charge * 1.9); } pad(); aimHelp(b); if (room) { if (shotsIn.length) { const m = shotsIn[0]; cancel(); ang = m.a; pow = m.p; el = m.e; toast('Too slow!', 'The computer shot for you', 'hit'); shoot(); } else net.aim(ang, pow, el); } }
    else if (mode === 'think' && room) { // an online friend: show their aim, then their shot
      const m = shotsIn[0], w = m || (seen.on ? seen : null); if (w) { ang = dampAng(ang, w.a, 9, dt); pow = damp(pow, w.p, 9, dt); } wait -= dt; if (m && wait < .4 && (there() || shotsIn.length > 2)) { if (shotsIn.length > 2) catchUp(); else { ang = m.a; pow = m.p; el = m.e; seen.on = false; shoot(); } } }
    else if (mode === 'think') { wait -= dt; if (!plan) { if (wait < .5) { plan = think(forAI(G), +opt.skill); wait = 1.7; el = 0; } } else { ang = dampAng(ang, plan.a, 5, dt); if (wait < 1) pow = plan.p * smooth(1, .15, wait) || plan.p * (1 - smooth(.15, 1, wait)); if (wait <= 0 && there()) { ang = plan.a; pow = plan.p; el = plan.e || 0; shoot(); } } }
    else if (mode === 'roll') rolled(dt); else if (mode === 'rest' && (wait -= dt) <= 0) { if (!brawl) finish(); else if (room && !shotsIn.length) finish(); else { if (!room) settled = settle(G); if ((room ? shotsIn[0].after : G).pend != null) askFight(); else { brawl = null; finish(); } } } else if (mode === 'relife') relife(dt); else if (mode === 'fight') fighting(dt);
    if (G) showHand(mine(G), dt);
  }
  if (G && mode !== 'over') { const b = mine(G) || G.balls[0] || HOLE; watch.set(b.x, 0, b.z); mode === 'fight' ? world.follow(brawl.x, brawl.z) : world.follow(b.x, b.z); } else watch.set(1, 0, 11);
  kids.forEach((k, i) => k.tick(calm ? 0 : time, dt, watch)); camera(real); clear(); layStones(); markHole(); tags(); snd.ambience(real, mode === 'fight');
  let live = false; for (let i = 0; i < DUST; i++) { const v = dust.v[i], j = i * 3; if (dust.p[j + 1] < -9) continue; live = true; v[1] -= 7 * dt; dust.p[j] += v[0] * dt; dust.p[j + 1] += v[1] * dt; dust.p[j + 2] += v[2] * dt; if (v[1] < 0 && dust.p[j + 1] < height(dust.p[j], dust.p[j + 2])) dust.p[j + 1] = -99; } if (live) dustGeo.attributes.position.needsUpdate = true;
  sand.flush();
}
// Smoothness: the usual frame time decides how many pixels are drawn. One slow frame (another program, a new picture) never makes the game blurry.
let odd = false, prev = 0, calmFor = 0, tried = 0; const ft = []; function frame(now) {
  requestAnimationFrame(frame); const raw = (now - prev) / 1000, dt = Math.min(.05, raw || .016); prev = now; tick(dt, room ? raw : Math.min(raw, .25)); if (odd = !odd) gl.shadowMap.needsUpdate = true; view.render(scene, cam); // shadows are drawn anew on every second frame
  if (raw > .25) return void (ft.length = 0); ft.push(raw); if (ft.length < 90) return; const usual = ft.sort((a, b) => a - b)[45], stuck = ft[86] > .05; ft.length = 0;
  if ((usual > 1 / 48 || stuck) && view.level > 1) { view.less(); calmFor = 0; } /* first the contact shading goes, then pixels */ else if ((usual > 1 / 48 || stuck) && scaleDown > .55) { if (scaleDown < .7 && view.level) view.less(); if (calmFor) tried++; scaleDown = Math.max(.55, scaleDown * .88); calmFor = 0; resize(); }
  else if (!stuck && usual < 1 / 57 && scaleDown < 1 && tried < 2 && ++calmFor > 8) { scaleDown = Math.min(1, scaleDown / .88); calmFor = 1; resize(); }
}

// ---------- keep a match through a page reload ----------
let kept = null; const hot = window.claude?.hot; function remember() { kept = G && !G.over && !room ? { G: JSON.parse(JSON.stringify(G)), shots } : null; } hot?.snapshot?.(() => kept || {});
const breathe = () => new Promise(r => setTimeout(r, 16));
async function boot(old) {
  await breathe(); try { await Promise.race([Promise.all([document.fonts.load('800 40px "Baloo Thambi 2"', 'அஆ'), document.fonts.load('800 40px "Baloo Thambi 2"', 'AB')]), new Promise(r => setTimeout(r, 1500))]); } catch {} /* the painted signs use this letter shape */ world = buildWorld(scene); world.show(opt.map); stand = makeStage(scene, world); shards.warm(v3(1, .5, 6)); arms.warm(v3(1, .5, 6)); fx.warm(v3(1, .5, 6)); stand.open(0, 0); chipMesh.count = 1; await breathe(); sand = new Sand(gl); scene.add(sand.mesh); sky = makeWeather(scene, world, sand, { phone: touch, calm }); sky.onThunder(snd.thunder); sky.settle(airNow, [HOLE]); await breathe();
  hand = makeHand(); hand.visible = false; scene.add(hand); await breathe(); for (const t of [opt.team[0], ...foes().slice(0, 2)]) { person(t.char); await breathe(); }
  $('#go').disabled = false; await online(); title(); comeBack(true); camera(-1); view.warm(scene, cam); /* every material, also those behind the camera, so that nothing has to stop for it later */ await breathe(); view.render(scene, cam); shards.clear(); fx.clear(); arms.clear(); stand.close(); chipMesh.count = CHIPS; await breathe(); if (old?.G) { G = old.G; people(); shots = old.shots; opt.kind = G.kind; snd.mute(!opt.sound); open(); } camera(-1); requestAnimationFrame(frame);
}
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
if (location.hash === '#test') window.goli = { sky(k, o) { Object.assign(G ? G.sky = newSky(k, 1, G.sky) : Object.assign(airNow, newSky(k, 1)), o); sky.settle(G?.sky || airNow, activePits()); return sky; }, get three() { return { gl, scene, cam, sand, world, kids, shards, stand, fx }; }, get people() { return kids.filter(k => k.g.visible).length; }, breakIt(i) { const b = mine(G, i), p = G.players[i]; p.life = 0; p.out = true; b.dead = true; p.grave = [b.x, b.z]; (G.fell ||= []).push(i); struck({ who: i, d: 50, broken: true, ball: b }, mine(G), b, 20); }, rage(i, v) { G.players[i].life = v; }, get duel() { return brawl?.D; }, get s() { return { mode, seq, ang, pow, G, paused, info: gl.info.render }; }, reset() { sync(G.balls); turn(); }, tick(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); view.render(scene, cam); }, get view() { return view; } };
// ---------- phones ----------
{ const b = $('#full'), root = document.documentElement; if (touch && document.fullscreenEnabled && root.requestFullscreen) { b.hidden = false; b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); addEventListener('fullscreenchange', () => { b.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }); } }
for (const t of ['gesturestart', 'gesturechange']) addEventListener(t, e => e.preventDefault(), { passive: false }); // iPhone: two fingers must not zoom the page while playing
addEventListener('orientationchange', () => setTimeout(resize, 300));
