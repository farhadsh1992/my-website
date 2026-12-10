(() => {
  'use strict';
  document.dispatchEvent(new CustomEvent('llm:register',{detail:{
    overview: ({workflow})=>workflow(['Tokenize text','Gather embeddings','Run decoder blocks','Score vocabulary','Sample and stream'],
      ['The tokenizer converts the prompt into an ordered sequence of IDs.','Embedding lookup yields one vector per position.',
       'Causal attention and MLPs update the residual stream.','The final prompt position gives logits for the first new token.',
       'Sample one token, then reuse cached keys and values as decoding continues.']),
    shapes: ({flow,param,result})=>({count:4,params:[param('Batch',2,1,8),param('Positions',5,1,32),param('Width',32,8,128,8)],render(step,[b,t,d]){
      const sizes=['IDs ['+b+', '+t+']','Hidden ['+b+', '+t+', '+d+']','Q ['+b+', 4, '+t+', '+d/4+']','Logits ['+b+', '+t+', 128]'];
      return result(flow(sizes,step),['IDs index the vocabulary.','Gather one D-wide row per ID.',
        'Split D features into four equal query heads.','Map hidden width to 128 vocabulary scores.'][step]);
    }}),
    blocks: ({workflow})=>workflow(['Input residual stream','Layer 1 · attention and residual','Layer 1 · MLP and residual','Layer 2 · attention and residual','Layer 2 · MLP and residual'],
      ['Each row is one token position.','Layer 1 mixes prior token information.','The MLP updates positions independently.',
       'Layer 2 attends using the already-contextualized states.','The residual shape is preserved through both layers.']),
    generate: ({flow,result})=>({count:5,params:[{name:'Toy continuation',value:'Portugal',options:['Portugal','France']}],
      render(step,[choice]){
        const end=choice==='Portugal'?[' Lisbon',' near',' the',' Tagus','.']:[' Paris',' on',' the',' Seine','.'];
        return result(flow(end.map(v=>v.trim()),step), 'The capital of '+choice+' is'+end.slice(0,step+1).join('')+'  ·  Scripted sequence for illustration.');
      }}),
    speculate: ({flow,param,result})=>({count:4,params:[param('Draft tokens',4,1,6),param('Agreeing prefix',3,0,6)],
      render(step,[draft,accept]){
        const n=Math.min(draft,accept);
        return result(flow(['Draft proposes '+draft,'Target verifies '+draft,'Accept '+n+' draft tokens',
          n===draft?'All draft tokens match':'Correct token '+(n+1)],step),
          ['The fast draft proposes a continuation.','The target scores known candidates in parallel.',
            'Accept the longest agreeing prefix in this greedy example.',
            n===draft?'All candidates matched. A target bonus token can also be emitted if available.':
              'Emit the target choice at the first mismatch and discard the remaining draft suffix.'][step]);
      }}),
    reading: ({workflow})=>workflow(['Learn the mechanism','Reproduce a number','Read the source','Run a verification'],
      ['Start with the visual overview and write down a question.','For Q=[1,0], the scaled score against K=[1,0] is 1/√2.',
      'Read the relevant paper or official documentation and check the assumptions.',
      'Compare your arithmetic with the attention or cache example.']),
    memories: ({workflow})=>workflow(['Trained parameters','Working context','Transient KV state','Persistent records'],
      ['Weights encode patterns learned during training.','Current messages and evidence are serialized into a prompt.',
       'Stored keys and values can accelerate continued inference for a compatible prefix.',
       'Application-managed records can be retrieved, corrected or deleted across sessions.'])
  }}));
})();
