// 击杀掉落与首杀授艺集中结算。任务、实体清理和复活时钟仍由主循环处理。
import { bagAdd, bagCount, ITEMS } from "./items.js";
import { coinYield } from "./ziwei-bonus.js";
import { rnd } from "./runtime.js";

export function awardKill(G,f) {
  const {S,ui,sfx,EQ,gainXp,grantGear}=G;
  S.kills++; const key = f.d.countAs || f.kind; S.count[key] = (S.count[key] || 0) + 1;
  const coin = coinYield(S,rnd(f.d.coin[0], f.d.coin[1])); if (coin) { S.coin += coin; ui.float("+" + coin + " 灵石", { x: f.x, y: f.a.root.position.y + 1.4, z: f.z }, "info"); sfx.coin(); }
  gainXp(f.d.xp);
  if (Math.random() < (f.d.elite || f.d.boss ? 1 : 0.14)) { S.pot++; ui.toast("拾得回春丹"); }
  for (const [id, p] of f.d.drop || []) if (Math.random() < p * G.BOARD.dropMul()) { bagAdd(S, id, 1); ui.toast("拾得 " + ITEMS[id].n); }
  if (f.kind === "boss") {
    if (grantGear(S, "w_likun_saber", false)) ui.toast("夺得神兵 · 【凶兵·黑鳞断岳刀】（菜单「装备」可换刀修）");
    EQ.learnGongfa("gf_saber_blood");
    if (!S.flags.gotRuyiMat1 && !bagCount(S, "ruyi_mat1")) { S.flags.gotRuyiMat1 = 1; bagAdd(S, "ruyi_mat1", 1); ui.toast("夺得奇物 · 【赤阳地火精】（可找石小锤升阶如意神棒）"); }
  }
  if (f.kind === "ironpuppet") {
    if (grantGear(S, "w_iron_fist", false)) ui.toast("拾得重兵 · 【玄铁重拳套】（菜单「装备」可换体修）");
    if (!S.flags.gotRuyiMat2 && !bagCount(S, "ruyi_mat2")) { S.flags.gotRuyiMat2 = 1; bagAdd(S, "ruyi_mat2", 1); ui.toast("核心析出 · 【剑冢龙煞金髓】（可找石小锤觉醒三阶如意金箍棒！）"); }
  }
  if (f.kind === "shenmo") {
    bagAdd(S, "iceiron", 2); ui.toast("拾得 寒冰铁 ×2");
    if (!S.flags.gotRuyiMat2 && !bagCount(S, "ruyi_mat2")) { S.flags.gotRuyiMat2 = 1; bagAdd(S, "ruyi_mat2", 1); ui.toast("获奇物 · 【剑冢龙煞金髓】"); }
  }
  if (f.d.once) S.flags[f.d.once] = 1;
}
