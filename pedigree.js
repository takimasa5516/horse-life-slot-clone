import { marketSiresForRules, MATERNAL_TALENT_SHARE, MATERNAL_TALENT_TARGETS, MATERNAL_TALENT_WEIGHTS, SURFACE_BREEDING } from './config/market.js';
import { ABILITIES } from './config/game.js';
import { LEGACY_CAREER_RULES } from './config/career-rules.js';

export function ownedSireAbility(sire){
  if(!sire.owned&&sire.generation==null)return null;
  if(Number.isInteger(sire.abilityBoost)&&sire.abilityBoost>=0&&sire.abilityBoost<ABILITIES.length)return sire.abilityBoost;
  const index=sire.bias?.indexOf(Math.max(...sire.bias));
  return index>=0?index:null;
}

export function surfaceType(aptitude){
  if(aptitude?.surface==='芝'||aptitude?.surface==='ダート')return aptitude.surface;
  if(!Number.isFinite(aptitude?.dirt))return null;
  const dirt=Number.isFinite(aptitude.turf)?aptitude.dirt>aptitude.turf:aptitude.dirt>=SURFACE_BREEDING.dirtThreshold;
  return dirt?'ダート':'芝';
}

export const TALENT_NAMES=['伸びしろの原石','堅実血統馬','好血統馬','良血馬','特選良血馬','超良血馬'];

// Only recorded ancestors enter the game check. Profiles below are gameplay estimates.
const relations={
  contrail:['deep','rhodochrosite'],kizuna:['deep','catequil'],equinox:['kitasan','chateau-blanche'],
  kanaloa:['king-kamehameha','lady-blossom'],duramente:['king-kamehameha','admire-groove'],
  rey:['king-kamehameha','la-dorada'],epiphaneia:['symboli-kris-s','cesario'],
  saturnalia:['kanaloa','cesario'],leontes:['king-kamehameha','cesario'],
  kitasan:['black-tide','sugar-heart'],deep:['sunday-silence','wind-in-her-hair'],
  'black-tide':['sunday-silence','wind-in-her-hair'],orfevre:['stay-gold','oriental-art'],
  gold:['stay-gold','point-flag'],'stay-gold':['sunday-silence','golden-sash'],
  suave:['hearts-cry','pirramimma'],'hearts-cry':['sunday-silence','irish-dance'],
  maurice:['screen-hero','mejiro-frances'],nadal:['blame','ascending-angel'],
  levans:['symboli-kris-s','maestrale'],hokko:['king-kamehameha','madame-cherie'],
  'talismanic':['medaglia-doro','magic-mission'],'four-wheel':['american-pharoah','funfair'],
  fierement:['deep','lune-dor'],'win-bright':['stay-gold','summer-eternity'],
  'danon-b':['deep','lady-ballade'],'silver-state':['deep','silverskaya'],
  'real-steel':['deep','loves-only-me'],'mind-your-biscuits':['posse','jazzmane'],
  'just-a-way':['hearts-cry','sibyl'],'king-kamehameha':['kingmambo','manfath'],
  drefong:['gio-ponti','eltimaas'],siskin:['first-defence','bird-flown'],
  'satono-crown':['marju','jioconda'],salios:['hearts-cry','salomina'],shahryar:['deep','dubai-majesty'],
  'schnell-meister':['kingman','serienholde'],'danon-kingly':['deep','my-goodness'],
  'do-deuce':['hearts-cry','dust-and-diamonds'],'bellagio-opera':['kanaloa','air-routine'],
  efforia:['epiphaneia','katies-heart'],'katies-heart':['hearts-cry','katies-first'],
  'don-frankie':['daiwa-major','weemissfrankie'],'daiwa-major':['sunday-silence','scarlet-bouquet'],
  weemissfrankie:['sunriver'],
  'best-warrior':['majestic-warrior','flirtatious-miss'],'majestic-warrior':['ap-indy','dream-supreme'],
  'flirtatious-miss':['mr-greeley'],
  inti:['came-home','kitty'],'came-home':['gone-west','nice-assay'],kitty:['northern-afleet','forest-kitty'],
  'chuwa-wizard':['king-kamehameha','chuwa-blossom'],'chuwa-blossom':['durandal','autumn-breeze'],
  durandal:['sunday-silence'],
  'into-mischief':['harlans-holiday','leslies-lady'],justify:['scat-daddy','stage-magic'],
  'golden-pal':['uncle-mo','lady-shipman'],'jack-christopher':['munnings','rushin-no-blushin'],
  'tiz-the-law':['constitution','tizfiz'],'sierra-leone':['gun-runner','heavenly-love'],
  'bated-breath':['dansili','tantina'],chaldean:['frankel','suelita'],
  frankel:['galileo','kind'],kingman:['invincible-spirit','zenda'],
  camelot:['montjeu','tarfah'],'no-nay-never':['scat-daddy','cats-eye-witness'],
  'st-marks-basilica':['siyouni','cabaret'],'auguste-rodin':['deep','rhododendron'],
  'sea-the-stars':['cape-cross','urban-sea'],siyouni:['pivotal','sichilla'],
  galileo:['sadlers-wells','urban-sea'],montjeu:['sadlers-wells','floripedes'],
  rhododendron:['galileo','halfway-to-heaven'],cabaret:['galileo','witch-of-fife'],
};
const names={...Object.fromEntries(marketSiresForRules(LEGACY_CAREER_RULES).map(s=>[s.id,s.name])),
  'king-kamehameha':'キングカメハメハ','sunday-silence':'サンデーサイレンス',
  'wind-in-her-hair':'ウインドインハーヘア','black-tide':'ブラックタイド','stay-gold':'ステイゴールド',
  cesario:'シーザリオ','symboli-kris-s':'シンボリクリスエス','hearts-cry':'ハーツクライ',
  'fusaichi-pandora':'フサイチパンドラ','donna-blini':'ドナブリーニ',
  'daring-bird':'デアリングバード','daring-heart':'デアリングハート',
  'katies-heart':'ケイティーズハート','katies-first':'ケイティーズファースト',
  'daiwa-major':'ダイワメジャー','scarlet-bouquet':'スカーレットブーケ',weemissfrankie:'ウィーミスフランキー',sunriver:'サンリヴァー',
  'majestic-warrior':'マジェスティックウォリアー','flirtatious-miss':'フラーティシャスミス',
  'ap-indy':'エーピーインディ','dream-supreme':'ドリームシュプリーム','mr-greeley':'ミスターグリーリー',
  'came-home':'ケイムホーム',kitty:'キティ','gone-west':'ゴーンウエスト','nice-assay':'ナイスアッセイ',
  'northern-afleet':'ノーザンアフリート','forest-kitty':'フォレストキティ',
  'chuwa-blossom':'チュウワブロッサム',durandal:'デュランダル','autumn-breeze':'オータムブリーズ',
  galileo:'ガリレオ','urban-sea':'アーバンシー','scat-daddy':'スキャットダディ',
  'sadlers-wells':'サドラーズウェルズ',montjeu:'モンジュー'};
export function maternalTalent(dam){
  if(Number.isInteger(dam?.talent)&&dam.talent>=0&&dam.talent<6)return dam.talent;
  if(dam?.id?.startsWith('line-')&&dam.abilities?.length===6){
    const total=dam.abilities.reduce((sum,ability)=>sum+ability,0);
    return [252,305,361,420,478].filter(limit=>total>=limit).length;
  }
  return null;
}

export function maternalBreeding(dam){
  const birth=maternalTalent(dam);
  const major=Math.max(dam?.breeding?.major??0,dam?.played?.major??0);
  const graded=Math.max(dam?.breeding?.graded??0,dam?.played?.graded??0);
  const floor=Math.min(2,major);
  const proven=major>=2?4:major===1?3:graded?2:null;
  const tier=proven===null?birth:Math.max(birth??0,proven);
  return {tier,floor};
}

export const maternalTalentTargets=dam=>MATERNAL_TALENT_TARGETS[maternalTalent(dam)]??null;

export function inheritedTalentWeights(weights,dam){
  const {tier,floor}=maternalBreeding(dam);
  if(tier===null)return weights;
  const total=weights.reduce((sum,value)=>sum+value,0);
  const maternalWeights=MATERNAL_TALENT_WEIGHTS[tier];
  const inherited=weights.map((value,i)=>(1-MATERNAL_TALENT_SHARE)*value/total+MATERNAL_TALENT_SHARE*maternalWeights[i]/100);
  for(let i=0;i<floor;i++){inherited[floor]+=inherited[i];inherited[i]=0;}
  const targets=maternalTalentTargets(dam);
  if(!targets)return inherited;
  const reserved=Object.values(targets).reduce((sum,share)=>sum+share,0);
  const remainder=inherited.reduce((sum,w,i)=>sum+(Object.hasOwn(targets,i)?0:w),0);
  return inherited.map((w,i)=>targets[i]??w*(1-reserved)/remainder);
}

function knownAncestors(id,depth){
  if(depth===3)return [];
  return (relations[id]??[]).flatMap(ancestor=>[
    {id:ancestor,name:names[ancestor]??ancestor,depth:depth+1},...knownAncestors(ancestor,depth+1),
  ]);
}

export function parentLine(parent){
  const root=parent.id?[{id:parent.id,name:parent.name,depth:1}]:[];
  if(parent.ancestors){
    return root.concat(parent.ancestors.filter(a=>a.depth<3).map(a=>({...a,depth:a.depth+1})));
  }
  return root.concat(knownAncestors(parent.id,1));
}

export function pairing(sire,dam){
  const father=parentLine(sire), mother=parentLine(dam);
  const shared=new Map();
  for(const a of father)for(const b of mother){
    if(a.id!==b.id)continue;
    const previous=shared.get(a.id);
    if(!previous||a.depth+b.depth<previous.fatherDepth+previous.motherDepth)
      shared.set(a.id,{name:a.name,fatherDepth:a.depth,motherDepth:b.depth});
  }
  const crosses=[...shared.values()].sort((a,b)=>a.fatherDepth+a.motherDepth-b.fatherDepth-b.motherDepth);
  const closest=crosses[0];
  const risk=Boolean(closest&&closest.fatherDepth+closest.motherDepth<=5);
  const damSpeed=dam.abilities[0]-dam.abilities[3];
  const course=sire.distance>=2050&&damSpeed>=7?'スピード補完':
    sire.distance<=1800&&damSpeed<=-5?'スタミナ補完':
    sire.dirt>=70&&dam.abilities[4]>=78?'砂向き配合':'';
  return {crosses,risk,course,ancestors:father.concat(mother)};
}
