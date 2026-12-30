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
