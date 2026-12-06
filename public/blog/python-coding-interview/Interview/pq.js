/* Python Coding Interview: copy buttons, open/close all answers, practice tracker,
   iteration stepper (Part 2) and algorithm visualizer (Part 1). No globals. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const make = (tag, props = {}, text) => {
    const node = Object.assign(document.createElement(tag), props);
    if (text != null) node.textContent = text;
    return node;
  };

  async function copy(text, button) {
    const original = button.textContent;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const area = make('textarea', { value: text });
      document.body.append(area); area.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      area.remove();
    }
    button.textContent = ok ? 'Copied ✓' : 'Copy failed';
    setTimeout(() => { button.textContent = original; }, 1400);
  }

  // Copy button in every code bar
  for (const bar of document.querySelectorAll('.pq-code-bar')) {
    const pre = bar.parentElement.querySelector('pre');
    const button = make('button', { type: 'button' }, 'Copy');
    button.setAttribute('aria-label', 'Copy code');
    button.addEventListener('click', () => copy(pre.textContent, button));
    bar.append(button);
  }

  // Open / close all answers
  const answers = [...document.querySelectorAll('details.pq-answer')];
  $('pq-open-all')?.addEventListener('click', () => answers.forEach(d => { d.open = true; }));
  $('pq-close-all')?.addEventListener('click', () => answers.forEach(d => { d.open = false; }));

  // Practice tracker, saved per page in this browser
  const boxes = [...document.querySelectorAll('input[data-question]')];
  if (boxes.length && $('pq-progress')) {
    const KEY = document.body.dataset.pqKey || 'python-interview-practised';
    const done = new Set();
    const storageFailed = () => { if ($('pq-storage')) $('pq-storage').hidden = false; };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { storageFailed(); } };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) saved.filter(Number.isInteger).forEach(n => done.add(n));
    } catch { storageFailed(); }
    const update = () => {
      $('pq-progress').value = done.size;
      $('pq-progress').max = boxes.length;
      $('pq-count').textContent = done.size + ' of ' + boxes.length + ' practised';
    };
    for (const box of boxes) {
      const n = Number(box.dataset.question);
      const card = box.closest('.pq-q');
      box.checked = done.has(n);
      card.dataset.done = String(box.checked);
      box.addEventListener('change', () => {
        box.checked ? done.add(n) : done.delete(n);
        card.dataset.done = String(box.checked);
        save(); update();
      });
    }
    $('pq-reset')?.addEventListener('click', () => {
      done.clear();
      boxes.forEach(b => { b.checked = false; b.closest('.pq-q').dataset.done = 'false'; });
      save(); update();
    });
    update();
  }

  // Iteration stepper: one iteration visible at a time
  for (const steps of document.querySelectorAll('.pq-steps')) {
    const panels = [...steps.querySelectorAll(':scope > .pq-step')];
    const setup = steps.parentElement.querySelector('[data-setup] pre');
    const nav = make('div', { className: 'pq-steps-nav' });
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', steps.dataset.kind === 'versions' ? 'Modifications' : 'Iterations');
    const tabs = [];
    let current = 0;
    const show = i => {
      current = i;
      panels.forEach((p, k) => { p.hidden = k !== i; });
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.setAttribute('aria-pressed', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    };
    panels.forEach((panel, i) => {
      panel.setAttribute('role', 'tabpanel');
      const tab = make('button', { type: 'button', id: panel.id + '-tab' }, panel.dataset.tab || 'Iteration ' + (i + 1));
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', () => show(i));
      tab.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = (current + (e.key === 'ArrowRight' ? 1 : -1) + panels.length) % panels.length;
        show(next); tabs[next].focus();
      });
      tabs.push(tab); nav.append(tab);

      const controls = make('div', { className: 'pq-step-controls' });
      const prev = make('button', { type: 'button', disabled: i === 0 }, '← Previous');
      const next = make('button', { type: 'button', disabled: i === panels.length - 1, className: 'pq-primary' }, 'Next modification →');
      prev.addEventListener('click', () => { show(i - 1); tabs[i - 1].focus(); });
      next.addEventListener('click', () => { show(i + 1); tabs[i + 1].focus(); });
      const file = make('button', { type: 'button' }, 'Copy CoderPad file (iterations 1–' + (i + 1) + ')');
      file.addEventListener('click', () => {
        const parts = (setup ? [setup.textContent] : []).concat(panels.slice(0, i + 1).map(p => p.querySelector('pre').textContent));
        copy(parts.join('\n\n\n'), file);
      });
      controls.append(prev, next);
      if (steps.dataset.kind !== 'versions') controls.append(make('span', { className: 'pq-spacer' }), file);
      panel.append(controls);
    });
    steps.prepend(nav);
    show(0);
  }

  // Algorithm visualizer (Part 1)
  if ($('pq-algorithm')) {
    const runningMaximum = values => {
      let best = -Infinity;
      return values.map((value, i) => {
        best = Math.max(best, value);
        return { first: 0, last: i, focus: i, message: 'Read ' + value + '. Maximum so far: ' + best + '.' };
      });
    };
    const binarySearch = (values, target) => {
      const out = [];
      let low = 0, high = values.length - 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2), value = values[mid];
        const action = value === target ? 'Found the target at index ' + mid + '.'
          : value < target ? 'Too small: discard the middle and everything to its left.'
          : 'Too large: discard the middle and everything to its right.';
        out.push({ first: low, last: high, focus: mid, message: 'Target ' + target + '. Range ' + low + '–' + high + ', middle value ' + value + '. ' + action });
        if (value === target) return out;
        if (value < target) low = mid + 1; else high = mid - 1;
      }
      out.push({ first: -1, last: -1, focus: -1, message: 'Target ' + target + ' is not in the list.' });
      return out;
    };
    const slidingWindow = (values, size) => {
      const out = [];
      let sum = 0;
      for (let i = 0; i < size; i++) sum += values[i];
      let best = sum;
      for (let first = 0; first + size <= values.length; first++) {
        const last = first + size - 1;
        if (first > 0) sum += values[last] - values[first - 1];
        best = Math.max(best, sum);
        out.push({ first, last, focus: last, message: 'Window ' + first + '–' + last + ': sum ' + sum + '. Best so far: ' + best + '.' });
      }
      return out;
    };
    const kadane = values => {
      let current = 0, best = -Infinity, first = 0;
      return values.map((value, i) => {
        if (current < 0) first = i;
        current = Math.max(value, current + value);
        best = Math.max(best, current);
        return { first, last: i, focus: i, message: 'Read ' + value + '. Best sum ending here: ' + current + '. Best overall: ' + best + '.' };
      });
    };
    const data = { maximum: [12, 5, 28, 9, 17], binary: [1, 3, 5, 7, 9, 11, 13], window: [2, 1, 5, 1, 3, 2], kadane: [-2, 1, -3, 4, -1, 2, 1, -5, 4] };
    const traces = { maximum: runningMaximum(data.maximum), binary: binarySearch(data.binary, 11), window: slidingWindow(data.window, 3), kadane: kadane(data.kadane) };
    let position = 0;
    const render = () => {
      const key = $('pq-algorithm').value, list = traces[key], state = list[position];
      $('pq-cells').replaceChildren(...data[key].map((value, i) => {
        const cell = make('span', { className: 'pq-cell' }, value);
        cell.classList.toggle('is-active', i >= state.first && i <= state.last);
        cell.classList.toggle('is-focus', i === state.focus);
        return cell;
      }));
      $('pq-step').textContent = 'Step ' + (position + 1) + ' of ' + list.length + '. ' + state.message;
      $('pq-prev').disabled = position === 0;
      $('pq-next').disabled = position === list.length - 1;
    };
    $('pq-prev').addEventListener('click', () => { position--; render(); });
    $('pq-next').addEventListener('click', () => { position++; render(); });
    const restart = () => { position = 0; render(); };
    $('pq-restart').addEventListener('click', restart);
    $('pq-algorithm').addEventListener('change', restart);
    render();
  }
})();
