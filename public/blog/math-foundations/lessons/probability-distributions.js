(() => {
  'use strict';

  function binomialMass(n, p) {
    const mass = [(1 - p) ** n];
    for (let k = 1; k <= n; k++) {
      mass.push(mass[k - 1] * (n - k + 1) / k * p / (1 - p));
    }
    return mass;
  }

  const density = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

  function normalTail(z) {
    // Rational approximation to erfc for z >= 0. Keep tails separate to avoid subtracting from 1.
    const x = z / Math.SQRT2;
    const t = 1 / (1 + x / 2);
    const polynomial = -1.26551223 + t * (1.00002368 + t * (0.37409196 +
      t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 +
      t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))));
    return z === 0 ? 0.5 : t * Math.exp(-x * x + polynomial) / 2;
  }

  const normalCDF = (z) => z < 0 ? normalTail(-z) : 1 - normalTail(z);
  const samples = (from, to, fn, steps = 180) => Array.from({ length: steps + 1 }, (_, i) => {
    const x = from + (to - from) * i / steps;
    return [x, fn(x)];
  });
  const decimal = (n) => Number(n.toFixed(3)).toString();
  const percent = (p) => p > 0 && p < 0.00005 ? '<0.005%' : (100 * p).toFixed(2) + '%';

  function draw(canvas, { min, max, top, axis, bars, selected, points, shade, integer }) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 80 || height < 80) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / width, canvas.height / height);
    const variables = getComputedStyle(canvas);
    const color = (name) => variables.getPropertyValue('--pd-' + name).trim();
    const left = 44;
    const right = width - 18;
    const upper = 29;
    const bottom = height - 33;
    const px = (x) => left + (x - min) / (max - min) * (right - left);
    const py = (y) => bottom - y / top * (bottom - upper);
    const path = (coordinates) => {
      ctx.beginPath();
      coordinates.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)));
    };

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = color('ink');
    ctx.fillText(axis, left, 16);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = color('line');
    for (let i = 0; i <= 4; i++) {
      const value = top * i / 4;
      path([[min, value], [max, value]]);
      ctx.stroke();
      ctx.fillText(decimal(value), left - 6, py(value));
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const divisions = Math.max(2, Math.floor((right - left) / 48));
    const tickStep = Math.max(1, Math.ceil((max - min - 1) / divisions));
    const ticks = integer
      ? Array.from({ length: Math.floor((Math.floor(max) - Math.ceil(min)) / tickStep) + 1 },
        (_, i) => Math.ceil(min) + i * tickStep)
      : samples(min, max, () => 0, divisions).map(([x]) => x);
    for (const tick of ticks) ctx.fillText(decimal(tick), px(tick), bottom + 7);
    ctx.textAlign = 'right';
    ctx.fillText('x', right, height - 13);

    if (bars) {
      const barWidth = (px(1) - px(0)) * 0.68;
      bars.forEach((value, k) => {
        ctx.fillStyle = k === selected || selected === undefined ? color('accent') : color('fill');
        ctx.fillRect(px(k) - barWidth / 2, py(value), barWidth, bottom - py(value));
      });
    }
    if (shade?.length) {
      path([[shade[0][0], 0], ...shade, [shade.at(-1)[0], 0]]);
      ctx.closePath();
      ctx.fillStyle = color('fill');
      ctx.fill();
    }
    if (points) {
      path(points);
      ctx.strokeStyle = color('accent');
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  function init(lesson) {
    const binomial = lesson.querySelector('[data-pd-demo="binomial"]');
    const gaussian = lesson.querySelector('[data-pd-demo="gaussian"]');
    const chart = (name) => lesson.querySelector('[data-chart="' + name + '"]');
    const read = (form, name) => form.elements[name].valueAsNumber;
    const display = (form, values, result) => {
      for (const [name, value] of Object.entries(values)) {
        form.querySelector('[data-value="' + name + '"]').textContent = value;
      }
      form.querySelector('output').value = result;
    };

    function renderBinomial() {
      const n = read(binomial, 'n');
      const p = read(binomial, 'p');
      binomial.elements.k.max = n;
      const k = read(binomial, 'k');
      const mass = binomialMass(n, p);
      const probability = percent(mass[k]);
      const result = 'P(X = ' + k + ') = ' + probability + ' · Expected heads ' + decimal(n * p);
      display(binomial, { n, p: p.toFixed(2), k }, result);

      const domain = { min: -.5, max: n + .5, integer: true };
      const pmf = chart('binomial');
      pmf.setAttribute('aria-label', 'Binomial probability mass. ' + result + '.');
      draw(pmf, { ...domain, top: Math.ceil(Math.max(...mass) * 10) / 10,
        axis: 'Probability mass', bars: mass, selected: k });
      let cumulative = 0;
      const steps = [[domain.min, 0]];
      mass.forEach((value, x) => {
        steps.push([x, cumulative]);
        cumulative = x === n ? 1 : Math.min(1, cumulative + value);
        steps.push([x, cumulative]);
      });
      steps.push([domain.max, 1]);
      const cdf = chart('binomial-cdf');
      cdf.setAttribute('aria-label', 'Binomial CDF. P(X at most ' + k + ') = ' +
        percent(steps[k * 2 + 2][1]) + '.');
      draw(cdf, { ...domain, top: 1, axis: 'Cumulative probability', points: steps });
    }

    function renderGaussian() {
      const mu = read(gaussian, 'mu');
      const sigma = read(gaussian, 'sigma');
      const a = read(gaussian, 'a');
      const b = read(gaussian, 'b');
      const z = (x) => (x - mu) / sigma;
      const f = (x) => density(z(x)) / sigma;
      const cdf = (x) => normalCDF(z(x));
      const probability = a >= mu ? normalTail(z(a)) - normalTail(z(b)) : cdf(b) - cdf(a);
      const result = 'P(' + a + ' ≤ X ≤ ' + b + ') ≈ ' + percent(probability);
      display(gaussian, { mu, sigma, a, b }, result);
      const min = Math.min(a - .25, mu - 4 * sigma);
      const max = Math.max(b + .25, mu + 4 * sigma);
      const pdfChart = chart('gaussian');
      pdfChart.setAttribute('aria-label', 'Gaussian density. Shaded interval. ' + result + '.');
      draw(pdfChart, { min, max, top: f(mu) * 1.12, axis: 'Probability density',
        points: samples(min, max, f, 320), shade: a < b ? samples(a, b, f, 320) : [] });
      const cdfChart = chart('gaussian-cdf');
      cdfChart.setAttribute('aria-label', 'Gaussian CDF. F(' + a + ') = ' +
        percent(cdf(a)) + ' and F(' + b + ') = ' + percent(cdf(b)) + '.');
      draw(cdfChart, { min, max, top: 1, axis: 'Cumulative probability', points: samples(min, max, cdf, 320) });
    }

    function renderExamples() {
      draw(chart('bernoulli'), { min: -.5, max: 1.5, top: .8, axis: 'Probability mass',
        bars: [.65, .35], integer: true });
      const poisson = [Math.exp(-4)];
      for (let k = 1; k <= 12; k++) poisson.push(poisson[k - 1] * 4 / k);
      draw(chart('poisson'), { min: -.5, max: 12.5, top: .24, axis: 'Probability mass',
        bars: poisson, integer: true });
      draw(chart('uniform'), { min: -1, max: 5, top: .32, axis: 'Probability density',
        points: [[-1, 0], [0, 0], [0, .25], [4, .25], [4, 0], [5, 0]] });
      draw(chart('exponential'), { min: 0, max: 10, top: .56, axis: 'Probability density',
        points: samples(0, 10, (x) => .5 * Math.exp(-.5 * x)) });
    }

    binomial.hidden = false;
    gaussian.hidden = false;
    binomial.addEventListener('input', renderBinomial);
    gaussian.addEventListener('input', ({ target }) => {
      if (read(gaussian, 'a') > read(gaussian, 'b')) {
        gaussian.elements[target.name === 'a' ? 'b' : 'a'].value = target.value;
      }
      renderGaussian();
    });

    // Restore the original k limit before the browser resets the slider values.
    binomial.addEventListener('reset', () => {
      binomial.elements.k.max = binomial.elements.n.defaultValue;
      requestAnimationFrame(renderBinomial);
    });
    gaussian.addEventListener('reset', () => requestAnimationFrame(renderGaussian));

    const render = () => {
      renderBinomial();
      renderGaussian();
      renderExamples();
    };
    render();
    new ResizeObserver(render).observe(lesson);
    window.addEventListener('ui:change', render);   // colour or Light/Dark changed (ui.js)
  }

  document.querySelectorAll('.pd-lesson').forEach(init);
})();
