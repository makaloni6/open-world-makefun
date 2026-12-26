// The two settlements and everything they are built from: jettied timber houses, the lampwrights' hall, turrets,
// market stalls, the ember fountain, moored boats and strings of flags.
import { makeRandom } from '../core/noise.js';
import { TAU } from '../core/math.js';
import { MeshBuilder } from '../render/meshBuilder.js';
import { barrel, crate, jetty, ROOFS } from './buildings.js';
import { drawSkiff } from './travellers.js';

const TIMBER = 0x4d3428, FRAME = 0x6e4c38, STONE = 0x9a9088, BRASS = 0xe0aa3e, PANE = 0xffc870, CREAM = 0xfbf4e6;
const WALLS = [0xf0e2c6, 0xf6d9b0, 0xe9c9b4, 0xdfe3d2, 0xf3e6cb];
const SHUTTERS = [0x2f7f86, 0xb8472f, 0x4f7a4a, 0x3f5f8a];
const BLOSSOMS = [0xf04a32, 0xffc65c, 0xfff6e6, 0xd9527a];
const CLOTHS = [0xe8604a, 0x2a8f98, 0xe8a63a, 0x7a5aa8, 0x4f8a52];

const circle = (x, z, r) => ({ x, z, r });

/** A squared timber between two points on a wall that faces +z. */
function beam(b, x0, y0, x1, y1, z, thick = 0.2) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  b.at(x0, y0, z, { roll: Math.atan2(x0 - x1, y1 - y0) }, (m) => m.box(thick, length, 0.14));
}

/** Little heaps of round things: apples, buns, blossoms. */
function heap(b, colours, count, spread, size, random) {
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.39996, r = spread * Math.sqrt(i / count);
    b.paint(colours[i % colours.length]).at(Math.sin(a) * r, size * (0.9 + (1 - r / spread) * 0.9), Math.cos(a) * r * 0.7, { yaw: a }, (m) => m.blob(size * (0.85 + random() * 0.3), { detail: 0, rough: 0.08, random, shade: 0.3 }));
  }
}

/** A leaded window on a wall that faces +z, with shutters and perhaps a box of flowers under it. */
export function casement(b, x, y, { wide = 0.95, tall = 1.15, shutter = null, flowers = null, random }) {
  b.at(x, y, 0, {}, (m) => {
    m.paint(FRAME).box(wide + 0.24, tall + 0.24, 0.16);
    m.paint(PANE, 0.34).at(0, 0.12, 0.06, {}, (n) => n.box(wide, tall, 0.08));
    m.paint(TIMBER).at(0, -0.06, 0.1, {}, (n) => n.box(wide + 0.44, 0.1, 0.3));
    if (shutter !== null) for (const s of [-1, 1]) m.paint(shutter, 0, 5).at(s * (wide / 2 + 0.34), 0.08, 0.08, { yaw: s * -0.18 }, (n) => n.box(0.42, tall + 0.06, 0.06));
    if (flowers === null) return;
    m.paint(TIMBER).at(0, -0.3, 0.26, {}, (n) => n.box(wide + 0.2, 0.24, 0.28));
    m.paint(0x4f8a42, 0, 10).at(0, -0.1, 0.28, {}, (n) => n.box(wide + 0.1, 0.14, 0.3));
    for (let i = 0; i < 6; i += 1) m.paint(i % 3 ? flowers : 0xfff0b0).at((i / 5 - 0.5) * wide, 0.04 + random() * 0.08, 0.32 + random() * 0.1, { yaw: i }, (n) => n.blob(0.11, { detail: 0, shade: 0.2 }));
  });
}

/** Two tiled slopes with real thickness, ridge along z, eaves on y = 0. `end` closes the gables with wall. */
function pitchedRoof(b, w, h, d, { over = 0.55, hue, wall = null }) {
  const x = w / 2 + over, z = d / 2 + over, low = (-over * h) / (w / 2), thick = 0.2;
  for (const s of [-1, 1]) {
    b.paint(hue).quad([s * x, low, -z], [s * x, low, z], [0, h, z], [0, h, -z]);
    b.paint(TIMBER).quad([s * x, low - thick, z], [s * x, low - thick, -z], [0, h - thick, -z], [0, h - thick, z]);
    b.quad([s * x, low, z], [s * x, low, -z], [s * x, low - thick, -z], [s * x, low - thick, z]);
    for (const e of [-1, 1]) b.paint(FRAME).quad([s * x, low + 0.05, e * (z + 0.03)], [0, h + 0.05, e * (z + 0.03)], [0, h - 0.32, e * (z + 0.03)], [s * x, low - 0.3, e * (z + 0.03)]);
  }
  b.paint(0x94503c).at(0, h - 0.08, 0, {}, (m) => m.box(0.34, 0.24, z * 2));
  if (wall === null) return;
  for (const e of [-1, 1]) {
    b.paint(wall).triangle([-w / 2, -0.24, (e * d) / 2], [w / 2, -0.24, (e * d) / 2], [0, h - 0.24, (e * d) / 2]);
    b.at(0, 0, (e * d) / 2, { yaw: e > 0 ? 0 : Math.PI }, (m) => {
      m.paint(FRAME);
      beam(m, 0, h * 0.5, 0, h - 0.4, 0.02);
      beam(m, -w * 0.22, h * 0.5, w * 0.22, h * 0.5, 0.03);
      for (const s of [-1, 1]) beam(m, s * w * 0.3, -0.2, s * w * 0.13, h * 0.5, 0.02, 0.16);
    });
  }
}

/** Posts, rails and braces over one storey of a wall that faces +z. */
function framing(b, w, h, bays) {
  b.paint(FRAME);
  beam(b, -w / 2, 0.1, w / 2, 0.1, 0.02, 0.24);
  beam(b, -w / 2, h - 0.12, w / 2, h - 0.12, 0.04, 0.26);
  for (let i = 0; i <= bays; i += 1) beam(b, (i / bays - 0.5) * (w - 0.1), 0, (i / bays - 0.5) * (w - 0.1), h, 0.03, i % bays ? 0.17 : 0.28);
  const span = Math.min(0.9, w / bays - 0.2);
  for (const s of [-1, 1]) beam(b, (s * w) / 2 - s * 0.1, h * 0.52, (s * w) / 2 - s * span, h - 0.2, 0.0, 0.14);
}

/** A striped awning reaching out from a wall that faces +z, its top edge at y = 0. */
function awning(b, w, reach, hue, { drop = 0.7 } = {}) {
  const stripes = Math.max(4, Math.round(w / 0.42));
  for (let i = 0; i < stripes; i += 1) {
    const x0 = (i / stripes - 0.5) * w, x1 = ((i + 1) / stripes - 0.5) * w, mid = (x0 + x1) / 2;
    b.paint(i % 2 ? CREAM : hue, 0, 0);
    b.quad([x0, 0, 0], [x1, 0, 0], [x1, -drop, reach], [x0, -drop, reach]);
    b.quad([x0, -drop, reach], [x1, -drop, reach], [x1, -drop - 0.24, reach + 0.02], [x0, -drop - 0.24, reach + 0.02]);
    b.triangle([x0, -drop - 0.24, reach + 0.02], [x1, -drop - 0.24, reach + 0.02], [mid, -drop - 0.38, reach + 0.02]);
  }
}

/** A round turret with a flared, tiled cap and a brass finial. */
export function turret(b, r, tall, hue, { stone = STONE } = {}) {
  b.paint(stone).column(r * 1.12, r, tall, 12);
  b.paint(0xcdbfa6).at(0, tall - 0.3, 0, {}, (m) => m.column(r * 1.16, r * 1.22, 0.36, 12));
  b.paint(hue).at(0, tall, 0, {}, (m) => m.column(r * 1.5, r * 0.98, r * 0.7, 12).at(0, r * 0.7, 0, {}, (n) => n.column(r * 0.98, 0.05, r * 2.5, 12)));
  b.paint(BRASS).at(0, tall + r * 3.1, 0, {}, (m) => m.lathe([[0.04, 0], [0.2, 0.12], [0.24, 0.3], [0.1, 0.46], [0.04, 0.6], [0.0, 1.3]], 10));
  for (let i = 0; i < 5; i += 1) b.at(0, tall * 0.6, 0, { yaw: (i / 5) * TAU }, (m) => m.paint(PANE, 0.4).at(0, 0, r * 1.02, {}, (n) => n.box(0.42, 1.1, 0.14)));
}

/**
 * A town house facing +z on y = 0. Upper storeys lean out over the street. `trade` adds an awning, a hanging sign and
 * wares by the door; `turreted` gives it a round corner tower.
 */
export function townHouse(b, { width = 6.4, depth = 7, storeys = 2, roof = ROOFS[0], seed = 1, trade = false, turreted = false } = {}) {
  const random = makeRandom(seed * 977 + 13);
  const wall = WALLS[Math.floor(random() * WALLS.length)], shutter = SHUTTERS[Math.floor(random() * SHUTTERS.length)];
  const flowers = BLOSSOMS[Math.floor(random() * BLOSSOMS.length)];
  const cloth = CLOTHS[seed % CLOTHS.length];
  b.paint(STONE).at(0, -1.8, 0, {}, (m) => m.box(width + 0.5, 2.3, depth + 0.5));
  let y = 0.5, w = width, d = depth;
  for (let level = 0; level < storeys; level += 1) {
    const h = level ? 2.55 : 2.9;
    const ground = level === 0;
    b.paint(ground && seed % 3 === 0 ? 0xb9ab97 : wall).at(0, y, 0, {}, (m) => m.box(w, h, d));
    if (!ground) {
      b.paint(TIMBER).at(0, y - 0.16, 0, {}, (m) => m.box(w + 0.12, 0.22, d + 0.12));
      for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) b.at((i / 5 - 0.5) * (w - 0.4), y - 0.36, s * (d / 2 - 0.12), {}, (m) => m.box(0.18, 0.22, 0.5));
    }
    for (const [yaw, long, out] of [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]]) {
      b.at(Math.sin(yaw) * out, y, Math.cos(yaw) * out, { yaw }, (m) => {
        const front = yaw === 0, bays = long > 6.6 ? 4 : 3;
        framing(m, long, h, bays);
        for (let i = 0; i < bays; i += 1) {
          const x = ((i + 0.5) / bays - 0.5) * long;
          if (front && ground && (i === 1 || (trade && i > 0))) continue;
          if (!front && (i + level + seed) % 2) continue;
          casement(m, x, h * 0.3, { wide: Math.min(0.92, long / bays - 0.95), shutter: long / bays > 1.9 ? shutter : null, flowers: front || i === 1 ? flowers : null, random });
        }
        if (!front || !ground) return;
        const door = (1.5 / bays - 0.5) * long;
        m.paint(0xcdbfa6).at(door, -0.5, 0, {}, (n) => n.box(1.7, 2.95, 0.22)).at(door, -0.9, 0.5, {}, (n) => n.box(1.9, 0.62, 1.1)).at(door, -0.98, 1.1, {}, (n) => n.box(2.1, 0.42, 0.9));
        m.paint(shutter, 0, 5).at(door, -0.28, 0.08, {}, (n) => n.box(1.14, 2.4, 0.14));
        m.paint(BRASS).at(door + 0.38, 0.8, 0.2, {}, (n) => n.blob(0.08, { detail: 1, shade: 0 }));
        m.paint(BRASS).at(door - 1.05, 1.75, 0.24, {}, (n) => n.box(0.3, 0.06, 0.3)).paint(0xffe0a0, 0.7).at(door - 1.05, 1.42, 0.24, {}, (n) => n.box(0.2, 0.33, 0.2)).paint(BRASS).at(door - 1.05, 1.36, 0.24, {}, (n) => n.box(0.28, 0.06, 0.28));
        if (!trade) return;
        const shop = long * (bays === 4 ? 0.25 : 1 / 3), counter = long / 2 - 0.5;
        m.paint(FRAME).at(shop, 0.45, 0, {}, (n) => n.box(counter, 1.75, 0.14)).paint(PANE, 0.45).at(shop, 0.6, 0.05, {}, (n) => n.box(counter - 0.3, 1.45, 0.1));
        m.at(shop, h - 0.35, 0.05, {}, (n) => awning(n, counter + 0.5, 1.6, cloth));
        m.paint(0x7b5c43).at(shop, -0.5, 0.95, {}, (n) => n.box(counter, 0.85, 0.75));
        for (const s of [-1, 1]) m.at(shop + s * counter * 0.24, 0.34, 0.95, {}, (n) => heap(n, s > 0 ? [0xe8452f, 0xf0a03a] : [0x7fae3f, 0xf4d35e], 9, 0.42, 0.13, random));
        m.paint(0x2d3a48).at(door - 1.5, 2.55, 0, {}, (n) => n.box(0.07, 0.07, 1.3));
        m.paint(cloth, 0, 9).at(door - 1.5, 1.75, 0.8, { yaw: Math.PI / 2 }, (n) => n.box(0.86, 0.66, 0.09)).paint(BRASS).at(door - 1.5, 1.92, 0.8, {}, (n) => n.blob(0.17, { detail: 1, shade: 0 }));
      });
    }
    y += h;
    w += 0.56;
    d += 0.56;
  }
  w -= 0.56;
  d -= 0.56;
  const rise = w * 0.74;
  b.at(0, y + 0.2, 0, {}, (m) => pitchedRoof(m, w, rise, d, { hue: roof, wall }));
  b.at(0, y, d / 2, {}, (m) => casement(m, 0, rise * 0.17, { wide: 0.7, tall: 0.85, random }));
  for (const s of seed % 2 ? [1] : [-1, 1]) {
    b.at(s * w * 0.27, y + rise * 0.22, s * d * 0.1, { yaw: (s * Math.PI) / 2 }, (m) => {
      m.paint(wall).at(0, 0, -0.2, {}, (n) => n.box(1.5, 1.25, 1.9));
      m.at(0, 0, 0.76, {}, (n) => casement(n, 0, 0.18, { wide: 0.72, tall: 0.72, random }));
      m.at(0, 1.35, -0.4, {}, (n) => pitchedRoof(n, 1.5, 0.95, 2.4, { over: 0.24, hue: roof, wall }));
    });
  }
  b.at(-w * 0.25, y + rise * 0.3, -d * 0.24, {}, (m) => {
    m.paint(0xa8593f).box(0.95, rise * 0.95, 0.95).paint(0xcdbfa6).at(0, rise * 0.95, 0, {}, (n) => n.box(1.15, 0.2, 1.15));
    for (const s of [-1, 1]) m.paint(0xc87850).at(s * 0.24, rise * 0.95 + 0.2, 0, {}, (n) => n.column(0.17, 0.13, 0.5, 7));
  });
  b.paint(BRASS).at(0, y + rise + 0.3, d / 2 + 0.5, {}, (m) => m.lathe([[0.1, 0], [0.05, 0.12], [0.16, 0.3], [0.05, 0.46], [0, 0.9]], 8));
  if (turreted) b.at(width / 2, 0, depth / 2 - 0.3, {}, (m) => turret(m, 1.35, y + 0.9, ROOFS[1]));
}

/** The lampwrights' hall: a long gabled house with a bell tower, facing +z. The tower stands on its right. */
function lampwrightsHall(b) {
  townHouse(b, { width: 9.4, depth: 8, storeys: 2, roof: ROOFS[0], seed: 6 });
  b.at(6.4, 0, 1.6, {}, (m) => {
    m.paint(0x8a7f78).at(0, -1.8, 0, {}, (n) => n.box(5.2, 3.2, 5.2));
    m.paint(0xb9ab97).at(0, 1.4, 0, {}, (n) => n.box(4.5, 13.4, 4.5, 0.93));
    for (const y of [6.2, 11.4]) m.paint(0xcdbfa6).at(0, y, 0, {}, (n) => n.box(4.75, 0.34, 4.75));
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (let y = 1.4; y < 14; y += 1.5) m.paint(0xe9dfc8).at(x * (2.2 - y * 0.012), y, z * (2.2 - y * 0.012), {}, (n) => n.box(0.62, 0.75, 0.62));
    for (let side = 0; side < 4; side += 1) {
      m.at(0, 0, 0, { yaw: (side * Math.PI) / 2 }, (n) => {
        n.at(0, 3.4, 2.24, {}, (o) => casement(o, 0, 0, { wide: 0.8, tall: 1.7, random: () => 0.5 }));
        // A clock whose six hours are the six lamps.
        n.at(0, 9, 2.2, { pitch: Math.PI / 2 }, (o) => {
          o.paint(BRASS).column(1.55, 1.55, 0.16, 24).paint(0xfff4dc, 0.12, 9).at(0, 0.1, 0, {}, (p) => p.column(1.32, 1.32, 0.1, 24));
          for (let i = 0; i < 6; i += 1) o.paint(0x2d3a48).at(Math.sin((i / 6) * TAU) * 1.08, 0.2, Math.cos((i / 6) * TAU) * 1.08, { yaw: (i / 6) * TAU }, (p) => p.box(0.13, 0.05, 0.3));
          o.at(0, 0.22, 0, { yaw: Math.PI + 0.62 }, (p) => p.at(0, 0, 0.36, {}, (q) => q.box(0.12, 0.05, 0.9))).at(0, 0.24, 0, { yaw: Math.PI - 1.2 }, (p) => p.at(0, 0, 0.26, {}, (q) => q.box(0.16, 0.05, 0.62)));
        });
        n.paint(0xe9dfc8).at(-1.75, 14.8, 1.75, {}, (o) => o.box(0.62, 3.2, 0.62));
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 6) * Math.PI;
          n.paint(i % 2 ? 0xcdbfa6 : 0xe9dfc8).at(-Math.cos(a) * 1.28, 16.6 + Math.sin(a) * 1.15, 1.75, { roll: -(a - Math.PI / 2) }, (o) => o.box(0.62, 0.4, 0.62));
        }
        n.paint(0x8a4a3a, 0, 0).quad([-0.55, 8.9 - 2.2, 2.42], [0.55, 6.7, 2.42], [0.55, 4.9, 2.46], [-0.55, 4.9, 2.46]);
      });
    }
    m.paint(0xcdbfa6).at(0, 14.6, 0, {}, (n) => n.box(5, 0.34, 5)).at(0, 18, 0, {}, (n) => n.box(5, 0.4, 5));
    m.paint(BRASS).at(0, 15.5, 0, {}, (n) => n.lathe([[0.95, 0], [0.86, 0.14], [0.62, 0.5], [0.52, 1.0], [0.3, 1.25], [0, 1.32]], 16));
    m.paint(TIMBER).at(0, 17, 0, {}, (n) => n.box(3.6, 0.26, 0.26));
    m.paint(ROOFS[1]).at(0, 18.4, 0, {}, (n) => n.column(3.9, 2.35, 1.5, 4, Math.PI / 4).at(0, 1.5, 0, {}, (o) => o.column(2.35, 0.08, 7, 4, Math.PI / 4)));
    m.paint(BRASS).at(0, 26.7, 0, {}, (n) => n.lathe([[0.12, 0], [0.42, 0.25], [0.46, 0.55], [0.16, 0.85], [0.07, 1.1], [0, 2.6]], 12));
  });
}

/** An open stall under a striped awning, counter toward +z. */
function marketStall(b, seed) {
  const random = makeRandom(seed * 31 + 5);
  const cloth = CLOTHS[seed % CLOTHS.length];
  b.paint(FRAME);
  for (const x of [-1.5, 1.5]) for (const [z, h] of [[-0.8, 2.9], [0.9, 2.45]]) b.at(x, 0, z, {}, (m) => m.box(0.13, h, 0.13));
  b.at(0, 2.98, -0.95, {}, (m) => awning(m, 3.5, 2.2, cloth, { drop: 0.55 }));
  b.paint(0xb58d62).at(0, 0, 0.45, {}, (m) => m.box(3.1, 0.92, 0.95)).paint(0x7b5c43).at(0, 0.92, 0.45, {}, (m) => m.box(3.3, 0.08, 1.15));
  const wares = [[0xe8452f, 0xc8342a], [0xf0a03a, 0xf4c04e], [0x7fae3f, 0x5b9a45], [0xe8c79a, 0xd9a86a], [0x8a5aa8, 0xb07ac8], [0x9ad0e0, 0xdff2f4]];
  for (let i = 0; i < 4; i += 1) {
    b.at((i - 1.5) * 0.78, 1, 0.5, {}, (m) => {
      m.paint(0x9a6a44).box(0.68, 0.16, 0.86);
      m.at(0, 0.1, 0, {}, (n) => heap(n, wares[(i + seed) % wares.length], 11, 0.33, 0.12, random));
    });
  }
  b.at(-2.1, 0, 0.7, { yaw: 0.5 }, (m) => crate(m, 0.75)).at(2.1, 0, 0.5, {}, (m) => barrel(m));
  b.paint(0xffe0a0, 0.75).at(0, 2.2, 0.9, {}, (m) => m.box(0.2, 0.3, 0.2)).paint(BRASS).at(0, 2.5, 0.9, {}, (m) => m.box(0.28, 0.06, 0.28));
}

/** The ember fountain: three basins and a brass flame on top. */
function emberFountain(b) {
  b.paint(0xcdbfa6).column(3.0, 2.9, 0.3, 16).paint(0xe9dfc8).at(0, 0.3, 0, {}, (m) => m.lathe([[2.5, 0], [2.6, 0.5], [2.72, 0.62], [2.5, 0.7], [2.3, 0.62], [2.25, 0.4]], 20));
  b.paint(0x5fb0c0).at(0, 0.8, 0, {}, (m) => m.column(2.3, 2.3, 0.02, 20));
  b.paint(0xe9dfc8).at(0, 0.7, 0, {}, (m) => m.lathe([[0.55, 0], [0.38, 0.5], [0.34, 1.0], [0.6, 1.2], [1.35, 1.5], [1.42, 1.62], [1.25, 1.62]], 16));
  b.paint(0x5fb0c0).at(0, 2.27, 0, {}, (m) => m.column(1.27, 1.27, 0.02, 16));
  b.paint(BRASS).at(0, 2.2, 0, {}, (m) => m.lathe([[0.3, 0], [0.2, 0.4], [0.22, 0.8], [0.55, 1.1], [0.6, 1.2], [0.2, 1.2]], 14));
  b.paint(BRASS).at(0, 3.35, 0, {}, (m) => m.lathe([[0.16, 0], [0.42, 0.35], [0.4, 0.7], [0.18, 1.15], [0, 1.6]], 10));
  for (let i = 0; i < 8; i += 1) {
    b.paint(0xd8f2f6, 0.12, 9).at(0, 0, 0, { yaw: (i / 8) * TAU }, (m) => m.quad([-0.07, 2.28, 1.38], [0.07, 2.28, 1.38], [0.1, 0.84, 1.85], [-0.1, 0.84, 1.85]));
  }
}

/** A tub of flowers. */
function planter(b, seed) {
  const random = makeRandom(seed + 70);
  b.paint(0xc87850, 0, 9).lathe([[0.34, 0], [0.52, 0.45], [0.6, 0.55], [0.5, 0.58]], 12).paint(0x4f8a42, 0, 10).at(0, 0.62, 0, {}, (m) => m.blob(0.52, { detail: 1, squash: 0.6, rough: 0.12, random }));
  for (let i = 0; i < 12; i += 1) b.paint(BLOSSOMS[(seed + (i % 2)) % 4]).at(Math.sin(i * 2.4) * 0.4, 0.82 + (i % 3) * 0.09, Math.cos(i * 2.4) * 0.4, { yaw: i }, (m) => m.blob(0.11, { detail: 0, shade: 0.2 }));
}

function bench(b) {
  b.paint(0x7b5c43).at(0, 0.45, 0, {}, (m) => m.box(1.9, 0.08, 0.5)).at(0, 0.62, -0.24, { pitch: -0.15 }, (m) => m.box(1.9, 0.42, 0.06)).paint(0x2d3a48);
  for (const s of [-1, 1]) b.at(s * 0.75, 0, 0, {}, (m) => m.box(0.1, 0.46, 0.46));
}

/** Small flags on a sagging rope. */
function flags(b, [x0, y0, z0], [x1, y1, z1]) {
  const length = Math.hypot(x1 - x0, z1 - z0), count = Math.round(length / 0.85);
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * length * 0.07, z0 + (z1 - z0) * t];
  const hues = [0xe8604a, 0xffc65c, 0x2a8f98, 0xfbf4e6];
  for (let i = 0; i < count; i += 1) {
    const p = at(i / count), q = at((i + 1) / count);
    b.paint(0x5a4a3c).limb(p, q, 0.025, 0.025, 3);
    const l = p.map((v, k) => v + (q[k] - v) * 0.14), r = p.map((v, k) => v + (q[k] - v) * 0.86);
    b.paint(hues[i % 4], 0, 0).triangle(l, r, [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 - 0.68, (l[2] + r[2]) / 2]);
  }
}

function flagPole(b, x, z, tall) {
  b.paint(FRAME).at(x, -0.4, z, {}, (m) => m.column(0.13, 0.09, tall + 0.5, 8)).paint(BRASS).at(x, tall, z, {}, (m) => m.blob(0.2, { detail: 1, shade: 0 }));
}

/** Candlewick: a paved square at the crossing of three roads, ringed twice with houses, the hall on its north side. */
export function sculptVillage(place, terrain) {
  const b = new MeshBuilder();
  const solids = [];
  const clear = (x, z, r, street) => terrain.roadAt(place.x + x, place.z + z) >= street && !solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r);
  const lift = (x, z) => terrain.heightAt(place.x + x, place.z + z) - place.height;
  b.at(-12.5, lift(-12.5, -26), -26, { yaw: 0.16 }, lampwrightsHall);
  solids.push(circle(-14.4, -26, 4.6), circle(-9.6, -26, 4.2), circle(-5.9, -25.4, 3.1));
  let built = 0;
  for (const [radius, slots, turn] of [[21.5, 15, 0.12], [34, 22, 0.05]]) {
    for (let i = 0; i < slots; i += 1) {
      const a = turn + (i / slots) * TAU;
      const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
      if ((Math.abs(x) < 12 && z > 0) || !clear(x, z, 3.5, 8.6)) continue;
      const near = radius < 30;
      b.at(x, lift(x, z), z, { yaw: a + Math.PI, scale: near ? 1 : 1.06 }, (m) => townHouse(m, {
        width: near ? 6.2 + (built % 3) * 0.5 : 6.6, depth: 6.6 + (built % 2) * 0.8, storeys: built % 4 === 3 ? 3 : near || built % 2 ? 2 : 1,
        roof: ROOFS[(built * 3) % 4], seed: built + 1, trade: near && built % 2 === 0, turreted: built % 5 === 1,
      }));
      solids.push(circle(x, z, 4.3));
      built += 1;
    }
  }
  b.at(-10, 0, -10.5, {}, emberFountain);
  solids.push(circle(-10, -10.5, 2.9));
  [[-13, 5.5, 1.75], [-11.5, 10.5, 2.2], [12.5, 8.5, -2.0], [13.2, -6.5, -1.3], [9.5, -15.5, -0.5]].forEach(([x, z, yaw], i) => {
    if (terrain.roadAt(place.x + x, place.z + z) < 5.8) return;
    b.at(x, 0, z, { yaw }, (m) => marketStall(m, i));
    solids.push(circle(x, z, 1.7));
  });
  [[-6.2, -14.5], [-14, -14.5], [-5.6, -7.2], [10.2, 13], [-7.8, 14], [15.5, -11]].forEach(([x, z], i) => {
    if (terrain.roadAt(place.x + x, place.z + z) < 4.6) return;
    b.at(x, 0, z, {}, (m) => planter(m, i));
    solids.push(circle(x, z, 0.55));
  });
  for (const [x, z, yaw] of [[-10, -15, 0], [-15, -9.5, 1.57], [7.6, 13.8, -2.6]]) {
    b.at(x, 0, z, { yaw }, bench);
    solids.push(circle(x, z, 0.7));
  }
  const corners = [[-15.5, 0.5 + 8, 6.8], [-15.5, -13, 7.2], [15.6, -13.5, 7.2], [15.8, 12, 6.8]];
  corners.forEach(([x, z, tall]) => { flagPole(b, x, z, tall); solids.push(circle(x, z, 0.2)); });
  const top = ([x, z, tall]) => [x, tall - 0.1, z];
  flags(b, top(corners[0]), top(corners[1]));
  flags(b, top(corners[1]), top(corners[2]));
  flags(b, top(corners[2]), top(corners[3]));
  return { model: b.build(), flame: null, solids, moving: [] };
}

/** Saltmere: tall painted houses round a quay, with a crane, a net loft, stalls and boats at their moorings. */
export function sculptHarbour(place, terrain) {
  const b = new MeshBuilder();
  const solids = [];
  let built = 0;
  for (const [radius, slots, turn] of [[21, 15, 0.3], [32, 21, 0.1]]) {
    for (let i = 0; i < slots; i += 1) {
      const a = turn + (i / slots) * TAU;
      const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
      const y = terrain.heightAt(place.x + x, place.z + z) - place.height;
      if (y < -1.2 || terrain.roadAt(place.x + x, place.z + z) < 8.4 || (x > 6 && z > -4 && radius < 30) || (x > 10 && z > 2)) continue;
      if (solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 3.4)) continue;
      b.at(x, y, z, { yaw: a + Math.PI }, (m) => townHouse(m, { width: 6.2, depth: 7, storeys: built % 3 === 1 ? 3 : 2, roof: ROOFS[(built * 3 + 1) % 4], seed: built + 21, trade: built % 2 === 1 && radius < 30, turreted: built === 2 }));
      solids.push(circle(x, z, 4.2));
      built += 1;
    }
  }
  jetty(b, 22, 16, 42, 27.5, -2.6, 3.6);
  b.at(20, -0.6, 6, { yaw: 1.2 }, (m) => {
    m.paint(STONE).box(2.6, 1.5, 2.6, 0.9).paint(0x6e4c38).at(0, 1.2, 0, {}, (n) => n.box(1.6, 5, 1.6, 0.7));
    m.limb([0, 5.8, 0], [0, 9.6, 6.5], 0.3, 0.2, 6).limb([0, 4, 0], [0, 7.8, 3.6], 0.18, 0.15, 5);
    m.paint(0x3a3a40).at(0, 5.2, 6.5, {}, (n) => n.column(0.05, 0.05, 4.4, 4)).at(0, 3.8, 6.5, {}, (n) => crate(n, 1.4));
    m.paint(BRASS).at(0, 9.3, 6.5, { roll: Math.PI / 2 }, (n) => n.column(0.32, 0.32, 0.22, 12));
  });
  solids.push(circle(20, 6, 1.6));
  for (let i = 0; i < 9; i += 1) b.at(14 + (i % 3) * 1.4, i > 6 ? 1 : 0, 12 + Math.floor((i % 6) / 3) * 1.4, { yaw: i * 0.4 }, (m) => (i % 3 === 1 ? barrel(m) : crate(m, 1.05)));
  solids.push(circle(15.4, 12.7, 2.3));
  [[8.5, 13, 3.6], [15, -8, -1.1], [2.5, 14.5, 3.1]].forEach(([x, z, yaw], i) => {
    if (terrain.roadAt(place.x + x, place.z + z) < 5.6) return;
    b.at(x, 0, z, { yaw }, (m) => marketStall(m, i + 3));
    solids.push(circle(x, z, 1.7));
  });
  // Boats tied up either side of the jetty, on the water rather than the quay's own level.
  for (const [x, z, yaw] of [[31, 15.5, 2.4], [38, 19.5, 2.2], [27, 25.5, -0.6], [34, 30.5, -0.8]]) {
    if (terrain.heightAt(place.x + x, place.z + z) > -0.5) continue;
    b.at(x, 0.05 - place.height, z, { yaw, scale: 1.25 }, drawSkiff);
  }
  for (const [x, z] of [[24.5, 14.5], [21.5, 18.5]]) flagPole(b, x, z, 6.4);
  flags(b, [24.5, 6.3, 14.5], [9, 6.6, -6]);
  flagPole(b, 9, -6, 6.7);
  solids.push(circle(9, -6, 0.2), circle(24.5, 14.5, 0.2), circle(21.5, 18.5, 0.2));
  return { model: b.build(), flame: null, solids, moving: [] };
}
