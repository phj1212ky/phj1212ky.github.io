/*
 * 만 나이·D-Day·기념일 계산기 (ddayage.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 날짜는 UTC 일련번호(1970-01-01 = 0)로 바꿔 시간대·서머타임 영향 없이 '날짜'만 계산합니다.
 *  - 만 나이: 기준일 현재 꽉 찬 년·개월·일 (생일 기념일 기준, 출생일은 0일째)
 *      · 2023-06-28부터 법적 나이는 만 나이로 통일(행정기본법 제60조·민법 제158조)
 *      · 세는나이(한국식 나이) = 기준연도 − 출생연도 + 1, 연 나이 = 기준연도 − 출생연도
 *  - 띠: 출생 연도 기준 12지((연도 − 4) mod 12). 입춘·설 이전 출생은 전년도 띠일 수 있습니다.
 *  - D-Day: 목표일 − 기준일. 미래면 D-N(남은 일수), 당일이면 D-DAY, 과거면 D+N(지난 일수)
 *  - 기념일: 시작일 + 100·200·300·500·1000일, 1~10주년 날짜와 기준일 기준 D-Day·D+
 *  - 2월 29일생은 평년에 2월 28일을 기념일 날짜로 계산합니다.
 *  - 참고용 날짜 계산이며 법률·계약 해석을 대신하지 않습니다.
 */
(function (global) {
  'use strict';

  var DAY_MS = 86400000;
  var WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var WEEKDAYS_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  var ZODIAC = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var MILESTONE_DAYS = [100, 200, 300, 500, 1000];
  var ANNIVERSARY_YEARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function isLeap(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, month) {
    if (month === 2) return isLeap(year) ? 29 : 28;
    if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
    return 31;
  }

  /** "YYYY-MM-DD" → { y, m, d } / 잘못되면 null */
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

  function fromSerial(n) {
    var dt = new Date(n * DAY_MS);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  function addDays(p, n) {
    return fromSerial(serial(p) + n);
  }

  /** 말일 보정 월 더하기: 1월 31일 + 1개월 = 2월 28·29일 */
  function addMonths(p, n) {
    var total = p.y * 12 + (p.m - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    var d = Math.min(p.d, daysInMonth(y, m));
    return { y: y, m: m, d: d };
  }

  /** 생일 기념일 (2월 29일생 → 평년 2월 28일) */
  function birthdayInYear(birth, year) {
    var d = Math.min(birth.d, daysInMonth(year, birth.m));
    return { y: year, m: birth.m, d: d };
  }

  function weekdayIndex(p) {
    var dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
    return dt.getUTCDay();
  }

  function weekdayKo(p) { return WEEKDAYS[weekdayIndex(p)]; }

  function zodiacOf(p) {
    var md = p.m * 100 + p.d;
    if (md >= 321 && md <= 419) return '양자리';
    if (md >= 420 && md <= 520) return '황소자리';
    if (md >= 521 && md <= 621) return '쌍둥이자리';
    if (md >= 622 && md <= 722) return '게자리';
    if (md >= 723 && md <= 822) return '사자자리';
    if (md >= 823 && md <= 922) return '처녀자리';
    if (md >= 923 && md <= 1022) return '천칭자리';
    if (md >= 1023 && md <= 1122) return '전갈자리';
    if (md >= 1123 && md <= 1224) return '사수자리';
    if (md >= 1225 || md <= 119) return '염소자리';
    if (md >= 120 && md <= 218) return '물병자리';
    return '물고기자리';
  }

  function chineseZodiacOf(year) {
    var idx = ((year - 4) % 12 + 12) % 12;
    return ZODIAC[idx];
  }

  /** 꽉 찬 개월 수 (생일 기념일 기준) */
  function fullMonths(birth, base) {
    var months = (base.y - birth.y) * 12 + (base.m - birth.m);
    if (months < 0) return -1;
    while (months > 0 && serial(addMonths(birth, months)) > serial(base)) months -= 1;
    while (serial(addMonths(birth, months + 1)) <= serial(base)) months += 1;
    return months;
  }

  // ---------- 만 나이 · 생일 ----------
  function computeAge(input) {
    input = input || {};
    var birth = parseISO(input.birthDate);
    if (!birth) return { error: '생년월일을 올바른 날짜로 입력하세요.' };
    var base = parseISO(input.baseDate);
    if (!base) return { error: '기준일을 올바른 날짜로 입력하세요.' };
    if (serial(base) < serial(birth)) return { error: '기준일은 생년월일과 같거나 이후여야 합니다.' };

    var months = fullMonths(birth, base);
    var years = Math.floor(months / 12);
    var remMonths = months % 12;
    var anchor = addMonths(birth, months);
    var remDays = serial(base) - serial(anchor);
    var totalDays = serial(base) - serial(birth);

    // 다음 생일
    var cand = birthdayInYear(birth, base.y);
    if (serial(cand) < serial(base)) cand = birthdayInYear(birth, base.y + 1);
    var daysUntilBirthday = serial(cand) - serial(base);
    if (daysUntilBirthday === 0) daysUntilBirthday = 0; // 오늘이 생일
    var turningAge = cand.y - birth.y;
    var isBirthdayToday = serial(cand) === serial(base);

    var milestones = MILESTONE_DAYS.map(function (n) {
      var dt = addDays(birth, n);
      return { days: n, date: formatISO(dt), weekday: weekdayKo(dt) };
    });
    var day100 = milestones[0];
    var day1000 = milestones[3];
    var day10000Dt = addDays(birth, 10000);

    return {
      mode: 'age',
      birthDate: formatISO(birth),
      baseDate: formatISO(base),
      years: years,
      months: remMonths,
      days: remDays,
      totalMonths: months,
      totalDays: totalDays,
      ageText: years + '세 ' + remMonths + '개월 ' + remDays + '일',
      nextBirthday: formatISO(cand),
      nextBirthdayWeekday: weekdayKo(cand),
      nextBirthdayWeekdayShort: WEEKDAYS_SHORT[weekdayIndex(cand)],
      daysUntilBirthday: daysUntilBirthday,
      isBirthdayToday: isBirthdayToday,
      turningAge: turningAge,
      bornWeekday: weekdayKo(birth),
      chineseZodiac: chineseZodiacOf(birth.y),
      westernZodiac: zodiacOf(birth),
      koreanAge: base.y - birth.y + 1,
      yearAge: base.y - birth.y,
      milestones: milestones,
      day10000: formatISO(day10000Dt),
      day10000Weekday: weekdayKo(day10000Dt)
    };
  }

  // ---------- 디데이 ----------
  function computeDday(input) {
    input = input || {};
    var target = parseISO(input.targetDate);
    if (!target) return { error: '목표 날짜를 올바른 날짜로 입력하세요.' };
    var base = parseISO(input.baseDate);
    if (!base) return { error: '기준일을 올바른 날짜로 입력하세요.' };

    var diff = serial(target) - serial(base);
    var abs = Math.abs(diff);
    var label;
    if (diff > 0) label = 'D-' + abs;
    else if (diff === 0) label = 'D-DAY';
    else label = 'D+' + abs;

    return {
      mode: 'dday',
      targetDate: formatISO(target),
      baseDate: formatISO(base),
      diffDays: diff,
      absDays: abs,
      weeks: Math.floor(abs / 7),
      remDays: abs % 7,
      label: label,
      isToday: diff === 0,
      isFuture: diff > 0,
      targetWeekday: weekdayKo(target),
      targetWeekdayShort: WEEKDAYS_SHORT[weekdayIndex(target)]
    };
  }

  // ---------- 기념일 (100일·1000일·주년) ----------
  function computeAnniversary(input) {
    input = input || {};
    var start = parseISO(input.startDate);
    if (!start) return { error: '시작일을 올바른 날짜로 입력하세요.' };
    var base = parseISO(input.baseDate);
    if (!base) return { error: '기준일을 올바른 날짜로 입력하세요.' };
    if (serial(base) < serial(start)) return { error: '기준일은 시작일과 같거나 이후여야 합니다.' };

    var daysTogether = serial(base) - serial(start);

    function status(offset) {
      if (offset > 0) return 'D-' + offset;
      if (offset === 0) return 'D-DAY';
      return 'D+' + Math.abs(offset);
    }

    var dayRows = MILESTONE_DAYS.map(function (n) {
      var dt = addDays(start, n);
      var offset = serial(dt) - serial(base);
      return {
        label: n.toLocaleString('ko-KR') + '일',
        days: n,
        date: formatISO(dt),
        weekday: weekdayKo(dt),
        offsetDays: offset,
        status: status(offset),
        passed: offset <= 0
      };
    });

    var yearRows = ANNIVERSARY_YEARS.map(function (y) {
      var dt = { y: start.y + y, m: start.m, d: Math.min(start.d, daysInMonth(start.y + y, start.m)) };
      var offset = serial(dt) - serial(base);
      return {
        label: y + '주년',
        years: y,
        date: formatISO(dt),
        weekday: weekdayKo(dt),
        offsetDays: offset,
        status: status(offset),
        passed: offset <= 0
      };
    });

    var nextDay = null;
    for (var i = 0; i < dayRows.length; i++) {
      if (dayRows[i].offsetDays > 0) { nextDay = dayRows[i]; break; }
    }
    var nextYear = null;
    for (var j = 0; j < yearRows.length; j++) {
      if (yearRows[j].offsetDays > 0) { nextYear = yearRows[j]; break; }
    }

    return {
      mode: 'anniversary',
      startDate: formatISO(start),
      baseDate: formatISO(base),
      daysTogether: daysTogether,
      dayRows: dayRows,
      yearRows: yearRows,
      nextDay: nextDay,
      nextYear: nextYear
    };
  }

  function compute(input) {
    input = input || {};
    var mode = input.mode === 'dday' || input.mode === 'anniversary' ? input.mode : 'age';
    if (mode === 'age') return computeAge(input);
    if (mode === 'dday') return computeDday(input);
    return computeAnniversary(input);
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    if (r.mode === 'age') {
      return '만나이 ' + r.years + '세 (' + r.ageText + ') · 다음 생일 ' + r.nextBirthday + ' (' + r.nextBirthdayWeekdayShort + ') ' +
        (r.daysUntilBirthday === 0 ? '오늘 생일' : 'D-' + r.daysUntilBirthday) + ' · 살아온 날 ' + fmtNum(r.totalDays) + '일 · 띠 ' + r.chineseZodiac + '띠 · ' + r.bornWeekday + ' 출생';
    }
    if (r.mode === 'dday') {
      return '디데이 ' + r.label + ' · 목표일 ' + r.targetDate + ' (' + r.targetWeekday + ') · 기준일 ' + r.baseDate +
        ' · ' + (r.diffDays >= 0 ? r.absDays + '일 남음' : r.absDays + '일 지남');
    }
    var s = '함께한 지 ' + fmtNum(r.daysTogether) + '일째 (' + r.startDate + ' ~ ' + r.baseDate + ')';
    if (r.nextDay) s += ' · 다음 ' + r.nextDay.label + ' ' + r.nextDay.date + ' (' + r.nextDay.status + ')';
    if (r.nextYear) s += ' · 다음 ' + r.nextYear.label + ' ' + r.nextYear.date + ' (' + r.nextYear.status + ')';
    return s;
  }

  function render(r) {
    var box = document.getElementById('dday-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';

    if (r.mode === 'age') {
      html += '<div class="result-badge free" id="result-badge">만 ' + r.years + '세 · ' + r.chineseZodiac + '띠</div>';
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">만 나이 (기준일 ' + r.baseDate + ')</span>';
      html += '  <span class="result-value" id="out-main">만 ' + r.years + '세</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">' + r.birthDate + ' 출생 → ' + r.baseDate + ' 기준 <strong>만 ' + r.years + '세 ' + r.months + '개월 ' + r.days + '일</strong>' +
        ' (총 ' + fmtNum(r.totalMonths) + '개월 · ' + fmtNum(r.totalDays) + '일). ' +
        (r.isBirthdayToday ? '오늘이 생일입니다!' : '다음 생일은 <strong>' + r.nextBirthday + ' (' + r.nextBirthdayWeekday + ')</strong>, <strong>' + r.daysUntilBirthday + '일</strong> 남았습니다.') +
        ' 다음 생일에 만 ' + r.turningAge + '세가 됩니다.</p>';

      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">만 나이</div><div class="stat-value" id="out-age">만 ' + r.years + '세 ' + r.months + '개월 ' + r.days + '일</div></div>';
      html += '  <div class="stat"><div class="stat-label">다음 생일</div><div class="stat-value" id="out-next-birthday">' + r.nextBirthday + ' (' + r.nextBirthdayWeekdayShort + ')</div></div>';
      html += '  <div class="stat"><div class="stat-label">생일까지</div><div class="stat-value" id="out-birthday-dday">' + (r.isBirthdayToday ? 'D-DAY' : 'D-' + r.daysUntilBirthday) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">살아온 날</div><div class="stat-value" id="out-total-days">' + fmtNum(r.totalDays) + '일</div></div>';
      html += '  <div class="stat"><div class="stat-label">태어난 요일</div><div class="stat-value" id="out-born-weekday">' + r.bornWeekday + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">띠 · 별자리</div><div class="stat-value" id="out-zodiac">' + r.chineseZodiac + '띠 · ' + r.westernZodiac + '</div></div>';
      html += '</div>';

      html += '<p class="result-sub" id="out-age-reference">참고: 세는나이(한국식 나이) <strong>' + r.koreanAge + '세</strong>, 연 나이 <strong>' + r.yearAge + '세</strong>. ' +
        '2023년 6월 28일부터 법적 나이는 만 나이로 통일되었습니다(행정기본법 제60조). 띠는 출생 연도 기준이며 입춘·설 명절 이전 출생은 전년도 띠일 수 있습니다.</p>';

      html += '<div class="calc-formula" id="out-formula">';
      html += '<strong>만 나이</strong> = 기준일 ' + r.baseDate + ' − 생년월일 ' + r.birthDate + ' → 만 ' + r.years + '세 ' + r.months + '개월 ' + r.days + '일<br>';
      html += '<strong>살아온 날</strong> = ' + r.birthDate + ' ~ ' + r.baseDate + ' (출생일 = 0일째) = <strong>' + fmtNum(r.totalDays) + '일</strong> (약 ' + fmtNum(Math.floor(r.totalDays / 7)) + '주)<br>';
      html += '<strong>다음 생일</strong> = ' + r.nextBirthday + ' (' + r.nextBirthdayWeekday + ') · 만 ' + r.turningAge + '세가 되는 날 → <strong>' + (r.isBirthdayToday ? 'D-DAY' : 'D-' + r.daysUntilBirthday) + '</strong>';
      html += '</div>';

      html += '<h3 class="sub-title" id="out-milestone-title">태어난 지 100일 · 1000일 · 10000일</h3>';
      html += '<div class="table-scroll"><table class="info" id="out-milestone-table"><thead><tr><th scope="col">기념일</th><th scope="col">날짜</th><th scope="col">요일</th></tr></thead><tbody>';
      r.milestones.forEach(function (m) {
        html += '<tr><td>' + m.days.toLocaleString('ko-KR') + '일</td><td>' + m.date + '</td><td>' + m.weekday + '</td></tr>';
      });
      html += '<tr><td>10000일</td><td>' + r.day10000 + '</td><td>' + r.day10000Weekday + '</td></tr>';
      html += '</tbody></table></div>';

      html += '<div class="note-box" id="out-privacy">입력한 생년월일은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 날짜는 시간대·서머타임에 따른 오차가 없도록 UTC 날짜 기준으로 계산합니다. 2월 29일생은 평년에 2월 28일을 생일 기준으로 계산합니다.</div>';

      global.MOA_RESULT_DATA = function () {
        return {
          toolId: 'dday-age-calculator',
          title: '만나이·디데이·기념일 계산기',
          subtitle: r.birthDate + ' 출생 · 기준일 ' + r.baseDate,
          main: { label: '만 나이', value: '만 ' + r.years + '세', note: r.years + '년 ' + r.months + '개월 ' + r.days + '일 · 총 ' + fmtNum(r.totalDays) + '일' },
          items: [
            { label: '다음 생일', value: r.nextBirthday + ' (' + r.nextBirthdayWeekdayShort + ')' },
            { label: '생일까지', value: r.isBirthdayToday ? 'D-DAY' : 'D-' + r.daysUntilBirthday, emphasis: true },
            { label: '띠 · 별자리', value: r.chineseZodiac + '띠 · ' + r.westernZodiac },
            { label: '태어난 요일', value: r.bornWeekday }
          ],
          footnote: '그레고리력 기준 날짜 계산'
        };
      };
      box.innerHTML = html;
      return;
    }

    if (r.mode === 'dday') {
      html += '<div class="result-badge ' + (r.isFuture ? 'free' : (r.isToday ? 'free' : 'taxed')) + '" id="result-badge">' +
        (r.isFuture ? '목표일까지 ' + r.absDays + '일 남음' : (r.isToday ? '오늘이 목표일' : '목표일로부터 ' + r.absDays + '일 지남')) + '</div>';
      html += '<div class="result-main">';
      html += '  <span class="result-label" id="out-main-label">디데이 (목표일 ' + r.targetDate + ')</span>';
      html += '  <span class="result-value" id="out-main">' + r.label + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">기준일 <strong>' + r.baseDate + '</strong> → 목표일 <strong>' + r.targetDate + ' (' + r.targetWeekday + ')</strong>. ' +
        (r.isToday ? '오늘이 바로 그 날입니다.' : (r.isFuture ? '<strong>' + r.absDays + '일</strong>(' + r.weeks + '주 ' + r.remDays + '일) 남았습니다.' : '목표일이 지난 지 <strong>' + r.absDays + '일</strong>(' + r.weeks + '주 ' + r.remDays + '일) 되었습니다.')) + '</p>';

      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">D-Day</div><div class="stat-value" id="out-dday-label">' + r.label + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">' + (r.isFuture ? '남은 일수' : '지난 일수') + '</div><div class="stat-value" id="out-diff-days">' + fmtNum(r.absDays) + '일</div></div>';
      html += '  <div class="stat"><div class="stat-label">주 · 일</div><div class="stat-value" id="out-weeks">' + r.weeks + '주 ' + r.remDays + '일</div></div>';
      html += '  <div class="stat"><div class="stat-label">목표일 요일</div><div class="stat-value" id="out-target-weekday">' + r.targetWeekday + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">기준일</div><div class="stat-value" id="out-base-date">' + r.baseDate + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">목표일</div><div class="stat-value" id="out-target-date">' + r.targetDate + '</div></div>';
      html += '</div>';

      html += '<div class="calc-formula" id="out-formula"><strong>' + r.label + '</strong> = 목표일 ' + r.targetDate + ' − 기준일 ' + r.baseDate + ' = ' + (r.diffDays > 0 ? '+' : '') + r.diffDays + '일 → ' + r.label +
        ' (' + r.weeks + '주 ' + r.remDays + '일)</div>';
      html += '<div class="note-box" id="out-privacy">입력한 날짜는 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 기준일·목표일 모두 날짜만 비교하며(시각 무시), 두 날짜의 차이는 UTC 일련번호로 계산해 서머타임·시간대 영향을 받지 않습니다.</div>';

      global.MOA_RESULT_DATA = function () {
        return {
          toolId: 'dday-age-calculator',
          title: '만나이·디데이·기념일 계산기',
          subtitle: '목표일 ' + r.targetDate + ' (' + r.targetWeekdayShort + ') · 기준일 ' + r.baseDate,
          main: { label: 'D-Day', value: r.label, note: r.targetDate + ' · ' + r.absDays + '일 ' + (r.isFuture ? '남음' : (r.isToday ? '오늘' : '지남')) },
          items: [
            { label: '남은/지난 일수', value: fmtNum(r.absDays) + '일', emphasis: true },
            { label: '주 · 일', value: r.weeks + '주 ' + r.remDays + '일' },
            { label: '목표일 요일', value: r.targetWeekday },
            { label: '기준일', value: r.baseDate }
          ],
          footnote: '그레고리력 기준 날짜 계산'
        };
      };
      box.innerHTML = html;
      return;
    }

    // anniversary
    var mainLabel = '함께한 지';
    var mainValue = fmtNum(r.daysTogether) + '일째';
    var badgeText = r.startDate + ' 시작';
    if (r.nextDay) badgeText += ' · 다음 ' + r.nextDay.label + ' ' + r.nextDay.status;
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + mainLabel + ' (기준일 ' + r.baseDate + ')</span>';
    html += '  <span class="result-value" id="out-main">' + mainValue + '</span>';
    html += '</div>';
    var sub = '시작일 <strong>' + r.startDate + '</strong> → 기준일 <strong>' + r.baseDate + '</strong>까지 <strong>' + fmtNum(r.daysTogether) + '일</strong>. ';
    if (r.nextDay) sub += '다음 100일 단위 기념일은 <strong>' + r.nextDay.label + '</strong> (' + r.nextDay.date + ' ' + r.nextDay.weekday + ', <strong>' + r.nextDay.status + '</strong>). ';
    if (r.nextYear) sub += '다음 주년은 <strong>' + r.nextYear.label + '</strong> (' + r.nextYear.date + ', ' + r.nextYear.status + ').';
    html += '<p class="result-sub" id="out-summary">' + sub + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">함께한 날</div><div class="stat-value" id="out-days-together">' + fmtNum(r.daysTogether) + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">다음 기념일 (100일 단위)</div><div class="stat-value" id="out-next-day">' + (r.nextDay ? r.nextDay.label + ' · ' + r.nextDay.status : '없음') + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">다음 주년</div><div class="stat-value" id="out-next-year">' + (r.nextYear ? r.nextYear.label + ' · ' + r.nextYear.status : '없음') + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">시작일</div><div class="stat-value" id="out-start-date">' + r.startDate + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">기준일</div><div class="stat-value" id="out-base-date">' + r.baseDate + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">기준일 요일</div><div class="stat-value" id="out-base-weekday">' + weekdayKo(parseISO(r.baseDate)) + '</div></div>';
    html += '</div>';

    html += '<h3 class="sub-title" id="out-anniversary-table-title">100일 · 1000일 · 주년 날짜</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-anniversary-table"><thead><tr><th scope="col">기념일</th><th scope="col">날짜</th><th scope="col">요일</th><th scope="col">기준일 기준</th></tr></thead><tbody>';
    r.dayRows.forEach(function (row) {
      html += '<tr><td>' + row.label + '</td><td>' + row.date + '</td><td>' + row.weekday + '</td><td>' + row.status + '</td></tr>';
    });
    r.yearRows.forEach(function (row) {
      html += '<tr><td>' + row.label + '</td><td>' + row.date + '</td><td>' + row.weekday + '</td><td>' + row.status + '</td></tr>';
    });
    html += '</tbody></table></div>';

    html += '<div class="calc-formula" id="out-formula"><strong>함께한 날</strong> = 기준일 ' + r.baseDate + ' − 시작일 ' + r.startDate + ' = <strong>' + fmtNum(r.daysTogether) + '일</strong> (시작일 = 0일째)<br>';
    if (r.nextDay) html += '<strong>다음 기념일</strong> = ' + r.nextDay.label + ' (' + r.nextDay.date + ') → <strong>' + r.nextDay.status + '</strong>';
    html += '</div>';
    html += '<div class="note-box" id="out-privacy">입력한 날짜는 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 시작일을 0일째로 세며(첫날 = D-DAY), 100일째는 시작일 + 100일입니다. 2월 29일생 관련 주년은 평년에 2월 28일로 계산합니다.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        toolId: 'dday-age-calculator',
        title: '만나이·디데이·기념일 계산기',
        subtitle: r.startDate + ' 시작 · 기준일 ' + r.baseDate,
        main: { label: '함께한 지', value: fmtNum(r.daysTogether) + '일째', note: r.startDate + ' ~ ' + r.baseDate },
        items: [
          { label: '다음 기념일', value: r.nextDay ? r.nextDay.label + ' ' + r.nextDay.status : '—', emphasis: true },
          { label: '다음 주년', value: r.nextYear ? r.nextYear.label + ' ' + r.nextYear.status : '—' },
          { label: '1000일', value: r.dayRows[3].date },
          { label: '시작일', value: r.startDate }
        ],
        footnote: '그레고리력 기준 날짜 계산'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    mode: 'age',
    birthDate: '1997-12-12',
    targetDate: '2027-01-01',
    startDate: '2026-01-01'
  };

  var ZERO = {
    age: {
      label: '만 나이', value: '만 0세',
      hint: '생년월일을 입력하면 만 나이와 다음 생일, 띠를 바로 계산합니다.',
      stats: [['만 나이', '만 0세 0개월 0일'], ['생일까지', '0일'], ['살아온 날', '0일'], ['연 나이', '0세']]
    },
    dday: {
      label: '디데이', value: 'D-0',
      hint: '목표 날짜를 입력하면 오늘부터 남은(또는 지난) 일수를 계산합니다.',
      stats: [['D-Day', 'D-0'], ['남은 일수', '0일'], ['주 · 일', '0주 0일']]
    },
    anniversary: {
      label: '함께한 지', value: '0일째',
      hint: '시작일을 입력하면 함께한 날짜와 100일·주년 기념일을 계산합니다.',
      stats: [['함께한 날', '0일'], ['다음 기념일', '0일 후'], ['다음 주년', '0년 후']]
    }
  };

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function initDom() {
    var form = document.getElementById('dday-form');
    if (!form) return;

    var modeSel = document.getElementById('dday-mode');
    var panels = form.querySelectorAll('[data-mode-panel]');
    var birthEl = document.getElementById('dday-birth');
    var baseAgeEl = document.getElementById('dday-base-age');
    var targetEl = document.getElementById('dday-target');
    var baseDdayEl = document.getElementById('dday-base-dday');
    var startEl = document.getElementById('dday-start');
    var baseAnnivEl = document.getElementById('dday-base-anniv');

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-mode-panel') !== mode;
      });
    }

    function readInputs() {
      var mode = modeSel ? modeSel.value : 'age';
      return {
        mode: mode,
        birthDate: birthEl ? birthEl.value : '',
        baseDate: mode === 'age' ? (baseAgeEl ? baseAgeEl.value : '') : (mode === 'dday' ? (baseDdayEl ? baseDdayEl.value : '') : (baseAnnivEl ? baseAnnivEl.value : '')),
        targetDate: targetEl ? targetEl.value : '',
        startDate: startEl ? startEl.value : ''
      };
    }

    function applyDefaults() {
      if (modeSel) modeSel.value = DEFAULTS.mode;
      if (birthEl) birthEl.value = DEFAULTS.birthDate;
      if (targetEl) targetEl.value = DEFAULTS.targetDate;
      if (startEl) startEl.value = DEFAULTS.startDate;
      if (baseAgeEl) baseAgeEl.value = todayISO();
      if (baseDdayEl) baseDdayEl.value = todayISO();
      if (baseAnnivEl) baseAnnivEl.value = todayISO();
      showPanel(DEFAULTS.mode);
    }

    // 초기 상태·초기화: 날짜 입력칸은 비우고 기준일만 오늘로 둡니다(계산 결과 0).
    function applyZero() {
      form.reset();
      if (modeSel) modeSel.value = DEFAULTS.mode;
      if (birthEl) birthEl.value = '';
      if (targetEl) targetEl.value = '';
      if (startEl) startEl.value = '';
      if (baseAgeEl) baseAgeEl.value = todayISO();
      if (baseDdayEl) baseDdayEl.value = todayISO();
      if (baseAnnivEl) baseAnnivEl.value = todayISO();
      showPanel(DEFAULTS.mode);
    }

    var lastResult = null;
    function calculate() {
      var mode = modeSel ? modeSel.value : 'age';
      showPanel(mode);
      var val = function (el) { return String(el ? el.value : '').trim(); };
      var pristine = mode === 'age' ? (val(birthEl) === '' || val(baseAgeEl) === '')
        : mode === 'dday' ? (val(targetEl) === '' || val(baseDdayEl) === '')
        : (val(startEl) === '' || val(baseAnnivEl) === '');
      if (pristine) {
        lastResult = null;
        MoaZero.show(document.getElementById('dday-result'), ZERO[mode] || ZERO.age);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    if (modeSel) modeSel.addEventListener('change', function () { showPanel(modeSel.value); calculate(); });
    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(); });

    var resetBtn = document.getElementById('dday-reset');
    var exampleBtn = document.getElementById('dday-example');
    var copyBtn = document.getElementById('dday-copy');

    if (resetBtn) resetBtn.addEventListener('click', function () { applyZero(); calculate(); });
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyDefaults(); calculate(); });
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

    applyZero();
    calculate();
  }

  global.MoaDdayAge = {
    WEEKDAYS: WEEKDAYS,
    ZODIAC: ZODIAC,
    MILESTONE_DAYS: MILESTONE_DAYS,
    ANNIVERSARY_YEARS: ANNIVERSARY_YEARS,
    DEFAULTS: DEFAULTS,
    parseISO: parseISO,
    serial: serial,
    addDays: addDays,
    addMonths: addMonths,
    chineseZodiacOf: chineseZodiacOf,
    zodiacOf: zodiacOf,
    computeAge: computeAge,
    computeDday: computeDday,
    computeAnniversary: computeAnniversary,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
