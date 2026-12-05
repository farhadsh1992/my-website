/*
 * Small DSP toolkit for the "Deep learning for audio" blog post.
 * FFT, STFT / ISTFT, Mel filter bank, test-signal synthesis, effects and a
 * classical spread-spectrum watermark. Everything runs in the browser.
 * Exposes window.DSP.
 */
(function () {
  'use strict';
  var SR = 16000;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }

  /* ---------------- FFT (in-place, radix-2) ---------------- */
  function fft(re, im) {
    var n = re.length, i, j, k, len;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var a = i + k, b = a + len / 2;
          var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
          var ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
  }
  function hann(n) {
    var w = new Float32Array(n);
    for (var i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); // periodic Hann (COLA at 50%)
    return w;
  }

  /* STFT -> { mag: Float32Array[frames][bins], frames, bins, re, im } */
  function stft(x, nfft, hop, keepComplex) {
    var win = hann(nfft), frames = Math.max(1, Math.floor((x.length - nfft) / hop) + 1), bins = nfft / 2 + 1;
    var mag = [], cre = [], cim = [];
    var re = new Float64Array(nfft), im = new Float64Array(nfft);
    for (var f = 0; f < frames; f++) {
      var off = f * hop;
      for (var i = 0; i < nfft; i++) { re[i] = (x[off + i] || 0) * win[i]; im[i] = 0; }
      fft(re, im);
      var m = new Float32Array(bins);
      for (var k = 0; k < bins; k++) m[k] = Math.hypot(re[k], im[k]);
      mag.push(m);
      if (keepComplex) { cre.push(Float64Array.from(re)); cim.push(Float64Array.from(im)); }
    }
    return { mag: mag, frames: frames, bins: bins, re: cre, im: cim, nfft: nfft, hop: hop };
  }
  /* Overlap-add inverse of a complex STFT made with stft(x, nfft, nfft/2, true). */
  function istft(S, length) {
    var nfft = S.nfft, hop = S.hop, out = new Float32Array(length), win = hann(nfft), norm = new Float32Array(length);
    for (var f = 0; f < S.frames; f++) {
      var re = Float64Array.from(S.re[f]), im = Float64Array.from(S.im[f]);
      for (var i = 0; i < nfft; i++) im[i] = -im[i];
      fft(re, im);
      var off = f * hop;
      for (i = 0; i < nfft && off + i < length; i++) {
        out[off + i] += re[i] / nfft;
        norm[off + i] += win[i];
      }
    }
    for (i = 0; i < length; i++) if (norm[i] > 1e-3) out[i] /= norm[i];
    return out;
  }

  /* ---------------- Mel scale ---------------- */
  function hzToMel(f) { return 2595 * Math.log10(1 + f / 700); }
  function melToHz(m) { return 700 * (Math.pow(10, m / 2595) - 1); }
  function melFilterBank(nMels, nfft, sr, fmin, fmax) {
    var bins = nfft / 2 + 1, lo = hzToMel(fmin || 0), hi = hzToMel(fmax || sr / 2), pts = [];
    for (var i = 0; i < nMels + 2; i++) pts.push(melToHz(lo + (hi - lo) * i / (nMels + 1)));
    var bank = [];
    for (var m = 0; m < nMels; m++) {
      var w = new Float32Array(bins), l = pts[m], c = pts[m + 1], r = pts[m + 2];
      for (var k = 0; k < bins; k++) {
        var f = k * sr / nfft;
        if (f > l && f < r) w[k] = f <= c ? (f - l) / (c - l) : (r - f) / (r - c);
      }
      bank.push(w);
    }
    return { bank: bank, centers: pts.slice(1, -1) };
  }

  /* ---------------- Test signals (16 kHz) ---------------- */
  var Signals = {
    chirp: function (dur) {
      var n = Math.floor(dur * SR), x = new Float32Array(n), f0 = 150, f1 = 7000, ph = 0;
      for (var i = 0; i < n; i++) {
        var t = i / n, f = f0 * Math.pow(f1 / f0, t);
        ph += 2 * Math.PI * f / SR;
        x[i] = 0.5 * Math.sin(ph) * Math.min(1, i / 400, (n - i) / 400);
      }
      return x;
    },
    chord: function (dur) {
      var n = Math.floor(dur * SR), x = new Float32Array(n), notes = [[220, 0], [277.18, 0], [329.63, 0], [440, 0.9], [369.99, 0.9], [293.66, 0.9]];
      for (var i = 0; i < n; i++) {
        var t = i / SR, v = 0;
        notes.forEach(function (nt) {
          var start = nt[1] * dur / 1.8, age = t - start;
          if (age < 0) return;
          var env = Math.exp(-age * 1.6) * Math.min(1, age * 80);
          for (var h = 1; h <= 6; h++) v += env * Math.sin(2 * Math.PI * nt[0] * h * t) / (h * h * 0.8 + 0.2);
        });
        x[i] = 0.12 * v;
      }
      return x;
    },
    voice: function (dur) {
      // Synthetic vowel: glottal pulse train through three formant resonators, with pauses.
      var n = Math.floor(dur * SR), src = new Float32Array(n), x = new Float32Array(n), ph = 0;
      var vowels = [[730, 1090, 2440], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]];
      for (var i = 0; i < n; i++) {
        var t = i / SR, seg = Math.floor(t / (dur / 4)), local = (t % (dur / 4)) / (dur / 4);
        var f0 = 125 + 18 * Math.sin(2 * Math.PI * 5 * t) + 25 * Math.sin(Math.PI * local);
        ph += f0 / SR;
        var on = local > 0.08 && local < 0.82 ? 1 : 0;
        src[i] = on * (ph % 1 < 0.08 ? 1 : 0) * Math.min(1, (local - 0.08) * 40, (0.82 - local) * 40);
      }
      var y1 = 0, y2 = 0, out = new Float32Array(n);
      for (var f = 0; f < 3; f++) {
        y1 = 0; y2 = 0;
        for (i = 0; i < n; i++) {
          var tt = i / SR, sg = Math.min(3, Math.floor(tt / (dur / 4)));
          var fc = vowels[sg][f], bw = 80 + 40 * f, rr = Math.exp(-Math.PI * bw / SR);
          var a1 = 2 * rr * Math.cos(2 * Math.PI * fc / SR), a2 = -rr * rr;
          var y = src[i] + a1 * y1 + a2 * y2;
          y2 = y1; y1 = y;
          out[i] += y * [1, 0.6, 0.25][f];
        }
      }
      var peak = 0;
      for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
      for (i = 0; i < n; i++) x[i] = 0.55 * out[i] / (peak || 1);
      return x;
    },
    drums: function (dur) {
      var n = Math.floor(dur * SR), x = new Float32Array(n), r = rng(3), beat = 0.25;
      for (var i = 0; i < n; i++) {
        var t = i / SR, step = Math.floor(t / beat), age = t - step * beat, v = 0;
        if (step % 4 === 0 || step % 8 === 6) v += 0.9 * Math.sin(2 * Math.PI * (50 + 120 * Math.exp(-age * 30)) * age) * Math.exp(-age * 9);
        if (step % 4 === 2) v += 0.5 * gauss(r) * Math.exp(-age * 22) + 0.3 * Math.sin(2 * Math.PI * 190 * age) * Math.exp(-age * 18);
        v += 0.12 * (r() * 2 - 1) * Math.exp(-((t * 8) % 1) * 60);
        x[i] = 0.6 * v;
      }
      // light high-pass on the hats so the bass stays clean
      return x;
    },
    music: function (dur) {
      var a = Signals.chord(dur), b = Signals.drums(dur), n = a.length, x = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var t = i / SR, gap = (t > dur * 0.46 && t < dur * 0.56) ? 0.06 : 1; // a quiet gap
        x[i] = gap * (0.9 * a[i] + 0.55 * b[i]);
      }
      return x;
    }
  };

  /* ---------------- Effects / augmentations ---------------- */
  function rms(x) { var s = 0; for (var i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / x.length); }
  function addNoise(x, snrDb, pink, seed) {
    var r = rng(seed || 11), n = x.length, noise = new Float32Array(n), i;
    if (!pink) for (i = 0; i < n; i++) noise[i] = gauss(r);
    else {
      // Paul Kellet's economy pink filter
      var b0 = 0, b1 = 0, b2 = 0;
      for (i = 0; i < n; i++) {
        var w = gauss(r);
        b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        noise[i] = b0 + b1 + b2 + w * 0.1848;
      }
    }
    var k = rms(x) / (rms(noise) || 1) / Math.pow(10, snrDb / 20), y = new Float32Array(n);
    for (i = 0; i < n; i++) y[i] = x[i] + k * noise[i];
    return y;
  }
  function resampleSpeed(x, factor) { // play faster/slower: changes duration AND pitch
    var n = Math.floor(x.length / factor), y = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var p = i * factor, j = Math.floor(p), f = p - j;
      y[i] = (x[j] || 0) * (1 - f) + (x[j + 1] || 0) * f;
    }
    return y;
  }
  function biquadLowpass(x, fc, q) {
    var w0 = 2 * Math.PI * fc / SR, al = Math.sin(w0) / (2 * (q || Math.SQRT1_2)), c = Math.cos(w0);
    var b0 = (1 - c) / 2, b1 = 1 - c, b2 = (1 - c) / 2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    var y = new Float32Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) {
      var v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  function quantize(x, bits) {
    var levels = Math.pow(2, bits - 1), y = new Float32Array(x.length);
    for (var i = 0; i < x.length; i++) y[i] = Math.max(-1, Math.min(1, Math.round(x[i] * levels) / levels));
    return y;
  }
  function downsampleNoFilter(x, newSr) { // sample-and-hold without an anti-aliasing filter
    var step = SR / newSr, y = new Float32Array(x.length);
    for (var i = 0; i < x.length; i++) y[i] = x[Math.floor(Math.floor(i / step) * step)];
    return y;
  }
  function timeMask(x, start, len) {
    var y = Float32Array.from(x);
    for (var i = start; i < Math.min(x.length, start + len); i++) y[i] = 0;
    return y;
  }
  /* A crude spectral-gating "denoiser": keep only time-frequency cells well above the noise floor. */
  function spectralGate(x, strengthDb) {
    var S = stft(x, 512, 256, true), floor = [], k, f;
    for (k = 0; k < S.bins; k++) {
      var vals = [];
      for (f = 0; f < S.frames; f++) vals.push(S.mag[f][k]);
      vals.sort(function (a, b) { return a - b; });
      floor.push(vals[Math.floor(vals.length * 0.2)]);
    }
    var thr = Math.pow(10, strengthDb / 20);
    for (f = 0; f < S.frames; f++) {
      for (k = 0; k < S.bins; k++) {
        var m = S.mag[f][k], g = m > floor[k] * thr ? 1 : 0.02;
        S.re[f][k] *= g; S.im[f][k] *= g;
        if (k > 0 && k < S.bins - 1) { S.re[f][512 - k] *= g; S.im[f][512 - k] *= g; }
      }
    }
    return istft(S, x.length);
  }

  /* "Vocoder" attack: keep only a mel spectrogram, then re-synthesise audio with Griffin-Lim.
     This mimics the neural-vocoder transformations in the watermark-removal study: the sound
     stays similar, but every low-level detail of the original waveform is regenerated. */
  function melVocoder(x, nMels, iters) {
    var nfft = 512, hop = 128, S = stft(x, nfft, hop, true), fb = melFilterBank(nMels, nfft, SR, 0, SR / 2).bank;
    var target = [], f, k, m;
    for (f = 0; f < S.frames; f++) {
      var mel = new Float32Array(nMels);
      for (m = 0; m < nMels; m++) { var s = 0; for (k = 0; k < S.bins; k++) s += fb[m][k] * S.mag[f][k]; mel[m] = s; }
      var lin = new Float32Array(S.bins);
      for (k = 0; k < S.bins; k++) {
        var num = 0, den = 1e-9;
        for (m = 0; m < nMels; m++) { num += fb[m][k] * mel[m]; den += fb[m][k]; }
        lin[k] = num / den;
      }
      target.push(lin);
    }
    var r = rng(99);
    for (f = 0; f < S.frames; f++) {
      for (k = 0; k < S.bins; k++) {
        var ph = 2 * Math.PI * r();
        S.re[f][k] = target[f][k] * Math.cos(ph); S.im[f][k] = target[f][k] * Math.sin(ph);
        if (k > 0 && k < S.bins - 1) { S.re[f][nfft - k] = S.re[f][k]; S.im[f][nfft - k] = -S.im[f][k]; }
      }
    }
    var y = istft(S, x.length);
    for (var it = 0; it < iters; it++) {
      var T = stft(y, nfft, hop, true);
      for (f = 0; f < T.frames; f++) {
        for (k = 0; k < T.bins; k++) {
          var g = target[f][k] / (T.mag[f][k] || 1e-9);
          T.re[f][k] *= g; T.im[f][k] *= g;
          if (k > 0 && k < T.bins - 1) { T.re[f][nfft - k] = T.re[f][k]; T.im[f][nfft - k] = -T.im[f][k]; }
        }
      }
      y = istft(T, x.length);
    }
    return y;
  }

  /* ---------------- Spread-spectrum watermark ---------------- */
  // Each of K bits gets its own segment; inside it, a pseudo-random +-1 chip sequence is
  // multiplied by the bit sign. The detector correlates the (high-pass filtered) audio with the
  // same chips, so it needs the secret seed but not the original audio.
  function diff(x) { var y = new Float32Array(x.length); for (var i = 1; i < x.length; i++) y[i] = x[i] - x[i - 1]; return y; }
  function chips(n, seed) { var r = rng(seed), c = new Float32Array(n); for (var i = 0; i < n; i++) c[i] = r() < 0.5 ? -1 : 1; return c; }
  function envelope(x, win) {
    var n = x.length, e = new Float32Array(n), acc = 0, h = Math.floor(win / 2), sq = new Float64Array(n + 1);
    for (var i = 0; i < n; i++) sq[i + 1] = sq[i] + x[i] * x[i];
    for (i = 0; i < n; i++) {
      var a = Math.max(0, i - h), b = Math.min(n, i + h);
      e[i] = Math.sqrt((sq[b] - sq[a]) / (b - a));
    }
    return e;
  }
  function embed(host, bits, opts) {
    var n = host.length, K = bits.length, seg = Math.floor(n / K), pn = chips(n, opts.seed || 2024);
    var shape = new Float32Array(n).fill(1);
    if (opts.masking) {
      var e = envelope(host, 800), mean = 0;
      for (var i = 0; i < n; i++) mean += e[i];
      mean /= n;
      for (i = 0; i < n; i++) shape[i] = Math.pow(e[i] / (mean || 1), 1.2);
    }
    var delta = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var k = Math.min(K - 1, Math.floor(i / seg));
      delta[i] = (bits[k] ? 1 : -1) * pn[i] * shape[i];
    }
    var target = rms(host) * Math.pow(10, opts.wmDb / 20), g = target / (rms(delta) || 1);
    var out = new Float32Array(n);
    for (i = 0; i < n; i++) { delta[i] *= g; out[i] = host[i] + delta[i]; }
    return { audio: out, delta: delta };
  }
  function detect(audio, K, n, seed, search) {
    var pn = chips(n, seed || 2024), dp = diff(pn), da = diff(audio), seg = Math.floor(n / K);
    var bestShift = 0, bestScore = -1, shifts = search ? 600 : 0;
    function corrAt(shift) {
      var c = new Float64Array(K);
      for (var i = 1; i < n; i++) {
        var j = i + shift;
        if (j < 1 || j >= da.length) continue;
        c[Math.min(K - 1, Math.floor(i / seg))] += da[j] * dp[i];
      }
      return c;
    }
    for (var s = -shifts; s <= shifts; s += 4) {
      var c = corrAt(s), sc = 0;
      for (var k = 0; k < K; k++) sc += Math.abs(c[k]);
      if (sc > bestScore) { bestScore = sc; bestShift = s; }
    }
    var cBest = corrAt(bestShift), out = [], conf = [];
    var scale = 0;
    for (k = 0; k < K; k++) scale += Math.abs(cBest[k]);
    scale /= K;
    for (k = 0; k < K; k++) { out.push(cBest[k] > 0 ? 1 : 0); conf.push(cBest[k] / (scale || 1)); }
    return { bits: out, confidence: conf, shift: bestShift };
  }

  /* ---------------- Quality metrics ---------------- */
  function snrDb(ref, test) {
    var s = 0, e = 0, n = Math.min(ref.length, test.length);
    for (var i = 0; i < n; i++) { s += ref[i] * ref[i]; e += (ref[i] - test[i]) * (ref[i] - test[i]); }
    return 10 * Math.log10(s / (e || 1e-12));
  }
  function siSnrDb(ref, test) {
    var n = Math.min(ref.length, test.length), dot = 0, rr = 0, i;
    for (i = 0; i < n; i++) { dot += ref[i] * test[i]; rr += ref[i] * ref[i]; }
    var a = dot / (rr || 1e-12), num = 0, den = 0;
    for (i = 0; i < n; i++) { var t = a * ref[i]; num += t * t; den += (t - test[i]) * (t - test[i]); }
    return 10 * Math.log10(num / (den || 1e-12));
  }
  /* Per-tile watermark-to-host loudness difference (simplified TF-Loudness: no K-weighting). */
  function loudnessTiles(host, delta, bandsHz, win, hop) {
    var Sh = stft(host, win, hop), Sd = stft(delta, win, hop), tiles = [], total = 0, f, k;
    // Hearing-threshold stand-in: a tile quieter than 50 dB below the clip's average tile counts as silence.
    for (f = 0; f < Sh.frames; f++) for (k = 0; k < Sh.bins; k++) total += Sh.mag[f][k] * Sh.mag[f][k];
    var floor = total / Sh.frames / bandsHz.length * 1e-5;
    for (var b = 0; b < bandsHz.length; b++) {
      var lo = Math.floor(bandsHz[b][0] * win / SR), hi = Math.min(Sh.bins - 1, Math.ceil(bandsHz[b][1] * win / SR));
      var row = [];
      for (f = 0; f < Sh.frames; f++) {
        var eh = floor + 1e-12, ed = 1e-12;
        for (k = lo; k <= hi; k++) { eh += Sh.mag[f][k] * Sh.mag[f][k]; ed += Sd.mag[f][k] * Sd.mag[f][k]; }
        row.push(10 * Math.log10(ed / eh));
      }
      tiles.push(row);
    }
    return tiles;
  }

  window.DSP = {
    SR: SR, rng: rng, fft: fft, stft: stft, istft: istft, hzToMel: hzToMel, melToHz: melToHz, melFilterBank: melFilterBank,
    Signals: Signals, rms: rms, addNoise: addNoise, resampleSpeed: resampleSpeed, biquadLowpass: biquadLowpass,
    quantize: quantize, downsampleNoFilter: downsampleNoFilter, timeMask: timeMask, spectralGate: spectralGate, melVocoder: melVocoder,
    embed: embed, detect: detect, snrDb: snrDb, siSnrDb: siSnrDb, loudnessTiles: loudnessTiles
  };
})();
