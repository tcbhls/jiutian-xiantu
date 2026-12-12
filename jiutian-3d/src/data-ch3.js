// 第三章 · 东海蓬莱（骨架）：境界扩展到金丹、东海望潮镇的人物与开篇任务。正式内容按《第三章设计案》逐步填充。
// 约定：第三章所有任务 id 以 c3 开头；人物 map 为 "sea"（望潮镇）或之后新增的 "penglai"（蓬莱岛）、"abyss"（幽冥海礁秘境）。
import { SEA } from "./map-sea.js";

const q = (S, id) => S.q[id];

/* ---------- 金丹四阶（结丹须在打坐处手动冲关，见 main.js 的 tryBreakthrough；圆满之后是元婴，第四章） ---------- */
export const REALMS3 = [
  { n: "金丹初期", hp: 600, mp: 250, atk: 74, need: 1300 },
  { n: "金丹中期", hp: 680, mp: 280, atk: 84, need: 1600 },
  { n: "金丹后期", hp: 760, mp: 310, atk: 94, need: 2000 },
  { n: "金丹圆满", hp: 850, mp: 340, atk: 104, need: 2500, gate: "元婴" }
];
/** 大境界关口：哪一章开放（未开放时修为停在瓶颈）。key 是 REALMS 里 gate 的名字 */
export const GATES = { 金丹: (S) => !!S.flags.chapter2, 元婴: () => false };

/* ---------- 敌人（第三章：海妖、黑潮造物；模型待做，先留空表） ---------- */
export const FOES3 = {};
export const SPAWNS3 = { sea: [] };
export const CHESTS3 = [];

/* ---------- 人物 ---------- */
export const NPCS3 = {
  scr: { map: "sea", n: "守祠人", tt: "海神祠", look: "wxz", x: 3.4, z: -16.2, face: -0.4, like: "g" }
};

/* ---------- 任务 ---------- */
export const QUESTS3 = {
  c3m1: { n: "东海来信", ch: 3, steps: [
    { d: "习得《御剑术·驭空篇》后，打开菜单「远行」，御剑飞往东海望潮镇", at: () => [SEA.LAND.x, SEA.LAND.z], map: "sea", done: (S) => !!S.flags.seaArrived },
    { d: "去海神祠拜访守祠人", at: () => [3.4, -16.2], map: "sea" }
  ] }
};

/* ---------- 对话 ---------- */
export const TALK3 = {
  scr(S, A) {
    const who = "守祠人";
    if (q(S, "c3m1") === 1) return { who, lines: ["（老人拄着竹杖，望着海面）青云来的？蓬莱的信使三天前就到了，等的就是你。", "可这几天潮水不对——退潮时，灵礁那边露出一圈从没见过的石阶，夜里还有紫光。", "蓬莱的船要等潮平了才敢靠岸。你先在镇上住下吧。", "【第三章「东海 · 蓬莱」筹备中】\n眼下可以：在海神祠前打坐冲击金丹、四处走走。"], end: () => { A.done("c3m1"); A.fav("scr", 3); } };
    return { who, lines: [S.realm >= 9 ? "（他眯眼打量你）金丹了？好，好。海上的事，就靠你们年轻人了。" : "海神祠前灵气最足。要结丹，就在这儿坐下。"] };
  }
};
