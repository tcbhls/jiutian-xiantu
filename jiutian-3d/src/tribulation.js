import { fate,learnRate } from "./ziwei-bonus.js";
import { DEFAULT_STYLE_GF } from "./gongfa-data.js";
import { REALMS, GATES } from "./data.js";
import { majorOf, RANKS } from "./sect.js";
import { curMap } from "./world.js";
import { bagCount, bagAdd } from "./items.js";
import { clamp } from "./runtime.js";

export function createTribulation(G, setBreaking, breakthrough) {
  const { P, fx, ui, sfx, gfx, gainXp, checkQuests, save, refreshHud, EQ } = G;
  function canBreak() {
    const S=G.S, R=REALMS[S.realm];
    return !!(R.gate && REALMS[S.realm+1] && (G.DEV?.isFree() ||
      (S.xp>=R.need && !S.flags["gate_"+R.gate] && GATES[R.gate]?.(S))));
  }
  function breakChance(pill) {
    if (G.DEV?.isFree()) return 1;
    const S=G.S;
    const p = 0.62 + (S.dust?.mind || 0)*.0006 - Math.min(8, majorOf(S.realm)) * 0.032 + (REALMS[S.realm].gate === "元婴" ? ((pill || S.flags.ninePalaceLore) ? .25 : 0) : pill ? .22 : 0) + (S.flags.master ? 0.05 : 0) + (G.mapId === "sect" ? 0.06 : 0) + (S.sect ? RANKS[S.sect.rank].bonus * 0.2 : 0);
    return clamp(p, 0.08, 0.92);
  }
  function openBreak() { const S = G.S;
    const R = REALMS[S.realm], nx = REALMS[S.realm + 1], pill = bagCount(S, "pojing");
    if (!canBreak()) return;
    if (G.DEV?.isFree()) return ui.openPanel("冲击 · "+R.gate,
      `<p>${R.n} → <b>${nx.n}</b></p><p>调试免耗 · 成功率 100% · 不消耗修为与破境丹</p>`,
      [["直接冲关",()=>tryBreak(false)],["再等等",()=>ui.closePanel()]]);
    const body = `<p>${R.n}修为已满，可以冲击<b>${nx.n}</b>。</p><div class="row"><span>成功率</span><span>${Math.round(breakChance(false) * 100)}%</span></div><div class="row"><span>服破境丹后</span><span>${pill ? Math.round(breakChance(true) * 100) + "%" : "行囊里没有破境丹"}</span></div><p><small>${R.gate === "元婴" ? "五重雷劫：九宫阵理或破境丹提高成功率 25%，不叠加。" : ""}失败会损失四成修为、三成气血。在青云山冲关、拜过师父、宗门职位高，成功率都会高一些。</small></p>`;
    const btn = [["直接冲关", () => tryBreak(false)]]; if (pill && !(R.gate === "元婴" && S.flags.ninePalaceLore)) btn.push(["服破境丹冲关", () => tryBreak(true)]); btn.push(["再等等", () => ui.closePanel()]);
    ui.openPanel(`冲击 · ${R.gate}`, body, btn);
  }
  function tryBreak(pill) { const S = G.S;
    const free=G.DEV?.isFree();
    if (free) pill=false;
    if (G.busy() || !canBreak() || (pill && !bagCount(S,"pojing"))) return;
    setBreaking(true);
    ui.closePanel(); const R = REALMS[S.realm]; if (pill) bagAdd(S, "pojing", -1);
    const p = breakChance(pill), ok = free || Math.random() < p;
    sfx.cast(); P.inv = Math.max(P.inv, 2.2);
    ui.zone(`天劫降临 · 冲击${R.gate}`, "乌云压顶 · 静守灵台");
    // 在常规三雷间隙追加两击，调度与切图、死亡复位共用同一时钟。
    if (R.gate === "元婴") for (const delay of [.6,1.1]) fx.schedule(delay, () => {
      fx.thunderStrike(P.x,P.y,P.z,2.8,{palette:"thunder",scale:1.25});
      gfx.shake = Math.max(gfx.shake,.48); sfx.boom(); sfx.hit(true);
    });
    fx.tribulation(P.x, P.y, P.z, {
      success: ok,
      onShake: (v) => { gfx.shake = Math.max(gfx.shake, v); },
      onBolt: () => { sfx.boom(); sfx.hit(true); },
      onFinish: (win) => {
        setBreaking(false);
        if (win) { G.CUT?.tribulation(R.gate); S.flags["gate_" + R.gate] = 1; S.flags.capToast = 0;
          if (free) { S.realm++; P.xp=S.xp; breakthrough(); }
          else gainXp(0, true);
          sfx.level(); ui.zone(`${R.gate}已成`, "大道可期"); }
        else { S.xp = Math.floor(S.xp * 0.6); P.hp = Math.max(1, P.hp - P.maxHp * 0.3); P.xp = S.xp; G.hero.flash = 1; sfx.hurt(); sfx.boom(); ui.zone("冲关失败", "修为受损 · 再接再厉"); }
        refreshHud(); save();
      }
    });
  }

  function meditate(dt,mag,eq,mpRegenMul) { const S = G.S;
    if (P.medT > 0) {
      P.medT += dt; if (mag > 0.3) P.medT = 0;
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.12 * dt * fate(S).regen); P.mp = Math.min(P.maxMp, P.mp + P.maxMp * 0.2 * mpRegenMul * dt);
      if (Math.random() < dt * 14) { const a = Math.random() * 6.283, r = 2.2; fx.add({ x: P.x + Math.cos(a) * r, y: P.y + 0.3 + Math.random() * 1.4, z: P.z + Math.sin(a) * r, vx: -Math.cos(a) * 2.2, vy: 0.2, vz: -Math.sin(a) * 2.2, life: 0.9, size: 0.08, color: 0x9ff2ff, glow: 1, shrink: true }); }
      if (S.realm === 0 && P.medT > 3.2) {
        S.realm = 1; S.xp = 0; P.xp = 0; breakthrough(); S.flags.ycs = 1; P.medT = 0;
        const sid0 = EQ.curStyleId();
        const firstGf = DEFAULT_STYLE_GF[sid0] || "gf_sword_bolt";
        EQ.learnGongfa(firstGf, true);
        ui.toast("引气入体 · 领悟本门入门功法，可在菜单「功法」查看与修炼");
        checkQuests(); save();
      }
      else if (S.realm > 0 && P.medT > 1) {
        const R = REALMS[S.realm], need = R.need || 1000, lm = curMap().id === "sect" ? 1.6 : 1, rk = S.sect ? 1 + RANKS[S.sect.rank].bonus : 1, dl = S.flags.daolv ? 1.1 : 1;
        P.medXp += need / (30 + 14 * S.realm) / 16 * 3 * lm * rk * dl * (1 + eq.cult + (S.dust?.cult||0)) * (1+G.HOME.stats().cult) * G.BOARD.trainMul() * learnRate(S) * dt;
        if (P.medXp >= 5) { const n = Math.floor(P.medXp); P.medXp -= n; gainXp(n, true); ui.float("+" + n + " 修为", { x: P.x, y: P.y + 2.0, z: P.z }, "info"); }
      }
      refreshHud();
    }
  }
  return { canBreak, breakChance, openBreak, tryBreak, meditate };
}
