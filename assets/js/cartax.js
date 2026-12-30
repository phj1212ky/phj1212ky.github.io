/*
 * 자동차 취득세·부대비용 계산기 (cartax.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 취득세 과세표준 = 차량 가액(부가세 포함 출고가) ÷ 1.1  (원 단위 반올림)
 *  - 취득세율(지방세법 제12조 제1항 제2호): 비영업용 승용 7%, 경차 4%, 승합·화물(비영업) 5%, 영업용 4%
 *      자동차 취득세에는 지방교육세·농어촌특별세가 붙지 않습니다.
 *  - 취득세 = 과세표준 × 세율, 10원 미만 절사
 *  - 감면(지방세특례제한법, 2027년 기준 · 2026-12-30 확인):
 *      전기차: 취득세 90만원 한도 감면 (2027년) — 제66조 제4항.
 *              2026-12-29 국회 본회의 통과(의안 2224184), 12-30 현재 공포 전. 공포되면 2027-01-01 시행, 안 되면 감면 0원.
 *      수소차: 취득세 140만원 한도 감면 (2027-12-31까지) — 제66조 제5항
 *      경차:   세율 4% + 취득세 75만원 한도 감면 (2027-12-31까지) — 제67조 제1항
 *      다자녀 3자녀: 취득세 140만원 한도 감면 (6인승 이하 승용, 2027-12-31까지) — 제22조의2 제1항
 *      다자녀 2자녀: 취득세 140만원 이하 50% 경감, 초과 시 70만원 공제 (6인승 이하 승용, 2027-12-31까지) — 제22조의2 제2항
 *      하이브리드: 취득세 감면 없음 (2024-12-31 종료)
 *  - 공채(서울·부산·대구 도시철도채권 / 그 외 지역개발채권) 매입액 = 과세표준 × 지역·배기량 구간별 매입률
 *      서울: 소형(1,600cc 미만) 면제(2028-12-31까지), 중형 12%, 대형 20%
 *            전기·수소차 250만원 면제, 하이브리드 140만원 면제 (도시철도법 시행령 개정으로 2028-12-31까지 연장)
 *      경기: 중형 8%, 대형 12% (5,000원 미만 절사)
 *      인천: 중형 면제(2027-12-31까지, 고시 제2026-408호), 대형 5%
 *      부산: 신규등록 면제(2026-12-31까지, 2027년 연장안 2026-12-15 시의회 가결·공포 확인 필요)
 *      대구: 대형만 5% / 그 외 지방: 중형 4%, 대형 5% (대표값)
 *      경차는 공채 매입 대상이 아닙니다.
 *  - 공채는 대부분 등록 당일 즉시매도하므로, 할인율(%)을 곱한 차액만 부담합니다(시장 시세에 따라 매일 변동).
 *  - 등록 실비(번호판·등록 수수료·인지대 등)는 기본 30,000원 참고치이며 직접 수정할 수 있습니다.
 *  - 참고용 추정치이며 실제 세액은 관할 지자체·등록 대행처 안내가 우선합니다.
 */
(function (global) {
  'use strict';

  var VAT_DIVISOR = 1.1;
  var MAX_PRICE = 1e12;
  var MAX_RATE = 100;
  var DEFAULT_BOND_DISCOUNT = 6.5;
  var DEFAULT_FEE = 30000;

  var TYPES = {
    sedan: { label: '승용차 (가솔린·디젤)', rate: 7, reduction: 'none' },
    hybrid: { label: '하이브리드 (취득세 감면 없음)', rate: 7, reduction: 'none' },
    electric: { label: '전기차 (2026년 140만원·2027년 90만원 한도 감면)', rate: 7, reduction: 'cap', cap: 1400000 },
    hydrogen: { label: '수소차 (140만원 한도 감면)', rate: 7, reduction: 'cap', cap: 1400000 },
    compact: { label: '경차 (4% + 75만원 한도 감면)', rate: 4, reduction: 'cap', cap: 750000 },
    multi3: { label: '다자녀 3자녀 (140만원 한도 감면)', rate: 7, reduction: 'cap', cap: 1400000 },
    multi2: { label: '다자녀 2자녀 (50% 경감·최대 70만원)', rate: 7, reduction: 'half', threshold: 1400000, cap: 700000 },
    van: { label: '승합·화물 (비영업용)', rate: 5, reduction: 'none' },
    commercial: { label: '영업용', rate: 4, reduction: 'none' }
  };

  // 전기차 감면(지방세특례제한법 제66조 제4항): 2026-12-31까지 140만원, 2027년은 90만원 한도.
  // 2027년 90만원 한도 연장안(의안 2224184)은 2026-12-29 국회 본회의를 통과했고 12-30 현재 공포 전입니다.
  // 12-31까지 공포되면 90만원이 적용되고, 공포되지 않으면 2027-01-01부터 감면이 0원이 됩니다.
  var EV_CAP_FROM_2027 = 900000;
  var EV_EXTENSION_PENDING = true;

  function isAfter2026(now) {
    var t = now === undefined ? Date.now() : Number(now);
    return t >= Date.UTC(2026, 11, 31, 15); // 한국시간 2027-01-01 00:00
  }

  // 지역·배기량 구간별 공채 매입률(%) — 비영업용 승용 신규등록 기준 (2026-12)
  var BONDS = {
    seoul: { label: '서울 (도시철도공채)', small: 0, mid: 12, large: 20, truncate: 0 },
    gyeonggi: { label: '경기 (지역개발채권)', small: 0, mid: 8, large: 12, truncate: 5000 },
    incheon: { label: '인천 (지역개발채권)', small: 0, mid: 0, large: 5, truncate: 0 },
    busan: { label: '부산 (도시철도채권)', small: 0, mid: 0, large: 0, truncate: 0 },
    daegu: { label: '대구 (도시철도채권)', small: 0, mid: 0, large: 5, truncate: 0 },
    other: { label: '그 외 지방 (지역개발채권)', small: 0, mid: 4, large: 5, truncate: 0 }
  };

  var SIZE_LABELS = { small: '소형 (1,600cc 미만)', mid: '중형 (1,600~2,000cc)', large: '대형 (2,000cc 초과)' };

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    var price = toNumber(input.price);
    if (!isFinite(price) || price <= 0) return { error: '차량 가액을 1원 이상의 숫자로 입력하세요.' };
    if (price > MAX_PRICE) return { error: '차량 가액이 너무 큽니다.' };
    price = Math.round(price);

    var typeKey = TYPES[input.type] ? input.type : 'sedan';
    var type = TYPES[typeKey];

    var regionKey = BONDS[input.region] ? input.region : 'seoul';
    var region = BONDS[regionKey];

    var sizeKey = SIZE_LABELS[input.size] ? input.size : 'mid';

    var discountInput = (input.bondDiscount === undefined || input.bondDiscount === null || input.bondDiscount === '') ? DEFAULT_BOND_DISCOUNT : input.bondDiscount;
    var discountRate = toNumber(discountInput);
    if (!isFinite(discountRate) || discountRate < 0 || discountRate > MAX_RATE) {
      return { error: '공채 할인율을 0~100 사이의 숫자로 입력하세요.' };
    }

    var feeInput = (input.fee === undefined || input.fee === null || input.fee === '') ? DEFAULT_FEE : input.fee;
    var fee = toNumber(feeInput);
    if (!isFinite(fee) || fee < 0) return { error: '등록 실비를 0원 이상의 숫자로 입력하세요.' };
    fee = Math.round(fee);

    var base = Math.round(price / VAT_DIVISOR);
    var gross = Math.floor(base * type.rate / 100 / 10 + 1e-9) * 10;

    var reduction = 0;
    if (type.reduction === 'cap') {
      var cap = typeKey === 'electric' && isAfter2026(input.now) ? EV_CAP_FROM_2027 : type.cap;
      reduction = Math.min(gross, cap);
    } else if (type.reduction === 'half') {
      if (gross <= type.threshold) {
        reduction = Math.floor(gross * 0.5 / 10 + 1e-9) * 10;
      } else {
        reduction = type.cap;
      }
    }
    var tax = gross - reduction;

    var bondRate = 0;
    var bondExemption = 0;
    if (typeKey !== 'compact') {
      bondRate = region[sizeKey];
      if (regionKey === 'seoul') {
        if (typeKey === 'electric' || typeKey === 'hydrogen') bondExemption = 2500000;
        else if (typeKey === 'hybrid') bondExemption = 1400000;
      }
    }

    var rawBond = base * bondRate / 100;
    var bondFace;
    if (region.truncate > 0) {
      bondFace = Math.floor(rawBond / region.truncate) * region.truncate;
    } else {
      bondFace = Math.round(rawBond);
    }
    if (bondExemption > 0) bondFace = Math.max(0, bondFace - bondExemption);

    var bondCost = Math.round(bondFace * discountRate / 100);
    var totalFee = tax + bondCost + fee;
    var grand = price + totalFee;

    return {
      price: price,
      base: base,
      type: typeKey,
      rate: type.rate,
      gross: gross,
      reduction: reduction,
      tax: tax,
      region: regionKey,
      regionLabel: region.label,
      size: sizeKey,
      bondRate: bondRate,
      bondExemption: bondExemption,
      bondFace: bondFace,
      bondDiscount: discountRate,
      bondCost: bondCost,
      fee: fee,
      totalFee: totalFee,
      grand: grand
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtPercent(n, digits) {
    if (!isFinite(n)) return '—';
    var p = Math.pow(10, digits === undefined ? 2 : digits);
    return (Math.round(n * p) / p).toLocaleString('ko-KR') + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var t = TYPES[r.type];
    return '차량 가액 ' + fmtWon(r.price) + ' · ' + t.label + ' · ' + r.regionLabel +
      ' → 과세표준 ' + fmtWon(r.base) + ' · 취득세 ' + fmtWon(r.tax) +
      ' (감면 전 ' + fmtWon(r.gross) + ' · 감면 ' + fmtWon(r.reduction) + ')' +
      ' · 공채 매입 ' + fmtWon(r.bondFace) + ' (즉시매도 부담 ' + fmtWon(r.bondCost) + ')' +
      ' · 등록 실비 ' + fmtWon(r.fee) + ' · 부대비용 합계 ' + fmtWon(r.totalFee) +
      ' · 총 예상 구매 비용 ' + fmtWon(r.grand);
  }

  function formulaHtml(r) {
    var html = '';
    html += '<strong>과세표준</strong> = 차량 가액 ' + fmtWon(r.price) + ' ÷ 1.1 = <strong>' + fmtWon(r.base) + '</strong><br>';
    html += '<strong>감면 전 취득세</strong> = ' + fmtWon(r.base) + ' × ' + fmtPercent(r.rate, 1) + ' = <strong>' + fmtWon(r.gross) +
      '</strong> <span class="muted">(10원 미만 절사)</span><br>';
    if (r.reduction > 0) {
      html += '<strong>감면액</strong> = <strong>' + fmtWon(r.reduction) + '</strong> → <strong>납부할 취득세</strong> = ' +
        fmtWon(r.gross) + ' − ' + fmtWon(r.reduction) + ' = <strong>' + fmtWon(r.tax) + '</strong><br>';
    } else {
      html += '<strong>감면 없음</strong> → <strong>납부할 취득세</strong> = <strong>' + fmtWon(r.tax) + '</strong><br>';
    }
    html += '<strong>공채 매입액</strong> = 과세표준 ' + fmtWon(r.base) + ' × 매입률 ' + fmtPercent(r.bondRate, 1);
    if (r.bondExemption > 0) html += ' − 면제 ' + fmtWon(r.bondExemption);
    html += ' = <strong>' + fmtWon(r.bondFace) + '</strong><br>';
    html += '<strong>공채 즉시매도 부담(추정)</strong> = ' + fmtWon(r.bondFace) + ' × 할인율 ' + fmtPercent(r.bondDiscount, 2) + ' = <strong>' + fmtWon(r.bondCost) + '</strong><br>';
    html += '<strong>부대비용 합계</strong> = 취득세 ' + fmtWon(r.tax) + ' + 공채 할인 ' + fmtWon(r.bondCost) + ' + 등록 실비 ' + fmtWon(r.fee) +
      ' = <strong>' + fmtWon(r.totalFee) + '</strong><br>';
    html += '<strong>총 예상 구매 비용</strong> = 차량 가액 ' + fmtWon(r.price) + ' + 부대비용 ' + fmtWon(r.totalFee) + ' = <strong>' + fmtWon(r.grand) + '</strong>';
    return html;
  }

  function render(r) {
    var box = document.getElementById('car-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var type = TYPES[r.type];
    var badgeText;
    var badgeClass;
    if (r.reduction > 0 && r.tax === 0) {
      badgeText = '취득세 전액 감면 (' + fmtWon(r.gross) + ')';
      badgeClass = 'free';
    } else if (r.reduction > 0) {
      badgeText = '감면 적용 · ' + fmtWon(r.reduction) + ' 절감';
      badgeClass = 'free';
    } else {
      badgeText = '감면 없음 · 세율 ' + fmtPercent(r.rate, 1);
      badgeClass = 'taxed';
    }

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">납부할 취득세 (감면 반영)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.tax) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">차량 가액 <strong>' + fmtWon(r.price) + '</strong> · ' + escapeHtml(type.label) +
      ' · 과세표준 <strong>' + fmtWon(r.base) + '</strong> → 감면 전 취득세 ' + fmtWon(r.gross) + ' − 감면 ' + fmtWon(r.reduction) +
      ' = <strong>' + fmtWon(r.tax) + '</strong>. 공채 할인·등록 실비까지 더한 부대비용은 <strong>' + fmtWon(r.totalFee) +
      '</strong>, 총 예상 구매 비용은 <strong>' + fmtWon(r.grand) + '</strong>입니다.</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">취득세 과세표준</div><div class="stat-value" id="out-base">' + fmtWon(r.base) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">감면 전 취득세</div><div class="stat-value" id="out-gross">' + fmtWon(r.gross) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">감면액</div><div class="stat-value pos" id="out-reduction">' + fmtWon(r.reduction) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">공채 매입액 (' + fmtPercent(r.bondRate, 1) + ')</div><div class="stat-value" id="out-bond">' + fmtWon(r.bondFace) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">공채 할인 부담(추정)</div><div class="stat-value" id="out-bond-discount">' + fmtWon(r.bondCost) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">등록 실비</div><div class="stat-value" id="out-fee">' + fmtWon(r.fee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">부대비용 합계</div><div class="stat-value" id="out-total-fee">' + fmtWon(r.totalFee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">총 예상 구매 비용</div><div class="stat-value pos" id="out-grand">' + fmtWon(r.grand) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';
    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 공채 매입률은 <strong>' +
      escapeHtml(r.regionLabel) + ' · ' + escapeHtml(SIZE_LABELS[r.size]) + '</strong> 기준의 대표값이며, 공채 할인율은 시장 시세에 따라 매일 달라집니다. 취득세 감면·중과·공채 면제는 등록 지역 조례와 차량 조건(승차정원·사용 용도 등)에 따라 달라질 수 있으니 등록 전 관할 지자체·등록 대행처 안내를 확인하세요. 중고차는 과세표준(취득가액·시가표준액)이 신차와 다를 수 있습니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'car-tax-calculator',
        title: '자동차 취등록세·부대비용 계산기',
        subtitle: '차량가액 ' + fmtWon(r.price) + ' · ' + TYPES[r.type].label + ' · ' + r.regionLabel,
        main: { label: '총 예상 구매 비용', value: fmtWon(r.grand), note: '부대비용 합계 ' + fmtWon(r.totalFee) },
        items: [
          { label: '취득세', value: fmtWon(r.tax), emphasis: true },
          { label: '공채 할인', value: fmtWon(r.bondCost) },
          { label: '등록 부대비용', value: fmtWon(r.fee) }
        ],
        footnote: '참고용 추정치 · 공채 할인율·감면은 지자체 안내를 확인하세요'
      };
    };
    if (r.type === 'electric' && EV_EXTENSION_PENDING) {
      html += '<div class="note-box warn" id="out-ev-2027"><strong>전기차 감면 확인</strong> — 140만 원 한도 감면은 2026년 12월 31일 취득분까지였습니다. ' +
        '2027년부터 한도를 90만 원으로 낮춰 2029년까지 연장하는 지방세특례제한법 개정안(의안 2224184)이 2026년 12월 29일 국회 본회의를 통과했고, 12월 30일 현재 공포 전입니다. ' +
        (isAfter2026() ? '이 결과는 공포되어 2027년 1월 1일부터 90만 원 한도가 시행된다는 전제로 계산했습니다. 12월 31일까지 공포되지 않으면 2027년 취득분은 감면이 0원이 되어 취득세가 최대 90만 원 늘어납니다.' : '2027년 취득분부터는 공포 시 감면 한도가 140만 원에서 90만 원으로 줄어듭니다.') + '</div>';
    }
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    price: '30000000',
    type: 'sedan',
    region: 'seoul',
    size: 'mid',
    bondDiscount: '6.5',
    fee: '30000'
  };

  var ZERO = {
    label: '납부할 취득세 (감면 반영)',
    value: '0원',
    hint: '차량 가액을 입력하면 취득세·공채·등록비를 바로 계산합니다.',
    stats: [['취득세 과세표준', '0원'], ['감면 전 취득세', '0원'], ['총 예상 구매 비용', '0원']]
  };

  function initDom() {
    var form = document.getElementById('car-form');
    if (!form) return;

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      var get = function (id) {
        var el = document.getElementById(id);
        return el ? el.value : '';
      };
      var bond = get('car-bond-discount');
      var fee = get('car-fee');
      return {
        price: get('car-price'),
        type: get('car-type'),
        region: get('car-region'),
        size: get('car-size'),
        bondDiscount: String(bond).trim() === '' ? '0' : bond,
        fee: String(fee).trim() === '' ? '0' : fee
      };
    }

    var lastResult = null;

    function calculate() {
      var priceEl = document.getElementById('car-price');
      if (String(priceEl ? priceEl.value : '').trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('car-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('car-price', DEFAULTS.price);
      setField('car-type', DEFAULTS.type);
      setField('car-region', DEFAULTS.region);
      setField('car-size', DEFAULTS.size);
      setField('car-bond-discount', DEFAULTS.bondDiscount);
      setField('car-fee', DEFAULTS.fee);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = document.getElementById('car-reset');
    var exampleBtn = document.getElementById('car-example');
    var copyBtn = document.getElementById('car-copy');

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

    calculate();
  }

  global.MoaCarTax = {
    TYPES: TYPES,
    BONDS: BONDS,
    DEFAULTS: DEFAULTS,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
