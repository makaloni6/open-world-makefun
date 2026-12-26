// Roads, trails, bridges and the way-finding over them. Turns the control points in atlas.js into sampled
// paths with a smooth height profile, spans water with bridges, and answers "which way to the lamp?".
import { WAYS } from './atlas.js';
import { clamp, smoothstep } from '../core/math.js';

const SAMPLE_STEP = 4;
const DECK_HEIGHT = 6.4;
const OFF_PATH = 2.6;
export const HALF_WIDTH = { road: 3.6, trail: 1.5, causeway: 4.2, sea: 0 };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

function sampleSpline(points) {
  const dense = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < 40; k += 1) dense.push([catmull(a[0], b[0], c[0], d[0], k / 40), catmull(a[1], b[1], c[1], d[1], k / 40)]);
  }
  dense.push(points[points.length - 1]);
  let length = 0;
  const at = dense.map((p, i) => (i === 0 ? 0 : (length += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]))));
  const count = Math.max(2, Math.round(length / SAMPLE_STEP));
  const out = [];
  let j = 0;
  for (let i = 0; i <= count; i += 1) {
    const want = (length * i) / count;
    while (j < dense.length - 2 && at[j + 1] < want) j += 1;
    const f = clamp((want - at[j]) / (at[j + 1] - at[j] || 1), 0, 1);
    out.push({ x: dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f, z: dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f, y: 0, bridge: false });
  }
  return out;
}

/** Spread any pitch too steep to walk back along the trail, leaving both ends and any road crossings where they are. */
function easeGrade(samples, last) {
  const rise = 0.6 * SAMPLE_STEP;
  for (let n = 0; n < 400; n += 1) {
    for (let i = 1; i <= last; i += 1) {
      const a = samples[i - 1], b = samples[i], over = Math.abs(b.y - a.y) - rise;
      if (over <= 0) continue;
      const nudge = (over / 2) * Math.sign(b.y - a.y);
      if (i > 1 && !a.bridge && !a.pinned) a.y += nudge;
      if (i < last && !b.bridge && !b.pinned) b.y -= nudge;
    }
  }
}

/** Sample every way and give it a height profile over the raw ground `baseHeight(x, z)`. */
export function layWays(baseHeight) {
  const roads = [];
  // A trail that meets or crosses a road has to do it at the road's height, not at the raw hillside's.
  const joinRoad = (s) => {
    for (const road of roads) for (const r of road) if (Math.hypot(r.x - s.x, r.z - s.z) < 4.5 && !r.bridge) Object.assign(s, { y: r.y, pinned: true });
  };
  return WAYS.map((way) => {
    const samples = sampleSpline(way.points);
    if (way.kind === 'sea') return { ...way, samples };
    if (way.kind === 'causeway') {
      samples.forEach((s) => { s.y = 4.6; s.bridge = true; });
      return { ...way, samples };
    }
    const last = samples.length - 1;
    const wet = samples.map((s) => baseHeight(s.x, s.z) < 1.0);
    samples.forEach((s, i) => {
      s.bridge = [-2, -1, 0, 1, 2].some((k) => wet[clamp(i + k, 0, last)]);
      s.y = s.bridge ? DECK_HEIGHT : Math.max(2.4, baseHeight(s.x, s.z));
    });
    if (way.kind === 'trail') samples.forEach(joinRoad);
    const passes = way.kind === 'road' ? 420 : 60;
    for (let n = 0; n < passes; n += 1) {
      let previous = samples[0].y;
      for (let i = 1; i < last; i += 1) {
        const here = samples[i].y;
        if (!samples[i].bridge && !samples[i].pinned) samples[i].y = (previous + here * 2 + samples[i + 1].y) / 4;
        previous = here;
      }
    }
    if (way.kind === 'road') roads.push(samples);
    else easeGrade(samples, last);
    return { ...way, samples };
  });
}

/** Press the road beds into the height grid and record, per cell, how far the nearest road and trail are. */
export function carveWays(ways, grid) {
  const { size, step, half, heights, roadDistance, trailDistance } = grid;
  const target = new Float32Array(size * size);
  const edge = new Float32Array(size * size).fill(1e6);
  const REACH = 26;
  for (const way of ways) {
    if (way.kind === 'sea' || way.kind === 'causeway') continue;
    const halfWidth = HALF_WIDTH[way.kind];
    const distances = way.kind === 'road' ? roadDistance : trailDistance;
    for (let i = 0; i < way.samples.length - 1; i += 1) {
      const a = way.samples[i], b = way.samples[i + 1];
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - REACH + half) / step));
      const x1 = Math.min(size - 1, Math.ceil((Math.max(a.x, b.x) + REACH + half) / step));
      const z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - REACH + half) / step));
      const z1 = Math.min(size - 1, Math.ceil((Math.max(a.z, b.z) + REACH + half) / step));
      const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz || 1;
      for (let gz = z0; gz <= z1; gz += 1) {
        for (let gx = x0; gx <= x1; gx += 1) {
          const px = gx * step - half, pz = gz * step - half;
          const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / len2, 0, 1);
          const d = Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
          const k = gz * size + gx;
          if (d < distances[k]) distances[k] = d;
          if (a.bridge || b.bridge) continue;
          const beyond = d - halfWidth;
          if (beyond < edge[k]) {
            edge[k] = beyond;
            target[k] = a.y + (b.y - a.y) * t;
          }
        }
      }
    }
  }
  for (let k = 0; k < heights.length; k += 1) {
    if (edge[k] > REACH) continue;
    const drop = Math.abs(target[k] - heights[k]);
    const shoulder = clamp(5 + drop * 1.1, 6, 20);
    const bed = target[k] - 0.05;
    heights[k] += (bed - heights[k]) * smoothstep(shoulder, 1.2, edge[k]);
  }
}

/** Group consecutive bridge samples into decks the player can stand on. */
export function collectBridges(ways) {
  const bridges = [];
  for (const way of ways) {
    if (way.kind === 'sea') continue;
    let run = null;
    way.samples.forEach((s, i) => {
      if (s.bridge) {
        if (!run) run = { kind: way.kind, name: way.name, half: HALF_WIDTH[way.kind], samples: i > 0 ? [way.samples[i - 1]] : [] };
        run.samples.push(s);
      }
      if (run && (!s.bridge || i === way.samples.length - 1)) {
        if (!s.bridge) run.samples.push(s);
        run.raised = way.kind === 'causeway' ? 0 : 1;
        const xs = run.samples.map((p) => p.x), zs = run.samples.map((p) => p.z);
        run.box = [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...zs) - 6, Math.max(...zs) + 6];
        bridges.push(run);
        run = null;
      }
    });
  }
  return bridges;
}

/** Height of the bridge deck over a point, or null where there is none. */
export function deckAt(bridges, x, z) {
  let best = null, bestDistance = Infinity;
  for (const bridge of bridges) {
    if (bridge.raised < 0.98 || x < bridge.box[0] || x > bridge.box[1] || z < bridge.box[2] || z > bridge.box[3]) continue;
    for (let i = 0; i < bridge.samples.length - 1; i += 1) {
      const a = bridge.samples[i], b = bridge.samples[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (d < bridge.half + 0.5 && d < bestDistance) {
        bestDistance = d;
        best = a.y + (b.y - a.y) * t;
      }
    }
  }
  return best;
}

/** Finds routes. Works outward from the goal once, so asking again from a new position is cheap. */
export class Wayfinder {
  constructor(ways, heightAt) {
    this.nodes = [];
    this.heightAt = heightAt;
    this.cache = new Map();
    this.causewayOpen = false;
    const joints = new Map();
    const nodeFor = (s, joint) => {
      const key = joint ? `${Math.round(s.x)},${Math.round(s.z)}` : null;
      if (key && joints.has(key)) return joints.get(key);
      const id = this.nodes.push({ x: s.x, z: s.z, links: [], dry: false }) - 1;
      if (key) joints.set(key, id);
      return id;
    };
    // Control points shared by two ways are junctions, wherever along the way they fall.
    const used = new Map();
    for (const way of ways) for (const p of way.points) used.set(`${p[0]},${p[1]}`, (used.get(`${p[0]},${p[1]}`) ?? 0) + 1);
    for (const way of ways) {
      const junctions = way.points.filter((p) => used.get(`${p[0]},${p[1]}`) > 1);
      const snapped = new Map();
      for (const p of junctions) {
        let best = 0, bestDistance = Infinity;
        way.samples.forEach((s, i) => {
          const d = Math.hypot(s.x - p[0], s.z - p[1]);
          if (d < bestDistance) { bestDistance = d; best = i; }
        });
        snapped.set(best, p);
      }
      let before = -1;
      way.samples.forEach((s, i) => {
        const p = snapped.get(i);
        const id = p ? nodeFor({ x: p[0], z: p[1] }, true) : nodeFor(s, false);
        if (way.kind === 'causeway' && i > 0) this.nodes[id].causeway = true;
        if (way.kind !== 'sea') this.nodes[id].dry = this.nodes[id].dry || way.kind !== 'causeway';
        if (before >= 0) {
          const length = Math.hypot(this.nodes[id].x - this.nodes[before].x, this.nodes[id].z - this.nodes[before].z);
          this.nodes[id].links.push({ to: before, length, kind: way.kind, name: way.name });
          this.nodes[before].links.push({ to: id, length, kind: way.kind, name: way.name });
        }
        before = id;
      });
    }
  }

  openCauseway() {
    this.causewayOpen = true;
    this.cache.clear();
  }

  /** What it costs to strike out across country: more than a path, far more up a crag or through deep water. */
  roughCost(ax, az, bx, bz) {
    const length = Math.hypot(bx - ax, bz - az);
    if (length > 160) return length * 9; // too far to survey for crags, so keep to the paths
    const steps = Math.max(1, Math.ceil(length / 5)), stride = length / steps;
    let cost = 0, before = this.heightAt(ax, az);
    for (let i = 1; i <= steps; i += 1) {
      const h = this.heightAt(ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps);
      const steep = Math.max(0, Math.abs(h - before) - stride * 0.3);
      cost += stride * (h < -1 ? 6 : OFF_PATH) + steep * 22;
      before = h;
    }
    return cost;
  }

  cost(link, mode) {
    if (link.kind === 'causeway' && !this.causewayOpen) return Infinity;
    if (link.kind === 'trail') return link.length * (mode === 'road' ? 5 : 1);
    return link.length;
  }

  /** Cost-to-goal from every node, worked outward from the goal. */
  field(goalX, goalZ, mode) {
    const key = `${Math.round(goalX)},${Math.round(goalZ)},${mode}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const cost = new Float64Array(this.nodes.length).fill(Infinity);
    const next = new Int32Array(this.nodes.length).fill(-1);
    // Every node can be where you leave the path and strike out for the goal; walking off the path costs more.
    this.nodes.forEach((n, i) => {
      if (!this.causewayOpen && n.causeway) return;
      cost[i] = this.roughCost(n.x, n.z, goalX, goalZ);
    });
    const open = this.nodes.map((_, i) => i).filter((i) => cost[i] < Infinity);
    while (open.length > 0) {
      let at = 0;
      for (let i = 1; i < open.length; i += 1) if (cost[open[i]] < cost[open[at]]) at = i;
      const id = open[at];
      open[at] = open[open.length - 1];
      open.pop();
      for (const link of this.nodes[id].links) {
        const c = cost[id] + this.cost(link, mode);
        if (c < cost[link.to]) {
          cost[link.to] = c;
          next[link.to] = id;
          if (!open.includes(link.to)) open.push(link.to);
        }
      }
    }
    const field = { cost, next };
    if (this.cache.size > 24) this.cache.clear();
    this.cache.set(key, field);
    return field;
  }

  /** The way from (x, z) to the goal: a list of points and its true length in metres. */
  route(x, z, goalX, goalZ, mode) {
    const straight = Math.hypot(goalX - x, goalZ - z);
    const direct = { points: [[x, z], [goalX, goalZ]], length: straight };
    if (straight < 36) return direct;
    const { cost, next } = this.field(goalX, goalZ, mode);
    let best = -1, bestCost = Infinity;
    this.nodes.forEach((n, i) => {
      if (Math.hypot(n.x - x, n.z - z) * OFF_PATH + cost[i] >= bestCost) return;
      const c = this.roughCost(x, z, n.x, n.z) + cost[i];
      if (c < bestCost) { bestCost = c; best = i; }
    });
    if (best < 0 || this.roughCost(x, z, goalX, goalZ) < bestCost) return direct;
    const points = [[x, z]];
    for (let id = best; id >= 0; id = next[id]) points.push([this.nodes[id].x, this.nodes[id].z]);
    points.push([goalX, goalZ]);
    const via = this.nameOf(best, next, mode);
    let length = 0;
    for (let i = 1; i < points.length; i += 1) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return { points, length, via };
  }

  /** What to call a route: the way it follows longest, or, for the trail, the longest trail that sets it apart. */
  nameOf(start, next, mode) {
    const metres = new Map();
    for (let id = start; next[id] >= 0; id = next[id]) {
      const link = this.nodes[id].links.find((l) => l.to === next[id]);
      const weight = mode === 'trail' && link.kind === 'trail' ? 20 : 1;
      metres.set(link.name, (metres.get(link.name) ?? 0) + link.length * weight);
    }
    return [...metres].sort((a, b) => b[1] - a[1])[0]?.[0];
  }

  /** Both ways of getting there. Where no trail saves any distance worth having, both are the road. */
  compare(x, z, goalX, goalZ) {
    const road = this.route(x, z, goalX, goalZ, 'road');
    const trail = this.route(x, z, goalX, goalZ, 'trail');
    return { road, trail: trail.length < road.length - 25 ? trail : road };
  }

  /** The nearest point on dry road, for calling a vehicle. */
  nearestRoad(x, z) {
    let best = null, bestDistance = Infinity;
    for (const n of this.nodes) {
      if (!n.dry || !n.links.some((l) => l.kind === 'road')) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestDistance) { bestDistance = d; best = n; }
    }
    return best;
  }
}
