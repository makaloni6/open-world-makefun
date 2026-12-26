// The gazetteer of Kindlemoor: every named place, beacon, road, river and dock, in metres.
// x runs east, z runs south, the island is centred on the lake. Terrain, models, map and tasks all read this file.
export const WORLD_HALF = 800;
export const SEA_EDGE = 770;

/** Places worth walking to. `flat` is the radius levelled for it, `height` fixes its ground level when given. */
export const LANDMARKS = [
  { id: 'candlewick', name: 'Candlewick Village', x: 0, z: 500, flat: 46, height: 11, found: 60, top: 16, note: 'Home of the lamplighters.' },
  { id: 'windmill', name: 'Wick Mill', x: -150, z: 425, flat: 20, height: 27, skirt: 3.2, found: 45, top: 34, note: 'Its sails turn even when there is no wind.' },
  { id: 'spire', name: 'The Hearth Spire', x: 0, z: 0, flat: 30, height: 5, found: 62, top: 128, note: 'The first lamp, and the last to be lit.' },
  { id: 'bough', name: 'The Elder Bough', x: -450, z: -20, flat: 34, height: 19, found: 60, top: 82, note: 'Older than the island, says the island.' },
  { id: 'colossus', name: 'The Patient Giant', x: 455, z: -60, flat: 40, height: 17, found: 70, top: 72, note: 'It sat down to wait for the light.' },
  { id: 'hollowhorn', name: 'Hollowhorn Observatory', x: -40, z: -470, flat: 25, height: 156, found: 48, top: 34, note: 'You can see every lamp from here.' },
  { id: 'gullstone', name: 'Gullstone Light', x: 560, z: 590, flat: 30, height: 8, found: 60, top: 62, note: 'Only boats and birds arrive.' },
  { id: 'saltmere', name: 'Saltmere Harbour', x: 392, z: 468, flat: 34, height: 4, found: 50, top: 14, note: 'Smells of rope and oranges.' },
  { id: 'whale', name: 'The Whale at Rest', x: -540, z: 325, flat: 26, height: 5, found: 48, top: 20, note: 'Nobody remembers the tide that brought it.' },
  { id: 'quorum', name: 'The Quorum', x: -425, z: -380, flat: 26, height: 34, found: 42, top: 18, note: 'Nine stones. Count again: ten.' },
  { id: 'organ', name: 'The Basalt Organ', x: 530, z: -330, flat: 22, height: 14, found: 50, top: 46, note: 'It plays one note, in storms.' },
  { id: 'aqueduct', name: 'Oldwater Arches', x: 232, z: 262, flat: 20, height: 13, found: 50, top: 26, note: 'It carried water to a town that left.' },
];

/** The squares of the two towns are paved this far from their middles, and their streets a little further. */
export const PAVED = [{ x: 0, z: 500, square: 18.5, streets: 44 }, { x: 392, z: 468, square: 19, streets: 40 }];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

/**
 * The six lamps. (bx, bz) is where you stand to light one, `reach` is how far its light gives colour back, and
 * `overlook` is where to watch that colour roll out from: the eye, then what it looks at.
 */
export const BEACONS = [
  { id: 'windmill', bx: -138, bz: 436, reach: 212, tint: [1.0, 0.72, 0.3], overlook: [[40, 47, 546], [-32, 18, 474]] },
  { id: 'bough', bx: -428, bz: -10, reach: 410, tint: [0.62, 1.0, 0.45], overlook: [[-318, 62, 92], [-436, 40, -20]] },
  { id: 'colossus', bx: 432, bz: -50, reach: 410, tint: [1.0, 0.5, 0.25], overlook: [[330, 70, 62], [448, 44, -58]] },
  { id: 'gullstone', bx: 548, bz: 582, reach: 420, tint: [0.45, 0.85, 1.0], overlook: [[352, 40, 404], [446, 8, 516]] },
  { id: 'hollowhorn', bx: -34, bz: -455, reach: 410, tint: [0.8, 0.7, 1.0], overlook: [[72, 206, -330], [-34, 164, -462]] },
  { id: 'spire', bx: 0, bz: 22, reach: 1500, tint: [1.0, 0.85, 0.5], overlook: [[26, 118, 372], [0, 62, 0]] },
];

export const LAKE_RADIUS = 150;

export const RIVERS = [
  [[-95, 105], [-150, 190], [-255, 290], [-325, 400], [-400, 520], [-440, 700]],
  [[105, -100], [170, -190], [285, -265], [370, -390], [450, -520], [520, -720]],
];

/**
 * Ways across the island. Roads are wide, lamp-lit and open to the windrover; trails are short, steep and dark.
 * The causeway only exists once the outer lamps burn, and the sea lane only for boats.
 */
export const WAYS = [
  { kind: 'road', name: 'Lamplighters Road', points: [[0, 500], [22, 425], [-22, 340], [12, 270], [0, 215]] },
  { kind: 'road', name: 'Mill Lane', points: [[0, 500], [-55, 492], [-100, 462], [-150, 445]] },
  { kind: 'road', name: 'Lakeside South', points: [[0, 215], [-80, 208], [-165, 150], [-215, 30]] },
  { kind: 'road', name: 'Lakeside West', points: [[-215, 30], [-205, -90], [-125, -188], [-20, -215]] },
  { kind: 'road', name: 'Lakeside North', points: [[-20, -215], [90, -208], [180, -125], [215, 20]] },
  { kind: 'road', name: 'Lakeside East', points: [[215, 20], [205, 115], [115, 195], [0, 215]] },
  { kind: 'road', name: 'Bough Road', points: [[-215, 30], [-300, 62], [-365, 25], [-428, 8]] },
  { kind: 'road', name: 'Hollowhorn Switchbacks', points: [[-20, -215], [-60, -275], [70, -318], [85, -352], [-60, -350], [-165, -372], [-160, -408], [-80, -410], [-34, -445]] },
  { kind: 'road', name: 'Giants Road', points: [[215, 20], [285, 62], [350, 20], [400, -45], [432, -40]] },
  { kind: 'road', name: 'Harbour Road', points: [[0, 500], [110, 522], [225, 482], [310, 505], [385, 468]] },
  { kind: 'road', name: 'Orchard Road', points: [[215, 20], [282, 140], [318, 285], [352, 385], [385, 468]] },
  { kind: 'road', name: 'Ninearch Road', points: [[-150, 445], [-235, 432], [-345, 425], [-440, 385], [-528, 340]] },
  { kind: 'road', name: 'Moor Road', points: [[-428, 8], [-485, -110], [-455, -240], [-425, -362]] },
  { kind: 'road', name: 'Organ Road', points: [[432, -40], [505, -130], [470, -240], [515, -318]] },
  { kind: 'trail', name: 'Goat Stair', points: [[-20, -215], [-32, -300], [-10, -380], [-34, -445]] },
  { kind: 'trail', name: 'Millers Cut', points: [[-150, 445], [-120, 340], [-60, 270], [0, 215]] },
  { kind: 'trail', name: 'Gorge Cut', points: [[215, 20], [300, -40], [372, -92], [432, -40]] },
  { kind: 'trail', name: 'Tidewrack Path', points: [[-528, 340], [-590, 200], [-540, 80], [-428, 8]] },
  { kind: 'trail', name: 'Heron Way', points: [[-215, 30], [-262, 160], [-400, 262], [-528, 340]] },
  { kind: 'trail', name: 'Stonecounters Walk', points: [[-425, -362], [-320, -395], [-235, -385], [-165, -372]] },
  { kind: 'trail', name: 'Archway Path', points: [[115, 195], [175, 232], [232, 246], [318, 285]] },
  { kind: 'causeway', name: 'The Risen Causeway', points: [[0, 215], [0, 150], [0, 85], [0, 26]] },
  { kind: 'sea', name: 'Gullstone Crossing', points: [[385, 468], [432, 498], [490, 545], [536, 572], [548, 582]] },
];

/** Where the little boats wait. */
export const DOCKS = [
  { x: 432, z: 494, yaw: 0.9 },
  { x: 524, z: 562, yaw: -2.2 },
  { x: 20, z: 178, yaw: 3.1 },
  { x: -592, z: 372, yaw: -1.8 },
];

/** Shards of the old light, hidden off the roads. Each one found lets the lantern burn longer. */
export const SPARKS = [
  [-176, 410], [58, 452], [-60, 300], [140, 420], [232, 280], [300, 380], [455, 420], [600, 612],
  [390, 60], [482, -96], [560, -345], [372, -110], [250, -330], [60, -285], [-64, -492], [-140, -300],
  [-300, -300], [-408, -398], [-560, -140], [-478, -38], [-330, 110], [-560, 300], [-420, 470], [6, -32],
];

export const GLOWCAPS = [[-500, 26], [-392, -78], [-486, -86]];
export const LENS_AT = [232, 254];
