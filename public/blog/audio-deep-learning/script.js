/* Interactive parts of the "Deep learning for audio" post.
 * Uses window.DSP from dsp.js. Every sound is synthesised in the browser at 16 kHz. */
(function () {
  'use strict';
  var D = window.DSP, SR = D.SR;

  /* ---------------- Contents highlighting ---------------- */
  function setupToc() {
    var links = Array.prototype.slice.call(document.querySelectorAll('aside nav a'));
    var box = document.querySelector('aside');
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var current = -1, queued = false;
    function mark() {
      queued = false;
      var line = Math.min(window.innerHeight * 0.33, 260), active = -1;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i] && sections[i].getBoundingClientRect().top <= line) active = i;
      }
      if (active === current) return;
      current = active;
      links.forEach(function (a) { a.classList.remove('active'); a.removeAttribute('aria-current'); });
      if (active < 0) return;
      var link = links[active];
      link.classList.add('active');
      link.setAttribute('aria-current', 'location');
      if (box && box.scrollHeight > box.clientHeight) {
        var b = box.getBoundingClientRect(), r = link.getBoundingClientRect();
        if (r.top < b.top + 40 || r.bottom > b.bottom - 40) box.scrollTop += r.top - b.top - b.height / 3;
      }
    }
    window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    window.addEventListener('resize', mark);
    mark();
  }

  /* ---------------- Copy buttons on code blocks ---------------- */
  function setupCopy() {
    document.querySelectorAll('pre').forEach(function (pre) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = 'Copy';
      btn.addEventListener('click', function () {
        var text = pre.querySelector('code').textContent;
        var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1400); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
      });
      pre.appendChild(btn);
    });
  }

  /* ---------------- Playback ---------------- */
  var ctx = null, current = null, currentBtn = null;
  function stopPlayback() {
    if (current) { try { current.stop(); } catch (e) { /* already stopped */ } current = null; }
    if (currentBtn) { currentBtn.classList.remove('playing'); currentBtn = null; }
  }
  function play(samples, btn, rate) {
    var wasThis = currentBtn === btn;
    stopPlayback();
    if (wasThis || !samples || !samples.length) return;   // second click stops
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    var peak = 0, i;
    for (i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    var g = peak > 0.95 ? 0.95 / peak : 1;                // never clip the speakers
    var buf = ctx.createBuffer(1, samples.length, rate || SR), ch = buf.getChannelData(0);
    for (i = 0; i < samples.length; i++) ch[i] = samples[i] * g * 0.8;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = function () { if (current === src) stopPlayback(); };
    src.start();
    current = src;
    if (btn) { btn.classList.add('playing'); currentBtn = btn; }
  }

  /* ---------------- Drawing helpers ---------------- */
  var STOPS = [[15, 31, 58], [31, 95, 158], [88, 180, 201], [242, 209, 107], [226, 83, 59]];
  function cmap(t) {
    t = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
    var i = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function drawWave(canvas, x, color) {
    var c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, mid = H / 2;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#d3dce8'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, mid); c.lineTo(W, mid); c.stroke();
    c.fillStyle = color || '#284e7c';
    var per = x.length / W;
    for (var px = 0; px < W; px++) {
      var a = Math.floor(px * per), b = Math.max(a + 1, Math.floor((px + 1) * per)), lo = 0, hi = 0;
      for (var i = a; i < b && i < x.length; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
      var y0 = mid - Math.min(1, hi) * (mid - 3), y1 = mid - Math.max(-1, lo) * (mid - 3);
      c.fillRect(px, y0, 1, Math.max(1, y1 - y0));
    }
  }
  // Spectrogram in dB (power, ref = max, floor at -80 dB), optionally on a Mel axis.
  var melBank64 = null;
  function spectrogram(x, scale) {
    var S = D.stft(x, 512, 128), rows, data = [], f, k, m, max = 1e-12;
    if (scale === 'mel') {
      if (!melBank64) melBank64 = D.melFilterBank(64, 512, SR, 0, SR / 2).bank;
      rows = 64;
      for (f = 0; f < S.frames; f++) {
        var col = new Float32Array(rows);
        for (m = 0; m < rows; m++) {
          var s = 0, w = melBank64[m];
          for (k = 0; k < S.bins; k++) if (w[k]) s += w[k] * S.mag[f][k] * S.mag[f][k];
          col[m] = s; if (s > max) max = s;
        }
        data.push(col);
      }
    } else {
      rows = S.bins;
      for (f = 0; f < S.frames; f++) {
        var c2 = new Float32Array(rows);
        for (k = 0; k < rows; k++) { c2[k] = S.mag[f][k] * S.mag[f][k]; if (c2[k] > max) max = c2[k]; }
        data.push(c2);
      }
    }
    for (f = 0; f < data.length; f++) for (k = 0; k < rows; k++) data[f][k] = Math.max(-80, 10 * Math.log10((data[f][k] + 1e-12) / max));
    return { data: data, frames: data.length, rows: rows };
  }
  function specAugment(spec, seed) {
    var r = D.rng(seed), mean = 0, n = 0, f, k;
    for (f = 0; f < spec.frames; f++) for (k = 0; k < spec.rows; k++) { mean += spec.data[f][k]; n++; }
    mean /= n;
    for (var t = 0; t < 2; t++) {                      // two frequency masks, two time masks
      var fw = Math.floor(spec.rows * (0.04 + 0.08 * r())), f0 = Math.floor((spec.rows - fw) * r());
      for (f = 0; f < spec.frames; f++) for (k = f0; k < f0 + fw; k++) spec.data[f][k] = mean;
      var tw = Math.floor(spec.frames * (0.04 + 0.08 * r())), t0 = Math.floor((spec.frames - tw) * r());
      for (f = t0; f < t0 + tw; f++) for (k = 0; k < spec.rows; k++) spec.data[f][k] = mean;
    }
    return spec;
  }
  function drawSpec(canvas, spec) {
    var c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, img = c.createImageData(W, H), d = img.data;
    for (var py = 0; py < H; py++) {
      var row = Math.min(spec.rows - 1, Math.floor((H - 1 - py) / H * spec.rows));
      for (var px = 0; px < W; px++) {
        var fr = Math.min(spec.frames - 1, Math.floor(px / W * spec.frames));
        var rgb = cmap((spec.data[fr][row] + 80) / 80), o = (py * W + px) * 4;
        d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }

  /* ---------------- Sampling and aliasing ---------------- */
  function setupAlias() {
    var fIn = document.getElementById('af'), fsIn = document.getElementById('afs'), qIn = document.getElementById('aq');
    if (!fIn) return;
    var canvas = document.getElementById('alias-canvas'), out = document.getElementById('alias-readout');
    function params() {
      var f = +fIn.value, fs = +fsIn.value, Q = +qIn.value;
      var alias = Math.abs(f - fs * Math.round(f / fs));
      return { f: f, fs: fs, Q: Q, alias: alias };
    }
    function q(v, Q) { var L = Math.pow(2, Q - 1); return Math.max(-1, Math.min(1, Math.round(v * L) / L)); }
    function draw() {
      var p = params();
      document.getElementById('af-out').textContent = p.f + ' Hz';
      document.getElementById('afs-out').textContent = p.fs + ' Hz';
      document.getElementById('aq-out').textContent = p.Q + ' bits';
      var c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, mid = H / 2, A = 0.85, amp = mid - 14;
      var nSamples = 24, T = nSamples / p.fs;                        // window shows 24 samples
      c.clearRect(0, 0, W, H);
      c.strokeStyle = '#e3e9f1'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, mid); c.lineTo(W, mid); c.stroke();
      // the real tone (thin)
      c.strokeStyle = '#9fb4cc'; c.lineWidth = 1.2; c.beginPath();
      for (var px = 0; px <= W; px++) {
        var t = px / W * T, y = mid - A * Math.sin(2 * Math.PI * p.f * t) * amp;
        if (px) c.lineTo(px, y); else c.moveTo(px, y);
      }
      c.stroke();
      // what is reconstructed from the samples: a sine at the alias frequency
      var phaseSign = (p.f - p.fs * Math.round(p.f / p.fs)) < 0 ? -1 : 1;
      c.strokeStyle = p.alias !== p.f ? '#e2533b' : '#284e7c'; c.lineWidth = 2.4; c.setLineDash(p.alias !== p.f ? [7, 5] : []);
      c.beginPath();
      for (px = 0; px <= W; px++) {
        t = px / W * T; y = mid - A * phaseSign * Math.sin(2 * Math.PI * p.alias * t) * amp;
        if (px) c.lineTo(px, y); else c.moveTo(px, y);
      }
      c.stroke(); c.setLineDash([]);
      // the samples, quantized to Q bits (stems + dots)
      for (var n = 0; n < nSamples; n++) {
        var x = n / nSamples * W, v = q(A * Math.sin(2 * Math.PI * p.f * n / p.fs), p.Q), yy = mid - v * amp;
        c.strokeStyle = '#425368'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x, mid); c.lineTo(x, yy); c.stroke();
        c.fillStyle = '#101b28'; c.beginPath(); c.arc(x, yy, 4, 0, 2 * Math.PI); c.fill();
      }
      c.font = '600 12px system-ui, sans-serif'; c.fillStyle = '#4f5d6e';
      c.fillText('window: ' + (T * 1000).toFixed(2) + ' ms, 24 samples', 8, H - 8);
      var nyq = p.fs / 2, sqnr = (20 * Math.log10(Math.pow(2, p.Q))).toFixed(1);
      out.innerHTML = p.f < nyq
        ? 'Nyquist frequency is <strong>' + nyq + ' Hz</strong>. The tone is below it, so the samples (dots) describe it exactly: you hear <strong>' + p.f + ' Hz</strong>. Quantization at ' + p.Q + ' bits gives an SQNR of about <strong>' + sqnr + ' dB</strong>.'
        : 'Nyquist frequency is <strong>' + nyq + ' Hz</strong>, but the tone is ' + p.f + ' Hz. The same samples fit a much slower wave (red dashes), so you hear an alias at <strong>' + Math.round(p.alias) + ' Hz</strong>. SQNR at ' + p.Q + ' bits ≈ <strong>' + sqnr + ' dB</strong>.';
    }
    [fIn, fsIn, qIn].forEach(function (el) { el.addEventListener('input', draw); });
    document.getElementById('alias-play').addEventListener('click', function () {
      var p = params(), n = SR, x = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var env = Math.min(1, i / 300, (n - i) / 300);
        x[i] = q(0.5 * Math.sin(2 * Math.PI * p.alias * i / SR), p.Q) * env;
      }
      play(x, this);
    });
    draw();
  }

  /* ---------------- Mel filter bank figure ---------------- */
  function drawMelBank() {
    var canvas = document.getElementById('melbank');
    if (!canvas) return;
    var c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, L = 34, R = 10, top = 12, bot = H - 28;
    var fb = D.melFilterBank(24, 512, SR, 0, SR / 2), bins = 257;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#d3dce8'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(L, bot); c.lineTo(W - R, bot); c.stroke();
    c.font = '12px system-ui, sans-serif'; c.fillStyle = '#4f5d6e'; c.textAlign = 'center';
    for (var khz = 0; khz <= 8; khz++) {
      var x = L + khz / 8 * (W - L - R);
      c.fillText(khz + (khz === 8 ? ' kHz' : ''), x, H - 10);
      c.beginPath(); c.moveTo(x, bot); c.lineTo(x, bot + 4); c.stroke();
    }
    c.textAlign = 'left'; c.fillText('1', 8, top + 8); c.fillText('0', 8, bot);
    fb.bank.forEach(function (w, m) {
      var hue = m % 2 ? '#709ed7' : '#284e7c';
      c.strokeStyle = hue; c.fillStyle = m % 2 ? 'rgba(112,158,215,.18)' : 'rgba(40,78,124,.14)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(L, bot);
      for (var k = 0; k < bins; k++) c.lineTo(L + k / (bins - 1) * (W - L - R), bot - w[k] * (bot - top));
      c.lineTo(W - R, bot); c.closePath(); c.fill(); c.stroke();
    });
  }

  /* ---------------- Audio lab ---------------- */
  var LAB_DUR = 2.0, srcCache = {};
  function source(name, dur) {
    var key = name + dur;
    if (!srcCache[key]) srcCache[key] = D.Signals[name](dur);
    return srcCache[key];
  }
  function setupLab() {
    var el = function (id) { return document.getElementById(id); };
    if (!el('lab-src')) return;
    var orig = null, proc = null, timer = 0;
    function run() {
      orig = source(el('lab-src').value, LAB_DUR);
      var x = orig, notes = [];
      var speed = +el('lab-speed').value;
      el('lab-speed-out').textContent = speed.toFixed(2) + '×';
      if (speed !== 1) { x = D.resampleSpeed(x, speed); notes.push('speed ' + speed.toFixed(2) + '× (' + (x.length / SR).toFixed(2) + ' s)'); }
      if (el('lab-noise').value !== 'off') { x = D.addNoise(x, +el('lab-noise').value, el('lab-pink').checked, 11); notes.push((el('lab-pink').checked ? 'pink' : 'white') + ' noise at ' + el('lab-noise').value + ' dB SNR'); }
      if (el('lab-lp').value !== 'off') { var fc = +el('lab-lp').value; x = D.biquadLowpass(D.biquadLowpass(x, fc), fc); notes.push('low-pass ' + fc / 1000 + ' kHz'); }
      if (el('lab-ds').value !== 'off') { x = D.downsampleNoFilter(x, +el('lab-ds').value); notes.push('resampled to ' + el('lab-ds').value / 1000 + ' kHz without a filter: anything above ' + el('lab-ds').value / 2000 + ' kHz folds back'); }
      if (el('lab-bits').value !== '16') { x = D.quantize(x, +el('lab-bits').value); notes.push(el('lab-bits').value + '-bit samples (' + Math.pow(2, +el('lab-bits').value) + ' levels)'); }
      if (el('lab-mask').checked) { var len = Math.floor(x.length * 0.2), st = Math.floor((x.length - len) * 0.55); x = D.timeMask(x, st, len); notes.push('time mask'); }
      proc = x;
      var scale = el('lab-scale').value;
      drawWave(el('lab-wave-a'), orig, '#284e7c');
      drawWave(el('lab-wave-b'), proc, '#709ed7');
      drawSpec(el('lab-spec-a'), spectrogram(orig, scale));
      var sb = spectrogram(proc, scale);
      if (el('lab-specaug').checked) { specAugment(sb, 7); notes.push('SpecAugment: 2 frequency + 2 time masks'); }
      drawSpec(el('lab-spec-b'), sb);
      var snr = proc.length === orig.length && notes.length ? ' Change relative to the original: SNR ' + D.snrDb(orig, proc).toFixed(1) + ' dB.' : '';
      el('lab-readout').textContent = (notes.length ? 'Applied: ' + notes.join(' · ') + '.' : 'No transformation: both sides are identical.') + snr;
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(run, 60); }
    ['lab-src', 'lab-noise', 'lab-pink', 'lab-lp', 'lab-bits', 'lab-ds', 'lab-mask', 'lab-specaug', 'lab-scale'].forEach(function (id) { el(id).addEventListener('change', schedule); });
    el('lab-speed').addEventListener('input', schedule);
    document.querySelectorAll('[data-play]').forEach(function (b) {
      b.addEventListener('click', function () { play(b.getAttribute('data-play') === 'orig' ? orig : proc, b); });
    });
    run();
  }

  /* ---------------- Watermark demo ---------------- */
  var WM_DUR = 3.0, WM_SEED = 2024, BANDS = [[0, 250], [250, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 8000]];
  function textToBits(s) {
    var bits = [];
    s = (s || '').slice(0, 2);
    while (s.length < 2) s += ' ';
    for (var i = 0; i < 2; i++) {
      var code = s.charCodeAt(i);
      if (code > 255) code = 63; // '?'
      for (var b = 7; b >= 0; b--) bits.push((code >> b) & 1);
    }
    return bits;
  }
  function bitsToText(bits) {
    var out = '';
    for (var i = 0; i < bits.length; i += 8) {
      var code = 0;
      for (var b = 0; b < 8; b++) code = (code << 1) | bits[i + b];
      out += code >= 32 && code < 127 ? String.fromCharCode(code) : '·';
    }
    return out;
  }
  // Forward-backward filtering (like scipy's filtfilt): no phase shift, steeper roll-off.
  function zeroPhaseLowpass(x, fc) {
    var y = D.biquadLowpass(x, fc).reverse();
    return D.biquadLowpass(y, fc).reverse();
  }
  function attack(x, kind) {
    switch (kind) {
      case 'gain': return x.map(function (v) { return v * 0.5; });
      case 'noise20': return D.addNoise(x, 20, false, 5);
      case 'noise10': return D.addNoise(x, 10, false, 5);
      case 'noise0': return D.addNoise(x, 0, false, 5);
      case 'bits8': return D.quantize(x, 8);
      case 'shift': return x.slice(300);
      case 'denoise': return D.spectralGate(D.addNoise(x, 15, false, 5), 8);
      case 'lowpass': return zeroPhaseLowpass(x, 4000);
      case 'vocoder': return D.melVocoder(x, 128, 12);
      default: return x;
    }
  }
  function drawTiles(canvas, tiles) {
    var c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, L = 74, B = 22, rows = tiles.length, cols = tiles[0].length;
    c.clearRect(0, 0, W, H);
    var cw = (W - L - 4) / cols, rh = (H - B - 4) / rows;
    c.font = '11px system-ui, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#4f5d6e';
    for (var b = 0; b < rows; b++) {
      var y = H - B - (b + 1) * rh;
      var lab = BANDS[b][1] >= 1000 ? (BANDS[b][0] / 1000) + '–' + (BANDS[b][1] / 1000) + ' kHz' : BANDS[b][0] + '–' + BANDS[b][1] + ' Hz';
      c.fillText(lab, L - 8, y + rh / 2);
      for (var f = 0; f < cols; f++) {
        var rgb = cmap((tiles[b][f] + 60) / 60);
        c.fillStyle = 'rgb(' + rgb.map(Math.round).join(',') + ')';
        c.fillRect(L + f * cw, y, Math.ceil(cw) - 1, Math.ceil(rh) - 1);
      }
      c.fillStyle = '#4f5d6e';
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText('0 s', L, H - 6); c.textAlign = 'right'; c.fillText(WM_DUR.toFixed(0) + ' s', W - 4, H - 6);
    c.textAlign = 'center'; c.fillText('time →', (L + W) / 2, H - 6);
  }
  function setupWatermark() {
    var el = function (id) { return document.getElementById(id); };
    if (!el('wm-msg')) return;
    var state = {}, timer = 0, busy = false, again = false;
    function run() {
      if (busy) { again = true; return; }
      busy = true;
      var attackKind = el('wm-attack').value;
      if (attackKind === 'vocoder' || attackKind === 'denoise') el('wm-stats').innerHTML = '<span>Working…</span>';
      setTimeout(function () {
        try { compute(attackKind); } finally {
          busy = false;
          if (again) { again = false; run(); }
        }
      }, 20);
    }
    function compute(attackKind) {
      var db = +el('wm-db').value, host = source(el('wm-src').value, WM_DUR), n = host.length;
      var bits = textToBits(el('wm-msg').value);
      var emb = D.embed(host, bits, { wmDb: db, masking: el('wm-mask').checked, seed: WM_SEED });
      var att = attack(emb.audio, attackKind);
      var det = D.detect(att, bits.length, n, WM_SEED, true);
      state = { host: host, marked: emb.audio, delta: emb.delta.map(function (v) { return v * 10; }), attacked: att };

      // Tiles: per (band, window) watermark-to-host loudness, like TF-Loudness without K-weighting
      var tiles = D.loudnessTiles(host, emb.delta, BANDS, 2048, 1024), flat = [];
      tiles.forEach(function (r) { r.forEach(function (v) { flat.push(v); }); });
      drawTiles(el('wm-tiles'), tiles);
      var mean = flat.reduce(function (a, v) { return a + v; }, 0) / flat.length;
      var mx = Math.max.apply(null, flat), z = 0, smooth = 0;
      flat.forEach(function (v) { z += Math.exp(v - mx); });
      flat.forEach(function (v) { smooth += Math.exp(v - mx) / z * v; });

      // Bits
      var errs = 0, html = '<span class="bit-label">Sent bits vs. decoded bits (number = detector confidence)</span>';
      for (var i = 0; i < bits.length; i++) {
        var ok = det.bits[i] === bits[i];
        if (!ok) errs++;
        html += '<span class="bit ' + (ok ? 'ok' : 'err') + '" title="sent ' + bits[i] + ', decoded ' + det.bits[i] + '">' + det.bits[i] +
          '<small>' + Math.abs(det.confidence[i]).toFixed(1) + '</small></span>';
      }
      el('wm-bits').innerHTML = html;

      var sent = bitsToText(bits), got = bitsToText(det.bits), ber = errs / bits.length;
      var snr = D.snrDb(host, emb.audio), si = D.siSnrDb(host, emb.audio);
      var stats = [
        ['Decoded: “' + got + '”', got === sent ? 'good' : 'bad'],
        ['BER ' + errs + '/16 = ' + (ber * 100).toFixed(1) + '%', errs === 0 ? 'good' : errs <= 2 ? 'warn' : 'bad'],
        ['SNR ' + snr.toFixed(1) + ' dB', snr >= 30 ? 'good' : snr >= 20 ? 'warn' : 'bad'],
        ['SI-SNR ' + si.toFixed(1) + ' dB', ''],
        ['Tile loudness l: mean ' + mean.toFixed(1) + ' dB · softmax-weighted ' + smooth.toFixed(1) + ' dB · max ' + mx.toFixed(1) + ' dB', smooth > -10 ? 'warn' : '']
      ];
      if (det.shift) stats.push(['Detector re-aligned by ' + (-det.shift) + ' samples', '']);
      el('wm-stats').innerHTML = stats.map(function (s) { return '<span class="' + s[1] + '">' + s[0] + '</span>'; }).join('');
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(run, 120); }
    el('wm-db').addEventListener('input', function () { el('wm-db-out').textContent = '−' + Math.abs(+el('wm-db').value) + ' dB'; schedule(); });
    el('wm-msg').addEventListener('input', schedule);
    ['wm-src', 'wm-mask', 'wm-attack'].forEach(function (id) { el(id).addEventListener('change', schedule); });
    document.querySelectorAll('[data-wm]').forEach(function (b) {
      b.addEventListener('click', function () { play(state[b.getAttribute('data-wm')], b); });
    });
    run();
  }

  function init() {
    setupToc();
    setupCopy();
    setupAlias();
    drawMelBank();
    setupLab();
    setupWatermark();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
