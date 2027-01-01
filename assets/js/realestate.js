/*
 * 부동산 중개보수(복비)·취득세 계산기 (realestate.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *
 * 1) 중개보수 법정 상한 (공인중개사법 시행규칙 제20조·별표 1·별표 2, 2021.10.19 시행)
 *    - 주택 매매·교환: 5천만원 미만 0.6%(한도 25만원) / 5천만원 이상 2억원 미만 0.5%(한도 80만원)
 *                      / 2억원 이상 9억원 미만 0.4% / 9억원 이상 12억원 미만 0.5%
 *                      / 12억원 이상 15억원 미만 0.6% / 15억원 이상 0.7%
 *    - 주택 임대차 등: 5천만원 미만 0.5%(한도 20만원) / 5천만원 이상 1억원 미만 0.4%(한도 30만원)
 *                      / 1억원 이상 6억원 미만 0.3% / 6억원 이상 12억원 미만 0.4%
 *                      / 12억원 이상 15억원 미만 0.5% / 15억원 이상 0.6%
 *    - 월세 거래금액: 보증금 + (월세 × 100), 그 금액이 5천만원 미만이면 보증금 + (월세 × 70)
 *    - 오피스텔(전용 85㎡ 이하·주거용 설비): 매매 0.5% 이내, 임대차 0.4% 이내
 *    - 그 외(상가·토지 등): 0.9% 이내에서 협의
 *    - 중개보수는 원 미만 절사, 부가가치세 10%는 별도(간이과세자는 면제될 수 있음)
 *
 * 2) 주택 취득세 (지방세법 제11조·제13조의2·제151조, 농어촌특별세법 제5조, 지방세특례제한법 제36조의3, 2027-01-01 기준)
 *    - 1주택 표준세율: 6억원 이하 1% / 6억원 초과 9억원 이하 (가액 × 2 ÷ 3억원 − 3)% (세율을 소수 넷째자리까지 = 0.01% 단위)
 *                      / 9억원 초과 3%
 *    - 다주택 중과: 조정대상지역 2주택 8%·3주택 이상 12% / 비조정 3주택 8%·4주택 이상 12%
 *    - 지방교육세: 표준세율이면 취득세 산출세액의 10%, 중과면 과세표준의 0.4%
 *    - 농어촌특별세: 전용 85㎡ 초과 주택만 과세 — 표준 0.2%, 8% 중과 0.6%, 12% 중과 1.0%
 *    - 생애최초 감면: 12억원 이하 무주택 세대 1주택, 취득세 200만원 한도(산출세액 이하면 전액 면제)
 *      · 지방세특례제한법 일부개정법률(법률 제22178호, 2026-12-31 공포, 2027-01-01 시행): 40세 미만 청년은 300만원 한도, 주거용 오피스텔 포함
 *        근거: https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20270101&lsiSeq=294285
 *      · 부분 공제 시 지방교육세는 감면 전 산출세액 기준, 85㎡ 초과면 감면세액의 20%가 농특세로 추가
 *    - 오피스텔·상가·토지: 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%
 *    - 세액은 10원 미만 절사
 */
(function (global) {
  'use strict';

  var BROKERAGE = {
    house: {
      sale: [
        { upTo: 50000000, rate: 0.6, cap: 250000 },
        { upTo: 200000000, rate: 0.5, cap: 800000 },
        { upTo: 900000000, rate: 0.4, cap: null },
        { upTo: 1200000000, rate: 0.5, cap: null },
        { upTo: 1500000000, rate: 0.6, cap: null },
        { upTo: Infinity, rate: 0.7, cap: null }
      ],
      lease: [
        { upTo: 50000000, rate: 0.5, cap: 200000 },
        { upTo: 100000000, rate: 0.4, cap: 300000 },
        { upTo: 600000000, rate: 0.3, cap: null },
        { upTo: 1200000000, rate: 0.4, cap: null },
        { upTo: 1500000000, rate: 0.5, cap: null },
        { upTo: Infinity, rate: 0.6, cap: null }
      ]
    },
    officetel: {
      sale: [{ upTo: Infinity, rate: 0.5, cap: null }],
      lease: [{ upTo: Infinity, rate: 0.4, cap: null }]
    },
    other: {
      sale: [{ upTo: Infinity, rate: 0.9, cap: null, negotiated: true }],
      lease: [{ upTo: Infinity, rate: 0.9, cap: null, negotiated: true }]
    }
  };

  var DEAL_NAMES = { sale: '매매', lease: '전세', monthly: '월세' };
  var PROPERTY_NAMES = { house: '주택', officetel: '오피스텔', other: '주택 외' };

  var ACQ = {
    HOUSE_STANDARD_LOW: 600000000,
    HOUSE_STANDARD_HIGH: 900000000,
    FIRST_TIME_PRICE_LIMIT: 1200000000,
    FIRST_TIME_LIMIT: 2000000,
    FIRST_TIME_LIMIT_YOUNG: 3000000,
    FLAT_RATE: { acquisition: 4, education: 0.4, rural: 0.2 }
  };

  var MAX_AMOUNT = 10000000000000; // 10조 원

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function floorWon(n) {
    return Math.floor(n + 1e-6);
  }

  function floor10(n) {
    return Math.floor((n + 1e-6) / 10) * 10;
  }

  // ---------- 중개보수 (순수 함수) ----------
  function computeBrokerage(input) {
    input = input || {};
    var dealType = input.dealType || 'sale';
    var propertyType = input.propertyType || 'house';
    if (!BROKERAGE[propertyType]) return { error: '물건 유형을 선택하세요.' };
    if (dealType !== 'sale' && dealType !== 'lease' && dealType !== 'monthly') {
      return { error: '거래 유형을 선택하세요.' };
    }

    var amount;
    var basis;
    var deposit = 0;
    var rent = 0;
    if (dealType === 'monthly') {
      deposit = toNumber(input.deposit);
      rent = toNumber(input.rent);
      if (!isFinite(deposit) || deposit < 0) return { error: '보증금을 0 이상의 숫자로 입력하세요.' };
      if (!isFinite(rent) || rent < 0) return { error: '월세를 0 이상의 숫자로 입력하세요.' };
      if (deposit === 0 && rent === 0) return { error: '보증금 또는 월세를 입력하세요.' };
      var raw100 = deposit + rent * 100;
      if (raw100 < 50000000) {
        amount = deposit + rent * 70;
        basis = 'monthly70';
      } else {
        amount = raw100;
        basis = 'monthly100';
      }
    } else {
      amount = toNumber(input.price);
      if (!isFinite(amount) || amount <= 0) {
        return { error: dealType === 'lease' ? '전세 보증금을 0보다 큰 숫자로 입력하세요.' : '매매가를 0보다 큰 숫자로 입력하세요.' };
      }
      basis = dealType === 'lease' ? 'deposit' : 'price';
    }
    if (amount > MAX_AMOUNT) return { error: '거래금액은 10조 원 이하로 입력하세요.' };
    if (amount <= 0) return { error: '거래금액이 0원입니다. 금액을 확인하세요.' };

    var kind = dealType === 'sale' ? 'sale' : 'lease';
    var table = BROKERAGE[propertyType][kind];
    var row = table[table.length - 1];
    for (var i = 0; i < table.length; i++) {
      if (amount < table[i].upTo) {
        row = table[i];
        break;
      }
    }
    var feeRaw = amount * row.rate / 100;
    var capped = row.cap !== null && feeRaw > row.cap + 1e-9;
    var fee = floorWon(capped ? row.cap : feeRaw);
    var vat = floorWon(fee * 0.1);
    return {
      dealType: dealType,
      propertyType: propertyType,
      kind: kind,
      amount: amount,
      basis: basis,
      deposit: deposit,
      rent: rent,
      rate: row.rate,
      cap: row.cap,
      capped: capped,
      negotiated: !!row.negotiated,
      feeRaw: feeRaw,
      fee: fee,
      vat: vat,
      totalWithVat: fee + vat
    };
  }

  // ---------- 취득세 (순수 함수) ----------
  function standardHouseRate(price) {
    if (price <= ACQ.HOUSE_STANDARD_LOW) return 1;
    if (price <= ACQ.HOUSE_STANDARD_HIGH) return Math.round((price * 2 - 900000000) / 3000000) / 100; // 1.67% = 0.0167
    return 3;
  }

  function computeAcquisition(input) {
    input = input || {};
    var propertyType = input.propertyType || 'house';
    var price = toNumber(input.price);
    if (!isFinite(price) || price <= 0) return { error: '매매가를 0보다 큰 숫자로 입력하세요.' };
    if (price > MAX_AMOUNT) return { error: '거래금액은 10조 원 이하로 입력하세요.' };

    if (propertyType !== 'house') {
      var acq4 = floor10(price * ACQ.FLAT_RATE.acquisition / 100);
      var edu4 = floor10(price * ACQ.FLAT_RATE.education / 100);
      var rural4 = floor10(price * ACQ.FLAT_RATE.rural / 100);
      return {
        propertyType: propertyType,
        price: price,
        rate: ACQ.FLAT_RATE.acquisition,
        heavy: 0,
        standard: true,
        houseCount: 0,
        adjusted: false,
        firstTime: false,
        firstTimeApplied: false,
        firstTimeNote: null,
        acquisitionRaw: acq4,
        discount: 0,
        acquisitionTax: acq4,
        educationTax: edu4,
        ruralTax: rural4,
        areaOver85: true,
        total: acq4 + edu4 + rural4
      };
    }

    var count = toNumber(input.houseCount);
    if (!isFinite(count) || count < 1) count = 1;
    count = Math.floor(count);
    if (count > 4) count = 4;
    var adjusted = !!input.adjusted;
    var firstTime = !!input.firstTime;
    var firstYoung = firstTime && !!input.young;
    var firstLimit = firstYoung ? ACQ.FIRST_TIME_LIMIT_YOUNG : ACQ.FIRST_TIME_LIMIT;
    var areaOver85 = !!input.areaOver85;

    var firstEligible = firstTime && price <= ACQ.FIRST_TIME_PRICE_LIMIT && count <= 1;
    var heavy = 0;
    var rate;
    if (firstEligible || count === 1) {
      rate = standardHouseRate(price);
    } else if (adjusted) {
      heavy = count >= 3 ? 12 : 8;
      rate = heavy;
    } else if (count === 3) {
      heavy = 8;
      rate = 8;
    } else if (count >= 4) {
      heavy = 12;
      rate = 12;
    } else {
      rate = standardHouseRate(price);
    }

    var raw = floor10(price * rate / 100);
    var edu;
    if (heavy) {
      edu = floor10(price * 0.004);
    } else {
      edu = floor10(price * rate / 100 * 0.1);
    }
    var rural;
    if (!areaOver85) {
      rural = 0;
    } else if (heavy === 12) {
      rural = floor10(price * 0.01);
    } else if (heavy === 8) {
      rural = floor10(price * 0.006);
    } else {
      rural = floor10(price * 0.002);
    }

    var discount = 0;
    var acqTax = raw;
    var note = null;
    if (firstTime) {
      if (firstEligible) {
        discount = Math.min(firstLimit, raw);
        if (raw <= firstLimit) {
          acqTax = 0;
          edu = 0;
          note = '취득세 산출세액이 한도(' + (firstYoung ? '300만 원' : '200만 원') + ') 이하라 취득세와 지방교육세가 전액 면제됩니다.';
        } else {
          acqTax = raw - firstLimit;
          note = '생애최초 감면 ' + (firstYoung ? '300만 원(40세 미만 청년)' : '200만 원') + '을 공제했습니다. 지방교육세는 감면 전 산출세액 기준입니다.';
        }
        if (firstYoung) note += ' 40세 미만 청년 300만 원 한도는 지방세특례제한법 개정(법률 제22178호, 2026-12-31 공포·2027-01-01 시행)에 따른 것입니다.';
        if (areaOver85 && discount > 0) {
          rural += floor10(discount * 0.2);
          note += ' 85㎡ 초과 주택은 감면받은 취득세액의 20%가 농어촌특별세로 추가됩니다.';
        }
      } else if (price > ACQ.FIRST_TIME_PRICE_LIMIT) {
        note = '취득가액이 12억 원을 초과해 생애최초 감면 대상이 아닙니다.';
      } else {
        note = '생애최초 감면은 무주택 세대가 1주택을 취득하는 경우에만 적용됩니다. 1주택으로 계산하세요.';
      }
    }

    return {
      propertyType: 'house',
      price: price,
      rate: rate,
      heavy: heavy,
      standard: !heavy,
      houseCount: count,
      adjusted: adjusted,
      firstTime: firstTime,
      young: firstYoung,
      firstTimeApplied: firstEligible,
      firstTimeNote: note,
      acquisitionRaw: raw,
      discount: discount,
      acquisitionTax: acqTax,
      educationTax: edu,
      ruralTax: rural,
      areaOver85: areaOver85,
      total: acqTax + edu + rural
    };
  }

  // ---------- 통합 계산 (순수 함수) — 화면과 테스트에서 공용 ----------
  function compute(input) {
    input = input || {};
    var brokerage = computeBrokerage(input);
    if (brokerage.error) return { error: brokerage.error };
    var result = {
      dealType: brokerage.dealType,
      propertyType: brokerage.propertyType,
      brokerage: brokerage,
      acquisition: null
    };
    if (brokerage.dealType === 'sale') {
      var acquisition = computeAcquisition({
        propertyType: input.propertyType,
        price: input.price,
        houseCount: input.houseCount,
        adjusted: input.adjusted,
        firstTime: input.firstTime,
        young: input.young,
        areaOver85: input.areaOver85
      });
      if (acquisition.error) return { error: acquisition.error };
      result.acquisition = acquisition;
    }
    return result;
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 4 }) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function dealAmountText(b) {
    if (b.basis === 'monthly100') {
      return '보증금 ' + fmtWon(b.deposit) + ' + 월세 ' + fmtWon(b.rent) + ' × 100 = ' + fmtWon(b.amount);
    }
    if (b.basis === 'monthly70') {
      return '보증금 ' + fmtWon(b.deposit) + ' + 월세 ' + fmtWon(b.rent) + ' × 70 = ' + fmtWon(b.amount) + ' (×100 환산액이 5천만 원 미만)';
    }
    return fmtWon(b.amount);
  }

  function acquisitionLabel(a) {
    if (a.propertyType !== 'house') {
      return (a.propertyType === 'officetel' ? '오피스텔' : '주택 외') + ' · 취득세 4% + 지방교육세 0.4% + 농특세 0.2%';
    }
    if (a.heavy === 12) return a.houseCount + '주택' + (a.adjusted ? ' · 조정대상지역' : '') + ' · 중과세율 12%';
    if (a.heavy === 8) return a.houseCount + '주택' + (a.adjusted ? ' · 조정대상지역' : '') + ' · 중과세율 8%';
    if (a.firstTimeApplied) return '1주택 · 생애최초 · 표준세율 ' + fmtPct(a.rate);
    return a.houseCount + '주택 · 표준세율 ' + fmtPct(a.rate);
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    var b = r.brokerage;
    var text = '[' + PROPERTY_NAMES[b.propertyType] + ' ' + DEAL_NAMES[b.dealType] + '] 거래금액 ' + fmtWon(b.amount) +
      ' → 법정 상한 중개보수 ' + fmtWon(b.fee) + ' (상한요율 ' + fmtPct(b.rate) + (b.cap !== null ? ', 한도 ' + fmtWon(b.cap) : '') + ')' +
      ' · 부가세 10% 포함 ' + fmtWon(b.totalWithVat);
    if (r.acquisition) {
      var a = r.acquisition;
      text += ' / 취득세 합계 ' + fmtWon(a.total) + ' (취득세 ' + fmtWon(a.acquisitionTax) + ', 지방교육세 ' + fmtWon(a.educationTax) +
        ', 농어촌특별세 ' + fmtWon(a.ruralTax) + (a.discount > 0 ? ', 생애최초 감면 −' + fmtWon(a.discount) : '') + ')';
    }
    return text;
  }

  function render(r) {
    var box = document.getElementById('realestate-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var b = r.brokerage;
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + PROPERTY_NAMES[b.propertyType] + ' ' + DEAL_NAMES[b.dealType] +
      ' · 상한요율 ' + fmtPct(b.rate) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">법정 상한 중개보수 (부가세 별도)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(b.fee) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">' + escapeHtml(dealAmountText(b)) + ' × ' + fmtPct(b.rate) + ' = ' +
      fmtWon(b.feeRaw) + (b.capped ? ' → 한도액 ' + fmtWon(b.cap) + ' 적용' : '') +
      (b.negotiated ? ' · 상한요율은 협의 기준(법정 강제 아님)' : '') +
      ' · 부가세 10% 포함 ' + fmtWon(b.totalWithVat) + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">거래금액</div><div class="stat-value" id="out-deal-amount">' + fmtWon(b.amount) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">상한요율</div><div class="stat-value" id="out-rate">' + fmtPct(b.rate) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">한도액</div><div class="stat-value" id="out-cap">' + (b.cap !== null ? fmtWon(b.cap) : '없음') + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">중개보수 (부가세 별도)</div><div class="stat-value" id="out-fee">' + fmtWon(b.fee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">부가세 (10%)</div><div class="stat-value" id="out-vat">' + fmtWon(b.vat) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">부가세 포함</div><div class="stat-value" id="out-total">' + fmtWon(b.totalWithVat) + '</div></div>';
    html += '</div>';

    html += '<div class="calc-formula" id="out-formula"><strong>중개보수</strong> = 거래금액 ' + fmtWon(b.amount) + ' × 상한요율 ' + fmtPct(b.rate) + ' = ' +
      fmtWon(b.feeRaw) + (b.capped ? ' → 한도액 ' + fmtWon(b.cap) + ' 초과로 <strong>' + fmtWon(b.fee) + '</strong>' : ' → <strong>' + fmtWon(b.fee) + '</strong>') +
      '<br><strong>부가세 포함</strong> = ' + fmtWon(b.fee) + ' + 부가세 10% ' + fmtWon(b.vat) + ' = <strong>' + fmtWon(b.totalWithVat) + '</strong>' +
      (b.basis === 'monthly100' || b.basis === 'monthly70' ? '<br>월세 거래금액 = 보증금 + (월세 × ' + (b.basis === 'monthly100' ? '100' : '70') + ') = ' + fmtWon(b.amount) : '') +
      '</div>';

    if (r.acquisition) {
      var a = r.acquisition;
      html += '<h3 class="schedule-title" id="out-acq-title">취득세 예상액</h3>';
      html += '<div class="result-badge free" id="out-acq-badge">' + escapeHtml(acquisitionLabel(a)) + '</div>';
      html += '<div class="stat-grid cols-3">';
      html += '  <div class="stat"><div class="stat-label">적용 취득세율</div><div class="stat-value" id="out-tax-rate">' + fmtPct(a.rate) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">취득세</div><div class="stat-value" id="out-acq-tax">' + fmtWon(a.acquisitionTax) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">지방교육세</div><div class="stat-value" id="out-edu-tax">' + fmtWon(a.educationTax) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">농어촌특별세</div><div class="stat-value" id="out-rural-tax">' + fmtWon(a.ruralTax) + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">생애최초 감면</div><div class="stat-value" id="out-acq-discount">' + (a.discount > 0 ? '−' + fmtWon(a.discount) : '0원') + '</div></div>';
      html += '  <div class="stat"><div class="stat-label">취득세 합계</div><div class="stat-value" id="out-acq-total">' + fmtWon(a.total) + '</div></div>';
      html += '</div>';
      html += '<div class="calc-formula" id="out-tax-formula"><strong>취득세</strong> = 과세표준 ' + fmtWon(a.price) + ' × ' + fmtPct(a.rate) + ' = ' + fmtWon(a.acquisitionRaw) +
        (a.discount > 0 ? ' − 감면 ' + fmtWon(a.discount) : '') + ' = <strong>' + fmtWon(a.acquisitionTax) + '</strong><br>' +
        '<strong>지방교육세</strong> = ' + (a.heavy ? '과세표준 × 0.4% = ' + fmtWon(a.educationTax) : '취득세 산출세액의 10% = ' + fmtWon(a.educationTax)) + '<br>' +
        '<strong>농어촌특별세</strong> = ' + (a.areaOver85 || a.propertyType !== 'house' ? fmtWon(a.ruralTax) + (a.areaOver85 && a.propertyType === 'house' ? ' (85㎡ 초과)' : '') : '0원 (85㎡ 이하 비과세)') +
        '<br><strong>합계</strong> = <strong>' + fmtWon(a.total) + '</strong> (10원 미만 절사)</div>';
      if (a.firstTimeNote) {
        html += '<p class="result-sub" id="out-tax-note">' + escapeHtml(a.firstTimeNote) + '</p>';
      } else {
        html += '<p class="result-sub" id="out-tax-note">' + (a.propertyType === 'house'
          ? (a.areaOver85 ? '전용 85㎡ 초과 주택은 농어촌특별세가 과세됩니다.' : '전용 85㎡ 이하 주택은 농어촌특별세가 비과세입니다.')
          : '오피스텔·상가·토지는 주택 수와 관계없이 4.6%입니다.') + '</p>';
      }
    }

    html += '<div class="note-box" id="out-note">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 실제 중개보수·세액은 계약 조건과 관할 지자체 판정에 따라 달라질 수 있습니다.</div>';
    window.MOA_RESULT_DATA = function () {
      var items;
      if (r.acquisition) {
        var a = r.acquisition;
        items = [
          { label: '취득세', value: fmtWon(a.acquisitionTax) },
          { label: '지방교육세', value: fmtWon(a.educationTax) },
          { label: '농어촌특별세', value: fmtWon(a.ruralTax) },
          { label: '취득세 합계', value: fmtWon(a.total) },
          { label: '중개보수 (VAT 별도)', value: fmtWon(b.fee), emphasis: true }
        ];
      } else {
        items = [
          { label: '거래금액', value: fmtWon(b.amount) },
          { label: '부가세 (10%)', value: fmtWon(b.vat) },
          { label: '중개보수 (VAT 별도)', value: fmtWon(b.fee), emphasis: true }
        ];
      }
      return {
        toolId: 'real-estate-calculator',
        title: '부동산 중개보수·취득세 계산기',
        subtitle: PROPERTY_NAMES[b.propertyType] + ' ' + DEAL_NAMES[b.dealType] + ' · ' + dealAmountText(b) + ' · 상한요율 ' + fmtPct(b.rate),
        main: { label: '법정 상한 중개보수', value: fmtWon(b.fee), note: '부가세 포함 ' + fmtWon(b.totalWithVat) },
        items: items,
        footnote: '참고용 추정치 · 실제 보수·세액은 계약 조건과 지자체 판정에 따릅니다'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('realestate-form');
    if (!form) return;

    var dealSel = document.getElementById('re-deal-type');
    if (!dealSel) return;
    var propSel = document.getElementById('re-property-type');
    var priceField = document.getElementById('re-price-field');
    var priceLabel = document.getElementById('re-price-label');
    var monthlyPanel = document.getElementById('re-monthly-panel');
    var taxSection = document.getElementById('re-tax-section');
    var houseFields = document.getElementById('re-house-fields');
    var houseNote = document.getElementById('re-tax-type-note');
    var resetBtn = document.getElementById('re-example');
    var resetAll = document.getElementById('re-reset');
    var copyBtn = document.getElementById('re-copy');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      deal: 'sale',
      property: 'house',
      price: '600000000',
      deposit: '10000000',
      rent: '500000',
      houseCount: '1',
      adjusted: false,
      firstTime: false,
      young: false,
      areaOver85: false
    };

    var ZERO = {
      label: '법정 상한 중개보수 (부가세 별도)',
      value: '0원',
      hint: '거래금액을 입력하면 법정 상한 중개보수와 취득세 예상액을 바로 계산합니다.',
      stats: [['거래금액', '0원'], ['중개보수 (부가세 별도)', '0원'], ['부가세 포함', '0원']]
    };

    function setChecked(id, value) {
      var el = document.getElementById(id);
      if (el) el.checked = !!value;
    }

    function applyDefaults() {
      dealSel.value = DEFAULTS.deal;
      if (propSel) propSel.value = DEFAULTS.property;
      document.getElementById('re-price').value = DEFAULTS.price;
      document.getElementById('re-deposit').value = DEFAULTS.deposit;
      document.getElementById('re-rent').value = DEFAULTS.rent;
      document.getElementById('re-house-count').value = DEFAULTS.houseCount;
      setChecked('re-adjusted', DEFAULTS.adjusted);
      setChecked('re-first', DEFAULTS.firstTime);
      setChecked('re-first-young', DEFAULTS.young);
      setChecked('re-area', DEFAULTS.areaOver85);
    }

    function syncPanels() {
      var deal = dealSel.value;
      var prop = propSel ? propSel.value : 'house';
      var isMonthly = deal === 'monthly';
      var isSale = deal === 'sale';

      if (priceField) priceField.hidden = isMonthly;
      if (monthlyPanel) monthlyPanel.hidden = !isMonthly;
      if (priceLabel) priceLabel.textContent = deal === 'lease' ? '전세 보증금 (원)' : '매매가 (원)';

      if (taxSection) taxSection.hidden = !isSale;
      if (houseFields) houseFields.hidden = prop !== 'house';
      if (houseNote) {
        if (prop === 'house') {
          houseNote.textContent = '주택 매매일 때 취득 후 세대 주택 수·조정대상지역·생애최초·면적을 반영해 취득세·지방교육세·농어촌특별세를 계산합니다.';
        } else if (prop === 'officetel') {
          houseNote.textContent = '오피스텔은 주택 수와 관계없이 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%로 계산합니다.';
        } else {
          houseNote.textContent = '상가·토지 등 주택 외 부동산은 취득세 4% + 지방교육세 0.4% + 농어촌특별세 0.2% = 4.6%로 계산합니다.';
        }
      }
    }

    function zeroIfBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === '' ? '0' : v; }

    function readInputs() {
      return {
        dealType: dealSel.value,
        propertyType: propSel ? propSel.value : 'house',
        price: zeroIfBlank(document.getElementById('re-price').value),
        deposit: zeroIfBlank(document.getElementById('re-deposit').value),
        rent: zeroIfBlank(document.getElementById('re-rent').value),
        houseCount: document.getElementById('re-house-count').value,
        adjusted: document.getElementById('re-adjusted').checked,
        firstTime: document.getElementById('re-first').checked,
        young: (document.getElementById('re-first-young') || {}).checked || false,
        areaOver85: document.getElementById('re-area').checked
      };
    }

    var lastResult = null;

    function calculate() {
      syncPanels();
      var deal = dealSel.value;
      var blank = function (v) { return String(v === undefined || v === null ? '' : v).trim() === ''; };
      var pristine = deal === 'monthly'
        ? (blank(document.getElementById('re-deposit').value) && blank(document.getElementById('re-rent').value))
        : blank(document.getElementById('re-price').value);
      if (pristine) {
        lastResult = null;
        MoaZero.show(document.getElementById('realestate-result'), ZERO);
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

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyDefaults();
        calculate();
      });
    }
    if (resetAll) {
      resetAll.addEventListener('click', function () {
        form.reset();
        syncPanels();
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

    syncPanels();
    calculate();
  }

  global.MoaRealEstate = {
    BROKERAGE: BROKERAGE,
    DEAL_NAMES: DEAL_NAMES,
    PROPERTY_NAMES: PROPERTY_NAMES,
    ACQ: ACQ,
    standardHouseRate: standardHouseRate,
    computeBrokerage: computeBrokerage,
    computeAcquisition: computeAcquisition,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
