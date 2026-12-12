// 成就录（对照文字版 jt22-achievements）：里程碑达成时提示，到菜单「成就」手动领奖。
// 只保留 修行 / 战斗 / 技艺 / 江湖 四类。S.achSeen 记录已提示，S.ach 记录已领取。
import { bagAdd, ITEMS } from "./items.js";

const rel = (S, k) => Object.values(S.rel || {}).some((r) => r.stage >= k);
export const ACH = [
  { k: "qi", c: "修行", n: "引气入体", d: "踏入炼气期", chk: (S) => S.realm >= 1, g: 50 },
  { k: "zj", c: "修行", n: "筑基", d: "修为达到筑基初期", chk: (S) => S.realm >= 5, g: 300 },
  { k: "zjy", c: "修行", n: "筑基圆满", d: "修为达到筑基圆满", chk: (S) => S.realm >= 8, g: 500, item: ["pojing", 1] },
  { k: "jd", c: "修行", n: "结丹", d: "冲关成功，凝成金丹", chk: (S) => S.realm >= 9, g: 1000 },
  { k: "master", c: "修行", n: "得遇明师", d: "拜清虚真人为师", chk: (S) => !!S.flags.master, g: 100 },
  { k: "lei", c: "修行", n: "雷法初成", d: "习得《五雷咒》", chk: (S) => !!S.flags.gotS3, g: 100 },
  { k: "k1", c: "战斗", n: "初试锋芒", d: "斩敌 1", chk: (S) => S.kills >= 1, g: 20 },
  { k: "k30", c: "战斗", n: "魔渊杀神·初", d: "斩敌 30", chk: (S) => S.kills >= 30, g: 100 },
  { k: "k200", c: "战斗", n: "斩敌两百", d: "斩敌 200", chk: (S) => S.kills >= 200, g: 400 },
  { k: "k1000", c: "战斗", n: "千人斩", d: "斩敌 1000", chk: (S) => S.kills >= 1000, g: 1500 },
  { k: "likun", c: "战斗", n: "南坡平寇", d: "击败劫修首领厉坤", chk: (S) => !!S.flags.bossDead, g: 150 },
  { k: "duel", c: "战斗", n: "问剑台", d: "切磋胜过秦烈", chk: (S) => !!S.flags.duelWon, g: 80 },
  { k: "shenmo", c: "战斗", n: "剑冢破潮", d: "击败黑鳞附体的沈墨", chk: (S) => !!S.flags.smDead, g: 300 },
  { k: "dg1", c: "战斗", n: "初探秘境", d: "通关任意秘境一次", chk: (S) => (S.dg && S.dg.clears) >= 1, g: 200 },
  { k: "dg10", c: "战斗", n: "秘境常客", d: "通关秘境十次", chk: (S) => (S.dg && S.dg.clears) >= 10, g: 800 },
  { k: "tide", c: "战斗", n: "镇潮", d: "击败黑潮秘境深处的黑潮化身", chk: (S) => !!S.flags.tideBoss, g: 600 },
  { k: "alc1", c: "技艺", n: "初开丹炉", d: "炼成第一炉丹", chk: (S) => (S.alc || 0) > 0, g: 30 },
  { k: "alc2", c: "技艺", n: "丹道小成", d: "丹术达到 2 级", chk: (S) => (S.alc || 0) >= 24, g: 150 },
  { k: "alc4", c: "技艺", n: "丹道宗师", d: "丹术达到 4 级", chk: (S) => (S.alc || 0) >= 96, g: 500 },
  { k: "frg1", c: "技艺", n: "初试炉锤", d: "在铁匠铺锻造一件兵甲", chk: (S) => (S.frg || 0) >= 1, g: 60 },
  { k: "gear6", c: "技艺", n: "武库充盈", d: "收集 6 件以上不同兵甲或法器", chk: (S) => (S.gear || []).length >= 6, g: 220 },
  { k: "dk1", c: "江湖", n: "地底镇龙", d: "揭开青云镇与剑冢三百年锁龙暗线", chk: (S) => S.q && S.q.dk1 === "done", g: 300 },
  { k: "dk2", c: "江湖", n: "暗账水落", d: "查明外门与丹房暗账风波", chk: (S) => S.q && S.q.dk2 === "done", g: 240 },
  { k: "fly", c: "技艺", n: "驭空", d: "学会御剑飞行", chk: (S) => !!S.flags.fly, g: 100 },
  { k: "sect", c: "江湖", n: "拜入青云", d: "成为青云外门弟子", chk: (S) => !!(S.sect && S.sect.joined), g: 50 },
  { k: "inner", c: "江湖", n: "内门弟子", d: "晋升内门", chk: (S) => !!(S.sect && S.sect.rank >= 2), g: 200 },
  { k: "st500", c: "江湖", n: "宗门柱石", d: "累计宗门贡献 500", chk: (S) => !!(S.sect && S.sect.st >= 500), g: 300 },
  { k: "pet1", c: "江湖", n: "初识灵兽", d: "收服第一只灵兽", chk: (S) => (S.pets || []).length >= 1, g: 80 },
  { k: "petevo", c: "江湖", n: "灵兽化形", d: "让一只灵兽进化", chk: (S) => (S.pets || []).some((p) => p.stage >= 1), g: 200 },
  { k: "pet5", c: "江湖", n: "万妖之友", d: "养满五只灵兽", chk: (S) => (S.pets || []).length >= 5, g: 500 },
  { k: "comp", c: "江湖", n: "结伴同游", d: "第一次邀人同游", chk: (S) => !!S.flags.compUsed, g: 80 },
  { k: "zhiji", c: "江湖", n: "知己", d: "与人结为知己", chk: (S) => rel(S, 1), g: 100 },
  { k: "daolv", c: "江湖", n: "道侣", d: "与人结为道侣", chk: (S) => !!S.flags.daolv, g: 500 },
  { k: "moni", c: "江湖", n: "莫逆之交", d: "与任一人好感达到 90", chk: (S) => Object.values(S.fav || {}).some((v) => v >= 90), g: 200 },
  { k: "sea", c: "江湖", n: "东渡", d: "御剑抵达东海望潮镇", chk: (S) => !!S.flags.seaArrived, g: 100 },
  { k: "rich", c: "江湖", n: "富甲一方", d: "身上灵石达到 3000", chk: (S) => S.coin >= 3000, g: 200 }
];

export function createAchieve(G) {
  let t = 0;
  function update(dt) {
    const S = G.S; if (!S) return; t -= dt; if (t > 0) return; t = 2;
    S.achSeen = S.achSeen || {};
    for (const a of ACH) if (!S.achSeen[a.k] && a.chk(S)) { S.achSeen[a.k] = 1; G.ui.toast(`成就达成 · ${a.n}（菜单「成就」领奖）`); G.sfx.quest(); }
  }
  const pending = () => { const S = G.S; return ACH.filter((a) => S.achSeen && S.achSeen[a.k] && !(S.ach && S.ach[a.k])).length; };
  function menuPage(reopen) {
    const S = G.S, acts = []; S.ach = S.ach || {}; S.achSeen = S.achSeen || {};
    const done = ACH.filter((a) => S.achSeen[a.k]).length;
    let body = `<p>已达成 ${done} / ${ACH.length}</p>`;
    for (const c of ["修行", "战斗", "技艺", "江湖"]) {
      body += `<p style="margin-top:.6em"><b class="tag">${c}</b></p>`;
      for (const a of ACH.filter((x) => x.c === c)) {
        const seen = !!S.achSeen[a.k], got = !!S.ach[a.k], k = acts.length;
        acts.push(() => { if (!seen || got) return; S.ach[a.k] = 1; S.coin += a.g; if (a.item) bagAdd(S, a.item[0], a.item[1]); G.sfx.coin(); G.ui.toast(`领取 · ${a.n}：灵石 +${a.g}${a.item ? ` · ${ITEMS[a.item[0]].n}×${a.item[1]}` : ""}`); G.refreshHud(); G.save(); reopen(); });
        body += `<div class="li"><div><b style="${seen ? "" : "color:#9a8f7a"}">${a.n}</b><br><small>${a.d} · 灵石 ${a.g}${a.item ? ` · ${ITEMS[a.item[0]].n}` : ""}</small></div><button class="op${seen && !got ? "" : " dis"}" data-i="${k}">${got ? "已领" : seen ? "领取" : "未达成"}</button></div>`;
      }
    }
    return { body, acts };
  }
  return { update, menuPage, pending };
}
