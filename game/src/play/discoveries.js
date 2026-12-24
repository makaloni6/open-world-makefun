// What the island hides: named places to come upon, sparks of old light off the beaten road, glowcaps and the lens.
import { GLOWCAPS, LANDMARKS, LENS_AT, SPARKS } from '../world/atlas.js';
import { MeshBuilder } from '../render/meshBuilder.js';
import { compose } from '../core/math.js';
import { GLOW } from '../render/glowRenderer.js';

function sparkModel() {
  const b = new MeshBuilder();
  b.paint(0xffd66b, 0.75).column(0, 0.28, 0.42, 6).at(0, 0.42, 0, {}, (m) => m.column(0.28, 0, 0.62, 6));
  return b.build();
}

function glowcapModel() {
  const b = new MeshBuilder();
  for (const [x, z, s] of [[0, 0, 1], [0.5, 0.25, 0.62], [-0.38, 0.36, 0.5]]) {
    b.at(x, 0, z, { scale: s }, (m) => m.paint(0xf2ead2).column(0.14, 0.1, 0.75, 6).paint(0x62e8c8, 0.7).at(0, 0.65, 0, {}, (n) => n.column(0.52, 0.12, 0.38, 8)));
  }
  return b.build();
}

function lensModel() {
  const b = new MeshBuilder();
  b.paint(0x9a9088).column(0.8, 0.65, 0.8, 7);
  b.at(0, 1.55, 0, { pitch: Math.PI / 2 }, (m) => m.at(0, -0.08, 0, {}, (n) => n.paint(0xe0aa3e).column(0.72, 0.72, 0.16, 12).paint(0xff9a5c, 0.8).at(0, -0.04, 0, {}, (o) => o.column(0.55, 0.55, 0.24, 12))));
  return b.build();
}

export class Discoveries {
  constructor(props, terrain, journey) {
    this.journey = journey;
    this.found = new Set();
    this.hinted = new Set();
    const ground = (x, z) => terrain.supportAt(x, z, 99).y;
    const mesh = props.upload(sparkModel()), cap = props.upload(glowcapModel());
    this.sparks = SPARKS.map(([x, z]) => ({ x, z, y: Math.max(ground(x, z), 0) + 0.9, taken: false, model: { mesh, matrix: compose(0, 0, 0) } }));
    this.caps = GLOWCAPS.map(([x, z]) => ({ x, z, y: ground(x, z), model: { mesh: cap, matrix: compose(x, ground(x, z), z, x, 0, 0, 1.25) } }));
    this.lens = { x: LENS_AT[0], z: LENS_AT[1], y: ground(...LENS_AT), model: { mesh: props.upload(lensModel()), matrix: compose(LENS_AT[0], ground(...LENS_AT), LENS_AT[1], 0.6) } };
    this.models = [...this.sparks, ...this.caps, this.lens].map((o) => o.model);
  }

  get sparkCount() { return this.sparks.filter((s) => s.taken).length; }
  get lensTaken() { return this.journey.progress.colossus > 0; }

  /** Notice what is close by: returns { place } for a landmark just discovered and { spark } for a spark just caught. */
  update(traveller) {
    const news = {};
    for (const place of LANDMARKS) {
      if (this.found.has(place.id) || Math.hypot(place.x - traveller.x, place.z - traveller.z) > place.found) continue;
      this.found.add(place.id);
      news.place = place;
    }
    this.sparks.forEach((s, i) => {
      if (s.taken || Math.hypot(s.x - traveller.x, s.z - traveller.z) > 2.4 || Math.abs(s.y - traveller.y) > 4) return;
      s.taken = true;
      this.hinted.delete(i);
      news.spark = s;
    });
    return news;
  }

  /** Mark the nearest unfound spark on the map; townsfolk do this when you talk to them. */
  hint(x, z) {
    let best = -1, near = Infinity;
    this.sparks.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!s.taken && !this.hinted.has(i) && d < near) { near = d; best = i; }
    });
    if (best < 0) return null;
    this.hinted.add(best);
    return this.sparks[best];
  }

  animate(time) {
    for (const s of this.sparks) {
      s.model.hidden = s.taken;
      if (!s.taken) s.model.matrix = compose(s.x, s.y + Math.sin(time * 2 + s.x) * 0.15, s.z, time * 1.4 + s.z);
    }
    this.caps.forEach((c, i) => { c.model.hidden = this.journey.gathered[i]; });
    this.lens.model.hidden = this.lensTaken;
  }

  draw(glows, time) {
    for (const s of this.sparks) {
      if (s.taken) continue;
      const pulse = 0.8 + 0.2 * Math.sin(time * 3 + s.x);
      glows.add(GLOW.HALO, s.x, s.y + 0.5, s.z, 2.1 * pulse, 2.1 * pulse, [1, 0.75, 0.3], 0.7);
      glows.add(GLOW.BEAM, s.x, s.y + 6, s.z, 0.35, 7, [1, 0.8, 0.4], 0.35);
    }
    this.caps.forEach((c, i) => {
      if (!this.journey.gathered[i]) glows.add(GLOW.HALO, c.x, c.y + 1, c.z, 3.2, 3.2, [0.25, 1, 0.75], 0.55);
    });
    if (!this.lensTaken) glows.add(GLOW.HALO, this.lens.x, this.lens.y + 1.55, this.lens.z, 3, 3, [1, 0.6, 0.3], 0.6);
  }
}
