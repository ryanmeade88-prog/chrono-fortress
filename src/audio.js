// Web Audio API Synthesizer for Chrono-Fortress: Ghosts of the Empire
// Zero external audio files required; unlocks cleanly on first tap/click for iPad & Desktop.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.32;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.32, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  _ready() {
    if (this.muted || !this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _tone(freq, endFreq, duration, type = 'sine', vol = 0.25, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  _noise(duration, filterFreq = 900, vol = 0.18, filterType = 'bandpass') {
    if (!this._ready()) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  playPlace() {
    this._tone(130, 55, 0.14, 'triangle', 0.35);
    this._tone(260, 180, 0.08, 'sine', 0.18, 0.02);
  }

  playUpgrade() {
    this._tone(392, 392, 0.12, 'triangle', 0.22, 0);
    this._tone(493.88, 493.88, 0.14, 'triangle', 0.22, 0.08);
    this._tone(587.33, 587.33, 0.24, 'triangle', 0.26, 0.16);
  }

  playSell() {
    this._tone(987, 1318, 0.08, 'sine', 0.18, 0);
    this._tone(1318, 1567, 0.12, 'sine', 0.16, 0.06);
  }

  playSword() {
    const jitter = 0.92 + Math.random() * 0.16;
    this._noise(0.07, 2200 * jitter, 0.16, 'highpass');
    this._tone(520 * jitter, 180, 0.09, 'sawtooth', 0.14);
  }

  playBow() {
    const jitter = 0.94 + Math.random() * 0.12;
    this._tone(680 * jitter, 240, 0.08, 'triangle', 0.16);
    this._noise(0.06, 1600, 0.08, 'bandpass');
  }

  playBallista() {
    this._tone(160, 48, 0.2, 'sawtooth', 0.28);
    this._noise(0.12, 650, 0.22, 'lowpass');
  }

  playFire() {
    this._noise(0.22, 520, 0.2, 'bandpass');
    this._tone(220, 95, 0.18, 'sawtooth', 0.12);
  }

  playChrono() {
    const base = 740 + Math.random() * 120;
    this._tone(base, base * 1.45, 0.26, 'sine', 0.16, 0);
    this._tone(base * 1.5, base * 0.95, 0.28, 'triangle', 0.1, 0.04);
  }

  playChronoPulse() {
    this._tone(880, 220, 0.55, 'sine', 0.28, 0);
    this._tone(1320, 440, 0.55, 'triangle', 0.2, 0.05);
    this._noise(0.35, 1400, 0.12, 'bandpass');
  }

  playBanner() {
    this._tone(330, 440, 0.16, 'triangle', 0.14);
  }

  playBanish() {
    const jitter = 0.9 + Math.random() * 0.2;
    this._tone(480 * jitter, 960 * jitter, 0.16, 'sine', 0.12);
  }

  playHorn() {
    // Roman Cornu brass horn
    this._tone(146.83, 146.83, 0.28, 'sawtooth', 0.18, 0);
    this._tone(220, 220, 0.42, 'sawtooth', 0.2, 0.18);
    this._tone(293.66, 290, 0.55, 'sawtooth', 0.22, 0.38);
  }

  playHitFortress() {
    this._tone(110, 42, 0.3, 'sawtooth', 0.32);
    this._noise(0.18, 300, 0.22, 'lowpass');
  }

  playVictory() {
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((n, i) => this._tone(n, n, 0.32, 'triangle', 0.24, i * 0.12));
  }

  playDefeat() {
    const notes = [293.66, 261.63, 220.0, 164.81];
    notes.forEach((n, i) => this._tone(n, n * 0.96, 0.36, 'sawtooth', 0.18, i * 0.16));
  }
}

export const sfx = new SoundEngine();
