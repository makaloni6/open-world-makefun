// The lens: smooths edges, lets bright things bloom, and grades the final picture.
import { createProgram, createTexture } from './gl.js';

const FULLSCREEN = `
out vec2 vUv;
void main() {
  vUv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR = `
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uThreshold;
in vec2 vUv;
out vec4 outColour;
void main() {
  vec3 sum = vec3(0.0);
  float w[5] = float[5](0.227, 0.194, 0.121, 0.054, 0.016);
  for (int i = -4; i <= 4; i++) {
    vec3 c = min(texture(uImage, vUv + uStep * float(i)).rgb, vec3(12.0));
    float bright = max(c.r, max(c.g, c.b));
    if (uThreshold > 0.0) c *= smoothstep(uThreshold, uThreshold * 2.2, bright);
    sum += c * w[abs(i)];
  }
  outColour = vec4(sum, 1.0);
}`;

const GRADE = `
uniform sampler2D uImage;
uniform sampler2D uBloomNear;
uniform sampler2D uBloomFar;
uniform float uFade;
uniform float uAspect;
in vec2 vUv;
out vec4 outColour;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 c = texture(uImage, vUv).rgb;
  c += texture(uBloomNear, vUv).rgb * 0.30 + texture(uBloomFar, vUv).rgb * 0.38;
  c = film(c * 0.66);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 1.06);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  vec2 q = (vUv - 0.5) * vec2(uAspect * 0.75, 1.0);
  c *= 1.0 - dot(q, q) * 0.34;
  outColour = vec4(c * uFade, 1.0);
}`;

export class PostProcess {
  constructor(gl) {
    this.gl = gl;
    this.blur = createProgram(gl, 'blur', FULLSCREEN, BLUR);
    this.grade = createProgram(gl, 'grade', FULLSCREEN, GRADE);
    this.vao = gl.createVertexArray();
    this.width = 0;
    this.height = 0;
  }

  target(width, height) {
    const gl = this.gl;
    const texture = createTexture(gl, { width, height, internal: gl.hdr ? gl.RGBA16F : gl.RGBA8, format: gl.RGBA, type: gl.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE });
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer, width, height };
  }

  resize(width, height) {
    if (width === this.width && height === this.height) return;
    const gl = this.gl;
    for (const t of this.targets ?? []) {
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.buffer);
    }
    if (this.scene) {
      gl.deleteRenderbuffer(this.sceneColour);
      gl.deleteRenderbuffer(this.sceneDepth);
      gl.deleteFramebuffer(this.scene);
    }
    this.width = width;
    this.height = height;
    this.resolved = this.target(width, height);
    const w4 = Math.max(1, width >> 2), h4 = Math.max(1, height >> 2), w8 = Math.max(1, width >> 4), h8 = Math.max(1, height >> 4);
    this.near = [this.target(w4, h4), this.target(w4, h4)];
    this.far = [this.target(w8, h8), this.target(w8, h8)];
    this.targets = [this.resolved, ...this.near, ...this.far];
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    this.scene = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene);
    this.sceneColour = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneColour);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.hdr ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.sceneColour);
    this.sceneDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneDepth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sceneDepth);
  }

  begin() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene);
    gl.viewport(0, 0, this.width, this.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  pass(source, target, stepX, stepY, threshold) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform2f(this.blur.at.uStep, stepX / target.width, stepY / target.height);
    gl.uniform1f(this.blur.at.uThreshold, threshold);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  finish(fade) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolved.buffer);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this.blur.program);
    gl.uniform1i(this.blur.at.uImage, 0);
    this.pass(this.resolved, this.near[1], 1, 0, 1.5);
    this.pass(this.near[1], this.near[0], 0, 1, 0);
    this.pass(this.near[0], this.far[1], 1.3, 0, 0);
    this.pass(this.far[1], this.far[0], 0, 1.3, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.grade.program);
    [this.resolved, this.near[0], this.far[0]].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
    });
    gl.uniform1i(this.grade.at.uImage, 0);
    gl.uniform1i(this.grade.at.uBloomNear, 1);
    gl.uniform1i(this.grade.at.uBloomFar, 2);
    gl.uniform1f(this.grade.at.uFade, fade);
    gl.uniform1f(this.grade.at.uAspect, this.width / this.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }
}
