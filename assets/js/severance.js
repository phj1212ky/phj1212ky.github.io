/*
 * 퇴직금 계산기 (severance.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 재직일수 = 입사일~퇴사일(양끝 포함) 일수. 365일 미만이면 퇴직금 지급 대상 아님(근로자퇴직급여 보장법 제4조).
 *  - 평균임금 산정기간 = 퇴직일(마지막 근무일 다음 날) 이전 3개월(퇴직일 3개월 전 같은 날 ~ 마지막 근무일), 일수는 달력 일수로 계산.
 *  - 1일 평균임금 = (최근 3개월 급여 총액 + 연간 상여금×3/12 + 연간 연차수당×3/12) ÷ 3개월 일수
 *    (근로기준법 제2조 제1항 제6호, 시행령 제2조 — 상여금·연차수당은 최근 1년간 지급액의 3/12)
 *  - 세전 퇴직금 = 1일 평균임금 × 30일 × 재직일수 ÷ 365  (근로자퇴직급여 보장법 제8조)
 *  - 퇴직소득세(간이) — 소득세법 제48조·제55조, 2026년 기준
 *      근속연수 = 입사일~퇴사일(다음 날까지) 달력 햇수, 1년 미만 남는 기간은 1년으로 올림
 *      근속연수공제 → 환산급여 = (퇴직금 − 근속연수공제) ÷ 근속연수 × 12
 *      환산급여공제 → 과세표준 × 기본세율 − 누진공제 = 환산산출세액
 *      퇴직소득세 = 환산산출세액 ÷ 12 × 근속연수, 지방소득세 = 퇴직소득세 × 10%
 *  - 금액은 원 단위 반올림(퇴직금) 또는 원 미만 절사(세액 단계)로 계산한 참고용 추정치입니다.
 */
(function (global) {
  'use strict';

  var DAY_MS = 86400000;

  // 근속연수공제 (소득세법 제48조 제1항 제1호, 2023년 개정 후)
  var SERVICE_DEDUCTION = {
    first: 1000000,      // 5년 이하: 100만 × 근속연수
    secondBase: 5000000, // 5년 초과 10년 이하: 500만 + 200만 × (근속연수 − 5)
    secondStep: 2000000,
    thirdBase: 15000000, // 10년 초과 20년 이하: 1,500만 + 250만 × (근속연수 − 10)
    thirdStep: 2500000,
    fourthBase: 40000000, // 20년 초과: 4,000만 + 300만 × (근속연수 − 20)
    fourthStep: 3000000
  };

  // 환산급여공제 (소득세법 제48조 제1항 제2호) — threshold: 공제 구간이 시작되는 환산급여
  var CONVERTED_DEDUCTION = [
    { limit: 8000000, threshold: 0, base: 0, rate: 1 },                 // 800만 이하: 전액
    { limit: 70000000, threshold: 8000000, base: 8000000, rate: 0.6 },   // 800만 초과 ~ 7,000만: 800만 + 초과분 × 60%
    { limit: 100000000, threshold: 70000000, base: 45200000, rate: 0.55 }, // 7,000만 초과 ~ 1억: 4,520만 + 초과분 × 55%
    { limit: 300000000, threshold: 100000000, base: 61700000, rate: 0.45 }, // 1억 초과 ~ 3억: 6,170만 + 초과분 × 45%
    { limit: Infinity, threshold: 300000000, base: 151700000, rate: 0.35 }  // 3억 초과: 1억 5,170만 + 초과분 × 35%
  ];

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

  var LOCAL_TAX_RATE = 0.1; // 지방소득세 10%
  var MIN_WORK_DAYS = 365;
  var MAX_AMOUNT = 1e13;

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

  function parseISO(str) {
    if (typeof str !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  function daysBetween(a, b) {
    return Math.round((b.getTime() - a.getTime()) / DAY_MS);
  }

  function daysInMonth(year, monthIndex) {
    return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  }

  function addMonths(date, n) {
    var totalMonths = date.getUTCFullYear() * 12 + date.getUTCMonth() + n;
    var ny = Math.floor(totalMonths / 12);
    var nm = ((totalMonths % 12) + 12) % 12;
    var nd = Math.min(date.getUTCDate(), daysInMonth(ny, nm));
    return new Date(Date.UTC(ny, nm, nd));
  }

  function addYears(date, n) {
    return addMonths(date, n * 12);
  }

  function addDays(date, n) {
    return new Date(date.getTime() + n * DAY_MS);
  }

  /** 세법상 근속연수 — 입사일~퇴사일 다음 날까지 달력 햇수, 남는 기간은 1년으로 올림 (최소 1년) */
  function serviceYears(start, end) {
    var endNext = addDays(end, 1);
    var years = 0;
    while (addYears(start, years + 1).getTime() <= endNext.getTime()) {
      years += 1;
    }
    if (addYears(start, years).getTime() < endNext.getTime()) {
      years += 1;
    }
    return Math.max(1, years);
  }

  function serviceDeduction(years) {
    if (years <= 5) return SERVICE_DEDUCTION.first * years;
    if (years <= 10) return SERVICE_DEDUCTION.secondBase + SERVICE_DEDUCTION.secondStep * (years - 5);
    if (years <= 20) return SERVICE_DEDUCTION.thirdBase + SERVICE_DEDUCTION.thirdStep * (years - 10);
    return SERVICE_DEDUCTION.fourthBase + SERVICE_DEDUCTION.fourthStep * (years - 20);
  }

  function convertedSalaryDeduction(convertedSalary) {
    for (var i = 0; i < CONVERTED_DEDUCTION.length; i++) {
      var b = CONVERTED_DEDUCTION[i];
      if (convertedSalary <= b.limit) {
        if (b.rate === 1) return convertedSalary;
        return b.base + (convertedSalary - b.threshold) * b.rate;
      }
    }
    return 0;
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
    var start = parseISO(input.start);
    if (!start) return { error: '입사일을 YYYY-MM-DD 형식으로 입력하세요.' };
    var end = parseISO(input.end);
    if (!end) return { error: '퇴사일을 YYYY-MM-DD 형식으로 입력하세요.' };
    if (end.getTime() < start.getTime()) return { error: '퇴사일은 입사일과 같거나 늦어야 합니다.' };

    var pay3m = toNumber(input.pay3m);
    if (!isFinite(pay3m) || pay3m <= 0) return { error: '최근 3개월 급여 총액을 1원 이상의 숫자로 입력하세요.' };
    if (pay3m > MAX_AMOUNT) return { error: '최근 3개월 급여 총액이 너무 큽니다.' };

    var annualBonus = toOptionalNumber(input.annualBonus);
    if (!isFinite(annualBonus) || annualBonus < 0) return { error: '연간 상여금을 0원 이상의 숫자로 입력하세요.' };
    if (annualBonus > MAX_AMOUNT) return { error: '연간 상여금이 너무 큽니다.' };

    var annualLeave = toOptionalNumber(input.annualLeave);
    if (!isFinite(annualLeave) || annualLeave < 0) return { error: '연차수당을 0원 이상의 숫자로 입력하세요.' };
    if (annualLeave > MAX_AMOUNT) return { error: '연차수당이 너무 큽니다.' };

    var workDays = daysBetween(start, end) + 1;
    var leaveDate = addDays(end, 1); // 퇴직일 = 마지막 근무일 다음 날
    var periodStart = addMonths(leaveDate, -3);
    var periodDays = daysBetween(periodStart, leaveDate);

    var bonus3m = annualBonus * 3 / 12;
    var leave3m = annualLeave * 3 / 12;
    var wageTotal = pay3m + bonus3m + leave3m;
    var dailyAvg = wageTotal / periodDays;

    var eligible = workDays >= MIN_WORK_DAYS;
    var severanceRaw = eligible ? (dailyAvg * 30 * workDays / 365) : 0;
    var severance = Math.round(severanceRaw);

    var years = serviceYears(start, end);
    var serviceDed = serviceDeduction(years);
    var afterServiceDed = Math.max(0, severance - serviceDed);
    var convertedSalary = floorEps(afterServiceDed / years * 12);
    var convertedDed = floorEps(convertedSalaryDeduction(convertedSalary));
    var taxBase = Math.max(0, convertedSalary - convertedDed);
    var bracket = bracketOf(taxBase);
    var convertedTax = taxBase > 0 ? floorEps(taxBase * bracket.rate - bracket.deduction) : 0;
    if (convertedTax < 0) convertedTax = 0;
    var incomeTax = floorEps(convertedTax / 12 * years);
    var localTax = floorEps(incomeTax * LOCAL_TAX_RATE);
    var totalTax = incomeTax + localTax;
    var net = severance - totalTax;

    return {
      start: input.start,
      end: input.end,
      workDays: workDays,
      periodStartDay: Math.round(periodStart.getTime()),
      periodDays: periodDays,
      pay3m: pay3m,
      annualBonus: annualBonus,
      annualLeave: annualLeave,
      bonus3m: bonus3m,
      leave3m: leave3m,
      wageTotal: wageTotal,
      dailyAvg: dailyAvg,
      eligible: eligible,
      severanceRaw: severanceRaw,
      severance: severance,
      serviceYears: years,
      serviceDeduction: serviceDed,
      convertedSalary: convertedSalary,
      convertedDeduction: convertedDed,
      taxBase: taxBase,
      taxRatePct: bracket.rate * 100,
      convertedTax: convertedTax,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      net: net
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

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function dateLabel(iso) {
    var d = parseISO(iso);
    if (!d) return iso;
    return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  }

  function periodStartIso(r) {
    var d = new Date(r.periodStartDay);
    var m = String(d.getUTCMonth() + 1);
    var dd = String(d.getUTCDate());
    return d.getUTCFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (dd.length < 2 ? '0' + dd : dd);
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    if (!r.eligible) {
      return '재직 ' + fmtNum(r.workDays) + '일(1년 미만) — 퇴직금 지급 대상이 아닙니다.';
    }
    return '세전 퇴직금 ' + fmtWon(r.severance) + ' · 1일 평균임금 ' + fmtWon(r.dailyAvg) +
      ' · 재직 ' + fmtNum(r.workDays) + '일 · 퇴직소득세 ' + fmtWon(r.incomeTax) +
      ' · 지방소득세 ' + fmtWon(r.localTax) + ' · 실수령액 ' + fmtWon(r.net);
  }

  function formulaHtml(r) {
    if (!r.eligible) {
      return '재직일수 <strong>' + fmtNum(r.workDays) + '일</strong>은 1년(365일) 미만이라 퇴직금 지급 대상이 아닙니다(근로자퇴직급여 보장법 제4조). <br>' +
        '<span class="muted">1일 평균임금은 ' + fmtWon(r.dailyAvg) + '으로 계산됩니다.</span>';
    }
    var html = '';
    html += '<strong>1일 평균임금</strong> = (' + fmtWon(r.pay3m) + ' + 상여금 ' + fmtWon(r.bonus3m) + ' + 연차수당 ' + fmtWon(r.leave3m) + ') ÷ ' + r.periodDays + '일 = <strong>' + fmtWon(r.dailyAvg) + '</strong><br>';
    html += '<strong>세전 퇴직금</strong> = ' + fmtWon(r.dailyAvg) + ' × 30일 × ' + fmtNum(r.workDays) + '일 ÷ 365 = <strong>' + fmtWon(r.severance) + '</strong><br>';
    html += '<strong>환산급여</strong> = (' + fmtWon(r.severance) + ' − 근속연수공제 ' + fmtWon(r.serviceDeduction) + ') ÷ ' + r.serviceYears + '년 × 12 = ' + fmtWon(r.convertedSalary) + '<br>';
    html += '<strong>과세표준</strong> = ' + fmtWon(r.convertedSalary) + ' − 환산급여공제 ' + fmtWon(r.convertedDeduction) + ' = ' + fmtWon(r.taxBase) + ' (세율 ' + r.taxRatePct + '%)<br>';
    html += '<strong>퇴직소득세</strong> = ' + fmtWon(r.convertedTax) + ' ÷ 12 × ' + r.serviceYears + '년 = <strong>' + fmtWon(r.incomeTax) + '</strong>, 지방소득세 = <strong>' + fmtWon(r.localTax) + '</strong>';
    return html;
  }

  function render(r) {
    var box = document.getElementById('sev-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badge = r.eligible ? '1년 이상 재직 · 퇴직금 지급 대상' : '1년 미만 · 퇴직금 지급 대상 아님';
    var html = '';
    html += '<div class="result-badge ' + (r.eligible ? 'free' : 'taxed') + '" id="result-badge">' + escapeHtml(badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">세전 퇴직금</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.severance) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(dateLabel(r.start)) + ' ~ ' + escapeHtml(dateLabel(r.end)) +
      ' · 재직 <strong>' + fmtNum(r.workDays) + '일</strong> · 1일 평균임금 <strong>' + fmtWon(r.dailyAvg) + '</strong>' +
      (r.eligible ? ' → 퇴직소득세·지방소득세 ' + fmtWon(r.totalTax) + '을 뺀 <strong>실수령액 ' + fmtWon(r.net) + '</strong>' : ' · 365일 미만이라 퇴직금은 0원으로 계산됩니다.') + '</p>';

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">재직일수</div><div class="stat-value" id="out-days">' + fmtNum(r.workDays) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">1일 평균임금</div><div class="stat-value" id="out-daily">' + fmtWon(r.dailyAvg) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">퇴직소득세 + 지방소득세 (간이)</div><div class="stat-value neg" id="out-tax">' + fmtWon(r.totalTax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">실수령액</div><div class="stat-value pos" id="out-net">' + fmtWon(r.net) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<div class="table-wrap"><table class="data" id="out-table"><tbody>';
    html += '<tr><th scope="row">재직일수 (입사일~퇴사일)</th><td>' + fmtNum(r.workDays) + '일</td></tr>';
    html += '<tr><th scope="row">평균임금 산정기간</th><td>' + escapeHtml(periodStartIso(r)) + ' ~ 퇴사일(마지막 근무일) · ' + r.periodDays + '일</td></tr>';
    html += '<tr><th scope="row">최근 3개월 급여 총액</th><td>' + fmtWon(r.pay3m) + '</td></tr>';
    html += '<tr><th scope="row">연간 상여금의 3/12</th><td>' + fmtWon(r.bonus3m) + '</td></tr>';
    html += '<tr><th scope="row">연차수당의 3/12</th><td>' + fmtWon(r.leave3m) + '</td></tr>';
    html += '<tr><th scope="row">평균임금 산정 임금총액</th><td>' + fmtWon(r.wageTotal) + '</td></tr>';
    html += '<tr><th scope="row">1일 평균임금</th><td>' + fmtWon(r.dailyAvg) + '</td></tr>';
    html += '<tr class="total"><th scope="row">세전 퇴직금</th><td>' + fmtWon(r.severance) + '</td></tr>';
    html += '<tr><th scope="row">근속연수 (세법)</th><td>' + r.serviceYears + '년</td></tr>';
    html += '<tr><th scope="row">근속연수공제</th><td>' + fmtWon(r.serviceDeduction) + '</td></tr>';
    html += '<tr><th scope="row">환산급여</th><td>' + fmtWon(r.convertedSalary) + '</td></tr>';
    html += '<tr><th scope="row">환산급여공제</th><td>' + fmtWon(r.convertedDeduction) + '</td></tr>';
    html += '<tr><th scope="row">퇴직소득 과세표준</th><td>' + fmtWon(r.taxBase) + ' (' + r.taxRatePct + '% 구간)</td></tr>';
    html += '<tr><th scope="row">퇴직소득세</th><td>' + fmtWon(r.incomeTax) + '</td></tr>';
    html += '<tr><th scope="row">지방소득세 (10%)</th><td>' + fmtWon(r.localTax) + '</td></tr>';
    html += '<tr class="total"><th scope="row">실수령액</th><td>' + fmtWon(r.net) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 퇴직소득세는 근속연수·환산급여 공제와 기본세율을 적용한 <strong>간이 계산</strong>이며, 실제 원천징수세액은 회사(퇴직연금 사업자)의 정산과 중간정산·휴직기간 제외 등에 따라 달라질 수 있습니다. 1년 미만 재직·주 15시간 미만 근로자는 퇴직금 지급 대상이 아닙니다.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'severance-calculator',
        title: '퇴직금 계산기',
        subtitle: dateLabel(r.start) + ' ~ ' + dateLabel(r.end) + ' · 재직 ' + fmtNum(r.workDays) + '일',
        main: { label: '세후 퇴직금', value: fmtWon(r.net), note: '세전 퇴직금 ' + fmtWon(r.severance) },
        items: [
          { label: '1일 평균임금', value: fmtWon(r.dailyAvg) },
          { label: '세전 퇴직금', value: fmtWon(r.severance) },
          { label: '퇴직소득세+지방소득세', value: fmtWon(r.totalTax) },
          { label: '실수령액', value: fmtWon(r.net), emphasis: true }
        ],
        footnote: '간이 계산 · 실제 원천징수세액과 다를 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    start: '2021-01-01',
    end: '2026-09-30',
    pay3m: '13800000',
    annualBonus: '7360000',
    annualLeave: '3680000'
  };

  var ZERO = {
    label: '세전 퇴직금',
    value: '0원',
    hint: '입사일·퇴사일과 최근 3개월 급여를 입력하면 예상 퇴직금과 세금을 바로 계산합니다.',
    stats: [['재직일수', '0일'], ['1일 평균임금', '0원'], ['퇴직소득세 + 지방소득세 (간이)', '0원'], ['실수령액', '0원']]
  };

  function formatTodayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (dd.length < 2 ? '0' + dd : dd);
  }

  function initDom() {
    var form = document.getElementById('sev-form');
    if (!form) return;

    var startInput = document.getElementById('sev-start');
    var endInput = document.getElementById('sev-end');
    var payInput = document.getElementById('sev-pay');
    var bonusInput = document.getElementById('sev-bonus');
    var leaveInput = document.getElementById('sev-leave');
    var resetBtn = document.getElementById('sev-reset');
    var exampleBtn = document.getElementById('sev-example');
    var copyBtn = document.getElementById('sev-copy');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      return {
        start: startInput ? startInput.value : '',
        end: endInput ? endInput.value : '',
        pay3m: payInput ? payInput.value : '',
        annualBonus: bonusInput ? bonusInput.value : '',
        annualLeave: leaveInput ? leaveInput.value : ''
      };
    }

    var lastResult = null;

    function calculate() {
      var blank = function (el) { return String(el ? el.value : '').trim() === ''; };
      if (blank(startInput) || blank(endInput) || blank(payInput)) {
        lastResult = null;
        MoaZero.show(document.getElementById('sev-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('sev-start', DEFAULTS.start);
      setField('sev-end', DEFAULTS.end);
      setField('sev-pay', DEFAULTS.pay3m);
      setField('sev-bonus', DEFAULTS.annualBonus);
      setField('sev-leave', DEFAULTS.annualLeave);
    }

    // 초기 상태·초기화: 입력칸은 비우고 퇴사일만 오늘로 둡니다(계산 결과 0).
    function applyZero() {
      form.reset();
      setField('sev-start', '');
      setField('sev-end', formatTodayISO());
      setField('sev-pay', '');
      setField('sev-bonus', '');
      setField('sev-leave', '');
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyZero();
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

    applyZero();
    calculate();
  }

  global.MoaSeverance = {
    SERVICE_DEDUCTION: SERVICE_DEDUCTION,
    CONVERTED_DEDUCTION: CONVERTED_DEDUCTION,
    TAX_BRACKETS: TAX_BRACKETS,
    LOCAL_TAX_RATE: LOCAL_TAX_RATE,
    MIN_WORK_DAYS: MIN_WORK_DAYS,
    DEFAULTS: DEFAULTS,
    compute: compute,
    serviceYears: serviceYears,
    serviceDeduction: serviceDeduction,
    convertedSalaryDeduction: convertedSalaryDeduction,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
