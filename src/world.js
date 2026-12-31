// The village around the court: sky, sun, houses, palms, a neem tree, a temple tower far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './physics.js';
import { joined } from './join.js';
import { SUN, sunWay } from './marble.js';
import { rng, noise, lerp, sleepy } from './util.js';
import { beach } from './beach.js';
import { school } from './school.js';
import { tea } from './tea.js';
import { amazon } from './amazon.js';
import { bazaar } from './bazaar.js';
import { dry } from './night.js';
import { bend, LANE } from './wind.js';
import { grain, glowLeaf } from './look.js';
const r = rng(4417), rnd = (a, b) => a + r() * (b - a);
const std = (color, { roughness, metalness, ...o } = {}) => new THREE.MeshLambertMaterial({ color, ...o }); // dull things: the cheaper light looks the same
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** One geometry from loose triangles: tri(p0, p1, p2, normal, color). */
function soup() {
  const pos = [], nor = [], col = [], uv = [];
  return {
    tri(a, b, c, n, k, t) { pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); col.push(k.r, k.g, k.b, k.r, k.g, k.b, k.r, k.g, k.b); if (t) uv.push(...t); },
    done() {
      const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      f('position', pos, 3); f('normal', nor, 3); f('color', col, 3); if (uv.length) f('uv', uv, 2); return g;
    },
  };
}

function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, rim: { value: new THREE.Color(1, .77, .5) }, dusk: { value: 0 }, cloud: { value: .12 }, gloom: { value: 0 }, flash: { value: 0 }, bow: { value: 0 }, drift: { value: 0 }, night: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, rim; uniform float dusk, cloud, gloom, flash, bow, drift, night;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.05+3.1;a*=.5;}return s;}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(rim,vec3(.40,.68,.92),smoothstep(0.,.27,y)); c=mix(c,vec3(.10,.34,.70),smoothstep(.22,.9,y));
        vec2 q=v.xz/(y+.16)+drift; float k=y>.02?smoothstep(.54-.34*cloud,.80-.36*cloud,fb(q*.95+4.))*smoothstep(.02,.2,y):0.; if(k>0.) c=mix(c,mix(vec3(1.,.80,.62),vec3(1.,.97,.92),smoothstep(.5,.85,fb(q*1.9+9.))),k*.85);
        if(gloom>0.){ float g=fb(q*.7+9.), g2=fb(q*2.1-drift*2.); c=mix(c,mix(vec3(.30,.33,.38),vec3(.62,.66,.70),smoothstep(.25,.8,g*.65+g2*.35))*mix(1.12,.85,smoothstep(0.,.6,y)),gloom*.96); }
        if(bow>0.){ float b=dot(v,normalize(vec3(.42,-.50,-.86))), w=(b-.545)/.036; if(w>0.&&w<1.) c+=bow*.30*smoothstep(0.,.10,y)*(1.-.55*smoothstep(.1,.55,y))*smoothstep(0.,.2,w)*smoothstep(1.,.8,w)*clamp(vec3(1.6-abs(w-.16)*4.6,1.35-abs(w-.46)*4.2,1.5-abs(w-.84)*4.4),0.,1.); }
        float s=max(dot(v,sun),0.); c+=vec3(1.,.76,.44)*(pow(s,9.)*.30+pow(s,60.)*.25+pow(s,900.)*5.)*(1.-gloom); c+=vec3(.55,.60,.75)*flash*(.35+k);
        vec3 e=mix(vec3(.95,.30,.10),vec3(.24,.10,.26),smoothstep(0.,.26,y)); e=mix(e,vec3(.035,.045,.13),smoothstep(.2,.7,y)); e+=mix(vec3(.5,.14,.12),vec3(.12,.06,.12),y*2.)*k*.6+vec3(1.,.5,.2)*pow(s,14.)*.35; c=mix(c,e,dusk);
        if(night>0.){ /* a deep blue sky with stars, a moon, and the shine of the town over the houses */ vec3 b=mix(vec3(.115,.085,.135),vec3(.022,.036,.105),smoothstep(0.,.34,y)); b=mix(b,vec3(.008,.014,.05),smoothstep(.3,.95,y)); b=mix(b,vec3(.085,.085,.125)*(.75+.5*fb(q*.8+2.)),k*(1.-gloom)*.8); b=mix(b,vec3(.075,.07,.095)*(.7+.6*fb(q*1.1+5.)),gloom);
          vec2 g=vec2(atan(v.x,-v.z)*38.,asin(clamp(v.y,-1.,1.))*52.), i=floor(g), f=fract(g)-.5; float r=h(i), t=smoothstep(.085,.0,length(f-(vec2(h(i+7.),h(i+3.))-.5)*.7))*step(.86,r); b+=vec3(.85,.92,1.)*t*(.25+1.1*h(i+1.))*smoothstep(.05,.3,y)*(1.-gloom)*(1.-k);
          vec3 mo=normalize(vec3(-.34,.40,-.85)); float a=dot(v,mo), disc=smoothstep(.99925,.99945,a); b+=(vec3(.42,.5,.72)*(pow(max(a,0.),220.)*.28+pow(max(a,0.),1800.)*.5)+vec3(2.1,2.05,1.85)*disc*(.72+.28*n(v.xy*90.)))*(1.-gloom*.85)*(1.-k*.7); c=mix(c,b+vec3(.4,.45,.65)*flash*(.3+k),night); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

const bark = std('#7d6650'), palmLeaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); palmLeaf.userData.sway = 3;
let crownGeo;
function crown() { // coconut fronds: a drooping rib with narrow leaflets on both sides
  if (crownGeo) return crownGeo; const s = soup(), k = new THREE.Color();
  for (let f = 0; f < 17; f++) {
    const a = f / 17 * 12.566 + rnd(-.2, .2), up = f < 9 ? rnd(.1, .5) : rnd(.6, 1.15), L = rnd(6.4, 8), ca = Math.cos(a), sa = Math.sin(a);
    const at = t => { const o = L * t * Math.cos(up * (1 - t * .6)); return [ca * o, L * (Math.sin(up) * t - t * t * (.75 + (1.2 - up) * .35)), sa * o]; };
    for (let i = 1; i < 30; i++) for (const side of [-1, 1]) {
      const t = i / 30, p = at(t), q = at(t + .028), e = at(Math.min(1, t + .13)), w = 1.75 * Math.sin(Math.PI * (.12 + t * .83)) * side;
      const tip = [e[0] - sa * w, e[1] - .55 * Math.abs(w), e[2] + ca * w]; k.setHSL(.24 + r() * .05, .58, .19 + r() * .11); s.tri(p, q, tip, [ca * .3 - sa * side * .3, .85, sa * .3 + ca * side * .3], k);
    }
  }
  return crownGeo = s.done();
}
function palm(x, z, h, lean = 1) {
  const g = new THREE.Group(), a = rnd(0, 6.28), dx = Math.cos(a) * lean, dz = Math.sin(a) * lean;
  const c = new THREE.CatmullRomCurve3([[0, -1, 0], [dx * .2, h * .3, dz * .2], [dx * .9, h * .7, dz * .9], [dx * 2, h, dz * 2]].map(p => new THREE.Vector3(...p)));
  const t = new THREE.TubeGeometry(c, 20, .42, 8), p = t.attributes.position; // taper towards the top
  for (let i = 0; i <= 20; i++) { const o = c.getPointAt(i / 20), k = lerp(1.25, .62, i / 20) * (i % 2 ? .93 : 1.05); for (let j = 0; j <= 8; j++) { const n = i * 9 + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * k, o.y + (p.getY(n) - o.y) * k, o.z + (p.getZ(n) - o.z) * k); } }
  g.add(mesh(t, bark)); const top = mesh(crown(), palmLeaf, dx * 2, h, dz * 2); top.rotation.y = rnd(0, 6); g.add(top); g.userData.top = top;
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(.42, 10, 8), std(i % 2 ? '#7f8f2c' : '#a9792f'), dx * 2 + Math.cos(i * 1.25) * .6, h - .5, dz * 2 + Math.sin(i * 1.25) * .6));
  g.position.set(x, height(x, z), z); return g;
}

let leafMat;
function foliage(blobs, n, size) { // leaf cards spread over soft balls; normals point out of the ball so it shades as one mass
  leafMat ||= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: .42, map: canvas(512, 512, x => { x.scale(4, 4); let q = 5; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { x.save(); x.translate(18 + r() * 92, 18 + r() * 92); x.rotate(r() * 6.3); const l = 62 + r() * 32, leaf = s => { x.beginPath(); x.moveTo(-15, 0); x.bezierCurveTo(-8, -7.5 * s, 5, -7 * s, 16, 0); x.closePath(); x.fill(); }; x.fillStyle = `hsl(${40 + R() * 40},${R() * 14}%,${l}%)`; leaf(1); x.fillStyle = `hsl(${40 + R() * 40},8%,${l * .8}%)`; leaf(-1); x.strokeStyle = `hsla(60,30%,${Math.min(98, l * 1.25)}%,.9)`; x.lineWidth = .7; x.beginPath(); x.moveTo(-17, 0); x.lineTo(15, 0); x.stroke(); x.lineWidth = .3; for (let j = -10; j < 12; j += 3.6) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(j, 0); x.lineTo(j + 4, s * 4.2 * (1 - Math.abs(j) / 18)); x.stroke(); } x.restore(); }
  }) });
  leafMat.userData.sway = 2; const s = soup(), k = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < n; i++) {
    const u = rnd(-1, 1), a = rnd(0, 6.28), w = Math.sqrt(1 - u * u), d = [w * Math.cos(a), u, w * Math.sin(a)], R = br * rnd(.7, 1.03), z = size * rnd(.7, 1.3); q.setFromEuler(e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
    const P = [[-z, -z], [z, -z], [z, z], [-z, z]].map(([x, y]) => { const v = new THREE.Vector3(x, y, 0).applyQuaternion(q); return [bx + d[0] * R + v.x, by + d[1] * R * .75 + v.y, bz + d[2] * R + v.z]; });
    k.setHSL(.23 + r() * .06, .5, (.15 + r() * .09) * (.75 + .35 * (u + 1) / 2)); const N = [d[0], d[1] * .8 + .35, d[2]];
    s.tri(P[0], P[1], P[2], N, k, [0, 0, 1, 0, 1, 1]); s.tri(P[0], P[2], P[3], N, k, [0, 0, 1, 1, 0, 1]);
  }
  return mesh(s.done(), leafMat);
}
function neem(x, z) {
  const g = new THREE.Group(), limb = (p, r0) => g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v))), 12, r0, 9), std('#5b4433')));
  limb([[0, -1, 0], [.3, 4, 0], [-.2, 8, .4], [.4, 13, 0]], 1.35); limb([[0, 6, 0], [-3, 9.5, 1], [-6, 13, 1]], .7); limb([[0, 6.5, 0], [3, 10, -1], [6.5, 13, -2]], .65); limb([[0, 7, 0], [.5, 10, 3], [1, 13, 6]], .55);
  g.add(foliage([[0, 17, 0, 6.5], [-7, 14.5, 1, 5], [7, 14.5, -2, 5.2], [1, 14, 6.5, 4.8], [-1, 14.5, -6, 5], [3, 20, 1, 4.2]], 210, .85));
  const base = mesh(new THREE.CylinderGeometry(4.2, 4.5, 1.5, 28), std('#f0e6d6'), 0, .6); g.add(base); const band = mesh(new THREE.CylinderGeometry(4.53, 4.56, .4, 28), std('#b5301f'), 0, .55); g.add(band);
  g.position.set(x, height(x, z), z); return g;
}

/** A window: dark by day, with a lamp behind it at night. */
const LIT = k => ({ emissive: '#ffa54a', emissiveIntensity: 0, userData: { lit: k } });
let thatch, limeW;
function house(x, z, ry, wall, door, w = 15, d = 10) {
  thatch ||= canvas(256, 256, (c, W, H) => { c.fillStyle = '#9b7443'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { c.strokeStyle = `hsl(${30 + r() * 12},${30 + r() * 22}%,${22 + r() * 40}%)`; const a = r() * W, b = r() * H; c.beginPath(); c.moveTo(a, b); c.lineTo(a + r() * 6 - 3, b + 10 + r() * 18); c.stroke(); } for (let y = 0; y < H; y += 64) { const g = c.createLinearGradient(0, y, 0, y + 20); g.addColorStop(0, 'rgba(40,22,8,.6)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, y, W, 20); } });
  limeW ||= canvas(256, 128, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(110,70,40,${r() * .07})`; c.beginPath(); c.ellipse(r() * W, r() * H, 4 + r() * 22, 3 + r() * 10, 0, 0, 7); c.fill(); } const g = c.createLinearGradient(0, H, 0, H * .55); g.addColorStop(0, 'rgba(130,66,28,.55)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  const g = new THREE.Group(), H = 7; g.add(mesh(box(w, H, d), std(wall, { map: limeW }), 0, H / 2));
  g.add(mesh(box(w + 3, 1.3, d + 6), std('#a8492a'), 0, .4, 1.6), mesh(box(w + 3.06, .28, d + 6.06), std('#f5ead9'), 0, .98, 1.6)); // raised porch
  for (const px of [-1, -.33, .33, 1]) g.add(mesh(new THREE.CylinderGeometry(.22, .26, 5.6, 10), std('#5a3320'), px * (w / 2 + .6), 3.7, d / 2 + 3.6));
  const roof = new THREE.ConeGeometry(1, 1, 4, 1); roof.rotateY(Math.PI / 4); roof.scale((w + 7) / Math.SQRT2, 7.5, (d + 12) / Math.SQRT2); const t = thatch.clone(); t.repeat.set(8, 2.5); t.needsUpdate = true; const flat = roof.toNonIndexed(); flat.computeVertexNormals();
  g.add(mesh(flat, std('#ffffff', { map: t, roughness: 1 }), 0, H + 2.6, 1.2));
  g.add(mesh(box(2.9, 5, .3), std('#3a2015'), 0, 3.4, d / 2 + .06), mesh(box(1.1, 4.5, .3), std(door), -.62, 3.25, d / 2 + .16), mesh(box(1.1, 4.5, .3), std(door), .62, 3.25, d / 2 + .16));
  for (const s of [-1, 1]) { g.add(mesh(box(2.3, 2.1, .3), std('#3a2015', LIT(1.5)), s * w * .32, 4.2, d / 2 + .06)); for (let i = -2; i <= 2; i++) g.add(mesh(box(.1, 1.9, .2), std(door), s * w * .32 + i * .42, 4.2, d / 2 + .2)); }
  g.position.set(x, height(x, z) - .2, z); g.rotation.y = ry; return g;
}
function pot(x, z, s, c = '#a94a24') { const p = [[0, 0], [.55, .03], [.95, .4], [1.05, .85], [.8, 1.3], [.45, 1.5], [.42, 1.66], [.62, 1.8], [.56, 1.84], [.34, 1.66]].map(v => new THREE.Vector2(v[0] * s, v[1] * s)); return mesh(new THREE.LatheGeometry(p, 28), std(c, { side: THREE.DoubleSide, roughness: .7 }), x, height(x, z) - .05, z); }

function tower(x, z, s) { // gopuram: shrinking storeys with bright little figures, barrel roof and brass finials
  const g = new THREE.Group(), cols = ['#e2b04a', '#3f8f9b', '#d9705a', '#7fa65a', '#c65b86']; g.add(mesh(box(26, 13, 16), std('#cfb48e'), 0, 6)); g.add(mesh(box(6, 9.5, 16.4), std('#33211a'), 0, 4.6));
  let y = 12.5; for (let i = 0; i < 6; i++) {
    const w = 24 - i * 2.9, d = 14.5 - i * 1.5, h = 5.4 - i * .35; g.add(mesh(box(w, h, d), std(i % 2 ? '#e6c79a' : '#dcae7c'), 0, y + h / 2), mesh(box(w + 1.6, .8, d + 1.4), std(cols[i % 5]), 0, y + h));
    const n = Math.round(w / 2); for (let j = 0; j < n; j++) if (Math.abs(j - (n - 1) / 2) > .8) g.add(mesh(box(.95, h * .62, .9), std(cols[(i + j) % 5]), (j - (n - 1) / 2) * (w / n), y + h * .42, d / 2 + .3)); g.add(mesh(box(1.7, h * .7, .5), std('#3a231b', LIT(1.9)), 0, y + h * .42, d / 2 + .1)); y += h;
  }
  const b = mesh(new THREE.CylinderGeometry(2.7, 2.7, 9.5, 18), std('#d9a441'), 0, y + 1.6); b.rotation.z = Math.PI / 2; g.add(b); for (let i = -2; i <= 2; i++) g.add(mesh(new THREE.ConeGeometry(.45, 2.6, 8), std('#ffd560', { roughness: .35, metalness: .5 }), i * 1.9, y + 5.2));
  g.scale.setScalar(s); g.position.set(x, 0, z); g.traverse(o => { o.castShadow = false; }); return g;
}

/** What stands between your eyes and the marble is not drawn: x, y, z of the marble as the camera sees it, and how wide the gap is. */
export const CUT = { value: new THREE.Vector4() }, open = s => { s.uniforms.uCut = CUT; s.fragmentShader = 'uniform vec4 uCut;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if(uCut.w>0.){ vec3 q=-vViewPosition; float k=dot(q,uCut.xyz)/dot(uCut.xyz,uCut.xyz); if(k<1.-.3/length(uCut.xyz)){ float e=length(q-uCut.xyz*max(k,0.)), n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); if(e<uCut.w*(.82+.18*n)) discard; } }`); };
/** The part of the ground where marbles roll: only stones that can be hit lie there. */
export const onCourt = (x, z) => Math.abs(x) < 18.5 && z > -25.5 && z < 23.5;
function litter(scene, grass = true) { // pebbles, dry leaves and grass, kept off the court
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const put = (geo, mat, n, r0, r1, f) => { const N = cuts(n * (geo.index || geo.attributes.position).count / 3), slices = Array.from({ length: N }, () => []); for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = r0 + (r1 - r0) * r() ** 1.6, x = Math.cos(a) * d, z = Math.sin(a) * d; f(x, z); if (s.x > .01) slices[slice(x, z, N)].push([m.compose(p, q, s).clone(), c.clone()]); }
    for (const l of slices) if (l.length) { const I = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([m, c], i) => { I.setMatrixAt(i, m); I.setColorAt(i, c); }); I.castShadow = r0 < 20; I.receiveShadow = true; I.computeBoundingSphere(); I.boundingSphere.radius += 1; scene.add(dry(I)); } }; // the far grass throws no shadow
  const pebble = new THREE.IcosahedronGeometry(1, 1); pebble.deleteAttribute('uv');
  put(joined(pebble), std('#fff'), 460, 9.5, 46, (x, z) => { const k = onCourt(x, z) ? .0001 : rnd(.05, .2) * (r() < .06 ? 3 : 1); p.set(x, height(x, z) + k * .2, z); s.set(k, k * .65, k * rnd(.7, 1.2)); q.setFromEuler(e.set(0, rnd(0, 6), 0)); c.setHSL(rnd(.04, .09), rnd(.1, .35), rnd(.25, .55)); });
  const L = soup(), w = new THREE.Color('#fff'); L.tri([-.32, 0, 0], [0, .06, .11], [.32, .02, 0], [0, 1, 0], w); L.tri([-.32, 0, 0], [.32, .02, 0], [0, .06, -.11], [0, 1, 0], w);
  put(L.done(), std('#fff', { side: THREE.DoubleSide }), 260, 9, 40, (x, z) => { p.set(x, height(x, z) + .03, z); s.setScalar(rnd(.35, .7)); q.setFromEuler(e.set(rnd(-.2, .2), rnd(0, 6), rnd(-.2, .2))); c.setHSL(rnd(.07, .16), .6, rnd(.25, .45)); });
  if (!grass) return; const T = soup(); const more = matchMedia('(pointer: coarse)').matches ? 1 : 2; for (let i = 0; i < 15; i++) { const a = i * 2.4, l = rnd(.45, 1.05), o = rnd(.03, .2), ca = Math.cos(a), sa = Math.sin(a), b = rnd(.12, .5), P = (t, s) => [ca * (o + b * t * t) - sa * s, l * t * (1 - .25 * t * b), sa * (o + b * t * t) + ca * s], h = .16 + r() * .08, N = [ca * .3, 1, sa * .3], k = (v, c) => c.setHSL(h, .45, v); const p = P(0, -.032), q = P(0, .032), p1 = P(.5, -.026), q1 = P(.5, .026), e = P(1, 0); k(.2, w); T.tri(p, q, q1, N, w); k(.28, w); T.tri(p, q1, p1, N, w); k(.42, w); T.tri(p1, q1, e, N, w); }
  put(T.done(), std('#fff', { vertexColors: true, side: THREE.DoubleSide, userData: { sway: 1 } }), 900 * more, 26, 125, (x, z) => { p.set(x, height(x, z) - .03, z); const k = Math.abs(x) < 7 && z > 0 && z < 32 ? .001 : rnd(.7, 1.9); // keep the throwing lane clear
   s.set(k, k * rnd(.7, 1.2), k); q.setFromEuler(e.set(0, rnd(0, 6), 0)); c.setHSL(rnd(.12, .22), .4, rnd(.5, .8)); });
  const W = soup(), y = new THREE.Color(); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = rnd(.22, .4), ca = Math.cos(a), sa = Math.sin(a), P = (t, s) => [ca * l * t - sa * s, .16 * Math.sin(t * 2.4) + .02, sa * l * t + ca * s], m = P(.5, 0), e = P(1, 0), o = P(0, 0); for (const s of [-1, 1]) { y.setHSL(.24 + r() * .05, .5, s > 0 ? .27 : .2); W.tri(o, P(.5, s * .075), m, [sa * -s * .4, 1, ca * s * .4], y); W.tri(m, P(.5, s * .075), e, [sa * -s * .4, 1, ca * s * .4], y); } } // low weeds, some of them in flower
  for (let i = 0; i < 3; i++) { const a = i * 2.1, x = Math.cos(a) * .1, z = Math.sin(a) * .1, h = rnd(.26, .4); y.set('#f6d23c'); for (let j = 0; j < 5; j++) { const b = j * 1.2566; W.tri([x, h, z], [x + Math.cos(b) * .055, h + .015, z + Math.sin(b) * .055], [x + Math.cos(b + .9) * .055, h + .015, z + Math.sin(b + .9) * .055], [0, 1, 0], y); } y.set('#5d7a2e'); W.tri([x * .3 - .008, 0, z * .3], [x * .3 + .008, 0, z * .3], [x, h, z], [0, 1, 0], y); }
  put(W.done(), std('#fff', { vertexColors: true, side: THREE.DoubleSide, userData: { sway: 1 } }), 230 * more, 24.5, 80, (x, z) => { p.set(x, height(x, z) - .01, z); const k = onCourt(x, z) || (Math.abs(x) < 7 && z > 0 && z < 32) ? .001 : rnd(.8, 1.9); s.setScalar(k); q.setFromEuler(e.set(0, rnd(0, 6), 0)); c.setHSL(rnd(.14, .3), .2, rnd(.7, .95)); });
}

/** Big things all around are cut like a cake into slices, so that what is behind the eye is not drawn. Small ones stay in one piece: every piece costs the processor something. */
const slice = (x, z, n = 8) => Math.floor((Math.atan2(z, x) / 6.2832 + .5) * (n - .001)), cuts = tris => tris > 18000 ? 8 : tris > 5000 ? 4 : 1;
/** The triangles of a big piece, slice by slice. */
function carve(g) {
  const P = g.attributes.position, n = P.count / 3, N = cuts(n); if (N < 2) return [g]; const to = Array.from({ length: N }, () => []); for (let t = 0; t < n; t++) { const i = t * 3; to[slice(P.getX(i) + P.getX(i + 1) + P.getX(i + 2), P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2), N)].push(t); }
  return to.filter(l => l.length).map(l => { const o = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const w = a.itemSize * 3, v = new Float32Array(l.length * w); l.forEach((t, i) => v.set(a.array.subarray(t * w, t * w + w), i * w)); o.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); } return o; });
}
const depths = new Map(); function shade(o) {
  const m = o.material; if (!depths.has(m)) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depths.set(m, d);
    d.onBeforeCompile = s => { s.uniforms.uSun = { value: SUN }; s.vertexShader = 'varying vec2 vS; uniform vec3 uSun;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec3 w=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix); vS=w.xz-uSun.xz/uSun.y*w.y; }'); /* where its shadow meets the ground */ s.fragmentShader = 'varying vec2 vS; ' + LANE + '\n' + s.fragmentShader.replace('void main() {', 'void main() { if(lane(vS)<=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))) discard;'); }; d.customProgramCacheKey = () => 'lane'; }
  o.customDepthMaterial = depths.get(m);
}
/** Houses, pots and walls stand still: join them into a few big pieces, so that each frame has far less to send. */
function weld(scene) {
  const sets = new Map(); scene.updateMatrixWorld(true);
  const walk = o => { if (o.isMesh && !o.isInstancedMesh && o.material.isMeshLambertMaterial && !o.material.transparent && !o.children.length) { const m = o.material, k = [m.userData.sway, m.map?.uuid, m.side, m.alphaTest, m.flatShading, m.emissive.getHex(), m.userData.lit, m.userData.paint, o.castShadow, o.receiveShadow, !!o.customDepthMaterial].join(); sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]); } o.children.forEach(walk); };
  scene.children.forEach(walk);
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const parts = list.map(o => {
      let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, c = o.material.color, old = o.material.vertexColors && g.attributes.color, col = new Float32Array(n * 3);
      if (o.matrixWorld.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < n; i += 3) for (let k = 0; k < a.itemSize; k++) { const p = (i + 1) * a.itemSize + k, q = p + a.itemSize, v = a.array[p]; a.array[p] = a.array[q]; a.array[q] = v; }
      for (let i = 0; i < n; i++) { col[i * 3] = c.r * (old ? old.getX(i) : 1); col[i * 3 + 1] = c.g * (old ? old.getY(i) : 1); col[i * 3 + 2] = c.b * (old ? old.getZ(i) : 1); }
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.morphAttributes = {}; return g;
    }), whole = mergeGeometries(parts); if (!whole) continue;
    const m = list[0].material.clone(); m.color.set('#fff'); m.vertexColors = true; if (m.userData.sway === 3) m.userData.sway = 2; /* far palms, joined with others: the middle is not known any more */ list.forEach(o => o.removeFromParent());
    for (const part of carve(whole)) { const w = new THREE.Mesh(joined(part, 1e-3), m); /* corners that are the same are sent once */ w.castShadow = list[0].castShadow; w.receiveShadow = list[0].receiveShadow; scene.add(w); }
  }
}
export function buildWorld(scene) {
  scene.fog = new THREE.Fog('#f0bd8a', 70, 330); const dome = sky(); scene.add(dome);
  const sun = new THREE.DirectionalLight('#ffe0b0', 3.5); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true; { const n = matchMedia('(pointer: coarse)').matches ? 2048 : 3072; sun.shadow.mapSize.set(n, n); } Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 5, far: 110 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 2.5;
  const hemi = new THREE.HemisphereLight('#a9cdf2', '#d08d58', 2.1), far = []; scene.add(sun, hemi);
  const hill = (root, d, h, c, o, a0 = 0, a1 = 6.2832) => { const p = [], n = 140, id = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, y = h * (.45 + .55 * Math.abs(noise(i / n * 14 + o, o, 14)) * 1.7); p.push(Math.cos(a) * d, -4, Math.sin(a) * d, Math.cos(a) * d, y, Math.sin(a) * d); if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false }); far.push([m, new THREE.Color(c)]); root.add(new THREE.Mesh(g, m)); };
  const H = { weld, THREE, std, mesh, box, canvas, soup, palm, foliage, neem, house, pot, tower, onCourt, rnd, r, height, hill, litter };
  /** What stands around the court in each place. `alive` things move; everything else is joined and never touched again. */
  const PLACES = {
    village({ root, plant }) {
      for (const [x, z, h, l] of [[-24, -13, 15, 1.6], [-31, -34, 21, 2], [-14, -52, 24, 1.4], [33, -38, 22, 2], [44, -20, 19, 1.5], [6, -68, 25, 2], [-52, -22, 22, 2], [-42, -66, 26, 2], [58, -62, 25, 2], [28, 34, 20, 2], [-30, 30, 21, 2]]) plant(x, z, h, l);
      root.add(neem(21, -25), house(-17, -44, .28, '#f3e3c6', '#1f6f8f'), house(34, -56, -.42, '#8fc3cf', '#a5352a', 17), house(-48, -40, .85, '#f0b7a0', '#2f7a57'), house(40, 34, -2.3, '#f3e3c6', '#1f6f8f'), house(-36, 40, 2.4, '#a9cfc0', '#a5352a'), tower(20, -170, 1.25));
      const stripes = canvas(128, 64, (c, w, h) => { c.fillStyle = '#f7efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#b92f20'; c.fillRect(0, 0, w / 2, h); const g = c.createLinearGradient(0, h, 0, 20); g.addColorStop(0, 'rgba(120,60,25,.6)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); stripes.repeat.set(16, 1);
      for (const [x, z, ry] of [[6, -39, .04], [58, -40, -.3]]) { const y = height(x, z), g = new THREE.Group(); g.add(mesh(box(26, 4.2, 1), std('#fff', { map: stripes }), 0, 1.8), mesh(box(26.6, .5, 1.5), std('#f3e7d3'), 0, 4)); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); }
      root.add(pot(-9, -33, 1.5), pot(-6.2, -34, 1.1, '#8c3a1d'), pot(-11.5, -31.5, 1, '#bb5a2e'));
      for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + rnd(-.08, .08), d = rnd(85, 135), x = Math.cos(a) * d, z = Math.sin(a) * d; if (i % 3 === 0) { const p = palm(x, z, rnd(17, 26), 2); root.add(p); } const s = rnd(6, 10), b = foliage([[0, s * .4, 0, s], [s, s * .25, 1, s * .7], [-s, s * .3, -1, s * .8]], 60, 1.7); b.castShadow = false; b.position.set(x, 0, z); root.add(b); }
      hill(root, 330, 46, '#a9a8a6', 2); hill(root, 300, 26, '#a39a72', 7); litter(root);
    },
    bazaar: p => bazaar(H, p), beach: p => beach(H, p), school: p => school(H, p), tea: p => tea(H, p), amazon: p => amazon(H, p),
  };
  const C = c => new THREE.Color(c), mix = (o, a, b, v) => o.copy(a).lerp(b, v), USUAL = { near: 70, far: 330, rim: new THREE.Color(1, .77, .5), sun: C('#ffe0b0'), sun2: C('#ff9a58'), up: C('#a9cdf2'), up2: C('#6a6fb8'), low: C('#d08d58'), low2: C('#7a4038'), fog: C('#f0bd8a'), fog2: C('#7a3f3c'), hill: C('#3a2438') }, HERE = { bazaar: { ...USUAL, near: 60, far: 270 }, amazon: { ...USUAL, near: 46, far: 250, rim: new THREE.Color(.62, .80, .66), sun: C('#fff0c8'), up: C('#b9dcc4'), low: C('#7d8450'), fog: C('#a5c39c'), fog2: C('#3f3a44') } }; let D = USUAL; // the forest has its own green light
  /** 0: the usual afternoon, 1: the dusk of a fight. */
  let dusk = 0, night = 0, over = { gloom: 0, rain: 0 }, flash = 0; const GREY = C('#aeb6bd'), WHITE = C('#e8eef4'), MUD = C('#8d8072'), HAZE = C('#a4abb0'), MOON = C('#a9bdf0'), NIGHT = C('#5868a4'), EARTH = C('#544a4c'), MIST = C('#1b1a2c'), FAR = C('#12142a');
  const mood = (v = dusk) => { dusk = v; const g = over.gloom; dome.material.uniforms.dusk.value = v; mix(sun.color, D.sun, D.sun2, v); sun.color.lerp(WHITE, g * .8); sun.intensity = (3.85 - v * 2.05) * (1 - g * .86) + flash * 1.6; mix(hemi.color, D.up, D.up2, v); mix(hemi.groundColor, D.low, D.low2, v); hemi.color.lerp(GREY, g * .8); hemi.groundColor.lerp(MUD, g * .7); hemi.intensity = (2.1 - v * .7) * (1 - g * .16) + flash; mix(scene.fog.color, D.fog, D.fog2, v); scene.fog.color.lerp(v > .5 ? D.hill : HAZE, g * .9); dome.material.uniforms.rim.value.copy(D.rim); scene.fog.near = (D.near - v * D.near * .64) * (1 - over.rain * .72); scene.fog.far = (D.far - v * D.far * .45) * (1 - over.rain * .42); for (const [m, c] of far) { mix(m.color, c, D.hill, v * .85); m.color.lerp(scene.fog.color, over.rain * .7); }
    if (night > 0) { const n = night; dome.material.uniforms.night.value = n; sun.color.lerp(MOON, n); sun.intensity = lerp(sun.intensity, .95 * (1 - g * .35) + flash * 1.2, n); hemi.color.lerp(NIGHT, n); hemi.groundColor.lerp(EARTH, n); hemi.intensity = lerp(hemi.intensity, 1.25 - v * .2 + flash * .6, n); scene.fog.color.lerp(MIST, n); for (const [m] of far) m.color.lerp(FAR, n); } else dome.material.uniforms.night.value = 0; };
  /** 0: day, 1: night. */
  const glow = () => { const v = Math.max(dusk, night); if (now) { for (const m of now.lit) m.emissiveIntensity = m.userData.lit * night; for (const f of now.ticks) f.dusk?.(v); } };
  let last = ''; /** Clouds, rain, lightning and the rainbow. */
  const weather = (s, f, drift) => { const u = dome.material.uniforms; u.drift.value = drift; u.cloud.value = s.cloud; u.gloom.value = s.gloom; u.flash.value = f; u.bow.value = s.bow * (1 - s.rain) * (1 - dusk); over = s; flash = f; const k = [s.gloom.toFixed(3), s.rain.toFixed(3), f.toFixed(2)].join(); if (k !== last) { last = k; mood(); } };
  /** Keep the sharp shadows where the game is: moves with the marble, in steps. */
  const follow = (x, z) => { const t = sun.target.position; if (Math.hypot(x - t.x, z - t.z) < 7) return; t.set(x, 0, z); aim(); sun.target.updateMatrixWorld(); }, aim = () => sun.position.copy(SUN).multiplyScalar(60).add(sun.target.position);
  const made = {}; let now = null;
  /** Shows one of the places and hides the others. A place is built when it is first needed. */
  function show(name) {
    if (!PLACES[name]) name = 'village'; if (now?.name === name) return; D = HERE[name] || USUAL; mood(); if (now) now.g.visible = false; if (made[name]) { now = made[name]; now.g.visible = true; glow(); return; }
    const g = new THREE.Group(), root = new THREE.Group(), alive = new THREE.Group(), p = { root, alive, sway: [], ticks: [] }; p.plant = (...a) => { const o = palm(...a), top = o.userData.top; top.removeFromParent(); top.position.add(o.position); root.add(o); alive.add(top); p.sway.push(top); }; // the trunk stands still, only the crown moves
    g.add(root, alive); scene.add(g); PLACES[name](p); weld(root); root.updateMatrixWorld(true); root.updateMatrixWorld = () => {}; // houses, stones and grass never move
    const under = o => { for (; o; o = o.parent) if (o === root) return true; return false; }; g.traverse(o => { const m = o.material; if (!m?.isMeshLambertMaterial) return; const k = m.userData.sway; if (!k) { const still = under(o), of = m.userData.paint; m.onBeforeCompile = s => { open(s); grain(s, still, of); }; m.customProgramCacheKey = () => 'grain' + still + of; return; } m.onBeforeCompile = s => { open(s); bend(s, k); if (k < 4) glowLeaf(s); }; m.customProgramCacheKey = () => 'sway' + k; }); /* the leaves move in the wind, but their shadows lie still: a trembling ground disturbs the aim */ const leafy = []; g.traverse(o => { if (o.isMesh && o.castShadow && (o.material.alphaTest > 0 || o.material.side === THREE.DoubleSide)) leafy.push(o); });
    g.traverse(o => { if (o.isMesh && o.castShadow && !Array.isArray(o.material)) shade(o); }); g.updateMatrixWorld(true); for (const t of p.sway) t.traverse(o => { if (!o.isMesh || !o.castShadow) return; const at = o.matrixWorld.clone(); o.onBeforeShadow = (r, o, c, sc) => o.modelViewMatrix.multiplyMatrices(sc.matrixWorldInverse, at); }); // palm crowns too: they sway, their shadows stay
    const lit = new Set(); g.traverse(o => { if (o.material?.userData?.lit) lit.add(o.material); }); now = made[name] = { name, g: sleepy(g), leafy, lit: [...lit], ...p }; glow();
  }
  return { weather, show, sun, /** changes when the light of the place has changed so much that mirrors must show it */ get key() { return [now?.name, night.toFixed(1), Math.round(dusk * 2), Math.round(over.gloom * 3)].join(); }, get place() { return now?.name; }, get things() { return now?.g; }, leaves(on) { for (const o of now.leafy) o.castShadow = on; }, sunAt(u) { sunWay(u); aim(); }, mood(v) { mood(v); glow(); }, night(n) { night = n; mood(); glow(); }, follow, cut(p, r) { CUT.value.set(p?.x || 0, p?.y || 0, p?.z || 0, p ? r : 0); }, tick(t, v = .15, d = null) { now.sway.forEach((p, i) => { const k = .015 + v * .05; p.rotation.order = 'ZXY'; p.rotation.z = Math.sin(t * .8 + i) * k - (d ? d.x : 0) * v * .16; p.rotation.x = Math.cos(t * .6 + i * 2) * k + (d ? d.y : 0) * v * .16; }); for (const f of now.ticks) f(t); } };
}
