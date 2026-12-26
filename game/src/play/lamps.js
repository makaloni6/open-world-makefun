// Fire and the Grey. The six great lamps push colour back over the land; the little wayside lamps feed the lantern
// you carry. Off the road, in country still grey, that lantern burns down.
import { BEACONS, landmarkById } from '../world/atlas.js';
import { clamp, ease, smoothstep } from '../core/math.js';
import { GLOW } from '../render/glowRenderer.js';

const WAVE_SPEED = 62;
const WARM = [1.0, 0.62, 0.24];

export class GreatLamps {
  constructor(island) {
    this.list = BEACONS.map((b) => {
      const built = island.landmarks.find((l) => l.place.id === b.id);
      return { ...b, name: landmarkById(b.id).name, x: b.bx, z: b.bz, y: island.terrain.heightAt(b.bx, b.bz), fire: built.flame, lit: false, radius: 0, blaze: 0 };
    });
  }

  byId(id) { return this.list.find((l) => l.id === id); }
  get litCount() { return this.list.filter((l) => l.lit).length; }

  kindle(id, instantly = false) {
    const lamp = this.byId(id);
    lamp.lit = true;
    lamp.radius = instantly ? lamp.reach : 1.5;
    lamp.blaze = instantly ? 1 : 0;
  }

  update(dt) {
    for (const lamp of this.list) {
      if (!lamp.lit) continue;
      lamp.blaze = ease(lamp.blaze, 1, 1.6, dt);
      if (lamp.radius < lamp.reach) {
        lamp.radius = Math.min(lamp.reach, lamp.radius + dt * WAVE_SPEED * (lamp.id === 'spire' ? 3 : 1));
        // The shaders read a fractional radius as "still rolling outward".
        if (lamp.radius < lamp.reach && lamp.radius % 1 < 0.01) lamp.radius += 0.02;
      }
    }
  }

  /** 1 in country given back its colour, 0 deep in the Grey. */
  restoredAt(x, z) {
    let best = 0;
    for (const lamp of this.list) if (lamp.radius > 1) best = Math.max(best, smoothstep(lamp.radius, lamp.radius - 26, Math.hypot(x - lamp.x, z - lamp.z)));
    return best;
  }

  updrafts() {
    return this.list.filter((l) => l.lit).map((l) => ({ x: l.x, z: l.z, top: l.fire[1] + 70 }));
  }

  draw(glows, time, eye) {
    for (const lamp of this.list) {
      if (!lamp.lit) continue;
      const [x, y, z] = lamp.fire;
      const flicker = 0.92 + 0.08 * Math.sin(time * 11 + x) * Math.sin(time * 7.3);
      const size = lamp.id === 'spire' ? 2 : 1;
      glows.add(GLOW.FLAME, x, y + 2.2 * size, z, 2.4 * size, 4.4 * size * flicker, WARM, 2.6 * lamp.blaze);
      glows.add(GLOW.FLAME, x, y + 1.4 * size, z, 1.3 * size, 2.6 * size, [1, 0.9, 0.55], 2.4 * lamp.blaze);
      glows.add(GLOW.HALO, x, y + 1.5, z, 15 * size * flicker, 15 * size * flicker, lamp.tint, 0.55 * lamp.blaze);
      const away = Math.hypot(eye[0] - x, eye[2] - z);
      const wide = 2.2 + away * 0.008;
      glows.add(GLOW.BEAM, x, y + 260, z, wide * size, 260, lamp.tint, (0.42 + clamp(away / 900, 0, 1) * 0.3) * lamp.blaze);
      glows.add(GLOW.FLAME, lamp.x, lamp.y + 2.5, lamp.z, 0.8, 1.15 * flicker, WARM, 2.2);
      glows.add(GLOW.HALO, lamp.x, lamp.y + 2.4, lamp.z, 3.6, 3.6, WARM, 0.5);
    }
  }
}

export class WaysideLamps {
  constructor(posts) {
    this.posts = posts;
    this.refuge = null;
  }

  get litCount() { return this.posts.filter((p) => p.lit).length; }

  /** Light lamps as you pass; returns the lamp newly lit, if any, and tops the lantern up beside a burning one. */
  update(dt, traveller, lantern) {
    let fresh = null;
    for (const p of this.posts) {
      if (p.lit) p.glow = ease(p.glow, 1, 4, dt);
      const dx = p.x - traveller.x, dz = p.z - traveller.z;
      if (dx * dx + dz * dz > 100 || Math.abs(p.y - traveller.y) > 5) continue;
      if (!p.lit) {
        p.lit = true;
        fresh = p;
      }
      lantern.refill(dt);
      this.refuge = p;
    }
    return fresh;
  }

  draw(glows, time, eye, restoredAt) {
    for (const p of this.posts) {
      if (p.glow < 0.02) continue;
      const away = Math.hypot(p.x - eye[0], p.z - eye[2]);
      if (away > 700) continue;
      const strength = (0.95 - restoredAt(p.x, p.z) * 0.35) * p.glow * (0.93 + 0.07 * Math.sin(time * 8 + p.x));
      const size = 1.5 + away * 0.0055;
      glows.add(GLOW.HALO, p.headX, p.y + 3.15, p.headZ, size, size, WARM, strength);
      if (away < 120) glows.add(GLOW.RING, p.headX, p.y + 0.35, p.headZ, 4.2, 4.2, WARM, 0.10 * p.glow);
    }
  }
}

export class Lantern {
  constructor() {
    this.flame = 1;
    this.capacity = 1;
    this.guttering = false;
  }

  refill(dt) { this.flame = Math.min(1, this.flame + dt * 0.8); }

  /** Burn down where nothing shelters it. Returns true on the moment it goes out. */
  update(dt, exposed) {
    if (exposed) this.flame -= dt / (62 * this.capacity);
    else this.flame += dt * 0.05;
    this.flame = clamp(this.flame, 0, 1);
    this.guttering = exposed && this.flame < 0.3;
    return this.flame <= 0;
  }
}
