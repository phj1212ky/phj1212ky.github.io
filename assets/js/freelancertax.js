/*
 * 프리랜서 3.3% 원천징수·실수령액/예상 환급 계산기 (freelancertax.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 사업소득(인적용역) 원천징수: 소득세 3% + 지방소득세 0.3%(소득세의 10%) = 3.3%
 *      계약 금액(세전) → 소득세 = 원 단위 반올림(계약금액 × 3%), 지방소득세 = 원 단위 반올림(계약금액 × 0.3%)
 *      실수령액 = 계약 금액 − 소득세 − 지방소득세
 *      실수령액 역산: 계약 금액 = 실수령액 ÷ (1 − 0.033) = 실수령액 ÷ 0.967 (원 단위 반올림)
 *  - 연간 종합소득세 정산(단순경비율, 2026년 기준)
 *      필요경비 = 연간 총수입 × 단순경비율
 *      사업소득금액 = 연간 총수입 − 필요경비
 *      종합소득공제 = 기본공제(1인 150만 원 × 부양가족 수) + 국민연금·건강보험료 납부액
 *      과세표준 = 사업소득금액 − 종합소득공제
 *      산출세액 = 과세표준 × 기본세율 − 누진공제 (소득세법 제55조, 원 미만 절사)
 *      표준세액공제 = min(70,000원, 산출세액) (소득세법 제59조의4 제5항)
 *      결정세액 = 산출세액 − 표준세액공제, 지방소득세 = 결정세액 × 10% (원 미만 절사)
 *      기납부세액 = 원천징수 소득세(연간 총수입 × 3%) + 지방소득세(연간 총수입 × 0.3%)
 *      예상 환급/추가납부 = 기납부세액 − (결정세액 + 지방소득세)  (양수 = 환급, 음수 = 추가 납부)
 *  - 참고용 추정치이며, 실제 세액은 업종별 경비율·각종 공제·다른 소득 유무에 따라 달라집니다.
 */
(function (global) {
  'use strict';

  var INCOME_TAX_RATE = 0.03;               // 사업소득 원천징수 소득세 3%
  var LOCAL_TAX_RATE = 0.003;               // 지방소득세 0.3% (소득세의 10%)
  var TOTAL_WITHHOLDING_RATE = 0.033;       // 3.3%
  var BASIC_DEDUCTION_PER_PERSON = 1500000; // 기본공제 1인당 150만 원
  var STANDARD_TAX_CREDIT = 70000;          // 종합소득 표준세액공제 7만 원
  var LOCAL_INCOME_TAX_RATE = 0.1;          // 개인지방소득세 10%
  var MAX_AMOUNT = 1e12;
  var MAX_DEPENDENTS = 20;

  // 기본세율 (소득세법 제55조 제1항, 2023년 개정 후 2026년 기준)
  var TAX_BRACKETS = [
    { limit: 14000000, rate: 0.06, deduction: 0 },
    { limit: 50000000, rate: 0.15, deduction: 1260000 },
    { limit: 88000000, rate: 0.24, deduction: 5760000 },
    { limit: 150000000, rate: 0.35, deduction: 15440000 },
    { limit: 300000000, rate: 0.38, deduction: 19940000 },
    { limit: 500000000, rate: 0.40, deduction: 25940000 },
    { limit: 1000000000, rate: 0.42, deduction: 35940000 },
    { limit: Infinity, rate: 0.45, deduction: 65940000 }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function toOptionalNumber(value) {
    if (value === null || value === undefined) return 0;
    if (typeof value === 'string' && value.replace(/,/g, '').trim() === '') return 0;
    return toNumber(value);
  }

  function bracketOf(taxBase) {
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxBase <= TAX_BRACKETS[i].limit) return TAX_BRACKETS[i];
    }
    return TAX_BRACKETS[TAX_BRACKETS.length - 1];
  }

  function floorEps(x) {
    return Math.floor(x + 1e-7);
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var mode = input.mode === 'net' ? 'net' : 'gross';

    var amount = toNumber(mode === 'net' ? input.net : input.gross);
    if (!isFinite(amount) || amount <= 0) {
      return { error: mode === 'net' ? '실수령액을 1원 이상의 숫자로 입력하세요.' : '계약 금액을 1원 이상의 숫자로 입력하세요.' };
    }
    if (amount > MAX_AMOUNT) return { error: '금액이 너무 큽니다.' };

    var annual = toNumber(input.annual);
    if (!isFinite(annual) || annual < 0) return { error: '연간 총수입을 0원 이상의 숫자로 입력하세요.' };
    if (annual > MAX_AMOUNT) return { error: '연간 총수입이 너무 큽니다.' };

    var expenseRate = toNumber(input.expenseRate);
    if (!isFinite(expenseRate) || expenseRate < 0 || expenseRate > 100) {
      return { error: '단순경비율을 0~100 사이의 숫자로 입력하세요.' };
    }

    var dependents = toNumber(input.dependents);
    if (!isFinite(dependents) || Math.floor(dependents) !== dependents || dependents < 1 || dependents > MAX_DEPENDENTS) {
      return { error: '부양가족 수(본인 포함)를 1~20 사이의 정수로 입력하세요.' };
    }

    var insurance = toOptionalNumber(input.insurance);
    if (!isFinite(insurance) || insurance < 0) {
      return { error: '국민연금·건강보험료를 0원 이상의 숫자로 입력하세요.' };
    }
    if (insurance > MAX_AMOUNT) return { error: '국민연금·건강보험료가 너무 큽니다.' };

    // ---- 1) 건별 3.3% 원천징수 ----
    var gross, incomeTax, localTax, net;
    if (mode === 'gross') {
      gross = Math.round(amount);
      incomeTax = Math.round(gross * INCOME_TAX_RATE);
      localTax = Math.round(gross * LOCAL_TAX_RATE);
      net = gross - incomeTax - localTax;
    } else {
      gross = Math.round(amount / (1 - TOTAL_WITHHOLDING_RATE));
      incomeTax = Math.round(gross * INCOME_TAX_RATE);
      localTax = Math.round(gross * LOCAL_TAX_RATE);
      net = gross - incomeTax - localTax;
    }

    // ---- 2) 연간 종합소득세 정산 ----
    var expense = Math.round(annual * expenseRate / 100);
    var businessIncome = Math.max(0, annual - expense);
    var basicDeduction = BASIC_DEDUCTION_PER_PERSON * dependents;
    var totalDeduction = basicDeduction + insurance;
    var taxBase = Math.max(0, businessIncome - totalDeduction);
    var bracket = bracketOf(taxBase);
    var calcTax = taxBase > 0 ? Math.max(0, floorEps(taxBase * bracket.rate - bracket.deduction)) : 0;
    var standardCredit = Math.min(STANDARD_TAX_CREDIT, calcTax);
    var decidedTax = calcTax - standardCredit;
    var annualLocal = floorEps(decidedTax * LOCAL_INCOME_TAX_RATE);
    var prepaidIncome = Math.round(annual * INCOME_TAX_RATE);
    var prepaidLocal = Math.round(annual * LOCAL_TAX_RATE);
    var prepaid = prepaidIncome + prepaidLocal;
    var settled = decidedTax + annualLocal;
    var settlement = prepaid - settled; // 양수 = 환급, 음수 = 추가 납부
    var effectiveRate = annual > 0 ? (settled / annual * 100) : 0;

    return {
      mode: mode,
      amount: amount,
      gross: gross,
      incomeTax: incomeTax,
      localTax: localTax,
      net: net,
      totalWithheld: incomeTax + localTax,
      annual: annual,
      expenseRate: expenseRate,
      expense: expense,
      businessIncome: businessIncome,
      basicDeduction: basicDeduction,
      insurance: insurance,
      totalDeduction: totalDeduction,
      taxBase: taxBase,
      taxRatePct: bracket.rate * 100,
      deduct: bracket.deduction,
      calcTax: calcTax,
      standardCredit: standardCredit,
      decidedTax: decidedTax,
      annualLocal: annualLocal,
      prepaidIncome: prepaidIncome,
      prepaidLocal: prepaidLocal,
      prepaid: prepaid,
      settled: settled,
      settlement: settlement,
      effectiveRate: effectiveRate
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

  function fmtPct(n) {
    if (!isFinite(n)) return '—';
    return (Math.round(n * 10) / 10).toLocaleString('ko-KR') + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function settlementText(r) {
    if (!r || r.error) return '';
    if (r.settlement > 0) return '예상 환급 ' + fmtWon(r.settlement);
    if (r.settlement < 0) return '예상 추가 납부 ' + fmtWon(-r.settlement);
    return '환급·추가 없음';
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var parts = [];
    parts.push('실수령액 ' + fmtWon(r.net));
    parts.push('세전 계약 ' + fmtWon(r.gross));
    parts.push('소득세 ' + fmtWon(r.incomeTax));
    parts.push('지방소득세 ' + fmtWon(r.localTax));
    parts.push('연간 정산: ' + settlementText(r));
    return parts.join(' · ');
  }

  function formulaHtml(r) {
    var html = '';
    if (r.mode === 'net') {
      html += '<strong>세전 계약 금액</strong> = 실수령액 ' + fmtWon(r.amount) + ' ÷ 0.967 = <strong>' + fmtWon(r.gross) + '</strong><br>';
    }
    html += '<strong>소득세(3%)</strong> = ' + fmtWon(r.gross) + ' × 3% = <strong>' + fmtWon(r.incomeTax) + '</strong> · ';
    html += '<strong>지방소득세(0.3%)</strong> = ' + fmtWon(r.gross) + ' × 0.3% = <strong>' + fmtWon(r.localTax) + '</strong><br>';
    html += '<strong>실수령액</strong> = ' + fmtWon(r.gross) + ' − ' + fmtWon(r.incomeTax) + ' − ' + fmtWon(r.localTax) + ' = <strong>' + fmtWon(r.net) + '</strong><br>';
    html += '<strong>필요경비</strong> = 연간 총수입 ' + fmtWon(r.annual) + ' × 단순경비율 ' + fmtPct(r.expenseRate) + ' = ' + fmtWon(r.expense) +
      ' → <strong>사업소득금액 ' + fmtWon(r.businessIncome) + '</strong><br>';
    html += '<strong>과세표준</strong> = ' + fmtWon(r.businessIncome) + ' − 종합소득공제 ' + fmtWon(r.totalDeduction) + ' = ' + fmtWon(r.taxBase) +
      ' → <strong>산출세액 ' + fmtWon(r.calcTax) + '</strong> (' + r.taxRatePct + '% 구간)<br>';
    html += '<strong>결정세액</strong> = 산출세액 ' + fmtWon(r.calcTax) + ' − 표준세액공제 ' + fmtWon(r.standardCredit) + ' = <strong>' + fmtWon(r.decidedTax) +
      '</strong> · 지방소득세 = <strong>' + fmtWon(r.annualLocal) + '</strong><br>';
    html += '<strong>' + settlementText(r) + '</strong> = 기납부세액 ' + fmtWon(r.prepaid) + ' − (결정세액 ' + fmtWon(r.decidedTax) +
      ' + 지방소득세 ' + fmtWon(r.annualLocal) + ')';
    return html;
  }

  function render(r) {
    var box = document.getElementById('fr-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeText, badgeClass, refundClass, refundText;
    if (r.settlement > 0) {
      badgeText = '예상 환급'; badgeClass = 'free'; refundClass = 'pos'; refundText = fmtWon(r.settlement) + ' 환급';
    } else if (r.settlement < 0) {
      badgeText = '예상 추가 납부'; badgeClass = 'taxed'; refundClass = 'neg'; refundText = fmtWon(-r.settlement) + ' 추가 납부';
    } else {
      badgeText = '환급·추가 없음'; badgeClass = 'free'; refundClass = ''; refundText = '0원';
    }

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + badgeText + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">실수령액 (3.3% 원천징수 후)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.net) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' +
      (r.mode === 'net' ? '실수령액 ' + fmtWon(r.amount) + ' 기준 세전 계약 금액 환산 · ' : '') +
      '소득세 <strong>' + fmtWon(r.incomeTax) + '</strong> + 지방소득세 <strong>' + fmtWon(r.localTax) + '</strong> 원천징수 · 연간 정산 <strong>' +
      escapeHtml(settlementText(r)) + '</strong></p>';

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">세전 계약 금액</div><div class="stat-value" id="out-gross">' + fmtWon(r.gross) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">소득세 (3%)</div><div class="stat-value neg" id="out-income-tax">' + fmtWon(r.incomeTax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">지방소득세 (0.3%)</div><div class="stat-value neg" id="out-local-tax">' + fmtWon(r.localTax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">연간 정산 (환급/추가납부)</div><div class="stat-value ' + refundClass + '" id="out-refund">' + escapeHtml(refundText) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<div class="table-wrap"><table class="data" id="out-table"><tbody>';
    html += '<tr><th scope="row">연간 총수입 (수입금액)</th><td id="out-annual">' + fmtWon(r.annual) + '</td></tr>';
    html += '<tr><th scope="row">단순경비율</th><td id="out-expense-rate">' + fmtPct(r.expenseRate) + '</td></tr>';
    html += '<tr><th scope="row">필요경비 (수입금액 × 단순경비율)</th><td id="out-expense">' + fmtWon(r.expense) + '</td></tr>';
    html += '<tr><th scope="row">사업소득금액 (수입금액 − 필요경비)</th><td id="out-business-income">' + fmtWon(r.businessIncome) + '</td></tr>';
    html += '<tr><th scope="row">기본공제 (본인 포함 ' + r.basicDeduction / BASIC_DEDUCTION_PER_PERSON + '명 × 150만 원)</th><td id="out-basic-deduction">' + fmtWon(r.basicDeduction) + '</td></tr>';
    html += '<tr><th scope="row">국민연금·건강보험료 (소득공제)</th><td id="out-insurance">' + fmtWon(r.insurance) + '</td></tr>';
    html += '<tr><th scope="row">종합소득공제 합계</th><td id="out-deduction">' + fmtWon(r.totalDeduction) + '</td></tr>';
    html += '<tr><th scope="row">과세표준 (사업소득금액 − 종합소득공제)</th><td id="out-tax-base">' + fmtWon(r.taxBase) + '</td></tr>';
    html += '<tr><th scope="row">적용 세율 (과세표준 구간)</th><td id="out-tax-rate">' + r.taxRatePct + '%</td></tr>';
    html += '<tr><th scope="row">산출세액 (과세표준 × 세율 − 누진공제)</th><td id="out-calc-tax">' + fmtWon(r.calcTax) + '</td></tr>';
    html += '<tr><th scope="row">표준세액공제</th><td id="out-standard-credit">' + fmtWon(r.standardCredit) + '</td></tr>';
    html += '<tr><th scope="row">결정세액 (소득세)</th><td id="out-decided-tax">' + fmtWon(r.decidedTax) + '</td></tr>';
    html += '<tr><th scope="row">지방소득세 (결정세액 × 10%)</th><td id="out-annual-local">' + fmtWon(r.annualLocal) + '</td></tr>';
    html += '<tr><th scope="row">기납부세액 (원천징수 소득세 3% + 지방소득세 0.3%)</th><td id="out-prepaid">' + fmtWon(r.prepaid) + '</td></tr>';
    html += '<tr class="total"><th scope="row">예상 환급 / 추가 납부</th><td id="out-settlement">' + escapeHtml(settlementText(r)) + '</td></tr>';
    html += '<tr><th scope="row">실효세율 (결정세액+지방소득세 ÷ 연간 총수입)</th><td id="out-effective-rate">' + fmtPct(r.effectiveRate) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 사업소득 외 다른 소득이 없고, 업종별 단순경비율·기본공제·국민연금·건강보험료만 반영한 <strong>참고용 추정치</strong>입니다. 실제 종합소득세는 노란우산공제·연금저축·의료비·신용카드 등 추가 공제와 다른 소득에 따라 달라지므로, 5월 신고 전 국세청 홈택스·세무 전문가로 확인하세요.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'freelancer-tax-calculator',
        title: '프리랜서 3.3% 원천징수 계산기',
        subtitle: '세전 ' + fmtWon(r.gross) + ' · 연간 총수입 ' + fmtWon(r.annual) + ' · 경비율 ' + fmtPct(r.expenseRate),
        main: { label: '실수령액', value: fmtWon(r.net), note: '원천징수 3.3% ' + fmtWon(r.totalWithheld) },
        items: [
          { label: '원천징수(3.3%)', value: fmtWon(r.totalWithheld) },
          { label: '실수령액', value: fmtWon(r.net), emphasis: true },
          { label: '연간 종합소득세', value: settlementText(r) }
        ],
        footnote: '참고용 추정치 · 실제 종합소득세는 추가 공제에 따라 달라질 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  var DEFAULTS = {
    mode: 'gross',
    gross: '3000000',
    net: '2901000',
    annual: '30000000',
    expenseRate: '60',
    dependents: '1',
    insurance: '0'
  };

  function initDom() {
    var form = document.getElementById('fr-form');
    if (!form) return;

    var modeSel = document.getElementById('fr-mode');
    var panels = form.querySelectorAll('[data-mode-panel]');
    var grossInput = document.getElementById('fr-gross');
    var netInput = document.getElementById('fr-net');
    var annualInput = document.getElementById('fr-annual');
    var expenseRateInput = document.getElementById('fr-expense-rate');
    var dependentsInput = document.getElementById('fr-dependents');
    var insuranceInput = document.getElementById('fr-insurance');
    var resetBtn = document.getElementById('fr-reset');
    var exampleBtn = document.getElementById('fr-example');
    var copyBtn = document.getElementById('fr-copy');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-mode-panel') !== mode;
      });
    }

    function readInputs() {
      return {
        mode: modeSel ? modeSel.value : 'gross',
        gross: grossInput ? grossInput.value : '',
        net: netInput ? netInput.value : '',
        annual: annualInput ? annualInput.value : '',
        expenseRate: expenseRateInput ? expenseRateInput.value : '',
        dependents: dependentsInput ? dependentsInput.value : '',
        insurance: insuranceInput ? insuranceInput.value : ''
      };
    }

    var lastResult = null;

    function calculate() {
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      if (modeSel) modeSel.value = DEFAULTS.mode;
      setField('fr-gross', DEFAULTS.gross);
      setField('fr-net', DEFAULTS.net);
      setField('fr-annual', DEFAULTS.annual);
      setField('fr-expense-rate', DEFAULTS.expenseRate);
      setField('fr-dependents', DEFAULTS.dependents);
      setField('fr-insurance', DEFAULTS.insurance);
      showPanel(modeSel ? modeSel.value : 'gross');
    }

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        showPanel(modeSel.value);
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
        applyDefaults();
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

    applyDefaults();
    calculate();
  }

  global.MoaFreelancer = {
    INCOME_TAX_RATE: INCOME_TAX_RATE,
    LOCAL_TAX_RATE: LOCAL_TAX_RATE,
    TOTAL_WITHHOLDING_RATE: TOTAL_WITHHOLDING_RATE,
    BASIC_DEDUCTION_PER_PERSON: BASIC_DEDUCTION_PER_PERSON,
    STANDARD_TAX_CREDIT: STANDARD_TAX_CREDIT,
    LOCAL_INCOME_TAX_RATE: LOCAL_INCOME_TAX_RATE,
    TAX_BRACKETS: TAX_BRACKETS,
    DEFAULTS: DEFAULTS,
    compute: compute,
    summaryText: summaryText,
    settlementText: settlementText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
