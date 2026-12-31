// Surfaces are worked out beside the page while it goes on, by the same code (shape.js) and so with the same numbers.
// What is ready is only used for exactly the same task; whatever is missing is worked out on the spot. So nothing here can change how anybody looks.
import { shape } from './shape.js';
import code from 'worker:./shaper.js';
const stock = new Map(), waiting = new Map(); let list = null, team = null, next = 0;
/** Stands in for a figure while only its tasks are listed. */
const bare = { isSkinnedMesh: true, skeleton: { bones: [] }, bind() {} };
export const NOTHING = { traverse: f => f(bare), add() {} };
/** The surface for a task; null while tasks are only listed. */
export function surface(job) {
  const key = JSON.stringify(job); if (list) { list.set(key, job); return null; }
  const s = stock.get(key); if (s) { stock.delete(key); return s; } return shape(job);
}
function workers() {
  if (team) return team; team = []; try {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), n = (navigator.hardwareConcurrency || 2) > 4 ? 2 : 1;
    for (let i = 0; i < n; i++) { const w = new Worker(url); w.onmessage = ({ data: [key, s] }) => { stock.set(key, s); if (stock.size > 90) stock.delete(stock.keys().next().value); /* of somebody who was not needed after all */ settle(key); }; w.onerror = e => { e.preventDefault?.(); team = []; for (const k of [...waiting.keys()]) settle(k); }; team.push(w); }
  } catch { team = []; } return team;
}
const settle = key => { waiting.get(key)?.done(); waiting.delete(key); };
/** Lists what `build` would work out and begins with it. The promise is kept when all of it is there (or cannot be had). */
export function ahead(build) {
  const was = list, mine = list = new Map(); try { build(); } catch (e) { mine.clear(); } finally { list = was; } const all = [];
  for (const [key, job] of mine) { if (stock.has(key)) continue; let w = waiting.get(key); if (!w) { const t = workers(); if (!t.length) continue; w = {}; w.told = new Promise(r => { w.done = r; }); waiting.set(key, w); t[next++ % t.length].postMessage([key, job]); } all.push(w.told); }
  return Promise.all(all);
}
