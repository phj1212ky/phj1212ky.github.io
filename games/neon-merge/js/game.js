/* NEON MERGE — game logic, physics, rendering, input.
   Pure vanilla JavaScript + Canvas 2D. No frameworks, no external assets. */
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
  function formatNum(n) { return Math.round(n).toLocaleString('en-US'); }

  const FONT_STACK = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Liberation Sans', 'Helvetica Neue', Arial, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans CJK KR', 'Malgun Gothic', sans-serif";
  function font(weight, px) { return weight + ' ' + px + 'px ' + FONT_STACK; }

  // ------------------------------------------------------------------ config
  const W = 480;                 // logical world width (constant)
  let H = 720;                   // logical world height (set by layout)
  const WALL_L = 34;             // jar inner left
  const WALL_R = W - 34;         // jar inner right
  const FLOOR_M = 26;            // floor offset from bottom of world
  const JAR_TOP = 124;           // jar mouth
  const DANGER_Y = 240;          // overflow line
  const DROP_Y = 168;            // held orb center y
  const GRAVITY = 1900;
  const MAX_V = 1500;
  const FIXED_DT = 1 / 120;
  const MAX_STEPS = 6;
  const DROP_COOLDOWN = 0.42;
  const DANGER_LIMIT = 2.0;      // seconds above the line before game over
  const POP_T = 0.28;
  const MIN_H = 620, MAX_H = 860;

  const BEST_KEY = 'neonmerge.best';
  const MUTE_KEY = 'neonmerge.muted';
  const LANG_KEY = 'neonmerge.lang';
  const PLAYS_KEY = 'neonmerge.plays';

  const TIERS = [
    { name: 'SPARK',       r: 13,  c1: '#c4fdff', c2: '#1fc9ee', glow: '#3fe6ff' },
    { name: 'GLOW',        r: 19,  c1: '#ccffe2', c2: '#1fd67c', glow: '#3dffa0' },
    { name: 'PULSE',       r: 26,  c1: '#fff7b8', c2: '#f0b800', glow: '#ffe14d' },
    { name: 'FLARE',       r: 34,  c1: '#ffdcb8', c2: '#ff6a10', glow: '#ff9a3d' },
    { name: 'BLOOM',       r: 44,  c1: '#ffcdf5', c2: '#ff2ec0', glow: '#ff5fd2' },
    { name: 'NOVA',        r: 56,  c1: '#dcd2ff', c2: '#6b3cff', glow: '#9d7bff' },
    { name: 'PRISM',       r: 70,  c1: '#c6deff', c2: '#1462ff', glow: '#3d8bff' },
    { name: 'QUASAR',      r: 86,  c1: '#ffc7cf', c2: '#ff1e48', glow: '#ff4d5e' },
    { name: 'PULSAR',      r: 104, c1: '#e9ffbf', c2: '#6ef50f', glow: '#b6ff4d' },
    { name: 'SINGULARITY', r: 124, c1: '#ffcbfb', c2: '#dc14cf', glow: '#ff3df0' },
    { name: 'CORE',        r: 146, c1: '#fffbe3', c2: '#ffa600', glow: '#ffe45c' }
  ];
  const MAX_TIER = TIERS.length - 1;
  const SPAWN_W = [34, 29, 20, 12, 5];                      // tier 0..4 weights
  const MERGE_SCORE = [2, 6, 12, 20, 30, 42, 56, 72, 90, 110]; // tier t -> t+1
  const CORE_BONUS = 500;

  // ------------------------------------------------------------------ i18n
  const I18N = {
    en: {
      title: 'NEON MERGE — Drop. Fuse. Glow.',
      tagline: 'Drop the orbs. Fuse the light.',
      how1t: 'Move', how1d: 'Mouse or drag',
      how2t: 'Drop', how2d: 'Click, tap or Space',
      how3t: 'Merge', how3d: 'Same orbs fuse & score',
      best: 'BEST', score: 'SCORE', play: 'PLAY', next: 'NEXT',
      keysHint: 'Enter / Space start · P pause · M mute',
      paused: 'PAUSED', resume: 'RESUME', restart: 'RESTART',
      gameOver: 'GAME OVER', newBest: 'NEW RECORD!', playAgain: 'PLAY AGAIN',
      retryHint: 'Enter / Space to retry',
      supportBtn: 'Buy me a coffee',
      supportNote: 'NEON MERGE is free to play. If you had fun, buy me a coffee.',
      combo: 'COMBO', danger: 'DANGER',
      overNote: 'Biggest orb: {tier}',
      overNoteCombo: 'Tip: merge quickly to chain combos up to ×5.',
      overNoteZero: 'Drop orbs — identical orbs merge and level up.',
      coreBurst: 'CORE BURST!',
      langBtn: '한국어',
      moaTools: 'Free calculators on MoaTool →',
      moaCustoms: 'Customs tax', moaFee: 'Market fees', moaVat: 'VAT 10%', moaLoan: 'Loan interest',
      moaPercent: 'Percent', moaChar: 'Char count', moaImage: 'Image resize',
      moaMore: 'More free calculators → MoaTool',
      pauseLabel: 'Pause', resumeLabel: 'Resume', muteLabel: 'Mute sound', unmuteLabel: 'Unmute sound'
    },
    ko: {
      title: 'NEON MERGE — 떨어뜨리고, 합치고, 빛나게',
      tagline: '빛을 떨어뜨리고, 같은 빛끼리 합치세요.',
      how1t: '이동', how1d: '마우스 · 드래그',
      how2t: '놓기', how2d: '클릭 · 탭 · 스페이스',
      how3t: '합치기', how3d: '같은 오브끼리 합체!',
      best: '최고', score: '점수', play: '시작', next: '다음',
      keysHint: 'Enter/Space 시작 · P 일시정지 · M 음소거',
      paused: '일시정지', resume: '계속하기', restart: '다시 시작',
      gameOver: '게임 오버', newBest: '신기록!', playAgain: '다시 하기',
      retryHint: 'Enter / Space로 재시작',
      supportBtn: '커피 한 잔 후원하기',
      supportNote: '무료로 만든 게임이에요. 재미있었다면 커피 한 잔으로 응원해 주세요.',
      combo: '콤보', danger: '위험',
      overNote: '최대 오브: {tier}',
      overNoteCombo: '팁: 빨리 합칠수록 콤보가 쌓여 최대 ×5까지!',
      overNoteZero: '오브를 떨어뜨려 같은 것끼리 합치세요.',
      coreBurst: '코어 버스트!',
      langBtn: 'EN',
      moaTools: '무료 계산 도구 모아툴 →',
      moaCustoms: '관부가세', moaFee: '판매 수수료', moaVat: '부가세', moaLoan: '대출 이자',
      moaPercent: '퍼센트', moaChar: '글자수', moaImage: '이미지 변환',
      moaMore: '무료 계산 도구 더 보기 → 모아툴',
      pauseLabel: '일시정지', resumeLabel: '계속하기', muteLabel: '소리 끄기', unmuteLabel: '소리 켜기'
    }
  };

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
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const newBestEl = document.getElementById('new-best');
  const overNoteEl = document.getElementById('over-note');

  // ------------------------------------------------------------------ support link (config-gated)
  // window.NEON_SUPPORT_CONFIG.url 이 있을 때만 게임 오버 화면에 후원 버튼을 표시합니다.
  // 게임 포털(CrazyGames·Poki 등) iframe 안에서는 포털 규정상 외부 링크가 금지되므로 자동으로 숨깁니다.
  const overSupportEl = document.getElementById('over-support');
  const overSupportLinkEl = document.getElementById('over-support-link');
  const SUPPORT_URL = (function () {
    try {
      const cfg = window.NEON_SUPPORT_CONFIG || {};
      if (cfg.portal === true) return '';
      if (window.top !== window.self) return '';
      if (/(?:^|[?&])(?:portal|embed)=1(?:&|$)/.test(window.location.search || '')) return '';
      return (typeof cfg.url === 'string' && /^https?:\/\//.test(cfg.url)) ? cfg.url : '';
    } catch (e) { return ''; }
  })();

  function applySupportConfig() {
    if (!overSupportEl) return;
    if (!SUPPORT_URL) { overSupportEl.classList.add('hidden'); return; }
    if (overSupportLinkEl) overSupportLinkEl.setAttribute('href', SUPPORT_URL);
    overSupportEl.classList.remove('hidden');
  }

  // ------------------------------------------------------------------ state
  const audio = new window.NeonAudio();

  const G = {
    state: 'start',           // start | playing | paused | gameover
    score: 0, best: 0, bestAtStart: 0, newBestFlag: false,
    combo: 0, comboT: 0, dangerT: 0, dangerGrace: 0,
    maxTier: 0, drops: 0, plays: 0,
    heldTier: null, nextTier: 0, cooldown: 0,
    aimX: W / 2, touchId: null, touchAiming: false,
    shake: 0, flash: 0, visT: 0, simT: 0, overT: 0,
    muted: false, lang: 'en',
    screen: 'start'
  };

  let floorY = H - FLOOR_M;
  let balls = [];
  let pendingAdd = [];
  let particles = [];
  let rings = [];
  let texts = [];
  let decor = [];
  let stars = [];
  let sprites = [];
  let bgGrad = null;
  const keys = { left: false, right: false };

  let view = { scale: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0 };
  let last = 0, acc = 0;

  // ------------------------------------------------------------------ language
  function L(key) {
    const dict = I18N[G.lang] || I18N.en;
    return dict[key] != null ? dict[key] : (I18N.en[key] != null ? I18N.en[key] : key);
  }

  function applyLang() {
    document.documentElement.lang = G.lang;
    document.title = L('title');
    const nodes = document.querySelectorAll('[data-i18n]');
    for (let i = 0; i < nodes.length; i++) {
      const key = nodes[i].getAttribute('data-i18n');
      const val = L(key);
      if (val != null) nodes[i].textContent = val;
    }
    btnLang.textContent = L('langBtn');
    startBestEl.textContent = formatNum(G.best);
    if (G.state === 'gameover') refreshOverTexts();
    syncButtons();
  }

  function toggleLang() {
    G.lang = G.lang === 'en' ? 'ko' : 'en';
    store.set(LANG_KEY, G.lang);
    applyLang();
  }

  // ------------------------------------------------------------------ UI helpers
  function showScreen(name) {
    startScreenEl.classList.toggle('hidden', name !== 'start');
    pauseScreenEl.classList.toggle('hidden', name !== 'pause');
    overScreenEl.classList.toggle('hidden', name !== 'over');
    G.screen = name;
    syncButtons();
  }

  function syncButtons() {
    stage.dataset.state = G.state;
    const playable = G.state === 'playing' || G.state === 'paused';
    btnPause.hidden = !playable;
    btnPause.classList.toggle('is-paused', G.state === 'paused');
    btnPause.setAttribute('aria-label', G.state === 'paused' ? L('resumeLabel') : L('pauseLabel'));
    btnPause.title = G.state === 'paused' ? L('resumeLabel') : L('pauseLabel');
    btnMute.setAttribute('aria-pressed', G.muted ? 'true' : 'false');
    btnMute.setAttribute('aria-label', G.muted ? L('unmuteLabel') : L('muteLabel'));
    btnMute.title = G.muted ? L('unmuteLabel') : L('muteLabel');
  }

  function refreshOverTexts() {
    finalScoreEl.textContent = formatNum(G.score);
    finalBestEl.textContent = formatNum(G.best);
    newBestEl.classList.toggle('hidden', !G.newBestFlag);
    if (G.maxTier >= 1) {
      overNoteEl.textContent = L('overNote').replace('{tier}', TIERS[G.maxTier].name);
    } else {
      overNoteEl.textContent = G.score > 0 ? L('overNoteCombo') : L('overNoteZero');
    }
  }

  function vibrate(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ prefs
  function loadPrefs() {
    G.best = Number(store.get(BEST_KEY, 0)) || 0;
    G.muted = !!store.get(MUTE_KEY, false);
    G.plays = Number(store.get(PLAYS_KEY, 0)) || 0;
    const savedLang = store.get(LANG_KEY, null);
    if (savedLang === 'ko' || savedLang === 'en') {
      G.lang = savedLang;
    } else {
      const nav = (navigator.language || 'en').toLowerCase();
      G.lang = nav.indexOf('ko') === 0 ? 'ko' : 'en';
    }
    audio.muted = G.muted;
  }

  function toggleMute() {
    G.muted = !G.muted;
    store.set(MUTE_KEY, G.muted);
    audio.setMuted(G.muted);
    syncButtons();
  }

  // ------------------------------------------------------------------ orb sprites
  const SPR_SS = 2.4; // supersample factor for crisp sprites

  function buildSprites() {
    sprites = TIERS.map((t, tier) => {
      const r = t.r;
      const pad = Math.ceil(Math.max(8, r * 0.36));
      const half = r + pad;
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(half * 2 * SPR_SS);
      const g = c.getContext('2d');
      g.scale(SPR_SS, SPR_SS);
      g.translate(half, half);

      // outer glow
      let gr = g.createRadialGradient(0, 0, r * 0.55, 0, 0, half);
      gr.addColorStop(0, rgba(t.glow, 0.62));
      gr.addColorStop(0.35, rgba(t.glow, 0.28));
      gr.addColorStop(0.72, rgba(t.glow, 0.06));
      gr.addColorStop(1, rgba(t.glow, 0));
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, half, 0, TAU); g.fill();

      // body
      let bg = g.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.05, 0, 0, r * 1.02);
      bg.addColorStop(0, t.c1);
      bg.addColorStop(0.42, mixHex(t.c1, t.c2, 0.72));
      bg.addColorStop(0.86, t.c2);
      bg.addColorStop(1, mixHex(t.c2, '#05061a', 0.55));
      g.fillStyle = bg;
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();

      // inner rim light
      g.lineWidth = Math.max(1.2, r * 0.045);
      g.strokeStyle = rgba('#ffffff', 0.32);
      g.beginPath(); g.arc(0, 0, r * 0.93, 0, TAU); g.stroke();

      // crisp outer edge
      g.lineWidth = Math.max(1, r * 0.03);
      g.strokeStyle = rgba(t.c1, 0.85);
      g.beginPath(); g.arc(0, 0, r - Math.max(0.8, r * 0.016), 0, TAU); g.stroke();

      // core ring
      g.strokeStyle = rgba('#ffffff', 0.16);
      g.lineWidth = Math.max(1, r * 0.04);
      g.beginPath(); g.arc(0, 0, r * 0.55, 0, TAU); g.stroke();

      // specular highlight
      g.save();
      g.translate(-r * 0.34, -r * 0.4);
      g.rotate(-0.6);
      const hg = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
      hg.addColorStop(0, 'rgba(255,255,255,0.92)');
      hg.addColorStop(0.5, 'rgba(255,255,255,0.32)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hg;
      g.beginPath(); g.ellipse(0, 0, r * 0.42, r * 0.25, 0, 0, TAU); g.fill();
      g.restore();

      // bounced light at the bottom
      g.save();
      g.globalCompositeOperation = 'lighter';
      const bl = g.createRadialGradient(r * 0.18, r * 0.55, 0, r * 0.18, r * 0.55, r * 0.55);
      bl.addColorStop(0, rgba(t.c1, 0.38));
      bl.addColorStop(1, rgba(t.c1, 0));
      g.fillStyle = bl;
      g.beginPath(); g.arc(r * 0.18, r * 0.55, r * 0.55, 0, TAU); g.fill();
      g.restore();

      // star sparkle for the big tiers
      if (tier >= 6) {
        g.save();
        g.translate(r * 0.32, -r * 0.34);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        const sp = Math.max(2.5, r * 0.085);
        g.beginPath();
        g.moveTo(0, -sp * 1.8); g.quadraticCurveTo(0, 0, sp * 1.8, 0);
        g.quadraticCurveTo(0, 0, 0, sp * 1.8); g.quadraticCurveTo(0, 0, -sp * 1.8, 0);
        g.quadraticCurveTo(0, 0, 0, -sp * 1.8);
        g.fill();
        g.restore();
      }
      return { canvas: c, half: half };
    });
  }

  // ------------------------------------------------------------------ layout
  function layout() {
    const rect = stage.getBoundingClientRect();
    const cw = rect.width, ch = rect.height;
    if (cw < 20 || ch < 20) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }

    const rawH = W * ch / cw;
    let sc, ox = 0, oy = 0;
    if (rawH < MIN_H) {            // stage is flatter than the world: letterbox left/right
      H = MIN_H;
      sc = ch / H;
      ox = (cw - W * sc) / 2;
    } else if (rawH > MAX_H) {     // stage is taller than the world: letterbox top/bottom
      H = MAX_H;
      sc = cw / W;
      oy = (ch - H * sc) / 2;
    } else {
      H = rawH;
      sc = cw / W;
    }
    view = { scale: sc, ox: ox, oy: oy, dpr: dpr, cw: cw, ch: ch };
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);

    floorY = H - FLOOR_M;
    stage.style.fontSize = (W * sc / 480 * 16) + 'px';
    stage.classList.toggle('short', H < 640 || ch < 560);

    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#070a1f');
    bgGrad.addColorStop(0.55, '#0a0e2c');
    bgGrad.addColorStop(1, '#0d0a26');

    // keep orbs inside the jar if the world shrinks
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.x = clamp(b.x, WALL_L + b.r, WALL_R - b.r);
      if (b.y + b.r > floorY) { b.y = floorY - b.r; if (b.vy > 0) b.vy = 0; }
    }
    seedDecor();
  }

  function seedDecor() {
    if (!floorY) return;
    const f = floorY;
    decor = [
      { tier: 3, x: 118, y: f - 34, amp: 0, sp: 0, ph: 0 },
      { tier: 4, x: 208, y: f - 44, amp: 0, sp: 0, ph: 0 },
      { tier: 2, x: 288, y: f - 26, amp: 0, sp: 0, ph: 0 },
      { tier: 1, x: 342, y: f - 19, amp: 0, sp: 0, ph: 0 },
      { tier: 0, x: 380, y: f - 13, amp: 0, sp: 0, ph: 0 },
      { tier: 1, x: 160, y: f - 66 - 20, amp: 1.4, sp: 1.4, ph: 1 },
      { tier: 0, x: 262, y: f - 46 - 14, amp: 1.8, sp: 1.8, ph: 2 }
    ];
    if (H > 620) {
      decor.push({ tier: 5, x: 150, y: f - 330, amp: 8, sp: 1.1, ph: 0.5 });
      decor.push({ tier: 2, x: 345, y: f - 250, amp: 7, sp: 1.4, ph: 2.1 });
      decor.push({ tier: 0, x: 84, y: f - 205, amp: 6, sp: 1.7, ph: 3.2 });
    }
    // deterministic background starfield
    stars = [];
    let s = 1337;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) {
      stars.push({ x: rnd() * W, y: rnd() * H, r: 0.8 + rnd() * 1.6, a: 0.12 + rnd() * 0.35, tw: 0.5 + rnd() * 1.5, ph: rnd() * TAU });
    }
  }

  // ------------------------------------------------------------------ balls
  function randomTier() {
    let total = 0;
    for (let i = 0; i < SPAWN_W.length; i++) total += SPAWN_W[i];
    let r = Math.random() * total;
    for (let i = 0; i < SPAWN_W.length; i++) {
      r -= SPAWN_W[i];
      if (r < 0) return i;
    }
    return 0;
  }

  function makeBall(x, y, tier, vx, vy) {
    return {
      tier: tier, r: TIERS[tier].r,
      x: x, y: y, vx: vx || 0, vy: vy || 0,
      age: 0, dead: false, popT: 0,
      seed: Math.random() * TAU, fromDrop: false
    };
  }

  function comboMult(c) { return Math.min(5, 1 + 0.5 * (c - 1)); }

  function addScore(p) {
    G.score += p;
    if (G.score > G.best) {
      G.best = G.score;
      store.set(BEST_KEY, G.best);
    }
  }

  // ------------------------------------------------------------------ game flow
  function startGame() {
    audio.resume();
    G.state = 'playing';
    G.score = 0;
    G.combo = 0; G.comboT = 0;
    G.dangerT = 0; G.dangerGrace = 0;
    G.maxTier = 0; G.drops = 0;
    G.shake = 0; G.flash = 0;
    G.overT = 0;
    G.bestAtStart = G.best;
    G.newBestFlag = false;
    G.heldTier = randomTier();
    G.nextTier = randomTier();
    G.cooldown = 0;
    G.aimX = (WALL_L + WALL_R) / 2;
    G.touchAiming = false; G.touchId = null;
    keys.left = keys.right = false;
    balls = []; pendingAdd.length = 0; particles = []; rings = []; texts = [];
    G.plays++;
    store.set(PLAYS_KEY, G.plays);
    acc = 0;
    last = performance.now();
    showScreen(null);
    syncButtons();
    startBestEl.textContent = formatNum(G.best);
  }

  function pauseGame() {
    if (G.state !== 'playing') return;
    G.state = 'paused';
    keys.left = keys.right = false;
    showScreen('pause');
    audio.pauseBlip(true);
  }

  function resumeGame() {
    if (G.state !== 'paused') return;
    G.state = 'playing';
    last = performance.now();
    acc = 0;
    showScreen(null);
    audio.pauseBlip(false);
  }

  function dropHeld() {
    if (G.state !== 'playing') return false;
    if (G.cooldown > 0 || G.heldTier == null) return false;
    const tier = G.heldTier;
    const t = TIERS[tier];
    const r = t.r;
    const x = clamp(G.aimX, WALL_L + r, WALL_R - r);
    const b = makeBall(x, DROP_Y, tier, 0, 90);
    b.fromDrop = true;
    balls.push(b);
    rings.push({ x: x, y: DROP_Y + r * 0.35, r: r * 0.5, to: r * 1.15, life: 0.22, max: 0.22, color: t.c1, w: 2 });
    G.heldTier = null;
    G.cooldown = DROP_COOLDOWN;
    G.drops++;
    audio.drop(tier);
    return true;
  }

  function triggerGameOver() {
    if (G.state !== 'playing') return;
    G.state = 'gameover';
    G.overT = 0;
    G.heldTier = null;
    G.newBestFlag = G.score > G.bestAtStart && G.score > 0;
    refreshOverTexts();
    showScreen('over');
    audio.gameOver();
    if (G.newBestFlag) {
      setTimeout(function () { if (G.state === 'gameover') audio.newRecord(); }, 420);
    }
    vibrate(60);
    G.shake = 10;
    startBestEl.textContent = formatNum(G.best);
  }

  // ------------------------------------------------------------------ merging
  function spawnBurst(x, y, tier, combo) {
    const t = TIERS[tier];
    const n = Math.min(28, 9 + tier * 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = (70 + Math.random() * 190) * (0.7 + tier * 0.09);
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        r: 1.3 + Math.random() * (2.2 + tier * 0.2),
        life: 0.4 + Math.random() * 0.35, max: 0.75,
        color: Math.random() < 0.3 ? '#ffffff' : (Math.random() < 0.5 ? t.c1 : t.glow)
      });
    }
    rings.push({ x: x, y: y, r: Math.max(8, t.r * 0.55), to: t.r * 2.0, life: 0.36, max: 0.36, color: t.c1, w: Math.max(2, t.r * 0.07) });
    if (particles.length > 420) particles.splice(0, particles.length - 420);
    if (rings.length > 40) rings.splice(0, rings.length - 40);
  }

  function addFloatText(x, y, str, size, color, glow, weight, life) {
    texts.push({ x: x, y: y, vy: -44, life: life || 0.85, max: life || 0.85, str: str, size: size, color: color, glow: glow, weight: weight || 800 });
    if (texts.length > 30) texts.splice(0, texts.length - 30);
  }

  function handleMerge(a, b) {
    const t = a.tier;
    a.dead = true;
    b.dead = true;
    const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
    const mvx = (a.vx + b.vx) * 0.5, mvy = (a.vy + b.vy) * 0.5;

    if (t >= MAX_TIER) {
      // two CORE orbs annihilate in a huge burst
      G.combo = G.comboT > 0 ? G.combo + 1 : 1;
      G.comboT = 0.95;
      const multC = comboMult(G.combo);
      const ptsC = Math.round(CORE_BONUS * multC);
      addScore(ptsC);
      for (let k = 0; k < 20; k++) {
        spawnBurst(mx + (Math.random() - 0.5) * 140, my + (Math.random() - 0.5) * 140, MAX_TIER, G.combo);
      }
      rings.push({ x: mx, y: my, r: 40, to: 340, life: 0.65, max: 0.65, color: '#fff3b0', w: 7 });
      addFloatText(mx, my - 34, L('coreBurst'), 27, '#ffe45c', '#ffe45c', 900, 1.35);
      addFloatText(mx, my + 4, '+' + formatNum(ptsC), 21, '#ffffff', '#ffe45c', 800, 1.1);
      G.shake = 16;
      G.flash = 0.35;
      audio.coreBurst();
      vibrate(45);
      return;
    }

    const newTier = t + 1;
    G.combo = G.comboT > 0 ? G.combo + 1 : 1;
    G.comboT = 0.95;
    const mult = comboMult(G.combo);
    const base = MERGE_SCORE[t] || 10;
    const pts = Math.round(base * mult);
    addScore(pts);
    if (newTier > G.maxTier) G.maxTier = newTier;

    const nb = makeBall(mx, my, newTier, mvx, mvy);
    nb.age = 0;
    nb.popT = POP_T;
    nb.seed = Math.random() * TAU;
    pendingAdd.push(nb);

    spawnBurst(mx, my, newTier, G.combo);
    const nt = TIERS[newTier];
    addFloatText(mx, my - nt.r * 0.3, '+' + formatNum(pts), Math.round(15 + newTier * 1.5), '#ffffff', nt.c1, 800, 0.85);
    if (G.combo >= 2) {
      addFloatText(mx, my - nt.r * 0.3 - 24, L('combo') + ' ×' + (mult % 1 ? mult.toFixed(1) : mult), Math.min(26, 13 + G.combo * 2.5), '#ffe14d', '#ffb300', 900, 0.95);
    }
    G.shake = Math.min(13, G.shake + 1.5 + newTier * 1.1 + G.combo * 0.7);
    audio.merge(newTier, G.combo);
    if (newTier >= 6) vibrate(16);
  }

  // ------------------------------------------------------------------ physics step
  function clampBall(b) {
    if (b.x - b.r < WALL_L) { b.x = WALL_L + b.r; if (b.vx < 0) b.vx = 0; }
    if (b.x + b.r > WALL_R) { b.x = WALL_R - b.r; if (b.vx > 0) b.vx = 0; }
    if (b.y + b.r > floorY) { b.y = floorY - b.r; if (b.vy > 0) b.vy = 0; }
    if (b.y < 24) b.y = 24;
  }

  function step(dt) {
    G.simT += dt;

    // respawn the held orb after the drop cooldown
    if (G.cooldown > 0) {
      G.cooldown -= dt;
      if (G.cooldown <= 0) {
        G.cooldown = 0;
        if (G.heldTier == null) {
          G.heldTier = G.nextTier;
          G.nextTier = randomTier();
        }
      }
    }
    if (G.comboT > 0) {
      G.comboT -= dt;
      if (G.comboT <= 0) G.combo = 0;
    }

    // keyboard aim
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir !== 0 && G.heldTier != null) {
      const r0 = TIERS[G.heldTier].r;
      G.aimX = clamp(G.aimX + dir * 470 * dt, WALL_L + r0, WALL_R - r0);
    }

    // integrate + wall collisions
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.age += dt;
      if (b.popT > 0) b.popT -= dt;
      b.vy += GRAVITY * dt;
      if (b.vy > MAX_V) b.vy = MAX_V;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x - b.r < WALL_L) { b.x = WALL_L + b.r; if (b.vx < 0) b.vx = -b.vx * 0.28; }
      if (b.x + b.r > WALL_R) { b.x = WALL_R - b.r; if (b.vx > 0) b.vx = -b.vx * 0.28; }
      if (b.y + b.r > floorY) {
        b.y = floorY - b.r;
        if (b.vy > 0) {
          if (b.vy > 420) audio.land(b.vy / MAX_V);
          b.vy = -b.vy * 0.16;
          if (b.vy > -28) b.vy = 0;
        }
        b.vx *= 0.985;
      }
      if (b.y - b.r < 16 && b.vy < 0) { b.y = 16 + b.r; b.vy = 0; }
    }

    // pairwise collisions (2 solver iterations)
    pendingAdd.length = 0;
    const n = balls.length;
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < n; i++) {
        const a = balls[i];
        if (a.dead) continue;
        for (let j = i + 1; j < n; j++) {
          const b = balls[j];
          if (b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const rr = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;

          if (a.tier === b.tier) {
            handleMerge(a, b);
            if (a.dead) break;
            continue;
          }

          const d = Math.sqrt(d2) || 0.001;
          const nx = dx / d, ny = dy / d;
          const overlap = rr - d;
          const mA = a.r * a.r, mB = b.r * b.r;
          const invA = 1 / mA, invB = 1 / mB, invS = invA + invB;
          const corr = overlap * 0.85 / invS;
          a.x -= nx * corr * invA; a.y -= ny * corr * invA;
          b.x += nx * corr * invB; b.y += ny * corr * invB;
          clampBall(a);
          clampBall(b);

          const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const e = 0.06;
            const jn = -(1 + e) * vn / invS;
            a.vx -= nx * jn * invA; a.vy -= ny * jn * invA;
            b.vx += nx * jn * invB; b.vy += ny * jn * invB;
            // tangential friction
            const tx = -ny, ty = nx;
            const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
            let jt = -vt * 0.18 / invS;
            if (jt > 1) jt = 1; else if (jt < -1) jt = -1;
            a.vx -= tx * jt * invA; a.vy -= ty * jt * invA;
            b.vx += tx * jt * invB; b.vy += ty * jt * invB;
          }
        }
      }
    }

    // remove merged orbs, add the new ones
    let anyDead = false;
    for (let i = 0; i < balls.length; i++) { if (balls[i].dead) { anyDead = true; break; } }
    if (anyDead) {
      const alive = [];
      for (let i = 0; i < balls.length; i++) { if (!balls[i].dead) alive.push(balls[i]); }
      balls = alive;
    }
    if (pendingAdd.length) {
      for (let i = 0; i < pendingAdd.length; i++) balls.push(pendingAdd[i]);
      pendingAdd.length = 0;
    }

    // danger line: slow orbs resting above the line start a 2-second countdown
    let danger = false;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.age > 0.28 && (b.y - b.r) < DANGER_Y) {
        const speed = Math.abs(b.vx) + Math.abs(b.vy);
        if (speed < 130) { danger = true; break; }
      }
    }
    if (danger) {
      G.dangerGrace = 0.25;
      G.dangerT += dt;
      if (G.dangerT >= DANGER_LIMIT) { triggerGameOver(); return; }
    } else if (G.dangerGrace > 0) {
      G.dangerGrace -= dt;
    } else if (G.dangerT > 0) {
      G.dangerT = Math.max(0, G.dangerT - dt * 2.2);
    }
  }

  // ------------------------------------------------------------------ visual update
  function updateVisual(dt) {
    G.visT += dt;
    if (G.state === 'gameover') G.overT += dt;
    if (G.state === 'paused') return;

    G.flash = Math.max(0, G.flash - dt * 1.8);
    G.shake = Math.max(0, G.shake - dt * (14 + G.shake * 6));

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 900 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const f = texts[i];
      f.y += f.vy * dt;
      f.vy *= 0.96;
      f.life -= dt;
      if (f.life <= 0) texts.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ rendering
  function drawBackground() {
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-12, -12, W + 24, H + 24);

    // stars twinkle
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const a = s.a * (0.55 + 0.45 * Math.sin(G.visT * s.tw + s.ph));
      ctx.fillStyle = 'rgba(160,215,255,' + a.toFixed(3) + ')';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // faint neon grid
    ctx.strokeStyle = 'rgba(110,150,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24; x < W; x += 48) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 24; y < H; y += 48) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // centre glow
    const g = ctx.createRadialGradient(W / 2, H * 0.62, 20, W / 2, H * 0.62, Math.max(W, H) * 0.62);
    g.addColorStop(0, 'rgba(76,112,255,0.10)');
    g.addColorStop(1, 'rgba(76,112,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function jarPath(xl, xr, top, bot, rad) {
    ctx.beginPath();
    ctx.moveTo(xl, top);
    ctx.lineTo(xl, bot - rad);
    ctx.quadraticCurveTo(xl, bot, xl + rad, bot);
    ctx.lineTo(xr - rad, bot);
    ctx.quadraticCurveTo(xr, bot, xr, bot - rad);
    ctx.lineTo(xr, top);
  }

  function drawJar() {
    const xl = WALL_L - 3, xr = WALL_R + 3, top = JAR_TOP, bot = floorY + 4, rad = 22;

    // interior tint
    const g = ctx.createLinearGradient(0, DANGER_Y - 10, 0, floorY);
    g.addColorStop(0, 'rgba(66,110,255,0.015)');
    g.addColorStop(0.6, 'rgba(80,120,255,0.05)');
    g.addColorStop(1, 'rgba(110,150,255,0.11)');
    ctx.fillStyle = g;
    jarPath(xl, xr, top, bot, rad);
    ctx.closePath();
    ctx.fill();

    // soft glow rising from the floor
    const fgl = ctx.createRadialGradient(W / 2, floorY, 10, W / 2, floorY, 230);
    fgl.addColorStop(0, 'rgba(96,140,255,0.16)');
    fgl.addColorStop(1, 'rgba(96,140,255,0)');
    ctx.fillStyle = fgl;
    ctx.fillRect(WALL_L, floorY - 60, WALL_R - WALL_L, 100);

    // neon tube walls (U shape, open top)
    const wg = ctx.createLinearGradient(xl, 0, xr, 0);
    wg.addColorStop(0, '#35e3ff');
    wg.addColorStop(0.5, '#8a79ff');
    wg.addColorStop(1, '#ff58d0');
    ctx.save();
    ctx.strokeStyle = wg;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(110,160,255,0.9)';
    ctx.shadowBlur = 16;
    jarPath(xl, xr, top, bot, rad);
    ctx.stroke();
    ctx.restore();

    // wall top caps
    ctx.save();
    ctx.fillStyle = '#c8f7ff';
    ctx.shadowColor = '#3fe6ff';
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(xl, top, 2.6, 0, TAU); ctx.fill();
    ctx.shadowColor = '#ff5fd2';
    ctx.beginPath(); ctx.arc(xr, top, 2.6, 0, TAU); ctx.fill();
    ctx.restore();

    // inner edge highlight
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    jarPath(xl + 5, xr - 5, top + 2, bot - 5, rad - 4);
    ctx.stroke();
    ctx.restore();

    // diagonal glass sheen (left)
    ctx.save();
    const sg = ctx.createLinearGradient(xl + 8, 0, xl + 78, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(xl + 16, top + 4);
    ctx.lineTo(xl + 52, top + 4);
    ctx.lineTo(xl + 12, floorY - 110);
    ctx.lineTo(xl + 6, floorY - 110);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDecor() {
    for (let i = 0; i < decor.length; i++) {
      const d = decor[i];
      const sp = sprites[d.tier];
      const y = d.y + (d.amp ? Math.sin(G.visT * d.sp + d.ph) * d.amp : 0);
      ctx.drawImage(sp.canvas, d.x - sp.half, y - sp.half, sp.half * 2, sp.half * 2);
    }
  }

  function drawBall(b) {
    const sp = sprites[b.tier];
    let sc = 1;
    if (b.popT > 0) sc = 1 + 0.2 * Math.sin(Math.PI * (1 - b.popT / POP_T));
    const half = sp.half * sc;
    ctx.drawImage(sp.canvas, b.x - half, b.y - half, half * 2, half * 2);
    if (b.tier >= 5) {
      const t = TIERS[b.tier];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.seed + G.visT * (b.tier % 2 ? 0.45 : -0.45));
      ctx.strokeStyle = rgba(t.c1, 0.3);
      ctx.lineWidth = Math.max(1.4, b.r * 0.035);
      ctx.setLineDash([b.r * 0.42, b.r * 0.52]);
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.79, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHeldGuide() {
    if (G.state !== 'playing' || G.heldTier == null) return;
    const t = TIERS[G.heldTier];
    const x = clamp(G.aimX, WALL_L + t.r, WALL_R - t.r);
    ctx.save();
    ctx.strokeStyle = rgba(t.glow, 0.34);
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 10]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, DROP_Y + t.r + 10 + Math.sin(G.visT * 3.2) * 3);
    ctx.lineTo(x, floorY - 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = rgba(t.glow, 0.3);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, floorY - 1.5, Math.min(t.r * 0.95, 48), Math.min(t.r * 0.3, 13), 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawHeld() {
    if (G.heldTier == null || G.state !== 'playing') return;
    const t = TIERS[G.heldTier];
    const sp = sprites[G.heldTier];
    const x = clamp(G.aimX, WALL_L + t.r, WALL_R - t.r);
    const y = DROP_Y + Math.sin(G.visT * 3.2) * 3;
    ctx.save();
    ctx.shadowColor = rgba(t.glow, 0.85);
    ctx.shadowBlur = 16;
    ctx.drawImage(sp.canvas, x - sp.half, y - sp.half, sp.half * 2, sp.half * 2);
    ctx.restore();
  }

  function drawRings() {
    if (!rings.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const p = r.life / r.max;              // 1 -> 0
      const t = easeOutCubic(1 - p);
      ctx.globalAlpha = Math.max(0, p);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.5, r.w * p);
      ctx.beginPath();
      ctx.arc(r.x, r.y, lerp(r.r, r.to, t), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles() {
    if (!particles.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(WALL_L - 2, JAR_TOP - 40, WALL_R - WALL_L + 4, floorY - JAR_TOP + 44);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const pr = Math.max(0, p.life / p.max);
      ctx.globalAlpha = Math.min(1, pr * 1.3);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.r * (0.4 + pr * 0.6);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTexts() {
    if (!texts.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = 0; i < texts.length; i++) {
      const f = texts[i];
      const p = f.life / f.max;
      const a = p < 0.3 ? p / 0.3 : 1;
      const sc = 1 + (1 - p) * 0.12;
      ctx.globalAlpha = a;
      ctx.font = font(f.weight || 800, Math.round(f.size * sc));
      if (f.glow) { ctx.shadowColor = f.glow; ctx.shadowBlur = 12; }
      ctx.strokeStyle = 'rgba(4,6,18,0.72)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawDanger() {
    if (G.state === 'start') return;
    const p = clamp(G.dangerT / DANGER_LIMIT, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(G.visT * (3 + p * 11));

    // red vignette creeping in from the top
    if (p > 0.01) {
      const vg = ctx.createLinearGradient(0, 0, 0, DANGER_Y + 46);
      vg.addColorStop(0, 'rgba(255,40,84,' + (0.2 * p + 0.05 * p * pulse).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(255,40,84,0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, DANGER_Y + 46);
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(255,80,110,' + Math.min(1, 0.28 + p * 0.5 + (p > 0 ? pulse * 0.2 : 0)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -G.visT * 18;
    ctx.beginPath();
    ctx.moveTo(WALL_L + 2, DANGER_Y);
    ctx.lineTo(WALL_R - 2, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = font(700, 10);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(255,130,150,' + (0.44 + p * 0.5).toFixed(3) + ')';
    ctx.fillText(L('danger'), WALL_R - 4, DANGER_Y - 6);

    // countdown meter when the line is breached
    if (G.dangerT > 0) {
      const mw = 190, mx = (W - mw) / 2, my = DANGER_Y - 20;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(mx, my, mw, 5);
      ctx.fillStyle = p > 0.65 ? '#ff3b5c' : '#ff9a3d';
      ctx.fillRect(mx, my, mw * p, 5);
    }
    ctx.restore();
  }

  function drawHUD() {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // score
    ctx.fillStyle = 'rgba(176,200,246,0.74)';
    ctx.font = font(700, 12);
    ctx.fillText(L('score'), 30, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(800, 36);
    ctx.shadowColor = 'rgba(80,170,255,0.55)';
    ctx.shadowBlur = 12;
    ctx.fillText(formatNum(G.score), 29, 66);
    ctx.shadowBlur = 0;

    // best
    ctx.fillStyle = 'rgba(176,200,246,0.74)';
    ctx.font = font(700, 12);
    ctx.fillText(L('best') + '  ' + formatNum(G.best), 30, 90);

    // combo
    if (G.combo > 1 && G.comboT > 0) {
      const mult = comboMult(G.combo);
      const pulse = 1 + 0.07 * Math.sin(G.visT * 18);
      ctx.fillStyle = '#ffe14d';
      ctx.font = font(900, Math.round(17 * pulse));
      ctx.shadowColor = 'rgba(255,200,60,0.85)';
      ctx.shadowBlur = 10;
      ctx.fillText(L('combo') + ' ×' + (mult % 1 ? mult.toFixed(1) : mult), 30, 114);
      ctx.shadowBlur = 0;
    }

    // NEXT box
    roundRectPath(292, 14, 158, 92, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,185,255,0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(176,200,246,0.74)';
    ctx.font = font(700, 11);
    ctx.fillText(L('next'), 308, 37);

    const tier = G.nextTier;
    const tt = TIERS[tier];
    const sp = sprites[tier];
    const pr = Math.min(26, tt.r);
    const sc = pr / tt.r;
    const cx = 388, cy = 68;
    ctx.drawImage(sp.canvas, cx - sp.half * sc, cy - sp.half * sc, sp.half * 2 * sc, sp.half * 2 * sc);

    ctx.restore();
  }

  function roundRectPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function render() {
    // clear the whole canvas (covers any letterbox area)
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#050713';
    ctx.fillRect(0, 0, view.cw, view.ch);

    // world transform
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);

    let shx = 0, shy = 0;
    if (G.shake > 0.25 && G.state !== 'paused') {
      shx = (Math.random() * 2 - 1) * G.shake;
      shy = (Math.random() * 2 - 1) * G.shake;
    }
    ctx.save();
    ctx.translate(shx, shy);

    drawBackground();
    drawJar();

    if (G.state === 'start') {
      drawDecor();
    } else {
      drawHeldGuide();
      for (let i = 0; i < balls.length; i++) drawBall(balls[i]);
      drawHeld();
      drawRings();
      drawParticles();
      drawTexts();
      drawDanger();
    }

    // white flash (CORE burst)
    if (G.flash > 0.01) {
      ctx.fillStyle = 'rgba(255,244,200,' + (G.flash * 0.55).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    if (G.state !== 'start') drawHUD();
  }

  // ------------------------------------------------------------------ main loop
  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;

    if (G.state === 'playing') {
      acc += dt;
      let steps = 0;
      while (acc >= FIXED_DT && steps < MAX_STEPS) {
        step(FIXED_DT);
        acc -= FIXED_DT;
        steps++;
        if (G.state !== 'playing') break;
      }
      if (acc > FIXED_DT * MAX_STEPS) acc = 0;
    }
    updateVisual(dt);
    render();
  }

  // ------------------------------------------------------------------ input
  function toWorldX(e) {
    const rect = canvas.getBoundingClientRect();
    return (e.clientX - rect.left - view.ox) / view.scale;
  }

  function onPointerDown(e) {
    if (G.state !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const wx = toWorldX(e);
    if (wx < WALL_L - 36 || wx > WALL_R + 36) return;
    G.aimX = wx;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      G.touchId = e.pointerId;
      G.touchAiming = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    } else {
      dropHeld();
    }
    if (e.cancelable) e.preventDefault();
  }

  function onPointerMove(e) {
    if (G.state !== 'playing') return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (!G.touchAiming || e.pointerId !== G.touchId) return;
    }
    const wx = toWorldX(e);
    if (wx < WALL_L - 44 || wx > WALL_R + 44) return;
    G.aimX = wx;
  }

  function onPointerUp(e) {
    if (G.state !== 'playing') { G.touchAiming = false; return; }
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!G.touchAiming || e.pointerId !== G.touchId) return;
    const wx = toWorldX(e);
    if (wx > WALL_L - 44 && wx < WALL_R + 44) G.aimX = wx;
    G.touchAiming = false;
    G.touchId = null;
    dropHeld();
  }

  function onKeyDown(e) {
    const k = e.key;
    if (k === 'm' || k === 'M') {
      if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); }
      toggleMute();
      audio.click();
      return;
    }
    if (G.state === 'start') {
      if (k === 'Enter' || k === ' ') {
        if (e.repeat) return;
        e.preventDefault();
        if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); }
        audio.start();
        startGame();
      }
      return;
    }
    if (G.state === 'gameover') {
      if ((k === 'Enter' || k === ' ') && G.overT > 0.45) {
        if (e.repeat) return;
        e.preventDefault();
        audio.click();
        startGame();
      }
      return;
    }
    if (G.state === 'paused') {
      if (k === 'p' || k === 'P' || k === 'Escape' || k === 'Enter') {
        e.preventDefault();
        resumeGame();
      } else if (k === 'r' || k === 'R') {
        startGame();
      }
      return;
    }
    // playing
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      keys.left = true;
      e.preventDefault();
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      keys.right = true;
      e.preventDefault();
    } else if (k === ' ' || k === 'ArrowDown' || k === 's' || k === 'S') {
      e.preventDefault();
      if (!e.repeat) dropHeld();
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      e.preventDefault();
      pauseGame();
    }
  }

  function onKeyUp(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
  }

  function bindEvents() {
    btnPlay.addEventListener('click', function () {
      audio.init(); audio.resume(); audio.startMusic();
      audio.start();
      startGame();
    });
    btnRetry.addEventListener('click', function () { audio.click(); startGame(); });
    btnResume.addEventListener('click', function () { resumeGame(); });
    btnRestartPause.addEventListener('click', function () { audio.click(); startGame(); });
    btnPause.addEventListener('click', function () {
      if (G.state === 'playing') pauseGame();
      else if (G.state === 'paused') resumeGame();
    });
    btnMute.addEventListener('click', function () {
      if (!audio.ctx) { audio.init(); audio.resume(); audio.startMusic(); }
      toggleMute();
      audio.click();
    });
    btnLang.addEventListener('click', function () { toggleLang(); audio.click(); });

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () { keys.left = false; keys.right = false; });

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

  // ------------------------------------------------------------------ debug / test API
  const api = {
    version: '1.0.0',
    get state() { return G.state; },
    get score() { return G.score; },
    get best() { return G.best; },
    get combo() { return G.combo; },
    get maxTier() { return G.maxTier; },
    get ballCount() { return balls.length; },
    get heldTier() { return G.heldTier; },
    get nextTier() { return G.nextTier; },
    get dangerT() { return G.dangerT; },
    get cooldown() { return G.cooldown; },
    get aim() { return G.aimX; },
    get floorY() { return floorY; },
    get H() { return H; },
    get muted() { return G.muted; },
    get lang() { return G.lang; },
    get plays() { return G.plays; },
    get audioState() { return audio.ctx ? audio.ctx.state : 'none'; },
    get musicOn() { return audio.musicOn; },
    get view() { return { scale: view.scale, ox: view.ox, oy: view.oy, cw: view.cw, ch: view.ch }; },
    start: startGame,
    drop: dropHeld,
    pause: pauseGame,
    resume: resumeGame,
    setAim: function (x) { G.aimX = x; },
    addBall: function (tier, x, y) {
      tier = clamp(tier, 0, MAX_TIER);
      const b = makeBall(
        x == null ? (WALL_L + WALL_R) / 2 : x,
        y == null ? DANGER_Y - 40 : y,
        tier, 0, 0
      );
      b.age = 1;
      balls.push(b);
      return { tier: b.tier, x: b.x, y: b.y, r: b.r };
    },
    clear: function () { balls = []; particles = []; rings = []; texts = []; pendingAdd.length = 0; },
    ballList: function () {
      return balls.map(function (b) {
        return { tier: b.tier, x: Math.round(b.x), y: Math.round(b.y), r: b.r, vy: Math.round(b.vy) };
      });
    },
    simulate: function (seconds) {
      const n = Math.max(1, Math.floor((seconds || 0.1) / FIXED_DT));
      for (let i = 0; i < n; i++) {
        if (G.state !== 'playing') break;
        step(FIXED_DT);
      }
      updateVisual(Math.max(0.016, seconds || 0.1));
      render();
      return G.state;
    },
    render: render,
    tiers: TIERS
  };
  window.__NEON__ = api;

  // ------------------------------------------------------------------ boot
  function init() {
    buildSprites();
    loadPrefs();
    bindEvents();
    applyLang();
    applySupportConfig();
    showScreen('start');
    layout();
    window.__NEON__ = api;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  init();
})();
