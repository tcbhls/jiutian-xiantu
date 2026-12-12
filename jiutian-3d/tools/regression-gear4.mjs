// 随无头回归入口序列化到浏览器；使用真实装备、特效时钟和受击路径。
export async function gear4({j,G,P,EQ,fx,ui,start,wear,go,ok}) {
  const arts = [
    ["gf_sword_star","w_old_sword",28,7.2],
    ["gf_saber_flame","w_wood_saber",26,6.6],
    ["gf_gourd_heaven","w_zhu_gourd",36,10.2],
    ["gf_mage_starfall","w_peach_staff",34,9.4],
    ["gf_body_furnace","w_wraps",24,9.5],
    ["gf_misc_dragon_trap","w_old_sword",24,10]
  ];
  const s = await start({realm:13,ruyi:4,flags:{chapter3:1,fly:1},coin:680,
    bag:{star_iron:2,ruyi_mat4:1},gf:Object.fromEntries(arts.map(([id])=>[id,1]))});
  const forge = () => [...ui.panel.querySelectorAll("button")].find(b => b.textContent === "重铸升阶");
  EQ.openRuyi(); forge()?.click();
  ok(s.ruyi===4 && s.coin===680 && s.bag.star_iron===2,"五阶重铸拒绝异地操作");
  ui.closePanel();
  await j.travel("tiangong"); go(13,3);
  EQ.openRuyi(); forge().click();
  ok(s.ruyi===5 && !s.coin && !s.bag.star_iron && !s.bag.ruyi_mat4 && !forge(),"天工总炉扣料、重铸、封顶");
  const w = j.EQUIP.w_ruyi;
  ok(s.eq.w==="w_ruyi" && w.tier===4 && w.look.rodStage===5 && w.look.atkStyle==="rod5" &&
    w.atk===54 && w.hp===185 && w.mp===75 && w.crit===.2 && w.proc==="ruyi_hunyuan","五阶混元神兵属性与动作");
  ok(j.hero.cityGear?.rod?.parent===j.hero.weapon,"五阶流火挂在当前棒身");
  ui.closePanel();
  await j.travel("town"); go(0,3);
  const target = G.spawnFoe(-1,["wolf",0,5]), other = G.spawnFoe(-1,["wolf",0,14]);
  const log = [], original = G.damageFoe, random = Math.random;
  G.damageFoe = (victim,dmg,crit,x,z,kb,opt) => {
    log.push({victim,dmg,crit,opt}); original(victim,dmg,crit,x,z,kb,opt);
  };
  const hits = (f=target) => log.filter(r => r.victim===f);
  const near = (x,y) => Math.abs(x-y)<1e-6;
  const advance = t => {
    for (let i=0;i<Math.round(t*60);++i) {
      EQ.update(1/60); fx.update(1/60,j.gfx.cam);
    }
  };
  function setup(id) {
    G.resetCombat(true); go(0,3); wear(id);
    P.hp=P.maxHp; P.shield=0; P.inv=0; log.length=0;
    for (const f of [target,other]) Object.assign(f,{x:0,z:f===target?5:14,face:Math.PI,state:"chase",
      hp:1e6,mhp:1e6,stun:0,brk:0,shield:0,airT:0,rootT:0,slowT:0,trapT:0,weakT:0});
  }
  try {
    setup("w_ruyi"); Math.random=()=>.5;
    for (const i of [2,4]) {
      log.length=0; EQ.onAttackHit(i);
      const h=hits();
      ok(h.length===2 && near(h[1].dmg,h[0].dmg*.35),"混元第"+(i+1)+"式金猿协击35%");
    }
    Math.random=random;
    setup("w_ruyi"); target.z=12.8; j.castS1();
    ok(target.brk===6 && target.stun>0 && EQ.curStyle().q.n==="混元·如意破天","十米破天碎甲震晕");
    go(5,3); advance(3.1);
    ok(hits().length===7 && hits().every(h=>h.opt?.element==="fire"),"离位后火径仍连续灼烧");
    setup("w_ruyi"); j.castS2();
    ok(fx.meshFx.filter(o=>o.m.name==="ruyi_hunyuan_ape").length===3 && EQ.curStyle().e.n==="身外化身·千钧棒阵","三尊金猿列阵");
    advance(1.4);
    ok(hits().length===5 && target.brk>0,"混元地火连环爆裂");

    for (const [id,key,style,n,mp1,cd1,mp2,cd2] of [
      ["w_pojun","pojun","sword",4,18,3.8,36,10.5],
      ["w_shoumen_spear","shoumen","body",4,16,3.6,32,11],
      ["w_huangsha_blades","fensha","saber",5,15,3.4,34,10]
    ]) {
      setup(id);
      ok(EQ.curStyleId()===style && EQ.atkData().length===n && EQ.curStyle().atkStyle==="sb_"+key &&
        j.EQUIP[id].tier===4,id+" 独立连段");
      const st=EQ.curStyle(), menu=EQ.gongfaPage(()=>{}).body;
      ok([st.q,st.e].every((a,i)=>menu.includes(a.n) && document.querySelector("#b-s"+(i+1)).title.includes(a.n)),
        id+" 器灵菜单和技能栏同步");
      s.slots={q:null,e:null,u:"gf_sword_star"}; s._manualEmpty=1; j.castS3();
      ok(!P.cd3 && s.slots.u!=="gf_sword_star",id+" 拒绝专器占U");
      s.slots={q:null,e:null,u:"gf_misc_dragon_trap"}; j.castS3();
      ok(P.cd3===10 && target.rootT>0,id+" 通用困阵可占U");
      setup(id); j.castS1();
      ok(P.cd1===cd1 && P.maxMp-P.mp===mp1,id+" 器灵Q冷却耗灵");
      setup(id); j.castS2();
      ok(P.cd2===cd2 && P.maxMp-P.mp===mp2,id+" 器灵E冷却耗灵");
    }
    setup("w_pojun"); other.z=9;
    EQ.onAttackHit(0); EQ.onAttackHit(1); EQ.onAttackHit(2);
    ok(target.brk>0 && hits().length===3 && hits(other).length===1 &&
      log.every(h=>h.opt?.ignoreDef===.25),"破军庚金穿甲、挑戈与直线贯阵");
    EQ.onAttackHit(3);
    ok(fx.objs.filter(o=>o.gilded && typeof o.homing==="function").length===6,"破军六道追踪剑芒");
    advance(.9); ok(log.length>=10,"庚金剑芒有实际命中");
    setup("w_pojun"); target.state="wind"; other.z=7; j.castS1();
    ok(near(P.z,9.5) && target.state!=="wind" && target.airT>0 && EQ.special.crit()===.1,"冲阵6.5米破招击飞并按人数叠暴击");
    advance(4.1); ok(!EQ.special.crit(),"冲阵加成到期");
    setup("w_pojun"); target.shield=1e4; j.castS2(); advance(5.1);
    ok(!target.shield && hits().length===12,"庚金杀阵五秒碎盾与交叉斩频率");

    setup("w_shoumen_spear"); P.hp=P.maxHp*.5; target.shield=1e4;
    j.startAttack(2); ok(EQ.armored(),"大枪出手霸体");
    EQ.onAttackHit(2); advance(.3);
    ok(!target.shield && hits().length===4 && P.hp>P.maxHp*.5,"龙牙四刺吸血碎盾");
    EQ.onAttackHit(3); ok(target.airT>0,"回马挑月击飞");
    setup("w_shoumen_spear"); other.z=7; target.state="wind"; target.shield=20;
    Math.random=()=>.5; j.castS1(); Math.random=random;
    ok(target.state!=="wind" && near(hits()[0].dmg,2*hits(other)[0].dmg),"铁血强断蓄力、双倍破防");
    setup("w_shoumen_spear");
    const base=EQ.modifyHurt(100,0,5); j.castS2();
    ok(EQ.special.immortal() && near(EQ.modifyHurt(100,0,5),base*.6) && target.slowT>0 && target.kb>0,"镇城域内减伤、震退与迟缓");
    G.hurtPlayer(1e7,0,5);
    ok(P.hp===1 && !P.dead,"镇城锁血一线");
    go(6,3); ok(!EQ.special.immortal(),"离开旗阵失去锁血");
    go(0,3); advance(6.1); ok(!EQ.special.immortal(),"守城战旗到期");
    setup("w_huangsha_blades");
    const left=j.hero.foreL.getObjectByName("fensha_left");
    ok(left?.visible && j.hero.weapon.children.some(m=>m.geometry===left.geometry) && left.children.some(c=>c.userData.isSilhouette),
      "焚沙双刃左腕镜像副手与独立剪影");
    let releases=0; left.geometry.addEventListener("dispose",()=>releases++);
    EQ.onAttackHit(0); EQ.onAttackHit(1); EQ.onAttackHit(2);
    advance(.21); ok(target.sandBleed===5 && hits().length===5,"焚沙两斩接陀螺三连叠满流血");
    advance(.35); ok(hits().length===6,"灼沙持续失血");
    EQ.onAttackHit(3); EQ.onAttackHit(4);
    ok(!target.sandBleed && hits().length===9,"焚沙鬼爪引爆");
    setup("w_huangsha_blades"); ok(releases===1,"双刃左右手共享几何只释放一次");
    other.z=8.8; j.castS1();
    const turn=P.x; advance(.23);
    ok(Math.abs(turn)>1 && Math.abs(P.x)<.1 && target.sandBleed===5 && other.sandBleed===5 &&
      target.slowT>0 && EQ.special.speed()>1,"双闪折线穿斩与移速偷取");
    setup("w_huangsha_blades"); j.castS2(); go(0,13); advance(.9);
    ok(EQ.special.blind() && hits().length===1 && hits(other).length>1,"沙暴随行遮蔽锁定");
    advance(3.7); ok(!EQ.special.blind(),"沙暴四秒半结束");

    for (const [id,weapon,mp,cd] of arts) {
      const generic=id==="gf_misc_dragon_trap";
      if (!generic) {
        setup(weapon==="w_old_sword"?"w_peach_staff":"w_old_sword");
        s.slots={q:null,e:null,u:id}; j.castS3();
        ok(!P.cd3 && s.slots.u!==id,id+" 拒绝错器");
      }
      setup(weapon); s.slots={q:id,e:null,u:null};
      const before=EQ.modifyHurt(100,0,5);
      P.hp=P.maxHp/2; j.castS1();
      ok(P.cd1===cd && P.maxMp-P.mp===(generic ? mp : Math.round(mp*.85)),id+" 元婴冷却与器法耗灵");
      if (id==="gf_sword_star") {
        advance(1.7); ok(hits().length===7 && hits().every(h=>h.crit),"星辰七剑阵心必暴");
      } else if (id==="gf_saber_flame") {
        advance(.7); ok(hits().length===3 && hits().every(h=>h.opt?.element==="fire"),"裂山三道扇形火浪");
      } else if (id==="gf_gourd_heaven") {
        const mana=P.mp; advance(4.8);
        ok(hits().length>0 && P.mp>mana,"太虚剑门连射回灵");
      } else if (id==="gf_mage_starfall") {
        advance(.7); ok(!hits().length,"星陨蓄势");
        advance(.25); ok(target.stun>0 && target.airT>0,"巨星坠地震晕击飞");
        advance(3.1); ok(hits().length===7,"三秒星火持续灼烧");
      } else if (id==="gf_body_furnace") {
        advance(1.1);
        ok(near(EQ.modifyHurt(100,0,5),before*.7) && P.hp>P.maxHp/2 && hits().length>=3,"熔炉金身减伤回血灼烧");
        advance(5.2); ok(near(EQ.modifyHurt(100,0,5),before),"熔炉护体六秒后结束");
      } else {
        other.z=6; other.d={...other.d,boss:1}; advance(.1);
        ok(target.rootT>0 && other.trapT>0 && other.weakT>0 && !other.rootT,"困龙定身，首领重缓与破绽");
      }
    }
    setup("w_old_sword"); s.realm=12; s._manualEmpty=1; s.slots={q:"gf_sword_star",e:null,u:null}; j.castS1();
    ok(!P.cd1 && !s.slots.q,"金丹期不得提前施展元婴剑诀"); s.realm=13;
    setup("w_shoumen_spear"); s.slots={q:null,e:null,u:"gf_body_furnace"}; j.castS3();
    ok(P.cd3===9.5,"长枪兼容体道金身");
    setup("w_old_sword"); s.flags.art_body=1; s.slots={q:null,e:null,u:"gf_body_furnace"}; j.castS3();
    ok(P.cd3===9.5 && P.maxMp-P.mp===24,"修习体道后可跨器施展金身");
    setup("w_old_sword"); s.eq.b=null; j.onEquipChange();
    Math.random=()=>.1; EQ.onAttackHit(0);
    const critical=hits()[0]; wear("b_firefly_lamp"); EQ.onAttackHit(0); Math.random=random;
    ok(critical.crit && hits()[1].crit && near(hits()[1].dmg/critical.dmg,1.92/1.72),"因果灯额外二成暴击伤害");
    const light=j.hero.relic.light; let lightDisposed=0;
    light.material.addEventListener("dispose",()=>lightDisposed++);
    wear("b_yanqiu_flag");
    ok(lightDisposed===1,"萤火因果灯卸装回收流光材质");
    ok(j.hero.relic.kind==="qingqi" && j.hero.relic.cloth.parent===j.hero.relic.g,"青旗独立悬浮阵幡");
    const guard=EQ.modifyHurt(100,0,5);
    ok(G.MA.cast() && near(EQ.modifyHurt(100,0,5),guard*.8),"青旗身法阵光减伤");
    G.MA.update(2.01); ok(near(EQ.modifyHurt(100,0,5),guard),"青旗阵光两秒到期");
    setup("w_old_sword"); wear("b_copper_cane");
    ok(j.hero.relic.kind==="furnace" && !!j.hero.relic.light,"赤铜拐炉火挂点");
    const plain=EQ.modifyHurt(100,0,5);
    ok(near(EQ.modifyHurt(100,0,5,"fire"),plain*.75) && near(EQ.modifyHurt(100,0,5,"demon"),plain*.75),"赤铜拐火魔减伤");
    wear("b_star_chart"); P.cd1=3; EQ.update(.5);
    ok(near(P.cd1,2.94),"周天星图额外12%冷却");
    ok(j.hero.relic.orbit?.parent===j.hero.body && j.hero.relic.orbit.rotation.y!==0,"缩微星轨绕身公转");
  } finally {
    Math.random=random; G.damageFoe=original;
    G.resetCombat(true); G.removeFoe(target); G.removeFoe(other);
  }
}
