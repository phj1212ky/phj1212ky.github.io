/*
 * 평수·단위 변환기 (unitconverter.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 평수·면적: 1평 = 400/121㎡ = 3.3057851239669422㎡, 1㎡ = 0.3025평 (정확)
 *  - 무게: 1 lb = 0.45359237 kg, 1 oz = 28.349523125 g, 1 kg = 1,000 g
 *  - 길이: 1 inch = 2.54 cm, 1 ft = 30.48 cm = 0.3048 m, 1 m = 100 cm
 *  - 온도: ℉ = ℃ × 9/5 + 32, ℃ = (℉ − 32) × 5/9
 */
(function (global) {
  'use strict';

  var PYEONG_TO_SQM = 400 / 121;   // 3.3057851239669422
  var SQM_TO_PYEONG = 121 / 400;   // 0.3025
  // 평 환산은 ㎡ × 121 ÷ 400 순서로 계산해 반올림 오차를 줄입니다.
  var KG_PER_LB = 0.45359237;
  var KG_PER_OZ = 0.028349523125;
  var KG_PER_G = 0.001;
  var CM_PER_INCH = 2.54;
  var CM_PER_FT = 30.48;
  var CM_PER_M = 100;

  var CATEGORIES = [
    {
      id: 'area',
      name: '평수·면적',
      shortName: '평수·면적',
      badge: '평수·면적 변환',
      units: [
        { id: 'sqm', name: '제곱미터', symbol: '㎡', decimals: 2 },
        { id: 'pyeong', name: '평', symbol: '평', decimals: 2 }
      ],
      defaults: { value: '84', from: 'sqm', to: 'pyeong' },
      valueHint: '면적을 숫자로 입력하세요. 예: 84 (㎡) · 25 (평)',
      note: '1평 = 400/121㎡ = 3.305785㎡ · 1㎡ = 0.3025평'
    },
    {
      id: 'weight',
      name: '무게',
      shortName: '무게',
      badge: '무게 변환',
      units: [
        { id: 'kg', name: '킬로그램', symbol: 'kg', decimals: 3 },
        { id: 'lb', name: '파운드', symbol: 'lb', decimals: 3 },
        { id: 'g', name: '그램', symbol: 'g', decimals: 3 },
        { id: 'oz', name: '온스', symbol: 'oz', decimals: 3 }
      ],
      defaults: { value: '1', from: 'kg', to: 'lb' },
      valueHint: '무게를 숫자로 입력하세요. 예: 70 (kg) · 150 (lb)',
      note: '1 lb = 0.45359237 kg · 1 oz = 28.349523125 g · 1 kg = 1,000 g'
    },
    {
      id: 'length',
      name: '길이',
      shortName: '길이',
      badge: '길이 변환',
      units: [
        { id: 'cm', name: '센티미터', symbol: 'cm', decimals: 4 },
        { id: 'm', name: '미터', symbol: 'm', decimals: 4 },
        { id: 'inch', name: '인치', symbol: 'inch', decimals: 4 },
        { id: 'ft', name: '피트', symbol: 'ft', decimals: 4 }
      ],
      defaults: { value: '1', from: 'm', to: 'ft' },
      valueHint: '길이를 숫자로 입력하세요. 예: 170 (cm) · 6 (ft)',
      note: '1 inch = 2.54 cm · 1 ft = 30.48 cm = 0.3048 m · 1 m = 100 cm'
    },
    {
      id: 'temp',
      name: '온도',
      shortName: '온도',
      badge: '온도 변환',
      units: [
        { id: 'c', name: '섭씨', symbol: '℃', decimals: 1 },
        { id: 'f', name: '화씨', symbol: '℉', decimals: 1 }
      ],
      defaults: { value: '36.5', from: 'c', to: 'f' },
      valueHint: '온도를 숫자로 입력하세요. 예: 36.5 (℃) · 98.6 (℉)',
      note: '℉ = ℃ × 9/5 + 32 · ℃ = (℉ − 32) × 5/9 · −40℃ = −40℉'
    }
  ];

  var QUICK_AREA = [
    { label: '59㎡ (17.85평)', value: '59', from: 'sqm', to: 'pyeong' },
    { label: '84㎡ (25.41평)', value: '84', from: 'sqm', to: 'pyeong' },
    { label: '114㎡ (34.49평)', value: '114', from: 'sqm', to: 'pyeong' },
    { label: '1평 (3.31㎡)', value: '1', from: 'pyeong', to: 'sqm' },
    { label: '10평 (33.06㎡)', value: '10', from: 'pyeong', to: 'sqm' },
    { label: '25평 (82.64㎡)', value: '25', from: 'pyeong', to: 'sqm' },
    { label: '34평 (112.4㎡)', value: '34', from: 'pyeong', to: 'sqm' }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function findCategory(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return null;
  }

  function findUnit(cat, unitId) {
    if (!cat) return null;
    for (var i = 0; i < cat.units.length; i++) {
      if (cat.units[i].id === unitId) return cat.units[i];
    }
    return null;
  }

  /** 기준 단위로 환산: 면적=㎡, 무게=kg, 길이=cm, 온도=℃ */
  function toBase(categoryId, unitId, v) {
    if (categoryId === 'area') {
      if (unitId === 'pyeong') return v * 400 / 121;
      if (unitId === 'sqm') return v;
      return NaN;
    }
    if (categoryId === 'weight') {
      if (unitId === 'kg') return v;
      if (unitId === 'lb') return v * KG_PER_LB;
      if (unitId === 'g') return v * KG_PER_G;
      if (unitId === 'oz') return v * KG_PER_OZ;
      return NaN;
    }
    if (categoryId === 'length') {
      if (unitId === 'cm') return v;
      if (unitId === 'm') return v * CM_PER_M;
      if (unitId === 'inch') return v * CM_PER_INCH;
      if (unitId === 'ft') return v * CM_PER_FT;
      return NaN;
    }
    if (categoryId === 'temp') {
      if (unitId === 'c') return v;
      if (unitId === 'f') return (v - 32) * 5 / 9;
      return NaN;
    }
    return NaN;
  }

  /** 기준 단위에서 대상 단위로 환산 */
  function fromBase(categoryId, unitId, b) {
    if (categoryId === 'area') {
      if (unitId === 'pyeong') return b * 121 / 400;
      if (unitId === 'sqm') return b;
      return NaN;
    }
    if (categoryId === 'weight') {
      if (unitId === 'kg') return b;
      if (unitId === 'lb') return b / KG_PER_LB;
      if (unitId === 'g') return b / KG_PER_G;
      if (unitId === 'oz') return b / KG_PER_OZ;
      return NaN;
    }
    if (categoryId === 'length') {
      if (unitId === 'cm') return b;
      if (unitId === 'm') return b / CM_PER_M;
      if (unitId === 'inch') return b / CM_PER_INCH;
      if (unitId === 'ft') return b / CM_PER_FT;
      return NaN;
    }
    if (categoryId === 'temp') {
      if (unitId === 'c') return b;
      if (unitId === 'f') return b * 9 / 5 + 32;
      return NaN;
    }
    return NaN;
  }

  /** 단위 환산 (순수 함수) — 화면과 테스트에서 공용 */
  function convert(categoryId, value, fromId, toId) {
    var v = toNumber(value);
    if (!isFinite(v)) return NaN;
    var base = toBase(categoryId, fromId, v);
    if (!isFinite(base)) return NaN;
    var out = fromBase(categoryId, toId, base);
    if (!isFinite(out)) return NaN;
    return out === 0 ? 0 : out;
  }

  function fmtNum(n, decimals) {
    if (!isFinite(n)) return '—';
    return Number(n).toLocaleString('ko-KR', {
      maximumFractionDigits: decimals,
      minimumFractionDigits: 0
    });
  }

  function withUnit(n, symbol, decimals) {
    return fmtNum(n, decimals) + ' ' + symbol;
  }

  function fmtFixed(n, digits) {
    return Number(n).toFixed(digits);
  }

  /** 환산 계수 문구 (1 from = X to) */
  function factorText(categoryId, fromId, toId) {
    if (fromId === toId) return '';
    if (categoryId === 'area') {
      if (fromId === 'sqm' && toId === 'pyeong') return '1㎡ = 0.3025평';
      if (fromId === 'pyeong' && toId === 'sqm') return '1평 = 3.305785㎡ (400/121㎡)';
    }
    if (categoryId === 'weight') {
      var w = convert('weight', 1, fromId, toId);
      return '1 ' + fromId + ' = ' + fmtNum(w, 6) + ' ' + toId;
    }
    if (categoryId === 'length') {
      var l = convert('length', 1, fromId, toId);
      return '1 ' + fromId + ' = ' + fmtNum(l, 6) + ' ' + toId;
    }
    if (categoryId === 'temp') {
      if (fromId === 'c' && toId === 'f') return '℉ = ℃ × 9/5 + 32';
      if (fromId === 'f' && toId === 'c') return '℃ = (℉ − 32) × 5/9';
    }
    return '';
  }

  /** 통합 계산 (순수 함수) */
  function compute(input) {
    input = input || {};
    var cat = findCategory(input.category || 'area');
    if (!cat) return { error: '변환 종류를 선택하세요.' };
    var fromUnit = findUnit(cat, input.from || cat.defaults.from);
    var toUnit = findUnit(cat, input.to || cat.defaults.to);
    if (!fromUnit || !toUnit) return { error: '변환 단위를 확인하세요.' };

    var raw = input.value;
    var v = toNumber(raw);
    if (raw === null || raw === undefined || String(raw).trim() === '' || !isFinite(v)) {
      return { error: '값을 숫자로 입력하세요.' };
    }
    if (cat.id !== 'temp' && v < 0) {
      return { error: '0 이상의 값을 입력하세요.' };
    }

    var result = convert(cat.id, v, fromUnit.id, toUnit.id);
    if (!isFinite(result)) return { error: '값을 변환할 수 없습니다.' };

    var all = [];
    for (var i = 0; i < cat.units.length; i++) {
      var u = cat.units[i];
      var uv = convert(cat.id, v, fromUnit.id, u.id);
      all.push({
        id: u.id,
        name: u.name,
        symbol: u.symbol,
        decimals: u.decimals,
        value: uv,
        formatted: withUnit(uv, u.symbol, u.decimals)
      });
    }

    var fromDec = fromUnit.decimals;
    var fromText = withUnit(v, fromUnit.symbol, fromDec);
    var toText = withUnit(result, toUnit.symbol, toUnit.decimals);

    var formula = '';
    if (fromUnit.id === toUnit.id) {
      formula = '변환 전과 후 단위가 같아 <strong>' + fromText + '</strong> 그대로입니다.';
    } else if (cat.id === 'temp') {
      if (fromUnit.id === 'c') {
        formula = '<strong>℉</strong> = ' + fmtNum(v, 2) + ' × 9/5 + 32 = <strong>' + toText + '</strong>';
      } else {
        formula = '<strong>℃</strong> = (' + fmtNum(v, 2) + ' − 32) × 5/9 = <strong>' + toText + '</strong>';
      }
    } else if (cat.id === 'area') {
      if (fromUnit.id === 'sqm') {
        formula = '<strong>평</strong> = ㎡ × 0.3025 = ' + fmtNum(v, 4) + ' × 0.3025 = <strong>' + toText + '</strong>';
      } else {
        formula = '<strong>㎡</strong> = 평 × 3.305785 = ' + fmtNum(v, 4) + ' × 3.305785 = <strong>' + toText + '</strong>';
      }
    } else {
      var f = convert(cat.id, 1, fromUnit.id, toUnit.id);
      formula = '<strong>' + fmtFixed(v, 4) + ' ' + fromUnit.symbol + '</strong> × ' + fmtNum(f, 6) + ' (' + factorText(cat.id, fromUnit.id, toUnit.id) + ') = <strong>' + toText + '</strong>';
    }

    return {
      category: cat.id,
      categoryName: cat.name,
      badge: cat.badge,
      value: v,
      from: fromUnit.id,
      to: toUnit.id,
      fromSymbol: fromUnit.symbol,
      toSymbol: toUnit.symbol,
      result: result,
      fromText: fromText,
      toText: toText,
      all: all,
      formula: formula,
      factor: factorText(cat.id, fromUnit.id, toUnit.id),
      note: cat.note
    };
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var parts = [r.fromText + ' = ' + r.toText];
    for (var i = 0; i < r.all.length; i++) {
      parts.push(r.all[i].formatted);
    }
    return parts.join(' · ') + ' (' + r.note + ')';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(r) {
    var box = document.getElementById('unit-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + escapeHtml(r.badge) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + escapeHtml(r.fromText) + ' → ' + escapeHtml(r.toSymbol) + '</span>';
    html += '  <span class="result-value" id="out-main">' + escapeHtml(r.toText) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(r.fromText) + ' = <strong>' + escapeHtml(r.toText) + '</strong> · ' + escapeHtml(r.factor || r.note) + '</p>';

    html += '<div class="stat-grid">';
    for (var i = 0; i < r.all.length; i++) {
      var u = r.all[i];
      html += '  <div class="stat"><div class="stat-label">' + escapeHtml(u.name) + ' (' + escapeHtml(u.symbol) + ')</div>' +
        '<div class="stat-value" id="out-val-' + escapeHtml(u.id) + '">' + escapeHtml(u.formatted) + '</div></div>';
    }
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + r.formula + '<br><span class="muted">' + escapeHtml(r.note) + '</span></div>';
    html += '<div class="note-box" id="out-note">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 변환됩니다. 1평 = 400/121㎡(약 3.305785㎡)를 기준으로 하며, 부동산에서 쓰는 평형(공급면적 기준)과 전용면적 평수는 다를 수 있습니다.</div>';
    window.MOA_RESULT_DATA = function () {
      var items = [];
      var hasEmphasis = false;
      for (var i = 0; i < r.all.length && i < 4; i++) {
        var u = r.all[i];
        var em = u.id === r.to;
        if (em) hasEmphasis = true;
        items.push({ label: u.name + ' (' + u.symbol + ')', value: u.formatted, emphasis: em });
      }
      if (items.length && !hasEmphasis) items[0].emphasis = true;
      return {
        toolId: 'unit-converter',
        title: '평수·단위 변환기',
        subtitle: r.categoryName + ' · ' + r.fromSymbol + ' → ' + r.toSymbol,
        main: { label: r.categoryName + ' 변환', value: r.toText, note: r.fromText + ' → ' + r.toText },
        items: items,
        footnote: '참고용 환산값 · 부동산 평형은 공급면적 기준'
      };
    };
    box.innerHTML = html;
  }

  function initDom() {
    var form = document.getElementById('unit-form');
    if (!form) return;

    var valueInput = document.getElementById('unit-value');
    var fromSelect = document.getElementById('unit-from');
    var toSelect = document.getElementById('unit-to');
    var valueLabel = document.getElementById('unit-value-label');
    var valueHint = document.getElementById('unit-value-hint');
    var quickField = document.getElementById('unit-quick-field');
    var quickWrap = document.getElementById('unit-quick-area');

    function currentCategory() {
      var checked = form.querySelector('input[name="unit-cat"]:checked');
      return checked ? findCategory(checked.value) : CATEGORIES[0];
    }

    function fillSelects(cat, fromId, toId) {
      fromSelect.innerHTML = '';
      toSelect.innerHTML = '';
      for (var i = 0; i < cat.units.length; i++) {
        var u = cat.units[i];
        var o1 = document.createElement('option');
        o1.value = u.id;
        o1.textContent = u.name + ' (' + u.symbol + ')';
        fromSelect.appendChild(o1);
        var o2 = document.createElement('option');
        o2.value = u.id;
        o2.textContent = u.name + ' (' + u.symbol + ')';
        toSelect.appendChild(o2);
      }
      fromSelect.value = fromId || cat.defaults.from;
      toSelect.value = toId || cat.defaults.to;
    }

    function applyCategory(cat, useDefaults) {
      valueLabel.textContent = cat.name + ' 값';
      valueHint.textContent = cat.valueHint;
      if (useDefaults) {
        valueInput.value = cat.defaults.value;
        fillSelects(cat, cat.defaults.from, cat.defaults.to);
      } else {
        fillSelects(cat, cat.defaults.from, cat.defaults.to);
      }
      if (quickField) {
        if (cat.id === 'area') quickField.classList.remove('is-hidden');
        else quickField.classList.add('is-hidden');
      }
    }

    function readInputs() {
      var cat = currentCategory();
      return {
        category: cat.id,
        value: valueInput.value,
        from: fromSelect.value || cat.defaults.from,
        to: toSelect.value || cat.defaults.to
      };
    }

    var lastResult = null;

    function calculate() {
      if (String(valueInput ? valueInput.value : '').trim() === '') {
        lastResult = null;
        var zc = currentCategory();
        MoaZero.show(document.getElementById('unit-result'), {
          badge: zc ? zc.badge : '단위 변환',
          label: '변환 결과',
          value: '0',
          hint: '값을 입력하면 선택한 단위로 바로 변환합니다.'
        });
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    // 빠른 선택 버튼 생성
    if (quickWrap) {
      for (var qi = 0; qi < QUICK_AREA.length; qi++) {
        var q = QUICK_AREA[qi];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-ghost btn-sm';
        btn.setAttribute('data-quick-value', q.value);
        btn.setAttribute('data-quick-from', q.from);
        btn.setAttribute('data-quick-to', q.to);
        btn.textContent = q.label;
        quickWrap.appendChild(btn);
      }
      quickWrap.addEventListener('click', function (e) {
        var target = e.target;
        while (target && target !== quickWrap && !target.getAttribute('data-quick-value')) {
          target = target.parentNode;
        }
        if (!target || target === quickWrap) return;
        var areaRadio = form.querySelector('input[name="unit-cat"][value="area"]');
        if (areaRadio) areaRadio.checked = true;
        var cat = findCategory('area');
        applyCategory(cat, false);
        valueInput.value = target.getAttribute('data-quick-value');
        fromSelect.value = target.getAttribute('data-quick-from');
        toSelect.value = target.getAttribute('data-quick-to');
        calculate();
      });
    }

    form.addEventListener('input', function (e) {
      if (e.target && e.target.name === 'unit-cat') return;
      calculate();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'unit-cat') {
        applyCategory(currentCategory(), false);
      }
      calculate();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var exampleBtn = document.getElementById('unit-example');
    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyCategory(currentCategory(), true);
        calculate();
      });
    }
    var resetBtn = document.getElementById('unit-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var areaRadio = form.querySelector('input[name="unit-cat"][value="area"]');
        if (areaRadio) areaRadio.checked = true;
        applyCategory(CATEGORIES[0], false);
        valueInput.value = '';
        calculate();
      });
    }
    var copyBtn = document.getElementById('unit-copy');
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

    applyCategory(CATEGORIES[0], false);
    calculate();
  }

  global.MoaUnit = {
    CATEGORIES: CATEGORIES,
    QUICK_AREA: QUICK_AREA,
    PYEONG_TO_SQM: PYEONG_TO_SQM,
    SQM_TO_PYEONG: SQM_TO_PYEONG,
    KG_PER_LB: KG_PER_LB,
    KG_PER_OZ: KG_PER_OZ,
    CM_PER_INCH: CM_PER_INCH,
    CM_PER_FT: CM_PER_FT,
    convert: convert,
    compute: compute,
    fmtNum: fmtNum,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
