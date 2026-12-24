// The great landmarks. Each sculptor works in a frame whose origin is the levelled ground of its place, and
// reports where its fire burns, what is solid, and any part that moves.
import { makeRandom } from '../core/noise.js';
import { TAU } from '../core/math.js';
import { MeshBuilder } from '../render/meshBuilder.js';
import { barrel, cottage, crate, jetty, ROOFS } from './buildings.js';

const circle = (x, z, r) => ({ x, z, r });
const ring = (b, count, radius, draw) => {
  for (let i = 0; i < count; i += 1) b.at(Math.sin((i / count) * TAU) * radius, 0, Math.cos((i / count) * TAU) * radius, { yaw: (i / count) * TAU }, (m) => draw(m, i));
};

/** The stone bowl you kindle at the foot of each lamp. */
export function brazier(b) {
  b.paint(0x8f8a92).column(1.5, 1.3, 0.35, 8).at(0, 0.35, 0, {}, (m) => m.column(0.42, 0.34, 0.8, 8));
  b.paint(0xd9a441).at(0, 1.1, 0, {}, (m) => m.column(0.42, 0.95, 0.5, 8)).paint(0x3a2f33).at(0, 1.58, 0, {}, (m) => m.column(0.8, 0.8, 0.05, 8));
  for (const a of [0.8, 2.9, 5.0]) b.paint(0x6b4a36).at(Math.cos(a) * 0.3, 1.55, Math.sin(a) * 0.3, { yaw: a, pitch: 0.7 }, (m) => m.column(0.1, 0.08, 0.8, 5));
}

function sculptMill() {
  const b = new MeshBuilder();
  b.paint(0x9a9088).at(0, -1, 0, {}, (m) => m.column(7.2, 6.4, 3, 10));
  b.paint(0xf3e6cb).at(0, 2, 0, {}, (m) => m.column(5.4, 3.7, 15, 10));
  b.paint(0x6e4c38).at(0, 8.4, 0, {}, (m) => m.column(5.9, 5.9, 0.35, 10));
  ring(b, 14, 5.75, (m) => m.at(0, 8.7, 0, {}, (n) => n.box(0.14, 1, 0.14)));
  b.at(0, 9.6, 0, {}, (m) => m.column(5.85, 5.85, 0.12, 10));
  b.paint(0xc4553d).at(0, 17, 0, {}, (m) => m.column(4.4, 3.4, 1.6, 10).at(0, 1.6, 0, {}, (n) => n.column(3.4, 0.6, 3.8, 10)));
  b.paint(0x4d3428).at(0, 2, 5.2, {}, (m) => m.box(1.7, 3, 0.5));
  for (const [a, y] of [[0.7, 5], [-0.7, 5], [0.2, 12.4], [2.6, 6], [3.6, 11]]) b.at(0, y, 0, { yaw: a }, (m) => m.paint(0xffc870, 0.6).at(0, 0, 5.05 - y * 0.115, {}, (n) => n.box(0.9, 1.3, 0.5)));
  b.paint(0x2d3a48).at(0, 22.2, 0, {}, (m) => m.column(0.2, 0.15, 3, 6)).paint(0xd9a441).at(0, 25, 0, {}, (m) => m.column(0.5, 1.4, 0.9, 8));
  b.paint(0x6e4c38).limb([0, 18, 2.6], [0, 18.3, 5.6], 0.4, 0.35, 8);
  const sails = new MeshBuilder();
  sails.paint(0x6e4c38).at(0, 0, -0.3, { pitch: Math.PI / 2 }, (m) => m.column(0.8, 0.6, 0.9, 8));
  for (let i = 0; i < 4; i += 1) {
    sails.at(0, 0, 0.2, { roll: (i / 4) * TAU }, (m) => {
      m.paint(0x5a3d2d).at(0, 0.4, 0, {}, (n) => n.box(0.32, 13, 0.24, 0.6));
      m.paint(i % 2 ? 0xfaf0d8 : 0xe0654a).at(1.15, 2.6, 0, { yaw: 0.16 }, (n) => n.box(1.95, 10.2, 0.08));
      m.paint(0x5a3d2d);
      for (let y = 2.6; y < 13; y += 2.05) m.at(1.15, y, 0.05, { yaw: 0.16 }, (n) => n.box(2.05, 0.12, 0.14));
    });
  }
  return { model: b.build(), flame: [0, 27.6, 0], solids: [circle(0, 0, 6.9)], moving: [{ kind: 'sails', model: sails.build(), at: [0, 18.3, 5.7] }] };
}

function sculptSpire() {
  const b = new MeshBuilder();
  const ivory = 0xf2e8d2, shade = 0xcdbfa6, teal = 0x2a7f88, gold = 0xe0aa3e;
  for (let i = 0; i < 4; i += 1) b.paint(i % 2 ? shade : ivory).at(0, i * 0.55 - 0.6, 0, {}, (m) => m.column(17 - i * 1.7, 16.6 - i * 1.7, 0.62, 16));
  b.paint(ivory).at(0, 1.6, 0, {}, (m) => m.column(9.4, 7.8, 18, 8, 0.39));
  b.paint(gold).at(0, 19.4, 0, {}, (m) => m.column(8.6, 8.6, 1, 8, 0.39));
  b.paint(ivory).at(0, 20.4, 0, {}, (m) => m.column(6.9, 5.2, 34, 8, 0.39));
  b.paint(shade).at(0, 38, 0, {}, (m) => m.column(6.4, 6.4, 1.1, 8, 0.39));
  b.paint(gold).at(0, 54.2, 0, {}, (m) => m.column(6.2, 7.6, 1.8, 8, 0.39));
  b.paint(ivory).at(0, 56, 0, {}, (m) => m.column(4.4, 3.8, 24, 8, 0.39));
  b.paint(gold).at(0, 80, 0, {}, (m) => m.column(4.2, 8, 3, 8, 0.39));
  ring(b, 8, 6.4, (m) => m.paint(ivory).at(0, 83, 0, {}, (n) => n.column(0.45, 0.4, 14, 6)));
  b.paint(gold).at(0, 97, 0, {}, (m) => m.column(7.6, 7.2, 1.2, 8, 0.39));
  b.paint(teal).at(0, 98.2, 0, {}, (m) => m.column(7.4, 2.2, 13, 8, 0.39).at(0, 13, 0, {}, (n) => n.column(2.2, 0.1, 16, 8, 0.39)));
  ring(b, 4, 9.2, (m) => {
    m.paint(shade).at(0, 0.6, 0, {}, (n) => n.box(2.4, 22, 5, 0.6, 0.3));
    m.paint(teal).at(0, 22.4, -0.4, {}, (n) => n.column(1.3, 0.1, 5, 6));
  });
  for (let k = 0; k < 4; k += 1) ring(b, 4, 7.0 - k * 0.55, (m) => m.paint(0xffcf7a, 0.65).at(0, 25 + k * 7, -0.6, {}, (n) => n.box(0.9, 3.4, 1.2, 0.8)));
  b.paint(0x4d3428).at(0, 1.6, 8.6, {}, (m) => m.box(3.2, 6, 0.8, 0.8));
  const halo = new MeshBuilder();
  for (let i = 0; i < 14; i += 1) {
    if (i % 5 === 3) continue;
    halo.at(Math.sin((i / 14) * TAU) * 15, Math.sin(i * 2.3) * 0.8, Math.cos((i / 14) * TAU) * 15, { yaw: (i / 14) * TAU + Math.PI / 2 }, (m) => m.paint(i % 2 ? gold : ivory).box(1.1, 1.5, 5.2));
  }
  return { model: b.build(), flame: [0, 90, 0], solids: [circle(0, 0, 10)], moving: [{ kind: 'halo', model: halo.build(), at: [0, 88, 0] }] };
}

function sculptBough() {
  const random = makeRandom(4021);
  const b = new MeshBuilder();
  const bark = 0x6f5545, pale = 0x8a6b54;
  b.paint(bark).limb([0, -2, 0], [1.5, 20, 0], 7.4, 4.6, 11).limb([1.5, 20, 0], [0, 38, 1], 4.7, 3.2, 10);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + random() * 0.3, reach = 11 + random() * 7;
    b.paint(i % 2 ? bark : pale).limb([Math.sin(a) * 4.5, 5 + random() * 3, Math.cos(a) * 4.5], [Math.sin(a) * reach, -1.6, Math.cos(a) * reach], 2.4, 0.7, 7);
  }
  const crown = [];
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + random() * 0.4, out = 20 + random() * 8, y = 38 + random() * 14;
    const elbow = [Math.sin(a) * out * 0.5, y - 8, Math.cos(a) * out * 0.5];
    b.paint(bark).limb([1, 26 + random() * 8, 0], elbow, 2.2, 1.5, 7).limb(elbow, [Math.sin(a) * out, y, Math.cos(a) * out], 1.5, 0.7, 6);
    crown.push([Math.sin(a) * out, y + 3, Math.cos(a) * out, 11.5 + random() * 3]);
  }
  crown.push([0, 58, 0, 17], [8, 68, -5, 12], [-9, 66, 6, 12], [2, 74, 3, 9]);
  const greens = [0x3f8f5a, 0x57a85c, 0x78bd58, 0x2f7d5c];
  crown.forEach(([x, y, z, r], i) => b.paint(greens[i % 4]).at(x, y, z, { yaw: i }, (m) => m.blob(r, { detail: 2, rough: 0.07, squash: 0.68, random, shade: 0.55 })));
  for (let i = 0; i < 26; i += 1) {
    const [x, y, z, r] = crown[i % crown.length];
    const a = random() * TAU;
    b.paint(0xffd6e6).at(x + Math.sin(a) * r * 0.92, y + r * 0.22, z + Math.cos(a) * r * 0.92, { yaw: a }, (m) => m.blob(1.5, { detail: 0, rough: 0.2, random }));
  }
  for (let i = 0; i < 12; i += 1) {
    const [x, y, z, r] = crown[i % 9];
    const drop = 6 + random() * 7, ox = (random() - 0.5) * r, oz = (random() - 0.5) * r;
    b.paint(0x5a4a3c).at(x + ox, y - r * 0.4 - drop, z + oz, {}, (m) => m.column(0.05, 0.05, drop, 3));
    b.paint(0xffd98a, 0.8).at(x + ox, y - r * 0.4 - drop - 1.1, z + oz, {}, (m) => m.column(0.5, 0.35, 1.2, 6));
  }
  b.paint(0xd9a441).at(0, 38, 1, {}, (m) => m.column(3.2, 5.2, 1.8, 9));
  return { model: b.build(), flame: [0, 43, 1], solids: [circle(0, 0, 7.8)], moving: [] };
}

function sculptGiant() {
  const b = new MeshBuilder();
  const stone = 0xe3c49c, worn = 0xc9a47c, moss = 0x8f9a5a, gold = 0xe0aa3e;
  const pair = (draw) => { draw(-1); draw(1); };
  b.paint(worn).at(0, -1, -6, {}, (m) => m.box(28, 16, 20, 0.92)).at(0, 14, -14, {}, (m) => m.box(24, 30, 5, 0.86));
  pair((s) => {
    b.paint(stone).at(s * 6, 14, 3.5, {}, (m) => m.box(8, 7.5, 19, 0.94));
    b.paint(stone).at(s * 6, 0, 11.5, {}, (m) => m.box(7.4, 15.5, 7, 0.96));
    b.paint(worn).at(s * 6, -0.8, 14, {}, (m) => m.box(8, 3.4, 12, 0.82));
    b.paint(moss).at(s * 6, 21.3, 5, {}, (m) => m.box(6.8, 0.5, 11, 0.8));
  });
  b.paint(stone).at(0, 17, -5, {}, (m) => m.box(18, 24, 12, 1.12, 0.96));
  b.paint(gold).at(0, 21, 1.2, {}, (m) => m.box(18.6, 2, 1, 1.02)).at(0, 33, 1.2, {}, (m) => m.box(5, 5, 0.9, 0.5));
  b.paint(worn).at(0, 40, -5, {}, (m) => m.box(27, 5.5, 11, 0.82));
  b.paint(moss).at(-7, 45.4, -5, {}, (m) => m.box(9, 0.6, 8, 0.7));
  b.paint(stone).at(0, 45, -4.5, {}, (m) => m.column(3.4, 3.1, 4, 8));
  b.at(0, 48, -3.6, { pitch: 0.16 }, (m) => {
    m.paint(stone).box(9.6, 12, 10, 0.88);
    m.paint(worn).at(0, 7.4, 4.7, {}, (n) => n.box(9.4, 1.3, 1.5)).at(0, 3.5, 5, {}, (n) => n.box(1.7, 4.2, 1.8, 0.6));
    m.at(0, 1.7, 4.9, {}, (n) => n.box(4.2, 0.6, 0.6));
    for (const s of [-1, 1]) m.paint(0xffd27a, 0.7).at(s * 2.3, 5.6, 4.75, {}, (n) => n.box(1.7, 0.75, 0.5));
    m.paint(worn).at(0, 11.4, -0.4, {}, (n) => n.box(10.6, 2.6, 11, 0.8));
  });
  for (let i = 0; i < 20; i += 1) {
    if (i === 6 || i === 7) continue;
    const a = (i / 20) * TAU;
    b.paint(i % 2 ? gold : worn).at(Math.sin(a) * 11, 55 + Math.cos(a) * 11, -10.5, { roll: -a }, (m) => m.box(3.3, i % 2 ? 3.6 : 2.2, 1.6, 0.8));
  }
  const limb = (points, r) => points.slice(1).forEach((p, i) => b.paint(i % 2 ? worn : stone).limb(points[i], p, r - i * 0.4, r - 0.5 - i * 0.4, 8));
  limb([[-12.5, 43, -5], [-15, 29, -2], [-8, 23, 9]], 3.4);
  limb([[12.5, 43, -5], [16.5, 32, 3], [13, 31, 17]], 3.4);
  b.paint(stone).at(13, 30, 18.5, {}, (m) => m.box(6.5, 2, 7, 1.15));
  b.paint(gold).at(13, 32, 18.5, {}, (m) => m.column(2.2, 4.4, 2.6, 9));
  return { model: b.build(), flame: [13, 37.5, 18.5], solids: [circle(0, -7, 14), circle(-6, 9, 6.5), circle(6, 9, 6.5)], moving: [] };
}

function sculptObservatory() {
  const b = new MeshBuilder();
  const wall = 0xe9e4ee, slate = 0x3f5f8a, gold = 0xe0aa3e;
  b.paint(0x8a8592).at(0, -2.4, 0, {}, (m) => m.column(14, 12.6, 3, 14));
  b.paint(wall).at(0, 0.5, 0, {}, (m) => m.column(10, 9.4, 7.5, 14));
  b.paint(gold).at(0, 8, 0, {}, (m) => m.column(10.1, 10.1, 0.8, 14));
  const rows = 6;
  for (let i = 0; i < rows; i += 1) {
    const a = (i / rows) * Math.PI * 0.5, c = ((i + 1) / rows) * Math.PI * 0.5;
    b.paint(i % 2 ? 0x486b98 : slate).at(0, 8.8 + Math.sin(a) * 9.4, 0, {}, (m) => m.column(Math.cos(a) * 9.6, Math.cos(c) * 9.6 + 0.02, (Math.sin(c) - Math.sin(a)) * 9.4, 14));
  }
  b.at(0, 12.5, 1.5, { pitch: 0.95 }, (m) => {
    m.paint(gold).column(1.7, 1.7, 1.2, 10).paint(0xd6d2dc).column(1.4, 1.2, 14, 10);
    m.paint(gold).at(0, 13.6, 0, {}, (n) => n.column(1.7, 1.9, 1.4, 10)).paint(0xa8d8ff, 0.7).at(0, 15.02, 0, {}, (n) => n.column(1.4, 1.4, 0.05, 10));
  });
  b.at(9.5, 0, -7, {}, (m) => {
    m.paint(wall).at(0, -2, 0, {}, (n) => n.column(3, 2.4, 20, 8));
    m.paint(gold).at(0, 18, 0, {}, (n) => n.column(2.4, 3.6, 1.4, 8));
    ring(m, 6, 2.9, (n) => n.paint(wall).at(0, 19.4, 0, {}, (o) => o.box(0.5, 4.2, 0.5)));
    m.paint(slate).at(0, 23.6, 0, {}, (n) => n.column(3.9, 0.1, 5.5, 8));
  });
  b.paint(0x4d3428).at(0, 0.5, 9.7, {}, (m) => m.box(2.2, 3.4, 0.6));
  ring(b, 9, 9.75, (m, i) => { if (i) m.paint(0xffc870, 0.6).at(0, 3.2, 0, {}, (n) => n.box(1, 2, 0.35)); });
  return { model: b.build(), flame: [9.5, 21.4, -7], solids: [circle(0, 0, 11), circle(9.5, -7, 3.6)], moving: [] };
}

function sculptGullstone() {
  const random = makeRandom(88);
  const b = new MeshBuilder();
  b.paint(0x8d8890).at(0, -1, 0, {}, (m) => m.column(9.5, 8.4, 2.6, 12));
  for (let i = 0; i < 6; i += 1) b.paint(i % 2 ? 0xe8604a : 0xfbf4e6).at(0, 1.6 + i * 6, 0, {}, (m) => m.column(5.8 - i * 0.4, 5.4 - i * 0.4, 6, 12));
  b.paint(0x2d3a48).at(0, 37.6, 0, {}, (m) => m.column(4, 5.2, 1.2, 12));
  ring(b, 12, 4.9, (m) => m.at(0, 38.8, 0, {}, (n) => n.box(0.12, 1.2, 0.12)));
  b.at(0, 40, 0, {}, (m) => m.column(5, 5, 0.12, 12));
  ring(b, 6, 2.8, (m) => m.at(0, 38.8, 0, {}, (n) => n.box(0.3, 5.4, 0.3)));
  b.paint(0xe8604a).at(0, 44.2, 0, {}, (m) => m.column(4.2, 0.3, 4.4, 12)).paint(0xd9a441).at(0, 48.4, 0, {}, (m) => m.column(0.12, 0.08, 4, 5));
  for (let i = 0; i < 4; i += 1) b.at(0, 5 + i * 8, 0, { yaw: i * 1.4 }, (m) => m.paint(0xffc870, 0.6).at(0, 0, 5.5 - i * 0.55, {}, (n) => n.box(0.9, 1.5, 0.5)));
  b.at(-13, 0.2, 5, { yaw: 1.1 }, (m) => cottage(m, { roof: ROOFS[1] }));
  for (let i = 0; i < 20; i += 1) {
    const a = random() * TAU, r = 31 + random() * 12;
    b.paint(random() > 0.5 ? 0x77737c : 0x918c94).at(Math.sin(a) * r, -7.5, Math.cos(a) * r, { yaw: a, scale: 2 + random() * 3 }, (m) => m.blob(1, { detail: 1, rough: 0.25, random }));
  }
  jetty(b, -19, -14, -33, -26, -6.6, 3);
  return { model: b.build(), flame: [0, 41.6, 0], solids: [circle(0, 0, 8.6), circle(-13, 5, 4.6)], moving: [] };
}

function sculptVillage(place, terrain) {
  const random = makeRandom(311);
  const b = new MeshBuilder();
  const solids = [];
  let built = 0;
  for (let i = 0; i < 40 && built < 13; i += 1) {
    const a = i * 2.39996, r = 17 + i * 0.95;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (terrain.roadAt(place.x + x, place.z + z) < 9.5 || (Math.abs(x) < 9 && z > 0) || solids.some((s) => Math.hypot(s.x - x, s.z - z) < 11.5)) continue;
    const y = terrain.heightAt(place.x + x, place.z + z) - place.height;
    const scale = 0.95 + random() * 0.3;
    b.at(x, y, z, { yaw: a + Math.PI + (random() - 0.5) * 0.5, scale }, (m) => cottage(m, { roof: ROOFS[built % 4], width: 5.4 + random() * 1.6, depth: 6.6 + random() * 2.4, tall: random() > 0.6 ? 4.6 : 3.2 }));
    solids.push(circle(x, z, 4.7 * scale));
    built += 1;
  }
  b.at(9, 0, 7, {}, (m) => {
    m.paint(0x9a9088).column(1.5, 1.4, 1, 10).paint(0x5fb0c0).at(0, 1.01, 0, {}, (n) => n.column(1.1, 1.1, 0.02, 10)).paint(0x6e4c38);
    for (const s of [-1, 1]) m.at(s * 1.3, 0.8, 0, {}, (n) => n.box(0.2, 2.4, 0.2));
    m.paint(ROOFS[0]).at(0, 3.1, 0, { yaw: Math.PI / 2 }, (n) => n.roof(1.8, 1, 3, 0.3));
  });
  solids.push(circle(9, 7, 1.7));
  for (let i = 0; i < 6; i += 1) {
    const x = -7 + (i % 3) * 1.3, z = 9 + Math.floor(i / 3) * 1.3;
    b.at(x, 0, z, { yaw: i }, (m) => (i % 2 ? barrel(m) : crate(m, 1)));
  }
  solids.push(circle(-5.7, 9.6, 2.2));
  const line = (x0, z0, x1, z1) => {
    for (let k = 0; k < 13; k += 1) {
      const t = k / 13, y = 6.2 - Math.sin(t * Math.PI) * 1.6;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      b.paint([0xe8604a, 0xffc65c, 0x2f9aa0, 0xfbf4e6][k % 4]).triangle([x, y, z], [x + (x1 - x0) / 17, y, z + (z1 - z0) / 17], [x + (x1 - x0) / 34, y - 0.9, z + (z1 - z0) / 34]);
    }
    for (const [x, z] of [[x0, z0], [x1, z1]]) b.paint(0x6e4c38).at(x, 0, z, {}, (m) => m.column(0.13, 0.1, 6.4, 6));
  };
  line(-13, -4, 12, -7);
  line(-9, 14, 13, 12);
  return { model: b.build(), flame: null, solids, moving: [] };
}

function sculptHarbour(place, terrain) {
  const b = new MeshBuilder();
  const solids = [];
  for (const [x, z, yaw, roof, width] of [[-20, 14, 1.2, 1, 7], [-2, 21, 0.2 + Math.PI, 2, 8], [12, -20, -0.4, 0, 6.4], [-10, -22, 0.5, 3, 6]]) {
    if (terrain.roadAt(place.x + x, place.z + z) < 7) continue;
    b.at(x, 0, z, { yaw }, (m) => cottage(m, { roof: ROOFS[roof], width, depth: 8.5, tall: 3.6 }));
    solids.push(circle(x, z, 5.2));
  }
  jetty(b, 22, 16, 42, 27.5, -2.6, 3.6);
  b.at(20, -0.6, 6, { yaw: 1.2 }, (m) => {
    m.paint(0x6e4c38).box(1.6, 5, 1.6, 0.7).limb([0, 4.6, 0], [0, 8.4, 6.5], 0.3, 0.2, 6).limb([0, 3, 0], [0, 6.6, 3.6], 0.18, 0.15, 5);
    m.paint(0x3a3a40).at(0, 4.4, 6.5, {}, (n) => n.column(0.05, 0.05, 4, 4)).at(0, 3.2, 6.5, {}, (n) => crate(n, 1.4));
  });
  solids.push(circle(20, 6, 1.4));
  for (let i = 0; i < 9; i += 1) b.at(14 + (i % 3) * 1.4, i > 6 ? 1 : 0, 12 + Math.floor((i % 6) / 3) * 1.4, { yaw: i * 0.4 }, (m) => (i % 3 === 1 ? barrel(m) : crate(m, 1.05)));
  solids.push(circle(15.4, 12.7, 2.3));
  return { model: b.build(), flame: null, solids, moving: [] };
}

function sculptWhale() {
  const b = new MeshBuilder();
  const bone = 0xf3ead6, old = 0xd8ccb2;
  const solids = [];
  for (let i = 0; i < 13; i += 1) {
    const z = -20 + i * 3.1, size = Math.sin(((i + 2) / 16) * Math.PI);
    b.paint(i % 2 ? bone : old).at(0, 1.2 + size * 9.4, z, { pitch: 0.1 }, (m) => m.box(1.9, 1.7, 2.3, 0.7));
    if (i < 1 || i > 10) continue;
    const w = size * 8, h = 1.2 + size * 9.8;
    for (const s of [-1, 1]) {
      const path = [[0, h, z], [s * w * 0.72, h * 0.92, z + 0.4], [s * w, h * 0.5, z + 0.9], [s * w * 0.8, -0.8, z + 1.4]];
      for (let k = 0; k < 3; k += 1) b.paint(bone).limb(path[k], path[k + 1], 0.62 - k * 0.12, 0.5 - k * 0.12, 6);
      if (i % 2) solids.push(circle(s * w * 0.8, z + 1.4, 0.7));
    }
  }
  b.at(0, 0.4, 21, {}, (m) => {
    m.paint(bone).box(8.5, 5, 6, 0.8).at(0, 0.6, 5, {}, (n) => n.box(6.5, 3.2, 9, 0.7, 0.9));
    for (const s of [-1, 1]) m.paint(0x3a3238).at(s * 3.6, 2.4, 1.2, {}, (n) => n.box(1.2, 1.4, 1.6));
    m.paint(old).at(0, -0.5, 6, {}, (n) => n.box(8, 0.8, 11, 0.8));
  });
  solids.push(circle(0, 22, 4.6), circle(0, 28, 3.4));
  for (let i = 0; i < 5; i += 1) b.paint(old).at(Math.sin(i * 0.5) * 1.4, 0.5, -23 - i * 2.4, { yaw: i * 0.2 }, (m) => m.box(1.5 - i * 0.2, 1.1, 1.9));
  return { model: b.build(), flame: null, solids, moving: [] };
}

function sculptQuorum() {
  const random = makeRandom(9);
  const b = new MeshBuilder();
  const solids = [];
  ring(b, 10, 15, (m, i) => {
    const h = 7 + random() * 6;
    m.paint(i % 3 ? 0x8f93a6 : 0x7c8096).at(0, -1.2, 0, { roll: (random() - 0.5) * 0.12, pitch: (random() - 0.5) * 0.14 }, (n) => n.box(3.4, h + 1, 1.9, 0.72, 0.8));
    m.paint(0x9fe0ff, 0.75).at(0, h * 0.5, -0.9, {}, (n) => n.box(0.26, 1.7, 0.2)).at(0, h * 0.5 + 0.7, -0.9, {}, (n) => n.box(1.1, 0.26, 0.2));
    solids.push(circle(Math.sin((i / 10) * TAU) * 15, Math.cos((i / 10) * TAU) * 15, 1.8));
  });
  b.paint(0x7c8096).at(0, -0.4, 0, {}, (m) => m.column(3.4, 3, 1.3, 9)).paint(0x9fe0ff, 0.7).at(0, 0.92, 0, {}, (m) => m.column(1.2, 1.2, 0.05, 9));
  solids.push(circle(0, 0, 3.3));
  return { model: b.build(), flame: null, solids, moving: [] };
}

function sculptOrgan() {
  const random = makeRandom(55);
  const b = new MeshBuilder();
  for (let q = -4; q <= 4; q += 1) {
    for (let r = -4; r <= 4; r += 1) {
      const far = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (far > 4) continue;
      const h = (5 - far) * 8.2 + random() * 7;
      b.paint([0x55505e, 0x635d6b, 0x716a76][Math.floor(random() * 3)]).at((q + r / 2) * 3.5, -2, r * 3.03, {}, (m) => m.column(2, 2, h, 6, Math.PI / 6));
    }
  }
  return { model: b.build(), flame: null, solids: [circle(0, 0, 15.6)], moving: [] };
}

function sculptArches() {
  const b = new MeshBuilder();
  const solids = [];
  const stone = 0xd3c3a4, dark = 0xb09f84;
  for (let i = 0; i <= 6; i += 1) {
    const x = (i - 3) * 9.4, broken = i === 4;
    b.paint(dark).at(x, -5, 0, {}, (m) => m.box(2.8, broken ? 17 : 20, 3.6, 0.9));
    solids.push(circle(x, 0, 2.1));
    if (i === 6 || i === 3 || i === 4) continue;
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 8) * Math.PI;
      b.paint(k % 2 ? stone : dark).at(x + 4.7 - Math.cos(a) * 4.2, 14 + Math.sin(a) * 4.2, 0, { roll: -(a - Math.PI / 2) }, (m) => m.box(1.9, 1.8, 3.4));
    }
    b.paint(stone).at(x + 4.7, 19.6, 0, {}, (m) => m.box(9.6, 2, 3.8)).paint(dark).at(x + 4.7, 21.6, 1.5, {}, (m) => m.box(9.6, 1.1, 0.6)).at(x + 4.7, 21.6, -1.5, {}, (m) => m.box(9.6, 1.1, 0.6));
  }
  for (let i = 0; i < 7; i += 1) b.paint(i % 2 ? stone : dark).at(5 + (i % 4) * 2.4, -0.4, 5 + Math.floor(i / 4) * 3, { yaw: i, roll: 0.3 }, (m) => m.box(2.2, 1.6, 1.8));
  solids.push(circle(8, 6, 3.6));
  return { model: b.build(), flame: null, solids, moving: [] };
}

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
