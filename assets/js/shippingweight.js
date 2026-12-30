/*
 * 배대지 부피무게·해외배송비 계산기 (shippingweight.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 부피무게(kg) = 가로(cm) × 세로(cm) × 높이(cm) ÷ 부피계수
 *    · 항공 특송 기준 ÷5000 / 일부 특송·배대지 기준 ÷6000 두 가지를 동시에 비교
 *  - 적용 무게 = max(실무게, 부피무게) — 큰 쪽이 청구 기준
 *  - 청구 무게 = 배대지 올림 단위(0.5 kg 등)로 올림
 *  - 예상 배송비 = 기본료 + 청구 무게 × kg당 단가
 *  - 단위 변환: 1 lb = 0.45359237 kg, 1 inch = 2.54 cm
 *
 * 무게는 소수 셋째 자리, 금액은 원 단위로 반올림해 표시합니다.
 */
(function (global) {
  'use strict';

  var LB_TO_KG = 0.45359237;
  var INCH_TO_CM = 2.54;
  var DIVISOR_5000 = 5000;
  var DIVISOR_6000 = 6000;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function kgToLb(kg) { return kg / LB_TO_KG; }
  function lbToKg(lb) { return lb * LB_TO_KG; }
  function cmToInch(cm) { return cm / INCH_TO_CM; }
  function inchToCm(inch) { return inch * INCH_TO_CM; }

  /** 부피무게 (입력 치수 단위 그대로, 부피계수로 나눈 kg) */
  function volumetricWeight(length, width, height, divisor) {
    return (length * width * height) / divisor;
  }

  /** 무게 올림 — step 이 0이면 그대로 */
  function applyStep(weight, step) {
    if (!step || step <= 0) return weight;
    return round3(Math.ceil(weight / step - 1e-9) * step);
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var dimUnit = input.dimUnit === 'inch' ? 'inch' : 'cm';
    var weightUnit = input.weightUnit === 'lb' ? 'lb' : 'kg';

    var length = toNumber(input.length);
    var width = toNumber(input.width);
    var height = toNumber(input.height);
    var weight = toNumber(input.weight);
    var rate = toNumber(input.rate);
    var baseFee = toNumber(input.baseFee);
    var step = toNumber(input.step);

    if (!isFinite(length) || !isFinite(width) || !isFinite(height) ||
        length <= 0 || width <= 0 || height <= 0) {
      return { error: '가로·세로·높이를 모두 0보다 큰 숫자로 입력하세요.' };
    }
    if (!isFinite(weight) || weight <= 0) {
      return { error: '실무게를 0보다 큰 숫자로 입력하세요.' };
    }
    if (!isFinite(rate) || rate < 0) {
      return { error: 'kg당 배송 단가는 0 이상의 숫자로 입력하세요.' };
    }
    if (!isFinite(baseFee)) baseFee = 0;
    if (baseFee < 0) {
      return { error: '기본료는 0 이상의 숫자로 입력하세요.' };
    }
    if (!isFinite(step) || step < 0) step = 0;

    var lCm = dimUnit === 'inch' ? inchToCm(length) : length;
    var wCm = dimUnit === 'inch' ? inchToCm(width) : width;
    var hCm = dimUnit === 'inch' ? inchToCm(height) : height;
    var actualKg = weightUnit === 'lb' ? lbToKg(weight) : weight;

    var volumeCm3 = lCm * wCm * hCm;
    var vol5000 = volumeCm3 / DIVISOR_5000;
    var vol6000 = volumeCm3 / DIVISOR_6000;

    var applied5000 = Math.max(actualKg, vol5000);
    var applied6000 = Math.max(actualKg, vol6000);
    var basis5000 = vol5000 > actualKg ? 'volumetric' : 'actual';
    var basis6000 = vol6000 > actualKg ? 'volumetric' : 'actual';

    var billed5000 = applyStep(applied5000, step);
    var billed6000 = applyStep(applied6000, step);
    var cost5000 = Math.round(baseFee + billed5000 * rate);
    var cost6000 = Math.round(baseFee + billed6000 * rate);

    return {
      dimUnit: dimUnit,
      weightUnit: weightUnit,
      lCm: lCm,
      wCm: wCm,
      hCm: hCm,
      volumeCm3: volumeCm3,
      actualKg: actualKg,
      actualLb: kgToLb(actualKg),
      vol5000: vol5000,
      vol6000: vol6000,
      applied5000: applied5000,
      applied6000: applied6000,
      basis5000: basis5000,
      basis6000: basis6000,
      billed5000: billed5000,
      billed6000: billed6000,
      cost5000: cost5000,
      cost6000: cost6000,
      rate: rate,
      baseFee: baseFee,
      step: step,
      saving: cost5000 - cost6000
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtKm(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + ' kg';
  }

  function fmtKm3(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 3 }) + ' kg';
  }

  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtCm(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + ' cm';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function basisLabel(basis) {
    return basis === 'volumetric' ? '부피무게 적용' : '실무게 적용';
  }

  /** 결과 요약 문장 (복사 버튼용) */
  function summaryText(r) {
    if (!r || r.error) return '';
    return '치수 ' + fmtCm(r.lCm) + ' × ' + fmtCm(r.wCm) + ' × ' + fmtCm(r.hCm) + ' (부피 ' +
      Math.round(r.volumeCm3).toLocaleString('ko-KR') + ' cm³) · 실무게 ' + fmtKm3(r.actualKg) +
      ' → ÷5000 부피무게 ' + fmtKm3(r.vol5000) + ' · 적용 ' + fmtKm(r.applied5000) + ' (' + basisLabel(r.basis5000) + ') · 예상 배송비 ' + fmtWon(r.cost5000) +
      ' / ÷6000 부피무게 ' + fmtKm3(r.vol6000) + ' · 적용 ' + fmtKm(r.applied6000) + ' (' + basisLabel(r.basis6000) + ') · 예상 배송비 ' + fmtWon(r.cost6000);
  }

  function stepLabel(step) {
    if (!step) return '올림 없음';
    return step + ' kg 단위 올림';
  }

  function render(r) {
    var box = document.getElementById('ship-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var chargeDiff = r.vol5000 - r.actualKg;

    var html = '';
    html += '<div class="result-badge ' + (r.basis5000 === 'volumetric' ? 'taxed' : 'free') + '" id="result-badge">' + basisLabel(r.basis5000) + ' (÷5000 기준)</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">적용 무게 (÷5000 기준)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtKm(r.applied5000) + '</span>';
    html += '</div>';
    if (r.basis5000 === 'volumetric') {
      html += '<p class="result-sub" id="out-summary">부피무게 ' + fmtKm3(r.vol5000) + '이 실무게 ' + fmtKm3(r.actualKg) + '보다 ' + fmtKm(r.vol5000 - r.actualKg) + ' 무거워 부피무게로 계산됩니다.</p>';
    } else {
      html += '<p class="result-sub" id="out-summary">실무게 ' + fmtKm3(r.actualKg) + '이 부피무게 ' + fmtKm3(r.vol5000) + '보다 무거워(또는 같아) 실무게로 계산됩니다.</p>';
    }

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">부피 (가로×세로×높이)</div><div class="stat-value" id="out-volume">' + Math.round(r.volumeCm3).toLocaleString('ko-KR') + ' cm³</div></div>';
    html += '  <div class="stat"><div class="stat-label">실무게</div><div class="stat-value" id="out-actual">' + fmtKm3(r.actualKg) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">치수 (cm 환산)</div><div class="stat-value" id="out-dims-cm">' + fmtCm(r.lCm) + ' × ' + fmtCm(r.wCm) + ' × ' + fmtCm(r.hCm) + '</div></div>';
    html += '</div>';

    html += '<h3 class="schedule-title">부피계수 두 가지 비교</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-table">';
    html += '<thead><tr><th scope="col">기준</th><th scope="col">부피무게</th><th scope="col">적용 무게</th><th scope="col">판정</th><th scope="col">청구 무게</th><th scope="col">예상 배송비</th></tr></thead>';
    html += '<tbody>';
    html += '  <tr><td>항공 특송 ÷5000</td>';
    html += '    <td class="num" id="out-vol5000">' + fmtKm3(r.vol5000) + '</td>';
    html += '    <td class="num" id="out-applied5000">' + fmtKm(r.applied5000) + '</td>';
    html += '    <td id="out-basis5000">' + basisLabel(r.basis5000) + '</td>';
    html += '    <td class="num" id="out-billed5000">' + fmtKm(r.billed5000) + '</td>';
    html += '    <td class="num" id="out-cost5000">' + fmtWon(r.cost5000) + '</td></tr>';
    html += '  <tr><td>일부 특송·배대지 ÷6000</td>';
    html += '    <td class="num" id="out-vol6000">' + fmtKm3(r.vol6000) + '</td>';
    html += '    <td class="num" id="out-applied6000">' + fmtKm(r.applied6000) + '</td>';
    html += '    <td id="out-basis6000">' + basisLabel(r.basis6000) + '</td>';
    html += '    <td class="num" id="out-billed6000">' + fmtKm(r.billed6000) + '</td>';
    html += '    <td class="num" id="out-cost6000">' + fmtWon(r.cost6000) + '</td></tr>';
    html += '</tbody></table></div>';
    html += '<p class="hint" id="out-saving">÷6000 기준이 ÷5000 기준보다 예상 배송비가 ' + fmtWon(Math.max(0, r.saving)) + ' 적습니다 (단가 ' + fmtWon(r.rate) + '/kg · 기본료 ' + fmtWon(r.baseFee) + ' · ' + stepLabel(r.step) + ').</p>';

    html += '<div class="calc-formula" id="out-formula">' +
      '<strong>부피무게(÷5000)</strong> = ' + fmtCm(r.lCm) + ' × ' + fmtCm(r.wCm) + ' × ' + fmtCm(r.hCm) + ' ÷ 5000 = ' + fmtKm3(r.vol5000) + '<br>' +
      '<strong>부피무게(÷6000)</strong> = ' + fmtCm(r.lCm) + ' × ' + fmtCm(r.wCm) + ' × ' + fmtCm(r.hCm) + ' ÷ 6000 = ' + fmtKm3(r.vol6000) + '<br>' +
      '<strong>적용 무게(÷5000)</strong> = max(실무게 ' + fmtKm3(r.actualKg) + ', 부피무게 ' + fmtKm3(r.vol5000) + ') = <strong>' + fmtKm(r.applied5000) + '</strong>' +
      (r.basis5000 === 'volumetric' ? ' → 부피무게가 ' + fmtKm(Math.max(0, chargeDiff)) + ' 더 무겁습니다' : '') + '<br>' +
      '<strong>청구 무게</strong> = ' + fmtKm(r.applied5000) + '을 ' + stepLabel(r.step) + ' = ' + fmtKm(r.billed5000) + '<br>' +
      '<strong>예상 배송비</strong> = ' + fmtWon(r.baseFee) + ' + ' + fmtKm(r.billed5000) + ' × ' + fmtWon(r.rate) + ' = <strong>' + fmtWon(r.cost5000) + '</strong></div>';

    html += '<div class="note-box" id="out-note">배대지·특송사마다 부피계수(÷5000·÷6000 등), 올림 단위, 요금표가 다릅니다. 여기서는 입력한 단가와 올림 단위로 계산한 참고용 예상액이므로 실제 청구액은 이용하는 배대지 요금표로 확인하세요. 배대지에 따라 실무게와 부피무게 중 큰 값에 부피계수를 적용하거나 0.5 kg·1 kg 단위로 올림합니다.</div>';
    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'shipping-weight-calculator',
        title: '배대지 부피무게·해외배송비 계산기',
        subtitle: fmtCm(r.lCm) + '×' + fmtCm(r.wCm) + '×' + fmtCm(r.hCm) + ' cm · 단가 ' + fmtWon(r.rate) + '/kg',
        main: { label: '적용 무게', value: fmtKm(r.applied5000), note: '예상 배송비 ' + fmtWon(r.cost5000) + ' (÷5000 기준)' },
        items: [
          { label: '실무게', value: fmtKm3(r.actualKg) },
          { label: '부피무게(÷5000)', value: fmtKm3(r.vol5000) },
          { label: '부피무게(÷6000)', value: fmtKm3(r.vol6000) },
          { label: '예상 배송비', value: fmtWon(r.cost5000), emphasis: true }
        ],
        footnote: '참고용 추정치 · 배대지 요금표에 따라 달라질 수 있습니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('ship-form');
    if (!form) return;

    var dimSel = document.getElementById('ship-dim-unit');
    var weightSel = document.getElementById('ship-weight-unit');
    var resetBtn = document.getElementById('ship-reset');
    var exampleBtn = document.getElementById('ship-example');
    var copyBtn = document.getElementById('ship-copy');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      'ship-length': '40',
      'ship-width': '30',
      'ship-height': '20',
      'ship-weight': '1.2',
      'ship-rate': '15000',
      'ship-base-fee': '0',
      'ship-step': '0.5',
      'ship-dim-unit': 'cm',
      'ship-weight-unit': 'kg'
    };

    var ZERO = {
      label: '적용 무게 (÷5000 기준)',
      value: '0 kg',
      hint: '가로·세로·높이와 실무게를 입력하면 부피무게와 예상 배송비를 바로 계산합니다.',
      stats: [['부피', '0 cm³'], ['실무게', '0 kg'], ['예상 배송비', '0원']]
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function applyDefaults() {
      Object.keys(DEFAULTS).forEach(function (id) { setField(id, DEFAULTS[id]); });
    }

    function zeroIfBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === '' ? '0' : v; }

    function readInputs() {
      return {
        length: document.getElementById('ship-length').value,
        width: document.getElementById('ship-width').value,
        height: document.getElementById('ship-height').value,
        dimUnit: dimSel ? dimSel.value : 'cm',
        weight: document.getElementById('ship-weight').value,
        weightUnit: weightSel ? weightSel.value : 'kg',
        rate: zeroIfBlank(document.getElementById('ship-rate').value),
        baseFee: zeroIfBlank(document.getElementById('ship-base-fee').value),
        step: document.getElementById('ship-step').value
      };
    }

    var lastResult = null;

    function calculate() {
      var blank = function (v) { return String(v === undefined || v === null ? '' : v).trim() === ''; };
      if (blank(document.getElementById('ship-length').value) || blank(document.getElementById('ship-width').value) ||
          blank(document.getElementById('ship-height').value) || blank(document.getElementById('ship-weight').value)) {
        lastResult = null;
        MoaZero.show(document.getElementById('ship-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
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

    // ---------- 단위 변환 패널 ----------
    var convKg = document.getElementById('conv-kg');
    var convLb = document.getElementById('conv-lb');
    var convCm = document.getElementById('conv-cm');
    var convInch = document.getElementById('conv-inch');

    function bindPair(a, b, aToB, bToA, digits) {
      if (!a || !b) return;
      a.addEventListener('input', function () {
        var n = toNumber(a.value);
        if (a.value.trim() === '' || !isFinite(n)) { b.value = ''; return; }
        b.value = Number(aToB(n).toFixed(digits));
      });
      b.addEventListener('input', function () {
        var n = toNumber(b.value);
        if (b.value.trim() === '' || !isFinite(n)) { a.value = ''; return; }
        a.value = Number(bToA(n).toFixed(digits));
      });
    }

    bindPair(convKg, convLb, kgToLb, lbToKg, 3);
    bindPair(convCm, convInch, cmToInch, inchToCm, 3);

    calculate();
  }

  global.MoaShipping = {
    LB_TO_KG: LB_TO_KG,
    INCH_TO_CM: INCH_TO_CM,
    DIVISOR_5000: DIVISOR_5000,
    DIVISOR_6000: DIVISOR_6000,
    kgToLb: kgToLb,
    lbToKg: lbToKg,
    cmToInch: cmToInch,
    inchToCm: inchToCm,
    volumetricWeight: volumetricWeight,
    applyStep: applyStep,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
