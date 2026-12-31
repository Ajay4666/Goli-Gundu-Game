// The light of the real surroundings: sky, trees, houses and lamps are drawn into a small cube of pictures with their full range of light (HDR).
// Glass, wet walls, painted metal and skin mirror it. It is drawn anew only when the place or its light has changed, one side in every second picture.
import * as THREE from 'three';
import { AIR } from './wind.js';
import { CUT } from './world.js';
/** The ground is on layer DRY (it is not in the wet mirror), but it belongs into this picture: it stands on this layer too. */
export const ROUND = 2;
// Skin, cloth, hands and everything else of the finer material takes part of its light from this cube. (three.js has its own way for that, but it made the start of the game three seconds longer.)
THREE.MeshStandardMaterial.prototype.onBeforeCompile = s => { s.uniforms.tEnv = AIR.tEnv; s.uniforms.uEnvOn = AIR.uEnvOn; };
THREE.ShaderChunk.lights_physical_pars_fragment = 'uniform samplerCube tEnv; uniform float uEnvOn;\n' + THREE.ShaderChunk.lights_physical_pars_fragment;
THREE.ShaderChunk.lights_fragment_end += `
#ifdef STANDARD
  if ( uEnvOn > .5 ) { float er = material.roughness, ef = pow( 1. - clamp( dot( normal, geometryViewDir ), 0., 1. ), 5. ); vec3 ed = ( vec4( reflect( - geometryViewDir, normal ), 0. ) * viewMatrix ).xyz, en = ( vec4( normal, 0. ) * viewMatrix ).xyz, es = material.specularColor;
    reflectedLight.indirectSpecular += min( textureLod( tEnv, ed, er * 7.5 ).rgb, vec3( 6. ) ) * ( es + ( max( vec3( 1. - er ), es ) - es ) * ef ) * .8; reflectedLight.indirectDiffuse += min( textureLod( tEnv, en, 6.5 ).rgb, vec3( 3. ) ) * material.diffuseColor * .22; }
#endif`;
export function makeEnv(gl, scene, world, phone, hidden) {
  if (!gl.extensions.has('EXT_color_buffer_float') && !gl.extensions.has('EXT_color_buffer_half_float')) return { tick() {}, now() {} };
  const N = phone ? 128 : 256, cubes = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(N, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), eye = new THREE.CubeCamera(.6, 700, cubes[0]);
  eye.coordinateSystem = gl.coordinateSystem; eye.updateCoordinateSystem(); eye.position.set(0, 1.5, 1); eye.layers.enable(ROUND); eye.updateMatrixWorld(true);
  let use = 0, side = -1, key = '', want = '', still = 0, skip = 0;
  const face = i => {
    const to = cubes[1 - use], off = hidden().filter(o => o?.visible), sh = gl.shadowMap.needsUpdate, cut = CUT.value.w, mir = AIR.uMir?.value; for (const o of off) o.visible = false; gl.shadowMap.needsUpdate = false; CUT.value.w = 0; if (mir) AIR.uMir.value = 0;
    to.texture.generateMipmaps = i === 5; gl.setRenderTarget(to, i); gl.render(scene, eye.children[i]); gl.setRenderTarget(null); for (const o of off) o.visible = true; gl.shadowMap.needsUpdate = sh; CUT.value.w = cut; if (mir) AIR.uMir.value = mir;
  }, done = () => { use = 1 - use; AIR.tEnv.value = cubes[use].texture; AIR.uEnvOn.value = 1; };
  return {
    /** All sides at once: only while a place is being opened. */
    now() { key = want = world.key; side = -1; for (let i = 0; i < 6; i++) face(i); done(); },
    tick() {
      if (side < 0) { const k = world.key; if (k === key) return; if (k !== want) { want = k; still = 0; } else if (++still > 20) { key = k; side = 0; still = 0; } return; }
      if (skip = !skip) return; if (side < 6) face(side++); else { side = -1; done(); }
    },
  };
}
