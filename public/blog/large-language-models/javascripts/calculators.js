(() => {
  'use strict';
  const params={
    b:['Batch size',1,1,64],v:['Vocabulary',50000,2,1000000],
    t:['Prompt or cached tokens per sequence',4096,1,1000000],d:['Model width',4096,1,131072],
    q:['Query heads',32,1,512],h:['KV heads',8,1,512],r:['Head width',128,1,8192],
    l:['Layers',32,1,512],p:['Precision','BF16',['FP32','FP16','BF16','INT8','INT4']],
    e:['Added evidence tokens',1024,0,1000000],n:['Output tokens',101,1,1000000],
    retrieval:['Retrieval and context building (ms)',80,0,1000000],
    queue:['Queue, tokenization and transport (ms)',85,0,1000000],
    prefill:['Model prefill (ms)',235,0,1000000],
    decode:['Time for tokens after the first (s)',4,.001,1000000,.001]
  };
  const presets={
    embeddings:['v','d','p'],
    shapes:['b','t','v','d','q','h','r'],
    inference:['b','t','e','l','q','h','r','p','n','retrieval','queue','prefill','decode']
  };
  const fmt=(n,d=2)=>n.toLocaleString('en',{maximumFractionDigits:d});
  const bits={FP32:32,FP16:16,BF16:16,INT8:8,INT4:4};
  function bytes(n) {
    const units=['B','KiB','MiB','GiB','TiB','PiB'];
    let i=0;
    while(n>=1024 && i<units.length-1){n/=1024;i++;}
    return fmt(n)+' '+units[i];
  }
  function calculate(kind,v) {
    const {b,t,e,d,q,h,r,l,p,n,retrieval,queue,prefill,decode}=v;
    if(kind==='embeddings') {
      const total=v.v*d;
      return [['Embedding parameters',fmt(total,0)],['Selected precision',bytes(total*bits[p]/8)],
        ...Object.entries(bits).map(([type,width])=>[type+' nominal payload',bytes(total*width/8)])];
    }
    const compatible=q%h===0;
    if(kind==='shapes') return [
      ['Input IDs','['+[b,t].join(', ')+']'],['Hidden tensor','['+[b,t,d].join(', ')+']'],
      ['Query tensor','['+[b,q,t,r].join(', ')+']'],['Key/value tensors','['+[b,h,t,r].join(', ')+'] each'],
      ['Full attention scores','['+[b,q,t,t].join(', ')+']'],['Vocabulary logits','['+[b,t,v.v].join(', ')+']'],
      ['Head compatibility',compatible?'Query heads divide evenly among KV groups.':'KV heads must divide query heads.'],
      ['Query projection width',fmt(q*r)+' features. It can differ from residual width.']
    ];
    const kv=(tokens,heads,width)=>2*b*l*tokens*heads*r*width/8;
    const ttft=(queue+retrieval+prefill)/1000;
    const pairs=t*(t+1)/2;
    const added=t*e+e*(e+1)/2;
    const out=[
      ['KV base payload',bytes(kv(t,h,bits[p]))],['KV with evidence',bytes(kv(t+e,h,bits[p]))],
      ['Additional KV from evidence',bytes(kv(e,h,bits[p]))],['KV after all outputs are consumed',bytes(kv(t+e+n,h,bits[p]))],
      ['MHA payload at base context',bytes(kv(t,q,bits[p]))],['MQA payload at base context',bytes(kv(t,1,bits[p]))],
      ['Selected head layout',compatible? (q===h?'MHA':h===1?'MQA':'GQA'):'Invalid grouping: KV heads must divide query heads. Payload still shows the entered dimensions.'],
      ...Object.entries(bits).map(([type,width])=>[type+' base KV payload',bytes(kv(t,h,width))]),
      ['Prefill attention pairs across batch, layers and heads',fmt(b*l*q*pairs,0)],
      ['Prefill attention work (QK and AV only)',fmt(4*b*l*q*r*pairs,0)+' FLOPs'],
      ['Added causal attention pairs from evidence',fmt(b*l*q*added,0)],
      ['First cached decode step (one new evaluated token)',fmt(4*b*l*q*r*(t+e+1),0)+' attention FLOPs'],
      ['TTFT (serial estimate)',fmt(ttft)+' s'],
      ['Decode throughput',n>1?fmt((n-1)/decode)+' tokens/s':'No decode steps after token 1.'],
      ['Estimated response time',fmt(ttft+(n>1?decode:0))+' s']
    ];
    return out;
  }
  document.addEventListener('DOMContentLoaded',()=>{
    for(const box of document.querySelectorAll('[data-calc]')){
      const kind=box.dataset.calc;
      const fields=document.createElement('div'), readings=document.createElement('dl');
      fields.className='llm-fields'; readings.className='llm-readings';
      readings.setAttribute('aria-live','polite');
      const controls=presets[kind].map(key=>{
        const [title,initial,min,max,step]=params[key];
        const control=document.createElement(Array.isArray(min)?'select':'input');
        const label=document.createElement('label');
        label.textContent=title;
        if(Array.isArray(min)) min.forEach(v=>control.add(new Option(v,v)));
        else {control.type='number'; control.required=true;control.min=min;control.max=max;control.step=step||1;}
        control.value=initial;
        label.append(control); fields.append(label);
        return [key,control];
      });
      function update(){
        readings.replaceChildren();
        if(controls.some(([,c])=>!c.checkValidity())){
          readings.append(document.createElement('dt'),document.createElement('dd'));
          readings.firstChild.textContent='Input error';
          readings.lastChild.textContent='Enter a value within the permitted range for every field.';
          return;
        }
        const values=Object.fromEntries(controls.map(([k,c])=>[k,c.type==='number'?c.valueAsNumber:c.value]));
        for(const [name,value] of calculate(kind,values)){
          const dt=document.createElement('dt'),dd=document.createElement('dd');
          dt.textContent=name;dd.textContent=value;readings.append(dt,dd);
        }
      }
      controls.forEach(([,c])=>c.addEventListener('input',update));
      box.append(fields,readings);update();
    }
  });
})();
