import { disposeTree } from "./gfx.js";
// 同游道侣（对照文字版「同游历练 / 道侣出战助阵 / 合修技」）：邀请可同游的人物随行，自动跟随、入战助攻。
// 同伴不会被敌人盯上（敌人只追主角）；御剑时同伴也踏剑同行。结为道侣后修炼 +10%，并会在战斗中施展合修技。
import { makeHumanoid, animateHumanoid, makeFlyingSword } from "./actors.js";
import { groundH } from "./world.js";
import { advanceFollower, placeFollower, safeFollowPoint, followable } from "./follow-motion.js";
import { relOf, STAGES } from "./relation.js";
import { beginBond, advanceBond, targetable } from "./companion-bond.js";

const GUARD = { n: "赵大川", look: "zdc", atk: .56, blade: 0xf1b472 };
export const COMPANIONS = {
  ay: { n: "阿萤", look: "ay", atk: .43, blade: 0xd3f59a, can: s => !!s.flags.ayEyeCured, hint: "在青云镇治好因果眼后可邀同游",
    joint: { n: "同心萤火阵", d: "因果灯照见破绽，流萤自八方聚向敌人" } },
  gqh: { n: "顾青禾", look: "gqh", atk: 0.4, blade: 0xd8f0ff, can: (S) => relOf(S, "gqh").stage >= 1 || (S.fav.gqh || 0) >= 30, hint: "与她成为知己（或好感达到 30）后可邀同游",
    joint: { n: "云中同心剑", d: "两人同时御剑，剑雨覆盖目标一带" } },
  ycs: { n: "云裳", look: "ycs", atk: 0.45, blade: 0xbfe9ff, can: (S) => !!S.flags.chapter2, hint: "第二章完成后可邀同游",
    joint: { n: "蓬莱潮生剑", d: "剑气如潮，击退周围的敌人" } },
  lsn: { n:"柳三娘", look:"lsn", atk:.41, blade:0xffc564, joint:{ n:"柳氏连环阵诀" } },
  jsh: { n:"纪霜", look:"jsh", atk:.37, blade:0x83f4b6, joint:{ n:"丹心济世诀" } },
  jxm: { n:"季小满", look:"jxm", atk:.47, blade:0x86c9ff, joint:{ n:"双剑合璧·霜天" } },
  zfy: { n:"祝绯烟", look:"ycs", atk:.46, blade:0xff638b, joint:{ n:"血莲同命诀" } }
};

export function createCompanion(G) {
  // 支援与玩家同游各有一个实体。若同一个人临时出阵，只有援军实例上场。
  const party=createUnit(G,false), guard=createUnit(G,true);
  const each=fn=>{ party[fn](); guard[fn](); };
  return {
    ...party, safeFollowPoint, followable,
    entity:()=>party.entity() || guard.entity(), escort:guard.entity,
    update(dt) { party.update(dt); guard.update(dt); },
    place:()=>each("place"), despawn:()=>each("despawn"),
    active:()=>party.active() || guard.active(),
    statusLine:()=>[guard.statusLine(),party.statusLine()].filter(Boolean).join(" · ")
  };
}

function createUnit(G,reinforcement) {
  let ent = null, jointCd = 2, lastEpoch = -1;
  const S = () => G.S;
  // 守礁与守城援军只覆盖本场，不篡改原来的同游选择。
  const escort = () => G.C4?.defending() ? "zdc" : G.C3?.defending() ? "ycs" : null;
  const member = id => Object.hasOwn(COMPANIONS,id) ? COMPANIONS[id] : null;
  const absent = id => !G.DEV?.unlocked() && id==="jxm" && (S().flags.jxmFallen || S().flags.jwyRobbed);
  const current = () => {
    const id=S()?.comp;
    return reinforcement ? escort() : (id && id!==escort() && !absent(id) ? id : null);
  };
  const info = () => current()==="zdc" ? GUARD : member(current());
  const isDaolv = id => !!member(id) && !!(G.RD?.isPartner(id) ?? (S().flags.daolv===id || S().dust?.partners?.includes(id)));
  const ready = id => !escort() && S().comp===id && isDaolv(id) && S().fav[id]>=150 && !G.RD?.cold(id);
  const moveName = id => G.RD?.info(id)?.joint || member(id).joint.n;

  function spawn() {
    despawn(); const c = info(); if (!c) return;
    const id = current(), look = id==="zdc" ? c.look : G.RD?.info(id)?.look || c.look;
    const a = makeHumanoid(id==="zfy" && look==="zfy" ? c.look : look, id==="zfy" ?
      {robe:0x8e183a,robe2:0xe7615a,sash:0x461424,blade:c.blade,ribbon:0xffac97,sheath:0x531829} : undefined);
    G.gfx.scene.add(a.root);
    const sw = makeFlyingSword(c.blade); a.root.add(sw); sw.visible = false;
    ent = { id,c,a,sw,side:reinforcement?-1:1,goal:{},cd:1,castCd:3,bond:null,atkI:-1,atkT:0,hit:false };
    placeFollower(ent,G.P);
  }
  function despawn() { if (ent) { disposeTree(ent.a.root); ent = null; } }
  function place() {
    if (!info() || G.inDuel() || G.WAR?.deployed(current())) return despawn();
    if (!ent || ent.id!==current()) spawn();
    else placeFollower(ent,G.P);
  }

  const ATK = [{ dur: 0.36, hit: 0.14 }, { dur: 0.38, hit: 0.15 }, { dur: 0.55, hit: 0.26 }];
  function update(dt) {
    const c = info();
    if (!c || G.inDuel() || G.WAR?.deployed(current())) { if (ent) despawn(); return; }
    if (!(dt>0) || !Number.isFinite(dt) || G.ui.dlgOpen || G.ui.panelOpen || G.busy()) return;
    if (!ent || ent.id !== current()) spawn();
    if (G.combatEpoch!==lastEpoch) { lastEpoch=G.combatEpoch; jointCd=2; }
    const P = G.P, id = ent.id;
    ent.cd -= dt; ent.castCd -= dt; jointCd = Math.max(0,jointCd-dt);
    if (ent.bond) {
      const owner=ent;
      owner.bond = ready(id) ? advanceBond(G,owner.bond,dt) : null;
      if (owner!==ent || G.ui.dlgOpen || G.busy()) return;
    }
    // 目标：主角身边 8 步内最近的敌人（切磋时不插手）
    let tgt = null, bd = 8;
    if (P.combat > 0) for (const f of G.foes) { if (!targetable(f)) continue; const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < bd) { bd = d; tgt = f; } }
    const st = { armed: !!tgt };
    const speed=advanceFollower(ent,P,tgt,dt,G.fx);
    const support = c===GUARD && G.C4.defense()==="body" ? 1.8 : reinforcement && id==="ycs" ? 1.65 : 1;
    const atk = P.atk * c.atk * support * (isDaolv(id) ? 1.25 : 1);
    if (tgt) {
      const td = Math.hypot(tgt.x - ent.x, tgt.z - ent.z); if (ent.atkI < 0 && !speed) ent.face = Math.atan2(tgt.x - ent.x, tgt.z - ent.z);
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
        const owner = ent;
        G.fx.projectile({ kind: "sword", x: ent.x + ax * 0.6, y: groundH(ent.x, ent.z) + 1, z: ent.z + az * 0.6, dx: ax, dz: az, speed: 18, life: 0.9, color: c.blade,
          hitTest(x, z) { if (ent!==owner || G.inDuel()) return true; for (const o of G.foes) { if (!targetable(o) || Math.hypot(o.x - x, o.z - z) > o.d.r + 0.5) continue; G.damageFoe(o, atk * 1.4, false, ax, az, 3); return true; } return false; } });
        G.sfx.fly(); st.cast = 0.5;
      }
      if (!jointCd && ready(id)) {
        jointCd = 18;
        ent.bond = beginBond(G,ent,tgt,moveName(id));
      }
    }
    if (ent.bond) st.cast = .5;
    if (ent.atkI >= 0) {
      const A = ATK[ent.atkI]; ent.atkT += dt;
      if (!ent.hit && ent.atkT >= A.hit) { ent.hit = true; for (const f of G.foes) { if (f.dead || f.duel) continue; const fx = f.x - ent.x, fz = f.z - ent.z, fd = Math.hypot(fx, fz); if (fd < f.d.r + 1.9) G.damageFoe(f, atk * (ent.atkI === 2 ? 1.6 : 1), Math.random() < 0.12, fx / (fd || 1), fz / (fd || 1), ent.atkI === 2 ? 5 : 2); } }
      st.attack = { i: ent.atkI, t: ent.atkT / A.dur };
      if (ent.atkT >= A.dur) { ent.atkI = -1; ent.cd = 0.35; }
    }
    ent.sw.visible = P.fly; st.fly = P.fly; st.speed = ent.speed = speed;
    const y = P.fly ? Math.max(groundH(ent.x, ent.z), -0.38) + 0.7 : groundH(ent.x, ent.z);
    ent.a.root.position.set(ent.x, ent.a.root.position.y + (y - ent.a.root.position.y) * Math.min(1, dt * 10), ent.z); ent.a.root.rotation.y = ent.face;
    animateHumanoid(ent.a, dt, st);
  }
  function canInvite(id) {
    const c = member(id);
    if (!c || absent(id) || G.RD?.cold(id) || escort() || G.inDuel()) return false;
    return !!(G.RD?.canTravel(id) || c.can?.(S()));
  }
  function invite(id) {
    const s = S();
    if (!canInvite(id)) return false;
    if (id===s.comp) return true;
    const old = member(s.comp);
    despawn(); s.comp = id; s.flags.compUsed = 1; place();
    G.ui.toast(`${member(id).n} 与你同行${old ? ` · ${old.n}回去了` : ""}`);
    G.sfx.quest(); G.save(); G.refreshNpcs(); return true;
  }
  /** 对话里追加的选项：邀请 / 请回 */
  function talkOps(n) {
    const id = n.d.relId || n.id, c = member(id), s = S(); if (!c || escort()) return [];
    if (s.comp === id) return [["请她先回去", () => { despawn(); s.comp = null; G.ui.toast(`${c.n} 回去了`); G.save(); G.refreshNpcs(); }]];
    return canInvite(id) ? [["邀请同游", () => invite(id)]] : [];
  }
  function statusLine() {
    const c = info(), id = current();
    if (!c) return "";
    if (reinforcement) return c===GUARD ? "赵大川（守门援军）" : "云裳（护礁援军）";
    if (G.RD?.cold(id)) return `${c.n}（冷战中 · 暂不能合击）`;
    if (!isDaolv(id)) return `${c.n}（${STAGES[relOf(S(),id).stage] || "同行"}）`;
    return `${c.n}（道侣 · ${ready(id) ? `同心合击「${moveName(id)}」` : "好感达到 150 可合击"}）`;
  }
  return { update, place, despawn, talkOps, statusLine, invite, canInvite, active: () => !!info(), entity: () => ent };
}
