/*
 * BMI·기초대사량(BMR)·일일 권장 칼로리 계산기 (bmi.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - BMI = 몸무게(kg) ÷ (키(m) × 키(m))
 *  - 아시아-태평양 기준(WHO 서태평양 지부, 대한비만학회 2021):
 *      <18.5 저체중 / 18.5~23 정상 / 23~25 과체중(위험체중)
 *      / 25~30 비만 1단계 / 30~35 비만 2단계 / 35 이상 비만 3단계
 *  - 기초대사량 BMR (Mifflin-St Jeor):
 *      남성 = 10 × 몸무게 + 6.25 × 키 − 5 × 나이 + 5
 *      여성 = 10 × 몸무게 + 6.25 × 키 − 5 × 나이 − 161
 *  - 활동량 계수(5단계): 1.2 / 1.375 / 1.55 / 1.725 / 1.9
 *  - 일일 총 소비 열량 TDEE = BMR × 활동량 계수
 *  - 목표 칼로리: 유지 = TDEE / 감량 = TDEE − 500 / 증량 = TDEE + 500
 *      (감량은 남성 1,500 kcal·여성 1,200 kcal 아래로 내려가지 않음)
 *  - 권장 매크로: 단백질 = 몸무게 × 1.5 g, 지방 = 목표 칼로리 × 25% ÷ 9,
 *      탄수화물 = (목표 칼로리 − 단백질·지방 칼로리) ÷ 4
 */
(function (global) {
  'use strict';

  var ACTIVITY = [
    { id: 'sedentary', name: '거의 없음 (좌식 생활·운동 안 함)', shortName: '거의 없음', factor: 1.2 },
    { id: 'light', name: '가벼운 운동 (주 1~3회)', shortName: '가벼운 운동', factor: 1.375 },
    { id: 'moderate', name: '보통 활동 (주 3~5회)', shortName: '보통 활동', factor: 1.55 },
    { id: 'active', name: '활발한 운동 (주 6~7회)', shortName: '활발한 운동', factor: 1.725 },
    { id: 'very-active', name: '매우 활발 (고강도 운동·육체노동)', shortName: '매우 활발', factor: 1.9 }
  ];

  var PROTEIN_PER_KG = 1.5;      // g/kg
  var FAT_CALORIE_RATIO = 0.25;  // 목표 칼로리의 25%
  var LOSE_DEFICIT = 500;        // kcal
  var GAIN_SURPLUS = 500;        // kcal
  var MIN_CALORIES = { male: 1500, female: 1200 };

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function findActivity(id) {
    for (var i = 0; i < ACTIVITY.length; i++) {
      if (ACTIVITY[i].id === id) return ACTIVITY[i];
    }
    return null;
  }

  /** 아시아-태평양 기준 BMI 판정 */
  function bmiBand(bmi) {
    if (bmi < 18.5) return { id: 'under', label: '저체중', note: '아시아-태평양 기준 18.5 미만' };
    if (bmi < 23) return { id: 'normal', label: '정상', note: '아시아-태평양 기준 18.5~23 미만' };
    if (bmi < 25) return { id: 'over', label: '과체중 (위험체중)', note: '아시아-태평양 기준 23~25 미만' };
    if (bmi < 30) return { id: 'obese1', label: '비만 1단계', note: '아시아-태평양 기준 25 이상 · 대한비만학회 1단계' };
    if (bmi < 35) return { id: 'obese2', label: '비만 2단계', note: '대한비만학회 2021 기준 30~35 미만' };
    return { id: 'obese3', label: '비만 3단계', note: '대한비만학회 2021 기준 35 이상' };
  }

  /** Mifflin-St Jeor 기초대사량 */
  function bmrMifflin(gender, weightKg, heightCm, age) {
    var base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return gender === 'female' ? base - 161 : base + 5;
  }

  /** 매크로 그램 (단백질·지방·탄수) */
  function macrosFor(kcal, weightKg) {
    var protein = Math.round(weightKg * PROTEIN_PER_KG);
    var fat = Math.round(kcal * FAT_CALORIE_RATIO / 9);
    var carb = Math.round((kcal - protein * 4 - fat * 9) / 4);
    if (carb < 0) carb = 0;
    return { kcal: kcal, protein: protein, carb: carb, fat: fat };
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var gender = input.gender === 'female' ? 'female' : (input.gender === 'male' ? 'male' : null);
    if (!gender) return { error: '성별을 선택하세요.' };
    var age = toNumber(input.age);
    var height = toNumber(input.heightCm);
    var weight = toNumber(input.weightKg);
    if (!isFinite(age) || age < 10 || age > 120) return { error: '나이는 10~120세 사이로 입력하세요.' };
    if (!isFinite(height) || height < 100 || height > 250) return { error: '키는 100~250cm 사이로 입력하세요.' };
    if (!isFinite(weight) || weight < 20 || weight > 300) return { error: '몸무게는 20~300kg 사이로 입력하세요.' };
    var activity = findActivity(input.activityId || 'moderate');
    if (!activity) return { error: '활동량을 선택하세요.' };

    var m = height / 100;
    var m2 = m * m;
    var bmi = weight / m2;
    var band = bmiBand(bmi);

    var healthyMin = round1(18.5 * m2);
    var healthyMax = round1(22.9 * m2);
    var weightToHealthy = 0;
    if (weight < 18.5 * m2) weightToHealthy = round1(18.5 * m2 - weight);
    else if (weight > 22.9 * m2) weightToHealthy = round1(weight - 22.9 * m2);

    var bmr = bmrMifflin(gender, weight, height, age);
    var tdee = bmr * activity.factor;
    var maintain = Math.round(tdee);
    var floor = MIN_CALORIES[gender];
    var lose = Math.max(floor, maintain - LOSE_DEFICIT);
    var gain = maintain + GAIN_SURPLUS;

    return {
      gender: gender,
      age: age,
      heightCm: height,
      weightKg: weight,
      activityId: activity.id,
      activityName: activity.name,
      activityFactor: activity.factor,
      bmi: bmi,
      band: band,
      healthyMin: healthyMin,
      healthyMax: healthyMax,
      weightToHealthy: weightToHealthy,
      bmr: bmr,
      tdee: tdee,
      maintain: maintain,
      lose: lose,
      gain: gain,
      macros: {
        maintain: macrosFor(maintain, weight),
        lose: macrosFor(lose, weight),
        gain: macrosFor(gain, weight)
      }
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 1 });
  }

  function fmtKcal(n) {
    return Math.round(n).toLocaleString('ko-KR') + ' kcal';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    return 'BMI ' + r.bmi.toFixed(1) + ' (' + r.band.label + ') · 기초대사량 ' + Math.round(r.bmr) + ' kcal · 일일 유지 ' +
      r.maintain + ' kcal · 감량 ' + r.lose + ' kcal · 증량 ' + r.gain + ' kcal · 단백질 ' + r.macros.maintain.protein +
      'g / 탄수 ' + r.macros.maintain.carb + 'g / 지방 ' + r.macros.maintain.fat + 'g (유지 기준)';
  }

  function macroRow(label, m, idPrefix) {
    return '<tr><th scope="row">' + label + '<span class="sub">' + fmtKcal(m.kcal) + '</span></th>' +
      '<td id="' + idPrefix + '-protein">' + m.protein + ' g</td>' +
      '<td id="' + idPrefix + '-carb">' + m.carb + ' g</td>' +
      '<td id="' + idPrefix + '-fat">' + m.fat + ' g</td></tr>';
  }

  function render(r) {
    var box = document.getElementById('bmi-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var tone = (r.band.id === 'normal') ? 'free' : (r.band.id === 'under' ? 'taxed' : 'taxed');
    var html = '';
    html += '<div class="result-badge ' + tone + '" id="result-badge">' + escapeHtml(r.band.label) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">BMI (아시아-태평양 기준)</span>';
    html += '  <span class="result-value" id="out-main">' + r.bmi.toFixed(1) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">키 ' + fmtNum(r.heightCm) + 'cm · 몸무게 ' + fmtNum(r.weightKg) + 'kg · ' +
      escapeHtml(r.band.note) + ' · 정상 체중 범위 ' + fmtNum(r.healthyMin) + '~' + fmtNum(r.healthyMax) + ' kg' +
      (r.weightToHealthy > 0 ? ' (정상 범위까지 ' + (r.band.id === 'under' ? '+' : '−') + fmtNum(r.weightToHealthy) + ' kg)' : '') + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">BMI</div><div class="stat-value" id="out-bmi">' + r.bmi.toFixed(1) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">기초대사량 (BMR)</div><div class="stat-value" id="out-bmr">' + fmtKcal(r.bmr) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">일일 유지 칼로리 (TDEE)</div><div class="stat-value" id="out-tdee">' + fmtKcal(r.tdee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">감량 목표 (−500 kcal)</div><div class="stat-value" id="out-lose">' + fmtKcal(r.lose) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">유지 목표</div><div class="stat-value" id="out-maintain">' + fmtKcal(r.maintain) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">증량 목표 (+500 kcal)</div><div class="stat-value" id="out-gain">' + fmtKcal(r.gain) + '</div></div>';
    html += '</div>';

    html += '<h3 class="schedule-title">권장 단백질·탄수화물·지방 (g)</h3>';
    html += '<div class="table-scroll"><table class="data macro-table" id="out-macro-table"><thead><tr><th scope="col">목표</th><th scope="col">단백질</th><th scope="col">탄수화물</th><th scope="col">지방</th></tr></thead><tbody>';
    html += macroRow('유지', r.macros.maintain, 'out-macro-maintain');
    html += macroRow('감량', r.macros.lose, 'out-macro-lose');
    html += macroRow('증량', r.macros.gain, 'out-macro-gain');
    html += '</tbody></table></div>';

    var genderExpr = r.gender === 'female' ? '− 161' : '+ 5';
    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>BMI</strong> = 몸무게 ' + fmtNum(r.weightKg) + ' ÷ (' + (r.heightCm / 100).toFixed(2) + ' × ' + (r.heightCm / 100).toFixed(2) + ') = <strong>' + r.bmi.toFixed(1) + '</strong><br>' +
      '<strong>기초대사량</strong> = 10 × ' + fmtNum(r.weightKg) + ' + 6.25 × ' + fmtNum(r.heightCm) + ' − 5 × ' + fmtNum(r.age) + ' ' + genderExpr + ' = <strong>' + Math.round(r.bmr) + ' kcal</strong><br>' +
      '<strong>일일 유지 칼로리</strong> = 기초대사량 ' + Math.round(r.bmr) + ' × 활동량 계수 ' + r.activityFactor + ' (' + escapeHtml(r.activityName) + ') = <strong>' + r.maintain + ' kcal</strong><br>' +
      '<strong>감량</strong> = 유지 − 500 = ' + r.lose + ' kcal · <strong>증량</strong> = 유지 + 500 = ' + r.gain + ' kcal<br>' +
      '<strong>단백질</strong> = 몸무게 × 1.5 = ' + r.macros.maintain.protein + ' g · <strong>지방</strong> = 목표 칼로리 × 25% ÷ 9 · <strong>탄수화물</strong> = 나머지 ÷ 4</div>';

    html += '<div class="note-box" id="out-note">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. BMI는 근육량이 많은 사람을 과체중으로, 허리둘레가 큰 사람을 정상으로 볼 수 있어 허리둘레·체지방률과 함께 보는 것이 좋습니다.</div>';
    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'bmi-calorie-calculator',
        title: 'BMI·기초대사량·칼로리 계산기',
        subtitle: (r.gender === 'female' ? '여성' : '남성') + ' ' + fmtNum(r.age) + '세 · ' + fmtNum(r.heightCm) + 'cm · ' + fmtNum(r.weightKg) + 'kg · ' + r.activityName,
        main: { label: 'BMI', value: r.bmi.toFixed(1), note: r.band.label + ' · 정상 체중 ' + fmtNum(r.healthyMin) + '~' + fmtNum(r.healthyMax) + ' kg' },
        items: [
          { label: '정상 체중 범위', value: fmtNum(r.healthyMin) + '~' + fmtNum(r.healthyMax) + ' kg' },
          { label: '기초대사량 (BMR)', value: fmtKcal(r.bmr) },
          { label: '일일 유지 칼로리 (TDEE)', value: fmtKcal(r.tdee), emphasis: true },
          { label: '권장 단백질', value: r.macros.maintain.protein + ' g' }
        ],
        footnote: '참고용 추정치 · BMI는 아시아-태평양 기준'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('bmi-form');
    if (!form) return;

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = { gender: 'male', age: '30', heightCm: '170', weightKg: '65', activityId: 'moderate' };

    var ZERO = {
      label: 'BMI (아시아-태평양 기준)',
      value: '0.0',
      hint: '나이·키·몸무게를 입력하면 BMI와 기초대사량, 하루 권장 칼로리를 바로 계산합니다.',
      stats: [['BMI', '0.0'], ['기초대사량 (BMR)', '0 kcal'], ['일일 유지 칼로리 (TDEE)', '0 kcal'], ['감량 목표 (−500 kcal)', '0 kcal']]
    };

    function applyDefaults() {
      var g = form.querySelector('input[name="bmi-gender"][value="' + DEFAULTS.gender + '"]');
      if (g) g.checked = true;
      document.getElementById('bmi-age').value = DEFAULTS.age;
      document.getElementById('bmi-height').value = DEFAULTS.heightCm;
      document.getElementById('bmi-weight').value = DEFAULTS.weightKg;
      document.getElementById('bmi-activity').value = DEFAULTS.activityId;
    }

    function readInputs() {
      var checked = form.querySelector('input[name="bmi-gender"]:checked');
      return {
        gender: checked ? checked.value : null,
        age: document.getElementById('bmi-age').value,
        heightCm: document.getElementById('bmi-height').value,
        weightKg: document.getElementById('bmi-weight').value,
        activityId: document.getElementById('bmi-activity').value
      };
    }

    var lastResult = null;

    function calculate() {
      var blank = function (id) {
        var el = document.getElementById(id);
        return String(el ? el.value : '').trim() === '';
      };
      if (blank('bmi-age') || blank('bmi-height') || blank('bmi-weight')) {
        lastResult = null;
        MoaZero.show(document.getElementById('bmi-result'), ZERO);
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

    var exampleBtn = document.getElementById('bmi-example');
    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyDefaults();
        calculate();
      });
    }
    var resetBtn = document.getElementById('bmi-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        calculate();
      });
    }
    var copyBtn = document.getElementById('bmi-copy');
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

  global.MoaBmi = {
    ACTIVITY: ACTIVITY,
    bmiBand: bmiBand,
    bmrMifflin: bmrMifflin,
    macrosFor: macrosFor,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
