// Small architecture: cottages, lamp posts, docks, crates, and the bridges that carry roads over water.
import { MeshBuilder } from '../render/meshBuilder.js';

export const ROOFS = [0xc4553d, 0x2f7f86, 0xd98a35, 0x7a4a72];

/** A cottage facing +z, its middle on the origin. Returns the footprint half-sizes. */
export function cottage(b, { width = 6, depth = 7.5, roof = ROOFS[0], tall = 3.2 } = {}) {
  b.paint(0x9a9088).at(0, -1.6, 0, {}, (m) => m.box(width + 0.5, 2.2, depth + 0.5));
  b.paint(0xf0e2c6).at(0, 0.6, 0, {}, (m) => m.box(width, tall, depth));
  b.paint(0x6e4c38);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) b.at((x * width) / 2, 0.6, (z * depth) / 2, {}, (m) => m.box(0.32, tall, 0.32));
    b.at((x * width) / 2, 0.6 + tall * 0.52, 0, {}, (m) => m.box(0.2, 0.22, depth));
  }
  for (const z of [-1, 1]) b.at(0, 0.6 + tall * 0.52, (z * depth) / 2, {}, (m) => m.box(width, 0.22, 0.2));
  b.paint(roof).at(0, 0.55 + tall, 0, {}, (m) => m.roof(width, width * 0.62, depth, 0.7));
  b.paint(0xf0e2c6);
  b.paint(0x8a7f78).at(width * 0.28, 0.6 + tall, -depth * 0.22, {}, (m) => m.box(0.9, width * 0.68, 0.9));
  b.paint(0x4d3428).at(0, 0.6, depth / 2 + 0.03, {}, (m) => m.box(1.2, 2.1, 0.12));
  for (const [x, z, yaw] of [[-width * 0.31, depth / 2 + 0.05, 0], [width * 0.31, depth / 2 + 0.05, 0], [width / 2 + 0.05, 1.5, 1.571], [-width / 2 - 0.05, -1.2, 1.571]]) {
    b.at(x, 1.55, z, { yaw }, (m) => {
      m.paint(0x6e4c38).box(1.05, 1.15, 0.08);
      m.paint(0xffc870, 0.55).at(0, 0.12, 0, {}, (n) => n.box(0.8, 0.9, 0.16));
    });
  }
  return { halfWidth: width / 2 + 0.3, halfDepth: depth / 2 + 0.3 };
}

export function lampPost() {
  const b = new MeshBuilder();
  b.paint(0x7f7a80).column(0.34, 0.26, 0.5, 6);
  b.paint(0x2d3a48).at(0, 0.4, 0, {}, (m) => m.column(0.11, 0.08, 3.1, 6));
  b.limb([0, 3.4, 0], [0.55, 3.75, 0], 0.06, 0.05, 4).limb([0.55, 3.75, 0], [0.85, 3.55, 0], 0.05, 0.04, 4);
  b.at(0.85, 2.85, 0, {}, (m) => {
    m.paint(0x2d3a48).box(0.42, 0.07, 0.42);
    m.paint(0xffe0a0, 0.12).at(0, 0.08, 0, {}, (n) => n.box(0.27, 0.44, 0.27, 1.15));
    m.paint(0x2d3a48).at(0, 0.52, 0, {}, (n) => n.column(0.34, 0.04, 0.26, 4, Math.PI / 4));
  });
  return b.build();
}

export function crate(b, size = 1) {
  b.paint(0xb98a58).box(size, size, size).paint(0x8a6240);
  for (const y of [0.02, size * 0.84]) b.at(0, y, 0, {}, (m) => m.box(size * 1.06, size * 0.14, size * 1.06));
}

export function barrel(b) {
  b.paint(0x9a6a44).column(0.38, 0.46, 0.5, 8).at(0, 0.5, 0, {}, (m) => m.column(0.46, 0.38, 0.5, 8));
  b.paint(0x4a4a52).at(0, 0.44, 0, {}, (m) => m.column(0.48, 0.48, 0.12, 8));
}

/** A plank jetty from (x0, z0) to (x1, z1) with its deck at height y. */
export function jetty(b, x0, z0, x1, z1, y, width = 3) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  b.at(x0, y, z0, { yaw: Math.atan2(x1 - x0, z1 - z0) }, (m) => {
    for (let d = 0; d < length; d += 0.75) {
      m.paint(Math.round(d / 0.75) % 3 ? 0xb58d62 : 0xa27b53).at(0, -0.16, d, {}, (n) => n.box(width, 0.16, 0.66));
    }
    m.paint(0x6f5340);
    for (let d = 0.6; d < length + 0.5; d += 4) for (const s of [-1, 1]) m.at((s * width) / 2, -6, d, {}, (n) => n.column(0.2, 0.18, 6.9, 6));
  });
}

/** Stone (road) or timber (trail) bridge over the samples of one bridge from ways.js. */
export function bridgeModel(bridge, terrain) {
  const b = new MeshBuilder();
  const stone = bridge.kind !== 'trail';
  const light = bridge.kind === 'causeway' ? 0xe9dfc8 : 0xcbbfae, dark = bridge.kind === 'causeway' ? 0xc2b69c : 0x9d9289;
  const half = bridge.half;
  const s = bridge.samples;
  const across = s.map((p, i) => {
    const a = s[Math.max(0, i - 1)], c = s[Math.min(s.length - 1, i + 1)];
    const l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return [(c.z - a.z) / l, -(c.x - a.x) / l];
  });
  const edge = (i, side, y) => [s[i].x + across[i][0] * side, s[i].y + y, s[i].z + across[i][1] * side];
  for (let i = 0; i < s.length - 1; i += 1) {
    b.paint(stone ? (i % 2 ? 0xd9c7a0 : 0xd2bd94) : i % 2 ? 0xb58d62 : 0xa27b53);
    b.quad(edge(i, half, 0), edge(i, -half, 0), edge(i + 1, -half, 0), edge(i + 1, half, 0));
    b.paint(stone ? dark : 0x7b5c43);
    const deep = stone ? -1.0 : -0.35;
    for (const side of [-half, half]) {
      b.quad(edge(i, side, 0), edge(i + 1, side, 0), edge(i + 1, side, deep), edge(i, side, deep));
      if (stone) {
        const inner = side * 0.88;
        b.paint(light);
        b.quad(edge(i, side, 0), edge(i + 1, side, 0), edge(i + 1, side, 0.8), edge(i, side, 0.8));
        b.quad(edge(i, inner, 0), edge(i + 1, inner, 0), edge(i + 1, inner, 0.8), edge(i, inner, 0.8));
        b.quad(edge(i, side, 0.8), edge(i + 1, side, 0.8), edge(i + 1, inner, 0.8), edge(i, inner, 0.8));
        b.paint(dark);
      } else {
        b.limb(edge(i, side, 0), edge(i, side, 1), 0.08, 0.07, 4).limb(edge(i, side, 0.95), edge(i + 1, side, 0.95), 0.06, 0.06, 4);
      }
    }
    b.quad(edge(i, half, deep), edge(i, -half, deep), edge(i + 1, -half, deep), edge(i + 1, half, deep));
    const spacing = stone ? 3 : 2;
    if (i % spacing === 1) {
      const p = s[i];
      const foot = Math.min(terrain.heightAt(p.x, p.z), p.y - 1) - 1.5;
      const yaw = Math.atan2(-across[i][1], across[i][0]);
      b.at(p.x, foot, p.z, { yaw }, (m) => {
        if (stone) {
          m.paint(dark).box(half * 2.1, p.y - foot - 0.9, 2.2, 0.94);
          m.paint(light).at(0, p.y - foot - 2.4, 0, {}, (n) => n.box(half * 2.05, 1.5, 2.2, 1, 3.4));
        } else for (const x of [-half * 0.8, half * 0.8]) m.paint(0x7b5c43).at(x, 0, 0, {}, (n) => n.column(0.2, 0.17, p.y - foot - 0.3, 6));
      });
    }
  }
  return b.build();
}
