// 从正式标题、对话选项和场景交互点走完四线，避免仅测试写旗标。
export async function ziwei({j,G,P,ui,ok,npc,choose,close,start,wear,kill,tick,use,settle}) {
  const Z=G.ZW, el=sel=>document.querySelector(sel);
  const zw=key=>el('#ziwei-dialog [data-zw="'+key+'"]');
  const original=window.confirm;
  G.toTitle();
  try {
    window.confirm=()=>true;
    [...document.querySelectorAll("#title button")].find(b=>/踏入仙途|重新开始/.test(b.textContent)).click();
  } finally {window.confirm=original;}
  ok(G.ziweiOpen && document.querySelectorAll("#ziwei-dialog [data-palace]").length===12,"起盘十二宫");
  el("#ziwei-dialog [name=name]").value="闲云客";
  zw("roll").click();
  for(let i=0;i<3;i++) zw("reroll").click();
  ok(zw("reroll").disabled,"免费改签仅限三次");
  zw("custom").click(); zw("roll").click();
  ok(zw("reroll").disabled,"切换不重置免费签");
  zw("confirm").click(); await settle();
  let s=j.S;
  ok(!G.ziweiOpen && s.name==="闲云客" && s.ziwei.birth.mode==="roll" && !s.ziwei.rerollsLeft &&
    s.flags.zwDone && s.q["sq_zw_"+s.ziwei.destinyLine]===0 && s.ziwei.token,"确认生效与开局信物");
  ok(P.hp===P.maxHp && P.mp===P.maxMp,"出生满状态");
  close();
  j.openMenu("状态"); el("[data-zw-view]").click();
  ok(!zw("confirm") && !!zw("cancel"),"状态只读观盘");
  zw("cancel").click();ui.closePanel();
  for(const id of ["wxz","ay"]) {
    s=await start({name:"旧道号",coin:642,q:{m1:1},flags:{chapter2:1},ziwei:id==="ay"?{birth:{month:18}}:null});
    ok(!s.ziwei && !G.ziweiOpen,id+" 老档无强制补盘");
    npc(id);choose("本命紫微盘");
    zw("cancel").click();ok(!s.ziwei,"取消补盘无损");
    npc(id);choose("本命紫微盘");zw("confirm").click();
    ok(s.ziwei?.birth.mode==="custom" && s.name==="旧道号" && s.coin===642 && s.realm===9 &&
      s.flags.chapter2 && s.q.m1==='done' && s.q.c3m1===0,id+" 免费补盘保留旧档");
  }
  j.openDev(0);
  el("[data-zw-dev]").click();ok(!!zw("confirm"),"调试重排");zw("cancel").click();
  for(const line of ["peach","wolf","star","emperor"]) {
    el('[data-zw-line="'+line+'"]').click();
    ok(s.ziwei.destinyLine===line && Object.keys(s.q).filter(k=>k.startsWith("sq_zw_")).length===1,"真盘预设 "+line);
  }
  ui.closePanel();
  const point=(x,z)=>{
    ok(G.COMP.followable(x,z),"宿命落点可达 "+x+","+z);
    use(x,z);
  };
  const fight=(line,button)=>{
    choose(button);
    const f=j.foes.find(o=>o.event==="zw:"+line && !o.dead && !o.removed);
    ok(f?.hp>0,"试炼触发 "+line);
    tick(.3);ok(f.state!=="return" && f.state!=="idle","试炼不被保护区驱离");
    kill(f); close();
  };
  npc("wxz");choose("请批本命星曜");ok(ui._lines.length>1,"剧情字典帝星批语");close();
  npc("wxz");choose("断板");close();
  await j.travel("sect");point(19.5,-17);close();
  ok(s.q.sq_zw_emperor===2,"古碑残印");
  await j.travel("tianji");point(0,7);close();
  point(0,7);choose("拔剑");
  await j.travel("town");await j.travel("tianji");
  point(0,7);fight("emperor","拔剑");
  ok(s.flags.zwEmperorDone && s.gear.includes("b_ziwei_seal") && !Z.spots().length,"心魔可重试，龙印只领一次");
  s.eq.b=null;const before=Z.stats().atkMul;
  wear("b_ziwei_seal");
  ok(Math.abs(Z.stats().atkMul-before*1.08)<1e-6,"龙印全属性增益");
  s=await start({ziwei:Z.chartForLine("wolf")});
  point(0,37);fight("wolf","迎战");
  await j.travel("huangsha");point(-12,3);close();
  point(5,1);fight("wolf","迎战");
  point(10,8.5);fight("wolf","迎战");
  ok(s.flags.zwWolfDone && s.gf.gf_zw_qisha===1,"三路通缉，七杀真传");
  const cast=id=>{
    wear("w_qingming");s.slots.u=id; P.combat=P.atkT=P.castT=0; P.atkI=-1; P.mp=P.maxMp;
    j.castS3();ok(P.cd3>0 && P.mp<P.maxMp,id+" 器灵 U 槽释放");
  };
  cast("gf_zw_qisha");
  const cc=Z.arts.crit();P.hp=P.maxHp*.6;
  kill(G.spawnFoe(-1,["bandit",P.x+1,P.z]));
  ok(cc>0 && Z.arts.crit()>cc && P.hp>P.maxHp*.6,"七杀斩敌回血叠暴");
  await j.travel("town");ok(!Z.arts.crit(),"七杀战意跨图清理");
  s=await start({ziwei:Z.chartForLine("star"),flags:{chapter3:1,fly:1}});
  const rate=Z.learn();
  await j.travel("tianji");npc("syq");choose("合读");close();
  await j.travel("penglai");point(16,8);choose("斩月");close();ok(s.q.sq_zw_star===1,"错解星阵不跳步");
  point(16,8);choose("水中倒影");close();
  await j.travel("tianji");point(0,4);choose("先救人");close();
  point(0,-5);choose("向对宫");close();
  ok(s.flags.zwStarDone && s.gf.gf_zw_jixing===1 && Math.abs(Z.learn()-rate*1.1)<1e-6,"三阵归位修炼增益");
  cast("gf_zw_jixing");
  s=await start({ziwei:Z.chartForLine("peach"),fav:{gqh:55,ycs:65}});
  point(0,8);choose("顾青禾");close();
  const copy=JSON.parse(JSON.stringify(s));copy.ziwei.schoolFit={sword:"伪造"};await j.begin(copy);s=j.S;
  ok(s.flags.zwPromise==="gqh" && s.ziwei.schoolFit.sword!=="伪造","读档重建星位且保留旧约");
  await j.travel("penglai");s.clock=480*.32;point(0,16);ok(!ui.dlgOpen && !s.flags.zwPeachDone,"白昼不能赴约");
  s.clock=480*.84;point(0,16);choose("错推");close();
  ok(!s.flags.zwPeachDone,"修罗场失败可重试");
  point(0,16);choose("当面说清");close();
  ok(s.flags.zwPeachDone && s.gear.includes("b_red_luan") && s.rel.gqh.stage>0,"改缘、红鸾佩");
  wear("b_red_luan");const old=s.fav.gqh;
  G.API.fav("gqh",10);ok(s.fav.gqh-old===(Z.bonuses().love?24:20),"佩饰与夫妻宫叠加");
  const pick=t=>Object.keys(s.ziwei.schoolFit).find(k=>s.ziwei.schoolFit[k]===t);
  const change=t=>wear(Object.keys(j.EQUIP).find(k=>j.EQUIP[k].slot==="w" && j.EQUIP[k].style===pick(t) && !j.EQUIP[k].special));
  for(const [t,m] of [["常态",1],["契合",1.06],["天命极契",1.12]]) {
    change(t);ok(Math.abs(Z.stats().styleMul-m)<1e-6,t+" 实际装备伤害倍率");
  }
  kill(G.spawnFoe(-1,["boss",P.x+2,P.z]));ok(!s.flags.zwRebel,"极契胜敌不触发逆命");
  change("常态");const prior=Z.stats();
  kill(G.spawnFoe(-1,["boss",P.x+2,P.z]));
  ok(s.flags.zwRebel && Math.abs(Z.stats().styleMul-1.05)<1e-6 && Math.abs(Z.stats().crit-prior.crit-.03)<1e-6,"逆天改命全流派增伤增暴");
}

// 用合法生辰寻找不同的局与落宫，直接验证结算而非编辑命盘结果。
export async function ziweiStats({j,G,P,ok,start,kill,wear}) {
  const z=G.ZW, cases=new Map(), near=(a,b)=>Math.abs(a-b)<1e-6;
  for(let d=1;d<=30 && cases.size<10;d++) for(let h=0;h<12;h++) {
    const chart=z.makeChart({year:1997,month:4,day:d,hour:h,gender:"female"});
    const has=(i,stars)=>[...chart.palaces[i].stars,...chart.palaces[i].borrowedStars,...chart.palaces[i].auxStars].some(k=>stars.includes(k));
    cases.set(chart.wuxingJu,chart);
    if([0,4].includes(chart.sihua.禄.index)) cases.set("lu",chart);
    if([0,8].includes(chart.sihua.权.index)) cases.set("quan",chart);
    if([0,6,10].includes(chart.sihua.科.index)) cases.set("ke",chart);
    if(has(6,["天马","天机","七杀"])) cases.set("travel",chart);
    if(has(2,["贪狼","廉贞","太阴","天同"])) cases.set("love",chart);
  }
  ok(cases.size===10,"五局与宫位样本齐全");
  await start();
  const base={atk:P.atk,mp:P.maxMp,hp:P.maxHp,stats:z.stats(),dash:G.MA.stats().cd};
  const load=key=>start({ziwei:cases.get(key)});
  await load(2);
  ok(P.maxMp===Math.round(base.mp*1.12) && z.skill("gf_sword_tide").cd===4.89 &&
     G.MA.stats().cd===+(base.dash*.94*(z.bonuses().travel?.95:1)).toFixed(3),"水局上限与水法、身法冷却");
  await load(3);P.hp=100;P.regenT=.26;j.updatePlayer(.01);
  ok(near(P.hp,100+P.maxHp*.004*1.2),"木局气血恢复");
  await load(4);ok(P.atk===Math.round(base.atk*1.08) && near(z.stats().crit-base.stats.crit,.04),"金局攻暴");
  await load(5);ok(P.maxHp===Math.round(base.hp*1.14) && near(z.stats().def-base.stats.def,.04),"土局气血减伤");
  await load(6);
  const star=z.skill("gf_mage_starfall"), ratio={天命极契:1.12,契合:1.06,常态:1};
  ok(near(star.mul*z.stats().styleMul,1.1*ratio[j.S.ziwei.schoolFit.mage]) &&
     near(z.stats().critDamage-base.stats.critDamage,.16),"火局星陨术及暴伤");
  const s=await load("lu"), coin=s.coin, f=G.spawnFoe(-1,["bandit",0,6]);
  f.d={...f.d,coin:[100,100]};kill(f);
  ok(s.coin===coin+118,"化禄实战灵石 +18%");
  await load("quan");
  const dummy=G.spawnFoe(-1,["bandit",0,6]);dummy.hp=dummy.mhp=1000;
  j.damageFoe(dummy,100,false,0,0,5);
  ok(near(dummy.hp,890),"化权重击 +10%");
  await load("ke");ok(z.learn()===1.15,"化科参悟 +15%");
  await load("travel");
  ok(near(z.stats().spd,(1+base.stats.spd)*1.05-1) &&
    G.MA.stats().cd===+(base.dash*.95*(z.bonuses().water?.94:1)).toFixed(3),"迁移移速与身法冷却");
  await load("love"); G.API.fav("gqh",10);G.API.qy("gqh",10);
  ok(j.S.fav.gqh===12 && j.S.rel.gqh.qy===12,"夫妻宫好感情意同步");
  P.inv=P.shield=0;const hp=P.hp;
  G.hurtPlayer(40,2,2);
  ok(near(hp-P.hp,42*(1-z.stats().def)),"化忌承伤 +5%");
  G.resetCombat(true); P.hp=P.maxHp*.35; j.startAttack(0);j.updatePlayer(.01);
  ok(near(P.atkT,.01),"临界血量不燃煞");
  P.hp=P.maxHp*.34; j.updatePlayer(.01);
  ok(near(P.atkT,.0218),"化忌濒危攻速 +18%");
  G.resetCombat(true);
  const type=Object.keys(j.S.ziwei.schoolFit).find(k=>j.S.ziwei.schoolFit[k]==="天命极契");
  wear(Object.keys(j.EQUIP).find(k=>j.EQUIP[k].slot==="w" && j.EQUIP[k].style===type));
  j.S.kills=5; j.openMenu("状态");
  const btn=[...j.ui.panel.querySelectorAll("[data-i]")].find(b=>b.textContent==="参悟真解");
  btn?.click();j.ui.closePanel();
  ok(j.S.flags["art_"+type],"天命极契提前自悟，不跳过授业剧情");
}
