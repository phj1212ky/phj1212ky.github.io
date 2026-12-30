/*
 * Age & Birthday Countdown Calculator (en-age.js) — MoaTool English
 *
 * Everything runs in the browser only. Nothing is uploaded or stored.
 *  - Dates are converted to UTC day numbers so time zones and DST never shift a day.
 *  - Age: completed years, months and days between the birth date and the "as of" date
 *    (the birth day itself counts as day 0).
 *  - Next birthday: the next occurrence of the month/day after the as-of date.
 *    A 29 February birthday is treated as 28 February in non-leap years.
 *  - Chinese zodiac by birth year (lunar new year may shift it for Jan–Feb births);
 *    western zodiac by month/day range.
 */
(function (global) {
  'use strict';

  var DAY_MS = 86400000;
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ZODIAC = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function isLeap(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, month) {
    if (month === 2) return isLeap(year) ? 29 : 28;
    if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
    return 31;
  }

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

  function formatISO(p) { return p.y + '-' + pad2(p.m) + '-' + pad2(p.d); }

  function serial(p) { return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS); }

  function fromSerial(n) {
    var dt = new Date(n * DAY_MS);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  function addDays(p, n) { return fromSerial(serial(p) + n); }

  function addMonths(p, n) {
    var total = p.y * 12 + (p.m - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    var d = Math.min(p.d, daysInMonth(y, m));
    return { y: y, m: m, d: d };
  }

  function birthdayInYear(birth, year) {
    return { y: year, m: birth.m, d: Math.min(birth.d, daysInMonth(year, birth.m)) };
  }

  function weekdayIndex(p) { return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); }
  function weekday(p) { return WEEKDAYS[weekdayIndex(p)]; }
  function weekdayShort(p) { return WEEKDAYS_SHORT[weekdayIndex(p)]; }
  function longDate(p) { return MONTHS[p.m - 1] + ' ' + p.d + ', ' + p.y; }

  function westernZodiac(p) {
    var md = p.m * 100 + p.d;
    if (md >= 321 && md <= 419) return 'Aries';
    if (md >= 420 && md <= 520) return 'Taurus';
    if (md >= 521 && md <= 620) return 'Gemini';
    if (md >= 621 && md <= 722) return 'Cancer';
    if (md >= 723 && md <= 822) return 'Leo';
    if (md >= 823 && md <= 922) return 'Virgo';
    if (md >= 923 && md <= 1022) return 'Libra';
    if (md >= 1023 && md <= 1121) return 'Scorpio';
    if (md >= 1122 && md <= 1221) return 'Sagittarius';
    if (md >= 1222 || md <= 119) return 'Capricorn';
    if (md >= 120 && md <= 218) return 'Aquarius';
    return 'Pisces';
  }

  function chineseZodiac(year) {
    return ZODIAC[((year - 4) % 12 + 12) % 12];
  }

  function fullMonths(birth, base) {
    var months = (base.y - birth.y) * 12 + (base.m - birth.m);
    if (months < 0) return -1;
    while (months > 0 && serial(addMonths(birth, months)) > serial(base)) months -= 1;
    while (serial(addMonths(birth, months + 1)) <= serial(base)) months += 1;
    return months;
  }

  function compute(input) {
    input = input || {};
    var birth = parseISO(input.birthDate);
    if (!birth) return { error: 'Enter a valid birth date.' };
    var base = parseISO(input.asOfDate);
    if (!base) return { error: 'Enter a valid "as of" date (or leave it blank for today).' };
    if (serial(base) < serial(birth)) return { error: 'The as-of date must be on or after the birth date.' };

    var months = fullMonths(birth, base);
    var years = Math.floor(months / 12);
    var remMonths = months % 12;
    var anchor = addMonths(birth, months);
    var remDays = serial(base) - serial(anchor);
    var totalDays = serial(base) - serial(birth);
    var totalWeeks = Math.floor(totalDays / 7);
    var extraDays = totalDays % 7;

    var cand = birthdayInYear(birth, base.y);
    if (serial(cand) < serial(base)) cand = birthdayInYear(birth, base.y + 1);
    var daysUntilBirthday = serial(cand) - serial(base);
    var isBirthdayToday = daysUntilBirthday === 0;
    var turningAge = cand.y - birth.y;

    var day10000 = addDays(birth, 10000);
    var day10000Offset = serial(day10000) - serial(base);

    return {
      birthDate: formatISO(birth),
      asOfDate: formatISO(base),
      years: years,
      months: remMonths,
      days: remDays,
      totalMonths: months,
      totalDays: totalDays,
      totalWeeks: totalWeeks,
      extraDays: extraDays,
      totalHours: totalDays * 24,
      nextBirthday: formatISO(cand),
      nextBirthdayLong: longDate(cand),
      nextBirthdayWeekday: weekday(cand),
      nextBirthdayWeekdayShort: weekdayShort(cand),
      daysUntilBirthday: daysUntilBirthday,
      isBirthdayToday: isBirthdayToday,
      turningAge: turningAge,
      bornWeekday: weekday(birth),
      bornLong: longDate(birth),
      chineseZodiac: chineseZodiac(birth.y),
      westernZodiac: westernZodiac(birth),
      day10000: formatISO(day10000),
      day10000Long: longDate(day10000),
      day10000Offset: day10000Offset,
      day10000Passed: day10000Offset <= 0
    };
  }

  function fmtNum(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('en-US');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function agePhrase(r) {
    return r.years + ' year' + (r.years === 1 ? '' : 's') + ', ' + r.months + ' month' + (r.months === 1 ? '' : 's') + ', ' + r.days + ' day' + (r.days === 1 ? '' : 's');
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    return 'Age on ' + r.asOfDate + ': ' + agePhrase(r) + ' (' + fmtNum(r.totalDays) + ' days, born ' + r.bornWeekday + ') · Next birthday ' +
      r.nextBirthdayLong + ' (' + r.nextBirthdayWeekday + ') ' + (r.isBirthdayToday ? '— today' : 'in ' + r.daysUntilBirthday + ' days') + ' · turning ' + r.turningAge;
  }

  function render(r) {
    var box = document.getElementById('age-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check inputs</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + (r.isBirthdayToday ? '🎂 Happy birthday!' : 'Born ' + r.bornLong) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">Age on ' + r.asOfDate + '</span>';
    html += '  <span class="result-value" id="out-main">' + r.years + ' years</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">Born <strong>' + r.bornLong + ' (' + r.bornWeekday + ')</strong> → on <strong>' + r.asOfDate + '</strong> you are <strong>' + agePhrase(r) + '</strong> old. ' +
      (r.isBirthdayToday ? 'Today is your birthday — you turn <strong>' + r.turningAge + '</strong>!' : 'Your next birthday is <strong>' + r.nextBirthdayLong + ' (' + r.nextBirthdayWeekday + ')</strong> — <strong>' + r.daysUntilBirthday + ' day' + (r.daysUntilBirthday === 1 ? '' : 's') + '</strong> to go, when you turn <strong>' + r.turningAge + '</strong>.') + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">Age (years · months · days)</div><div class="stat-value" id="out-age">' + agePhrase(r) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Next birthday</div><div class="stat-value" id="out-next-birthday">' + r.nextBirthdayLong + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Countdown</div><div class="stat-value" id="out-birthday-dday">' + (r.isBirthdayToday ? 'Today' : 'D-' + r.daysUntilBirthday) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Total days lived</div><div class="stat-value" id="out-total-days">' + fmtNum(r.totalDays) + ' days</div></div>';
    html += '  <div class="stat"><div class="stat-label">Weeks</div><div class="stat-value" id="out-total-weeks">' + fmtNum(r.totalWeeks) + ' weeks ' + r.extraDays + ' days</div></div>';
    html += '  <div class="stat"><div class="stat-label">Born on</div><div class="stat-value" id="out-born-weekday">' + r.bornWeekday + '</div></div>';
    html += '</div>';

    html += '<p class="result-sub" id="out-zodiac">Chinese zodiac <strong>' + r.chineseZodiac + '</strong> · Western zodiac <strong>' + r.westernZodiac + '</strong> · Total hours lived about <strong>' + fmtNum(r.totalHours) + '</strong>.</p>';

    html += '<div class="calc-formula" id="out-formula">';
    html += '<strong>Age</strong> = ' + r.asOfDate + ' − ' + r.birthDate + ' → <strong>' + agePhrase(r) + '</strong> (' + fmtNum(r.totalDays) + ' days)<br>';
    html += '<strong>Next birthday</strong> = ' + r.nextBirthdayLong + ' (' + r.nextBirthdayWeekday + ') → <strong>' + (r.isBirthdayToday ? 'today' : 'in ' + r.daysUntilBirthday + ' days') + '</strong> · turning ' + r.turningAge + '<br>';
    html += '<strong>10,000-day mark</strong> = ' + r.day10000Long + ' → ' + (r.day10000Passed ? 'passed ' + fmtNum(-r.day10000Offset) + ' days ago' : 'in ' + fmtNum(r.day10000Offset) + ' days');
    html += '</div>';

    html += '<div class="note-box" id="out-privacy">Your birth date is never sent to a server — everything is calculated in this browser. Dates are compared as calendar dates using UTC day numbers, so time zones and daylight saving never shift a day. A 29 February birthday is treated as 28 February in non-leap years. Chinese zodiac is based on the calendar birth year; births before Lunar New Year can belong to the previous year\'s animal.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        toolId: 'en-age-calculator',
        title: 'Age & Birthday Countdown Calculator',
        subtitle: 'Born ' + r.birthDate + ' · as of ' + r.asOfDate,
        main: { label: 'Age', value: r.years + ' years', note: agePhrase(r) + ' · ' + fmtNum(r.totalDays) + ' days' },
        items: [
          { label: 'Next birthday', value: r.nextBirthdayLong },
          { label: 'Countdown', value: r.isBirthdayToday ? 'Today' : 'D-' + r.daysUntilBirthday, emphasis: true },
          { label: 'Zodiac', value: r.chineseZodiac + ' · ' + r.westernZodiac },
          { label: 'Born on', value: r.bornWeekday }
        ],
        locale: 'en',
        brand: 'MoaTool',
        theme: 'life',
        badge: 'Everyday',
        url: siteBase() + '/en/age-calculator/',
        footnote: 'Calendar-date calculation · estimate only'
      };
    };
    box.innerHTML = html;
  }

  function siteBase() {
    var cfg = global.SITE_CONFIG || {};
    return String(cfg.siteUrl || 'https://phj1212ky.github.io').replace(/\/+$/, '');
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  // Filled only by the "example" button. The initial state and Reset leave the birth date blank (results 0).
  var DEFAULTS = { birthDate: '1997-12-12', asOfDate: '' };

  var ZERO = {
    label: 'Age',
    value: '0 years',
    hint: 'Enter your birth date to calculate your age.',
    stats: [['Age (years · months · days)', '0 years, 0 months, 0 days'], ['Countdown to next birthday', '0 days'], ['Total days lived', '0 days'], ['Weeks', '0 weeks 0 days']]
  };

  function initDom() {
    var form = document.getElementById('age-form');
    if (!form) return;

    var birthEl = document.getElementById('age-birth');
    var asOfEl = document.getElementById('age-asof');

    function readInputs() {
      var asOf = asOfEl && asOfEl.value ? asOfEl.value : todayISO();
      return { birthDate: birthEl ? birthEl.value : '', asOfDate: asOf };
    }

    function applyDefaults() {
      if (birthEl) birthEl.value = DEFAULTS.birthDate;
      if (asOfEl) asOfEl.value = DEFAULTS.asOfDate;
    }

    var lastResult = null;
    function calculate() {
      if (String(birthEl ? birthEl.value : '').trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('age-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(); });

    var resetBtn = document.getElementById('age-reset');
    var exampleBtn = document.getElementById('age-example');
    var copyBtn = document.getElementById('age-copy');

    if (resetBtn) resetBtn.addEventListener('click', function () { form.reset(); calculate(); });
    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        if (birthEl) birthEl.value = '1990-06-15';
        if (asOfEl) asOfEl.value = todayISO();
        calculate();
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = summaryText(lastResult);
        var label = 'Copy result';
        function done(ok) {
          copyBtn.textContent = ok ? 'Copied' : 'Copy failed';
          setTimeout(function () { copyBtn.textContent = label; }, 1500);
        }
        if (!text) { done(false); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else { done(false); }
      });
    }

    calculate();
  }

  global.MoaEnAge = {
    DEFAULTS: DEFAULTS,
    parseISO: parseISO,
    serial: serial,
    compute: compute,
    agePhrase: agePhrase,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
