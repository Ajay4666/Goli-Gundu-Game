// Online play: one connection to server.mjs, which owns the match.
let ws = null, on = () => {}, want = null, tries = 0, timer = 0, lastAim = 0, sentAim = '';
const LAST = 'goli-last', last = { get() { try { const l = JSON.parse(localStorage.getItem(LAST)); return l && Date.now() - l.at < 36e5 * 3 ? l : null; } catch { return null; } }, set(l) { try { localStorage.setItem(LAST, JSON.stringify({ ...l, at: Date.now() })); } catch {} } }; // the last room, also after the browser was closed
/** The match this browser was in, if it is still going on and the place is empty: {code, name}. */
export async function unfinished() { const l = last.get(); if (!l) return null; try { const r = await (await fetch(`online?room=${encodeURIComponent(l.code)}&key=${encodeURIComponent(l.key)}`, { cache: 'no-store' })).json(); return r.back ? { code: l.code, name: r.name } : null; } catch { return null; } }
const key = { get(c) { try { return sessionStorage.getItem('goli-' + c); } catch { return null; } }, set(c, k) { try { k ? sessionStorage.setItem('goli-' + c, k) : sessionStorage.removeItem('goli-' + c); } catch {} } };
export const listen = f => { on = f; };
/** Is there a game server behind this page? (Not when the file is opened directly.) */
export async function available() { if (!/^http/.test(location.protocol)) return false; try { const r = await fetch('online', { cache: 'no-store' }); return r.ok && (await r.json()).goli === 1; } catch { return false; } }
/** Another name while you wait in the room; a new connection keeps it. */
export const rename = name => { if (want) want.name = name; send({ t: 'name', name }); };
export const send = m => { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
export function enter(first) { // {t:'create'|'join', code, name, look, ...}
  want = first; tries = 0; open();
}
function open() {
  clearTimeout(timer); ws?.close(); const w = ws = new WebSocket(location.origin.replace(/^http/, 'ws'));
  w.onopen = () => { tries = 0; const own = want.t === 'join' && key.get(want.code), l = last.get(); send(want.t === 'quick' ? { ...want, key: l?.key } /* not again into a room that did not want this player */ : want.t !== 'join' ? want : own ? { ...want, key: own } : l?.code === want.code ? { ...want, key: l.key, soft: true } : want); };
  w.onmessage = e => { if (w !== ws) return; const m = JSON.parse(e.data); if (m.t === 'in') { key.set(m.code, m.key); last.set({ code: m.code, key: m.key }); want = { ...want, t: 'join', code: m.code }; } if (m.t === 'no') { want = null; w.close(); } on(m); };
  w.onclose = () => { if (w !== ws || !want) return; if (want.t !== 'join' || ++tries > 15) { want = null; return on({ t: 'no', why: 'The game server cannot be reached' }); } on({ t: 'lost' }); timer = setTimeout(open, Math.min(4000, 500 * tries)); };
}
export function leave() { want = null; send({ t: 'leave' }); clearTimeout(timer); const w = ws; ws = null; setTimeout(() => w?.close(), 200); }
/** Shows the others where this player aims. Short numbers, and nothing while the aim stays the same (once a second for who has just come back). */
export function aim(...v) { const t = performance.now(); if (t - lastAim < 90) return; const [a, p, e] = v.map(x => Math.round(x * 1e4) / 1e4), now = `${a} ${p} ${e}`; if (now === sentAim && t - lastAim < 1000) return; lastAim = t; sentAim = now; send({ t: 'aim', a, p, e }); }
