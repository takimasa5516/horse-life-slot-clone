// Numbers are gameplay estimates, including profiles with mature progeny records.
const row = (id,name,distance,dirt,mean,spread,star,bias,peak,temper,sturdy,genes,legacy=false,uncertain=false) =>
  ({id,name,distance,dirt,mean,spread,star,bias,peak,temper,sturdy,genes,legacy,uncertain});
export const SIRES = [
  row('contrail','コントレイル',2150,36,.08,.9,.07,[.3,.35,.24,.02,-.1,.07],2,4,0,5,false,true),
  row('kitasan','キタサンブラック',2300,42,.08,1.16,.16,[.20,.06,.35,.35,.08,.04],3,4,4,7),
  row('equinox','イクイノックス',2300,35,.10,.98,.11,[.25,.29,.32,.16,.02,.12],3,5,3,5,false,true),
  row('epiphaneia','エピファネイア',2200,38,.01,1.32,.23,[.16,.22,.21,.23,.01,-.13],1,-5,-2,3),
  row('kizuna','キズナ',1900,61,.12,.87,.07,[.24,.13,.22,.04,.20,.04],2,4,4,7),
  row('kanaloa','ロードカナロア',1510,49,.08,1.03,.10,[.39,.20,.14,-.22,.07,.12],2,4,1,5),
  row('duramente','ドゥラメンテ',2270,45,.06,1.19,.16,[.24,.26,.18,.20,.10,-.08],2,-3,-1,5,true),
  row('saturnalia','サートゥルナーリア',1830,33,.04,1,.11,[.21,.35,.07,-.03,-.08,.10],1,3,0,3,false,true),
  row('suave','スワーヴリチャード',2030,45,.03,1.17,.12,[.2,.22,.17,.12,.05,-.02],2,0,1,3,false,true),
  row('maurice','モーリス',1790,49,.02,1.12,.1,[.19,.13,.28,.02,.29,-.07],3,-1,2,4),
  row('leontes','リオンディーズ',1810,50,.01,1.18,.11,[.22,.19,.17,.04,.15,-.08],2,-4,0,3),
  row('rey','レイデオロ',2320,38,-.05,1.11,.11,[.02,.12,.15,.35,.10,.03],3,0,2,2,false,true),
  row('siskin','シスキン',1550,43,.02,1,.07,[.25,.31,.12,-.14,.02,.05],1,3,0,2,false,true),
  row('nadal','ナダル',1810,87,.07,1.04,.12,[.25,-.06,.23,.04,.42,.09],2,2,3,5,false,true),
  row('levans','ルヴァンスレーヴ',1880,90,.01,1.13,.1,[.19,-.05,.25,.14,.37,.09],2,2,-2,3,false,true),
  row('hokko','ホッコータルマエ',1870,86,.04,.93,.08,[.17,-.07,.21,.12,.35,.12],3,4,5,5),
  row('drefong','ドレフォン',1660,75,.05,1.08,.11,[.28,.08,.18,-.06,.30,.07],2,2,1,5),
  row('gold','ゴールドシップ',2500,28,-.04,1.25,.15,[.02,-.07,.21,.41,.07,-.10],3,-6,5,2),
  row('orfevre','オルフェーヴル',2260,63,-.02,1.32,.19,[.17,.15,.21,.22,.21,-.18],3,-7,3,4),
  row('deep','ディープインパクト',2140,27,.12,1.04,.16,[.25,.41,.19,.12,-.13,.04],2,4,0,7,true),
];

const paternalFamilies=[
  ['サンデーサイレンス系','deep kitasan equinox'],
  ['ディープインパクト系','contrail kizuna fierement danon-b silver-state real-steel shahryar danon-kingly auguste-rodin'],
  ['ハーツクライ系','suave just-a-way salios do-deuce'],
  ['ステイゴールド系','gold orfevre win-bright'],
  ['キングマンボ系','kanaloa duramente saturnalia leontes rey hokko king-kamehameha bellagio-opera chuwa-wizard'],
  ['ロベルト系','epiphaneia maurice nadal levans efforia'],
  ['ダイワメジャー系','don-frankie'],
  ['ファピアノ系','siskin four-wheel sierra-leone'],
  ['ストームキャット系','drefong into-mischief justify no-nay-never blue-point not-this-time life-is-good'],
  ['サドラーズウェルズ系','talismanic chaldean frankel camelot'],
  ['デピュティミニスター系','mind-your-biscuits'],
  ['ノーザンダンサー系','satono-crown'],
  ['ダンジグ系','schnell-meister bated-breath kingman sea-the-stars'],
  ['グレイソヴリン系','golden-pal'],
  ['ゴーンウエスト系','jack-christopher inti'],
  ['エーピーインディ系','tiz-the-law constitution best-warrior'],
  ['ヌレイエフ系','st-marks-basilica siyouni'],
  ['ドバウィ系','dubawi night-thunder too-darn-hot'],
  ['カロ系','nyquist'],
];
export const SIRE_FAMILY=Object.fromEntries(paternalFamilies.flatMap(([name,ids])=>ids.split(' ').map(id=>[id,name])));
