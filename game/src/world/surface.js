// Paints the island. One colour function feeds both the ground you walk on and the map you read, so they agree.
import { LANDMARKS, PAVED, WORLD_HALF } from './atlas.js';
import { fractal, noise2, lattice } from '../core/noise.js';
import { clamp, smoothstep } from '../core/math.js';
import { regionAt } from './terrain.js';

export const PAINT_SIZE = 1024;

const MEADOW = [104, 160, 78], FOREST = [66, 122, 66], MOSS = [88, 134, 70];
const HEATHER = [150, 104, 140], MOORGRASS = [134, 150, 86], CLAY = [214, 122, 72], PALE = [232, 168, 108];
const RUST = [172, 78, 54], SAND = [236, 212, 152], ROCK = [126, 120, 126], SNOW = [240, 246, 252];
const DIRT = [206, 172, 118], PAVING = [184, 170, 152], TRACK = [170, 138, 94], LAKEBED = [120, 150, 120];

const HEDGE = [70, 112, 62];
/** What the farms round the two towns grow, one crop to a field: wheat, kale, barley, lavender, clover, turned earth. */
const CROPS = [[232, 188, 96], [104, 146, 84], [214, 200, 124], [156, 132, 184], [146, 186, 88], [170, 126, 88]];

function blend(out, color, amount) {
  out[0] += (color[0] - out[0]) * amount;
  out[1] += (color[1] - out[1]) * amount;
  out[2] += (color[2] - out[2]) * amount;
}

/** Lay a patchwork of ploughed fields over open meadow: hedged plots about 48 m by 34, sown in rows. */
function sowFields(out, x, z, amount) {
  const u = x * 0.94 + z * 0.342, v = z * 0.94 - x * 0.342;
  const row = Math.floor(v / 34), across = u + (row % 2) * 21;
  const column = Math.floor(across / 48);
  const chance = lattice(column + 41, row + 87);
  if (chance > 0.78) return;
  const edge = Math.min(across - column * 48, (column + 1) * 48 - across, v - row * 34, (row + 1) * 34 - v);
  const lengthwise = chance * 100 % 1 > 0.5;
  const furrow = 1 + 0.11 * Math.sin(((lengthwise ? u : v) * 6.283) / 5.2);
  blend(out, CROPS[Math.floor((chance / 0.78) * CROPS.length)].map((c) => c * furrow), amount * smoothstep(2.4, 3.6, edge));
  blend(out, HEDGE, amount * smoothstep(2.6, 1.2, edge) * 0.8);
}

/** Colour at a point plus how grassy it is, written into `out` as [r, g, b, grass]. */
export function paintAt(terrain, x, z, out) {
  const h = terrain.heightAt(x, z);
  const steep = terrain.steepnessAt(x, z);
  const region = regionAt(x, z);
  const broad = fractal(x / 60, z / 60, 3);
  const fine = noise2(x / 6, z / 6);
  out[0] = MEADOW[0]; out[1] = MEADOW[1]; out[2] = MEADOW[2];
  const town = Math.min(...PAVED.map((p) => Math.hypot(x - p.x, z - p.z) - p.square));
  const farmed = smoothstep(265, 285, z) * smoothstep(22, 26, town) * (1 - Math.max(region.forest, region.moor, region.mesa));
  if (farmed > 0) {
    const open = smoothstep(0.57, 0.53, fractal(x / 85 + 60, z / 85, 3));
    if (open > 0) sowFields(out, x, z, farmed * open);
  }
  blend(out, FOREST, region.forest * 0.9);
  blend(out, MOSS, region.forest * smoothstep(0.5, 0.7, broad) * 0.6);
  blend(out, MOORGRASS, region.moor * 0.85);
  blend(out, HEATHER, region.moor * smoothstep(0.44, 0.58, broad) * 0.85);
  if (region.mesa > 0) {
    blend(out, CLAY, region.mesa);
    const strata = Math.sin(h * 0.85 + broad * 4);
    blend(out, strata > 0 ? PALE : RUST, region.mesa * (0.2 + 0.55 * smoothstep(0.4, 0.9, steep)));
  }
  let grass = clamp(1 - region.mesa * 1.3, 0, 1) * (0.55 + 0.45 * smoothstep(0.3, 0.6, broad));
  const cliff = smoothstep(0.62, 0.95, steep) * (1 - region.mesa);
  blend(out, ROCK, cliff);
  const snow = smoothstep(98, 124, h + broad * 26) * smoothstep(1.25, 0.7, steep);
  blend(out, SNOW, snow);
  const beach = smoothstep(4.2, 2.2, h + fine * 0.9);
  blend(out, SAND, beach);
  if (h < -1) blend(out, LAKEBED, 0.5);
  grass *= (1 - cliff) * (1 - snow) * (1 - beach);
  for (const place of LANDMARKS) {
    const d = Math.hypot(x - place.x, z - place.z) + fine * 5;
    if (d < 20 && place.id !== 'bough' && place.id !== 'whale') {
      const worn = smoothstep(19, 11, d);
      blend(out, region.mesa > 0.5 ? PALE : DIRT, worn * 0.7);
      grass *= 1 - worn;
    }
  }
  const trail = smoothstep(2.6, 1.1, terrain.trailAt(x, z) + fine * 0.7) * (h > 0 ? 1 : 0);
  blend(out, TRACK, trail * 0.9);
  const road = smoothstep(4.6, 3.2, terrain.roadAt(x, z) + fine * 0.8) * (h > 0 ? 1 : 0);
  blend(out, DIRT, road);
  grass *= 1 - Math.max(road, trail);
  const paved = Math.max(smoothstep(1.5, -1, town + fine * 2.4), town < 25 ? road : 0);
  blend(out, PAVING, paved);
  grass *= 1 - paved;
  const shade = 0.93 + 0.14 * fine;
  out[0] *= shade; out[1] *= shade; out[2] *= shade;
  out[3] = clamp(grass, 0, 1);
  return out;
}

/** The whole island painted top-down: RGB is colour, A is how much grass grows there. */
export function paintIsland(terrain) {
  const pixels = new Uint8ClampedArray(PAINT_SIZE * PAINT_SIZE * 4);
  const out = [0, 0, 0, 0];
  for (let j = 0; j < PAINT_SIZE; j += 1) {
    for (let i = 0; i < PAINT_SIZE; i += 1) {
      paintAt(terrain, ((i + 0.5) / PAINT_SIZE) * 2 * WORLD_HALF - WORLD_HALF, ((j + 0.5) / PAINT_SIZE) * 2 * WORLD_HALF - WORLD_HALF, out);
      const k = (j * PAINT_SIZE + i) * 4;
      pixels[k] = out[0]; pixels[k + 1] = out[1]; pixels[k + 2] = out[2]; pixels[k + 3] = out[3] * 255;
    }
  }
  return pixels;
}
