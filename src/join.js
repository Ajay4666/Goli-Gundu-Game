import * as THREE from 'three';
/** Corners that are the same are kept once. The same result as mergeVertices of three.js, which writes every corner as a text to compare them; here numbers are compared, several times faster. */
export function joined(geo, tol = 1e-4) {
  const names = Object.keys(geo.attributes), A = names.map(k => geo.attributes[k]), sizes = A.map(a => a.itemSize), wide = sizes.reduce((a, b) => a + b, 0), ix = geo.index, n = ix ? ix.count : A[0].count, mul = 10 ** Math.log10(1 / tol), add = tol * .5 * mul;
  let cap = 16; while (cap < n * 2) cap *= 2; const slots = new Int32Array(cap).fill(-1), keys = new Int32Array(n * wide), from = new Int32Array(n), index = new Array(n); let count = 0;
  for (let i = 0; i < n; i++) {
    const at = ix ? ix.array[i] : i, base = count * wide; let o = base, h = 2166136261; for (let j = 0; j < A.length; j++) { const a = A[j].array, s = sizes[j]; for (let k = 0; k < s; k++) { const v = ~~(a[at * s + k] * mul + add); keys[o++] = v; h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; } }
    let s = h & cap - 1; for (;; s = s + 1 & cap - 1) { const e = slots[s]; if (e < 0) { slots[s] = count; from[count] = at; index[i] = count++; break; } let k = 0; const f = e * wide; while (k < wide && keys[f + k] === keys[base + k]) k++; if (k === wide) { index[i] = e; break; } }
  }
  const out = new THREE.BufferGeometry(); A.forEach((a, j) => { const s = sizes[j], v = new a.array.constructor(count * s); for (let i = 0; i < count; i++) for (let k = 0; k < s; k++) v[i * s + k] = a.array[from[i] * s + k]; out.setAttribute(names[j], new THREE.BufferAttribute(v, s, a.normalized)); });
  out.setIndex(index); return out;
}
