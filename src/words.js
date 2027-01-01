// What may be said in the chat. Used by the page and by server.mjs.
/** Ready phrases. Where strangers meet (online battles, open rooms) only these can be sent. */
export const QUICK = ['Hi!', 'Nice shot!', 'Semma!', 'Ha ha!', 'Oh no!', 'So close!', 'Hurry up!', 'Good luck!', 'Sorry!', 'Thank you!', 'Well played!', 'One more game?'];
export const LONGEST = 120;
/** One clean line: no control signs, no endless spaces or piles of accents. The joiners stay, Tamil and emoji need them. */
export const tidy = v => [...String(v ?? '').slice(0, 1000).replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/(?![\u200c\u200d])\p{Cf}/gu, '').replace(/(\p{M}{4})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('');
