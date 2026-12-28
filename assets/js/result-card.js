/*!
 * MoaResultCard (result-card.js) — 모아툴 계산 결과 요약 카드(PNG) 생성기
 * 버전: 1.0.0 · 무의존 · Canvas 2D · 외부 요청 0 · 쿠키 0
 *
 * 사용 예 (도구 페이지, 모든 계산기 공통):
 *   <script src="../../assets/js/result-card.js" defer></script>
 *   <button type="button" class="btn btn-ghost" id="loan-card-share">결과 이미지 공유</button>
 *
 *   var data = {
 *     toolId: 'loan-calculator',
 *     title: '대출 이자 계산기',
 *     subtitle: '1억 원 · 연 4.5% · 30년 · 원리금균등',
 *     main: { label: '월 상환액', value: '529,465원', note: '총 상환액 190,607,000원' },
 *     items: [
 *       { label: '총 이자', value: '90,607,000원' },
 *       { label: '총 상환액', value: '190,607,000원', emphasis: true }
 *     ],
 *     footnote: '참고용 추정치 · 2026.12.28 기준'
 *   };
 *   MoaResultCard.attach(document.getElementById('loan-card-share'), function () { return data; });
 *
 * API 요약
 *   MoaResultCard.createCanvas(data, options)   → <canvas> (1080×1350 또는 1080×1080)
 *   MoaResultCard.toDataURL(data, options)      → PNG data URL 문자열
 *   MoaResultCard.toBlob(data, options)         → Promise<{blob, filename, bytes, canvas}>
 *   MoaResultCard.download(data, options)       → Promise<{method:'download', filename, bytes}>
 *   MoaResultCard.share(data, options)          → Promise<{method:'shared'|'download'|'cancelled', ...}>
 *   MoaResultCard.copyShareText(data, options)  → Promise<boolean>
 *   MoaResultCard.shareText(data, options)      → 공유용 텍스트
 *   MoaResultCard.filename(data, options)       → 파일명 (moatool-<도구>-<날짜>.png)
 *   MoaResultCard.attach(button, getData, opts) → {button, destroy}
 *   MoaResultCard.warm(data, options)           → 클릭 전에 미리 PNG를 만들어 둠 (Web Share 사용자 제스처 보존)
 *   MoaResultCard.formatNumber(1234567)         → "1,234,567"
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MoaResultCard = factory();
  }
}(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var DEFAULT_SITE_URL = 'https://phj1212ky.github.io';
  var BRAND = '모아툴';
  var BRAND_EN = 'MoaTool';

  /* 페이지 언어(data.locale / options.locale / <html lang>)에 따른 카드 문구.
     기본값은 한국어라 기존 페이지 출력은 그대로입니다. 영어 페이지는 <html lang="en">만으로 자동 적용됩니다. */
  var TEXT = {
    ko: {
      footerTag: ' — 무료 계산기',
      footerMeta: '회원가입 없이 무료',
      dateText: function (date) { return date + ' 기준'; },
      footnote: function (date) { return '참고용 추정치 · ' + date + ' 기준'; },
      tryPrefix: '직접 계산해보기 → '
    },
    en: {
      footerTag: ' — Free Calculator',
      footerMeta: 'Free · No sign-up',
      dateText: function (date) { return 'as of ' + date; },
      footnote: function (date) { return 'Estimate only · as of ' + date; },
      tryPrefix: 'Try it yourself → '
    }
  };

  function localeOf(data, options) {
    var raw = (options && options.locale) || (data && data.locale);
    if (!raw && typeof document !== 'undefined' && document.documentElement) raw = document.documentElement.lang;
    return /^en/i.test(String(raw || '')) ? 'en' : 'ko';
  }

  var FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "맑은 고딕", sans-serif';

  /* 사이트 카테고리 색상(style.css)과 동일 — 도구만 넘기면 테마 자동 선택 */
  var THEMES = {
    finance:  { name: 'finance',  main: '#2b57e8', dark: '#1633a8', light: '#6a8cf7', soft: '#eaf0ff', badge: '세금·금융', badgeEn: 'Finance' },
    career:   { name: 'career',   main: '#c2410c', dark: '#7c2a08', light: '#f08a4b', soft: '#fff1e6', badge: '직장·커리어', badgeEn: 'Career' },
    shipping: { name: 'shipping', main: '#0b8f7c', dark: '#065c4f', light: '#38bda7', soft: '#e2f5f0', badge: '쇼핑·직구', badgeEn: 'Shopping' },
    life:     { name: 'life',     main: '#6b46d6', dark: '#452a9e', light: '#9a7cf0', soft: '#f0ebff', badge: '생활·부동산', badgeEn: 'Everyday' }
  };

  var CATEGORY_BY_TOOL = {
    'vat-calculator': 'finance',
    'loan-calculator': 'finance',
    'savings-calculator': 'finance',
    'freelancer-tax-calculator': 'finance',
    'installment-calculator': 'finance',
    'car-tax-calculator': 'finance',
    'stock-return-calculator': 'finance',
    'salary-calculator': 'career',
    'severance-calculator': 'career',
    'unemployment-calculator': 'career',
    'annual-leave-calculator': 'career',
    'customs-calculator': 'shipping',
    'fee-calculator': 'shipping',
    'shipping-weight-calculator': 'shipping',
    'real-estate-calculator': 'life',
    'rent-conversion-calculator': 'life',
    'bmi-calorie-calculator': 'life',
    'unit-converter': 'life',
    'date-age-calculator': 'life',
    'percent-calculator': 'life',
    'char-counter': 'life',
    'image-converter': 'life'
  };

  var LAYOUTS = {
    portrait: {
      name: 'portrait', W: 1080, H: 1350,
      pad: 56, cardY: 88, footerH: 190, cardPad: 52,
      hdrIcon: 56, hdrFont: 34, badgeH: 44, badgeFont: 24,
      titleSize: 52, titleLH: 66, titleMax: 2,
      subSize: 28, subLH: 40,
      mainLabelSize: 30, mainValueMax: 96, mainValueMin: 56, mainNoteSize: 28,
      rowH: 76, rowGap: 10, rowLabelSize: 28, rowValueSize: 33, rowPad: 22,
      footSize: 23, dividerGap: 26, footerTopGap: 28,
      maxItems: 6, footerLine2Gap: 52, footerPillH: 46, footerBrandSize: 32, footerMetaSize: 23, footerUrlSize: 26
    },
    square: {
      name: 'square', W: 1080, H: 1080,
      pad: 48, cardY: 56, footerH: 150, cardPad: 44,
      hdrIcon: 48, hdrFont: 30, badgeH: 40, badgeFont: 22,
      titleSize: 46, titleLH: 58, titleMax: 2,
      subSize: 25, subLH: 35,
      mainLabelSize: 27, mainValueMax: 84, mainValueMin: 50, mainNoteSize: 25,
      rowH: 64, rowGap: 8, rowLabelSize: 25, rowValueSize: 29, rowPad: 20,
      footSize: 21, dividerGap: 20, footerTopGap: 24,
      maxItems: 4, footerLine2Gap: 44, footerPillH: 42, footerBrandSize: 28, footerMetaSize: 21, footerUrlSize: 23
    }
  };

  /* ------------------------------------------------------------------ *
   *  작은 유틸
   * ------------------------------------------------------------------ */

  function isObject(v) { return !!v && typeof v === 'object'; }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayLabel(d) {
    var dt = d || new Date();
    return dt.getFullYear() + '.' + pad2(dt.getMonth() + 1) + '.' + pad2(dt.getDate());
  }

  function todayCompact(d) {
    var dt = d || new Date();
    return '' + dt.getFullYear() + pad2(dt.getMonth() + 1) + pad2(dt.getDate());
  }

  function formatNumber(n) {
    if (n === null || n === undefined || n === '') return '';
    var num = Number(n);
    if (!isFinite(num)) return String(n);
    var sign = num < 0 ? '-' : '';
    var parts = Math.abs(num).toFixed(0).split('');
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0 && (parts.length - i) % 3 === 0) out += ',';
      out += parts[i];
    }
    return sign + out;
  }

  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function stripProtocol(url) {
    return String(url || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }

  function toAbsoluteUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (u.charAt(0) === '/') return DEFAULT_SITE_URL + u;
    return DEFAULT_SITE_URL + '/' + u.replace(/^\.?\//, '');
  }

  function setFont(ctx, weight, size) {
    ctx.font = weight + ' ' + Math.round(size) + 'px ' + FONT;
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function fitOneLine(ctx, text, maxW) {
    var t = String(text === null || text === undefined ? '' : text);
    if (ctx.measureText(t).width <= maxW) return t;
    var cut = t;
    while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) cut = cut.slice(0, -1);
    return cut.replace(/\s+$/, '') + '…';
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    var raw = String(text === null || text === undefined ? '' : text).replace(/\r/g, '');
    var paragraphs = raw.split('\n');
    var lines = [];
    for (var p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p].replace(/\s+/g, ' ').trim();
      if (!para) continue;
      var line = '';
      var lastSpace = -1;
      for (var i = 0; i < para.length; i++) {
        var ch = para.charAt(i);
        var test = line + ch;
        if (ctx.measureText(test).width > maxW && line.length > 0) {
          if (ch === ' ') {
            lines.push(line);
            line = '';
            lastSpace = -1;
            continue;
          }
          var breakAt = (lastSpace > 0 && lastSpace > line.length * 0.5) ? lastSpace : line.length;
          lines.push(line.slice(0, breakAt).replace(/\s+$/, ''));
          line = line.slice(breakAt).replace(/^\s+/, '') + ch;
          lastSpace = -1;
          for (var k = line.length - 1; k >= 0; k--) {
            if (line.charAt(k) === ' ') { lastSpace = k; break; }
          }
        } else {
          line = test;
          if (ch === ' ') lastSpace = line.length - 1;
        }
      }
      if (line) lines.push(line);
    }
    if (lines.length > maxLines) {
      var rest = lines.slice(maxLines - 1).join(' ');
      lines = lines.slice(0, maxLines - 1);
      lines.push(fitOneLine(ctx, rest, maxW));
    }
    return lines;
  }

  function pickTheme(data, options) {
    var key = (data && data.theme) || (options && options.theme) || '';
    if (THEMES[key]) return THEMES[key];
    if (data && data.toolId && CATEGORY_BY_TOOL[data.toolId]) return THEMES[CATEGORY_BY_TOOL[data.toolId]];
    if (data && data.category && THEMES[data.category]) return THEMES[data.category];
    return THEMES.finance;
  }

  function resolveLayout(options) {
    var name = (options && options.layout) || 'portrait';
    if (name === 'square' || name === '1:1' || name === 'feed') return LAYOUTS.square;
    return LAYOUTS.portrait;
  }

  function normalize(data, options) {
    options = options || {};
    if (!isObject(data)) throw new TypeError('MoaResultCard: data 객체가 필요합니다.');
    var title = String(data.title === null || data.title === undefined ? '' : data.title).trim();
    if (!title) throw new TypeError('MoaResultCard: data.title 이 필요합니다.');
    var mainIn = isObject(data.main) ? data.main : { value: data.main };
    var mainValue = String(mainIn.value === null || mainIn.value === undefined ? '' : mainIn.value).trim();
    if (!mainValue) throw new TypeError('MoaResultCard: data.main.value 가 필요합니다.');

    var items = [];
    if (Array.isArray(data.items)) {
      for (var i = 0; i < data.items.length; i++) {
        var it = data.items[i];
        if (!isObject(it)) continue;
        var lv = String(it.value === null || it.value === undefined ? '' : it.value).trim();
        if (!lv) continue;
        items.push({
          label: String(it.label === null || it.label === undefined ? '' : it.label).trim(),
          value: lv,
          emphasis: !!it.emphasis
        });
      }
    }

    var toolId = String(data.toolId || '').trim();
    var siteUrl = String(options.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
    var url = toAbsoluteUrl(data.url || options.url || (toolId ? (siteUrl + '/tools/' + toolId + '/') : siteUrl));
    var theme = pickTheme(data, options);
    var layout = resolveLayout({ layout: options.layout || data.layout });
    var locale = localeOf(data, options);
    var T = TEXT[locale];
    var today = todayLabel();
    var defaultBrand = locale === 'en' ? BRAND_EN : BRAND;
    var defaultBrandEn = locale === 'en' ? '' : BRAND_EN;
    var brandEnRaw = (options.brandEn !== undefined) ? options.brandEn
      : ((data.brandEn !== undefined) ? data.brandEn : defaultBrandEn);

    return {
      toolId: toolId,
      locale: locale,
      title: title,
      subtitle: String(data.subtitle || '').trim(),
      badge: String(data.badge || (data.toolId && (locale === 'en' ? theme.badgeEn : theme.badge)) || '').trim(),
      main: {
        label: String(mainIn.label || '').trim(),
        value: mainValue,
        note: String(mainIn.note || '').trim()
      },
      items: items,
      footnote: String(data.footnote || T.footnote(today)).trim(),
      url: url,
      displayUrl: stripProtocol(url),
      theme: theme,
      layout: layout,
      brand: String(options.brand || data.brand || defaultBrand).trim() || defaultBrand,
      brandEn: String(brandEnRaw).trim(),
      date: String(data.date || options.date || today).trim(),
      watermark: options.watermark !== false,
      shareTitle: String(options.shareTitle || title)
    };
  }

  /* ------------------------------------------------------------------ *
   *  레이아웃 계산
   * ------------------------------------------------------------------ */

  function measurePlan(ctx, norm, L) {
    var cardX = L.pad;
    var cardW = L.W - L.pad * 2;
    var cardYMax = L.cardY;
    var fixedBottom = L.H - L.footerH;
    var innerX = cardX + L.cardPad;
    var innerW = cardW - L.cardPad * 2;
    var innerTopBase = cardYMax + L.cardPad;
    var innerBottomMax = fixedBottom - L.cardPad;

    setFont(ctx, 800, L.titleSize);
    var titleLines = wrapLines(ctx, norm.title, innerW, L.titleMax);

    setFont(ctx, 600, L.subSize);
    var subLines = norm.subtitle ? wrapLines(ctx, norm.subtitle, innerW, 2) : [];

    var mainSize = L.mainValueMax;
    var mainText = norm.main.value;
    setFont(ctx, 800, mainSize);
    while (mainSize > L.mainValueMin && ctx.measureText(mainText).width > innerW) {
      mainSize -= 4;
      setFont(ctx, 800, mainSize);
    }
    if (ctx.measureText(mainText).width > innerW) mainText = fitOneLine(ctx, mainText, innerW);

    var mainLabel = '';
    if (norm.main.label) {
      setFont(ctx, 700, L.mainLabelSize);
      mainLabel = fitOneLine(ctx, norm.main.label, innerW);
    }

    var noteLines = [];
    if (norm.main.note) {
      setFont(ctx, 600, L.mainNoteSize);
      noteLines = wrapLines(ctx, norm.main.note, innerW, 1);
    }

    var mainValueLH = Math.round(mainSize * 1.16);
    var mainLabelLH = Math.round(L.mainLabelSize * 1.35);
    var noteLH = Math.round(L.mainNoteSize * 1.35);
    var footLH = Math.round(L.footSize * 1.4);

    var headerH = L.hdrIcon;
    var headerGap = L.name === 'square' ? 24 : 30;
    var dividerBlock = L.dividerGap + 2 + (L.name === 'square' ? 20 : 26);
    var mainBlock = (mainLabel ? mainLabelLH + 4 : 0) + mainValueLH + (noteLines.length ? 8 + noteLines.length * noteLH : 0);
    var rowsGap = L.name === 'square' ? 22 : 28;
    var footGap = 22;

    function totalHeight(count) {
      var h = headerH + headerGap;
      h += titleLines.length * L.titleLH;
      if (subLines.length) h += 8 + subLines.length * L.subLH;
      h += dividerBlock;
      h += mainBlock;
      if (count > 0) h += rowsGap + count * L.rowH + (count - 1) * L.rowGap;
      if (norm.footnote) h += footGap + footLH;
      return h;
    }

    var available = innerBottomMax - innerTopBase;
    var maxItems = Math.min(norm.items.length, L.maxItems);
    var shown = maxItems;
    while (shown > 0 && totalHeight(shown) > available) shown--;

    var showFootnote = !!norm.footnote && totalHeight(shown) <= available;
    var showSubtitle = subLines.length > 0;
    var showMainLabel = !!mainLabel;
    var showNote = noteLines.length > 0;

    // 극단적인 긴 제목에서도 넘치지 않도록 부가 요소를 순서대로 생략
    if (totalHeight(shown) > available && subLines.length) { subLines = []; showSubtitle = false; }
    if (totalHeight(shown) > available && noteLines.length) { noteLines = []; showNote = false; }
    if (totalHeight(shown) > available && showMainLabel) { mainLabel = ''; showMainLabel = false; }
    if (totalHeight(shown) > available) { showFootnote = false; }

    // 내용 높이에 맞춰 카드 높이를 줄이고, 남는 위쪽 영역 안에서 세로 가운데 정렬
    var contentH = totalHeight(shown);
    var maxCardH = fixedBottom - cardYMax;
    var cardH = Math.min(maxCardH, contentH + L.cardPad * 2);
    var cardY = cardYMax + Math.round((maxCardH - cardH) * 0.5);
    var cardBottom = cardY + cardH;
    var innerTop = cardY + L.cardPad;
    var innerBottom = cardBottom - L.cardPad;

    return {
      cardX: cardX, cardW: cardW, cardY: cardY, cardBottom: cardBottom,
      innerX: innerX, innerW: innerW, innerTop: innerTop, innerBottom: innerBottom,
      titleLines: titleLines, subLines: subLines, mainLabel: mainLabel,
      mainText: mainText, mainSize: mainSize, mainValueLH: mainValueLH, mainLabelLH: mainLabelLH,
      noteLines: noteLines, noteLH: noteLH, footLH: footLH,
      headerH: headerH, headerGap: headerGap,
      shownItems: shown, totalItems: norm.items.length,
      showFootnote: showFootnote, showMainLabel: showMainLabel, showNote: showNote,
      rowsGap: rowsGap, footGap: footGap,
      totalHeight: totalHeight(shown)
    };
  }

  /* ------------------------------------------------------------------ *
   *  그리기
   * ------------------------------------------------------------------ */

  function drawBackground(ctx, L, t) {
    var g = ctx.createLinearGradient(0, 0, L.W, L.H);
    g.addColorStop(0, t.dark);
    g.addColorStop(0.55, t.main);
    g.addColorStop(1, t.light);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L.W, L.H);

    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(L.W - 70, 100, 330, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.arc(40, L.H - 90, 270, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.arc(L.W * 0.30, L.H * 0.60, 200, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFooter(ctx, norm, L, p) {
    var footerTop = (L.H - L.footerH) + L.footerTopGap;
    var left = p.cardX;
    var right = p.cardX + p.cardW;

    // 1줄: 브랜드 + 안내
    setFont(ctx, 700, L.footerBrandSize);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var T = TEXT[norm.locale] || TEXT.ko;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(norm.brand + T.footerTag, left, footerTop);

    setFont(ctx, 600, L.footerMetaSize);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(T.footerMeta, right, footerTop + (L.footerBrandSize - L.footerMetaSize) * 0.5 + 2);

    // 2줄: URL 워터마크 pill + 기준일
    var pillTop = footerTop + L.footerLine2Gap;
    var pillH = L.footerPillH;
    if (norm.watermark) {
      var dateText = T.dateText(norm.date);
      setFont(ctx, 600, L.footerMetaSize);
      var dateW = ctx.measureText(dateText).width;
      var maxUrlW = p.cardW - dateW - 28 - 36;
      var urlSize = L.footerUrlSize;
      setFont(ctx, 700, urlSize);
      var urlText = norm.displayUrl;
      while (urlSize > 16 && ctx.measureText(urlText).width > maxUrlW) {
        urlSize -= 1;
        setFont(ctx, 700, urlSize);
      }
      if (ctx.measureText(urlText).width > maxUrlW) urlText = fitOneLine(ctx, urlText, maxUrlW);
      var urlW = ctx.measureText(urlText).width;
      var pillW = Math.min(p.cardW, urlW + 40);
      roundRect(ctx, left, pillTop, pillW, pillH, pillH / 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(urlText, left + 20, pillTop + pillH / 2 + 1);

      ctx.textAlign = 'right';
      setFont(ctx, 600, L.footerMetaSize);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(dateText, right, pillTop + pillH / 2 + 1);
      ctx.textBaseline = 'top';
    } else {
      ctx.textAlign = 'right';
      setFont(ctx, 600, L.footerMetaSize);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(T.dateText(norm.date), right, pillTop + 8);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  function draw(ctx, norm, L) {
    var t = norm.theme;
    var p = measurePlan(ctx, norm, L);

    drawBackground(ctx, L, t);

    // 카드(그림자 포함)
    ctx.save();
    ctx.shadowColor = 'rgba(8, 20, 60, 0.28)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 18;
    roundRect(ctx, p.cardX, p.cardY, p.cardW, p.cardBottom - p.cardY, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    var y = p.innerTop;

    // ---- 헤더: 로고 + 브랜드 + 카테고리 배지 ----
    var icon = L.hdrIcon;
    roundRect(ctx, p.innerX, y, icon, icon, 16);
    ctx.fillStyle = t.main;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(ctx, 800, Math.round(icon * 0.54));
    ctx.fillStyle = '#ffffff';
    ctx.fillText('M', p.innerX + icon / 2, y + icon / 2 + 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    setFont(ctx, 800, L.hdrFont);
    ctx.fillStyle = '#101928';
    ctx.fillText(norm.brand, p.innerX + icon + 16, y + (icon - L.hdrFont) / 2 - 1);
    var brandW = ctx.measureText(norm.brand).width;

    setFont(ctx, 600, Math.round(L.hdrFont * 0.58));
    ctx.fillStyle = '#8a99ad';
    ctx.fillText(norm.brandEn, p.innerX + icon + 16 + brandW + 12, y + (icon - Math.round(L.hdrFont * 0.58)) / 2 + 4);

    if (norm.badge) {
      setFont(ctx, 700, L.badgeFont);
      var badgeW = ctx.measureText(norm.badge).width + 36;
      var badgeX = p.innerX + p.innerW - badgeW;
      var badgeY = y + (icon - L.badgeH) / 2;
      roundRect(ctx, badgeX, badgeY, badgeW, L.badgeH, L.badgeH / 2);
      ctx.fillStyle = t.soft;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = t.main;
      ctx.fillText(norm.badge, badgeX + badgeW / 2, badgeY + L.badgeH / 2 + 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    }
    y += p.headerH + p.headerGap;

    // ---- 제목 ----
    setFont(ctx, 800, L.titleSize);
    ctx.fillStyle = '#101928';
    for (var i = 0; i < p.titleLines.length; i++) {
      ctx.fillText(p.titleLines[i], p.innerX, y + (L.titleLH - L.titleSize) / 2);
      y += L.titleLH;
    }

    // ---- 입력 조건(부제) ----
    if (p.subLines.length) {
      y += 8;
      setFont(ctx, 600, L.subSize);
      ctx.fillStyle = '#5f6f84';
      for (var s = 0; s < p.subLines.length; s++) {
        ctx.fillText(p.subLines[s], p.innerX, y + (L.subLH - L.subSize) / 2);
        y += L.subLH;
      }
    }

    // ---- 구분선 ----
    y += L.dividerGap;
    ctx.fillStyle = '#e6ecf5';
    ctx.fillRect(p.innerX, y, p.innerW, 2);
    y += 2 + (L.name === 'square' ? 20 : 26);

    // ---- 핵심 숫자 ----
    if (p.showMainLabel) {
      setFont(ctx, 700, L.mainLabelSize);
      ctx.fillStyle = '#5f6f84';
      ctx.fillText(p.mainLabel, p.innerX, y + (p.mainLabelLH - L.mainLabelSize) / 2);
      y += p.mainLabelLH + 4;
    }
    setFont(ctx, 800, p.mainSize);
    ctx.fillStyle = t.main;
    ctx.fillText(p.mainText, p.innerX, y + (p.mainValueLH - p.mainSize) / 2);
    y += p.mainValueLH;
    if (p.showNote) {
      y += 8;
      setFont(ctx, 600, L.mainNoteSize);
      ctx.fillStyle = '#334155';
      for (var n = 0; n < p.noteLines.length; n++) {
        ctx.fillText(p.noteLines[n], p.innerX, y + (p.noteLH - L.mainNoteSize) / 2);
        y += p.noteLH;
      }
    }

    // ---- 세부 항목 ----
    if (p.shownItems > 0) {
      y += p.rowsGap;
      for (var k = 0; k < p.shownItems; k++) {
        var item = norm.items[k];
        var rowH = L.rowH;
        roundRect(ctx, p.innerX, y, p.innerW, rowH, 18);
        ctx.fillStyle = item.emphasis ? t.soft : '#f5f8fd';
        ctx.fill();

        // 왼쪽 포인트 바
        roundRect(ctx, p.innerX + L.rowPad, y + (rowH - 26) / 2, 6, 26, 3);
        ctx.fillStyle = item.emphasis ? t.main : '#c9d4e4';
        ctx.fill();

        // 값(오른쪽)
        var valueMaxW = p.innerW * 0.56;
        setFont(ctx, 800, L.rowValueSize);
        var valueText = fitOneLine(ctx, item.value, valueMaxW);
        var valueW = ctx.measureText(valueText).width;
        ctx.textAlign = 'right';
        ctx.fillStyle = item.emphasis ? t.main : '#101928';
        ctx.fillText(valueText, p.innerX + p.innerW - L.rowPad, y + (rowH - L.rowValueSize) / 2);
        ctx.textAlign = 'left';

        // 라벨(왼쪽)
        setFont(ctx, 600, L.rowLabelSize);
        var labelMaxW = p.innerW - (L.rowPad + 20) - valueW - 24 - L.rowPad;
        var labelText = fitOneLine(ctx, item.label, Math.max(40, labelMaxW));
        ctx.fillStyle = '#334155';
        ctx.fillText(labelText, p.innerX + L.rowPad + 20, y + (rowH - L.rowLabelSize) / 2);

        y += rowH + (k < p.shownItems - 1 ? L.rowGap : 0);
      }
      if (!norm.footnote && p.totalItems > p.shownItems) { /* 생략 안내는 아래 footnote에만 */ }
    }

    // ---- 각주 ----
    if (p.showFootnote) {
      y += p.footGap;
      var foot = norm.footnote;
      if (p.totalItems > p.shownItems) foot += ' · 항목 ' + (p.totalItems - p.shownItems) + '개 생략';
      setFont(ctx, 500, L.footSize);
      ctx.fillStyle = '#7b8a9d';
      ctx.fillText(fitOneLine(ctx, foot, p.innerW), p.innerX, y + (p.footLH - L.footSize) / 2);
    }

    // ---- 푸터(워터마크) ----
    drawFooter(ctx, norm, L, p);

    return p;
  }

  /* ------------------------------------------------------------------ *
   *  캔버스 / 파일 / 공유
   * ------------------------------------------------------------------ */

  function inspect(data, options) {
    options = options || {};
    var norm = normalize(data, options);
    var L = norm.layout;
    var canvas = document.createElement('canvas');
    canvas.width = L.W;
    canvas.height = L.H;
    var ctx = canvas.getContext('2d');
    var p = measurePlan(ctx, norm, L);
    var available = (L.H - L.footerH - L.cardPad) - (L.cardY + L.cardPad);
    return {
      width: L.W, height: L.H, layout: L.name, theme: norm.theme.name,
      titleLines: p.titleLines.length, subtitleLines: p.subLines.length,
      shownItems: p.shownItems, totalItems: p.totalItems,
      totalHeight: p.totalHeight, available: available,
      cardTop: p.cardY, cardBottom: p.cardBottom,
      overflow: p.totalHeight > available,
      mainFontSize: p.mainSize,
      url: norm.url, filename: filename(data, options)
    };
  }

  function createCanvas(data, options) {
    options = options || {};
    var norm = normalize(data, options);
    var L = norm.layout;
    var canvas = document.createElement('canvas');
    canvas.width = L.W;
    canvas.height = L.H;
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('MoaResultCard: Canvas 2D를 사용할 수 없습니다.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, L.W, L.H);
    draw(ctx, norm, L);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', norm.title + ' 계산 결과 카드: ' + (norm.main.label ? norm.main.label + ' ' : '') + norm.main.value);
    canvas.setAttribute('data-result-card', norm.toolId || 'result');
    return canvas;
  }

  function render(canvas, data, options) {
    if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('MoaResultCard.render: canvas 요소가 필요합니다.');
    options = options || {};
    var norm = normalize(data, options);
    var L = norm.layout;
    if (canvas.width !== L.W) canvas.width = L.W;
    if (canvas.height !== L.H) canvas.height = L.H;
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('MoaResultCard: Canvas 2D를 사용할 수 없습니다.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, L.W, L.H);
    draw(ctx, norm, L);
    return canvas;
  }

  function filename(data, options) {
    var norm = normalize(data, options || {});
    var base = norm.toolId ? slugify(norm.toolId) : 'result';
    if (!base) base = 'result';
    return 'moatool-' + base + '-' + todayCompact() + '.png';
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) {
          if (blob) return resolve(blob);
          try { resolve(dataUrlToBlob(canvas.toDataURL('image/png'))); } catch (e) { reject(e); }
        }, 'image/png');
      } else {
        try { resolve(dataUrlToBlob(canvas.toDataURL('image/png'))); } catch (e) { reject(e); }
      }
    });
  }

  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl).split(',');
    var mime = /data:([^;]+)/.exec(parts[0]);
    var bin = atob(parts[1]);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime ? mime[1] : 'image/png' });
  }

  var cache = { key: '', blob: null, filename: '', bytes: 0 };

  function cacheKey(norm, options) {
    return JSON.stringify([
      norm.toolId, norm.title, norm.subtitle, norm.badge, norm.main, norm.items,
      norm.footnote, norm.url, norm.date, norm.theme.name, norm.layout.name,
      norm.watermark, options.brand || '', options.brandEn || ''
    ]);
  }

  function toBlob(data, options) {
    options = options || {};
    var norm, key;
    try {
      norm = normalize(data, options);
      key = cacheKey(norm, options);
    } catch (e) {
      return Promise.reject(e);
    }
    var fname = norm.toolId ? (slugify(norm.toolId) || 'result') : 'result';
    fname = 'moatool-' + fname + '-' + todayCompact() + '.png';
    if (cache.key === key && cache.blob) {
      return Promise.resolve({ blob: cache.blob, filename: cache.filename, bytes: cache.bytes, canvas: null, norm: norm });
    }
    var canvas;
    try {
      canvas = createCanvas(data, options);
    } catch (e2) {
      return Promise.reject(e2);
    }
    return canvasToBlob(canvas).then(function (blob) {
      cache = { key: key, blob: blob, filename: fname, bytes: blob.size };
      return { blob: blob, filename: fname, bytes: blob.size, canvas: canvas, norm: norm };
    });
  }

  function warm(data, options) {
    return toBlob(data, options).then(function (res) { return { filename: res.filename, bytes: res.bytes }; }, function () { return null; });
  }

  function toDataURL(data, options) {
    return createCanvas(data, options || {}).toDataURL('image/png');
  }

  function triggerDownload(blob, fname) {
    if (typeof document === 'undefined') throw new Error('MoaResultCard: 다운로드는 브라우저에서만 가능합니다.');
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (e) { /* 무시 */ }
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1500);
  }

  function download(data, options) {
    return toBlob(data, options).then(function (res) {
      triggerDownload(res.blob, res.filename);
      return { method: 'download', filename: res.filename, bytes: res.bytes };
    });
  }

  function shareText(data, options) {
    var norm = normalize(data, options || {});
    var lines = [];
    lines.push('[' + norm.brand + '] ' + norm.title);
    var head = '';
    if (norm.main.label) head += norm.main.label + ' ';
    head += norm.main.value;
    if (norm.subtitle) head += ' (' + norm.subtitle + ')';
    lines.push(head);
    for (var i = 0; i < Math.min(norm.items.length, 2); i++) {
      var it = norm.items[i];
      lines.push('· ' + (it.label ? it.label + ' ' : '') + it.value);
    }
    var T = TEXT[norm.locale] || TEXT.ko;
    lines.push(T.tryPrefix + norm.url);
    return lines.join('\n');
  }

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

  function copyShareText(data, options) {
    var text;
    try { text = shareText(data, options || {}); } catch (e) { return Promise.resolve(false); }
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function share(data, options) {
    options = options || {};
    var text;
    try { text = shareText(data, options); } catch (e) { return Promise.reject(e); }
    return toBlob(data, options).then(function (res) {
      function fallback() {
        return copyShareText(data, options).then(function (copied) {
          triggerDownload(res.blob, res.filename);
          return { method: 'download', filename: res.filename, bytes: res.bytes, copied: !!copied };
        });
      }
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
        return fallback();
      }
      var file;
      try { file = new File([res.blob], res.filename, { type: 'image/png' }); } catch (e1) { return fallback(); }
      var canShareFiles = false;
      try {
        canShareFiles = (typeof navigator.canShare === 'function') ? navigator.canShare({ files: [file] }) : true;
      } catch (e2) { canShareFiles = false; }
      if (!canShareFiles) return fallback();
      try {
        return navigator.share({ files: [file], title: res.norm.title, text: text }).then(function () {
          return { method: 'shared', filename: res.filename, bytes: res.bytes };
        }, function (err) {
          if (err && err.name === 'AbortError') return { method: 'cancelled', filename: res.filename, bytes: res.bytes };
          return fallback();
        });
      } catch (e3) {
        return fallback();
      }
    });
  }

  /* ------------------------------------------------------------------ *
   *  버튼 자동 연결
   * ------------------------------------------------------------------ */

  function fireEvent(button, name, detail) {
    try {
      var ev;
      if (typeof CustomEvent === 'function') {
        ev = new CustomEvent(name, { bubbles: true, detail: detail });
      } else {
        ev = document.createEvent('CustomEvent');
        ev.initCustomEvent(name, true, true, detail);
      }
      button.dispatchEvent(ev);
    } catch (e) { /* 무시 */ }
  }

  function attach(button, getData, options) {
    if (!button || !button.addEventListener) throw new TypeError('MoaResultCard.attach: 버튼 요소가 필요합니다.');
    if (typeof getData !== 'function' && !isObject(getData)) throw new TypeError('MoaResultCard.attach: 데이터 객체 또는 함수가 필요합니다.');
    options = options || {};
    var action = options.action || 'share';
    var originalHTML = button.innerHTML;
    var originalText = button.getAttribute('data-result-card-label') || button.textContent;
    var busyText = options.busyText || '이미지 만드는 중…';
    var doneText = options.doneText || (action === 'download' ? '저장했어요 ✓' : action === 'copy-text' ? '공유 문구 복사됨 ✓' : '공유 준비 완료 ✓');
    var busy = false;
    var timer = null;

    function resolveData(ev) {
      return typeof getData === 'function' ? getData(ev) : getData;
    }

    function applyOptions(extra) {
      var o = {};
      for (var k in options) { if (Object.prototype.hasOwnProperty.call(options, k)) o[k] = options[k]; }
      if (extra) { for (var j in extra) { if (Object.prototype.hasOwnProperty.call(extra, j)) o[j] = extra[j]; } }
      return o;
    }

    function setText(t) {
      if (button.textContent !== t) button.textContent = t;
    }

    function restore(delay) {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!button.disabled && originalText !== button.textContent) {
          if (button.getAttribute('data-result-card-label')) setText(originalText);
          else button.innerHTML = originalHTML;
        }
        button.removeAttribute('data-result-card-state');
      }, delay);
    }

    function fail(err) {
      busy = false;
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.setAttribute('data-result-card-state', 'error');
      if (originalText !== button.textContent) {
        if (button.getAttribute('data-result-card-label')) setText(originalText);
        else button.innerHTML = originalHTML;
      }
      var detail = { action: action, ok: false, error: err };
      fireEvent(button, 'moatool:resultcard', detail);
      if (typeof options.onError === 'function') options.onError(err);
      else if (typeof console !== 'undefined' && console.warn) console.warn('[MoaResultCard]', err && err.message ? err.message : err);
    }

    function onClick(ev) {
      ev.preventDefault();
      if (busy) return;
      busy = true;
      var data;
      try { data = resolveData(ev); } catch (e) { fail(e); return; }
      var o = applyOptions();
      if (options.watermark === undefined) o.watermark = true;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.setAttribute('data-result-card-state', 'busy');
      setText(busyText);
      var promise;
      if (action === 'download') promise = download(data, o);
      else if (action === 'copy-text') promise = copyShareText(data, o).then(function (ok) { return { method: 'copy-text', copied: ok }; });
      else promise = share(data, o);
      promise.then(function (res) {
        busy = false;
        button.disabled = false;
        button.removeAttribute('aria-busy');
        var finalText = doneText;
        if (res && res.method === 'download' && action === 'share') finalText = options.downloadDoneText || '이미지 저장 + 문구 복사 ✓';
        if (res && res.method === 'cancelled') finalText = originalText;
        var stateName = res && res.method === 'cancelled' ? 'cancelled' :
          (res && res.method === 'download' ? 'downloaded' :
          (res && res.method === 'copy-text' ? 'copy-text' : 'shared'));
        button.setAttribute('data-result-card-state', stateName);
        setText(finalText);
        fireEvent(button, 'moatool:resultcard', { action: action, ok: true, result: res });
        if (!(res && res.method === 'cancelled')) restore(1800);
        else restore(0);
      }, fail);
    }

    function onWarm() {
      if (options.warm === false || busy) return;
      try {
        var o = applyOptions();
        o.watermark = options.watermark === undefined ? true : options.watermark;
        toBlob(resolveData(null), o).catch(function () { /* 클릭 전 준비 실패는 무시 */ });
      } catch (e) { /* 무시 */ }
    }

    button.addEventListener('click', onClick);
    if (options.warm !== false) {
      button.addEventListener('pointerenter', onWarm);
      button.addEventListener('focus', onWarm);
      button.addEventListener('touchstart', onWarm, { passive: true });
    }
    if (!button.getAttribute('type')) button.setAttribute('type', 'button');

    return {
      button: button,
      destroy: function () {
        clearTimeout(timer);
        button.removeEventListener('click', onClick);
        button.removeEventListener('pointerenter', onWarm);
        button.removeEventListener('focus', onWarm);
        button.removeEventListener('touchstart', onWarm);
      }
    };
  }

  /** 페이지 안의 [data-result-card-btn] 버튼들을 한 번에 연결합니다.
   *  데이터는 window.MOA_RESULT_DATA (함수 또는 객체)에서 읽습니다.
   *  <button data-result-card-btn="share|download|copy-text">결과 이미지 공유</button> */
  function autoBind(rootEl) {
    if (typeof document === 'undefined') return [];
    var scope = rootEl || document;
    var nodes = scope.querySelectorAll('[data-result-card-btn]');
    var handles = [];
    Array.prototype.forEach.call(nodes, function (btn) {
      if (btn.getAttribute('data-result-card-bound') === '1') return;
      var action = btn.getAttribute('data-result-card-btn') || 'share';
      if (action !== 'share' && action !== 'download' && action !== 'copy-text') action = 'share';
      var handle = attach(btn, function () {
        var src = (typeof window !== 'undefined') ? window.MOA_RESULT_DATA : null;
        var data = (typeof src === 'function') ? src() : src;
        if (!data) throw new Error('MoaResultCard: 계산 결과가 아직 없습니다.');
        return data;
      }, { action: action });
      btn.setAttribute('data-result-card-bound', '1');
      handles.push(handle);
    });
    return handles;
  }

  return {
    version: VERSION,
    BRAND: BRAND,
    THEMES: THEMES,
    CATEGORY_BY_TOOL: CATEGORY_BY_TOOL,
    LAYOUTS: LAYOUTS,
    normalize: normalize,
    inspect: inspect,
    createCanvas: createCanvas,
    render: render,
    toDataURL: toDataURL,
    toBlob: toBlob,
    warm: warm,
    download: download,
    share: share,
    shareText: shareText,
    copyShareText: copyShareText,
    filename: filename,
    attach: attach,
    autoBind: autoBind,
    formatNumber: formatNumber
  };
}));
