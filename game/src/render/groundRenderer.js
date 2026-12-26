// Draws the land in 64 m tiles, coarser with distance, coloured by the island painting plus close-up detail.
import { ATMOSPHERE_GLSL, bindAtmosphere } from './atmosphere.js';
import { createProgram } from './gl.js';
import { sphereVisible } from '../core/math.js';
import { GRID_SIZE, GRID_STEP } from '../world/terrain.js';
import { PAVED, WORLD_HALF } from '../world/atlas.js';

const TILE = 32;
const TILES = (GRID_SIZE - 1) / TILE;
const SKIRT_DROP = 5;
const VERTEX_BYTES = 16;

const VERTEX = `${ATMOSPHERE_GLSL}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec4 aNormal;
out vec3 vPosition;
out vec3 vNormal;
void main() {
  vPosition = aPosition;
  vNormal = aNormal.xyz;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

const FRAGMENT = `${ATMOSPHERE_GLSL}
uniform sampler2D uPainting;
// How much of a spot is town paving: the squares, and the bare streets that leave them.
float pavedAt(vec2 p, float grass) {
  float most = 0.0;
  float ragged = (softNoise(p * 0.9) - 0.5) * 2.0;
${PAVED.map((t) => `  { float d = distance(p, vec2(${t.x.toFixed(1)}, ${t.z.toFixed(1)})) + ragged;
    most = max(most, max(smoothstep(${(t.square + 0.6).toFixed(1)}, ${(t.square - 0.4).toFixed(1)}, d), smoothstep(${t.streets.toFixed(1)}, ${(t.streets - 6).toFixed(1)}, d) * smoothstep(0.22, 0.06, grass))); }`).join(' ')}
  return most;
}
// Rounded cobbles: how high the stone stands here, a random number for it, and which way its crown leans.
vec4 cobble(vec2 p) {
  vec2 q = p * vec2(2.1, 2.5);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 cell = floor(q), f = fract(q), best = vec2(0.0);
  float first = 9.0, second = 9.0, each = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j);
    vec2 at = g + 0.5 + (vec2(hash21(cell + g), hash21(cell + g + 31.0)) - 0.5) * 0.42 - f;
    float d = dot(at, at);
    if (d < first) { second = first; first = d; best = at; each = hash21(cell + g + 7.0); } else second = min(second, d);
  }
  return vec4(smoothstep(0.03, 0.22, sqrt(second) - sqrt(first)), each, best);
}
in vec3 vPosition;
in vec3 vNormal;
out vec4 outColour;
void main() {
  vec3 n = normalize(vNormal);
  vec4 paint = texture(uPainting, vPosition.xz / ${(WORLD_HALF * 2).toFixed(1)} + 0.5);
  vec3 albedo = paint.rgb;
  float away = distance(vPosition, uEye);
  float close = smoothstep(150.0, 20.0, away);
  float grain = softNoise(vPosition.xz * 1.7) * 0.6 + softNoise(vPosition.xz * 6.0) * 0.4;
  albedo *= mix(1.0, 0.78 + 0.44 * grain, close * 0.8);
  float steep = 1.0 - n.y;
  float strata = softNoise(vec2(vPosition.y * 0.9 + softNoise(vPosition.xz * 0.08) * 3.0, 3.7));
  albedo *= mix(1.0, 0.72 + 0.56 * strata, smoothstep(0.16, 0.42, steep));
  albedo = mix(albedo, albedo * vec3(0.62, 0.60, 0.56), smoothstep(0.75, 0.05, vPosition.y));
  // Lean the normal by the grain so close ground catches light unevenly.
  float e = 0.35;
  vec2 lean = vec2(softNoise((vPosition.xz + vec2(e, 0)) * 1.7) - softNoise((vPosition.xz - vec2(e, 0)) * 1.7), softNoise((vPosition.xz + vec2(0, e)) * 1.7) - softNoise((vPosition.xz - vec2(0, e)) * 1.7));
  n = normalize(n - vec3(lean.x, 0.0, lean.y) * 0.35 * close);
  float sun = sunlight(vPosition, n);
  float gloss = 0.0;
  if (n.y > 0.75) {
    float laid = pavedAt(vPosition.xz, paint.a);
    if (laid > 0.01) {
      float see = laid * smoothstep(75.0, 22.0, away);
      vec4 stone = cobble(vPosition.xz);
      vec3 hue = mix(vec3(0.44, 0.38, 0.32), vec3(0.50, 0.47, 0.46), stone.y) * (0.66 + 0.5 * fract(stone.y * 7.0));
      albedo = mix(albedo, mix(vec3(0.17, 0.14, 0.11), hue, stone.x) * (0.8 + 0.4 * softNoise(vPosition.xz * 0.35)), see);
      n = normalize(n - vec3(stone.z, 0.0, stone.w) * 0.55 * see);
      gloss = see * stone.x;
    }
  }
  vec3 colour = daylight(albedo, n, sun, 0.12);
  if (gloss > 0.0) {
    vec3 view = normalize(uEye - vPosition);
    colour += gloss * (vec3(1.0, 0.84, 0.62) * pow(max(dot(n, normalize(view + uSun)), 0.0), 34.0) * 0.6 * sun + skyBase(reflect(-view, n)) * 0.16 * pow(1.0 - max(dot(n, view), 0.0), 3.0));
  }
  outColour = vec4(intoTheAir(colour, vPosition, 0.0, 0.0), 1.0);
}`;

const SHADOW_VERTEX = `
uniform mat4 uViewProjection;
layout(location = 0) in vec3 aPosition;
void main() { gl_Position = uViewProjection * vec4(aPosition, 1.0); }`;

export class GroundRenderer {
  constructor(gl, terrain) {
    this.gl = gl;
    this.shader = createProgram(gl, 'ground', VERTEX, FRAGMENT);
    this.shadowShader = createProgram(gl, 'ground shadow', SHADOW_VERTEX, 'void main() {}');
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.buildVertices(terrain), gl.STATIC_DRAW);
    this.levels = [1, 2, 4, 8].map((stride) => this.buildPattern(stride));
    this.tiles = this.measureTiles(terrain);
    this.vao = gl.createVertexArray();
  }

  /** Two layers of the same grid: the ground, then a copy dropped a little that skirts hide seams with. */
  buildVertices(terrain) {
    const cells = GRID_SIZE * GRID_SIZE;
    const bytes = new ArrayBuffer(cells * 2 * VERTEX_BYTES);
    const floats = new Float32Array(bytes);
    const normals = new Int8Array(bytes);
    for (let gz = 0; gz < GRID_SIZE; gz += 1) {
      for (let gx = 0; gx < GRID_SIZE; gx += 1) {
        const x = gx * GRID_STEP - WORLD_HALF, z = gz * GRID_STEP - WORLD_HALF;
        const k = gz * GRID_SIZE + gx;
        const n = terrain.normalAt(x, z, GRID_STEP);
        for (let layer = 0; layer < 2; layer += 1) {
          const v = (k + layer * cells) * 4;
          floats[v] = x;
          floats[v + 1] = terrain.heights[k] - layer * SKIRT_DROP;
          floats[v + 2] = z;
          for (let c = 0; c < 3; c += 1) normals[v * 4 + 12 + c] = n[c] * 127;
        }
      }
    }
    return bytes;
  }

  buildPattern(stride) {
    const gl = this.gl;
    const cells = GRID_SIZE * GRID_SIZE;
    const id = (i, j) => j * GRID_SIZE + i;
    const out = [];
    for (let j = 0; j < TILE; j += stride) {
      for (let i = 0; i < TILE; i += stride) {
        out.push(id(i, j), id(i, j + stride), id(i + stride, j), id(i + stride, j), id(i, j + stride), id(i + stride, j + stride));
      }
    }
    const skirt = (a, b) => out.push(a, b, a + cells, b, b + cells, a + cells);
    for (let i = 0; i < TILE; i += stride) {
      skirt(id(i, 0), id(i + stride, 0));
      skirt(id(i + stride, TILE), id(i, TILE));
      skirt(id(0, i + stride), id(0, i));
      skirt(id(TILE, i), id(TILE, i + stride));
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(out), gl.STATIC_DRAW);
    return { buffer, count: out.length };
  }

  measureTiles(terrain) {
    const tiles = [];
    for (let tz = 0; tz < TILES; tz += 1) {
      for (let tx = 0; tx < TILES; tx += 1) {
        let low = Infinity, high = -Infinity;
        for (let j = 0; j <= TILE; j += 2) {
          for (let i = 0; i <= TILE; i += 2) {
            const h = terrain.heights[(tz * TILE + j) * GRID_SIZE + tx * TILE + i];
            low = Math.min(low, h);
            high = Math.max(high, h);
          }
        }
        if (high < -14) continue;
        const half = (TILE * GRID_STEP) / 2;
        tiles.push({
          offset: (tz * TILE * GRID_SIZE + tx * TILE) * VERTEX_BYTES,
          x: tx * TILE * GRID_STEP - WORLD_HALF + half, y: (low + high) / 2, z: tz * TILE * GRID_STEP - WORLD_HALF + half,
          radius: Math.hypot(half, half, (high - low) / 2),
        });
      }
    }
    return tiles;
  }

  drawTiles(planes, eye, reach) {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    for (const tile of this.tiles) {
      const away = Math.hypot(tile.x - eye[0], tile.z - eye[2]);
      if (away > reach || !sphereVisible(planes, tile.x, tile.y, tile.z, tile.radius)) continue;
      const level = this.levels[away < 190 ? 0 : away < 420 ? 1 : away < 900 ? 2 : 3];
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_BYTES, tile.offset);
      gl.vertexAttribPointer(1, 4, gl.BYTE, true, VERTEX_BYTES, tile.offset + 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, level.buffer);
      gl.drawElements(gl.TRIANGLES, level.count, gl.UNSIGNED_INT, 0);
    }
  }

  draw(frame, painting) {
    const gl = this.gl;
    gl.useProgram(this.shader.program);
    bindAtmosphere(gl, this.shader.at, frame);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, painting);
    gl.uniform1i(this.shader.at.uPainting, 0);
    this.drawTiles(frame.planes, frame.eye, Infinity);
  }

  drawShadow(frame) {
    const gl = this.gl;
    gl.useProgram(this.shadowShader.program);
    gl.uniformMatrix4fv(this.shadowShader.at.uViewProjection, false, frame.shadowMatrix);
    this.drawTiles(frame.shadowPlanes, frame.eye, 320);
  }
}
