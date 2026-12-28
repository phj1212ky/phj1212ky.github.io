/*
 * 글자수 · 바이트 계산기 (charcounter.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력한 글을 어디에도 전송·저장하지 않습니다.
 * - 글자수: 유니코드 코드 포인트 1개 = 1자 (줄바꿈은 1자, CRLF는 LF 하나로 정규화)
 * - 공백 제외: 띄어쓰기·탭·줄바꿈 등 공백 문자를 제외
 * - 바이트(한글 2바이트): ASCII(0x7F 이하)는 1B, 그 밖의 문자는 2B (EUC-KR 추정)
 * - 바이트(UTF-8): TextEncoder 기준 실제 UTF-8 바이트 수 (한글 3B)
 * - X(트위터) 가중치: 한글·한자·일본어·이모지 2, 영문·숫자·기본 기호 1, 링크 23 (근사)
 *
 * 플랫폼 글자수 제한은 각 플랫폼 공개 문서를 2026-12에 확인한 값이며 바뀔 수 있습니다.
 */
(function (global) {
  'use strict';

  var LIMIT_MODES = [
    { id: 'chars', name: '공백 포함 글자수', unit: '자' },
    { id: 'chars-nospace', name: '공백 제외 글자수', unit: '자' },
    { id: 'euckr', name: '바이트 (한글 2바이트)', unit: 'B' },
    { id: 'utf8', name: '바이트 (UTF-8)', unit: 'B' },
    { id: 'x', name: 'X(트위터) 가중치', unit: '' }
  ];

  var PRESETS = [
    {
      id: 'jaso-500',
      group: '자기소개서·채용',
      name: '자기소개서 500자 (공백 포함)',
      limit: 500,
      mode: 'chars',
      note: '자기소개서 500자(공백 포함) 기준입니다. 기업·채용 사이트마다 공백 포함/제외 기준이 다르니 공고의 안내를 먼저 확인하세요. 줄바꿈은 1자로 셉니다.'
    },
    {
      id: 'jaso-800',
      group: '자기소개서·채용',
      name: '자기소개서 800자 (공백 포함)',
      limit: 800,
      mode: 'chars',
      note: '자기소개서 800자(공백 포함) 기준입니다. 대부분의 채용 사이트는 공백 포함 기준이며, 공고에 적힌 기준을 우선하세요.'
    },
    {
      id: 'jaso-1000',
      group: '자기소개서·채용',
      name: '자기소개서 1,000자 (공백 포함)',
      limit: 1000,
      mode: 'chars',
      note: '자기소개서 1,000자(공백 포함) 기준입니다. 기업·채용 사이트마다 공백 포함/제외 기준이 다르니 공고의 안내를 먼저 확인하세요. 줄바꿈은 1자로 셉니다.'
    },
    {
      id: 'jaso-1500',
      group: '자기소개서·채용',
      name: '자기소개서 1,500자 (공백 포함)',
      limit: 1500,
      mode: 'chars',
      note: '자기소개서 1,500자(공백 포함) 기준입니다. 공백 포함/제외 기준은 공고마다 다르니 지원하는 곳의 안내를 확인하세요.'
    },
    {
      id: 'jaso-2000',
      group: '자기소개서·채용',
      name: '자기소개서 2,000자 (공백 포함)',
      limit: 2000,
      mode: 'chars',
      note: '자기소개서 2,000자(공백 포함) 기준입니다. 제한의 80~90% 정도를 채우고 제출 전 지원 사이트 입력창의 숫자를 마지막으로 확인하세요.'
    },
    {
      id: 'jaso-nospace-1000',
      group: '자기소개서·채용',
      name: '자기소개서 1,000자 (공백 제외)',
      limit: 1000,
      mode: 'chars-nospace',
      note: '자기소개서 1,000자(공백 제외) 기준입니다. 띄어쓰기·탭·줄바꿈을 빼고 센 값입니다.'
    },
    {
      id: 'byte-1000',
      group: '자기소개서·채용',
      name: '1,000바이트 (한글 2바이트)',
      limit: 1000,
      mode: 'euckr',
      note: '채용 시스템 일부는 글자 수가 아니라 바이트로 제한합니다. 한글·한자·기호 2바이트, 영문·숫자·공백 1바이트(EUC-KR 추정)로 셉니다.'
    },
    {
      id: 'byte-2000',
      group: '자기소개서·채용',
      name: '2,000바이트 (한글 2바이트)',
      limit: 2000,
      mode: 'euckr',
      note: '한글 2바이트 기준 2,000바이트 제한입니다. 공백과 줄바꿈도 1바이트씩 포함됩니다.'
    },
    {
      id: 'sms-90',
      group: '문자·메시지',
      name: '휴대폰 문자 SMS 90바이트',
      limit: 90,
      mode: 'euckr',
      note: '휴대폰 문자 SMS는 한글 2바이트 기준 90바이트까지이며, 이를 넘으면 LMS(장문 문자)로 바뀝니다.'
    },
    {
      id: 'lms-2000',
      group: '문자·메시지',
      name: '휴대폰 문자 LMS 2,000바이트',
      limit: 2000,
      mode: 'euckr',
      note: 'LMS·MMS 장문 문자는 한글 2바이트 기준 2,000바이트까지 보낼 수 있습니다.'
    },
    {
      id: 'smartstore-name',
      group: '쇼핑·검색',
      name: '스마트스토어 상품명 권장 50자',
      limit: 50,
      mode: 'chars',
      note: '네이버 쇼핑 검색 SEO 가이드(2026년 9월)는 상품명을 50자 이내로 입력하도록 권장합니다. 입력 칸의 최대 길이는 100자이며, 공백을 포함해 셉니다.'
    },
    {
      id: 'smartstore-max',
      group: '쇼핑·검색',
      name: '스마트스토어 상품명 최대 100자',
      limit: 100,
      mode: 'chars',
      note: '스마트스토어 상품명 입력 칸의 최대 길이는 100자입니다. 검색 노출에는 50자 이내를 권장합니다.'
    },
    {
      id: 'meta-desc',
      group: '쇼핑·검색',
      name: '검색 메타 설명 권장 80자',
      limit: 80,
      mode: 'chars',
      note: '구글·네이버 검색 결과의 메타 설명은 공식 글자 수 제한이 없고, 검색 결과에서 잘리지 않도록 80자 안팎이 권장됩니다(업계 관행).'
    },
    {
      id: 'x-280',
      group: 'SNS',
      name: 'X(트위터) 게시물 280 가중치',
      limit: 280,
      mode: 'x',
      note: 'X(옛 트위터) 일반 게시물 한도는 280 가중치입니다. 한글·한자·일본어·이모지는 1자에 2, 영문·숫자·기본 기호는 1, 링크는 길이와 무관하게 23으로 셉니다. 한글만 쓰면 140자입니다.'
    },
    {
      id: 'threads-500',
      group: 'SNS',
      name: 'Threads 게시물 500자',
      limit: 500,
      mode: 'chars',
      note: 'Threads 게시물 한도는 500자입니다.'
    },
    {
      id: 'insta-2200',
      group: 'SNS',
      name: '인스타그램 캡션 2,200자',
      limit: 2200,
      mode: 'chars',
      note: '인스타그램 게시물 캡션은 최대 2,200자(Meta 개발자 문서 기준)입니다. 해시태그와 @태그도 이 안에 포함됩니다.'
    },
    {
      id: 'yt-title-100',
      group: 'SNS',
      name: '유튜브 제목 100자',
      limit: 100,
      mode: 'chars',
      note: '유튜브 고객센터 기준 동영상 제목(쇼츠 포함)은 100자입니다. < 와 > 기호는 쓸 수 없습니다.'
    },
    {
      id: 'yt-desc-5000',
      group: 'SNS',
      name: '유튜브 설명 5,000바이트 (UTF-8)',
      limit: 5000,
      mode: 'utf8',
      note: 'YouTube Data API 문서 기준 설명은 5,000바이트(UTF-8)입니다. 한글은 1자에 3바이트라 한글만으로는 약 1,666자에서 한도에 닿습니다.'
    },
    {
      id: 'linkedin-3000',
      group: 'SNS',
      name: '링크드인 게시물 3,000자',
      limit: 3000,
      mode: 'chars',
      note: '링크드인 게시물 한도는 3,000자입니다.'
    },
    {
      id: 'pinterest-800',
      group: 'SNS',
      name: '핀터레스트 설명 800자',
      limit: 800,
      mode: 'chars',
      note: '핀터레스트 핀 설명 한도는 800자입니다.'
    },
    {
      id: 'custom',
      group: '직접 입력',
      name: '직접 입력',
      limit: 1000,
      mode: 'chars',
      note: '직접 입력: 아래 ‘제한 값’과 ‘세는 기준’을 원하는 대로 바꾸세요.'
    }
  ];

  var EXAMPLE_TEXT = '안녕하세요. 해외직구를 시작한 지 3년 차 셀러입니다. 2026년 12월 기준 스마트스토어 상품명은 50자 이내로 짧게 쓰고, 관부가세는 면세 한도 $150을 넘기기 전에 미리 계산합니다.';

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function modeById(id) {
    for (var i = 0; i < LIMIT_MODES.length; i++) {
      if (LIMIT_MODES[i].id === id) return LIMIT_MODES[i];
    }
    return LIMIT_MODES[0];
  }

  function normalize(text) {
    return String(text === null || text === undefined ? '' : text).replace(/\r\n?/g, '\n');
  }

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function isWhitespace(ch) {
    return /\s/.test(ch);
  }

  function isHangul(cp) {
    return (cp >= 0xAC00 && cp <= 0xD7A3) ||
      (cp >= 0x1100 && cp <= 0x11FF) ||
      (cp >= 0x3130 && cp <= 0x318F) ||
      (cp >= 0xA960 && cp <= 0xA97F) ||
      (cp >= 0xD7B0 && cp <= 0xD7FF);
  }

  function utf8Length(text) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text).length;
    }
    return unescape(encodeURIComponent(text)).length;
  }

  function countSentences(text) {
    if (text.trim() === '') return 0;
    var parts = text.split(/[.!?。！？]+/);
    var n = 0;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].trim() !== '') n++;
    }
    return n;
  }

  function xCharWeight(ch) {
    var cp = ch.codePointAt(0);
    if (cp <= 0x10FF) return 1;
    if ((cp >= 0x2000 && cp <= 0x200D) || (cp >= 0x2010 && cp <= 0x201F) || (cp >= 0x2032 && cp <= 0x2037)) return 1;
    return 2;
  }

  /**
   * X(트위터) 가중치 계산 (근사)
   * 링크(http/https 또는 www.로 시작)는 길이와 무관하게 23, 나머지는 문자별 가중치.
   */
  function countWeighted(text) {
    var t = normalize(text);
    var urlRe = /(?:https?:\/\/[^\s]+)|(?:www\.[^\s]+)/gi;
    var total = 0;
    var last = 0;
    var m;
    while ((m = urlRe.exec(t)) !== null) {
      var url = m[0];
      var trail = '';
      var tm = url.match(/[.,!?;:)\]]+$/);
      if (tm) {
        trail = tm[0];
        url = url.slice(0, url.length - trail.length);
      }
      var before = t.slice(last, m.index);
      for (var ch1 of before) total += xCharWeight(ch1);
      total += 23;
      for (var ch2 of trail) total += xCharWeight(ch2);
      last = m.index + m[0].length;
    }
    var rest = t.slice(last);
    for (var ch3 of rest) total += xCharWeight(ch3);
    return total;
  }

  /**
   * 글 분석 (순수 함수)
   * input: 문자열
   */
  function analyze(input) {
    var text = normalize(input);
    var chars = Array.from(text);
    var charsWithSpace = chars.length;
    var charsNoSpace = 0;
    var bytesEucKr = 0;
    var hangul = 0;
    var latin = 0;
    var digit = 0;
    var space = 0;
    var other = 0;

    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var cp = ch.codePointAt(0);
      if (isWhitespace(ch)) {
        space++;
      } else {
        charsNoSpace++;
        if (isHangul(cp)) hangul++;
        else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) latin++;
        else if (cp >= 48 && cp <= 57) digit++;
        else other++;
      }
      bytesEucKr += cp <= 0x7F ? 1 : 2;
    }

    var trimmed = text.trim();
    var words = trimmed === '' ? 0 : trimmed.split(/\s+/).length;
    var lines = text === '' ? 0 : text.split('\n').length;
    var sentences = countSentences(text);
    var paper = charsWithSpace === 0 ? 0 : Math.ceil(charsWithSpace / 200);
    var readSeconds = charsNoSpace === 0 ? 0 : Math.max(1, Math.round(charsNoSpace * 0.12));

    return {
      charsWithSpace: charsWithSpace,
      charsNoSpace: charsNoSpace,
      bytesEucKr: bytesEucKr,
      bytesUtf8: utf8Length(text),
      words: words,
      lines: lines,
      sentences: sentences,
      paper: paper,
      readSeconds: readSeconds,
      xWeighted: countWeighted(text),
      breakdown: {
        hangul: hangul,
        latin: latin,
        digit: digit,
        space: space,
        other: other
      }
    };
  }

  function limitValueOf(stats, mode) {
    switch (mode) {
      case 'chars': return stats.charsWithSpace;
      case 'chars-nospace': return stats.charsNoSpace;
      case 'euckr': return stats.bytesEucKr;
      case 'utf8': return stats.bytesUtf8;
      case 'x': return stats.xWeighted;
      default: return stats.charsWithSpace;
    }
  }

  /**
   * 제한 대비 사용량 평가 (순수 함수)
   */
  function evaluateLimit(stats, mode, limit) {
    var lim = toNumber(limit);
    var used = limitValueOf(stats, mode);
    if (!isFinite(lim) || lim < 0) {
      return { error: '제한 값을 0 이상의 숫자로 입력하세요.', used: used, limit: NaN, remaining: NaN, over: false, percent: 0, mode: mode };
    }
    var remaining = lim - used;
    var over = used > lim;
    var percent = lim > 0 ? (used / lim) * 100 : 0;
    return {
      error: null,
      used: used,
      limit: lim,
      remaining: remaining,
      over: over,
      percent: percent,
      mode: mode
    };
  }

  /**
   * 자주 쓴 단어 상위 N개 (2글자 이상, 영문은 소문자로 통일)
   */
  function topWords(input, max) {
    var text = normalize(input);
    var raw = text.toLowerCase().split(/\s+/);
    var entries = [];
    var index = {};
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i].replace(/^[.,!?"'“”‘’()[\]{}<>~·…:;]+/, '').replace(/[.,!?"'“”‘’()[\]{}<>~·…:;]+$/, '');
      if (w.length < 2) continue;
      if (!Object.prototype.hasOwnProperty.call(index, w)) {
        index[w] = entries.length;
        entries.push({ word: w, count: 1, first: i });
      } else {
        entries[index[w]].count++;
      }
    }
    entries.sort(function (a, b) {
      return b.count - a.count || a.first - b.first;
    });
    return entries.slice(0, max || 5);
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n) {
    return Math.round(n).toLocaleString('ko-KR');
  }

  function fmtPct(n) {
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }

  function formatReadTime(seconds) {
    if (seconds <= 0) return '0초';
    if (seconds < 60) return '약 ' + seconds + '초';
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return '약 ' + m + '분' + (s > 0 ? ' ' + s + '초' : '');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function limitStatusText(lim) {
    var mode = modeById(lim.mode);
    var unit = mode.unit;
    if (lim.error) return lim.error;
    var head = mode.name + ' 기준: ';
    if (lim.limit === 0 && lim.used === 0) return head + '제한 없음';
    if (lim.over) {
      return head + '제한 ' + fmtNum(lim.limit) + unit + ' 초과 — ' + fmtNum(lim.used) + unit + ' 사용 · ' + fmtNum(-lim.remaining) + unit + ' 초과 (' + fmtPct(lim.percent) + ')';
    }
    return head + '제한 ' + fmtNum(lim.limit) + unit + ' 중 ' + fmtNum(lim.used) + unit + ' 사용 · ' + fmtNum(lim.remaining) + unit + ' 남음 (' + fmtPct(lim.percent) + ')';
  }

  function summaryText(stats, lim) {
    var parts = [
      '공백 포함 ' + fmtNum(stats.charsWithSpace) + '자',
      '공백 제외 ' + fmtNum(stats.charsNoSpace) + '자',
      '한글 2바이트 ' + fmtNum(stats.bytesEucKr) + 'B',
      'UTF-8 ' + fmtNum(stats.bytesUtf8) + 'B'
    ];
    if (!lim.error) parts.push(limitStatusText(lim));
    return parts.join(' · ');
  }

  function render(stats, lim) {
    var box = document.getElementById('char-result');
    if (!box) return;

    var mode = modeById(lim.mode);
    var unit = mode.unit;
    var badgeText = '여유';
    var badgeClass = 'free';
    if (lim.error) {
      badgeText = '제한 확인';
      badgeClass = 'taxed';
    } else if (lim.over) {
      badgeText = '초과';
      badgeClass = 'error';
    }

    var fillWidth = lim.error ? 0 : Math.min(100, lim.percent);
    var fillClass = 'limit-bar-fill';
    if (!lim.error && lim.over) fillClass += ' over';
    else if (!lim.error && lim.percent >= 90) fillClass += ' warn';

    var total = stats.charsWithSpace || 0;
    function pctOf(n) {
      return total > 0 ? fmtPct((n / total) * 100) : fmtPct(0);
    }
    function cell(n) {
      return fmtNum(n) + '자 (' + pctOf(n) + ')';
    }

    var words = topWords(document.getElementById('text-input') ? document.getElementById('text-input').value : '', 5);

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + badgeText + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label">공백 포함 글자수</span>';
    html += '  <span class="result-value" id="out-chars-with-space">' + fmtNum(stats.charsWithSpace) + '자</span>';
    html += '</div>';
    html += '<p class="result-sub" id="out-summary">공백 제외 ' + fmtNum(stats.charsNoSpace) + '자 · 한글 2바이트 ' + fmtNum(stats.bytesEucKr) + 'B · UTF-8 ' + fmtNum(stats.bytesUtf8) + 'B</p>';

    html += '<div class="limit-wrap">';
    html += '  <div class="limit-bar" aria-hidden="true"><div class="' + fillClass + '" id="limit-bar-fill" style="width:' + fillWidth.toFixed(1) + '%"></div></div>';
    html += '  <p class="limit-status" id="out-limit-status">' + escapeHtml(limitStatusText(lim)) + '</p>';
    html += '</div>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">공백 제외 글자수</div><div class="stat-value" id="out-chars-nospace">' + fmtNum(stats.charsNoSpace) + '자</div></div>';
    html += '  <div class="stat"><div class="stat-label">바이트 (한글 2)</div><div class="stat-value" id="out-bytes-euckr">' + fmtNum(stats.bytesEucKr) + 'B</div></div>';
    html += '  <div class="stat"><div class="stat-label">바이트 (UTF-8)</div><div class="stat-value" id="out-bytes-utf8">' + fmtNum(stats.bytesUtf8) + 'B</div></div>';
    html += '</div>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">단어 수</div><div class="stat-value" id="out-words">' + fmtNum(stats.words) + '개</div></div>';
    html += '  <div class="stat"><div class="stat-label">줄 수</div><div class="stat-value" id="out-lines">' + fmtNum(stats.lines) + '줄</div></div>';
    html += '  <div class="stat"><div class="stat-label">문장 수</div><div class="stat-value" id="out-sentences">' + fmtNum(stats.sentences) + '개</div></div>';
    html += '  <div class="stat"><div class="stat-label">200자 원고지</div><div class="stat-value" id="out-paper">' + fmtNum(stats.paper) + '매</div></div>';
    html += '  <div class="stat"><div class="stat-label">예상 읽기 시간</div><div class="stat-value" id="out-readtime">' + formatReadTime(stats.readSeconds) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">X(트위터) 가중치</div><div class="stat-value" id="out-xweight">' + fmtNum(stats.xWeighted) + '</div></div>';
    html += '</div>';

    var usedText = fmtNum(lim.used) + unit;
    var formula = '<strong>선택한 기준</strong>: ' + escapeHtml(mode.name) + ' ' + usedText;
    if (!lim.error) formula += ' / 제한 ' + fmtNum(lim.limit) + unit + ' (' + fmtPct(lim.percent) + ')';
    formula += '<br><strong>셈법</strong>: 공백 포함 = 줄바꿈 포함 모든 문자 1자 · 공백 제외 = 띄어쓰기·줄바꿈 제외 · 한글 2바이트 = ASCII 1B, 그 외 2B · UTF-8 = 한글 3B · X 가중치 = 한글·이모지 2, 영문·숫자 1, 링크 23';
    html += '<div class="calc-formula" id="out-formula">' + formula + '</div>';

    html += '<div class="table-wrap"><table class="data">';
    html += '  <tr><th>한글</th><td id="cell-hangul">' + cell(stats.breakdown.hangul) + '</td></tr>';
    html += '  <tr><th>영문 (A~Z, a~z)</th><td id="cell-latin">' + cell(stats.breakdown.latin) + '</td></tr>';
    html += '  <tr><th>숫자 (0~9)</th><td id="cell-digit">' + cell(stats.breakdown.digit) + '</td></tr>';
    html += '  <tr><th>공백 (띄어쓰기·줄바꿈)</th><td id="cell-space">' + cell(stats.breakdown.space) + '</td></tr>';
    html += '  <tr><th>기호·이모지·기타</th><td id="cell-other">' + cell(stats.breakdown.other) + '</td></tr>';
    html += '  <tr class="total"><th>합계 (공백 포함 글자수)</th><td id="cell-total">' + fmtNum(stats.charsWithSpace) + '자</td></tr>';
    html += '</table></div>';

    html += '<h3 class="sub-title">자주 쓴 단어 (2글자 이상, 상위 5개)</h3>';
    if (words.length === 0) {
      html += '<p class="muted small mb-0" id="top-words-empty">글을 입력하면 자주 쓴 단어가 여기에 표시됩니다.</p>';
    } else {
      html += '<ul class="word-chips" id="top-words">';
      for (var i = 0; i < words.length; i++) {
        html += '<li class="word-chip"><b>' + escapeHtml(words[i].word) + '</b> ' + words[i].count + '회</li>';
      }
      html += '</ul>';
    }

    html += '<div class="note-box" id="out-note">입력한 글은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 줄바꿈은 1자로 세며, 이모지 조합 등 일부 문자는 화면에 보이는 글자와 다르게 세어질 수 있습니다.</div>';

    if (stats.charsWithSpace > 0) {
      window.MOA_RESULT_DATA = function () {
        return {
          toolId: 'char-counter',
          title: '글자수·바이트 계산기',
          subtitle: '제한 기준 ' + mode.name + (lim.error ? '' : ' · ' + fmtNum(lim.used) + unit + ' / ' + fmtNum(lim.limit) + unit),
          main: { label: '글자수(공백 제외)', value: fmtNum(stats.charsNoSpace) + '자', note: '공백 포함 ' + fmtNum(stats.charsWithSpace) + '자' },
          items: [
            { label: '공백 포함', value: fmtNum(stats.charsWithSpace) + '자' },
            { label: 'UTF-8 바이트', value: fmtNum(stats.bytesUtf8) + 'B' },
            { label: '한글 2바이트', value: fmtNum(stats.bytesEucKr) + 'B' },
            { label: '단어 수', value: fmtNum(stats.words) + '개' }
          ],
          footnote: '브라우저에서만 계산 · 입력한 글은 서버로 전송되지 않습니다'
        };
      };
    } else {
      window.MOA_RESULT_DATA = null;
    }
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var form = document.getElementById('char-form');
    if (!form) return;

    var el = {
      text: document.getElementById('text-input'),
      preset: document.getElementById('limit-preset'),
      note: document.getElementById('limit-note'),
      limit: document.getElementById('limit-value'),
      mode: document.getElementById('limit-mode'),
      reset: document.getElementById('char-reset'),
      example: document.getElementById('char-example'),
      copy: document.getElementById('char-copy')
    };

    function applyPreset() {
      var preset = presetById(el.preset.value) || presetById('custom');
      if (preset.id !== 'custom') {
        el.limit.value = String(preset.limit);
        el.mode.value = preset.mode;
      }
      el.note.textContent = preset.note;
    }

    function onLimitEdit() {
      if (el.preset.value !== 'custom') {
        el.preset.value = 'custom';
        var custom = presetById('custom');
        if (custom) el.note.textContent = custom.note;
      }
    }

    function calculate() {
      var stats = analyze(el.text.value);
      var lim = evaluateLimit(stats, el.mode.value, el.limit.value);
      render(stats, lim);
    }

    el.preset.addEventListener('change', function () {
      applyPreset();
      calculate();
    });
    el.limit.addEventListener('input', function () {
      onLimitEdit();
      calculate();
    });
    el.mode.addEventListener('change', function () {
      onLimitEdit();
      calculate();
    });
    el.text.addEventListener('input', calculate);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculate();
    });

    if (el.reset) {
      el.reset.addEventListener('click', function () {
        el.text.value = '';
        el.preset.value = 'jaso-1000';
        applyPreset();
        calculate();
      });
    }

    if (el.example) {
      el.example.addEventListener('click', function () {
        el.text.value = EXAMPLE_TEXT;
        el.preset.value = 'jaso-1000';
        applyPreset();
        calculate();
      });
    }

    if (el.copy) {
      el.copy.addEventListener('click', function () {
        var stats = analyze(el.text.value);
        var lim = evaluateLimit(stats, el.mode.value, el.limit.value);
        var text = summaryText(stats, lim);
        var label = '결과 복사';
        function done(ok) {
          el.copy.textContent = ok ? '복사됨' : '복사 실패';
          setTimeout(function () { el.copy.textContent = label; }, 1500);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else {
          done(false);
        }
      });
    }

    applyPreset();
    calculate();
  }

  global.MoaChar = {
    analyze: analyze,
    evaluateLimit: evaluateLimit,
    countWeighted: countWeighted,
    topWords: topWords,
    PRESETS: PRESETS,
    LIMIT_MODES: LIMIT_MODES,
    EXAMPLE_TEXT: EXAMPLE_TEXT
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
