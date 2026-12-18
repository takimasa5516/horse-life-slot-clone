import {fetchRanking,rankingToken} from './client.js';
import {RANK_START_DATE} from './rules.js';
import {yen} from '../share.js';
import {collectionView,item,table} from '../records-view.js';
import {starsText} from '../titles.js';
import {RACES,INTERNATIONAL_RACES} from '../config/program.js';

const $=id=>document.getElementById(id);
const nf=new Intl.NumberFormat('ja-JP');
const percent=new Intl.NumberFormat('ja-JP',{style:'percent',maximumFractionDigits:2});
const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'});
const integer=value=>nf.format(value);
const ratio=(size,total)=>total?percent.format(size/total):'—';
function horseButton(id,name){
  if(!id)return '—';
  const button=item('button',name);
  button.type='button';button.dataset.horse=id;return button;
}
const empty=text=>item('p',text,'rank-empty');
let view='summary',page=0,requestNumber=0,detailNumber=0;
const content=$('rankContent');
const filters=()=>new URLSearchParams({period:$('period').value,metric:$('metric').value,page});
const majorGroups=['2歳限定','3歳限定','古馬・混合','海外'];
const majorGroupById=new Map([
  ...RACES.filter(race=>race.grade===8).map(race=>[race.id,race.maxAge===2?0:race.maxAge===3?1:2]),
  ...INTERNATIONAL_RACES.map(race=>[race.id,3]),
]);
function majorSummary(races){
  const wins=Array(majorGroups.length).fill(0);
  for(const race of races){
    const group=majorGroupById.get(race.id);
    if(group!==undefined)wins[group]+=race.wins;
  }
  const summary=item('dl',undefined,'stat-grid major-summary');
  for(const [i,label] of majorGroups.entries()){
    const cell=item('div');
    cell.append(item('dt',label),item('dd',integer(wins[i])+'勝'));
    summary.append(cell);
  }
  const list=races.length?table(['競走名','出走条件','勝利回数','勝利頭数'],races.map(race=>
    [race.name,majorGroups[majorGroupById.get(race.id)]??'—',integer(race.wins)+'回',integer(race.horses)+'頭']),{label:'GⅠ級レース別集計'}):
    empty('この期間にはGⅠ級の勝利記録がありません。');
  return [item('h2','GⅠ級のレース別成績'),summary,list];
}
function showSummary(stats){
  const hero=item('p',undefined,'rank-hero');
  hero.append($('period').value==='all'?'この世界で生まれたサラブレッドは':'この期間に生産された馬は',
    item('strong',integer(stats.births)+'頭'),'。'+($('period').value==='all'?'そのうち':'期間内の引退馬のうち')+'GⅠ級を勝ったのは',
    item('strong',integer(stats.major)+'頭'),'です。');
  const grid=item('dl',undefined,'stat-grid');
  const row=(label,value,sub)=>{
    const wrapper=item('div');
    wrapper.append(item('dt',label),item('dd',value));
    if(sub)wrapper.append(item('small',sub));
    grid.append(wrapper);
  };
  row('プレイヤー数（概算）',integer(stats.players)+'人');
  row('生産頭数',integer(stats.births)+'頭');
  row('引退頭数',integer(stats.retired)+'頭');
  row('スロット回転数',integer(stats.spins)+'回');
  row('中央競馬勝利馬',integer(stats.central)+'頭');
  for(const [label,key] of [['未勝利引退','maiden'],['重賞勝利馬','graded'],['GⅠ級勝利馬','major']]){
    row(label,integer(stats[key])+'頭',ratio(stats[key],stats.retired)+' ／ 引退馬基準');
  }
  row('三冠馬',integer(stats.triple)+'頭');
  row('凱旋門賞制覇',integer(stats.arc)+'頭');
  row('平均獲得賞金',stats.retired?yen(Math.round(stats.prize/stats.retired)):'—','引退馬基準');
  row('最高獲得賞金',stats.retired?yen(stats.highest):'—');
  content.replaceChildren(hero,grid,...majorSummary(stats.majorRaces));
}
function showSires(data){
  const average=data.world.retired?data.world.prize/data.world.retired:0;
  const rows=data.rows;
  const body=rows.map((sire,i)=>{
    const name=item('span',sire.sire_name);
    if(sire.retired<data.rateMin)name.append(item('small','引退'+sire.retired+'頭・少数'));
    const aei=sire.retired&&average?(sire.prize/sire.retired/average).toFixed(2):'—';
    return [page*25+i+1,name,integer(sire.births),integer(sire.retired),ratio(sire.births,data.world.births),
      ratio(sire.winners,sire.retired),integer(sire.graded)+'頭 · '+ratio(sire.graded,sire.retired),
      integer(sire.major)+'頭 · '+ratio(sire.major,sire.retired),yen(sire.prize),
      sire.retired?yen(Math.round(sire.prize/sire.retired)):'—',aei,horseButton(sire.best_id,sire.best_name)];
  });
  const note=item('p','選択率の分母は生産頭数。勝ち上がり率・重賞馬率・GⅠ級馬率・平均賞金は引退済み産駒が分母です。率・平均・AEI順には引退'+data.rateMin+'頭以上が必要です。','quiet');
  const index=item('p','AEIは産駒の平均賞金 ÷ 集計期間の全引退馬の平均賞金。代表産駒はその期間の獲得賞金上位馬です。表は横にスクロールできます。','quiet');
  content.replaceChildren(note,index,body.length?table(['順位','種牡馬','生産','引退','選択率','勝ち上がり率','重賞馬','GⅠ級馬','総獲得賞金','平均獲得賞金','AEI','代表産駒'],
    body,{sticky:true,label:'種牡馬リーディング'}):empty('この条件の種牡馬はまだいません。'));
  return rows.length>0&&rows[0].count>(page+1)*25;
}
function showLeaders({rows},own){
  const note=item('p',own?'馬名を選ぶと、この期間・項目での全体順位を確認できます。':
    '上位100頭。馬名を選ぶと戦績と血統を表示します。表は横にスクロールできます。','quiet');
  content.replaceChildren(note,rows.length?table([own?'表示順':'順位','馬名','父','母','母父','性別','通算戦績','GⅠ級勝利','獲得賞金','主な勝鞍','引退日','プレイヤー'],
    rows.map((horse,i)=>[
      page*20+i+1,horseButton(horse.id,horse.name),horse.sire_name,horse.dam_name,horse.damsire_name??'記録なし',horse.sex,
      horse.starts+'戦'+horse.wins+'勝',horse.major+'勝',yen(horse.prize),(horse.highlights??[]).join('・')||'—',date.format(horse.retired_at),horse.nickname||'匿名',
    ]),{sticky:true,label:'競走馬ランキング'}):empty(own?'この端末で登録した引退馬は、この期間にはいません。':'登録された引退馬は、この期間にはいません。'));
  return rows.length===20&&(own||page<4);
}
async function load(){
  const id=++requestNumber,which=view,own=$('own').checked,params=filters(),token=own?rankingToken():null;
  $('period').closest('.rank-filters').hidden=which==='personal';
  $('sireFilter').hidden=which!=='sires';
  $('horseFilter').hidden=$('ownFilter').hidden=which!=='leaders';
  $('rankPagination').hidden=true;
  if(which==='personal'){
    $('rankStatus').textContent='';
    content.replaceChildren(item('p','このブラウザの馬生図鑑。ランキング参加前の記録も含みます。','quiet'),collectionView());
    return;
  }
  $('rankStatus').textContent='読み込み中…';
  try{
    let more=false;
    if(which==='summary'){
      const data=await fetchRanking('summary?'+params);
      if(id!==requestNumber)return;
      showSummary(data);
    }else if(which==='sires'){
      params.set('sort',$('sireSort').value);
      const data=await fetchRanking('sires?'+params);
      if(id!==requestNumber)return;
      more=showSires(data);
    }else{
      const data=own&&!token?{rows:[]}:await fetchRanking((own?'own?':'leaders?')+params,{token});
      if(id!==requestNumber)return;
      more=showLeaders(data,own);
    }
    $('rankStatus').textContent='';
    $('rankPagination').hidden=!(more||page>0);
    $('previousPage').disabled=page===0;
    $('nextPage').disabled=!more;
    $('pageNumber').textContent=page+1+'ページ';
  }catch{
    if(id!==requestNumber)return;
    $('rankStatus').textContent='集計を読み込めませんでした。通信が戻ると表示されます。';
    content.replaceChildren();
  }
}
async function inspectHorse(id){
  const number=++detailNumber,dialog=$('horseDetail'),body=$('horseDetailBody'),title=$('horseDetailTitle');
  title.textContent='競走馬の詳細';body.replaceChildren(item('p','読み込み中…','quiet'));
  if(!dialog.open)dialog.showModal();
  try{
    const params=filters();
    params.set('id',id);
    const h=await fetchRanking('horse?'+params);
    if(number!==detailNumber||!dialog.open)return;
    title.textContent=h.name+' · '+h.rarity;
    const info=item('p',undefined,'horse-info');
    info.append(item('b',h.title+(h.stars?' · '+starsText(h.stars):'')),document.createElement('br'),
      h.sex+' · '+h.starts+'戦'+h.wins+'勝 · '+yen(h.prize),document.createElement('br'),
      '全体順位 '+(h.rank?integer(h.rank)+'位':'期間外')+' ／ '+date.format(h.retired_at)+' 引退',
      document.createElement('br'),'プレイヤー '+(h.nickname||'匿名'));
    const blood=item('p','父 '+h.sire_name+' ／ 母 '+h.dam_name+' ／ 母父 '+(h.damsire_name??'記録なし'),'horse-info');
    const pedigree=item('details',undefined,'rank-note');
    pedigree.append(item('summary','記録済みの祖先'),item('p',h.pedigree.length?
      [...new Set(h.pedigree.map(a=>a.depth+'代前 '+a.name))].join('・'):'記録なし'));
    const specialTitles=h.appearanceTitles?.length?[item('p','固有称号 '+h.appearanceTitles.join('・'),'horse-info')]:[];
    const registration=h.registration==='individual'?[item('p','馬単体で登録。戦績はサーバーで再計算し、一部の血統情報は端末の記録に基づきます。','quiet')]:[];
    body.replaceChildren(info,...registration,...specialTitles,blood,pedigree,item('p','主な勝鞍 '+(h.highlights.join('・')||'なし'),'horse-info'),
      h.races.length?table(['年齢・開催','競走','馬場・距離','着順','獲得賞金'],
        h.races.map(race=>[race.age+'歳 '+(race.meeting??'')+' '+race.track,race.name+' '+(race.gradeLabel??''),
          race.surface+race.distance+'m',race.position+'着／'+race.size+'頭',yen(race.prize)]),{label:'全レースの戦績'}):empty('出走記録なし'));
  }catch{
    if(number===detailNumber)body.replaceChildren(empty('この競走馬の成績を読み込めませんでした。'));
  }
}
function reset(){
  page=0;
  void load();
}
document.querySelector('.rank-tabs').onclick=event=>{
  const button=event.target.closest('[data-view]');
  if(!button)return;
  view=button.dataset.view;
  document.querySelectorAll('[data-view]').forEach(tab=>tab.setAttribute('aria-pressed',String(tab===button)));
  reset();
};
for(const id of ['period','sireSort','metric','own'])$(id).onchange=reset;
$('previousPage').onclick=()=>{if(page>0){page--;void load();}};
$('nextPage').onclick=()=>{page++;void load();};
content.onclick=event=>{const button=event.target.closest('[data-horse]');if(button)void inspectHorse(button.dataset.horse);};
$('closeHorse').onclick=()=>$('horseDetail').close();
window.addEventListener('online',()=>{if(view!=='personal')void load();});
window.addEventListener('storage',event=>{
  if(view==='personal'&&[null,'horse-slot-v1:book','horse-slot-v1:breeding-book'].includes(event.key))void load();
});
setInterval(()=>{if(view!=='personal'&&!document.hidden&&!$('horseDetail').open)void load();},45000);
$('rankStart').textContent='集計開始 '+RANK_START_DATE.replaceAll('-','/')+' ／ 日本時間';
void load();
const direct=new URLSearchParams(location.hash.slice(1)).get('horse');
if(direct)void inspectHorse(direct);
