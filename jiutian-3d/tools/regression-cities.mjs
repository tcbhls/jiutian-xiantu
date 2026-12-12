// 浏览器回归：实际建模、进出城与首领技能；剧情击杀和装备获取由分支用例单独覆盖。
export async function cities({ j,G,P,fx,ok,start,go,foe }) {
  const s=await start({realm:13,flags:{chapter1:1,chapter2:1,chapter3:1,fly:1,cellarMet:1}});
  const { AI,MA }=j;
  const visit=async (id,x,z,actors)=>{
    ok(await j.travel(id) && j.mapId===id && P.x===x && P.z===z,"抵达"+id);
    j.tick(.016,true);
    ok(actors.every(id=>j.npcs.some(n=>n.id===id && n.a.root.visible)),id+" 人物齐备");
    let finite=true;
    j.W.group.traverse(o=>{
      if (!o.isMesh || !o.geometry?.attributes.position) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      finite &&= Number.isFinite(o.geometry.boundingSphere.radius);
    });
    ok(finite && j.W.anim.length>=3,id+" 几何与动画");
  };
  await visit("tianji",0,11,["qgs","lzw_tj","syq","ay_tj"]);
  ok(j.W.altar?.x===0 && j.W.altar.z===0 && G.groundH(-12,-10)>2.5,"天机观星台与望星楼");
  await visit("tiangong",0,11,["sxc_tg","lpp"]);
  ok(!j.W.lppStele.visible && foe("fire_crow") && foe("lava_puppet"),"地火总炉和赤焰裂谷");
  ok(G.groundH(5,-11)<0 && [-13,0,13].every(x=>G.groundH(x,-11)===0),"三桥贯通熔河");
  await visit("huangsha",-13,9,["dyq","agu"]);
  ok(j.W.aguBlade.visible && foe("sand_corpse") && foe("black_thug"),"白骨荒漠敌人与弯刀遗物");
  await visit("tianji",0,11,["qgs","syq"]);
  ok(j.foes.length===0 && !AI.hazards.length,"淘汰地图重建、清除刷怪和预警");

  // 演星原无随机怪干扰，按实际帧推进至一次技能完整收招。
  const spawn=(kind,z=21)=>{
    go(0,23); Object.assign(P,{hp:P.maxHp,inv:0,shield:0,hurtT:0,rootT:0});
    return Object.assign(G.spawnFoe(-1,[kind,0,z]),{state:"chase",cd:0});
  };
  function finish(f,move) {
    if (f.state==="chase") { f.cd=0; AI.update(f,.025); }
    ok(f.state==="wind" && f.move===move,f.kind+" 蓄力 "+move);
    for (let i=0;i<90 && (f.state==="wind" || f.state==="strike");i++) AI.update(f,.025);
    ok(f.state==="chase" && f.cd>0 && Number.isFinite(f.x+f.z+f.hp+P.hp),f.kind+" 收招 "+move);
  }
  function clear() {
    for (const f of [...j.foes]) G.removeFoe(f);
    G.resetCombat(true);
  }

  let f=spawn("fire_crow",18);
  f.blindT=.6; AI.update(f,.05);
  ok(f.state==="chase" && !fx.objs.length,"致盲期间阻断火羽锁定");
  f.blindT=0; finish(f,"feather");
  ok(f.a.wings.length===2 && fx.objs.filter(p=>p.hostile).length===3,"火鸦展翼三连火羽");
  finish(f,"swoop"); ok(P.hp<P.maxHp && f.z>22,"俯冲轨迹命中"); clear();

  f=spawn("lava_puppet"); const armorHp=f.hp;
  j.damageFoe(f,100,false,0,0,0);
  ok(armorHp-f.hp===80,"熔岩铁傀重甲减伤");
  finish(f,"hammer"); clear();
  f=spawn("yuwen_guard"); finish(f,"furnace"); clear();
  f=spawn("yanmo_boss"); const barrier=f.shield;
  j.damageFoe(f,100,false,0,0,0);
  ok(barrier>0 && f.shield===barrier-100 && f.hp===f.mhp,"炎魔熔岩护盾");
  finish(f,"pillars"); ok(f.marks.length===4 && P.hp<P.maxHp,"火柱阵心只结算一次"); clear();

  delete s.gf.gf_misc_dragon_trap;
  f=spawn("syq_boss",13); const full=f.shield;
  f.cd=1; AI.update(f,.1); const step=f.z-13; clear();
  s.gf.gf_misc_dragon_trap=1;
  f=spawn("syq_boss",13); f.cd=1; AI.update(f,.1);
  ok(f.shield<full && f.z>13 && f.z-13<step,"困龙阵压低沈砚秋护盾和移速");
  finish(f,"fourSigns"); ok(f.marks.length===4,"四象剑阵四向落剑");
  finish(f,"starfall"); clear();
  f=spawn("lpp_boss"); finish(f,"fissure");
  ok(f.marks.length===5 && P.hp<P.maxHp,"赤铜拐地火浪"); clear();

  f=spawn("sand_corpse",18);
  j.damageFoe(f,100,false,0,0,0,{element:"fire"});
  ok(f.mhp-f.hp===125,"沙尸火系易伤");
  f.stun=0; AI.update(f,.025);
  ok(f.hiddenT>0 && !f.a.root.visible,"沙尸潜沙");
  finish(f,"ambush"); ok(f.a.root.visible && P.hp<P.maxHp,"沙尸破土突袭"); clear();
  f=spawn("black_thug",19); finish(f,"crosscut"); clear();
  f=spawn("tianji_cmd"); finish(f,"goldLock");
  ok(P.rootT>0,"执律统领金锁定身"); clear();
  f=spawn("kugu_gen"); finish(f,"phalanx");
  ok(j.foes.filter(o=>o.general===f && o.summoned).length===3,"枯骨将军沙兵列阵");
  finish(f,"ghostSwing"); clear();
  f=spawn("hanchong_boss"); finish(f,"thunderSword");
  f.hp=f.mhp*.4; AI.update(f,.025); const wounded=f.hp;
  ok(f.phase===2,"韩崇魔化"); P.inv=0;
  finish(f,"soulClaw"); ok(f.hp>wounded,"魔爪按实际伤害吸血"); clear();
  await j.travel("town"); f=spawn("beast_king",18); go(0,15.5);
  finish(f,"ramGate");
  ok(f.z<14 && P.hp<P.maxHp,"披甲妖王朝南门冲阵"); clear();

  await j.travel("tianji"); f=spawn("lava_puppet");
  s.moveArts.ma_maze=3;
  ok(MA.equip("ma_maze") && MA.cast(0),"布置萤火幻身");
  MA.advance(.5); P.inv=0;
  const hp=P.hp;
  finish(f,"hammer");
  ok(P.hp===hp && MA.decoy(f),"铁傀砸向幻身，不隔空伤害本体");
  MA.update(4);
  ok(f.blindT>0 && f.weakT>0 && !MA.decoy(f),"幻身散去星爆致盲、破绽");
  f.trapT=f.shock=f.rootT=f.slowT=1;
  AI.update(f,.25);
  ok(f.trapT===.75 && f.shock===.75 && f.rootT===.75 && f.slowT===.75 && f.weakT===4.75,"控制与破绽计时一次");
  clear();
}
