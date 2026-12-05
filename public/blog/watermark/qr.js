/*
 * Minimal QR code encoder (byte mode, versions 1-6, all four error-correction levels).
 * Written for the "Hiding messages in images" blog post. It follows ISO/IEC 18004:
 * data codewords -> Reed-Solomon ECC -> interleaving -> zig-zag placement -> masking.
 * Exposes window.QR.encode(text, level) -> { size, version, level, mask, modules, isFunction }.
 */
(function () {
  'use strict';

  // [ecc codewords per block, blocks in group 1, data cw per block g1, blocks in group 2, data cw per block g2]
  var TABLE = {
    L: [null, [7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0], [20, 1, 80, 0, 0], [26, 1, 108, 0, 0], [18, 2, 68, 0, 0]],
    M: [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0]],
    Q: [null, [13, 1, 13, 0, 0], [22, 1, 22, 0, 0], [18, 2, 17, 0, 0], [26, 2, 24, 0, 0], [18, 2, 15, 2, 16], [24, 4, 19, 0, 0]],
    H: [null, [17, 1, 9, 0, 0], [28, 1, 16, 0, 0], [22, 2, 13, 0, 0], [16, 4, 9, 0, 0], [22, 2, 11, 2, 12], [28, 4, 15, 0, 0]]
  };
  var FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];
  var MAX_VERSION = 6;

  function dataCapacity(version, level) {
    var t = TABLE[level][version];
    return t[1] * t[2] + t[3] * t[4];
  }

  /* ---------- Reed-Solomon over GF(256), primitive polynomial 0x11D ---------- */
  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
  }
  function rsDivisor(degree) {
    var result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    var result = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, i) { result[i] ^= gfMul(coef, factor); });
    });
    return result;
  }

  /* ---------- Data codewords ---------- */
  function utf8Bytes(text) {
    return Array.from(new TextEncoder().encode(text));
  }
  function buildCodewords(bytes, version, level) {
    var cap = dataCapacity(version, level);
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(0x4, 4);            // byte mode
    push(bytes.length, 8);   // character count (8 bits for versions 1-9)
    bytes.forEach(function (b) { push(b, 8); });
    var capBits = cap * 8;
    push(0, Math.min(4, capBits - bits.length)); // terminator
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      cw.push(v);
    }
    for (var pad = 0xec; cw.length < cap; pad ^= 0xec ^ 0x11) cw.push(pad);
    return cw;
  }
  function addEccAndInterleave(data, version, level) {
    var t = TABLE[level][version];
    var eccLen = t[0];
    var div = rsDivisor(eccLen);
    var blocks = [];
    var k = 0;
    var groups = [[t[1], t[2]], [t[3], t[4]]];
    groups.forEach(function (g) {
      for (var b = 0; b < g[0]; b++) {
        var d = data.slice(k, k + g[1]);
        k += g[1];
        blocks.push({ data: d, ecc: rsRemainder(d, div) });
      }
    });
    var out = [];
    var maxData = Math.max.apply(null, blocks.map(function (b) { return b.data.length; }));
    for (var i = 0; i < maxData; i++) {
      blocks.forEach(function (b) { if (i < b.data.length) out.push(b.data[i]); });
    }
    for (var e = 0; e < eccLen; e++) {
      blocks.forEach(function (b) { out.push(b.ecc[e]); });
    }
    return out;
  }

  /* ---------- Matrix construction ---------- */
  function Matrix(version) {
    this.size = version * 4 + 17;
    this.modules = [];
    this.isFunction = [];
    for (var y = 0; y < this.size; y++) {
      this.modules.push(new Array(this.size).fill(false));
      this.isFunction.push(new Array(this.size).fill(false));
    }
  }
  Matrix.prototype.setF = function (x, y, dark) {
    this.modules[y][x] = dark;
    this.isFunction[y][x] = true;
  };
  Matrix.prototype.drawFinder = function (cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= this.size || y >= this.size) continue;
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        this.setF(x, y, d !== 2 && d !== 4);
      }
    }
  };
  Matrix.prototype.drawAlignment = function (cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        this.setF(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  };
  Matrix.prototype.drawFunctionPatterns = function (version) {
    var s = this.size;
    for (var i = 0; i < s; i++) {
      this.setF(6, i, i % 2 === 0);
      this.setF(i, 6, i % 2 === 0);
    }
    this.drawFinder(3, 3);
    this.drawFinder(s - 4, 3);
    this.drawFinder(3, s - 4);
    var a = ALIGN[version];
    for (var p = 0; p < a.length; p++) {
      for (var q = 0; q < a.length; q++) {
        if ((p === 0 && q === 0) || (p === 0 && q === a.length - 1) || (p === a.length - 1 && q === 0)) continue;
        this.drawAlignment(a[p], a[q]);
      }
    }
    this.drawFormatBits('M', 0); // reserve; overwritten later
  };
  Matrix.prototype.drawFormatBits = function (level, mask) {
    var data = (FORMAT_BITS[level] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    var s = this.size;
    var bit = function (n) { return ((bits >>> n) & 1) !== 0; };
    for (i = 0; i <= 5; i++) this.setF(8, i, bit(i));
    this.setF(8, 7, bit(6));
    this.setF(8, 8, bit(7));
    this.setF(7, 8, bit(8));
    for (i = 9; i < 15; i++) this.setF(14 - i, 8, bit(i));
    for (i = 0; i < 8; i++) this.setF(s - 1 - i, 8, bit(i));
    for (i = 8; i < 15; i++) this.setF(8, s - 15 + i, bit(i));
    this.setF(8, s - 8, true); // dark module
  };
  Matrix.prototype.placeData = function (codewords) {
    var s = this.size, i = 0, total = codewords.length * 8;
    for (var right = s - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < s; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? s - 1 - vert : vert;
          if (!this.isFunction[y][x] && i < total) {
            this.modules[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
            i++;
          }
        }
      }
    }
  };
  function maskFn(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  }
  Matrix.prototype.applyMask = function (mask) {
    for (var y = 0; y < this.size; y++) {
      for (var x = 0; x < this.size; x++) {
        if (!this.isFunction[y][x] && maskFn(mask, x, y)) this.modules[y][x] = !this.modules[y][x];
      }
    }
  };
  Matrix.prototype.penalty = function () {
    var s = this.size, m = this.modules, score = 0, x, y;
    // Rule 1: runs of 5+ same-colour modules in rows and columns.
    for (var pass = 0; pass < 2; pass++) {
      for (var a = 0; a < s; a++) {
        var run = 1;
        for (var b = 1; b < s; b++) {
          var cur = pass ? m[b][a] : m[a][b];
          var prev = pass ? m[b - 1][a] : m[a][b - 1];
          if (cur === prev) {
            run++;
            if (run === 5) score += 3; else if (run > 5) score += 1;
          } else run = 1;
        }
      }
    }
    // Rule 2: 2x2 blocks.
    for (y = 0; y < s - 1; y++) {
      for (x = 0; x < s - 1; x++) {
        var c = m[y][x];
        if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
      }
    }
    // Rule 3: finder-like 1:1:3:1:1 patterns with 4 light modules on one side.
    var p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function matchAt(get, start) {
      var ok1 = true, ok2 = true;
      for (var k = 0; k < 11; k++) {
        var v = get(start + k) ? 1 : 0;
        if (v !== p1[k]) ok1 = false;
        if (v !== p2[k]) ok2 = false;
      }
      return (ok1 ? 1 : 0) + (ok2 ? 1 : 0);
    }
    for (y = 0; y < s; y++) {
      for (x = 0; x + 11 <= s; x++) {
        score += 40 * matchAt(function (i) { return m[y][i]; }, x);
        score += 40 * matchAt(function (i) { return m[i][y]; }, x);
      }
    }
    // Rule 4: balance of dark modules.
    var dark = 0;
    for (y = 0; y < s; y++) for (x = 0; x < s; x++) if (m[y][x]) dark++;
    var total = s * s;
    var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    score += Math.max(0, k) * 10;
    return score;
  };

  function encode(text, level) {
    level = level || 'H';
    var bytes = utf8Bytes(text);
    var version = 0;
    for (var v = 1; v <= MAX_VERSION; v++) {
      if (bytes.length + 2 <= dataCapacity(v, level)) { version = v; break; }
    }
    if (!version) {
      throw new Error('Message too long for this demo (max ' + (dataCapacity(MAX_VERSION, level) - 2) + ' bytes at level ' + level + ').');
    }
    var data = buildCodewords(bytes, version, level);
    var all = addEccAndInterleave(data, version, level);

    var best = null, bestScore = Infinity;
    for (var mask = 0; mask < 8; mask++) {
      var mx = new Matrix(version);
      mx.drawFunctionPatterns(version);
      mx.placeData(all);
      mx.applyMask(mask);
      mx.drawFormatBits(level, mask);
      var sc = mx.penalty();
      if (sc < bestScore) { bestScore = sc; best = mx; best.mask = mask; }
    }
    return {
      size: best.size,
      version: version,
      level: level,
      mask: best.mask,
      modules: best.modules,
      isFunction: best.isFunction,
      maxBytes: dataCapacity(MAX_VERSION, level) - 2
    };
  }

  window.QR = { encode: encode, capacity: function (level) { return dataCapacity(MAX_VERSION, level) - 2; } };
})();
