export const ABILITIES = ['スピード','瞬発力','持続力','スタミナ','パワー','操縦性'];
export const ABILITY_MAX = 150;
export const LIMIT_BREAK_MAX = 300;
export const TOTAL_ABILITY_MAX = ABILITY_MAX*ABILITIES.length;
export const HORSE_NAME_LIMIT = 9;
export const PERIODS = ['当歳','1歳','入厩','2歳夏','2歳秋','2歳冬','3歳春','3歳夏','3歳秋','4歳','5歳','6歳以降'];
export const GROUPS = ['育成編','2歳編','クラシック編','古馬編'];
export const AGE = [0,1,2,2,2,2,3,3,3,4,5,6];
export const COLORS = ['灰','白','青','緑','赤','金','虹'];
export const SLOT = [[10,0,0],[39,1,2],[29.2,3,4],[14,5,6],[5.55,7,9],[2.02,10,14],[0.23,15,20]];
// 本格化RUSH専用の伸び幅（上限30）
export const RUSH_SLOT = [[10,0,0],[39,1,3],[29.2,4,6],[14,7,9],[5.55,10,14],[2.02,15,20],[0.23,21,30]];
// 覚醒RUSH専用の伸び幅（上限50）
export const AWAKEN_SLOT = [[10,0,0],[39,4,8],[29.2,8,12],[14,12,18],[5.55,18,25],[2.02,25,35],[0.23,35,50]];
export const TALENT = [40,30,18,9,2.7,.3];
/**
 * 設定操作モード文字列を正規化する（未指定・不正時は 'auto'）
 * - 'auto': 通常抽選
 * - '56'  : 設定5・6に固定（各50%）
 * - '56r' : 設定5・6に固定（元比率 9:1）
 * - '1'〜'6': 指定設定に100%固定
 */
export function normalizeTalentSetting(setting){
  if(setting==null||setting===''||setting==='auto')return 'auto';
  const s=String(setting).trim().toLowerCase();
  if(s==='56'||s==='5-6'||s==='5_6')return '56';
  if(s==='56r'||s==='56real')return '56r';
  if(/^[1-6]$/.test(s))return s;
  return 'auto';
}
export const GROWTH = ['超早熟','早熟','普通','晩成','超晩成'];
export const GROWTH_WEIGHTS = [5,20,45,25,5];
export const GROWTH_CURVES = [
  [1.2,1.35,1.35,1.38,1.25,1.15,.9,.8,.68,.54,.46,.4],
  [1.05,1.2,1.25,1.24,1.24,1.18,1.1,1,.95,.7,.55,.47],
  [1,1.02,1.05,1.10,1.12,1.13,1.18,1.21,1.24,1.2,1,.76],
  [.76,.8,.84,.88,.95,1.02,1.12,1.21,1.32,1.45,1.40,1.23],
  [.65,.71,.75,.8,.86,.92,1,1.12,1.22,1.4,1.53,1.55],
];
export const RUSH_WINDOWS = [
  [.13,.22,.30,.27,.18,.12,.07,.05,.04,.03,.03,.02],
  [.04,.11,.18,.25,.25,.19,.13,.08,.06,.04,.03,.03],
  [.012,.025,.05,.075,.155,.23,.25,.255,.22,.13,.08,.06],
  [.006,.012,.025,.037,.065,.10,.15,.22,.29,.265,.215,.14],
  [.004,.008,.013,.025,.04,.07,.11,.15,.22,.27,.29,.24],
];
export const BAL = {
  cohort:8000, initial:[7,11,15,20,24,28], capFloor:75, cap:[46,57,69,78,87,94], talentLift:[-.18,-.06,.04,.15,.23,.27],
  capExpansion:[0,0,0,6,10,16],
  peakAges:[3,4,5,6,7], maturity:[.82,.92,.99,1,1], ageDecay:3,
  // 本格化RUSHは継続率75%・上限撤廃、覚醒RUSHは継続率95%、限界突破は上限+30（最大300）
  special:{keep:.75, maxRush:Infinity, rushLift:.45, rushGain:1, awakenKeep:.95, awakenLift:.90, limitBreakRate:.018, limitBreakRushRate:.045, limitBreakCapBonus:30, limitBreakGain:[6,12], peakRush:.018, freeze:.00012, monster:.014, bloom:.007, awakeningCap:[24,20,16,12,9,6], turnaround:.06, temper:.022, discover:.05},
  health:{trainingLoad:6, raceLoad:11, baseRisk:.014, fatigueRisk:.002, debutCentral:.585, debutLocal:.67, ageLimit:10},
  field:[10,12,12,14,14,15,16,16,18], opposition:[28,31,48,54,60,63,63,65,75],
  race:{noise:4.8, condition:2.8, distancePenalty:14, surfaceFactor:.17, goingFactor:.10, fatigueFactor:.18, injuryPenalty:6, oddsMargin:.78, over100:.35,
    majorFieldSpread:3.8, majorFieldOffset:-.5, overseasFieldOffset:-1.4, majorWeakness:.70},
  gradedFields:{juvenile:[-13,-14,-14],springClassic:[-8,-9,-9],autumnClassic:[-4,-5,-4.5],
    previousThreeYearMajors:{spring:-11,autumn:-6},
    earlyTwo:[3.4,2.4,0,-.7,-1.25],earlyThree:[1.5,1.0,0,-.4,-.75],
    openMajor:0.65,previousOpenMajor:2,deepMajor:{osaka:2,takara:1.8,jc:1.6,arima:1.2,tena:1},
    juvenileMajorFloor:2,repeatPreference:1.25,adultSameGradeRepeat:.6,domesticMajorIncrease:2.85},
  promotion:[0,0,400,900,1600,2400,2400,3300,4600],
  prizeShares:[1,.40,.25,.15,.10], classPrizes:[720,560,800,1140,1840,2600,4100,5900,10000],
  timing:{standard:128,settle:38,stop:[0,0,0,0,104,190,365],blackout:730},
  overseas:{minAge:4,maxAge:7,qualifyingRating:130,minRating:79,maxFatigue:52,travelLoad:9,awayPenalty:4,bloodBonus:3.5,restPerDay:.22,maxRest:32},
  contrailStart:1,
  rarity:['N','R','R+','SR','SR+','SSR','UR','LR','WR'],
};
export const INJURIES = [
  ['ソエ',1,.96,.06,21],['筋肉疲労',1,.97,.05,26],['蹄の不安',1,.91,.15,18],
  ['喉鳴り',1,.87,.2,10],['骨折',2,.77,.12,10],['屈腱炎',3,.65,.26,9],['慢性的な脚部不安',2,.73,.30,6],
];
export const STABLES = [
  {name:'青嶺厩舎',training:1.04,rest:1.15,care:1.1,detect:.15,rotation:1.1,jockey:1,surface:'芝',distance:2200},
  {name:'日向厩舎',training:1.12,rest:.93,care:.95,detect:.19,rotation:1,jockey:.7,surface:'芝',distance:1500},
  {name:'帆波厩舎',training:.99,rest:1.20,care:1.2,detect:.25,rotation:1.2,jockey:.8,surface:'ダート',distance:1800},
  {name:'朝霧厩舎',training:1.07,rest:1.04,care:1.04,detect:.22,rotation:1.05,jockey:1.4,surface:'芝',distance:2600},
];
export const FARMS = [
  {name:'北灯ファーム',training:1.09,rest:.96},{name:'葉風牧場',training:1.02,rest:1.13},
  {name:'白嶺育成場',training:.97,rest:1.2},{name:'西岬牧場',training:1.05,rest:1.02},
];
export const BRANCHES = {
  3:['デビュー時期',[['early','早期デビュー','2歳夏から出走。成長途上で実戦を経験する。'],['wait','成長を待つ','2歳秋から出走。調教と休養を優先する。']]],
  6:['春の路線',[['classic','クラシック','中距離中心。収得賞金が足りればクラシックへ。'],['mile','マイル','1600m中心。短い距離で持ち味を生かす。'],['dirt','ダート','砂の路線で適性を試す。']]],
  8:['秋の馬場',[['stay','今の路線を継続','適性とクラスに合わせて出走。'],['turf','芝へ','芝の番組を優先する。'],['dirt','ダートへ','砂の番組を優先する。']]],
  11:['今後の進路',[['continue','現役続行','6歳以降も出走。健康次第で最長10歳まで。'],['breed','現役引退','競走生活を終え、引退後の進路へ。']]],
};
export const WEIGHTS = {
  芝:[[1200,[45,15,20,0,10,10]],[1600,[35,25,20,5,5,10]],[2400,[25,20,20,20,5,10]],[3200,[15,10,20,40,5,10]]],
  ダート:[[1200,[43,8,17,5,17,10]],[1800,[30,5,20,15,20,10]],[2400,[21,5,20,24,20,10]]],
};
export const BREED = {stallionSeasons:12,mareSeasons:10,firstFoal:1,firstDebut:3,baseDebut:.82,feeBase:180,serviceBase:95,over100:.30};

export const SIRE_PEAKS = [[3,5],[4,6],[6,8],[8,10],[9,11]];

export const CAREER_GATE={earlyGap:5,earlyHealth:75,earlyFatigue:55,classicTurf:55,classicRating:50};
