import { ABILITY_MAX } from './config/game.js';

const specialHorses={
  founder:{name:'フチアンプエプエー',sex:'牝',colour:'白毛',ribbon:'pink',mark:1,distance:2000,
    abilities:[102,109,106,101,96,102]},
  puetsky:{name:'プエツキー',sex:'牡',colour:'芦毛',ribbon:'blue',mark:2,distance:2200,
    abilities:[112,115,109,111,102,108]},
};

export function specialHorseKind(name,sireId,dam){
  if(sireId==='win-bright'&&dam?.specialHorse==='founder')return 'puetsky';
  if(name.trim().normalize('NFC')===specialHorses.founder.name)return 'founder';
  return null;
}

export const specialBloodline=(sire,dam)=>Boolean(sire?.specialLineage||dam?.specialLineage);

export function applySpecialHorse(horse,kind){
  const {name,sex,colour,ribbon,mark,distance,abilities}=specialHorses[kind];
  Object.assign(horse,{specialHorse:kind,specialLineage:true,name,sex,colour,talent:5,growth:2,duration:2,
    abilities:abilities.slice(),caps:abilities.map(()=>ABILITY_MAX),peak:abilities.slice(),careerHighs:abilities.slice(),
    durability:100,recovery:100,temper:96,grit:100,genes:100,fertility:100,
    look:{...horse.look,mark,mane:0,socks:3,ears:1,ribbon}});
  Object.assign(horse.apt,{surface:'芝',distance,range:1650,turf:100,dirt:84,wet:95});
  Object.assign(horse.plan,{surface:'芝',route:'classic'});
}
