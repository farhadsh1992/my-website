(() => {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const create = (tag, attrs, parent, text) => {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  };
  const labels = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });

  for (const demo of document.querySelectorAll('.prl-demo')) {
    const model = JSON.parse(demo.querySelector('script[type="application/json"]').textContent);
    const graph = demo.querySelector('svg');
    const range = demo.querySelector('input');
    const play = demo.querySelector('.prl-play');
    const value = demo.querySelector('.prl-value');
    const detail = demo.querySelector('.prl-detail');
    const legend = demo.querySelector('.prl-legend');
    const [x0, x1, y0, y1] = model.bounds;
    const left = 62, right = 550, top = 36, bottom = 242;
    const sx = x => left + (x - x0) * (right - left) / (x1 - x0);
    const sy = y => bottom - (y - y0) * (bottom - top) / (y1 - y0);
    let timer;

    function draw(index) {
      const frame = model.frames[index];
      range.value = index;
      range.setAttribute('aria-valuetext', frame.value);
      value.textContent = frame.value;
      detail.textContent = frame.detail;
      graph.replaceChildren();
      legend.replaceChildren();
      create('title', {}, graph, model.title);
      create('desc', {}, graph, model.xlabel + ' by ' + model.ylabel + '. ' + frame.detail);
      const defs = create('defs', {}, graph);
      const clip = create('clipPath', { id: 'prl-plot-clip' }, defs);
      create('rect', { x: left, y: top-4, width: right-left, height: bottom-top+8 }, clip);

      for (let i = 0; i <= 4; i++) {
        const y = y0 + (y1-y0)*i/4;
        const pos = sy(y);
        create('line', { x1:left, x2:right, y1:pos, y2:pos, class:'prl-grid' }, graph);
        create('text', { x:left-7, y:pos+4, 'text-anchor':'end' }, graph, labels.format(y));
      }
      const ticks = model.ticks ? Object.entries(model.ticks) :
        Array.from({length:5}, (_, i) => {
          const x = x0+(x1-x0)*i/4;
          return [x, labels.format(x)];
        });
      for (const [x, label] of ticks) {
        create('line', { x1:sx(x), x2:sx(x), y1:top, y2:bottom, class:'prl-grid' }, graph);
        create('text', { x:sx(x), y:bottom+20, 'text-anchor':'middle' }, graph, label);
      }
      create('path', { d:'M' + left + ' ' + top + 'V' + bottom + 'H' + right, class:'prl-axis' }, graph);
      create('text', { x:left, y:17, class:'prl-axis-label' }, graph, model.ylabel);
      create('text', { x:(left+right)/2, y:bottom+45, 'text-anchor':'middle', class:'prl-axis-label' }, graph, model.xlabel);
      const marks = create('g', { 'clip-path':'url(#prl-plot-clip)' }, graph);
      const bars = frame.series.find(s => s.kind === 'bar');
      const count = bars ? bars.xy.length : 0;
      const width = count > 1 ? Math.min(42, Math.abs(sx(bars.xy[1][0])-sx(bars.xy[0][0]))*.65) : 25;
      const base = sy(Math.max(0, y0));

      frame.series.forEach((series, i) => {
        const tone = 'prl-tone-' + i;
        const key = document.createElement('li');
        key.className = tone + ' prl-key-' + series.kind;
        key.textContent = series.label;
        legend.append(key);
        if (series.kind === 'line') {
          const d = series.xy.map(([x, y], at) => (at === 0 ? 'M' : 'L') + sx(x) + ',' + sy(y)).join('');
          create('path', { d, class:'prl-stroke ' + tone }, marks);
        } else {
          for (const [x, y] of series.xy) {
            if (series.kind === 'dot') {
              create('circle', { cx:sx(x), cy:sy(y), r:4, class:'prl-mark ' + tone }, marks);
            } else if (sy(y) < base) {
              create('rect', { x:sx(x)-width/2, y:sy(y), width, height:base-sy(y), rx:2, class:'prl-mark ' + tone }, marks);
            }
          }
        }
      });
    }

    function pause() {
      window.clearInterval(timer);
      timer = undefined;
      play.textContent = 'Play animation';
      play.setAttribute('aria-pressed', 'false');
      detail.setAttribute('aria-live', 'polite');
    }

    range.addEventListener('input', () => {
      pause();
      draw(Number(range.value));
    });
    play.addEventListener('click', () => {
      if (timer !== undefined) {
        pause();
        return;
      }
      const last = model.frames.length-1;
      let index = Number(range.value);
      if (index >= last) index = -1;
      play.textContent = 'Pause animation';
      play.setAttribute('aria-pressed', 'true');
      detail.setAttribute('aria-live', 'off');
      timer = window.setInterval(() => {
        draw(++index);
        if (index >= last) pause();
      }, 520);
    });
    draw(model.start);
  }

  for (const button of document.querySelectorAll('[data-prl-copy]')) {
    const source = button.closest('.prl-copy-area').querySelector('.prl-source');
    const status = button.closest('.prl-copy-area').querySelector('.prl-copy-status');
    button.addEventListener('click', async () => {
      const content = source.textContent.trim();
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(content);
        } else {
          const field = document.createElement('textarea');
          field.value = content;
          field.className = 'prl-clipboard';
          document.body.append(field);
          try {
            field.select();
            if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
          } finally {
            field.remove();
          }
        }
        status.textContent = 'Copied.';
      } catch {
        const details = source.closest('details');
        if (details) details.open = true;
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(source);
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Selected for manual copying.';
      }
      button.focus();
    });
  }
})();
