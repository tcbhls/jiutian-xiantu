// 走同一选择与结算入口，定向覆盖低概率事件和跨档因果。
export async function events({j,G,P,start,ui,ok,go,close,choose}) {
  const e=G.WE, prior={...e.rates};
  let s=await start({coin:999,pot:4,herb:5,bag:{wine:2,jiling:1,redherb:1,iron:2}});
  try {
    e.setRate("story",0); ok(!e.open("cave"),"关闭不弹奇遇");
    e.setRate("story",2); e.setRate("love",0);
    ui.openPanel("主线", "", []); ok(!e.open("star"),"面板不打断"); ui.closePanel();
    ui.talk("旁白",["主线"]); ok(!e.open("star"),"剧情不打断"); close();
    const f=G.spawnFoe(-1,["yanmo_boss",1,4]); f.state="wind";
    ok(!e.open("star"),"首领蓄力不打断"); G.removeFoe(f);
    go(0,2); ok(e.open("hermit"),"重伤散修"); choose("赠回春丹");
    ok(s.pot===3 && s.encounters.pending.length===1 && !e.settle(),"救人扣丹，报恩尚早");
    s.clock+=3*480; await j.begin(JSON.parse(JSON.stringify(s))); s=j.S;
    ok(e.settle() && s.bag.pojing===1 && !s.encounters.pending.length,"隔档飞剑报恩"); close();
    ok(e.choose("hermit",1) && s.encounters.evil===5,"夺袋入煞");
    s.clock+=2*480; ok(e.settle(),"旧债上门");
    const enemy=j.foes.find(f=>f.event==="we:chase");
    ok(enemy && !e.safe(),"复仇追击中阻止重入"); G.killFoe(enemy); P.combat=0;
    ok(!s.encounters.pursuer,"寻仇完结");
    ok(e.open("star"),"陨星事件"); choose("追迹");
    const point=e.spots()[0]; point.fn(); point.fn();
    ok(s.bag.star_iron===1 && !e.spots().length,"陨星不可重复领取");
    s.clock+=480; e.choose("star",0); s.clock+=26; e.update(.4);
    ok(!e.spots().length && !s.encounters.star,"陨铁限时消散");
    ok(e.keys.length===16,"江湖十六奇遇");
    for (const k of e.keys) {
      s.clock+=480;
      ok(e.choose(k,0) && !e.choose(k,0),k+" 选择生效、当日不重复");
    }
    s=await start({encounters:{pending:[null,{key:"constructor",due:1}],star:{x:NaN},evil:-100}});
    ok(!s.encounters.pending.length && !s.encounters.star && !s.encounters.evil,"坏档奇遇校正");
    j.openMenu("设置"); ok(ui.panel.textContent.includes("红颜偶遇") && ui.panel.textContent.includes("江湖奇遇"),"独立频率开关");
    ui.closePanel();
  } finally { for(const k of Object.keys(prior)) e.setRate(k,prior[k]); }
}
