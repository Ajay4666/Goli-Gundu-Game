// Glass marbles. One sphere each; the shader bends the view ray into the glass and walks through the coloured swirl.
import * as THREE from 'three';
import { R } from './physics.js';
import { joke } from './jokes.js'; import { HEROES } from './heroes.js';
import { AIR } from './wind.js';
export const SUN = new THREE.Vector3(-.78, .62, -.3).normalize();
/** The way of the sun: 0 where a match begins, low on the left; .5 high in front; 1 low on the right. Every picture uses this same SUN. */
export const sunWay = u => { const k = Math.sin(Math.PI * u); return SUN.set(-.78 + 1.64 * u, .62 + .38 * k, -.3 - .3 * k).normalize(); };
export const SUN0 = Math.atan2(-.3, -.78);
const geo = new THREE.SphereGeometry(R, 40, 28), C = c => new THREE.Color(c);
/** What the glass mirrors: a warm sky, the sand and the sun. */
export const ENV = `uniform float uNight, uEnvOn; uniform samplerCube tEnv; vec3 env(vec3 d){ if(uEnvOn>.5) /* the real place, from env.js */ return min(textureLod(tEnv,d,1.).rgb,vec3(9.))*1.1+vec3(1.,.85,.6)*pow(max(dot(d,sun),0.),40.)*(1.-uNight)*.9; vec3 sky=mix(vec3(1.,.80,.55),vec3(.36,.60,.86),smoothstep(0.,.65,d.y)); vec3 sand=vec3(.66,.40,.20)*(.55+.45*smoothstep(-1.,0.,d.y)); vec3 c=mix(sand,sky,smoothstep(-.05,.05,d.y)); c+=vec3(1.,.85,.6)*pow(max(dot(d,sun),0.),24.)*1.2; if(uNight>.0){ vec3 a=vec3(abs(d.x),d.y,d.z); /* at night: a dark sky, the lamps, and the coloured lights of the street */ float s=atan(d.x,-d.z)*9.; vec3 k=mix(vec3(.26,.17,.11)*(.5+.5*smoothstep(-1.,0.,d.y)),mix(vec3(.16,.13,.24),vec3(.03,.045,.12),smoothstep(0.,.6,d.y)),smoothstep(-.05,.05,d.y));
    k+=vec3(1.,.72,.38)*(pow(max(dot(a,vec3(.72,.55,-.42)),0.),90.)+pow(max(dot(a,vec3(.72,.55,.42)),0.),90.))*5.+(.5+.5*cos(floor(s)*2.4+vec3(0.,2.1,4.2)))*smoothstep(.10,.03,abs(d.y-.13))*smoothstep(.5,.2,abs(fract(s)-.5))*.55; c=mix(c,k,uNight); } return c; }`;
// kind 0: cat's eye vanes, 1: milky with bands, 2: soda-bottle glass with bubbles, 3: china with spots, 4: stars in dark glass, 5: beach ball, 6: a rainbow ribbon,
// 7: an eye, 9: a face, 11: glowing cracks, 13: watermelon, 15: metal, 17: football, 19: a painted joke (jokes.js). Odd ones are solid. The order must stay: marbles.webp and saved choices follow it.
export const LOOKS = [
  [0, '#e8261c', '#ffd23a', '#e6f2ee'], [0, '#1c50d8', '#ffffff', '#d9ecff'], [2, '#2f8f74', '#bff0dc', '#8fd6bd'], [0, '#118a43', '#ffe04a', '#e4f5e2'], [1, '#fff4df', '#d8362a', '#ffffff'],
  [0, '#ff7a12', '#ffffff', '#fff0dd'], [2, '#3c86a8', '#c8f0ff', '#9fd4ea'], [1, '#143f9a', '#f7d64a', '#ffffff'], [0, '#8a2bb8', '#ff9ad0', '#f3e6ff'], [1, '#1b7f5c', '#f5f0dc', '#ffffff'], [0, '#111111', '#ff4a2a', '#f2f2f2'], [2, '#b5651d', '#ffe2a8', '#f0c080'],
  [3, '#f7f1e2', '#d3202e', '#ffffff'], [0, '#12a5b8', '#fff27a', '#dff8fa'], [1, '#e8336d', '#ffe9f0', '#ffffff'], [3, '#1d3fae', '#ffffff', '#ffffff'], [2, '#a01f3c', '#ffc2cf', '#e08a9c'], [0, '#ff4fa0', '#7de0ff', '#fdeaf4'],
  [1, '#f0b21c', '#7a2410', '#ffffff'], [3, '#ffd034', '#17120f', '#ffffff'], [0, '#7ac51e', '#1c50d8', '#eef9dc'], [2, '#5b3fa8', '#dccbff', '#a894e0'], [1, '#22201f', '#f2efe6', '#ffffff'], [3, '#1c8f58', '#ffb52b', '#ffffff'],
  [4, '#5a2be0', '#ff5fd0', '#1a1440'], [6, '#ff2a2a', '#ffd21c', '#fbf6ff'], [5, '#e8261c', '#ffffff', '#1c62d8'], [7, '#2f7fe0', '#fdf8f0', '#ffffff'], [9, '#ffcf1c', '#2b130b', '#ffffff'], [11, '#1c0f0c', '#ff5a12', '#ffffff'], [13, '#1f7a2e', '#7fd05a', '#ffffff'], [15, '#f0a818', '#fff0b0', '#ffffff'],
  [17, '#fbfaf5', '#15130f', '#ffffff'], [4, '#0fa58a', '#b8ff5a', '#0a2430'], [5, '#ff8a12', '#2fae5a', '#ffe14d'], [7, '#3fae3a', '#fff6e8', '#ffffff'], [9, '#ff6fb0', '#4a0f2a', '#ffffff'], [11, '#0e1a30', '#4ad8ff', '#ffffff'], [6, '#12d0c0', '#ff4fa0', '#f6fffd'], [15, '#aeb8c4', '#ffffff', '#ffffff'],
  [19, '#ffcf1c', '#5a1410', '#ffffff', 'laugh'],
  [19, '#e02a1c', '#2f8f3a', '#ffffff', 'angry'],
  [19, '#c4d4f2', '#26365f', '#ffffff', 'sleepy'],
  [19, '#a8683c', '#1a0f0a', '#ffffff', 'mama'],
  [19, '#8a4fe0', '#0b0b10', '#ffffff', 'cool'],
  [19, '#6fcf3a', '#7a1fd0', '#ffffff', 'monster'],
  [19, '#ff8a1f', '#ffffff', '#ffffff', 'crazy'],
  [19, '#c97a24', '#5a2a08', '#ffffff', 'vadai'],
  [19, '#ffd98a', '#ffae12', '#ffffff', 'friedegg'],
  [19, '#c98a4a', '#ff7fb4', '#ffffff', 'doughnut'],
  [19, '#ffa6c2', '#d84f7e', '#ffffff', 'pig'],
  [19, '#fbf9f2', '#1a0f0a', '#ffffff', 'panda'],
  [19, '#f3ecd8', '#1a0f0a', '#ffffff', 'skull'],
  [19, '#7a4a22', '#b98a55', '#ffffff', 'coconut'],
  [19, '#a9b8c6', '#26323f', '#ffffff', 'robot'],
  [19, '#5fbf3f', '#12400e', '#ffffff', 'frog'],
  [19, '#c8102a', '#1d49b0', '#ffffff', 'shield'],
  [19, '#15191b', '#5cf03a', '#ffffff', 'watch'],
  ...HEROES.map(([, k, a, b]) => [19, a, b, '#ffffff', k]),
];
export const NAMES = ['Fire Cat', 'Blue Cat', 'Soda Glass', 'Parrot', 'Candy Cane', 'Orange Bar', 'Goli Soda', 'School Bus', 'Grape Twist', 'Mint Cream', 'Night Rider', 'Honey Drop', 'Ladybird', 'Sea Lemon', 'Pink Milk', 'Blue Polka', 'Rose Milk', 'Bubble Gum', 'Bee Sting', 'Cheetah', 'Lime Jet', 'Jamun', 'Zebra', 'Mango Leaf',
  'Galaxy', 'Rainbow', 'Beach Ball', 'Spooky Eye', 'Happy Face', 'Hot Lava', 'Watermelon', 'Pure Gold', 'Football', 'Aurora', 'Mela Ball', 'Cat Eye', 'Blushing Face', 'Ice Crack', 'Cotton Candy', 'Silver Star',
  'Laughing Laddu', 'Angry Chilli', 'Sleepy Moon', 'Meesai Mama', 'Cool Kathirikai', 'One-Eye Ogre', 'Crazy Eyes', 'Medu Vadai', 'Half Boil', 'Doughnut', 'Piggy', 'Panda', 'Smiling Skull', 'Shocked Coconut', 'Tin Robot', 'Fly Eater', 'Star Shield', 'Alien Watch', ...HEROES.map(h => h[0])];
export function marble([kind, a, b, tint, name]) {
  const solid = kind % 2 === 1;
  const m = new THREE.ShaderMaterial({
    uniforms: { cA: { value: C(a) }, cB: { value: C(b) }, tint: { value: C(tint) }, sun: { value: SUN }, inv: { value: new THREE.Matrix3() }, kind: { value: kind }, hurt: { value: 0 }, uNight: AIR.uNight, tEnv: AIR.tEnv, uEnvOn: AIR.uEnvOn, seed: { value: Math.random() * 9 }, map: { value: name ? joke(name, a) : null } },
    vertexShader: 'varying vec3 n,w; void main(){ n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 n,w; uniform vec3 cA,cB,tint,sun; uniform mat3 inv; uniform float kind,seed,hurt; uniform sampler2D map;
      vec3 h33(vec3 p){ return fract(sin(vec3(dot(p,vec3(12.9,78.2,37.7)),dot(p,vec3(39.3,11.1,83.2)),dot(p,vec3(73.1,52.2,9.1))))*43758.5); }
      float cracks(vec3 p){ vec3 c=floor(p), f=fract(p); float a=9.,b=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z); float d=length(g+h33(c+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return 1.-smoothstep(.0,.07,b-a); }
      float spot(vec3 p){ vec3 c=floor(p), f=fract(p); float a=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z); a=min(a,length(g+.2+.6*h33(c+g)-f)); } return a; }
      ${ENV}
      void main(){ vec3 N=normalize(n), V=normalize(w-cameraPosition), rd=refract(V,N,1./1.5); float c=-dot(rd,N), L=2.*c; vec3 ex=N+rd*L;
        vec3 o=inv*N, d=inv*rd; vec4 acc=vec4(0.); float lit=.62+.5*max(dot(N,sun),0.)+.25*max(dot(ex,-sun),0.);
        if(kind>.5&&kind<1.5){ float t=o.y*2.2+sin(o.x*3.+seed)*.5+sin(o.z*4.+o.y*3.)*.35; float s=smoothstep(.25,.5,abs(fract(t*.6+seed)-.5)*1.6); acc=vec4(mix(cA,cB,s)*(.35+.85*max(dot(N,sun),0.)+.22*(N.y*.5+.5))+mix(cA,cB,s)*mix(cA,cB,s)*.34*smoothstep(-.9,.25,dot(N,sun))*(1.-max(dot(N,sun),0.)),1.); /* light goes some way into milky glass */ }
        else if(kind>4.5&&mod(kind,2.)>.5){ float sh=.35+.85*max(dot(N,sun),0.)+.22*(N.y*.5+.5); vec3 k=cA; float fr=smoothstep(.0,.9,o.z), glowing=0.;
          if(kind<6.){ float t=fract(atan(o.x,o.z)/6.2832*6.+.02), j=mod(floor(atan(o.x,o.z)/6.2832*6.+.02),3.); k=j<.5?cA:j<1.5?cB:tint; k=mix(k,vec3(1.),smoothstep(.93,.95,abs(o.y))); k*=1.-.35*smoothstep(.03,.0,min(t,1.-t)); }
          else if(kind<8.){ float r=acos(clamp(o.z,-1.,1.)), a=atan(o.y,o.x); float vein=smoothstep(.09,.0,abs(sin(a*7.+sin(r*9.+a*3.)*.7))*r*.5)*smoothstep(.7,1.5,r); k=mix(cB,vec3(.85,.12,.1),vein*.75); float ir=smoothstep(.60,.57,r); vec3 iris=cA*(.55+.6*r+.35*abs(sin(a*19.))); iris*=1.-.7*smoothstep(.48,.57,r); k=mix(k,iris,ir); k=mix(k,vec3(.01),smoothstep(.27,.24,r)); k=mix(k,vec3(1.4),smoothstep(.12,.09,length(o.xy-vec2(-.17,.2)))*step(0.,o.z)); }
          else if(kind<10.){ vec2 p=o.xy; float f=step(0.,o.z), eye2=smoothstep(.02,-.02,length((vec2(abs(p.x),p.y)-vec2(.27,.24))/vec2(.8,1.35))-.12), mo=abs(length(p-vec2(0.,.08))-.52), smile=smoothstep(.065,.04,mo)*smoothstep(-.08,-.13,p.y), tongue=smoothstep(.02,-.02,length((p-vec2(.12,-.52))/vec2(1.,1.25))-.11); k=mix(k,vec3(.95,.25,.3),tongue*f); k=mix(k,cB,max(eye2,smile)*f); k=mix(k,vec3(1.,.42,.35),.55*smoothstep(.17,.05,length(vec2(abs(p.x)-.56,p.y+.06)))*f); }
          else if(kind<12.){ float c=cracks(o*2.1+seed*.0+3.); k=mix(cA*(1.+.8*h33(floor(o*2.1+3.)).x),cB,c); glowing=c; }
          else if(kind<14.){ float t=atan(o.x,o.z)/6.2832*9.+sin(o.y*9.)*.11+sin(o.y*23.)*.05; k=mix(cA*.55,cB,smoothstep(.16,.26,abs(fract(t)-.5))); k=mix(k,vec3(.95,.93,.6),smoothstep(.972,.985,o.y)); }
          else if(kind<16.){ vec3 rr=reflect(V,N); k=cA*(.35+.9*env(rr))+cB*.25*pow(max(dot(-V,N),0.),3.); sh=1.; }
          else if(kind>18.){ vec2 q=vec2(o.x,o.y)*.5+.5; vec3 f=texture2D(map,vec2(q.x*.5,q.y)).rgb, bk=texture2D(map,vec2(1.-q.x*.5,q.y)).rgb; k=mix(bk,f,smoothstep(-.03,.03,o.z)); }
          else { const float g=1.618; vec3 q=abs(o), d5=normalize(vec3(0.,1.,g)); float p5=max(max(dot(q,d5.xyz),dot(q,d5.yzx)),dot(q,d5.zxy)); vec3 d6=normalize(vec3(1.)), d7=normalize(vec3(0.,1./g,g)); float p6=max(max(dot(q,d6),dot(q,d7.xyz)),max(dot(q,d7.yzx),dot(q,d7.zxy))); k=mix(cA,cB,smoothstep(.925,.94,p5)); float e6=abs(p5*.93+.015-p6*.945); k=mix(k,cB*2.5,smoothstep(.012,.004,e6)*step(p5,.93)); }
          acc=vec4(k*mix(sh,1.7,glowing),1.); }
        else if(kind>2.5&&kind<3.5){ float s=smoothstep(.40,.36,spot(o*2.3+seed)); acc=vec4(mix(cA,cB,s)*(.35+.85*max(dot(N,sun),0.)+.22*(N.y*.5+.5)),1.); }
        else for(int i=0;i<22;i++){ vec3 q=o+d*L*(float(i)+.5)/22.; float r=length(q.xz), a=atan(q.x,q.z)+q.y*1.9+seed, env2=smoothstep(.98,.6,length(q)), v; vec3 k;
          if(kind>5.5){ float w=q.y*.9+sin(a*1.+seed)*.22, h=fract(length(q.xz)*1.1+w*.5); v=smoothstep(.17,.07,abs(w))*env2*.5; k=clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); k=mix(k,mix(cA,cB,h),.35); }
          else if(kind>3.5){ vec3 g=fract(q*4.2+seed)-.5; float h=fract(sin(dot(floor(q*4.2+seed),vec3(12.9,78.2,37.7)))*43758.), star=smoothstep(.12,.03,length(g))*step(.62,h), neb=smoothstep(.75,.0,abs(q.y+.35*sin(a*.7)*r))*env2; v=max(star*.9,.055+neb*.09); k=mix(mix(tint*.5,mix(cA,cB,smoothstep(.2,.7,r+.25*sin(a*2.))),neb),vec3(2.2),star); }
          else if(kind<.5){ float f=abs(sin(a*1.5)); v=(1.-smoothstep(.0,.30/(r*2.+.35),f))*smoothstep(.78,.62,r)*env2*.55; k=mix(cA,cB,smoothstep(.1,.62,r)*step(0.,sin(a*1.5+1.57)*sin(a*3.))); k=mix(k,cB,.25); }
          else { vec3 g=fract(q*3.1+seed)-.5; float h=fract(sin(dot(floor(q*3.1+seed),vec3(12.9,78.2,37.7)))*43758.); v=smoothstep(.13,.09,length(g))*step(.72,h)*.5+.035; k=mix(cA,cB,step(.1,v)); }
          acc.rgb+=(1.-acc.a)*v*k*lit; acc.a+=(1.-acc.a)*v; }
        vec3 back=env(normalize(refract(rd,-normalize(ex),1.5)+rd*.001))*(kind>3.5&&kind<4.5?tint*.35:tint*.92); vec3 col=mix(back,acc.rgb,0.)*(1.-acc.a)+acc.rgb;
        float F=.04+.96*pow(1.-max(dot(-V,N),0.),5.); vec3 r=reflect(V,N); col=mix(col,env(r),F*.8); float sp=max(dot(r,sun),0.); col+=vec3(1.,.95,.85)*(pow(sp,900.)*9.+pow(sp,60.)*.22);
        if(hurt>0.){ float k=cracks((inv*N)*1.7+seed)*smoothstep(1.05-hurt,1.25-hurt,h33(floor((inv*N)*1.3+5.)).x+.25); col=mix(col,vec3(.97,.98,1.)*(.55+.5*max(dot(N,sun),0.)),k*.85); }
        col*=mix(.55,1.,smoothstep(-1.,-.2,N.y))*mix(vec3(1.),vec3(.80,.72,.66),uNight); gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(geo, m); o.castShadow = true; const M = new THREE.Matrix4();
  o.onBeforeRender = () => { m.uniforms.inv.value.setFromMatrix4(M.extractRotation(o.matrixWorld).transpose()); m.uniformsNeedUpdate = true; };
  // light that the glass throws into its own shadow
  const g = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glow(), color: C(solid ? '#000' : a).lerp(C('#ffcf8a'), solid ? 0 : .6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  g.visible = !solid; o.userData.glow = g; return o;
}
const glowGeo = new THREE.PlaneGeometry(R * 2.4, R * 1.5).rotateX(-Math.PI / 2).rotateY(-Math.atan2(SUN.z, SUN.x)); let tex;
function glow() { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex = new THREE.CanvasTexture(c); }
