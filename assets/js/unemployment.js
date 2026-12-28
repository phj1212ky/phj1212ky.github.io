/*
 * 실업급여(구직급여) 계산기 (unemployment.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 2026년 1월 1일 이후 이직자 기준 (고용보험법 제45조·제46조·제50조, 시행령 제68조)
 *      최저임금 10,320원(시간급) × 8시간 × 80% = 1일 하한액 66,048원
 *      기초일액 상한 113,500원 × 60% = 1일 상한액 68,100원
 *  - 1일 평균임금(기초일액) = 이직 전 3개월 임금총액 ÷ 그 기간 총일수.
 *    이 계산기는 월평균 세전 급여를 받아 3개월(91.25일 = 365÷4) 기준으로 환산합니다.
 *      = 월평균 급여 × 3 ÷ 91.25 (= 월평균 급여 × 12 ÷ 365)
 *  - 구직급여일액 = 기초일액 × 60% (원 미만 버림), 66,048원 ~ 68,100원 범위로 보정
 *  - 소정급여일수 = 이직일 당시 만 나이(50세 이상/미만)와 고용보험 가입기간에 따른 120~270일
 *  - 예상 총 수령액 = 1일 구직급여액 × 소정급여일수
 */
(function (global) {
  'use strict';

  var YEAR = 2026;
  var MIN_WAGE_HOURLY = 10320;             // 2026년 최저임금(시간급)
  var STANDARD_HOURS = 8;                  // 1일 소정근로시간 8시간 기준
  var FLOOR_RATE = 0.8;                    // 최저임금의 80%
  var BASE_DAILY_CAP = 113500;             // 기초일액 상한 (시행령 제68조, 2026.1.1 이후 이직)
  var RATE = 0.6;                          // 기초일액의 60%
  var DAILY_FLOOR = Math.round(MIN_WAGE_HOURLY * STANDARD_HOURS * FLOOR_RATE); // 66,048원
  var DAILY_CAP = Math.round(BASE_DAILY_CAP * RATE);                           // 68,100원
  var AVG_DAYS_3M = 91.25;                 // 365 ÷ 4 (3개월 평균 일수)

  var INSURED_PERIODS = [
    { id: 'under1', name: '1년 미만', from: 0, to: 1 },
    { id: '1to3', name: '1년 이상 3년 미만', from: 1, to: 3 },
    { id: '3to5', name: '3년 이상 5년 미만', from: 3, to: 5 },
    { id: '5to10', name: '5년 이상 10년 미만', from: 5, to: 10 },
    { id: 'over10', name: '10년 이상', from: 10, to: Infinity }
  ];

  // 고용보험법 별표 1 (2019.10.1 이후 이직자) — [50세 미만, 50세 이상·장애인]
  var DURATION_TABLE = [
    { id: 'under1', under50: 120, over50: 120 },
    { id: '1to3', under50: 150, over50: 180 },
    { id: '3to5', under50: 180, over50: 210 },
    { id: '5to10', under50: 210, over50: 240 },
    { id: 'over10', under50: 240, over50: 270 }
  ];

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

  function durationFor(insuredId, over50) {
    var row = findBy(DURATION_TABLE, insuredId);
    if (!row) return 0;
    return over50 ? row.over50 : row.under50;
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    var age = toNumber(input.age);
    if (!isFinite(age) || Math.floor(age) !== age || age < 15 || age > 100) {
      return { error: '만 나이를 15~100세 사이의 정수로 입력하세요.' };
    }
    var over50 = age >= 50;

    var insured = findBy(INSURED_PERIODS, input.insured);
    if (!insured) return { error: '고용보험 가입기간을 선택하세요.' };

    var monthly = toNumber(input.monthlyPay);
    if (!isFinite(monthly) || monthly <= 0) return { error: '퇴직 전 3개월 월평균 세전 급여를 1원 이상의 숫자로 입력하세요.' };
    if (monthly > 1e11) return { error: '월평균 급여가 너무 큽니다.' };

    // 기초일액 = 이직 전 3개월 임금총액 ÷ 3개월 총일수 (월평균 × 3 ÷ 91.25 = 월평균 × 12 ÷ 365)
    var dailyAvgRaw = monthly * 3 / AVG_DAYS_3M;
    var baseCapped = dailyAvgRaw > BASE_DAILY_CAP;
    var baseDaily = Math.min(dailyAvgRaw, BASE_DAILY_CAP);
    var sixtyRaw = baseDaily * RATE;
    var sixtyFloored = Math.floor(sixtyRaw + 1e-7);

    var capApplied = dailyAvgRaw >= BASE_DAILY_CAP;
    var floorApplied = !capApplied && sixtyFloored < DAILY_FLOOR;
    var daily = capApplied ? DAILY_CAP : (floorApplied ? DAILY_FLOOR : sixtyFloored);

    var duration = durationFor(insured.id, over50);
    var total = daily * duration;
    var monthly30 = daily * 30;
    var months = duration / 30;

    var ruleLabel;
    if (capApplied) ruleLabel = '상한액 적용';
    else if (floorApplied) ruleLabel = '하한액 적용';
    else ruleLabel = '평균임금의 60% 적용';

    return {
      year: YEAR,
      age: age,
      over50: over50,
      insured: insured.id,
      insuredName: insured.name,
      monthlyPay: monthly,
      dailyAvgRaw: dailyAvgRaw,
      baseCapped: baseCapped,
      baseDaily: baseDaily,
      sixtyFloored: sixtyFloored,
      capApplied: capApplied,
      floorApplied: floorApplied,
      daily: daily,
      duration: duration,
      months: months,
      total: total,
      monthly30: monthly30,
      ruleLabel: ruleLabel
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

  function summaryText(r) {
    if (!r || r.error) return '';
    return '2026년 기준 실업급여(구직급여) · 1일 ' + fmtWon(r.daily) + ' (' + r.ruleLabel + ') × ' + r.duration +
      '일 = 예상 총 수령액 ' + fmtWon(r.total) + ' · 만 ' + r.age + '세(' + (r.over50 ? '50세 이상' : '50세 미만') +
      ') · 고용보험 ' + r.insuredName;
  }

  function render(r) {
    var box = document.getElementById('unemp-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeClass = r.capApplied ? 'taxed' : (r.floorApplied ? 'free' : 'free');
    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(r.ruleLabel) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">1일 구직급여액 (2026년 기준)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.daily) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">만 ' + r.age + '세(' + (r.over50 ? '50세 이상' : '50세 미만') + ') · 고용보험 ' + escapeHtml(r.insuredName) +
      ' · 소정급여일수 <strong>' + r.duration + '일</strong> → 예상 총 수령액 <strong>' + fmtWon(r.total) + '</strong> (' +
      escapeHtml(r.ruleLabel) + ')</p>';

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">1일 구직급여액</div><div class="stat-value" id="out-daily">' + fmtWon(r.daily) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">소정급여일수</div><div class="stat-value" id="out-duration">' + r.duration + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">예상 총 수령액</div><div class="stat-value pos" id="out-total">' + fmtWon(r.total) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">30일 환산</div><div class="stat-value" id="out-monthly">' + fmtWon(r.monthly30) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>1일 평균임금(기초일액)</strong> = 월평균 ' + fmtWon(r.monthlyPay) + ' × 3개월 ÷ 91.25일 = ' + fmtWon(r.dailyAvgRaw) +
      (r.baseCapped ? ' → 상한 ' + fmtWon(BASE_DAILY_CAP) + ' 적용' : '') + '<br>' +
      '<strong>구직급여일액</strong> = 기초일액 ' + fmtWon(r.baseDaily) + ' × 60% = ' + fmtWon(r.sixtyFloored) +
      (r.capApplied ? ' → 2026년 상한액 <strong>' + fmtWon(DAILY_CAP) + '</strong> 적용' : (r.floorApplied ? ' → 2026년 하한액 <strong>' + fmtWon(DAILY_FLOOR) + '</strong> 적용' : ' (상·하한 범위 내)')) + '<br>' +
      '<strong>예상 총 수령액</strong> = ' + fmtWon(r.daily) + ' × ' + r.duration + '일 = <strong>' + fmtWon(r.total) + '</strong></div>';

    html += '<div class="table-wrap"><table class="data" id="out-table"><tbody>';
    html += '<tr><th scope="row">이직 당시 만 나이</th><td>만 ' + r.age + '세 (' + (r.over50 ? '50세 이상' : '50세 미만') + ')</td></tr>';
    html += '<tr><th scope="row">고용보험 가입기간(피보험기간)</th><td>' + escapeHtml(r.insuredName) + '</td></tr>';
    html += '<tr><th scope="row">퇴직 전 3개월 월평균 세전 급여</th><td>' + fmtWon(r.monthlyPay) + '</td></tr>';
    html += '<tr><th scope="row">1일 평균임금 (기초일액)</th><td>' + fmtWon(r.dailyAvgRaw) + (r.baseCapped ? ' → 상한 ' + fmtWon(BASE_DAILY_CAP) : '') + '</td></tr>';
    html += '<tr><th scope="row">평균임금의 60%</th><td>' + fmtWon(r.sixtyFloored) + '</td></tr>';
    html += '<tr><th scope="row">2026년 1일 하한액 (8시간)</th><td>' + fmtWon(DAILY_FLOOR) + '</td></tr>';
    html += '<tr><th scope="row">2026년 1일 상한액</th><td>' + fmtWon(DAILY_CAP) + '</td></tr>';
    html += '<tr class="total"><th scope="row">1일 구직급여액</th><td>' + fmtWon(r.daily) + ' (' + escapeHtml(r.ruleLabel) + ')</td></tr>';
    html += '<tr><th scope="row">소정급여일수</th><td>' + r.duration + '일 (약 ' + (Math.round(r.months * 10) / 10) + '개월)</td></tr>';
    html += '<tr class="total"><th scope="row">예상 총 수령액</th><td>' + fmtWon(r.total) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 2026년 1월 1일 이후 이직자(1일 소정근로시간 8시간) 기준의 참고용 추정치입니다. 실제 수급자격은 이직 사유(비자발적 퇴사·자진퇴사 예외), 피보험단위기간 180일 충족 여부, 이직확인서의 임금 내역을 관할 고용센터가 심사해 정합니다.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'unemployment-calculator',
        title: '실업급여(구직급여) 계산기',
        subtitle: '만 ' + r.age + '세 · 고용보험 ' + r.insuredName + ' · 월평균 ' + fmtWon(r.monthlyPay),
        main: { label: '1일 구직급여', value: fmtWon(r.daily), note: '예상 총 수령액 ' + fmtWon(r.total) },
        items: [
          { label: '소정급여일수', value: r.duration + '일' },
          { label: '1일 상한/하한 적용', value: r.ruleLabel },
          { label: '30일 환산', value: fmtWon(r.monthly30) },
          { label: '예상 총 수령액', value: fmtWon(r.total), emphasis: true }
        ],
        footnote: '2026년 기준 참고용 추정치 · 실제 수급자격은 고용센터 심사로 결정됩니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  var DEFAULTS = {
    age: '34',
    insured: '3to5',
    monthlyPay: '3400000'
  };

  function initDom() {
    var form = document.getElementById('unemp-form');
    if (!form) return;

    var ageInput = document.getElementById('unemp-age');
    var insuredSel = document.getElementById('unemp-insured');
    var payInput = document.getElementById('unemp-pay');
    var resetBtn = document.getElementById('unemp-reset');
    var exampleBtn = document.getElementById('unemp-example');
    var copyBtn = document.getElementById('unemp-copy');

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      return {
        age: ageInput ? ageInput.value : '',
        insured: insuredSel ? insuredSel.value : '',
        monthlyPay: payInput ? payInput.value : ''
      };
    }

    var lastResult = null;

    function calculate() {
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('unemp-age', DEFAULTS.age);
      setField('unemp-insured', DEFAULTS.insured);
      setField('unemp-pay', DEFAULTS.monthlyPay);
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

  global.MoaUnemployment = {
    YEAR: YEAR,
    MIN_WAGE_HOURLY: MIN_WAGE_HOURLY,
    BASE_DAILY_CAP: BASE_DAILY_CAP,
    DAILY_FLOOR: DAILY_FLOOR,
    DAILY_CAP: DAILY_CAP,
    RATE: RATE,
    AVG_DAYS_3M: AVG_DAYS_3M,
    INSURED_PERIODS: INSURED_PERIODS,
    DURATION_TABLE: DURATION_TABLE,
    DEFAULTS: DEFAULTS,
    compute: compute,
    durationFor: durationFor,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
