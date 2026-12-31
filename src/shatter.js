// A marble that breaks: the ball is cut into curved, sharp pieces of glass, and each piece flies, turns, bounces and comes to rest by itself.
import * as THREE from 'three';
import { R, height } from './physics.js';
import { LOOKS, SUN, ENV } from './marble.js';
import { AIR } from './wind.js';
const PIECES = 24, STAY = 14, V = () => new THREE.Vector3();
/** Cut the ball: every small triangle of its skin goes to the nearest seed; the rim of each patch is joined to a point deep in the glass. */
function cut() {
  const seeds = Array.from({ length: PIECES }, (_, i) => { const y = 1 - 2 * (i + .5) / PIECES, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r + (Math.random() - .5) * .5, y + (Math.random() - .5) * .5, Math.sin(a) * r + (Math.random() - .5) * .5).normalize().multiplyScalar(.85 + Math.random() * .3); });
  const src = new THREE.IcosahedronGeometry(1, 7).attributes.position, cells = seeds.map(() => []), c = V(), key = p => p.toArray().map(n => Math.round(n * 1e4)).join();
  for (let i = 0; i < src.count; i += 3) { const t = [0, 1, 2].map(k => V().fromBufferAttribute(src, i + k)); c.copy(t[0]).add(t[1]).add(t[2]).divideScalar(3); let best = 0, d = -9; seeds.forEach((s, j) => { const e = s.dot(c) ; if (e > d) { d = e; best = j; } }); cells[best].push(t); }
  return cells.filter(t => t.length > 3).map(tris => {
    const edges = new Map(), rim = new Set(), mid = V(); let n = 0; for (const t of tris) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], back = key(b) + '|' + key(a); if (edges.has(back)) edges.delete(back); else edges.set(key(a) + '|' + key(b), [a, b]); mid.add(a); n++; } mid.divideScalar(n); for (const [a, b] of edges.values()) rim.add(key(a)).add(key(b));
    const deep = mid.clone().multiplyScalar(.12 + Math.random() * .45).add(V().random().subScalar(.5).multiplyScalar(.2)), centre = mid.clone().multiplyScalar(.75).addScaledVector(deep, .25), pos = [], nor = [], own = [], edge = [], skin = [];
    const put = (p, m, e, o) => { pos.push((p.x - centre.x) * R, (p.y - centre.y) * R, (p.z - centre.z) * R); nor.push(m.x, m.y, m.z); own.push(p.x, p.y, p.z); edge.push(e); skin.push(o); };
    for (const t of tris) for (const p of t) put(p, p, rim.has(key(p)) ? 1 : 0, 1);
    const f = V(), g = V(); for (const [a, b] of edges.values()) { f.subVectors(deep, b); g.subVectors(a, b); f.cross(g).normalize().negate(); if (f.dot(g.copy(a).add(b).multiplyScalar(.5).sub(centre)) < 0) f.negate(); for (const [p, e] of [[b, 1], [a, 1], [deep, 0]]) put(p, f, e, 0); }
    const geo = new THREE.BufferGeometry(); [['position', pos, 3], ['normal', nor, 3], ['own', own, 3], ['edge', edge, 1], ['skin', skin, 1]].forEach(([k, v, s]) => geo.setAttribute(k, new THREE.Float32BufferAttribute(v, s)));
    const hull = [...new Map([...[...edges.values()].map(e => e[0]), deep, mid.clone().normalize()].map(p => [key(p), p])).values()].map(p => p.clone().sub(centre).multiplyScalar(R)); return { geo, hull, centre: centre.multiplyScalar(R), a2: hull.reduce((s, p) => s + p.lengthSq(), 0) / hull.length };
  });
}
const glass = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, tint: { value: new THREE.Color() }, sun: { value: SUN }, uNight: AIR.uNight, tEnv: AIR.tEnv, uEnvOn: AIR.uEnvOn, kind: { value: 0 } },
  vertexShader: 'attribute vec3 own; attribute float edge,skin; varying vec3 n,w,o; varying float e,s; void main(){ n=normalize(mat3(modelMatrix)*normal); o=own; e=edge; s=skin; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
  fragmentShader: `varying vec3 n,w,o; varying float e,s; uniform vec3 cA,cB,tint,sun; uniform float kind; ${ENV}
    void main(){ vec3 V=normalize(w-cameraPosition), N=normalize(n+(1.-s)*.16*sin(o.yzx*26.+o.zxy*17.)); if(dot(N,V)>0.) N=-N; float light=.42+.75*max(dot(N,sun),0.), t=sin(o.y*5.+sin(o.x*4.)+o.z*3.), k=smoothstep(-.15,.15,t); vec3 r=reflect(V,N), col;
      if(mod(kind,2.)>.5) col=mix(mix(cA,cB,kind>2.?smoothstep(.55,.65,t):k)*(.4+.8*max(dot(N,sun),0.)+.2*N.y), mix(cA,vec3(.93,.95,.93),.55)*light, (1.-s)*.55);
      else { float thick=1.-abs(dot(N,V)); vec3 through=env(refract(V,N,.66))*mix(vec3(1.),tint,.75); float vein=smoothstep(.25,.75,abs(sin(atan(o.x,o.z)*1.5+o.y*1.9)))*smoothstep(1.,.5,length(o)+s*.25); col=mix(through,mix(cA,cB,k*.6)*light*1.25,kind>1.?.45:.28+.5*vein); col*=1.-.25*thick; }
      float F=.05+.95*pow(1.-max(dot(-V,N),0.),4.), g=max(dot(r,sun),0.); col=mix(col,env(r),F*.75); col+=vec3(1.,.96,.88)*(pow(g,260.)*7.+pow(g,24.)*.3); col=mix(col,mix(tint,vec3(1.),.7)*(.75+.4*max(sun.y,0.)),smoothstep(.86,1.,e)*.6);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export function makeShatter(scene) {
  const mat = glass(), parts = cut().map(c => { const m = new THREE.Mesh(c.geo, mat); m.castShadow = true; m.visible = false; scene.add(m); return { ...c, m, v: V(), w: V(), still: 0 }; }), Q = new THREE.Quaternion(), dq = new THREE.Quaternion(), r = V(), low = V(), u = V(), j = V(), x = V(); let left = 0, acc = 0, join = null;
  const hit = (p, imp) => { p.v.add(imp); p.w.add(x.crossVectors(low, imp).divideScalar(p.a2)); }; // a push at the point that touches the ground
  function move(p, dt) {
    p.v.y -= 15 * dt; const o = p.m.position; o.addScaledVector(p.v, dt); const a = p.w.length(); if (a > 1e-4) { dq.setFromAxisAngle(u.copy(p.w).divideScalar(a), a * dt); p.m.quaternion.premultiply(dq).normalize(); }
    let deep = 0; for (const h of p.hull) { r.copy(h).applyQuaternion(p.m.quaternion); const d = height(o.x + r.x, o.z + r.z) + .004 - (o.y + r.y); if (d > deep) { deep = d; low.copy(r); } } if (!deep) return; o.y += deep;
    u.crossVectors(p.w, low).add(p.v); if (u.y < 0) { const side = low.x * low.x + low.z * low.z, jn = -u.y * (u.y < -.9 ? 1.3 : 1) / (1 + side / p.a2), slip = Math.hypot(u.x, u.z), k = slip ? Math.min(.55 * jn, slip * .4) / slip : 0; hit(p, j.set(-u.x * k, jn, -u.z * k)); }
    const drag = Math.exp(-dt * 5); p.v.x *= drag; p.v.z *= drag; p.w.multiplyScalar(Math.exp(-dt * 7)); p.still = p.v.lengthSq() < .05 && p.w.lengthSq() < 1.5 ? p.still + dt : 0;
  }
  return {
    /** Breaks at `at`, pushed along (dx, dz) by a blow of speed `power`. */
    burst(at, look, dx, dz, power) {
      const [kind, a, b, tint] = LOOKS[look], f = mat.uniforms; f.cA.value.set(a); f.cB.value.set(b); f.tint.value.set(tint); f.kind.value = kind; join = null; left = STAY; acc = 0; Q.random(); const s = Math.min(1, power / 16);
      for (const p of parts) { r.copy(p.centre).applyQuaternion(Q); p.m.visible = true; p.m.scale.setScalar(1); p.m.position.copy(at).add(r); p.m.quaternion.copy(Q); p.still = 0; r.normalize(); const near = Math.max(0, -(r.x * dx + r.z * dz)), q = .6 + Math.random() * .9; // the struck side sprays out most
        p.v.set(r.x * 2.3 + dx * (1.2 + 2.6 * s), 1.1 + Math.max(0, r.y) * 2.6 + near * 1.4 + Math.random() * 1.2, r.z * 2.3 + dz * (1.2 + 2.6 * s)).multiplyScalar(q * (.7 + .5 * s)); p.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(26 * q); }
    },
    tick(dt) {
      if (join) { join.t += dt; const T = join.time, all = Math.min(1, join.t / T); for (const p of parts) { const k = Math.min(1, Math.max(0, (all - p.late * .8) / (.98 - p.late * .8))), e = k * k * (3 - 2 * k), s = Math.sin(e * Math.PI); p.m.scale.setScalar(Math.min(1, join.t * 4)); p.m.position.lerpVectors(p.from, p.to, e); const w = p.turn * (1 - e), dx = p.m.position.x - p.to.x, dz = p.m.position.z - p.to.z, c = Math.cos(w * s), n = Math.sin(w * s); p.m.position.set(p.to.x + dx * c - dz * n, p.m.position.y + s * p.high, p.to.z + dx * n + dz * c); p.m.quaternion.slerpQuaternions(p.q0, p.q1, e); } if (all >= 1) { join = null; for (const p of parts) { p.m.visible = false; p.still = 0; } } return; }
      if (left <= 0) return; left -= dt; acc = Math.min(acc + dt, .05); while (acc >= 1 / 240) { acc -= 1 / 240; for (const p of parts) if (p.still < .25) move(p, 1 / 240); } if (left < .8) for (const p of parts) { p.m.scale.setScalar(Math.max(.001, left / .8)); p.m.visible = left > 0; } },
    /** The other way round: the pieces rise from the sand, turn and close into a whole marble at `at`. Lasts `time` seconds. */
    gather(at, look, time) {
      const [kind, a, b, tint] = LOOKS[look], f = mat.uniforms; f.cA.value.set(a); f.cB.value.set(b); f.tint.value.set(tint); f.kind.value = kind; left = 0; Q.random(); join = { t: 0, time };
      parts.forEach((p, i) => { const o = p.m.position, near = Math.hypot(o.x - at.x, o.z - at.z) < 5 && p.still > 0; if (!near) { const w = i * 2.4, d = .5 + Math.random() * 1.7; o.set(at.x + Math.cos(w) * d, 0, at.z + Math.sin(w) * d); p.m.quaternion.random(); } o.y = height(o.x, o.z) + .04; p.from = o.clone(); p.q0 = p.m.quaternion.clone(); p.to = p.centre.clone().applyQuaternion(Q).add(at); p.q1 = Q.clone(); p.late = Math.random() * .4; p.high = .5 + Math.random() * 1.1; p.turn = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 6); p.m.visible = true; p.m.scale.setScalar(.001); });
    },
    /** Draw everything once before it is needed, so that the first break does not make the game stop. */
    all: parts.map(p => p.m), warm(at) { for (const p of parts) { p.m.visible = true; p.m.position.copy(at); } },
    clear() { left = 0; join = null; for (const p of parts) p.m.visible = false; },
  };
}
