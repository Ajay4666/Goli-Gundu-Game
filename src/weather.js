// Wind, flying sand and leaves, clouds, rain, thunder, water in the holes, and what comes after: a rainbow.
// Which weather it is stands in the match (rules.js), so that everybody in a room has the same. Here it is only made visible.
// Everything moves on the graphics card; what is not needed is not drawn at all.
import * as THREE from 'three';
import { height } from './physics.js';
import { clamp, damp, smooth, lerp } from './util.js';
import { AIR, PARS } from './wind.js';
import { SUN } from './marble.js';
import { dry } from './night.js';
const DARK = new THREE.Color(.05, .055, .10), rnd = (a, b) => a + Math.random() * (b - a), END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const HASH = 'float h1(float n){return fract(sin(n*12.9898)*43758.5453);} ';
export function makeWeather(scene, world, sand, { phone = false, calm = false } = {}) {
  const U = { ...AIR, eye: { value: new THREE.Vector3() }, at: { value: new THREE.Vector3() }, drop: { value: new THREE.Vector3() }, blown: { value: new THREE.Vector3() }, dim: { value: 1 }, dev: { value: 0 }, devAt: { value: new THREE.Vector3() }, fly: { value: 0 }, tint: sand.tints.uB, sun: { value: SUN } };
  const DECL = PARS + 'uniform vec3 eye, at, drop, blown, devAt, tint, sun; uniform float dim, dev, fly; ';
  /** n small pictures, each placed by the shader from four random numbers (`s`). `p` is the corner, -1..1. */
  const many = (n, main, frag, o = {}, corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], idx = [0, 1, 2, 0, 2, 3]) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex(idx); g.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o, vertexShader: DECL + HASH + 'attribute vec4 s; varying vec2 p; varying float a; varying vec4 c; void main(){ p=position.xy; a=1.; c=s; vec3 w; ' + main + ' gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: DECL + 'varying vec2 p; varying float a; varying vec4 c; void main(){ ' + frag + END })); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(dry(m)); return m;
  };
  const k = phone ? .6 : 1;
  // each drop is a very thin streak along its way, as the eye sees it; none falls close to the eye, where it would hide the game
  const rain = many(2000 * k | 0, 'vec3 B=vec3(24.,14.,24.), v=normalize(vec3(uWd.x*(.05+uWv*.42),-1.,uWd.y*(.05+uWv*.42))); w=eye+mod(s.xyz*B+drop-eye,B)-B*.5; vec3 e=w-eye; float d=length(e); vec3 sd=normalize(cross(v,e)); w+=sd*p.x*(.0026+d*.001)+v*p.y*(.15+.13*s.w); a=smoothstep(2.4,5.5,d)*smoothstep(13.,8.,d)*(.35+.65*h1(s.w*91.)); c.z=0.; if(uNight>0.) for(int i=0;i<4;i++){ vec3 q=w-uLamp[i].xyz; c.z+=uNight/(1.+.035*dot(q,q)); } if(s.w>uRain*1.02) w=eye-vec3(0.,99.,0.);', 'float x=1.-abs(p.x); gl_FragColor=vec4(vec3(.90,.94,.98)*mix(.35+.65*dim,.22,uNight)+vec3(1.5,1.02,.55)*c.z,a*x*.62*smoothstep(1.,.2,abs(p.y)));');
  // where a drop strikes, a tiny crown jumps up
  const crown = many(320 * k | 0, 'float T=uWt*2.7+s.x*7., n=floor(T), f=fract(T); vec2 r=vec2(h1(n+s.y*431.),h1(n*1.7+s.z*977.))-.5; w=vec3(at.x+r.x*19.,.035,at.z+r.y*19.); vec3 e=w-eye; vec3 sd=normalize(vec3(-e.z,0.,e.x)); w+=sd*p.x*(.02+.035*f)+vec3(0.,(p.y+1.)*(.022+.05*f*(1.6-f)),0.); a=(1.-f)*step(s.w,uRain); c.x=f;', 'float r=length(vec2(p.x,(p.y+1.)*.55)), g=atan(p.x,p.y+1.05), q=smoothstep(.95,.3,r)*smoothstep(.5,.1,abs(fract(g*1.6+.5)-.5)*(.6+r*1.6))*step(.12,r); gl_FragColor=vec4(vec3(.88,.92,.96)*(.5+.5*dim),q*a*.42);');
  // grains of sand jumping along just above the ground, as they do in a strong wind
  const grit = many(520 * k | 0, 'vec3 B=vec3(26.,1.,26.); vec3 g=mod(s.xyz*B+blown*(.75+.5*s.w)-at,B)-B*.5; float hop=abs(sin(uWp*2.3*(.6+s.w)+s.x*40.)); w=vec3(at.x+g.x,.03+hop*(.06+.55*s.y*s.y*s.y),at.z+g.z); vec3 d=vec3(uWd.x,0.,uWd.y); w+=d*p.x*(.05+.12*uSnd)+vec3(0.,p.y*(.006+.006*s.z),0.); a=smoothstep(13.,9.,length(g.xz))*(1.-.5*hop);', 'gl_FragColor=vec4(tint*(1.05*dim),a*uSnd*.75*(1.-p.x*p.x));');
  const haze = many(phone ? 9 : 15, 'vec3 B=vec3(44.,1.,44.); vec3 g=mod(s.xyz*B+blown*.62-at,B)-B*.5; w=vec3(at.x+g.x,.7+s.y*.9,at.z+g.z); vec3 e=normalize(w-eye), r=normalize(vec3(-e.z,0.,e.x)); float z=2.6+s.w*2.8; a=smoothstep(22.,14.,length(g.xz))*smoothstep(3.,8.,length(w-eye)); w+=r*p.x*z*1.7+vec3(0.,p.y*z*.42,0.);', 'float r=length(p*vec2(1.,1.1)+vec2(.18*sin(p.y*4.+c.x*9.),.12*sin(p.x*5.+c.y*9.))); gl_FragColor=vec4(tint*dim,a*uSnd*.2*smoothstep(1.,.1,r));');
  // leaves torn off by a gust
  const leaf = many(phone ? 22 : 38, 'vec3 B=vec3(34.,7.,34.); vec3 g=mod(s.xyz*B+blown*(.5+.3*s.w)-at,B)-B*.5; w=vec3(at.x+g.x,.12+(g.y+3.5)*.75*fly+.5*fly*sin(uWp*1.3+s.x*30.),at.z+g.z); float A=uWp*(1.5+3.*s.w)+s.x*20., E=uWp*2.1*(.5+s.z)+s.y*20.; vec3 X=vec3(cos(A),sin(A)*.6,sin(A)), Y=vec3(-sin(A)*cos(E),sin(E),cos(A)*cos(E)); w+=(X*p.x*.13+Y*p.y*.06)*smoothstep(.0,.25,fly)*smoothstep(1.2,2.5,length(w-eye));', 'if(length(vec2(p.x*p.x,p.y))>.86*(1.-.35*abs(p.x))) discard; vec3 l=mix(mix(vec3(.42,.24,.07),vec3(.62,.42,.10),c.x),vec3(.20,.32,.07),step(.62,c.y)); gl_FragColor=vec4(l*(.8+.3*p.y)*dim,1.);', { transparent: false, depthWrite: true });
  // a small whirl of dust that wanders past on a hot day
  const devil = many(phone ? 170 : 300, 'float H=fract(s.y+uWt*.11*(.6+s.w)), A=s.x*6.283+uWt*(8.-4.5*H), R=(.25+H*1.7+.3*s.z)*(1.+.12*sin(uWt*2.+H*6.)); w=devAt+vec3(cos(A)*R+.5*sin(uWt*.9+H*3.)*H,H*6.5,sin(A)*R+.4*cos(uWt*.7+H*3.)*H); vec3 e=w-eye, r=normalize(vec3(-e.z,0.,e.x)); float z=(.16+.5*H)*(.6+s.z); w+=r*p.x*z*1.5+vec3(0.,p.y*z,0.); a=(1.-H)*smoothstep(0.,.08,H);', 'gl_FragColor=vec4(tint*.92*dim,a*dev*.2*smoothstep(1.,.0,length(p)));');
  // butterflies when the air is still: only out by the trees and houses, 36 to 48 from the middle, never over the court (its corner lies at 31)
  const wings = many(9, 'float T=uWt*(.35+.2*s.w)+s.x*50., G=s.x*6.283, D=39.+s.z*6.; w=vec3(cos(G)*D+1.6*sin(T)+.8*sin(T*2.7),1.2+1.4*s.y+.4*sin(T*3.1)+.12*sin(uWt*9.+s.x*9.),sin(G)*D+1.6*cos(T*.8)); float y=T*1.3+sin(T*2.), F=.15+1.15*abs(sin(uWt*(8.+3.*s.w)+s.y*9.)); vec3 X=vec3(cos(y),0.,sin(y)), Z=vec3(-sin(y),0.,cos(y)); w+=(X*abs(p.x)*cos(F)*sign(p.x)+vec3(0.,1.,0.)*abs(p.x)*sin(F)+Z*p.y)*.2;', 'float x=abs(p.x), e=p.y>0.?.95:.72; float r=length(vec2(x-.45,(abs(p.y)-.38)*1.15)); if(r>.5*e) discard; vec3 b=c.w<.4?vec3(1.,.62,.08):c.w<.7?vec3(.95,.92,.80):vec3(.16,.42,.85); gl_FragColor=vec4(mix(b,vec3(.07,.05,.04),smoothstep(.34,.44,r/e))*dim,1.);', { transparent: false, depthWrite: true }, [-1, -1, 0, 0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, -1, 1, 0], [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4]);
  // specks of dust that glitter in the sun by day; at night moths round the lamps and fireflies out among the trees
  const mote = many(phone ? 60 : 130, 'vec3 B=vec3(22.,5.5,22.); vec3 g=mod(s.xyz*B+vec3(uWd.x*uWp*.5,.25*sin(uWt*.3+s.w*40.),uWd.y*uWp*.5)-vec3(at.x,0.,at.z),B)-vec3(B.x*.5,0.,B.z*.5); w=vec3(at.x,.25,at.z)+g+.18*vec3(sin(uWt*.7+s.x*40.),cos(uWt*.5+s.y*40.),sin(uWt*.6+s.z*40.)); vec3 e=w-eye; float d=length(e); vec3 r=normalize(vec3(-e.z,0.,e.x)); float z=.011+.013*s.w; w+=r*p.x*z+cross(r,e/d)*p.y*z; a=smoothstep(1.6,3.5,d)*smoothstep(15.,8.,d)*(.35+.65*abs(sin(uWt*(.6+s.w)+s.x*50.)))*(.35+1.3*pow(max(dot(e/d,sun),0.),2.));', 'gl_FragColor=vec4(vec3(1.35,1.12,.78),a*.55*smoothstep(1.,.15,length(p)));');
  const night = many(phone ? 34 : 64, 'float T=uWt*(.6+s.y)+s.x*60., z=.05; if(s.w<.42){ int i=int(s.x*3.999); w=uLamp[i].xyz+vec3(sin(T*3.1)+.5*sin(T*7.3),.7*sin(T*2.3+s.z*9.)-.25,cos(T*2.7+s.z*5.)+.4*cos(T*6.1))*(.35+1.1*s.z); c.x=0.; a=.8; z=.035+.02*sin(uWt*40.+s.y*9.); } else { float G=s.x*6.283, D=21.+s.z*20.; w=vec3(cos(G)*D+2.*sin(T*.4),1.+2.6*s.y+.7*sin(T*.7),sin(G)*D+2.*cos(T*.33)); a=smoothstep(.15,.9,sin(T*1.1)); c.x=1.; z=.13; } vec3 e=w-eye, r=normalize(vec3(-e.z,0.,e.x)); w+=r*p.x*z+cross(r,normalize(e))*p.y*z; a*=uNight;', 'float r=length(p); gl_FragColor=vec4(c.x>.5?mix(vec3(.75,1.7,.25),vec3(3.,3.4,1.2),smoothstep(.35,.0,r)):vec3(1.7,1.25,.75),a*(c.x>.5?smoothstep(1.,.0,r)*smoothstep(1.,.0,r):smoothstep(1.,.4,r)));');
  // rain water in the holes
  const pool = { fill: { value: 0 }, hit: { value: new THREE.Vector4(0, 0, 9, 0) } }, wm = new THREE.ShaderMaterial({ uniforms: { ...U, ...pool }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: DECL + 'varying vec3 w; uniform float fill; uniform vec4 hit; ' + HASH + `vec2 ring(vec2 q,float s){ vec2 c=floor(q*s), f=fract(q*s)-.5; float h=h1(c.x*7.1+c.y*3.3+s), T=uWt*1.3+h*9., t=fract(T), o=h1(floor(T)+h*77.); f-=(vec2(o,fract(o*17.))-.5)*.5; float d=length(f)+1e-4; return f/d*sin((d-t*.5)*46.)*smoothstep(.09,0.,abs(d-t*.42))*(1.-t); }
      void main(){ vec2 n=.018*vec2(sin(w.x*9.+uWt*1.7)+sin(w.z*13.-uWt*2.1),cos(w.z*8.+uWt*1.5)+sin(w.x*11.+uWt*1.9))*(.3+uWv*1.6); if(uRain>.02) n+=(ring(w.xz,2.6)+ring(w.xz+.37,3.7))*.32*min(1.,uRain*1.6);
        if(hit.z<3.){ vec2 v=w.xz-hit.xy; float d=length(v)+1e-4; n+=v/d*sin((d-hit.z*1.1)*30.)*exp(-hit.z*1.6)*hit.w*smoothstep(.5,.0,abs(d-hit.z*.9)-.1)*.5; }
        vec3 N=normalize(vec3(n.x,1.,n.y)), V=normalize(eye-w); float F=.05+.95*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); float sp=pow(max(dot(R,sun),0.),220.)*(1.-uCloud);
        F=.16+.84*F; vec3 mud=vec3(.20,.125,.065)*dim; gl_FragColor=vec4(mix(mud,uShine,F)*(1.+clamp((n.x+n.y)*1.5,-.35,.6))+vec3(1.,.93,.8)*sp*2.,(.50+.42*F)*smoothstep(0.,.06,fill)); ` + END });
  let pools = [], bottom = [];
  // drops thrown up by a marble that falls into the water
  const N = 70, spray = { p: new Float32Array(N * 3).fill(-99), v: Array.from({ length: N }, () => [0, 0, 0]), i: 0, live: false }, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(spray.p, 3)); { const o = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfeaf0', size: .055, transparent: true, opacity: .85 })); o.frustumCulled = false; scene.add(o); }
  const now = { wind: .15, cloud: .15, rain: 0, wet: 0, water: 0, gloom: 0, bow: 0 }; let gust = 0, left = 0, long = 1, power = 0, last = 'sun', bolt = rnd(5, 12), flash = 0, late = -1, devT = -1, devNext = rnd(35, 90), devDir = [1, 0], heard = null;
  const want = s => ({ wind: s.wind, cloud: s.cloud, rain: s.rain, wet: s.wet, water: s.water, bow: s.bow ? 1 : 0 });
  return {
    now, get gust() { return gust; },
    /** Another court, or another match: the weather is there at once. */
    settle(s, pits) { Object.assign(now, want(s)); last = s.k === 'wind' ? '' : s.k; if (s.k !== 'wind') left = 0; const a = s.dir; AIR.uWd.value.set(Math.cos(a), Math.sin(a)); this.holes(pits); },
    /** Where rain water can lie: the holes. */
    holes(pits) { for (const o of pools) { scene.remove(o); o.geometry.dispose(); } bottom = pits.map(p => height(p.x, p.z)); pools = pits.map(p => { const o = new THREE.Mesh(new THREE.CircleGeometry((p.r || .66) * .97, 40).rotateX(-Math.PI / 2), wm); o.position.set(p.x, -9, p.z); o.renderOrder = 3; o.visible = false; scene.add(dry(o)); return o; }); },
    onThunder(f) { heard = f; },
    /** A marble falls into the water of a hole. */
    splash(x, z, v) { const y = pools[0]?.position.y ?? 0; pool.hit.value.set(x, z, 0, clamp(.3 + v / 9, .3, 1)); for (let i = 0, n = Math.min(30, 6 + v * 3 | 0); i < n; i++) { const j = spray.i = (spray.i + 1) % N, a = Math.random() * 6.283, q = rnd(.3, .9 + v * .12); spray.p.set([x + Math.cos(a) * .15, y + .02, z + Math.sin(a) * .15], j * 3); spray.v[j] = [Math.cos(a) * q, rnd(1.2, 2.2 + v * .22), Math.sin(a) * q]; } spray.live = true; },
    tick(dt, sky, eye, at, dusk) {
      const w = want(sky); for (const [n, r] of [['cloud', .22], ['rain', .3], ['wet', w.wet > now.wet ? .16 : .06], ['water', .14], ['bow', .3], ['wind', .4]]) now[n] = Math.abs(w[n] - now[n]) < .002 ? w[n] : damp(now[n], w[n], r, dt);
      // the wind: a light air; when the match has its one strong wind, it swells up once and dies down again
      if (sky.k !== last) { last = sky.k; if (last === 'wind' && !calm) { long = left = rnd(9, 13); power = rnd(.75, 1); } }
      if (left > 0) { left -= dt; gust = damp(gust, power * Math.sin(Math.PI * clamp(left / long)) ** .7, 1.6, dt); } else gust = damp(gust, 0, .8, dt);
      const v = clamp(.07 + Math.min(now.wind, .5) * .2 + (calm ? 0 : smooth(.8, 1, now.rain) * .4) + gust); /* a thunderstorm blows evenly */ now.blow = v; const dry = clamp(1 - now.wet * 1.8); now.sand = smooth(.42, .85, v) * dry; // sand starts to fly only above a certain wind, and never when it is wet
      const t = AIR.uWt.value = (AIR.uWt.value + (calm ? 0 : dt)) % 3600, d = AIR.uWd.value; if (!calm) AIR.uWp.value += dt * (.5 + v * 2.6); AIR.uWv.value = v; AIR.uSnd.value = now.sand; AIR.uWet.value = now.wet; AIR.uRain.value = now.rain; AIR.uCloud.value = now.cloud; now.gloom = smooth(.5, 1, now.cloud) * .9;
      const wind = 2 + v * 11; U.blown.value.x += d.x * wind * dt; U.blown.value.z += d.y * wind * dt; const f = 12.5; U.drop.value.x += d.x * (.05 + v * .42) * f * dt; U.drop.value.z += d.y * (.05 + v * .42) * f * dt; U.drop.value.y -= f * dt; U.eye.value.copy(eye); U.at.value.set(at.x, 0, at.z); U.fly.value = damp(U.fly.value, smooth(.38, .8, v) * (1 - now.rain * .7), 1, dt);
      // lightning lights up the clouds once, softly; the thunder comes later
      if (now.rain > .85 && (bolt -= dt) <= 0) { bolt = rnd(11, 26); if (!calm) flash = 1; late = rnd(.9, 3.2); } if (late > 0 && (late -= dt) <= 0) heard?.(); flash = damp(flash, 0, 4.5, dt); if (flash < .01) flash = 0;
      const dim = U.dim.value = (1 - now.gloom * .42) * (1 - dusk * .55) + flash * .3; AIR.uShine.value.setRGB(lerp(.46, .50, now.gloom) * dim, lerp(.64, .55, now.gloom) * dim, lerp(.84, .60, now.gloom) * dim); if (AIR.uNight.value) AIR.uShine.value.lerp(DARK, AIR.uNight.value * .9);
      world.weather(now, flash, AIR.uWp.value * .012);
      // the little whirlwind
      if (devT >= 0) { devT += dt; const o = U.devAt.value; o.x += devDir[0] * dt; o.z += devDir[1] * dt; o.y = height(o.x, o.z); U.dev.value = smooth(0, 2, devT) * (1 - smooth(11, 14, devT)); if (devT > 14) { devT = -1; devNext = rnd(60, 170); } } else if ((devNext -= dt) <= 0) { if (now.wet < .1 && now.cloud < .6 && !dusk && !calm) this.whirl(); else devNext = 20; }
      rain.visible = now.rain > .01; crown.visible = now.rain > .05; grit.visible = haze.visible = now.sand > .01; leaf.visible = U.fly.value > .02; devil.visible = devT >= 0; mote.visible = now.rain < .02 && now.cloud < .7 && !dusk && AIR.uNight.value < .1; night.visible = AIR.uNight.value > .1 && now.rain < .02; wings.visible = AIR.uNight.value < .5 && now.rain < .02 && v < .42 && now.cloud < .6 && dusk < .1;
      pool.fill.value = now.water; pool.hit.value.z += dt; pools.forEach((o, i) => { o.visible = now.water > .01; o.position.y = bottom[i] + .012 + now.water * .4; });
      if (spray.live) { spray.live = false; for (let i = 0; i < N; i++) { const j = i * 3, q = spray.v[i]; if (spray.p[j + 1] < -9) continue; spray.live = true; q[1] -= 9.8 * dt; for (let n = 0; n < 3; n++) spray.p[j + n] += q[n] * dt; if (q[1] < 0 && spray.p[j + 1] < -.35) spray.p[j + 1] = -99; } sg.attributes.position.needsUpdate = true; }
    },
    whirl() { devT = 0; const s = Math.random() < .5 ? -1 : 1; U.devAt.value.set(s * rnd(27, 34), 0, rnd(-30, -12)); devDir = [s * rnd(-.1, .4), rnd(-.9, .9)]; },
    blast(p = 1) { long = left = 7; power = p; },
  };
}
