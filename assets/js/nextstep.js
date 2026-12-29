/*
 * 모아툴 — 결과 직후 '다음 단계' 순환 UX 보강 (nextstep.js)
 *
 *  - 결과 링크 복사 버튼([data-copy-link]): 현재 주소(입력값 포함)를 클립보드에 복사
 *  - 입력값 ↔ 주소 해시(#key=value) 동기화: 도구 페이지(.calc-form)에서 입력이 바뀌면
 *    history.replaceState로 주소를 갱신하고, 그 링크로 열면 입력값을 복원해 같은 결과를 보여 줍니다.
 *    해시는 페이지 요청에 포함되지 않으므로 입력값이 호스팅 서버로 가지 않습니다.
 *    글 입력(textarea)은 '결과 링크 복사'를 누를 때만, 짧은 글에 한해 담습니다.
 *    예전 ?key=value 링크도 계속 열립니다.
 *  - 최근 계산 기록: 도구를 열면 localStorage에 최근 사용 도구(최대 5개)를 기록하고
 *    홈의 #recent-tools 자리에 바로가기 칩으로 보여 줍니다. 입력값은 저장하지 않습니다.
 *  - 외부 요청·쿠키 없음.
 */
(function () {
  'use strict';

  var RECENT_KEY = 'moatool_recent_v1';
  var MAX_RECENT = 5;
  var MAX_QS_LENGTH = 1200;
  var MAX_TEXT_LENGTH = 120;
  var SKIP_INPUT_TYPES = {
    file: 1, submit: 1, button: 1, reset: 1, hidden: 1, password: 1, image: 1
  };

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { done(legacyCopy(text)); }
      );
      return;
    }
    done(legacyCopy(text));
  }

  // ---------- 최근 계산한 도구 (localStorage) ----------
  function readRecent() {
    var raw = null;
    try { raw = window.localStorage.getItem(RECENT_KEY); } catch (e) { return []; }
    if (!raw) return [];
    try {
      var list = JSON.parse(raw);
      if (Object.prototype.toString.call(list) !== '[object Array]') return [];
      return list.filter(function (item) {
        return item &&
          typeof item.href === 'string' && /^tools\/[a-z0-9-]+\/$/.test(item.href) &&
          typeof item.title === 'string' && item.title;
      }).slice(0, MAX_RECENT);
    } catch (e) {
      return [];
    }
  }

  function saveRecent(list) {
    try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function recordCurrentTool() {
    var m = window.location.pathname.match(/\/tools\/([a-z0-9-]+)\//);
    if (!m) return;
    var href = 'tools/' + m[1] + '/';
    var h1 = document.querySelector('h1');
    var title = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : m[1];
    if (!title) title = m[1];
    var list = readRecent().filter(function (item) { return item.href !== href; });
    list.unshift({ href: href, title: title });
    saveRecent(list.slice(0, MAX_RECENT));
  }

  function renderRecentOnHome() {
    var box = document.getElementById('recent-tools');
    if (!box) return;
    var list = readRecent();
    box.textContent = '';
    if (!list.length) { box.hidden = true; return; }
    var title = document.createElement('p');
    title.className = 'recent-tools-title';
    title.textContent = '최근 계산한 도구';
    box.appendChild(title);
    var wrap = document.createElement('div');
    wrap.className = 'recent-tools-list';
    list.forEach(function (item) {
      var a = document.createElement('a');
      a.setAttribute('href', item.href);
      a.textContent = item.title;
      wrap.appendChild(a);
    });
    box.appendChild(wrap);
    box.hidden = false;
  }

  // ---------- 입력값 ↔ 주소 해시 ----------
  // 해시 값을 우선하고, 예전 공유 링크의 쿼리스트링도 읽습니다.
  function readParams() {
    var params = new URLSearchParams(window.location.search);
    var hash = window.location.hash.slice(1);
    if (hash.indexOf('=') !== -1) {
      new URLSearchParams(hash).forEach(function (value, key) { params.set(key, value); });
    }
    return params;
  }
  function fieldControls(form) {
    var els = form.querySelectorAll('input, select, textarea');
    var out = [];
    Array.prototype.forEach.call(els, function (el) {
      if (el.disabled) return;
      var tag = el.tagName.toLowerCase();
      var type = (tag === 'input') ? (el.getAttribute('type') || 'text').toLowerCase() : tag;
      if (tag === 'input' && SKIP_INPUT_TYPES[type]) return;
      if (type === 'radio') {
        if (!el.name) return;
        out.push({ el: el, key: el.name, kind: 'radio' });
        return;
      }
      var key = el.id || el.name;
      if (!key) return;
      if (type === 'checkbox') { out.push({ el: el, key: key, kind: 'checkbox' }); return; }
      if (tag === 'textarea') { out.push({ el: el, key: key, kind: 'text' }); return; }
      out.push({ el: el, key: key, kind: 'value' });
    });
    return out;
  }

  function serializeState(controls, includeText) {
    var params = new URLSearchParams();
    var radioDone = {};
    controls.forEach(function (c) {
      var el = c.el;
      if (c.kind === 'radio') {
        if (el.checked && !radioDone[c.key]) {
          params.set(c.key, el.value);
          radioDone[c.key] = 1;
        }
        return;
      }
      if (c.kind === 'checkbox') {
        params.set(c.key, el.checked ? '1' : '0');
        return;
      }
      var val = (el.value == null) ? '' : String(el.value);
      if (c.kind === 'text' && (!includeText || val.length > MAX_TEXT_LENGTH)) return;
      if (val !== '') params.set(c.key, val);
    });
    return params;
  }

  function restoreState(form, controls) {
    var params = readParams();
    if (!params.toString()) return;
    var restored = [];
    controls.forEach(function (c) {
      if (!params.has(c.key)) return;
      var val = params.get(c.key);
      var el = c.el;
      if (c.kind === 'radio') {
        el.checked = (el.value === val);
        if (el.checked) restored.push(c);
        return;
      }
      if (c.kind === 'checkbox') {
        el.checked = (val === '1' || val === 'true');
        restored.push(c);
        return;
      }
      el.value = val;
      restored.push(c);
    });
    if (!restored.length) return;

    // 1) 모드 전환 등 select/radio의 change 리스너가 먼저 동작하게 함
    restored.forEach(function (c) {
      if (c.kind === 'radio') c.el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    restored.forEach(function (c) {
      if (c.el.tagName && c.el.tagName.toLowerCase() === 'select') {
        c.el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    function isChoice(c) { return c.kind === 'radio' || c.el.tagName.toLowerCase() === 'select'; }
    function wake(c) {
      c.el.dispatchEvent(new Event('input', { bubbles: true }));
      if (c.kind === 'checkbox' || c.kind === 'radio') {
        c.el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    function applyValue(c) {
      var val = params.get(c.key);
      if (c.kind === 'radio') { c.el.checked = (c.el.value === val); return; }
      if (c.kind === 'checkbox') { c.el.checked = (val === '1' || val === 'true'); return; }
      c.el.value = val;
    }
    // 2) 선택 항목의 input 리스너도 먼저 깨운 뒤, 그때 기본값으로 덮인 입력을 다시 적용
    restored.filter(isChoice).forEach(wake);
    restored.forEach(applyValue);
    // 3) 나머지 입력의 계산 리스너를 깨우고, 그 사이 '직접 입력' 등으로 바뀐 선택 항목을 되돌림
    restored.filter(function (c) { return !isChoice(c); }).forEach(wake);
    restored.filter(isChoice).forEach(applyValue);
    form.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function initStateSync() {
    var form = document.querySelector('.calc-form');
    if (!form) return null;
    var controls = fieldControls(form);
    if (!controls.length) return null;

    restoreState(form, controls);

    var timer = null;

    function syncNow(clear, includeText) {
      try {
        // 이 도구의 입력값이 아닌 쿼리(예: 유입 태그)는 그대로 두고, 입력값은 해시로만 씁니다.
        var managed = {};
        controls.forEach(function (c) { managed[c.key] = 1; });
        var query = new URLSearchParams();
        new URLSearchParams(window.location.search).forEach(function (value, key) {
          if (!managed[key]) query.append(key, value);
        });
        var state = clear ? '' : serializeState(controls, includeText).toString();
        if (state.length > MAX_QS_LENGTH) return;
        var qs = query.toString();
        var url = window.location.pathname + (qs ? '?' + qs : '') + (state ? '#' + state : '');
        window.history.replaceState(null, '', url);
      } catch (e) { /* history API 사용 불가 환경 무시 */ }
    }

    function scheduleSync() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; syncNow(false); }, 300);
    }

    form.addEventListener('input', scheduleSync);
    form.addEventListener('change', scheduleSync);

    // 초기화/예시 버튼 뒤에도 주소를 맞춤 (도구 자체 클릭 리스너가 먼저 실행된 다음)
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var btn = t.closest('button[id]');
      if (!btn || !form.contains(btn)) return;
      var id = btn.id || '';
      if (/-reset$/.test(id)) {
        setTimeout(function () { syncNow(true); }, 0);
      } else if (/-example$/.test(id)) {
        setTimeout(function () { syncNow(false); }, 0);
      }
    });

    return { syncNow: syncNow };
  }

  function initCopyButtons(state) {
    var buttons = document.querySelectorAll('[data-copy-link]');
    Array.prototype.forEach.call(buttons, function (btn) {
      var label = btn.textContent;
      btn.addEventListener('click', function () {
        if (state && state.syncNow) state.syncNow(false, true);
        copyText(window.location.href, function (ok) {
          btn.textContent = ok ? '링크 복사됨' : '복사 실패';
          setTimeout(function () { btn.textContent = label; }, 1600);
        });
      });
    });
  }

  function start() {
    var state = initStateSync();
    initCopyButtons(state);
    recordCurrentTool();
    renderRecentOnHome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  // ---------- 결과 카드(PNG 공유·저장) 버튼 자동 연결 (result-card.js) ----------
  function initResultCards() {
    if (window.MoaResultCard) window.MoaResultCard.autoBind();
  }
  if (document.readyState === 'complete') {
    initResultCards();
  } else {
    document.addEventListener('DOMContentLoaded', initResultCards);
  }
})();
