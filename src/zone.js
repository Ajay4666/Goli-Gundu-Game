// The safe zone of Zone battle: a wall of thin blue light round the hole.
import * as THREE from 'three';
import { height, HOLE } from './physics.js';
import { damp } from './util.js';
const N = 128, H = 34;
export function makeZone(scene) {
  const strip = (color, frag) => {
    const g = new THREE.BufferGeometry(), id = [], u = new Float32Array((N + 1) * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); for (let i = 0; i <= N; i++) { u.set([i, 0, i, 1], i * 4); if (i < N) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(id);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t; uniform vec3 c; const float H=${H}.; float h(vec2 p){ p=vec2(mod(p.x,997.),mod(p.y,997.)); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); } void main(){ ${frag} }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return m;
  };
  // the wall: deep electric blue up to the sky, with currents that run through it and a bright foot on the sand; thin close to the eyes, so that hands and marble stay clear
  const wall = strip('#1746ff', `vec2 p=vec2(u.x*1.1,u.y*H); float a=n(vec2(p.x*.55,p.y*.16-t*.35)), b=n(vec2(p.x*1.7+a*2.,p.y*.42+t*.55)), f=n(vec2(p.x*6.,p.y*.3-t*1.4)), vein=smoothstep(.10,0.,abs(b-.5))*.55+smoothstep(.07,0.,abs(a-.5))*.45, foot=exp(-p.y*2.6), low=exp(-p.y*.16);
    vec3 q=mix(c,vec3(.16,.56,1.),a*.55+vein*.5); q=mix(q,vec3(.72,.93,1.),clamp(vein*.35+foot*.85,0.,1.)); gl_FragColor=vec4(q, clamp((.015+.05*low+.02*b+.02*f*low+vein*(.02+.05*low)+foot*.4)*smoothstep(.6,.1,u.y)*mix(.12,1.,smoothstep(3.,10.,1./gl_FragCoord.w)),0.,.88)); `);
  let now = 0;
  const lay = (m, r) => { const p = m.geometry.attributes.position; for (let i = 0; i <= N; i++) { const q = i / N * Math.PI * 2, x = HOLE.x + Math.sin(q) * r, z = HOLE.z + Math.cos(q) * r, y = height(x, z) + .03; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x, y + H, z); } p.needsUpdate = true; };
  return {
    /** `r`: how far the zone reaches from the hole, 0: there is none. The wall glides to its new place. */
    tick(r, dt, time) {
      wall.visible = r > 0; if (!r) { now = 0; return; }
      if (now !== r) lay(wall, now = !now || Math.abs(now - r) < .01 ? r : damp(now, r, 1.3, dt));
      wall.material.uniforms.t.value = time;
    },
  };
}
