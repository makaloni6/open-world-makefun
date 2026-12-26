// The game itself: owns the island, the traveller, the craft and the journey, and runs them frame by frame.
import { Journey, QUEST } from './journey.js';
import { GreatLamps, Lantern, WaysideLamps } from './lamps.js';
import { waysThere } from './waysThere.js';
import { Discoveries } from './discoveries.js';
import { Townsfolk } from './townsfolk.js';
import { findFooting, Skiff, windAt, Windrover } from './craft.js';
import { Lamplighter } from './lamplighter.js';
import { ChaseCamera } from './chaseCamera.js';
import { forgetJourney, loadJourney, saveJourney } from './keepsake.js';
import { DOCKS, LANDMARKS } from '../world/atlas.js';
import { clamp, compose, ease, multiply } from '../core/math.js';
import { GLOW } from '../render/glowKinds.js';
import { brazier, bridgeModel, lampPost } from '../models/buildings.js';
import { skiffModel } from '../models/travellers.js';
import { MeshBuilder } from '../render/meshBuilder.js';
import { Soundscape } from './soundscape.js';

const HOME = [2, 512, Math.PI];
const ROVER_SHED = [-128, 451, 1.9];
const KINDLE_SECONDS = 1.1;
const TRAIL_LENGTH = 150;

export class Game {
  constructor({ island, renderer, input, hud }) {
    this.island = island;
    this.renderer = renderer;
    this.input = input;
    this.hud = hud;
    this.sound = new Soundscape();
    this.camera = new ChaseCamera();
    this.time = 0;
    this.scene = 'title';
    this.fade = 1;
    this.dawn = 0;
    this.sparkles = [];
    this.buildScenery();
    this.traveller = new Lamplighter(renderer.props);
    this.folk = new Townsfolk(renderer.props, island.terrain, island.solids);
    this.rover = new Windrover(renderer.props);
    const hull = renderer.props.upload(skiffModel());
    this.skiffs = DOCKS.map((d) => new Skiff(renderer.props, hull, d));
    this.begin();
    this.setScene('title');
  }

  buildScenery() {
    const { props } = this.renderer;
    const { terrain, landmarks, flora, items, verge, vergeItems, lamps } = this.island;
    this.fixtures = landmarks.map((l) => ({ mesh: props.upload(l.model), matrix: compose(l.place.x, l.place.height, l.place.z, l.yaw) }));
    this.moving = landmarks.flatMap((l) => l.moving.map((part) => ({ ...part, mesh: props.upload(part.model), matrix: compose(...part.at) })));
    for (const bridge of terrain.bridges) {
      const fixture = { mesh: props.upload(bridgeModel(bridge, terrain)), matrix: compose(0, 0, 0) };
      if (bridge.kind === 'causeway') this.causewayModel = fixture;
      this.fixtures.push(fixture);
    }
    const b = new MeshBuilder();
    brazier(b);
    this.brazierMesh = props.upload(b.build());
    for (const [kind, info] of Object.entries(flora)) props.addCrowd({ near: info.near, far: info.far, items: items[kind], reach: info.reach });
    for (const [kind, info] of Object.entries(verge)) props.addCrowd({ near: info.near, far: info.far, items: vergeItems[kind], reach: info.reach, swapAt: 60 });
    props.addCrowd({ near: lampPost(), items: lamps.map((p) => [p.x, p.y, p.z, 1, p.yaw, 0, 0]), reach: 420 });
  }

  /** A fresh journey from the village green. */
  begin() {
    const { island, renderer } = this;
    island.lamps.forEach((p) => Object.assign(p, { lit: false, glow: 0 }));
    island.terrain.causeway.raised = 0;
    island.wayfinder.causewayOpen = false;
    island.wayfinder.cache.clear();
    this.lamps = new GreatLamps(island);
    this.wayside = new WaysideLamps(island.lamps);
    this.journey = new Journey(this.lamps);
    this.discoveries = new Discoveries(renderer.props, island.terrain, this.journey);
    this.lantern = new Lantern();
    this.braziers = this.lamps.list.map((l) => ({ mesh: this.brazierMesh, matrix: compose(l.x, l.y, l.z) }));
    this.traveller.place(HOME[0], island.terrain.heightAt(HOME[0], HOME[1]), HOME[1], HOME[2]);
    Object.assign(this.traveller, { breath: 1, breathLimit: 1, hasKite: false });
    this.rover.available = false;
    this.rover.place(...ROVER_SHED, island.terrain);
    this.skiffs.forEach((s) => { s.swift = 1; s.place(s.dock.x, s.dock.z, s.dock.yaw); });
    Object.assign(this, { craft: null, speech: null, waypoint: null, routes: null, ways: [], routeMode: 'road', routeAge: 9, trailAge: 9, holding: 0, vista: 0, endingIn: 0, clock: 0, walked: 0, darkness: 0, saveIn: 6, dawn: 0, clearing: 0 });
    this.camera.snapTo(this.traveller);
    this.camera.pitch = 0.14;
  }

  startNew() {
    forgetJourney();
    this.begin();
    this.setScene('playing');
    this.hud.fanfare('Last night the six great lamps went out', QUEST, 'First, speak with Elder Maud on the village green.');
  }

  /** Pick up a saved journey. */
  resume() {
    const kept = loadJourney();
    if (!kept) return this.startNew();
    this.begin();
    kept.lit.forEach((id) => { this.lamps.kindle(id, true); this.grant(id); });
    Object.assign(this.journey.progress, kept.progress);
    this.journey.gathered = kept.gathered;
    this.journey.activeId = kept.active;
    this.wayside.posts.forEach((p, i) => { p.lit = kept.wayside[i] === '1'; });
    kept.found.forEach((id) => this.discoveries.found.add(id));
    this.discoveries.sparks.forEach((s, i) => { s.taken = kept.sparks[i] === '1'; });
    kept.hinted.forEach((i) => this.discoveries.hinted.add(i));
    this.lantern.capacity += this.discoveries.sparkCount * 0.04;
    this.traveller.place(...kept.at);
    this.rover.place(...kept.rover, this.island.terrain);
    Object.assign(this, { clock: kept.clock, walked: kept.walked });
    if (this.outerLampsLit()) this.raiseCauseway(1);
    this.camera.snapTo(this.traveller);
    this.setScene('playing');
    return undefined;
  }

  setScene(scene) {
    this.scene = scene;
    document.body.className = { title: 'at-title', playing: 'playing', talk: 'talking', chart: 'charting', paused: 'paused', ending: 'ended' }[scene];
    if (scene === 'playing') this.input.capture();
    else if (scene !== 'talk') this.input.release();
    this.hud.prompt('');
  }

  outerLampsLit() { return this.lamps.list.every((l) => l.lit || l.id === 'spire'); }

  // ---- each frame ----

  frame(dt) {
    this.time += dt;
    this.renderer.watchFrameRate(dt);
    const step = Math.min(dt, 0.05);
    this.handleKeys();
    this.wind = windAt(this.time);
    if (this.scene === 'playing' || this.scene === 'talk') this.play(step);
    else if (this.scene === 'title') this.driftOverIsland();
    else if (this.scene === 'ending') this.circleSpire(step);
    this.animate(step);
    this.draw();
    if (this.scene === 'playing') this.hud.updateLabels(this);
    this.input.endFrame();
  }

  handleKeys() {
    const { input } = this;
    if (input.hit('KeyN')) this.toggleMute();
    if (this.scene === 'chart') {
      if (input.hit('KeyM', 'Escape')) this.setScene('playing');
      else if (input.hit('KeyT')) { this.flipRouteMode(); this.onChart?.(); }
      return;
    }
    if (this.scene === 'paused' && input.hit('KeyP')) this.setScene('playing');
    else if (this.scene === 'playing') {
      if (input.hit('KeyM')) {
        this.refreshRoutes(true);
        this.setScene('chart');
        this.sound.play('chart');
        this.onChart?.();
      } else if (input.hit('KeyP', 'Escape')) this.setScene('paused');
      else if (input.hit('KeyT')) this.flipRouteMode();
      else if (input.hit('KeyH')) this.whistle();
      else if (input.hit('Tab') && this.journey.cycle()) {
        this.waypoint = null;
        this.refreshRoutes(true);
        this.sound.play('pick');
      }
    }
  }

  toggleMute() { this.sound.setMuted(!this.sound.muted); }

  flipRouteMode() {
    this.routeMode = this.routeMode === 'road' ? 'trail' : 'road';
    this.trailAge = 9;
    this.sound.play('pick');
  }

  play(dt) {
    const { traveller, input, island, camera } = this;
    const events = [];
    this.clock += dt;
    // The look back at the colour can be cut short: by a key at once, or by keys already held once the wave has passed.
    const eager = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
    if (camera.overlook && ((this.vista < 5.8 && input.hit('Space', 'KeyE', 'Enter', ...eager)) || (this.vista < 3.6 && eager.some((c) => input.held(c))))) this.vista = Math.min(this.vista, 1.2);
    const idle = this.scene === 'talk' || camera.overlook ? { forward: 0, sideways: 0, held: () => false, hit: () => false } : input;
    camera.steer(input, dt, traveller);
    const before = [traveller.x, traveller.z];
    if (this.craft) {
      this.craft.update(dt, idle, island, this.wind, events);
      this.carryRider();
      traveller.breath = Math.min(1, traveller.breath + dt * 0.25);
    } else traveller.update(dt, idle, camera.yaw, island, this.lamps.updrafts(), events);
    this.walked += Math.hypot(traveller.x - before[0], traveller.z - before[1]);
    for (const other of [this.rover, ...this.skiffs]) if (other !== this.craft) other.update(dt, null, island, this.wind, []);
    this.lamps.update(dt);
    this.tendFlame(dt);
    this.notice();
    this.refreshRoutes(false, dt);
    if (this.scene === 'talk') this.converse();
    else if (!camera.overlook) this.interact(dt);
    this.moveCauseway(dt);
    events.forEach((e) => this.sound.play(e));
    this.vista = Math.max(0, this.vista - dt);
    camera.vista = this.vista;
    camera.update(dt, traveller, island);
    this.dawn = ease(this.dawn, this.journey.finished ? 1 : this.lamps.litCount * 0.15, 0.35, dt);
    // The weather itself lifts while you stand in country that has its colour back.
    this.clearing = ease(this.clearing, this.lamps.restoredAt(camera.eye[0], camera.eye[2]), 0.9, dt);
    this.fade = ease(this.fade, this.darkness > 0 ? 0 : 1, 5, dt);
    if (this.endingIn > 0 && (this.endingIn -= dt) <= 0) this.setScene('ending');
    if ((this.saveIn -= dt) < 0) {
      this.saveIn = 6;
      if (this.clock > 8 && !this.craft && traveller.grounded) saveJourney(this);
    }
    this.hud.update(dt, this);
  }

  carryRider() {
    const { traveller, craft } = this;
    Object.assign(traveller, { x: craft.x, z: craft.z, y: craft.y, yaw: craft.yaw, speed: Math.abs(craft.speed), mode: craft.kind, grounded: true, winded: false });
  }

  /** The lantern burns down in the open Grey; beside a wayside lamp it fills, and passing lights the lamp. */
  tendFlame(dt) {
    const { traveller, lantern, wayside, island } = this;
    const fresh = wayside.update(dt, traveller, lantern);
    if (fresh) this.sound.play('lamp');
    const sheltered = this.scene === 'talk' || traveller.mode === 'skiff' || traveller.mode === 'glide' || traveller.mode === 'swim' || traveller.onDeck
      || island.terrain.roadAt(traveller.x, traveller.z) < 8 || this.lamps.restoredAt(traveller.x, traveller.z) > 0.5
      || LANDMARKS.some((l) => Math.hypot(l.x - traveller.x, l.z - traveller.z) < 40);
    const was = lantern.guttering;
    const out = lantern.update(dt, !sheltered);
    if (lantern.guttering && !was) {
      this.sound.play('gutter');
      this.hud.toast('Your flame is guttering', 'Get back to a road lamp');
    }
    if (out && this.darkness <= 0) this.darkness = 1.4;
    if (this.darkness > 0) {
      this.darkness -= dt;
      if (this.darkness <= 0) this.returnToRefuge('The dark turned you around', 'You wake beside the last lamp you lit');
    }
  }

  returnToRefuge(title, note) {
    const lamp = this.wayside.refuge;
    const [x, z] = lamp ? [lamp.headX, lamp.headZ] : HOME;
    this.stepOff(true);
    this.traveller.place(x, this.island.terrain.supportAt(x, z, 99).y, z, this.traveller.yaw);
    this.lantern.flame = 1;
    this.camera.snapTo(this.traveller, this.camera.yaw);
    this.hud.toast(title, note);
  }

  notice() {
    const news = this.discoveries.update(this.traveller);
    if (news.place) {
      this.sound.play('place');
      this.hud.toast(news.place.name, news.place.note);
      this.lantern.flame = 1;
    }
    if (news.spark) {
      this.sound.play('spark');
      this.lantern.capacity += 0.04;
      this.lantern.flame = 1;
      this.burst(news.spark.x, news.spark.y, news.spark.z, [1, 0.8, 0.35], 16, 4);
      this.hud.toast('A spark of old light', `${this.discoveries.sparkCount} of ${this.discoveries.sparks.length}. Your lantern burns longer.`);
    }
  }

  // ---- things you can do with E ----

  interact(dt) {
    const { traveller, input, journey } = this;
    if (this.craft) {
      this.hud.prompt('');
      if (input.hit('KeyE')) this.stepOff();
      return;
    }
    const act = traveller.mode === 'glide' ? null : this.findAction();
    if (!act) {
      this.holding = 0;
      this.hud.prompt('');
      return;
    }
    if (act.hold) {
      this.holding = input.held('KeyE') ? this.holding + dt : Math.max(0, this.holding - dt * 3);
      this.hud.prompt(`<kbd>E</kbd> ${act.text}`, this.holding / KINDLE_SECONDS);
      if (this.holding >= KINDLE_SECONDS) {
        this.holding = 0;
        act.run();
      }
      return;
    }
    this.holding = 0;
    this.hud.prompt(act.run ? `<kbd>E</kbd> ${act.text}` : act.text);
    if (act.run && input.hit('KeyE')) act.run();
    if (journey.finished && this.routes) this.routes = null;
  }

  findAction() {
    const { traveller, journey, discoveries, lamps } = this;
    const near = (o, reach) => Math.hypot(o.x - traveller.x, o.z - traveller.z) < reach && Math.abs((o.y ?? traveller.y) - traveller.y) < 5;
    const person = this.folk.nearest(traveller.x, traveller.z);
    if (person) return { text: `Talk to ${person.name}`, run: () => this.talk(person) };
    const lamp = lamps.list.find((l) => !l.lit && near(l, 4.2));
    if (lamp) {
      const obstacle = journey.obstacle(lamp.id);
      return obstacle ? { text: obstacle } : { text: `Hold to light ${lamp.name}`, hold: true, run: () => this.kindle(lamp) };
    }
    const cap = discoveries.caps.findIndex((c, i) => !journey.gathered[i] && near(c, 2.8));
    if (cap >= 0) {
      return { text: 'Gather the glowcaps', run: () => {
        journey.gather(cap);
        this.sound.play('pick');
        this.burst(discoveries.caps[cap].x, discoveries.caps[cap].y + 1, discoveries.caps[cap].z, [0.3, 1, 0.8], 14, 3);
        this.hud.toast(`Glowcaps ${journey.gatheredCount} of ${discoveries.caps.length}`, 'For the Elder Bough');
        this.refreshRoutes(true);
      } };
    }
    if (!discoveries.lensTaken && near(discoveries.lens, 3.2)) {
      return { text: 'Lift the giant\'s lens', run: () => {
        journey.fetchedLens();
        this.sound.play('spark');
        this.hud.toast('The giant\'s lens', 'Carry it east to the Patient Giant');
        this.refreshRoutes(true);
      } };
    }
    const craft = [this.rover, ...this.skiffs].filter((c) => c.available && Math.hypot(c.x - traveller.x, c.z - traveller.z) < 4.6)[0];
    if (craft) return { text: craft.kind === 'rover' ? 'Ride the windrover' : 'Take the skiff', run: () => this.board(craft) };
    if (near(this.rover, 4)) return { text: 'Maud keeps the windrover for whoever lights the mill' };
    return null;
  }

  board(craft) {
    this.craft = craft;
    craft.speed = 0;
    this.sound.play('mount');
    this.carryRider();
  }

  stepOff(silently = false) {
    const { craft, traveller, island } = this;
    if (!craft) return;
    this.craft = null;
    const spot = findFooting(craft, island) ?? { x: craft.x + Math.cos(craft.yaw) * 1.8, z: craft.z - Math.sin(craft.yaw) * 1.8, y: craft.kind === 'skiff' ? -0.4 : craft.y };
    craft.speed *= 0.2;
    traveller.place(spot.x, spot.y, spot.z, craft.yaw);
    if (!silently) this.sound.play('mount');
  }

  /** Call the right craft to your side: a skiff if you are in the water, otherwise the windrover. */
  whistle() {
    const { traveller, island, rover, sound } = this;
    if (this.craft || traveller.mode === 'glide') return;
    const { terrain, solids } = island;
    if (traveller.mode === 'swim') {
      const skiff = this.skiffs.slice().sort((a, b) => Math.hypot(a.x - traveller.x, a.z - traveller.z) - Math.hypot(b.x - traveller.x, b.z - traveller.z))[0];
      for (let i = 0; i < 16; i += 1) {
        const a = traveller.yaw + i * 0.785, r = 3.2 + Math.floor(i / 8) * 3;
        const x = traveller.x + Math.sin(a) * r, z = traveller.z + Math.cos(a) * r;
        if (terrain.heightAt(x, z) > -0.9) continue;
        skiff.place(x, z, traveller.yaw);
        sound.play('whistle');
        return;
      }
    }
    if (!rover.available) {
      this.hud.toast('No answer', 'The windrover is Maud\'s to give');
      return;
    }
    sound.play('whistle');
    for (let i = 0; i < 24; i += 1) {
      const a = traveller.yaw + 2.2 + i * 0.7, r = 4.5 + i * 0.35;
      const x = traveller.x + Math.sin(a) * r, z = traveller.z + Math.cos(a) * r;
      const support = terrain.supportAt(x, z, traveller.y + 1);
      if (support.y < 1 || Math.abs(support.y - traveller.y) > 3 || (!support.deck && terrain.steepnessAt(x, z) > 0.5) || solids.resolve({ x, z }, 1.6) > 0) continue;
      rover.place(x, z, traveller.yaw, terrain);
      rover.y = support.y;
      return;
    }
    const road = island.wayfinder.nearestRoad(traveller.x, traveller.z);
    rover.place(road.x, road.z, traveller.yaw, terrain);
    this.hud.toast('It cannot reach you here', 'The windrover waits on the nearest road');
  }

  talk(person) {
    const task = this.journey.talkedTo(person.id);
    let lines = this.folk.linesFor(person, task ? 'task' : this.journey.finished ? 'done' : 'idle').slice();
    if (!task) {
      const spark = this.discoveries.hint(person.x, person.z);
      if (spark) lines = [...lines, 'And I saw something glitter out there. I have marked it on your map.'];
    }
    this.speech = { person, lines, at: 0 };
    this.sound.play('talk');
    this.setScene('talk');
    this.hud.speak(person.name, lines[0]);
    this.refreshRoutes(true);
  }

  converse() {
    if (!this.input.hit('KeyE', 'Space', 'Enter')) return;
    this.speech.at += 1;
    const { person, lines, at } = this.speech;
    if (at < lines.length) {
      this.sound.play('talk');
      this.hud.speak(person.name, lines[at]);
      return;
    }
    this.hud.speak('', null);
    this.speech = null;
    this.setScene('playing');
  }

  kindle(lamp) {
    this.lamps.kindle(lamp.id);
    const task = this.journey.complete(lamp.id, this.traveller.x, this.traveller.z);
    this.grant(lamp.id);
    this.lantern.flame = 1;
    this.sound.lampsLit = this.lamps.litCount;
    this.sound.play('kindle');
    this.camera.shake = 1;
    this.vista = 7;
    this.camera.overlook = lamp.overlook;
    this.burst(lamp.x, lamp.y + 2, lamp.z, [1, 0.65, 0.25], 40, 9);
    this.hud.fanfare(`Colour returns: ${this.lamps.litCount} of ${this.lamps.list.length} great lamps lit`, `${lamp.name} burns again`, task.rewardText);
    if (lamp.id === 'spire') this.endingIn = 9;
    else if (this.outerLampsLit()) this.hud.queue.push(['The causeway is rising', 'The Hearth Spire waits in the middle of the lake']);
    this.refreshRoutes(true);
    saveJourney(this);
  }

  /** The lasting gift that comes with each lamp. */
  grant(id) {
    const gifts = {
      windmill: () => { this.rover.available = true; },
      bough: () => { this.lantern.capacity += 0.5; },
      colossus: () => { this.traveller.breathLimit = 1.5; },
      gullstone: () => { this.skiffs.forEach((s) => { s.swift = 1.33; }); },
      hollowhorn: () => { this.traveller.hasKite = true; },
      spire: () => {},
    };
    gifts[id]();
  }

  travelTo(lamp) {
    this.stepOff(true);
    this.traveller.place(lamp.x + 2.6, this.island.terrain.heightAt(lamp.x + 2.6, lamp.z + 2), lamp.z + 2, this.camera.yaw);
    this.camera.snapTo(this.traveller, this.camera.yaw);
    this.fade = 0;
    this.sound.play('unfurl');
    this.hud.toast(lamp.name, 'You step out of the lamplight');
    this.refreshRoutes(true);
    this.setScene('playing');
  }

  raiseCauseway(raised) {
    const { causeway } = this.island.terrain;
    causeway.raised = raised;
    this.island.wayfinder.openCauseway();
  }

  moveCauseway(dt) {
    const { causeway } = this.island.terrain;
    if (this.outerLampsLit() && causeway.raised < 1) {
      causeway.raised = Math.min(1, causeway.raised + dt / 7);
      if (causeway.raised === 1) {
        this.raiseCauseway(1);
        this.refreshRoutes(true);
      }
    }
  }

  // ---- the way there ----

  goal() {
    if (this.waypoint) return this.waypoint;
    if (this.journey.finished) return null;
    return this.journey.target(this.traveller.x, this.traveller.z);
  }

  refreshRoutes(now, dt = 0) {
    this.routeAge += dt;
    this.trailAge += dt;
    if (!now && this.routeAge < 0.4) return;
    this.routeAge = 0;
    const goal = this.goal();
    const { x, z } = this.traveller;
    if (this.waypoint && Math.hypot(goal[0] - x, goal[1] - z) < 6) {
      this.waypoint = null;
      this.hud.toast('You reached your pin');
      this.refreshRoutes(true);
      return;
    }
    const { wayfinder } = this.island;
    this.routes = goal && wayfinder.compare(x, z, ...goal);
    this.ways = waysThere(this, goal);
    this.layTrail();
  }

  /** Lay the glowing trail along the next stretch of the chosen route, draped over ground and bridges. */
  layTrail() {
    const { terrain } = this.island;
    const line = [];
    if (this.routes && this.traveller.mode !== 'glide') {
      const { points } = this.routes[this.routeMode];
      let length = 0;
      let [px, pz] = points[0];
      let level = this.traveller.y;
      for (let i = 1; i < points.length && length < TRAIL_LENGTH; i += 1) {
        const [qx, qz] = points[i];
        const d = Math.hypot(qx - px, qz - pz);
        if (d < 0.5) continue;
        const steps = Math.ceil(d / 2);
        for (let k = 0; k < steps; k += 1) {
          const x = px + ((qx - px) * k) / steps, z = pz + ((qz - pz) * k) / steps;
          level = Math.max(terrain.supportAt(x, z, Math.max(level + 2.5, 5)).y, 0.12);
          line.push([x, level + 0.13, z]);
        }
        length += d;
        px = qx; pz = qz;
      }
    }
    this.renderer.glows.setTrail(line);
  }

  routeLines(full) {
    if (!this.routes) return [];
    const { road, trail } = this.routes;
    const main = this.routes[this.routeMode], other = this.routeMode === 'road' ? trail : road;
    const lines = [{ points: main.points }];
    if (full && road !== trail) lines.unshift({ points: other.points, dashed: true, faint: true });
    return lines;
  }

  craftOnMap() { return [this.rover, ...this.skiffs].filter((c) => c.available && c !== this.craft); }

  placeName() {
    const { x, z } = this.traveller;
    const near = LANDMARKS.find((l) => this.discoveries.found.has(l.id) && Math.hypot(l.x - x, l.z - z) < l.found + 12);
    if (near) return near.name;
    let best = null, distance = 9;
    for (const way of this.island.terrain.ways) for (const s of way.samples) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < distance) { distance = d; best = way.name; }
    }
    if (best) return best;
    if (this.island.terrain.heightAt(x, z) < 0) return Math.hypot(x, z) < 190 ? 'Hearth Lake' : 'Open water';
    if (x > 280 && z < 160) return 'The Red Terraces';
    if (x < -270 && z > -270 && z < 200) return 'Mossgrave Wood';
    if (z < -240) return 'Hollowhorn Moor';
    return 'Candlewick Meadows';
  }

  // ---- showing it ----

  driftOverIsland() {
    const a = this.time * 0.025 + 0.35;
    this.camera.fov = 1.0;
    this.camera.aim([Math.sin(a) * 330 + 30, 74, Math.cos(a) * 330 + 60], [-Math.cos(a) * 60, 52, Math.sin(a) * 60]);
    this.dawn = 1;
  }

  circleSpire(dt) {
    this.dawn = ease(this.dawn, 1, 0.6, dt);
    this.lamps.update(dt);
    this.moveCauseway(dt);
    const a = this.time * 0.045;
    this.camera.fov = 1.05;
    this.camera.aim([Math.sin(a) * 250, 62, Math.cos(a) * 250], [Math.cos(a) * 70, 54, -Math.sin(a) * 70]);
  }

  burst(x, y, z, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * 6.283, up = Math.random();
      this.sparkles.push({ x, y, z, vx: Math.sin(a) * speed * (1 - up * 0.6), vy: up * speed * 1.2 + 1.5, vz: Math.cos(a) * speed * (1 - up * 0.6), life: 1, fade: 0.5 + Math.random() * 0.6, colour });
    }
  }

  animate(dt) {
    const { traveller, time } = this;
    this.folk.update(dt, time, traveller);
    this.discoveries.animate(time);
    for (const craft of [this.rover, ...this.skiffs]) craft.pose(time);
    traveller.pose(time, this.craft?.seat ?? null, this.craft?.seatAt);
    for (const part of this.moving) {
      const root = compose(part.at[0], part.at[1], part.at[2], part.yaw);
      part.matrix = multiply(root, part.kind === 'sails' ? compose(0, 0, 0, 0, 0, time * (this.lamps.byId('windmill').lit ? 0.7 : 0.22)) : compose(0, Math.sin(time * 0.5) * 1.5, 0, time * 0.12));
    }
    this.causewayModel.matrix = compose(0, (this.island.terrain.causeway.raised - 1) * 11.5, 0);
    for (const s of this.sparkles) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.vy -= 5 * dt;
      s.life -= s.fade * dt;
    }
    this.sparkles = this.sparkles.filter((s) => s.life > 0);
    const water = this.island.terrain.heightAt(traveller.x, traveller.z);
    this.sound.update({ speed: traveller.speed, mode: traveller.mode, height: traveller.y, nearWater: clamp(1 - water / 7, 0, 1), restored: this.lamps.restoredAt(traveller.x, traveller.z), playing: this.scene !== 'paused' });
  }

  drawGlows() {
    const { glows } = this.renderer;
    const { eye } = this.camera;
    const { traveller, lantern, time } = this;
    glows.clear();
    this.lamps.draw(glows, time, eye);
    this.wayside.draw(glows, time, eye, (x, z) => this.lamps.restoredAt(x, z));
    this.discoveries.draw(glows, time);
    const [lx, ly, lz] = traveller.lantern;
    const flicker = 0.9 + 0.1 * Math.sin(time * 13);
    glows.add(GLOW.HALO, lx, ly, lz, (0.6 + lantern.flame * 0.7) * flicker, 1.2 * flicker * (0.6 + lantern.flame * 0.7), [1, 0.62, 0.24], 0.25 + lantern.flame * 0.6);
    for (const s of this.sparkles) glows.add(GLOW.HALO, s.x, s.y, s.z, 0.45 * s.life, 0.45 * s.life, s.colour, 1.6 * s.life);
    const active = this.journey.activeId, lamp = this.lamps.byId(active);
    if (!lamp.lit && this.scene !== 'title') glows.add(GLOW.BEAM, lamp.fire[0], lamp.fire[1] + 150, lamp.fire[2], 3.4, 150, [1, 0.42, 0.16], 0.16);
  }

  draw() {
    this.drawGlows();
    const showcase = this.scene === 'title';
    const lamps = showcase ? this.lamps.list.map((l) => ({ x: l.x, z: l.z, radius: l.reach })) : this.lamps.list;
    const models = [...this.fixtures, ...this.braziers, ...this.moving, ...this.folk.models, ...this.discoveries.models, ...this.rover.models, ...this.skiffs.flatMap((s) => s.models), ...Object.values(this.traveller.models)];
    this.renderer.render(this.camera.lens([this.traveller.x, this.traveller.y, this.traveller.z]), { models, lamps, dawn: Math.min(1, this.dawn + this.clearing * 0.45), time: this.time, fade: this.fade });
  }

  summary() {
    const minutes = Math.floor(this.clock / 60), seconds = Math.floor(this.clock % 60);
    return [['Time on the road', `${minutes}:${String(seconds).padStart(2, '0')}`], ['Distance travelled', `${(this.walked / 1000).toFixed(1)} km`], ['Places found', `${this.discoveries.found.size} of ${LANDMARKS.length}`], ['Old sparks', `${this.discoveries.sparkCount} of ${this.discoveries.sparks.length}`], ['Road lamps lit', `${this.wayside.litCount} of ${this.wayside.posts.length}`]];
  }
}
