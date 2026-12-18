import { ABILITIES, BAL } from './config/game.js';
import { TRIPLES } from './config/program.js';

const specialtyNames=[
  ['風を追い越す蹄','疾風の快速馬','疾風の重賞馬'],
  ['一瞬で差す脚','一瞬の切れ者','一閃の重賞馬'],
  ['止まらぬ鼓動','巡航の達人','押し切りの重賞馬'],
  ['尽きない脚','長駆の心臓','無尽の重賞馬'],
  ['地を蹴る鉄蹄','剛脚の鉄蹄','剛脚の重賞馬'],
  ['手綱ひとつの呼吸','折り合いの名手','自在の重賞馬'],
];
const specialtyLevels={R:[0,89,12], 'R+':[1,94,10], SR:[2,102,9]};

export const TITLE_POLICY=3;
export const starsForRarity=rarity=>Math.max(1,BAL.rarity.indexOf(rarity)+1);
export const titleStars=horse=>starsForRarity(horse.result.rarity);
export const starsText=level=>'★'.repeat(level);

export function appearanceTitles(horse){
  const titles=[];
  if(horse.colour==='白毛')titles.push('純白の奇跡');
  if(horse.look?.ribbon)titles.push('幸運を結ぶリボン');
  return titles;
}

export function abilitySpecialty(horse){
  const best=(horse.careerHighs??horse.peak).map((value,i)=>({value,i})).sort((a,b)=>b.value-a.value);
  const [leader,second]=best;
  return {...leader,label:ABILITIES[leader.i],gap:leader.value-second.value};
}

export function breedingHonor(breeding){
  const b=breeding;
  if(b.path==='種牡馬'&&b.major>=100&&b.major/b.debut>=.14&&b.heir&&b.seasons.filter(season=>season.rank===1).length>=5){
    return {name:'大種牡馬',source:'GⅠ級産駒'+b.major+'頭・種牡馬リーディング1位を5年以上'};
  }
  if(b.path==='繁殖牝馬'&&b.major>=3&&b.graded>=4){
    return {name:'名牝系の始祖',source:'GⅠ級産駒'+b.major+'頭・重賞級産駒'+b.graded+'頭'};
  }
  return null;
}

export function earnedTitles(h,result){
  const s=h.stats,wins=result.won,majors=wins.filter(race=>race.grade===8);
  const first=h.races.find(race=>race.position===1);
  const ids=new Set(wins.map(race=>race.id));
  const triple=TRIPLES.find(series=>series.every(id=>ids.has(id)));
  const overseas=majors.find(race=>race.region==='海外');
  const unbeaten=s.starts===s.wins;
  const years=new Set(h.races.map(race=>race.age)).size;
  const titles=[];
  const add=(rarity,id,name,source)=>{
    if(rarity===result.rarity)titles.push({id,name,source,stars:starsForRarity(rarity)});
  };
  const winTitle=(rarity,id,name,race)=>{
    if(race)add(rarity,id,name,race.age+'歳・'+race.name+(race.grade>=6?'を制覇':'で勝利'));
  };
  const longTitle=(rarity,id,name,minYears,minStarts,minPrize)=>{
    if(years>=minYears&&s.starts>=minStarts&&s.prize>=minPrize){
      const whole=Math.floor(s.prize/10000),remainder=s.prize%10000;
      const prize=whole?whole+'億'+(remainder?remainder.toLocaleString('ja-JP')+'万':'')+'円':s.prize.toLocaleString('ja-JP')+'万円';
      add(rarity,id,name,'実出走'+years+'シーズン・通算'+s.starts+'戦'+s.wins+'勝・'+prize);
    }
  };

  if(triple){
    const [classic,fillies,dirt]=TRIPLES;
    const crown=triple===dirt?'ダート三冠':triple===fillies?'牝馬三冠':'クラシック三冠';
    const races=triple.map(id=>wins.find(race=>race.id===id).name).join('・');
    const source=crown+'制覇 · '+races+(unbeaten?'・生涯無敗':'');
    const tripleName=unbeaten?(triple===classic?'無敗の三冠馬':'無敗の'+crown+'馬'):
      triple===classic?'三冠を戴く者':triple===fillies?'牝馬三冠の女王':'砂上の三冠王';
    if(overseas)add('WR','world-triple','三冠から世界の頂へ',source+'・'+overseas.name+'制覇');
    if(result.legend)add('LR','legend-triple',unbeaten?'無敗三冠の伝説':'三冠を越えた伝説',source+'・GⅠ級'+majors.length+'勝');
    add('UR','triple',tripleName,source);
  }
  winTitle('WR','world','世界最強馬',overseas);
  if(result.legend){
    longTitle('LR','legend-long','時代をまたいだ伝説',7,24,80000);
    add('LR','legend','時代を駆けた伝説','GⅠ級'+majors.length+'勝・歴史的名馬級の戦績');
  }
  if(result.annual){
    longTitle('UR','annual-long','王座に居続けた馬',6,22,55000);
    if(majors.length>=4&&majors.every(race=>race.surface==='ダート')){
      add('UR','dirt-dynasty','砂上の絶対王者','ダートGⅠ級'+majors.length+'勝');
    }
    add('UR','annual','ターフの時代を塗り替えた馬','GⅠ級'+majors.length+'勝・年度代表馬級の戦績');
  }

  const repeat=majors.find(race=>majors.some(other=>other.id===race.id&&other.age!==race.age));
  if(repeat)add('SSR','repeat','王座を譲らぬ者',repeat.name+'を複数年で制覇');
  if(majors.length>=2&&majors.every(race=>race.surface==='ダート')){
    add('SSR','dirt-multi','砂上に築いた王朝','ダートGⅠ級'+majors.length+'勝');
  }
  if(majors.length>=2&&new Set(majors.map(race=>race.surface)).size===2){
    add('SSR','dual','芝と砂の二刀流','芝・ダートの両方でGⅠ級を制覇');
  }
  longTitle('SSR','multi-long','不屈のGⅠハンター',7,24,42000);
  if(majors.length>=2)add('SSR','multi-major','栄冠を重ねた名馬','GⅠ級'+majors.length+'勝 · '+majors.map(race=>race.name).slice(0,3).join('・'));
  winTitle('SR+','upset-major','大本命を沈めた伏兵',majors.find(race=>race.pop>=8));
  winTitle('SR+','senior-major','古豪の栄冠',majors.find(race=>race.age>=7));
  winTitle('SR+','dirt','砂の帝王',majors.find(race=>race.surface==='ダート'));
  winTitle('SR+','sprint','千二の閃光',majors.find(race=>race.distance<=1200));
  winTitle('SR+','mile','マイルの支配者',majors.find(race=>race.surface==='芝'&&race.distance===1600));
  winTitle('SR+','stayer','果てなき心臓',majors.find(race=>race.distance>=3000));
  winTitle('SR+','major','栄冠を刻む蹄',majors[0]);

  winTitle('SR','white','白銀の女王',h.colour==='白毛'&&h.sex==='牝'?wins.find(race=>race.grade>=6):null);
  longTitle('SR','stakes-long','稼ぎ続けた鉄蹄',6,24,18000);
  longTitle('R+','open-long','稼ぎ頭の古豪',5,19,7500);
  longTitle('R','long','息の長い仕事人',5,19,3500);

  const distinct=specialtyLevels[result.rarity];
  if(distinct){
    const ability=abilitySpecialty(h);
    const [style,minValue,minGap]=distinct;
    if(ability.value>=minValue&&ability.gap>=minGap){
      add(result.rarity,'ability-'+ability.i,specialtyNames[ability.i][style],
        '現役最高'+ability.label+' '+ability.value+'・次点の能力に'+ability.gap+'差');
    }
  }

  const comeback=h.turns.find(turn=>turn.notes.includes('奇跡の復活'));
  const comebackWin=comeback&&wins.find(race=>race.slot>=comeback.step&&race.age>=comeback.age);
  winTitle('SR','stakes-revival','復活の重賞ウイナー',comebackWin?.grade>=6?comebackWin:null);
  winTitle('SR','local-raid','砂場からの逆襲',wins.find(race=>race.region==='地方'&&race.grade>=6));
  winTitle('SR','late-stakes','遅咲きの重賞馬',wins.find(race=>race.age>=6&&race.grade>=6));
  if(s.graded)add('SR','stakes','重賞に名を刻む者',s.graded+'重賞勝利');
  if(h.races.filter(race=>race.grade===8&&race.position===2).length>=2&&!s.major){
    add('R+','uncrowned','無冠の帝王','GⅠ級で2着を2回以上');
  }
  winTitle('R+','late','遅咲きの主役',wins.find(race=>race.age>=6));
  if(s.open)add('R+','open','オープンの蹄音','中央オープン入り');
  else if(h.region==='地方'&&s.wins>=2)add('R+','local','地方の実力馬','地方所属・通算'+s.wins+'勝');
  winTitle('R','revival','折れない蹄',comebackWin);
  if(s.wins===1&&s.bestRating>=108)add('R','one-win','最強の一勝馬','通算1勝・最高レーティング'+s.bestRating);
  const upset=wins.find(race=>race.pop>=8);
  if(upset)add('R','upset','オッズを裏切る者',upset.name+'を'+upset.pop+'番人気で勝利');
  winTitle('R','mud','泥飛沫の先頭',wins.find(race=>['重','不良'].includes(race.going)));
  winTitle('R','close','鼻先の勝負師',wins.find(race=>race.field?.length>1&&race.field[1].time-race.clock<=.04));
  if(first){
    const startsToWin=h.races.indexOf(first)+1;
    if(startsToWin>=5)add('R','first-late','待ち焦がれた先頭',startsToWin+'戦目で初勝利');
    add('R','first',first.grade===0?'デビュー戦の一撃':'初勝利の記憶',first.name+'で初勝利');
  }else if(s.starts){
    const bestPlace=Math.min(...h.races.map(race=>race.position));
    if(s.starts>=15)add('N','iron','何度でもゲートへ',s.starts+'戦に出走・最高'+bestPlace+'着');
    if(bestPlace===2)add('N','second','先頭まで、あと一頭','最高着順2着');
    add('N','gate','ゲートの向こうへ',h.races[0].name+'でデビュー');
  }else{
    add('N','unraced','朝靄の秘密兵器','デビュー前に引退');
  }
  return titles;
}

export function highestTitle(h,result){
  return earnedTitles(h,result)[0];
}
