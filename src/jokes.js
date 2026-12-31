// The funny marbles: faces and food, painted on a small canvas, the front on its left half and the back on its right one.
import * as THREE from 'three';
import { HERO_FRONT, HERO_BACK } from './heroes.js';
const TAU = Math.PI * 2, INK = '#1a0f0a', made = {};
/** Everything is drawn in a circle of radius 1, y goes down. */
function pen(x) {
  const t = {
    dot(c, X, Y, r, ry = r, turn = 0) { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, r, ry, turn, 0, TAU); x.fill(); return t; },
    ring(c, X, Y, r, w, ry = r) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.ellipse(X, Y, r, ry, 0, 0, TAU); x.stroke(); return t; },
    line(c, w, ...p) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); return t; },
    bow(c, w, a, k, b) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...k, ...b); x.stroke(); return t; },
    shape(c, ...p) { x.fillStyle = c; x.beginPath(); p.forEach(([a, b, m, n], i) => i ? m == null ? x.lineTo(a, b) : x.quadraticCurveTo(a, b, m, n) : x.moveTo(a, b)); x.closePath(); x.fill(); return t; },
    text(c, s, size, X, Y) { x.fillStyle = c; x.font = `800 ${size}px "Baloo Thambi 2",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, X, Y); return t; },
    /** A round eye: white, pupil at (px, py), a light in it. */
    eye(X, Y, r, px = 0, py = 0, p = .55) { return t.dot('#fff', X, Y, r).ring(INK, X, Y, r, .035).dot(INK, X + px * r, Y + py * r, r * p).dot('#fff', X + px * r - r * .16, Y + py * r - r * .2, r * .17); },
    pair(f) { for (const e of [-1, 1]) f(e); return t; },
  };
  return t;
}
const spots = (t, c, n, r, k = 1) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + 1, d = Math.sqrt((i + .5) / n) * .95; t.dot(c, Math.cos(a) * d, Math.sin(a) * d, r * (.7 + i % 3 * .3), r * k * (.7 + i % 2 * .4), a); } };
const SPRINKLE = ['#ffffff', '#ffd834', '#3fa4f0', '#4fc94a', '#8a4fe0'];
const FRONT = {
  laugh(t) { t.pair(e => t.bow(INK, .09, [e * .56, -.14], [e * .34, -.42], [e * .14, -.12]).shape('#4fb8ff', [e * .6, -.1], [e * .98, .3, e * .72, .42], [e * .5, .42, e * .6, -.1])).shape('#5a1410', [-.5, .1], [0, .2, .5, .1], [.42, .72, 0, .72], [-.42, .72, -.5, .1]).shape('#fff', [-.44, .13], [0, .21, .44, .13], [.4, .3], [0, .33, -.4, .3]).dot('#ff5a6e', 0, .6, .2, .1); },
  angry(t) { t.pair(e => t.eye(e * .3, -.04, .19, -e * .15, .1).shape(INK, [e * .08, -.14], [e * .62, -.46], [e * .6, -.28], [e * .1, .0]).line('#fff', .05, [e * .7, -.36], [e * .84, -.5]).line('#fff', .05, [e * .66, -.5], [e * .74, -.66])).shape('#fff', [-.42, .34], [0, .24, .42, .34], [.4, .6], [0, .5, -.4, .6]).ring(INK, 0, .44, .001, .001); for (let i = -3; i < 4; i++) t.line(INK, .035, [i * .11, .28], [i * .11, .56]); t.line(INK, .045, [-.42, .44], [.42, .44]).shape('#2f8f3a', [-.12, -.98], [.16, -1, .1, -.7], [-.1, -.72, -.12, -.98]); },
  sleepy(t) { t.pair(e => t.bow('#26365f', .075, [e * .5, -.1], [e * .32, .12], [e * .14, -.1]).dot('#ff9ab8', e * .56, .16, .12, .08)).dot('#26365f', .02, .38, .12, .15).dot('#a8e0ff', .2, .42, .13).ring('#ffffff', .2, .42, .13, .025).text('#26365f', 'z', .34, .46, -.42).text('#26365f', 'z', .24, .62, -.6).dot('#ffffff', .15, .37, .03); },
  mama(t) { t.pair(e => t.eye(e * .27, -.12, .15).bow(INK, .13, [e * .5, -.34], [e * .28, -.5], [e * .08, -.32]).shape(INK, [0, .24], [e * .3, .1, e * .5, .34], [e * .68, .42, e * .72, .12], [e * .9, .54, e * .5, .56], [e * .2, .54, 0, .36])).dot('#c98a5a', 0, .1, .14, .12).dot('#d8232f', 0, -.44, .06).bow('#5a1410', .05, [-.14, .6], [0, .68], [.14, .6]); },
  cool(t) { t.shape('#0b0b10', [-.72, -.3], [.72, -.3], [.7, -.02], [.4, .22, .1, -.02], [-.1, -.02], [-.4, .22, -.7, -.02]).line('#ffffff', .05, [-.56, -.2], [-.4, -.04]).line('#ffffff', .05, [.24, -.2], [.4, -.04]).bow(INK, .08, [-.26, .42], [.12, .66], [.44, .28]).shape('#fff', [.02, .52], [.2, .5], [.16, .72], [.06, .7]).dot('#ffc81e', .11, .6, .05); },
  monster(t) { t.eye(0, -.2, .42, .1, .1, .5).dot('#7a1fd0', .042, -.158, .13).dot(INK, .042, -.158, .08).shape('#3a0f2a', [-.6, .3], [0, .42, .6, .3], [.5, .76, 0, .78], [-.5, .76, -.6, .3]); for (const X of [-.4, -.14, .14, .4]) t.shape('#fff', [X - .1, .34], [X + .1, .34], [X, .54]); t.shape('#fff', [-.32, .68], [-.12, .75], [-.22, .56]).shape('#fff', [.32, .68], [.12, .75], [.22, .56]).bow(INK, .05, [-.4, -.62], [0, -.84], [.4, -.62]); },
  crazy(t) { t.eye(-.3, -.2, .3, .4, .25, .36).eye(.32, -.14, .22, -.45, -.2, .4).shape('#5a1410', [-.44, .22], [0, .34, .44, .22], [.36, .56, 0, .56], [-.36, .56, -.44, .22]).shape('#ff5a7a', [-.02, .4], [.34, .4], [.4, .86, .18, .88], [-.04, .86, -.02, .4]).line('#c22d50', .03, [.17, .44], [.18, .72]).shape('#fff', [-.3, .27], [-.12, .3], [-.14, .42], [-.28, .4]); },
  vadai(t) { spots(t, '#8f4a12', 26, .05); spots(t, '#e8a24a', 17, .035); t.dot('#5a2a08', 0, 0, .27).dot('#2a1204', .02, .02, .22); for (const [X, Y] of [[-.6, -.3], [.5, -.5], [.62, .34], [-.4, .6]]) t.dot('#2f7a2a', X, Y, .1, .035, X * 3).dot(INK, X * .7, Y * 1.1, .035); t.ring('#c97a24', 0, 0, .31, .05); },
  friedegg(t) { t.shape('#fffdf6', [-.7, -.2], [-.8, -.8, -.1, -.68], [.5, -.96, .66, -.3], [1.0, .1, .6, .42], [.4, .9, -.12, .66], [-.8, .8, -.7, -.2]).dot('#f0c25a', .02, -.02, .4).dot('#ffae12', 0, -.04, .36).dot('#fff0b0', -.13, -.18, .09, .06, -.6).dot(INK, -.12, -.0, .04).dot(INK, .12, .0, .04).bow(INK, .035, [-.1, .1], [0, .19], [.1, .1]); for (let i = 0; i < 9; i++) t.dot(INK, Math.cos(i * 2.4) * .58, Math.sin(i * 2.4) * .5, .018); },
  doughnut(t) { t.shape('#ff7fb4', [-.8, 0], [-.86, -.8, 0, -.8], [.86, -.8, .8, 0], [.9, .5, .5, .62], [.3, .9, 0, .68], [-.3, .9, -.5, .64], [-.9, .5, -.8, 0]).dot('#8a4a18', 0, 0, .27).dot('#4a2208', .02, .02, .21); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = .38 + (i % 5) * .085, X = Math.cos(a) * d, Y = Math.sin(a) * d, q = i * 1.7; t.line(SPRINKLE[i % 5], .05, [X, Y], [X + Math.cos(q) * .1, Y + Math.sin(q) * .1]); } },
  pig(t) { t.pair(e => t.eye(e * .36, -.26, .14, -e * .2, .2).shape('#f0709a', [e * .3, -.66], [e * .72, -.96], [e * .7, -.46])).dot('#ff86ac', 0, .16, .38, .27).ring('#d84f7e', 0, .16, .38, .035, .27).pair(e => t.dot('#8a1f48', e * .14, .16, .065, .11)).bow('#8a1f48', .05, [-.24, .54], [0, .7], [.24, .54]); },
  panda(t) { t.pair(e => t.dot(INK, e * .62, -.68, .25).dot(INK, e * .34, -.08, .2, .27, e * .5).dot('#fff', e * .3, -.08, .1).dot(INK, e * .28, -.06, .06).dot('#ffb0c4', e * .56, .3, .1, .07)).dot(INK, 0, .2, .11, .075).bow(INK, .045, [-.18, .36], [-.06, .46], [0, .28]).bow(INK, .045, [.18, .36], [.06, .46], [0, .28]).bow('#4f9e3f', .07, [.1, .42], [.5, .5], [.86, .3]); },
  skull(t) { t.pair(e => t.dot(INK, e * .33, -.12, .23, .25).dot('#ff4a3a', e * .33, -.08, .07)).shape(INK, [0, .12], [-.1, .32], [.1, .32]).shape('#fff', [-.44, .44], [.44, .44], [.38, .74], [-.38, .74]).line(INK, .04, [-.46, .58], [.46, .58]); for (let i = -2; i < 3; i++) t.line(INK, .035, [i * .16, .44], [i * .15, .74]); t.line(INK, .025, [.1, -.92], [.2, -.7], [.08, -.6], [.2, -.44]); },
  coconut(t) { for (let i = 0; i < 46; i++) { const a = i * 2.4, d = .3 + (i % 9) * .085, X = Math.cos(a) * d, Y = Math.sin(a) * d; t.line(i % 2 ? '#b98a55' : '#3a1f0c', .025, [X, Y], [X * 1.16 + .03, Y * 1.16 - .05]); } t.pair(e => t.dot('#2a1204', e * .28, -.2, .15, .17).dot('#fff', e * .28, -.2, .1).dot(INK, e * .28, -.19, .05)).dot('#2a1204', 0, .32, .17, .24).dot('#ff5a6e', 0, .44, .1, .08); },
  robot(t) { t.pair(e => t.dot('#26323f', e * .34, -.16, .23).ring('#dfe8f0', e * .34, -.16, .23, .05).dot(e > 0 ? '#4fe0ff' : '#ff4a3a', e * .34, -.16, .12).dot('#fff', e * .34 - .04, -.2, .035).dot('#5d6874', e * .84, .1, .06)).shape('#26323f', [-.48, .3], [.48, .3], [.48, .6], [-.48, .6]); for (let i = 0; i < 6; i++) t.shape(i % 2 ? '#ffd034' : '#4fe34a', [-.42 + i * .145, .35], [-.32 + i * .145, .35], [-.32 + i * .145, .55], [-.42 + i * .145, .55]); t.line('#5d6874', .06, [0, -.6], [0, -.9]).dot('#ff4a3a', 0, -.9, .09).line('#5d6874', .03, [-.9, -.5], [.9, -.5]); },
  frog(t) { t.pair(e => t.dot('#2f8f2a', e * .4, -.46, .31).eye(e * .4, -.46, .24, -e * .2, .15, .5).dot('#2c6f24', e * .09, .0, .035).dot('#ffa0a8', e * .62, .22, .11, .07)).bow('#12400e', .075, [-.66, .16], [0, .68], [.66, .16]).shape('#ff4d6e', [.1, .4], [.3, .34], [.36, .76, .24, .8], [.12, .78, .1, .4]).dot(INK, .23, .74, .06).dot('#dff4ff', .17, .68, .05, .03).dot('#dff4ff', .3, .68, .05, .03); },
  ...HERO_FRONT,
  shield(t) {
    t.dot('#c8102a', 0, 0, 1).dot('#eef1f4', 0, 0, .79).dot('#c8102a', 0, 0, .585).dot('#1d49b0', 0, 0, .385); for (const r of [.79, .585, .385]) t.ring('#5a0d18', 0, 0, r, .014);
    for (let r = .42; r < 1; r += .045) t.ring('rgba(255,255,255,.10)', 0, 0, r, .01); // turned metal
    for (const [a, c] of [[-2.2, .30], [.94, .22]]) t.shape(`rgba(255,255,255,${c})`, [0, 0], [Math.cos(a - .2), Math.sin(a - .2)], [Math.cos(a + .2), Math.sin(a + .2)]);
    const star = k => Array.from({ length: 10 }, (_, i) => { const r = (i % 2 ? .143 : .365) * k, a = -Math.PI / 2 + i * Math.PI / 5; return [Math.cos(a) * r, Math.sin(a) * r]; }); t.shape('#0f2c78', ...star(1.05).map(([a, b]) => [a + .012, b + .018])).shape('#ffffff', ...star(1));
  },
  watch(t) {
    t.dot('#15191b', 0, 0, 1).shape('#2b3236', [-.42, -1], [.42, -1], [.42, 1], [-.42, 1]); for (const e of [-1, 1]) t.line('#5cf03a', .05, [e * .3, -1], [e * .3, 1]);
    t.dot('#0b0e0f', 0, 0, .8).dot('#8b979e', 0, 0, .76).dot('#59646b', 0, 0, .67); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; t.dot('#0b0e0f', Math.cos(a) * .715, Math.sin(a) * .715, .075).dot('#5cf03a', Math.cos(a) * .715, Math.sin(a) * .715, .05); }
    t.dot('#0b0e0f', 0, 0, .6).dot('#5cf03a', 0, 0, .55).dot('#a4ff7c', 0, 0, .3); t.pair(e => t.shape('#0b0e0f', [e * .1, 0], [e * .36, -.43], [e * .78, 0, e * .36, .43])).ring('#0b0e0f', 0, 0, .575, .05).bow('rgba(255,255,255,.75)', .04, [-.3, -.4], [0, -.58], [.3, -.4]);
  },
};
const BACK = {
  ...HERO_BACK, shield: FRONT.shield, watch(t) { t.shape('#2b3236', [-.42, -1], [.42, -1], [.42, 1], [-.42, 1]); for (const e of [-1, 1]) t.line('#5cf03a', .05, [e * .3, -1], [e * .3, 1]); for (let i = -3; i < 4; i++) t.dot('#0b0e0f', 0, i * .24, .06); },
  mama(t) { t.dot(INK, 0, -.2, 1, .8); }, vadai: FRONT.vadai, doughnut: FRONT.doughnut, friedegg(t) { spots(t, '#e8b84a', 14, .06); }, coconut(t) { for (let i = 0; i < 60; i++) { const a = i * 2.4, d = (i % 10) * .1; t.line(i % 2 ? '#b98a55' : '#3a1f0c', .025, [Math.cos(a) * d, Math.sin(a) * d], [Math.cos(a) * d * 1.16 + .03, Math.sin(a) * d * 1.16 - .05]); } },
  pig(t) { t.bow('#d84f7e', .07, [-.1, .1], [.3, -.1], [.06, -.2]).bow('#d84f7e', .07, [.06, -.2], [-.2, -.16], [-.04, .02]); }, frog(t) { spots(t, '#2f8f2a', 9, .12); }, monster(t) { spots(t, '#7a1fd0', 11, .1); }, robot(t) { t.shape('#26323f', [-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]).text('#ffd034', '1%', .4, 0, .02); }, sleepy(t) { for (const [X, Y, r] of [[-.4, -.3, .2], [.3, .2, .26], [-.1, .6, .13], [.5, -.5, .1]]) t.dot('#9fb4dc', X, Y, r); }, laugh(t) { t.text(INK, 'ha ha', .42, 0, 0); }, cool(t) { t.line('#0b0b10', .06, [-1, -.2], [1, -.2]); }, panda(t) { t.dot(INK, 0, .5, .3, .24); },
};
export function joke(name, colour) {
  if (made[name]) return made[name]; const N = 256, c = document.createElement('canvas'); c.width = N * 2; c.height = N; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; x.fillStyle = colour; x.fillRect(0, 0, N * 2, N);
  for (const [k, set] of [[0, FRONT], [1, BACK]]) { if (!set[name]) continue; x.save(); x.beginPath(); x.rect(k * N, 0, N, N); x.clip(); x.translate((k + .5) * N, N / 2); x.scale(N / 2, N / 2); set[name](pen(x)); x.restore(); }
  const t = made[name] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
