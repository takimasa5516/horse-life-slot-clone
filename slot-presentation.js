import { ABILITIES, ABILITY_MAX, SLOT } from './config/game.js';

const faces=[[0,0],[2,3],[1,1],[4,7],[3,5],[1,2],[5,12],[2,4],[6,18],[1,1],[3,6],[2,3]];
export const tierName=color=>['normal','normal','blue','blue','red','gold','rainbow'][color];
export const gainText=value=>value>=0?'＋'+value:'−'+Math.abs(value);
export const stopFaces=index=>[faces[(index*2+1)%faces.length],faces[(index*2+6)%faces.length]];
export const stopText=slot=>slot?.capped?'上限':slot?gainText(slot.delta):'—';
const rainbowHit=({slot})=>slot.color===6&&slot.delta>0;

export function displayedSlot(slot,value,cap){
  if(!slot||slot.delta>0)return slot;
  const capped=slot.delta===0&&value>=cap;
  return capped||slot.color!==0?{...slot,color:0,capped}:slot;
}

export const slotProfiles={
  normal:{launch:65,lead:245,brake:110,gap:42,stagger:54,reveal:240,weight:1},
  full:{launch:90,lead:290,brake:150,gap:80,stagger:0,reveal:330,weight:1.15},
};
export const coachTiming={
  4:{hold:820},
  5:{lead:100,hold:1040,release:45,linger:520},
  6:{lead:105,hold:1110,release:55,linger:0},
};

export const allAbilitiesAwakened=slots=>slots.length===ABILITIES.length&&slots.every(({delta})=>delta>=10);

export function planSlot(slots,{flash=false,revivalAllowed=true,forceRevival=false,preview=false,random=Math.random}={}){
  const entries=slots.map((slot,i)=>({slot,i}));
  const strongest=Math.max(0,...slots.map(slot=>slot.color));
  const top=entries.findLast(({slot})=>slot.color===strongest&&slot.delta>0);
  const revive=!flash&&strongest===6&&top&&(forceRevival||(revivalAllowed&&random()<.33))?top.i:null;
  const announce=!flash&&top&&strongest>=5?top.i:null;
  const redCutin=!flash&&slots.filter(slot=>slot.color===4&&slot.delta>0).length>=3;
  // Lower colors finish first. Keep the top reel separate even when several reels hit.
  const goldHit=({slot})=>slot.color===5&&slot.delta>0;
  const order=[...entries.filter(entry=>!goldHit(entry)&&!rainbowHit(entry)),
    ...entries.filter(goldHit),...entries.filter(rainbowHit)];
  const signal=!flash&&revive===null&&strongest>=4&&top&&!preview&&random()<(strongest>=5?.42:.16);
  const stretch=announce!==null&&revive===null&&strongest>=5&&!preview&&random()<(strongest===6?.30:.16);
  return {strongest,announce,redCutin,revive,order,signal,stretch};
}

export function stopGroups(order,{mode='normal',flash=false}={}){
  if(mode==='full'||order.length!==6)return order.map(entry=>[entry]);
  const groups=[];
  for(const entry of order){
    const last=groups.at(-1);
    if(last?.length===1&&(flash||last[0].slot.color<4&&entry.slot.color<4))last.push(entry);
    else groups.push([entry]);
  }
  return groups;
}

function makeTile(color,label){
  const tile=document.createElement('span');
  tile.className='mechanical-tile t'+color;
  tile.textContent=label;
  return tile;
}

export function brakePosition(from,destination,velocity,duration,ratio){
  const t=Math.min(1,Math.max(0,ratio));
  const distance=destination-from;
  const speed=Math.min(distance*3,velocity*duration);
  return from+distance*(3*t*t-2*t*t*t)+speed*(t*t*t-2*t*t+t);
}

export function startDrums(reels){
  const started=performance.now();
  const tracks=reels.map((reel,index)=>{
    const window=reel.querySelector('.reel-window');
    const strip=document.createElement('div');
    strip.className='drum-strip';
    strip.setAttribute('aria-hidden','true');
    const values=faces.map(([color,value],j)=>{
      if(!reel.closest('.rush-active')||j%3!==0)return [color,value];
      const boosted=Math.max(color,j%2?4:3);
      return [boosted,SLOT[boosted][1]];
    });
    for(let j=0;j<faces.length*3;j++){
      const [color,value]=values[(j+index*2)%faces.length];
      strip.append(makeTile(color,gainText(value)));
    }
    window.replaceChildren(strip);
    reel.classList.add('rolling');
    return {reel,strip,row:(window.clientHeight||90)/3,position:index*.43,velocity:.002,
      cap:.042+index*.0023,brake:null,landed:false};
  });
  let frame=0,last=started;
  function tick(now){
    const elapsed=Math.min(40,now-last);
    const age=now-started;
    last=now;
    for(const track of tracks){
      if(track.landed)continue;
      if(track.brake){
        const b=track.brake;
        track.position=brakePosition(b.from,b.to,b.velocity,b.duration,(now-b.start)/b.duration);
      }else{
        track.velocity=track.cap*(.12+.88*Math.min(1,age/215));
        track.position=(track.position+track.velocity*elapsed)%faces.length;
      }
      track.strip.style.transform=`translate3d(0,${-track.position*track.row}px,0)`;
      if(age>=180&&!track.brake&&!track.blurred){
        track.blurred=true;track.reel.classList.add('drum-fast');
      }
    }
    if(tracks.some(track=>!track.landed))frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return {
    brake(i,slot,duration){
      const t=tracks[i],from=t.position;
      const to=Math.ceil(from+Math.max(1.8,t.velocity*duration*.46));
      const [[above,aboveGain],[below,belowGain]]=stopFaces(i);
      t.strip.children[to].replaceWith(makeTile(above,gainText(aboveGain)));
      t.strip.children[to+1].replaceWith(makeTile(slot.color,stopText(slot)));
      t.strip.children[to+2].replaceWith(makeTile(below,gainText(belowGain)));
      t.brake={from,to,velocity:t.velocity,duration,start:performance.now()};
      t.reel.classList.remove('drum-fast');
      t.reel.classList.add('drum-braking');
    },
    land(i){tracks[i].landed=true;},
    dispose(){cancelAnimationFrame(frame);},
  };
}

export function countAbility(reel,from,to,rank,duration){
  const number=reel.querySelector('.value b'),grade=reel.querySelector('.value i'),bar=reel.querySelector('.gauge span');
  let frame=0;
  const start=performance.now();
  function set(value){
    number.textContent=value;
    grade.dataset.grade=grade.textContent=rank(value);
    bar.style.width=Math.min(100,value/ABILITY_MAX*100)+'%';
  }
  function tick(now){
    const t=Math.min(1,(now-start)/duration);
    set(Math.round(from+(to-from)*(1-(1-t)**2)));
    if(t<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);set(to);};
}
