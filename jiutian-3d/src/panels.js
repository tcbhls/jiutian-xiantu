// 宗门与丹房交互面板（自 main.js 拆出，保持主入口文件精炼清晰）
import { ITEMS, bagAdd, bagCount, RECIPES, alcChance, alcLevel, itemIcon, svgSlotIcon } from "./items.js";
import { RANKS, SB, rankOf, sectInit, boardToday, taskProgress, acceptTask, submitTask, TREASURY, TASKS } from "./sect.js";
import { GONGFA, SCHOOL_NAMES, WEAPON_REQ_NAMES } from "./gongfa.js";

export function createPanels(G) {
  function openBoard() {
    const S = G.S, sc = sectInit(S), p = taskProgress(S), acts = [];
    let body = `<div class="row"><span>${rankOf(S).n}</span><span>累计贡献 ${sc.st} · 可用 ${sc.sc}</span></div><p><small>杂务 1 份、巡山除妖 2.5 份、外派讨伐 6 份贡献（当前每份 ${SB(S)}）。榜单每日一换，同时只能接一件。</small></p>`;
    if (p) {
      body += `<div class="li"><div><b>${p.T.type} · ${p.T.n}</b><br><small>${p.T.d}（${p.have}/${p.need}）</small></div></div>`;
      acts.push(() => { const r = submitTask(S, 4 * S.realm); if (!r) return G.ui.toast("还没办完"); S.coin += r.coin; G.sfx.quest(); G.sfx.coin(); G.ui.toast(`交付 · ${r.T.n}：贡献 +${r.contrib} · 灵石 +${r.coin}`); G.checkQuests(); G.refreshHud(); G.save(); openBoard(); });
      acts.push(() => { S.sect.task = null; G.ui.toast("放弃了任务"); G.checkQuests(); openBoard(); });
      body += `<p style="margin-top:1em"><button class="op${p.ok ? "" : " dis"}" data-i="0">交付</button> <button class="op" data-i="1">放弃</button></p>`;
    } else {
      boardToday(S, G.today()).forEach((id, k) => {
        const T = TASKS[id]; acts.push(() => { acceptTask(S, id); G.ui.toast("接取 · " + T.n); G.sfx.quest(); G.checkQuests(); G.save(); openBoard(); });
        body += `<div class="li"><div><b>${T.type} · ${T.n}</b><br><small>${T.d} · 贡献 ${Math.round(SB(S) * T.mul)}${T.coin ? " · 灵石 " + T.coin : ""}</small></div><button class="op" data-i="${k}">接取</button></div>`;
      });
    }
    G.ui.openPanel("宗门任务榜", body, [["合上", () => G.ui.closePanel()]], null, acts);
  }

  function openTreasury() {
    const S = G.S, sc = sectInit(S), acts = [], free=G.DEV?.isFree();
    function pay(cost,rank=0) {
      if (S!==G.S) return false;
      if (G.DEV?.isFree()) return true;
      if (sc.rank<rank || sc.sc<cost) { G.ui.toast("职位或可用贡献不足"); return false; }
      sc.sc-=cost; return true;
    }
    let body = `<div class="row"><span>${rankOf(S).n}</span><span>可用贡献 ${sc.sc}</span></div>`;
    TREASURY.forEach((t, k) => {
      const it = ITEMS[t.id], price = t.price(S), owned = t.once && S.flags[t.once], lock = !free && sc.rank < t.rank;
      acts.push(() => {
        if ((t.once && S.flags[t.once]) || !pay(price,t.rank)) return;
        G.sfx.coin();
        if (t.id === "flyBook") { S.flags.fly = 1; G.ui.zone("习得 ·《御剑术·驭空篇》", "V 键 / 右上「御剑」按钮起飞 · 菜单「远行」可御剑往返各地"); }
        else if (t.id === "leiBook") G.API.learn("s3");
        else { bagAdd(S, t.id, 1); G.ui.toast(`兑换 ${it.n}`); }
        G.refreshHud(); G.save(); openTreasury();
      });
      body += `<div class="li">${itemIcon(t.id)}<div><b>${it.n}</b>${lock ? ` <span class="tag">需${RANKS[t.rank].n}</span>` : ""}<br><small>${it.d}</small></div><button class="op${owned || lock ? " dis" : ""}" data-i="${k}">${owned ? "已习得" : free?"免耗兑换":price + " 贡献"}</button></div>`;
    });
    body += `<p style="margin-top:.8em"><b class="tag">藏经阁外传功法（兵刃专精与通用医阵）</b></p>`;
    for (const [gid, cost, rReq] of [["gf_sword_frost", 65, 1], ["gf_saber_spin", 65, 1], ["gf_mage_fire", 65, 1], ["gf_mage_wood", 50, 1]]) {
      const gd = GONGFA[gid], owned = !!(S.gf && S.gf[gid]), lock = !free && sc.rank < rReq, k = acts.length;
      const reqTag = gd.reqWeapon ? WEAPON_REQ_NAMES[gd.reqWeapon] : (gd.genericTag || "通用");
      acts.push(() => {
        if (S.gf[gid] || !pay(cost,rReq)) return;
        G.EQ.learnGongfa(gid); G.save(); openTreasury();
      });
      body += `<div class="li">${svgSlotIcon("book")}<div><b>《${gd.n}》</b> <small>[${SCHOOL_NAMES[gd.school]} · ${reqTag}]</small><br><small>${gd.d}</small></div><button class="op${owned || lock ? " dis" : ""}" data-i="${k}">${owned ? "已领悟" : free?"免耗兑换":cost + " 贡献"}</button></div>`;
    }
    if (!S.moveArts.ma_cloud) {
      const k = acts.push(() => {
        if (S.moveArts.ma_cloud) return;
        if (!pay(65)) return;
        S.moveArts.ma_cloud = 1;
        G.sfx.level(); G.ui.toast("习得身法 · 踏雪流云步"); G.save(); openTreasury();
      }) - 1;
      body += `<div class="li"><div><b>身法 · 踏雪流云步</b><br><small>${free?"免耗":"65 贡献"} · 穿敌留霜</small></div><button class="op" data-i="${k}">兑换</button></div>`;
    }
    G.ui.openPanel("青云宝库", body, [["离开", () => G.ui.closePanel()]], null, acts);
  }

  function openAlchemy() {
    const S = G.S, P = G.P, acts = [], free=G.DEV?.isFree();
    let body = `<p>丹术 ${alcLevel(S)} 级${S.flags.recipe ? " · 丹方笔记" : ""}${S.flags.recipe2 ? " · 九转控火" : ""}。${free?"调试免耗 · 全部丹方必成":"同阶灵草开炉，炸炉返还灵草一株。"}</p>`;
    RECIPES.forEach((r, k) => {
      const have = bagCount(S, r.herb), lock = !free && (r.alc || 0) > alcLevel(S), core = r.core ? bagCount(S, r.core) : 1, ch = free?100:Math.round(alcChance(S, r) * 100);
      acts.push(() => {
        if (G.S!==S) return;
        const skip=G.DEV?.isFree();
        if (!skip) {
          if ((r.alc||0)>alcLevel(S) || bagCount(S,r.herb)<r.cost || (r.core && !bagCount(S,r.core))) return;
          bagAdd(S,r.herb,-r.cost);
          if (r.core) bagAdd(S,r.core,-1);
        }
        S.alc=(S.alc||0)+6;
        if (skip || Math.random()<alcChance(S,r)) { bagAdd(S, r.id, 1); G.sfx.quest(); G.sfx.level(); G.ui.toast(`成丹 · ${r.n}`); G.fx.alchemySuccess(P.x, P.y, P.z); G.gfx.shake = Math.max(G.gfx.shake, 0.18); }
        else { bagAdd(S, r.herb, 1); G.sfx.die(); G.sfx.boom(); G.ui.toast("炸炉了……返还灵草一株"); G.fx.alchemyExplode(P.x, P.y, P.z); G.gfx.shake = Math.max(G.gfx.shake, 0.45); }
        G.checkQuests(); G.save(); openAlchemy();
      });
      body += `<div class="li">${itemIcon(r.id)}<div><b>${r.n}</b>${lock ? ` <span class="tag">需丹术 ${r.alc} 级</span>` : ""}<br><small>${ITEMS[r.herb].n} ${have}/${r.cost}${r.core ? ` · ${ITEMS[r.core].n} ${core}/1` : ""} · ${free?"必成":"成丹约"} ${ch}%</small></div><button class="op${!free && (lock || have < r.cost || !core) ? " dis" : ""}" data-i="${k}">开炉</button></div>`;
    });
    G.ui.openPanel("丹房 · 炼丹", body, [["熄火", () => G.ui.closePanel()]], null, acts);
  }

  return { openBoard, openTreasury, openAlchemy };
}
