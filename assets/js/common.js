/*
 * 모든 페이지 공통 동작: 모바일 메뉴, 헤더 카테고리 드롭다운, 저작권 연도
 */
(function () {
  'use strict';

  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.getElementById('site-nav');
  var groups = Array.prototype.slice.call(document.querySelectorAll('.nav-group'));
  var desktopQuery = window.matchMedia ? window.matchMedia('(min-width: 861px)') : null;

  function setGroup(group, open) {
    var btn = group.querySelector('.nav-group-btn');
    group.classList.toggle('is-open', open);
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function closeGroups(except) {
    groups.forEach(function (group) {
      if (group !== except) setGroup(group, false);
    });
  }

  function isDesktop() {
    return !desktopQuery || desktopQuery.matches;
  }

  // 데스크톱에서는 CSS :hover로도 패널이 열립니다(.nav-group:hover .nav-panel).
  // 클릭·키보드(Enter/Space)는 is-open 클래스로 열고 닫는 '고정' 역할을 합니다.
  groups.forEach(function (group) {
    var btn = group.querySelector('.nav-group-btn');
    if (!btn) return;

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var willOpen = !group.classList.contains('is-open');
      closeGroups(group);
      setGroup(group, willOpen);
    });

    group.addEventListener('focusout', function (e) {
      if (!isDesktop()) return;
      if (e.relatedTarget && group.contains(e.relatedTarget)) return;
      setGroup(group, false);
    });
  });

  if (groups.length) {
    document.addEventListener('click', function (e) {
      var target = e.target;
      var inside = false;
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].contains(target)) { inside = true; break; }
      }
      if (!inside) closeGroups(null);
    });
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open) closeGroups(null);
    });

    nav.addEventListener('click', function (e) {
      if (e.target && e.target.tagName === 'A' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        closeGroups(null);
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var openGroup = null;
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].classList.contains('is-open')) { openGroup = groups[i]; break; }
    }
    if (openGroup) {
      closeGroups(null);
      var openBtn = openGroup.querySelector('.nav-group-btn');
      if (openBtn) openBtn.focus();
      return;
    }
    if (nav && nav.classList.contains('is-open') && toggle) {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });

  var yearEls = document.querySelectorAll('[data-year]');
  var kstYear = new Date(Date.now() + 9 * 3600 * 1000).getUTCFullYear();
  var yearText = kstYear <= 2027 ? '2026–2027' : String(kstYear);
  Array.prototype.forEach.call(yearEls, function (el) {
    el.textContent = yearText;
  });
})();

/*
 * 휴대폰 결과 막대: 계산 결과가 화면 아래에 있을 때만 대표 값을 하단에 보여 줍니다.
 * 결과가 보이거나 지나가면 숨기고, 누르면 결과로 이동합니다. 입력값은 저장·전송하지 않습니다.
 */
(function () {
  'use strict';
  var box = document.querySelector('.calculator .calc-result');
  if (!box || !window.matchMedia || !window.requestAnimationFrame) return;
  var narrow = window.matchMedia('(max-width: 900px)');
  var bar = document.createElement('button');
  var text = document.createElement('span');
  var label = document.createElement('span');
  var value = document.createElement('span');
  var go = document.createElement('span');
  bar.type = 'button';
  bar.className = 'result-bar';
  text.className = 'result-bar-text';
  label.className = 'result-bar-label';
  value.className = 'result-bar-value';
  go.className = 'result-bar-go';
  go.textContent = document.documentElement.lang === 'en' ? 'Details ↓' : '자세히 ↓';
  text.appendChild(label);
  text.appendChild(value);
  bar.appendChild(text);
  bar.appendChild(go);
  document.body.appendChild(bar);

  var waiting = false;
  function clean(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function update() {
    waiting = false;
    var main = box.querySelector('.result-main');
    var error = box.querySelector('.result-badge.error');
    var target = main || error;
    var show = narrow.matches && !!target && target.getBoundingClientRect().top > window.innerHeight - 40;
    if (show) {
      label.textContent = main ? clean(main.querySelector('.result-label')) : clean(error);
      value.textContent = main ? clean(main.querySelector('.result-value')) : clean(error.nextElementSibling);
      show = value.textContent !== '';
    }
    bar.classList.toggle('is-visible', show);
  }
  function queue() {
    if (waiting) return;
    waiting = true;
    window.requestAnimationFrame(update);
  }
  bar.addEventListener('click', function () {
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var top = box.getBoundingClientRect().top + window.pageYOffset - 80;
    window.scrollTo({ top: top, behavior: calm ? 'auto' : 'smooth' });
  });
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  if (window.MutationObserver) {
    new MutationObserver(queue).observe(box, { childList: true, subtree: true, characterData: true });
  }
  queue();
})();
