// The light round the hole to play for: a bright ring on the sand, a soft shine around it and a low curtain of light, so that it is
// easy to see from 30 m away and in the dark forest as well as from close by.
import * as THREE from 'three';
import { height } from './physics.js';
import { clamp } from './util.js';
const N = 72, RINGS = 14, WIDE = 2.4, END = '\n#include <colorspace_fragment>\n}';
/** How the light looks in each place: it has to stand out from the ground there. */
const HUES = { amazon: ['#fff6a8', '#ffc21a'], village: ['#ffffff', '#00aaff'], tea: ['#ffffff', '#00aaff'], school: ['#ffffff', '#00aaff'], beach: ['#ffffff', '#0090ff'] };
export function holeGlow(scene) {
  const U = { core: { value: new THREE.Color() }, hue: { value: new THREE.Color() }, bold: { value: 1 }, w: { value: .05 }, tall: { value: .4 }, on: { value: 0 }, beat: { value: 1 }, far: { value: 0 } }, PAR = 'uniform vec3 core,hue; uniform float bold,w,tall,on,beat,far; ';
  const make = (rows, vs, fs) => {
    const g = new THREE.BufferGeometry(), idx = [], n = (N + 1) * rows; for (let k = 0; k < rows - 1; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('d', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: PAR + 'attribute float d; varying float v; void main(){ v=d; vec3 p=position; ' + vs + ' gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: PAR + 'varying float v; void main(){ ' + fs + END })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return m;
  };
  // v: metres from the edge of the hole. The ring is brighter than white, so the picture gets a real glow from it.
  const flat = make(RINGS, '', 'float q=abs(v-.08-w), c=smoothstep(w*1.25,w*.7,q), h=exp(-max(q-w,0.)*(2.6-far*1.1))*smoothstep(2.4,1.2,v)*(.62+.2*far); vec3 l=mix(hue*1.25,core*(2.1+far),c); gl_FragColor=vec4(l,min(1.,on*beat*max(c,h*bold)));');
  const veil = make(2, 'p.y+=v*tall;', 'float a=1.-v; gl_FragColor=vec4(mix(hue*1.3,core*1.5,a*a*a*.6),min(1.,on*beat*bold*a*a*a*(.34+.46*far)));');
  let key = '';
  return {
    /** t: the hole, strength 0..1, far: metres to the eye. */
    show(t, place, strength, dist, time) {
      flat.visible = veil.visible = !!t; if (!t) return; const r = t.r || .66, k = [t.x, t.z, r, place].join();
      if (k !== key) {
        key = k; const [a, b] = HUES[place] || HUES.village; U.core.value.set(a); U.hue.value.set(b); U.bold.value = place === 'amazon' ? 1 : 1.45; /* bright sand needs more */
        const put = (m, rows, at) => { const P = m.geometry.attributes.position, D = m.geometry.attributes.d; for (let j = 0; j < rows; j++) for (let i = 0; i <= N; i++) { const [d, v] = at(j), q = i / N * 6.283185, x = t.x + Math.cos(q) * (r + d), z = t.z + Math.sin(q) * (r + d), o = j * (N + 1) + i; P.setXYZ(o, x, height(x, z) + .04, z); D.setX(o, v); } P.needsUpdate = D.needsUpdate = true; };
        put(flat, RINGS, j => { const d = -.12 + (WIDE + .12) * (j / (RINGS - 1)) ** 1.8; return [d, d]; }); put(veil, 2, j => [.1, j]);
      }
      const f = clamp((dist - 5) / 18); U.far.value = f; U.w.value = clamp(dist * .0065, .035, .17); U.tall.value = .3 + f * .95; U.on.value = strength; U.beat.value = .88 + .12 * Math.sin(time * 2.6);
    },
  };
}
