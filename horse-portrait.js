import {hash,stream} from './random.js';

const coats={
  鹿毛:['#ac673c','#613725','#301e20'],栗毛:['#c67a49','#8e492f','#793727'],
  黒鹿毛:['#664234','#392627','#21181d'],青鹿毛:['#464552','#282632','#171922'],
  芦毛:['#bdc0c8','#7d7d8d','#585565'],白毛:['#fff2dd','#d3c4b6','#f9dfc9'],
};
export const HORSE_COATS=Object.keys(coats);
const marks=['白斑なし','星','流星','大流星'];
const manes=['ふんわり','短いたてがみ','前髪ぱっつん'];
const ribbons={pink:{name:'桃色のリボン',fill:'#ff90b3',shine:'#ffc4d7',edge:'#87445e'},
  blue:{name:'水色のリボン',fill:'#83cbef',shine:'#cff0ff',edge:'#366385'},
  mint:{name:'ミント色のリボン',fill:'#83dbb7',shine:'#ceffe9',edge:'#3c745c'},
  gold:{name:'金色のリボン',fill:'#f4c66f',shine:'#ffecad',edge:'#8a5f35'}};
const ribbonColors=Object.keys(ribbons);

export function horseLook(seed,naturalRibbons=false){
  const rng=stream({rng:hash('horse-appearance:'+seed)});
  const look={mark:rng.weight([39,31,24,6]),mane:rng.int(0,2),socks:rng.int(0,3),ears:rng.int(0,2),dapple:rng()<.46};
  if(naturalRibbons){
    const ribbonRng=stream({rng:hash('horse-ribbon:'+seed)});
    if(ribbonRng.int(1,20)===1)look.ribbon=ribbonRng.pick(ribbonColors);
  }
  return look;
}

export function horseCoat(seed,base,mother,rareWhite=false){
  if(rareWhite){
    const whiteRng=stream({rng:hash('horse-white-coat:'+seed)});
    if(whiteRng.int(1,10000)===1)return '白毛';
    if(base==='白毛')base='芦毛';
    if(mother==='白毛')return base;
  }
  const inheritance=stream({rng:hash('coat-inheritance:'+seed)});
  return HORSE_COATS.includes(mother)&&inheritance()<.36?mother:base;
}

export function appearanceLabel(horse){
  const look=horse.look??horseLook(horse.seed);
  const markings=look.socks===3?'白脚4本':look.socks?'白脚'+look.socks+'本':'';
  return [horse.colour,marks[look.mark],manes[look.mane],markings,ribbons[look.ribbon]?.name].filter(Boolean).join('・');
}

export function drawHorse(ctx,horse,x,y,size){
  if(!ctx||!horse)return;
  const look=horse.look??horseLook(horse.seed);
  const [coat,shade,mane]=coats[horse.colour]??coats.鹿毛;
  const ink='#34252a',white='#fff2dd';
  const ribbon=ribbons[look.ribbon];
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/160,size/160);
  ctx.lineWidth=3.1;
  ctx.lineJoin='round';
  ctx.lineCap='round';
  const shape=(fill,segments,edge=ink)=>{
    ctx.beginPath();
    ctx.moveTo(...segments[0]);
    for(const segment of segments.slice(1)){
      if(segment.length===6)ctx.bezierCurveTo(...segment);
      else if(segment.length===4)ctx.quadraticCurveTo(...segment);
      else ctx.lineTo(...segment);
    }
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.stroke();}
  };
  const oval=(cx,cy,rx,ry,fill,edge=null)=>{
    ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.stroke();}
  };
  oval(80,144,55,8,'#16171b55');
  shape(mane,[[36,94],[14,88,8,115,14,130],[26,132,28,115,45,108]]);
  for(const [i,lx] of [44,60,91,107].entries()){
    const fill=i===0||i===2?shade:coat;
    shape(fill,[[lx-7,111],[lx+7,111],[lx+5,141],[lx-7,141]]);
    if(look.socks===3||(look.socks===2&&i>=2)||(look.socks===1&&i===3)){
      shape(white,[[lx-6,128],[lx+6,126],[lx+5,138],[lx-6,138]],null);
    }
    shape(mane,[[lx-7,137],[lx+5,137],[lx+6,144],[lx-8,144]]);
  }
  oval(72,102,44,27,coat,ink);
  oval(54,100,16,11,shade);
  if(horse.colour==='芦毛'&&look.dapple)
    for(const [cx,cy,r] of [[45,97,3],[57,107,4],[70,97,4],[79,111,3],[43,109,2]])oval(cx,cy,r,r,'#e5e3ea');
  shape(mane,[[84,66],[66,85,63,105,81,115],[99,107,93,76,114,60]]);
  const tip=25-look.ears*6;
  for(const [ex,offset] of [[96,1],[118,6]]){
    shape(coat,[[ex-9,51],[ex-12,tip+11,ex+4,tip-6+offset,ex+8,tip+offset],[ex+17,tip+13,ex+12,43,ex+9,53]]);
    shape('#e2a197',[[ex-4,45],[ex-2,tip+12,ex+6,tip+6+offset],[ex+8,34,ex+4,45,ex-4,45]],null);
  }
  shape(coat,[[88,46],[105,36,130,44,133,69],[133,83,151,87,149,102],[148,123,115,123,101,108],[83,94,75,65,88,46]]);
  oval(130,103,18,12,shade);
  oval(137,101,3,2,ink);
  if(look.mark===1)shape(white,[[117,60],[124,65],[117,71],[112,65]],null);
  if(look.mark>=2){
    const spread=look.mark===3?7:3;
    shape(white,[[119-spread,56],[124+spread,58],[125+spread,77,123+spread,85,132+spread,97],[126-spread,101],[121-spread,84,119-spread,71,119-spread,56]],null);
  }
  const fringe=look.mane===0?[[85,54],[89,35,117,36,132,53],[122,52,122,66,112,65],[117,57,104,60,99,65],[96,57]]:
    look.mane===1?[[85,52],[94,38,113,37,128,48],[120,55,101,51,97,57]]:[[86,55],[92,37,117,35,130,49],[126,63],[102,64],[102,58]];
  shape(mane,fringe);
  if(ribbon){
    shape(ribbon.fill,[[88,52],[77,43,71,44,73,55],[72,66,80,61,88,57],[96,64,104,62,103,54],[104,44,96,43,88,52]],ribbon.edge);
    shape(ribbon.shine,[[90,55],[97,60],[97,68],[91,65],[88,69],[85,58]],ribbon.edge);
    oval(88,54,4.5,5.5,ribbon.shine,ribbon.edge);
  }
  oval(104,78,10,13,'#fff4db',ink);
  oval(108,80,5,8,ink);
  oval(110,76,2.3,2.6,'#fff');
  oval(99,95,7,3,ribbon?'#f4a3b1':'#eeb38b');
  if(ribbon)oval(106,84,1.5,1.6,'#fff');
  ctx.restore();
}

export function paintHorse(canvas,horse){
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawHorse(ctx,horse,0,0,canvas.width);
  canvas.setAttribute('aria-label',appearanceLabel(horse));
}
