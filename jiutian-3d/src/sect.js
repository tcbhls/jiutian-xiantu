// 宗门（对照文字版 systems/sect.js）：职位、宗门贡献（累计 st / 可用 sc）、任务榜（杂务 / 巡山除妖 / 外派讨伐）、宝库、俸禄。
// 贡献单位 SB = floor(4·1.6^大境界)：炼气 4、筑基 6、金丹 10。一天（游戏内一个昼夜）= 文字版的一个月，十二天为一年。
import { ITEMS, bagAdd, bagCount } from "./items.js";

export const RANKS = [
  { n: "杂役弟子", st: 0, realm: 0, pay: 15, disc: 1, bonus: 0 },
  { n: "外门弟子", st: 30, realm: 1, pay: 60, disc: 1, bonus: 0.06 },
  { n: "内门弟子", st: 150, realm: 5, pay: 200, disc: 0.96, bonus: 0.12, exam: "击败内门试炼傀儡" },
  { n: "亲传弟子", st: 500, realm: 9, pay: 600, disc: 0.92, bonus: 0.18, exam: "过问心路" },
  { n: "执事", st: 1500, realm: 13, pay: 2000, disc: 0.88, bonus: 0.24, exam: "执法堂考官" }
];
export const majorOf = (realm) => (realm <= 4 ? 0 : realm <= 8 ? 1 : realm <= 12 ? 2 : 3);    // 炼气 / 筑基 / 金丹 / 元婴
export const SB = (S) => Math.floor(4 * Math.pow(1.6, majorOf(S.realm)));
export const rankOf = (S) => RANKS[S.sect ? S.sect.rank : 0];
export function sectInit(S) { if (!S.sect) S.sect = { joined: 0, rank: 0, st: 0, sc: 0, board: null, task: null, payDay: 0 }; return S.sect; }

/* ---------- 任务榜：每天刷新三条 ---------- */
export const TASKS = {
  zw_herb:   { type: "杂务", n: "丹房缺药", d: "上交三株青灵草", give: ["herb", 3], mul: 1 },
  zw_iron:   { type: "杂务", n: "上缴铁料", d: "上交两块凡铁（试炼林傀儡掉落）", give: ["iron", 2], mul: 1 },
  zw_sweep:  { type: "杂务", n: "洒扫问剑台", d: "去问剑台中央洒扫一遍", spot: [0, -7, "洒扫"], mul: 1 },
  xs_puppet: { type: "巡山除妖", n: "傀儡失控", d: "试炼林有傀儡失控伤人，击毁五具", kill: ["puppet", 5], mul: 2.5 },
  xs_rat:    { type: "巡山除妖", n: "药圃鼠患", d: "灵药圃又闹灵鼠，驱除五只", kill: ["rat", 5], mul: 2.5 },
  xs_wolf:   { type: "巡山除妖", n: "山下狼踪", d: "青云镇外草甸野狼复聚，清剿六头", kill: ["wolf", 6], mul: 2.5 },
  tf_king:   { type: "外派讨伐", n: "讨伐噬灵狼首", d: "镇外西南草甸出现一头黑潮侵蚀的狼首，前往讨伐", kill: ["wolfking", 1], mul: 6, coin: 80 }
};
export function boardToday(S, day) {
  const sc = sectInit(S);
  if (!sc.board || sc.board.day !== day) {
    const pick = (ids) => ids[(day * 7 + ids.length * 3 + S.kills) % ids.length];
    sc.board = { day, offers: [pick(["zw_herb", "zw_iron", "zw_sweep"]), pick(["xs_puppet", "xs_rat", "xs_wolf"]), "tf_king"] };
  }
  return sc.board.offers;
}
export function taskProgress(S) {
  const t = S.sect && S.sect.task; if (!t) return null;
  const T = TASKS[t.id];
  if (T.kill) { const have = (S.count[T.kill[0]] || 0) - t.base; return { T, have: Math.min(T.kill[1], have), need: T.kill[1], ok: have >= T.kill[1] }; }
  if (T.give) { const have = bagCount(S, T.give[0]); return { T, have: Math.min(T.give[1], have), need: T.give[1], ok: have >= T.give[1] }; }
  return { T, have: t.done ? 1 : 0, need: 1, ok: !!t.done };
}
export function acceptTask(S, id) { const sc = sectInit(S); const T = TASKS[id]; sc.task = { id, base: T.kill ? (S.count[T.kill[0]] || 0) : 0, done: 0 }; return T; }
/** 交付：返回 { contrib, coin } 或 null */
export function submitTask(S, lvCoin) {
  const p = taskProgress(S); if (!p || !p.ok) return null;
  const sc = S.sect, T = p.T;
  if (T.give) bagAdd(S, T.give[0], -T.give[1]);
  const contrib = Math.round(SB(S) * T.mul), coin = (T.coin || 0) + 10 + lvCoin;
  sc.st += contrib; sc.sc += contrib; sc.task = null;
  return { contrib, coin, T };
}

/* ---------- 宝库（花可用贡献，需达到职位） ---------- */
export const TREASURY = [
  { id: "pot", price: (S) => SB(S), rank: 0 },
  { id: "peiyuan", price: (S) => 2 * SB(S), rank: 0 },
  { id: "jiling", price: (S) => SB(S) + 2, rank: 1 },
  { id: "flyBook", price: () => 30, rank: 1, once: "fly" },
  { id: "pojing", price: (S) => 6 * SB(S), rank: 2 },
  { id: "leiBook", price: () => 300, rank: 3, once: "gotS3" }
];
export function salaryDue(S, day) {
  const sc = S.sect; if (!sc || !sc.joined) return 0;
  const years = Math.min(3, Math.floor((day - sc.payDay) / 12));
  return years > 0 ? years * RANKS[sc.rank].pay : 0;
}
