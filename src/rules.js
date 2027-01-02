// Whose turn it is, what counts and who wins. No graphics here either.
import { KING, party, startParty, partyTurn, partyLeft, afterBoss, gift, newBoxes } from './party.js';
import { R, big, LINE, PITS, PIT_R, inPit, ball, HOLE, HOME, FAR, scatter, setHole, otherPlace } from './physics.js';
export const COURSE = [0, 1, 2, 1, 0]; // out to the far pit and back
const POINTS = 10;
/** The points to win that can be chosen: from, to, in steps of. */
export const GOAL = [10, 500, 10], goalOf = v => { const [a, b, s] = GOAL; return Math.min(b, Math.max(a, Math.round((+v || 30) / s) * s)); };
/** 'last' and 'zone' only: the most life one hit can take can be chosen: from, to, in steps of. 0: automatic: 20, and in 'last' more when many play (hitFor). It is the same for everybody and stays the same for the whole match. */
export const HIT = [10, 50, 5], hitOf = v => { const [a, b, s] = HIT; return +v >= a ? Math.min(b, Math.round(v / s) * s) : 0; }, hitFor = (n, kind) => kind !== 'last' && kind !== 'box' ? WORST : n >= 10 ? 35 : n >= 5 ? 30 : WORST;
/** 'last' only: after so many hits in one turn the next player goes on, so that nobody waits too long. */
export const MOST = 3, capped = G => G.kind === 'last' || G.kind === 'box';
/** Seconds to aim each shot. */
export const SHOT = 15;
/** The steepest throw, in radians: 80 degrees. */
export const STEEP = 1.4;
export const MARBLES = 88, CHARACTERS = 62; // how many designs there are to choose from
export const lineOf = kind => kind === 'pits' ? LINE : FAR;
/** Both have one hole and the same steps: into the hole, hit a marble from there, back into the hole. 'hole': that gives points, and the target wins. 'last': no points, only the last marble that is not broken wins. 'zone': the same, with a safe zone that closes in. 'box': like 'last', with surprise boxes on the ground. 'move': like 'hole', but when the marble of an attack comes out of the hole, the hole jumps to another place, and the points are there. The others (party.js) are played without the hole. */
export const KINDS = ['hole', 'move', 'last', 'zone', 'box', 'bomb', 'zombie', 'king', 'boss'], hurts = k => k === 'last' || k === 'zone' || k === 'box', pointless = k => hurts(k) || party(k), scores = k => k === 'hole' || k === 'move', breaks = G => G.kind !== 'pits';

/** Team play: 0 is the red team, 1 the blue one. Without teams everybody is everybody's rival. */
export const TEAMS = ['Red', 'Blue'], SIZES = [0, 2, 3, 4, 5], ROOM_SIZES = [...SIZES, 10]; // the biggest teams only in rooms
export const foe = (G, a, b) => a !== b && (G.kind !== 'zombie' || !G.players[a].zombie !== !G.players[b].zombie) && !(G.teams && G.players[a].team === G.players[b].team);
/** The points that count for this player: their own, or those of the whole team. */
export const points = (G, i) => G.teams ? G.players.reduce((n, p) => n + (p.team === G.players[i].team ? p.score : 0), 0) : G.players[i].score;
export const side = (G, i) => G.players.map((_, k) => k).filter(k => k === i || (G.teams && !foe(G, k, i)));
/** Everybody with the most points among these players; for teams the whole team. */
function best(G, list) { const top = Math.max(...list.map(i => points(G, i))), w = [...new Set(list.filter(i => points(G, i) === top).flatMap(i => side(G, i)))]; G.winners = w; G.tie = w.some(i => foe(G, i, w[0])); }

/** The order of the opening throw is drawn by lot. In team play red and blue take turns. */
function drawLots(players) {
  const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }, all = mix(players.map((_, i) => i)); if (!players.some(p => p.team != null)) return all;
  return byTurns(mix([0, 1]).map(t => all.filter(i => players[i].team === t)));
}
/** One of the first team, one of the second, and so on. */
function byTurns(two) { const out = []; for (let i = 0; i < Math.max(...two.map(l => l.length)); i++) for (const l of two) if (l[i] != null) out.push(l[i]); return out; }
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
export function newGame(kind, players, goal = 50, map = 'village', hit = 0) {
  if (kind === 'boss') players = players.map(p => ({ ...p, team: p.boss ? 1 : 0 })); // all friends are one team, the giant is the other
  const G = { map, teams: players.some(p => p.team != null), kind, players: players.map(p => ({ ...p, score: 0, life: 100, out: false })), balls: [], stones: scatter(kind, map), sky: sky('sun', Math.random() * 6.28), omen: omen(), turn: 0, hits: [], over: false, goal, worst: hurts(kind) ? hitOf(hit) || hitFor(players.length, kind) : WORST };
  if (breaks(G)) Object.assign(G, { phase: 'throw', stage: 'throw', duel: [] });
  players.forEach((p, i) => G.balls.push(ball((i - (players.length - 1) / 2) * (players.length > 10 ? .8 : 1.1), lineOf(kind), { id: i, p: i, look: p.look })));
  if (G.teams && kind === 'pits') { const [a, b] = [0, 1].map(t => players.map((_, i) => i).filter(i => players[i].team === t)); G.line = []; for (let i = 0; i < Math.max(a.length, b.length); i++) for (const l of [a, b]) if (l[i] != null) G.line.push(l[i]); } // red and blue by turns
  if (breaks(G)) { G.order = drawLots(players); G.queue = [...G.order]; G.turn = G.queue[0]; }
  if (kind === 'move') G.hole = { ...HOME }; if (party(kind)) startParty(G); if (kind === 'box') newBoxes(G, 3);
  return G;
}
export const mine = (G, i = G.turn) => G.balls.find(b => b.p === i);
export const target = (G, i = G.turn) => COURSE[Math.min(G.players[i].score, COURSE.length - 1)];
/** The view of the game that ai.js expects. */
export const forAI = (G, me = G.turn) => ({ balls: G.balls, me: G.balls.indexOf(mine(G, me)), kind: G.kind, pit: breaks(G) ? { ...(G.hole || HOME), r: HOLE.r } : PITS[target(G)], stage: G.stage, life: G.balls.map(b => G.players[b.p]?.life ?? 100), lob: G.stage === 'throw', duel: (G.duel || []).map(i => G.balls.indexOf(mine(G, i))), foes: G.balls.map((b, i) => i).filter(i => G.balls[i].p >= 0 && foe(G, G.balls[i].p, me)), ...(party(G.kind) ? { free: true, sick: G.kind === 'zombie', flee: afraid(G, me).map(i => G.balls.indexOf(mine(G, i))), prize: G.kings ? G.balls.indexOf(mine(G, G.kings[1 - G.players[me].team])) : -1 } : {}), bonus: G.balls.map((b, i) => i).filter(i => G.balls[i].p >= 0 && foe(G, G.balls[i].p, me) && !G.hits.includes(G.balls[i].p)) });

/** Whose marbles this player has to keep away from: the bomb, or the zombies. Empty: attack. */
const afraid = (G, me) => G.bomb ? G.bomb.who === me ? [] : [G.bomb.who] : G.kind === 'zombie' && !G.players[me].zombie ? G.players.map((_, i) => i).filter(i => G.players[i].zombie && !G.players[i].out) : [];
/** Call after every physics step: takes broken marbles away. */
export function sweep(G) {
  if (G.boxes) gift(G);
  if (G.balls.some(b => b.dead)) G.balls = G.balls.filter(b => !b.dead);
}
export function touched(G, a, b) {
  if (breaks(G)) { const o = a.p === G.turn ? b : b.p === G.turn ? a : null; if (!o || !foe(G, o.p, G.turn) || G.stage !== 'hit' || G.struck != null || (G.duel.length && !G.duel.includes(o.p))) return false; G.struck = o.p; return true; }
  const o = a.p === G.turn ? b : b.p === G.turn ? a : null; if (o && o.p >= 0 && foe(G, o.p, G.turn) && !G.hits.includes(o.p)) { G.hits.push(o.p); G.struck = o.p; return true; } return false; }

function place(G, b, x, z) { // nearest free spot
  for (let i = 0; i < 40; i++) { const o = Math.ceil(i / 2) * .5 * (i % 2 ? 1 : -1); if (G.balls.every(q => q === b || Math.hypot(q.x - x - o, q.z - z) > (big(q) + big(b)) * 1.15)) { b.x = x + o; b.z = z; break; } } b.vx = b.vz = 0; b.rest = false;
}
// ---------- one hole ----------
const inside = G => !breaks(G) ? [] : G.order.filter(i => !G.players[i].out && inPit(mine(G, i), HOLE));
/** Start of a shot: a marble lying in the hole may attack, any other must reach the hole first. */
function ready(G) {
  const b = mine(G); G.duel = []; if (party(G.kind)) { G.stage = 'hit'; b.rest = false; return; } if (breaks(G) && !inPit(b, HOLE)) { G.stage = 'hole'; return; }
  G.stage = 'hit'; G.duel = inside(G).filter(i => foe(G, i, G.turn)); // others in here too: they must be knocked out first
  b.rest = false;
}
/** 'move': the hole closes and opens in another place. Not where a marble lies, or where the one that just broke may come back. */
function jump(G) { const g = G.players[G.pend]?.grave; G.hole = otherPlace(g ? [...G.balls, { x: g[0], z: g[1] }] : G.balls, G.map); setHole(G.hole); if (G.stones) G.stones = G.stones.filter(s => Math.hypot(s[0] - HOLE.x, s[1] - HOLE.z) > 1.7); }
/** The most life one hit can take: a perfect one, right in the middle at FULL speed. In 'last' and 'zone' the players choose it (HIT). */
export const WORST = 20, FULL = 24;
/** Damage from a hit out of the hole: it grows with the speed of the impact, so a shot from far away takes less, and a hit on the side takes less than one in the centre. The first touch of a shot always takes at least 1. */
export function damage(G, a, b, speed, centre = 1) {
  if (!breaks(G) || G.bomb || G.kind === 'zombie' || G.stage !== 'hit' || (a.p !== G.turn && b.p !== G.turn)) return null;
  const o = a.p === G.turn ? b : a, p = G.players[o.p], me = G.players[G.turn]; let d = Math.max(G.met?.includes(o.p) ? 0 : 1, Math.round((G.worst || WORST) * Math.min(1, speed / FULL) ** 1.25 * (.45 + .55 * Math.min(1, centre / .97) ** 2))); if (!d || p.out || !foe(G, o.p, G.turn)) return null; // the own team takes no damage
  if (p.shield) { p.shield = false; return { who: o.p, d: 0, centre, blocked: true, ball: o }; } if (me.twice) { me.twice = false; d *= 2; } if (G.fist && me.boss) d = Math.round(d * G.fist); if (G.soft && p.boss || G.kings?.includes(o.p)) d = Math.max(1, Math.round(d * (p.boss ? G.soft : KING)));
  const f = file(G, o.p, G.turn); f.life += Math.min(d, p.life); if (!(G.met ||= []).includes(o.p)) { G.met.push(o.p); f.hits++; }
  p.life = Math.max(0, p.life - d); if (!p.life) { p.out = true; o.dead = true; p.grave = [o.x, o.z]; G.players[G.turn].broke = (G.players[G.turn].broke || 0) + 1; (G.fell ||= []).push(o.p); } return { who: o.p, d, centre, broken: p.out, ball: o };
}
// ---------- who is after whom ----------
const file = (G, victim, who) => { const all = G.players[victim].by ||= {}; return all[who] ||= { hits: 0, life: 0, aims: 0 }; };
/** Call when a shot starts, with its direction: notes whose marble it was meant for, so that a miss counts as well. */
export function aimedAt(G, angle) {
  G.met = []; if (!breaks(G) || G.stage !== 'hit') return null; const b = mine(G), dx = Math.sin(angle), dz = -Math.cos(angle); let best = null, at = 1e9;
  for (const o of G.balls) { if (o === b || o.p < 0 || !foe(G, o.p, G.turn) || G.players[o.p].out) continue; const x = o.x - b.x, z = o.z - b.z, on = x * dx + z * dz, off = Math.abs(x * dz - z * dx); if (on > 0 && off < R * 2 + on * .06 && on < at) { at = on; best = o.p; } }
  if (best != null) file(G, best, G.turn).aims++; return best;
}
/** Everybody who went for this player's marble, the keenest first: life taken counts most, then hits, then shots aimed at it. */
export function hunters(G, victim) {
  return Object.entries(G.players[victim].by || {}).filter(([i]) => !G.players[i].out).map(([i, f]) => ({ who: +i, ...f, score: f.life + f.hits * 5 + f.aims * 3 })).sort((a, b) => b.score - a.score || (b.who === G.turn) - (a.who === G.turn));
}
/** Who has to take the fight for this broken marble: the player who broke it. If they are out, or not `here` any more, the next in order who still plays: the keenest hunters, then the others as they shoot. */
export function rivalOf(G, victim, by, here = () => true) {
  const P = G.players, l = G.order || P.map((_, i) => i), at = l.indexOf(by), may = [by, ...hunters(G, victim).map(h => h.who), ...l.slice(at + 1), ...l.slice(0, at + 1)].filter(i => P[i] && !P[i].out && foe(G, i, victim));
  return may.find(here) ?? may[0] ?? null;
}
export const fromHole = b => Math.hypot(b.x - HOLE.x, b.z - HOLE.z);
/** A fight needs three marbles in play when one breaks; between the last two there is none. The winner's prize: a broken marble comes back with BACK life, any other gets BONUS life. */
export const FIGHTERS = 3, BACK = 25, BONUS = 15;
export function ended(G) {
  const P = G.players, alive = P.map((p, i) => i).filter(i => !P[i].out), last = !alive.some(i => foe(G, i, alive[0])); // one player, or one team, is left
  if (!last) return false; G.over = true; G.winners = side(G, alive[0]); return true; // who is out watches the others until then
}
/** After the fight, or when there was none (win: null). Returns who came back and who got more life. It also decides who shoots: whoever broke the marble shoots again,
 * but not after losing the fight for it (`rival`: who fought the owner), and not after the last hit of a turn (MOST). Then the next in the order goes on, and the marble that came back has its place in that order again. */
export function verdict(G, win, rival = null) {
  const ev = { win, back: null, up: null }; if (G.pend == null) return ev; G.pend = null; const p = G.players[win], spent = capped(G) && G.blows >= MOST;
  if (p?.out) {
    const b = ball(...p.grave, { id: win, p: win, look: p.look }); G.balls.push(b); place(G, b, ...p.grave); p.out = false; p.life = BACK; p.by = {}; ev.back = win;
    if (rival === G.turn || spent) pass(G);
  } else { if (p) { p.life = Math.min(100, p.life + BONUS); ev.up = win; } if (spent && !ended(G)) pass(G); } // it was the last hit of this turn
  ended(G); return ev;
}
// ---------- the safe zone of 'zone' ----------
/** The first rounds are without it, fewer when many play, because their rounds are long (freeRounds). Then: how far it reaches from the hole, a little less after every round, when everybody has had a turn. It stops while it is still wide, because it is only there for those who stay far away.
 * Who begins a turn outside and does not come inside in the whole turn loses LOSS life, once in a round. Who was inside and rolls out in an attack has the next turn to come back. */
export const ZONE = [20, 18, 16, 14], LOSS = 10, freeRounds = n => n >= 10 ? 1 : n >= 5 ? 2 : 3;
export const outOfZone = (G, i = G.turn) => { const b = G.zone?.r && mine(G, i); return !!b && fromHole(b) > G.zone.r + R; };
/** How many still have a turn in this round. `had`: who had one. So a round is the same for everybody, also when marbles break, come back, or one team has more of them. */
export const zoneLeft = G => G.players.filter((p, i) => !p.out && !G.zone.had.includes(i)).length;
function firstZone(G) { G.zone = { r: 0, free: freeRounds(G.players.filter(p => !p.out).length), had: [], n: 0, news: null, last: false, out: false }; }
/** A turn is over. `news` tells the page what the zone did; a marble it breaks is out, without a fight, because nobody broke it. */
function zoned(G) {
  const z = G.zone; if (!z) return; const p = G.players[G.turn], b = mine(G), first = !z.had.includes(G.turn); z.n++; z.news = null; if (first) z.had.push(G.turn);
  if (b && !p.out && first && z.out && outOfZone(G)) { const d = Math.min(p.life, LOSS); p.life -= d; z.news = { who: G.turn, d, x: b.x, z: b.z, broken: !p.life }; if (!p.life) { p.out = true; G.balls = G.balls.filter(q => q !== b); } }
  if (!zoneLeft(G)) { z.had = []; if (z.free && --z.free) return; const r = z.r ? ZONE.find(v => v < z.r) : ZONE[0]; if (r) { const starts = !z.r; z.r = r; z.last = r === ZONE.at(-1); z.news = { ...z.news, starts, smaller: !starts }; } }
}
/** Nobody has to throw any more: the nearest to the hole begins. */
function opened(G, ev) {
  const both = inside(G), far = i => G.players[i].out ? 1e9 : fromHole(mine(G, i));
  if (both.some(i => foe(G, i, both[0]))) { // two or more rivals straight into the hole: they all throw again
    if (G.teams) both.splice(0, both.length, ...byTurns([0, 1].map(t => both.filter(i => G.players[i].team === t)).sort((a, b) => b.length - a.length))); G.queue = both; ev.rethrow = [...both]; both.forEach((i, k) => place(G, mine(G, i), (k - (both.length - 1) / 2) * 1.1, FAR)); G.turn = both[0]; return ev;
  }
  G.phase = 'play'; G.order.sort((i, j) => far(i) - far(j)); G.turn = G.order[0]; ev.order = true; G.blows = 0; ready(G); if (G.kind === 'zone') firstZone(G); return ev;
}
/** The next player's turn. */
export function pass(G) {
  zoned(G); if (ended(G)) { if (G.players[G.turn].out) G.turn = G.winners[0]; return; } G.turn = upNext(G); G.blows = 0; ready(G); if (G.zone) G.zone.out = outOfZone(G);
}
/** Who shoots after this player: the next in the order. In team play red and blue take turns, one shooter each, and every team goes round its own players. */
function upNext(G) {
  if (G.kind === 'boss') return afterBoss(G);
  const P = G.players, l = G.order, n = l.length, from = (at, may) => { for (let k = 1; k <= n; k++) { const i = l[(at + k) % n]; if (!P[i].out && may(i)) return i; } }, t = P[G.turn].team; let i;
  if (G.teams) { (G.shot ||= {})[t] = G.turn; const was = G.shot[1 - t]; i = from(was == null ? -1 : l.indexOf(was), q => P[q].team !== t); }
  return i ?? from(l.indexOf(G.turn), () => true);
}
/** A player who went away is taken out of the match, marble and all. Everybody else goes on; the last one, or the last team, wins. */
export function leave(G, i) {
  const p = G.players[i]; if (!p || p.cut || G.over) return; const was = mine(G, i); if (!p.out && was) p.gone = { life: p.life, x: was.x, z: was.z, throws: G.phase === 'throw' && G.queue.includes(i) }; p.out = p.cut = true; p.life = 0; G.balls = G.balls.filter(b => b.p !== i); G.duel &&= G.duel.filter(q => q !== i); if (G.queue) G.queue = G.queue.filter(q => q !== i);
  if (party(G.kind)) return partyLeft(G, i); if (ended(G)) { if (G.turn === i) G.turn = G.winners[0]; return; } if (G.phase === 'throw') { if (!G.queue.length) opened(G, {}); else if (G.turn === i) G.turn = G.queue[0]; return; }
  if (G.turn === i) { if (breaks(G)) pass(G); else following(G); }
}
/** A player who was taken out may play again: the marble lies where it was, with the life it had, and their turn comes in the old order. Whose marble was broken before only watches. */
export function comeBack(G, i) {
  const p = G.players[i], g = p?.gone; if (!p?.cut || G.over) return; p.cut = false; if (!g) return; delete p.gone; p.out = false; p.life = g.life; const b = ball(g.x, g.z, { id: i, p: i, look: p.look }); G.balls.push(b); place(G, b, g.x, g.z); if (g.throws && G.phase === 'throw') G.queue.push(i);
}
/** Three pits: who is next. */
function following(G) { const l = G.line || G.players.map((_, i) => i); do G.turn = l[(l.indexOf(G.turn) + 1) % l.length]; while (G.players[G.turn].out); G.hits = []; }
/** The time is over and nothing was pulled: no shot, the marble stays where it is and the next player goes on. In the opening throw it then counts from the line. */
export function skip(G) {
  const ev = { skipped: true, who: G.turn, sunk: [] }; if (G.over || G.pend != null) return ev; G.struck = null; G.fell = [];
  if (party(G.kind)) partyTurn(G, ev); else if (!breaks(G)) following(G); else if (G.phase === 'throw') { G.queue = G.queue.filter(i => i !== G.turn); if (G.queue.length) G.turn = G.queue[0]; else opened(G, ev); } else pass(G);
  return ev;
}
/** Marbles broke in this shot. A fight may bring the last of them back; then whether the match is over is decided after it. Otherwise: is the match over? */
function broken(G, fell, won) {
  const P = G.players, first = fell.filter(i => !P[i].fought); // everybody has one fight in a match: a marble that came back and breaks again is out for good
  if (!won && first.length && P.filter(p => !p.out).length + fell.length >= FIGHTERS) { G.pend = first.at(-1); P[G.pend].fought = true; return false; }
  if (ended(G)) return true; if (won) { G.over = true; G.winners = side(G, G.turn); } return won;
}
function settleHole(G) {
  const ev = { sunk: [], again: false, who: G.turn, stage: G.stage, struck: G.struck, points: 0 }, P = G.players, b = mine(G), worth = scores(G.kind) ? POINTS : 0;
  const home = inPit(b, HOLE); if (home) ev.sunk.push(G.turn); G.struck = null; if (G.zone && !outOfZone(G)) G.zone.out = false; // came inside: rolling out again later in this turn costs nothing
  if (G.phase === 'throw') {
    G.queue = G.queue.filter(i => i !== G.turn); if (G.queue.length) { G.turn = G.queue[0]; return ev; } // the next one in the drawn order
    return opened(G, ev);
  }
  const fight = G.duel.length > 0, still = G.duel.filter(i => !P[i].out && inPit(mine(G, i), HOLE)); ev.fight = fight;
  if (G.stage === 'hole') ev.again = home;
  else if (G.stage === 'hit') { ev.again = ev.struck != null && (!fight || !still.includes(ev.struck)); // in a hole fight the other marble has to leave the hole
    if (ev.again && home) ev.points = worth; }
  else { ev.again = home; if (home) ev.points = worth; }
  P[G.turn].score += ev.points;
  const fell = G.fell || []; if (fell.length) ev.again = true; // who breaks a marble shoots again, unless they lose the fight for it (see verdict)
  const won = worth > 0 && points(G, G.turn) >= G.goal; G.fell = [];
  const spent = capped(G) && ev.struck != null && (G.blows = (G.blows || 0) + 1) >= MOST;
  if (broken(G, fell, won)) return ev;
  if (G.hole && ev.stage === 'hit' && !home && (ev.again || !still.length)) jump(G); // the marble came out of the hole. In a hole fight it stays for the answer of the other one
  if (spent && ev.again && G.pend == null) { ev.again = false; ev.spent = true; pass(G); } // with a question about a fight the turn ends after it (see verdict)
  else if (ev.again && !home) G.stage = 'back'; // hit someone: now return (for the points)
  else if (!ev.again && still.length) { G.turn = still[0]; G.blows = 0; ev.reply = true; ready(G); if (G.zone) G.zone.out = false; } // missed: the marble in the hole answers
  else if (!ev.again) {
    pass(G);
  } else ready(G);
  return ev;
}

/** When everything has stopped. Returns what happened, and moves the turn on. Every marble stays exactly where it stopped; only a repeated opening throw goes back to the line. */
export function settle(G) { const ev = count(G); if (G.boxes) { G.won = []; if (!G.over && G.phase === 'play') newBoxes(G); } if (!G.over) weather(G); return ev; }
function count(G) {
  if (party(G.kind)) return partyTurn(G, { sunk: [], again: false, who: G.turn, stage: 'hit', struck: G.struck, points: 0 });
  if (breaks(G)) return settleHole(G);
  const ev = { sunk: [], again: false, who: G.turn }, P = G.players; let again = false;
  if (G.struck != null) again = true;
  for (const b of G.balls) {
    const at = PITS.findIndex(p => inPit(b, p) || Math.hypot(b.x - p.x, b.z - p.z) < PIT_R); if (at < 0) continue;
    if (at === target(G, b.p) && !G.over) { P[b.p].score++; ev.sunk.push(b.p); if (b.p === G.turn) { again = true; G.hits = []; } if (P[b.p].score >= COURSE.length) { G.over = true; G.winner = b.p; continue; } }
  }
  if (G.over) { if (G.winner != null) G.winners = side(G, G.winner); else best(G, P.map((_, i) => i).filter(i => !P[i].cut)); }
  ev.again = again; ev.struck = G.struck; G.struck = null;
  if (!G.over && !again) following(G);
  return ev;
}
