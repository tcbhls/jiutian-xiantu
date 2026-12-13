// 从玩家看得到的面板发起操作，逐步验证实际背包、技能、装备和角色变化。
export async function upgrades({j,G,P,ui,start,ok,tick,npc,choose,close}) {
  const d=G.DEV;
  const button=(name,row="")=>[...ui.panel.querySelectorAll("button[data-i]")].find(b=>
    b.textContent.includes(name) && (!row || b.closest(".li")?.textContent.includes(row)));
  function click(name,row) {
    const b=button(name,row);
    if(!b || b.disabled || b.classList.contains("dis")) throw Error("免耗按钮不可用："+name+" "+(row||""));
    b.click();
  }
  const s=await start({realm:0,coin:0,xp:0,pot:0,herb:0,bag:{},gf:{gf_sword_bolt:1},flags:{}});
  const empty=()=>s.coin===0 && s.xp===0 && P.xp===0 && s.herb===0 && s.pot===0 && !Object.values(s.bag).some(Boolean);
  ok(!d.isFree() && empty(),"新档默认关闭免耗");
  j.openDev(); click("无限制自由养成模式");
  ok(d.isFree() && d.freeUpgrade && d.dev.freeUpgrade && s.dev.freeUpgrade,"总开关与本卷绑定");
  j.openMenu("功法");
  for(const n of [2,3]) {
    click("[调试免耗直升]","青云御剑术");
    ok(s.gf.gf_sword_bolt===n && empty(),"零修为功法升至"+n+"重");
  }
  click("免耗修习","寒霜剑阵");
  ok(s.gf.gf_sword_frost===1 && empty(),"零资源修习未学功法");
  click("身法秘术");
  const moves={ma_wind:"御风步",ma_cloud:"踏雪流云步",ma_maze:"萤火迷踪步",ma_bull:"金刚踏罡冲",ma_shadow:"血影瞬步",ma_thunder:"九霄雷光遁"};
  for(const [id,title] of Object.entries(moves)) {
    if(!s.moveArts[id]) click("免耗修习",title);
    for(const n of [2,3]) {
      click("进阶突破",title);
      ok(s.moveArts[id]===n && empty(),title+" 无真解、无矿升至"+n+"重");
    }
    if(s.moveSlot!==id) click("装备",title);
    ok(s.moveSlot===id && !G.MA.upgrade(id),title+" 切换并封顶");
  }
  j.openMenu("装备");
  click("调试领取","绯烟血莲刃");
  ok(s.eq.w==="w_xuelian" && !s.slots.q && !s.slots.e && empty(),"零资源领取新神兵仍由器灵接管双槽");
  j.openDev(); click("神兵谱");
  ok(s.ruyi===1 && j.mapId==="town" && empty(),"青云镇开启一阶如意谱");
  for(let n=2;n<=6;n++) {
    click(n===6?"铸就鸿蒙":"重铸升阶");
    ok(s.ruyi===n && s.eq.w==="w_ruyi" && empty() && j.mapId==="town","不在总炉也可免耗升至第"+n+"阶");
  }
  j.openDev(); click("锻造");
  for(const id of ["w_qingfeng","w_qingming","a_zhenyue"]) {
    const it=j.EQUIP[id], before=s.frg;
    click("锻造",it.n);
    ok(s.eq[it.slot]===id && s.frg===before+1 && empty(),"神兵谱插行后锻造正确："+it.n);
  }
  j.openDev();click("炼丹");
  for(let i=1;i<=3;i++) click("开炉","破境丹");
  ok(s.bag.pojing===3 && !s.bag.redherb && !s.bag.core2 && !s.coin,"零丹术、无草无妖丹必成");
  j.openDev();click("宝库");
  click("免耗兑换","驭空篇");click("免耗兑换","狂风旋刀诀");
  ok(s.flags.fly && s.gf.gf_saber_spin && !s.sect.sc && !s.sect.joined,"未入宗门、零贡献兑换书籍与功法");
  j.openMenu("洞府"); click("灵田"); click("开垦");click("升田");click("升田");
  ok(s.abode.fields[0].level===3 && s.abode.level>=3 && !s.coin,"凡人免费开垦、越阶翻土，存档田阶合法");
  s.abode.water=0; click("播种","千年灵芝");click("浇灌","第1畦");
  ok(s.abode.fields[0].wet && !s.abode.water && !s.coin,"无云露浇灌");
  click("阵心");click("升阶");click("升阶");
  ok(s.abode.level===5 && !s.coin,"灵脉免耗至五阶");
  click("丹器");click("凝丹");
  ok(s.bag.peiyuan===1 && !s.bag.coldflower,"洞府无花凝丹");
  j.PETS.buyPanel();click("收服");
  j.openMenu("灵兽");click("喂食");click("进化");click("进化");
  ok(s.pets[0]?.lv===2 && s.pets[0].stage===2 && !s.coin,"免耗收服、喂养与进化");
  ui.closePanel();
  for(const i of [8,12,16]) {
    d.realm(i);
    const key="gate_"+j.REALMS[i].gate;
    ok(!s.flags[key] && j.trib.canBreak() && j.trib.breakChance(false)===1,"无前置可渡劫："+key);
    if (i===8) {
      Object.assign(P,{x:j.W.altar.x,z:j.W.altar.z,combat:0});
      ok(G.findUse()?.t==="altar","祭坛识别可冲关");
      G.doUse();
      const direct=[...ui.panel.querySelectorAll(".foot button")].find(b=>b.textContent==="直接冲关");
      ok(direct && ui.panel.textContent.includes("100%"),"零修为祭坛显示必成");
      direct.click();
    } else j.trib.tryBreak(true);
    tick(3);
    ok(s.realm===i+1 && s.flags[key] && !s.xp && s.bag.pojing===3,"渡劫必成免耗："+key);
  }
  d.realm(20); ok(!j.trib.canBreak(),"最高境不越界");
  // 养成类交易按开关免耗，不改变暗账购买、赌石等叙事选项的价格。
  const market=await start({realm:13,flags:{chapter3:1},coin:0,dev:{freeUpgrade:true}});
  await j.travel("huangsha");
  npc("dyq"); choose("购血影"); npc("dyq"); choose("购天机");
  ok(market.moveArts.ma_shadow===1 && market.gf.gf_misc_dragon_trap && !market.coin && !market.flags.c4_dyq,"黑市身法和阵法免耗不买线索");
  await j.travel("tianji"); npc("qgs"); choose("天机奇珍竞拍");
  click("九天星辰剑诀");close();
  ok(market.gf.gf_sword_star && !market.coin,"拍卖行免耗领取功法");
  await j.begin(s);
  j.openDev(); click("无限制自由养成模式");
  d.realm(8); j.openAlchemy();
  ok(!d.isFree() && !j.trib.canBreak() && button("开炉","破境丹").classList.contains("dis"),"关闭即恢复丹房和天劫条件");
  j.openMenu("功法");
  ok(!button("调试免耗直升") && !button("免耗修习"),"关闭后恢复功法消耗");
  j.EQ.openForge();
  ok(button("锻造","寒玉剑")?.classList.contains("dis"),"关闭后恢复锻造材料校验");
}

export async function gm({j,G,P,ui,start,ok,settle}) {
  const d=j.DEV,{skills,moves,weapons,items}=d.catalog(), roster=G.RD.catalog();
  const buttons=()=>[...ui.panel.querySelectorAll("button[data-i]")];
  function click(name,row="") {
    const b=buttons().find(b=>b.textContent.includes(name) && (!row || b.closest(".li")?.textContent.includes(row)));
    if(!b || b.disabled || b.classList.contains("dis")) throw Error("未找到调试操作："+name+" "+row);
    b.click();
  }
  const trained=(s,n)=>skills.every(id=>s.gf[id]===n) && moves.every(id=>s.moveArts[id]===n);
  function check(s,n) {
    ok(d.isFree() && d.unlocked() && s.flags.fly && s.realm===20 && s.xp===j.REALMS[20].need,"全解锁：化神圆满、修为满、御剑");
    ok(["金丹","元婴","化神"].every(k=>s.flags["gate_"+k]),"全解锁：三大天劫");
    ok(skills.length>=30 && moves.length===6 && trained(s,n),"全解锁："+skills.length+" 门功法与六身法逐项核对");
    ok(["sword","saber","gourd","mage","body","rod"].every(k=>s.flags["art_"+k]),"全解锁：六系实战真解");
    ok(weapons.length===10 && weapons.includes("w_xuelian") && weapons.every(id=>s.gear.includes(id)),"全解锁：十大神兵");
    ok(s.ruyi>=1 && Object.keys(j.EQUIP).every(id=>s.gear.includes(id)) && new Set(s.gear).size===s.gear.length,"全解锁：装备库逐件入包、不重复");
    ok(roster.length===7 && roster.every(id=>s.fav[id]>=150 && G.RD.met(id) && G.COMP.canInvite(id)),"全解锁：七位均可同游");
    ok(new Set(s.pets.map(p=>p.sp)).size===7 && s.pets.some(p=>p.sp==="kun"),"全解锁：七灵兽含鲲鹏");
    ok(items.every(k=>(k==="pot"||k==="herb"?s[k]:s.bag[k])>=99),"全解锁：全行囊物品");
    j.openMenu("远行");
    for(const map of ["青云镇","青云山","望潮镇","蓬莱","天机城","天工城","黄沙城","魔渊","云顶洞府"])
      ok(ui.panel.textContent.includes(map),"远行："+map);
    ui.closePanel();
  }
  let s=await start({realm:2,xp:8,coin:7,map:"sea",x:7,z:2.5,q:{m1:0},flags:{jwyRobbed:1},bag:{iron:3}});
  const epoch=G.combatEpoch, w=G.W, {x,z}=P, q=JSON.stringify(s.q), eq=JSON.stringify(s.eq);
  const oldFoe=j.foes[0];
  j.openDev(0);
  ok(buttons()[0].textContent.includes("原地一键全解锁") && ui.panel.textContent.includes("终极全解锁毕业沙盒档"),"跳章页置顶全解锁及毕业档");
  click("原地一键全解锁");
  ok(j.S===s && w===G.W && j.mapId==="sea" && P.x===x && P.z===z && G.combatEpoch===epoch && oldFoe===j.foes[0],"原地解锁不重建世界");
  ok(JSON.stringify(s.q)===q && JSON.stringify(s.eq)===eq && s.flags.jwyRobbed && !s.flags.chapter5,"任务、善恶分支、穿戴不变");
  ok(s.coin===100006 && s.bag.iron===102,"按增量发放灵石和道具");
  check(s,1);
  j.openDev(1); click("全功法/身法一键直满");
  ok(trained(s,3),"全功法身法一键化境");
  click("原地一键全解锁");
  ok(trained(s,3) && new Set(s.gear).size===s.gear.length && s.pets.length===7,"重复解锁不降重、不复制装备与灵兽");
  click("全功法/身法解锁为 1 重");
  ok(trained(s,1),"全功法身法回到一重");
  await j.begin(JSON.parse(JSON.stringify(s))); s=j.S;
  ok(d.isFree() && d.unlocked() && !s.flags.chapter3 && !s.flags.ghostBought && s.q.c3m3!=="done" && s.q.c3m4==null,"读档保留调试权限，赠送令牌与法器不推进剧情");
  j.openDev(1);
  for(const [i,id] of moves.entries()) {
    const name=["御风步","踏雪流云步","萤火迷踪步","金刚踏罡冲","血影瞬步","九霄雷光遁"][i];
    click(name);
    for(const n of [3,2,1]) {
      const b=buttons().find(b=>b.textContent===name);
      b.parentElement.children[n].click();
      ok(s.moveSlot===id && s.moveArts[id]===n,"切换"+name+" · "+n+"重");
    }
  }
  for(let n=1;n<=6;n++) {
    click("切换","第 "+n+" 阶");
    ok(s.eq.w==="w_ruyi" && P.weaponStage===n && s.ruyi===n,"秒切金箍棒第"+n+"阶");
  }
  for(const id of weapons) {
    click("试招",j.EQUIP[id].n);
    ok(P.weaponId===id && s.eq.w===id,"神兵秒切："+id);
  }
  j.openDev(3);
  for(let i=0;i<j.REALMS.length;i++) {
    click(j.REALMS[i].n);
    ok(s.realm===i && P.hp===P.maxHp && P.mp===P.maxMp && !s.xp,"直选境界："+j.REALMS[i].n);
  }
  click("凡人"); ok(s.realm===0 && !s.flags.gate_化神,"随时降境");
  for(const id of ["siren_gen","yanmo_boss","kugu_gen","hanchong_boss","beast_king","licang","blood_lord"]) {
    j.openDev(3); const count=j.foes.length;
    click("召唤",j.FOES[id].n);
    ok(j.foes.length===count+1 && j.foes.at(-1).kind===id,"召唤："+id);
  }
  for(const label of ["断魂关","旧阵堂","血雾祭坛","云顶洞府"]) {
    j.openDev(2);click("瞬移",label);await settle();
    ok(!G.busy() && j.mapId===(label==="云顶洞府"?"abode":"moyuan"),"瞬移："+label);
  }
  d.openTitlePresets();
  ok(ui.panel.textContent.includes("终极全解锁毕业沙盒档"),"标题直入毕业档");
  await d.applyPreset("sandbox_all","毕业"); s=j.S;
  ok([1,2,3,4,5].every(i=>s.flags["chapter"+i]) && s.q.c5m4==="done" && s.eq.w==="w_ruyi" && P.weaponStage===6 && s.ruyi===6,"毕业档：五章、六阶鸿蒙棒");
  check(s,3);
  const inventory=JSON.stringify([s.coin,s.xp,s.pot,s.herb,s.bag,s.sect.sc]);
  j.EQ.openForge();click("锻造","青锋剑");
  j.openDev(1); click("切换","第 5 阶");click("神兵谱");click("铸就鸿蒙");
  ok(s.ruyi===6 && inventory===JSON.stringify([s.coin,s.xp,s.pot,s.herb,s.bag,s.sect.sc]),"材料充足时重新锻造与重铸也绝不扣款");
  const siege=d.buildPreset("ch4_tide");
  ok(!siege.dev?.freeUpgrade && !siege.flags.chapter4 && siege.q.c4m4===0,"章节预设不继承毕业档");
  await start({realm:0,flags:{},dev:{freeUpgrade:"true",fullUnlock:1}});
  ok(!d.isFree() && !d.unlocked() && !j.S.flags.fly,"坏档、跨卷不继承权限");
}
