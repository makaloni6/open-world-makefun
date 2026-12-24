// Wren, the lamplighter: walking, running, climbing, swimming and gliding, and the jointed figure that shows it.
import { angleDelta, clamp, compose, ease, easeAngle, multiply } from '../core/math.js';
import { holdInsideSea } from '../world/island.js';
import { SEA_EDGE } from '../world/atlas.js';
import { kiteWing, lamplighterParts } from '../models/travellers.js';

const WALK = 5.0, RUN = 9.2, SWIM = 3.4, GRAVITY = 21, JUMP = 7.6;
const TOO_STEEP = 1.05;
const SWIM_DEPTH = 1.05;

export class Lamplighter {
  constructor(props) {
    this.parts = Object.fromEntries(Object.entries({ ...lamplighterParts(), kite: kiteWing() }).map(([k, m]) => [k, props.upload(m)]));
    this.models = {};
    for (const [name, mesh] of [['body', 'body'], ['head', 'head'], ['legL', 'leg'], ['legR', 'leg'], ['armL', 'arm'], ['armR', 'arm'], ['tail', 'tail'], ['staff', 'staff'], ['kite', 'kite']]) {
      this.models[name] = { mesh: this.parts[mesh], matrix: compose(0, 0, 0), vivid: 1 };
    }
    this.place(0, 0, 0, 0);
    this.breath = 1;
    this.breathLimit = 1;
    this.hasKite = false;
  }

  place(x, y, z, yaw) {
    Object.assign(this, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, speed: 0, mode: 'walk', grounded: true, stride: 0, bank: 0, winded: false, airTime: 0, kick: 0 });
  }

  /** Move for one step. `events` collects things worth hearing: steps, landings, splashes. */
  update(dt, input, cameraYaw, island, updrafts, events) {
    const { terrain, solids } = island;
    const f = input.forward, s = input.sideways;
    const wants = Math.hypot(f, s) > 0;
    const heading = cameraYaw + Math.atan2(-s, f);
    if (this.mode === 'glide') this.glide(dt, input, cameraYaw, updrafts);
    else {
      const swimming = this.mode === 'swim';
      const run = wants && input.held('ShiftLeft', 'ShiftRight') && !this.winded && !swimming;
      let top = swimming ? SWIM : run ? RUN : WALK;
      const slope = terrain.normalAt(this.x, this.z);
      const climb = wants ? -(slope[0] * Math.sin(heading) + slope[2] * Math.cos(heading)) / slope[1] : 0;
      if (this.grounded && !this.onDeck && climb > 0.12) top *= clamp(1.06 - climb * 0.55, 0.32, 1);
      const steep = this.grounded && !this.onDeck && !swimming && climb > TOO_STEEP && terrain.trailAt(this.x, this.z) > 2.5;
      this.spendBreath(dt, run, steep, swimming);
      const grip = this.grounded || swimming ? (wants ? 8 : 11) : 2;
      this.vx = ease(this.vx, wants ? Math.sin(heading) * top : 0, grip, dt);
      this.vz = ease(this.vz, wants ? Math.cos(heading) * top : 0, grip, dt);
      if (steep && this.winded) {
        this.vx += slope[0] * 26 * dt;
        this.vz += slope[2] * 26 * dt;
      }
      if (wants) this.yaw = easeAngle(this.yaw, heading, swimming ? 5 : 11, dt);
      this.bank = ease(this.bank, wants ? clamp(angleDelta(this.yaw, heading), -1, 1) * 0.16 : 0, 8, dt);
      if (this.grounded && input.hit('Space') && !swimming) {
        this.vy = JUMP;
        this.grounded = false;
        this.airTime = 0;
        events.push('jump');
      }
      if (!this.grounded && !swimming) {
        this.vy -= GRAVITY * dt;
        this.airTime += dt;
        if (this.hasKite && this.airTime > 0.22 && input.hit('Space')) {
          this.mode = 'glide';
          this.vy = Math.max(this.vy, 1.5);
          events.push('unfurl');
        }
      }
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (solids.resolve(this, 0.42) > 0.02 && this.mode === 'glide') this.mode = 'walk';
    holdInsideSea(this, SEA_EDGE);
    this.settle(dt, terrain, events);
    this.speed = Math.hypot(this.vx, this.vz);
    if (this.grounded && this.speed > 0.6) {
      const before = Math.floor(this.stride / Math.PI);
      this.stride += dt * (3.6 + this.speed * 1.08);
      if (Math.floor(this.stride / Math.PI) !== before) events.push(this.onDeck ? 'stepStone' : 'step');
    }
  }

  spendBreath(dt, running, climbing, swimming) {
    const drain = climbing ? 0.2 : running ? 0.085 : 0;
    if (drain > 0) this.breath -= (drain / this.breathLimit) * dt;
    else this.breath += (this.grounded || swimming ? 0.24 : 0.05) * dt;
    this.breath = clamp(this.breath, 0, 1);
    if (this.breath <= 0) this.winded = true;
    if (this.winded && this.breath > 0.3) this.winded = false;
  }

  glide(dt, input, cameraYaw, updrafts) {
    const turn = -input.sideways;
    this.yaw += turn * 1.25 * dt;
    if (!input.sideways && input.forward > 0) this.yaw = easeAngle(this.yaw, cameraYaw, 0.7, dt);
    this.bank = ease(this.bank, -turn * 0.55, 4, dt);
    const dive = input.forward > 0 ? 1 : input.forward < 0 ? -1 : 0;
    const pace = 14.5 + dive * 4.5;
    this.vx = ease(this.vx, Math.sin(this.yaw) * pace, 2.4, dt);
    this.vz = ease(this.vz, Math.cos(this.yaw) * pace, 2.4, dt);
    let lift = -1.9 - (dive > 0 ? 2.1 : dive < 0 ? -0.5 : 0);
    for (const u of updrafts) {
      const near = clamp(1 - Math.hypot(this.x - u.x, this.z - u.z) / 46, 0, 1);
      if (this.y < u.top) lift += near * 15;
    }
    this.vy = ease(this.vy, lift, 2.2, dt);
    if (input.hit('Space')) {
      this.mode = 'walk';
      this.grounded = false;
      this.airTime = -0.4;
    }
  }

  /** Come to rest on ground, deck or water. */
  settle(dt, terrain, events) {
    const support = terrain.supportAt(this.x, this.z, this.y);
    const floating = support.y < -SWIM_DEPTH;
    const floor = floating ? -SWIM_DEPTH : support.y;
    this.onDeck = support.deck;
    if (this.mode === 'swim') {
      if (floating) this.y = ease(this.y, floor + Math.sin(performance.now() * 0.002) * 0.05, 8, dt);
      else {
        this.mode = 'walk';
        this.grounded = true;
        this.y = support.y;
      }
      return;
    }
    if (this.grounded) {
      if (this.y - floor > 0.75) {
        this.grounded = false;
        this.vy = 0;
        this.airTime = 0;
      } else this.y = floor;
    } else {
      this.y += this.vy * dt;
      if (this.y <= floor && this.vy <= 2) {
        if (this.vy < -5) events.push('land');
        this.y = floor;
        this.vy = 0;
        this.grounded = true;
        if (this.mode === 'glide') this.mode = 'walk';
      }
    }
    if (floating && this.grounded) {
      this.mode = 'swim';
      events.push('splash');
    }
  }

  /** Set every joint. When riding, `seat` is the craft's matrix and the figure sits in it. */
  pose(time, seat = null, seatAt = [0, 0, 0]) {
    const m = this.models;
    const pace = clamp(this.speed / RUN, 0, 1);
    const swing = this.grounded && !seat ? Math.sin(this.stride) * (0.35 + pace * 0.65) * Math.min(1, this.speed / 2) : 0;
    const bob = this.grounded && !seat ? Math.abs(Math.cos(this.stride)) * 0.07 * pace : 0;
    let root;
    if (seat) root = multiply(seat, compose(seatAt[0], seatAt[1], seatAt[2], 0, 0, 0));
    else if (this.mode === 'swim') root = compose(this.x, this.y - 0.25, this.z, this.yaw, 0.85, 0);
    else if (this.mode === 'glide') root = compose(this.x, this.y, this.z, this.yaw, 0.75, this.bank);
    else root = compose(this.x, this.y + bob, this.z, this.yaw, pace * 0.16, -this.bank);
    const joint = (model, x, y, z, yaw = 0, pitch = 0, roll = 0) => { model.matrix = multiply(root, compose(x, y, z, yaw, pitch, roll)); };
    const breathe = Math.sin(time * 1.9) * 0.012;
    const sitting = seat ? 1 : 0;
    const air = !this.grounded && !seat && this.mode === 'walk';
    joint(m.body, 0, 0.72 + breathe, 0, swing * 0.12);
    joint(m.head, 0, 1.52 + breathe, 0.02, -swing * 0.1 + Math.sin(time * 0.6) * 0.12 * (1 - pace), -pace * 0.1);
    joint(m.legL, 0.13, 0.8, sitting * 0.1, 0, sitting ? -1.45 : air ? -0.6 : -swing);
    joint(m.legR, -0.13, 0.8, sitting * 0.1, 0, sitting ? -1.45 : air ? 0.4 : swing);
    const hanging = this.mode === 'glide';
    const paddle = this.mode === 'swim' ? Math.sin(time * 5) * 0.8 - 1.6 : 0;
    joint(m.armL, 0.32, 1.42, 0, 0, hanging ? -2.7 : sitting ? -1.0 : paddle || swing * 0.9, 0.16);
    joint(m.armR, -0.32, 1.42, 0, 0, hanging ? -2.7 : sitting ? -0.9 : paddle ? -paddle - 3.2 : -0.62 - swing * 0.18, -0.12);
    joint(m.staff, -0.38, sitting ? 1.0 : 1.16 + Math.abs(swing) * 0.05, sitting ? -0.32 : 0.3, 0, hanging || paddle ? 1.2 : 0.06 + swing * 0.08, 0);
    joint(m.tail, 0.05, 1.5, -0.2, Math.sin(time * 2.3) * 0.25, -1.15 + clamp(this.speed / 9, 0, 1) * 0.95 + Math.sin(time * 6 + 1) * 0.1);
    joint(m.kite, 0, 2.25, 0.1, 0, -0.65, 0);
    m.kite.hidden = this.mode !== 'glide';
    const flame = m.staff.matrix;
    this.lantern = [flame[4] * 0.98 + flame[8] * 0.26 + flame[12], flame[5] * 0.98 + flame[9] * 0.26 + flame[13], flame[6] * 0.98 + flame[10] * 0.26 + flame[14]];
  }
}
