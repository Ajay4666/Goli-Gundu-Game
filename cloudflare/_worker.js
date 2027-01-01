// Cloudflare Pages gives out the game; online play is passed on to the game server on Railway.
const SERVER = 'https://goli-gundu-game-production.up.railway.app';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const socket = request.headers.get('upgrade')?.toLowerCase() === 'websocket';
    if (!socket && url.pathname !== '/online' && url.pathname !== '/ranking') return env.ASSETS.fetch(request);

    // Only pages of this site may open a connection (the game server checks the same for its own address).
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });

    const server = env.GAME_SERVER || SERVER;
    const headers = new Headers(request.headers);
    headers.delete('cookie');
    if (origin) headers.set('origin', server);
    return fetch(new Request(server + url.pathname + url.search, { method: request.method, headers, redirect: 'manual' }));
  }
};
