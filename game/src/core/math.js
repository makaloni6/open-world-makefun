// Scalars, angles and the few 4x4 matrix operations the game needs. Matrices are column-major.
export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent easing toward a target; `rate` is roughly how many times a second it closes the gap. */
export const ease = (from, to, rate, dt) => lerp(from, to, 1 - Math.exp(-rate * dt));
export const angleDelta = (from, to) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const easeAngle = (from, to, rate, dt) => from + angleDelta(from, to) * (1 - Math.exp(-rate * dt));

export function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    }
  }
  return o;
}

export function identity() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

/** Translate, then turn by yaw (about y), pitch (about x, positive is nose down) and roll (about z), then scale. */
export function compose(x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return new Float32Array([
    (cy * cr + sy * sp * sr) * scale, cp * sr * scale, (-sy * cr + cy * sp * sr) * scale, 0,
    (-cy * sr + sy * sp * cr) * scale, cp * cr * scale, (sy * sr + cy * sp * cr) * scale, 0,
    sy * cp * scale, -sp * scale, cy * cp * scale, 0,
    x, y, z, 1,
  ]);
}

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ]);
}

export function orthographic(half, near, far) {
  return new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}

export function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = normalize3(cross3(up, z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
  ]);
}

export function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
    m[3] * x + m[7] * y + m[11] * z + m[15],
  ];
}

/** The six clip planes of a view-projection matrix, each as [a, b, c, d] with a unit normal. */
export function frustumPlanes(m) {
  const row = (i) => [m[i], m[i + 4], m[i + 8], m[i + 12]];
  const w = row(3);
  const planes = [];
  for (let i = 0; i < 3; i += 1) {
    const r = row(i);
    for (const sign of [1, -1]) {
      const p = w.map((v, k) => v + sign * r[k]);
      const l = Math.hypot(p[0], p[1], p[2]) || 1;
      planes.push(p.map((v) => v / l));
    }
  }
  return planes;
}

export function sphereVisible(planes, x, y, z, radius) {
  for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -radius) return false;
  return true;
}
