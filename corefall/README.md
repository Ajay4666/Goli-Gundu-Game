# Corefall

An original battle royale: 24 fighters, 24 different powers, one island, last team standing. The map, people, weapons, vehicles and names are its own.

## Play

- **Against bots:** open `index.html` in Chrome.
- **With friends on the same Wi-Fi:** in this folder run `npm run lan`, then open the address it prints. One person creates a room, the others type the four-letter code.
- **Online on this computer only:** `npm start`, then open http://localhost:8200.
- **With friends elsewhere:** put this folder, with the `ws` package, on a host that runs Node, and start `node server.mjs --lan`. Set `PORT` if the host needs it.

If `npm start` says `ws` is missing, run `npm install` in the folder above.

## Keys

| Key | Action |
|---|---|
| W A S D | Move, or drive |
| Arrow keys or mouse | Turn the view, also while running |
| F or left click | Quick power (uses energy) |
| R or right click | Strong power |
| Q | Special power |
| Shift, Space, C | Sprint, jump, dodge roll |
| E | Ride, or hold to lift a teammate |
| 4 | Medkit |
| M, P | Map, pause |

If the touchpad stops while you hold W, Ubuntu is switching it off as you type. Use the arrow keys, plug in a mouse, or turn off "Disable Touchpad While Typing" in Settings.

## Rules

There are no guns. Each of the 24 characters has three powers of their own. Each team starts at a random place, and nobody can attack for the first 20 seconds.

Walk over items to take them. Core shards make your powers 7% stronger each, up to five. Power cells recharge everything. Armour and medkits keep you alive. The Static closes in six stages and hurts more each time. In Duo and Squad you go down first, and a teammate can lift you.

Everyone has the same health, speed and size. Attacks are in `src/powers.js`, specials and the zone in `src/data.js`; after a change run `npm run build`.

The server trusts what players' computers report, so it suits friends, not strangers.
