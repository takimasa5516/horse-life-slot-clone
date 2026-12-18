import { JRA_2026, NAR_2026 } from './calendar-2026.js';

export const PROGRAM_YEAR=2026;
export const PROGRAM_SOURCES={
  JRA:'https://japanracing.jp/en/racing/schedule/graded/list/2026.html',
  NAR:'https://www.keiba.go.jp/dirtgraderace/2026/racelist/index.html',
};
const dayMs=86400000;
const jan1=Date.UTC(PROGRAM_YEAR,0,1);
export const SEASON_DAYS=365;
export const calendarDay=md=>(Date.UTC(PROGRAM_YEAR,Number(md.slice(0,2))-1,Number(md.slice(2)))-jan1)/dayMs;
export const ENTRY_EARNINGS={
  juvenile:[400,400,900],
  classicSpring:[400,900,1600],
  threeYearOld:[900,1200,1600],
  JRA:[2400,3200,4600],
  NAR:[2000,2600,3300],
};
export function meetingDate(day){
  const date=new Date(jan1+(day%SEASON_DAYS)*dayMs);
  return `${date.getUTCMonth()+1}月${date.getUTCDate()}日`;
}
function programSlot(age,date){
  if(age===2)return date<calendarDay('0901')?3:date<calendarDay('1201')?4:5;
  if(age===3)return date<calendarDay('0622')?6:date<calendarDay('0901')?7:8;
  return date<calendarDay('0901')?9:10;
}
const trials={
  tulip:['oka'],fillies:['oka'],yayoi:['satsuki'],spring:['satsuki'],churchill:['nhk'],newzealand:['nhk'],
  aoba:['derby'],flora:['oaks'],satsuki:['derby'],oka:['oaks'],haneda:['td'],td:['jdc'],kumotorisho:['haneda'],
  keihinhai:['haneda'],kozukatasho:['jdc'],rose:['shuka'],shion:['shuka'],kobe:['kikka'],'stlite-kinen':['kikka'],
};
function raceProgram(rows,circuit){
  return rows.map(([id,name,md,track,distance,surface,grade,minAge,maxAge,prize,sex])=>{
    const date=calendarDay(md);
    const age=maxAge||4;
    const series=circuit==='NAR'&&id!=='tokyo'?'Jpn':'G';
    return {id,name,date,slot:programSlot(age,date),track,distance,surface,grade:9-grade,prize,minAge,maxAge,sex,circuit,
      gradeLabel:series+['Ⅰ','Ⅱ','Ⅲ'][grade-1],rule:circuit==='NAR'?'jpn':sex||'',
      rights:trials[id]??[]};
  });
}
export const RACES=[...raceProgram(JRA_2026,'JRA'),...raceProgram(NAR_2026,'NAR')];
const international=[
  ['dubai-sheema','ドバイシーマクラシック',calendarDay('0328'),'メイダン',2410,'芝',3480000,'USD',6000000,11,
    'https://emiratesracing.com/racecard/2026-03-28/8'],
  ['arc','凱旋門賞',calendarDay('1004'),'パリロンシャン',2400,'芝',2857000,'EUR',5000000,14,
    'https://www.france-galop.com/en/content/prix-de-larc-de-triomphe-history-decider'],
  ['dubai-wc','ドバイワールドカップ',calendarDay('0328'),'メイダン',2000,'ダート',6960000,'USD',12000000,14,
    'https://emiratesracing.com/racecard/2026-03-28/9'],
  ['bc-classic','BCクラシック',calendarDay('1031'),'キーンランド',2000,'ダート',3640000,'USD',7000000,17,
    'https://www.breederscup.com/races/bcwc/2026'],
];
export const INTERNATIONAL_EXCHANGE={USD:150,EUR:165};
export const INTERNATIONAL_RACES=international.map(([id,name,date,track,distance,surface,first,currency,purse,strength,source])=>({
  id,name,date,track,distance,surface,first,currency,purse,strength,source,grade:8,rule:'international',
  prize:Math.round(first*INTERNATIONAL_EXCHANGE[currency]/10000),rights:[],
}));
export const CLASS_NAMES=['新馬','未勝利','1勝クラス','2勝クラス','3勝クラス','オープン・L','GⅢ','GⅡ','GⅠ'];
export const HILLS={'中山':1,'阪神':.7,'中京':.9,'東京':.5};
export const TRIPLES=[['satsuki','derby','kikka'],['oka','oaks','shuka'],['haneda','td','jdc']];
