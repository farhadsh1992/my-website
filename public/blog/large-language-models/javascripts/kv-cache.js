(() => {
  'use strict';
  const unit=b=>b>=1024? (b/1024).toFixed(1)+' MiB' : b.toFixed(1)+' KiB';
  document.dispatchEvent(new CustomEvent('llm:register',{detail:{
    'cache-compare': ({bars,param,result})=>({count:3,params:[param('Prompt tokens',4,1,24),param('Appended positions',3,1,12)],
      render(step,[p,g]){
        const n=p+g, baseline=(n*(n+1))/2, prefill=p*(p+1)/2;
        const lengths=Array.from({length:g},(_,i)=>p+i+1);
        const cachedTotal=prefill+lengths.reduce((sum,t)=>sum+t,0);
        const fullTotal=prefill+lengths.reduce((sum,t)=>sum+t*(t+1)/2,0);
        const pairs=step===0?[prefill,prefill]:step===1?[baseline,n]:[fullTotal,cachedTotal];
        return result(bars([['Full forward',pairs[0]],['With cache',pairs[1]]]),
          ['Both paths prefill '+p+' tokens. Counts are eligible causal pairs per head.',
          'At length '+n+', cached decode evaluates one row instead of the full triangle.',
          'Total counts across prefill and '+g+' evaluated appended positions.'][step]);
      }}),
    'cache-growth': ({heat,param,result})=>({count:5,params:[param('Layers shown',4,1,8),param('KV heads',8,1,32)],
      render(step,[layers,heads]){
        const n=step+2, cols=Array.from({length:6},(_,i)=>i+1);
        return result(heat(Array.from({length:layers},()=>cols.map(c=>c<=n?'K/V':'·')),
          'Keys and values stored per layer and token',cols,Array.from({length:layers},(_,i)=>'L'+(i+1))),
          'Cache '+n+' positions in '+layers+' layers. At '+heads+' KV heads, head width 128 and 16-bit values: '+unit(2*layers*n*heads*128*2/1024)+'.');
      }}),
    'rag-cache': ({bars,param,result})=>({count:4,params:[param('Evidence tokens',1024,0,4096,128),param('Question tokens',128,32,512,32)],
      render(step,[e,q]){
        const blocks=[['Stable prefix',256],['Evidence',e],['Question & format',q],['Generated',128]].slice(0,step+1);
        const total=blocks.reduce((sum,[,n])=>sum+n,0);
        return result(bars(blocks),total+' consumed positions at 128 KiB per token use '+unit(total*128)+'.');
      }}),
    prefill: ({flow,param,result})=>({count:4,params:[param('Prompt tokens',800,100,2000,100),param('Decode tokens/s',25,5,100,5)],
      render(step,[p,r]){
        return result(flow(['Queue and prepare','Prefill '+p+' known tokens','Sample token 1','Decode · '+r+' tokens/s'],step),
          ['Retrieval and tokenization can happen before the model request.',
          'Prefill builds per-layer cache for the known positions.',
          'The last prompt position yields first-token logits.',
          'The next 100 tokens add '+(100/r).toFixed(2)+' seconds at this illustrative decode rate.'][step]);
      }}),
    heads: ({bars,param,result})=>({count:3,params:[param('Context tokens',4096,1024,8192,1024)],
      render(step,[t]){
        const list=[['MHA · 32 KV heads',32],['GQA · 8 KV heads',8],['MQA · 1 KV head',1]];
        const values=list.slice(0,step+1).map(([name,h])=>[name,2*32*t*h*128*2/2**20]);
        return result(bars(values,{max:2*32*t*32*128*2/2**20,format:v=>Math.round(v)+' MiB'}),
          ['Each query head has its own KV head.','Four query heads share each KV head.','All 32 query heads share one KV head.'][step]+' B=1, 32 layers and BF16.');
      }})
  }}));
})();
