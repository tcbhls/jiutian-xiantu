import { fit } from "./ziwei-bonus.js";
import { ensureMovement, MOVE_ARTS, moveLevel } from "./movement-arts.js";
import { resolveIconUrl } from "./items.js";

const stage = ["未习得","一重 · 初窥","二重 · 小成","三重 · 化境"];
function summary(a) {
  return `${a.dist} 米 · ${a.dur ? a.dur+" 秒" : "瞬移"} · 无敌 ${a.inv} 秒 · 冷却 ${a.cd} 秒 · ${a.charges} 层 · 耗灵 ${a.mp}`;
}
export function artsPage(G, movement, reopen) {
  const { S, MA, EQ } = G, free=G.DEV?.isFree();
  ensureMovement(S);
  const page = movement ? { body:"",acts:[] } : EQ.gongfaPage(() => reopen(false));
  const button = (text,fn,active=false) => {
    const i = page.acts.push(fn)-1;
    return `<button class="op" data-i="${i}"${active ? ' disabled style="color:var(--ac);border-color:currentColor"' : ""}>${text}</button>`;
  };
  const header = '<div class="row">'+button("主动神通 Q/E/U",()=>reopen(false),!movement)+
    button("身法秘术 (空格)",()=>reopen(true),movement)+'</div>';
  page.body = header+page.body;
  if (!movement) return page;
  page.body += `<p>修为 ${S.xp} · 灵石 ${S.coin} · 星陨铁 ${S.bag.star_iron || 0}<br><small>空格 / K 施展 · 身法独立于器灵与主动神通。</small></p>`;
  for (const [id,d] of Object.entries(MOVE_ARTS)) {
    const lv = S.moveArts[id] || 0, a = moveLevel(S,id,lv), next = moveLevel(S,id,lv+1), chosen = S.moveSlot === id;
    page.body += `<div class="li"><img width="40" height="40" alt="" src="${resolveIconUrl(d.icon)}"><div><b>${d.n} · ${stage[lv]}</b>`;
    if (!lv) {
      page.body+=`<br><small>${d.clue}</small></div>`+(free?button("免耗修习",()=>{if(MA.upgrade(id)) reopen(true);}):"")+"</div>";
      continue;
    }
    page.body += `<br><small>${summary(a)}</small><br>${a.desc}`;
    if (next && free) page.body+=`<p><small>下重 → ${summary(next)}<br>${next.desc}<br>调试免耗 · 无需真解与星陨铁</small></p>`;
    else if (next) page.body += `<p><small>下重 → ${summary(next)}<br>${next.desc}<br>需 ${next.xp} 修为 · ${next.coin} 灵石${lv === 2 && d.school ? (fit(S,d.school)==="天命极契"?" · 极契免真解":S.flags["art_"+d.school] ? " · 已悟真解" : " · 对应真解或星陨铁 ×1") : ""}</small></p>`;
    page.body += '<div class="row">'+button(chosen ? "已装备" : "装备",()=>{ if (MA.equip(id)) reopen(true); },chosen);
    if (next) page.body += button("进阶突破",()=>{ if (MA.upgrade(id)) reopen(true); });
    page.body += '</div></div></div>';
  }
  return page;
}
