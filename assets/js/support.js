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
  var DEFAULT_DISCLOSURE = '이 영역에는 제휴 링크가 포함되어 있으며, 링크를 통한 구매·가입 시 모아툴이 일정 수수료를 받을 수 있습니다. 이용자에게 추가 비용은 없습니다.';
  var partners = (Object.prototype.toString.call(cfg.partners) === '[object Array]') ? cfg.partners : [];
  var valid = [];
  var i;
  for (i = 0; i < partners.length; i++) {
    var p = partners[i];
    if (p && typeof p.title === 'string' && p.title && httpUrl(p.url)) valid.push(p);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var slots = document.querySelectorAll('[data-partner-slot]');
  Array.prototype.forEach.call(slots, function (slotEl) {
    var key = slotEl.getAttribute('data-partner-slot') || '*';
    var list = valid.filter(function (item) {
      var s = (typeof item.slot === 'string' && item.slot) ? item.slot : '*';
      return s === '*' || s === key;
    });
    slotEl.innerHTML = '';
    if (!list.length) {
      slotEl.hidden = true;
      return;
    }

    var head = el('div', 'partner-slot-head');
    var title = (typeof cfg.partnerTitle === 'string' && cfg.partnerTitle) ? cfg.partnerTitle : '함께 쓰면 좋은 도구';
    head.appendChild(el('h2', 'partner-slot-title', title));
    slotEl.appendChild(head);

    var grid = el('div', 'partner-grid');
    var disclosures = [];
    for (var j = 0; j < list.length; j++) {
      var item = list[j];
      var a = el('a', 'partner-card');
      a.setAttribute('href', httpUrl(item.url));
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'sponsored nofollow noopener noreferrer');
      a.appendChild(el('span', 'partner-badge', item.badge || '제휴'));
      a.appendChild(el('span', 'partner-card-title', item.title));
      if (typeof item.desc === 'string' && item.desc) a.appendChild(el('span', 'partner-card-desc', item.desc));
      if (typeof item.cta === 'string' && item.cta) a.appendChild(el('span', 'partner-card-cta', item.cta + ' →'));
      grid.appendChild(a);
      var d = (typeof item.disclosure === 'string' && item.disclosure) ? item.disclosure : DEFAULT_DISCLOSURE;
      if (disclosures.indexOf(d) === -1) disclosures.push(d);
    }
    slotEl.appendChild(grid);
    for (var k = 0; k < disclosures.length; k++) {
      slotEl.appendChild(el('p', 'partner-disclosure', disclosures[k]));
    }
    slotEl.hidden = false;
  });
})();
