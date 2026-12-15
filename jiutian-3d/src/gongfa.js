import { affinity, artCd, artForce, burning, fate, learnRate, manaCost } from "./ziwei-bonus.js";
import { STAR_ARTS } from "./ziwei-arts.js";
import { freeUpgrade } from "./dev-rules.js";
import { CITY_ARTS, createCityArts } from "./gongfa-ch4.js";
import { SEA_ARTS, createSeaArts } from "./gongfa-sea.js";
import { specialOf, spiritSlots, spiritLocked, RUYI_U } from "./special-weapons.js";
// 功法修炼与 Q / E / U 三槽自由配招系统
// 核心设计理念：
// 1. 普通兵器只决定「修行路线与普攻形态」，主动技能由主角自主修习、升重并装配到 Q / E / U 三槽的【功法】决定；
// 2. 唯有【如意金箍棒】等传世特殊奇兵自带器灵专属神通（握持时接管 Q/E，U 槽仍可自由搭配自修功法）；
// 3. 持对应流派兵器施展本道统功法时触发「器法合一」（威力 +20% · 灵力消耗 -15%），亦可跨流派自由兼修护体/医道/雷法/身法。
import {
  disposeFxGroup,
  fxSwordBoltCast, buildSwordBoltMesh, fxSwordRushGhost,
  buildFrostZoneGroup, updateFrostZoneGroup, fxSwordRainCast,
  fxSaberWaveLaunch, fxSaberSpinTornado, fxSaberBloodCross, fxBloodDrainOrb,
  fxGourdStormCast, buildSlaySwordMesh, fxSlaySwordLotusBloom,
  fxMageIceSpikes, fxMageFireLotus, fxMageThunderCloud,
  buildWoodZoneGroup, updateWoodZoneGroup,
  fxBodyGoldenBell, fxBodySlamImpact, fxBodyLionRoar,
  buildFireflyDecoyGroup, updateFireflyDecoyGroup, fxFireflyExplode
} from "./gongfa-vfx.js";

import { owns, rnd, angDiff, record, clamp } from "./runtime.js";
import { SCHOOL_NAMES, WEAPON_REQ_NAMES, GONGFA, DEFAULT_STYLE_GF, LV_NAMES, UPGRADE_COSTS } from "./gongfa-data.js";
import { meridian } from "./gear-ch5.js";
export * from "./gongfa-data.js";

/**
 * 严格判定某门功法在当前所持兵刃道统 curSid 下是否允许装入技能槽并施展：
 * 1. reqWeapon：专器绑定招式（剑法/刀法/剑葫技/御杖大术），必须当前手持对应流派武器！
 * 2. reqArtOrWeapon：高阶体道重拳（如《崩山裂地拳》），需佩戴拳套，或已正式入门体修流派（art_body）方可跨兵刃施展！
 * 3. 其余标有 genericTag 的通用护体/音功/掐诀雷咒/医阵/奇门身法：只要已习得即可跨兵刃自由装配。
 */
export function checkGongfaEquip(S, id, curSid) {
  const d = typeof id === "string" && owns(GONGFA, id) && GONGFA[id];
  if (!d) return { ok: false, tag: "未知", reason: "未知功法" };
  if (!S || !S.gf || !S.gf[id]) return { ok: false, tag: "未习得", reason: `尚未修习《${d.n}》` };
  if (d.realm && !freeUpgrade(S) && !(S.realm >= d.realm)) return { ok: false, tag: "需元婴", reason: `《${d.n}》须凝成元婴方能施展` };
  if (d.reqWeapon && spiritSlots(S)) return { ok: false, tag: "器灵占槽", reason: "神兵器灵在身，空出的技能槽仅可装配通用功法" };
  if (d.reqWeapon) {
    const tag = WEAPON_REQ_NAMES[d.reqWeapon] || "专器专用";
    if (curSid !== d.reqWeapon) {
      return { ok: false, tag, reason: `《${d.n}》属${SCHOOL_NAMES[d.school]}兵刃技，${tag}方能装配施展` };
    }
    return { ok: true, tag };
  }
  if (d.reqArtOrWeapon) {
    const artOk = freeUpgrade(S) || !!(S.flags && S.flags["art_" + d.reqArtOrWeapon]);
    if (curSid !== d.reqArtOrWeapon && !artOk) {
      return {
        ok: false,
        tag: "需拳套、长枪或修体道",
        reason: `《${d.n}》需装备【拳套/缠手带/守门破阵枪】，或向武沧/赵大川修习【体修真解】后方可跨兵刃施展`
      };
    }
    return { ok: true, tag: d.genericTag || "通用拳法" };
  }
  return { ok: true, tag: d.genericTag || "全流派通用" };
}

/** 获取当前已习得且在 curSid 兵刃下合法可装配的全部功法（本流派优先排序） */
export function listUsableGongfa(S, curSid) {
  if (!S || !S.gf) return [];
  return Object.keys(GONGFA)
    .filter((id) => S.gf[id] && checkGongfaEquip(S, id, curSid).ok)
    .sort((a, b) => {
      const sa = GONGFA[a].school === curSid ? 0 : 1;
      const sb = GONGFA[b].school === curSid ? 0 : 1;
      return sa - sb;
    });
}

/** 清洗 Q/E/U 槽位：凡未习得或与当前所持兵刃冲突的专属技能立即卸下；必要时从当前可用功法中补位 */
export function sanitizeSlots(S, curSid = "sword", autoFill = false) {
  if (!S) return;
  if (!record(S.slots)) S.slots = { q: null, e: null, u: null };
  const lockedQE = spiritSlots(S), lk = (k) => spiritLocked(S, k);
  const used = new Set();
  for (const k of ["q", "e", "u"]) {
    if (lk(k)) { S.slots[k] = null; continue; }
    const gid = S.slots[k];
    if (!gid || used.has(gid) || !checkGongfaEquip(S, gid, curSid).ok) {
      S.slots[k] = null;
    } else {
      used.add(gid);
    }
  }
  if (autoFill) {
    const usable = listUsableGongfa(S, curSid);
    const targetKeys = ["q", "e", "u"].filter((k) => !lk(k));
    for (const k of targetKeys) {
      if (S.slots[k]) continue;
      // U 槽默认只在已拥有至少 3 门可用功法或已学通用大招时自动补入，保持前期简洁
      if (k === "u" && !lockedQE && usable.length < 3 && !S.flags?.gotS3) continue;
      const pick = usable.find((id) => !used.has(id));
      if (pick) { S.slots[k] = pick; used.add(pick); }
    }
  } else if (!lockedQE && !S.slots.q && !S.slots.e && !S.slots.u) {
    // 若玩家从未刻意全卸空，且切换武器后三槽全空，至少为 Q 槽填上当前兵刃可用的第一门已学功法
    if (!S._manualEmpty) {
      const usable = listUsableGongfa(S, curSid);
      if (usable[0]) S.slots.q = usable[0];
    }
  }
}

/** 切换兵刃道统时：保存旧流派配招记忆，恢复新流派配招并强制剔除不兼容的兵刃技能 */
export function switchWeaponSlots(S, prevSid, nextSid) {
  if (!S) return;
  if (!record(S.slotPresets)) S.slotPresets = {};
  // 同一流派的普通武器和器灵绝不能共写预设；老档缺少预设键时先保留原道统。
  const prev = S._slotKey || prevSid, next = specialOf(S)?.atkStyle || nextSid;
  if (typeof prev === "string" && record(S.slots) && (prev.startsWith("sb_") || owns(SCHOOL_NAMES, prev) || prev === "rod")) {
    S.slotPresets[prev] = { q: S.slots.q || null, e: S.slots.e || null, u: S.slots.u || null };
  }
  S._lastSlotSid = nextSid; S._slotKey = next; S._manualEmpty = 0;
  const saved = S.slotPresets[next];
  S.slots = record(saved) ? { q: saved.q, e: saved.e, u: saved.u } : { q: null, e: null, u: spiritSlots(S) ? S.slots?.u : null };
  sanitizeSlots(S, nextSid, !saved || (!spiritSlots(S) && !saved.q && !saved.e));
  S.slotPresets[next] = { ...S.slots };
}

/** 确保存档功法字典 S.gf 与三槽配招 S.slots 完整、无损迁移老存档进度并强制剔除非本兵刃专属技能 */
export function ensureGongfa(S, curSid = "sword") {
  if (!S) return;
  if (!record(S.gf)) S.gf = {};
  for (const id of Object.keys(S.gf)) {
    if (!owns(GONGFA, id) || !(S.gf[id] > 0)) delete S.gf[id];
    else S.gf[id] = Math.floor(clamp(Number(S.gf[id]), 1, 3));
  }
  if (!record(S.slotPresets)) S.slotPresets = {};

  // 老存档已达成剧情节点的自动补发对应功法（注意：绝不因单纯换上一把未修习流派的白板武器而凭空赠送未学功法！）
  const F = S.flags || {}, Q = S.q || {};
  if ((S.realm >= 1 || F.art_sword) && !Object.keys(S.gf).length) {
    const initGf = DEFAULT_STYLE_GF[curSid] || "gf_sword_bolt";
    S.gf[initGf] = 1;
  }
  if (F.art_sword && !S.gf.gf_sword_bolt) S.gf.gf_sword_bolt = 1;
  if (F.gotS2 && !S.gf.gf_sword_rain) S.gf.gf_sword_rain = 1;
  if (F.gotS3 && !S.gf.gf_mage_thunder) S.gf.gf_mage_thunder = 1;
  if (F.hanDone && !S.gf.gf_sword_rush) S.gf.gf_sword_rush = 1;
  if (F.caveSearched && !S.gf.gf_sword_frost) S.gf.gf_sword_frost = 1;
  if (F.wthSaved && !S.gf.gf_saber_wave) S.gf.gf_saber_wave = 1;
  if (F.art_saber) {
    if (!S.gf.gf_saber_wave) S.gf.gf_saber_wave = 1;
    if (!S.gf.gf_saber_spin) S.gf.gf_saber_spin = 1;
  }
  if (F.bossDead && !S.gf.gf_saber_blood) S.gf.gf_saber_blood = 1;
  if ((F.cellarMet || F.art_gourd) && !S.gf.gf_gourd_orbit) S.gf.gf_gourd_orbit = 1;
  if (F.steleMedDone && !S.gf.gf_mage_ice) S.gf.gf_mage_ice = 1;
  if (F.art_mage) {
    if (!S.gf.gf_mage_ice) S.gf.gf_mage_ice = 1;
    if (!S.gf.gf_mage_fire) S.gf.gf_mage_fire = 1;
  }
  if ((Q.s2 === "done" || Q.s4 === "done") && !S.gf.gf_mage_wood) S.gf.gf_mage_wood = 1;
  if ((F.stoneLockDone || F.art_body) && !S.gf.gf_body_shield) S.gf.gf_body_shield = 1;
  if (F.zdcBody && !S.gf.gf_body_slam) S.gf.gf_body_slam = 1;
  if (F.zdcDone && !F.zdcBody && !S.gf.gf_body_shield) S.gf.gf_body_shield = 1;
  if (F.waterfallBody && !S.gf.gf_body_roar) S.gf.gf_body_roar = 1;
  if (F.ayDone && !S.gf.gf_misc_firefly) S.gf.gf_misc_firefly = 1;

  const firstInit = !record(S.slots);
  if (firstInit) S.slots = { q: null, e: null, u: null };
  // 若记录的上次校验兵刃道统与当前不同，自动执行流派配招切换与非法招式清洗
  const key = specialOf(S)?.atkStyle || curSid;
  const previous = S._slotKey || S._lastSlotSid;
  if (previous && previous !== key) switchWeaponSlots(S, S._lastSlotSid, curSid);
  else {
    S._lastSlotSid = curSid; S._slotKey = key;
    sanitizeSlots(S, curSid, firstInit);
  }
}

/** 习得一门新功法（仅当与当前所持兵刃兼容时才自动填入空槽，否则提示需对应兵刃） */
export function learnGongfa(G, id, quiet = false) {
  const S = G.S, d = GONGFA[id]; if (!S || !d) return false;
  const sid = G.EQ ? G.EQ.curStyleId() : "sword";
  ensureGongfa(S, sid);
  const fresh = !S.gf[id];
  if (fresh) {
    S.gf[id] = 1;
    const chk = checkGongfaEquip(S, id, sid);
    const lockedQE = spiritSlots(S);
    if (chk.ok) {
      S._manualEmpty = 0;
      if (!spiritLocked(S, "q") && !S.slots.q) S.slots.q = id;
      else if (!spiritLocked(S, "e") && !S.slots.e && S.slots.q !== id) S.slots.e = id;
      else if (!spiritLocked(S, "u") && !S.slots.u && S.slots.q !== id && S.slots.e !== id) S.slots.u = id;
      S.slotPresets[S._slotKey || sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
    }
    if (!quiet) {
      G.sfx.level();
      const sub = chk.ok
        ? `${SCHOOL_NAMES[d.school]} · 当前兵刃可用，可在菜单「功法」配招与升重`
        : `${SCHOOL_NAMES[d.school]} · ${chk.tag}方可在「功法」页装配施展`;
      G.ui.zone(`领悟功法 · 《${d.n}》`, sub);
    }
  } else if (S.gf[id] < 3) {
    S.gf[id]++;
    if (!quiet) G.ui.toast(`《${d.n}》精进至【${LV_NAMES[S.gf[id]]}】！`);
  }
  if (G.EQ) G.EQ.syncSkillBar();
  G.refreshHud();
  return fresh;
}

/** 计算功法在当前重数与当前武器流派下的实际冷却、灵力消耗与威力倍率 */
export function gongfaStats(S, id, curSid) {
  const d = GONGFA[id]; if (!d) return null;
  const lv = (S && S.gf && S.gf[id]) || 1;
  const match = d.school === "any" || d.school === curSid;
  const mp = Math.max(6, manaCost(S,curSid,d.mp * (match && d.school !== "any" ? 0.85 : 1)));
  const cd = +(d.cd * artCd(S,id) * (lv === 3 ? 0.85 : lv === 2 ? 0.92 : 1)).toFixed(2);
  const lvMul = lv === 3 ? 1.34 : lv === 2 ? 1.16 : 1.0;
  const synMul = match && d.school !== "any" ? 1.2 : 1.0;
  // 命契普通攻击已在命中处乘入；跨道统功法只取自身流派，避免双算。
  const fitRatio=affinity(S,d.school)/affinity(S,curSid);
  return { d, lv, match, mp, cd, mul: lvMul * synMul * fitRatio * artForce(S,id) };
}

/* ---------- 功法的实战释放与持续场域更新 ---------- */
export function createGongfaRuntime(G, helpers) {
  const { dealHit, breakWind, nearestFoe, startSpin, startOrbit, grantBodyBuff } = helpers;
  const sea = createSeaArts(G, helpers), ch4 = createCityArts(G, helpers);
  const zones = []; // 地面持续阵法（寒霜剑阵 / 青木回春阵 / 萤火幻身灯）

  function clearZones() {
    for (const z of zones) if (z.mesh) disposeFxGroup(G.gfx.scene, z.mesh);
    zones.length = 0; sea.reset(); ch4.reset();
  }

  function execute(id) {
    const S = G.S, P = G.P, sid = G.EQ.curStyleId();
    const st = gongfaStats(S, id, sid); if (!st) return false;
    const { d, lv, mul } = st;
    const t = nearestFoe(12.5); if (t) P.face = Math.atan2(t.x - P.x, t.z - P.z);
    const dx = Math.sin(P.face), dz = Math.cos(P.face);

    if (STAR_ARTS[id]) return G.ZW.arts.cast(id,st,t,dealHit);
    if (id === "gf_misc_meridian") return meridian(G,helpers,st);
    if (CITY_ARTS[id]) return ch4.execute(id, st, t);
    if (SEA_ARTS[id]) return sea.execute(id, st, t);
    switch (id) {
      case "gf_sword_bolt": {
        P.castT = 0.28; G.sfx.cast(); G.sfx.fly();
        G.fx.sparkle(P.x, P.y + 1.4, P.z, 0xbfe9ff, 8);
        fxSwordBoltCast(G, P.x, P.y, P.z, P.face, lv);
        G.fx.projectile({
          kind: "custom", mesh: buildSwordBoltMesh(lv), sharedGeo: true,
          x: P.x + dx * 0.65, y: P.y + 1.05, z: P.z + dz * 0.65, dx, dz, speed: 20.5, life: 0.94, h: 1.05, color: 0x9ef4ff,
          pierce: 1 + lv, hitSet: new Set(),
          onUpdate(p) {
            if (Math.random() < 0.9) G.fx.add({ x: p.g.position.x, y: p.g.position.y, z: p.g.position.z, vx: -p.dx * 1.2, vy: 0.1, vz: -p.dz * 1.2, life: 0.24, size: 0.12, color: lv >= 3 ? 0xffe680 : 0x9ef4ff, glow: 1, shrink: true });
          },
          hitTest(x, z, p) {
            for (const f of [...G.foes]) {
              if (f.dead || p.hitSet.has(f)) continue;
              if (Math.hypot(f.x - x, f.z - z) < f.d.r + 0.66) {
                p.hitSet.add(f); dealHit(f, 1.72 * mul, p.dx, p.dz, 4.2, true); breakWind(f, "破招", 0.65);
                G.fx.sparkle(f.x, f.y + 1.0, f.z, 0xbef4ff, 8);
                if (--p.pierce <= 0) return true;
              }
            }
            return false;
          }
        });
        break;
      }

      case "gf_sword_rush": {
        // 疾风连环剑：无敌三连折线突刺斩 + 青电剑客残影与交错闪电剑痕
        P.castT = 0.42; P.inv = Math.max(P.inv, 0.48);
        const stepSlash = (step) => {
          const foe = nearestFoe(6.5);
          if (foe) P.face = Math.atan2(foe.x - P.x, foe.z - P.z);
          const sx = Math.sin(P.face), sz = Math.cos(P.face);
          fxSwordRushGhost(G, P.x, P.y, P.z, P.face, lv);
          P.vx = sx * 14.5; P.vz = sz * 14.5;
          G.sfx.swing(step % 3); G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2.48, arc: Math.PI * 1.15, dir: step % 2 ? -1 : 1, life: 0.24 });
          for (const f of [...G.foes]) {
            if (!f.dead && Math.hypot(f.x - P.x, f.z - P.z) < 2.55 + f.d.r) {
              dealHit(f, 0.82 * mul, sx, sz, 3.2, true); breakWind(f, "疾刺", 0.4);
            }
          }
        };
        stepSlash(0);
        G.fx.schedule(0.14, () => stepSlash(1));
        G.fx.schedule(0.28, () => stepSlash(2));
        break;
      }

      case "gf_sword_frost": {
        // 寒霜剑阵：六芒冰霜灵阵 + 斜插半透明玄冰巨剑柱 + 旋转冰晶飞剑 + 飘雪寒雾
        P.castT = 0.35; G.sfx.cast();
        let tx = P.x + dx * 3.4, tz = P.z + dz * 3.4;
        if (t && Math.hypot(t.x - P.x, t.z - P.z) < 8.5) { tx = t.x; tz = t.z; }
        const ty = G.groundH(tx, tz), rad = 2.8 + lv * 0.2;
        G.fx.swordArray(tx, ty, tz, rad);
        const grp = buildFrostZoneGroup(tx, ty, tz, rad, lv);
        G.gfx.scene.add(grp);
        zones.push({ kind: "frost", x: tx, y: ty, z: tz, r: rad, t: 4.5, tick: 0.05, mul, lv, mesh: grp });
        break;
      }

      case "gf_sword_rain": {
        // 万剑归宗：头顶金色剑印阵图 + 高空悬停万剑齐指暴雨插地留影 + 追踪飞剑齐射
        P.castT = 0.65; P.inv = Math.max(P.inv, 0.65); G.sfx.cast(); G.sfx.rain();
        let cx = P.x + dx * 3.5, cz = P.z + dz * 3.5;
        if (t && Math.hypot(t.x - P.x, t.z - P.z) < 10) { cx = t.x; cz = t.z; }
        const cy = G.groundH(cx, cz), rad = 3.2 + lv * 0.35;
        G.fx.ring(P.x, P.y + 0.1, P.z, 6.2, 0xffe478, 0.5);
        fxSwordRainCast(G, P, cx, cy, cz, rad, lv, () => {
          for (const f of [...G.foes]) {
            if (!f.dead && Math.hypot(f.x - cx, f.z - cz) <= rad + f.d.r) dealHit(f, 0.65 * mul, 0, 0, 1.5, true);
          }
        });
        const cnt = 7 + lv * 2;
        const targets = G.foes.filter((f) => !f.dead && Math.hypot(f.x - P.x, f.z - P.z) < 10);
        for (let i = 0; i < cnt; i++) {
          const ang = i / cnt * 6.283, tg = targets.length ? targets[i % targets.length] : null;
          G.fx.projectile({
            kind: "sword", x: P.x, y: P.y + 2.4, z: P.z, dx: Math.sin(ang), dz: Math.cos(ang), speed: 18.2, life: 1.15, h: 1.0, color: i % 2 ? 0xffe478 : 0xdff6ff, delay: 0.22 + i * 0.04,
            follow: () => ({ x: P.x + Math.sin(ang + performance.now() / 160) * 1.15, y: P.y + 2.35, z: P.z + Math.cos(ang + performance.now() / 160) * 1.15 }),
            homing: tg ? () => (tg.dead ? null : tg) : null, onLaunch: () => G.sfx.fly(),
            hitTest(x, z, p) { for (const f of [...G.foes]) { if (!f.dead && Math.hypot(f.x - x, f.z - z) < f.d.r + 0.55) { dealHit(f, 0.64 * mul, p.dx, p.dz, 2.5, true); return true; } } return false; }
          });
        }
        break;
      }

      case "gf_saber_wave": {
        P.castT = 0.32; P.vx = dx * 6; P.vz = dz * 6;
        G.sfx.swing(2); G.sfx.cast();
        fxSaberWaveLaunch(G, P.x, P.y, P.z, dx, dz, lv, (x, z, p) => {
          for (const f of [...G.foes]) {
            if (f.dead || p.hitSet.has(f)) continue;
            if (Math.hypot(f.x - x, f.z - z) < f.d.r + 1.25) {
              p.hitSet.add(f); f.brk = 5; dealHit(f, 2.0 * mul, dx, dz, 6, true); breakWind(f, "破甲", 0.65);
            }
          }
          return false;
        });
        break;
      }

      case "gf_saber_spin": {
        const dur = 1.35 + lv * 0.12;
        startSpin(dur, "fire", 0.9 * mul);
        fxSaberSpinTornado(G, dur, lv);
        P.castT = 0.35; G.sfx.cast();
        G.ui.float("狂风旋刀", { x: P.x, y: P.y + 2.1, z: P.z }, "crit");
        break;
      }

      case "gf_saber_blood": {
        // 血煞燃魂斩：巨型立体暗红黑焰十字裂空刀芒 + 命中血色灵珠飞回主角吸血
        const costHp = Math.floor(P.hp * 0.1);
        if (P.hp > costHp + 2) P.hp -= costHp;
        const lowBonus = 1 + (1 - P.hp / P.maxHp) * 0.65;
        P.castT = 0.42; P.vx = dx * 7.5; P.vz = dz * 7.5;
        G.sfx.swing(2); G.sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, 0.42);
        fxSaberBloodCross(G, P.x, P.y, P.z, P.face, lv);
        G.fx.bossLeapSlam(P.x + dx * 1.6, P.y, P.z + dz * 1.6, 2.6, "blood");
        let healSum = 0;
        for (const f of [...G.foes]) {
          if (f.dead) continue;
          const fx = f.x - P.x, fz = f.z - P.z, dist = Math.hypot(fx, fz);
          if (dist < 3.6 + f.d.r && Math.abs(angDiff(Math.atan2(fx, fz), P.face)) < 1.35) {
            f.brk = 6; dealHit(f, 2.45 * mul * lowBonus, dx, dz, 7.5, true); breakWind(f, "血斩", 0.8);
            fxBloodDrainOrb(G, f.x, f.a.root.position.y, f.z, lv >= 3 ? 3 : 2);
            healSum += Math.round(P.maxHp * 0.08);
          }
        }
        if (healSum > 0) {
          P.hp = Math.min(P.maxHp, P.hp + Math.min(healSum, Math.round(P.maxHp * 0.28)));
          G.ui.float("+" + Math.min(healSum, Math.round(P.maxHp * 0.28)) + " 嗜血", { x: P.x, y: P.y + 2.0, z: P.z }, "heal");
        }
        break;
      }

      case "gf_gourd_orbit": {
        startOrbit(2 + lv, 5.5, 0.54 * mul, lv);
        P.castT = 0.28; G.sfx.cast(); G.sfx.fly();
        G.ui.float("灵剑护主", { x: P.x, y: P.y + 2.1, z: P.z }, "info");
        break;
      }

      case "gf_gourd_storm": {
        // 剑气倾城：头顶倾斜浮现巨型养剑葫虚影，葫口喷涌十余柄流光飞剑轰炸
        P.castT = 0.6; P.inv = Math.max(P.inv, 0.55); G.sfx.cast(); G.sfx.rain();
        const cnt = 12 + lv * 2, col = lv >= 3 ? 0xffe478 : 0x9ff2ff;
        const tx = t ? t.x : P.x + dx * 5.0, tz = t ? t.z : P.z + dz * 5.0;
        const mouth = fxGourdStormCast(G, P, tx, tz, lv);
        const targets = G.foes.filter((f) => !f.dead && Math.hypot(f.x - P.x, f.z - P.z) < 12);
        for (let i = 0; i < cnt; i++) {
          const ang = Math.atan2(tx - P.x, tz - P.z) + (Math.random() - 0.5) * 1.15;
          const tg = targets.length ? targets[i % targets.length] : null;
          G.fx.projectile({
            kind: "gourd_sword", gilded: lv >= 3 && i % 2 === 0, scale: 0.95,
            x: mouth.mx, y: mouth.my, z: mouth.mz, dx: Math.sin(ang), dz: Math.cos(ang), speed: 20.5, life: 1.05, h: 1.08, color: i % 3 === 0 ? 0xffe478 : col, delay: 0.14 + i * 0.042,
            curve: (i % 2 === 0 ? 1 : -1) * 0.28,
            homing: tg ? () => (tg.dead ? null : tg) : null, onLaunch: () => G.sfx.fly(),
            hitTest(x, z, p) { for (const f of [...G.foes]) { if (!f.dead && Math.hypot(f.x - x, f.z - z) < f.d.r + 0.54) { dealHit(f, 0.62 * mul, p.dx, p.dz, 2.8, true); breakWind(f, "剑落", 0.4); return true; } } return false; }
          });
        }
        break;
      }

      case "gf_gourd_slay": {
        // 斩仙飞剑引：Blender 精雕古篆雷翼斩仙巨剑一剑贯日 + 爆开金色剑莲
        P.castT = 0.36; G.sfx.cast(); G.sfx.fly();
        G.fx.ring(P.x, P.y + 1.1, P.z, 2.4, 0xffd858, 0.32, true);
        G.ui.float("请宝贝转身", { x: P.x, y: P.y + 2.2, z: P.z }, "crit");
        const tg = nearestFoe(13);
        G.fx.projectile({
          kind: "custom", mesh: buildSlaySwordMesh(lv), sharedGeo: true,
          x: P.x + dx * 0.7, y: P.y + 1.4, z: P.z + dz * 0.7, dx, dz, speed: 22.5, life: 0.98, h: 1.4, color: 0xffdf66,
          homing: tg ? () => (tg.dead ? null : tg) : null,
          onUpdate(p, dt) {
            p.g.rotation.z += dt * 3.8;
            if (Math.random() < 0.95) G.fx.add({ x: p.g.position.x + (Math.random() - 0.5) * 0.4, y: p.g.position.y + (Math.random() - 0.5) * 0.3, z: p.g.position.z + (Math.random() - 0.5) * 0.4, vx: -p.dx * 1.5, vy: 0.25, vz: -p.dz * 1.5, life: 0.28, size: 0.14, color: 0xffe478, color2: 0x8cf6ff, glow: 1, shrink: true });
          },
          hitTest(x, z, p) {
            for (const f of [...G.foes]) {
              if (f.dead) continue;
              if (Math.hypot(f.x - x, f.z - z) < f.d.r + 0.82) {
                const bossMul = f.d.boss || f.d.elite ? 1.35 : 1.0;
                f.brk = 6;
                G.sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, 0.4);
                fxSlaySwordLotusBloom(G, f.x, f.a.root.position.y, f.z, lv);
                G.damageFoe(f, P.atk * 2.85 * mul * bossMul * (1.72+(fate(S).fire?.16:0)) * affinity(S,sid) * (S.flags.zwRebel?1.05:1) * (burning(S,P)?1.18:1), true, p.dx, p.dz, 7.5);
                breakWind(f, "斩仙", 1.1);
                return true;
              }
            }
            return false;
          }
        });
        break;
      }

      case "gf_mage_ice": {
        P.castT = 0.3;
        let tx = P.x + dx * 3.8, tz = P.z + dz * 3.8;
        if (t && Math.hypot(t.x - P.x, t.z - P.z) < 9.5) { tx = t.x; tz = t.z; }
        const ty = G.groundH(tx, tz), rad = 2.6 + lv * 0.2;
        G.sfx.cast(); G.sfx.boom();
        fxMageIceSpikes(G, tx, ty, tz, rad, lv);
        G.fx.petKunTide(tx, ty, tz, rad * 0.9);
        for (const f of [...G.foes]) {
          if (f.dead || Math.hypot(f.x - tx, f.z - tz) > 2.8 + lv * 0.2 + f.d.r) continue;
          dealHit(f, 1.82 * mul, 0, 0, 2.5, true);
          if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.5 : 1.45); breakWind(f, "冰封", 1.0); }
        }
        break;
      }

      case "gf_mage_fire": {
        // 三昧真火环：周身绽放立体火焰莲花震退圈 + 齐射爆炎火鸦弹体
        P.castT = 0.5; P.inv = Math.max(P.inv, 0.45); G.sfx.cast(); G.sfx.boom();
        fxMageFireLotus(G, P.x, P.y, P.z, 3.0 + lv * 0.2, lv);
        for (const f of [...G.foes]) {
          if (f.dead) continue;
          const fx = f.x - P.x, fz = f.z - P.z, dist = Math.hypot(fx, fz);
          if (dist < 3.1 + f.d.r) dealHit(f, 1.3 * mul, fx / (dist || 1), fz / (dist || 1), 5.5, true, 0, { element: "fire" });
        }
        const cnt = 4 + lv;
        const targets = G.foes.filter((f) => !f.dead && Math.hypot(f.x - P.x, f.z - P.z) < 11);
        for (let i = 0; i < cnt; i++) {
          const ang = i / cnt * 6.283, tg = targets.length ? targets[i % targets.length] : null;
          G.fx.projectile({
            kind: "flamecrow", x: P.x + Math.sin(ang) * 0.95, y: P.y + 1.25, z: P.z + Math.cos(ang) * 0.95, dx: Math.sin(ang), dz: Math.cos(ang), speed: 16.0, life: 1.05, h: 1.0, delay: 0.08 + i * 0.045,
            homing: tg ? () => (tg.dead ? null : tg) : null,
            hitTest(x, z, p) {
              for (const f of [...G.foes]) {
                if (!f.dead && Math.hypot(f.x - x, f.z - z) < f.d.r + 0.58) {
                  G.fx.petFoxHit(x, G.groundH(x, z), z);
                  for (const o of [...G.foes]) if (!o.dead && Math.hypot(o.x - x, o.z - z) < 1.9 + o.d.r) dealHit(o, 0.78 * mul, p.dx, p.dz, 3.2, true, 0, { element: "fire" });
                  return true;
                }
              }
              return false;
            }
          });
        }
        break;
      }

      case "gf_mage_thunder": {
        // 五雷正法：乌云雷阵盘压顶 + 分叉立体紫霄雷柱劈落 + 焦黑地面电弧
        P.castT = 0.32; G.sfx.cast();
        let tx = P.x + dx * 4.2, tz = P.z + dz * 4.2;
        if (t) { tx = t.x; tz = t.z; }
        const rad = 2.4 + lv * 0.25;
        const bolt = { x: tx, z: tz };
        G.fx.thunderRune(tx, G.groundH(tx, tz), tz, rad, 0.32, () => bolt);
        fxMageThunderCloud(G, tx, G.groundH(tx, tz), tz, rad, lv);
        G.fx.sparkle(P.x, P.y + 1.8, P.z, 0xd8c8ff, 10);
        G.fx.schedule(0.32, () => {
          if (t && !t.dead) { bolt.x = t.x; bolt.z = t.z; }
          const by = G.groundH(bolt.x, bolt.z);
          G.fx.thunderStrike(bolt.x, by, bolt.z, rad, { palette: lv >= 3 ? "gold" : "thunder", scale: lv >= 3 ? 1.2 : 1.0 });
          if (lv >= 3) G.fx.schedule(0.12, () => G.fx.thunderStrike(bolt.x + 0.45, by, bolt.z - 0.35, rad * 0.85, { palette: "thunder", scale: 0.92 }));
          G.sfx.boom(); G.sfx.hit(true); G.gfx.shake = Math.max(G.gfx.shake, 0.42);
          for (const f of [...G.foes]) {
            if (f.dead || Math.hypot(f.x - bolt.x, f.z - bolt.z) > rad + f.d.r) continue;
            dealHit(f, 2.85 * mul, 0, 0, 2.5, true);
            if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.45 : 1.15); breakWind(f, "雷殛", 1.1); }
          }
        });
        break;
      }

      case "gf_mage_wood": {
        // 青木回春阵：翠玉医道灵阵 + 动态生长立体发光青藤灵草 + 飘升回春光瓣
        P.castT = 0.35; G.sfx.heal(); G.fx.petLuanHeal(P.x, P.y, P.z);
        const rad = 3.3 + (lv >= 3 ? 0.35 : 0);
        const grp = buildWoodZoneGroup(P.x, P.y, P.z, rad, lv);
        G.gfx.scene.add(grp);
        G.ui.float("青木回春", { x: P.x, y: P.y + 2.1, z: P.z }, "heal");
        zones.push({ kind: "wood", x: P.x, y: P.y, z: P.z, r: rad, t: 5.0, tick: 0.1, mul, lv, mesh: grp });
        break;
      }

      case "gf_body_shield": {
        // 金刚不坏功：Blender 十二棱古篆护体鎏金金钟罩 3D Mesh（随呼吸脉动）
        const shPct = 0.28 + lv * 0.05;
        P.shield = Math.max(P.shield || 0, Math.round(P.maxHp * shPct));
        grantBodyBuff(5.0);
        G.sfx.cast();
        fxBodyGoldenBell(G, 5.0, lv);
        G.fx.ring(P.x, P.y + 0.1, P.z, 3.1, 0xffd866, 0.38, true);
        G.ui.float("金刚护体", { x: P.x, y: P.y + 2.1, z: P.z }, "heal");
        for (const f of [...G.foes]) {
          if (f.dead) continue;
          const fx = f.x - P.x, fz = f.z - P.z, dist = Math.hypot(fx, fz);
          if (dist < 2.9 + f.d.r) { dealHit(f, 1.2 * mul, fx / (dist || 1), fz / (dist || 1), 6.5, true); breakWind(f, "震退", 0.65); }
        }
        break;
      }

      case "gf_body_slam": {
        // 崩山裂地拳：跃起双拳燃金焰 + 砸地环形崩裂岩块与金色冲击气浪
        P.castT = 0.45; P.inv = Math.max(P.inv, 0.55); P.vx = dx * 10; P.vz = dz * 10;
        G.sfx.cast();
        G.fx.burst(P.x, P.y + 1.35, P.z, 12, { color: [0xfff2a8, 0xffa832], glow: 1, speed: 3.2, life: 0.25, size: 0.12, grav: -1 });
        G.fx.schedule(0.22, () => {
          const rad = 3.5 + lv * 0.2;
          G.sfx.boom(); G.sfx.hit(true); G.gfx.shake = Math.max(G.gfx.shake, 0.48);
          fxBodySlamImpact(G, P.x, P.y, P.z, rad, lv);
          for (const f of [...G.foes]) {
            if (f.dead) continue;
            const fx = f.x - P.x, fz = f.z - P.z, dist = Math.hypot(fx, fz);
            if (dist > rad + f.d.r) continue;
            f.brk = 6; dealHit(f, 2.85 * mul, fx / (dist || 1), fz / (dist || 1), 7.5, true);
            if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.55 : 1.3); breakWind(f, "崩山", 1.15); }
          }
        });
        break;
      }

      case "gf_body_roar": {
        // 血气狂狮吼：Blender 半透明赤金咆哮雄狮兽首 3D 虚影 + 三道立体音波扩散环
        P.castT = 0.32; G.sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, 0.4);
        const rad = 4.6 + lv * 0.3;
        fxBodyLionRoar(G, P.x, P.y, P.z, P.face, rad, lv);
        G.ui.float("狂狮怒吼", { x: P.x, y: P.y + 2.2, z: P.z }, "crit");
        for (const f of [...G.foes]) {
          if (f.dead) continue;
          const fx = f.x - P.x, fz = f.z - P.z, dist = Math.hypot(fx, fz);
          if (dist <= rad + f.d.r) {
            f.brk = 6;
            dealHit(f, 1.55 * mul, fx / (dist || 1), fz / (dist || 1), 7.0, true);
            if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.75 : 1.55); breakWind(f, "震慑", 1.4); }
          }
        }
        break;
      }

      case "gf_misc_firefly": {
        // 萤火幻身步：原地留悬浮旋转青碧八卦竹签萤火灯笼（环绕萤火虫粒子，2.6s 后炸开绚丽翠金星芒）
        const ox = P.x, oy = P.y, oz = P.z;
        P.inv = Math.max(P.inv, 0.5); P.vx = -dx * 13; P.vz = -dz * 13;
        P.mp = Math.min(P.maxMp, P.mp + 10 + lv * 3);
        G.sfx.dash(); G.fx.sparkle(ox, oy + 1.0, oz, 0x68f2b8, 18);
        const decoy = buildFireflyDecoyGroup(ox, oy, oz, lv);
        G.gfx.scene.add(decoy);
        G.ui.float("萤火幻身", { x: P.x, y: P.y + 2.0, z: P.z }, "info");
        zones.push({ kind: "firefly", x: ox, y: oy, z: oz, r: 2.9 + lv * 0.2, t: 2.6, mul, lv, mesh: decoy });
        break;
      }
    }
    return true;
  }

  function update(dt) {
    sea.update(dt); ch4.update(dt);
    const P = G.P, tNow = performance.now() * 0.001;
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]; if (!z) continue; z.t -= dt;
      if (z.kind === "frost") {
        updateFrostZoneGroup(G, z, dt, tNow);
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.55;
          G.fx.sparkle(z.x + rnd(-1, 1), z.y + 0.5, z.z + rnd(-1, 1), 0x9be8ff, 4);
          for (const f of [...G.foes]) {
            if (!f.dead && Math.hypot(f.x - z.x, f.z - z.z) <= z.r + f.d.r) {
              dealHit(f, 0.52 * z.mul, 0, 0, 0.8, true);
              if (!f.dead) f.stun = Math.max(f.stun, f.d.boss ? 0.12 : 0.28);
            }
          }
        }
      } else if (z.kind === "wood") {
        updateWoodZoneGroup(G, z, dt, tNow);
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.85;
          if (!P.dead && Math.hypot(P.x - z.x, P.z - z.z) <= z.r + 0.4) {
            const hAdd = Math.round(P.maxHp * (0.045 + z.lv * 0.01) * (fate(G.S).wood?1.15:1));
            P.hp = Math.min(P.maxHp, P.hp + hAdd);
            P.mp = Math.min(P.maxMp, P.mp + 4 + z.lv);
            G.fx.sparkle(P.x, P.y + 0.9, P.z, 0x7ef2a0, 5);
            G.ui.float("+" + hAdd, { x: P.x, y: P.y + 1.9, z: P.z }, "heal");
            G.refreshHud();
          }
          for (const f of [...G.foes]) {
            if (!f.dead && Math.hypot(f.x - z.x, f.z - z.z) <= z.r + f.d.r) {
              dealHit(f, 0.42 * z.mul, (f.x - z.x) * 0.3, (f.z - z.z) * 0.3, 2.2, true);
            }
          }
        }
      } else if (z.kind === "firefly") {
        updateFireflyDecoyGroup(G, z, dt, tNow);
        for (const f of G.foes) {
          if (!f.dead && Math.hypot(f.x - z.x, f.z - z.z) < 5.0) { f.tx = z.x; f.tz = z.z; }
        }
        if (z.t <= 0 && zones[i] === z) {
          G.sfx.boom();
          fxFireflyExplode(G, z.x, z.y, z.z, z.r, z.lv || 1);
          for (const f of [...G.foes]) {
            if (!f.dead && Math.hypot(f.x - z.x, f.z - z.z) <= z.r + f.d.r) {
              dealHit(f, 1.75 * z.mul, f.x - z.x, f.z - z.z, 4.5, true);
              if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.5 : 1.35); breakWind(f, "星盲", 1.2); }
            }
          }
        }
      }
      if (z.t <= 0 && zones[i] === z) {
        if (z.mesh) disposeFxGroup(G.gfx.scene, z.mesh);
        zones.splice(i, 1);
      }
    }
  }

  /** 菜单「功法」页：严格按当前兵刃分组展示「可装配神通」与「需换对应兵刃的其他道统功法」 */
  function menuPage(reopen) {
    const S = G.S, acts = [], sid = G.EQ.curStyleId(), free=G.DEV?.isFree();
    ensureGongfa(S, sid);
    const lockedQE = spiritSlots(S);
    const curWeaponName = G.EQ.curWeaponName ? G.EQ.curWeaponName() : (SCHOOL_NAMES[sid] || "当前兵刃");
    let body = `<div class="row"><span>当前手持兵刃</span><span><b>${curWeaponName}</b> · <b>${SCHOOL_NAMES[sid] || "棍道·本命奇兵"}</b></span></div>`
      + `<p><small>${lockedQE
        ? "神器阶梯：单持神兵器灵只接管 Q，集齐联动套装解放 E（如意金箍棒解放 U）；空出的槽位可装配任意【通用体术/雷咒/医阵/身法】。"
        : "规则：兵刃专精技（剑法/刀法/剑葫/御杖术）须持对应武器方能施展；通用体术、拳法、掐诀雷咒与奇门身法可跨兵刃兼修（每个流派自动记忆独立配招）。"}</small></p>`;

    // 当前三槽总览
    const slotLabels = [["q", "一式 (Q)"], ["e", "二式 (E)"], ["u", "三式 (U)"]];
    let slotLine = "";
    for (const [sk, sn] of slotLabels) {
      if (spiritLocked(S, sk)) {
        const rst = sk === "u" ? { u: RUYI_U } : G.EQ.curStyle();
        slotLine += `<div class="li"><span class="it-slot"><img class="it-ic" src="${rst[sk].ic}" alt=""></span>`
          + `<div><b>${sn} · <span class="tag">[神兵器灵]</span> 《${rst[sk].n}》</b> <small>(${manaCost(S,sid,rst[sk].mp)} 灵 / ${rst[sk].cd}s)</small><br><small>${rst[sk].d}</small></div></div>`;
      } else {
        const gid = S.slots[sk], gd = gid && GONGFA[gid];
        const k = acts.length;
        if (gd) {
          acts.push(() => {
            S.slots[sk] = null;
            if (!S.slots.q && !S.slots.e && !S.slots.u) S._manualEmpty = 1;
            S.slotPresets[S._slotKey || sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
            G.EQ.syncSkillBar(); G.refreshHud(); G.save(); reopen();
          });
        }
        slotLine += `<div class="row"><span>${sn}</span><span>${gd ? `<b>《${gd.n}》</b>(${LV_NAMES[S.gf[gid]]}) <button class="op" style="padding:1px 6px;font-size:.85em" data-i="${k}">卸</button>` : "<small>未装配（从下方当前可用功法点选装入）</small>"}</span></div>`;
      }
    }
    body += slotLine;

    const allLearned = Object.keys(GONGFA).filter((id) => S.gf[id]);
    const usableList = allLearned.filter((id) => checkGongfaEquip(S, id, sid).ok);
    const lockedList = allLearned.filter((id) => !checkGongfaEquip(S, id, sid).ok);

    const renderGfRow = (id, usable) => {
      const st = gongfaStats(S, id, sid), { d, lv, match, mp, cd } = st;
      const chk = checkGongfaEquip(S, id, sid);
      const eqSlot = ["q", "e", "u"].find((k) => !spiritLocked(S, k) && S.slots[k] === id);
      let btns = `<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">`;
      if (usable) {
        btns += `<div style="display:flex;gap:4px">`;
        for (const [sk, lb] of [["q", "Q"], ["e", "E"], ["u", "U"]]) {
          if (spiritLocked(S, sk)) continue;
          const on = S.slots[sk] === id, idx = acts.length;
          acts.push(() => {
            const recheck = checkGongfaEquip(S, id, G.EQ.curStyleId());
            if (!recheck.ok) return G.ui.toast(recheck.reason);
            for (const ok of ["q", "e", "u"]) if (S.slots[ok] === id) S.slots[ok] = null;
            S.slots[sk] = on ? null : id;
            S._manualEmpty = !S.slots.q && !S.slots.e && !S.slots.u ? 1 : 0;
            S.slotPresets[S._slotKey || sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
            G.EQ.syncSkillBar(); G.refreshHud(); G.save();
            G.ui.toast(S.slots[sk] ? `已将《${d.n}》装入 ${lb} 槽` : `已卸下《${d.n}》`);
            reopen();
          });
          btns += `<button class="op${on ? " on" : ""}" style="padding:2px 7px" data-i="${idx}">${lb}</button>`;
        }
        btns += `</div>`;
      } else {
        const lIdx = acts.length;
        acts.push(() => G.ui.toast(chk.reason));
        btns += `<button class="op dis" style="padding:2px 7px;font-size:.82em" data-i="${lIdx}">🔒 ${chk.tag}</button>`;
      }
      // 升重修炼按钮（即使当前未持对应兵器，依然可静修参悟升重）
      if (lv < 3) {
        const base=UPGRADE_COSTS[lv], c={coin:base.coin,xp:Math.ceil(base.xp/learnRate(S))}, ok = free || (S.xp >= c.xp && S.coin >= c.coin), uIdx = acts.length;
        acts.push(() => {
          if (G.S!==S || S.gf[id]!==lv) return;
          if (!G.DEV?.isFree()) {
            if (S.xp < c.xp) return G.ui.toast(`修为不足（需 ${c.xp} 修为）`);
            if (S.coin < c.coin) return G.ui.toast(`灵石不足（需 ${c.coin} 灵石）`);
            S.xp-=c.xp; G.P.xp=S.xp; S.coin-=c.coin;
          }
          S.gf[id]=lv+1;
          G.sfx.level(); G.fx.sparkle(G.P.x, G.P.y + 1.1, G.P.z, 0xffe066, 14);
          G.ui.toast(`《${d.n}》突破至【${LV_NAMES[lv + 1]}】！威力大增！`);
          G.refreshHud(); G.save(); reopen();
        });
        btns += `<button class="op${free?" on":ok?"":" dis"}" style="padding:2px 6px;font-size:.85em" data-i="${uIdx}">${free?"[调试免耗直升]":`升${LV_NAMES[lv + 1]}(${c.xp}修/${c.coin}石)`}</button>`;
      }
      btns += `</div>`;

      const reqBadge = usable
        ? (d.reqWeapon ? ` <span class="tag">[本器专精]</span>` : ` <span class="tag">[${chk.tag}]</span>`)
        : ` <span class="tag" style="color:#c84b31">[${chk.tag}]</span>`;
      const synTag = usable && match && d.school !== "any" && !lockedQE ? ` <span class="tag">[器法合一+20%]</span>` : "";
      return `<div class="li"${usable || free ? "" : ' style="opacity:.72"'}><span class="it-slot"><img class="it-ic" src="${d.ic}" alt=""></span>`
        + `<div><b>《${d.n}》</b> <small>[${SCHOOL_NAMES[d.school]} · ${LV_NAMES[lv]}]</small>${reqBadge}${synTag}${eqSlot ? ` <b class="tag">(${eqSlot.toUpperCase()}槽)</b>` : ""}<br>`
        + `<small>${d.d}<br>耗灵 ${mp} · 冷却 ${cd}s</small></div>${btns}</div>`;
    };

    body += `<p style="margin-top:.7em"><b class="tag">当前兵刃可装配神通（${usableList.length} 门）</b></p>`;
    if (!usableList.length) {
      body += `<p><small>尚未习得当前兵刃（${SCHOOL_NAMES[sid] || "当前路线"}）的专属功法或通用秘术——可前往下方「机缘线索」向对应前辈/古碑修习！</small></p>`;
    } else {
      for (const id of usableList) body += renderGfRow(id, true);
    }

    if (lockedList.length) {
      body += `<p style="margin-top:.8em"><b class="tag">已习得的其他兵刃专精功法（${lockedList.length} 门 · 切换对应兵刃后可用）</b></p>`;
      for (const id of lockedList) body += renderGfRow(id, false);
    }

    // 未习得功法机缘线索
    const unlearned = Object.keys(GONGFA).filter((id) => !S.gf[id]);
    if (unlearned.length) {
      body += `<p style="margin-top:.8em"><b class="tag">江湖机缘 · 待修习功法线索（${unlearned.length} 门）</b></p>`;
      for (const id of unlearned) {
        const d = GONGFA[id];
        const learn=free?acts.push(()=>{
          if (G.S===S && G.DEV?.isFree() && !S.gf[id]) { G.EQ.learnGongfa(id); G.save(); reopen(); }
        })-1:-1;
        const reqTxt = d.reqWeapon ? WEAPON_REQ_NAMES[d.reqWeapon] : (d.genericTag || "通用");
        body += `<div class="li" style="opacity:.78"><span class="it-slot"><img class="it-ic" src="${d.ic}" alt="" style="filter:grayscale(1);opacity:.55"></span>`
          + `<div><b>《${d.n}》</b> <small>[${SCHOOL_NAMES[d.school]} · ${reqTxt}]</small><br><small>修习机缘：${d.src}</small></div>${free?`<button class="op" data-i="${learn}">免耗修习</button>`:""}</div>`;
      }
    }
    return { body, acts };
  }

  return { execute, update, clearZones, menuPage, sea, ch4 };
}
