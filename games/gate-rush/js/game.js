/* GATE RUSH: Squad Shooter — core game (vanilla JS, canvas 2D, no dependencies).
   Pseudo-3D road: entities live in depth `d` (0 = player line, VIEW_DIST = horizon) and a
   lane coordinate `xRoad` in [-1, 1]. Bullets are plain screen-space tracers moving up. */
(function () {
  'use strict';

  // ============================================================ constants
  var W = 480, H = 854;
  var HORIZON_Y = 150;
  var PLAYER_Y = 772;
  var ANCHOR_Y = 742;
  var ROAD_TOP = 44;
  var ROAD_BOT = 232;
  var VIEW_DIST = 320;
  var SPEED = 108;
  var MAX_SQUAD = 30;
  var SEG = 46;
  var SAVE_KEY = 'gateRushSave_v1';
  var FONT = 'ui-sans-serif, system-ui, "Segoe UI", Roboto, "Liberation Sans", Arial, sans-serif';
  var TAU = Math.PI * 2;
  var MAX_BULLETS = 520;
  var AIM_RANGE = 235;

  var SPECIAL_CAP = { rapid: 4, pierce: 3, spread: 2 };
  var SPECIALS = {
    rapid:  { label: 'RAPID',  sub: 'FIRE RATE +30%', color: '#ffd24a' },
    pierce: { label: 'PIERCE', sub: 'PIERCE +1',      color: '#7dffb0' },
    spread: { label: 'SPREAD', sub: 'SPREAD +1',      color: '#ff8adf' }
  };
  var UPGRADES = {
    dmg:   { name: 'FIREPOWER',      desc: '+1 damage per bullet',      max: 4, costs: [40, 80, 140, 220] },
    squad: { name: 'STARTING SQUAD', desc: '+1 squad member at start',   max: 4, costs: [50, 100, 170, 260] },
    coin:  { name: 'COIN BONUS',     desc: '+25% coins from every kill', max: 3, costs: [60, 120, 200] }
  };
  var SHOP_ICONS = {
    dmg: '<svg viewBox="0 0 24 24"><path d="M13.5 2.5L5 13.5h5.4L9.6 21.5 19 10.2h-5.6z"/></svg>',
    squad: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-4 3.5-6 7.2-6s6.6 2 7.2 6z"/></svg>',
    coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10h6M9 14h6" stroke="#1a1200" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
  };
  var ENEMY_CFG = {
    grunt:  { extra: 22, radius: 17, dmg: 1, coins: 1 },
    runner: { extra: 72, radius: 13, dmg: 1, coins: 1 },
    brute:  { extra: 8,  radius: 27, dmg: 3, coins: 4 }
  };
  var SQUAD_OFFSETS = (function () {
    var rows = [1, 3, 5, 5, 5, 5, 6], out = [];
    for (var r = 0; r < rows.length; r++) {
      for (var i = 0; i < rows[r]; i++) {
        out.push({ x: (i - (rows[r] - 1) / 2) * 15, y: r === 0 ? 0 : 17 + (r - 1) * 13 });
      }
    }
    return out;
  })();

  // ============================================================ helpers
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function $(id) { return document.getElementById(id); }

  function rng32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var idSeq = 1;
  function nid() { return idSeq++; }

  function proj(d) {
    var t = 1 - d / VIEW_DIST;
    if (t < 0) t = 0; else if (t > 1.32) t = 1.32;
    var k = Math.pow(t, 1.55);
    return {
      k: k,
      y: HORIZON_Y + (PLAYER_Y - HORIZON_Y) * k,
      scale: 0.26 + 0.74 * k,
      half: ROAD_TOP + (ROAD_BOT - ROAD_TOP) * k
    };
  }
  function playerScreenX() { return W / 2 + G.px * ROAD_BOT; }

  // ============================================================ save data
  function defaultSave() { return { coins: 0, bestStage: 0, upg: { dmg: 0, squad: 0, coin: 0 }, muted: false, plays: 0 }; }
  function loadSave() {
    var d = defaultSave();
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return d;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return d;
      d.coins = Math.max(0, Math.floor(+s.coins || 0));
      d.bestStage = Math.max(0, Math.floor(+s.bestStage || 0));
      d.plays = Math.max(0, Math.floor(+s.plays || 0));
      d.muted = !!s.muted;
      if (s.upg) {
        for (var k in d.upg) d.upg[k] = clamp(Math.floor(+s.upg[k] || 0), 0, UPGRADES[k].max);
      }
    } catch (e) {}
    return d;
  }
  function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  var save = loadSave();

  // ============================================================ game state
  var G = null;

  function freshState(state) {
    return {
      state: state || 'menu',
      stage: 1, time: 0, dist: 0,
      events: [], evIdx: 0, bossAt: 1e9, bossSpawned: false, boss: null,
      entities: [], bullets: [], particles: [], floats: [],
      squad: 1, buffs: { rapid: 0, pierce: 0, spread: 0 }, dmg: 1,
      px: 0, targetX: 0, fireTimer: 0.25, prevSpread: 1,
      kills: 0, runCoins: 0,
      hitstop: 0, shake: 0, flash: 0,
      pendingClear: -1, pendingOver: -1,
      hintT: 0, phase: 'stage'
    };
  }

  function menuScene() {
    G = freshState('menu');
    G.squad = 1 + (save.upg.squad | 0);
    G.dmg = 1 + (save.upg.dmg | 0);
    hudCache = {};
    setHint(false);
  }

  function newRun() {
    G = freshState('playing');
    G.stage = 1;
    G.squad = 1 + (save.upg.squad | 0);
    G.dmg = 1 + (save.upg.dmg | 0);
    G.hintT = 3.2;
    G.fireTimer = 0.35;
    setupStage(1);
    save.plays = (save.plays | 0) + 1;
    writeSave();
    hudCache = {};
    showScreen(null);
    setHudVisible(true);
    updatePauseBtn();
    syncHud();
    setHint(true);
  }

  function setupStage(stage) {
    G.stage = stage;
    G.dist = 0; G.evIdx = 0;
    G.bossSpawned = false; G.boss = null;
    G.entities = []; G.bullets = []; G.particles = []; G.floats = [];
    G.pendingClear = -1; G.pendingOver = -1;
    G.hitstop = 0; G.shake = 0; G.flash = 0;
    G.px = 0; G.targetX = 0; G.fireTimer = 0.3;
    G.phase = 'stage';
    var built = buildStage(stage);
    G.events = built.events;
    G.bossAt = built.bossAt;
  }

  function nextStage() {
    if (G.state !== 'stageclear') return;
    G.state = 'playing';
    setupStage(G.stage + 1);
    G.hintT = 0;
    showScreen(null);
    setHudVisible(true);
    updatePauseBtn();
    hudCache = {};
    syncHud();
    GateAudio.play('click');
  }

  function quitToMenu() {
    menuScene();
    showScreen('start');
    setHudVisible(false);
    updatePauseBtn();
    refreshStart();
  }

  // ============================================================ stage script
  function gateX(side) { return side < 0 ? [-0.94, 0] : [0, 0.94]; }

  // the two gates of a pair meet at the centre line: px <= 0 takes the left gate, px > 0 the right one
  function gateCovers(g, px) {
    if (g.xR <= 0) return px >= g.xL && px <= 0;
    return px > 0 && px <= g.xR;
  }

  function mkGate(side, gtype, value, special) {
    var bx = gateX(side);
    var g = {
      kind: 'gate', id: nid(), d: VIEW_DIST, xL: bx[0], xR: bx[1],
      gtype: gtype, value: value, baseValue: value, special: special || null,
      passed: false, applied: false, flash: 0, charge: 0
    };
    if (gtype === 'add') g.maxValue = value > 0 ? value + 20 : 20;
    else if (gtype === 'mul') g.maxValue = 400;
    else g.maxValue = value;
    return g;
  }

  // first pair of every stage: a plain squad boost vs a small penalty (teaches the gate rule)
  function openingGates(rnd) {
    var side = rnd() < 0.5 ? -1 : 1;
    var good = mkGate(side, 'add', 6);
    var bad = mkGate(-side, 'add', -3);
    return side < 0 ? [good, bad] : [bad, good];
  }

  function gatePair(stage, rnd, opening) {
    var goodSide = rnd() < 0.5 ? -1 : 1;
    var specials = ['rapid', 'pierce', 'spread'];
    var sp = specials[Math.floor(rnd() * 3) % 3];
    var addGood = 5 + Math.floor(rnd() * 3) * 2; // 5, 7, 9
    var mode = opening ? 0 : rnd();
    var good, bad, a, b;
    if (mode < 0.44) {
      var gr = rnd();
      if (gr < 0.2) good = mkGate(goodSide, 'special', 0, sp);
      else if (gr < 0.45) good = mkGate(goodSide, 'mul', rnd() < 0.3 ? 3 : 2);
      else good = mkGate(goodSide, 'add', addGood + (stage > 2 ? 2 : 0));
      bad = rnd() < 0.3 ? mkGate(-goodSide, 'mul', 50) : mkGate(-goodSide, 'add', -(3 + Math.floor(rnd() * 3)));
      return goodSide < 0 ? [good, bad] : [bad, good];
    }
    if (mode < 0.84) {
      var mix = rnd();
      if (mix < 0.4) {
        a = mkGate(-1, 'add', 4 + Math.floor(rnd() * 2) * 2);
        b = mkGate(1, 'add', 8 + Math.floor(rnd() * 2) * 2);
      } else if (mix < 0.72) {
        a = mkGate(-1, 'add', addGood);
        b = mkGate(1, 'mul', 2);
      } else {
        a = mkGate(-1, 'special', 0, sp);
        b = mkGate(1, 'add', addGood);
      }
      return rnd() < 0.5 ? [a, b] : [b, a];
    }
    a = mkGate(-1, 'special', 0, sp);
    b = mkGate(1, 'add', -(3 + Math.floor(rnd() * 2)));
    return rnd() < 0.5 ? [a, b] : [b, a];
  }

  function mkEnemy(type, xRoad, hp) {
    var c = ENEMY_CFG[type];
    return {
      kind: 'enemy', id: nid(), type: type, d: VIEW_DIST, xRoad: clamp(xRoad, -0.8, 0.8),
      hp: hp, maxHp: hp, extra: c.extra, radius: c.radius, dmg: c.dmg, coins: c.coins, hitFlash: 0
    };
  }

  function enemyWave(stage, hpScale, rnd, small) {
    var out = [], r = rnd(), i, n;
    var gruntHp = Math.max(2, Math.round((2 + stage * 1.15) * hpScale));
    if (!small && r < 0.22) {
      var bh = Math.max(6, Math.round((10 + stage * 3) * hpScale));
      out.push(mkEnemy('brute', (rnd() - 0.5) * 0.5, bh));
      if (stage >= 2) {
        out.push(mkEnemy('grunt', -0.62, gruntHp));
        out.push(mkEnemy('grunt', 0.62, gruntHp));
      }
      return out;
    }
    if (!small && r < 0.46) {
      n = 2 + Math.floor(rnd() * 3);
      var rhp = Math.max(1, Math.round((2 + stage * 0.7) * hpScale));
      for (i = 0; i < n; i++) out.push(mkEnemy('runner', -0.74 + (1.48 * (i + 0.5)) / n + (rnd() - 0.5) * 0.14, rhp));
      return out;
    }
    n = small ? 2 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 3);
    for (i = 0; i < n; i++) out.push(mkEnemy('grunt', -0.78 + (1.56 * (i + 0.5)) / n, gruntHp));
    return out;
  }

  function barrelGroup(stage, rnd) {
    var out = [];
    var n = 1 + (rnd() < 0.35 ? 1 : 0);
    var hp = Math.max(6, Math.round((8 + stage * 4) * Math.pow(1.35, stage - 1)));
    for (var i = 0; i < n; i++) {
      out.push({ kind: 'barrel', id: nid(), d: VIEW_DIST, xRoad: (rnd() - 0.5) * 1.0, hp: hp, maxHp: hp, radius: 21, blast: hp * 5, hitFlash: 0 });
    }
    return out;
  }

  function crateGroup(stage, rnd) {
    var hp = 4 + stage * 2;
    return [{ kind: 'crate', id: nid(), d: VIEW_DIST, xRoad: (rnd() - 0.5) * 1.1, hp: hp, maxHp: hp, radius: 20, hitFlash: 0 }];
  }

  function buildStage(stage) {
    var rnd = rng32((0x9e3779b1 ^ (stage * 7919 + 17)) >>> 0);
    var hpScale = Math.pow(1.6, stage - 1);
    var events = [];
    // warm-up: three gate pairs before the first enemy wave arrives
    events.push({ at: 150, spawns: openingGates(rnd) });
    events.push({ at: 440, spawns: gatePair(stage, rnd, false) });
    events.push({ at: 730, spawns: gatePair(stage, rnd, false) });
    var pos = 1000;
    var end = 2250;
    while (pos < end) {
      var r = rnd();
      if (r < 0.30) {
        events.push({ at: pos, spawns: gatePair(stage, rnd, false) });
        pos += 210 + Math.floor(rnd() * 60);
      } else if (r < 0.80) {
        events.push({ at: pos, spawns: enemyWave(stage, hpScale, rnd, false) });
        pos += 150 + Math.floor(rnd() * 55);
      } else if (r < 0.92) {
        events.push({ at: pos, spawns: barrelGroup(stage, rnd) });
        pos += 170 + Math.floor(rnd() * 50);
      } else {
        events.push({ at: pos, spawns: crateGroup(stage, rnd) });
        pos += 160 + Math.floor(rnd() * 40);
      }
      if (pos < end && rnd() < 0.4) {
        events.push({ at: Math.max(20, pos - 80), spawns: enemyWave(stage, hpScale, rnd, true) });
      }
    }
    events.sort(function (a, b) { return a.at - b.at; });
    var bossAt = 2600 + Math.floor(rnd() * 150);
    return { events: events, bossAt: bossAt };
  }

  // ============================================================ spawning
  function spawnDue() {
    while (G.evIdx < G.events.length && G.events[G.evIdx].at <= G.dist) {
      var ev = G.events[G.evIdx++];
      for (var i = 0; i < ev.spawns.length; i++) {
        var s = ev.spawns[i], e = {};
        for (var k in s) e[k] = s[k];
        e.d = VIEW_DIST;
        if (e.kind === 'gate') { e.passed = false; e.applied = false; e.flash = 0; e.charge = 0; }
        else e.hitFlash = 0;
        G.entities.push(e);
      }
    }
    if (!G.bossSpawned && G.dist >= G.bossAt) spawnBoss();
  }

  function spawnBoss() {
    G.bossSpawned = true;
    var hp = Math.round(700 * Math.pow(1.55, G.stage - 1));
    G.boss = { kind: 'boss', id: nid(), d: VIEW_DIST, xRoad: 0, hp: hp, maxHp: hp, radius: 64, state: 'enter', t: 0, swayT: 0, fireTimer: 1.5, summonT: 5.5, hitFlash: 0 };
    G.phase = 'boss';
    addFloat(W / 2, 330, 'BOSS INCOMING', '#ff6c86', 34, 1.5);
    G.shake = Math.max(G.shake, 7);
    GateAudio.play('bossWarn');
  }

  function summonMinions() {
    var hpScale = Math.pow(1.6, G.stage - 1);
    var hp = Math.max(2, Math.round((3 + G.stage * 1.15) * hpScale * 0.8));
    var xs = [-0.6, 0, 0.6];
    for (var i = 0; i < 3; i++) {
      var e = mkEnemy(i === 1 ? 'runner' : 'grunt', xs[i], i === 1 ? Math.max(1, Math.round(hp * 0.6)) : hp);
      e.d = VIEW_DIST;
      G.entities.push(e);
    }
  }

  // ============================================================ gate logic
  function gateLabel(g) {
    if (g.gtype === 'add') return (g.value > 0 ? '+' : '') + g.value;
    if (g.gtype === 'mul') {
      var p = g.value / 100;
      if (p < 1) return '÷' + Math.round(1 / p);
      return '×' + (p === Math.floor(p) ? p : p.toFixed(1));
    }
    return SPECIALS[g.special].label;
  }

  function gateColor(g) {
    if (g.gtype === 'special') return { a: '#3c2a0a', b: '#ffd24a', edge: '#ffe98a', text: '#fff6d0', glow: '#ffcf4a', good: true };
    if (g.gtype === 'add') {
      if (g.value > 0) return { a: '#0b2e5c', b: '#3fe6ff', edge: '#9df6ff', text: '#ffffff', glow: '#3fe6ff', good: true };
      if (g.value === 0) return { a: '#1b1f3a', b: '#8fa0c8', edge: '#c7d2ee', text: '#ffffff', glow: '#8fa0c8', good: true };
      return { a: '#4a0a1e', b: '#ff3b5c', edge: '#ff8fa6', text: '#ffffff', glow: '#ff3b5c', good: false };
    }
    if (g.value >= 100) return { a: '#1a1454', b: '#8f6bff', edge: '#c9b4ff', text: '#ffffff', glow: '#8f6bff', good: true };
    return { a: '#4a0a1e', b: '#ff3b5c', edge: '#ff8fa6', text: '#ffffff', glow: '#ff3b5c', good: false };
  }

  function gateHit(g, b) {
    g.flash = 1;
    var changed = false;
    if (g.gtype === 'add') {
      if (g.value < g.maxValue) { g.value += 1; changed = true; }
    } else if (g.gtype === 'mul') {
      g.charge += 1;
      if (g.charge >= 2) {
        g.charge = 0;
        if (g.value < g.maxValue) { g.value += 50; changed = true; }
      }
    }
    var gc = gateColor(g);
    spawnSparks(b.x, b.y, gc.edge, 2);
    if (changed) {
      GateAudio.play('gateTick', { pitch: g.gtype === 'add' ? g.value : g.value / 25 });
      if (g.gtype === 'add' && g.value === 1 && g.baseValue < 0) {
        addFloat(b.x, b.y - 10, 'FLIPPED!', '#7dffb0', 18, 0.85);
        GateAudio.play('powerup');
      } else {
        addFloat(b.x + (Math.random() * 14 - 7), b.y - 8, g.gtype === 'add' ? '+1' : '+', '#d8fbff', 12, 0.35);
      }
    }
  }

  function applyGate(g) {
    g.applied = true;
    if (!gateCovers(g, G.px)) return;
    var sx = W / 2 + G.px * ROAD_BOT;
    var label, good;
    if (g.gtype === 'add') {
      var v = g.value;
      setSquad(G.squad + v);
      label = (v > 0 ? '+' : '') + v;
      good = v >= 0;
    } else if (g.gtype === 'mul') {
      var ns = Math.floor(G.squad * g.value / 100);
      if (ns < 1) ns = 1;
      setSquad(ns);
      label = gateLabel(g);
      good = g.value >= 100;
    } else {
      var cur = G.buffs[g.special] | 0;
      if (cur < SPECIAL_CAP[g.special]) G.buffs[g.special] = cur + 1;
      else setSquad(G.squad + 3);
      label = SPECIALS[g.special].label;
      good = true;
    }
    addFloat(sx, ANCHOR_Y - 74, label, good ? '#7dffb0' : '#ff5c7a', 34, 1.0);
    if (good) {
      GateAudio.play('gateGood');
      spawnBurst(sx, ANCHOR_Y - 20, gateColor(g).glow, 10);
    } else {
      GateAudio.play('gateBad');
      G.flash = Math.min(1, G.flash + 0.4);
      G.shake = Math.max(G.shake, 6);
      spawnBurst(sx, ANCHOR_Y - 20, '#ff5c7a', 10);
    }
  }

  function setSquad(n) {
    n = Math.round(n);
    if (n < 0) n = 0;
    if (n > MAX_SQUAD) n = MAX_SQUAD;
    G.squad = n;
    if (n <= 0 && G.state === 'playing' && G.pendingOver < 0 && G.pendingClear < 0) {
      G.pendingOver = 0.8;
      G.shake = Math.max(G.shake, 14);
      G.flash = 1;
      GateAudio.play('gameOver');
    }
  }

  // ============================================================ combat
  function fireInterval() {
    return Math.max(0.055, 0.24 * Math.pow(0.72, G.buffs.rapid));
  }

  function fireVolley() {
    var n = G.squad;
    if (n <= 0) return;
    var bx = W / 2 + G.px * ROAD_BOT;
    var dmg = G.dmg, pierce = G.buffs.pierce, spread = G.buffs.spread;
    var tgt = pickAimTarget();
    G.prevSpread = -G.prevSpread;
    for (var i = 0; i < n; i++) {
      var off = SQUAD_OFFSETS[i] || SQUAD_OFFSETS[SQUAD_OFFSETS.length - 1];
      var x = bx + off.x, y = ANCHOR_Y + off.y - 11;
      var base = 0;
      if (tgt) base = clamp(Math.atan2(tgt.x - x, y - tgt.y), -0.45, 0.45);
      shoot(x, y, base, dmg, pierce);
      if (spread >= 1) shoot(x, y, base + G.prevSpread * 0.16, dmg, pierce);
      if (spread >= 2) shoot(x, y, base - G.prevSpread * 0.16, dmg, pierce);
    }
    GateAudio.play('shoot');
  }

  function shoot(x, y, ang, dmg, pierce) {
    var sp = 1050;
    pushBullet(x, y, Math.sin(ang) * sp, -Math.cos(ang) * sp, dmg, pierce);
  }

  // nearest threat within AIM_RANGE (with simple lead); null -> shoot straight ahead (into the gates)
  function pickAimTarget() {
    var best = null, bestD = 1e9, sy = ANCHOR_Y;
    if (G.boss) {
      var bp = proj(G.boss.d);
      best = { x: W / 2 + G.boss.xRoad * bp.half, y: bp.y };
      bestD = G.boss.d;
    }
    var ents = G.entities;
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (e.dead || e.d <= 0 || e.d > VIEW_DIST || e.d > AIM_RANGE) continue;
      if (e.kind !== 'enemy' && e.kind !== 'barrel' && e.kind !== 'crate') continue;
      if (e.d >= bestD) continue;
      var q = proj(e.d);
      var t = Math.max(0, sy - q.y) / 1000;
      var dd = e.d - (SPEED + (e.extra || 0)) * t;
      if (dd < 0) dd = 0;
      var xr = e.xRoad;
      if (e.kind === 'enemy') {
        var hr = e.type === 'runner' ? 0.55 : 0.3;
        xr = e.xRoad + clamp(G.px - e.xRoad, -hr * t, hr * t);
      }
      var q2 = proj(dd);
      best = { x: W / 2 + xr * q2.half, y: q2.y };
      bestD = e.d;
    }
    return best;
  }

  function pushBullet(x, y, vx, vy, dmg, pierce) {
    if (G.bullets.length >= MAX_BULLETS) return;
    G.bullets.push({ x: x, y: y, py: y + 10, vx: vx, vy: vy, dmg: dmg, pierce: pierce, hitIds: [], dead: false });
  }

  function enemyHit(e, dmg, bx, by) {
    e.hp -= dmg;
    e.hitFlash = 1;
    var p = proj(Math.max(0, e.d));
    var ex = W / 2 + e.xRoad * p.half, ey = p.y;
    if (e.hp <= 0) {
      killEnemy(e, ex, ey, p.scale);
    } else {
      GateAudio.play('hit');
      spawnSparks(bx, by, e.type === 'brute' ? '#ffc27a' : '#ffd0da', 2);
    }
  }

  function killEnemy(e, ex, ey, sc) {
    if (e.dead) return;
    e.dead = true;
    G.kills++;
    var got = addCoins(e.coins);
    spawnExplosion(ex, ey, sc, e.type === 'runner' ? '#ff6fe0' : (e.type === 'brute' ? '#ffb347' : '#ff5c7a'), e.type === 'brute' ? 1.5 : 1);
    if (e.type === 'brute') {
      G.shake = Math.max(G.shake, 7);
      G.hitstop = Math.max(G.hitstop, 0.03);
      GateAudio.play('explode');
    } else {
      GateAudio.play('gib');
    }
    addFloat(ex, ey - 16 * sc, '+' + got, '#ffe14d', 13 + 8 * sc, 0.6);
  }

  function barrelHit(b, dmg, bx, by) {
    b.hp -= dmg;
    b.hitFlash = 1;
    GateAudio.play('hit');
    spawnSparks(bx, by, '#ffcf6b', 2);
    if (b.hp <= 0) explodeBarrel(b);
  }

  function crateHit(c, dmg, bx, by) {
    c.hp -= dmg;
    c.hitFlash = 1;
    GateAudio.play('hit');
    spawnSparks(bx, by, '#d9c4ff', 2);
    if (c.hp <= 0) openCrate(c);
  }

  function explodeBarrel(b) {
    if (b.exploding) return;
    b.exploding = true;
    b.dead = true;
    var p = proj(Math.max(0, b.d));
    var bx = W / 2 + b.xRoad * p.half, by = p.y;
    var R = 130 * p.scale + 36;
    spawnExplosion(bx, by, p.scale * 1.7, '#ffb347', 1.5);
    spawnRing(bx, by, R, '#ffd24a', 0.45);
    G.shake = Math.max(G.shake, 11);
    G.hitstop = Math.max(G.hitstop, 0.05);
    GateAudio.play('explode');
    var blast = b.blast;
    for (var i = 0; i < G.entities.length; i++) {
      var e = G.entities[i];
      if (e.dead || e === b) continue;
      if (e.kind === 'enemy') {
        if (e.d <= 0) continue;
        var q = proj(e.d);
        var ex = W / 2 + e.xRoad * q.half, ey = q.y;
        if (Math.hypot(ex - bx, ey - by) <= R + e.radius * q.scale) enemyHit(e, blast, ex, ey);
      } else if (e.kind === 'barrel') {
        if (e.d <= 0 || e.exploding) continue;
        var q2 = proj(e.d);
        var ex2 = W / 2 + e.xRoad * q2.half, ey2 = q2.y;
        if (Math.hypot(ex2 - bx, ey2 - by) <= R) explodeBarrel(e);
      } else if (e.kind === 'crate') {
        if (e.d <= 0) continue;
        var q3 = proj(e.d);
        var ex3 = W / 2 + e.xRoad * q3.half, ey3 = q3.y;
        if (Math.hypot(ex3 - bx, ey3 - by) <= R) { e.hp -= blast; if (e.hp <= 0) openCrate(e); }
      }
    }
    if (G.boss) {
      var bp = proj(G.boss.d);
      var bxs = W / 2 + G.boss.xRoad * bp.half, bys = bp.y;
      if (Math.hypot(bxs - bx, bys - by) <= R + G.boss.radius * bp.scale) damageBoss(blast * 0.5);
    }
    addCoins(2);
  }

  function openCrate(c) {
    if (c.dead && c.opened) return;
    c.dead = true;
    c.opened = true;
    var p = proj(Math.max(0, c.d));
    var x = W / 2 + c.xRoad * p.half, y = p.y;
    var pool = [];
    for (var k in SPECIAL_CAP) if ((G.buffs[k] | 0) < SPECIAL_CAP[k]) pool.push(k);
    spawnExplosion(x, y, p.scale * 1.1, '#b28cff', 0.8);
    GateAudio.play('powerup');
    if (pool.length) {
      var s = pool[Math.floor(Math.random() * pool.length)];
      G.buffs[s] = (G.buffs[s] | 0) + 1;
      addFloat(x, y - 34, SPECIALS[s].label + ' +1', SPECIALS[s].color, 20, 1.15);
    } else {
      addFloat(x, y - 34, '+10', '#ffe14d', 20, 1.0);
      addCoins(10);
    }
    addCoins(3);
  }

  function updateBoss(sdt) {
    var b = G.boss;
    if (!b) return;
    b.t += sdt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - sdt * 6);
    if (b.state === 'enter') {
      b.d -= 98 * sdt;
      if (b.d <= 128) { b.d = 128; b.state = 'fight'; }
      return;
    }
    if (b.state === 'fight') {
      b.swayT += sdt;
      b.xRoad = Math.sin(b.swayT * 0.9) * 0.55;
      b.fireTimer -= sdt;
      if (b.fireTimer <= 0) {
        b.fireTimer = Math.max(0.85, 1.7 - G.stage * 0.06);
        fireBossShot(b);
      }
      if (G.stage >= 2) {
        b.summonT -= sdt;
        if (b.summonT <= 0) { b.summonT = 6.5; summonMinions(); }
      }
    }
  }

  function fireBossShot(b) {
    var p = proj(b.d);
    var bx = W / 2 + b.xRoad * p.half, by = p.y + 16 * p.scale;
    var tx = W / 2 + G.px * ROAD_BOT, ty = ANCHOR_Y + 26;
    var base = Math.atan2(ty - by, tx - bx);
    var n = Math.min(3, 1 + Math.floor((G.stage - 1) / 2));
    var sp = 235 + G.stage * 9;
    for (var i = 0; i < n; i++) {
      var ang = base + (i - (n - 1) / 2) * 0.24;
      G.entities.push({ kind: 'proj', id: nid(), x: bx, y: by, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 10, t: 0, dead: false });
    }
    GateAudio.play('bossShot');
  }

  function damageBoss(dmg) {
    var b = G.boss;
    if (!b) return;
    b.hp -= dmg;
    b.hitFlash = 1;
    if (b.hp > 0) { GateAudio.play('bossHit'); return; }
    b.hp = 0;
    bossDefeated(b);
  }

  function bossDefeated(b) {
    var p = proj(b.d);
    var bx = W / 2 + b.xRoad * p.half, by = p.y, sc = p.scale;
    G.boss = null;
    for (var i = 0; i < 5; i++) {
      spawnExplosion(bx + (Math.random() - 0.5) * 80, by + (Math.random() - 0.5) * 70, sc * (1.2 + i * 0.22), i % 2 ? '#ffd24a' : '#ff5c7a', 1.7);
    }
    G.shake = 18;
    G.hitstop = 0.1;
    G.flash = 0.35;
    GateAudio.play('bossDown');
    var reward = 15 + G.stage * 5;
    var got = addCoins(reward);
    addFloat(bx, by - 54, 'BOSS DOWN  +' + got, '#ffe14d', 26, 1.5);
    G.pendingClear = 1.0;
    G.phase = 'cleared';
  }

  function hitPlayer(dmg, x, y) {
    G.flash = Math.min(1, G.flash + 0.55);
    G.shake = Math.max(G.shake, 8);
    spawnBurst(x, y, '#ff4d6d', 12);
    spawnRing(x, y, 50, '#ff4d6d', 0.3);
    GateAudio.play('playerHit');
    setSquad(G.squad - dmg);
    addFloat(x, y - 30, '-' + dmg, '#ff5c7a', 26, 0.8);
  }

  function coinMult() { return 1 + 0.25 * (save.upg.coin | 0); }
  function addCoins(base) {
    var amt = Math.max(1, Math.round(base * coinMult()));
    save.coins += amt;
    G.runCoins += amt;
    writeSave();
    return amt;
  }

  // ============================================================ fx factories
  function addFloat(x, y, text, color, size, life) {
    if (G.floats.length > 44) G.floats.shift();
    G.floats.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 18, life: life || 0.7, max: life || 0.7, vy: -54 });
  }
  function addParticle(p) {
    if (G.particles.length > 420) G.particles.shift();
    G.particles.push(p);
  }
  function spawnSparks(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = 60 + Math.random() * 180;
      addParticle({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, max: 0.22 + Math.random() * 0.16, life: 0, size: 1.6 + Math.random() * 1.6, color: color, grav: 300 });
    }
  }
  function spawnBurst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU + Math.random() * 0.5, sp = 120 + Math.random() * 220;
      addParticle({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: 0.35 + Math.random() * 0.25, life: 0, size: 2 + Math.random() * 2, color: color, grav: 200 });
    }
  }
  function spawnRing(x, y, r, color, life) {
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, max: life || 0.4, life: 0, size: r, color: color, grav: 0 });
  }
  function spawnExplosion(x, y, sc, color, power) {
    power = power || 1;
    spawnRing(x, y, 84 * sc * power, color, 0.36);
    spawnRing(x, y, 46 * sc * power, '#ffffff', 0.22);
    var n = Math.round(10 + 8 * power);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = (70 + Math.random() * 300) * sc * power;
      addParticle({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, max: 0.3 + Math.random() * 0.35, life: 0, size: 2.4 + Math.random() * 2.6, color: i % 3 === 0 ? '#ffffff' : color, grav: 220 });
    }
    addParticle({ type: 'flash', x: x, y: y, vx: 0, vy: 0, max: 0.14, life: 0, size: 40 * sc * power, color: color, grav: 0 });
  }

  function updateFx(dt) {
    var i, p, damp = 1 - Math.min(0.9, 2.4 * dt);
    for (i = 0; i < G.particles.length; i++) {
      p = G.particles[i];
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= damp;
      p.vy += (p.grav || 0) * dt;
    }
    var w = 0;
    for (i = 0; i < G.particles.length; i++) if (G.particles[i].life < G.particles[i].max) G.particles[w++] = G.particles[i];
    G.particles.length = w;
    for (i = 0; i < G.floats.length; i++) {
      G.floats[i].life -= dt;
      G.floats[i].y += G.floats[i].vy * dt;
      G.floats[i].vy *= (1 - Math.min(0.9, 1.4 * dt));
    }
    w = 0;
    for (i = 0; i < G.floats.length; i++) if (G.floats[i].life > 0) G.floats[w++] = G.floats[i];
    G.floats.length = w;
  }

  // ============================================================ core update
  function update(dt) {
    if (G.state !== 'playing') return;
    G.time += dt;

    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * (G.shake * 5 + 8));
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 3.0);

    if (G.pendingOver >= 0) {
      G.pendingOver -= dt;
      updateFx(dt);
      if (G.pendingOver <= 0) { G.pendingOver = -1; finishGameOver(); }
      return;
    }
    if (G.pendingClear >= 0) {
      G.pendingClear -= dt;
      updateFx(dt);
      if (G.pendingClear <= 0) { G.pendingClear = -1; finishStageClear(); }
      return;
    }

    var sdt = dt;
    if (G.hitstop > 0) { G.hitstop -= dt; sdt = dt * 0.12; }

    // ---- player movement
    var mv = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) mv -= 1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) mv += 1;
    if (mv !== 0 && !drag) G.targetX = clamp(G.targetX + mv * 2.0 * dt, -0.92, 0.92);
    G.px += (G.targetX - G.px) * Math.min(1, dt * 15);

    if (G.hintT > 0) {
      G.hintT -= dt;
      if (G.hintT <= 0) setHint(false);
    }

    // ---- auto fire
    G.fireTimer -= sdt;
    if (G.fireTimer <= 0) {
      G.fireTimer += fireInterval();
      if (G.fireTimer < 0) G.fireTimer = fireInterval();
      fireVolley();
    }

    // ---- scroll & spawns
    G.dist += SPEED * sdt;
    spawnDue();

    // ---- entities
    var ents = G.entities;
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      if (e.dead) continue;
      if (e.kind === 'gate') {
        if (e.flash > 0) e.flash = Math.max(0, e.flash - sdt * 6);
        e.d -= SPEED * sdt;
        if (!e.passed && e.d <= 0) {
          e.passed = true;
          if (gateCovers(e, G.px)) applyGate(e);
          else GateAudio.play('miss');
        }
        if (e.d < -20) e.dead = true;
      } else if (e.kind === 'enemy') {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - sdt * 8);
        e.d -= (SPEED + e.extra) * sdt;
        var hr = e.type === 'runner' ? 0.55 : 0.3;
        var dxp = G.px - e.xRoad;
        if (Math.abs(dxp) > 0.008) e.xRoad += clamp(dxp, -hr * sdt, hr * sdt);
        if (e.d <= 0) {
          e.dead = true;
          hitPlayer(e.dmg, W / 2 + e.xRoad * ROAD_BOT, PLAYER_Y - 14);
        }
      } else if (e.kind === 'barrel' || e.kind === 'crate') {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - sdt * 8);
        e.d -= SPEED * sdt;
        if (e.d <= -6) e.dead = true;
      } else if (e.kind === 'proj') {
        e.x += e.vx * sdt; e.y += e.vy * sdt; e.t += sdt;
        var ax = W / 2 + G.px * ROAD_BOT, ay = ANCHOR_Y + 28;
        var ddx = e.x - ax, ddy = e.y - ay;
        if (ddx * ddx + ddy * ddy < 36 * 36) {
          e.dead = true;
          hitPlayer(2, e.x, e.y);
        } else if (e.y > H + 30 || e.x < -30 || e.x > W + 30 || e.y < -40) {
          e.dead = true;
        }
      }
    }

    updateBoss(sdt);
    updateBullets(sdt);

    // ---- compact
    var w = 0;
    for (var j = 0; j < ents.length; j++) if (!ents[j].dead) ents[w++] = ents[j];
    ents.length = w;

    updateFx(dt);
    syncHud();
  }

  function updateBullets(sdt) {
    var ents = G.entities, boss = G.boss;
    for (var bi = 0; bi < G.bullets.length; bi++) {
      var b = G.bullets[bi];
      if (b.dead) continue;
      b.py = b.y;
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      if (b.y < -40 || b.x < -40 || b.x > W + 40) { b.dead = true; continue; }

      var hit = null, hitY = -1e9, i, e, p, ex, ey, r;

      for (i = 0; i < ents.length; i++) {
        e = ents[i];
        if (e.dead) continue;
        if (e.kind === 'gate') {
          if (e.passed || e.d <= 0 || e.d > VIEW_DIST) continue;
          p = proj(e.d);
          var gx0 = W / 2 + e.xL * p.half, gx1 = W / 2 + e.xR * p.half;
          if (b.x < gx0 || b.x > gx1) continue;
          var hh = 46 * p.scale;
          var gy = p.y - hh;
          if (gy + hh >= b.y - 2 && gy - hh <= b.py + 2 && gy > hitY) { hitY = gy; hit = e; }
        } else if (e.kind === 'enemy' || e.kind === 'barrel' || e.kind === 'crate') {
          if (e.d <= 0) continue;
          p = proj(e.d);
          ex = W / 2 + e.xRoad * p.half; ey = p.y; r = e.radius * p.scale + 2;
          if (Math.abs(b.x - ex) > r) continue;
          if (ey + r >= b.y - 2 && ey - r <= b.py + 2 && ey > hitY) { hitY = ey; hit = e; }
        }
      }
      if (!hit && boss && boss.d > 0 && boss.d <= VIEW_DIST) {
        p = proj(boss.d);
        ex = W / 2 + boss.xRoad * p.half; ey = p.y; r = boss.radius * p.scale + 2;
        if (Math.abs(b.x - ex) <= r && ey + r >= b.y - 2 && ey - r <= b.py + 2) hit = boss;
      }
      if (!hit) continue;

      if (hit.kind === 'gate') {
        gateHit(hit, b);
        b.dead = true;
      } else if (hit.kind === 'enemy') {
        if (b.hitIds.indexOf(hit.id) >= 0) continue;
        b.hitIds.push(hit.id);
        enemyHit(hit, b.dmg, b.x, b.y);
        if (b.pierce > 0) b.pierce--; else b.dead = true;
      } else if (hit.kind === 'barrel') {
        if (b.hitIds.indexOf(hit.id) >= 0) continue;
        b.hitIds.push(hit.id);
        barrelHit(hit, b.dmg, b.x, b.y);
        b.dead = true;
      } else if (hit.kind === 'crate') {
        if (b.hitIds.indexOf(hit.id) >= 0) continue;
        b.hitIds.push(hit.id);
        crateHit(hit, b.dmg, b.x, b.y);
        b.dead = true;
      } else if (hit.kind === 'boss') {
        if (b.hitIds.indexOf(hit.id) >= 0) continue;
        b.hitIds.push(hit.id);
        damageBoss(b.dmg);
        spawnSparks(b.x, b.y, '#ffb3bd', 2);
        b.dead = true;
      }
    }
    var w = 0;
    for (var j = 0; j < G.bullets.length; j++) if (!G.bullets[j].dead) G.bullets[w++] = G.bullets[j];
    G.bullets.length = w;
  }

  // ============================================================ DOM / screens
  var stageEl = $('stage'), canvas = $('game'), ctx = canvas.getContext('2d');
  var DPR = 1;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    var w = stageEl.clientWidth || W;
    stageEl.style.fontSize = (w / W * 16) + 'px';
  }

  var SCREENS = ['start', 'pause', 'clear', 'over', 'shop'];
  function showScreen(name) {
    for (var i = 0; i < SCREENS.length; i++) {
      $('screen-' + SCREENS[i]).classList.toggle('hidden', SCREENS[i] !== name);
    }
  }
  function setHudVisible(v) { $('hud').classList.toggle('hidden', !v); }
  function setHint(show) { $('touch-hint').classList.toggle('hidden', !show); }
  function updatePauseBtn() {
    var bp = $('btn-pause');
    bp.classList.toggle('hidden', !(G.state === 'playing' || G.state === 'paused'));
    bp.classList.toggle('is-paused', G.state === 'paused');
  }

  function refreshStart() {
    $('start-best').textContent = save.bestStage > 0 ? String(save.bestStage) : '–';
    $('start-coins').textContent = String(save.coins);
  }

  var hudCache = {};
  function setText(id, key, val) {
    if (hudCache[key] !== val) { hudCache[key] = val; $(id).textContent = val; }
  }
  function syncHud() {
    if (!G) return;
    setText('hud-stage', 'stage', String(G.stage));
    var prog = (G.phase !== 'stage') ? 1 : Math.min(1, G.dist / G.bossAt);
    var pw = Math.round(prog * 100);
    if (hudCache.prog !== pw) { hudCache.prog = pw; $('hud-progress').style.width = pw + '%'; }
    setText('hud-coins', 'coins', String(save.coins));
    setText('hud-squad', 'squad', String(G.squad));
    setText('hud-fp', 'fp', String(G.squad * G.dmg));
    var bstr = '';
    for (var k in SPECIALS) {
      if ((G.buffs[k] | 0) > 0) bstr += '<span class="buff" style="color:' + SPECIALS[k].color + '">' + SPECIALS[k].label + ' ' + G.buffs[k] + '</span>';
    }
    if (hudCache.buff !== bstr) { hudCache.buff = bstr; $('buff-bar').innerHTML = bstr; }
    if (G.boss) {
      if (hudCache.bossVis !== 1) { hudCache.bossVis = 1; $('boss-bar').classList.remove('hidden'); }
      var bp = Math.max(0, Math.round(G.boss.hp / G.boss.maxHp * 100));
      if (hudCache.bossPct !== bp) { hudCache.bossPct = bp; $('boss-fill').style.width = bp + '%'; }
    } else if (hudCache.bossVis !== 0) {
      hudCache.bossVis = 0;
      $('boss-bar').classList.add('hidden');
    }
  }

  // ---------------------------------------------------------------- shop
  var shopReturn = 'start';
  function openShop(from) {
    shopReturn = from || 'start';
    renderShop();
    showScreen('shop');
    GateAudio.play('click');
  }
  function closeShop() {
    showScreen(shopReturn === 'over' ? 'over' : (shopReturn === 'clear' ? 'clear' : 'start'));
    refreshStart();
    GateAudio.play('click');
  }
  function renderShop() {
    $('shop-coins').textContent = String(save.coins);
    var html = '';
    for (var key in UPGRADES) {
      var def = UPGRADES[key], lv = save.upg[key] | 0;
      var maxed = lv >= def.max;
      var cost = maxed ? 0 : def.costs[lv];
      var afford = !maxed && save.coins >= cost;
      var pips = '';
      for (var i = 0; i < def.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      html += '<div class="shop-row" data-upg="' + key + '">' +
        '<div class="shop-ic">' + SHOP_ICONS[key] + '</div>' +
        '<div class="shop-info"><b>' + def.name + ' <span style="color:#7de8ff">Lv.' + lv + '</span></b><small>' + def.desc + '</small><div class="pips">' + pips + '</div></div>' +
        (maxed
          ? '<button class="buy-btn maxed" type="button" disabled>MAX</button>'
          : '<button class="buy-btn" type="button" data-buy="' + key + '"' + (afford ? '' : ' disabled') + '>' + cost + ' COINS</button>') +
        '</div>';
    }
    $('shop-list').innerHTML = html;
  }
  function buyUpgrade(key) {
    var def = UPGRADES[key];
    if (!def) return false;
    var lv = save.upg[key] | 0;
    if (lv >= def.max) return false;
    var cost = def.costs[lv];
    if (save.coins < cost) { GateAudio.play('deny'); return false; }
    save.coins -= cost;
    save.upg[key] = lv + 1;
    writeSave();
    GateAudio.play('buy');
    renderShop();
    refreshStart();
    return true;
  }

  // ---------------------------------------------------------------- flow
  function pauseGame() {
    if (G.state !== 'playing' || G.pendingOver >= 0 || G.pendingClear >= 0) return;
    G.state = 'paused';
    showScreen('pause');
    updatePauseBtn();
    GateAudio.play('click');
  }
  function resumeGame() {
    if (G.state !== 'paused') return;
    G.state = 'playing';
    showScreen(null);
    updatePauseBtn();
    GateAudio.play('click');
  }

  function finishGameOver() {
    G.state = 'gameover';
    var prevBest = save.bestStage | 0;
    var reached = G.stage;
    if (reached > prevBest) save.bestStage = reached;
    writeSave();
    $('over-stage').textContent = String(reached);
    $('over-kills').textContent = String(G.kills);
    $('over-coins').textContent = String(G.runCoins);
    $('over-badge').classList.toggle('hidden', !(reached > prevBest));
    $('over-best').textContent = 'BEST STAGE ' + save.bestStage + '  ·  TOTAL COINS ' + save.coins;
    setHint(false);
    showScreen('over');
    updatePauseBtn();
    refreshStart();
  }

  function finishStageClear() {
    G.state = 'stageclear';
    if (G.stage > (save.bestStage | 0)) save.bestStage = G.stage;
    var bonus = Math.round((20 + G.stage * 8) * coinMult());
    save.coins += bonus;
    G.runCoins += bonus;
    writeSave();
    $('clear-stage').textContent = String(G.stage);
    $('clear-kills').textContent = String(G.kills);
    $('clear-coins').textContent = String(G.runCoins);
    $('clear-bonus').textContent = '+' + bonus;
    setHint(false);
    showScreen('clear');
    updatePauseBtn();
    refreshStart();
    GateAudio.play('stageClear');
  }

  function applyMute() {
    GateAudio.setMuted(save.muted);
    $('btn-mute').setAttribute('aria-pressed', save.muted ? 'true' : 'false');
  }
  function toggleMute() {
    save.muted = !save.muted;
    writeSave();
    applyMute();
    GateAudio.init();
    GateAudio.play('click');
  }

  // ============================================================ input
  var keys = {};
  var drag = null;

  canvas.addEventListener('pointerdown', function (e) {
    GateAudio.unlock();
    if (G.state !== 'playing') return;
    if (G.pendingOver >= 0 || G.pendingClear >= 0) return;
    drag = { id: e.pointerId, startX: e.clientX, startTarget: G.targetX };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (G.state !== 'playing') { drag = null; return; }
    var rect = canvas.getBoundingClientRect();
    var cssPerWorld = rect.width / W;
    if (!cssPerWorld) return;
    var dxWorld = (e.clientX - drag.startX) / cssPerWorld;
    G.targetX = clamp(drag.startTarget + dxWorld * 1.25 / ROAD_BOT, -0.92, 0.92);
    e.preventDefault();
  });
  function endDrag(e) { if (drag && e.pointerId === drag.id) drag = null; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    keys[k] = true;
    GateAudio.unlock();
    var shopOpen = !$('screen-shop').classList.contains('hidden');
    if (shopOpen && (k === 'Escape' || k === 'Enter')) { closeShop(); e.preventDefault(); return; }
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    if (G.state === 'playing') {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') e.preventDefault();
      if (k === 'p' || k === 'P' || k === 'Escape') { pauseGame(); e.preventDefault(); }
      return;
    }
    if (G.state === 'paused') {
      if (k === 'p' || k === 'P' || k === 'Escape' || k === 'Enter') { resumeGame(); e.preventDefault(); }
      return;
    }
    if (G.state === 'menu') {
      if ((k === 'Enter' || k === ' ') && !shopOpen) { newRun(); e.preventDefault(); }
      return;
    }
    if (G.state === 'gameover') {
      if ((k === 'Enter' || k === ' ') && !shopOpen) { newRun(); e.preventDefault(); }
      return;
    }
    if (G.state === 'stageclear') {
      if ((k === 'Enter' || k === ' ') && !shopOpen) { nextStage(); e.preventDefault(); }
      return;
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.key] = false; });
  window.addEventListener('blur', function () { for (var k in keys) keys[k] = false; drag = null; });

  $('btn-play').addEventListener('click', function () { GateAudio.init(); GateAudio.play('click'); newRun(); });
  $('btn-shop').addEventListener('click', function () { openShop('start'); });
  $('btn-shop-close').addEventListener('click', closeShop);
  $('shop-list').addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-buy]') : null;
    if (t) buyUpgrade(t.getAttribute('data-buy'));
  });
  $('btn-pause').addEventListener('click', function () { if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame(); });
  $('btn-mute').addEventListener('click', toggleMute);
  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-restart-pause').addEventListener('click', function () { GateAudio.play('click'); newRun(); });
  $('btn-quit').addEventListener('click', function () { GateAudio.play('click'); quitToMenu(); });
  $('btn-next').addEventListener('click', nextStage);
  $('btn-clear-shop').addEventListener('click', function () { openShop('clear'); });
  $('btn-clear-menu').addEventListener('click', function () { GateAudio.play('click'); quitToMenu(); });
  $('btn-retry').addEventListener('click', function () { GateAudio.play('click'); newRun(); });
  $('btn-over-shop').addEventListener('click', function () { openShop('over'); });
  $('btn-over-menu').addEventListener('click', function () { GateAudio.play('click'); quitToMenu(); });

  // ============================================================ rendering
  var STARS = [], CITY = [];
  (function () {
    var r = rng32(4242);
    for (var i = 0; i < 70; i++) STARS.push({ x: r() * W, y: r() * (HORIZON_Y - 10), s: 0.6 + r() * 1.4, tw: r() * TAU });
    var r2 = rng32(777);
    for (var c = 0; c < 28; c++) {
      CITY.push({ x: (c / 28) * W - 10, w: 12 + r2() * 22, h: 14 + r2() * 46, lit: Math.floor(r2() * 4) });
    }
  })();

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function polyPath(n, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = rot + (i / n) * TAU;
      var px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBackdrop() {
    var sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    sky.addColorStop(0, '#04051a'); sky.addColorStop(0.62, '#0c0f38'); sky.addColorStop(1, '#251a66');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 40);

    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      var a = 0.3 + 0.55 * Math.abs(Math.sin(G.time * 1.3 + s.tw));
      ctx.fillStyle = 'rgba(190,215,255,' + a.toFixed(2) + ')';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }

    var glow = ctx.createRadialGradient(W / 2, HORIZON_Y, 4, W / 2, HORIZON_Y, 230);
    glow.addColorStop(0, 'rgba(255,110,200,0.5)');
    glow.addColorStop(0.35, 'rgba(140,90,255,0.28)');
    glow.addColorStop(1, 'rgba(20,10,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, HORIZON_Y + 120);

    ctx.fillStyle = '#0a0b28';
    for (var c = 0; c < CITY.length; c++) {
      var b = CITY[c];
      ctx.fillRect(b.x, HORIZON_Y - b.h, b.w, b.h);
    }
    ctx.fillStyle = 'rgba(120,170,255,0.5)';
    for (var c2 = 0; c2 < CITY.length; c2++) {
      var b2 = CITY[c2];
      if (b2.lit % 2 === 0) {
        ctx.fillRect(b2.x + 3, HORIZON_Y - b2.h + 4, 2, 2);
        ctx.fillRect(b2.x + b2.w - 6, HORIZON_Y - b2.h + 10, 2, 2);
      }
    }

    var ground = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
    ground.addColorStop(0, '#0c0a2c'); ground.addColorStop(1, '#05061a');
    ctx.fillStyle = ground;
    ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);
  }

  function drawRoad() {
    var cx = W / 2;
    var kBottom = (H - HORIZON_Y) / (PLAYER_Y - HORIZON_Y);
    var halfBottom = ROAD_TOP + (ROAD_BOT - ROAD_TOP) * kBottom;
    ctx.save();
    var g = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
    g.addColorStop(0, '#141443'); g.addColorStop(0.45, '#0d0f30'); g.addColorStop(1, '#181c52');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - ROAD_TOP, HORIZON_Y); ctx.lineTo(cx + ROAD_TOP, HORIZON_Y);
    ctx.lineTo(cx + halfBottom, H); ctx.lineTo(cx - halfBottom, H);
    ctx.closePath(); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    var off = G.dist % SEG;
    for (var d = SEG - off; d < VIEW_DIST; d += SEG) {
      var p = proj(d);
      if (p.k > kBottom) continue;
      var a = 0.08 + 0.24 * p.k;
      ctx.strokeStyle = 'rgba(120,105,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1 + 2.5 * p.k;
      ctx.beginPath(); ctx.moveTo(cx - p.half, p.y); ctx.lineTo(cx + p.half, p.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,170,255,0.16)';
    ctx.lineWidth = 1.4;
    var lanes = [-0.5, 0, 0.5];
    for (var li = 0; li < 3; li++) {
      ctx.beginPath();
      ctx.moveTo(cx + lanes[li] * ROAD_TOP, HORIZON_Y);
      ctx.lineTo(cx + lanes[li] * halfBottom, H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,230,255,0.85)';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#3fe6ff';
    ctx.shadowBlur = 14;
    for (var si = -1; si <= 1; si += 2) {
      ctx.beginPath();
      ctx.moveTo(cx + si * ROAD_TOP, HORIZON_Y);
      ctx.lineTo(cx + si * halfBottom, H);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGate(g) {
    if (g.d <= -20) return;
    var p = proj(g.d);
    var cx = W / 2 + ((g.xL + g.xR) / 2) * p.half;
    var w = Math.max(10, (g.xR - g.xL) * p.half);
    var h = 92 * p.scale;
    var midY = p.y - h * 0.5;
    var x0 = cx - w / 2, y0 = midY - h / 2;
    var col = gateColor(g);
    var fade = g.d < 0 ? Math.max(0, 1 + g.d / 20) : 1;
    ctx.save();
    ctx.globalAlpha = fade;

    var rad = Math.min(w, h) * 0.16;
    rr(x0, y0, w, h, rad);
    ctx.fillStyle = 'rgba(6,10,30,0.55)';
    ctx.fill();

    var grd = ctx.createLinearGradient(x0, y0, x0, y0 + h);
    grd.addColorStop(0, col.a);
    grd.addColorStop(0.55, col.b);
    grd.addColorStop(1, col.a);
    ctx.globalAlpha = fade * 0.42;
    ctx.fillStyle = grd;
    rr(x0, y0, w, h, rad);
    ctx.fill();

    ctx.globalAlpha = fade;
    ctx.shadowColor = col.glow;
    ctx.shadowBlur = 10 * p.scale;
    ctx.strokeStyle = col.edge;
    ctx.lineWidth = Math.max(1.5, 3.2 * p.scale);
    rr(x0, y0, w, h, rad);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.globalAlpha = fade * 0.75;
    ctx.strokeStyle = col.edge;
    ctx.lineWidth = Math.max(1, 2.4 * p.scale);
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.06, y0 + h); ctx.lineTo(x0 + w * 0.94, y0 + h); ctx.stroke();
    ctx.globalAlpha = fade;

    var text = gateLabel(g);
    var isSpecial = g.gtype === 'special';
    var maxW = w * 0.86;
    var fs = isSpecial ? 22 * p.scale : 42 * p.scale;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    var tw = ctx.measureText(text).width;
    if (tw > maxW) {
      fs = fs * maxW / tw;
      ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    }
    ctx.fillStyle = col.text;
    ctx.shadowColor = col.glow;
    ctx.shadowBlur = 8 * p.scale;
    if (isSpecial) {
      ctx.fillText(text, cx, midY - fs * 0.28);
      ctx.font = '800 ' + (fs * 0.46).toFixed(1) + 'px ' + FONT;
      ctx.globalAlpha = fade * 0.85;
      ctx.fillText(SPECIALS[g.special].sub, cx, midY + fs * 0.52);
    } else {
      ctx.fillText(text, cx, midY + 1);
    }
    ctx.shadowBlur = 0;

    if (g.flash > 0.02) {
      ctx.globalAlpha = fade * g.flash * 0.42;
      ctx.fillStyle = '#ffffff';
      rr(x0, y0, w, h, rad);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    var p = proj(e.d);
    var x = W / 2 + e.xRoad * p.half, y = p.y;
    var r = e.radius * p.scale;
    if (r < 1.5) return;
    var cols;
    if (e.type === 'runner') cols = ['#ff7ee6', '#5b0c56', '#ffd0f5'];
    else if (e.type === 'brute') cols = ['#ffb347', '#6a2200', '#ffe0b8'];
    else cols = ['#ff5c7a', '#7d1028', '#ffc2cf'];
    ctx.save();
    ctx.translate(x, y);
    polyPath(6, r, Math.PI / 6);
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.65, cols[1]);
    g.addColorStop(1, '#14030c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = cols[2];
    ctx.lineWidth = Math.max(1, 2.2 * p.scale);
    ctx.stroke();
    if (e.type === 'brute') {
      polyPath(6, r * 0.66, Math.PI / 6);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5 * p.scale;
      ctx.stroke();
    }
    if (e.hitFlash > 0.03) {
      ctx.globalAlpha = e.hitFlash * 0.65;
      ctx.fillStyle = '#ffffff';
      polyPath(6, r, Math.PI / 6);
      ctx.fill();
    }
    ctx.restore();

    var fs = Math.max(9, 17 * p.scale);
    ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, fs * 0.22);
    ctx.strokeStyle = 'rgba(10,0,14,0.85)';
    ctx.strokeText(String(e.hp), x, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(e.hp), x, y);
  }

  function drawBarrel(b) {
    var p = proj(b.d);
    var x = W / 2 + b.xRoad * p.half, y = p.y, r = b.radius * p.scale;
    if (r < 1.5) return;
    ctx.save();
    ctx.translate(x, y);
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, '#ffe08a'); g.addColorStop(0.55, '#ff9a1f'); g.addColorStop(1, '#7a3200');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = Math.max(1, 2.2 * p.scale); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU);
    ctx.strokeStyle = 'rgba(60,20,0,0.5)'; ctx.lineWidth = Math.max(1, 2 * p.scale); ctx.stroke();
    if (b.hitFlash > 0.03) {
      ctx.globalAlpha = b.hitFlash * 0.6; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    }
    ctx.restore();

    var fs = Math.max(9, 16 * p.scale);
    ctx.font = '900 ' + fs.toFixed(1) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, fs * 0.22);
    ctx.strokeStyle = 'rgba(40,12,0,0.9)';
    ctx.strokeText(String(Math.max(0, Math.ceil(b.hp))), x, y + 1);
    ctx.fillStyle = '#fff7e6';
    ctx.fillText(String(Math.max(0, Math.ceil(b.hp))), x, y + 1);
  }

  function drawCrate(c) {
    var p = proj(c.d);
    var x = W / 2 + c.xRoad * p.half, y = p.y, r = c.radius * p.scale;
    if (r < 1.5) return;
    var s = r * 1.55;
    ctx.save();
    var g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    g.addColorStop(0, '#c9a4ff'); g.addColorStop(0.5, '#7b4dff'); g.addColorStop(1, '#2c1470');
    rr(x - s / 2, y - s / 2, s, s, s * 0.18);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#e3d4ff'; ctx.lineWidth = Math.max(1, 2.2 * p.scale); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.24); ctx.lineTo(x + s * 0.24, y); ctx.lineTo(x, y + s * 0.24); ctx.lineTo(x - s * 0.24, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    if (c.hitFlash > 0.03) {
      ctx.globalAlpha = c.hitFlash * 0.6; ctx.fillStyle = '#fff';
      rr(x - s / 2, y - s / 2, s, s, s * 0.18); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoss(b) {
    var p = proj(b.d);
    var x = W / 2 + b.xRoad * p.half, y = p.y, r = b.radius * p.scale;
    var pulse = 0.5 + 0.5 * Math.sin(G.time * 5);
    ctx.save();
    var aura = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9);
    aura.addColorStop(0, 'rgba(255,60,100,0.42)');
    aura.addColorStop(1, 'rgba(255,60,100,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, TAU); ctx.fill();

    ctx.translate(x, y);
    polyPath(6, r, Math.PI / 6);
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r * 1.1);
    g.addColorStop(0, '#ff7a8f'); g.addColorStop(0.55, '#a11434'); g.addColorStop(1, '#22040d');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#ff9db1'; ctx.lineWidth = 3 * p.scale; ctx.stroke();
    polyPath(6, r * 0.68, Math.PI / 6);
    ctx.strokeStyle = 'rgba(255,210,220,' + (0.35 + pulse * 0.4).toFixed(2) + ')';
    ctx.lineWidth = 2 * p.scale; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, TAU);
    ctx.fillStyle = '#ffe14d'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, TAU);
    ctx.fillStyle = '#3a0000'; ctx.fill();
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3 * p.scale;
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.62); ctx.lineTo(-r * 0.95, -r * 1.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.62); ctx.lineTo(r * 0.95, -r * 1.12); ctx.stroke();
    if (b.hitFlash > 0.03) {
      ctx.globalAlpha = b.hitFlash * 0.6; ctx.fillStyle = '#fff';
      polyPath(6, r, Math.PI / 6); ctx.fill();
    }
    ctx.restore();
  }

  function drawProjectiles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < G.entities.length; i++) {
      var e = G.entities[i];
      if (e.dead || e.kind !== 'proj') continue;
      var r = e.r;
      var g = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, r * 1.8);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ff8adf'); g.addColorStop(0.7, 'rgba(255,60,200,0.5)'); g.addColorStop(1, 'rgba(255,60,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.x, e.y, r * 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawBullets() {
    var n = G.bullets.length;
    if (!n) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(80,225,255,0.30)';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    var i, b, l, tx, ty;
    for (i = 0; i < n; i++) {
      b = G.bullets[i];
      l = Math.hypot(b.vx, b.vy) || 1;
      tx = b.x - (b.vx / l) * 16; ty = b.y - (b.vy / l) * 16;
      ctx.moveTo(b.x, b.y); ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225,250,255,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      b = G.bullets[i];
      l = Math.hypot(b.vx, b.vy) || 1;
      tx = b.x - (b.vx / l) * 16; ty = b.y - (b.vy / l) * 16;
      ctx.moveTo(b.x, b.y); ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < G.particles.length; i++) {
      var p = G.particles[i];
      var t = p.life / p.max;
      var a = Math.max(0, 1 - t);
      if (p.type === 'ring') {
        var rad = p.size * (0.25 + 0.75 * t);
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2 + 3 * (1 - t);
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, TAU); ctx.stroke();
      } else if (p.type === 'flash') {
        ctx.globalAlpha = a * 0.8;
        var fg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.4, p.color); fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSquad() {
    var n = G.squad;
    if (n <= 0) return;
    var bx = W / 2 + G.px * ROAD_BOT;
    var t = G.time;
    for (var i = n - 1; i >= 0; i--) {
      var off = SQUAD_OFFSETS[i] || SQUAD_OFFSETS[SQUAD_OFFSETS.length - 1];
      var x = bx + off.x + Math.sin(t * 8 + i * 1.7) * 1.5;
      var y = ANCHOR_Y + off.y + Math.sin(t * 11 + i * 2.3) * 1.1;
      drawShip(x, y, i === 0 ? 1.18 : 0.88, i === 0);
    }
  }

  function drawShip(x, y, s, leader) {
    ctx.save();
    ctx.translate(x, y);
    var fl = 6 + Math.sin(G.time * 30 + x * 0.3) * 2.5;
    ctx.globalCompositeOperation = 'lighter';
    var fg = ctx.createLinearGradient(0, 6 * s, 0, (10 + fl) * s);
    fg.addColorStop(0, 'rgba(120,240,255,0.85)'); fg.addColorStop(1, 'rgba(120,120,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-4.2 * s, 7 * s); ctx.lineTo(4.2 * s, 7 * s); ctx.lineTo(0, (12 + fl) * s); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.beginPath();
    ctx.moveTo(0, -15 * s);
    ctx.lineTo(9.5 * s, 8.5 * s);
    ctx.lineTo(0, 4.5 * s);
    ctx.lineTo(-9.5 * s, 8.5 * s);
    ctx.closePath();
    var hg = ctx.createLinearGradient(0, -15 * s, 0, 9 * s);
    if (leader) { hg.addColorStop(0, '#fffbe0'); hg.addColorStop(0.5, '#ffe14d'); hg.addColorStop(1, '#ff9a3d'); }
    else { hg.addColorStop(0, '#e8fdff'); hg.addColorStop(0.5, '#3fe6ff'); hg.addColorStop(1, '#4a6cff'); }
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = leader ? '#fff7d0' : '#c7f6ff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -1.5 * s, 2.4 * s, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    ctx.restore();
  }

  function drawFloats() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < G.floats.length; i++) {
      var f = G.floats[i];
      var a = Math.min(1, f.life / (f.max * 0.5));
      ctx.globalAlpha = a;
      ctx.font = '900 ' + f.size + 'px ' + FONT;
      ctx.lineWidth = Math.max(2.5, f.size * 0.2);
      ctx.strokeStyle = 'rgba(4,6,20,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  var vigCache = null;
  function drawVignette() {
    if (!vigCache) {
      vigCache = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
      vigCache.addColorStop(0, 'rgba(0,0,0,0)');
      vigCache.addColorStop(1, 'rgba(0,0,0,0.5)');
    }
    ctx.fillStyle = vigCache;
    ctx.fillRect(0, 0, W, H);
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var shx = 0, shy = 0;
    if (G.shake > 0.3) {
      shx = (Math.random() * 2 - 1) * G.shake;
      shy = (Math.random() * 2 - 1) * G.shake;
    }
    ctx.save();
    ctx.translate(shx, shy);
    drawBackdrop();
    drawRoad();

    var list = [], i;
    for (i = 0; i < G.entities.length; i++) {
      var e = G.entities[i];
      if (e.dead || e.kind === 'proj') continue;
      list.push(e);
    }
    if (G.boss) list.push(G.boss);
    list.sort(function (a, b) { return b.d - a.d; });
    for (var j = 0; j < list.length; j++) {
      var o = list[j];
      if (o.kind === 'gate') drawGate(o);
      else if (o.kind === 'enemy') drawEnemy(o);
      else if (o.kind === 'barrel') drawBarrel(o);
      else if (o.kind === 'crate') drawCrate(o);
      else if (o.kind === 'boss') drawBoss(o);
    }
    drawProjectiles();
    drawBullets();
    drawParticles();
    drawSquad();
    drawFloats();
    ctx.restore();

    if (G.flash > 0.01) {
      ctx.fillStyle = 'rgba(255,40,80,' + (G.flash * 0.3).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    drawVignette();
  }

  // ============================================================ main loop
  var lastTs = 0;
  function frame(ts) {
    var now = ts / 1000;
    var dt = lastTs ? Math.min(0.05, now - lastTs) : 0.016;
    lastTs = now;
    if (G.state === 'playing') {
      update(dt);
    } else if (G.state === 'menu') {
      G.time += dt; G.dist += 26 * dt; updateFx(dt);
    } else if (G.state === 'paused') {
      // frozen until resume
    } else {
      G.time += dt;
      if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 24);
      if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.5);
      updateFx(dt);
    }
    render();
    requestAnimationFrame(frame);
  }

  // ============================================================ test hooks
  window.__GATE__ = {
    get state() { return G.state; },
    snapshot: function () {
      var gates = [], enemies = [], barrels = [];
      for (var i = 0; i < G.entities.length; i++) {
        var e = G.entities[i];
        if (e.kind === 'gate') gates.push({ id: e.id, d: +e.d.toFixed(1), xL: e.xL, xR: e.xR, gtype: e.gtype, value: e.value, label: gateLabel(e), passed: e.passed });
        else if (e.kind === 'enemy') enemies.push({ id: e.id, d: +e.d.toFixed(1), xRoad: +e.xRoad.toFixed(3), hp: e.hp, maxHp: e.maxHp, type: e.type });
        else if (e.kind === 'barrel' || e.kind === 'crate') barrels.push({ id: e.id, kind: e.kind, d: +e.d.toFixed(1), xRoad: +e.xRoad.toFixed(3), hp: Math.max(0, +e.hp.toFixed(1)) });
      }
      return {
        state: G.state, stage: G.stage, dist: +G.dist.toFixed(1), bossAt: G.bossAt,
        squad: G.squad, dmg: G.dmg, buffs: { rapid: G.buffs.rapid, pierce: G.buffs.pierce, spread: G.buffs.spread },
        px: +G.px.toFixed(3), targetX: G.targetX, kills: G.kills, runCoins: G.runCoins,
        coins: save.coins, bestStage: save.bestStage,
        bullets: G.bullets.length, particles: G.particles.length,
        gates: gates, enemies: enemies, barrels: barrels,
        boss: G.boss ? { hp: Math.round(G.boss.hp), maxHp: G.boss.maxHp, d: +G.boss.d.toFixed(1), state: G.boss.state } : null,
        pendingOver: G.pendingOver, pendingClear: G.pendingClear,
        upg: { dmg: save.upg.dmg, squad: save.upg.squad, coin: save.upg.coin },
        save: JSON.parse(JSON.stringify(save))
      };
    },
    start: function () { newRun(); return this.snapshot(); },
    nextStage: function () { nextStage(); return this.snapshot(); },
    setX: function (x) { G.targetX = clamp(x, -0.92, 0.92); },
    simulate: function (sec) {
      var step = 1 / 60, t = 0;
      while (t < sec - 1e-9) {
        if (G.state !== 'playing') break;
        update(step);
        t += step;
      }
      syncHud();
      render();
      return this.snapshot();
    },
    buy: function (k) { return buyUpgrade(k); },
    addCoins: function (n) { save.coins += n; writeSave(); syncHud(); renderShop(); refreshStart(); return save.coins; },
    clearSave: function () { save = defaultSave(); writeSave(); applyMute(); refreshStart(); return this.snapshot(); },
    setSquad: function (n) { setSquad(n); syncHud(); return G.squad; },
    forceBoss: function () { if (!G.bossSpawned) spawnBoss(); return this.snapshot(); },
    damageBoss: function (n) { damageBoss(n); return this.snapshot(); },
    openShop: function (f) { openShop(f); },
    closeShop: closeShop,
    project: function (d) { return proj(d); },
    pause: pauseGame,
    resume: resumeGame,
    // deterministic fixtures for the e2e test
    clearEntities: function () { G.entities = []; G.bullets = []; G.boss = null; G.bossSpawned = true; G.events = []; return true; },
    spawnGate: function (opts) {
      opts = opts || {};
      var g = mkGate(opts.side < 0 ? -1 : 1, opts.gtype || 'add', opts.value === undefined ? 5 : opts.value, opts.special || 'rapid');
      g.d = opts.d === undefined ? 170 : opts.d;
      G.entities.push(g);
      return g.id;
    },
    spawnEnemy: function (type, xRoad, hp, d) {
      var e = mkEnemy(type || 'grunt', xRoad || 0, hp || 3);
      e.d = d === undefined ? 170 : d;
      G.entities.push(e);
      return e.id;
    },
    spawnBarrel: function (xRoad, hp, d) {
      var b = { kind: 'barrel', id: nid(), d: d === undefined ? 170 : d, xRoad: xRoad || 0, hp: hp || 5, maxHp: hp || 5, radius: 21, blast: (hp || 5) * 5, hitFlash: 0 };
      G.entities.push(b);
      return b.id;
    },
    events: function () {
      return G.events.map(function (ev) {
        return { at: ev.at, spawns: ev.spawns.map(function (s) { return s.kind + (s.kind === 'gate' ? ':' + s.gtype + ':' + s.value : (s.kind === 'enemy' ? ':' + s.type + ':' + s.hp : '')); }) };
      });
    }
  };

  // ============================================================ boot
  applyMute();
  resize();
  menuScene();
  refreshStart();
  showScreen('start');
  setHudVisible(false);
  updatePauseBtn();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  requestAnimationFrame(frame);
})();
