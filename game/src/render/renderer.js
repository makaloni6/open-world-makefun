// Puts a frame together: shadows, land, props, grass, sky, water, light, lens. Also watches the frame rate and
// lowers the drawing resolution on slow machines.
import { MAX_LAMPS, SUN_DIRECTION } from './atmosphere.js';
import { createContext, createTexture } from './gl.js';
import { GlowRenderer } from './glowRenderer.js';
import { GrassRenderer } from './grassRenderer.js';
import { GroundRenderer } from './groundRenderer.js';
import { PostProcess } from './postProcess.js';
import { PropRenderer } from './propRenderer.js';
import { SkyWaterRenderer } from './skyWaterRenderer.js';
import { clamp, frustumPlanes, lookAt, multiply, orthographic, perspective, transformPoint } from '../core/math.js';
import { GRID_SIZE } from '../world/terrain.js';
import { PAINT_SIZE } from '../world/surface.js';

const SHADOW_SIZE = 2048;
const SHADOW_HALF = 92;

export class Renderer {
  constructor(canvas, terrain, painting) {
    const gl = createContext(canvas);
    if (!gl) throw new Error('This game needs WebGL 2, which this browser has switched off.');
    this.canvas = canvas;
    this.gl = gl;
    this.painting = createTexture(gl, { width: PAINT_SIZE, height: PAINT_SIZE, internal: gl.SRGB8_ALPHA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: new Uint8Array(painting.buffer), mipmaps: true });
    this.heights = createTexture(gl, { width: GRID_SIZE, height: GRID_SIZE, internal: gl.R32F, format: gl.RED, type: gl.FLOAT, data: terrain.heights, filter: gl.NEAREST });
    this.ground = new GroundRenderer(gl, terrain);
    this.props = new PropRenderer(gl);
    this.grass = new GrassRenderer(gl);
    this.skyWater = new SkyWaterRenderer(gl);
    this.glows = new GlowRenderer(gl);
    this.post = new PostProcess(gl);
    this.makeShadowMap();
    this.litCircles = new Float32Array(MAX_LAMPS * 3);
    this.quality = 1;
    this.slowness = 0;
    gl.enable(gl.DEPTH_TEST);
  }

  makeShadowMap() {
    const gl = this.gl;
    this.shadowTexture = createTexture(gl, { width: SHADOW_SIZE, height: SHADOW_SIZE, internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.shadowBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTexture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Drop the resolution after a run of slow frames; never raise it again, so it cannot flicker. */
  watchFrameRate(dt) {
    if (this.fixedQuality) return;
    this.slowness = clamp(this.slowness + (dt > 1 / 38 ? 1 : -1.5), 0, 90);
    if (this.slowness >= 90 && this.quality > 0.5) {
      this.quality -= 0.17;
      this.slowness = 0;
    }
  }

  shadowMatrixFor(camera) {
    const [sx, sy, sz] = SUN_DIRECTION;
    const cx = camera.eye[0] + camera.forward[0] * SHADOW_HALF * 0.62;
    const cz = camera.eye[2] + camera.forward[2] * SHADOW_HALF * 0.62;
    const cy = camera.feet[1];
    const view = lookAt([sx * 320, sy * 320, sz * 320], [0, 0, 0]);
    // Snap to whole texels so shadow edges do not crawl as the camera moves.
    const texel = (SHADOW_HALF * 2) / SHADOW_SIZE;
    const centre = transformPoint(view, cx, cy, cz);
    view[12] -= Math.round(centre[0] / texel) * texel;
    view[13] -= Math.round(centre[1] / texel) * texel;
    view[14] -= centre[2] + 320;
    return multiply(orthographic(SHADOW_HALF, 20, 620), view);
  }

  render(camera, scene) {
    const gl = this.gl;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * this.quality;
    const width = Math.max(2, Math.round(this.canvas.clientWidth * ratio)), height = Math.max(2, Math.round(this.canvas.clientHeight * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.post.resize(width, height);
    scene.lamps.forEach((lamp, i) => this.litCircles.set([lamp.x, lamp.z, lamp.radius], i * 3));
    const aspect = width / height;
    const viewProjection = multiply(perspective(camera.fov, aspect, 0.25, 7000), camera.view);
    const shadowMatrix = this.shadowMatrixFor(camera);
    const frame = {
      ...camera, aspect, viewProjection, shadowMatrix,
      planes: frustumPlanes(viewProjection), shadowPlanes: frustumPlanes(shadowMatrix),
      time: scene.time, dawn: scene.dawn, litCircles: this.litCircles, quality: this.quality,
    };

    // The shadow map must not stay bound for reading while it is drawn into.
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    this.ground.drawShadow(frame);
    this.props.drawShadow(frame, scene.models);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTexture);
    this.post.begin();
    this.props.draw(frame, scene.models);
    this.ground.draw(frame, this.painting);
    this.grass.draw(frame, this.painting, this.heights);
    this.skyWater.drawSky(frame);
    this.skyWater.drawWater(frame, this.heights);
    this.glows.draw(frame);
    this.post.finish(scene.fade);
    this.frame = frame;
  }

  /** Where a point in the world falls on the page, in CSS pixels, or null behind the camera. */
  toScreen(x, y, z) {
    if (!this.frame) return null;
    const p = transformPoint(this.frame.viewProjection, x, y, z);
    if (p[3] < 0.5) return null;
    return [(p[0] / p[3] * 0.5 + 0.5) * this.canvas.clientWidth, (0.5 - p[1] / p[3] * 0.5) * this.canvas.clientHeight];
  }
}
