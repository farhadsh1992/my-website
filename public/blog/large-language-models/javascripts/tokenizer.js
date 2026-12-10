(() => {
  'use strict';
  const vocabulary=['<unk>','the',' capital',' of',' portugal',' is',' lisbon','.', 'hello',' world',' un','happy',' ','ai'];
  const pieces=vocabulary.slice(1).sort((a,b)=>b.length-a.length);
  function tokenize(text) {
    const result=[];
    let remaining=text.toLowerCase();
    while(remaining.length && result.length<10) {
      const found=pieces.find(piece=>remaining.startsWith(piece));
      const piece=found || Array.from(remaining)[0];
      result.push([piece,found ? vocabulary.indexOf(found) : 0]);
      remaining=remaining.slice(piece.length);
    }
    return result;
  }
  document.dispatchEvent(new CustomEvent('llm:register',{detail:{
    tokens: ({heat,result})=>({count:3,params:[{name:'Text',value:'The capital of Portugal is Lisbon.'}],
      render(step,[input]) {
        const rows=tokenize(input);
        const shown=rows.length ? rows : [['∅','—']];
        const values=shown.map(([piece,id])=>[piece.replaceAll(' ','␠'),step ? id : '…',step===2 ? vocabulary[id] ?? '—' : '…']);
        return result(heat(values,'Toy tokenizer output',['Piece','ID','Vocabulary'],[], step===0 ? 0 : -1),
          ['Greedy toy splitting, shown for up to 10 pieces. ␠ represents a space.', 'Look up each piece. Unknown characters map to ID 0.', 'Read the vocabulary entries back from the IDs. The toy tokenizer lowercases and loses unknown characters.'][step]);
      }})
  }}));
})();
