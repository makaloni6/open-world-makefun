// The living things: townsfolk who set tasks and share rumours, sheep that amble, gulls that wheel over the coast.
import { angleDelta, compose, ease, easeAngle, multiply } from '../core/math.js';
import { makeRandom } from '../core/noise.js';
import { gullBody, gullWing, sheep, townsperson } from '../models/travellers.js';

const FOLK = [
  { id: 'maud', name: 'Elder Maud', at: [7, 489], coat: 0x4f6f9e, hat: 0x2d3a55, elder: true, lines: {
    task: ['Wren! Every lamp on the moor went out last night, and the colour went with them.', 'Take this ember to the bowl at Wick Mill, up the lane. Where a great lamp burns, the Grey cannot lie.', 'Keep to the road and the little lamps will feed your lantern. Cut across the dark and it burns down.'],
    idle: ['Four lamps ring the island. Light them in whatever order your legs prefer.', 'When the outer four and the mill all burn, the lake will remember its causeway.'],
    done: ['Look at it, Wren. I had forgotten the hills were green.'],
  } },
  { id: 'odo', name: 'Odo the Ferryman', at: [404, 462], coat: 0x2f8f88, hat: 0xc4553d, lines: {
    task: ['Gullstone? Take the blue skiff at the end of my jetty. She steers like a spoon but she floats.', 'Mind the wind arrow: run before it and you will fairly fly.'],
    idle: ['There are skiffs on the lake shore and by the Whale, too. Nobody minds. Bring them back or do not.'],
    done: ['A light at Gullstone again! I can throw away my candle.'],
  } },
  { id: 'bram', name: 'Bram the Woodreeve', at: [-398, 18], coat: 0x6b8a3a, hat: 0x5a4030, lines: {
    idle: ['Glowcaps grow where the Bough drops its shade. Three will do. Look for the green shine.', 'The road goes round by the ford. The Heron Way is shorter, if your lantern is full.'],
    done: ['The Bough woke up humming. Do you hear it?'],
  } },
  { id: 'ines', name: 'Ines, Surveyor', at: [243, 243], coat: 0xe0a53a, hat: 0xf4ead4, lines: {
    idle: ['Oldwater was three kilometres long once. I have measured what is left: six arches and a lens.', 'The Giant dropped that lens. It has been patient about it.'],
    done: ['I shall have to colour in my maps again. How wonderful.'],
  } },
  { id: 'tam', name: 'Tam of the Terraces', at: [418, -30], coat: 0xb5553c, hat: 0xe8c07a, lines: {
    idle: ['Gorge Cut is the quick way back to the lake. No lamps in there, mind.', 'Follow the Organ Road if you like a view with your vertigo.'],
    done: ['It blinked. The Giant blinked. I will swear to it.'],
  } },
  { id: 'oriel', name: 'Oriel, Stargazer', at: [-46, -447], coat: 0x7a5aa8, hat: 0x3f5f8a, lines: {
    idle: ['With a kitewing you could reach any lamp from up here. The warm air over a lit one will carry you higher.', 'Count your lamps from the rail. It is the best view of your own work anyone ever had.'],
    done: ['I can see morning from here. It is coming in over the sea.'],
  } },
  { id: 'pell', name: 'Pell the Shepherd', at: [-60, 392], coat: 0xd8c8a8, hat: 0x6b8a3a, lines: {
    idle: ['I lost a sheep up the Millers Cut and found something shining instead.'],
    done: ['The sheep are white! I had honestly forgotten.'],
  } },
  { id: 'hesper', name: 'Hesper the Netmender', at: [-94, 213], coat: 0xf0c04a, hat: 0x2f6f8f, lines: {
    idle: ['That tower in the lake is the Hearth Spire. It was lit first, so it wants to be lit last.', 'Light the five lamps round the island and the causeway will come up under it.'],
    done: ['The fish have gone gold again. I am letting them off, just for today.'],
  } },
  { id: 'corin', name: 'Corin the Orchardkeeper', at: [216, 78], coat: 0x3f8f5a, hat: 0xf0cf6a, lines: {
    idle: ['Grey apples taste of nothing at all. Bring the colour back and I will save you the first red one.', 'Leave the road for the trails if you are in a hurry. Only watch your flame.'],
    done: ['Red! Look at them, Wren. Every one of them red.'],
  } },
  { id: 'nib', name: 'Nib, Kite Mender', at: [-112, 466], coat: 0xd9527a, hat: 0xfff0c8, lines: {
    idle: ['The windrover goes twice as fast with the wind behind it. Watch the little arrow.', 'Oriel keeps a kitewing up on Hollowhorn. I sewed that one, so be nice to it.'],
    done: ['Now everyone will want kites. I had better get sewing.'],
  } },
];

export class Townsfolk {
  constructor(props, terrain) {
    const random = makeRandom(612);
    this.terrain = terrain;
    this.people = FOLK.map((f) => {
      const [x, z] = f.at;
      return { ...f, x, z, y: terrain.heightAt(x, z), yaw: random() * 6, home: random() * 6, next: 0, model: { mesh: props.upload(townsperson(f.coat, f.hat, f.elder)), matrix: compose(0, 0, 0), vivid: 0.65 } };
    });
    const wool = props.upload(sheep());
    this.sheep = [];
    for (const [cx, cz, n] of [[-75, 385, 7], [80, 440, 5], [-260, 380, 5], [120, 330, 5], [-320, -330, 4], [-238, -58, 6], [-150, 190, 4], [186, 142, 5]]) {
      for (let i = 0; i < n; i += 1) {
        const x = cx + (random() - 0.5) * 36, z = cz + (random() - 0.5) * 36;
        this.sheep.push({ x, z, y: terrain.heightAt(x, z), yaw: random() * 6, cx, cz, walk: 0, rest: random() * 6, hop: 0, model: { mesh: wool, matrix: compose(0, 0, 0) } });
      }
    }
    const body = props.upload(gullBody()), wing = props.upload(gullWing());
    this.gulls = [];
    for (const [cx, cy, cz, r, n] of [[430, 26, 500, 34, 6], [560, 48, 590, 26, 7], [-560, 24, 330, 30, 5], [0, 60, 40, 60, 6]]) {
      for (let i = 0; i < n; i += 1) {
        this.gulls.push({ cx, cy: cy + random() * 10, cz, r: r * (0.6 + random() * 0.7), a: random() * 6.283, pace: 0.16 + random() * 0.14, parts: [body, wing, wing].map((mesh) => ({ mesh, matrix: compose(0, 0, 0) })) });
      }
    }
    this.random = random;
    this.models = [...this.people.map((p) => p.model), ...this.sheep.map((s) => s.model), ...this.gulls.flatMap((g) => g.parts)];
  }

  nearest(x, z, reach = 3.4) {
    return this.people.find((p) => Math.hypot(p.x - x, p.z - z) < reach) ?? null;
  }

  linesFor(person, kind) { return person.lines[kind] ?? person.lines.idle; }

  update(dt, time, traveller) {
    for (const p of this.people) {
      const dx = traveller.x - p.x, dz = traveller.z - p.z;
      const near = Math.hypot(dx, dz) < 9;
      p.yaw = easeAngle(p.yaw, near ? Math.atan2(dx, dz) : p.home, 4, dt);
      const nod = Math.sin(time * 1.7 + p.home) * 0.02;
      p.model.matrix = compose(p.x, p.y, p.z, p.yaw, nod, nod * 0.7);
    }
    for (const s of this.sheep) this.amble(s, dt, time, traveller);
    for (const g of this.gulls) {
      g.a += g.pace * dt;
      const x = g.cx + Math.cos(g.a) * g.r, z = g.cz + Math.sin(g.a) * g.r;
      const y = g.cy + Math.sin(time * 0.6 + g.r) * 3;
      const flap = Math.sin(time * 7 + g.r) * (Math.sin(time * 0.5 + g.r) > 0 ? 0.55 : 0.08) + 0.12;
      const root = compose(x, y, z, -g.a, 0, 0.35, 1.25);
      g.parts[0].matrix = root;
      g.parts[1].matrix = multiply(root, compose(0, 0, 0, 0, 0, flap));
      g.parts[2].matrix = multiply(root, compose(0, 0, 0, Math.PI, 0, flap));
    }
  }

  amble(s, dt, time, traveller) {
    const away = Math.hypot(s.x - traveller.x, s.z - traveller.z);
    if (away > 220) {
      s.model.hidden = true;
      return;
    }
    s.model.hidden = false;
    const startled = away < (traveller.speed > 7 ? 9 : 3);
    s.rest -= dt;
    if (s.rest < 0) {
      s.walk = s.walk > 0 ? 0 : 0.7;
      s.rest = 2 + this.random() * 5;
      const homeward = Math.atan2(s.cx - s.x, s.cz - s.z);
      s.turn = Math.hypot(s.cx - s.x, s.cz - s.z) > 20 ? homeward : s.yaw + (this.random() - 0.5) * 2.4;
    }
    if (startled) s.turn = Math.atan2(s.x - traveller.x, s.z - traveller.z);
    s.pace = ease(s.pace ?? 0, startled ? 5.5 : s.walk, 5, dt);
    s.yaw += angleDelta(s.yaw, s.turn ?? s.yaw) * Math.min(1, dt * (startled ? 7 : 1.5));
    const x = s.x + Math.sin(s.yaw) * s.pace * dt, z = s.z + Math.cos(s.yaw) * s.pace * dt;
    if (this.terrain.heightAt(x, z) > 2.2) { s.x = x; s.z = z; }
    s.y = this.terrain.heightAt(s.x, s.z);
    const hop = Math.abs(Math.sin(time * 9 + s.cx)) * Math.min(0.22, s.pace * 0.05);
    s.model.matrix = compose(s.x, s.y + hop, s.z, s.yaw, s.pace < 0.2 ? 0.05 + Math.sin(time * 0.8 + s.x) * 0.04 : 0);
  }
}
