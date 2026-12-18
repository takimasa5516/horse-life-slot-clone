export const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
export const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
export function hash(text) {
  let value=2166136261;
  for(const c of String(text)) value=Math.imul(value^c.codePointAt(0),16777619);
  return value>>>0;
}
export function stream(holder) {
  const rng=()=>{
    holder.rng=(holder.rng+0x6D2B79F5)>>>0;
    let t=holder.rng;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  rng.int=(a,b)=>a+Math.floor(rng()*(b-a+1));
  rng.pick=items=>items[rng.int(0,items.length-1)];
  rng.normal=()=> (rng()+rng()+rng()+rng()+rng()+rng()-3)*Math.SQRT2;
  rng.weight=weights=>{
    let target=rng()*weights.reduce((a,b)=>a+b,0);
    const choice=weights.findIndex(w=>(target-=w)<0);
    return choice<0?weights.length-1:choice;
  };
  return rng;
}
