// The lamplighter's work: six tasks, one for each great lamp. The first is given, the next four may be done in any
// order, and the last opens when the outer lamps burn. The state here is the only truth the HUD, map and trail read.
// Every step says what to do (`text`), how (`hint`) and where the marker points (`place`).
import { GLOWCAPS, LENS_AT } from '../world/atlas.js';

/** Why you are here at all. Shown above every task until the last lamp burns. */
export const QUEST = 'Bring colour back to the island';

export const TASKS = [
  {
    id: 'windmill', title: 'First Flame', region: 'Candlewick Meadows',
    steps: [
      { kind: 'talk', who: 'maud', text: 'Speak with Elder Maud', hint: 'She is waiting on the village green', place: 'Elder Maud' },
      { kind: 'kindle', text: 'Light the lamp at Wick Mill', hint: 'Carry Maud\'s ember up Mill Lane', place: 'Wick Mill' },
    ],
    reward: 'windrover', rewardText: 'The WINDROVER is yours: a cart that sails on roads. Press H to whistle for it.',
  },
  {
    id: 'bough', title: 'The Bough That Sleeps', region: 'Mossgrave Wood',
    steps: [
      { kind: 'gather', what: 'glowcaps', count: GLOWCAPS.length, text: 'Gather glowcaps', hint: 'They glow green near the Elder Bough', place: 'Glowcap' },
      { kind: 'kindle', text: 'Light the lamp at the Elder Bough', hint: 'Feed the glowcaps to its bowl', place: 'The Elder Bough' },
    ],
    reward: 'wick', rewardText: 'RESIN WICK: your lantern burns half as long again.',
  },
  {
    id: 'colossus', title: 'A Lens for the Giant', region: 'The Red Terraces',
    steps: [
      { kind: 'fetch', what: 'lens', at: LENS_AT, text: 'Find the Giant\'s lost lens', hint: 'It fell beneath Oldwater Arches', place: 'Oldwater Arches' },
      { kind: 'kindle', text: 'Light the lamp of the Patient Giant', hint: 'Carry the lens up to the Red Terraces', place: 'The Patient Giant' },
    ],
    reward: 'breath', rewardText: 'GIANT\'S BREATH: run and climb half as far again.',
  },
  {
    id: 'gullstone', title: 'Salt and Signal', region: 'The Southern Sea',
    steps: [
      { kind: 'talk', who: 'odo', text: 'Ask Odo for a skiff', hint: 'Find the ferryman at Saltmere Harbour', place: 'Odo the Ferryman' },
      { kind: 'kindle', text: 'Sail out and light Gullstone', hint: 'Take a skiff across the southern sea', place: 'Gullstone Light' },
    ],
    reward: 'swift', rewardText: 'GULL\'S FAVOUR: every skiff sails a third faster.',
  },
  {
    id: 'hollowhorn', title: 'Above the Weather', region: 'Mount Hollowhorn',
    steps: [{ kind: 'kindle', text: 'Light the lamp on Mount Hollowhorn', hint: 'Climb the switchbacks to the observatory', place: 'Hollowhorn Observatory' }],
    reward: 'kite', rewardText: 'The KITEWING is yours. Jump, then press Space again to glide.',
  },
  {
    id: 'spire', title: 'Morning over Kindlemoor', region: 'Hearth Lake',
    steps: [{ kind: 'kindle', text: 'Light the Hearth Spire', hint: 'Cross the risen causeway and bring back the morning', place: 'The Hearth Spire' }],
    reward: 'dawn', rewardText: 'Morning comes to Kindlemoor.',
  },
];

export class Journey {
  constructor(greatLamps) {
    this.lamps = greatLamps;
    this.progress = Object.fromEntries(TASKS.map((t) => [t.id, 0]));
    this.gathered = GLOWCAPS.map(() => false);
    this.activeId = 'windmill';
    this.places = { maud: [7, 489], odo: [404, 462] };
  }

  task(id = this.activeId) { return TASKS.find((t) => t.id === id); }
  isDone(id) { return this.lamps.byId(id).lit; }
  isOpen(id) {
    if (this.isDone(id)) return false;
    if (id === 'windmill') return true;
    if (id === 'spire') return TASKS.every((t) => t.id === 'spire' || this.isDone(t.id));
    return this.isDone('windmill');
  }
  open() { return TASKS.filter((t) => this.isOpen(t.id)); }
  get finished() { return this.isDone('spire'); }
  step(id = this.activeId) { return this.task(id)?.steps[this.progress[id]] ?? null; }
  get gatheredCount() { return this.gathered.filter(Boolean).length; }

  choose(id) {
    if (!this.isOpen(id)) return false;
    this.activeId = id;
    return true;
  }

  cycle() {
    const open = this.open();
    if (open.length < 2) return false;
    this.activeId = open[(open.findIndex((t) => t.id === this.activeId) + 1) % open.length].id;
    return true;
  }

  /** Where the active step wants you, given where you are now. */
  target(x, z, id = this.activeId) {
    const step = this.step(id);
    if (!step || this.isDone(id)) return null;
    if (step.kind === 'talk') return this.places[step.who];
    if (step.kind === 'fetch') return step.at;
    if (step.kind === 'gather') {
      const left = GLOWCAPS.filter((_, i) => !this.gathered[i]);
      return left.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0];
    }
    const lamp = this.lamps.byId(id);
    return [lamp.x, lamp.z];
  }

  /** The instruction as shown, with its count where it has one. */
  instruction(id = this.activeId) {
    const step = this.step(id);
    if (!step) return '';
    return step.kind === 'gather' ? `${step.text}  ${this.gatheredCount}/${step.count}` : step.text;
  }

  talkedTo(who) {
    for (const t of TASKS) {
      const step = this.step(t.id);
      if (this.isOpen(t.id) && step?.kind === 'talk' && step.who === who) {
        this.progress[t.id] += 1;
        this.activeId = t.id;
        return t;
      }
    }
    return null;
  }

  gather(index) {
    this.gathered[index] = true;
    if (this.gatheredCount === GLOWCAPS.length) this.progress.bough = Math.max(this.progress.bough, 1);
    if (this.isOpen('bough')) this.activeId = 'bough';
  }

  fetchedLens() {
    this.progress.colossus = Math.max(this.progress.colossus, 1);
    if (this.isOpen('colossus')) this.activeId = 'colossus';
  }

  /** Why a lamp cannot be lit yet, or null when it can. */
  obstacle(id) {
    if (this.isDone(id)) return 'Already burning';
    if (!this.isOpen(id)) return id === 'spire' ? 'The outer lamps must burn first' : 'Speak with Elder Maud first';
    const step = this.step(id);
    if (step.kind === 'kindle') return null;
    if (step.kind === 'gather') return `The bowl wants glowcaps  ${this.gatheredCount}/${step.count}`;
    if (step.kind === 'fetch') return 'The bowl is missing its lens';
    if (id === 'windmill') return 'You need an ember from Elder Maud';
    return null;
  }

  /** The lamp is lit: close its task and turn to the nearest open one. */
  complete(id, x, z) {
    const task = this.task(id);
    this.progress[id] = task.steps.length;
    const open = this.open();
    const far = (t) => {
      const lamp = this.lamps.byId(t.id);
      return Math.hypot(lamp.x - x, lamp.z - z);
    };
    if (open.length > 0) this.activeId = open.sort((a, b) => far(a) - far(b))[0].id;
    return task;
  }
}
