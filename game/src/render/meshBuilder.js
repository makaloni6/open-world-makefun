// Builds flat-shaded models out of simple solids. Every building, tree and creature in the game is made here in code.
import { compose, identity, multiply, TAU } from '../core/math.js';
import { finishOf } from './surfaces.js';

const hex = (value) => {
  const channel = (shift) => (((value >> shift) & 255) / 255) ** 2.2;
  return [channel(16), channel(8), channel(0)];
};

export class MeshBuilder {
  constructor() {
    this.out = [];
    this.matrix = identity();
    this.colour = [1, 1, 1];
    this.glow = 0;
    this.surface = 0;
  }

  /** Paint what follows with a 0xRRGGBB colour; glow above 0 makes it shine by itself, `surface` overrides its finish. */
  paint(value, glow = 0, surface = finishOf(value)) {
    this.colour = hex(value);
    this.glow = Math.min(glow, 1);
    this.surface = surface;
    return this;
  }

  /** Run `draw` in a moved, turned and scaled frame. */
  at(x, y, z, turn, draw) {
    const { yaw = 0, pitch = 0, roll = 0, scale = 1 } = turn;
    const before = this.matrix;
    this.matrix = multiply(before, compose(x, y, z, yaw, pitch, roll, scale));
    draw(this);
    this.matrix = before;
    return this;
  }

  triangle(a, b, c, shades = null) {
    const m = this.matrix;
    const p = [a, b, c].map(([x, y, z]) => [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
    ]);
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
    const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 0; i < 3; i += 1) {
      const s = shades ? shades[i] : 1;
      this.out.push(p[i][0], p[i][1], p[i][2], nx / l, ny / l, nz / l, this.colour[0] * s, this.colour[1] * s, this.colour[2] * s, this.glow + this.surface * 2);
    }
    return this;
  }

  /** Turn a profile of [radius, height] points about the y axis into a smooth, round thing: a dome, a bell, a pot. */
  lathe(profile, sides = 14) {
    const m = this.matrix;
    const point = (i, k) => {
      const a = (k / sides) * TAU, [r, y] = profile[i];
      const before = profile[Math.max(0, i - 1)], after = profile[Math.min(profile.length - 1, i + 1)];
      const dr = after[0] - before[0], dy = after[1] - before[1], l = Math.hypot(dr, dy) || 1;
      const p = [Math.cos(a) * r, y, Math.sin(a) * r], n = [(Math.cos(a) * dy) / l, -dr / l, (Math.sin(a) * dy) / l];
      const turned = [0, 1, 2].map((c) => m[c] * n[0] + m[4 + c] * n[1] + m[8 + c] * n[2]);
      const size = Math.hypot(...turned) || 1;
      return [...[0, 1, 2].map((c) => m[c] * p[0] + m[4 + c] * p[1] + m[8 + c] * p[2] + m[12 + c]), ...turned.map((v) => v / size)];
    };
    for (let i = 0; i < profile.length - 1; i += 1) {
      for (let k = 0; k < sides; k += 1) {
        const a = point(i, k), b = point(i + 1, k), c = point(i + 1, k + 1), d = point(i, k + 1);
        for (const v of [a, b, c, a, c, d]) this.out.push(...v, ...this.colour, this.glow + this.surface * 2);
      }
    }
    return this;
  }

  quad(a, b, c, d) {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
    return this;
  }

  /** A box standing on y = 0; `taper` scales its top. */
  box(w, h, d, taper = 1, taperZ = taper) {
    const x = w / 2, z = d / 2, tx = x * taper, tz = z * taperZ;
    const b = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]];
    const t = [[-tx, h, -tz], [tx, h, -tz], [tx, h, tz], [-tx, h, tz]];
    for (let i = 0; i < 4; i += 1) {
      const j = (i + 1) % 4;
      this.quad(b[j], b[i], t[i], t[j]);
    }
    this.quad(t[3], t[2], t[1], t[0]);
    this.quad(b[0], b[1], b[2], b[3]);
    return this;
  }

  /** A column or cone standing on y = 0. */
  column(r0, r1, h, sides = 8, turn = 0) {
    for (let i = 0; i < sides; i += 1) {
      const a = turn + (i / sides) * TAU, b = turn + ((i + 1) / sides) * TAU;
      const p = [Math.cos(a) * r0, 0, Math.sin(a) * r0], q = [Math.cos(b) * r0, 0, Math.sin(b) * r0];
      const s = [Math.cos(a) * r1, h, Math.sin(a) * r1], t = [Math.cos(b) * r1, h, Math.sin(b) * r1];
      if (r0 > 0) this.triangle(q, p, s);
      if (r1 > 0) {
        this.triangle(q, s, t);
        this.triangle([0, h, 0], t, s);
      }
      if (r0 === 0) this.triangle(q, s, t);
    }
    return this;
  }

  /** A gabled roof on y = 0, ridge along z. */
  roof(w, h, d, overhang = 0.4) {
    const x = w / 2 + overhang, z = d / 2 + overhang;
    const l = [[-x, 0, -z], [-x, 0, z]], r = [[x, 0, -z], [x, 0, z]], t = [[0, h, -z], [0, h, z]];
    this.quad(l[0], l[1], t[1], t[0]);
    this.quad(r[1], r[0], t[0], t[1]);
    this.triangle(r[0], l[0], t[0]);
    this.triangle(l[1], r[1], t[1]);
    this.quad(l[1], l[0], r[0], r[1]);
    return this;
  }

  /** A lumpy ball centred on the origin. `random` roughens it; darker below so foliage reads as a volume. */
  blob(r, { detail = 1, squash = 1, rough = 0, random = Math.random, shade = 0.4 } = {}) {
    const g = (1 + Math.sqrt(5)) / 2;
    const base = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
    let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
      .map((f) => f.map((i) => base[i]));
    for (let n = 0; n < detail; n += 1) {
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      faces = faces.flatMap(([a, b, c]) => {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
      });
    }
    const bumps = new Map();
    const place = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]);
      const key = v.map((n) => Math.round((n / l) * 500)).join();
      if (!bumps.has(key)) bumps.set(key, 1 + (random() - 0.5) * 2 * rough);
      const s = (r / l) * bumps.get(key);
      return [v[0] * s, v[1] * s * squash, v[2] * s];
    };
    for (const face of faces) {
      const p = face.map(place);
      this.triangle(p[0], p[1], p[2], p.map((v) => 1 - shade + shade * (0.5 + 0.5 * (v[1] / (r * squash))) * 1.3));
    }
    return this;
  }

  /** A tapering limb between two points in the current frame. */
  limb(from, to, r0, r1, sides = 6) {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const length = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.acos(Math.max(-1, Math.min(1, dy / length)));
    return this.at(from[0], from[1], from[2], { yaw, pitch }, (b) => b.column(r0, r1, length, sides));
  }

  build() {
    const data = new Float32Array(this.out);
    let radius = 0;
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < data.length; i += 10) {
      for (let k = 0; k < 3; k += 1) {
        low[k] = Math.min(low[k], data[i + k]);
        high[k] = Math.max(high[k], data[i + k]);
      }
    }
    const centre = low.map((v, k) => (v + high[k]) / 2);
    for (let i = 0; i < data.length; i += 10) radius = Math.max(radius, Math.hypot(data[i] - centre[0], data[i + 1] - centre[1], data[i + 2] - centre[2]));
    return { data, count: data.length / 10, radius, centre };
  }
}
