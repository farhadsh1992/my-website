'use strict';

const trainingValues = Object.freeze([10, 20, 30, 40, 50]);

function standardize(values, observation) {
  const mean = values.reduce((total, value) => total + value, 0) / values.length;
  const variance = values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length;
  const sd = Math.sqrt(variance);
  return { mean, sd, z: (observation - mean) / (sd || 1) };
}

function targetAccuracy(baseline, coverage) {
  const leaked = coverage + (1 - coverage / 100) * baseline;
  return { leaked, gain: leaked - baseline };
}

function setupLesson(root) {
  const byId = id => root.querySelector('#' + id);
  const number = id => byId(id).valueAsNumber;
  const write = (id, value) => { byId(id).textContent = value; };
  const decimal = value => value.toFixed(2);
  const document = root.ownerDocument;

  function connect(id, update) {
    const form = byId(id);
    form.addEventListener('input', update);
    form.addEventListener('reset', () => setTimeout(update, 0));
    update();
  }

  function drawPoints(test, clean, pooled) {
    const plot = byId('dl-points');
    const scale = value => 35 + (value / 150) * 570;
    function draw(tag, attributes, label) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      if (label !== undefined) node.textContent = label;
      plot.append(node);
    }

    plot.replaceChildren();
    draw('path', { d: 'M35 88H605', stroke: 'currentColor' });
    for (const tick of [0, 25, 50, 75, 100, 125, 150]) {
      const x = scale(tick);
      draw('path', { d: 'M' + x + ' 84v8', stroke: 'currentColor' });
      draw('text', { x, y: 112, 'text-anchor': 'middle', fill: 'currentColor', 'font-size': 18 }, tick);
    }
    for (const [value, color, dash] of [[clean.mean, 'var(--accent)', 'none'], [pooled.mean, 'var(--dl-warning)', '6 4']]) {
      const x = scale(value);
      draw('line', { x1: x, x2: x, y1: 8, y2: 83, stroke: color, 'stroke-width': 2, 'stroke-dasharray': dash });
    }
    trainingValues.forEach(value => draw('circle', { cx: scale(value), cy: 22, r: 6, fill: 'var(--accent)' }));
    test.forEach((value, index) => draw('rect', {
      x: scale(value) - 6, y: 42 + index * 17, width: 12, height: 12, fill: 'var(--dl-warning)',
    }));
  }

  connect('dl-prep', () => {
    const test = [number('test-a'), number('test-b')];
    const clean = standardize(trainingValues, 50);
    const pooled = standardize([...trainingValues, ...test], 50);
    write('test-a-value', test[0]);
    write('test-b-value', test[1]);
    for (const [group, stats] of [['train', clean], ['pooled', pooled]]) {
      for (const [stat, value] of Object.entries(stats)) write(group + '-' + stat, decimal(value));
    }
    drawPoints(test, clean, pooled);
    write('dl-prep-status', 'Training-only z-score: ' + decimal(clean.z) + '. Pooled z-score: ' + decimal(pooled.z) + '.');
  });

  connect('dl-target', () => {
    const baseline = number('baseline');
    const coverage = number('coverage');
    const { leaked, gain } = targetAccuracy(baseline, coverage);
    write('baseline-value', baseline);
    write('coverage-value', coverage);
    byId('baseline-meter').value = baseline;
    byId('leaked-meter').value = leaked;
    write('dl-target-result', coverage + '% × 100% + ' + (100 - coverage) + '% × ' + baseline
      + '% = ' + decimal(leaked) + '%, a gain of ' + decimal(gain) + ' percentage points.');
  });

  connect('dl-cv', () => {
    const fold = number('fold');
    const trainingFolds = [];
    root.querySelectorAll('[data-fold]').forEach(tile => {
      const tileNumber = Number(tile.dataset.fold);
      const validation = tileNumber === fold;
      tile.dataset.validation = String(validation);
      tile.querySelector('strong').textContent = validation ? 'Validate' : 'Train';
      if (!validation) trainingFolds.push(tileNumber);
    });
    write('fold-value', fold);
    const names = new Intl.ListFormat('en').format(trainingFolds.map(String));
    write('dl-fold-result', 'Fit scaling, PCA and the classifier on folds ' + names + '. Score predictions for fold ' + fold + '.');
  });

  const checks = [...byId('dl-audit').querySelectorAll('input[type="checkbox"]')];
  connect('dl-audit', () => {
    const checked = checks.filter(check => check.checked).length;
    write('dl-audit-status', checked + ' of ' + checks.length + ' checks complete');
  });

  root.querySelectorAll('.dl-copy').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const code = button.parentElement.querySelector('code');
      const status = button.parentElement.querySelector('[role="status"]');
      try {
        await navigator.clipboard.writeText(code.textContent);
        status.textContent = 'Copied';
      } catch {
        const selection = document.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Code selected. Use your keyboard to copy.';
      }
    });
  });
}

if (typeof module === 'object' && module.exports) module.exports = { standardize, targetAccuracy };
if (typeof document !== 'undefined') setupLesson(document.querySelector('.dl-lesson'));
