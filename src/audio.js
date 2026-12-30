// Простой синтезатор звуков на WebAudio: двигатель, гудок, аварии, сирена, джинглы
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engGain = null;
    this.engFilter = null;
    this.osc1 = null;
    this.osc2 = null;
    this.sirGain = null;
    this.sirOsc = null;
    this.sirenOn = false;
    this.noiseBuf = null;
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      // буфер шума для аварий
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      this.noiseBuf = buf;

      // двигатель
      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0;
      this.engFilter = this.ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 420;
      this.engFilter.Q.value = 1.4;
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 48;
      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'square';
      this.osc2.frequency.value = 24;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.45;
      this.osc1.connect(this.engFilter);
      this.osc2.connect(g2);
      g2.connect(this.engFilter);
      this.engFilter.connect(this.engGain);
      this.engGain.connect(this.master);
      this.osc1.start();
      this.osc2.start();

      // сирена
      this.sirGain = this.ctx.createGain();
      this.sirGain.gain.value = 0;
      this.sirGain.connect(this.master);
      this.sirOsc = this.ctx.createOscillator();
      this.sirOsc.type = 'triangle';
      this.sirOsc.frequency.value = 700;
      this.sirOsc.connect(this.sirGain);
      this.sirOsc.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  updateEngine(sp01, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 46 + sp01 * 150;
    this.osc1.frequency.setTargetAtTime(f, t, 0.06);
    this.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.engFilter.frequency.setTargetAtTime(380 + sp01 * 900, t, 0.08);
    this.engGain.gain.setTargetAtTime(active ? 0.05 + sp01 * 0.07 : 0, t, 0.1);
  }

  setSiren(on) {
    if (!this.ctx || on === this.sirenOn) return;
    this.sirenOn = on;
    this.sirGain.gain.setTargetAtTime(on ? 0.03 : 0, this.ctx.currentTime, 0.15);
  }

  tick() {
    if (this.ctx && this.sirenOn) {
      const t = this.ctx.currentTime;
      this.sirOsc.frequency.setTargetAtTime(680 + Math.sin(t * 7) * 180, t, 0.03);
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.18, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  horn() {
    this.tone(392, 0.3, 'square', 0.11);
    this.tone(494, 0.3, 'square', 0.09);
  }

  crash(k = 0.5) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const g = this.ctx.createGain();
    g.gain.value = 0.22 * k;
    s.connect(g);
    g.connect(this.master);
    s.start();
  }

  pickup() {
    this.tone(660, 0.1, 'sine', 0.14);
    this.tone(990, 0.14, 'sine', 0.12, 0.09);
  }

  blip() {
    this.tone(520, 0.035, 'triangle', 0.05);
  }

  complete() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.16, i * 0.1));
  }

  fail() {
    [392, 311, 233].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.1, i * 0.14));
  }
}
