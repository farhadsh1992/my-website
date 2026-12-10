(() => {
  'use strict';
  const E=[[.2,-.1],[.8,.4],[-.3,.7],[.1,-.6]];
  const register={};
  for (const name of ['onehot','lookup']) register[name]=({param,heat,result})=>({count:3,
    params:[param('Token ID',2,0,3)], render(step,[id]) {
      const b=E.map((_,i)=>Number(i===id));
      if (step===0 || name==='onehot' && step===1) return result(heat([b],'One-hot vector',[0,1,2,3],['e']),
        step===0 ? 'Choose the active category. Only index '+id+' is 1.' : 'Multiply each embedding row by its matching coordinate.');
      if (step===1) return result(heat(E.map((r,i)=>r.map(v=>v*b[i])),'Weighted rows',['d₁','d₂'],[0,1,2,3],id),
        'All rows but the one indexed by '+id+' are multiplied by zero.');
      return result(heat([E[id]],'Selected embedding',['d₁','d₂'],[id]),
        'The row sum equals direct lookup E['+id+'] = ['+E[id]+'].');
    }});
  register.vectors=({chart,svg,label,param,result})=>({count:3,params:[param('Query x',1,.1,3,.1),param('Query y',1,.1,3,.1)],
    render(step,[x,y]) {
      const points=[['q',x,y],['a',1,0],['b',2,2],['c',.4,1.9]];
      const plot=chart('Query and candidate vectors plotted in two dimensions',400,255);
      for(const [name,px,py] of points) {
        const ex=40+px*64, ey=220-py*64;
        plot.append(svg('line',{x1:40,y1:220,x2:ex,y2:ey,class:name==='q'?'llm-stroke llm-thick':'llm-stroke'}),
                    svg('circle',{cx:ex,cy:ey,r:4,class:'llm-current'}),label(ex+10,ey-7,name));
      }
      const scores=points.slice(1).map(([name,px,py])=>name+' '+(step===1 ? (x*px+y*py)/(Math.hypot(x,y)*Math.hypot(px,py)) : Math.hypot(x-px,y-py)).toFixed(3));
      return result(plot,step===0?'Adjust the query. Candidate vectors stay fixed.':(step===1?'Cosine similarity: ':'Euclidean distance: ')+scores.join(', '));
    }});
  register.rope=({chart,svg,label,param,result})=>({count:3,params:[param('Query position',1,0,16),param('Key position',3,0,16),param('Frequency',.3,.1,1,.1)],
    render(step,[q,k,f]) {
      const plot=chart('RoPE rotates query and key arrows from a common origin',360,255);
      plot.append(svg('circle',{cx:180,cy:125,r:93,class:'llm-axis'}));
      [[step>0?q*f:0,'Query',83],[step>1?k*f:0,'Key',53]].forEach(([angle,name,r])=>{
        const x=180+r*Math.cos(angle), y=125-r*Math.sin(angle);
        plot.append(svg('line',{x1:180,y1:125,x2:x,y2:y,class:'llm-stroke llm-thick'}),
          label(x,y+(name==='Key'?25:-9),name));
      });
      return result(plot,['Start with identical unit vectors.','Rotate the query by '+(q*f).toFixed(2)+' rad.',
        'Rotate the key too. Their dot product is '+Math.cos((q-k)*f).toFixed(3)+'.'][step]);
    }});
  document.dispatchEvent(new CustomEvent('llm:register',{detail:register}));
})();
