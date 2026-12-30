/*
 * 부가세 계산기 (vat.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 공급가액 → 부가세·합계: 부가세 = 공급가액 × 10%, 합계 = 공급가액 + 부가세
 *  - 부가세 포함 금액 → 공급가액·부가세: 공급가액 = 합계 ÷ 1.1, 부가세 = 합계 − 공급가액
 *  - 부가세액 → 공급가액·합계: 공급가액 = 부가세 × 10, 합계 = 부가세 × 11
 *  - 일반과세자 납부세액: 납부세액 = 매출세액 − 매입세액 (매출·매입 공급가액 × 10%)
 *  - 간이과세자 납부세액: 납부세액 = 공급대가 × 업종별 부가가치율 × 10% − 매입 공급대가 × 0.5%
 *    (공급대가 4,800만 원 미만이면 납부의무 면제)
 *
 * 금액은 원 단위 반올림, 비율은 소수 둘째 자리까지 표시합니다.
 * 기준: 부가가치세법 제61조·제63조·제69조, 시행령 제111조 (2026년 12월 확인)
 */
(function (global) {
  'use strict';

  var VAT_RATE = 10; // 부가가치세율 10%

  var MODES = [
    { id: 'supply', name: '공급가액으로 계산' },
    { id: 'total', name: '부가세 포함 금액으로 계산' },
    { id: 'vat', name: '부가세액으로 계산' },
    { id: 'general', name: '일반과세자 신고 납부세액' },
    { id: 'simplified', name: '간이과세자 납부세액' }
  ];

  // 간이과세자 업종별 부가가치율 (부가가치세법 시행령 제111조 제2항, 2021.7.1. 이후)
  var VALUE_RATES = [
    { id: 'retail', name: '소매업·음식점업·재생용 재료수집 및 판매업', rate: 15 },
    { id: 'manufacture', name: '제조업·농업·임업·어업·소화물 전문 운송업', rate: 20 },
    { id: 'lodging', name: '숙박업', rate: 25 },
    { id: 'service30', name: '건설업·운수 및 창고업·정보통신업·그 밖의 서비스업', rate: 30 },
    { id: 'service40', name: '금융·보험, 전문·과학·기술, 사업시설관리·임대, 부동산 관련·임대업', rate: 40 }
  ];

  var SIMPLIFIED_EXEMPTION = 48000000; // 간이과세 납부의무 면제 기준 공급대가 (부가가치세법 제69조)
  var SIMPLIFIED_PURCHASE_RATE = 0.5; // 매입세금계산서 등 수취세액공제율 0.5%

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function validNonNegative(n) {
    return isFinite(n) && n >= 0;
  }

  /** 공급가액 → 부가세·합계 (순수 함수) */
  function fromSupply(supply) {
    if (!validNonNegative(supply)) return { error: '공급가액을 0 이상의 숫자로 입력하세요.' };
    var vat = supply * VAT_RATE / 100;
    return { mode: 'supply', supply: supply, vat: vat, total: supply + vat };
  }

  /** 부가세 포함 금액(합계) → 공급가액·부가세 (순수 함수) */
  function fromTotal(total) {
    if (!validNonNegative(total)) return { error: '부가세 포함 금액을 0 이상의 숫자로 입력하세요.' };
    var supply = total / (1 + VAT_RATE / 100);
    return { mode: 'total', total: total, supply: supply, vat: total - supply };
  }

  /** 부가세액 → 공급가액·합계 (순수 함수) */
  function fromVat(vat) {
    if (!validNonNegative(vat)) return { error: '부가세액을 0 이상의 숫자로 입력하세요.' };
    var supply = vat * 100 / VAT_RATE;
    return { mode: 'vat', vat: vat, supply: supply, total: supply + vat };
  }

  /** 일반과세자 신고 납부세액 (순수 함수) — 매출 공급가액·매입 공급가액 기준 */
  function generalReturn(salesSupply, purchaseSupply) {
    if (!validNonNegative(salesSupply)) return { error: '매출 공급가액을 0 이상의 숫자로 입력하세요.' };
    if (!validNonNegative(purchaseSupply)) return { error: '매입 공급가액을 0 이상의 숫자로 입력하세요.' };
    var salesTax = salesSupply * VAT_RATE / 100;
    var purchaseTax = purchaseSupply * VAT_RATE / 100;
    var payable = salesTax - purchaseTax;
    return {
      mode: 'general',
      salesSupply: salesSupply,
      purchaseSupply: purchaseSupply,
      salesTax: salesTax,
      purchaseTax: purchaseTax,
      payable: payable,
      refund: payable < 0
    };
  }

  /** 간이과세자 납부세액 (순수 함수) — 공급대가는 부가세 포함 금액 */
  function simplifiedReturn(supplyTotal, valueRate, purchaseTotal) {
    if (!validNonNegative(supplyTotal)) return { error: '연간 공급대가를 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(valueRate) || valueRate <= 0 || valueRate > 100) {
      return { error: '업종별 부가가치율은 0보다 크고 100 이하인 값이어야 합니다.' };
    }
    var pTotal = validNonNegative(purchaseTotal) ? purchaseTotal : 0;
    var salesTax = supplyTotal * valueRate / 100 * VAT_RATE / 100;
    var deduction = pTotal * SIMPLIFIED_PURCHASE_RATE / 100;
    var beforeExemption = Math.max(0, salesTax - deduction);
    var exempt = supplyTotal < SIMPLIFIED_EXEMPTION;
    return {
      mode: 'simplified',
      supplyTotal: supplyTotal,
      valueRate: valueRate,
      purchaseTotal: pTotal,
      salesTax: salesTax,
      deduction: deduction,
      payable: exempt ? 0 : beforeExemption,
      beforeExemption: beforeExemption,
      exempt: exempt
    };
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var mode = input.mode || 'supply';
    if (mode === 'supply') return fromSupply(toNumber(input.supply));
    if (mode === 'total') return fromTotal(toNumber(input.total));
    if (mode === 'vat') return fromVat(toNumber(input.vat));
    if (mode === 'general') return generalReturn(toNumber(input.sales), toNumber(input.purchase));
    if (mode === 'simplified') {
      var purchase = (input.purchase === '' || input.purchase === undefined || input.purchase === null) ? 0 : input.purchase;
      return simplifiedReturn(toNumber(input.supplyTotal), toNumber(input.valueRate), toNumber(purchase));
    }
    return { error: '계산 종류를 선택하세요.' };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 결과 요약 문장 (복사 버튼용) */
  function summaryText(r) {
    if (!r || r.error) return '';
    switch (r.mode) {
      case 'supply':
        return '공급가액 ' + fmtWon(r.supply) + ' → 부가세 ' + fmtWon(r.vat) + ' · 합계 ' + fmtWon(r.total);
      case 'total':
        return '부가세 포함 ' + fmtWon(r.total) + ' → 공급가액 ' + fmtWon(r.supply) + ' · 부가세 ' + fmtWon(r.vat);
      case 'vat':
        return '부가세 ' + fmtWon(r.vat) + ' → 공급가액 ' + fmtWon(r.supply) + ' · 합계 ' + fmtWon(r.total);
      case 'general':
        return '매출세액 ' + fmtWon(r.salesTax) + ' − 매입세액 ' + fmtWon(r.purchaseTax) + ' → ' +
          (r.refund ? '환급세액 ' : '납부세액 ') + fmtWon(Math.abs(r.payable));
      case 'simplified':
        return '간이과세 납부세액 ' + fmtWon(r.payable) +
          (r.exempt ? ' (공급대가 4,800만 원 미만 납부의무 면제)' : '') +
          ' · 공급대가 ' + fmtWon(r.supplyTotal) + ' × 부가가치율 ' + fmtPct(r.valueRate);
      default:
        return '';
    }
  }

  function render(r) {
    var box = document.getElementById('vat-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    switch (r.mode) {
      case 'supply':
        html += '<div class="result-badge free" id="result-badge">부가세 10%</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">부가세</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.vat) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">공급가액 ' + fmtWon(r.supply) + ' + 부가세 ' + fmtWon(r.vat) + ' = 합계 ' + fmtWon(r.total) + '</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">공급가액</div><div class="stat-value" id="out-supply">' + fmtWon(r.supply) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가세 (10%)</div><div class="stat-value" id="out-vat">' + fmtWon(r.vat) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">합계 (부가세 포함)</div><div class="stat-value" id="out-total">' + fmtWon(r.total) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>부가세</strong> = 공급가액 ' + fmtWon(r.supply) + ' × 10% = <strong>' + fmtWon(r.vat) + '</strong><br>' +
          '<strong>합계</strong> = 공급가액 ' + fmtWon(r.supply) + ' + 부가세 ' + fmtWon(r.vat) + ' = <strong>' + fmtWon(r.total) + '</strong></div>';
        break;

      case 'total':
        html += '<div class="result-badge free" id="result-badge">부가세 포함가 역산</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">공급가액</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.supply) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">부가세 포함 ' + fmtWon(r.total) + ' = 공급가액 ' + fmtWon(r.supply) + ' + 부가세 ' + fmtWon(r.vat) + '</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">공급가액</div><div class="stat-value" id="out-supply">' + fmtWon(r.supply) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가세</div><div class="stat-value" id="out-vat">' + fmtWon(r.vat) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">합계 (입력값)</div><div class="stat-value" id="out-total">' + fmtWon(r.total) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>공급가액</strong> = 합계 ' + fmtWon(r.total) + ' ÷ 1.1 = <strong>' + fmtWon(r.supply) + '</strong><br>' +
          '<strong>부가세</strong> = 합계 ' + fmtWon(r.total) + ' − 공급가액 ' + fmtWon(r.supply) + ' = <strong>' + fmtWon(r.vat) + '</strong> (합계 × 10/110)</div>';
        break;

      case 'vat':
        html += '<div class="result-badge free" id="result-badge">부가세액으로 역산</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">공급가액</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.supply) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">부가세 ' + fmtWon(r.vat) + '이면 공급가액은 ' + fmtWon(r.supply) + ', 합계는 ' + fmtWon(r.total) + '입니다</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">공급가액</div><div class="stat-value" id="out-supply">' + fmtWon(r.supply) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가세 (입력값)</div><div class="stat-value" id="out-vat">' + fmtWon(r.vat) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">합계</div><div class="stat-value" id="out-total">' + fmtWon(r.total) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>공급가액</strong> = 부가세 ' + fmtWon(r.vat) + ' × 10 = <strong>' + fmtWon(r.supply) + '</strong><br>' +
          '<strong>합계</strong> = 공급가액 ' + fmtWon(r.supply) + ' + 부가세 ' + fmtWon(r.vat) + ' = <strong>' + fmtWon(r.total) + '</strong></div>';
        break;

      case 'general': {
        var isRefund = r.refund;
        html += '<div class="result-badge ' + (isRefund ? 'free' : 'taxed') + '" id="result-badge">' + (isRefund ? '환급세액' : '납부세액') + '</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">' + (isRefund ? '환급 예상세액' : '납부 예상세액') + '</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(Math.abs(r.payable)) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">매출세액 ' + fmtWon(r.salesTax) + ' − 매입세액 ' + fmtWon(r.purchaseTax) + ' = ' +
          (isRefund ? '환급세액 ' : '납부세액 ') + fmtWon(Math.abs(r.payable)) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">매출세액 (매출 공급가액 × 10%)</div><div class="stat-value" id="out-sales-tax">' + fmtWon(r.salesTax) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">매입세액 (매입 공급가액 × 10%)</div><div class="stat-value" id="out-purchase-tax">' + fmtWon(r.purchaseTax) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">매출 공급가액</div><div class="stat-value" id="out-sales-supply">' + fmtWon(r.salesSupply) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">매입 공급가액</div><div class="stat-value" id="out-purchase-supply">' + fmtWon(r.purchaseSupply) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>매출세액</strong> = ' + fmtWon(r.salesSupply) + ' × 10% = ' + fmtWon(r.salesTax) + '<br>' +
          '<strong>매입세액</strong> = ' + fmtWon(r.purchaseSupply) + ' × 10% = ' + fmtWon(r.purchaseTax) + '<br>' +
          '<strong>' + (isRefund ? '환급세액' : '납부세액') + '</strong> = 매출세액 − 매입세액 = <strong>' + fmtWon(Math.abs(r.payable)) + '</strong>' +
          (isRefund ? ' (매입세액이 더 커서 환급으로 표시됩니다)' : '') + '</div>';
        html += '<div class="note-box" id="out-note">예정고지·예정신고 납부액, 세액공제(전자신고·신용카드매출전표 등), 가산세는 반영하지 않은 단순 계산입니다. 실제 신고서에서 확인하세요.</div>';
        break;
      }

      case 'simplified':
        html += '<div class="result-badge ' + (r.exempt ? 'free' : 'taxed') + '" id="result-badge">' + (r.exempt ? '납부의무 면제' : '간이과세 납부세액') + '</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">납부 예상세액</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.payable) + '</span>';
        html += '</div>';
        if (r.exempt) {
          html += '<p class="result-sub" id="out-summary">연간 공급대가 ' + fmtWon(r.supplyTotal) + '은 납부의무 면제 기준 4,800만 원 미만입니다. 계산상 세액 ' + fmtWon(r.beforeExemption) + '은 면제됩니다.</p>';
        } else {
          html += '<p class="result-sub" id="out-summary">공급대가 ' + fmtWon(r.supplyTotal) + ' × 부가가치율 ' + fmtPct(r.valueRate) + ' × 10% − 매입 공제 ' + fmtWon(r.deduction) + ' = ' + fmtWon(r.payable) + '</p>';
        }
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">매출세액 (공급대가 × 부가가치율 × 10%)</div><div class="stat-value" id="out-sales-tax">' + fmtWon(r.salesTax) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">매입 공제 (매입 공급대가 × 0.5%)</div><div class="stat-value" id="out-deduction">' + fmtWon(r.deduction) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">공제 전 납부세액</div><div class="stat-value" id="out-before-exemption">' + fmtWon(r.beforeExemption) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가가치율</div><div class="stat-value" id="out-value-rate">' + fmtPct(r.valueRate) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>매출세액</strong> = ' + fmtWon(r.supplyTotal) + ' × ' + fmtPct(r.valueRate) + ' × 10% = ' + fmtWon(r.salesTax) + '<br>' +
          '<strong>매입 공제</strong> = ' + fmtWon(r.purchaseTotal) + ' × 0.5% = ' + fmtWon(r.deduction) + '<br>' +
          '<strong>납부세액</strong> = ' + fmtWon(r.salesTax) + ' − ' + fmtWon(r.deduction) + ' = <strong>' + fmtWon(r.beforeExemption) + '</strong>' +
          (r.exempt ? ' → 공급대가 4,800만 원 미만으로 납부의무 면제' : '') + '</div>';
        html += '<div class="note-box" id="out-note">공제액이 매출세액보다 커도 남는 금액은 환급되지 않고 0원으로 처리합니다. 예정부과 기납부세액·전자신고 세액공제·가산세는 반영하지 않았습니다.</div>';
        break;
    }
    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 금액은 원 단위로 반올림해 표시합니다.</div>';
    window.MOA_RESULT_DATA = function () {
      var d;
      if (r.mode === 'supply') {
        d = {
          subtitle: '공급가액 ' + fmtWon(r.supply) + ' · 부가세 10%',
          main: { label: '부가세', value: fmtWon(r.vat), note: '합계 ' + fmtWon(r.total) },
          items: [
            { label: '공급가액', value: fmtWon(r.supply) },
            { label: '부가세', value: fmtWon(r.vat) },
            { label: '합계 (부가세 포함)', value: fmtWon(r.total), emphasis: true }
          ]
        };
      } else if (r.mode === 'total') {
        d = {
          subtitle: '부가세 포함 ' + fmtWon(r.total) + ' 역산',
          main: { label: '공급가액', value: fmtWon(r.supply), note: '부가세 ' + fmtWon(r.vat) },
          items: [
            { label: '공급가액', value: fmtWon(r.supply), emphasis: true },
            { label: '부가세', value: fmtWon(r.vat) },
            { label: '합계', value: fmtWon(r.total) }
          ]
        };
      } else if (r.mode === 'vat') {
        d = {
          subtitle: '부가세액 ' + fmtWon(r.vat) + ' 역산',
          main: { label: '공급가액', value: fmtWon(r.supply), note: '합계 ' + fmtWon(r.total) },
          items: [
            { label: '공급가액', value: fmtWon(r.supply), emphasis: true },
            { label: '부가세', value: fmtWon(r.vat) },
            { label: '합계', value: fmtWon(r.total) }
          ]
        };
      } else if (r.mode === 'general') {
        d = {
          subtitle: '매출 공급가액 ' + fmtWon(r.salesSupply) + ' · 매입 공급가액 ' + fmtWon(r.purchaseSupply),
          main: { label: r.refund ? '환급 예상세액' : '납부 예상세액', value: fmtWon(Math.abs(r.payable)), note: '매출세액 ' + fmtWon(r.salesTax) + ' − 매입세액 ' + fmtWon(r.purchaseTax) },
          items: [
            { label: '공급가액 (매출)', value: fmtWon(r.salesSupply) },
            { label: '매출세액', value: fmtWon(r.salesTax) },
            { label: '매입세액', value: fmtWon(r.purchaseTax) },
            { label: r.refund ? '환급세액' : '납부세액', value: fmtWon(Math.abs(r.payable)), emphasis: true }
          ]
        };
      } else {
        d = {
          subtitle: '공급대가 ' + fmtWon(r.supplyTotal) + ' · 부가가치율 ' + fmtPct(r.valueRate) + (r.exempt ? ' · 납부의무 면제' : ''),
          main: { label: '납부 예상세액', value: fmtWon(r.payable), note: r.exempt ? '공급대가 4,800만 원 미만 면제' : '매출세액 ' + fmtWon(r.salesTax) + ' − 매입 공제 ' + fmtWon(r.deduction) },
          items: [
            { label: '공급대가', value: fmtWon(r.supplyTotal) },
            { label: '매출세액', value: fmtWon(r.salesTax) },
            { label: '매입 공제', value: fmtWon(r.deduction) },
            { label: '납부세액', value: fmtWon(r.payable), emphasis: true }
          ]
        };
      }
      d.toolId = 'vat-calculator';
      d.title = '부가세 계산기';
      d.footnote = '참고용 추정치 · 실제 신고 세액과 다를 수 있습니다';
      return d;
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('vat-form');
    if (!form) return;
    var modeSel = document.getElementById('vat-mode');
    if (!modeSel) return;

    var panels = form.querySelectorAll('[data-mode-panel]');
    var resetBtn = document.getElementById('vat-reset');
    var exampleBtn = document.getElementById('vat-example');
    var copyBtn = document.getElementById('vat-copy');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      supply: { 'vat-supply': '1000000' },
      total: { 'vat-total': '1100000' },
      vat: { 'vat-only': '100000' },
      general: { 'vat-sales': '30000000', 'vat-purchase': '12000000' },
      simplified: { 'vat-simp-sales': '60000000', 'vat-simp-industry': 'retail', 'vat-simp-purchase': '10000000' }
    };

    var ZERO = {
      supply: { label: '부가세', value: '0원', hint: '공급가액을 입력하면 부가세와 합계를 바로 계산합니다.',
        stats: [['공급가액', '0원'], ['부가세', '0원'], ['합계 (부가세 포함)', '0원']] },
      total: { label: '공급가액', value: '0원', hint: '부가세 포함 금액을 입력하면 공급가액과 부가세를 역산합니다.',
        stats: [['공급가액', '0원'], ['부가세', '0원'], ['합계', '0원']] },
      vat: { label: '공급가액', value: '0원', hint: '부가세액을 입력하면 공급가액과 합계를 역산합니다.',
        stats: [['공급가액', '0원'], ['부가세', '0원'], ['합계', '0원']] },
      general: { label: '납부 예상세액', value: '0원', hint: '매출·매입 공급가액을 입력하면 납부(환급) 세액을 계산합니다.',
        stats: [['매출세액', '0원'], ['매입세액', '0원'], ['납부세액', '0원']] },
      simplified: { label: '납부 예상세액', value: '0원', hint: '연간 공급대가를 입력하면 간이과세 납부세액을 계산합니다.',
        stats: [['매출세액', '0원'], ['매입 공제', '0원'], ['납부세액', '0원']] }
    };

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function showPanel(mode) {
      Array.prototype.forEach.call(panels, function (p) {
        var on = p.getAttribute('data-mode-panel') === mode;
        p.hidden = !on;
      });
    }

    function simplifyPanel() {
      var panel = form.querySelector('[data-mode-panel="simplified"]');
      return panel ? panel : null;
    }

    function readInputs() {
      var mode = modeSel.value;
      if (mode === 'supply') return { mode: mode, supply: document.getElementById('vat-supply').value };
      if (mode === 'total') return { mode: mode, total: document.getElementById('vat-total').value };
      if (mode === 'vat') return { mode: mode, vat: document.getElementById('vat-only').value };
      if (mode === 'general') {
        var purchaseEl = document.getElementById('vat-purchase');
        var purchaseVal = purchaseEl ? purchaseEl.value : '';
        return { mode: mode, sales: document.getElementById('vat-sales').value, purchase: purchaseVal.trim() === '' ? '0' : purchaseVal };
      }
      if (mode === 'simplified') {
        var industrySel = document.getElementById('vat-simp-industry');
        var rate = 15;
        if (industrySel) {
          for (var i = 0; i < VALUE_RATES.length; i++) {
            if (VALUE_RATES[i].id === industrySel.value) rate = VALUE_RATES[i].rate;
          }
        }
        var simpPurchaseEl = document.getElementById('vat-simp-purchase');
        var simpPurchaseVal = simpPurchaseEl ? simpPurchaseEl.value : '';
        return {
          mode: mode,
          supplyTotal: document.getElementById('vat-simp-sales').value,
          valueRate: rate,
          purchase: simpPurchaseVal.trim() === '' ? '0' : simpPurchaseVal
        };
      }
      return { mode: mode };
    }

    var lastResult = null;

    function calculate() {
      var input = readInputs();
      var need = input.mode === 'supply' ? input.supply
        : input.mode === 'total' ? input.total
        : input.mode === 'vat' ? input.vat
        : input.mode === 'general' ? input.sales
        : input.supplyTotal;
      if (String(need === undefined || need === null ? '' : need).trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('vat-result'), ZERO[input.mode] || ZERO.supply);
        return;
      }
      var r = compute(input);
      lastResult = r;
      render(r);
    }

    function applyDefaults(mode) {
      var d = DEFAULTS[mode] || {};
      Object.keys(d).forEach(function (id) { setField(id, d[id]); });
    }

    modeSel.addEventListener('change', function () {
      showPanel(modeSel.value);
      calculate();
    });

    form.addEventListener('input', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        modeSel.value = 'supply';
        showPanel('supply');
        calculate();
      });
    }

    if (exampleBtn) {
      exampleBtn.addEventListener('click', function () {
        applyDefaults(modeSel.value);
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

    showPanel(modeSel.value);
    calculate();
  }

  global.MoaVat = {
    VAT_RATE: VAT_RATE,
    MODES: MODES,
    VALUE_RATES: VALUE_RATES,
    SIMPLIFIED_EXEMPTION: SIMPLIFIED_EXEMPTION,
    fromSupply: fromSupply,
    fromTotal: fromTotal,
    fromVat: fromVat,
    generalReturn: generalReturn,
    simplifiedReturn: simplifiedReturn,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
