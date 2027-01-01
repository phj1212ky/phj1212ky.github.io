/*
 * 2027·2026 최저시급·주휴수당 알바 월급 계산기 (parttimepay.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 적용 연도(2026/2027)를 고를 수 있고, 기본값은 한국시간 날짜로 정합니다(2027-01-01부터 2027).
 *  - 2027년 적용 최저임금: 시간급 10,700원 (2026-08-05 고시) · 월 환산액 2,236,300원 · 3.7% 인상
 *  - 2026년 적용 최저임금: 시간급 10,320원 (고용노동부 고시 제2025-47호, 2025-08-05)
 *      · 월 환산액 2,156,880원 (주 40시간·월 209시간 기준) · 2.9% 인상
 *      · 수습(1년 이상 근로계약, 최초 3개월)은 최저임금의 90%까지 감액 가능 → 9,288원
 *  - 주휴수당: 1주 소정근로시간 15시간 이상 + 소정근로일 개근 시
 *      주휴시간 = min(8, 주 소정근로시간 ÷ 40 × 8), 주휴수당 = 주휴시간 × 시급
 *  - 월 환산: 월 소정근로시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12, 반올림
 *      (주 40시간 + 주휴 8시간이면 48 × 365 ÷ 7 ÷ 12 = 208.57 → 209시간 = 2026년 최저임금 월 환산 기준)
 *      세전 월급 = 월 소정근로시간 × 시급
 *  - 4대보험 2026년 근로자 부담: 국민연금 4.75%(기준소득월액 41만~659만 원),
 *      건강보험 3.595%, 장기요양 건강보험료의 13.14%, 고용보험 0.9% — 각각 10원 미만 절사
 *  - 4대보험 2027년 근로자 부담: 국민연금 5%, 건강보험 3.595%(동결), 장기요양 건강보험료의 13.90%(0.9994% ÷ 7.19%),
 *      고용보험 1.0%(보험료징수법 시행령 일부개정령 대통령령 제37053호, 2026-12-31 공포·2027-01-01 시행)
 *  - 사업소득 원천징수: 2026년 지급분 3.3%(소득세 3% + 지방 0.3%), 2027-01-01 이후 지급분 2.2%(2% + 0.2%).
 *      보험모집인·의료보건용역 등 일부 직종은 2027년에도 3.3% 유지(insurance: 'tax33keep')
 *  - 소득세는 연간 환산 후 근로소득공제·인적공제(본인)·4대보험료 공제·기본세율·근로소득세액공제로 간이 계산
 *  - 참고용 추정치입니다. 실제 급여명세서와 다를 수 있습니다.
 */
(function (global) {
  'use strict';

  var MIN_WAGE_2026 = 10320;
  var MIN_WAGE_2027 = 10700;
  var PROBATION_RATE = 0.90;
  var WEEKLY_HOLIDAY_THRESHOLD_HOURS = 15;
  var WEEKS_PER_MONTH_FACTOR = 365 / 7 / 12;
  var RATES = {
    pension: 0.0475,
    pensionBaseMin: 410000,
    pensionBaseMax: 6590000,
    health: 0.03595,
    longTermCareOfHealth: 0.1314,
    employment: 0.009,
    tax33Income: 0.03,
    tax33Local: 0.003,
    localIncomeTax: 0.10,
    basicDeductionSelf: 1500000,
    earnedCreditThreshold: 1300000
  };

  // ---------- 적용 연도별 기준 (RATES 는 2026년 값, 여기서 연도별로 덮어씀) ----------
  var YEARS = {
    2026: {
      minWage: MIN_WAGE_2026,
      pension: 0.0475, health: 0.03595, longTermCareOfHealth: 0.1314, employment: 0.009,
      employmentPlanned: false,
      withholdingIncome: 0.03, withholdingLocal: 0.003,
      text: { pension: '4.75%', health: '3.595%', longTermCare: '13.14%', employment: '0.9%', withholding: '3.3%', withholdingIncome: '3%', withholdingLocal: '0.3%' }
    },
    2027: {
      minWage: MIN_WAGE_2027,
      pension: 0.05, health: 0.03595, longTermCareOfHealth: 0.139, employment: 0.01,
      employmentPlanned: false, employmentCurrent: 0.009,
      withholdingIncome: 0.02, withholdingLocal: 0.002,
      text: { pension: '5%', health: '3.595%', longTermCare: '13.90%', employment: '1.0%', withholding: '2.2%', withholdingIncome: '2%', withholdingLocal: '0.2%' }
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

  function probationWage(year) {
    return Math.round(YEARS[year].minWage * PROBATION_RATE);
  }

  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, base: 0 },
    { upTo: 50000000, rate: 0.15, base: 840000 },
    { upTo: 88000000, rate: 0.24, base: 6240000 },
    { upTo: 150000000, rate: 0.35, base: 15360000 },
    { upTo: 300000000, rate: 0.38, base: 37060000 },
    { upTo: 500000000, rate: 0.40, base: 94060000 },
    { upTo: 1000000000, rate: 0.42, base: 174060000 },
    { upTo: Infinity, rate: 0.45, base: 384060000 }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function toBool(value) {
    if (value === true || value === 1) return true;
    if (value === false || value === 0 || value === null || value === undefined) return false;
    var s = String(value).toLowerCase();
    return s === '1' || s === 'true' || s === 'on' || s === 'yes';
  }

  function floor10(x) {
    return Math.floor(x / 10) * 10;
  }

  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  /** 근로소득공제 (소득세법 제47조) */
  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    d = Math.min(d, 20000000);
    return Math.min(Math.round(d), gross);
  }

  function bracketTax(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      var b = BRACKETS[i];
      if (taxBase <= b.upTo) {
        var prev = i === 0 ? 0 : BRACKETS[i - 1].upTo;
        return Math.round(b.base + (taxBase - prev) * b.rate);
      }
    }
    return 0;
  }

  function earnedCreditLimit(gross) {
    if (gross <= 33000000) return 740000;
    if (gross <= 70000000) return Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    if (gross <= 120000000) return Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    return Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  }

  /** 연간 근로소득 기준 소득세 (근로소득세액공제 반영, 지방소득세 제외) */
  function annualIncomeTax(gross, pensionAnnual, healthAnnual) {
    if (gross <= 0) return 0;
    var earnedDeduction = earnedIncomeDeduction(gross);
    var taxBase = Math.max(0, gross - earnedDeduction - RATES.basicDeductionSelf - pensionAnnual - healthAnnual);
    var calc = bracketTax(taxBase);
    var raw = calc <= RATES.earnedCreditThreshold ? calc * 0.55 : 715000 + (calc - RATES.earnedCreditThreshold) * 0.30;
    var credit = Math.min(raw, earnedCreditLimit(gross));
    return Math.max(0, Math.round(calc - Math.min(credit, calc)));
  }

  /** 주휴시간 (주 소정근로시간 15시간 미만이면 0) */
  function holidayHoursFor(weeklyHours) {
    if (weeklyHours < WEEKLY_HOLIDAY_THRESHOLD_HOURS) return 0;
    return Math.min(8, round2(weeklyHours / 40 * 8));
  }

  function compute(input) {
    input = input || {};
    var year = resolveYear(input.year);
    var Y = YEARS[year];

    var wage = toNumber(input.wage);
    if (!isFinite(wage) || wage <= 0) return { error: '시급을 0보다 큰 숫자로 입력하세요.' };
    if (wage > 1000000) return { error: '시급이 너무 큽니다.' };
    wage = Math.round(wage);

    var hours = toNumber(input.hours);
    if (!isFinite(hours) || hours <= 0 || hours > 24) return { error: '일 근무시간을 0 초과 24 이하로 입력하세요.' };
    hours = round2(hours);

    var days = toNumber(input.days);
    if (!isFinite(days) || days < 1 || days > 7 || Math.floor(days) !== days) {
      return { error: '주 근무일수를 1~7 사이의 정수로 입력하세요.' };
    }

    var includeHoliday = input.includeHoliday === undefined ? true : toBool(input.includeHoliday);
    var probation = toBool(input.probation);
    var insurance = input.insurance === 'tax33' || input.insurance === 'tax33keep' || input.insurance === 'four' ? input.insurance : 'none';

    var legalMinWage = probation ? probationWage(year) : Y.minWage;
    var belowMinWage = wage < legalMinWage;
    var minWageGap = belowMinWage ? legalMinWage - wage : 0;

    var weeklyHours = round2(hours * days);
    var holidayEligible = weeklyHours >= WEEKLY_HOLIDAY_THRESHOLD_HOURS;
    var holidayHours = holidayHoursFor(weeklyHours);
    var holidayIncluded = includeHoliday && holidayEligible;
    var holidayPayWeekly = holidayIncluded ? Math.round(holidayHours * wage) : 0;
    var weeklyBase = Math.round(hours * days * wage);
    var weeklyPay = weeklyBase + holidayPayWeekly;

    // 월 소정근로시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12, 반올림
    // (주 40시간 + 주휴 8시간이면 48 × 365 ÷ 7 ÷ 12 = 208.57 → 209시간 = 고용노동부 월 환산 기준)
    var totalWeeklyHours = weeklyHours + (holidayIncluded ? holidayHours : 0);
    var monthlyHours = Math.round(totalWeeklyHours * WEEKS_PER_MONTH_FACTOR);
    var monthlyGross = monthlyHours * wage;
    var monthlyHoliday = (holidayIncluded && totalWeeklyHours > 0)
      ? Math.round(monthlyHours * holidayHours / totalWeeklyHours * wage)
      : 0;
    var monthlyBase = monthlyGross - monthlyHoliday;
    var annualGross = monthlyGross * 12;

    var deduction = {
      pension: 0, health: 0, longTermCare: 0, employment: 0,
      incomeTax: 0, localIncomeTax: 0, total: 0
    };
    var taxNote = '';

    var employmentIfCurrent = null;
    var withholding = null;

    if (insurance === 'tax33' || insurance === 'tax33keep') {
      var W = insurance === 'tax33keep' ? YEARS[2026] : Y; // 3.3% 유지 직종은 2027년에도 종전 세율
      withholding = { total: W.text.withholding, income: W.text.withholdingIncome, local: W.text.withholdingLocal };
      deduction.incomeTax = Math.round(monthlyGross * W.withholdingIncome);
      deduction.localIncomeTax = Math.round(monthlyGross * W.withholdingLocal);
      taxNote = withholding.total + ' 사업소득 원천징수 (소득세 ' + withholding.income + ' + 지방소득세 ' + withholding.local + ')';
    } else if (insurance === 'four') {
      var pensionBase = Math.min(Math.max(monthlyGross, RATES.pensionBaseMin), RATES.pensionBaseMax);
      deduction.pension = floor10(pensionBase * Y.pension);
      deduction.health = floor10(monthlyGross * Y.health);
      deduction.longTermCare = floor10(deduction.health * Y.longTermCareOfHealth);
      deduction.employment = floor10(monthlyGross * Y.employment);
      if (Y.employmentPlanned) employmentIfCurrent = floor10(monthlyGross * Y.employmentCurrent);
      var annualTax = annualIncomeTax(annualGross, deduction.pension * 12,
        (deduction.health + deduction.longTermCare + deduction.employment) * 12);
      deduction.incomeTax = Math.round(annualTax / 12);
      deduction.localIncomeTax = Math.round(deduction.incomeTax * RATES.localIncomeTax);
      taxNote = '4대보험 근로자 부담 ' + year + '년 요율' + (Y.employmentPlanned ? '(고용보험은 예정)' : '') + ' + 근로소득세 간이 계산';
    }
    deduction.total = deduction.pension + deduction.health + deduction.longTermCare +
      deduction.employment + deduction.incomeTax + deduction.localIncomeTax;

    var netPay = monthlyGross - deduction.total;
    var annualNet = Math.round(netPay * 12);

    return {
      year: year,
      wage: wage,
      hours: hours,
      days: days,
      includeHoliday: includeHoliday,
      probation: probation,
      insurance: insurance,
      legalMinWage: legalMinWage,
      belowMinWage: belowMinWage,
      minWageGap: minWageGap,
      weeklyHours: weeklyHours,
      holidayEligible: holidayEligible,
      holidayIncluded: holidayIncluded,
      holidayHours: holidayHours,
      holidayPayWeekly: holidayPayWeekly,
      weeklyBase: weeklyBase,
      weeklyPay: weeklyPay,
      monthlyHours: monthlyHours,
      monthlyBase: monthlyBase,
      monthlyHoliday: monthlyHoliday,
      monthlyGross: monthlyGross,
      annualGross: annualGross,
      deduction: deduction,
      taxNote: taxNote,
      withholding: withholding,
      employmentIfCurrent: employmentIfCurrent,
      netPay: netPay,
      annualNet: annualNet
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }

  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return fmtNum(n) + '원';
  }

  function fmtHour(n) {
    if (!isFinite(n)) return '—';
    var v = Math.round(n * 100) / 100;
    return (Number.isInteger(v) ? v.toLocaleString('ko-KR') : v.toLocaleString('ko-KR', { maximumFractionDigits: 2 })) + '시간';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var s = '알바 월급 계산 · 시급 ' + fmtWon(r.wage) + ' · 주 ' + r.days + '일 × ' + fmtHour(r.hours) + ' → 세전 월급 ' + fmtWon(r.monthlyGross) +
      ' · 공제 ' + fmtWon(r.deduction.total) + ' → 월 실수령액 ' + fmtWon(r.netPay);
    if (r.belowMinWage) s += ' (' + r.year + ' 최저임금 ' + fmtWon(r.legalMinWage) + ' 미달)';
    return s;
  }

  function render(r) {
    var box = document.getElementById('pt-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var Y = YEARS[r.year];
    var T = Y.text;
    var minWageText = fmtNum(Y.minWage) + '원';

    var badgeText, badgeClass;
    if (r.belowMinWage) { badgeText = '법정 최저임금 미달 · 주 ' + r.weeklyHours + '시간'; badgeClass = 'taxed'; }
    else if (!r.holidayEligible) { badgeText = '주 ' + r.weeklyHours + '시간 (주휴수당 없음)'; badgeClass = 'taxed'; }
    else { badgeText = '주 ' + r.weeklyHours + '시간 · 주휴수당 포함'; badgeClass = 'free'; }

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + r.year + '년 기준 · ' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">월 실수령액 (예상)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.netPay) + '</span>';
    html += '</div>';

    var sub = '시급 <strong>' + fmtWon(r.wage) + '</strong> × 주 ' + r.days + '일 × ' + fmtHour(r.hours) +
      ' → 세전 월급 <strong>' + fmtWon(r.monthlyGross) + '</strong>(주휴수당 ' + fmtWon(r.monthlyHoliday) + ')';
    if (r.deduction.total > 0) sub += '에서 공제 <strong>' + fmtWon(r.deduction.total) + '</strong>을 빼면 <strong>' + fmtWon(r.netPay) + '</strong>입니다.';
    else sub += '으로 공제가 없습니다.';
    html += '<p class="result-sub" id="out-summary">' + sub + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">세전 월급</div><div class="stat-value" id="out-monthly-gross">' + fmtWon(r.monthlyGross) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">주휴수당 (월 환산)</div><div class="stat-value" id="out-monthly-holiday">' + fmtWon(r.monthlyHoliday) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">주급 (세전)</div><div class="stat-value" id="out-weekly">' + fmtWon(r.weeklyPay) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">공제 합계</div><div class="stat-value" id="out-deduction">' + fmtWon(r.deduction.total) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">월 소정근로시간</div><div class="stat-value" id="out-monthly-hours">' + fmtHour(r.monthlyHours) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">연간 실수령 (예상)</div><div class="stat-value" id="out-annual-net">' + fmtWon(r.annualNet) + '</div></div>';
    html += '</div>';

    // ---- 최저임금 확인 ----
    html += '<h3 class="sub-title" id="out-minwage-title">' + r.year + '년 최저임금 확인</h3>';
    if (r.belowMinWage) {
      html += '<div class="note-box warn" id="out-minwage"><strong>최저임금 미달</strong> — ' + r.year + '년 법정 최저시급은 ' + fmtWon(r.legalMinWage) + '입니다. 입력한 시급 ' + fmtWon(r.wage) +
        '은 ' + fmtWon(r.minWageGap) + ' 부족합니다. ' + (r.probation ? '(수습 최초 3개월 90% 기준)' : '(수습 감액은 1년 이상 근로계약의 최초 3개월에만 가능)') + '</div>';
    } else {
      html += '<p class="result-sub" id="out-minwage">' + r.year + '년 법정 최저시급 <strong>' + fmtWon(r.legalMinWage) + '</strong>' +
        (r.probation ? ' <span class="muted">(수습 최초 3개월 90% = ' + fmtWon(probationWage(r.year)) + ')</span>' : '') +
        ' 대비 입력 시급은 <strong>' + fmtWon(r.wage) + '</strong> — 최저임금 이상입니다. 주휴수당을 포함한 시간당 환산임금도 최저임금 이상인지 확인하세요.</p>';
    }
    if (!r.holidayEligible) {
      html += '<div class="note-box warn" id="out-under15">주 소정근로시간이 ' + r.weeklyHours + '시간(15시간 미만)이면 <strong>주휴수당이 없고</strong> 건강·연금보험 등 4대보험 가입 대상에서도 제외될 수 있습니다.</div>';
    } else if (!r.includeHoliday) {
      html += '<div class="note-box warn" id="out-holiday-off">주 15시간 이상 근무하므로 <strong>주휴수당을 받을 수 있는 대상</strong>입니다. 계산에서 주휴수당을 뺐으니 꼭 확인하세요.</div>';
    }

    // ---- 주휴수당 계산 ----
    html += '<h3 class="sub-title" id="out-holiday-title">주휴수당 계산</h3>';
    html += '<div class="calc-formula" id="out-holiday-formula">' +
      '주 소정근로시간 = ' + fmtHour(r.hours) + ' × ' + r.days + '일 = <strong>' + fmtHour(r.weeklyHours) + '</strong> → ' + (r.holidayEligible ? '15시간 이상 ✓ 주휴수당 대상' : '15시간 미만 ✗ 주휴수당 없음') + '<br>' +
      '주휴시간 = 주 소정근로시간 ÷ 40 × 8 = <strong>' + fmtHour(r.holidayHours) + '</strong><br>' +
      '주휴수당 = 주휴시간 ' + fmtHour(r.holidayHours) + ' × 시급 ' + fmtWon(r.wage) + ' = <strong>' + fmtWon(r.holidayPayWeekly) + '</strong>/주' +
      (r.includeHoliday ? '' : ' (계산에서 제외됨)') + ' · 월 환산 <strong>' + fmtWon(r.monthlyHoliday) + '</strong></div>';

    // ---- 월급 구성·공제 내역 ----
    html += '<h3 class="sub-title" id="out-table-title">월급 구성·공제 내역</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-table"><thead><tr><th scope="col">구분</th><th scope="col">금액(월)</th><th scope="col">계산</th></tr></thead><tbody>';
    html += '<tr><td>기본급 (소정근로)</td><td>' + fmtWon(r.monthlyBase) + '</td><td>' + fmtHour(r.hours) + ' × ' + r.days + '일 × ' + fmtWon(r.wage) + ' × 365÷7÷12</td></tr>';
    html += '<tr><td>주휴수당</td><td>' + fmtWon(r.monthlyHoliday) + '</td><td>' + (r.holidayIncluded ? fmtHour(r.holidayHours) + ' × ' + fmtWon(r.wage) + ' × 365÷7÷12' : (r.holidayEligible ? '제외 선택' : '주 15시간 미만')) + '</td></tr>';
    html += '<tr><td><strong>세전 월급</strong></td><td><strong>' + fmtWon(r.monthlyGross) + '</strong></td><td>월 소정근로시간 ' + fmtHour(r.monthlyHours) + ' 환산</td></tr>';
    if (r.insurance === 'four') {
      html += '<tr><td>국민연금 (' + T.pension + ')</td><td>−' + fmtWon(r.deduction.pension) + '</td><td>기준소득월액 41만~659만 원 범위</td></tr>';
      html += '<tr><td>건강보험 (' + T.health + ')</td><td>−' + fmtWon(r.deduction.health) + '</td><td>보수월액 기준</td></tr>';
      html += '<tr><td>장기요양 (건강보험료의 ' + T.longTermCare + ')</td><td>−' + fmtWon(r.deduction.longTermCare) + '</td><td>건강보험료 × ' + T.longTermCare + '</td></tr>';
      html += '<tr><td>고용보험 (' + T.employment + (Y.employmentPlanned ? ' 예정' : '') + ')</td><td>−' + fmtWon(r.deduction.employment) + '</td><td>' + (Y.employmentPlanned ? '확정 전 예정 요율 · 현행 0.9%면 ' + fmtWon(r.employmentIfCurrent) : '실업급여분 근로자 부담') + '</td></tr>';
      html += '<tr><td>근로소득세</td><td>−' + fmtWon(r.deduction.incomeTax) + '</td><td>연간 환산 소득세 ÷ 12 (간이)</td></tr>';
      html += '<tr><td>지방소득세 (10%)</td><td>−' + fmtWon(r.deduction.localIncomeTax) + '</td><td>근로소득세 × 10%</td></tr>';
    } else if (r.withholding) {
      html += '<tr><td>소득세 (' + r.withholding.income + ')</td><td>−' + fmtWon(r.deduction.incomeTax) + '</td><td>세전 월급 × ' + r.withholding.income + '</td></tr>';
      html += '<tr><td>지방소득세 (' + r.withholding.local + ')</td><td>−' + fmtWon(r.deduction.localIncomeTax) + '</td><td>세전 월급 × ' + r.withholding.local + '</td></tr>';
    } else {
      html += '<tr><td>공제</td><td>0원</td><td>공제 없음 선택 (일용·단기 등)</td></tr>';
    }
    html += '<tr><td><strong>공제 합계</strong></td><td><strong>−' + fmtWon(r.deduction.total) + '</strong></td><td>' + escapeHtml(r.taxNote || '선택한 공제 방식 없음') + '</td></tr>';
    html += '<tr><td><strong>월 실수령액</strong></td><td><strong>' + fmtWon(r.netPay) + '</strong></td><td>세전 월급 − 공제 합계</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="calc-formula" id="out-formula">';
    html += '<strong>주급</strong> = (' + fmtHour(r.hours) + ' × ' + r.days + '일 × ' + fmtWon(r.wage) + ') + 주휴수당 ' + fmtWon(r.holidayPayWeekly) + ' = <strong>' + fmtWon(r.weeklyPay) + '</strong><br>';
    html += '<strong>세전 월급</strong> = 주급 ' + fmtWon(r.weeklyPay) + ' × 365 ÷ 7 ÷ 12 = <strong>' + fmtWon(r.monthlyGross) + '</strong> (월 ' + fmtHour(r.monthlyHours) + ')<br>';
    html += '<strong>월 실수령액</strong> = 세전 월급 ' + fmtWon(r.monthlyGross) + ' − 공제 ' + fmtWon(r.deduction.total) + ' = <strong>' + fmtWon(r.netPay) + '</strong>';
    html += '</div>';

    if (r.insurance === 'four' && Y.employmentPlanned) {
    }
    if (r.withholding && r.year === 2027) {
      html += '<div class="note-box" id="out-withholding">사업소득 원천징수세율은 <strong>돈을 받는 날(지급일)</strong> 기준입니다. 2027년 1월 1일 이후 지급분부터 2.2%(소득세 2% + 지방소득세 0.2%)이고, 보험모집인·방문판매원·의료보건용역 등 일부 직종은 3.3%가 유지됩니다.</div>';
    }

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 ' + r.year + '년 최저임금 고시(시간급 ' + minWageText + ')와 ' + r.year + '년 4대보험 요율' + (Y.employmentPlanned ? '(고용보험은 예정)' : '') + '로 계산한 <strong>참고용 추정치</strong>입니다. 실제 급여는 회사 급여 규정(기본급·수당·상여 구조), 실제 근무일수·지각·조퇴, 국민연금 기준소득월액·건강보험 보수월액 정산, 부양가족 수·비과세 식대 등에 따라 달라질 수 있습니다. 주휴수당은 5인 미만 사업장에도 적용되며, 5인 이상 사업장이라면 연장·야간·휴일 가산수당도 함께 확인하세요.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        toolId: 'part-time-pay-calculator',
        title: r.year + ' 최저시급·주휴수당 알바 월급 계산기',
        subtitle: '시급 ' + fmtWon(r.wage) + ' · 주 ' + r.days + '일 × ' + fmtHour(r.hours) + ' · 주휴수당 ' + (r.holidayIncluded ? '포함' : '제외'),
        main: {
          label: '월 실수령액(예상)',
          value: fmtWon(r.netPay),
          note: '세전 ' + fmtWon(r.monthlyGross) + ' · 공제 ' + fmtWon(r.deduction.total)
        },
        items: [
          { label: '세전 월급', value: fmtWon(r.monthlyGross) },
          { label: '주휴수당(월)', value: fmtWon(r.monthlyHoliday) },
          { label: '주급(세전)', value: fmtWon(r.weeklyPay) },
          { label: '공제 합계', value: fmtWon(r.deduction.total) }
        ],
        footnote: r.year + '년 최저시급 ' + minWageText + ' 기준 참고용 추정치' + (r.insurance === 'four' && Y.employmentPlanned ? ' (고용보험 1.0%는 예정)' : '')
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    year: String(defaultYear()),
    wage: String(YEARS[defaultYear()].minWage),
    hours: '8',
    days: '5',
    includeHoliday: true,
    probation: false,
    insurance: 'none'
  };

  var ZERO = {
    label: '월 실수령액 (예상)',
    value: '0원',
    hint: '시급·일 근무시간·주 근무일수를 입력하면 주휴수당을 포함한 월 급여를 바로 계산합니다.',
    stats: [['세전 월급', '0원'], ['주휴수당 (월 환산)', '0원'], ['주급 (세전)', '0원'], ['연간 실수령 (예상)', '0원']]
  };

  function initDom() {
    var form = document.getElementById('pt-form');
    if (!form) return;

    var yearEl = document.getElementById('pt-year');
    var wageEl = document.getElementById('pt-wage');
    var hoursEl = document.getElementById('pt-hours');
    var daysEl = document.getElementById('pt-days');
    var holidayEl = document.getElementById('pt-holiday');
    var probationEl = document.getElementById('pt-probation');
    var insuranceEl = document.getElementById('pt-insurance');

    function readInputs() {
      return {
        year: yearEl ? yearEl.value : '',
        wage: wageEl ? wageEl.value : '',
        hours: hoursEl ? hoursEl.value : '',
        days: daysEl ? daysEl.value : '',
        includeHoliday: holidayEl ? holidayEl.checked : true,
        probation: probationEl ? probationEl.checked : false,
        insurance: insuranceEl ? insuranceEl.value : 'none'
      };
    }

    var currentYear = defaultYear();

    function setText(id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    }

    /** 연도에 따라 바뀌는 입력란 안내 문구 */
    function updateYearLabels() {
      var Y = YEARS[currentYear];
      setText('pt-minwage-hint', currentYear + '년 최저시급은 ' + fmtWon(Y.minWage) + '입니다.');
      setText('pt-minwage-btn', '최저시급 ' + fmtWon(Y.minWage) + ' 넣기');
      setText('pt-probation-label', '수습 최초 3개월 (최저시급 90% = ' + fmtWon(probationWage(currentYear)) + '까지 가능)');
      setText('pt-opt-tax33', Y.text.withholding + ' 사업소득 원천징수 (프리랜서·계약직)');
    }

    /** 연도 선택값을 반영. 시급이 이전 연도 최저시급 그대로면 새 연도 최저시급으로 바꿈 */
    function syncYear() {
      var next = resolveYear(yearEl ? yearEl.value : '');
      if (yearEl && yearEl.value !== String(next)) yearEl.value = String(next);
      if (next === currentYear) return;
      if (wageEl && toNumber(wageEl.value) === YEARS[currentYear].minWage) wageEl.value = String(YEARS[next].minWage);
      currentYear = next;
      updateYearLabels();
    }

    function applyDefaults(year) {
      currentYear = YEARS[year] ? year : defaultYear();
      if (yearEl) yearEl.value = String(currentYear);
      updateYearLabels();
      if (wageEl) wageEl.value = String(YEARS[currentYear].minWage);
      if (hoursEl) hoursEl.value = DEFAULTS.hours;
      if (daysEl) daysEl.value = DEFAULTS.days;
      if (holidayEl) holidayEl.checked = DEFAULTS.includeHoliday;
      if (probationEl) probationEl.checked = DEFAULTS.probation;
      if (insuranceEl) insuranceEl.value = DEFAULTS.insurance;
    }

    var lastResult = null;
    function calculate() {
      syncYear();
      var wageRaw = wageEl ? wageEl.value : '';
      var hoursRaw = hoursEl ? hoursEl.value : '';
      var daysRaw = daysEl ? daysEl.value : '';
      if (String(wageRaw).trim() === '' || String(hoursRaw).trim() === '' || String(daysRaw).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('pt-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(); });

    var resetBtn = document.getElementById('pt-reset');
    var exampleBtn = document.getElementById('pt-example');
    var copyBtn = document.getElementById('pt-copy');
    var minBtn = document.getElementById('pt-minwage-btn');

    if (resetBtn) resetBtn.addEventListener('click', function () {
      form.reset();
      currentYear = defaultYear();
      if (yearEl) yearEl.value = String(currentYear);
      updateYearLabels();
      calculate();
    });
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyDefaults(currentYear); calculate(); });
    if (minBtn) {
      minBtn.addEventListener('click', function () {
        if (wageEl) wageEl.value = String(YEARS[currentYear].minWage);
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
        } else { done(false); }
      });
    }

    // 연도 선택이 생기기 전에 공유된 링크(pt-wage는 있고 pt-year는 없음)는 2026년 기준으로 엽니다.
    var legacyLink = /[?&#]pt-wage=/.test(location.search + location.hash) && !/[?&#]pt-year=/.test(location.search + location.hash);
    currentYear = legacyLink ? 2026 : defaultYear();
    if (yearEl) yearEl.value = String(currentYear);
    updateYearLabels();
    calculate();
  }

  global.MoaPartTimePay = {
    MIN_WAGE_2026: MIN_WAGE_2026,
    MIN_WAGE_2027: MIN_WAGE_2027,
    YEARS: YEARS,
    defaultYear: defaultYear,
    PROBATION_RATE: PROBATION_RATE,
    RATES: RATES,
    DEFAULTS: DEFAULTS,
    holidayHoursFor: holidayHoursFor,
    earnedIncomeDeduction: earnedIncomeDeduction,
    bracketTax: bracketTax,
    annualIncomeTax: annualIncomeTax,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
