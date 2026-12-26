// Weighs the ways to wherever you are going: how long each takes with what you have, how much of your flame the dark
// stretches will burn, and how many things nobody has found yet lie beside it. The HUD's fingerposts and the chart
// both read this, so the choice between a quick dark trail and a slow bright road is always in front of you.
import { LANDMARKS } from '../world/atlas.js';
import { clamp } from '../core/math.js';

const FOOT = 8, SKIFF = 14, KITE = 14.5;
/** What the windrover keeps up on level road, trail and open grass, once corners are allowed for. */
const ROVER = { road: 23, trail: 18, rough: 13.5 };
const GLIDE = 7.2;
const LANTERN_SECONDS = 62;

/** Walk a route's points a few metres at a time. */
function* strides(points, stride = 8) {
  for (let i = 1; i < points.length; i += 1) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const length = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.round(length / stride));
    for (let k = 1; k <= steps; k += 1) yield { x: ax + ((bx - ax) * k) / steps, z: az + ((bz - az) * k) / steps, length: length / steps };
  }
}

/** Unfound places and sparks you would come close to. The one you are going to does not count. */
function findsBeside(points, game) {
  const { discoveries } = game;
  const goal = points.at(-1);
  const beside = (x, z, reach) => points.some(([px, pz]) => Math.hypot(px - x, pz - z) < reach);
  const places = LANDMARKS.filter((l) => !discoveries.found.has(l.id) && Math.hypot(l.x - goal[0], l.z - goal[1]) > 50 && beside(l.x, l.z, l.found));
  const sparks = discoveries.sparks.filter((s) => !s.taken && beside(s.x, s.z, 40));
  return places.length + sparks.length;
}

function weigh(route, kind, game) {
  const { island, lamps, lantern, rover, traveller } = game;
  const { terrain } = island;
  let seconds = 0, dark = 0, afloat = 0;
  let [lastX, lastZ] = route.points[0];
  for (const s of strides(route.points)) {
    const height = terrain.heightAt(s.x, s.z);
    const sea = height < -1 && !terrain.causeway.raised;
    const onRoad = terrain.roadAt(s.x, s.z) < 8;
    let pace = sea ? SKIFF : FOOT;
    if (!sea && rover.available) {
      const grade = (height - terrain.heightAt(lastX, lastZ)) / Math.max(1, s.length);
      pace = Math.max(3, (onRoad ? ROVER.road : terrain.trailAt(s.x, s.z) < 3 ? ROVER.trail : ROVER.rough) * clamp(1 - grade * 1.05, 0.12, 1.2));
    }
    const time = s.length / pace;
    seconds += time;
    if (sea) afloat += s.length;
    else if (!onRoad && lamps.restoredAt(s.x, s.z) < 0.5 && !LANDMARKS.some((l) => Math.hypot(l.x - s.x, l.z - s.z) < 40)) dark += time;
    [lastX, lastZ] = [s.x, s.z];
  }
  const bySea = traveller.mode === 'skiff' || afloat > route.length * 0.5;
  return {
    kind, name: route.via ?? (bySea ? 'Open water' : 'Across country'), length: route.length, seconds, points: route.points,
    by: bySea ? 'by skiff' : rover.available ? 'by windrover' : 'on foot',
    burn: Math.min(1, dark / (LANTERN_SECONDS * lantern.capacity)), finds: findsBeside(route.points, game),
  };
}

/** Every way worth offering from here, the road first. A kitewing joins them when you stand high enough to glide it. */
export function waysThere(game, goal) {
  const { routes, traveller, island } = game;
  if (!goal || !routes) return [];
  const ways = [weigh(routes.road, 'road', game)];
  if (routes.trail !== routes.road) ways.push(weigh(routes.trail, 'trail', game));
  const straight = Math.hypot(goal[0] - traveller.x, goal[1] - traveller.z);
  const drop = traveller.y - Math.max(0, island.terrain.heightAt(...goal)) - 6;
  if (traveller.hasKite && straight > 120 && straight < drop * GLIDE) {
    ways.push({ kind: 'kite', name: 'Straight down the wind', length: straight, seconds: straight / KITE, by: 'by kitewing', burn: 0, finds: 0 });
  }
  return ways;
}
