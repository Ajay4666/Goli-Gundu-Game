// The computer players of the server think here, each helper in a thread of its own, so nobody else has to wait for them.
import { Worker, isMainThread, parentPort } from 'worker_threads';
import { setCourt } from './src/physics.js';
import { think } from './src/ai.js';
if (!isMainThread) parentPort?.on('message', ({ id, kind, map, sky, game, ms }) => { setCourt(kind, map, sky, kind === 'move' ? game.pit : null); parentPort.postMessage({ id, shot: think(game, 1, ms) }); });

/** ponder(kind, map, sky, game) gives the shot of a computer player. With many waiting each one thinks for a shorter time, so the matches never wait long. */
export function makeThinkers(n = +(process.env.THINKERS || 2)) {
  const all = []; let last = 0;
  const open = i => {
    const w = new Worker(new URL(import.meta.url)), h = all[i] = { w, wait: new Map() }; w.unref();
    w.on('message', ({ id, shot }) => { h.wait.get(id)?.(shot); h.wait.delete(id); });
    w.on('error', e => { console.error('A computer player could not think: ' + e.message); }); w.on('exit', () => { all[i] = null; for (const f of h.wait.values()) f(null); });
    return h;
  };
  return (kind, map, sky, game) => new Promise(done => {
    let i = 0; for (let k = 0; k < n; k++) if ((all[k]?.wait.size || 0) < (all[i]?.wait.size || 0)) i = k; const h = all[i] || open(i), id = ++last;
    h.wait.set(id, done); h.w.postMessage({ id, kind, map, sky, game, ms: Math.max(6, 20 / h.wait.size) });
  });
}
