/**
 * audio.js
 * Tiny procedural sound engine built directly on the Web Audio API —
 * no samples, no external files. Provides a looping rain/vinyl bed and
 * one-shot chimes for events (habit check, session complete, purchase).
 */

(function () {
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.rainNode = null;
      this.rainGain = null;
      this.enabled = true;
    }

    _ensureCtx() {
      if (this.ctx) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }

    setEnabled(on) {
      this.enabled = on;
      if (this.master) this.master.gain.value = on ? 0.5 : 0;
    }

    _unlock() {
      this._ensureCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    // --- one-shot chime: a short bell made from two detuned sine partials ---
    chime(freq = 660, duration = 0.5) {
      this._unlock();
      if (!this.enabled) return;
      const t0 = this.ctx.currentTime;
      [1, 2.01].forEach((mult, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * mult;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.3 : 0.12, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain).connect(this.master);
        osc.start(t0);
        osc.stop(t0 + duration + 0.05);
      });
    }

    chimeHabit() { this.chime(523.25, 0.35); }     // C5 — short and light
    chimeSession() { this.chime(392, 0.5); setTimeout(() => this.chime(523.25, 0.6), 140); } // G4 -> C5
    chimePurchase() { this.chime(784, 0.3); }      // G5 — bright coin sound

    // --- looping rain bed: filtered white noise ---
    toggleRain(on) {
      this._unlock();
      if (on && !this.rainNode) {
        const bufferSize = 2 * this.ctx.sampleRate;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1200;
        filter.Q.value = 0.6;

        const gain = this.ctx.createGain();
        gain.gain.value = 0;

        noise.connect(filter).connect(gain).connect(this.master);
        noise.start();
        gain.gain.linearRampToValueAtTime(0.06, this.ctx.currentTime + 1.2);

        this.rainNode = noise;
        this.rainGain = gain;
      } else if (!on && this.rainNode) {
        const node = this.rainNode, gain = this.rainGain;
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.8);
        setTimeout(() => { try { node.stop(); } catch (e) {} }, 900);
        this.rainNode = null;
        this.rainGain = null;
      }
    }
  }

  window.MHC = window.MHC || {};
  window.MHC.audio = new AudioEngine();
})();
