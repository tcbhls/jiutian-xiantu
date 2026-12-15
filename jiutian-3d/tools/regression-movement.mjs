// 用输入边沿驱动真实逐帧状态机；不直接给连段倒计时或命中标记赋值。
export async function linkWindows({j,G,ui,P,EQ,fx,start,wear,go,ok,tick}) {
  const s = await start(), input = key => { j.input.pressed[key] = true; j.tick(.005,false); };
  const btn = document.querySelector("#b-atk .sk-lb");
  const wait = condition => {
    for (let i = 0; i < 120 && !condition(); i++) j.tick(.01,false);
    if (!condition()) throw Error("等待收招超时 "+P.atkI);
  };
  const idle = () => wait(()=>P.atkI < 0);
  const clear = () => P.atkI === -1 && P.lastAtk === -1 && !P.comboMax && !P.comboT;
  for (const [weapon,window] of [["w_old_sword",1.15],["w_wood_saber",1.35],["w_chitong_saber",1.35],["w_likun_saber",1.35],["w_ruyi",1.35],["w_bihai",1.15]]) {
    s.ruyi = 1; wear(weapon); go(0,2); input("atk");
    ok(P.atkI === 0,weapon+" 首段");
    idle();
    ok(P.lastAtk === 0 && P.comboT === window && P.comboMax === window && btn.textContent === "二式",weapon+" 收招时限");
    tick(.45); input("atk"); ok(P.atkI === 1 && !P.comboT,weapon+" 窗内续接");
    idle(); tick(1.5);
    ok(clear() && btn.textContent !== "三式" && document.querySelector("#b-atk .combo").style.transform === "scaleX(0)",weapon+" 窗外清零");
    go(0,2); input("atk"); ok(P.atkI === 0,weapon+" 超时回一式"); idle();
    j.startAttack(EQ.atkData().length-1); idle(); ok(clear(),weapon+" 终式立即归零");
  }
  wear("w_old_sword"); go(0,2); input("atk"); input("dash");
  ok(clear() && P.dashT > 0,"前摇闪身不续段");
  tick(1); go(0,2); input("atk"); wait(()=>P.atkHit); input("dash");
  ok(P.comboT === .95 && P.comboMax === .95 && P.lastAtk === 0,"出伤后垫步");
  tick(.35); input("atk"); ok(P.atkI === 1,"垫步接二式"); idle();
  P.inv = 0; G.hurtPlayer(9,0,0); ok(P.hurtT > 0 && clear(),"受硬直断连");
  tick(.7); input("atk"); idle(); wear("w_qingming", true); ok(clear(),"换武器立即断连");
  EQ.learnGongfa("gf_mage_thunder");
  // v2.0 神器阶梯：单持青冥仅器灵接管 Q，穿齐青冥幽影刺客套后 E 槽解放第二绝技
  ok(j.ARMOR.spiritLocked(s,"q") && !j.ARMOR.spiritLocked(s,"e"),"单持神兵仅开 Q");
  for (const id of j.ARMOR.ARMOR_SETS.set_qingming.pieces) wear(id);
  ok(j.ARMOR.spiritLocked(s,"e"),"齐套解放 E");
  s.slots.u = "gf_mage_thunder";
  for (const key of ["s1","s2","s3"]) {
    go(0,2); P.mp = P.maxMp; input("atk"); idle(); input(key);
    ok(clear() && P["cd"+key[1]] > 0,key+" 释放断连"); tick(.85);
  }
  G.resetCombat(true); go(0,2); const f = G.spawnFoe(-1,["wolf",0,3.6]);
  f.hp = f.mhp = 1e6;
  for (const [w,i,mark] of [["w_qingming",2,"eclipse"],["w_bihai",0,"tide"]]) {
    go(0,2); wear(w); EQ.onAttackHit(i);
    ok(f[mark] > 0,w+" 命中挂印");
    EQ.update(4.99); ok(f[mark] > 0,w+" 期限内留印");
    EQ.update(.01); ok(!f[mark],w+" 五秒清印");
  }
  wear("w_zhu_gourd"); go(0,2); EQ.onAttackHit(0);
  for (let i=0;i<40;i++) fx.update(.02,j.gfx.cam);
  ok(EQ.intent > 0,"飞剑命中叠剑意"); EQ.update(4.49); ok(EQ.intent > 0,"剑意保留"); EQ.update(.01);
  ok(!EQ.intent,"剑意四秒半消散"); G.removeFoe(f);
}

export async function movement({j,G,P,EQ,ui,wear,start,ok,go,tick}) {
  const {MA} = j;
  let s = await start({moveSlot:"不存在",moveArts:{ma_wind:NaN,ma_shadow:11,x:9},
    flags:{duelWon:1,stoneLockDone:1,aySeaSaved:1}});
  ok(s.moveSlot === "ma_wind" && s.moveArts.ma_wind === 1 && s.moveArts.ma_shadow === 3 && !s.moveArts.x,"身法旧档纠错");
  ok(["ma_cloud","ma_bull","ma_maze"].every(id=>s.moveArts[id] === 1),"前章机缘追授");
  const specs = {
    ma_wind:["御风",0,[3.6,.22,.30,.78,1],[4.5,.24,.38,.64,1,220,90],[5.4,.24,.46,.56,2,650,260]],
    ma_cloud:["流云",4,[4.2,.22,.34,1.05,1],[5,.22,.42,.92,1,360,150],[5.8,.22,.48,.82,1,950,380]],
    ma_maze:["迷踪",5,[4,.22,.36,1.2,1],[4.8,.22,.44,1.05,1,420,180],[5.6,.22,.44,1.05,2,1100,420]],
    ma_bull:["踏罡",0,[3.8,.28,0,1.15,1],[4.8,.28,0,1,1,400,160],[5.8,.28,0,.88,1,1050,400]],
    ma_shadow:["瞬步",6,[4.6,0,.28,1.2,1],[5.8,0,.36,1.02,1,520,240],[6.8,0,.44,.88,1,1350,520]],
    ma_thunder:["雷遁",7,[5.2,.16,.36,1.15,1],[6.4,.16,.44,.98,1,620,280],[7.5,.16,.44,.98,2,1600,650]]
  };
  s = await start({moveArts:Object.fromEntries(Object.keys(specs).map(id=>[id,1])),coin:20000,xp:20000,bag:{star_iron:5},ruyi:5});
  wear("w_ruyi"); j.openMenu("功法");
  const panel = document.querySelector("#panel");
  [...panel.querySelectorAll("button")].find(b=>b.textContent.includes("身法秘术")).click();
  ok(panel.textContent.includes("踏雪流云步") && panel.textContent.includes("进阶突破"),"器灵下独立身法页"); ui.closePanel();
  for (const [id,[lb,mp,...levels]] of Object.entries(specs)) {
    ok(MA.equip(id),id+" 可独立装配");
    for (const [index,[dist,dur,inv,cd,charges,xp,coin]] of levels.entries()) {
      const label = lb+(index+1);
      if (index) {
        const x = s.xp,c = s.coin;
        ok(MA.upgrade(id) && x-s.xp === xp && c-s.coin === coin,label+" 进阶扣费");
      }
      const a = MA.stats(); G.resetCombat(true); go(0,2); P.mp = 60;
      ok(a.dist===dist && a.dur===dur && a.inv===inv && a.cd===cd && a.charges===charges && a.mp===mp,label+" 词条");
      ok(MA.cast() && P.inv===inv && P.mp===60-mp && P.dashT===dur && P.dashCd===cd,label+" 生效");
      MA.advance(.32); ok(Math.abs(P.z-2-dist)<.01,label+" 实际位移 "+P.z);
      j.tick(.01,false);
      ok(document.querySelector("#b-dash .sk-lb").textContent===lb && P.dashCharges===charges-1,label+" 按钮");
      if (charges===2) {
        ok(MA.cast(Math.PI),label+" 第二次闪避"); MA.advance(.32);
        ok(!MA.cast() && P.dashCharges===0,label+" 不透支");
        MA.update(cd); ok(P.dashCharges===1,label+" 逐层回充");
      }
      MA.update(cd); ok(P.dashCharges===charges && !P.dashCd,label+" 回满");
    }
    ok(!MA.upgrade(id),id+" 不超三重");
    wear("w_pojun"); ok(s.moveSlot===id,id+" 神兵不占身法");
  }
  G.resetCombat(true); go(0,2); MA.equip("ma_thunder"); P.mp=0;
  ok(!MA.cast() && P.dashCharges===2,"耗灵不足不扣充能"); P.mp=100;
  MA.cast(); MA.advance(.2); MA.equip("ma_cloud"); MA.equip("ma_thunder");
  ok(P.dashCharges===1,"换槽不能刷新冷却");
}

export async function artsCombat({j,P,G,EQ,fx,ok,start,go,wear}) {
  const { MA } = j;
  await start({moveArts:{ma_wind:3,ma_cloud:3,ma_bull:3,ma_shadow:3,ma_maze:3,ma_thunder:3}});
  const f = G.spawnFoe(-1,["wolf",0,4]);
  function prepare(id,z=4) {
    G.resetCombat(true); go(0,2);
    Object.assign(f,{x:0,z,face:Math.PI,state:"wind",hp:1e5,mhp:1e5,stun:0,brk:0,shield:0});
    P.mp = 50; MA.equip(id);
    ok(MA.cast(),id+" 发动");
  }
  prepare("ma_wind"); MA.advance(.4);
  ok(P.mp===62 && MA.speed()===1.15,"贴身避招回灵与移速"); MA.update(1.51);
  ok(MA.speed()===1,"移速加持结束");
  prepare("ma_cloud"); MA.advance(.4); MA.update(.1);
  ok(f.slowT>0 && f.frostT>0 && P.z>f.z,"穿敌霜云迟缓与易伤");
  const random = Math.random, damage = G.damageFoe, crits=[];
  try {
    G.damageFoe = (target,d,crit,...rest)=>{if (target===f) crits.push(crit); damage(target,d,crit,...rest);};
    Math.random = ()=>.99; go(0,2); EQ.onAttackHit(0); EQ.onAttackHit(0);
    ok(crits[0] && !crits[1],"穿背必暴只消费一次");
  } finally { Math.random=random; G.damageFoe=damage; }
  const hp = f.hp; MA.update(2.11); ok(f.hp<hp,"残影冰环");
  prepare("ma_maze"); MA.advance(.4);
  ok(P.mp===53 && MA.decoy(f)?.z===2,"极限脱困与幻身嘲讽");
  MA.update(2.61); ok(!MA.decoy(f) && f.blindT && f.weakT && f.state!=="wind" && f.hp<f.mhp,"星爆打断、致盲与破绽");
  f.frostT=f.blindT=f.weakT=0;
  prepare("ma_bull",6); f.shield=4000;
  ok(P.shield>=P.maxHp*.12-1 && EQ.armored() && MA.hurtMul()===.3,"踏罡盾与霸体");
  MA.advance(.3);
  ok(!f.shield && f.stun===.9 && f.state!=="wind" && Math.abs(P.dashCd-.66)<1e-6,"破盾、破招、震晕与缩冷却");
  MA.update(.79); ok(!MA.armored(),"霸体结束");
  prepare("ma_shadow",5);
  ok(P.z>f.z && !P.dashT && MA.attackRate()===1.25,"零帧折跃绕背");
  const cut=f.hp; MA.update(.52); ok(f.hp<cut,"瞬步血刃流血");
  prepare("ma_thunder",8); MA.advance(.2);
  ok(f.shock>0 && f.stun===.65,"路径感电与落地麻痹");
  MA.cast(Math.PI); MA.advance(.2); f.z=5; const before=f.hp; MA.update(.01);
  ok(f.hp<before,"二段落点雷网");
  const post=f.hp; G.resetCombat(); MA.update(.5);
  ok(f.hp===post && !MA.decoy(f) && !MA.takeCrit() && MA.speed()===1,"中断清除雷网与身法状态");
  G.removeFoe(f);
}

export async function gates4({j,P,G,ui,fx,ok,start,tick}) {
  const {trib,DEV,REALMS}=j;
  const gift = await start({flags:{dk2_done:"extort"}, gear:["b_fire_orb"]});
  ok(!gift.flags.ghostBought,"秦家封口礼不算鬼市交易");
  const patron = await start({gear:["b_fire_orb"]});
  ok(patron.flags.ghostBought,"旧档鬼市交易凭据");
  const veteran = await start({flags:{dk2_done:"extort",ghostBought:1},gear:["b_fire_orb"]});
  ok(veteran.flags.ghostBought,"明确交易优先于旧档推断");
  const s = await start({realm:12,xp:2500,flags:{chapter2:1}});
  ok(!trib.canBreak() && REALMS[16].gate==="化神","未通东海封锁元婴");
  s.flags.chapter3=1;
  const base = trib.breakChance(false), bonus=trib.breakChance(true);
  s.flags.ninePalaceLore=1;
  ok(trib.canBreak() && Math.abs(bonus-base-.25)<1e-7 && bonus===trib.breakChance(false) && bonus===trib.breakChance(true),"丹药与九宫护劫不叠加");
  const bolt=fx.thunderStrike,rand=Math.random;
  let n=0;
  try {
    fx.thunderStrike = function(...args){ n++; return bolt.apply(this,args); };
    Math.random=()=>0; trib.tryBreak(false); Math.random=rand;
    tick(2.2);
    ok(n===5 && s.realm===13 && s.flags.gate_元婴 && s.moveArts.ma_thunder,"五雷凝婴与雷遁领悟 "+n);
  } finally { Math.random=rand; fx.thunderStrike=bolt; }
  for (const i of [14,15,16]) {
    G.gainXp(REALMS[i-1].need,true); ok(s.realm===i && P.maxHp>=REALMS[i].hp,"升至 "+REALMS[i].n);
  }
  await j.begin(DEV.buildPreset("ch4_start"));
  ok(j.S.q.c4m1===0 && j.S.bag.blood_nail && trib.canBreak(),"开篇预设血钉追源");
  j.openMenu("远行"); const text=document.querySelector("#panel").textContent;
  ok(["天机城","天工城","黄沙城"].every(name=>text.includes(name)),"远行三城并行解锁"); ui.closePanel();
  await j.begin(DEV.buildPreset("ch4_tide"));
  ok(j.S.q.c4m4===0 && j.S.ruyi===5 && j.S.gear.includes("w_pojun") &&
     Object.values(j.S.moveArts).filter(v=>v===3).length===6,"守城预设神兵身法齐备");
}
