// The last step of every picture. The scene is first drawn with its full range of light, then: soft dark where things touch (AO),
// a glow round very bright spots, a little sharpening and colour. `grain` and `glowLeaf` give plain surfaces their fine detail.
import * as THREE from 'three';
import { AIR } from './wind.js';
const clampV = v => Math.max(-.12, Math.min(.12, v));
const NEAR = `uniform highp sampler2D tD; uniform mat4 iP; varying vec2 u; float dep(vec2 p){ return texture2D(tD,p).x; } vec3 at(vec2 p,float d){ vec4 q=iP*vec4(vec3(p,d)*2.-1.,1.); return q.xyz/q.w; } `;
export function makeLook(gl, phone) {
  const can = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'); if (!can) return { level: 0, extra: 0, scale: 1, less() {}, more() { return false; }, size() {}, render: (s, c) => gl.render(s, c), warm: (s, c) => gl.compile(s, c) };
  const SMALL = gl.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.HalfFloatType, internalFormat: 'R11F_G11F_B10F' } : { type: THREE.HalfFloatType }; /* the same range of light in half the memory: a laptop's graphics chip spends much of its time moving pictures about */ const half = { ...SMALL, depthBuffer: false, generateMipmaps: false }, main = new THREE.WebGLRenderTarget(4, 4, { ...SMALL, samples: 0 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType })), glow = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, half)), back = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half)), beam = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  const deep = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false, format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); // the depth at a half and a quarter of the size: what looks at many places of it works faster on a small picture
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const tri = new THREE.Mesh(g, null); tri.frustumCulled = false; scene.add(tri);
  const pass = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, ...o }), U = v => ({ value: v }), iP = U(new THREE.Matrix4()), px = U(new THREE.Vector2()), tD = U(main.depthTexture), tD2 = U(deep[0].texture), tD4 = U(deep[1].texture);
  const deepM = pass({ t: tD }, 'uniform highp sampler2D t; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(t,u).x); }'), deepM2 = pass({ t: tD2 }, deepM.fragmentShader);
  const run = (m, to) => { tri.material = m; gl.setRenderTarget(to); gl.render(scene, cam); };
  const aoM = pass({ tD: tD2, iP, px, k: U(1) }, NEAR + `uniform vec2 px; uniform float k; void main(){ float d=dep(u); if(d>=1.){ gl_FragColor=vec4(1.,999.,0.,1.); return; } vec3 p=at(u,d); float z=-p.z; if(z>95.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
    vec2 e=px*2.; vec3 r=at(u+vec2(e.x,0.),dep(u+vec2(e.x,0.)))-p, l=p-at(u-vec2(e.x,0.),dep(u-vec2(e.x,0.))), t=at(u+vec2(0.,e.y),dep(u+vec2(0.,e.y)))-p, b=p-at(u-vec2(0.,e.y),dep(u-vec2(0.,e.y))); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
    float R=clamp(z*.075,.45,3.2), s=R*k/z, a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum=0.;
    for(int i=0;i<6;i++){ float f=(float(i)+.5)/6.; vec2 o=vec2(cos(a),sin(a))*f*s; o.x*=px.x/px.y; a+=2.39996; vec2 q=u+o; vec3 v=at(q,dep(q))-p; float vv=dot(v,v); sum+=max(0.,dot(v,n)-.012*z-.01)/(vv+.02*R)*smoothstep(R*R*1.6,R*R*.2,vv); }
    gl_FragColor=vec4(mix(clamp(1.-sum*R*.312,.0,1.),1.,smoothstep(50.,95.,z)),z,0.,1.); }`);
  const blurM = pass({ tA: U(null), dir: U(new THREE.Vector2()) }, 'uniform sampler2D tA; uniform vec2 dir; varying vec2 u; void main(){ vec2 c=texture2D(tA,u).rg; float s=c.r, w=1.; for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=texture2D(tA,u+dir*float(i)*1.4).rg; float k=exp(-float(i*i)*.24)*max(0.,1.-abs(q.g-c.g)/(.05*c.g+.05)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }');
  const downM = pass({ tA: U(null), e: U(new THREE.Vector2()), first: U(0) }, 'uniform sampler2D tA; uniform vec2 e; uniform float first; varying vec2 u; vec3 s(vec2 o){ vec3 c=min(texture2D(tA,u+o*e).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.05,2.6,l)/(1.+l*.12); } return c; } void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.1875,1.); }');
  const upM = pass({ tA: U(null), tB: U(null), e: U(new THREE.Vector2()) }, 'uniform sampler2D tA,tB; uniform vec2 e; varying vec2 u; void main(){ vec3 c=vec3(0.); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) c+=texture2D(tA,u+vec2(x,y)*e).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor=vec4(texture2D(tB,u).rgb+c*.85,1.); }');
  // Light hanging in the damp night air: along each line of sight a few points are tried, and those inside the cone of a street lamp add a little.
  const RAYS = phone ? 7 : 11, beamM = pass({ tD: tD4, iP, wM: U(new THREE.Matrix4()), uLamp: AIR.uLamp, uWt: AIR.uWt, wet: U(0) }, NEAR + `uniform mat4 wM; uniform vec4 uLamp[4]; uniform float uWt, wet; void main(){ vec3 e=wM[3].xyz, p=at(u,min(dep(u),.99995)), w=(wM*vec4(p,1.)).xyz-e; float L=min(length(w),48.); w=normalize(w); float ds=L/${phone ? '7.' : '11.'}, t=ds*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum=0.;
    for(int i=0;i<${phone ? 7 : 11};i++){ vec3 q=e+w*t; for(int j=0;j<4;j++){ vec3 v=q-uLamp[j].xyz; float h=-v.y; if(h<0.) continue; float r=length(v.xz); sum+=smoothstep(h*.62+.35,h*.12,r)/(1.+.10*dot(v,v)); } t+=ds; }
    sum*=ds*(.85+.15*sin(p.x*.6+uWt*.5)); gl_FragColor=vec4(vec3(1.,.70,.38)*sum*(.075+.16*wet),1.); }`);
  // Shafts of sunlight between the trees: along each line of sight the shadow picture tells which points in the air the sun reaches.
  const sunM = pass({ tD: tD4, iP, wM: beamM.uniforms.wM, tS: U(null), mS: U(new THREE.Matrix4()), dir: U(new THREE.Vector3()), k: U(new THREE.Vector3()) }, NEAR + `
#include <packing>
    uniform mat4 wM, mS; uniform sampler2D tS; uniform vec3 dir, k; void main(){ vec3 e=wM[3].xyz, p=at(u,min(dep(u),.99995)), w=(wM*vec4(p,1.)).xyz-e; float L=min(length(w),46.); w=normalize(w); float ds=L/12., t=ds*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum=0.;
    for(int i=0;i<12;i++){ vec3 q=e+w*t; vec4 s=mS*vec4(q,1.); vec2 a=abs(s.xy-.5); float in_=smoothstep(.5,.40,max(a.x,a.y)), lit=step(s.z-.0006,unpackRGBAToDepth(texture2D(tS,s.xy))); sum+=mix(.62,lit,in_)*exp(-max(q.y,0.)*.10); t+=ds; }
    float c=max(dot(w,dir),0.); gl_FragColor=vec4(k*sum*ds*(.35+.8*c*c+2.2*pow(c,8.)),1.); }`);
  // Motion blur, only for what is really fast: a rolling marble is drawn out along its way, and the picture along the turn of the camera.
  const moveM = pass({ tC: U(main.texture), tD, iP, px, pV: U(new THREE.Matrix4()), cam: U(0), ball: U([0, 1, 2, 3].map(() => new THREE.Vector4())), size: U([0, 1, 2, 3].map(() => new THREE.Vector4())), n: U(0) }, NEAR + `uniform sampler2D tC; uniform vec2 px; uniform mat4 pV; uniform float cam; uniform vec4 ball[4], size[4]; uniform int n;
    void main(){ vec3 c=texture2D(tC,u).rgb; float d=dep(u), r=px.y/px.x, j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 p=at(u,d); vec2 A=vec2(r,1.), v=vec2(0.); bool own=false;
      for(int i=0;i<n;i++){ vec2 a=(u-ball[i].xy)*A, s=ball[i].zw*A; float t=clamp(dot(a,s)/max(dot(s,s),1e-9),-.5,.5); if(length(a-s*t)<size[i].x&&-p.z>size[i].y){ v=ball[i].zw; own=true; } }
      if(!own&&cam>0.){ vec4 q=pV*vec4(p,1.); v=(u-(q.xy/q.w*.5+.5))*cam; float l=length(v*A); v*=min(1.,.007/max(l,1e-6)); if(l<px.y*1.5||-p.z<3.2) v=vec2(0.); /* your own hands stay sharp */ }
      if(dot(v,v)>0.){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<11;i++){ vec2 o=u+v*((float(i)+.5+j*.8)/11.-.5); float k=1.; if(!own) k=step(d-.0006*(1.-d)*40.-1e-5,dep(o)); s+=min(texture2D(tC,o).rgb,vec3(14.))*k; w+=k; } if(w>0.) c=s/w; }
      gl_FragColor=vec4(c,1.); }`), moved = new THREE.WebGLRenderTarget(4, 4, half), VP = new THREE.Matrix4(), VP0 = new THREE.Matrix4(), T4 = new THREE.Vector4(), T5 = new THREE.Vector4(); let had = false;
  const boxM = pass({ tA: U(null), px }, 'uniform sampler2D tA; uniform vec2 px; varying vec2 u; void main(){ vec3 c=vec3(0.); for(int x=0;x<2;x++)for(int y=0;y<2;y++) c+=texture2D(tA,u+(vec2(x,y)*2.-1.)*px*4.).rgb; gl_FragColor=vec4(c*.25,1.); }');
  const endM = pass({ tC: U(main.texture), tA: U(null), tB: U(null), px, on: U(new THREE.Vector2(1, 1)), tV: U(beam[1].texture), film: U(new THREE.Vector4()), gS: U(new THREE.Vector3()), gL: U(new THREE.Vector3(1, 1, 1)), gC: U(new THREE.Vector2(1.09, .07)) }, `uniform sampler2D tC,tA,tB,tV; uniform vec4 film; uniform vec3 gS,gL; uniform vec2 gC; uniform vec2 px,on; varying vec2 u; vec3 sq(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); }
    void main(){ vec3 c=texture2D(tC,u).rgb, c0=c, m=sq(c), a=sq(texture2D(tC,u+vec2(px.x,0.)).rgb), b=sq(texture2D(tC,u-vec2(px.x,0.)).rgb), d=sq(texture2D(tC,u+vec2(0.,px.y)).rgb), e=sq(texture2D(tC,u-vec2(0.,px.y)).rgb);
      vec3 lo=min(m,min(min(a,b),min(d,e))), hi=max(m,max(max(a,b),max(d,e))); const vec3 Y=vec3(.3,.6,.1); float lm=sqrt(dot(m,Y)), la=sqrt(dot(a,Y)), lb=sqrt(dot(b,Y)), ld=sqrt(dot(d,Y)), le=sqrt(dot(e,Y)), top=max(lm,max(max(la,lb),max(ld,le))), low=min(lm,min(min(la,lb),min(ld,le)));
      if(top-low>max(.035,top*.13)){ /* a hard edge: smooth it along its own direction */ float nw=sqrt(dot(sq(texture2D(tC,u+px*vec2(-1.,1.)).rgb),Y)), ne=sqrt(dot(sq(texture2D(tC,u+px).rgb),Y)), sw=sqrt(dot(sq(texture2D(tC,u-px).rgb),Y)), se=sqrt(dot(sq(texture2D(tC,u+px*vec2(1.,-1.)).rgb),Y));
        vec2 w=vec2(-((nw+ne)-(sw+se))-2.*(ld-le),((ne+se)-(nw+sw))+2.*(la-lb)); w=clamp(w/(min(abs(w.x),abs(w.y))+(nw+ne+sw+se)*.03),-6.,6.)*px; vec3 s1=.5*(sq(texture2D(tC,u-w*.1667).rgb)+sq(texture2D(tC,u+w*.1667).rgb)), s2=s1*.5+.25*(sq(texture2D(tC,u-w*.5).rgb)+sq(texture2D(tC,u+w*.5).rgb)); float l2=sqrt(dot(s2,Y)), mn=min(low,min(min(nw,ne),min(sw,se))), mx=max(top,max(max(nw,ne),max(sw,se))); m=min(l2<mn||l2>mx?s1:s2,vec3(.995)); }
      else m=clamp(m+(m*4.-a-b-d-e)*.18,lo*.92,min(hi*1.06,vec3(.995))); c=m/(1.-max(m.r,max(m.g,m.b)));
      if(on.x>.5){ float o=texture2D(tA,u).r; c*=mix(vec3(1.),mix(vec3(.30,.20,.17),vec3(1.),o),.92); } if(on.y>.5) c+=texture2D(tB,u).rgb*(.14+.10*film.x); if(film.y>0.){ vec2 b=px; c+=(texture2D(tV,u+b).rgb+texture2D(tV,u-b).rgb)*.5*film.y; }
      if(film.z>0.){ /* colour fringes as in a real lens, only in the outer corners */ vec2 v=u-.5; float k=smoothstep(.16,.5,dot(v,v)); if(k>0.){ v*=k*.0022; c.r+=(texture2D(tC,u+v).r-c0.r)*film.z; c.b+=(texture2D(tC,u-v).b-c0.b)*film.z; } }
      gl_FragColor=vec4(c*1.07+c/(1.+c*9.)*.10,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 g=gl_FragColor.rgb; g=mix(g,g*g*(3.-2.*g),gC.y); float l=dot(g,vec3(.3,.59,.11)); g=l+(g-l)*gC.x; g=g*mix(vec3(1.),gL,smoothstep(.15,.85,l))+gS*smoothstep(0.,.12,l)*(1.-smoothstep(.1,.6,l)); /* every place has its own colours */ { /* film colours: cool shadows, warm lights; soft by day, stronger at night */ float s=.30+.70*film.x; g+=(vec3(-.010,.003,.016)*(1.-smoothstep(.0,.5,l))*smoothstep(.0,.10,l)+vec3(.014,.004,-.014)*smoothstep(.45,.9,l))*s; }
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
    level: phone ? 1 : 2, /** the wet mirror and the beams of the lamps. 2: fine, 1: with fewer pixels, 0: none */ extra: phone ? 1 : 2, mirror: null, /** the sun, for its shafts, and how misty the air is */ sun: null, haze: 0, /** marbles on their way: { x, y, z, vx, vy, vz, r }; how much the camera's own turn is smeared; seconds since the last picture */ fast: [], turn: 0, dt: .016,
    /** The colours of a place: dark parts, light parts, [strength of colour, contrast]. */ grade([s, l, c]) { const e = endM.uniforms; e.gS.value.set(...s); e.gL.value.set(...l); e.gC.value.set(...c); }, /** how much of the screen's pixels are drawn (1: all) */ scale: 1, less() { this.level--; }, more() { if (this.level >= (phone ? 1 : 2)) return false; this.level++; return true; }, get target() { return main; },
    size() { gl.getDrawingBufferSize(S); const k = this.scale > .97 ? 1 : this.scale, w = Math.max(4, Math.round(S.x * k)), h = Math.max(4, Math.round(S.y * k)); this.whole = k === 1; if (main.width === w && main.height === h) return; main.setSize(w, h); soft.setSize(w, h); moved.setSize(w, h); for (const t of ao) t.setSize(w >> 1, h >> 1); for (const t of beam) t.setSize(w >> 2, h >> 2); deep.forEach((t, i) => t.setSize(w >> i + 1, h >> i + 1)); glow.forEach((t, i) => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2))); back.forEach((t, i) => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2))); px.value.set(1 / w, 1 / h); },
    /** Lets the graphics chip begin with every material of what stands in the scene (only what is visible with `seen`; without `later`, a list of what can wait). The page does not wait: see ready(). */
    prepare(s, c, seen = false, later = []) {
      this.size(); const off = []; for (const o of [...s.children]) if (seen ? !o.visible : later.includes(o)) { off.push(o); s.remove(o); } gl.setRenderTarget(main); gl.compile(s, c); for (const o of off) s.add(o);
      for (const [m, t] of [[deepM, deep[0]], [deepM2, deep[1]], [moveM, moved], [aoM, ao[0]], [blurM, ao[1]], [downM, glow[0]], [upM, back[0]], [beamM, beam[0]], ...(phone ? [] : [[sunM, beam[0]]]), [boxM, beam[1]], [bigM, glow[2]], [endM, null]]) { tri.material = m; gl.setRenderTarget(t); gl.compile(scene, cam); } gl.setRenderTarget(null);
    },
    /** Waits until all of it is ready, without holding up the page. */
    async ready(tell) { for (let end = performance.now() + 30000; performance.now() < end;) { const l = gl.info.programs, n = l.filter(p => p.isReady()).length; tell?.(n / l.length); if (n === l.length) return; await new Promise(r => setTimeout(r, 40)); } },
    /** Builds every material and draws all of it once, out of sight. `show`: things that are hidden now and will be needed later. */
    warm(s, c, show = []) {
      this.size(); const was = show.map(o => o.visible); for (const o of show) o.visible = true; gl.setRenderTarget(main); gl.compile(s, c); gl.shadowMap.needsUpdate = true; gl.render(s, c); show.forEach((o, i) => { o.visible = was[i]; });
      const e = endM.uniforms; e.tA.value = ao[0].texture; e.tB.value = back[0].texture; run(endM, soft); run(bigM, glow[2]); run(deepM, deep[0]); run(deepM2, deep[1]); run(moveM, moved); if (!phone) run(sunM, beam[0]); run(beamM, beam[0]); run(boxM, beam[1]); gl.setRenderTarget(null); gl.shadowMap.needsUpdate = true;
    },
    render(s, c) {
      this.size(); const X = this.extra, N = AIR.uNight.value, moves = s.matrixWorldAutoUpdate; if (this.mirror?.render(c, main.width, main.height, AIR.uWet.value > .08 ? [0, .28, .4][X] : 0)) s.matrixWorldAutoUpdate = false; gl.setRenderTarget(main); gl.render(s, c); s.matrixWorldAutoUpdate = moves; const L = this.level;
      iP.value.copy(c.projectionMatrixInverse); if (this.level > 1 || X) { run(deepM, deep[0]); if (X) run(deepM2, deep[1]); } let src = main; VP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const list = this.fast, m = moveM.uniforms, cut = Math.min(1.2, .012 / Math.max(this.dt, .004)); /* the shutter stays open for 1/80 of a second */
      if (L > 0 && had && (list.length || this.turn)) { const n = Math.min(4, list.length); m.n.value = n; for (let i = 0; i < n; i++) { const b = list[i]; T4.set(b.x, b.y, b.z, 1).applyMatrix4(VP); T5.set(b.x - b.vx * this.dt, b.y - b.vy * this.dt, b.z - b.vz * this.dt, 1).applyMatrix4(VP0); const x = T4.x / T4.w * .5 + .5, y = T4.y / T4.w * .5 + .5; m.ball.value[i].set(x, y, clampV((x - T5.x / T5.w * .5 - .5) * cut), clampV((y - T5.y / T5.w * .5 - .5) * cut)); m.size.value[i].set(T4.w > .2 ? b.r * 1.06 * c.projectionMatrix.elements[5] / T4.w * .5 : 0, T4.w - b.r * 1.3, 0, 0); }
        m.cam.value = this.turn * cut; m.pV.value.multiplyMatrices(VP0, c.matrixWorld); run(moveM, moved); src = moved; }
      VP0.copy(VP); had = true; endM.uniforms.tC.value = src.texture;
      if (L > 1) { aoM.uniforms.k.value = .5 * c.projectionMatrix.elements[5]; run(aoM, ao[0]); const b = blurM.uniforms; b.tA.value = ao[0].texture; b.dir.value.set(px.value.x * 2, 0); run(blurM, ao[1]); b.tA.value = ao[1].texture; b.dir.value.set(0, px.value.y * 2); run(blurM, ao[0]); }
      if (L > 0) { let from = src; const d = downM.uniforms; glow.forEach((t, i) => { d.tA.value = from.texture; d.e.value.set(i ? 1 / from.width : 1.5 / from.width, i ? 1 / from.height : 1.5 / from.height); d.first.value = i ? 0 : 1; run(downM, t); from = t; }); const q = upM.uniforms; for (let i = 1; i >= 0; i--) { q.tA.value = from.texture; q.tB.value = glow[i].texture; q.e.value.set(1 / from.width, 1 / from.height); run(upM, back[i]); from = back[i]; } }
      if (X && N > .01 && !(N < .5 && !phone && this.haze)) { beamM.uniforms.wM.value.copy(c.matrixWorld); beamM.uniforms.wet.value = AIR.uRain.value; run(beamM, beam[0]); boxM.uniforms.tA.value = beam[0].texture; run(boxM, beam[1]); }
      const S1 = this.sun, day = X > 1 && S1?.shadow.map && N < .5 ? this.haze * (1 - N * 2) : 0; if (day > .01) { const v = sunM.uniforms; v.wM.value.copy(c.matrixWorld); v.tS.value = S1.shadow.map.texture; v.mS.value.copy(S1.shadow.matrix); v.dir.value.subVectors(S1.position, S1.target.position).normalize(); v.k.value.set(S1.color.r, S1.color.g, S1.color.b).multiplyScalar(day * .0042 * Math.min(1, S1.intensity / 3)); run(sunM, beam[0]); boxM.uniforms.tA.value = beam[0].texture; run(boxM, beam[1]); }
      const e = endM.uniforms; e.film.value.set(N, day > .01 ? 1 : X && N > .01 ? N : 0, L > 1 ? N : 0, L > 0 && N > .01 ? 1 + performance.now() % 997 : 0); e.tA.value = ao[0].texture; e.tB.value = back[0].texture; e.on.value.set(L > 1 ? 1 : 0, L > 0 ? 1 : 0); if (this.whole) run(endM, null); else { run(endM, soft); run(bigM, null); }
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
export function grain(s, still, of) {
  [s.uniforms.tN, s.uniforms.tG] = noise().map(value => ({ value })); s.uniforms.uWet = AIR.uWet; s.uniforms.tEnv = AIR.tEnv; s.uniforms.uEnvOn = AIR.uEnvOn;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG, vGn; varying float vCloth;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec4 g4=vec4(transformed,1.); vec3 gn=normal;
    #ifdef USE_INSTANCING
      g4=instanceMatrix*g4; gn=mat3(instanceMatrix)*gn;
    #endif
    vG=g4.xyz${of === 'metal' ? '*length(modelMatrix[0].xyz)' : ''}; vGn=gn; ${of === 'metal' ? 'vCloth=step(uv.x,-5.);' : ''} }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vG, vGn; varying float vCloth; uniform sampler2D tN, tG; uniform samplerCube tEnv; uniform float uWet, uEnvOn; vec3 gBump; float gRough=1., gCoat=0.;`).replace('#include <color_fragment>', `#include <color_fragment>
    { gBump=vec3(0.); float gd=length(vViewPosition), gk=1.-smoothstep(45.,110.,gd); vec3 gRelief=vec3(0.); if(gk>0.){ vec3 an=abs(normalize(vGn)); an*=an; an*=an; an/=an.x+an.y+an.z; vec3 c=diffuseColor.rgb; float gl=dot(c,vec3(.3,.6,.1)), q=c.g/(c.r+.001);
      float wd=smoothstep(.26,.38,q)*(1.-smoothstep(.72,.88,q))*smoothstep(.4,.6,1.-c.b/(c.r+.001))*(1.-smoothstep(.2,.34,gl));
      vec2 a=vG.zy, b=vG.xz, e=vG.xy, st=mix(vec2(1.),vec2(2.1,.17),wd), k=st*.23; int ax=an.y>.5?1:an.x>an.z?0:2; vec2 sd=ax==1?b:ax==0?a:e+1.7; vec4 m=texture2D(tN,sd*k); float big=texture2D(tN,ax==1?b*.021:(a+vG.x)*.021).r; /* only the side that faces out: three pictures for each point were too many */
      #ifdef USE_MAP
        float f=.55;
      #else
        float f=1.;
      #endif
      c*=1.+gk*f*((m.r-.5)*mix(.46,1.4,wd)+(big-.5)*.36+.03+(m.g-.5)*.16*(1.-smoothstep(8.,40.,gd)));
      gRough=clamp(.96-.62*smoothstep(.42,.72,m.r*.55+big*.45)+(m.g-.5)*.22,.34,1.); /* the roughness map: worn places are smoother than the rest, grains are rough */
      ${of === 'brick' ? `{ float bm=smoothstep(.545,.575,texture2D(tN,sd*.034+.13).r*.72+m.r*.28)*step(an.y,.5); if(bm>0.){ /* the plaster has fallen off: bricks, each with its own red, and mortar that lies deeper */
        vec2 bq=sd/vec2(1.15,.42); bq.x+=.5*mod(floor(bq.y),2.); vec2 bc=floor(bq), bf=abs(fract(bq)-.5), be=vec2(.5)-bf; float bh=fract(sin(dot(bc,vec2(12.99,78.23)))*43758.5), jo=1.-smoothstep(.02,.055,min(be.x*1.15,be.y*.42)), rim=smoothstep(.2,.95,bm)*smoothstep(1.,.75,bm);
        vec3 bk=mix(vec3(.30,.105,.06),vec3(.47,.20,.115),bh)*(.72+.6*m.r)*(gl*1.7+.32); bk=mix(bk,vec3(.36,.33,.29)*(gl*1.6+.3),jo); c=mix(c,bk,bm); c*=1.-.45*rim; vec2 bs=sign(fract(bq)-.5)*smoothstep(.5-.09,.5,bf)*vec2(.6,1.)*(1.-jo*.6)*bm; gRelief=ax==0?vec3(0.,bs.y,bs.x):vec3(bs.x,bs.y,0.); gRough=mix(gRough,.95,bm); } }` : ''}
      ${of === 'metal' ? `if(vCloth<.5){ vec2 q2=sd*.62+vec2(vG.x+vG.z)*.13; vec4 r1=texture2D(tN,q2*.31+.4); float low=1.-smoothstep(.3,2.2,vG.y), ru=smoothstep(.645,.725,r1.r*.62+m.r*.38+low*.10)*smoothstep(.007,.02,gl), sc=smoothstep(.80,.86,texture2D(tN,vec2(sd.x*.11,sd.y*2.9)+.7).r+.12*texture2D(tN,sd*.05).r)+.7*smoothstep(.83,.88,texture2D(tN,vec2(sd.x*2.3+sd.y*1.1,sd.y*.13)).r); sc=clamp(sc,0.,1.)*(1.-ru);
        c=mix(c,c*vec3(.62,.55,.47)+vec3(.012,.009,.006),low*.75*smoothstep(.3,.6,m.r)); /* dry mud of the road */ c=mix(c,mix(vec3(.62,.62,.64),c*1.7,.35),sc*.55); /* scratches down to the metal */ c=mix(c,mix(vec3(.20,.075,.028),vec3(.42,.19,.07),m.g*.6+r1.g*.4)*(.6+.8*m.r),ru*.92); gRough=mix(mix(.16,.42,low*m.r+sc*.5),.97,ru); gCoat=1.-ru; }` : ''}
      ${still ? 'c=mix(c,mix(c,vec3(.36,.22,.12),.4)*.78,gk*(1.-an.y)*.55*(1.-smoothstep(-.1,1.3,vG.y+(m.r-.5)*2.4)));' : ''}
      diffuseColor.rgb=max(c,0.); if(gd<60.){ vec2 k2=k*1.7; vec2 x=texture2D(tG,sd*k2).rg-.5; gBump=(ax==0?vec3(0.,x.y,x.x):ax==1?vec3(x.x,0.,x.y):vec3(x.x,x.y,0.))*f*mix(.75,1.1,wd)*${of === 'metal' ? '.22' : '1.'}*(1.-smoothstep(25.,60.,gd))+gRelief*(1.-smoothstep(30.,60.,gd)); } } }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal-(viewMatrix*vec4(gBump,0.)).xyz);')
    .replace('#include <opaque_fragment>', `if(uEnvOn>.5){ /* what the surface mirrors: rough places nearly nothing and very blurred, smooth and wet ones clearly */
      float ro=mix(gRough,min(gRough,.30),uWet*.85), go=1.-ro; if(go>.12){ vec3 ev=normalize(vViewPosition), er=(vec4(reflect(-ev,normal),0.)*viewMatrix).xyz; float ef=pow(1.-clamp(dot(ev,normal),0.,1.),5.), F=mix(.04,.075,gCoat)+(go*.75-.04)*ef; outgoingLight+=min(textureLod(tEnv,er,ro*7.5).rgb,vec3(6.))*F*smoothstep(.12,.45,go)*(gCoat>0.?2.2:1.); } }
      #include <opaque_fragment>`);
}
/** Leaves let the sun through: they shine when it stands behind them. */
export function glowLeaf(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    { vec3 sl=directionalLights[0].direction; float t=max(dot(-normal,sl),0.)*.34+pow(max(dot(-geometryViewDir,sl),0.),5.)*.75; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,1.2,.45)*directionalLights[0].color*RECIPROCAL_PI*t; }
    #endif`);
}
