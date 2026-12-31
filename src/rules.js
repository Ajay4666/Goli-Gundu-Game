// Whose turn it is, what counts and who wins. No graphics here either.
import { R, RING, LINE, PITS, PIT_R, inPit, ball, HOLE, FAR, scatter } from './physics.js';
export const COURSE = [0, 1, 2, 1, 0]; // out to the far pit and back
const POINTS = 10;
/** The points to win that can be chosen: from, to, in steps of. */
export const GOAL = [10, 500, 10], goalOf = v => { const [a, b, s] = GOAL; return Math.min(b, Math.max(a, Math.round((+v || 30) / s) * s)); };
/** Seconds to aim each shot. */
export const SHOT = 15;
/** The steepest throw, in radians: 80 degrees. */
export const STEEP = 1.4;
export const MARBLES = 56, CHARACTERS = 41; // how many designs there are to choose from
export const lineOf = kind => kind === 'hole' ? FAR : LINE;

/** Team play: 0 is the red team, 1 the blue one. Without teams everybody is everybody's rival. */
export const TEAMS = ['Red', 'Blue'], SIZES = [0, 2, 3, 4, 5], ROOM_SIZES = [...SIZES, 10]; // the biggest teams only in rooms
export const foe = (G, a, b) => a !== b && !(G.teams && G.players[a].team === G.players[b].team);
/** The points that count for this player: their own, or those of the whole team. */
export const points = (G, i) => G.teams ? G.players.reduce((n, p) => n + (p.team === G.players[i].team ? p.score : 0), 0) : G.players[i].score;
const side = (G, i) => G.players.map((_, k) => k).filter(k => k === i || (G.teams && !foe(G, k, i)));
/** Everybody with the most points among these players; for teams the whole team. */
function best(G, list) { const top = Math.max(...list.map(i => points(G, i))), w = [...new Set(list.filter(i => points(G, i) === top).flatMap(i => side(G, i)))]; G.winners = w; G.tie = w.some(i => foe(G, i, w[0])); }

/** The order of the opening throw is drawn by lot. In team play red and blue take turns. */
function drawLots(players) {
  const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }, all = mix(players.map((_, i) => i)); if (!players.some(p => p.team != null)) return all;
  const two = mix([0, 1]).map(t => all.filter(i => players[i].team === t)), out = []; for (let i = 0; i < all.length; i++) for (const l of two) if (l[i] != null) out.push(l[i]); return out;
}
// ---------- the weather ----------
/** wind, clouds, rain (all 0..1), for how many shots, and how full the holes get. */
const SKIES = { sun: [.3, .12, 0, 4, 9], wind: [.95, .3, 0, 1, 1], cloud: [.4, .78, 0, 1, 2], drizzle: [.35, .78, .35, 6, 9, .25], rain: [.55, .95, .72, 9, 13, .5], storm: [1, 1, 1, 7, 10, .75], clear: [.25, .32, 0, 3, 5] };
const round = v => Math.round(v * 100) / 100;
export function sky(k, dir, was) { const [wind, cloud, rain, a, b, full = 0] = SKIES[k]; return { k, wind, cloud, rain, full, left: a + (Math.random() * (b - a + 1) | 0), dir: round(dir), wet: rain ? Math.max(.35, was?.wet || 0) : was?.wet || 0, water: was?.water || 0, bow: k === 'clear' && was?.rain > 0 }; }
/** What may happen in a match: one strong wind, or none; one rain, or none. The number is the shot after which it comes, 0: it does not. */
export const WINDY = .4, RAINY = .2;
const omen = () => { const at = p => Math.random() < p ? 4 + (Math.random() * 20 | 0) : 0; return { n: 0, wind: at(WINDY), rain: at(RAINY) }; };
/** Goes on by one shot. Otherwise the sun shines and the air is almost still. */
function weather(G) {
  let s = G.sky; const o = G.omen; if (!s || !o) return; o.n++; const next = k => { s = G.sky = sky(k, s.dir + (Math.random() - .5) * 1.6, s); };
  if (--s.left <= 0 && s.k !== 'sun') { const r = Math.random(); next(s.rain ? 'clear' : s.k === 'cloud' ? (r < .35 ? 'drizzle' : r < .8 ? 'rain' : 'storm') : 'sun'); }
  else if (s.k === 'sun' && o.wind && o.n >= o.wind) { o.wind = 0; next('wind'); } else if (s.k === 'sun' && o.rain && o.n >= o.rain) { o.rain = 0; next('cloud'); }
  if (s.rain) { s.wet = round(Math.min(1, s.wet + s.rain * .5)); s.water = round(Math.min(Math.max(s.full, s.water), s.water + s.rain * .22)); } else { s.wet = round(Math.max(0, s.wet - .05)); s.water = round(Math.max(0, s.water - .03)); }
}
export function newGame(kind, players, goal = 50, map = 'village') {
  const G = { map, teams: players.some(p => p.team != null), kind, players: players.map(p => ({ ...p, score: 0, life: 100, out: false })), balls: [], stones: scatter(kind, map), sky: sky('sun', Math.random() * 6.28), omen: omen(), turn: 0, hits: [], gained: 0, over: false, goal };
  if (kind === 'hole') Object.assign(G, { phase: 'throw', stage: 'throw', duel: [] });
  players.forEach((p, i) => G.balls.push(ball((i - (players.length - 1) / 2) * (players.length > 10 ? .8 : 1.1), lineOf(kind), { id: i, p: i, look: p.look })));
  if (G.teams && kind !== 'hole') { const [a, b] = [0, 1].map(t => players.map((_, i) => i).filter(i => players[i].team === t)); G.line = []; for (let i = 0; i < Math.max(a.length, b.length); i++) for (const l of [a, b]) if (l[i] != null) G.line.push(l[i]); } // red and blue by turns
  if (kind === 'hole') { G.order = drawLots(players); G.queue = [...G.order]; G.turn = G.queue[0]; }
  if (kind === 'ring') {
    const n = [0, 9, 11, 13, 13][players.length] || Math.min(21, 5 + players.length * 2), turn = Math.random() * 6, spots = [[0, 0]]; // one in the middle, then two loose circles
    for (let i = 0; i < 4; i++) spots.push([Math.sin(turn + i * 1.571) * 1, Math.cos(turn + i * 1.571) * 1]);
    for (let i = 0; i < n - 5; i++) { const a = turn + .4 + i / (n - 5) * 6.283; spots.push([Math.sin(a) * 2.05, Math.cos(a) * 2.05]); }
    const used = players.map(p => p.look); let k = 0; spots.slice(0, n).forEach(([x, z], i) => { while (used.includes(k % MARBLES)) k++; G.balls.push(ball(x + (Math.random() - .5) * .14, z + (Math.random() - .5) * .14, { id: 100 + i, p: -1, look: k++ % MARBLES })); });
  }
  G.total = G.balls.filter(b => b.p < 0).length; return G;
}
export const mine = (G, i = G.turn) => G.balls.find(b => b.p === i);
export const target = (G, i = G.turn) => COURSE[Math.min(G.players[i].score, COURSE.length - 1)];
export const left = G => G.balls.filter(b => b.p < 0 && !b.out).length;
/** The view of the game that ai.js expects. */
export const forAI = (G, me = G.turn) => ({ balls: G.balls, me: G.balls.indexOf(mine(G, me)), kind: G.kind, pit: G.kind === 'hole' ? HOLE : PITS[target(G)], stage: G.stage, lob: G.stage === 'throw', duel: (G.duel || []).map(i => G.balls.indexOf(mine(G, i))), foes: G.balls.map((b, i) => i).filter(i => G.balls[i].p >= 0 && foe(G, G.balls[i].p, me)), bonus: G.balls.map((b, i) => i).filter(i => G.balls[i].p >= 0 && foe(G, G.balls[i].p, me) && !G.hits.includes(G.balls[i].p)) });

/** Call after every physics step: marbles that have just crossed the ring. */
export function crossed(G) {
  if (G.balls.some(b => b.dead)) G.balls = G.balls.filter(b => !b.dead);
  if (G.kind !== 'ring') return []; const out = G.balls.filter(b => b.p < 0 && !b.out && Math.hypot(b.x, b.z) > RING);
  for (const b of out) { b.out = true; G.players[G.turn].score++; G.gained++; } return out;
}
export function touched(G, a, b) {
  if (G.kind === 'hole') { const o = a.p === G.turn ? b : b.p === G.turn ? a : null; if (!o || !foe(G, o.p, G.turn) || G.stage !== 'hit' || G.struck != null || (G.duel.length && !G.duel.includes(o.p))) return false; G.struck = o.p; return true; }
  const o = a.p === G.turn ? b : b.p === G.turn ? a : null; if (o && o.p >= 0 && foe(G, o.p, G.turn) && !G.hits.includes(o.p)) { G.hits.push(o.p); if (G.kind === 'pits') { G.struck = o.p; return true; } } return false; }

function place(G, b, x, z) { // nearest free spot
  for (let i = 0; i < 40; i++) { const o = Math.ceil(i / 2) * .5 * (i % 2 ? 1 : -1); if (G.balls.every(q => q === b || Math.hypot(q.x - x - o, q.z - z) > R * 2.3)) { b.x = x + o; b.z = z; break; } } b.vx = b.vz = 0; b.rest = false;
}
// ---------- one hole ----------
const inside = G => G.order.filter(i => !G.players[i].out && inPit(mine(G, i), HOLE));
/** Start of a shot: a marble lying in the hole may attack, any other must reach the hole first. */
function ready(G) {
  const b = mine(G); G.duel = []; if (!inPit(b, HOLE)) { G.stage = 'hole'; return; }
  G.stage = 'hit'; G.duel = inside(G).filter(i => foe(G, i, G.turn)); // others in here too: they must be knocked out first
  b.rest = false;
}
/** The most life one hit can take: a perfect one, right in the middle at FULL speed. */
export const WORST = 20, FULL = 24;
/** Damage from a hit out of the hole: it grows with the speed of the impact, so a shot from far away takes less, and a hit on the side takes less than one in the centre. The first touch of a shot always takes at least 1. */
export function damage(G, a, b, speed, centre = 1) {
  if (G.kind !== 'hole' || G.stage !== 'hit' || (a.p !== G.turn && b.p !== G.turn)) return null;
  const o = a.p === G.turn ? b : a, p = G.players[o.p], d = Math.max(G.met?.includes(o.p) ? 0 : 1, Math.round(WORST * Math.min(1, speed / FULL) ** 1.25 * (.45 + .55 * Math.min(1, centre / .97) ** 2))); if (!d || p.out || !foe(G, o.p, G.turn)) return null; // the own team takes no damage
  const f = file(G, o.p, G.turn); f.life += Math.min(d, p.life); if (!(G.met ||= []).includes(o.p)) { G.met.push(o.p); f.hits++; }
  p.life = Math.max(0, p.life - d); if (!p.life) { p.out = true; o.dead = true; p.grave = [o.x, o.z]; (G.fell ||= []).push(o.p); } return { who: o.p, d, centre, broken: p.out, ball: o };
}
// ---------- who is after whom ----------
const file = (G, victim, who) => { const all = G.players[victim].by ||= {}; return all[who] ||= { hits: 0, life: 0, aims: 0 }; };
/** Call when a shot starts, with its direction: notes whose marble it was meant for, so that a miss counts as well. */
export function aimedAt(G, angle) {
  G.met = []; if (G.kind !== 'hole' || G.stage !== 'hit') return null; const b = mine(G), dx = Math.sin(angle), dz = -Math.cos(angle); let best = null, at = 1e9;
  for (const o of G.balls) { if (o === b || o.p < 0 || !foe(G, o.p, G.turn) || G.players[o.p].out) continue; const x = o.x - b.x, z = o.z - b.z, on = x * dx + z * dz, off = Math.abs(x * dz - z * dx); if (on > 0 && off < R * 2 + on * .06 && on < at) { at = on; best = o.p; } }
  if (best != null) file(G, best, G.turn).aims++; return best;
}
/** Everybody who went for this player's marble, the keenest first: life taken counts most, then hits, then shots aimed at it. */
export function hunters(G, victim) {
  return Object.entries(G.players[victim].by || {}).filter(([i]) => !G.players[i].out).map(([i, f]) => ({ who: +i, ...f, score: f.life + f.hits * 5 + f.aims * 3 })).sort((a, b) => b.score - a.score || (b.who === G.turn) - (a.who === G.turn));
}
export const fromHole = b => Math.hypot(b.x - HOLE.x, b.z - HOLE.z);
/** A fight needs three marbles in play when one breaks; between the last two there is none. The winner's prize: a broken marble comes back with BACK life and shoots at once, any other gets BONUS life. */
export const FIGHTERS = 3, BACK = 25, BONUS = 15;
function ended(G) {
  const P = G.players, alive = P.map((p, i) => i).filter(i => !P[i].out), last = !alive.some(i => foe(G, i, alive[0])); // one player, or one team, is left
  if (!last) return false; G.over = true; G.winners = side(G, alive[0]); return true; // who is out watches the others until then
}
/** After the fight, or when there was none (win: null). Returns who came back and who got more life. */
export function verdict(G, win) {
  const ev = { win, back: null, up: null }; if (G.pend == null) return ev; G.pend = null; const p = G.players[win];
  if (p?.out) {
    const b = ball(...p.grave, { id: win, p: win, look: p.look }); G.balls.push(b); place(G, b, ...p.grave); p.out = false; p.life = BACK; p.by = {}; ev.back = win;
    (G.resume ||= []).push({ turn: G.turn, stage: G.stage }); G.turn = win; ready(G);
  } else if (p) { p.life = Math.min(100, p.life + BONUS); ev.up = win; }
  ended(G); return ev;
}
/** Nobody has to throw any more: the nearest to the hole begins. */
function opened(G, ev) {
  const both = inside(G), far = i => G.players[i].out ? 1e9 : fromHole(mine(G, i));
  if (both.some(i => foe(G, i, both[0]))) { // two or more rivals straight into the hole: they all throw again
    G.queue = both; ev.rethrow = [...both]; both.forEach((i, k) => place(G, mine(G, i), (k - (both.length - 1) / 2) * 1.1, FAR)); G.turn = both[0]; return ev;
  }
  G.phase = 'play'; G.order.sort((i, j) => far(i) - far(j)); G.turn = G.order[0]; ev.order = true; ready(G); return ev;
}
/** The next player's turn. */
function pass(G) {
  const P = G.players, n = P.length;
  let r; do r = G.resume?.pop(); while (r && (P[r.turn].out || r.turn === G.turn)); // a marble that came back had its shot: now the player who was interrupted goes on
  if (r) { G.turn = r.turn; if (r.stage === 'back' && !inPit(mine(G), HOLE)) { G.stage = 'back'; G.duel = []; } else ready(G); }
  else { do G.turn = G.order[(G.order.indexOf(G.turn) + 1) % n]; while (P[G.turn].out); ready(G); }
}
/** A player who went away is taken out of the match, marble and all. Everybody else goes on; the last one, or the last team, wins. */
export function leave(G, i) {
  const p = G.players[i]; if (!p || p.cut || G.over) return; p.out = p.cut = true; p.life = 0; G.balls = G.balls.filter(b => b.p !== i); G.duel &&= G.duel.filter(q => q !== i); if (G.queue) G.queue = G.queue.filter(q => q !== i);
  if (ended(G)) { if (G.turn === i) G.turn = G.winners[0]; return; } if (G.phase === 'throw') { if (!G.queue.length) opened(G, {}); else if (G.turn === i) G.turn = G.queue[0]; return; }
  if (G.turn === i) { if (G.kind === 'hole') pass(G); else following(G); }
}
/** Ring and three pits: who is next. */
function following(G) { const l = G.line || G.players.map((_, i) => i); do G.turn = l[(l.indexOf(G.turn) + 1) % l.length]; while (G.players[G.turn].out); G.hits = []; }
/** The time is over and nothing was pulled: no shot, the marble stays where it is and the next player goes on. In the opening throw it then counts from the line. */
export function skip(G) {
  const ev = { skipped: true, who: G.turn, sunk: [] }; if (G.over || G.pend != null) return ev; G.struck = null; G.fell = [];
  if (G.kind !== 'hole') following(G); else if (G.phase === 'throw') { G.queue = G.queue.filter(i => i !== G.turn); if (G.queue.length) G.turn = G.queue[0]; else opened(G, ev); } else pass(G);
  return ev;
}
function settleHole(G) {
  const ev = { sunk: [], again: false, who: G.turn, stage: G.stage, struck: G.struck, points: 0 }, P = G.players, b = mine(G), n = P.length;
  const home = inPit(b, HOLE); if (home) ev.sunk.push(G.turn); G.struck = null;
  if (G.phase === 'throw') {
    G.queue = G.queue.filter(i => i !== G.turn); if (G.queue.length) { G.turn = G.queue[0]; return ev; } // the next one in the drawn order
    return opened(G, ev);
  }
  const fight = G.duel.length > 0, still = G.duel.filter(i => !P[i].out && inPit(mine(G, i), HOLE)); ev.fight = fight;
  if (G.stage === 'hole') ev.again = home;
  else if (G.stage === 'hit') { ev.again = ev.struck != null && (!fight || !still.includes(ev.struck)); // in a hole fight the other marble has to leave the hole
    if (ev.again && home) ev.points = POINTS; }
  else { ev.again = home; if (home) ev.points = POINTS; }
  P[G.turn].score += ev.points;
  const fell = G.fell || []; if (fell.length) ev.again = true; // who breaks a marble always shoots again, whatever comes out of the fight
  const won = points(G, G.turn) >= G.goal; G.fell = [];
  const first = fell.filter(i => !P[i].fought); // everybody has one fight in a match: a marble that came back and breaks again is out for good
  if (!won && first.length && P.filter(p => !p.out).length + fell.length >= FIGHTERS) { G.pend = first.at(-1); P[G.pend].fought = true; } // a fight may bring this marble back: whether the match is over is decided after it
  else { if (ended(G)) return ev; if (won) { G.over = true; G.winners = side(G, G.turn); return ev; } }
  if (ev.again && !home) G.stage = 'back'; // hit someone: now return for the points
  else if (!ev.again && still.length) { G.turn = still[0]; ev.reply = true; ready(G); } // missed: the marble in the hole answers
  else if (!ev.again) {
    pass(G);
  } else ready(G);
  return ev;
}

/** When everything has stopped. Returns what happened, and moves the turn on. Every marble stays exactly where it stopped; only a repeated opening throw goes back to the line. */
export function settle(G) { const ev = count(G); if (!G.over) weather(G); return ev; }
function count(G) {
  if (G.kind === 'hole') return settleHole(G);
  const ev = { sunk: [], again: false, who: G.turn }, P = G.players; let again = false;
  if (G.kind === 'ring') {
    G.balls = G.balls.filter(b => !b.out); again = G.gained > 0;
    const rank = (G.teams ? [0, 1].map(t => P.reduce((n, p) => n + (p.team === t ? p.score : 0), 0)) : P.filter(p => !p.cut).map(p => p.score)).sort((a, b) => b - a), rest = left(G); if (!rest || rank[0] > (rank[1] ?? 0) + rest) G.over = true;
  } else {
    if (G.struck != null) again = true;
    for (const b of G.balls) {
      const at = PITS.findIndex(p => inPit(b, p) || Math.hypot(b.x - p.x, b.z - p.z) < PIT_R); if (at < 0) continue;
      if (at === target(G, b.p) && !G.over) { P[b.p].score++; ev.sunk.push(b.p); if (b.p === G.turn) { again = true; G.hits = []; } if (P[b.p].score >= COURSE.length) { G.over = true; G.winner = b.p; continue; } }
    }
  }
  if (G.over) { if (G.winner != null) G.winners = side(G, G.winner); else best(G, P.map((_, i) => i).filter(i => !P[i].cut)); }
  ev.again = again; ev.gained = G.gained; ev.struck = G.struck; G.gained = 0; G.struck = null;
  if (!G.over && !again) following(G);
  return ev;
}
