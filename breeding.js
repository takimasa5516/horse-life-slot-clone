import {horseLook} from './horse-portrait.js';
import { pairing, surfaceType } from './pedigree.js';
import { sireTrait } from './config/traits.js';
import { BREED, HORSE_NAME_LIMIT } from './config/game.js';
import { NAME_STYLES, STANDALONE_NAMES } from './config/horse-names.js';
import { SIRES } from './config/pedigree.js';
import { clamp } from './random.js';

const namePools=new Map();
function poolsForLength(limit){
  if(namePools.has(limit))return namePools.get(limit);
  const forms=NAME_STYLES.flatMap(({forms,starts,ends})=>forms.map(([joiner,weight])=>{
    const pairs=starts.map(start=>{
      const prefix=start+joiner;
      const fitting=ends.filter(end=>prefix.length+end.length<=limit&&prefix.at(-1)!==end[0]&&
        start!==end&&(!joiner||!start.endsWith(joiner)));
      return {prefix,fitting};
    }).filter(({fitting})=>fitting.length>0);
    return {weight,pairs};
  })).filter(({pairs})=>pairs.length>0);
  const names=STANDALONE_NAMES.filter(name=>name.length>=Math.min(4,limit)&&name.length<=limit);
  forms.push({weight:4,names});
  const pool={forms,weights:forms.map(({weight})=>weight)};
  namePools.set(limit,pool);
  return pool;
}

export function horseName(rng,limit=HORSE_NAME_LIMIT){
  const {forms,weights}=poolsForLength(limit);
  // Keep both draws in the career stream so a name change does not move subsequent rolls.
  const {names,pairs}=forms[rng.weight(weights)];
  const offset=rng()*(names??pairs).length;
  const index=Math.floor(offset);
  if(names)return names[index];
  const {prefix,fitting}=pairs[index];
  return prefix+fitting[Math.floor((offset-index)*fitting.length)];
}

export function careerProfile(horse){
  const {starts,wins,graded,major,prize}=horse.stats;
  const {title,rarity,triple,won}=horse.result;
  return {starts,wins,graded,major,prize,title,rarity,triple,won:won.slice(0,5).map(race=>race.name)};
}

export function breed(horse,rng){
  const s=horse.stats, genes=horse.genes, mare=horse.sex==='牝';
  let path=mare && (horse.mother.family>45||s.wins) ? '繁殖牝馬' :
    !mare && (s.major || s.graded>=2 || (!horse.marketEntry&&s.graded&&genes>81)) ? '種牡馬' :
    s.major||s.graded>=2?'功労馬':horse.health>32?'乗馬':'休養牧場';
  if(horse.debug.breed)path=mare?'繁殖牝馬':'種牡馬';
  const result={path,foals:0,debut:0,winners:0,graded:0,major:0,prize:0,maxFee:0,services:0,topRank:null,heir:null,quality:0,representative:null,seasons:[]};
  if(path!=='繁殖牝馬'&&path!=='種牡馬')return result;
  const last=mare?BREED.mareSeasons:BREED.stallionSeasons;
  let market=clamp(12+s.major*15+s.graded*9+s.wins*2+horse.mother.family*.45,10,150);
  const crops=new Map();
  const active=SIRES.filter(sire=>!sire.legacy);
  for(let year=1;year<=last+BREED.firstDebut;year++){
    const partner=mare&&year<=last?rng.pick(active):null;
    const services=year>last?0:mare?1:clamp(Math.round(BREED.serviceBase*(market/72)+rng.normal()*12),5,235);
    const fee=mare||!services?0:Math.round((BREED.feeBase*market/60+25)/5)*5;
    const foals=(crops.get(year-BREED.firstFoal)||[]).length;
    const starters=crops.get(year-BREED.firstDebut)||[];
    let debut=0,winners=0,graded=0,major=0,prize=0;
    for(const foal of starters){
      if(rng()>BREED.baseDebut+(foal.quality-60)*.003)continue;
      debut++;
      if(rng()<clamp(.26+(foal.quality-55)*.010,.04,.72)){
        winners++;
        const score=foal.quality+rng.normal()*14;
        let grade=1;
        if(score>93){graded++;grade=2;}
        if(score>108){major++;grade=3;}
        const money=Math.round((grade===3?16000:grade===2?4300:560)*(1+rng()*1.4));
        prize+=money;
        if(!result.representative||money>result.representative.prize){
          result.representative={name:horseName(rng),sex:foal.sex,grade,prize:money,sire:foal.partner,serviceYear:year-BREED.firstDebut};
        }
        if(grade===3 && foal.sex==='牡' && !result.heir) result.heir=result.representative?.prize===money?result.representative.name:horseName(rng);
      }
    }
    const newCrop=[];
    for(let i=0;i<services;i++)if(rng()<.77){
      newCrop.push({sex:rng()<.5?'牝':'牡',quality:clamp((genes+horse.fertility)/2+market*.13+rng.normal()*14,15,100),partner:partner?.name??horse.name});
    }
    crops.set(year,newCrop);
    const rank=mare||!debut?null:Math.max(1,Math.floor(95/(1+prize/8600)));
    result.seasons.push({year,services,fee,partner:partner?.name??null,foals,debut,winners,graded,major,prize,rank});
    for(const [k,v] of Object.entries({services,foals,debut,winners,graded,major,prize}))result[k]+=v;
    result.maxFee=Math.max(result.maxFee,fee);
    if(rank!==null)result.topRank=Math.min(result.topRank??Infinity,rank);
    market=clamp(market*.91 + graded*5+major*18+winners*.30+4,10,170);
  }
  result.quality=Math.round(clamp(30+result.graded*(mare?9:.7)+result.major*(mare?16:2)+result.winners*(mare?4:.12),0,100));
  return result;
}

export function breedingStock(parent){
  if(!parent.retired||!parent.result)return null;
  const mare=parent.sex==='牝';
  if(!mare&&parent.result.breeding.path!=='種牡馬')return null;
  const id='line-'+(parent.runId??parent.seed);
  const base={id,name:parent.name,generation:parent.lineage?.generation??0,
    traitId:parent.traitId??null,parents:{sire:parent.sire.name,dam:parent.mother.name},
    availableYear:Number.parseInt(parent.birthday,10)+parent.age+1,
    ...(parent.specialLineage?{specialLineage:true,specialHorse:parent.specialHorse??null}:{}),
    ancestors:parent.pedigree?.ancestors??pairing(parent.sire,parent.mother).ancestors};
  const inherited=parent.peak.map(value=>value<=100?value:100+(value-100)*BREED.over100);
  const average=inherited.reduce((a,b)=>a+b,0)/inherited.length;
  const career=careerProfile(parent);
  const {foals,winners,graded,major,representative}=parent.result.breeding;
  const {distance,turf,dirt}=parent.apt;
  const surface=surfaceType(parent.apt);
  const highs=parent.careerHighs??parent.peak.map((v,i)=>Math.max(v,parent.abilities[i],...parent.turns.map(turn=>turn.abilities[i])));
  const profile=mare?
    {...base,family:clamp((parent.mother.family+parent.result.breeding.quality+average)/3,22,92),
      wins:parent.stats.wins,abilities:inherited,fertility:parent.fertility,talent:parent.talent,
      career,breeding:{foals,winners,graded,major,representative:representative?.name??null},
      blood:{distance,turf,dirt,surface,sturdy:parent.durability,growth:parent.growth},
      colour:parent.colour,look:parent.look??horseLook(parent.seed)}:
    {...parent.sire,...base,legacy:false,uncertain:true,distance,turf,dirt,surface,peak:parent.growth,
      abilityBoost:highs.indexOf(Math.max(...highs)),traitSireId:parent.sire.traitSireId??parent.sire.id,traitId:sireTrait(parent.sire),
      bias:inherited.map((v,i)=>clamp((v-average)*.013+parent.sire.bias[i]*.55,-.28,.53)),
      genes:clamp(Math.round((parent.genes-55)*.22),-6,10),career};
  return {mare,profile};
}

export function crossLineage(sire,dam){
  return {
    ...(sire?{sire}:{}), ...(dam?{dam}:{}),
    parent:[sire?.name,dam?.name].filter(Boolean).join(' × '),
    generation:Math.max(sire?.generation??0,dam?.generation??0)+1,
    year:Math.max(sire?.availableYear??2026,dam?.availableYear??2026),
  };
}

export function lineageFrom(parent){
  const b=parent.result?.breeding, stock=breedingStock(parent);
  if(!b?.representative||!stock)return null;
  const sire=stock.mare?SIRES.find(s=>s.name===b.representative.sire):stock.profile;
  const dam=stock.mare?stock.profile:null;
  const lineage=crossLineage(sire,dam);
  lineage.parent=parent.name;
  lineage.year=stock.profile.availableYear+b.representative.serviceYear;
  return {lineage};
}
