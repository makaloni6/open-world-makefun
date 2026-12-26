// The camera that follows the lamplighter: it trails with a little weight, widens with speed, drifts back behind a
// moving vehicle, and never sinks into a hill or a tower.
import { clamp, cross3, ease, easeAngle, lookAt, normalize3, smoothstep } from '../core/math.js';

const DISTANCE = { walk: 6.4, swim: 6.5, glide: 9, rover: 10, skiff: 9.5 };

export class ChaseCamera {
  constructor() {
    this.yaw = Math.PI;
    this.pitch = 0.16;
    this.distance = 7;
    this.zoom = 1;
    this.fov = 1.05;
    this.focus = [0, 0, 0];
    this.sinceLook = 9;
    this.shake = 0;
    this.vista = 0;
    this.overlook = null;
    this.away = 0;
  }

  /** Cut straight to a subject, with no easing. */
  snapTo(traveller, yaw = traveller.yaw) {
    this.yaw = yaw;
    this.focus = [traveller.x, traveller.y + 1.8, traveller.z];
    this.distance = DISTANCE[traveller.mode] * this.zoom;
  }

  steer(input, dt, traveller) {
    if (input.lookX || input.lookY) {
      this.yaw -= input.lookX * 0.0026;
      this.pitch = clamp(this.pitch + input.lookY * 0.0021, -0.55, 1.15);
      this.sinceLook = 0;
    }
    this.sinceLook += dt;
    if (input.wheel) this.zoom = clamp(this.zoom + input.wheel * 0.1, 0.6, 1.9);
    if (traveller.mode !== 'walk' && traveller.mode !== 'swim' && traveller.speed > 3 && this.sinceLook > 1.1) {
      this.yaw = easeAngle(this.yaw, traveller.yaw, 2.0, dt);
      this.pitch = ease(this.pitch, traveller.mode === 'glide' ? 0.26 : 0.15, 0.9, dt);
    } else if (traveller.mode === 'walk' && traveller.speed > 3 && this.sinceLook > 2.2) {
      this.yaw = easeAngle(this.yaw, traveller.yaw, 0.55, dt);
    }
  }

  update(dt, traveller, island) {
    const lift = traveller.mode === 'rover' ? 2.6 : 1.85;
    const ahead = clamp(traveller.speed * 0.06, 0, 1.4);
    const want = [traveller.x + Math.sin(traveller.yaw) * ahead, traveller.y + lift, traveller.z + Math.cos(traveller.yaw) * ahead];
    this.focus[0] = ease(this.focus[0], want[0], 13, dt);
    this.focus[1] = ease(this.focus[1], want[1], 8, dt);
    this.focus[2] = ease(this.focus[2], want[2], 13, dt);
    // Just after a great lamp is lit, draw back and up to watch the colour roll out.
    this.distance = ease(this.distance, DISTANCE[traveller.mode] * this.zoom, 3, dt);
    this.fov = ease(this.fov, 1.02 + clamp(traveller.speed / 26, 0, 1) * 0.2, 2.5, dt);
    this.shake = Math.max(0, this.shake - dt * 1.2);
    this.place(island);
    this.watch(dt);
  }

  /** Just after a great lamp is lit, fly up to its overlook to see the colour roll out over the country, then come back. */
  watch(dt) {
    if (!this.overlook) return;
    this.away = clamp(this.away + (this.vista > 1.2 ? dt / 1.3 : -dt / 1.2), 0, 1);
    const t = smoothstep(0, 1, this.away);
    const [high, subject] = this.overlook;
    const eye = this.eye.map((v, k) => v + (high[k] - v) * t + (k === 1 ? Math.sin(t * Math.PI) * 16 : 0));
    this.aim(eye, this.target.map((v, k) => v + (subject[k] - v) * t));
    if (this.away === 0 && this.vista <= 1.2) this.overlook = null;
  }

  place(island) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const back = [-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp];
    let reach = this.distance;
    for (let i = 1; i <= 6; i += 1) {
      const d = (this.distance * i) / 6;
      if (island.solids.insideLarge(this.focus[0] + back[0] * d, this.focus[2] + back[2] * d)) {
        reach = Math.max(2, (this.distance * (i - 1)) / 6);
        break;
      }
    }
    const eye = this.focus.map((v, k) => v + back[k] * reach);
    // Rise over any ground between the eye and the subject.
    let floor = Math.max(island.terrain.heightAt(eye[0], eye[2]) + 0.7, 0.6);
    for (const f of [0.35, 0.7]) {
      const x = this.focus[0] + back[0] * reach * f, z = this.focus[2] + back[2] * reach * f;
      floor = Math.max(floor, this.focus[1] + (island.terrain.heightAt(x, z) + 0.5 - this.focus[1]) / f);
    }
    eye[1] = Math.max(eye[1], Math.min(floor, this.focus[1] + 14));
    if (this.shake > 0) eye[1] += Math.sin(performance.now() * 0.05) * this.shake * 0.12;
    this.aim(eye, [this.focus[0], this.focus[1] + reach * 0.12, this.focus[2]]);
  }

  aim(eye, target) {
    this.eye = eye;
    this.target = target;
    this.view = lookAt(eye, target);
    this.forward = normalize3([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
    this.right = normalize3(cross3(this.forward, [0, 1, 0]));
    this.up = cross3(this.right, this.forward);
  }

  /** What the renderer needs to know. */
  lens(feet) {
    if (this.overlook && this.away > 0.5) feet = this.overlook[1];
    return { eye: this.eye, view: this.view, forward: this.forward, right: this.right, up: this.up, fov: this.fov, feet };
  }
}
