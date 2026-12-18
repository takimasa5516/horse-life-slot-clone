import { hash, stream } from '../random.js';

export const TRAITS={
  slingshot:{name:'直線一閃',condition:'芝1400〜1800m',description:'マイル前後の直線で加速力を発揮。',bonus:1.45,test:r=>r.surface==='芝'&&r.distance>=1400&&r.distance<=1800},
  mud:{name:'道悪巧者',condition:'重・不良馬場',description:'重・不良馬場で脚を取られにくい。',bonus:2.10,test:(_r,going)=>going>=2},
  motor:{name:'二枚腰',condition:'芝2200m以上',description:'芝2200m以上で、最後まで脚が鈍りにくい。',bonus:1.55,test:r=>r.surface==='芝'&&r.distance>=2200},
  sand:{name:'砂をかぶっても平気',condition:'ダート全距離',description:'ダートで周囲の砂を気にしにくい。',bonus:1.25,test:r=>r.surface==='ダート'},
  break:{name:'好発の勘',condition:'1600m以下かつ馬番1〜4',description:'内枠の短距離で、出脚がひときわ速い。',bonus:1.70,test:(r,_going,gate)=>r.distance<=1600&&gate<=4},
  sprint:{name:'短距離の加速',condition:'芝1400m以下',description:'芝の短距離でスピードに乗る。',bonus:1.70,test:r=>r.surface==='芝'&&r.distance<=1400},
  midrange:{name:'中距離の機動力',condition:'芝1800〜2200m',description:'芝の中距離でコーナーから素早く動ける。',bonus:1.55,test:r=>r.surface==='芝'&&r.distance>=1800&&r.distance<=2200},
  marathon:{name:'長距離の余力',condition:'芝2600m以上',description:'芝の長距離で最後の坂や直線に脚を残す。',bonus:2.10,test:r=>r.surface==='芝'&&r.distance>=2600},
  sandMile:{name:'砂マイルの切れ',condition:'ダート1600m以下',description:'ダートの短距離やマイルで鋭く伸びる。',bonus:1.65,test:r=>r.surface==='ダート'&&r.distance<=1600},
  sandEndurance:{name:'砂の持久力',condition:'ダート1800m以上',description:'長めのダート戦で勢いを保つ。',bonus:1.65,test:r=>r.surface==='ダート'&&r.distance>=1800},
};
const sireTraits={
  contrail:'midrange',kitasan:'motor',equinox:'motor',epiphaneia:'motor',kizuna:'midrange',
  kanaloa:'sprint',duramente:'motor',saturnalia:'midrange',suave:'motor',maurice:'slingshot',
  leontes:'slingshot',rey:'motor',siskin:'break',nadal:'sand',levans:'sandEndurance',hokko:'sandEndurance',
  drefong:'sandMile',gold:'marathon',orfevre:'mud',deep:'motor',talismanic:'mud','four-wheel':'sprint',
  fierement:'marathon','win-bright':'midrange','danon-b':'mud','silver-state':'slingshot',
  efforia:'motor','don-frankie':'break','best-warrior':'sandMile',inti:'sandEndurance','chuwa-wizard':'sandEndurance',
  'real-steel':'midrange','mind-your-biscuits':'sandMile','just-a-way':'midrange','king-kamehameha':'midrange',
  'satono-crown':'mud',salios:'slingshot',shahryar:'motor','schnell-meister':'slingshot',
  'danon-kingly':'slingshot','do-deuce':'motor','bellagio-opera':'midrange',
  'into-mischief':'sandMile',justify:'sandEndurance','golden-pal':'sprint','jack-christopher':'sandMile',
  'tiz-the-law':'sandEndurance','sierra-leone':'sandEndurance','bated-breath':'sprint',chaldean:'slingshot',
  frankel:'midrange',kingman:'slingshot',camelot:'marathon','no-nay-never':'break',
  'st-marks-basilica':'midrange','auguste-rodin':'motor','sea-the-stars':'motor',siyouni:'mud',
  dubawi:'midrange','night-thunder':'slingshot','too-darn-hot':'slingshot','blue-point':'sprint',nyquist:'sandMile',
  'not-this-time':'sandEndurance',constitution:'sandEndurance','life-is-good':'sandMile',
};
export const sireTrait=sire=>sireTraits[sire?.traitSireId]??sireTraits[sire?.id]??sire?.traitId??null;
export const TRAIT_CHANCES={father:.18,mother:.24,both:.34,spontaneous:.08};

export function traitInheritance(sire,dam){
  const father=sireTrait(sire),mother=dam?.traitId;
  if(father&&father===mother)return [{id:father,source:'両親',chance:TRAIT_CHANCES.both}];
  return [
    ...(TRAITS[father]?[{id:father,source:'父',chance:TRAIT_CHANCES.father}]:[]),
    ...(TRAITS[mother]?[{id:mother,source:'母',chance:TRAIT_CHANCES.mother}]:[]),
  ];
}
export function drawTrait(seed,sire,dam){
  const rng=stream({rng:hash('trait:'+seed)});
  let roll=rng();
  for(const entry of traitInheritance(sire,dam)){
    roll-=entry.chance;
    if(roll<0)return {traitId:entry.id,traitSource:entry.source};
  }
  if(rng()<TRAIT_CHANCES.spontaneous)return {traitId:rng.pick(Object.keys(TRAITS)),traitSource:'個性'};
  return {};
}
export function activeTrait(horse,race,going,gate){
  const trait=TRAITS[horse.traitId];
  return trait?.test(race,going,gate)?trait:null;
}
