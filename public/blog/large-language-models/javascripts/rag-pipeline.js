(() => {
  'use strict';
  const docs=[
    {title:'Returns',terms:['return','unused','days'],v:[1,.1],text:'Unused items: 30 days.'},
    {title:'Shipping',terms:['shipping','delivery','days'],v:[.05,1],text:'Standard shipping: 3 business days.'},
    {title:'Custom items',terms:['custom','return','excluded'],v:[.8,.33],text:'Custom items are excluded.'}
  ];
  const sample='Unused items may be returned within thirty days. Custom items are excluded. Standard shipping takes three days.';
  const words=s=>s.toLowerCase().match(/[a-z0-9]+/g)||[];
  function ranks(query,mix) {
    const terms=words(query);
    const v=[terms.filter(w=>['return','returns','refund','custom','unused'].includes(w)).length,
      terms.filter(w=>['shipping','delivery','arrive'].includes(w)).length];
    const norm=Math.hypot(...v);
    const rows=docs.map(d=>({...d, sparse:terms.filter(t=>d.terms.includes(t)).length,
      dense:norm ? (d.v[0]*v[0]+d.v[1]*v[1])/(Math.hypot(...d.v)*norm) : 0}));
    const dense=rows.filter(d=>d.dense>0).sort((a,b)=>b.dense-a.dense);
    const sparse=rows.filter(d=>d.sparse>0).sort((a,b)=>b.sparse-a.sparse);
    return rows.map(d=>{
      const a=dense.indexOf(d), b=sparse.indexOf(d);
      const fused=(a<0?0:mix/(61+a))+(b<0?0:(1-mix)/(61+b));
      return {...d,fused,reranked:fused+.01*(d.sparse>0 && d.dense>.7 ? 1 : 0)};
    });
  }
  const register={};
  register.chunks=({flow,param,result})=>({count:3,params:[param('Chunk size (words)',7,4,12)],
    render(step,[size]){
      const raw=sample.split(' '), chunks=[];
      for(let i=0;i<raw.length;i+=size-2) {
        chunks.push(raw.slice(i,i+size).join(' '));
        if(i+size>=raw.length) break;
      }
      const stages=step===0?['Parse 3 sentences','Preserve source ID and heading']:
        chunks.map((c,i)=>step===1 ? 'C'+(i+1)+' · '+c.split(' ').slice(0,5).join(' ')+'…':
          'C'+(i+1)+' · terms '+new Set(words(c)).size+' · indexed');
      return result(flow(stages,-1),step===0?sample:step===1?chunks.join(' | '):
        'Index '+chunks.length+' chunks with a two-word overlap. This toy representation counts distinct terms.');
    }});
  for(const key of ['retrieval','sparse','hybrid']) register[key]=({bars,param,result})=>({count:3,
    params:[{name:'Query',value:'return unused days'},param('Dense weight',.5,0,1,.1)],
    render(step,[query,mix]){
      const keyName=key==='hybrid' ? ['sparse','fused','reranked'][step] :
        key==='sparse' ? ['sparse','dense','fused'][step] : ['dense','sparse','fused'][step];
      const items=ranks(query,mix).sort((a,b)=>b[keyName]-a[keyName]);
      const name={sparse:'Matched term count',dense:'Cosine on toy topic vectors',fused:'Weighted reciprocal rank fusion',
        reranked:'RRF plus illustrative query–passage feature'}[keyName];
      return result(bars(items.map(d=>[d.title,d[keyName]])),name+'. Top result: '+
        (items[0][keyName]>0 ? items[0].title+'. '+items[0].text : 'no signal. Try “refund”, “shipping”, or “custom return”.'));
    }});
  for(const key of ['prompt','context']) register[key]=({flow,result})=>({count:4,
    params:[{name:'Prompt order',value:'Evidence first',options:['Evidence first','Question first']}],
    render(step,[order]){
      const blocks=order==='Evidence first'?['Instructions','Evidence: 30-day policy','Question: a return after 20 days?','Assistant']:
        ['Instructions','Question: a return after 20 days?','Evidence: 30-day policy','Assistant'];
      if(step===0) return result(flow(['Original question','Search index','Retrieve policy text'],1),
        'Retrieval uses the question before the generator prompt is constructed.');
      const notes=['','Combine all blocks in the chosen order.','Prefill the sequence under a causal mask. The question '+(order==='Evidence first'?'can':'cannot')+' attend to the evidence positions.',
        'Answer positions can attend to both evidence and question within the available context.'];
      return result(flow(blocks,step===1?0:step===2?blocks.findIndex(b=>b.startsWith('Question')):3),notes[step]);
    }});
  register.agent=({flow,result})=>({count:5,params:[{name:'Evidence sufficiency',value:'Missing exception',options:['Missing exception','Sufficient evidence']}],
    render(step,[evidence]){
      const missing=evidence==='Missing exception';
      const steps=['Plan the answer','Retrieve general return policy',missing?'Check custom-item exception':'Verify the existing citation',
        missing?'Append new evidence and resume':'Synthesize from existing evidence','Return supported answer'];
      return result(flow(steps,step),['Break the request into rule and exception.','The first search finds the main policy.',
        missing?'Request one targeted follow-up for the missing fact.':'Avoid a second search when support is already sufficient.',
        missing?'The host adds the tool result to the next model input.':'Use the evidence already in context.',
        'Cite a source or abstain when the available evidence is insufficient.'][step]);
    }});
  register.route=({flow,result})=>({count:4,params:[{name:'Request',value:'Rewrite this in Portuguese',
    options:['Rewrite this in Portuguese','Check our returns policy','Summarize this document','Calculate a total','Send a calendar invitation','Message the customer']}],
    render(step,[request]){
      const routes={
        'Rewrite this in Portuguese':'Direct language model','Check our returns policy':'Local hybrid retrieval',
        'Summarize this document':'Selected-file reader','Calculate a total':'Deterministic calculator',
        'Send a calendar invitation':'Calendar tool','Message the customer':'Messaging tool'
      };
      const external=request.startsWith('Send')||request.startsWith('Message');
      const nodes=['Classify request',routes[request],external?'Prepare and approve action':'Run selected route','Return result'];
      return result(flow(nodes,step),['Request: '+request+'.', 'The router selects '+routes[request]+'.',
        external?'Validate recipients and other arguments before any approved call.':'There is no external write in this route.',
        'Return the translation, answer, calculation or action status. This lab makes no tool calls.'][step]);
    }});
  register.endtoend=({workflow})=>workflow(['Question and route','Retrieve and rerank','Build prompt and tokenize','Prefill and store K/V','Decode and verify'],
    ['Identify the intent, while preserving the original question.',
    'Find passages, retain provenance and select complementary evidence.',
    'Assemble instructions, evidence and question, then tokenize the sequence.',
    'Process known positions with the causal mask and build layer-local cache.',
    'Generate token-by-token and verify citations and numerical claims.']);
  document.dispatchEvent(new CustomEvent('llm:register',{detail:register}));
})();
