// Things that both the beach and the school use: painted signs, posts, cloth and lamps.
export const FONT = "'Baloo Thambi 2','Noto Sans Tamil',sans-serif";
export function props({ THREE, std, mesh, box, canvas, height, rnd }) {
  const cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
  /** A flat picture that shows the texture nx by ny times. */
  const tiled = (w, h, nx = 1, ny = 1) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * nx, u.getY(i) * ny); return g; };
  /** A painted board: lines are [text, size, colour]. */
  const board = (w, h, bg, lines, px = 48) => canvas(Math.round(w * px), Math.round(h * px), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = H * .03; c.strokeRect(H * .06, H * .06, W - H * .12, H - H * .12); c.textAlign = 'center'; c.textBaseline = 'middle';
    const all = lines.reduce((n, l) => n + l[1], 0); let y = H / 2 - all * H / 2; for (const [t, s, k] of lines) { let f = s * H * .82; c.font = `800 ${f}px ${FONT}`; const m = c.measureText(t).width; if (m > W * .9) c.font = `800 ${f *= W * .9 / m}px ${FONT}`; c.fillStyle = k; c.fillText(t, W / 2, y + s * H / 2 + f * .06); y += s * H; }
  });
  const sign = (w, h, bg, lines, x, y, z) => { const g = new THREE.Group(); g.add(mesh(box(w + .25, h + .25, .18), std('#5b3a22'), 0, 0, -.1), mesh(new THREE.PlaneGeometry(w, h), std('#fff', { map: board(w, h, bg, lines) }), 0, 0, .012)); g.position.set(x, y, z); return g; };
  const at = (o, x, z, ry = 0, dy = 0) => { o.position.set(x, height(x, z) + dy, z); o.rotation.y = ry; return o; };
  /** A pole between two points. */
  const rod = (a, b, r, m, n = 7) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), o = mesh(cyl(r, r, d.length(), n), m); o.position.copy(p).add(q).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
  /** Cloth in coloured slices round a pole. */
  const parasol = (x, z, a, b, r = 3.4, h = 6.4) => { const g = new THREE.Group(), n = 12, pos = [], col = [], A = new THREE.Color(a), B = new THREE.Color(b); for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832, k = i % 2 ? A : B, m = (t, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; const tri = (...v) => { for (const e of v) { pos.push(...e); col.push(k.r, k.g, k.b); } }; tri([0, 1.7, 0], m(q, 0), m(p, 0)); tri(m(p, 0), m(q, 0), m(p, -.5)); tri(m(q, 0), m(q, -.5), m(p, -.5)); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.computeVertexNormals(); const top = mesh(s, std('#fff', { vertexColors: true, side: THREE.DoubleSide }), 0, h - 1.2), tilt = new THREE.Group(); tilt.add(top, mesh(cyl(.08, .1, h + .6, 8), std('#e9e2d2'), 0, h / 2)); tilt.rotation.z = rnd(-.09, .09); g.add(tilt); return at(g, x, z); };
  const bench = (x, z, ry, k = '#8a5a34') => { const g = new THREE.Group(), m = std(k), leg = std('#5d5f63'); for (let i = 0; i < 3; i++) g.add(mesh(box(4.4, .12, .36), m, 0, 1.35, i * .42 - .42)); for (let i = 0; i < 2; i++) g.add(mesh(box(4.4, .4, .1), m, 0, 2 + i * .55, -.72)); for (const s of [-1.8, 1.8]) g.add(mesh(box(.16, 1.3, 1.2), leg, s, .65, 0), mesh(box(.14, 1.7, .12), leg, s, 2.05, -.8)); return at(g, x, z, ry); };
  return { cyl, tiled, board, sign, at, rod, parasol, bench };
}
