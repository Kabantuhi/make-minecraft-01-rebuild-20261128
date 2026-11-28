// Small Web Audio synth: every sound in Skyfall Isles is generated here, no files.

export class Sfx {
  constructor() {
    this.context = null;
    this.master = null;
  }

  ready() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume();
    return this.context;
  }

  blip(frequency, duration, type = 'sine', volume = 0.16, slideTo = null) {
    const context = this.ready();
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  mine() {
    this.blip(180 + Math.random() * 40, 0.09, 'square', 0.09, 90);
  }

  build() {
    this.blip(320, 0.08, 'triangle', 0.12, 420);
  }

  collect(index = 0) {
    const base = 660 + (index % 6) * 60;
    this.blip(base, 0.16, 'sine', 0.16);
    setTimeout(() => this.blip(base * 1.5, 0.22, 'sine', 0.13), 70);
  }

  flip() {
    this.blip(220, 0.32, 'sawtooth', 0.1, 880);
  }

  loseLife() {
    this.blip(260, 0.5, 'sawtooth', 0.13, 60);
  }

  start() {
    this.blip(392, 0.14, 'triangle', 0.14);
    setTimeout(() => this.blip(523, 0.16, 'triangle', 0.14), 110);
    setTimeout(() => this.blip(784, 0.24, 'triangle', 0.12), 230);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((note, i) => setTimeout(() => this.blip(note, 0.3, 'triangle', 0.13), i * 130));
  }
}
