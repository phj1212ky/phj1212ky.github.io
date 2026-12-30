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

/*
 * 숫자 입력칸 천 단위 쉼표: data-comma가 붙은 input(type="text", inputmode="numeric").
 *  - 입력·붙여넣기 때마다 숫자만 남기고 3자리마다 쉼표를 넣으며, 커서 앞 숫자 개수를 유지합니다.
 *  - 쉼표 옆에서 Backspace/Delete를 누르면 쉼표가 아니라 이웃 숫자를 지웁니다.
 *  - 프로그램이 el.value = '50000000'처럼 값을 넣어도(초기화·예시·프리셋) 자동으로 '50,000,000'이 됩니다.
 *  - 값은 쉼표가 포함된 문자열로 들어가지만 각 계산기의 toNumber()가 쉼표를 제거해 읽으므로 계산에는 영향이 없습니다.
 *  - 초기값은 value 속성도 포맷해 두어 form.reset() 뒤에도 쉼표가 유지됩니다.
 */
(function () {
  'use strict';

  var nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  var isNumeric = /[0-9]/;

  function format(raw) {
    var s = raw === null || raw === undefined ? '' : String(raw);
    var negative = /^\s*-/.test(s);
    var digits = s.replace(/[^0-9]/g, '');
    if (!digits) return negative ? '-' : '';
    digits = digits.replace(/^0+(?=\d)/, '');
    var out = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return negative ? '-' + out : out;
  }

  function countDigits(s, upto) {
    var part = upto === undefined || upto === null ? s : s.slice(0, upto);
    var seen = 0;
    for (var i = 0; i < part.length; i++) {
      if (isNumeric.test(part.charAt(i))) seen++;
    }
    return seen;
  }

  function caretAfterDigits(formatted, count) {
    if (count <= 0) return formatted.charAt(0) === '-' ? 1 : 0;
    var seen = 0;
    for (var i = 0; i < formatted.length; i++) {
      if (isNumeric.test(formatted.charAt(i))) {
        seen++;
        if (seen >= count) return i + 1;
      }
    }
    return formatted.length;
  }

  function isCommaInput(el) {
    return !!(el && el.matches && el.matches('input[data-comma]'));
  }

  function formatElement(el, keepCaret) {
    var raw = nativeValue.get.call(el);
    var formatted = format(raw);
    if (formatted === raw) return;
    var digitsBefore = keepCaret && el.selectionStart !== null ? countDigits(raw, el.selectionStart) : null;
    nativeValue.set.call(el, formatted);
    if (digitsBefore !== null) {
      var pos = caretAfterDigits(formatted, digitsBefore);
      try { el.setSelectionRange(pos, pos); } catch (e) { /* selection unsupported */ }
    }
  }

  function install(el) {
    if (el.__moaComma) return;
    el.__moaComma = true;

    // 프로그램이 값을 대입할 때도 쉼표 포맷을 적용한다.
    Object.defineProperty(el, 'value', {
      configurable: true,
      enumerable: true,
      get: function () { return nativeValue.get.call(el); },
      set: function (v) { nativeValue.set.call(el, format(v)); }
    });

    var initial = nativeValue.get.call(el);
    var formatted = format(initial);
    if (formatted !== initial) nativeValue.set.call(el, formatted);
    if (initial !== '') el.setAttribute('value', formatted);
  }

  function initAll(root) {
    var list = (root || document).querySelectorAll('input[data-comma]');
    Array.prototype.forEach.call(list, install);
  }

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!isCommaInput(el) || e.isComposing) return;
    formatElement(el, true);
  }, true);

  document.addEventListener('compositionend', function (e) {
    var el = e.target;
    if (!isCommaInput(el)) return;
    formatElement(el, true);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' && e.key !== 'Delete') return;
    var el = e.target;
    if (!isCommaInput(el)) return;
    if (el.selectionStart === null || el.selectionStart !== el.selectionEnd) return;
    var start = el.selectionStart;
    var v = nativeValue.get.call(el);
    var remove = -1;
    if (e.key === 'Backspace' && start > 0 && v.charAt(start - 1) === ',') {
      remove = countDigits(v, start) - 1;
    } else if (e.key === 'Delete' && start < v.length && v.charAt(start) === ',') {
      remove = countDigits(v, start);
    }
    if (remove < 0) return;
    var digits = v.replace(/[^0-9]/g, '');
    if (remove >= digits.length) return;
    e.preventDefault();
    var negative = v.charAt(0) === '-';
    digits = digits.slice(0, remove) + digits.slice(remove + 1);
    var next = format((negative ? '-' : '') + digits);
    nativeValue.set.call(el, next);
    var pos = caretAfterDigits(next, remove);
    try { el.setSelectionRange(pos, pos); } catch (err) { /* ignore */ }
    // 계산기 스크립트가 바뀐 값을 다시 계산하도록 input 이벤트를 알린다.
    try {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (err2) { /* old browsers */ }
  }, true);

  // form.reset()은 value 속성의 기본값으로 되돌린 뒤이므로 다음 틱에 한 번 더 포맷한다.
  document.addEventListener('reset', function (e) {
    var form = e.target;
    if (!form || !form.querySelectorAll) return;
    window.setTimeout(function () {
      Array.prototype.forEach.call(form.querySelectorAll('input[data-comma]'), function (el) {
        formatElement(el, false);
      });
    }, 0);
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(document); });
  } else {
    initAll(document);
  }

  window.MoaComma = { format: format, refresh: function (root) { initAll(root || document); } };
})();

/*
 * 모바일 표 정리: 넓은 표(열 4개 이상)는 각 행을 카드처럼 세로로 보여 줍니다.
 *  - 표 머리글(thead)의 열 이름을 각 칸의 data-label로 붙여 어느 값인지 알 수 있게 합니다.
 *  - 긴 문장이 들어 있는 칸은 카드에서 한 줄 전체를 차지하도록 is-long 클래스를 붙입니다.
 *  - 계산 결과로 나중에 그려지는 표도 MutationObserver로 다시 살펴봅니다.
 *  - 데스크톱 레이아웃은 그대로이고, 카드 스타일은 style.css의 모바일(≤640px) 규칙에서만 적용됩니다.
 */
(function () {
  'use strict';

  var WIDE_COLS = 3;
  var LONG_CHARS = 14;

  function cleanText(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function enhance(table) {
    if (!table || table.nodeType !== 1) return;
    var rows = table.rows;
    if (!rows || !rows.length) return;

    var headRow = null;
    if (table.tHead && table.tHead.rows.length) {
      headRow = table.tHead.rows[table.tHead.rows.length - 1];
    }
    var labels = [];
    var headCols = 0;
    if (headRow) {
      for (var h = 0; h < headRow.cells.length; h++) {
        labels.push(cleanText(headRow.cells[h]));
        headCols += headRow.cells[h].colSpan || 1;
      }
    }

    var maxCols = headCols;
    for (var i = 0; i < rows.length; i++) {
      var n = 0;
      for (var j = 0; j < rows[i].cells.length; j++) n += rows[i].cells[j].colSpan || 1;
      if (n > maxCols) maxCols = n;
    }

    var wide = maxCols >= WIDE_COLS && labels.length > 0;
    table.classList.toggle('is-wide', wide);

    if (!labels.length) return;
    var bodies = table.tBodies;
    for (var b = 0; b < bodies.length; b++) {
      var trs = bodies[b].rows;
      for (var r = 0; r < trs.length; r++) {
        var cells = trs[r].cells;
        var col = 0;
        for (var c = 0; c < cells.length; c++) {
          var cell = cells[c];
          var span = cell.colSpan || 1;
          if (span === 1 && labels[col]) cell.setAttribute('data-label', labels[col]);
          if (cell.tagName === 'TD') {
            var txt = cleanText(cell);
            cell.classList.toggle('is-long', txt.length > LONG_CHARS);
          }
          col += span;
        }
      }
    }
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    var tables = root.querySelectorAll('table.info, table.data');
    for (var i = 0; i < tables.length; i++) enhance(tables[i]);
  }

  function start() {
    scan(document);
    if (!window.MutationObserver || !document.body) return;
    var queued = false;
    function queue() {
      if (queued) return;
      queued = true;
      var run = function () { queued = false; scan(document); };
      if (window.requestAnimationFrame) window.requestAnimationFrame(run);
      else window.setTimeout(run, 0);
    }
    var obs = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node.nodeType !== 1) continue;
          if (node.tagName === 'TABLE' || (node.querySelector && node.querySelector('table.info, table.data'))) {
            queue();
            return;
          }
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.MoaTables = { refresh: function (root) { scan(root || document); } };
})();

/*
 * 계산기 초기(미입력) 상태: 아직 값을 입력하지 않은 방문자에게는 모든 계산값을 0으로 보여 줍니다.
 * 각 계산기는 입력이 비어 있을 때 MoaZero.show(box, { label, value, hint, stats })를 호출합니다.
 * stats는 [[라벨, 값], ...] 형태이며 모든 값은 0으로 넘깁니다.
 */
(function () {
  'use strict';

  function badgeText() {
    return document.documentElement.lang === 'en' ? 'Enter a value to calculate' : '값을 입력하면 계산됩니다';
  }

  function show(box, cfg) {
    if (!box) return;
    window.MOA_RESULT_DATA = null;
    cfg = cfg || {};
    var stats = cfg.stats || [];
    var html = '';
    html += '<div class="result-badge free" id="result-badge">' + (cfg.badge || badgeText()) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + (cfg.label || '') + '</span>';
    html += '  <span class="result-value" id="out-main">' + (cfg.value || '0') + '</span>';
    html += '</div>';
    if (cfg.hint) html += '<p class="result-sub" id="out-summary">' + cfg.hint + '</p>';
    if (stats.length) {
      html += '<div class="stat-grid' + (stats.length >= 3 ? ' cols-3' : '') + '">';
      for (var i = 0; i < stats.length; i++) {
        html += '  <div class="stat"><div class="stat-label">' + stats[i][0] + '</div><div class="stat-value">' + stats[i][1] + '</div></div>';
      }
      html += '</div>';
    }
    box.innerHTML = html;
  }

  window.MoaZero = { show: show, badgeText: badgeText };
})();
