// The ground: shapes the island's height grid from its hills, mountain, mesas, lake and rivers, then answers
// height, slope and "what is under my feet" questions for everything that moves.
import { LAKE_RADIUS, LANDMARKS, RIVERS, WORLD_HALF } from './atlas.js';
import { fractal, noise2, ridged } from '../core/noise.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { carveWays, collectBridges, deckAt, layWays } from './ways.js';

export const GRID_STEP = 2;
export const GRID_SIZE = (WORLD_HALF * 2) / GRID_STEP + 1;

function distanceToPolyline(points, x, z) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

const GORGE = [[215, 20], [300, -40], [372, -92], [455, -60]];

/** How much each region's character applies at a point, each 0..1. */
export function regionAt(x, z) {
  const wobble = (noise2(x / 90, z / 90) - 0.5) * 90;
  const mesa = smoothstep(265, 345, x + wobble) * smoothstep(190, 90, z + wobble * 0.6);
  const forest = smoothstep(-235, -330, x + wobble) * smoothstep(-300, -220, z + wobble) * smoothstep(235, 160, z + wobble);
  const moor = smoothstep(-170, -260, z + wobble) * (1 - mesa) * (1 - forest);
  const meadow = clamp(1 - mesa - forest - moor, 0, 1);
  return { mesa, forest, moor, meadow };
}

function coastRadius(x, z) {
  const angle = Math.atan2(z, x);
  const wave = noise2(Math.cos(angle) * 3 + 10, Math.sin(angle) * 3 + 10) + 0.4 * noise2(Math.cos(angle) * 9 + 40, Math.sin(angle) * 9 + 40);
  return 640 + (wave - 0.7) * 95 + smoothstep(-0.4, -1, Math.sin(angle)) * 40;
}

function wildHeight(x, z) {
  const r = Math.hypot(x, z);
  const inland = smoothstep(35, -60, r - coastRadius(x, z));
  const region = regionAt(x, z);
  let h = 7 + fractal(x / 150, z / 150, 4) * 17;
  h += region.forest * fractal(x / 70 + 9, z / 70, 3) * 14;
  h += region.moor * (6 + fractal(x / 110, z / 110 + 4, 3) * 26);

  const mx = x + 40, mz = z + 470;
  const peak = Math.exp(-(mx * mx * 0.8 + mz * mz) / (132 * 132));
  h += peak * 158 + smoothstep(0.03, 0.4, peak) * (ridged(x / 85, z / 85, 4) - 0.45) * 62;

  if (region.mesa > 0) {
    const n = fractal(x / 105 + 3, z / 105 + 8, 3);
    const gorge = distanceToPolyline(GORGE, x, z);
    const open = smoothstep(26, 62, gorge) * smoothstep(48, 84, Math.hypot(x - 455, z + 60));
    const steps = smoothstep(0.42, 0.46, n) * 24 + smoothstep(0.55, 0.585, n) * 24 + smoothstep(0.66, 0.69, n) * 18;
    h = lerp(h, 13 + fractal(x / 40, z / 40, 2) * 5 + steps * open, region.mesa);
  }

  h = lerp(-24, h, inland);

  for (const river of RIVERS) {
    const d = distanceToPolyline(river, x, z) + (noise2(x / 48, z / 48) - 0.5) * 22 + (noise2(x / 14, z / 14) - 0.5) * 5;
    if (d > 92) continue;
    h = lerp(h, Math.min(h, 4.5), smoothstep(88, 30, d));
    h = lerp(h, Math.min(h, -5), smoothstep(24, 11, d));
  }
  const lake = r + (noise2(x / 62 + 7, z / 62) - 0.5) * 44 + (noise2(x / 17, z / 17) - 0.5) * 8;
  h = lerp(h, Math.min(h, 4), smoothstep(LAKE_RADIUS + 75, LAKE_RADIUS + 25, lake));
  h = lerp(h, -11, smoothstep(LAKE_RADIUS + 18, LAKE_RADIUS - 14, lake));
  return h;
}

function levelledHeight(x, z) {
  let h = wildHeight(x, z);
  for (const place of LANDMARKS) {
    const d = Math.hypot(x - place.x, z - place.z);
    const skirt = place.flat * (place.skirt ?? 1.9);
    if (d > skirt) continue;
    h = lerp(h, place.height, smoothstep(skirt, place.flat, d));
  }
  return h;
}

export class Terrain {
  constructor() {
    const size = GRID_SIZE;
    this.heights = new Float32Array(size * size);
    this.roadDistance = new Float32Array(size * size).fill(99);
    this.trailDistance = new Float32Array(size * size).fill(99);
    for (let gz = 0; gz < size; gz += 1) {
      for (let gx = 0; gx < size; gx += 1) this.heights[gz * size + gx] = levelledHeight(gx * GRID_STEP - WORLD_HALF, gz * GRID_STEP - WORLD_HALF);
    }
    const raw = this.heights.slice();
    this.ways = layWays((x, z) => this.sample(raw, x, z));
    carveWays(this.ways, { size, step: GRID_STEP, half: WORLD_HALF, heights: this.heights, roadDistance: this.roadDistance, trailDistance: this.trailDistance });
    this.bridges = collectBridges(this.ways);
    this.causeway = this.bridges.find((b) => b.kind === 'causeway');
  }

  sample(field, x, z) {
    const fx = clamp((x + WORLD_HALF) / GRID_STEP, 0, GRID_SIZE - 1.001);
    const fz = clamp((z + WORLD_HALF) / GRID_STEP, 0, GRID_SIZE - 1.001);
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const k = iz * GRID_SIZE + ix;
    return lerp(lerp(field[k], field[k + 1], tx), lerp(field[k + GRID_SIZE], field[k + GRID_SIZE + 1], tx), tz);
  }

  heightAt(x, z) { return this.sample(this.heights, x, z); }
  roadAt(x, z) { return this.sample(this.roadDistance, x, z); }
  trailAt(x, z) { return this.sample(this.trailDistance, x, z); }

  normalAt(x, z, span = 1.5) {
    const dx = this.heightAt(x - span, z) - this.heightAt(x + span, z);
    const dz = this.heightAt(x, z - span) - this.heightAt(x, z + span);
    const l = Math.hypot(dx, 2 * span, dz);
    return [dx / l, (2 * span) / l, dz / l];
  }

  /** Rise over run at a point: 1 is a 45 degree slope. */
  steepnessAt(x, z) {
    const n = this.normalAt(x, z);
    return Math.hypot(n[0], n[2]) / n[1];
  }

  /** What holds you up at (x, z) when you are at height y: a bridge deck if you are on or above it, else the ground. */
  supportAt(x, z, y) {
    const ground = this.heightAt(x, z);
    const deck = deckAt(this.bridges, x, z);
    if (deck !== null && y > deck - 2.2 && deck > ground) return { y: deck, deck: true };
    return { y: ground, deck: false };
  }
}
