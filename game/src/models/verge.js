// What lines a country road: wildflowers, split-rail fences, hay, cairns and painted signposts.
import { MeshBuilder } from '../render/meshBuilder.js';
import { makeRandom } from '../core/noise.js';

/** A knot of wildflowers about a metre across, in two petal colours. */
function flowerClump(first, second, seed, near = true) {
  if (!near) return distantClump(first, second);
  const random = makeRandom(seed);
  const b = new MeshBuilder();
  for (let i = 0; i < 15; i += 1) {
    const a = i * 2.39996, r = 0.16 * Math.sqrt(i) + random() * 0.1;
    const x = Math.sin(a) * r, z = Math.cos(a) * r, tall = 0.42 + random() * 0.4;
    const lean = [(random() - 0.5) * 0.16, (random() - 0.5) * 0.16];
    b.paint(0x4f8f42).limb([x, -0.1, z], [x + lean[0], tall, z + lean[1]], 0.022, 0.014, 3);
    b.at(x + lean[0], tall, z + lean[1], { yaw: a, pitch: 0.35 }, (m) => {
      m.paint(i % 3 ? first : second).column(0.05, 0.15, 0.09, 5).paint(0xffe07a).at(0, 0.08, 0, {}, (n) => n.column(0.06, 0.02, 0.05, 4));
    });
  }
  return b.build();
}

/** The same clump from afar: blossoms alone, their stems lost in the grass. */
function distantClump(first, second) {
  const b = new MeshBuilder();
  for (let i = 0; i < 11; i += 1) {
    const a = i * 2.39996, r = 0.19 * Math.sqrt(i), y = 0.46 + (i % 4) * 0.11;
    b.paint(i % 3 ? first : second).at(Math.sin(a) * r, y, Math.cos(a) * r, { yaw: a, pitch: 0.35 }, (m) => m.column(0, 0.15, 0.1, 5));
  }
  return b.build();
}

/** One four-metre bay of split-rail fence, running along z. */
function fenceBay() {
  const b = new MeshBuilder();
  for (const z of [-2, 0]) b.paint(0x8a6a4c).at(0, -0.4, z, { yaw: 0.2 + z }, (m) => m.box(0.17, 1.55, 0.17, 0.85));
  for (const [y, sag] of [[0.42, 0.05], [0.86, -0.04]]) {
    b.paint(y > 0.6 ? 0xb8946a : 0xa07d58).limb([0.09, y, -2.15], [0.09, y + sag, 2.15], 0.065, 0.055, 5);
  }
  return b.build();
}

function hayBale() {
  const b = new MeshBuilder();
  b.at(0, 0.72, -0.6, { pitch: Math.PI / 2 }, (m) => {
    m.paint(0xe9bd55).column(0.78, 0.78, 1.25, 12).paint(0xc99a3c).at(0, 1.25, 0, {}, (n) => n.column(0.52, 0.5, 0.03, 10));
    for (const y of [0.3, 0.85]) m.paint(0xb5552f).at(0, y, 0, {}, (n) => n.column(0.8, 0.8, 0.06, 12));
  });
  return b.build();
}

function cairn() {
  const b = new MeshBuilder();
  const random = makeRandom(41);
  let y = 0;
  for (const [r, colour] of [[0.62, 0x9c9298], [0.5, 0xb5a9a4], [0.37, 0x8d8890], [0.24, 0xcabfb4]]) {
    b.paint(colour).at((random() - 0.5) * 0.12, y + r * 0.42, (random() - 0.5) * 0.12, { yaw: random() * 6 }, (m) => m.blob(r, { detail: 1, squash: 0.55, rough: 0.14, random, shade: 0.25 }));
    y += r * 0.86;
  }
  return b.build();
}

/** A painted fingerpost with three arms. */
function signpost() {
  const b = new MeshBuilder();
  b.paint(0x7a5538).at(0, -0.3, 0, {}, (m) => m.column(0.1, 0.075, 3.2, 6));
  b.paint(0xe8452f).at(0, 2.9, 0, {}, (m) => m.column(0.17, 0.02, 0.24, 6));
  for (const [y, yaw, colour] of [[2.35, 0.3, 0xfff0cf], [1.95, 2.3, 0xffc65c], [1.55, 4.2, 0x67b9b5]]) {
    b.paint(colour).at(0, y, 0, { yaw }, (m) => {
      m.at(0.62, 0, 0, {}, (n) => n.box(1.1, 0.28, 0.07));
      m.triangle([1.17, 0, 0.035], [1.5, 0.14, 0.035], [1.17, 0.28, 0.035]).triangle([1.17, 0, -0.035], [1.17, 0.28, -0.035], [1.5, 0.14, -0.035]);
    });
  }
  return b.build();
}

export function buildVerge() {
  return {
    poppy: { near: flowerClump(0xf04a32, 0xff8a4a, 5), far: flowerClump(0xf04a32, 0xff8a4a, 5, false), reach: 190 },
    cornflower: { near: flowerClump(0x5a78e8, 0xc58af0, 9), far: flowerClump(0x5a78e8, 0xc58af0, 9, false), reach: 190 },
    daisy: { near: flowerClump(0xfff6e6, 0xffd24a, 13), far: flowerClump(0xfff6e6, 0xffd24a, 13, false), reach: 190 },
    fence: { near: fenceBay(), reach: 330 },
    hay: { near: hayBale(), reach: 330 },
    cairn: { near: cairn(), reach: 260 },
    signpost: { near: signpost(), reach: 330 },
  };
}
