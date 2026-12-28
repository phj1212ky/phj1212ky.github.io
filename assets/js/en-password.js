/*
 * Strong Password Generator & Random Picker (en-password.js) — MoaTool English
 *
 * Everything runs in the browser only. Generated passwords and picks are never sent
 * to a server, never stored, and never written into the shareable URL (the result
 * card for a password shows only length, pool size and entropy — not the password).
 *  - Randomness: crypto.getRandomValues() with rejection sampling (unbiased modulo).
 *  - Password: choose length 6–64, character classes (upper, lower, digits, symbols),
 *    optionally exclude ambiguous characters (0 O o 1 l I |). At least one character
 *    from every selected class is guaranteed, then the string is shuffled.
 *  - Entropy estimate = length × log2(pool size) bits.
 *  - Random picker: pick from a list, pick a number in a range, or flip a coin.
 */
(function (global) {
  'use strict';

  var LOWER = 'abcdefghijklmnopqrstuvwxyz';
  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var DIGITS = '0123456789';
  var SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?/~';
  var AMBIGUOUS = '0Oo1lI|';
  var MIN_LENGTH = 6;
  var MAX_LENGTH = 64;
  var MAX_NUMBER_RANGE = 1000000000;

  var MODES = [
    { id: 'password', name: 'Password generator' },
    { id: 'list', name: 'Pick from a list' },
    { id: 'number', name: 'Pick a number in a range' },
    { id: 'coin', name: 'Flip a coin' }
  ];

  function hasCrypto() {
    return !!(global.crypto && typeof global.crypto.getRandomValues === 'function');
  }

  /** Uniform integer in [0, max) — rejection sampling avoids modulo bias. */
  function randomInt(max) {
    if (!isFinite(max) || max < 1) throw new Error('randomInt: max must be >= 1');
    max = Math.floor(max);
    if (max === 1) return 0;
    if (hasCrypto()) {
      var limit = Math.floor(4294967296 / max) * max;
      var arr = new Uint32Array(1);
      var v;
      do {
        global.crypto.getRandomValues(arr);
        v = arr[0];
      } while (v >= limit);
      return v % max;
    }
    return Math.floor(Math.random() * max);
  }

  function filterAmbiguous(chars, noAmbiguous) {
    if (!noAmbiguous) return chars;
    var out = '';
    for (var i = 0; i < chars.length; i++) {
      if (AMBIGUOUS.indexOf(chars[i]) === -1) out += chars[i];
    }
    return out;
  }

  function buildPool(opts) {
    var classes = [];
    if (opts.lower) classes.push(['lower', filterAmbiguous(LOWER, opts.noAmbiguous), 'a–z']);
    if (opts.upper) classes.push(['upper', filterAmbiguous(UPPER, opts.noAmbiguous), 'A–Z']);
    if (opts.digits) classes.push(['digits', filterAmbiguous(DIGITS, opts.noAmbiguous), '0–9']);
    if (opts.symbols) classes.push(['symbols', filterAmbiguous(SYMBOLS, opts.noAmbiguous), 'symbols']);
    return classes;
  }

  function strengthOf(entropyBits) {
    if (entropyBits < 45) return { id: 'weak', label: 'Weak' };
    if (entropyBits < 65) return { id: 'fair', label: 'Fair' };
    if (entropyBits < 90) return { id: 'strong', label: 'Strong' };
    return { id: 'very-strong', label: 'Very strong' };
  }

  function generatePassword(opts) {
    opts = opts || {};
    var length = Number(opts.length);
    if (!isFinite(length) || Math.floor(length) !== length || length < MIN_LENGTH || length > MAX_LENGTH) {
      return { error: 'Choose a length between ' + MIN_LENGTH + ' and ' + MAX_LENGTH + ' characters.' };
    }
    var classes = buildPool({
      lower: !!opts.lower, upper: !!opts.upper, digits: !!opts.digits, symbols: !!opts.symbols,
      noAmbiguous: !!opts.noAmbiguous
    });
    if (!classes.length) return { error: 'Select at least one character type (uppercase, lowercase, numbers or symbols).' };
    if (length < classes.length) {
      return { error: 'The length must be at least the number of selected character types (' + classes.length + ').' };
    }

    var pool = '';
    var used = [];
    classes.forEach(function (c) { pool += c[1]; used.push(c[0]); });

    var chars = [];
    classes.forEach(function (c) {
      chars.push(c[1].charAt(randomInt(c[1].length)));
    });
    while (chars.length < length) {
      chars.push(pool.charAt(randomInt(pool.length)));
    }
    // Fisher–Yates shuffle
    for (var i = chars.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }

    var password = chars.join('');
    var poolSize = pool.length;
    var entropyBits = length * (Math.log(poolSize) / Math.LN2);
    var strength = strengthOf(entropyBits);

    return {
      password: password,
      length: length,
      poolSize: poolSize,
      entropyBits: entropyBits,
      strength: strength,
      classesUsed: used,
      secureRandom: hasCrypto()
    };
  }

  function pickFromList(text) {
    var items = String(text === null || text === undefined ? '' : text)
      .split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s !== ''; });
    if (!items.length) return { error: 'Add at least one option (one per line) to pick from.' };
    var index = randomInt(items.length);
    return { mode: 'list', value: items[index], index: index, total: items.length };
  }

  function pickNumber(minRaw, maxRaw) {
    var min = Number(minRaw);
    var max = Number(maxRaw);
    if (!isFinite(min) || !isFinite(max) || Math.floor(min) !== min || Math.floor(max) !== max) {
      return { error: 'Enter whole numbers for the minimum and maximum.' };
    }
    if (min > max) return { error: 'The minimum must be smaller than or equal to the maximum.' };
    if (max - min > MAX_NUMBER_RANGE) return { error: 'The range is too large (keep it within 1,000,000,000).' };
    var value = min + randomInt(max - min + 1);
    return { mode: 'number', value: value, min: min, max: max };
  }

  function flipCoin() {
    var heads = randomInt(2) === 0;
    return { mode: 'coin', value: heads ? 'Heads' : 'Tails' };
  }

  function fmtNum(n) { return Number(n).toLocaleString('en-US'); }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function siteBase() {
    var cfg = global.SITE_CONFIG || {};
    return String(cfg.siteUrl || 'https://phj1212ky.github.io').replace(/\/+$/, '');
  }

  var state = { mode: 'password', password: null, pick: null };

  function render() {
    var box = document.getElementById('pw-result');
    if (!box) return;
    var html = '';

    if (state.mode === 'password') {
      var r = state.password;
      if (!r || r.error) {
        global.MOA_RESULT_DATA = null;
        box.innerHTML = '<div class="result-badge error" id="result-badge">Check options</div><p class="mt-0 mb-0">' + escapeHtml(r ? r.error : 'No password generated.') + '</p>';
        return;
      }
      var barClass = r.strength.id === 'weak' ? 'limit-bar-fill over' : (r.strength.id === 'fair' ? 'limit-bar-fill warn' : 'limit-bar-fill');
      var barWidth = Math.max(3, Math.min(100, r.entropyBits / 128 * 100));
      html += '<div class="result-badge ' + (r.strength.id === 'weak' ? 'taxed' : 'free') + '" id="result-badge">' + r.strength.label + ' · ' + r.length + ' characters</div>';
      html += '<div class="result-main" style="display:block">';
      html += '  <span class="result-label" id="out-main-label">Generated password</span>';
      html += '  <div class="pw-output"><code id="out-password" data-pw-chars="' + r.password.length + '">' + escapeHtml(r.password) + '</code></div>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">Entropy about <strong>' + r.entropyBits.toFixed(1) + ' bits</strong> (strength: <strong>' + r.strength.label + '</strong>) — ' +
        r.length + ' characters from a pool of ' + r.poolSize + '. ' +
        (r.secureRandom ? 'Generated with your browser\'s secure random number generator (crypto.getRandomValues).' : 'Secure random generator unavailable in this browser — using Math.random fallback; treat as less secure.') + '</p>';

      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">Length</div><div class="stat-value" id="out-length">' + r.length + ' characters</div></div>';
      html += '  <div class="stat"><div class="stat-label">Entropy</div><div class="stat-value" id="out-entropy">' + r.entropyBits.toFixed(1) + ' bits</div></div>';
      html += '  <div class="stat"><div class="stat-label">Character pool</div><div class="stat-value" id="out-pool">' + r.poolSize + ' characters</div></div>';
      html += '</div>';

      html += '<div class="limit-wrap" id="out-strength-meter">';
      html += '  <p class="limit-status" style="margin-top:0">Strength — ' + escapeHtml(r.strength.label) + ' <span class="muted">(' + r.entropyBits.toFixed(1) + ' / 128 bits)</span></p>';
      html += '  <div class="limit-bar" role="img" aria-label="Password strength ' + escapeHtml(r.strength.label) + '"><div class="' + barClass + '" style="width:' + barWidth.toFixed(1) + '%"></div></div>';
      html += '</div>';

      html += '<div class="calc-formula" id="out-formula"><strong>Entropy</strong> = length ' + r.length + ' × log2(pool ' + r.poolSize + ') = <strong>' + r.entropyBits.toFixed(1) + ' bits</strong><br>' +
        '<strong>Classes used</strong>: ' + r.classesUsed.join(', ') + ' — at least one character from every selected class is guaranteed, then shuffled.</div>';

      html += '<div class="note-box" id="out-privacy">The password is generated inside this browser and is not sent anywhere or saved. The page address never contains the password, and the shareable result card shows only length, pool size and entropy. Copy it into a password manager now — reloading this page generates a new password. Use 16+ characters and a unique password per site.</div>';

      global.MOA_RESULT_DATA = function () {
        return {
          toolId: 'en-password-generator',
          title: 'Strong Password Generator',
          subtitle: r.length + ' characters · pool ' + r.poolSize + ' · ' + r.classesUsed.join('/'),
          main: { label: 'Strength', value: r.strength.label, note: r.entropyBits.toFixed(1) + ' bits of entropy' },
          items: [
            { label: 'Length', value: r.length + ' characters' },
            { label: 'Entropy', value: r.entropyBits.toFixed(1) + ' bits' },
            { label: 'Character pool', value: String(r.poolSize) },
            { label: 'Password', value: 'Not included', emphasis: true }
          ],
          locale: 'en',
          brand: 'MoaTool',
          theme: 'life',
          badge: 'Security',
          url: siteBase() + '/en/password-generator/',
          footnote: 'Password hidden from the card for safety'
        };
      };
      box.innerHTML = html;
      return;
    }

    var p = state.pick;
    if (!p || p.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check inputs</div><p class="mt-0 mb-0">' + escapeHtml(p ? p.error : 'Nothing picked yet.') + '</p>';
      return;
    }

    var label, value, note, title, badge;
    if (p.mode === 'list') {
      label = 'Picked from your list'; value = p.value; note = 'Option ' + (p.index + 1) + ' of ' + p.total; title = 'Random Picker — from a list'; badge = 'Picker';
      html += '<div class="result-badge free" id="result-badge">' + p.total + ' options · picked one</div>';
    } else if (p.mode === 'number') {
      label = 'Random number'; value = fmtNum(p.value); note = 'Between ' + fmtNum(p.min) + ' and ' + fmtNum(p.max); title = 'Random Number Picker'; badge = 'Picker';
      html += '<div class="result-badge free" id="result-badge">' + fmtNum(p.min) + ' – ' + fmtNum(p.max) + '</div>';
    } else {
      label = 'Coin flip'; value = p.value; note = '50 / 50'; title = 'Coin Flip'; badge = 'Picker';
      html += '<div class="result-badge free" id="result-badge">Heads or tails</div>';
    }

    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + escapeHtml(label) + '</span>';
    html += '  <span class="result-value" id="out-picker">' + escapeHtml(value) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(note) + '. Every pick uses your browser\'s secure random number generator — press the button again to pick another.</p>';
    if (p.mode === 'list') {
      html += '<div class="calc-formula" id="out-formula"><strong>List</strong>: ' + p.total + ' option' + (p.total === 1 ? '' : 's') + ' · uniform random index ' + (p.index + 1) + ' → <strong>' + escapeHtml(p.value) + '</strong></div>';
    } else if (p.mode === 'number') {
      html += '<div class="calc-formula" id="out-formula"><strong>Range</strong>: ' + fmtNum(p.min) + ' – ' + fmtNum(p.max) + ' inclusive (' + fmtNum(p.max - p.min + 1) + ' numbers) → <strong>' + fmtNum(p.value) + '</strong></div>';
    } else {
      html += '<div class="calc-formula" id="out-formula"><strong>Coin</strong>: random bit 0 → Heads, 1 → Tails → <strong>' + p.value + '</strong></div>';
    }
    html += '<div class="note-box" id="out-privacy">Picks happen in this browser with crypto.getRandomValues and are not sent or stored. The chosen item is not written into the page address.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        toolId: 'en-password-generator',
        title: title,
        subtitle: p.mode === 'list' ? p.total + ' options' : (p.mode === 'number' ? fmtNum(p.min) + ' – ' + fmtNum(p.max) : 'Heads or tails'),
        main: { label: label, value: String(value), note: note },
        items: [
          { label: p.mode === 'list' ? 'Options' : (p.mode === 'number' ? 'Range' : 'Chance'), value: p.mode === 'list' ? String(p.total) : (p.mode === 'number' ? fmtNum(p.min) + '–' + fmtNum(p.max) : '50%') },
          { label: 'Picked', value: String(value), emphasis: true }
        ],
        locale: 'en',
        brand: 'MoaTool',
        theme: 'life',
        badge: badge,
        url: siteBase() + '/en/password-generator/',
        footnote: 'Secure random pick · estimate only'
      };
    };
    box.innerHTML = html;
  }

  function runAction() {
    var mode = state.mode;
    if (mode === 'password') {
      var lengthEl = document.getElementById('pw-length');
      var len = lengthEl ? Number(lengthEl.value) : NaN;
      var opts = {
        length: len,
        lower: !!(document.getElementById('pw-lower') && document.getElementById('pw-lower').checked),
        upper: !!(document.getElementById('pw-upper') && document.getElementById('pw-upper').checked),
        digits: !!(document.getElementById('pw-digits') && document.getElementById('pw-digits').checked),
        symbols: !!(document.getElementById('pw-symbols') && document.getElementById('pw-symbols').checked),
        noAmbiguous: !!(document.getElementById('pw-noambig') && document.getElementById('pw-noambig').checked)
      };
      state.password = generatePassword(opts);
      render();
      return;
    }
    if (mode === 'list') {
      var listEl = document.getElementById('pw-list');
      state.pick = pickFromList(listEl ? listEl.value : '');
      render();
      return;
    }
    if (mode === 'number') {
      var minEl = document.getElementById('pw-min');
      var maxEl = document.getElementById('pw-max');
      state.pick = pickNumber(minEl ? minEl.value : '', maxEl ? maxEl.value : '');
      render();
      return;
    }
    state.pick = flipCoin();
    render();
  }

  var DEFAULTS = {
    length: '16',
    upper: true, lower: true, digits: true, symbols: true, noAmbiguous: false,
    list: 'Pizza\nBurgers\nSushi\nTacos\nSalad',
    min: '1', max: '100'
  };

  var ACTION_LABELS = {
    password: 'Generate new password',
    list: 'Pick one',
    number: 'Pick a number',
    coin: 'Flip coin'
  };

  function initDom() {
    var form = document.getElementById('pw-form');
    if (!form) return;
    var modeSel = document.getElementById('pw-mode');
    var panels = form.querySelectorAll('[data-mode-panel]');
    var actionBtn = document.getElementById('pw-action');

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-mode-panel') !== mode;
      });
      if (actionBtn) actionBtn.textContent = ACTION_LABELS[mode] || ACTION_LABELS.password;
    }

    function applyDefaults() {
      if (modeSel) modeSel.value = 'password';
      var set = function (id, val) { var el = document.getElementById(id); if (el) el.value = val; };
      var check = function (id, val) { var el = document.getElementById(id); if (el) el.checked = val; };
      set('pw-length', DEFAULTS.length);
      check('pw-upper', DEFAULTS.upper); check('pw-lower', DEFAULTS.lower);
      check('pw-digits', DEFAULTS.digits); check('pw-symbols', DEFAULTS.symbols);
      check('pw-noambig', DEFAULTS.noAmbiguous);
      set('pw-list', DEFAULTS.list);
      set('pw-min', DEFAULTS.min); set('pw-max', DEFAULTS.max);
    }

    state.mode = modeSel ? modeSel.value : 'password';

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        state.mode = modeSel.value;
        showPanel(state.mode);
        runAction();
      });
    }

    form.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'pw-mode') return;
      if (state.mode === 'password') runAction();
    });
    form.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'pw-mode') return;
      if (state.mode === 'password') runAction();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); runAction(); });

    var resetBtn = document.getElementById('pw-reset');
    var copyBtn = document.getElementById('pw-copy');

    if (actionBtn) actionBtn.addEventListener('click', runAction);
    if (resetBtn) resetBtn.addEventListener('click', function () { applyDefaults(); state.mode = 'password'; showPanel('password'); runAction(); });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = '';
        if (state.mode === 'password' && state.password && !state.password.error) text = state.password.password;
        else if (state.pick && !state.pick.error) text = String(state.pick.value);
        var label = copyBtn.textContent;
        function done(ok) {
          copyBtn.textContent = ok ? 'Copied' : 'Copy failed';
          setTimeout(function () { copyBtn.textContent = label; }, 1500);
        }
        if (!text) { done(false); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else { done(false); }
      });
    }

    applyDefaults();
    showPanel(state.mode);
    runAction();
  }

  global.MoaEnPassword = {
    MODES: MODES,
    MIN_LENGTH: MIN_LENGTH,
    MAX_LENGTH: MAX_LENGTH,
    SYMBOLS: SYMBOLS,
    AMBIGUOUS: AMBIGUOUS,
    DEFAULTS: DEFAULTS,
    randomInt: randomInt,
    generatePassword: generatePassword,
    pickFromList: pickFromList,
    pickNumber: pickNumber,
    flipCoin: flipCoin,
    strengthOf: strengthOf
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
