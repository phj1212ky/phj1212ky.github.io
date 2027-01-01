/*
 * 연봉·월급 실수령액 계산기 (salary.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 * 적용 연도(2026/2027)를 고를 수 있고, 기본값은 한국시간 날짜로 정합니다(2027-01-01부터 2027).
 * 2027년 요율(근로자): 국민연금 5%, 건강보험 3.595%(동결), 장기요양 건강보험료의 13.90%(0.9994% ÷ 7.19%),
 *  고용보험 1.0% (총 2.0%, 고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 시행령 일부개정령 대통령령 제37053호, 2026-12-31 공포 · 2027-01-01 시행)
 * 2026년 기준(2026-12 확인) 요율:
 *  - 국민연금(근로자) 4.75% — 기준소득월액 하한 410,000원 · 상한 6,590,000원 (2026.7~2027.6)
 *  - 건강보험(근로자) 3.595% (총 7.19%의 50%)
 *  - 장기요양보험 — 건강보험료 × 13.14%
 *  - 고용보험(근로자, 실업급여분) 0.9%
 *  - 근로소득세 — 소득세법 제47조(근로소득공제)·제50조(기본공제)·제55조(세율)·
 *    제59조(근로소득세액공제)와 간이세액표 자녀수별 공제금액으로 근사
 *  - 지방소득세 — 근로소득세의 10%
 *  - 비과세(식대) 월 20만원 (소득세법 제12조 제3호 러목, 2026년 기준)
 *
 * 보험료는 보험별 10원 미만 절사(공단 부과 방식), 세금은 원 단위 반올림.
 */
(function (global) {
  'use strict';

  // ---------- 2026년 기준 요율 ----------
  var RATES = {
    pension: 4.75,        // 국민연금 근로자 기여율 (%)
    health: 3.595,        // 건강보험 근로자 부담률 (%)
    longTermCare: 13.14,  // 장기요양보험료율 — 건강보험료 대비 (%)
    employment: 0.9       // 고용보험 실업급여분 근로자 부담률 (%)
  };

  // ---------- 적용 연도별 요율 (%) ----------
  var YEARS = {
    2026: {
      pension: RATES.pension, health: RATES.health, longTermCare: RATES.longTermCare, employment: RATES.employment,
      employmentPlanned: false,
      text: { pension: '4.75%', health: '3.595%', longTermCare: '13.14%', employment: '0.9%' }
    },
    2027: {
      pension: 5, health: 3.595, longTermCare: 13.9, employment: 1,
      employmentPlanned: false, employmentCurrent: 0.9,
      text: { pension: '5%', health: '3.595%', longTermCare: '13.90%', employment: '1.0%' }
    }
  };

  /** 한국시간 기준 기본 적용 연도 (2027-01-01 00:00 KST부터 2027) */
  function defaultYear(now) {
    var t = now === undefined ? Date.now() : Number(now);
    return new Date(t + 9 * 3600 * 1000).getUTCFullYear() >= 2027 ? 2027 : 2026;
  }

  function resolveYear(value) {
    var y = Number(value);
    return YEARS[y] ? y : defaultYear();
  }

  var PENSION_MIN = 410000;   // 기준소득월액 하한 (2026.7~2027.6)
  var PENSION_MAX = 6590000;  // 기준소득월액 상한 (2026.7~2027.6)

  var PERSONAL_DEDUCTION_UNIT = 1500000; // 기본공제 1인당 (본인 포함)
  var EARNED_DEDUCTION_CAP = 20000000;   // 근로소득공제 한도
  var LOCAL_TAX_RATE = 10;               // 지방소득세 = 근로소득세의 10%

  var NON_TAXABLE_OPTIONS = [
    { value: 0, name: '비과세 없음 (전액 과세)' },
    { value: 100000, name: '월 10만 원 비과세' },
    { value: 200000, name: '식대 비과세 월 20만 원 (기본)' }
  ];

  // 간이세액표 자녀수별 공제금액 (2026.3.1 이후 원천징수분, 월액)
  function childMonthlyCredit(children) {
    if (!children || children <= 0) return 0;
    if (children === 1) return 20830;
    if (children === 2) return 45830;
    return 45830 + 33330 * (children - 2);
  }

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

  /** 근로소득공제 (소득세법 제47조) — 과세대상 연간 급여 기준 */
  function earnedIncomeDeduction(annualTaxable) {
    var d;
    if (annualTaxable <= 5000000) d = annualTaxable * 0.7;
    else if (annualTaxable <= 15000000) d = 3500000 + (annualTaxable - 5000000) * 0.4;
    else if (annualTaxable <= 45000000) d = 7500000 + (annualTaxable - 15000000) * 0.15;
    else if (annualTaxable <= 100000000) d = 12000000 + (annualTaxable - 45000000) * 0.05;
    else d = 14750000 + (annualTaxable - 100000000) * 0.02;
    return Math.min(d, EARNED_DEDUCTION_CAP);
  }

  /** 종합소득세 기본세율 (소득세법 제55조) — 누진공제 방식 */
  var BRACKETS = [
    { upTo: 14000000, rate: 6, deduction: 0 },
    { upTo: 50000000, rate: 15, deduction: 1260000 },
    { upTo: 88000000, rate: 24, deduction: 5760000 },
    { upTo: 150000000, rate: 35, deduction: 15440000 },
    { upTo: 300000000, rate: 38, deduction: 19940000 },
    { upTo: 500000000, rate: 40, deduction: 25940000 },
    { upTo: 1000000000, rate: 42, deduction: 35940000 },
    { upTo: Infinity, rate: 45, deduction: 65940000 }
  ];

  function bracketTax(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxBase <= BRACKETS[i].upTo) {
        return Math.max(0, taxBase * BRACKETS[i].rate / 100 - BRACKETS[i].deduction);
      }
    }
    return 0;
  }

  /** 근로소득세액공제 한도 (소득세법 제59조 제2항) — 총급여 기준 */
  function earnedCreditLimit(annualGross) {
    if (annualGross <= 33000000) return 740000;
    if (annualGross <= 70000000) return Math.max(740000 - (annualGross - 33000000) * 0.008, 660000);
    if (annualGross <= 120000000) return Math.max(660000 - (annualGross - 70000000) / 2, 500000);
    return Math.max(500000 - (annualGross - 120000000) / 2, 200000);
  }

  /** 근로소득세액공제 (소득세법 제59조 제1항) */
  function earnedTaxCredit(calculatedTax, annualGross) {
    if (calculatedTax <= 0) return 0;
    var raw = calculatedTax <= 1300000
      ? calculatedTax * 0.55
      : 715000 + (calculatedTax - 1300000) * 0.30;
    var limit = earnedCreditLimit(annualGross);
    return Math.max(0, Math.min(raw, limit, calculatedTax));
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var year = resolveYear(input.year);
    var Y = YEARS[year];
    var mode = input.mode === 'monthly' ? 'monthly' : 'annual';
    var amount = toNumber(input.amount);
    if (!isFinite(amount) || amount <= 0) {
      return { error: '연봉(또는 월급)을 0보다 큰 숫자로 입력하세요.' };
    }
    if (amount > 100000000000) {
      return { error: '금액이 너무 큽니다. 1,000억 원 이하로 입력하세요.' };
    }

    var nonTaxable = toNumber(input.nonTaxable);
    if (!isFinite(nonTaxable)) nonTaxable = 0;
    if (nonTaxable < 0) return { error: '월 비과세액은 0 이상의 숫자로 입력하세요.' };

    var dependents = toNumber(input.dependents);
    if (!isFinite(dependents) || Math.floor(dependents) !== dependents || dependents < 1 || dependents > 11) {
      return { error: '공제대상 가족 수는 본인을 포함해 1~11명 사이의 정수로 입력하세요.' };
    }

    var children = toNumber(input.children);
    if (!isFinite(children)) children = 0;
    if (Math.floor(children) !== children || children < 0 || children > 10) {
      return { error: '20세 이하 자녀 수는 0~10명 사이의 정수로 입력하세요.' };
    }
    if (children > dependents - 1) {
      return { error: '20세 이하 자녀 수는 공제대상 가족 수에서 본인을 뺀 인원 이하여야 합니다.' };
    }

    var annualGross = mode === 'annual' ? amount : amount * 12;
    var monthlyGross = annualGross / 12;
    if (nonTaxable > monthlyGross) {
      return { error: '월 비과세액은 월 급여보다 클 수 없습니다.' };
    }

    var monthlyTaxable = monthlyGross - nonTaxable;
    var annualTaxable = monthlyTaxable * 12;

    // ---------- 4대보험 (월) ----------
    var pensionBase = monthlyTaxable > 0 ? Math.min(Math.max(monthlyTaxable, PENSION_MIN), PENSION_MAX) : 0;
    var pension = floor10(pensionBase * Y.pension / 100);
    var health = floor10(monthlyTaxable * Y.health / 100);
    var longTermCare = floor10(health * Y.longTermCare / 100);
    var employment = floor10(monthlyTaxable * Y.employment / 100);
    var employmentIfCurrent = Y.employmentPlanned ? floor10(monthlyTaxable * Y.employmentCurrent / 100) : null;
    var insuranceTotal = pension + health + longTermCare + employment;

    // ---------- 소득세 (연간 기준으로 계산 후 월 환산) ----------
    var earnedDeduction = earnedIncomeDeduction(annualTaxable);
    var personalDeduction = PERSONAL_DEDUCTION_UNIT * dependents;
    var pensionDeduction = pension * 12;
    var taxBase = Math.max(0, annualTaxable - earnedDeduction - personalDeduction - pensionDeduction);
    var calculatedTax = bracketTax(taxBase);
    var earnedCredit = earnedTaxCredit(calculatedTax, annualGross);
    var taxAfterCredit = Math.max(0, calculatedTax - earnedCredit);
    var monthlyBeforeChild = Math.round(taxAfterCredit / 12);
    var childCredit = childMonthlyCredit(children);
    var incomeTax = Math.max(0, monthlyBeforeChild - childCredit);
    var localTax = Math.round(incomeTax * LOCAL_TAX_RATE / 100);

    var totalDeduction = insuranceTotal + incomeTax + localTax;
    var monthlyNet = monthlyGross - totalDeduction;
    var annualNet = monthlyNet * 12;

    return {
      year: year,
      mode: mode,
      amount: amount,
      annualGross: annualGross,
      monthlyGross: monthlyGross,
      nonTaxable: nonTaxable,
      monthlyTaxable: monthlyTaxable,
      dependents: dependents,
      children: children,
      // 4대보험
      pensionBase: pensionBase,
      pension: pension,
      health: health,
      longTermCare: longTermCare,
      employment: employment,
      employmentIfCurrent: employmentIfCurrent,
      insuranceTotal: insuranceTotal,
      // 소득세
      earnedDeduction: earnedDeduction,
      personalDeduction: personalDeduction,
      pensionDeduction: pensionDeduction,
      taxBase: taxBase,
      calculatedTax: calculatedTax,
      earnedCredit: earnedCredit,
      earnedCreditLimit: earnedCreditLimit(annualGross),
      childCredit: childCredit,
      incomeTax: incomeTax,
      localTax: localTax,
      // 합계
      totalDeduction: totalDeduction,
      monthlyNet: monthlyNet,
      annualNet: annualNet
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtWon2(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '원';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 결과 요약 문장 (복사 버튼용) */
  function summaryText(r) {
    if (!r || r.error) return '';
    return r.year + '년 기준 · 월 급여 ' + fmtWon(r.monthlyGross) +
      ' (비과세 ' + fmtWon(r.nonTaxable) + ') → 4대보험 ' + fmtWon(r.insuranceTotal) +
      ' · 근로소득세 ' + fmtWon(r.incomeTax) + ' · 지방소득세 ' + fmtWon(r.localTax) +
      ' → 월 실수령액 ' + fmtWon(r.monthlyNet) + ' (연 ' + fmtWon(r.annualNet) + ')';
  }

  function render(r) {
    var box = document.getElementById('salary-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var Y = YEARS[r.year];
    var T = Y.text;
    var plannedMark = Y.employmentPlanned ? ' 예정' : '';
    var rate = r.monthlyGross > 0 ? (r.totalDeduction / r.monthlyGross * 100) : 0;

    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + r.year + '년 기준 · 월 실수령액</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">월 실수령액</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.monthlyNet) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">월 급여 ' + fmtWon(r.monthlyGross) + ' − 공제 합계 ' + fmtWon(r.totalDeduction) +
      ' = 월 실수령액 ' + fmtWon(r.monthlyNet) + ' (월 급여의 ' + rate.toFixed(1) + '% 공제)</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">월 급여 (세전)</div><div class="stat-value" id="out-gross-monthly">' + fmtWon(r.monthlyGross) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">월 공제 합계</div><div class="stat-value" id="out-deduction-total">' + fmtWon(r.totalDeduction) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">연 실수령액</div><div class="stat-value" id="out-net-annual">' + fmtWon(r.annualNet) + '</div></div>';
    html += '</div>';

    html += '<h3 class="schedule-title">월 공제 내역</h3>';
    html += '<div class="table-scroll"><table class="data" id="out-table"><tbody>';
    html += '  <tr><th scope="row">월 급여 (세전)</th><td id="out-gross-monthly-row">' + fmtWon(r.monthlyGross) + '</td></tr>';
    html += '  <tr><th scope="row">비과세액 (식대 등 · 과세 제외)<span class="sub">월 급여에는 포함, 세금·보험료 계산에서 제외</span></th><td id="out-nontaxable">' + fmtWon(r.nonTaxable) + '</td></tr>';
    html += '  <tr><th scope="row">국민연금 (' + T.pension + ')<span class="sub">기준소득월액 ' + fmtWon(r.pensionBase) + '</span></th><td id="out-pension">−' + fmtWon(r.pension) + '</td></tr>';
    html += '  <tr><th scope="row">건강보험 (' + T.health + ')</th><td id="out-health">−' + fmtWon(r.health) + '</td></tr>';
    html += '  <tr><th scope="row">장기요양보험 (건강보험료의 ' + T.longTermCare + ')</th><td id="out-ltc">−' + fmtWon(r.longTermCare) + '</td></tr>';
    html += '  <tr><th scope="row">고용보험 (' + T.employment + plannedMark + ')' + (Y.employmentPlanned ? '<span class="sub">확정 전 · 현행 0.9%면 ' + fmtWon(r.employmentIfCurrent) + '</span>' : '') + '</th><td id="out-employment">−' + fmtWon(r.employment) + '</td></tr>';
    html += '  <tr><th scope="row">4대보험 합계</th><td id="out-insurance-total">−' + fmtWon(r.insuranceTotal) + '</td></tr>';
    html += '  <tr><th scope="row">근로소득세<span class="sub">간이세액표 근사 · 자녀 공제 ' + fmtWon(r.childCredit) + '</span></th><td id="out-income-tax">−' + fmtWon(r.incomeTax) + '</td></tr>';
    html += '  <tr><th scope="row">지방소득세 (소득세의 10%)</th><td id="out-local-tax">−' + fmtWon(r.localTax) + '</td></tr>';
    html += '  <tr class="total"><th scope="row">월 실수령액</th><td id="out-net-monthly">' + fmtWon(r.monthlyNet) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<h3 class="schedule-title">연간 소득세 계산 과정 (참고)</h3>';
    html += '<div class="table-scroll"><table class="data" id="out-tax-table"><tbody>';
    html += '  <tr><th scope="row">연간 급여 (세전)</th><td id="out-gross-annual">' + fmtWon(r.annualGross) + '</td></tr>';
    html += '  <tr><th scope="row">과세대상 연간 급여</th><td id="out-taxable-annual">' + fmtWon(r.monthlyTaxable * 12) + '</td></tr>';
    html += '  <tr><th scope="row">근로소득공제</th><td id="out-earned-deduction">' + fmtWon(r.earnedDeduction) + '</td></tr>';
    html += '  <tr><th scope="row">기본공제 (본인 포함 ' + r.dependents + '명 × 150만 원)</th><td id="out-personal-deduction">' + fmtWon(r.personalDeduction) + '</td></tr>';
    html += '  <tr><th scope="row">국민연금 보험료 공제 (연간)</th><td id="out-pension-deduction">' + fmtWon(r.pensionDeduction) + '</td></tr>';
    html += '  <tr><th scope="row">과세표준</th><td id="out-tax-base">' + fmtWon(r.taxBase) + '</td></tr>';
    html += '  <tr><th scope="row">산출세액 (기본세율)</th><td id="out-calculated-tax">' + fmtWon(r.calculatedTax) + '</td></tr>';
    html += '  <tr><th scope="row">근로소득세액공제<span class="sub">한도 ' + fmtWon(r.earnedCreditLimit) + '</span></th><td id="out-earned-credit">−' + fmtWon(r.earnedCredit) + '</td></tr>';
    html += '  <tr><th scope="row">자녀세액공제 (월 환산)</th><td id="out-child-credit">−' + fmtWon(r.childCredit) + '</td></tr>';
    html += '  <tr class="total"><th scope="row">월 근로소득세</th><td id="out-income-tax-annual">' + fmtWon(r.incomeTax) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>국민연금</strong> = 기준소득월액 ' + fmtWon(r.pensionBase) + ' × ' + T.pension + ' = ' + fmtWon(r.pension) + '<br>' +
      '<strong>건강보험</strong> = 과세대상 월 급여 ' + fmtWon(r.monthlyTaxable) + ' × ' + T.health + ' = ' + fmtWon(r.health) + '<br>' +
      '<strong>장기요양</strong> = 건강보험료 ' + fmtWon(r.health) + ' × ' + T.longTermCare + ' = ' + fmtWon(r.longTermCare) + '<br>' +
      '<strong>고용보험</strong> = 과세대상 월 급여 ' + fmtWon(r.monthlyTaxable) + ' × ' + T.employment + plannedMark + ' = ' + fmtWon(r.employment) + '<br>' +
      '<strong>월 실수령액</strong> = 월 급여 ' + fmtWon(r.monthlyGross) + ' − 공제 ' + fmtWon(r.totalDeduction) + ' = <strong>' + fmtWon(r.monthlyNet) + '</strong></div>';

    if (Y.employmentPlanned) {
    }
    html += '<div class="note-box" id="out-note">이 계산기는 간이세액표를 단순화한 근사치입니다. 연말정산의 의료비·보험료·연금계좌·월세 세액공제, 출산·입양 공제, 표준세액공제 등은 반영하지 않았습니다. 실제 급여명세서·연말정산 결과와 다를 수 있으니 정확한 금액은 국세청 홈택스·근로소득 간이세액표와 회사 급여 담당에게 확인하세요.</div>';
    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'salary-calculator',
        title: '연봉·월급 실수령액 계산기',
        subtitle: r.year + '년 기준 · 연봉 ' + fmtWon(r.annualGross) + ' · 월 비과세 ' + fmtWon(r.nonTaxable) + ' · 부양가족 ' + r.dependents + '명',
        main: { label: '월 실수령액', value: fmtWon(r.monthlyNet), note: '연 실수령액 ' + fmtWon(r.annualNet) },
        items: [
          { label: '월 급여(세전)', value: fmtWon(r.monthlyGross) },
          { label: '4대보험 합계', value: fmtWon(r.insuranceTotal) },
          { label: '소득세+지방소득세', value: fmtWon(r.incomeTax + r.localTax), emphasis: true }
        ],
        footnote: r.year + '년 기준' + (Y.employmentPlanned ? '(고용보험 1.0%는 예정)' : '') + ' 간이세액표 근사 · 실제 급여명세서와 다를 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('salary-form');
    if (!form) return;

    var yearSel = document.getElementById('salary-year');
    var modeSel = document.getElementById('salary-mode');
    var amountInput = document.getElementById('salary-amount');
    var amountLabel = document.getElementById('salary-amount-label');
    var resetBtn = document.getElementById('salary-reset');
    var exampleBtn = document.getElementById('salary-example');
    var copyBtn = document.getElementById('salary-copy');
    if (!modeSel || !amountInput) return;

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      annual: { amount: '40000000', nonTaxable: '200000', dependents: '1', children: '0' },
      monthly: { amount: '3300000', nonTaxable: '200000', dependents: '1', children: '0' }
    };

    var ZERO = {
      label: '월 실수령액',
      value: '0원',
      hint: '연봉 또는 월급을 입력하면 4대보험·소득세를 뺀 월 실수령액을 바로 계산합니다.',
      stats: [['월 급여 (세전)', '0원'], ['월 공제 합계', '0원'], ['연 실수령액', '0원']]
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function applyDefaults(mode) {
      var d = DEFAULTS[mode] || DEFAULTS.annual;
      setField('salary-amount', d.amount);
      setField('salary-nontaxable', d.nonTaxable);
      setField('salary-dependents', d.dependents);
      setField('salary-children', d.children);
    }

    function updateLabel() {
      if (amountLabel) {
        amountLabel.textContent = modeSel.value === 'monthly' ? '월급 (세전, 원)' : '연봉 (세전, 원)';
      }
    }

    function readInputs() {
      return {
        year: yearSel ? yearSel.value : '',
        mode: modeSel.value,
        amount: amountInput.value,
        nonTaxable: document.getElementById('salary-nontaxable').value,
        dependents: document.getElementById('salary-dependents').value,
        children: document.getElementById('salary-children').value
      };
    }

    var lastResult = null;

    function setYear(year) {
      if (yearSel) yearSel.value = String(year);
    }

    function calculate() {
      if (yearSel && !YEARS[yearSel.value]) setYear(defaultYear()); // 주소에 잘못된 연도가 온 경우
      var input = readInputs();
      if (String(input.amount).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('salary-result'), ZERO);
        return;
      }
      var r = compute(input);
      lastResult = r;
      render(r);
    }

    modeSel.addEventListener('change', function () {
      updateLabel();
      calculate();
    });

    form.addEventListener('input', calculate);
    if (yearSel) yearSel.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        setYear(defaultYear());
        modeSel.value = 'annual';
        updateLabel();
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

    // 연도 선택이 생기기 전에 공유된 링크(salary-amount는 있고 salary-year는 없음)는 2026년 기준으로 엽니다.
    var legacyLink = /[?&#]salary-amount=/.test(location.search + location.hash) && !/[?&#]salary-year=/.test(location.search + location.hash);
    setYear(legacyLink ? 2026 : defaultYear());
    updateLabel();
    calculate();
  }

  global.MoaSalary = {
    RATES: RATES,
    YEARS: YEARS,
    defaultYear: defaultYear,
    PENSION_MIN: PENSION_MIN,
    PENSION_MAX: PENSION_MAX,
    NON_TAXABLE_OPTIONS: NON_TAXABLE_OPTIONS,
    childMonthlyCredit: childMonthlyCredit,
    earnedIncomeDeduction: earnedIncomeDeduction,
    bracketTax: bracketTax,
    earnedCreditLimit: earnedCreditLimit,
    earnedTaxCredit: earnedTaxCredit,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
