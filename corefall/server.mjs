// Corefall server: serves the game and passes messages between players in a room.
//   node server.mjs         this computer only
//   node server.mjs --lan   other devices on your Wi-Fi can join too
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { WebSocketServer } from 'ws';
const dir = path.dirname(fileURLToPath(import.meta.url)), lan = process.argv.includes('--lan'), port = +(process.env.PORT || 8200), FILES = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'], '/game.css': ['game.css', 'text/css'] };
const srv = http.createServer((q, r) => { const f = FILES[q.url.split('?')[0]]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-cache' }); fs.createReadStream(path.join(dir, f[0])).pipe(r); });
const rooms = new Map(), SIZE = { solo: 1, duo: 2, squad: 4 }; let next = 1;
const send = (c, m) => c.ws.readyState === 1 && c.ws.send(JSON.stringify(m)), all = (r, m, but) => { const s = JSON.stringify(m); for (const c of r.list) if (c !== but && c.ws.readyState === 1) c.ws.send(s); };
const lobby = r => all(r, { t: 'lobby', code: r.code, mode: r.mode, host: r.list[0]?.id, list: r.list.map(c => ({ id: c.id, name: c.name, hero: c.hero })) });
const text = (v, n) => String(v ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, n);
new WebSocketServer({ server: srv, maxPayload: 65536 }).on('connection', ws => {
  const c = { ws, id: next++, name: 'Player', hero: 'hero', room: null }; let n = 0; const tick = setInterval(() => n = 0, 1000);
  ws.on('message', d => { if (++n > 400) return; let m; try { m = JSON.parse(d); } catch { return; } const r = c.room;
    if (m.t === 'join' && !r) { c.name = text(m.name, 14) || 'Player'; c.hero = text(m.hero, 12); let code = text(m.code, 6).toUpperCase(), q; if (code) { q = rooms.get(code); if (!q) return send(c, { t: 'no', why: 'No room has that code' }); if (q.live) return send(c, { t: 'no', why: 'That match has already started' }); if (q.list.length >= 24) return send(c, { t: 'no', why: 'That room is full' }); } else { do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random() * 23 | 0]).join(''); while (rooms.has(code)); q = { code, mode: SIZE[m.mode] ? m.mode : 'solo', list: [], live: false }; rooms.set(code, q); } c.room = q; q.list.push(c); send(c, { t: 'you', id: c.id }); return lobby(q); }
    if (!r) return; const host = r.list[0] === c;
    if (m.t === 'hero' && !r.live) { c.hero = text(m.hero, 12); return lobby(r); } if (m.t === 'mode' && host && !r.live && SIZE[m.mode]) { r.mode = m.mode; return lobby(r); }
    if (m.t === 'start' && host && !r.live) { r.live = true; const s = SIZE[r.mode]; return all(r, { t: 'start', seed: Math.random() * 2 ** 31 | 0, mode: r.mode, host: c.id, list: r.list.map((p, i) => ({ id: p.id, name: p.name, hero: p.hero, team: i / s | 0 })) }); }
    if (r.live && typeof m.t === 'string' && !['you', 'lobby', 'start', 'host', 'left', 'no'].includes(m.t)) { m.by = c.id; all(r, m, c); } });
  ws.on('close', () => { clearInterval(tick); const r = c.room; if (!r) return; const was = r.list[0]; r.list.splice(r.list.indexOf(c), 1); if (!r.list.length) return rooms.delete(r.code); if (r.live) { all(r, { t: 'left', id: c.id }); if (was === c) all(r, { t: 'host', id: r.list[0].id }); } else lobby(r); });
});
srv.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => { console.log(`Corefall is running: http://localhost:${port}`); if (lan) for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Friends on your Wi-Fi open: http://${l.address}:${port}`); });
