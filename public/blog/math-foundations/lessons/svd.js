(() => {
  'use strict';

  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  const fmt = value => number.format(value);
  const spectrum = [12, 8, 5.5, 3.6, 2.8, 1.8, 1.2, 0.8, 0.5, 0.2];
  const energy = values => values.reduce((sum, value) => sum + value ** 2, 0);
  const rotate = ([x, y], degrees) => {
    const angle = degrees * Math.PI / 180;
    return [
      Math.cos(angle) * x - Math.sin(angle) * y,
      Math.sin(angle) * x + Math.cos(angle) * y
    ];
  };

  function geometry(widget, fields) {
    const first = fields.s1.valueAsNumber;
    fields.s2.max = first;
    const second = fields.s2.valueAsNumber;
    const stage = fields.stage.selectedIndex;
    const transform = point => {
      if (stage === 0) return point;
      const [x, y] = rotate(point, fields.inputAngle.valueAsNumber);
      if (stage === 1) return [x, y];
      const scaled = [first * x, second * y];
      return stage === 2 ? scaled : rotate(scaled, fields.outputAngle.valueAsNumber);
    };
    const screen = ([x, y]) => [180 + 48 * x, 180 - 48 * y];
    const points = Array.from({ length: 129 }, (_, index) => {
      const t = index * Math.PI / 64;
      return screen(transform([Math.cos(t), Math.sin(t)])).map(value => value.toFixed(3));
    });
    widget.querySelector('[data-shape]').setAttribute('d', 'M' + points.join(' L') + ' Z');
    for (const [selector, vector] of [['[data-x]', [1, 0]], ['[data-y]', [0, 1]]]) {
      const [x, y] = screen(transform(vector));
      const line = widget.querySelector(selector);
      line.setAttribute('x2', x);
      line.setAttribute('y2', y);
    }
    const [x, y] = screen(transform([1, 0]));
    const dot = widget.querySelector('[data-dot]');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    const rank = Number(first > 0) + Number(second > 0);
    return `Final matrix A · rank ${rank} · Frobenius norm ${fmt(Math.hypot(first, second))}`;
  }

  function truncation(widget, fields) {
    const rank = fields.rank.valueAsNumber;
    const bars = widget.querySelector('[data-bars]');
    if (!bars.children.length) {
      spectrum.forEach(value => {
        const bar = document.createElement('div');
        bar.className = 'svd-bar';
        bar.style.setProperty('--size', `${100 * value / spectrum[0]}%`);
        const fill = document.createElement('i');
        fill.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.textContent = fmt(value);
        bar.append(fill, label);
        bars.append(bar);
      });
    }
    Array.from(bars.children).forEach((bar, index) => {
      const retained = index < rank;
      bar.toggleAttribute('data-kept', retained);
      bar.title = `σ${index + 1} = ${spectrum[index]} · ${retained ? 'retained' : 'discarded'}`;
    });
    const retained = energy(spectrum.slice(0, rank)) / energy(spectrum);
    return `Retained squared Frobenius energy: ${fmt(100 * retained)}%\nFrobenius error: ${fmt(Math.sqrt(energy(spectrum.slice(rank))))}\nSpectral error: ${fmt(spectrum[rank] ?? 0)}`;
  }

  function storage(widget, fields) {
    const dimensions = [fields.rows, fields.cols];
    const [rows, cols] = dimensions.map(field => field.valueAsNumber);
    const valid = dimensions.every(field => field.validity.valid && Number.isInteger(field.valueAsNumber));
    const comparison = widget.querySelector('[data-comparison]');
    comparison.hidden = !valid;
    fields.rank.disabled = !valid;
    if (!valid) return 'Enter two whole dimensions from 1 to 1,000,000.';
    fields.rank.max = Math.min(rows, cols);

    const image = widget.dataset.widget === 'image';
    const original = rows * cols;
    const factorized = fields.rank.valueAsNumber * (rows + cols + Number(image));
    const largest = Math.max(original, factorized);
    comparison.querySelectorAll('i').forEach((bar, index) => {
      bar.style.setProperty('--size', `${100 * [original, factorized][index] / largest}%`);
    });

    const unit = image ? 'values' : 'parameters';
    const mib = count => (count * Number(fields.bits.value) / (8 * 2 ** 20)).toPrecision(4);
    const estimate = count => image ? '' : ` (${mib(count)} MiB)`;
    const reduction = 100 * (original - factorized) / original;
    const change = reduction < 0
      ? `Increase: ${fmt(-reduction)}%`
      : `Reduction: ${fmt(reduction)}%`;
    return `Original: ${fmt(original)} ${unit}${estimate(original)}\nFactorized: ${fmt(factorized)} ${unit}${estimate(factorized)}\nOriginal ÷ factorized: ${(original / factorized).toPrecision(4)}× · ${change}`;
  }

  function init(root) {
    if (root.hasAttribute('data-svd-ready')) return;
    root.setAttribute('data-svd-ready', '');
    const theme = root.querySelector('[data-theme-select]');
    if (theme) {
      try {
        const saved = localStorage.getItem('svd-lesson-theme');
        if (['system', 'light', 'dark'].includes(saved)) theme.value = saved;
      } catch {
        // Embedded documents may block local storage.
      }
      root.dataset.theme = theme.value;
      theme.addEventListener('change', () => {
        root.dataset.theme = theme.value;
        try {
          localStorage.setItem('svd-lesson-theme', theme.value);
        } catch {
          // The theme remains available for the current page.
        }
      });
    }

    const renderers = { geometry, truncation, image: storage, neural: storage };
    root.querySelectorAll('[data-widget]').forEach(widget => {
      const inputs = Array.from(widget.querySelectorAll('input, select'));
      const fields = Object.fromEntries(inputs.map(field => [field.name, field]));
      const initial = inputs.map(field => field.value);
      const render = renderers[widget.dataset.widget];
      if (!render) return;

      function update() {
        widget.querySelector('[data-result]').textContent = render(widget, fields);
        widget.querySelectorAll('[data-value]').forEach(output => {
          const key = output.dataset.value;
          const unit = key.endsWith('Angle') ? '°' : '';
          output.value = fields[key].disabled ? '—' : fields[key].value + unit;
        });
      }
      widget.addEventListener('input', update);
      widget.addEventListener('change', update);
      widget.querySelector('[data-reset]')?.addEventListener('click', () => {
        if (fields.s2) fields.s2.max = initial[inputs.indexOf(fields.s1)];
        inputs.forEach((field, index) => { field.value = initial[index]; });
        update();
      });
      update();
    });
  }

  window.SVDLesson = Object.freeze({ init });
  document.querySelectorAll('[data-svd]').forEach(init);
})();
