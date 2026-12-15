import { BLOOD_SPELLS, BLOOD_WIND, createMoyuanAI } from "./ch5-ai.js";
import { CITY_WIND, createCityAI } from "./ch4-ai.js";
import { animateMarine } from "./sea-actors.js";
import { SEA_WIND, createSeaAI } from "./sea-ai.js";
// 敌人 AI：闲逛 → 追击 → 蓄力（wind）→ 出手（strike）→ 回到追击；离家太远就回撤回血。
// 招式按 d.ai 选：melee 近战（d.spin 时会旋斩）/ ranged 弓手 / beast 扑咬 / likun 厉坤 / duelist 秦烈 / shenmo 沈墨。
// 招式：hit 劈砍 · spin 旋斩 · leap 跃击 · thrust 突刺 · wave 剑气 · tide 黑潮漫地 · summon 召黑影 · shoot 射箭 · bite 扑咬
import { animateHumanoid, animateWolf } from "./actors.js";
import { groundH, resolveMove } from "./world.js";

import { rnd, angDiff } from "./runtime.js";
const WIND = { ...BLOOD_WIND, ...SEA_WIND, ...CITY_WIND, spin: 0.7, leap: 0.75, thrust: 0.5, wave: 0.6, tide: 0.55, summon: 0.9 };
const TIMERS = ["rootT", "slowT", "wet", "shock", "airT", "soaked", "weakT", "trapT", "blindT"];
const LOCKED = new Set([...BLOOD_SPELLS,"shoot","wave","tide","shockball","bind","tentacle","feather","pillars","fourSigns","starfall","fissure","goldLock","thunderSword"]);
const DUR = { ramGate:.6, swoop:.4, soulClaw:.38, crosscut:.32, spin: 0.42, leap: 0.42, thrust: 0.36, wave: 0.3, tide: 0.32, summon: 0.45, bite: 0.32, shoot: 0.3 };

/** G：{ P, foes, fx, sfx, ui, gfx, hurtPlayer(dmg, fx, fz), spawnFoe(i, at), busy(), safe(m), dlgOpen(), onAggro(f), hazards[] }
 *  每个敌人可带 f.mhp（本场气血上限，秘境里会放大）与 f.pow（伤害倍率） */
const ATK = (f) => f.d.atk * (f.pow || 1), MHP = (f) => f.mhp || f.d.hp;
export function createFoeAI(G) {
  const { P, foes, fx, sfx, ui, gfx } = G;
  const sea = createSeaAI(G, ATK), city = createCityAI(G, ATK);
  const war = createMoyuanAI(G, ATK);
  const spells = new Set([...city.magic,...BLOOD_SPELLS]);
  const blind = f => f.blindT > 0 || G.EQ?.special?.blind?.();
  const hazards = [];                        // 黑潮等延时地面伤害：{ x, z, r, t, dmg, color }

  function telegraphAt(x, z, r, t) { fx.telegraph(x, groundH(x, z), z, r, t); }
  function pickMove(f, dist) {
    const d = f.d, ph2 = f.phase === 2, r = Math.random();
    if (d.moyuanAI) return war.select(f, dist);
    if (d.cityAI) return city.select(f, dist);
    const move = sea.select(f, dist); if (move) return move;
    switch (d.ai) {
      case "ranged": return "shoot";
      case "beast": return "bite";
      case "likun": return dist > 3.2 && r < 0.6 ? "leap" : ph2 && r < 0.45 ? "spin" : "hit";
      case "duelist":
        if (dist > 5 && r < 0.45) return "wave";
        if (dist > 2.6) return "thrust";
        return ph2 && r < 0.3 ? "spin" : "hit";
      case "shenmo":
        if (f.tideCd <= 0) { f.tideCd = ph2 ? 6 : 9; return "tide"; }
        if (ph2 && f.summonCd <= 0) { f.summonCd = 20; return "summon"; }
        if (dist > 4.5) return r < 0.55 ? "wave" : "thrust";
        return ph2 && r < 0.35 ? "spin" : "hit";
      default: return d.spin && dist < 2.8 && r < 0.35 ? "spin" : "hit";
    }
  }
  /** 能不能在当前距离出这一招（决定 chase 阶段何时转入 wind） */
  function reach(f, dist) {
    const d = f.d;
    if (d.cityAI || d.moyuanAI) return dist < (d.reach || d.range + .25);
    if (d.seaAI && f.kind !== "crab") return dist < 9.5;
    if (d.ai === "ranged") return dist < 10;
    if (d.ai === "duelist" || d.ai === "shenmo") return dist < 8.5;
    if (d.ai === "likun") return dist < d.range + 0.25 || dist < 11 && dist > 4;
    return dist < d.range + 0.25;
  }
  function beginMove(f, dist, target) {
    const d = f.d, a = f.a;
    f.state = "wind"; f.t = 0; f.move = dist > d.range + 0.6 && d.ai === "likun" ? "leap" : pickMove(f, dist);
    if (LOCKED.has(f.move) && blind(f)) {
      f.state = "chase"; f.cd = .24; return;
    }
    f.hitDone = false;
    if (d.moyuanAI) return war.wind(f,target);
    if (d.cityAI) { city.wind(f,target); return; }
    if (d.seaAI) sea.wind(f,target);
    if (f.move === "leap") { f.lx = target.x; f.lz = target.z; telegraphAt(f.lx, f.lz, 2.7, 0.75); sfx.warn(); }
    else if (f.move === "spin") { fx.telegraph(f.x, a.root.position.y, f.z, 3.4, 0.7); sfx.warn(); }
    else if (f.move === "tide") { sfx.warn(); for (let i = 0; i < (f.phase === 2 ? 4 : 3); i++) { const an = Math.random() * 6.283, rr = i === 0 ? 0 : rnd(1.6, 3.2), x = target.x + Math.cos(an) * rr, z = target.z + Math.sin(an) * rr; const life = 1.0 + i * 0.12; fx.abyssTelegraph(x, groundH(x, z), z, 1.9, life); hazards.push({ x, z, r: 1.9, t: life, dmg: ATK(f) * 1.1, color: 0x9a6aff, abyss: 1, owner:f }); } }
    else if (f.move === "summon") { sfx.howl(); fx.abyssTelegraph(f.x, a.root.position.y, f.z, 3.2, 0.9); }
  }
  function doStrike(f) {
    const d = f.d, a = f.a, y = a.root.position.y;
    f.state = "strike"; f.t = 0; f.sx = null; if (f.trail) f.trail.on = true;
    if (d.moyuanAI) return war.strike(f);
    if (d.cityAI ? city.strike(f) : sea.strike(f)) return;
    switch (f.move) {
      case "shoot": { sfx.arrow(); const ax = Math.sin(f.face), az = Math.cos(f.face); fx.projectile({ hostile: true, kind: "arrow", x: f.x + ax * 0.5, y: y + 1.05, z: f.z + az * 0.5, dx: ax, dz: az, speed: 15, life: 1.3, h: 1.0, hitTest(x, z) { if (!P.dead && Math.hypot(P.x - x, P.z - z) < 0.5) { G.hurtPlayer(ATK(f), x - ax, z - az); return true; } return false; } }); break; }
      case "bite": f.kb = 0; f.jx = Math.sin(f.face) * 11; f.jz = Math.cos(f.face) * 11; sfx.swing(1); break;
      case "thrust": f.kb = 0; f.jx = Math.sin(f.face) * 16; f.jz = Math.cos(f.face) * 16; sfx.dash(); break;
      case "wave": {
        sfx.fly(); const n = d.ai === "shenmo" ? (f.phase === 2 ? 5 : 3) : 1, spread = 0.32;
        for (let i = 0; i < n; i++) {
          const an = f.face + (i - (n - 1) / 2) * spread, ax = Math.sin(an), az = Math.cos(an);
          fx.projectile({ hostile: true, kind: "sword", x: f.x + ax * 0.6, y: y + 1.0, z: f.z + az * 0.6, dx: ax, dz: az, speed: 13, life: 1.2, h: 1.0, color: d.waveColor || 0xffd27a,
            hitTest(x, z) { if (!P.dead && Math.hypot(P.x - x, P.z - z) < 0.55) { G.hurtPlayer(ATK(f) * 0.8, x - ax, z - az, null, d.ai === "shenmo" ? "demon" : d.element); return true; } return false; } });
        }
        break;
      }
      case "summon":
        for (const s of [-1, 1]) { const x = f.x + Math.cos(f.face) * 1.8 * s, z = f.z - Math.sin(f.face) * 1.8 * s; const o = G.spawnFoe(-1, [d.summon || "shadow", x, z]); o.state = "chase"; o.summoned = true; fx.abyssEruption(x, groundH(x, z), z, 1.45); }
        break;
      default: sfx.swing(d.boss ? 0 : 2);
    }
  }

  function rage(f) {
    if (f.phase !== 1) return;
    const { a, d } = f; f.phase = 2; a.flash = 1; if (d.boss) G.CUT?.boss(f);
    if (d.moyuanAI) war.rage(f);
    if (d.cityAI) city.rage(f);
    if (f.kind === "tide_avatar") {
      f.sequence = 0; f.state = "chase"; f.cd = .45; a.nail.visible = true;
      a.body.scale.setScalar(1.34);
    }
    fx.bossRage(f.x,a.root.position.y,f.z,4.2,d.ai === "shenmo" ? "abyss" : "blood");
    sfx.howl(); sfx.boom(); gfx.shake = .5;
    if (d.rage) ui.toast(d.rage);
    if (d.rageTint !== 0) a.mat.color.set(d.rageTint || 0xffc0b0);
  }

  function update(f, dt) {
    const d = f.d, a = f.a, quad = !!d.quad, anim = d.animate || (d.marine ? animateMarine : quad ? animateWolf : animateHumanoid);
    if (f.dead) { f.deadT += dt; anim(a, dt, { dead: f.deadT / 0.5 }); if (f.deadT > 1.6) { a.root.position.y -= dt * 0.6; if (f.deadT > 2.6) G.removeFoe(f); } return; }
    f.hurtT = Math.max(0, f.hurtT - dt); f.cd = Math.max(0, f.cd - dt); f.stun = Math.max(0, f.stun - dt);
    for (const k of TIMERS) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
    f.tideCd = (f.tideCd ?? 4) - dt; f.summonCd = (f.summonCd ?? 0) - dt;
    // 幻身仅接管追击和瞄准；命中始终检查主角实体，避免隔空打到本体。
    const seal = war.objective(f);
    if (seal && (f.state === "idle" || f.state === "return")) f.state = "chase";
    const target = seal || G.MA?.decoy?.(f) || P, control = f.rootT>0 ? 0 : f.trapT>0 ? .4 : f.slowT>0 ? .42 : 1;
    const dx = target.x - f.x, dz = target.z - f.z, dist = Math.hypot(dx, dz) || 1e-6, toP = Math.atan2(dx, dz), home = Math.hypot(f.x - f.hx, f.z - f.hz);
    if (d.seaAI) sea.update(f, dt, dist);
    if (d.cityAI) city.update(f,dt);
    if (f.state === "wind" && LOCKED.has(f.move) && blind(f)) {
      f.state = "chase"; f.cd = .24; f.marks = null;
    }
    let mvx = 0, mvz = 0, speed = 0; const st = {};
    const leash = d.leash || (d.boss ? 11 : 12), fast = f.phase === 2 ? (d.ai === "likun" ? 1.25 : 1.15) : 1;
    if (f.kb > 0.05) { mvx += f.kbx * f.kb; mvz += f.kbz * f.kb; f.kb *= Math.pow(0.0005, dt); }
    if (f.stun > 0) { st.hurt = 1; }
    else if (f.state === "idle") {
      f.wanderT -= dt; if (f.wanderT <= 0) { f.wanderT = rnd(2, 5); const an = Math.random() * 6.283, r = rnd(0, d.boss ? 0 : 2.5); f.tx = f.hx + Math.cos(an) * r; f.tz = f.hz + Math.sin(an) * r; }
      const wx = f.tx - f.x, wz = f.tz - f.z, wd = Math.hypot(wx, wz);
      if (wd > 0.3) { mvx += wx / wd * d.spd * 0.3; mvz += wz / wd * d.spd * 0.3; f.face += angDiff(Math.atan2(wx, wz), f.face) * Math.min(1, dt * 6); speed = 0.3; }
      if (!P.dead && !G.busy() && dist < d.aggro && !G.dlgOpen() && !G.safe(3) && Math.hypot(P.x - f.hx, P.z - f.hz) < leash + 2 && !d.passive) {
        f.state = "chase"; G.onAggro(f);
        for (const o of foes) if (!o.dead && o !== f && o.state === "idle" && !o.d.passive && Math.hypot(o.x - f.x, o.z - f.z) < 7) o.state = "chase";
      }
    } else if (f.state === "return") {
      const wx = f.hx - f.x, wz = f.hz - f.z, wd = Math.hypot(wx, wz); f.hp = Math.min(MHP(f), f.hp + MHP(f) * 0.25 * dt); f.label.e.querySelector(".eb i").style.width = (f.hp / MHP(f) * 100) + "%";
      if (wd < 0.5) f.state = "idle"; else { mvx += wx / wd * d.spd; mvz += wz / wd * d.spd; f.face += angDiff(Math.atan2(wx, wz), f.face) * Math.min(1, dt * 8); speed = 1; }
    } else if (f.state === "chase") {
      if (P.dead || G.busy() || (!seal && ((!f.duel && !f.summoned && (home > leash || dist > 15)) || G.safe(2.5)))) { f.state = "return"; f.cd = 1; }
      else {
        f.face += angDiff(toP, f.face) * Math.min(1, dt * 9);
        const want = d.ranged ? 6.5 : d.range * 0.82;
        if (d.ranged) {
          const rate = d.spd*(f.formationWeak ? .65 : 1);
          const step = dist < 4 && d.ai !== "eel" ? -1 : dist > 8.5 ? 1 : 0;
          mvx += dx / dist * rate * step; mvz += dz / dist * rate * step; speed = Math.abs(step);
        }
        else if (dist > want) { const s = d.spd * fast; mvx += dx / dist * s; mvz += dz / dist * s; speed = 1; }
        for (const o of foes) { if (o === f || o.dead) continue; const ox = f.x - o.x, oz = f.z - o.z, od = Math.hypot(ox, oz); if (od < 1.5 && od > 1e-3) { const k = (1.5 - od) * 5; mvx += ox / od * k; mvz += oz / od * k; } }
        if (f.cd <= 0 && reach(f, dist)) beginMove(f, dist,target);
      }
    } else if (f.state === "wind") {
      f.t += dt; const wt = (WIND[f.move] || d.wind) * (f.phase === 2 ? 0.82 : 1);
      if (!d.cityAI && !d.moyuanAI && f.move !== "leap" && f.move !== "spin") f.face += angDiff(toP, f.face) * Math.min(1, dt * (f.t < wt * 0.6 ? 7 : 1.5));
      if (quad) st.wind = f.t / wt;
      else if (f.move === "shoot") st.aim = f.t / wt;
      else if (f.move === "tide" || f.move === "summon" || spells.has(f.move)) st.cast = Math.min(0.5, f.t / wt * 0.5);
      else st.attack = { i: f.move === "spin" || f.move === "wave" ? 1 : f.move === "leap" || d.boss && f.move === "hit" ? 2 : 0, t: (f.t / wt) * 0.27 };
      if (f.move === "leap") { const k = f.t / wt; const sx = f.sx == null ? (f.sx = f.x, f.sz = f.z, f.x) : f.sx; f.x = sx + (f.lx - sx) * k * k; f.z = f.sz + (f.lz - f.sz) * k * k; a.root.position.y = groundH(f.x, f.z) + Math.sin(k * Math.PI) * 2.4; f.face = Math.atan2(f.lx - f.x, f.lz - f.z) || f.face; }
      if (f.t >= wt) { doStrike(f); if (f.removed || f.dead) return; }
    } else if (f.state === "strike") {
      f.t += dt; const dur = DUR[f.move] || (d.boss ? 0.42 : 0.34);
      if (d.cityAI) {
        city.rush(f,f.t/dur,control);
        if (P.dead || f.dead || f.removed) return;
      }
      if (f.move === "bite" || f.move === "thrust") { mvx += f.jx * (1 - f.t / dur); mvz += f.jz * (1 - f.t / dur); }
      if (quad) st.attack = { t: f.t / dur };
      else if (f.move === "tide" || f.move === "summon" || spells.has(f.move)) st.cast = 0.5 + f.t / dur * 0.5;
      else if (f.move !== "shoot") st.attack = { i: f.move === "spin" || f.move === "wave" ? 1 : f.move === "leap" || d.boss && f.move === "hit" ? 2 : 0, t: 0.28 + (f.t / dur) * 0.72 };
      if (!f.hitDone && f.t > (quad ? 0.08 : 0.07) && ["hit", "spin", "leap", "bite", "thrust"].includes(f.move)) {
        const dist = Math.hypot(P.x-f.x,P.z-f.z), toP = Math.atan2(P.x-f.x,P.z-f.z);
        let hit = false, mul = 1;
        if (f.move === "leap") { hit = dist < 2.7; mul = 1.5; fx.bossLeapSlam(f.x, a.root.position.y, f.z, 3.0, d.ai === "shenmo" ? "abyss" : "fire"); gfx.shake = Math.max(gfx.shake, 0.45); sfx.boom(); f.hitDone = true; }
        else if (f.move === "spin") { hit = dist < 3.4; mul = 1.25; fx.bossSpinSlash(f.x, a.root.position.y, f.z, 3.5, d.ai === "shenmo" ? "abyss" : "blood"); f.hitDone = true; }
        else if (f.move === "thrust") { hit = dist < 1.1; mul = 1.2; if (hit || f.t > dur * 0.85) f.hitDone = true; }
        else { hit = dist < d.range + 0.35 && Math.abs(angDiff(toP, f.face)) < 1.0; if (hit || f.t > dur * 0.6) f.hitDone = true; }
        if (hit) G.hurtPlayer(ATK(f) * mul, f.x, f.z, f, d.ai === "shenmo" ? "demon" : d.element);
        if (f.removed || f.dead) return;
      }
      if (f.t >= dur) { f.state = "chase"; f.hitDone = false; f.cd = d.cd * rnd(0.8, 1.2) * (f.phase === 2 ? 0.7 : 1); if (f.trail) f.trail.on = false; }
    }
    if (P.dead || f.removed || f.dead) return;
    // 二阶段（首领 / 切磋对手）
    if ((d.boss || d.phase2) && f.phase === 1 && f.hp < MHP(f) * (d.phase2 || 0.5)) {
      rage(f);
    }
    mvx *= control; mvz *= control;
    if (!(f.state === "wind" && f.move === "leap")) {
      const x = f.x, z = f.z, r = d.r*.8;
      resolveMove(f,x+mvx*dt,z+mvz*dt,r);
      // 正对阵柱时沿切线让一步，避免追击向量被圆形碰撞逐帧抵消。
      if (f.state === "chase" && speed && control && Math.hypot(f.x-x,f.z-z) < .1*Math.hypot(mvx,mvz)*dt) {
        resolveMove(f,x+mvz*dt,z-mvx*dt,r);
      }
      a.root.position.y += (groundH(f.x, f.z) - a.root.position.y) * Math.min(1, dt * 16);
    }
    if (f.airT > 0) a.root.position.y = groundH(f.x, f.z) + 1.45 * Math.sin(Math.PI * f.airT / f.airMax);
    a.root.position.x = f.x; a.root.position.z = f.z; a.root.rotation.y = f.face; f.y = a.root.position.y;
    st.speed = speed; if (f.hurtT > 0) st.hurt = f.hurtT / 0.22; if (d.boss || f.duel) st.armed = true;
    anim(a, dt, st);
    f.label.on = f.state !== "idle" || f.hp < MHP(f); if ((d.boss || f.duel) && !f.dead && !f.removed) { f.label.on = false; if (f.state !== "idle" && f.state !== "return") ui.boss(d.n, f.hp / MHP(f)); else if (!f.duel) ui.boss(null); }
  }

  function updateHazards(dt) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i]; if (!h) continue;
      if (h.owner && (h.owner.dead || h.owner.removed || h.owner.state === "return")) { hazards.splice(i,1); continue; }
      h.t -= dt;
      if (h.t <= 0) {
        hazards.splice(i, 1);
        const hy = groundH(h.x, h.z);
        fx.abyssEruption(h.x, hy, h.z, h.r);
        sfx.boom(); gfx.shake = Math.max(gfx.shake, 0.25);
        if (!P.dead && Math.hypot(P.x - h.x, P.z - h.z) < h.r) G.hurtPlayer(h.dmg, h.x, h.z, null, h.abyss ? "demon" : h.element);
      }
    }
  }
  return { init:city.init, update, updateHazards, hazards, rage };
}
