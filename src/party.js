// The party games: bomb, zombie, king and boss. No hole and no throw from the line: every turn is one shot at another marble. And the surprise boxes.
import { big, outside, HOLE, R } from './physics.js';
import { mine, foe, side, ended, pass } from './rules.js';
export const PARTY = ['bomb', 'zombie', 'king', 'boss'], party = k => PARTY.includes(k);
/** The teams a game is played with: two kings need two teams, zombies and the boss make their own sides. */
export const fits = (kind, size) => kind === 'king' ? Math.max(2, size) : kind === 'zombie' || kind === 'boss' ? 0 : size;
const any = l => l[Math.random() * l.length | 0], alive = G => G.order.filter(i => !G.players[i].out);
const YARD = { x: 0, z: 2 }; // the middle of the ground, far from the hole

/** Lays the marbles out by chance inside a circle, with room between them. */
function lay(G, balls, far, gap, x0 = YARD.x, z0 = YARD.z, put = []) {
  for (const b of balls) for (let k = 0, g = gap; ; k++) { const x = x0 + (Math.random() * 2 - 1) * far, z = z0 + (Math.random() * 2 - 1) * far; if (k > 60) { g *= .8; k = 0; } if (Math.hypot(x - x0, z - z0) > far || put.some(q => Math.hypot(q[0] - x, q[1] - z) < g + q[2] + big(b) - 2 * R)) continue; put.push([x, z, big(b)]); Object.assign(b, { x, z, vx: 0, vz: 0, h: 0, vy: 0, still: 0, rest: false }); break; }
  return put;
}
export function startParty(G) {
  const n = G.players.length; G.phase = 'play'; G.stage = 'hit'; G.queue = []; G.duel = []; G.blows = 0;
  if (G.kind === 'bomb') { G.bomb = { who: 0, fuse: 0, round: 0, fun: '', big: null, had: [], lives: livesOf(n) }; return newBomb(G); }
  if (G.kind === 'zombie') { G.undead = { n: 0, all: ROUNDS(n) * n }; lay(G, G.balls, (n < 4 ? 4.5 : 3) + Math.sqrt(n) * 1.3, n < 4 ? 4.5 : 2); for (const i of [...G.order].sort(() => Math.random() - .5).slice(0, n < 8 ? 1 : 2)) G.players[i].zombie = true; G.order.sort((a, b) => !!G.players[b].zombie - !!G.players[a].zombie); }
  if (G.kind === 'king') { G.worst = 30; G.kings = [0, 1].map(t => any(G.order.filter(i => G.players[i].team === t))); for (const t of [0, 1]) { const z = YARD.z + (t ? -5.4 : 5.4), k = mine(G, G.kings[t]), w = G.balls.filter(b => G.players[b.p].team === t && b !== k); k.r = CROWNED; Object.assign(k, { x: (Math.random() - .5) * 4, z: z + (t ? -1.6 : 1.6), rest: false }); w.forEach((b, i) => Object.assign(b, { x: (i - (w.length - 1) / 2) * Math.min(2.4, 14 / w.length) + (Math.random() - .5) * .6, z: z + (Math.random() - .5) * 1.4, rest: false })); } }
  if (G.kind === 'boss') { const b = G.balls.find(b => G.players[b.p].boss), m = n - 1; G.worst = 30; G.soft = 1 / BOSS(m); G.fist = FIST(m); G.every = m < 4 ? 1 : m < 8 ? 2 : 3; G.done = 0; b.r = BOSS_R; Object.assign(b, { x: YARD.x, z: YARD.z, rest: false }); G.balls.filter(q => q !== b).sort(() => Math.random() - .5).forEach((q, i) => { const a = (i + Math.random() * .4) / m * 6.283, d = 5.5 + Math.random() * 1.5; Object.assign(q, { x: YARD.x + Math.sin(a) * d, z: YARD.z + Math.cos(a) * d, rest: false }); }); G.order.sort((a, b) => !!G.players[a].boss - !!G.players[b].boss); }
  G.turn = G.order[0];
}
/** A shot has ended, or nobody pulled. */
export function partyTurn(G, ev) {
  if (G.bomb) return bombTurn(G, ev); const P = G.players, hit = G.struck, who = G.turn; G.struck = null; G.hits = []; ev.broke = G.fell || []; G.fell = [];
  if (G.kind === 'zombie') {
    G.undead.n++; if (hit != null) { const v = P[who].zombie ? hit : who; P[v].zombie = true; ev.bitten = v; if (v === hit) P[who].broke = (P[who].broke || 0) + 1; } // whoever touches a zombie, or is touched by one, is one too
    return undead(G) ? ev : (pass(G), ev);
  }
  if (G.kings && !crowned(G)) return ev; if (G.players[who].boss) G.done = 0; else G.done = (G.done || 0) + 1;
  pass(G); return ev;
}
/** Somebody went away for good. */
export function partyLeft(G, i) {
  const was = G.turn, P = G.players;
  if (G.kings?.includes(i)) { const t = P[i].team, l = alive(G).filter(k => P[k].team === t); if (l.length) { G.kings[t] = any(l); mine(G, G.kings[t]).r = CROWNED; } } // the crown goes to another one of the team
  if (G.kind === 'zombie') { const l = alive(G); if (l.length > 1 && !l.some(k => P[k].zombie)) P[any(l)].zombie = true; if (undead(G, true)) return; }
  else if (ended(G)) { G.turn = G.winners.find(k => !P[k].out) ?? G.winners[0]; if (G.bomb) G.bomb.who = G.turn; return; }
  if (G.bomb) { if (G.bomb.who === i) newBomb(G); else if (was === i) G.turn = G.bomb.who; } else if (was === i) pass(G);
}

// ---------- bomb ----------
/** One marble carries a bomb. Its player shoots: the first rival marble it touches gets the bomb and shoots at once. After a miss one other player has a turn, then the holder again. `fuse`: the shots the bomb still waits; at 0 it goes off after the next miss, so that everybody who gets it has at least one shot to give it away.
 * After a bang all marbles are laid out anew, so nobody can hide far away, and the next bomb brings another surprise. */
export const GIANT = .4, TINY = .13, FUNS = ['', 'giant', 'giant', 'tiny', 'short', 'close'], livesOf = n => n < 3 ? 3 : n < 5 ? 2 : 1;
function newBomb(G) {
  const B = G.bomb, l0 = alive(G), n = l0.length, was = B.fun; B.round++; B.big = null;
  B.fun = B.round === 1 ? '' : any(FUNS.filter(f => f !== was && !(f === 'giant' && n < 4) && !(f === 'tiny' && n < 3))); // the first one is plain
  if (B.fun === 'giant' || B.fun === 'tiny') { let l = l0.filter(i => !B.had.includes(i)); if (!l.length) { B.had = B.had.filter(i => !l0.includes(i)); l = l0; } B.had.push(B.big = any(l)); } // nobody a second time before all had it once
  B.who = any(n > 2 ? l0.filter(i => i !== B.who) : l0); B.fuse = B.fun === 'short' ? 2 : 3 + (Math.random() * 3 | 0); G.turn = B.who;
  for (const b of G.balls) { delete b.r; if (b.p === B.big) b.r = B.fun === 'giant' ? GIANT : TINY; } const near = B.fun === 'close'; lay(G, G.balls, (near ? 1.3 : 2.2) + Math.sqrt(n) * (near ? .5 : 1.1), near ? .9 : 1.7);
}
/** The next one who does not have the bomb. */
const bystander = G => { const l = G.order, B = G.bomb; for (let k = 1, at = B.at ?? -1; k <= l.length; k++) { const q = (at + k) % l.length; if (l[q] !== B.who && !G.players[l[q]].out) { B.at = q; return l[q]; } } return B.who; };
function bombTurn(G, ev) {
  const B = G.bomb, hit = G.struck; G.struck = null; G.hits = [];
  if (G.turn !== B.who) { G.turn = B.who; return ev; }
  if (B.fuse) B.fuse--;
  if (hit != null) { B.who = G.turn = hit; ev.passed = hit; return ev; }
  if (B.fuse) { G.turn = bystander(G); return ev; }
  const p = G.players[B.who], b = mine(G, B.who); p.life = B.lives < 2 ? 0 : Math.max(0, p.life - Math.ceil(100 / B.lives)); ev.boom = { who: B.who, x: b.x, z: b.z, look: b.look, out: !p.life };
  if (!p.life) { p.out = true; G.balls = G.balls.filter(q => q !== b); if (ended(G)) { B.who = G.turn = G.winners.find(i => !G.players[i].out); return ev; } }
  newBomb(G); return ev;
}

// ---------- zombie ----------
/** So many rounds somebody has to stay healthy. Then the healthy ones win. If the zombies get everybody, the one who caught the most wins. */
export const ROUNDS = n => n < 4 ? 3 : n < 6 ? 4 : n < 8 ? 5 : 4, roundsLeft = G => Math.max(1, Math.ceil((G.undead.all - G.undead.n) / G.players.length));
function undead(G, left) {
  const P = G.players, l = alive(G), well = l.filter(i => !P[i].zombie); if (well.length && l.length > 1 && (left || G.undead.n < G.undead.all)) return false;
  const top = Math.max(...l.map(i => P[i].broke || 0)); G.over = true; G.winners = well.length ? well : l.filter(i => (P[i].broke || 0) === top); G.healed = well.length > 0; G.turn = G.winners[0]; return true;
}

// ---------- king ----------
/** Every team has a king with a crown, a little bigger than the others. A hit takes less from a king. When one breaks, the match is over. */
export const CROWNED = .27, KING = .7;
function crowned(G) { const t = [0, 1].find(t => G.players[G.kings[t]].out); if (t == null) return true; G.over = true; G.winners = side(G, G.kings[1 - t]); G.turn = G.kings[1 - t]; return false; }

// ---------- boss ----------
/** All together against one giant, which the computer plays. The more friends, the more it can take, and it shoots after every `every` shots of theirs. */
export const BOSS_R = .5, BOSS = m => m < 4 ? .8 + m * .45 : 1.1 + m * .47, FIST = m => m < 4 ? .75 : Math.min(2.2, .75 + m * .14); // FIST: how hard the giant hits
export function afterBoss(G) {
  const P = G.players, l = G.order.filter(i => !P[i].boss), boss = P.findIndex(p => p.boss); if (!P[G.turn].boss && G.done >= G.every) { G.last = G.turn; return boss; }
  const at = l.indexOf(P[G.turn].boss ? G.last : G.turn); for (let k = 1; k <= l.length; k++) { const i = l[(at + k) % l.length]; if (!P[i].out) return i; } return boss;
}

// ---------- surprise boxes ----------
export const GIFTS = ['life', 'shield', 'twice'], BOX = .34, GIFT = 20;
/** Boxes lie round the hole, where the marbles pass. */
export function newBoxes(G, n = (G.boxes?.length || 0) < 3 && Math.random() < .3 ? 1 : 0) {
  G.boxes ||= []; for (let t = 0; n && t < 300; t++) { const a = Math.random() * 6.283, d = 2.2 + Math.random() * 5, x = HOLE.x + Math.sin(a) * d, z = HOLE.z + Math.cos(a) * d; if (outside(x, z) > -2 || G.balls.some(b => Math.hypot(b.x - x, b.z - z) < 1.1) || G.boxes.some(b => Math.hypot(b.x - x, b.z - z) < 1.6)) continue; G.boxes.push({ id: G.boxN = (G.boxN || 0) + 1, x, z, k: any(GIFTS) }); n--; }
}
/** The marble that was shot rolls into a box: its player gets what is inside. */
export function gift(G) {
  if (G.phase !== 'play' || !G.boxes.length) return; const b = mine(G); if (!b || (b.h || 0) > .6) return;
  for (const q of G.boxes) { const dx = b.x - q.x, dz = b.z - q.z, r = BOX + big(b); if (dx * dx + dz * dz >= r * r) continue; const p = G.players[G.turn]; if (q.k === 'life') p.life = Math.min(100, p.life + GIFT); else p[q.k] = true; G.boxes = G.boxes.filter(o => o !== q); (G.won ||= []).push({ who: G.turn, k: q.k, x: q.x, z: q.z, id: q.id }); return; }
}
