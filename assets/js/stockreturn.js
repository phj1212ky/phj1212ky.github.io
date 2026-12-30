/*
 * 주식·코인 물타기 평단가·수익률 계산기 (stockreturn.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 기존 매입금액 = 보유 평단가 × 보유 수량
 *  - 추가 매입금액 = 추가 매수 단가 × 추가 수량 (물타기: 평단 아래 / 불타기: 평단 위)
 *  - 최종 평균단가 = (기존 매입금액 + 추가 매입금액) ÷ (보유 수량 + 추가 수량)
 *  - 매수 수수료 = 총 매수금액 × 수수료율 ÷ 100 (편도, 원 단위 반올림)
 *  - 목표 평가금액 = 목표 매도가 × 총 보유 수량
 *  - 매도 수수료 = 목표 평가금액 × 수수료율 ÷ 100
 *  - 증권거래세 = 목표 평가금액 × 거래세율 ÷ 100 (매도 시, 2026-01-01 시행 세율)
 *      코스피 0.05% + 농어촌특별세 0.15% = 0.20% / 코스닥 0.20% / 코넥스 0.10%
 *      ETF·ETN, 해외주식, 코인은 거래 단계 증권거래세 없음(0%)
 *  - 예상 수익률 = (목표 평가금액 − 총 매수금액) ÷ 총 매수금액 × 100
 *  - 실수령 순수익 = 목표 평가금액 − 총 매수금액 − 매수 수수료 − 매도 수수료 − 증권거래세
 *  - 실질 수익률 = 실수령 순수익 ÷ (총 매수금액 + 매수 수수료) × 100
 *  - 본전 매도가(BEP) = (총 매수금액 + 매수 수수료) ÷ (총 보유 수량 × (1 − (수수료율 + 거래세율) ÷ 100))
 *  - 참고용 추정치이며 실제 수수료·세금은 증권사·거래소 안내가 우선입니다.
 */
(function (global) {
  'use strict';

  // 2026-01-01 시행 증권거래세율 (2025-12-29 매도체결분부터 적용)
  var MARKETS = {
    kospi: { label: '코스피 (유가증권)', taxRate: 0.20, note: '증권거래세 0.05% + 농어촌특별세 0.15% = 0.20%' },
    kosdaq: { label: '코스닥', taxRate: 0.20, note: '증권거래세 0.20%' },
    konex: { label: '코넥스', taxRate: 0.10, note: '증권거래세 0.10%' },
    etf: { label: 'ETF·ETN (거래세 없음)', taxRate: 0, note: '국내 ETF·ETN은 증권거래세 면제' },
    overseas: { label: '해외주식 (거래세 없음)', taxRate: 0, note: '거래 단계 증권거래세 없음 — 연간 양도소득 250만 원 초과분 22%는 별도' },
    crypto: { label: '코인 (거래세 없음)', taxRate: 0, note: '거래세 없음 — 가상자산 소득 과세는 2029-01-01 시행 예정(연 250만 원 초과 22%)' }
  };
  var DEFAULT_FEE_RATE = 0.015;   // 편도 % — 국내 온라인 대표 수수료 0.014~0.015%
  var MAX_FEE_RATE = 5;           // 편도 %
  var MAX_PRICE = 1e12;
  var MAX_QTY = 1e12;
  var MAX_COST = 1e16;

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  function round8(x) {
    return Math.round(x * 1e8) / 1e8;
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};

    var marketKey = (input.market === undefined || input.market === null || input.market === '') ? 'kospi' : String(input.market);
    var market = MARKETS[marketKey];
    if (!market) return { error: '시장 구분을 선택하세요.' };
    var taxRate = market.taxRate;

    var avgPrice = toNumber(input.avgPrice);
    if (!isFinite(avgPrice) || avgPrice <= 0) return { error: '보유 평단가를 0보다 큰 숫자로 입력하세요.' };
    if (avgPrice > MAX_PRICE) return { error: '보유 평단가가 너무 큽니다.' };

    var qty = toNumber(input.qty);
    if (!isFinite(qty) || qty <= 0) return { error: '보유 수량을 0보다 큰 숫자로 입력하세요.' };
    if (qty > MAX_QTY) return { error: '보유 수량이 너무 큽니다.' };

    var addPrice = toNumber(input.addPrice);
    if (!isFinite(addPrice) || addPrice <= 0) return { error: '추가 매수 단가를 0보다 큰 숫자로 입력하세요.' };
    if (addPrice > MAX_PRICE) return { error: '추가 매수 단가가 너무 큽니다.' };

    var addQty = toNumber(input.addQty);
    if (!isFinite(addQty) || addQty <= 0) return { error: '추가 매수 수량을 0보다 큰 숫자로 입력하세요.' };
    if (addQty > MAX_QTY) return { error: '추가 매수 수량이 너무 큽니다.' };

    var targetPrice = toNumber(input.targetPrice);
    if (!isFinite(targetPrice) || targetPrice <= 0) return { error: '목표 매도가를 0보다 큰 숫자로 입력하세요.' };
    if (targetPrice > MAX_PRICE) return { error: '목표 매도가가 너무 큽니다.' };

    var feeRate = (input.feeRate === undefined || input.feeRate === null) ? DEFAULT_FEE_RATE : toNumber(input.feeRate);
    if (!isFinite(feeRate) || feeRate < 0 || feeRate > MAX_FEE_RATE) {
      return { error: '매매 수수료율을 0~5 사이의 숫자(편도, %)로 입력하세요.' };
    }

    var totalQty = round8(qty + addQty);
    var curValue = avgPrice * qty;
    var addValue = addPrice * addQty;
    var totalCost = curValue + addValue;
    if (!isFinite(totalCost) || totalCost > MAX_COST) return { error: '매수 금액이 너무 큽니다.' };

    var finalAvgRaw = totalCost / totalQty;
    var finalAvg = round2(finalAvgRaw);
    var avgChange = round2(finalAvgRaw - avgPrice);
    var avgChangeRate = round2((finalAvgRaw - avgPrice) / avgPrice * 100);

    var buyFee = Math.round(totalCost * feeRate / 100);
    var totalInvested = totalCost + buyFee;

    var sellValue = Math.round(targetPrice * totalQty);
    var sellFee = Math.round(sellValue * feeRate / 100);
    var tax = Math.round(sellValue * taxRate / 100);
    var grossProfit = Math.round(sellValue - totalCost);
    var returnRate = round2((sellValue - totalCost) / totalCost * 100);
    var netProfit = Math.round(sellValue - totalCost - buyFee - sellFee - tax);
    var netReturnRate = round2(netProfit / totalInvested * 100);

    var netRate = feeRate + taxRate;
    if (netRate >= 100) return { error: '수수료율과 거래세율의 합이 100% 이상입니다.' };
    var bepPriceRaw = totalInvested / (totalQty * (1 - netRate / 100));
    var bepPrice = round2(bepPriceRaw);
    var bepVsAvg = round2((bepPriceRaw / avgPrice - 1) * 100);
    var bepVsFinal = round2((bepPriceRaw / finalAvgRaw - 1) * 100);
    var targetVsBep = round2((targetPrice - bepPriceRaw) / bepPriceRaw * 100);

    var kind = addPrice < avgPrice ? 'dilute' : (addPrice > avgPrice ? 'up' : 'same');

    return {
      market: marketKey,
      marketLabel: market.label,
      taxRate: taxRate,
      feeRate: feeRate,
      avgPrice: avgPrice,
      qty: qty,
      addPrice: addPrice,
      addQty: addQty,
      targetPrice: targetPrice,
      totalQty: totalQty,
      curValue: Math.round(curValue),
      addValue: Math.round(addValue),
      totalCost: Math.round(totalCost),
      existingRatio: round2(curValue / totalCost * 100),
      finalAvg: finalAvg,
      finalAvgRaw: finalAvgRaw,
      avgChange: avgChange,
      avgChangeRate: avgChangeRate,
      buyFee: buyFee,
      totalInvested: totalInvested,
      sellValue: sellValue,
      sellFee: sellFee,
      tax: tax,
      totalFee: buyFee + sellFee + tax,
      grossProfit: grossProfit,
      returnRate: returnRate,
      netProfit: netProfit,
      netReturnRate: netReturnRate,
      bepPrice: bepPrice,
      bepPriceRaw: bepPriceRaw,
      bepVsAvg: bepVsAvg,
      bepVsFinal: bepVsFinal,
      targetVsBep: targetVsBep,
      kind: kind
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var p = Math.pow(10, digits === undefined ? 2 : digits);
    var v = Math.round(n * p) / p;
    return v.toLocaleString('ko-KR', { maximumFractionDigits: digits === undefined ? 2 : digits });
  }

  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return fmtNum(n, 2) + '원';
  }

  function fmtSignedWon(n) {
    if (!isFinite(n)) return '—';
    var sign = n > 0 ? '+' : (n < 0 ? '−' : '');
    return sign + fmtNum(Math.abs(n), 2) + '원';
  }

  function fmtPercent(n, digits) {
    if (!isFinite(n)) return '—';
    return fmtNum(n, digits === undefined ? 2 : digits) + '%';
  }

  function fmtSignedPercent(n, digits) {
    if (!isFinite(n)) return '—';
    var sign = n > 0 ? '+' : (n < 0 ? '−' : '');
    return sign + fmtNum(Math.abs(n), digits === undefined ? 2 : digits) + '%';
  }

  function fmtQty(n) {
    if (!isFinite(n)) return '—';
    return fmtNum(n, 8);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var KIND_LABEL = { dilute: '물타기', up: '불타기', same: '평단 유지' };

  function summaryText(r) {
    if (!r || r.error) return '';
    return KIND_LABEL[r.kind] + ' · 기존 평단가 ' + fmtWon(r.avgPrice) + '(' + fmtQty(r.qty) + ') + 추가 ' +
      fmtWon(r.addPrice) + '(' + fmtQty(r.addQty) + ') → 최종 평단가 ' + fmtWon(r.finalAvg) + ' (' + fmtSignedPercent(r.avgChangeRate) + ')' +
      ' · 총 매수금액 ' + fmtWon(r.totalCost) + ' · 목표 매도가 ' + fmtWon(r.targetPrice) +
      ' → 예상 수익률 ' + fmtSignedPercent(r.returnRate) + ' · 실수령 순수익 ' + fmtSignedWon(r.netProfit) +
      ' (매수 수수료 ' + fmtWon(r.buyFee) + ', 매도 수수료 ' + fmtWon(r.sellFee) + ', 증권거래세 ' + fmtWon(r.tax) + ')';
  }

  function formulaHtml(r) {
    var html = '';
    html += '<strong>최종 평단가</strong> = (기존 평단가 ' + fmtWon(r.avgPrice) + ' × ' + fmtQty(r.qty) + ' + 추가 단가 ' +
      fmtWon(r.addPrice) + ' × ' + fmtQty(r.addQty) + ') ÷ (' + fmtQty(r.qty) + ' + ' + fmtQty(r.addQty) + ') = ' +
      fmtWon(r.totalCost) + ' ÷ ' + fmtQty(r.totalQty) + ' = <strong>' + fmtWon(r.finalAvg) + '</strong><br>';
    html += '<strong>총 매수금액</strong> = 기존 ' + fmtWon(r.curValue) + ' + 추가 ' + fmtWon(r.addValue) + ' = <strong>' + fmtWon(r.totalCost) + '</strong><br>';
    html += '<strong>매수 수수료</strong> = ' + fmtWon(r.totalCost) + ' × ' + fmtPercent(r.feeRate, 4) + ' = <strong>' + fmtWon(r.buyFee) + '</strong> (편도)<br>';
    html += '<strong>목표 평가금액</strong> = ' + fmtWon(r.targetPrice) + ' × ' + fmtQty(r.totalQty) + ' = <strong>' + fmtWon(r.sellValue) + '</strong><br>';
    html += '<strong>매도 수수료</strong> = ' + fmtWon(r.sellValue) + ' × ' + fmtPercent(r.feeRate, 4) + ' = ' + fmtWon(r.sellFee) +
      ' · <strong>증권거래세</strong> = ' + fmtWon(r.sellValue) + ' × ' + fmtPercent(r.taxRate, 2) + ' = ' + fmtWon(r.tax) + '<br>';
    html += '<strong>예상 수익률</strong> = (' + fmtWon(r.sellValue) + ' − ' + fmtWon(r.totalCost) + ') ÷ ' + fmtWon(r.totalCost) + ' = <strong>' +
      fmtSignedPercent(r.returnRate) + '</strong> (세전 평가손익 ' + fmtSignedWon(r.grossProfit) + ')<br>';
    html += '<strong>실수령 순수익</strong> = ' + fmtWon(r.sellValue) + ' − ' + fmtWon(r.totalCost) + ' − 매수 수수료 ' + fmtWon(r.buyFee) +
      ' − 매도 수수료 ' + fmtWon(r.sellFee) + ' − 증권거래세 ' + fmtWon(r.tax) + ' = <strong>' + fmtSignedWon(r.netProfit) + '</strong><br>';
    html += '<strong>본전 매도가(BEP)</strong> = (총 매수금액 ' + fmtWon(r.totalCost) + ' + 매수 수수료 ' + fmtWon(r.buyFee) + ') ÷ (총 수량 ' +
      fmtQty(r.totalQty) + ' × (1 − (수수료율 ' + fmtPercent(r.feeRate, 4) + ' + 거래세율 ' + fmtPercent(r.taxRate, 2) + '))) = <strong>' +
      fmtWon(r.bepPrice) + '</strong>';
    return html;
  }

  function render(r) {
    var box = document.getElementById('stock-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeText = KIND_LABEL[r.kind] + ' · 평단 ' + fmtWon(r.avgPrice) + ' → ' + fmtWon(r.finalAvg) + ' (' + fmtSignedPercent(r.avgChangeRate) + ')';
    var badgeClass = r.kind === 'up' ? 'taxed' : 'free';

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + escapeHtml(badgeText) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">최종 평균단가 (평단가)</span>';
    html += '  <span class="result-value" id="out-main">' + fmtWon(r.finalAvg) + '</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">기존 평단가 <strong>' + fmtWon(r.avgPrice) + '</strong>(' + fmtQty(r.qty) + ')에 <strong>' +
      fmtWon(r.addPrice) + '</strong>(' + fmtQty(r.addQty) + ')을 추가 매수하면 총 <strong>' + fmtQty(r.totalQty) + '</strong>, 최종 평단가는 <strong>' +
      fmtWon(r.finalAvg) + '</strong>입니다. 기존 평단가 대비 <strong>' + fmtSignedWon(r.avgChange) + '</strong> (' + fmtSignedPercent(r.avgChangeRate) + ')</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">총 매수금액 (투자원금)</div><div class="stat-value" id="out-total-cost">' + fmtWon(r.totalCost) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">총 보유 수량</div><div class="stat-value" id="out-total-qty">' + fmtQty(r.totalQty) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">목표 매도 평가금액</div><div class="stat-value" id="out-value">' + fmtWon(r.sellValue) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">예상 수익률 (세전)</div><div class="stat-value ' + (r.returnRate > 0 ? 'pos' : (r.returnRate < 0 ? 'neg' : '')) +
      '" id="out-return">' + fmtSignedPercent(r.returnRate) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">매수 수수료</div><div class="stat-value" id="out-buy-fee">' + fmtWon(r.buyFee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">매도 수수료</div><div class="stat-value" id="out-sell-fee">' + fmtWon(r.sellFee) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">증권거래세 (' + fmtPercent(r.taxRate, 2) + ')</div><div class="stat-value" id="out-tax">' + fmtWon(r.tax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">본전 매도가 (BEP)</div><div class="stat-value" id="out-bep">' + fmtWon(r.bepPrice) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">실수령 순수익</div><div class="stat-value ' + (r.netProfit > 0 ? 'pos' : (r.netProfit < 0 ? 'neg' : '')) +
      '" id="out-net">' + fmtSignedWon(r.netProfit) + '</div></div>';
    html += '</div>';

    html += '<p class="result-sub" id="out-net-rate">실수령 순수익(<strong>매수·매도 수수료와 증권거래세 반영</strong>)은 <strong>' + fmtSignedWon(r.netProfit) +
      '</strong>, 실질 수익률은 <strong>' + fmtSignedPercent(r.netReturnRate) + '</strong>입니다. 비용 합계는 <strong>' + fmtWon(r.totalFee) + '</strong>' +
      '(매수 수수료 ' + fmtWon(r.buyFee) + ' + 매도 수수료 ' + fmtWon(r.sellFee) + ' + 증권거래세 ' + fmtWon(r.tax) + ')입니다.</p>';

    var bepCompare = r.targetPrice > r.bepPriceRaw
      ? '목표 매도가는 본전 매도가보다 <strong>' + fmtSignedPercent(r.targetVsBep) + '</strong> 높아 비용을 빼고도 이익입니다.'
      : (r.targetPrice < r.bepPriceRaw
        ? '목표 매도가가 본전 매도가보다 <strong>' + fmtSignedPercent(r.targetVsBep) + '</strong> 낮아 비용을 빼면 손실입니다.'
        : '목표 매도가가 본전 매도가와 같아 비용을 빼면 손익이 0원입니다.');
    html += '<p class="result-sub" id="out-bep-note">수수료·세금을 포함한 본전 매도가는 <strong>' + fmtWon(r.bepPrice) + '</strong>입니다 (기존 평단가 대비 ' +
      fmtSignedPercent(r.bepVsAvg) + ', 최종 평단가 대비 ' + fmtSignedPercent(r.bepVsFinal) + '). ' + bepCompare + '</p>';

    html += '<div class="calc-formula" id="out-formula">' + formulaHtml(r) + '</div>';

    html += '<div class="note-box" id="out-tax-note"><strong>' + escapeHtml(r.marketLabel) + ' 기준 세율</strong> — ' + escapeHtml(MARKETS[r.market].note) +
      '. 증권거래세율은 2026-01-01 시행(2025-12-29 매도체결분부터 적용) 기준이며, 매매 수수료는 증권사·계좌 유형·주문 채널에 따라 다릅니다(국내 온라인 대표 0.014~0.015%, 유관기관 제비용 약 0.0036396% 별도). 수수료율 칸에 내 계좌의 실제 편도 요율을 넣어 계산하세요.</div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 공개된 세율과 입력한 수수료율을 적용한 <strong>참고용 추정치</strong>이며, 실제 정산 금액은 증권사·거래소 안내가 우선합니다. 해외주식 양도소득세(연 250만 원 초과분 22%)와 가상자산 소득 과세(2029년 시행 예정)는 이 계산에 포함되지 않았습니다.</div>';

    window.MOA_RESULT_DATA = function () {
      return {
        toolId: 'stock-return-calculator',
        title: '주식 물타기 평단가 계산기',
        subtitle: fmtWon(r.avgPrice) + ' × ' + fmtQty(r.qty) + ' + ' + fmtWon(r.addPrice) + ' × ' + fmtQty(r.addQty) + ' · 목표가 ' + fmtWon(r.targetPrice),
        main: { label: '새 평균단가', value: fmtWon(r.finalAvg), note: '기존 평단 대비 ' + fmtSignedWon(r.avgChange) + ' (' + fmtSignedPercent(r.avgChangeRate) + ')' },
        items: [
          { label: '기존 평단', value: fmtWon(r.avgPrice) },
          { label: '총 보유 수량', value: fmtQty(r.totalQty) },
          { label: '목표가 수익률', value: fmtSignedPercent(r.returnRate) },
          { label: '예상 순수익', value: fmtSignedWon(r.netProfit), emphasis: true }
        ],
        footnote: '참고용 추정치 · 매수·매도 수수료와 증권거래세 반영'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    market: 'kospi',
    avgPrice: '70000',
    qty: '100',
    addPrice: '50000',
    addQty: '100',
    targetPrice: '80000',
    feeRate: '0.015'
  };

  var ZERO = {
    label: '최종 평균단가 (평단가)',
    value: '0원',
    hint: '보유 평단가·수량과 추가 매수·목표 매도가를 입력하면 평단가와 수익률을 계산합니다.',
    stats: [['총 매수금액 (투자원금)', '0원'], ['총 보유 수량', '0'], ['예상 수익률 (세전)', '0%'], ['본전 매도가', '0원']]
  };

  function initDom() {
    var form = document.getElementById('stock-form');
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
      var fee = get('stock-fee-rate');
      return {
        market: get('stock-market'),
        avgPrice: get('stock-avg'),
        qty: get('stock-qty'),
        addPrice: get('stock-add-price'),
        addQty: get('stock-add-qty'),
        targetPrice: get('stock-target'),
        feeRate: String(fee).trim() === '' ? '0' : fee
      };
    }

    var lastResult = null;

    function calculate() {
      var blank = function (id) {
        var el = document.getElementById(id);
        return String(el ? el.value : '').trim() === '';
      };
      if (blank('stock-avg') || blank('stock-qty') || blank('stock-add-price') || blank('stock-add-qty') || blank('stock-target')) {
        lastResult = null;
        MoaZero.show(document.getElementById('stock-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    function applyDefaults() {
      setField('stock-market', DEFAULTS.market);
      setField('stock-avg', DEFAULTS.avgPrice);
      setField('stock-qty', DEFAULTS.qty);
      setField('stock-add-price', DEFAULTS.addPrice);
      setField('stock-add-qty', DEFAULTS.addQty);
      setField('stock-target', DEFAULTS.targetPrice);
      setField('stock-fee-rate', DEFAULTS.feeRate);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    var resetBtn = document.getElementById('stock-reset');
    var exampleBtn = document.getElementById('stock-example');
    var copyBtn = document.getElementById('stock-copy');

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

  global.MoaStockReturn = {
    MARKETS: MARKETS,
    DEFAULT_FEE_RATE: DEFAULT_FEE_RATE,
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
