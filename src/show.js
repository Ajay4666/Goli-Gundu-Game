// The preview while you choose: your character turns on a small stage, dances when chosen, and the marble lies next to it.
// It is drawn into a corner of the game's own picture first and copied from there, so a second 3D context is not needed.
import * as THREE from 'three';
import { makeKid, kidAhead } from './kids.js';
import { PEOPLE } from './people.js';
import { marble, LOOKS } from './marble.js';
import { height, R } from './physics.js';
import { damp, lerp } from './util.js';
const SUN2 = new THREE.Vector3(-.45, .6, .66).normalize(), DANCE = 3.2;
export function makeShow(gl, calm) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, .7, 1, 90), table = new THREE.Group(), base = height(0, 0); canvas.setAttribute('aria-hidden', 'true');
  scene.add(new THREE.HemisphereLight('#fff4e0', '#b9805a', 1.9), table); for (const [c, k, x, y, z] of [['#fff1d8', 3.1, -5, 9, 9], ['#ffd7a8', 2.2, 7, 6, -6], ['#9fd0ff', 1.1, -8, 4, -4]]) { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); }
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: 0 }, r: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform float t,r; void main(){ vec2 p=vec2(u.x*r,u.y+.12); float a=atan(p.y,p.x)*16./6.2832+t, s=smoothstep(.46,.54,abs(fract(a)-.5)*2.); vec3 c=mix(vec3(1.,.80,.17),vec3(1.,.70,.10),s); c=mix(vec3(1.,.95,.62),c,smoothstep(.0,.95,length(p))); gl_FragColor=vec4(c,1.); }' })); rays.frustumCulled = false; rays.renderOrder = -9; scene.add(rays);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.7, .5, 48), new THREE.MeshStandardMaterial({ color: '#c81e5b', roughness: .7 })), rim = new THREE.Mesh(new THREE.TorusGeometry(3.5, .09, 8, 60).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: .6 })); stage.position.y = -.26; table.add(stage, rim);
  const dark = (r, x, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(.16,.01,.05,.6*smoothstep(1.,.1,length(u))); }' })); m.position.set(x, .01, z); table.add(m); return m; }, shade = dark(1.5, 0, 0), under = dark(1.25, 1.95, 2.1);
  // Drawn with smooth edges into a picture of its own, then copied to the corner.
  const smooth = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false, internalFormat: 'RGBA8', colorSpace: THREE.SRGBColorSpace }); smooth.isXRRenderTarget = true; // (this name makes three.js write the finished screen colours into it)
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: smooth.texture } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb,1.); }' })); copy.frustumCulled = false;
  const made = new Map(); let char = -1, look = -1, kid = null, ball = null, due = 0, party = 0, style = 0, spin = 0, turn = 0, push = 0, drag = null, time = 0, ballIn = 0, near = 0, floor = 0, asked = -1;
  const free = k => { table.remove(k.g); k.g.traverse(o => o.geometry?.dispose()); };
  const bring = () => { due = 0; let k = made.get(char); if (!k && asked !== char) { const c = asked = char; kidAhead(PEOPLE[c]).then(() => { if (char === c && !kid) bring(); else if (asked === c) asked = -1; }); return; } asked = -1; if (!k) { k = makeKid(PEOPLE[char]); k.g.position.y = 0; table.add(k.g); if (made.size > 5) { const [c, old] = made.entries().next().value; free(old); made.delete(c); } } made.delete(char); made.set(char, k); for (const q of made.values()) q.g.visible = q === k; kid = k; k.sit(0, 0); k.jump(); k.act('stand', 0, 0, 0); k.head(0, true); canvas.classList.add('on'); if (party > 0) k.mood('laugh', DANCE); };
  canvas.addEventListener('pointerdown', e => { drag = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch {} }); canvas.addEventListener('pointermove', e => { if (drag == null) return; push = (e.clientX - drag) * .012; turn += push; drag = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
  canvas.addEventListener('click', () => { if (Math.abs(push) < .01) api.cheer(); push = 0; });
  const api = {
    canvas, scene, cam, table, rays, get kid() { return kid; }, get ball() { return ball; },
    /** Show this person and this marble (-1: none yet). `wait`: seconds before the body is built, while the mouse only passes over the pictures. */
    set(c, l, wait = .03) {
      if (c !== char) { char = c; canvas.classList.remove('on'); kid = null; due = made.has(c) ? .001 : wait; turn = 0; }
      if (l !== look) { look = l; if (ball) { table.remove(ball); ball.material.dispose(); ball = null; } if (l >= 0) { ball = marble(LOOKS[l]); ball.material.uniforms.sun.value = SUN2; ball.material.uniforms.uNight = { value: 0 }; ball.material.uniforms.uEnvOn = { value: 0 }; ball.material.uniforms.seed.value = 2.3; ball.castShadow = false; table.add(ball); ballIn = 0; } } under.visible = !!ball;
    },
    /** A dance, for the one who was chosen. */
    cheer() { if (calm) return; party = DANCE; style = style + 1 + Math.floor(Math.random() * 2); kid?.mood('laugh', DANCE); },
    pose(dt) {
      time += dt; if (due && (due -= dt) <= 0) bring(); if (drag == null && !calm) turn = damp(turn, Math.sin(time * .5) * .45, .8, dt); table.rotation.y = turn; shade.visible = !!kid;
      if (kid) { const was = party > 0; party = Math.max(0, party - dt); if (party > 0) kid.fight({ x: 0, z: 0, face: .3, m: null, end: 1, style, gap: 7, chin: 7 }, time, dt); else { if (was) kid.act('stand', 0, 0, 0); kid.tick(time, dt, cam.position); } kid.g.position.y -= height(kid.g.position.x, kid.g.position.z); kid.g.updateMatrixWorld(true); }
      if (ball) { ballIn = Math.min(1, ballIn + dt * 2.6); const s = 1.12 / R, k = ballIn, h = Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k) * 4; ball.scale.setScalar(s * lerp(.6, 1, k)); ball.position.set(1.95, 1.12 + h, 2.1); spin += dt * (calm ? 0 : .8 + (1 - k) * 9); const looks = [7, 9, 19].includes(LOOKS[look][0]); ball.rotation.set(looks ? 0 : .25, (looks ? Math.sin(time * 1.1) * .55 - .15 : spin) - turn, 0) /* faces and eyes look at you */; under.scale.setScalar(1 - h * .12); }
    },
    /** Before the real picture of this frame is drawn. */
    draw(dt) {
      const pr = gl.getPixelRatio(), W = gl.domElement.width, H = gl.domElement.height, k = Math.min(devicePixelRatio, 1.6, W / (canvas.clientWidth || 1), H / (canvas.clientHeight || 1)), w = Math.floor(canvas.clientWidth * k), h = Math.floor(canvas.clientHeight * k); if (w < 20 || h < 20) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      this.pose(dt); const a = w / h, plate = canvas.parentElement?.nextElementSibling, top = ball && a < .9 ? 40 / canvas.clientHeight : 0, f = Math.max(.35, plate ? (plate.offsetTop + 14) / canvas.clientHeight - top : 1), tall = 10.9, half = Math.max(tall / 2 / f, 3.15 / a), d = half / Math.tan(cam.fov * Math.PI / 360), low = half * 2 * (1 - f - top) + .55 + Math.max(0, half * 2 * f - tall) * .5; // everything above the name plate belongs to the figure
      near = near ? damp(near, half, 7, dt) : half; floor = near === half ? low : damp(floor, low, 7, dt); const y = near - floor; cam.aspect = a; cam.position.set(0, y + 1.3, near / half * d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); rays.material.uniforms.t.value = calm ? 0 : time * .25; rays.material.uniforms.r.value = a;
      if (smooth.width !== w || smooth.height !== h) smooth.setSize(w, h); gl.setRenderTarget(smooth); gl.render(scene, cam);
      gl.setRenderTarget(null); gl.setViewport(0, 0, w / pr, h / pr); gl.setScissor(0, 0, w / pr, h / pr); gl.setScissorTest(true); gl.render(copy, cam); pen.drawImage(gl.domElement, 0, H - h, w, h, 0, 0, w, h); gl.setScissorTest(false); gl.setViewport(0, 0, W / pr, H / pr);
    },
  };
  return api;
}
