// Every sound is synthesised here: wind and water beds, footsteps, wheels, bells, and a slow harp that gains voices
// as the lamps are lit.
import { clamp } from '../core/math.js';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const CHORDS = [[0, 7, 16], [9, 16, 24], [5, 12, 21], [7, 14, 23]];
const pitch = (semitones, base = 196) => base * 2 ** (semitones / 12);

export class Soundscape {
  constructor() {
    this.context = null;
    this.muted = false;
    this.nextNote = 0;
    this.beat = 0;
    this.lampsLit = 0;
  }

  /** Browsers only allow sound after a click or key, so this runs from the start button. */
  wake() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const c = new Context();
    this.context = c;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    const squeeze = c.createDynamicsCompressor();
    this.master.connect(squeeze).connect(c.destination);
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.36;
    const feedback = c.createGain();
    feedback.gain.value = 0.38;
    const wet = c.createGain();
    wet.gain.value = 0.32;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(wet).connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.wind = this.bed('bandpass', 420, 0.6);
    this.water = this.bed('lowpass', 700, 0.4);
    this.wheels = this.bed('lowpass', 160, 1.2);
  }

  bed(type, frequency, q) {
    const c = this.context;
    const source = c.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return { filter, gain };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.context.currentTime, 0.05);
  }

  tone(frequency, { at = 0, length = 0.6, volume = 0.2, type = 'triangle', slide = 1, echo = true } = {}) {
    if (!this.context) return;
    const c = this.context, t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(frequency, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(frequency * slide, t + length);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.master);
    if (echo) g.connect(this.echo);
    o.start(t);
    o.stop(t + length + 0.05);
  }

  hush(frequency, { at = 0, length = 0.12, volume = 0.2, type = 'bandpass', q = 1 } = {}) {
    if (!this.context) return;
    const c = this.context, t = c.currentTime + at;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + length + 0.02);
  }

  play(name) {
    const run = (notes, gap, options) => notes.forEach((n, i) => this.tone(pitch(n, 392), { at: i * gap, ...options }));
    switch (name) {
      case 'step': this.hush(420 + Math.random() * 180, { volume: 0.1, length: 0.07 }); break;
      case 'stepStone': this.hush(1100 + Math.random() * 300, { volume: 0.08, length: 0.05, q: 2 }); break;
      case 'jump': this.hush(700, { volume: 0.06, length: 0.12 }); break;
      case 'land': this.hush(170, { volume: 0.3, length: 0.16, type: 'lowpass' }); break;
      case 'splash': this.hush(900, { volume: 0.3, length: 0.5 }); break;
      case 'unfurl': this.hush(1400, { volume: 0.22, length: 0.35 }); break;
      case 'bump': this.hush(130, { volume: 0.45, length: 0.2, type: 'lowpass' }); break;
      case 'lamp': run([12, 19], 0.07, { volume: 0.09, length: 0.7, type: 'sine' }); break;
      case 'spark': run([12, 16, 19, 24, 28], 0.055, { volume: 0.1, length: 0.8, type: 'sine' }); break;
      case 'place': run([0, 7, 12, 16], 0.13, { volume: 0.12, length: 1.4 }); break;
      case 'pick': run([7, 12], 0.09, { volume: 0.1 }); break;
      case 'talk': this.tone(pitch(SCALE[Math.floor(Math.random() * 5)], 330), { volume: 0.05, length: 0.12, echo: false }); break;
      case 'whistle': this.tone(1250, { volume: 0.09, length: 0.28, type: 'sine', slide: 1.4 }); this.tone(1700, { at: 0.3, volume: 0.09, length: 0.34, type: 'sine', slide: 0.75 }); break;
      case 'mount': this.hush(300, { volume: 0.18, length: 0.15 }); this.tone(196, { volume: 0.08, length: 0.25 }); break;
      case 'chart': this.hush(2400, { volume: 0.07, length: 0.18, q: 0.5 }); break;
      case 'gutter': run([5, 3, 0], 0.18, { volume: 0.12, length: 0.9 }); break;
      case 'kindle':
        this.hush(500, { volume: 0.5, length: 1.6, type: 'lowpass' });
        run([0, 4, 7, 12, 16, 19, 24], 0.12, { volume: 0.14, length: 2.6 });
        this.tone(98, { volume: 0.3, length: 3, type: 'sine' });
        break;
      default:
    }
  }

  /** Once a frame: shape the beds to the place and pace, and let the harp wander. */
  update({ speed, mode, height, nearWater, restored, playing }) {
    if (!this.context) return;
    const t = this.context.currentTime;
    const rush = clamp(speed / 25, 0, 1);
    this.wind.gain.gain.setTargetAtTime(0.02 + clamp(height / 160, 0, 1) * 0.07 + rush * 0.09 + (mode === 'glide' ? 0.09 : 0), t, 0.4);
    this.wind.filter.frequency.setTargetAtTime(330 + rush * 700 + Math.sin(t * 0.4) * 90, t, 0.4);
    this.water.gain.gain.setTargetAtTime(nearWater * (0.045 + Math.sin(t * 0.9) * 0.02) + (mode === 'skiff' ? rush * 0.16 : 0), t, 0.3);
    this.wheels.gain.gain.setTargetAtTime(mode === 'rover' ? rush * 0.55 : 0, t, 0.12);
    this.wheels.filter.frequency.setTargetAtTime(90 + speed * 9, t, 0.1);
    if (!playing || t < this.nextNote) return;
    const chord = CHORDS[Math.floor(this.beat / 16) % CHORDS.length];
    const voices = 1 + Math.min(3, this.lampsLit * 0.6);
    if (this.beat % 16 === 0) chord.forEach((n, i) => this.tone(pitch(n, 98), { at: i * 0.05, volume: 0.045 * (0.6 + restored * 0.6), length: 5, type: 'sine' }));
    if (Math.random() < 0.16 + voices * 0.13) {
      const n = Math.random() < 0.6 ? chord[Math.floor(Math.random() * 3)] : SCALE[Math.floor(Math.random() * SCALE.length)];
      this.tone(pitch(n, 392 * (Math.random() < 0.25 ? 2 : 1)), { volume: 0.035 + restored * 0.03, length: 1.8 });
    }
    this.beat += 1;
    this.nextNote = t + 0.32;
  }
}
