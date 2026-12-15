// 由统一无头回归序列化。通过现有面板和角色实战入口检验神兵、功法和名宝。
export async function gear5({j,G,EQ,fx,ui,P,wear,start,go,ok}) {
  const s=await start({realm:16,coin:57,ruyi:5,flags:{chapter3:1,fly:1},bag:{ruyi_mat5:1}});
  const forge=()=>[...ui.panel.querySelectorAll("button")].find(b=>b.textContent==="铸就鸿蒙");
  EQ.openRuyi(); forge()?.click();
  ok(s.ruyi===5 && s.bag.ruyi_mat5===1,"鸿蒙不能异地铸造");
  ui.closePanel(); await j.travel("tiangong"); go(13,3);
  EQ.openRuyi(); const btn=forge();
  ok(!!btn,"石小锤接受太古混元金精");
  btn.click();
  ok(s.ruyi===6 && !s.bag.ruyi_mat5 && s.coin===57 && !forge(),"鸿蒙免费重铸、扣一枚金精、六阶封顶");
  const rod=j.EQUIP.w_ruyi;
  ok(rod.look.rodStage===6 && rod.n==="鸿蒙·定海神珍" && s.eq.w==="w_ruyi","六阶神兵数据与自动换装");
  ui.closePanel(); await j.travel("town"); go(0,3);
  const f=G.spawnFoe(-1,["wolf",0,5]);
  const hit=G.damageFoe,log=[];
  const step=n=>{for (let i=0;i<n;i++) { EQ.update(.05); fx.update(.05,j.gfx.cam); }};
  function setup(id, single) {
    G.resetCombat(true); go(0,3); wear(id, single); P.hp=P.maxHp/2;
    Object.assign(f,{hp:1e6,mhp:1e6,shield:0,brk:0,weakT:0,state:"chase",stun:0,x:0,z:5});
    log.length=0; step(1);
  }
  G.damageFoe=(foe,dmg,crit,x,z,kb,opts)=>{
    if (foe===f) log.push({dmg,opts});
    hit(foe,dmg,crit,x,z,kb,opts);
  };
  try {
    setup("w_ruyi");
    ok(j.hero.finalGear?.name==="hongmeng_rings" && EQ.atkData().length===5,"九环随棒、五式连段");
    EQ.onAttackHit(2);
    ok(log.length===2,"六阶继承金猿协击");
    setup("w_ruyi"); f.z=14.8; f.shield=1e6;
    j.castS1(); step(14);
    ok(P.cd1>0 && log.length===3 && log.every(h=>h.opts?.pierce) && f.hp<f.mhp && f.shield===1e6,
      "破界一棍十二米穿盾与两次余震");
    setup("w_ruyi"); j.castS2();
    ok(fx.meshFx.some(e=>e.m.name==="hongmeng_avatar"),"法天象地显化真身");
    step(62);
    ok(log.length===5 && !fx.timers.length && !fx.meshFx.length,"九环镇海五次判定与法相释放");
    setup("w_xuelian", true); // 单持：只开 Q 血莲初技，汲血数值不含套装吸血
    ok(EQ.curStyle().atkStyle==="sb_xuelian" && j.hero.finalGear?.name==="xuelian_guard","血玉莲萼与器灵接管");
    for (let i=0;i<3;i++) EQ.onAttackHit(i);
    ok(f.lotus===3 && log.length===3,"前三式叠三瓣");
    j.castS1();
    ok(!f.lotus && P.cd1>0 && Math.abs(P.hp/P.maxHp-.53)<.0001 && log[3].opts.pierce,"分莲耗瓣、穿盾与汲血");
    setup("w_xuelian"); j.castS2(); step(26);
    const core=()=>log.filter(h=>!h.opts?.setProc); // 剔除血莲套装领域等套装触发伤害，只核验器灵绝技本身
    ok(core().length===4 && P.hp>P.maxHp/2 && !f.lotus,"涅槃三次落瓣、一次引爆");
    setup("w_xuelian"); j.castS2(); step(5); wear("w_old_sword"); log.length=0; step(26);
    ok(!core().length && !f.lotus && !fx.timers.length,"换装清除莲瓣并阻止延迟结算");
    EQ.learnGongfa("gf_misc_meridian",true);
    for (const id of ["w_xuelian","w_ruyi","w_wraps"]) {
      // 初次换拳套会把唯一已学的通用术补到 Q；模拟面板将其移至 U，不能重复装配两次。
      setup(id); s.slots={q:null,e:null,u:"gf_misc_meridian"}; f.state="wind"; f.shield=1e6; j.castS3();
      ok(P.cd3>0 && f.weakT>0 && f.brk>0 && f.hp<f.mhp && f.state!=="wind",id+" 通用指法跨兵刃断招穿盾");
    }
    setup("w_old_sword"); wear("b_qingyun_seal"); P.hp=P.maxHp;
    const high=EQ.modifyHurt(100,0,0); P.hp=P.maxHp*.4;
    ok(high<100 && Math.abs(EQ.modifyHurt(100,0,0)-high*.8)<1e-6,"青云护山印濒危额外减伤两成");
    setup("w_ruyi"); j.castS2(); await j.travel("sect"); step(25);
    ok(!log.length && !fx.timers.length && !fx.meshFx.length,"换图取消六阶巨棒落击");
  } finally {
    G.damageFoe=hit; G.resetCombat(true);
  }
}
