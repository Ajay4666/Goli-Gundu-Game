// The sand. Marbles, fingers and feet press into a height picture kept on the graphics card,
// and the ground reads it back as grooves and small ridges.
import * as THREE from 'three';
import { height, HOLE } from './physics.js';
import { AIR, LANE, PARS } from './wind.js';
import { noise } from './look.js';
import { DRY } from './night.js';
const SIZE = 52, PX = 2560;

/** Colours of the ground: dark, light, what grows far away (with how much of it), and how wet it gets below the edge of the sea. */
const TINTS = { bazaar: ['#8f7a68', '#b39a82', '#6b625c', 0, 0], amazon: ['#6f4e33', '#94704b', '#5b7a35', .92, 0], village: ['#cc9d6f', '#e6bf90', '#b98a55', 0, 0], beach: ['#d2b083', '#efd9ae', '#d9c08c', .5, 1], tea: ['#bf8a5e', '#dcae80', '#a98a52', .3, 0], school: ['#bd9468', '#dcb98c', '#7f8a45', .85, 0] };
export class Sand {
  constructor(renderer) {
    this.r = renderer; this.queue = []; this.tints = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uF: { value: new THREE.Color() }, uN: { value: new THREE.Vector2() }, uRoad: { value: 0 }, uHole: { value: new THREE.Vector2(0, -8) } }; this.tint('village');
    this.rt = new THREE.WebGLRenderTarget(PX, PX, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.cam = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, -1, 1); this.scene = new THREE.Scene();
    const mat = rim => new THREE.ShaderMaterial({
      uniforms: { a: { value: new THREE.Vector2() }, b: { value: new THREE.Vector2() }, w: { value: .1 }, d: { value: .05 } }, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: rim ? THREE.MaxEquation : THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'uniform vec2 a,b; uniform float w; varying vec2 p; void main(){ vec2 c=(a+b)*.5, e=abs(b-a)*.5+w*2.2; p=c+position.xy*e; gl_Position=projectionMatrix*viewMatrix*vec4(p,0.,1.); }',
      fragmentShader: `uniform vec2 a,b; uniform float w,d; varying vec2 p;
        float n(vec2 q){return fract(sin(dot(floor(q*46.),vec2(12.99,78.23)))*43758.5);}
        void main(){ vec2 v=b-a; float L=dot(v,v), t=L>1e-7?dot(p-a,v)/L:0.; float s=length(p-a-v*clamp(t,0.,1.))/w; s+=(n(p)-.5)*.14; float h;
        ${rim ? 'if(s<.8||s>2.1||(L>1e-7&&(t<0.||t>1.))) discard; h=d*.42*smoothstep(.8,1.15,s)*(1.-smoothstep(1.2,2.1,s));' : 'if(s>1.) discard; h=-d*(1.-s*s);'}
        gl_FragColor=vec4(h,0.,0.,1.); }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad); this.mats = [mat(true), mat(false)];
    const whole = this.geometry(), skin = this.material(), N = Math.round(Math.sqrt(whole.attributes.position.count)), all = whole.index.array, T = 4; this.whole = whole; this.mesh = new THREE.Group();
    for (let a = 0; a < T; a++) for (let b = 0; b < T; b++) { // 16 tiles over the same points: only those in sight are drawn
      const at = i => Math.round(i * (N - 1) / T), id = []; for (let j = at(a); j < at(a + 1); j++) for (let i = at(b); i < at(b + 1); i++) { const q = (j * (N - 1) + i) * 6; for (let k = 0; k < 6; k++) id.push(all[q + k]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', whole.attributes.position); g.setIndex(id); g.boundingSphere = new THREE.Sphere(); const o = new THREE.Mesh(g, skin); o.receiveShadow = true; o.renderOrder = 1; /* after everything that hides it */ o.matrixAutoUpdate = false; o.layers.set(DRY); this.mesh.add(o);
    } this.mesh.updateMatrixWorld = () => {}; this.clear();
  }
  tint(name) { const [a, b, c, n, sea] = TINTS[name] || TINTS.village, u = this.tints; u.uA.value.set(a); u.uB.value.set(b); u.uF.value.set(c); u.uN.value.set(n, sea); u.uRoad.value = name === 'bazaar' ? 1 : 0; }
  press(x0, z0, x1, z1, w, d) { this.queue.push([x0, z0, x1, z1, w, d]); }
  flush() {
    if (!this.queue.length) return; const { r } = this, auto = r.autoClear, sh = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt);
    for (const m of this.mats) for (const [a, b, c, d, w, h] of this.queue) { const u = m.uniforms; u.a.value.set(a, -b); u.b.value.set(c, -d); u.w.value = w; u.d.value = h; m.uniformsNeedUpdate = true; this.quad.material = m; r.render(this.scene, this.cam); }
    r.setRenderTarget(null); r.autoClear = auto; r.shadowMap.needsUpdate = sh; this.queue.length = 0;
  }
  clear() { const { r } = this, c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(null); r.setClearColor(c, a); this.queue.length = 0; }
  geometry() { // fine squares where the game is played, large ones far away
    const n = 156, m = 11, xs = []; for (let i = m; i > 0; i--) xs.push(-SIZE / 2 - 340 * (i / m) ** 2.2); for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; xs.push(SIZE / 2 * (.62 * t + .38 * t ** 3)); } for (let i = 1; i <= m; i++) xs.push(SIZE / 2 + 340 * (i / m) ** 2.2);
    const N = xs.length, pos = new Float32Array(N * N * 3), idx = []; let k = 0; for (const z of xs) for (const x of xs) { pos[k++] = x; k++; pos[k++] = z; }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const q = j * N + i; idx.push(q, q + N, q + 1, q + 1, q + N, q + N + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }
  /** The hole is somewhere else now: only the ground near the old and the new place changes. */
  dig(x, z) { const g = this.whole, p = g.attributes.position; this.uHole(); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i); if (Math.hypot(a - x, b - z) < 2 || Math.hypot(a - HOLE.x, b - HOLE.z) < 2) p.setY(i, height(a, b)); } p.needsUpdate = true; g.computeVertexNormals(); }
  uHole() { this.tints.uHole.value.set(HOLE.x, HOLE.z); }
  shape() { this.uHole(); const g = this.whole, p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); p.needsUpdate = true; g.computeVertexNormals(); const B = new THREE.Box3(), v = new THREE.Vector3(); for (const o of this.mesh.children) { B.makeEmpty(); for (const i of o.geometry.index.array) B.expandByPoint(v.fromBufferAttribute(p, i)); B.getBoundingSphere(o.geometry.boundingSphere); o.geometry.setAttribute('normal', g.attributes.normal); } }
  material() {
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.tints, AIR); s.uniforms.tH = { value: this.rt.texture }; [s.uniforms.tN, s.uniforms.tG] = noise().map(value => ({ value }));
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; ${PARS} ${LANE} uniform sampler2D tH, tN, tG, tMir, tMirS; uniform float uMir, uRoad; uniform mat4 mMir; uniform vec3 uA, uB, uF; uniform vec2 uN, uHole;
        float tr(vec2 p){vec2 u=vec2(p.x,-p.y)/${SIZE}.+.5; vec2 e=smoothstep(vec2(.5),vec2(.47),abs(u-.5)); return texture2D(tH,u).r*e.x*e.y;}
        /* a small stone pressed into the ground: xy how it leans, z how much of it is here, w its colour */
        vec4 grit(vec2 q,float many){ vec2 c=floor(q), f=fract(q)-.5; vec4 h=fract(sin(vec4(dot(c,vec2(12.99,78.23)),dot(c,vec2(39.3,11.1)),dot(c,vec2(73.1,52.2)),dot(c,vec2(26.7,93.7))))*43758.5); if(h.x>many) return vec4(0.,0.,0.,h.w); f-=(h.yz-.5)*.52; f*=mat2(1.,h.w*.5,-h.w*.5,1.25); float r=.07+.15*h.w*h.w, d=length(f)/r; return vec4(f/r*min(1.,d)*smoothstep(1.15,.9,d),1.-smoothstep(.86,1.04,d),h.w)+vec4(0.,0.,-.6*smoothstep(1.5,1.,length(f+vec2(-.035,-.014))/r)*step(1.04,d),0.); }
        vec2 rings(vec2 q){ vec2 c=floor(q), f=fract(q)-.5; float h=fract(sin(dot(c,vec2(12.99,78.23)))*43758.5), T=uWt*1.4+h*9., t=fract(T), o=fract(sin(floor(T)*3.7+h*77.)*4375.8); f-=(vec2(o,fract(o*17.))-.5)*.5; float d=length(f)+1e-4; return f/d*sin((d-t*.5)*44.)*smoothstep(.09,0.,abs(d-t*.42))*(1.-t); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dist_=length(cameraPosition-vW), near_=1.-smoothstep(10.,34.,dist_); vec2 P=vW.xz; float T=dist_<60.?tr(P):0.;
        float big=texture2D(tN,P*.01625).r, mid=texture2D(tN,P*.1125+.3).r; vec3 col=mix(uA,uB,smoothstep(.25,.75,big*.6+mid*.4)); if(uN.x>0.) col=mix(col,uF*(.7+.6*mid),uN.x*smoothstep(.40,.62,big*.55+mid*.45+.16*smoothstep(26.,60.,length(P))-.16)*smoothstep(24.,34.,length(P)));
        vec4 g=texture2D(tN,P*.2265); col*=1.+(g.g-.5)*.42*near_; col=mix(col,vec3(.93,.80,.62),g.b*.3*near_); col=mix(col,vec3(.22,.12,.07),g.a*.55*near_);
        vec4 st1=vec4(0.), st2=vec4(0.); if(dist_<26.){ float n2=1.-smoothstep(4.,15.,dist_), keep=smoothstep(-.02,0.,T)*step(-.1,vW.y); vec4 f=texture2D(tN,vec2(P.x*.8-P.y*.6,P.x*.6+P.y*.8)*.93); col*=1.+((f.g-.5)*.34+(f.r-.5)*.30)*n2; col=mix(col,vec3(.96,.86,.70),f.b*.35*n2); col=mix(col,vec3(.20,.12,.08),f.a*.5*n2);
          float fr=(1.-smoothstep(16.,26.,dist_))*keep; st1=grit(P*2.6+.3,.16+.2*mid)*fr; if(dist_<15.) st2=grit(P*6.1,.34*mid+.08)*fr*(1.-smoothstep(7.,15.,dist_)); for(int i=0;i<2;i++){ vec4 q=i==0?st1:st2; col=mix(col,mix(uA*.55,mix(vec3(.42,.38,.35),uB,.35),fract(q.w*7.3))*(.75+.5*f.g),max(q.z,0.)*.85); col*=1.+min(q.z,0.)*.75; } }
        col*=1.+clamp(T*7.,-.42,.2); float pit=smoothstep(-.06,-.34,vW.y)*max(step(length(P),14.),step(distance(P,uHole),1.5)); col*=1.-pit*.45; if(uN.y>0.){ float wet=smoothstep(-.18,-.62,vW.y)*step(P.y,-26.); col*=mix(vec3(1.),vec3(.52,.50,.50),wet); }
        { vec2 W=P*.0052-uWd*uWp*.00012; col*=1.-lane(P)*(.10+.30*uCloud)*(1.-uCloud*.75)*smoothstep(.50,.66,texture2D(tN,W).r); } // shadows of the clouds creep over the ground, too slowly to see
        if(uSnd>.01){ vec2 a=vec2(dot(P,uWd),dot(P,vec2(-uWd.y,uWd.x))); float s1=texture2D(tN,vec2(a.x*.028-uWp*.21,a.y*.17+.02*sin(a.x*.5))).r, s2=texture2D(tN,vec2(a.x*.016-uWp*.13,a.y*.07+.4)).r; col=mix(col,uB*1.16,.72*uSnd*smoothstep(.24,.42,s1*s2)*(1.-pit)); } // sand running over the sand
        float road=0.; if(uRoad>.5){ /* the bazaar: tar, a kerb, and stone slabs up to the houses */
          float ax=abs(P.x), xr=max(-P.y-45.5,33.+P.y), st=max(ax-7.,40.+P.y), e=min(xr,st)+(mid-.5)*.12; /* below 0: on the tar */ road=smoothstep(.12,-.12,e); float slab=smoothstep(-32.2,-33.2,P.y)*(1.-road);
          if(slab>0.){ vec2 q=P*vec2(.62,.62)+vec2(.5*step(.5,fract(P.y*.31)),0.), f=abs(fract(q)-.5); float gap=smoothstep(.5,.455,max(f.x,f.y)); vec3 s=vec3(.21,.195,.185)*(.8+.5*fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5))*(.72+.5*mid)*mix(.45,1.,gap); col=mix(col,s,slab); col=mix(col,(mod(floor(max(P.x*step(ax,9.),P.y)*.5),2.)<.5?vec3(.55,.52,.46):vec3(.09,.09,.09))*(.75+.4*mid),smoothstep(.05,.12,e)*smoothstep(.62,.55,e)); }
          if(road>0.){ vec3 tar=vec3(.062,.064,.072)*(.75+.55*mid)*(1.+(g.g-.5)*.5*near_); float in_=step(P.y,-45.5), line=in_*smoothstep(.13,.09,ax)*step(.45,fract(P.y*.14))+(1.-in_)*smoothstep(.13,.09,abs(P.y+39.2))*step(.45,fract(P.x*.14)); tar=mix(tar,vec3(.62,.52,.22),line*(.5+.4*g.g)); col=mix(col,tar,road); } }
        float pud=0.; if(uWet>.01){ float low=texture2D(tN,P*.047+.21).r; pud=smoothstep(.39+.05*uRoad,.31+.05*uRoad,low)*smoothstep(.35,.95,uWet)*(1.-smoothstep(30.,60.,length(P))*(1.-uRoad))*(1.-pit)*(1.-clamp(T*9.,0.,1.)); col*=mix(1.,.56,clamp(uWet*(1.15-.35*mid),0.,1.)); col=mix(col,col*vec3(.70,.66,.62),pud); } diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 s1=texture2D(tG,P*.2125).rg-.5, s2=texture2D(tG,P*1.3+.37).rg-.5;
        if(dist_<60.){ float e=.018; vec2 g3=s1*0.596+s2*1.459; if(dist_<34.) g3+=vec2(tr(P+vec2(e,0.))-T,tr(P+vec2(0.,e))-T)/e*(1.-smoothstep(26.,34.,dist_));
        if(dist_<11.) g3+=(texture2D(tG,P*4.3+.11).rg*.7-.35)*(1.-smoothstep(3.,11.,dist_)); g3-=(st1.xy+st2.xy)*.95; g3*=(1.-smoothstep(25.,60.,dist_))*(1.-.9*pud); if(uRain>.02&&dist_<22.) g3+=(rings(P*2.3)+rings(P*3.1+.4))*.5*pud*uRain; normal=normalize(normal-(viewMatrix*vec4(g3.x,0.,g3.y,0.)).xyz*1.1); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(uWet>.01){ vec3 Vw=normalize(cameraPosition-vW), Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float F=.03+.97*pow(1.-clamp(dot(Vw,Nw),0.,1.),5.); vec3 sh=uShine; if(uMir>.5){ /* the real picture of what stands around: sharp in the puddles, long soft streaks on the wet ground */ vec4 mq=mMir*vec4(vW.x,.03,vW.z,1.); vec2 mu=mq.xy/mq.w, wob=vec2(Nw.x*.045,Nw.z*.10); float hard=pud*.92; vec3 a=min(texture2D(tMirS,mu+wob*1.3).rgb,vec3(5.)); if(hard>.02) a=mix(a,min(texture2D(tMir,mu+wob*.35).rgb,vec3(7.)),hard); float G=.05+.95*pow(1.-clamp(Vw.y,0.,1.),4.); totalEmissiveRadiance+=a*(uWet*(.16+.62*G)*(.70+1.2*road)+pud*(.16+.74*G)); }
          else totalEmissiveRadiance+=sh*(uWet*.13*F+pud*(.035+.62*F)); }`);
    };
    return m;
  }
}
