/* NEON MERGE — procedural audio (Web Audio API). Every sound is synthesized at runtime:
   no audio files, no external assets, no licensing concerns. */
(function (global) {
  'use strict';

  var AC = global.AudioContext || global.webkitAudioContext;

  // Merge ladder (C major pentatonic-ish, one note per tier 0..10)
  var MERGE_FREQ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  // Ambient loop: 4 bars in A minor, 8 steps (8th notes @ 100 BPM = 0.3s) per bar
  var PAD_CHORDS = [
    [110.0, 164.81, 220.0, 261.63], // Am
    [87.31, 130.81, 174.61, 220.0], // F
    [130.81, 196.0, 261.63, 329.63], // C
    [98.0, 146.83, 196.0, 246.94]   // G
  ];
  var ARP = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 659.25, 587.33];
  var ARP_PATTERN = [1, 0, 1, 1, 0, 1, 1, 0];
  var STEP_DUR = 0.3;

  function NeonAudio() {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.muted = false;
    this.musicOn = false;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._lastLand = 0;
  }

  NeonAudio.prototype.init = function () {
    if (this.ctx || !AC) return this.ctx;
    try {
      var ctx = new AC();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;

      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.85;
      this.sfx.connect(this.master);

      this.music = ctx.createGain();
      this.music.gain.value = 0.9;
      this.music.connect(this.master);
    } catch (e) {
      this.ctx = null;
    }
    return this.ctx;
  };

  NeonAudio.prototype.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch (e) { /* ignore */ }
    }
  };

  NeonAudio.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
  };

  // ---- low level synth voices -------------------------------------------
  NeonAudio.prototype.blip = function (opt) {
    if (!this.ctx || this.muted) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (opt.delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(opt.freq, t0);
    if (opt.to) {
      if (opt.curve === 'lin') o.frequency.linearRampToValueAtTime(opt.to, t0 + opt.dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + opt.dur);
    }
    var vol = opt.vol == null ? 0.2 : opt.vol;
    var atk = opt.attack == null ? 0.006 : opt.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opt.dur);
    o.connect(g);
    g.connect(opt.dest || this.sfx);
    o.start(t0);
    o.stop(t0 + opt.dur + 0.04);
  };

  NeonAudio.prototype.noise = function (opt) {
    if (!this.ctx || this.muted) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (opt.delay || 0);
    var dur = opt.dur || 0.15;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = opt.ftype || 'bandpass';
    f.frequency.setValueAtTime(opt.freq || 1800, t0);
    if (opt.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, opt.to), t0 + dur);
    f.Q.value = opt.q == null ? 0.8 : opt.q;
    var g = ctx.createGain();
    var vol = opt.vol == null ? 0.1 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    src.start(t0);
  };

  // ---- game sound effects ------------------------------------------------
  NeonAudio.prototype.click = function () {
    this.blip({ freq: 640, to: 880, type: 'triangle', dur: 0.07, vol: 0.08 });
  };

  NeonAudio.prototype.start = function () {
    if (!this.ctx) return;
    var notes = [392.0, 523.25, 659.25, 783.99];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.22, vol: 0.11, delay: i * 0.07 });
    }
    this.noise({ freq: 5200, to: 1200, dur: 0.35, vol: 0.035, q: 0.5, delay: 0.05 });
  };

  NeonAudio.prototype.drop = function (tier) {
    var f = 300 - Math.min(5, tier || 0) * 28;
    this.blip({ freq: f, to: f * 0.55, type: 'triangle', dur: 0.12, vol: 0.15 });
    this.blip({ freq: f * 2.02, to: f * 1.1, type: 'sine', dur: 0.07, vol: 0.045 });
  };

  NeonAudio.prototype.land = function (power) {
    if (!this.ctx) return;
    var now = this.ctx.currentTime;
    if (now - this._lastLand < 0.045) return;
    this._lastLand = now;
    var p = Math.min(1, Math.max(0.15, power || 0.3));
    this.blip({ freq: 150, to: 62, type: 'sine', dur: 0.14, vol: 0.05 + 0.11 * p });
  };

  NeonAudio.prototype.merge = function (tier, combo) {
    if (!this.ctx || this.muted) return;
    var idx = Math.max(0, Math.min(MERGE_FREQ.length - 1, tier));
    var f = MERGE_FREQ[idx];
    var vol = 0.13 + tier * 0.011;
    this.blip({ freq: f, to: f * 1.06, type: 'sine', dur: 0.26, vol: vol });
    this.blip({ freq: f * 2, to: f * 2.08, type: 'triangle', dur: 0.16, vol: vol * 0.4, delay: 0.012 });
    this.blip({ freq: f * 3, type: 'sine', dur: 0.12, vol: vol * 0.16, delay: 0.03 });
    this.noise({ freq: 900 + tier * 320, to: 260, dur: 0.11, vol: 0.045 + tier * 0.004, q: 1.2 });
    if (combo > 1) {
      for (var i = 0; i < 3; i++) {
        this.blip({
          freq: f * Math.pow(2, ((i + 2) * 2) / 12 + i * 0.1),
          type: 'triangle',
          dur: 0.14,
          vol: 0.055,
          delay: 0.05 + i * 0.045
        });
      }
    }
  };

  NeonAudio.prototype.coreBurst = function () {
    if (!this.ctx || this.muted) return;
    this.noise({ freq: 2400, to: 120, dur: 0.7, vol: 0.24, q: 0.6, ftype: 'lowpass' });
    this.blip({ freq: 90, to: 34, type: 'sine', dur: 0.8, vol: 0.32 });
    var chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < chord.length; i++) {
      this.blip({ freq: chord[i], type: 'triangle', dur: 0.6, vol: 0.085, delay: 0.03 + i * 0.04 });
    }
  };

  NeonAudio.prototype.gameOver = function () {
    if (!this.ctx || this.muted) return;
    this.blip({ freq: 440, to: 60, type: 'sawtooth', dur: 0.85, vol: 0.12, curve: 'lin' });
    this.blip({ freq: 220, to: 40, type: 'square', dur: 0.9, vol: 0.055, curve: 'lin', delay: 0.04 });
    this.noise({ freq: 1400, to: 90, dur: 0.7, vol: 0.13, ftype: 'lowpass', q: 0.5 });
  };

  NeonAudio.prototype.newRecord = function () {
    if (!this.ctx || this.muted) return;
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.34, vol: 0.13, delay: 0.1 + i * 0.075 });
    }
  };

  NeonAudio.prototype.pauseBlip = function (down) {
    this.blip({ freq: down ? 520 : 320, to: down ? 320 : 520, type: 'sine', dur: 0.1, vol: 0.075 });
  };

  // ---- soft generative ambient loop --------------------------------------
  NeonAudio.prototype.startMusic = function () {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.12;
    var self = this;
    this._timer = setInterval(function () { self._schedule(); }, 60);
  };

  NeonAudio.prototype.stopMusic = function () {
    this.musicOn = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  };

  NeonAudio.prototype._schedule = function () {
    if (!this.ctx) return;
    var now = this.ctx.currentTime;
    while (this._nextTime < now + 0.25) {
      this._playStep(this._step, this._nextTime);
      this._step++;
      this._nextTime += STEP_DUR;
    }
  };

  NeonAudio.prototype._playStep = function (step, t) {
    if (this.muted || !this.ctx) return;
    var ctx = this.ctx;
    var bar = Math.floor(step / 8) % 4;
    var s = step % 8;
    var chord = PAD_CHORDS[bar];
    var i, o, g;

    // Pad chord at the start of each bar (soft attack, ~3s decay)
    if (s === 0) {
      for (i = 0; i < chord.length; i++) {
        o = ctx.createOscillator();
        g = ctx.createGain();
        o.type = i === 0 ? 'sine' : 'triangle';
        o.frequency.value = chord[i];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.07 : 0.026, t + 0.6);
        g.gain.linearRampToValueAtTime(0.0001, t + 2.9);
        o.connect(g);
        g.connect(this.music);
        o.start(t);
        o.stop(t + 3.0);
      }
    }
    // Bass pulse on beats 1 and 3
    if (s === 0 || s === 4) {
      o = ctx.createOscillator();
      g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = chord[0];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.6);
    }
    // Sparse plucked arpeggio
    if (ARP_PATTERN[s]) {
      var f = ARP[(step * 3 + bar * 2) % ARP.length];
      o = ctx.createOscillator();
      g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.042, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.36);
    }
  };

  global.NeonAudio = NeonAudio;
})(typeof window !== 'undefined' ? window : this);
