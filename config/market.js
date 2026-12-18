import { SIRES } from './pedigree.js';
import { DOMESTIC_MARKET_RULES, PREMIUM_MARKET_RULES, rulesAtLeast } from './career-rules.js';

export const MARKET = {
  initialFunds: 300, mareSlots: 10, mareUseLimit: 10, freeServices: 3, reliefSire: 'rey', ownedAbilityBoost:10,
  finishGrant: 180, prizeShare: .50, transportJetPrice: 50_000,
  mareSale: {base:100,max:1000,talent:[0,25,60,105,160,230],win:30,winLimit:4,
    graded:120,gradedLimit:2,firstMajor:280,extraMajor:140},
  ownedSaleBase: 120, ownedSaleUse: 4,
  feeMinOwned: 200, feeMaxOwned: 3000, feeOwnedGraded: 75, feeOwnedMajor: 200, feeOwnedTriple: 500,
  maternalDistance: .23, maternalSturdy: .15,
  maternalGrowth: .13,
};
// Zero-based talent indexes. Each listed share is the final probability of that tier.
export const MATERNAL_TALENT_TARGETS={4:{4:.20},5:{4:.30,5:.20}};
export const MATERNAL_TALENT_SHARE=.42;
export const MATERNAL_TALENT_WEIGHTS=[
  [69,25,5,1,0,0],
  [17,61,19,3,0,0],
  [7,25,48,17,3,0],
  [4,15,33,33,14,1],
  [3,13,32,31,18,3],
  [3,12,28,34,17,6],
];
export const SURFACE_BREEDING={dirtThreshold:72,mixedMotherChance:.50,maternalShare:.20,maxMaternalShift:40,primaryFloor:72,minimumGap:12};
export const CARE_PLANS=[
  {id:'standard',name:'標準',fee:0,risk:1,raceLoad:1,description:'厩舎の通常管理。'},
  {id:'medical',name:'脚元ケア',fee:500,risk:.82,raceLoad:1,description:'現役中の故障リスクを18％軽減。'},
  {id:'team',name:'専属コンディショニング',fee:2500,risk:.68,raceLoad:.83,description:'現役中の故障リスクを32％、レース疲労の加算を17％軽減。'},
];
export const carePlan=id=>CARE_PLANS.find(plan=>plan.id===id)??CARE_PLANS[0];
export function ownedSireFee({graded,major,triple}){
  return Math.min(MARKET.feeMaxOwned,MARKET.feeMinOwned+Math.max(0,graded-major)*MARKET.feeOwnedGraded+
    major*MARKET.feeOwnedMajor+(triple?MARKET.feeOwnedTriple:0));
}

export function retirementMarePrice({talent,career,wins=0}){
  const value=MARKET.mareSale;
  const major=career?.major??0;
  const graded=career?.graded??0;
  const regularWins=Math.max(0,(career?.wins??wins)-graded);
  const gradedWins=Math.max(0,graded-major);
  const raceBonus=Math.min(regularWins,value.winLimit)*value.win+
    Math.min(gradedWins,value.gradedLimit)*value.graded+
    (major>0?value.firstMajor+(major-1)*value.extraMajor:0);
  return Math.min(value.max,value.base+(value.talent[talent]??0)+raceBonus);
}

export const ownedMareSalePrice=mare=>MARKET.ownedSaleBase-MARKET.ownedSaleUse*Math.max(0,Math.min(MARKET.mareUseLimit-1,mare.uses??0));

const fees = {
  contrail: 1800, kitasan: 2500, equinox: 2500, epiphaneia: 1500, kizuna: 2000, kanaloa: 1200,
  duramente: 1000, saturnalia: 1000, suave: 1200, maurice: 600, leontes: 500, rey: 200,
  siskin: 400, nadal: 800, levans: 400, hokko: 300, drefong: 800, gold: 500, orfevre: 350, deep: 2000,
};

const shadaiProfiles={
  contrail:'contrail',kitasan:'kitasan-black',equinox:'equinox',epiphaneia:'epiphaneia',
  kizuna:'kizuna',kanaloa:'lord-kanaloa',saturnalia:'saturnalia',suave:'suave-richard',
  maurice:'maurice',rey:'rey-de-oro',siskin:'siskin',nadal:'nadal',levans:'le-vent-se-leve',
  drefong:'drefong',orfevre:'orfevre','mind-your-biscuits':'mind-your-biscuits',
  'satono-crown':'satono-crown',salios:'salios',shahryar:'shahryar','schnell-meister':'schnell-meister',
  'danon-kingly':'danon-kingly','do-deuce':'do-deuce','bellagio-opera':'bellagio-opera',
};
const feeSources=Object.fromEntries(Object.entries(shadaiProfiles).map(([id,slug])=>
  [id,{feeYear:2026,feeSource:`https://shadai-ss.com/stallion/${slug}/`}]));
feeSources.duramente={feeYear:2021,feeSource:'https://ja.wikipedia.org/wiki/ドゥラメンテ#種付料の推移'};
for(const id of ['four-wheel','fierement','just-a-way','real-steel','leontes'])
  feeSources[id]={feeYear:2026,feeSource:'https://www.breeders.co.jp/pages/113/detail=1/r_id=791'};
const yushun2027={feeYear:2027,feeSource:'https://www.yushun-company.com/news/20261201/'};
for(const id of ['silver-state','hokko'])feeSources[id]=yushun2027;
feeSources.gold={feeYear:2027,feeSource:'https://www.bigredfarm.jp/post/２０２７年種付料決定'};
feeSources['win-bright']={feeYear:2021,feeSource:'https://ja.wikipedia.org/wiki/ウインブライト#種牡馬成績'};
feeSources.talismanic={feeYear:2024,feeSource:'https://www.darley.co.jp/ja/news/39536'};

const extra = (id,name,fee,distance,dirt,bias,peak,mean=0,spread=1.08,star=.10,sturdy=1,legacy=false)=>
  ({id,name,fee,distance,dirt,bias,peak,mean,spread,star,temper:0,sturdy,genes:3,legacy,uncertain:true});

const yenRates={USD:150,GBP:200,EUR:165};
const coolmoreUS='https://coolmore.com/en/america/stallions/';
const coolmoreIE='https://coolmore.com/en/ireland/stallions/';
const juddmonte='https://stallions.juddmonte.com/';
const agaKhan='https://www.agakhanstuds.com/stallions/';
function overseas(id,name,country,currency,officialFee,feeSource,distance,dirt,bias,peak,mean=0,spread=1.08,star=.10){
  const fee=Math.round(officialFee*yenRates[currency]/10000);
  return {...extra(id,name,fee,distance,dirt,bias,peak,mean,spread,star),
    country,currency,officialFee,feeYear:2027,feeSource};
}

const previousMarketSires = [
  ...SIRES.map(sire=>({...sire,fee:fees[sire.id]})),
  extra('talismanic','タリスマニック',120,2180,62,[.06,.02,.26,.27,.25,.03],3),
  extra('four-wheel','フォーウィールドライブ',150,1290,54,[.32,.26,.09,-.22,.11,.05],1),
  extra('fierement','フィエールマン',120,2640,28,[.07,.24,.21,.38,-.09,.04],3,-.04),
  extra('win-bright','ウインブライト',120,1950,35,[.08,.17,.27,.11,.06,.19],3,0,1.08,.10,1,true),
  extra('danon-b','ダノンバラード',170,1800,43,[.09,.10,.26,.10,.13,.14],2),
  extra('silver-state','シルバーステート',400,1750,34,[.24,.31,.17,-.06,-.03,.04],1,.02,1.2,.15,-3),
  extra('real-steel','リアルスティール',1000,1900,67,[.23,.16,.18,.08,.26,.04],2,.04),
  extra('mind-your-biscuits','マインドユアビスケッツ',200,1640,82,[.29,.02,.16,-.09,.34,.10],2,.04),
  extra('just-a-way','ジャスタウェイ',150,1990,41,[.15,.26,.19,.10,.08,.06],3),
  extra('king-kamehameha','キングカメハメハ',1250,2000,53,[.28,.18,.23,.14,.20,.10],2,.07,1.05,.12,4,true),
  extra('satono-crown','サトノクラウン',100,2290,31,[.02,.06,.28,.31,.12,-.08],3,-.04,1.24,.16),
  extra('salios','サリオス',200,1740,42,[.21,.23,.20,-.05,.15,.05],1),
  extra('shahryar','シャフリヤール',200,2410,27,[.12,.27,.23,.30,-.07,.04],3),
  extra('schnell-meister','シュネルマイスター',350,1630,29,[.27,.35,.08,-.12,-.05,.11],2),
  extra('danon-kingly','ダノンキングリー',100,1740,33,[.19,.32,.12,-.05,-.06,.10],2),
  extra('do-deuce','ドウデュース',1000,2240,38,[.23,.35,.21,.22,.04,-.05],3,.05,1.14,.13),
  extra('bellagio-opera','ベラジオオペラ',200,2020,42,[.14,.13,.27,.16,.13,.20],2),
  overseas('into-mischief','イントゥミスチーフ','米国','USD',250000,'https://www.spendthriftfarm.com/stallions/',1710,87,[.32,.04,.22,-.07,.34,.12],2,.11,.91,.12),
  overseas('justify','ジャスティファイ','米国','USD',200000,coolmoreUS,2070,81,[.25,.07,.31,.23,.32,-.04],2,.08,1.2,.18),
  overseas('golden-pal','ゴールデンパル','米国','USD',35000,coolmoreUS,1130,54,[.40,.24,.14,-.25,.08,.09],1),
  overseas('jack-christopher','ジャッククリストファー','米国','USD',10000,coolmoreUS,1490,88,[.31,-.02,.21,-.15,.29,.09],1),
  overseas('tiz-the-law','ティズザロー','米国','USD',60000,coolmoreUS,1860,92,[.24,.01,.25,.10,.36,.05],2,.04),
  overseas('sierra-leone','シエラレオーネ','米国','USD',65000,coolmoreUS,2080,90,[.20,.06,.27,.23,.37,-.09],3),
  overseas('bated-breath','ベイテッドブレス','英国','GBP',5000,juddmonte,1230,31,[.30,.24,.14,-.21,.02,.08],2),
  overseas('chaldean','シャルディーン','英国','GBP',20000,juddmonte,1580,28,[.24,.24,.18,-.12,-.04,.10],1),
  overseas('frankel','フランケル','英国','GBP',350000,'https://stallions.juddmonte.com/stallion/frankel',1990,28,[.26,.27,.31,.16,-.05,.08],2,.13,1.1,.18),
  overseas('kingman','キングマン','英国','GBP',125000,'https://stallions.juddmonte.com/stallion/kingman',1620,27,[.29,.36,.16,-.14,-.06,.11],2,.10,.98,.13),
  overseas('camelot','キャメロット','アイルランド','EUR',60000,coolmoreIE,2500,28,[.06,.17,.30,.38,-.08,-.01],3,.03,1.2,.17),
  overseas('no-nay-never','ノーネイネヴァー','アイルランド','EUR',120000,coolmoreIE,1370,39,[.39,.18,.19,-.22,.04,.09],1,.08),
  overseas('st-marks-basilica','セントマークスバシリカ','アイルランド','EUR',40000,coolmoreIE,1830,30,[.20,.28,.26,.04,-.05,.15],2),
  overseas('auguste-rodin','オーギュストロダン','アイルランド','EUR',25000,coolmoreIE,2300,27,[.14,.36,.23,.24,-.07,-.08],2,.02,1.22,.15),
  overseas('sea-the-stars','シーザスターズ','アイルランド','EUR',300000,agaKhan,2410,27,[.13,.22,.31,.36,-.08,.11],3,.10,1.06,.17),
  overseas('siyouni','シユーニ','フランス','EUR',110000,'https://www.agakhanstuds.com/stallions/siyouni',1680,39,[.25,.26,.21,-.03,.11,.14],2,.09,1,.14),
].map(sire=>({...sire,...feeSources[sire.id]}));

const priceAdjusted=new Set(['camelot','st-marks-basilica','auguste-rodin']);
const darleyEurope='https://www.darleyeurope.com/stallions/our-stallions/';
const darleyAmerica='https://www.darleyamerica.com/stallions/our-stallions/';
const winStar='https://www.winstarfarm.com/horse/';
const ancestor=(id,name,depth=1)=>({id,name,depth});
const dubawi=ancestor('dubawi','ドバウィ');
const dubaiMillennium=ancestor('dubai-millennium','ドバイミレニアム');
const newOverseasSires=[
  {...overseas('dubawi','ドバウィ','英国','GBP',350000,darleyEurope+'dubawi',1850,39,[.22,.25,.30,.18,.04,.14],2,.11,1.08,.14),
    ancestors:[dubaiMillennium,ancestor('zomaradah','ゾマラダー')]},
  {...overseas('night-thunder','ナイトオブサンダー','アイルランド','EUR',450000,darleyEurope+'night-thunder',1650,36,[.32,.29,.25,-.03,.04,.14],2,.10,1.05,.15),
    ancestors:[dubawi,ancestor('forest-storm','フォレストストーム'),{...dubaiMillennium,depth:2}]},
  {...overseas('too-darn-hot','トゥーダーンホット','英国','GBP',75000,darleyEurope+'too-darn-hot',1660,35,[.31,.34,.19,-.06,.02,.19],1,.06,1.02,.14),
    ancestors:[dubawi,ancestor('dar-re-mi','ダーレミ'),{...dubaiMillennium,depth:2},ancestor('singspiel','シングスピール',2)]},
  {...overseas('blue-point','ブルーポイント','アイルランド','EUR',130000,darleyEurope+'blue-point',1250,35,[.42,.34,.16,-.15,.05,.14],2,.08,1.09,.13),
    ancestors:[ancestor('shamardal','シャマーダル'),ancestor('scarlett-rose','スカーレットローズ'),ancestor('giants-causeway','ジャイアンツコーズウェイ',2)]},
  {...overseas('nyquist','ナイキスト','米国','USD',225000,darleyAmerica+'nyquist',1800,89,[.32,.06,.26,.11,.28,.12],1,.10,1.07,.13),
    ancestors:[ancestor('uncle-mo','アンクルモー'),ancestor('seeking-gabrielle','シーキングガブリエル'),ancestor('indian-charlie','インディアンチャーリー',2)]},
  {...overseas('not-this-time','ノットディスタイム','米国','USD',300000,'https://www.taylormadestallions.com/horse/not-this-time/',1880,83,[.28,.07,.33,.20,.23,.09],2,.10,1.12,.16),
    ancestors:[ancestor('giants-causeway','ジャイアンツコーズウェイ'),ancestor('miss-macy-sue','ミスメイシースー'),ancestor('storm-cat','ストームキャット',2)]},
  {...overseas('constitution','コンスティテューション','米国','USD',110000,winStar+'constitution/',1950,91,[.19,.02,.26,.26,.35,.09],2,.08,1.12,.16),
    ancestors:[ancestor('tapit','タピット'),ancestor('baffled','バフルド'),ancestor('distorted-humor','ディストーテッドヒューマー',2)]},
  {...overseas('life-is-good','ライフイズグッド','米国','USD',125000,winStar+'life-is-good/',1750,92,[.40,.03,.26,.12,.26,.16],1,.08,1.10,.16),
    ancestors:[ancestor('into-mischief','イントゥミスチーフ'),ancestor('beach-walk','ビーチウォーク'),ancestor('distorted-humor','ディストーテッドヒューマー',2)]},
];

const premiumMarketSires=[
  ...previousMarketSires.filter(sire=>!sire.country||sire.fee>=1000||priceAdjusted.has(sire.id))
    .map(sire=>priceAdjusted.has(sire.id)?{...sire,fee:1000,adjustedFee:true}:sire),
  ...newOverseasSires,
];

const starterDirtSires=[
  extra('don-frankie','ドンフランキー',30,1250,94,[.37,.06,.14,-.23,.36,.03],2,-.04,1.08,.08),
  extra('best-warrior','ベストウォーリア',50,1600,88,[.26,.08,.23,-.03,.29,.11],2,-.025,1.06,.10),
  extra('inti','インティ',50,1800,92,[.18,-.09,.32,.09,.30,.12],3,-.04,1.13,.12),
  extra('chuwa-wizard','チュウワウィザード',120,2050,91,[.10,-.08,.31,.25,.32,.13],4,-.015,1.05,.10,3),
].map(sire=>({...sire,...yushun2027}));

export const MARKET_SIRES=[
  ...premiumMarketSires,
  {...extra('efforia','エフフォーリア',400,2200,34,[.16,.22,.32,.29,.02,.17],1,.035,1.15,.14),
    feeYear:2026,feeSource:'https://shadai-ss.com/stallion/efforia/'},
  ...starterDirtSires,
];

export function marketSiresForRules(rules){
  if(rulesAtLeast(rules,DOMESTIC_MARKET_RULES))return MARKET_SIRES;
  return rulesAtLeast(rules,PREMIUM_MARKET_RULES)?premiumMarketSires:previousMarketSires;
}

export function marketAdvantage(fee){
  if(fee>=1000)return {talent:.11, cap:5};
  if(fee>=600)return {talent:.07, cap:4};
  if(fee>=400)return {talent:.04, cap:2};
  return {talent:0, cap:0};
}
