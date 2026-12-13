// 用山门对话、实机伤害和阵心命中回调跑通不同旧档的守山战。
export async function war({j,G,ui,P,start,ok,tick,npc,choose,close,kill,foe}) {
  const w=G.WAR, full={dk2_done:"cover",c4_star:"nine_palace",c4_han:"exposed",
    c4_tide:"hero_zdc",c3_kun:"saved",c3_bond:"friend",c5Seals:7};
  const begin=(flags,realm=17)=>start({realm,map:"sect",x:1.55,z:13,flags:{chapter4:1,c5Core:1,c5Li:"law",...flags}});
  function wave(stage) {
    ok(w.state()?.stage===stage,"护山第"+stage+"阵");
    for(const f of w.state().foes) if(!f.dead) {
      kill(f);
      if(!f.dead) { ok(f.phase===2,"首领高伤锁二阶段"); kill(f); }
    }
    w.update(.05);
  }
  function hurt(n) {
    const a=w.state(), f=a.foes.find(f=>f.sealTarget);
    a.mark.onHit(n,f);
  }
  let s=await begin(full,16);
  ok(j.GATES.化神(s)&&j.REALMS[20].n==="化神圆满"&&!w.start(),"化神门槛与四重境界");
  s=await begin(full);
  const pot=s.pot;
  npc("lxc");choose("擂响战鼓");
  ok(w.active()&&s.pot===pot+4 && !G.WE.safe(),"擂鼓发丹，奇遇暂停");
  const a=w.state();
  ok(["ql","jsh","zzs","gqh","ay","hsl","sy","syq","sxc","zdc","ycs","kun"].every(w.deployed),"盟友全员实体入场");
  ok(a.power<.75&&a.foes.every(f=>f.mhp<f.d.hp) && !w.deployed("yzq"),"三眼皆破，秦家护阵");
  const before=a.foes.reduce((acc,f)=>acc+f.hp,0);
  w.update(4);
  ok(before>a.foes.reduce((acc,f)=>acc+f.hp,0),"盟友自动攻击");
  tick(.15);
  hurt(80);
  ok(a.gate===2200 && a.allies.some(u=>u.hp<u.max),"死士挡住第一击");
  wave(1); wave(2);
  ok(foe("blood_lord") && !foe("hanchong_boss"),"韩崇伏诛无背刺");
  wave(3);
  ok(!w.active()&&s.flags.chapter5&&s.q.c5m4==="done"&&s.flags.c5Grade==="九天护道真仙"&&s.gear.includes("b_qingyun_seal"),"全员存活山门无损授最高印");
  ok(!w.start()&&a.allies.every(u=>!u.a.root.parent&&!u.label.e.isConnected),"战后实体清空，不能重领");
  npc("lxc");close(); ok(s.flags.c5After,"山门尾声");
  s=await start(JSON.parse(JSON.stringify(s)));
  ok(!w.active()&&s.flags.chapter4&&s.gear.filter(id=>id==="b_qingyun_seal").length===1,"通关存档复原");
  s=await begin({dk2_done:"extort",c4_star:"take_fire",c4_tide:"martyr_zdc",c4_han:"bribed",c3_kun:"blood"});
  ok(w.start()&&w.state().power===1.15&&w.deployed("syq")&&!["sxc","zdc","kun","zzs","ycs"].some(w.deployed),"敲诈攻势与抽火独盟");
  hurt(1500);
  wave(1);wave(2);
  ok(foe("blood_lord")&&foe("hanchong_boss"),"阵心叛乱双首领");
  wave(3);
  ok(s.flags.c5Gate<75 && s.flags.c5Alive<s.flags.c5Total && s.flags.c5Grade!=="九天护道真仙","阵损与减员评定");
  s=await begin({dk2_done:"law",c4_star:"guard_fire"});
  ok(w.start()&&P.shield>=P.maxHp*.3&&w.deployed("yzq")&&w.deployed("sxc")&&!w.deployed("syq"),"戒律大阵护盾与天工独盟");
  hurt(100); ok(w.state().gate>2150,"戒律阵减免山门伤害");
  hurt(1e5);w.update(.1);
  ok(!w.active()&&!s.flags.chapter5&&!foe("blood_guard")&&!s.gear.includes("b_qingyun_seal"),"失守可重试且无奖励");
  s=await begin(full);
  w.start();const stocked=s.pot;
  j.switchMap("town");
  ok(!w.active()&&!foe("blood_guard"),"跨图清除战局");
  j.switchMap("sect");P.combat=0;
  ok(w.start()&&s.pot===stocked,"撤退重试不重领丹药");
  P.inv=0;G.hurtPlayer(1e8,0,0);
  ok(P.dead&&!w.active()&&!foe("blood_guard")&&!s.flags.chapter5,"死亡不结算胜利");
  await start();
}
