import { sound, stopEffects } from './audio.js';
export const reducedMotion=settings=>settings.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
export const raceWinTier=grade=>grade>=8?'rainbow':grade>=6?'gold':grade===5?'red':'blue';

const cutinCast={
  'quote-red':{role:'調教助手',src:'./assets/cutin-assistant.webp'},
  'quote-gold':{role:'ジョッキー',src:'./assets/cutin-jockey.webp'},
  'quote-rainbow':{role:'調教師',src:'./assets/cutin-trainer.webp'},
};
let cutinPortraits;
export function preloadCutinArt(){
  cutinPortraits??=Object.fromEntries(Object.entries(cutinCast).map(([kind,{src}])=>{
    const portrait=new Image();
    portrait.className='trainer-portrait';portrait.alt='';portrait.src=src;
    return [kind,portrait];
  }));
}

export function animationController(skipButton){
  let skip=false,release,tappable=false,tapBudget=0,queued=0;
  const stop=()=>{skip=true;stopEffects();
    tapBudget=0;queued=0;
    clearImpact();
    clearConfetti();
    navigator.vibrate?.(0);
    document.querySelectorAll('.spark,.reel-ring,.reel-rays,.slot-blast').forEach(node=>node.remove());
    release?.();};
  skipButton.addEventListener('click',stop);
  return {
    begin(fast){skip=fast;tapBudget=0;queued=0;skipButton.hidden=fast;},
    end(){skipButton.hidden=true;},
    get skipped(){return skip;},
    stop,
    reelTaps(remaining){
      tapBudget=remaining;
      queued=Math.min(queued,remaining);
    },
    tap(){
      if(skip)return false;
      if(tappable&&release){release();return true;}
      if(queued>=tapBudget)return false;
      queued++;
      return true;
    },
    pause(ms, acceptsTap=false){
      if(skip||!ms)return Promise.resolve();
      if(acceptsTap&&queued>0){queued--;return Promise.resolve();}
      return new Promise(resolve=>{
        const timer=setTimeout(done,ms);
        function done(){clearTimeout(timer);release=null;tappable=false;resolve();}
        release=done;tappable=acceptsTap;
      });
    },
  };
}
export async function cutin(controller,overlay,card,message,kind,ms,settings,stable=''){
  if(controller.skipped)return;
  const reduced=reducedMotion(settings);
  overlay.className='open '+kind+(reduced?' still':'');
  overlay.textContent=message;
  const cast=cutinCast[kind];
  if(cast){
    preloadCutinArt();
    const line=document.createElement('div');
    line.className='trainer-line';line.textContent=message;
    const tag=document.createElement('small');
    tag.textContent=kind==='quote-rainbow'&&stable?`${stable}・${cast.role}`:cast.role;
    line.prepend(tag);overlay.replaceChildren(cutinPortraits[kind],line);overlay.classList.add('coach');
    const tier=kind.match(/quote-(red|gold|rainbow)/)?.[1];
    if(tier){
      const stamp=document.createElement('b');
      stamp.className='cutin-seal';stamp.textContent={red:'赤',gold:'金',rainbow:'虹'}[tier];
      overlay.append(stamp);
    }
  }
  const victory=kind.startsWith('victory');
  if((kind==='rain'||victory)&&!reduced){
    const colors=['#ffbc67','#fff1a1','#8ddeb2','#85caff','#ecacec'];
    for(let i=0;i<(kind.includes('victory-g1')?64:kind==='victory'?14:26);i++){
      const spark=document.createElement('i');
      spark.className='spark';spark.style.setProperty('--spark',colors[i%colors.length]);
      spark.style.setProperty('--x',Math.round((Math.random()-.5)*440)+'px');
      spark.style.setProperty('--y',Math.round((Math.random()-.45)*240)+'px');
      spark.addEventListener('animationend',()=>spark.remove(),{once:true});
      card.append(spark);
      setTimeout(()=>spark.remove(),850);
    }
    card.classList.add('burst');
    if(settings.vibration)navigator.vibrate?.(45);
  }
  if(kind==='black')stopEffects();
  if(kind==='rain'&&stable)sound('awaken');
  await controller.pause(reduced?Math.min(ms,520):ms);
  overlay.className='';overlay.textContent='';card.classList.remove('burst');
}

export function reelImpact(reel,color,settings){
  if(reducedMotion(settings))return;
  reel.classList.add('landed');
  if(color<4)return;
  const ring=document.createElement('span');
  ring.className='reel-ring';
  const rays=document.createElement('span');
  rays.className='reel-rays';
  rays.setAttribute('aria-hidden','true');
  reel.append(ring,rays);
  setTimeout(()=>{ring.remove();rays.remove();},590);
  const layer=document.getElementById('slotBurst');
  const bounds=reel.getBoundingClientRect();
  const blast=document.createElement('div');
  blast.className='slot-blast';
  blast.dataset.color=color;
  blast.style.left=bounds.left+bounds.width/2+'px';
  blast.style.top=bounds.top+bounds.height*.62+'px';
  const colors=palettes[['red','gold','rainbow'][color-4]];
  const count=[12,26,46][color-4];
  for(let i=0;i<count;i++){
    const star=document.createElement('i'),a=(i/count)*Math.PI*2;
    const distance=55+Math.random()*[45,100,175][color-4];
    star.style.setProperty('--x',Math.cos(a)*distance+'px');
    star.style.setProperty('--y',Math.sin(a)*distance+'px');
    star.style.setProperty('--spark',colors[i%colors.length]);
    blast.append(star);
  }
  while(layer.children.length>=3)layer.firstElementChild.remove();
  layer.append(blast);
  setTimeout(()=>blast.remove(),color===6?990:color===5?805:630);
  if(settings.vibration)navigator.vibrate?.(color===6?[60,30,95]:color===5?54:30);
}


let frameTimer;
export function clearImpact(){
  clearTimeout(frameTimer);
  const frame=document.getElementById('impactFrame');
  if(frame)frame.className='';
}
export function lightFrame(kind,settings,duration=520){
  const frame=document.getElementById('impactFrame');
  if(!frame)return;
  clearTimeout(frameTimer);
  frame.className='';
  void frame.offsetWidth;
  const reduced=reducedMotion(settings);
  frame.className='impact-live impact-'+kind+(reduced?' impact-still':'');
  frameTimer=setTimeout(()=>{frame.className='';},duration);
}


const palettes={
  green:['#8dffcc','#d8ffe8'],
  blue:['#66c7ff','#4a9aff','#a1f9ff','#c1c3ff','#e6faff','#ed8cff'],
  red:['#ff4f56','#ff9b71','#fff6e1'],
  gold:['#fff6a9','#ffb52b','#ff803c','#fffbea'],
  rush:['#ff1b63','#ff8a20','#ffeb36','#45ff88','#21e3ff','#5e72ff','#ed4dff'],
  rainbow:['#fff595','#ff627f','#a879ff','#51ecff','#74ffb2'],
  g1:['#fff7ad','#ffb42a','#ff573b','#ff87cf','#67efff','#ffffff'],
};

const paperCounts={blue:25,red:34,gold:48,rainbow:76};
const paperRainbow=['#ff5691','#ff9e47','#ffe15a','#78f8aa','#55e3ff','#ab86ff','#fff7eb'];
let confettiTimer;
function clearConfetti(){
  clearTimeout(confettiTimer);
  const layer=document.getElementById('confetti');
  if(layer){layer.hidden=true;layer.replaceChildren();}
}
function rainConfetti(tier){
  clearConfetti();
  const layer=document.getElementById('confetti');
  const papers=document.createDocumentFragment();
  const count=paperCounts[tier];
  let finish=0;
  for(let i=0;i<count;i++){
    const paper=document.createElement('i');
    const flight=850+Math.round(Math.random()*(tier==='rainbow'?850:650));
    const delay=Math.round(Math.random()*(tier==='rainbow'?570:340));
    const size=5+Math.random()*8;
    const colors=tier==='rainbow'||i%4===0?paperRainbow:palettes[tier];
    paper.style.setProperty('--paper-color',colors[i%colors.length]);
    paper.style.setProperty('--paper-left',((i+Math.random())/count*100)+'%');
    paper.style.setProperty('--paper-drift',(Math.random()*.24-.12)*100+'vw');
    paper.style.setProperty('--paper-turn',(Math.random()-.5)*1300+'deg');
    paper.style.setProperty('--paper-wide',size+'px');
    paper.style.setProperty('--paper-tall',size*(.38+Math.random()*.32)+'px');
    paper.style.setProperty('--paper-time',flight+'ms');
    paper.style.setProperty('--paper-delay',delay+'ms');
    papers.append(paper);
    finish=Math.max(finish,flight+delay);
  }
  layer.append(papers);
  layer.hidden=false;
  confettiTimer=setTimeout(clearConfetti,finish+50);
}

export async function careerSlams(controller,tiles,settings,crown){
  if(controller.skipped)return;
  const reduced=reducedMotion(settings);
  tiles.dataset.build='on';
  tiles.dataset.motion=reduced?'off':'on';
  try{
    for(const [i,tile] of [...tiles.children].entries()){
      if(controller.skipped)break;
      const last=i===tiles.children.length-1;
      tile.classList.add('career-revealed');
      sound(last?(crown?'g1':'score-final'):'score-hit',i);
      if(last&&crown)lightFrame('g1',settings,1040);
      await controller.pause(reduced?80:last?450:170);
    }
  }finally{
    delete tiles.dataset.build;
  }
}

export async function blackout(controller,duration){
  if(controller.skipped)return;
  clearConfetti();
  const overlay=document.getElementById('showdown');
  overlay.dataset.blackout='';
  overlay.hidden=false;
  try{await controller.pause(duration);}
  finally{overlay.hidden=true;delete overlay.dataset.blackout;}
}

export async function showdown(controller,{eyebrow,title,detail,tier,cue,duration,starCount,portrait,variant,backdrop},settings){
  if(controller.skipped)return;
  const overlay=document.getElementById('showdown');
  const reduced=reducedMotion(settings);
  overlay.dataset.tier=tier;
  overlay.dataset.variant=variant??'';
  const rushBanner=variant?.startsWith('rush-');
  const win=variant==='win';
  const confetti=rushBanner||win||['rainbow-revival','awakening','full-awakening'].includes(variant);
  const prismTitle=confetti&&tier==='rainbow';
  const rainbowWin=win&&prismTitle;
  const play=rushBanner?document.getElementById('play'):null;
  const originalParent=overlay.parentNode,originalNext=overlay.nextSibling;
  overlay.dataset.backdrop=backdrop??'';
  overlay.dataset.motion=reduced?'off':'on';
  const box=document.createElement('div');
  box.className='showdown-copy';
  box.setAttribute('role','status');
  for(const [cl,label] of [['showdown-label',eyebrow],['showdown-title',title],['showdown-detail',detail]]){
    if(!label)continue;
    const node=document.createElement('p');
    node.className=cl;
    if(cl==='showdown-title'&&prismTitle){
      const outline=document.createElement('span'),fill=document.createElement('span');
      node.classList.add('prism-title');
      outline.className='prism-outline';outline.setAttribute('aria-hidden','true');outline.textContent=label;
      fill.className='prism-fill';fill.textContent=label;
      node.append(outline,fill);
    }else node.textContent=label;
    box.append(node);
  }
  if(starCount){
    const row=document.createElement('div');
    row.className='title-stars';row.setAttribute('aria-label',`称号 星${starCount}`);
    row.innerHTML=starRowMarkup(starCount);box.prepend(row);
  }
  if(portrait){
    portrait.className='showdown-silhouette';
    portrait.setAttribute('aria-hidden','true');
  }
  overlay.replaceChildren(...(portrait?[portrait,box]:[box]));
  const addParticles=()=>{
    if(reduced||!['gold','rainbow','g1'].includes(tier))return;
    const pieces=document.createDocumentFragment();
    const colors=rushBanner?palettes.rush:palettes[tier];
    const count=confetti?12:backdrop==='board'?18:tier==='g1'?76:tier==='rainbow'?50:28;
    for(let i=0;i<count;i++){
      const piece=document.createElement('i');
      const angle=(i/count)*Math.PI*2;
      const spread=.34+Math.random()*.35;
      piece.className='showdown-particle';
      piece.setAttribute('aria-hidden','true');
      piece.style.setProperty('--particle',colors[i%colors.length]);
      piece.style.setProperty('--dx',Math.cos(angle)*spread*100+'vw');
      piece.style.setProperty('--dy',Math.sin(angle)*spread*100+'vh');
      piece.style.setProperty('--turn',(Math.random()-.5)*900+'deg');
      piece.style.setProperty('--delay',Math.floor(Math.random()*130)+'ms');
      pieces.append(piece);
    }
    overlay.append(pieces);
  };
  const washMs=reduced?0:rainbowWin||variant==='rush-entry'?325:rushBanner?270:0;
  try{
    if(play){
      document.getElementById('cabinet').append(overlay);
      if(washMs){
        play.dataset.rushReveal='wash';
        if(cue)sound(cue);
        await controller.pause(washMs);
        if(controller.skipped)return;
      }
      play.dataset.rushReveal='title';
    }else if(rainbowWin&&washMs){
      overlay.dataset.stage='wash';
      overlay.hidden=false;
      if(cue)sound(cue);
      await controller.pause(washMs);
      if(controller.skipped)return;
      delete overlay.dataset.stage;
    }
    addParticles();
    overlay.hidden=false;
    if(confetti){
      if(reduced)clearConfetti();
      else rainConfetti(tier);
    }
    if(tier!=='green'&&!rushBanner)lightFrame(tier,settings,duration);
    if(cue&&!washMs)sound(cue);
    if(settings.vibration&&!reduced&&tier!=='green')navigator.vibrate?.(tier==='g1'?[75,40,110,45,140]:tier==='rainbow'?[55,38,85]:45);
    if(starCount)await stampStars(controller,box.firstElementChild,settings);
    else await controller.pause(reduced?Math.min(duration,475):duration-washMs);
  }finally{
    overlay.hidden=true;
    delete overlay.dataset.stage;
    overlay.replaceChildren();
    if(play){
      delete play.dataset.rushReveal;
      originalParent.insertBefore(overlay,originalNext);
    }
  }
}

export function starRowMarkup(count){
  return Array.from({length:count},()=>'<i aria-hidden="true">★</i>').join('');
}
export async function stampStars(controller,row,settings){
  const stars=[...row.children];
  const reduced=reducedMotion(settings);
  if(controller.skipped)return;
  row.dataset.revealing='true';
  row.dataset.motion=reduced?'off':'on';
  try{
    for(const [i,star] of stars.entries()){
      if(controller.skipped)break;
      const last=i===stars.length-1;
      star.className=last?'star-shown star-last':'star-shown';
      sound(last?'star-final':'star',i);
      if(settings.vibration&&!reduced)navigator.vibrate?.(last?48:18);
      await controller.pause(last?(reduced?170:420):reduced?100:i===stars.length-2?240:160);
    }
  }finally{
    if(controller.skipped)stars.forEach(star=>{star.className='star-shown';});
    delete row.dataset.revealing;
  }
}
