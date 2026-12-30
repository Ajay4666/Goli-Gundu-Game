// The fight after a marble breaks. No graphics in here: the server runs it for online matches, the browser for the others.
// Sides: 0 broke the marble and stands on the left, 1 owns the broken marble.
// land: when the blow arrives, time: length of the move, harm: life it takes, reach: how close you must be, cost: strength used.
export const MOVES = {
  jab: { land: .1, time: .25, harm: .62, reach: 5.1, cost: 9, push: .16, stun: .17 },
  hook: { land: .24, time: .54, harm: 2, reach: 5, cost: 15, push: .6, stun: .34, heavy: true },
  upper: { land: .28, time: .62, harm: 2.6, reach: 4.9, cost: 18, push: .55, stun: .4, heavy: true, low: true },
  kick: { land: .26, time: .6, harm: 1.95, reach: 5.7, cost: 14, push: 1.1, stun: .34, heavy: true, low: true },
  super: { land: .62, time: 1.15, harm: 8, reach: 6, cost: 0, push: 1.4, stun: .5, heavy: true, low: true }, // a flying kick, once the gold bar is full
  slap: { land: .3, time: .62, harm: 2.4, reach: 5.1, cost: 14, push: .9, stun: .5, heavy: true }, // punch while stepping back: a big slap from far behind
  head: { land: .34, time: .7, harm: 2.8, reach: 5, cost: 17, push: .7, stun: .55, heavy: true }, // hook while stepping in: takes hold and knocks with the head
  sweep: { land: .26, time: .66, harm: 1.9, reach: 5.6, cost: 16, push: .5, stun: .4, heavy: true, low: true, trip: true }, // kick while stepping back: takes the legs away
  dive: { land: .34, time: .72, harm: 3, reach: 5.6, cost: 17, push: 1.3, stun: .42, heavy: true }, // kick while running in: a flying knee; ducking lets it pass
  grab: { land: .24, time: .9, harm: 4.6, reach: 5.2, cost: 16, push: 1.2, stun: .5, heavy: true, low: true }, // hook against somebody who hides behind a block: a throw
  throw: { land: .2, time: .46, cost: 3 }, // throws what the fighter holds; it flies by itself, see ARMS
  stick: { land: .27, time: .6, harm: 3.6, reach: 7.6, cost: 5, push: 1, stun: .4, heavy: true }, // a long swing with the stick; ducking lets it pass
  duck: { time: .42, cost: 6 }, roll: { time: .52, cost: 11 }, hurt: { time: .3 }, down: { time: 2.3 },
};
/** Things that drop into the fight. n: how often they can be used, v: speed in the air. */
export const ARMS = {
  egg: { n: 4, v: 17, harm: 1.7, push: .25, stun: .38 }, goli: { n: 5, v: 19, harm: 1.8, push: .3, stun: .2 }, stone: { n: 2, v: 15, harm: 4.6, push: .9, stun: .42, heavy: true }, slipper: { n: 2, v: 14, harm: 3.4, push: .6, stun: .5, heavy: true },
  coconut: { n: 1, v: 12, harm: 7.5, push: 1.3, stun: .5, heavy: true, floor: true }, stick: { n: 4 },
};
const KINDS = Object.keys(ARMS), pickArm = not => { let k; do k = KINDS[Math.floor(Math.random() * KINDS.length)]; while (k === not); return k; };
/** The special blow of each fighter: 0 flying kick, 1 whirlwind, 2 rocket punch, 3 double palm. */
export const SIGNS = 4;
export const LIMIT = 60, FALLS = 13, NEAR = 4.5, EDGE = 6.2; // seconds, ways to fall, closest distance, half the width of the arena
let lastFall = -1; const anyFall = (of = [...Array(FALLS).keys()]) => { const a = of.filter(f => f !== lastFall); return lastFall = a[Math.floor(Math.random() * a.length)]; }; // never the same twice in a row
/** How the blow throws a body: falls are numbered as in brawler.js. */
const THROWN = { jab: [3, 4], hook: [2, 1, 5, 8, 11], upper: [0, 6, 7, 10], kick: [7, 8, 6, 11], super: [7, 8, 6], dive: [7, 0, 11], grab: [9, 10], throw: [0, 2, 4, 12], stick: [2, 5, 12, 1], slap: [2, 1, 5], head: [12, 3, 4, 0], sweep: [0, 11, 11] }, SIGNED = [[7, 8, 10], [2, 5, 11], [10, 6, 7], [7, 11, 8]];
/** A block that starts this short before a strong blow lands turns it away and leaves the attacker open. */
const PARRY = .13, HIDE = .35;
/** A block holds for 3 seconds at most. Used up, the arms must rest for REST seconds before the next one; let go earlier, and it fills up again at the same speed. */
export const BLOCK = 3, REST = 3;
/** `lead` seconds pass before the first move is allowed. */
/** Twice in a fight, at a moment nobody knows and never in the last 10 seconds, both get something to fight with. */
export const newDuel = (lead = 2, chars = [0, 1]) => ({ gifts: [7 + Math.random() * 15, 28 + Math.random() * 18], item: [null, null], shots: [], no: 0, sig: chars.map(c => c % SIGNS), t: -lead, hp: [100, 100], sp: [100, 100], pw: [0, 0], row: [0, 0], last: [-9, -9], x: [-3.2, 3.2], dir: [0, 0], guard: [false, false], left: [BLOCK, BLOCK], tired: [false, false], m: [null, null], mt: [0, 0], long: [0, 0], arm: [0, 0], roll: [0, 0], hit: [false, false], next: [null, null], daze: [0, 0], calm: [-9, -9], gs: [-9, -9], fall: [0, 0], over: false, lose: null });
const free = (D, s) => !D.m[s], start = (D, s, m) => { if (m === 'duck' && D.dir[s]) { m = 'roll'; D.roll[s] = D.dir[s]; } /* ducking while you walk is a roll */ const o = 1 - s, gap = D.x[1] - D.x[0]; if (m === 'kick' && gap > 5.3 && D.dir[s] === (s ? -1 : 1)) m = 'dive'; const back = D.dir[s] === (s ? 1 : -1), in2 = D.dir[s] === (s ? -1 : 1); if (m === 'jab' && back) m = 'slap'; if (m === 'kick' && back) m = 'sweep'; if (m === 'hook' && gap < 5.3 && D.guard[o] && !D.m[o] && D.t - D.gs[o] > HIDE) m = 'grab'; else if (m === 'hook' && in2 && gap < 5.1) m = 'head'; const c = MOVES[m].cost || 0; if (D.sp[s] < c) return false; if (m === 'stick' || m === 'throw') { const h = D.item[s]; if (!h?.n || (h.k === 'stick') !== (m === 'stick')) return false; if (m === 'stick' && !--h.n) D.item[s] = null; } D.sp[s] -= c; D.m[s] = m; D.mt[s] = 0; D.long[s] = MOVES[m].time; D.hit[s] = false; if (m === 'super') D.pw[s] = 0; D.arm[s] = 1 - D.arm[s]; return true; };
/** One order of a player: a blow or 'duck', 'walk' with -1, 0 or 1, or 'guard' with true or false. */
export function order(D, s, move, v) {
  if (D.over) return false; if (move === 'walk') { if (![-1, 0, 1].includes(v)) return false; D.dir[s] = v; return true; } if (move === 'guard') { if (v === true && D.tired[s]) return false; if (v === true && !D.guard[s]) D.gs[s] = D.t; D.guard[s] = v === true; return true; }
  if (D.t < 0 || !['jab', 'hook', 'upper', 'kick', 'super', 'duck', 'use'].includes(move) || (move === 'super' && D.pw[s] < 100)) return false; if (move === 'use') { if (!D.item[s]?.n) return false; move = D.item[s].k === 'stick' ? 'stick' : 'throw'; }
  if (free(D, s)) return start(D, s, move);
  if (!/hurt|down/.test(D.m[s]) && D.mt[s] > D.long[s] - .34) { D.next[s] = move; return true; } return false; // pressed a little early: it follows at once
}
/** Moves the fight on and returns what happened. With `show` nobody is hit: the server decides that. */
export function tickDuel(D, dt, show = false) {
  const ev = [], land = []; D.t += dt; if (D.over) return ev;
  if (!show && D.gifts.length && D.t >= D.gifts[0]) { D.gifts.shift(); D.item = D.item.map((h, s) => { const k = pickArm(D.had?.[s]); return { k, n: ARMS[k].n }; }); D.had = D.item.map(h => h.k); ev.push({ k: 'gift', kinds: D.had }); }
  for (const s of [0, 1]) {
    if (D.guard[s] && D.t > 0) { if ((D.left[s] -= dt) <= 0) { D.left[s] = 0; D.guard[s] = false; D.tired[s] = true; ev.push({ k: 'tired', s }); } } else if ((D.left[s] = Math.min(BLOCK, D.left[s] + dt * BLOCK / REST)) >= BLOCK) D.tired[s] = false;
    const m = D.m[s], M = MOVES[m], block = D.guard[s] && !m; D.sp[s] = Math.min(100, D.sp[s] + (block ? 14 : 31) * dt); D.daze[s] = Math.max(0, D.daze[s] - 1.5 * dt);
    const fwd = s ? -1 : 1, v = m === 'jab' ? 2.4 : m === 'duck' ? 2.6 : m ? 0 : block ? 2.4 : D.dir[s] === fwd ? 5.6 : 4.6; D.x[s] += m === 'roll' ? D.roll[s] * 7.5 * dt : D.dir[s] * v * dt; if (/hook|upper|kick/.test(m) && D.mt[s] < M.land) D.x[s] += fwd * 2 * dt; if ((m === 'super' ? D.mt[s] > .2 : m === 'dive') && D.mt[s] < M.land) D.x[s] += fwd * 7 * dt;
    if (m) { D.mt[s] += dt; if (m === 'throw' && !show && !D.hit[s] && D.mt[s] >= M.land) { D.hit[s] = true; const h = D.item[s]; if (h) { D.shots.push({ id: ++D.no, k: h.k, s, x: D.x[s] + fwd * 1.2, d: 0 }); if (!--h.n) D.item[s] = null; ev.push({ k: 'throw', s, arm: h.k }); } } if (M.harm && !D.hit[s] && D.mt[s] >= M.land) { D.hit[s] = true; land.push([s, m, M]); } if (D.mt[s] >= D.long[s]) { if (m === 'down') D.calm[s] = D.t; D.m[s] = null; if (D.next[s]) { const n = D.next[s]; D.next[s] = null; start(D, s, n); } } }
  }
  const lim = v => Math.max(-EDGE, Math.min(EDGE, v)); let gap = D.x[1] - D.x[0]; if (gap < NEAR) { const o = (NEAR - gap) / 2; D.x[0] -= o; D.x[1] += o; } D.x = D.x.map(lim); gap = D.x[1] - D.x[0]; if (gap < NEAR) D.x[0] <= -EDGE ? D.x[1] = D.x[0] + NEAR : D.x[0] = D.x[1] - NEAR;
  for (const a of D.shots) { const w = a.s ? -1 : 1, v = ARMS[a.k].v * dt; a.x += w * v; a.d += v; }
  if (show) return ev;
  D.shots = D.shots.filter(a => { const o = 1 - a.s, w = a.s ? -1 : 1; if (a.d > 16) return false; if (a.by || (a.x - D.x[o]) * w < -.7) return true; a.by = true; if (D.m[o] === 'down' || D.t - D.calm[o] < .7) return true; if (/duck|roll/.test(D.m[o])) { ev.push({ k: 'miss', s: a.s, m: 'throw' }); return true; } land.push([a.s, 'throw', { reach: 99, low: true, ...ARMS[a.k] }, a.k]); return false; });
  for (const [s, m, M, arm] of land) {
    const o = 1 - s, was = D.m[o]; if (gap > M.reach + .1 || was === 'down' || D.t - D.calm[o] < .7) { ev.push({ k: 'air', s, m }); continue; } if ((was === 'duck' && !M.low) || was === 'roll') { ev.push({ k: 'miss', s, m }); D.long[s] += .18; continue; }
    if (M.heavy && m !== 'super' && m !== 'grab' && !arm && D.guard[o] && !was && D.t - D.gs[o] < PARRY) { D.m[s] = 'hurt'; D.mt[s] = 0; D.long[s] = .62; D.next[s] = null; D.row[s] = 0; D.pw[o] = Math.min(100, D.pw[o] + 10); D.sp[o] = Math.min(100, D.sp[o] + 15); ev.push({ k: 'parry', s: o, m }); continue; }
    const away = s ? -1 : 1; D.x[o] = lim(D.x[o] + away * M.push);
    if (D.guard[o] && !was && m !== 'grab') { D.sp[o] -= M.harm * 4; D.hp[o] = Math.max(1, D.hp[o] - M.harm * .15); if (D.sp[o] > 0) { ev.push({ k: 'block', s: o, m, arm }); continue; } D.sp[o] = 0; } // blocked, as long as there is strength left
    const open = MOVES[was]?.heavy ? 1.35 : 1, row = D.row[s] = D.t - D.last[s] < 1.1 ? D.row[s] + 1 : 1, harm = M.harm * 1.22 * open * (1 + Math.min(5, row - 1) * .06); D.last[s] = D.t; D.row[o] = 0; D.pw[s] = Math.min(100, D.pw[s] + harm * 2.1); D.pw[o] = Math.min(100, D.pw[o] + harm * 1.6); D.hp[o] = Math.max(0, D.hp[o] - harm); D.daze[o] += harm; D.next[o] = null;
    if ((D.daze[o] > 7 || m === 'super' || m === 'grab' || M.floor || (M.trip && Math.random() < .55)) && D.hp[o]) { D.daze[o] = 0; D.m[o] = 'down'; D.mt[o] = 0; D.long[o] = MOVES.down.time; D.fall[o] = anyFall(m === 'super' ? SIGNED[D.sig[s]] : THROWN[m]); ev.push({ k: 'down', s: o, m, row, arm }); }
    else { if (M.heavy || (D.t - D.calm[o] > .5 && (!MOVES[was]?.heavy || Math.random() < .5))) { // a quick punch stops a strong one only half of the time
      if (!M.heavy) D.calm[o] = D.t - .7; D.m[o] = 'hurt'; D.mt[o] = 0; D.long[o] = M.stun; } ev.push({ k: 'hit', s: o, m, open: open > 1, row, arm }); }
  }
  const [p, q] = D.hp; if (!p || !q || D.t >= LIMIT) { D.over = true; D.lose = Math.abs(p - q) < .5 ? 2 : p < q ? 0 : 1; D.fall = [anyFall(), anyFall()]; ev.push({ k: 'over', lose: D.lose, ko: !p || !q }); } return ev;
}
// ---------- computer fighter ----------
const PLANS = [['jab'], ['jab', 'jab'], ['jab', 'jab', 'hook'], ['jab', 'upper'], ['kick'], ['jab', 'hook'], ['jab', 'kick'], ['hook', 'upper']], minds = new WeakMap();
/** Gives the orders of a computer fighter: comes close, strikes in series, steps back, guards and ducks. */
export function brain(D, s, dt, skill = .5) {
  if (D.over || D.t < 0) return false; let all = minds.get(D); if (!all) minds.set(D, all = [{ wait: .4, plan: [], seen: 0 }, { wait: .7, plan: [], seen: 0 }]); const b = all[s], o = 1 - s, fwd = s ? -1 : 1, gap = D.x[1] - D.x[0], foe = MOVES[D.m[o]]; let did = false; const go = (m, v) => { const k = m === 'walk' ? D.dir[s] !== v : m === 'guard' ? D.guard[s] !== v : true; if (k && order(D, s, m, v)) did = true; };
  b.wait -= dt; if (foe?.heavy && D.mt[o] < .1 && !b.seen) { b.seen = 1; if (Math.random() < .3 + skill * .5) { b.react = !D.tired[s] && (Math.random() < .55 || foe.low) ? 'guard' : 'duck'; b.sharp = Math.random() < skill * .4; } } if (!foe?.heavy) { b.seen = 0; if (b.react) { b.react = null; go('guard', false); if (Math.random() < .5) { b.wait = 0; b.plan = ['jab', 'hook']; } } }
  if (b.react && foe && D.mt[o] > (b.sharp ? .15 : .07)) { if (b.react === 'guard') go('guard', true); else if (free(D, s) && Math.random() < .4) { go('walk', -fwd); go('duck'); b.react = null; } else if (free(D, s)) { go('duck'); b.react = null; } return did; } if ((b.pain = Math.max(0, (b.pain || 0) - dt * 1.6) + Math.max(0, (b.hp ?? 100) - D.hp[s])) > 3.6 - skill && !b.cover && free(D, s)) { b.pain = 0; if (Math.random() < .35 + skill * .4) { b.plan = []; b.wait = 0; if (Math.random() < .4) { go('walk', -fwd); go('duck'); } else if (!D.tired[s]) b.cover = .5 + Math.random() * .5; } } b.hp = D.hp[s]; // too many quick punches: cover up or roll away, then answer
  if (b.cover) { b.cover = Math.max(0, b.cover - dt); go('walk', 0); go('guard', b.cover > 0); if (!b.cover) b.plan = Math.random() < .5 ? ['hook'] : ['kick', 'jab']; return did; }
  if (D.m[s]) return did;
  if (b.plan.length) { if (D.m[o] === 'down') { b.plan = []; return did; } const m = b.plan[0]; if (m === 'kick' && b.dash && gap > 5.6 && gap < 7.6 && D.sp[s] > 25) { b.dash = false; b.plan.shift(); go('walk', fwd); go('kick'); return did; } if (gap > MOVES[m].reach - .1) { go('walk', fwd); if ((b.long = (b.long || 0) + dt) > 1.6) b.plan = []; return did; } b.long = 0; go('walk', 0); if (D.sp[s] > MOVES[m].cost) { b.plan.shift(); if (Math.random() < .28 && m !== 'upper') D.dir[s] = m === 'hook' ? fwd : -fwd; go(m); did = true; D.dir[s] = 0; } else b.plan = []; if (!b.plan.length) { b.wait = .12 + Math.random() * (1.25 - skill); b.step = Math.random(); } return did; }
  if (D.item[s] && D.m[o] !== 'down' && !b.plan.length && (D.item[s].k === 'stick' ? gap < 7.2 : gap > 4.8) && Math.random() < dt * (.8 + skill * 2)) { go('guard', false); go('use'); return did; }
  if (D.pw[s] >= 100 && gap < 6.6 && D.m[o] !== 'down' && Math.random() < dt * (.6 + skill * 2)) { go('guard', false); go('super'); return did; }
  if (D.guard[o] && !D.m[o] && D.t - D.gs[o] > HIDE + .1 && gap < 6.5 && Math.random() < dt * (1.5 + skill * 4)) { go('guard', false); b.plan = ['hook']; return did; } // they hide: throw them
  if (b.wait <= 0 && D.m[o] !== 'down' && D.sp[s] > 35) { go('guard', false); b.plan = [...PLANS[Math.floor(Math.random() * PLANS.length)]]; b.dash = Math.random() < .5; if (gap > 5.8 && b.dash && Math.random() < .5) b.plan = ['kick', 'jab']; return did; }
  const want = D.m[o] === 'down' ? 7 : b.step < .5 ? 6.4 : 5.4; go('walk', gap > want + .4 ? fwd : gap < want - .3 ? -fwd : 0); go('guard', b.step > .75 && gap < 5.6); return did;
}
