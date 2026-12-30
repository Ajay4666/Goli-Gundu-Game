import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, noise, fbm, ridge, rng } from './util.js';
import { WORLD, TOWN, BEACONS, CRATER, SHRINES, ROADS, PLACES, FORMS, HAMLETS } from './data.js';
const V3 = THREE.Vector3, C = c => new THREE.Color(c), N = 448, CELL = WORLD / N, R = rng(9203);
export const H = new Float32Array((N + 1) * (N + 1));
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const pathD = (x, z, p) => { let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, segD(x, z, p[i - 1], p[i])); return d; };
export const roadD = (x, z) => { let d = 1e9; for (const p of ROADS) d = Math.min(d, pathD(x, z, p)); return d + noise(x * .07, z * .07) * 1.6; };
const RIVER = [[-120,-90],[-150,-10],[-140,80],[-190,150],[-250,220],[-330,330],[-420,430]];
export const dune = (x, z) => smooth(190, 120, Math.hypot(x - 400, (z - 80) * .9) + noise(x * .02, z * .02) * 30);
const mtn = (x, z) => smooth(250, 20, Math.hypot(x + 90, z + 370));

function rawH(x, z) {
  const d = Math.hypot(x, z) / 640 + noise(x * .006, z * .006) * .1, m = smooth(.92, .66, d);
  let h = lerp(-20, 7 + fbm(x * .006, z * .006, 5) * 17, m) + m * 3;
  const k = mtn(x, z); h += k * k * (95 + ridge(x * .011, z * .011, 5) * 62) - k * 12;
  const u = dune(x, z) * m; h = lerp(h, 9 + Math.pow(1 - Math.abs(noise(x * .013 + z * .004, z * .02)), 2) * 13 + noise(x * .06, z * .06), u);
  h += smooth(150, 40, Math.hypot(x + 400, z + 140)) * (6 + noise(x * .03, z * .03) * 6);
  h = lerp(h, Math.min(h, -4.5), smooth(22, 7, pathD(x, z, RIVER) + noise(x * .05, z * .05) * 5));
  const l = Math.hypot(x + 270, z - 235) + noise(x * .03, z * .03) * 16; h = lerp(h, -9, smooth(108, 78, l));
  const c = Math.hypot(x - CRATER.x, z - CRATER.z); if (c < 150) { h = lerp(h, 22, smooth(150, 100, c)); h += smooth(125, 84, c) * smooth(56, 80, c) * (17 + noise(x * .05, z * .05) * 9); h = lerp(h, 14, smooth(80, 58, c)); }
  return h;
}
const pads = [[TOWN.x, TOWN.z, 78, 5.5, 40]];
for (const b of BEACONS) pads.push([b.x, b.z, 11, b.id === 'mere' ? 3 : b.id === 'peak' ? 96 : null, 16]);
for (const s of SHRINES) pads.push([s.x, s.z, 8, null, 14]);
for (const p of PLACES) if (['ship', 'mill', 'fair', 'mine', 'dome', 'light', 'ruin'].includes(p.id)) pads.push([p.x, p.z, p.r * .7, p.id === 'light' ? 13 : null, 24]);
for (const [, x, z] of HAMLETS) pads.push([x, z, 27, null, 22]);
for (const p of pads) if (p[3] == null) p[3] = Math.max(3.2, rawH(p[0], p[1]));
function genH(x, z) {
  let h = rawH(x, z);
  for (const [px, pz, r, ph, f] of pads) { const d = Math.hypot(x - px, z - pz); if (d < r + f) h = lerp(h, ph + noise(x * .05, z * .05) * .25, smooth(r + f, r, d)); }
  return h;
}
/** Exact height of the rendered terrain triangle under (x, z). */
export function height(x, z) {
  const u = clamp((x / WORLD + .5) * N, 0, N - .001), v = clamp((z / WORLD + .5) * N, 0, N - .001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, W = N + 1;
  const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i], d = H[(j + 1) * W + i + 1];
  return fx + fz < 1 ? a + fx * (b - a) + fz * (c - a) : d + (1 - fx) * (c - d) + (1 - fz) * (b - d);
}
export const normalAt = (x, z, o = new V3()) => o.set(height(x - 1.5, z) - height(x + 1.5, z), 3, height(x, z - 1.5) - height(x, z + 1.5)).normalize();

// ---------- colliders: upright cylinders you can bump into or stand on, and flat platforms ----------
const grid = new Map(), key = (x, z) => ((x + 800) / 12 | 0) * 1000 + ((z + 800) / 12 | 0);
export function collider(x, z, r, y0, y1) { const c = { x, z, r, y0, y1 }; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(x + i * Math.min(r + 3, 12), z + j * Math.min(r + 3, 12)); const l = grid.get(k) || grid.set(k, []).get(k); if (!l.includes(c)) l.push(c); } return c; }
/** Axis-aligned box. `flat` slabs (roofs, floors) can be stood on and stop bullets but never push sideways. */
export function boxCollider(x, z, hx, hz, y0, y1, flat = false) { const c = { x, z, hx, hz, r: Math.max(hx, hz), y0, y1, flat }; for (let u = x - hx - 4; u < x + hx + 16; u += 12) for (let v = z - hz - 4; v < z + hz + 16; v += 12) { const k = key(Math.min(u, x + hx + 4), Math.min(v, z + hz + 4)), l = grid.get(k) || grid.set(k, []).get(k); if (!l.includes(c)) l.push(c); } return c; }
export function dropCollider(c) { for (const l of grid.values()) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } }
const inside = (c, x, z, m = 0) => c.hx ? Math.abs(x - c.x) < c.hx + m && Math.abs(z - c.z) < c.hz + m : Math.hypot(x - c.x, z - c.z) < c.r + m;
export const hit = (p, m = 0) => near(p.x, p.z).some(c => (c.hx || c.r > .28) && p.y > c.y0 && p.y < c.y1 && inside(c, p.x, p.z, m));
/** Distance along unit vector d to the first solid thing, up to max. */
export function ray(o, d, max) {
  let best = max; const seen = new Set();
  for (let t = 0; t < best + 6; t += 5) for (const c of near(o.x + d.x * t, o.z + d.z * t)) { if (seen.has(c)) continue; seen.add(c); let a = 0, b = best;
    if (c.hx) { for (const [p, q, lo, hi] of [[o.x, d.x, c.x - c.hx, c.x + c.hx], [o.y, d.y, c.y0, c.y1], [o.z, d.z, c.z - c.hz, c.z + c.hz]]) { if (Math.abs(q) < 1e-6) { if (p < lo || p > hi) { a = 1; b = 0; break; } continue; } const u = (lo - p) / q, v = (hi - p) / q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } if (a < b && a < best) best = a; }
    else { const x = o.x - c.x, z = o.z - c.z, A = d.x * d.x + d.z * d.z, B = x * d.x + z * d.z, D = B * B - A * (x * x + z * z - c.r * c.r); if (D < 0 || A < 1e-8) continue; const u = (-B - Math.sqrt(D)) / A, y = o.y + d.y * u; if (u > 0 && u < best && y > c.y0 && y < c.y1) best = u; } }
  for (let t = 1; t < best; t += t < 60 ? 1 : 2) if (o.y + d.y * t < height(o.x + d.x * t, o.z + d.z * t)) return t; return best;
}
export const near = (x, z) => grid.get(key(x, z)) || [];
export const platforms = [];
export function ground(x, z, y) {
  let g = height(x, z);
  for (const c of near(x, z)) if (y > c.y1 - 1 && c.y1 > g && inside(c, x, z, c.flat ? 0 : .15)) g = c.y1;
  for (const p of platforms) { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.a), s = Math.sin(p.a); if (Math.abs(dx * c - dz * s) < p.w && Math.abs(dx * s + dz * c) < p.d && y > p.y - 1.4 && p.y > g) g = p.y; }
  return g;
}
export function pushOut(p, r, tall = 1.8) { let any = false; for (const c of near(p.x, p.z)) { if (c.flat || p.y > c.y1 - .5 || p.y + tall < c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z; if (c.hx) { const ox = c.hx + r - Math.abs(dx), oz = c.hz + r - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; any = true; if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; continue; } const d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { any = true; p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } } return any; }

// ---------- textures ----------
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export const noiseTex = (() => { // rg = slope, b = broad noise, a = fine noise
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = noise(x / 32, y / 32, 8) * .5 + noise(x / 16, y / 16, 16) * .28 + noise(x / 8, y / 8, 32) * .2 + noise(x / 4, y / 4, 64) * .16;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, q = h[y * S + x]; d[i] = clamp(.5 - (h[y * S + (x + 1) % S] - q) * 2.4) * 255; d[i + 1] = clamp(.5 - (h[((y + 1) % S) * S + x] - q) * 2.4) * 255; d[i + 2] = clamp(q * .7 + .5) * 255; d[i + 3] = clamp(noise(x / 3.2, y / 3.2, 80) * .5 + .5) * 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const plank = canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(28 28% ${34 + R() * 10}%)`; g.fillRect(i * 32, 0, 32, h); for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(30,16,8,${.08 + R() * .2})`; g.beginPath(); const x = i * 32 + R() * 32; g.moveTo(x, 0); g.bezierCurveTo(x + 4, 80, x - 4, 170, x, h); g.stroke(); } g.fillStyle = '#1b0f08'; g.fillRect(i * 32, 0, 2, h); } });
const stone = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#77716a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const l = 48 + R() * 16; g.fillStyle = `hsl(${30 + R() * 14} 10% ${l + 16}%)`; g.beginPath(); g.roundRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28, 6); g.fill(); for (let k = 0; k < 24; k++) { g.fillStyle = `rgba(${R() < .5 ? '20,18,16' : '255,250,240'},.09)`; g.fillRect(x * 64 + (y % 2) * 32 + 4 + R() * 54, y * 32 + 4 + R() * 24, 3, 2); } } });
const plaster = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#eee3d0'; g.fillRect(0, 0, w, h); for (let k = 0; k < 1600; k++) { g.fillStyle = `rgba(${R() < .5 ? '110,86,60' : '255,255,255'},${R() * .09})`; const s = 2 + R() * 16; g.fillRect(R() * w, R() * h, s, s * .6); } });
const tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); for (let y = 0; y < 9; y++) for (let x = -1; x < 9; x++) { g.fillStyle = `hsl(0 0% ${66 + R() * 26}%)`; g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 + 1, y * 32 - 8, 30, 37, [0, 0, 13, 13]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke(); } });
const leafTex = canvasTex(256, 256, (g, w) => { for (let i = 0; i < 95; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 98; g.save(); g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.rotate(R() * 6.28); g.fillStyle = `hsl(0 0% ${60 + R() * 38}%)`; g.beginPath(); g.moveTo(-17, 0); g.quadraticCurveTo(0, -11, 17, 0); g.quadraticCurveTo(0, 11, -17, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-15, 0); g.lineTo(15, 0); g.stroke(); g.restore(); } });
const needleTex = canvasTex(256, 256, (g, w, h) => { g.lineCap = 'round'; for (const b of [-.5, -.25, 0, .25, .5]) { g.save(); g.translate(w / 2, 6); g.rotate(b); const L = 235 - Math.abs(b) * 110; g.strokeStyle = '#6b5a48'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke(); g.lineWidth = 3.2; for (let y = 12; y < L; y += 4) for (const s of [-1, 1]) { g.strokeStyle = `hsl(0 0% ${58 + R() * 40}%)`; g.beginPath(); g.moveTo(0, y); g.lineTo(s * (24 - y * .05), y + 15); g.stroke(); } g.restore(); } });
const frondTex = canvasTex(128, 256, (g, w, h) => { g.lineWidth = 6; for (let y = 4; y < h - 8; y += 7) for (const s of [-1, 1]) { g.strokeStyle = `hsl(0 0% ${62 + R() * 34}%)`; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * 58 * Math.sin(Math.min(1, (h - y) / 120) * 1.5), y + 22); g.stroke(); } g.fillStyle = '#ddd'; g.fillRect(w / 2 - 2, 0, 5, h); });

export const uTime = { value: 0 }, uSunDir = { value: new V3(0, 1, 0) }, uSunCol = { value: C('#fff') }, uHor = { value: C('#fff') }, uZen = { value: C('#fff') }, uCam = { value: new V3() }, uNight = { value: 0 }, uAmb = { value: C('#fff') };

export const M = {
  plank: new THREE.MeshStandardMaterial({ map: plank, roughness: .85, vertexColors: true }), stone: new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 2, roughness: .95, vertexColors: true }),
  plaster: new THREE.MeshStandardMaterial({ map: plaster, roughness: .95, vertexColors: true }), tiles: new THREE.MeshStandardMaterial({ map: tiles, bumpMap: tiles, bumpScale: 3, roughness: .75, vertexColors: true, side: THREE.DoubleSide }),
  plain: new THREE.MeshStandardMaterial({ roughness: .7, vertexColors: true, side: THREE.DoubleSide }), metal: new THREE.MeshStandardMaterial({ roughness: .4, metalness: .6, vertexColors: true }),
  lit: new THREE.MeshStandardMaterial({ color: '#ffcf8a', emissive: '#ff9c3f', emissiveIntensity: .3, roughness: .3 }),
};
const bag = {};
const Mx = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(1, 1, 1));
function tint(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = C(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export function put(mat, g, m, c = '#ffffff') { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); tint(g, c); if (m) g.applyMatrix4(m); const p = g.attributes.position; g.computeBoundingBox(); const k = mat + '|' + Math.round(g.boundingBox.min.x / 180) + '|' + Math.round(g.boundingBox.min.z / 180); (bag[k] ||= []).push(g); }
function box(w, h, d, s = 3) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const [a, b] = dim[i >> 2]; u.setXY(i, u.getX(i) * a / s, u.getY(i) * b / s); } return g; }
function cyl(r0, r1, h, n = 14, s = 3) { const g = new THREE.CylinderGeometry(r0, r1, h, n), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(6.28 * r1 / s)), u.getY(i) * h / s); return g; }

export const houses = [];
/** A house you can walk into: two doors, windows to shoot from, and sometimes stairs to a flat roof. */
function house(x, z, a, w, d, h, roof, wall = '#ffffff') {
  const turn = Math.round(a / (Math.PI / 2)) & 3, A = turn * Math.PI / 2; w = Math.max(7.5, w + 1); d = Math.max(8.5, d + .5); h = 3.4; const y = Math.max(height(x, z), height(x + 3, z + 3), height(x - 3, z - 3)) + .12, B = Mx(x, y, z, A), at = (X, Y, Z, ry, rx, rz) => B.clone().multiply(Mx(X, Y, Z, ry, rx, rz)), c = Math.round(Math.cos(A)), n = Math.round(Math.sin(A)), world = (X, Z) => [x + X * c + Z * n, z - X * n + Z * c], beam = '#a88468';
  const solid = (X, Z, W, D, y0, y1, flat) => { const [u, v] = world(X, Z); return c ? boxCollider(u, v, W / 2, D / 2, y + y0, y + y1, flat) : boxCollider(u, v, D / 2, W / 2, y + y0, y + y1, flat); };
  const slab = (X, Z, W, D, y0, y1, m = 'plaster', col = wall) => { put(m, box(W, y1 - y0, D), at(X, (y0 + y1) / 2, Z), col); solid(X, Z, W, D, y0, y1); };
  put('stone', box(w + .5, 1.6, d + .5), at(0, -.8, 0)); put('plank', box(w, .06, d), at(0, .02, 0), '#c8a888'); solid(0, 0, w + .5, d + .5, -1.6, .05, true);
  const T = .24, g = .85, win = .75; for (const s of [-1, 1]) { const Z = s * (d / 2 - T / 2), L = w / 2 - g; for (const q of [-1, 1]) { const X = q * (g + L / 2); slab(X, Z, L, T, 0, 1); slab(X, Z, L, T, 2.25, h); slab(q * (g + (L / 2 - win) / 2), Z, L / 2 - win, T, 1, 2.25); slab(q * (w / 2 - (L / 2 - win) / 2), Z, L / 2 - win, T, 1, 2.25); put('plank', box(win * 2 + .2, .1, .4), at(X, 1.02, Z), beam); } slab(0, Z, g * 2, T, 2.4, h); for (const q of [-1, 1]) put('plank', box(.14, 2.4, .34), at(q * g, 1.2, Z), beam);
    const X = s * (w / 2 - T / 2), D = d - T * 2; slab(X, 0, T, D, 0, 1); slab(X, 0, T, D, 2.25, h); slab(X, 0, T, D * .2, 1, 2.25); for (const q of [-1, 1]) slab(X, q * D * .42, T, D * .16, 1, 2.25); for (const q of [-1, 1]) put('plank', box(.3, h, .3), at(s * w / 2, h / 2, q * d / 2), beam); }
  // a dividing wall and a table for cover inside
  slab(-w * .22, -.3, w * .5, .16, 0, h - .1, 'plaster', '#f4e8d8'); slab(w * .22, d * .24, 1.5, .8, 0, .85, 'plank', '#a07858');
  if (R() < .5) { put('plank', box(w + .4, .22, d + .4), at(0, h + .11, 0), '#b09a88'); solid(0, 0, w + .4, d + .4, h, h + .22, true); for (const s of [-1, 1]) { slab(0, s * (d / 2 + .05), w + .3, .2, h + .2, h + .95); if (s < 0) slab(s * (w / 2 + .05), 0, .2, d, h + .2, h + .95); else slab(w / 2 + .05, -1.2, .2, d - 2.6, h + .2, h + .95); } for (let i = 0; i < 11; i++) { const Z = -d / 2 + 1 + i * ((d - 2.2) / 10), t = (i + 1) * (h + .2) / 11; put('plank', box(1.2, .14, (d - 2.2) / 10 + .06), at(w / 2 + .75, t - .07, Z), '#b89878'); solid(w / 2 + .75, Z, 1.25, (d - 2.2) / 10 + .06, t - .3, t, true); } put('plank', box(.12, .12, d), at(w / 2 + 1.32, h * .5, 0, 0, -Math.atan2(h, d)), beam); }
  else { const rh = w * .42, L = Math.hypot(w / 2 + .5, rh), an = Math.atan2(rh, w / 2 + .1); put('plank', box(w, .14, d), at(0, h + .05, 0), '#b09a88'); for (const s of [-1, 1]) { put('tiles', box(L + .15, .16, d + 1.1, 2.2), at(s * (w / 4 + .18), h + rh / 2 + .1, 0, 0, 0, -s * an), roof); const t = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]); put('plaster', new THREE.ShapeGeometry(t), at(0, h, s * (d / 2 - .02), s > 0 ? 0 : Math.PI), wall); } solid(0, 0, w, d, h, h + rh * .5, true); solid(0, 0, w * .5, d, h, h + rh * .85, true); }
  put('lit', new THREE.BoxGeometry(.5, .08, .5), at(w * .2, h - .06, -d * .2));
  const H = { x, z, y, doors: [world(0, d / 2 + 1.6), world(0, -d / 2 - 1.6)], rooms: [world(w * .24, -d * .28), world(-w * .26, d * .28), world(w * .3, d * .4)], inside: (X, Z) => Math.abs((X - x) * c - (Z - z) * n) < w / 2 && Math.abs((X - x) * n + (Z - z) * c) < d / 2 }; houses.push(H);
}
export const lamps = [];
function lampPost(x, z) { const y = height(x, z); put('metal', cyl(.07, .11, 3.4, 8), Mx(x, y + 1.7, z), '#2c2a30'); put('metal', cyl(.34, .1, .16, 8), Mx(x, y + 3.95, z), '#2c2a30'); put('lit', cyl(.2, .15, .5, 8), Mx(x, y + 3.6, z)); lamps.push(new V3(x, y + 3.6, z)); collider(x, z, .15, y, y + 3.8); }
function fence(pts) { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 2.5); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = height(x, z), an = Math.atan2(b[0] - a[0], b[1] - a[1]); put('plank', box(.14, 1.2, .14), Mx(x, y + .5, z)); for (const Y of [.45, .9]) put('plank', box(.07, .12, L / n + .1), Mx(x, y + Y, z, an)); } } }

export const spinners = [];
function places(scene) {
  const P = Object.fromEntries(PLACES.map(p => [p.id, p])), roofs = ['#a5452f', '#7e3b36', '#b4693a', '#4d5a6e', '#8c4a2a'], walls = ['#ffffff', '#f7dcc0', '#e8c9a8', '#dfe6e0', '#f3cfc0'];
  // Copper Bend: two rings of houses round a square
  let n = 0; for (const [rad, cnt, off] of [[32, 8, .2], [60, 13, .05]]) for (let i = 0; i < cnt; i++) { const a = i / cnt * 6.283 + off, x = Math.sin(a) * rad, z = 40 + Math.cos(a) * rad; if (roadD(x, z) < 7.5) continue; n++; house(x, z, a + Math.PI, 6 + R() * 2, 7 + R() * 4, R() < .5 ? 3.2 : 5.4, roofs[n % 5], walls[(n * 3) % 5]); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .13; lampPost(Math.sin(a) * (i % 2 ? 21 : 45), 40 + Math.cos(a) * (i % 2 ? 21 : 45)); }
  const ty = height(0, 40); put('stone', cyl(4.2, 4.6, 1, 20), Mx(0, ty + .4, 40)); put('stone', cyl(3.6, 3.8, .2, 20), Mx(0, ty + .85, 40), '#8fb0b8'); put('stone', cyl(.5, .8, 3.4, 10), Mx(0, ty + 2, 40)); put('lit', new THREE.IcosahedronGeometry(.6, 1), Mx(0, ty + 4.2, 40)); collider(0, 40, 4.5, ty - 1, ty + 1);
  [['#b8433a', 14, 46], ['#d99a3d', -13, 32], ['#3f7a80', -11, 53], ['#8a4a78', 12, 57]].forEach(([c, x, z]) => { const y = height(x, z), a = Math.atan2(-x, 40 - z); const B = Mx(x, y, z, a), at = (X, Y, Z, rx = 0) => B.clone().multiply(Mx(X, Y, Z, 0, rx)); put('plank', box(3.6, .9, 1.4), at(0, .5, 0)); for (const s of [-1.7, 1.7]) for (const t of [-1, 1]) put('plank', box(.12, 2.7, .12), at(s, 1.35, t)); for (let i = 0; i < 6; i++) put('plain', new THREE.BoxGeometry(.66, .06, 2.9), at(-1.65 + i * .66, 2.75, 0, .22), i % 2 ? '#f4e6d0' : c); for (let i = 0; i < 9; i++) put('plain', new THREE.IcosahedronGeometry(.17, 1), at(-1.4 + i * .35, 1.05, (i % 3) * .3 - .3), ['#d8452e', '#e8b23a', '#7fa043'][i % 3]); collider(x, z, 1.8, y, y + 2.6); });
  // bridge over the river on the west road
  { const x = -146, z = 4, y = 3.4; put('plank', box(38, .4, 6), Mx(x, y - .2, z, -.25)); platforms.push({ x, z, a: -.25, w: 19, d: 3, y }); for (const s of [-1, 1]) { put('plank', box(38, .16, .16), Mx(x + Math.sin(-.25) * 2.9 * s, y + 1, z + Math.cos(-.25) * 2.9 * s, -.25)); for (let i = -7; i <= 7; i++) put('plank', box(.2, 1.3, .2), Mx(x + i * 2.6 * Math.cos(.25) + Math.sin(-.25) * 2.9 * s, y + .4, z + i * 2.6 * Math.sin(.25) + Math.cos(-.25) * 2.9 * s, -.25)); } for (const i of [-9, 0, 9]) put('stone', box(2, 11, 5), Mx(x + i * .97, y - 5.8, z + i * .25, -.25)); }
  // the ship the core came from, nose down in the dirt
  { const p = P.ship, y = height(p.x, p.z), B = Mx(p.x, y + 2, p.z, .8, .28, .2), at = (...a) => B.clone().multiply(Mx(...a)); const hull = new THREE.SphereGeometry(1, 28, 18); hull.scale(5, 3, 13); put('metal', hull, at(0, 0, 0), '#b9c0c4'); for (const z of [-7, -2, 3, 8]) put('metal', new THREE.TorusGeometry(5.05 * Math.sqrt(1 - (z / 13) ** 2), .22, 8, 32).scale(1, .62, 1), at(0, 0, z), '#c8743c'); for (const q of [-1, 1]) { put('metal', box(9, .4, 5), at(q * 7, 0, -4, q * .5, 0, q * .2), '#8a9298'); put('metal', cyl(1.3, 1.7, 6, 14), at(q * 4, .6, -10, 0, 1.571), '#5a6066'); put('lit', cyl(1.1, 1.1, .3, 14), at(q * 4, .6, -13.1, 0, 1.571)); } const dome = new THREE.SphereGeometry(2, 18, 12); put('metal', dome, at(0, 2.2, 5), '#2f5a6a'); for (const o of [-8, 0, 8]) collider(p.x + Math.sin(.8) * o, p.z + Math.cos(.8) * o, 4.6, y - 4, y + 4); }
  // farm: three windmills, fields and fences
  { const p = P.mill; for (const [ox, oz, s] of [[-18, -14, 1], [16, -8, 1.15], [2, 19, .9]]) { const x = p.x + ox, z = p.z + oz, y = height(x, z); put('plaster', cyl(2.1 * s, 3.4 * s, 11 * s, 12), Mx(x, y + 5.4 * s, z)); put('tiles', new THREE.ConeGeometry(2.7 * s, 3 * s, 12), Mx(x, y + 12.3 * s, z), '#8c4a2a'); put('plank', box(1.3, 2.3, .3), Mx(x, y + 1.1, z + 3.3 * s)); collider(x, z, 3.2 * s, y - 1, y + 12 * s);
      const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.rotation.z = i * Math.PI / 2; const a = new THREE.Mesh(tint(box(.18, 8.5 * s, .18), '#ffffff'), M.plank); a.position.y = 4.2 * s; const c = new THREE.Mesh(tint(new THREE.PlaneGeometry(1.7 * s, 6.4 * s, 4, 12), '#f4ead6'), M.plain); c.position.set(.95 * s, 5 * s, .05); a.castShadow = c.castShadow = true; q.add(a, c); g.add(q); } g.position.set(x, y + 10.6 * s, z + 3 * s); scene.add(g); spinners.push([g, .5 + R() * .3]); }
    house(p.x - 24, p.z + 16, 2, 6.5, 10, 3.2, '#a5452f'); const f = 34; fence([[p.x - f, p.z - f], [p.x + f, p.z - f], [p.x + f, p.z + 6]]); fence([[p.x + f, p.z + 18], [p.x + f, p.z + f], [p.x - f, p.z + f]]);
    for (let i = 0; i < 12; i++) { const x = p.x + 8 + (i % 4) * 5, z = p.z + 4 + (i / 4 | 0) * 6 + 6, y = height(x, z); put('plain', cyl(.9, .9, 1.4, 14), Mx(x, y + .8, z, i, 0, 1.57), '#d9b25a'); collider(x, z, .9, y, y + 1.7); } }
  // fair: a stopped wheel, striped tents, bunting
  { const p = P.fair, y = height(p.x, p.z), g = new THREE.Group(), Rr = 15; for (const s of [-1.4, 1.4]) { const t = new THREE.Mesh(tint(new THREE.TorusGeometry(Rr, .2, 6, 48), '#d8c7b0'), M.metal); t.position.z = s; g.add(t); } for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = new THREE.Mesh(tint(new THREE.BoxGeometry(.18, Rr * 2, .18), '#b7473c'), M.metal); q.rotation.z = a; q.position.z = i % 2 ? 1.4 : -1.4; const c = new THREE.Mesh(tint(new THREE.SphereGeometry(1.25, 14, 8, 0, 6.283, 1.2, 2), ['#c8463a', '#e0a23c', '#3d8288', '#7d4a86'][i % 4]), M.plain); c.position.set(Math.cos(a) * Rr, Math.sin(a) * Rr, 0); c.castShadow = q.castShadow = true; g.add(q, c); const l = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), M.lit); l.position.set(Math.cos(a) * Rr, Math.sin(a) * Rr, 1.7); g.add(l); } g.position.set(p.x, y + Rr + 2.5, p.z - 16); scene.add(g); spinners.push([g, .06]);
    for (const s of [-1, 1]) for (const q of [-1, 1]) put('metal', cyl(.25, .3, 19, 8), Mx(p.x + q * 4, y + 8.6, p.z - 16 + s * 2.6, 0, 0, q * .44), '#7d3a34'); collider(p.x - 7, p.z - 16, 1.2, y, y + 8); collider(p.x + 7, p.z - 16, 1.2, y, y + 8);
    [[-17, 8, 6, '#b8433a'], [15, 10, 7, '#3f7a80'], [0, 20, 5, '#c98a2f']].forEach(([ox, oz, r, c]) => { const x = p.x + ox, z = p.z + oz, k = height(x, z), S = 16; for (let i = 0; i < S; i++) { const o = i / S * 6.283, col = i % 2 ? '#f4e6d0' : c; put('plain', new THREE.CylinderGeometry(r, r, 3.4, 2, 1, true, o, 6.283 / S), Mx(x, k + 1.6, z), col); put('plain', new THREE.CylinderGeometry(.1, r + .5, r * .8, 2, 1, true, o, 6.283 / S), Mx(x, k + 3.2 + r * .4, z), col); } collider(x, z, r, k, k + 3.4 + r * .4); });
    for (let i = 0; i < 6; i++) lampPost(p.x + Math.cos(i * 1.047) * 25, p.z + 2 + Math.sin(i * 1.047) * 25); }
  // mine: timber mouth, rails, headframe
  { const p = P.mine, y = height(p.x, p.z); for (let i = 0; i < 4; i++) { for (const s of [-2, 2]) put('plank', box(.5, 4.4, .5), Mx(p.x + s, y + 2, p.z - 14 - i * 2)); put('plank', box(5, .5, .6), Mx(p.x, y + 4.3, p.z - 14 - i * 2)); } put('plain', new THREE.BoxGeometry(3.6, 4, .2), Mx(p.x, y + 2, p.z - 20), '#050406');
    for (let i = 0; i < 26; i++) put('plank', box(2, .14, .35), Mx(p.x, y + .1, p.z - 20 + i * 1.4)); for (const s of [-.7, .7]) put('metal', box(.1, .14, 36), Mx(p.x + s, y + .24, p.z - 2), '#6b625c'); for (const o of [-6, 8]) { put('metal', box(1.7, 1.1, 2.3), Mx(p.x, y + 1, p.z + o), '#6d4a38'); collider(p.x, p.z + o, 1.2, y, y + 1.6); put('plain', new THREE.IcosahedronGeometry(.8, 1), Mx(p.x, y + 1.5, p.z + o), '#b06a3e'); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) put('plank', box(.4, 13, .4), Mx(p.x + 13 + s * 1.7, y + 6, p.z + 2 + t * 1.7, 0, -t * .12, s * .12)); put('plank', box(3, .3, 3), Mx(p.x + 13, y + 11.6, p.z + 2)); const w = new THREE.Mesh(tint(new THREE.TorusGeometry(1.4, .14, 6, 24), '#57504a'), M.metal); w.position.set(p.x + 13, y + 13, p.z + 2); scene.add(w); spinners.push([w, .3]); collider(p.x + 13, p.z + 2, 2, y, y + 12); house(p.x - 15, p.z + 6, 1.4, 6, 8, 3.2, '#6e5a4c'); for (let i = 0; i < 4; i++) lampPost(p.x + (i % 2 ? 4 : -4), p.z - 10 + i * 8);
    for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(6 + R() * 3, 2), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const f = 1 + noise(q.getX(k) * .3 + i * 9, q.getY(k) * .3 + q.getZ(k) * .2) * .3; q.setXYZ(k, q.getX(k) * f, q.getY(k) * f, q.getZ(k) * f); } g.computeVertexNormals(); const x = p.x + (i % 3 - 1) * 9 + (i % 3 === 1 ? 0 : 0), z = p.z - 27 - (i / 3 | 0) * 5; put('stone', g, Mx(x, y + (i % 3 === 1 ? 6 : 2), z), '#a08a78'); collider(x, z, 6, y - 3, y + 8); } }
  // observatory
  { const p = P.dome, y = height(p.x, p.z); put('stone', cyl(9, 9.6, 6, 28), Mx(p.x, y + 2.8, p.z)); put('plain', new THREE.SphereGeometry(8.8, 32, 16, .35, 5.6, 0, 1.57), Mx(p.x, y + 5.8, p.z, .6), '#4b8a86'); put('metal', cyl(1.1, 1.5, 13, 16), Mx(p.x + 2.5, y + 12.5, p.z + 4, .6, .7), '#c79a52'); put('metal', cyl(1.4, 1.4, .8, 16), Mx(p.x + 4.9, y + 17.6, p.z + 7.4, .6, .7), '#7a5a30'); put('plank', box(2, 3, .4), Mx(p.x, y + 1.6, p.z + 9.3)); collider(p.x, p.z, 9.4, y - 1, y + 13); for (let i = 0; i < 6; i++) lampPost(p.x + Math.cos(i * 1.047) * 15, p.z + Math.sin(i * 1.047) * 15); }
  // lighthouse
  { const p = P.light, y = height(p.x, p.z); for (let i = 0; i < 5; i++) put('plaster', cyl(3.4 - i * .35 - .35, 3.4 - i * .35, 5, 20), Mx(p.x, y + 2.3 + i * 5, p.z), i % 2 ? '#b8433a' : '#ffffff'); put('metal', cyl(3, 2.4, .5, 20), Mx(p.x, y + 25, p.z), '#2c2a30'); put('lit', cyl(1.2, 1.2, 2.4, 12), Mx(p.x, y + 26.6, p.z)); put('tiles', new THREE.ConeGeometry(2, 2, 14), Mx(p.x, y + 28.8, p.z), '#7e3b36'); collider(p.x, p.z, 3.3, y - 1, y + 25.3); house(p.x + 11, p.z - 3, 1, 6, 8, 3.2, '#7e3b36'); const b = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 20, 1, true).translate(0, -45, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffdca0', transparent: true, opacity: .025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); b.position.set(p.x, y + 26.6, p.z); scene.add(b); spinners.push([b, .4, 'y']); }
  // wreck: ribs and a broken mast
  { const p = P.wreck, B = Mx(p.x, Math.max(-1, height(p.x, p.z)) + .4, p.z, .7, 0, .3), at = (...a) => B.clone().multiply(Mx(...a)); for (let i = -7; i <= 7; i++) { const s = Math.sqrt(1 - (i / 8.5) ** 2) * 5; put('plank', new THREE.TorusGeometry(s, .28, 6, 14, i > 2 && i < 5 ? 2 : 3.14), at(0, 4, i * 2.2, 0, 0, Math.PI)); } put('plank', box(.8, .8, 35), at(0, -.6, 0)); for (let k = 0; k < 9; k++) { const a = .25 + k * .15; for (const s of [-1, 1]) if (R() < .8) put('plank', box(.16, .75, 9 + R() * 14), at(s * Math.cos(a) * 4.6, 4 - Math.sin(a) * 4.6, -4 + R() * 5, 0, 0, s * (1.57 - a) * .4)); } put('plank', cyl(.25, .4, 17, 8), at(0, 7, 3, 0, .35)); put('plain', new THREE.PlaneGeometry(6, 7, 6, 6), at(.5, 9, 4.6, .2, .35), '#d8a24a'); for (const i of [-8, 0, 8]) collider(p.x + Math.sin(.7) * i, p.z + Math.cos(.7) * i, 3.4, -5, 4); }
  // ruined court
  { const p = P.ruin; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, x = p.x + Math.cos(a) * 20, z = p.z + Math.sin(a) * 20, y = height(x, z), h = 4 + R() * 7; put('stone', cyl(1, 1.15, h, 12), Mx(x, y + h / 2 - .4, z, 0, (R() - .5) * .2, (R() - .5) * .2), '#f0cf9a'); put('stone', box(2.8, .7, 2.8), Mx(x, y + .2, z), '#f0cf9a'); if (i % 3 === 0) put('stone', box(2.6, .8, 2.6), Mx(x, y + h - .2, z, 0, .05, .05), '#f0cf9a'); collider(x, z, 1.2, y - 1, y + h); } for (let i = 0; i < 5; i++) put('stone', cyl(.95, .95, 3 + R() * 2, 12), Mx(p.x + (R() - .5) * 28, p.y || height(p.x, p.z) + .6, p.z + (R() - .5) * 28, R() * 6, 1.57), '#e8c690'); const y = height(p.x, p.z); put('stone', box(9, .8, 9), Mx(p.x, y, p.z, .4), '#f0cf9a'); }
  // elder grove: three giant hollow trees
  { const p = P.giant; for (const [ox, oz, s] of [[-14, 0, 1], [12, -10, 1.25], [6, 16, .9]]) { const x = p.x + ox, z = p.z + oz, y = height(x, z), g = new THREE.CylinderGeometry(2.4 * s, 5.4 * s, 30 * s, 26, 24), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Z = q.getZ(i), a = Math.atan2(Z, X), t = q.getY(i) / (30 * s) + .5, f = 1 + Math.sin(a * 7 + t * 3) * .1 + noise(a * 2 + 9, t * 7) * .18 + Math.exp(-t * 9) * .6; q.setX(i, X * f + Math.sin(t * 3) * 1.6); q.setZ(i, Z * f); } g.computeVertexNormals(); put('plank', g, Mx(x, y + 14 * s, z), '#a08670'); collider(x, z, 4.4 * s, y - 2, y + 28 * s); giants.push([x, y + 27 * s, z, s]); } }
  for (const [, hx, hz, cnt] of HAMLETS) for (let i = 0; i < cnt; i++) { const a = i / cnt * 6.283 + hx, r = 17, x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r; if (roadD(x, z) < 8 || height(x, z) < 1.5) continue; house(x, z, a + 1.571, 7 + R() * 2, 8 + R() * 2.5, 3.4, roofs[i % 5], walls[(i * 3) % 5]); }
  for (const [, hx, hz] of HAMLETS) for (let i = 0; i < 5; i++) { const x = hx + (R() - .5) * 40, z = hz + (R() - .5) * 40; if (houses.some(h => Math.hypot(h.x - x, h.z - z) < 9)) continue; const y = height(x, z), s = 1 + R() * .7; put('plank', box(s * 1.3, s, s * 1.3, 1.6), Mx(x, y + s / 2, z), '#c0a080'); boxCollider(x, z, s * .65, s * .65, y - 1, y + s); }
  // roadside lamps
  for (const r of ROADS) for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 25; d < L - 8; d += 42) { const t = d / L, x = lerp(a[0], b[0], t) + (b[1] - a[1]) / L * 4.5, z = lerp(a[1], b[1], t) - (b[0] - a[0]) / L * 4.5; if (Math.hypot(x, z - 40) > 80 && height(x, z) > 1) lampPost(x, z); } }
}
const giants = [];

// ---------- vegetation ----------
function cards(list, tex, col) { // list: [center, size, normalOrigin, quaternion]
  const g = list.map(([p, s, o, q, w = 1]) => { const c = new THREE.PlaneGeometry(s * w, s); c.applyQuaternion(q); c.translate(p.x, p.y, p.z); const P = c.attributes.position, n = c.attributes.normal, v = new V3(); for (let i = 0; i < 4; i++) { v.fromBufferAttribute(P, i).sub(o).normalize(); v.y += .25; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } const shade = .62 + .38 * clamp(p.clone().sub(o).length() / 2.4) * (.8 + .2 * v.y); const k = C(col).multiplyScalar(shade), a = new Float32Array(12); for (let i = 0; i < 4; i++) k.toArray(a, i * 3); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); return c.toNonIndexed(); });
  return mergeGeometries(g);
}
function leafMat(map) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    vec3 ip=instanceMatrix[3].xyz; transformed+=vec3(sin(uTime*1.3+ip.x+position.y),sin(uTime*2.3+ip.z+position.x*2.)*.4,cos(uTime*1.1+ip.z+position.y))*.05*min(position.y*.25,1.6);
    #endif`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
  return m;
}
const rq = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28));
function limb(a, b, r0, r1) { const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 7, 3); g.translate(0, a.distanceTo(b) / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); return g; }
function treeTypes() {
  const v = (x, y, z) => new V3(x, y, z), T = {};
  { const wood = [limb(v(0, -.6, 0), v(.15, 3, 0), .42, .26)], L = []; const tips = [v(0, 5.6, 0)]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(), t = v(Math.cos(a) * 1.9, 4.2 + R() * 1.1, Math.sin(a) * 1.9); tips.push(t); wood.push(limb(v(.15, 2.4 + i * .1, 0), t, .16, .05)); } wood.push(limb(v(.15, 3, 0), tips[0], .26, .06)); for (const t of tips) for (let i = 0; i < 9; i++) L.push([t.clone().add(v(R() - .5, R() - .4, R() - .5).multiplyScalar(2.3)), 2 + R() * .7, v(0, 4.1, 0), rq()]); T.oak = { wood: mergeGeometries(wood), leaf: cards(L, 0, '#8c9a44'), tex: leafTex, r: .45, h: 6 }; }
  { const wood = [limb(v(0, -.6, 0), v(0, 9.6, 0), .3, .03)], L = []; for (let y = 1.6, k = 0; y < 9.8; y += .62, k++) { const len = (10.2 - y) * .34, n = Math.max(4, Math.round(9 - y * .5)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 1.7, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.15, a, 0, 'YXZ')); const c = v(0, -len / 2, 0).applyQuaternion(q); q.multiply(new THREE.Quaternion()); L.push([v(-c.x * .0, y, 0).add(v(0, -len / 2, 0).applyQuaternion(q)), len, v(0, y - 1.2, 0), q, 1.05]); } } T.pine = { wood: mergeGeometries(wood), leaf: cards(L, 0, '#3f6b47'), tex: needleTex, r: .35, h: 9 }; }
  { const wood = [], L = []; let p = v(0, -.5, 0); for (let i = 0; i < 6; i++) { const n = v(Math.pow(i + 1, 1.6) * .07, i * 1.05 + .6, 0); wood.push(limb(p, n, .24 - i * .02, .21 - i * .02)); p = n; } for (let i = 0; i < 13; i++) { const a = i * 2.4, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1 + (i % 3) * .28, a, 0, 'YXZ')); L.push([p.clone().add(v(0, -1.5, 0).applyQuaternion(q)), 3, p.clone().add(v(0, -1, 0)), q, .42]); } T.palm = { wood: mergeGeometries(wood), leaf: cards(L, 0, '#86a24a'), tex: frondTex, r: .3, h: 6 }; }
  { const L = []; for (let i = 0; i < 10; i++) L.push([v((R() - .5) * 1.1, .45 + R() * .5, (R() - .5) * 1.1), 1.2, v(0, 0, 0), rq()]); T.bush = { leaf: cards(L, 0, '#7d9c40'), tex: leafTex, r: 0, h: 1 }; }
  { const w = [limb(v(0, -.5, 0), v(.4, 4, .2), .36, .16)]; for (let i = 0; i < 6; i++) { const a = i * 1.3, b = v(Math.cos(a) * 1.6, 4.4 + R() * 1.4, Math.sin(a) * 1.6), m = v(.3, 2.4 + i * .3, .1); w.push(limb(m, b, .11, .03), limb(b, b.clone().add(v(R() - .5, .8, R() - .5)), .035, .01)); } T.dead = { wood: mergeGeometries(w), r: .35, h: 4 }; }
  return T;
}
function rockGeo(seed) { const g = new THREE.IcosahedronGeometry(1, 3), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = 1 + noise(x * 1.3 + seed, y * 1.3 + z * .9) * .42 + Math.round(noise(x * 2 + seed, z * 2 + y) * 3) * .06; q.setXYZ(i, x * f, y * f * .75, z * f); } g.computeVertexNormals(); return tint(g, '#ffffff'); }

export const treeSpots = [];
function vegetation(scene) {
  const T = treeTypes(), bark = M.plank, lists = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), clear = [...pads.map(p => [p[0], p[1], p[2] + 2]), [CRATER.x, CRATER.z, 74]];
  const place = (k, x, z, y, s, c) => { const id = k + '|' + Math.floor(x / 175) + '|' + Math.floor(z / 175); (lists[id] ||= []).push([x, y, z, s, R() * 6.28, c]); };
  const col = new THREE.Color();
  for (let i = 0; i < 9500; i++) {
    const x = (R() - .5) * 1160, z = (R() - .5) * 1160, y = height(x, z); if (y < 1.2) continue; if (clear.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]) || roadD(x, z) < 5) continue;
    const n = normalAt(x, z).y, du = dune(x, z), f = noise(x * .012 + 7, z * .012) * .5 + .5, wood = smooth(190, 90, Math.hypot(x + 370, z + 70)), pick = R(); let k = null, s = .8 + R() * .7;
    if (n > .78) {
      if (du > .4) { if (pick < .035) k = 'palm'; else if (pick < .06) k = 'dead'; }
      else if (Math.hypot(x - CRATER.x, z - CRATER.z) < 125) { if (pick < .3) k = 'dead'; }
      else if (y < 3.4) { if (pick < .16) k = 'palm'; }
      else if (y < 82) { const p = clamp(f * .34 - .05 + wood * .6); if (pick < p) k = y > 26 || (wood > .4 && R() < .55) ? 'pine' : 'oak'; else if (pick < p + .13) k = 'bush'; }
      else if (pick < .1 && y < 105) k = 'pine';
    }
    if (k) { s *= wood > .4 && k !== 'bush' ? 1.35 : 1; col.setHSL(.0 + R() * .09, .35, .72 + R() * .16); const c = k === 'pine' && y > 58 ? C('#dfeef5').multiplyScalar(1.7) : k === 'oak' && f < .42 ? C(['#ffc27a', '#ff9a68', '#ffe59a'][R() * 3 | 0]).multiplyScalar(1.15) : col.clone().multiplyScalar(1.2); place(k, x, z, y, s, c); if (T[k].r) { collider(x, z, T[k].r * s, y - 1, y + T[k].h * s * .55); treeSpots.push([x, z]); } }
    else if (R() < .06 + (n < .8 ? .25 : 0)) { const rs = .4 + R() * R() * 3.2; place('rock' + (R() * 3 | 0), x, z, y - rs * .15, rs, C(du > .4 ? '#d8b483' : y > 60 ? '#a9adb5' : '#9a958a')); if (rs > .7) collider(x, z, rs * .95, y - 1, y + rs * .62); }
  }
  for (const [x, y, z, s] of giants) for (let i = 0; i < 9; i++) { const a = i * .7; place('oak', x + Math.cos(a) * (i ? 5 : 0) * s, z + Math.sin(a) * (i ? 5 : 0) * s, y - 11 * s, (i ? 2.9 : 3.6) * s, C('#d8e6b8')); }
  const mats = {};
  for (const [id, l] of Object.entries(lists)) {
    const k = id.split('|')[0], parts = k.startsWith('rock') ? [[(mats[k] ||= rockGeo(+k[4] * 9)), M.rock]] : [T[k].wood && [T[k].woodT ||= tint(T[k].wood, k === 'dead' ? '#9a8a80' : '#c2ae9c'), bark], T[k].leaf && [T[k].leaf, T[k].mat ||= leafMat(T[k].tex)]].filter(Boolean);
    for (const [g, mt] of parts) { const I = new THREE.InstancedMesh(g, mt, l.length); l.forEach(([x, y, z, s, a, c], i) => { m.compose(new V3(x, y, z), q.setFromAxisAngle(up, a), new V3(s, s, s)); I.setMatrixAt(i, m); I.setColorAt(i, mt === bark ? C('#ffffff') : c); }); I.castShadow = k !== 'bush'; I.receiveShadow = true; I.computeBoundingSphere(); scene.add(I); }
  }
}

// ---------- terrain, grass, water, sky ----------
let fieldTex; /** No grass indoors. */ function mow() { const d = fieldTex.image.data, W = N + 1; for (const h of houses) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = Math.round((h.x / WORLD + .5) * N) + i, b = Math.round((h.z / WORLD + .5) * N) + j, x = (a / N - .5) * WORLD, z = (b / N - .5) * WORLD; if ([[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [2, 2], [-2, 2], [2, -2], [-2, -2]].some(([p, q]) => h.inside(x + p, z + q))) d[(b * W + a) * 4 + 1] = 0; } fieldTex.needsUpdate = true; }
function terrain(scene) {
  const W = N + 1, cols = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), half = new Uint16Array(W * W * 4), hf = THREE.DataUtils.toHalfFloat, n = new V3(), c = new THREE.Color(), t = C('#fff');
  const K = { grass: C('#8b7a38'), dry: C('#b58a44'), wood: C('#4d5a34'), sand: C('#d9bd85'), dune: C('#d6804e'), snow: C('#eef4fa'), dirt: C('#8b6b4a'), ash: C('#3b3440'), bed: C('#5d6a55'), moss: C('#8a6a4a') };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = (i / N - .5) * WORLD, z = (j / N - .5) * WORLD, o = j * W + i, y = H[o], g = (a, b) => H[clamp(b, 0, N) * W + clamp(a, 0, N)];
    n.set(g(i - 1, j) - g(i + 1, j), 2 * CELL, g(i, j - 1) - g(i, j + 1)).normalize(); nor.set([n.x, n.y, n.z], o * 3);
    const f = noise(x * .015, z * .015) * .5 + .5, du = dune(x, z), wd = smooth(200, 90, Math.hypot(x + 370, z + 70)), sn = smooth(58, 74, y + noise(x * .04, z * .04) * 12), cr = smooth(122, 70, Math.hypot(x - CRATER.x, z - CRATER.z)), rd = Math.max(smooth(4.6, 2.2, roadD(x, z)), smooth(28, 18, Math.hypot(x, z - 40)) * .9), sh = smooth(2.6, 1.1, y);
    c.copy(K.grass).lerp(K.dry, smooth(.45, .8, f)).lerp(K.wood, wd).lerp(K.moss, smooth(30, 55, y)).lerp(K.dune, du).lerp(K.snow, sn).lerp(K.ash, cr).lerp(K.sand, sh * (1 - wd * .5)).lerp(K.bed, smooth(-.5, -5, y)).lerp(K.dirt, rd * (1 - sn * .7) * (du > .5 ? .4 : .95)); c.toArray(cols, o * 3);
    const den = clamp(1 - du * .96) * (1 - sn) * (1 - cr) * (1 - rd) * (1 - sh) * smooth(.8, .9, n.y); half[o * 4] = hf(y); half[o * 4 + 1] = hf(den); half[o * 4 + 2] = hf(f); half[o * 4 + 3] = hf(wd);
  }
  fieldTex = new THREE.DataTexture(half, W, W, THREE.RGBAFormat, THREE.HalfFloatType); fieldTex.magFilter = fieldTex.minFilter = THREE.LinearFilter; fieldTex.needsUpdate = true;
  const rockSh = snow => s => {
    s.uniforms.nT = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wq=vec4(position,1.); vec3 wn=normal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;\n#endif\nvW=(modelMatrix*wq).xyz; vWN=normalize(wn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vWN; uniform sampler2D nT;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec4 a1=texture2D(nT,vW.xz*.021),a2=texture2D(nT,vW.xz*.13),a3=texture2D(nT,vW.xz*.7); vec3 bw=pow(abs(vWN),vec3(4.)); bw/=bw.x+bw.y+bw.z;
      vec4 r1=texture2D(nT,vW.zy*vec2(.06,.12))*bw.x+a2*bw.y+texture2D(nT,vW.xy*vec2(.06,.12))*bw.z, r2=texture2D(nT,vW.zy*.4)*bw.x+a3*bw.y+texture2D(nT,vW.xy*.4)*bw.z;
      float rk=${snow ? 'smoothstep(.84,.7,vWN.y+(a2.b-.5)*.28)' : '1.'};
      vec3 gc=diffuseColor.rgb*(.55+.5*a1.b+.42*a2.b)*(.72+.56*a3.a);
      float st=sin(vW.y*1.1+r1.b*9.)*.5+.5; vec3 rc=mix(vec3(.17,.15,.14),vec3(.42,.38,.34),r1.b*.75+st*.25)*(.65+.7*r2.a);
      ${snow ? 'float wm=clamp((diffuseColor.r-diffuseColor.b)*2.4,0.,1.); rc=mix(rc,rc*vec3(1.55,1.12,.76),wm*step(.3,diffuseColor.r));' : 'rc*=diffuseColor.rgb*2.1;'}
      diffuseColor.rgb=mix(gc,rc,rk);`)
      .replace('#include <normal_fragment_maps>', `vec2 nd=mix((a2.rg-.5)*.5+(a3.rg-.5)*.7,(r1.rg-.5)*1.4+(r2.rg-.5)*1.1,rk); vec3 wp=normalize(vWN+vec3(nd.x,0.,nd.y)+vec3(0.,(r1.r-.5)*rk,0.)); normal=normalize((viewMatrix*vec4(wp,0.)).xyz);`);
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }); mat.onBeforeCompile = rockSh(true); mat.customProgramCacheKey = () => 'terr';
  M.rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }); M.rock.onBeforeCompile = rockSh(false); M.rock.customProgramCacheKey = () => 'rock';
  const B = 8, S = N / B;
  for (let bz = 0; bz < B; bz++) for (let bx = 0; bx < B; bx++) {
    const p = [], nn = [], cc = [], ix = [], w = S + 1; let top = -99;
    for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const gi = bx * S + i, gj = bz * S + j, o = gj * W + gi; top = Math.max(top, H[o]); p.push((gi / N - .5) * WORLD, H[o], (gj / N - .5) * WORLD); nn.push(nor[o * 3], nor[o * 3 + 1], nor[o * 3 + 2]); cc.push(cols[o * 3], cols[o * 3 + 1], cols[o * 3 + 2]); if (i < S && j < S) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    if (top < -16) continue; const g = new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.castShadow = top > 30; scene.add(me);
  }
  return cols;
}
export const grass = [];
function meadow(scene) {
  const mk = (count, area, flower) => {
    const g = new THREE.InstancedBufferGeometry();
    if (flower) { g.setAttribute('position', new THREE.Float32BufferAttribute([-.045,.36,0,.045,.36,0,.045,.44,0,-.045,.44,0, 0,.36,-.045,0,.36,.045,0,.44,.045,0,.44,-.045, -.07,.42,0,0,.4,-.07,.07,.42,0,0,.4,.07], 3)); g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11]); }
    else { g.setAttribute('position', new THREE.Float32BufferAttribute([-.045,0,0,.045,0,0,-.035,.3,0,.035,.3,0,0,.66,0], 3)); g.setIndex([0,1,2,2,1,3,2,3,4]); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill([0, 1, 0]).flat(), 3));
    const o = new Float32Array(count * 4); for (let i = 0; i < o.length; i++) o[i] = R() * (i % 4 < 2 ? area : 1); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime, uCam, fT: { value: fieldTex }, nT: { value: noiseTex } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 off; uniform float uTime; uniform vec3 uCam; uniform sampler2D fT,nT; varying vec3 vG;')
        .replace('#include <begin_vertex>', `vec2 A=vec2(${area.toFixed(1)}); vec2 wp=off.xy+floor((uCam.xz-off.xy)/A+.5)*A; vec4 F=texture2D(fT,(wp/${WORLD.toFixed(1)}+.5)*${(N / (N + 1)).toFixed(6)}+${(.5 / (N + 1)).toFixed(6)});
        float dist=length(wp-uCam.xz); float keep=step(off.z,F.g*${flower ? 'smoothstep(.45,.62,texture2D(nT,wp*.012).b)' : '1.'})*smoothstep(${(area * .5).toFixed(1)},${(area * .33).toFixed(1)},dist);
        float an=off.w*6.283; mat2 ro=mat2(cos(an),-sin(an),sin(an),cos(an)); float tall=(.75+off.z*.6+.5*texture2D(nT,wp*.03).b); vec3 q=position; q.xz=ro*q.xz; q.x*=1.+dist*.018; q.z*=1.+dist*.018; q.y*=tall; float hh=position.y*position.y;
        float gust=texture2D(nT,wp*.008+uTime*vec2(.035,.02)).b; q.xz+=(vec2(cos(an),sin(an))*.45+vec2(.9,.5)*(gust-.35)*1.5+.12*sin(uTime*3.+off.zw*30.))*hh; vec2 aw=wp-uCam.xz; 
        vec3 transformed=vec3(wp.x,F.r-.03,wp.y)+q*keep; float f=F.b; vec3 gc=mix(vec3(.27,.235,.06),vec3(.46,.3,.1),smoothstep(.45,.8,f)); gc=mix(gc,vec3(.09,.14,.06),F.a);
        ${flower ? 'float hu=fract(off.w*7.3+floor(texture2D(nT,wp*.02).b*5.)*.31); vG=hu<.33?vec3(.95,.8,.22):hu<.66?vec3(.9,.28,.36):vec3(.9,.88,.98);' : 'vG=gc*(.5+1.5*position.y)*(.8+.45*off.w);'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    m.customProgramCacheKey = () => 'grass' + flower; const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; me.userData.max = count; scene.add(me); grass.push(me);
  };
  mk(70000, 84, false); mk(6500, 100, true);
}
const NOISE = 'float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.;a*=.5;}return s;}';
const SKYF = `vec3 sky(vec3 d){float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-y*3.6)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,350.)*.7+pow(s,12.)*.16+pow(s,3.)*.07); return c;}`;
let skyM, waterM;
function skyWater(scene) {
  skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime, uSunDir, uSunCol, uHor, uZen, uNight }, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD; uniform vec3 uSunDir,uSunCol,uHor,uZen; uniform float uTime,uNight; ${NOISE}${SKYF}
    void main(){vec3 d=normalize(vD); vec3 c=sky(d); float s=dot(d,uSunDir); c+=uSunCol*smoothstep(.9993,.9997,s)*6.*(1.-uNight*.6);
    if(uNight>.02&&d.y>0.){vec3 q=d*160.; vec3 i=floor(q); float h=fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5); float st=smoothstep(.42,.0,length(fract(q)-.5))*step(.986,h); c+=st*uNight*(.7+.5*sin(uTime*3.+h*900.))*vec3(.9,.95,1.1)*smoothstep(0.,.15,d.y)*1.6; float mw=fb(vec2(dot(d,vec3(.6,.3,-.74))*7.,d.x*3.)); c+=uNight*vec3(.16,.13,.24)*pow(mw,3.)*exp(-pow(dot(d,normalize(vec3(.5,.35,.8)))*3.4,2.))*2.2;}
    vec3 pd=normalize(vec3(-.52,.36,-.72)); float pa=dot(d,pd); vec3 px=normalize(cross(pd,vec3(0.,1.,0.))),py=cross(px,pd); vec2 pu=vec2(dot(d,px),dot(d,py))/.115; float pr=length(pu); float disc=smoothstep(1.,.97,pr)*step(0.,pa); vec3 pn=vec3(pu,sqrt(max(0.,1.-pr*pr))); float plit=clamp(dot(pn,normalize(vec3(.7,.5,.4))),0.,1.); vec3 pc=mix(vec3(.75,.42,.32),vec3(.95,.78,.6),vn(vec2(pu.x*1.5,pu.y*9.)))*plit; c=mix(c,mix(c,c*.6+pc*.6,.5+.4*uNight),disc); if(d.y>.01){vec2 p=d.xz/(d.y+.12)*1.15+uTime*.004; float n=fb(p*1.3),m=fb(p*1.3+uSunDir.xz*.12); float cl=smoothstep(.5,.78,n)*smoothstep(.01,.2,d.y); vec3 lit=mix(uHor*.75,uSunCol*.95+uHor*.35,clamp(.55+(n-m)*3.2,0.,1.)); c=mix(c,lit,cl*.82);} gl_FragColor=vec4(c,1.);}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), skyM); dome.frustumCulled = false; dome.renderOrder = .5; scene.add(dome);
  waterM = new THREE.ShaderMaterial({ transparent: true, uniforms: { uTime, uSunDir, uSunCol, uHor, uZen, uNight, fT: { value: fieldTex }, nT: { value: noiseTex }, uFog: { value: .0016 } }, vertexShader: 'varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW; uniform vec3 uSunDir,uSunCol,uHor,uZen; uniform float uTime,uFog,uNight; uniform sampler2D fT,nT; ${SKYF}
    void main(){vec2 uv=vW.xz/${WORLD.toFixed(1)}+.5; float bed=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?-20.:texture2D(fT,uv).r; float dep=max(-bed,0.); vec3 V=cameraPosition-vW; float D=length(V); V/=D;
    vec2 a=texture2D(nT,vW.xz*.018+uTime*vec2(.006,.009)).rg-.5,b=texture2D(nT,vW.xz*.061-uTime*vec2(.017,.008)).rg-.5,c=texture2D(nT,vW.xz*.19+uTime*vec2(.03,-.04)).rg-.5; vec2 w=(a*1.1+b*.9+c*.6)*mix(1.,.35,smoothstep(40.,500.,D)); vec3 n=normalize(vec3(w.x*.75,1.,w.y*.75));
    float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n); r.y=abs(r.y); vec3 day=uSunCol*.35+uZen*.6+.02; vec3 deep=vec3(.012,.1,.14)*day*1.6,shal=vec3(.09,.42,.4)*day; vec3 body=mix(shal,deep,1.-exp(-dep*.32)); vec3 col=mix(body,sky(r),fr);
    col+=uSunCol*pow(max(dot(reflect(-uSunDir,n),V),0.),260.)*2.4; float fo=texture2D(nT,vW.xz*.11+uTime*.015).b; float foam=smoothstep(1.25,0.,dep+sin(uTime*1.1+dep*5.)*.22)*smoothstep(.38,.62,fo); col=mix(col,(uSunCol*.7+uHor*.5),foam*.8);
    float al=mix(.35,.97,1.-exp(-dep*.75)); al=max(al,max(fr,foam)); float f=1.-exp(-uFog*uFog*D*D); gl_FragColor=vec4(mix(col,uHor,f),max(al,f));}` });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), waterM); w.renderOrder = 1; scene.add(w);
}

export const lights = {};
const KEY = [ // time, zenith, horizon, sun, ambient sky, sun power
  [0, '#0b0d26', '#1d2144', '#8ea4e0', '#3a4678', .55], [.2, '#141538', '#3a2f5c', '#8ea4e0', '#4a4a80', .5], [.26, '#4a5a94', '#f2926a', '#ff9a5a', '#8a7ea0', 1.6], [.34, '#3f79c0', '#d8d9d0', '#ffdcae', '#a8bcd8', 2.9], [.5, '#2f6cbb', '#b9d2e2', '#fff1da', '#b4cce6', 3.4], [.66, '#3a70b4', '#dcd2bc', '#ffdba4', '#b0bcd0', 3], [.75, '#54508c', '#ff8a5a', '#ff8248', '#96789a', 1.8], [.81, '#1c1a45', '#5a3562', '#9a90d0', '#524c80', .5], [1, '#0b0d26', '#1d2144', '#8ea4e0', '#3a4678', .55]];
export function setTime(t, focus) {
  let i = 0; while (KEY[i + 1][0] < t) i++; const a = KEY[i], b = KEY[i + 1], k = (t - a[0]) / (b[0] - a[0]), mix = (n, o) => o.copy(C(a[n])).lerp(C(b[n]), k), { sun, hemi, scene } = lights;
  mix(1, uZen.value); mix(2, uHor.value); mix(3, sun.color); mix(4, hemi.color); sun.intensity = lerp(a[5], b[5], k); uNight.value = 1 - smooth(.2, .3, t) * (1 - smooth(.74, .83, t));
  const day = t > .23 && t < .785, u = day ? (t - .23) / .555 : ((t + 1 - .785) % 1) / .445, an = Math.PI * u; uSunDir.value.set(Math.cos(an) * .85, Math.max(.12, Math.sin(an)), .42).normalize();
  const edge = Math.min(1, Math.min(u, 1 - u) * 24); sun.intensity *= edge; uSunCol.value.copy(sun.color).multiplyScalar((day ? 1 : .32) * (.3 + .7 * edge));
  hemi.intensity = lerp(1.55, 1.35, uNight.value); hemi.groundColor.copy(C('#6e5a44')).multiplyScalar(lerp(1, .35, uNight.value)); scene.fog.color.copy(uHor.value);
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(uSunDir.value, 160); M.lit.emissiveIntensity = lerp(.25, 2.6, uNight.value);
}

export const beaconObjs = {}, shrineObjs = {};
export function glyph(form, scale = .55) { const g = new THREE.Group(), v = form.pts.map(p => new V3(p[0] * scale, p[1] * scale, 0)), mat = new THREE.MeshBasicMaterial({ color: C(form.color).multiplyScalar(2.2) }); for (const p of v) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.13), mat); m.position.copy(p); g.add(m); } g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(form.lines.flatMap(l => [v[l[0]], v[l[1]]])), new THREE.LineBasicMaterial({ color: form.color, transparent: true, opacity: .75 }))); return g; }
export function column(color, r = 1.2, h = 260) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C(color) }, uTime, o: { value: 1 } }, vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u; varying vec3 n,v; uniform vec3 c; uniform float uTime,o; void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.); float a=e*pow(clamp(1.-u.y,0.,1.),1.6)*(.8+.2*sin(u.y*60.-uTime*4.))*o; gl_FragColor=vec4(c*a,a);}' }); const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2, 0), m); return g; }
function sacred(scene) {
  for (const b of BEACONS) {
    const y = height(b.x, b.z); b.y = y; put('metal', cyl(4.4, 5, .9, 6), Mx(b.x, y + .2, b.z), '#6a7078'); put('metal', cyl(1.1, 1.6, 7.4, 6), Mx(b.x, y + 4.2, b.z), '#aab2ba'); for (const q of [2.4, 4.4, 6.4]) put('metal', new THREE.TorusGeometry(1.75, .16, 8, 24), Mx(b.x, y + q, b.z, 0, 1.571), '#c8743c'); for (let i = 0; i < 3; i++) { const a = i * 2.094; put('metal', box(.3, 6, 1), Mx(b.x + Math.sin(a) * 2, y + 9.6, b.z + Math.cos(a) * 2, a, .22), '#dfe4e8'); }
    collider(b.x, b.z, 4.6, y - 1, y + .65); collider(b.x, b.z, 1.7, y, y + 7.9);
    const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: C('#58d8ff').multiplyScalar(2) })); fire.position.set(b.x, y + 9, b.z); const ray = column('#58d8ff', 1.6); ray.position.set(b.x, y + 8, b.z); const dark = column('#ff4a2a', .7, 120); dark.position.copy(ray.position); fire.visible = ray.visible = false; scene.add(fire, ray, dark); beaconObjs[b.id] = { fire, ray, dark };
  }
  for (const s of SHRINES) {
    const f = FORMS.find(q => q.id === s.form), y = height(s.x, s.z); s.y = y; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, h = 2.4 + (i * 7 % 5) * .45, x = s.x + Math.cos(a) * 6.5, z = s.z + Math.sin(a) * 6.5; put('stone', box(1.1, h, .7), Mx(x, height(x, z) + h / 2 - .3, z, -a + 1.57, (R() - .5) * .15, (R() - .5) * .12), '#b9b4b0'); collider(x, z, .7, y - 1, y + h); } put('stone', cyl(2.2, 2.5, .5, 10), Mx(s.x, y + .15, s.z)); 
    const g = glyph(f); g.position.set(s.x, y + 3.6, s.z); const ray = column(f.color, .9, 90); ray.position.set(s.x, y, s.z); scene.add(g, ray); shrineObjs[s.form] = { g, ray };
  }
}

export async function buildWorld(scene, step) {
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = genH((i / N - .5) * WORLD, (j / N - .5) * WORLD);
  await step('Raising the island');
  scene.fog = new THREE.FogExp2('#fff', .0016); const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#554433', 1.5), sc = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sc.left = sc.bottom = -58; sc.right = sc.top = 58; sc.near = 10; sc.far = 330; sun.shadow.bias = -.0004; sun.shadow.normalBias = .07; scene.add(sun, sun.target, hemi); Object.assign(lights, { sun, hemi, scene });
  const cols = terrain(scene); skyWater(scene); await step('Building Copper Bend'); places(scene); mow(); sacred(scene); await step('Planting the woods'); vegetation(scene); meadow(scene);
  for (const [k, l] of Object.entries(bag)) { const m = new THREE.Mesh(mergeGeometries(l), M[k.split('|')[0]]); m.castShadow = m.receiveShadow = true; scene.add(m); }
  return mapImage(cols);
}
function mapImage(cols) { const W = N + 1, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), d = g.createImageData(W, W), q = new THREE.Color(); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const o = j * W + i, y = H[o], sh = clamp(1 + (H[o] - H[Math.min(o + W + 1, H.length - 1)]) * .16, .55, 1.4); q.setRGB(cols[o * 3], cols[o * 3 + 1], cols[o * 3 + 2]); if (y < 0) q.set('#2f7f8c').lerp(C('#173f5a'), clamp(-y / 14)); q.convertLinearToSRGB(); const s = y < 0 ? 1 : sh; d.data.set([q.r * 255 * s, q.g * 255 * s, q.b * 255 * s, 255], o * 4); } g.putImageData(d, 0, 0); return c; }
export function tickWorld(dt) { uTime.value += dt; for (const [g, s, ax] of spinners) g.rotation[ax || 'z'] += s * dt; for (const k in shrineObjs) shrineObjs[k].g.rotation.y += dt * .5; for (const k in beaconObjs) { const f = beaconObjs[k].fire; if (f.visible) { f.scale.setScalar(1 + Math.sin(uTime.value * 9) * .08); f.rotation.y += dt; } } }
