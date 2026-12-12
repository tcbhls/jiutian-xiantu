/* ==== js/systems/dungeon.js ==== */
/* 《九天仙途》2.0 秘境副本系统：5 种秘境模板（含上古剑仙遗府与冬季限定太古寒渊）、树状多分支迷宫与残魂交互 */
const DGN_TEMPLATES={
  normal:{id:"normal",name:"幽谷药窟",desc:"灵气聚而不散的天然灵窟，遍生灵草与妖兽，适合稳步搜刮资源。",len:5,
    pool:["combat","treasure","trap","treasure","combat"],bossName:"秘境守窟妖王"},
  ruin:{id:"ruin",name:"太古残阵",desc:"上古宗门遗留的破败阵府，机关重重，需以阵道或悟性破解阵门。",len:6,
    pool:["puzzle","trap","combat","treasure","secret","puzzle"],bossName:"古阵镇府傀儡"},
  legacy:{id:"legacy",name:"传承试炼殿",desc:"考验道心与流派造诣的秘殿，凶险极高，通关可获高品法宝或流派悟性。",len:5,
    pool:["combat","puzzle","trial","treasure","secret"],bossName:"试炼殿守殿战魂"},
  sword_tomb:{id:"sword_tomb",name:"上古剑仙遗府",desc:"太古剑修坐化之地，可择正面破阵或潜行侧门分路深入，更有机缘面见剑仙残魂。",len:5,
    pool:["combat","treasure","remnant","secret","puzzle"],bossName:"护府剑灵圣尊"},
  ice_abyss:{id:"ice_abyss",name:"太古玄冰秘境",desc:"仅于凛冬或寒雪天气显化的冰系绝境，盛产水冰奇珍与太古玄晶。",len:5,winterOnly:1,
    pool:["combat","treasure","remnant","trap","secret"],bossName:"玄冰古龙魂"}
};

/* 检查该地点今年是否已通关秘境（防无限刷取高价值奖励） */
function dgnCooldown(){
  G.dgnDone=G.dgnDone||{};
  return G.dgnDone[G.loc]===YR();
}

const ROOM_NAMES={combat:"妖兽伏击",treasure:"尘封宝匣",trap:"禁制陷阱",puzzle:"残阵机关",trial:"道心试炼",secret:"隐秘侧室",remnant:"上古残魂"};

/* 动态生成带分支选项的非线性副本迷宫 */
function dgnStart(tplId){
  if(dgnCooldown())return L(`今年在【${G.loc}】的秘境灵气已耗尽，来年再探。`,"mu"),ui();
  let tpl=DGN_TEMPLATES[tplId]||DGN_TEMPLATES.normal;
  let lv=Math.max(LC().lv+1,G.lv);
  let rooms=[{idx:0,type:"entry",name:tplId==="sword_tomb"?"剑冢光门":"秘境光门",done:1,
    branches:[
      {label:"正面强破阵门（高收益）",type:tplId==="sword_tomb"?"combat":pick(tpl.pool),name:tplId==="sword_tomb"?"剑灵长廊":null,bon:1.2},
      {label:"寻觅隐秘侧门潜入（巧探密室）",type:tplId==="sword_tomb"?"secret":"treasure",name:tplId==="sword_tomb"?"藏剑偏殿":null,bon:1.05}
    ]}];
  let midCount=tpl.len-2;
  for(let i=1;i<=midCount;i++){
    let ty=i===midCount&&tpl.pool.includes("remnant")?"remnant":pick(tpl.pool);
    let rName=(tplId==="sword_tomb"&&ty==="remnant")?"剑仙残魂":ROOM_NAMES[ty];
    rooms.push({idx:i,type:ty,name:rName,done:0,branches:null});
  }
  for(let i=1;i<midCount;i++){
    let nxt=rooms[i+1];
    if(nxt.type==="remnant"){
      rooms[i].branches=[
        {label:`正殿直行·会见${nxt.name}`,type:"remnant",name:nxt.name,bon:1.1},
        {label:`密廊潜至·${nxt.name}玉台`,type:"remnant",name:nxt.name,bon:1.2}
      ];
    }else{
      let altTy=pick(tpl.pool.filter(x=>x!==nxt.type&&x!=="remnant"))||"treasure";
      rooms[i].branches=[
        {label:`左路·${nxt.name}（直接探查）`,type:nxt.type,name:nxt.name,bon:1.1},
        {label:`右路·${ROOM_NAMES[altTy]}（绕行奇路）`,type:altTy,name:ROOM_NAMES[altTy],bon:1.1}
      ];
    }
  }
  rooms.push({idx:tpl.len-1,type:"boss",name:tpl.bossName,done:0});
  G.dgn={tpl:tpl.id,name:tpl.name,loc:G.loc,lv,pos:0,rooms,loot:0,pathRoute:[]};
  L(`【秘境开启】你踏入${G.loc}的「${tpl.name}」（共${tpl.len}重非线性迷宫）！`,"g");
  tab=16;ui();
}

function dgnStep(idx,branchChoice){
  let d=G.dgn;if(!d)return;
  if(idx!==d.pos+1&&idx!==d.pos)return;
  if(branchChoice&&d.rooms[idx]&&!d.rooms[idx].done){
    d.rooms[idx].type=branchChoice.type;
    d.rooms[idx].name=branchChoice.name||ROOM_NAMES[branchChoice.type]||d.rooms[idx].name;
    d.rooms[idx].bon=branchChoice.bon||1;
    d.pathRoute=d.pathRoute||[];
    d.pathRoute.push(d.rooms[idx].name);
  }
  d.pos=idx;
  let rm=d.rooms[idx];
  if(rm.done)return ui();
  let t=Math.min(8,tr(d.lv));
  let ap=typeof activePetObj==="function"?activePetObj():null;
  let petActive=ap&&(ap.life||0)>0;

  if(rm.type=="combat"){
    fight(`秘境守卫·${pick(["剑灵","石傀","幽魂","妖兽","阵灵"])}`,d.lv,"n",1.05,0,0,`dgn:${idx}`,ch(.25)?{el:elAf()}:0);
    return;
  }
  if(rm.type=="boss"){
    fight(rm.name,d.lv+2,"n",1.15,1,0,`dgn:${idx}`);
    return;
  }
  if(rm.type=="remnant"){
    cur={t:`<b>【${rm.name}】</b>虚幻的大能残魂悬于玉台之上，凝视着你的气运：“后来者，你想从吾处求些什么？”`,c:[
      ["接受残魂剑意与道心考验",()=>{
        rm.done=1;
        if(ch(.5+G.s.悟性/60+G.s.道心/80)){
          let expG=Math.floor(NEED()*.22);gx(expG);G.s.悟性++;G.ancientLore=1;
          L(`【残魂考验通过】剑仙残魂欣慰颔首，灌顶传你一丝太古大道真意！悟性+1、修为+${fm(expG)}！`,"g");
        }else{
          hurt(.16);L("【残魂考验】剑意凛冽震伤了你的经脉，但你也看清了些许攻伐破绽。","r");
        }
      }],
      ["以礼论道谈判，求取遗珍",()=>{
        rm.done=1;G.ancientLore=1;
        let g=Math.floor((70+d.lv*22)*BAL.gb**t);
        G.g+=g;add("d:破境:"+t,1);
        L(`【残魂赠宝】你与残魂论道片刻颇为投契，获赠 ${NUM[t]}阶破境丹×1、太古道意与灵石 ${fm(g)}！`,"g");
      }],
      ["强行出手夺取核心传承！",()=>{
        G.rp.魔道+=5;G.ancientLore=1;
        fight(`${rm.name}（狂怒化身）`,d.lv+1,"n",1.12,1,0,`dgn:${idx}`);
      }]
    ]};
    return ui();
  }
  if(rm.type=="treasure"){
    rm.done=1;d.loot++;
    let g=Math.floor((45+d.lv*18)*BAL.gb**t*(rm.bon||1)*(petActive?1.25:1));
    add("h:"+t,petActive?3:2);add("o:"+t,2);G.g+=g;
    L(`【秘境宝箱】开启${rm.name}，得灵石 ${fm(g)}、${HB[t]}×${petActive?3:2}、${OR[t]}×2`+(petActive?`（灵兽「${ap.n}」嗅探秘藏增产！）`:"")+"！","g");
    return ui();
  }
  if(rm.type=="trap"){
    rm.done=1;
    if(ch(.4+ZD()*.05+SL(G.sn)*.03)){
      L("【秘境机关】你敏锐察觉阵纹杀机，侧身避过暗箭与毒雾！","g");
    }else{
      hurt(.22);L("【秘境机关】误触上古禁制，气血受创！","r");
    }
    return ui();
  }
  if(rm.type=="puzzle"){
    cur={t:`<b>【${rm.name}】</b>前方石壁浮现三道古阵符文（阵道Lv${ZD()}，悟性${G.s.悟性}）。`,c:[
      ["以阵道破解（阵道≥2 稳妥通过）",()=>{rm.done=1;if(ZD()>=2||ch(.45)){G.zd+=5;add("q:"+t,2);L("阵纹应声而解，得阵旗×2与阵道经验！","g")}else{hurt(.18);L("强破阵门受反噬，好在门已开启。","r")}}],
      ["以悟性硬解",()=>{rm.done=1;if(ch(.35+G.s.悟性/60)){gx(NEED()*.12);L("灵光一闪破开机关，修为精进！","g")}else{hurt(.2);L("推演失误，被阵光震伤。","r")}}]
    ]};
    return ui();
  }
  if(rm.type=="trial"){
    cur={t:`<b>【道心试炼】</b>殿中幻象再生，考验你作为【${G.path}】的本心。`,c:[
      ["坚守本心，一往无前",()=>{rm.done=1;if(ch(.45+G.s.道心/45)){G.s.道心++;gx(NEED()*.15);L("试炼通过，道心+1、修为大进！","g")}else{hurt(.2);L("心境微澜，强行稳住灵台。","r")}}],
      ["借机吐纳调息",()=>{rm.done=1;G.hp=Math.min(HP(),G.hp+HP()*.35);G.mp=MP();L("你在试炼殿内恢复了气血与灵力。","g")}]
    ]};
    return ui();
  }
  if(rm.type=="secret"){
    rm.done=1;d.loot++;
    let n=ch(.35)?ga(t):null;
    let eq=n?`名宝【${n}】`:gg(t,2);
    add("d:破境:"+t,1);
    if(petActive)add("h:"+t,1);
    L(`【隐藏密室】你探索${rm.name}发现未曾被盗的秘藏！获得 ${eq} 与 ${NUM[t]}阶破境丹`+(petActive?`（灵兽「${ap.n}」寻得额外灵草×1）`:"")+"！","g");
    return ui();
  }
}

function onDungeonFightWin(e){
  let d=G.dgn;if(!d)return ui();
  let idx=+e.cb.split(":")[1],rm=d.rooms[idx];
  if(rm)rm.done=1;
  let t=Math.min(8,tr(d.lv)),isBoss=rm&&rm.type=="boss";
  let ap=typeof activePetObj==="function"?activePetObj():null;
  let petActive=ap&&(ap.life||0)>0;
  let g=Math.floor((30+d.lv*12)*BAL.gb**t*(isBoss?2.5:1)*(petActive?1.25:1));
  let x=Math.floor(NEED()*(isBoss?.22:.07));
  G.g+=g;gx(x);
  if(isBoss){
    let rw=gg(t,ch(.45)?3:2);
    let artDrop=ch(.3)?ga(t):null;
    if(petActive)add("h:"+t,2);
    G.dgnDone=G.dgnDone||{};G.dgnDone[d.loc]=YR();
    G.dgn=null;tab=0;
    L(`【秘境通关】成功斩杀「${e.n}」！收获灵石 ${fm(g)}、修为 ${fm(x)}、${rw}${artDrop?"、名宝【"+artDrop+"】":""}${petActive?`（灵兽寻宝加赠${HB[t]}×2）`:""}！`,"g");
    addBio("秘境破关",`于${d.loc}荡平「${d.name}」，斩杀守关${e.n}。`);
  }else{
    L(`【秘境捷报】击败${e.n}，得灵石 ${fm(g)}、修为 ${fm(x)}。`,"g");
  }
  ui();
}

function dgnUI(){
  let d=G.dgn;
  let isWin=typeof curSeason==="function"&&(curSeason()==="冬"||curWeather()==="凛冽寒雪");
  if(!d){
    let cd=dgnCooldown();
    let avail=Object.values(DGN_TEMPLATES).filter(tp=>!tp.winterOnly||isWin);
    let p=`<div class="cd"><b>秘境探索</b> · ${G.loc}${isWin?" <small class='tg'>冬季·寒渊已启</small>":""}<br><small>${cd?"今年此地秘境灵机已尽，可前往他处或来年再来。":"每次进入都将动态生成多分支迷宫、宝箱、上古残魂与守关首领。"}</small></div>`+
      avail.map(tp=>`<div class="cd"><b>${tp.name}</b>（${tp.len}重区域）<br><small>${tp.desc}</small></div>`).join("");
    let a=avail.map(tp=>["进入"+tp.name,()=>dgnStart(tp.id),cd]);
    a.push(["返回",()=>{tab=0;ui()}]);
    return[p,a];
  }
  let curRm=d.rooms[d.pos],nextRm=d.rooms[d.pos+1];
  let grid=`<div class="room-grid">${d.rooms.map((r,i)=>`<div class="room-cell${i==d.pos?" cur":""}${r.done?" done":""}">${i+1}.${r.name.slice(0,4)}${r.done?"✓":""}</div>`).join("")}</div>`;
  let p=`<div class="cd"><b>${d.name}</b>（${d.loc} · 第 ${d.pos+1}/${d.rooms.length} 区域）${grid}<small>当前位置：<b>${curRm.name}</b>${curRm.done?"（已探索）":"（待探索）"}${nextRm?"<br>前方分支：<b>"+(curRm.branches?curRm.branches.map(b=>b.label).join(" ｜ "):nextRm.name)+"</b>":""}</small></div>`;
  let a=[];
  if(!curRm.done)a.push(["探索当前："+curRm.name,()=>dgnStep(d.pos)]);
  else if(nextRm){
    if(curRm.branches&&curRm.branches.length){
      curRm.branches.forEach(br=>a.push([br.label,()=>dgnStep(d.pos+1,br)]));
    }else{
      a.push(["前进："+nextRm.name,()=>dgnStep(d.pos+1)]);
    }
  }
  a.push(["撤离秘境",()=>{if(confirm("确定提前撤离？今年该地秘境将闭合。")){G.dgnDone=G.dgnDone||{};G.dgnDone[d.loc]=YR();G.dgn=null;tab=0;L("你从秘境安全撤出。","mu")}ui()}]);
  return[p,a];
}

window.JT.Systems.Dungeon={DGN_TEMPLATES,dgnStart,dgnStep,onDungeonFightWin,dgnUI};
