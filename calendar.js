import { BAL } from './config/game.js';
import { calendarDay, RACES, CLASS_NAMES, ENTRY_EARNINGS, SEASON_DAYS } from './config/program.js';
import { estimateRating, oppositionLevel } from './race.js';
import { hash, stream } from './random.js';
import { RACE_PRIORITY_RULES, revisedCareer, rulesAtLeast } from './config/career-rules.js';
export { CLASS_NAMES };

const minInterval=18;
const turfClassic=['satsuki','derby','oka','oaks'];
const dirtClassic=['haneda','td','jdc'];
export const isSpringClassic=race=>turfClassic.includes(race.id)||race.rights.some(id=>turfClassic.includes(id));
const programByAge=Array.from({length:11},(_,age)=>RACES.filter(r=>r.minAge<=age&&(!r.maxAge||age<=r.maxAge)));
const windows=Object.fromEntries(Object.entries({
  3:[['0601','0831']],
  4:[['0901','1015'],['1016','1130']],
  5:[['1201','1215'],['1216','1231']],
  6:[['0101','0430'],['0501','0621']],
  7:[['0622','0731'],['0801','0831']],
  8:[['0901','1015'],['1016','1231']],
  adult:[['0101','0430'],['0501','0831'],['0901','1231']],
}).map(([slot,spans])=>[slot,spans.map(span=>span.map(calendarDay))]));
export const seasonStart=age=>(age-2)*SEASON_DAYS;
const springTrials=[['0101','0331'],['0401','0430'],['0501','0621']].map(span=>span.map(calendarDay));
export function classicTrialWindows(age){
  const start=seasonStart(age);
  return springTrials.map(([from,to])=>[start+from,start+to]);
}
export function raceWindows(slot,age,limit){
  const start=seasonStart(age);
  const spans=windows[slot]??windows.adult;
  const selected=limit===2&&slot>=9?[spans[0],spans[2]]:spans.slice(0,limit);
  return selected.map(([from,to])=>[start+from,start+to]);
}

export function currentClass(horse) {
  if(!horse.stats.starts) return 0;
  if(!horse.stats.wins) return 1;
  if(horse.earnings<900) return 2;
  if(horse.earnings<1600) return 3;
  if(horse.earnings<2400) return 4;
  return 5;
}
function entryEarnings(race,age){
  const group=age===2?'juvenile':race.maxAge===3?(race.date<=windows[6].at(-1)[1]?'classicSpring':'threeYearOld'):race.circuit;
  return ENTRY_EARNINGS[group][race.grade-6];
}
export function eligible(horse,race,slot,date) {
  if(horse.injury||horse.retired||(horse.lastRaceDay!=null&&date-horse.lastRaceDay<minInterval))return false;
  if(race.synthetic)return race.grade===currentClass(horse);
  if(race.date!==undefined&&date!==seasonStart(horse.age)+race.date)return false;
  if(horse.age<race.minAge||(race.maxAge&&horse.age>race.maxAge))return false;
  if(race.sex==='filly'&&horse.sex!=='牝')return false;
  if(race.circuit==='JRA'&&horse.region!=='中央')return false;
  if(horse.races.some(previous=>previous.id===race.id&&previous.age===horse.age))return false;
  if(horse.rights.includes(race.id))return true;
  if(revisedCareer(horse)&&horse.age===2&&race.maxAge===2&&race.grade===8&&horse.stats.wins&&horse.earnings>=400){
    if(horse.races.some(previous=>previous.grade>=6&&previous.position<=3))return true;
    if(estimateRating(horse,race,2)>=oppositionLevel(horse,race,2)+BAL.gradedFields.juvenileMajorFloor)return true;
  }
  return horse.stats.wins>0&&horse.earnings>=entryEarnings(race,horse.age);
}
export function fitness(horse,race) {
  const distance=horse.plan.route==='mile'?1600:horse.apt.distance;
  return -Math.abs(distance-race.distance)/420+(race.surface===horse.plan.surface?3:-4);
}
function useRoute(horse,race,slot){
  const classic=horse.plan.route==='classic'||(revisedCareer(horse)&&horse.plan.route==='auto');
  return !(slot===6&&!classic&&isSpringClassic(race) ||
    slot===8&&!classic&&['rose','shion','kobe','stlite-kinen','kikka','shuka'].includes(race.id));
}
function racePreference(horse,race,slot){
  if(horse.plan.route==='classic'&&slot===6){
    if((horse.sex==='牝'?['oka','oaks']:['satsuki','derby']).includes(race.id))return 6;
    if(isSpringClassic(race))return 2;
  }
  if(horse.plan.surface==='ダート'&&horse.age===3&&dirtClassic.includes(race.id))return 6;
  if(horse.plan.route==='classic'&&slot===8&&['kikka','shuka'].includes(race.id))return 5;
  if(horse.plan.route==='mile'&&race.id==='nhk')return 5;
  return 0;
}
export function schedule(horse,slot,from,to,blockedDays=[],{minimumGrade=0}={}){
  if(horse.injury||horse.retired||horse.fatigue>70)return null;
  const grade=currentClass(horse);
  if(horse.region==='中央'&&horse.age>3&&grade<=1)return null;
  const window=raceWindows(slot,horse.age,3);
  const first=Math.max(from??window[0][0],(horse.lastRaceDay??-minInterval)+minInterval);
  const last=to??window.at(-1)[1];
  if(first>last)return null;
  const available=day=>day>=first&&day<=last&&blockedDays.every(block=>Math.abs(day-block)>=minInterval);
  const year=seasonStart(horse.age),surface=horse.region==='地方'?'ダート':horse.plan.surface;
  if(horse.stats.wins){
    const prioritizeGrade=horse.age>=4&&rulesAtLeast(horse.careerRules,RACE_PRIORITY_RULES);
    const repeatWeight=revisedCareer(horse)&&horse.age>=4?2.2+BAL.gradedFields.repeatPreference:2.2;
    let best,bestScore=-Infinity;
    for(const race of programByAge[horse.age]??[]){
      const day=year+race.date;
      const gradeFloor=prioritizeGrade&&best?best.grade:minimumGrade;
      if(race.grade<gradeFloor||race.surface!==surface||!available(day)||!useRoute(horse,race,slot)||!eligible(horse,race,slot,day))continue;
      const fit=fitness(horse,race);
      if(fit< -1||estimateRating(horse,race,horse.age)<oppositionLevel(horse,race,horse.age)-10)continue;
      const repeats=horse.races.filter(previous=>previous.id===race.id).length;
      // Among same-grade options, a small preference for variety still allows repeat campaigns.
      const repeatPenalty=prioritizeGrade?Math.min(2,repeats)*BAL.gradedFields.adultSameGradeRepeat:repeats*repeatWeight;
      const variation=stream({rng:hash(horse.seed+'/'+horse.age+'/'+race.id)})();
      const score=fit*1.65+(race.grade-5)*2+racePreference(horse,race,slot)-repeatPenalty+variation*2.4;
      if((prioritizeGrade&&race.grade>(best?.grade??0))||score>bestScore){best={...race,day};bestScore=score;}
    }
    if(best)return best;
  }
  if(minimumGrade>0)return null;
  let day=first;
  while(day<=last&&!available(day))day++;
  if(day>last)return null;
  const distance=Math.max(1200,Math.min(3200,Math.round((horse.plan.route==='mile'?1600:horse.apt.distance)/200)*200));
  const track=horse.region==='地方'?'大井':(surface==='ダート'?'中京':'東京');
  return {id:grade===0?'debut':`class-${day}`,name:horse.region==='地方'?`地方 ${CLASS_NAMES[grade]}`:CLASS_NAMES[grade],
    synthetic:true,slot,day,track,distance,surface,grade,prize:Math.round(BAL.classPrizes[grade]*(horse.region==='地方'?.38:1)),rights:[]};
}
