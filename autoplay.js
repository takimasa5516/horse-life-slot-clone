import { advance, choose, createHorse, finish, options } from './engine.js';

export function autoChoice(h){
  const values=options(h)?.[1].map(option=>option[0])??[];
  const pick=(...ids)=>ids.find(id=>values.includes(id));
  return pick('rest','local') ??
    (h.step===3?pick(h.growth>=3?'wait':'early'):undefined) ??
    (h.step===6?pick((h.apt.surface??(h.apt.dirt>h.apt.turf+4?'ダート':'芝'))==='ダート'?'dirt':h.apt.distance<1750?'mile':'classic'):undefined) ??
    (h.step===8?pick('stay'):undefined) ??
    pick('continue') ?? values[0];
}
export function simulateOne(seed, config={}){
  const h=createHorse({seed,...config});
  config.onBirth?.(h);
  while(!h.retired){
    const choice=autoChoice(h);
    if(choice)choose(h,choice);
    const turn=advance(h);
    config.onTurn?.(h,turn);
  }
  finish(h);
  return h;
}
export function achievement(h){
  const s=h.stats;
  const distinction=h.result?.world?3:h.result?.triple?2:h.result?.legend?1:0;
  return distinction*100000+Math.floor(Math.log1p(s.prize)*100)+s.major*250+s.graded*110+s.centralWins*30+s.wins*8;
}
