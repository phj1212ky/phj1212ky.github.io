/*
 * 예금·적금 만기 이자 계산기 (savings.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 예금 단리: 세전 이자 = 예치금 × 연이율 × (개월 ÷ 12)
 *  - 예금 복리(월 복리): 세전 이자 = 예치금 × ((1 + r)^n − 1), r = 연이율 ÷ 12 ÷ 100
 *  - 적금 단리: 세전 이자 = 월 납입액 × r × (n × (n + 1) ÷ 2)   (첫 회차 n개월, 마지막 회차 1개월)
 *  - 적금 복리(월 복리): 세전 이자 = 월 납입액 × ((1 + r) × ((1 + r)^n − 1) ÷ r − n)
 *  - 이자소득세 = 세전 이자 × 과세율 (일반과세 15.4% · 세금우대 9.5% · 비과세 0%)
 *  - 세후 이자 = 세전 이자 − 이자소득세, 만기 실수령액 = 납입 원금 + 세후 이자
 *
 * 금액은 원 단위 반올림해 표시합니다.
 */
(function (global) {
  'use strict';

  var MODES = [
    { id: 'deposit', name: '예금', desc: '목돈을 한 번에 예치' },
    { id: 'installment', name: '적금', desc: '매달 같은 금액 납입' }
  ];

  var INTEREST_TYPES = [
    { id: 'simple', name: '단리' },
    { id: 'compound', name: '복리' }
  ];

  var TAX_TYPES = [
    { id: 'general', name: '일반과세', ratePct: 15.4 },
    { id: 'favored', name: '세금우대', ratePct: 9.5 },
    { id: 'exempt', name: '비과세', ratePct: 0 }
  ];

  var MAX_MONTHS = 120; // 10년

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function findBy(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function validate(amount, ratePct, months) {
    if (!isFinite(amount) || amount <= 0 || amount > 1000000000000) return '예치금(월 납입액)을 1원 이상의 숫자로 입력하세요.';
    if (!isFinite(ratePct) || ratePct < 0 || ratePct > 100) return '연 이자율은 0~100% 사이로 입력하세요.';
    if (!isFinite(months) || months < 1 || months > MAX_MONTHS || Math.floor(months) !== months) {
      return '기간은 1~' + MAX_MONTHS + '개월 사이의 정수로 입력하세요.';
    }
    return null;
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var mode = input.mode === undefined || input.mode === null || input.mode === '' ? 'deposit' : input.mode;
    var interestType = input.interestType === undefined || input.interestType === null || input.interestType === '' ? 'simple' : input.interestType;
    var taxType = input.taxType === undefined || input.taxType === null || input.taxType === '' ? 'general' : input.taxType;

    if (!findBy(MODES, mode)) return { error: '예금/적금 방식을 선택하세요.' };
    var interest = findBy(INTEREST_TYPES, interestType);
    if (!interest) return { error: '단리/복리를 선택하세요.' };
    var tax = findBy(TAX_TYPES, taxType);
    if (!tax) return { error: '과세 유형을 선택하세요.' };

    var amount = toNumber(input.amount);
    var ratePct = toNumber(input.ratePct !== undefined ? input.ratePct : input.rate);
    var months = toNumber(input.months);
    var err = validate(amount, ratePct, months);
    if (err) return { error: err };

    var r = ratePct / 100 / 12;
    var principal;
    var preTaxInterest;

    if (mode === 'deposit') {
      principal = amount;
      if (interestType === 'simple') {
        preTaxInterest = amount * (ratePct / 100) * (months / 12);
      } else {
        preTaxInterest = amount * (Math.pow(1 + r, months) - 1);
      }
    } else {
      principal = amount * months;
      if (interestType === 'simple') {
        preTaxInterest = amount * r * (months * (months + 1) / 2);
      } else {
        preTaxInterest = r === 0 ? 0 : amount * ((1 + r) * (Math.pow(1 + r, months) - 1) / r - months);
      }
    }

    var taxRatePct = tax.ratePct;
    var taxAmount = preTaxInterest * taxRatePct / 100;
    var netInterest = preTaxInterest - taxAmount;
    var preTaxMaturity = principal + preTaxInterest;
    var maturityAmount = principal + netInterest;
    var returnPct = principal > 0 ? (netInterest / principal) * 100 : 0;

    return {
      mode: mode,
      interestType: interestType,
      taxType: taxType,
      taxRatePct: taxRatePct,
      amount: amount,
      ratePct: ratePct,
      months: months,
      principal: principal,
      preTaxInterest: preTaxInterest,
      tax: taxAmount,
      netInterest: netInterest,
      preTaxMaturity: preTaxMaturity,
      maturityAmount: maturityAmount,
      returnPct: returnPct
    };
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

  function fmtRate(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 4 }) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function modeName(id) {
    var m = findBy(MODES, id);
    return m ? m.name : id;
  }

  function interestName(id) {
    var m = findBy(INTEREST_TYPES, id);
    return m ? m.name : id;
  }

  function taxName(id) {
    var m = findBy(TAX_TYPES, id);
    return m ? m.name : id;
  }

  /** 결과 요약 문장 (복사 버튼용) */
  function summaryText(r) {
    if (!r || r.error) return '';
    var head = modeName(r.mode) + ' · ' + interestName(r.interestType) + ' · ' + taxName(r.taxType) + ' ' + fmtPct(r.taxRatePct);
    var amountLabel = r.mode === 'deposit' ? '예치금 ' : '월 납입액 ';
    return head + ' | ' + amountLabel + fmtWon(r.amount) + ' · ' + r.months + '개월 · 연 ' + fmtPct(r.ratePct) +
      ' → 납입 원금 ' + fmtWon(r.principal) + ' · 세전 이자 ' + fmtWon(r.preTaxInterest) +
      ' · 이자소득세 ' + fmtWon(r.tax) + ' · 세후 이자 ' + fmtWon(r.netInterest) +
      ' · 만기 실수령액 ' + fmtWon(r.maturityAmount);
  }

  function formulaHtml(r) {
    var mr = fmtRate(r.ratePct / 12);
    var html = '';
    if (r.mode === 'deposit' && r.interestType === 'simple') {
      html += '<strong>세전 이자</strong> = 예치금 ' + fmtWon(r.amount) + ' × 연 ' + fmtPct(r.ratePct) + ' × ' + r.months + '개월 ÷ 12 = <strong>' + fmtWon(r.preTaxInterest) + '</strong>';
    } else if (r.mode === 'deposit') {
      html += '<strong>세전 이자</strong> = 예치금 ' + fmtWon(r.amount) + ' × ((1 + 월이율 ' + mr + ')<sup>' + r.months + '</sup> − 1) = <strong>' + fmtWon(r.preTaxInterest) + '</strong>';
    } else if (r.interestType === 'simple') {
      html += '<strong>세전 이자</strong> = 월 납입액 ' + fmtWon(r.amount) + ' × 월이율 ' + mr + ' × (' + r.months + ' × ' + (r.months + 1) + ' ÷ 2) = <strong>' + fmtWon(r.preTaxInterest) + '</strong>';
    } else {
      html += '<strong>세전 이자</strong> = 월 납입액 ' + fmtWon(r.amount) + ' × ((1 + 월이율 ' + mr + ') × ((1 + 월이율 ' + mr + ')<sup>' + r.months + '</sup> − 1) ÷ 월이율 ' + mr + ' − ' + r.months + ') = <strong>' + fmtWon(r.preTaxInterest) + '</strong>';
    }
    html += '<br><strong>이자소득세</strong> = 세전 이자 ' + fmtWon(r.preTaxInterest) + ' × ' + fmtPct(r.taxRatePct) + ' = ' + fmtWon(r.tax) +
      ' · <strong>세후 이자</strong> ' + fmtWon(r.netInterest) +
      ' · <strong>만기 실수령액</strong> = 납입 원금 ' + fmtWon(r.principal) + ' + 세후 이자 ' + fmtWon(r.netInterest) + ' = <strong>' + fmtWon(r.maturityAmount) + '</strong>';
    return html;
  }

  function render(r) {
    var box = document.getElementById('savings-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badge = modeName(r.mode) + ' · ' + interestName(r.interestType) + ' · ' + taxName(r.taxType) + ' ' + fmtPct(r.taxRatePct);
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">세후 만기 실수령액</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.maturityAmount) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(modeName(r.mode)) + ' ' + fmtWon(r.amount) + (r.mode === 'installment' ? ' × ' + r.months + '개월' : '') +
      ' · 연 ' + fmtPct(r.ratePct) + ' · ' + interestName(r.interestType) + ' → 세전 이자 ' + fmtWon(r.preTaxInterest) +
      '에서 이자소득세 ' + fmtWon(r.tax) + '를 뺀 <strong>세후 이자 ' + fmtWon(r.netInterest) + '</strong>, 만기 실수령액 <strong>' + fmtWon(r.maturityAmount) + '</strong></p>';

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">납입 원금</div><div class="stat-value" id="out-principal">' + fmtWon(r.principal) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">세전 이자</div><div class="stat-value" id="out-interest">' + fmtWon(r.preTaxInterest) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">이자소득세 (' + fmtPct(r.taxRatePct) + ')</div><div class="stat-value neg" id="out-tax">' + fmtWon(r.tax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">세후 이자</div><div class="stat-value pos" id="out-net-interest">' + fmtWon(r.netInterest) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<div class="table-wrap"><table class="data" id="out-table"><tbody>';
    html += '<tr><th scope="row">상품 유형</th><td>' + escapeHtml(modeName(r.mode)) + ' · ' + escapeHtml(interestName(r.interestType)) + '</td></tr>';
    html += '<tr><th scope="row">' + (r.mode === 'deposit' ? '예치금' : '월 납입액') + '</th><td>' + fmtWon(r.amount) + '</td></tr>';
    html += '<tr><th scope="row">기간</th><td>' + r.months + '개월</td></tr>';
    html += '<tr><th scope="row">연 이자율</th><td>' + fmtPct(r.ratePct) + '</td></tr>';
    html += '<tr><th scope="row">과세 유형</th><td>' + escapeHtml(taxName(r.taxType)) + ' ' + fmtPct(r.taxRatePct) + '</td></tr>';
    html += '<tr><th scope="row">세전 이자</th><td>' + fmtWon(r.preTaxInterest) + '</td></tr>';
    html += '<tr><th scope="row">이자소득세</th><td>' + fmtWon(r.tax) + '</td></tr>';
    html += '<tr><th scope="row">세후 이자</th><td>' + fmtWon(r.netInterest) + '</td></tr>';
    html += '<tr><th scope="row">세전 만기금액</th><td>' + fmtWon(r.preTaxMaturity) + '</td></tr>';
    html += '<tr class="total"><th scope="row">세후 만기 실수령액</th><td>' + fmtWon(r.maturityAmount) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 실제 만기 수령액은 이자 지급 방식(월 이자 지급·만기 일시 지급), 우대금리, 중도해지, 원 단위 반올림과 상품 약관에 따라 달라질 수 있습니다.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'savings-calculator',
        title: '예금·적금 만기 이자 계산기',
        subtitle: modeName(r.mode) + ' ' + fmtWon(r.amount) + ' · ' + r.months + '개월 · 연 ' + fmtPct(r.ratePct) + ' · ' + interestName(r.interestType) + ' · ' + taxName(r.taxType),
        main: { label: '만기 수령액', value: fmtWon(r.maturityAmount), note: '세후 이자 ' + fmtWon(r.netInterest) },
        items: [
          { label: '납입 원금', value: fmtWon(r.principal) },
          { label: '세전 이자', value: fmtWon(r.preTaxInterest) },
          { label: '이자소득세', value: fmtWon(r.tax) },
          { label: '세후 이자', value: fmtWon(r.netInterest), emphasis: true }
        ],
        footnote: '참고용 추정치 · 실제 만기 수령액은 상품 약관에 따라 달라질 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('savings-form');
    if (!form) return;
    var modeSel = document.getElementById('savings-mode');
    if (!modeSel) return;

    var amountInput = document.getElementById('savings-amount');
    var amountLabel = document.getElementById('savings-amount-label');
    var amountHint = document.getElementById('savings-amount-hint');
    var monthsInput = document.getElementById('savings-months');
    var rateInput = document.getElementById('savings-rate');
    var interestSel = document.getElementById('savings-interest');
    var taxSel = document.getElementById('savings-tax');
    var resetBtn = document.getElementById('savings-reset');
    var exampleBtn = document.getElementById('savings-example');
    var copyBtn = document.getElementById('savings-copy');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      mode: 'deposit',
      amount: '10000000',
      months: '12',
      rate: '3.5',
      interestType: 'simple',
      taxType: 'general'
    };

    var ZERO = {
      label: '세후 만기 실수령액',
      value: '0원',
      hint: '예치금(월 납입액)·기간·연 이자율을 입력하면 세후 만기 금액을 바로 계산합니다.',
      stats: [['납입 원금', '0원'], ['세전 이자', '0원'], ['세후 이자', '0원']]
    };

    var AMOUNT_PRESETS = {
      deposit: '10000000',
      installment: '500000'
    };

    var lastMode = modeSel.value;

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function syncModeLabel() {
      var isDeposit = modeSel.value === 'deposit';
      if (amountLabel) amountLabel.textContent = isDeposit ? '예치금 (원)' : '월 납입액 (원)';
      if (amountHint) {
        amountHint.textContent = isDeposit
          ? '만기까지 한 번에 맡기는 목돈. 예: 1,000만 원 = 10,000,000'
          : '매달 납입하는 금액. 예: 월 50만 원 = 500,000';
      }
    }

    function readInputs() {
      var rateRaw = rateInput ? rateInput.value : '';
      return {
        mode: modeSel.value,
        amount: amountInput ? amountInput.value : '',
        months: monthsInput ? monthsInput.value : '',
        ratePct: String(rateRaw).trim() === '' ? '0' : rateRaw,
        interestType: interestSel ? interestSel.value : 'simple',
        taxType: taxSel ? taxSel.value : 'general'
      };
    }

    var lastResult = null;

    function calculate() {
      var amountRaw = amountInput ? amountInput.value : '';
      var monthsRaw = monthsInput ? monthsInput.value : '';
      if (String(amountRaw).trim() === '' || String(monthsRaw).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('savings-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('savings-mode', DEFAULTS.mode);
      setField('savings-amount', DEFAULTS.amount);
      setField('savings-months', DEFAULTS.months);
      setField('savings-rate', DEFAULTS.rate);
      setField('savings-interest', DEFAULTS.interestType);
      setField('savings-tax', DEFAULTS.taxType);
      lastMode = modeSel.value;
      syncModeLabel();
    }

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        var cur = amountInput ? amountInput.value.replace(/,/g, '').trim() : '';
        if (cur === AMOUNT_PRESETS[lastMode]) {
          setField('savings-amount', AMOUNT_PRESETS[modeSel.value]);
        }
        lastMode = modeSel.value;
        syncModeLabel();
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
        lastMode = modeSel.value;
        syncModeLabel();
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

    syncModeLabel();
    calculate();
  }

  global.MoaSavings = {
    MODES: MODES,
    INTEREST_TYPES: INTEREST_TYPES,
    TAX_TYPES: TAX_TYPES,
    MAX_MONTHS: MAX_MONTHS,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
