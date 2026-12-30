/*
 * 신용카드 할부·수수료 계산기 (installment.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 신용카드 할부(원금 균등 분할 + 매월 초 잔여원금에 월수수료율 적용)
 *      월수수료율 = 연 수수료율(%) ÷ 100 ÷ 12
 *      원금_i = floor(결제 금액 ÷ 개월 수) (마지막 회차는 남은 원금 전액)
 *      잔여원금_i = 결제 금액 − 앞선 회차 원금 합계 (회차 시작 시점)
 *      수수료_i = 원 단위 반올림(잔여원금_i × 월수수료율)
 *      월 납부액_i = 원금_i + 수수료_i
 *      총 할부 수수료 = Σ 수수료_i, 총 상환액 = 결제 금액 + 총 할부 수수료
 *      (균등 분할 시 총 수수료 ≈ 결제 금액 × 월수수료율 × (개월 수 + 1) ÷ 2)
 *  - 무이자 할부: 수수료 0원, 원금만 개월 수로 균등 분할.
 *  - 할부 개월 수는 2~36개월 정수만 허용. 참고용 추정치이며 실제 청구액은 카드사 결제일·일할 계산 등에 따라 달라집니다.
 */
(function (global) {
  'use strict';

  var MIN_MONTHS = 2;
  var MAX_MONTHS = 36;
  var MAX_AMOUNT = 1e12;
  var MAX_RATE = 100;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    var amount = toNumber(input.amount);
    if (!isFinite(amount) || amount <= 0) return { error: '결제 금액을 1원 이상의 숫자로 입력하세요.' };
    if (amount > MAX_AMOUNT) return { error: '결제 금액이 너무 큽니다.' };
    amount = Math.round(amount);

    var months = toNumber(input.months);
    if (!isFinite(months) || Math.floor(months) !== months || months < MIN_MONTHS || months > MAX_MONTHS) {
      return { error: '할부 개월 수를 2~36 사이의 정수로 입력하세요.' };
    }

    var free = !!input.free;
    var rate = 0;
    if (!free) {
      rate = toNumber(input.rate);
      if (!isFinite(rate) || rate < 0 || rate > MAX_RATE) {
        return { error: '연 수수료율을 0~100 사이의 숫자로 입력하세요.' };
      }
    }

    var monthlyRate = rate / 100 / 12;
    var base = Math.floor(amount / months);
    var remaining = amount;
    var totalFee = 0;
    var rows = [];

    for (var i = 1; i <= months; i++) {
      var principalPart = (i < months) ? base : remaining;
      var fee = free ? 0 : Math.round(remaining * monthlyRate);
      var payment = principalPart + fee;
      var after = remaining - principalPart;
      rows.push({
        no: i,
        start: remaining,
        principal: principalPart,
        fee: fee,
        payment: payment,
        after: after
      });
      totalFee += fee;
      remaining = after;
    }

    var total = amount + totalFee;
    var firstPayment = rows[0].payment;
    var lastPayment = rows[months - 1].payment;
    var avgPayment = Math.round(total / months);
    var equalSplitFee = free ? 0 : Math.round(amount * monthlyRate * (months + 1) / 2);

    return {
      amount: amount,
      months: months,
      free: free,
      rate: rate,
      monthlyRate: monthlyRate,
      totalFee: totalFee,
      total: total,
      firstPayment: firstPayment,
      lastPayment: lastPayment,
      avgPayment: avgPayment,
      equalSplitFee: equalSplitFee,
      rows: rows
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtNum(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }

  function fmtPercent(n, digits) {
    if (!isFinite(n)) return '—';
    var p = Math.pow(10, digits === undefined ? 2 : digits);
    return (Math.round(n * p) / p).toLocaleString('ko-KR') + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var rateText = r.free ? '무이자 할부' : ('연 ' + fmtPercent(r.rate, 2) + ' · 월 ' + fmtPercent(r.monthlyRate * 100, 4));
    return r.amount.toLocaleString('ko-KR') + '원 · ' + r.months + '개월 · ' + rateText +
      ' → 첫 회차 월 납부액 ' + fmtWon(r.firstPayment) + ' · 월 평균 ' + fmtWon(r.avgPayment) +
      ' · 총 할부 수수료 ' + fmtWon(r.totalFee) + ' · 총 상환액 ' + fmtWon(r.total);
  }

  function formulaHtml(r) {
    var html = '';
    if (r.free) {
      html += '<strong>무이자 할부</strong> — 수수료 0원, 결제 금액을 ' + r.months + '개월로 균등 분할<br>';
      html += '<strong>월 납부액</strong> = ' + fmtWon(r.amount) + ' ÷ ' + r.months + '개월 = <strong>' + fmtWon(r.avgPayment) + '</strong> (매월 ' + fmtWon(r.lastPayment) + ')';
      return html;
    }
    html += '<strong>월수수료율</strong> = 연 수수료율 ' + fmtPercent(r.rate, 2) + ' ÷ 12 = <strong>' + fmtPercent(r.monthlyRate * 100, 4) + '</strong><br>';
    html += '<strong>총 할부 수수료</strong> = Σ(회차별 잔여원금 × 월수수료율) = <strong>' + fmtWon(r.totalFee) + '</strong>' +
      ' <span class="muted">(참고: 원금 × 월수수료율 × (개월 수 + 1) ÷ 2 = ' + fmtWon(r.equalSplitFee) + ')</span><br>';
    html += '<strong>총 상환액</strong> = 결제 금액 ' + fmtWon(r.amount) + ' + 총 할부 수수료 ' + fmtWon(r.totalFee) + ' = <strong>' + fmtWon(r.total) + '</strong><br>';
    html += '<strong>월 평균 납부액</strong> = ' + fmtWon(r.total) + ' ÷ ' + r.months + '개월 = <strong>' + fmtWon(r.avgPayment) + '</strong>' +
      ' · 첫 회차 ' + fmtWon(r.firstPayment) + ' → 마지막 회차 ' + fmtWon(r.lastPayment);
    return html;
  }

  function scheduleTableHtml(r) {
    var html = '';
    html += '<div class="table-scroll schedule-scroll"><table class="info schedule" id="out-schedule-table">';
    html += '<thead><tr><th scope="col">회차</th><th scope="col">잔여원금</th><th scope="col">원금</th><th scope="col">수수료</th><th scope="col">월 납부액</th><th scope="col">납부 후 잔여</th></tr></thead><tbody>';
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      html += '<tr><td>' + row.no + '</td><td>' + fmtWon(row.start) + '</td><td>' + fmtWon(row.principal) + '</td><td>' + fmtWon(row.fee) +
        '</td><td>' + fmtWon(row.payment) + '</td><td>' + fmtWon(row.after) + '</td></tr>';
    }
    html += '</tbody></table></div>';
    return html;
  }

  function render(r) {
    var box = document.getElementById('inst-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeText = r.free ? '무이자 할부' : ('유이자 할부 · 연 ' + fmtPercent(r.rate, 2));
    var badgeClass = r.free ? 'free' : 'taxed';

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">월 납부액 (첫 회차)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.firstPayment) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + fmtWon(r.amount) + ' · ' + r.months + '개월 · ' +
      (r.free ? '무이자 (수수료 0원)' : '월수수료율 ' + fmtPercent(r.monthlyRate * 100, 4)) +
      ' → 매월 <strong>' + fmtWon(r.firstPayment) + '</strong>에서 <strong>' + fmtWon(r.lastPayment) + '</strong> (평균 <strong>' + fmtWon(r.avgPayment) +
      '</strong>) · 총 수수료 <strong>' + fmtWon(r.totalFee) + '</strong> · 총 상환액 <strong>' + fmtWon(r.total) + '</strong></p>';

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">월 평균 납부액</div><div class="stat-value" id="out-monthly-avg">' + fmtWon(r.avgPayment) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">마지막 회차 납부액</div><div class="stat-value" id="out-monthly-last">' + fmtWon(r.lastPayment) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">총 할부 수수료</div><div class="stat-value ' + (r.totalFee > 0 ? 'neg' : '') + '" id="out-fee">' + fmtWon(r.totalFee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">총 상환액</div><div class="stat-value pos" id="out-total">' + fmtWon(r.total) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<h3 class="schedule-title">회차별 납부표 (' + r.months + '회차)</h3>';
    html += scheduleTableHtml(r);

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 매월 결제일에 1개월 단위로 정규 청구되는 할부(원금 균등 분할 + 매월 초 잔여원금에 월수수료율 적용)를 가정한 <strong>참고용 추정치</strong>입니다. 실제 청구액은 카드사 결제일·첫 청구일의 일할 계산, 카드사별 수수료 계산 방식, 부분 무이자(슬림 할부) 여부에 따라 달라질 수 있습니다.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'installment-calculator',
        title: '신용카드 할부·수수료 계산기',
        subtitle: fmtWon(r.amount) + ' · ' + r.months + '개월 · ' + (r.free ? '무이자' : '연 ' + fmtPercent(r.rate, 2)),
        main: { label: '월 납부액', value: fmtWon(r.firstPayment), note: '평균 ' + fmtWon(r.avgPayment) + ' · 총 상환액 ' + fmtWon(r.total) },
        items: [
          { label: '총 할부 수수료', value: fmtWon(r.totalFee) },
          { label: '총 상환액', value: fmtWon(r.total) },
          { label: '월 납부액 (평균)', value: fmtWon(r.avgPayment), emphasis: true }
        ],
        footnote: '참고용 추정치 · 실제 청구액은 카드사 결제일에 따라 달라질 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    amount: '1200000',
    months: '12',
    rate: '12',
    free: false
  };

  var ZERO = {
    label: '월 납부액 (첫 회차)',
    value: '0원',
    hint: '결제 금액·할부 개월·연 수수료율을 입력하면 월 납부액과 총 수수료를 계산합니다.',
    stats: [['월 평균 납부액', '0원'], ['총 할부 수수료', '0원'], ['총 상환액', '0원']]
  };

  function initDom() {
    var form = document.getElementById('inst-form');
    if (!form) return;

    var amountInput = document.getElementById('inst-amount');
    var monthsInput = document.getElementById('inst-months');
    var rateInput = document.getElementById('inst-rate');
    var freeInput = document.getElementById('inst-free');
    var quickWrap = document.getElementById('inst-quick');
    var resetBtn = document.getElementById('inst-reset');
    var exampleBtn = document.getElementById('inst-example');
    var copyBtn = document.getElementById('inst-copy');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      var rateRaw = rateInput ? rateInput.value : '';
      return {
        amount: amountInput ? amountInput.value : '',
        months: monthsInput ? monthsInput.value : '',
        rate: String(rateRaw).trim() === '' ? '0' : rateRaw,
        free: freeInput ? freeInput.checked : false
      };
    }

    var lastResult = null;

    function syncRateState() {
      if (!rateInput || !freeInput) return;
      rateInput.disabled = !!freeInput.checked;
    }

    function calculate() {
      syncRateState();
      var amountRaw = amountInput ? amountInput.value : '';
      var monthsRaw = monthsInput ? monthsInput.value : '';
      if (String(amountRaw).trim() === '' || String(monthsRaw).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('inst-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('inst-amount', DEFAULTS.amount);
      setField('inst-months', DEFAULTS.months);
      setField('inst-rate', DEFAULTS.rate);
      if (freeInput) freeInput.checked = DEFAULTS.free;
      syncRateState();
    }

    if (quickWrap) {
      quickWrap.addEventListener('click', function (e) {
        var t = e.target;
        while (t && t !== quickWrap && !t.getAttribute('data-inst-months')) t = t.parentNode;
        if (!t || t === quickWrap) return;
        if (monthsInput) monthsInput.value = t.getAttribute('data-inst-months');
        calculate();
        form.dispatchEvent(new Event('input', { bubbles: true }));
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
        syncRateState();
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

    calculate();
  }

  global.MoaInstallment = {
    MIN_MONTHS: MIN_MONTHS,
    MAX_MONTHS: MAX_MONTHS,
    DEFAULTS: DEFAULTS,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
