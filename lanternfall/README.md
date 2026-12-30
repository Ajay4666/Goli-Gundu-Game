# Lanternfall

An original 3D open-world game that runs in the browser. You play Wren, a lamplighter whose lantern holds ten fallen constellations. Each one lends you its shape.

## Play

Double-click `index.html`. Chrome or Edge works best. Loading takes about 10 to 20 seconds. No internet is needed.

| Key | Action |
| --- | --- |
| W A S D, mouse | Move, look |
| Space | Jump. Hold to fly (Kitewing) or glide (Hourfeather) |
| Shift | Sprint, or dodge roll when Wren stands still |
| C | Dive while flying |
| Left click | Attack |
| Right click or F | Star-beast ability |
| 1 to 0 | Take a star-beast's shape |
| R | Turn back into Wren |
| E | Talk, wake, light |
| M, Esc | Map, pause |

If it runs slowly, press Esc and set Settings > Graphics to Low. Progress saves by itself in the browser.

## Change the game

Run `npm install` once, then `npm run build` after each change.

| File | Contents |
| --- | --- |
| `src/data.js` | Names, places, star-beast stats, story text, races |
| `src/creatures.js` | Character models and animation |
| `src/world.js` | Island, buildings, plants, water, sky |
| `src/main.js` | Movement, combat, quests, menus |
| `src/sdf.js` | Turns simple shapes into smooth skinned bodies |
| `src/fx.js`, `src/audio.js` | Particles, sound and music |
