// 复用浏览器回归入口的真实地图、面板和击杀结算，同时适用桌面与窄屏。
export async function minimap({j,G,ui,P,start,tick,ok,kill,use,close}) {
  const s=await start({q:{m1:0,s1:0},fav:{gqh:120},flags:{daolv:"gqh"}});
  const radar=G.radar, hud=document.querySelector("#jt-radar"), mini=hud.querySelector("canvas");
  const all=()=>radar.snapshot().marks, find=k=>all().filter(m=>m.k===k);
  const hit=(root,text)=>{
    const b=[...root.querySelectorAll("button")].find(b=>b.textContent===text);
    if(!b) throw Error("找不到图鉴或罗盘按钮 "+text);
    b.click();
  };
  radar.fold(false);tick(.1);
  const rect=hud.getBoundingClientRect();
  for(const id of ["coin","btn-menu","clock","b-fly"]) {
    const b=document.getElementById(id).getBoundingClientRect();
    ok(rect.width && (rect.left>=b.right || rect.right<=b.left || rect.top>=b.bottom || rect.bottom<=b.top),"罗盘避让 "+id);
  }
  const kinds=["main","side","npc","foe","elite","boss","herb","ore","portal","chest","altar"];
  ok(kinds.every(k=>find(k).length>0),"青云镇追踪、敌阶、采集、宝箱与传送门全图例");
  const center=mini.width/2;
  const pixels=()=>mini.getContext("2d").getImageData(center-12,center-12,24,24).data;
  const startView=pixels();P.face+=Math.PI/2;radar.update(.1);
  const pixelsCached=pixels();
  ok(startView.some((v,i)=>v!==pixelsCached[i]),"朝向锥随转身变化");
  const herb=find("herb")[0],chest=find("chest")[0];
  use(herb.x,herb.z); use(chest.x,chest.z); radar.update(.1);
  ok(!all().some(p=>p.k==="herb" && p.x===herb.x && p.z===herb.z),"采集后青点消退");
  ok(!all().some(p=>p.k==="chest" && p.x===chest.x && p.z===chest.z),"开箱后金点消退");
  kill("alpha");kill("wolf");radar.update(.1);
  ok(!find("elite").some(p=>p.n.includes("狼王")) && s.count.wolf===2,"精英消退且任务计数不变");
  const toggle=hud.querySelector(".jt-fold");
  toggle.click(); ok(radar.folded && mini.getBoundingClientRect().width===0,"折叠不占罗盘空间");
  toggle.click(); hud.querySelector(".jt-near").click();
  ok(ui.panelOpen && !!ui.panel.querySelector("#jt-map-full") && ui.panel.querySelectorAll(".jt-key span").length>=11,"全图与点阵图例");
  ui.panel.querySelector(".jt-ports button").click();
  ok(radar.snapshot().pin?.k==="mark","点击阵门标记");
  hit(ui.panel,"合上"); await j.travel("sea"); tick(.1);
  ok(radar.snapshot().map==="sea" && !radar.snapshot().pin && find("portal").length>=2,"跨图清标记、重绘海岸与秘境入口");
  await j.travel("abode");tick(.1);
  ok(find("portal").some(p=>p.n.includes("青云镇")) && !find("foe").length,"洞府清空野怪并标出归山门");
  j.grantGear(s,"w_pojun"); G.RD.remember("gqh","letter0");
  const read=()=>ui.panel.querySelector("[data-codex]").textContent;
  const select=name=>hit(ui.panel.querySelector("[data-codex]"),name);
  G.openMenu("图鉴");
  ok(read().includes("破军庚金剑") && read().includes("如意金箍棒"),"图鉴读入固定与成长神兵");
  select("只看未录");ok(!read().includes("破军庚金剑"),"按收录状态筛选");
  select("功法身法录");
  ok(read().includes("天机困龙阵") && read().includes("九霄雷光遁"),"法术与身法来源");
  select("妖兽首领志");
  ok(read().includes("吞噬蓄力") && /狼王\s*击杀 1/.test(read()) && /野狼\s*击杀 1/.test(read()),"弱点、狼王与野狼独立计数");
  select("红尘回忆录");select("展开全卷");
  ok(ui.panel.textContent.includes("千里情笺"),"全卷展开包含情笺");
  const before=s.memo.length;hit(ui.panel,"回看");close();
  ok(s.memo.length===before && ui.panelOpen,"回放不重复解锁");
  hit(ui.panel,"返回");ok(read().includes("展开全卷"),"回忆录返回原卷");
  await start();j.openMenu("图鉴");select("红尘回忆录");
  ok(read().includes("回忆与情笺 · 0 篇"),"换档不串回忆");
  ui.closePanel();
}
