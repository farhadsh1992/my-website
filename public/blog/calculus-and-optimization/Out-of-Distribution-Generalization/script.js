'use strict';

(() => {
  const percent = value => value.toFixed(1) + '%';
  const points = value => value.toFixed(1) + ' percentage points';
  const bars = (...pairs) => ({ bars: pairs });
  const sequence = (count, sample) => Array.from({ length: count }, (_, i) => sample(i / (count - 1)));

  const widgets = {
    gap: {
      title: 'Generalization gap calculator',
      description: 'Compare empirical training loss, expected loss in the training distribution, and expected loss after a shift.',
      controls: [
        ['Empirical training loss', 0, 1, .01, .1],
        ['In-distribution expected loss', 0, 1, .01, .16],
        ['OOD expected loss', 0, 1, .01, .35],
      ],
      run(train, id, ood) {
        const summary = 'ID gap ' + (id - train).toFixed(2) + ' · Shift gap ' +
          (ood - id).toFixed(2) + ' · Total gap ' + (ood - train).toFixed(2);
        return { summary, ...bars(['Training', train], ['ID', id], ['OOD', ood]) };
      },
    },
    gaussian: {
      title: 'Gaussian shift simulator',
      description: 'Compare training N(0, 1) with target N(μ, σ²). The shaded area approximates the integral of the smaller density. KL is in nats.',
      controls: [
        ['Target mean (μ)', -5, 5, .1, 1.5],
        ['Target standard deviation (σ)', .3, 3, .1, 1],
      ],
      run(mean, sd) {
        const lo = Math.min(-6, mean - 6 * sd);
        const hi = Math.max(6, mean + 6 * sd);
        const count = 801;
        const density = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
        const training = sequence(count, t => density(lo + t * (hi - lo)));
        const target = sequence(count, t => density((lo + t * (hi - lo) - mean) / sd) / sd);
        const shared = training.map((p, i) => Math.min(p, target[i]));
        const overlap = shared.reduce((sum, value, i) => sum + value *
          (i === 0 || i === count - 1 ? .5 : 1), 0) * (hi - lo) / (count - 1);
        const kl = Math.log(sd) + (1 + mean * mean) / (2 * sd * sd) - .5;
        return {
          summary: 'KL D(P ‖ Q) ' + kl.toFixed(3) + ' nats · Approximate overlap ' + percent(100 * Math.min(1, overlap)),
          lines: [['Training P', training], ['Target Q', target]],
          shared, max: Math.max(...training, ...target) * 1.05, axis: ['Feature x', lo, hi],
        };
      },
    },
    shortcut: {
      title: 'Shortcut learning simulator',
      description: 'Synthetic mixture of two predictors. The stable feature stays 85% accurate. The shortcut is 98% accurate in training. Each prediction selects one predictor with the chosen probability.',
      controls: [
        ['Reliance on shortcut (%)', 0, 100, 1, 80],
        ['Target shortcut accuracy (%)', 0, 100, 1, 30],
      ],
      run(reliance, target) {
        const weight = reliance / 100;
        const train = (1 - weight) * 85 + weight * 98;
        const ood = (1 - weight) * 85 + weight * target;
        return {
          summary: 'Training ' + percent(train) + ' · OOD ' + percent(ood) + ' · Drop ' + points(train - ood),
          ...bars(['Training', train / 100], ['OOD', ood / 100], ['Stable only', .85]),
        };
      },
    },
    entropy: {
      title: 'Predictive entropy calculator',
      description: 'Move three nonnegative class weights. The calculator normalizes them into a probability distribution and reports Shannon entropy in bits.',
      controls: [
        ['Class A weight', 0, 100, 1, 70],
        ['Class B weight', 0, 100, 1, 20],
        ['Class C weight', 0, 100, 1, 10],
      ],
      run(...weights) {
        const total = weights.reduce((sum, value) => sum + value, 0);
        if (!total) return { summary: 'Set at least one class weight above zero to compute entropy.' };
        const probabilities = weights.map(weight => weight / total);
        const entropy = probabilities.reduce((sum, p) => p > 0 ? sum - p * Math.log2(p) : sum, 0);
        return {
          summary: 'Entropy ' + entropy.toFixed(3) + ' bits · Class probabilities ' +
            probabilities.map(p => percent(100 * p)).join(', '),
          ...bars(...probabilities.map((p, i) => ['Class ' + 'ABC'[i], p])),
        };
      },
    },
    performance: {
      title: 'OOD performance calculator',
      description: 'Enter synthetic ID accuracy and accuracies for three target domains. The target mean weights the three domains equally.',
      controls: [
        ['ID accuracy (%)', 0, 100, 1, 93],
        ['Domain A accuracy (%)', 0, 100, 1, 82],
        ['Domain B accuracy (%)', 0, 100, 1, 69],
        ['Domain C accuracy (%)', 0, 100, 1, 76],
      ],
      run(id, ...domains) {
        const mean = domains.reduce((sum, value) => sum + value, 0) / domains.length;
        return {
          summary: 'Mean OOD ' + percent(mean) + ' · Worst OOD ' + percent(Math.min(...domains)) +
            ' · ID-minus-mean drop ' + points(id - mean) +
            (id > 0 ? ' · Relative drop ' + percent(100 * (id - mean) / id) : ' · Relative drop undefined at 0% ID'),
          ...bars(['ID', id / 100], ...domains.map((value, i) => ['Domain ' + 'ABC'[i], value / 100])),
        };
      },
    },
    watermark: {
      title: 'Watermarking distortion simulator',
      description: 'Synthetic antipodal watermark detector. Attenuation shrinks the recovered signal, Gaussian noise perturbs the detection score, and the detector thresholds that score at zero. The curve shows bit-error probability versus noise.',
      controls: [
        ['Embedded signal amplitude', .1, 3, .1, 1],
        ['Signal attenuation (%)', 0, 100, 1, 30],
        ['Noise standard deviation', 0, 3, .05, .6],
      ],
      run(amplitude, attenuation, noise) {
        const signal = amplitude * (1 - attenuation / 100);
        const errorAt = deviation => {
          if (deviation === 0) return signal > 0 ? 0 : .5;
          const z = signal / deviation;
          const t = 1 / (1 + .2316419 * z);
          return Math.max(0, Math.min(.5, Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
            t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))));
        };
        return {
          summary: 'Recovered amplitude ' + signal.toFixed(2) + ' · Bit-error probability ' + percent(100 * errorAt(noise)),
          lines: [['Bit-error probability', sequence(181, t => errorAt(3 * t))]],
          cursor: [noise / 3, errorAt(noise)], max: .5, axis: ['Noise σ', 0, 3],
        };
      },
    },
  };

  function element(tag, attributes = {}, content) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function draw(chart, result) {
    chart.replaceChildren();
    chart.hidden = !(result.bars || result.lines);
    if (result.bars) {
      for (const [name, value] of result.bars) {
        const row = element('div', { class: 'ood-bar' });
        const fill = element('span', { class: 'ood-bar-fill' });
        fill.style.width = (100 * value) + '%';
        row.append(element('span', {}, name), fill, element('span', {}, value.toFixed(2)));
        chart.append(row);
      }
    }
    if (!result.lines) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 400 180');
    const add = (tag, attrs, content) => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (content !== undefined) node.textContent = content;
      svg.append(node);
    };
    const x = t => 37 + 340 * t;
    const y = value => 145 - 130 * value / result.max;
    const coordinates = values => values.map((value, i) =>
      x(i / (values.length - 1)).toFixed(2) + ',' + y(value).toFixed(2)).join(' ');
    add('path', { d: 'M37 15 V145 H377', class: 'ood-axis' });
    add('text', { x: 8, y: 19 }, result.max.toFixed(2));
    add('text', { x: 23, y: 145 }, '0');
    if (result.shared) add('polygon', { points: '37,145 ' + coordinates(result.shared) + ' 377,145', class: 'ood-overlap' });
    result.lines.forEach(([, values], index) => {
      add('polyline', { points: coordinates(values), class: 'ood-series ood-series-' + index });
    });
    if (result.cursor) {
      const [fraction, value] = result.cursor;
      add('circle', { cx: x(fraction), cy: y(value), r: 5, class: 'ood-marker' });
    }
    const [label, lo, hi] = result.axis;
    add('text', { x: 37, y: 164 }, String(lo.toFixed(1)));
    add('text', { x: 377, y: 164, 'text-anchor': 'end' }, String(hi.toFixed(1)));
    add('text', { x: 207, y: 174, 'text-anchor': 'middle' }, label);
    chart.append(svg, element('p', { class: 'ood-legend' },
      result.lines.map(([name], index) => name + (index ? ' (dashed)' : ' (solid)')).join(' · ')));
  }

  for (const container of document.querySelectorAll('[data-ood-widget]')) {
    const widget = widgets[container.dataset.oodWidget];
    if (!widget) continue;
    const form = element('form', { class: 'ood-widget' });
    const fieldset = element('fieldset');
    fieldset.append(element('legend', {}, widget.title), element('p', {}, widget.description));
    const controls = widget.controls.map(([name, min, max, step, value]) => {
      const label = element('label');
      const output = element('span', { class: 'ood-value', 'aria-hidden': 'true' });
      const range = element('input', { type: 'range', min, max, step, value });
      label.append(element('span', {}, name), output, range);
      fieldset.append(label);
      return { range, output };
    });
    const status = element('output', { class: 'ood-status', 'aria-live': 'polite' });
    const chart = element('div', { class: 'ood-chart', 'aria-hidden': 'true' });
    const reset = element('button', { type: 'reset' }, 'Reset ' + widget.title.toLowerCase());
    const render = () => {
      const values = controls.map(({range, output}) => {
        output.textContent = range.value;
        return range.valueAsNumber;
      });
      const result = widget.run(...values);
      status.value = result.summary;
      draw(chart, result);
    };
    form.addEventListener('input', render);
    form.addEventListener('reset', event => {
      event.preventDefault();
      for (const { range } of controls) range.value = range.defaultValue;
      render();
    });
    fieldset.append(status, chart, reset);
    form.append(fieldset);
    container.append(form);
    render();
  }
})();
