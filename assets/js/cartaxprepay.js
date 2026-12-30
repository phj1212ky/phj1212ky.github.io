/*
 * 2027 자동차세 연납 계산기 (cartaxprepay.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 대상: 비영업용 승용자동차 (배기량 기준 cc당 세액, 지방세법 제127조 제1항 제2호)
 *      · 1,000cc 이하: 80원 / 1,000cc 초과~1,600cc 이하: 140원 / 1,600cc 초과: 200원
 *  - 차령 경감 (지방세법 제127조 제2항, 과세기준일 6월 1일 현재 차령)
 *      · 3년 이상 4년 미만 5% … 매년 5%p씩 올라 12년 이상 50%
 *  - 공제 이자율: 연 5% (지방세법 시행령 제125조 제6항, 2025-01-01 시행·연도 제한 없음)
 *  - 신고납부 기간·공제액 계산식 (지방세법 제128조 제3항, 시행령 제125조 제2·3항)
 *      · 1월 16일~31일: 연세액 × (납부기한 다음 날~12월 31일 일수 334 / 365) × 5%
 *      · 3월 16일~31일: 연세액 × 275 / 365 × 5%
 *      · 6월 16일~30일: 제2기분 세액 × 5%   (하반기분만 미리 냄, 1기분은 6월에 별도 납부)
 *      · 9월 16일~30일: 제2기분 세액 × (92 / 184) × 5%   (하반기분만 미리 냄)
 *  - 지방교육세: 납부할 자동차세액의 30% (지방세법 제151조 제1항 제7호)
 *  - 끝수 처리: 공제액은 원 미만 절사, 세액은 10원 미만 절사(지방세법 제37조)
 *  - 연세액이 10만원 이하인 자동차세: 제1기분 부과 시 전액 징수, 제2기분 세액 × 5% 공제 (제128조 제4항)
 *  - 2027년 1월 31일은 일요일이라 신고·납부 기한이 2월 1일로 연장됩니다(지방세기본법 제24조).
 *    이 계산기는 법령 계산식의 기준 일수(2월 1일~12월 31일 = 334일)를 사용합니다. 실제 공제액은
 *    위택스 신고 화면·관할 지자체 고지액을 확인하세요.
 */
(function (global) {
  'use strict';

  var YEAR = 2027;
  var DAYS_IN_YEAR = 365;        // 2027년은 평년
  var DISCOUNT_RATE = 5;         // 시행령 제125조 제6항 이자율 (%)
  var EDU_RATE = 30;             // 지방교육세 = 자동차세의 30%
  var MAX_CC = 10000;
  var MAX_AGE = 30;

  // cc당 세액 (원) — 지방세법 제127조 제1항 제2호
  var CC_RATES = [
    { max: 1000, rate: 80, label: '1,000cc 이하 · 80원/cc' },
    { max: 1600, rate: 140, label: '1,000~1,600cc · 140원/cc' },
    { max: Infinity, rate: 200, label: '1,600cc 초과 · 200원/cc' }
  ];

  // 연납 시기별 계산식 (지방세법 제128조 제3항 표, 시행령 제125조 제3항)
  var TERMS = {
    jan: {
      key: 'jan', label: '1월 연납', period: '1월 16일~31일',
      base: 'annual', days: 334, basisDays: 365,
      note: '1년 세액 전부 · 공제기간 2월~12월(334일)'
    },
    mar: {
      key: 'mar', label: '3월 연납', period: '3월 16일~31일',
      base: 'annual', days: 275, basisDays: 365,
      note: '1년 세액 전부 · 공제기간 4월~12월(275일)'
    },
    jun: {
      key: 'jun', label: '6월 연납', period: '6월 16일~30일',
      base: 'second', days: 0, basisDays: 1,
      note: '제2기분(하반기분)만 연납 · 1기분은 6월에 별도 납부'
    },
    sep: {
      key: 'sep', label: '9월 연납', period: '9월 16일~30일',
      base: 'second', days: 92, basisDays: 184,
      note: '제2기분(하반기분)만 연납 · 공제기간 10월~12월(92일)'
    }
  };
  var TERM_ORDER = ['jan', 'mar', 'jun', 'sep'];

  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    cc: '1998',
    age: '6',
    term: 'jan'
  };

  var ZERO = {
    label: '연납 납부 합계 (자동차세 + 지방교육세)',
    value: '0원',
    hint: '배기량과 차령을 입력하면 연납 공제액과 절세액을 바로 계산합니다.',
    stats: [['자동차세 연세액', '0원'], ['공제액', '0원'], ['절세액', '0원']]
  };

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function floor10(n) {
    return Math.floor(n / 10 + 1e-9) * 10;
  }

  function floor1(n) {
    return Math.floor(n + 1e-9);
  }

  /** 배기량(cc)에 대한 cc당 세액 구간 */
  function ccRateFor(cc) {
    for (var i = 0; i < CC_RATES.length; i++) {
      if (cc <= CC_RATES[i].max) return CC_RATES[i];
    }
    return CC_RATES[CC_RATES.length - 1];
  }

  /** 차령(년)에 따른 경감률(%) — 3년 미만 0%, 3년 5%, 매년 +5%p, 12년 이상 50% */
  function ageReductionFor(age) {
    if (age < 3) return 0;
    if (age >= 12) return 50;
    return (Math.floor(age) - 2) * 5;
  }

  /** 한 시기의 공제액·납부액 계산 (연세액·제2기분 세액 기준) */
  function computeTerm(annualBase, secondHalf, termKey) {
    var term = TERMS[termKey];
    var baseTax = term.base === 'annual' ? annualBase : secondHalf;
    var discount;
    if (term.key === 'jun') {
      discount = floor1(baseTax * DISCOUNT_RATE / 100);
    } else if (term.key === 'sep') {
      discount = floor1(baseTax * term.days / term.basisDays * DISCOUNT_RATE / 100);
    } else {
      discount = floor1(baseTax * term.days / term.basisDays * DISCOUNT_RATE / 100);
    }
    var taxAfter = floor10(baseTax - discount);
    var edu = floor10(taxAfter * EDU_RATE / 100);
    var total = taxAfter + edu;
    var normalEdu = floor10(baseTax * EDU_RATE / 100);
    var normalTotal = baseTax + normalEdu;
    return {
      key: term.key,
      label: term.label,
      period: term.period,
      note: term.note,
      base: term.base,
      baseTax: baseTax,
      days: term.days,
      basisDays: term.basisDays,
      discount: discount,
      taxAfter: taxAfter,
      edu: edu,
      total: total,
      normalTotal: normalTotal,
      saving: normalTotal - total,
      effectiveRate: baseTax > 0 ? (normalTotal - total) / normalTotal * 100 : 0
    };
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    var cc = toNumber(input.cc);
    if (!isFinite(cc) || cc <= 0) return { error: '배기량을 1cc 이상의 숫자로 입력하세요.' };
    if (cc > MAX_CC) return { error: '배기량이 너무 큽니다. (10,000cc 이하)' };
    cc = Math.round(cc);

    var age = toNumber(input.age);
    if (age === undefined || isNaN(age)) age = 0;
    if (!isFinite(age) || age < 0) return { error: '차령을 0년 이상의 숫자로 입력하세요.' };
    if (age > MAX_AGE) age = MAX_AGE;
    age = Math.floor(age);

    var termKey = TERMS[input.term] ? input.term : 'jan';

    var rateInfo = ccRateFor(cc);
    var reductionPct = ageReductionFor(age);
    var grossBase = floor10(cc * rateInfo.rate);
    var annualBase = floor10(grossBase * (100 - reductionPct) / 100);
    var secondHalf = floor10(annualBase / 2);
    var firstHalf = annualBase - secondHalf;

    var terms = {};
    for (var i = 0; i < TERM_ORDER.length; i++) {
      terms[TERM_ORDER[i]] = computeTerm(annualBase, secondHalf, TERM_ORDER[i]);
    }
    var selected = terms[termKey];

    // 중간 확인용: 선택 기간의 '연간 총 부담' (6·9월은 1기분 별도 납부 포함)
    var annualOutlay = selected.base === 'annual' ? selected.total : (firstHalf + floor10(firstHalf * EDU_RATE / 100) + selected.total);

    return {
      year: YEAR,
      cc: cc,
      age: age,
      ratePerCc: rateInfo.rate,
      rateLabel: rateInfo.label,
      reductionPct: reductionPct,
      grossBase: grossBase,
      annualBase: annualBase,
      firstHalf: firstHalf,
      secondHalf: secondHalf,
      annualEdu: floor10(annualBase * EDU_RATE / 100),
      annualTotal: annualBase + floor10(annualBase * EDU_RATE / 100),
      smallTax: annualBase <= 100000,
      term: termKey,
      selected: selected,
      terms: terms,
      termOrder: TERM_ORDER,
      annualOutlay: annualOutlay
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
    var s = r.selected;
    return '2027 자동차세 연납 · ' + fmtWon(r.annualBase) + ' 연세액(배기량 ' + r.cc.toLocaleString('ko-KR') + 'cc, 차령 ' + r.age + '년 ' + r.reductionPct + '% 경감) · ' +
      s.label + '(' + s.period + ') → 공제 ' + fmtWon(s.discount) + ' · 납부 자동차세 ' + fmtWon(s.taxAfter) +
      ' + 지방교육세 ' + fmtWon(s.edu) + ' = 납부 합계 ' + fmtWon(s.total) + ' (절세 ' + fmtWon(s.saving) + ')';
  }

  function formulaHtml(r) {
    var s = r.selected;
    var html = '';
    html += '<strong>자동차세 연세액</strong> = ' + r.cc.toLocaleString('ko-KR') + 'cc × ' + r.ratePerCc + '원' +
      (r.reductionPct > 0 ? ' × (1 − ' + r.reductionPct + '%)' : '') + ' = <strong>' + fmtWon(r.annualBase) + '</strong> <span class="muted">(10원 미만 절사 · 차령 ' + r.age + '년 ' + r.reductionPct + '% 경감)</span><br>';
    if (s.base === 'annual') {
      html += '<strong>공제액</strong> = 연세액 ' + fmtWon(r.annualBase) + ' × ' + s.days + '/' + s.basisDays + ' × 5% = <strong>' + fmtWon(s.discount) + '</strong> <span class="muted">(원 미만 절사)</span><br>';
      html += '<strong>납부 자동차세</strong> = ' + fmtWon(r.annualBase) + ' − ' + fmtWon(s.discount) + ' = <strong>' + fmtWon(s.taxAfter) + '</strong><br>';
    } else {
      html += '<strong>제2기분 세액</strong> = 연세액 ' + fmtWon(r.annualBase) + ' ÷ 2 = <strong>' + fmtWon(r.secondHalf) + '</strong> <span class="muted">(1기분 ' + fmtWon(r.firstHalf) + '은 6월에 별도 납부)</span><br>';
      if (s.key === 'jun') {
        html += '<strong>공제액</strong> = 제2기분 세액 ' + fmtWon(r.secondHalf) + ' × 5% = <strong>' + fmtWon(s.discount) + '</strong><br>';
      } else {
        html += '<strong>공제액</strong> = 제2기분 세액 ' + fmtWon(r.secondHalf) + ' × ' + s.days + '/' + s.basisDays + ' × 5% = <strong>' + fmtWon(s.discount) + '</strong><br>';
      }
      html += '<strong>납부 자동차세</strong> = ' + fmtWon(r.secondHalf) + ' − ' + fmtWon(s.discount) + ' = <strong>' + fmtWon(s.taxAfter) + '</strong><br>';
    }
    html += '<strong>지방교육세</strong> = 납부 자동차세 ' + fmtWon(s.taxAfter) + ' × 30% = <strong>' + fmtWon(s.edu) + '</strong> <span class="muted">(10원 미만 절사)</span><br>';
    html += '<strong>납부 합계</strong> = ' + fmtWon(s.taxAfter) + ' + ' + fmtWon(s.edu) + ' = <strong>' + fmtWon(s.total) + '</strong><br>';
    html += '<strong>절세액</strong> = 연납하지 않을 때 ' + fmtWon(s.normalTotal) + ' − 연납 ' + fmtWon(s.total) + ' = <strong>' + fmtWon(s.saving) + '</strong> <span class="muted">(실효 ' + fmtPercent(s.effectiveRate, 2) + ')</span>';
    return html;
  }

  function comparisonRows(r) {
    var rows = '';
    for (var i = 0; i < TERM_ORDER.length; i++) {
      var t = r.terms[TERM_ORDER[i]];
      var on = t.key === r.term;
      rows += '<tr' + (on ? ' class="total"' : '') + '>' +
        '<th scope="row">' + escapeHtml(t.label) + (on ? ' <span class="sub">선택</span>' : '') +
        '<span class="sub">' + escapeHtml(t.period) + (t.base === 'second' ? ' · 제2기분만' : '') + '</span></th>' +
        '<td class="num">' + fmtWon(t.discount) + '</td>' +
        '<td class="num"><strong>' + fmtWon(t.total) + '</strong></td>' +
        '<td class="num pos">' + fmtWon(t.saving) + '</td>' +
        '</tr>';
    }
    return rows;
  }

  function render(r) {
    var box = document.getElementById('prepay-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var s = r.selected;
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(s.label) + ' · 공제 ' + fmtWon(s.discount) + ' · ' + fmtWon(s.saving) + ' 절세</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">2027년 ' + escapeHtml(s.label) + ' 납부 합계 (자동차세 + 지방교육세)</span>';
    html += '  <span class="result-value" id="out-total">' + fmtWon(s.total) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">배기량 <strong>' + r.cc.toLocaleString('ko-KR') + 'cc</strong> · 차령 <strong>' + r.age + '년(' + r.reductionPct + '% 경감)</strong> 기준 자동차세 연세액은 <strong>' + fmtWon(r.annualBase) + '</strong>입니다. ' +
      escapeHtml(s.period) + '에 연납하면 공제 <strong>' + fmtWon(s.discount) + '</strong>을 받아 자동차세 <strong>' + fmtWon(s.taxAfter) + '</strong> + 지방교육세 <strong>' + fmtWon(s.edu) + '</strong> = <strong>' + fmtWon(s.total) + '</strong>을 냅니다' +
      (s.base === 'second' ? ' <span class="muted">(1기분 ' + fmtWon(r.firstHalf) + '은 6월 별도 납부)</span>' : '') +
      '. 연납하지 않을 때(' + fmtWon(s.normalTotal) + ')보다 <strong>' + fmtWon(s.saving) + '</strong> 아낍니다.</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">자동차세 연세액 (경감 반영)</div><div class="stat-value" id="out-annual">' + fmtWon(r.annualBase) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">공제액 (5%)</div><div class="stat-value pos" id="out-discount">' + fmtWon(s.discount) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">납부 자동차세</div><div class="stat-value" id="out-tax">' + fmtWon(s.taxAfter) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">지방교육세 (30%)</div><div class="stat-value" id="out-edu">' + fmtWon(s.edu) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">납부 합계</div><div class="stat-value pos" id="out-total-stat">' + fmtWon(s.total) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">절세액 (실효 ' + fmtPercent(s.effectiveRate, 2) + ')</div><div class="stat-value pos" id="out-saving">' + fmtWon(s.saving) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<h3>연납 시기별 비교 (2027년 기준)</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-table">';
    html += '<thead><tr><th scope="col">시기 · 신고 기간</th><th scope="col">공제액</th><th scope="col">납부 합계 (자동차세+교육세)</th><th scope="col">절세액</th></tr></thead>';
    html += '<tbody>' + comparisonRows(r) + '</tbody></table></div>';
    html += '<p class="small muted">6월·9월 연납은 제2기분(7~12월분) 세액만 미리 내는 것입니다. 제1기분 세액 ' + fmtWon(r.firstHalf) + '(지방교육세 ' + fmtWon(floor10(r.firstHalf * EDU_RATE / 100)) + ' 포함 ' + fmtWon(r.firstHalf + floor10(r.firstHalf * EDU_RATE / 100)) + ')은 6월 고지대로 따로 냅니다. 선택한 시기의 <strong>연간 총 납부액</strong>은 ' + fmtWon(r.annualOutlay) + '입니다.</p>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 비영업용 승용자동차(배기량 기준) 기준이며, 승합·화물·영업용 등 다른 차종은 세액 산정 방식이 달라 이 계산기에 포함되지 않습니다. 공제율은 지방세법 시행령 제125조 제6항의 5%를 적용했습니다. 실제 고지·연납 금액은 위택스·서울시 ETAX 또는 관할 지자체 안내를 확인하세요.</div>';

    if (r.smallTax) {
      html += '<div class="note-box warn" id="out-small-tax"><strong>연세액 10만 원 이하 차량</strong> — 지방세법 제128조 제4항에 따라 제1기분(6월)을 부과할 때 전액을 부과·징수할 수 있고, 이때 제2기분 세액 × 5%를 공제합니다. 실제 부과 방식은 관할 지자체 운영에 따라 다를 수 있으니 고지서를 확인하세요.</div>';
    }

    html += '<div class="note-box info" id="out-2027-note"><strong>2027년 1월 연납 안내</strong> — 1월 신고 기간은 1월 16일~31일이고, 2027년 1월 31일은 일요일이라 지방세기본법 제24조에 따라 기한이 2월 1일(월)로 넘어갑니다. 이 계산기는 법령 계산식의 기준 일수(2월 1일~12월 31일, 334일)로 계산했습니다. 기한 연장이 일수에 반영되면 공제액이 하루치만큼(연세액의 약 0.014%) 달라질 수 있습니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'car-tax-prepayment-calculator',
        title: '2027 자동차세 연납 계산기',
        subtitle: '배기량 ' + r.cc.toLocaleString('ko-KR') + 'cc · 차령 ' + r.age + '년(' + r.reductionPct + '% 경감) · ' + s.label,
        main: { label: '연납 납부 합계', value: fmtWon(s.total), note: '절세 ' + fmtWon(s.saving) + ' · 공제 ' + fmtWon(s.discount) },
        items: [
          { label: '자동차세', value: fmtWon(s.taxAfter), emphasis: true },
          { label: '지방교육세', value: fmtWon(s.edu) },
          { label: '공제액', value: fmtWon(s.discount) }
        ],
        footnote: '참고용 추정치 · 실제 금액은 위택스·지자체 고지서 확인'
      };
    };

    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('prepay-form');
    if (!form) return;

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      var get = function (id) {
        var el = document.getElementById(id);
        return el ? el.value : '';
      };
      return {
        cc: get('prepay-cc'),
        age: get('prepay-age'),
        term: get('prepay-term')
      };
    }

    var lastResult = null;

    function calculate() {
      var ccEl = document.getElementById('prepay-cc');
      if (String(ccEl ? ccEl.value : '').trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('prepay-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('prepay-cc', DEFAULTS.cc);
      setField('prepay-age', DEFAULTS.age);
      setField('prepay-term', DEFAULTS.term);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = document.getElementById('prepay-reset');
    var exampleBtn = document.getElementById('prepay-example');
    var copyBtn = document.getElementById('prepay-copy');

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

  global.MoaCarTaxPrepay = {
    YEAR: YEAR,
    DISCOUNT_RATE: DISCOUNT_RATE,
    EDU_RATE: EDU_RATE,
    TERMS: TERMS,
    TERM_ORDER: TERM_ORDER,
    DEFAULTS: DEFAULTS,
    ccRateFor: ccRateFor,
    ageReductionFor: ageReductionFor,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
