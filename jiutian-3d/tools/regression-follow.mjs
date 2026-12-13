// 用真实输入、地图缓存、战斗与碰撞器检查随行，不以存档字段代替场景实体。
export async function follow({j,G,P,ui,start,ok,tick,go,npc,choose,kill}) {
  const c=G.COMP, ent=c.entity, gap=()=>Math.hypot(P.x-ent().x,P.z-ent().z);
  const valid=()=>!!ent()?.a.root.parent && c.followable(ent().x,ent().z,P.fly) &&
    Math.abs(ent().a.root.position.x-ent().x)<1e-6 && Math.abs(ent().a.root.position.z-ent().z)<1e-6;
  const begin=(map,more={})=>start({map,flags:{chapter2:1,fly:1,ayEyeCured:1},fav:{gqh:90,ycs:110,ay:100},...more});
  function moved(key,seconds) {
    const {x,z}=ent();
    j.input.keys[key]=true;
    try { tick(seconds); } finally { j.input.keys[key]=false; }
    ok(Math.hypot(ent().x-x,ent().z-z)>.5 && ent().speed>0 && Number.isFinite(ent().face),"跑动、动画速度和朝向同步");
    tick(1);
    ok(valid()&&gap()<2.1,"停步后间距收敛");
  }
  for(const [map,id,who] of [["penglai","ycs_pl","ycs"],["sea","ay_sea","ay"],["tianji","ay_tj","ay"],["sect","gqh","gqh"]]) {
    const s=await begin(map,{q:{sq_ay_sea:"done"}});
    const n=j.npcs.find(o=>o.id===id);
    ok(n?.a.root.visible,id+" 邀请前静态人物可见");
    npc(id);choose("邀请同游");
    ok(s.comp===who&&!n.a.root.visible&&!n.label.on&&valid()&&ent().id===who,id+" 原址人物和头标同时隐藏");
    ok(gap()<1.61,"受邀直接落地");
    const old=ent();
    await j.travel("sect",{x:0,z:5.5,face:Math.PI});
    ok(!old.a.root.parent && old!==ent() && valid() && gap()<=1.61,"跨图释放并立即重建");
    moved("KeyW",.7);
    await j.travel(map);
    ok(ent()?.id===who && valid() && !j.npcs.find(o=>o.id===id).a.root.visible,"返回原图仍随行");
  }
  let s=await begin("penglai",{comp:"ycs",x:0,z:0});
  ok(ent()?.id==="ycs"&&valid()&&gap()<1.61,"读档即安置云裳");
  moved("KeyW",.55);
  j.setFly(true,true);moved("KeyS",.32);
  ok(P.fly && ent().sw.visible,"蓬莱御剑同行");
  j.setFly(false,true);
  go(-15.5,-5.4);j.startDuel(true,"ycs_pl");
  ok(!ent() && G.inDuel(),"听潮崖一对一暂退"); kill("ycs_spar");
  ok(ent()?.id==="ycs" && !G.inDuel(),"论剑后立即归队");
  ui.closeTalk(true);
  await j.travel("abyss",{x:0,z:0,face:0});
  const map=j.curMap(), e=ent();
  ok(valid() && e.id==="ycs","秘境入口同游");
  const boxes=map.boxes.length, circles=map.circles.length;
  try {
    const point=c.safeFollowPoint(P,false);
    map.circles.push({...point,r:.22});
    c.place();
    ok(valid()&&Math.hypot(e.x-point.x,e.z-point.z)>.53,"首选点被碰撞圆占用后自动换侧");
    Object.assign(e,point);c.update(.05);
    ok(valid()&&gap()<1.61,"非法点立即脱困");
    map.circles.length=circles;
    // 围住同伴四侧，主角在圈外，模拟不可滑动的贴墙死角。
    const z=3, t=.32;
    const wall=(x0,x1,z0,z1)=>map.boxes.push({x0,x1,z0,z1});
    // 只留一处合法圆心。八向三环都堵住时，退回主角的站位。
    for(const l of [-1,1]) {
      const [a,b]=l<0?[-2,-.34]:[.34,2];
      wall(a,b,-2,2); wall(-2,2,a,b);
    }
    c.place();
    ok(gap()<1e-5 && valid(),"狭小落脚处退回主角合法圆心");
    map.boxes.length=boxes;
    // 与长墙垂直接触时，先有沿墙位移；横移后再向墙靠近也不能无限清空计时。
    const gx=c.safeFollowPoint(P,false).x;
    wall(-6,6,z-t-.1,z-t);
    Object.assign(e,{x:gx,z,stuck:0});
    c.update(.05);
    ok(valid() && Math.abs(e.x-gx)>.05 && e.speed>0 && e.slide,"长墙贴边优先尝试切线滑动");
    for(let i=0;i<11;i++) c.update(.05);
    ok(gap()<1.61 && valid(),"沿长墙来回横移仍能累计脱困时间");
    map.boxes.length=boxes;
    wall(-1,1,z-t-.1,z-t);wall(-1,1,z+t,z+t+.1);
    wall(-t-.1,-t,z-.7,z+.7);wall(t,t+.1,z-.7,z+.7);
    Object.assign(e,{x:0,z,stuck:0});
    for(let i=0;i<11;i++) c.update(.05);
    ok(e.stuck>.5 && gap()>2.9,"墙角阻塞按时间累计");
    c.update(.05);
    ok(gap()<1.61 && valid() && !e.stuck,"连续卡住 0.6 秒脱困");
    map.boxes.length=boxes;
    go(0,-5.5);
    Object.assign(e,{x:0,z:5.5});c.update(.05);
    ok(gap()<1.61 && valid(),"相距十米以上回到安全点");
  } finally { map.boxes.length=boxes;map.circles.length=circles; }
  s=await begin("abode",{flags:{daolv:"gqh",chapter2:1},abode:{residents:["gqh"],tea:1}});
  ok(j.W.guests.has("gqh"),"住客在府");
  c.invite("gqh");
  ok(valid()&&!j.W.guests.has("gqh")&&s.abode.residents.includes("gqh"),"同游即时移除静态住客，保留入驻关系");
  j.openMenu("人物");[...ui.panel.querySelectorAll("button")].find(b=>b.textContent==="请她先回去").click();
  ok(!ent()&&j.W.guests.has("gqh"),"遣返后住客立刻复位");
  ui.closePanel();
  for(const id of ["gqh","lsn"]) {
    await begin("sect",{realm:17,x:1.55,z:13,comp:id,flags:{chapter4:1,c5Core:1,c5Li:"law"}});
    ok(G.WAR.start() && j.S.comp===id,id+" 携伴进入护山战");
    tick(.05);
    ok(id==="gqh"?G.WAR.deployed(id)&&!ent():!G.WAR.deployed(id)&&ent()?.id===id,"护山阵只暂退已部署者："+id);
    G.WAR.state().gate=0;tick(.1);
    ok(!G.WAR.active() && ent()?.id===id && valid(),"撤阵后自动归队："+id);
  }
  for(const id of ["ycs","gqh","ay","jsh","lsn","jxm","zfy"]) {
    await begin("sea",{comp:id,flags:{chapter4:1,ayEyeCured:1},x:7,z:2.5});
    ok(ent()?.id===id&&valid(),id+" 读档随行");
    await j.travel("penglai",{x:0,z:22,face:Math.PI});
    tick(.1); ok(ent()?.id===id && valid(),id+" 跨图到蓬莱");
  }
}
