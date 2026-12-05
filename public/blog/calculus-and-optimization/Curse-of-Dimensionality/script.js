'use strict';

const $ = id => document.getElementById(id);
const value = id => Number($(id).value);
const integer = new Intl.NumberFormat('en-US');
const decimal = n => Number(n.toPrecision(4)).toLocaleString('en-US', { maximumSignificantDigits: 4 });
const scientific = n => n !== 0 && Math.abs(n) < 0.0001 ? n.toExponential(3) : decimal(n);
const percent = n => scientific(n * 100) + '%';
const sequence = (length, callback) => Array.from({ length }, (_, i) => callback(i));
const mean = values => values.reduce((total, n) => total + n, 0) / values.length;
const rad = degrees => degrees * Math.PI / 180;
const point = (x, y, kind = 'cd-dot') =>
  '<circle class="' + kind + '" cx="' + x.toFixed(2) + '" cy="' + y.toFixed(2) + '" r="3.1"/>';
const line = (x1, y1, x2, y2, kind = 'cd-axis') =>
  '<path class="' + kind + '" d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '"/>';
const label = (x, y, text) =>
  '<text x="' + x + '" y="' + y + '" text-anchor="middle">' + text + '</text>';
const plot = (id, markup) => { $(id + '-plot').innerHTML = markup; };
const report = (id, text) => { $(id + '-result').textContent = text; };

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function bind(id, render) {
  const form = $(id);
  function update() {
    form.querySelectorAll('[data-value]').forEach(readout => {
      readout.textContent = integer.format(value(readout.dataset.value));
    });
    render();
  }
  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => setTimeout(update, 0));
  update();
  form.querySelector('fieldset').disabled = false;
  return update;
}

const spaceRandom = random(16);
const observations = sequence(10, () => sequence(3, spaceRandom));
bind('space', () => {
  const d = value('space-d');
  const project = ([x, y, z]) => [120 + 200*x + (d === 3 ? 65*z : 0), 168 - (d >= 2 ? 110*y : 0) - (d === 3 ? 39*z : 0)];
  let markup = '';
  for (let axis = 0; axis < d; axis++) {
    for (let mask = 0; mask < 2 ** d; mask++) {
      if (mask & (1 << axis)) continue;
      const start = sequence(3, i => (mask >> i) & 1);
      const end = [...start];
      end[axis] = 1;
      markup += line(...project(start), ...project(end));
    }
  }
  plot('space', markup + observations.map(p => point(...project(p))).join('') + label(240, 197, d + ' feature axes'));
  report('space', '10 observations · ' + d + (d === 1 ? ' dimension' : ' dimensions'));
});

bind('grid', () => {
  const d = value('grid-d');
  const k = value('grid-k');
  const n = value('grid-n');
  const cells = k ** d;
  const exact = BigInt(k) ** BigInt(d);
  const count = exact <= 1000000000n ? integer.format(exact) : cells.toExponential(4);
  const maximum = Math.min(1, n / cells);
  const expected = -Math.expm1(n * Math.log1p(-1 / cells));
  report('grid', count + ' cells · ' + scientific(n / cells) + ' samples per cell · ' +
    percent(maximum) + ' maximum coverage · ' + percent(expected) + ' expected uniform coverage');
});

bind('volume', () => {
  const d = value('volume-d');
  let ratio = d % 2 === 0 ? Math.PI / 4 : 1;
  for (let i = (d % 2 === 0 ? 4 : 3); i <= d; i += 2) {
    ratio *= Math.PI / (2 * i);
  }
  report('volume', percent(ratio) + ' of the cube lies inside the ball · ' + percent(1 - ratio) + ' outside');
});

let seed = 42;
const updateDistances = bind('distance', () => {
  const d = value('distance-d');
  const rng = random(seed);
  const distances = sequence(1200, () => {
    let squared = 0;
    for (let i = 0; i < d; i++) squared += (rng() - rng()) ** 2;
    return Math.sqrt(squared);
  });
  const average = mean(distances);
  const normalized = distances.map(n => n / average);
  const cv = Math.sqrt(mean(normalized.map(n => (n - 1) ** 2)));
  const contrast = (Math.max(...distances) - Math.min(...distances)) / Math.min(...distances);
  // A fixed horizontal scale makes concentration comparable across dimensions.
  const bins = Array(30).fill(0);
  normalized.forEach(n => { bins[Math.min(29, Math.floor(n / 2.5 * 30))]++; });
  const width = 420 / bins.length;
  const bars = bins.map((n, i) => {
    const height = 140 * n / Math.max(...bins);
    return '<rect class="cd-bar" x="' + (30 + i * width) + '" y="' +
      (162 - height) + '" width="' + (width - 1) + '" height="' + height + '"/>';
  }).join('');
  plot('distance', bars + line(30, 163, 450, 163) +
    sequence(6, i => label(30 + i * 84, 180, i / 2)).join('') + label(240, 202, 'Distance ÷ mean distance'));
  report('distance', 'Relative spread (CV) ' + percent(cv) + ' · min–max contrast ' + percent(contrast) +
    ' · mean distance ' + decimal(average) + ' · 1,200 simulated pairs');
});
$('distance-redraw').addEventListener('click', () => {
  seed++;
  updateDistances();
});

const roll = sequence(24, i => 1.5 * Math.PI + i * 3 * Math.PI / 23);
bind('manifold', () => {
  const view = rad(value('manifold-angle'));
  const markup = roll.map(t => sequence(11, i => {
    const horizontal = t * Math.cos(t - view);
    const depth = t * Math.sin(t - view);
    const x = 240 + 12 * horizontal;
    const y = 160 - i * 10 + 3.2 * depth;
    return point(x, y, t < 3 * Math.PI ? 'cd-dot' : 'cd-projected');
  }).join('')).join('');
  plot('manifold', markup);
  report('manifold', 'Ambient dimension 3 · intrinsic dimension 2');
});

const pcaRandom = random(67);
const pcaSamples = sequence(48, () => {
  const u = (pcaRandom() - .5) * 2;
  const noise = (pcaRandom() - .5) * .8;
  return [u, .65 * u + noise];
});
const center = [mean(pcaSamples.map(p => p[0])), mean(pcaSamples.map(p => p[1]))];
const centered = pcaSamples.map(([x, y]) => [x - center[0], y - center[1]]);
const xx = mean(centered.map(([x]) => x*x));
const yy = mean(centered.map(([,y]) => y*y));
const xy = mean(centered.map(([x,y]) => x*y));
const pc1 = (Math.atan2(2*xy, xx-yy) * 90 / Math.PI + 180) % 180;
const updatePca = bind('pca', () => {
  const theta = rad(value('pca-angle'));
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const scores = centered.map(([x,y]) => x*cos + y*sin);
  const map = (x, y) => [240 + x*75, 105 - y*75];
  const axis = line(...map(-1.3*cos,-1.3*sin), ...map(1.3*cos,1.3*sin));
  const points = centered.map(([x,y], i) => {
    const from = map(x,y);
    const to = map(scores[i]*cos,scores[i]*sin);
    return line(...from,...to,'cd-grid') + point(...from) + point(...to,'cd-projected');
  }).join('');
  plot('pca', axis + points);
  report('pca', percent(mean(scores.map(s => s*s)) / (xx+yy)) + ' of sample variance retained · PC1 angle ' + decimal(pc1) + '°');
});
$('pca-best').addEventListener('click', () => {
  $('pca-angle').value = Math.round(pc1);
  updatePca();
});

bind('rag', () => {
  const vectors = $('rag-n');
  if (vectors.value === '' || !vectors.validity.valid) {
    report('rag', 'Enter a whole vector count from 0 to 1,000,000,000,000.');
    return;
  }
  const bytes = value('rag-n') * value('rag-d') * value('rag-b');
  report('rag', integer.format(bytes) + ' bytes · ' + scientific(bytes / 1e9) + ' GB · ' +
    scientific(bytes / 2**30) + ' GiB');
});

bind('distortion', () => {
  const factors = value('distortion-f');
  const levels = value('distortion-l');
  const barWidth = 390 / factors;
  const bars = sequence(factors, i => {
    const height = (i + 1) * Math.log10(levels) * 8;
    const x = 40 + i * barWidth;
    return '<rect class="cd-bar" x="' + x + '" y="' + (165 - height) + '" width="' +
      (barWidth - 4) + '" height="' + height + '"/>' + label(x + barWidth/2, 184, i + 1);
  }).join('');
  plot('distortion', bars + line(38, 166, 434, 166) + label(240, 204, 'Distortion factors'));
  report('distortion', integer.format(BigInt(levels) ** BigInt(factors)) + ' combinations');
});
