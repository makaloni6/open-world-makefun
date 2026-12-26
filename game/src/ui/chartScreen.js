// The full-screen chart: choose tasks, compare road and trail, drop a pin, travel between burning lamps.
import { TASKS } from '../play/journey.js';
import { metres } from './hud.js';

const byId = (id) => document.getElementById(id);

export class ChartScreen {
  constructor(game, map) {
    this.game = game;
    this.map = map;
    this.canvas = byId('chart-canvas');
    this.canvas.addEventListener('click', (e) => this.clicked(e));
    byId('chart-key').innerHTML = '<span style="--c:#ff5b2e">Your route</span><span style="--c:#ffd9a0">Other way</span><span style="--c:#ffe9bb">Lamplit road</span><span style="--c:#c79a6a;--s:dashed">Dark trail</span><span style="--c:#ffc65c">Edge of the Grey</span>';
  }

  refresh() {
    const { game } = this;
    this.map.drawChart(this.canvas, game);
    const list = byId('chart-tasks');
    list.innerHTML = '';
    for (const task of TASKS) {
      const done = game.journey.isDone(task.id), open = game.journey.isOpen(task.id);
      const button = document.createElement('div');
      button.role = 'button';
      button.className = `chart-task${done ? ' done' : ''}${!open && !done ? ' shut' : ''}${open && task.id === game.journey.activeId && !game.waypoint ? ' active' : ''}`;
      let note = open ? `${game.journey.instruction(task.id)}` : done ? '' : task.region;
      if (open) {
        const { x, z } = game.traveller;
        const at = game.journey.target(x, z, task.id);
        const { road, trail } = game.island.wayfinder.compare(x, z, at[0], at[1]);
        if (task.id === game.journey.activeId && !game.waypoint) note += `<div class="boards">${game.hud.fingerposts(game)}</div>`;
        else note += `<br><em>${metres(road.length)}</em> by road${road !== trail ? `, <em>${metres(trail.length)}</em> by trail` : ''}`;
      } else if (!done) note = task.id === 'spire' ? 'Opens when the outer lamps burn' : 'Opens after First Flame';
      button.innerHTML = `<b>${task.title}</b>${note}`;
      if (open) button.addEventListener('click', () => {
        game.waypoint = null;
        game.journey.choose(task.id);
        game.refreshRoutes(true);
        game.sound.play('pick');
        this.refresh();
      });
      list.append(button);
    }
  }

  clicked(event) {
    const { game } = this;
    const box = this.canvas.getBoundingClientRect();
    const [x, z] = this.map.fromChart((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    const lamp = game.lamps.list.find((l) => l.lit && Math.hypot(l.x - x, l.z - z) < 34);
    if (lamp) {
      game.travelTo(lamp);
      return;
    }
    const again = game.waypoint && Math.hypot(game.waypoint[0] - x, game.waypoint[1] - z) < 26;
    game.waypoint = again || game.island.terrain.heightAt(x, z) < 0.3 ? null : [x, z];
    game.refreshRoutes(true);
    game.sound.play('pick');
    this.refresh();
  }
}
