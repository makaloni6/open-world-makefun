// Draws the island as a map, from the same painting and heights the world is made of. The round minimap and the
// full chart are both views of this one drawing, so roads, lamps, landmarks and you are always where they really are.
import { DOCKS, LANDMARKS, WORLD_HALF } from '../world/atlas.js';
import { PAINT_SIZE } from '../world/surface.js';
import { clamp } from '../core/math.js';

const SIZE = PAINT_SIZE;
const toSheet = (v) => ((v + WORLD_HALF) / (WORLD_HALF * 2)) * SIZE;

/** Little emblems, drawn about the origin in a box from -10 to 10. */
const EMBLEMS = {
  windmill: (c) => { c.fillRect(-3, 0, 6, 9); c.lineWidth = 2.6; for (const a of [0.6, 2.17]) { c.beginPath(); c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9 - 2); c.lineTo(-Math.cos(a) * 9, -Math.sin(a) * 9 - 2); c.stroke(); } },
  spire: (c) => { c.beginPath(); c.moveTo(0, -11); c.lineTo(4, 9); c.lineTo(-4, 9); c.fill(); c.fillRect(-6, 6, 12, 3); },
  bough: (c) => { c.fillRect(-1.8, 1, 3.6, 9); c.beginPath(); c.arc(-4, -2, 5, 0, 7); c.arc(4, -2, 5, 0, 7); c.arc(0, -6, 5, 0, 7); c.fill(); },
  colossus: (c) => { c.fillRect(-3, -10, 6, 6); c.fillRect(-6, -3, 12, 7); c.fillRect(-6, 4, 4, 6); c.fillRect(2, 4, 4, 6); },
  hollowhorn: (c) => { c.beginPath(); c.arc(0, 2, 7.5, Math.PI, 0); c.fill(); c.fillRect(-7.5, 3, 15, 5); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(8, -9); c.stroke(); },
  gullstone: (c) => { c.fillRect(-2.6, -5, 5.2, 14); c.fillRect(-4.5, -9, 9, 4); c.lineWidth = 1.8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 6, -7); c.lineTo(s * 11, -9); c.moveTo(s * 6, -5); c.lineTo(s * 11, -3); c.stroke(); } },
  candlewick: (c) => { for (const [x, y] of [[-5, 1], [4, -2]]) { c.fillRect(x - 3.5, y + 1, 7, 6); c.beginPath(); c.moveTo(x - 5.5, y + 1); c.lineTo(x, y - 5); c.lineTo(x + 5.5, y + 1); c.fill(); } },
  saltmere: (c) => { c.lineWidth = 2.4; c.beginPath(); c.arc(0, -7, 2.4, 0, 7); c.moveTo(0, -5); c.lineTo(0, 8); c.moveTo(-7, 2); c.quadraticCurveTo(-5, 8, 0, 8); c.quadraticCurveTo(5, 8, 7, 2); c.stroke(); },
  whale: (c) => { c.lineWidth = 2.2; for (let i = -2; i <= 2; i += 1) { c.beginPath(); c.arc(i * 4, 5, 8 - Math.abs(i) * 1.6, Math.PI * 1.05, Math.PI * 1.5); c.stroke(); } c.fillRect(-10, 4, 20, 2.4); },
  quorum: (c) => { for (const x of [-7, -1.7, 3.6]) c.fillRect(x, -5, 3.6, 13); c.fillRect(-8, -8, 11, 3); },
  organ: (c) => { [4, 9, 16, 12, 6].forEach((h, i) => c.fillRect(-9 + i * 3.7, 8 - h, 3, h)); },
  aqueduct: (c) => { c.lineWidth = 2.6; c.fillRect(-10, -7, 20, 3); for (const x of [-6, 0.4, 6.8]) { c.beginPath(); c.arc(x, 0, 3, Math.PI, 0); c.lineTo(x + 3, 8); c.moveTo(x - 3, 0); c.lineTo(x - 3, 8); c.stroke(); } },
};

export class IslandMap {
  constructor(terrain, painting) {
    this.terrain = terrain;
    [this.colour, this.grey] = this.paintSheets(terrain, painting);
    this.sheet = document.createElement('canvas');
    this.sheet.width = this.sheet.height = SIZE;
    this.sheetKey = '';
    this.stain = document.createElement('canvas');
    this.stain.width = this.stain.height = SIZE;
  }

  /** The island twice over: as the lamps show it, and as the Grey leaves it, pale land on a slate sea. */
  paintSheets(terrain, painting) {
    const sheets = [0, 1].map(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const c = canvas.getContext('2d');
      return { canvas, c, image: c.createImageData(SIZE, SIZE) };
    });
    const out = sheets[0].image.data, dull = sheets[1].image.data;
    for (let j = 0; j < SIZE; j += 1) {
      for (let i = 0; i < SIZE; i += 1) {
        const k = (j * SIZE + i) * 4;
        const x = ((i + 0.5) / SIZE) * WORLD_HALF * 2 - WORLD_HALF, z = ((j + 0.5) / SIZE) * WORLD_HALF * 2 - WORLD_HALF;
        const h = terrain.heightAt(x, z);
        if (h < 0) {
          const deep = clamp(-h / 14, 0, 1);
          const shore = h > -1.1 ? 1 : 0;
          out[k] = 104 - deep * 62 + shore * 90; out[k + 1] = 186 - deep * 72 + shore * 50; out[k + 2] = 196 - deep * 42 + shore * 38;
        } else {
          const dx = terrain.heightAt(x + 2.5, z) - terrain.heightAt(x - 2.5, z), dz = terrain.heightAt(x, z + 2.5) - terrain.heightAt(x, z - 2.5);
          const light = clamp(1.02 + (dx + dz) * -0.085, 0.5, 1.35);
          for (let n = 0; n < 3; n += 1) out[k + n] = painting[k + n] * light + 10;
        }
        const tone = out[k] * 0.3 + out[k + 1] * 0.55 + out[k + 2] * 0.15;
        for (let n = 0; n < 3; n += 1) dull[k + n] = h < 0 ? tone * 0.16 + [44, 54, 66][n] : tone * 0.5 + [52, 55, 62][n];
        out[k + 3] = dull[k + 3] = 255;
      }
    }
    return sheets.map(({ canvas, c, image }, i) => {
      c.putImageData(image, 0, 0);
      this.inkWays(c, terrain, i === 1);
      return canvas;
    });
  }

  inkWays(c, terrain, dull) {
    c.lineJoin = c.lineCap = 'round';
    const trace = (way) => {
      c.beginPath();
      way.samples.forEach((s, i) => (i ? c.lineTo(toSheet(s.x), toSheet(s.z)) : c.moveTo(toSheet(s.x), toSheet(s.z))));
      c.stroke();
    };
    for (const way of terrain.ways) {
      if (way.kind === 'causeway') continue;
      c.setLineDash(way.kind === 'road' ? [] : way.kind === 'trail' ? [5, 5] : [2, 7]);
      if (way.kind === 'road') { c.strokeStyle = dull ? '#3a3d45' : '#7a5b3c'; c.lineWidth = 10; trace(way); }
      c.strokeStyle = way.kind === 'road' ? (dull ? '#cfc9bd' : '#ffe9bb') : way.kind === 'trail' ? (dull ? '#2a2b31' : '#5c3f28') : '#f2fbff';
      c.lineWidth = way.kind === 'road' ? 6.5 : 3.4;
      trace(way);
    }
    c.setLineDash([]);
  }

  /** The sheet as it stands: colour where lamps burn, grey elsewhere. Redrawn only when a lamp's reach changes. */
  current(lamps, causeway) {
    const key = lamps.list.map((l) => Math.round(l.radius / 6)).join() + Math.round(causeway.raised * 10);
    if (key === this.sheetKey) return this.sheet;
    this.sheetKey = key;
    const c = this.sheet.getContext('2d');
    c.drawImage(this.grey, 0, 0);
    // Paint every lamp's reach as a soft-edged stain, fill the stain with the coloured map and lay it over the grey.
    const s = this.stain.getContext('2d');
    const discs = (grow, colour, how) => {
      s.globalCompositeOperation = how;
      s.fillStyle = colour;
      for (const lamp of lamps.list) {
        if (lamp.radius < 2) continue;
        s.beginPath(); s.arc(toSheet(lamp.x), toSheet(lamp.z), ((lamp.radius * 1.03) / (WORLD_HALF * 2)) * SIZE + grow, 0, 7); s.fill();
      }
    };
    s.clearRect(0, 0, SIZE, SIZE);
    // First a bright rim where the colour ends and the Grey begins, round all the lamps' reaches together.
    discs(9, 'rgba(255, 190, 80, 0.35)', 'source-over');
    discs(4, '#ffc65c', 'source-over');
    discs(0, '#000', 'destination-out');
    c.drawImage(this.stain, 0, 0);
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, SIZE, SIZE);
    for (const lamp of lamps.list) {
      if (lamp.radius < 2) continue;
      const x = toSheet(lamp.x), y = toSheet(lamp.z), r = ((lamp.radius * 1.03) / (WORLD_HALF * 2)) * SIZE;
      const reach = s.createRadialGradient(x, y, r * 0.96, x, y, r);
      reach.addColorStop(0, 'rgba(0,0,0,1)');
      reach.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = reach;
      s.fillRect(x - r, y - r, r * 2, r * 2);
    }
    s.globalCompositeOperation = 'source-in';
    s.drawImage(this.colour, 0, 0);
    c.drawImage(this.stain, 0, 0);
    if (causeway.raised > 0.5) {
      c.strokeStyle = '#ffe9bb';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(toSheet(0), toSheet(215));
      c.lineTo(toSheet(0), toSheet(24));
      c.stroke();
    }
    return this.sheet;
  }

  /**
   * Draw a view centred on (cx, cz), `across` metres wide, into a square of `size` pixels at the context's origin.
   * Returns the function from world to view coordinates.
   */
  drawView(c, size, cx, cz, across, game, { full = false, ink = 1 } = {}) {
    const at = (x, z) => [((x - cx) / across + 0.5) * size, ((z - cz) / across + 0.5) * size];
    const [ox, oy] = at(-WORLD_HALF, -WORLD_HALF);
    const wide = ((WORLD_HALF * 2) / across) * size;
    c.fillStyle = !full && game.lamps.restoredAt(cx, cz) > 0.5 ? '#2a7296' : '#3f4d5b';
    c.fillRect(0, 0, size, size);
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.current(game.lamps, game.island.terrain.causeway), ox, oy, wide, wide);

    for (const p of game.wayside.posts) {
      if (!p.lit) continue;
      const [x, y] = at(p.x, p.z);
      c.fillStyle = '#ffb02e';
      c.beginPath(); c.arc(x, y, (full ? 3.6 : 5) * ink, 0, 7); c.fill();
    }
    for (const line of game.routeLines(full)) this.drawRoute(c, line, at, ink, full);
    for (const craft of game.craftOnMap()) {
      const [x, y] = at(craft.x, craft.z);
      c.save(); c.translate(x, y); c.scale(ink, ink);
      c.fillStyle = craft.kind === 'rover' ? '#ff5a3c' : '#22b3bd'; c.strokeStyle = '#fff6e2'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, -11); c.lineTo(9, 4); c.lineTo(0, 4); c.closePath(); c.fill(); c.stroke();
      c.fillRect(-7, 6, 16, 4);
      c.restore();
    }
    game.discoveries.sparks.forEach((s, i) => {
      if (s.taken || !game.discoveries.hinted.has(i)) return;
      const [x, y] = at(s.x, s.z);
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#ffe26a'; c.strokeStyle = '#5b3410'; c.lineWidth = 2 * ink;
      c.fillRect(-6 * ink, -6 * ink, 12 * ink, 12 * ink); c.strokeRect(-6 * ink, -6 * ink, 12 * ink, 12 * ink); c.restore();
    });
    this.drawLandmarks(c, size, at, game, full, ink);
    if (full) this.drawTags(c, size, at, game, ink);
    return at;
  }

  drawRoute(c, { points, dashed, faint }, at, ink, full) {
    c.save();
    c.lineJoin = c.lineCap = 'round';
    const trace = () => {
      c.beginPath();
      points.forEach(([x, z], i) => (i ? c.lineTo(...at(x, z)) : c.moveTo(...at(x, z))));
      c.stroke();
    };
    c.globalAlpha = faint ? 0.75 : 1;
    if (dashed) c.setLineDash([4 * ink, 13 * ink]);
    c.strokeStyle = '#3b1a12'; c.lineWidth = (faint ? 9 : full ? 19 : 14) * ink; trace();
    c.strokeStyle = faint ? '#ffd9a0' : '#ff5b2e'; c.lineWidth = (faint ? 5 : full ? 12 : 9) * ink; trace();
    c.restore();
  }

  /** A board on each way for the task in hand: its name and how long it takes, hung where the two ways part company. */
  drawTags(c, size, at, game, ink) {
    const paths = game.ways.filter((w) => w.points);
    for (const way of paths) {
      const other = paths.find((w) => w !== way);
      const apart = other ? way.points.filter(([x, z]) => other.points.every(([ox, oz]) => Math.hypot(ox - x, oz - z) > 45)) : way.points;
      const spot = (apart.length ? apart : way.points)[Math.floor((apart.length || way.points.length) / 2)];
      const taken = !other || way.kind === game.routeMode;
      const [x, y] = at(...spot);
      const text = `${way.name}  ${Math.floor(way.seconds / 60)}:${String(Math.floor(way.seconds % 60)).padStart(2, '0')}`;
      c.font = `700 ${25 * ink}px Inter, "Liberation Sans", Arial, sans-serif`;
      const wide = c.measureText(text).width + 26 * ink, tall = 42 * ink;
      const side = x > size * 0.52 ? -1 : 1;
      const left = clamp(side > 0 ? x + 20 * ink : x - 20 * ink - wide, 8, size - wide - 8), top = clamp(y - tall / 2, 8, size - tall - 8);
      c.fillStyle = taken ? '#ff5b2e' : '#6b4338'; c.strokeStyle = '#fff4dc'; c.lineWidth = 3 * ink; c.lineJoin = 'round';
      c.beginPath();
      const near = side > 0 ? left : left + wide, far = side > 0 ? left + wide : left;
      c.moveTo(near, top); c.lineTo(far, top); c.lineTo(far, top + tall); c.lineTo(near, top + tall); c.lineTo(near - side * 17 * ink, top + tall / 2); c.closePath();
      c.stroke(); c.fill();
      c.fillStyle = '#fff8ea'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, left + wide / 2, top + tall / 2 + ink);
    }
  }

  drawLandmarks(c, size, at, game, full, ink) {
    const goal = game.journey.activeId;
    for (const place of LANDMARKS) {
      const [x, y] = at(place.x, place.z);
      if (x < -40 || y < -40 || x > size + 40 || y > size + 40) continue;
      const lamp = game.lamps.byId(place.id);
      const known = game.discoveries.found.has(place.id) || lamp;
      const r = (full ? (lamp ? 34 : 22) : 19) * ink;
      c.save();
      c.translate(x, y);
      if (lamp?.lit) {
        const g = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.1);
        g.addColorStop(0, 'rgba(255,190,70,0.95)'); g.addColorStop(1, 'rgba(255,170,50,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.1, 0, 7); c.fill();
      }
      c.fillStyle = lamp?.lit ? '#ffb52e' : lamp ? '#22303f' : '#f7ecd2';
      c.strokeStyle = place.id === goal ? '#ff5b2e' : lamp ? '#fff4dc' : '#4b3a2a';
      c.lineWidth = (place.id === goal ? 4.5 : 2.6) * ink;
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = c.strokeStyle = lamp && !lamp.lit ? '#ffe2a6' : '#2b2018';
      if (known) {
        c.scale(r / 15.5, r / 15.5);
        EMBLEMS[place.id](c);
      } else {
        c.font = `700 ${r * 1.3}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, r * 0.08);
      }
      c.restore();
      if (full && known) {
        const below = y + r + 23 * ink;
        c.font = `700 ${(lamp ? 36 : 27) * ink}px Georgia, "Liberation Serif", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 6 * ink; c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,28,38,0.86)'; c.fillStyle = '#fff4dc';
        c.strokeText(place.name, clamp(x, 200 * ink, size - 200 * ink), below); c.fillText(place.name, clamp(x, 200 * ink, size - 200 * ink), below);
      }
    }
  }

  drawTraveller(c, x, y, yaw, ink, view = null) {
    c.save();
    c.translate(x, y);
    if (view !== null) {
      c.save(); c.rotate(-view + Math.PI);
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 78 * ink);
      g.addColorStop(0, 'rgba(255,250,230,0.6)'); g.addColorStop(1, 'rgba(255,250,230,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 78 * ink, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); c.fill(); c.restore();
    }
    c.rotate(-yaw + Math.PI);
    c.scale(ink, ink);
    c.fillStyle = '#ff3f2b'; c.strokeStyle = '#ffffff'; c.lineWidth = 3.4; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, -18); c.lineTo(12.5, 13); c.lineTo(0, 7); c.lineTo(-12.5, 13); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  drawGoal(c, x, y, ink) {
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
    c.fillStyle = '#ffb43c'; c.strokeStyle = '#fff4dc'; c.lineWidth = 3.4 * ink;
    c.fillRect(-9 * ink, -9 * ink, 18 * ink, 18 * ink); c.strokeRect(-9 * ink, -9 * ink, 18 * ink, 18 * ink); c.restore();
  }

  /** The round map in the corner, north up, about 330 m across. */
  drawMinimap(canvas, game) {
    const c = canvas.getContext('2d');
    const size = canvas.width, r = size / 2, across = 330;
    const { traveller, camera } = game;
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath(); c.arc(r, r, r - 12, 0, 7); c.clip();
    const at = this.drawView(c, size, traveller.x, traveller.z, across, game, { ink: 1.25 });
    const goal = game.goal();
    c.restore();
    c.strokeStyle = '#16212e'; c.lineWidth = 12; c.beginPath(); c.arc(r, r, r - 9, 0, 7); c.stroke();
    c.strokeStyle = '#e2b866'; c.lineWidth = 3.5; c.beginPath(); c.arc(r, r, r - 14, 0, 7); c.stroke(); c.beginPath(); c.arc(r, r, r - 4, 0, 7); c.stroke();
    if (goal) {
      const [gx, gy] = at(goal[0], goal[1]);
      const d = Math.hypot(gx - r, gy - r), hold = Math.min(1, (r - 24) / (d || 1));
      this.drawGoal(c, r + (gx - r) * hold, r + (gy - r) * hold, 1.4);
    }
    this.drawTraveller(c, r, r, traveller.yaw, 1.35, camera.yaw);
    c.fillStyle = '#16212e'; c.beginPath(); c.arc(r, 20, 19, 0, 7); c.fill(); c.strokeStyle = '#e2b866'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#fff4dc'; c.font = '700 25px Georgia, "Liberation Serif", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', r, 21);
  }

  /** The full chart. Remembers its projection so clicks can be turned back into places. */
  drawChart(canvas, game) {
    const c = canvas.getContext('2d');
    const size = canvas.width, margin = 26, inner = size - margin * 2;
    c.clearRect(0, 0, size, size);
    c.fillStyle = '#e9d6ab'; c.fillRect(0, 0, size, size);
    c.save();
    c.translate(margin, margin);
    c.beginPath(); c.rect(0, 0, inner, inner); c.clip();
    const across = 1385, midX = -20, midZ = 22;
    const at = this.drawView(c, inner, midX, midZ, across, game, { full: true, ink: 1.35 });
    for (const dock of DOCKS) {
      const [x, y] = at(dock.x, dock.z);
      c.strokeStyle = '#e9fbff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke();
    }
    const goal = game.goal();
    if (goal && !game.journey.lamps.list.some((l) => l.x === goal[0] && l.z === goal[1])) this.drawGoal(c, ...at(...goal), 1.8);
    this.drawTraveller(c, ...at(game.traveller.x, game.traveller.z), game.traveller.yaw, 2.4);
    this.drawRose(c, 98, 130);
    const bar = (200 / across) * inner;
    c.fillStyle = '#fff4dc'; c.strokeStyle = '#1b2735'; c.lineWidth = 3;
    c.fillRect(38, inner - 46, bar, 9); c.strokeRect(38, inner - 46, bar, 9);
    c.font = '700 23px Georgia, "Liberation Serif", serif'; c.textAlign = 'left'; c.lineWidth = 5; c.strokeText('200 m', 40, inner - 62); c.fillText('200 m', 40, inner - 62);
    c.restore();
    c.strokeStyle = '#7a5b3c'; c.lineWidth = 4; c.strokeRect(margin - 7, margin - 7, inner + 14, inner + 14);
    this.fromChart = (px, py) => [((px * size - margin) / inner - 0.5) * across + midX, ((py * size - margin) / inner - 0.5) * across + midZ];
  }

  drawRose(c, x, y) {
    c.save(); c.translate(x, y);
    for (let i = 0; i < 8; i += 1) {
      c.save(); c.rotate((i * Math.PI) / 4);
      const long = i % 2 ? 30 : 56;
      c.fillStyle = i % 2 ? '#e2b866' : '#fff4dc'; c.beginPath(); c.moveTo(0, -long); c.lineTo(9, -9); c.lineTo(0, 0); c.fill();
      c.fillStyle = i % 2 ? '#8a6330' : '#1b2735'; c.beginPath(); c.moveTo(0, -long); c.lineTo(-9, -9); c.lineTo(0, 0); c.fill();
      c.restore();
    }
    c.font = '700 27px Georgia, "Liberation Serif", serif'; c.textAlign = 'center'; c.fillStyle = '#fff4dc'; c.fillText('N', 0, -66);
    c.restore();
  }
}
