import { addForgeXp } from "./ziwei-bonus.js";
// 面板与回调共用配方表。神兵谱也占一个动作位，不能直接使用配方下标。
import { ITEMS, bagCount, bagAdd, svgSlotIcon, coinIcon } from "./items.js";
import { RUYI_STAGES, ruyiStage, openRuyiPanel } from "./ruyi.js";

export const FORGE_RECIPES = [
  { id: "w_qingfeng",     coin: 45,  mats: [["iron", 2]] },
  { id: "w_wood_saber",   coin: 45,  mats: [["iron", 2]] },
  { id: "w_zhu_gourd",    coin: 55,  mats: [["copper", 1], ["wine", 1]] },
  { id: "w_peach_staff",  coin: 50,  mats: [["copper", 1], ["herb", 2]] },
  { id: "w_wraps",        coin: 40,  mats: [["herb", 2], ["iron", 1]] },
  { id: "a_hunt_armor",   coin: 55,  mats: [["core1", 1], ["iron", 1]] },
  { id: "a_iron_armor",   coin: 120, mats: [["iron", 4], ["copper", 2]] },
  { id: "w_chitong_saber",coin: 140, mats: [["copper", 3], ["iron", 2], ["core1", 1]] },
  { id: "w_iron_fist",    coin: 135, mats: [["iron", 4], ["core1", 1]] },
  { id: "w_hanyu",        coin: 180, mats: [["iceiron", 2], ["iron", 2], ["core1", 1]] },
  { id: "w_zijin_gourd",  coin: 210, mats: [["iceiron", 2], ["copper", 2], ["core2", 1]] },
  { id: "w_fuchen",       coin: 190, mats: [["iceiron", 2], ["redherb", 2]] },
  { id: "w_leizhu",       coin: 230, mats: [["iceiron", 2], ["copper", 2], ["core2", 1]] },
  { id: "w_jingang",      coin: 220, mats: [["iceiron", 2], ["iron", 3], ["core2", 1]] },
  { id: "a_zixiao_robe",  coin: 200, mats: [["redherb", 3], ["core2", 1]] },
  { id: "w_qingming",     coin: 320, mats: [["iceiron", 4], ["core2", 2]] },
  { id: "a_zhenyue",      coin: 340, mats: [["iceiron", 4], ["iron", 4], ["core2", 2]] }
];

export function openSmithy(G,EQUIP,styleForWeapon) {
  const S = G.S, acts = [], free=G.DEV?.isFree();
  const disc = S.sect && S.sect.joined ? (S.sect.rank >= 2 ? 0.92 : 0.96) : 1;
  let body = `<div class="row"><span>${coinIcon()} 灵石 ${S.coin}</span><span>凡铁 ${bagCount(S, "iron")} · 赤铜 ${bagCount(S, "copper")} · 寒冰铁 ${bagCount(S, "iceiron")}</span></div>`
    + `<p><small>打造不同兵器可切换六种截然不同的普攻路线，主动技能可在菜单「功法」页跨流派自由搭配。</small></p>`;
  if (S.ruyi >= 1) {
    const curR = RUYI_STAGES[ruyiStage(S)], rk = acts.length;
    acts.push(() => openRuyiPanel(G));
    body += `<div class="li">${svgSlotIcon("rod")}<div><b>本命神兵淬炼 · ${curR.n}（第 ${curR.stage} 阶）</b><br><small>以各章专属奇物重铸进化，蜕变外观、普攻与器灵神通</small></div><button class="op" data-i="${rk}">神兵淬炼</button></div>`;
  }
  FORGE_RECIPES.forEach(r => {
    const k=acts.length;
    const it = EQUIP[r.id], owned = S.gear.includes(r.id), cost = Math.round(r.coin * disc);
    const matStr = r.mats.map(([m, n]) => `${ITEMS[m].n} ${bagCount(S, m)}/${n}`).join(" · ");
    const ok = free || (!owned && S.coin >= cost && r.mats.every(([m, n]) => bagCount(S, m) >= n));
    acts.push(() => {
      if (G.S!==S) return;
      if (!G.DEV?.isFree()) {
        if (S.gear.includes(r.id)) return;
        if (S.coin < cost) return G.ui.toast("灵石不足");
        for (const [m,n] of r.mats) if (bagCount(S,m)<n) return G.ui.toast("缺少 "+ITEMS[m].n);
        S.coin-=cost;
        for (const [m,n] of r.mats) bagAdd(S,m,-n);
      }
      addForgeXp(S);
      G.grantGear(S, r.id, true);
      G.sfx.quest(); G.sfx.level(); G.fx.alchemySuccess(G.P.x, G.P.y, G.P.z);
      G.onEquipChange();
      G.ui.toast(`锻成并装备 · ${it.n}`);
      G.EQ.openForge();
    });
    const tag = it.style ? ` <span class="tag">[${styleForWeapon(r.id).n}]</span>` : ` <span class="tag">[护具]</span>`;
    body += `<div class="li">${svgSlotIcon(it.ic)}<div><b>${it.n}</b>${tag}<br><small>${it.d}<br>${free?"调试免耗 · 成品直接装备":`所需：${matStr} · ${cost} 灵石`}</small></div><button class="op${ok ? "" : " dis"}" data-i="${k}">${owned && !free ? "已拥有" : "锻造"}</button></div>`;
  });
  G.ui.openPanel("王记铁铺 · 百兵锻造", body, [["离开炉台", () => G.ui.closePanel()]], null, acts);
}
