// The night: four street lamps and strings of coloured bulbs round the court, the wet ground as a mirror, and the quality settings.
// Which light it is, day or night, everybody chooses for their own screen; the bazaar is always lit at night.
import * as THREE from 'three';
import { height } from './physics.js';
import { AIR } from './wind.js';
import { CUT } from './world.js';
/** Things on this layer are not mirrored in the wet ground: the ground itself, grass, rain, your own hands and the aiming line. */
export const DRY = 1;
export const dry = o => { o.traverse(c => c.layers.set(DRY)); return o; };
const BULBS = ['#ffd24a', '#ff5a4a', '#5ad0ff', '#7dff8a', '#ff7ad0'];
/** Loose shining triangles: colours may be brighter than white, `f` is how a light blinks (0: steady, 1..2: a slow wave, above 2: a broken tube). */
export function shining(map = null) {
  const pos = [], col = [], uv = [], f = [], v = new THREE.Vector3(), o = {
    quad(a, b, c, d, k, t = [0, 0, 1, 1], b0 = 0) { const T = [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], P = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...P[i]); col.push(k.r, k.g, k.b); uv.push(...T[i]); f.push(b0); } },
    geo(g, m, k, b0 = 0) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(k.r, k.g, k.b); uv.push(0, 0); f.push(b0); } },
    done() {
      const g = new THREE.BufferGeometry(), a = (n, l, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(l, s)); a('position', pos, 3); a('color', col, 3); a('uv', uv, 2); a('f', f, 1);
      const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uWt = AIR.uWt; s.vertexShader = 'attribute float f; uniform float uWt; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=f>2.?.25+.75*step(.12,fract(sin(floor(uWt*11.+f*7.)*12.9898)*43758.5+.5*sin(uWt*.7+f))):f>0.?.55+.45*sin(uWt*2.2+f*37.):1.;'); s.fragmentShader = 'varying float vF;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vF;'); }; m.customProgramCacheKey = () => 'shining' + !!map;
      return new THREE.Mesh(g, m);
    },
  }; return o;
}
const BULB = new THREE.IcosahedronGeometry(.13, 0), M = new THREE.Matrix4();
/** A string of coloured bulbs that hangs from a to b. */
export function festoon(S, wire, a, b, sag = 1.2, gap = 1.15, power = 3.2) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round(L / gap)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < 14; i++) wire.push(...at(i / 14), ...at((i + 1) / 14)); for (let i = 1; i < n; i++) { const p = at(i / n); S.geo(BULB, M.makeTranslation(p[0], p[1] - .14, p[2]), new THREE.Color(BULBS[i % 5]).multiplyScalar(power), 1 + (i % 9) / 9); }
}
export const wires = (list, color = '#17161c') => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color })); };

const POSTS = [[-20.4, -9], [20.4, -9], [-20.4, 9.5], [20.4, 9.5]], ARM = 3.6, TALL = 9.4;
/** The lamps. They always stand in the scene, dark by day: a lamp that is added later would stop the game while every material is prepared again. */
export function makeLamps(scene, phone) {
  const g = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: '#2f3a3c' }), S = shining(), wire = [], add = (geo, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, iron); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); }, lights = [], heads = [];
  for (const [x, z] of POSTS) {
    const s = -Math.sign(x), y = height(x, z); add(new THREE.CylinderGeometry(.13, .2, TALL, 9), x, y + TALL / 2, z); add(new THREE.CylinderGeometry(.34, .42, .9, 9), x, y + .4, z); add(new THREE.CylinderGeometry(.07, .08, ARM, 7), x + s * ARM / 2, y + TALL + .12, z, Math.PI / 2 - s * .06); add(new THREE.CylinderGeometry(.16, .62, .5, 14), x + s * ARM, y + TALL + .08, z);
    S.geo(new THREE.SphereGeometry(.36, 10, 7), M.makeTranslation(x + s * ARM, y + TALL - .16, z), new THREE.Color(9, 6.2, 3.1)); heads.push([x + s * ARM, y + TALL - .2, z]);
  }
  const top = i => [POSTS[i][0], TALL + .1, POSTS[i][1]]; festoon(S, wire, top(0), top(1), 2.1); festoon(S, wire, top(0), top(2), 1.3); festoon(S, wire, top(1), top(3), 1.3);
  g.add(S.done(), wires(wire)); g.visible = false; scene.add(g); g.updateMatrixWorld(true); g.traverse(o => { o.matrixAutoUpdate = false; });
  const at = phone ? [[-11, 9.4, 13], [12, 9.4, -7]] : heads; for (const p of at) { const l = new THREE.PointLight('#ffd6a4', 0, 50, 1.3); l.position.set(...p); scene.add(l); lights.push(l); }
  heads.forEach((p, i) => AIR.uLamp.value[i].set(...p, 1));
  return { heads, /** n: 0 day, 1 night; fight 0..1: the lamps step back for the lights of the arena. */ set(n, fight = 0) { AIR.uNight.value = n; g.visible = n > .01; const flick = phone ? 1.7 : 1; for (const l of lights) l.intensity = n * 70 * flick * (1 - .72 * fight); } };
}

/** The wet ground as a mirror: the scene is drawn a second time, upside down, with fewer pixels; puddles show it sharply and the wet ground as long soft streaks. */
export function makeMirror(gl, scene) {
  const half = { type: THREE.HalfFloatType, generateMipmaps: false }, sharp = new THREE.WebGLRenderTarget(4, 4, half), soft = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false })), cam = new THREE.PerspectiveCamera(), S = new THREE.Vector2();
  const U = { uMir: { value: 0 }, tMir: { value: sharp.texture }, tMirS: { value: soft[1].texture }, mMir: { value: new THREE.Matrix4() } }; Object.assign(AIR, U);
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), P = new THREE.Vector3(), D = new THREE.Vector3(), up = new THREE.Vector3(), Y0 = .03;
  const tri = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-4;i<5;i++){ float f=float(i), k=exp(-f*f*.11); c+=min(texture2D(t,u+d*f).rgb,vec3(9.))*k; w+=k; } gl_FragColor=vec4(c/w,1.); }' })); tri.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); tri.frustumCulled = false; const flat = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); flat.add(tri); let had = 0;
  return {
    /** part: how many of the picture's pixels in each direction. 0: no mirror. */
    render(c, w, h, part) {
      if (part && U.uMir.value && had === part && (gl.shadowMap.needsUpdate || this.rest)) return false; /* the shadows are drawn anew in this picture, or there was a mirror in the last one: that one is good enough, because every place on the ground still finds its own light in it. So the work is shared out evenly */ had = part; U.uMir.value = part ? 1 : 0; if (!part) return false; w = Math.max(8, Math.round(w * part)); h = Math.max(8, Math.round(h * part)); if (sharp.width !== w || sharp.height !== h) { sharp.setSize(w, h); for (const t of soft) t.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
      c.updateMatrixWorld(); P.setFromMatrixPosition(c.matrixWorld); D.set(0, 0, -1).transformDirection(c.matrixWorld); up.set(0, 1, 0).transformDirection(c.matrixWorld);
      cam.position.set(P.x, 2 * Y0 - P.y, P.z); cam.up.set(up.x, -up.y, up.z); cam.lookAt(P.x + D.x, 2 * Y0 - P.y - D.y, P.z + D.z); cam.updateMatrixWorld(); cam.near = c.near; cam.far = c.far; cam.projectionMatrix.copy(c.projectionMatrix);
      U.mMir.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0), P.set(0, Y0, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); // nothing below the ground
      const sh = gl.shadowMap.needsUpdate, cut = CUT.value.w; gl.shadowMap.needsUpdate = false; CUT.value.w = 0; U.uMir.value = 0; gl.setRenderTarget(sharp); gl.render(scene, cam); const m = tri.material.uniforms; m.t.value = sharp.texture; m.d.value.set(0, .0085); tri.material.uniformsNeedUpdate = true; gl.setRenderTarget(soft[0]); gl.render(flat, ortho); m.t.value = soft[0].texture; m.d.value.set(.0016, .026); tri.material.uniformsNeedUpdate = true; gl.setRenderTarget(soft[1]); gl.render(flat, ortho); gl.setRenderTarget(null); gl.shadowMap.needsUpdate = sh; CUT.value.w = cut; U.uMir.value = 1; return true;
    },
  };
}
