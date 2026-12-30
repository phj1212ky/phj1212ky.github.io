/*
 * 전월세 전환율 계산기 (rentconversion.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 전월세 전환율(%) = 월세 × 12 ÷ (전세금 − 월세보증금) × 100
 *  - 전세 → 월세: 적정 월세 = (전세금 − 월세보증금) × 전환율(%) ÷ 100 ÷ 12
 *                 (원 단위 반올림)
 *  - 월세 → 전세: 전환 대상 금액 = 월세 × 12 ÷ (전환율(%) ÷ 100) (원 단위 반올림)
 *                 적정 전세금 = 월세보증금 + 전환 대상 금액
 *  - 법정 상한 전환율 = min(연 10%, 한국은행 기준금리 + 2%p)  (주택임대차보호법 제7조의2, 시행령 제9조)
 *      기준금리 3.25%(2026-11-26) → 법정 상한 5.25%
 *      이 상한은 존속 중인 계약에서 보증금을 월세로 '전환'하거나 갱신할 때 적용되고,
 *      새 계약(신규 임대차)에는 적용되지 않습니다.
 *  - 전세대출 비교: 전환 대상 금액을 전세자금대출로 빌렸다고 가정한 월 이자 = 금액 × 금리(%) ÷ 100 ÷ 12
 *      (원금 상환은 빼고 이자만 월세와 비교하는 단순 참고치)
 *  - 참고용 추정치이며 실제 계약 조건과 다를 수 있습니다.
 */
(function (global) {
  'use strict';

  var BASE_RATE = 3.25;       // 한국은행 기준금리 (2026-11-26 기준)
  var STATUTORY_ADD = 2.0;    // 주택임대차보호법 시행령 제9조
  var STATUTORY_CAP = 10.0;   // 연 1할
  var LEGAL_MAX = Math.min(STATUTORY_CAP, BASE_RATE + STATUTORY_ADD);
  var MAX_RATE = 100;
  var MAX_MONEY = 1e14;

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
    var mode = input.mode === 'to-jeonse' ? 'to-jeonse' : 'to-monthly';

    var rate = toNumber(input.rate);
    if (!isFinite(rate) || rate <= 0 || rate > MAX_RATE) {
      return { error: '전환율을 0~100 사이의 숫자로 입력하세요.' };
    }

    var deposit = toNumber(input.deposit);
    if (!isFinite(deposit) || deposit < 0) {
      return { error: '월세 보증금을 0원 이상의 숫자로 입력하세요.' };
    }
    if (deposit > MAX_MONEY) return { error: '월세 보증금이 너무 큽니다.' };
    deposit = Math.round(deposit);

    var loanRate = toNumber(input.loanRate);
    if (!isFinite(loanRate) || loanRate < 0 || loanRate > MAX_RATE) {
      return { error: '전세대출 금리를 0~100 사이의 숫자로 입력하세요.' };
    }

    var overLegal = rate > LEGAL_MAX + 1e-9;

    if (mode === 'to-monthly') {
      var jeonse = toNumber(input.jeonse);
      if (!isFinite(jeonse) || jeonse <= 0) return { error: '전세금을 1원 이상의 숫자로 입력하세요.' };
      if (jeonse > MAX_MONEY) return { error: '전세금이 너무 큽니다.' };
      jeonse = Math.round(jeonse);
      if (deposit >= jeonse) return { error: '월세 보증금은 전세금보다 작아야 합니다.' };

      var converted = jeonse - deposit;
      var monthly = Math.round(converted * rate / 100 / 12);
      var loanMonthly = Math.round(converted * loanRate / 100 / 12);

      return {
        mode: mode,
        rate: rate,
        legalMax: LEGAL_MAX,
        overLegal: overLegal,
        jeonse: jeonse,
        deposit: deposit,
        monthly: monthly,
        converted: converted,
        annualRent: monthly * 12,
        loanAmount: converted,
        loanRate: loanRate,
        loanMonthlyInterest: loanMonthly,
        loanAnnualInterest: Math.round(converted * loanRate / 100),
        diff: monthly - loanMonthly
      };
    }

    var monthlyInput = toNumber(input.monthly);
    if (!isFinite(monthlyInput) || monthlyInput <= 0) return { error: '월세를 1원 이상의 숫자로 입력하세요.' };
    if (monthlyInput > MAX_MONEY) return { error: '월세가 너무 큽니다.' };
    monthlyInput = Math.round(monthlyInput);

    var converted2 = Math.round(monthlyInput * 12 / (rate / 100));
    if (!isFinite(converted2) || converted2 > MAX_MONEY) return { error: '환산 금액이 너무 큽니다. 전환율을 확인하세요.' };
    var jeonse2 = deposit + converted2;
    var loanMonthly2 = Math.round(converted2 * loanRate / 100 / 12);

    return {
      mode: mode,
      rate: rate,
      legalMax: LEGAL_MAX,
      overLegal: overLegal,
      jeonse: jeonse2,
      deposit: deposit,
      monthly: monthlyInput,
      converted: converted2,
      annualRent: monthlyInput * 12,
      loanAmount: converted2,
      loanRate: loanRate,
      loanMonthlyInterest: loanMonthly2,
      loanAnnualInterest: Math.round(converted2 * loanRate / 100),
      diff: monthlyInput - loanMonthly2
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR') + '원';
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
    if (r.mode === 'to-monthly') {
      return '전세 ' + fmtWon(r.jeonse) + ' · 월세 보증금 ' + fmtWon(r.deposit) + ' · 전환율 ' + fmtPercent(r.rate, 2) +
        ' → 적정 월세 ' + fmtWon(r.monthly) + ' (연 ' + fmtWon(r.annualRent) + ')' +
        ' · 전세대출 월 이자 ' + fmtWon(r.loanMonthlyInterest) + ' (' + fmtPercent(r.loanRate, 2) + ')' +
        ' · 월세 − 이자 ' + (r.diff >= 0 ? '+' : '−') + fmtWon(Math.abs(r.diff));
    }
    return '월세 보증금 ' + fmtWon(r.deposit) + ' · 월세 ' + fmtWon(r.monthly) + ' · 전환율 ' + fmtPercent(r.rate, 2) +
      ' → 적정 전세금 ' + fmtWon(r.jeonse) + ' (전환 대상 ' + fmtWon(r.converted) + ')' +
      ' · 전세대출 월 이자 ' + fmtWon(r.loanMonthlyInterest) + ' (' + fmtPercent(r.loanRate, 2) + ')' +
      ' · 월세 − 이자 ' + (r.diff >= 0 ? '+' : '−') + fmtWon(Math.abs(r.diff));
  }

  function formulaHtml(r) {
    var html = '';
    if (r.mode === 'to-monthly') {
      html += '<strong>전환 대상 금액</strong> = 전세금 ' + fmtWon(r.jeonse) + ' − 월세 보증금 ' + fmtWon(r.deposit) +
        ' = <strong>' + fmtWon(r.converted) + '</strong><br>';
      html += '<strong>적정 월세</strong> = 전환 대상 금액 ' + fmtWon(r.converted) + ' × ' + fmtPercent(r.rate, 2) + ' ÷ 12 = <strong>' + fmtWon(r.monthly) + '</strong><br>';
      html += '<strong>연 월세 합계</strong> = ' + fmtWon(r.monthly) + ' × 12 = <strong>' + fmtWon(r.annualRent) + '</strong><br>';
    } else {
      html += '<strong>전환 대상 금액</strong> = 월세 ' + fmtWon(r.monthly) + ' × 12 ÷ ' + fmtPercent(r.rate, 2) +
        ' = <strong>' + fmtWon(r.converted) + '</strong><br>';
      html += '<strong>적정 전세금</strong> = 월세 보증금 ' + fmtWon(r.deposit) + ' + 전환 대상 금액 ' + fmtWon(r.converted) +
        ' = <strong>' + fmtWon(r.jeonse) + '</strong><br>';
      html += '<strong>연 월세 합계</strong> = ' + fmtWon(r.monthly) + ' × 12 = <strong>' + fmtWon(r.annualRent) + '</strong><br>';
    }
    html += '<strong>전세대출 월 이자</strong> = ' + fmtWon(r.loanAmount) + ' × ' + fmtPercent(r.loanRate, 2) + ' ÷ 12 = <strong>' +
      fmtWon(r.loanMonthlyInterest) + '</strong> <span class="muted">(원금 상환 제외, 이자만 비교)</span><br>';
    html += '<strong>법정 상한 전환율</strong> = min(연 10%, 기준금리 ' + fmtPercent(BASE_RATE, 2) + ' + ' + fmtPercent(STATUTORY_ADD, 1) +
      ') = <strong>' + fmtPercent(LEGAL_MAX, 2) + '</strong>' +
      (r.overLegal ? ' <span class="neg-text">→ 입력한 전환율이 법정 상한을 넘습니다</span>' : '');
    return html;
  }

  function compareText(r) {
    var base = r.mode === 'to-monthly' ? '제시된 월세' : '현재 월세';
    if (r.diff > 0) {
      return base + '가 전세대출 월 이자보다 <strong>' + fmtWon(r.diff) + '</strong> 많습니다 (전세대출 이자 부담이 더 작음).';
    }
    if (r.diff < 0) {
      return base + '가 전세대출 월 이자보다 <strong>' + fmtWon(-r.diff) + '</strong> 적습니다 (월세 부담이 더 작음).';
    }
    return base + '와 전세대출 월 이자가 같습니다.';
  }

  function render(r) {
    var box = document.getElementById('rent-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var isMonthly = r.mode === 'to-monthly';
    var badgeText;
    var badgeClass;
    if (r.overLegal) {
      badgeText = (isMonthly ? '전세 → 월세' : '월세 → 전세') + ' · 법정 상한 초과 (' + fmtPercent(r.rate, 2) + ' > ' + fmtPercent(r.legalMax, 2) + ')';
      badgeClass = 'error';
    } else {
      badgeText = (isMonthly ? '전세 → 월세' : '월세 → 전세') + ' · 법정 상한 이내 (' + fmtPercent(r.rate, 2) + ' ≤ ' + fmtPercent(r.legalMax, 2) + ')';
      badgeClass = 'free';
    }

    var mainLabel = isMonthly ? '적정 월세 (전환 시)' : '적정 전세금 (환산 보증금)';
    var mainValue = isMonthly ? r.monthly : r.jeonse;

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + mainLabel + '</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(mainValue) + '</span>';
    html += '</div>';
    if (isMonthly) {
      html += '<p class="result-sub" id="out-summary">전세 <strong>' + fmtWon(r.jeonse) + '</strong>에서 보증금 <strong>' + fmtWon(r.deposit) +
        '</strong>을 남기고 <strong>' + fmtWon(r.converted) + '</strong>을 월세로 전환하면, 전환율 <strong>' + fmtPercent(r.rate, 2) +
        '</strong> 기준 적정 월세는 <strong>' + fmtWon(r.monthly) + '</strong>(연 ' + fmtWon(r.annualRent) + ')입니다.</p>';
    } else {
      html += '<p class="result-sub" id="out-summary">보증금 <strong>' + fmtWon(r.deposit) + '</strong>·월세 <strong>' + fmtWon(r.monthly) +
        '</strong>인 월세 계약을 전환율 <strong>' + fmtPercent(r.rate, 2) + '</strong> 기준 전세로 환산하면 적정 전세금은 <strong>' +
        fmtWon(r.jeonse) + '</strong>입니다.</p>';
    }

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">전환 대상 금액</div><div class="stat-value" id="out-converted">' + fmtWon(r.converted) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">적용 전환율</div><div class="stat-value" id="out-rate">' + fmtPercent(r.rate, 2) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">법정 상한 전환율</div><div class="stat-value" id="out-legal">' + fmtPercent(r.legalMax, 2) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">연 월세 합계</div><div class="stat-value" id="out-annual">' + fmtWon(r.annualRent) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">전세대출 월 이자</div><div class="stat-value" id="out-loan-interest">' + fmtWon(r.loanMonthlyInterest) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">월세 − 대출이자</div><div class="stat-value ' + (r.diff > 0 ? 'neg' : (r.diff < 0 ? 'pos' : '')) +
      '" id="out-diff">' + (r.diff > 0 ? '+' : (r.diff < 0 ? '−' : '')) + fmtWon(Math.abs(r.diff)) + '</div></div>';
    html += '</div>';

    html += '<p class="result-sub" id="out-compare">' + compareText(r) + ' 전세대출 연 이자는 <strong>' + fmtWon(r.loanAnnualInterest) +
      '</strong>(금리 ' + fmtPercent(r.loanRate, 2) + ')입니다.</p>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    if (r.overLegal) {
      html += '<div class="note-box" id="out-legal-warning"><strong>법정 상한 초과</strong> — 주택임대차보호법상 전월세 전환 상한은 연 10%와 기준금리 + 2%p(현재 ' +
        fmtPercent(r.legalMax, 2) + ') 중 낮은 비율입니다. 기존 계약을 갱신하거나 보증금 일부를 월세로 바꾸는 경우 이 상한을 넘는 약정은 임차인에게 불리한 부분이 효력이 없고, 이미 낸 초과분은 반환을 청구할 수 있습니다. 다만 새 임대차 계약(신규 계약)에는 이 상한이 적용되지 않습니다.</div>';
    }

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 공개된 전환율 공식과 기준금리(' +
      fmtPercent(BASE_RATE, 2) + ', 2026-11-26 기준)를 적용한 <strong>참고용 추정치</strong>입니다. 시장 전환율은 지역·주택 유형·시점에 따라 다르고, 전세대출 이자 비교는 원금 상환·대출 한도·보증료를 반영하지 않은 단순 비교입니다.</div>';

    window.MOA_RESULT_DATA = function () {
      var isMonthly = r.mode === 'to-monthly';
      var mainValue = isMonthly ? r.monthly : r.jeonse;
      var mainLabel = isMonthly ? '적정 월세' : '적정 전세금';
      return {
        toolId: 'rent-conversion-calculator',
        title: '전월세 전환율 계산기',
        subtitle: (isMonthly ? '전세 ' + fmtWon(r.jeonse) + ' · 보증금 ' + fmtWon(r.deposit) : '보증금 ' + fmtWon(r.deposit) + ' · 월세 ' + fmtWon(r.monthly)) + ' · 전환율 ' + fmtPercent(r.rate, 2),
        main: { label: mainLabel, value: fmtWon(mainValue), note: isMonthly ? '연 월세 ' + fmtWon(r.annualRent) : '월세 ' + fmtWon(r.monthly) + ' · 보증금 ' + fmtWon(r.deposit) },
        items: [
          { label: '전월세 전환율', value: fmtPercent(r.rate, 2) + (r.overLegal ? ' (법정 상한 초과)' : '') },
          { label: '전세대출 월 이자', value: fmtWon(r.loanMonthlyInterest) },
          { label: '월세 − 대출이자', value: (r.diff > 0 ? '+' : (r.diff < 0 ? '−' : '')) + fmtWon(Math.abs(r.diff)) },
          { label: mainLabel, value: fmtWon(mainValue), emphasis: true }
        ],
        footnote: r.overLegal ? '법정 상한 초과 · 주택임대차보호법상 상한을 확인하세요' : '참고용 추정치 · 전환율은 지역·시점에 따라 다릅니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    mode: 'to-monthly',
    jeonse: '300000000',
    deposit: '100000000',
    monthly: '500000',
    rate: '5.25',
    loanRate: '5.0'
  };

  var ZERO = {
    'to-monthly': {
      label: '적정 월세 (전환 시)', value: '0원',
      hint: '전세금과 전환율을 입력하면 적정 월세를 계산합니다.',
      stats: [['전환 대상 금액', '0원'], ['적용 전환율', '0%'], ['연 월세 합계', '0원'], ['전세대출 월 이자', '0원']]
    },
    'to-jeonse': {
      label: '적정 전세금 (환산 보증금)', value: '0원',
      hint: '보증금·월세와 전환율을 입력하면 적정 전세금을 계산합니다.',
      stats: [['전환 대상 금액', '0원'], ['적용 전환율', '0%'], ['연 월세 합계', '0원'], ['전세대출 월 이자', '0원']]
    }
  };

  function initDom() {
    var form = document.getElementById('rent-form');
    if (!form) return;

    var modeSel = document.getElementById('rent-mode');
    var panels = form.querySelectorAll('[data-mode-panel]');
    var quickWrap = document.getElementById('rent-rate-quick');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-mode-panel') !== mode;
      });
    }

    function zeroIfBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === '' ? '0' : v; }

    function readInputs() {
      var get = function (id) {
        var el = document.getElementById(id);
        return el ? el.value : '';
      };
      return {
        mode: modeSel ? modeSel.value : 'to-monthly',
        jeonse: get('rent-jeonse'),
        deposit: zeroIfBlank(get('rent-deposit')),
        monthly: get('rent-monthly'),
        rate: get('rent-rate'),
        loanRate: zeroIfBlank(get('rent-loan-rate'))
      };
    }

    var lastResult = null;

    function calculate() {
      showPanel(modeSel ? modeSel.value : 'to-monthly');
      var mode = modeSel ? modeSel.value : 'to-monthly';
      var blank = function (v) { return String(v === undefined || v === null ? '' : v).trim() === ''; };
      var rateEl = document.getElementById('rent-rate');
      var mainEl = document.getElementById(mode === 'to-jeonse' ? 'rent-monthly' : 'rent-jeonse');
      if (blank(rateEl ? rateEl.value : '') || blank(mainEl ? mainEl.value : '')) {
        lastResult = null;
        MoaZero.show(document.getElementById('rent-result'), ZERO[mode] || ZERO['to-monthly']);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      if (modeSel) modeSel.value = DEFAULTS.mode;
      setField('rent-jeonse', DEFAULTS.jeonse);
      setField('rent-deposit', DEFAULTS.deposit);
      setField('rent-monthly', DEFAULTS.monthly);
      setField('rent-rate', DEFAULTS.rate);
      setField('rent-loan-rate', DEFAULTS.loanRate);
      showPanel(DEFAULTS.mode);
    }

    if (quickWrap) {
      quickWrap.addEventListener('click', function (e) {
        var t = e.target;
        while (t && t !== quickWrap && !t.getAttribute('data-rent-rate')) t = t.parentNode;
        if (!t || t === quickWrap) return;
        setField('rent-rate', t.getAttribute('data-rent-rate'));
        calculate();
        form.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        showPanel(modeSel.value);
      });
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = document.getElementById('rent-reset');
    var exampleBtn = document.getElementById('rent-example');
    var copyBtn = document.getElementById('rent-copy');

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        modeSel.value = 'to-monthly';
        showPanel('to-monthly');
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

    showPanel(modeSel ? modeSel.value : 'to-monthly');
    calculate();
  }

  global.MoaRent = {
    BASE_RATE: BASE_RATE,
    STATUTORY_ADD: STATUTORY_ADD,
    STATUTORY_CAP: STATUTORY_CAP,
    LEGAL_MAX: LEGAL_MAX,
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
