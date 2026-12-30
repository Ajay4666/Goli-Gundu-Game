// Glass marbles. One sphere each; the shader bends the view ray into the glass and walks through the coloured swirl.
import * as THREE from 'three';
import { R } from './physics.js';
export const SUN = new THREE.Vector3(-.78, .62, -.3).normalize();
/** The way of the sun: 0 where a match begins, low on the left; .5 high in front; 1 low on the right. Every picture uses this same SUN. */
export const sunWay = u => { const k = Math.sin(Math.PI * u); return SUN.set(-.78 + 1.64 * u, .62 + .38 * k, -.3 - .3 * k).normalize(); };
export const SUN0 = Math.atan2(-.3, -.78);
const geo = new THREE.SphereGeometry(R, 40, 28), C = c => new THREE.Color(c);
/** What the glass mirrors: a warm sky, the sand and the sun. */
export const ENV = `vec3 env(vec3 d){ vec3 sky=mix(vec3(1.,.80,.55),vec3(.36,.60,.86),smoothstep(0.,.65,d.y)); vec3 sand=vec3(.66,.40,.20)*(.55+.45*smoothstep(-1.,0.,d.y)); vec3 c=mix(sand,sky,smoothstep(-.05,.05,d.y)); return c+vec3(1.,.85,.6)*pow(max(dot(d,sun),0.),24.)*1.2; }`;
// kind 0: cat's eye vanes, 1: milky with bands, 2: soda-bottle glass with bubbles, 3: china with spots
export const LOOKS = [
  [0, '#e8261c', '#ffd23a', '#e6f2ee'], [0, '#1c50d8', '#ffffff', '#d9ecff'], [2, '#2f8f74', '#bff0dc', '#8fd6bd'], [0, '#118a43', '#ffe04a', '#e4f5e2'], [1, '#fff4df', '#d8362a', '#ffffff'],
  [0, '#ff7a12', '#ffffff', '#fff0dd'], [2, '#3c86a8', '#c8f0ff', '#9fd4ea'], [1, '#143f9a', '#f7d64a', '#ffffff'], [0, '#8a2bb8', '#ff9ad0', '#f3e6ff'], [1, '#1b7f5c', '#f5f0dc', '#ffffff'], [0, '#111111', '#ff4a2a', '#f2f2f2'], [2, '#b5651d', '#ffe2a8', '#f0c080'],
  [3, '#f7f1e2', '#d3202e', '#ffffff'], [0, '#12a5b8', '#fff27a', '#dff8fa'], [1, '#e8336d', '#ffe9f0', '#ffffff'], [3, '#1d3fae', '#ffffff', '#ffffff'], [2, '#a01f3c', '#ffc2cf', '#e08a9c'], [0, '#ff4fa0', '#7de0ff', '#fdeaf4'],
  [1, '#f0b21c', '#7a2410', '#ffffff'], [3, '#ffd034', '#17120f', '#ffffff'], [0, '#7ac51e', '#1c50d8', '#eef9dc'], [2, '#5b3fa8', '#dccbff', '#a894e0'], [1, '#22201f', '#f2efe6', '#ffffff'], [3, '#1c8f58', '#ffb52b', '#ffffff'],
];
export function marble([kind, a, b, tint]) {
  const solid = kind % 2 === 1;
  const m = new THREE.ShaderMaterial({
    uniforms: { cA: { value: C(a) }, cB: { value: C(b) }, tint: { value: C(tint) }, sun: { value: SUN }, inv: { value: new THREE.Matrix3() }, kind: { value: kind }, hurt: { value: 0 }, seed: { value: Math.random() * 9 } },
    vertexShader: 'varying vec3 n,w; void main(){ n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 n,w; uniform vec3 cA,cB,tint,sun; uniform mat3 inv; uniform float kind,seed,hurt;
      vec3 h33(vec3 p){ return fract(sin(vec3(dot(p,vec3(12.9,78.2,37.7)),dot(p,vec3(39.3,11.1,83.2)),dot(p,vec3(73.1,52.2,9.1))))*43758.5); }
      float cracks(vec3 p){ vec3 c=floor(p), f=fract(p); float a=9.,b=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z); float d=length(g+h33(c+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return 1.-smoothstep(.0,.07,b-a); }
      float spot(vec3 p){ vec3 c=floor(p), f=fract(p); float a=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z); a=min(a,length(g+.2+.6*h33(c+g)-f)); } return a; }
      ${ENV}
      void main(){ vec3 N=normalize(n), V=normalize(w-cameraPosition), rd=refract(V,N,1./1.5); float c=-dot(rd,N), L=2.*c; vec3 ex=N+rd*L;
        vec3 o=inv*N, d=inv*rd; vec4 acc=vec4(0.); float lit=.62+.5*max(dot(N,sun),0.)+.25*max(dot(ex,-sun),0.);
        if(kind>.5&&kind<1.5){ float t=o.y*2.2+sin(o.x*3.+seed)*.5+sin(o.z*4.+o.y*3.)*.35; float s=smoothstep(.25,.5,abs(fract(t*.6+seed)-.5)*1.6); acc=vec4(mix(cA,cB,s)*(.35+.85*max(dot(N,sun),0.)+.22*(N.y*.5+.5)),1.); }
        else if(kind>2.5){ float s=smoothstep(.40,.36,spot(o*2.3+seed)); acc=vec4(mix(cA,cB,s)*(.35+.85*max(dot(N,sun),0.)+.22*(N.y*.5+.5)),1.); }
        else for(int i=0;i<22;i++){ vec3 q=o+d*L*(float(i)+.5)/22.; float r=length(q.xz), a=atan(q.x,q.z)+q.y*1.9+seed, env2=smoothstep(.98,.6,length(q)), v; vec3 k;
          if(kind<.5){ float f=abs(sin(a*1.5)); v=(1.-smoothstep(.0,.30/(r*2.+.35),f))*smoothstep(.78,.62,r)*env2*.55; k=mix(cA,cB,smoothstep(.1,.62,r)*step(0.,sin(a*1.5+1.57)*sin(a*3.))); k=mix(k,cB,.25); }
          else { vec3 g=fract(q*3.1+seed)-.5; float h=fract(sin(dot(floor(q*3.1+seed),vec3(12.9,78.2,37.7)))*43758.); v=smoothstep(.13,.09,length(g))*step(.72,h)*.5+.035; k=mix(cA,cB,step(.1,v)); }
          acc.rgb+=(1.-acc.a)*v*k*lit; acc.a+=(1.-acc.a)*v; }
        vec3 back=env(normalize(refract(rd,-normalize(ex),1.5)+rd*.001))*tint*.92; vec3 col=mix(back,acc.rgb,0.)*(1.-acc.a)+acc.rgb;
        float F=.04+.96*pow(1.-max(dot(-V,N),0.),5.); vec3 r=reflect(V,N); col=mix(col,env(r),F*.8); float sp=max(dot(r,sun),0.); col+=vec3(1.,.95,.85)*(pow(sp,900.)*9.+pow(sp,60.)*.22);
        if(hurt>0.){ float k=cracks((inv*N)*1.7+seed)*smoothstep(1.05-hurt,1.25-hurt,h33(floor((inv*N)*1.3+5.)).x+.25); col=mix(col,vec3(.97,.98,1.)*(.55+.5*max(dot(N,sun),0.)),k*.85); }
        col*=mix(.55,1.,smoothstep(-1.,-.2,N.y)); gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(geo, m); o.castShadow = true; const M = new THREE.Matrix4();
  o.onBeforeRender = () => { m.uniforms.inv.value.setFromMatrix4(M.copy(o.matrixWorld).setPosition(0, 0, 0).invert()); m.uniformsNeedUpdate = true; };
  // light that the glass throws into its own shadow
  const g = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glow(), color: C(solid ? '#000' : a).lerp(C('#ffcf8a'), solid ? 0 : .6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  g.visible = !solid; o.userData.glow = g; return o;
}
const glowGeo = new THREE.PlaneGeometry(R * 2.4, R * 1.5).rotateX(-Math.PI / 2).rotateY(-Math.atan2(SUN.z, SUN.x)); let tex;
function glow() { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex = new THREE.CanvasTexture(c); }
