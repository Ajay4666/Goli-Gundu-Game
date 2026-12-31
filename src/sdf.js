// Organic characters: capsules and ellipsoids are blended into one surface, meshed with surface nets,
// and skinned to a small skeleton, all at load time.
import * as THREE from 'three';
import { surface, NOTHING } from './ahead.js';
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

/** What has to be worked out, in plain numbers. */
const jobOf = (spec, { bones, prims }) => ({ names: Object.keys(bones), prims: prims.map(({ b, a, e, r, r0, r1, tilt, glow, c }) => ({ b, a, e, r, r0, r1, tilt, glow, c: { r: c.r, g: c.g, b: c.b } })), h: spec.cell, k: spec.k, crisp: !!spec.crisp, size: spec.size });

export function buildCreature(spec) {
  const parts = expand(spec), { bones } = parts, names = Object.keys(bones), done = surface(jobOf(spec, parts)); if (!done) return NOTHING; const { ind, pos, nor, col, glow, si, sw } = done;
  const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(ind, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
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
