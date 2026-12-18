import { appearanceTitles, titleStars } from './titles.js';
import { breedingStock } from './breeding.js';
import { ABILITY_MAX, BAL, normalizeTalentSetting } from './config/game.js';
import { sireTrait } from './config/traits.js';
import { CARE_PLANS, MARKET, MARKET_SIRES, marketAdvantage, ownedMareSalePrice, ownedSireFee, retirementMarePrice } from './config/market.js';
const BASE='horse-slot-v1:';
const defaults={volume:.80,mute:false,vibration:true,reduced:false,mode:'normal',music:1,sfx:1,talentSetting:'auto'};
const empty={count:0,completed:{},titles:{},unlocked:{},races:{},sires:{},best:{ability:0,prize:0,rarity:'N',fee:0,breed:0},history:[]};
let memory=new Map();
function read(key,fallback){
  try{return JSON.parse(globalThis.localStorage?.getItem(BASE+key)??memory.get(key))??structuredClone(fallback);}
  catch{return structuredClone(fallback);}
}
function write(key,value){
  const str=JSON.stringify(value);
  memory.set(key,str);
  try{globalThis.localStorage?.setItem(BASE+key,str);}catch{/* Storage can be unavailable in private browsing. */}
}
export function loadSettings(){
  const {fast,...saved}=read('settings',defaults);
  const mode=['normal','full','fast'].includes(saved.mode)?saved.mode:fast?'fast':'normal';
  return {...defaults,...saved,mode,talentSetting:normalizeTalentSetting(saved.talentSetting)};
}
export const saveSettings=settings=>write('settings',settings);
export const loadCrown=()=>read('crown',{text:'',position:'prefix'});
export const saveCrown=crown=>write('crown',crown);
export function loadRun(debug=false){
  const saved=read(debug?'debug-run':'run',null);
  const entry=debug?null:loadBreedingBook().entryRun;
  const horse=entry&&saved?.runId!==entry.runId?entry:saved;
  if(horse&&!horse.retired&&(horse.version??1)<2){
    const expansion=BAL.capExpansion[horse.talent]??0;
    horse.caps=horse.caps.map(cap=>Math.min(ABILITY_MAX,Math.max(BAL.capFloor,cap+expansion)));
    horse.version=2;
  }
  return horse;
}
export function saveRun(h){
  if(!h.debug.active){
    const entry=loadBreedingBook().entryRun;
    if(entry&&entry.runId!==h.runId)return;
  }
  write(h.debug.active?'debug-run':'run',h);
}
export const collection=(debug=false)=>read(debug?'debug-book':'book',empty);
export function loadBreedingBook(){
  const book=read('breeding-book',{mares:{},sires:{},offspring:{}});
  book.funds??=MARKET.initialFunds;
  book.transportJet??=false;
  book.credits??={};
  book.mareDecisions??={};
  book.archived??={};
  book.retiredMares??={};
  if(book.pendingMare?.profile)book.pendingMare.price=retirementMarePrice(book.pendingMare.profile);
  const profiles=[...Object.values(book.mares),...Object.values(book.archived),...Object.values(book.retiredMares)];
  const played=new Map();
  for(const child of Object.values(book.offspring)){
    if(!child.damId)continue;
    const results=played.get(child.damId)??{foals:0,winners:0,graded:0,major:0};
    results.foals++;
    results.winners+=Number(child.wins>0);
    results.graded+=Number(child.graded>0);
    results.major+=Number(child.major>0);
    played.set(child.damId,results);
  }
  for(const mare of profiles)if(played.has(mare.id))mare.played=played.get(mare.id);
  for(const roster of [book.mares,book.archived]){
    for(const [id,mare] of Object.entries(roster)){
      if(mare.uses==null){
        const uniqueName=profiles.filter(profile=>profile.name===mare.name).length===1;
        mare.uses=Object.values(book.offspring).filter(child=>child.damId===id||
          (uniqueName&&child.damId===undefined&&child.dam===mare.name)).length;
      }
      if(mare.uses>=MARKET.mareUseLimit){book.retiredMares[id]=mare;delete roster[id];}
    }
  }
  const mares=Object.keys(book.mares).reverse();
  for(const id of mares.slice(MARKET.mareSlots)){
    book.archived[id]=book.mares[id];
    delete book.mares[id];
  }
  return book;
}
export function buyTransportJet(){
  const book=loadBreedingBook();
  if(book.transportJet)return {error:'輸送用ジェットはすでに所有しています。'};
  if(book.funds<MARKET.transportJetPrice)return {error:'輸送用ジェットの購入には牧場資金が5億円必要です。'};
  book.funds-=MARKET.transportJetPrice;
  book.transportJet=true;
  write('breeding-book',book);
  return {purchased:true};
}
function ownedSireLine(profile,roster){
  const fatherId=sire=>sire.traitSireId??sire.ancestors?.find(a=>a.depth===1)?.id;
  let id=fatherId(profile);
  const seen=new Set([profile.id]);
  while(Object.hasOwn(roster,id)&&!seen.has(id)){
    seen.add(id);
    id=fatherId(roster[id]);
  }
  const traitSireId=seen.has(id)?null:id??null;
  return {traitSireId,traitId:sireTrait({...profile,traitSireId})};
}
function ownedSireParents(profile,book){
  const offspring=book.offspring[profile.id];
  const saved=book.entryRun;
  const current=saved&&profile.id==='line-'+(saved.runId??saved.seed)?saved:null;
  const [father,mother]=profile.ancestors?.filter(a=>a.depth===1)??[];
  return {
    sire:profile.parents?.sire??offspring?.sire??current?.sire?.name??father?.name,
    dam:profile.parents?.dam??offspring?.dam??current?.mother?.name??mother?.name,
  };
}
export function marketCatalog(book,historical=false){
  const owned=Object.values(book.sires).reverse().map(sire=>({...sire,
    ...ownedSireLine(sire,book.sires),
    parents:ownedSireParents(sire,book),
    owned:true, free:sire.free??MARKET.freeServices,
    fee:sire.fee??MARKET.feeMinOwned,
  }));
  const first=Object.keys(book.credits).length===0&&!owned.length;
  const roster=[...owned,...MARKET_SIRES.filter(sire=>(!sire.legacy||historical)&&(!sire.country||book.transportJet))]
    .map(sire=>({...sire,price:sire.free>0?0:sire.fee,
      locked:first&&(sire.owned||sire.fee>MARKET.initialFunds)}));
  if(!roster.some(sire=>!sire.locked&&sire.price<=book.funds)){
    const relief=roster.find(sire=>sire.id===MARKET.reliefSire);
    relief.price=0;
    relief.relief=true;
  }
  return roster;
}
export function beginBreedingRun({sireId,damId,historical,careId='standard',runId,makeHorse}){
  const book=loadBreedingBook(), previous=loadRun();
  if(previous&&(!previous.retired||!previous.result||(previous.marketEntry&&book.credits[previous.runId]==null)))return {error:'進行中の馬生を先に終えてください。'};
  if(book.pendingMare)return {error:'前回の牝馬の進路を先に決めてください。'};
  const catalog=marketCatalog(book,historical);
  const sire=catalog.find(s=>s.id===sireId);
  const care=CARE_PLANS.find(plan=>plan.id===careId);
  if(damId&&book.retiredMares[damId])return {error:'この牝馬は繁殖を引退しました。'};
  const dam=damId?book.mares[damId]:undefined;
  if(!sire||sire.locked||!care||(damId&&!dam)){
    return {error:'配合条件が変わりました。父馬と母馬を選び直してください。'};
  }
  const cost=sire.price+care.fee;
  if(cost>book.funds)return {error:'種付け料とケア費用の合計が牧場資金を超えています。'};
  const horse=makeHorse(sire,dam,marketAdvantage(sire.owned?0:sire.fee));
  horse.runId=runId;
  horse.marketEntry={fee:sire.price,damId:dam?.id??null};
  if(care.fee)Object.assign(horse.marketEntry,{careId:care.id,careFee:care.fee});
  book.funds-=cost;
  if(sire.owned&&sire.free>0)book.sires[sire.id].free=sire.free-1;
  if(dam&&++dam.uses>=MARKET.mareUseLimit){
    book.retiredMares[dam.id]=dam;
    delete book.mares[dam.id];
  }
  book.entryRun=horse;
  write('breeding-book',book);
  saveRun(horse);
  return {horse};
}
export function registerBreeding(h){
  if(h.debug.active||!h.retired||!h.result)return;
  const stock=breedingStock(h);
  const book=loadBreedingBook();
  const id=h.runId??h.seed;
  if(h.marketEntry&&book.entryRun?.runId!==id)return;
  if(h.marketEntry&&book.credits[id]==null){
    const gain=MARKET.finishGrant+Math.floor(h.stats.prize*MARKET.prizeShare);
    book.credits[id]=gain;
    book.funds+=gain;
  }
  if(stock?.mare){
    const {profile}=stock;
    const owned=book.mares[profile.id]??book.archived[profile.id]??book.retiredMares[profile.id];
    if(owned){
      owned.career??=profile.career;
      owned.breeding??=profile.breeding;
      owned.parents??=profile.parents;
    }else if(!book.mareDecisions[profile.id]){
      if(h.marketEntry){
        book.pendingMare={profile,price:retirementMarePrice(profile)};
      }else{
        const target=Object.keys(book.mares).length<MARKET.mareSlots?book.mares:book.archived;
        target[profile.id]={...profile,uses:0};
      }
    }
  }else if(stock){
    const {profile}=stock;
    const owned=book.sires[profile.id];
    const fee=ownedSireFee(profile.career);
    const trait=ownedSireLine(profile,book.sires);
    if(!owned)book.sires[profile.id]={...profile,...trait,fee,free:MARKET.freeServices};
    else{
      Object.assign(owned,trait);
      owned.parents=profile.parents;
      owned.abilityBoost??=profile.abilityBoost;
      if(!owned.career)Object.assign(owned,{career:profile.career,fee});
    }
  }
  if(h.mother.id||h.sire.generation!=null){
    book.offspring['line-'+id]={name:h.name,dam:h.mother.name,damId:h.marketEntry&&Object.hasOwn(h.marketEntry,'damId')?h.marketEntry.damId:h.mother.id??null,sire:h.sire.name,title:h.result.title,
      wins:h.stats.wins,graded:h.stats.graded,major:h.stats.major};
  }
  write('breeding-book',book);
}
export function decideMare(id,decision){
  const book=loadBreedingBook(), pending=book.pendingMare;
  if(!pending||pending.profile.id!==id||!['sell','keep'].includes(decision))return false;
  if(decision==='sell')book.funds+=pending.price;
  else {
    if(Object.keys(book.mares).length>=MARKET.mareSlots)return false;
    book.mares[id]={...pending.profile,uses:0};
  }
  book.mareDecisions[id]=decision;
  delete book.pendingMare;
  write('breeding-book',book);
  return true;
}
export function restoreMare(id){
  const book=loadBreedingBook();
  if(!Object.hasOwn(book.archived,id)||Object.keys(book.mares).length>=MARKET.mareSlots)return false;
  book.mares[id]=book.archived[id];
  delete book.archived[id];
  write('breeding-book',book);
  return true;
}
export function sellOwnedMare(id){
  const book=loadBreedingBook();
  const mare=book.mares[id]??book.archived[id];
  if(!mare||mare.id!==id)return null;
  const price=ownedMareSalePrice(mare);
  book.funds+=price;
  book.mareDecisions[id]='sold-owned';
  delete book.mares[id];
  delete book.archived[id];
  write('breeding-book',book);
  return price;
}
function updateRecordedTitle(book,row,title,stars){
  if(!row||row.title===title&&row.stars===stars)return false;
  book.unlocked??={...book.titles};
  book.titleStars??={};
  if(row.title!==title){
    for(const counts of [book.titles,book.unlocked]){
      if(counts[row.title]>1)counts[row.title]--;
      else delete counts[row.title];
      counts[title]=(counts[title]??0)+1;
    }
    if(!book.unlocked[row.title])delete book.titleStars[row.title];
  }
  row.title=title;row.stars=stars;
  book.titleStars[title]=stars;
  return true;
}
function recordAppearanceTitles(book,row,titles){
  if(!row||row.appearanceTitles||!titles.length)return false;
  row.appearanceTitles=titles;
  const unlocked=book.appearanceTitles??={};
  for(const title of titles)unlocked[title]=(unlocked[title]??0)+1;
  return true;
}
export function record(h){
  const book=collection(h.debug.active),s=h.stats,r=h.result;
  const id=h.runId??h.seed;
  const bookKey=h.debug.active?'debug-book':'book';
  const previous=book.completed[id];
  const stars=titleStars(h);
  const looks=appearanceTitles(h);
  if(previous!=null){
    const row=book.history.find(entry=>entry.number===previous);
    const titleChanged=updateRecordedTitle(book,row,r.title,stars);
    const appearanceAdded=recordAppearanceTitles(book,row,looks);
    if(titleChanged||appearanceAdded)write(bookKey,book);
    return previous;
  }
  const count=++book.count;
  book.completed[id]=count;
  book.unlocked??={...book.titles};
  book.titleStars??={};
  book.titleStars[r.title]=stars;
  book.titles[r.title]=(book.titles[r.title]??0)+1;
  book.unlocked[r.title]=(book.unlocked[r.title]??0)+1;
  for(const race of r.won.filter(a=>a.grade===8))book.races[race.name]=(book.races[race.name]??0)+1;
  const sire=book.sires[h.sire.name]??={count:0,wins:0,graded:0,major:0};
  sire.count++;sire.wins+=Number(s.wins>0);sire.graded+=Number(s.graded>0);sire.major+=Number(s.major>0);
  const ability=h.peak.reduce((a,b)=>a+b,0);
  book.best.ability=Math.max(book.best.ability,ability);
  book.best.prize=Math.max(book.best.prize,s.prize);
  if(BAL.rarity.indexOf(r.rarity)>BAL.rarity.indexOf(book.best.rarity))book.best.rarity=r.rarity;
  book.best.fee=Math.max(book.best.fee,r.breeding.maxFee);
  book.best.breed=Math.max(book.best.breed,r.breeding.quality);
  book.history.unshift({name:h.name,sire:h.sire.name,ability,title:r.title,stars,rarity:r.rarity,prize:s.prize,seed:h.seed,number:count});
  recordAppearanceTitles(book,book.history[0],looks);
  book.history=book.history.slice(0,80);
  write(bookKey,book);
  return count;
}
