/*
 * 해외직구 관부가세 계산기 (customs.js)
 *
 * 계산 기준 (관세청 안내, 2026-12 확인):
 *  - 목록통관 면세 한도: 물품가격 미화 150달러 이하, 미국 발송 목록통관 물품은 200달러 이하
 *  - 수입신고(일반통관) 대상: 150달러 이하 면세, 초과 시 총과세가격(물품가+국제운송비+보험료)에 과세
 *  - 관세 = 과세가격 x 관세율, 부가세 = (과세가격 + 관세) x 10%
 *  - 물품가격 = 물품대금 + 발송국 내 세금·내륙운임·보험료 (한국행 국제운송비·보험료는 명백히 구분되면 제외)
 */
(function (global) {
  'use strict';

  var VAT_RATE = 10;
  var THRESHOLD_STANDARD = 150; // 미화 달러, 그 외 국가 목록통관 및 일반통관
  var THRESHOLD_US = 200; // 미화 달러, 미국 발송 목록통관

  var CATEGORIES = [
    { id: 'clothing', label: '의류 · 잡화', dutyRate: 13, restricted: false, highValueTax: false },
    { id: 'shoes', label: '신발', dutyRate: 13, restricted: false, highValueTax: false },
    { id: 'bag', label: '가방 · 지갑', dutyRate: 8, restricted: false, highValueTax: true },
    { id: 'watch', label: '시계', dutyRate: 8, restricted: false, highValueTax: true },
    { id: 'cosmetics', label: '화장품 · 향수', dutyRate: 6.5, restricted: false, highValueTax: false },
    { id: 'toys', label: '완구 · 피규어 · 레고', dutyRate: 8, restricted: false, highValueTax: false },
    { id: 'sports', label: '스포츠 · 아웃도어 용품', dutyRate: 8, restricted: false, highValueTax: false },
    { id: 'household', label: '주방 · 생활용품 · 소형가전', dutyRate: 8, restricted: false, highValueTax: false },
    { id: 'it', label: '스마트폰 · 노트북 · 태블릿 · 이어폰 등 IT기기 (0%)', dutyRate: 0, restricted: false, highValueTax: false },
    { id: 'supplements', label: '건강기능식품 · 식품 (목록통관 불가)', dutyRate: 8, restricted: true, highValueTax: false },
    { id: 'books', label: '서적 · 만화 (관세 0% · 부가세 면제)', dutyRate: 0, restricted: false, highValueTax: false, vatExempt: true },
    { id: 'etc', label: '기타 일반 상품', dutyRate: 8, restricted: false, highValueTax: false },
    { id: 'custom', label: '직접 입력', dutyRate: null, restricted: false, highValueTax: false }
  ];

  function categoryById(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return CATEGORIES[CATEGORIES.length - 1];
  }

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  /**
   * 관부가세 계산 (순수 함수)
   * input: { goodsUsd, shippingUsd, insuranceUsd, exchangeRate, country: 'us'|'other',
   *          restricted: boolean, dutyRate: number(%), vatExempt: boolean }
   */
  function compute(input) {
    input = input || {};
    var goodsUsd = toNumber(input.goodsUsd);
    var shippingUsd = toNumber(input.shippingUsd === undefined || input.shippingUsd === '' ? 0 : input.shippingUsd);
    var insuranceUsd = toNumber(input.insuranceUsd === undefined || input.insuranceUsd === '' ? 0 : input.insuranceUsd);
    var exchangeRate = toNumber(input.exchangeRate);
    var dutyRate = toNumber(input.dutyRate);
    var country = input.country === 'us' ? 'us' : 'other';
    var restricted = !!input.restricted;
    var vatExempt = !!input.vatExempt;

    if (!isFinite(goodsUsd) || goodsUsd < 0) {
      return { error: '물품가(USD)를 0 이상의 숫자로 입력하세요.' };
    }
    if (!isFinite(shippingUsd) || shippingUsd < 0) {
      return { error: '국제 운송비·보험료(USD)를 0 이상의 숫자로 입력하세요.' };
    }
    if (!isFinite(insuranceUsd) || insuranceUsd < 0) {
      return { error: '보험료(USD)를 0 이상의 숫자로 입력하세요.' };
    }
    if (!isFinite(exchangeRate) || exchangeRate <= 0) {
      return { error: '적용 환율(원/달러)을 0보다 큰 숫자로 입력하세요.' };
    }
    if (!isFinite(dutyRate) || dutyRate < 0 || dutyRate > 100) {
      return { error: '관세율(%)은 0~100 사이의 숫자로 입력하세요.' };
    }

    var threshold = country === 'us' && !restricted ? THRESHOLD_US : THRESHOLD_STANDARD;
    var dutiable = goodsUsd > threshold + 1e-9;

    var goodsKrw = goodsUsd * exchangeRate;
    var shippingKrw = shippingUsd * exchangeRate;
    var insuranceKrw = insuranceUsd * exchangeRate;

    if (!dutiable) {
      return {
        error: null,
        country: country,
        restricted: restricted,
        threshold: threshold,
        dutiable: false,
        goodsUsd: goodsUsd,
        shippingUsd: shippingUsd,
        insuranceUsd: insuranceUsd,
        exchangeRate: exchangeRate,
        goodsKrw: goodsKrw,
        shippingKrw: shippingKrw,
        insuranceKrw: insuranceKrw,
        taxableBaseUsd: 0,
        taxableBaseKrw: 0,
        dutyRate: dutyRate,
        duty: 0,
        vat: 0,
        totalTax: 0,
        totalSpendKrw: goodsKrw + shippingKrw + insuranceKrw,
        effectiveRatePct: 0,
        vatExempt: vatExempt
      };
    }

    var taxableBaseUsd = goodsUsd + shippingUsd + insuranceUsd;
    var taxableBaseKrw = taxableBaseUsd * exchangeRate;
    var duty = taxableBaseKrw * (dutyRate / 100);
    var vatBase = taxableBaseKrw + duty;
    var vat = vatExempt ? 0 : vatBase * (VAT_RATE / 100);
    var totalTax = duty + vat;

    return {
      error: null,
      country: country,
      restricted: restricted,
      threshold: threshold,
      dutiable: true,
      goodsUsd: goodsUsd,
      shippingUsd: shippingUsd,
      insuranceUsd: insuranceUsd,
      exchangeRate: exchangeRate,
      goodsKrw: goodsKrw,
      shippingKrw: shippingKrw,
      insuranceKrw: insuranceKrw,
      taxableBaseUsd: taxableBaseUsd,
      taxableBaseKrw: taxableBaseKrw,
      dutyRate: dutyRate,
      duty: duty,
      vat: vat,
      vatExempt: vatExempt,
      totalTax: totalTax,
      totalSpendKrw: taxableBaseKrw + totalTax,
      effectiveRatePct: taxableBaseKrw > 0 ? (totalTax / taxableBaseKrw) * 100 : 0
    };
  }

  // ---------- 숫자 표기 도우미 ----------
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtNum(n, digits) {
    return Number(n).toLocaleString('ko-KR', {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits === undefined ? 2 : digits
    });
  }

  function fmtUsd(n) {
    return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('customs-form');
    if (!form) return;

    var el = {
      goods: document.getElementById('goods-usd'),
      shipping: document.getElementById('shipping-usd'),
      insurance: document.getElementById('insurance-usd'),
      exchange: document.getElementById('exchange-rate'),
      restricted: document.getElementById('restricted-goods'),
      category: document.getElementById('category'),
      customRateField: document.getElementById('custom-rate-field'),
      customRate: document.getElementById('custom-rate'),
      fta: document.getElementById('fta-us'),
      reset: document.getElementById('customs-reset'),
      result: document.getElementById('customs-result')
    };

    function selectedCountry() {
      var checked = form.querySelector('input[name="country"]:checked');
      return checked ? checked.value : 'other';
    }

    function updateCategoryField() {
      var cat = categoryById(el.category.value);
      if (el.customRateField) {
        el.customRateField.classList.toggle('is-hidden', cat.id !== 'custom');
      }
    }

    function render(result) {
      var box = el.result;
      if (!box) return;

      if (result.error) {
        window.MOA_RESULT_DATA = null;
        box.innerHTML =
          '<div class="result-badge error">입력 확인</div>' +
          '<p class="mt-0 mb-0">' + escapeHtml(result.error) + '</p>';
        return;
      }

      var cat = categoryById(el.category.value);
      var ftaApplied = !!(el.fta && el.fta.checked) && result.dutyRate === 0;
      var countryLabel = result.country === 'us' ? '미국 발송' : '그 외 국가 발송';
      var thresholdLabel = result.threshold === THRESHOLD_US ? '미국 발송 목록통관 $200' : (result.restricted ? '일반통관 $150' : '목록통관 $150');
      var html = '';

      if (!result.dutiable) {
        html += '<div class="result-badge free" id="result-badge">면세 — 관부가세 없음</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label">예상 관부가세 합계</span>';
        html += '  <span class="result-value" id="out-total-tax">0원</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">물품가 ' + fmtUsd(result.goodsUsd) + ' ≤ 면세 한도 ' + fmtUsd(result.threshold) + ' (' + escapeHtml(thresholdLabel) + ') — 관세·부가세가 부과되지 않습니다.</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">관세</div><div class="stat-value" id="out-duty">0원</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가세</div><div class="stat-value" id="out-vat">0원</div></div>';
        html += '  <div class="stat"><div class="stat-label">과세가격</div><div class="stat-value" id="out-base">0원</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>면세 판정:</strong> 물품가 ' + fmtUsd(result.goodsUsd) + ' ≤ 한도 ' + fmtUsd(result.threshold) + ' → 관세 0원, 부가세 0원</div>';
        html += '<div class="table-wrap"><table class="data">';
        html += '  <tr><th>물품가 (원화 환산)</th><td id="out-goods-krw">' + fmtWon(result.goodsKrw) + '</td></tr>';
        html += '  <tr><th>국제 운송비·보험료</th><td id="out-shipping-krw">' + fmtWon(result.shippingKrw + result.insuranceKrw) + '</td></tr>';
        html += '  <tr class="total"><th>총 예상 지출 (세금 포함)</th><td id="out-total-spend">' + fmtWon(result.totalSpendKrw) + '</td></tr>';
        html += '</table></div>';
        html += '<div class="note-box" id="out-note">한도 이내여도 같은 날 같은 판매자 물품은 합산과세될 수 있고, 자가사용 인정 기준(수량 등)을 넘거나 목록통관 불가 품목이면 과세됩니다. 운송비·보험료가 물품가와 명백히 구분되지 않으면 물품가에 포함해 판정해야 합니다.</div>';
      } else {
        html += '<div class="result-badge taxed" id="result-badge">과세 — 관세·부가세가 발생합니다</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label">예상 관부가세 합계</span>';
        html += '  <span class="result-value" id="out-total-tax">' + fmtWon(result.totalTax) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">물품가 ' + fmtUsd(result.goodsUsd) + ' &gt; 면세 한도 ' + fmtUsd(result.threshold) + ' (' + escapeHtml(thresholdLabel) + ') — 한도 초과분이 아니라 총과세가격 전체에 과세됩니다.</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">관세 (' + fmtNum(result.dutyRate, 1) + '%)</div><div class="stat-value" id="out-duty">' + fmtWon(result.duty) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">부가세 (10%)</div><div class="stat-value" id="out-vat">' + fmtWon(result.vat) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">과세가격</div><div class="stat-value" id="out-base">' + fmtWon(result.taxableBaseKrw) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>관세</strong> = 과세가격 ' + fmtWon(result.taxableBaseKrw) + ' × ' + fmtNum(result.dutyRate, 1) + '% = ' + fmtWon(result.duty) + '<br><strong>부가세</strong> = (과세가격 + 관세) × 10% = ' + fmtWon(result.vat) + (result.vatExempt ? ' <span class="muted">(부가세 면제 품목)</span>' : '') + '</div>';
        html += '<div class="table-wrap"><table class="data">';
        html += '  <tr><th>물품가 (원화 환산)</th><td id="out-goods-krw">' + fmtWon(result.goodsKrw) + '</td></tr>';
        html += '  <tr><th>국제 운송비·보험료</th><td id="out-shipping-krw">' + fmtWon(result.shippingKrw + result.insuranceKrw) + '</td></tr>';
        html += '  <tr><th>과세가격</th><td>' + fmtWon(result.taxableBaseKrw) + '</td></tr>';
        html += '  <tr><th>관세 (' + fmtNum(result.dutyRate, 1) + '%)</th><td>' + fmtWon(result.duty) + '</td></tr>';
        html += '  <tr><th>부가세 (10%)</th><td>' + fmtWon(result.vat) + '</td></tr>';
        html += '  <tr class="total"><th>총 예상 지출 (물품+운송+세금)</th><td id="out-total-spend">' + fmtWon(result.totalSpendKrw) + '</td></tr>';
        html += '</table></div>';

        if (ftaApplied && result.duty === 0) {
          html += '<div class="note-box info" id="out-fta">한미 FTA 협정세율(관세 0%)을 적용했습니다. 원산지 요건을 충족하는 미국산 물품에 한합니다.</div>';
        }
        if (cat.highValueTax && result.taxableBaseKrw > 2000000) {
          html += '<div class="note-box warn" id="out-high-value">과세가격이 200만 원을 넘는 가방·시계는 개별소비세(20%)와 교육세가 추가될 수 있습니다. 이 계산에는 반영되지 않았습니다.</div>';
        }
        if (result.restricted) {
          html += '<div class="note-box warn" id="out-restricted">식품·건강기능식품 등 목록통관 불가 품목은 미국발이어도 면세 한도가 $150이며, 수입신고와 요건 확인(식약처 등)이 필요합니다.</div>';
        }
        html += '<div class="note-box" id="out-note">환율·HS 품목분류·원산지에 따라 실제 세액이 달라질 수 있습니다. 징수 최저한·끝수 처리·특송 통관수수료·개별소비세 등은 반영하지 않은 참고용 추정치이며, 최종 세액은 관세청 ‘해외직구물품 예상세액 조회’에서 확인하세요.</div>';
      }

      window.MOA_RESULT_DATA = function () {
        var d;
        if (!result.dutiable) {
          d = {
            subtitle: fmtUsd(result.goodsUsd) + ' · 면세 한도 ' + fmtUsd(result.threshold) + ' · 환율 ' + fmtNum(result.exchangeRate, 0) + '원',
            main: { label: '예상 관부가세 합계', value: '0원', note: '면세 — 관부가세 없음' },
            items: [
              { label: '물품가액', value: fmtWon(result.goodsKrw) },
              { label: '배송비', value: fmtWon(result.shippingKrw + result.insuranceKrw) },
              { label: '관세', value: '0원' },
              { label: '부가세', value: '0원' },
              { label: '총 납부 세금', value: '0원', emphasis: true }
            ],
            footnote: '면세 한도 이내 · 같은 날 같은 판매자 합산과세될 수 있습니다'
          };
        } else {
          d = {
            subtitle: '물품가 ' + fmtUsd(result.goodsUsd) + ' · 배송비 ' + fmtUsd(result.shippingUsd + result.insuranceUsd) + ' · 관세율 ' + fmtNum(result.dutyRate, 1) + '%',
            main: { label: '총 예상 비용', value: fmtWon(result.totalSpendKrw), note: '관부가세 ' + fmtWon(result.totalTax) },
            items: [
              { label: '물품가액', value: fmtWon(result.goodsKrw) },
              { label: '배송비', value: fmtWon(result.shippingKrw + result.insuranceKrw) },
              { label: '관세', value: fmtWon(result.duty) },
              { label: '부가세', value: fmtWon(result.vat) },
              { label: '총 납부 세금', value: fmtWon(result.totalTax), emphasis: true }
            ],
            footnote: '참고용 추정치 · 실제 세액은 관세청 예상세액 조회로 확인하세요'
          };
        }
        d.toolId = 'customs-calculator';
        d.title = '해외직구 관부가세 계산기';
        return d;
      };
      box.innerHTML = html;
    }

    function calculate() {
      updateCategoryField();
      var goodsRaw = el.goods ? el.goods.value : '';
      var exchangeRaw = el.exchange ? el.exchange.value : '';
      if (String(goodsRaw).trim() === '' || String(exchangeRaw).trim() === '') {
        window.MOA_RESULT_DATA = null;
        MoaZero.show(el.result, {
          label: '예상 관부가세 합계',
          value: '0원',
          hint: '물품가(USD)와 적용 환율을 입력하면 예상 관부가세를 바로 계산합니다.',
          stats: [['관세', '0원'], ['부가세', '0원'], ['과세가격', '0원'], ['총 예상 지출', '0원']]
        });
        return;
      }
      var cat = categoryById(el.category.value);
      var restricted = !!(el.restricted && el.restricted.checked) || cat.restricted;
      var dutyRate;
      if (cat.id === 'custom') {
        dutyRate = toNumber(el.customRate && el.customRate.value !== '' ? el.customRate.value : NaN);
        if (!isFinite(dutyRate)) {
          render({ error: '직접 입력 관세율(%)을 0~100 사이의 숫자로 입력하세요.' });
          return;
        }
      } else {
        dutyRate = cat.dutyRate;
      }
      if (el.fta && el.fta.checked) dutyRate = 0;

      var result = compute({
        goodsUsd: el.goods.value,
        shippingUsd: el.shipping.value,
        insuranceUsd: el.insurance ? el.insurance.value : 0,
        exchangeRate: el.exchange.value,
        country: selectedCountry(),
        restricted: restricted,
        dutyRate: dutyRate,
        vatExempt: !!cat.vatExempt
      });
      render(result);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (el.reset) {
      el.reset.addEventListener('click', function () {
        form.reset();
        calculate();
      });
    }

    calculate();
  }

  global.MoaCustoms = {
    compute: compute,
    CATEGORIES: CATEGORIES,
    THRESHOLDS: { standard: THRESHOLD_STANDARD, us: THRESHOLD_US },
    VAT_RATE: VAT_RATE
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
