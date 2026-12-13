// 固定种子：192 份结构化存档，每份都经正式导入器两次；只对少量代表存档创建场景。
// runner 通过函数源码注入浏览器，工具函数须保留在 fuzz 内部。失败消息给出可复现的样本序号。
export async function fuzz({j,G,P,fx,tick,start,ok}) {
  const slots=G.SLOTS, seed=0x5c0de;
  let state=seed;
  const rand=n=>((state=(Math.imul(state,1664525)+1013904223)>>>0)%n);
  const pick=a=>a[rand(a.length)], encode=JSON.stringify;
  const decode=o=>slots.decode(encode(o));
  const unique=a=>Array.isArray(a) && new Set(a).size===a.length;
  const eq=(a,b)=>encode(a)===encode(b);
  const between=(v,min,max)=>Number.isFinite(v) && v>=min && v<=max;
  const inRange=(v,min,max)=>Number.isInteger(v) && between(v,min,max);
  const edge=()=>pick([-1e300,-1,-.5,0,.001,1,2.99,5,6,99,1e300,"7","坏",null,[],{}]);
  let index=0;
  const demand=(v,why)=>{
    if(!v)throw Error("Fuzz 种子 "+seed.toString(16)+" · 样本 "+index+" · "+why);
  };
  // 对比永久数值、唯一物品、任务与每个新系统中的持久部分，忽略运行时缓存。
  const signature=s=>[s.v,s.realm,s.coin,s.pot,s.xp,s.bonusAtk,s.bonusHp,s.bonusCrit,s.renown,
    s.map,s.x,s.z,s.q,s.gear,s.ruyi,s.bag,s.eq,s.moveArts,s.moveSlot,s.flags,s.petOn,s.pets,
    s.memo,s.dust,s.abode,s.bounties,s.encounters];
  function check(raw,verify) {
    const s=decode(raw);
    demand(s && s.v===1 && !s.duelOn,"版本、切磋状态");
    demand(inRange(s.realm,0,j.REALMS.length-1) && inRange(s.ruyi,0,6) &&
      [s.coin,s.xp,s.hp,s.mp,s.clock,s.time].every(v=>between(v,0,1e9)),"数值范围");
    demand(Number.isFinite(s.x+s.z) && s.map!=="abyss" && s.map!=="missing" &&
      !(s.map==="abode" && s.realm<5),"出生点回退");
    demand(unique(s.gear) && s.gear.includes(s.eq.w) && s.gear.includes(s.eq.a) &&
      s.gear.every(id=>j.EQUIP[id]) && s.moveArts[s.moveSlot] &&
      Object.values(s.moveArts).every(v=>inRange(v,1,3)),"装备去重、身法与招式槽");
    demand(Object.entries(s.q).every(([id,v])=>!j.QUESTS[id] || v==null || v==="done" ||
      inRange(v,0,j.QUESTS[id].steps.length-1)),"任务步数越界");
    const {dust:d,memo,abode:a,bounties:b,encounters:e}=s;
    demand(inRange(d.mind,0,100) && between(d.cult,0,.12) && unique(d.partners) &&
      d.partners.every(id=>G.RD.info(id) && s.rel[id].stage===4) &&
      unique(memo.map(m=>m.id+":"+m.key)) && memo.every(m=>G.RD.info(m.id) && inRange(m.day,1,1e8)),
      "名册、回忆与感悟上限");
    demand(inRange(a.level,1,5) && inRange(a.water,0,12) && unique(a.residents) &&
      a.fields.length===6 && a.fields.every((p,i)=>inRange(p.level,i<4?1:0,Math.min(3,a.level)) &&
        (!p.crop || (between(p.start,0,s.clock) && between(p.watched,0,s.clock-p.start)))),
      "灵田与真实看护时间");
    demand(b.day===j.timeOf(s.clock).day && between(s.renown,0,1e8) &&
      inRange(e.pending.length,0,24) && between(e.evil,0,10000) && between(e.pity,0,10) &&
      e.pending.every(p=>Number.isFinite(p.due)),"悬赏日期、因果队列");
    verify(s);
    const next=decode(s);
    demand(next && eq(signature(s),signature(next)),"再次迁移改动永久进度");
    index++;
  }

  // 未写版本号、v0、v1；仅有旧旗标、宠物 id/evo/xp 和单道侣字段。
  for(let i=0;i<24;i++) {
    const chapter=i%6, flags=chapter?{["chapter"+chapter]:1}:{};
    flags.daolv=pick(["gqh","ycs","lsn","jsh"]);
    check({v:[undefined,0,1][Math.floor(i/6)%3],name:"旧卷"+i,realm:i,hp:"90",flags,
      pet:"fox",pets:[null,{id:"fox",evo:1,lv:4,xp:7}],duelOn:1,map:"abyss",coin:43},s=>{
      demand(s.pets[s.petOn]?.stage===1 && s.pets[s.petOn]?.exp===7 && s.coin===43,"旧宠与灵石");
      demand(eq(s.dust.partners,[flags.daolv]) && !s.memo.length && !s.encounters.pending.length &&
        !s.bounties.active && s.abode.fields.filter(p=>p.level).length===4,"单道侣、新系统默认值");
      for(let ch=1;ch<=chapter;ch++)demand(s.flags["chapter"+ch] &&
        s.q[ch===1?"m4":"c"+ch+"m4"]==="done","回填第"+ch+"章");
      if(chapter<4)demand(s.q.c5m1==null && !s.bag.licang_tally,"未通关不跳章");
      if(chapter===4)demand(s.q.c5m1===0 && s.bag.licang_tally===1,"旧卷续接问债");
      if(chapter===5)demand(s.gear.includes("b_qingyun_seal"),"通关印补回");
    });
  }
  ok(index===24,"24 份旧卷 · 零至五章串联");
  // 3×3×2×2×2×2：穷举可带入护山战的路线，轮换厉沧三结局与副阵八个位图。
  const branches=[
    ["dk2_done","cover","law","extort"],["c4_star","guard_fire","take_fire","nine_palace"],
    ["c4_han","exposed","bribed"],["c4_tide","hero_zdc","martyr_zdc"],
    ["c3_bond","daolv","friend"],["c3_kun","saved","blood"]
  ];
  const coverage=new Set();
  for(let i=0;i<144;i++) {
    const mask=i%8, fate=["vengeance","slain","law"][Math.floor(i/8)%3], stage=1+rand(6);
    const flags={chapter4:1,c5Seals:mask,c5Eyes:99,c5Li:fate,c5Captive:1};
    let code=i;
    for(const [key,...choices] of branches) {
      flags[key]=choices[code%choices.length];
      code=Math.floor(code/choices.length);
    }
    if(flags.c3_bond==="daolv")flags.daolv="ycs";
    if(i%3===1)flags.c5Core=1;
    if(i%3===2)flags.chapter5=1;
    check({v:1,realm:17+rand(4),hp:999,clock:rand(60000),flags,bonusHp:65,bonusAtk:10,
      coin:310,ruyi:stage,gear:["w_ruyi","w_ruyi",null],eq:{w:"w_ruyi"},
      count:{blood_guard:rand(90)},moveArts:{ma_wind:edge(),ma_maze:edge()},moveSlot:"gone"},s=>{
      const f=s.flags, got=id=>s.gear.includes(id);
      demand(branches.every(([key])=>f[key]===flags[key]),"改写前四章路线");
      coverage.add(branches.map(([key])=>f[key]).join("/"));
      demand(s.pets.filter(p=>p.sp==="kun").length===(f.c3_kun==="saved"?1:0) &&
        s.bonusHp===65 && s.bonusAtk===10 && s.coin===310,"鲲鹏分支或重复补偿");
      demand(got("w_pojun")===(f.c4_star!=="take_fire") &&
        got("b_star_chart")===(f.c4_star!=="guard_fire") && got("w_shoumen_spear"),"星火与守门传承");
      demand(f.c5Li===fate && !f.c5Captive && !!s.gf.gf_misc_meridian===(fate==="vengeance") &&
        s.q.c5m1==="done" && s.q.c5m2==="done","厉沧结局或传承");
      demand(f.c5Eyes===[0,1,1,2,1,2,2,3][mask] && (s.q.sq_bloodseal==="done")===(mask===7) &&
        got("w_xuelian")===(mask===7) && !!s.bag.ruyi_mat5===(mask===7 && stage<6) &&
        s.ruyi===stage && s.eq.w==="w_ruyi","副阵、魔兵或神珍阶数");
      demand(got("b_qingyun_seal")===!!flags.chapter5 &&
        s.q.c5m4===[undefined,0,"done"][i%3],"首领战进度或护山印丢失");
    });
  }
  ok(index===168 && coverage.size===144,"144 种护山战前史 · 全部二次迁移一致");
  // 边界样本保留有效子记录，与错误字段混排，不能因一格坏田或一笔悬赏清空整卷。
  for(let i=0;i<24;i++) {
    const clock=pick([0,479.999,480,1439.999,1440,5759.999,5760,999999900]);
    const day=j.timeOf(clock).day, which=i%4;
    const a={day,rank:0,city:"town",type:"patrol",kills:1e100,coin:1e100};
    if(which===1)a.day++;
    if(which===2)a.city="missing";
    const pending=Array.from({length:31},(_,k)=>({key:"thanks",due:day+k}));
    const until=clock+[0,-.1,25,27][which];
    const gear=["w_old_sword","w_old_sword","gone",null,{}];
    check({realm:edge(),hp:edge(),clock,ruyi:edge(),coin:edge(),renown:edge(),gear,
      map:pick(["abode","missing","abyss","moyuan"]),x:1e120,z:-1e120,duelOn:true,
      q:{m1:edge(),c5m1:999},flags:{daolv:"sxc",jxmFallen:1},comp:"yd",
      memo:[null,{id:"gqh",key:"letter0",day:edge()},{id:"gqh",key:"letter0",day:8},
        {id:"jxm",key:"letter0"},{id:"yd",key:"night"},{id:"ycs",key:"gone"}],
      dust:{partners:["gqh","gqh","yd","sxc","jxm"],mind:edge(),cult:edge(),
        letters:{gqh:999},cold:{gqh:1e10}},
      abode:{level:edge(),water:edge(),guard:"fox",residents:["gqh","gqh","yd","sxc"],
        fields:[{level:edge(),crop:"herb",start:1e120,watched:1e120,wet:"1"},
          {level:2,crop:"gone",start:1},null,{crop:"herb",start:"bad"},{level:edge()}]},
      bounties:{day,done:which===3?{"town:patrol":1}:{},active:a},
      encounters:{evil:edge(),pity:edge(),pursuer:"gone",star:{map:"town",x:0,z:2,until},
        pending:[null,{key:"gone",due:1},{key:"cave",due:"bad"},...pending]}},s=>{
      demand(eq(s.dust.partners,["gqh"]) && s.memo.length===1 && s.memo[0].id==="gqh" &&
        !s.comp && s.dust.letters.gqh===3 && s.dust.cold.gqh<=day+6,"名单、冷战或情笺");
      const [first,bad,,lost]=s.abode.fields;
      demand(first.start===clock && !first.wet && !first.watched && !bad.crop && !lost.crop &&
        !s.abode.guard && eq(s.abode.residents,["gqh"]),"坏田隔离与失效守田兽");
      const live=s.bounties.active;
      demand(which===0 ? live?.kills===3 && !live.coin : !live,"悬赏越权或同日重复");
      const e=s.encounters;
      demand(!e.pursuer && e.pending.length===24 && e.pending.every((p,k)=>
        p.key==="thanks" && p.due===day+k) && !!e.star===(which===2),"因果顺序或陨星时限");
    });
  }
  ok(index===192,"24 份极值混排档 · 有效子记录保留");
  for(const raw of ['{"realm":1,"hp":1e999}','{"realm":3,"hp":1,"v":2}','[]','null',
    '{"realm":3,"hp":1,"memo":[{"key":"<bad>"}]}'," ".repeat(2000001)]) {
    ok(slots.decode(raw)===null,"拒绝越界、异常结构或超长存档码");
  }

  // 真正切卷只做一次往返。旧卷的陨星交互闭包、延时技能、预警和战斗状态均应随之失效。
  const keys=["jt3d.slot","jt3d.save","jt3d.save.v1","jt3d.save.slot2","jt3d.save.slot3"];
  const before=keys.map(k=>localStorage.getItem(k)), folded=G.radar.folded;
  try {
    keys.forEach(k=>localStorage.removeItem(k));
    G.radar.fold(false);
    await start({name:"旧天下",time:30,coin:57});
    const war={name:"问债",realm:17,time:31,hp:700,clock:80,map:"moyuan",x:7,z:6,ruyi:6,
      eq:{w:"w_ruyi"},flags:{chapter4:1,c5Seals:5,c5Bones:1},count:{blood_guard:7},
      encounters:{star:{map:"moyuan",x:0,z:20,until:105},pending:[{key:"thanks",due:5}]}};
    ok(await slots.select(2,"import",encode(war)) && j.mapId==="moyuan" && P.x===0 && P.z===20,
      "裂谷读档回断魂关");
    tick(.15);
    ok(j.S.q.c5m1===3 && j.S.q.sq_bloodseal===2 && j.S.flags.c5Eyes===2 &&
      eq(j.W.seals.map(g=>g.visible),[false,true,false]) && G.radar.snapshot().map==="moyuan",
      "副阵位图同步任务、地标与罗盘");
    const old=G.WE.spots()[0];
    ok(old && P.weaponStage===6 && j.S.count.blood_guard===7,"魔渊陨星、神珍与图鉴计数");
    let late=false;
    fx.schedule(.05,()=>{late=true;});j.AI.hazards.push({t:.05});
    P.inv=2;P.shield=99;
    const garden={name:"归山",v:0,realm:5,time:32,hp:100,clock:160,map:"abode",
      flags:{daolv:"lsn"},memo:[{id:"lsn",key:"letter0",day:1}],
      abode:{residents:["lsn"],tea:1,fields:[{level:1,crop:"herb",start:0}]},
      bounties:{active:{city:"town",rank:1,type:"patrol",kills:2,day:1}}};
    ok(decode(garden)?.map==="abode" && j.EQUIP.w_ruyi.look.rodStage===6 && P.weaponStage===6,
      "预览旧档不改变当前卷的鸿蒙神珍");
    ok(await slots.select(3,"import",encode(garden)) && j.mapId==="abode","从魔渊切入旧版洞府");
    tick(.15);old.fn();
    ok(!late && !P.shield && !P.inv && !j.AI.hazards.length && !j.S.encounters.pending.length &&
      !j.S.bag.star_iron && !j.S.count.blood_guard && !j.S.flags.chapter4 && !G.C5.engaged(),
      "换档清除旧回调、传承计数与战场");
    ok(j.W.guests.has("lsn") && j.W.beds[0].halo.visible && j.S.memo.length===1 &&
      j.S.bounties.active?.kills===2 && G.radar.snapshot().map==="abode","换档恢复住客、回忆、药田、悬赏与罗盘");
    ok(await slots.select(2) && j.S.name==="问债" && !j.S.memo.length && !j.S.bounties.active &&
      !j.S.abode.residents.length && j.S.encounters.pending.length===1 && G.WE.spots().length===1,
      "往返后魔渊原卷不含洞府进度");
    old.fn();
    ok(!j.S.bag.star_iron && G.WE.spots().length===1,"同卷重入须重新取得交互句柄");
    G.WE.spots()[0].fn();
    ok(j.S.bag.star_iron===1 && !G.WE.spots().length && JSON.parse(slots.code(1)).coin===57,
      "新句柄只结算一次，首卷旧档不变");
  } finally {
    G.radar.fold(folded);
    keys.forEach((k,i)=>before[i]===null?localStorage.removeItem(k):localStorage.setItem(k,before[i]));
  }
}
