// Trees, bushes and stones: a detailed model for close by and a lighter one for the distance.
import { MeshBuilder } from '../render/meshBuilder.js';
import { SURFACE } from '../render/surfaces.js';
import { makeRandom } from '../core/noise.js';

function leafTree(dark, light, trunk, near) {
  const random = makeRandom(dark);
  const b = new MeshBuilder();
  b.paint(trunk, 0, SURFACE.TIMBER).limb([0, -0.5, 0], [0.2, 3.4, 0], 0.42, 0.24, near ? 7 : 4);
  if (near) b.limb([0.1, 2.2, 0], [1.3, 3.8, 0.4], 0.16, 0.1, 5).limb([0.1, 2.5, 0], [-1.1, 4.0, -0.5], 0.15, 0.09, 5);
  const puffs = near ? [[0, 5.2, 0, 2.3], [1.5, 4.2, 0.5, 1.6], [-1.4, 4.4, -0.6, 1.6], [0.2, 4.3, 1.5, 1.4], [-0.2, 6.6, -0.2, 1.5]] : [[0, 5.0, 0, 2.7], [0.3, 6.4, 0, 1.7]];
  puffs.forEach(([x, y, z, r], i) => {
    b.paint(i % 2 ? light : dark, 0, SURFACE.LEAF).at(x, y, z, { yaw: i * 1.7 }, (m) => m.blob(r, { detail: near ? 1 : 0, rough: 0.13, squash: 0.86, random, shade: 0.5 }));
  });
  return b.build();
}

function pineTree(near) {
  const b = new MeshBuilder();
  b.paint(0x6b4a36, 0, SURFACE.TIMBER).limb([0, -0.5, 0], [0, 2.2, 0], 0.32, 0.26, near ? 6 : 4);
  const tiers = near ? 5 : 3;
  for (let i = 0; i < tiers; i += 1) {
    const f = i / tiers;
    b.paint(i % 2 ? 0x2f6b56 : 0x275c4c, 0, SURFACE.LEAF).at(0, 1.3 + f * 6.4, 0, { yaw: i * 0.8, roll: 0.03 * (i % 2 ? 1 : -1) }, (m) => m.column(2.25 * (1 - f * 0.72), 0, 3.3 - f * 0.9, near ? 9 : 6));
  }
  return b.build();
}

function fanPalm(near) {
  const b = new MeshBuilder();
  b.paint(0x9c7550).limb([0, -0.4, 0], [0.5, 2.6, 0], 0.26, 0.2, 5).limb([0.5, 2.6, 0], [1.3, 5.2, 0], 0.2, 0.15, 5);
  const fronds = near ? 9 : 6;
  for (let i = 0; i < fronds; i += 1) {
    b.paint(i % 2 ? 0x4f9e57 : 0x3c8a58).at(1.3, 5.2, 0, { yaw: (i / fronds) * Math.PI * 2 }, (m) => {
      m.quad([-0.1, 0, 0], [0.1, 0, 0], [0.42, 0.55, 1.3], [-0.42, 0.55, 1.3]);
      m.quad([-0.42, 0.55, 1.3], [0.42, 0.55, 1.3], [0.12, -0.35, 2.9], [-0.12, -0.35, 2.9]);
    });
  }
  return b.build();
}

function candlePlant(near) {
  const b = new MeshBuilder();
  const sides = near ? 8 : 5;
  b.paint(0x5d8a62).column(0.42, 0.36, 3.4, sides).at(0, 3.4, 0, {}, (m) => m.column(0.36, 0.1, 0.4, sides));
  for (const [yaw, y, h] of [[0.4, 1.3, 1.5], [3.3, 1.8, 1.1]]) {
    b.at(0, y, 0, { yaw }, (m) => m.limb([0, 0, 0.3], [0, 0.2, 1.0], 0.24, 0.24, sides).at(0, 0.1, 1.0, {}, (n) => n.column(0.25, 0.2, h, sides)));
  }
  b.paint(0xff7d4d).at(0, 3.8, 0, {}, (m) => m.blob(0.26, { detail: 0 }));
  return b.build();
}

function bush() {
  const random = makeRandom(77);
  const b = new MeshBuilder();
  b.paint(0x5f9448, 0, SURFACE.LEAF).at(0, 0.4, 0, {}, (m) => m.blob(0.9, { detail: 1, rough: 0.2, squash: 0.75, random, shade: 0.5 }));
  b.paint(0x74a850, 0, SURFACE.LEAF).at(0.7, 0.3, 0.3, {}, (m) => m.blob(0.6, { detail: 0, rough: 0.2, random }));
  for (let i = 0; i < 7; i += 1) b.paint(0xffc65c).at(Math.sin(i * 2.4) * 0.75, 0.55 + (i % 3) * 0.2, Math.cos(i * 2.4) * 0.75, {}, (m) => m.box(0.12, 0.12, 0.12));
  return b.build();
}

function boulder(colour, detail) {
  const b = new MeshBuilder();
  b.paint(colour).at(0, 0.25, 0, {}, (m) => m.blob(1, { detail, rough: 0.24, squash: 0.72, random: makeRandom(colour), shade: 0.3 }));
  return b.build();
}

function hoodoo() {
  const b = new MeshBuilder();
  b.paint(0xc26a42).column(1.7, 1.1, 3, 7).paint(0xe0a06c).at(0.1, 3, 0, {}, (m) => m.column(1.15, 0.8, 2.2, 7));
  b.paint(0xa84f38).at(0.1, 5.2, 0, {}, (m) => m.column(0.9, 0.7, 1.4, 7)).paint(0xe8b684).at(0.2, 6.5, 0.1, { roll: 0.08 }, (m) => m.column(1.5, 1.2, 1.1, 7));
  return b.build();
}

/** Every scattered kind: its models, how far it is drawn, how solid it is and how much it sways. */
export function buildFlora() {
  const trunk = 0x7a5a42, pale = 0xe8e0d2;
  return {
    oak: { near: leafTree(0x3f7d3f, 0x5b9a45, trunk, true), far: leafTree(0x3f7d3f, 0x5b9a45, trunk, false), reach: 1500, girth: 0.55, sway: 1 },
    deepwood: { near: leafTree(0x23604a, 0x2f7a52, 0x59463a, true), far: leafTree(0x23604a, 0x2f7a52, 0x59463a, false), reach: 1500, girth: 0.6, sway: 1 },
    amber: { near: leafTree(0xe08a2c, 0xf2b23c, pale, true), far: leafTree(0xe08a2c, 0xf2b23c, pale, false), reach: 1500, girth: 0.5, sway: 1 },
    pine: { near: pineTree(true), far: pineTree(false), reach: 1500, girth: 0.45, sway: 0.8 },
    palm: { near: fanPalm(true), far: fanPalm(false), reach: 700, girth: 0.35, sway: 1 },
    candle: { near: candlePlant(true), far: candlePlant(false), reach: 600, girth: 0.5, sway: 0 },
    bush: { near: bush(), far: null, reach: 260, girth: 0, sway: 0.6 },
    boulder: { near: boulder(0x8d8890, 1), far: boulder(0x8d8890, 0), reach: 520, girth: 0.85, sway: 0 },
    clayrock: { near: boulder(0xc87850, 1), far: boulder(0xc87850, 0), reach: 520, girth: 0.85, sway: 0 },
    hoodoo: { near: hoodoo(), far: null, reach: 1300, girth: 1.6, sway: 0 },
  };
}
