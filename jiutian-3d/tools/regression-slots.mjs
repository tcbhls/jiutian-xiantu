// 临时浏览器内完成三卷往返；不访问真实设备的文件或剪贴板。
export async function slots({j,G,ui,start,ok,close}) {
  const slots=G.SLOTS, ask=window.confirm;
  const keys=["jt3d.slot","jt3d.save","jt3d.save.v1","jt3d.save.slot2","jt3d.save.slot3"];
  const old=keys.map(k=>localStorage.getItem(k));
  const button=(label,node=ui.panel)=>[...node.querySelectorAll("button")].find(b=>b.textContent===label);
  try {
    keys.forEach(k=>localStorage.removeItem(k));
    const s=await start({name:"青岳",coin:51});
    G.save();
    const look=j.EQUIP.w_ruyi.look;
    ok(slots.decode(JSON.stringify({...s,ruyi:6})).ruyi===6 && look===j.EQUIP.w_ruyi.look,"预览高阶神棒不串档");
    ok(slots.active()===1 && localStorage.getItem(keys[1])===slots.code(1),"一卷兼容双主键");
    j.openMenu("设置"); button("存档管理").click();
    ok(ui.panel.textContent.includes("存档三")&&ui.panel.textContent.includes("青岳"),"设置页三卷摘要");
    button("导出").click();
    const raw=ui.panel.querySelector("textarea").value;
    ok(JSON.parse(raw).coin===51,"导出为标准存档码");
    ui.closePanel();
    s.coin=88;
    ok(await slots.select(2,"import",raw)&&slots.active()===2&&j.S.coin===51,"跨卷导入");
    j.S.coin=20;
    ok(await slots.select(1)&&j.S.coin===88&&JSON.parse(slots.code(2)).coin===20,"切卷前持久化旧卷");
    window.confirm=()=>false;
    ok(!await slots.select(2,"new")&&slots.active()===1&&JSON.parse(slots.code(2)).coin===20,"覆盖可取消");
    ok(await slots.select(3,"new")&&j.S.coin===30,"三卷开新档"); close();
    for (const bad of ["","{","[]","{}",'{"v":3,"realm":1,"hp":1}','{"realm":1,"name":"<svg>"}','{"realm":1,"hp":0,"__proto__":{}}']) {
      ok(!await slots.select(3,"import",bad)&&slots.active()===3&&j.S.coin===30,"损坏导入不改变存档");
    }
    G.toTitle();
    button("存档管理",document.querySelector("#title")).click();
    ok(ui.panelOpen&&ui.panel.textContent.includes("青岳"),"标题页三卷");
    button("导入").click();
    ok(!ui.panel.querySelector("textarea").readOnly,"允许粘贴导入");
    localStorage.removeItem("jt3d.save.v1");
    ok(await slots.select(1)&&j.S.coin===88,"仅剩旧主键仍可恢复");
    ok(!await slots.select(4)&&slots.active()===1,"拒绝越界槽号");
  } finally {
    window.confirm=ask;
    keys.forEach((k,i)=>old[i]===null?localStorage.removeItem(k):localStorage.setItem(k,old[i]));
  }
}
