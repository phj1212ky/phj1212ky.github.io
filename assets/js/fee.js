/*
 * 마켓 판매 수수료 · 순수익 · 마진 계산기 (fee.js)
 *
 * 프리셋 요율은 각 플랫폼 공개 안내를 바탕으로 2026-12에 확인한 값이며,
 * 모두 '부가세 포함 실제 차감률(%)' 기준입니다. 정책은 바뀔 수 있으니
 * 판매 전 판매자센터에서 한 번 더 확인하세요.
 */
(function (global) {
  'use strict';

  var PRESETS = [
    {
      id: 'smartstore-general-basic',
      group: '국내 마켓',
      name: '스마트스토어 · 일반 등급 (기본 3%)',
      productRate: 6.63,
      shippingRate: 3.63,
      fixedFee: 0,
      note: '주문관리(네이버페이) 수수료 3.63% + 판매수수료 3% (VAT 포함). 연매출 30억 이상·신규 사업자에 적용되는 일반 등급 기준이며 2025년 6월 2일 개편 이후 체계입니다. 배송비에는 주문관리 수수료만 부과됩니다.'
    },
    {
      id: 'smartstore-general-marketing',
      group: '국내 마켓',
      name: '스마트스토어 · 일반 등급 (마케팅 1%)',
      productRate: 4.63,
      shippingRate: 3.63,
      fixedFee: 0,
      note: '주문관리 3.63% + 판매자 마케팅 수수료 1% (VAT 포함). 네이버 광고나 마케팅 링크를 통해 유입된 주문에 적용됩니다.'
    },
    {
      id: 'smartstore-small-basic',
      group: '국내 마켓',
      name: '스마트스토어 · 영세 등급 (기본 3%)',
      productRate: 4.98,
      shippingRate: 1.98,
      fixedFee: 0,
      note: '주문관리 1.98%(연매출 3억 원 이하 영세 등급) + 판매수수료 3% (VAT 포함).'
    },
    {
      id: 'smartstore-small-marketing',
      group: '국내 마켓',
      name: '스마트스토어 · 영세 등급 (마케팅 1%)',
      productRate: 2.98,
      shippingRate: 1.98,
      fixedFee: 0,
      note: '주문관리 1.98% + 판매자 마케팅 수수료 1% (VAT 포함).'
    },
    {
      id: 'bunjang-normal',
      group: '국내 마켓',
      name: '번개장터 · 일반상점',
      productRate: 6,
      shippingRate: 3.5,
      fixedFee: 0,
      note: '상품 수수료 6% (2025년 9월 17일 이후 결제분). 배송비를 따로 받으면 배송비 3.5%. 번개머니로 정산받으면 상품가의 2.5%를 추가 적립해 주지만, 인출하면 적립분이 소멸합니다.'
    },
    {
      id: 'bunjang-pro-card',
      group: '국내 마켓',
      name: '번개장터 · 프로상점 (트레이딩 카드·의류 10%)',
      productRate: 10,
      shippingRate: 3.5,
      fixedFee: 0,
      note: '트레이딩 카드·남성/여성 의류·도서/티켓/문구·그 외 카테고리 10%. 배송비 별도 상품은 배송비 3.5%.'
    },
    {
      id: 'bunjang-pro-sale',
      group: '국내 마켓',
      name: '번개장터 · 프로상점 (신발·가방 등 6% 프로모션)',
      productRate: 6,
      shippingRate: 3.5,
      fixedFee: 0,
      note: '신발·가방/지갑·시계·쥬얼리·패션 액세서리·스포츠/레저는 기본 8%이지만 프로모션으로 6%가 적용 중입니다. 프로모션은 예고 없이 바뀔 수 있습니다.'
    },
    {
      id: 'bunjang-pro-digital',
      group: '국내 마켓',
      name: '번개장터 · 프로상점 (디지털·가전 6%)',
      productRate: 6,
      shippingRate: 3.5,
      fixedFee: 0,
      note: '디지털·가전제품·차량/오토바이 카테고리 6%.'
    },
    {
      id: 'kream-level1',
      group: '국내 마켓',
      name: '크림(KREAM) · Level 1 (등급 수수료 6.0%)',
      productRate: 6.6,
      shippingRate: 0,
      fixedFee: 2750,
      note: '기본수수료 2,500원 + 등급 수수료 6.0%(VAT 별도)에 부가세 10%를 반영해 고정 2,750원 + 6.6%로 계산합니다. Level 1은 전월 정산금액 150만 원 미만입니다. 검수센터로 보내는 배송비는 판매자 부담으로 별도입니다.'
    },
    {
      id: 'kream-level5',
      group: '국내 마켓',
      name: '크림(KREAM) · Level 5 (등급 수수료 5.5%)',
      productRate: 6.05,
      shippingRate: 0,
      fixedFee: 2750,
      note: '전월 정산금액 6,000만 원 이상 등급. 기본수수료 2,500원 + 등급 수수료 5.5%(VAT 별도) → 부가세 포함 고정 2,750원 + 6.05%. 수수료는 VAT 포함 최대 30만 원까지 적용됩니다.'
    },
    {
      id: 'coupang-hobby',
      group: '국내 마켓',
      name: '쿠팡 마켓플레이스 · 완구/취미·패션 등 (10.8%)',
      productRate: 11.88,
      shippingRate: 3.3,
      fixedFee: 0,
      note: '표시 요율 10.8%는 VAT 별도라 VAT 포함 11.88%로 계산합니다. 배송비 3%+VAT(3.3%). 배송비를 뺀 월 매출이 100만 원 이상이면 월 서비스 이용료 55,000원(부가세 포함)이 별도로 붙습니다.'
    },
    {
      id: 'coupang-digital',
      group: '국내 마켓',
      name: '쿠팡 마켓플레이스 · 가전디지털 (7.8%)',
      productRate: 8.58,
      shippingRate: 3.3,
      fixedFee: 0,
      note: '가전디지털 기본 7.8%+VAT → 8.58%. 카테고리마다 요율이 달라 쿠팡윙(WING)에서 내 카테고리 요율을 확인하세요.'
    },
    {
      id: 'daangn',
      group: '국내 마켓',
      name: '당근마켓 (판매자 수수료 0%)',
      productRate: 0,
      shippingRate: 0,
      fixedFee: 0,
      note: '판매자 수수료가 없습니다. 택배 바로구매의 당근페이 안심결제 이용료(3.3%)는 구매자가 부담합니다.'
    },
    {
      id: 'ebay-trading',
      group: '해외 마켓',
      name: 'eBay · 트레이딩 카드·수집품 (미국)',
      productRate: 14.7,
      shippingRate: 14.7,
      fixedFee: 0,
      note: 'Final value fee 13.25% + 한국 등록 셀러 국제수수료 1.45%. 주문당 $0.40(약 600원)이 별도이고, $7,500 초과분에는 2.35%가 적용됩니다. 배송비에도 같은 요율이 부과됩니다.'
    },
    {
      id: 'ebay-general',
      group: '해외 마켓',
      name: 'eBay · 대부분 카테고리 (미국)',
      productRate: 15.05,
      shippingRate: 15.05,
      fixedFee: 0,
      note: 'Final value fee 13.6% (2025년 2월 14일 개편) + 한국 셀러 국제수수료 1.45%. 주문당 $0.40 별도. 카테고리에 따라 요율이 다릅니다.'
    },
    {
      id: 'custom',
      group: '직접 입력',
      name: '직접 입력',
      productRate: 0,
      shippingRate: 0,
      fixedFee: 0,
      note: '아래 ‘수수료 상세 설정’에서 상품 수수료율·배송비 수수료율·고정 수수료를 직접 입력하세요.'
    }
  ];

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function numOr(value, fallback) {
    var n = toNumber(value);
    return isFinite(n) ? n : fallback;
  }

  /**
   * 수수료·순이익 계산 (순수 함수)
   * input: { price, shipping, cost, shippingCost, otherCost,
   *          productRate, shippingRate, fixedFee, targetMargin }
   */
  function computeFee(input) {
    input = input || {};
    var price = toNumber(input.price);
    var shipping = numOr(input.shipping === '' ? 0 : input.shipping, NaN);
    var cost = numOr(input.cost === '' ? 0 : input.cost, NaN);
    var shippingCost = numOr(input.shippingCost === '' ? 0 : input.shippingCost, NaN);
    var otherCost = numOr(input.otherCost === '' ? 0 : input.otherCost, NaN);
    var productRate = numOr(input.productRate === '' ? 0 : input.productRate, NaN);
    var shippingRate = numOr(input.shippingRate === '' ? 0 : input.shippingRate, NaN);
    var fixedFee = numOr(input.fixedFee === '' ? 0 : input.fixedFee, NaN);
    var targetMargin = numOr(input.targetMargin === '' ? 0 : input.targetMargin, NaN);

    if (!isFinite(price) || price < 0) return { error: '판매가(원)를 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(shipping) || shipping < 0) return { error: '배송비(원)를 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(cost) || cost < 0) return { error: '매입원가(원)를 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(shippingCost) || shippingCost < 0) return { error: '실제 배송비(원)를 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(otherCost) || otherCost < 0) return { error: '기타 비용(원)을 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(productRate) || productRate < 0 || productRate > 100) return { error: '상품 수수료율(%)은 0~100 사이로 입력하세요.' };
    if (!isFinite(shippingRate) || shippingRate < 0 || shippingRate > 100) return { error: '배송비 수수료율(%)은 0~100 사이로 입력하세요.' };
    if (!isFinite(fixedFee) || fixedFee < 0) return { error: '고정 수수료(원)는 0 이상으로 입력하세요.' };
    if (!isFinite(targetMargin) || targetMargin < 0 || targetMargin >= 100) return { error: '목표 마진율(%)은 0 이상 100 미만으로 입력하세요.' };

    var productFee = price * (productRate / 100);
    var shippingFee = shipping * (shippingRate / 100);
    var feeTotal = productFee + shippingFee + fixedFee;
    var revenue = price + shipping;
    var settlement = revenue - feeTotal;
    var totalCost = cost + shippingCost + otherCost;
    var profit = settlement - totalCost;
    var marginPct = price > 0 ? (profit / price) * 100 : 0;
    var feeRateEffective = price > 0 ? (feeTotal / price) * 100 : 0;

    function profitAt(p) {
      return p * (1 - productRate / 100) + shipping * (1 - shippingRate / 100) - fixedFee - totalCost;
    }

    // 손익분기 판매가: P(1 - r) + S(1 - rs) - F - 비용 = 0
    var fixedBurden = fixedFee + totalCost - shipping * (1 - shippingRate / 100);
    var netPerWon = 1 - productRate / 100;
    var breakEvenPrice = null;
    if (netPerWon > 0) {
      breakEvenPrice = Math.max(0, fixedBurden / netPerWon);
    }

    // 목표 마진율 m 달성 판매가: P(1 - r - m) = fixedBurden
    var targetDenom = 1 - productRate / 100 - targetMargin / 100;
    var targetFeasible = targetDenom > 0;
    var targetPrice = null;
    var targetProfit = null;
    if (targetFeasible) {
      var rawTarget = fixedBurden / targetDenom;
      if (rawTarget < 0) rawTarget = 0;
      targetPrice = Math.ceil(rawTarget / 100 - 1e-9) * 100;
      targetProfit = profitAt(targetPrice);
    }

    return {
      error: null,
      price: price,
      shipping: shipping,
      cost: cost,
      shippingCost: shippingCost,
      otherCost: otherCost,
      productRate: productRate,
      shippingRate: shippingRate,
      fixedFee: fixedFee,
      targetMargin: targetMargin,
      productFee: productFee,
      shippingFee: shippingFee,
      feeTotal: feeTotal,
      revenue: revenue,
      settlement: settlement,
      totalCost: totalCost,
      profit: profit,
      marginPct: marginPct,
      feeRateEffective: feeRateEffective,
      breakEvenPrice: breakEvenPrice,
      targetPrice: targetPrice,
      targetProfit: targetProfit,
      targetFeasible: targetFeasible
    };
  }

  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtRate(n) {
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('fee-form');
    if (!form) return;

    var el = {
      channel: document.getElementById('channel'),
      presetNote: document.getElementById('preset-note'),
      price: document.getElementById('price'),
      shipping: document.getElementById('ship-fee'),
      cost: document.getElementById('cost'),
      shippingCost: document.getElementById('ship-cost'),
      otherCost: document.getElementById('other-cost'),
      productRate: document.getElementById('product-rate'),
      shippingRate: document.getElementById('ship-rate'),
      fixedFee: document.getElementById('fixed-fee'),
      targetMargin: document.getElementById('target-margin'),
      reset: document.getElementById('fee-reset'),
      result: document.getElementById('fee-result')
    };

    function applyPreset(selectPreset) {
      var preset = presetById(el.channel.value) || presetById('custom');
      if (preset.id !== 'custom' || selectPreset) {
        el.productRate.value = String(preset.productRate);
        el.shippingRate.value = String(preset.shippingRate);
        el.fixedFee.value = String(preset.fixedFee);
      }
      el.presetNote.textContent = preset.note;
    }

    function onDetailEdit() {
      if (el.channel.value !== 'custom') {
        el.channel.value = 'custom';
        var custom = presetById('custom');
        if (custom) el.presetNote.textContent = custom.note;
      }
    }

    function render(r) {
      var box = el.result;
      if (!box) return;
      if (r.error) {
        window.MOA_RESULT_DATA = null;
        box.innerHTML = '<div class="result-badge error">입력 확인</div><p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
        return;
      }

      var profitClass = r.profit < 0 ? ' neg' : (r.profit > 0 ? ' pos' : '');
      var html = '';
      html += '<div class="result-main">';
      html += '  <span class="result-label">예상 순이익</span>';
      html += '  <span class="result-value' + profitClass + '" id="out-profit">' + fmtWon(r.profit) + '</span>';
      html += '</div>';
      html += '<p class="result-sub" id="out-summary">판매가 ' + fmtWon(r.price) + ' 기준 마진율 ' + fmtPct(r.marginPct) + ' · 정산금 ' + fmtWon(r.settlement) + '</p>';

      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">총 수수료</div><div class="stat-value" id="out-fee-total">' + fmtWon(r.feeTotal) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">정산금</div><div class="stat-value" id="out-settlement">' + fmtWon(r.settlement) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">마진율</div><div class="stat-value" id="out-margin">' + fmtPct(r.marginPct) + '</div></div>';
      html += '</div>';

      html += '<div class="calc-formula" id="out-formula">';
      html += '  <strong>총 수수료</strong> = 판매가 ' + fmtWon(r.price) + ' × ' + fmtRate(r.productRate) + '% + 배송비 ' + fmtWon(r.shipping) + ' × ' + fmtRate(r.shippingRate) + '% + 고정 ' + fmtWon(r.fixedFee) + ' = <strong>' + fmtWon(r.feeTotal) + '</strong><br>';
      html += '  <strong>순이익</strong> = 정산금 ' + fmtWon(r.settlement) + ' − 매입원가 ' + fmtWon(r.cost) + ' − 실제 배송비 ' + fmtWon(r.shippingCost) + ' − 기타 비용 ' + fmtWon(r.otherCost) + ' = <strong>' + fmtWon(r.profit) + '</strong>';
      html += '</div>';

      html += '<div class="table-wrap"><table class="data">';
      html += '  <tr><th>판매가</th><td id="cell-price">' + fmtWon(r.price) + '</td></tr>';
      html += '  <tr><th>구매자 결제 배송비</th><td>' + fmtWon(r.shipping) + '</td></tr>';
      html += '  <tr><th>상품 수수료 (' + fmtRate(r.productRate) + '%)</th><td id="cell-product-fee">' + fmtWon(r.productFee) + '</td></tr>';
      html += '  <tr><th>배송비 수수료 (' + fmtRate(r.shippingRate) + '%)</th><td id="cell-shipping-fee">' + fmtWon(r.shippingFee) + '</td></tr>';
      html += '  <tr><th>고정 수수료</th><td>' + fmtWon(r.fixedFee) + '</td></tr>';
      html += '  <tr><th>수수료 합계</th><td id="cell-fee-total">' + fmtWon(r.feeTotal) + '</td></tr>';
      html += '  <tr class="total"><th>정산금 (받는 돈)</th><td id="cell-settlement">' + fmtWon(r.settlement) + '</td></tr>';
      html += '  <tr><th>매입원가</th><td>' + fmtWon(r.cost) + '</td></tr>';
      html += '  <tr><th>실제 배송비</th><td>' + fmtWon(r.shippingCost) + '</td></tr>';
      html += '  <tr><th>기타 비용</th><td>' + fmtWon(r.otherCost) + '</td></tr>';
      html += '  <tr class="total"><th>순이익</th><td id="cell-profit">' + fmtWon(r.profit) + '</td></tr>';
      html += '  <tr><th>마진율 (판매가 기준)</th><td id="cell-margin">' + fmtPct(r.marginPct) + '</td></tr>';
      html += '</table></div>';

      html += '<div class="stat-grid">';
      if (r.targetFeasible && r.targetPrice !== null) {
        html += '  <div class="stat"><div class="stat-label">목표 마진 ' + fmtRate(r.targetMargin) + '% 달성 판매가</div><div class="stat-value" id="out-target-price">' + fmtWon(r.targetPrice) + '</div><div class="hint">이 판매가의 예상 순이익 ' + fmtWon(r.targetProfit) + '</div></div>';
      } else {
        html += '  <div class="stat"><div class="stat-label">목표 마진 ' + fmtRate(r.targetMargin) + '% 달성 판매가</div><div class="stat-value" id="out-target-price">계산 불가</div><div class="hint">목표 마진율이 상품 수수료율(' + fmtRate(r.productRate) + '%) 이상이면 판매가를 올려도 달성할 수 없습니다.</div></div>';
      }
      if (r.breakEvenPrice !== null) {
        html += '  <div class="stat"><div class="stat-label">손익분기 판매가</div><div class="stat-value" id="out-breakeven">' + fmtWon(Math.ceil(r.breakEvenPrice - 1e-9)) + '</div><div class="hint">이 가격 이상이면 이익</div></div>';
      } else {
        html += '  <div class="stat"><div class="stat-label">손익분기 판매가</div><div class="stat-value" id="out-breakeven">계산 불가</div></div>';
      }
      html += '</div>';

      html += '<div class="note-box" id="out-note">수수료율은 선택한 채널의 부가세 포함 실제 차감률을 기준으로 한 추정치입니다. 광고비·반품·교환 비용, 소득세·부가세 신고는 별도로 반영하세요.</div>';

      window.MOA_RESULT_DATA = function () {
        return {
          toolId: 'fee-calculator',
          title: '마켓 판매 수수료·순수익 계산기',
          subtitle: '판매가 ' + fmtWon(r.price) + ' · 수수료율 ' + fmtRate(r.productRate) + '% · 원가 ' + fmtWon(r.cost),
          main: { label: '순이익', value: fmtWon(r.profit), note: '마진율 ' + fmtPct(r.marginPct) + ' · 정산금 ' + fmtWon(r.settlement) },
          items: [
            { label: '판매 수수료', value: fmtWon(r.productFee) },
            { label: '배송비', value: fmtWon(r.shipping) },
            { label: '마진율', value: fmtPct(r.marginPct) },
            { label: '순이익', value: fmtWon(r.profit), emphasis: true }
          ],
          footnote: '참고용 추정치 · 광고비·반품 비용·세금은 별도입니다'
        };
      };
      box.innerHTML = html;
    }

    function calculate() {
      if (String(el.price ? el.price.value : '').trim() === '') {
        window.MOA_RESULT_DATA = null;
        MoaZero.show(el.result, {
          label: '예상 순이익',
          value: '0원',
          hint: '판매가를 입력하면 선택한 채널의 수수료와 예상 순이익을 바로 계산합니다.',
          stats: [['총 수수료', '0원'], ['정산금', '0원'], ['마진율', '0%']]
        });
        return;
      }
      var r = computeFee({
        price: el.price.value,
        shipping: el.shipping.value,
        cost: el.cost.value,
        shippingCost: el.shippingCost.value,
        otherCost: el.otherCost.value,
        productRate: el.productRate.value,
        shippingRate: el.shippingRate.value,
        fixedFee: el.fixedFee.value,
        targetMargin: el.targetMargin.value
      });
      render(r);
    }

    el.channel.addEventListener('change', function () {
      applyPreset(true);
      calculate();
    });

    [el.productRate, el.shippingRate, el.fixedFee].forEach(function (input) {
      input.addEventListener('input', function () {
        onDetailEdit();
        calculate();
      });
    });

    form.addEventListener('input', function (e) {
      if (e.target === el.productRate || e.target === el.shippingRate || e.target === el.fixedFee) return;
      calculate();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (el.reset) {
      el.reset.addEventListener('click', function () {
        form.reset();
        el.channel.value = 'smartstore-general-basic';
        applyPreset(true);
        calculate();
      });
    }

    // 초기 상태: 프리셋 값 반영
    applyPreset(true);
    calculate();
  }

  global.MoaFee = {
    computeFee: computeFee,
    PRESETS: PRESETS
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
