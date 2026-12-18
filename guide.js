import { ABILITIES, BAL, COLORS, GROWTH, PERIODS, RUSH_WINDOWS, SIRE_PEAKS, SLOT, TALENT, WEIGHTS } from './config/game.js';
import { MARKET_SIRES, MATERNAL_TALENT_TARGETS } from './config/market.js';
import { TRAITS, sireTrait } from './config/traits.js';
import { inheritedTalentWeights, TALENT_NAMES, surfaceType } from './pedigree.js';
import { INTERNATIONAL_RACES, meetingDate, RACES } from './config/program.js';
import { sireFocus } from './engine.js';
import { yen } from './share.js';

function row(values, headers=false) {
  const tr=document.createElement('tr');
  for(const [i,value] of values.entries()){
    const cell=document.createElement(headers||i===0?'th':'td');
    if(cell.tagName==='TH')cell.scope=headers?'col':'row';
    if(value instanceof Node)cell.append(value);
    else cell.textContent=value;
    tr.append(cell);
  }
  return tr;
}
const group=sire=>sire.legacy?'歴代':sire.country?'海外':'国内';
const percent=new Intl.NumberFormat('ja-JP',{style:'percent',maximumFractionDigits:2});
const factors=values=>values.map(value=>value.toFixed(2)).join(' / ');
const profiles=MARKET_SIRES.map(sire=>{
  const [start,end]=SIRE_PEAKS[sire.peak];
  const surface=surfaceType(sire)+'型';
  const trait=TRAITS[sireTrait(sire)]?.name??'—';
  const focus=sireFocus(sire).map(i=>ABILITIES[i]).join('・');
  const market=group(sire);
  const source=sire.feeSource?document.createElement('a'):'ゲーム内参考額';
  if(sire.feeSource){source.href=sire.feeSource;source.textContent=sire.feeYear+'年の資料';}
  const cells=[sire.name+' · '+(sire.country??market),yen(sire.fee)+(sire.adjustedFee?'（ゲーム内設定）':''),source,sire.distance+'m・'+surface+' ('+sire.dirt+')',
    focus,PERIODS[start]+'〜'+PERIODS[end]+' · '+trait];
  const details=[sire.name,factors([sire.mean,sire.spread,sire.star]),factors(sire.bias),[sire.temper,sire.sturdy,sire.genes].join(' / ')];
  return {market,cells,details,search:cells.map(value=>value.textContent??value).join(' ').normalize('NFKC')};
});
const groupField=document.querySelector('#studGroup');
const queryField=document.querySelector('#studQuery');
function renderStuds(){
  const filter=groupField.value, query=queryField.value.trim().normalize('NFKC');
  const results=profiles.filter(profile=>(!filter||profile.market===filter)&&profile.search.includes(query));
  document.querySelector('#studRows').replaceChildren(...results.map(profile=>row(profile.cells)));
  document.querySelector('#studDetails').replaceChildren(...results.map(profile=>row(profile.details)));
  document.querySelector('#studCount').textContent=results.length+'頭 / '+profiles.length+'頭 · 馬場の括弧内は父のダート傾向';
}
groupField.addEventListener('change',renderStuds);
queryField.addEventListener('input',renderStuds);
renderStuds();
document.querySelector('#slotHead').append(row(['色',...COLORS],true));
document.querySelector('#slotRows').append(
  row(['基礎率',...SLOT.map(([p])=>percent.format(p/100))]),
  row(['基礎の伸び',...SLOT.map(([,from,to])=>from===to?String(from):'＋'+from+'〜'+to)]));
document.querySelector('#talentRows').append(...TALENT.map((p,i)=>row([i+1,TALENT_NAMES[i],percent.format(p/100)])));
document.querySelector('#maternalRateList').append(...Object.entries(MATERNAL_TALENT_TARGETS).map(([dam,rates])=>{
  const item=document.createElement('li');
  const chances=Object.entries(rates).reverse().map(([i,p])=>`${TALENT_NAMES[i]} ${percent.format(p)}`);
  item.textContent=`母が${TALENT_NAMES[dam]}なら、産駒は${chances.join('・')}。`;
  return item;
}));
const selectedFromWellBred=inheritedTalentWeights(TALENT,{talent:3})[4];
document.querySelector('#maternalExample').textContent=
  'たとえば良血馬の母から特選良血馬が生まれる確率は、父・料金・繁殖実績が補正される前の例で'+percent.format(selectedFromWellBred)+'です。';
document.querySelector('#traitRows').append(...Object.values(TRAITS).map(trait=>row([trait.name,trait.condition,'＋'+trait.bonus.toFixed(2)])));
document.querySelector('#rushHead').append(row(['成長型',...PERIODS],true));
document.querySelector('#rushRows').append(...RUSH_WINDOWS.map((probs,i)=>row([GROWTH[i],...probs.map(p=>percent.format(p))])));
document.querySelector('#weightHead').append(row(['距離・馬場',...ABILITIES],true));
document.querySelector('#weightRows').append(...Object.entries(WEIGHTS).flatMap(([surface,bands])=>
  bands.map(([distance,weights])=>row([surface+distance+'m',...weights]))));
const programme=[...RACES].sort((a,b)=>a.date-b.date);
const entry=r=>r.minAge+'歳'+(r.maxAge?'':'以上')+(r.sex==='filly'?'・牝馬限定':'');
const venue=r=>r.track+'・'+r.surface+r.distance+'m';
document.querySelector('#raceRows').append(...programme.filter(r=>r.grade===8).map(r=>
  row([r.name+' '+r.gradeLabel,meetingDate(r.date),venue(r)+'・'+entry(r),yen(r.prize)])));
document.querySelector('#calendarRows').append(...programme.map(r=>
  row([meetingDate(r.date),r.name,r.gradeLabel,venue(r),entry(r)])));
document.querySelector('#internationalRows').append(...INTERNATIONAL_RACES.map(r=>{
  const source=document.createElement('a');
  source.href=r.source;source.textContent='賞金資料';
  const format=new Intl.NumberFormat('en-US',{style:'currency',currency:r.currency,maximumFractionDigits:0});
  return row([r.name,r.surface+'・'+meetingDate(r.date),format.format(r.purse),yen(r.prize),source]);
}));

const exactPercent=new Intl.NumberFormat('ja-JP',{style:'percent',maximumFractionDigits:3});
document.querySelector('#probabilityRows').append(...[
  ['赤・金・虹',SLOT.slice(4).map(([p])=>exactPercent.format(p/100)).join(' / '),'リール1枠・補正前'],
  ['フリーズ覚醒',exactPercent.format(BAL.special.freeze),'育成1マス'],
  ['本格化RUSHの継続',percent.format(BAL.special.keep),'継続判定1回・上限なく継続（1枠最大+30）'],
  ['覚醒RUSHの継続',percent.format(BAL.special.awakenKeep),'継続判定1回・上限なく継続（1枠最大+50）'],
  ['超良血馬',percent.format(TALENT.at(-1)/100),'出生1頭・血統や料金の補正前'],
].map(values=>row(values)));

async function readReport(file){
  const response=await fetch(file);
  if(!response.ok)throw new Error('集計データを取得できませんでした');
  return response.json();
}
const headcount=n=>n.toLocaleString('ja-JP')+'頭';
Promise.all([readReport('./debut-results.json'),readReport('./balance-results.json')]).then(([debut,career])=>{
  const counts=[
    ['新馬戦の勝率',debut.newcomer.wins,debut.newcomer.starts],
    ['中央の新馬戦',debut.central.wins,debut.central.starts],
    ['地方の新馬戦',debut.local.wins,debut.local.starts],
    ['中央で1勝以上',career.totals.centralWin,career.count],
    ['GⅠ・JpnⅠを1勝以上',career.totals.major,career.count],
    ['GⅠ級を通算5勝以上',career.totals.majorFive,career.count],
    ['海外GⅠを1勝以上',career.totals.world,career.count],
    ...[4,5,6].flatMap(setting=>{
      const cohort=career.talent?.[setting];
      return cohort?[[TALENT_NAMES[setting-1]+'がGⅠ級を1勝以上',cohort.major,cohort.n]]:[];
    }),
  ];
  document.querySelector('#simulatedRates').append(...counts.filter(([,wins,total])=>Number.isFinite(wins)&&total>0).map(([label,wins,total])=>{
    const rate=wins/total;
    return row([label,headcount(wins)+' / '+headcount(total),(rate<.001?exactPercent:percent).format(rate)]);
  }));
}).catch(error=>{document.querySelector('#rateLoadStatus').textContent=error.message;});
