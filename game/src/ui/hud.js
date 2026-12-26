// Everything written over the world while you play: the task card, gauges, ledger, prompts, speech and signposts.
import { LANDMARKS } from '../world/atlas.js';
import { QUEST, TASKS } from '../play/journey.js';
import { angleDelta, clamp } from '../core/math.js';

const byId = (id) => document.getElementById(id);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const setHtml = (element, html) => {
  if (element.lastHtml === html) return;
  element.lastHtml = html;
  element.innerHTML = html;
};
export const metres = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 5) * 5} m`);

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Hud {
  constructor() {
    this.toastLeft = 0;
    this.fanfareLeft = 0;
    this.queue = [];
    const holder = byId('labels');
    this.labels = LANDMARKS.map((place) => {
      const element = document.createElement('div');
      element.className = 'label';
      element.innerHTML = `${place.name}<span></span>`;
      holder.append(element);
      return { place, element, distance: element.lastElementChild, shown: 0 };
    });
    this.goalLabel = document.createElement('div');
    this.goalLabel.className = 'label goal';
    this.goalLabel.innerHTML = '<span><b></b><i></i></span>';
    holder.append(this.goalLabel);
    this.nameTag = document.createElement('div');
    this.nameTag.className = 'label resident';
    holder.append(this.nameTag);
  }

  toast(title, note = '') {
    if (this.toastLeft > 0.6 || this.fanfareLeft > 0) {
      if (this.queue.length < 4) this.queue.push([title, note]);
      return;
    }
    byId('toast').innerHTML = `<small>${note}</small><strong>${title}</strong>`;
    this.toastLeft = 3.4;
  }

  fanfare(note, title, reward) {
    const box = byId('fanfare');
    box.children[0].textContent = note;
    box.children[1].textContent = title;
    box.children[2].textContent = reward;
    this.fanfareLeft = 7.5;
    this.toastLeft = 0;
  }

  speak(name, line) {
    const box = byId('speech');
    box.classList.toggle('on', Boolean(line));
    if (!line) return;
    box.children[0].textContent = name;
    box.children[1].textContent = line;
  }

  prompt(text, progress = 0) {
    const box = byId('prompt');
    box.classList.toggle('on', Boolean(text));
    if (text) setHtml(box, `${text}${progress > 0 ? `<u style="width:${Math.round(progress * 100)}%"></u>` : ''}`);
  }

  update(dt, game) {
    this.toastLeft -= dt;
    this.fanfareLeft -= dt;
    byId('toast').classList.toggle('on', this.toastLeft > 0);
    byId('fanfare').classList.toggle('on', this.fanfareLeft > 0);
    if (this.toastLeft < -0.3 && this.fanfareLeft < -0.3 && this.queue.length > 0) this.toast(...this.queue.shift());
    // While the camera is away watching colour return, the view is the message: put the task and the names aside.
    document.body.classList.toggle('watching', game.camera.overlook !== null && game.camera.away > 0.25);
    this.updateTask(game);
    this.updateGauges(game);
    this.updateLedger(game);
  }

  updateTask(game) {
    const { journey, lamps, waypoint } = game;
    const task = journey.task();
    const index = TASKS.indexOf(task);
    if (waypoint) {
      setText(byId('task-count'), 'Your pin'); setText(byId('task-region'), 'M to clear it');
      setText(byId('task-title'), 'Follow the pin'); setText(byId('task-step'), 'A place you marked on the map');
    } else if (journey.finished) {
      setText(byId('task-count'), 'All lamps lit'); setText(byId('task-region'), 'Free roaming');
      setText(byId('task-title'), 'Morning over Kindlemoor'); setText(byId('task-step'), 'Wander. Sparks and places are still out there.');
    } else {
      setText(byId('task-count'), QUEST); setText(byId('task-region'), `${lamps.litCount} / ${TASKS.length}`);
      setText(byId('task-title'), journey.instruction()); setText(byId('task-step'), journey.step().hint);
    }
    setHtml(byId('task-route'), this.fingerposts(game));
    setHtml(byId('great-lamps'), TASKS.map((t) => `<i class="${lamps.byId(t.id).lit ? 'lit' : ''}${t === task && !journey.finished ? ' now' : ''}"></i>`).join(''));
    setText(byId('place-name'), game.placeName());
  }

  /** One painted board for each way there: its name, how you would go, the time it takes and what it costs or offers. */
  fingerposts(game) {
    const { traveller, routes, ways, routeMode } = game;
    if (!routes) return '';
    if (traveller.mode === 'glide') {
      const goal = game.goal();
      const away = Math.hypot(goal[0] - traveller.x, goal[1] - traveller.z);
      return `<div class="post taken"><b>As the kite flies</b><strong>${clock(away / 14.5)}</strong><span>${metres(away)}</span></div>`;
    }
    const single = ways.length < 2;
    return ways.map((w) => {
      const taken = single || w.kind === routeMode || (w.kind === 'road' && routes.trail === routes.road);
      const cost = w.burn > 0.08 ? `<i class="dark">${w.burn > 0.94 ? 'flame runs out' : `burns ${Math.round(w.burn * 100)}% flame`}</i>` : `<i class="bright">${w.kind === 'kite' ? 'jump to fly' : w.by === 'by skiff' ? 'open sea' : 'flame safe'}</i>`;
      const finds = w.finds ? `<i class="finds">${w.finds} to find</i>` : '';
      const key = taken || w.kind === 'kite' ? '' : '<kbd>T</kbd>';
      return `<div class="post ${w.kind}${taken ? ' taken' : ''}"><b>${key}${w.name}</b><strong>${clock(w.seconds)}</strong><span>${metres(w.length)} ${w.by}</span><em>${cost}${finds}</em></div>`;
    }).join('');
  }

  updateGauges(game) {
    const { traveller, lantern, craft } = game;
    byId('flame-gauge').querySelector('s').style.transform = `scaleX(${lantern.flame.toFixed(3)})`;
    byId('breath-gauge').querySelector('s').style.transform = `scaleX(${traveller.breath.toFixed(3)})`;
    byId('flame-gauge').classList.toggle('low', lantern.guttering);
    byId('breath-gauge').classList.toggle('low', traveller.winded);
    const moving = craft || traveller.mode === 'glide';
    byId('craft-gauge').classList.toggle('on', Boolean(moving));
    if (!moving) return;
    setHtml(byId('speed'), `<strong>${Math.round(traveller.speed * 3.6)}</strong> km/h ${craft ? craft.name : 'Kitewing'}`);
    const off = angleDelta(game.camera.yaw, game.wind.yaw);
    byId('wind').firstElementChild.style.transform = `rotate(${(-off - Math.PI / 2).toFixed(2)}rad)`;
    const help = Math.cos(angleDelta(traveller.yaw, game.wind.yaw));
    setText(byId('wind-word'), help > 0.4 ? 'fair wind' : help < -0.4 ? 'headwind' : 'cross wind');
  }

  updateLedger(game) {
    const { discoveries, wayside, craft, traveller } = game;
    const hint = craft ? '<span><kbd>E</kbd>step off</span><span><kbd>Space</kbd>brake</span>'
      : traveller.mode === 'glide' ? '<span><kbd>Space</kbd>fold kite</span>'
        : `<span><kbd>M</kbd>map</span>${game.rover.available ? '<span><kbd>H</kbd>whistle</span>' : ''}<span><kbd>P</kbd>pause</span>`;
    setHtml(byId('ledger'), `<div>Places found<b>${discoveries.found.size} / ${LANDMARKS.length}</b></div><div>Old sparks<b>${discoveries.sparkCount} / ${discoveries.sparks.length}</b></div><div>Road lamps<b>${wayside.litCount} / ${wayside.posts.length}</b></div><div class="hint">${hint}</div>`);
  }

  /** Signposts over landmarks in view, and the marker over where you are headed. */
  updateLabels(game) {
    const { renderer, traveller, island } = game;
    const wide = innerWidth, tall = innerHeight;
    const eye = renderer.frame.eye;
    const taken = [];
    const goal = game.goal();
    const goalAt = goal && [goal[0], Math.max(0, island.terrain.heightAt(goal[0], goal[1])) + 6, goal[1]];
    const goalScreen = goalAt && renderer.toScreen(...goalAt);
    const goalAway = goal ? Math.hypot(goal[0] - traveller.x, goal[1] - traveller.z) : 0;
    const showGoal = Boolean(goal) && goalAway > 9;
    this.goalLabel.style.display = showGoal ? 'block' : 'none';
    if (showGoal) {
      let x, y;
      if (goalScreen) [x, y] = goalScreen;
      else {
        const side = Math.sin(angleDelta(game.camera.yaw, Math.atan2(goal[0] - eye[0], goal[1] - eye[2])));
        x = side > 0 ? 0 : wide; y = tall * 0.55;
      }
      x = clamp(x, 175, wide - 175); y = clamp(y, x < 660 ? 305 : x > wide - 440 ? 330 : 70, tall - 190);
      const [name, distance] = this.goalLabel.firstElementChild.children;
      setText(name, game.waypoint ? 'Your pin' : game.journey.step().place);
      setText(distance, metres(traveller.mode === 'glide' ? goalAway : game.routes?.[game.routeMode]?.length ?? goalAway));
      this.goalLabel.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      taken.push([x, y - 26, 95]);
    }
    this.updateNameTag(game);
    const ordered = this.labels.map((l) => ({ ...l, label: l, away: Math.hypot(l.place.x - eye[0], l.place.z - eye[2]) })).sort((a, b) => a.away - b.away);
    let count = 0;
    for (const { label, place, away } of ordered) {
      const top = place.height + place.top + 3;
      const p = away > 55 && away < 1500 && count < 6 ? renderer.toScreen(place.x, top, place.z) : null;
      let visible = p && p[0] > 70 && p[0] < wide - 70 && p[1] > 24 && p[1] < tall * 0.62;
      if (visible && showGoal && Math.hypot(place.x - goal[0], place.z - goal[1]) < 45) visible = false;
      if (visible) visible = !(p[0] < 520 && p[1] < 270) && !(p[0] > wide - 370 && p[1] < 310) && !this.hiddenBehindLand(island, eye, place, top) && !this.hiddenBehindHouses(island, eye, place, top);
      if (visible) visible = !taken.some(([x, y, half]) => Math.abs(x - p[0]) < half + 70 && Math.abs(y - p[1] + 24) < 42);
      label.element.style.display = visible ? 'block' : 'none';
      if (!visible) continue;
      count += 1;
      taken.push([p[0], p[1] - 24, 75]);
      setText(label.distance, metres(Math.hypot(place.x - traveller.x, place.z - traveller.z)));
      label.element.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`;
      label.element.style.opacity = clamp((away - 55) / 40, 0, 1) * clamp((1500 - away) / 300, 0, 1);
    }
  }

  /** The nearest resident wears a name, and a mark when they are the one you were sent to. */
  updateNameTag(game) {
    const { traveller, folk, journey, renderer } = game;
    const away = (p) => Math.hypot(p.x - traveller.x, p.z - traveller.z);
    const person = folk.people.reduce((best, p) => (away(p) < away(best) ? p : best));
    const spot = away(person) < 34 ? renderer.toScreen(person.x, person.y + 2.25, person.z) : null;
    this.nameTag.style.display = spot ? 'block' : 'none';
    if (!spot) return;
    const step = journey.finished ? null : journey.step();
    const wanted = step?.kind === 'talk' && step.who === person.id;
    setHtml(this.nameTag, `${wanted ? '<em>!</em>' : ''}${person.name}`);
    this.nameTag.style.transform = `translate(${spot[0].toFixed(1)}px, ${spot[1].toFixed(1)}px) translate(-50%, -100%)`;
  }

  /** Houses stand about eleven metres high; a name seen through one only clutters the street. */
  hiddenBehindHouses(island, eye, place, top) {
    const dx = place.x - eye[0], dz = place.z - eye[2], length = Math.hypot(dx, dz);
    return island.solids.large.some((s) => {
      const along = ((s.x - eye[0]) * dx + (s.z - eye[2]) * dz) / length;
      if (along < 4 || along > 90 || along > length - 30) return false;
      if (Math.abs((s.x - eye[0]) * dz - (s.z - eye[2]) * dx) / length > s.r + 0.5) return false;
      return eye[1] + ((top - eye[1]) * along) / length < island.terrain.heightAt(s.x, s.z) + 11;
    });
  }

  hiddenBehindLand(island, eye, place, top) {
    for (let i = 1; i < 20; i += 1) {
      const t = i / 20;
      const x = eye[0] + (place.x - eye[0]) * t, z = eye[2] + (place.z - eye[2]) * t, y = eye[1] + (top - 8 - eye[1]) * t;
      if (island.terrain.heightAt(x, z) > y) return true;
    }
    return false;
  }
}
