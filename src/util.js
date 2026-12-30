export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const r = rng(90217), P = new Uint8Array(512);
{ const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const G = [...Array(16)].map((_, i) => [Math.cos(i / 16 * 6.2832), Math.sin(i / 16 * 6.2832)].map(v => Math.round(v * 1e6) / 1e6)) /* rounded: every browser must get the same sand */;
/** Gradient noise in about -1..1; `per` makes it tile. */
export function noise(x, y, per = 256) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, m = n => ((n % per) + per) % per;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (i, j, dx, dy) => { const q = G[P[P[m(X + i) & 255] + (m(Y + j) & 255)] & 15]; return q[0] * dx + q[1] * dy; };
  return 1.5 * lerp(lerp(g(0, 0, fx, fy), g(1, 0, fx - 1, fy), u), lerp(g(0, 1, fx, fy - 1), g(1, 1, fx - 1, fy - 1), u), v);
}
export function fbm(x, y, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; }
export const ridge = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y)); s += a * n * n; x = x * 2.1 + 5; y = y * 2.1 + 3; a *= .5; } return s; };

/** Things nobody sees need no places worked out. */
export const sleepy = o => { const f = o.updateMatrixWorld; o.updateMatrixWorld = function (force) { if (this.visible) f.call(this, force); }; return o; };
