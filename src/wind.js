// The wind and the wetness of the moment, shared by everything that is drawn: plants, sand, sky, rain.
import * as THREE from 'three';
const u = value => ({ value });
/** dir: where the wind blows to; wind 0..1; way: how far the air has moved; time; sand: how much sand is flying; wet 0..1; rain 0..1; cloud 0..1; shine: what a wet surface mirrors; night 0..1; lamp: where the four street lamps shine. */
export const AIR = { uWd: u(new THREE.Vector2(1, 0)), uWv: u(.15), uWp: u(0), uWt: u(0), uSnd: u(0), uWet: u(0), uRain: u(0), uCloud: u(.15), uShine: u(new THREE.Color('#9fc0dc')), uNight: u(0), tEnv: u(null), uEnvOn: u(0), uLamp: u([0, 1, 2, 3].map(() => new THREE.Vector4(0, 9, 0, 1))) };
export const PARS = 'uniform vec2 uWd; uniform float uWv, uWp, uWt, uSnd, uWet, uRain, uCloud, uNight; uniform vec3 uShine; uniform vec4 uLamp[4];\n';
/** How each kind of plant gives way. 1: grass, held at the ground. 2: leaves of a tree or a bush. 3: a palm crown, held in the middle. 4: cloth or paper, held at the top. */
const HOLD = { 1: 'q.y*q.y*.62', 2: '.22+.5*smoothstep(3.,20.,w.y)', 3: 'min(1.6,dot(q.xz,q.xz)/46.)', 4: '.3' };
/** Bends the plant: goes into the vertex shader of any material of three.js. */
export function bend(s, kind) {
  Object.assign(s.uniforms, AIR);
  s.vertexShader = PARS + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec3 q=transformed; vec4 w4=vec4(q,1.);
    #ifdef USE_INSTANCING
      w4=instanceMatrix*w4;
    #endif
    vec3 w=(modelMatrix*w4).xyz; float k=${HOLD[kind]}, gust=.62+.38*sin(dot(w.xz,uWd)*.13-uWp*1.1)+.2*sin(dot(w.xz,vec2(.41,.29))+uWt*1.7), a=uWv*max(0.,gust);
    vec3 o=vec3(uWd.x,-.22*a,uWd.y)*a*k*${kind === 3 ? '1.5' : '1.25'}+vec3(sin(uWt*4.7+w.x*1.9+w.y*1.3),.8*sin(uWt*5.9+w.z*2.1+w.x),cos(uWt*5.2+w.z*1.7+w.y))*k*(.025+.13*a);
    mvPosition.xyz+=(viewMatrix*vec4(o,0.)).xyz; gl_Position=projectionMatrix*mvPosition; }`);
}
/** Where the game is played, from the throwing line to the hole and some way round, no tree, house or cloud throws a shadow: 0 there, 1 far from it. */
export const LANE = 'float lane(vec2 p){ return smoothstep(8.,12.,length(vec2(p.x,p.y-clamp(p.y,-9.,14.)))); }';
