// What makes a blow felt: a bright trail behind the fist or foot, a flash and a ring where it lands.
import * as THREE from 'three';
const N = 14, v = () => new THREE.Vector3();
export function makeFx(scene) {
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const trails = [0, 1].map(() => { const g = new THREE.BufferGeometry(), p = new Float32Array(N * 6), c = new Float32Array(N * 6), id = []; for (let i = 0; i < N - 1; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(id); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, vertexColors: true })); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, p, c, pts: [] }; });
  const quad = new THREE.PlaneGeometry(2, 2), flash = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...add, depthTest: false, uniforms: { t: { value: 1 }, hue: { value: new THREE.Color() }, turn: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform float t,turn; uniform vec3 hue; void main(){ float r=length(u), a=atan(u.y,u.x)+turn, s=pow(abs(cos(a*3.5)),14.)*.75+pow(abs(cos(a*5.+1.)),20.)*.5, core=smoothstep(.34*(1.-t),0.,r), ray=s*smoothstep(1.,.1,r)*(1.-t), q=.25+t*.7, ring=smoothstep(.07,0.,abs(r-q))*(1.-t); vec3 c=vec3(1.,.95,.8)*core*2.+hue*ray*2.2+hue*ring*.9; gl_FragColor=vec4(c*smoothstep(1.,.92,r),1.); }' })); m.visible = false; m.renderOrder = 9; scene.add(m); return { m, t: 9, long: .2 }; }); let next = 0; const d = v(), s = v(), e = v();
  return {
    /** A new point of a trail, or null when the limb is not striking. */
    trail(i, at, color) { const T = trails[i]; if (at) { T.pts.unshift(at.clone()); T.color = color; } else if (T.pts.length) T.pts.pop(); if (T.pts.length > N) T.pts.length = N; if (!at && T.pts.length) T.pts.pop(); },
    hit(at, size, color) { const f = flash[next = (next + 1) % 4]; f.m.position.copy(at); f.m.scale.setScalar(size); f.t = 0; f.long = .16 + size * .05; f.m.material.uniforms.hue.value.set(color); f.m.material.uniforms.turn.value = Math.random() * 6; f.m.visible = true; },
    tick(dt, cam) {
      for (const f of flash) if (f.m.visible) { f.t += dt; f.m.material.uniforms.t.value = Math.min(1, f.t / f.long); f.m.quaternion.copy(cam.quaternion); if (f.t > f.long) f.m.visible = false; }
      for (const T of trails) { const n = T.pts.length; T.m.visible = n > 2; if (n < 3) continue; const C = new THREE.Color(T.color); for (let i = 0; i < N; i++) { const k = Math.min(i, n - 1), a = T.pts[Math.max(0, k - 1)], b = T.pts[Math.min(n - 1, k + 1)], p = T.pts[k], w = .3 * (1 - k / (n - 1)), l = (1 - k / (n - 1)) ** 1.5 * .8; d.subVectors(a, b); e.subVectors(cam.position, p); s.crossVectors(d, e).normalize().multiplyScalar(w); T.p.set([p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z], i * 6); T.c.set([C.r * l, C.g * l, C.b * l, C.r * l, C.g * l, C.b * l], i * 6); } T.m.geometry.attributes.position.needsUpdate = T.m.geometry.attributes.color.needsUpdate = true; }
    },
    all: [...trails, ...flash].map(o => o.m), warm(at) { this.hit(at, 1, '#fff'); for (const T of trails) T.m.visible = true; }, clear() { for (const f of flash) f.m.visible = false; for (const T of trails) { T.pts.length = 0; T.m.visible = false; } },
  };
}
