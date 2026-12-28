/* 호호 붕어빵 — procedural audio (Web Audio API).
   Every sound, including the cozy background tune, is synthesized at runtime:
   no audio files, no external assets, no third-party melodies — all original. */
(function (global) {
  'use strict';

  var AC = global.AudioContext || global.webkitAudioContext;

  // F major pentatonic (F G A C D) — bright, warm bell ladder for combos
  var COMBO_FREQ = [698.46, 783.99, 880.0, 1046.5, 1174.66, 1396.91, 1567.98, 1760.0, 2093.0, 2349.32];

  // Original cozy winter loop: 32 eighth-notes @ 96 BPM (one loop = 10 s)
  var STEP_DUR = 60 / 96 / 2;
  var MELODY = [
    349.23, 0, 440.0, 523.25, 440.0, 0, 392.0, 440.0,
    349.23, 0, 523.25, 440.0, 392.0, 0, 349.23, 0,
    587.33, 0, 523.25, 440.0, 523.25, 0, 440.0, 392.0,
    349.23, 392.0, 440.0, 0, 349.23, 0, 0, 0
  ];
  var BASS = [
    87.31, 0, 0, 0, 130.81, 0, 0, 0,     // F2 . . . C3
    87.31, 0, 0, 0, 130.81, 0, 0, 0,     // F2 . . . C3
    146.83, 0, 0, 0, 110.0, 0, 0, 0,     // D3 . . . A2
    130.81, 0, 0, 0, 87.31, 0, 0, 0      // C3 . . . F2
  ];

  function HohoAudio() {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.muted = false;
    this.musicOn = false;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
  }

  HohoAudio.prototype.init = function () {
    if (this.ctx || !AC) return this.ctx;
    try {
      var ctx = new AC();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.92;

      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 20;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.master);

      this.music = ctx.createGain();
      this.music.gain.value = 0.85;
      this.music.connect(this.master);
    } catch (e) {
      this.ctx = null;
    }
    return this.ctx;
  };

  HohoAudio.prototype.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch (e) { /* ignore */ }
    }
  };

  HohoAudio.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime, 0.02);
    }
  };

  // ---- low level voices ---------------------------------------------------
  HohoAudio.prototype.blip = function (opt) {
    if (!this.ctx || this.muted) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (opt.delay || 0);
    var dur = opt.dur || 0.16;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(opt.freq, t0);
    if (opt.to) {
      if (opt.curve === 'lin') o.frequency.linearRampToValueAtTime(opt.to, t0 + dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + dur);
    }
    var vol = opt.vol == null ? 0.16 : opt.vol;
    var atk = opt.attack == null ? 0.006 : opt.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(opt.dest || this.sfx);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  };

  HohoAudio.prototype.noise = function (opt) {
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
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(opt.dest || this.sfx);
    src.start(t0);
  };

  // ---- game sound effects ---------------------------------------------------
  HohoAudio.prototype.click = function () {
    this.blip({ freq: 620, to: 800, type: 'triangle', dur: 0.07, vol: 0.07 });
  };

  // empty mold -> pour batter (soft wet puff)
  HohoAudio.prototype.pour = function () {
    this.noise({ freq: 900, to: 2400, dur: 0.14, vol: 0.055, q: 0.7, ftype: 'bandpass' });
    this.blip({ freq: 190, to: 130, type: 'sine', dur: 0.09, vol: 0.06 });
  };

  // golden flip — bell whose pitch climbs with the combo
  HohoAudio.prototype.flip = function (combo, fever) {
    if (!this.ctx || this.muted) return;
    var c = Math.max(1, combo || 1);
    var f = COMBO_FREQ[Math.min(COMBO_FREQ.length - 1, c - 1)];
    var vol = 0.13;
    this.blip({ freq: f, to: f * 1.03, type: 'sine', dur: 0.3, vol: vol });
    this.blip({ freq: f * 2, type: 'triangle', dur: 0.16, vol: vol * 0.34, delay: 0.012 });
    this.blip({ freq: f * 3, type: 'sine', dur: 0.12, vol: vol * 0.12, delay: 0.028 });
    this.noise({ freq: 2600, to: 900, dur: 0.1, vol: 0.035, q: 1.1, delay: 0.01 });
    if (fever) {
      this.blip({ freq: f * 4, type: 'sine', dur: 0.2, vol: 0.05, delay: 0.06 });
      this.blip({ freq: f * 5.04, type: 'sine', dur: 0.18, vol: 0.035, delay: 0.1 });
    }
  };

  // tapped too early — batter ruined
  HohoAudio.prototype.early = function () {
    this.blip({ freq: 240, to: 150, type: 'triangle', dur: 0.16, vol: 0.1 });
    this.noise({ freq: 500, to: 240, dur: 0.12, vol: 0.05, q: 0.6, ftype: 'lowpass' });
  };

  // burnt!
  HohoAudio.prototype.burn = function () {
    this.noise({ freq: 3200, to: 600, dur: 0.34, vol: 0.11, q: 0.7, ftype: 'bandpass' });
    this.blip({ freq: 130, to: 70, type: 'sawtooth', dur: 0.22, vol: 0.07, curve: 'lin' });
  };

  // customer served — coin chime + happy blips
  HohoAudio.prototype.serve = function () {
    if (!this.ctx || this.muted) return;
    this.blip({ freq: 987.77, type: 'triangle', dur: 0.16, vol: 0.1 });
    this.blip({ freq: 1318.51, type: 'triangle', dur: 0.26, vol: 0.11, delay: 0.075 });
    this.blip({ freq: 659.25, type: 'sine', dur: 0.16, vol: 0.06, delay: 0.02 });
    this.noise({ freq: 5200, to: 2400, dur: 0.16, vol: 0.03, q: 1.2, delay: 0.05 });
  };

  // new customer bell (ding-dong)
  HohoAudio.prototype.bell = function () {
    this.blip({ freq: 783.99, type: 'sine', dur: 0.34, vol: 0.075 });
    this.blip({ freq: 659.25, type: 'sine', dur: 0.46, vol: 0.075, delay: 0.13 });
  };

  // angry customer leaves
  HohoAudio.prototype.angry = function () {
    this.blip({ freq: 392.0, to: 330.0, type: 'triangle', dur: 0.18, vol: 0.1 });
    this.blip({ freq: 311.13, to: 233.08, type: 'triangle', dur: 0.32, vol: 0.1, delay: 0.16 });
  };

  // day up fanfare
  HohoAudio.prototype.dayUp = function () {
    if (!this.ctx || this.muted) return;
    var notes = [523.25, 698.46, 880.0, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.26, vol: 0.11, delay: i * 0.075 });
    }
  };

  // fever start
  HohoAudio.prototype.fever = function () {
    if (!this.ctx || this.muted) return;
    var notes = [440.0, 523.25, 659.25, 783.99, 880.0, 1046.5, 1318.51];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.2, vol: 0.085, delay: i * 0.055 });
    }
    this.noise({ freq: 5000, to: 1500, dur: 0.5, vol: 0.04, q: 0.6, delay: 0.1 });
  };

  // game over — gentle descending phrase
  HohoAudio.prototype.gameOver = function () {
    if (!this.ctx || this.muted) return;
    var notes = [523.25, 440.0, 349.23, 261.63];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.36, vol: 0.11, delay: 0.12 + i * 0.2 });
    }
    this.blip({ freq: 130.81, type: 'sine', dur: 1.1, vol: 0.08, delay: 0.1 });
  };

  HohoAudio.prototype.newRecord = function () {
    if (!this.ctx || this.muted) return;
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    for (var i = 0; i < notes.length; i++) {
      this.blip({ freq: notes[i], type: 'triangle', dur: 0.32, vol: 0.11, delay: 0.55 + i * 0.08 });
    }
  };

  HohoAudio.prototype.pauseBlip = function (down) {
    this.blip({ freq: down ? 520 : 340, to: down ? 340 : 520, type: 'sine', dur: 0.1, vol: 0.07 });
  };

  // ---- soft original winter loop -------------------------------------------
  HohoAudio.prototype.startMusic = function () {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.15;
    var self = this;
    this._timer = setInterval(function () { self._schedule(); }, 60);
  };

  HohoAudio.prototype.stopMusic = function () {
    this.musicOn = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  };

  HohoAudio.prototype._schedule = function () {
    if (!this.ctx) return;
    var now = this.ctx.currentTime;
    while (this._nextTime < now + 0.28) {
      this._playStep(this._step, this._nextTime);
      this._step++;
      this._nextTime += STEP_DUR;
    }
  };

  HohoAudio.prototype._playStep = function (step, t) {
    if (this.muted || !this.ctx) return;
    var ctx = this.ctx;
    var i = step % 32;
    var mf = MELODY[i];
    var bf = BASS[i];
    var o, g;

    if (mf) {
      o = ctx.createOscillator();
      g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = mf;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.042, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.54);

      // soft sine shadow one octave up for a music-box sparkle
      o = ctx.createOscillator();
      g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = mf * 2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.012, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.34);
    }

    if (bf) {
      o = ctx.createOscillator();
      g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = bf;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.075, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.9);
    }
  };

  global.HohoAudio = HohoAudio;
})(typeof window !== 'undefined' ? window : this);
