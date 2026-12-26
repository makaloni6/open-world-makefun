// Jointed models for everything that moves about: the lamplighter, townsfolk, sheep and gulls, and the three craft.
import { MeshBuilder } from '../render/meshBuilder.js';

const part = (draw) => {
  const b = new MeshBuilder();
  draw(b);
  return b.build();
};

/** The lamplighter in pieces, each modelled around its own joint. */
export function lamplighterParts() {
  const cloak = 0xe8452f, deep = 0xb52f2a, leather = 0x6e4a34, skin = 0xf0c39c, scarf = 0xffc23d;
  return {
    body: part((b) => {
      b.paint(cloak).at(0, 0.02, 0, {}, (m) => m.column(0.44, 0.23, 0.74, 9));
      b.paint(deep).at(0, -0.04, 0, {}, (m) => m.column(0.46, 0.44, 0.09, 9));
      b.paint(cloak).at(0, 0.6, 0, {}, (m) => m.column(0.33, 0.14, 0.2, 9));
      b.paint(scarf).at(0, 0.73, 0, {}, (m) => m.column(0.21, 0.17, 0.12, 8));
      b.paint(leather).at(0, 0.2, -0.33, {}, (m) => m.box(0.42, 0.42, 0.22, 0.86)).paint(0x3f7f86).at(0, 0.7, -0.33, { roll: Math.PI / 2 }, (m) => m.at(0, -0.29, 0, {}, (n) => n.column(0.1, 0.1, 0.58, 7)));
      b.paint(leather).at(0, 0.3, 0, {}, (m) => m.column(0.39, 0.38, 0.08, 9)).paint(0xd9a441).at(0, 0.29, 0.37, {}, (m) => m.box(0.12, 0.11, 0.06));
    }),
    head: part((b) => {
      b.paint(skin).at(0, 0.16, 0.03, {}, (m) => m.blob(0.18, { detail: 1, shade: 0.1 }));
      b.paint(cloak).at(0, 0.02, -0.04, { pitch: -0.12 }, (m) => m.column(0.25, 0.2, 0.26, 8).at(0, 0.26, 0, { pitch: -0.35 }, (n) => n.column(0.2, 0.02, 0.3, 8)));
      b.paint(skin).at(0, 0.17, 0.17, {}, (m) => m.box(0.22, 0.15, 0.09));
      b.paint(0x2b2430);
      for (const s of [-1, 1]) b.at(s * 0.06, 0.2, 0.215, {}, (m) => m.box(0.035, 0.05, 0.02));
      b.paint(0x5a3626).at(0, 0.29, 0.15, {}, (m) => m.box(0.24, 0.06, 0.1));
    }),
    leg: part((b) => {
      b.paint(0x3a4a5e).at(0, -0.36, 0, {}, (m) => m.box(0.16, 0.38, 0.17));
      b.paint(leather).at(0, -0.62, 0.03, {}, (m) => m.box(0.18, 0.28, 0.27, 0.9));
    }),
    arm: part((b) => {
      b.paint(deep).at(0, -0.36, 0, {}, (m) => m.box(0.13, 0.38, 0.14)).paint(skin).at(0, -0.46, 0, {}, (m) => m.box(0.1, 0.11, 0.11));
    }),
    tail: part((b) => b.paint(scarf).at(0, 0, 0, {}, (m) => {
      m.quad([-0.09, 0, 0], [0.09, 0, 0], [0.12, -0.04, -0.4], [-0.1, -0.04, -0.4]);
      m.quad([-0.1, -0.04, -0.4], [0.12, -0.04, -0.4], [0.07, -0.02, -0.78], [-0.13, -0.02, -0.78]);
    })),
    staff: part((b) => {
      b.paint(0x7a5538).at(0, -0.95, 0, {}, (m) => m.column(0.035, 0.03, 2.1, 6)).limb([0, 1.12, 0], [0, 1.28, 0.24], 0.03, 0.025, 5);
      b.at(0, 0.84, 0.26, {}, (m) => {
        m.paint(0xd9a441).box(0.21, 0.04, 0.21).at(0, 0.29, 0, {}, (n) => n.column(0.17, 0.02, 0.13, 4, Math.PI / 4));
        m.paint(0xffd98a, 1).at(0, 0.05, 0, {}, (n) => n.box(0.14, 0.23, 0.14));
      });
    }),
  };
}

/**
 * A resident in a long coat. `elder` gives a white beard and a stick; `dress` picks an apron, a sash or a shawl, and
 * `hatted` a brimmed hat, a flat cap or a bare head of hair.
 */
export function townsperson(coat, hat, elder = false, { dress = 0, hatted = 0, hair = 0x5a3626, skin = 0xe8b48c } = {}) {
  return part((b) => {
    const trim = 0xf4ead4;
    for (const s of [-1, 1]) b.paint(0x4a3428).at(s * 0.12, 0, 0.04, {}, (m) => m.box(0.17, 0.2, 0.3, 0.9));
    b.paint(coat).at(0, 0.14, 0, {}, (m) => m.lathe([[0.42, 0], [0.4, 0.08], [0.3, 0.5], [0.25, 0.72], [0.27, 0.9], [0.2, 1.1], [0.1, 1.18]], 12));
    b.paint(hat).at(0, 0.12, 0, {}, (m) => m.column(0.435, 0.425, 0.08, 12)).paint(0x6e4a34).at(0, 0.82, 0, {}, (m) => m.column(0.272, 0.268, 0.08, 12)).paint(0xd9a441).at(0, 0.82, 0.265, {}, (m) => m.box(0.1, 0.09, 0.04));
    if (dress === 0) b.paint(trim).at(0, 0.28, 0.33, { pitch: -0.2 }, (m) => m.box(0.38, 0.56, 0.04, 0.72)).at(0, 0.88, 0.25, { pitch: -0.06 }, (m) => m.box(0.24, 0.24, 0.04, 0.9));
    if (dress === 1) b.paint(hat).at(0, 0.86, 0, { roll: 0.55 }, (m) => m.column(0.3, 0.29, 0.1, 10));
    if (dress === 2) b.paint(hat).at(0, 1.02, 0, {}, (m) => m.lathe([[0.36, 0], [0.31, 0.12], [0.16, 0.28]], 10));
    for (const s of [-1, 1]) {
      b.paint(coat).limb([s * 0.21, 1.2, 0], [s * 0.36, 0.92, 0.06], 0.095, 0.085, 7).limb([s * 0.36, 0.92, 0.06], [s * 0.25, 0.8, 0.32], 0.085, 0.075, 7);
      b.paint(skin).at(s * 0.23, 0.79, 0.35, {}, (m) => m.blob(0.07, { detail: 1, shade: 0.1 }));
    }
    b.paint(skin).at(0, 1.45, 0.02, {}, (m) => m.blob(0.2, { detail: 2, shade: 0.1 })).at(0, 1.42, 0.215, {}, (m) => m.blob(0.04, { detail: 0, shade: 0 }));
    b.paint(0x2b2430);
    for (const s of [-1, 1]) b.at(s * 0.075, 1.46, 0.197, {}, (m) => m.box(0.035, 0.055, 0.02));
    b.paint(elder ? 0xf6f2ea : hair).at(0, 1.5, -0.045, {}, (m) => m.blob(0.215, { detail: 1, shade: 0.2 }));
    if (elder) b.at(0, 1.16, 0.15, {}, (m) => m.box(0.24, 0.24, 0.12, 1.25));
    if (hatted === 0) b.paint(hat).at(0, 1.58, 0, {}, (m) => m.column(0.38, 0.36, 0.05, 12).at(0, 0.05, 0, {}, (n) => n.column(0.21, 0.16, 0.2, 10))).paint(trim).at(0, 1.63, 0, {}, (m) => m.column(0.215, 0.208, 0.05, 10));
    else if (hatted === 1) b.paint(hat).at(0, 1.57, 0, {}, (m) => m.lathe([[0.23, 0], [0.26, 0.06], [0.2, 0.15], [0, 0.19]], 10)).at(0, 1.57, 0.2, {}, (m) => m.box(0.26, 0.04, 0.16));
    else b.at(0, 1.58, -0.19, {}, (m) => m.blob(0.11, { detail: 1, shade: 0.2 }));
    if (elder) b.paint(0x7a5538).at(0.36, 0, 0.36, {}, (m) => m.column(0.035, 0.035, 1.25, 5));
  });
}

export function sheep() {
  return part((b) => {
    b.paint(0x40363c);
    for (const [x, z] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.3], [0.2, -0.3]]) b.at(x, 0, z, {}, (m) => m.box(0.1, 0.4, 0.1));
    b.paint(0xfaf3e4).at(0, 0.68, 0, {}, (m) => m.blob(0.52, { detail: 1, rough: 0.12, squash: 0.8, random: Math.random, shade: 0.3 }));
    b.paint(0x40363c).at(0, 0.72, 0.55, { pitch: 0.3 }, (m) => m.box(0.24, 0.26, 0.32, 0.8)).at(0, 0.88, 0.5, {}, (m) => m.box(0.5, 0.06, 0.1));
  });
}

export function gullWing() {
  return part((b) => b.paint(0xffffff).triangle([0, 0, -0.18], [0, 0, 0.22], [1.0, 0.1, -0.1]).paint(0x5b6470).triangle([1.0, 0.1, -0.1], [0.7, 0.07, 0.0], [1.35, 0.02, -0.25]));
}
export function gullBody() {
  return part((b) => b.paint(0xffffff).at(0, 0, -0.35, { pitch: Math.PI / 2 }, (m) => m.column(0.03, 0.13, 0.4, 6).at(0, 0.4, 0, {}, (n) => n.column(0.13, 0.05, 0.3, 6))).paint(0xffa53d).at(0, 0, 0.38, {}, (m) => m.box(0.05, 0.05, 0.14)));
}

/** The windrover: a three-wheeled cart that sails on dry land. Hull, wheel and sail move separately. */
export function windroverParts() {
  const wood = 0xb87843, dark = 0x6e4730, brass = 0xe0aa3e, teal = 0x1f8f97;
  return {
    hull: part((b) => {
      b.paint(wood).at(0, 0.55, 0.1, {}, (m) => m.box(1.35, 0.34, 2.9, 1.12));
      b.paint(dark).at(0, 0.5, 0.1, {}, (m) => m.box(1.1, 0.12, 3.1));
      b.paint(teal);
      for (const s of [-1, 1]) b.at(s * 0.74, 0.86, 0, { roll: -s * 0.14 }, (m) => m.box(0.09, 0.42, 2.6, 1, 0.9));
      b.at(0, 0.8, -1.42, { pitch: 0.15 }, (m) => m.box(1.45, 0.4, 0.1));
      b.paint(wood).limb([0, 0.7, 1.4], [0, 0.9, 2.75], 0.16, 0.08, 6);
      b.paint(dark).limb([-1.35, 0.56, -0.85], [1.35, 0.56, -0.85], 0.09, 0.09, 6).limb([0, 0.75, 1.55], [0, 0.5, 1.95], 0.09, 0.09, 6);
      b.paint(dark).at(0, 0.8, 0.55, {}, (m) => m.column(0.11, 0.07, 5.5, 7)).paint(brass).at(0, 6.3, 0.55, {}, (m) => m.column(0.02, 0.16, 0.18, 6).at(0, 0.18, 0, {}, (n) => n.column(0.16, 0.02, 0.18, 6)));
      b.paint(0x8a3f34).at(0, 0.98, -0.85, {}, (m) => m.box(1.0, 0.34, 0.62)).at(0, 1.2, -1.16, { pitch: -0.2 }, (m) => m.box(1.0, 0.3, 0.08));
      b.paint(brass, 0.0).at(0, 0.95, 2.7, {}, (m) => m.box(0.22, 0.04, 0.22)).paint(0xffd98a, 0.9).at(0, 0.99, 2.7, {}, (m) => m.box(0.15, 0.22, 0.15)).paint(brass).at(0, 1.21, 2.7, {}, (m) => m.column(0.17, 0.02, 0.12, 4));
      b.paint(0xe8604a).triangle([0, 6.25, 0.5], [0, 5.9, 0.5], [0, 6.1, -0.6]);
    }),
    wheel: part((b) => {
      for (let i = 0; i < 12; i += 1) b.at(0, 0, 0, { pitch: (i / 12) * Math.PI * 2 }, (m) => m.paint(dark).at(0, 0.44, 0, {}, (n) => n.box(0.15, 0.12, 0.31)));
      for (let i = 0; i < 6; i += 1) b.at(0, 0, 0, { pitch: (i / 6) * Math.PI * 2 }, (m) => m.paint(wood).box(0.07, 0.46, 0.07));
      b.paint(brass).at(-0.13, 0, 0, { roll: -Math.PI / 2 }, (m) => m.column(0.1, 0.1, 0.26, 8));
    }),
    sail: part((b) => {
      b.paint(dark).limb([0, 0.5, 0], [0, 0.42, -2.6], 0.07, 0.05, 6);
      const rows = 7;
      for (let i = 0; i < rows; i += 1) {
        const y0 = 0.6 + (i / rows) * 3.5, y1 = 0.6 + ((i + 1) / rows) * 3.5;
        const w0 = 2.55 * (1 - (i / rows) ** 1.5), w1 = 2.55 * (1 - ((i + 1) / rows) ** 1.5);
        const belly = (i0) => Math.sin(((i0 + 0.6) / (rows + 1)) * Math.PI) * 0.5;
        b.paint(i % 2 ? 0xfff3d6 : 0xf0563a);
        b.quad([0, y0, 0], [0, y1, 0], [belly(i + 1), y1, -w1 * 0.5], [belly(i), y0, -w0 * 0.5]);
        b.quad([belly(i), y0, -w0 * 0.5], [belly(i + 1), y1, -w1 * 0.5], [0, y1, -w1], [0, y0, -w0]);
      }
    }),
  };
}

export function drawSkiff(b) {
  const rib = (z, w, y) => [[-w, 0.55 + y, z], [-w * 0.6, -0.25 + y * 0.4, z], [w * 0.6, -0.25 + y * 0.4, z], [w, 0.55 + y, z]];
  const ribs = [rib(-2.1, 0.72, 0.08), rib(-0.8, 0.98, 0), rib(0.7, 0.9, 0.04), rib(1.9, 0.5, 0.22), rib(2.8, 0.05, 0.5)];
  for (let i = 0; i < 4; i += 1) for (let k = 0; k < 3; k += 1) b.paint(k === 1 ? 0x7a5538 : i % 2 ? 0x2a8f98 : 0x23808a).quad(ribs[i][k], ribs[i][k + 1], ribs[i + 1][k + 1], ribs[i + 1][k]);
  b.paint(0x23808a).quad(...ribs[0]);
  b.paint(0xf6e7c4);
  for (let i = 0; i < 4; i += 1) for (const k of [0, 3]) b.limb(ribs[i][k], ribs[i + 1][k], 0.07, 0.07, 5);
  b.paint(0xb98a58).at(0, 0.05, 0, {}, (m) => m.box(1.2, 0.06, 3.6)).at(0, 0.32, -1.3, {}, (m) => m.box(1.6, 0.08, 0.5)).at(0, 0.32, 0.9, {}, (m) => m.box(1.5, 0.08, 0.4));
  b.paint(0x6e4730).at(0, 0.1, 0.8, {}, (m) => m.column(0.09, 0.05, 4.6, 6)).limb([0, 0.9, 0.75], [0, 0.85, -1.9], 0.05, 0.04, 5);
  for (let i = 0; i < 5; i += 1) {
    const y0 = 1 + i * 0.7, y1 = y0 + 0.7, w0 = 2.5 * (1 - i / 5.2), w1 = 2.5 * (1 - (i + 1) / 5.2);
    b.paint(i === 2 ? 0xffc23d : 0xfff6e2).quad([0, y0, 0.7], [0, y1, 0.7], [0.28, y1, 0.7 - w1 * 0.5], [0.34, y0, 0.7 - w0 * 0.5]).quad([0.34, y0, 0.7 - w0 * 0.5], [0.28, y1, 0.7 - w1 * 0.5], [0, y1, 0.7 - w1], [0, y0, 0.7 - w0]);
  }
  b.paint(0xffd98a, 0.9).at(0, 1.15, 2.7, {}, (m) => m.box(0.14, 0.2, 0.14));
}

export const skiffModel = () => part(drawSkiff);

export function kiteWing() {
  return part((b) => {
    const colours = [0xf0563a, 0xffc23d, 0x1f8f97];
    for (const s of [-1, 1]) {
      const outline = [[0, 0.35, 0.95], [1.5, 0.3, 0.5], [2.9, 0.05, -0.45]], back = [[0, 0.2, -0.75], [1.35, 0.12, -0.6], [2.9, 0.05, -0.45]];
      for (let i = 0; i < 2; i += 1) {
        const m = ([x, y, z]) => [x * s, y, z];
        b.paint(colours[i]).quad(m(outline[i]), m(outline[i + 1]), m(back[i + 1]), m(back[i]));
        b.paint(0x6e4730).limb(m(outline[i]), m(outline[i + 1]), 0.04, 0.03, 4);
      }
      b.paint(0x6e4730).limb([s * 0.35, -0.65, 0.05], [s * 0.6, 0.26, 0.2], 0.025, 0.025, 4);
    }
    b.paint(colours[2]).triangle([0, 0.2, -0.7], [0.3, 0.2, -1.5], [-0.3, 0.2, -1.5]);
    b.paint(0x6e4730).limb([-0.42, -0.65, 0.05], [0.42, -0.65, 0.05], 0.03, 0.03, 5);
  });
}
