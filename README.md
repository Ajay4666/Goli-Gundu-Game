# Goli Gundu (கோலி குண்டு)

A 3D game of village marbles for the browser. Play against the computer, or online with friends in a room. Choose from 62 characters: 20 boys and 20 girls, all dressed up (a robot, a king, a traffic light, a girl caught by a fish and others), and 22 fan-made joke heroes, 88 marbles (48 of them painted: faces, food and hero signs) and five places: the village, the beach, the tea stall, the school and a clearing in the Amazon forest. Play alone against everybody, or in two teams: 2 v 2, 3 v 3, 4 v 4, 5 v 5, or 10 v 10 in a room.

## Play

Double-click `index.html`. No internet or server is needed. Chrome, Edge and Firefox work.

### With friends online

1. Run `npm install` once, then `npm start`. The terminal shows two addresses.
2. Open the game, press **Play**, choose **Friends online**, then **Create a room**.
3. Send friends the link or the 5-letter code. They open the address, type the code and press **Join**. 2 to 20 can play.
4. Everyone gets a character and can change it, then picks a marble. Picking the marble makes them ready. Nobody can take a character or marble that another player has.
5. The host picks the place, the game and the teams, and presses **Start**.

**Random match** (only for players logged in with Gmail) needs no code: it puts you in any open room that is waiting for players, or opens one. A room made with **Create a room** stays private until the host turns on **Anyone, by random match**.

**Teams.** With *Choose your team* everybody taps **Join** on Red or Blue, and the host can move the others. With *Random teams* everybody is mixed when the match starts. The computer plays the empty places, and at least 2 real players are needed. The points of a team count together. Hitting a marble of your own team counts for nothing and does no damage. A team loses when all its marbles are broken.

Friends on the same Wi-Fi use the "On your network" address. A firewall may need to allow the port: `sudo ufw allow 8000/tcp`. Friends elsewhere need a tunnel or a hosted server. Keep the terminal open while you play. A player who is away, or does not pull within 15 seconds, is left out for that turn; nobody shoots for them. A shot that is already pulled back when the time ends goes off.

| Game | How to win |
| --- | --- |
| One hole | Everybody throws from 30 m. The order is drawn by lot (red and blue by turns in team play), and the next throws when the marble has stopped. Then the nearest plays first. Each shot has a 15 second clock. A bar shows the life of every marble, above the marble and in the list. Get in the hole, hit a marble from it, get back in: 10 points, then again. Miss a step and the turn passes. Two in the hole on the opening throw: they throw again. Two in the hole during play: the shooter must knock the other out, or the other player answers. Hits take life by impact speed and by how central they are, from 1 to 20 of 100; at zero a marble shatters and its player is out. First to the target (10 to 500, set with the slider; `GOAL` in `src/rules.js`), or the last marble left, wins. The ground is 36 m wide and 48 m long before the loose sand begins, and every marble stays exactly where it stopped. |
| Moving hole | One hole, but when the marble of an attack comes out of the hole, the hole closes and opens 5 to 9 away (7 to 12 m) in any direction (`jump` in `src/rules.js`, `otherPlace` in `src/physics.js`): the 10 points are in the new place. It stays where it is for all opening throws, and in a hole fight until the other marble has answered. The server picks the place. |
| Last marble | Played like One hole, step by step, but without points: throw from 30 m, get in the hole, hit a marble from it, get back in, attack again. Only a hit from the hole does damage: at most 20 of 100 with 2 to 4 players, 30 with 5 to 9, 35 with 10 or more (`hitFor` in `src/rules.js`), or what is set with **Hit damage** (10 to 50, `HIT`). It is the same for everybody and does not change in the match. Who breaks a marble shoots again. After three hits in one turn (`MOST`) the next player goes on. The last marble, or team, that is not broken wins. In team play of all games red and blue take turns, one shooter each (`upNext` in `src/rules.js`). |
| Zone battle | Last marble with a safe zone, a wall of blue light. It starts after three rounds with 2 to 4 players, two with 5 to 9 and one with 10 or more (`freeRounds`), lies round the hole, gets a little smaller after every round and stops while it is still wide (`ZONE` in `src/rules.js`, drawn by `src/zone.js`). It is only there so that nobody hides far away: who begins a turn outside it and does not come inside in that whole turn loses 10 life (`LOSS`), once in a round, and a marble it breaks is out without a fight. |
| Surprise boxes | Last marble with up to three boxes near the hole (`newBoxes` in `src/party.js`). A marble that rolls into one in its turn gets 20 life, a shield against the next hit, or a next hit that takes twice as much. |
| Bomb marble | No hole. One marble carries a bomb. Its player shoots: the first marble it touches gets the bomb and shoots at once. After a miss one other player has a turn. At zero the bomb goes off after the next miss. Then all marbles are laid out anew with a surprise: a giant, a tiny one, a short fuse, or all close together (`FUNS`). A marble bears three bangs with 2 players, two with 3 or 4, else one. |
| Zombie marble | No hole. A healthy marble that touches a zombie is one too. The healthy ones win if somebody is left after `ROUNDS`; else the zombie who caught the most. At least 3 players (bots fill up). |
| King marble | No hole, always two teams. Each has a king with a crown, chosen by chance. A hit takes up to 30 life, less from a king (`KING`). When a king breaks, the other team wins. |
| Boss battle | No hole. All against one giant that the computer plays. What it can take (`BOSS`), how hard it hits (`FIST`) and how often it shoots go with the number of friends. |

| Control | Action |
| --- | --- |
| Left and right buttons, arrow keys | Aim. Hold to turn faster, all the way round. |
| Up and down buttons, arrow keys or mouse wheel | Height: roll along the sand or shoot through the air |
| Pull your marble in the tube down, then let go | Power from 0 to 100%, then flick. To cancel: push it up into the red hole at the top of the tube. |
| On a phone: pull your marble in the small tube down, then let go | One thumb sets both: down is the power, sliding left while you pull is the height (right is lower again). To cancel: push it up into the red hole. |
| On a phone: swipe anywhere on the screen | There are no keys. Left and right turn: slow aims finely, quick turns further, and a finger that stays at the edge goes on turning. Up and down change the height, up to 80 degrees. A swipe never shoots, and it works while the other thumb pulls. |
| Grab anywhere on the screen (on a phone: grab your marble), pull back in any direction, let go | Aim and power together, like a catapult: the marble flies the opposite way, all 360 degrees. To cancel: go back to the start, let go on the red hole, tap with a second finger, or press Esc or the right mouse button. |
| Hold Space, then let go | Power and flick by keyboard. Esc cancels. |
| **How to play** | Pictures of the controls. They open only when you press it. |
| Esc | Menu and rules |

When a marble breaks, its player can ask for a fight with the player who broke it. If that player is out or offline, the next in order takes the fight (`rivalOf` in `src/rules.js`): first who went for that marble the most, then the others as they shoot. For this the game keeps count of each player: life taken from the marble, plus 5 for every shot that hit it and 3 for every shot aimed at it, even a miss. The other players have 15 seconds to vote (the time left stands beside the question, `voteClock`), then the votes given so far decide: it happens if more vote for than against. It changes nothing in the match. The fight lasts 60 seconds, in the evening light at a place of the map you play on (for example by the fishing boats, or by the school stage), with the other players watching. Whoever has lost more life when the time is up, or runs out first, loses and falls in one of nine ways, picked at random. Knock-downs during the fight depend on the blow.

| Control | Left player (or the only one) | Right player |
|---|---|---|
| Walk (hold) | A, D | Left, Right |
| Block (hold) | S | Down |
| Duck; while walking, a roll | W | Up |
| Punch, hook, uppercut, kick | F, G, R, T | K, L, I, O |
| Super kick, when the gold bar is full | E | P |

More moves use the same buttons. Punch while you step back: a slap. Kick while you step back: a leg sweep. Hook while you step in: a headbutt. Kick while you run in from a distance: a flying knee. Hook against somebody who has been blocking for a while: a throw. Start your block just before a strong blow lands: a parry, and the attacker stands open for a moment.

The screen of a phone stays on during a match and in a room (it needs https; it may sleep after ten minutes without a touch).

On a phone there is a stick for the left thumb (left and right walk, down ducks) and round buttons for the right one. A game controller works too: stick or cross to walk and aim, A punch and shoot, B kick, X hook, Y uppercut, LB or LT block, RB super, RT throw or swing, Start menu.

The blue bar is strength: every move uses some and it comes back. The gold bar fills with every hit given or taken. Hits in quick succession do a little more each time.

"How to play" on the main page and the ? button show every move as a short film. It never opens by itself.

The white line shows only the start of the path, and never reach another marble.

## Gmail login, online battle and leaderboard

After **Play** the game asks: **Login with Gmail** or **Play as guest**. Guests play against the computer and with friends in rooms. Invitation links go straight to the room without asking.

One name is used everywhere: against the computer, in rooms and online. Changing it in the room changes it in all places. With Gmail it is kept in the database (`players/ID`, field `name`) and comes back on every device after the login. **Change** switches between the account and playing as a guest, without logging out.

The rules of the database must let a player read and write their own page: `match /players/{id} { allow read, write: if request.auth != null && request.auth.uid == id; }`

**Online battle** (Solo 1 v 1, Duo 2 v 2, Squad 4 v 4; `MATCHES` in `src/main.js`) finds other players by itself; it needs the Gmail login. `battle.mjs` checks the login on the server (`whoIs`), keeps the waiting lines (`makeQueue`) and counts the points. Every battle is One hole to 30 points on a random map.

- Solo waits for a second player. Duo and Squad start at once when they are full, or 25 seconds after the second player came (`FILL_MS`); the computer then plays the empty places.
- One server takes 3000 players (`MAX_PLAYERS`), computer players and people who wait included. Then no new room or battle begins ("The server is full"), but friends still come into an open room, and nobody loses a match.
- A win gives 30 points, each broken marble 10, and the points made in the match count too (`WIN`, `BREAK`). A match of fewer than 4 shots does not count.
- Who leaves has 45 seconds to come back (`BACK_MS`), otherwise they are out and get nothing.

The **Top 100** of each kind is written only by the game server, never by a browser. It is kept in Firestore (`rank_solo`, `rank_duo`, `rank_squad`) when the server has the environment variable **`FIREBASE_KEY`**: the whole service account key (JSON, or the same in base64) from the Firebase console, **Project settings, Service accounts, Generate new private key**. Put it only into the settings of the host (Render: **Environment**), never into this repository. Without it the list is kept in `data/ranking.json`, which a hosted server loses with every new version. The Firestore rules must stay closed for these collections; the server does not need a rule.

The login uses Firebase (`src/account.js`). Every address the game runs on must be listed in the Firebase console under **Authentication, Settings, Authorized domains**. `localhost` is there already; the live address has to be added once.

## Change the game

Run `npm install` once, then `npm run build` after each change.

| File | Contents |
| --- | --- |
| `src/physics.js` | Pits, friction, power |
| `src/rules.js` | Turns, scoring, winning |
| `server.mjs`, `src/net.js` | Online rooms and matches |
| `battle.mjs` | Online battles: login check, waiting lines, points, Top 100 |
| `thinker.mjs` | The computer players of the online matches: they think in helper threads (`THINKERS`, 2), so nobody waits for them |
| `src/chat.js`, `src/words.js` | The chat of a room and of a match, and what may be said in it |
| `src/duel.js` | The fight: strength and speed of the moves, length, how a blow throws a body |
| `src/brawler.js` | How bodies move, react and fall in a fight |
| `src/fx.js` | Trails and flashes of the blows |
| `src/stage.js` | The evening arena: torches, flags, sparks |
| `src/shatter.js` | A marble breaking into pieces of glass |
| `src/ai.js` | How well the computer plays (`SKILL`) |
| `src/marble.js` | Marble designs (`LOOKS`) and their names. `src/marbles.webp` holds their pictures in the same order. |
| `src/jokes.js`, `src/heroes.js` | The painted marbles: faces and food; hero signs and masks. |
| `src/people.js` | The 62 characters: names, a funny line, clothes, hair, and what they wear (`wear`). `src/portraits.webp` holds their pictures in the same order. |
| `src/fancy.js`, `src/costumes.js` | Crowns, helmets, capes, the duck and the other things people wear |
| `src/fans.js` | The fan-made heroes: how their bodies differ (`FORMS`, asked for by `form` in people.js) and what they wear |
| `src/lesson.js`, `src/court.webp`, `src/hands.webp` | How to play: a film with a sample hand, five steps, one version for fingers and one for mouse and keys |
| `src/show.js` | The living preview while choosing a character and a marble |
| `src/kids.js`, `src/hand.js`, `src/world.js` | Bodies and movement, hands, sky and village |
| `src/face.js` | Faces: the moods (`MOODS`), and which of them come by themselves as a marble gets damaged (`IDLE`) |
| `src/weather.js`, `src/wind.js` | How wind, flying sand, rain and water look. Which weather comes, and how often, is in `SKIES`, `WINDY` and `RAINY` in `src/rules.js`. |
| `src/night.js` | Night: the street lamps, strings of bulbs, and the wet ground as a mirror |
| `src/env.js` | The light of the real surroundings: a small HDR picture of the place that glass, metal, wet walls and skin mirror |
| `src/bazaar.js` | The bazaar: houses built from parts, shining boards, traffic |
| `src/beach.js`, `src/school.js`, `src/tea.js`, `src/amazon.js`, `src/props.js` | The beach, the school, the tea stall, the Amazon forest, and things they share. Where marbles bounce and where fights happen is in `MAPS` in `src/physics.js`. |
| `src/main.js`, `src/style.css` | Controls, camera, menus |

## Leaving and coming back

**Names.** Nobody starts without a name they typed, not against the computer, not in a room and not in an online battle; the game makes none up. It can still be changed in the room until the match starts.

**Removing somebody, and a new host.** In the room, before the match, the host removes a player with the ✕ next to the name, without a vote (`out` in `server.mjs`); the random search does not bring them there again (`outs`), but with the room code they can ask to come back, and the host decides (`knock`). In a match the others decide. Whoever opened the room is the host, also while they are offline in a match. The host can ask to remove a player who is offline: the others who are online vote for 15 seconds, and everybody sees the seconds that are left. As soon as more than half say yes, or so many say no that this cannot happen any more, the vote is over; otherwise the votes given until then decide, and with as many yes as no the player stays. The marble then leaves the match, and that player can come in again with the room code at any time: the host is asked for 30 seconds (the others, if the host is away), and after a yes they play on in the same match, with the marble where it was and the life it had (`comeBack` in `src/rules.js`). A player who is online can be kicked in the same way, but with only two players it is not possible. In online battles nobody can be kicked. The match is paused until the vote is over (`halted`): nobody can shoot, and the clock then goes on where it stood. During a fight the host has to wait with the question. Anybody can ask to be the host: a host who is online answers alone, otherwise the others vote. When nobody else is online, it happens at once.

Removing and a new host are in the match menu (`petition` and `counted` in `server.mjs`).

A player who leaves an online match, or closes the browser, keeps the place for as long as the match goes on. Their turns are left out. To come back: press "Go back in" on the page after **Play**, or type the room code with the same name as before (this also works from another phone). If everybody is away for two minutes the room closes.

## The start

`index.html` carries a tiny soft picture of the street, so nobody sees an empty page. `boot()` in `src/main.js` then goes in the order the player needs: Play works first, then the street appears, then the players, and at last what only a fight needs (`view.prepare` lets the graphics chip begin, `view.ready` waits without holding up the page). `npm run build` (`build.mjs`) puts pictures and letters into `assets/`, each with a new name when it changes. `server.mjs` sends everything compressed, and the page names the version of `game.js` and `game.css` it needs, so a browser keeps them until there is a new one.

## Where a player stands

A marble can stop anywhere, also beside a pot, a wall or a tree. `src/stand.js` looks at a place once from above and notes what stands where; then other players squat beside the thing, and your own eyes come nearer, bend over it or step to the side. The marble and the shot stay the same.

## Bots in a room

On a computer's screen (from 1100 x 560) the room page has everything on one screen: the characters and the marbles in two lists with large pictures that scroll (who joined, and so has no settings, sees the names under them too), the chosen character with the marble on a big picture, the players, all settings, and the chat from top to bottom at the right. Smaller screens and phones keep the page that scrolls.

Without teams the host can give free places to bots, one by one or all of them (`bots` of the room in `server.mjs`). A friend who comes in always gets a place before a bot. With teams the computer plays every empty place.

## Day, night and picture quality

"Light" (day or night) stands on the page after **Play** and in the match menu. Against the computer you choose it for yourself (it begins as Day). In a room only the host chooses it, in the room page or in the match menu, and everybody in the room gets the same (`time` of the room in `server.mjs`). There is no setting for the graphics: every device starts with the best picture and the game fits it by itself. The bazaar is always lit at night, with a fine rain that is only seen: marbles roll there as on dry ground until it really rains in the match (`air` in `src/main.js`).

`AIR.uNight` (`src/wind.js`) goes from 0 to 1 and turns everything at once: sky, lamps, windows (`LIT` in `src/world.js`), glass, rain. When the ground is wet, `makeMirror` draws the scene a second time upside down with fewer pixels, and the ground shows it: sharp in puddles, as long streaks elsewhere. Things on the layer `DRY` are left out of it. The beams under the lamps are in `src/look.js`.

Every device, phones too, starts with the best and steps down by itself only when it can't keep up (`frame` in `src/main.js`): first the fine mirror, then the contact shading, then mirror and beams, last the number of pixels.

## Sun, weather, stones and damage

The sun moves as slowly as the real one, 15 degrees in an hour, and all shadows turn with it (`sunWay` in `src/marble.js`, `DAY` in `src/main.js`: seconds from one side to the other). Trees move in the wind, but their shadows lie still. Between the throwing line and the hole nothing but marbles, hands and players throws a shadow (`LANE` in `src/wind.js`). Big things around the court are cut into slices (`carve` in `src/world.js`), so that what is behind the eye is not drawn; when the computer is too slow the game first drops the contact shading, then pixels, and brings them back when there is time. `src/glow.js` is the shade inside the hole, and the shine of the white circle round it while a player pulls for a shot.

The hands (`src/hand.js`, `bow()`) shoot the way goli is played: the thumb of the right hand stands on the ground, the middle finger is drawn back like a bow string, the marble lies on the inside of its tip, and the left hand pinches both together with thumb and forefinger, pulls them back and lets go. The hold leans to the side, so that the aim line stays free.

Most of the time the sun shines and the air is almost still. A match has one strong wind or none (`WINDY`), and one rain or none (`RAINY`, both in `src/rules.js`). Clouds come before the rain. It lasts 6 to 13 shots, and the water in the hole takes about 8 to 25 shots to go away. It fills the hole up to 25% (light rain), 50% (rain) or 75% (storm); water slows marbles in the hole, and wet sand lets them roll a little further. The weather is part of the match, so everybody in a room has the same. To see rain at once in a match against the computer, open the address with `#rain` at the end.

The small stones on the court fly away when a marble hits them, and a big one slows or turns the marble. A hit takes 1 to 20 life (`WORST` in `src/rules.js`): 20 for one right in the middle at full speed (`FULL`), less when it is slower, comes from far away or hits the side. In both games only a hit from the hole does damage. Every turn starts with the aim at the target, but only 85 to 100% right: up to 9 degrees to one side (`astray` in `src/main.js`).

## Sound

`src/look.js` is the last step of every picture: soft dark where things touch, a glow round very bright spots, smooth edges, sharpening and colour. It also holds the fine detail of walls, wood, stone and leaves (`grain`, `glowLeaf`). `level` 2 is everything, 1 leaves out the contact shading (phones start here), 0 only smooths and colours; the game steps down by itself when a device is too slow. `scale` is the part of the screen's pixels that is really drawn; the rest is filled in with crisp edges. `warm` draws everything once before a match, so that nothing has to be prepared in the middle of a fight.

`extra` 2 adds what only fast computers get: soft wide shadows (`wide` in the shadow code of `src/main.js`), shafts of sunlight (`sunM`) and a finer mirror; 1 keeps the mirror and the lamp beams, 0 none of them. `moveM` smears only what is really fast: rolling marbles and, a little, the swinging camera, never while a player aims. Every place has its own colours in `GRADE` (`src/main.js`). In `grain` each surface has a roughness, and materials with `userData.paint` get more: `'brick'` for fallen plaster, `'metal'` for rust, mud and scratches.

`src/audio.js` makes every sound. Each place has its own air: palms, koel and a temple bell in the village; waves and gulls on the beach; leaves, children and the school bell at school; glasses, a bus horn and crows at the tea stall; macaws, frogs, far howler monkeys and falling water in the forest. Marbles, sand, stones, wood and clapping are worked out as short knocks and grains (`make()`), not as notes. `AIR` sets how strong the wind and the sea are.

## Chat

Before the match the chat stands open in the room, for everybody. In the match it opens with the chat icon (key Y): plain words without a box at the right side, between the clock and the power bar, with the newest few lines; older ones can be scrolled. After a message is sent the keys belong to the game again. What comes in while it is closed is shown in the same place for some seconds. Without teams there is only this global chat; in team games it has two lists, **Global** and **Team**. Players can mute each other on their own screen. Nothing is stored: the server only hands a message on (`talk` in `server.mjs`), and the lists are emptied when the match ends or the room is left. Everybody can send 5 messages in 8 seconds, 120 letters each. Where strangers meet, in online battles and open rooms, only the ready phrases in `QUICK` (`src/words.js`) can be sent.

## Who is not looking

A player has 15 seconds for a shot, and up to 6 more until their page is ready. When another app or tab is in front of the game, the others wait only 8 seconds (`GONE` in `server.mjs`), and after 5 seconds without a sign they read whom they wait for. Who comes back sees the match as it is now; shots that were missed are not played again.

## Winning a fight

There is a fight only when at least three marbles were in play when one broke (`FIGHTERS` in `src/rules.js`). If the owner of the broken marble wins, it comes together again in the same place with 25 life (`BACK`) and has its place in the order again; who broke it loses the extra shot, and the next player in the order goes on. If the other one wins, that marble gets 15 more life (`BONUS`) and shoots again. After a draw, or without a fight, who broke the marble shoots again (`verdict`). Everybody has only one fight for their marble in a match: who loses it is out, and a marble that came back and breaks again is out too, without a fight. Who is out does not vote and is no opponent any more, but watches until the match ends.

A block holds for 3 seconds (`BLOCK` in `src/duel.js`), then it must rest for 3 seconds (`REST`). The Block button shows both.

Twice in each fight, at a random moment and never in the last 10 seconds, both fighters get something to use: marbles, stones, slippers, eggs that break on the face, a coconut or a stick (`ARMS` in `src/duel.js`). Button "Throw" or "Swing", keys Q and U. Each character has one of four special blows for the Super button. There are 13 ways to fall (`FALLS`) and four to get up again (`RISES` in `src/brawler.js`).

## Going out by mistake

The room code is on the game screen (tap it to copy) and in the match menu. Whoever goes out opens the game again: it asks "Go back to your match?" while that match is still going on. On another phone, type the code with the same name.
