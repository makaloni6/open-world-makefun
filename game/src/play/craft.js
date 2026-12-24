// The two craft: the windrover, a cart that sails the roads, and the skiffs that wait at the docks.
// Both carry momentum, lean into turns and gather extra pace when the wind is behind them.
import { angleDelta, clamp, compose, ease, multiply } from '../core/math.js';
import { holdInsideSea } from '../world/island.js';
import { skiffModel, windroverParts } from '../models/travellers.js';

/** The wind over the moor: it backs and veers slowly, and both the sails and the HUD read it. */
export function windAt(time) {
  return { yaw: 2.6 + Math.sin(time * 0.021) * 1.1 + Math.sin(time * 0.0073) * 1.6, strength: 0.75 + Math.sin(time * 0.05) * 0.25 };
}

/** 0.85 dead into the wind, 1.25 running before it. */
export function windHelp(yaw, wind) {
  return 1.05 + Math.cos(angleDelta(yaw, wind.yaw)) * 0.2 * wind.strength;
}

export class Windrover {
  constructor(props) {
    const parts = windroverParts();
    this.kind = 'rover';
    this.name = 'Windrover';
    this.hull = { mesh: props.upload(parts.hull), matrix: compose(0, 0, 0), vivid: 0.8 };
    const wheel = props.upload(parts.wheel);
    this.wheels = [[-1.42, 0.56, -0.85], [1.42, 0.56, -0.85], [0, 0.5, 1.95]].map((at) => ({ at, model: { mesh: wheel, matrix: compose(0, 0, 0), vivid: 0.8 } }));
    this.sail = { mesh: props.upload(parts.sail), matrix: compose(0, 0, 0), vivid: 0.8 };
    this.models = [this.hull, this.sail, ...this.wheels.map((w) => w.model)];
    this.seatAt = [0, 0.18, -0.55];
    this.available = false;
    this.place(0, 0, 0);
  }

  place(x, z, yaw, terrain) {
    Object.assign(this, { x, z, yaw, y: terrain ? terrain.supportAt(x, z, 99).y : 0, speed: 0, steer: 0, roll: 0, pitch: 0, spin: 0, lean: 0 });
  }

  surfaceSpeed(terrain) {
    if (this.onDeck || terrain.roadAt(this.x, this.z) < 5) return 25;
    if (terrain.trailAt(this.x, this.z) < 2.5) return 12;
    return 14;
  }

  update(dt, input, island, wind, events) {
    const { terrain, solids } = island;
    const help = windHelp(this.yaw, wind);
    const top = this.surfaceSpeed(terrain) * help;
    const drive = input ? input.forward : 0;
    const slope = terrain.normalAt(this.x, this.z, 2);
    const uphill = this.onDeck ? 0 : -(slope[0] * Math.sin(this.yaw) + slope[2] * Math.cos(this.yaw)) / slope[1];
    const want = drive > 0 ? top * clamp(1 - uphill * 1.05, 0.12, 1.25) : drive < 0 ? -4.5 : 0;
    const pull = drive === 0 ? (input ? 0.55 : 2.5) : Math.sign(want) !== Math.sign(this.speed) && Math.abs(this.speed) > 0.5 ? 2.6 : 0.85;
    this.speed = ease(this.speed, want, input && input.held('Space') ? 3.5 : pull, dt);
    if (input && input.held('Space')) this.speed = ease(this.speed, 0, 3, dt);
    this.steer = ease(this.steer, input ? -input.sideways : 0, 5, dt);
    const bite = clamp(Math.abs(this.speed) / 5, 0, 1) * (1.55 - clamp(Math.abs(this.speed) / 34, 0, 0.75));
    this.yaw += this.steer * bite * Math.sign(this.speed || 1) * dt;

    const before = { x: this.x, z: this.z };
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    const bump = solids.resolve(this, 1.35);
    if (bump > 0.05) {
      if (Math.abs(this.speed) > 6) events.push('bump');
      this.speed *= Math.max(0, 1 - 5 * dt - bump * 0.5);
    }
    const support = terrain.supportAt(this.x, this.z, this.y + 1);
    const wall = !support.deck && terrain.steepnessAt(this.x, this.z) > 1.35 && support.y > this.y + 0.05;
    if (support.y < 0.25 || wall) {
      // Water or a cliff: stay where the wheels last held, and slide along the edge if that is dry.
      const slideX = terrain.supportAt(this.x, before.z, this.y + 1), slideZ = terrain.supportAt(before.x, this.z, this.y + 1);
      if (!wall && slideX.y >= 0.25) this.z = before.z;
      else if (!wall && slideZ.y >= 0.25) this.x = before.x;
      else Object.assign(this, before);
      if (Math.abs(this.speed) > 6) events.push('bump');
      this.speed *= 1 - Math.min(1, 6 * dt);
    }
    const under = terrain.supportAt(this.x, this.z, this.y + 1);
    this.onDeck = under.deck;
    this.y = ease(this.y, under.y, this.y < under.y ? 26 : 12, dt);
    this.settleOn(terrain, dt);
    this.spin += (this.speed / 0.56) * dt;
    this.lean = ease(this.lean, this.steer * clamp(this.speed / 25, 0, 1) * 0.2, 4, dt);
    this.wind = wind;
  }

  settleOn(terrain, dt) {
    const at = (forward, side) => {
      const x = this.x + Math.sin(this.yaw) * forward + Math.cos(this.yaw) * side;
      const z = this.z + Math.cos(this.yaw) * forward - Math.sin(this.yaw) * side;
      return terrain.supportAt(x, z, this.y + 1).y;
    };
    const pitch = Math.atan2(at(-0.9, 0) - at(1.9, 0), 2.8), roll = Math.atan2(at(-0.8, 1.4) - at(-0.8, -1.4), 2.8);
    this.pitch = ease(this.pitch, clamp(pitch, -0.7, 0.7), 9, dt);
    this.roll = ease(this.roll, clamp(roll, -0.5, 0.5), 9, dt);
  }

  pose(time) {
    const rattle = Math.sin(time * 31) * clamp(Math.abs(this.speed) / 25, 0, 1) * 0.012;
    const root = compose(this.x, this.y + rattle, this.z, this.yaw, this.pitch, this.roll + this.lean);
    this.hull.matrix = root;
    this.seat = root;
    for (const w of this.wheels) {
      const front = w.at[0] === 0;
      w.model.matrix = multiply(root, compose(w.at[0], w.at[1], w.at[2], front ? this.steer * 0.45 : 0, this.spin, 0));
    }
    const relative = this.wind ? angleDelta(this.yaw, this.wind.yaw) : 0.6;
    const swing = clamp(Math.sin(relative) * 0.9, -0.85, 0.85) + this.steer * 0.18 + Math.sin(time * 2.2) * 0.03;
    this.sail.matrix = multiply(root, compose(0, 0.95, 0.5, -swing));
  }
}

export class Skiff {
  constructor(props, mesh, dock) {
    this.kind = 'skiff';
    this.name = 'Skiff';
    this.model = { mesh: mesh ?? props.upload(skiffModel()), matrix: compose(0, 0, 0), vivid: 0.8 };
    this.models = [this.model];
    this.seatAt = [0, -0.35, -1.2];
    this.available = true;
    this.dock = dock;
    this.swift = 1;
    this.place(dock.x, dock.z, dock.yaw);
  }

  place(x, z, yaw) { Object.assign(this, { x, z, yaw, y: 0, speed: 0, steer: 0, lean: 0 }); }

  update(dt, input, island, wind, events) {
    const { terrain, solids } = island;
    const drive = input ? input.forward : 0;
    const top = 15.5 * windHelp(this.yaw, wind) * this.swift;
    this.speed = ease(this.speed, drive > 0 ? top : drive < 0 ? -3.5 : 0, drive ? 0.7 : 0.4, dt);
    this.steer = ease(this.steer, input ? -input.sideways : 0, 3.5, dt);
    this.yaw += this.steer * clamp(Math.abs(this.speed) / 4, 0.15, 1) * 1.15 * Math.sign(this.speed || 1) * dt;
    const before = { x: this.x, z: this.z };
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    solids.resolve(this, 1.1);
    const depthAt = (x, z) => -terrain.heightAt(x, z);
    if (depthAt(this.x, this.z) < 0.6) {
      if (depthAt(this.x, before.z) >= 0.6) this.z = before.z;
      else if (depthAt(before.x, this.z) >= 0.6) this.x = before.x;
      else Object.assign(this, before);
      if (Math.abs(this.speed) > 5) events.push('bump');
      this.speed *= 1 - Math.min(1, 5 * dt);
    }
    this.atEdge = holdInsideSea(this, 768);
    if (this.atEdge) this.speed = Math.min(this.speed, 3);
    this.lean = ease(this.lean, this.steer * clamp(this.speed / 15, 0, 1) * 0.28, 3, dt);
  }

  pose(time) {
    const chop = 0.6 + clamp(Math.abs(this.speed) / 15, 0, 1) * 0.7;
    const y = 0.12 + Math.sin(time * 1.5 + this.x * 0.1) * 0.09 * chop;
    const pitch = Math.sin(time * 1.9 + this.z * 0.1) * 0.035 * chop - clamp(this.speed / 15, 0, 1) * 0.07;
    this.model.matrix = compose(this.x, y, this.z, this.yaw, pitch, this.lean + Math.sin(time * 1.2) * 0.035);
    this.seat = this.model.matrix;
  }
}

/** The nearest dry footing around a craft for its rider to step onto, or null in open water. */
export function findFooting(craft, island) {
  const { terrain, solids } = island;
  for (const reach of [2.3, 4, 6, 8.5, 11]) {
    for (let i = 0; i < 12; i += 1) {
      const side = i % 2 ? -1 : 1;
      const a = craft.yaw + (Math.PI / 2) * side + side * Math.floor(i / 2) * 0.5;
      const spot = { x: craft.x + Math.sin(a) * reach, z: craft.z + Math.cos(a) * reach };
      const support = terrain.supportAt(spot.x, spot.z, craft.y + 1.5);
      if (support.y < 0.1 || Math.abs(support.y - craft.y) > 2.6) continue;
      if (solids.resolve({ ...spot }, 0.45) > 0) continue;
      return { ...spot, y: support.y };
    }
  }
  return null;
}
