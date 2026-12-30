/*
 * 실업급여(구직급여) 계산기 (unemployment.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 2026년 1월 1일 이후 이직자 기준 (고용보험법 제45조·제46조·제50조, 시행령 제68조)
 *      최저임금 10,320원(시간급) × 8시간 × 80% = 1일 하한액 66,048원
 *      기초일액 상한 113,500원 × 60% = 1일 상한액 68,100원
 *  - 2027년 1월 1일 이후 이직자
 *      하한액 = 최저임금 10,700원 × 8시간 × 80% = 68,480원 (현행 상한 68,100원보다 큼)
 *      상한액 = 시행령 제68조 개정안(최저임금 × 8시간 × 137.4% × 60% = 70,568.64원 → 70,568원)이
 *               2026-12-29 국무회의에서 의결됐고 12-30 현재 공포 전. 원 미만 버림도 가정.
 *               공포 확인 후 RULES['2027'].capConfirmed 를 true 로 바꿀 것.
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
  // 이직일이 속한 해의 기준
  var RULES = {
    '2026': { year: 2026, minWage: MIN_WAGE_HOURLY, baseCap: BASE_DAILY_CAP, floor: DAILY_FLOOR, cap: DAILY_CAP, capConfirmed: true },
    '2027': {
      year: 2027,
      minWage: 10700,
      baseCap: 117614.4,                   // 10,700 × 8 × 137.4% (개정안)
      floor: Math.round(10700 * STANDARD_HOURS * FLOOR_RATE), // 68,480원
      cap: Math.floor(117614.4 * RATE + 1e-7),                // 70,568원 (시행령 개정안, 2026-12-29 국무회의 의결·공포 전)
      capConfirmed: false
    }
  };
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

  /** 한국시간(UTC+9) 기준 연도 — 기기 시간대와 무관하게 계산 */
  function kstYear(ms) {
    var t = (ms === undefined || ms === null) ? Date.now() : ms;
    return new Date(t + 9 * 60 * 60 * 1000).getUTCFullYear();
  }

  function defaultYear(ms) {
    return kstYear(ms) >= 2027 ? '2027' : '2026';
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    // 적용 연도를 넘기지 않으면 종전과 같은 2026년 기준 (기존 호출 호환)
    var rule = RULES[String(input.year)] || RULES['2026'];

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
    var baseCapped = dailyAvgRaw > rule.baseCap;
    var baseDaily = Math.min(dailyAvgRaw, rule.baseCap);
    var sixtyRaw = baseDaily * RATE;
    var sixtyFloored = Math.floor(sixtyRaw + 1e-7);

    var capApplied = dailyAvgRaw >= rule.baseCap;
    var floorApplied = !capApplied && sixtyFloored < rule.floor;
    var daily = capApplied ? rule.cap : (floorApplied ? rule.floor : sixtyFloored);

    // 상한이 미확정인 해에 하한액을 넘는 금액은 개정안을 전제로 한 값
    var provisional = !rule.capConfirmed && daily > rule.floor;

    var duration = durationFor(insured.id, over50);
    var total = daily * duration;
    var monthly30 = daily * 30;
    var months = duration / 30;

    var ruleLabel;
    if (capApplied) ruleLabel = provisional ? '상한액 적용(시행령 공포 전)' : '상한액 적용';
    else if (floorApplied) ruleLabel = '하한액 적용';
    else ruleLabel = provisional ? '평균임금의 60%(상한 시행령 공포 전)' : '평균임금의 60% 적용';

    return {
      year: rule.year,
      dailyFloor: rule.floor,
      dailyCap: rule.cap,
      baseCap: rule.baseCap,
      capConfirmed: rule.capConfirmed,
      provisional: provisional,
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
    return r.year + '년 기준 실업급여(구직급여) · 1일 ' + fmtWon(r.daily) + ' (' + r.ruleLabel + ') × ' + r.duration +
      '일 = 예상 총 수령액 ' + fmtWon(r.total) + ' · 만 ' + r.age + '세(' + (r.over50 ? '50세 이상' : '50세 미만') +
      ') · 고용보험 ' + r.insuredName + (r.provisional ? ' · 2027년 상한액은 시행령 개정안 기준(공포 전)' : '');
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
    html += '  <span class="result-label" id="out-main-label">1일 구직급여액 (' + r.year + '년 기준' + (r.provisional ? ' · 상한 시행령 공포 전' : '') + ')</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.daily) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">만 ' + r.age + '세(' + (r.over50 ? '50세 이상' : '50세 미만') + ') · 고용보험 ' + escapeHtml(r.insuredName) +
      ' · 소정급여일수 <strong>' + r.duration + '일</strong> → 예상 총 수령액 <strong>' + fmtWon(r.total) + '</strong> (' +
      escapeHtml(r.ruleLabel) + ')</p>';

    if (r.provisional) {
      html += '<div class="note-box warn" id="out-provisional"><strong>2027년 상한액은 1일 ' + fmtWon(r.dailyCap) + '으로 개정될 예정입니다.</strong> 상한액을 하한액의 103%에 연동하는 고용보험법 시행령 개정안이 2026년 12월 29일 국무회의에서 의결됐고, 12월 30일 현재 공포 전입니다. 시행령이 공포되지 않은 상태의 현행 상한액은 1일 68,100원으로 하한액 68,480원보다 낮아, 하한액이 적용되면 1일 ' + fmtWon(r.dailyFloor) + '(총 ' + fmtWon(r.dailyFloor * r.duration) + ')입니다. 개정 시행령이 2027년 1월 1일 시행되면 이 결과(1일 상한 ' + fmtWon(r.dailyCap) + ' 적용)가 됩니다. 고용24 모의계산으로 공포 여부를 확인하세요.</div>';
    }

    html += '<div class="stat-grid">';
    html += '  <div class="stat"><div class="stat-label">1일 구직급여액</div><div class="stat-value" id="out-daily">' + fmtWon(r.daily) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">소정급여일수</div><div class="stat-value" id="out-duration">' + r.duration + '일</div></div>';
    html += '  <div class="stat"><div class="stat-label">예상 총 수령액</div><div class="stat-value pos" id="out-total">' + fmtWon(r.total) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">30일 환산</div><div class="stat-value" id="out-monthly">' + fmtWon(r.monthly30) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>1일 평균임금(기초일액)</strong> = 월평균 ' + fmtWon(r.monthlyPay) + ' × 3개월 ÷ 91.25일 = ' + fmtWon(r.dailyAvgRaw) +
      (r.baseCapped ? ' → ' + (r.capConfirmed ? '' : '예정 ') + '상한 ' + fmtWon(r.baseCap) + ' 적용' : '') + '<br>' +
      '<strong>구직급여일액</strong> = 기초일액 ' + fmtWon(r.baseDaily) + ' × 60% = ' + fmtWon(r.sixtyFloored) +
      (r.capApplied ? ' → ' + r.year + '년 ' + (r.capConfirmed ? '' : '예정 ') + '상한액 <strong>' + fmtWon(r.dailyCap) + '</strong> 적용' : (r.floorApplied ? ' → ' + r.year + '년 하한액 <strong>' + fmtWon(r.dailyFloor) + '</strong> 적용' : ' (상·하한 범위 내)')) + '<br>' +
      '<strong>예상 총 수령액</strong> = ' + fmtWon(r.daily) + ' × ' + r.duration + '일 = <strong>' + fmtWon(r.total) + '</strong></div>';

    html += '<div class="table-wrap"><table class="data" id="out-table"><tbody>';
    html += '<tr><th scope="row">이직 당시 만 나이</th><td>만 ' + r.age + '세 (' + (r.over50 ? '50세 이상' : '50세 미만') + ')</td></tr>';
    html += '<tr><th scope="row">고용보험 가입기간(피보험기간)</th><td>' + escapeHtml(r.insuredName) + '</td></tr>';
    html += '<tr><th scope="row">퇴직 전 3개월 월평균 세전 급여</th><td>' + fmtWon(r.monthlyPay) + '</td></tr>';
    html += '<tr><th scope="row">1일 평균임금 (기초일액)</th><td>' + fmtWon(r.dailyAvgRaw) + (r.baseCapped ? ' → ' + (r.capConfirmed ? '' : '예정 ') + '상한 ' + fmtWon(r.baseCap) : '') + '</td></tr>';
    html += '<tr><th scope="row">평균임금의 60%</th><td>' + fmtWon(r.sixtyFloored) + '</td></tr>';
    html += '<tr><th scope="row">' + r.year + '년 1일 하한액 (8시간)</th><td>' + fmtWon(r.dailyFloor) + '</td></tr>';
    html += '<tr><th scope="row">' + r.year + '년 1일 상한액</th><td>' + fmtWon(r.dailyCap) + (r.capConfirmed ? '' : ' (시행령 개정안·공포 전)') + '</td></tr>';
    html += '<tr class="total"><th scope="row">1일 구직급여액</th><td>' + fmtWon(r.daily) + ' (' + escapeHtml(r.ruleLabel) + ')</td></tr>';
    html += '<tr><th scope="row">소정급여일수</th><td>' + r.duration + '일 (약 ' + (Math.round(r.months * 10) / 10) + '개월)</td></tr>';
    html += '<tr class="total"><th scope="row">예상 총 수령액</th><td>' + fmtWon(r.total) + '</td></tr>';
    html += '</tbody></table></div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. ' + (r.year === 2027 ? '2027년 1월 1일 이후' : '2026년') + ' 이직자(1일 소정근로시간 8시간) 기준의 참고용 추정치입니다. 실제 수급자격은 이직 사유(비자발적 퇴사·자진퇴사 예외), 피보험단위기간 180일 충족 여부, 이직확인서의 임금 내역을 관할 고용센터가 심사해 정합니다.</div>';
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
        footnote: r.year + '년 기준 참고용 추정치' + (r.provisional ? '(상한 시행령 공포 전)' : '') + ' · 실제 수급자격은 고용센터 심사로 결정됩니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    age: '34',
    insured: '3to5',
    monthlyPay: '3400000'
  };

  var ZERO = {
    label: '1일 구직급여액',
    value: '0원',
    hint: '만 나이와 퇴직 전 월평균 급여를 입력하면 예상 실업급여(구직급여)를 계산합니다.',
    stats: [['1일 구직급여액', '0원'], ['소정급여일수', '0일'], ['예상 총 수령액', '0원']]
  };

  /** 적용 연도 항목이 생기기 전에 공유된 링크는 당시와 같은 2026년 결과를 보여 줌 */
  function isLegacyLink(search) {
    return /[?&]unemp-(age|insured|pay)=/.test(search || '') && !/[?&]unemp-year=/.test(search || '');
  }

  function initDom() {
    var form = document.getElementById('unemp-form');
    if (!form) return;

    var yearSel = document.getElementById('unemp-year');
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
        year: (yearSel && yearSel.value) || defaultYear(),
        age: ageInput ? ageInput.value : '',
        insured: insuredSel ? insuredSel.value : '',
        monthlyPay: payInput ? payInput.value : ''
      };
    }

    var lastResult = null;

    function calculate() {
      var ageRaw = ageInput ? ageInput.value : '';
      var payRaw = payInput ? payInput.value : '';
      if (String(ageRaw).trim() === '' || String(payRaw).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('unemp-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('unemp-year', defaultYear());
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
        form.reset();
        setField('unemp-year', defaultYear());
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

    setField('unemp-year', isLegacyLink(window.location && window.location.search) ? '2026' : defaultYear());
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
    RULES: RULES,
    defaultYear: defaultYear,
    isLegacyLink: isLegacyLink,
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
