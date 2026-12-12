// 使用实际对话按钮和存档迁移；各档重读不执行选项回调。
export async function encounterDates({j,G,P,ui,start,ok,close,choose}) {
  const rd=G.RD, we=G.WE, dates=we.dates, prior=rd.level(), rate=we.rates.love;
  const s=await start({clock:120,fav:{gqh:39,lsn:150,sxc:200,yd:200,zdc:200,ycs:160}});
  const open=k=>dates.tryOpen(k,"gqh");
  try {
    we.setRate("love",2);
    ok(dates.keys.length===10 && !open("rain"),"好感下限");
    for (const id of ["sxc","yd","zdc","lsn","constructor","__proto__"])
      ok(!dates.tryOpen("rain",id),"排除名单外人与韩山在场："+id);
    s.fav.gqh=40;
    ok(open("rain") && ui._ops.length===4 && !open("rain"),"初遇三路，已有对话不打断");
    choose("挥手作别");
    ok(!s.memo.length && !ui.dlgOpen,"告辞不记奖励");
    s.fav.gqh=145;
    P.combat=2;ok(!open("rain"),"临战无偶遇");P.combat=0;
    s.dust.cold.gqh=G.today()+1;ok(!open("rain"),"冷战暂缓");s.dust.cold.gqh=0;
    we.setRate("love",0);ok(!dates.tryOpen(),"关闭偶遇");we.setRate("love",2);
    rd.setLevel(2);
    const pot=s.pot, coin=s.coin, xp=s.xp;
    for (const key of dates.keys) {
      for(let i=0;i<4;i++) {
        if (i===3) {P.hp=1;P.mp=0;}
        ok(open(key) && ui._ops.length===5,key+" 开启高好感选项");
        const [name,retry]=ui._ops[i];
        choose(name);
        const code="road."+key+"."+i;
        ok(ui.dlgOpen && s.memo.some(m=>m.id==="gqh" && m.key===code),code+" 独立入册");
        if (i===3) ok(P.hp===P.maxHp && P.mp===P.maxMp,key+" 相伴疗愈");
        close();
        ok(!retry(),code+" 过期回调失效");
        for (let level=0;level<3;level++) {
          rd.setLevel(level);
          const words=rd.lines("gqh",code);
          ok(words.length===level+2 && words.every(t=>t && !t.includes("@")),code+" 档位 "+level);
        }
      }
    }
    ok(s.pot>pot && s.coin>coin && s.xp>xp && P.shield>0,"丹药、彩头、悟道与护盾实效");
    ok(s.memo.filter(m=>m.key.startsWith("echo.")).length===5 && s.dust.mind===5,"五对余章各记一次");
    const n=s.memo.length, before=s.pot, affection=s.rel.gqh.qy;
    ok(open("rain"),"重访已选分支");choose("架起竹帘");close();
    ok(s.memo.length===n && s.pot===before && s.rel.gqh.qy===affection,"重温不刷药或情意");
    s.comp="gqh";s.rel.gqh.stage=3;
    ok(dates.tryOpen("dance","ycs"),"另邀同行");
    choose("共舞一曲");close();
    ok(rd.cold("gqh"),"同游时另赴佳期触发吃醋");
    await j.begin(JSON.parse(JSON.stringify(s)));
    ok(j.S.memo.length===n+1 && j.S.pot===before && rd.cold("gqh"),"偶遇与余章入档不再结算");
  } finally {
    we.setRate("love",rate);
    rd.setLevel(prior);
  }
}
