import { simulateOne } from './autoplay.js';
onmessage=({data:{goal,limit}})=>{
  for(let i=0;i<limit;i++){
    const seed='search-'+i,h=simulateOne(seed);
    if(i%500===0)postMessage({progress:i});
    if((goal==='major'&&h.stats.major)||(goal==='triple'&&h.result.triple)||(goal==='legend'&&h.result.legend)||(goal==='revived'&&h.revived)){
      postMessage({seed,found:true,result:h.result.title});return;
    }
  }
  postMessage({found:false});
};
