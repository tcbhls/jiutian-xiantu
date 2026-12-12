// 真同伴、真受击与特效时钟。靶子不走敌方逻辑，排除走位、暴击和其他伤害的干扰。
export async function bond({j,G,P,fx,ui,start,go,ok}) {
  const beats = {gqh:3,ycs:2,ay:2,lsn:2,jsh:1,jxm:4,zfy:2};
  const ids = Object.keys(beats);
  const s = await start({flags:{chapter2:1,ayEyeCured:1,daolv:"gqh"},
    fav:Object.fromEntries(ids.map(id=>[id,149])), dust:{partners:ids.slice(1)},comp:"lsn"});
  const c = G.COMP, log = [], hit = G.damageFoe;
  ok(s.comp==="lsn" && G.RD.isPartner("gqh") && !c.invite("sxc") && !c.invite("zdc"),"旧道侣、新同游与名单隔离");
  const target = G.spawnFoe(-1,["wolf",0,5]), rival = G.spawnFoe(-1,["wolf",0,4.6]);
  rival.duel = true;
  G.damageFoe = (f,dmg,crit,x,z,kb,opt) => {
    if (opt?.bond) log.push({id:opt.bond, f, dmg});
    hit(f,dmg,crit,x,z,kb,opt);
  };
  function step(n) {
    for (let i=0;i<n;i++) { c.update(.05); fx.update(.05,j.gfx.cam); }
  }
  try {
    for (const id of ids) {
      G.resetCombat(true); go(0,3); P.combat=5; P.hp=P.maxHp/2; P.mp=0;
      Object.assign(target,{hp:1e6,mhp:1e6,shield:0,brk:0,soaked:0,trapT:0});
      log.length=0;
      ok(c.invite(id) && s.comp===id,id+" 同游解锁");
      step(62);
      ok(!log.length && c.statusLine().includes("150"),id+" 好感149不合击");
      s.fav[id]=150;
      s.dust.cold[id]=G.today()+1;
      step(20);
      ok(!log.length && c.statusLine().includes("冷战"),id+" 冷战暂停合击");
      s.dust.cold[id]=0;
      step(1);
      ui.panelOpen=true; c.update(.8); ui.panelOpen=false;
      ok(!log.length && fx.objs.length>=2,id+" 起势后开菜单暂停");
      step(32);
      ok(log.length===beats[id] && log.every(h=>h.id===id && h.f===target && Number.isFinite(h.dmg)),
        id+" 好感150合击命中段数、切磋敌人豁免");
      const effect={gqh:P.mp>0,ycs:target.soaked>0,ay:target.brk>0,lsn:target.trapT>0 && P.shield>0,
        jsh:P.hp>P.maxHp/2,jxm:true,zfy:P.hp>P.maxHp/2};
      ok(effect[id],id+" 专属增益与控制");
      step(25); P.combat=0; step(40);
      ok(log.length===beats[id] && !fx.objs.length && !fx.meshFx.length && !fx.rings.length &&
        !fx.P.length && !fx.timers.length,id+" 冷却与特效回收");
    }
    G.resetCombat(true); P.combat=5;
    step(41); log.length=0;
    j.switchMap("sect"); step(22);
    ok(!log.length && !fx.objs.length,"切图废弃未落地合击");
  } finally {
    G.damageFoe=hit; ui.closePanel(); G.resetCombat(true);
  }
}
