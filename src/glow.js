// The hole to play for: inside it is a little darker than the sand around, as in a real one, and stays so. While the player pulls
// for a shot, the white circle round it (main.js) shines on the sand outside; the light never covers the hole itself.
import * as THREE from 'three';
import { height } from './physics.js';
import { clamp, damp } from './util.js';
const N = 64, ROWS = 20, SPILL = .7; // SPILL: how far the light reaches over the edge, in metres
export function holeGlow(scene) {
  const U = { r: { value: 1 }, lit: { value: 0 }, far: { value: 0 } }, g = new THREE.BufferGeometry(), idx = [], n = (N + 1) * ROWS;
  for (let k = 0; k < ROWS - 1; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('d', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx);
  // the walls get a little darker, then the light is added on top; some of the sand always shows through
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'attribute float d; varying float v; void main(){ v=d; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float v; uniform float r,lit,far; void main(){ float q=v/r, dark=smoothstep(1.05,.70,q)*.24, edge=abs(v-r-.1), shine=exp(-edge*(v<r+.1?15.:6.5))*smoothstep(r+${SPILL.toFixed(2)},r+.1,v);
      vec3 c=vec3(1.,.99,.96)*shine*(.50+.45*far); gl_FragColor=vec4(c*lit,dark);\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 2; scene.add(m); let key = '', glow = 0, then = 0;
  return {
    /** t: the hole, lit: is somebody here pulling for a shot at it? dist: metres to the eye (from far away the light is a little stronger). */
    show(t, lit, dist, time) {
      const now = performance.now(), dt = Math.min(.1, (now - then) / 1000); then = now; glow = damp(glow, lit ? 1 : 0, lit ? 9 : 6, dt);
      m.visible = !!t; if (!t) return; const r = t.r || .66, k = [t.x, t.z, r].join();
      if (k !== key) { key = k; const P = g.attributes.position, D = g.attributes.d; for (let j = 0; j < ROWS; j++) for (let i = 0; i <= N; i++) { const d = (r + SPILL) * j / (ROWS - 1), q = i / N * 6.283185, x = t.x + Math.cos(q) * d, z = t.z + Math.sin(q) * d, o = j * (N + 1) + i; P.setXYZ(o, x, height(x, z) + .03, z); D.setX(o, d); } P.needsUpdate = D.needsUpdate = true; U.r.value = r; }
      U.far.value = clamp((dist - 6) / 16); U.lit.value = (glow < .005 ? 0 : glow) * (.95 + .05 * Math.sin(time * 1.6));
    },
  };
}
