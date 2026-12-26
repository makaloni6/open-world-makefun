// Assembles the whole island from its parts: ground, scattered flora, wayside lamps, landmarks and what is solid.
import { BEACONS, GLOWCAPS, LANDMARKS, WORLD_HALF } from './atlas.js';
import { fractal, makeRandom, noise2 } from '../core/noise.js';
import { clamp, smoothstep } from '../core/math.js';
import { buildLandmark } from '../models/landmarks.js';
import { regionAt, Terrain } from './terrain.js';
import { HALF_WIDTH, Wayfinder } from './ways.js';
import { buildFlora } from '../models/flora.js';
import { buildVerge } from '../models/verge.js';
import { dressVerges } from './verge.js';

/** Round obstacles in a coarse grid, so asking "what am I touching?" stays cheap. */
export class SolidIndex {
  constructor() {
    this.cells = new Map();
    this.large = [];
  }

  add(solid) {
    if (solid.r > 3) this.large.push(solid);
    const reach = solid.r + 2.5;
    for (let cx = Math.floor((solid.x - reach) / 12); cx <= Math.floor((solid.x + reach) / 12); cx += 1) {
      for (let cz = Math.floor((solid.z - reach) / 12); cz <= Math.floor((solid.z + reach) / 12); cz += 1) {
        const key = cx * 4096 + cz;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(solid);
      }
    }
  }

  /** Slide a body out of anything it overlaps. Returns how hard it was pushed; changes `body` in place. */
  resolve(body, radius) {
    let pushed = 0;
    const near = this.cells.get(Math.floor(body.x / 12) * 4096 + Math.floor(body.z / 12));
    if (!near) return 0;
    for (const s of near) {
      const dx = body.x - s.x, dz = body.z - s.z;
      const gap = s.r + radius, d = Math.hypot(dx, dz);
      if (d >= gap) continue;
      const push = gap - d;
      body.x += (d > 0.001 ? dx / d : 1) * push;
      body.z += (d > 0.001 ? dz / d : 0) * push;
      if (s.r < 1 && d > 0.001) {
        // Slip round posts and trunks instead of stopping dead against them.
        body.x += (dz / d) * push * 0.6;
        body.z -= (dx / d) * push * 0.6;
      }
      pushed = Math.max(pushed, push);
    }
    return pushed;
  }

  insideLarge(x, z) {
    return this.large.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 0.6);
  }
}

/** Decide what grows where: thick woods in the west, orchards in the south, pines on the moor, stone and candle plants in the red east. */
function scatterFlora(terrain, solids, flora) {
  const random = makeRandom(20261);
  const items = Object.fromEntries(Object.keys(flora).map((k) => [k, []]));
  const SPACING = 9.5;
  for (let gz = -WORLD_HALF + 90; gz < WORLD_HALF - 90; gz += SPACING) {
    for (let gx = -WORLD_HALF + 90; gx < WORLD_HALF - 90; gx += SPACING) {
      const x = gx + random() * SPACING, z = gz + random() * SPACING;
      const pick = random(), chance = random(), size = random(), turn = random() * 6.283, tint = random() - 0.5;
      const h = terrain.heightAt(x, z);
      if (h < 1.6) continue;
      const steep = terrain.steepnessAt(x, z);
      if (steep > 1.0) continue;
      if (terrain.roadAt(x, z) < 7 || terrain.trailAt(x, z) < 3.4) continue;
      if (Math.abs(x) < 16 && z > 10 && z < 225) continue; // the causeway's approach
      if (LANDMARKS.some((l) => Math.hypot(l.x - x, l.z - z) < l.flat * 0.95)) continue;
      if (BEACONS.some((b) => Math.hypot(b.bx - x, b.bz - z) < 9)) continue;
      if (GLOWCAPS.some(([gx, gz]) => Math.hypot(gx - x, gz - z) < 27)) continue; // clearings, with room to turn a windrover
      const region = regionAt(x, z);
      const grove = fractal(x / 85 + 60, z / 85, 3);
      let kind = null;
      let scale = 0.85 + size * 0.6;
      if (h < 4.4) {
        if (chance < 0.075) kind = 'palm';
        else if (chance < 0.11) kind = 'boulder';
      } else if (region.mesa > 0.5) {
        if (chance < 0.05) kind = 'candle';
        else if (chance < 0.085) kind = 'clayrock';
        else if (chance < 0.10 && steep < 0.3) kind = 'hoodoo';
        if (kind === 'clayrock') scale = 0.6 + size * size * 2.6;
        if (kind === 'hoodoo') scale = 0.8 + size * 1.2;
      } else if (region.forest > 0.5) {
        if (chance < 0.62) { kind = pick < 0.62 ? 'deepwood' : pick < 0.88 ? 'pine' : 'oak'; scale *= 1.45; }
        else if (chance < 0.70) kind = 'bush';
      } else if (region.moor > 0.5) {
        const treeline = smoothstep(105, 70, h);
        if (chance < 0.30 * treeline * smoothstep(0.44, 0.6, grove)) { kind = 'pine'; scale *= 1.3; }
        else if (chance < 0.05) { kind = 'boulder'; scale = 0.6 + size * size * 2.4; }
        else if (chance > 0.985 && h < 60) kind = 'amber';
      } else {
        const wood = smoothstep(0.5, 0.64, grove);
        if (chance < 0.025 + wood * 0.42) { kind = noise2(x / 60 + 11, z / 60) > 0.56 ? 'amber' : pick < 0.8 ? 'oak' : 'pine'; scale *= 1.15; }
        else if (chance > 0.955) kind = 'bush';
        else if (chance > 0.945) kind = 'boulder';
      }
      if (!kind) continue;
      const info = flora[kind];
      items[kind].push([x, h - 0.05, z, scale, turn, tint * (kind === 'amber' ? 0.5 : 0.34), info.sway]);
      if (info.girth > 0) solids.add({ x, z, r: info.girth * scale });
    }
  }
  return items;
}

/** Wayside lamps along every road, on alternating verges. */
function placeLamps(terrain, solids) {
  const lamps = [];
  for (const way of terrain.ways) {
    if (way.kind !== 'road') continue;
    for (let i = 6, side = 1; i < way.samples.length - 4; i += 11, side = -side) {
      const a = way.samples[i - 1], p = way.samples[i], c = way.samples[i + 1];
      if (p.bridge || a.bridge || c.bridge) continue;
      const l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
      const nx = ((c.z - a.z) / l) * side, nz = (-(c.x - a.x) / l) * side;
      const x = p.x + nx * (HALF_WIDTH.road + 0.7), z = p.z + nz * (HALF_WIDTH.road + 0.7);
      if (lamps.some((o) => Math.hypot(o.x - x, o.z - z) < 24)) continue;
      const yaw = Math.atan2(nz, -nx);
      lamps.push({ x, y: terrain.heightAt(x, z) - 0.05, z, yaw, lit: false, glow: 0, headX: x - nx * 0.85, headZ: z - nz * 0.85 });
      solids.add({ x, z, r: 0.25 });
    }
  }
  return lamps;
}

export function buildIsland() {
  const terrain = new Terrain();
  const solids = new SolidIndex();
  const landmarks = LANDMARKS.map((place) => {
    const built = buildLandmark(place, terrain);
    built.solids.forEach((s) => solids.add(s));
    return { place, ...built };
  });
  BEACONS.forEach((b) => solids.add({ x: b.bx, z: b.bz, r: 1.3 }));
  const flora = buildFlora();
  const items = scatterFlora(terrain, solids, flora);
  const lamps = placeLamps(terrain, solids);
  const verge = buildVerge();
  const vergeItems = dressVerges(terrain, solids, verge);
  return { terrain, solids, landmarks, flora, items, verge, vergeItems, lamps, wayfinder: new Wayfinder(terrain.ways, (x, z) => terrain.heightAt(x, z)) };
}

/** Keep a body on the map: beyond the shallows the current turns it back toward land. */
export function holdInsideSea(body, limit) {
  const edge = Math.max(Math.abs(body.x), Math.abs(body.z));
  if (edge <= limit) return false;
  body.x = clamp(body.x, -limit, limit);
  body.z = clamp(body.z, -limit, limit);
  return true;
}
