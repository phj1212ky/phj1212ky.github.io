/*
 * 대출 이자 계산기 (loan.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 원리금균등: 매월 같은 금액 A = P × r × (1+r)^n ÷ ((1+r)^n − 1), r = 연이율 ÷ 12 ÷ 100
 *  - 원금균등: 매월 원금 = P ÷ n, k번째 이자 = (P − (k−1)×P÷n) × r, 총 이자 = P × r × (n+1) ÷ 2
 *  - 만기일시: 매월 이자 = P × r, 만기에 원금 상환, 총 이자 = P × r × n
 *
 * 금액은 원 단위 반올림, 이자율은 소수 둘째 자리까지 표시합니다.
 */
(function (global) {
  'use strict';

  var METHODS = [
    { id: 'equal-payment', name: '원리금균등상환' },
    { id: 'equal-principal', name: '원금균등상환' },
    { id: 'bullet', name: '만기일시상환' }
  ];

  var MAX_MONTHS = 600; // 50년

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function validate(principal, ratePct, months) {
    if (!isFinite(principal) || principal <= 0) return '대출 원금을 1원 이상의 숫자로 입력하세요.';
    if (!isFinite(ratePct) || ratePct < 0 || ratePct > 100) return '연 이자율은 0~100% 사이로 입력하세요.';
    if (!isFinite(months) || months < 1 || months > MAX_MONTHS || Math.floor(months) !== months) {
      return '대출 기간은 1~' + MAX_MONTHS + '개월 사이의 정수로 입력하세요.';
    }
    return null;
  }

  function monthlyRate(ratePct) {
    return ratePct / 100 / 12;
  }

  /** 원리금균등상환 (순수 함수) */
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

  /** 원금균등상환 (순수 함수) */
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

  /** 만기일시상환 (순수 함수) */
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

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var method = input.method || 'equal-payment';
    var principal = toNumber(input.principal);
    var ratePct = toNumber(input.ratePct !== undefined ? input.ratePct : input.rate);
    var months = toNumber(input.months);
    if (method === 'equal-payment') return equalPayment(principal, ratePct, months);
    if (method === 'equal-principal') return equalPrincipal(principal, ratePct, months);
    if (method === 'bullet') return bullet(principal, ratePct, months);
    return { error: '상환 방식을 선택하세요.' };
  }

  /** 상환 스케줄 (순수 함수) — 회차별 원금·이자·상환액·남은 원금 */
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

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    var v = Math.round(n);
    if (v === 0) v = 0;
    return v.toLocaleString('ko-KR') + '원';
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function methodName(method) {
    for (var i = 0; i < METHODS.length; i++) {
      if (METHODS[i].id === method) return METHODS[i].name;
    }
    return method;
  }

  /** 결과 요약 문장 (복사 버튼용) */
  function summaryText(r) {
    if (!r || r.error) return '';
    var head = methodName(r.method) + ' · 원금 ' + fmtWon(r.principal) + ' · 연 ' + fmtPct(r.ratePct) + ' · ' + r.months + '개월';
    if (r.method === 'equal-payment') {
      return head + ' → 월 ' + fmtWon(r.monthlyPayment) + ' · 총 이자 ' + fmtWon(r.totalInterest) + ' · 총 상환 ' + fmtWon(r.totalPayment);
    }
    if (r.method === 'equal-principal') {
      return head + ' → 첫 달 ' + fmtWon(r.firstPayment) + ' · 마지막 달 ' + fmtWon(r.lastPayment) + ' · 총 이자 ' + fmtWon(r.totalInterest) + ' · 총 상환 ' + fmtWon(r.totalPayment);
    }
    return head + ' → 월 이자 ' + fmtWon(r.monthlyInterest) + ' · 만기 ' + fmtWon(r.lastPayment) + ' · 총 이자 ' + fmtWon(r.totalInterest) + ' · 총 상환 ' + fmtWon(r.totalPayment);
  }

  function scheduleTableHtml(rows) {
    var html = '';
    html += '<div class="table-scroll schedule-scroll"><table class="info schedule" id="out-schedule-table">';
    html += '<thead><tr><th scope="col">회차</th><th scope="col">월 상환액</th><th scope="col">이자</th><th scope="col">원금</th><th scope="col">남은 원금</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<tr' + (i >= 12 ? ' class="extra-row" hidden' : '') + '><td>' + row.no + '</td><td>' + fmtWon(row.payment) + '</td><td>' + fmtWon(row.interest) +
        '</td><td>' + fmtWon(row.principalPart) + '</td><td>' + fmtWon(row.balance) + '</td></tr>';
    }
    html += '</tbody></table></div>';
    if (rows.length > 12) {
      html += '<button type="button" class="btn btn-ghost btn-small" id="out-schedule-toggle" aria-expanded="false">전체 ' + rows.length + '회차 보기</button>';
    }
    return html;
  }

  function render(r, sched) {
    var box = document.getElementById('loan-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    var badge = methodName(r.method);
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(badge) + '</div>';

    if (r.method === 'equal-payment') {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">월 상환액</span>';
      html += '  <span class="result-value" id="out-main">' + fmtWon(r.monthlyPayment) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">매월 같은 금액 ' + fmtWon(r.monthlyPayment) + '을 ' + r.months + '개월 동안 갚습니다 · 총 이자 ' + fmtWon(r.totalInterest) + '</p>';
      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">월 상환액</div><div class="stat-value" id="out-monthly">' + fmtWon(r.monthlyPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 이자</div><div class="stat-value" id="out-interest">' + fmtWon(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 상환액</div><div class="stat-value" id="out-total">' + fmtWon(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>월 상환액</strong> = 원금 ' + fmtWon(r.principal) + ' × 월이율 ' + fmtPct(r.ratePct / 12) + ' × (1 + 월이율)<sup>' + r.months + '</sup> ÷ ((1 + 월이율)<sup>' + r.months + '</sup> − 1) = <strong>' + fmtWon(r.monthlyPayment) + '</strong><br>' +
        '<strong>총 상환액</strong> = 월 상환액 × ' + r.months + '개월 = ' + fmtWon(r.totalPayment) + ' · <strong>총 이자</strong> ' + fmtWon(r.totalInterest) + '</div>';
    } else if (r.method === 'equal-principal') {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">첫 달 상환액 (가장 큼)</span>';
      html += '  <span class="result-value" id="out-main">' + fmtWon(r.firstPayment) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">매월 원금 ' + fmtWon(r.monthlyPrincipal) + '씩 갚고 이자는 남은 원금에 붙습니다 · 마지막 달 ' + fmtWon(r.lastPayment) + ' · 총 이자 ' + fmtWon(r.totalInterest) + '</p>';
      html += '<div class="stat-grid">';
      html += '  <div class="stat"><div class="stat-label">첫 달 상환액</div><div class="stat-value" id="out-first">' + fmtWon(r.firstPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">마지막 달 상환액</div><div class="stat-value" id="out-last">' + fmtWon(r.lastPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 이자</div><div class="stat-value" id="out-interest">' + fmtWon(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 상환액</div><div class="stat-value" id="out-total">' + fmtWon(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>매월 원금</strong> = ' + fmtWon(r.principal) + ' ÷ ' + r.months + '개월 = ' + fmtWon(r.monthlyPrincipal) + '<br>' +
        '<strong>첫 달 이자</strong> = 원금 × 월이율 ' + fmtPct(r.ratePct / 12) + ' = ' + fmtWon(r.firstInterest) + ' → 첫 달 상환액 <strong>' + fmtWon(r.firstPayment) + '</strong><br>' +
        '<strong>총 이자</strong> = 원금 × 월이율 × (' + r.months + ' + 1) ÷ 2 = <strong>' + fmtWon(r.totalInterest) + '</strong></div>';
    } else {
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">매월 이자</span>';
      html += '  <span class="result-value" id="out-main">' + fmtWon(r.monthlyInterest) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">만기까지 매월 이자 ' + fmtWon(r.monthlyInterest) + '만 내고, ' + r.months + '개월째에 원금 ' + fmtWon(r.principal) + '을 함께 갚습니다 · 총 이자 ' + fmtWon(r.totalInterest) + '</p>';
      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">매월 이자</div><div class="stat-value" id="out-monthly">' + fmtWon(r.monthlyInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 이자</div><div class="stat-value" id="out-interest">' + fmtWon(r.totalInterest) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">만기 상환액 (원금 + 이자)</div><div class="stat-value" id="out-last">' + fmtWon(r.lastPayment) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">총 상환액</div><div class="stat-value" id="out-total">' + fmtWon(r.totalPayment) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-formula"><strong>매월 이자</strong> = 원금 ' + fmtWon(r.principal) + ' × 월이율 ' + fmtPct(r.ratePct / 12) + ' = <strong>' + fmtWon(r.monthlyInterest) + '</strong><br>' +
        '<strong>총 이자</strong> = 매월 이자 × ' + r.months + '개월 = ' + fmtWon(r.totalInterest) + ' · <strong>만기 상환액</strong> ' + fmtWon(r.lastPayment) + '</div>';
    }

    html += '<h3 class="schedule-title">상환 스케줄 <span class="muted small">(원 단위 반올림 표시)</span></h3>';
    html += scheduleTableHtml(sched.rows);
    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 실제 금융기관의 상환액은 이자 계산 일수·반올림·수수료에 따라 몇 원에서 수십 원 차이가 날 수 있습니다.</div>';
    var mainLabel = r.method === 'equal-payment' ? '월 상환액'
      : (r.method === 'equal-principal' ? '첫 달 상환액' : '매월 이자');
    var mainValue = r.method === 'equal-payment' ? r.monthlyPayment
      : (r.method === 'equal-principal' ? r.firstPayment : r.monthlyInterest);
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'loan-calculator',
        title: '대출 이자 계산기',
        subtitle: fmtWon(r.principal) + ' · 연 ' + fmtPct(r.ratePct) + ' · ' + r.months + '개월 · ' + methodName(r.method),
        main: { label: mainLabel, value: fmtWon(mainValue), note: '총 상환액 ' + fmtWon(r.totalPayment) },
        items: [
          { label: '대출 원금', value: fmtWon(r.principal) },
          { label: '총 이자', value: fmtWon(r.totalInterest) },
          { label: '총 상환액', value: fmtWon(r.totalPayment), emphasis: true }
        ],
        footnote: '참고용 추정치 · 실제 금융기관 상환액과 차이가 날 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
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

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      method: 'equal-payment',
      principal: '100000000',
      rate: '4.5',
      term: '30',
      unit: 'year'
    };

    var ZERO = {
      label: '월 상환액',
      value: '0원',
      hint: '대출 원금·연 이자율·기간을 입력하면 월 상환액과 총 이자를 바로 계산합니다.',
      stats: [['월 상환액', '0원'], ['총 이자', '0원'], ['총 상환액', '0원']]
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
          toggle.textContent = showing ? '전체 ' + (extra.length + 12) + '회차 보기' : '상환 스케줄 접기';
        });
      }
    }

    function syncUnitLabel() {
      if (unitLabel && unitSel) unitLabel.textContent = unitSel.value === 'year' ? '년' : '개월';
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
        var label = '결과 복사';
        function done(ok) {
          copyBtn.textContent = ok ? '복사됨' : '복사 실패';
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

  global.MoaLoan = {
    METHODS: METHODS,
    MAX_MONTHS: MAX_MONTHS,
    monthlyRate: monthlyRate,
    equalPayment: equalPayment,
    equalPrincipal: equalPrincipal,
    bullet: bullet,
    compute: compute,
    schedule: schedule,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
