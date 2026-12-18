let context, master, effects, backing, noise, motor, rollers;
let ducked=false;
let settings={volume:.80,mute:false,music:1,sfx:1};
let loop=null, beat=0;
const shots=new Set();
const rhythm=new Set();
const pitch=note=>440*2**((note-69)/12);

export function configureAudio(next){
  settings=next;
  if(!master)return;
  const now=context.currentTime;
  master.gain.setTargetAtTime(next.mute?0:next.volume*1.62,now,.025);
  effects.gain.setTargetAtTime(2.05*(next.sfx??1),now,.03);
  backing.gain.setTargetAtTime((ducked?.09:.64)*(next.music??1),now,.035);
}
export function wakeAudio(){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Context||settings.mute)return;
  if(!context){
    context=new Context();
    master=context.createGain();effects=context.createGain();backing=context.createGain();
    const limiter=context.createDynamicsCompressor();
    effects.gain.value=2.05;backing.gain.value=.64;
    limiter.threshold.value=-7;limiter.knee.value=8;limiter.ratio.value=16;limiter.attack.value=.003;limiter.release.value=.095;
    const ceiling=context.createWaveShaper();
    ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
      const v=i/1024-1,a=Math.abs(v);
      return a<=.72?v:Math.sign(v)*(.72+.28*Math.tanh((a-.72)/.28));
    });
    effects.connect(limiter);backing.connect(limiter);limiter.connect(master).connect(ceiling).connect(context.destination);
    configureAudio(settings);
    noise=context.createBuffer(1,Math.floor(context.sampleRate*.4),context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const length=.24;
    rollers=context.createBuffer(1,Math.floor(context.sampleRate*length),context.sampleRate);
    const teeth=rollers.getChannelData(0);
    for(let i=0;i<teeth.length;i++){
      const t=i/context.sampleRate, age=t%.06, tooth=Math.floor(t/.06);
      teeth[i]=Math.exp(-age*270)*(.25*samples[i]+.22*Math.sin(2*Math.PI*(1080+tooth*115)*age));
    }
  }
  if(context.state==='suspended')context.resume().catch(()=>{});
}
function voice(source,time,length,level,bus,filter,sustain=0){
  const gain=context.createGain();
  gain.gain.setValueAtTime(.0001,time);
  gain.gain.exponentialRampToValueAtTime(level,time+.007);
  if(sustain)gain.gain.exponentialRampToValueAtTime(level*.74,time+length*sustain);
  gain.gain.exponentialRampToValueAtTime(.0001,time+length);
  if(filter)source.connect(filter).connect(gain);
  else source.connect(gain);
  gain.connect(bus);
  const active=bus===backing?rhythm:shots;
  active.add(source);
  source.onended=()=>{active.delete(source);source.disconnect();filter?.disconnect();gain.disconnect();};
  source.start(time);source.stop(time+length+.014);
}
function sweep(from,to,time,length,level,type='triangle',bus=effects){
  const source=context.createOscillator();
  source.type=type;
  source.frequency.setValueAtTime(from,time);
  source.frequency.exponentialRampToValueAtTime(to,time+length*.85);
  voice(source,time,length,level,bus);
}
function grit(time,length,level,center,bus=effects){
  const source=context.createBufferSource(),filter=context.createBiquadFilter();
  source.buffer=noise;filter.type='bandpass';filter.frequency.value=center;filter.Q.value=.8;
  voice(source,time,length,level,bus,filter);
}
function arpeggio(notes,time,spacing,level,type='triangle',bus=effects){
  notes.forEach((note,i)=>{
    const hz=pitch(note);
    sweep(hz,hz,time+i*spacing,.16,level,type,bus);
  });
}
function impact(t,level){
  sweep(115,43,t,.18,level,'sine');
  sweep(230,92,t,.083,level*.36,'triangle');
  grit(t,.065,level*.55,2200);
}
function jackpot(t,grand=false){
  sweep(182,58,t,.28,.57,'sine');
  sweep(470,96,t,.24,.36,'triangle');
  sweep(930,280,t,.21,.22,'sawtooth');
  grit(t,.26,.41,2550);
  fanfare(grand?[60,67,72,76,79,84,88,91]:[67,74,79,83,86,91],
    [48,60,67,72,76,84],t+.11,{bass:.44,spacing:grand?.069:.048});
  if(grand){
    const finish=t+.69;
    [48,60,67,72,79].forEach(n=>sweep(pitch(n),pitch(n),finish,.44,.14,'triangle'));
    impact(finish,.44);grit(finish,.23,.35,5100);
  }
}
function fanfare(notes,chord,t,{bass=.34,spacing=.047}={}){
  impact(t,bass);
  arpeggio(notes,t,spacing,.26,'square');
  arpeggio(notes.map(n=>n+12),t+.021,spacing,.16,'triangle');
  const end=t+spacing*(notes.length-1);
  chord.forEach(n=>sweep(pitch(n),pitch(n),end,.32,.12,'triangle'));
  sweep(52,40,end,.22,.27,'sine');
  grit(end,.14,.21,6800);
}
function chirp(t,start,end,length,level){
  sweep(start,end,t,length,level,'triangle');
  sweep(start*1.51,end*1.51,t+.013,length*.86,level*.44,'square');
  sweep(start*.5,end*.5,t,length,level*.32,'sine');
}
function reelClack(t,index,level){
  const base=290+Math.min(5,index)*112;
  impact(t,level);
  sweep(base*2.5,base,t,.115,level*.75,'square');
  grit(t,.078,level*.66,3600);
}
// Fast upward sweep with a sustained, wobbling high note.
function slotWhine(t,from,to,length,level){
  for(const [partial,mix,type] of [[1,1,'triangle'],[1.018,.44,'sine'],[1.25,.17,'sine']]){
    const oscillator=context.createOscillator(),frequency=oscillator.frequency;
    oscillator.type=type;
    frequency.setValueAtTime(from*partial,t);
    const rise=Math.min(.11,length*.42);
    frequency.exponentialRampToValueAtTime(to*partial,t+rise);
    for(let beat=0;rise+.024*(beat+1)<length;beat++){
      const bend=[.92,1.018,.97,1.035][beat%4];
      frequency.linearRampToValueAtTime(to*partial*bend,t+rise+.024*(beat+1));
    }
    voice(oscillator,t,length,level*mix,effects,null,.74);
  }
}
function prismStrike(t){
  reelClack(t,2,.61);
  slotWhine(t,1270,2180,.19,.34);
  slotWhine(t+.14,1480,2510,.20,.37);
  slotWhine(t+.295,1730,2920,1.02,.41);
  grit(t+.26,.18,.24,5100);
  arpeggio([79,86,91,96],t+.78,.075,.15);
  sweep(1175,1175,t+1.04,.43,.105,'sine');
}
export function sound(key,index=0){
  if(!context||settings.mute||settings.volume<=0||settings.sfx===0)return;
  const t=context.currentTime+.008;
  switch(key){
    case 'quote-red':
      reelClack(t,0,.40);chirp(t+.055,380,1110,.18,.29);break;
    case 'quote-gold':
    case 'quote-rainbow': {
      const rainbow=key==='quote-rainbow';
      sweep(91,218,t,.32,.34,'sawtooth');
      grit(t,.21,.20,2600);
      slotWhine(t+.04,rainbow?720:610,rainbow?2030:1730,rainbow?.69:.54,.36);
      break;
    }
    case 'signal':
      chirp(t,300+index*35,900+index*72,.135,.26);break;
    case 'prism-win':prismStrike(t);break;
    case 'full-awakening':
      impact(t,.67);sweep(162,42,t,.31,.50,'sine');
      slotWhine(t+.033,720,1740,.16,.34);
      slotWhine(t+.152,1050,2260,.19,.38);
      reelClack(t+.311,4,.55);grit(t+.313,.19,.28,5200);
      slotWhine(t+.323,1620,3130,.86,.40);
      fanfare([72,79,84,88,91,96],[48,60,67,72,76],t+.53,{bass:.42,spacing:.062});break;
    case 'lever':
      sweep(680,180,t,.077,.26,'triangle');grit(t,.054,.24,2400);break;
    case 'hoof':
      for(const offset of [0,.063,.153]){
        sweep(142,56,t+offset,.087,.32,'triangle');
        grit(t+offset,.047,.25,950);
      }
      break;
    case 'heart':
      for(const offset of [0,.11]){
        sweep(110,44,t+offset,.12,.44,'sine');
        grit(t+offset,.055,.11,390);
      }
      break;
    case 'blue-stop':
      reelClack(t,index,.22);arpeggio([65,72],t,.043,.16,'triangle');break;
    case 'count':
      arpeggio([74+index,78+index,81+index],t,.026,.095,'triangle');break;
    case 'settle':
      sweep(108,55,t,.105,.20,'sine');arpeggio([62,69],t,.042,.15,'triangle');break;
    case 'reel-red':
      reelClack(t,index,.62);sweep(195,49,t,.19,.42,'triangle');break;
    case 'reel-gold':
      reelClack(t,index,.60);sweep(172,53,t,.17,.38,'sine');
      slotWhine(t+.021,1120,2120,.18,.37);
      slotWhine(t+.157,1470,2620+index*32,.66,.39);
      sweep(1319,1319,t+.49,.37,.13,'triangle');break;
    case 'gold-stop':
      reelClack(t,index,.48);chirp(t+.025,670,1420,.21,.21);break;
    case 'reel-rainbow':
      reelClack(t,index,.52);slotWhine(t+.025,1520,2740+index*25,.49,.39);break;
    case 'revival':
      impact(t,.64);grit(t,.23,.38,2950);
      sweep(122,40,t,.44,.52,'sine');
      prismStrike(t+.23);break;
    case 'rush-entry':
      impact(t,.62);
      chirp(t+.027,410,1380,.32,.33);
      chirp(t+.265,610,1970,.34,.37);
      slotWhine(t+.525,990,2490,.57,.38);
      fanfare([67,74,79,83,86,91],[48,60,67,72,76],t+.92,{bass:.45,spacing:.059});break;
    case 'rush-keep':
      impact(t,.43);chirp(t+.032,625,1760,.24,.33);
      fanfare([72,79,84],[60,67,72,79],t+.23,{spacing:.057});break;
    case 'score-hit':
      reelClack(t,index,.45);chirp(t+.032,390+index*150,1000+index*340,.15,.22);break;
    case 'score-final':
      reelClack(t,index,.53);fanfare([62,69,74,79],[50,62,69,74],t+.062,{bass:.36,spacing:.054});break;
    case 'spin':
      impact(t,.34);
      sweep(230,790,t+.014,.27,.25,'sawtooth');
      for(let i=0;i<7;i++)grit(t+.075+i*.045,.043,.18,1250+i*380);
      break;
    case 'gate':
      impact(t,.40);sweep(175,1040,t+.035,.24,.28,'sawtooth');
      arpeggio([50,53,57],t+.10,.063,.28,'square');break;
    case 'grade':
      arpeggio([76,83],t,.039,.20,'triangle');break;
    case 'red':
      impact(t,.42);arpeggio([64,71,76],t,.038,.26,'sawtooth');break;
    case 'rumble':
      sweep(103,320,t,.31,.29,'sawtooth');grit(t,.33,.24,1500);
      for(let i=0;i<3;i++)sweep(152,64,t+i*.09,.095,.31,'triangle');
      break;
    case 'jackpot':jackpot(t);break;
    case 'star':
    case 'star-final': {
      const last=key==='star-final', note=60+Math.min(6,index)*3;
      impact(t,last?.52:.30);
      arpeggio(last?[note,note+7,note+12]:[note,note+7],t,.047,last?.31:.24,'triangle');
      grit(t,.085,last?.28:.13,4300);
      if(last)sweep(74,47,t,.22,.33,'sine');
      break;
    }
    case 'title':
      impact(t,.34);arpeggio([60,67,72,76,79],t,.077,.27,'triangle');break;
    case 'stop': {
      const hz=pitch(62+Math.min(6,index)*2);
      sweep(145,68,t,.078,.30,'sine');sweep(hz,hz*.85,t,.069,.24,'triangle');
      grit(t,.034,.19,3300);break;
    }
    case 'hit':impact(t,.26);arpeggio([67,74,79],t,.037,.23,'triangle');break;
    case 'reach':sweep(210,1450,t,.21,.27,'sawtooth');sweep(325,1910,t+.028,.17,.17,'triangle');break;
    case 'gold':fanfare([67,71,74,79],[67,71,74,79],t);break;
    case 'rain':fanfare([72,76,79,84,88,91],[60,72,76,79,84],t,{bass:.43});break;
    case 'awaken':
      sweep(85,1300,t,.22,.30,'sawtooth');grit(t,.18,.14,4000);
      fanfare([67,74,79,83,86,91],[55,67,71,74,79],t+.15,{bass:.40});break;
    case 'g1':chirp(t,530,2730,.37,.29);jackpot(t+.078,true);break;
    case 'win':fanfare([67,67,72,76,79],[60,67,72,76],t,{spacing:.063});break;
    case 'race':reelClack(t,0,.27);arpeggio([62,65,69],t+.045,.060,.24,'triangle');break;
    case 'minor':arpeggio([64,67],t,.049,.20);break;
    case 'end':arpeggio([79,76,72],t,.078,.21);break;
  }
}
function cutSources(active){
  for(const source of active)source.stop(context.currentTime+.007);
  active.clear();
}
export function duckMusic(active){
  ducked=active;
  if(backing)backing.gain.setTargetAtTime((active?.09:.64)*(settings.music??1),context.currentTime,.035);
}
export function motorSound(active,reach=false){
  if(!active){
    if(!motor)return;
    const {source,teeth,gain}=motor;motor=null;
    gain.gain.setTargetAtTime(.0001,context.currentTime,.025);
    source.stop(context.currentTime+.085);
    teeth.stop(context.currentTime+.085);
    return;
  }
  if(!context||settings.mute||settings.sfx===0)return;
  const start=context.currentTime;
  if(motor){
    motor.teeth.playbackRate.setTargetAtTime(reach?.55:1,start,.042);
    motor.filter.frequency.setTargetAtTime(reach?390:750,start,.06);
    return;
  }
  const source=context.createBufferSource(),teeth=context.createBufferSource();
  const filter=context.createBiquadFilter(),gain=context.createGain();
  source.buffer=noise;source.loop=true;
  teeth.buffer=rollers;teeth.loop=true;
  teeth.playbackRate.setValueAtTime(.75,start);
  teeth.playbackRate.linearRampToValueAtTime(1,start+.16);
  filter.type='bandpass';filter.Q.value=2;
  filter.frequency.setValueAtTime(215,start);
  filter.frequency.exponentialRampToValueAtTime(750,start+.25);
  gain.gain.setValueAtTime(.001,start);
  gain.gain.exponentialRampToValueAtTime(.13,start+.18);
  source.connect(filter).connect(gain).connect(effects);
  teeth.connect(gain);
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  teeth.onended=()=>teeth.disconnect();
  source.start();teeth.start();
  motor={source,teeth,filter,gain};
}
export function stopEffects(){
  motorSound(false);
  if(context)cutSources(shots);
}
export function rushMusic(active){
  if(!active){
    clearInterval(loop);loop=null;
    if(context)cutSources(rhythm);
    return;
  }
  if(loop||!context)return;
  const bass=[36,36,36,43,34,34,34,41,32,32,32,39,34,34,43,47];
  const lead=[72,76,79,76,70,74,77,74,68,72,75,72,70,74,79,83];
  beat=0;
  const tick=()=>{
    const i=beat++%bass.length;
    if(settings.mute||!settings.volume||settings.music===0||context.state!=='running')return;
    const t=context.currentTime+.014;
    sweep(pitch(bass[i]),pitch(bass[i])*.98,t,.105,.24,'triangle',backing);
    if(i%2===0)sweep(130,45,t,.11,.30,'sine',backing);
    else grit(t,.052,.15,6900,backing);
    arpeggio([lead[i]],t+.032,0,.10,'square',backing);
    if(i%4===2)grit(t,.09,.22,1800,backing);
  };
  tick();loop=setInterval(tick,122);
}
