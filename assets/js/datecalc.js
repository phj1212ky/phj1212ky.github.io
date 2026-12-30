/*
 * 날짜 차이·영업일·전역일 계산기 (datecalc.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 날짜는 UTC 기준 일련번호(1970-01-01 = 0)로 바꿔 시간대·서머타임 영향 없이 계산합니다.
 *  - D-Day: 두 날짜 차이(목표일 − 기준일). 0이면 D-DAY, 양수 D-N, 음수 D+N.
 *  - 기념일: 기준일 + N일 / N개월 / N주년. 2월 29일은 평년에 2월 28일로 맞춥니다(말일 보정).
 *  - 날짜 차이: 시작일 포함 총 일수, 시작일 제외 차이, 주·일, 영업일(월~금), 주말, 공휴일 제외 영업일.
 *  - 만 나이: 기준일 현재 지난 생일 수. 연 나이 = 기준 연도 − 출생 연도. 띠는 양력 출생 연도 기준.
 *  - 다음 생일: 기준일과 같은 해 생일이 지났으면 다음 해. 2월 29일생은 평년에 2월 28일.
 */
(function (global) {
  'use strict';

  var DAY_MS = 86400000;
  var WEEKDAY_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  var WEEKDAY_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var ZODIAC = [
    { name: '쥐띠', animal: '쥐', hanja: '子' },
    { name: '소띠', animal: '소', hanja: '丑' },
    { name: '호랑이띠', animal: '호랑이', hanja: '寅' },
    { name: '토끼띠', animal: '토끼', hanja: '卯' },
    { name: '용띠', animal: '용', hanja: '辰' },
    { name: '뱀띠', animal: '뱀', hanja: '巳' },
    { name: '말띠', animal: '말', hanja: '午' },
    { name: '양띠', animal: '양', hanja: '未' },
    { name: '원숭이띠', animal: '원숭이', hanja: '申' },
    { name: '닭띠', animal: '닭', hanja: '酉' },
    { name: '개띠', animal: '개', hanja: '戌' },
    { name: '돼지띠', animal: '돼지', hanja: '亥' }
  ];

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
    if (y < 1800 || y > 2200) return null;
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

  function fromSerial(n) {
    var dt = new Date(n * DAY_MS);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  function weekdayIndex(p) {
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }

  function weekdayShort(p) {
    return WEEKDAY_SHORT[weekdayIndex(p)];
  }

  function weekdayFull(p) {
    return WEEKDAY_FULL[weekdayIndex(p)];
  }

  function addDays(p, n) {
    return fromSerial(serial(p) + n);
  }

  /** 개월 더하기 — 해당 월에 같은 날이 없으면 말일로 보정(2월 29일 → 평년 2월 28일 등) */
  function addMonths(p, n) {
    var total = p.y * 12 + (p.m - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    var d = Math.min(p.d, daysInMonth(y, m));
    return { y: y, m: m, d: d };
  }

  /** 전역일 — 입영일을 복무 첫날로 세어 N개월이 끝나는 날(같은 날의 전날, 같은 날이 없으면 말일) */
  function dischargeDate(p, n) {
    var t = addMonths(p, n);
    return t.d < p.d ? t : addDays(t, -1);
  }

  function addYears(p, n) {
    var y = p.y + n;
    var d = Math.min(p.d, daysInMonth(y, p.m));
    return { y: y, m: p.m, d: d };
  }

  /** b − a (일). 양수면 b가 a보다 뒤 */
  function diffDays(a, b) {
    return serial(b) - serial(a);
  }

  /** 시작일·종료일을 모두 포함한 기간의 평일(월~금) 수. 공휴일은 빼지 않음 */
  function countWeekdaysInclusive(a, b) {
    var s = serial(a);
    var e = serial(b);
    if (s > e) {
      var t = s;
      s = e;
      e = t;
    }
    var total = e - s + 1;
    var fullWeeks = Math.floor(total / 7);
    var rem = total % 7;
    var count = fullWeeks * 5;
    var startDow = weekdayIndex(fromSerial(s));
    for (var i = 0; i < rem; i++) {
      var dow = (startDow + i) % 7;
      if (dow >= 1 && dow <= 5) count++;
    }
    return count;
  }

  function zodiacOf(year) {
    var index = ((year - 4) % 12 + 12) % 12;
    var z = ZODIAC[index];
    return { index: index, name: z.name, animal: z.animal, hanja: z.hanja };
  }

  function toInt(value) {
    if (value === null || value === undefined) return null;
    var s = String(value).replace(/,/g, '').trim();
    if (s === '') return null;
    if (!/^[-+]?\d+$/.test(s)) return NaN;
    return parseInt(s, 10);
  }

  function fmtLong(p) {
    return p.y + '년 ' + p.m + '월 ' + p.d + '일 (' + weekdayShort(p) + ')';
  }

  function fmtNum(n) {
    return Number(n).toLocaleString('ko-KR');
  }

  // ------------------------------------------------------------------
  // ① D-Day·기념일·전역일
  // ------------------------------------------------------------------
  function computeDday(input) {
    var start = parseISO(input.start);
    var target = parseISO(input.target);
    if (!start || !target) {
      return { error: '기준일과 목표일을 올바른 날짜로 입력하세요.' };
    }

    var addDaysN = toInt(input.addDays);
    if (addDaysN === null) addDaysN = 100;
    if (!isFinite(addDaysN) || addDaysN < -100000 || addDaysN > 100000) {
      return { error: 'N일 후는 -100,000 ~ 100,000 사이의 정수로 입력하세요.' };
    }
    var addMonthsN = toInt(input.addMonths);
    if (addMonthsN === null) addMonthsN = 18;
    if (!isFinite(addMonthsN) || addMonthsN < -1200 || addMonthsN > 1200) {
      return { error: 'N개월 후는 -1,200 ~ 1,200 사이의 정수로 입력하세요.' };
    }
    var addYearsN = toInt(input.addYears);
    if (addYearsN === null) addYearsN = 1;
    if (!isFinite(addYearsN) || addYearsN < -1000 || addYearsN > 1000) {
      return { error: 'N주년 후는 -1,000 ~ 1,000 사이의 정수로 입력하세요.' };
    }

    var diff = diffDays(start, target);
    var absDiff = Math.abs(diff);
    var weeks = Math.floor(absDiff / 7);
    var remDays = absDiff % 7;
    var ddayLabel = diff === 0 ? 'D-DAY' : (diff > 0 ? 'D-' + diff : 'D+' + (-diff));
    var badge = diff > 0 ? '목표일까지' : (diff === 0 ? 'D-DAY 당일' : '기준일 경과');
    var summary;
    if (diff > 0) {
      summary = fmtLong(start) + '부터 ' + fmtLong(target) + '까지 ' + fmtNum(diff) + '일 남았습니다.';
    } else if (diff === 0) {
      summary = fmtLong(start) + '과 ' + fmtLong(target) + '은 같은 날입니다.';
    } else {
      summary = fmtLong(start) + '부터 ' + fmtLong(target) + '까지 ' + fmtNum(absDiff) + '일 지났습니다.';
    }

    function milestone(key, label, date) {
      return {
        key: key,
        label: label,
        iso: formatISO(date),
        date: date,
        long: fmtLong(date),
        weekday: weekdayFull(date),
        daysFromStart: diffDays(start, date)
      };
    }

    var milestones = [
      milestone('100', '100일 후', addDays(start, 100)),
      milestone('200', '200일 후', addDays(start, 200)),
      milestone('300', '300일 후', addDays(start, 300)),
      milestone('1000', '1,000일 후', addDays(start, 1000)),
      milestone('1y', '1주년', addYears(start, 1)),
      milestone('2y', '2주년', addYears(start, 2)),
      milestone('10y', '10주년', addYears(start, 10)),
      milestone('18m', '전역일 (18개월)', dischargeDate(start, 18)),
      milestone('21m', '전역일 (21개월)', dischargeDate(start, 21))
    ];

    var dAdd = addDays(start, addDaysN);
    var mAdd = addMonths(start, addMonthsN);
    var yAdd = addYears(start, addYearsN);
    var discharge = addMonthsN > 0 ? dischargeDate(start, addMonthsN) : null;

    return {
      mode: 'dday',
      start: start,
      target: target,
      diffDays: diff,
      absDiff: absDiff,
      weeks: weeks,
      remDays: remDays,
      ddayLabel: ddayLabel,
      badge: badge,
      summary: summary,
      milestones: milestones,
      addDaysResult: { n: addDaysN, iso: formatISO(dAdd), date: dAdd, long: fmtLong(dAdd), weekday: weekdayFull(dAdd) },
      addMonthsResult: { n: addMonthsN, iso: formatISO(mAdd), date: mAdd, long: fmtLong(mAdd), weekday: weekdayFull(mAdd), daysFromStart: diffDays(start, mAdd), dischargeLong: discharge ? fmtLong(discharge) : null, dischargeDays: discharge ? diffDays(start, discharge) : null },
      addYearsResult: { n: addYearsN, iso: formatISO(yAdd), date: yAdd, long: fmtLong(yAdd), weekday: weekdayFull(yAdd), daysFromStart: diffDays(start, yAdd) }
    };
  }

  // ------------------------------------------------------------------
  // ② 두 날짜 사이 일수·주수·영업일
  // ------------------------------------------------------------------
  function computeDiff(input) {
    var start = parseISO(input.start);
    var end = parseISO(input.end);
    if (!start || !end) {
      return { error: '시작일과 종료일을 올바른 날짜로 입력하세요.' };
    }
    var holidays = toInt(input.holidays);
    if (holidays === null) holidays = 0;
    if (!isFinite(holidays) || holidays < 0) {
      return { error: '공휴일 수는 0 이상의 정수로 입력하세요.' };
    }

    var signed = diffDays(start, end);
    var reversed = signed < 0;
    var a = reversed ? end : start;
    var b = reversed ? start : end;
    var exclusiveDays = diffDays(a, b);
    var inclusiveDays = exclusiveDays + 1;
    var weeks = Math.floor(inclusiveDays / 7);
    var remDays = inclusiveDays % 7;
    var weekdays = countWeekdaysInclusive(a, b);
    var weekendDays = inclusiveDays - weekdays;
    if (holidays > weekdays) {
      return { error: '공휴일 수는 기간 안의 평일 수(' + fmtNum(weekdays) + '일)보다 많을 수 없습니다.' };
    }
    var workdays = weekdays - holidays;
    var badge = reversed ? '날짜 순서 바꿈' : (inclusiveDays === 1 ? '같은 날' : '시작일 포함');

    return {
      mode: 'diff',
      start: start,
      end: end,
      first: a,
      last: b,
      reversed: reversed,
      exclusiveDays: exclusiveDays,
      inclusiveDays: inclusiveDays,
      weeks: weeks,
      remDays: remDays,
      weekdays: weekdays,
      weekendDays: weekendDays,
      holidays: holidays,
      workdays: workdays,
      badge: badge
    };
  }

  // ------------------------------------------------------------------
  // ③ 만 나이·연 나이·띠·다음 생일
  // ------------------------------------------------------------------
  function computeAge(input) {
    var birth = parseISO(input.birth);
    var base = parseISO(input.base);
    if (!birth) {
      return { error: '생년월일을 올바른 날짜로 입력하세요.' };
    }
    if (!base) {
      return { error: '기준일을 올바른 날짜로 입력하세요.' };
    }
    if (serial(base) < serial(birth)) {
      return { error: '기준일은 생년월일보다 빠를 수 없습니다.' };
    }

    function birthdayIn(year) {
      var d = Math.min(birth.d, daysInMonth(year, birth.m));
      return { y: year, m: birth.m, d: d };
    }

    var thisYearBirthday = birthdayIn(base.y);
    var ageYears = base.y - birth.y;
    var passedThisYear = serial(base) >= serial(thisYearBirthday);
    if (!passedThisYear) ageYears--;

    var anchor = addYears(birth, ageYears);
    var months = 0;
    while (serial(addMonths(anchor, months + 1)) <= serial(base)) months++;
    var remDays = serial(base) - serial(addMonths(anchor, months));

    var yearAge = base.y - birth.y;
    var zodiac = zodiacOf(birth.y);

    var next = thisYearBirthday;
    var isToday = serial(next) === serial(base);
    if (serial(next) < serial(base)) next = birthdayIn(base.y + 1);
    var daysUntil = diffDays(base, next);
    var ddayLabel = daysUntil === 0 ? 'D-DAY' : 'D-' + daysUntil;
    var turningAge = next.y - birth.y;
    var daysAlive = diffDays(birth, base);
    var daysAliveInclusive = daysAlive + 1;

    return {
      mode: 'age',
      birth: birth,
      base: base,
      ageYears: ageYears,
      ageDetail: '만 ' + ageYears + '세 ' + months + '개월 ' + remDays + '일',
      ageMonths: months,
      ageRemDays: remDays,
      passedThisYear: passedThisYear,
      yearAge: yearAge,
      zodiac: zodiac,
      nextBirthday: {
        iso: formatISO(next),
        date: next,
        long: fmtLong(next),
        weekday: weekdayFull(next),
        daysUntil: daysUntil,
        ddayLabel: ddayLabel,
        isToday: isToday,
        turningAge: turningAge
      },
      daysAlive: daysAlive,
      daysAliveInclusive: daysAliveInclusive
    };
  }

  function compute(input) {
    input = input || {};
    var mode = input.mode || 'dday';
    if (mode === 'dday') return computeDday(input);
    if (mode === 'diff') return computeDiff(input);
    if (mode === 'age') return computeAge(input);
    return { error: '계산 방식을 선택하세요.' };
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    if (r.mode === 'dday') {
      var lines = [
        '기준일 ' + fmtLong(r.start) + ' → 목표일 ' + fmtLong(r.target) + ' · ' + r.ddayLabel +
          ' (' + fmtNum(r.absDiff) + '일 · ' + r.weeks + '주 ' + r.remDays + '일)',
        '빠른 계산 · ' + r.addDaysResult.n + '일 후 ' + r.addDaysResult.long +
          ' · ' + r.addMonthsResult.n + '개월 후 ' + r.addMonthsResult.long +
          ' · ' + r.addYearsResult.n + '주년 ' + r.addYearsResult.long,
        '기념일 · ' + r.milestones.map(function (m) { return m.label + ' ' + m.long; }).join(' · ')
      ];
      return lines.join('\n');
    }
    if (r.mode === 'diff') {
      return fmtLong(r.first) + ' ~ ' + fmtLong(r.last) + ' · 총 ' + fmtNum(r.inclusiveDays) +
        '일(시작일 포함) · 차이 ' + fmtNum(r.exclusiveDays) + '일 · ' + r.weeks + '주 ' + r.remDays +
        '일 · 영업일 ' + fmtNum(r.weekdays) + '일(토·일 ' + fmtNum(r.weekendDays) + '일 제외) · 공휴일 ' +
        r.holidays + '일 제외 영업일 ' + fmtNum(r.workdays) + '일';
    }
    if (r.mode === 'age') {
      return '생년월일 ' + fmtLong(r.birth) + ' · 기준일 ' + fmtLong(r.base) + ' · ' + r.ageDetail +
        ' · 연 나이 ' + r.yearAge + '세 · ' + r.zodiac.name + ' · 다음 생일 ' + r.nextBirthday.long +
        ' (' + r.nextBirthday.ddayLabel + ' · 만 ' + r.nextBirthday.turningAge + '세) · 태어난 날부터 ' +
        fmtNum(r.daysAliveInclusive) + '일째';
    }
    return '';
  }

  // ------------------------------------------------------------------
  // 화면 렌더링
  // ------------------------------------------------------------------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderError(box, message) {
    box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
      '<p class="mt-0 mb-0">' + escapeHtml(message) + '</p>';
  }

  function renderDday(box, r) {
    if (r.error) { renderError(box, r.error); return; }
    var html = '';
    html += '<div class="result-badge ' + (r.diffDays >= 0 ? 'free' : 'taxed') + '" id="result-badge">' + escapeHtml(r.badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">D-Day</span>';
    html += '  <span class="result-value" id="out-main">' + escapeHtml(r.ddayLabel) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(r.summary) + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">두 날짜 차이</div><div class="stat-value" id="out-diff-days">' + fmtNum(r.absDiff) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">주·일</div><div class="stat-value" id="out-weeks">' + r.weeks + '주 ' + r.remDays + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">목표일 요일</div><div class="stat-value" id="out-target-weekday">' + weekdayFull(r.target) + '</div></div>';
    html += '</div>';

    function suffix(n, unit) {
      return n >= 0 ? n + unit + ' 후' : Math.abs(n) + unit + ' 전';
    }

    html += '<h3 class="schedule-title">기념일·전역일 빠른 계산</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-quick-table">';
    html += '<thead><tr><th scope="col">구분</th><th scope="col">날짜</th><th scope="col">기준일로부터</th></tr></thead><tbody>';
    html += '<tr><td id="out-add-days-label">' + suffix(r.addDaysResult.n, '일') + '</td><td class="num" id="out-add-days">' + escapeHtml(r.addDaysResult.long) + '</td><td class="num">' + (r.addDaysResult.n >= 0 ? '+' : '−') + fmtNum(Math.abs(r.addDaysResult.n)) + '일</td></tr>';
    html += '<tr><td id="out-add-months-label">' + suffix(r.addMonthsResult.n, '개월') + ' (기념일)</td><td class="num" id="out-add-months">' + escapeHtml(r.addMonthsResult.long) + '</td><td class="num">' + (r.addMonthsResult.daysFromStart >= 0 ? '+' : '−') + fmtNum(Math.abs(r.addMonthsResult.daysFromStart)) + '일</td></tr>';
    if (r.addMonthsResult.dischargeLong) {
      html += '<tr><td>전역일 (' + fmtNum(r.addMonthsResult.n) + '개월 복무)</td><td class="num" id="out-discharge">' + escapeHtml(r.addMonthsResult.dischargeLong) + '</td><td class="num">+' + fmtNum(r.addMonthsResult.dischargeDays) + '일</td></tr>';
    }
    html += '<tr><td id="out-add-years-label">' + suffix(r.addYearsResult.n, '주년') + ' (결혼기념일)</td><td class="num" id="out-add-years">' + escapeHtml(r.addYearsResult.long) + '</td><td class="num">' + (r.addYearsResult.daysFromStart >= 0 ? '+' : '−') + fmtNum(Math.abs(r.addYearsResult.daysFromStart)) + '일</td></tr>';
    html += '</tbody></table></div>';

    html += '<h3 class="schedule-title">100일·1주년·전역일·결혼기념일 날짜 한눈에 보기</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-milestones">';
    html += '<thead><tr><th scope="col">기념일</th><th scope="col">날짜</th><th scope="col">요일</th><th scope="col">기준일로부터</th></tr></thead><tbody>';
    for (var i = 0; i < r.milestones.length; i++) {
      var m = r.milestones[i];
      html += '<tr><td>' + escapeHtml(m.label) + '</td><td class="num" id="out-ms-' + m.key + '-date">' + escapeHtml(m.long) + '</td><td class="num">' + escapeHtml(m.weekday) + '</td><td class="num">' + (m.daysFromStart >= 0 ? '+' : '−') + fmtNum(Math.abs(m.daysFromStart)) + '일</td></tr>';
    }
    html += '</tbody></table></div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>D-Day</strong> = 목표일 − 기준일 = ' + fmtNum(r.absDiff) + '일 → <strong>' + escapeHtml(r.ddayLabel) + '</strong><br>' +
      '<strong>주·일</strong> = ' + fmtNum(r.absDiff) + '일 ÷ 7 = ' + r.weeks + '주 ' + r.remDays + '일<br>' +
      '<strong>1주년</strong> = 기준일과 같은 월·일의 다음 해 = ' + escapeHtml(r.milestones[4].long) + ' (2월 29일은 평년 2월 28일)<br>' +
      '<strong>전역일(18개월)</strong> = 기준일 + 18개월 − 1일 = ' + escapeHtml(r.milestones[7].long) + ' · <strong>전역일(21개월)</strong> = ' + escapeHtml(r.milestones[8].long) + '</div>';

    html += '<div class="note-box" id="out-note">D-Day는 기준일을 0일로 보고 목표일까지 남은(또는 지난) 날짜를 센 값입니다. 100일·1주년 기념일은 기준일을 1일째로 세는지에 따라 하루 차이가 날 수 있으니 약속·계약에서 정한 기준을 확인하세요. 전역일은 입대일(기준일)을 복무 첫날로 세어 복무 기간이 끝나는 날(N개월 후의 전날)로, 군별 복무 기간(육군·해병 18개월, 해군 20개월, 공군 21개월 등)과 실제 전역일은 다를 수 있습니다.</div>';
    html += '<div class="note-box" id="out-privacy">입력한 날짜는 서버로 전송되지 않고 이 브라우저에서만 계산됩니다.</div>';
    box.innerHTML = html;
  }

  function renderDiff(box, r) {
    if (r.error) { renderError(box, r.error); return; }
    var range = fmtLong(r.first) + ' ~ ' + fmtLong(r.last);
    var summary = range + (r.reversed ? ' (입력한 날짜 순서가 반대라 바꿔 계산했습니다)' : '') +
      ' · 시작일 제외 차이 ' + fmtNum(r.exclusiveDays) + '일';

    var html = '';
    html += '<div class="result-badge ' + (r.reversed ? 'taxed' : 'free') + '" id="result-badge">' + escapeHtml(r.badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">총 일수 (시작일 포함)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtNum(r.inclusiveDays) + '일</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(summary) + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">주·일</div><div class="stat-value" id="out-weeks">' + r.weeks + '주 ' + r.remDays + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">영업일 (월~금)</div><div class="stat-value" id="out-weekdays">' + fmtNum(r.weekdays) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">주말 (토·일)</div><div class="stat-value" id="out-weekends">' + fmtNum(r.weekendDays) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">공휴일 제외 영업일</div><div class="stat-value" id="out-workdays">' + fmtNum(r.workdays) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">시작일 요일</div><div class="stat-value" id="out-start-weekday">' + weekdayFull(r.first) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">종료일 요일</div><div class="stat-value" id="out-end-weekday">' + weekdayFull(r.last) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>총 일수(시작일 포함)</strong> = (종료일 − 시작일) + 1 = ' + fmtNum(r.exclusiveDays) + ' + 1 = <strong>' + fmtNum(r.inclusiveDays) + '일</strong><br>' +
      '<strong>주·일</strong> = ' + fmtNum(r.inclusiveDays) + '일 ÷ 7 = ' + r.weeks + '주 ' + r.remDays + '일<br>' +
      '<strong>영업일</strong> = ' + fmtNum(r.inclusiveDays) + '일 중 월~금요일 = ' + fmtNum(r.weekdays) + '일 (주말 ' + fmtNum(r.weekendDays) + '일)<br>' +
      '<strong>공휴일 제외 영업일</strong> = ' + fmtNum(r.weekdays) + ' − ' + fmtNum(r.holidays) + ' = <strong>' + fmtNum(r.workdays) + '일</strong></div>';

    html += '<div class="note-box" id="out-note">영업일은 시작일과 종료일을 모두 포함한 기간에서 토요일·일요일을 뺀 월~금요일 수입니다. 설·추석·신정 같은 공휴일은 자동으로 빠지지 않으므로, 기간 안의 공휴일 수를 직접 입력하면 그만큼 빼서 계산합니다. 시작일을 빼고 종료일만 세는 경우에는 ‘시작일 제외 차이’ 값을 보세요.</div>';
    html += '<div class="note-box" id="out-privacy">입력한 날짜는 서버로 전송되지 않고 이 브라우저에서만 계산됩니다.</div>';
    box.innerHTML = html;
  }

  function renderAge(box, r) {
    if (r.error) { renderError(box, r.error); return; }
    var nb = r.nextBirthday;
    var summary = fmtLong(r.birth) + ' 출생 · ' + fmtLong(r.base) + ' 기준 · ' + r.ageDetail;
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + (nb.isToday ? '생일 당일' : '만 나이') + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">만 나이</span>';
    html += '  <span class="result-value" id="out-main">만 ' + r.ageYears + '세</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(summary) + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">만 나이 (개월·일까지)</div><div class="stat-value" id="out-age-detail">' + escapeHtml(r.ageDetail) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">연 나이</div><div class="stat-value" id="out-year-age">' + r.yearAge + '세</div></div>';
    html += '  <div class="stat"><div class="stat-label">띠 (양력 출생년도)</div><div class="stat-value" id="out-zodiac">' + escapeHtml(r.zodiac.name) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">다음 생일</div><div class="stat-value" id="out-next-birthday">' + escapeHtml(nb.long) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">다음 생일까지</div><div class="stat-value" id="out-next-dday">' + escapeHtml(nb.ddayLabel) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">태어난 날부터 (첫날 포함)</div><div class="stat-value" id="out-days-alive">' + fmtNum(r.daysAliveInclusive) + '일째</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>만 나이</strong> = ' + r.base.y + ' − ' + r.birth.y + ' = ' + (r.base.y - r.birth.y) + '세' +
      (r.passedThisYear ? ' (올해 생일이 지나 그대로)' : ' (올해 생일이 아직 오지 않아 −1)') + ' → <strong>만 ' + r.ageYears + '세</strong><br>' +
      '<strong>연 나이</strong> = 기준 연도 − 출생 연도 = ' + r.base.y + ' − ' + r.birth.y + ' = <strong>' + r.yearAge + '세</strong><br>' +
      '<strong>띠</strong> = (' + r.birth.y + ' − 4) ÷ 12의 나머지 → <strong>' + escapeHtml(r.zodiac.name) + '</strong><br>' +
      '<strong>다음 생일</strong> = ' + escapeHtml(nb.long) + ' → <strong>' + escapeHtml(nb.ddayLabel) + '</strong>' +
      (nb.isToday ? ' (오늘 생일)' : ' · 만 ' + nb.turningAge + '세가 되는 날') + '<br>' +
      '<strong>태어난 날부터</strong> = ' + fmtNum(r.daysAlive) + '일 지남 · 첫날 포함 <strong>' + fmtNum(r.daysAliveInclusive) + '일째</strong></div>';

    html += '<div class="note-box" id="out-note">만 나이는 기준일 현재 이미 지난 생일 수로 계산합니다. 연 나이는 기준 연도에서 출생 연도를 뺀 나이로, 초등학교 입학·병역 등에서 쓰는 기준입니다. 띠는 양력 출생 연도 기준 12지이며, 음력 설(또는 입춘) 전에 태어났다면 실제 띠와 다를 수 있습니다. 2월 29일생은 평년에 2월 28일을 생일로 계산합니다.</div>';
    html += '<div class="note-box" id="out-privacy">입력한 생년월일은 서버로 전송·저장되지 않고 이 브라우저에서만 계산됩니다.</div>';
    box.innerHTML = html;
  }

  // ------------------------------------------------------------------
  // 화면 연결
  // ------------------------------------------------------------------
  function initDom() {
    var form = document.getElementById('date-form');
    if (!form) return;

    var modeSel = document.getElementById('date-mode');
    var panels = {
      dday: document.getElementById('panel-dday'),
      diff: document.getElementById('panel-diff'),
      age: document.getElementById('panel-age')
    };
    var resetBtn = document.getElementById('date-reset');
    var exampleBtn = document.getElementById('date-example');
    var copyBtn = document.getElementById('date-copy');
    var ddayTodayBtn = document.getElementById('dday-today');
    var ageTodayBtn = document.getElementById('age-today');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      'date-mode': 'dday',
      'dday-start': '2026-01-01',
      'dday-target': '2027-01-01',
      'dday-add-days': '100',
      'dday-add-months': '18',
      'dday-add-years': '1',
      'diff-start': '2026-01-01',
      'diff-end': '2026-12-31',
      'diff-holidays': '0',
      'age-birth': '2000-01-01',
      'age-base': '2026-12-28'
    };

    var ZERO = {
      dday: {
        label: '남은 일수', value: '0일',
        hint: '기준일과 목표일을 입력하면 D-Day와 두 날짜 사이 일수를 계산합니다.',
        stats: [['두 날짜 차이', '0일'], ['주·일', '0주 0일']]
      },
      diff: {
        label: '총 일수 (시작일 포함)', value: '0일',
        hint: '시작일과 종료일을 입력하면 두 날짜 사이 일수와 영업일을 계산합니다.',
        stats: [['주·일', '0주 0일'], ['영업일 (월~금)', '0일'], ['주말 (토·일)', '0일'], ['공휴일 제외 영업일', '0일']]
      },
      age: {
        label: '만 나이', value: '만 0세',
        hint: '생년월일과 기준일을 입력하면 만 나이와 다음 생일을 계산합니다.',
        stats: [['연 나이', '0세'], ['다음 생일까지', '0일'], ['태어난 날부터 (첫날 포함)', '0일째']]
      }
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function applyDefaults() {
      Object.keys(DEFAULTS).forEach(function (id) { setField(id, DEFAULTS[id]); });
    }

    // 초기 상태·초기화: 입력칸은 비우고 기준일만 오늘로 둡니다(계산 결과 0).
    function applyZero() {
      form.reset();
      if (modeSel) modeSel.value = 'dday';
      setField('dday-start', todayISO());
      setField('diff-start', todayISO());
      setField('age-base', todayISO());
      togglePanels();
    }

    function todayISO() {
      var d = new Date();
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }

    function togglePanels() {
      var mode = modeSel ? modeSel.value : 'dday';
      Object.keys(panels).forEach(function (key) {
        var el = panels[key];
        if (!el) return;
        var show = key === mode;
        el.classList.toggle('is-hidden', !show);
        el.setAttribute('aria-hidden', show ? 'false' : 'true');
      });
    }

    function readInputs() {
      var mode = modeSel ? modeSel.value : 'dday';
      if (mode === 'dday') {
        return {
          mode: 'dday',
          start: document.getElementById('dday-start').value,
          target: document.getElementById('dday-target').value,
          addDays: document.getElementById('dday-add-days').value,
          addMonths: document.getElementById('dday-add-months').value,
          addYears: document.getElementById('dday-add-years').value
        };
      }
      if (mode === 'diff') {
        return {
          mode: 'diff',
          start: document.getElementById('diff-start').value,
          end: document.getElementById('diff-end').value,
          holidays: document.getElementById('diff-holidays').value
        };
      }
      return {
        mode: 'age',
        birth: document.getElementById('age-birth').value,
        base: document.getElementById('age-base').value
      };
    }

    var lastResult = null;

    function render(r) {
      var box = document.getElementById('date-result');
      if (!box) return;
      if (r.mode === 'dday') {
        window.MOA_RESULT_DATA = function () {
          return {
            toolId: 'date-age-calculator',
            title: '날짜 차이·영업일·전역일 계산기',
            subtitle: fmtLong(r.start) + ' → ' + fmtLong(r.target),
            main: { label: 'D-Day', value: r.ddayLabel, note: r.summary },
            items: [
              { label: '기준일', value: fmtLong(r.start) },
              { label: '목표일', value: fmtLong(r.target) + ' (' + weekdayFull(r.target) + ')' },
              { label: '남은 일수', value: fmtNum(r.absDiff) + '일' },
              { label: '주·일', value: r.weeks + '주 ' + r.remDays + '일', emphasis: true }
            ],
            footnote: '기준일을 0일로 계산 · 브라우저에서만 계산됩니다'
          };
        };
        renderDday(box, r);
      } else if (r.mode === 'diff') {
        window.MOA_RESULT_DATA = function () {
          return {
            toolId: 'date-age-calculator',
            title: '날짜 차이·영업일·전역일 계산기',
            subtitle: fmtLong(r.first) + ' ~ ' + fmtLong(r.last),
            main: { label: '총 일수 (시작일 포함)', value: fmtNum(r.inclusiveDays) + '일', note: '주·일 ' + r.weeks + '주 ' + r.remDays + '일' },
            items: [
              { label: '영업일 (월~금)', value: fmtNum(r.weekdays) + '일' },
              { label: '주말 (토·일)', value: fmtNum(r.weekendDays) + '일' },
              { label: '공휴일 제외 영업일', value: fmtNum(r.workdays) + '일', emphasis: true },
              { label: '시작일 제외 차이', value: fmtNum(r.exclusiveDays) + '일' }
            ],
            footnote: '시작일 포함 기준 · 공휴일은 직접 입력한 수만큼 제외'
          };
        };
        renderDiff(box, r);
      } else if (r.mode === 'age') {
        window.MOA_RESULT_DATA = function () {
          return {
            toolId: 'date-age-calculator',
            title: '날짜 차이·영업일·전역일 계산기',
            subtitle: fmtLong(r.birth) + ' 출생 · ' + fmtLong(r.base) + ' 기준',
            main: { label: '만 나이', value: '만 ' + r.ageYears + '세', note: r.ageDetail },
            items: [
              { label: '연 나이', value: r.yearAge + '세' },
              { label: '띠', value: r.zodiac.name },
              { label: '다음 생일', value: r.nextBirthday.long + ' (' + r.nextBirthday.ddayLabel + ')' },
              { label: '태어난 날부터', value: fmtNum(r.daysAliveInclusive) + '일째', emphasis: true }
            ],
            footnote: '만 나이는 기준일 현재 지난 생일 수로 계산'
          };
        };
        renderAge(box, r);
      } else if (r.error) {
        window.MOA_RESULT_DATA = null;
        renderError(box, r.error);
      } else {
        window.MOA_RESULT_DATA = null;
      }
    }

    function calculate() {
      togglePanels();
      var mode = modeSel ? modeSel.value : 'dday';
      var blank = function (id) {
        var el = document.getElementById(id);
        return String(el ? el.value : '').trim() === '';
      };
      var pristine = mode === 'dday' ? (blank('dday-start') || blank('dday-target'))
        : mode === 'diff' ? (blank('diff-start') || blank('diff-end'))
        : (blank('age-birth') || blank('age-base'));
      if (pristine) {
        lastResult = null;
        MoaZero.show(document.getElementById('date-result'), ZERO[mode] || ZERO.dday);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyDefaults();
        calculate();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyZero();
        calculate();
      });
    }
    if (ddayTodayBtn) {
      ddayTodayBtn.addEventListener('click', function () {
        setField('dday-start', todayISO());
        calculate();
      });
    }
    if (ageTodayBtn) {
      ageTodayBtn.addEventListener('click', function () {
        setField('age-base', todayISO());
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

  global.MoaDate = {
    WEEKDAY_SHORT: WEEKDAY_SHORT,
    WEEKDAY_FULL: WEEKDAY_FULL,
    ZODIAC: ZODIAC,
    isLeap: isLeap,
    daysInMonth: daysInMonth,
    parseISO: parseISO,
    formatISO: formatISO,
    weekdayIndex: weekdayIndex,
    weekdayShort: weekdayShort,
    weekdayFull: weekdayFull,
    addDays: addDays,
    addMonths: addMonths,
    addYears: addYears,
    dischargeDate: dischargeDate,
    diffDays: diffDays,
    countWeekdaysInclusive: countWeekdaysInclusive,
    zodiacOf: zodiacOf,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
