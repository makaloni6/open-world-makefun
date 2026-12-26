// Dresses the roadsides: flowers in drifts, fences beside the fields, hay in the wheat, cairns on the high and red
// ground, and a signpost wherever roads meet. Nothing here stands on the road or in the way of the windrover.
import { BEACONS, LANDMARKS, PAVED } from './atlas.js';
import { makeRandom, noise2 } from '../core/noise.js';
import { clamp } from '../core/math.js';
import { regionAt } from './terrain.js';

const FIELD_FLOWERS = ['poppy', 'daisy', 'cornflower'];

export function dressVerges(terrain, solids, kinds) {
  const random = makeRandom(8841);
  const items = Object.fromEntries(Object.keys(kinds).map((k) => [k, []]));
  const corners = [];

  const put = (kind, x, z, { scale = 1, yaw = random() * 6.283, girth = 0, clear = 5.2, sway = 0 } = {}) => {
    const y = terrain.heightAt(x, z);
    if (y < 2 || terrain.roadAt(x, z) < clear || terrain.trailAt(x, z) < 2.6 || terrain.steepnessAt(x, z) > 0.7) return false;
    if (LANDMARKS.some((l) => l.id !== 'candlewick' && Math.hypot(l.x - x, l.z - z) < l.flat * 0.6)) return false;
    if (kind !== 'signpost' && PAVED.some((t) => Math.hypot(t.x - x, t.z - z) < t.streets - 4)) return false;
    if (BEACONS.some((b) => Math.hypot(b.bx - x, b.bz - z) < 7)) return false;
    items[kind].push([x, y - 0.03, z, scale, yaw, (random() - 0.5) * 0.16, sway]);
    if (girth > 0) solids.add({ x, z, r: girth });
    return true;
  };

  for (const way of terrain.ways) {
    if (way.kind !== 'road' && way.kind !== 'trail') continue;
    const road = way.kind === 'road';
    for (let i = 2; i < way.samples.length - 2; i += 1) {
      const a = way.samples[i - 1], p = way.samples[i], c = way.samples[i + 1];
      if (p.bridge || a.bridge || c.bridge) continue;
      const l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
      const ax = (c.x - a.x) / l, az = (c.z - a.z) / l;
      const region = regionAt(p.x, p.z);
      const wild = region.mesa > 0.5 || p.y > 95;
      for (const side of [-1, 1]) {
        const beside = (out, along = 0) => [p.x + az * side * out + ax * along, p.z - ax * side * out + az * along];
        if (wild) {
          if (random() < 0.06) put('cairn', ...beside(5.6 + random() * 2), { scale: 0.7 + random() * 0.7, girth: 0.5 });
          continue;
        }
        // Flowers come in drifts of one kind, thick then thin.
        const drift = noise2(p.x / 26 + side * 9, p.z / 26 + 4);
        const kind = FIELD_FLOWERS[Math.floor(clamp((noise2(p.x / 34 + 70, p.z / 34 + side * 3) - 0.3) / 0.4, 0, 0.999) * 3)];
        const many = drift > 0.44 ? (road ? 4 : 2) : random() < 0.25 ? 1 : 0;
        for (let n = 0; n < many; n += 1) {
          const out = (road ? 5.3 : 2.9) + random() * random() * 5;
          put(kind, ...beside(out, (random() - 0.5) * 4), { scale: 0.75 + random() * 0.6, clear: road ? 4.9 : 2.6, sway: 0.5 });
        }
        if (!road || region.forest > 0.4 || region.moor > 0.4) continue;
        // Fences run in long stretches with gaps left between.
        const fenced = noise2(p.x / 70 + side * 21, p.z / 70 + 50) > 0.54;
        if (fenced && i % 12 > 1) put('fence', ...beside(7.4), { yaw: Math.atan2(ax, az), clear: 6.6 });
        else if (random() < 0.05) put('hay', ...beside(9 + random() * 6), { scale: 0.9 + random() * 0.3, girth: 0.9, clear: 8 });
      }
    }
    if (!road) continue;
    for (const end of [way.samples[0], way.samples.at(-1)]) {
      if (corners.some((o) => Math.hypot(o.x - end.x, o.z - end.z) < 30)) continue;
      corners.push(end);
      for (let turn = 0; turn < 12; turn += 1) {
        const angle = turn * 2.4;
        if (put('signpost', end.x + Math.sin(angle) * 7.5, end.z + Math.cos(angle) * 7.5, { girth: 0.25, clear: 5.4, yaw: angle })) break;
      }
    }
  }
  return items;
}
