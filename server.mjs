// Goli Gundu server: gives out the game and runs online matches. The match itself is played here,
// with the same rules and physics as in the browser, so every screen agrees.
//   npm start            friends on your network can join
//   npm run start:local  this computer only
import http from 'http'; import zlib from 'zlib'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { createHash, randomInt, randomUUID } from 'crypto'; import { fileURLToPath } from 'url'; import { WebSocketServer } from 'ws';
import { setCourt, step, launch, MAPS } from './src/physics.js';
import { PEOPLE } from './src/people.js';
import { party, fits } from './src/party.js';
import { newGame, mine, forAI, sweep, KINDS as GAMES, touched, damage, settle, aimedAt, rivalOf, verdict, goalOf, hitOf, hitFor, MARBLES, CHARACTERS, SHOT, ROOM_SIZES, leave, comeBack, STEEP, skip } from './src/rules.js';
import { QUICK, tidy } from './src/words.js';
import { makeThinkers } from './thinker.mjs';
import { makeRanking, makeQueue, whoIs, results, MODES } from './battle.mjs';
import { newDuel, order, tickDuel, brain, LIMIT } from './src/duel.js';
const dir = path.dirname(fileURLToPath(import.meta.url)), local = process.argv.includes('--local'), port = +(process.env.PORT || 8000);
const TURN = +(process.env.TURN_MS || SHOT * 1000), LAG = Math.min(TURN, 6000), AWAY = Math.min(TURN, 4000), GONE = Math.min(TURN, 8000), /* connected, but the game is not on their screen */ SEATS = 20, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/game.js': 'game.js', '/game.css': 'game.css' }, KINDS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', woff2: 'font/woff2', woff: 'font/woff' }; // these and the pictures and letters in assets/: nothing else in the folder is served
/** A file and a short mark of its content; it is read again only when it has changed. */
const kept = new Map(), mark = d => createHash('sha1').update(d).digest('base64url').slice(0, 12);
/** What `npm run build` has packed as tightly as possible (too slow to do here). Only used when exactly this file comes out of it. */
function packed(at, d) { try { const b = fs.readFileSync(at + '.br'); return zlib.brotliDecompressSync(b).equals(d) ? b : null; } catch { return null; } }
function file(name) {
  const at = path.join(dir, name), t = fs.statSync(at).mtimeMs, k = kept.get(name); if (k?.t === t && name !== 'index.html') return k; let d = fs.readFileSync(at);
  if (name === 'index.html') d = Buffer.from(String(d).replace(/(href|src)="(game\.(?:css|js))"/g, (_, a, n) => `${a}="${n}?v=${file(n).tag}"`)); // the page names the version it needs, so a browser can keep the big files until there is a new one
  const f = { t, d, tag: mark(d) }; if (/\.(html|js|css)$/.test(name)) f.br = packed(at, d) || zlib.brotliCompressSync(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: name === 'index.html' ? 5 : 9 } }); /* a quarter of the size on the way */ kept.set(name, f); return f;
}
let lan = null, lanAt = 0;
/** The address in the home network. Looked up every 10 seconds at most: it goes out with every change in a room. */
const lanIP = () => { if (local) return null; if (!lanAt || Date.now() - lanAt > 10000) { lanAt = Date.now(); lan = Object.entries(os.networkInterfaces()).filter(([n]) => !/^(docker|br-|veth|virbr)/.test(n)).flatMap(([, a]) => a).find(a => a.family === 'IPv4' && !a.internal)?.address; } return lan; };

const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0]; if (u === '/online' && q.url.includes('room=')) { // may this browser go back to its place in a match?
    const w = new URLSearchParams(q.url.split('?')[1]), o = rooms.get(clean(w.get('room'), 8).toUpperCase()), s = o && live(o) && o.seats.find(s => s.key && s.key === w.get('key') && !s.ws); r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end(JSON.stringify({ goli: 1, back: !!s, name: s?.name })); }
  if (u === '/online') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end('{"goli":1}'); }
  if (u === '/ranking') { // the Top 100 of each kind of battle; ?me= marks the own line
    ranking.show(clean(new URLSearchParams(q.url.split('?')[1]).get('me'), 128)).then(d => { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(d)); }, () => { r.writeHead(503); r.end(); }); return; }
  const name = Object.hasOwn(FILES, u) ? FILES[u] : /^\/assets\/[\w-]+\.(webp|woff2?)$/.test(u) ? u.slice(1) : null; let f; try { f = name && file(name); } catch {} if (!f) { r.writeHead(404); return r.end(); }
  const own = u.startsWith('/assets/') || q.url.split('?')[1] === 'v=' + f.tag, head = { etag: `"${f.tag}"`, 'cache-control': own ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (q.headers['if-none-match']?.includes(f.tag)) { r.writeHead(304, head); return r.end(); } const br = f.br && /\bbr\b/.test(q.headers['accept-encoding'] || ''); if (f.br) head.vary = 'accept-encoding'; if (br) head['content-encoding'] = 'br'; r.writeHead(200, { ...head, 'content-type': KINDS[name.split('.').pop()] }); r.end(br ? f.br : f.d);
});

// ---------- rooms ----------
const ranking = makeRanking(dir), ponder = makeThinkers(), rooms = new Map(), send = (ws, m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)), all = (r, f, but) => { const same = typeof f === 'function' ? null : JSON.stringify(f); /* packed once for everybody */ r.seats.forEach((s, i) => { if (s.ws && s.ws !== but) same == null ? send(s.ws, f(i)) : s.ws.readyState === 1 && s.ws.send(same); }); };
const clean = (v, n) => String(v ?? '').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0, n), num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a;
const live = r => !!r.G && !r.G.over, limit = r => r.size ? r.size * 2 : SEATS, persons = r => r.seats.filter(s => !s.bot), inTeam = (r, t) => persons(r).filter(s => s.team === t).length;
/** The host is who opened the room, also while they are offline in a match. Somebody else gets it only by asking (see petition), or when the host has no place in the room any more. */
const host = r => { let i = r.seats.findIndex(s => s.key && s.key === r.boss); if (i < 0) { i = r.seats.findIndex(s => s.ws); if (i >= 0) r.boss = r.seats[i].key; } return i; }, lobby = r => all(r, i => ({ t: 'room', code: r.code, you: i, host: host(r), kind: r.kind, goal: r.goal, hit: r.hit || hitFor(r.size ? limit(r) : persons(r).length + bots(r), r.kind), auto: !r.hit, map: r.map, size: r.size, teams: r.teams, open: r.open, battle: r.battle, bots: bots(r), time: r.time, limit: limit(r), playing: live(r), ask: asked(r), lan: lanIP() && `http://${lanIP()}:${port}`, players: (live(r) ? r.seats : persons(r)).map(s => ({ name: s.name, look: s.look, char: s.char, on: !!s.ws || !!s.bot, bot: s.bot, cut: s.cut, team: r.size && (live(r) || r.teams === 'pick') ? s.team : null })) }));
/** Everybody without a place in a team goes to the smaller one. With random teams nobody has a place before the match. */
function deal(r) { for (const s of persons(r)) if (!r.size || r.teams === 'random') s.team = null; if (r.size && r.teams === 'pick') { const n = [0, 0]; for (const s of persons(r)) if (s.team != null && n[s.team] < r.size) n[s.team]++; else s.team = null; for (const s of persons(r)) if (s.team == null) n[s.team = n[1] < n[0] ? 1 : 0]++; } }
/** How many places the host gives to computer players when there are no teams: a friend who comes in always gets a place before them. */
const bots = r => r.size ? 0 : Math.max(0, Math.min(Math.max(r.bots, r.kind === 'zombie' ? 3 - persons(r).length : 0), SEATS - persons(r).length)); // one zombie needs at least two others
/** Random teams, and computer players on the empty places: all of them with teams, else as many as the host wants. */
function fill(r) {
  const s = r.seats; if (r.size && r.teams === 'random') { const l = s.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = randomInt(i + 1); [l[i], l[j]] = [l[j], l[i]]; } const first = randomInt(2); l.forEach((i, k) => { s[i].team = (k + first) % 2; }); }
  const spare = (key, n) => { let v; do v = randomInt(n); while (s.some(q => q[key] === v)); return v; };
  const add = team => { const char = spare('char', CHARACTERS); let name = PEOPLE[char].name; if (s.some(q => q.name === name)) name += ' 2'; s.push({ name, look: spare('look', MARBLES), char, team, ws: null, key: null, bot: true }); };
  if (!r.size) for (let k = bots(r); k > 0; k--) add(null); else for (const team of [0, 1]) for (let k = inTeam(r, team); k < r.size; k++) add(team);
  if (r.kind === 'boss') { add(null); Object.assign(s.at(-1), { name: 'Giant', giant: true }); }
}
function newCode() { let c; do c = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; }
const free = (r, key, v, n, me = -1) => Number.isInteger(v) && v >= 0 && v < n && !r.seats.some((s, i) => i !== me && !s.bot && s[key] === v);
function freeName(r, v, own) { // two players in a room never have the same name
  let name = clean(v, 14) || 'Player'; if (/^you$/i.test(name)) name = 'Player'; const base = name; for (let k = 2; r.seats.some(s => s !== own && s.name === name); k++) name = `${base.slice(0, 14 - `${k}`.length - 1).trim()} ${k}`; return name;
}
/** A name must be typed: nobody comes into a room without one. */
const nameless = (m, ws) => { const v = clean(m.name, 14); if (v && !/^you$/i.test(v)) return false; send(ws, { t: 'no', why: 'Type your name first' }); return true; };
function person(r, m, ws) { // a free name and character; the marble is picked in the room
  const name = freeName(r, m.name);
  let char = m.char; for (let k = 0; !free(r, 'char', char, CHARACTERS); k++) char = k;
  return { name, look: -1, char, ws, key: randomUUID() };
}
function sit(r, i, ws) { ws.room = r; ws.key = r.seats[i].key; send(ws, { t: 'in', code: r.code, key: ws.key }); lobby(r); }
function gone(r) { if (r.seats.some(s => s.ws)) return; clearTimeout(r.end); r.end = setTimeout(() => { if (!r.seats.some(s => s.ws)) { clearTimeout(r.timer); bell(r); clearInterval(r.ring); clearTimeout(r.askEnd); rooms.delete(r.code); } }, 120000); }

// ---------- questions to the others: may the host remove a player, may somebody else be the host, may a removed player come back ----------
const ASK = +(process.env.ASK_MS || 15000), told = (r, title, text = '') => all(r, { t: 'told', title, text }), seatOf = (r, key) => r.seats.findIndex(s => s.key && s.key === key);
/** Who answers: a host who is here decides about their own place; otherwise everybody who is online, except who asks and who it is about. */
function voters(r) { const a = r.ask, h = host(r); if (a.kind !== 'kick' && r.seats[h]?.ws) return [h]; return r.seats.map((s, i) => i).filter(i => r.seats[i].ws && !r.seats[i].cut && !r.seats[i].wait && r.seats[i].key !== a.by && (a.kind !== 'kick' || r.seats[i].key !== a.who)); }
const asked = r => { const a = r.ask; if (!a) return null; const v = voters(r); return { id: a.id, kind: a.kind, on: a.on, by: seatOf(r, a.by), who: seatOf(r, a.who), voters: v, votes: v.map(i => a.votes[r.seats[i].key] ?? null), ms: Math.max(0, a.end - Date.now()), of: a.of || ASK }; };
/** While the others vote about somebody the match stands still: no clock runs and nobody shoots. A shot that was already on its way still counts. */
const halted = r => r.ask?.kind === 'kick' && live(r), frozen = r => halted(r) && Date.now() - r.ask.at > 700;
function petition(r, me, m) {
  if (r.battle) return; const h = host(r), s = m.kind === 'kick' ? r.seats[m.who] : r.seats[me], own = r.seats[me]; if (m.kind === 'kick' ? me !== h || !live(r) || !Number.isInteger(m.who) || !s || s.bot || s.cut || m.who === me : m.kind !== 'host' || me === h) return;
  if (m.kind === 'kick' && (r.brawl || r.duel || r.G.pend != null)) return send(own.ws, { t: 'note', text: 'Wait until the fight is over' });
  if (m.kind === 'kick' && s.ws && !r.seats.some((q, i) => q.ws && i !== me && q !== s)) return send(own.ws, { t: 'note', text: 'Nobody else is here to vote, so nobody can be kicked' }); // two players: the host alone may not throw the other one out
  if (r.ask) return send(own.ws, { t: 'note', text: 'Another question is still open. Wait a moment.' }); const k = m.kind + own.key + s.key + !!r.seats[h]?.ws; /* a no from the host does not count when the others answer */ if (Date.now() < (r.no?.[k] || 0)) return send(own.ws, { t: 'note', text: 'They said no just now. Try again in half a minute.' });
  r.ask = { id: randomUUID(), kind: m.kind, on: m.kind === 'kick' && !!s.ws, by: own.key, who: s.key, votes: {}, at: Date.now(), end: Date.now() + ASK, k }; if (halted(r)) { r.held = Math.max(0, r.until - Date.now()); clearTimeout(r.timer); } clearTimeout(r.askEnd); r.askEnd = setTimeout(() => counted(r, true), ASK); counted(r);
}
/** Somebody who was removed is here again with the room code: the host is asked whether they may play (if the host is away, the others). One question at a time; until then they only watch. */
const refused = (r, name) => Date.now() < (r.no?.['back' + name.toLowerCase()] || 0), NOT_YET = 'The host said no just now. Ask again in half a minute.';
function knock(r) {
  if (r.ask) return; const s = r.seats.find(s => s.wait && s.ws); if (!s) return; const of = ASK * 2;
  r.ask = { id: randomUUID(), kind: 'back', by: s.key, who: s.key, votes: {}, at: Date.now(), end: Date.now() + of, of, k: 'back' + s.name.toLowerCase() }; clearTimeout(r.askEnd); r.askEnd = setTimeout(() => counted(r, true), of); counted(r);
}
/** They may: at a moment when no marble rolls and nobody fights they get their marble back. */
function welcome(r, s) {
  const i = r.seats.indexOf(s), G = r.G; if (i < 0 || !s.cut || !live(r)) return; if (r.brawl || r.duel || G.pend != null || Date.now() < r.free) return void setTimeout(() => welcome(r, s), 250);
  s.cut = false; if (!G.players[i].cut) return lobby(r); /* was not out yet */ comeBack(G, i); all(r, { t: 'gone', i, seq: r.seq, now: G }); told(r, `${s.name} plays again`, G.players[i].out ? 'Their marble was broken, so they watch this match' : 'Their marble is back where it was'); lobby(r);
}
/** Looks at the answers after every change: enough of them, or the time is up. */
function counted(r, late = false) {
  const a = r.ask; if (!a) return; const by = r.seats[seatOf(r, a.by)], who = r.seats[seatOf(r, a.who)], stop = () => { const was = halted(r); clearTimeout(r.askEnd); r.ask = null; if (was && r.G.pend == null) clock(r, Math.max(0, r.free - Date.now()), r.held); }; // the clock goes on where it stood
  if (!by?.ws || !who || (a.kind === 'kick' && (!live(r) || (who.ws && !a.on)))) { stop(); if (a.kind === 'kick' && who?.ws && live(r)) told(r, `${who.name} is back`, 'Nobody is removed'); lobby(r); return knock(r); }
  const v = voters(r), said = v.map(i => a.votes[r.seats[i].key]), yes = said.filter(x => x === true).length, no = said.filter(x => x === false).length;
  if ((!v.length && !(a.on && who.ws)) || (v.length && yes > v.length / 2) || (late && yes > no)) { /* more than half of all ends it at once; when the time is over the votes given so far decide */ stop(); if (a.kind === 'host') { r.boss = by.key; told(r, `${by.name} is the host now`); } else if (a.kind === 'back') { by.wait = false; if (live(r)) welcome(r, by); else told(r, `${by.name} is back`); } else { who.cut = true; who.key = null; const ws = who.ws; if (ws) { drop(ws); send(ws, { t: 'no', why: 'The other players voted you out of this match. You can come back with the room code: if the host says yes, you play again.' }); } quit(r); } }
  else if (a.kind === 'back' && (late || no >= v.length / 2)) { stop(); (r.no ||= {})[a.k] = Date.now() + 30000; const ws = by.ws; by.wait = false; drop(ws); by.key = null; (r.outs ||= new Set()).add(ws.key); send(ws, { t: 'no', why: no ? 'The host did not let you back in. You can ask again in half a minute.' : 'The host did not answer. You can ask again in half a minute.' }); }
  else if (late || no >= v.length / 2 || !v.length) { stop(); (r.no ||= {})[a.k] = Date.now() + 30000; told(r, a.kind === 'host' ? `${by.name} does not become the host` : `${who.name} stays in the match`, no ? 'The answer was no' : 'Nobody answered in time'); }
  lobby(r); knock(r);
}
function answer(r, me, m) { const a = r.ask; if (!a || m.id !== a.id || typeof m.yes !== 'boolean' || !voters(r).includes(me)) return; a.votes[r.seats[me].key] ??= m.yes; counted(r); }
/** Takes removed players out of the match, at a moment when no marble rolls and nobody fights. */
function quit(r) {
  clearTimeout(r.quit); const G = r.G; if (!live(r)) return; if (r.brawl || r.duel || G.pend != null || Date.now() < r.free) { r.quit = setTimeout(() => quit(r), 250); return; } setCourt(r.kind, r.map, G.sky, G.hole); const was = G.turn;
  r.seats.forEach((s, i) => { if (!s.cut || G.players[i].cut || G.over) return; leave(G, i); told(r, `${s.name} was removed`, 'Their marble is out of the match'); all(r, { t: 'gone', i, seq: r.seq, ...(G.over ? { G } : party(r.kind) || G.hole ? { now: G } : {}) }); });
  if (G.over) { clearTimeout(r.timer); finished(r); } else if (G.turn !== was) clock(r, 0);
}

/** The chat: a message is handed on to the others and never kept. In a match it goes to everybody or to the own team. Where strangers meet only the ready phrases count. */
function talk(r, me, m, ws) {
  const now = Date.now(), own = r.seats[me], on = live(r), text = Number.isInteger(m.q) ? QUICK[m.q] : typeof m.text === 'string' && !r.open && !r.battle ? tidy(m.text) : ''; if (!text) return;
  ws.said = (ws.said || []).filter(t => now - t < 8000); if (ws.said.length >= 5) return send(ws, { t: 'chat', slow: true, text: Number.isInteger(m.q) ? '' : text }); ws.said.push(now);
  const team = on && r.size && m.team === true; r.seats.forEach((s, i) => { if (s.ws && (!team || s.team === own.team)) send(s.ws, { t: 'chat', where: team ? 'team' : on ? 'game' : 'room', name: own.name, own: i === me, text }); });
}
/** One timer for the questions before a fight. Without `f` it is taken away. */
function bell(r, f, ms) { clearTimeout(r.bell); r.bell = f && setTimeout(f, ms); }

// ---------- the match ----------
function start(r) {
  r.seats = r.seats.filter(s => s.ws); if (r.seats.length + bots(r) < (r.kind === 'boss' || r.kind === 'king' ? 1 : 2) || /* there the computer fills the other places */ r.seats.some(s => s.look < 0)) return lobby(r); // everybody must have picked a marble
  deal(r); fill(r); setCourt(r.kind, r.map); r.G = newGame(r.kind, r.seats.map(s => ({ name: s.name, look: s.look, char: s.char, ai: !!s.bot, ...(s.giant ? { boss: true } : {}), ...(r.size ? { team: s.team } : {}) })), r.goal, r.map, r.hit); r.seq = 0; r.brawl = null; r.begun = new Set(); bell(r); stopDuel(r); lobby(r); all(r, i => state(r, i)); clock(r, 0);
}
/** The match is over: back to the room. Everybody picks a marble again to say they are ready; those who left lose their place. */
function finished(r) { if (r.battle) return scored(r); if (r.seats.some(s => s.ws)) r.seats = r.seats.filter(s => s.ws); for (const s of r.seats) { s.look = -1; s.cut = false; } deal(r); if (r.ask) counted(r); lobby(r); }
// ---------- how many can play at once ----------
/** Places in all rooms, computer players too (their shots are also worked out here), and who waits for a battle. Then no new room opens; friends still come into a room that is open, and nobody loses a match. */
const PLAYERS = +(process.env.MAX_PLAYERS || 3000), FULL = 'The server is full. Try again in a few minutes.';
const full = () => { let n = queue.size(); for (const r of rooms.values()) n += live(r) ? r.seats.length : Math.max(persons(r).length + bots(r), r.size * 2); return n >= PLAYERS; };
// ---------- online battles: battle.mjs finds the players, the match is one like any other ----------
/** Seconds for somebody who went away to come back to a battle. */
const BACK_MS = +(process.env.BACK_MS || 45000), queue = makeQueue({ begin: battle, send });
function battle(mode, list) {
  const maps = Object.keys(MAPS), size = MODES[mode], r = { code: newCode(), seats: [], kind: 'hole', goal: 30, hit: 0, map: maps[randomInt(maps.length)], size: size > 1 ? size : 0, teams: 'pick', open: false, battle: mode, bots: 0, time: 'day', G: null, seq: 0 };
  const mix = [...list]; for (let i = mix.length - 1; i > 0; i--) { const j = randomInt(i + 1); [mix[i], mix[j]] = [mix[j], mix[i]]; }
  mix.forEach((q, i) => { const s = person(r, q, q.ws); s.uid = q.uid; s.team = r.size ? i % 2 : null; r.seats.push(s); }); r.seats.forEach((s, i) => { const q = mix[i]; let v = q.look; for (let k = 0; !free(r, 'look', v, MARBLES, i); k++) v = k; s.look = v; });
  r.boss = r.seats[0].key; rooms.set(r.code, r); for (const s of r.seats) { s.ws.room = r; s.ws.key = s.key; send(s.ws, { t: 'in', code: r.code, key: s.key }); } start(r); return true;
}
/** The battle is over: the scores are written, and everybody hears what they got. The room is not used again. */
function scored(r) {
  if (r.counted) return; r.counted = true; const l = r.seq < 4 ? [] : results(r.G, r.seats); /* nothing for a match that ended before it began */ ranking.add(r.battle, l.map(({ seat, ...q }) => q));
  r.seats.forEach((s, i) => { clearTimeout(s.gone); const q = l.find(q => q.seat === i); if (s.ws) send(s.ws, { t: 'score', mode: r.battle, points: q?.points ?? 0, broken: q?.broken ?? 0, won: !!q?.wins, short: !q }); }); lobby(r);
}
/** Somebody left a battle: after a while the match goes on without them. */
function away(r, s) { clearTimeout(s.gone); s.gone = setTimeout(() => { if (s.ws || s.cut || !live(r)) return; s.cut = true; s.key = null; quit(r); lobby(r); }, BACK_MS); }
/** The place of this player in a battle that is still going on. */
const fighting = uid => { for (const r of rooms.values()) if (r.battle && live(r)) { const i = r.seats.findIndex(s => s.uid === uid && !s.cut); if (i >= 0) return [r, i]; } return null; };
async function wantBattle(ws, m) {
  if (!Object.hasOwn(MODES, m.mode) || nameless(m, ws) || ws.asks) return; ws.asks = true; ws.gaveUp = false; let uid = null, why = 'Your login is not valid any more. Log in again.'; try { uid = await whoIs(m.token); } catch { why = 'The login could not be checked. Try again in a moment.'; } ws.asks = false;
  if (ws.readyState !== 1 || ws.room || ws.gaveUp) return; if (!uid) return send(ws, { t: 'no', why }); const old = fighting(uid); if (old) return takeSeat(...old, ws); if (full()) return send(ws, { t: 'no', why: FULL });
  queue.join(m.mode, { ws, uid, name: clean(m.name, 14), char: m.char, look: m.look });
}
/** Back to the own place in a match. */
function takeSeat(q, back, ws) { const s = q.seats[back]; s.key ||= randomUUID(); s.away = false; clearTimeout(s.gone); clearTimeout(q.end); const old = s.ws; s.ws = ws; if (old && old !== ws) { old.room = null; old.close(); } sit(q, back, ws); counted(q); if (q.G && !q.G.over) { send(ws, state(q, back)); if (may(q.G, back)) clock(q, 0); } }
const state = (r, you) => ({ t: 'state', G: r.G, you, seq: r.seq });
const opening = G => G.phase === 'throw', may = (G, i) => G.turn === i;
/** This player's screen is ready for the shot: the clock starts now, and the others see them too. */
function begin(r, i) {
  const G = r.G, k = r.seq + ':' + i; if (r.begun.has(k) || r.brawl || r.duel || !may(G, i)) return; r.begun.add(k); r.seats[i].away = false; clock(r, 0);
  all(r, { t: 'clock', seq: r.seq, ms: TURN }, r.seats[i].ws);
}
function shot(r, a, p, e, auto) {
  const G = r.G, b = mine(G); setCourt(r.kind, r.map, G.sky, G.hole); b.rest = false; aimedAt(G, a); launch(b, a, p, e, opening(G)); play(r, { a, p, e, auto });
}
function play(r, how) {
  const G = r.G, who = G.turn; let n = 0, broke = null;
  while (step(G.balls, 1 / 120, (x, y, v, c) => { touched(G, x, y); const hit = damage(G, x, y, v, c); if (hit?.broken) broke = hit.who; }, G.stones) && n++ < 7200) sweep(G); sweep(G);
  const ev = settle(G); if (G.pend != null) broke = G.pend; const foe = broke == null ? null : rivalOf(G, broke, who, i => r.seats[i].bot || (r.seats[i].ws && !r.seats[i].away)) ?? who; r.seq++; bell(r); r.brawl = G.pend == null ? null : { a: foe, b: broke, seq: r.seq, step: 'ask', votes: G.players.map(() => null) }; r.begun.clear(); all(r, { t: 'shot', seq: r.seq, who, ...how, ev, foe, after: G }); if (G.over) { clearTimeout(r.timer); finished(r); } else clock(r, n / 120 * 1000 + (ev.boom ? 5200 : 2500));
  const f = r.brawl; if (f) r.seats[broke].bot ? bell(r, () => { if (r.brawl === f) ballot(r); }, n / 120 * 1000 + 5000) : bell(r, () => ruling(r, false), n / 120 * 1000 + (r.seats[broke].ws ? 16000 : 4000)); // a computer player always asks
}
/** A broken marble: its player may ask for a fight with who broke it (or, if they are gone, the next in order), and the others vote. The winner of the fight gets life for the marble. */
function ruling(r, go) { const f = r.brawl; if (!f) return; bell(r); r.brawl = null; all(r, { t: 'fight', seq: f.seq, votes: f.votes, done: true, go }); if (go) duel(r, f); else prize(r, null, f.a, 2500); }
/** The fight is over, or there was none: the match goes on. */
function prize(r, win, rival, ms) { const G = r.G; if (!G || G.over || G.pend == null) return; setCourt(r.kind, r.map, G.sky, G.hole); const from = r.seq, v = verdict(G, win, rival); r.seq++; r.begun.clear(); all(r, { t: 'verdict', from, seq: r.seq, ...v, G }); if (G.over) { clearTimeout(r.timer); finished(r); } else clock(r, ms); }
/** The fight itself. Both players send their moves; a player who is away is played by the computer. */
function duel(r, f) {
  clearInterval(r.ring); const G = r.G, D = newDuel(3.7, [f.a, f.b].map(p => r.seats[p].char)), dt = 1 / 30, tell = ev => all(r, { t: 'duel', seq: f.seq, D, ev }); let n = 0; r.duel = { D, a: f.a, b: f.b, seq: f.seq, fresh: true };
  r.ring = setInterval(() => { if (r.G !== G) return clearInterval(r.ring); [f.a, f.b].forEach((p, s) => { if (!r.seats[p]?.ws) { if (brain(D, s, dt)) r.duel.fresh = true; } }); const ev = tickDuel(D, dt); if (ev.length || r.duel.fresh || ++n % 8 === 0) { r.duel.fresh = false; tell(ev); } if (D.over) { clearInterval(r.ring); r.duel = null; prize(r, D.lose === 2 ? null : D.lose ? f.a : f.b, f.a, 11000); } }, 1000 / 30);
}
function stopDuel(r) { clearInterval(r.ring); if (r.duel) { all(r, { t: 'duel', seq: r.duel.seq, stop: true }); r.duel = null; } }
function tally(r) { const f = r.brawl; if (!f) return; const yes = f.votes.filter(v => v === true).length, no = f.votes.filter(v => v === false).length; if (r.seats.every((s, i) => i === f.b || r.G.players[i].out || !s.ws || f.votes[i] != null)) ruling(r, yes > no); else all(r, { t: 'fight', seq: f.seq, votes: f.votes }); }
function ballot(r) { const f = r.brawl; f.step = 'vote'; bell(r, () => ruling(r, f.votes.filter(v => v === true).length > f.votes.filter(v => v === false).length), 15000); tally(r); }
function wish(r, i, m) {
  const f = r.brawl; if (!f || m.seq !== f.seq || typeof m.yes !== 'boolean') return;
  if (f.step === 'ask' && i === f.b) { if (!m.yes) return ruling(r, false); ballot(r); }
  else if (f.step === 'vote' && i !== f.b && !r.G.players[i].out && f.votes[i] == null) { f.votes[i] = m.yes; tally(r); }
}
/** No shot from this player: the match goes on with the next one. */
function pass(r) { const G = r.G, from = r.seq; setCourt(r.kind, r.map, G.sky, G.hole); const ev = skip(G); r.seq++; r.begun.clear(); all(r, { t: 'skip', from, seq: r.seq, ev, G }); if (G.over) { clearTimeout(r.timer); finished(r); } /* the zone broke the last marble but one */ else clock(r, ev.boom ? 3300 : 600); }
/** A player who is away or takes too long is left out, so the others never wait for ever. Only computer players get their shots from the computer. */
function clock(r, playing, left) {
  clearTimeout(r.timer); const G = r.G, seq = r.seq; if (G.pend != null) return; /* a fight is on: the match waits */ const here = r.seats.some((s, i) => s.ws && may(G, i)); r.free = Date.now() + playing;
  const all = left ?? playing + (here ? r.seats[G.turn].away ? GONE : TURN + LAG : r.seats[G.turn]?.bot ? Math.min(AWAY, 1500) : AWAY); r.until = Date.now() + all; if (halted(r)) { r.held = all; return; }
  const old = () => r.G !== G || r.seq !== seq || G.over;
  r.timer = setTimeout(async () => { if (old()) return; if (!r.seats.some(s => s.ws)) return clock(r, 5000); if (!r.seats[G.turn]?.bot) return pass(r); const s = await ponder(r.kind, r.map, G.sky, forAI(G)); if (old() || G.pend != null || halted(r)) return; /* a question stopped the match: the clock asks again after it */ s ? shot(r, s.a, s.p, s.e, true) : pass(r); }, all);
}

const wss = new WebSocketServer({ server: srv, maxPayload: 4096, verifyClient: ({ origin, req }) => { try { return !origin || new URL(origin).host === req.headers.host; } catch { return false; } } });
wss.on('connection', ws => {
  let n = 0, wrong = 0; const calm = setInterval(() => { n = 0; if (!ws.live) return ws.terminate(); ws.live = false; ws.ping(); }, 15000); ws.live = true; ws.on('pong', () => { ws.live = true; }); ws.on('error', () => {});
  ws.on('message', d => {
    if (++n > 600) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; const r = ws.room, me = r ? r.seats.findIndex(s => s.ws === ws) : -1;
    if (!r && m.t === 'create') { if (full()) return send(ws, { t: 'no', why: FULL }); return create(ws, m); }
    if (!r && m.t === 'quick') { // any open room that still waits for players, the fullest first; none: a new open one
      const q = [...rooms.values()].filter(q => q.open && !live(q) && !q.outs?.has(m.key) && q.seats.some(s => s.ws) && q.seats.filter(s => s.ws).length < limit(q)).sort((a, b) => b.seats.filter(s => s.ws).length - a.seats.filter(s => s.ws).length)[0];
      if (q) return enter(q, m, ws); if (full()) return send(ws, { t: 'no', why: FULL }); return create(ws, { ...m, open: true });
    }
    if (!r && m.t === 'battle') return void wantBattle(ws, m);
    if (!r && m.t === 'leave') { ws.gaveUp = true; return void queue.leave(ws); }
    if (!r && m.t === 'join') {
      if (wrong > 15) return ws.close(); const q = rooms.get(clean(m.code, 8).toUpperCase()); if (!q) { wrong++; return send(ws, { t: 'no', why: 'No room has that code. Check it with your friend.' }); }
      let back = q.seats.findIndex(s => s.key && s.key === m.key && !(m.soft && s.ws)); // m.soft: the key is from another window of this browser, which may still be playing
      if (back < 0 && live(q) && !q.battle) { const name = (clean(m.name, 14) || 'Player').toLowerCase(); const mine = s => !s.bot && !s.ws && s.name.toLowerCase() === name; back = q.seats.findIndex(s => mine(s) && !s.cut); if (back < 0) back = q.seats.findIndex(s => mine(s) && s.cut); } // the same name on another phone or browser: the empty place of that player. Who was removed from the match may come back as well: the host is asked (knock)
      if (back >= 0) { const s = q.seats[back]; if (s.cut && !q.battle) { if (refused(q, s.name)) return send(ws, { t: 'no', why: NOT_YET }); s.wait = true; } takeSeat(q, back, ws); return knock(q); } if (q.battle) return send(ws, { t: 'no', why: 'That is an online battle. Only its own players can go in.' });
      if (q.G && !q.G.over) return send(ws, { t: 'no', why: 'That match has already started. If you were playing in it, type the same name as before. New players can join when it ends.' }); return enter(q, m, ws);
    }
    if (me < 0) return; const G = r.G, on = live(r);
    if (r.battle && /^(set|team|pick|name|start|out)$/.test(m.t)) return; if (m.t === 'set' && me === host(r)) { look(r, m); if (!on) set(r, m); return lobby(r); } // light and graphics may also change during a match
    if (m.t === 'team' && !on && r.size && r.teams === 'pick' && (m.team === 0 || m.team === 1)) { // choose a team; the host can also move the others, and a full team then gives somebody back
      const who = me === host(r) && Number.isInteger(m.who) ? m.who : me, s = persons(r)[who]; if (!s || s.team === m.team) return; if (inTeam(r, m.team) >= r.size) { if (me !== host(r)) return send(ws, { t: 'note', text: 'That team is full. The host can swap players.' }); persons(r).findLast(q => q.team === m.team).team = s.team; } s.team = m.team; return lobby(r);
    }
    if (m.t === 'pick' && !on) { if (free(r, 'look', m.look, MARBLES, me)) r.seats[me].look = m.look; if (free(r, 'char', m.char, CHARACTERS, me)) r.seats[me].char = m.char; return lobby(r); }
    if (m.t === 'name' && !on) { if (!clean(m.name, 14) || /^you$/i.test(clean(m.name, 14))) return lobby(r); r.seats[me].name = freeName(r, m.name, r.seats[me]); return lobby(r); }
    if (m.t === 'out' && me === host(r) && !on) { // before the match the host alone decides; the name must fit too, because the places move up when somebody leaves
      const s = persons(r)[m.who]; if (!s?.ws || s === r.seats[me] || s.name !== m.name) return; const w = s.ws; (r.outs ||= new Set()).add(s.key); drop(w); return send(w, { t: 'no', why: 'The host removed you from this room. You can come back with the room code if the host says yes.' });
    }
    if (m.t === 'start' && me === host(r) && !on) { const w = r.seats.find(s => s.wait && s.ws); return w ? send(ws, { t: 'note', text: `First answer: may ${w.name} come back?` }) : start(r); }
    if (m.t === 'chat') return talk(r, me, m, ws);
    if (m.t === 'away') { r.seats[me].away = m.v === true; if (m.v === true && on && may(G, me) && G.pend == null && r.until - Date.now() > GONE) clock(r, Math.max(0, r.free - Date.now())); return; } // the phone shows something else: the others do not wait long
    if (m.t === 'ask') return petition(r, me, m); if (m.t === 'answer') return answer(r, me, m);
    if (m.t === 'leave') { drop(ws); return send(ws, { t: 'left' }); }
    if (m.t === 'fight') return wish(r, me, m);
    if (m.t === 'punch') { const f = r.duel, s = !f || m.seq !== f.seq ? -1 : me === f.a ? 0 : me === f.b ? 1 : -1; if (s >= 0 && order(f.D, s, m.move, m.v)) f.fresh = true; return; }
    if (m.t === 'sync' && on) return send(ws, state(r, me)); if (m.t === 'ready' && on && m.seq === r.seq) return begin(r, me);
    if (frozen(r) && /^(aim|skip|shoot)$/.test(m.t)) return;
    if (on && G.turn === me && m.t === 'aim') return all(r, { t: 'aim', who: me, a: num(m.a, -100, 100), p: num(m.p, 0, 1), e: num(m.e, 0, STEEP) }, ws);
    if (on && G.pend == null && may(G, me) && m.t === 'skip' && m.seq === r.seq) return pass(r);
    if (on && G.pend == null && may(G, me) && m.t === 'shoot' && m.seq === r.seq) { return shot(r, num(m.a, -100, 100), num(m.p, .05, 1), num(m.e, 0, STEEP), false); }
  });
  ws.on('close', () => { clearInterval(calm); queue.leave(ws); drop(ws); });
});
function create(ws, m) { if (nameless(m, ws)) return; const q = { code: newCode(), seats: [], kind: 'hole', goal: 30, hit: 0, map: 'village', size: 0, teams: 'pick', open: false, bots: 0, time: 'day', G: null, seq: 0 }; set(q, m); q.seats.push(person(q, m, ws)); deal(q); rooms.set(q.code, q); sit(q, 0, ws); }
function enter(q, m, ws) { if (nameless(m, ws)) return; const out = q.outs?.has(m.key); /* was removed here: the host is asked first, and the random search does not bring them here */ if (out && refused(q, clean(m.name, 14))) return send(ws, { t: 'no', why: NOT_YET }); q.seats = q.seats.filter(s => s.ws); if (q.seats.length >= limit(q)) return send(ws, { t: 'no', why: `That room is full (${limit(q)} players)` }); q.G = null; q.seats.push(person(q, m, ws)); deal(q); if (out) { q.seats.at(-1).wait = true; } sit(q, q.seats.length - 1, ws); knock(q); }
/** The light is the same for everybody in the room; only the host chooses it. */
function look(r, m) { if (m.time === 'day' || m.time === 'night') r.time = m.time; }
function set(r, m) {
  if (typeof m.map === 'string' && Object.hasOwn(MAPS, m.map)) r.map = m.map; if (typeof m.open === 'boolean') r.open = m.open; if (m.teams === 'pick' || m.teams === 'random') r.teams = m.teams;
  if (Number.isInteger(m.bots)) r.bots = Math.max(0, Math.min(m.bots, SEATS - persons(r).length));
  if (ROOM_SIZES.includes(m.size) && (!m.size || m.size * 2 >= persons(r).length)) r.size = r.chosen = m.size; // never too small for the people who are already here
  if (GAMES.includes(m.kind)) r.kind = m.kind; { const s = fits(r.kind, r.chosen ?? r.size); /* the teams the host chose come back with the next game that can have them */ r.size = s && ROOM_SIZES.find(k => k >= s && k * 2 >= persons(r).length) || 0; } deal(r); if (Number.isFinite(m.goal)) r.goal = goalOf(m.goal); if (Number.isFinite(m.hit)) r.hit = hitOf(m.hit); }
function drop(ws) { // during a match the seat is kept, so a player who left or lost the connection can come back
  const r = ws.room; if (!r) return; ws.room = null; const i = r.seats.findIndex(s => s.ws === ws); if (i < 0) return; const on = live(r); if (on) { r.seats[i].ws = null; if (r.battle) away(r, r.seats[i]); if (may(r.G, i) && !r.seats.some((s, k) => s.ws && may(r.G, k))) clock(r, Math.max(0, r.free - Date.now())); } else { if (r.seats[i].wait) (r.outs ||= new Set()).add(r.seats[i].key); /* still has to ask */ r.seats.splice(i, 1); }
  if (!on) stopDuel(r);
  if (r.brawl) { if (!on || i === r.brawl.b) ruling(r, false); else if (r.brawl.step === 'vote') tally(r); }
  if (!persons(r).length) { clearTimeout(r.timer); bell(r); clearInterval(r.ring); clearTimeout(r.askEnd); rooms.delete(r.code); } else { if (r.ask) counted(r); lobby(r); gone(r); }
}
srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try: PORT=8001 npm start` : e.message); process.exit(1); });
for (const n of ['game.js', 'game.css']) try { file(n); } catch {} // ready before the first visitor
srv.listen(port, local ? '127.0.0.1' : '0.0.0.0', () => { console.log(`Goli Gundu is running\n  This computer:   http://localhost:${port}`); if (lanIP()) console.log(`  On your network: http://${lanIP()}:${port}`); });
