/*
 * Loan & Mortgage Payment Calculator (en-loan.js) — MoaTool English
 *
 * Everything runs in the browser only; no inputs leave the page.
 *  - Equal payment (amortizing): A = P × r × (1+r)^n ÷ ((1+r)^n − 1), r = annual rate ÷ 12 ÷ 100
 *  - Equal principal: monthly principal = P ÷ n, k-th interest = (P − (k−1)×P÷n) × r,
 *    total interest = P × r × (n+1) ÷ 2
 *  - Interest-only (bullet): monthly interest = P × r, principal repaid at maturity,
 *    total interest = P × r × n
 *
 * Dollar amounts are rounded to the cent; rates show up to 2 decimals.
 */
(function (global) {
  'use strict';

  var METHODS = [
    { id: 'equal-payment', name: 'Equal payment (amortizing)', shortName: 'Equal payment' },
    { id: 'equal-principal', name: 'Equal principal', shortName: 'Equal principal' },
    { id: 'bullet', name: 'Interest-only (bullet)', shortName: 'Interest-only' }
  ];

  var MAX_MONTHS = 600; // 50 years

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/[$,%\s]/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function validate(principal, ratePct, months) {
    if (!isFinite(principal) || principal <= 0) return 'Enter a loan amount greater than 0.';
    if (!isFinite(ratePct) || ratePct < 0 || ratePct > 100) return 'Enter an annual interest rate between 0 and 100%.';
    if (!isFinite(months) || months < 1 || months > MAX_MONTHS || Math.floor(months) !== months) {
      return 'Enter a loan term between 1 and ' + MAX_MONTHS + ' months (whole months).';
    }
    return null;
  }

  function monthlyRate(ratePct) {
    return ratePct / 100 / 12;
  }

  /** Equal payment (amortizing) (pure) */
  function equalPayment(principal, ratePct, months) {
    var err = validate(principal, ratePct, months);
    if (err) return { error: err };
    var r = monthlyRate(ratePct);
    var payment;
    if (r === 0) {
      payment = principal / months;
    } else {
      var pow = Math.pow(1 + r, months);
      payment = principal * r * pow / (pow - 1);
    }
    var totalPayment = r === 0 ? principal : payment * months;
    return {
      method: 'equal-payment',
      principal: principal,
      ratePct: ratePct,
      months: months,
      monthlyPayment: payment,
      firstPayment: payment,
      lastPayment: payment,
      totalInterest: totalPayment - principal,
      totalPayment: totalPayment
    };
  }

  /** Equal principal (pure) */
  function equalPrincipal(principal, ratePct, months) {
    var err = validate(principal, ratePct, months);
    if (err) return { error: err };
    var r = monthlyRate(ratePct);
    var principalPart = principal / months;
    var firstInterest = principal * r;
    var lastInterest = principalPart * r;
    var totalInterest = principal * r * (months + 1) / 2;
    return {
      method: 'equal-principal',
      principal: principal,
      ratePct: ratePct,
      months: months,
      monthlyPrincipal: principalPart,
      firstPayment: principalPart + firstInterest,
      lastPayment: principalPart + lastInterest,
      firstInterest: firstInterest,
      lastInterest: lastInterest,
      totalInterest: totalInterest,
      totalPayment: principal + totalInterest
    };
  }

  /** Interest-only (bullet) (pure) */
  function bullet(principal, ratePct, months) {
    var err = validate(principal, ratePct, months);
    if (err) return { error: err };
    var r = monthlyRate(ratePct);
    var monthlyInterest = principal * r;
    var totalInterest = monthlyInterest * months;
    return {
      method: 'bullet',
      principal: principal,
      ratePct: ratePct,
      months: months,
      monthlyInterest: monthlyInterest,
      monthlyPayment: monthlyInterest,
      firstPayment: monthlyInterest,
      lastPayment: principal + monthlyInterest,
      totalInterest: totalInterest,
      totalPayment: principal + totalInterest
    };
  }

  /** Unified compute (pure) — shared by the UI and tests */
  function compute(input) {
    input = input || {};
    var method = input.method || 'equal-payment';
    var principal = toNumber(input.principal);
    var ratePct = toNumber(input.ratePct !== undefined ? input.ratePct : input.rate);
    var months = toNumber(input.months);
    if (method === 'equal-payment') return equalPayment(principal, ratePct, months);
    if (method === 'equal-principal') return equalPrincipal(principal, ratePct, months);
    if (method === 'bullet') return bullet(principal, ratePct, months);
    return { error: 'Choose a repayment method.' };
  }

  /** Amortization schedule (pure) */
  function schedule(method, principal, ratePct, months) {
    var result = compute({ method: method, principal: principal, ratePct: ratePct, months: months });
    if (result.error) return result;
    var r = monthlyRate(ratePct);
    var rows = [];
    var balance = principal;
    var i;
    if (method === 'equal-payment') {
      var payment = result.monthlyPayment;
      for (i = 1; i <= months; i++) {
        var interest = balance * r;
        var principalPart = payment - interest;
        if (i === months) {
          principalPart = balance;
          payment = principalPart + interest;
        }
        balance = balance - principalPart;
        if (balance < 1e-6) balance = 0;
        rows.push({ no: i, payment: payment, interest: interest, principalPart: principalPart, balance: balance });
      }
    } else if (method === 'equal-principal') {
      var pPart = principal / months;
      for (i = 1; i <= months; i++) {
        var int2 = balance * r;
        var part2 = i === months ? balance : pPart;
        balance = balance - part2;
        if (balance < 1e-6) balance = 0;
        rows.push({ no: i, payment: part2 + int2, interest: int2, principalPart: part2, balance: balance });
      }
    } else {
      for (i = 1; i <= months; i++) {
        var int3 = principal * r;
        var part3 = i === months ? principal : 0;
        balance = balance - part3;
        rows.push({ no: i, payment: int3 + part3, interest: int3, principalPart: part3, balance: Math.max(0, balance) });
      }
    }
    return { method: method, rows: rows };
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

  function methodName(method) {
    for (var i = 0; i < METHODS.length; i++) {
      if (METHODS[i].id === method) return METHODS[i].name;
    }
    return method;
  }

  function methodShort(method) {
    for (var i = 0; i < METHODS.length; i++) {
      if (METHODS[i].id === method) return METHODS[i].shortName;
    }
    return method;
  }

  /** Plain-text summary (for the Copy result button) */
  function summaryText(r) {
    if (!r || r.error) return '';
    var head = methodShort(r.method) + ' · ' + fmtMoney(r.principal) + ' · ' + fmtPct(r.ratePct) + ' / yr · ' + r.months + ' months';
    if (r.method === 'equal-payment') {
      return head + ' → ' + fmtMoney(r.monthlyPayment) + '/mo · total interest ' + fmtMoney(r.totalInterest) + ' · total repayment ' + fmtMoney(r.totalPayment);
    }
    if (r.method === 'equal-principal') {
      return head + ' → first payment ' + fmtMoney(r.firstPayment) + ' · last payment ' + fmtMoney(r.lastPayment) + ' · total interest ' + fmtMoney(r.totalInterest) + ' · total repayment ' + fmtMoney(r.totalPayment);
    }
    return head + ' → monthly interest ' + fmtMoney(r.monthlyInterest) + ' · final payment ' + fmtMoney(r.lastPayment) + ' · total interest ' + fmtMoney(r.totalInterest) + ' · total repayment ' + fmtMoney(r.totalPayment);
  }

  function scheduleTableHtml(rows) {
    var html = '';
    html += '<div class="table-scroll schedule-scroll"><table class="info schedule" id="out-schedule-table">';
    html += '<thead><tr><th scope="col">#</th><th scope="col">Payment</th><th scope="col">Interest</th><th scope="col">Principal</th><th scope="col">Balance</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<tr' + (i >= 12 ? ' class="extra-row" hidden' : '') + '><td>' + row.no + '</td><td>' + fmtMoney(row.payment) + '</td><td>' + fmtMoney(row.interest) +
        '</td><td>' + fmtMoney(row.principalPart) + '</td><td>' + fmtMoney(row.balance) + '</td></tr>';
    }
    html += '</tbody></table></div>';
    if (rows.length > 12) {
      html += '<button type="button" class="btn btn-ghost btn-sm" id="out-schedule-toggle" aria-expanded="false">Show all ' + rows.length + ' payments</button>';
    }
    return html;
  }

  function render(r, sched) {
    var box = document.getElementById('loan-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check your input</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    var badge = methodShort(r.method);
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(badge) + '</div>';

    if (r.method === 'equal-payment') {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">Monthly payment</span>';
      html += '  <span class="result-value" id="out-main">' + fmtMoney(r.monthlyPayment) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">The same payment of ' + fmtMoney(r.monthlyPayment) + ' for ' + r.months + ' months · total interest ' + fmtMoney(r.totalInterest) + '</p>';
      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">Monthly payment</div><div class="stat-value" id="out-monthly">' + fmtMoney(r.monthlyPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total interest</div><div class="stat-value" id="out-interest">' + fmtMoney(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total repayment</div><div class="stat-value" id="out-total">' + fmtMoney(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>Monthly payment</strong> = principal ' + fmtMoney(r.principal) + ' × monthly rate ' + fmtPct(r.ratePct / 12) + ' × (1 + monthly rate)<sup>' + r.months + '</sup> ÷ ((1 + monthly rate)<sup>' + r.months + '</sup> − 1) = <strong>' + fmtMoney(r.monthlyPayment) + '</strong><br>' +
        '<strong>Total repayment</strong> = monthly payment × ' + r.months + ' months = ' + fmtMoney(r.totalPayment) + ' · <strong>total interest</strong> ' + fmtMoney(r.totalInterest) + '</div>';
    } else if (r.method === 'equal-principal') {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">First-month payment (highest)</span>';
      html += '  <span class="result-value" id="out-main">' + fmtMoney(r.firstPayment) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">You repay ' + fmtMoney(r.monthlyPrincipal) + ' of principal each month and interest on the remaining balance · last payment ' + fmtMoney(r.lastPayment) + ' · total interest ' + fmtMoney(r.totalInterest) + '</p>';
      html += '<div class="stat-grid">';
      html += '  <div class="stat"><div class="stat-label">First-month payment</div><div class="stat-value" id="out-first">' + fmtMoney(r.firstPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Last-month payment</div><div class="stat-value" id="out-last">' + fmtMoney(r.lastPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total interest</div><div class="stat-value" id="out-interest">' + fmtMoney(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total repayment</div><div class="stat-value" id="out-total">' + fmtMoney(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>Monthly principal</strong> = ' + fmtMoney(r.principal) + ' ÷ ' + r.months + ' months = ' + fmtMoney(r.monthlyPrincipal) + '<br>' +
        '<strong>First-month interest</strong> = principal × monthly rate ' + fmtPct(r.ratePct / 12) + ' = ' + fmtMoney(r.firstInterest) + ' → first payment <strong>' + fmtMoney(r.firstPayment) + '</strong><br>' +
        '<strong>Total interest</strong> = principal × monthly rate × (' + r.months + ' + 1) ÷ 2 = <strong>' + fmtMoney(r.totalInterest) + '</strong></div>';
    } else {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">Monthly interest</span>';
      html += '  <span class="result-value" id="out-main">' + fmtMoney(r.monthlyInterest) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">Pay interest only (' + fmtMoney(r.monthlyInterest) + ') each month and repay the ' + fmtMoney(r.principal) + ' principal at month ' + r.months + ' · total interest ' + fmtMoney(r.totalInterest) + '</p>';
      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">Monthly interest</div><div class="stat-value" id="out-monthly">' + fmtMoney(r.monthlyInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total interest</div><div class="stat-value" id="out-interest">' + fmtMoney(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Final payment (principal + interest)</div><div class="stat-value" id="out-last">' + fmtMoney(r.lastPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">Total repayment</div><div class="stat-value" id="out-total">' + fmtMoney(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>Monthly interest</strong> = principal ' + fmtMoney(r.principal) + ' × monthly rate ' + fmtPct(r.ratePct / 12) + ' = <strong>' + fmtMoney(r.monthlyInterest) + '</strong><br>' +
        '<strong>Total interest</strong> = monthly interest × ' + r.months + ' months = ' + fmtMoney(r.totalInterest) + ' · <strong>final payment</strong> ' + fmtMoney(r.lastPayment) + '</div>';
    }

    html += '<h3 class="schedule-title">Amortization schedule <span class="muted small">(amounts rounded to the cent)</span></h3>';
    html += scheduleTableHtml(sched.rows);
    html += '<div class="note-box" id="out-privacy">Your inputs stay in this browser and are never sent to a server. Real lender payments can differ by a few cents or dollars because of day-count conventions, rounding and fees.</div>';
    var mainLabel = r.method === 'equal-payment' ? 'Monthly payment'
      : (r.method === 'equal-principal' ? 'First-month payment' : 'Monthly interest');
    var mainValue = r.method === 'equal-payment' ? r.monthlyPayment
      : (r.method === 'equal-principal' ? r.firstPayment : r.monthlyInterest);
    global.MOA_RESULT_DATA = function () {
      return {
        locale: 'en',
        brand: 'MoaTool',
        theme: 'finance',
        badge: 'Finance',
        toolId: 'en-loan-calculator',
        title: 'Loan & Mortgage Payment Calculator',
        subtitle: fmtMoney(r.principal) + ' · ' + fmtPct(r.ratePct) + ' / yr · ' + r.months + ' months · ' + methodShort(r.method),
        main: { label: mainLabel, value: fmtMoney(mainValue), note: 'Total repayment ' + fmtMoney(r.totalPayment) },
        items: [
          { label: 'Loan amount', value: fmtMoney(r.principal) },
          { label: 'Total interest', value: fmtMoney(r.totalInterest) },
          { label: 'Total repayment', value: fmtMoney(r.totalPayment), emphasis: true }
        ],
        url: siteBase() + '/en/loan-calculator/',
        footnote: 'Estimate only · actual lender payments may differ'
      };
    };
    box.innerHTML = html;
  }

  // ---------- DOM wiring ----------
  function initDom() {
    var form = document.getElementById('loan-form');
    if (!form) return;
    var methodSel = document.getElementById('loan-method');
    if (!methodSel) return;

    var unitSel = document.getElementById('loan-term-unit');
    var unitLabel = document.getElementById('loan-term-unit-label');
    var resetBtn = document.getElementById('loan-reset');
    var exampleBtn = document.getElementById('loan-example');
    var copyBtn = document.getElementById('loan-copy');

    // Filled only by the "example" button. The initial state and Reset leave every field blank (results 0).
    var DEFAULTS = {
      method: 'equal-payment',
      principal: '300000',
      rate: '6.5',
      term: '30',
      unit: 'year'
    };

    var ZERO = {
      label: 'Monthly payment',
      value: '$0.00',
      hint: 'Enter the loan amount, rate, and term to calculate your monthly payment.',
      stats: [['Monthly payment', '$0.00'], ['Total interest', '$0.00'], ['Total repayment', '$0.00']]
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      var term = toNumber(document.getElementById('loan-term').value);
      var unit = unitSel ? unitSel.value : 'year';
      var months = term === 0 ? 0 : (unit === 'year' ? term * 12 : term);
      var rateEl = document.getElementById('loan-rate');
      var rateRaw = rateEl ? rateEl.value : '';
      return {
        method: methodSel.value,
        principal: document.getElementById('loan-principal').value,
        ratePct: String(rateRaw).trim() === '' ? '0' : rateRaw,
        months: months
      };
    }

    var lastResult = null;

    function calculate() {
      var principalEl = document.getElementById('loan-principal');
      var termEl = document.getElementById('loan-term');
      var principalRaw = principalEl ? principalEl.value : '';
      var termRaw = termEl ? termEl.value : '';
      if (String(principalRaw).trim() === '' || String(termRaw).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('loan-result'), ZERO);
        return;
      }
      var input = readInputs();
      var r = compute(input);
      lastResult = r;
      var sched = r.error ? null : schedule(input.method, toNumber(input.principal), toNumber(input.ratePct), input.months);
      render(r, sched);
      var toggle = document.getElementById('out-schedule-toggle');
      if (toggle) {
        toggle.addEventListener('click', function () {
          var extra = document.querySelectorAll('#out-schedule-table .extra-row');
          var showing = toggle.getAttribute('aria-expanded') === 'true';
          Array.prototype.forEach.call(extra, function (tr) { tr.hidden = showing; });
          toggle.setAttribute('aria-expanded', showing ? 'false' : 'true');
          toggle.textContent = showing ? 'Show all ' + (extra.length + 12) + ' payments' : 'Show fewer payments';
        });
      }
    }

    function syncUnitLabel() {
      if (unitLabel && unitSel) unitLabel.textContent = unitSel.value === 'year' ? 'yrs' : 'mo';
    }

    function applyDefaults() {
      setField('loan-method', DEFAULTS.method);
      setField('loan-principal', DEFAULTS.principal);
      setField('loan-rate', DEFAULTS.rate);
      setField('loan-term', DEFAULTS.term);
      if (unitSel) unitSel.value = DEFAULTS.unit;
      syncUnitLabel();
    }

    if (unitSel) {
      unitSel.addEventListener('change', function () {
        syncUnitLabel();
        calculate();
      });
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
        syncUnitLabel();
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

    syncUnitLabel();
    calculate();
  }

  global.MoaEnLoan = {
    METHODS: METHODS,
    MAX_MONTHS: MAX_MONTHS,
    monthlyRate: monthlyRate,
    equalPayment: equalPayment,
    equalPrincipal: equalPrincipal,
    bullet: bullet,
    compute: compute,
    schedule: schedule,
    summaryText: summaryText,
    fmtMoney: fmtMoney
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
