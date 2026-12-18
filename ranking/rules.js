import { CAREER_RULES, CAREER_RULE_VERSIONS } from '../config/career-rules.js';

export const RANK_RULES=CAREER_RULES;
export const supportedRankRules=rules=>CAREER_RULE_VERSIONS.includes(rules);
export const RANK_START_DATE='2026-12-09';
export const RATE_MIN=10;
const asiaTokyo=9*60*60*1000;
export const jstDay=time=>Math.floor((time+asiaTokyo)/86400000);
export function periodStart(period,time=Date.now()){
  const days={today:1,week:7,month:30,all:0};
  const length=Object.hasOwn(days,period)?days[period]:undefined;
  return length===undefined?null:length===0?0:jstDay(time)-length+1;
}
export function careerProof(horse){
  const {stats,races}=horse;
  return JSON.stringify([
    stats.starts,stats.wins,stats.centralWins,stats.graded,stats.major,stats.prize,
    races.map(race=>[race.id,race.day,race.position,race.prize]),
  ]);
}
export const damSireName=horse=>horse.mother?.parents?.sire??
  horse.mother?.ancestors?.find(a=>a.depth===1)?.name??null;
