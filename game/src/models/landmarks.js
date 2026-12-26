// Which sculptor builds each of the twelve landmarks, and how what they made in their own frame is set down in the world.
import { sculptHarbour, sculptVillage } from './town.js';
import { sculptArches, sculptBough, sculptGiant, sculptGullstone, sculptMill, sculptObservatory, sculptOrgan, sculptQuorum, sculptSpire, sculptWhale } from './wonders.js';

const SCULPTORS = {
  windmill: { sculpt: sculptMill, yaw: 0.5 }, spire: { sculpt: sculptSpire, yaw: 0 }, bough: { sculpt: sculptBough, yaw: 0 },
  colossus: { sculpt: sculptGiant, yaw: -1.35 }, hollowhorn: { sculpt: sculptObservatory, yaw: 0.15 }, gullstone: { sculpt: sculptGullstone, yaw: 0 },
  candlewick: { sculpt: sculptVillage, yaw: 0 }, saltmere: { sculpt: sculptHarbour, yaw: 0 }, whale: { sculpt: sculptWhale, yaw: 0.6 },
  quorum: { sculpt: sculptQuorum, yaw: 0 }, organ: { sculpt: sculptOrgan, yaw: 0 }, aqueduct: { sculpt: sculptArches, yaw: 0.9 },
};

/** Build one landmark and turn its local fire, solids and moving parts into world coordinates. */
export function buildLandmark(place, terrain) {
  const { sculpt, yaw } = SCULPTORS[place.id];
  const made = sculpt(place, terrain);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const outward = ([x, y, z]) => [place.x + x * c + z * s, place.height + y, place.z - x * s + z * c];
  return {
    model: made.model, yaw,
    flame: made.flame && outward(made.flame),
    solids: made.solids.map((o) => {
      const [x, , z] = outward([o.x, 0, o.z]);
      return { x, z, r: o.r };
    }),
    moving: made.moving.map((part) => ({ ...part, at: outward(part.at), yaw })),
  };
}
