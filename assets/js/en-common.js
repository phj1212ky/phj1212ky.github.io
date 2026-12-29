/*
 * MoaTool English pages — shared behaviour (en-common.js)
 *
 *  - Light/dark theme toggle (html[data-theme], saved as localStorage "moatool_theme";
 *    defaults to the system colour scheme on first visit).
 *  - Inputs ↔ URL hash (#key=value) sync for .calc-form (shareable result links) and
 *    the "Copy link" button ([data-copy-link]). The hash is not part of the page request,
 *    so inputs never reach the hosting server. Textareas are only added to the link when
 *    "Copy link" is pressed. Older ?key=value links still open.
 *  - Connects the PNG result-card buttons ([data-result-card-btn]) through MoaResultCard.
 *  - No external requests, no cookies.
 */
(function () {
  'use strict';

  // ---------- Theme (light / dark) ----------
  var THEME_KEY = 'moatool_theme';

  function readStoredTheme() {
    try {
      var v = window.localStorage.getItem(THEME_KEY);
      return (v === 'dark' || v === 'light') ? v : null;
    } catch (e) { return null; }
  }

  function storeTheme(theme) {
    try { window.localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
  }

  function preferredTheme() {
    var stored = readStoredTheme();
    if (stored) return stored;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    Array.prototype.forEach.call(buttons, function (btn) {
      var icon = btn.querySelector('[data-theme-icon]');
      if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      btn.setAttribute('title', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    });
  }

  function initTheme() {
    applyTheme(preferredTheme());
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.addEventListener('click', function () {
        var current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        var next = current === 'dark' ? 'light' : 'dark';
        storeTheme(next);
        applyTheme(next);
      });
    });
  }

  // ---------- Clipboard ----------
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

  // ---------- Inputs ↔ URL hash ----------
  var MAX_QS_LENGTH = 1200;
  var MAX_TEXT_LENGTH = 120;
  var SKIP_INPUT_TYPES = { file: 1, submit: 1, button: 1, reset: 1, hidden: 1, password: 1, image: 1 };

  // Hash values win; the query string is still read for links shared before the change.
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
    // Wake choice fields first, then re-apply values their listeners may have overwritten.
    restored.filter(isChoice).forEach(wake);
    restored.forEach(applyValue);
    // Wake the remaining inputs, then restore any choice those listeners switched.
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
        // Keep query parameters that are not calculator inputs (e.g. campaign tags); inputs go to the hash only.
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
      } catch (e) { /* history API unavailable */ }
    }

    function scheduleSync() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; syncNow(false); }, 300);
    }

    form.addEventListener('input', scheduleSync);
    form.addEventListener('change', scheduleSync);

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
          btn.textContent = ok ? 'Link copied' : 'Copy failed';
          setTimeout(function () { btn.textContent = label; }, 1600);
        });
      });
    });
  }

  function initResultCards() {
    if (window.MoaResultCard && typeof window.MoaResultCard.autoBind === 'function') {
      window.MoaResultCard.autoBind();
    }
  }

  function start() {
    initTheme();
    var state = initStateSync();
    initCopyButtons(state);
    initResultCards();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
