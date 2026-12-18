import { BAL, WEIGHTS } from './config/game.js';
import { activeTrait } from './config/traits.js';
import { HILLS, calendarDay, meetingDate } from './config/program.js';
import { RACE_PRIORITY_RULES, revisedCareer, rulesAtLeast, YOUTH_CAREER_RULES } from './config/career-rules.js';
import { clamp, mean } from './random.js';

export const runningStyles=['逃げ','先行','差し','追込'];
const goingNames=['良','稍重','重','不良'];
const raceAbility=value=>value<=100?value:100+(value-100)*BAL.race.over100;
const europeanStallions=['英国','アイルランド','フランス'];
export function overseasBloodBonus(sire,surface){
  const match=surface==='芝'?europeanStallions.includes(sire?.country):sire?.country==='米国';
  return match?BAL.overseas.bloodBonus:0;
}

export function interpolate(surface,distance){
  const rows=WEIGHTS[surface];
  const end=rows.findIndex(([m])=>m>=distance);
  if(end===0)return rows[0][1];
  if(end<0)return rows.at(-1)[1];
  const [from,a]=rows[end-1],[to,b]=rows[end],t=(distance-from)/(to-from);
  return a.map((x,i)=>x+(b[i]-x)*t);
}
function rating(h,race,weights,going,age,gate){
  const R=BAL.race;
  const base=h.abilities.reduce((total,a,i)=>total+raceAbility(a)*weights[i]/100,0);
  const surface=race.surface==='芝'?h.apt.turf:h.apt.dirt;
  const trip=Math.max(0,Math.abs(race.distance-h.apt.distance)-h.apt.range/2)/Math.max(350,h.apt.range);
  return base - Math.min(2.4,trip)*R.distancePenalty + (surface-65)*R.surfaceFactor +
    (h.apt.wet-50)*going*R.goingFactor + (raceAbility(h.abilities[4])-50)*(HILLS[race.track]??0)*.045 +
    (h.temper-50)*.025 + (h.grit-50)*.035 + (h.jockey??0) - gate*.06 +
    (h.sex==='牝'?.6:0) - (h.fatigue??0)*R.fatigueFactor - (h.injuryHistory?.length?R.injuryPenalty*(h.scar??0):0) +
    (h.maturity??1)*1.5 - Math.max(0,age-7)*.38 + (activeTrait(h,race,going,gate)?.bonus??0) +
    (race.rule==='international'&&h.sire?overseasBloodBonus(h.sire,race.surface)-BAL.overseas.awayPenalty:0)+
    maturityAdvantage(h,race,age);
}
const classicSpringEnd=calendarDay('0621');
function maturityAdvantage(horse,race,age){
  if(!revisedCareer(horse)||race.grade<6||race.maxAge!==age)return 0;
  const {earlyTwo,earlyThree}=BAL.gradedFields;
  if(age===2)return earlyTwo[horse.growth]??0;
  if(age===3&&race.date<=classicSpringEnd)return earlyThree[horse.growth]??0;
  return 0;
}
function gradedFieldOffset(horse,race,age){
  const fields=BAL.gradedFields;
  if(age===2&&race.maxAge===2)return fields.juvenile[race.grade-6];
  if(age===3&&race.maxAge===3){
    const spring=race.date<=classicSpringEnd;
    if(race.grade===8&&horse.careerRules===YOUTH_CAREER_RULES){
      return spring?fields.previousThreeYearMajors.spring:fields.previousThreeYearMajors.autumn;
    }
    return (spring?fields.springClassic:fields.autumnClassic)[race.grade-6];
  }
  if(race.grade===8&&race.rule!=='international'&&!race.maxAge){
    const openMajor=horse.careerRules===YOUTH_CAREER_RULES?fields.previousOpenMajor:fields.openMajor;
    return openMajor+(fields.deepMajor[race.id]??0);
  }
  return 0;
}
export function estimateRating(horse,race,age){
  return rating(horse,race,interpolate(race.surface,race.distance),0,age,(BAL.field[race.grade]+1)/2);
}
export function oppositionLevel(horse,race,age){
  const majorIncrease=race.grade===8&&race.rule!=='international'&&rulesAtLeast(horse.careerRules,RACE_PRIORITY_RULES)?
    BAL.gradedFields.domesticMajorIncrease:0;
  return BAL.opposition[race.grade]+(age-3)*1.2+(horse.generation??0)-
    (horse.region==='地方'&&race.synthetic?8:0)+(race.strength??0)+
    (revisedCareer(horse)&&race.grade>=6?gradedFieldOffset(horse,race,age):0)+majorIncrease;
}
export function raceHorse(horse,race,rng,day){
  const {field,race:R}=BAL;
  const weight=interpolate(race.surface,race.distance), going=rng.weight([63,22,11,4]);
  const size=field[race.grade];
  const skill=oppositionLevel(horse,race,horse.age);
  const major=race.grade===8;
  const overseas=race.rule==='international';
  const fieldLevel=skill+4;
  function forecast(profile,lane){
    const score=rating(profile,race,weight,going,horse.age,lane);
    return major&&!overseas&&score<fieldLevel?fieldLevel+(score-fieldLevel)*R.majorWeakness:score;
  }
  const pack=[];
  const gate=rng.int(1,size);
  pack.push({id:'player',name:horse.name,profile:horse,lane:gate,forecast:forecast(horse,gate)});
  const rivals=overseas?[]:horse.rivals.filter(r=>horse.age>=r.startAge && horse.age<=r.endAge &&
    r.level>=race.grade-2 && r.level<=race.grade+1 && Math.abs(r.apt.distance-race.distance)<1000 &&
    (race.surface==='芝'?r.apt.turf:r.apt.dirt)>=52);
  const gates=Array.from({length:size},(_,i)=>i+1).filter(i=>i!==gate);
  for(let i=1;i<size;i++){
    const rival=(i<=2&&race.grade>=4)?rivals[i-1]:null;
    const lane=gates[i-1];
    const profile=rival ? {...rival,abilities:rival.abilities.map(v=>clamp(v+(Math.min(horse.age,5)-rival.peakAge)*2,0,100))} : {
      abilities: weight.map(()=>clamp(fieldLevel+rng.normal()*7,8,overseas?112:100)), apt:{distance:race.distance+rng.int(-250,250),range:800,turf:71,dirt:71,wet:rng.int(32,72)},
      style:rng.pick(runningStyles),grit:rng.int(32,72),temper:rng.int(40,70),jockey:rng.normal(),
    };
    const form=major&&!rival?(overseas?R.overseasFieldOffset:R.majorFieldOffset)+clamp(profile.jockey,-2,2)*R.majorFieldSpread:0;
    pack.push({id:rival?.id??`field-${i}`,name:rival?.name??`出走馬 ${lane}`,profile,lane,forecast:forecast(profile,lane)+form});
  }
  const market=[...pack].sort((a,b)=>b.forecast-a.forecast);
  const exp=pack.map(e=>Math.exp((e.forecast-market[0].forecast)/6.7));
  const sum=exp.reduce((a,b)=>a+b,0);
  pack.forEach((e,i)=>{e.odds=clamp(Math.round((sum*R.oddsMargin/exp[i])*10)/10,1,999);e.pop=market.indexOf(e)+1;});
  const pace=clamp((pack.filter(e=>e.profile.style==='逃げ').length-2)*.62+rng.normal()*.72,-2.5,2.5);
  pack.forEach(e=>{
    const style=runningStyles.indexOf(e.profile.style);
    e.closing=clamp(35.5-(raceAbility(e.profile.abilities[1])-45)*.045+(1.5-style)*.32+pace*.37+rng.normal()*.36+going*.3,29,46);
    e.performance=e.forecast+(style-1.25)*pace+raceAbility(e.profile.abilities[5])*.026 +
      rng.normal()*R.noise+rng.normal()*R.condition+(rng()-.5)*(e.profile.temper<42?8:3);
  });
  pack.sort((a,b)=>b.performance-a.performance);
  const best=pack[0], entry=pack.find(e=>e.id==='player'), position=pack.indexOf(entry)+1;
  const baseTime=race.distance/(race.surface==='芝'?16.55:15.94)+going*.55+Math.max(0,59-best.performance)*.065;
  const seconds=e=>Math.round((baseTime+(best.performance-e.performance)*.091)*100)/100;
  const margin=Math.round((best.performance-entry.performance)*.55*10)/10;
  const prize=Math.round(race.prize*(BAL.prizeShares[position-1]??0));
  const earnings=position===1? (race.grade<2?400:race.grade===2?500:race.grade===3?700:Math.round(race.prize*.48)):
    (race.grade>=6&&position===2?Math.round(race.prize*.15):0);
  return {id:race.id,name:race.name,slot:race.slot,age:horse.age,day,meeting:meetingDate(day),grade:race.grade,
    ...(race.gradeLabel?{gradeLabel:race.gradeLabel}:{}),
    surface:race.surface,distance:race.distance,rule:race.rule??'',
    region:overseas?'海外':race.rule==='jpn'?'交流':horse.region,track:race.track,going:goingNames[going],
    pace:pace>.6?'ハイ':pace<-.6?'スロー':'平均',position,size,odds:entry.odds,pop:entry.pop,clock:seconds(entry),closing:entry.closing,
    ...(activeTrait(horse,race,going,gate)?{traitHit:horse.traitId}:{}),
    margin,prize,earnings,rating:Math.round(entry.performance+43),rights:position<=3?race.rights:[],winner:best.name,
    field:pack.map(e=>({id:e.id,name:e.name,lane:e.lane,time:seconds(e),corner:Math.round((seconds(e)-e.closing)*100)/100,pop:e.pop,odds:e.odds})),
  };
}
export function recordRace(horse,r){
  horse.races.push(r);
  horse.lastRaceDay=r.day;
  const s=horse.stats;
  s.starts++;
  if(r.region==='中央')s.central++;
  if(r.position<=3)s.podium++;
  if(r.position===1){
    s.wins++;
    if(r.region==='中央')s.centralWins++;
    if(r.grade>=6)s.graded++;
    if(r.grade>=6&&r.region==='中央')s.centralGraded++;
    if(r.grade===8)s.major++;
  }
  s.prize+=r.prize;
  s.bestRating=Math.max(s.bestRating,r.rating);
  horse.earnings+=r.earnings;
  s.open ||= horse.earnings>=2400 && horse.region==='中央';
  horse.rights=[...new Set([...horse.rights,...r.rights])];
  for(const rival of horse.rivals){
    const rank=r.field.findIndex(e=>e.id===rival.id)+1;
    if(rank>0){rival.meetings++;rival.wins+=Number(rank===1);rival.beatPlayer+=Number(rank<r.position);}
  }
}
