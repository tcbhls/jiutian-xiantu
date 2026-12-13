// 以原有入档、会面、相册和战斗接口驱动，核对读档时不重新结算。
export async function dust({j,G,P,ui,start,go,ok,close}) {
  const ids = ["gqh","ycs","ay","lsn","jsh","jxm","zfy"], rd=G.RD, prior=rd.level();
  const activities = ["wine","hair","rub","bath","night","boat","hands","sword","whisper","spring","cups"];
  const s=await start({coin:900,flags:{chapter2:1,daolv:"gqh",ayEyeCured:1},comp:"gqh",
    fav:Object.fromEntries([...ids,"sxc","yd","zdc"].map(k=>[k,132])),
    rel:Object.fromEntries(ids.map(k=>[k,{stage:2,qy:64,talks:5}])),
    dust:{partners:["sxc","yd","zdc","gqh"]},memo:[{id:"sxc",key:"bath"}]});
  try {
    ok(rd.roster().length===7 && !s.memo.length && s.dust.partners.length===1,"名册、存档与回忆只认成年白名单");
    for(const id of ids) for(const key of activities) {
      const v=[0,1,2].map(n=>{ rd.setLevel(n); return rd.lines(id,key); });
      ok(v.every((l,i)=>l.length===i+1 && l.every(t=>typeof t==="string" && t.length>=8)),id+key+" 三档文本");
    }
    ok(rd.isPartner("gqh") && rd.token("ycs"),"旧档首契兼容与信物"); close();
    ok(!rd.token("ycs") && rd.marry("ycs") && s.flags.daolv==="gqh","信物不重复、道侣并存"); close();
    P.hp=1; P.mp=0;
    ok(rd.date("ycs","bath") && P.hp===P.maxHp && P.mp===P.maxMp && rd.cold("gqh"),"约会、恢复与冷战"); close();
    ok(!rd.date("ycs","bath") && s.memo.length===1 && s.dust.cult>0,"每日限制与感悟");
    for(const method of ["talk","gift","truth","both"]) {
      if (!rd.cold("gqh")) rd.jealous("ycs");
      ok(rd.soothe("gqh",method) && !rd.cold("gqh"),"冰释前嫌 "+method); close();
    }
    s.clock=480*.4; go(1.6,-5.2);
    ok(!rd.date("lsn","wine"),"韩山在场避嫌"); close();
    s.clock=480*3.8; rd.update();
    ok(s.memo.some(m=>m.key.startsWith("letter")),"千里情笺按日到达");
    ok(rd.date("lsn","wine"),"醉仙楼账房私会"); close();
    const xp=s.xp,n=s.memo.length; rd.setLevel(0); rd.album();
    document.querySelector("#panel [data-i]").click();
    ok(ui.dlgOpen && ui._lines.length===1 && s.xp===xp && n===s.memo.length,"回忆实时裁剪且无奖励"); close(); ui.closePanel();
    await j.begin(JSON.parse(JSON.stringify(s)));
    ok(j.S.memo.length===n && rd.isPartner("ycs") && rd.isPartner("gqh"),"重进保留双契和回忆");
    j.openMenu("设置"); const b=[...document.querySelectorAll("#panel button")].find(b=>b.textContent==="微醺·半遮半掩");
    b.click(); ok(rd.level()===1 && localStorage.getItem("jt3d.dust.level")==="1","设置即时保存"); ui.closePanel();
  } finally { rd.setLevel(prior); }
}
