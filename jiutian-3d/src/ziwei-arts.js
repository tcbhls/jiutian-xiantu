// 战意与借星是通用神通，器灵接管时也能放入 U。临时效果不写入存档。
import { fate } from "./ziwei-bonus.js";
import { resolveIconUrl } from "./items.js";
import { fxZiweiQisha, fxZiweiQishaAura, fxZiweiJixing } from "./gongfa-vfx.js";

export const STAR_ARTS = {
  gf_zw_qisha: {
    n: "七杀破军诀", lb: "七杀", school: "any", tier: 3, genericTag: "通用战意", mp: 21, cd: 16,
    ic: resolveIconUrl("icons/skills/gf_zw_qisha.svg"),
    d: "燃煞震开周身敌人，6/7/8 秒内暴击率提高 12/16/20 个百分点，斩敌回复气血并继续增暴。",
    src: "杀破狼宿命 · 化解三路劫煞"
  },
  gf_zw_jixing: {
    n: "斗数借星术", lb: "借星", school: "any", tier: 3, genericTag: "通用星阵", mp: 24, cd: 13,
    ic: resolveIconUrl("icons/skills/gf_zw_jixing.svg"),
    d: "星阵轰落，借对宫星力：或令本次星爆威力翻倍，或削减全部神通 3/4/5 秒冷却。",
    src: "机月宿命 · 补全天纪星图"
  }
};
export const STAR_RELICS = {
  b_ziwei_seal: {
    slot: "b", tier: 4, ic: "ziwei_seal", n: "紫微龙渊印", proc: "ziwei", look: { relic: "ziwei_seal" },
    d: "潜龙两印合璧。气血、灵力、攻击、暴击与减伤属性 +8%，对首领增伤 12%。"
  },
  b_red_luan: {
    slot: "b", tier: 4, ic: "red_luan", n: "三生红鸾佩", proc: "luan", look: { relic: "red_luan" },
    d: "三生石上一线相牵。佩戴时同心合击冷却缩短 25%，红颜好感增量翻倍。"
  }
};
export function createStarArts(G) {
  let time = 0, level = 0, chain = 0;
  const { P, ui, fx, sfx } = G;
  const reset = () => { time = level = chain = 0; };
  function cast(id, { lv, mul }, target, hit) {
    const rage = id === "gf_zw_qisha", doubled = !rage && Math.random() < 0.5;
    const { x, z } = rage || !target ? P : target, y = G.groundH(x, z), radius = (rage ? 3.5 : 4.2) + lv * 0.3;
    P.castT = 0.38; sfx.cast();
    if (rage) {
      level = lv; chain = 0; time = 5 + lv;
      fxZiweiQisha(G, x, y, z, radius, lv);
      ui.toast("煞气入脉 · 七杀战意");
    } else {
      if (!doubled) for (const k of ["cd1", "cd2", "cd3"]) P[k] = Math.max(0, P[k] - 2 - lv);
      fxZiweiJixing(G, x, y, z, radius, lv, doubled);
      ui.toast(doubled ? "借星 · 双曜并照，威力翻倍" : "借星 · 斗转星移，神通冷却 −" + (2 + lv) + " 秒");
    }
    for (const f of [...G.foes]) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (f.dead || f.removed || d > radius + f.d.r) continue;
      hit(f, mul * (rage ? 1.45 : doubled ? 4.4 : 2.2), (f.x - x) / (d || 1), (f.z - z) / (d || 1), rage ? 5 : 3, true);
    }
    return true;
  }
  return {
    cast, reset,
    crit: () => time > 0 ? 0.08 + level * 0.04 + chain * 0.03 : 0,
    update(dt) {
      if (time > 0) {
        fxZiweiQishaAura(G, P, dt, chain);
        if ((time -= dt) <= 0) reset();
      }
    },
    onKill(f) {
      if (time <= 0 || P.dead || f.duel || f.summoned) return;
      chain = Math.min(3, chain + 1);
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * (0.03 + level * 0.01) * fate(G.S).regen);
      fx.sparkle(P.x, P.y + 1, P.z, 0xff726a, 6);
    }
  };
}
