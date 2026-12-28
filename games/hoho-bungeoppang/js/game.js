/* 호호 붕어빵 — game logic, rendering, input.
   Pure vanilla JavaScript + Canvas 2D. No frameworks, no external assets.
   All characters, drawings and sounds are original work created for this game. */
(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    const c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function mixHex(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return 'rgb(' + Math.round(lerp(A[0], B[0], t)) + ',' + Math.round(lerp(A[1], B[1], t)) + ',' + Math.round(lerp(A[2], B[2], t)) + ')';
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function formatNum(n) { return Math.round(n).toLocaleString('en-US'); }

  const FONT_STACK = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Liberation Sans', 'Helvetica Neue', Arial, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans CJK KR', 'Malgun Gothic', sans-serif";
  function font(weight, px) { return weight + ' ' + px + 'px ' + FONT_STACK; }

  // rounded-rect path helper (does not rely on ctx.roundRect)
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ------------------------------------------------------------------ config
  const W = 480, H = 720;
  const HUD_H = 64;

  const PLATE_X = 14, PLATE_W = W - 28;       // 452
  const GRID_TOP = 334, PLATE_H = 132, PLATE_GAP = 12;
  const MOLD_PAD_X = 10, MOLD_GAP_X = 8, MOLD_PAD_Y = 12;
  const MOLD_W = (PLATE_W - 2 * MOLD_PAD_X - 2 * MOLD_GAP_X) / 3;   // ≈ 138.67
  const MOLD_H = PLATE_H - 2 * MOLD_PAD_Y;                           // 108

  const AWN_TOP = 260, AWN_BOT = 298, AWN_R = 16;
  const TRAY_X = 14, TRAY_Y = 620, TRAY_W = W - 28, TRAY_H = 88;

  const BUBBLE_TOP = 74, BUBBLE_W = 116, BUBBLE_H = 58;
  const CHAR_CY = 196;

  const MAX_HEARTS = 3;
  const SERVED_PER_DAY = 3;
  const FEVER_DUR = 8;
  const TRAY_MAX = 10;

  const BASE_FLIP = 100;
  const BASE_SERVE = 200;
  const ORDER_BONUS = 100;
  const TIP_MAX = 150;

  const BEST_KEY = 'hoho.best';
  const MUTE_KEY = 'hoho.muted';
  const LANG_KEY = 'hoho.lang';
  const PLAYS_KEY = 'hoho.plays';

  // two original fillings, two griddle rows: top row = red bean, bottom row = custard
  const FILL_COLORS = [
    { base: '#c2543a', dark: '#7d2f1e', light: '#f2a37f', pill: '#b8432f', pillText: '#fff3e0', glow: '#ff8a5b' },
    { base: '#f2bd45', dark: '#a6771c', light: '#ffe7a8', pill: '#f0b53c', pillText: '#402404', glow: '#ffe27a' }
  ];

  // original customers (all art is drawn procedurally below)
  const CTYPES = [
    { id: 'grandma', ko: '호호 할머니', en: 'Grandma' },
    { id: 'kid', ko: '단풍이', en: 'Danpung' },
    { id: 'dog', ko: '뽀송이', en: 'Pposong' },
    { id: 'cat', ko: '눈꽃이', en: 'Nunkkot' },
    { id: 'snowman', ko: '눈돌이', en: 'Nundol' },
    { id: 'uncle', ko: '퇴근길 아저씨', en: 'Mr. Commute' }
  ];

  const RANKS = [
    { min: 0, ko: '포장마차 견습생', en: 'Stall Rookie', koD: '오늘도 반죽은 잘 펴졌어요. 내일은 더 노릇하게!', enD: 'The batter spread nicely. Golden next time!' },
    { min: 3000, ko: '골목 붕어빵 가게', en: 'Corner Bungeoppang Shop', koD: '동네 아이들이 하나둘 모여들어요.', enD: 'Kids from the block are starting to line up.' },
    { min: 7000, ko: '동네 맛집', en: 'Neighborhood Favorite', koD: '입소문이 나고 있어요. 줄이 생겼네요!', enD: 'Word is getting around — there is a queue!' },
    { min: 12000, ko: '겨울밤 붕어빵 달인', en: 'Winter Night Master', koD: '노릇노릇, 황금 빛깔은 기본이죠.', enD: 'Golden every time. A true winter-night pro.' },
    { min: 20000, ko: '노릇노릇 장인', en: 'Golden Artisan', koD: '뒤집개가 손에 붙은 듯 정확해요.', enD: 'Your flip timing is razor sharp.' },
    { min: 32000, ko: '전설의 붕어빵 왕', en: 'Legend of the Griddle', koD: '온 동네가 이 포장마차 앞에 줄을 섰어요!', enD: 'The whole town lines up at your stall!' }
  ];
  function rankFor(score) {
    let r = RANKS[0];
    for (let i = 0; i < RANKS.length; i++) if (score >= RANKS[i].min) r = RANKS[i];
    return r;
  }

  // ------------------------------------------------------------------ i18n
  const I18N = {
    ko: {
      docTitle: '호호 붕어빵 — 겨울 포장마차 타이밍 아케이드',
      logoTop: '호호', logoMain: '붕어빵', logoSub: '겨울 포장마차 타이밍 아케이드',
      tagline: '노릇노릇 황금 타이밍에 뒤집어라!',
      how1t: '반죽 붓기', how1d: '빈 틀을 콕!',
      how2t: '뒤집기', how2d: '노란 구간에서 콕!',
      how3t: '서빙', how3d: '주문이 맞으면 자동!',
      best: '최고', play: '영업 시작',
      keysHint: '틀 탭 · 1~6 키 · P 일시정지 · M 소리',
      paused: '잠깐 휴식', pauseNote: '붕어빵이 타지 않게 잠시 멈췄어요.', resume: '계속 영업', restart: '처음부터',
      pauseHint: 'P / Esc 로도 계속할 수 있어요',
      gameOver: '오늘 영업 종료', newBest: '신기록!', playAgain: '한 판 더!', retryHint: 'Enter / Space로 다시 시작',
      rankLabel: '오늘의 등급', score: '판매액', servedLabel: '서빙한 손님', comboLabel: '최고 콤보', dayLabel: '마지막 영업일',
      linkHome: '모아툴 홈',
      langBtn: 'English', langAria: '언어 바꾸기 (한국어/English)',
      pauseAria: '일시정지', resumeAria: '계속하기', muteAria: '소리 끄기', unmuteAria: '소리 켜기',
      canvasAria: '호호 붕어빵 놀이판 — 붕어빵 틀을 눌러 굽고 뒤집으세요',
      hudScore: '판매액', hudBest: '최고', hudDay: '{n}일차', hudCombo: '콤보 ×{n}', hudFever: '피버',
      fillRed: '팥', fillCustard: '슈크림',
      tapHint: '콕!', flipNow: '뒤집어!', tooSoon: '아직!', burnt: '탐!',
      feverBig: 'FEVER!', feverSub: '불꽃 영업! 점수 ×2',
      dayUp: '{n}일차 영업 시작!', dayHeal: '손님 한 팀 더!',
      praise: ['맛있어!', '호호~ 따뜻해!', '완전 노릇해!', '또 올게!', '최고예요!'],
      angryLines: ['다음에 올게!', '에이...', '아직 안 됐어?'],
      comboBreak: '콤보 끊김!'
    },
    en: {
      docTitle: 'HOHO BUNGGEOPPANG — Winter Street-Snack Timing Arcade',
      logoTop: 'HOHO', logoMain: '붕어빵', logoSub: 'WINTER STREET-SNACK TIMING ARCADE',
      tagline: 'Flip at the golden moment!',
      how1t: 'Pour batter', how1d: 'Tap an empty mold',
      how2t: 'Flip', how2d: 'Tap in the golden zone',
      how3t: 'Serve', how3d: 'Orders fill automatically',
      best: 'BEST', play: 'OPEN THE STALL',
      keysHint: 'Tap molds · 1–6 keys · P pause · M sound',
      paused: 'TAKE A BREAK', pauseNote: 'Paused so the buns do not burn.', resume: 'BACK TO WORK', restart: 'START OVER',
      pauseHint: 'Press P / Esc to resume',
      gameOver: 'CLOSING TIME', newBest: 'NEW RECORD!', playAgain: 'ONE MORE ROUND', retryHint: 'Enter / Space to play again',
      rankLabel: "TODAY'S RANK", score: 'SALES', servedLabel: 'SERVED', comboLabel: 'BEST COMBO', dayLabel: 'LAST DAY',
      linkHome: 'MoaTool Home',
      langBtn: '한국어', langAria: 'Switch language (English/한국어)',
      pauseAria: 'Pause', resumeAria: 'Resume', muteAria: 'Mute sound', unmuteAria: 'Unmute sound',
      canvasAria: 'HOHO BUNGGEOPPANG playfield — tap a mold to pour batter and flip',
      hudScore: 'SALES', hudBest: 'BEST', hudDay: 'DAY {n}', hudCombo: 'COMBO ×{n}', hudFever: 'FEVER',
      fillRed: 'RED BEAN', fillCustard: 'CUSTARD',
      tapHint: 'TAP!', flipNow: 'FLIP!', tooSoon: 'TOO SOON!', burnt: 'BURNT!',
      feverBig: 'FEVER!', feverSub: 'FLAME RUSH! ×2 points',
      dayUp: 'DAY {n} — OPEN!', dayHeal: '+1 heart!',
      praise: ['Yum!', 'So warm!', 'Perfectly golden!', "I'll be back!", 'Delicious!'],
      angryLines: ['Never mind...', 'Hmph!', 'Still not ready?'],
      comboBreak: 'COMBO BREAK!'
    }
  };
  function L(lang) { return I18N[lang] || I18N.ko; }

  // ------------------------------------------------------------------ safe storage
  const memStore = {};
  const store = {
    get(key, def) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) return JSON.parse(raw);
      } catch (e) { /* storage unavailable (private mode / sandbox) */ }
      return Object.prototype.hasOwnProperty.call(memStore, key) ? memStore[key] : def;
    },
    set(key, val) {
      memStore[key] = val;
      try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    }
  };

  // ------------------------------------------------------------------ DOM refs
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const startScreenEl = document.getElementById('screen-start');
  const pauseScreenEl = document.getElementById('screen-pause');
  const overScreenEl = document.getElementById('screen-over');
  const btnPlay = document.getElementById('btn-play');
  const btnRetry = document.getElementById('btn-retry');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnLang = document.getElementById('btn-lang');
  const startBestEl = document.getElementById('start-best');
  const startRankEl = document.getElementById('start-rank');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const finalServedEl = document.getElementById('final-served');
  const finalComboEl = document.getElementById('final-combo');
  const finalDayEl = document.getElementById('final-day');
  const rankTitleEl = document.getElementById('rank-title');
  const rankDescEl = document.getElementById('rank-desc');
  const newBestEl = document.getElementById('new-best');

  const audio = new HohoAudio();

  // ------------------------------------------------------------------ game state
  const G = {
    state: 'start',            // 'start' | 'playing' | 'paused' | 'over'
    score: 0, best: 0, bestAtStart: 0, newBest: false,
    day: 1, hearts: MAX_HEARTS, served: 0,
    combo: 0, maxCombo: 0,
    fever: 0, feverT: 0, feverOn: false,
    gameTime: 0, overT: -1,
    dayBanner: 0, dayHeal: false, feverBanner: 0,
    scorePop: 0, comboPop: 0, heartPop: 0, shake: 0,
    plays: 0, muted: false, lang: 'ko', autoSpawn: true
  };

  let molds = [];
  let customers = [];
  let tray = [0, 0];
  let trayPop = [0, 0];
  let arrivalT = 0.7;
  let nextCustId = 1;
  let lastType = -1;
  let particles = [];
  let floaters = [];
  let flies = [];
  let rings = [];

  // ------------------------------------------------------------------ layout helpers
  function moldFill(i) { return i < 3 ? 0 : 1; }
  function plateY(row) { return GRID_TOP + row * (PLATE_H + PLATE_GAP); }
  function moldRect(i) {
    const row = i < 3 ? 0 : 1, col = i % 3;
    return {
      x: PLATE_X + MOLD_PAD_X + col * (MOLD_W + MOLD_GAP_X),
      y: plateY(row) + MOLD_PAD_Y,
      w: MOLD_W, h: MOLD_H, row: row, col: col
    };
  }
  function moldCenter(i) {
    const R = moldRect(i);
    return { x: R.x + R.w / 2, y: R.y + R.h * 0.42 };
  }
  function moldAt(x, y) {
    for (let row = 0; row < 2; row++) {
      const py = plateY(row);
      if (y >= py - 2 && y <= py + PLATE_H + 6 && x >= PLATE_X - 4 && x <= PLATE_X + PLATE_W + 4) {
        const col = clamp(Math.round((x - (PLATE_X + MOLD_PAD_X + MOLD_W / 2)) / (MOLD_W + MOLD_GAP_X)), 0, 2);
        return row * 3 + col;
      }
    }
    return -1;
  }
  function trayTarget(fill) {
    const x0 = fill === 0 ? 24 : 246;
    return { x: x0 + 46, y: 664 };
  }

  // ------------------------------------------------------------------ difficulty curve
  function goldenZone() {
    const w = Math.max(0.20, 0.30 - 0.007 * Math.max(0, G.day - 1));
    const g1 = 0.90;
    return { g0: g1 - w, g1: g1 };
  }
  function bakeTime() {
    const base = Math.max(1.85, 3.55 - 0.14 * Math.max(0, G.day - 1));
    return base * (G.feverOn ? 0.86 : 1);
  }
  function patienceBase() { return Math.max(6.5, 21 - (G.day - 1) * 1.15); }
  function arrivalInterval() {
    return Math.max(1.4, 5.2 - (G.day - 1) * 0.34) * (0.88 + Math.random() * 0.24);
  }
  function activeSlots() { return G.day >= 3 ? 3 : 2; }
  function slotX(slot, slots) {
    if (slots >= 3) return [92, 240, 388][slot] || 388;
    return slot === 0 ? 142 : 338;
  }
  function money(n) { return G.lang === 'ko' ? formatNum(n) + '원' : '₩' + formatNum(n); }

  function countActive() {
    let n = 0;
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.state === 'enter' || c.state === 'wait') n++;
    }
    return n;
  }

  // ------------------------------------------------------------------ orders & customers
  function makeOrder() {
    const d = G.day;
    const r = Math.random();
    let n;
    if (d < 2) n = r < 0.45 ? 1 : 2;
    else if (d < 4) n = r < 0.2 ? 1 : r < 0.65 ? 2 : 3;
    else if (d < 10) n = r < 0.1 ? 1 : r < 0.4 ? 2 : r < 0.8 ? 3 : 4;
    else n = r < 0.08 ? 1 : r < 0.32 ? 2 : r < 0.66 ? 3 : r < 0.92 ? 4 : 5;
    let a = 0, b = 0;
    if (n === 1) { if (Math.random() < 0.5) a = 1; else b = 1; }
    else if (n === 2) {
      if (d < 2 || Math.random() < 0.55) { if (Math.random() < 0.5) a = 2; else b = 2; }
      else { a = 1; b = 1; }
    } else if (n === 3) {
      const t = Math.random();
      if (t < 0.35) a = 3;
      else if (t < 0.7) b = 3;
      else if (Math.random() < 0.5) { a = 2; b = 1; }
      else { a = 1; b = 2; }
    } else if (n === 4) {
      const t = Math.random();
      if (t < 0.34) { a = 2; b = 2; }
      else if (t < 0.67) { a = 3; b = 1; }
      else { a = 1; b = 3; }
    } else {
      const t = Math.random();
      if (t < 0.4) { a = 3; b = 2; }
      else if (t < 0.8) { a = 2; b = 3; }
      else if (t < 0.9) { a = 4; b = 1; }
      else { a = 1; b = 4; }
    }
    return [a, b];
  }

  function spawnCustomer(orderOverride, patienceOverride, typeOverride) {
    const slots = activeSlots();
    const used = {};
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.state === 'enter' || c.state === 'wait') used[c.slot] = true;
    }
    let slot = -1;
    for (let s = 0; s < slots; s++) if (!used[s]) { slot = s; break; }
    if (slot < 0) return null;

    const order = orderOverride ? [orderOverride[0] | 0, orderOverride[1] | 0] : makeOrder();
    const n = order[0] + order[1];
    if (n <= 0) return null;

    let ti = typeOverride != null ? typeOverride : Math.floor(Math.random() * CTYPES.length);
    if (typeOverride == null && ti === lastType) ti = (ti + 1 + Math.floor(Math.random() * (CTYPES.length - 1))) % CTYPES.length;
    lastType = ti;

    const pat = patienceOverride != null ? patienceOverride : patienceBase() + n * 1.5;
    const tx = slotX(slot, slots);
    const c = {
      id: nextCustId++, type: ti, slot: slot, order: order, n: n,
      patience: pat, maxPatience: pat, state: 'enter', t: 0,
      x: tx + 40, tx: tx, alpha: 0, bob: Math.random() * TAU
    };
    customers.push(c);
    audio.bell();
    return c;
  }

  function checkServe() {
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.state !== 'wait' && c.state !== 'enter') continue;
      if (tray[0] >= c.order[0] && tray[1] >= c.order[1]) serveCustomer(c);
    }
  }

  function serveCustomer(c) {
    tray[0] -= c.order[0];
    tray[1] -= c.order[1];
    c.state = 'happy'; c.t = 0; c.alpha = 1;

    const n = c.n;
    const ratio = clamp(c.patience / c.maxPatience, 0, 1);
    const tip = Math.round(TIP_MAX * ratio);
    const mult = G.feverOn ? 2 : 1;
    const pay = Math.round((BASE_SERVE * n + ORDER_BONUS + tip) * mult);
    addScore(pay);
    G.served += 1;
    addFever(12);

    const tr = L(G.lang);
    addFloater(c.tx, 152, '+' + money(pay), '#ffe08a', 22, 1.15);
    const praise = tr.praise[Math.floor(Math.random() * tr.praise.length)];
    addFloater(c.tx, 126, praise, '#fff3dc', 13, 1.0, 0.05);
    spawnHearts(c.tx, 176);
    spawnStars(c.tx, 190, 6, '#ffe08a');
    audio.serve();
    checkDayUp();
  }

  function checkDayUp() {
    while (G.served >= G.day * SERVED_PER_DAY) {
      G.day += 1;
      // every other day the stall earns a spare heart (up to 3)
      const healed = G.day % 2 === 0 && G.hearts < MAX_HEARTS;
      if (healed) { G.hearts += 1; G.heartPop = 1; }
      G.dayBanner = 1.7;
      G.dayHeal = healed;
      audio.dayUp();
      spawnConfetti();
    }
  }

  function angryLeave(c) {
    c.state = 'angry'; c.t = 0; c.patience = 0;
    G.hearts = Math.max(0, G.hearts - 1);
    breakCombo();
    const lines = L(G.lang).angryLines;
    addFloater(c.tx, 146, lines[Math.floor(Math.random() * lines.length)], '#ff9d8a', 14, 1.0);
    spawnSmoke(c.tx, 198, 5, '#8c9bb0');
    audio.angry();
    G.shake = Math.max(G.shake, 0.6);
    if (G.hearts <= 0 && G.overT < 0) G.overT = 0.9;
  }

  function breakCombo() {
    if (G.combo >= 3) addFloater(240, 300, L(G.lang).comboBreak, '#ffb09c', 13, 0.8);
    G.combo = 0;
  }

  function addFever(v) {
    if (G.feverOn) return;
    G.fever = Math.min(100, G.fever + v);
    if (G.fever >= 100) {
      G.feverOn = true;
      G.feverT = FEVER_DUR;
      G.fever = 100;
      G.feverBanner = 1.7;
      G.dayBanner = 0;
      audio.fever();
      spawnConfetti();
    }
  }

  function addScore(pts) {
    G.score += pts;
    G.scorePop = 1;
    if (G.score > G.best) {
      G.best = G.score;
      store.set(BEST_KEY, G.best);
    }
  }

  // ------------------------------------------------------------------ mold actions
  function tapMold(i) {
    if (G.state !== 'playing' || G.overT >= 0) return false;
    const m = molds[i];
    if (!m) return false;
    if (m.state === 'empty') {
      m.state = 'baking'; m.t = 0; m.shake = 0;
      const c = moldCenter(i);
      audio.pour();
      spawnPuff(c.x, c.y + 6, 4, '#fff1d6');
      return true;
    }
    if (m.state === 'baking') {
      const gz = goldenZone();
      if (m.t >= gz.g0 && m.t <= gz.g1) { perfectFlip(i); return true; }
      if (m.t < gz.g0) { earlyTap(i); return true; }
      burnMold(i);
      return true;
    }
    return false;
  }

  function perfectFlip(i) {
    const m = molds[i];
    const c = moldCenter(i);
    const fill = moldFill(i);
    m.state = 'empty'; m.t = 0; m.pop = 1;

    G.combo += 1;
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    G.comboPop = 1;

    const mult = G.feverOn ? 2 : 1;
    const pts = Math.round((BASE_FLIP + Math.min(G.combo - 1, 15) * 10) * mult);
    addScore(pts);
    addFever(8);

    if (tray[0] + tray[1] < TRAY_MAX) { tray[fill] += 1; trayPop[fill] = 1; }
    const target = trayTarget(fill);
    flies.push({ x0: c.x, y0: c.y, x1: target.x, y1: target.y, t: 0, dur: 0.42, fill: fill });
    rings.push({ x: c.x, y: c.y, t: 0, dur: 0.42, r0: 18, r1: 62, color: FILL_COLORS[fill].glow });
    addFloater(c.x, c.y - 14, '+' + pts, '#ffe08a', 20, 0.85);
    spawnStars(c.x, c.y, 7, FILL_COLORS[fill].light);
    audio.flip(G.combo, G.feverOn);

    checkServe();
  }

  function earlyTap(i) {
    const m = molds[i];
    const c = moldCenter(i);
    m.state = 'empty'; m.t = 0; m.shake = 1;
    breakCombo();
    addFloater(c.x, c.y - 20, L(G.lang).tooSoon, '#ffc2ad', 15, 0.75);
    spawnPuff(c.x, c.y, 4, '#cfd6e0');
    audio.early();
  }

  function burnMold(i) {
    const m = molds[i];
    const c = moldCenter(i);
    m.state = 'burnt'; m.burntT = 0.7; m.t = 1;
    breakCombo();
    addFloater(c.x, c.y - 20, L(G.lang).burnt, '#ffb199', 16, 0.85);
    spawnSmoke(c.x, c.y, 6, '#59606c');
    audio.burn();
    G.shake = Math.max(G.shake, 0.8);
  }

  // ------------------------------------------------------------------ fx spawners
  function addFloater(x, y, text, color, size, dur, delay) {
    floaters.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 16, dur: dur || 0.9, t: -(delay || 0) });
  }
  function spawnStars(x, y, n, color) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, sp = 60 + Math.random() * 130;
      particles.push({
        kind: 'star', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 180,
        life: 0.55, maxLife: 0.55, size: 4 + Math.random() * 4, color: color,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10
      });
    }
  }
  function spawnPuff(x, y, n, color) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, sp = 14 + Math.random() * 30;
      particles.push({
        kind: 'puff', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * sp, vy: -24 - Math.random() * 26, g: -10,
        life: 0.42, maxLife: 0.42, size: 5 + Math.random() * 5, color: color, rot: 0, vr: 0
      });
    }
  }
  function spawnSmoke(x, y, n, color) {
    for (let k = 0; k < n; k++) {
      particles.push({
        kind: 'smoke', x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 30, vy: -34 - Math.random() * 30, g: -8,
        life: 0.7, maxLife: 0.7, size: 8 + Math.random() * 8, color: color, rot: 0, vr: 0
      });
    }
  }
  function spawnHearts(x, y) {
    for (let k = 0; k < 3; k++) {
      particles.push({
        kind: 'heart', x: x + (k - 1) * 14 + (Math.random() - 0.5) * 8, y: y + Math.random() * 12,
        vx: (k - 1) * 18 + (Math.random() - 0.5) * 20, vy: -62 - Math.random() * 30, g: 20,
        life: 0.85, maxLife: 0.85, size: 6 + Math.random() * 2, color: '#ff7f8e', rot: 0, vr: 0
      });
    }
  }
  function spawnConfetti() {
    const cols = ['#ffd35c', '#ff8a5b', '#7de0d6', '#fff3dc', '#ff6a7a', '#9be07a'];
    for (let k = 0; k < 28; k++) {
      particles.push({
        kind: 'confetti', x: Math.random() * W, y: 54 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 120, vy: 40 + Math.random() * 120, g: 150,
        life: 1.3 + Math.random() * 0.5, maxLife: 1.5, size: 5 + Math.random() * 5,
        color: cols[k % cols.length], rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12
      });
    }
  }

  function updateFx(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt / r.dur;
      if (r.t >= 1) rings.splice(i, 1);
    }
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i];
      f.t += dt / f.dur;
      if (f.t >= 1) flies.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.t += dt;
      if (f.t >= f.dur) floaters.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ update
  function update(dt) {
    G.gameTime += dt;

    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 3.2);
    if (G.dayBanner > 0) G.dayBanner = Math.max(0, G.dayBanner - dt);
    if (G.feverBanner > 0) G.feverBanner = Math.max(0, G.feverBanner - dt);
    if (G.scorePop > 0) G.scorePop = Math.max(0, G.scorePop - dt * 5);
    if (G.comboPop > 0) G.comboPop = Math.max(0, G.comboPop - dt * 5);
    if (G.heartPop > 0) G.heartPop = Math.max(0, G.heartPop - dt * 2.5);
    for (let f = 0; f < 2; f++) if (trayPop[f] > 0) trayPop[f] = Math.max(0, trayPop[f] - dt * 5);

    // fever drains over time
    if (G.feverOn) {
      G.feverT -= dt;
      if (G.feverT <= 0) { G.feverOn = false; G.feverT = 0; G.fever = 0; }
      else G.fever = 100 * G.feverT / FEVER_DUR;
    }

    // closing countdown after the last heart is lost
    const overActive = G.overT >= 0;
    let overNow = false;
    if (overActive) {
      G.overT -= dt;
      if (G.overT <= 0) overNow = true;
    }

    // molds
    const gz = goldenZone();
    const bt = bakeTime();
    for (let i = 0; i < molds.length; i++) {
      const m = molds[i];
      if (m.shake > 0) m.shake = Math.max(0, m.shake - dt * 4);
      if (m.pop > 0) m.pop = Math.max(0, m.pop - dt * 4);
      if (m.state === 'baking') {
        m.t += dt / bt;
        if (m.t > gz.g1) burnMold(i);
      } else if (m.state === 'burnt') {
        m.burntT -= dt;
        if (m.burntT <= 0) { m.state = 'empty'; m.t = 0; }
      }
    }

    // arrivals
    if (!overActive && G.autoSpawn) {
      arrivalT -= dt;
      if (arrivalT <= 0) {
        if (countActive() < activeSlots()) {
          spawnCustomer();
          arrivalT = arrivalInterval();
        } else {
          arrivalT = 0.35;
        }
      }
    }

    // customers
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      c.t += dt;
      if (c.state === 'enter') {
        c.alpha = Math.min(1, c.t / 0.3);
        c.x += (c.tx - c.x) * Math.min(1, dt * 10);
        if (c.t >= 0.3) { c.state = 'wait'; c.t = 0; c.alpha = 1; }
      } else if (c.state === 'wait') {
        c.x += (c.tx - c.x) * Math.min(1, dt * 10);
        if (!overActive) {
          c.patience -= dt;
          if (c.patience <= 0) { c.patience = 0; angryLeave(c); }
        }
      } else if (c.state === 'happy' || c.state === 'angry') {
        if (c.t >= 0.85) customers.splice(i, 1);
      }
    }

    if (!overActive) checkServe();

    updateFx(dt);

    if (overNow) { endGame(); }
  }

  // ------------------------------------------------------------------ game flow
  function resetBoard() {
    molds = [];
    for (let i = 0; i < 6; i++) molds.push({ state: 'empty', t: 0, burntT: 0, shake: 0, pop: 0 });
    customers = [];
    tray = [0, 0];
    trayPop = [0, 0];
    particles = [];
    floaters = [];
    flies = [];
    rings = [];
  }

  function startGame() {
    audio.init(); audio.resume(); audio.startMusic();
    G.state = 'playing';
    G.score = 0; G.day = 1; G.hearts = MAX_HEARTS; G.served = 0;
    G.combo = 0; G.maxCombo = 0;
    G.fever = 0; G.feverT = 0; G.feverOn = false;
    G.gameTime = 0; G.overT = -1;
    G.bestAtStart = store.get(BEST_KEY, 0) || 0;
    G.best = Math.max(G.bestAtStart, G.best || 0);
    G.newBest = false;
    G.dayBanner = 1.7; G.dayHeal = false;
    G.feverBanner = 0; G.shake = 0;
    G.scorePop = 0; G.comboPop = 0; G.heartPop = 0;
    resetBoard();
    arrivalT = 0.6;
    nextCustId = 1;
    lastType = -1;
    G.autoSpawn = true;
    showScreen('playing');
  }

  function pauseGame() {
    if (G.state !== 'playing' || G.overT >= 0) return;
    G.state = 'paused';
    showScreen('pause');
    audio.pauseBlip(true);
  }

  function resumeGame() {
    if (G.state !== 'paused') return;
    G.state = 'playing';
    showScreen('playing');
    audio.pauseBlip(false);
  }

  function endGame() {
    if (G.state === 'over') return;
    G.state = 'over';
    G.overT = -1;
    if (G.score > G.best) G.best = G.score;
    store.set(BEST_KEY, G.best);
    G.newBest = G.score > G.bestAtStart && G.score > 0;
    G.plays = (G.plays || 0) + 1;
    store.set(PLAYS_KEY, G.plays);
    fillOverScreen();
    showScreen('over');
    audio.gameOver();
    if (G.newBest) audio.newRecord();
    refreshStartBest();
  }

  function fillOverScreen() {
    const tr = L(G.lang);
    const r = rankFor(G.score);
    rankTitleEl.textContent = G.lang === 'ko' ? r.ko : r.en;
    rankDescEl.textContent = G.lang === 'ko' ? r.koD : r.enD;
    finalScoreEl.textContent = money(G.score);
    finalBestEl.textContent = money(G.best);
    finalServedEl.textContent = String(G.served);
    finalComboEl.textContent = '×' + G.maxCombo;
    finalDayEl.textContent = G.lang === 'ko' ? G.day + '일차' : 'Day ' + G.day;
    newBestEl.classList.toggle('hidden', !G.newBest);
  }

  function refreshStartBest() {
    const b = store.get(BEST_KEY, 0) || 0;
    startBestEl.textContent = money(b);
    if (b > 0) {
      const r = rankFor(b);
      startRankEl.textContent = (G.lang === 'ko' ? r.ko : r.en);
    } else {
      startRankEl.textContent = '';
    }
  }

  function showScreen(name) {
    startScreenEl.classList.toggle('hidden', name !== 'start');
    pauseScreenEl.classList.toggle('hidden', name !== 'pause');
    overScreenEl.classList.toggle('hidden', name !== 'over');
    btnPause.hidden = !(name === 'playing' || name === 'pause');
    btnPause.classList.toggle('is-paused', name === 'pause');
    const tr = L(G.lang);
    btnPause.setAttribute('aria-label', name === 'pause' ? tr.resumeAria : tr.pauseAria);
    btnPause.title = name === 'pause' ? tr.resumeAria : tr.pauseAria;
  }

  function uiStart() {
    audio.init(); audio.resume(); audio.startMusic(); audio.click();
    startGame();
  }
  function uiRetry() {
    audio.init(); audio.resume(); audio.startMusic(); audio.click();
    startGame();
  }

  function toggleMute() {
    if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); }
    G.muted = !G.muted;
    audio.setMuted(G.muted);
    store.set(MUTE_KEY, G.muted);
    btnMute.setAttribute('aria-pressed', G.muted ? 'true' : 'false');
    const tr = L(G.lang);
    btnMute.setAttribute('aria-label', G.muted ? tr.unmuteAria : tr.muteAria);
  }

  function toggleLang() {
    G.lang = G.lang === 'ko' ? 'en' : 'ko';
    store.set(LANG_KEY, G.lang);
    applyLang();
    refreshStartBest();
    if (G.state === 'over') fillOverScreen();
  }

  function applyLang() {
    const tr = L(G.lang);
    document.documentElement.lang = G.lang;
    document.title = tr.docTitle;
    const nodes = document.querySelectorAll('[data-i18n]');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const k = el.getAttribute('data-i18n');
      if (tr[k] != null) el.textContent = tr[k];
    }
    btnLang.textContent = tr.langBtn;
    btnLang.setAttribute('aria-label', tr.langAria);
    btnMute.setAttribute('aria-label', G.muted ? tr.unmuteAria : tr.muteAria);
    btnPause.setAttribute('aria-label', G.state === 'paused' ? tr.resumeAria : tr.pauseAria);
    canvas.setAttribute('aria-label', tr.canvasAria);
  }

  // ------------------------------------------------------------------ drawing primitives
  function fishPath(c, cx, cy, Lf, Tf) {
    const hl = cx - Lf / 2, tr = cx + Lf * 0.28, tl = cx + Lf / 2;
    c.beginPath();
    c.moveTo(hl, cy);
    c.bezierCurveTo(hl + Lf * 0.07, cy - Tf * 0.62, tr - Lf * 0.12, cy - Tf * 0.62, tr, cy - Tf * 0.28);
    c.lineTo(tl, cy - Tf * 0.58);
    c.quadraticCurveTo(tl - Lf * 0.07, cy, tl, cy + Tf * 0.58);
    c.lineTo(tr, cy + Tf * 0.28);
    c.bezierCurveTo(tr - Lf * 0.12, cy + Tf * 0.62, hl + Lf * 0.07, cy + Tf * 0.62, hl, cy);
    c.closePath();
  }

  function drawMiniFish(c, cx, cy, w, fillIdx) {
    const f = FILL_COLORS[fillIdx];
    c.save();
    fishPath(c, cx, cy, w, w * 0.56);
    c.fillStyle = f.base; c.fill();
    c.lineWidth = Math.max(1.2, w * 0.07); c.strokeStyle = f.dark; c.stroke();
    c.beginPath();
    c.ellipse(cx - w * 0.1, cy + w * 0.09, w * 0.2, w * 0.07, 0, 0, TAU);
    c.fillStyle = rgba(f.light, 0.55); c.fill();
    c.beginPath();
    c.arc(cx - w * 0.28, cy - w * 0.05, Math.max(1, w * 0.06), 0, TAU);
    c.fillStyle = '#33200f'; c.fill();
    c.restore();
  }

  function drawHeart(c, cx, cy, s, fill, stroke) {
    c.save();
    c.translate(cx, cy);
    c.beginPath();
    c.moveTo(0, s * 0.9);
    c.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.7, -s * 1.15, 0, -s * 0.35);
    c.bezierCurveTo(s * 0.7, -s * 1.15, s * 1.5, -s * 0.1, 0, s * 0.9);
    c.closePath();
    c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = 1.5; c.strokeStyle = stroke; c.stroke(); }
    c.restore();
  }

  function drawStar(c, cx, cy, r1, r2, n) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = (Math.PI / n) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  // ------------------------------------------------------------------ background
  const STARS = [];
  (function () {
    let s = 1234567;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (let i = 0; i < 42; i++) STARS.push({ x: rnd() * W, y: 8 + rnd() * 150, r: 0.6 + rnd() * 1.1, p: rnd() * TAU, sp: 0.8 + rnd() * 1.6 });
  })();

  const HOUSES = [
    { x: -6, w: 78, top: 118, roof: 26, body: '#1b2c49' },
    { x: 64, w: 62, top: 142, roof: 20, body: '#20334f' },
    { x: 120, w: 86, top: 110, roof: 30, body: '#1a2a45' },
    { x: 200, w: 58, top: 150, roof: 18, body: '#223552' },
    { x: 252, w: 92, top: 116, roof: 28, body: '#1b2c49' },
    { x: 338, w: 64, top: 146, roof: 20, body: '#20334f' },
    { x: 396, w: 92, top: 112, roof: 26, body: '#1a2a45' }
  ];

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, '#081226');
    g.addColorStop(0.55, '#15294a');
    g.addColorStop(1, '#394468');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawTown(time) {
    // twinkling stars
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const a = 0.22 + 0.62 * Math.pow(0.5 + 0.5 * Math.sin(time * s.sp + s.p), 2);
      ctx.fillStyle = 'rgba(255, 245, 220,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    // far hill
    ctx.fillStyle = '#182a47';
    ctx.beginPath();
    ctx.moveTo(0, 205);
    ctx.quadraticCurveTo(120, 178, 250, 200);
    ctx.quadraticCurveTo(370, 220, 480, 190);
    ctx.lineTo(480, 340); ctx.lineTo(0, 340);
    ctx.closePath(); ctx.fill();

    // snowy village houses
    for (let i = 0; i < HOUSES.length; i++) {
      const h = HOUSES[i];
      ctx.fillStyle = h.body;
      ctx.fillRect(h.x, h.top, h.w, 110);
      ctx.fillStyle = '#223a5e';
      ctx.beginPath();
      ctx.moveTo(h.x - 6, h.top); ctx.lineTo(h.x + h.w / 2, h.top - h.roof); ctx.lineTo(h.x + h.w + 6, h.top);
      ctx.closePath(); ctx.fill();
      // snow cap
      ctx.fillStyle = '#e3eefc';
      ctx.beginPath();
      ctx.moveTo(h.x + 2, h.top - 2);
      ctx.lineTo(h.x + h.w / 2, h.top - h.roof + 4);
      ctx.lineTo(h.x + h.w - 2, h.top - 2);
      ctx.lineTo(h.x + h.w - 9, h.top - 2);
      ctx.lineTo(h.x + h.w / 2, h.top - h.roof + 11);
      ctx.lineTo(h.x + 9, h.top - 2);
      ctx.closePath(); ctx.fill();
      // windows
      for (let wx = h.x + 12; wx <= h.x + h.w - 20; wx += 22) {
        const lit = ((wx * 7 + i * 13) % 5) !== 0;
        const flick = lit ? (0.78 + 0.22 * Math.sin(time * 1.7 + wx)) : 0;
        ctx.fillStyle = lit ? 'rgba(255, 210, 122,' + flick.toFixed(2) + ')' : '#2c4166';
        rr(ctx, wx, h.top + 14, 12, 14, 2); ctx.fill();
      }
    }

    // snow ground behind the customers
    ctx.fillStyle = '#dfe9f7';
    ctx.beginPath();
    ctx.moveTo(0, 236);
    ctx.quadraticCurveTo(120, 224, 240, 234);
    ctx.quadraticCurveTo(360, 244, 480, 228);
    ctx.lineTo(480, 340); ctx.lineTo(0, 340);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(150, 180, 220, .35)';
    ctx.beginPath();
    ctx.moveTo(0, 250);
    ctx.quadraticCurveTo(140, 240, 260, 250);
    ctx.quadraticCurveTo(380, 260, 480, 246);
    ctx.lineTo(480, 340); ctx.lineTo(0, 340);
    ctx.closePath(); ctx.fill();

    // warm glow cast by the stall
    const gl = ctx.createRadialGradient(240, 312, 20, 240, 312, 300);
    gl.addColorStop(0, 'rgba(255, 165, 80, .22)');
    gl.addColorStop(1, 'rgba(255, 165, 80, 0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, W, H);
  }

  function drawGarland(time) {
    const bulbs = ['#ffd27a', '#ff8a5b', '#7de0d6', '#ffe9a8'];
    const segs = [
      { x0: -10, y0: 66, cx: 120, cy: 98, x1: 240, y1: 70, off: 0 },
      { x0: 240, y0: 70, cx: 360, cy: 98, x1: 490, y1: 66, off: 2 }
    ];
    ctx.lineWidth = 2;
    for (let s = 0; s < segs.length; s++) {
      const sg = segs[s];
      ctx.strokeStyle = 'rgba(12, 20, 36, .9)';
      ctx.beginPath(); ctx.moveTo(sg.x0, sg.y0); ctx.quadraticCurveTo(sg.cx, sg.cy, sg.x1, sg.y1); ctx.stroke();
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, u = 1 - t;
        const x = u * u * sg.x0 + 2 * u * t * sg.cx + t * t * sg.x1;
        const y = u * u * sg.y0 + 2 * u * t * sg.cy + t * t * sg.y1;
        const col = bulbs[(k + sg.off) % bulbs.length];
        const pulse = 0.55 + 0.35 * Math.sin(time * (G.feverOn ? 6 : 2.2) + k * 1.3);
        const rg = ctx.createRadialGradient(x, y + 5, 0, x, y + 5, 14);
        rg.addColorStop(0, rgba(col, 0.5 * pulse));
        rg.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(x, y + 5, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y + 5, 3.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a2018';
        ctx.fillRect(x - 1.6, y + 0.4, 3.2, 3);
      }
    }
  }

  // ------------------------------------------------------------------ customers (original art)
  function skinCircle(c, cx, cy, r, c1, c2, line) {
    const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fillStyle = g; c.fill();
    if (line) { c.lineWidth = 2; c.strokeStyle = line; c.stroke(); }
  }
  function drawEyes(c, mood, y, gap, col, r) {
    c.save();
    c.lineCap = 'round';
    if (mood === 'happy') {
      c.strokeStyle = col; c.lineWidth = 2.2;
      for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.arc(s * gap, y + 2, 3.6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    } else if (mood === 'angry') {
      c.strokeStyle = col; c.lineWidth = 2.2;
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath();
        c.moveTo(s * (gap + 3), y - 2.8); c.lineTo(s * (gap - 3), y); c.lineTo(s * (gap + 3), y + 2.8);
        c.stroke();
      }
    } else {
      c.fillStyle = col;
      for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.arc(s * gap, y, r || 2.5, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.arc(s * gap - 0.8, y - 0.9, 0.9, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  function blush(c, gap, y) {
    c.fillStyle = 'rgba(255, 130, 120, .5)';
    for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.ellipse(s * (gap + 6), y, 4.2, 2.6, 0, 0, TAU); c.fill(); }
  }
  function drawMouth(c, mood, y, col) {
    c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2; c.lineCap = 'round';
    if (mood === 'happy') {
      c.beginPath(); c.arc(0, y, 4.8, 0, Math.PI); c.closePath(); c.fillStyle = '#7a3a2b'; c.fill();
      c.beginPath(); c.ellipse(0, y + 3.2, 2.5, 1.3, 0, 0, TAU); c.fillStyle = '#ff9c9c'; c.fill();
    } else if (mood === 'angry') {
      c.beginPath(); c.arc(0, y + 4.5, 4.2, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else {
      c.beginPath(); c.arc(0, y - 1, 4.2, Math.PI * 0.18, Math.PI * 0.82); c.stroke();
    }
    c.restore();
  }

  function drawCustomerBody(cust, mood) {
    const c = ctx;
    const id = CTYPES[cust.type].id;
    c.lineJoin = 'round';

    if (id === 'grandma') {
      rr(c, -27, 18, 54, 60, 17); c.fillStyle = '#8a63b8'; c.fill(); c.strokeStyle = '#573f7e'; c.lineWidth = 2; c.stroke();
      rr(c, -21, 10, 42, 14, 7); c.fillStyle = '#e2694f'; c.fill(); c.strokeStyle = '#a8432f'; c.stroke();
      rr(c, 8, 20, 10, 20, 4); c.fillStyle = '#e2694f'; c.fill(); c.stroke();
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath(); c.arc(s * 20, 3, 8.5, 0, TAU); c.fillStyle = '#d8d2cc'; c.fill(); c.strokeStyle = '#a9a29a'; c.stroke();
      }
      skinCircle(c, 0, 0, 21, '#ffe9d2', '#f6cba4', '#d9a57c');
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath(); c.arc(s * 8.5, 0, 7, 0, TAU); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.strokeStyle = '#5b3a22'; c.lineWidth = 2; c.stroke();
      }
      c.beginPath(); c.moveTo(-1.5, 0); c.lineTo(1.5, 0); c.strokeStyle = '#5b3a22'; c.lineWidth = 2; c.stroke();
      drawEyes(c, mood, 0, 8.5, '#3a2415', 2.2);
      c.strokeStyle = '#a8553a'; c.lineWidth = 2; c.lineCap = 'round';
      if (mood === 'angry') { c.beginPath(); c.arc(0, 11.5, 4, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      else if (mood === 'happy') { c.beginPath(); c.arc(0, 8, 4.4, 0, Math.PI); c.fillStyle = '#7a3a2b'; c.fill(); }
      else { c.beginPath(); c.arc(0, 8.5, 4.2, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); }
      blush(c, 8.5, 7);
      c.beginPath(); c.arc(0, -3, 20, Math.PI, 0); c.closePath(); c.fillStyle = '#7d5cc4'; c.fill(); c.strokeStyle = '#4f3a86'; c.lineWidth = 2; c.stroke();
      rr(c, -22, -12, 44, 9, 4.5); c.fillStyle = '#5d4382'; c.fill(); c.stroke();
      c.beginPath(); c.arc(0, -27, 6.5, 0, TAU); c.fillStyle = '#fff3e0'; c.fill(); c.strokeStyle = '#c9b799'; c.stroke();

    } else if (id === 'kid') {
      rr(c, -26, 18, 52, 60, 16); c.fillStyle = '#ffd35c'; c.fill(); c.strokeStyle = '#b8862c'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(160,110,30,.45)'; c.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(-24, 36 + k * 14); c.lineTo(24, 36 + k * 14); c.stroke(); }
      rr(c, -20, 10, 40, 13, 6.5); c.fillStyle = '#3f9d78'; c.fill(); c.strokeStyle = '#276a50'; c.lineWidth = 2; c.stroke();
      rr(c, -14, 19, 9, 18, 4); c.fillStyle = '#3f9d78'; c.fill(); c.stroke();
      c.beginPath(); c.arc(0, -1, 23.5, 0, TAU); c.fillStyle = '#6b4226'; c.fill();
      c.fillRect(-23.5, -2, 47, 15);
      skinCircle(c, 0, 1, 19, '#fff0de', '#f7cfa9', '#d9a57c');
      c.beginPath(); c.arc(0, 1, 19.5, Math.PI, TAU); c.fillStyle = '#6b4226'; c.fill();
      drawEyes(c, mood, 3, 8, '#3a2415', 2.4);
      drawMouth(c, mood, 12, '#a8553a');
      blush(c, 8, 9);
      c.beginPath(); c.arc(0, -4, 20, Math.PI, 0); c.closePath(); c.fillStyle = '#d9563a'; c.fill(); c.strokeStyle = '#9e3722'; c.lineWidth = 2; c.stroke();
      rr(c, -22, -13, 44, 9, 4.5); c.fillStyle = '#fff0d6'; c.fill(); c.strokeStyle = '#c9a97e'; c.stroke();
      c.beginPath(); c.arc(0, -28, 6, 0, TAU); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#c9b799'; c.stroke();

    } else if (id === 'dog') {
      rr(c, -24, 20, 48, 56, 17); c.fillStyle = '#eeb877'; c.fill(); c.strokeStyle = '#b07a3e'; c.lineWidth = 2; c.stroke();
      rr(c, -19, 13, 38, 12, 6); c.fillStyle = '#d9563a'; c.fill(); c.strokeStyle = '#a23a24'; c.stroke();
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath(); c.moveTo(s * 8, -16); c.lineTo(s * 23, -27); c.lineTo(s * 22, -5); c.closePath();
        c.fillStyle = '#d99a52'; c.fill(); c.strokeStyle = '#a86f34'; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.moveTo(s * 12, -15); c.lineTo(s * 20, -22); c.lineTo(s * 19.5, -9); c.closePath();
        c.fillStyle = '#f7d3a8'; c.fill();
      }
      skinCircle(c, 0, 0, 21, '#f6cf96', '#e6ac62', '#b07a3e');
      c.beginPath(); c.ellipse(0, 7, 11, 8, 0, 0, TAU); c.fillStyle = '#fff3e0'; c.fill();
      c.beginPath(); c.ellipse(0, 3.5, 3.4, 2.6, 0, 0, TAU); c.fillStyle = '#3a2415'; c.fill();
      c.strokeStyle = '#3a2415'; c.lineWidth = 1.8; c.lineCap = 'round';
      if (mood === 'happy') { c.beginPath(); c.arc(0, 8, 4.5, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); }
      else if (mood === 'angry') { c.beginPath(); c.arc(0, 13, 3.6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      else {
        c.beginPath();
        c.moveTo(0, 6); c.quadraticCurveTo(-3, 10.5, -5.5, 7.5);
        c.moveTo(0, 6); c.quadraticCurveTo(3, 10.5, 5.5, 7.5);
        c.stroke();
      }
      drawEyes(c, mood, -3, 9, '#3a2415', 2.6);
      if (mood === 'happy') { c.beginPath(); c.ellipse(0, 12.5, 2.6, 3, 0, 0, TAU); c.fillStyle = '#ff8f8f'; c.fill(); }
      blush(c, 9, 5);

    } else if (id === 'cat') {
      rr(c, -25, 19, 50, 58, 16); c.fillStyle = '#5fa8c9'; c.fill(); c.strokeStyle = '#2f6f8c'; c.lineWidth = 2; c.stroke();
      rr(c, -19, 12, 38, 12, 6); c.fillStyle = '#f08fa8'; c.fill(); c.strokeStyle = '#b65a76'; c.stroke();
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath(); c.moveTo(s * 7, -15); c.lineTo(s * 18, -28); c.lineTo(s * 22, -6); c.closePath();
        c.fillStyle = '#f2f2f8'; c.fill(); c.strokeStyle = '#b9bccc'; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.moveTo(s * 10, -15); c.lineTo(s * 17, -23); c.lineTo(s * 19, -9); c.closePath();
        c.fillStyle = '#ffc3d3'; c.fill();
      }
      skinCircle(c, 0, 0, 21, '#ffffff', '#e6e9f4', '#b9bccc');
      c.save();
      c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.clip();
      c.beginPath(); c.ellipse(12, -14, 14, 10, 0.4, 0, TAU); c.fillStyle = '#c9cfe0'; c.fill();
      c.restore();
      drawEyes(c, mood, -1, 8.5, '#333a4a', 2.5);
      c.beginPath(); c.moveTo(0, 4); c.lineTo(-2.6, 6.4); c.lineTo(2.6, 6.4); c.closePath(); c.fillStyle = '#f08fa8'; c.fill();
      c.strokeStyle = '#5a4a5a'; c.lineWidth = 1.7; c.lineCap = 'round';
      if (mood === 'happy') { c.beginPath(); c.arc(0, 8, 4, 0, Math.PI); c.stroke(); }
      else if (mood === 'angry') { c.beginPath(); c.arc(0, 12.5, 3.4, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      else {
        c.beginPath();
        c.moveTo(0, 6.4); c.quadraticCurveTo(-3, 10, -5.5, 7);
        c.moveTo(0, 6.4); c.quadraticCurveTo(3, 10, 5.5, 7);
        c.stroke();
      }
      c.strokeStyle = 'rgba(120,125,145,.75)'; c.lineWidth = 1.3;
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath();
        c.moveTo(s * 11, 6); c.lineTo(s * 24, 3);
        c.moveTo(s * 11, 8.5); c.lineTo(s * 24, 9);
        c.moveTo(s * 11, 11); c.lineTo(s * 23, 15);
        c.stroke();
      }
      blush(c, 9, 7);
      c.strokeStyle = '#e8819b'; c.lineWidth = 4.5; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 22, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath(); c.arc(s * 22, 1, 8.5, 0, TAU); c.fillStyle = '#ffc3d3'; c.fill();
        c.strokeStyle = '#e8819b'; c.lineWidth = 2; c.stroke();
      }

    } else if (id === 'snowman') {
      skinCircle(c, 0, 52, 30, '#ffffff', '#dbe7f7', '#aebfd9');
      c.fillStyle = '#3a3f52';
      for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(0, 42 + k * 15, 3, 0, TAU); c.fill(); }
      rr(c, -20, 12, 40, 13, 6.5); c.fillStyle = '#d9563a'; c.fill(); c.strokeStyle = '#9e3722'; c.lineWidth = 2; c.stroke();
      rr(c, 6, 22, 10, 22, 4); c.fillStyle = '#d9563a'; c.fill(); c.stroke();
      skinCircle(c, 0, 0, 21, '#ffffff', '#e4eefb', '#aebfd9');
      drawEyes(c, mood, -3, 8, '#2c2f3c', 3);
      c.beginPath(); c.moveTo(0, 2); c.lineTo(20, 6); c.lineTo(0, 10); c.closePath();
      c.fillStyle = '#ff8f2e'; c.fill(); c.strokeStyle = '#c46217'; c.lineWidth = 1.8; c.stroke();
      c.fillStyle = '#2c2f3c';
      for (let k = -2; k <= 2; k++) { c.beginPath(); c.arc(k * 4.2, 15 + Math.abs(k) * 1.1, 1.6, 0, TAU); c.fill(); }
      c.beginPath(); c.arc(0, -4, 20, Math.PI, 0); c.closePath(); c.fillStyle = '#3f6fb5'; c.fill(); c.strokeStyle = '#274a80'; c.lineWidth = 2; c.stroke();
      rr(c, -22, -13, 44, 9, 4.5); c.fillStyle = '#f4efe4'; c.fill(); c.strokeStyle = '#c6bda9'; c.stroke();
      c.beginPath(); c.arc(0, -28, 6.5, 0, TAU); c.fillStyle = '#d9563a'; c.fill(); c.strokeStyle = '#9e3722'; c.stroke();

    } else { // uncle
      rr(c, -28, 18, 56, 62, 15); c.fillStyle = '#3f6d5a'; c.fill(); c.strokeStyle = '#254638'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(20,45,35,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 24); c.lineTo(0, 78); c.stroke();
      rr(c, -20, 11, 40, 13, 6.5); c.fillStyle = '#9aa3ad'; c.fill(); c.strokeStyle = '#6b7480'; c.stroke();
      c.fillStyle = '#3a2e28';
      c.beginPath(); c.arc(-19, 1, 5.5, 0, TAU); c.fill();
      c.beginPath(); c.arc(19, 1, 5.5, 0, TAU); c.fill();
      skinCircle(c, 0, 0, 21, '#ffe7cf', '#efbf94', '#c9976b');
      drawEyes(c, mood, 0, 8.5, '#33231a', 2.4);
      c.strokeStyle = '#3a2e28'; c.lineWidth = 2.2; c.lineCap = 'round';
      for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.moveTo(s * 5, -6.5); c.lineTo(s * 12.5, -5.2); c.stroke(); }
      rr(c, -7, 8.5, 14, 4, 2); c.fillStyle = '#3a2e28'; c.fill();
      c.strokeStyle = '#7a3a2b'; c.lineWidth = 2;
      if (mood === 'happy') { c.beginPath(); c.arc(0, 13, 3.6, 0, Math.PI); c.fillStyle = '#7a3a2b'; c.fill(); }
      else if (mood === 'angry') { c.beginPath(); c.arc(0, 17, 3.2, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      c.beginPath(); c.arc(0, -5, 20, Math.PI, 0); c.closePath(); c.fillStyle = '#2d4a73'; c.fill(); c.strokeStyle = '#1c3252'; c.stroke();
      rr(c, -22, -13, 44, 9, 4.5); c.fillStyle = '#22395a'; c.fill(); c.strokeStyle = '#16283f'; c.stroke();
      c.beginPath(); c.ellipse(-20, -4, 11, 4.5, -0.1, 0, TAU); c.fillStyle = '#1c3252'; c.fill();
      blush(c, 8.5, 7);
    }
  }

  function drawCustomers(time) {
    // characters
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      const mood = c.state === 'happy' ? 'happy' : c.state === 'angry' ? 'angry' : 'idle';
      let ox = c.x, oy = CHAR_CY, tilt = 0, alpha = c.alpha;
      if (c.state === 'wait' || c.state === 'enter') {
        oy += Math.sin(time * 2.2 + c.bob) * 1.8;
      } else if (c.state === 'happy') {
        oy -= Math.sin(Math.min(1, c.t / 0.45) * Math.PI) * 16;
        alpha = c.alpha * (c.t < 0.6 ? 1 : Math.max(0, 1 - (c.t - 0.6) / 0.25));
      } else if (c.state === 'angry') {
        ox += Math.sin(time * 42 + c.id) * 2.2;
        alpha = c.alpha * Math.max(0, 1 - Math.max(0, c.t - 0.45) / 0.4);
        tilt = -0.05;
      }
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(ox, oy);
      if (tilt) ctx.rotate(tilt);
      drawCustomerBody(c, mood);
      ctx.restore();
    }
    // speech bubbles
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.state === 'enter' || c.state === 'wait') drawBubble(c, time);
    }
  }

  function drawBubble(c, time) {
    const bx = clamp(c.x, 62, W - 62) - BUBBLE_W / 2;
    let by = BUBBLE_TOP;
    const ratio = clamp(c.patience / c.maxPatience, 0, 1);
    const low = ratio < 0.25;
    if (low) by += Math.sin(time * 45) * 1.6;
    const popIn = c.state === 'enter' ? clamp(c.t / 0.25, 0, 1) : 1;
    const s = 0.82 + 0.18 * easeOutBack(popIn);

    ctx.save();
    ctx.translate(bx + BUBBLE_W / 2, by + BUBBLE_H / 2);
    ctx.scale(s, s);
    ctx.translate(-(bx + BUBBLE_W / 2), -(by + BUBBLE_H / 2));

    ctx.fillStyle = 'rgba(6,12,24,.35)';
    rr(ctx, bx + 2, by + 4, BUBBLE_W, BUBBLE_H, 14); ctx.fill();

    const fill = low ? '#ffe9e2' : '#fff5e2';
    const line = low ? '#d9563a' : '#8a562c';
    ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 2.5;
    rr(ctx, bx, by, BUBBLE_W, BUBBLE_H, 14); ctx.fill(); ctx.stroke();

    // tail
    const tcx = clamp(c.x - bx, 20, BUBBLE_W - 20);
    ctx.beginPath();
    ctx.moveTo(bx + tcx - 9, by + BUBBLE_H - 1);
    ctx.lineTo(bx + tcx, by + BUBBLE_H + 11);
    ctx.lineTo(bx + tcx + 9, by + BUBBLE_H - 1);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + tcx - 9, by + BUBBLE_H);
    ctx.lineTo(bx + tcx, by + BUBBLE_H + 11);
    ctx.lineTo(bx + tcx + 9, by + BUBBLE_H);
    ctx.stroke();

    // order icons
    const groups = [];
    if (c.order[0] > 0) groups.push([0, c.order[0]]);
    if (c.order[1] > 0) groups.push([1, c.order[1]]);
    const cy = by + 21;
    ctx.textBaseline = 'middle';
    if (groups.length === 1) {
      drawMiniFish(ctx, bx + BUBBLE_W / 2 - 24, cy, 34, groups[0][0]);
      ctx.fillStyle = '#4a2a14'; ctx.font = font(800, 20); ctx.textAlign = 'left';
      ctx.fillText('×' + groups[0][1], bx + BUBBLE_W / 2 - 2, cy + 1);
    } else {
      const centers = [bx + BUBBLE_W * 0.29, bx + BUBBLE_W * 0.71];
      for (let k = 0; k < 2; k++) {
        const g = groups[k], cx0 = centers[k];
        drawMiniFish(ctx, cx0 - 12, cy, 26, g[0]);
        ctx.fillStyle = '#4a2a14'; ctx.font = font(800, 15); ctx.textAlign = 'left';
        ctx.fillText('×' + g[1], cx0 + 4, cy + 1);
      }
    }
    ctx.textBaseline = 'alphabetic';

    // patience bar
    const pbx = bx + 12, pby = by + 44, pbw = BUBBLE_W - 24, pbh = 7;
    rr(ctx, pbx, pby, pbw, pbh, 3.5); ctx.fillStyle = 'rgba(90, 60, 30, .18)'; ctx.fill();
    if (ratio > 0) {
      rr(ctx, pbx, pby, Math.max(4, pbw * ratio), pbh, 3.5);
      ctx.fillStyle = ratio > 0.5 ? '#5cb85c' : ratio > 0.25 ? '#e8a12e' : '#e2503a';
      if (low) ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 14);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ stall awning + sign
  function valancePath() {
    const r = AWN_R, bot = AWN_BOT, top = AWN_TOP;
    const n = W / (2 * r); // 15 scallops
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(W, top);
    ctx.lineTo(W, bot);
    for (let i = n - 1; i >= 0; i--) {
      const cx = i * 2 * r + r;
      ctx.arc(cx, bot, r, 0, Math.PI, false);
    }
    ctx.closePath();
  }

  function drawAwning(time) {
    ctx.save();
    valancePath();
    ctx.clip();
    for (let i = 0; i < 15; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fff0d6' : '#d9563a';
      ctx.fillRect(i * 32, AWN_TOP, 32, AWN_BOT - AWN_TOP + AWN_R + 2);
    }
    const sh = ctx.createLinearGradient(0, AWN_TOP, 0, AWN_TOP + 18);
    sh.addColorStop(0, 'rgba(40, 15, 5, .38)');
    sh.addColorStop(1, 'rgba(40, 15, 5, 0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, AWN_TOP, W, 18);
    ctx.restore();
    valancePath();
    ctx.strokeStyle = 'rgba(70, 30, 12, .5)'; ctx.lineWidth = 2.5; ctx.stroke();

    // sign board
    rr(ctx, 140, 265, 200, 38, 11);
    ctx.fillStyle = '#6d4222'; ctx.fill();
    ctx.strokeStyle = '#3f2410'; ctx.lineWidth = 2.5; ctx.stroke();
    rr(ctx, 145, 269, 190, 30, 8);
    ctx.strokeStyle = 'rgba(255, 219, 150, .7)'; ctx.lineWidth = 1.5; ctx.stroke();
    drawMiniFish(ctx, 166, 284, 22, 0);
    drawMiniFish(ctx, 314, 284, 22, 1);
    ctx.font = font(900, 21); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe6ad';
    ctx.fillText('호호 붕어빵', 240, 285);
    ctx.textBaseline = 'alphabetic';

    // hanging lanterns
    const feverPulse = G.feverOn ? 0.85 + 0.15 * Math.sin(time * 12) : 0.72 + 0.08 * Math.sin(time * 2.6);
    for (let k = 0; k < 2; k++) {
      const lx = k === 0 ? 86 : 394, ly = 296;
      const gl = ctx.createRadialGradient(lx, ly, 2, lx, ly, 52);
      gl.addColorStop(0, 'rgba(255, 180, 80,' + (0.42 * feverPulse + 0.16).toFixed(3) + ')');
      gl.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(lx, ly, 52, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx, AWN_TOP + 2); ctx.lineTo(lx, ly - 15); ctx.strokeStyle = '#3f2410'; ctx.lineWidth = 2; ctx.stroke();
      const lg = ctx.createRadialGradient(lx - 4, ly - 4, 2, lx, ly, 16);
      lg.addColorStop(0, '#ffe29a'); lg.addColorStop(0.55, '#ffab45'); lg.addColorStop(1, '#ff6a2a');
      ctx.beginPath(); ctx.arc(lx, ly, 15, 0, TAU); ctx.fillStyle = lg; ctx.fill();
      ctx.strokeStyle = 'rgba(120, 45, 10, .55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(lx, ly, 6, 15, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#3f2410';
      rr(ctx, lx - 7, ly - 19, 14, 5, 2); ctx.fill();
      rr(ctx, lx - 6, ly + 14, 12, 5, 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx, ly + 19); ctx.lineTo(lx - 3, ly + 27); ctx.lineTo(lx + 3, ly + 27); ctx.closePath();
      ctx.fillStyle = '#d9563a'; ctx.fill();
    }

    // gentle steam wisps rising from the griddle
    ctx.fillStyle = 'rgba(255, 245, 230, .10)';
    for (let k = 0; k < 5; k++) {
      const sp = (time * 0.22 + k * 0.2) % 1;
      const sx = 60 + k * 90 + Math.sin(time * 0.8 + k) * 14;
      const sy = 330 - sp * 70;
      ctx.beginPath(); ctx.arc(sx, sy, 12 + sp * 14, 0, TAU); ctx.fill();
    }
  }

  // ------------------------------------------------------------------ griddle & molds
  function drawPlateLabel(row, py) {
    const f = FILL_COLORS[row];
    const tr = L(G.lang);
    const label = row === 0 ? tr.fillRed : tr.fillCustard;
    ctx.font = font(800, 12);
    const tw = ctx.measureText(label).width;
    const w = tw + 42, h = 22, x = PLATE_X + 14, y = py - 11;
    rr(ctx, x, y, w, h, 11);
    ctx.fillStyle = f.pill; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = row === 0 ? '#7a2a1a' : '#9c6c16'; ctx.stroke();
    drawMiniFish(ctx, x + 15, y + h / 2, 18, row);
    ctx.fillStyle = f.pillText; ctx.font = font(800, 12); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 27, y + h / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  function drawMoldBar(R, t, gz) {
    const bx = R.x + 12, by = R.y + R.h - 15, bw = R.w - 24, bh = 8;
    rr(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
    rr(ctx, bx, by, bw, bh, 4); ctx.fillStyle = '#0b0f15'; ctx.fill();
    const inZone = t >= gz.g0 && t <= gz.g1;
    if (t <= gz.g1 + 0.02) {
      const zx = bx + bw * gz.g0, zw = bw * (gz.g1 - gz.g0);
      rr(ctx, zx, by, zw, bh, 3.5);
      ctx.fillStyle = inZone ? '#ffe07a' : 'rgba(255, 207, 77, .85)';
      ctx.fill();
    }
    const p = clamp(t, 0, 1);
    if (p > 0) {
      rr(ctx, bx, by, Math.max(4, bw * p), bh, 4);
      ctx.fillStyle = inZone ? '#ffb03a' : 'rgba(255, 170, 90, .55)';
      ctx.fill();
    }
    const kx = bx + bw * clamp(t, 0, 1.06);
    ctx.beginPath(); ctx.arc(kx, by + bh / 2, inZone ? 6 : 5, 0, TAU);
    ctx.fillStyle = inZone ? '#fff6cf' : '#ffe2b0'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = inZone ? '#ff8a1e' : '#7a4a1e'; ctx.stroke();
  }

  function drawMold(i, time, gz) {
    const R = moldRect(i);
    const m = molds[i];
    const fill = moldFill(i);
    const F = FILL_COLORS[fill];
    const cx = R.x + R.w / 2;
    const cy = R.y + R.h * 0.42;
    const Lf = R.w - 26;
    const Tf = 48;
    const tr = L(G.lang);

    ctx.save();
    if (m.shake > 0) ctx.translate(Math.sin(time * 70) * 3 * m.shake, 0);

    rr(ctx, R.x, R.y, R.w, R.h, 12);
    ctx.fillStyle = '#12161c'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.stroke();

    if (m.state === 'empty') {
      fishPath(ctx, cx, cy, Lf, Tf);
      ctx.fillStyle = '#0c0f14'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - Lf * 0.15, cy - Tf * 0.18, Lf * 0.22, Tf * 0.1, -0.15, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fill();
      // first-run onboarding hint
      if (G.state === 'playing' && G.day === 1 && G.served === 0) {
        const hy = Math.sin(time * 5 + i * 0.9);
        if (hy > -0.2) {
          ctx.fillStyle = 'rgba(255, 220, 150,' + (0.55 + 0.3 * hy).toFixed(2) + ')';
          ctx.font = font(800, 13); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(tr.tapHint, cx, cy + 1);
          ctx.textBaseline = 'alphabetic';
        }
      }

    } else if (m.state === 'baking') {
      const k = clamp(m.t, 0, 1);
      const inZone = m.t >= gz.g0;
      let col;
      if (k < 0.62) col = mixHex('#f8ecd4', '#e7a64c', clamp(k / 0.62, 0, 1));
      else col = mixHex('#e7a64c', '#c9762c', clamp((k - 0.62) / 0.38, 0, 1));

      if (inZone) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 16);
        ctx.save();
        ctx.shadowColor = 'rgba(255, 210, 90,' + (0.65 + 0.35 * pulse).toFixed(2) + ')';
        ctx.shadowBlur = 16 + 8 * pulse;
        fishPath(ctx, cx, cy, Lf, Tf);
        ctx.fillStyle = col; ctx.fill();
        ctx.restore();
        fishPath(ctx, cx, cy, Lf, Tf);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 232, 140,' + (0.65 + 0.35 * pulse).toFixed(2) + ')';
        ctx.stroke();
      } else {
        fishPath(ctx, cx, cy, Lf, Tf);
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(110, 62, 22, .7)'; ctx.stroke();
      }

      // sizzle bubbles
      if (k > 0.25) {
        ctx.fillStyle = 'rgba(255, 245, 220, .5)';
        for (let b = 0; b < 3; b++) {
          const bp = (time * 1.6 + b * 0.7 + i * 0.31) % 1;
          const bx = cx - Lf * 0.22 + b * Lf * 0.2;
          const by = cy + Tf * 0.16 - bp * 6;
          ctx.beginPath(); ctx.arc(bx, by, 1.6 + b * 0.4, 0, TAU); ctx.fill();
        }
      }

      // eye & gill
      if (k > 0.32) {
        const ex = cx - Lf * 0.3, ey = cy - Tf * 0.08;
        if (inZone) {
          ctx.strokeStyle = '#4a2a12'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(ex, ey + 2, 3.4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        } else {
          ctx.fillStyle = '#4a2a12';
          ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(90, 50, 20, .6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx - Lf * 0.18, cy, Tf * 0.26, Math.PI * 0.65, Math.PI * 1.35); ctx.stroke();
      }

      // flip prompt
      if (inZone) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 16);
        const label = tr.flipNow;
        ctx.font = font(900, 13.5);
        const tw = ctx.measureText(label).width + 18;
        const lx = cx - tw / 2, ly = R.y + 4;
        rr(ctx, lx, ly, tw, 18, 9);
        ctx.fillStyle = 'rgba(255, 205, 70,' + (0.85 + 0.15 * pulse).toFixed(2) + ')'; ctx.fill();
        ctx.strokeStyle = '#8a5410'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#402404'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, ly + 9.6);
        ctx.textBaseline = 'alphabetic';
      }

      drawMoldBar(R, m.t, gz);

    } else if (m.state === 'burnt') {
      fishPath(ctx, cx, cy, Lf, Tf);
      ctx.fillStyle = '#3b2c24'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#1c130e'; ctx.stroke();
      const ex = cx - Lf * 0.3, ey = cy - Tf * 0.08;
      ctx.strokeStyle = '#d9c9b8'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 3, ey - 3); ctx.lineTo(ex + 3, ey + 3);
      ctx.moveTo(ex + 3, ey - 3); ctx.lineTo(ex - 3, ey + 3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 130, 50, .8)';
      ctx.beginPath(); ctx.arc(cx + Lf * 0.1, cy + 2, 1.8, 0, TAU); ctx.fill();
      drawMoldBar(R, 1.06, gz);
    }

    // keyboard number badge
    if (m.state === 'empty' || m.state === 'baking') {
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      rr(ctx, R.x + 6, R.y + 5, 15, 15, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,215,.75)'; ctx.font = font(800, 10);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), R.x + 13.5, R.y + 13.5);
      ctx.textBaseline = 'alphabetic';
    }

    // pop ring
    if (m.pop > 0) {
      const p = 1 - m.pop;
      ctx.strokeStyle = 'rgba(255, 225, 130,' + (0.8 * m.pop).toFixed(2) + ')';
      ctx.lineWidth = 4 * m.pop + 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20 + 46 * p, 12 + 30 * p, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGriddle(time) {
    const gz = goldenZone();
    for (let row = 0; row < 2; row++) {
      const py = plateY(row);
      const pg = ctx.createLinearGradient(0, py, 0, py + PLATE_H);
      pg.addColorStop(0, '#333b48'); pg.addColorStop(0.12, '#272d37'); pg.addColorStop(1, '#1c2129');
      rr(ctx, PLATE_X, py, PLATE_W, PLATE_H, 18);
      ctx.fillStyle = pg; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c0f14'; ctx.stroke();
      if (G.feverOn) {
        rr(ctx, PLATE_X, py, PLATE_W, PLATE_H, 18);
        ctx.strokeStyle = 'rgba(255, 150, 60,' + (0.5 + 0.28 * Math.sin(time * 10)).toFixed(2) + ')';
        ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(PLATE_X + 18, py + 4.5); ctx.lineTo(PLATE_X + PLATE_W - 18, py + 4.5); ctx.stroke();
      ctx.fillStyle = '#4a5362';
      const rivets = [[PLATE_X + PLATE_W - 10, py + 12], [PLATE_X + 10, py + PLATE_H - 12], [PLATE_X + PLATE_W - 10, py + PLATE_H - 12]];
      for (let r = 0; r < rivets.length; r++) { ctx.beginPath(); ctx.arc(rivets[r][0], rivets[r][1], 2.4, 0, TAU); ctx.fill(); }
      drawPlateLabel(row, py);
      for (let col = 0; col < 3; col++) drawMold(row * 3 + col, time, gz);
    }
  }

  // ------------------------------------------------------------------ serving tray
  function drawTray(time) {
    const g = ctx.createLinearGradient(0, TRAY_Y, 0, TRAY_Y + TRAY_H);
    g.addColorStop(0, '#94623a'); g.addColorStop(1, '#6a4222');
    rr(ctx, TRAY_X, TRAY_Y, TRAY_W, TRAY_H, 16);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#452711'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 170, .22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(TRAY_X + 16, TRAY_Y + 4); ctx.lineTo(TRAY_X + TRAY_W - 16, TRAY_Y + 4); ctx.stroke();

    const tr = L(G.lang);
    for (let f = 0; f < 2; f++) {
      const x0 = f === 0 ? 24 : 246, y0 = 630;
      rr(ctx, x0, y0, 210, 68, 10);
      ctx.fillStyle = '#54341a'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#3a2311'; ctx.stroke();
      const ig = ctx.createLinearGradient(0, y0, 0, y0 + 68);
      ig.addColorStop(0, 'rgba(0,0,0,.25)'); ig.addColorStop(0.35, 'rgba(0,0,0,0)');
      rr(ctx, x0, y0, 210, 68, 10); ctx.fillStyle = ig; ctx.fill();

      drawMiniFish(ctx, x0 + 44, y0 + 36, 46, f);
      ctx.fillStyle = 'rgba(255, 226, 180, .85)';
      ctx.font = font(700, 12); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(f === 0 ? tr.fillRed : tr.fillCustard, x0 + 84, y0 + 25);

      const pop = trayPop[f];
      ctx.save();
      ctx.translate(x0 + 84, y0 + 51);
      ctx.scale(1 + 0.25 * pop, 1 + 0.25 * pop);
      ctx.fillStyle = '#fff1d2'; ctx.font = font(900, 26); ctx.textBaseline = 'middle';
      ctx.fillText('×' + tray[f], 0, 0);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    }
    // centre knob
    ctx.beginPath(); ctx.arc(240, 664, 5, 0, TAU);
    ctx.fillStyle = '#a37143'; ctx.fill();
    ctx.strokeStyle = '#452711'; ctx.lineWidth = 2; ctx.stroke();
  }

  // ------------------------------------------------------------------ fever wash
  function drawFeverWash(time) {
    if (!G.feverOn) return;
    const g = ctx.createRadialGradient(240, 470, 60, 240, 470, 470);
    g.addColorStop(0, 'rgba(255, 140, 50, .17)');
    g.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // rising embers
    for (let k = 0; k < 18; k++) {
      const p = (time * 0.55 + k * 0.137) % 1;
      const x = 30 + ((k * 97) % 420) + Math.sin(time * 3 + k * 1.7) * 12;
      const y = 612 - p * 560;
      const a = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = 'rgba(255,' + (150 + (k % 3) * 25) + ',70,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x, y, 2 + (k % 3) * 0.8, 0, TAU); ctx.fill();
    }
  }

  // ------------------------------------------------------------------ fx rendering
  function drawFx() {
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const rad = lerp(r.r0, r.r1, easeOutCubic(r.t));
      ctx.strokeStyle = rgba(r.color, (1 - r.t) * 0.85);
      ctx.lineWidth = 4 * (1 - r.t) + 1;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.62, 0, 0, TAU); ctx.stroke();
    }
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      const k = easeOutCubic(f.t);
      const x = lerp(f.x0, f.x1, k);
      const y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 70;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.25 + k * 0.5);
      drawMiniFish(ctx, 0, 0, 40, f.fill);
      ctx.restore();
      ctx.fillStyle = rgba(FILL_COLORS[f.fill].light, 0.5 * (1 - f.t));
      ctx.beginPath(); ctx.arc(x + 8, y + 10 * Math.sin(k * 6), 2.2, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      if (p.kind === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        drawStar(ctx, 0, 0, p.size, p.size * 0.45, 5);
        ctx.fillStyle = rgba(p.color, a); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'puff' || p.kind === 'smoke') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, TAU);
        ctx.fillStyle = rgba(p.color, a * 0.55); ctx.fill();
      } else if (p.kind === 'heart') {
        drawHeart(ctx, p.x, p.y, p.size * (0.7 + 0.3 * a), rgba(p.color, a), null);
      } else if (p.kind === 'confetti') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = rgba(p.color, Math.min(1, a * 2));
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }
    }
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i];
      if (f.t < 0) continue;
      const k = clamp(f.t / f.dur, 0, 1);
      const y = f.y - 34 * easeOutCubic(k);
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const s = k < 0.12 ? 0.6 + 0.4 * (k / 0.12) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, y); ctx.scale(s, s);
      ctx.font = font(800, f.size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, f.size * 0.24); ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(30, 16, 8, .75)'; ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ snow
  const SNOW = [];
  for (let i = 0; i < 56; i++) {
    SNOW.push({
      x: Math.random() * W, y: Math.random() * H, r: 0.9 + Math.random() * 2.1,
      vy: 18 + Math.random() * 34, ph: Math.random() * TAU, sw: 8 + Math.random() * 16,
      a: 0.35 + Math.random() * 0.5
    });
  }
  function updateSnow(dt) {
    for (let i = 0; i < SNOW.length; i++) {
      const s = SNOW[i];
      s.y += s.vy * dt;
      if (s.y > H + 6) { s.y = -6; s.x = Math.random() * W; }
    }
  }
  function drawSnow(time) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < SNOW.length; i++) {
      const s = SNOW[i];
      const x = s.x + Math.sin(time * 0.9 + s.ph) * s.sw;
      ctx.globalAlpha = s.a;
      ctx.beginPath(); ctx.arc(x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ HUD + banners
  function drawHud(time) {
    const tr = L(G.lang);
    const g = ctx.createLinearGradient(0, 0, 0, HUD_H);
    g.addColorStop(0, 'rgba(8, 15, 30, .96)');
    g.addColorStop(1, 'rgba(10, 19, 36, .82)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = 'rgba(255, 196, 120, .28)'; ctx.fillRect(0, HUD_H - 1.5, W, 1.5);

    // left: sales
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffcf8f'; ctx.font = font(700, 11);
    ctx.fillText(tr.hudScore, 14, 18);
    ctx.save();
    ctx.translate(14, 44);
    const sp = G.scorePop;
    ctx.scale(1 + 0.08 * sp, 1 + 0.08 * sp);
    ctx.fillStyle = '#fff3dc'; ctx.font = font(900, 23);
    ctx.fillText(money(G.score), 0, 0);
    ctx.restore();

    // centre: day pill + hearts
    const dayTxt = tr.hudDay.replace('{n}', G.day);
    ctx.font = font(800, 12);
    const dw = Math.max(64, ctx.measureText(dayTxt).width + 26);
    rr(ctx, 240 - dw / 2, 6, dw, 21, 10.5);
    ctx.fillStyle = 'rgba(255, 170, 80, .18)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 110, .55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd89a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(dayTxt, 240, 17);
    for (let i = 0; i < MAX_HEARTS; i++) {
      const hx = 240 + (i - (MAX_HEARTS - 1) / 2) * 21;
      const filled = i < G.hearts;
      const pulse = filled && G.heartPop > 0 ? 1 + 0.35 * Math.sin(G.heartPop * Math.PI) : 1;
      drawHeart(ctx, hx, 40, 8.5 * pulse,
        filled ? '#ff6a7a' : 'rgba(255,255,255,.10)',
        filled ? '#ffd0d6' : 'rgba(255,255,255,.28)');
    }

    // right block (ends at x=386 to keep clear of the DOM buttons)
    const RX = 386;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#d8c3a8'; ctx.font = font(700, 12);
    ctx.fillText(tr.hudBest + ' ' + money(G.best), RX, 18);

    // fever gauge
    const fOn = G.feverOn;
    ctx.fillStyle = fOn ? '#ffd35c' : '#ffcf8f'; ctx.font = font(800, 11); ctx.textAlign = 'right';
    ctx.fillText(tr.hudFever, RX - 74, 38);
    const bx = RX - 68, by = 29, bw = 68, bh = 11;
    rr(ctx, bx, by, bw, bh, 5.5); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
    if (G.fever > 0) {
      const fw = Math.max(3, bw * clamp(G.fever / 100, 0, 1));
      rr(ctx, bx, by, Math.min(bw, fw), bh, 5.5);
      const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      fg.addColorStop(0, '#ffd35c'); fg.addColorStop(1, '#ff5a2a');
      ctx.fillStyle = fg;
      if (fOn) { ctx.save(); ctx.shadowColor = '#ffb03a'; ctx.shadowBlur = 10; ctx.fill(); ctx.restore(); }
      else ctx.fill();
    }
    ctx.strokeStyle = fOn ? '#ffe9a8' : 'rgba(255,200,130,.35)'; ctx.lineWidth = 1.5;
    rr(ctx, bx, by, bw, bh, 5.5); ctx.stroke();

    // combo
    if (G.combo >= 2) {
      const cp = G.comboPop;
      ctx.save();
      ctx.translate(RX, 57);
      ctx.scale(1 + 0.22 * cp, 1 + 0.22 * cp);
      ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.font = font(900, 13);
      ctx.fillStyle = '#ffd35c';
      ctx.fillText(tr.hudCombo.replace('{n}', G.combo), 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  function drawBanners() {
    const tr = L(G.lang);
    if (G.feverOn && G.feverBanner > 0) {
      // fever banner takes priority over the day banner
      const k = 1 - G.feverBanner / 1.7;
      const a = G.feverBanner > 0.35 ? 1 : clamp(G.feverBanner / 0.35, 0, 1);
      const s = k < 0.15 ? 0.6 + 0.4 * easeOutBack(k / 0.15) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(240, 176); ctx.scale(s, s);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = font(900, 44);
      ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(90, 30, 10, .9)';
      ctx.strokeText(tr.feverBig, 0, 0);
      const fg = ctx.createLinearGradient(0, -26, 0, 26);
      fg.addColorStop(0, '#fff7c2'); fg.addColorStop(0.5, '#ffd35c'); fg.addColorStop(1, '#ff6a2a');
      ctx.fillStyle = fg; ctx.fillText(tr.feverBig, 0, 0);
      ctx.font = font(800, 15); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(60, 25, 10, .85)';
      ctx.strokeText(tr.feverSub, 0, 32); ctx.fillStyle = '#ffe9b8'; ctx.fillText(tr.feverSub, 0, 32);
      ctx.restore();
    } else if (G.dayBanner > 0) {
      const k = 1 - G.dayBanner / 1.7;
      const a = G.dayBanner > 0.3 ? 1 : clamp(G.dayBanner / 0.3, 0, 1);
      const s = k < 0.12 ? 0.6 + 0.4 * easeOutBack(k / 0.12) : 1;
      const txt = tr.dayUp.replace('{n}', G.day);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(240, 204); ctx.scale(s, s);
      ctx.font = font(900, 25);
      const tw = ctx.measureText(txt).width;
      rr(ctx, -tw / 2 - 26, -28, tw + 52, G.dayHeal ? 68 : 56, 16);
      ctx.fillStyle = 'rgba(28, 17, 8, .88)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255, 205, 110, .85)'; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe2a6'; ctx.fillText(txt, 0, -4);
      if (G.dayHeal) { ctx.font = font(800, 13.5); ctx.fillStyle = '#ffb0a0'; ctx.fillText(tr.dayHeal, 0, 20); }
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  // ------------------------------------------------------------------ render
  function render(time) {
    const cw = canvas.width, ch = canvas.height;
    if (!cw || !ch) return;
    ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    if (G.shake > 0) {
      const amp = 5 * G.shake;
      ctx.translate(Math.sin(time * 90) * amp, Math.cos(time * 80) * amp * 0.7);
    }
    drawSky();
    drawTown(time);
    drawGarland(time);
    drawCustomers(time);
    drawAwning(time);
    drawGriddle(time);
    drawTray(time);
    drawFeverWash(time);
    drawFx();
    drawSnow(time);
    ctx.restore();

    drawHud(time);
    drawBanners();
  }

  // ------------------------------------------------------------------ layout
  let layoutW = 0, layoutH = 0, layoutDpr = 0;
  function layout() {
    const rect = stage.getBoundingClientRect();
    if (rect.width > 0) {
      stage.style.fontSize = (rect.width / W * 16) + 'px';
    }
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    const changed = cw !== canvas.width || ch !== canvas.height;
    if (changed) { canvas.width = cw; canvas.height = ch; }
    if (changed || rect.width !== layoutW || rect.height !== layoutH || dpr !== layoutDpr) {
      layoutW = rect.width; layoutH = rect.height; layoutDpr = dpr;
      render(performance.now() / 1000);
    }
  }

  // ------------------------------------------------------------------ input
  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * W,
      y: (e.clientY - r.top) / r.height * H
    };
  }
  function onPointerDown(e) {
    if (G.state !== 'playing') return;
    e.preventDefault();
    const p = canvasPos(e);
    const i = moldAt(p.x, p.y);
    if (i >= 0) tapMold(i);
  }
  function onKeyDown(e) {
    const k = e.key;
    if (G.state === 'start') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) uiStart(); }
      else if (k === 'm' || k === 'M') toggleMute();
      return;
    }
    if (G.state === 'over') {
      if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); uiRetry(); }
      return;
    }
    if (G.state === 'paused') {
      if (k === 'p' || k === 'P' || k === 'Escape' || k === 'Enter') { e.preventDefault(); resumeGame(); }
      else if (k === 'm' || k === 'M') toggleMute();
      return;
    }
    if (G.state === 'playing') {
      if (k >= '1' && k <= '6') { e.preventDefault(); if (!e.repeat) tapMold(parseInt(k, 10) - 1); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); pauseGame(); }
      else if (k === 'm' || k === 'M') { e.preventDefault(); toggleMute(); }
    }
  }

  function bindEvents() {
    btnPlay.addEventListener('click', uiStart);
    btnRetry.addEventListener('click', uiRetry);
    btnResume.addEventListener('click', function () { audio.click(); resumeGame(); });
    btnRestartPause.addEventListener('click', function () { audio.click(); startGame(); });
    btnPause.addEventListener('click', function () {
      if (G.state === 'playing') pauseGame();
      else if (G.state === 'paused') resumeGame();
    });
    btnMute.addEventListener('click', function () { toggleMute(); audio.click(); });
    btnLang.addEventListener('click', function () { toggleLang(); audio.click(); });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('keydown', onKeyDown);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.state === 'playing') pauseGame();
    });
    window.addEventListener('resize', layout);
    if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(stage);

    // unlock Web Audio on the very first gesture anywhere
    const unlock = function () {
      audio.init(); audio.resume(); audio.startMusic();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  // ------------------------------------------------------------------ main loop
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    updateSnow(dt);
    if (G.state === 'playing') update(dt);
    else if (G.state === 'over') updateFx(dt);
    render(now / 1000);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ debug / test API
  const api = {
    version: '1.0.0',
    get state() { return G.state; },
    get score() { return G.score; },
    get best() { return G.best; },
    get day() { return G.day; },
    get hearts() { return G.hearts; },
    get served() { return G.served; },
    get combo() { return G.combo; },
    get maxCombo() { return G.maxCombo; },
    get fever() { return G.fever; },
    get feverOn() { return G.feverOn; },
    get tray() { return tray.slice(); },
    get muted() { return G.muted; },
    get lang() { return G.lang; },
    get plays() { return G.plays; },
    get newBest() { return G.newBest; },
    get audioState() { return audio.ctx ? audio.ctx.state : 'none'; },
    get musicOn() { return audio.musicOn; },
    get activeCustomers() { return countActive(); },
    get bakeTime() { return bakeTime(); },
    get golden() { return goldenZone(); },
    start: uiStart,
    retry: uiRetry,
    pause: pauseGame,
    resume: resumeGame,
    endGame: endGame,
    debugGameOver: function () { G.hearts = 0; endGame(); },
    tapMold: tapMold,
    tapAt: function (x, y) { const i = moldAt(x, y); if (i >= 0) tapMold(i); return i; },
    moldList: function () {
      return molds.map(function (m, i) {
        return { i: i, state: m.state, t: Math.round(m.t * 1000) / 1000, filling: moldFill(i) };
      });
    },
    customers: function () {
      return customers.map(function (c) {
        return { id: c.id, state: c.state, slot: c.slot, type: CTYPES[c.type].id, order: c.order.slice(), patience: Math.round(c.patience * 100) / 100, maxPatience: c.maxPatience };
      });
    },
    addCustomer: function (order, patience, type) { return spawnCustomer(order, patience, type) ? true : false; },
    setDay: function (n) { G.day = clamp(Math.round(n) || 1, 1, 99); G.dayBanner = 0; return G.day; },
    setTray: function (red, custard) { tray[0] = clamp(red | 0, 0, TRAY_MAX); tray[1] = clamp(custard | 0, 0, TRAY_MAX); return tray.slice(); },
    setSpawn: function (on) { G.autoSpawn = !!on; return G.autoSpawn; },
    setMold: function (i, t) {
      const m = molds[i];
      if (!m) return false;
      if (t == null) { m.state = 'empty'; m.t = 0; } else { m.state = 'baking'; m.t = t; }
      m.shake = 0;
      return true;
    },
    clearFx: function () { particles.length = 0; floaters.length = 0; flies.length = 0; rings.length = 0; },
    simulate: function (seconds) {
      const step = 1 / 60;
      let left = Math.max(0, seconds == null ? 0.1 : seconds);
      while (left > 0.00001 && G.state === 'playing') {
        const d = Math.min(step, left);
        update(d);
        updateSnow(d);
        left -= d;
      }
      render(performance.now() / 1000);
      return G.state;
    },
    render: function () { render(performance.now() / 1000); },
    moldRect: moldRect,
    moldAt: moldAt,
    constants: {
      W: W, H: H, HUD_H: HUD_H,
      PLATE_X: PLATE_X, PLATE_W: PLATE_W, GRID_TOP: GRID_TOP, PLATE_H: PLATE_H, PLATE_GAP: PLATE_GAP,
      BUBBLE_TOP: BUBBLE_TOP, BUBBLE_W: BUBBLE_W, BUBBLE_H: BUBBLE_H,
      TRAY_Y: TRAY_Y, MAX_HEARTS: MAX_HEARTS
    },
    ranks: RANKS
  };
  window.__HOHO__ = api;

  // ------------------------------------------------------------------ boot
  function init() {
    G.best = store.get(BEST_KEY, 0) || 0;
    G.muted = !!store.get(MUTE_KEY, false);
    G.lang = store.get(LANG_KEY, 'ko') === 'en' ? 'en' : 'ko';
    G.plays = store.get(PLAYS_KEY, 0) || 0;
    audio.setMuted(G.muted);
    btnMute.setAttribute('aria-pressed', G.muted ? 'true' : 'false');
    resetBoard();
    bindEvents();
    applyLang();
    refreshStartBest();
    showScreen('start');
    layout();
    last = performance.now();
    requestAnimationFrame(frame);
  }

  init();
})();
