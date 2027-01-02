// Online battles: who is really logged in, who waits for a match, and the Top 100 of Solo, Duo and Squad.
// The matches themselves are played by server.mjs like those of any room. Only this server writes scores, never a browser.
//
// Where the scores are kept:
//   FIREBASE_KEY  the private key of a service account (the whole JSON file, or the same as base64): in Firestore, for ever.
//   without it    in data/ranking.json beside this file. A hosted server may lose that file with every new version.
import fs from 'fs'; import path from 'path'; import { createHash, createSign, createVerify, X509Certificate } from 'crypto';
/** Players on each side. */
export const MODES = { solo: 1, duo: 2, squad: 4 };
/** What a match is worth: for a win, and for each marble broken; the points made in the match come on top. */
export const WIN = 30, BREAK = 10;
const BEST = 100, FILL = +(process.env.FILL_MS || 25000), PROJECT = process.env.FIREBASE_PROJECT || 'goli-gundu-game-2f6f8';
/** Google's public keys for the logins of Firebase. (Tests give another address with their own.) */
const CERTS = process.env.LOGIN_CERTS || 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com', STORE = process.env.FIRESTORE_URL || 'https://firestore.googleapis.com';
const b64 = v => Buffer.from(v).toString('base64url'), ask = (url, o = {}) => fetch(url, { ...o, signal: AbortSignal.timeout(10000) });

// ---------- the login ----------
let certs = {}, until = 0, asking = null;
async function cert(kid) {
  if (!certs[kid] || Date.now() > until) await (asking ||= (async () => { const r = await ask(CERTS); if (!r.ok) throw Error('keys ' + r.status); certs = await r.json(); until = Date.now() + 1000 * Math.min(86400, Math.max(60, +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600))); })().finally(() => { asking = null; }));
  return Object.hasOwn(certs, kid) ? certs[kid] : null;
}
/** The id of the player this login belongs to, or null when it is not a real one of our project, or too old. Throws when Google cannot be asked. */
export async function whoIs(token) {
  let h, p, a, b, s; try { [a, b, s] = String(token).split('.'); h = JSON.parse(Buffer.from(a, 'base64url')); p = JSON.parse(Buffer.from(b, 'base64url')); } catch { return null; }
  const now = Date.now() / 1000; if (!s || h?.alg !== 'RS256' || typeof h.kid !== 'string' || p?.aud !== PROJECT || p.iss !== `https://securetoken.google.com/${PROJECT}` || !(p.exp > now) || !(p.iat < now + 300) || typeof p.sub !== 'string' || !p.sub || p.sub.length > 128 || p.firebase?.sign_in_provider !== 'google.com') return null;
  const c = await cert(h.kid); if (!c) return null; try { return createVerify('RSA-SHA256').update(`${a}.${b}`).verify(new X509Certificate(c).publicKey, Buffer.from(s, 'base64url')) ? p.sub : null; } catch { return null; }
}

// ---------- the scores ----------
/** What everybody may see instead of the id of the account. */
export const badge = uid => createHash('sha256').update('goli:' + uid).digest('base64url').slice(0, 14);
const order = (a, b) => b.points - a.points || b.broken - a.broken || (a.name < b.name ? -1 : 1);
function inFile(dir) {
  const at = path.join(dir, 'data', 'ranking.json'); let all = {}; try { all = JSON.parse(fs.readFileSync(at, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error('data/ranking.json cannot be read; it is kept as ranking.bad.json'); try { fs.renameSync(at, at.replace('.json', '.bad.json')); } catch {} } }
  return {
    async add(mode, l) { const m = all[mode] ||= {}; for (const q of l) { const p = m[q.uid] ||= { name: '', points: 0, broken: 0, wins: 0, played: 0 }; p.name = q.name; for (const k of ['points', 'broken', 'wins', 'played']) p[k] += q[k]; } fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at + '.new', JSON.stringify(all)); fs.renameSync(at + '.new', at); },
    async top(mode) { return Object.entries(all[mode] || {}).map(([uid, p]) => ({ uid, ...p })).sort(order).slice(0, BEST); },
  };
}
function inFirestore(key) {
  const base = `projects/${key.project_id}/databases/(default)/documents`; let pass = null, end = 0;
  async function token() {
    if (pass && Date.now() < end) return pass; const now = Math.floor(Date.now() / 1000), body = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: key.token_uri, iat: now, exp: now + 3600 }))}`;
    const r = await ask(key.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}` }) }); if (!r.ok) throw Error('the key was not accepted (' + r.status + ')');
    const t = await r.json(); end = Date.now() + (t.expires_in - 120) * 1000; return pass = t.access_token;
  }
  const call = async (what, body) => { const r = await ask(`${STORE}/v1/${base}:${what}`, { method: 'POST', headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw Error(`the database answered ${r.status}`); return r.json(); };
  return {
    add: (mode, l) => call('commit', { writes: l.map(q => ({ update: { name: `${base}/rank_${mode}/${q.uid}`, fields: { name: { stringValue: q.name } } }, updateMask: { fieldPaths: ['name'] }, updateTransforms: ['points', 'broken', 'wins', 'played'].map(k => ({ fieldPath: k, increment: { integerValue: String(q[k]) } })) })) }),
    async top(mode) { const r = await call('runQuery', { structuredQuery: { from: [{ collectionId: `rank_${mode}` }], orderBy: [{ field: { fieldPath: 'points' }, direction: 'DESCENDING' }], limit: BEST } }); return r.filter(d => d.document).map(({ document: { name, fields: f } }) => ({ uid: name.split('/').pop(), name: f.name?.stringValue || 'Player', points: +f.points?.integerValue || 0, broken: +f.broken?.integerValue || 0 })).sort(order); },
  };
}
export function makeRanking(dir) {
  let key = null; const raw = process.env.FIREBASE_KEY?.trim(); if (raw) try { key = JSON.parse(raw[0] === '{' ? raw : Buffer.from(raw, 'base64').toString()); if (!key.private_key || !key.client_email || !key.project_id || !key.token_uri) throw 0; } catch { key = null; console.error('FIREBASE_KEY is not a complete service account key. The Top 100 is kept in data/ranking.json for now.'); }
  const store = key ? inFirestore(key) : inFile(dir), lists = {}, open = []; let busy = false, again = 0; if (!key && process.env.RENDER) console.error('No FIREBASE_KEY: the Top 100 is lost with the next version of this server.');
  /** Writes what is waiting, in order. When the database does not answer it is tried again. */
  async function write() { if (busy) return; busy = true; clearTimeout(again); try { while (open.length) { await store.add(open[0].mode, open[0].list); lists[open.shift().mode] = null; } } catch (e) { console.error('Top 100: ' + e.message + '. Trying again.'); again = setTimeout(write, 20000); } busy = false; }
  /** The list of one kind of match, asked for once a minute at most, or when a match has just ended. */
  async function top(mode) { const k = lists[mode]; if (k && Date.now() - k.t < 60000) return k.list; const mine = lists[mode] = { t: Date.now(), list: store.top(mode).catch(e => { console.error('Top 100: ' + e.message); if (lists[mode] === mine) mine.t = Date.now() - 50000; return k ? k.list : []; }) }; return mine.list; }
  return {
    kept: !!key, write, add(mode, list) { if (!list.length) return; open.push({ mode, list }); return write(); },
    async show(me) { const out = { me: me ? badge(me) : null }; await Promise.all(Object.keys(MODES).map(async m => { out[m] = (await top(m)).map(p => ({ id: badge(p.uid), name: p.name, broken: p.broken, points: p.points })); })); return out; },
  };
}

// ---------- waiting for a match ----------
/** begin(mode, players) starts the match and says whether it could; send(ws, message). Without enough people a Duo or Squad begins after FILL with at least two, and the computer plays the empty places. */
export function makeQueue({ begin, send }) {
  const lines = Object.fromEntries(Object.keys(MODES).map(m => [m, []])), ready = {}; let clock = 0;
  const tell = m => { const l = lines[m], left = ready[m] ? Math.max(0, Math.ceil((ready[m] + FILL - Date.now()) / 1000)) : null; for (const q of l) send(q.ws, { t: 'wait', mode: m, have: l.length, need: MODES[m] * 2, left }); };
  function look(m) {
    const l = lines[m], need = MODES[m] * 2; while (l.length >= need) { const go = l.slice(0, need); if (!begin(m, go)) break; l.splice(0, need); ready[m] = 0; }
    if (l.length < 2 || need === 2) ready[m] = 0; else ready[m] ||= Date.now(); if (ready[m] && Date.now() - ready[m] >= FILL && begin(m, [...l])) { l.length = 0; ready[m] = 0; } tell(m);
    const any = Object.values(lines).some(l => l.length); if (any && !clock) clock = setInterval(() => { for (const k in lines) if (lines[k].length) look(k); }, 1000); else if (!any) { clearInterval(clock); clock = 0; }
  }
  function leave(ws) { for (const m in lines) { const i = lines[m].findIndex(q => q.ws === ws); if (i >= 0) { lines[m].splice(i, 1); look(m); return true; } } return false; }
  return { leave, size: () => Object.values(lines).reduce((n, l) => n + l.length, 0), join(mode, q) { for (const m in lines) for (const o of lines[m].filter(o => o.uid === q.uid || o.ws === q.ws)) { leave(o.ws); if (o.ws !== q.ws) send(o.ws, { t: 'no', why: 'You are looking for a match in another window now' }); } lines[mode].push(q); look(mode); } };
}
/** What each player gets for a match. `seats` and the players of G are in the same order. Computer players and those who gave up get nothing. */
export const results = (G, seats) => seats.flatMap((s, i) => { const p = G.players[i]; if (!s.uid || s.bot || s.cut || p.cut) return []; const won = !G.tie && G.winners.includes(i), broken = p.broke || 0; return [{ uid: s.uid, seat: i, name: s.name, broken, wins: +won, played: 1, points: (won ? WIN : 0) + broken * BREAK + p.score }]; });
