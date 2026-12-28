/*
 * 모아툴 홈 — 도구 검색·카테고리 빠른 필터 (home.js)
 *
 * 외부 요청·저장 없이 브라우저 안에서만 동작합니다.
 *  - .filter-chip[data-filter] 버튼: 전체 / 세금·금융 / 직장·커리어 / 쇼핑·직구 / 생활·부동산
 *  - #tool-search 입력: 카드 제목·설명·키워드(data-keywords)에서 검색
 *  - 결과에 따라 .tool-card[hidden] 처리, #filter-status·#tool-empty 갱신
 *  - 주소의 ?cat=finance 같은 값으로 들어오면 해당 카테고리를 자동 선택
 */
(function () {
  'use strict';

  function normalize(value) {
    return String(value || '').toLowerCase().replace(/\s+/g, '');
  }

  function init() {
    var grid = document.getElementById('tool-grid');
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.tool-card'));
    var chips = Array.prototype.slice.call(document.querySelectorAll('.filter-chip[data-filter]'));
    var input = document.getElementById('tool-search');
    var status = document.getElementById('filter-status');
    var empty = document.getElementById('tool-empty');
    var active = 'all';

    cards.forEach(function (card) {
      card.setAttribute('data-search', normalize(
        (card.querySelector('h3') ? card.querySelector('h3').textContent : '') + ' ' +
        (card.querySelector('p') ? card.querySelector('p').textContent : '') + ' ' +
        (card.getAttribute('data-keywords') || '')
      ));
    });

    function findChip(filter) {
      for (var i = 0; i < chips.length; i++) {
        if (chips[i].getAttribute('data-filter') === filter) return chips[i];
      }
      return null;
    }

    function activeLabel() {
      var chip = findChip(active);
      if (chip) return chip.getAttribute('data-label') || chip.textContent.replace(/\d+/g, '').trim();
      return '전체';
    }

    function syncChips() {
      chips.forEach(function (c) {
        var on = c.getAttribute('data-filter') === active;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function apply() {
      var q = normalize(input ? input.value : '');
      var shown = 0;

      cards.forEach(function (card) {
        var cat = card.getAttribute('data-category') || '';
        var okCat = active === 'all' || cat === active;
        var okQuery = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
        var show = okCat && okQuery;
        if (show) {
          card.hidden = false;
          shown += 1;
        } else {
          card.hidden = true;
        }
      });

      if (empty) empty.hidden = shown !== 0;
      if (status) {
        status.textContent = (q ? '검색 결과' : activeLabel()) + ' · ' + shown + '개 도구';
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        active = chip.getAttribute('data-filter') || 'all';
        syncChips();
        apply();
      });
    });

    if (input) {
      input.addEventListener('input', apply);
      input.addEventListener('search', apply);
    }

    // ?cat=... 로 들어오면 해당 카테고리 필터를 켠 채로 시작
    try {
      var params = new URLSearchParams(window.location.search);
      var preset = params.get('cat');
      if (preset && findChip(preset)) {
        active = preset;
        syncChips();
      }
    } catch (err) {
      /* URLSearchParams를 지원하지 않으면 전체로 시작 */
    }

    apply();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
