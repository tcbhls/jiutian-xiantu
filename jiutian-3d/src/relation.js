import { relationGain } from "./ziwei-bonus.js";
// 人物关系（对照文字版 systems/npc.js / romance.js）：
// 好感 -20 ~ 200，档位 敌视 / 陌生 / 相识 / 友善 / 信任 / 莫逆；叙话每天一次 +2~5；赠礼每人每天至多两次，投其所好加得多，连送同一物减半。
// 可结缘的人物另有「情意」与情缘阶段：相识 → 知己（情意≥20 且叙话≥3）→ 倾心（≥45）→ 定情（剧情）→ 道侣（好感≥90）。只做关系与数值，不含成人向内容。
import { ITEMS } from "./items.js";

export const TIERS = [[-999, "敌视"], [0, "陌生"], [10, "相识"], [30, "友善"], [60, "信任"], [90, "莫逆"]];
export const STAGES = ["相识", "知己", "倾心", "定情", "道侣"];
export function tierOf(f) { let n = TIERS[0][1]; for (const [v, name] of TIERS) if (f >= v) n = name; return n; }
export function relOf(S, id) { if (!S.rel) S.rel = {}; return S.rel[id] || (S.rel[id] = { talkDay: -1, talks: 0, giftDay: -1, giftN: 0, lastGift: null, qy: 0, stage: 0 }); }
const fav = (S,id,n) => {
  const gain=relationGain(S,id,n);
  S.fav[id]=Math.max(-20,Math.min(200,(S.fav[id]||0)+gain)); return gain;
};

/** 叙话：返回获得的好感，今天已聊过则返回 0 */
export function chat(S, id, day, romance) {
  const r = relOf(S, id); if (r.talkDay === day) return 0;
  r.talkDay = day; r.talks++;
  const g = 2 + Math.floor(Math.random() * 4); const actual=fav(S,id,g);
  if (romance) addQy(S, id, g);
  return actual;
}
/** 赠礼：like = 偏好类别字母（可多个），返回 { gain, liked } 或 { err } */
export function gift(S, id, item, day, like, romance) {
  const r = relOf(S, id), it = ITEMS[item];
  if (r.giftDay !== day) { r.giftDay = day; r.giftN = 0; }
  if (r.giftN >= 2) return { err: "今天已经送过两回了，再送就显得刻意了。" };
  r.giftN++;
  const t = it.tier || 1, liked = !!like && like.includes(it.cat);
  let gain = romance ? (liked ? 6 + Math.ceil(1.5 * t) : 3 + Math.floor(t / 2)) : (liked ? 8 + 2 * t : 3 + t);
  if (r.lastGift === item) gain = Math.ceil(gain / 2);
  r.lastGift = item; const actual=fav(S,id,gain); if (romance) addQy(S, id, gain);
  return { gain:actual, liked };
}
export function addQy(S, id, n) { const r = relOf(S, id); r.qy += relationGain(S,id,n,true) * (r.mult || 1); stageCheck(S, id); }
/** 情缘阶段自动推进到「倾心」为止；定情、道侣要靠剧情 */
export function stageCheck(S, id) {
  const r = relOf(S, id), before = r.stage;
  if (r.stage === 0 && r.qy >= 20 && r.talks >= 3) r.stage = 1;
  if (r.stage === 1 && r.qy >= 45) r.stage = 2;
  return r.stage !== before ? STAGES[r.stage] : null;
}
