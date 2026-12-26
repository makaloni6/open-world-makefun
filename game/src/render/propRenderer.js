// Draws every modelled thing: single models (buildings, people, vehicles) and scattered crowds of trees and rocks.
import { ATMOSPHERE_GLSL, bindAtmosphere } from './atmosphere.js';
import { createProgram, uploadMesh } from './gl.js';
import { SURFACE_GLSL } from './surfaces.js';
import { identity, sphereVisible, transformPoint } from '../core/math.js';

const CELL = 100;
const INSTANCE_BYTES = 32;

const PLACE_GLSL = `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColour;
layout(location = 3) in vec4 aPlace;
layout(location = 4) in vec4 aTurn;
uniform mat4 uModel;
vec3 turned(vec3 v, float yaw) {
  float c = cos(yaw), s = sin(yaw);
  return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}
vec3 placed(float time) {
  vec3 p = turned(aPosition * aPlace.w, aTurn.x) + aPlace.xyz;
  float bend = aTurn.z * aPosition.y * aPosition.y * 0.0011 * aPlace.w;
  p.x += sin(time * 1.3 + aPlace.x * 0.13 + aPosition.y * 0.25) * bend;
  p.z += cos(time * 1.1 + aPlace.z * 0.11) * bend * 0.7;
  return (uModel * vec4(p, 1.0)).xyz;
}`;

const VERTEX = `${ATMOSPHERE_GLSL}${PLACE_GLSL}
out vec3 vPosition;
out vec3 vNormal;
out vec4 vColour;
out float vSoft;
out vec3 vAcross;
out vec2 vFace;
flat out int vKind;
void main() {
  vPosition = placed(uTime);
  vNormal = mat3(uModel) * turned(aNormal, aTurn.x);
  // Metres across and up the face this corner belongs to, so every wall and roof carries its own pattern square to it.
  vec3 across = abs(aNormal.y) > 0.985 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(aNormal.z, 0.0, -aNormal.x));
  vFace = vec2(dot(aPosition, across), dot(aPosition, cross(aNormal, across))) * aPlace.w;
  vAcross = mat3(uModel) * turned(across, aTurn.x);
  vKind = int(aColour.a * 0.5 + 0.001);
  float glow = aColour.a - float(vKind) * 2.0;
  float vary = aTurn.y;
  vColour = vec4(aColour.rgb * (1.0 + vec3(vary * 0.9, vary * 0.35, -vary * 0.4)), glow);
  vSoft = step(0.01, aTurn.z);
  gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`;

const FRAGMENT = `${ATMOSPHERE_GLSL}${SURFACE_GLSL}
in vec3 vPosition;
in vec3 vNormal;
in vec4 vColour;
in float vSoft;
in vec3 vAcross;
in vec2 vFace;
flat in int vKind;
uniform float uVivid;
out vec4 outColour;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  float sun = sunlight(vPosition, n);
  float grain = max(length(dFdx(vFace)), length(dFdy(vFace)));
  Finish made = finishAt(vKind, vColour.rgb, vFace, vPosition, grain);
  vec3 across = normalize(vAcross);
  n = normalize(n + across * made.lean.x + cross(n, across) * made.lean.y);
  vec3 colour = daylight(made.colour, n, sun, mix(0.15, 0.55, vSoft));
  vec3 view = normalize(uEye - vPosition);
  colour += made.colour * pow(1.0 - max(dot(n, view), 0.0), 3.0) * 0.35 * mix(0.4, 1.0, sun) * (1.0 - made.metal);
  colour = lustre(colour, made, n, view, sun);
  colour = mix(colour, made.colour * 3.4, vColour.a);
  outColour = vec4(intoTheAir(colour, vPosition, vColour.a, uVivid), 1.0);
}`;

const SHADOW_VERTEX = `uniform mat4 uViewProjection;
uniform float uTime;
${PLACE_GLSL}
void main() { gl_Position = uViewProjection * vec4(placed(uTime), 1.0); }`;

export class PropRenderer {
  constructor(gl) {
    this.gl = gl;
    this.shader = createProgram(gl, 'props', VERTEX, FRAGMENT);
    this.shadowShader = createProgram(gl, 'props shadow', SHADOW_VERTEX, 'void main() {}');
    this.crowds = [];
    this.still = identity();
  }

  upload(model) { return uploadMesh(this.gl, model); }

  /** Register a scattered crowd: `items` are [x, y, z, scale, yaw, tint, sway]. */
  addCrowd({ near, far, items, reach, swapAt = 150 }) {
    if (items.length === 0) return;
    const gl = this.gl;
    const cells = new Map();
    for (const item of items) {
      const key = `${Math.floor(item[0] / CELL)},${Math.floor(item[2] / CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(item);
    }
    const data = new Float32Array(items.length * 8);
    const buckets = [];
    let n = 0;
    for (const group of cells.values()) {
      const start = n;
      let x = 0, y = 0, z = 0, tall = 0;
      for (const item of group) {
        data.set([item[0], item[1], item[2], item[3], item[4], item[5], item[6], 0], n * 8);
        x += item[0]; y += item[1]; z += item[2];
        tall = Math.max(tall, item[3]);
        n += 1;
      }
      x /= group.length; y /= group.length; z /= group.length;
      const radius = Math.max(...group.map((i) => Math.hypot(i[0] - x, i[1] - y, i[2] - z))) + near.radius * 2 * tall;
      buckets.push({ offset: start * INSTANCE_BYTES, count: group.length, x, y, z, radius });
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.crowds.push({ near: this.upload(near), far: this.upload(far ?? near), buffer, buckets, reach, swapAt });
  }

  drawCrowds(planes, eye, limit) {
    const gl = this.gl;
    for (const crowd of this.crowds) {
      let bound = null;
      for (const b of crowd.buckets) {
        const away = Math.hypot(b.x - eye[0], b.z - eye[2]);
        if (away - b.radius > Math.min(limit, crowd.reach) || !sphereVisible(planes, b.x, b.y, b.z, b.radius)) continue;
        const mesh = away < crowd.swapAt ? crowd.near : crowd.far;
        if (bound !== mesh) {
          gl.bindVertexArray(mesh.many);
          gl.bindBuffer(gl.ARRAY_BUFFER, crowd.buffer);
          bound = mesh;
        }
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, INSTANCE_BYTES, b.offset);
        gl.vertexAttribPointer(4, 4, gl.FLOAT, false, INSTANCE_BYTES, b.offset + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, b.count);
      }
    }
  }

  drawModels(at, planes, models, eye, limit) {
    const gl = this.gl;
    gl.vertexAttrib4f(3, 0, 0, 0, 1);
    gl.vertexAttrib4f(4, 0, 0, 0, 0);
    for (const model of models) {
      if (model.hidden) continue;
      const m = model.matrix, c = model.mesh.centre;
      const [x, y, z] = transformPoint(m, c[0], c[1], c[2]);
      const radius = model.mesh.radius * Math.hypot(m[0], m[1], m[2]);
      if (Math.hypot(x - eye[0], z - eye[2]) - radius > limit || !sphereVisible(planes, x, y, z, radius)) continue;
      gl.uniformMatrix4fv(at.uModel, false, m);
      if (at.uVivid) gl.uniform1f(at.uVivid, model.vivid ?? 0);
      gl.bindVertexArray(model.mesh.single);
      gl.drawArrays(gl.TRIANGLES, 0, model.mesh.count);
    }
  }

  draw(frame, models) {
    const gl = this.gl;
    const { program, at } = this.shader;
    gl.useProgram(program);
    bindAtmosphere(gl, at, frame);
    this.drawModels(at, frame.planes, models, frame.eye, 3000);
    gl.uniformMatrix4fv(at.uModel, false, this.still);
    gl.uniform1f(at.uVivid, 0);
    this.drawCrowds(frame.planes, frame.eye, 3000);
  }

  drawShadow(frame, models) {
    const gl = this.gl;
    const { program, at } = this.shadowShader;
    gl.useProgram(program);
    gl.uniformMatrix4fv(at.uViewProjection, false, frame.shadowMatrix);
    gl.uniform1f(at.uTime, frame.time);
    this.drawModels(at, frame.shadowPlanes, models, frame.eye, 330);
    gl.uniformMatrix4fv(at.uModel, false, this.still);
    this.drawCrowds(frame.shadowPlanes, frame.eye, 230);
  }
}
