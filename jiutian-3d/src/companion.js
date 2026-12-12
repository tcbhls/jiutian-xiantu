import { disposeTree } from "./gfx.js";
// 同游道侣（对照文字版「同游历练 / 道侣出战助阵 / 合修技」）：邀请可同游的人物随行，自动跟随、入战助攻。
// 同伴不会被敌人盯上（敌人只追主角）；御剑时同伴也踏剑同行。结为道侣后修炼 +10%，并会在战斗中施展合修技。
import { makeHumanoid, animateHumanoid, makeFlyingSword } from "./actors.js";
import { groundH, resolveMove } from "./world.js";
import { relOf, STAGES } from "./relation.js";

const GUARD = { n: "赵大川", look: "zdc", atk: .56, blade: 0xf1b472 };
export const COMPANIONS = {
  ay: { n: "阿萤", look: "ay", atk: .43, blade: 0xd3f59a, can: s => !!s.flags.ayEyeCured, hint: "在青云镇治好因果眼后可邀同游",
    joint: { n: "同心萤火阵", d: "因果灯照见破绽，流萤自八方聚向敌人" } },
  gqh: { n: "顾青禾", look: "gqh", atk: 0.4, blade: 0xd8f0ff, can: (S) => relOf(S, "gqh").stage >= 1 || (S.fav.gqh || 0) >= 30, hint: "与她成为知己（或好感达到 30）后可邀同游",
    joint: { n: "云中同心剑", d: "两人同时御剑，剑雨覆盖目标一带" } },
  ycs: { n: "云裳", look: "ycs", atk: 0.45, blade: 0xbfe9ff, can: (S) => !!S.flags.chapter2, hint: "第二章完成后可邀同游",
    joint: { n: "蓬莱潮生剑", d: "剑气如潮，击退周围的敌人" } }
};

export function createCompanion(G) {
  let ent = null;
  const S = () => G.S;
  // 守礁与守城援军只覆盖本场，不篡改原来的同游选择。
  const current = () => G.C4?.defending() ? "zdc" : G.C3?.defending() ? "ycs" : S()?.comp;
  const info = () => current() === "zdc" ? GUARD : COMPANIONS[current()] || null;
  const isDaolv = () => S() && S().flags.daolv === current();

  function spawn() {
    despawn(); const c = info(); if (!c) return;
    const a = makeHumanoid(c.look); G.gfx.scene.add(a.root);
    const sw = makeFlyingSword(c.blade); a.root.add(sw); sw.visible = false;
    ent = { id: current(), c, a, sw, x: G.P.x + 1, z: G.P.z + 1, face: G.P.face, cd: 1, castCd: 3, jointCd: 8, atkI: -1, atkT: 0, hit: false, tgt: null };
    a.root.position.set(ent.x, groundH(ent.x, ent.z), ent.z);
  }
  function despawn() { if (ent) { disposeTree(ent.a.root); ent = null; } }
  function place() { if (!ent) return; ent.x = G.P.x + Math.cos(G.P.face) * 1.2; ent.z = G.P.z - Math.sin(G.P.face) * 1.2; }

  const ATK = [{ dur: 0.36, hit: 0.14 }, { dur: 0.38, hit: 0.15 }, { dur: 0.55, hit: 0.26 }];
  function update(dt) {
    const c = info();
    if (!c || G.inDuel() || (current() === "ycs" && G.mapId === "penglai" && !G.C3.defending())) { despawn(); return; }
    if (!ent || ent.id !== current()) spawn();
    const P = G.P; ent.cd -= dt; ent.castCd -= dt; ent.jointCd -= dt;
    // 目标：主角身边 8 步内最近的敌人（切磋时不插手）
    let tgt = null, bd = 8;
    if (P.combat > 0 && !G.inDuel()) for (const f of G.foes) { if (f.dead || f.duel) continue; const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < bd) { bd = d; tgt = f; } }
    let tx, tz, speed = 0, st = { armed: !!tgt };
    if (tgt) { const dx = ent.x - tgt.x, dz = ent.z - tgt.z, d = Math.hypot(dx, dz) || 1; tx = tgt.x + dx / d * (tgt.d.r + 1.1); tz = tgt.z + dz / d * (tgt.d.r + 1.1); }
    else { tx = P.x + Math.cos(P.face) * 1.3 - Math.sin(P.face) * 0.8; tz = P.z - Math.sin(P.face) * 1.3 - Math.cos(P.face) * 0.8; }
    const dx = tx - ent.x, dz = tz - ent.z, d = Math.hypot(dx, dz);
    if (d > 16) { ent.x = tx; ent.z = tz; }
    else if (d > 0.25 && ent.atkI < 0) {
      const sp = Math.min(P.fly ? 11.5 : 6, d * 3);
      resolveMove(ent, ent.x + dx / d * sp * dt, ent.z + dz / d * sp * dt, 0.32, P.fly); ent.face = Math.atan2(dx, dz); speed = Math.min(1, sp / (P.fly ? 11 : 5.3));
    }
    const support = c === GUARD && G.C4.defense() === "body" ? 1.8 : G.C3?.defending() ? 1.65 : 1;
    const atk = P.atk * c.atk * support * (isDaolv() ? 1.25 : 1);
    if (tgt) {
      const td = Math.hypot(tgt.x - ent.x, tgt.z - ent.z); if (ent.atkI < 0) ent.face = Math.atan2(tgt.x - ent.x, tgt.z - ent.z);
      if (ent.atkI < 0 && ent.cd <= 0 && td < tgt.d.r + 1.7) { ent.atkI = (ent.lastI + 1) % 3 || 0; ent.lastI = ent.atkI; ent.atkT = 0; ent.hit = false; G.sfx.swing(ent.atkI); }
      if (c === GUARD && ent.castCd <= 0 && td < 5.5) {
        // 横枪阻敌。筑基或四象线按阵息补盾，体修线以枪劲压制。
        ent.castCd = 4;
        const guard = G.C4.defense();
        const ax = (tgt.x-ent.x)/(td || 1), az = (tgt.z-ent.z)/(td || 1);
        G.fx.ring(ent.x,groundH(ent.x,ent.z)+.1,ent.z,3.3,c.blade,.45);
        if (guard === "built" || guard === "array") P.shield = Math.min(P.maxHp,P.shield+P.maxHp*.08);
        G.damageFoe(tgt,atk*1.8,guard === "body",ax,az,5);
        G.sfx.swing(2); st.cast = .4;
      } else if (c !== GUARD && ent.castCd <= 0 && td > 3) {                       // 远了就御剑术
        ent.castCd = 5; const ax = (tgt.x - ent.x) / td, az = (tgt.z - ent.z) / td;
        G.fx.projectile({ kind: "sword", x: ent.x + ax * 0.6, y: groundH(ent.x, ent.z) + 1, z: ent.z + az * 0.6, dx: ax, dz: az, speed: 18, life: 0.9, color: c.blade,
          hitTest(x, z) { for (const o of G.foes) { if (o.dead || Math.hypot(o.x - x, o.z - z) > o.d.r + 0.5) continue; G.damageFoe(o, atk * 1.4, false, ax, az, 3); return true; } return false; } });
        G.sfx.fly(); st.cast = 0.5;
      }
      if (isDaolv() && ent.jointCd <= 0) { ent.jointCd = 18; joint(c, tgt, atk); }
    }
    if (ent.atkI >= 0) {
      const A = ATK[ent.atkI]; ent.atkT += dt;
      if (!ent.hit && ent.atkT >= A.hit) { ent.hit = true; for (const f of G.foes) { if (f.dead || f.duel) continue; const fx = f.x - ent.x, fz = f.z - ent.z, fd = Math.hypot(fx, fz); if (fd < f.d.r + 1.9) G.damageFoe(f, atk * (ent.atkI === 2 ? 1.6 : 1), Math.random() < 0.12, fx / (fd || 1), fz / (fd || 1), ent.atkI === 2 ? 5 : 2); } }
      st.attack = { i: ent.atkI, t: ent.atkT / A.dur };
      if (ent.atkT >= A.dur) { ent.atkI = -1; ent.cd = 0.35; }
    }
    ent.sw.visible = P.fly; st.fly = P.fly; st.speed = speed;
    const y = P.fly ? Math.max(groundH(ent.x, ent.z), -0.38) + 0.7 : groundH(ent.x, ent.z);
    ent.a.root.position.set(ent.x, ent.a.root.position.y + (y - ent.a.root.position.y) * Math.min(1, dt * 10), ent.z); ent.a.root.rotation.y = ent.face;
    animateHumanoid(ent.a, dt, st);
  }
  function joint(c, tgt, atk) {
    G.ui.toast(`合修技 · ${c.joint.n}`); G.sfx.rain(); G.fx.ring(tgt.x, groundH(tgt.x, tgt.z) + 0.1, tgt.z, 3.5, 0xdff3ff, 0.5);
    for (let i = 0; i < 8; i++) {
      const an = i / 8 * 6.283, x0 = tgt.x + Math.cos(an) * 3, z0 = tgt.z + Math.sin(an) * 3, ax = (tgt.x - x0) / 3, az = (tgt.z - z0) / 3;
      G.fx.projectile({ kind: "sword", x: x0, y: groundH(x0, z0) + 2, z: z0, dx: ax, dz: az, speed: 14, life: 0.6, h: 1.0, color: c.blade, delay: i * 0.06,
        hitTest(x, z) { for (const o of G.foes) { if (o.dead || Math.hypot(o.x - x, o.z - z) > o.d.r + 0.6) continue; G.damageFoe(o, atk * 1.8, Math.random() < 0.3, ax, az, 3); return true; } return false; } });
    }
  }
  /** 对话里追加的选项：邀请 / 请回 */
  function talkOps(n) {
    const id = n.d.relId || n.id, c = COMPANIONS[id], s = S(); if (!c) return [];
    if (s.comp === id) return [["请她先回去", () => { s.comp = null; G.ui.toast(`${c.n} 回去了`); G.save(); G.refreshNpcs(); }]];
    if (!c.can(s)) return [];
    return [["邀请同游", () => { const old = s.comp && COMPANIONS[s.comp]; s.comp = id; s.flags.compUsed = 1; G.ui.toast(`${c.n} 与你同行${old ? ` · ${old.n}回去了` : ""}`); G.sfx.quest(); G.save(); G.refreshNpcs(); }]];
  }
  function statusLine() { const c = info(); if (!c) return ""; if (c === GUARD) return "赵大川（守门援军）"; return `${c.n}${isDaolv() ? `（道侣 · 合修技「${c.joint.n}」）` : `（${STAGES[relOf(S(), current()).stage] || "同行"}）`}`; }
  return { update, place, despawn, talkOps, statusLine, active: () => !!info() };
}
