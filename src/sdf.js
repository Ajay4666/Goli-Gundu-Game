// Organic characters: capsules and ellipsoids are blended into one surface, meshed with surface nets,
// and skinned to a small skeleton, all at load time.
import * as THREE from 'three';
import { clamp, noise } from './util.js';
import { AIR } from './wind.js';
const C = c => new THREE.Color(c);

export function expand(spec) {
  const bones = {}, prims = [];
  for (const [n, [par, x, y, z]] of Object.entries(spec.bones)) {
    if (n.includes('*')) for (const [s, m] of [['L', 1], ['R', -1]]) bones[n.replace('*', s)] = [par && par.replace('*', s), x * m, y, z];
    else bones[n] = [par, x, y, z];
  }
  for (const p of spec.prims) {
    const both = /[*|]/.test(p.b);
    for (const [s, m] of both ? [['L', 1], ['R', -1]] : [['', 1]]) {
      const q = { ...p, b: p.b.replace('*', s).replace('|', ''), c: C(p.c), a: [p.a[0] * m, p.a[1], p.a[2]] };
      if (p.e) q.e = [p.e[0] * m, p.e[1], p.e[2]];
      if (p.rot) q.rot = p.rot * m;
      prims.push(q);
    }
  }
  return { bones, prims };
}
export const cap = (b, a, e, r0, r1, c, glow = 0) => ({ b, a, e, r0, r1, c, glow });
export const ell = (b, a, r, c, tilt = 0, glow = 0) => ({ b, a, r, c, tilt, glow });

function flat(p) { // precompute so dist() allocates nothing
  p.ax = p.a[0]; p.ay = p.a[1]; p.az = p.a[2];
  if (p.e) { p.bx = p.e[0] - p.ax; p.by = p.e[1] - p.ay; p.bz = p.e[2] - p.az; p.l2 = p.bx * p.bx + p.by * p.by + p.bz * p.bz + 1e-9; p.dr = p.r1 - p.r0; }
  else { p.ix = 1 / p.r[0]; p.iy = 1 / p.r[1]; p.iz = 1 / p.r[2]; p.min = Math.min(...p.r); p.ct = Math.cos(p.tilt || 0); p.st = Math.sin(p.tilt || 0); }
  return p;
}
function dist(p, x, y, z) {
  const px = x - p.ax, py = y - p.ay, pz = z - p.az;
  if (p.e) { let t = (px * p.bx + py * p.by + pz * p.bz) / p.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - p.bx * t, v = py - p.by * t, w = pz - p.bz * t; return Math.sqrt(u * u + v * v + w * w) - (p.r0 + p.dr * t); }
  const a = px * p.ix, b = (py * p.ct - pz * p.st) * p.iy, c = (py * p.st + pz * p.ct) * p.iz, k0 = Math.sqrt(a * a + b * b + c * c), d = a * p.ix, e = b * p.iy, f = c * p.iz, k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -p.min : k0 * (k0 - 1) / k1;
}
// True lower bound on the distance to a part, from its bounding sphere.
function far(p, x, y, z) {
  if (p.e) return dist(p, x, y, z);
  return Math.hypot(x - p.ax, y - p.ay, z - p.az) - Math.max(...p.r);
}

export function buildCreature(spec) {
  const { bones, prims } = expand(spec); prims.forEach(flat); const h = spec.cell, k = spec.k, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of prims) for (const [q, r] of p.e ? [[p.a, [p.r0, p.r0, p.r0]], [p.e, [p.r1, p.r1, p.r1]]] : [[p.a, p.tilt ? Array(3).fill(Math.max(...p.r)) : p.r]])
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r[i] - h * 2 - k * .3); hi[i] = Math.max(hi[i], q[i] + r[i] + h * 2 + k * .3); }
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  // The parts of a block lie one after the other in one row of numbers, eleven places for each: this is asked for a million times while the game loads.
  const row = list => { const A = new Float64Array(list.length * 11); list.forEach((p, i) => A.set(p.e ? [1, p.ax, p.ay, p.az, p.bx, p.by, p.bz, p.l2, p.r0, p.dr] : [0, p.ax, p.ay, p.az, p.ix, p.iy, p.iz, p.min, p.ct, p.st], i * 11)); A.list = list; return A; };
  const one = (A, i, x, y, z) => { // the same as dist()
    const px = x - A[i + 1], py = y - A[i + 2], pz = z - A[i + 3], X = A[i + 4], Y = A[i + 5], Z = A[i + 6];
    if (A[i] === 1) { let t = (px * X + py * Y + pz * Z) / A[i + 7]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - X * t, v = py - Y * t, w = pz - Z * t; return Math.sqrt(u * u + v * v + w * w) - (A[i + 8] + A[i + 9] * t); }
    const ct = A[i + 8], st = A[i + 9], a = px * X, b = (py * ct - pz * st) * Y, c = (py * st + pz * ct) * Z, k0 = Math.sqrt(a * a + b * b + c * c), d = a * X, e = b * Y, f = c * Z, k1 = Math.sqrt(d * d + e * e + f * f);
    return k1 < 1e-6 ? -A[i + 7] : k0 * (k0 - 1) / k1; };
  const eval_ = (A, x, y, z) => { let d = 1e3; for (let i = 0; i < A.length; i += 11) { const e = one(A, i, x, y, z), q = d - e, m = q < 0 ? k + q : k - q; d = q < 0 ? d : e; if (m > 0) d -= m * m / k * .25; } return d; };
  // Work in blocks: each keeps only the parts that can touch it, and empty blocks are skipped.
  const Q = 6, bn = N.map(n => Math.ceil(n / Q)), blocks = new Array(bn[0] * bn[1] * bn[2]), rad = Q * h * .87 + h * 2 + k; F.fill(1);
  for (let bz = 0; bz < bn[2]; bz++) for (let by = 0; by < bn[1]; by++) for (let bx = 0; bx < bn[0]; bx++) {
    const cx = lo[0] + (bx * Q + Q / 2) * h, cy = lo[1] + (by * Q + Q / 2) * h, cz = lo[2] + (bz * Q + Q / 2) * h, list = row(prims.filter(p => far(p, cx, cy, cz) < rad));
    blocks[bx + bn[0] * (by + bn[1] * bz)] = list; if (!list.length) continue;
    for (let z = bz * Q; z < Math.min(nz, bz * Q + Q); z++) for (let y = by * Q; y < Math.min(ny, by * Q + Q); y++) for (let x = bx * Q; x < Math.min(nx, bx * Q + Q); x++) F[x + nx * (y + ny * z)] = eval_(list, lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  }
  const partsAt = (x, y, z) => blocks[Math.floor((x - lo[0]) / h / Q) + bn[0] * (Math.floor((y - lo[1]) / h / Q) + bn[1] * Math.floor((z - lo[2]) / h / Q))];
  const idx = new Int32Array(F.length).fill(-1), pos = [], ind = [], st = [1, nx, nx * ny];
  const V = new Float64Array(8), CX = [0, 1, 0, 1, 0, 1, 0, 1], CY = [0, 0, 1, 1, 0, 0, 1, 1], CZ = [0, 0, 0, 0, 1, 1, 1, 1];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const b = x + y * nx + z * nx * ny, sg = F[b] < 0, r1 = b + nx, r2 = b + nx * ny, r3 = r2 + nx; if (F[b + 1] < 0 === sg && F[r1] < 0 === sg && F[r1 + 1] < 0 === sg && F[r2] < 0 === sg && F[r2 + 1] < 0 === sg && F[r3] < 0 === sg && F[r3 + 1] < 0 === sg) continue; let mask = 0;
    for (let n = 0; n < 8; n++) { const f = V[n] = F[b + CX[n] + CY[n] * nx + CZ[n] * nx * ny]; if (f < 0) mask |= 1 << n; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let i = 0; i < 8; i++) for (let bit = 1; bit < 8; bit <<= 1) { const j = i | bit; if (j === i || (V[i] < 0) === (V[j] < 0)) continue; const t = V[i] / (V[i] - V[j]); sx += CX[i] + (CX[j] - CX[i]) * t; sy += CY[i] + (CY[j] - CY[i]) * t; sz += CZ[i] + (CZ[j] - CZ[i]) * t; n++; }
    idx[b] = pos.length / 3; pos.push(lo[0] + (x + sx / n) * h, lo[1] + (y + sy / n) * h, lo[2] + (z + sz / n) * h);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const b = x + y * nx + z * nx * ny;
    for (let a = 0; a < 3; a++) {
      const s0 = F[b] < 0, s1 = F[b + st[a]] < 0; if (s0 === s1) continue;
      const u = st[(a + 1) % 3], w = st[(a + 2) % 3], q0 = idx[b - u - w], q1 = idx[b - w], q2 = idx[b], q3 = idx[b - u];
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
      if (s0) ind.push(q0, q1, q2, q0, q2, q3); else ind.push(q0, q2, q1, q0, q3, q2);
    }
  }
  const nv = pos.length / 3, nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), glow = new Float32Array(nv), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const names = Object.keys(bones), bi = Object.fromEntries(names.map((n, i) => [n, i])), W = new Float32Array(names.length), T = [0, 0, 0, 0], c = new THREE.Color(); for (const p of prims) p.at = bi[p.b];
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], e = h * .6, near = partsAt(x, y, z), parts = near.list;
    let gx = eval_(near, x + e, y, z) - eval_(near, x - e, y, z), gy = eval_(near, x, y + e, z) - eval_(near, x, y - e, z), gz = eval_(near, x, y, z + e) - eval_(near, x, y, z - e); const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz; W.fill(0); let tw = 0, r = 0, g = 0, b = 0, gw = 0, best = 1e9; if (spec.crisp) for (let n = 0; n < parts.length; n++) best = Math.min(best, one(near, n * 11, x, y, z)); // `crisp`: a vertex has the colour of the nearest part, for clothes of several colours
    for (let n = 0; n < parts.length; n++) { const p = parts[n], d = one(near, n * 11, x, y, z), w = spec.crisp ? Math.exp((best - d) / (h * .12)) : Math.exp(-Math.max(d + h, 0) / (h * .55)); r += p.c.r * w; g += p.c.g * w; b += p.c.b * w; gw += p.glow * w; tw += w; W[p.at] += Math.exp(-Math.max(d + h, 0) / (k * .45 + h)); }
    c.setRGB(r / tw, g / tw, b / tw); if (spec.paint) spec.paint(c, x, y, z, gx, gy, gz);
    const m = 1 + noise(x * 9 / spec.size + 40, (y + z) * 9 / spec.size + 40) * .14; col[i * 3] = c.r * m; col[i * 3 + 1] = c.g * m; col[i * 3 + 2] = c.b * m; glow[i] = gw / tw;
    let s = 0; for (let n = 0; n < 4; n++) { let j = 0; for (let q = 1; q < W.length; q++) if (W[q] > W[j]) j = q; T[n] = W[j]; si[i * 4 + n] = j; s += W[j]; W[j] = 0; } s ||= 1; for (let n = 0; n < 4; n++) sw[i * 4 + n] = T[n] / s;
  }
  const geo = new THREE.BufferGeometry(); geo.setIndex(ind);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const root = new THREE.Group(), B = {}, list = names.map(n => { const b = new THREE.Bone(); b.name = n; B[n] = b; return b; });
  for (const n of names) { const [par, x, y, z] = bones[n], q = par ? bones[par] : [0, 0, 0, 0]; B[n].position.set(x - q[1], y - q[2], z - q[3]); (par ? B[par] : root).add(B[n]); }
  const mesh = new THREE.SkinnedMesh(geo, furMaterial(spec)); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, spec.size * .5, 0), spec.size * 1.8);
  // add(): attach a rigid detail to a bone, placed in model space
  const add = (bone, obj, x, y, z) => { const q = bones[bone]; obj.position.set(x - q[1], y - q[2], z - q[3]); obj.traverse(m => { if (m.isMesh) m.castShadow = true; }); B[bone].add(obj); return obj; };
  spec.extras?.(add, B);
  root.userData = { rig: spec.rig, size: spec.size };
  return root;
}

/** `skin`: fine folds and pores, light that comes through the edge of the shadow, and a little shine that is broken by the pores. */
export function furMaterial({ glow = '#ffffff', sparkle = 0, rough = .8, size = 1, fur = .35, glsl = '', skin = 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 }), own = {}; let names = '';
  glsl = glsl.replace(/vec3\((\d\.\d{4}),(\d\.\d{4}),(\d\.\d{4})\)/g, (_, r, g, b) => { const n = 'uOwn' + Object.keys(own).length; own[n] = { value: new THREE.Vector3(+r, +g, +b) }; names += `uniform vec3 ${n};`; return n; }); // the colours of one person are values, not part of the program: so all people share it, and nothing has to be built in the middle of a game
  m.userData.u = { uGlow: { value: C(glow) }, uFlash: { value: 0 }, uIce: { value: 0 }, uPulse: { value: 1 }, ...own };
  m.userData.patch = u => s => {
    Object.assign(s.uniforms, u, { tEnv: AIR.tEnv, uEnvOn: AIR.uEnvOn });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow; vBind=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vGlow; varying vec3 vBind; uniform vec3 uGlow; uniform float uFlash,uIce,uPulse; ${names}
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 fp=vBind*vec3(70.,26.,34.)/${size.toFixed(2)}; float fa=n3(fp), fb=n3(fp*2.1), fn=fa*.6+fb*.4; diffuseColor.rgb*=1.+(fn-.5)*${(fur * 1.1).toFixed(2)};
      ${glsl}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.85,1.),uIce*.75);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(vec3(fa,fb,1.-(fa+fb)*.5)-.5)*${fur.toFixed(2)});
      ${skin ? 'float pk=1.-smoothstep(5.,11.,length(vViewPosition)); if(pk>0.){ float p0=fb; normal=normalize(normal+vec3(fa-.5,fb-.5,0.)*.10*pk); diffuseColor.rgb*=1.+((fb-.5)*.10+(fa-.5)*.08)*pk; roughnessFactor=clamp(roughnessFactor-.06+(p0-.5)*.18,.3,1.); }' : ''}`)
      .replace('#include <lights_fragment_end>', skin ? `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.44,.28)*directionalLights[0].color*RECIPROCAL_PI*.26*smoothstep(-.5,.05,nl)*smoothstep(.55,.0,nl);
        float th=pow(clamp(1.-dot(normal,geometryViewDir),0.,1.),2.), bk=pow(clamp(dot(-geometryViewDir,normalize(directionalLights[0].direction+normal*.35)),0.,1.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,.36,.20)*directionalLights[0].color*RECIPROCAL_PI*bk*(.12+.7*th); /* ears, fingers and edges shine red when the sun is behind them */ }
      #endif
      #if NUM_POINT_LIGHTS > 0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){ vec3 pc=pointLights[i].color; if(pc.r>0.){ vec3 lv=pointLights[i].position-geometryPosition; float ld=length(lv), pl=dot(normal,lv/ld); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.40,.24)*pc*getDistanceAttenuation(ld,pointLights[i].distance,pointLights[i].decay)*RECIPROCAL_PI*.22*smoothstep(-.5,.05,pl)*smoothstep(.55,.0,pl); } }
      #endif` : '#include <lights_fragment_end>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 sc=vBind*${(9 / size).toFixed(2)}; vec3 ci=floor(sc); float hs=h3(ci); vec3 so=vec3(h3(ci+3.),h3(ci+5.),h3(ci+9.))*.6+.2; float sp=smoothstep(.16,.02,length(fract(sc)-so))*step(.72,hs)*${sparkle.toFixed(2)};
      totalEmissiveRadiance+=uGlow*(vGlow*1.6*uPulse+sp*1.8+rim*${sparkle ? '.28' : '.05'})+vec3(1.,.35,.25)*uFlash+vec3(.1,.3,.4)*uIce;`);
  };
  m.onBeforeCompile = m.userData.patch(m.userData.u);
  m.customProgramCacheKey = () => `fur${size}${sparkle}${fur}${skin}${glsl}`;
  return m;
}
