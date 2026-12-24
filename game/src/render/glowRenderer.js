// Things made of light: lamp halos, beacon beams, flames and sparks, and the ember trail that marks the route.
import { ATMOSPHERE_GLSL, bindAtmosphere } from './atmosphere.js';
import { createProgram } from './gl.js';

export const GLOW = { HALO: 0, BEAM: 1, FLAME: 2, RING: 3 };
const MAX_GLOWS = 700;

const GLOW_VERTEX = `${ATMOSPHERE_GLSL}
layout(location = 0) in vec4 aPlace;   // centre, width
layout(location = 1) in vec4 aColour;  // colour, strength
layout(location = 2) in vec2 aShape;   // height, kind
uniform vec3 uRight;
uniform vec3 uUpward;
out vec2 vUv;
out vec4 vColour;
flat out int vKind;
void main() {
  vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vKind = int(aShape.y + 0.5);
  vec3 up = vKind == 0 ? uUpward : vec3(0.0, 1.0, 0.0);
  vec3 side = uRight;
  if (vKind == 3) { side = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, 1.0); }
  vec3 p = aPlace.xyz + side * vUv.x * aPlace.w + up * vUv.y * aShape.x;
  if (vKind == 0) p += normalize(uEye - aPlace.xyz) * min(aPlace.w * 0.4, 1.5);
  vColour = aColour;
  gl_Position = uViewProjection * vec4(p, 1.0);
}`;

const GLOW_FRAGMENT = `
uniform float uTime;
in vec2 vUv;
in vec4 vColour;
flat in int vKind;
out vec4 outColour;
void main() {
  float a = 0.0;
  if (vKind == 0) {
    float d = length(vUv);
    a = pow(max(1.0 - d, 0.0), 2.6) + smoothstep(0.22, 0.0, d) * 0.9;
  } else if (vKind == 1) {
    float core = exp(-vUv.x * vUv.x * 9.0) - exp(-9.0);
    float rise = vUv.y * 0.5 + 0.5;
    a = max(core, 0.0) * pow(1.0 - rise, 1.3) * smoothstep(0.0, 0.015, rise);
  } else if (vKind == 2) {
    float y = vUv.y * 0.5 + 0.5;
    float sway = sin(y * 6.0 - uTime * 9.0) * 0.16 * y;
    float wide = (1.0 - y) * smoothstep(-0.05, 0.28, y) * 1.25;
    a = smoothstep(wide, wide * 0.25, abs(vUv.x + sway)) * smoothstep(1.0, 0.7, y);
  } else {
    float d = length(vUv);
    a = smoothstep(0.80, 0.93, d) * smoothstep(1.0, 0.95, d) + smoothstep(1.0, 0.0, d) * 0.12;
  }
  outColour = vec4(vColour.rgb * vColour.a * a, 1.0);
}`;

const TRAIL_VERTEX = `${ATMOSPHERE_GLSL}
layout(location = 0) in vec4 aPoint;  // position, distance along
layout(location = 1) in float aSide;
out float vAlong;
out float vSide;
out vec3 vPosition;
void main() {
  vAlong = aPoint.w;
  vSide = aSide;
  vPosition = aPoint.xyz;
  gl_Position = uViewProjection * vec4(aPoint.xyz, 1.0);
}`;

const TRAIL_FRAGMENT = `${ATMOSPHERE_GLSL}
in float vAlong;
in float vSide;
in vec3 vPosition;
out vec4 outColour;
void main() {
  float chevron = fract((vAlong + abs(vSide) * 1.1 - uTime * 3.0) / 4.2);
  float mark = smoothstep(0.02, 0.10, chevron) * smoothstep(0.46, 0.38, chevron);
  float edge = smoothstep(1.0, 0.82, abs(vSide));
  float fade = smoothstep(1.5, 7.0, vAlong) * smoothstep(210.0, 120.0, distance(vPosition, uEye));
  float strength = (mark * 0.95 + 0.16) * edge * fade;
  outColour = vec4(mix(vec3(2.3, 0.62, 0.05), vec3(3.4, 1.35, 0.16), mark), strength);
}`;

export class GlowRenderer {
  constructor(gl) {
    this.gl = gl;
    this.glows = createProgram(gl, 'glow', GLOW_VERTEX, GLOW_FRAGMENT);
    this.trail = createProgram(gl, 'ember trail', TRAIL_VERTEX, TRAIL_FRAGMENT);
    this.data = new Float32Array(MAX_GLOWS * 10);
    this.count = 0;
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (const [slot, size, offset] of [[0, 4, 0], [1, 4, 16], [2, 2, 32]]) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 40, offset);
      gl.vertexAttribDivisor(slot, 1);
    }
    this.trailBuffer = gl.createBuffer();
    this.trailVao = gl.createVertexArray();
    this.trailCount = 0;
    gl.bindVertexArray(this.trailVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.trailBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.bindVertexArray(null);
  }

  clear() { this.count = 0; }

  add(kind, x, y, z, width, height, colour, strength) {
    if (this.count >= MAX_GLOWS || strength <= 0.003) return;
    this.data.set([x, y, z, width, colour[0], colour[1], colour[2], strength, height, kind], this.count * 10);
    this.count += 1;
  }

  /** Lay the ember trail along `points` ([x, y, z] each), `half` metres to either side. */
  setTrail(points, half = 0.85) {
    const out = [];
    let along = 0;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
      if (i > 0) along += Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]);
      const [x, y, z] = points[i];
      const sx = (dz / l) * half, sz = (-dx / l) * half;
      out.push(x - sx, y, z - sz, along, -1, x + sx, y, z + sz, along, 1);
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.trailBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
    this.trailCount = points.length * 2;
  }

  draw(frame) {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (this.trailCount > 3) {
      gl.useProgram(this.trail.program);
      bindAtmosphere(gl, this.trail.at, frame);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-3, -6);
      gl.bindVertexArray(this.trailVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.trailCount);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (this.count > 0) {
      const { program, at } = this.glows;
      gl.useProgram(program);
      bindAtmosphere(gl, at, frame);
      gl.uniform3fv(at.uRight, frame.right);
      gl.uniform3fv(at.uUpward, frame.up);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * 10));
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
