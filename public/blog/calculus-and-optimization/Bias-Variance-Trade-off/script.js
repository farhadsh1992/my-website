(() => {
  'use strict';

  const average = values => values.reduce((sum, value) => sum + value / values.length, 0);
  const meanSquared = values => average(values.map(value => value ** 2));
  function predictionError(truth, predictions, noise) {
    const mean = average(predictions);
    const bias = mean - truth;
    const squaredBias = bias ** 2;
    const variance = meanSquared(predictions.map(value => value - mean));
    return { mean, bias, squaredBias, variance, total: squaredBias + variance + noise };
  }

  function benchmarkStats(values, sample) {
    // Scale around a reference score to avoid overflow and keep constant scores exact.
    const scale = values.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    const normalized = scale ? values.map(value => value / scale) : values;
    const origin = normalized[0];
    const shifted = normalized.map(value => value - origin);
    const shiftedMean = average(shifted);
    const normalizedMean = Math.max(-1, Math.min(1, origin + shiftedMean));
    const mean = normalizedMean * scale;
    const sd = sample && values.length < 2 ? null :
      Math.sqrt(meanSquared(shifted.map(value => value - shiftedMean)) *
        (sample ? values.length / (values.length - 1) : 1)) * scale;
    return { mean, sd };
  }

  function parseScores(text) {
    const value = text.trim();
    if (!value) return null;
    const tokens = value.split(/\s*,\s*|\s+/);
    const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const numbers = tokens.map(Number);
    return tokens.every(token => decimal.test(token)) && numbers.every(Number.isFinite) ? numbers : null;
  }

  function errorCurve(x) {
    const bias = 6 * Math.exp(-x / 2.4) + 0.1;
    const variance = 0.25 + 0.049 * x ** 2;
    const noise = 0.8;
    return { bias, variance, noise, total: bias + variance + noise };
  }
  const complexityPoints = Array.from({ length: 101 }, (_, i) => i / 10);
  const optimum = complexityPoints.reduce((best, x) => errorCurve(x).total < errorCurve(best).total ? x : best);

  const truth = x => Math.sin(Math.PI * x);
  const grid = Array.from({ length: 301 }, (_, i) => -1 + i / 150);
  const noise = [0.25, -0.07, 0.12, -0.23, 0.11, 0.07, -0.19, 0.26, -0.04, 0.12, -0.26, 0.03, -0.16];
  const training = noise.map((offset, i) => {
    const x = -0.91 + i * 0.151;
    return [x, truth(x) + offset];
  });

  // Householder QR in a Chebyshev basis spans the same degree-d polynomials
  // as the monomial basis and avoids forming the normal equations.
  function basis(x, degree) {
    const row = [1, x];
    for (let k = 2; k <= degree; k++) row.push(2 * x * row[k - 1] - row[k - 2]);
    return row.slice(0, degree + 1);
  }
  function fitPolynomial(observations, degree) {
    const matrix = observations.map(([x, y]) => [...basis(x, degree), y]);
    const response = degree + 1;
    for (let k = 0; k <= degree; k++) {
      const vector = matrix.slice(k).map(row => row[k]);
      const norm = Math.hypot(...vector);
      if (norm < 1e-12) throw new RangeError('Polynomial design is rank deficient.');
      vector[0] += vector[0] >= 0 ? norm : -norm;
      const length = Math.hypot(...vector);
      const unit = vector.map(value => value / length);
      for (let col = k; col <= response; col++) {
        const projection = unit.reduce((sum, value, i) => sum + value * matrix[k + i][col], 0);
        unit.forEach((value, i) => { matrix[k + i][col] -= 2 * value * projection; });
      }
    }
    const coefficients = Array(response).fill(0);
    for (let i = degree; i >= 0; i--) {
      let rhs = matrix[i][response];
      for (let j = i + 1; j <= degree; j++) rhs -= matrix[i][j] * coefficients[j];
      coefficients[i] = rhs / matrix[i][i];
    }
    return x => basis(x, degree).reduce((sum, value, i) => sum + value * coefficients[i], 0);
  }

  function polynomialExample(degree) {
    const predict = fitPolynomial(training, degree);
    return {
      curve: grid.map(x => [x, predict(x)]),
      trainingMSE: meanSquared(training.map(([x, y]) => predict(x) - y)),
      truthMSE: meanSquared(grid.map(x => predict(x) - truth(x))),
    };
  }

  function extent(series, axis) {
    let low = Infinity;
    let high = -Infinity;
    for (const { points } of series) {
      for (const point of points) {
        low = Math.min(low, point[axis]);
        high = Math.max(high, point[axis]);
      }
    }
    if (low === high) return low === 0 ? [-1, 1] :
      [Math.min(0, low), Math.max(0, high)];
    return [low, high];
  }

  // Node can exercise the same functions used by the browser.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { predictionError, benchmarkStats, parseScores, errorCurve, optimum, complexityPoints, fitPolynomial, polynomialExample, extent };
  }
  if (typeof document === 'undefined') return;
  const root = document.querySelector('.bv-lesson');
  if (!root) return;

  const select = selector => root.querySelector(selector);
  const input = id => select('#' + id);
  const number = id => Number(input(id).value);
  const format = value => {
    if (value === null) return 'Requires two runs';
    if (!Number.isFinite(value)) return 'Outside numeric range';
    if (value !== 0 && (Math.abs(value) < 0.0001 || Math.abs(value) >= 1e6)) return value.toExponential(3);
    return Number(value.toFixed(4)).toString();
  };
  const trueCurve = grid.map(x => [x, truth(x)]);
  const line = (name, points, color = 'green', kind = 'line') => ({ name, points, color, kind });

  function svgNode(tag, attrs, value) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([key, attr]) => node.setAttribute(key, attr));
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function draw(key, series, options = {}) {
    const figure = select(`[data-plot="${key}"]`);
    const host = figure.querySelector('.bv-chart');
    const width = 560, height = 265;
    const box = { left: 70, right: 532, top: 21, bottom: 209 };
    const xDomain = options.xDomain || extent(series, 0);
    const yDomain = options.yDomain || extent(series, 1);
    // Normalize first so even spans near the limits of Number do not overflow.
    const project = ([low, high], from, to) => {
      const scale = Math.max(Math.abs(low), Math.abs(high));
      const min = low / scale, range = high / scale - min;
      return value => from + (to - from) * Math.max(0, Math.min(1, (value / scale - min) / range));
    };
    const sx = project(xDomain, box.left, box.right);
    const sy = project(yDomain, box.bottom, box.top);
    const svg = svgNode('svg', {
      viewBox: `0 0 ${width} ${height}`, role: 'img',
      'aria-label': `${figure.querySelector('figcaption').textContent}. ${series.map(item => item.name).join(', ')}.`,
    });
    const add = (tag, attrs, value) => svg.append(svgNode(tag, attrs, value));
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const y = box.bottom + (box.top - box.bottom) * t;
      const yValue = yDomain[0] * (1 - t) + yDomain[1] * t;
      add('line', { x1: box.left, x2: box.right, y1: y, y2: y, class: 'bv-gridline' });
      if (!options.target) add('text', { x: box.left - 8, y: y + 4, 'text-anchor': 'end' }, format(yValue));
    }
    const ticks = options.xTicks || Array.from({ length: 5 }, (_, i) => {
      const t = i / 4;
      return xDomain[0] * (1 - t) + xDomain[1] * t;
    });
    if (!options.target) {
      ticks.forEach(value => add('text', { x: sx(value), y: 228, 'text-anchor': 'middle' }, format(value)));
      add('text', { x: (box.left + box.right) / 2, y: 253, 'text-anchor': 'middle' }, options.xLabel || 'Input x');
    } else {
      const target = { cx: sx(0), cy: sy(0), class: 'bv-ring' };
      [22, 43, 68, 87].forEach(r => add('circle', { ...target, r }));
      add('circle', { cx: sx(0), cy: sy(0), r: 3, class: 'bv-target-center' });
    }
    if (options.marker !== undefined) {
      add('line', { x1: sx(options.marker), x2: sx(options.marker), y1: box.top, y2: box.bottom, class: 'bv-marker' });
    }
    for (const item of series) {
      const style = `bv-series bv-${item.color} bv-${item.kind}`;
      if (item.kind === 'dots') {
        item.points.forEach(([x, y]) => add('circle', { cx: sx(x), cy: sy(y), r: 4, class: style }));
      } else {
        const points = item.points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ');
        add('polyline', { points, class: style });
      }
    }
    const legend = document.createElement('ul');
    legend.className = 'bv-legend';
    for (const item of series) {
      const li = document.createElement('li');
      const swatch = document.createElement('span');
      swatch.className = `bv-swatch bv-${item.color} bv-${item.kind}`;
      swatch.setAttribute('aria-hidden', 'true');
      li.append(swatch, item.name);
      legend.append(li);
    }
    host.replaceChildren(svg, legend);
  }

  function show(key, values, note) {
    const host = select(`[data-results="${key}"]`);
    const list = document.createElement('dl');
    for (const [label, value] of Object.entries(values)) {
      const entry = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = format(value);
      entry.append(term, description);
      list.append(entry);
    }
    const message = document.createElement('p');
    message.textContent = note || '';
    host.replaceChildren(...(list.children.length ? [list] : []), ...(note ? [message] : []));
  }

  function scoreChart(key, scores, references) {
    const domain = [0.65, scores.length + 0.35];
    draw(key, [
      ...references.map(([name, value, color, kind]) => line(name, domain.map(x => [x, value]), color, kind)),
      line(key === 'benchmark' ? 'Run score' : 'Prediction', scores.map((value, i) => [i + 1, value]), 'green', 'dots'),
    ], { xDomain: domain, xTicks: scores.length <= 8 ? scores.map((_, i) => i + 1) : undefined, xLabel: key === 'benchmark' ? 'Run' : 'Model' });
  }

  const predictionInputs = ['truth', 'noise', 'pred1', 'pred2', 'pred3', 'pred4', 'pred5'];
  const presets = {
    bias: [10, 2, 4, 4.5, 5, 5.5, 6],
    variance: [10, 2, 0, 4, 10, 16, 20],
    balance: [10, 2, 9, 9.5, 10, 10.5, 11],
    reset: [10, 2, 7, 9, 10, 12, 12],
  };
  function updatePrediction() {
    const [target, noiseVariance, ...predictions] = predictionInputs.map(number);
    predictionInputs.forEach(id => { select(`[data-value="${id}"]`).value = input(id).value; });
    const stats = predictionError(target, predictions, noiseVariance);
    scoreChart('prediction', predictions, [
      ['True target', target, 'orange', 'line'], ['Prediction mean', stats.mean, 'blue', 'dashed'],
    ]);
    show('prediction', {
      'Mean prediction': stats.mean, Bias: stats.bias, 'Squared bias': stats.squaredBias,
      Variance: stats.variance, 'Noise variance': noiseVariance, 'Total prediction error': stats.total,
    }, `${format(stats.squaredBias)} + ${format(stats.variance)} + ${format(noiseVariance)} = ${format(stats.total)}`);
  }

  function updateComplexity() {
    const x = number('capacity');
    select('[data-value="capacity"]').value = input('capacity').value;
    const stats = errorCurve(x);
    const components = [
      ['bias', 'Squared bias', 'orange', 'line'], ['variance', 'Variance', 'blue', 'line'],
      ['noise', 'Irreducible noise', 'purple', 'dashed'], ['total', 'Total error', 'green', 'line'],
    ];
    draw('complexity', components.map(([key, name, color, kind]) =>
      line(name, complexityPoints.map(value => [value, errorCurve(value)[key]]), color, kind)),
    { xDomain: [0, 10], marker: x, xLabel: 'Model complexity' });
    show('complexity', Object.fromEntries(components.map(([key, name]) => [name, stats[key]])));
  }

  function drawPolynomial(key, degree) {
    const example = polynomialExample(degree);
    draw(key, [
      line('True function', trueCurve, 'blue', 'dashed'), line('Fitted model', example.curve, 'green'),
      line('Training observations', training, 'orange', 'dots'),
    ]);
    return example;
  }
  function updatePolynomial() {
    const fit = drawPolynomial('polynomial', number('bv-degree'));
    show('polynomial', { 'Training MSE': fit.trainingMSE, 'MSE against true function': fit.truthMSE });
  }

  function updateBenchmark() {
    const scores = parseScores(input('bv-scores').value);
    const host = select('[data-plot="benchmark"] .bv-chart');
    input('bv-scores').setAttribute('aria-invalid', String(!scores));
    if (!scores) {
      host.replaceChildren();
      show('benchmark', {}, 'Enter one or more finite run scores separated by commas or spaces.');
      return;
    }
    const sample = input('bv-sd').value === 'sample';
    const stats = benchmarkStats(scores, sample);
    scoreChart('benchmark', scores, [['Mean score', stats.mean, 'blue', 'dashed']]);
    show('benchmark', { Runs: scores.length, Mean: stats.mean, [sample ? 'Sample SD' : 'Population SD']: stats.sd,
      Minimum: scores.reduce((a, b) => Math.min(a, b)), Maximum: scores.reduce((a, b) => Math.max(a, b)) });
  }

  function illustrative(name, series, xLabel, marker) {
    draw(name, series.map(([label, fn, color, kind]) =>
      line(label, complexityPoints.map(x => [x, fn(x)]), color, kind)),
    { xLabel, marker });
  }
  scoreChart('example', presets.reset.slice(2), [['True target', 10, 'orange', 'dashed']]);
  draw('bias', [
    line('True function', trueCurve, 'blue', 'dashed'), line('Linear fit', grid.map(x => [x, 0.95 * x])),
    line('Training data', training, 'orange', 'dots'),
  ]);
  draw('variance', [
    line('True function', trueCurve, 'blue', 'dashed'),
    ...[0, 1, 2].map((run, i) => line(`Dataset ${run + 1} model`,
      grid.map(x => [x, truth(x) + 0.65 * Math.sin(7 * x + run * 2.1)]), ['green', 'orange', 'purple'][i])),
  ]);
  const offsets = [[-0.8, -0.4], [0.1, 0.7], [0.7, 0.3], [0.35, -0.9], [-0.5, 0.55], [0.15, -0.25]];
  for (let i = 0; i < 4; i++) {
    const shift = i % 2 ? 0.85 : 0;
    const spread = i >= 2 ? 0.9 : 0.22;
    draw(`target${i}`, [line('Model predictions', offsets.map(([x, y]) => [shift + x * spread, y * spread]), 'orange', 'dots')],
      { target: true, xDomain: [-3, 3], yDomain: [-1.6, 1.6] });
  }
  [1, 3, 12].forEach(degree => drawPolynomial(`fit${degree}`, degree));
  illustrative('validation', [
    ['Training loss', x => 3 * Math.exp(-0.43 * x) + 0.2, 'blue'],
    ['Validation loss', x => 3.2 * Math.exp(-0.59 * x) + 0.4 + 0.034 * x ** 2, 'orange'],
  ], 'Epoch');
  illustrative('regularization', [
    ['Squared bias', x => 0.2 + 0.05 * x ** 2, 'orange'],
    ['Variance', x => 5 * Math.exp(-x / 2.6) + 0.3, 'blue'],
    ['Total error (includes 0.8 noise)', x => 1.3 + 0.05 * x ** 2 + 5 * Math.exp(-x / 2.6), 'green'],
  ], 'Regularization strength');
  illustrative('classical', [['Test error', x => 1 + 0.15 * (x - 5) ** 2, 'blue']], 'Model capacity');
  illustrative('double', [['Test error', x => 0.55 + 3 * Math.exp(-x / 1.7) + 4.7 / (1 + (x - 5) ** 2 * 4), 'blue']],
    'Model capacity', 5);

  predictionInputs.forEach(id => input(id).addEventListener('input', updatePrediction));
  root.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => {
    presets[button.dataset.preset].forEach((value, i) => { input(predictionInputs[i]).value = value; });
    updatePrediction();
  }));
  input('capacity').addEventListener('input', updateComplexity);
  input('bv-minimum').addEventListener('click', () => {
    input('capacity').value = optimum;
    updateComplexity();
  });
  input('bv-degree').addEventListener('change', updatePolynomial);
  input('bv-scores').addEventListener('input', updateBenchmark);
  input('bv-sd').addEventListener('change', updateBenchmark);
  updatePrediction();
  updateComplexity();
  updatePolynomial();
  updateBenchmark();
})();
