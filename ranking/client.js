import { RANK_RULES, supportedRankRules, careerProof } from './rules.js';

const namespace='horse-ranking-v1:';
const jobPrefix=namespace+'game:';
const api='/api/ranking/';
const memory=new Map();
const individualErrors=new Set(['parent_not_verified','parent_pending','ticket_not_found']);
function read(key,fallback=null){
  try{return JSON.parse(localStorage.getItem(key)??'null')??memory.get(key)??fallback;}
  catch{return memory.get(key)??fallback;}
}
function write(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,JSON.stringify(value));}catch{/* The active game can still run. */}
}
function keys(){
  try{return new Set([...Object.keys(localStorage),...memory.keys()]);}
  catch{return new Set(memory.keys());}
}
export function rankingToken(create=false){
  const key=namespace+'token',saved=read(key);
  if(saved||!create)return saved;
  const token=crypto.randomUUID();
  write(key,token);
  return token;
}
export const rankingPreferences=()=>read(namespace+'preferences',{nickname:'',enabled:true});
export const saveRankingPreferences=value=>write(namespace+'preferences',value);
export const onlineRanking=()=>document.querySelector('meta[name="online-ranking"]')!==null;
export async function fetchRanking(path,{token=null,body,signal=AbortSignal.timeout(6500)}={}){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';
  const response=await fetch(api+path,{signal,headers,...body!==undefined&&{method:'POST',body:JSON.stringify(body)}});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error),{http:response.status});
  return data;
}

export function availableRankingTicket(){
  if(!onlineRanking()||!rankingPreferences().enabled)return null;
  const ticket=read(namespace+'ticket');
  return ticket&&supportedRankRules(ticket.rules)&&!read(jobPrefix+ticket.id)?{...ticket,rules:RANK_RULES}:null;
}
let refresh;
export function prepareRankingTicket(){
  if(!onlineRanking()||!rankingPreferences().enabled||availableRankingTicket()||navigator.onLine===false)return;
  return refresh??=fetchRanking('ticket',{token:rankingToken(true),body:{},signal:AbortSignal.timeout(4000)})
    .then(({ticket,rules})=>write(namespace+'ticket',{...ticket,rules}))
    .catch(()=>{}).finally(()=>{refresh=null;});
}
export function observeRankedCareer(horse,{retry=false}={}){
  if(!horse.rank||horse.debug?.active||horse.specialLineage||!onlineRanking())return;
  const id=horse.rank.id,key=jobPrefix+id;
  const previous=read(key);
  if(previous?.status==='retired'||previous?.status==='rejected'&&!retry&&
     !(horse.retired&&individualErrors.has(previous.error)))return;
  const turns=horse.turns.map(turn=>horse.branches[turn.step]??null);
  if(previous?.payload?.turns.length>turns.length)return;
  const start=horse.rank.start;
  const ownSire=start.sireId?.startsWith('line-');
  const individual=horse.retired&&(ownSire||start.damId)?{seed:horse.seed,parents:{
    ...(ownSire&&{sire:horse.sire}),
    ...(start.damId&&{dam:horse.mother}),
  }}:undefined;
  write(key,{status:'pending',created:previous?.created??Date.now(),error:previous?.error,individual,payload:{
    id,start:horse.rank.start,bornAt:horse.rank.bornAt,turns,retired:horse.retired,
    ...horse.retired&&{proof:careerProof(horse),retiredAt:previous?.payload?.retiredAt??Date.now()},
  }});
  void flushRanking();
}
export function rankedCareerStatus(horse){
  return horse.rank?read(jobPrefix+horse.rank.id)?.status??'pending':'unranked';
}
export function rankedCareerError(horse){
  return horse.rank?read(jobPrefix+horse.rank.id)?.error:horse.rankUnavailable;
}
let flushing=false,retry;
function emit(id){window.dispatchEvent(new CustomEvent('ranking-update',{detail:{id}}));}
function scheduleRetry(delay){
  clearTimeout(retry);
  retry=setTimeout(()=>void flushRanking(),delay);
}
async function sendCareer(job,token){
  const {payload,individual}=job;
  const submitIndividual=()=>fetchRanking('individual',{token,body:{...payload,...individual}});
  if(individual&&individualErrors.has(job.error))return submitIndividual();
  try{return await fetchRanking('progress',{token,body:payload});}
  catch(error){
    if(individual&&individualErrors.has(error.message))return submitIndividual();
    throw error;
  }
}
export async function flushRanking(){
  if(flushing||!onlineRanking()||navigator.onLine===false)return;
  const token=rankingToken();
  if(!token)return;
  flushing=true;
  let delayed=false;
  try{
    const jobs=[...keys()].filter(key=>key.startsWith(jobPrefix)).map(key=>[key,read(key)])
      .filter(([,value])=>value?.status==='pending').sort((a,b)=>a[1].created-b[1].created);
    for(const [key,job] of jobs){
      const {payload}=job;
      try{
        const received=await sendCareer(job,token);
        const fresh=read(key);
        if(fresh?.payload?.turns.length===payload.turns.length){
          // A later spin may have been queued while a request was in flight.
          if(fresh.payload.retired===payload.retired)write(key,received.retired?{status:'retired'}:
            {status:'sent',created:fresh.created,payload:fresh.payload});
        }
        emit(payload.id);
        prepareRankingTicket();
      }catch(error){
        const fresh=read(key);
        if(fresh?.status!=='pending')continue;
        if(error.message==='parent_pending'){
          write(key,{...fresh,error:error.message});
          emit(payload.id);
          delayed=!fresh.individual;
          continue;
        }
        if([400,404,413,422].includes(error.http)){
          const canRecover=!job.individual&&fresh.individual&&individualErrors.has(error.message);
          write(key,{...fresh,status:canRecover?'pending':'rejected',error:error.message});
          emit(payload.id);
          prepareRankingTicket();
          continue;
        }
        // Past acknowledged turns can be rejected when the same save is played in two tabs.
        if(error.message==='different_turns'){
          write(key,{...fresh,status:'rejected',error:error.message});
          emit(payload.id);
          continue;
        }
        delayed=true;return;
      }
    }
  }finally{
    flushing=false;
    if([...keys()].some(key=>key.startsWith(jobPrefix)&&read(key)?.status==='pending'))scheduleRetry(delayed?18000:250);
  }
}
export function startRankingSync(){
  if(!onlineRanking())return;
  prepareRankingTicket();
  void flushRanking();
  window.addEventListener('online',()=>{prepareRankingTicket();void flushRanking();});
  window.addEventListener('pageshow',()=>{prepareRankingTicket();void flushRanking();});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'){prepareRankingTicket();void flushRanking();}
  });
}
