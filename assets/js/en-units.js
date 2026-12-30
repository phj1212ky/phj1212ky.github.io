/*
 * Unit Converter — Length · Weight · Area · Temperature (en-units.js) — MoaTool English
 *
 * Everything runs in the browser only; no inputs leave the page.
 *   Length: 1 in = 2.54 cm · 1 ft = 0.3048 m · 1 yd = 0.9144 m · 1 mi = 1,609.344 m
 *   Weight: 1 lb = 0.45359237 kg · 1 oz = 28.349523125 g · 1 st = 6.35029318 kg
 *   Area:   1 ft² = 0.09290304 m² · 1 yd² = 0.83612736 m² · 1 acre = 4,046.8564224 m² · 1 ha = 10,000 m²
 *   Temp:   °F = °C × 9/5 + 32 · K = °C + 273.15
 */
(function (global) {
  'use strict';

  var CATEGORIES = [
    {
      id: 'length',
      name: 'Length',
      badge: 'Length converter',
      baseUnit: 'm',
      units: [
        { id: 'cm', name: 'Centimeter', symbol: 'cm', factor: 0.01, decimals: 4 },
        { id: 'm', name: 'Meter', symbol: 'm', factor: 1, decimals: 4 },
        { id: 'km', name: 'Kilometer', symbol: 'km', factor: 1000, decimals: 4 },
        { id: 'in', name: 'Inch', symbol: 'in', factor: 0.0254, decimals: 4 },
        { id: 'ft', name: 'Foot', symbol: 'ft', factor: 0.3048, decimals: 4 },
        { id: 'mi', name: 'Mile', symbol: 'mi', factor: 1609.344, decimals: 4 }
      ],
      defaults: { value: '180', from: 'cm', to: 'ft' },
      valueLabel: 'Length value',
      valueHint: 'Enter a length as a number, e.g. 180 (cm) or 6 (ft)',
      note: '1 in = 2.54 cm · 1 ft = 30.48 cm · 1 yd = 0.9144 m · 1 mi = 1.609344 km',
      quick: [
        { label: '180 cm → ft', value: '180', from: 'cm', to: 'ft' },
        { label: '6 ft → cm', value: '6', from: 'ft', to: 'cm' },
        { label: '26.2 mi → km', value: '26.2', from: 'mi', to: 'km' },
        { label: '42 km → mi', value: '42', from: 'km', to: 'mi' },
        { label: '1 m → in', value: '1', from: 'm', to: 'in' }
      ]
    },
    {
      id: 'weight',
      name: 'Weight',
      badge: 'Weight converter',
      baseUnit: 'kg',
      units: [
        { id: 'kg', name: 'Kilogram', symbol: 'kg', factor: 1, decimals: 4 },
        { id: 'g', name: 'Gram', symbol: 'g', factor: 0.001, decimals: 4 },
        { id: 'lb', name: 'Pound', symbol: 'lb', factor: 0.45359237, decimals: 4 },
        { id: 'oz', name: 'Ounce', symbol: 'oz', factor: 0.028349523125, decimals: 4 },
        { id: 'st', name: 'Stone', symbol: 'st', factor: 6.35029318, decimals: 4 },
        { id: 't', name: 'Metric ton', symbol: 't', factor: 1000, decimals: 4 }
      ],
      defaults: { value: '70', from: 'kg', to: 'lb' },
      valueLabel: 'Weight value',
      valueHint: 'Enter a weight as a number, e.g. 70 (kg) or 150 (lb)',
      note: '1 lb = 0.45359237 kg · 1 oz = 28.349523125 g · 1 st = 6.35029318 kg · 1 t = 1,000 kg',
      quick: [
        { label: '70 kg → lb', value: '70', from: 'kg', to: 'lb' },
        { label: '150 lb → kg', value: '150', from: 'lb', to: 'kg' },
        { label: '1 oz → g', value: '1', from: 'oz', to: 'g' },
        { label: '2,000 lb → kg', value: '2000', from: 'lb', to: 'kg' },
        { label: '1 st → kg', value: '1', from: 'st', to: 'kg' }
      ]
    },
    {
      id: 'area',
      name: 'Area',
      badge: 'Area converter',
      baseUnit: 'm²',
      units: [
        { id: 'm2', name: 'Square meter', symbol: 'm²', factor: 1, decimals: 4 },
        { id: 'sqft', name: 'Square foot', symbol: 'ft²', factor: 0.09290304, decimals: 4 },
        { id: 'km2', name: 'Square kilometer', symbol: 'km²', factor: 1000000, decimals: 4 },
        { id: 'yd2', name: 'Square yard', symbol: 'yd²', factor: 0.83612736, decimals: 4 },
        { id: 'acre', name: 'Acre', symbol: 'acre', factor: 4046.8564224, decimals: 4 },
        { id: 'ha', name: 'Hectare', symbol: 'ha', factor: 10000, decimals: 4 }
      ],
      defaults: { value: '1000', from: 'sqft', to: 'm2' },
      valueLabel: 'Area value',
      valueHint: 'Enter an area as a number, e.g. 1000 (ft²) or 100 (m²)',
      note: '1 ft² = 0.09290304 m² · 1 yd² = 0.83612736 m² · 1 acre = 4,046.8564224 m² · 1 ha = 10,000 m²',
      quick: [
        { label: '1,000 ft² → m²', value: '1000', from: 'sqft', to: 'm2' },
        { label: '100 m² → ft²', value: '100', from: 'm2', to: 'sqft' },
        { label: '1 acre → m²', value: '1', from: 'acre', to: 'm2' },
        { label: '1 ha → acres', value: '1', from: 'ha', to: 'acre' },
        { label: '500 ft² → m²', value: '500', from: 'sqft', to: 'm2' }
      ]
    },
    {
      id: 'temp',
      name: 'Temperature',
      badge: 'Temperature converter',
      baseUnit: '°C',
      units: [
        { id: 'c', name: 'Celsius', symbol: '°C', decimals: 2 },
        { id: 'f', name: 'Fahrenheit', symbol: '°F', decimals: 2 },
        { id: 'k', name: 'Kelvin', symbol: 'K', decimals: 2 }
      ],
      defaults: { value: '98.6', from: 'f', to: 'c' },
      valueLabel: 'Temperature value',
      valueHint: 'Enter a temperature as a number, e.g. 98.6 (°F) or 37 (°C)',
      note: '°F = °C × 9/5 + 32 · K = °C + 273.15 · −40°C = −40°F',
      quick: [
        { label: '98.6 °F → °C', value: '98.6', from: 'f', to: 'c' },
        { label: '0 °C → °F', value: '0', from: 'c', to: 'f' },
        { label: '100 °C → °F', value: '100', from: 'c', to: 'f' },
        { label: '−40 °C → °F', value: '-40', from: 'c', to: 'f' },
        { label: '37 °C → °F', value: '37', from: 'c', to: 'f' }
      ]
    }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/[,\s]/g, '').trim();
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

  function toBase(categoryId, unitId, v) {
    if (categoryId === 'temp') {
      if (unitId === 'c') return v;
      if (unitId === 'f') return (v - 32) * 5 / 9;
      if (unitId === 'k') return v - 273.15;
      return NaN;
    }
    var cat = findCategory(categoryId);
    var unit = findUnit(cat, unitId);
    if (!unit) return NaN;
    return v * unit.factor;
  }

  function fromBase(categoryId, unitId, b) {
    if (categoryId === 'temp') {
      if (unitId === 'c') return b;
      if (unitId === 'f') return b * 9 / 5 + 32;
      if (unitId === 'k') return b + 273.15;
      return NaN;
    }
    var cat = findCategory(categoryId);
    var unit = findUnit(cat, unitId);
    if (!unit) return NaN;
    return b / unit.factor;
  }

  /** Convert a value (pure) */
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
    return Number(n).toLocaleString('en-US', {
      maximumFractionDigits: decimals,
      minimumFractionDigits: 0
    });
  }

  function withUnit(n, symbol, decimals) {
    return fmtNum(n, decimals) + ' ' + symbol;
  }

  /** Factor sentence (1 from = X to) */
  function factorText(categoryId, fromId, toId) {
    if (fromId === toId) return '';
    if (categoryId === 'temp') {
      if (fromId === 'c' && toId === 'f') return '°F = °C × 9/5 + 32';
      if (fromId === 'f' && toId === 'c') return '°C = (°F − 32) × 5/9';
      if (fromId === 'c' && toId === 'k') return 'K = °C + 273.15';
      if (fromId === 'k' && toId === 'c') return '°C = K − 273.15';
      if (fromId === 'f' && toId === 'k') return 'K = (°F − 32) × 5/9 + 273.15';
      if (fromId === 'k' && toId === 'f') return '°F = (K − 273.15) × 9/5 + 32';
      return '';
    }
    var cat = findCategory(categoryId);
    var fromUnit = findUnit(cat, fromId);
    var toUnit = findUnit(cat, toId);
    if (!fromUnit || !toUnit) return '';
    var f = convert(categoryId, 1, fromId, toId);
    return '1 ' + fromUnit.symbol + ' = ' + fmtNum(f, 6) + ' ' + toUnit.symbol;
  }

  /** Unified compute (pure) — shared by the UI and tests */
  function compute(input) {
    input = input || {};
    var cat = findCategory(input.category || 'length');
    if (!cat) return { error: 'Choose a conversion type.' };
    var fromUnit = findUnit(cat, input.from || cat.defaults.from);
    var toUnit = findUnit(cat, input.to || cat.defaults.to);
    if (!fromUnit || !toUnit) return { error: 'Check the unit selection.' };

    var raw = input.value;
    var v = toNumber(raw);
    if (raw === null || raw === undefined || String(raw).trim() === '' || !isFinite(v)) {
      return { error: 'Enter a value as a number.' };
    }
    if (cat.id === 'temp' && cat.units[0] && v < -273.15 && fromUnit.id === 'c') {
      return { error: 'Temperature cannot be below absolute zero (−273.15 °C / −459.67 °F).' };
    }
    if (cat.id === 'temp' && fromUnit.id === 'f' && v < -459.67) {
      return { error: 'Temperature cannot be below absolute zero (−273.15 °C / −459.67 °F).' };
    }
    if (cat.id === 'temp' && fromUnit.id === 'k' && v < 0) {
      return { error: 'Kelvin cannot be negative.' };
    }
    if (cat.id !== 'temp' && v < 0) {
      return { error: 'Enter a value of 0 or more.' };
    }

    var result = convert(cat.id, v, fromUnit.id, toUnit.id);
    if (!isFinite(result)) return { error: 'This value could not be converted.' };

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
      formula = 'The units are the same, so the value stays <strong>' + fromText + '</strong>.';
    } else if (cat.id === 'temp') {
      if (fromUnit.id === 'c' && toUnit.id === 'f') {
        formula = '<strong>°F</strong> = ' + fmtNum(v, 2) + ' × 9/5 + 32 = <strong>' + toText + '</strong>';
      } else if (fromUnit.id === 'f' && toUnit.id === 'c') {
        formula = '<strong>°C</strong> = (' + fmtNum(v, 2) + ' − 32) × 5/9 = <strong>' + toText + '</strong>';
      } else {
        formula = '<strong>' + toText + '</strong> (' + factorText(cat.id, fromUnit.id, toUnit.id) + ')';
      }
    } else {
      var f = convert(cat.id, 1, fromUnit.id, toUnit.id);
      formula = '<strong>' + fmtNum(v, 4) + ' ' + fromUnit.symbol + '</strong> × ' + fmtNum(f, 6) + ' (' + factorText(cat.id, fromUnit.id, toUnit.id) + ') = <strong>' + toText + '</strong>';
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

  function summaryText(r) {
    if (!r || r.error) return '';
    var parts = [r.fromText + ' = ' + r.toText];
    for (var i = 0; i < r.all.length; i++) {
      parts.push(r.all[i].formatted);
    }
    return parts.join(' · ') + ' (' + r.note + ')';
  }

  function render(r) {
    var box = document.getElementById('unit-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">Check your input</div>' +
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
    html += '<div class="note-box" id="out-note">Your inputs stay in this browser and are never sent to a server. Conversions use the exact international definitions above; rounded displays may differ slightly in the last digit.</div>';
    global.MOA_RESULT_DATA = function () {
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
        locale: 'en',
        brand: 'MoaTool',
        theme: 'life',
        badge: 'Converter',
        toolId: 'en-unit-converter',
        title: 'Unit Converter — Length, Weight, Area & Temperature',
        subtitle: r.categoryName + ' · ' + r.fromText + ' → ' + r.toSymbol,
        main: { label: r.categoryName + ' conversion', value: r.toText, note: r.fromText + ' → ' + r.toText },
        items: items,
        url: siteBase() + '/en/unit-converter/',
        footnote: 'Reference conversion · exact international definitions'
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
    var quickLabel = document.getElementById('unit-quick-label');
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

    function fillQuick(cat) {
      if (!quickWrap) return;
      quickWrap.innerHTML = '';
      if (quickLabel) quickLabel.textContent = 'Quick picks — ' + cat.name.toLowerCase();
      for (var i = 0; i < cat.quick.length; i++) {
        var q = cat.quick[i];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-ghost btn-sm';
        btn.setAttribute('data-quick-value', q.value);
        btn.setAttribute('data-quick-from', q.from);
        btn.setAttribute('data-quick-to', q.to);
        btn.textContent = q.label;
        quickWrap.appendChild(btn);
      }
    }

    function applyCategory(cat, useDefaults) {
      valueLabel.textContent = cat.valueLabel;
      valueHint.textContent = cat.valueHint;
      fillSelects(cat, cat.defaults.from, cat.defaults.to);
      fillQuick(cat);
      if (useDefaults) valueInput.value = cat.defaults.value;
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
          badge: zc ? zc.badge : 'Unit converter',
          label: 'Result',
          value: '0',
          hint: 'Enter a value to convert it to the selected unit.'
        });
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    if (quickWrap) {
      quickWrap.addEventListener('click', function (e) {
        var target = e.target;
        while (target && target !== quickWrap && !target.getAttribute('data-quick-value')) {
          target = target.parentNode;
        }
        if (!target || target === quickWrap) return;
        var cat = currentCategory();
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
        var firstRadio = form.querySelector('input[name="unit-cat"][value="length"]');
        if (firstRadio) firstRadio.checked = true;
        applyCategory(CATEGORIES[0], false);
        valueInput.value = '';
        calculate();
      });
    }
    var copyBtn = document.getElementById('unit-copy');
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

    if (quickField) quickField.classList.remove('is-hidden');
    applyCategory(CATEGORIES[0], false);
    calculate();
  }

  global.MoaEnUnits = {
    CATEGORIES: CATEGORIES,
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
