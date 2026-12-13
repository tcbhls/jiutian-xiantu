// 十曲国风小合奏。每小节八格，数字表示五声音阶级数，点为休止；低音与鼓点独立编排。
// 城外沿用青云镇主题的疏奏变体，首领战转入战曲的急板变体。
const GONG = [0,2,4,7,9], YU = [0,3,5,7,10], ZHI = [0,2,5,7,9];
const SCORES = {
  town:{ n:"青云镇 · 春灯", bpm:78, key:261.63, scale:GONG, lead:"qin", bass:"03204310",
    notes:["2354.32.","123.21..","3457.54.","323.1.0.","245.4.32","1345.43.","312.1231","0...3..."] },
  battle:{ n:"破阵 · 逐影", bpm:132, key:196, scale:YU, lead:"pipa", bass:"00310240",
    notes:["3.353.21","30355432","1.135.34","3.215.43","555.7875","43.42353","12132543","31.20.0."] },
  sect:{ n:"青云山 · 钟磬凌霄", bpm:58, key:293.66, scale:ZHI, lead:"xiao", bass:"03042130",
    notes:["5...7.6.","5.3.2...","3...5.32","1...0...","2.3.5..6","7...85..","3.21.2..","0......."] },
  sea:{ n:"东海蓬莱 · 听潮", bpm:72, key:220, scale:ZHI, lead:"glass", bass:"03214320",
    notes:["0.2.35..","4...3.2.","13.4.53.","2...1...","3.45.7.8","7.54..23","2..1.32.","0...5..."] },
  tianji:{ n:"天机城 · 斗转星移", bpm:86, key:329.63, scale:GONG, lead:"bell", bass:"03214020",
    notes:["0..5.7..","1.6...8.","2..7.9..","3.8.75..","7.5.3..2","6..2.51.","3.6.1.3.","0..5...."] },
  tiangong:{ n:"天工城 · 炉心千锤", bpm:118, key:164.81, scale:ZHI, lead:"forge", bass:"00030310",
    notes:["0.0.31.0","2.31.03.","0.35.51.","3.2.10..","5.53.21.","3.55.73.","23.12.31","0.3.0..."] },
  huangsha:{ n:"黄沙城 · 塞雁", bpm:96, key:220, scale:YU, lead:"pipa", bass:"04310340",
    notes:["5..43.1.","2.13.20.","001.35.4","31..0...","3.54.7.5","4.323.1.","2354.31.","0...0..."] },
  moyuan:{ n:"血煞魔渊 · 无明", bpm:68, key:146.83, scale:[0,1,5,7,10], lead:"chant", bass:"01044310",
    notes:["0...1...","0.....4.","3.1.0...","4.......","5..6..5.","4...31..","1..3..1.","0......."] },
  abode:{ n:"云顶洞府 · 夜茶", bpm:63, key:246.94, scale:GONG, lead:"qin", bass:"02304130",
    notes:["2.3.5...","4.3.2...","1..2321.","0...3...","5..7.5..","4.32..1.","23.12...","0......."] },
  tribulation:{ n:"天劫 · 九霄雷动", bpm:154, key:185, scale:[0,2,3,7,10], lead:"forge", bass:"01021340",
    notes:["0.030.13","1.141.21","2.252.32","3.353.45","56567687","76565654","34343212","1.0.0..."] }
};
const isScore = id => Object.prototype.hasOwnProperty.call(SCORES,id);
export function musicCue(map,mood="town",breaking=false) {
  if (breaking) return "tribulation";
  if (mood==="boss" || mood==="battle") return mood;
  if (map==="sea" || map==="penglai") return "sea";
  if (map==="abyss") return "moyuan";
  if (map!=="town" && isScore(map)) return map;
  return isScore(mood) || mood==="wild" ? mood : "town";
}

// 同时接受装备编号与动作编号。枪走体修道统、双刃走刀修道统，不能直接按流派分音色。
function weapon(style) {
  if (/spear|shoumen/.test(style)) return "spear";
  if (/blade|fensha|xuelian|dual/.test(style)) return "dual";
  if (/saber|duanyue/.test(style)) return "saber";
  if (/rod|ruyi/.test(style)) return "rod";
  if (/staff|whisk|mage|longhun|leizhu|fuchen/.test(style)) return "staff";
  if (/fist|wrap|body|jingang|gauntlet|zhenhai/.test(style)) return "fist";
  return "sword";
}

// 以音频时钟排拍。仅当前曲与淡出的上一曲各持有一条总线，每个一次性音源自管释放。
export function createSoundscape(ctx,bgmBus,sfxBus,noiseBuf) {
  let current=null, fading=null, ticker=null, paused=false, disposed=false;
  let cue="town", bgm=false, sfx=false, lastSwing="", lastHit="";
  let pageAway=false, hidden=!!document.hidden;
  const muted=()=>paused || disposed || pageAway || hidden || ctx.state==="closed";
  const effects={ out:sfxBus, sounds:new Set() };
  const silence=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.105),ctx.sampleRate);
  const release = (layer,voice,stop=false) => {
    if (!layer.sounds.delete(voice)) return;
    const { source,env,filter }=voice;
    source.onended=null;
    if (stop) source.stop();
    source.disconnect(); env.disconnect(); filter?.disconnect();
  };
  function clear(layer) {
    if (!layer) return;
    for (const v of layer.sounds) release(layer,v,true);
    if (layer!==effects) layer.out.disconnect();
  }
  // 统一包络。滑音和滤波扫频都用绝对时刻；多目标暴击只占有限复音。
  function note(layer,t,freq,dur,vol,type="sine",slide=1,attack=.007) {
    if (layer.sounds.size >= (layer===effects ? 28 : 56)) return;
    const noise=type==="lowpass" || type==="bandpass" || type==="highpass";
    const source=noise ? ctx.createBufferSource() : ctx.createOscillator();
    const env=ctx.createGain(), filter=noise ? ctx.createBiquadFilter() : null;
    if (noise) {
      source.buffer=noiseBuf; source.loop=true; filter.type=type; filter.Q.value=.8;
      source.connect(filter); filter.connect(env);
    } else {
      source.type=type; source.connect(env);
    }
    const pitch=(filter || source).frequency;
    pitch.setValueAtTime(freq,t);
    if (slide!==1) pitch.exponentialRampToValueAtTime(Math.max(21,freq*slide),t+dur);
    env.gain.setValueAtTime(.0001,t);
    env.gain.linearRampToValueAtTime(vol,t+Math.min(attack,dur*.45));
    env.gain.exponentialRampToValueAtTime(.0001,t+dur);
    env.connect(layer.out);
    const v={source,env,filter};
    layer.sounds.add(v);
    source.onended=()=>release(layer,v);
    source.start(t); source.stop(t+dur+.01);
  }
  function strike(layer,t,f,v,dur,kind) {
    const play=(mul,len,g,shape,bend,attack)=>note(layer,t,f*mul,dur*len,v*g,shape,bend,attack);
    switch (kind) {
      case "qin":
        play(1,1,1,"triangle",.995); play(2.006,.55,.36); play(3.01,.25,.22); break;
      case "pipa":
        play(1,.7,1,"triangle",1.018,.003); play(2,.34,.32); play(5,.12,.12,"bandpass",.44); break;
      case "xiao":
        play(1,1,1,"sine",1.012,.13); play(2,.86,.23,"sine",1.006,.15);
        play(3.1,.7,.075,"bandpass",1,.12); break;
      case "glass":
        play(1,1,.82,"sine",.998,.035); play(2.01,.8,.39); play(3,.52,.15); break;
      case "bell":
        play(1,1,.87); play(2.71,.66,.27); play(4.09,.36,.16); break;
      case "forge":
        play(.5,1,.93,"triangle",.97); play(1.04,.48,.48); play(3.36,.28,.26); break;
      case "chant":
        play(.5,1,.82,"triangle",.986,.31); play(.506,1,.82,"sine",.992,.3);
        play(1.51,.85,.28,"sine",.964,.17); break;
    }
  }

  function beat(l) {
    const {song:s,next:t,step:h,index:i,id}=l;
    const bar=Math.floor(i/8)%8, k=i%8, second=Math.floor(i/64)%2;
    const hz=n=>s.key*Math.pow(2,(s.scale[n%5]+12*Math.floor(n/5))/12);
    const bass=hz(+s.bass[bar])/2, n=s.notes[bar][k];
    const pulse=(f,d,v,type,slide,attack)=>note(l,t,f,d,v,type,slide,attack);
    const drum=(f=112,v=.28)=>{pulse(f,.34,v,"sine",.34); pulse(360,.14,v*.84,"lowpass",.42);};
    const pluck=(f,v=.1)=>strike(l,t,f,v,h*3.6,"qin");
    if (n!=="." && !(l.mood==="wild" && k%2===1)) {
      const f=hz(+n), accent=(k%4===0 ? 1 : .8)*(l.mood==="wild" ? .65 : 1);
      const len=id==="moyuan" ? 6 : id==="sect" || id==="sea" ? 4.5 : id==="battle" ? 2.3 : 3.2;
      strike(l,t,f,.165*accent,h*len,s.lead);
      // 羽调琵琶在长音尾做短轮，第二遍变换轮指位置。
      if (id==="huangsha" && (k+second)%4===0) {
        for (let a=1;a<=3;a++) strike(l,t+a*h*.23,f,.075,h*.84,"pipa");
      }
      if (id==="tianji" && k%2===0) strike(l,t+h*1.5,f*1.5,.055,h*3.7,"glass");
    }
    if (!k) {
      pulse(bass,h*9,.12,"sine",1,h*.55);
      pulse(bass*1.5,h*8,.052,"sine",1,h*1.1);
    }
    switch (id) {
      case "town":
        if (k===0 || k===4) pluck(bass*(k ? 1.5 : 1));
        if (second && k===2) strike(l,t,bass*2,.075,h*5,"xiao");
        if (l.mood!=="wild" && k===6) pulse(970,.14,.048,"bandpass",.52);
        break;
      case "battle":
        if (!(k%4)) drum(114,.33);
        else if (k%2===0) pulse(3800,.14,.14,"highpass",.38);
        pulse(bass*(k%2 ? 1 : .5),h*1.5,.135,"triangle",.98);
        if (l.mood==="boss" && k%4===3) { drum(86,.28); strike(l,t,bass,.11,h*3,"forge"); }
        break;
      case "sect":
        if (!k && bar%2===0) strike(l,t,bass,.19,h*12,"bell");
        if (k===4) pluck(bass*1.5,.08);
        break;
      case "sea":
        if (!k) pulse(900,h*8,.067,"lowpass",2.6,h*3);
        if (k%2===0) pluck(bass*[1,1.5,2,1.5][k/2],.063);
        break;
      case "tianji":
        if (k%2===1) strike(l,t,bass*[1,2,3,1.5][(k-1)/2],.058,h*2.7,"glass");
        break;
      case "tiangong":
        if (k%4===0 || k===5) drum(103,k===5 ? .16 : .34);
        if (k===2 || k===6) {
          pulse(1380,.23,.14,"bandpass",.31);
          strike(l,t,bass*2,.145,h*2.5,"bell");
        }
        break;
      case "huangsha":
        if (k===0 || k===5) drum(144,.21);
        if (k===3 || k===7) pulse(2400,.105,.065,"highpass",.42);
        if (k===2) strike(l,t,bass,.1,h*5,"xiao");
        break;
      case "moyuan":
        if (!k) { pulse(260,h*8,.13,"lowpass",.46,h*2); pulse(bass*.51,h*8,.13,"sine",.96,.55); }
        if (k===0 || k===1) drum(74,k ? .11 : .21);
        if (k===5 && bar%2) strike(l,t,bass*3,.068,h*6,"bell");
        break;
      case "abode":
        if (k%2===0) pluck(bass*[1,1.5,2.5,2][k/2],.071);
        if (bar%2 && k===2) strike(l,t,bass*2,.06,h*5,"xiao");
        break;
      case "tribulation":
        if (k%2===0 || bar>=6) drum(114+bar*4,k%2 ? .14 : .27);
        if (k%2) pulse(3440,.11,.106,"highpass",.52);
        if (k===6 && bar%2) { pulse(760,h*5,.29,"lowpass",.15); pulse(86,h*5,.24,"triangle",.43); }
    }
    l.index=(i+1)%128; l.next+=h;
  }
  // 无声短缓冲的结束事件推进排谱；不创建 JS 定时器，音频上下文挂起时不在后台空转。
  function pump() {
    if (!current || muted() || !bgm) return;
    const now=ctx.currentTime;
    if (fading && now>=fading.until) { clear(fading); fading=null; }
    if (current.next<now) current.next=now+.012;
    while (current.next<now+.31) beat(current);
    if (ticker) return;
    const clock=ctx.createBufferSource();
    ticker=clock; clock.buffer=silence; clock.connect(bgmBus);
    clock.onended=()=>{
      clock.disconnect();
      if (ticker!==clock) return;
      ticker=null;
      pump();
    };
    clock.start();
  }
  function stop() {
    if (ticker) {
      ticker.onended=null; ticker.stop(); ticker.disconnect(); ticker=null;
    }
    clear(current); clear(fading); current=fading=null;
  }
  function mix() {
    if (muted() || !sfx) clear(effects);
    if (muted() || !bgm) { stop(); return; }
    if (current?.mood===cue) return;
    const now=ctx.currentTime, fade=cue==="battle" || cue==="boss" || cue==="tribulation" ? .36 : .82;
    if (fading) { clear(fading); fading=null; }
    if (current) {
      fading=current; fading.until=now+fade;
      const g=fading.out.gain;
      const gain=g.value;
      g.cancelScheduledValues(now); g.setValueAtTime(gain,now); g.linearRampToValueAtTime(0,now+fade);
    }
    const id=cue==="wild" ? "town" : cue==="boss" ? "battle" : cue;
    const song=SCORES[id], out=ctx.createGain();
    const bpm=cue==="wild" ? 64 : cue==="boss" ? 152 : song.bpm;
    current={id,mood:cue,song,out,sounds:new Set(),next:now+.012,step:30/bpm,index:0};
    out.gain.setValueAtTime(0,now);
    out.gain.linearRampToValueAtTime(1,now+fade);
    out.connect(bgmBus); pump();
  }
  function set(mood,playMusic=true,playEffects=true) {
    const next=musicCue(null,mood);
    if (next===cue && bgm===!!playMusic && sfx===!!playEffects) return;
    cue=next; bgm=!!playMusic; sfx=!!playEffects;
    mix();
  }

  // 前摇与命中分开：剑取高次泛音，刀取低风，枪有金铁尖峰，双刃前后两道风切。
  // 杖以四度铃声回应，拳肘重在干脆的短包络，棒在命中后留低频闷响。
  function weaponSound(style,impact,crit,index) {
    const family=weapon(style);
    if (!sfx || muted()) return;
    if (impact) lastHit=family; else lastSwing=family;
    const now=ctx.currentTime+.002, variation=1+.034*(Math.max(0,Math.floor(index)||0)%5);
    const play=(freq,len,vol,shape="sine",slide=1,delay=0)=>
      note(effects,now+delay,freq*variation,len,vol*(crit ? 1.18 : 1),shape,slide,.003);
    switch (family) {
      case "sword":
        play(impact ? 3460 : 1380,.15,.27,"bandpass",impact ? .44 : 2.3);
        play(impact ? 1260 : 775,impact ? .32 : .16,.115,"sine",impact ? .99 : 1.47);
        if (impact) play(2570,.22,.06);
        break;
      case "saber":
        play(impact ? 860 : 390,.25,.48,"lowpass",impact ? .25 : 2.6);
        play(impact ? 181 : 115,.22,impact ? .26 : .14,"triangle",impact ? .29 : .59);
        if (impact) play(540,.18,.12,"triangle",.78);
        break;
      case "spear":
        play(impact ? 3600 : 680,impact ? .1 : .155,.32,"bandpass",impact ? .19 : 5.4);
        play(impact ? 1840 : 440,.17,.113,"triangle",impact ? 1.03 : 2.3);
        if (impact) { play(2785,.14,.086); play(249,.1,.2,"triangle",.54,.018); }
        break;
      case "dual":
        for (let i=0;i<2;i++) {
          play(i ? 2200 : 1320,.088,.248,"bandpass",impact ? .43 : 2.1,i*.073);
          play(i ? 1110 : 860,.087,.085,"triangle",impact ? .75 : 1.33,i*.073);
        }
        break;
      case "staff":
        play(1410,.23,.163,"bandpass",impact ? .5 : 1.8);
        play(impact ? 659 : 493,.45,.136);
        play(impact ? 1318 : 659,.4,.091,"sine",1.005,.047);
        if (impact) play(2650,.27,.035,"sine",.99,.07);
        break;
      case "fist":
        play(impact ? 600 : 420,impact ? .102 : .081,.45,"lowpass",impact ? .58 : 3.9);
        play(impact ? 149 : 98,.115,.27,"sine",impact ? .34 : .52);
        if (impact) play(1180,.042,.228,"bandpass",.44);
        break;
      case "rod":
        play(impact ? 260 : 460,.37,.51,"lowpass",impact ? .3 : 2.1);
        play(impact ? 102 : 81,.34,.29,"sine",impact ? .34 : .61);
        if (impact) { play(148,.39,.17,"triangle",.29,.031); play(677,.22,.088,"sine",.86); }
    }
    if (crit) play(442,.16,.113,"triangle",1.97,.021);
  }
  function pause(on=true) { paused=!!on; mix(); }
  function visibility() { hidden=!!document.hidden; mix(); }
  function leave() { pageAway=true; mix(); }
  function enter() { pageAway=false; visibility(); }
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",leave);
  window.addEventListener("pageshow",enter);
  function dispose() {
    disposed=true; mix();
    document.removeEventListener("visibilitychange",visibility);
    window.removeEventListener("pagehide",leave);
    window.removeEventListener("pageshow",enter);
  }
  function stats() {
    return {cue, track:current?.id || null, title:current?.song.n || "", total:Object.keys(SCORES).length,
      voices:(current?.sounds.size||0)+(fading?.sounds.size||0), channels:Number(!!current)+Number(!!fading),
      clock:Number(!!ticker), steps:current?.index||0, sfxVoices:effects.sounds.size,
      lastHit,lastSwing,paused:muted(),bgm,sfx};
  }
  return {set,pause,dispose,stats,
    swing:(i=0,style="sword")=>weaponSound(style,false,false,i),
    hit:(crit=false,style="sword")=>weaponSound(style,true,!!crit,0)};
}
