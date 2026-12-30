// All names, places and rules of the game live here.
export const WORLD = 1400;
export const TOWN = { x: 0, z: 40, r: 85 };
export const BEACONS = [
  { id: 'meadow', name: 'Meadow Relay', x: 130, z: -110, foes: ['gloom', 'gloom', 'wisp'], boss: null },
  { id: 'wood', name: 'Pinewood Relay', x: -360, z: -50, foes: ['gloom', 'gloom', 'wisp', 'wisp'], boss: 'Tracker Nine' },
  { id: 'peak', name: 'Summit Relay', x: -80, z: -345, foes: ['wisp', 'wisp', 'brute'], boss: 'Coldframe' },
  { id: 'dune', name: 'Dune Relay', x: 375, z: 90, foes: ['gloom', 'gloom', 'gloom', 'brute'], boss: 'Siege Unit Oram' },
  { id: 'mere', name: 'Lake Relay', x: -270, z: 235, foes: ['wisp', 'wisp', 'wisp', 'brute'], boss: 'The Overseer' },
];
export const CRATER = { x: 330, z: -300, r: 62 };
// pts/lines: the constellation drawn at the shrine and in the menu.
export const FORMS = [
  { id: 'zephrin', name: 'Zephrin', kind: 'The runner', color: '#ff8f6b', speed: 21, jump: 11, r: .45, eye: 1.7, climb: .5, cost: 22, cd: 2,
    atk: 'Slipstream kick', abi: 'Gale rush', tip: 'The fastest on foot. Gale rush cuts straight through a group.', pts: [[0,-3],[-1,-1.6],[1,-1.6],[-2.2,0],[2.2,0],[-1,1.2],[1,1.2],[-2.6,2.2],[2.6,2.2],[0,-.4]], lines: [[0,1],[0,2],[1,9],[2,9],[9,5],[9,6],[5,3],[6,4],[5,7],[6,8]] },
  { id: 'velisk', name: 'Velisk', kind: 'The glass pilot', color: '#ffd76b', speed: 20, jump: 9, r: .45, eye: 1.7, climb: .6, fly: true, cost: 24, cd: 3,
    atk: 'Light darts', abi: 'Flare burst', tip: 'Hold Space to climb, C to dive. Flare burst throws enemies back.', pts: [[-3,1],[-1.5,1.6],[0,.6],[1.5,1.6],[3,1],[0,-1],[.4,-2.6],[-.4,-2.6],[0,2]], lines: [[0,1],[1,2],[2,3],[3,4],[2,5],[5,6],[5,7],[2,8]] },
  { id: 'korrodon', name: 'Korrodon', kind: 'The iron giant', color: '#e0844a', speed: 8, jump: 7, r: .8, eye: 2.2, climb: .5, armor: .4, cost: 34, cd: 7,
    atk: 'Ground pound', abi: 'Iron orbit', tip: 'Takes less than half damage. Iron orbit blocks everything while the plates strike back.', pts: [[-2.4,0],[-1.5,1.6],[0,2.2],[1.5,1.6],[2.4,0],[3.2,.5],[-1.6,-1.2],[1.6,-1.2]], lines: [[0,1],[1,2],[2,3],[3,4],[4,0],[4,5],[0,6],[4,7],[1,3]] },
  { id: 'nulla', name: 'Nulla', kind: 'The gravity walker', color: '#b08cff', speed: 12, jump: 12, r: .45, eye: 1.75, climb: 0, cost: 16, cd: 1.2,
    atk: 'Heavy orb', abi: 'Freefall', tip: 'Walks up any cliff. Freefall pulls you to whatever you aim at.', pts: [[0,.8],[0,-.6],[-2,2],[2,2],[-2.8,.6],[2.8,.6],[-2.4,-1.4],[2.4,-1.4],[0,-2]], lines: [[0,1],[0,2],[0,3],[0,4],[0,5],[1,6],[1,7],[1,8]] },
  { id: 'brinewick', name: 'Brinewick', kind: 'The deep diver', color: '#4fe3d0', speed: 12, swim: 24, jump: 10, r: .45, eye: 1.65, climb: .6, cost: 26, cd: 2.6,
    atk: 'Pressure bolt', abi: 'Tidewall', tip: 'Twice as fast in water, and water slowly heals this form.', pts: [[-3,-.6],[-1.6,.2],[0,.9],[1.4,.6],[2.6,1.4],[3.2,.8],[-.6,-.8],[1.2,-.9]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[1,6],[3,7]] },
  { id: 'mossagar', name: 'Mossagar', kind: 'The gardener', color: '#8fe36b', speed: 11, jump: 10, r: .55, eye: 1.85, climb: .4, waterWalk: true, cost: 36, cd: 6,
    atk: 'Vine lash', abi: 'Thornstorm', tip: 'Lily pads open underfoot on water. Vine lash jumps between nearby enemies.', pts: [[-3,-1.4],[-2,-.2],[-.8,-.8],[.2,.4],[1.4,-.1],[2.2,1.2],[3,1.8],[2.4,2.2]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,5]] },
  { id: 'echorra', name: 'Echorra', kind: 'The mirror twin', color: '#ff7ab8', speed: 16, jump: 12, r: .45, eye: 1.7, climb: .55, cost: 24, cd: 3.5,
    atk: 'Shard blades', abi: 'Left behind', tip: 'Blinks forward and leaves a copy that enemies chase until it shatters.', pts: [[-2.8,1.6],[-1.6,.2],[0,.2],[1.6,.4],[2.4,1.4],[3,.2],[-1.2,-1.4],[1.2,-1.4]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,3],[1,6],[3,7]] },
  { id: 'fumarok', name: 'Fumarok', kind: 'The furnace keeper', color: '#ff7a3c', speed: 10, jump: 8, r: .65, eye: 2, climb: .5, armor: .7, cost: 30, cd: 4,
    atk: 'Ember fist', abi: 'Open furnace', tip: 'A slow, heavy hitter. Open furnace sets enemies alight and they keep burning.', pts: [[-2.6,.4],[-1.4,1.4],[.6,1.5],[1.8,1],[2.9,.6],[-1.8,-1.4],[-.6,-1.4],[1,-1.4],[2,-1.2]], lines: [[0,1],[1,2],[2,3],[3,4],[0,5],[1,6],[2,7],[3,8]] },
  { id: 'thrumm', name: 'Thrumm', kind: 'The drummer', color: '#f2c14e', speed: 15, jump: 25, r: .5, eye: 1.75, climb: .4, cost: 28, cd: 2.5,
    atk: 'Bass punch', abi: 'Drop the beat', tip: 'Jumps over houses. Drop the beat hits harder the higher you begin.', pts: [[.6,3],[.9,1.2],[1.8,2.8],[1.5,1],[1.2,.2],[-.6,-.2],[-1.8,-1.4],[.4,-1.6],[-2.4,-.4]], lines: [[0,1],[2,3],[1,3],[1,4],[4,5],[5,6],[5,7],[6,8]] },
  { id: 'dunemaw', name: 'Dunemaw', kind: 'The tunneller', color: '#e6b878', speed: 13, jump: 10, r: .55, eye: 1.8, climb: .5, armor: .8, cost: 30, cd: 4,
    atk: 'Boulder throw', abi: 'Undermine', tip: 'Undermine takes you below ground, where nothing can hit you, then bursts up.', pts: [[-1.4,2],[1.4,2],[-.7,1.1],[.7,1.1],[0,.5],[-1.8,-.4],[1.8,-.4],[0,-2]], lines: [[0,2],[1,3],[2,4],[3,4],[0,5],[1,6],[5,7],[6,7]] },
];
export const STARTERS = ['zephrin', 'velisk', 'korrodon'];
export const SHRINES = [
  { form: 'nulla', x: -435, z: 60 }, { form: 'brinewick', x: -170, z: 345 }, { form: 'mossagar', x: 170, z: 400 }, { form: 'echorra', x: 215, z: -215 },
  { form: 'fumarok', x: -200, z: -290 }, { form: 'thrumm', x: 430, z: -70 }, { form: 'dunemaw', x: -225, z: -130 },
];
export const ROADS = [[[0,40],[60,-20],[130,-110],[215,-215],[285,-262]],[[0,40],[-90,20],[-225,-20],[-360,-50],[-435,60]],[[0,40],[110,60],[240,70],[375,90],[430,-70]],[[0,40],[-40,-70],[-40,-190],[-80,-250]],[[0,40],[-60,130],[-130,210],[-170,345]],[[0,40],[60,180],[130,300],[170,400]],[[-225,-20],[-225,-130]]];
export const RACES = [
  { id: 'run', npc: 'Dov', form: 'zephrin', par: 48, title: 'The fence line', pts: [[70,20],[120,-30],[175,-70],[200,-20],[230,50],[180,105],[115,120],[60,90]] },
  { id: 'sky', npc: 'Kesi', form: 'velisk', par: 60, title: 'The updraft line', pts: [[40,-30,34],[70,-120,48],[20,-200,72],[-60,-230,96],[-150,-180,80],[-190,-80,52],[-130,10,36],[-50,60,28]] },
  { id: 'swim', npc: 'Lund', form: 'brinewick', par: 45, title: 'The lake circuit', pts: [[-200,205],[-215,280],[-265,310],[-330,280],[-345,220],[-310,165],[-250,160],[-205,190]] },
];
export const NPCS = [
  { name: 'Ines', role: 'Garage owner', x: 9, z: 28, look: 0 },
  { name: 'Dov', role: 'Ranch hand', x: 52, z: 30, look: 1, race: 'run' },
  { name: 'Kesi', role: 'Crop pilot', x: 28, z: -14, look: 2, race: 'sky' },
  { name: 'Lund', role: 'Boat mechanic', x: -188, z: 178, look: 3, race: 'swim' },
  { name: 'Oma', role: 'Diner cook', x: -22, z: 52, look: 4 },
];
export const TIPS = [
  'Bits of that ship came down all over. Every five core shards you carry makes you tougher.',
  'My grill died when the machines came. A live relay keeps them out for good, they say.',
  'Someone made of leaves walked across the river last night. Did not even get wet feet.',
  'If you see stones standing in a ring, go and look. There is a pod asleep in the middle.',
  'Check your map once a relay is live. The core can jump you between them.',
];
export const STORY = {
  intro: [['Ines', 'Tavi! You are up. That thing from the ship is still stuck to your chest, and it is still glowing.'], ['Tavi', 'It talks. Sort of. It says it is a core, and that it remembers ten heroes from long ago.'], ['Ines', 'Remembers them how?'], ['Tavi', 'Well enough that I can become them. Three so far: Zephrin, Velisk and Korrodon.'], ['Ines', 'Then do it fast. Machines called Reclaimers want it back, and they shut down our relays. Start with the Meadow Relay, up the north-east road.']],
  second: [['Ines', 'The garage lights came back on. You did that.'], ['Ines', 'Four relays are still dark: Pinewood in the west, the Summit, the Dunes, and the one on the lake island.'], ['Tavi', 'And the other seven people in the core?'], ['Ines', 'Their pods landed in the stone rings. Wake them when you find them. You will need everyone.']],
  final: [['Tavi', 'All five are live. The signal is pointing at something.'], ['Tavi', 'The crater, north-east. Whatever sends the Reclaimers is sitting right in it.']],
  end: [['Tavi', 'It stopped. All of them just stopped.'], ['Ines', 'And the ten? Do they go home now?'], ['Tavi', 'They say this is a good place to be remembered. They would like to stay.'], ['Ines', 'Then dinner is at seven. Bring everybody.']],
};
export const FORM = Object.fromEntries(FORMS.map(f => [f.id, f]));
export const PLACES = [
  { id: 'town', name: 'Copper Bend', x: 0, z: 40, r: 85 }, { id: 'ship', name: 'The Fallen Ship', x: -95, z: -135, r: 34 }, { id: 'mill', name: 'Windrow Farm', x: 235, z: 20, r: 45 }, { id: 'fair', name: 'The Closed Carnival', x: 80, z: 235, r: 42 },
  { id: 'mine', name: 'Number Four Mine', x: -255, z: -215, r: 36 }, { id: 'dome', name: 'Skylark Observatory', x: 60, z: -265, r: 34 }, { id: 'light', name: 'Saltpoint Light', x: 255, z: 345, r: 32 },
  { id: 'wreck', name: 'The Beached Ferry', x: -20, z: 440, r: 40 }, { id: 'ruin', name: 'The Old Pillars', x: 435, z: 190, r: 40 }, { id: 'giant', name: 'The Giants', x: -400, z: -150, r: 40 },
  { id: 'wood', name: 'Pinewood', x: -360, z: -50, r: 60 }, { id: 'peak', name: 'Summit Ridge', x: -80, z: -345, r: 70 }, { id: 'mere', name: 'Lake Verity', x: -270, z: 235, r: 110 }, { id: 'crater', name: 'The Impact Crater', x: 330, z: -300, r: 80 },
];
