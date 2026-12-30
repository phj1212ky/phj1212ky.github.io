/*
 * BMI & Calorie Calculator (en-bmi.js) — MoaTool English
 *
 * Everything runs in the browser only; no inputs leave the page.
 *  - BMI = weight (kg) ÷ (height (m) × height (m))
 *  - WHO BMI categories:
 *      <18.5 underweight / 18.5–24.9 normal weight / 25.0–29.9 overweight
 *      / 30.0–34.9 obesity class I / 35.0–39.9 class II / 40.0+ class III
 *  - BMR (Mifflin-St Jeor):
 *      men   = 10 × weight + 6.25 × height − 5 × age + 5
 *      women = 10 × weight + 6.25 × height − 5 × age − 161
 *  - Activity factors: 1.2 / 1.375 / 1.55 / 1.725 / 1.9
 *  - TDEE = BMR × activity factor
 *  - Targets: maintain = TDEE / lose = TDEE − 500 / gain = TDEE + 500
 *      (lose target never drops below 1,500 kcal for men or 1,200 kcal for women)
 *  - Macros: protein = weight × 1.5 g, fat = 25% of calories ÷ 9, carbs = the rest ÷ 4
 */
(function (global) {
  'use strict';

  var ACTIVITY = [
    { id: 'sedentary', name: 'Sedentary — little or no exercise', shortName: 'Sedentary', factor: 1.2 },
    { id: 'light', name: 'Light — exercise 1–3 days a week', shortName: 'Light activity', factor: 1.375 },
    { id: 'moderate', name: 'Moderate — exercise 3–5 days a week', shortName: 'Moderate activity', factor: 1.55 },
    { id: 'active', name: 'Active — exercise 6–7 days a week', shortName: 'Very active', factor: 1.725 },
    { id: 'very-active', name: 'Very active — hard training or physical job', shortName: 'Extra active', factor: 1.9 }
  ];

  var PROTEIN_PER_KG = 1.5;      // g/kg
  var FAT_CALORIE_RATIO = 0.25;  // 25% of target calories
  var LOSE_DEFICIT = 500;        // kcal
  var GAIN_SURPLUS = 500;        // kcal
  var MIN_CALORIES = { male: 1500, female: 1200 };
  var LB_TO_KG = 0.45359237;
  var IN_TO_CM = 2.54;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/[,\s]/g, '').trim();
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

  /** WHO BMI classification */
  function bmiBand(bmi) {
    if (bmi < 18.5) return { id: 'under', label: 'Underweight', note: 'Below 18.5 (WHO)' };
    if (bmi < 25) return { id: 'normal', label: 'Normal weight', note: '18.5–24.9 (WHO)' };
    if (bmi < 30) return { id: 'over', label: 'Overweight', note: '25.0–29.9 (WHO)' };
    if (bmi < 35) return { id: 'obese1', label: 'Obesity class I', note: '30.0–34.9 (WHO)' };
    if (bmi < 40) return { id: 'obese2', label: 'Obesity class II', note: '35.0–39.9 (WHO)' };
    return { id: 'obese3', label: 'Obesity class III', note: '40.0 and above (WHO)' };
  }

  /** Mifflin-St Jeor BMR */
  function bmrMifflin(gender, weightKg, heightCm, age) {
    var base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return gender === 'female' ? base - 161 : base + 5;
  }

  /** Macros in grams (protein, carbs, fat) */
  function macrosFor(kcal, weightKg) {
    var protein = Math.round(weightKg * PROTEIN_PER_KG);
    var fat = Math.round(kcal * FAT_CALORIE_RATIO / 9);
    var carb = Math.round((kcal - protein * 4 - fat * 9) / 4);
    if (carb < 0) carb = 0;
    return { kcal: kcal, protein: protein, carb: carb, fat: fat };
  }

  /**
   * Unified compute (pure) — shared by the UI and tests.
   * input: { unit:'metric'|'imperial', gender, age, heightCm, weightKg,
   *          heightFt, heightIn, weightLb, activityId }
   */
  function compute(input) {
    input = input || {};
    var unit = input.unit === 'imperial' ? 'imperial' : 'metric';
    var gender = input.gender === 'female' ? 'female' : (input.gender === 'male' ? 'male' : null);
    if (!gender) return { error: 'Choose a sex.' };

    var heightCm, weightKg;
    if (unit === 'imperial') {
      var ft = toNumber(input.heightFt);
      var inch = input.heightIn === undefined || input.heightIn === null || input.heightIn === '' ? 0 : toNumber(input.heightIn);
      var lb = toNumber(input.weightLb);
      if (!isFinite(ft) || ft < 0 || !isFinite(inch) || inch < 0) return { error: 'Enter your height in feet and inches.' };
      if (!isFinite(lb)) return { error: 'Enter your weight in pounds.' };
      heightCm = (ft * 12 + inch) * IN_TO_CM;
      weightKg = lb * LB_TO_KG;
    } else {
      heightCm = toNumber(input.heightCm);
      weightKg = toNumber(input.weightKg);
    }

    var age = toNumber(input.age);
    if (!isFinite(age) || age < 10 || age > 120) return { error: 'Enter an age between 10 and 120.' };
    if (!isFinite(heightCm) || heightCm < 100 || heightCm > 250) return { error: 'Enter a height between 100 and 250 cm (3\u20325\u2033 and 8\u20322\u2033).' };
    if (!isFinite(weightKg) || weightKg < 20 || weightKg > 300) return { error: 'Enter a weight between 20 and 300 kg (44 and 661 lb).' };
    var activity = findActivity(input.activityId || 'moderate');
    if (!activity) return { error: 'Choose an activity level.' };

    var m = heightCm / 100;
    var m2 = m * m;
    var bmi = weightKg / m2;
    var band = bmiBand(bmi);

    var healthyMin = round1(18.5 * m2);
    var healthyMax = round1(24.9 * m2);
    var weightToHealthy = 0;
    if (weightKg < 18.5 * m2) weightToHealthy = round1(18.5 * m2 - weightKg);
    else if (weightKg > 24.9 * m2) weightToHealthy = round1(weightKg - 24.9 * m2);

    var bmr = bmrMifflin(gender, weightKg, heightCm, age);
    var tdee = bmr * activity.factor;
    var maintain = Math.round(tdee);
    var floor = MIN_CALORIES[gender];
    var lose = Math.max(floor, maintain - LOSE_DEFICIT);
    var gain = maintain + GAIN_SURPLUS;

    return {
      unit: unit,
      gender: gender,
      age: age,
      heightCm: heightCm,
      weightKg: weightKg,
      activityId: activity.id,
      activityName: activity.name,
      activityShort: activity.shortName,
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
        maintain: macrosFor(maintain, weightKg),
        lose: macrosFor(lose, weightKg),
        gain: macrosFor(gain, weightKg)
      }
    };
  }

  // ---------- display helpers ----------
  function fmtNum(n) {
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  function fmtKcal(n) {
    return Math.round(n).toLocaleString('en-US') + ' kcal';
  }

  function fmtMeasure(cm, kg, unit) {
    if (unit === 'imperial') {
      var totalIn = cm / IN_TO_CM;
      var ft = Math.floor(totalIn / 12);
      var inch = Math.round((totalIn - ft * 12) * 10) / 10;
      if (inch >= 12) { ft += 1; inch = 0; }
      return { height: ft + '\u2032 ' + fmtNum(inch) + '\u2033', weight: fmtNum(kg / LB_TO_KG) + ' lb' };
    }
    return { height: fmtNum(cm) + ' cm', weight: fmtNum(kg) + ' kg' };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function siteBase() {
    var cfg = global.SITE_CONFIG || {};
    var url = (typeof cfg.siteUrl === 'string' && cfg.siteUrl) ? cfg.siteUrl : 'https://phj1212ky.github.io';
    return url.replace(/\/+$/, '');
  }

  /** Plain-text summary (for the Copy result button) */
  function summaryText(r) {
    if (!r || r.error) return '';
    return 'BMI ' + r.bmi.toFixed(1) + ' (' + r.band.label + ') · BMR ' + Math.round(r.bmr) + ' kcal · maintain ' +
      r.maintain + ' kcal · lose ' + r.lose + ' kcal · gain ' + r.gain + ' kcal · protein ' + r.macros.maintain.protein +
      'g / carbs ' + r.macros.maintain.carb + 'g / fat ' + r.macros.maintain.fat + 'g (maintain)';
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
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check your input</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var tone = (r.band.id === 'normal') ? 'free' : 'taxed';
    var dim = fmtMeasure(r.heightCm, r.weightKg, r.unit);
    var healthyRange = fmtMeasure(r.heightCm, r.healthyMin, r.unit).weight.replace(/ lb$| kg$/, '');
    var healthyRangeMax = fmtMeasure(r.heightCm, r.healthyMax, r.unit).weight;
    var weightUnit = r.unit === 'imperial' ? ' lb' : ' kg';
    var toHealthyText = '';
    if (r.weightToHealthy > 0) {
      var diff = r.unit === 'imperial' ? fmtNum(r.weightToHealthy / LB_TO_KG) : fmtNum(r.weightToHealthy);
      toHealthyText = (r.band.id === 'under' ? ' · +' : ' · −') + diff + weightUnit + ' to reach the healthy range';
    }

    var html = '';
    html += '<div class="result-badge ' + tone + '" id="result-badge">' + escapeHtml(r.band.label) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">BMI (WHO scale)</span>';
    html += '  <span class="result-value" id="out-main">' + r.bmi.toFixed(1) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(dim.height) + ' · ' + escapeHtml(dim.weight) + ' · ' + escapeHtml(r.band.note) +
      ' · healthy weight ' + healthyRange + '–' + healthyRangeMax + toHealthyText + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">BMI</div><div class="stat-value" id="out-bmi">' + r.bmi.toFixed(1) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Basal metabolic rate (BMR)</div><div class="stat-value" id="out-bmr">' + fmtKcal(r.bmr) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Daily energy (TDEE)</div><div class="stat-value" id="out-tdee">' + fmtKcal(r.tdee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Lose weight (−500 kcal)</div><div class="stat-value" id="out-lose">' + fmtKcal(r.lose) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Maintain</div><div class="stat-value" id="out-maintain">' + fmtKcal(r.maintain) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">Gain weight (+500 kcal)</div><div class="stat-value" id="out-gain">' + fmtKcal(r.gain) + '</div></div>';
    html += '</div>';

    html += '<h3 class="schedule-title">Daily macros (g)</h3>';
    html += '<div class="table-scroll"><table class="data macro-table" id="out-macro-table"><thead><tr><th scope="col">Goal</th><th scope="col">Protein</th><th scope="col">Carbs</th><th scope="col">Fat</th></tr></thead><tbody>';
    html += macroRow('Maintain', r.macros.maintain, 'out-macro-maintain');
    html += macroRow('Lose', r.macros.lose, 'out-macro-lose');
    html += macroRow('Gain', r.macros.gain, 'out-macro-gain');
    html += '</tbody></table></div>';

    var genderExpr = r.gender === 'female' ? '− 161' : '+ 5';
    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>BMI</strong> = weight ' + fmtNum(r.weightKg) + ' ÷ (' + (r.heightCm / 100).toFixed(2) + ' × ' + (r.heightCm / 100).toFixed(2) + ') = <strong>' + r.bmi.toFixed(1) + '</strong><br>' +
      '<strong>BMR</strong> = 10 × ' + fmtNum(r.weightKg) + ' + 6.25 × ' + fmtNum(r.heightCm) + ' − 5 × ' + fmtNum(r.age) + ' ' + genderExpr + ' = <strong>' + Math.round(r.bmr) + ' kcal</strong><br>' +
      '<strong>TDEE</strong> = BMR ' + Math.round(r.bmr) + ' × activity factor ' + r.activityFactor + ' (' + escapeHtml(r.activityShort) + ') = <strong>' + r.maintain + ' kcal</strong><br>' +
      '<strong>Lose</strong> = maintain − 500 = ' + r.lose + ' kcal · <strong>Gain</strong> = maintain + 500 = ' + r.gain + ' kcal<br>' +
      '<strong>Protein</strong> = weight × 1.5 = ' + r.macros.maintain.protein + ' g · <strong>Fat</strong> = calories × 25% ÷ 9 · <strong>Carbs</strong> = the rest ÷ 4</div>';

    html += '<div class="note-box" id="out-note">Your inputs stay in this browser and are never sent to a server. BMI can classify very muscular people as overweight and misses body-fat patterns, so read it together with waist size and body composition.</div>';

    global.MOA_RESULT_DATA = function () {
      return {
        locale: 'en',
        brand: 'MoaTool',
        theme: 'life',
        badge: 'Health',
        toolId: 'en-bmi-calculator',
        title: 'BMI & Calorie Calculator',
        subtitle: (r.gender === 'female' ? 'Female' : 'Male') + ' · ' + fmtNum(r.age) + ' yrs · ' + dim.height + ' · ' + dim.weight + ' · ' + r.activityShort,
        main: { label: 'BMI (WHO scale)', value: r.bmi.toFixed(1), note: r.band.label + ' · healthy weight ' + healthyRange + '–' + healthyRangeMax },
        items: [
          { label: 'Healthy weight range', value: healthyRange + '–' + healthyRangeMax },
          { label: 'Basal metabolic rate (BMR)', value: fmtKcal(r.bmr) },
          { label: 'Daily energy (TDEE)', value: fmtKcal(r.tdee), emphasis: true },
          { label: 'Protein target', value: r.macros.maintain.protein + ' g' }
        ],
        url: siteBase() + '/en/bmi-calculator/',
        footnote: 'Estimate only · WHO BMI cut-offs'
      };
    };
    box.innerHTML = html;
  }

  // ---------- DOM wiring ----------
  function initDom() {
    var form = document.getElementById('bmi-form');
    if (!form) return;

    // Filled only by the "example" button. The initial state and Reset leave every field blank (results 0).
    var DEFAULTS = { unit: 'metric', gender: 'male', age: '30', heightCm: '175', weightKg: '75', heightFt: '5', heightIn: '9', weightLb: '165', activityId: 'moderate' };

    var ZERO = {
      label: 'BMI (WHO scale)',
      value: '0.0',
      hint: 'Enter your age, height, and weight to calculate BMI and daily calories.',
      stats: [['BMI', '0.0'], ['Basal metabolic rate (BMR)', '0 kcal'], ['Daily energy (TDEE)', '0 kcal'], ['Maintain', '0 kcal']]
    };

    function checkedValue(name) {
      var el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? el.value : null;
    }

    function showUnitPanels(unit) {
      var panels = form.querySelectorAll('[data-unit-panel]');
      Array.prototype.forEach.call(panels, function (p) {
        p.hidden = p.getAttribute('data-unit-panel') !== unit;
      });
    }

    function applyDefaults() {
      var u = form.querySelector('input[name="bmi-unit"][value="' + DEFAULTS.unit + '"]');
      if (u) u.checked = true;
      var g = form.querySelector('input[name="bmi-gender"][value="' + DEFAULTS.gender + '"]');
      if (g) g.checked = true;
      document.getElementById('bmi-age').value = DEFAULTS.age;
      document.getElementById('bmi-height').value = DEFAULTS.heightCm;
      document.getElementById('bmi-weight').value = DEFAULTS.weightKg;
      document.getElementById('bmi-height-ft').value = DEFAULTS.heightFt;
      document.getElementById('bmi-height-in').value = DEFAULTS.heightIn;
      document.getElementById('bmi-weight-lb').value = DEFAULTS.weightLb;
      document.getElementById('bmi-activity').value = DEFAULTS.activityId;
      showUnitPanels(DEFAULTS.unit);
    }

    function readInputs() {
      var unit = checkedValue('bmi-unit') || 'metric';
      return {
        unit: unit,
        gender: checkedValue('bmi-gender'),
        age: document.getElementById('bmi-age').value,
        heightCm: document.getElementById('bmi-height').value,
        weightKg: document.getElementById('bmi-weight').value,
        heightFt: document.getElementById('bmi-height-ft').value,
        heightIn: document.getElementById('bmi-height-in').value,
        weightLb: document.getElementById('bmi-weight-lb').value,
        activityId: document.getElementById('bmi-activity').value
      };
    }

    var lastResult = null;

    function blank(v) { return String(v === undefined || v === null ? '' : v).trim() === ''; }

    function calculate() {
      var unit = checkedValue('bmi-unit') || 'metric';
      var ageRaw = document.getElementById('bmi-age').value;
      var heightRaw = unit === 'imperial' ? document.getElementById('bmi-height-ft').value : document.getElementById('bmi-height').value;
      var weightRaw = unit === 'imperial' ? document.getElementById('bmi-weight-lb').value : document.getElementById('bmi-weight').value;
      if (blank(ageRaw) || blank(heightRaw) || blank(weightRaw)) {
        lastResult = null;
        MoaZero.show(document.getElementById('bmi-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', function (e) {
      if (e.target && e.target.name === 'bmi-unit') return;
      calculate();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'bmi-unit') showUnitPanels(e.target.value);
      calculate();
    });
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
        showUnitPanels(checkedValue('bmi-unit') || 'metric');
        calculate();
      });
    }
    var copyBtn = document.getElementById('bmi-copy');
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
        } else {
          done(false);
        }
      });
    }

    calculate();
  }

  global.MoaEnBmi = {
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
