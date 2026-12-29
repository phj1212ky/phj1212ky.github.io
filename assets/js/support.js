/*
 * 모아툴 후원·제휴 컴포넌트 로더
 *
 *  - site-config.js 의 support.enabled === true 이고 support.url 이 http(s) 주소일 때만
 *    [data-support-card] 후원 배너를 표시하고 후원 링크를 연결합니다.
 *  - site-config.js 의 partners 배열에 유효한 항목(title + http(s) url)이 있을 때만
 *    [data-partner-slot] 자리에 제휴 카드를 그립니다.
 *  - 외부 스크립트·쿠키·네트워크 요청을 만들지 않습니다(일반 링크만 사용).
 *  - 지원 중인 설정이 없으면 모든 자리는 hidden 상태로 남습니다.
 */
(function () {
  'use strict';

  var cfg = window.SITE_CONFIG || {};

  function httpUrl(value) {
    return (typeof value === 'string' && /^https?:\/\/[^\s]+$/i.test(value.trim())) ? value.trim() : '';
  }

  // ---------- 후원 배너 ----------
  var support = cfg.support || {};
  var supportUrl = (support.enabled === true) ? httpUrl(support.url) : '';
  var cards = document.querySelectorAll('[data-support-card]');
  Array.prototype.forEach.call(cards, function (card) {
    if (!supportUrl) {
      card.hidden = true;
      return;
    }
    var link = card.querySelector('[data-support-link]');
    if (link) {
      link.setAttribute('href', supportUrl);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      if (typeof support.label === 'string' && support.label) link.textContent = support.label;
    }
    var note = card.querySelector('[data-support-note]');
    if (note && typeof support.note === 'string' && support.note) note.textContent = support.note;
    card.hidden = false;
  });

  // ---------- 제휴(파트너) 카드 ----------
  // 광고 표시는 항상 링크보다 먼저 나옵니다. 항목별 disclosure는 이 문구를 대신하지 않고 덧붙습니다.
  var DEFAULT_DISCLOSURE = '[광고] 이 링크로 구매하면 운영자가 판매사로부터 수수료를 받습니다.';
  var PAGE_NOTICE = '[광고] 이 페이지에는 제휴 링크가 있습니다. 그 링크로 구매하면 운영자가 판매사로부터 수수료를 받습니다.';
  var shown = false;
  var partners = Array.isArray(cfg.partners) ? cfg.partners : [];
  var valid = partners.filter(function (p) {
    return p && typeof p.title === 'string' && p.title && httpUrl(p.url);
  });
  // 도구·가이드 폴더 이름. 자리 이름이 "guides"처럼 공용이어도 특정 페이지를 지정할 수 있습니다.
  var pathMatch = window.location.pathname.match(/\/(?:tools|guides)\/([a-z0-9-]+)\//);
  var pageKey = pathMatch ? pathMatch[1] : '';

  function itemsFor(key) {
    return valid.filter(function (item) {
      var s = (typeof item.slot === 'string' && item.slot) ? item.slot : '*';
      return s === '*' || s === key || (pageKey && s === pageKey);
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // 제휴 자리 마크업이 없는 도구 페이지에는 표시할 항목이 있을 때만 본문 끝에 자리를 만듭니다.
  var main = document.getElementById('main');
  if (main && pageKey && !document.querySelector('[data-partner-slot]') && itemsFor(pageKey).length) {
    var added = el('aside', 'partner-slot');
    added.setAttribute('data-partner-slot', pageKey);
    main.appendChild(added);
  }

  var slots = document.querySelectorAll('[data-partner-slot]');
  Array.prototype.forEach.call(slots, function (slotEl) {
    var list = itemsFor(slotEl.getAttribute('data-partner-slot') || '*');
    slotEl.innerHTML = '';
    if (!list.length) {
      slotEl.hidden = true;
      return;
    }
    slotEl.setAttribute('aria-label', '광고(제휴 링크)');

    var title = (typeof cfg.partnerTitle === 'string' && cfg.partnerTitle) ? cfg.partnerTitle : '관련 상품 광고';
    slotEl.appendChild(el('h2', 'partner-slot-title', title));

    var disclosures = [DEFAULT_DISCLOSURE];
    list.forEach(function (item) {
      var d = item.disclosure;
      if (typeof d === 'string' && d && disclosures.indexOf(d) === -1) disclosures.push(d);
    });
    disclosures.forEach(function (d) {
      slotEl.appendChild(el('p', 'partner-disclosure', d));
    });

    var grid = el('div', 'partner-grid');
    list.forEach(function (item) {
      var a = el('a', 'partner-card');
      a.setAttribute('href', httpUrl(item.url));
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'sponsored noopener');
      a.appendChild(el('span', 'partner-badge', item.badge ? '광고 · ' + item.badge : '광고'));
      a.appendChild(el('span', 'partner-card-title', item.title));
      if (typeof item.desc === 'string' && item.desc) a.appendChild(el('span', 'partner-card-desc', item.desc));
      if (typeof item.cta === 'string' && item.cta) a.appendChild(el('span', 'partner-card-cta', item.cta + ' →'));
      grid.appendChild(a);
    });
    slotEl.appendChild(grid);
    slotEl.hidden = false;
    shown = true;
  });

  // 카드가 본문 아래쪽에 있으므로, 제휴 카드가 있는 페이지는 제목 바로 아래에서도 알립니다.
  var h1 = shown && main ? main.querySelector('h1') : null;
  if (h1) h1.insertAdjacentElement('afterend', el('p', 'partner-disclosure', PAGE_NOTICE));
})();
