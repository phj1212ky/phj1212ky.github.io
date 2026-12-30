/*
 * Percentage & Discount Calculator (en-percent.js) — MoaTool English
 *
 * Every calculation runs in the browser only. Nothing is uploaded or stored.
 *  - discount:  discount = price × rate ÷ 100, final = price − discount − extra
 *  - percent-of: result = total × rate ÷ 100
 *  - change:    change % = (after − before) ÷ before × 100
 *  - reverse:   whole = part ÷ rate × 100
 *  - margin:    price = cost ÷ (1 − margin% ÷ 100)
 *
 * Dollar amounts are rounded to cents; percentages show up to 2 decimals.
 */
(function (global) {
  'use strict';

  var MODES = [
    { id: 'discount', name: 'Discount price' },
    { id: 'percent-of', name: 'Percent of a number' },
    { id: 'change', name: 'Percentage change' },
    { id: 'reverse', name: 'Reverse percentage' },
    { id: 'margin', name: 'Target margin price' }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/[$,%\s]/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function validNonNegative(n) {
    return isFinite(n) && n >= 0;
  }

  /** What is rate% of total? (pure) */
  function percentOf(total, rate) {
    if (!validNonNegative(total)) return { error: 'Enter a total value of 0 or more.' };
    if (!validNonNegative(rate)) return { error: 'Enter a percentage of 0 or more.' };
    var result = total * rate / 100;
    return { mode: 'percent-of', total: total, rate: rate, result: result, rest: total - result };
  }

  /** Discount price (pure) */
  function discount(price, rate, extra) {
    if (!validNonNegative(price)) return { error: 'Enter a price of 0 or more.' };
    if (!validNonNegative(rate) || rate > 100) return { error: 'Enter a discount rate between 0 and 100.' };
    var ex = validNonNegative(extra) ? extra : NaN;
    if (!isFinite(ex)) return { error: 'Enter an extra discount of 0 or more.' };
    var discountAmt = price * rate / 100;
    var finalPrice = price - discountAmt - ex;
    if (finalPrice < -1e-9) return { error: 'The extra discount is larger than the discounted price.' };
    if (finalPrice < 0) finalPrice = 0;
    var saved = discountAmt + ex;
    var effectiveRate = price > 0 ? saved / price * 100 : 0;
    return {
      mode: 'discount',
      price: price,
      rate: rate,
      extra: ex,
      discountAmt: discountAmt,
      finalPrice: finalPrice,
      saved: saved,
      effectiveRate: effectiveRate
    };
  }

  /** Percentage change (pure) */
  function change(before, after) {
    if (!validNonNegative(before)) return { error: 'Enter the starting value as a number of 0 or more.' };
    if (!validNonNegative(after)) return { error: 'Enter the ending value as a number of 0 or more.' };
    if (before === 0) return { error: 'Percentage change cannot be calculated when the starting value is 0.' };
    var diff = after - before;
    var ratePct = diff / before * 100;
    var direction = diff > 0 ? 'Increase' : (diff < 0 ? 'Decrease' : 'No change');
    return { mode: 'change', before: before, after: after, diff: diff, ratePct: ratePct, direction: direction };
  }

  /** Reverse percentage (pure) */
  function reverse(part, rate) {
    if (!validNonNegative(part)) return { error: 'Enter the part value as a number of 0 or more.' };
    if (!isFinite(rate) || rate <= 0) return { error: 'Enter a percentage greater than 0.' };
    var whole = part / rate * 100;
    return { mode: 'reverse', part: part, rate: rate, whole: whole, remainder: whole - part };
  }

  /** Target margin price (pure) */
  function margin(cost, marginPct) {
    if (!validNonNegative(cost)) return { error: 'Enter a cost of 0 or more.' };
    if (!validNonNegative(marginPct) || marginPct >= 100) {
      return { error: 'Enter a target margin between 0 and 100 (not including 100).' };
    }
    var rawPrice = cost / (1 - marginPct / 100);
    var price = Math.round(rawPrice * 100) / 100;
    return {
      mode: 'margin',
      cost: cost,
      marginPct: marginPct,
      rawPrice: rawPrice,
      price: price,
      marginAmt: price - cost
    };
  }

  /** Unified compute (pure) — shared by the UI and tests */
  function compute(input) {
    input = input || {};
    var mode = input.mode || 'discount';
    if (mode === 'percent-of') return percentOf(toNumber(input.total), toNumber(input.rate));
    if (mode === 'discount') {
      var extra = (input.extra === '' || input.extra === undefined || input.extra === null) ? 0 : input.extra;
      return discount(toNumber(input.price), toNumber(input.rate), toNumber(extra));
    }
    if (mode === 'change') return change(toNumber(input.before), toNumber(input.after));
    if (mode === 'reverse') return reverse(toNumber(input.part), toNumber(input.rate));
    if (mode === 'margin') return margin(toNumber(input.cost), toNumber(input.margin));
    return { error: 'Choose a calculation type.' };
  }

  // ---------- display helpers ----------
  function fmtMoney(n) {
    var v = Math.round(n * 100) / 100;
    if (v === 0) v = 0;
    var neg = v < 0 ? '-' : '';
    return neg + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtPct(n) {
    var v = Number(n);
    if (v === 0) v = 0;
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%';
  }

  function fmtNum(n) {
    var v = Number(n);
    if (v === 0) v = 0;
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function siteBase() {
    var cfg = global.SITE_CONFIG || {};
    var url = (typeof cfg.siteUrl === 'string' && cfg.siteUrl) ? cfg.siteUrl : 'https://phj1212ky.github.io';
    return url.replace(/\/+$/, '');
  }

  /** Plain-text summary (for the Copy result button) */
  function summaryText(r) {
    if (!r || r.error) return '';
    switch (r.mode) {
      case 'discount':
        return 'Price ' + fmtMoney(r.price) + ' · ' + fmtPct(r.rate) + ' off → final ' + fmtMoney(r.finalPrice) +
          ' (discount ' + fmtMoney(r.discountAmt) + (r.extra > 0 ? ' + extra ' + fmtMoney(r.extra) : '') + ')';
      case 'percent-of':
        return fmtPct(r.rate) + ' of ' + fmtNum(r.total) + ' = ' + fmtNum(r.result) + ' (remainder ' + fmtNum(r.rest) + ')';
      case 'change':
        return fmtNum(r.before) + ' → ' + fmtNum(r.after) + ' : ' + r.direction + ' of ' + fmtPct(Math.abs(r.ratePct)) +
          ' (' + (r.diff > 0 ? '+' : '') + fmtNum(r.diff) + ')';
      case 'reverse':
        return fmtNum(r.part) + ' is ' + fmtPct(r.rate) + ' of the whole → whole ' + fmtNum(r.whole) + ' (remainder ' + fmtNum(r.remainder) + ')';
      case 'margin':
        return 'Cost ' + fmtMoney(r.cost) + ' · target margin ' + fmtPct(r.marginPct) + ' → selling price ' + fmtMoney(r.price) +
          ' (margin ' + fmtMoney(r.marginAmt) + ')';
      default:
        return '';
    }
  }

  function render(r) {
    var box = document.getElementById('percent-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check your input</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    switch (r.mode) {
      case 'discount': {
        var extraNote = r.extra > 0 ? ' · extra discount ' + fmtMoney(r.extra) : '';
        html += '<div class="result-badge free" id="result-badge">' + fmtPct(r.rate) + ' off</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">Final price after discount</span>';
        html += '  <span class="result-value" id="out-main">' + fmtMoney(r.finalPrice) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtMoney(r.price) + ' at ' + fmtPct(r.rate) + ' off → you save ' +
          fmtMoney(r.discountAmt) + extraNote + ' · effective discount ' + fmtPct(r.effectiveRate) + '</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">Discount amount</div><div class="stat-value" id="out-discount">' + fmtMoney(r.discountAmt) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Final price</div><div class="stat-value" id="out-final">' + fmtMoney(r.finalPrice) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Total saved</div><div class="stat-value" id="out-saved">' + fmtMoney(r.saved) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Effective discount</div><div class="stat-value" id="out-effective">' + fmtPct(r.effectiveRate) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>Discount</strong> = price ' + fmtMoney(r.price) + ' × ' + fmtPct(r.rate) + ' = <strong>' + fmtMoney(r.discountAmt) + '</strong><br>' +
          '<strong>Final price</strong> = price ' + fmtMoney(r.price) + ' − discount ' + fmtMoney(r.discountAmt) + (r.extra > 0 ? ' − extra ' + fmtMoney(r.extra) : '') + ' = <strong>' + fmtMoney(r.finalPrice) + '</strong></div>';
        break;
      }
      case 'percent-of':
        html += '<div class="result-badge free" id="result-badge">' + fmtPct(r.rate) + ' of ' + fmtNum(r.total) + '</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">' + escapeHtml(fmtPct(r.rate)) + ' of ' + escapeHtml(fmtNum(r.total)) + '</span>';
        html += '  <span class="result-value" id="out-main">' + fmtNum(r.result) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtNum(r.total) + ' × ' + fmtPct(r.rate) + ' = ' + fmtNum(r.result) + ' · remainder ' + fmtNum(r.rest) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">' + escapeHtml(fmtPct(r.rate)) + ' of the total</div><div class="stat-value" id="out-result">' + fmtNum(r.result) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Remainder (' + escapeHtml(fmtPct(100 - r.rate)) + ')</div><div class="stat-value" id="out-rest">' + fmtNum(r.rest) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>' + fmtPct(r.rate) + ' of ' + fmtNum(r.total) + '</strong> = ' + fmtNum(r.total) + ' × ' + fmtPct(r.rate) + ' ÷ 100 = <strong>' + fmtNum(r.result) + '</strong></div>';
        break;
      case 'change': {
        var neg = r.diff < 0 ? ' neg' : (r.diff > 0 ? ' pos' : '');
        var badgeClass = r.diff > 0 ? 'taxed' : 'free';
        html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + r.direction + '</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">Percentage change</span>';
        html += '  <span class="result-value' + neg + '" id="out-main">' + (r.diff > 0 ? '+' : '') + fmtPct(r.ratePct) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtNum(r.before) + ' → ' + fmtNum(r.after) + ' · ' + r.direction + ' of ' + fmtNum(Math.abs(r.diff)) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">Change</div><div class="stat-value' + neg + '" id="out-diff">' + (r.diff > 0 ? '+' : '') + fmtNum(r.diff) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Percentage change</div><div class="stat-value' + neg + '" id="out-rate">' + (r.diff > 0 ? '+' : '') + fmtPct(r.ratePct) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>Change %</strong> = (after ' + fmtNum(r.after) + ' − before ' + fmtNum(r.before) + ') ÷ before ' + fmtNum(r.before) + ' × 100 = <strong>' + fmtPct(r.ratePct) + '</strong></div>';
        break;
      }
      case 'reverse':
        html += '<div class="result-badge free" id="result-badge">Reverse percentage</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">Whole value</span>';
        html += '  <span class="result-value" id="out-main">' + fmtNum(r.whole) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">If ' + fmtNum(r.part) + ' is ' + fmtPct(r.rate) + ' of the whole, the whole is ' + fmtNum(r.whole) + ' · remainder ' + fmtNum(r.remainder) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">Whole value</div><div class="stat-value" id="out-whole">' + fmtNum(r.whole) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Remainder</div><div class="stat-value" id="out-remainder">' + fmtNum(r.remainder) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>Whole</strong> = part ' + fmtNum(r.part) + ' ÷ ' + fmtPct(r.rate) + ' × 100 = <strong>' + fmtNum(r.whole) + '</strong></div>';
        break;
      case 'margin':
        html += '<div class="result-badge free" id="result-badge">Target selling price</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">Selling price for a ' + escapeHtml(fmtPct(r.marginPct)) + ' margin</span>';
        html += '  <span class="result-value" id="out-main">' + fmtMoney(r.price) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">To keep a ' + fmtPct(r.marginPct) + ' margin on a ' + fmtMoney(r.cost) + ' cost, sell at ' + fmtMoney(r.price) + ' or more</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">Target selling price</div><div class="stat-value" id="out-target-price">' + fmtMoney(r.price) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">Margin amount</div><div class="stat-value" id="out-margin-amount">' + fmtMoney(r.marginAmt) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>Selling price</strong> = cost ' + fmtMoney(r.cost) + ' ÷ (1 − ' + fmtPct(r.marginPct) + ' ÷ 100) = <strong>' + fmtMoney(r.price) + '</strong> (rounded to the cent)</div>';
        break;
    }
    html += '<div class="note-box" id="out-note">Your inputs are never sent to a server — everything is calculated in this browser. Dollar amounts are rounded to the cent.</div>';
    global.MOA_RESULT_DATA = function () {
      var d;
      if (r.mode === 'discount') {
        d = {
          subtitle: 'Price ' + fmtMoney(r.price) + ' · ' + fmtPct(r.rate) + ' off' + (r.extra > 0 ? ' · extra ' + fmtMoney(r.extra) : ''),
          main: { label: 'Final price', value: fmtMoney(r.finalPrice), note: 'Effective discount ' + fmtPct(r.effectiveRate) },
          items: [
            { label: 'Original price', value: fmtMoney(r.price) },
            { label: 'Discount', value: fmtMoney(r.discountAmt) },
            { label: 'Final price', value: fmtMoney(r.finalPrice), emphasis: true }
          ]
        };
      } else if (r.mode === 'percent-of') {
        d = {
          subtitle: fmtPct(r.rate) + ' of ' + fmtNum(r.total),
          main: { label: fmtPct(r.rate) + ' of ' + fmtNum(r.total), value: fmtNum(r.result), note: 'Remainder ' + fmtNum(r.rest) },
          items: [
            { label: 'Total', value: fmtNum(r.total) },
            { label: 'Percent', value: fmtPct(r.rate) },
            { label: 'Result', value: fmtNum(r.result), emphasis: true }
          ]
        };
      } else if (r.mode === 'change') {
        d = {
          subtitle: fmtNum(r.before) + ' → ' + fmtNum(r.after) + ' · ' + r.direction,
          main: { label: 'Percentage change', value: (r.diff > 0 ? '+' : '') + fmtPct(r.ratePct), note: fmtNum(r.before) + ' → ' + fmtNum(r.after) },
          items: [
            { label: 'Starting value', value: fmtNum(r.before) },
            { label: 'Ending value', value: fmtNum(r.after) },
            { label: 'Change', value: (r.diff > 0 ? '+' : '') + fmtNum(r.diff) },
            { label: 'Percentage change', value: (r.diff > 0 ? '+' : '') + fmtPct(r.ratePct), emphasis: true }
          ]
        };
      } else if (r.mode === 'reverse') {
        d = {
          subtitle: fmtNum(r.part) + ' is ' + fmtPct(r.rate) + ' of the whole',
          main: { label: 'Whole value', value: fmtNum(r.whole), note: 'Remainder ' + fmtNum(r.remainder) },
          items: [
            { label: 'Part', value: fmtNum(r.part) },
            { label: 'Percent', value: fmtPct(r.rate) },
            { label: 'Whole', value: fmtNum(r.whole), emphasis: true }
          ]
        };
      } else {
        d = {
          subtitle: 'Cost ' + fmtMoney(r.cost) + ' · target margin ' + fmtPct(r.marginPct),
          main: { label: 'Target selling price', value: fmtMoney(r.price), note: 'Margin ' + fmtMoney(r.marginAmt) },
          items: [
            { label: 'Cost', value: fmtMoney(r.cost) },
            { label: 'Margin amount', value: fmtMoney(r.marginAmt) },
            { label: 'Selling price', value: fmtMoney(r.price), emphasis: true }
          ]
        };
      }
      d.locale = 'en';
      d.brand = 'MoaTool';
      d.theme = 'finance';
      d.badge = 'Finance';
      d.toolId = 'en-percentage-calculator';
      d.title = 'Percentage & Discount Calculator';
      d.url = siteBase() + '/en/percentage-calculator/';
      d.footnote = 'Estimate only · rounded to the cent';
      return d;
    };
    box.innerHTML = html;
  }

  // ---------- DOM wiring ----------
  function initDom() {
    var form = document.getElementById('percent-form');
    if (!form) return;
    var modeSel = document.getElementById('percent-mode');
    if (!modeSel) return;

    var panels = form.querySelectorAll('[data-mode-panel]');
    var resetBtn = document.getElementById('percent-reset');
    var exampleBtn = document.getElementById('percent-example');
    var copyBtn = document.getElementById('percent-copy');

    // Filled only by the "example" button. The initial state and Reset leave every field blank (results 0).
    var DEFAULTS = {
      discount: { price: '120', rate: '25', extra: '0' },
      'percent-of': { total: '250', rate: '15' },
      change: { before: '100', after: '125' },
      reverse: { part: '75', rate: '30' },
      margin: { cost: '40', margin: '30' }
    };

    var ZERO = {
      discount: { label: 'Final price after discount', value: '$0.00', hint: 'Enter a price and discount rate to calculate the final price.',
        stats: [['Discount amount', '$0.00'], ['Final price', '$0.00'], ['Effective discount', '0%']] },
      'percent-of': { label: 'Result', value: '0', hint: 'Enter a total and a percentage to calculate the portion.',
        stats: [['Result', '0'], ['Remainder', '0']] },
      change: { label: 'Percentage change', value: '0%', hint: 'Enter the before and after values to calculate the percentage change.',
        stats: [['Change', '0'], ['Percentage change', '0%']] },
      reverse: { label: 'Whole value', value: '0', hint: 'Enter a part and its percentage to find the whole.',
        stats: [['Whole value', '0'], ['Remainder', '0']] },
      margin: { label: 'Selling price', value: '$0.00', hint: 'Enter a cost and target margin to calculate the selling price.',
        stats: [['Selling price', '$0.00'], ['Margin amount', '$0.00']] }
    };

    function isBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === ''; }

    function zeroIfBlank(v) { return isBlank(v) ? '0' : v; }

    // 비어 있는 필드는 0으로 계산합니다. 0이면 계산할 수 없는 기준값만 입력 전(0 결과)으로 봅니다.
    function isPristine(input) {
      if (input.mode === 'discount') return isBlank(input.price);
      if (input.mode === 'percent-of') return isBlank(input.total);
      if (input.mode === 'change') return isBlank(input.before);
      if (input.mode === 'reverse') return isBlank(input.part) || isBlank(input.rate);
      if (input.mode === 'margin') return isBlank(input.cost);
      return true;
    }

    var FIELD_IDS = {
      discount: { price: 'disc-price', rate: 'disc-rate', extra: 'disc-extra' },
      'percent-of': { total: 'pof-total', rate: 'pof-rate' },
      change: { before: 'chg-before', after: 'chg-after' },
      reverse: { part: 'rev-part', rate: 'rev-rate' },
      margin: { cost: 'mar-cost', margin: 'mar-margin' }
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        var on = p.getAttribute('data-mode-panel') === mode;
        p.hidden = !on;
      });
    }

    function readInputs() {
      var mode = modeSel.value;
      if (mode === 'discount') {
        return { mode: mode, price: document.getElementById('disc-price').value, rate: zeroIfBlank(document.getElementById('disc-rate').value), extra: document.getElementById('disc-extra').value };
      }
      if (mode === 'percent-of') {
        return { mode: mode, total: document.getElementById('pof-total').value, rate: zeroIfBlank(document.getElementById('pof-rate').value) };
      }
      if (mode === 'change') {
        return { mode: mode, before: document.getElementById('chg-before').value, after: zeroIfBlank(document.getElementById('chg-after').value) };
      }
      if (mode === 'reverse') {
        return { mode: mode, part: document.getElementById('rev-part').value, rate: document.getElementById('rev-rate').value };
      }
      if (mode === 'margin') {
        return { mode: mode, cost: document.getElementById('mar-cost').value, margin: zeroIfBlank(document.getElementById('mar-margin').value) };
      }
      return { mode: mode };
    }

    var lastResult = null;

    function calculate() {
      var input = readInputs();
      if (isPristine(input)) {
        lastResult = null;
        MoaZero.show(document.getElementById('percent-result'), ZERO[input.mode] || ZERO.discount);
        return;
      }
      var r = compute(input);
      lastResult = r;
      render(r);
    }

    function applyDefaults(mode) {
      var d = DEFAULTS[mode] || {};
      Object.keys(d).forEach(function (key) {
        setField(FIELD_IDS[mode][key], d[key]);
      });
    }

    modeSel.addEventListener('change', function () {
      showPanel(modeSel.value);
      calculate();
    });

    form.addEventListener('input', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        modeSel.value = 'discount';
        showPanel('discount');
        calculate();
      });
    }

    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyDefaults(modeSel.value);
        calculate();
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = summaryText(lastResult);
        var label = 'Copy result';
        function done(ok) {
          copyBtn.textContent = ok ? 'Copied' : 'Copy failed';
          setTimeout(function () { copyBtn.textContent = label; }, 1500);
        }
        if (!text) { done(false); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else {
          done(false);
        }
      });
    }

    showPanel(modeSel.value);
    calculate();
  }

  global.MoaEnPercent = {
    MODES: MODES,
    percentOf: percentOf,
    discount: discount,
    change: change,
    reverse: reverse,
    margin: margin,
    compute: compute,
    summaryText: summaryText,
    fmtMoney: fmtMoney
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
