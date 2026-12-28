/* GATE RUSH — Web Audio sound effects (no external files).
   window.GateAudio.play(name, opts) / .init() / .setMuted(bool) / .toggle() */
(function () {
  'use strict';

  var A = { ctx: null, master: null, muted: false, noiseBuf: null, last: {} };

  function ensure() {
    if (!A.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        A.ctx = new AC();
        A.master = A.ctx.createGain();
        A.master.gain.value = A.muted ? 0 : 0.55;
        A.master.connect(A.ctx.destination);
      } catch (e) { A.ctx = null; return null; }
    }
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) {} }
    return A.ctx;
  }

  function noiseBuffer(ctx) {
    if (A.noiseBuf && A.noiseBuf.sampleRate === ctx.sampleRate) return A.noiseBuf;
    var len = Math.floor(ctx.sampleRate * 0.6);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noiseBuf = buf;
    return buf;
  }

  function tone(ctx, o) {
    var t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(A.master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.02);
  }

  function noise(ctx, o) {
    var t0 = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    var flt = ctx.createBiquadFilter();
    flt.type = o.filter || 'lowpass';
    flt.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + o.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, o.vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(flt); flt.connect(g); g.connect(A.master);
    src.start(t0);
    src.stop(t0 + o.dur + 0.02);
  }

  var RATE = {
    shoot: 70, hit: 45, gateTick: 42, gib: 55, explode: 90, bossHit: 70, miss: 120, bossShot: 80
  };

  var SFX = {
    shoot: function (ctx) {
      var f = 640 + Math.random() * 120;
      tone(ctx, { type: 'square', f0: f, f1: 360, dur: 0.055, vol: 0.028 });
    },
    hit: function (ctx) {
      tone(ctx, { type: 'triangle', f0: 260 + Math.random() * 60, f1: 150, dur: 0.04, vol: 0.05 });
    },
    gateTick: function (ctx, o) {
      var p = Math.max(-12, Math.min(60, (o && o.pitch) || 0));
      tone(ctx, { type: 'sine', f0: 700 + p * 22, f1: 980 + p * 22, dur: 0.055, vol: 0.07 });
    },
    gateGood: function (ctx) {
      tone(ctx, { type: 'triangle', f0: 523, dur: 0.09, vol: 0.11 });
      tone(ctx, { type: 'triangle', f0: 659, dur: 0.09, vol: 0.11, delay: 0.06 });
      tone(ctx, { type: 'triangle', f0: 784, dur: 0.14, vol: 0.12, delay: 0.12 });
    },
    gateBad: function (ctx) {
      tone(ctx, { type: 'sawtooth', f0: 300, f1: 110, dur: 0.22, vol: 0.12 });
      noise(ctx, { f0: 500, f1: 120, dur: 0.18, vol: 0.1 });
    },
    miss: function (ctx) {
      tone(ctx, { type: 'sine', f0: 300, f1: 220, dur: 0.09, vol: 0.05 });
    },
    gib: function (ctx) {
      noise(ctx, { f0: 1800, f1: 300, dur: 0.09, vol: 0.1 });
      tone(ctx, { type: 'square', f0: 300, f1: 120, dur: 0.07, vol: 0.05 });
    },
    explode: function (ctx) {
      noise(ctx, { f0: 1400, f1: 90, dur: 0.42, vol: 0.32 });
      tone(ctx, { type: 'sine', f0: 130, f1: 40, dur: 0.38, vol: 0.24 });
    },
    playerHit: function (ctx) {
      tone(ctx, { type: 'sawtooth', f0: 170, f1: 55, dur: 0.2, vol: 0.24 });
      noise(ctx, { f0: 700, f1: 150, dur: 0.16, vol: 0.2 });
    },
    bossHit: function (ctx) {
      tone(ctx, { type: 'sine', f0: 110, f1: 60, dur: 0.09, vol: 0.14 });
    },
    bossWarn: function (ctx) {
      for (var i = 0; i < 3; i++) {
        tone(ctx, { type: 'square', f0: 440, f1: 440, dur: 0.13, vol: 0.09, delay: i * 0.24 });
        tone(ctx, { type: 'square', f0: 330, f1: 330, dur: 0.13, vol: 0.09, delay: i * 0.24 + 0.12 });
      }
    },
    bossShot: function (ctx) {
      tone(ctx, { type: 'sawtooth', f0: 460, f1: 150, dur: 0.16, vol: 0.1 });
    },
    bossDown: function (ctx) {
      noise(ctx, { f0: 2000, f1: 60, dur: 0.9, vol: 0.4 });
      tone(ctx, { type: 'sawtooth', f0: 220, f1: 30, dur: 0.8, vol: 0.2 });
    },
    powerup: function (ctx) {
      tone(ctx, { type: 'triangle', f0: 660, dur: 0.1, vol: 0.11 });
      tone(ctx, { type: 'triangle', f0: 880, dur: 0.1, vol: 0.11, delay: 0.07 });
      tone(ctx, { type: 'triangle', f0: 1320, dur: 0.16, vol: 0.12, delay: 0.14 });
    },
    stageClear: function (ctx) {
      var seq = [523, 659, 784, 1046, 1318];
      for (var i = 0; i < seq.length; i++) {
        tone(ctx, { type: 'triangle', f0: seq[i], dur: 0.2, vol: 0.13, delay: i * 0.1 });
      }
    },
    gameOver: function (ctx) {
      var seq = [440, 349, 294, 220];
      for (var i = 0; i < seq.length; i++) {
        tone(ctx, { type: 'sawtooth', f0: seq[i], f1: seq[i] * 0.97, dur: 0.26, vol: 0.1, delay: i * 0.18 });
      }
    },
    buy: function (ctx) {
      tone(ctx, { type: 'triangle', f0: 880, dur: 0.08, vol: 0.12 });
      tone(ctx, { type: 'triangle', f0: 1320, dur: 0.14, vol: 0.12, delay: 0.07 });
    },
    deny: function (ctx) {
      tone(ctx, { type: 'square', f0: 200, f1: 160, dur: 0.12, vol: 0.07 });
    },
    click: function (ctx) {
      tone(ctx, { type: 'triangle', f0: 900, f1: 1200, dur: 0.05, vol: 0.08 });
    }
  };

  window.GateAudio = {
    init: function () { ensure(); },
    unlock: function () { ensure(); },
    isMuted: function () { return A.muted; },
    setMuted: function (m) {
      A.muted = !!m;
      if (A.master) A.master.gain.value = A.muted ? 0 : 0.55;
    },
    play: function (name, opts) {
      if (A.muted) return;
      var ctx = ensure();
      if (!ctx) return;
      var fn = SFX[name];
      if (!fn) return;
      var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var gap = RATE[name] || 0;
      if (gap && A.last[name] && now - A.last[name] < gap) return;
      A.last[name] = now;
      try { fn(ctx, opts || {}); } catch (e) {}
    }
  };
})();
