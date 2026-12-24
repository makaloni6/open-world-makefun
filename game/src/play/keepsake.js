// Remembers a journey between visits in localStorage; where that is unavailable the game simply starts afresh.
const KEY = 'kindlemoor.journey.1';

export function saveJourney(game) {
  const { traveller, lamps, journey, wayside, discoveries, rover } = game;
  try {
    localStorage.setItem(KEY, JSON.stringify({
      at: [traveller.x, traveller.y, traveller.z, traveller.yaw],
      rover: [rover.x, rover.z, rover.yaw],
      lit: lamps.list.filter((l) => l.lit).map((l) => l.id),
      progress: journey.progress, gathered: journey.gathered, active: journey.activeId,
      wayside: wayside.posts.map((p) => (p.lit ? 1 : 0)).join(''),
      found: [...discoveries.found], sparks: discoveries.sparks.map((s) => (s.taken ? 1 : 0)).join(''), hinted: [...discoveries.hinted],
      clock: game.clock, walked: game.walked,
    }));
  } catch { /* play on without saving */ }
}

export function loadJourney() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function forgetJourney() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* nothing kept, nothing to forget */ }
}
