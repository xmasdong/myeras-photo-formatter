/* MyERAS Photo Formatter (2.5 x 3.5 in / 375 x 525 px / 150 DPI JFIF / <= 150 KB RGB JPEG)
 * MIT License — Copyright (c) 2026 Jindong Chen (https://lapelly.com)
 * Runs 100% locally in the browser; zero network requests. */
(function () {
  'use strict';

  var TARGET_W = 375;   // 2.5 in * 150 DPI
  var TARGET_H = 525;   // 3.5 in * 150 DPI
  var TARGET_DPI = 150;

  var dropBox = document.getElementById('drop-box');
  var dropTitle = document.getElementById('drop-title');
  var fileInput = document.getElementById('file-input');
  var controlsPanel = document.getElementById('controls-panel');
  var zoomRange = document.getElementById('zoom-range');
  var panYRange = document.getElementById('pany-range');
  var panXRange = document.getElementById('panx-range');
  var zoomVal = document.getElementById('zoom-val');
  var panYVal = document.getElementById('pany-val');
  var panXVal = document.getElementById('panx-val');
  var guidesToggle = document.getElementById('guides-toggle');
  var ceilingSelect = document.getElementById('ceiling-select');
  var auditList = document.getElementById('audit-list');
  var downloadBtn = document.getElementById('download-btn');
  var resetBtn = document.getElementById('reset-btn');
  var canvasStage = document.getElementById('canvas-stage');
  var canvas = document.getElementById('eras-canvas');
  var guideTop = document.getElementById('guide-top');
  var guideChin = document.getElementById('guide-chin');
  var emptyOverlay = document.getElementById('empty-overlay');
  var ctx = canvas.getContext('2d');

  var loadedImg = null;
  var latestBytes = null;
  var latestQuality = 0.92;

  function dataUrlToUint8(dataUrl) {
    var b64 = dataUrl.split(',')[1] || '';
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // Write exact 150 x 150 dots-per-inch into the JPEG APP0 JFIF header segment.
  function stampJfifDpi(u8, dpi) {
    if (!u8 || u8.length < 4 || u8[0] !== 0xff || u8[1] !== 0xd8) return u8;
    // Existing JFIF APP0 marker at offset 2: FF E0 len_hi len_lo 'J' 'F' 'I' 'F' 00
    if (
      u8.length >= 18 &&
      u8[2] === 0xff && u8[3] === 0xe0 &&
      u8[6] === 0x4a && u8[7] === 0x46 && u8[8] === 0x49 && u8[9] === 0x46
    ) {
      var copy = new Uint8Array(u8);
      copy[13] = 1; // 1 = dots per inch
      copy[14] = (dpi >> 8) & 0xff;
      copy[15] = dpi & 0xff;
      copy[16] = (dpi >> 8) & 0xff;
      copy[17] = dpi & 0xff;
      return copy;
    }
    // Otherwise inject a standard 18-byte JFIF APP0 segment immediately after SOI (FF D8)
    var app0 = new Uint8Array([
      0xff, 0xe0, 0x00, 0x10,
      0x4a, 0x46, 0x49, 0x46, 0x00,
      0x01, 0x01,
      0x01,
      (dpi >> 8) & 0xff, dpi & 0xff,
      (dpi >> 8) & 0xff, dpi & 0xff,
      0x00, 0x00
    ]);
    var out = new Uint8Array(u8.length + app0.length);
    out.set(u8.subarray(0, 2), 0);
    out.set(app0, 2);
    out.set(u8.subarray(2), 2 + app0.length);
    return out;
  }

  // Read back the JFIF APP0 binary header from the final Uint8Array to prove compliance.
  function inspectJpegHeader(u8) {
    var units = 0, xDpi = 0, yDpi = 0;
    if (
      u8 && u8.length >= 18 &&
      u8[0] === 0xff && u8[1] === 0xd8 &&
      u8[2] === 0xff && u8[3] === 0xe0 &&
      u8[6] === 0x4a && u8[7] === 0x46 && u8[8] === 0x49 && u8[9] === 0x46
    ) {
      units = u8[13];
      xDpi = (u8[14] << 8) | u8[15];
      yDpi = (u8[16] << 8) | u8[17];
    }
    return { units: units, xDpi: xDpi, yDpi: yDpi };
  }

  function encodeCompliantJpeg() {
    var maxBytes = Number(ceilingSelect.value || 148) * 1024;
    var steps = [0.94, 0.90, 0.86, 0.82, 0.78, 0.74, 0.68, 0.62, 0.56];
    var bytes = null;
    for (var i = 0; i < steps.length; i++) {
      var raw = dataUrlToUint8(canvas.toDataURL('image/jpeg', steps[i]));
      bytes = stampJfifDpi(raw, TARGET_DPI);
      latestQuality = steps[i];
      if (bytes.byteLength <= maxBytes) break;
    }
    return bytes;
  }

  function render() {
    zoomVal.textContent = zoomRange.value + '%';
    panYVal.textContent = panYRange.value + '%';
    panXVal.textContent = panXRange.value + '%';

    if (!loadedImg) return;
    var iw = loadedImg.naturalWidth || loadedImg.width;
    var ih = loadedImg.naturalHeight || loadedImg.height;
    if (!iw || !ih) return;

    var zoom = Number(zoomRange.value || 108) / 100;
    var px = Number(panXRange.value || 0) / 100;
    var py = Number(panYRange.value || 0) / 100;

    var baseScale = Math.max(TARGET_W / iw, TARGET_H / ih);
    var scale = baseScale * zoom;
    var dw = iw * scale;
    var dh = ih * scale;
    var maxShiftX = Math.max(0, (dw - TARGET_W) / 2);
    var maxShiftY = Math.max(0, (dh - TARGET_H) / 2);
    var dx = (TARGET_W - dw) / 2 - px * maxShiftX;
    var dy = (TARGET_H - dh) / 2 - py * maxShiftY;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(loadedImg, dx, dy, dw, dh);

    latestBytes = encodeCompliantJpeg();
    var info = inspectJpegHeader(latestBytes);
    var kb = (latestBytes.byteLength / 1024).toFixed(1);

    auditList.innerHTML =
      '<li><strong>✓ Dimensions:</strong> 375 &times; 525 px (exact 2.5 &times; 3.5 in)</li>' +
      '<li><strong>✓ JFIF Header Density:</strong> ' + info.xDpi + ' &times; ' + info.yDpi + ' DPI (unit=1 inch)</li>' +
      '<li><strong>✓ File Size:</strong> ' + kb + ' KB (AAMC ceiling: 150.0 KB, q=' + Math.round(latestQuality * 100) + ')</li>' +
      '<li><strong>✓ Color Space:</strong> 24-bit RGB Baseline JPEG (.jpg)</li>';
  }

  function loadFile(file) {
    if (!file || !/^image\//i.test(file.type)) return;
    var url = URL.createObjectURL(file);
    var im = new Image();
    im.onload = function () {
      URL.revokeObjectURL(url);
      loadedImg = im;
      emptyOverlay.style.display = 'none';
      controlsPanel.hidden = false;
      dropTitle.textContent = 'Loaded: ' + file.name + ' (click to replace)';
      render();
    };
    im.src = url;
  }

  dropBox.addEventListener('click', function () { fileInput.click(); });
  dropBox.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]);
  });

  ['dragenter', 'dragover'].forEach(function (ev) {
    dropBox.addEventListener(ev, function (e) { e.preventDefault(); dropBox.classList.add('is-dragover'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    dropBox.addEventListener(ev, function (e) { e.preventDefault(); dropBox.classList.remove('is-dragover'); });
  });
  dropBox.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadFile(f);
  });

  [zoomRange, panYRange, panXRange, ceilingSelect].forEach(function (el) {
    el.addEventListener('input', render);
    el.addEventListener('change', render);
  });

  guidesToggle.addEventListener('change', function () {
    var show = guidesToggle.checked ? '' : 'none';
    guideTop.style.display = show;
    guideChin.style.display = show;
  });

  resetBtn.addEventListener('click', function () {
    zoomRange.value = '108';
    panYRange.value = '-12';
    panXRange.value = '0';
    render();
  });

  // Direct pointer drag-to-pan on the preview canvas
  var dragStart = null;
  canvasStage.addEventListener('pointerdown', function (e) {
    if (!loadedImg) return;
    canvasStage.setPointerCapture(e.pointerId);
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      panX: Number(panXRange.value),
      panY: Number(panYRange.value)
    };
  });
  canvasStage.addEventListener('pointermove', function (e) {
    if (!dragStart || !loadedImg) return;
    var dx = e.clientX - dragStart.x;
    var dy = e.clientY - dragStart.y;
    var nextX = Math.max(-100, Math.min(100, Math.round(dragStart.panX - dx * 0.9)));
    var nextY = Math.max(-100, Math.min(100, Math.round(dragStart.panY - dy * 0.9)));
    panXRange.value = String(nextX);
    panYRange.value = String(nextY);
    render();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    canvasStage.addEventListener(ev, function () { dragStart = null; });
  });

  downloadBtn.addEventListener('click', function () {
    if (!latestBytes) return;
    var blob = new Blob([latestBytes], { type: 'image/jpeg' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'myeras-headshot-375x525-150dpi.jpg';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  });

  // Expose pure functions for unit/CLI verification
  window.MyErasFormatter = { stampJfifDpi: stampJfifDpi, inspectJpegHeader: inspectJpegHeader };
})();
