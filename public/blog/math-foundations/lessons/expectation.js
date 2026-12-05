(() => {
  'use strict';
  const example = [2, 4, 6, 8, 10];
  const outcomes = [10, 20, 30];
  const weightDefaults = [2, 5, 3];
  const colors = ['primary', 'secondary', 'tertiary'];
  const sum = values => values.reduce((total, value) => total + value, 0);
  const numberFormat = new Intl.NumberFormat('en', { maximumSignificantDigits: 7 });
  const fmt = value => value == null || !Number.isFinite(value) ? '—' :
    Math.abs(value) >= 1e8 || (value !== 0 && Math.abs(value) < 1e-5)
      ? value.toExponential(4) : numberFormat.format(value === 0 ? 0 : value);
  const percent = value => fmt(100 * value) + '%';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function stats(values, sample = false) {
    const mean = sum(values.map(value => value / values.length));
    const deviations = values.map(value => value - mean);
    const squares = deviations.map(value => value ** 2);
    const divisor = values.length - Number(sample);
    const variance = divisor > 0 ? sum(squares.map(value => value / divisor)) : null;
    return { mean, deviations, squares, variance, sd: variance === null ? null : Math.sqrt(variance) };
  }

  function weighted(values, weights) {
    const total = sum(weights);
    if (!total) return null;
    const probabilities = weights.map(weight => weight / total);
    const mean = sum(values.map((value, i) => value * probabilities[i]));
    const variance = sum(values.map((value, i) => (value - mean) ** 2 * probabilities[i]));
    return { probabilities, mean, variance, sd: Math.sqrt(variance) };
  }

  function metrics(entries) {
    return '<div class="ev-metrics">' + entries.map(([label, value]) =>
      '<span>' + label + '<strong>' + value + '</strong></span>').join('') + '</div>';
  }

  function slider(name, label, min, max, step, value) {
    return '<label>' + label + ' <output data-read="' + name + '">' + value +
      '</output><input name="' + name + '" type="range" min="' + min +
      '" max="' + max + '" step="' + step + '" value="' + value + '"></label>';
  }

  function table(headers, rows, footer) {
    const cells = (row, tag) => row.map(value => '<' + tag + '>' + value + '</' + tag + '>').join('');
    return '<div class="ev-table"><table><thead><tr>' + headers.map(value =>
      '<th scope="col">' + value + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(row => '<tr>' + cells(row, 'td') + '</tr>').join('') +
      '</tbody>' + (footer ? '<tfoot><tr>' + cells(footer, 'td') + '</tr></tfoot>' : '') + '</table></div>';
  }

  function controls(root, fields, reset, update, render = '') {
    root.innerHTML = '<form><div class="ev-controls">' + fields + '</div>' + render +
      '<div data-results aria-live="polite"></div>' +
      (reset ? '<button type="reset">' + reset + '</button>' : '') + '</form>';
    const form = root.querySelector('form');
    const refresh = () => {
      for (const output of form.querySelectorAll('[data-read]')) {
        output.value = fmt(form.elements[output.dataset.read].valueAsNumber);
      }
      update(form.elements, form.querySelector('[data-results]'));
    };
    form.addEventListener('input', refresh);
    form.addEventListener('reset', () => queueMicrotask(refresh));
    form.addEventListener('submit', event => event.preventDefault());
    refresh();
    return { form, refresh };
  }

  const scale = (min, max, start, end) => value => start + (value - min) / (max - min) * (end - start);
  const line = (x1, y1, x2, y2, cls = 'axis') =>
    '<line class="' + cls + '" x1="' + x1 + '" x2="' + x2 + '" y1="' + y1 + '" y2="' + y2 + '"/>';
  const label = (x, y, value, anchor = 'middle') =>
    '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + value + '</text>';
  const path = points => points.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(2) + ',' + y.toFixed(2)).join(' ');
  const curve = (points, cls) => '<path class="series ' + cls + '" d="' + path(points) + '"/>';
  const plot = (content, title, caption, height = 235) =>
    '<figure><svg viewBox="0 0 640 ' + height + '" role="img" aria-label="' + title + '">' +
    content + '</svg><figcaption>' + caption + '</figcaption></figure>';
  const dot = (x, y, cls = 'primary', extra = '') =>
    '<circle class="mark ' + cls + '" cx="' + x + '" cy="' + y + '" r="8" ' + extra + '/>';
  const samples = (low, high, fn, count = 140) => Array.from({ length: count + 1 }, (_, i) =>
    fn(low + (high - low) * i / count));
  const density = (value, mean, sd) =>
    Math.exp(-0.5 * ((value - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

  function normalPlot(mean, sd, min, max, peak, interval = 0) {
    const baseline = 188;
    const x = scale(min, max, 48, 598);
    const y = scale(0, peak, baseline, 24);
    const point = value => [x(value), y(density(value, mean, sd))];
    let content = line(48, baseline, 598, baseline) + line(x(mean), 23, x(mean), baseline, 'guide');
    if (interval) {
      const lower = mean - interval * sd;
      const upper = mean + interval * sd;
      const shaded = [[x(lower), baseline], ...samples(lower, upper, point), [x(upper), baseline]];
      content += '<path class="shade primary" d="' + path(shaded) + 'Z"/>';
      content += [lower, mean, upper].map(value => label(x(value), 211, fmt(value))).join('');
    } else {
      content += [mean - sd, mean, mean + sd].map(value => label(x(value), 211, fmt(value))).join('');
    }
    return plot(content + curve(samples(min, max, point), 'primary'), 'Normal density curve',
      'Horizontal axis shows observation values. Vertical height represents probability density.');
  }

  const widgets = {
    weights(root) {
      controls(root, outcomes.map((value, i) =>
        slider('weight' + i, 'Weight for ' + value, 0, 10, 1, weightDefaults[i])).join(''),
      'Reset probabilities', (fields, result) => {
        const data = weighted(outcomes, outcomes.map((_, i) => fields['weight' + i].valueAsNumber));
        if (!data) {
          result.innerHTML = '<p>Set at least one weight above zero to define a distribution.</p>';
          return;
        }
        const rows = outcomes.map((value, i) => [value, percent(data.probabilities[i]), fmt(value * data.probabilities[i])]);
        const bars = data.probabilities.map((p, i) => {
          const left = 110 + 170 * i;
          return '<rect class="mark primary" x="' + left + '" y="' + (135 - p * 110) +
            '" width="80" height="' + p * 110 + '"/>' + label(left + 40, 155, outcomes[i]);
        }).join('');
        result.innerHTML = metrics([['Expectation', fmt(data.mean)], ['Variance', fmt(data.variance)],
          ['Standard deviation', fmt(data.sd)]]) +
          plot(line(48, 135, 598, 135) + bars, 'Probability by outcome', 'Bar height shows normalized probability.', 175) +
          table(['Outcome', 'Probability', 'Weighted value'], rows, ['Total', '100%', fmt(data.mean)]);
      });
    },
    deviations(root) {
      const x = scale(0, 12, 48, 598);
      const content = line(x(6), 15, x(6), 183, 'guide') + label(x(6), 204, 'μ = 6') +
        example.map((value, i) => {
          const y = 28 + i * 32;
          return line(x(6), y, x(value), y, 'series secondary') + dot(x(value), y) +
            label(x(value) + (value < 6 ? -25 : 25), y + 5, value);
        }).join('');
      root.innerHTML = plot(content, 'Deviations for 2, 4, 6, 8, and 10', 'Each dot is an observation. All five segments start at μ = 6.', 220);
    },
    spread(root) {
      controls(root, slider('spread', 'Distance between neighboring values in the wider dataset', 0.5, 3, 0.1, 2),
        'Reset spread', (fields, result) => {
          const x = scale(0, 12, 48, 598);
          const data = [0.5, fields.spread.valueAsNumber].map(step =>
            [-2, -1, 0, 1, 2].map(value => 6 + step * value));
          const rows = data.map((values, i) => {
            const y = 58 + i * 72;
            return label(48, y - 20, (i ? 'Adjustable variance' : 'Low variance') +
              ' · σ² = ' + fmt(stats(values).variance), 'start') +
              line(48, y, 598, y) + values.map(value => dot(x(value), y, colors[i])).join('');
          }).join('');
          result.innerHTML = plot(line(x(6), 22, x(6), 150, 'guide') + rows +
            label(x(6), 170, 'μ = 6'), 'Two datasets with the same mean', 'Both rows share the same horizontal scale.', 190);
        });
    },
    sd(root) {
      const x = scale(-2, 14, 48, 598);
      const fromX = scale(48, 598, -2, 14);
      let values = [];
      let active = null;
      controls(root, slider('sigma', 'Target population σ', 0, 4, 0.05, 1.5),
        'Reset observations', (fields, result) => {
          values = [-2, -1, 0, 1, 2].map(value => 6 + value * fields.sigma.valueAsNumber / Math.SQRT2);
          draw(result);
        }, '<figure><svg class="ev-draggable" viewBox="0 0 640 205" role="group" aria-label="Editable observation dot plot"><g class="axis-layer"></g><g class="dots"></g></svg><figcaption>Move a dot horizontally. The staggered rows keep overlapping observations visible.</figcaption></figure>');
      const svg = root.querySelector('svg');
      const dots = svg.querySelector('.dots');
      const results = root.querySelector('[data-results]');
      function draw(result) {
        const graph = root.querySelector('svg');
        const handles = graph.querySelector('.dots');
        const data = stats(values);
        graph.querySelector('.axis-layer').innerHTML = line(48, 163, 598, 163) +
          [data.mean - data.sd, data.mean, data.mean + data.sd].map(value =>
            line(x(value), 24, x(value), 163, 'guide')).join('') +
          label(x(data.mean), 187, 'μ = ' + fmt(data.mean)) +
          label(48, 187, '−2') + label(598, 187, '14');
        if (!handles.childElementCount) {
          handles.innerHTML = values.map((value, i) => dot(x(value), 42 + i * 22, 'primary handle',
            'tabindex="0" role="slider" aria-label="Observation ' + (i + 1) +
            '" aria-valuemin="-2" aria-valuemax="14" data-point="' + i + '"')).join('');
        }
        for (const [i, handle] of Array.from(handles.children).entries()) {
          handle.setAttribute('cx', x(values[i]));
          handle.setAttribute('aria-valuenow', values[i].toFixed(3));
        }
        result.innerHTML = metrics([['Mean', fmt(data.mean)], ['Population σ', fmt(data.sd)],
          ['μ − σ', fmt(data.mean - data.sd)], ['μ + σ', fmt(data.mean + data.sd)]]);
      }
      dots.addEventListener('pointerdown', event => {
        if (!event.target.matches('[data-point]')) return;
        active = Number(event.target.dataset.point);
        svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener('pointermove', event => {
        if (active === null || !svg.hasPointerCapture(event.pointerId)) return;
        const bounds = svg.getBoundingClientRect();
        values[active] = clamp(fromX((event.clientX - bounds.left) * 640 / bounds.width), -2, 14);
        draw(results);
      });
      svg.addEventListener('lostpointercapture', () => { active = null; });
      dots.addEventListener('keydown', event => {
        const delta = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[event.key];
        if (!delta || !event.target.matches('[data-point]')) return;
        event.preventDefault();
        const i = Number(event.target.dataset.point);
        values[i] = clamp(values[i] + delta, -2, 14);
        draw(results);
      });
    },
    chebyshev(root) {
      controls(root, slider('k', 'Distance from the mean (k standard deviations)', 1, 5, 0.1, 2),
        'Reset distance', (fields, result) => {
          const k = fields.k.valueAsNumber;
          result.innerHTML = metrics([['Minimum inside', percent(1 - 1 / k ** 2)],
            ['Maximum at or beyond the boundary', percent(1 / k ** 2)]]);
        });
    },
    gaussian(root) {
      const fields = slider('mu', 'Mean (μ)', -5, 5, 0.5, 0) + slider('sigma', 'Standard deviation (σ)', 0.5, 3, 0.1, 1) +
        '<label>Probability interval <select name="interval"><option value="1">±1σ</option><option value="2">±2σ</option><option value="3">±3σ</option></select></label>';
      controls(root, fields, 'Reset distribution', (inputs, result) => {
        const mean = inputs.mu.valueAsNumber;
        const sd = inputs.sigma.valueAsNumber;
        const k = Number(inputs.interval.value);
        const area = [0, 68.27, 95.45, 99.73][k];
        result.innerHTML = normalPlot(mean, sd, -15, 15, 0.82, k) +
          metrics([['Variance (σ²)', fmt(sd ** 2)], ['Shaded probability', area + '%'],
            ['Lower bound', fmt(mean - k * sd)], ['Upper bound', fmt(mean + k * sd)]]) +
          '<p>X ∼ 𝒩(' + fmt(mean) + ', ' + fmt(sd ** 2) + ')</p>';
      });
    },
    dataset(root) {
      const list = example.map((value, i) => [
        '<input type="number" step="any" name="value' + i + '" aria-label="Observation ' +
        (i + 1) + '" value="' + value + '">', '<span data-deviation="' + i + '"></span>',
        '<span data-square="' + i + '"></span>'
      ]);
      controls(root, '<label>Variance type <select name="mode"><option value="population">Population (N)</option>' +
        '<option value="sample">Sample (n − 1)</option></select></label>', 'Reset dataset', (fields, result) => {
        const values = example.map((_, i) => fields['value' + i].valueAsNumber);
        const valid = values.every(Number.isFinite);
        const sample = fields.mode.value === 'sample';
        const data = valid ? stats(values, sample) : null;
        const squaresTotal = data && sum(data.squares);
        const populated = data && Number.isFinite(data.variance);
        const note = !valid ? 'Enter a finite number in each of the five observation fields.' :
          !populated ? 'The spread is too large to represent numerically.' :
            'Variance divides the sum of squared deviations by ' + (sample ? 'n − 1 = 4.' : 'N = 5.');
        for (const [i, value] of values.entries()) {
          root.querySelector('[data-deviation="' + i + '"]').textContent = fmt(data?.deviations[i]);
          root.querySelector('[data-square="' + i + '"]').textContent = fmt(data?.squares[i]);
        }
        const residual = data && sum(data.deviations);
        const tolerance = data && Number.EPSILON * sum(values.map(Math.abs)) * 4;
        root.querySelector('[data-deviations-total]').textContent = fmt(data && Math.abs(residual) <= tolerance ? 0 : residual);
        root.querySelector('[data-square-total]').textContent = fmt(squaresTotal);
        result.innerHTML = metrics([['Mean', fmt(data?.mean)], ['Variance', fmt(data?.variance)],
          ['Standard deviation', fmt(data?.sd)]]) + '<p class="ev-note">' + note + '</p>';
      }, table(['Value', 'Deviation', 'Squared deviation'], list, ['Total',
        '<span data-deviations-total></span>', '<span data-square-total></span>']));
    },
    standard(root) {
      root.innerHTML = '<div class="ev-pair"><div><strong>Original · μ = 50, σ = 10</strong>' +
        normalPlot(50, 10, 10, 90, 0.042) + '</div><div><strong>Standardized · μ = 0, σ = 1</strong>' +
        normalPlot(0, 1, -4, 4, 0.42) + '</div></div><p class="ev-note">Standardization relabels the horizontal scale in units of σ and preserves the shape.</p>';
    },
    z(root) {
      controls(root, slider('value', 'Observation (x)', 0, 100, 1, 70) + slider('mu', 'Mean (μ)', 0, 100, 1, 50) +
        slider('sigma', 'Standard deviation (σ)', 1, 30, 1, 10), 'Reset Z-score', (fields, result) => {
        const value = fields.value.valueAsNumber;
        const mean = fields.mu.valueAsNumber;
        const sd = fields.sigma.valueAsNumber;
        const z = (value - mean) / sd;
        result.innerHTML = metrics([['Z-score', fmt(z)]]) + '<p>z = (' + value + ' − ' + mean + ') ÷ ' + sd +
          ' = ' + fmt(z) + '</p><p>' + (z === 0 ? 'The observation equals the mean.' :
            'The observation is ' + fmt(Math.abs(z)) + ' standard deviations ' +
            (z > 0 ? 'above' : 'below') + ' the mean.') + '</p>';
      });
    },
    batch(root) { normalization(root, false); },
    layer(root) { normalization(root, true); },
    bias(root) {
      controls(root, slider('complexity', 'Model complexity', 0, 10, 0.1, 5), 'Reset complexity', (fields, result) => {
        const complexity = fields.complexity.valueAsNumber;
        const bias = value => 0.8 * (10 - value) ** 2;
        const variance = value => 0.8 * value ** 2;
        const error = value => bias(value) + variance(value) + 10;
        const x = scale(0, 10, 58, 598);
        const y = scale(0, 95, 183, 20);
        const guide = line(x(complexity), 20, x(complexity), 183, 'guide');
        result.innerHTML = plot(line(58, 20, 58, 183) + line(58, 183, 598, 183) + guide +
          [bias, variance, error].map((fn, i) => curve(samples(0, 10, value => [x(value), y(fn(value))]), colors[i]) +
            dot(x(complexity), y(fn(complexity)), colors[i])).join('') +
          label(328, 214, 'Model complexity') + label(52, 23, '95', 'end') + label(52, 186, '0', 'end'),
          'Bias squared, variance, and total expected error by model complexity',
          'Solid blue shows bias², dashed orange shows variance, and navy shows their sum plus irreducible noise of 10.') +
          metrics([['Bias²', fmt(bias(complexity))], ['Variance', fmt(variance(complexity))],
            ['Total expected error', fmt(error(complexity))]]);
      });
    },
    benchmark(root) {
      const modelA = [98, 102, 100, 99, 101];
      const modelB = [60, 140, 80, 120, 100];
      const x = scale(1, 5, 62, 592);
      const y = scale(50, 150, 178, 23);
      controls(root, slider('run', 'Benchmark run', 1, 5, 1, 1), '', (fields, result) => {
        const run = fields.run.valueAsNumber;
        const ticks = [60, 80, 100, 120, 140].map(value =>
          line(62, y(value), 592, y(value), 'guide') + label(54, y(value) + 5, value, 'end')).join('');
        const runs = modelA.map((_, i) => label(x(i + 1), 200, i + 1)).join('');
        const series = [modelA, modelB].map((values, i) =>
          curve(values.map((value, j) => [x(j + 1), y(value)]), colors[i]) +
          dot(x(run), y(values[run - 1]), colors[i])).join('');
        result.innerHTML = plot(ticks + runs + series + label(62, 13, 'ms', 'start') +
          label(327, 225, 'Run'), 'Latency comparison across five runs',
          'Solid blue shows Model A. Dashed orange shows Model B.') +
          metrics([['Model A', modelA[run - 1] + ' ms'], ['Model B', modelB[run - 1] + ' ms']]);
      });
    },
    summary(root) {
      const data = stats(example);
      root.innerHTML = metrics([['Mean (μ)', fmt(data.mean)], ['Population variance (σ²)', fmt(data.variance)],
        ['Population standard deviation (σ)', data.sd.toFixed(3)]]);
    }
  };

  function normalization(root, layer) {
    const matrix = [[1, 2, 3, 4, 5, 6], [3, 1, 4, 1, 5, 9], [2, 7, 1, 8, 2, 8], [5, 3, 5, 8, 9, 7]];
    const count = layer ? matrix.length : matrix[0].length;
    const title = layer ? 'Token row' : 'Feature column';
    controls(root, slider('group', title, 1, count, 1, 1), '', (fields, result) => {
      const index = fields.group.valueAsNumber - 1;
      const values = layer ? matrix[index] : matrix.map(row => row[index]);
      const data = stats(values);
      const cells = matrix.map((row, i) => row.map((value, j) => {
        const x = 151 + j * 70;
        const y = 42 + i * 39;
        const highlighted = layer ? i === index : j === index;
        return '<rect class="shade ' + (highlighted ? 'primary' : 'tertiary') + '" x="' + x + '" y="' + y +
          '" width="62" height="32" rx="4"/>' + label(x + 31, y + 22, value);
      }).join('')).join('');
      result.innerHTML = plot(cells +
        matrix.map((_, i) => label(139, 64 + i * 39, 'Token ' + (i + 1), 'end')).join('') +
        matrix[0].map((_, i) => label(182 + i * 70, 30, 'F' + (i + 1))).join(''),
      title + ' selected in a four-by-six activation matrix',
      layer ? 'Layer normalization computes statistics across the highlighted token’s features.' :
        'In this illustrative batch, batch normalization computes statistics across the examples for the selected feature.', 205) +
      metrics([['Group mean', fmt(data.mean)], ['Group variance', fmt(data.variance)]]) +
      table(['Input', 'Normalized (ε = 0.00001)'], values.map(value =>
        [value, fmt((value - data.mean) / Math.sqrt(data.variance + 0.00001))]));
    });
  }

  for (const lesson of document.querySelectorAll('.ev-lesson')) {
    for (const root of lesson.querySelectorAll('[data-widget]')) widgets[root.dataset.widget]?.(root);
  }
})();
