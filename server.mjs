// Goli Gundu server: gives out the game and runs online matches. The match itself is played here,
// with the same rules and physics as in the browser, so every screen agrees.
//   npm start            friends on your network can join
//   npm run start:local  this computer only
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { randomInt, randomUUID } from 'crypto'; import { fileURLToPath } from 'url'; import { WebSocketServer } from 'ws';
import { setCourt, step, launch, MAPS } from './src/physics.js';
import { PEOPLE } from './src/people.js';
import { newGame, mine, forAI, crossed, touched, damage, settle, aimedAt, hunters, verdict, goalOf, MARBLES, CHARACTERS, SHOT, SIZES } from './src/rules.js';
import { think } from './src/ai.js';
import { newDuel, order, tickDuel, brain, LIMIT } from './src/duel.js';
const dir = path.dirname(fileURLToPath(import.meta.url)), local = process.argv.includes('--local'), port = +(process.env.PORT || 8000);
const TURN = +(process.env.TURN_MS || SHOT * 1000), LAG = Math.min(TURN, 6000), AWAY = Math.min(TURN, 4000), SEATS = 10, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const FILES = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'], '/game.css': ['game.css', 'text/css'] }; // nothing else in the folder is served
const lanIP = () => { const l = Object.entries(os.networkInterfaces()).filter(([n]) => !/^(docker|br-|veth|virbr)/.test(n)).flatMap(([, a]) => a).filter(a => a.family === 'IPv4' && !a.internal); return local ? null : l[0]?.address; };

const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0]; if (u === '/online' && q.url.includes('room=')) { // may this browser go back to its place in a match?
    const w = new URLSearchParams(q.url.split('?')[1]), o = rooms.get(clean(w.get('room'), 8).toUpperCase()), s = o && live(o) && o.seats.find(s => s.key && s.key === w.get('key') && !s.ws); r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end(JSON.stringify({ goli: 1, back: !!s, name: s?.name })); }
  if (u === '/online') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end('{"goli":1}'); }
  const f = FILES[u]; if (!f) { r.writeHead(404); return r.end(); }
  fs.readFile(path.join(dir, f[0]), (e, d) => { if (e) { r.writeHead(500); return r.end(); } r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-cache' }); r.end(d); });
});

// ---------- rooms ----------
const rooms = new Map(), send = (ws, m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)), all = (r, f, but) => r.seats.forEach((s, i) => { if (s.ws && s.ws !== but) send(s.ws, typeof f === 'function' ? f(i) : f); });
const clean = (v, n) => String(v ?? '').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0, n), num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a;
const live = r => !!r.G && !r.G.over, limit = r => r.size ? r.size * 2 : SEATS, persons = r => r.seats.filter(s => !s.bot), inTeam = (r, t) => persons(r).filter(s => s.team === t).length;
const host = r => r.seats.findIndex(s => s.ws), lobby = r => all(r, i => ({ t: 'room', code: r.code, you: i, host: host(r), kind: r.kind, goal: r.goal, map: r.map, size: r.size, teams: r.teams, open: r.open, limit: limit(r), playing: live(r), lan: lanIP() && `http://${lanIP()}:${port}`, players: (live(r) ? r.seats : persons(r)).map(s => ({ name: s.name, look: s.look, char: s.char, on: !!s.ws || !!s.bot, bot: s.bot, team: r.size && (live(r) || r.teams === 'pick') ? s.team : null })) }));
/** Everybody without a place in a team goes to the smaller one. With random teams nobody has a place before the match. */
function deal(r) { for (const s of persons(r)) if (!r.size || r.teams === 'random') s.team = null; if (r.size && r.teams === 'pick') { const n = [0, 0]; for (const s of persons(r)) if (s.team != null && n[s.team] < r.size) n[s.team]++; else s.team = null; for (const s of persons(r)) if (s.team == null) n[s.team = n[1] < n[0] ? 1 : 0]++; } }
/** Random teams, and computer players on the empty places. */
function fill(r) {
  if (!r.size) return; const s = r.seats; if (r.teams === 'random') { const l = s.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = randomInt(i + 1); [l[i], l[j]] = [l[j], l[i]]; } const first = randomInt(2); l.forEach((i, k) => { s[i].team = (k + first) % 2; }); }
  const spare = (key, n) => { let v; do v = randomInt(n); while (s.some(q => q[key] === v)); return v; };
  for (const team of [0, 1]) for (let k = inTeam(r, team); k < r.size; k++) { const char = spare('char', CHARACTERS); let name = PEOPLE[char].name; if (s.some(q => q.name === name)) name += ' 2'; s.push({ name, look: spare('look', MARBLES), char, team, ws: null, key: null, bot: true }); }
}
function newCode() { let c; do c = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; }
const free = (r, key, v, n, me = -1) => Number.isInteger(v) && v >= 0 && v < n && !r.seats.some((s, i) => i !== me && !s.bot && s[key] === v);
function person(r, m, ws) { // a free name and character; the marble is picked in the room
  let name = clean(m.name, 14) || 'Player'; if (/^you$/i.test(name)) name = 'Player'; const base = name; for (let k = 2; r.seats.some(s => s.name === name); k++) name = `${base.slice(0, 12)} ${k}`;
  let char = m.char; for (let k = 0; !free(r, 'char', char, CHARACTERS); k++) char = k;
  return { name, look: -1, char, ws, key: randomUUID() };
}
function sit(r, i, ws) { ws.room = r; ws.key = r.seats[i].key; send(ws, { t: 'in', code: r.code, key: ws.key }); lobby(r); }
function gone(r) { if (r.seats.some(s => s.ws)) return; clearTimeout(r.end); r.end = setTimeout(() => { if (!r.seats.some(s => s.ws)) { clearTimeout(r.timer); clearTimeout(r.bell); clearInterval(r.ring); rooms.delete(r.code); } }, 120000); }

// ---------- the match ----------
function start(r) {
  r.seats = r.seats.filter(s => s.ws); if (r.seats.length < 2 || r.seats.some(s => s.look < 0)) return lobby(r); // everybody must have picked a marble
  deal(r); fill(r); setCourt(r.kind, r.map); r.G = newGame(r.kind, r.seats.map(s => ({ name: s.name, look: s.look, char: s.char, ai: !!s.bot, ...(r.size ? { team: s.team } : {}) })), r.goal, r.map); r.seq = 0; r.brawl = null; r.begun = new Set(); clearTimeout(r.bell); stopDuel(r); lobby(r); all(r, i => state(r, i)); clock(r, 0);
}
/** The match is over: back to the room. Everybody picks a marble again to say they are ready; those who left lose their place. */
function finished(r) { if (r.seats.some(s => s.ws)) r.seats = r.seats.filter(s => s.ws); for (const s of r.seats) s.look = -1; deal(r); lobby(r); }
const state = (r, you) => ({ t: 'state', G: r.G, you, seq: r.seq });
const opening = G => G.phase === 'throw', may = (G, i) => G.turn === i;
/** This player's screen is ready for the shot: the 20 seconds start now, and the others see them too. */
function begin(r, i) {
  const G = r.G, k = r.seq + ':' + i; if (r.begun.has(k) || r.brawl || r.duel || !may(G, i)) return; r.begun.add(k); clock(r, 0);
  all(r, { t: 'clock', seq: r.seq, ms: TURN }, r.seats[i].ws);
}
function shot(r, a, p, e, auto) {
  const G = r.G, b = mine(G); setCourt(r.kind, r.map, r.G?.sky); b.rest = false; aimedAt(G, a); launch(b, a, p, e, opening(G)); play(r, { a, p, e, auto });
}
function play(r, how) {
  const G = r.G, who = G.turn; let n = 0, broke = null;
  while (step(G.balls, 1 / 120, (x, y, v, c) => { touched(G, x, y); const hit = damage(G, x, y, v, c); if (hit?.broken) broke = hit.who; }, G.stones) && n++ < 7200) crossed(G); crossed(G);
  const foe = broke == null ? null : hunters(G, broke)[0]?.who ?? who; const ev = settle(G); r.seq++; clearTimeout(r.bell); r.brawl = G.pend == null ? null : { a: foe, b: broke, seq: r.seq, step: 'ask', votes: G.players.map(() => null) }; r.begun.clear(); all(r, { t: 'shot', seq: r.seq, who, ...how, ev, foe, after: G }); if (G.over) { clearTimeout(r.timer); finished(r); } else clock(r, n / 120 * 1000 + 2500);
  const f = r.brawl; if (f) r.bell = r.seats[broke].bot ? setTimeout(() => { if (r.brawl === f) ballot(r); }, n / 120 * 1000 + 5000) : setTimeout(() => ruling(r, false), n / 120 * 1000 + (r.seats[broke].ws ? 16000 : 4000)); // a computer player always asks
}
/** A broken marble: its player may ask for a fight with whoever went for it most, and the others vote. The winner of the fight gets life for the marble. */
function ruling(r, go) { const f = r.brawl; if (!f) return; clearTimeout(r.bell); r.brawl = null; all(r, { t: 'fight', seq: f.seq, votes: f.votes, done: true, go }); if (go) duel(r, f); else prize(r, null, 2500); }
/** The fight is over, or there was none: the match goes on. */
function prize(r, win, ms) { const G = r.G; if (!G || G.over || G.pend == null) return; setCourt(r.kind, r.map, r.G?.sky); const from = r.seq, v = verdict(G, win); r.seq++; r.begun.clear(); all(r, { t: 'verdict', from, seq: r.seq, ...v, G }); if (G.over) { clearTimeout(r.timer); finished(r); } else clock(r, ms); }
/** The fight itself. Both players send their moves; a player who is away is played by the computer. */
function duel(r, f) {
  clearInterval(r.ring); const G = r.G, D = newDuel(3.7, [f.a, f.b].map(p => r.seats[p].char)), dt = 1 / 30, tell = ev => all(r, { t: 'duel', seq: f.seq, D, ev }); let n = 0; r.duel = { D, a: f.a, b: f.b, seq: f.seq, fresh: true };
  r.ring = setInterval(() => { if (r.G !== G) return clearInterval(r.ring); [f.a, f.b].forEach((p, s) => { if (!r.seats[p]?.ws) { if (brain(D, s, dt)) r.duel.fresh = true; } }); const ev = tickDuel(D, dt); if (ev.length || r.duel.fresh || ++n % 8 === 0) { r.duel.fresh = false; tell(ev); } if (D.over) { clearInterval(r.ring); r.duel = null; prize(r, D.lose === 2 ? null : D.lose ? f.a : f.b, 11000); } }, 1000 / 30);
}
function stopDuel(r) { clearInterval(r.ring); if (r.duel) { all(r, { t: 'duel', seq: r.duel.seq, stop: true }); r.duel = null; } }
function tally(r) { const f = r.brawl; if (!f) return; const yes = f.votes.filter(v => v === true).length, no = f.votes.filter(v => v === false).length; if (r.seats.every((s, i) => i === f.b || !s.ws || f.votes[i] != null)) ruling(r, yes > no); else all(r, { t: 'fight', seq: f.seq, votes: f.votes }); }
function ballot(r) { const f = r.brawl; f.step = 'vote'; clearTimeout(r.bell); r.bell = setTimeout(() => ruling(r, f.votes.filter(v => v === true).length > f.votes.filter(v => v === false).length), 15000); tally(r); }
function wish(r, i, m) {
  const f = r.brawl; if (!f || m.seq !== f.seq || typeof m.yes !== 'boolean') return;
  if (f.step === 'ask' && i === f.b) { if (!m.yes) return ruling(r, false); ballot(r); }
  else if (f.step === 'vote' && i !== f.b && f.votes[i] == null) { f.votes[i] = m.yes; tally(r); }
}
/** A player who is away or takes too long gets a shot from the computer, so the others never wait for ever. */
function clock(r, playing) {
  clearTimeout(r.timer); const G = r.G, seq = r.seq; if (G.pend != null) return; /* a fight is on: the match waits */ const here = r.seats.some((s, i) => s.ws && may(G, i)); r.free = Date.now() + playing;
  r.timer = setTimeout(() => { if (r.G !== G || r.seq !== seq || G.over) return; if (!r.seats.some(s => s.ws)) return clock(r, 5000); setCourt(r.kind, r.map, r.G?.sky); const s = think(forAI(G), 1); shot(r, s.a, s.p, s.e, true); }, playing + (here ? TURN + LAG : r.seats[G.turn]?.bot ? Math.min(AWAY, 1500) : AWAY));
}

const wss = new WebSocketServer({ server: srv, maxPayload: 4096, verifyClient: ({ origin, req }) => { try { return !origin || new URL(origin).host === req.headers.host; } catch { return false; } } });
wss.on('connection', ws => {
  let n = 0, wrong = 0; const calm = setInterval(() => { n = 0; if (!ws.live) return ws.terminate(); ws.live = false; ws.ping(); }, 15000); ws.live = true; ws.on('pong', () => { ws.live = true; }); ws.on('error', () => {});
  ws.on('message', d => {
    if (++n > 600) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; const r = ws.room, me = r ? r.seats.findIndex(s => s.ws === ws) : -1;
    if (!r && m.t === 'create') { if (rooms.size >= 200) return send(ws, { t: 'no', why: 'The server is full' }); return create(ws, m); }
    if (!r && m.t === 'quick') { // any open room that still waits for players, the fullest first; none: a new open one
      const q = [...rooms.values()].filter(q => q.open && !live(q) && q.seats.some(s => s.ws) && q.seats.filter(s => s.ws).length < limit(q)).sort((a, b) => b.seats.filter(s => s.ws).length - a.seats.filter(s => s.ws).length)[0];
      if (q) return enter(q, m, ws); if (rooms.size >= 200) return send(ws, { t: 'no', why: 'The server is full' }); return create(ws, { ...m, open: true });
    }
    if (!r && m.t === 'join') {
      if (wrong > 15) return ws.close(); const q = rooms.get(clean(m.code, 8).toUpperCase()); if (!q) { wrong++; return send(ws, { t: 'no', why: 'No room has that code. Check it with your friend.' }); }
      let back = q.seats.findIndex(s => s.key && s.key === m.key && !(m.soft && s.ws)); // m.soft: the key is from another window of this browser, which may still be playing
      if (back < 0 && live(q)) { const name = (clean(m.name, 14) || 'Player').toLowerCase(); back = q.seats.findIndex(s => !s.bot && !s.ws && s.name.toLowerCase() === name); } // the same name on another phone or browser: the empty place of that player
      if (back >= 0) { q.seats[back].key ||= randomUUID(); clearTimeout(q.end); const old = q.seats[back].ws; q.seats[back].ws = ws; if (old && old !== ws) { old.room = null; old.close(); } sit(q, back, ws); if (q.G && !q.G.over) { send(ws, state(q, back)); if (may(q.G, back)) clock(q, 0); } return; }
      if (q.G && !q.G.over) return send(ws, { t: 'no', why: 'That match has already started. If you were playing in it, type the same name as before. New players can join when it ends.' }); return enter(q, m, ws);
    }
    if (me < 0) return; const G = r.G, on = live(r);
    if (m.t === 'set' && me === host(r) && !on) { set(r, m); return lobby(r); }
    if (m.t === 'team' && !on && r.size && r.teams === 'pick' && (m.team === 0 || m.team === 1)) { // choose a team; the host can also move the others, and a full team then gives somebody back
      const who = me === host(r) && Number.isInteger(m.who) ? m.who : me, s = persons(r)[who]; if (!s || s.team === m.team) return; if (inTeam(r, m.team) >= r.size) { if (me !== host(r)) return send(ws, { t: 'note', text: 'That team is full. The host can swap players.' }); persons(r).findLast(q => q.team === m.team).team = s.team; } s.team = m.team; return lobby(r);
    }
    if (m.t === 'pick' && !on) { if (free(r, 'look', m.look, MARBLES, me)) r.seats[me].look = m.look; if (free(r, 'char', m.char, CHARACTERS, me)) r.seats[me].char = m.char; return lobby(r); }
    if (m.t === 'start' && me === host(r) && !on) return start(r);
    if (m.t === 'leave') { drop(ws); return send(ws, { t: 'left' }); }
    if (m.t === 'fight') return wish(r, me, m);
    if (m.t === 'punch') { const f = r.duel, s = !f || m.seq !== f.seq ? -1 : me === f.a ? 0 : me === f.b ? 1 : -1; if (s >= 0 && order(f.D, s, m.move, m.v)) f.fresh = true; return; }
    if (m.t === 'sync' && on) return send(ws, state(r, me)); if (m.t === 'ready' && on && m.seq === r.seq) return begin(r, me);
    if (on && G.turn === me && m.t === 'aim') return all(r, { t: 'aim', who: me, a: num(m.a, -100, 100), p: num(m.p, 0, 1), e: num(m.e, 0, 1.2) }, ws);
    if (on && G.pend == null && may(G, me) && m.t === 'shoot' && m.seq === r.seq) { return shot(r, num(m.a, -100, 100), num(m.p, .05, 1), num(m.e, 0, 1.2), false); }
  });
  ws.on('close', () => { clearInterval(calm); drop(ws); });
});
function create(ws, m) { const q = { code: newCode(), seats: [], kind: 'hole', goal: 30, map: 'village', size: 0, teams: 'pick', open: false, G: null, seq: 0 }; set(q, m); q.seats.push(person(q, m, ws)); deal(q); rooms.set(q.code, q); sit(q, 0, ws); }
function enter(q, m, ws) { q.seats = q.seats.filter(s => s.ws); if (q.seats.length >= limit(q)) return send(ws, { t: 'no', why: `That room is full (${limit(q)} players)` }); q.G = null; q.seats.push(person(q, m, ws)); deal(q); sit(q, q.seats.length - 1, ws); }
function set(r, m) {
  if (typeof m.map === 'string' && Object.hasOwn(MAPS, m.map)) r.map = m.map; if (typeof m.open === 'boolean') r.open = m.open; if (m.teams === 'pick' || m.teams === 'random') r.teams = m.teams;
  if (SIZES.includes(m.size) && (!m.size || m.size * 2 >= persons(r).length)) r.size = m.size; // never too small for the people who are already here
  deal(r);  if (['hole', 'ring', 'pits'].includes(m.kind)) r.kind = m.kind; if (Number.isFinite(m.goal)) r.goal = goalOf(m.goal); }
function drop(ws) { // during a match the seat is kept, so a player who left or lost the connection can come back
  const r = ws.room; if (!r) return; ws.room = null; const i = r.seats.findIndex(s => s.ws === ws); if (i < 0) return; const on = live(r); if (on) { r.seats[i].ws = null; if (may(r.G, i) && !r.seats.some((s, k) => s.ws && may(r.G, k))) clock(r, Math.max(0, r.free - Date.now())); } else r.seats.splice(i, 1);
  if (!on) stopDuel(r);
  if (r.brawl) { if (!on || i === r.brawl.b) ruling(r, false); else if (r.brawl.step === 'vote') tally(r); }
  if (!persons(r).length) { clearTimeout(r.timer); clearTimeout(r.bell); clearInterval(r.ring); rooms.delete(r.code); } else { lobby(r); gone(r); }
}
srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try: PORT=8001 npm start` : e.message); process.exit(1); });
srv.listen(port, local ? '127.0.0.1' : '0.0.0.0', () => { console.log(`Goli Gundu is running\n  This computer:   http://localhost:${port}`); if (lanIP()) console.log(`  On your network: http://${lanIP()}:${port}`); });
