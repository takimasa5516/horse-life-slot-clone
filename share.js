import { appearanceTitles, titleStars, starsText } from './titles.js';
import { appearanceLabel, drawHorse } from './horse-portrait.js';
import { TALENT_NAMES } from './pedigree.js';
import { ABILITIES, ABILITY_MAX, GROWTH } from './config/game.js';
import { DISTRIBUTION as DATA } from './config/distribution.js';
import { TRAITS } from './config/traits.js';
import { achievement } from './autoplay.js';
import { damSireName } from './ranking/rules.js';
const gameUrl='https://horse-life-slot.lemonyislet16.chatgpt.site/';
function mainWins(result){
  const names=result.won.map(({name})=>/^(地方 )?(新馬|未勝利)$/.test(name)?name+'戦':name);
  return [...new Set(names)].slice(0,3).join('・');
}
export function resultPostText(horse,worldRank){
  const {name,result,stats,sire}=horse;
  const head=[
    `【${result.rarity}】${name}「${result.title}」`,
    ...(sire?['父 '+sire.name+' ／ 母父 '+(damSireName(horse)??'記録なし')]:[]),
    `通算 ${stats.starts}戦${stats.wins}勝`,
    ...(stats.prize===undefined?[]:['獲得賞金 '+yen(stats.prize)]),
    ...(worldRank?['歴代獲得賞金 '+worldRank.toLocaleString('ja-JP')+'位']:[]),
  ];
  const wins=mainWins(result).split('・').filter(Boolean);
  const lines=()=>[...head,'主な勝鞍：'+(wins.join('・')||'なし'),'','#競走馬人生スロット'];
  const length=text=>Array.from(text).reduce((sum,character)=>sum+(character.codePointAt(0)<=0x10ff?1:2),0);
  while(wins.length>1&&length(lines().join('\n'))+24>280)wins.pop();
  return [...lines(),gameUrl].join('\n');
}
export const yen=n=>n>=10000?`${Math.floor(n/10000).toLocaleString('ja-JP')}億${n%10000?(n%10000).toLocaleString('ja-JP')+'万':''}円`:`${n.toLocaleString('ja-JP')}万円`;
const stageRanks=(DATA.stages??[]).map(distribution=>{
  const count=distribution.reduce((a,b)=>a+b,0);
  let above=count;
  return distribution.map(ties=>{
    above-=ties;
    return count?Math.min(DATA.cohort,Math.round((above+ties/2)/count*(DATA.cohort-1))+1):null;
  });
});
export function currentAbilityRank(stage,ability){
  return stageRanks[stage]?.[ability]??null;
}
export function rankings(h){
  if(!DATA.count)return {ability:'—',record:'—'};
  const total=h.peak.reduce((a,b)=>a+b,0), score=achievement(h);
  const place=(above,ties)=>Math.min(DATA.cohort,Math.round((above+ties/2)/DATA.count*(DATA.cohort-1))+1);
  let above=0,ties=0;
  for(const [value,count] of DATA.scores){if(value>score)above+=count;else if(value===score)ties=count;}
  return {ability:place(DATA.peak.slice(total+1).reduce((a,b)=>a+b,0),DATA.peak[total]??0),record:place(above,ties)};
}
export function radar(canvas,peak,current,{labels=true}={}){
  const c=canvas.getContext('2d');
  const size=canvas.width,mid=size/2,R=size*.32;
  c.clearRect(0,0,size,size);
  const point=(i,r)=>{
    const angle=-Math.PI/2+i*Math.PI/3;
    return [mid+Math.cos(angle)*R*r,mid+Math.sin(angle)*R*r];
  };
  const maxScale=Math.max(ABILITY_MAX,...peak,...current);
  const shape=values=>{
    c.beginPath();
    values.forEach((v,i)=>i?c.lineTo(...point(i,v/maxScale)):c.moveTo(...point(i,v/maxScale)));
    c.closePath();
  };
  c.lineWidth=Math.max(1,size*.004);
  c.strokeStyle='#537061';
  for(const fraction of [.25,.5,.75,1]){shape(Array(ABILITIES.length).fill(maxScale*fraction));c.stroke();}
  for(let i=0;i<6;i++){c.beginPath();c.moveTo(mid,mid);c.lineTo(...point(i,1));c.stroke();}
  shape(peak);c.fillStyle='#dbb56448';c.fill();c.strokeStyle='#f0cf83';c.stroke();
  shape(current);c.strokeStyle='#a4edb1';c.stroke();
  if(labels){
    c.font=`700 ${Math.floor(size*.063)}px sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f2ead3';
    ['速','瞬','持','耐','力','操'].forEach((label,i)=>c.fillText(label,...point(i,1.29)));
  }
}
export function cardFields(h,playCount){
  const r=h.result,b=r.breeding,p=rankings(h),s=h.stats;
  return [
    ['父 / 母',h.sire.name+' / '+h.mother.name],['性別・馬体',h.sex+' / '+appearanceLabel(h)],
    ['全盛期 / 引退時',h.peak.reduce((a,b)=>a+b,0)+' / '+h.abilities.reduce((a,b)=>a+b,0)],['総合能力順位 / 戦績順位',p.ability+'位 / '+p.record+'位'],
    ['通算戦績',s.starts+'戦 '+s.wins+'勝'],['獲得賞金',yen(s.prize)],
    ['主な勝鞍',mainWins(r)||'—'],['最高レーティング',s.bestRating||'—'],
    ['成長型・素質',GROWTH[h.growth]+' / '+TALENT_NAMES[h.talent]+(h.maternalTalent===h.talent?'（母譲り）':'')],['引退後',b.path],
    ['繁殖成績',b.foals?`産駒${b.foals}頭・勝ち上がり${b.winners}頭・GⅠ${b.major}頭`:'—'],
    ['代表産駒',b.representative?.name??'—'],['プレイ回数',playCount+'回'],
  ];
}
export function pngCard(h,count){
  const specialTitles=appearanceTitles(h);
  const shift=specialTitles.length?42:0;
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=1250+shift;
  const c=canvas.getContext('2d'), bg=c.createLinearGradient(0,0,900,1200);
  bg.addColorStop(0,'#224532');bg.addColorStop(1,'#0a1510');c.fillStyle=bg;c.fillRect(0,0,960,canvas.height);
  c.strokeStyle='#e8cc89';c.lineWidth=3;c.strokeRect(26,26,908,1198+shift);
  c.fillStyle='#ebcd88';c.font='bold 31px sans-serif';c.fillText('競走馬人生スロット   /   '+h.result.rarity,65,91,825);
  c.fillStyle='#fff6dc';c.font='bold 65px sans-serif';c.fillText(h.name,65,169,645);
  c.fillStyle='#edce89';c.font='bold 38px sans-serif';c.fillText(starsText(titleStars(h))+' '+h.result.title,65,227,645);
  if(specialTitles.length){
    c.fillStyle='#f6cbe8';c.font='bold 24px sans-serif';c.fillText(specialTitles.join(' ／ '),65,270,645);
  }
  drawHorse(c,h,715,55,185);
  const graph=document.createElement('canvas');graph.width=360;graph.height=360;
  radar(graph,h.peak,h.abilities);c.drawImage(graph,49,249+shift);
  c.font='24px sans-serif';
  ABILITIES.forEach((name,i)=>{c.fillStyle='#f6f2dc';c.fillText(name,456,302+i*43+shift);c.fillStyle='#edce89';c.fillText(h.peak[i]+' / '+h.abilities[i],692,302+i*43+shift);});
  c.strokeStyle='#587361';c.beginPath();c.moveTo(65,600+shift);c.lineTo(895,600+shift);c.stroke();
  for(const [i,[key,value]] of cardFields(h,count).entries()){
    c.font='21px sans-serif';c.fillStyle='#a9c2ad';c.fillText(key,65,640+i*40+shift,220);
    c.font='bold 25px sans-serif';c.fillStyle='#f6f3e6';c.fillText(String(value),300,640+i*40+shift,595);
  }
  if(TRAITS[h.traitId]){
    c.font='bold 23px sans-serif';c.fillStyle='#edce89';
    c.fillText('隠れ特性  '+TRAITS[h.traitId].name+'（'+h.traitSource+'）',65,1160+shift,820);
  }
  c.font='19px sans-serif';c.fillStyle='#b9c7ae';c.fillText('シード '+h.seed,65,1195+shift,820);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}
