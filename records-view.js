import { TOTAL_ABILITY_MAX } from './config/game.js';
import { yen } from './share.js';
import { collection, loadBreedingBook } from './storage.js';
import { starsText } from './titles.js';

export function item(tag,value,klass){
  const node=document.createElement(tag);
  if(value!==undefined)node.textContent=value;
  if(klass)node.className=klass;
  return node;
}

export function table(headers,rows,{sticky=false,label='行の一覧'}={}){
  const wrapper=item('div',undefined,'table-wrap table-scroll'+(sticky?' sticky':''));
  wrapper.tabIndex=0;
  wrapper.setAttribute('role','region');
  wrapper.setAttribute('aria-label',label);
  const element=item('table'),head=item('thead'),body=item('tbody'),titles=item('tr');
  headers.forEach(value=>{const th=item('th',value);th.scope='col';titles.append(th);});
  head.append(titles);
  for(const row of rows){
    const tr=item('tr');
    for(const value of row){
      const td=item('td');
      if(value instanceof Node)td.append(value);
      else td.textContent=value??'—';
      tr.append(td);
    }
    body.append(tr);
  }
  element.append(head,body);
  wrapper.append(element);
  return wrapper;
}

function group(title,body,open=false){
  const details=item('details');
  details.open=open;
  details.append(item('summary',title),body);
  return details;
}

export function collectionView(){
  const book=collection(),breeding=loadBreedingBook();
  const records=item('div',undefined,'personal-records');
  const summary=item('dl',undefined,'data-list personal-best');
  for(const [name,value] of [
    ['完走した馬生',book.count+'回'],['最高能力',book.best.ability+'/'+TOTAL_ABILITY_MAX],
    ['最高獲得賞金',yen(book.best.prize)],['最高レアリティ',book.best.rarity],
    ['最高種付料',yen(book.best.fee)],['最高繁殖評価',book.best.breed],
  ])summary.append(item('dt',name),item('dd',value));
  const roster=item('div');
  roster.append(item('p',`自分の牝馬 ${Object.keys(breeding.mares).length}頭・種牡馬 ${Object.keys(breeding.sires).length}頭`),
    table(['産駒','母','父','勝利','称号'],Object.values(breeding.offspring).reverse().map(child=>
      [child.name,child.dam,child.sire,child.wins,child.title]),{label:'繁殖台帳'}));
  records.append(group('繁殖台帳',roster),summary);
  if(!book.count){
    records.append(item('p','馬生を終えると図鑑に記録されます。','muted quiet'));
    return records;
  }
  const stars=count=>count?starsText(count):'—';
  const percent=(size,total)=>total?(size/total*100).toFixed(1)+'%':'—';
  records.append(
    group('過去の馬生',table(['馬名','称号','★','レア','賞金','シード'],book.history.map(horse=>
      [horse.name,[horse.title,...(horse.appearanceTitles??[])].join(' ／ '),stars(horse.stars),horse.rarity,yen(horse.prize),horse.seed]),{label:'過去の馬生'}),true),
    group('称号図鑑',table(['称号','★','回数'],Object.entries(book.unlocked??book.titles).map(([name,count])=>
      [name,stars(book.titleStars?.[name]),count]),{label:'称号図鑑'})),
    ...(book.appearanceTitles?[group('固有称号',table(['称号','回数'],Object.entries(book.appearanceTitles),{label:'固有称号'}))]:[]),
    group('GⅠ勝利記録',table(['レース','勝利数'],Object.entries(book.races),{label:'GⅠ勝利記録'})),
    group('種牡馬別成績',table(['父','頭数','勝ち上がり','重賞','GⅠ'],Object.entries(book.sires).map(([name,sire])=>
      [name,sire.count,percent(sire.wins,sire.count),percent(sire.graded,sire.count),percent(sire.major,sire.count)]),{label:'種牡馬別成績'})),
  );
  return records;
}
