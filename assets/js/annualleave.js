/*
 * 연차 개수·미사용 연차수당 계산기 (annualleave.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 근로기준법 제60조(2026. 6. 9. 개정, 2027-06-10 시행) 기준
 *      · 계속 근로 1년 미만: 1개월 개근 시 1일 (최초 1년 동안 최대 11일)
 *      · 1년 이상 80% 이상 출근: 15일
 *      · 3년 이상: 최초 1년을 초과하는 계속 근로 연수 매 2년마다 1일 가산, 총 25일 한도
 *        → 1~2년 15일, 3~4년 16일, 5~6년 17일, …, 21년 이상 25일
 *  - 1일 통상임금 = 월 통상임금 ÷ 209시간 × 8시간 (주 40시간·1일 8시간 기준)
 *      (209시간 = (주 소정근로 40시간 + 주휴 8시간) × 365 ÷ 7 ÷ 12)
 *  - 미사용 연차수당 = 잔여 연차 일수 × 1일 통상임금 (세전)
 *  - 날짜는 UTC 일련번호로 바꿔 시간대·서머타임 영향 없이 계산합니다(입사일·기준일 모두 날짜만 비교).
 *  - 참고용 추정치이며 실제 발생 연차·수당은 회사 취업규칙과 근로계약에 따라 달라질 수 있습니다.
 */
(function (global) {
  'use strict';

  var DAY_MS = 86400000;
  var MONTHLY_HOURS = 209;   // 월 통상임금 산정 기준시간 (주 40시간 + 주휴 8시간)
  var DAILY_HOURS = 8;       // 1일 소정근로시간
  var BASE_DAYS = 15;        // 1년 이상 기본 연차
  var MAX_DAYS = 25;         // 가산 포함 최대 연차
  var MAX_UNDER_1Y = 11;     // 1년 미만 월 개근 최대 11일
  var MAX_WAGE = 1e10;
  var MAX_YEARS = 60;
  var MAX_USED = 365;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function round1(x) {
    return Math.round(x * 10) / 10;
  }

  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function isLeap(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, month) {
    if (month === 2) return isLeap(year) ? 29 : 28;
    if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
    return 31;
  }

  /** "YYYY-MM-DD" (또는 YYYY-M-D) → { y, m, d } / 잘못되면 null */
  function parseISO(value) {
    if (value === null || value === undefined) return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
    if (!m) return null;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    if (y < 1900 || y > 2200) return null;
    if (mo < 1 || mo > 12) return null;
    if (d < 1 || d > daysInMonth(y, mo)) return null;
    return { y: y, m: mo, d: d };
  }

  function formatISO(p) {
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
  }

  function serial(p) {
    return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS);
  }

  /** 말일 보정 월 더하기: 1월 31일 + 1개월 = 2월 28·29일 */
  function addMonths(p, n) {
    var total = p.y * 12 + (p.m - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    var d = Math.min(p.d, daysInMonth(y, m));
    return { y: y, m: m, d: d };
  }

  /** hire ~ base 사이에 지난 '꽉 찬 개월 수' (기념일 기준) */
  function fullMonths(hire, base) {
    var months = (base.y - hire.y) * 12 + (base.m - hire.m);
    if (months < 0) return 0;
    while (months > 0 && serial(addMonths(hire, months)) > serial(base)) months -= 1;
    while (serial(addMonths(hire, months + 1)) <= serial(base)) months += 1;
    return months;
  }

  /** 근속연수(만 N년) 기준 법정 연차 일수 */
  function tenureDays(years) {
    if (years < 1) return 0;
    if (years < 3) return BASE_DAYS;
    return Math.min(MAX_DAYS, BASE_DAYS + Math.floor((years - 1) / 2));
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var mode = input.mode === 'years' ? 'years' : 'hire';

    var monthlyWage = toNumber(input.monthlyWage);
    if (!isFinite(monthlyWage) || monthlyWage <= 0) return { error: '월 통상임금을 0보다 큰 숫자로 입력하세요.' };
    if (monthlyWage > MAX_WAGE) return { error: '월 통상임금이 너무 큽니다.' };

    var used = (input.usedDays === undefined || input.usedDays === null || input.usedDays === '') ? 0 : toNumber(input.usedDays);
    if (!isFinite(used) || used < 0) return { error: '사용 연차 일수를 0 이상의 숫자로 입력하세요.' };
    if (used > MAX_USED) return { error: '사용 연차 일수가 너무 큽니다.' };
    used = round1(used);

    var totalDays;
    var years;
    var months;
    var remMonths = 0;
    var underOneYear = false;
    var nextAccrual = '';
    var hireISO = '';
    var baseISO = '';

    if (mode === 'hire') {
      var hire = parseISO(input.hireDate);
      if (!hire) return { error: '입사일을 올바른 날짜로 입력하세요.' };
      var base = parseISO(input.baseDate);
      if (!base) return { error: '기준일을 올바른 날짜로 입력하세요.' };
      if (serial(base) < serial(hire)) return { error: '기준일은 입사일과 같거나 이후여야 합니다.' };
      hireISO = formatISO(hire);
      baseISO = formatISO(base);

      months = fullMonths(hire, base);
      years = Math.floor(months / 12);
      if (years < 1) {
        underOneYear = true;
        remMonths = months;
        totalDays = Math.min(months, MAX_UNDER_1Y);
        // 다음 월차(또는 입사 1년 만기 15일) 발생 예정일
        nextAccrual = formatISO(addMonths(hire, months < MAX_UNDER_1Y ? months + 1 : 12));
      } else {
        remMonths = months % 12;
        totalDays = tenureDays(years);
        nextAccrual = formatISO(addMonths(hire, (years + 1) * 12));
      }
    } else {
      var yv = toNumber(input.years);
      if (!isFinite(yv) || yv < 0) return { error: '근속연수를 0 이상의 숫자로 입력하세요.' };
      if (yv > MAX_YEARS) return { error: '근속연수가 너무 큽니다.' };
      years = Math.floor(yv);
      if (years < 1) {
        underOneYear = true;
        var mv = (input.monthsUnder1 === undefined || input.monthsUnder1 === null || input.monthsUnder1 === '') ? 0 : toNumber(input.monthsUnder1);
        if (!isFinite(mv) || mv < 0 || mv > MAX_UNDER_1Y) return { error: '1년 미만 개근 월 수를 0~11 사이로 입력하세요.' };
        months = Math.floor(mv);
        remMonths = months;
        totalDays = Math.min(months, MAX_UNDER_1Y);
      } else {
        months = years * 12;
        totalDays = tenureDays(years);
      }
    }

    var addedDays = Math.max(0, totalDays - BASE_DAYS);
    var hourlyWageRaw = monthlyWage / MONTHLY_HOURS;
    var dailyWage = Math.round(hourlyWageRaw * DAILY_HOURS);
    var remainingDays = round1(totalDays - used);
    var allowance = remainingDays > 0 ? Math.round(dailyWage * remainingDays) : 0;
    var exceeded = remainingDays < 0;

    return {
      mode: mode,
      years: years,
      months: months,
      remMonths: remMonths,
      underOneYear: underOneYear,
      totalDays: totalDays,
      baseDays: Math.min(totalDays, BASE_DAYS),
      addedDays: addedDays,
      usedDays: used,
      remainingDays: remainingDays,
      exceeded: exceeded,
      monthlyWage: monthlyWage,
      hourlyWage: round2(hourlyWageRaw),
      dailyWage: dailyWage,
      allowance: allowance,
      hireDate: hireISO,
      baseDate: baseISO,
      nextAccrual: nextAccrual
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var p = Math.pow(10, digits === undefined ? 0 : digits);
    var v = Math.round(n * p) / p;
    return v.toLocaleString('ko-KR', { maximumFractionDigits: digits === undefined ? 0 : digits });
  }

  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return fmtNum(n, 0) + '원';
  }

  function fmtDays(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var v = round1(n);
    return (Number.isInteger(v) ? v.toLocaleString('ko-KR') : v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })) + '일';
  }

  function fmtPercent(n, digits) {
    if (!isFinite(n)) return '—';
    return fmtNum(n, digits === undefined ? 2 : digits) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function tenureText(r) {
    if (r.underOneYear) return '1년 미만 (' + r.months + '개월)';
    if (r.mode === 'years') return '근속 ' + r.years + '년';
    return '근속 ' + r.years + '년' + (r.remMonths > 0 ? ' ' + r.remMonths + '개월' : '');
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var s = '연차 계산 · ' + tenureText(r) + ' → 총 발생 연차 ' + fmtDays(r.totalDays) +
      ' · 사용 ' + fmtDays(r.usedDays) + ' · 잔여 ' + fmtDays(r.remainingDays) +
      ' · 1일 통상임금 ' + fmtWon(r.dailyWage) + ' → 예상 미사용 연차수당 ' + fmtWon(r.allowance) + ' (세전)';
    if (r.exceeded) s += ' (사용 연차가 발생 연차보다 ' + fmtDays(-r.remainingDays) + ' 많음)';
    return s;
  }

  function formulaHtml(r) {
    var html = '';
    if (r.mode === 'hire') {
      html += '<strong>근속 기간</strong> = ' + r.hireDate + ' ~ ' + r.baseDate + ' → ' + r.years + '년 ' + r.remMonths + '개월 (만 ' + r.years + '년)<br>';
    } else {
      html += '<strong>근속연수</strong> = ' + r.years + '년' + (r.underOneYear ? ' (1년 미만)' : '') + '<br>';
    }
    if (r.underOneYear) {
      html += '<strong>발생 연차</strong> = 1개월 개근 시 1일 × ' + r.months + '개월 = <strong>' + fmtDays(r.totalDays) + '</strong> <span class="muted">(1년 미만 최대 11일)</span><br>';
    } else if (r.years < 3) {
      html += '<strong>발생 연차</strong> = 1년 이상 80% 이상 출근 → <strong>' + fmtDays(r.totalDays) + '</strong> <span class="muted">(3년 미만은 가산 없음)</span><br>';
    } else {
      html += '<strong>발생 연차</strong> = 15일 + 가산 ' + Math.floor((r.years - 1) / 2) + '일 (최초 1년 초과 매 2년 1일: (' + r.years + ' − 1) ÷ 2 = ' +
        Math.floor((r.years - 1) / 2) + ') = <strong>' + fmtDays(r.totalDays) + '</strong> <span class="muted">(최대 25일)</span><br>';
    }
    html += '<strong>1일 통상임금</strong> = 월 통상임금 ' + fmtWon(r.monthlyWage) + ' × ' + DAILY_HOURS + '시간 ÷ ' + MONTHLY_HOURS + '시간 = <strong>' +
      fmtWon(r.dailyWage) + '</strong> <span class="muted">(시간급 ' + fmtNum(r.hourlyWage, 2) + '원)</span><br>';
    html += '<strong>잔여 연차</strong> = 발생 ' + fmtDays(r.totalDays) + ' − 사용 ' + fmtDays(r.usedDays) + ' = <strong>' + fmtDays(r.remainingDays) + '</strong><br>';
    html += '<strong>예상 미사용 연차수당</strong> = 잔여 ' + fmtDays(Math.max(0, r.remainingDays)) + ' × ' + fmtWon(r.dailyWage) + ' = <strong>' + fmtWon(r.allowance) + '</strong> (세전)';
    return html;
  }

  function render(r) {
    var box = document.getElementById('leave-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeText = tenureText(r) + ' · 총 발생 ' + fmtDays(r.totalDays) + (r.addedDays > 0 ? ' (가산 ' + r.addedDays + '일)' : '');
    var badgeClass = r.exceeded ? 'taxed' : 'free';

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">예상 미사용 연차수당 (세전)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.allowance) + '</span>';
    html += '</div>';

    var sub = '';
    if (r.mode === 'hire') {
      sub = '입사일 <strong>' + r.hireDate + '</strong> · 기준일 <strong>' + r.baseDate + '</strong> → ' + tenureText(r) + '. ';
    } else {
      sub = tenureText(r) + '. ';
    }
    if (r.underOneYear) {
      sub += '1년 미만으로 <strong>' + r.months + '개월</strong> 개근 → 총 발생 연차 <strong>' + fmtDays(r.totalDays) + '</strong> (매월 1일·최대 11일). ';
    } else {
      sub += '총 발생 연차 <strong>' + fmtDays(r.totalDays) + '</strong>';
      if (r.addedDays > 0) sub += '(기본 15일 + 가산 ' + r.addedDays + '일)';
      sub += ' 중 <strong>' + fmtDays(r.usedDays) + '</strong> 사용 → 잔여 <strong>' + fmtDays(r.remainingDays) + '</strong>. ';
    }
    if (!r.exceeded) {
      sub += '잔여 ' + fmtDays(r.remainingDays) + ' × 1일 통상임금 <strong>' + fmtWon(r.dailyWage) + '</strong> = <strong>' + fmtWon(r.allowance) + '</strong>입니다.';
    } else {
      sub += '사용 연차가 발생 연차보다 ' + fmtDays(-r.remainingDays) + ' 많아 연차수당은 <strong>0원</strong>으로 계산했습니다.';
    }
    html += '<p class="result-sub" id="out-summary">' + sub + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">총 발생 연차</div><div class="stat-value" id="out-total">' + fmtDays(r.totalDays) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">사용 연차</div><div class="stat-value" id="out-used">' + fmtDays(r.usedDays) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">잔여 연차</div><div class="stat-value' + (r.exceeded ? ' neg' : '') + '" id="out-remaining">' + fmtDays(r.remainingDays) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">1일 통상임금</div><div class="stat-value" id="out-daily">' + fmtWon(r.dailyWage) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">가산 연차</div><div class="stat-value" id="out-added">' + fmtDays(r.addedDays) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">다음 연차 발생일</div><div class="stat-value" id="out-next">' + (r.nextAccrual ? r.nextAccrual : '—') + '</div></div>';
    html += '</div>';

    html += '<p class="result-sub" id="out-net-rate">시간급 통상임금은 <strong>' + fmtNum(r.hourlyWage, 2) + '원</strong> (월 통상임금 ÷ 209시간)입니다. 연차수당은 <strong>세전 금액</strong>이며 소득세·4대보험료가 공제되면 실수령액은 달라집니다.</p>';

    if (r.exceeded) {
      html += '<div class="note-box warn" id="out-used-warning"><strong>사용 연차가 발생 연차보다 많습니다</strong> — 이월 연차이거나 입력을 확인하세요. 잔여 연차가 음수이므로 연차수당은 0원으로 계산했습니다.</div>';
    }

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 근로기준법 제60조(2026. 6. 9. 개정, 2027-06-10 시행)와 고용노동부 통상임금 해석을 적용한 <strong>참고용 추정치</strong>입니다. 상시 5인 이상 사업장·1주 소정근로 15시간 이상 근로자에게 적용되며(5인 미만은 2027년 확대 논의 중), 회계연도 기준·사용촉진 조치·단시간 근로자 비례·취업규칙에 따라 실제와 다를 수 있습니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'annual-leave-calculator',
        title: '연차·미사용 연차수당 계산기',
        subtitle: tenureText(r) + (r.mode === 'hire' ? ' · 입사 ' + r.hireDate + ' · 기준일 ' + r.baseDate : '') + ' · 월 통상임금 ' + fmtWon(r.monthlyWage),
        main: { label: '미사용 연차수당', value: fmtWon(r.allowance), note: '잔여 ' + fmtDays(r.remainingDays) + ' × 1일 통상임금 ' + fmtWon(r.dailyWage) },
        items: [
          { label: '발생 연차', value: fmtDays(r.totalDays) },
          { label: '사용 연차', value: fmtDays(r.usedDays) },
          { label: '잔여 연차', value: fmtDays(r.remainingDays), emphasis: true },
          { label: '1일 통상임금', value: fmtWon(r.dailyWage) }
        ],
        footnote: '2027년 근로기준법 기준 참고용 추정치 (세전)'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    mode: 'hire',
    hireDate: '2023-01-01',
    years: '3',
    months: '5',
    monthlyWage: '3000000',
    usedDays: '5'
  };

  var ZERO = {
    label: '예상 미사용 연차수당 (세전)',
    value: '0원',
    hint: '입사일과 월 통상임금을 입력하면 발생 연차와 미사용 연차수당을 바로 계산합니다.',
    stats: [['총 발생 연차', '0일'], ['사용 연차', '0일'], ['잔여 연차', '0일'], ['1일 통상임금', '0원']]
  };

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function initDom() {
    var form = document.getElementById('leave-form');
    if (!form) return;

    var modeSel = document.getElementById('leave-mode');
    var panels = form.querySelectorAll('[data-mode-panel]');
    var monthsField = document.getElementById('leave-months-field');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-mode-panel') !== mode;
      });
    }

    function toggleMonthsField() {
      if (!monthsField) return;
      if (modeSel && modeSel.value === 'years') {
        var y = toNumber(document.getElementById('leave-years').value);
        monthsField.hidden = !(isFinite(y) && y < 1);
      } else {
        monthsField.hidden = true;
      }
    }

    function readInputs() {
      var get = function (id) {
        var el = document.getElementById(id);
        return el ? el.value : '';
      };
      return {
        mode: modeSel ? modeSel.value : 'hire',
        hireDate: get('leave-hire'),
        baseDate: get('leave-base'),
        years: get('leave-years'),
        monthsUnder1: get('leave-months'),
        monthlyWage: get('leave-wage'),
        usedDays: get('leave-used')
      };
    }

    var lastResult = null;

    function calculate() {
      var mode = modeSel ? modeSel.value : 'hire';
      showPanel(mode);
      toggleMonthsField();
      var blank = function (id) {
        var el = document.getElementById(id);
        return String(el ? el.value : '').trim() === '';
      };
      var pristine = mode === 'hire'
        ? (blank('leave-hire') || blank('leave-base') || blank('leave-wage'))
        : (blank('leave-years') || blank('leave-wage'));
      if (pristine) {
        lastResult = null;
        MoaZero.show(document.getElementById('leave-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      if (modeSel) modeSel.value = DEFAULTS.mode;
      setField('leave-hire', DEFAULTS.hireDate);
      setField('leave-base', todayISO());
      setField('leave-years', DEFAULTS.years);
      setField('leave-months', DEFAULTS.months);
      setField('leave-wage', DEFAULTS.monthlyWage);
      setField('leave-used', DEFAULTS.usedDays);
      showPanel(DEFAULTS.mode);
    }

    // 초기 상태·초기화: 입력칸은 비우고 기준일만 오늘로 둡니다(계산 결과 0).
    function applyZero() {
      form.reset();
      if (modeSel) modeSel.value = DEFAULTS.mode;
      setField('leave-hire', '');
      setField('leave-base', todayISO());
      setField('leave-years', '');
      setField('leave-months', '');
      setField('leave-wage', '');
      setField('leave-used', '');
      showPanel(DEFAULTS.mode);
      toggleMonthsField();
    }

    if (modeSel) {
      modeSel.addEventListener('change', function () {
        showPanel(modeSel.value);
        toggleMonthsField();
      });
    }

    var yearsInput = document.getElementById('leave-years');
    if (yearsInput) {
      yearsInput.addEventListener('input', toggleMonthsField);
      yearsInput.addEventListener('change', toggleMonthsField);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = document.getElementById('leave-reset');
    var exampleBtn = document.getElementById('leave-example');
    var copyBtn = document.getElementById('leave-copy');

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

  global.MoaAnnualLeave = {
    MONTHLY_HOURS: MONTHLY_HOURS,
    DAILY_HOURS: DAILY_HOURS,
    BASE_DAYS: BASE_DAYS,
    MAX_DAYS: MAX_DAYS,
    MAX_UNDER_1Y: MAX_UNDER_1Y,
    DEFAULTS: DEFAULTS,
    compute: compute,
    tenureDays: tenureDays,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
