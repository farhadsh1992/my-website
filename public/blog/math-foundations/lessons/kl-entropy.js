(() => {
'use strict';

const sum = values => values.reduce((total, value) => total + value, 0);
const entropy = p => sum(p.map(value => value ? -value * Math.log(value) : 0));
const crossEntropy = (p, q) => sum(p.map((value, i) => value ? -value * Math.log(q[i]) : 0));
const kl = (p, q) => Math.max(0, crossEntropy(p, q) - entropy(p));
const gaussianKL = (a, s, b, t) =>
  Math.max(0, Math.log(t / s) + (s ** 2 + (a - b) ** 2) / (2 * t ** 2) - 0.5);
const density = (x, mean, sd) =>
  Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));
const format = value => value === Infinity ? '∞' : value.toFixed(4);
const normalize = weights => {
  const total = sum(weights);
  return weights.map(weight => total ? weight / total : 1 / weights.length);
};

function element(tag, parent, content) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  parent.append(node);
  return node;
}

function drawChart(parent, title, series, options = {}) {
  const { max, xLabels, cursor, bars = false } = options;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 560 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', title);
  const ceiling = max ?? Math.max(...series.flatMap(line => line.values));
  const baseline = 178;
  const width = 490;
  const count = series[0].values.length;
  const horizontal = i => bars ? 47 + width * (i + 0.5) / count : 47 + width * i / (count - 1);
  const vertical = value => baseline - 155 * value / ceiling;
  function shape(tag, attrs, value) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [name, setting] of Object.entries(attrs)) node.setAttribute(name, setting);
    if (value !== undefined) node.textContent = value;
    svg.append(node);
    return node;
  }
  for (const ratio of [0, 0.5, 1]) {
    const y = vertical(ceiling * ratio);
    shape('line', { x1: 47, x2: 537, y1: y, y2: y, class: 'gridline' });
    shape('text', { x: 41, y: y + 4, 'text-anchor': 'end' }, Number((ceiling * ratio).toFixed(2)));
  }
  xLabels.forEach(([index, label]) => {
    shape('text', { x: horizontal(index), y: 203, 'text-anchor': 'middle' }, label);
  });
  const legend = document.createElement('ul');
  legend.className = 'legend';
  series.forEach(({ name, values }, index) => {
    if (bars) {
      const barWidth = Math.min(42, width / count / (series.length + 1));
      values.forEach((value, i) => {
        shape('rect', {
          x: horizontal(i) + barWidth * (index - series.length / 2),
          y: vertical(value), width: barWidth - 3, height: baseline - vertical(value),
          rx: 3, class: 'bar color-' + index
        });
      });
    } else {
      shape('polyline', {
        points: values.map((value, i) => horizontal(i) + ',' + vertical(value)).join(' '),
        class: 'curve color-' + index
      });
    }
    const label = element('li', legend, name);
    label.className = 'color-' + index;
  });
  if (cursor) {
    shape('circle', { cx: horizontal(cursor.index), cy: vertical(cursor.value), r: 5, class: 'cursor' });
  }
  parent.replaceChildren(svg, legend);
}

const categories = [[0, 'A'], [1, 'B'], [2, 'C']];
const probabilityTicks = [[0, '0'], [50, '0.5'], [100, '1']];
const samples = fn => Array.from({ length: 101 }, (_, i) => fn(i / 100));
const binaryEntropy = p => entropy([p, 1 - p]) / Math.LN2;
const reference = [0.5, 0.3, 0.2];
const prediction = [0.2, 0.5, 0.3];
const normalSamples = (mean, sd) => samples(p => density(16 * p - 8, mean, sd));
const normalTicks = [[0, '−8'], [25, '−4'], [50, '0'], [75, '4'], [100, '8']];

function distributionChart(chart, p, q) {
  drawChart(chart, 'Probability by outcome for P and Q', [
    { name: 'Reference P · ' + p.map(format).join(', '), values: p },
    { name: 'Prediction Q · ' + q.map(format).join(', '), values: q }
  ], { bars: true, max: 1, xLabels: categories });
}

function setupLab(id, controls, update, buttons = []) {
  const lab = root.querySelector('[data-lab="' + id + '"]');
  const panel = element('div', lab);
  panel.className = 'lab-controls';
  const fields = controls.map(([label, min, max, step, initial]) => {
    const row = element('label', panel);
    const caption = element('span', row, label);
    const display = element('span', caption);
    display.className = 'input-value';
    const input = element('input', row);
    Object.assign(input, { type: 'range', min, max, step, value: initial });
    return { input, display, initial };
  });
  const actions = element('div', panel);
  actions.className = 'actions';
  const results = element('div', lab);
  results.className = 'results';
  results.setAttribute('aria-live', 'polite');
  const chart = element('div', lab);
  chart.className = 'chart';
  function render() {
    const values = fields.map(({ input, display }) => {
      display.textContent = input.value;
      return input.valueAsNumber;
    });
    const data = update(values, chart);
    results.replaceChildren();
    for (const [label, value, unit] of data) {
      const item = element('div', results);
      element('span', item, label);
      element('strong', item, format(value) + (unit ? ' ' + unit : ''));
    }
  }
  for (const { input } of fields) input.addEventListener('input', render);
  for (const [label, values] of buttons) {
    const button = element('button', actions, label);
    button.type = 'button';
    button.addEventListener('click', () => {
      fields.forEach(({ input, initial }, i) => { input.value = values?.[i] ?? initial; });
      render();
    });
  }
  render();
}

function initialize() {
  distributionChart(root.querySelector('[data-lab="worked"]'), reference, [0.4, 0.4, 0.2]);
  drawChart(root.querySelector('[data-lab="categorical"]'), 'True label and predicted probabilities', [
    { name: 'True label · Dog', values: [0, 1, 0] },
    { name: 'Model prediction', values: [0.2, 0.7, 0.1] }
  ], { bars: true, max: 1, xLabels: [[0, 'Cat'], [1, 'Dog'], [2, 'Bird']] });
  distributionChart(root.querySelector('[data-lab="intro"]'), reference, prediction);
  drawChart(root.querySelector('[data-lab="modes"]'), 'Two-mode reference and one-mode approximation', [
    { name: 'Two-mode target P', values: samples(p => {
      const x = 16 * p - 8;
      return (density(x, -2.5, 0.75) + density(x, 2.5, 0.75)) / 2;
    }) },
    { name: 'Mode-seeking illustration Q', values: normalSamples(2.5, 0.75) }
  ], { xLabels: normalTicks });
  setupLab('discrete', prediction.map((p, i) => [
    'Q weight for ' + categories[i][1], 0, 100, 1, p * 100
  ]), (weights, chart) => {
    const q = normalize(weights);
    distributionChart(chart, reference, q);
    return [
      ['Forward KL', kl(reference, q), 'nats'], ['Reverse KL', kl(q, reference), 'nats'],
      ['Entropy H(P)', entropy(reference), 'nats'], ['Cross-entropy H(P,Q)', crossEntropy(reference, q), 'nats']
    ];
  }, [['Match P exactly', [50, 30, 20]], ['Reset weights']]);

  setupLab('gaussian', [
    ['Predicted mean', -3, 3, 0.1, 1], ['Predicted standard deviation', 0.3, 3, 0.1, 1.4]
  ], ([mean, sd], chart) => {
    drawChart(chart, 'Reference and predicted Gaussian densities', [
      { name: 'P · standard normal', values: normalSamples(0, 1) },
      { name: 'Q · predicted Gaussian', values: normalSamples(mean, sd) }
    ], { xLabels: normalTicks, max: 1.4 });
    return [['Forward KL', gaussianKL(0, 1, mean, sd), 'nats'],
      ['Reverse KL', gaussianKL(mean, sd, 0, 1), 'nats']];
  }, [['Make distributions identical', [0, 1]], ['Reset Gaussian']]);

  setupLab('coin', [['Probability of heads', 0, 1, 0.01, 0.5]], ([p], chart) => {
    const value = binaryEntropy(p);
    drawChart(chart, 'Binary entropy against probability of heads', [
      { name: 'Binary entropy in bits', values: samples(binaryEntropy) }
    ], { xLabels: probabilityTicks, max: 1, cursor: { index: p * 100, value } });
    return [['Heads', p, ''], ['Tails', 1 - p, ''], ['Binary entropy', value, 'bits']];
  }, [['Reset to fair coin']]);

  setupLab('bce', [
    ['True class (0 or 1)', 0, 1, 1, 1], ['Predicted probability of class 1', 0.01, 0.99, 0.01, 0.8]
  ], ([target, p], chart) => {
    const loss = (y, q) => -Math.log(y ? q : 1 - q);
    const value = loss(target, p);
    drawChart(chart, 'Binary cross-entropy against predicted probability', [
      { name: 'True class 1', values: samples(t => loss(1, 0.01 + 0.98 * t)) },
      { name: 'True class 0', values: samples(t => loss(0, 0.01 + 0.98 * t)) }
    ], { xLabels: [[0, '0.01'], [50, '0.50'], [100, '0.99']], max: 5,
      cursor: { index: (p - 0.01) * 100 / 0.98, value } });
    return [['Binary cross-entropy', value, 'nats']];
  }, [['Reset binary loss']]);

  setupLab('ppl', [['Average cross-entropy in nats', 0, 8, 0.05, 1]], ([value], chart) => {
    drawChart(chart, 'Perplexity against average cross-entropy', [
      { name: 'Perplexity = exp(loss)', values: samples(p => Math.exp(8 * p)) }
    ], { xLabels: [[0, '0'], [50, '4'], [100, '8']], cursor: { index: value * 12.5, value: Math.exp(value) } });
    return [['Perplexity', Math.exp(value), '']];
  }, [['Reset perplexity']]);

  setupLab('temp', [['Softmax temperature', 0.1, 5, 0.1, 1]], ([t], chart) => {
    const p = normalize([0, -2, -3].map(z => Math.exp(z / t)));
    drawChart(chart, 'Softmax probabilities for logits [3, 1, 0]', [
      { name: 'Probabilities for logits [3, 1, 0] · ' + p.map(format).join(', '), values: p }
    ], { bars: true, max: 1, xLabels: categories });
    return [['Distribution entropy', entropy(p), 'nats']];
  }, [['Reset temperature']]);
}

const root = typeof document !== 'undefined' && document.querySelector('[data-kl-lesson]');
if (root) initialize();


})();
