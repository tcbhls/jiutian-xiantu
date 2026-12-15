import { openZiwei } from "./ziwei-ui.js";
import { makeChart, chartForLine } from "./ziwei-engine.js";
import { setChart } from "./ziwei-save.js";
import { createDestinyQuests } from "./ziwei-quests.js";
import { createStarArts } from "./ziwei-arts.js";
import { LINES, questOf, DESTINY_QUESTS } from "./ziwei-data.js";
import { burning, fit, fate, learnRate } from "./ziwei-bonus.js";
import { calcEquipStats } from "./equip.js";
import { gongfaStats } from "./gongfa.js";

export function createZiwei(G) {
  const quest=createDestinyQuests(G), arts=createStarArts(G);
  let lit=false;
  function reset() { lit=false; quest.reset(); arts.reset(); }
  function newGame(start=async s=>{ await G.begin(s); if(G.S===s) G.save(); }) {
    return openZiwei(G,{mode:"new",onConfirm(chart,name) {
      const s=G.newSave();
      s.name=name;
      setChart(s,chart);
      // 初始气血、灵力按出生局的实际上限取满。
      s.hp=s.mp=9999;
      return start(s);
    }});
  }
  function commit(owner,chart,dev=false) {
    if(owner!==G.S || (!dev && owner.ziwei)) return;
    reset(); setChart(owner,chart);
    G.applyRealm(false); G.EQ.syncSkillBar(); G.checkQuests(); G.refreshHud(); G.save();
    G.ui.toast("本命已定 · "+owner.ziwei.token);
  }
  function patch(reading) {
    const owner=G.S;
    if(!owner.ziwei) openZiwei(G,{mode:"patch",reading,onConfirm:chart=>commit(owner,chart)});
  }
  function devPanel(acts,reopen) {
    const owner=G.S;
    const apply=chart=>{commit(owner,chart,true); reopen();};
    const arrange=()=>openZiwei(G,{mode:"dev",onConfirm:apply});
    let body='<div class="li"><b>天机问命</b><button class="op on" data-zw-dev data-i="'+
      (acts.push(arrange)-1)+'">紫微命盘重排</button></div><p>';
    LINES.forEach((line,i)=>{
      const k=acts.push(()=>apply(chartForLine(line)))-1;
      body+='<button class="op" data-zw-line="'+line+'" data-i="'+k+'">'+
        ["紫微帝星","杀破狼煞","机月天机","红鸾贪狼"][i]+'</button> ';
    });
    return body+"</p>";
  }
  function menu(name,acts,reopen) {
    if(name!=="状态") return "";
    const s=G.S, z=s.ziwei;
    if(!z) return '<p>本命未定 · 可请青云镇的吴瞎子或阿萤免费补盘。</p>';
    const q=questOf(z.destinyLine), job=DESTINY_QUESTS[q];
    const btn=acts.push(()=>openZiwei(G,{mode:"view"}))-1;
    const titles=[s.flags.zwRebel && "逆天改命",s.flags.zwEmperorDone && "潜龙在渊",
      s.flags.zwWolfDone && "孤锋破劫 · 破甲",s.flags.zwStarDone && "星图归位 · 修炼 +10%",
      s.flags.zwPeachDone && "签落三生",burning(s,G.P) && "破釜煞燃"].filter(Boolean);
    let body='<div class="li"><div><b>'+z.token+'</b><br><small>'+job.n+' · '+
      (job.steps[s.q[q]]?.d || "宿命已了")+'</small></div><button class="op on" data-zw-view data-i="'+btn+'">观本命紫微盘</button></div>';
    if(titles.length) body+='<p>'+titles.join("　")+'</p>';
    const sid=G.EQ.curStyleId(), flag="art_"+sid;
    if(fit(s,sid)==="天命极契" && !s.flags[flag]) {
      // 天命者可提前自悟，不代替师门事件或直接完成授业任务。
      const k=acts.push(()=>{
        if(G.S!==s || s.kills<5 || s.flags[flag] || G.EQ.curStyleId()!==sid) return;
        s.flags[flag]=1; G.applyRealm(false); G.EQ.syncSkillBar(); G.save(); G.sfx.level(); reopen();
      })-1;
      body+='<div class="li"><small>天命极契 · 累计斩敌 '+Math.min(5,s.kills)+'/5 可提前自悟当前流派真解</small><button class="op" data-i="'+k+'" '+(s.kills<5?"disabled":"")+'>参悟真解</button></div>';
    }
    return body;
  }
  function update(dt) {
    quest.update(dt); arts.update(dt);
    const now=burning(G.S,G.P);
    if(now && !lit) G.ui.toast("破釜煞燃 · 攻击与攻速 +18%");
    lit=now;
  }
  return {newGame, menu, devPanel, arts, reset, update, spots:quest.spots,
    dialog:(n,r,ops)=>quest.dialog(n,r,ops,patch),
    onKill(f){ arts.onKill(f); quest.onKill(f); },
    makeChart, chartForLine, stats:()=>calcEquipStats(G.S),
    bonuses:()=>fate(G.S), learn:()=>learnRate(G.S),
    skill:id=>gongfaStats(G.S,id,G.EQ.curStyleId())};
}
