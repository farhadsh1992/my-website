(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, value) {
    const node = document.createElementNS(ns, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function chart(label, w, h) {
    return svg('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': label });
  }
  const rect = (x, y, width, height, cls) => svg('rect', { x,y,width,height,rx:5,class:cls });
  const label = (x, y, value, cls) => svg('text', { x,y,class:cls || '', 'text-anchor':'middle' }, value);
  function flow(stages, step) {
    const h = 50 * stages.length + 18;
    const plot = chart(stages.join(' → '), 420, h);
    stages.forEach((stage, i) => {
      const cy = 32 + 50 * i;
      plot.append(rect(35, cy-14, 350, 28, i === step ? 'llm-current' : 'llm-neutral'),
                  label(210, cy+4, stage));
      if (i < stages.length-1) plot.append(label(210, cy+28, '↓'));
    });
    return plot;
  }
  function heat(matrix, valueName, columns, rows, highlight=-1) {
    const cw = Math.min(65, 340/matrix[0].length);
    const ch = 35, w = 50 + cw * matrix[0].length;
    const plot = chart(valueName + ': ' + matrix.map(r=>r.join(', ')).join(' / '), w, 44 + ch * matrix.length);
    columns.forEach((c,i)=>plot.append(label(41+(i+.5)*cw, 23, c)));
    matrix.forEach((row,i)=>{
      plot.append(label(21, 54+i*ch, rows[i] ?? (i+1)));
      row.forEach((v,j)=>{
        const x=41+j*cw, y=32+i*ch;
        const cell=rect(x,y,cw-3,ch-3,i===highlight ? 'llm-current' : 'llm-neutral');
        if (typeof v==='number' && v>=0 && v<=1) cell.style.fillOpacity=.12+.85*v;
        plot.append(cell,label(x+(cw-3)/2,y+20,v===null ? '×' : typeof v==='number' ? Number(v.toFixed(2)) : v));
      });
    });
    return plot;
  }
  function bars(items, opts={}) {
    const plot=chart(items.map(([name,v])=>name+' '+Number(v.toFixed(4))).join(', '), 470, 43*items.length+12);
    const maximum=opts.max || Math.max(...items.map(([,v])=>v),1e-10);
    items.forEach(([name,v],i)=>{
      const y=12+i*43;
      const nameLabel=svg('text',{x:5,y:y+15},name);
      plot.append(nameLabel,rect(154,y,245*Math.max(0,v)/maximum,22,'llm-bar'),
                  svg('text',{x:405,y:y+15},opts.format ? opts.format(v) : Number(v.toFixed(3))));
    });
    return plot;
  }
  const factories = new Map();
  document.addEventListener('llm:register',e=>{
    for (const [name,factory] of Object.entries(e.detail)) factories.set(name,factory);
  });
  const param = (name, value, min, max, step = 1) => ({ name,value,min,max,step });
  const result = (visual, summary) => ({ visual,summary });
  const workflow = (stages, messages) => ({ count:stages.length,
    render(step) { return result(flow(stages,step), messages[step]); } });
  document.dispatchEvent(new CustomEvent('llm:kit',{detail:{svg,chart,flow,heat,bars,param,result,workflow,label,rect}}));

  function button(text, title) {
    const node=document.createElement('button');
    node.type='button';
    node.textContent=text;
    if (title) node.setAttribute('aria-label',title);
    return node;
  }
  function setup(box) {
    const factory=factories.get(box.dataset.demo);
    if (!factory) throw new Error('Unknown demo: '+box.dataset.demo);
    const model=factory({svg,chart,flow,heat,bars,param,result,workflow,label,rect});
    let step=0, timer=null;
    const actions=document.createElement('div'), fields=document.createElement('div');
    actions.className='llm-actions'; fields.className='llm-fields';
    const previous=button('← Step','Previous step'), next=button('Step →','Next step');
    const play=button('Play'), reset=button('Reset'), speed=document.createElement('select');
    ['0.5','1','2'].forEach(v=>speed.add(new Option(v+'×',v,v==='1',v==='1')));
    const speedLabel=document.createElement('label');
    speedLabel.append('Speed ',speed);
    const stage=document.createElement('div'), status=document.createElement('output');
    stage.className='llm-stage';
    status.className='llm-demo-caption';
    status.setAttribute('aria-live','polite');
    actions.append(previous,play,next,reset,speedLabel);
    const inputs=(model.params || []).map(p=>{
      const wrap=document.createElement('label'), input=document.createElement(p.options ? 'select' : 'input');
      const value=document.createElement('span');
      if (p.options) p.options.forEach(o=>input.add(new Option(o,o)));
      else if (p.min === undefined) { input.type='text'; input.maxLength=80; }
      else { input.type='range'; input.min=p.min; input.max=p.max; input.step=p.step; }
      input.value=p.value;
      const title=document.createElement('span');
      title.textContent=p.name;
      if (p.min!==undefined) title.append(' ',value);
      wrap.append(title,input); fields.append(wrap);
      input.addEventListener('input',()=>{stop(); draw();});
      return {p,input,value};
    });
    function draw() {
      const values=inputs.map(({p,input,value})=>{
        value.textContent=input.value;
        return p.min===undefined ? input.value : Number(input.value);
      });
      const {visual,summary}=model.render(step,values);
      stage.replaceChildren(visual);
      status.textContent=(step+1)+' / '+model.count+' · '+summary;
      previous.disabled=step===0;
      next.disabled=step===model.count-1;
    }
    function stop() {
      if (timer!==null) clearInterval(timer);
      timer=null;
      play.textContent='Play';
    }
    function start() {
      if (step===model.count-1) step=0;
      draw();
      play.textContent='Pause';
      timer=setInterval(()=>{
        step++;
        draw();
        if (step===model.count-1) stop();
      }, 1000/Number(speed.value));
    }
    play.addEventListener('click',()=>timer===null ? start() : stop());
    previous.addEventListener('click',()=>{stop();step=Math.max(0,step-1);draw();});
    next.addEventListener('click',()=>{stop();step=Math.min(model.count-1,step+1);draw();});
    speed.addEventListener('change',()=>{if(timer!==null){stop();start();}});
    reset.addEventListener('click',()=>{
      stop(); step=0; speed.value='1';
      inputs.forEach(({p,input})=>{input.value=p.value;}); draw();
    });
    box.append(actions,fields,stage,status);
    draw();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelectorAll('[data-demo]').forEach(setup);
  });
})();
