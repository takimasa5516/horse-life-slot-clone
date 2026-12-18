import { HORSE_COATS, horseCoat, horseLook } from './horse-portrait.js';
import { inheritedTalentWeights, maternalBreeding, maternalTalent, ownedSireAbility, pairing, surfaceType } from './pedigree.js';
import { highestTitle, TITLE_POLICY } from './titles.js';
import { ABILITY_MAX, AGE, AWAKEN_SLOT, BAL, BRANCHES, FARMS, GROWTH, GROWTH_CURVES, GROWTH_WEIGHTS, HORSE_NAME_LIMIT, INJURIES, LIMIT_BREAK_MAX, PERIODS, RUSH_SLOT, RUSH_WINDOWS, SLOT, STABLES, TALENT, SIRE_PEAKS, CAREER_GATE, normalizeTalentSetting } from './config/game.js';
import { drawTrait, TRAITS } from './config/traits.js';
import { SIRES } from './config/pedigree.js';
import { MARKET, SURFACE_BREEDING, carePlan, marketSiresForRules } from './config/market.js';
import { TRIPLES, RACES, INTERNATIONAL_RACES } from './config/program.js';
import { APPEARANCE_RULES, CAREER_RULES, revisedCareer, rulesAtLeast } from './config/career-rules.js';
import { applySpecialHorse, specialBloodline, specialHorseKind } from './special-horses.js';
import { horseName, breed } from './breeding.js';
import { classicTrialWindows, currentClass, eligible, raceWindows, schedule, seasonStart } from './calendar.js';
import { estimateRating, oppositionLevel, raceHorse, recordRace, runningStyles } from './race.js';
import { clamp, hash, mean, stream } from './random.js';

const validIndex=(value,size)=>Number.isInteger(value)&&value>=0&&value<size;
const zeroStats=()=>({starts:0,central:0,centralWins:0,wins:0,podium:0,graded:0,centralGraded:0,major:0,prize:0,bestRating:0,open:false});
function playerName(name,generatedName,crown,seed){
  const manual=Array.from(String(name).trim().normalize('NFC')).slice(0,HORSE_NAME_LIMIT).join('');
  if(manual)return manual;
  const fixed=Array.from(String(crown?.text??'').trim().normalize('NFC')).slice(0,HORSE_NAME_LIMIT-1);
  if(!fixed.length)return generatedName;
  const text=fixed.join('');
  const suffix=crown.position==='suffix';
  if(suffix?generatedName.endsWith(text):generatedName.startsWith(text))return generatedName;
  const room=HORSE_NAME_LIMIT-fixed.length;
  const generated=generatedName.length<=room?generatedName:horseName(stream({rng:hash('crown-name:'+seed)}),room);
  return suffix?generated+text:text+generated;
}

function surfaceAptitude(sire,dam,blood,rng,seed){
  const params=SURFACE_BREEDING;
  const father=surfaceType(sire)??'芝',mother=surfaceType(blood);
  const inheritMother=mother&&mother!==father&&stream({rng:hash('surface-inheritance:'+seed)})()<params.mixedMotherChance;
  const surface=inheritMother?mother:father;
  const expectedTurf=parent=>parent.turf??86-(parent.dirt-38)*.46;
  const blend=(paternal,maternal)=>paternal+clamp(maternal-paternal,-params.maxMaternalShift,params.maxMaternalShift)*params.maternalShare;
  let turf=inheritMother?expectedTurf(blood):expectedTurf(sire);
  let dirt=inheritMother?blood.dirt:sire.dirt;
  if(mother===father){
    turf=blend(turf,expectedTurf(blood));
    dirt=blend(dirt,blood.dirt);
  }
  turf=Math.round(turf+rng.normal()*9);
  dirt=Math.round(dirt+(dam.abilities[4]-50)*.20+rng.normal()*9);
  if(surface==='ダート'){
    dirt=clamp(dirt,params.primaryFloor,100);
    turf=clamp(turf,25,dirt-params.minimumGap);
  }else{
    turf=clamp(turf,params.primaryFloor,100);
    dirt=clamp(dirt,18,turf-params.minimumGap);
  }
  return {surface,turf,dirt};
}

export function createHorse({seed='2026',name='',crown=null,sireId='',historical=false,debug={},lineage=null,advantage=null,careerRules=CAREER_RULES,allowSpecialHorses=true,setting='auto'}={}){
  const h={version:2,careerRules,seed:String(seed),rng:hash(seed),step:0,age:0,retired:false,debug:{...debug}};
  const rng=stream(h);
  const studs=SIRES.filter(s=>!s.legacy||historical);
  const randomSire=rng.pick(studs);
  const sire=lineage?.sire??studs.find(s=>s.id===sireId)??marketSiresForRules(careerRules).find(s=>s.id===sireId&&(!s.legacy||historical))??randomSire;
  const shape=rng.normal()*sire.spread;
  const weights=TALENT.map((p,i)=>p*Math.exp((i-2)*(sire.mean+shape*.11+(advantage?.talent??0))+(i>=4?sire.star:0)));
  const chosen=rng.weight(inheritedTalentWeights(weights,lineage?.dam));
  // 設定操作機能：デバッグ指定 > 通常設定操作 > 通常抽選 の優先度で素質を決定
  const normalizedSetting=normalizeTalentSetting(setting);
  let resolvedTalent=chosen;
  if(validIndex(debug.talent,6))resolvedTalent=debug.talent;
  else if(normalizedSetting==='56')resolvedTalent=rng()<.5?4:5;
  else if(normalizedSetting==='56r')resolvedTalent=rng()<(TALENT[4]/(TALENT[4]+TALENT[5]))?4:5;
  else if(/^[1-6]$/.test(normalizedSetting))resolvedTalent=Number(normalizedSetting)-1;
  const talent=resolvedTalent;
  const maternalBlood=advantage?lineage?.dam?.blood:null;
  const randomGrowth=rng.weight(GROWTH_WEIGHTS.map((p,i)=>p*Math.exp(-Math.abs(i-sire.peak)*.26
    -(maternalBlood?Math.abs(i-maternalBlood.growth)*MARKET.maternalGrowth:0))));
  const growth=validIndex(debug.growth,5)?debug.growth:randomGrowth;
  const family=rng.int(24,83);
  const generatedDam={name:horseName(rng),family,wins:rng.weight([29,27,21,13,7,3]),abilities:Array.from({length:6},()=>rng.int(29,70)),fertility:rng.int(32,83)};
  const dam=lineage?.dam??generatedDam;
  const cross=pairing(sire,dam);
  const deliberate=Boolean(lineage?.dam);
  if(lineage)h.lineage={parent:lineage.parent,generation:lineage.generation};
  const good=rng.int(0,5), weak=(good+rng.int(1,5))%6, duration=rng.weight([24,53,23]);
  const damDistance=maternalBlood?clamp(maternalBlood.distance-sire.distance,-800,800)*MARKET.maternalDistance:0;
  const damSturdy=maternalBlood?clamp(maternalBlood.sturdy-60,-25,25)*MARKET.maternalSturdy:0;
  const apt={distance:clamp(Math.round((sire.distance+damDistance+(dam.abilities[3]-dam.abilities[0])*4+rng.normal()*205)/50)*50,1200,3200),range:rng.int(500,1050),
    ...surfaceAptitude(sire,dam,lineage?.dam?.blood,rng,h.seed),wet:rng.int(28,88)};
  const complementary=deliberate&&!cross.risk&&(cross.course!=='砂向き配合'||apt.surface==='ダート')?
    {'スピード補完':0,'スタミナ補完':3,'砂向き配合':4}[cross.course]:undefined;
  h.pedigree={...cross,course:complementary===undefined?'':cross.course};
  const allowances=sire.bias.map((bias,i)=>bias+(deliberate?clamp(dam.abilities[i]-50,-24,24):dam.abilities[i]-50)*.006+(i===good?.13:i===weak?-.13:0));
  const abilities=allowances.map(b=>clamp(Math.round(BAL.initial[talent]+b*13+rng.normal()*4+(dam.family-50)*.07),1,55));
  if(sire.id==='contrail'){
    for(const i of sireFocus(sire))abilities[i]+=BAL.contrailStart;
  }
  const ownedAbility=ownedSireAbility(sire);
  if(ownedAbility!==null)abilities[ownedAbility]+=MARKET.ownedAbilityBoost;
  const focus=advantage?.cap?sireFocus(sire):[];
  const caps=allowances.map((b,i)=>{
    const inherited=Math.round(BAL.cap[talent]+b*23+rng.normal()*8+(dam.family-50)*.12);
    const extra=(i===complementary?4:0)+(focus.includes(i)?advantage.cap:0);
    return Math.min(ABILITY_MAX,Math.max(BAL.capFloor,inherited+BAL.capExpansion[talent])+extra);
  });
  const farm=rng.pick(FARMS), stable=rng.pick(STABLES);
  const colour=rng.weight([44,22,18,11,4.85,.15]);
  const newAppearance=rulesAtLeast(careerRules,APPEARANCE_RULES);
  h.look=horseLook(h.seed,newAppearance);
  Object.assign(h,drawTrait(h.seed,sire,dam));
  const maternal=maternalTalent(lineage?.dam);
  if(maternal!==null)h.maternalTalent=maternal;
  const inherited=maternalBreeding(lineage?.dam);
  if(inherited.floor)h.provenDamFloor=inherited.floor;
  const generatedName=horseName(rng);
  Object.assign(h,{sire,mother:dam,farm,stable,talent,growth,duration,abilities,caps,good,weak,allowances,
    name:playerName(name,generatedName,crown,h.seed),sex:rng()<.50?'牡':'牝',colour:horseCoat(h.seed,HORSE_COATS[colour],dam.colour,newAppearance),
    birthday:`${lineage?.year??2026}年${rng.int(2,5)}月${rng.int(1,28)}日`,weight:rng.int(400,540),price:Math.round((350+rng()*1400+talent*450+dam.family*22)/10)*10,
    apt,temper:clamp(rng.int(32,76)+sire.temper,18,94),grit:rng.int(28,92),durability:clamp(rng.int(32,85)+sire.sturdy+Math.round(damSturdy)-(cross.risk?14:0),15,98),
    recovery:clamp(rng.int(40,89)+(deliberate&&cross.crosses.length===0?5:0),0,100),style:rng.pick(runningStyles),genes:clamp(dam.fertility*.35+38+sire.genes+rng.normal()*14,15,99),fertility:rng.int(37,91),
    jockey:stable.jockey,health:100,fatigue:0,injury:null,injuryHistory:[],scar:0,rush:0,rushMode:null,limitBreaks:0,stagnation:0,unlocks:[],
    generation:rng.normal()*1.6,region:'',plan:{debut:'early',route:apt.surface==='ダート'?'dirt':'classic',surface:apt.surface},stats:zeroStats(),
    earnings:0,rights:[],races:[],events:[],turns:[],branches:{},peak:abilities.slice(),careerHighs:abilities.slice(),peakAge:0,revived:false,
  });
  const levels=[5,7,8,8,6];
  h.rivals=levels.map((level,i)=>{
    const name=horseName(rng), power=BAL.opposition[level]+rng.normal()*4;
    return {id:'rival-'+i,name,level,startAge:[2,3,4,4,2][i],endAge:[4,5,7,8,6][i],peakAge:[2,3,5,5,4][i],sire:i===4?sire.name:rng.pick(SIRES).name,
      abilities:abilities.map(()=>clamp(Math.round(power+rng.normal()*5),12,100)),apt:{distance:apt.distance+rng.int(-500,500),range:850,turf:rng.int(46,94),dirt:rng.int(48,91),wet:rng.int(35,85)},
      style:rng.pick(runningStyles),temper:rng.int(37,82),grit:rng.int(40,89),growth:rng.pick(GROWTH),meetings:0,wins:0,beatPlayer:0};
  });
  if(allowSpecialHorses){
    const special=specialHorseKind(String(name),sire.id,dam);
    if(special)applySpecialHorse(h,special);
    else if(specialBloodline(sire,dam))h.specialLineage=true;
  }
  return h;
}
export const total=h=>h.abilities.reduce((a,b)=>a+b,0);
export function rank(value){
  if(value>=125)return 'EX';
  if(value>100)return 'SS';
  return ['G','F','E','D','C','B','A','S'][clamp(Math.floor(value/10)-2,0,7)];
}
export function earlyDebutReady(h){
  if(!['中央','地方'].includes(h.region)||h.stats.starts||h.injury||h.retired||
     h.health<CAREER_GATE.earlyHealth||h.fatigue>CAREER_GATE.earlyFatigue)return false;
  const prepared={...h,age:2,maturity:GROWTH_CURVES[h.growth][3]};
  const race=schedule(prepared,3);
  return !!race&&race.grade===0&&estimateRating(prepared,race,2)>=oppositionLevel(prepared,race,2)+4-CAREER_GATE.earlyGap;
}
export function classicReady(h){
  if(h.region!=='中央'||!h.stats.centralWins||h.injury||h.retired||h.apt.surface==='ダート'||h.apt.turf<CAREER_GATE.classicTurf)return false;
  const targets=h.sex==='牝'?['oka','oaks']:['satsuki','derby'];
  return RACES.some(race=>race.slot===6&&race.surface==='芝'&&
    (targets.includes(race.id)||race.rights.some(id=>targets.includes(id)))&&
    eligible({...h,age:3},race,6,seasonStart(3)+race.date)&&estimateRating(h,race,3)>=CAREER_GATE.classicRating);
}
export function options(h){
  if(h.retired || h.step>=12 || h.branches[h.step])return null;
  if(h.injury?.remaining>=2&&h.step>3)return ['脚部の判断',[['rest','長期休養','回復を待つ。休養中は出走しない。'],['retire','引退','負担を避けて引退後の進路へ。']]];
  if(h.step===7&&h.stats.centralWins===0&&h.region==='中央')return ['未勝利後の進路',[['local','地方転籍','ダート中心の地方競馬へ。相手関係と賞金が変わる。'],['retire','引退','競走生活を終える。'],['stay','中央で続行','残る未勝利の機会に挑戦する。']]];
  if(h.step>=9 && h.region==='中央' && !h.stats.wins)return ['中央未勝利の進路',[['local','地方転籍','地方の番組で初勝利を目指す。'],['retire','引退','中央の3歳未勝利戦を終え、次の馬生へ。']]];
  if(h.step===3&&!earlyDebutReady(h))return null;
  if(h.step===6&&!classicReady(h))return null;
  if(h.step===8&&h.region!=='中央')return null;
  return BRANCHES[h.step]??null;
}
export function choose(h,value){
  if(!options(h)?.[1].some(([id])=>id===value))return false;
  h.branches[h.step]=value;
  if(h.step===3&&['early','wait'].includes(value))h.plan.debut=value;
  if(h.step===6&&['classic','mile','dirt'].includes(value)){h.plan.route=value;h.plan.surface=value==='dirt'?'ダート':'芝';}
  if(h.step===8&&['turf','dirt'].includes(value))h.plan.surface=value==='dirt'?'ダート':'芝';
  if(value==='local'){h.region='地方';h.plan.surface='ダート';}
  if(value==='rest')h.fatigue=Math.max(0,h.fatigue-18);
  return true;
}
export function sireFocus(sire){
  return sire.bias.map((weight,i)=>({weight,i})).sort((a,b)=>b.weight-a.weight).slice(0,2).map(item=>item.i);
}
function sirePeak(h){
  const [from,to]=SIRE_PEAKS[h.sire.peak];
  return h.step>=from&&h.step<=to;
}
function growthProgress(h,i){
  const reference=clamp(h.caps[i]-BAL.capExpansion[h.talent],BAL.capFloor,100);
  return Math.min(1,h.abilities[i]/reference);
}
export function probabilities(h,i){
  const period=Math.min(11,h.step);
  const timing=Math.log(GROWTH_CURVES[h.growth][period]);
  const near=growthProgress(h,i);
  const facility=period<3?h.farm.training:h.stable.training;
  const rushLift=h.rush?(h.rushMode==='awaken'?BAL.special.awakenLift:BAL.special.rushLift):0;
  const lift=BAL.talentLift[h.talent]+timing*.55+(facility-1)*.7+h.allowances[i]*.33+rushLift+(sirePeak(h)?h.sire.bias[i]*.52:0)-Math.max(0,near-.68)*.57;
  const weights=SLOT.map(([base],tier)=>base*Math.exp((tier-1.65)*lift));
  const sum=weights.reduce((a,b)=>a+b,0);
  return weights.map(w=>w/sum);
}
function peakEnd(h){
  const natural=BAL.peakAges[h.growth]+h.duration-1;
  return h.growth<2?natural:Math.max(natural,AGE.at(-1)-1);
}
function grow(h,rng,force,notes){
  const P=BAL.special;
  const awakenUpgradeP=h.talent>=4?.25:.15;
  // RUSH突入・継続・覚醒RUSH昇格判定（本格化RUSHは75%・無制限、覚醒RUSHは95%・無制限）
  if(force?.event==='awaken'){
    h.rush=h.rush?h.rush+1:1;
    h.rushMode='awaken';
    notes.push('覚醒RUSH突入');
  }else if(force?.event==='rush'){
    h.rush=1;
    h.rushMode='normal';
    notes.push('本格化覚醒');
  }else if(h.rush){
    const isAwaken=h.rushMode==='awaken';
    const keepP=isAwaken?P.awakenKeep:P.keep;
    if(rng()<keepP){
      if(!isAwaken&&rng()<awakenUpgradeP){
        h.rushMode='awaken';
        h.rush++;
        notes.push('覚醒RUSH突入');
      }else{
        h.rush++;
        notes.push(isAwaken?'覚醒RUSH継続':'本格化RUSH継続');
      }
    }else{
      h.rush=0;
      h.rushMode=null;
      notes.push(isAwaken?'覚醒RUSH終了':'本格化RUSH終了');
    }
  }else if(rng()<RUSH_WINDOWS[h.growth][h.step]+(sirePeak(h)?P.peakRush:0)){
    h.rush=1;
    if(rng()<awakenUpgradeP){
      h.rushMode='awaken';
      notes.push('覚醒RUSH突入');
    }else{
      h.rushMode='normal';
      notes.push('本格化覚醒');
    }
  }
  const draw=h.abilities.map((_,i)=>rng.weight(probabilities(h,i)));
  const forcedRevival=force?.event==='rainbow-revival';
  const forcedColor=validIndex(force?.color,7);
  if(forcedColor)draw.fill(force.color);
  const chosen=rng();
  if(forcedRevival){draw[h.good]=6;}
  else if(force?.event==='freeze'||(!forcedColor&&chosen<P.freeze)){
    draw.fill(6);
    h.caps=h.caps.map(cap=>Math.min(Math.max(ABILITY_MAX,cap),cap+P.awakeningCap[h.talent]));
    notes.push('フリーズ覚醒');
    // フリーズ覚醒発生時は覚醒RUSHへ突入・昇格させる
    if(h.rushMode!=='awaken'){
      for(let idx=notes.length-1;idx>=0;idx--){
        if(notes[idx]==='本格化RUSH終了'||notes[idx]==='覚醒RUSH終了')notes.splice(idx,1);
      }
      h.rush=Math.max(1,h.rush);
      h.rushMode='awaken';
      notes.push('覚醒RUSH突入');
    }
  }
  else if(!forcedColor&&h.mother.family>60&&chosen<P.freeze+P.bloom*(1+h.talent*.15)){
    draw[h.good]=5;draw[(h.good+2)%6]=5;notes.push('良血開花');
  } else if(!forcedColor&&chosen<P.freeze+P.bloom+P.monster*(1+h.talent*.19)){
    draw[h.good]=6;notes.push('怪物の片鱗');
  } else if(!forcedColor&&h.stagnation>=1&&rng()<P.turnaround){draw[h.good]=Math.max(5,draw[h.good]);notes.push('調教一変');}
  // 限界突破イベント判定（通常・RUSH中の抽選に加え、能力キャップ接近時やデバッグ指定で発動）
  const nearCapCount=h.abilities.filter((v,i)=>v>=h.caps[i]*.85).length;
  const lbProb=(h.rush?P.limitBreakRushRate:P.limitBreakRate)+(nearCapCount>0?.035:0);
  const limitBreak=force?.event==='limit-break'||(!forcedColor&&force?.event!=='freeze'&&h.caps.some(c=>c<LIMIT_BREAK_MAX)&&rng()<lbProb);
  if(limitBreak){
    h.limitBreaks=(h.limitBreaks??0)+1;
    h.caps=h.caps.map(cap=>Math.min(LIMIT_BREAK_MAX,cap+P.limitBreakCapBonus));
    if(!forcedColor){
      draw[h.good]=Math.max(5,draw[h.good]);
      draw[(h.good+2)%6]=Math.max(5,draw[(h.good+2)%6]);
    }
    notes.push('限界突破');
  }
  if(rng()<P.temper){h.temper=Math.min(100,h.temper+10);if(!forcedColor)draw[5]=Math.max(draw[5],4);notes.push('気性改善');h.unlocks.push('気性');}
  const maxAge=peakEnd(h);
  const slotTable=h.rush?(h.rushMode==='awaken'?AWAKEN_SLOT:RUSH_SLOT):SLOT;
  const slots=draw.map((color,i)=>{
    const [_,lo,hi]=slotTable[color], v=h.abilities[i];
    const lbBonus=limitBreak?rng.int(P.limitBreakGain[0],P.limitBreakGain[1]):0;
    const raw=rng.int(lo,hi)+lbBonus;
    const near=growthProgress(h,i);
    const pastPeak=h.age>maxAge;
    const fade=!pastPeak?0:h.growth>=2?1:Math.round((h.age-maxAge)*.95+(i===0||i===1?.8:0));
    const training=h.injury?.remaining? .72 : 1;
    // 覚醒RUSH・限界突破時は上限手前の減衰を無効化し、本格化RUSH中も減衰を緩和する
    const nearFactor=(h.rushMode==='awaken'||limitBreak)?1:Math.max(h.rush?.65:.32,1-Math.max(0,near-.68)*1.8);
    const gain=Math.round(raw*training*nearFactor);
    const delta=clamp(v+gain-fade,0,h.caps[i])-v;
    return {color,delta,...(color===6&&delta>0&&delta<lo?{rolled:raw}:{})};
  });
  const deltas=slots.map(slot=>slot.delta);
  h.abilities=h.abilities.map((v,i)=>v+deltas[i]);
  if(h.careerHighs)h.careerHighs=h.careerHighs.map((high,i)=>Math.max(high,h.abilities[i]));
  if(deltas.some(v=>v<0))notes.push('衰え');
  h.stagnation=mean(deltas)<1.8?h.stagnation+1:0;
  if(total(h)>h.peak.reduce((a,b)=>a+b,0)){h.peak=h.abilities.slice();h.peakAge=h.age;}
  return slots;
}
function health(h,rng,force,notes){
  const R=BAL.health;
  h.fatigue=clamp(h.fatigue* .57 - h.stable.rest*h.farm.rest*h.recovery*.085 + R.trainingLoad,0,100);
  if(h.injury){
    h.injury.remaining--;
    h.health=Math.min(100,h.health+10);
    if(h.injury.remaining<=0){
      if(rng()<h.injury.recovery){h.injury=null;h.scar=.25;h.revived=true;notes.push('奇跡の復活');}
      else if(h.injury.severe){h.retired=true;notes.push('脚部不安で引退');}
      else h.injury.remaining=1;
    }
    return;
  }
  const recur=h.injuryHistory.at(-1)?.recurrence??0;
  const p=(R.baseRisk+h.fatigue*R.fatigueRisk+Math.max(0,h.age-5)*.013+recur*.11)*(1.25-h.durability*.008)/h.stable.care;
  const risk=h.specialHorse?0:h.marketEntry?.careId?carePlan(h.marketEntry.careId).risk:1;
  if(force?.event==='injury'||rng()<p*risk){
    const i=force?.event==='injury'?5:rng.weight(INJURIES.map(row=>row[4]));
    const [name,rest,recovery,recurrence]=INJURIES[i];
    h.injury={name,remaining:rest,recovery,recurrence,severe:i>=4};
    h.injuryHistory.push({name,age:h.age,step:h.step,recurrence});
    h.health=clamp(h.health-(i>=4?37:18),0,100);
    notes.push(i>=4?'突然の暗転':name);
    if(i>=4&&force?.event!=='injury'&&rng()<.14)h.retired=true;
  }else h.health=Math.min(100,h.health+5);
}
function debut(h,rng,notes){
  const R=BAL.health;
  if(h.region||h.step<2)return;
  if(h.specialHorse){h.region='中央';return;}
  const ready=clamp((total(h)/6-15)*.009 + (h.durability-55)*.0015,-.18,.18);
  if(rng()<R.debutCentral+ready) h.region='中央';
  else if(rng()<R.debutLocal+ready){h.region='地方';h.plan.surface='ダート';}
  else {h.region='未登録';notes.push('デビューに向けて調整中');}
}
function compete(h,rng,slot,age,limit,notes){
  const races=[];
  const raceLoad=h.marketEntry?.careId?carePlan(h.marketEntry.careId).raceLoad:1;
  const yearStart=seasonStart(age);
  const travel=BAL.overseas;
  const surface=surfaceType(h.apt);
  const qualifying=age>=travel.minAge&&age<=travel.maxAge&&h.stats.major>0&&h.stats.bestRating>=travel.qualifyingRating&&
    h.races.some(r=>r.region!=='海外'&&r.grade===8&&r.surface===surface&&r.position===1);
  const overseas=qualifying?INTERNATIONAL_RACES.filter(r=>r.surface===surface&&!h.races.some(previous=>previous.id===r.id)&&
    estimateRating({...h,fatigue:0},r,age)>=travel.minRating).sort((a,b)=>a.date-b.date):[];
  function run(race,day,abroad=false){
    if(abroad)notes.push('海外遠征 · '+race.name);
    const result=raceHorse(h,race,rng,day);
    result.slot=slot;
    recordRace(h,result);
    races.push(result);
    if(result.traitHit&&!h.traitKnown){
      h.traitKnown=true;
      notes.push(`隠れ特性が判明「${TRAITS[h.traitId].name}」`);
    }
    h.fatigue=clamp(h.fatigue+BAL.health.raceLoad/h.stable.rotation*raceLoad+(abroad?travel.travelLoad:0),0,100);
    h.scar*=.85;
    if(result.position===1&&h.races.length>1&&h.stats.wins===1)notes.push('初勝利');
    if(!h.unlocks.includes('脚質'))h.unlocks.push('脚質');
    if(!h.unlocks.includes('距離')&&h.stats.starts>=2)h.unlocks.push('距離');
    if(!h.unlocks.includes('馬場')&&(h.stats.starts>=3||rng()<h.stable.detect)){
      h.unlocks.push('馬場');
      if(h.apt.surface)notes.push(h.apt.surface+'適性が判明');
      else if(h.apt.dirt>h.apt.turf+8){notes.push('ダート転向');h.plan.surface='ダート';}
    }
  }
  function runTravel(race){
    const day=yearStart+race.date, interval=day-(h.lastRaceDay??day);
    const rest=clamp((interval-18)*travel.restPerDay,0,travel.maxRest);
    const fresh={...h,fatigue:Math.max(0,h.fatigue-rest)};
    if(interval<18||fresh.fatigue>travel.maxFatigue||h.injury||h.retired||
      estimateRating(fresh,race,age)<travel.minRating)return;
    h.fatigue=fresh.fatigue;
    run(race,day,true);
  }
  const trialSeason=revisedCareer(h)&&slot===6&&h.region==='中央'&&h.stats.centralWins>0;
  const windows=trialSeason?classicTrialWindows(age):raceWindows(slot,age,limit);
  const winterMajor=revisedCareer(h)&&slot===5?
    schedule(h,slot,windows[0][0],windows.at(-1)[1],[],{minimumGrade:8}):null;
  for(const [index,[from,to]] of windows.entries()){
    const nextDomestic=()=>{
      const blocked=overseas.map(race=>yearStart+race.date);
      if(winterMajor&&h.fatigue<=70){
        if(winterMajor.day>=from&&winterMajor.day<=to&&eligible(h,winterMajor,slot,winterMajor.day))return winterMajor;
        if(winterMajor.day>to)blocked.push(winterMajor.day);
      }
      return schedule(h,slot,from,to,blocked,{minimumGrade:trialSeason&&index===0?6:0});
    };
    let domestic=nextDomestic();
    while(overseas.length&&yearStart+overseas[0].date<=(domestic?.day??to)){
      runTravel(overseas.shift());
      domestic=nextDomestic();
    }
    if(domestic)run(domestic,domestic.day);
  }
  for(const race of overseas)runTravel(race);
  return races;
}
export function advance(h,force){
  if(h.retired||h.step>=12||options(h))return null;
  if(!h.debug.active)force=null;
  const rng=stream(h), step=h.step, notes=[];
  const selection=h.branches[step];
  if(step===3&&!selection)h.plan.debut='wait';
  if(step===6&&!selection){
    const surface=h.apt.surface??(h.apt.dirt>h.apt.turf+4?'ダート':'芝');
    const dirt=h.region==='地方'||surface==='ダート';
    h.plan.surface=dirt?'ダート':'芝';
    h.plan.route=dirt?'dirt':h.apt.distance<1750?'mile':'auto';
  }
  h.age=AGE[step];
  if(selection==='retire'||selection==='breed'){
    h.retired=true;notes.push('現役引退');
  }
  if(step===3&&!selection)notes.push('早期デビューを見送り、秋へ調整');
  const slots=h.retired?[]:grow(h,rng,force,notes);
  if(!h.retired)health(h,rng,force,notes);
  if(!h.retired)debut(h,rng,notes);
  if(step>=4&&h.region==='未登録'&&!h.injury&&!h.retired){
    if(rng()<.12){
      h.region='地方';h.plan.surface='ダート';
      if(step>4)notes.push('休養明けに地方登録');
    }else{h.retired=true;notes.push('未出走で引退');}
  }
  let races=[];
  if(!h.retired&&!h.injury&&step>=3&&!(step===3&&h.plan.debut==='wait')&&h.region!=='未登録'){
    h.maturity=GROWTH_CURVES[h.growth][step];
    races=compete(h,rng,step,h.age,step>=9?3:step>=4?2:1,notes);
  }
  if(step===11&&!h.retired){
    for(let age=7;age<=BAL.health.ageLimit;age++){
      if(rng()>.67-(age-7)*.09 || !h.stats.wins || h.health<35)break;
      h.age=age;
      if(age>peakEnd(h)){
        const before=h.abilities;
        h.abilities=before.map((v,i)=>Math.max(0,v-(h.growth>=2?1:BAL.ageDecay+(i===0?1:0))));
        if(h.abilities.some((v,i)=>v<before[i]))notes.push('衰え');
      }
      health(h,rng,null,notes);
      if(h.retired)break;
      if(!h.injury)races.push(...compete(h,rng,step,age,2,notes));
    }
    h.retired=true;
  }
  const turn={step,period:PERIODS[step],age:h.age,slots,notes:[...new Set(notes)],races,abilities:h.abilities.slice()};
  h.turns.push(turn);
  for(const note of turn.notes)h.events.push(note);
  h.step++;
  return turn;
}
export function assess(h){
  const s=h.stats;
  const won=h.races.filter(r=>r.position===1);
  const ids=new Set(won.map(r=>r.id));
  const triple=TRIPLES.find(idsToWin=>idsToWin.every(id=>ids.has(id)));
  const turfTriple=triple&&triple[0]!=='haneda';
  const domesticMajors=won.filter(r=>r.grade===8&&r.region!=='海外');
  const world=won.some(r=>r.grade===8&&r.region==='海外');
  const yearMajors=Object.values(domesticMajors.reduce((a,r)=>(a[r.age]=(a[r.age]??0)+1,a),{}));
  const annual=yearMajors.some(n=>n>=3)||s.major>=4||Boolean(triple);
  const legend=(domesticMajors.length>=7&&new Set(domesticMajors.map(r=>r.id)).size>=4)||(turfTriple&&domesticMajors.length>=5);
  const rarity=world?'WR':legend?'LR':annual?'UR':s.major>=2?'SSR':s.major?'SR+':s.graded?'SR':s.open||h.region==='地方'&&s.wins>=2?'R+':s.wins?'R':'N';
  return {rarity,triple:!!triple,annual,legend,world,won:won.sort((a,b)=>b.grade-a.grade||b.prize-a.prize||a.day-b.day)};
}
export function finish(h){
  if(!h.retired)return null;
  if(!h.result){
    const assessment=assess(h), breeding=breed(h,stream(h));
    h.result={...assessment,breeding};
  }
  const result=h.result;
  if(result.titlePolicy!==TITLE_POLICY){
    const title=highestTitle(h,result);
    result.title=title.name;
    result.titleReason=title.source;
    result.titleId=title.id;
    result.titleStars=title.stars;
    result.titlePolicy=TITLE_POLICY;
  }
  delete result.titles;
  return result;
}
