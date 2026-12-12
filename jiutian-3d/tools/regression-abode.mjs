// 在现有浏览器回归入口中执行；从面板和场景触发，验证状态更改与实体表现一致。
export async function abode({j,G,P,ui,start,ok,tick,use,go,close}) {
  const H=G.HOME;
  const button=(label,match="")=>[...ui.panel.querySelectorAll("[data-abode] button")].find(b=>
    b.textContent===label && (!match || b.closest(".li")?.textContent.includes(match)));
  function click(label,match="") {
    const b=button(label,match);
    if(!b || b.classList.contains("dis")) throw Error("洞府操作缺失："+label+" "+match+" "+ui.panel.textContent);
    b.click();
  }
  await start({realm:4,map:"abode",abode:{level:99,fields:[{crop:"__proto__"}],residents:["sxc","yd","lsn"]}});
  ok(j.mapId==="town" && !H.spots().length && H.page(()=>{}).acts.length===0,"筑基前禁入，损坏落点回城");
  let s=await start({realm:5,coin:6800,alc:6,clock:100,pets:[{sp:"fox",lv:1,stage:0}],petOn:0,
    flags:{daolv:"gqh"},fav:{gqh:150,ycs:95},rel:{ycs:{stage:3}}});
  const a=s.abode;
  ok(a.fields.length===6 && a.fields.filter(f=>f.level).length===4 && !a.residents.length,"旧档补四畦熟田与两畦荒地");
  ok(!H.stats().cult && !H.stats().hp,"未收神兵不虚增，离府不吃阵心");
  const gate=H.spots().find(x=>x.text.includes("归云阵"));
  P.combat=2; await H.enter();
  ok(j.mapId==="town" && gate,"战斗中归府无效");
  await use(gate.x,gate.z);
  tick(.1);
  ok(j.mapId==="abode" && j.W.beds.length===6 && H.stats().cult>.3,"南门传送与灵脉加成");
  go(-10,-2); ok(G.findUse()?.text==="播种" && H.spots().every(p=>p.r>0),"灵田场景可直接交互");
  use(-10,-2); ok(ui.panelOpen,"田畔播种页"); ui.closePanel();
  go(0,0);
  ok(G.findUse()?.t==="altar","阵心可打坐，升阶交互不遮挡");
  use(0,0); const before=s.clock; tick(2); use(0,0);
  ok(s.clock>before+30 && P.medT===0 && s.xp+P.medXp>0,"原有闭关推进昼夜及修为");
  j.openMenu("洞府"); click("阵心");
  for(let i=0;i<4;i++) click("升阶");
  ok(a.level===5 && button("圆满")?.classList.contains("dis"),"灵脉升至五阶封顶");
  click("灵田");click("开垦");click("开垦");click("升田");click("升田");
  ok(a.fields[0].level===3 && a.fields.every(f=>f.level),"六田开垦、田阶封顶");
  click("看护");
  ok(s.petOn===-1 && a.guard==="fox" && j.W.guard?.root.parent===j.W.group,"出战转守田生成灵兽");
  click("播种","青灵草");click("浇灌","第1畦");
  const water=a.water;
  button("浇灌","第1畦").click();
  ok(a.water===water && a.fields[0].wet && j.W.beds[0].plant.visible,"云露一次浇灌并点亮苗圃");
  for(const [i,name] of [[2,"赤阳草"],[3,"寒灵花"],[4,"千年灵芝"]]) {
    click("选田","第"+i+"畦");click("播种",name);
  }
  a.fields[0].pest=true;
  s.clock+=71; tick(.6);
  ok(!button("收获","第1畦"),"浇灌后成熟前不能提前采收");
  s.clock+=2; tick(.6);
  const old=button("收获","第1畦");
  ok(old && j.W.beds[0].halo.visible,"时辰跨越成熟阈值，界面与光圈同步");
  old.click();old.click();
  ok(s.herb===6 && !j.W.beds[0].plant.visible,"三阶守田免虫增产，双击不重复发奖");
  ui.closePanel(); await H.enter();
  s.clock+=960; tick(.6); j.openMenu("洞府");click("灵田");
  for(const i of [2,3,4]) click("收获","第"+i+"畦");
  ok(s.bag.redherb===4 && s.bag.coldflower===3 && s.bag.millennium_zhi===2,"离府生长，三种灵药入行囊");
  click("丹器");click("凝丹");
  ok(s.bag.peiyuan===1 && s.bag.coldflower===1,"寒灵花凝丹收支");
  click("炼丹");ok(ui.panel.textContent.includes("回春丹"),"随身丹房");
  j.openMenu("洞府");click("丹器");click("锻造");ok(ui.panel.textContent.includes("锻造"),"随身锻造");
  j.openMenu("洞府");click("红袖");click("邀入驻","云裳");
  ok(button("夜话")?.classList.contains("dis"),"定情可入住，夜话需道侣");
  click("邀入驻","顾青禾"); ui.closePanel(); P.hp=P.mp=1;
  await H.enter(); tick(.6);
  ok(j.W.guests.size===2 && ui.dlgOpen && a.tea===G.today() && P.hp===P.maxHp && P.mp===P.maxMp,"归府迎客奉茶，补至满血满灵");
  close();const prev=H.stats().cult;
  j.openMenu("洞府");click("红袖");click("同修");
  ok(ui.dlgOpen && a.dual===G.today() && H.stats().cult>prev,"双修吐纳当日加成");
  close();j.openMenu("洞府");click("红袖");
  ok(button("已修")?.classList.contains("dis"),"多人同住共享每日同修上限");
  [...ui.panel.querySelectorAll("[data-abode] button")].find(b=>b.textContent==="夜话" && !b.classList.contains("dis")).click();
  ok(s.memo.some(m=>m.id==="gqh" && m.key==="night"),"枕边夜话沿用红尘回忆录");
  close();j.grantGear(s,"w_pojun");j.onEquipChange();tick(.6);
  ok(H.stats().hp===12 && H.stats().atk===2 && j.W.blades[0].visible,"传世神兵属性与陈列剑印");
  const snapshot=JSON.parse(JSON.stringify(s));
  s=await start(snapshot);tick(.6);
  ok(!ui.dlgOpen && s.abode.residents.length===2 && s.abode.tea===G.today() && s.abode.level===5,"重载洞府不重复奉茶");
  s.clock+=480;tick(.6);
  ok(ui.dlgOpen && H.stats().cult===prev,"次日可再奉茶，双修倍率已过期");
  close();
  s=await start({abode:{fields:[null,{level:1,crop:"__proto__",start:0}],level:NaN,guard:"bogus",residents:["sxc","gqh","gqh",null]}});
  ok(s.abode.level===1 && s.abode.guard===null && !s.abode.residents.length && !s.abode.fields[1].crop,"坏档和跨槽隔离");
}
