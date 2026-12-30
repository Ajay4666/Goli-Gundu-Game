// Corefall: every number that affects balance lives in this file.
export const WORLD = 1400;
export const TOWN = { x: 0, z: 40, r: 85 }, CRATER = { x: 330, z: -300, r: 62 };
export const ROADS = [[[0,40],[60,-20],[130,-110],[215,-215],[285,-262]],[[0,40],[-90,20],[-225,-20],[-360,-50],[-435,60]],[[0,40],[110,60],[240,70],[375,90],[430,-70]],[[0,40],[-40,-70],[-40,-190],[-80,-250]],[[0,40],[-60,130],[-130,210],[-170,345]],[[0,40],[60,180],[130,300],[170,400]],[[-225,-20],[-225,-130]]];
export const HAMLETS = [['Fernbank',150,-70,5],['Ridgeway',-20,-150,4],['Pinegate',-330,20,5],['Oxbow',-95,175,5],['Saltmarsh',150,330,5],['Dustwell',340,50,6],['Eastwatch',420,-45,4],['Foxhollow',190,-190,4],['Northfold',-225,-100,5],['Westmere',-430,80,4],['Lowfield',160,150,5],['Quarry Row',60,-215,4]];
export const PLACES = [
  { id: 'town', name: 'Copper Bend', x: 0, z: 40, r: 85 }, { id: 'ship', name: 'The Fallen Ship', x: -95, z: -135, r: 34 }, { id: 'mill', name: 'Windrow Farm', x: 235, z: 20, r: 45 }, { id: 'fair', name: 'The Closed Carnival', x: 80, z: 235, r: 42 },
  { id: 'mine', name: 'Number Four Mine', x: -255, z: -215, r: 36 }, { id: 'dome', name: 'Skylark Observatory', x: 60, z: -285, r: 34 }, { id: 'light', name: 'Saltpoint Light', x: 255, z: 345, r: 32 },
  { id: 'wreck', name: 'The Beached Ferry', x: -20, z: 440, r: 40 }, { id: 'ruin', name: 'The Old Pillars', x: 435, z: 190, r: 40 }, { id: 'giant', name: 'The Giants', x: -400, z: -150, r: 40 },
  ...HAMLETS.map(([name, x, z]) => ({ id: name, name, x, z, r: 34, hamlet: true })),
];
export const MODES = { solo: 1, duo: 2, squad: 4 }, FIGHTERS = 24;
// Everyone has the same health, speed and hit area. Powers move, protect or inform; none can win a fight alone.
export const BODY = { hp: 100, walk: 5.2, sprint: 8.6, jump: 8.6, h: 1.82, r: .42 };
export const HEROES = [
  { id: 'zephrin', name: 'Zephrin', color: '#ff8f6b', power: 'Gale rush', cd: 24, tip: 'Run 45% faster for 4 seconds. You cannot attack while rushing.' },
  { id: 'velisk', name: 'Velisk', color: '#ffd76b', power: 'Glass wings', cd: 32, tip: 'Leap high and glide for 5 seconds. You cannot attack in the air.' },
  { id: 'korrodon', name: 'Korrodon', color: '#e0844a', power: 'Iron orbit', cd: 32, tip: 'Plates soak up 60 damage for 6 seconds.' },
  { id: 'nulla', name: 'Nulla', color: '#b08cff', power: 'Freefall', cd: 22, tip: 'Pull yourself to a spot you aim at, up to 45 metres away.' },
  { id: 'brinewick', name: 'Brinewick', color: '#4fe3d0', power: 'Tidepool', cd: 36, tip: 'A pool that heals your team 7 health a second for 6 seconds.' },
  { id: 'mossagar', name: 'Mossagar', color: '#8fe36b', power: 'Snare', cd: 26, tip: 'Plant a hidden trap. It holds one enemy still for 2 seconds.' },
  { id: 'echorra', name: 'Echorra', color: '#ff7ab8', power: 'Left behind', cd: 26, tip: 'Send out a running copy of yourself to draw fire.' },
  { id: 'fumarok', name: 'Fumarok', color: '#ff7a3c', power: 'Fire line', cd: 28, tip: 'A wall of flame blocks a path for 6 seconds. 9 damage a second.' },
  { id: 'thrumm', name: 'Thrumm', color: '#f2c14e', power: 'Drop the beat', cd: 26, tip: 'Knock back everyone within 9 metres and do 12 damage.' },
  { id: 'dunemaw', name: 'Dunemaw', color: '#e6b878', power: 'Undermine', cd: 32, tip: 'Go underground for 2.5 seconds. Dust shows where you are.' },
  { id: 'hero', name: 'Tavi', color: '#58d8ff', power: 'Overcharge', cd: 28, tip: 'Refill your energy at once. Attacks cost half for 6 seconds.' },
  { id: 'folk0', name: 'Ines', color: '#8ad0e0', power: 'Second wind', cd: 34, tip: 'Heal yourself 40 health over 3 seconds while moving.' },
  { id: 'folk1', name: 'Dov', color: '#e08a6a', power: 'Tracker', cd: 34, tip: 'Mark every enemy within 55 metres for 4 seconds. They see your pulse too.' },
  { id: 'folk2', name: 'Kesi', color: '#8a9ae0', power: 'Care package', cd: 75, tip: 'Call down a small crate. Everyone can see it land.' },
  { id: 'folk3', name: 'Lund', color: '#e8c060', power: 'Harbour fog', cd: 30, tip: 'Throw a cloud that hides everyone inside for 8 seconds.' },
  { id: 'folk4', name: 'Oma', color: '#f0e0c0', power: 'Hot meal', cd: 40, tip: 'Give 25 armour to teammates within 12 metres, and yourself.' },
  { id: 'folk5', name: 'Sefa', color: '#9ad08a', power: 'Barricade', cd: 24, tip: 'Put up a wall of cover. It breaks after 200 damage.' },
  { id: 'folk6', name: 'Juno', color: '#f06a9a', power: 'Short cut', cd: 18, tip: 'Step up to 9 metres ahead in an instant. Walls still stop you.' },
  { id: 'folk7', name: 'Baro', color: '#6ac8a0', power: 'Launch pad', cd: 30, tip: 'Put down a pad that throws anyone up and forward. It lasts 15 seconds.' },
  { id: 'folk8', name: 'Mirel', color: '#c8a0f0', power: 'Long reach', cd: 26, tip: 'Pull every item within 14 metres to your feet.' },
  { id: 'folk9', name: 'Pax', color: '#fff0a0', power: 'Bright idea', cd: 30, tip: 'A flash blinds enemies who look at it for 1.5 seconds.' },
  { id: 'folk10', name: 'Wren', color: '#8ab0b8', power: 'Hush', cd: 34, tip: 'Fade from sight for 4 seconds. Attacking ends it, and the air shimmers.' },
  { id: 'folk11', name: 'Idris', color: '#ff8a7a', power: 'Lifeline', cd: 60, tip: 'Lift every downed teammate within 12 metres, and heal yourself 25.' },
  { id: 'folk12', name: 'Tova', color: '#7aa0ff', power: 'Storm coat', cd: 45, tip: 'The Static cannot hurt you for 8 seconds.' },
];
export const FORMS = [], BEACONS = [], SHRINES = [];
export const HERO = Object.fromEntries(HEROES.map(h => [h.id, h]));
// Zone stages: seconds of calm, seconds of closing, new radius, damage a second outside.
export const ZONE = [[80, 55, 330, 1], [55, 45, 180, 2], [42, 38, 90, 4], [32, 30, 40, 7], [24, 26, 14, 11], [12, 24, 0, 16]];
export const DROPS = [105, 215, 320];
export const NAMES = ['Asha','Bo','Cato','Dara','Eli','Farah','Gus','Hana','Ilya','Jun','Kofi','Lena','Milo','Nadia','Omar','Priya','Quill','Rosa','Sami','Tess','Uma','Viktor','Wes','Yara','Zane','Ravi','Mina','Theo'];
