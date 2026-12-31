// The last step of every picture. The scene is first drawn with its full range of light, then: soft dark where things touch (AO),
// a glow round very bright spots, a little sharpening and colour. `grain` and `glowLeaf` give plain surfaces their fine detail.
import * as THREE from 'three';
import { AIR } from './wind.js';
const NEAR = `uniform highp sampler2D tD; uniform mat4 iP; varying vec2 u; float dep(vec2 p){ return texture2D(tD,p).x; } vec3 at(vec2 p,float d){ vec4 q=iP*vec4(vec3(p,d)*2.-1.,1.); return q.xyz/q.w; } `;
export function makeLook(gl, phone) {
  const can = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'); if (!can) return { level: 0, extra: 0, scale: 1, less() {}, more() { return false; }, size() {}, render: (s, c) => gl.render(s, c), warm: (s, c) => gl.compile(s, c) };
  const half = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType })), glow = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, half)), back = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half)), beam = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const tri = new THREE.Mesh(g, null); tri.frustumCulled = false; scene.add(tri);
  const pass = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, ...o }), U = v => ({ value: v }), iP = U(new THREE.Matrix4()), px = U(new THREE.Vector2()), tD = U(main.depthTexture);
  const run = (m, to) => { tri.material = m; gl.setRenderTarget(to); gl.render(scene, cam); };
  const aoM = pass({ tD, iP, px, k: U(1) }, NEAR + `uniform vec2 px; uniform float k; void main(){ float d=dep(u); if(d>=1.){ gl_FragColor=vec4(1.,999.,0.,1.); return; } vec3 p=at(u,d); float z=-p.z; if(z>95.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
    vec2 e=px*2.; vec3 r=at(u+vec2(e.x,0.),dep(u+vec2(e.x,0.)))-p, l=p-at(u-vec2(e.x,0.),dep(u-vec2(e.x,0.))), t=at(u+vec2(0.,e.y),dep(u+vec2(0.,e.y)))-p, b=p-at(u-vec2(0.,e.y),dep(u-vec2(0.,e.y))); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
    float R=clamp(z*.075,.45,3.2), s=R*k/z, a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum=0.;
    for(int i=0;i<6;i++){ float f=(float(i)+.5)/6.; vec2 o=vec2(cos(a),sin(a))*f*s; o.x*=px.x/px.y; a+=2.39996; vec2 q=u+o; vec3 v=at(q,dep(q))-p; float vv=dot(v,v); sum+=max(0.,dot(v,n)-.012*z-.01)/(vv+.02*R)*smoothstep(R*R*1.6,R*R*.2,vv); }
    gl_FragColor=vec4(mix(clamp(1.-sum*R*.312,.0,1.),1.,smoothstep(50.,95.,z)),z,0.,1.); }`);
  const blurM = pass({ tA: U(null), dir: U(new THREE.Vector2()) }, 'uniform sampler2D tA; uniform vec2 dir; varying vec2 u; void main(){ vec2 c=texture2D(tA,u).rg; float s=c.r, w=1.; for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=texture2D(tA,u+dir*float(i)*1.4).rg; float k=exp(-float(i*i)*.24)*max(0.,1.-abs(q.g-c.g)/(.05*c.g+.05)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }');
  const downM = pass({ tA: U(null), e: U(new THREE.Vector2()), first: U(0) }, 'uniform sampler2D tA; uniform vec2 e; uniform float first; varying vec2 u; vec3 s(vec2 o){ vec3 c=min(texture2D(tA,u+o*e).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.05,2.6,l)/(1.+l*.12); } return c; } void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.1875,1.); }');
  const upM = pass({ tA: U(null), tB: U(null), e: U(new THREE.Vector2()) }, 'uniform sampler2D tA,tB; uniform vec2 e; varying vec2 u; void main(){ vec3 c=vec3(0.); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) c+=texture2D(tA,u+vec2(x,y)*e).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor=vec4(texture2D(tB,u).rgb+c*.85,1.); }');
  // Light hanging in the damp night air: along each line of sight a few points are tried, and those inside the cone of a street lamp add a little.
  const RAYS = phone ? 7 : 11, beamM = pass({ tD, iP, wM: U(new THREE.Matrix4()), uLamp: AIR.uLamp, uWt: AIR.uWt, wet: U(0) }, NEAR + `uniform mat4 wM; uniform vec4 uLamp[4]; uniform float uWt, wet; void main(){ vec3 e=wM[3].xyz, p=at(u,min(dep(u),.99995)), w=(wM*vec4(p,1.)).xyz-e; float L=min(length(w),48.); w=normalize(w); float ds=L/${phone ? '7.' : '11.'}, t=ds*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum=0.;
    for(int i=0;i<${phone ? 7 : 11};i++){ vec3 q=e+w*t; for(int j=0;j<4;j++){ vec3 v=q-uLamp[j].xyz; float h=-v.y; if(h<0.) continue; float r=length(v.xz); sum+=smoothstep(h*.62+.35,h*.12,r)/(1.+.10*dot(v,v)); } t+=ds; }
    sum*=ds*(.85+.15*sin(p.x*.6+uWt*.5)); gl_FragColor=vec4(vec3(1.,.70,.38)*sum*(.075+.16*wet),1.); }`);
  const boxM = pass({ tA: U(null), px }, 'uniform sampler2D tA; uniform vec2 px; varying vec2 u; void main(){ vec3 c=vec3(0.); for(int x=0;x<2;x++)for(int y=0;y<2;y++) c+=texture2D(tA,u+(vec2(x,y)*2.-1.5)*px*2.).rgb; gl_FragColor=vec4(c*.25,1.); }');
  const endM = pass({ tC: U(main.texture), tA: U(null), tB: U(null), px, on: U(new THREE.Vector2(1, 1)), tV: U(beam[1].texture), film: U(new THREE.Vector4()) }, `uniform sampler2D tC,tA,tB,tV; uniform vec4 film; uniform vec2 px,on; varying vec2 u; vec3 sq(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); }
    void main(){ vec3 c=texture2D(tC,u).rgb, m=sq(c), a=sq(texture2D(tC,u+vec2(px.x,0.)).rgb), b=sq(texture2D(tC,u-vec2(px.x,0.)).rgb), d=sq(texture2D(tC,u+vec2(0.,px.y)).rgb), e=sq(texture2D(tC,u-vec2(0.,px.y)).rgb);
      vec3 lo=min(m,min(min(a,b),min(d,e))), hi=max(m,max(max(a,b),max(d,e))); const vec3 Y=vec3(.3,.6,.1); float lm=sqrt(dot(m,Y)), la=sqrt(dot(a,Y)), lb=sqrt(dot(b,Y)), ld=sqrt(dot(d,Y)), le=sqrt(dot(e,Y)), top=max(lm,max(max(la,lb),max(ld,le))), low=min(lm,min(min(la,lb),min(ld,le)));
      if(top-low>max(.035,top*.13)){ /* a hard edge: smooth it along its own direction */ float nw=sqrt(dot(sq(texture2D(tC,u+px*vec2(-1.,1.)).rgb),Y)), ne=sqrt(dot(sq(texture2D(tC,u+px).rgb),Y)), sw=sqrt(dot(sq(texture2D(tC,u-px).rgb),Y)), se=sqrt(dot(sq(texture2D(tC,u+px*vec2(1.,-1.)).rgb),Y));
        vec2 w=vec2(-((nw+ne)-(sw+se))-2.*(ld-le),((ne+se)-(nw+sw))+2.*(la-lb)); w=clamp(w/(min(abs(w.x),abs(w.y))+(nw+ne+sw+se)*.03),-6.,6.)*px; vec3 s1=.5*(sq(texture2D(tC,u-w*.1667).rgb)+sq(texture2D(tC,u+w*.1667).rgb)), s2=s1*.5+.25*(sq(texture2D(tC,u-w*.5).rgb)+sq(texture2D(tC,u+w*.5).rgb)); float l2=sqrt(dot(s2,Y)), mn=min(low,min(min(nw,ne),min(sw,se))), mx=max(top,max(max(nw,ne),max(sw,se))); m=min(l2<mn||l2>mx?s1:s2,vec3(.995)); }
      else m=clamp(m+(m*4.-a-b-d-e)*.18,lo*.92,min(hi*1.06,vec3(.995))); c=m/(1.-max(m.r,max(m.g,m.b)));
      if(on.x>.5){ float o=texture2D(tA,u).r; c*=mix(vec3(1.),mix(vec3(.30,.20,.17),vec3(1.),o),.92); } if(on.y>.5) c+=texture2D(tB,u).rgb*(.14+.10*film.x); if(film.y>0.){ vec2 b=px; c+=(texture2D(tV,u+b).rgb+texture2D(tV,u-b).rgb+texture2D(tV,u+vec2(b.x,-b.y)).rgb+texture2D(tV,u+vec2(-b.x,b.y)).rgb)*.25*film.y; }
      if(film.z>0.){ /* colour fringes as in a real lens, only in the outer corners */ vec2 v=u-.5; float k=smoothstep(.16,.5,dot(v,v)); if(k>0.){ v*=k*.0022; c.r+=(texture2D(tC,u+v).r-texture2D(tC,u).r)*film.z; c.b+=(texture2D(tC,u-v).b-texture2D(tC,u).b)*film.z; } }
      gl_FragColor=vec4(c*1.07+c/(1.+c*9.)*.10,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 g=gl_FragColor.rgb; g=mix(g,g*g*(3.-2.*g),.07); float l=dot(g,vec3(.3,.59,.11)); g=l+(g-l)*1.09; { /* film colours: cool shadows, warm lights; soft by day, stronger at night */ float s=.30+.70*film.x; g+=(vec3(-.010,.003,.016)*(1.-smoothstep(.0,.5,l))*smoothstep(.0,.10,l)+vec3(.014,.004,-.014)*smoothstep(.45,.9,l))*s; }
      vec2 v=u-.5; g*=1.-dot(v,v)*(.26+.10*film.x); if(film.w>0.) g+=(fract(sin(dot(gl_FragCoord.xy+film.w,vec2(12.9898,78.233)))*43758.5453)-.5)*.014*film.x*(1.-l); g+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; gl_FragColor=vec4(g,1.); }`, { toneMapped: true });
  // The picture may be drawn with fewer pixels than the screen has. It is then made bigger here with crisp edges; the browser itself would only blur it.
  const soft = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false, internalFormat: 'RGBA8', colorSpace: THREE.SRGBColorSpace }); soft.isXRRenderTarget = true; // (this name makes three.js write the finished screen colours into it)
  const bigM = pass({ tA: U(soft.texture), px }, `uniform sampler2D tA; uniform vec2 px; varying vec2 u; vec3 t(vec2 p){ return texture2D(tA,p*px).rgb; }
    void main(){ vec2 s=u/px, c=floor(s-.5)+.5, f=s-c, w0=f*(-.6+f*(1.2-.6*f)), w1=1.+f*f*(-2.4+1.4*f), w2=f*(.6+f*(1.8-1.4*f)), w3=f*f*(-.6+.6*f), w=w1+w2, m=c+w2/w, a=c-1., z=c+2.;
      vec4 o=vec4(t(m),1.)*w.x*w.y; o+=vec4(t(vec2(m.x,a.y)),1.)*w.x*w0.y; o+=vec4(t(vec2(m.x,z.y)),1.)*w.x*w3.y; o+=vec4(t(vec2(a.x,m.y)),1.)*w0.x*w.y; o+=vec4(t(vec2(z.x,m.y)),1.)*w3.x*w.y;
      vec3 p=t(c), q=t(c+vec2(1.,0.)), r=t(c+vec2(0.,1.)), v=t(c+1.), lo=min(min(p,q),min(r,v)), hi=max(max(p,q),max(r,v)), d=(hi-lo)*.12+.004; gl_FragColor=vec4(clamp(o.rgb/o.a,lo-d,hi+d),1.); }`);
  const S = new THREE.Vector2();
  return {
    /** 2: everything, 1: without the contact shading, 0: only colour. */
    level: phone ? 1 : 2, /** the wet mirror and the beams of the lamps. 2: fine, 1: with fewer pixels, 0: none */ extra: phone ? 1 : 2, mirror: null, /** how much of the screen's pixels are drawn (1: all) */ scale: 1, less() { this.level--; }, more() { if (this.level >= (phone ? 1 : 2)) return false; this.level++; return true; }, get target() { return main; },
    size() { gl.getDrawingBufferSize(S); const k = this.scale > .97 ? 1 : this.scale, w = Math.max(4, Math.round(S.x * k)), h = Math.max(4, Math.round(S.y * k)); this.whole = k === 1; if (main.width === w && main.height === h) return; main.setSize(w, h); soft.setSize(w, h); for (const t of ao) t.setSize(w >> 1, h >> 1); for (const t of beam) t.setSize(w >> 1, h >> 1); glow.forEach((t, i) => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2))); back.forEach((t, i) => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2))); px.value.set(1 / w, 1 / h); },
    /** Builds every material and draws all of it once, out of sight. `show`: things that are hidden now and will be needed later. */
    warm(s, c, show = []) {
      this.size(); const was = show.map(o => o.visible); for (const o of show) o.visible = true; gl.setRenderTarget(main); gl.compile(s, c); gl.shadowMap.needsUpdate = true; gl.render(s, c); show.forEach((o, i) => { o.visible = was[i]; });
      const e = endM.uniforms; e.tA.value = ao[0].texture; e.tB.value = back[0].texture; run(endM, soft); run(bigM, glow[2]); gl.setRenderTarget(null); gl.shadowMap.needsUpdate = true;
    },
    render(s, c) {
      this.size(); const X = this.extra, N = AIR.uNight.value, moves = s.matrixWorldAutoUpdate; if (this.mirror?.render(c, main.width, main.height, AIR.uWet.value > .08 ? [0, .28, .4][X] : 0)) s.matrixWorldAutoUpdate = false; gl.setRenderTarget(main); gl.render(s, c); s.matrixWorldAutoUpdate = moves; const L = this.level;
      if (L > 1) { iP.value.copy(c.projectionMatrixInverse); aoM.uniforms.k.value = .5 * c.projectionMatrix.elements[5]; run(aoM, ao[0]); const b = blurM.uniforms; b.tA.value = ao[0].texture; b.dir.value.set(px.value.x * 2, 0); run(blurM, ao[1]); b.tA.value = ao[1].texture; b.dir.value.set(0, px.value.y * 2); run(blurM, ao[0]); }
      if (L > 0) { let from = main; const d = downM.uniforms; glow.forEach((t, i) => { d.tA.value = from.texture; d.e.value.set(i ? 1 / from.width : 1.5 / from.width, i ? 1 / from.height : 1.5 / from.height); d.first.value = i ? 0 : 1; run(downM, t); from = t; }); const q = upM.uniforms; for (let i = 1; i >= 0; i--) { q.tA.value = from.texture; q.tB.value = glow[i].texture; q.e.value.set(1 / from.width, 1 / from.height); run(upM, back[i]); from = back[i]; } }
      if (X && N > .01) { iP.value.copy(c.projectionMatrixInverse); beamM.uniforms.wM.value.copy(c.matrixWorld); beamM.uniforms.wet.value = AIR.uRain.value; run(beamM, beam[0]); boxM.uniforms.tA.value = beam[0].texture; run(boxM, beam[1]); }
      const e = endM.uniforms; e.film.value.set(N, X && N > .01 ? N : 0, L > 1 ? N : 0, L > 0 && N > .01 ? 1 + performance.now() % 997 : 0); e.tA.value = ao[0].texture; e.tB.value = back[0].texture; e.on.value.set(L > 1 ? 1 : 0, L > 0 ? 1 : 0); if (this.whole) run(endM, null); else { run(endM, soft); run(bigM, null); }
    },
  };
}

// ---------- fine detail on plain surfaces ----------
let maps; /** Four kinds of repeating noise in one small picture: soft hills, grains, light specks, dark specks; and how steep the hills are. */
export function noise() {
  if (maps) return maps; const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, hills = new Float32Array(N * N);
  for (const [cells, k] of [[8, .5], [16, .28], [32, .15], [64, .07]]) {
    const v = Float32Array.from({ length: cells * cells }, rnd), at = (x, y) => v[(y % cells) * cells + x % cells];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * cells / N, w = y * cells / N, i = u | 0, j = w | 0; let a = u - i, b = w - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); hills[y * N + x] += k * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); }
  }
  for (let i = 0; i < N * N; i++) { d[i * 4] = hills[i] * 255; d[i * 4 + 1] = rnd() * 255; d[i * 4 + 2] = rnd() > .982 ? 255 : 0; d[i * 4 + 3] = rnd() > .985 ? 255 : 0; }
  const slope = new Uint8Array(N * N * 4), H = (x, y) => hills[(y & 255) * N + (x & 255)]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; slope[i] = 127.5 + (H(x + 1, y) - H(x - 1, y)) * 640; slope[i + 1] = 127.5 + (H(x, y + 1) - H(x, y - 1)) * 640; slope[i + 3] = 255; }
  return maps = [d, slope].map(a => { const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
}
/** Walls get stains and plaster, brown things get the fibres of wood, stones get rough. `still`: it stands on the ground, so its foot is dusty. */
export function grain(s, still) {
  [s.uniforms.tN, s.uniforms.tG] = noise().map(value => ({ value }));
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG, vGn;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec4 g4=vec4(transformed,1.); vec3 gn=normal;
    #ifdef USE_INSTANCING
      g4=instanceMatrix*g4; gn=mat3(instanceMatrix)*gn;
    #endif
    vG=g4.xyz; vGn=gn; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vG, vGn; uniform sampler2D tN, tG; vec3 gBump;`).replace('#include <color_fragment>', `#include <color_fragment>
    { gBump=vec3(0.); float gd=length(vViewPosition), gk=1.-smoothstep(45.,110.,gd); if(gk>0.){ vec3 an=abs(normalize(vGn)); an*=an; an*=an; an/=an.x+an.y+an.z; vec3 c=diffuseColor.rgb; float gl=dot(c,vec3(.3,.6,.1)), q=c.g/(c.r+.001);
      float wd=smoothstep(.26,.38,q)*(1.-smoothstep(.72,.88,q))*smoothstep(.4,.6,1.-c.b/(c.r+.001))*(1.-smoothstep(.2,.34,gl));
      vec2 a=vG.zy, b=vG.xz, e=vG.xy, st=mix(vec2(1.),vec2(2.1,.17),wd), k=st*.23; int ax=an.y>.5?1:an.x>an.z?0:2; vec2 sd=ax==1?b:ax==0?a:e+1.7; vec4 m=texture2D(tN,sd*k); float big=texture2D(tN,ax==1?b*.021:(a+vG.x)*.021).r; /* only the side that faces out: three pictures for each point were too many */
      #ifdef USE_MAP
        float f=.55;
      #else
        float f=1.;
      #endif
      c*=1.+gk*f*((m.r-.5)*mix(.46,1.4,wd)+(big-.5)*.36+.03+(m.g-.5)*.16*(1.-smoothstep(8.,40.,gd)));
      ${still ? 'c=mix(c,mix(c,vec3(.36,.22,.12),.4)*.78,gk*(1.-an.y)*.55*(1.-smoothstep(-.1,1.3,vG.y+(m.r-.5)*2.4)));' : ''}
      diffuseColor.rgb=max(c,0.); if(gd<60.){ vec2 k2=k*1.7; vec2 x=texture2D(tG,sd*k2).rg-.5; gBump=(ax==0?vec3(0.,x.y,x.x):ax==1?vec3(x.x,0.,x.y):vec3(x.x,x.y,0.))*f*mix(.75,1.1,wd)*(1.-smoothstep(25.,60.,gd)); } } }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal-(viewMatrix*vec4(gBump,0.)).xyz);');
}
/** Leaves let the sun through: they shine when it stands behind them. */
export function glowLeaf(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    { vec3 sl=directionalLights[0].direction; float t=max(dot(-normal,sl),0.)*.34+pow(max(dot(-geometryViewDir,sl),0.),5.)*.75; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,1.2,.45)*directionalLights[0].color*RECIPROCAL_PI*t; }
    #endif`);
}
