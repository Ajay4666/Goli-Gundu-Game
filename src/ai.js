// Computer players: try many shots in the simulation, keep the best, then let the hand shake a little.
import { simulate, inPit, vmax, ROLL, THROW } from './physics.js';
export const SKILL = [{ a: .13, p: .24, n: .35 }, { a: .07, p: .14, n: .6 }, { a: .03, p: .07, n: 1 }];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const ang = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));

/** `ms`: stop after this time with the best shot so far (on the server many matches wait for their turn). Without it all shots are tried. */
export function think(game, skill, ms = 0) {
  const s = SKILL[skill], { balls, me } = game, hole = game.kind !== 'pits', from = balls[me], tries = []; let best = { v: -1e9, a: 0, p: .7, e: 0 };
  if (game.flee?.length) { // get away from the bomb or the zombies
    const o = balls[game.flee[0]]; for (let i = 0; i < 14; i++) for (const p of [.25, .42]) tries.push([i / 14 * 6.2832, p]); if (game.flee.length < 2) for (const k of [-.03, 0, .03]) tries.push([ang(from, o) + k, .9]);
  } else if (hole && game.lob) { // the opening throw
    const a = ang(from, game.pit); for (const o of [-.04, -.02, 0, .02, .04]) for (let p = .6; p < 1; p += .03) tries.push([a + o, p]);
  } else if (hole && game.stage === 'hit' && game.duel.length) { // face to face inside the hole
    for (const i of game.duel) for (const o of [-.3, -.12, 0, .12, .3]) for (const p of [.3, .45, .6, .8, 1]) tries.push([ang(from, balls[i]) + o, p]);
  } else if (game.stage === 'hit') {
    const far = i => (i === game.prize ? .6 : 1) * Math.hypot(balls[i].x - from.x, balls[i].z - from.z), close = [...game.foes].sort((i, j) => far(i) - far(j)), weak = [...game.foes].sort((i, j) => game.life[i] - game.life[j] || far(i) - far(j)), them = [...new Set([...close.slice(0, 3), ...weak.slice(0, 2)])].map(i => balls[i]); /* not all of twenty: that would take seconds */ for (const b of them) for (const o of [-.05, -.025, 0, .025, .05]) for (const p of [.5, .7, .85, 1]) tries.push([ang(from, b) + o, p]);
    for (const b of them) for (const p of [.55, .65, .75, .85, .95]) for (const e of [.25, .5]) tries.push([ang(from, b), p, e]); // over the top
  } else {
    const pit = game.pit, a = ang(from, pit), d = Math.hypot(pit.x - from.x, pit.z - from.z), base = Math.sqrt(2 * (ROLL + .9) * d) / vmax();
    for (const o of [-.1, -.05, -.02, 0, .02, .05, .1]) for (const k of [.8, .9, .97, 1.04, 1.12, 1.25, 1.4]) tries.push([a + o, base * k]);
    for (const i of game.bonus) for (const p of [.3, .5]) tries.push([ang(from, balls[i]), p]);
  }
  const up = game.lob ? THROW : 0;
  const end = ms && performance.now() + ms; if (ms) for (let i = tries.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [tries[i], tries[j]] = [tries[j], tries[i]]; }
  for (const [a, p, e = up] of tries) {
    if (Math.random() > s.n) continue; if (ms && best.v > -1e9 && performance.now() > end) break;
    const pw = Math.min(1, Math.max(.08, p)), r = simulate(balls, me, a, pw, e, game.lob); let v = Math.random() * .2;
    if (game.free) { const b = r.balls[me], d = game.flee.length && Math.min(...game.flee.map(i => Math.hypot(b.x - r.balls[i].x, b.z - r.balls[i].z))); v += game.flee.length ? Math.min(d, 9) - (game.flee.length > 1 || game.sick ? game.flee.some(i => r.hits.has(i)) * 20 : 0) : game.foes.some(i => r.hits.has(i)) ? 20 + Math.min(r.force, 24) * .3 + (r.hits.has(game.prize) ? 8 : 0) : 0; }
    else if (hole && game.stage === 'hit') { const b = r.balls[me]; if (game.duel.length) v += game.duel.some(i => r.hits.has(i) && !inPit(r.balls[i], game.pit)) ? 12 : -8; v += (game.foes.some(i => r.hits.has(i)) ? 20 + Math.min(r.force, 18) * .25 : 0) - Math.hypot(b.x - game.pit.x, b.z - game.pit.z) * .6; }
    else { const b = r.balls[me], pit = game.pit; v += inPit(b, pit) ? 20 : -Math.hypot(b.x - pit.x, b.z - pit.z); if (game.bonus.some(i => r.hits.has(i))) v += 3; }
    if (v > best.v) best = { v, a, p: pw, e };
  }
  return { a: best.a + gauss() * s.a, p: Math.min(1, Math.max(.06, best.p * (1 + gauss() * s.p * (game.lob ? .5 : 1)))), e: best.e };
}
