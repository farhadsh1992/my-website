(() => {
  'use strict';
  const base = [[1,2], [2,4], [3,6], [4,8], [5,10]];
  const inverse = base.map(([x,y]) => [x,12-y]);
  const parabola = [-2,-1,0,1,2].map(x => [x,x*x]);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const mean = values => values[0] + sum(values.map(value => (value-values[0])/values.length));
  const clamp = (value, min, max) => Math.max(min, Math.min(value,max));

  function statistics(rows, sample = false) {
    const n = rows.length;
    const denominator = n - Number(sample);
    if (denominator < 1) return null;
    const mx = mean(rows.map(row => row[0]));
    const my = mean(rows.map(row => row[1]));
    const centered = rows.map(([x,y]) => [x-mx,y-my]);
    const scaleX = centered.reduce((max,[x]) => Math.max(max,Math.abs(x)),0);
    const scaleY = centered.reduce((max,[,y]) => Math.max(max,Math.abs(y)),0);
    const normalized = centered.map(([x,y]) => [scaleX ? x/scaleX : 0, scaleY ? y/scaleY : 0]);
    const xx = sum(normalized.map(([x]) => x*x));
    const yy = sum(normalized.map(([,y]) => y*y));
    const xy = sum(normalized.map(([x,y]) => x*y));
    const sx = Math.sqrt(xx/denominator)*scaleX;
    const sy = Math.sqrt(yy/denominator)*scaleY;
    const covariance = (xy/denominator*scaleX)*scaleY;
    const r = xx && yy ? clamp(xy/Math.sqrt(xx*yy),-1,1) : null;
    return {mx,my,sx,sy,vx:(xx/denominator*scaleX)*scaleX,vy:(yy/denominator*scaleY)*scaleY,covariance,r,
      slope: xx ? xy/xx*scaleY/scaleX : null};
  }

  function parseList(text) {
    const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
    const tokens = text.trim().split(/\s*,\s*|\s+/);
    if (tokens.some(value => !number.test(value) || !Number.isFinite(Number(value)))) {
      throw new Error('Enter finite numbers separated by commas or spaces.');
    }
    return tokens.map(Number);
  }

  function matrix(rows, useCorrelation = false, sample = false) {
    return rows[0].map((_,i) => rows[0].map((__,j) => {
      const moments = statistics(rows.map(row => [row[i],row[j]]),sample);
      return moments?.[useCorrelation ? 'r' : 'covariance'] ?? null;
    }));
  }

  function cosine(a, b) {
    const size = Math.hypot(...a) * Math.hypot(...b);
    return size ? clamp(sum(a.map((value,i) => value*b[i]))/size,-1,1) : null;
  }

  function ranks(values) {
    const ordered = values.map((value,i) => ({value,i})).sort((a,b) => a.value-b.value);
    const result = Array(values.length);
    for (let first = 0; first < ordered.length;) {
      let last = first + 1;
      while (last < ordered.length && ordered[first].value === ordered[last].value) last++;
      for (let k = first; k < last; k++) result[ordered[k].i] = (first+1+last)/2;
      first = last;
    }
    return result;
  }

  function rankMetrics(rows) {
    const x = ranks(rows.map(row => row[0]));
    const y = ranks(rows.map(row => row[1]));
    let concordance = 0, untiedX = 0, untiedY = 0;
    for (let i=0; i<rows.length; i++) {
      for (let j=i+1; j<rows.length; j++) {
        const a = Math.sign(x[i]-x[j]), b = Math.sign(y[i]-y[j]);
        concordance += a*b;
        untiedX += Math.abs(a);
        untiedY += Math.abs(b);
      }
    }
    return {
      pearson: statistics(rows)?.r ?? null,
      spearman: statistics(x.map((value,i) => [value,y[i]]))?.r ?? null,
      kendall: untiedX && untiedY ? concordance/Math.sqrt(untiedX*untiedY) : null
    };
  }

  function principal(rows) {
    const s = statistics(rows,true);
    const radius = Math.hypot((s.vx-s.vy)/2,s.covariance);
    const middle = (s.vx+s.vy)/2;
    const values = [middle+radius,Math.max(0,middle-radius)];
    const angle = Math.atan2(2*s.covariance,s.vx-s.vy)/2;
    const vectors = [[Math.cos(angle),Math.sin(angle)],[-Math.sin(angle),Math.cos(angle)]];
    const projected = rows.map(([x,y]) => vectors.map(([a,b]) => a*(x-s.mx)+b*(y-s.my)));
    const fullRank = values[1] > Number.EPSILON*values[0];
    const whitened = fullRank ? projected.map(row => row.map((value,i) => value/Math.sqrt(values[i]))) : null;
    return {values,vectors,projected,whitened,center:[s.mx,s.my],singular:values.map(v => Math.sqrt(v*(rows.length-1)))};
  }

  function viewMetrics(a,b) {
    const cols = a[0].length;
    const cross = a[0].map((_,i) => b[0].map((__,j) => statistics(a.map((row,k) => [row[i],b[k][j]])).r));
    const offDiagonal = m => sum(m.flatMap((row,i) => row.filter((_,j) => i!==j).map(v => v*v)));
    const diag = sum(cross.map((row,i) => (1-row[i])**2));
    const covA = matrix(a,false,true), covB = matrix(b,false,true);
    const floor = m => sum(m.map((row,i) => Math.max(0,1-Math.sqrt(row[i]+1e-4))))/cols;
    return {
      cross,covA,covB,barlow:cross.flat().includes(null) ? null : diag+.005*offDiagonal(cross),
      agreement:sum(a.map((row,i) => sum(row.map((v,j) => (v-b[i][j])**2))))/a.length,
      variance:floor(covA)+floor(covB), redundancy:(offDiagonal(covA)+offDiagonal(covB))/cols
    };
  }

  if (typeof module !== 'undefined') {
    module.exports = {statistics,parseList,matrix,cosine,rankMetrics,principal,viewMetrics};
  }
  if (typeof document === 'undefined') return;

  const fmt = value => value == null ? 'Undefined' : !Number.isFinite(value) ? 'Out of range' :
    value === 0 ? '0' : String(Number(value.toPrecision(5)));
  const svgNS = 'http://www.w3.org/2000/svg';
  function svgNode(parent, tag, attrs, content) {
    const node = document.createElementNS(svgNS,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    if (content !== undefined) node.textContent = content;
    parent.append(node);
    return node;
  }
  const bounds = values => {
    const low = values.reduce((a,b) => Math.min(a,b),Infinity);
    const high = values.reduce((a,b) => Math.max(a,b),-Infinity);
    const pad = (high-low)*.12 || Math.abs(low)*.1 || 1;
    return [low-pad,high+pad];
  };
  const presets = {
    positive:[[1,2],[2,4],[3,3],[4,6],[5,5],[6,8],[7,7],[8,9]],
    negative:[[1,8],[2,9],[3,6],[4,7],[5,4],[6,5],[7,2],[8,1]],
    uncorrelated:parabola.map(([x,y]) => [x+5,y+3]),
    constant:base.map(([x]) => [x,5])
  };

  function scatter(host, rows, {label='Scatterplot', axes=['X','Y'], fixed, centered=false, fit=false,
    move, vectors=[], origin, equalUnits=false} = {}) {
    const view = {left:72,right:408,top:15,bottom:225};
    const stats = statistics(rows);
    const xDomain = fixed?.[0] ?? bounds(rows.map(row => row[0]));
    const yDomain = fixed?.[1] ?? bounds(rows.map(row => row[1]));
    if (equalUnits) view.right = view.left + view.bottom - view.top;
    const toX = x => view.left+(x-xDomain[0])/(xDomain[1]-xDomain[0])*(view.right-view.left);
    const toY = y => view.bottom-(y-yDomain[0])/(yDomain[1]-yDomain[0])*(view.bottom-view.top);
    const svg = document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 425 280');
    svg.setAttribute('role',move ? 'group' : 'img');
    svg.setAttribute('aria-label',label);
    host.replaceChildren(svg);
    const line = (x1,y1,x2,y2,cls) => svgNode(svg,'line',{x1,y1,x2,y2,class:cls});
    const text = (x,y,content,anchor='middle') => svgNode(svg,'text',{x,y,'text-anchor':anchor},content);
    for (let i=0; i<=4; i++) {
      const x = xDomain[0]+(xDomain[1]-xDomain[0])*i/4;
      const y = yDomain[0]+(yDomain[1]-yDomain[0])*i/4;
      line(toX(x),view.top,toX(x),view.bottom,'cov-gridline');
      line(view.left,toY(y),view.right,toY(y),'cov-gridline');
      text(toX(x),view.bottom+17,fmt(x));
      text(view.left-6,toY(y)+4,fmt(y),'end');
    }
    text((view.left+view.right)/2,267,axes[0]);
    const axisLabel = text(16,120,axes[1]);
    axisLabel.setAttribute('transform','rotate(-90 16 120)');
    if (centered) {
      line(toX(stats.mx),view.top,toX(stats.mx),view.bottom,'cov-axis');
      line(view.left,toY(stats.my),view.right,toY(stats.my),'cov-axis');
      text((toX(stats.mx)+view.right)/2,view.top+18,'+');
      text((view.left+toX(stats.mx))/2,view.top+18,'−');
      text((toX(stats.mx)+view.right)/2,view.bottom-10,'−');
      text((view.left+toX(stats.mx))/2,view.bottom-10,'+');
    }
    const fitLine = fit ? line(0,0,0,0,'cov-fit') : null;
    for (const [i,[dx,dy]] of vectors.entries()) {
      const [x,y] = origin;
      line(toX(x-dx),toY(y-dy),toX(x+dx),toY(y+dy),'cov-fit');
      text(toX(x+dx),toY(y+dy)-6,'PC'+(i+1));
    }
    const dots = rows.map(([x,y],i) => {
      const negative = centered && (x-stats.mx)*(y-stats.my)<0;
      const dot = svgNode(svg,'circle',{r:move ? 9 : 6,class:negative ? 'cov-dot cov-negative' : 'cov-dot'});
      if (move) dot.setAttribute('tabindex','0');
      svgNode(dot,'title',{},'');
      return dot;
    });
    function update() {
      const s = statistics(rows);
      if (fitLine) {
        const candidates = xDomain.map(x => [x,s.my+s.slope*(x-s.mx)]);
        if (s.slope) for (const y of yDomain) candidates.push([s.mx+(y-s.my)/s.slope,y]);
        const inside = candidates.filter(([x,y]) => x>=xDomain[0]-1e-9 && x<=xDomain[1]+1e-9 && y>=yDomain[0]-1e-9 && y<=yDomain[1]+1e-9);
        fitLine.style.display = s.slope === null || inside.length<2 ? 'none' : '';
        if (inside.length>=2) {
          const [a,b] = inside;
          for (const [key,value] of Object.entries({x1:toX(a[0]),y1:toY(a[1]),x2:toX(b[0]),y2:toY(b[1])})) {
            fitLine.setAttribute(key,value);
          }
        }
      }
      dots.forEach((dot,i) => {
        const [x,y] = rows[i];
        const description = 'Point '+(i+1)+': '+fmt(x)+', '+fmt(y)
          +(centered ? ' · centered product '+fmt((x-s.mx)*(y-s.my)) : '');
        dot.querySelector('title').textContent = description;
        if (move) dot.setAttribute('aria-label',description);
        dot.setAttribute('cx',toX(x));
        dot.setAttribute('cy',toY(y));
      });
      if (move) move(s);
    }
    if (move) dots.forEach((dot,i) => {
      function set(x,y) {
        rows[i] = [clamp(x,...xDomain),clamp(y,...yDomain)];
        update();
      }
      dot.addEventListener('pointerdown',event => {
        if (event.button !== 0) return;
        dot.setPointerCapture(event.pointerId);
      });
      dot.addEventListener('pointermove',event => {
        if (!dot.hasPointerCapture(event.pointerId)) return;
        const point = svg.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const local = point.matrixTransform(svg.getScreenCTM().inverse());
        set(xDomain[0]+(local.x-view.left)/(view.right-view.left)*(xDomain[1]-xDomain[0]),
          yDomain[0]+(view.bottom-local.y)/(view.bottom-view.top)*(yDomain[1]-yDomain[0]));
      });
      dot.addEventListener('keydown',event => {
        const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
        if (!direction) return;
        event.preventDefault();
        set(rows[i][0]+direction[0]*.25,rows[i][1]+direction[1]*.25);
      });
    });
    update();
  }

  function table(host, title, labels, values, rowLabels, heat=false, limit) {
    const wrap = document.createElement('div');
    wrap.className = 'cov-scroll';
    const result = document.createElement('table');
    if (heat) result.className = 'cov-heat';
    const caption = result.createCaption();
    caption.textContent = title;
    const head = result.createTHead().insertRow();
    const addHeader = (row,label,scope) => {
      const th = document.createElement('th');
      th.scope = scope;
      th.textContent = label;
      row.append(th);
    };
    if (rowLabels) addHeader(head,'Feature','col');
    labels.forEach(label => addHeader(head,label,'col'));
    const body = result.createTBody();
    const magnitude = limit ?? Math.max(0,...values.flat().filter(Number.isFinite).map(Math.abs));
    values.forEach((valuesRow,i) => {
      const row = body.insertRow();
      if (rowLabels) addHeader(row,rowLabels[i],'row');
      valuesRow.forEach(value => {
        const cell = row.insertCell();
        cell.textContent = fmt(value);
        if (heat && Number.isFinite(value) && magnitude) {
          cell.className = value < 0 ? 'neg' : 'pos';
          cell.style.setProperty('--strength',Math.min(1,Math.abs(value)/magnitude)*43+'%');
        }
      });
    });
    wrap.append(result);
    host.append(wrap);
  }

  const readout = '<output class="cov-readout" aria-live="polite"></output>';
  function info(s) {
    return 'Covariance '+fmt(s.covariance)+' · Pearson r '+fmt(s.r)+
      ' · Variance X '+fmt(s.vx)+' · Variance Y '+fmt(s.vy)+
      ' · SD X '+fmt(s.sx)+' · SD Y '+fmt(s.sy);
  }

  const widgets = {
    quadrants(host) {
      host.innerHTML = '<h5>Products of centered deviations</h5><div></div><p>Axes cross at the data means. The signs show which quadrants contribute positively or negatively. Hover over a point to inspect its product.</p>';
      scatter(host.querySelector('div'),[[1,2],[2,5],[3,1],[4,6],[5,5],[6,3]],{centered:true});
    },
    linear(host) {
      host.innerHTML = '<h5>The five paired observations</h5><div></div>';
      scatter(host.querySelector('div'),base,{fit:true,label:'Five points on Y = 2X'});
    },
    drag(host) {
      host.innerHTML = '<label>Point pattern <select><option value="positive">Positive</option><option value="negative">Negative</option><option value="uncorrelated">Uncorrelated</option><option value="constant">Constant Y</option></select></label><p>Drag any point, or tab to a point and use its arrow keys. The dashed line is the least-squares fit.</p>'+readout+'<div data-plot></div><div class="cov-grid" data-gallery></div>';
      const select = host.querySelector('select');
      const update = () => scatter(host.querySelector('[data-plot]'),presets[select.value].map(row => [...row]),{
        fixed:[[0,10],[0,10]],fit:true,label:'Editable X and Y observations',
        move:s => { host.querySelector('output').textContent = 'Pearson r '+fmt(s.r)+' · slope '+fmt(s.slope); }
      });
      select.addEventListener('change',update);
      update();
      const gallery = host.querySelector('[data-gallery]');
      const patterns = [
        ['Perfect negative',inverse], ['Zero Pearson correlation',parabola], ['Perfect positive',base]
      ];
      for (const [label,rows] of patterns) {
        const panel = document.createElement('figure');
        const plot = document.createElement('div');
        const caption = document.createElement('figcaption');
        caption.textContent = label+' · r = '+fmt(statistics(rows).r);
        panel.append(plot,caption);
        gallery.append(panel);
        scatter(plot,rows,{label,fit:true});
      }
    },
    scale(host) {
      host.innerHTML = '<label class="cov-field">Scaling factor <input type="range" min="-100" max="100" step="1" value="1"></label><label class="cov-field">Constant offset <input type="range" min="-100" max="100" step="5" value="0"></label><button type="button">Reset experiment</button>'+readout+'<div></div>';
      const [factor,offset] = host.querySelectorAll('input');
      const update = () => {
        const a = Number(factor.value), b = Number(offset.value);
        const rows = base.map(([x,y]) => [x,a*y+b]);
        host.querySelector('output').textContent = "Y′ = "+a+' × Y '+(b<0?'− ':'+ ')+Math.abs(b)+' · '+info(statistics(rows));
        scatter(host.querySelector('div'),rows,{axes:['X','Y′'],fit:true});
      };
      host.addEventListener('input',update);
      host.querySelector('button').addEventListener('click',() => {
        factor.value = 1;
        offset.value = 0;
        update();
      });
      update();
    },
    calculator(host) {
      host.innerHTML = '<label>Denominator <select><option value="population">Population (N)</option><option value="sample">Sample (N − 1)</option></select></label><div class="cov-grid"><label class="cov-field">Variable X<textarea rows="2" spellcheck="false"></textarea></label><label class="cov-field">Variable Y<textarea rows="2" spellcheck="false"></textarea></label></div><div class="cov-controls"><button data-preset="positive">Positive</button><button data-preset="negative">Negative</button><button data-preset="nonlinear">Nonlinear</button><button data-preset="reset">Reset</button></div>'+readout+'<div data-plot></div>';
      const [x,y] = host.querySelectorAll('textarea');
      const mode = host.querySelector('select');
      const out = host.querySelector('output');
      const plot = host.querySelector('[data-plot]');
      function update() {
        try {
          const xs = parseList(x.value), ys = parseList(y.value);
          if (xs.length !== ys.length) throw new Error('Enter the same number of X and Y values.');
          if ([...xs,...ys].some(v => Math.abs(v)>1e150)) throw new Error('Use magnitudes up to 1e150.');
          if (xs.length>1000) throw new Error('Enter up to 1,000 pairs.');
          const rows = xs.map((v,i) => [v,ys[i]]);
          const s = statistics(rows,mode.value==='sample');
          if (!s) throw new Error('Sample statistics require at least two pairs.');
          out.classList.remove('cov-error');
          out.textContent = info(s)+(s.r===null?' · Pearson requires variation in both variables.':'');
          scatter(plot,rows,{fit:true});
        } catch (error) {
          out.classList.add('cov-error');
          out.textContent = error.message;
          plot.replaceChildren();
        }
      }
      function set(rows) {
        x.value = rows.map(row => row[0]).join(', ');
        y.value = rows.map(row => row[1]).join(', ');
        update();
      }
      host.addEventListener('input',update);
      mode.addEventListener('change',update);
      host.addEventListener('click',event => {
        const key = event.target.dataset.preset;
        if (!key) return;
        if (key==='reset') mode.value = 'population';
        set({positive:base,negative:inverse,nonlinear:parabola,reset:base}[key]);
      });
      set(base);
    },
    nonlinear(host) {
      host.innerHTML = '<h5>Y = X²</h5><div></div><p class="cov-readout"></p>';
      scatter(host.querySelector('div'),parabola,{fit:true,axes:['X','X²'],label:'Five symmetric points along a parabola'});
      host.querySelector('p').textContent = info(statistics(parabola));
    },
    matrices(host) {
      host.innerHTML = '<label><input type="checkbox"> Add a constant feature W</label><p>Negative cells use orange, positive cells use blue. Each covariance heatmap uses its largest absolute value as the color limit. Correlation uses ±1.</p><div class="cov-grid"></div>';
      const input = host.querySelector('input'), grid = host.querySelector('.cov-grid');
      const update = () => {
        const rows = base.map(([x,y]) => input.checked ? [x,y,12-y,3] : [x,y,12-y]);
        const labels = input.checked ? ['X','Y','Z','W'] : ['X','Y','Z'];
        grid.replaceChildren();
        table(grid,'Population covariance',labels,matrix(rows),labels,true);
        table(grid,'Pearson correlation',labels,matrix(rows,true),labels,true,1);
      };
      input.addEventListener('change',update);
      update();
    },
    cosine(host) {
      host.innerHTML = '<h5>Raw and mean-centered cosine similarity</h5><label class="cov-field">Offset added to Y <input type="range" min="-12" max="12" value="0"></label>'+readout+'<div></div>';
      const plot = host.querySelector('div');
      const slider = host.querySelector('input');
      const update = () => {
        const x = [1,2,3], y = [2,5,4].map(v => v+Number(slider.value));
        const rows = x.map((v,i) => [v,y[i]]);
        const s = statistics(rows);
        const centered = cosine(x.map(v => v-s.mx),y.map(v => v-s.my));
        host.querySelector('output').textContent = 'Offset '+slider.value+' · raw cosine '+fmt(cosine(x,y))+' · centered cosine '+fmt(centered)+' · Pearson r '+fmt(s.r);
        // Represent the two normalized, centered vectors in their shared plane.
        const theta = Math.acos(centered);
        const svg = document.createElementNS(svgNS,'svg');
        svg.setAttribute('viewBox','0 0 360 245');
        svg.setAttribute('role','img');
        svg.setAttribute('aria-label','Angle between centered vectors: '+fmt(theta*180/Math.PI)+' degrees');
        plot.replaceChildren(svg);
        const cx = 180, cy = 190, length = 116;
        svgNode(svg,'line',{x1:25,y1:cy,x2:335,y2:cy,class:'cov-gridline'});
        svgNode(svg,'line',{x1:cx,y1:15,x2:cx,y2:225,class:'cov-gridline'});
        [[1,0,'Centered X','cov-axis'],[Math.cos(theta),Math.sin(theta),'Centered Y','cov-fit']].forEach(([dx,dy,label,cls]) => {
          const x2 = cx+length*dx, y2 = cy-length*dy;
          svgNode(svg,'line',{x1:cx,y1:cy,x2,y2,class:cls});
          svgNode(svg,'circle',{cx:x2,cy:y2,r:4,class:'cov-dot'});
          svgNode(svg,'text',{x:x2,y:y2-10,'text-anchor':'middle'},label);
        });
        const radius = 46;
        svgNode(svg,'path',{d:'M '+(cx+radius)+' '+cy+' A '+radius+' '+radius+' 0 0 0 '+(cx+radius*Math.cos(theta))+' '+(cy-radius*Math.sin(theta)),fill:'none',class:'cov-axis'});
        svgNode(svg,'text',{x:cx+60,y:cy-18},fmt(theta*180/Math.PI)+'°');
      };
      slider.addEventListener('input',update);
      update();
    },
    rank(host) {
      host.innerHTML = '<label>Relationship <select><option value="linear">Linear</option><option value="monotonic">Nonlinear monotonic</option><option value="ties">Monotonic with ties</option><option value="nonlinear">Non-monotonic</option></select></label>'+readout+'<div></div>';
      const select = host.querySelector('select');
      const update = () => {
        const rows = {linear:base,monotonic:base.map(([x]) => [x,x*x]),ties:[[1,1],[2,1],[3,2],[4,2],[5,4]],nonlinear:parabola}[select.value];
        const results = rankMetrics(rows);
        host.querySelector('output').textContent = 'Pearson '+fmt(results.pearson)+' · Spearman '+fmt(results.spearman)+' · Kendall τ-b '+fmt(results.kendall);
        scatter(host.querySelector('div'),rows);
      };
      select.addEventListener('change',update);
      update();
    }
  };
  const cloud = [[-4,-3],[-3,-1],[-2,-2],[-1,0],[0,-1],[1,1],[2,1],[3,4],[4,2]];
  const aligned = base.map(([x]) => [x,2*x]);
  function pcaWidget(host, whiten) {
    host.innerHTML = '<label>Data shape <select><option value="cloud">Tilted cloud</option><option value="line">Rank-one line</option></select></label>'+readout+'<div class="cov-grid"></div><div class="cov-pca-matrix"></div>';
    const select = host.querySelector('select');
    const grid = host.querySelector('.cov-grid');
    const matrixHost = host.querySelector('.cov-pca-matrix');
    function panel(title,rows,options) {
      const item = document.createElement('div');
      const heading = document.createElement('h6');
      heading.textContent = title;
      item.append(heading);
      const chart = document.createElement('div');
      item.append(chart);
      grid.append(item);
      scatter(chart,rows,{...options,label:title});
    }
    const update = () => {
      const rows = select.value==='line' ? aligned : cloud;
      const p = principal(rows);
      grid.replaceChildren();
      matrixHost.replaceChildren();
      const vectors = p.vectors.map((v,i) => v.map(c => c*Math.sqrt(p.values[i])));
      const max = Math.max(...rows.flatMap(([x,y]) => [Math.abs(x-p.center[0]),Math.abs(y-p.center[1])]))*1.25;
      panel('Original data and principal axes',rows,{equalUnits:true,vectors,origin:p.center,fixed:p.center.map(v => [v-max,v+max])});
      panel('Centered and rotated',p.projected,{equalUnits:true,axes:['PC1','PC2'],fixed:[[-max,max],[-max,max]]});
      if (whiten && p.whitened) {
        const extent = Math.max(...p.whitened.flat().map(Math.abs))*1.12;
        panel('Whitened coordinates',p.whitened,{equalUnits:true,axes:['Z₁','Z₂'],fixed:[[-extent,extent],[-extent,extent]]});
        const covariance = matrix(p.whitened,false,true).map(row => row.map(v => Math.abs(v)<1e-12 ? 0 : v));
        table(matrixHost,'Sample covariance after whitening',['Z₁','Z₂'],covariance,['Z₁','Z₂']);
      }
      host.querySelector('output').textContent =
        'Covariance eigenvalues '+p.values.map(fmt).join(', ')+' · singular values '+p.singular.map(fmt).join(', ')+
        (whiten && !p.whitened ? ' · Full whitening requires positive variance along both axes.' : '');
    };
    select.addEventListener('change',update);
    update();
  }
  widgets.pca = host => pcaWidget(host,false);
  widgets.whiten = host => pcaWidget(host,true);

  widgets.views = host => {
    host.innerHTML = '<h5>Two projected views</h5><label>Feature pattern <select><option value="distinct">Distinct channels</option><option value="redundant">Redundant channels</option><option value="collapse">Collapsed channels</option></select></label>'+readout+'<div class="cov-grid"></div>';
    const select = host.querySelector('select');
    const grid = host.querySelector('.cov-grid');
    const a = [[-2,1],[-1,-1],[0,0],[1,-1],[2,1]];
    const update = () => {
      const b = {distinct:a.map(([x,y])=>[x*.9,y*1.1]),redundant:a.map(([x])=>[x,x]),collapse:a.map(()=>[0,0])}[select.value];
      const m = viewMetrics(a,b);
      const names = ['Channel 1','Channel 2'];
      grid.replaceChildren();
      table(grid,'Cross-correlation of views',names,m.cross,names,true,1);
      table(grid,'Sample covariance of view B',names,m.covB,names,true);
      host.querySelector('output').textContent = 'Barlow Twins loss (λ = 0.005) '+fmt(m.barlow)+
        ' · VICReg agreement '+fmt(m.agreement)+' · variance '+fmt(m.variance)+' · covariance '+fmt(m.redundancy);
    };
    select.addEventListener('change',update);
    update();
  };

  widgets.benchmark = host => {
    const labels = ['RAM (GB)','VRAM (GB)','Latency (ms)','Tokens/s'];
    const rows = [[9,6,350,68],[12,8,425,57],[13,10,470,52],[17,11,590,44],[19,15,645,36],[23,17,720,29]];
    table(host,'Synthetic LLM benchmark records',labels,rows);
    table(host,'Pearson correlations across synthetic runs',labels,matrix(rows,true),labels,true,1);
  };

  widgets.rag = host => {
    host.innerHTML = '<h5>Explore synthetic RAG runs</h5><div class="cov-controls"><label>Horizontal metric <select data-x></select></label><label>Vertical metric <select data-y></select></label></div>'+readout+'<div data-plot></div><div data-records></div>';
    const labels = ['Retrieval recall','Answer quality','Latency (ms)','Energy (J)','Memory (GB)'];
    const rows = [[.48,.43,190,2.4,6],[.56,.54,225,2.7,6.1],[.64,.58,250,2.8,6.5],[.71,.70,280,3.3,6.7],[.78,.66,320,3.9,7.3],[.85,.79,355,4.1,7.7],[.91,.83,410,4.8,8.2]];
    const x = host.querySelector('[data-x]'), y = host.querySelector('[data-y]');
    for (const select of [x,y]) labels.forEach((name,i) => select.add(new Option(name,i)));
    y.value = '1';
    const update = () => {
      const points = rows.map(row => [row[x.value],row[y.value]]);
      host.querySelector('output').textContent = 'Pearson r '+fmt(statistics(points).r)+' · '+rows.length+' synthetic runs';
      scatter(host.querySelector('[data-plot]'),points,{axes:[labels[x.value],labels[y.value]],fit:true});
    };
    host.addEventListener('change',update);
    table(host.querySelector('[data-records]'),'Synthetic RAG measurements',labels,rows);
    update();
  };

  function init(root) {
    if (root.dataset.covInitialized) return;
    root.dataset.covInitialized = 'true';
    root.querySelectorAll('.cov-content table, math[display="block"]').forEach(node => {
      if (node.matches('table') && node.closest('.cov-scroll')) return;
      const wrap = document.createElement('div');
      wrap.className = node.matches('math') ? 'cov-formula' : 'cov-scroll';
      const target = node.matches('math') && node.parentElement.tagName==='P' && node.parentElement.children.length===1
        && !Array.from(node.parentElement.childNodes).some(child => child.nodeType===3 && child.textContent.trim())
        ? node.parentElement : node;
      if (node.matches('math') && target===node) return;
      target.before(wrap);
      wrap.append(target);
    });
    root.querySelectorAll('pre code.python').forEach(code => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.copy = '';
      button.textContent = 'Copy Python';
      const block = code.closest('div.sourceCode') ?? code.parentElement;
      block.before(button);
      button.addEventListener('click',async () => {
        try {
          await navigator.clipboard.writeText(code.textContent);
          button.textContent = 'Copied';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
          button.textContent = 'Code selected. Press Ctrl+C or ⌘C';
        }
      });
    });
    root.querySelectorAll('[data-widget]').forEach(host => widgets[host.dataset.widget]?.(host));
  }
  window.CovarianceLesson = Object.freeze({init});
  document.querySelectorAll('.cov-lesson').forEach(init);
})();
