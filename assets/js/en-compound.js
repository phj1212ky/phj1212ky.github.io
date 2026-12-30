/*
 * Compound Interest & Savings Calculator (en-compound.js) — MoaTool English
 *
 * Everything runs in the browser only; no inputs leave the page.
 *  - Nominal annual rate compounded n times a year → effective annual yield (APY)
 *      APY = (1 + rate ÷ n)^n − 1
 *  - Equivalent monthly rate: r = (1 + APY)^(1/12) − 1
 *  - End-of-month deposits: B(m) = B(m−1) × (1 + r) + monthly deposit
 *      FV = P × (1+r)^N + PMT × ((1+r)^N − 1) ÷ r,  N = years × 12
 *
 * Dollar amounts are rounded to the cent.
 */
(function (global) {
  'use strict';

  var FREQUENCIES = [
    { id: '12', name: 'Monthly', perYear: 12 },
    { id: '4', name: 'Quarterly', perYear: 4 },
    { id: '1', name: 'Annually', perYear: 1 }
  ];

  var MAX_YEARS = 60;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/[$,%\s]/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function findFrequency(id) {
    for (var i = 0; i < FREQUENCIES.length; i++) {
      if (FREQUENCIES[i].id === String(id)) return FREQUENCIES[i];
    }
    return null;
  }

  /** Unified compute (pure) — shared by the UI and tests */
  function compute(input) {
    input = input || {};
    var initial = toNumber(input.initial);
    var monthly = input.monthly === undefined || input.monthly === null || input.monthly === '' ? 0 : toNumber(input.monthly);
    var ratePct = toNumber(input.ratePct !== undefined ? input.ratePct : input.rate);
    var years = toNumber(input.years);
    var freq = findFrequency(input.frequency !== undefined ? input.frequency : '12');

    if (!isFinite(initial) || initial < 0 || initial > 1e12) return { error: 'Enter a starting amount of 0 or more.' };
    if (!isFinite(monthly) || monthly < 0 || monthly > 1e9) return { error: 'Enter a monthly contribution of 0 or more.' };
    if (initial === 0 && monthly === 0) return { error: 'Enter a starting amount or a monthly contribution greater than 0.' };
    if (!isFinite(ratePct) || ratePct < 0 || ratePct > 100) return { error: 'Enter an annual interest rate between 0 and 100%.' };
    if (!isFinite(years) || years < 1 || years > MAX_YEARS || Math.floor(years) !== years) {
      return { error: 'Enter a period between 1 and ' + MAX_YEARS + ' years (whole years).' };
    }
    if (!freq) return { error: 'Choose a compounding frequency.' };

    var periods = freq.perYear;
    var apy = Math.pow(1 + (ratePct / 100) / periods, periods) - 1;
    var monthlyRate = Math.pow(1 + apy, 1 / 12) - 1;
    var months = years * 12;

    var balance = initial;
    var contributions = initial;
    var rows = [];
    for (var m = 1; m <= months; m++) {
      balance = balance * (1 + monthlyRate) + monthly;
      contributions += monthly;
      if (m % 12 === 0) {
        rows.push({
          year: m / 12,
          contributions: contributions,
          interest: balance - contributions,
          balance: balance
        });
      }
    }

    var totalContributions = contributions;
    var totalInterest = balance - totalContributions;
    var interestRatio = totalContributions > 0 ? totalInterest / totalContributions * 100 : 0;

    return {
      initial: initial,
      monthly: monthly,
      ratePct: ratePct,
      years: years,
      months: months,
      frequency: freq.id,
      frequencyName: freq.name,
      periodsPerYear: periods,
      apyPct: apy * 100,
      monthlyRatePct: monthlyRate * 100,
      monthlyRate: monthlyRate,
      balance: balance,
      totalContributions: totalContributions,
      totalInterest: totalInterest,
      interestRatioPct: interestRatio,
      rows: rows
    };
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

  function fmtRate(n) {
    var v = Number(n);
    if (v === 0) v = 0;
    return v.toLocaleString('en-US', { maximumFractionDigits: 4 }) + '%';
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
    return 'Compound interest · ' + fmtMoney(r.initial) + ' start + ' + fmtMoney(r.monthly) + '/mo · ' + fmtPct(r.ratePct) +
      ' · ' + r.years + ' years · ' + r.frequencyName.toLowerCase() + ' compounding' +
      ' → balance ' + fmtMoney(r.balance) + ' · contributions ' + fmtMoney(r.totalContributions) +
      ' · interest ' + fmtMoney(r.totalInterest) + ' · APY ' + fmtRate(r.apyPct);
  }

  function render(r) {
    var box = document.getElementById('compound-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check your input</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badge = r.years + (r.years === 1 ? ' year' : ' years') + ' · ' + r.frequencyName.toLowerCase() + ' compounding';
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">Balance after ' + r.years + (r.years === 1 ? ' year' : ' years') + '</span>';
    html += '  <span class="result-value" id="out-main">' + fmtMoney(r.balance) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">Starting ' + fmtMoney(r.initial) + ' + ' + fmtMoney(r.monthly) + '/month at ' + fmtPct(r.ratePct) +
      ' → <strong>' + fmtMoney(r.totalContributions) + '</strong> contributed and <strong>' + fmtMoney(r.totalInterest) + '</strong> interest earned</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">Starting amount</div><div class="stat-value" id="out-initial">' + fmtMoney(r.initial) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Total contributions</div><div class="stat-value" id="out-contributions">' + fmtMoney(r.totalContributions) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Total interest earned</div><div class="stat-value pos" id="out-interest">' + fmtMoney(r.totalInterest) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Effective annual yield (APY)</div><div class="stat-value" id="out-apy">' + fmtRate(r.apyPct) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>Monthly rate</strong> = (1 + APY ' + fmtRate(r.apyPct) + ')<sup>1/12</sup> − 1 = ' + fmtRate(r.monthlyRatePct) + '<br>' +
      '<strong>Balance</strong> = starting ' + fmtMoney(r.initial) + ' × (1 + ' + fmtRate(r.monthlyRatePct) + ')<sup>' + r.months + '</sup> + ' + fmtMoney(r.monthly) +
      ' × ((1 + ' + fmtRate(r.monthlyRatePct) + ')<sup>' + r.months + '</sup> − 1) ÷ ' + fmtRate(r.monthlyRatePct) + ' = <strong>' + fmtMoney(r.balance) + '</strong></div>';

    html += '<h3 class="schedule-title">Growth by year <span class="muted small">(deposits at the end of each month)</span></h3>';
    html += '<div class="table-scroll schedule-scroll"><table class="info schedule" id="out-schedule-table">';
    html += '<thead><tr><th scope="col">Year</th><th scope="col">Contributions</th><th scope="col">Interest</th><th scope="col">Balance</th></tr></thead><tbody>';
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      html += '<tr><td>' + row.year + '</td><td>' + fmtMoney(row.contributions) + '</td><td>' + fmtMoney(row.interest) + '</td><td>' + fmtMoney(row.balance) + '</td></tr>';
    }
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">Your inputs stay in this browser and are never sent to a server. Actual savings yields depend on the provider, taxes, fees and how withdrawals are timed.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        locale: 'en',
        brand: 'MoaTool',
        theme: 'finance',
        badge: 'Finance',
        toolId: 'en-compound-interest-calculator',
        title: 'Compound Interest & Savings Calculator',
        subtitle: fmtMoney(r.initial) + ' start + ' + fmtMoney(r.monthly) + '/mo · ' + fmtPct(r.ratePct) + ' · ' + r.years + ' years · ' + r.frequencyName.toLowerCase(),
        main: { label: 'Balance after ' + r.years + (r.years === 1 ? ' year' : ' years'), value: fmtMoney(r.balance), note: 'Total interest ' + fmtMoney(r.totalInterest) },
        items: [
          { label: 'Total contributions', value: fmtMoney(r.totalContributions) },
          { label: 'Total interest earned', value: fmtMoney(r.totalInterest), emphasis: true },
          { label: 'Effective annual yield (APY)', value: fmtRate(r.apyPct) }
        ],
        url: siteBase() + '/en/compound-interest-calculator/',
        footnote: 'Estimate only · deposits at end of month'
      };
    };
    box.innerHTML = html;
  }

  // ---------- DOM wiring ----------
  function initDom() {
    var form = document.getElementById('compound-form');
    if (!form) return;

    var resetBtn = document.getElementById('compound-reset');
    var exampleBtn = document.getElementById('compound-example');
    var copyBtn = document.getElementById('compound-copy');

    // Filled only by the "example" button. The initial state and Reset leave every field blank (results 0).
    var DEFAULTS = {
      initial: '10000',
      monthly: '200',
      rate: '7',
      years: '20',
      frequency: '12'
    };

    var ZERO = {
      label: 'Balance after 0 years',
      value: '$0.00',
      hint: 'Enter a starting amount or monthly contribution, an annual rate, and a period to calculate the balance.',
      stats: [['Starting amount', '$0.00'], ['Total contributions', '$0.00'], ['Total interest earned', '$0.00']]
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function zeroIfBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === '' ? '0' : v; }

    function readInputs() {
      return {
        initial: zeroIfBlank(document.getElementById('compound-initial').value),
        monthly: zeroIfBlank(document.getElementById('compound-monthly').value),
        ratePct: zeroIfBlank(document.getElementById('compound-rate').value),
        years: document.getElementById('compound-years').value,
        frequency: document.getElementById('compound-frequency').value
      };
    }

    var lastResult = null;

    function calculate() {
      var initialRaw = document.getElementById('compound-initial').value;
      var monthlyRaw = document.getElementById('compound-monthly').value;
      var yearsRaw = document.getElementById('compound-years').value;
      var blank = function (v) { return String(v === undefined || v === null ? '' : v).trim() === ''; };
      if ((blank(initialRaw) && blank(monthlyRaw)) || blank(yearsRaw)) {
        lastResult = null;
        MoaZero.show(document.getElementById('compound-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('compound-initial', DEFAULTS.initial);
      setField('compound-monthly', DEFAULTS.monthly);
      setField('compound-rate', DEFAULTS.rate);
      setField('compound-years', DEFAULTS.years);
      setField('compound-frequency', DEFAULTS.frequency);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        calculate();
      });
    }

    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyDefaults();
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

    calculate();
  }

  global.MoaEnCompound = {
    FREQUENCIES: FREQUENCIES,
    MAX_YEARS: MAX_YEARS,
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
