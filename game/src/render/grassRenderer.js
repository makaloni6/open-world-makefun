// A carpet of grass and flowers that follows the camera, grown in the vertex shader from the island painting.
import { ATMOSPHERE_GLSL, bindAtmosphere } from './atmosphere.js';
import { createProgram } from './gl.js';
import { GRID_SIZE, GRID_STEP } from '../world/terrain.js';
import { WORLD_HALF } from '../world/atlas.js';

const SIDE = 236;
const SIDE_WHEN_SLOW = 150;
const SPACING = 0.4;

/** Bilinear height lookup, shared with the water shader. */
export const HEIGHT_GLSL = `
uniform sampler2D uHeights;
float groundHeight(vec2 p) {
  vec2 g = clamp((p + ${WORLD_HALF.toFixed(1)}) / ${GRID_STEP.toFixed(1)}, vec2(0.0), vec2(${(GRID_SIZE - 1.01).toFixed(2)}));
  ivec2 i = ivec2(g);
  vec2 f = fract(g);
  float a = texelFetch(uHeights, i, 0).r, b = texelFetch(uHeights, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeights, i + ivec2(0, 1), 0).r, d = texelFetch(uHeights, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`;

const VERTEX = `${ATMOSPHERE_GLSL}${HEIGHT_GLSL}
uniform sampler2D uPainting;
uniform vec2 uCorner;
uniform int uSide;
uniform vec3 uFeet;
out vec3 vPosition;
out vec3 vColour;
out float vTip;
const vec2 BLADE[9] = vec2[9](vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(0.2, 1.0), vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(-0.6, 0.8), vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(0.9, 0.7));
void main() {
  vec2 cell = uCorner + vec2(gl_InstanceID % uSide, gl_InstanceID / uSide);
  float r1 = hash21(cell * 0.137 + 3.1), r2 = hash21(cell * 0.211 + 7.7), r3 = hash21(cell * 0.173 + 1.3);
  vec2 root = (cell + vec2(r1, r2)) * ${SPACING.toFixed(2)};
  vec4 paint = textureLod(uPainting, root / ${(WORLD_HALF * 2).toFixed(1)} + 0.5, 0.0);
  float away = distance(root, uEye.xz);
  float grow = smoothstep(float(uSide) * ${(SPACING * 0.5).toFixed(3)}, float(uSide) * ${(SPACING * 0.34).toFixed(3)}, away) * smoothstep(0.25, 0.65, paint.a + r3 * 0.25) * smoothstep(1.2, 3.5, away);
  if (grow < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int k = gl_VertexID % 9;
  vec2 b = BLADE[k];
  float turn = r1 * 6.283 + float(k / 3) * 2.1;
  float tall = (0.2 + 0.26 * r2 * r2 + 0.3 * softNoise(root * 0.15)) * grow;
  // One tuft in thirty holds up a flower: the blade turned over, so it is broad at the top.
  bool flower = r3 > 0.968 && k < 3;
  if (flower) { b.y = 1.0 - b.y * 0.2; tall = 0.46 * grow; }
  vec2 along = vec2(cos(turn), sin(turn));
  float wind = sin(uTime * 1.7 + root.x * 0.22 + root.y * 0.17) * 0.5 + sin(uTime * 3.1 + root.x * 0.7) * 0.2 + 0.35;
  vec2 lean = vec2(0.8, -0.45) * wind * 0.28 + along * (r2 - 0.5) * 0.4;
  vec2 fromFeet = root - uFeet.xz;
  lean += normalize(fromFeet + 0.001) * smoothstep(1.3, 0.2, length(fromFeet)) * 1.3;
  root += vec2(cos(turn), sin(turn)) * 0.13;
  vec3 p = vec3(root.x, groundHeight(root) - 0.04, root.y);
  p.xz += along * b.x * (flower ? 0.055 : 0.04) * (1.0 - b.y * 0.2) + lean * b.y * tall;
  p.y += b.y * tall;
  vPosition = p;
  vTip = b.y;
  vColour = mix(paint.rgb * 0.75, paint.rgb * vec3(1.32, 1.30, 1.05), b.y) * (0.85 + 0.3 * r1);
  if (flower) vColour = r2 < 0.33 ? vec3(0.95, 0.9, 0.8) : r2 < 0.66 ? vec3(0.95, 0.55, 0.08) : vec3(0.62, 0.22, 0.72);
  gl_Position = uViewProjection * vec4(p, 1.0);
}`;

const FRAGMENT = `${ATMOSPHERE_GLSL}
in vec3 vPosition;
in vec3 vColour;
in float vTip;
out vec4 outColour;
void main() {
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 colour = daylight(vColour, n, sunlight(vPosition, n), 0.25);
  outColour = vec4(intoTheAir(colour, vPosition, 0.0, 0.0), 1.0);
}`;

export class GrassRenderer {
  constructor(gl) {
    this.gl = gl;
    this.shader = createProgram(gl, 'grass', VERTEX, FRAGMENT);
    this.vao = gl.createVertexArray();
  }

  draw(frame, painting, heights) {
    const gl = this.gl;
    const { program, at } = this.shader;
    gl.useProgram(program);
    bindAtmosphere(gl, at, frame);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, painting);
    gl.uniform1i(at.uPainting, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, heights);
    gl.uniform1i(at.uHeights, 1);
    const side = frame.quality < 0.8 ? SIDE_WHEN_SLOW : SIDE;
    gl.uniform1i(at.uSide, side);
    // Centre the patch ahead of the camera, where it is seen.
    const x = frame.eye[0] + frame.forward[0] * side * SPACING * 0.3;
    const z = frame.eye[2] + frame.forward[2] * side * SPACING * 0.3;
    gl.uniform2f(at.uCorner, Math.floor(x / SPACING) - side / 2, Math.floor(z / SPACING) - side / 2);
    gl.uniform3fv(at.uFeet, frame.feet);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, side * side);
  }
}
