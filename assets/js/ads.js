/*
 * AdSense 광고 자리 로더
 *  - adsEnabled === true 이고 adsenseClient 가 설정된 경우에만 광고를 붙입니다.
 *  - 승인 전에는 각 페이지의 .ad-slot 자리에 안내 문구만 남습니다.
 */
(function () {
  'use strict';

  var cfg = window.SITE_CONFIG || {};
  if (!cfg.adsEnabled || !cfg.adsenseClient) return;

  var scriptId = 'moatool-adsense-script';
  var existing = document.querySelector('script[src*="adsbygoogle.js"]');
  if (!existing && !document.getElementById(scriptId)) {
    var s = document.createElement('script');
    s.id = scriptId;
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.adsenseClient);
    document.head.appendChild(s);
  }

  var slots = cfg.adsenseSlots || {};
  var nodes = document.querySelectorAll('.ad-slot[data-ad-slot]');

  Array.prototype.forEach.call(nodes, function (slotEl) {
    var key = slotEl.getAttribute('data-ad-slot');
    var slotId = slots[key];
    if (!slotId) return;

    slotEl.innerHTML = '';
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', cfg.adsenseClient);
    ins.setAttribute('data-ad-slot', String(slotId));
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    slotEl.appendChild(ins);

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      /* 광고 스크립트가 아직 로드되지 않았으면 다음 기회에 다시 시도됩니다. */
    }
  });
})();
