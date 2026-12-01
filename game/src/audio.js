// WebAudio 振荡器合成音效：零外部音频文件，全部现场合成
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this._fireTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  _tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
    if (!this.enabled || !this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch { /* 静默失败：声音不是必需的 */ }
  }

  _noise(dur, vol = 0.4, freq = 1200, delay = 0) {
    if (!this.enabled || !this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0);
    } catch { /* ignore */ }
  }

  chop() { this._noise(0.09, 0.5, 900); this._tone(140, 0.08, 'triangle', 0.35, 70); }
  mine() { this._tone(520, 0.07, 'square', 0.16, 240); this._noise(0.06, 0.3, 2400); }
  pickup() { this._tone(660, 0.09, 'sine', 0.4, 990); }
  eat() { this._tone(420, 0.1, 'sine', 0.4, 300); this._tone(540, 0.12, 'sine', 0.3, 380, 0.09); }
  build() { this._tone(220, 0.12, 'triangle', 0.45, 180); this._tone(330, 0.14, 'triangle', 0.35, 260, 0.1); }
  craft() { this._tone(520, 0.1, 'triangle', 0.4, 780); this._tone(780, 0.14, 'triangle', 0.35, 1040, 0.09); }
  hurt() { this._tone(180, 0.22, 'sawtooth', 0.4, 70); this._noise(0.15, 0.3, 500); }
  splash() { this._noise(0.25, 0.35, 700); }
  click() { this._tone(880, 0.05, 'sine', 0.25); }
  denied() { this._tone(200, 0.14, 'square', 0.2, 140); }
  howl() {
    // 狼嚎：上滑后下滑的正弦哨音，两声叠加
    this._tone(620, 0.9, 'sine', 0.16, 880);
    this._tone(930, 0.7, 'sine', 0.08, 700, 0.15);
  }
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.35, 'triangle', 0.4, null, i * 0.14));
  }
  gameover() {
    [392, 330, 262, 196].forEach((f, i) => this._tone(f, 0.4, 'triangle', 0.35, null, i * 0.18));
  }
  // 篝火噼啪：每帧由主循环按间隔调用
  fireCrackle(dt) {
    this._fireTimer -= dt;
    if (this._fireTimer <= 0) {
      this._fireTimer = 0.25 + Math.random() * 0.5;
      this._noise(0.05, 0.12, 1800 + Math.random() * 1200);
    }
  }
}
