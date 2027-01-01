// The chat of an online room. Before the match it stands open in the room, for everybody. In the match it opens with its icon, as plain words without any box, at the right side between the clock and the power bar: one list for all, one for the own team;
// what comes in while it is closed is shown in the same place for some seconds. Nothing is kept: a list is emptied when its match or room is over.
import { QUICK, LONGEST, tidy } from './words.js';
const KEEP = 60, SHOWN = 6500, $ = s => document.querySelector(s), make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
/** send(m): to the server. now(): { room, lobby, live, teams, typed, touch } what is going on. closed(): the game gets the keys back. */
export function makeChat({ send, now, closed }) {
  const lists = { room: [], game: [], team: [] }, unread = { room: 0, game: 0, team: 0 }, muted = new Set(), box = $('#chat'), list = $('#chatList'), input = $('#chatText'), talk = $('#talk'); let open = false, docked = false, mine = false, drawn = '';
  const places = () => { const s = now(); return !s.room ? [] : !s.live ? ['room'] : s.teams ? ['game', 'team'] : ['game']; }, place = () => { const p = places(); return mine && p.includes('team') ? 'team' : p[0]; };
  const row = m => { const li = make('li', null, m.own ? 'own' : ''), head = make('b', m.own ? 'You' : m.name); li.append(head); if (!m.own) { const b = make('button', 'Mute'); b.type = 'button'; b.setAttribute('aria-label', `Mute ${m.name}`); b.onclick = () => { muted.add(m.name); drawn = ''; sync(); }; li.append(b); } li.append(make('p', m.text)); return li; };
  /** In the match: of each player only the newest line can be muted, and the list takes a finger or the wheel only when there is more to read, else the game gets them. */
  function trim() { const had = new Set(); for (const li of [...list.children].reverse()) { const b = li.querySelector('button'); if (b) { b.classList.toggle('old', had.has(b.ariaLabel)); had.add(b.ariaLabel); } } list.classList.toggle('long', list.scrollHeight > list.clientHeight + 2); }
  function draw() {
    const p = place(), s = now(), seen = lists[p].filter(m => !muted.has(m.name)); if (p !== drawn) { drawn = p; list.replaceChildren(...seen.map(row)); } list.dataset.empty = p === 'room' ? 'Say hello to the room. Nothing is saved.' : p === 'team' ? 'Only your team reads this. Nothing is saved.' : 'Everybody in the match reads this. Nothing is saved.'; unread[p] = 0; list.scrollTop = list.scrollHeight;
    $('#chatName').textContent = p === 'room' ? 'Room chat' : 'Global chat'; $('#chatTabs').hidden = !places().includes('team'); for (const b of $('#chatTabs').children) { b.setAttribute('aria-pressed', b.dataset.p === p); b.classList.toggle('new', unread[b.dataset.p] > 0); }
    $('#chatForm').hidden = !s.typed; $('#chatMute').hidden = !muted.size; $('#chatMute').textContent = `Hear ${[...muted].join(', ')} again`; trim(); list.scrollTop = list.scrollHeight;
  }
  /** Looks at what is going on after every change of the room or the match. */
  function sync() {
    const on = places().length > 0; if (!on) { open = false; for (const k in lists) { lists[k].length = unread[k] = 0; } muted.clear(); drawn = ''; input.value = ''; talk.replaceChildren(); list.replaceChildren(); }
    const was = docked; docked = on && !!now().lobby; if (docked !== was) { if (docked) open = false; ($(docked ? '#rTalk' : '#chatHome')).append(box); box.classList.toggle('docked', docked); drawn = ''; }
    box.hidden = !open && !docked; talk.hidden = open || docked; if (!box.hidden) draw(); const n = !box.hidden || !on ? 0 : places().reduce((n, p) => n + unread[p], 0), b = $('#bChat');
    b.hidden = !on; b.setAttribute('aria-expanded', open); b.dataset.n = n > 9 ? '9+' : n || ''; b.setAttribute('aria-label', n ? `Chat, ${n} new` : 'Chat');
  }
  function show(v) { if (v === open || docked || (v && !places().length)) return; open = v; drawn = ''; talk.replaceChildren(); if (v && !unread[place()]) mine = !!unread.team || mine; sync(); if (!v) { input.blur(); closed(); } else if (now().typed && !now().touch) input.focus({ preventScroll: true }); }
  /** A closed chat shows what was said for some seconds. */
  function bubble(m) { const e = make('p'); e.append(make('b', m.where === 'team' ? `${m.name} (team)` : m.name), document.createTextNode(' ' + m.text)); talk.append(e); while (talk.children.length > 3) talk.firstChild.remove(); e.onanimationend = () => e.remove(); setTimeout(() => e.remove(), matchMedia('(prefers-reduced-motion:reduce)').matches ? SHOWN : SHOWN * 3); /* its time stands still while a big word covers it */ }
  function heard(m) {
    if (m.slow) { if (!input.value) input.value = m.text || ''; $('#chatSay').textContent = 'Slow down a little'; clearTimeout(heard.t); heard.t = setTimeout(() => { $('#chatSay').textContent = ''; }, 2500); return false; }
    if (!lists[m.where] || !places().length) return false; const l = lists[m.where]; l.push(m); if (l.length > KEEP) l.shift(); if (muted.has(m.name)) return false; if (m.own) { drawn = ''; sync(); return false; }
    if (!box.hidden && m.where === drawn) { const low = list.scrollHeight - list.scrollTop - list.clientHeight < 40, at = list.scrollTop; list.append(row(m)); while (list.children.length > KEEP) list.firstChild.remove(); trim(); list.scrollTop = low ? list.scrollHeight : at; } else { unread[m.where]++; if (box.hidden) bubble(m); sync(); } return true;
  }
  /** The match is over, or a new one begins: what was said in it is gone. */
  function over() { for (const k of ['game', 'team']) { lists[k].length = unread[k] = 0; } drawn = ''; list.replaceChildren(); if (open) show(false); else sync(); }
  const play = () => { input.blur(); closed(); }, say = m => send({ t: 'chat', team: place() === 'team', ...m });
  $('#chatForm').onsubmit = e => { e.preventDefault(); const text = tidy(input.value); if (text && say({ text })) input.value = ''; if (!docked) play(); }; /* said: the keys belong to the game again, and a phone's keyboard goes away */ input.maxLength = LONGEST;
  $('#chatQuick').append(...QUICK.map((q, i) => { const b = make('button', q); b.type = 'button'; b.onclick = () => { say({ q: i }); if (!docked) play(); }; return b; }));
  $('#chatTabs').onclick = e => { const b = e.target.closest('button'); if (b) { mine = b.dataset.p === 'team'; sync(); } }; $('#chatMute').onclick = () => { muted.clear(); drawn = ''; sync(); };
  $('#chatX').onclick = () => show(false); $('#bChat').onclick = () => show(!open);
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') show(false); }); // what is typed here neither aims nor shoots
  addEventListener('pointerdown', e => { if (open && document.activeElement === input && !box.contains(e.target)) input.blur(); }, true); // whoever touches the game plays
  const v = window.visualViewport; if (v) { const fit = () => { const k = Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)); box.style.setProperty('--kb', `${k}px`); box.style.setProperty('--o', `${Math.round(v.offsetTop)}px`); box.classList.toggle('keys', k > 90); list.scrollTop = list.scrollHeight; }; v.addEventListener('resize', fit); v.addEventListener('scroll', fit); fit(); } // stays above the keyboard of a phone
  return { sync, heard, over, toggle: () => show(!open), /** the key Y: opens it, or goes back to the line to write in */ key() { if (open && now().typed && document.activeElement !== input) input.focus({ preventScroll: true }); else show(!open); }, get open() { return open; } };
}
