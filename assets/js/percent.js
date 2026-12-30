/*
 * 퍼센트·할인율 계산기 (percent.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 할인가: 할인액 = 정가 × 할인율 ÷ 100, 최종가 = 정가 − 할인액 − 추가 할인
 *  - 전체의 X%: 결과 = 전체 × X ÷ 100
 *  - 증감률: 증감률 = (이후 − 이전) ÷ 이전 × 100
 *  - 비율 역산: 전체 = 부분 ÷ 비율 × 100
 *  - 목표 마진 판매가: 판매가 = 원가 ÷ (1 − 목표 마진율 ÷ 100)
 *
 * 금액은 원 단위 반올림, 비율은 소수 둘째 자리까지 표시합니다.
 */
(function (global) {
  'use strict';

  var MODES = [
    { id: 'discount', name: '할인가 계산' },
    { id: 'percent-of', name: '전체의 X%' },
    { id: 'change', name: '증감률' },
    { id: 'reverse', name: '비율 역산' },
    { id: 'margin', name: '목표 마진 판매가' }
  ];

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

  function validNonNegative(n) {
    return isFinite(n) && n >= 0;
  }

  /** 전체의 X% (순수 함수) */
  function percentOf(total, rate) {
    if (!validNonNegative(total)) return { error: '전체 값을 0 이상의 숫자로 입력하세요.' };
    if (!validNonNegative(rate)) return { error: '퍼센트는 0 이상의 숫자로 입력하세요.' };
    var result = total * rate / 100;
    return { mode: 'percent-of', total: total, rate: rate, result: result, rest: total - result };
  }

  /** 할인가 계산 (순수 함수) */
  function discount(price, rate, extra) {
    if (!validNonNegative(price)) return { error: '정가를 0 이상의 숫자로 입력하세요.' };
    if (!validNonNegative(rate) || rate > 100) return { error: '할인율은 0~100 사이로 입력하세요.' };
    var ex = validNonNegative(extra) ? extra : NaN;
    if (!isFinite(ex)) return { error: '추가 할인 금액은 0 이상의 숫자로 입력하세요.' };
    var discountAmt = price * rate / 100;
    var finalPrice = price - discountAmt - ex;
    if (finalPrice < -1e-9) return { error: '추가 할인 금액이 할인 후 가격보다 큽니다.' };
    if (finalPrice < 0) finalPrice = 0;
    var saved = discountAmt + ex;
    var effectiveRate = price > 0 ? saved / price * 100 : 0;
    return {
      mode: 'discount',
      price: price,
      rate: rate,
      extra: ex,
      discountAmt: discountAmt,
      finalPrice: finalPrice,
      saved: saved,
      effectiveRate: effectiveRate
    };
  }

  /** 증감률 (순수 함수) */
  function change(before, after) {
    if (!validNonNegative(before)) return { error: '이전 값을 0 이상의 숫자로 입력하세요.' };
    if (!validNonNegative(after)) return { error: '이후 값을 0 이상의 숫자로 입력하세요.' };
    if (before === 0) return { error: '이전 값이 0이면 증감률을 계산할 수 없습니다.' };
    var diff = after - before;
    var ratePct = diff / before * 100;
    var direction = diff > 0 ? '증가' : (diff < 0 ? '감소' : '변화 없음');
    return { mode: 'change', before: before, after: after, diff: diff, ratePct: ratePct, direction: direction };
  }

  /** 비율 역산 (순수 함수) */
  function reverse(part, rate) {
    if (!validNonNegative(part)) return { error: '부분 값을 0 이상의 숫자로 입력하세요.' };
    if (!isFinite(rate) || rate <= 0) return { error: '비율(%)은 0보다 큰 숫자로 입력하세요.' };
    var whole = part / rate * 100;
    return { mode: 'reverse', part: part, rate: rate, whole: whole, remainder: whole - part };
  }

  /** 목표 마진 판매가 역산 (순수 함수) */
  function margin(cost, marginPct) {
    if (!validNonNegative(cost)) return { error: '원가를 0 이상의 숫자로 입력하세요.' };
    if (!validNonNegative(marginPct) || marginPct >= 100) {
      return { error: '목표 마진율은 0~100 미만으로 입력하세요.' };
    }
    var rawPrice = cost / (1 - marginPct / 100);
    return {
      mode: 'margin',
      cost: cost,
      marginPct: marginPct,
      rawPrice: rawPrice,
      price: Math.round(rawPrice),
      marginAmt: Math.round(rawPrice) - cost
    };
  }

  /** 통합 계산 (순수 함수) — 화면과 테스트에서 공용 */
  function compute(input) {
    input = input || {};
    var mode = input.mode || 'discount';
    if (mode === 'percent-of') return percentOf(toNumber(input.total), toNumber(input.rate));
    if (mode === 'discount') {
      var extra = (input.extra === '' || input.extra === undefined || input.extra === null) ? 0 : input.extra;
      return discount(toNumber(input.price), toNumber(input.rate), toNumber(extra));
    }
    if (mode === 'change') return change(toNumber(input.before), toNumber(input.after));
    if (mode === 'reverse') return reverse(toNumber(input.part), toNumber(input.rate));
    if (mode === 'margin') return margin(toNumber(input.cost), toNumber(input.margin));
    return { error: '계산 종류를 선택하세요.' };
  }

  // ---------- 표시 도우미 ----------
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '%';
  }

  function fmtNum(n) {
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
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
      case 'discount':
        return '정가 ' + fmtWon(r.price) + ' · ' + fmtPct(r.rate) + ' 할인 → 최종가 ' + fmtWon(r.finalPrice) +
          ' (할인액 ' + fmtWon(r.discountAmt) + (r.extra > 0 ? ' + 추가 ' + fmtWon(r.extra) : '') + ')';
      case 'percent-of':
        return fmtWon(r.total) + '의 ' + fmtPct(r.rate) + ' = ' + fmtWon(r.result) + ' (나머지 ' + fmtWon(r.rest) + ')';
      case 'change':
        return fmtWon(r.before) + ' → ' + fmtWon(r.after) + ' : ' + fmtWon(Math.abs(r.diff)) + ' ' + r.direction +
          ' (' + fmtPct(r.ratePct) + ')';
      case 'reverse':
        return '부분 ' + fmtWon(r.part) + ' = 전체의 ' + fmtPct(r.rate) + ' → 전체 ' + fmtWon(r.whole) + ' (나머지 ' + fmtWon(r.remainder) + ')';
      case 'margin':
        return '원가 ' + fmtWon(r.cost) + ' · 목표 마진 ' + fmtPct(r.marginPct) + ' → 판매가 ' + fmtWon(r.price) + ' (마진액 ' + fmtWon(r.marginAmt) + ')';
      default:
        return '';
    }
  }

  function render(r) {
    var box = document.getElementById('percent-result');
    if (!box) return;

    if (r.error) {
      window.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var html = '';
    switch (r.mode) {
      case 'discount': {
        var extraNote = r.extra > 0 ? ' · 추가 할인 ' + fmtWon(r.extra) : '';
        html += '<div class="result-badge free" id="result-badge">' + fmtPct(r.rate) + ' 할인</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">할인 적용 최종가</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.finalPrice) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">정가 ' + fmtWon(r.price) + '에서 ' + fmtPct(r.rate) + ' 할인 → ' +
          fmtWon(r.discountAmt) + ' 절약' + extraNote + ' · 실질 할인율 ' + fmtPct(r.effectiveRate) + '</p>';
        html += '<div class="stat-grid cols-3">';
        html += '  <div class="stat"><div class="stat-label">할인액</div><div class="stat-value" id="out-discount">' + fmtWon(r.discountAmt) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">최종가</div><div class="stat-value" id="out-final">' + fmtWon(r.finalPrice) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">총 절약</div><div class="stat-value" id="out-saved">' + fmtWon(r.saved) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">실질 할인율</div><div class="stat-value" id="out-effective">' + fmtPct(r.effectiveRate) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>할인액</strong> = 정가 ' + fmtWon(r.price) + ' × ' + fmtPct(r.rate) + ' = <strong>' + fmtWon(r.discountAmt) + '</strong><br>' +
          '<strong>최종가</strong> = 정가 ' + fmtWon(r.price) + ' − 할인액 ' + fmtWon(r.discountAmt) + (r.extra > 0 ? ' − 추가 할인 ' + fmtWon(r.extra) : '') + ' = <strong>' + fmtWon(r.finalPrice) + '</strong></div>';
        break;
      }
      case 'percent-of':
        html += '<div class="result-badge free" id="result-badge">' + fmtPct(r.rate) + ' 계산</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">' + escapeHtml(fmtWon(r.total)) + '의 ' + escapeHtml(fmtPct(r.rate)) + '</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.result) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtWon(r.total) + ' × ' + fmtPct(r.rate) + ' = ' + fmtWon(r.result) + ' · 나머지 ' + fmtWon(r.rest) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">' + escapeHtml(fmtPct(r.rate)) + '에 해당하는 값</div><div class="stat-value" id="out-result">' + fmtWon(r.result) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">나머지 (' + escapeHtml(fmtPct(100 - r.rate)) + ')</div><div class="stat-value" id="out-rest">' + fmtWon(r.rest) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>' + fmtPct(r.rate) + '</strong> = 전체 ' + fmtWon(r.total) + ' × ' + fmtPct(r.rate) + ' ÷ 100 = <strong>' + fmtWon(r.result) + '</strong></div>';
        break;
      case 'change': {
        var neg = r.diff < 0 ? ' neg' : (r.diff > 0 ? ' pos' : '');
        var badgeClass = r.diff > 0 ? 'taxed' : 'free';
        html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + r.direction + '</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">증감률</span>';
        html += '  <span class="result-value' + neg + '" id="out-main">' + fmtPct(r.ratePct) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtWon(r.before) + ' → ' + fmtWon(r.after) + ' · ' + fmtWon(Math.abs(r.diff)) + ' ' + r.direction + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">증감량</div><div class="stat-value' + neg + '" id="out-diff">' + (r.diff > 0 ? '+' : '') + fmtWon(r.diff) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">증감률</div><div class="stat-value' + neg + '" id="out-rate">' + fmtPct(r.ratePct) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>증감률</strong> = (이후 ' + fmtWon(r.after) + ' − 이전 ' + fmtWon(r.before) + ') ÷ 이전 ' + fmtWon(r.before) + ' × 100 = <strong>' + fmtPct(r.ratePct) + '</strong></div>';
        break;
      }
      case 'reverse':
        html += '<div class="result-badge free" id="result-badge">역산</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">전체 값</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.whole) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">' + fmtWon(r.part) + '이 전체의 ' + fmtPct(r.rate) + '라면 전체는 ' + fmtWon(r.whole) + ' · 나머지 ' + fmtWon(r.remainder) + '</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">전체 값</div><div class="stat-value" id="out-whole">' + fmtWon(r.whole) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">나머지</div><div class="stat-value" id="out-remainder">' + fmtWon(r.remainder) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>전체</strong> = 부분 ' + fmtWon(r.part) + ' ÷ ' + fmtPct(r.rate) + ' × 100 = <strong>' + fmtWon(r.whole) + '</strong></div>';
        break;
      case 'margin':
        html += '<div class="result-badge free" id="result-badge">목표 판매가</div>';
        html += '<div class="result-main">';
        html += '  <span class="result-label" id="out-main-label">목표 마진 ' + escapeHtml(fmtPct(r.marginPct)) + ' 판매가</span>';
        html += '  <span class="result-value" id="out-main">' + fmtWon(r.price) + '</span>';
        html += '</div>';
        html += '<p class="result-sub" id="out-summary">원가 ' + fmtWon(r.cost) + '에 마진 ' + fmtPct(r.marginPct) + '를 남기려면 ' + fmtWon(r.price) + ' 이상에 팔아야 합니다</p>';
        html += '<div class="stat-grid">';
        html += '  <div class="stat"><div class="stat-label">목표 판매가</div><div class="stat-value" id="out-target-price">' + fmtWon(r.price) + '</div></div>';
        html += '  <div class="stat"><div class="stat-label">마진액</div><div class="stat-value" id="out-margin-amount">' + fmtWon(r.marginAmt) + '</div></div>';
        html += '</div>';
        html += '<div class="calc-formula" id="out-formula"><strong>판매가</strong> = 원가 ' + fmtWon(r.cost) + ' ÷ (1 − ' + fmtPct(r.marginPct) + ' ÷ 100) = <strong>' + fmtWon(r.price) + '</strong> (원 단위 반올림)</div>';
        break;
    }
    html += '<div class="note-box" id="out-note">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 금액은 원 단위로 반올림해 표시합니다.</div>';
    window.MOA_RESULT_DATA = function () {
      var d;
      if (r.mode === 'discount') {
        d = {
          subtitle: '정가 ' + fmtWon(r.price) + ' · ' + fmtPct(r.rate) + ' 할인' + (r.extra > 0 ? ' · 추가 ' + fmtWon(r.extra) : ''),
          main: { label: '할인가', value: fmtWon(r.finalPrice), note: '실질 할인율 ' + fmtPct(r.effectiveRate) },
          items: [
            { label: '정가', value: fmtWon(r.price) },
            { label: '할인액', value: fmtWon(r.discountAmt) },
            { label: '할인가', value: fmtWon(r.finalPrice), emphasis: true }
          ]
        };
      } else if (r.mode === 'percent-of') {
        d = {
          subtitle: fmtWon(r.total) + '의 ' + fmtPct(r.rate),
          main: { label: fmtWon(r.total) + '의 ' + fmtPct(r.rate), value: fmtWon(r.result), note: '나머지 ' + fmtWon(r.rest) },
          items: [
            { label: '전체', value: fmtWon(r.total) },
            { label: '비율', value: fmtPct(r.rate) },
            { label: '결과', value: fmtWon(r.result), emphasis: true }
          ]
        };
      } else if (r.mode === 'change') {
        d = {
          subtitle: fmtWon(r.before) + ' → ' + fmtWon(r.after) + ' · ' + r.direction,
          main: { label: '증감률', value: fmtPct(r.ratePct), note: fmtWon(r.before) + ' → ' + fmtWon(r.after) },
          items: [
            { label: '이전 값', value: fmtWon(r.before) },
            { label: '이후 값', value: fmtWon(r.after) },
            { label: '증감량', value: (r.diff > 0 ? '+' : '') + fmtWon(r.diff) },
            { label: '증감률', value: fmtPct(r.ratePct), emphasis: true }
          ]
        };
      } else if (r.mode === 'reverse') {
        d = {
          subtitle: '부분 ' + fmtWon(r.part) + ' = 전체의 ' + fmtPct(r.rate),
          main: { label: '전체 값', value: fmtWon(r.whole), note: '나머지 ' + fmtWon(r.remainder) },
          items: [
            { label: '부분', value: fmtWon(r.part) },
            { label: '비율', value: fmtPct(r.rate) },
            { label: '전체', value: fmtWon(r.whole), emphasis: true }
          ]
        };
      } else {
        d = {
          subtitle: '원가 ' + fmtWon(r.cost) + ' · 목표 마진 ' + fmtPct(r.marginPct),
          main: { label: '목표 판매가', value: fmtWon(r.price), note: '마진액 ' + fmtWon(r.marginAmt) },
          items: [
            { label: '원가', value: fmtWon(r.cost) },
            { label: '마진액', value: fmtWon(r.marginAmt) },
            { label: '목표 판매가', value: fmtWon(r.price), emphasis: true }
          ]
        };
      }
      d.toolId = 'percent-calculator';
      d.title = '퍼센트·할인율 계산기';
      d.footnote = '참고용 추정치 · 금액은 원 단위 반올림';
      return d;
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('percent-form');
    if (!form) return;

    var modeSel = document.getElementById('percent-mode');
    if (!modeSel) return;

    var panels = form.querySelectorAll('[data-mode-panel]');
    var resetBtn = document.getElementById('percent-reset');
    var exampleBtn = document.getElementById('percent-example');
    var copyBtn = document.getElementById('percent-copy');

    // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
    var DEFAULTS = {
      discount: { price: '59000', rate: '30', extra: '0' },
      'percent-of': { total: '100000', rate: '15' },
      change: { before: '100000', after: '120000' },
      reverse: { part: '41300', rate: '70' },
      margin: { cost: '30000', margin: '30' }
    };

    var ZERO = {
      discount: { label: '할인 적용 최종가', value: '0원', hint: '정가와 할인율을 입력하면 할인가를 바로 계산합니다.',
        stats: [['할인액', '0원'], ['최종가', '0원'], ['실질 할인율', '0%']] },
      'percent-of': { label: '전체의 X%', value: '0원', hint: '전체 값과 퍼센트를 입력하면 해당 값을 계산합니다.',
        stats: [['결과', '0원'], ['나머지', '0원']] },
      change: { label: '증감률', value: '0%', hint: '이전 값과 이후 값을 입력하면 증감률을 계산합니다.',
        stats: [['증감량', '0원'], ['증감률', '0%']] },
      reverse: { label: '전체 값', value: '0원', hint: '부분 값과 비율을 입력하면 전체 값을 역산합니다.',
        stats: [['전체 값', '0원'], ['나머지', '0원']] },
      margin: { label: '목표 판매가', value: '0원', hint: '원가와 목표 마진율을 입력하면 판매가를 계산합니다.',
        stats: [['목표 판매가', '0원'], ['마진액', '0원']] }
    };

    function isBlank(v) { return String(v === undefined || v === null ? '' : v).trim() === ''; }

    function zeroIfBlank(v) { return isBlank(v) ? '0' : v; }

    // 비어 있는 필드는 0으로 계산합니다. 0이면 계산할 수 없는 기준값만 입력 전(0 결과)으로 봅니다.
    function isPristine(input) {
      if (input.mode === 'discount') return isBlank(input.price);
      if (input.mode === 'percent-of') return isBlank(input.total);
      if (input.mode === 'change') return isBlank(input.before);
      if (input.mode === 'reverse') return isBlank(input.part) || isBlank(input.rate);
      if (input.mode === 'margin') return isBlank(input.cost);
      return true;
    }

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

    function readInputs() {
      var mode = modeSel.value;
      if (mode === 'discount') {
        return { mode: mode, price: document.getElementById('disc-price').value, rate: zeroIfBlank(document.getElementById('disc-rate').value), extra: document.getElementById('disc-extra').value };
      }
      if (mode === 'percent-of') {
        return { mode: mode, total: document.getElementById('pof-total').value, rate: zeroIfBlank(document.getElementById('pof-rate').value) };
      }
      if (mode === 'change') {
        return { mode: mode, before: document.getElementById('chg-before').value, after: zeroIfBlank(document.getElementById('chg-after').value) };
      }
      if (mode === 'reverse') {
        return { mode: mode, part: document.getElementById('rev-part').value, rate: document.getElementById('rev-rate').value };
      }
      if (mode === 'margin') {
        return { mode: mode, cost: document.getElementById('mar-cost').value, margin: zeroIfBlank(document.getElementById('mar-margin').value) };
      }
      return { mode: mode };
    }

    var lastResult = null;

    function calculate() {
      var input = readInputs();
      if (isPristine(input)) {
        lastResult = null;
        MoaZero.show(document.getElementById('percent-result'), ZERO[input.mode] || ZERO.discount);
        return;
      }
      var r = compute(input);
      lastResult = r;
      render(r);
    }

    function applyDefaults(mode) {
      var d = DEFAULTS[mode] || {};
      Object.keys(d).forEach(function (key) {
        var id = {
          discount: { price: 'disc-price', rate: 'disc-rate', extra: 'disc-extra' },
          'percent-of': { total: 'pof-total', rate: 'pof-rate' },
          change: { before: 'chg-before', after: 'chg-after' },
          reverse: { part: 'rev-part', rate: 'rev-rate' },
          margin: { cost: 'mar-cost', margin: 'mar-margin' }
        }[mode][key];
        setField(id, d[key]);
      });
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
        modeSel.value = 'discount';
        showPanel('discount');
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

  global.MoaPercent = {
    MODES: MODES,
    percentOf: percentOf,
    discount: discount,
    change: change,
    reverse: reverse,
    margin: margin,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
