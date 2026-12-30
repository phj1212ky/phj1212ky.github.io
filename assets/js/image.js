/*
 * 이미지 용량 줄이기 · 포맷 변환기 (image.js)
 *  - 100% 브라우저(Canvas)에서 처리합니다. 파일은 서버로 전송되지 않습니다.
 *  - JPG · PNG · WebP 변환, 최대 가로/세로 크기 조정, 품질 조절, 일괄 변환 + ZIP 다운로드
 */
(function (global) {
  'use strict';

  var MAX_FILE_BYTES = 60 * 1024 * 1024;
  var EXT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  // ---------- 유틸 ----------
  function formatBytes(bytes) {
    if (!isFinite(bytes) || bytes < 0) return '-';
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + 'KB';
    }
    return (bytes / 1024 / 1024).toFixed(1) + 'MB';
  }

  function baseNameOf(name) {
    var noPath = String(name).replace(/^.*[\\/]/, '');
    var dot = noPath.lastIndexOf('.');
    if (dot > 0) return noPath.slice(0, dot);
    return noPath;
  }

  // ---------- ZIP(무압축, STORE) 생성기 ----------
  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  /**
   * entries: [{ name: 'a.jpg', data: Uint8Array }] → Uint8Array (ZIP)
   */
  function buildZip(entries) {
    var encoder = new TextEncoder();
    var chunks = [];
    var central = [];
    var offset = 0;
    var now = new Date();
    var dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | (Math.floor(now.getSeconds() / 2) & 0x1f);
    var dosDate = (((now.getFullYear() - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    entries.forEach(function (entry) {
      var nameBytes = encoder.encode(entry.name);
      var data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
      var crc = crc32(data);
      var size = data.length;

      var lh = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 파일명 플래그
      lv.setUint16(8, 0, true); // 압축 방식: STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      chunks.push(lh, data);

      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true); // extra
      cv.setUint16(32, 0, true); // comment
      cv.setUint16(34, 0, true); // disk
      cv.setUint16(36, 0, true); // internal attrs
      cv.setUint32(38, 0, true); // external attrs
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + size;
    });

    var centralSize = 0;
    central.forEach(function (c) { centralSize += c.length; });

    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    var out = new Uint8Array(offset + centralSize + eocd.length);
    var pos = 0;
    chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
    central.forEach(function (c) { out.set(c, pos); pos += c.length; });
    out.set(eocd, pos);
    return out;
  }

  // ---------- 이미지 변환 ----------
  function loadImageFromBlob(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { resolve({ img: img, url: url }); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('이 브라우저에서 열 수 없는 이미지 형식입니다.'));
      };
      img.src = url;
    });
  }

  function targetSize(sw, sh, maxWidth, maxHeight) {
    var scale = 1;
    if (maxWidth > 0 && sw > maxWidth) scale = Math.min(scale, maxWidth / sw);
    if (maxHeight > 0 && sh > maxHeight) scale = Math.min(scale, maxHeight / sh);
    return {
      width: Math.max(1, Math.round(sw * scale)),
      height: Math.max(1, Math.round(sh * scale)),
      scaled: scale < 1
    };
  }

  /**
   * file → { blob, width, height, srcWidth, srcHeight }
   * opts: { mime, quality(0~1), maxWidth, maxHeight, bgColor }
   */
  function convertBlob(file, opts) {
    return loadImageFromBlob(file).then(function (loaded) {
      var img = loaded.img;
      var sw = img.naturalWidth || img.width;
      var sh = img.naturalHeight || img.height;
      var dims = targetSize(sw, sh, opts.maxWidth || 0, opts.maxHeight || 0);
      var canvas = document.createElement('canvas');
      canvas.width = dims.width;
      canvas.height = dims.height;
      var ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (opts.mime === 'image/jpeg') {
        ctx.fillStyle = opts.bgColor || '#ffffff';
        ctx.fillRect(0, 0, dims.width, dims.height);
      }
      ctx.drawImage(img, 0, 0, dims.width, dims.height);
      URL.revokeObjectURL(loaded.url);

      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('이미지 인코딩에 실패했습니다.'));
            return;
          }
          resolve({
            blob: blob,
            width: dims.width,
            height: dims.height,
            srcWidth: sw,
            srcHeight: sh
          });
        }, opts.mime, opts.mime === 'image/png' ? undefined : opts.quality);
      });
    });
  }

  // ---------- 화면 연결 ----------
  function initDom() {
    var dropzone = document.getElementById('dropzone');
    var input = document.getElementById('file-input');
    if (!dropzone || !input) return;

    var el = {
      format: document.getElementById('out-format'),
      quality: document.getElementById('quality'),
      qualityValue: document.getElementById('quality-value'),
      qualityHint: document.getElementById('quality-hint'),
      maxWidth: document.getElementById('max-width'),
      maxHeight: document.getElementById('max-height'),
      bgField: document.getElementById('bg-field'),
      bgColor: document.getElementById('bg-color'),
      convertBtn: document.getElementById('convert-btn'),
      clearBtn: document.getElementById('clear-btn'),
      summaryBar: document.getElementById('summary-bar'),
      summaryText: document.getElementById('summary-text'),
      zipBtn: document.getElementById('zip-btn'),
      fileList: document.getElementById('file-list'),
      emptyState: document.getElementById('empty-state')
    };

    var items = [];
    var nextId = 1;
    var converting = false;

    function readOptions() {
      var mime = el.format.value;
      var qualityPct = Number(el.quality.value);
      if (!isFinite(qualityPct)) qualityPct = 80;
      var maxWidth = parseInt(String(el.maxWidth.value).replace(/,/g, ''), 10);
      var maxHeight = parseInt(String(el.maxHeight.value).replace(/,/g, ''), 10);
      return {
        mime: mime,
        quality: Math.min(1, Math.max(0.01, qualityPct / 100)),
        maxWidth: isFinite(maxWidth) && maxWidth > 0 ? maxWidth : 0,
        maxHeight: isFinite(maxHeight) && maxHeight > 0 ? maxHeight : 0,
        bgColor: el.bgColor.value || '#ffffff'
      };
    }

    function syncOptionUi() {
      var mime = el.format.value;
      var isPng = mime === 'image/png';
      el.quality.disabled = isPng;
      el.qualityValue.textContent = isPng ? '—' : el.quality.value;
      if (el.qualityHint) {
        el.qualityHint.textContent = isPng
          ? 'PNG는 무손실 형식이라 품질 설정이 적용되지 않습니다. 사진은 용량이 오히려 커질 수 있습니다.'
          : '100에 가까울수록 화질이 좋고 용량이 큽니다. 사진은 보통 70~85를 권장합니다.';
      }
      if (el.bgField) el.bgField.classList.toggle('is-hidden', mime !== 'image/jpeg');
    }

    function doneItems() {
      return items.filter(function (it) { return it.status === 'done' && it.result; });
    }

    function updateSummary() {
      var done = doneItems();
      var hasItems = items.length > 0;
      el.convertBtn.disabled = !hasItems || converting;
      el.clearBtn.disabled = !hasItems || converting;
      if (el.emptyState) el.emptyState.classList.toggle('is-hidden', hasItems);

      if (!done.length) {
        window.MOA_RESULT_DATA = null;
        el.summaryBar.classList.add('is-hidden');
        return;
      }
      var before = 0;
      var after = 0;
      done.forEach(function (it) {
        before += it.size;
        after += it.result.size;
      });
      var pct = before > 0 ? (1 - after / before) * 100 : 0;
      var pctText = (pct >= 0 ? '−' : '+') + Math.abs(pct).toFixed(1) + '%';
      window.MOA_RESULT_DATA = function () {
        var first = done[0].result;
        var resType = first.type || '';
        var fmtLabel = resType === 'image/jpeg' ? 'JPG' : (resType === 'image/webp' ? 'WebP' : (resType === 'image/png' ? 'PNG' : '이미지'));
        var q = el.quality.value;
        return {
          toolId: 'image-converter',
          title: '이미지 용량 줄이기·포맷 변환기',
          subtitle: done.length + '장 · ' + fmtLabel + (fmtLabel === 'PNG' ? '' : ' · 품질 ' + q + '%'),
          main: { label: '변환 후 용량', value: formatBytes(after), note: formatBytes(before) + ' → ' + formatBytes(after) + ' (' + pctText + ')' },
          items: [
            { label: '원본 용량', value: formatBytes(before) },
            { label: '감소율', value: pctText },
            { label: '변환 이미지', value: done.length + '장' },
            { label: '해상도', value: first.width + '×' + first.height }
          ],
          footnote: '브라우저에서 변환 · 원본 파일은 서버로 전송되지 않습니다'
        };
      };
      el.summaryText.innerHTML = '';
      var strong1 = document.createElement('strong');
      strong1.className = 'big';
      strong1.textContent = done.length + '장 변환 완료';
      var rest = document.createElement('span');
      rest.textContent = ' · ' + formatBytes(before) + ' → ' + formatBytes(after) + ' (' + pctText + ')';
      el.summaryText.appendChild(strong1);
      el.summaryText.appendChild(rest);
      el.summaryBar.classList.remove('is-hidden');
      el.zipBtn.disabled = false;
    }

    function makeMetaLine(it) {
      var meta = document.createElement('div');
      meta.className = 'file-meta';

      var beforeSpan = document.createElement('span');
      beforeSpan.setAttribute('data-role', 'before-size');
      beforeSpan.textContent = formatBytes(it.size);
      meta.appendChild(beforeSpan);

      if (it.status === 'done' && it.result) {
        var dimsSpan = document.createElement('span');
        dimsSpan.setAttribute('data-role', 'dims');
        var res = it.result;
        dimsSpan.textContent = res.srcWidth + '×' + res.srcHeight + (res.width !== res.srcWidth || res.height !== res.srcHeight
          ? ' → ' + res.width + '×' + res.height
          : ' (' + res.width + '×' + res.height + ')');
        meta.appendChild(dimsSpan);

        var afterSpan = document.createElement('span');
        afterSpan.setAttribute('data-role', 'after-size');
        afterSpan.textContent = '→ ' + formatBytes(res.size);
        meta.appendChild(afterSpan);

        var saveSpan = document.createElement('span');
        var ratio = it.size > 0 ? (1 - res.size / it.size) * 100 : 0;
        saveSpan.setAttribute('data-role', 'save');
        saveSpan.className = ratio >= 0 ? 'save' : 'grow';
        saveSpan.textContent = (ratio >= 0 ? '−' : '+') + Math.abs(ratio).toFixed(1) + '%';
        meta.appendChild(saveSpan);
      } else if (it.status === 'converting') {
        var busy = document.createElement('span');
        busy.textContent = '변환 중…';
        meta.appendChild(busy);
      } else if (it.status === 'error') {
        var err = document.createElement('span');
        err.className = 'file-status error';
        err.setAttribute('data-role', 'error');
        err.textContent = it.error || '변환 실패';
        meta.appendChild(err);
      } else {
        var pending = document.createElement('span');
        pending.textContent = '대기 중';
        meta.appendChild(pending);
      }
      return meta;
    }

    function renderList() {
      el.fileList.innerHTML = '';
      items.forEach(function (it) {
        var li = document.createElement('li');
        li.className = 'file-item';
        li.setAttribute('data-id', String(it.id));
        li.setAttribute('data-status', it.status);

        var thumb = document.createElement('img');
        thumb.className = 'file-thumb';
        thumb.alt = '';
        thumb.src = it.thumbUrl;

        var mid = document.createElement('div');
        mid.style.minWidth = '0';
        var name = document.createElement('div');
        name.className = 'file-name';
        name.textContent = it.name;
        name.title = it.name;
        mid.appendChild(name);
        mid.appendChild(makeMetaLine(it));

        var actions = document.createElement('div');
        actions.className = 'file-actions';

        if (it.status === 'done' && it.result) {
          var a = document.createElement('a');
          a.className = 'btn btn-teal btn-sm';
          a.href = it.result.url;
          a.download = it.result.name;
          a.setAttribute('data-role', 'download');
          a.textContent = '다운로드';
          actions.appendChild(a);
        }

        var rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn btn-ghost btn-sm';
        rm.setAttribute('data-role', 'remove');
        rm.setAttribute('aria-label', it.name + ' 제거');
        rm.textContent = '✕';
        rm.disabled = converting;
        actions.appendChild(rm);

        li.appendChild(thumb);
        li.appendChild(mid);
        li.appendChild(actions);
        el.fileList.appendChild(li);
      });
      updateSummary();
    }

    function revokeItem(it) {
      if (it.thumbUrl) URL.revokeObjectURL(it.thumbUrl);
      if (it.result && it.result.url) URL.revokeObjectURL(it.result.url);
      it.thumbUrl = null;
      it.result = null;
    }

    function addFiles(fileList) {
      if (!fileList || !fileList.length) return;
      Array.prototype.forEach.call(fileList, function (file) {
        var it = {
          id: nextId++,
          file: file,
          name: file.name || ('clipboard-' + Date.now() + '.png'),
          size: file.size,
          thumbUrl: null,
          status: 'pending',
          error: '',
          result: null
        };
        if (file.size > MAX_FILE_BYTES) {
          it.status = 'error';
          it.error = '60MB가 넘는 파일은 처리하지 않습니다.';
        } else if (file.type && file.type.indexOf('image/') !== 0) {
          it.status = 'error';
          it.error = '이미지 파일이 아닙니다.';
        } else {
          it.thumbUrl = URL.createObjectURL(file);
        }
        items.push(it);
      });
      renderList();
    }

    function uniqueName(name, used) {
      if (!used[name]) {
        used[name] = 1;
        return name;
      }
      used[name] += 1;
      var dot = name.lastIndexOf('.');
      var base = dot > 0 ? name.slice(0, dot) : name;
      var ext = dot > 0 ? name.slice(dot) : '';
      return base + ' (' + used[name] + ')' + ext;
    }

    async function convertAll() {
      if (converting || !items.length) return;
      converting = true;
      syncOptionUi();
      renderList();

      var opts = readOptions();
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.status === 'error' && !it.thumbUrl) continue; // 추가 단계에서 이미 실패한 파일
        if (it.result && it.result.url) URL.revokeObjectURL(it.result.url);
        it.result = null;
        it.status = 'converting';
        it.error = '';
        renderList();
        try {
          var out = await convertBlob(it.file, opts);
          var outMime = out.blob.type || opts.mime;
          var ext = EXT_BY_MIME[outMime] || EXT_BY_MIME[opts.mime] || 'img';
          it.result = {
            blob: out.blob,
            url: URL.createObjectURL(out.blob),
            name: baseNameOf(it.name) + '.' + ext,
            size: out.blob.size,
            width: out.width,
            height: out.height,
            srcWidth: out.srcWidth,
            srcHeight: out.srcHeight,
            type: outMime
          };
          it.status = 'done';
        } catch (err) {
          it.status = 'error';
          it.error = (err && err.message) ? err.message : '변환에 실패했습니다.';
        }
        renderList();
      }

      converting = false;
      renderList();
    }

    async function downloadZip() {
      var done = doneItems();
      if (!done.length) return;
      el.zipBtn.disabled = true;
      try {
        var used = {};
        var entries = [];
        for (var i = 0; i < done.length; i++) {
          var it = done[i];
          var buf = await it.result.blob.arrayBuffer();
          entries.push({ name: uniqueName(it.result.name, used), data: new Uint8Array(buf) });
        }
        var zipBytes = buildZip(entries);
        var zipBlob = new Blob([zipBytes], { type: 'application/zip' });
        var url = URL.createObjectURL(zipBlob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'moatool-images.zip';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      } catch (err) {
        alert('ZIP 파일을 만들지 못했습니다: ' + (err && err.message ? err.message : '알 수 없는 오류'));
      }
      el.zipBtn.disabled = false;
    }

    // ---------- 이벤트 ----------
    dropzone.addEventListener('click', function (e) {
      if (e.target === input) return;
      input.click();
    });
    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', function () {
      addFiles(input.files);
      input.value = '';
    });

    ['dragenter', 'dragover'].forEach(function (evt) {
      dropzone.addEventListener(evt, function (e) {
        e.preventDefault();
        dropzone.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      dropzone.addEventListener(evt, function (e) {
        e.preventDefault();
        dropzone.classList.remove('is-drag');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      var dt = e.dataTransfer;
      if (!dt) return;
      if (dt.files && dt.files.length) {
        addFiles(dt.files);
      } else if (dt.items && dt.items.length) {
        var collected = [];
        Array.prototype.forEach.call(dt.items, function (entry) {
          if (entry.kind === 'file') {
            var f = entry.getAsFile();
            if (f) collected.push(f);
          }
        });
        if (collected.length) addFiles(collected);
      }
    });

    document.addEventListener('paste', function (e) {
      if (converting) return;
      var cd = e.clipboardData;
      if (!cd || !cd.files || !cd.files.length) return;
      var imgs = Array.prototype.filter.call(cd.files, function (f) {
        return f.type && f.type.indexOf('image/') === 0;
      });
      if (imgs.length) {
        e.preventDefault();
        addFiles(imgs);
      }
    });

    el.format.addEventListener('change', syncOptionUi);
    el.quality.addEventListener('input', syncOptionUi);
    el.convertBtn.addEventListener('click', convertAll);
    el.zipBtn.addEventListener('click', downloadZip);
    el.clearBtn.addEventListener('click', function () {
      if (converting) return;
      items.forEach(revokeItem);
      items = [];
      renderList();
    });

    el.fileList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-role="remove"]') : null;
      if (!btn || converting) return;
      var li = btn.closest('.file-item');
      if (!li) return;
      var id = Number(li.getAttribute('data-id'));
      items = items.filter(function (it) {
        if (it.id === id) {
          revokeItem(it);
          return false;
        }
        return true;
      });
      renderList();
    });

    window.addEventListener('beforeunload', function () {
      items.forEach(revokeItem);
    });

    syncOptionUi();
    renderList();
  }

  global.MoaImage = {
    formatBytes: formatBytes,
    buildZip: buildZip,
    crc32: crc32,
    targetSize: targetSize,
    baseNameOf: baseNameOf
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
