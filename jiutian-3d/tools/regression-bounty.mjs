// 在真实四城实体、背包和任务链上走完每类揭榜；序列化进浏览器时不依赖外部闭包。
export async function bounty({j,G,P,start,go,ui,ok}) {
  const b=G.BOARD, live=()=>G.foes.filter(f=>f.warrant && !f.removed && !f.dead);
  let s=await start({realm:9,clock:72,flags:{chapter3:1,fly:1},
    bounties:{day:1,done:[],active:{city:"__proto__",type:"hunt",rank:21}},renown:-91});
  ok(s.renown===0 && !s.bounties.active,"悬赏拒绝坏档城市和伪造境界");
  for (const id of ["town","sea","tianji","huangsha"]) {
    if (j.mapId!==id) await j.travel(id);
    const spot=b.spots()[0];
    go(spot.x,spot.z); G.doUse();
    ok(ui.panelOpen && ui.panel.textContent.includes("缉拿流窜恶修") && ui.panel.textContent.includes("护境清剿"),
      id+" 告示牌交互与悬赏页");
    ui.closePanel();
    ok(ui.labels.filter(l=>l.e.textContent==="江湖悬赏榜").length===1,id+" 回收上一城告示牌");
    ok(b.accept("hunt") && !b.accept("supply"),id+" 一次限揭一榜");
    b.sync(); b.sync();
    const f=live()[0];
    ok(live().length===1 && f.d.elite && f.label.e.textContent.includes(f.d.n),id+" 带名精英唯一");
    const stray=G.spawnFoe(-1,["scout_blood",f.x+2,f.z]);
    G.killFoe(stray);
    ok(!b.claim(),id+" 同模型的普通暗探不算悬赏");
    G.killFoe(f);
    const coin=s.coin, rep=s.renown, contrib=s.sect?.sc || 0;
    ok(!live().length && b.claim() && s.coin>coin && s.renown>rep && s.sect.sc>contrib &&
      !b.claim() && !b.accept("hunt"),id+" 灵石声望贡献与防重复领赏");
  }
  await j.travel("town");
  s.bag.iron=2;
  ok(b.accept("supply") && !b.claim() && s.bag.iron===2,"急征灵材不足不扣料");
  s.bag.iron=4;
  ok(b.claim() && s.bag.iron===1,"灵材按接榜境界扣料");
  ok(b.accept("patrol") && live().length===4,"金丹境召出四名护境目标");
  const first=live()[0]; G.killFoe(first); b.onKill(first);
  ok(s.bounties.active.kills===1,"同一具尸身不得重复记功");
  s.clock+=480;
  await j.travel("sect");
  ok(!live().length && !b.spots().length && b.page().body.includes("在办"),"离城显示悬赏进度");
  await j.travel("town");
  ok(live().length===3,"换图只补未击败的目标");
  s=await start(JSON.parse(JSON.stringify(s)));
  ok(live().length===3 && s.bounties.active.kills===1,"跨日护境读档续接");
  for (const f of live()) G.killFoe(f);
  ok(b.claim() && b.accept("patrol") && b.abandon() && !live().length,"旧榜交付、新榜撤单完整清场");
  s.clock=48;
  ok(b.harvest()===1 && b.discount("black")===1 && b.dropMul()===1,"春季灵草丰收");
  s.clock+=3*480;
  ok(!b.harvest() && b.discount("black")===.8 && b.discount("town")===1,"夏季只影响黑市成交价");
  s.clock+=3*480;
  ok(b.discount("black")===1 && b.dropMul()===1.5,"秋季秘境现世增掉落");
  s.clock+=3*480; s.xp=P.xp=0;
  ok(b.trainMul()===1.2 && b.listen() && s.xp>0 && !b.listen(),"冬季论道修为一次性领悟");
  s.clock+=3*480;
  ok(b.current().year===2 && b.harvest()===1 && b.trainMul()===1,"跨年复春清理旧增益");
}
