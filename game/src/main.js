// Kindlemoor: The Lamplighter's Road. One seamless island, 1.6 km across, to cross on foot, by windrover (a land-sail
// cart), by skiff or by kitewing. Six great lamps to light, twelve landmarks, twenty-four hidden sparks, ten residents,
// one map that agrees with the ground, and an autosave. This file starts it all and runs the clock.
import { Game } from './play/game.js';
import { buildIsland } from './world/island.js';
import { ChartScreen } from './ui/chartScreen.js';
import { IslandMap } from './ui/islandMap.js';
import { Hud } from './ui/hud.js';
import { loadJourney } from './play/keepsake.js';
import { Input } from './core/input.js';
import { paintIsland } from './world/surface.js';
import { Renderer } from './render/renderer.js';

const byId = (id) => document.getElementById(id);
const MINIMAP_SECONDS = 1 / 20;

function wireButtons(game) {
  const click = (id, action) => byId(id).addEventListener('click', (e) => {
    e.currentTarget.blur();
    game.sound.wake();
    action();
  });
  const showMute = () => { byId('mute').textContent = `Sound: ${game.sound.muted ? 'off' : 'on'}`; };
  byId('resume').hidden = !loadJourney();
  click('begin', () => game.startNew());
  click('resume', () => game.resume());
  click('unpause', () => game.setScene('playing'));
  click('mute', () => { game.toggleMute(); showMute(); });
  click('refuge', () => { game.returnToRefuge('Back at the lamp', 'Your flame is full again'); game.setScene('playing'); });
  click('restart', () => game.startNew());
  click('again', () => game.startNew());
  click('roam', () => { game.camera.snapTo(game.traveller); game.setScene('playing'); });
  byId('world').addEventListener('click', () => { if (game.scene === 'playing') game.input.capture(); });
  game.input.onUnlock = () => { if (game.scene === 'playing') game.setScene('paused'); };
  new MutationObserver(() => {
    if (game.scene === 'paused') showMute();
    if (game.scene === 'ending') byId('ending-ledger').innerHTML = game.summary().map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  }).observe(document.body, { attributeFilter: ['class'] });
}

function start() {
  const canvas = byId('world');
  const island = buildIsland();
  const painting = paintIsland(island.terrain);
  const renderer = new Renderer(canvas, island.terrain, painting);
  const game = new Game({ island, renderer, input: new Input(canvas), hud: new Hud() });
  const map = new IslandMap(island.terrain, painting);
  const chart = new ChartScreen(game, map);
  game.onChart = () => chart.refresh();
  wireButtons(game);
  window.kindlemoor = game;

  let last = performance.now(), sinceMinimap = 1;
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    game.frame(dt);
    sinceMinimap += dt;
    if (sinceMinimap > MINIMAP_SECONDS && (game.scene === 'playing' || game.scene === 'talk')) {
      sinceMinimap = 0;
      map.drawMinimap(byId('minimap'), game);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Let the loading line paint before the island is raised.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (error) {
    document.body.className = '';
    byId('trouble').textContent = `Kindlemoor could not start. ${error.message}`;
    throw error;
  }
}, 30));
