// All names, places and rules of the game live here.
export const WORLD = 1400;
export const TOWN = { x: 0, z: 40, r: 85 };
export const BEACONS = [
  { id: 'meadow', name: 'Meadow Beacon', x: 130, z: -110, foes: ['gloom', 'gloom', 'wisp'], boss: null },
  { id: 'wood', name: 'Greenwood Beacon', x: -360, z: -50, foes: ['gloom', 'gloom', 'wisp', 'wisp'], boss: 'Rootbiter' },
  { id: 'peak', name: 'Frostcrown Beacon', x: -80, z: -345, foes: ['wisp', 'wisp', 'brute'], boss: 'Old Rime' },
  { id: 'dune', name: 'Ochre Beacon', x: 375, z: 90, foes: ['gloom', 'gloom', 'gloom', 'brute'], boss: 'The Sandwarden' },
  { id: 'mere', name: 'Mirrormere Beacon', x: -270, z: 235, foes: ['wisp', 'wisp', 'wisp', 'brute'], boss: 'Mother Silt' },
];
export const CRATER = { x: 330, z: -300, r: 62 };
// pts/lines: the constellation drawn at the shrine and in the menu.
export const FORMS = [
  { id: 'stag', name: 'Bramblehart', kind: 'Thorn stag', color: '#8fe36b', speed: 17, jump: 11, r: .9, eye: 2.3, climb: .45, cost: 22, cd: 2.2,
    atk: 'Antler gore', abi: 'Thicket charge', tip: 'Fastest on open ground. The charge runs straight through a pack.', pts: [[0,-3],[-1,-1.6],[1,-1.6],[-2.2,0],[2.2,0],[-1,1.2],[1,1.2],[-2.6,2.2],[2.6,2.2],[0,-.4]], lines: [[0,1],[0,2],[1,9],[2,9],[9,5],[9,6],[5,3],[6,4],[5,7],[6,8]] },
  { id: 'heron', name: 'Kitewing', kind: 'Sky heron', color: '#7fd4ff', speed: 20, jump: 9, r: .7, eye: 2.4, climb: .6, fly: true, cost: 24, cd: 3,
    atk: 'Quill volley', abi: 'Updraft', tip: 'Hold Space to climb, C to dive. Updraft throws enemies away from you.', pts: [[-3,1],[-1.5,1.6],[0,.6],[1.5,1.6],[3,1],[0,-1],[.4,-2.6],[-.4,-2.6],[0,2]], lines: [[0,1],[1,2],[2,3],[3,4],[2,5],[5,6],[5,7],[2,8]] },
  { id: 'tortoise', name: 'Drumshell', kind: 'Hill tortoise', color: '#ffb35c', speed: 7, jump: 6, r: 1.4, eye: 2.2, climb: .5, armor: .4, cost: 34, cd: 7,
    atk: 'Ground beat', abi: 'Closed shell', tip: 'Takes less than half damage. Inside the shell nothing hurts, and each beat strikes back.', pts: [[-2.4,0],[-1.5,1.6],[0,2.2],[1.5,1.6],[2.4,0],[3.2,.5],[-1.6,-1.2],[1.6,-1.2]], lines: [[0,1],[1,2],[2,3],[3,4],[4,0],[4,5],[0,6],[4,7],[1,3]] },
  { id: 'spider', name: 'Loomweaver', kind: 'Silk spider', color: '#e9e3ff', speed: 12, jump: 11, r: 1, eye: 1.9, climb: 0, cost: 16, cd: 1.2,
    atk: 'Silk shot', abi: 'Threadline', tip: 'Climbs any cliff. Threadline reels you to whatever you aim at.', pts: [[0,.8],[0,-.6],[-2,2],[2,2],[-2.8,.6],[2.8,.6],[-2.4,-1.4],[2.4,-1.4],[0,-2]], lines: [[0,1],[0,2],[0,3],[0,4],[0,5],[1,6],[1,7],[1,8]] },
  { id: 'otter', name: 'Tidemane', kind: 'River otter', color: '#4fe3d0', speed: 12, swim: 24, jump: 10, r: .7, eye: 1.5, climb: .6, cost: 26, cd: 2.6,
    atk: 'Water bolt', abi: 'Breaker', tip: 'Twice as fast in water, and water slowly heals it.', pts: [[-3,-.6],[-1.6,.2],[0,.9],[1.4,.6],[2.6,1.4],[3.2,.8],[-.6,-.8],[1.2,-.9]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[1,6],[3,7]] },
  { id: 'eel', name: 'Skycoil', kind: 'Storm eel', color: '#ffe45c', speed: 15, jump: 10, r: .7, eye: 2.4, climb: .4, hover: 1.1, cost: 36, cd: 6,
    atk: 'Arc bolt', abi: 'Thunder coil', tip: 'Floats over water. Arc bolt jumps between nearby enemies.', pts: [[-3,-1.4],[-2,-.2],[-.8,-.8],[.2,.4],[1.4,-.1],[2.2,1.2],[3,1.8],[2.4,2.2]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,5]] },
  { id: 'fox', name: 'Glasstail', kind: 'Mirror fox', color: '#ff7ab8', speed: 16, jump: 12, r: .7, eye: 1.6, climb: .55, cost: 24, cd: 3.5,
    atk: 'Twin claws', abi: 'Afterimage', tip: 'Blinks forward and leaves a copy that enemies chase until it bursts.', pts: [[-2.8,1.6],[-1.6,.2],[0,.2],[1.6,.4],[2.4,1.4],[3,.2],[-1.2,-1.4],[1.2,-1.4]], lines: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,3],[1,6],[3,7]] },
  { id: 'bear', name: 'Rimepaw', kind: 'Glacier bear', color: '#a8ecff', speed: 10, jump: 8, r: 1.4, eye: 2.6, climb: .5, armor: .7, iceWalk: true, cost: 30, cd: 4,
    atk: 'Heavy swipe', abi: 'Winter breath', tip: 'Water turns to ice under its feet. Frozen enemies take double damage.', pts: [[-2.6,.4],[-1.4,1.4],[.6,1.5],[1.8,1],[2.9,.6],[-1.8,-1.4],[-.6,-1.4],[1,-1.4],[2,-1.2]], lines: [[0,1],[1,2],[2,3],[3,4],[0,5],[1,6],[2,7],[3,8]] },
  { id: 'hare', name: 'Cometfoot', kind: 'Star hare', color: '#ff9466', speed: 16, jump: 25, r: .7, eye: 1.6, climb: .4, cost: 28, cd: 2.5,
    atk: 'Spring kick', abi: 'Starfall', tip: 'Jumps over houses. Starfall hits harder the higher you begin.', pts: [[.6,3],[.9,1.2],[1.8,2.8],[1.5,1],[1.2,.2],[-.6,-.2],[-1.8,-1.4],[.4,-1.6],[-2.4,-.4]], lines: [[0,1],[2,3],[1,3],[1,4],[4,5],[5,6],[5,7],[6,8]] },
  { id: 'owl', name: 'Hourfeather', kind: 'Clock owl', color: '#c79bff', speed: 14, jump: 13, r: .8, eye: 2.1, climb: .6, glide: true, cost: 40, cd: 9,
    atk: 'Moon bolt', abi: 'Still hour', tip: 'Hold Space to glide. Still hour slows everything but you.', pts: [[-1.4,2],[1.4,2],[-.7,1.1],[.7,1.1],[0,.5],[-1.8,-.4],[1.8,-.4],[0,-2]], lines: [[0,2],[1,3],[2,4],[3,4],[0,5],[1,6],[5,7],[6,7]] },
];
export const STARTERS = ['stag', 'heron', 'tortoise'];
export const SHRINES = [
  { form: 'spider', x: -435, z: 60 }, { form: 'otter', x: -170, z: 345 }, { form: 'eel', x: 170, z: 400 }, { form: 'fox', x: 215, z: -215 },
  { form: 'bear', x: -200, z: -290 }, { form: 'hare', x: 430, z: -70 }, { form: 'owl', x: -225, z: -130 },
];
export const ROADS = [[[0,40],[60,-20],[130,-110],[215,-215],[285,-262]],[[0,40],[-90,20],[-225,-20],[-360,-50],[-435,60]],[[0,40],[110,60],[240,70],[375,90],[430,-70]],[[0,40],[-40,-70],[-40,-190],[-80,-250]],[[0,40],[-60,130],[-130,210],[-170,345]],[[0,40],[60,180],[130,300],[170,400]],[[-225,-20],[-225,-130]]];
export const RACES = [
  { id: 'run', npc: 'Bram', form: 'stag', par: 48, title: 'The hedge run', pts: [[70,20],[120,-30],[175,-70],[200,-20],[230,50],[180,105],[115,120],[60,90]] },
  { id: 'sky', npc: 'Ivo', form: 'heron', par: 60, title: 'The kite line', pts: [[40,-30,34],[70,-120,48],[20,-200,72],[-60,-230,96],[-150,-180,80],[-190,-80,52],[-130,10,36],[-50,60,28]] },
  { id: 'swim', npc: 'Sanna', form: 'otter', par: 45, title: 'The mere circuit', pts: [[-200,205],[-215,280],[-265,310],[-330,280],[-345,220],[-310,165],[-250,160],[-205,190]] },
];
export const NPCS = [
  { name: 'Odalys', role: 'Keeper of the lamps', x: 9, z: 28, look: 0 },
  { name: 'Bram', role: 'Hedge warden', x: 52, z: 30, look: 1, race: 'run' },
  { name: 'Ivo', role: 'Kite maker', x: 28, z: -14, look: 2, race: 'sky' },
  { name: 'Sanna', role: 'Ferry pilot', x: -188, z: 178, look: 3, race: 'swim' },
  { name: 'Pim', role: 'Baker', x: -22, z: 52, look: 4 },
];
export const TIPS = [
  'Shards of the fallen sky are scattered everywhere. Every five you carry makes you hardier.',
  'My oven went out when the Hush came. A lit beacon keeps them off for good, they say.',
  'The bear of the high pass walks on water. Sounds like a joke, but the ferry pilot swears to it.',
  'If you see stones standing in a ring, go and look. Something is asleep there.',
  'Open your map once a beacon burns. The lamps will carry you between them.',
];
export const STORY = {
  intro: [['Odalys', 'Wren, you are awake. Good. Ten constellations fell out of the sky last night, and the dark that lived behind them came down too.'], ['Odalys', 'We call it the Hush. It puts out lamps. Then it puts out people.'], ['Wren', 'My lantern was humming when I woke up. There are three lights in it that were not there before.'], ['Odalys', 'Then three of the star-beasts chose you. Bramblehart, Kitewing and Drumshell. Ask, and you will wear their shape.'], ['Odalys', 'Start with the Meadow Beacon, up the north-east road. Clear the Hush from it and light it.']],
  second: [['Odalys', 'I saw it catch from here. The first new light in a night and a day.'], ['Odalys', 'Four beacons are still cold: Greenwood in the west, Frostcrown on the mountain, Ochre in the dunes, and Mirrormere on its island.'], ['Wren', 'And the other seven star-beasts?'], ['Odalys', 'Asleep in the stone rings. Wake them as you find them. You will want every one before the end.']],
  final: [['Wren', 'All five are burning. The light is pointing somewhere.'], ['Wren', 'North-east, past the fox stones. The crater. Whatever tore the sky open is still sitting in the hole.']],
  end: [['Wren', 'It is quiet. The good kind.'], ['Odalys', 'Look up, Wren. The gaps are filling in.'], ['Wren', 'The ten are still in my lantern. I think they want to stay a while.'], ['Odalys', 'Then walk them home slowly. The island is yours to wander.']],
};
export const FORM = Object.fromEntries(FORMS.map(f => [f.id, f]));
export const PLACES = [
  { id: 'town', name: 'Harrowick', x: 0, z: 40, r: 85 }, { id: 'mill', name: 'Threewinds Farm', x: 235, z: 20, r: 45 }, { id: 'fair', name: 'The Moonwheel Fair', x: 80, z: 235, r: 42 },
  { id: 'mine', name: 'Copperdeep Mine', x: -255, z: -215, r: 36 }, { id: 'dome', name: 'Starwatch Observatory', x: 60, z: -265, r: 34 }, { id: 'light', name: 'Gannet Light', x: 255, z: 345, r: 32 },
  { id: 'wreck', name: 'Wreck of the Marigold', x: -20, z: 440, r: 40 }, { id: 'ruin', name: 'The Leaning Court', x: 435, z: 190, r: 40 }, { id: 'giant', name: 'The Elder Grove', x: -400, z: -150, r: 40 },
  { id: 'wood', name: 'Greenwood', x: -360, z: -50, r: 60 }, { id: 'peak', name: 'Frostcrown', x: -80, z: -345, r: 70 }, { id: 'mere', name: 'Mirrormere', x: -270, z: 235, r: 110 }, { id: 'crater', name: 'The Torn Crater', x: 330, z: -300, r: 80 },
];
