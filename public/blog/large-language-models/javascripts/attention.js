(() => {
  'use strict';
  const register={};
  const softmax=arr=>{
    const max=Math.max(...arr);
    const exp=arr.map(x=>Math.exp(x-max)), sum=exp.reduce((a,b)=>a+b,0);
    return exp.map(x=>x/sum);
  };
  register.qkv=({heat,result,param})=>({count:4,params:[param('First input coordinate',1,0,3,.25)],
    render(s,[x]){
      const matrices=[[[x,0],[0,1],[1,1]],[[x,0],[0,1],[1,1]],[[x,0],[0,.5],[1,.5]],[[2*x,0],[0,3],[2,3]]];
      return result(heat(matrices[s],'Projection '+['X','Q','K','V'][s],['d₁','d₂'],['t₁','t₂','t₃']),
        ['Input X has three positions and width two.','Q = XWq. Set Wq to the identity for this example.',
        'K = XWk with diagonal weights 1 and 0.5.','V = XWv with diagonal weights 2 and 3.'][s]);
    }});
  for (const name of ['attention','heatmap','mask']) register[name]=({heat,result,param})=>({count:3,
    params:[param('Sequence length',4,2,6),param('Query row',2,1,6),param('Dot-product scale',1,.25,3,.25)],
    render(step,[n,row,scale]){
      const ids=Array.from({length:n},(_,i)=>i);
      const scores=ids.map(i=>ids.map(j=> Math.cos((i-j)*.9)*scale));
      const blocked=ids.map(i=>ids.map(j=>j<=i ? scores[i][j] : -Infinity));
      const weights=blocked.map(softmax);
      const data=name==='mask' && step===0 ? ids.map(i=>ids.map(j=>j<=i?1:0)) :
        step===0?scores:step===1?blocked.map(r=>r.map(v=>v===-Infinity?null:v)):weights;
      const notes=[name==='mask'?'One means the query may read the key.':'Toy dot-product scores before masking.',
        'Future positions are assigned −∞ (shown as ×).','Rows sum to 1 after softmax. Future positions have weight 0.'];
      if (name==='heatmap' && step===2) {
        const i=Math.min(n,row)-1;
        notes[2]+=' Highlighted row: '+weights[i].map(v=>v.toFixed(2)).join(', ')+'.';
      }
      return result(heat(data,'Attention matrix',ids.map(i=>'K'+(i+1)),ids.map(i=>'Q'+(i+1)),Math.min(n,row)-1),notes[step]);
    }});
  for (const name of ['softmax','sampling']) register[name]=({bars,param,result})=>({count:3,
    params:[param('Temperature',1,.2,3,.1),param('Top-k',4,1,4),param('Top-p',.9,.1,1,.05)],
    render(step,[temp,k,p]){
      const names=[' Lisbon',' Porto',' Coimbra',' other'];
      const logits=[2,1,0,-1];
      if (step===0) return result(bars(names.map((n,i)=>[n,logits[i]+1]),{format:v=>(v-1).toFixed(1)}),
        'Raw logits: [2, 1, 0, −1]. Bars are offset for display; labels show raw scores.');
      const prob=softmax(logits.map(v=>v/temp));
      if(step===1 || name==='softmax') return result(bars(names.map((n,i)=>[n,prob[i]]),{max:1}),
        step===1?'Divide by temperature, then normalize with stable softmax.':'The four probabilities sum to '+prob.reduce((a,b)=>a+b,0).toFixed(2)+'.');
      const candidates=prob.slice(0,k), total=candidates.reduce((a,b)=>a+b,0);
      let cumulative=0;
      const filtered=prob.map((v,i)=>{
        if(i>=k || cumulative>=p-1e-12) return 0;
        cumulative+=v/total; return v/total;
      });
      return result(bars(names.map((n,i)=>[n,filtered[i]/cumulative]),{max:1}),
        'Apply top-k, renormalize, keep the prefix reaching top-p, then renormalize again.');
    }});
  document.dispatchEvent(new CustomEvent('llm:register',{detail:register}));
})();
