import { abilitySpecialty, appearanceTitles, breedingHonor, titleStars, TITLE_POLICY } from './titles.js';
import { appearanceLabel, paintHorse } from './horse-portrait.js';
import { TALENT_NAMES, maternalBreeding, maternalTalent, maternalTalentTargets, ownedSireAbility, pairing, surfaceType } from './pedigree.js';
import { crossLineage, lineageFrom } from './breeding.js';
import { ABILITIES, ABILITY_MAX, BAL, COLORS, GROUPS, GROWTH, LIMIT_BREAK_MAX, PERIODS, SIRE_PEAKS, TOTAL_ABILITY_MAX, normalizeTalentSetting } from './config/game.js';
import { TRAITS, sireTrait, traitInheritance } from './config/traits.js';
import { SIRE_FAMILY } from './config/pedigree.js';
import { CARE_PLANS, MARKET, MARKET_SIRES, SURFACE_BREEDING, carePlan, marketAdvantage, ownedMareSalePrice } from './config/market.js';
import { TRIPLES } from './config/program.js';
import { advance, choose, createHorse, finish, options, probabilities, rank, sireFocus, total } from './engine.js';
import { CLASS_NAMES, currentClass } from './calendar.js';
import { overseasBloodBonus } from './race.js';
import { autoChoice } from './autoplay.js';
import { configureAudio, duckMusic, motorSound, rushMusic, sound, stopEffects, wakeAudio } from './audio.js';
import { animationController, blackout, careerSlams, clearImpact, cutin, lightFrame, preloadCutinArt, raceWinTier, reelImpact, reducedMotion, showdown, stampStars, starRowMarkup } from './fx.js';
import { beginBreedingRun, buyTransportJet, collection, decideMare, loadBreedingBook, loadCrown, loadRun, loadSettings, marketCatalog, record, registerBreeding, restoreMare, saveCrown, saveRun, saveSettings, sellOwnedMare } from './storage.js';
import { allAbilitiesAwakened, coachTiming, countAbility, displayedSlot, gainText, planSlot, slotProfiles, startDrums, stopFaces, stopGroups, stopText, tierName } from './slot-presentation.js';
import { cardFields, currentAbilityRank, pngCard, radar, resultPostText, yen } from './share.js';
import { collectionView } from './records-view.js';
import { specialBloodline, specialHorseKind } from './special-horses.js';
import { availableRankingTicket, fetchRanking, observeRankedCareer, onlineRanking, prepareRankingTicket,
  rankedCareerError, rankedCareerStatus, rankingPreferences, saveRankingPreferences, startRankingSync } from './ranking/client.js';

const $=id=>document.getElementById(id);
$('totalLimit').textContent=' / '+TOTAL_ABILITY_MAX;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ent=(title,description)=>`<dt>${escape(title)}</dt><dd>${escape(description)}</dd>`;
const listing=rows=>'<dl class="data-list">'+rows.map(([k,v])=>ent(k,v)).join('')+'</dl>';
const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${escape(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const genericSeed=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('-');
const selectHTML=(items,first='自動抽選')=>`<option value="">${escape(first)}</option>`+items.map(([value,label])=>`<option value="${escape(value)}">${escape(label)}</option>`).join('');
const isDebug=()=>Boolean(horse?.debug.active);
const raceHighlight=race=>race.grade===8||race.position===1||(race.grade>=6&&race.position<=5);
const cutinLines=['来た！ この伸び脚！','これは走るぞ！','怪物だ…'];
const cutinTiers=['red','gold','rainbow'];
const describeTrait=h=>TRAITS[h.traitId]?`${TRAITS[h.traitId].name}（${h.traitSource}） · ${TRAITS[h.traitId].description}`:'なし';
const percent=new Intl.NumberFormat('ja-JP',{style:'percent',maximumFractionDigits:2});
const raceClass=race=>race.region==='海外'?'海外GⅠ':race.gradeLabel??(race.rule==='jpn'?'Jpn'+['Ⅲ','Ⅱ','Ⅰ'][race.grade-6]:CLASS_NAMES[race.grade]);
const placingText=race=>race.position===1?'優勝':race.position+'着';
const winTierAttr=race=>race.position===1?` data-win-tier="${raceWinTier(race.grade)}"`:'';
const signed=gainText;
let settings=loadSettings(), horse=null,busy=false,showing='home',playCount=0,turnShown=null,toastTimer,searchWorker;
let resultReveal, sharedWorldRank;
let force={}, reelControl=false, queueAvailable=false, pendingSpins=0;
const anim=animationController($('skip'));
function tapReel(){
  if(reelControl)anim.tap();
}
$('cabinet').addEventListener('click',tapReel);
configureAudio(settings);
$('talentSettingSelect').value=settings.talentSetting;
$('talentSettingSelect').onchange=event=>{
  settings={...settings,talentSetting:normalizeTalentSetting(event.target.value)};
  saveSettings(settings);
};
const display=(id)=>{
  if(id!==showing)pendingSpins=0;
  if(id==='play')preloadCutinArt();
  showing=id;
  ['home','play','final'].forEach(key=>{$(key).hidden=key!==id;});
  window.scrollTo({top:0,behavior:'instant'});
};
const notice=message=>{
  clearTimeout(toastTimer);
  $('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>{$('toast').hidden=true;},2100);
};
const pop=(title,markup)=>{
  $('infoTitle').textContent=title;
  if(typeof markup==='string')$('infoBody').innerHTML=markup;
  else $('infoBody').replaceChildren(markup);
  if(!$('info').open)$('info').showModal();
};
let damRoster=[],sireRoster=[], funds=0, marketBusy=false;
async function marketAction(action){
  if(marketBusy)return;
  marketBusy=true;
  try{
    if(navigator.locks)await navigator.locks.request('horse-slot-market',action);
    else await action();
  }finally{marketBusy=false;}
}
const canAfford=sire=>!sire.locked&&sire.price<=funds;
function randomSires(careFee=0){
  return sireRoster.filter(sire=>!sire.owned&&!sire.legacy&&sire.fee<=MARKET.initialFunds&&canAfford(sire)&&sire.price+careFee<=funds);
}
function priceLabel(sire){
  return sire.free>0?'無料枠 '+sire.free+'回':sire.relief?'救済枠・無料':yen(sire.price);
}
function sirePedigree(sire){
  if(!sire)return [];
  if(!sire.owned)return [SIRE_FAMILY[sire.id]];
  const {sire:father,dam:mother}=sire.parents;
  return [`父 ${father??'記録なし'}`,`母 ${mother??'記録なし'}`];
}
function fixedTalentOdds(dam){
  return Object.entries(maternalTalentTargets(dam)??{}).reverse().map(([i,share])=>`${TALENT_NAMES[i]} ${Math.round(share*100)}%`).join('・');
}
function ownedAbilityNote(sire){
  const index=ownedSireAbility(sire);
  return index===null?'':`産駒の初期${ABILITIES[index]} ＋${MARKET.ownedAbilityBoost}${sire.abilityBoost==null?'（旧記録から推定）':''}`;
}
function updateBreedingMenu(){
  const book=loadBreedingBook(),f=$('startForm').elements;
  const previous=f.dam.value;
  damRoster=Object.values(book.mares).reverse().filter(m=>!m.historic);
  f.dam.innerHTML=selectHTML(damRoster.map(m=>[m.id,`${m.name} · 残り${MARKET.mareUseLimit-m.uses}回`]),'おまかせ');
  f.dam.value=damRoster.some(dam=>dam.id===previous)?previous:'';
  $('mareBook').hidden=!damRoster.length&&!Object.keys(book.archived).length&&!Object.keys(book.retiredMares).length;
  updateSires();
}
function updateSires(){
  const form=$('startForm').elements,previous=form.sire.value;
  const book=loadBreedingBook();
  funds=book.funds;
  $('marketFunds').textContent='牧場資金 '+yen(funds);
  $('buyJet').hidden=book.transportJet;
  $('buyJet').disabled=funds<MARKET.transportJetPrice;
  $('jetStatus').textContent=book.transportJet?'所有済み · 父馬欄に海外種牡馬を追加':
    yen(MARKET.transportJetPrice)+'で海外種牡馬を解放'+(funds<MARKET.transportJetPrice?' · あと'+yen(MARKET.transportJetPrice-funds):'');
  sireRoster=marketCatalog(book,form.historic.checked);
  form.sire.value=sireRoster.some(s=>s.id===previous&&canAfford(s))?previous:'';
  sireNote();
}
function openSirePicker(){
  const selected=$('startForm').elements.sire.value;
  const domestic=sireRoster.filter(s=>!s.owned&&!s.country);
  if(domestic.some(s=>s.locked))domestic.sort((a,b)=>{
    const first=canAfford(a),second=canAfford(b);
    return first&&second?a.price-b.price:Number(second)-Number(first);
  });
  const groups=[
    ['owned','自家所有',sireRoster.filter(s=>s.owned)],
    ['domestic','国内',domestic],
    ['overseas','海外',sireRoster.filter(s=>!s.owned&&s.country)],
  ].filter(([, , sires])=>sires.length>0);
  $('sirePickerGroups').innerHTML=groups.map(([key,label])=>
    `<button type="button" class="secondary" data-sire-jump="${key}">${label}</button>`).join('');
  const list=$('sireList');
  list.innerHTML=groups.map(([key,label,sires])=>`<section class="sire-group" id="sire-group-${key}" aria-labelledby="sire-label-${key}">
    <h3 id="sire-label-${key}" tabindex="-1">${label}</h3>${sires.map(sire=>`<button type="button" class="sire-option"
      data-sire-choice="${escape(sire.id)}" aria-pressed="${sire.id===selected}"${canAfford(sire)?'':' disabled'}>
      <span class="sire-option-main"><strong>${escape(sire.name)}${sire.legacy?'<small class="sire-legacy">歴代</small>':''}</strong>
      <small class="sire-option-pedigree">${sirePedigree(sire).map(line=>`<span>${escape(line)}</span>`).join('')}</small></span>
      <span class="sire-option-price">${escape(priceLabel(sire))}
      ${canAfford(sire)?'':`<small>${sire.locked?'初回終了後':'資金不足'}</small>`}</span>
    </button>`).join('')}</section>`).join('');
  $('sireRandom').setAttribute('aria-pressed',String(!selected));
  $('sirePicker').showModal();
  const current=list.querySelector('.sire-option[aria-pressed="true"]');
  list.scrollTop=current?.offsetTop??0;
}
$('sireTrigger').onclick=openSirePicker;
$('sirePicker').onclick=event=>{
  const choice=event.target.closest('[data-sire-choice]');
  if(choice&&!choice.disabled){
    $('startForm').elements.sire.value=choice.dataset.sireChoice;
    $('sirePicker').close();
    sireNote();
  }
  const jump=event.target.closest('[data-sire-jump]');
  if(jump){
    const key=jump.dataset.sireJump;
    $('sireList').scrollTop=$('sire-group-'+key).offsetTop;
    $('sire-label-'+key).focus({preventScroll:true});
  }
};
function crossDetails(cross){
  const labels=cross.crosses.map(a=>a.name+' '+a.fatherDepth+'×'+a.motherDepth).join('・');
  const advice=cross.risk?'体質が弱くなり、故障しやすくなります。':
    labels?'近縁ペナルティのない範囲のクロスです。':'記録されている3代内に共通祖先がなく、回復力にボーナス。';
  const bonus=cross.course==='砂向き配合'?'産駒がダート型ならパワーの上限＋4。':cross.course+'で該当能力の上限＋4。';
  return [labels,advice,!cross.risk&&cross.course?bonus:''].filter(Boolean).join(' ');
}
function sireNote(){
  const f=$('startForm').elements;
  const sire=sireRoster.find(s=>s.id===f.sire.value),dam=damRoster.find(m=>m.id===f.dam.value);
  $('sireSelection').textContent=sire?.name??'おまかせ';
  $('sireTrigger').title=sire?.name??'';
  const pedigree=sirePedigree(sire);
  $('sirePedigree').hidden=!sire;
  $('sirePedigree').innerHTML=pedigree.map(line=>`<span>${escape(line)}</span>`).join('');
  const fatherSurface=surfaceType(sire),motherSurface=surfaceType(dam?.blood);
  for(const [id,parent,surface,fallback] of [
    ['sireAptitude',sire,fatherSurface,'父馬を選ぶと表示'],
    ['damAptitude',dam?.blood,motherSurface,dam?'適性の記録なし':'自家牝馬を選ぶと表示'],
  ]){
    const aptitude=$(id);
    aptitude.dataset.surface=surface??'';
    aptitude.textContent=[surface,Number.isFinite(parent?.distance)?parent.distance+'m前後':''].filter(Boolean).join(' · ')||fallback;
  }
  const level=maternalTalent(dam),estimated=dam?.talent==null;
  $('damSetting').hidden=!dam;
  $('damSetting').textContent=level===null?'素質の記録なし':`${estimated?'推定':''}設定${level+1} · ${TALENT_NAMES[level]}`;
  const baseFee=sire?.price??Math.min(...randomSires().map(s=>s.price));
  for(const option of f.care.options)option.disabled=option.value!=='standard'&&baseFee+carePlan(option.value).fee>funds;
  if(f.care.selectedOptions[0]?.disabled)f.care.value='standard';
  const care=carePlan(f.care.value);
  const fees=(sire?[sire]:randomSires(care.fee)).map(s=>s.price);
  const total=fees.length===0?'':fees.length===1||Math.min(...fees)===Math.max(...fees)?yen(fees[0]+care.fee):
    yen(Math.min(...fees)+care.fee)+'〜'+yen(Math.max(...fees)+care.fee);
  $('careNote').textContent=care.description+(total?' 支払い合計 '+total:'');
  $('pairingCost').textContent=dam&&!sire?'母馬を指定したときは、父馬も選択してください。':total?'配合費用 '+total:'選べる父馬を確認してください。';
  $('pairingWarning').hidden=true;
  if(!sire){
    $('sireNote').textContent=dam?'配合を確認するため父馬を選んでください。':
      fees.length?'おまかせの種付け料 '+yen(Math.min(...fees))+'〜'+yen(Math.max(...fees)):'購入できる父馬を選んでください。';
  }
  else{
    const [start,end]=SIRE_PEAKS[sire.peak];
    const tendency=sire.spread>=1.16?'大物待ち':sire.spread<=1?'安定型':'バランス型';
    const bonus=sire.owned?0:marketAdvantage(sire.fee).cap;
    const original=sire.currency?new Intl.NumberFormat('en-US',{style:'currency',currency:sire.currency,maximumFractionDigits:0}).format(sire.officialFee):'';
    const source=sire.owned?(sire.free>0?'無料終了後 '+yen(sire.fee)+'/回':'戦績に基づく自家種付け料'):sire.feeYear?
      `<a href="${escape(sire.feeSource)}" target="_blank" rel="noopener noreferrer">${sire.feeYear}年の料金資料${original?' · '+original:''}</a>${sire.adjustedFee?'（種付け料はゲーム内設定）':original?'（ゲーム内の円換算）':''}`:'ゲーム内参考額（公表額未確認）';
    const trait=TRAITS[sireTrait(sire)];
    const ownedBonus=ownedAbilityNote(sire);
    const specialBonus=sire.id==='contrail'?`<br>父の得意2能力の初期値 ＋${BAL.contrailStart}`:
      overseasBloodBonus(sire,'芝')?'<br>遠征適性：海外芝':overseasBloodBonus(sire,'ダート')?'<br>遠征適性：海外ダート':'';
    $('sireNote').innerHTML=`<strong>種付け料 ${escape(priceLabel(sire))}</strong> <small>${source}</small>${!sire.owned&&sire.country?`<br>供用地 ${escape(sire.country)}`:''}<br>適性 ${fatherSurface}型 ${sire.distance}m前後 · ${tendency}<br>得意 ${sireFocus(sire).map(i=>ABILITIES[i]).join('・')} · 覚醒 ${PERIODS[start]}〜${PERIODS[end]}${bonus?`<br>得意2能力の上限 ＋${bonus}`:''}${specialBonus}${ownedBonus?`<br><strong>${escape(ownedBonus)}</strong>`:''}${trait?`<br>継承候補「${trait.name}」 · ${trait.condition}`:''}${sire.uncertain&&!sire.owned?'<br><small>能力傾向はゲーム内推定</small>':''}`;
  }
  const preview=$('damPreview');
  preview.hidden=!dam;
  if(dam){
    paintHorse($('damPortrait'),{...dam,seed:dam.id});
    $('damTalent').textContent=level===null?'素質の記録なし':
      (estimated?'母の推定素質':'母の素質')+' '+TALENT_NAMES[level]+' · 産駒の抽選に母の傾向を反映';
    const proof=maternalBreeding(dam);
    if(proof.floor)$('damTalent').textContent+=' · 産駒は'+TALENT_NAMES[proof.floor]+'以上';
    const odds=fixedTalentOdds(dam);
    if(odds)$('damTalent').textContent+=' · 産駒 '+odds;
    $('damTalent').textContent+=` · 配合 ${dam.uses}/${MARKET.mareUseLimit}回`;
    if(TRAITS[dam.traitId])$('damTalent').textContent+=` · 特性「${TRAITS[dam.traitId].name}」`;
    if(dam.blood){
      const blood=dam.blood;
      $('damTalent').textContent+=` / ${blood.distance}m前後・${motherSurface?motherSurface+'型':'馬場適性の記録なし'}・${GROWTH[blood.growth]}${blood.sturdy>=73?'・丈夫':''}`;
    }
  }
  const box=$('crossNote');
  box.hidden=!dam;
  box.classList.remove('danger');
  if(dam&&!sire){box.textContent='父馬を選ぶと配合を確認できます。';return;}
  if(dam&&sire){
    const cross=pairing(sire,dam);
    const motherChance=Math.round(SURFACE_BREEDING.mixedMotherChance*100);
    const foalSurface=motherSurface&&motherSurface!==fatherSurface?
      `${motherSurface}型 ${motherChance}%・${fatherSurface}型 ${100-motherChance}%`:
      `${fatherSurface}型 100%${motherSurface?'':'（父の適性）'}`;
    box.classList.toggle('danger',cross.risk);
    $('pairingWarning').hidden=!cross.risk;
    const inherited=traitInheritance(sire,dam).map(({id,source,chance})=>
      `${source}「${TRAITS[id].name}」 ${Math.round(chance*100)}%`).join(' · ');
    box.innerHTML=`<strong>${cross.risk?'危険なインブリードです':cross.crosses.length?'3代内の血統クロス':'アウトクロス配合'}</strong><span>産駒の馬場適性 · ${escape(foalSurface)}</span><span>${escape(crossDetails(cross))}</span>${inherited?`<span>特性の遺伝 · ${escape(inherited)}</span>`:''}`;
  }
}
$('startForm').elements.historic.onchange=updateSires;
$('startForm').elements.dam.onchange=sireNote;
$('startForm').elements.care.innerHTML=CARE_PLANS.map(plan=>`<option value="${plan.id}">${plan.name} · ${plan.fee?yen(plan.fee):'無料'}</option>`).join('');
$('startForm').elements.care.onchange=sireNote;
$('buyJet').onclick=()=>{
  const price=yen(MARKET.transportJetPrice);
  pop('輸送用ジェットの購入',`<p>牧場資金から${price}を支払うと、次の配合から海外種牡馬を選べます。種付け料は配合ごとにかかります。</p>
    <button type="button" class="primary" id="confirmJet">${price}で購入する</button>`);
  $('confirmJet').onclick=()=>marketAction(()=>{
    const result=buyTransportJet();
    $('info').close();
    updateSires();
    notice(result.error??'海外種牡馬を選べるようになりました。');
  });
};
$('damDetails').onclick=()=>{
  const dam=damRoster.find(m=>m.id===$('startForm').elements.dam.value);
  if(!dam)return;
  const book=collection();
  const saved=book.history.find(row=>row.number===book.completed[dam.id.replace(/^line-/,'')]);
  const career=dam.career;
  const own=maternalTalent(dam),proof=maternalBreeding(dam);
  const records=[['現役成績',career?`${career.starts}戦 ${career.wins}勝 · GⅠ級${career.major}勝`:`${dam.wins??0}勝`],
    ['称号',career?.title??saved?.title??'—'],['獲得賞金',career?.prize!=null||saved?.prize!=null?yen(career?.prize??saved.prize):'—'],
    ['主な勝鞍',career?.won?.join('・')||'—'],['母自身の素質',TALENT_NAMES[own]??'—'],['配合時の母評価',TALENT_NAMES[proof.tier]??'—']];
  const surface=surfaceType(dam.blood);
  if(surface)records.push(['馬場適性',surface+'型']);
  if(proof.floor)records.push(['産駒の素質の下限',TALENT_NAMES[proof.floor]]);
  const odds=fixedTalentOdds(dam);
  if(odds)records.push(['産駒の素質の固定確率',odds]);
  for(const [label,brood] of [['繁殖編の成績',dam.breeding],['プレイした産駒',dam.played]]){
    if(brood)records.push([label,`産駒${brood.foals}頭 · 勝ち上がり${brood.winners}頭 · GⅠ級馬${brood.major}頭`]);
  }
  if(dam.breeding?.representative)records.push(['代表産駒',dam.breeding.representative]);
  const ancestors=[...new Map((dam.ancestors??[]).map(a=>[a.depth+':'+a.id,a])).values()].sort((a,b)=>a.depth-b.depth);
  const parents=[['父',dam.parents?.sire??saved?.sire??ancestors.find(a=>a.depth===1)?.name??'—'],['母',dam.parents?.dam??'—']];
  pop(dam.name+'の戦績・血統','<h3>戦績・繁殖</h3>'+listing(records)+'<h3>血統</h3>'+listing(parents)+
    (ancestors.length?table(['世代','祖先'],ancestors.map(a=>[a.depth+'代前',a.name])):''));
};
const crownFields=$('startForm').elements;
const savedCrown=loadCrown();
crownFields.crownText.value=savedCrown.text??'';
crownFields.crownPosition.value=savedCrown.position==='suffix'?'suffix':'prefix';
const readCrownFields=()=>({text:crownFields.crownText.value.trim(),position:crownFields.crownPosition.value});
function showCrown(crown){
  $('crownStatus').textContent=crown.text?(crown.position==='suffix'?'…'+crown.text:crown.text+'…'):'';
}
function updateCrown(){
  const crown=readCrownFields();
  showCrown(crown);
  saveCrown(crown);
}
crownFields.crownText.oninput=updateCrown;
crownFields.crownPosition.onchange=updateCrown;
showCrown(readCrownFields());
const rankPreferences=rankingPreferences();
crownFields.rankNickname.value=rankPreferences.nickname;
crownFields.rankEnabled.checked=rankPreferences.enabled;
function updateRankingPreferences(){
  saveRankingPreferences({nickname:crownFields.rankNickname.value.trim(),enabled:crownFields.rankEnabled.checked});
  prepareRankingTicket();
}
crownFields.rankNickname.oninput=updateRankingPreferences;
crownFields.rankEnabled.onchange=updateRankingPreferences;
startRankingSync();
function start(config){
  if(busy)return;
  const debugHorse=createHorse(config);
  debugHorse.runId=genericSeed();
  saveRun(debugHorse);
  showNewHorse(debugHorse);
}
function showNewHorse(newHorse){
  wakeAudio();sound('spin');
  horse=newHorse;
  turnShown=null;force={};
  display('play');
  render();
}
$('startForm').onsubmit=event=>{
  event.preventDefault();
  if(busy||showing!=='home'||marketBusy)return;
  const f=event.currentTarget.elements;
  if(f.dam.value&&!f.sire.value){openSirePicker();return;}
  const [name,historical,damId]=[f.horseName.value,f.historic.checked,f.dam.value];
  const crown=readCrownFields();
  saveCrown(crown);
  const care=carePlan(f.care.value);
  const affordable=randomSires(care.fee);
  const sireId=f.sire.value||affordable[crypto.getRandomValues(new Uint32Array(1))[0]%affordable.length]?.id;
  marketAction(async()=>{
    const preferences=rankingPreferences();
    const book=loadBreedingBook(),dam=book.mares[damId],sire=book.sires[sireId];
    const localOnly=settings.talentSetting!=='auto'||specialHorseKind(name,sireId,dam)||specialBloodline(sire,dam);
    let ticket=localOnly?null:availableRankingTicket();
    if(!localOnly&&!ticket&&onlineRanking()&&preferences.enabled&&navigator.onLine!==false){
      const startButton=$('startRun');
      const startLabel=startButton.textContent;
      startButton.disabled=true;
      startButton.textContent='ランキングを準備中…';
      try{await prepareRankingTicket();}
      finally{
        startButton.disabled=false;
        startButton.textContent=startLabel;
      }
      ticket=availableRankingTicket();
    }
    const result=beginBreedingRun({sireId,damId,historical,careId:care.id,runId:ticket?.id??genericSeed(),makeHorse:(sire,dam,advantage)=>{
      const created=createHorse({seed:ticket?.seed??genericSeed(),name,crown,historical,sireId:sire.id,advantage,
        careerRules:ticket?.rules,setting:settings.talentSetting,
        lineage:dam||sire.owned?crossLineage(sire,dam):null});
      if(ticket)created.rank={id:ticket.id,bornAt:Date.now(),start:{
        rules:ticket.rules,sireId:sire.id,damId,historical,careId:care.id,name,crown,nickname:preferences.nickname,
      }};
      else if(onlineRanking())created.rankUnavailable=created.specialLineage?'special_lineage':preferences.enabled?'no_ticket':'disabled';
      return created;
    }});
    if(result.error){notice(result.error);home();return;}
    observeRankedCareer(result.horse);
    showNewHorse(result.horse);
    if(result.horse.specialHorse)notice('隠し馬が誕生！');
    else if(result.horse.rankUnavailable==='no_ticket')notice('今回は端末内だけで記録します');
  });
};
function mareManager(page=0,expanded=false){
  const book=loadBreedingBook();
  const active=Object.values(book.mares);
  const rows=(mares,archived)=>mares.map(mare=>`<div class="mare-manager-row"><b>${escape(mare.name)}</b><small>配合 ${mare.uses}/${MARKET.mareUseLimit}回</small>
    <div><button type="button" class="secondary" data-sell-mare="${escape(mare.id)}" aria-label="${escape(mare.name)}を売却 ${yen(ownedMareSalePrice(mare))}">売却 ${yen(ownedMareSalePrice(mare))}</button>
    ${archived?`<button type="button" class="secondary" data-restore-mare="${escape(mare.id)}"${active.length>=MARKET.mareSlots?' disabled':''}>現役に戻す</button>`:''}</div></div>`).join('');
  const archived=Object.values(book.archived).reverse(), retired=Object.values(book.retiredMares).reverse(), pageSize=8;
  const last=Math.max(0,Math.ceil(archived.length/pageSize)-1);
  page=Math.min(page,last);
  pop('繁殖牝馬の整理',`<p>現役枠 ${active.length} / ${MARKET.mareSlots}頭 · 牧場資金 ${yen(book.funds)}</p>
    <div class="choices">${rows(active,false)}</div>
    ${archived.length?`<details${expanded?' open':''}><summary>旧セーブの待機馬 ${archived.length}頭</summary><div class="choices">${rows(archived.slice(page*pageSize,(page+1)*pageSize),true)}</div>
    ${last?`<div class="result-actions"><button type="button" class="secondary" id="prevMares"${page===0?' disabled':''}>前へ</button><button type="button" class="secondary" id="nextMares"${page===last?' disabled':''}>次へ</button></div>`:''}
    </details>`:''}
    ${retired.length?`<details><summary>繁殖引退 ${retired.length}頭</summary><ul>${retired.map(mare=>`<li>${escape(mare.name)} · ${mare.uses}回使用</li>`).join('')}</ul></details>`:''}`);
  if(last){
    $('prevMares').onclick=()=>mareManager(page-1,true);
    $('nextMares').onclick=()=>mareManager(page+1,true);
  }
  function refresh(){
    updateBreedingMenu();
    if(showing==='final')renderMarketResult(loadBreedingBook());
    mareManager(page,expanded);
  }
  $('infoBody').querySelectorAll('[data-restore-mare]').forEach(button=>button.onclick=()=>marketAction(()=>{
    if(!restoreMare(button.dataset.restoreMare))notice('先に現役枠を空けてください。');
    refresh();
  }));
  $('infoBody').querySelectorAll('[data-sell-mare]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.sellMare, mare=book.mares[id]??book.archived[id];
    pop('繁殖牝馬の売却',`<p>${escape(mare.name)}を${yen(ownedMareSalePrice(mare))}で売却します。</p>
      <div class="choices"><button type="button" class="primary" id="confirmOwnedSale">売却する</button>
      <button type="button" class="secondary" id="cancelOwnedSale">整理に戻る</button></div>`);
    $('cancelOwnedSale').onclick=()=>mareManager(page,expanded);
    $('confirmOwnedSale').onclick=()=>marketAction(()=>{
      const price=sellOwnedMare(id);
      notice(price===null?'この繁殖牝馬は売却できません。':yen(price)+'を受け取りました。');
      refresh();
    });
  });
}
$('mareBook').onclick=()=>mareManager();
function home(){
  const previous=loadRun();
  if(previous?.retired&&previous.result){
    if(previous.result.titlePolicy!==TITLE_POLICY){
      finish(previous);
      record(previous);
      saveRun(previous);
    }
    registerBreeding(previous);
  }
  updateBreedingMenu();
  for(const id of ['pairingOptions','trainingOptions'])$(id).open=false;
  const needsResume=previous&&(!previous.retired||!previous.result||loadBreedingBook().pendingMare);
  $('startRun').disabled=$('startRun').hidden=Boolean(needsResume);
  $('resume').hidden=!previous;
  $('resume').className=needsResume?'primary':'secondary';
  $('resume').textContent=previous?.retired?(needsResume?'引退牝馬の進路を決める':'前回の結果'):'保存した馬生を続ける';
  display('home');
}
$('resume').onclick=()=>{
  horse=loadRun();
  if(!horse)return;
  observeRankedCareer(horse);
  wakeAudio();force={};turnShown=horse.turns.at(-1)??null;
  if(horse.retired)finalize();
  else{display('play');render();}
};
function finishAge(){
  return horse.age+'歳';
}
function showRushState(stage=horse.retired?0:horse.rush,mode=horse.retired?null:horse.rushMode){
  const readout=$('rushReadout');
  const play=$('play');
  const isAwaken=Boolean(stage)&&mode==='awaken';
  play.classList.toggle('rush-active',Boolean(stage));
  play.classList.toggle('awaken-active',isAwaken);
  if(stage)play.dataset.rushPalette=isAwaken?'awaken':stage%2===0?'sunset':'prism';
  else delete play.dataset.rushPalette;
  readout.hidden=!stage;
  readout.textContent=stage?(isAwaken?`覚醒RUSH ${stage}期目　継続率 ${Math.round(BAL.special.awakenKeep*100)}%`:`本格化RUSH ${stage}期目　継続率 ${Math.round(BAL.special.keep*100)}%`):'';
}
function render({old=null,turn=turnShown}={}){
  const idx=Math.min(11,horse.step);
  const lampColors=new Map(horse.turns.map(turn=>[turn.step,
    Math.max(0,...turn.slots.filter(slot=>slot.delta>0).map(slot=>slot.color))]));
  $('timeline').innerHTML=GROUPS.map((title,i)=>`<div class="phase ${Math.floor(idx/3)===i?'active':''}"><span>${title}</span><div>${Array.from({length:3},(_,j)=>{
    const k=i*3+j,color=lampColors.get(k)??0;
    return `<span class="pip ${k<horse.step?'done t'+color:k===idx?'now':''}" title="${PERIODS[k]}${color?' · '+COLORS[color]:''}"></span>`;
  }).join('')}</div></div>`).join('');
  $('horseTitle').textContent=horse.name;
  paintHorse($('horsePortrait'),horse);
  $('horseMeta').textContent=`${horse.sex}・${horse.colour}  /  父 ${horse.sire.name}${isDebug()?'  /  デバッグ':''}`;
  $('period').textContent=`${PERIODS[idx]}  •  ${idx+1} / 12`;
  $('status').textContent=horse.injury?`休養  ${horse.injury.remaining}期`:horse.rush?`${horse.rushMode==='awaken'?'覚醒RUSH':'本格化RUSH'} ${horse.rush}期目`:
    horse.step<3?horse.farm.name:`${horse.region||'入厩'}  ${CLASS_NAMES[currentClass(horse)]}`;
  showRushState();
  $('cabinet').dataset.phase=Math.floor(idx/3);
  const values=old??horse.abilities;
  $('reels').innerHTML=ABILITIES.map((label,i)=>reelHTML(i,values[i],old?null:displayedSlot(turn?.slots[i],values[i],horse.caps[i]))).join('');
  showAbility(old?old.reduce((a,b)=>a+b,0):total(horse),horse.step);
  showTurnGain(turn?.slots.length?turn.slots.reduce((sum,slot)=>sum+slot.delta,0):null);
  $('health').textContent=horse.health+'%';$('money').textContent=yen(horse.stats.prize);
  showReport(turn);
  $('spin').disabled=busy;
  $('spin').textContent=horse.retired?'引退結果を開く':options(horse)?'次の進路を決める':horse.rush?(horse.rushMode==='awaken'?'覚醒RUSHを回す':'RUSHを回す'):'回す';
  rushMusic(showing==='play'&&horse.rush&&settings.mode!=='fast'&&!horse.debug.fast);
}
function showTurnGain(gain){
  const output=$('turnGain');
  output.hidden=gain===null;
  if(gain!==null){output.value=signed(gain);output.dataset.negative=String(gain<0);}
}
function showAbility(value,stage){
  $('total').textContent=value;
  const place=currentAbilityRank(stage,value);
  $('abilityRank').textContent=place===null?'—':place.toLocaleString('ja-JP')+'位';
}
function reelHTML(i,value,slot){
  const color=slot?.color??0;
  const [above,below]=stopFaces(i).map(([tone,gain])=>slot?`<small class="side-face t${tone}" aria-hidden="true">${signed(gain)}</small>`:'<span></span>');
  const badge=color>=4?`<small class="hit-label">${COLORS[color]}${slot.rolled?' · 抽選'+signed(slot.rolled):''}</small>`:'';
  return `<div class="reel t${color}${slot?.capped?' capped':''}"><div class="reel-plate"><h3>${ABILITIES[i]}</h3><div class="value"><b>${value}</b><i data-grade="${rank(value)}">${rank(value)}</i></div><div class="gauge"><span style="width:${Math.min(100,value/ABILITY_MAX*100)}%"></span></div></div><div class="reel-window"><div class="gain gain-visible">${above}<b>${stopText(slot)}</b>${below}${badge}</div></div></div>`;
}
function showReport(turn){
  const text=turn?.notes.join(' ・ ')??'';
  const races=turn?.races??[];
  const latest=races.at(-1)??(turn&&horse.turns.findLast(entry=>entry.step<turn.step&&entry.races.length)?.races.at(-1));
  $('latestRace').hidden=!latest;
  $('latestRaceList').hidden=races.length<2;
  if(latest){
    $('latestRaceCaption').textContent=(races.length?'最新レース':'前走')+' · '+raceClass(latest);
    $('latestRaceName').textContent=latest.name;
    const placing=$('latestRacePlacing');
    placing.textContent=placingText(latest);
    if(latest.position===1)placing.dataset.winTier=raceWinTier(latest.grade);
    else delete placing.dataset.winTier;
    $('latestRaceDetail').onclick=()=>{if(!busy)raceDetail(latest);};
    $('latestRaceList').textContent='今期 '+races.length+'戦';
  }
  const line=!turn?'回すボタンひとつで、6つの能力が成長します。':
    turn.step<3?'レースに向けて育成中':horse.injury?'休養中のため出走なし':'この期間の出走なし';
  const report=$('turnReport');
  report.hidden=Boolean(races.length&&!text);
  report.innerHTML=`${text?`<p class="event">${escape(text)}</p>`:''}${races.length?'':`<p class="empty">${line}</p>`}`;
}
function milestone(turn){
  const recent=turn.races.filter(r=>r.position===1&&r.grade===8);
  if(!recent.length)return '';
  const before=horse.races.slice(0,-turn.races.length).filter(r=>r.position===1&&r.grade===8);
  const newIds=new Set(recent.map(r=>r.id)), oldIds=new Set(before.map(r=>r.id));
  const triple=TRIPLES.find(series=>series.some(id=>newIds.has(id))&&
    series.some(id=>!oldIds.has(id))&&series.every(id=>oldIds.has(id)||newIds.has(id)));
  if(triple)return triple[0]==='haneda'?'砂の三冠達成':'三冠達成';
  return '';
}
const actualClock=n=>`${Math.floor(n/60)}:${(n%60).toFixed(2).padStart(5,'0')}`;
function showRaceList(){
  if(busy||!turnShown?.races.length)return;
  const rows=turnShown.races.map((race,i)=>`<button type="button" data-turn-race="${i}" class="race-row">
    <b>${escape(race.name)}</b><span class="placing"${winTierAttr(race)}>${placingText(race)}</span>
    <small>${escape(race.meeting??'')}${race.meeting?' · ':''}${escape(raceClass(race))} · ${race.surface}${race.distance}m</small>
    <small>${race.pop}番人気</small></button>`).reverse().join('');
  pop('今期のレース結果',rows);
  $('info').scrollTop=0;
  $('infoBody').querySelector('[data-turn-race]').focus({preventScroll:true});
}
$('latestRaceList').onclick=showRaceList;
function raceDetail(r,fromList=false){
  const corner=r.field.filter(e=>Number.isFinite(e.corner)).sort((a,b)=>a.corner-b.corner);
  const leaders=r.field.filter((e,i)=>i<4||e.id==='player');
  const replay=corner.length?`<section class="replay" aria-label="直線リプレイ">
    <div class="replay-header"><b class="replay-phase">直線入口</b><button type="button" data-replay>直線を再生</button></div>
    ${leaders.map(e=>`<div class="replay-row"><span>${escape(e.name)}</span><div><i class="${e.id==='player'?'my-horse':''}" data-from="${Math.max(6,68-(e.corner-corner[0].corner)*15)}" data-to="${Math.max(10,97-(e.time-r.field[0].time)*18)}" style="--position:${Math.max(6,68-(e.corner-corner[0].corner)*15)}%"></i></div></div>`).join('')}
  </section>`:'';
  const back=fromList?'<button type="button" class="secondary race-list-back" data-race-list>今期の結果一覧へ</button>':'';
  const placing=`<p class="race-detail-placing"><span>${escape(raceClass(r))}</span>
    <b class="placing"${winTierAttr(r)}>${r.position}着 <small>/ ${r.size}頭</small></b></p>`;
  pop(r.name,back+placing+replay+listing([
    ...(r.meeting?[['開催日',r.age+'歳・'+r.meeting]]:[]),
    ['条件',`${r.track}・${r.surface}${r.distance}m・${r.going}`],['展開',r.pace+'ペース'],['直線入口',corner.length? (corner.findIndex(e=>e.id==='player')+1)+'番手':'—'],
    ...(r.traitHit&&TRAITS[r.traitHit]?[['発揮した特性',TRAITS[r.traitHit].name]]:[]),
    ['時計 / 上がり',actualClock(r.clock)+' / '+r.closing.toFixed(1)+'秒'],['勝ち馬 / 着差',r.winner+' / '+r.margin+'馬身'],
    ['人気 / オッズ',r.pop+'番人気 / '+r.odds.toFixed(1)+'倍'],['獲得賞金 / 収得賞金加算',yen(r.prize)+' / '+yen(r.earnings)],
  ])+table(['着順','馬名','馬番','人気','時計'],r.field.map((e,i)=>[i+1,e.name,e.lane,e.pop,actualClock(e.time)])));
  $('info').scrollTop=0;
  if(fromList)$('infoBody').querySelector('[data-race-list]').focus({preventScroll:true});
}
$('infoBody').addEventListener('click',event=>{
  if(event.target.closest('[data-race-list]')){showRaceList();return;}
  const index=event.target.closest('[data-turn-race]')?.dataset.turnRace;
  if(index!==undefined){
    const race=turnShown?.races[index];
    if(race&&!busy)raceDetail(race,true);
    return;
  }
  const button=event.target.closest('[data-replay]');
  if(!button)return;
  const root=button.closest('.replay'),markers=[...root.querySelectorAll('i[data-from]')];
  const status=root.querySelector('.replay-phase');
  button.disabled=true;status.textContent='直線入口';markers.forEach(i=>i.style.setProperty('--position',i.dataset.from+'%'));
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    status.textContent='最後の直線';
    markers.forEach(i=>i.style.setProperty('--position',i.dataset.to+'%'));
    setTimeout(()=>{status.textContent='ゴール';button.disabled=false;},1050);
  }));
});
$('profileBtn').onclick=()=>{
  if(!horse||busy)return;
  const knows=key=>horse.unlocks.includes(key)||horse.retired;
  const rows=[
    ['馬名',horse.name],['素質（設定）',`設定${horse.talent+1}（${TALENT_NAMES[horse.talent]}）`],['限界突破',`${horse.limitBreaks??0}回（上限最大 ${Math.max(...horse.caps)}）`],['年齢・誕生日',finishAge()+' / '+horse.birthday],['馬体重',horse.weight+'kg'],['毛色・特徴',appearanceLabel(horse)],['取引価格',yen(horse.price)],
    ...(horse.lineage?[['代数',horse.lineage.generation+'代目 · '+horse.lineage.parent+'の血統']]:[]),['父',horse.sire.name],['母',horse.mother.name+(horse.mother.historic||horse.mother.id?'':'（架空）')],['母の成績・牝系評価',horse.mother.wins+'勝 / '+horse.mother.family],
    ['牧場',horse.farm.name],['厩舎',horse.stable.name],['疲労',Math.round(horse.fatigue)+'%'],
    ['健康',horse.injury?horse.injury.name:'順調'],['距離適性',knows('距離')?horse.apt.distance+'m前後':'調査中'],
    ['馬場適性',knows('馬場')?surfaceType(horse.apt)+'型':'調査中'],['脚質',knows('脚質')?horse.style:'調査中'],['道悪適性',knows('馬場')?horse.apt.wet:'調査中'],
    ['気性',knows('気性')?horse.temper:'調査中'],
    ['隠れ特性',(horse.traitKnown||horse.retired)?describeTrait(horse):'調査中'],
    ['通算成績',horse.stats.starts+'戦 '+horse.stats.wins+'勝'],['収得賞金',yen(horse.earnings)],
  ];
  if(horse.pedigree?.risk)rows.push(['配合','危険なインブリードです'],['共通祖先',crossDetails(horse.pedigree)]);
  else if(horse.mother.id&&horse.pedigree)rows.push(['配合',crossDetails(horse.pedigree)]);
  const odds=`<details><summary>現在のリール抽選率</summary><p class="muted">現在の成長段階とRUSH状態で、各能力を抽選する確率です。次のRUSH判定、覚醒などの特別処理、潜在上限による表示の変化は別に適用されます。</p>${
    table(['能力',...COLORS],ABILITIES.map((label,i)=>[label,...probabilities(horse,i).map(p=>percent.format(p))]))
  }<a href="./guide.html#probabilities">確率の計算と出典</a></details>`;
  const rivals=horse.rivals.filter(r=>r.meetings).map(r=>[r.name,r.sire,r.meetings,r.beatPlayer]);
  pop('馬情報',odds+listing(rows)+(rivals.length?'<h3>対戦したライバル</h3>'+table(['ライバル','父','対戦','先着された回数'],rivals):'')+
    (horse.injuryHistory.length?'<h3>故障歴</h3>'+table(['年齢','故障'],horse.injuryHistory.map(r=>[r.age+'歳',r.name])):''));
};

function branch(){
  const decision=options(horse);
  if(!decision)return;
  $('choiceTitle').textContent=decision[0];
  $('choiceOptions').innerHTML=decision[1].map(([id,name,desc])=>`<button class="secondary" data-choice="${id}"><b>${escape(name)}</b><small>${escape(desc)}</small></button>`).join('');
  $('choice').showModal();
}
$('choice').addEventListener('cancel',event=>event.preventDefault());
$('choiceOptions').onclick=event=>{
  const value=event.target.closest('[data-choice]')?.dataset.choice;
  if(!value||!choose(horse,value))return;
  saveRun(horse);$('choice').close();render();spin();
};
function showFull({eyebrow,title,detail,tier,cue,duration,portrait,variant,backdrop}){
  return showdown(anim,{eyebrow,title,detail,tier,cue,duration,portrait,variant,backdrop},settings);
}
function toggleReelControl(active,remaining){
  reelControl=active;
  anim.reelTaps(active?remaining:0);
  const button=$('spin');
  const reserve=canQueueSpin();
  button.disabled=busy&&!active&&!reserve;
  button.classList.toggle('stop-action',active);
  button.textContent=reserve?reserveLabel():active?`停止 · あと${remaining}回`:'演出中…';
}
const canQueueSpin=()=>queueAvailable&&!horse.retired&&horse.step<PERIODS.length;
const reserveLabel=()=>pendingSpins?`次を予約 · ${pendingSpins}マス`:'次を予約';
function showCombo(count,tier){
  const lamp=$('comboLamp');
  lamp.hidden=count<2;
  if(count<2)return;
  lamp.value=`${count}連続`;
  lamp.dataset.tier=tier;
  lamp.classList.remove('combo-pop');
  void lamp.offsetWidth;
  if(!reducedMotion(settings))lamp.classList.add('combo-pop');
}
async function announceRace(race){
  if(race.position!==1){
    if(race.grade<6)return;
    sound('race');
    const grade=raceClass(race);
    await cutin(anim,$('cutin'),$('cabinet'),`${grade}　${race.name}\n${race.position}着 / ${race.size}頭`,
      race.grade===8?'race-verdict race-verdict-g1':'race-verdict',race.grade===8?650:460,settings);
    return;
  }
  if(race.grade>=6&&race.field?.length>=2&&race.field[1].time-race.field[0].time<=.11&&!reducedMotion(settings)){
    sound('rumble');
    await cutin(anim,$('cutin'),$('cabinet'),`${race.name}\n写真判定`,'photo-finish',320,settings);
    if(anim.skipped)return;
  }
  const tier=raceWinTier(race.grade);
  if(tier==='rainbow'){
    rushMusic(false);
    const title=race.region==='海外'?'世界\n制覇！！':raceClass(race)+'\n制覇！！';
    await showFull({eyebrow:race.name,title,detail:`1着 / ${race.size??18}頭`,tier,variant:'win',cue:'prism-win',duration:1550});
    return;
  }
  const upset=race.pop>=8;
  const title=upset?'大穴勝利！':tier==='gold'?'重賞制覇！':tier==='red'?'オープン勝利！':'１着！';
  await showFull({eyebrow:race.name,title,detail:upset?`${race.pop}番人気から１着`:undefined,
    tier,variant:'win',cue:'win',duration:tier==='gold'?850:tier==='red'||upset?650:485});
}
function slotCaption(color,i){
  if(color===6)return horse.growth>=3&&horse.age>=4?'晩成の大器':'競走馬としての覚醒';
  return ['スピード開花','瞬発力開花','持続力開花','スタミナ開花','パワー開花','操縦性開花'][i];
}
function rainbowGain(slot){
  return signed(slot.delta)+(slot.rolled?'（抽選'+signed(slot.rolled)+'）':'');
}
function slotCue(color,index){
  return ['stop','stop','blue-stop','blue-stop','reel-red','reel-gold',index?'reel-rainbow':'prism-win'][color];
}
function showCoach(color){
  if(anim.skipped)return;
  const key='quote-'+cutinTiers[color-4];
  sound(key);
  return cutin(anim,$('coachCutin'),$('cabinet'),cutinLines[color-4],key,coachTiming[color].hold,settings,horse.stable.name);
}
function showFullAwakening(){
  stopEffects();
  return showFull({title:'全覚醒',detail:'6能力すべて ＋10以上',tier:'rainbow',
    variant:'full-awakening',backdrop:'board',cue:'full-awakening',duration:1320});
}
function pulseLever(){
  const button=$('spin');
  button.classList.remove('lever-hit');
  void button.offsetWidth;
  if(!reducedMotion(settings))button.classList.add('lever-hit');
  sound('lever');
  if(settings.vibration&&!reducedMotion(settings))navigator.vibrate?.(17);
}
async function presentReels(turn,old,{forcedColor,forcedEvent,part='all',mode=settings.mode,demo=false,stretchDemo=false}={}){
  if(anim.skipped||!turn.slots.length)return;
  const cabinet=$('cabinet'),board=$('reels'),silhouette=$('slotSilhouette');
  const reduced=reducedMotion(settings),visuals=part!=='reels';
  const timing=slotProfiles[mode]??slotProfiles.normal;
  const slots=turn.slots.map((slot,i)=>displayedSlot(slot,old[i],horse.caps[i]));
  const flash=visuals&&slots.some(slot=>slot.color===6)&&turn.notes.includes('フリーズ覚醒');
  const fullAwakening=visuals&&allAbilitiesAwakened(slots);
  const {order,strongest,revive,announce,redCutin,signal,stretch}=planSlot(slots,{
    flash,preview:demo||!visuals,revivalAllowed:visuals&&!fullAwakening&&forcedColor==null,
    forceRevival:visuals&&!fullAwakening&&forcedEvent==='rainbow-revival',
  });
  const groups=stopGroups(order,{mode,flash});
  const scale=value=>reduced?Math.min(value,115):value;
  const awakenEntry=visuals&&turn.notes.includes('覚醒RUSH突入');
  const awakenKeep=visuals&&turn.notes.includes('覚醒RUSH継続');
  const rushEntry=visuals&&turn.notes.includes('本格化覚醒');
  const rushKeep=visuals&&turn.notes.includes('本格化RUSH継続');
  const limitBreak=visuals&&turn.notes.includes('限界突破');
  const rushStage=demo&&(awakenEntry||awakenKeep||rushEntry||rushKeep)?((awakenEntry||rushEntry)?1:2):horse.rush;
  const rushMode=demo?((awakenEntry||awakenKeep)?'awaken':(rushEntry||rushKeep)?'normal':null):horse.rushMode;
  const counts=[];
  let drums,combo=0,flashShown=false,runningTotal=old.reduce((sum,n)=>sum+n,0);
  const blank={color:0,delta:0};
  board.innerHTML=ABILITIES.map((_,i)=>reelHTML(i,old[i],null)).join('');
  showTurnGain(null);
  showRushState(rushStage,rushMode);
  $('play').classList.add('slot-in-progress');
  clearImpact();

  function land({i,slot},{quiet=false,featured=false}={}){
    drums?.land(i);
    board.children[i].outerHTML=reelHTML(i,old[i],slot);
    const reel=board.children[i];
    reel.classList.add('mechanical-land');
    const {color,delta}=slot;
    const tier=tierName(color);
    if(!quiet)sound(color===6&&featured?'prism-win':color===5&&!featured?'gold-stop':slotCue(color,color===6?1:i),i);
    if(visuals){
      reelImpact(reel,color,settings);
      if(color>=4||color>=2&&!board.querySelector('.landed:is(.t4,.t5,.t6)')){
        lightFrame(tier,settings,color===6?1250:color===5?865:color===4?425:230);
      }
      if(color>=4&&delta>0)showCombo(++combo,tier);
    }
    if(delta!==0){
      counts.push(countAbility(reel,old[i],old[i]+delta,rank,reduced?1:color>=5?315:170));
      runningTotal+=delta;
      showAbility(runningTotal,turn.step+1);
    }
  }
  async function runReach(color){
    if(reduced||anim.skipped)return;
    const labels=['最終コーナー','最後の直線','ゴール前'];
    const times=[250,285,220];
    const beam=$('reachBanner');
    beam.dataset.tier=tierName(color);
    beam.hidden=false;
    try{
      for(const [i,text] of labels.entries()){
        if(anim.skipped)break;
        beam.textContent=text;
        sound(i===2?'reach':'hoof',i);
        await anim.pause(times[i]);
      }
    }finally{beam.hidden=true;}
  }
  try{
    if((awakenEntry||awakenKeep||rushEntry||rushKeep)&&!reduced&&!redCutin)drums=startDrums([...board.children]);
    if(awakenEntry){
      $('status').textContent='覚醒RUSH · 継続率95% / 最大+50';
      rushMusic(false);
      await showFull({title:'覚醒\nRUSH',detail:'継続率95%・最大+50の極限成長',tier:'rainbow',
        variant:'rush-entry',backdrop:'board',cue:'rush-entry',duration:1620});
      if(!anim.skipped)rushMusic(true);
    }else if(awakenKeep){
      await showFull({title:'覚醒継続！',detail:`覚醒RUSH ${rushStage}期目（継続率95%）`,tier:'rainbow',
        variant:'rush-keep',backdrop:'board',cue:'rush-keep',duration:930});
    }else if(rushEntry){
      $('status').textContent='本格化覚醒 · 継続率75% / 最大+30';
      rushMusic(false);
      await showFull({title:'本格化\nRUSH',detail:'継続率75%・上限なく成長（最大+30）',tier:'rainbow',
        variant:'rush-entry',backdrop:'board',cue:'rush-entry',duration:1620});
      if(!anim.skipped)rushMusic(true);
    }else if(rushKeep){
      await showFull({title:'継続！',detail:`本格化RUSH ${rushStage}期目（継続率75%）`,tier:'rainbow',
        variant:'rush-keep',backdrop:'board',cue:'rush-keep',duration:930});
    }
    if(limitBreak){
      await showFull({eyebrow:'LIMIT BREAK',title:'限界\n突破',detail:`全能力の上限 +${BAL.special.limitBreakCapBonus}（最大${LIMIT_BREAK_MAX}）`,tier:'rainbow',
        variant:'awakening',backdrop:'board',cue:'awaken',duration:1380});
    }
    if(visuals&&redCutin)await showCoach(4);
    if(signal&&visuals&&!anim.skipped){
      $('spin').dataset.signal=tierName(strongest);
      sound('signal',strongest);
    }
    if(!redCutin||!visuals)await anim.pause(scale(timing.launch));
    if(anim.skipped)return;
    $('status').textContent=horse.rush?(horse.rushMode==='awaken'?'覚醒RUSH · 回転中':'本格化RUSH · 回転中'):'リール回転中';
    sound('spin');motorSound(true);
    if(!reduced)drums??=startDrums([...board.children]);
    else board.classList.add('still-spinning');
    if(!flash)toggleReelControl(true,groups.length);
    await anim.pause(scale(flash?325:timing.lead),!flash);
    for(const [position,group] of groups.entries()){
      if(anim.skipped)break;
      if(position)await anim.pause(scale(flash?24:timing.gap),!flash);
      if(anim.skipped)break;
      const featured=visuals?group.find(({i})=>i===announce&&i!==revive):null;
      const revival=group.find(({i})=>i===revive);
      const remaining=groups.length-position-1;
      const tier=tierName(group[0].slot.color);
      const major=Boolean(featured);
      const freezeNow=flash&&!flashShown&&!fullAwakening&&group.some(({slot})=>slot.color===6);
      if(freezeNow){
        flashShown=true;
        rushMusic(false);stopEffects();clearImpact();
        await anim.pause(scale(460));
        await showFull({eyebrow:'フリーズ覚醒',title:'覚醒！！',tier:'rainbow',variant:'awakening',backdrop:'board',cue:'prism-win',duration:1090});
      }
      for(const {i,slot} of group){
        if(slot.color<4||reduced||revival||flash)continue;
        board.children[i].classList.add('reaching');
        board.children[i].dataset.reach=tierName(slot.color);
      }
      if(featured&&!anim.skipped){
        const {color}=featured.slot;
        const coach=coachTiming[color];
        duckMusic(true);
        motorSound(true,true);
        if(!reduced){paintHorse(silhouette,horse);silhouette.hidden=false;}
        sound(color===6?'hoof':'heart');
        lightFrame(tier,settings,1050);
        await anim.pause(scale(coach.lead));
        if(stretch||stretchDemo)await runReach(color);
        await showCoach(color);
        silhouette.hidden=true;
        if(!anim.skipped){
          stopEffects();
          await anim.pause(scale(coach.release));
        }
      }else if(!flash&&!revival&&group[0].slot.color>=5){
        await anim.pause(scale(110));
      }
      if(anim.skipped)break;
      const duration=scale(flash?78:timing.brake+(major?(tier==='rainbow'?110:82):0));
      const stagger=scale(flash?35:timing.stagger);
      group.forEach(({i,slot},n)=>drums?.brake(i,i===revive?blank:slot,duration+n*stagger));
      await anim.pause(duration);
      if(anim.skipped)break;
      if(revival){
        toggleReelControl(false);
        land({...revival,slot:blank});
        board.children[revive].classList.add('revive-fake');
        motorSound(false);
        await anim.pause(scale(345));
        if(anim.skipped)break;
        rushMusic(false);stopEffects();clearImpact();
        $('slotBurst').replaceChildren();
        await blackout(anim,reduced?170:1350);
        if(anim.skipped)break;
        land(revival,{quiet:true});
        await showFull({eyebrow:'虹 · '+ABILITIES[revival.i],title:'復活！！',detail:rainbowGain(revival.slot),tier:'rainbow',
          variant:'rainbow-revival',backdrop:'board',cue:'revival',duration:1610});
      }else{
        if(!remaining)motorSound(false);
        for(const [n,entry] of group.entries()){
          if(n)await anim.pause(stagger);
          if(anim.skipped)break;
          const last=!remaining&&n===group.length-1;
          land(entry,{featured:entry.i===announce,quiet:fullAwakening&&last});
        }
        if(!remaining&&!anim.skipped){
          $('status').textContent='能力確定';
          toggleReelControl(false);
        }
        if(!anim.skipped&&major&&tier==='gold'&&(remaining||!fullAwakening))await anim.pause(scale(coachTiming[5].linger*timing.weight));
      }
      toggleReelControl(!flash&&remaining>0,remaining);
    }
    if(anim.skipped)return;
    if(fullAwakening)await showFullAwakening();
    else if(visuals&&strongest===6&&announce!==null&&revive===null&&!flash){
      const prize=slots[announce];
      await showFull({eyebrow:slotCaption(strongest,announce),title:'覚醒！！',detail:`${ABILITIES[announce]} ${rainbowGain(prize)}`,
        tier:'rainbow',variant:'awakening',backdrop:'board',duration:Math.round(1390*timing.weight)});
    }
    if(!anim.skipped){
      if(strongest<4)sound('settle');
      showTurnGain(turn.slots.reduce((sum,slot)=>sum+slot.delta,0));
      if(strongest<5)await anim.pause(scale(timing.reveal));
    }
  }finally{
    counts.forEach(finishCount=>finishCount());
    drums?.dispose();
    silhouette.hidden=true;
    $('reachBanner').hidden=true;
    delete $('spin').dataset.signal;
    board.classList.remove('still-spinning');
    $('play').classList.remove('slot-in-progress');
    motorSound(false);duckMusic(false);toggleReelControl(false);
  }
}
async function spin({auto=false}={}){
  if(!horse||busy)return;
  wakeAudio();
  if(horse.retired){finalize();return;}
  if(options(horse)){branch();return;}
  busy=true;queueAvailable=!auto;
  const startTime=performance.now();
  const fast=settings.mode==='fast'||horse.debug.fast;
  if(!fast)pulseLever();
  const old=horse.abilities.slice(),requested=force;
  const turn=advance(horse,requested);
  force={};$('forceColor').value='';$('forceEvent').value='';
  saveRun(horse);
  if(!turn){busy=false;queueAvailable=false;pendingSpins=0;render();return;}
  observeRankedCareer(horse);
  clearImpact();
  anim.begin(fast);
  toggleReelControl(false);
  try{
    if(turn.notes.includes('本格化RUSH終了')||turn.notes.includes('覚醒RUSH終了'))rushMusic(false);
    await presentReels(turn,old,{forcedColor:requested.color,forcedEvent:requested.event});
    if(!anim.skipped&&turn.notes.some(note=>note.startsWith('隠れ特性が判明'))){
      await showFull({eyebrow:'隠れ特性が判明',title:TRAITS[horse.traitId].name,tier:'gold',cue:'gold',duration:650});
    }
    for(const race of turn.races){
      if(anim.skipped)break;
      await announceRace(race);
    }
    const landmark=milestone(turn);
    if(landmark)await showFull({eyebrow:'競走記録達成',title:landmark,tier:'g1',cue:'g1',duration:1480});
  }finally{
    if(!auto){
      const remaining=startTime+210-performance.now();
      if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
    }
    $('comboLamp').hidden=true;
    $('spin').classList.remove('stop-action','lever-hit');
    reelControl=false;
    queueAvailable=false;
    anim.end();busy=false;turnShown=turn;render();
  }
  if(horse.retired)pendingSpins=0;
  if(!auto&&pendingSpins>0){
    pendingSpins--;
    void spin();
  }
}
$('spin').onclick=()=>{
  if(!busy){void spin();return;}
  tapReel();
  if(canQueueSpin()&&pendingSpins<PERIODS.length-horse.step){
    pendingSpins++;
    $('spin').textContent=reserveLabel();
  }
};
function finalize(){
  rushMusic(false);
  const result=finish(horse);
  playCount=record(horse);
  registerBreeding(horse);
  saveRun(horse);
  const b=result.breeding;
  const honor=breedingHonor(b),specialty=abilitySpecialty(horse);
  const stars=titleStars(horse);
  const specialTitles=appearanceTitles(horse);
  const book=loadBreedingBook();
  $('again').disabled=false;
  renderMarketResult(book);
  $('nextGeneration').hidden=isDebug()?!lineageFrom(horse):!book.sires['line-'+(horse.runId??horse.seed)];
  $('nextGeneration').textContent=isDebug()?'血統を継ぐ産駒で始める':'この馬を父にして配合する';
  const highlights=horse.races.map((r,i)=>({r,i})).filter(({r})=>raceHighlight(r)).sort((a,b)=>a.r.day-b.r.day);
  $('careerLog').innerHTML=highlights.length?highlights.map(({r,i})=>`<button type="button" data-career="${i}"><span>${r.age}歳 · ${escape(raceClass(r))}</span><b>${escape(r.name)}</b><strong>${r.position}着</strong></button>`).join('') :'<p>勝利、重賞での入着、GⅠ級への出走はありません。</p>';
  const score=horse.peak.map((v,i)=>[ABILITIES[i],v+' / '+horse.abilities[i]]);
  $('resultCard').dataset.rarity=result.rarity;
  $('resultCard').dataset.stars=stars;
  $('resultCard').dataset.motion='off';
  const careerMetrics=[['出走',horse.stats.starts,'戦'],['勝利',horse.stats.wins,'勝'],['GⅠ級',horse.stats.major,'勝'],['獲得賞金',yen(horse.stats.prize),'']];
  $('resultCard').innerHTML=`<canvas id="finishPortrait" class="finish-portrait" width="220" height="220"></canvas><p class="result-kicker">${escape(result.rarity)}  /  ${horse.age}歳引退</p><h1>${escape(horse.name)}</h1><p class="title-stars" id="careerStars" aria-label="称号 星${stars}">${starRowMarkup(stars)}</p><p class="result-title">${escape(result.title)}</p>${result.titleReason?`<p class="title-reason">${escape(result.titleReason)}</p>`:""}
    ${specialTitles.length?`<ul class="appearance-titles" aria-label="固有称号">${specialTitles.map(title=>`<li>${escape(title)}</li>`).join('')}</ul>`:''}
    <section class="career-scores" aria-label="現役成績" data-champion="${horse.stats.major>0}">
      <h2>現役成績</h2><div class="career-scoreboard" id="careerScores">${careerMetrics.map(([label,value,unit])=>`<div class="career-score"><small>${label}</small><b>${value}<span>${unit}</span></b></div>`).join('')}</div>
    </section>
    <div class="result-grid"><canvas id="chart" width="300" height="300" class="chart" aria-label="能力レーダーチャート"></canvas><div><p class="muted">全盛期 / 引退時</p>${listing(score)}</div></div>
    ${listing([...cardFields(horse,playCount).filter(([label])=>label!=='通算戦績'&&label!=='獲得賞金'),
      ...(specialty.value>=96&&specialty.gap>=10?[['突出した能力',specialty.label+' '+specialty.value+' · 次点に'+specialty.gap+'差']]:[]),
      ['馬場適性',surfaceType(horse.apt)+'型'],['隠れ特性',describeTrait(horse)]])}
    <p class="muted">世代順位は8,000頭換算。総合能力は6能力の合計、戦績は三冠・名馬級の達成を優先します。</p>`;
  radar($('chart'),horse.peak,horse.abilities);
  paintHorse($('finishPortrait'),horse);
  const dam=book.mares['line-'+(horse.runId??horse.seed)];
  const proof=horse.sex==='牝'?maternalBreeding({talent:horse.talent,breeding:b,played:dam?.played}):null;
  $('breeding').innerHTML='<h2>引退後の馬生</h2>'+listing([
    ['進路',b.path],...(honor?[['繁殖の栄誉',honor.name+' · '+honor.source]]:[]),
    ['産駒数',b.foals+'頭'],['産駒勝ち上がり',b.winners+'頭 / '+b.debut+'頭出走'],['重賞 / GⅠ産駒',b.graded+' / '+b.major+'頭'],
    ['産駒賞金',yen(b.prize)],['最高種付料',b.maxFee?yen(b.maxFee):'—'],['最高リーディング順位',b.topRank?b.topRank+'位':'—'],
    ['後継種牡馬',b.heir??'—'],['繁殖評価',b.quality||'—'],
    ...(proof?.floor?[['配合時の母評価',TALENT_NAMES[proof.tier]],['産駒の素質の下限',TALENT_NAMES[proof.floor]]]:[]),
    ['シード',horse.seed],
  ])+(b.seasons.length?`<details><summary>繁殖の年度別成績</summary>${table(['年','交配相手','種付','種付料','産駒誕生','デビュー','勝利','重賞','GⅠ','順位'],
    b.seasons.map(s=>[s.year,s.partner??'—',s.services,s.fee?yen(s.fee):'—',s.foals,s.debut,s.winners,s.graded,s.major,s.rank??'—']))}</details>`:'');
  display('final');
  sharedWorldRank=null;
  observeRankedCareer(horse);
  void showWorldRank();
  if(settings.mode!=='fast'&&!horse.debug.fast)resultReveal=revealTitle(stars).finally(()=>{resultReveal=null;});
}
async function showWorldRank(){
  const current=horse,area=$('rankingResult');
  area.hidden=!onlineRanking()||isDebug();
  if(area.hidden)return;
  const status=rankedCareerStatus(current);
  const reason={
    parent_not_verified:'親馬の成績をサーバーで照合できませんでした。',
    invalid_parent_profile:'端末に残っている親馬の情報から、この馬の戦績を再現できませんでした。',
    career_mismatch:'保存された戦績が、サーバーで再計算した戦績と一致しませんでした。',
    different_turns:'登録済みの進路選択と、端末に保存された進路が一致しませんでした。',
    ticket_not_found:'開始時のランキング登録情報が見つかりませんでした。',
    no_ticket:'生産時にランキングの登録情報を取得できませんでした。',
    disabled:'生産時のランキング参加設定がオフでした。',
    special_lineage:'隠し血統の成績は端末の図鑑に記録されます。',
  }[rankedCareerError(current)];
  const pending=navigator.onLine===false?'通信が戻ると送信します。':'引退成績を送信中です。';
  area.textContent={
    unranked:'全体ランキングの対象外。'+(reason??'この馬の生産時に発行された登録情報がありません。'),
    rejected:'全体ランキングに未登録。'+(reason??'開始情報または競走履歴を照合できませんでした。'),
    pending:'全体ランキングは登録待ち。'+pending,
    sent:'全体ランキングは登録待ち。'+pending,
    retired:'全体ランキングに登録済み。',
  }[status];
  if(status==='rejected'||status==='pending'||status==='sent'){
    const retry=document.createElement('button');
    retry.type='button';retry.className='secondary rank-retry';retry.textContent='登録を再試行';
    retry.onclick=()=>{
      if(horse!==current||showing!=='final')return;
      observeRankedCareer(current,{retry:true});
      void showWorldRank();
    };
    area.append(' ',retry);
  }
  if(status!=='retired')return;
  try{
    const result=await fetchRanking('horse?id='+encodeURIComponent(current.rank.id));
    if(horse!==current||showing!=='final')return;
    sharedWorldRank=result.rank;
    if($('resultShare').open)populateShareText();
    const link=document.createElement('a');
    link.href='./ranking.html#horse='+current.rank.id;
    link.textContent='歴代獲得賞金 '+result.rank.toLocaleString('ja-JP')+'位';
    area.replaceChildren(link,...result.registration==='individual'?[' ・ 馬単体で登録']:[]);
  }catch{/* The published rank can still be looked up later. */}
}
window.addEventListener('ranking-update',event=>{
  if(showing==='final'&&horse.rank?.id===event.detail.id)void showWorldRank();
});
function titleShow(title,stars){
  const tier=stars>=7?'g1':stars>=5?'rainbow':stars===4?'gold':stars===3?'red':'green';
  return showdown(anim,{title,detail:'引退称号 獲得',tier,starCount:stars,duration:1760},settings);
}
async function revealTitle(stars){
  busy=true;
  anim.begin(false);
  try{
    const tier=stars>=7?'g1':stars>=5?'rainbow':stars===4?'gold':stars===3?'red':null;
    if(tier)lightFrame(tier,settings,stars>=5?1600:680);
    const scores=$('careerScores');
    scores.dataset.build='on';
    try{
      await stampStars(anim,$('careerStars'),settings);
      await careerSlams(anim,scores,settings,horse.stats.major>0);
    }finally{delete scores.dataset.build;}
    if(!anim.skipped&&!reducedMotion(settings))$('resultCard').dataset.motion='on';
  }finally{
    anim.end();busy=false;
  }
}
function renderMarketResult(book){
  const box=$('marketResult'), id=horse.runId??horse.seed;
  const decisionBox=$('mareDecision');
  decisionBox.hidden=true;
  decisionBox.replaceChildren();
  box.hidden=isDebug()||(!horse.marketEntry&&!book.sires['line-'+id]);
  if(box.hidden)return;
  const pending=book.pendingMare?.profile.id==='line-'+id?book.pendingMare:null;
  const decision=book.mareDecisions['line-'+id], sire=book.sires['line-'+id];
  $('again').disabled=Boolean(pending);
  const rows=[['現在の牧場資金',yen(book.funds)]];
  if(horse.marketEntry)rows.push(['引退時の入金',yen(book.credits[id]??0)],['獲得賞金（総額）',yen(horse.stats.prize)],['支払った種付け料',yen(horse.marketEntry.fee)]);
  if(horse.marketEntry?.careFee)rows.push([carePlan(horse.marketEntry.careId).name,yen(horse.marketEntry.careFee)]);
  if(horse.marketEntry?.damId&&book.retiredMares[horse.marketEntry.damId]){
    rows.push(['母馬',book.retiredMares[horse.marketEntry.damId].name+' · 配合10回で繁殖引退']);
  }
  if(sire)rows.push(['自家種牡馬入り','無料枠 残り '+(sire.free??MARKET.freeServices)+'回 · 通常料金 '+yen(sire.fee??MARKET.feeMinOwned)+'/回'],['自家種牡馬の補正',ownedAbilityNote(sire)]);
  if(decision)rows.push(['引退牝馬の進路',decision==='sold-owned'?'自家所有後に売却':decision==='sell'?'セールで売却':'自家所有']);
  const full=Object.keys(book.mares).length>=MARKET.mareSlots;
  box.innerHTML='<h2>牧場の収支・引退馬</h2>'+listing(rows);
  if(!pending)return;
  decisionBox.innerHTML=`<h2 id="mareDecisionTitle">引退牝馬の進路を選ぶ</h2>
    <div class="choices">
      <button id="sellMare" type="button" class="secondary">セールで売却 · ${yen(pending.price)}</button>
      <button id="keepMare" type="button" class="primary"${full?' disabled':''}>自家所有する</button>
      ${full?'<button id="manageMares" type="button" class="secondary">繁殖牝馬を売却して枠を空ける</button>':''}
    </div>`;
  decisionBox.hidden=false;
  for(const [button,action] of [['sellMare','sell'],['keepMare','keep']]){
    $(button).onclick=()=>marketAction(()=>{
      if(decideMare(pending.profile.id,action)){
        renderMarketResult(loadBreedingBook());
        $('again').focus({preventScroll:true});
      }
    });
  }
  if(full)$('manageMares').onclick=()=>mareManager();
}
$('careerLog').onclick=event=>{
  const row=event.target.closest('[data-career]');
  if(row)raceDetail(horse.races[Number(row.dataset.career)]);
};
async function skipResultReveal(){
  if(resultReveal){anim.stop();await resultReveal;}
}
$('nextGeneration').onclick=async()=>{
  await skipResultReveal();
  if(showing!=='final')return;
  if(!isDebug()){
    const id='line-'+(horse.runId??horse.seed);
    home();
    const f=$('startForm').elements;
    if(sireRoster.some(s=>s.id===id&&canAfford(s)))f.sire.value=id;
    sireNote();
    return;
  }
  const inherited=lineageFrom(horse);
  if(!inherited)return;
  const {sire,dam}=inherited.lineage;
  if(sire&&dam){
    const cross=pairing(sire,dam);
    if(cross.risk){
      pop('危険なインブリードです',`<p>${escape(crossDetails(cross))}</p><button type="button" class="primary" id="riskContinue">この配合で始める</button>`);
      $('riskContinue').onclick=()=>{$('info').close();start({...inherited,seed:genericSeed(),debug:{active:isDebug()}});};
      return;
    }
  }
  start({...inherited,seed:genericSeed(),debug:{active:isDebug()}});
};
$('again').onclick=async()=>{
  await skipResultReveal();
  if(showing==='final')home();
};
const resultImageName='racehorse-result.png';
function downloadResultImage(blob){
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url;link.download=resultImageName;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
$('png').onclick=async()=>{
  try{
    const blob=await pngCard(horse,playCount);
    if(blob){downloadResultImage(blob);return;}
  }catch{/* The notice also covers a canvas error. */}
  notice('画像を作成できませんでした');
};
function populateShareText(){
  const text=resultPostText(horse,sharedWorldRank);
  $('shareText').value=text;
  $('shareX').href='https://x.com/intent/tweet?'+new URLSearchParams({text});
}
$('share').onclick=async()=>{
  const dialog=$('resultShare'),native=$('shareNative'),save=$('shareSave'),status=$('shareStatus');
  populateShareText();
  native.hidden=true;
  save.disabled=true;
  status.textContent='画像を準備中…';
  dialog.showModal();
  try{
    const blob=await pngCard(horse,playCount);
    if(!blob)throw new Error('Missing result image');
    save.onclick=()=>downloadResultImage(blob);
    save.disabled=false;
    status.textContent='';
    if(navigator.share&&navigator.canShare){
      const files=[new File([blob],resultImageName,{type:'image/png'})];
      native.hidden=!navigator.canShare({text:$('shareText').value,files});
      native.onclick=async()=>{
        try{await navigator.share({text:$('shareText').value,files});}
        catch(error){
          if(error.name!=='AbortError')status.textContent='画像を保存し、「Xで投稿を作成」から添付してください。';
        }
      };
    }
  }catch{
    status.textContent='画像を作成できませんでした。本文は投稿できます。';
  }
};
$('shareCopy').onclick=async()=>{
  const field=$('shareText'),status=$('shareStatus');
  try{
    await navigator.clipboard.writeText(field.value);
    status.textContent='本文をコピーしました。';
  }catch{
    field.focus();
    field.select();
    status.textContent='本文を選択しました。端末のコピー操作を使ってください。';
  }
};
$('collectionBtn').onclick=()=>{
  if(busy)return;
  pop('馬生図鑑',collectionView());
};
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>$(button.dataset.close).close());
const mixControls=['volume','sfx','music'];
function showMixerValues(){
  for(const key of mixControls)$(key+'Level').value=Math.round(settings[key]*100)+'%';
}
$('settingsBtn').onclick=()=>{
  if(busy)return;
  const f=$('settingsForm').elements;
  for(const key of [...mixControls,'mode','talentSetting'])f[key].value=settings[key];
  for(const key of ['mute','vibration','reduced'])f[key].checked=settings[key];
  showMixerValues();
  $('settings').showModal();
};
$('audioPreview').onclick=async()=>{
  wakeAudio();stopEffects();sound('quote-rainbow');
  const button=$('audioPreview');
  button.disabled=true;
  await new Promise(resolve=>setTimeout(resolve,890));
  if($('settings').open&&!settings.mute)sound('prism-win');
  button.disabled=false;
};
$('settingsForm').oninput=()=>{
  const f=$('settingsForm').elements;
  settings={volume:+f.volume.value,sfx:+f.sfx.value,music:+f.music.value,mode:f.mode.value,
    mute:f.mute.checked,vibration:f.vibration.checked,reduced:f.reduced.checked,
    talentSetting:normalizeTalentSetting(f.talentSetting.value)};
  $('talentSettingSelect').value=settings.talentSetting;
  showMixerValues();
  saveSettings(settings);configureAudio(settings);wakeAudio();
  if(showing==='play')render();
};
const debugFields=$('debugForm').elements;
debugFields.talent.innerHTML=selectHTML(TALENT_NAMES.map((name,i)=>[i,name]));
debugFields.growth.innerHTML=selectHTML(GROWTH.map((g,i)=>[i,g]));
debugFields.sire.innerHTML=selectHTML(MARKET_SIRES.map(s=>[s.id,s.name]));
$('forceColor').innerHTML=selectHTML(COLORS.map((c,i)=>[i,c]),'通常抽選');
$('debugBtn').onclick=()=>{
  $('settings').close();$('debugActive').hidden=!isDebug();
  if(isDebug()){
    $('debugValues').textContent=ABILITIES.map((name,i)=>`${name} ${horse.abilities[i]} / 上限${horse.caps[i]}   ${probabilities(horse,i).map((p,k)=>COLORS[k]+(p*100).toFixed(2)+'%').join(' ')}`).join('\n')+
      '\n適性 '+JSON.stringify(horse.apt)+'\n素質 '+(horse.talent+1)+'（'+TALENT_NAMES[horse.talent]+'） / シード '+horse.seed;
  }
  $('debug').showModal();
};
$('debugForm').onsubmit=event=>{
  event.preventDefault();
  const f=debugFields;
  $('debug').close();
  start({seed:f.seed.value||genericSeed(),sireId:f.sire.value,historical:Boolean(f.sire.value),debug:{active:true,
    talent:f.talent.value===''?null:+f.talent.value,growth:f.growth.value===''?null:+f.growth.value,breed:f.breed.checked,fast:f.fast.checked}});
};
$('forceColor').onchange=event=>{force.color=event.target.value===''?null:+event.target.value;};
$('forceEvent').onchange=event=>{force.event=event.target.value;};
for(const id of ['previewMajor','previewTitle']){
  $(id).onclick=async()=>{
    if(!isDebug()||busy||showing!=='play')return;
    $('debug').close();busy=true;wakeAudio();anim.begin(false);
    try{
      if(id==='previewTitle')await titleShow($('titleDemo').value,+$('starDemo').value);
      else{
        const grade=+$('winDemoGrade').value;
        const name=grade===8?'日本ダービー':CLASS_NAMES[grade];
        await announceRace({name:name+'（演出見本）',grade,position:1,size:grade===8?18:12});
      }
    }finally{anim.end();busy=false;if(horse.rush)render();}
  };
}
$('previewSlot').onclick=async()=>{
  if(!isDebug()||busy||showing!=='play')return;
  const choice=$('slotDemoTier').value,part=$('slotDemoPart').value;
  const color=['revive','stretch','full-awakening','limit-break'].includes(choice)?6:(choice.startsWith('rush')||choice.startsWith('awaken'))?3:+choice;
  const demoColors={mixed:[1,4,6,2,5,6],4:[1,4,1,4,1,4],'full-awakening':[5,6,5,5,6,5],'limit-break':[5,6,5,6,5,5]};
  const colors=demoColors[choice]??[1,2,1,0,1,color];
  const notes=choice==='rush-entry'?['本格化覚醒']:choice==='rush-keep'?['本格化RUSH継続']:choice==='awaken-entry'?['覚醒RUSH突入']:choice==='awaken-keep'?['覚醒RUSH継続']:choice==='limit-break'?['限界突破']:[];
  const gains=[0,2,4,6,8,12,18];
  const slots=colors.map((color,i)=>choice==='mixed'&&i===2?{color,delta:8,rolled:18}:{color,delta:gains[color]});
  const highest=Math.max(...colors),tier=tierName(highest);
  const effectsOnly=part==='effects',reelsOnly=part==='reels';
  $('debug').close();busy=true;
  wakeAudio();rushMusic(false);
  anim.begin(false);
  try{
    if(part==='sound'){
      if(choice==='revive')sound('revival');
      else if(choice==='full-awakening')sound('full-awakening');
      else if(notes.length)sound(choice.replace('awaken-','rush-'));
      else{
        if(highest>=4){sound('quote-'+tier);await anim.pause(coachTiming[highest].hold);}
        if(!anim.skipped)sound(slotCue(highest,0));
      }
      await anim.pause(1590);
    }else if(part==='vibration'){
      if(settings.vibration&&!reducedMotion(settings)&&navigator.vibrate){
        navigator.vibrate(highest===6?[60,30,95]:highest>=4?54:18);
      }else notice('この環境では振動がオフ、または未対応です。');
    }else if(part==='result'){
      if(choice==='full-awakening')await showFullAwakening();
      else await showFull({eyebrow:'能力上昇の見本',title:highest===6?slotCaption(highest,5):signed(gains[highest]),
        detail:ABILITIES[5],tier:tier==='normal'?'green':tier,cue:slotCue(highest,0),backdrop:'board',duration:920});
    }else{
      if(effectsOnly||reelsOnly)configureAudio({...settings,mute:true});
      if(effectsOnly){
        if(choice==='full-awakening')await showFullAwakening();
        else{
          if(highest>=4)await showCoach(highest);
          if(!anim.skipped){if(highest>=2)lightFrame(tier,settings,650);reelImpact($('reels').lastElementChild,highest,settings);await anim.pause(650);}
        }
      }else{
        if(!reelsOnly)pulseLever();
        await presentReels({slots,notes,step:horse.step},Array(6).fill(34),{
          part,mode:'normal',demo:true,stretchDemo:choice==='stretch',forcedColor:highest,
          forcedEvent:choice==='revive'?'rainbow-revival':undefined,
        });
      }
    }
  }finally{
    stopEffects();configureAudio(settings);
    anim.end();busy=false;$('comboLamp').hidden=true;$('spin').classList.remove('lever-hit');render();
  }
};
$('findSeed').onclick=()=>{
  if(searchWorker){searchWorker.terminate();searchWorker=null;$('findSeed').textContent='探索する';return;}
  $('findSeed').textContent='探索を中止';
  searchWorker=new Worker(new URL('./search-worker.js',import.meta.url),{type:'module'});
  const finishSearch=()=>{searchWorker?.terminate();searchWorker=null;$('findSeed').textContent='探索する';};
  searchWorker.onmessage=({data})=>{
    if(data.progress!==undefined){$('seedOutput').textContent=data.progress+'頭を探索中…';return;}
    $('seedOutput').textContent=data.found?data.seed+' / '+data.result:'探索範囲内で該当なし';
    if(data.found)debugFields.seed.value=data.seed;
    finishSearch();
  };
  searchWorker.onerror=()=>{$('seedOutput').textContent='探索を開始できませんでした';finishSearch();};
  searchWorker.postMessage({goal:$('seedGoal').value,limit:100000});
};
const rapid=document.createElement('button');
rapid.type='button';rapid.className='secondary';rapid.textContent='自動で引退まで進める';
$('debugActive').append(rapid);
rapid.onclick=async()=>{
  if(!isDebug()||busy)return;
  $('debug').close();horse.debug.fast=true;
  while(!horse.retired){
    const selected=autoChoice(horse);
    if(selected)choose(horse,selected);
    await spin({auto:true});
  }
  finalize();
};
const previousDebug=loadRun(true);
if(previousDebug&&(!previousDebug.retired||!previousDebug.result)){
  const resume=document.createElement('button');
  resume.type='button';resume.className='secondary';resume.textContent='デバッグ馬生を再開';
  $('debugForm').append(resume);
  resume.onclick=()=>{if(busy)return;horse=previousDebug;turnShown=horse.turns.at(-1)??null;force={};$('debug').close();if(horse.retired)finalize();else {display('play');render();}};
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)rushMusic(false);});
home();
