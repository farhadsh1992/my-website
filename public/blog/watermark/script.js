/* Hiding messages in images: page interactions and demos. Needs qr.js (window.QR). */
(function () {
  'use strict';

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

  /* ---------------- QR anatomy figure ---------------- */
  function drawAnatomy() {
    var canvas = document.getElementById('anatomy');
    if (!canvas || !window.QR) return;
    var q = QR.encode('farhadshad.com/blog', 'M');
    var s = q.size, qz = 2, px = Math.floor(canvas.width / (s + 2 * qz));
    var off = Math.floor((canvas.width - px * (s + 2 * qz)) / 2);
    var g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    var colors = {
      finder: ['#101b28', '#ffffff'], timing: ['#709ed7', '#dce8f7'], format: ['#8b5cf6', '#ece4fe'],
      align: ['#e08a2e', '#fbe5cc'], data: ['#5b6b7f', '#ffffff']
    };
    for (var y = 0; y < s; y++) {
      for (var x = 0; x < s; x++) {
        var kind;
        if ((x < 8 && y < 8) || (x >= s - 8 && y < 8) || (x < 8 && y >= s - 8)) kind = 'finder';
        else if (x === 6 || y === 6) kind = 'timing';
        else if ((y === 8 && (x <= 8 || x >= s - 8)) || (x === 8 && (y <= 8 || y >= s - 8))) kind = 'format';
        else if (q.isFunction[y][x]) kind = 'align';
        else kind = 'data';
        g.fillStyle = colors[kind][q.modules[y][x] ? 0 : 1];
        g.fillRect(off + (x + qz) * px, off + (y + qz) * px, px, px);
      }
    }
  }

  /* ---------------- U-Net diagram ---------------- */
  function drawUnet() {
    var group = document.getElementById('unet');
    if (!group) return;
    var NS = 'http://www.w3.org/2000/svg';
    var sizes = [256, 128, 64, 32, 16, 8, 4, 2, 1];
    var chans = [3, 64, 128, 256, 512, 512, 512, 512, 512];
    var bars = [];
    sizes.forEach(function (sz, i) { bars.push({ size: sz, ch: chans[i], side: 'enc', level: i }); });
    for (var i = sizes.length - 2; i >= 0; i--) bars.push({ size: sizes[i], ch: i === 0 ? 3 : chans[i], side: i === 0 ? 'out' : 'dec', level: i });
    var x0 = 30, step = (760 - 60) / (bars.length - 1), base = 205;
    function el(name, attrs, text) {
      var e = document.createElementNS(NS, name);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (text) e.textContent = text;
      group.appendChild(e);
      return e;
    }
    var pos = {};
    bars.forEach(function (b, idx) {
      var h = 14 + 16 * Math.log2(b.size + 1);
      var x = x0 + idx * step;
      pos[b.side + b.level] = { x: x, top: base - h };
      var fill = b.side === 'enc' ? '#dce8f7' : (b.side === 'out' ? '#284e7c' : '#709ed7');
      if (b.level === 8) fill = '#101b28';
      el('rect', { x: x - 9, y: base - h, width: 18, height: h, rx: 4, fill: fill, stroke: '#284e7c', 'stroke-width': 1 });
      el('text', { x: x, y: base + 18, class: 'd-small' }, b.size + '²');
    });
    for (var l = 1; l <= 7; l++) {
      var a = pos['enc' + l], b = pos['dec' + l];
      if (!a || !b) continue;
      var lift = 18 + (8 - l) * 9;
      var y = Math.min(a.top, b.top) - lift;
      el('path', { d: 'M' + a.x + ' ' + (a.top - 2) + ' C' + a.x + ' ' + y + ' ' + b.x + ' ' + y + ' ' + b.x + ' ' + (b.top - 2), class: 'd-skip' });
    }
    el('text', { x: 20, y: 245, class: 'd-small', style: 'text-anchor:start' }, 'encoder: Conv-BN-LeakyReLU, stride 2');
    el('text', { x: 740, y: 245, class: 'd-small', style: 'text-anchor:end' }, 'decoder: ConvTranspose + skip concat');
    el('text', { x: pos.enc8.x, y: 245, class: 'd-accent-text' }, '1×1×512');
  }

  /* ---------------- AdaIN demo ---------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6d2b79f5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) {
    var u = 1 - rand(), v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function stats(arr) {
    var m = 0; arr.forEach(function (v) { m += v; }); m /= arr.length;
    var s = 0; arr.forEach(function (v) { s += (v - m) * (v - m); });
    return { mu: m, sd: Math.sqrt(s / arr.length) };
  }
  function setupAdain() {
    var canvas = document.getElementById('adain-canvas');
    if (!canvas) return;
    var rand = mulberry32(7);
    var content = [];
    for (var i = 0; i < 4000; i++) content.push(rand() < 0.7 ? -1 + 0.7 * gauss(rand) : 1.5 + 0.5 * gauss(rand));
    var cs = stats(content);
    var mu = document.getElementById('mu'), sd = document.getElementById('sd');
    var g = canvas.getContext('2d');
    var lo = -7, hi = 10, bins = 102;
    function hist(arr) {
      var h = new Array(bins).fill(0);
      arr.forEach(function (v) { var b = Math.floor((v - lo) / (hi - lo) * bins); if (b >= 0 && b < bins) h[b]++; });
      return h;
    }
    function draw() {
      var ms = parseFloat(mu.value), ss = parseFloat(sd.value);
      document.getElementById('mu-out').textContent = ms.toFixed(1);
      document.getElementById('sd-out').textContent = ss.toFixed(1);
      var out = content.map(function (x) { return ss * (x - cs.mu) / cs.sd + ms; });
      var hc = hist(content), ho = hist(out);
      var W = canvas.width, H = canvas.height, pad = 26;
      var maxv = Math.max(Math.max.apply(null, hc), Math.max.apply(null, ho));
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      var bw = (W - 2 * pad) / bins;
      function bars(h, color) {
        g.fillStyle = color;
        h.forEach(function (v, k) {
          var bh = (H - 2 * pad) * v / maxv;
          g.fillRect(pad + k * bw, H - pad - bh, Math.max(1, bw - 1), bh);
        });
      }
      bars(hc, 'rgba(122,138,157,.55)');
      bars(ho, 'rgba(40,78,124,.7)');
      g.strokeStyle = '#94a3b8'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(pad, H - pad + .5); g.lineTo(W - pad, H - pad + .5); g.stroke();
      g.fillStyle = '#4f5d6e'; g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
      for (var t = lo + 1; t <= hi; t += 2) {
        var x = pad + (t - lo) / (hi - lo) * (W - 2 * pad);
        g.fillText(String(t), x, H - 8);
      }
      var os = stats(out);
      document.getElementById('adain-readout').textContent =
        'Content channel: μ = ' + cs.mu.toFixed(2) + ', σ = ' + cs.sd.toFixed(2) +
        '  →  after AdaIN: μ = ' + os.mu.toFixed(2) + ', σ = ' + os.sd.toFixed(2) + '.';
    }
    mu.addEventListener('input', draw);
    sd.addEventListener('input', draw);
    draw();
  }

  /* ---------------- Hide-a-message demo ---------------- */
  function luma(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }

  var Pictures = {
    sunset: function (g, W) {
      var sky = g.createLinearGradient(0, 0, 0, W * 0.62);
      sky.addColorStop(0, '#1b2a5c'); sky.addColorStop(0.45, '#7b4f9d'); sky.addColorStop(0.75, '#f08a5d'); sky.addColorStop(1, '#ffd29b');
      g.fillStyle = sky; g.fillRect(0, 0, W, W * 0.62);
      var sun = g.createRadialGradient(W * 0.62, W * 0.5, 0, W * 0.62, W * 0.5, W * 0.3);
      sun.addColorStop(0, 'rgba(255,244,214,1)'); sun.addColorStop(0.22, 'rgba(255,214,140,.95)'); sun.addColorStop(1, 'rgba(255,170,110,0)');
      g.fillStyle = sun; g.fillRect(0, 0, W, W * 0.62);
      var layers = [['#5a3d6e', 0.43, 0.06, 1.7], ['#3a2a52', 0.5, 0.05, 2.9], ['#1f1a35', 0.56, 0.045, 4.3]];
      layers.forEach(function (L, li) {
        g.fillStyle = L[0];
        g.beginPath(); g.moveTo(0, W);
        for (var x = 0; x <= W; x += 4) {
          var t = x / W;
          var y = W * (L[1] + L[2] * (Math.sin(t * L[3] * 3.1 + li) + 0.5 * Math.sin(t * L[3] * 7.3 + 2 * li)));
          g.lineTo(x, y);
        }
        g.lineTo(W, W); g.closePath(); g.fill();
      });
      var sea = g.createLinearGradient(0, W * 0.62, 0, W);
      sea.addColorStop(0, '#2b3f6b'); sea.addColorStop(1, '#0d1a33');
      g.fillStyle = sea; g.fillRect(0, W * 0.62, W, W * 0.38);
      for (var k = 0; k < 70; k++) {
        var yy = W * 0.63 + k * W * 0.0052;
        var half = W * (0.03 + 0.12 * (1 - k / 70)) * (0.6 + 0.4 * Math.sin(k * 1.7));
        g.fillStyle = 'rgba(255,205,140,' + (0.55 * (1 - k / 75)).toFixed(3) + ')';
        g.fillRect(W * 0.62 - half, yy, half * 2, W * 0.0026);
      }
    },
    waves: function (g, W) {
      var img = g.createImageData(W, W), d = img.data;
      for (var y = 0; y < W; y++) {
        for (var x = 0; x < W; x++) {
          var u = x / W, v = y / W;
          var h = 200 + 120 * Math.sin(u * 6 + Math.sin(v * 5) * 1.8) + 40 * Math.cos(v * 9);
          var l = 0.52 + 0.26 * Math.sin(u * 11 + v * 7 + Math.sin(u * 4) * 2);
          var s = 0.65;
          var c = (1 - Math.abs(2 * l - 1)) * s, hp = ((h % 360) + 360) % 360 / 60, xx = c * (1 - Math.abs(hp % 2 - 1));
          var r = 0, gg = 0, b = 0;
          if (hp < 1) { r = c; gg = xx; } else if (hp < 2) { r = xx; gg = c; } else if (hp < 3) { gg = c; b = xx; }
          else if (hp < 4) { gg = xx; b = c; } else if (hp < 5) { r = xx; b = c; } else { r = c; b = xx; }
          var m = l - c / 2, i = (y * W + x) * 4;
          d[i] = (r + m) * 255; d[i + 1] = (gg + m) * 255; d[i + 2] = (b + m) * 255; d[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    },
    mosaic: function (g, W) {
      var rand = mulberry32(42), seeds = [];
      var palette = [[16, 27, 40], [40, 78, 124], [112, 158, 215], [164, 200, 243], [224, 138, 46], [255, 202, 137], [238, 243, 248], [91, 107, 127], [139, 92, 246], [23, 96, 58]];
      for (var i = 0; i < 46; i++) seeds.push([rand() * W, rand() * W, palette[Math.floor(rand() * palette.length)]]);
      var img = g.createImageData(W, W), d = img.data;
      for (var y = 0; y < W; y++) {
        for (var x = 0; x < W; x++) {
          var best = 0, bd = Infinity, second = Infinity;
          for (var k = 0; k < seeds.length; k++) {
            var dx = x - seeds[k][0], dy = y - seeds[k][1], dd = dx * dx + dy * dy;
            if (dd < bd) { second = bd; bd = dd; best = k; } else if (dd < second) second = dd;
          }
          var edge = Math.sqrt(second) - Math.sqrt(bd) < 3 ? 0.6 : 1;
          var c = seeds[best][2], j = (y * W + x) * 4;
          d[j] = c[0] * edge; d[j + 1] = c[1] * edge; d[j + 2] = c[2] * edge; d[j + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    }
  };

  function setupQrDemo() {
    var canvas = document.getElementById('qr-canvas');
    if (!canvas || !window.QR) return;
    var ui = {
      msg: document.getElementById('msg'), ecl: document.getElementById('ecl'), pic: document.getElementById('pic'),
      upload: document.getElementById('upload'), spot: document.getElementById('spot'), contrast: document.getElementById('contrast'),
      view: document.getElementById('view'), repair: document.getElementById('repair'), scan: document.getElementById('scan'),
      download: document.getElementById('download'), stats: document.getElementById('qr-stats'), scanOut: document.getElementById('qr-scan')
    };
    var QZ = 4, TARGET = 600;
    var st = { qr: null, a: 0, W: 0, boost: null, picture: null, uploaded: null, out: null, read: null, lastPic: '' };

    function buildPicture() {
      var off = document.createElement('canvas');
      off.width = off.height = st.W;
      var g = off.getContext('2d');
      if (ui.pic.value === 'upload' && st.uploaded) {
        var im = st.uploaded, s = Math.min(im.width, im.height);
        g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, st.W, st.W);
      } else {
        (Pictures[ui.pic.value] || Pictures.sunset)(g, st.W);
      }
      st.picture = g.getImageData(0, 0, st.W, st.W);
    }

    function rebuild() {
      ui.scanOut.textContent = '';
      try {
        st.qr = QR.encode(ui.msg.value || ' ', ui.ecl.value);
      } catch (e) {
        ui.stats.innerHTML = '<span class="bad">' + e.message + '</span>';
        return false;
      }
      var a = Math.floor(TARGET / (st.qr.size + 2 * QZ));
      var W = a * (st.qr.size + 2 * QZ);
      var picKey = ui.pic.value + ':' + W + ':' + (st.uploaded ? st.uploaded.src.length : 0);
      st.a = a;
      st.W = W;
      canvas.width = canvas.height = W;
      if (picKey !== st.lastPic) { buildPicture(); st.lastPic = picKey; }
      st.boost = new Float32Array(st.qr.size * st.qr.size);
      return true;
    }

    // Colour-preserving push of a pixel towards a target luminance (0-255).
    function towardsDark(d, i, target, w) {
      var L = luma(d[i], d[i + 1], d[i + 2]);
      if (L <= target) return;
      var k = 1 - w + w * (target / L);
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
    }
    function towardsLight(d, i, target, w) {
      var L = luma(d[i], d[i + 1], d[i + 2]);
      if (L >= target) return;
      var k = 1 - w + w * ((255 - target) / (255 - L));
      d[i] = 255 - (255 - d[i]) * k; d[i + 1] = 255 - (255 - d[i + 1]) * k; d[i + 2] = 255 - (255 - d[i + 2]) * k;
    }

    function renderPicture() {
      var q = st.qr, a = st.a, W = st.W, s = q.size;
      var out = new ImageData(new Uint8ClampedArray(st.picture.data), W, W);
      var d = out.data;
      var spot = parseFloat(ui.spot.value), contrast = parseFloat(ui.contrast.value);
      var lo = QZ * a, hi = (QZ + s) * a, x, y, i;
      // Quiet zone: a washed-out version of the picture so finders stay detectable.
      for (y = 0; y < W; y++) {
        for (x = 0; x < W; x++) {
          if (x >= lo && x < hi && y >= lo && y < hi) continue;
          towardsLight(d, (y * W + x) * 4, 238, 1);
        }
      }
      var c0 = (a - 1) / 2;
      for (var my = 0; my < s; my++) {
        for (var mx = 0; mx < s; mx++) {
          var dark = q.modules[my][mx], fn = q.isFunction[my][mx];
          var b = st.boost[my * s + mx];
          var cK = Math.min(1, contrast + 0.4 * b);
          var r = fn ? a : Math.min(a * 0.5, spot * a * (1 + 0.5 * b));
          var tDark = fn ? 22 : 255 * (0.5 - 0.47 * cK);
          var tLight = fn ? 240 : 255 * (0.5 + 0.47 * cK);
          var ox = (QZ + mx) * a, oy = (QZ + my) * a;
          for (var py = 0; py < a; py++) {
            for (var px = 0; px < a; px++) {
              var w;
              if (fn) w = 1;
              else {
                var dist = Math.sqrt((px - c0) * (px - c0) + (py - c0) * (py - c0));
                w = Math.max(0, Math.min(1, r - dist + 0.5));
                if (w <= 0) continue;
              }
              i = ((oy + py) * W + ox + px) * 4;
              if (dark) towardsDark(d, i, tDark, w); else towardsLight(d, i, tLight, w);
            }
          }
        }
      }
      st.out = out;
    }

    // Virtual reader: Gaussian sample per module (SS layer) vs local 3a x 3a mean threshold (ART-UP).
    function virtualRead() {
      var q = st.qr, a = st.a, W = st.W, s = q.size, d = st.out.data;
      var Y = new Float32Array(W * W);
      for (var p = 0, i = 0; p < W * W; p++, i += 4) Y[p] = luma(d[i], d[i + 1], d[i + 2]);
      // Integral image for fast window means.
      var I = new Float64Array((W + 1) * (W + 1));
      for (var y = 0; y < W; y++) {
        var row = 0;
        for (var x = 0; x < W; x++) { row += Y[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; }
      }
      function rectMean(x0, y0, x1, y1) {
        x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(W, y1);
        var sum = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
        return sum / ((x1 - x0) * (y1 - y0));
      }
      var sigma = Math.max(0.8, (a - 1) / 6), c0 = (a - 1) / 2;
      var G = new Float32Array(a * a), gs = 0;
      for (var gy = 0; gy < a; gy++) for (var gx = 0; gx < a; gx++) {
        var v = Math.exp(-((gx - c0) * (gx - c0) + (gy - c0) * (gy - c0)) / (2 * sigma * sigma));
        G[gy * a + gx] = v; gs += v;
      }
      var res = { bits: [], errors: 0, fragile: 0, dataModules: 0, status: new Uint8Array(s * s) };
      for (var my = 0; my < s; my++) {
        res.bits.push([]);
        for (var mx = 0; mx < s; mx++) {
          var ox = (QZ + mx) * a, oy = (QZ + my) * a, F = 0;
          for (var py = 0; py < a; py++) for (var px = 0; px < a; px++) F += G[py * a + px] * Y[(oy + py) * W + ox + px];
          F /= gs;
          var t = rectMean(ox - a, oy - a, ox + 2 * a, oy + 2 * a);
          var readDark = F < t;
          res.bits[my].push(readDark);
          if (q.isFunction[my][mx]) continue;
          res.dataModules++;
          if (readDark !== q.modules[my][mx]) { res.errors++; res.status[my * s + mx] = 2; }
          else if (Math.abs(F - t) < 14) { res.fragile++; res.status[my * s + mx] = 1; }
        }
      }
      st.read = res;
      return res;
    }

    function paint() {
      var g = canvas.getContext('2d'), q = st.qr, a = st.a, s = q.size, view = ui.view.value;
      if (view === 'plain' || view === 'scanner') {
        g.fillStyle = '#fff'; g.fillRect(0, 0, st.W, st.W);
        for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
          var dark = view === 'plain' ? q.modules[y][x] : st.read.bits[y][x];
          if (dark) { g.fillStyle = '#000'; g.fillRect((QZ + x) * a, (QZ + y) * a, a, a); }
        }
      } else {
        g.putImageData(st.out, 0, 0);
      }
      if (view === 'errors' || view === 'scanner') {
        g.lineWidth = Math.max(2, a / 6);
        for (var my = 0; my < s; my++) for (var mx = 0; mx < s; mx++) {
          var stt = st.read.status[my * s + mx];
          if (!stt || (view === 'scanner' && stt === 1)) continue;
          g.strokeStyle = stt === 2 ? '#e11d48' : '#f59e0b';
          g.strokeRect((QZ + mx) * a + 1, (QZ + my) * a + 1, a - 2, a - 2);
        }
      }
    }

    function showStats() {
      var r = st.read, q = st.qr;
      var pct = (100 * (r.errors + r.fragile) / r.dataModules).toFixed(1);
      var verdict = r.errors === 0 && r.fragile === 0 ? '<span class="good">Reader: all modules read correctly</span>'
        : r.errors === 0 ? '<span class="warn">Reader: correct, but ' + r.fragile + ' fragile</span>'
        : '<span class="bad">Reader: ' + r.errors + ' wrong, ' + r.fragile + ' fragile (' + pct + '%)</span>';
      ui.stats.innerHTML = '<span>Version ' + q.version + ' · ' + q.size + '×' + q.size + '</span><span>Level ' + q.level +
        '</span><span>Mask ' + q.mask + '</span><span>' + r.dataModules + ' data modules</span>' + verdict;
    }

    function update(full) {
      if (full && !rebuild()) return;
      if (!full && st.qr) st.boost.fill(0);
      renderPicture();
      virtualRead();
      paint();
      showStats();
    }

    var repairing = false;
    function repair() {
      if (repairing || !st.qr) return;
      repairing = true;
      ui.repair.disabled = true;
      var startProblems = st.read.errors + st.read.fragile, round = 0;
      function step() {
        var r = st.read, s = st.qr.size;
        if ((r.errors === 0 && r.fragile === 0) || round >= 14) {
          repairing = false;
          ui.repair.disabled = false;
          ui.scanOut.textContent = round === 0 ? 'Nothing to repair: every module already reads correctly.'
            : 'Repair: ' + startProblems + ' → ' + (r.errors + r.fragile) + ' problem modules in ' + round + ' round' + (round === 1 ? '' : 's') + '. Only those modules were changed.';
          return;
        }
        for (var k = 0; k < s * s; k++) if (r.status[k]) st.boost[k] = Math.min(2, st.boost[k] + 0.3);
        round++;
        renderPicture();
        virtualRead();
        paint();
        showStats();
        setTimeout(step, 110);
      }
      step();
    }

    function pictureCanvas() {
      var c = document.createElement('canvas');
      c.width = c.height = st.W;
      c.getContext('2d').putImageData(st.out, 0, 0);
      return c;
    }

    function scan() {
      if (!st.qr) return;
      if (!('BarcodeDetector' in window)) {
        ui.scanOut.textContent = 'This browser has no built-in QR reader (Chrome and Edge do). Download the PNG or point your phone camera at the screen.';
        return;
      }
      ui.scanOut.textContent = 'Scanning…';
      var det;
      try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { ui.scanOut.textContent = 'The QR reader is not available here.'; return; }
      det.detect(pictureCanvas()).then(function (codes) {
        if (codes.length && codes[0].rawValue === (ui.msg.value || ' ')) {
          ui.scanOut.innerHTML = '✓ The browser decoded: <strong></strong>';
          ui.scanOut.querySelector('strong').textContent = '“' + codes[0].rawValue + '”';
        } else if (codes.length) {
          ui.scanOut.textContent = 'The browser read something different: “' + codes[0].rawValue + '”.';
        } else {
          ui.scanOut.textContent = '✗ The browser could not find a readable code. Try Repair, a bigger spot or more contrast.';
        }
      }, function () { ui.scanOut.textContent = 'The QR reader failed on this image.'; });
    }

    function download() {
      if (!st.qr) return;
      var a = document.createElement('a');
      a.download = 'hidden-message-qr.png';
      a.href = pictureCanvas().toDataURL('image/png');
      a.click();
    }

    ui.msg.addEventListener('input', function () { update(true); });
    ui.ecl.addEventListener('change', function () { update(true); });
    ui.spot.addEventListener('input', function () { document.getElementById('spot-out').textContent = (+ui.spot.value).toFixed(2); update(false); });
    ui.contrast.addEventListener('input', function () { document.getElementById('contrast-out').textContent = (+ui.contrast.value).toFixed(2); update(false); });
    ui.view.addEventListener('change', function () { if (st.qr) paint(); });
    ui.pic.addEventListener('change', function () {
      if (ui.pic.value === 'upload') { ui.upload.click(); return; }
      st.lastPic = '';
      update(true);
    });
    ui.upload.addEventListener('change', function () {
      var f = ui.upload.files && ui.upload.files[0];
      if (!f) return;
      var img = new Image();
      img.onload = function () { st.uploaded = img; st.lastPic = ''; update(true); };
      img.src = URL.createObjectURL(f);
    });
    ui.repair.addEventListener('click', repair);
    ui.scan.addEventListener('click', scan);
    ui.download.addEventListener('click', download);
    update(true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupToc();
    setupCopy();
    drawAnatomy();
    drawUnet();
    setupAdain();
    setupQrDemo();
  });
})();
