import { fate } from "./ziwei-bonus.js";
import { shield } from "./combat-shapes.js";
import { disposeTree } from "./gfx.js";
// 灵兽（对照文字版 PET_SPECIES）：六种灵兽，各有一门技能；跟随主人，入战自动出手。
// 喂灵草 / 妖丹涨经验（+40+15×阶），Lv5、Lv10 消耗妖丹与灵石进化（体型变大、技能变强），上限 Lv15，常规六只，另加东海鲲鹏。
// 出战时主人攻击 ×1.08；采集时有机会多得一株；秘境宝箱 ×1.25。
import { makePetModel } from "./pet-models.js";
import { ITEMS, bagAdd, bagCount } from "./items.js";
import { groundH } from "./world.js";

export const SPECIES = {
  fox:     { n: "赤焰幼狐", skill: "灼烧", d: "吐火球灼烧敌人，留下数秒燃烧。", cd: 4, melee: 0 },
  luan:    { n: "青鸾雏鸟", skill: "治疗", d: "战斗中为主人回复气血。", cd: 6, melee: 0, fly: 1 },
  turtle:  { n: "玄龟", skill: "护盾", d: "为主人撑起灵甲，吸收伤害。", cd: 10, melee: 0 },
  tiger:   { n: "白虎幼崽", skill: "破甲", d: "扑咬敌人，使其受到的伤害 +15%。", cd: 5, melee: 1 },
  leopard: { n: "雷豹", skill: "眩晕", d: "带雷扑击，眩晕敌人。", cd: 7, melee: 1 },
  beetle:  { n: "噬金虫", skill: "吸血", d: "钻咬敌人，把伤害的四成化作主人的气血。", cd: 3.5, melee: 1, fly: 1 },
  kun:     { n: "鲲鹏幼崽", skill: "潮汐护主", d: "为主人覆上潮盾，掀起海啸冲击并击退群敌。东海所得，不可收购。", cd: 8, melee: 0, fly: 1, hidden: 1 }
};
const STAGE = ["幼年", "成年", "神兽"];
export const petNeed = (lv) => 60 + lv * 40;
export const petPrice = (S) => 150 + 100 * (S.pets ? S.pets.length : 0);
const FEED = { herb: 1, redherb: 2, core1: 1, core2: 2 };            // 可喂之物与阶数

export function createPets(G) {
  let ent = null;                                          // 当前出战灵兽的实体 { sp, m, x, z, cd, atkT, tgt }
  const S = () => G.S, cur = () => { const s = S(); return s && s.pets && s.petOn >= 0 ? s.pets[s.petOn] : null; };
  const power = (p) => (1 + 0.08 * p.lv) * (1 + 0.5 * p.stage);

  function spawn() {
    despawn(); const p = cur(); if (!p) return;
    const m = makePetModel(p.sp, p.stage); G.gfx.scene.add(m.root);
    ent = { sp: p.sp, stage: p.stage, m, x: G.P.x - 1, z: G.P.z + 1, face: G.P.face, cd: 2, atkT: 0, tgt: null };
    m.root.position.set(ent.x, groundH(ent.x, ent.z), ent.z);
  }
  function despawn() { if (ent) { disposeTree(ent.m.root); ent = null; } }
  function place() { if (!ent) return; ent.x = G.P.x - Math.sin(G.P.face) * 1.2 - 0.6; ent.z = G.P.z - Math.cos(G.P.face) * 1.2; }

  function skill(p, f) {
    const P = G.P, pw = power(p), base = P.atk * 0.45 * pw, sp = SPECIES[p.sp];
    switch (p.sp) {
      case "fox": {
        const dx = f.x - ent.x, dz = f.z - ent.z, d = Math.hypot(dx, dz) || 1, ax = dx / d, az = dz / d;
        G.fx.projectile({ kind: "fireball", x: ent.x, y: groundH(ent.x, ent.z) + 0.5, z: ent.z, dx: ax, dz: az, speed: 13, life: 1, h: 0.6, color: 0xff7a3a,
          hitTest(x, z) { for (const o of G.foes) { if (o.dead || o.duel || Math.hypot(o.x - x, o.z - z) > o.d.r + 0.45) continue; G.damageFoe(o, base, false, ax, az, 1); o.burn = { t: 3, dps: base * 0.25 }; G.fx.petFoxHit(o.x, o.a.root.position.y, o.z); return true; } return false; } });
        G.sfx.fly(); break;
      }
      case "luan": if (P.hp < P.maxHp * 0.9) { const h = P.maxHp * 0.06 * pw*(fate(G.S).wood?1.15:1); P.hp = Math.min(P.maxHp, P.hp + h); G.fx.petLuanHeal(P.x, P.y, P.z); G.ui.float("+" + Math.round(h), { x: P.x, y: P.y + 1.9, z: P.z }, "heal"); G.sfx.heal(); G.refreshHud(); } break;
      case "turtle": P.shield = Math.max(P.shield || 0, P.maxHp * 0.15 * pw); P.shieldT = 6; G.fx.petTurtleShield(P.x, P.y, P.z, () => P); G.ui.float("灵甲", { x: P.x, y: P.y + 2, z: P.z }, "info"); break;
      case "tiger": G.damageFoe(f, base * 1.2, false, 0, 0, 2); f.brk = 4; G.fx.petTigerSlash(f.x, f.a.root.position.y, f.z, ent.face); G.ui.float("破甲", { x: f.x, y: f.a.root.position.y + 1.8, z: f.z }, "info"); break;
      case "leopard": G.damageFoe(f, base, false, 0, 0, 2); if (!f.dead) f.stun = Math.max(f.stun, f.d.boss ? 0.35 : 0.8); G.fx.petLeopardZap(f.x, f.a.root.position.y, f.z); break;
      case "beetle": { const dmg = base * 0.9; G.damageFoe(f, dmg, false, 0, 0, 1); P.hp = Math.min(P.maxHp, P.hp + dmg * 0.4); G.fx.petBeetleDrain(f.x, f.a.root.position.y, f.z, P.x, P.y, P.z); G.refreshHud(); break; }
      case "kun": shield(P, Math.min(.32,.1 * pw)); for (const o of G.foes) { if (o.dead || o.duel || Math.hypot(o.x - ent.x, o.z - ent.z) > 3.2) continue; const dx = o.x - ent.x, dz = o.z - ent.z, d = Math.hypot(dx, dz) || 1; G.damageFoe(o, base * 1.3, false, dx / d, dz / d, 5); } G.fx.petKunTide(ent.x, groundH(ent.x, ent.z), ent.z, 3.2); G.sfx.boom(); break;
    }
    ent.cd = sp.cd; ent.atkT = 0.35;
  }

  function update(dt) {
    const s = S(); if (!s) return;
    // 燃烧、破甲、灵甲计时（与谁出战无关）
    for (const f of G.foes) {
      if (f.brk > 0) f.brk -= dt;
      if (f.burn && !f.dead) { f.burn.t -= dt; f.burnT = (f.burnT || 0) - dt; if (f.burnT <= 0) { f.burnT = 0.5; G.damageFoe(f, f.burn.dps * 0.5, false, 0, 0, 0); G.fx.add({ x: f.x, y: f.a.root.position.y + 0.8, z: f.z, vx: 0, vy: 1.2, vz: 0, life: 0.4, size: 0.14, color: 0xff8a3a, glow: 1, shrink: true }); } if (f.burn && f.burn.t <= 0) f.burn = null; }
    }
    if (G.P.shieldT > 0) { G.P.shieldT -= dt; if (G.P.shieldT <= 0) G.P.shield = 0; }
    const p = cur();
    if (!p || (p.sp==='kun' && G.WAR?.deployed('kun'))) { despawn(); return; }
    if (!ent || ent.sp !== p.sp || ent.stage !== p.stage) spawn();
    const P = G.P, sp = SPECIES[p.sp]; ent.cd -= dt; ent.atkT = Math.max(0, ent.atkT - dt);
    // 找目标：主人身边 8 步内最近的敌人
    let tgt = null, bd = 8;
    if (P.combat > 0 && !G.inDuel()) for (const f of G.foes) { if (f.dead || f.duel) continue; const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < bd) { bd = d; tgt = f; } }
    let tx, tz;
    if (tgt && sp.melee) { const dx = ent.x - tgt.x, dz = ent.z - tgt.z, d = Math.hypot(dx, dz) || 1; tx = tgt.x + dx / d * (tgt.d.r + 0.5); tz = tgt.z + dz / d * (tgt.d.r + 0.5); }
    else { tx = P.x - Math.sin(P.face) * 1.2 - Math.cos(P.face) * 0.7; tz = P.z - Math.cos(P.face) * 1.2 + Math.sin(P.face) * 0.7; }
    const dx = tx - ent.x, dz = tz - ent.z, d = Math.hypot(dx, dz), spd = Math.min(d * 3, P.fly ? 12 : 7);
    if (d > 14) { ent.x = tx; ent.z = tz; }
    else if (d > 0.15) { ent.x += dx / d * spd * dt; ent.z += dz / d * spd * dt; ent.face = Math.atan2(dx, dz); }
    if (tgt) { if (!sp.melee || bd < 8) ent.face = Math.atan2(tgt.x - ent.x, tgt.z - ent.z); if (ent.cd <= 0 && (!sp.melee || Math.hypot(tgt.x - ent.x, tgt.z - ent.z) < tgt.d.r + 1.1)) skill(p, tgt); }
    const y = (sp.fly || P.fly ? Math.max(groundH(ent.x, ent.z), -0.38) : groundH(ent.x, ent.z)) + (P.fly && !sp.fly ? 0.7 : 0);
    ent.m.root.position.set(ent.x, y, ent.z); ent.m.root.rotation.y = ent.face;
    ent.m.animate(dt, { speed: Math.min(1, spd / 6) * (d > 0.15 ? 1 : 0), attack: ent.atkT > 0 ? 1 - ent.atkT / 0.35 : 0 });
  }

  /* —— 面板 —— */
  function buyPanel() {
    const s = S(); s.pets = s.pets || []; const acts = [], price = G.DEV?.isFree()?0:petPrice(s);
    let body = `<p>收服一只灵兽需 <b>${price}</b> 灵石（每多养一只贵一百）。此处可收六种，每种一只。鲲鹏另占一席。</p>`;
    Object.entries(SPECIES).filter(([, v]) => !v.hidden).forEach(([k, v], i) => {
      const own = s.pets.some((p) => p.sp === k), full = s.pets.filter(p => !SPECIES[p.sp].hidden).length >= 6;
      acts.push(() => { if (own || full) return; if (s.coin < price) return G.ui.toast("灵石不够"); s.coin -= price; s.pets.push({ sp: k, lv: 1, exp: 0, stage: 0 }); if (s.petOn == null || s.petOn < 0) s.petOn = s.pets.length - 1; G.sfx.quest(); G.ui.toast(`收服灵兽 · ${v.n}`); G.onPetChange(); G.save(); buyPanel(); });
      body += `<div class="li"><div><b>${v.n}</b> <span class="tag">${v.skill}</span><br><small>${v.d}</small></div><button class="op${own || full ? " dis" : ""}" data-i="${i}">${own ? "已收服" : "收服"}</button></div>`;
    });
    G.ui.openPanel("驭兽 · 收服灵兽", body, [["作罢", () => G.ui.closePanel()]], null, acts);
  }
  /** 菜单「灵兽」页：返回 { body, acts } */
  function menuPage(reopen) {
    const s = S(), acts = [], free = G.DEV?.isFree();
    let body = free ? "<p>调试免耗 · 每次喂食升一级，进化不限等级和材料。</p>" : "";
    if (!s.pets || !s.pets.length) return { body: "<p>还没有灵兽。青云镇布摊旁的驭兽人苗姑那里可以收服。</p>", acts };
    s.pets.forEach((p, i) => {
      const v = SPECIES[p.sp], on = s.petOn === i, need = petNeed(p.lv), evoAt = p.stage === 0 ? 5 : p.stage === 1 ? 10 : 99, evoCore = p.stage === 0 ? "core1" : "core2", evoCost = 350 * (p.stage + 1);
      const k0 = acts.length;
      acts.push(() => { s.petOn = on ? -1 : i; G.onPetChange(); G.save(); reopen(); });
      acts.push(() => feed(p, reopen));
      acts.push(() => {
        if (p.stage >= 2) return;
        if (!G.DEV?.isFree()) {
          if (p.lv < evoAt) return;
          if (!bagCount(s, evoCore)) return G.ui.toast(`需要${ITEMS[evoCore].n}`);
          if (s.coin < evoCost) return G.ui.toast("灵石不够");
          bagAdd(s, evoCore, -1); s.coin -= evoCost;
        }
        p.stage++; G.sfx.level(); G.ui.zone(`灵兽进化 · ${v.n}`, STAGE[p.stage]); G.save(); reopen(); });
      body += `<div class="li"><div><b>${v.n}</b> <span class="tag">${STAGE[p.stage]} · Lv${p.lv}</span>${on ? ' <span class="heart">出战中</span>' : ""}<br><small>${v.skill}：${v.d}<br>经验 ${p.lv >= 15 ? "已满" : `${p.exp}/${need}`}${!free && p.stage < 2 ? ` · Lv${evoAt} 可进化（${ITEMS[evoCore].n}×1 + ${evoCost} 灵石）` : ""}</small></div>
        <div style="flex:none;display:flex;flex-direction:column;gap:4px"><button class="op" data-i="${k0}">${on ? "收回" : "出战"}</button><button class="op" data-i="${k0 + 1}">喂食</button><button class="op${(free || p.lv >= evoAt) && p.stage < 2 ? "" : " dis"}" data-i="${k0 + 2}">进化</button></div></div>`;
    });
    return { body: `<p><small>喂灵草或妖丹涨经验；出战时你的攻击 ×1.08，采集有机会多得一株。</small></p>` + body, acts };
  }
  function feed(p, reopen) {
    const s = S(); const id = Object.keys(FEED).find((k) => bagCount(s, k) > 0);
    if (p.lv >= 15) return G.ui.toast("已经长到头了");
    if (G.DEV?.isFree()) {
      p.lv++; G.sfx.level(); G.save(); reopen(); return;
    }
    if (!id) return G.ui.toast("行囊里没有灵草或妖丹");
    bagAdd(s, id, -1); p.exp += 40 + 15 * FEED[id];
    while (p.lv < 15 && p.exp >= petNeed(p.lv)) { p.exp -= petNeed(p.lv); p.lv++; G.ui.toast(`${SPECIES[p.sp].n} 升到 Lv${p.lv}`); G.sfx.level(); }
    G.ui.toast(`喂了${ITEMS[id].n}`); G.save(); reopen();
  }
  function adoptKun() {
    const s = S();
    s.pets ||= [];
    if (s.pets.some(p => p.sp === "kun")) return;
    s.pets.push({ sp: "kun", lv: 1, stage: 0, exp: 0 });
    if (!(s.petOn >= 0)) s.petOn = s.pets.length - 1;
    G.onPetChange(); G.ui.toast("灵兽认主 · 鲲鹏幼崽");
  }
  return { adoptKun, update, place, spawn, despawn, buyPanel, menuPage, active: () => !!cur(), current: cur, chestMul: () => (cur() ? 1.25 : 1) };
}
