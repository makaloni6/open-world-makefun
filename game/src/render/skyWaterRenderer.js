// The sky dome with its drifting clouds, and the sea, lake and rivers beneath it.
import { ATMOSPHERE_GLSL, bindAtmosphere } from './atmosphere.js';
import { createProgram } from './gl.js';
import { HEIGHT_GLSL } from './grassRenderer.js';
import { WORLD_HALF } from '../world/atlas.js';

const SKY_VERTEX = `
out vec2 vScreen;
void main() {
  vScreen = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(vScreen, 0.99999, 1.0);
}`;

const SKY_FRAGMENT = `${ATMOSPHERE_GLSL}
uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUpward;
in vec2 vScreen;
out vec4 outColour;
float billow(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) { sum += softNoise(p) * amp; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; amp *= 0.5; }
  return sum;
}
void main() {
  vec3 d = normalize(uForward + uRight * vScreen.x + uUpward * vScreen.y);
  vec3 colour = skyBase(d);
  if (d.y > 0.0) {
    vec2 plane = d.xz / (d.y + 0.16);
    vec2 drift = vec2(uTime * 0.006, uTime * 0.002);
    float body = billow(plane * 1.35 + drift);
    float cover = smoothstep(mix(0.40, 0.50, uDawn), 0.68, body) * smoothstep(0.015, 0.16, d.y);
    float toward = billow(plane * 1.35 + drift + uSun.xz * 0.16);
    float shade = clamp(0.62 + (body - toward) * 3.2, 0.0, 1.0);
    vec3 under = mix(vec3(0.46, 0.45, 0.58), vec3(0.66, 0.62, 0.74), uDawn);
    vec3 top = mix(vec3(0.92, 0.84, 0.84), vec3(1.55, 1.32, 1.10), uDawn);
    colour = mix(colour, mix(under, top, shade), cover * 0.86);
  }
  float s = max(dot(d, uSun), 0.0);
  colour += vec3(3.0, 2.2, 1.3) * smoothstep(0.9993, 0.9997, s);
  outColour = vec4(colour, 1.0);
}`;

const WATER_VERTEX = `${ATMOSPHERE_GLSL}
out vec3 vPosition;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vPosition = vec3(corner.x * 5200.0, 0.0, corner.y * 5200.0);
  gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`;

const WATER_FRAGMENT = `${ATMOSPHERE_GLSL}${HEIGHT_GLSL}
in vec3 vPosition;
out vec4 outColour;
float swell(vec2 p) {
  return softNoise(p * 0.21 + uTime * vec2(0.22, 0.13)) * 0.6 + softNoise(p * 0.55 - uTime * vec2(0.18, 0.34)) * 0.3 + softNoise(p * 1.5 + uTime * vec2(0.5, -0.3)) * 0.12;
}
void main() {
  vec2 p = vPosition.xz;
  vec3 ray = vPosition - uEye;
  float away = length(ray);
  vec3 view = ray / away;
  float calm = 1.0 / (1.0 + away * 0.012);
  float e = 0.25 + away * 0.004;
  float h = swell(p);
  vec3 n = normalize(vec3((h - swell(p + vec2(e, 0.0))) / e * 0.55 * calm, 1.0, (h - swell(p + vec2(0.0, e))) / e * 0.55 * calm));
  float inside = step(max(abs(p.x), abs(p.y)), ${(WORLD_HALF - 2).toFixed(1)});
  float depth = mix(24.0, -groundHeight(p), inside);
  vec3 shallow = vec3(0.10, 0.56, 0.52), deep = vec3(0.015, 0.16, 0.28);
  vec3 body = mix(shallow, deep, smoothstep(0.0, 9.0, depth)) * mix(0.75, 1.15, uDawn);
  float lit = restored(p);
  body = mix(vec3(dot(body, vec3(0.3, 0.55, 0.15))) * vec3(0.80, 0.92, 1.08), body * 1.25, 0.25 + 0.75 * lit);
  body *= 0.75 + 0.25 * sunlight(vPosition, n);
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(-view, n), 0.0), 4.0);
  vec3 bounce = reflect(view, n);
  bounce.y = abs(bounce.y) + 0.02;
  bounce = normalize(bounce);
  vec3 colour = mix(body, skyBase(bounce), fresnel * 0.78);
  float glint = pow(max(dot(bounce, uSun), 0.0), 220.0);
  colour += vec3(3.2, 2.3, 1.4) * glint;
  float sparkle = smoothstep(0.80, 0.95, softNoise(p * 1.1 + uTime * 0.7) * softNoise(p * 1.9 - uTime * 0.5) * 1.9);
  colour += vec3(1.0, 0.9, 0.75) * sparkle * 0.10 * calm;
  float lap = sin(depth * 5.5 - uTime * 1.6 + softNoise(p * 0.35) * 5.0) * 0.5 + 0.5;
  float foam = smoothstep(1.15, 0.05, depth) * smoothstep(0.35, 0.8, lap * 0.6 + softNoise(p * 1.6 + uTime * 0.2) * 0.6);
  foam = max(foam, smoothstep(0.22, 0.0, depth) * 0.85);
  colour = mix(colour, vec3(1.05, 1.02, 0.98), foam * 0.85);
  float alpha = clamp(smoothstep(-0.05, 2.6, depth) * 0.55 + 0.42 + fresnel * 0.4 + foam, 0.0, 0.98);
  outColour = vec4(intoTheAir(colour, vPosition, 0.0, 0.0), alpha);
}`;

export class SkyWaterRenderer {
  constructor(gl) {
    this.gl = gl;
    this.sky = createProgram(gl, 'sky', SKY_VERTEX, SKY_FRAGMENT);
    this.water = createProgram(gl, 'water', WATER_VERTEX, WATER_FRAGMENT);
    this.vao = gl.createVertexArray();
  }

  drawSky(frame) {
    const gl = this.gl;
    const { program, at } = this.sky;
    gl.useProgram(program);
    bindAtmosphere(gl, at, frame);
    const tall = Math.tan(frame.fov / 2), wide = tall * frame.aspect;
    gl.uniform3fv(at.uForward, frame.forward);
    gl.uniform3fv(at.uRight, frame.right.map((v) => v * wide));
    gl.uniform3fv(at.uUpward, frame.up.map((v) => v * tall));
    gl.bindVertexArray(this.vao);
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
  }

  drawWater(frame, heights) {
    const gl = this.gl;
    const { program, at } = this.water;
    gl.useProgram(program);
    bindAtmosphere(gl, at, frame);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, heights);
    gl.uniform1i(at.uHeights, 1);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }
}
