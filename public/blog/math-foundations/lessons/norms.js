'use strict';

for (const lesson of document.querySelectorAll('[data-norms-lesson]')) {
  const find = selector => lesson.querySelector(selector);
  const control = name => find(`[data-input="${name}"]`);
  const update = (name, value) => { find(`[data-value="${name}"]`).textContent = value; };
  const matrix = [...lesson.querySelectorAll('[data-matrix]')];
  const format = value => String(Number(value.toPrecision(6))).replaceAll('-', '−');
  const originals = [-1.6, -.35, .55, 1.25];

  function vector() {
    const x = control('x').valueAsNumber;
    const y = control('y').valueAsNumber;
    const l1 = Math.abs(x) + Math.abs(y);
    const l2 = Math.hypot(x, y);
    update('x', format(x));
    update('y', format(y));
    update('l1', format(l1));
    update('l2', format(l2));
    update('l1-detail', `|${format(x)}| + |${format(y)}|`);
    update('l2-detail', `√((${format(x)})² + (${format(y)})²)`);

    draw('vector', [-6.25, 6.25, -5.9, 5.9], true, (plot, colors) => {
      plot.line([[0, 0], [x, 0], [x, y]], colors.l1, [7, 5], 5);
      plot.line([[0, 0], [x, y]], colors.l2);
      plot.dot(x, y, colors.accent);
      plot.label(`(${format(x)}, ${format(y)})`, x, y, x < 0 ? 8 : -8, y < 0 ? -9 : 15, x < 0 ? 'left' : 'right');
    });
    find('[data-plot="vector"]').ariaLabel = `Paths from the origin to (${x}, ${y}). Manhattan length ${format(l1)}. Euclidean length ${format(l2)}.`;
  }

  function boundary(p) {
    if (p === 1) return [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];
    if (p === Infinity) return [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]];
    return Array.from({ length: 241 }, (_, index) => {
      const t = 2 * Math.PI * index / 240;
      const x = Math.cos(t);
      const y = Math.sin(t);
      const radius = (Math.abs(x) ** p + Math.abs(y) ** p) ** (-1 / p);
      return [radius * x, radius * y];
    });
  }

  function ball() {
    const p = Number(control('p').value);
    const rule = p === Infinity ? 'max(|x₁|, |x₂|) ≤ 1'
      : p === 1 ? '|x₁| + |x₂| ≤ 1' : `|x₁|^${p} + |x₂|^${p} ≤ 1`;
    update('ball-rule', rule);
    draw('ball', [-1.4, 1.4, -1.3, 1.3], true, (plot, colors) => {
      plot.line(boundary(p), colors.accent, [], 3, true);
      if (p !== 1) plot.line(boundary(1), colors.l1, [6, 4], 1.5);
      if (p !== 2) plot.line(boundary(2), colors.l2, [2, 4], 1.5);
      plot.label('1', 1, 0, 0, 16);
      plot.label('1', 0, 1, -9, -4, 'right');
    });
    find('[data-plot="ball"]').ariaLabel = `Unit ball for p = ${p === Infinity ? 'infinity' : p}. Boundary and interior satisfy ${rule}.`;
  }

  function calculateMatrix() {
    const values = matrix.map(input => input.valueAsNumber);
    if (!values.every(Number.isFinite)) {
      update('matrix-detail', 'Enter a finite number in each cell.');
      update('sum', '—');
      update('frobenius', '—');
      return;
    }
    const squares = values.map(value => value ** 2);
    const sum = squares.reduce((total, square) => total + square, 0);
    const norm = Math.hypot(...values);
    if (Number.isFinite(sum) && squares.every((square, index) => square !== 0 || values[index] === 0)) {
      update('matrix-detail', `√(${squares.map(format).join(' + ')})`);
      update('sum', format(sum));
    } else {
      update('matrix-detail', 'The norm uses a scaled calculation for these entries.');
      update('sum', 'Outside numeric range');
    }
    update('frobenius', Number.isFinite(norm) ? format(norm) : 'Outside numeric range');
  }

  function regularization() {
    const lambda = control('lambda').valueAsNumber;
    update('lambda', format(lambda));
    const weights = originals.map(a => [a, Math.sign(a) * Math.max(Math.abs(a) - lambda, 0), a / (1 + 2 * lambda)]);
    const rows = weights.map((values, index) => {
      const row = document.createElement('tr');
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = `w${index + 1}`;
      row.append(heading);
      for (const value of values) row.insertCell().textContent = format(value);
      return row;
    });
    find('[data-weight-rows]').replaceChildren(...rows);

    draw('penalty', [-2.4, 2.4, -.6, 9.5], false, (plot, colors) => {
      const samples = Array.from({ length: 161 }, (_, index) => -2 + index / 40);
      for (const tick of [2, 4, 6, 8]) {
        plot.line([[-2, tick], [2, tick]], colors.grid, [], 1);
        plot.label(String(tick), 0, tick, -6, -4, 'right');
      }
      plot.line(samples.map(w => [w, lambda * w ** 2]), colors.l2, [], 5);
      plot.line(samples.map(w => [w, lambda * Math.abs(w)]), colors.l1, [7, 5]);
      plot.label('Penalty', 0, 9, 7, 0, 'left');
      plot.label('w', 2.2, 0, 0, 16);
    });
    draw('weights', [-.65, 3.65, -2.05, 2.05], false, (plot, colors) => {
      const palette = [colors.muted, colors.l1, colors.l2];
      weights.forEach((group, index) => {
        group.forEach((value, series) => {
          const x = index + (series - 1) * .22;
          plot.bar(x, value, .17, palette[series]);
        });
        plot.label(`w${index + 1}`, index, -1.95);
      });
      plot.label('+1', -.5, 1);
      plot.label('−1', -.5, -1);
    }, false);
  }

  function draw(name, domain, equal, render, verticalAxis = true) {
    const canvas = find(`[data-plot="${name}"]`);
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas.getBoundingClientRect();
    if (!ctx || !width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(canvas.width / width, canvas.height / height);

    const styles = getComputedStyle(lesson);
    const colors = Object.fromEntries(['ink', 'muted', 'grid', 'rule', 'accent', 'l1', 'l2']
      .map(name => [name, styles.getPropertyValue(`--${name}`).trim()]));
    const [left, right, bottom, top] = domain;
    const sx = (width - 26) / (right - left);
    const sy = (height - 24) / (top - bottom);
    const xScale = equal ? Math.min(sx, sy) : sx;
    const yScale = equal ? Math.min(sx, sy) : sy;
    const px = x => width / 2 + (x - (left + right) / 2) * xScale;
    const py = y => height / 2 - (y - (bottom + top) / 2) * yScale;

    const plot = {
      line(points, color, dash = [], thickness = 3, fill = false) {
        ctx.beginPath();
        points.forEach(([x, y], index) => {
          if (index === 0) ctx.moveTo(px(x), py(y));
          else ctx.lineTo(px(x), py(y));
        });
        if (fill) {
          ctx.closePath();
          ctx.save();
          ctx.globalAlpha = .14;
          ctx.fillStyle = color;
          ctx.fill();
          ctx.restore();
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = thickness;
        ctx.lineJoin = 'round';
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      },
      label(text, x, y, dx = 0, dy = 0, align = 'center') {
        ctx.fillStyle = colors.ink;
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = align;
        ctx.fillText(text, px(x) + dx, py(y) + dy);
      },
      dot(x, y, color) {
        ctx.beginPath();
        ctx.arc(px(x), py(y), 4, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      },
      bar(x, value, breadth, color) {
        ctx.fillStyle = color;
        ctx.fillRect(px(x - breadth / 2), Math.min(py(0), py(value)), breadth * xScale,
          Math.max(2, Math.abs(value * yScale)));
      }
    };
    if (name === 'vector') {
      for (let tick = -5; tick <= 5; tick++) {
        if (tick === 0) continue;
        plot.line([[tick, -5], [tick, 5]], colors.grid, [], 1);
        plot.line([[-5, tick], [5, tick]], colors.grid, [], 1);
      }
    }
    plot.line([[left, 0], [right, 0]], colors.rule, [], 1);
    if (verticalAxis) plot.line([[0, bottom], [0, top]], colors.rule, [], 1);
    if (equal) {
      plot.label('x₁', right, 0, 0, 15, 'right');
      plot.label('x₂', 0, top, 7, 9, 'left');
    }
    render(plot, colors);
  }

  function renderPlots() {
    vector();
    ball();
    regularization();
  }

  for (const name of ['x', 'y']) control(name).addEventListener('input', vector);
  control('p').addEventListener('change', ball);
  control('lambda').addEventListener('input', regularization);
  matrix.forEach(input => input.addEventListener('input', calculateMatrix));
  find('[data-reset="vector"]').addEventListener('click', () => {
    for (const name of ['x', 'y']) control(name).value = control(name).defaultValue;
    vector();
  });
  find('[data-reset="matrix"]').addEventListener('click', () => {
    matrix.forEach(input => { input.value = input.defaultValue; });
    calculateMatrix();
  });

  new ResizeObserver(renderPlots).observe(lesson, { box: 'content-box' });
  window.addEventListener('ui:change', renderPlots);   // colour or Light/Dark changed (ui.js)
  calculateMatrix();
  renderPlots();
}
