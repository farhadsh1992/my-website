(() => {
  'use strict';
  function composite(x, a, b) {
    const u = a * x + b;
    return { u, y: u ** 2, slope: 2 * a * u };
  }

  function network({ x, target, w1, w2 }) {
    const h = w1 * x;
    const prediction = w2 * h;
    const error = prediction - target;
    return { h, prediction, loss: error ** 2, g1: 2 * error * w2 * x, g2: 2 * error * h };
  }

  function step(state) {
    const { g1, g2 } = network(state);
    return { ...state, w1: state.w1 - state.rate * g1, w2: state.w2 - state.rate * g2 };
  }

  const sigmoid = x => 1 / (1 + Math.exp(-x));
  const activation = {
    Linear: [x => x, () => 1],
    ReLU: [x => Math.max(0, x), x => x > 0 ? 1 : 0],
    Sigmoid: [sigmoid, x => sigmoid(x) * (1 - sigmoid(x))],
    Tanh: [Math.tanh, x => 1 - Math.tanh(x) ** 2],
    'Leaky ReLU': [x => Math.max(.1 * x, x), x => x > 0 ? 1 : .1],
    SiLU: [x => x * sigmoid(x), x => sigmoid(x) + x * sigmoid(x) * (1 - sigmoid(x))],
  };

  const fmt = number => String(Number(number.toPrecision(6)));
  const samples = (low, high, fn) => Array.from({ length: 121 }, (_, i) => {
    const x = low + (high - low) * i / 120;
    return [x, fn(x)];
  });
  const series = (label, points) => ({ label, points });

  function chart(container, label, xLabel, yLabel, traces, marker) {
    const all = traces.flatMap(trace => trace.points.filter(Boolean));
    const xs = all.map(point => point[0]);
    const ys = all.map(point => point[1]);
    const xMin = Math.min(...xs);
    const xRange = Math.max(...xs) - xMin || 1;
    const yMin = Math.min(0, ...ys);
    const yRange = Math.max(0, ...ys) - yMin || 1;
    const width = 620, height = 265;
    const x = value => 86 + 512 * ((value - xMin) / xRange);
    const y = value => 214 - 192 * ((value - yMin) / yRange);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    function append(tag, attrs, content) {
      const node = document.createElementNS(ns, tag);
      Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
      if (content !== undefined) node.textContent = content;
      svg.append(node);
    }
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    for (let i = 0; i <= 4; i++) {
      const tickX = xMin + xRange * i / 4;
      const tickY = yMin + yRange * i / 4;
      append('line', { x1: 86, x2: 598, y1: y(tickY), y2: y(tickY), class: 'cr-gridline' });
      append('text', { x: 79, y: y(tickY) + 4, 'text-anchor': 'end' }, fmt(tickY));
      append('text', { x: x(tickX), y: 233, 'text-anchor': 'middle' }, fmt(tickX));
    }
    append('text', { x: 86, y: 13 }, yLabel);
    append('text', { x: 342, y: 254, 'text-anchor': 'middle' }, xLabel);
    traces.forEach((trace, index) => {
      const className = index ? 'cr-trace-alt' : 'cr-trace';
      const points = trace.points.map(point => point && [x(point[0]), y(point[1])].join(','));
      for (const segment of points.join(' ').split('  ')) {
        append('polyline', { points: segment, class: className });
      }
      if (trace.points.length === 1) {
        const [a, b] = trace.points[0];
        append('circle', { cx: x(a), cy: y(b), r: 4, class: className });
      }
    });
    if (marker) append('circle', { cx: x(marker[0]), cy: y(marker[1]), r: 5, class: 'cr-marker' });
    const caption = document.createElement('p');
    caption.className = 'cr-legend';
    traces.forEach((trace, index) => {
      const item = document.createElement('span');
      item.className = index ? 'cr-key-alt' : 'cr-key';
      item.textContent = trace.label;
      caption.append(item);
    });
    container.replaceChildren(svg, caption);
  }

  function initLab(lab) {
    const kind = lab.dataset.lab;
    const result = lab.querySelector('[data-result]');
    const inputs = [...lab.querySelectorAll('input, select')];
    const byName = name => inputs.find(input => input.name === name);
    const defaults = inputs.map(input => input.value);
    const get = () => Object.fromEntries(inputs.map(input => [
      input.name, input.type === 'select-one' ? input.value : input.valueAsNumber,
    ]));
    const set = (name, value) => { byName(name).value = value; };
    const draw = (key, ...args) => chart(lab.querySelector('[data-chart="' + key + '"]'), ...args);
    let history = [];
    function render() {
      const state = get();
      for (const input of inputs.filter(item => item.type === 'range')) {
        input.setAttribute('aria-valuetext', fmt(input.valueAsNumber));
      }
      if (kind === 'composite' || kind === 'tangent') {
        const { x } = state;
        const { a = 3, b = 2 } = state;
        const { u, y, slope } = composite(x, a, b);
        result.textContent = 'x = ' + fmt(x) + ' · u = ' + fmt(u) + ' · y = ' + fmt(y) +
          ' · du/dx = ' + fmt(a) + ' · dy/du = ' + fmt(2 * u) + ' · dy/dx = ' + fmt(slope);
        const limit = kind === 'composite' ? 5 : 3;
        draw('curve', 'Composite function and tangent', 'Input x', 'Output y', [
          series('Composite function', samples(-limit, limit, t => composite(t, a, b).y)),
          series('Tangent line', [[-limit, y + slope * (-limit - x)], [limit, y + slope * (limit - x)]]),
        ], [x, y]);
      }
      if (kind === 'network') {
        const valid = Object.values(state).every(Number.isFinite) &&
          Math.abs(state.w1) <= 1e6 && Math.abs(state.w2) <= 1e6;
        for (const button of lab.querySelectorAll('[data-action]:not([data-action="reset"])')) button.disabled = !valid;
        if (!valid) {
          result.textContent = 'Enter finite weights between −1,000,000 and 1,000,000.';
          lab.querySelectorAll('[data-chart]').forEach(node => node.replaceChildren());
          return;
        }
        const data = network(state);
        if (!history.length) history.push(data);
        result.textContent = 'Step ' + (history.length - 1) + ' · w₁ = ' + fmt(state.w1) +
          ' · w₂ = ' + fmt(state.w2) + ' · η = ' + fmt(state.rate) + ' · h = ' + fmt(data.h) + ' · Prediction = ' +
          fmt(data.prediction) + ' · Loss = ' + fmt(data.loss) + ' · ∂L/∂w₁ = ' +
          fmt(data.g1) + ' · ∂L/∂w₂ = ' + fmt(data.g2);
        draw('loss', 'Loss history', 'Training step', 'Squared error', [
          series('Loss', history.map((point, i) => [i, point.loss])),
        ]);
        draw('gradients', 'Gradient history for both weights', 'Training step', 'Signed gradient', [
          series('∂L/∂w₁', history.map((point, i) => [i, point.g1])),
          series('∂L/∂w₂', history.map((point, i) => [i, point.g2])),
        ]);
      }
      if (kind === 'activation') {
        const [fn, derivative] = activation[state.activation];
        result.textContent = state.activation === 'ReLU' || state.activation === 'Leaky ReLU'
          ? 'The derivative jumps at zero. The chart draws the left and right branches separately.'
          : state.activation + ' and its derivative.';
        const kink = state.activation === 'ReLU' || state.activation === 'Leaky ReLU';
        const derivativePoints = kink
          ? [[-6, derivative(-1)], [0, derivative(-1)], null, [0, derivative(1)], [6, derivative(1)]]
          : samples(-6, 6, derivative);
        draw('activation', state.activation + ' and its derivative', 'Input x', 'Function value', [
          series('Activation', samples(-6, 6, fn)), series('Derivative', derivativePoints),
        ]);
      }
      if (kind === 'propagation') {
        const { layers, factor } = state;
        result.textContent = fmt(factor) + '^' + layers + ' = ' + fmt(factor ** layers);
        draw('propagation', 'Logarithm of gradient magnitude by layer count', 'Layers traversed', 'log₁₀ magnitude', [
          series('Gradient magnitude on log scale', [[0, 0], [layers, layers * Math.log10(factor)]]),
        ]);
      }
    }

    lab.addEventListener('input', event => {
      if (event.target.name !== 'rate') history = [];
      render();
    });
    lab.addEventListener('click', event => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (!action) return;
      if (action === 'reset') {
        inputs.forEach((input, i) => { input.value = defaults[i]; });
        history = [];
      }
      const factors = { vanish: .5, stable: 1, explode: 1.5 };
      if (action in factors) {
        set('factor', factors[action]);
        set('layers', 20);
      }
      if (action === 'step' || action === 'run') {
        let state = get();
        let capped = false;
        for (let i = 0; i < (action === 'run' ? 10 : 1); i++) {
          const next = step(state);
          if (Math.max(Math.abs(next.w1), Math.abs(next.w2)) > 1e6 || history.length >= 1001) {
            capped = true;
            break;
          }
          state = next;
          history.push(network(state));
        }
        set('w1', state.w1);
        set('w2', state.w2);
        render();
        if (capped) result.textContent += ' · Stopped at the weight or 1,000-step limit.';
        return;
      }
      render();
    });
    render();
  }

  function init(root) {
    if (root.dataset.crReady) return;
    root.dataset.crReady = '1';
    root.querySelectorAll('[data-lab]').forEach(initLab);
  }

  if (typeof module !== 'undefined') module.exports = { composite, network, step, activation };
  if (typeof window !== 'undefined') {
    window.ChainRule = { init };
    document.querySelectorAll('[data-chain-rule]').forEach(init);
  }
})();
