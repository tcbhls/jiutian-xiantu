// 仙途图鉴：按当前存档与实时注册表编卷。未获条目亦给出处，不复制结算或发奖逻辑。
import { EQUIP, FORGE_RECIPES } from "./equip.js";
import { SPECIAL_WEAPONS } from "./special-weapons.js";
import { RUYI_STAGES } from "./ruyi.js";
import { ITEMS, svgSlotIcon } from "./items.js";
import { GONGFA, LV_NAMES, SCHOOL_NAMES, WEAPON_REQ_NAMES } from "./gongfa-data.js";
import { MOVE_ARTS } from "./movement-arts.js";
import { FOES, SPAWNS } from "./data.js";
import { MAPS } from "./world.js";
import { PEOPLE, ACTIVITIES } from "./red-dust-text.js";
import { clamp, record, owns } from "./runtime.js";

const POSSIBLE={
  w_old_sword:"入世时随身携带。",a_cloth:"初入青云镇。",a_sect_robe:"在山门通过外门考核。",
  w_likun_saber:"南坡劫修营地，击败厉坤。",w_bihai:"赴蓬莱与云裳问剑。",w_wuya_box:"守住季无涯之托，将剑匣交还季小满。",
  w_longhun_staff:"深入黑潮秘境，平定鲲影。",w_zhenhai_gauntlet:"蓬莱东礁，以拳迎浪。",
  w_pojun:"中州抉择中护住地火。",w_shoumen_spear:"回青云镇，见证赵大川守门之战。",
  w_huangsha_blades:"黄沙城外古战场，败枯骨将军。",w_xuelian:"血煞魔渊，追寻祝绯烟的血玉铃。",
  b_jade:"西北山棚，救下负伤的王屠户。",b_shield_disc:"修复柳家遗阵盘。",b_juling_fan:"两丹护脉，替赵大川破关。",
  b_fire_orb:"入夜去青云镇西墙鬼市寻访。",b_thunder_seal:"追查暗账，秉公上报戒律堂。",
  b_taiji_mirror:"循地底龙吟一线，问剑冢守碑人。",b_star_chart:"中州借地火，成周天星斗阵。",
  b_yanqiu_flag:"守护地火，与执念阵师论阵。",b_firefly_lamp:"治愈阿萤的因果眼，与她结契。",
  b_copper_cane:"天工城守住炉火，寻求两全之法。"
};
const COUNTER={
  wolf:"扑咬直进，侧身让过，趁它扑空回击。",alpha:"待狼王跃起再向侧面闪身，先清随行群狼。",
  wolfking:"扑势极快，不宜直退。以残影诱扑，再从侧翼反攻。",cwolf:"用定身截断追逐，别让狼群合围。",
  bandit:"重击能打断蓄力，莫被同伙夹击。",archer:"箭出前会锁定朝向，横移贴身或致盲打断。",
  boss:"跃斩起势即锁定落点；离开红圈，待落地追击。",
  ironpuppet:"近身旋斩范围大，闪出圈外再突入，破甲后速攻。",
  puppetking:"拉开距离可诱出跃斩，留一次身法避开落点。",
  shenmo:"黑潮圈逐一落下，沿场边牵引。生出黑影后用范围技清场。",
  crab:"正面甲壳减伤两成，绕后、破甲或穿透可破壳。",
  eel:"贴身三步内会放电。圈外横移避雷球，放电后再近身。",
  scout_blood:"血影步遁形时无法命中，离开落点，待现身再交神通。",
  tianji_enf:"缚阵和剑气轮换，致盲可破锁定。",heisha_hunter:"避开落镰点；近身防旋斩。",
  siren_gen:"海妖召蟹后再转戟，先出圈再连人带蟹一同击破。",
  tide_avatar:"半血后先潜袭再吞噬。留下一招重击，吞噬蓄力时命中即可打断。",
  fire_crow:"羽袭与俯冲交替，横移躲过俯冲再追。",lava_puppet:"熔甲减伤两成，先破甲或用穿透技。",
  yuwen_guard:"远则横切，近则震炉。骗出横切再退半步。",
  yanmo_boss:"开场有熔岩盾，半血再起盾。用穿透直伤本体，避开连环火柱。",
  syq_boss:"通晓天机困龙阵，开战时敌阵护盾由五百四十降至一百八十。",
  lpp_boss:"地裂锁定方向，侧身避开；贴身后防炉火环震。",
  sand_corpse:"沙尸惧火，火属性招式额外造成四分之一伤害。",
  black_thug:"横切起手快，以重攻击断其蓄势。",tianji_cmd:"金锁与横切轮换，解锁后别沿直线退。",
  kugu_gen:"沙兵成阵时以群攻扫开，近身留意鬼火巨戟的横扫。",
  hanchong_boss:"前半场可致盲断雷剑，半血变招，错开噬魂爪的直线。",
  beast_king:"冲撞会直取城门，横向闪出轨迹，待落点显露再追击。"
};
function gearClue(id,d) {
  const r=FORGE_RECIPES.find(row=>row.id===id);
  if(r) return "锻造 · "+r.coin+" 灵石，"+r.mats.map(([key,n])=>ITEMS[key].n+" ×"+n).join("、");
  return d.src || POSSIBLE[id] || (d.tier>=5?"追查魔渊血阵，守护青云山门。":"循江湖机缘寻访。");
}
function image(src) {
  return src ? '<span class="it-slot"><img class="it-ic" src="'+src+'" alt=""></span>' : svgSlotIcon("book");
}
function equipment(s) {
  const rows=[];
  for(const d of Object.values(RUYI_STAGES)) {
    const unlocked=s.ruyi>=d.stage, last=RUYI_STAGES[d.stage-1]?.nextCost;
    rows.push({group:"如意金箍棒",name:d.n,icon:svgSlotIcon("rod"),unlocked,
      status:unlocked ? "已淬炼" : "待淬炼", small:"第 "+d.stage+" 阶 · "+d.mapName,
      more:[d.d,d.styleDesc,"器灵 · "+d.q.n+" / "+d.e.n,last?.clue || "青云镇锁龙瀑寒潭，探寻顽铁。"]});
  }
  for(const [id,d] of Object.entries(EQUIP)) {
    if(id==="w_ruyi") continue;
    const spirit=SPECIAL_WEAPONS[d.special], unlocked=s.gear.includes(id);
    const more=[d.d,gearClue(id,d)];
    if(spirit) more.push("器灵 · "+spirit.q.n+"："+spirit.q.d,spirit.e.n+"："+spirit.e.d);
    rows.push({group:d.special?"传世神兵":d.slot==="b"?"法宝":"兵甲",name:d.n,icon:svgSlotIcon(d.ic),unlocked,
      status:s.eq[d.slot]===id?"已佩":unlocked?"已得":"未得",small:unlocked?d.d:gearClue(id,d),more});
  }
  return rows;
}
function arts(s) {
  const rows=[];
  for(const [id,d] of Object.entries(MOVE_ARTS)) {
    const lv=s.moveArts[id] || 0;
    rows.push({group:"身法",name:d.n,icon:image(d.icon),unlocked:lv>0,status:LV_NAMES[lv] || "未习",
      small:lv ? d.levels[lv-1].desc : d.clue,more:[d.clue,...d.levels.map(a=>LV_NAMES[a.lv]+" · "+a.dist+" 步 / "+a.cd+" 息 · "+a.desc)]});
  }
  for(const [id,d] of Object.entries(GONGFA)) {
    const lv=s.gf[id] || 0, req=d.reqArtOrWeapon ? "拳套、长枪或体道真解" : WEAPON_REQ_NAMES[d.reqWeapon] || d.genericTag || "通用";
    rows.push({group:SCHOOL_NAMES[d.school] || "奇门通用",name:d.n,icon:image(d.ic),unlocked:lv>0,status:LV_NAMES[lv] || "未习",
      small:lv ? d.d : d.src,more:[req+" · 灵力 "+d.mp+" · 冷却 "+d.cd+" 息",d.d,d.src]});
  }
  return rows;
}

const count=n=>Math.floor(clamp(n,0,1e9));
// 只能切磋而不能击杀的友方不计入击杀图鉴。野狼同名变体归一，精英与另计任务口径拆开。
function bestiary(s) {
  const rows=[], extra=record(s.bestiary)?s.bestiary:{};
  const aliases=Object.entries(FOES).filter(([,d])=>d.countAs && d.n!==FOES[d.countAs]?.n);
  const aliasKills=(id,d)=>Math.max(count(extra[id]),count(s.count[id]),Number(!!(d.once && s.flags[d.once])));
  for(const [id,d] of Object.entries(FOES)) {
    if(d.ai==="duelist" || (d.countAs && d.n===FOES[d.countAs]?.n)) continue;
    const sub=aliases.reduce((sum,[key,a])=>sum+(a.countAs===id ? aliasKills(key,a):0),0);
    const kills=Math.max(0,aliasKills(id,d)-sub), unlocked=kills>0;
    const group=d.boss?"首领":d.elite?"精英":"妖敌";
    const hints=COUNTER[id] || d.weakness || (d.ranged?"以残影分散锁定，贴近后打断蓄力。":d.boss || d.elite ?
      "身法避开红圈，等收招再破甲。破甲时伤害提高一成半。":"重击可截断蓄势，以身法绕后追击。");
    const loot=(d.drop || []).map(([item])=>ITEMS[item]?.n).filter(Boolean);
    const maps=Object.entries(SPAWNS).filter(([,points])=>points.some(([k])=>k===id || (FOES[k]?.countAs===id && d.n===FOES[k]?.n))).map(([map])=>MAPS[map]?.name);
    rows.push({group,name:d.n,status:"击杀 "+kills,unlocked,small:"弱点 · "+hints,
      more:["常态气血 "+d.hp+" · 攻击 "+d.atk, maps.length?"出没 · "+maps.join("、"):d.intro?.[0],
        loot.length?"可得 · "+loot.join("、"):"",d.rage]});
  }
  return rows;
}
function memories(G) {
  const s=G.S;
  return Object.keys(PEOPLE).filter(id=>G.RD.info(id)).map(id=>{
    const info=G.RD.info(id), met=G.RD.met(id), known=s.memo.filter(m=>m.id===id);
    const letters=known.filter(m=>m.key.startsWith("letter")).length;
    const scenes=known.filter(m=>owns(ACTIVITIES,m.key)).length;
    return {group:"红尘",name:info.n,id,unlocked:known.length>0,
      status:met?(known.length+" 篇"):"未识",
      small:met ? `佳期与闲情 ${scenes}/${Object.keys(ACTIVITIES).length} · 情笺 ${letters}/${info.letters.length} · 奇遇 ${known.length-letters-scenes}` : "尚未相逢"};
  });
}
const CHAPTERS=["神兵法宝录","功法身法录","妖兽首领志","红尘回忆录"];
const ORDER=[["传世神兵","如意金箍棒","法宝","兵甲"],["身法"],["首领","精英","妖敌"],["红尘"]];
export function createCodex(G) {
  let owner,chapter=0,group="",filter=0;
  function onKill(f) {
    const s=G.S;
    if(f.duel || f.warrant || !owns(FOES,f.kind) || !FOES[f.kind].countAs) return;
    if(!record(s.bestiary)) s.bestiary={};
    s.bestiary[f.kind]=count(s.bestiary[f.kind])+1;
  }
  function page(reopen) {
    const s=G.S,acts=[];
    if(owner!==s){owner=s;chapter=filter=0;group="";}
    function btn(text,run,selected=false) {
      const k=acts.push(()=>{if(G.S===s)run();})-1;
      return `<button class="op${selected?" on":""}" data-i="${k}">${text}</button>`;
    }
    function show(i,g,f) {
      chapter=i;group=g;filter=f;reopen();
      const scroller=G.ui.panel.querySelector(".body"); if(scroller)scroller.scrollTop=0;
    }
    const rows=[equipment,arts,bestiary,()=>memories(G)][chapter](s);
    const groups=[...new Set([...ORDER[chapter],...rows.map(e=>e.group)])].filter(g=>rows.some(r=>r.group===g));
    let body=`<section data-codex><div class="tabs">${CHAPTERS.map((n,i)=>btn(n,()=>show(i,"",0),i===chapter)).join("")}</div>`;
    if(groups.length>1) body+='<div class="tabs" style="margin-top:.5em">'+["",...groups].map(g=>btn(g || "全部",()=>show(chapter,g,filter),g===group)).join("")+"</div>";
    const subset=rows.filter(r=>!group || r.group===group), got=subset.filter(d=>d.unlocked).length;
    const countLabel=chapter===3?"留有回忆":chapter===2?"已击败":"已收录";
    body+=`<div class="li"><div><b>${countLabel} ${got} / ${subset.length}</b>
      <div style="height:var(--u);margin:.3em 0;background:var(--paper2)"><div style="height:100%;background:var(--ac);width:${Math.round(100*got/(subset.length || 1))}%"></div></div></div>
      ${btn(["只看未录","只看已录","显示全部"][filter],()=>show(chapter,group,(filter+1)%3))}</div>`;
    if(chapter===3) body+=`<div class="li"><div>回忆与情笺 · ${s.memo.length} 篇</div>
      ${btn("展开全卷",()=>G.RD.album(null,()=>G.openMenu("图鉴")))}</div>`;
    for(const g of groups) {
      const visible=subset.filter(r=>r.group===g && (!filter || r.unlocked===(filter===2)));
      if(!visible.length) continue;
      if(!group && groups.length>1)body+=`<div class="row"><span>${g}</span><span>${visible.length} 则</span></div>`;
      for(const r of visible) {
        const heading=`<b>${r.name}</b>　<span class="tag">${r.status}</span>`;
        const extra=r.more?.filter(t=>t && t!==r.small).join("<br>");
        body+=`<div class="li">${r.icon || ""}<div>${extra ? '<details><summary style="cursor:pointer">'+heading+'</summary>'+extra+'</details>':heading}
          <small>${r.small || ""}</small></div>${chapter===3 && r.unlocked ? btn("回看",()=>G.RD.album(r.id,()=>G.openMenu("图鉴"))):""}</div>`;
      }
    }
    if(filter===1 && got===subset.length || filter===2 && !got)body+="<p>此栏暂无条目。</p>";
    return {body:body+"</section>",acts};
  }
  return {page,onKill};
}
