// Seeded randomness and smooth value noise: the island is the same every time it is built.
export function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lattice(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise in 0..1. */
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz), b = lattice(ix + 1, iz);
  const c = lattice(ix, iz + 1), d = lattice(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Several octaves of noise2, still in 0..1. */
export function fractal(x, z, octaves) {
  let sum = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise2(x, z) * amp;
    total += amp;
    amp *= 0.5;
    const nx = x * 1.62 + z * 1.18 + 17.3;
    z = z * 1.62 - x * 1.18 - 9.1;
    x = nx;
  }
  return sum / total;
}

/** Sharp-crested noise for mountains, in 0..1. */
export function ridged(x, z, octaves) {
  let sum = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octaves; i += 1) {
    const n = 1 - Math.abs(noise2(x, z) * 2 - 1);
    sum += n * n * amp;
    total += amp;
    amp *= 0.5;
    const nx = x * 1.7 + z * 1.05 + 5.7;
    z = z * 1.7 - x * 1.05 + 31.4;
    x = nx;
  }
  return sum / total;
}
