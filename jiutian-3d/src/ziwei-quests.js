import { ZIWEI_LINES as defaults } from "./ziwei-defaults.js";
import { ZIWEI_LINES } from "./ziwei-lines.js";
import { DESTINY_QUESTS, LINES, flagOf, questOf } from "./ziwei-data.js";
import { fit } from "./ziwei-bonus.js";
import { timeOf } from "./daytime.js";
import { relOf } from "./relation.js";

const L={...defaults};
for(const lines of [ZIWEI_LINES,globalThis.JT_ZIWEI_LINES]) {
  if(!lines) continue;
  for(const key of Object.keys(defaults)) {
    const v=lines[key];
    if(key==="vows") L[key]={...L[key],...v};
    else if(typeof v==="string" && typeof L[key]==="string" && v) L[key]=v;
    else if(Array.isArray(v) && v.length) {
      L[key]=["wxz","ay","syq","ycs","riddles"].includes(key)?L[key].map((p,i)=>v[i]||p):v;
    }
  }
}
// 对接剧情组独立词典；按场景取词，没有的场景直接读默认剧本。
const story=ZIWEI_LINES.quests || {}, notes=ZIWEI_LINES.npcComments || {};
const emperor=story.sq_zw_emperor || {}, wolf=story.sq_zw_wolf || {};
const star=story.sq_zw_star || {}, peach=story.sq_zw_peach || {};
const text=(v,fallback=[])=>Array.isArray(v) && v.length?v:fallback;
const jobs={
  emperor:["潜龙在渊","紫微龙渊印","b_ziwei_seal"],
  wolf:["孤锋破劫","七杀破军诀 · 永久破甲","gf_zw_qisha"],
  star:["星图归位","斗数借星术 · 修炼效率 +10%","gf_zw_jixing"],
  peach:["签落三生","三生红鸾佩","b_red_luan"]
};
const trials=[
  ["bandit","追煞刀客",390,20],["heisha_hunter","魔渊猎煞使",1850,72],
  ["black_thug","孤狼弃刀客",3200,93],["black_thug","潜龙心魔",3550,91]
];
const chapterBoss=new Set(["boss","ironpuppet","shenmo","siren_gen","tide_avatar","yanmo_boss",
  "syq_boss","lpp_boss","kugu_gen","hanchong_boss","beast_king","licang","blood_lord"]);
const puzzles=[
  ["向对宫借光","再造一颗紫微","以煞星取代"],
  ["斩月为二","取水中倒影","吹熄一岸的灯"],
  ["按图西行","毁图绝因果","先救人，再定归途"]
];

export function createDestinyQuests(G) {
  const {P,ui,fx,sfx,RD}=G;
  let enemy=null, glint=0;
  const line=()=>G.S?.ziwei?.destinyLine;
  const step=()=>G.S?.q[questOf(line())];
  const say=(who,lines,ops)=>ui.talk(who,lines,ops,G.endTalk);
  function advance() {
    G.S.q[questOf(line())]++;
    sfx.quest(); G.checkQuests(); G.save();
  }
  function complete() {
    const s=G.S, key=line(), flag=flagOf(key);
    if(!key || s.flags[flag]) return;
    const [title,text,id]=jobs[key];
    s.q[questOf(key)]="done"; s.flags[flag]=1;
    if(id.startsWith("b_")) G.grantGear(s,id,false);
    else G.EQ.learnGongfa(id);
    G.applyRealm(false); ui.zone(title,"宿命已了 · 得 "+text); sfx.level(); G.checkQuests(); G.refreshHud(); G.save();
  }
  function reset(){
    if(enemy && !enemy.removed && !enemy.dead) G.removeFoe(enemy);
    enemy=null; glint=0;
  }
  function battle(i) {
    if(enemy || G.busy() || G.inDuel()) return;
    const [kind,name,hp,atk]=trials[i];
    const at=G.COMP.safeFollowPoint(P,false);
    const f=G.spawnFoe(-1,[kind,at.x,at.z]);
    enemy=f;
    f.d={...f.d,n:name,elite:1,hp,atk,once:null,respawn:0,countAs:"zw_trial",xp:0,coin:[0,0],drop:[]};
    Object.assign(f,{mhp:hp,hp,state:"chase",cd:1.3,event:"zw:"+line()});
    const label=f.label.e.querySelector("span") || f.label.e.insertBefore(document.createElement("span"),f.label.e.firstChild);
    label.textContent=name;
    P.combat=4; sfx.warn(); ui.zone(name,"宿命试炼 · 离开后可在原地重试");
  }
  function onKill(f) {
    const s=G.S;
    if(s.ziwei && !s.flags.zwRebel && !f.duel && !f.practice && (!f.summoned || f.storyBoss) &&
        !(G.DG.active() && f.kind==="ironpuppet") && chapterBoss.has(f.kind) &&
        fit(s,G.EQ.curStyleId())!=="天命极契") {
      s.flags.zwRebel=1;
      ui.toast("隐藏称号 · 逆天改命　全流派伤害 +5% · 暴击 +3%");
    }
    if(!enemy || enemy!==f) return;
    enemy=null;
    const key=line(), i=step();
    let lines;
    if(key==="wolf" && i<3) {
      advance();
      lines=i===0?text(wolf.wave1_win,["刀穗松了一结 · 赴黄沙城南口。"]):
        text(wolf.wave2_ambush,["最后一结 · 白骨荒漠古道见。"]);
    } else {
      complete();
      const trial=key==="wolf"?wolf.final_duel:emperor.trial_demon;
      lines=[...text(trial).slice(3),...text(story[questOf(key)]?.complete,["劫数已尽，星光散入夜色。"])];
    }
    if(!ui.dlgOpen && !ui.panelOpen && !P.dead) say(f.d.n,lines);
  }
  function answers(i) {
    say("天纪星图",[L.riddles[i]],puzzles[i].map((answer,j)=>[answer,()=>{
      if(j!==i) return say("残卷",L.wrong);
      fx.sparkle(P.x,P.y+1,P.z,0x9edaff,18);
      const lines=text([star.tianji_array2,star.penglai_array,star.tianji_array1][i],L.right);
      if(i===0) complete(); else advance();
      say("残卷",i===0?[...lines,...text(star.complete)]:lines);
    }]));
  }
  const eligible=id=>RD.met(id) && !RD.cold(id);
  function lantern() {
    const choices=RD.roster().filter(eligible).map(id=>[RD.info(id).n,()=>{
      if(!eligible(id)) return;
      G.S.flags.zwPromise=id; advance();
      say(RD.info(id).n,["我收下了。待到蓬莱月上时，带这条签绳到渡口北边来。"]);
    }]);
    if(!choices.length) return ui.toast("先结识一位红颜，或化解冷战再来系签");
    say("三生灯",text(peach.start,L.lamp),[...choices,["且慢",null]]);
  }
  function rendezvous() {
    const s=G.S, id=s.flags.zwPromise;
    if(!RD.catalog().includes(id) || !eligible(id)) { s.q.sq_zw_peach=0; delete s.flags.zwPromise; G.checkQuests(); G.save(); return ui.toast("旧约暂难赴，回青云镇重新系签"); }
    const matches=RD.roster().filter(k=>k!==id && eligible(k));
    const variant=k=>peach.jealousy_variants?.[id+"_"+k] || peach.jealousy_variants?.[k+"_"+id];
    const other=matches.find(variant) || matches[0];
    if(!other) return ui.toast("还需再结识一位红颜，共解此签");
    if(timeOf(s.clock).night<=.5) return ui.toast("月色未至，入夜再来");
    const name=RD.info(id).n, rival=RD.info(other).n;
    const vow=peach.vow_monologue, scene=variant(other);
    const lines=[...text(peach.stone_oracle),...text(vow?.common),vow?.byPartner?.[id] || L.vows[id],
      ...text(scene,[rival+"："+L.rival]).slice(0,scene?3:1)];
    say(name,lines,[
      ["将两签照月，当面说清约定",()=>{
        // 改缘只推知己、倾心；不代玩家定情、改写首契或跳过阿萤治眼。
        const r=relOf(s,id);
        r.stage=Math.max(r.stage,Math.min(2,r.stage+1));
        G.API.fav(id,20); G.API.qy(id,18); G.API.fav(other,6);
        complete(); say(name,[...(scene?scene.slice(3):[L.heal,L.vows[id]]),...text(peach.complete)]);
      }],
      ["把错推给送签人",()=>say(rival,["我问的是你的心意。想明白了，再来这块石头前见我。"])],
      ["容我再想想",null]
    ]);
  }
  function dialog(n,r,ops,patch) {
    const id=n.d.relId || n.id, key=line(), extras=[];
    if(r.end || (r.story && !ops?.some(o=>!o[1]))) return ops;
    if(!key && G.mapId==="town" && (id==="wxz" || id==="ay"))
      extras.push(["请前辈替我起一卦本命紫微盘",()=>patch(notes[id]?.rechart)]);
    if(key && ["wxz","ay","syq","ycs"].includes(id)) {
      if(key==="emperor" && !step() && id==="wxz")
        extras.push(["潜龙竹筹 · 请先生断板",()=>{advance();say("吴瞎子",text(emperor.start,L.emperor));}]);
      if(key==="star" && !step() && ["ay_tj","syq"].includes(n.id))
        extras.push(["合读天纪残页",()=>{advance();say(r.who,text(star.start,L.star));}]);
      extras.push(["请批本命星曜",()=>say(r.who,text(notes[id]?.[key],[L[id][LINES.indexOf(key)]]))]);
      if(G.S.flags.zwRebel && notes[id]?.rebel) extras.push(["问逆天改命",()=>say(r.who,notes[id].rebel)]);
    }
    return extras.length ? [...extras.map(([label,fn])=>[label,()=>{G.endTalk();fn();}]),...(ops?.length?ops:[["告辞",null]])] : ops;
  }
  function spot() {
    const key=line(), i=step();
    if(!key || i==="done" || enemy || G.inDuel() || G.WAR.active() || G.C3.defending() || G.C4.defending()) return;
    const at=DESTINY_QUESTS[questOf(key)].steps[i];
    if(at?.map!==G.mapId || (!i && (key==="emperor"||key==="star"))) return;
    const [x,z]=at.at();
    return {x,z,r:1.65,text:"宿命 · "+["合印问心","揭煞令","解星阵",i?"月下赴约":"系三生签"][LINES.indexOf(key)],fn(){
      if(step()!==i || key!==line() || enemy) return;
      if(P.fly) G.setFly(false);
      if(key==="emperor") {
        if(i===1 || i===2) {
          advance(); say(i===1?"论道古碑":"潜龙残印",i===1?text(emperor.stele_sect,L.stele):text(emperor.stele_tianji,L.seal));
        } else say("潜龙心魔",text(emperor.trial_demon,L.heart).slice(0,3),[["拔剑破执",()=>battle(3)],["暂且退下",null]]);
      } else if(key==="wolf") {
        if(i===1) {
          advance(); say("独眼老七",text(wolf.huangsha_board,["枯骨关外白骨丘，有人等着你。"]));
        } else {
          const round=i===0?0:i-1;
          const lines=[text(wolf.start,L.wolf),["（枯骨关外风沙骤起，魔渊猎手拦住了你的去路。）"],text(wolf.final_duel,L.third).slice(0,3)];
          say(trials[round][1],lines[round],[["迎战",()=>battle(round)],["收起通缉令",null]]);
        }
      } else if(key==="star") answers(i%3);
      else if(i) rendezvous(); else lantern();
    }};
  }
  function update(dt){
    if((glint-=dt)>0) return;
    glint=.55;
    const a=spot();
    if(a && Math.hypot(a.x-P.x,a.z-P.z)<13) fx.sparkle(a.x,G.groundH(a.x,a.z)+.55,a.z,0xf5c574,4);
  }
  return {dialog,reset,onKill,update,spots:()=>{const p=spot();return p?[p]:[];}};
}
