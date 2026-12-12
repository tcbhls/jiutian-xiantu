import { live, within, strip } from "./combat-shapes.js";
import { SPECIAL_WEAPONS, specialOf, spiritSlots, createSpecialRuntime } from "./special-weapons.js";
// 装备与六大修行路线普攻系统：剑修(4段) / 刀修(4段破军) / 棍修(如意金箍棒进化) / 养剑葫芦(4段剑意齐射) / 纯法修(灵杖2段/拂尘4段) / 体修(5段拳肘腿肉搏)。
// 主动神通解耦准则：普通武器仅决定「修行路线与普攻形态」，Q/E/U 三槽技能由【功法系统】(gongfa.js) 自由修炼与装配；唯【如意金箍棒】等特殊奇兵自带器灵专属 Q/E 神通。
import { ITEMS, bagCount, bagAdd, svgSlotIcon, coinIcon, resolveIconUrl } from "./items.js";
import { VFX_ASSETS } from "./fx.js";
import { syncRuyiEquip, handleRodAttack, castRodQ, castRodE, openRuyiPanel, RUYI_STAGES, ruyiStage } from "./ruyi.js";
import { GONGFA, ensureGongfa, learnGongfa, gongfaStats, checkGongfaEquip, switchWeaponSlots, createGongfaRuntime } from "./gongfa.js";
import { buildOrbitSwordsGroup, disposeFxGroup } from "./gongfa-vfx.js";

import { owns, rnd, angDiff, record, clamp, finite } from "./runtime.js";
const mkSkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

const ATK_ICONS = {
  saber: mkSkSvg(`<path d="M98,16 C114,34 90,74 46,98 L32,84 C64,58 82,34 98,16 Z" fill="#fff5e6" stroke="#1c1816" stroke-width="7"/><path d="M98,16 C106,30 84,64 46,90 L40,84 C70,60 86,34 98,16 Z" fill="#e0b34a"/><rect x="20" y="92" width="26" height="12" transform="rotate(-45 33 98)" fill="#b5483a" stroke="#1c1816" stroke-width="5"/>`),
  gourd: mkSkSvg(`<circle cx="52" cy="82" r="24" fill="#c8422e" stroke="#1c1816" stroke-width="6"/><circle cx="52" cy="46" r="16" fill="#e05a3a" stroke="#1c1816" stroke-width="6"/><rect x="38" y="58" width="28" height="7" fill="#e0b34a"/><polygon points="108,18 114,24 82,56 74,56 74,48" fill="#fff5e6" stroke="#1c1816" stroke-width="5"/>`),
  mage:  mkSkSvg(`<line x1="24" y1="106" x2="80" y2="46" stroke="#8a5a32" stroke-width="11" stroke-linecap="round"/><circle cx="90" cy="36" r="18" fill="#7fd8ff" stroke="#1c1816" stroke-width="6"/><circle cx="90" cy="36" r="8" fill="#fff5e6"/>`),
  body:  mkSkSvg(`<rect x="28" y="38" width="72" height="54" rx="12" fill="#e0b34a" stroke="#1c1816" stroke-width="7"/><line x1="46" y1="38" x2="46" y2="64" stroke="#1c1816" stroke-width="6"/><line x1="64" y1="38" x2="64" y2="64" stroke="#1c1816" stroke-width="6"/><line x1="82" y1="38" x2="82" y2="64" stroke="#1c1816" stroke-width="6"/><rect x="34" y="26" width="60" height="14" rx="5" fill="#fff5e6" stroke="#1c1816" stroke-width="5"/>`),
  empty: mkSkSvg(`<circle cx="64" cy="64" r="34" fill="none" stroke="#8c7f6a" stroke-width="6" stroke-dasharray="14 10"/>`)
};

/* ---------- 六大修行路线（差异化普攻段数与核心被动机制） ---------- */
export const STYLES = {
  sword: {
    n: "剑修", short: "剑诀",
    desc: "【四段轻灵剑诀】斜削 → 反腕挑云 → 弓步穿心直刺(高暴破招) → 旋身剑花斩出离体半月剑气！",
    atkIc: resolveIconUrl("icons/skills/atk.svg"),
    atk: [
      { motion: "slash_r", dur: 0.29, hit: 0.11, range: 2.05, arc: 1.25, mul: 0.92, lunge: 3.2, kb: 2.6 },
      { motion: "upward_l", dur: 0.30, hit: 0.12, range: 2.15, arc: 1.55, mul: 1.02, lunge: 3.2, kb: 2.8 },
      { motion: "lunge_thrust", dur: 0.34, hit: 0.13, range: 2.85, arc: 0.72, mul: 1.38, lunge: 5.4, kb: 4.5, thrust: 1 },
      { motion: "spin_wave", dur: 0.52, hit: 0.22, range: 2.45, arc: 2.10, mul: 1.65, lunge: 3.6, kb: 5.8, wave: 1 }
    ]
  },
  saber: {
    n: "刀修", short: "霸刀",
    desc: "【四段破军刀】挥刀霸体减伤三成；沉劈碎甲 → 贴身反撩 → 旋身横扫 → 跃步断岳！",
    atkIc: ATK_ICONS.saber,
    atk: [
      { motion: "heavy_open", dur: .46, hit: .23, range: 2.4, arc: 1.55, mul: 1.48, lunge: 3.8, kb: 3.2, brk: 3 },
      { motion: "swift_up", dur: .23, hit: .08, range: 2.35, arc: 1.7, mul: .83, lunge: 4.4, kb: 2.4 },
      { motion: "spin_cleave", dur: .28, hit: .12, range: 2.55, arc: Math.PI, mul: .99, lunge: 2.8, kb: 3.5 },
      { motion: "leap_execution", dur: .68, hit: .34, range: 2.95, arc: 1.75, mul: 2.38, lunge: 6, kb: 8.5, brk: 4.5 }
    ]
  },
  gourd: {
    n: "养剑葫", short: "剑指", ranged: 1,
    desc: "【四段逍遥御剑指】右手负后、左手剑指遥控飞剑穿刺回灵；每命中 4 次凝聚【满盈剑意】自动齐射三柄破空灵剑！",
    atkIc: ATK_ICONS.gourd,
    atk: [
      { motion: "finger_point", dur: 0.28, hit: 0.09, range: 9.2, mul: 0.88, lunge: 0.3, kb: 2.2 },
      { motion: "finger_flick", dur: 0.28, hit: 0.09, range: 9.2, mul: 0.94, lunge: 0.3, kb: 2.4 },
      { motion: "finger_taiji", dur: 0.38, hit: 0.13, range: 9.5, mul: 0.78, count: 2, lunge: -0.4, kb: 3.0 },
      { motion: "finger_volley_backstep", dur: 0.46, hit: 0.16, range: 9.8, mul: 1.28, pierce: 3, lunge: -1.4, kb: 4.2 }
    ]
  },
  mage: {
    n: "纯法修", short: "引灵", ranged: 1,
    desc: "【两段玄法】挥杖点射三颗追踪星弹回灵 → 驻足擎杖，天降五行大阵！",
    atkIc: ATK_ICONS.mage,
    atk: [
      { motion: "staff_point_volley", dur: .38, hit: .09, range: 9.6, mul: .465, count: 3, lunge: .1, kb: 1.25 },
      { motion: "staff_sky_ritual", dur: .67, hit: .39, range: 10, mul: 2.05, sky: 2.6, lunge: 0, kb: 5 }
    ]
  },
  body: {
    n: "体修", short: "武道",
    desc: "【五段狂暴贴身武道】寸拳 → 摆拳 → 铁山靠沉肩破招 → 旋风扫腿 → 双拳气血崩山！拳拳回血，极速压制。",
    atkIc: ATK_ICONS.body,
    atk: [
      { motion: "jab_r", dur: 0.22, hit: 0.08, range: 1.75, arc: 1.30, mul: 0.86, lunge: 4.4, kb: 3.0 },
      { motion: "hook_l", dur: 0.23, hit: 0.09, range: 1.80, arc: 1.50, mul: 0.96, lunge: 4.0, kb: 3.2 },
      { motion: "shoulder_ram", dur: 0.28, hit: 0.11, range: 1.95, arc: 1.40, mul: 1.28, lunge: 5.6, kb: 5.5, shoulder: 1 },
      { motion: "spin_kick", dur: 0.31, hit: 0.12, range: 2.25, arc: 3.14, mul: 1.22, lunge: 3.2, kb: 4.2, kick: 1 },
      { motion: "sky_double_slam", dur: 0.50, hit: 0.22, range: 2.70, arc: 3.14, mul: 2.28, lunge: 5.0, kb: 8.0, fin: 1 }
    ]
  }
};

// 同一道统共用功法与加成，武器只覆盖招式。重战刀的蓄力和伤害同步增长。
const weaponStyles = {
  w_chitong_saber: {
    ...STYLES.saber, short: "战刀",
    atk: [
      { ...STYLES.saber.atk[0], dur: .56, hit: .3, mul: 1.81, range: 2.6 },
      { ...STYLES.saber.atk[1], dur: .27, hit: .1, mul: .87 },
      { ...STYLES.saber.atk[2], dur: .32, hit: .14, mul: 1.16, range: 2.8 },
      { ...STYLES.saber.atk[3], dur: .76, hit: .42, mul: 2.72, range: 3.2, kb: 9.5 }
    ]
  },
  w_fuchen: {
    ...STYLES.mage, short: "云帚",
    desc: "【四段太极云帚】柔挥引气 → 圈云震风退敌 → 回身洒尘 → 太清破障灵波！",
    atk: [
      { motion: "whisk_sweep", dur: .30, hit: .11, range: 9.6, mul: .87, count: 1, lunge: .5, kb: 2 },
      { motion: "whisk_circle_wind", dur: .34, hit: .14, range: 9.6, mul: 1.03, pulse: 2.2, lunge: -.5, kb: 3.5 },
      { motion: "whisk_turn", dur: .32, hit: .12, range: 9.6, mul: .54, count: 2, lunge: .4, kb: 2 },
      { motion: "whisk_palm_wave", dur: .47, hit: .22, range: 10, mul: 1.70, lunge: -1.2, kb: 5 }
    ]
  }
};

/* ---------- 三槽装备总表（武器 w / 护具 a / 法器 b） ---------- */
export const EQUIP = {
  // —— 剑修武器（atkStyle: "sword"） ——
  w_old_sword:   { slot: "w", style: "sword", tier: 1, ic: "sword", n: "旧铁剑", atk: 0, d: "初入青云时随身携带的旧铁剑。", look: { weapon: "sword", swordKind: "old", blade: 0xb8c4ce, sheath: 0x363b42, atkStyle: "sword" } },
  w_qingfeng:    { slot: "w", style: "sword", tier: 1, ic: "sword", n: "青锋剑", atk: 8, crit: 0.06, d: "百炼青钢所铸，锋锐轻灵。暴击 +6%。", look: { weapon: "sword", swordKind: "qingfeng", blade: 0x8be8ff, sheath: 0x23485c, atkStyle: "sword" } },
  w_hanyu:       { slot: "w", style: "sword", tier: 2, ic: "sword", n: "寒玉剑", atk: 17, mp: 20, crit: 0.08, unlockGf: "gf_sword_frost", d: "寒冰铁混玉髓铸就，剑气生寒。暴击 +8%，获得时可共鸣领悟《寒霜剑阵》。", look: { weapon: "sword", swordKind: "hanyu", blade: 0xa8f4ff, sheath: 0xdcebf7, atkStyle: "sword" } },
  // —— 刀修武器（单刀 atkStyle: "saber" / 巨刀 atkStyle: "greatsaber"） ——
  w_wood_saber:  { slot: "w", style: "saber", tier: 1, ic: "saber", n: "百炼砍山刀", atk: 10, hp: 15, d: "王屠户与铁匠铺常用的厚背阔刃刀，劈砍沉猛。", look: { weapon: "saber", saberKind: "cleaver", blade: 0xd4ccc0, sheath: 0x4a3424, atkStyle: "saber" } },
  w_chitong_saber:{ slot: "w", style: "saber", tier: 2, ic: "saber", n: "赤铜战刀", atk: 19, crit: 0.07, d: "赤铜熔炼的重型战刀，刀锋赤红如火。暴击 +7%。", look: { weapon: "saber", saberKind: "war", blade: 0xf49a5e, sheath: 0x5e241c, atkStyle: "saber" } },
  // —— 养剑葫芦（atkStyle: "gourd"） ——
  w_zhu_gourd:   { slot: "w", style: "gourd", tier: 1, ic: "gourd", n: "朱红养剑葫", atk: 11, mp: 18, d: "酒剑仙温养飞剑的朱漆大葫芦，负手剑指一引飞剑自出。", look: { weapon: null, sheath: null, pose: "caster", atkStyle: "gourd", gourd: { tier: 1, body: 0xc83c28, body2: 0x9e281a, rim: 0xe0b34a, sword: 0x8be8ff } } },
  w_zijin_gourd: { slot: "w", style: "gourd", tier: 2, ic: "gourd", n: "紫金养剑葫", atk: 23, mp: 35, crit: 0.1, unlockGf: "gf_gourd_storm", d: "紫金灵藤结胎，内蕴紫电剑丸。暴击 +10%，获得时可悟《剑气倾城》。", look: { weapon: null, sheath: null, pose: "caster", atkStyle: "gourd", gourd: { tier: 2, body: 0x7b46c2, body2: 0x522a8a, rim: 0xf5ca5c, sword: 0xdca6ff } } },
  // —— 纯法修武器（灵杖 atkStyle: "staff_cast" / 拂尘 atkStyle: "whisk"） ——
  w_peach_staff: { slot: "w", style: "mage", tier: 1, ic: "staff", n: "桃木灵杖", atk: 9, mp: 28, d: "百年雷击桃木所制，杖首嵌青灵晶核，引灵顺畅。", look: { weapon: "mage_staff", staffKind: "peach", shaft: 0x7a4a2a, blade: 0x7fe8ff, sheath: null, pose: "caster", atkStyle: "staff_cast" } },
  w_fuchen:      { slot: "w", style: "mage", tier: 2, ic: "staff", n: "太清拂尘", atk: 18, mp: 46, cult: 0.1, proc: "whisk_wind", d: "白玉柄雪丝拂尘，专属拂尘挥洒动作，普攻二段附清风震退近敌。修炼 +10%。", look: { weapon: "whisk", shaft: 0xece6d8, blade: 0xd8f0ff, sheath: null, pose: "caster", atkStyle: "whisk" } },
  w_leizhu:      { slot: "w", style: "mage", tier: 2, ic: "staff", n: "紫霄雷灵杖", atk: 24, mp: 60, crit: 0.08, proc: "thunder", d: "引九天紫电入杖，普攻天象落雷且雷系功法增伤 +15%。暴击 +8%。", look: { weapon: "mage_staff", staffKind: "thunder", shaft: 0x34264e, blade: 0xc99bff, sheath: null, pose: "caster", atkStyle: "staff_cast" } },
  // —— 体修武器（atkStyle: "fist"） ——
  w_wraps:       { slot: "w", style: "body", tier: 1, ic: "fist", n: "药浸缠手带", atk: 8, hp: 40, def: 0.06, d: "药酒浸透的武道缠手布带，拳脚贴身搏杀。减伤 +6%。", look: { weapon: null, sheath: null, gauntlet: 0xdccbb0, gauntletTrim: 0x9e3226, gauntletKind: "wraps", pose: "martial", atkStyle: "fist" } },
  w_iron_fist:   { slot: "w", style: "body", tier: 2, ic: "fist", n: "玄铁重拳套", atk: 17, hp: 80, def: 0.1, d: "乌黑玄铁打造的护臂铁拳，寸拳铁肘裂石。减伤 +10%。", look: { weapon: null, sheath: null, gauntlet: 0x4e5664, gauntletTrim: 0xd2dce6, gauntletKind: "iron", pose: "martial", atkStyle: "fist" } },
  w_jingang:     { slot: "w", style: "body", tier: 2, ic: "fist", n: "金刚镇岳腕", atk: 24, hp: 125, def: 0.14, d: "铭刻古佛金刚纹的赤金护腕，五连武道势若崩山。减伤 +14%。", look: { weapon: null, sheath: null, gauntlet: 0xd4a234, gauntletTrim: 0xfff2ba, gauntletKind: "gold", pose: "martial", atkStyle: "fist" } },

  // —— 护具 (a) ——
  a_cloth:       { slot: "a", tier: 1, ic: "armor", n: "粗布道袍", hp: 0, d: "寻常散修穿的素白交领布袍。", look: {} },
  a_sect_robe:   { slot: "a", tier: 1, ic: "armor", n: "青云道袍", hp: 28, mp: 18, cult: 0.06, d: "青云宗弟子制式道袍，清雅端方。修炼 +6%。", look: { robe: 0xeef3f5, robe2: 0x2f6f7a, sash: 0x2f4f5d, ribbon: 0x2f6f7a } },
  a_hunt_armor:  { slot: "a", tier: 1, ic: "armor", n: "山猎熟皮甲", hp: 50, def: 0.07, spd: 0.06, d: "苍狼熟皮缝制的劲装护胸，行动矫健。减伤 +7%，移速 +6%。", look: { robe: 0x5c4332, robe2: 0xc8a46e, sash: 0x8a2f25, armor: 0x6e4e38, armorKind: "leather", skirt: "mid", sleeve: "narrow", pants: 0x362b24 } },
  a_iron_armor:  { slot: "a", tier: 2, ic: "armor", n: "玄铁战甲", hp: 105, def: 0.13, d: "铁匠铺精锻的胸甲与铁护肩，刀剑难伤。减伤 +13%。", look: { robe: 0x38404c, robe2: 0x9aa6b4, sash: 0x8a2f25, armor: 0x687280, armorKind: "iron", pauldron: 0x505864, skirt: "mid", sleeve: "narrow", pants: 0x282e36 } },
  a_zixiao_robe: { slot: "a", tier: 2, ic: "armor", n: "紫霄流云袍", hp: 65, mp: 55, atk: 6, cult: 0.12, d: "紫金流云仙袍，背后披帛生风。攻 +6，修炼 +12%。", look: { robe: 0x2f254a, robe2: 0xe0b34a, sash: 0x6e4aa8, ribbon: 0xe0b34a, cape: 0x3f2e66, skirt: "long", sleeve: "wide" } },
  a_zhenyue:     { slot: "a", tier: 2, ic: "armor", n: "名宝·玄武镇岳甲", hp: 165, def: 0.18, proc: "thorns", d: "乌金重甲配鎏金双肩，稳如山岳。减伤 +18%，受击反震三成伤害。", look: { robe: 0x222a32, robe2: 0xd8ad3e, sash: 0xd8ad3e, armor: 0x364452, armorKind: "royal", pauldron: 0xd4a438, cape: 0x822420, skirt: "mid", sleeve: "narrow", pants: 0x1c2228 } },

  // —— 法器 (b) ——
  b_jade:        { slot: "b", tier: 1, ic: "jade", n: "温灵玉佩", mp: 24, cult: 0.1, proc: "regen", d: "腰悬翠玉灵光微转，自然回灵与打坐回灵提升四成。", look: { relic: "jade", jade: 0x6ff0b8 } },
  b_shield_disc: { slot: "b", tier: 2, ic: "disc", n: "名宝·柳氏阵盘", hp: 40, def: 0.08, proc: "autoshield", d: "柳衡遗留的护身阵盘，身侧悬浮自转，每 12 秒自动凝结护盾。", look: { relic: "disc" } },
  b_juling_fan:  { slot: "b", tier: 2, ic: "banner", n: "名宝·聚灵幡", mp: 35, cult: 0.2, proc: "manafan", d: "背插青金灵幡，聚四方灵气，每秒恢复灵力，修炼 +20%。", look: { relic: "banner" } },
  b_fire_orb:    { slot: "b", tier: 2, ic: "orb", n: "赤炎灵珠", atk: 9, crit: 0.06, proc: "fireorb", d: "绕身公转的赤火宝珠，每次命中附带赤炎灼烧伤害。", look: { relic: "orb" } },
  b_thunder_seal:{ slot: "b", tier: 2, ic: "seal", n: "名宝·执法玄令", atk: 7, crit: 0.1, proc: "seal", d: "肩侧悬浮紫电玄铁令，暴击 +10%，一切主动功法神通伤害 +14%。", look: { relic: "seal" } },
  b_taiji_mirror:{ slot: "b", tier: 2, ic: "mirror", n: "名宝·护心古镜", hp: 70, atk: 10, def: 0.08, proc: "revive", d: "脑后悬浮镇魔古铜镜，受致命伤时古镜护主免死并回血（冷却90秒）。", look: { relic: "mirror" } }
};

for (const w of Object.values(SPECIAL_WEAPONS)) EQUIP[w.id] = w.gear;

export const FORGE_RECIPES = [
  { id: "w_qingfeng",     coin: 45,  mats: [["iron", 2]] },
  { id: "w_wood_saber",   coin: 45,  mats: [["iron", 2]] },
  { id: "w_zhu_gourd",    coin: 55,  mats: [["copper", 1], ["wine", 1]] },
  { id: "w_peach_staff",  coin: 50,  mats: [["copper", 1], ["herb", 2]] },
  { id: "w_wraps",        coin: 40,  mats: [["herb", 2], ["iron", 1]] },
  { id: "a_hunt_armor",   coin: 55,  mats: [["core1", 1], ["iron", 1]] },
  { id: "a_iron_armor",   coin: 120, mats: [["iron", 4], ["copper", 2]] },
  { id: "w_chitong_saber",coin: 140, mats: [["copper", 3], ["iron", 2], ["core1", 1]] },
  { id: "w_iron_fist",    coin: 135, mats: [["iron", 4], ["core1", 1]] },
  { id: "w_hanyu",        coin: 180, mats: [["iceiron", 2], ["iron", 2], ["core1", 1]] },
  { id: "w_zijin_gourd",  coin: 210, mats: [["iceiron", 2], ["copper", 2], ["core2", 1]] },
  { id: "w_fuchen",       coin: 190, mats: [["iceiron", 2], ["redherb", 2]] },
  { id: "w_leizhu",       coin: 230, mats: [["iceiron", 2], ["copper", 2], ["core2", 1]] },
  { id: "w_jingang",      coin: 220, mats: [["iceiron", 2], ["iron", 3], ["core2", 1]] },
  { id: "a_zixiao_robe",  coin: 200, mats: [["redherb", 3], ["core2", 1]] },
  { id: "w_qingming",     coin: 320, mats: [["iceiron", 4], ["core2", 2]] },
  { id: "a_zhenyue",      coin: 340, mats: [["iceiron", 4], ["iron", 4], ["core2", 2]] }
];

/* ---------- 存档装备与功法联合初始化 ---------- */
export function ensureEquip(S) {
  if (!S) return;
  if (!record(S.flags)) S.flags = {};
  S.ruyi = Math.floor(clamp(S.ruyi, 0, 4));
  syncRuyiEquip(S, EQUIP, STYLES);
  if (!Array.isArray(S.gear)) S.gear = ["w_old_sword", "a_cloth"];
  for (let i = S.gear.length - 1; i >= 0; --i) {
    const id = S.gear[i];
    if (typeof id !== "string" || !owns(EQUIP, id) || S.gear.indexOf(id) !== i) S.gear.splice(i, 1);
  }
  if (!S.gear.includes("w_old_sword")) S.gear.unshift("w_old_sword");
  if (S.ruyi >= 1 && !S.gear.includes("w_ruyi")) S.gear.unshift("w_ruyi");
  if (!S.gear.includes("a_cloth")) S.gear.push("a_cloth");
  if (S.sect && S.sect.joined && !S.gear.includes("a_sect_robe")) S.gear.push("a_sect_robe");
  if (S.flags && S.flags.bossDead && !S.gear.includes("w_likun_saber")) S.gear.push("w_likun_saber");
  if (!record(S.eq)) S.eq = { w: "w_old_sword", a: S.sect && S.sect.joined ? "a_sect_robe" : "a_cloth", b: null };
  if (EQUIP[S.eq.w]?.slot !== "w") S.eq.w = "w_old_sword";
  if (EQUIP[S.eq.a]?.slot !== "a") S.eq.a = S.sect && S.sect.joined ? "a_sect_robe" : "a_cloth";
  if (EQUIP[S.eq.b]?.slot !== "b") S.eq.b = null;
  for (const id of Object.values(S.eq)) if (typeof id === "string" && EQUIP[id]?.slot && !S.gear.includes(id)) S.gear.push(id);
  const sid = (EQUIP[S.eq.w] && EQUIP[S.eq.w].style) || "sword";
  ensureGongfa(S, sid);
}

export function curStyleId(S) {
  if (!S?.eq || EQUIP[S.eq.w]?.slot !== "w") ensureEquip(S);
  return (EQUIP[S.eq.w] && EQUIP[S.eq.w].style) || "sword";
}
export function styleForWeapon(id) {
  const it = EQUIP[id];
  if (it?.slot !== "w") return STYLES.sword;
  return SPECIAL_WEAPONS[it.special] || weaponStyles[id] || STYLES[it.style] || STYLES.sword;
}
export const curStyle = S => styleForWeapon(S?.eq?.w);
export function hasGear(S, id) { ensureEquip(S); return S.gear.includes(id); }

const STYLE_LEARN_HINTS = {
  sword: "可在观云灵台引气或向西街韩山修习剑诀",
  saber: "可向西北矿棚王屠户、铁铺王铁山或演武坪武沧修习刀法",
  gourd: "可携酒前往醉仙楼西后巷地窖向酒剑仙求取剑葫秘诀",
  mage:  "可持灵杖赴观云灵台参悟，或上青云山论道亭找莫守拙修习术法",
  body:  "可赴东岸瀑布淬体、助守卫赵大川或找演武坪武沧修习体术"
};

export function grantGear(S, id, autoEquip = false) {
  ensureEquip(S);
  const it = EQUIP[id]; if (!it) return false;
  const prevSid = curStyleId(S);
  const fresh = !S.gear.includes(id);
  if (fresh) S.gear.push(id);
  // 唯有词条明确蕴含器魂传承的二阶奇器（unlockGf）才共鸣领悟对应功法；普通白板兵刃须通过拜师/奇遇修习功法
  if (it.unlockGf && (!S.gf || !S.gf[it.unlockGf])) {
    if (!S.gf) S.gf = {};
    S.gf[it.unlockGf] = 1;
  }
  if (autoEquip || (it.slot === "b" && !S.eq.b)) {
    S.eq[it.slot] = id;
    if (it.slot === "w" && it.style) {
      S._lastSlotSid = it.style;
      switchWeaponSlots(S, prevSid, it.style);
    }
  }
  return fresh;
}

/** 切换新流派兵器时，恢复该流派历史配招记忆并剔除不兼容的旧兵刃专属功法 */
export function autoAlignSlots(S, sid) {
  const prev = S._lastSlotSid || sid;
  S._lastSlotSid = sid;
  switchWeaponSlots(S, prev, sid);
}

export function heroLookOver(S) {
  ensureEquip(S);
  const w = EQUIP[S.eq.w], a = EQUIP[S.eq.a], b = S.eq.b ? EQUIP[S.eq.b] : null;
  const over = {};
  if (a && a.look) Object.assign(over, a.look);
  if (w && w.look) Object.assign(over, w.look);
  if (b && b.look) Object.assign(over, b.look);
  return over;
}

// 装备帧、受击与每段连击共用只读结果。只缓存最后一次计算，不持有旧存档。
let lastStats;
export function calcEquipStats(S) {
  if (!record(S)) S = {};
  if (!S.eq || !S.flags || EQUIP[S.eq.w]?.slot !== "w") ensureEquip(S);
  const w = EQUIP[S.eq.w], a = EQUIP[S.eq.a], b = EQUIP[S.eq.b];
  const trained = !!S.flags["art_" + w.style], old = lastStats;
  if (old && old.w === w && old.a === a && old.b === b && old.trained === trained &&
      old.cuiti === S.cuiti && old.hp === S.bonusHp && old.atk === S.bonusAtk && old.crit === S.bonusCrit) return old.st;
  const st = { atk: clamp(S.bonusAtk, 0, 1e7), hp: clamp(S.cuiti, 0, 1e6) * 12 + clamp(S.bonusHp, 0, 1e8), mp: 0, def: 0, crit: clamp(S.bonusCrit, 0, 1), spd: 0, cult: 0, procs: {} };
  for (const k of ["w", "a", "b"]) {
    const it = S.eq[k] && EQUIP[S.eq[k]]; if (it?.slot !== k) continue;
    st.atk += finite(it.atk); st.hp += finite(it.hp); st.mp += finite(it.mp);
    st.def += finite(it.def); st.crit += finite(it.crit); st.spd += finite(it.spd); st.cult += finite(it.cult);
    if (it.proc) st.procs[it.proc] = 1;
  }
  st.def = Math.min(0.55, st.def);
  st.styleMul = trained ? 1.12 : 1;
  st.skillMul = (st.procs.seal ? 1.14 : 1.0) * st.styleMul;
  lastStats = { w, a, b, trained, cuiti: S.cuiti, hp: S.bonusHp, atk: S.bonusAtk, crit: S.bonusCrit, st };
  return st;
}

/* ---------- 实战运行时控制器（六大路线差异化普攻 + 功法/奇兵三槽调度） ---------- */
export function createEquipRuntime(G) {
  let spinT = 0, spinHitT = 0, spinPal = "fire", spinMul = 0.9, bodyBuffT = 0, shieldAutoT = 4, fanMpT = 0, mirrorCd = 0;
  let orbitGroup = null, orbitT = 0, orbitHitT = 0, orbitMul = 0.55;
  let gourdIntent = 0; // 养剑葫芦剑意层数（满 4 层齐射三柄破空剑）

  function clearOrbit() {
    if (orbitGroup) { disposeFxGroup(G.gfx.scene, orbitGroup); orbitGroup = null; }
    orbitT = 0;
  }

  function startOrbit(cnt, dur, mul, lv = 1) {
    clearOrbit();
    const w = EQUIP[G.S.eq.w], col = (w && w.look.gourd && w.look.gourd.sword) || (lv >= 3 ? 0xffe478 : 0x8be8ff);
    orbitGroup = buildOrbitSwordsGroup(cnt, lv);
    G.gfx.scene.add(orbitGroup);
    orbitT = dur; orbitHitT = 0.05; orbitMul = mul;
    G.fx.ring(G.P.x, G.P.y + 0.1, G.P.z, 2.8, col, 0.35, true);
  }

  function nearestFoe(maxD, cone) {
    const P = G.P; let best = null, bd = maxD;
    for (const f of G.foes) {
      if (f.dead || f.hiddenT > 0) continue;
      const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz);
      if (d > bd) continue;
      if (cone != null && Math.abs(angDiff(Math.atan2(dx, dz), P.face)) > cone && d > 1.2) continue;
      bd = d; best = f;
    }
    return best;
  }

  function dealHit(f, rawMul, kx, kz, kb, isSkill = false, extraCrit = 0, options) {
    const S = G.S, P = G.P, eq = calcEquipStats(S);
    const critRate = (isSkill ? 0.22 : 0.15) + eq.crit + extraCrit + (f.weakT > 0 ? .15 : 0);
    const crit = Math.random() < critRate;
    let dmg = P.atk * rawMul * (isSkill ? eq.skillMul : eq.styleMul) * (crit ? 1.72 : 1) * rnd(0.92, 1.08);
    G.damageFoe(f, dmg, crit, kx, kz, kb, options);
    if (!f.dead && !f.removed && eq.procs.fireorb) {
      G.damageFoe(f, Math.max(2, P.atk * 0.16), false, 0, 0, 0.5);
      G.fx.sparkle(f.x, f.a.root.position.y + 0.9, f.z, 0xff7a28, 4);
    }
  }

  function breakWind(f, word = "破招", stun = 0.55) {
    if (f.dead) return;
    if (f.state === "wind") {
      f.state = "chase"; f.cd = 0.85; f.stun = Math.max(f.stun, stun);
      G.ui.float(word, { x: f.x, y: f.a.root.position.y + 2.2, z: f.z }, "info");
    }
  }

  const special = createSpecialRuntime(G, { dealHit, breakWind, nearestFoe });
  const GF = createGongfaRuntime(G, {
    dealHit, breakWind, nearestFoe,
    startSpin: (dur, pal, mul = 0.92) => { spinT = dur; spinHitT = 0.02; spinPal = pal || "fire"; spinMul = mul; },
    startOrbit,
    grantBodyBuff: (dur) => { bodyBuffT = Math.max(bodyBuffT, dur); }
  });

  /** 刷新右下角普攻与 Q / E / U 三槽按钮（如意棒与传世神兵接管 Q/E，其余读取玩家功法配招） */
  function syncSkillBar() {
    const S = G.S; if (!S) return;
    const st = curStyle(S), sid = curStyleId(S), lockedQE = spiritSlots(S);
    ensureGongfa(S, sid);
    const setBtn = (sel, ic, lb, mp, off) => {
      const b = document.querySelector(sel); if (!b) return;
      const resolvedIc = resolveIconUrl(ic);
      const img = b.querySelector(".sk-ic"), sp = b.querySelector(".sk-lb"), m = b.querySelector(".mp");
      if (img && img.getAttribute("src") !== resolvedIc) img.setAttribute("src", resolvedIc);
      if (sp && sp.textContent !== lb) sp.textContent = lb;
      if (sel === "#b-s1" || sel === "#b-s2") {
        const sk = lockedQE && st[sel === "#b-s1" ? "q" : "e"];
        b.title = sk ? "[神兵器灵] " + sk.n + " · " + sk.d : lb;
        b.setAttribute("aria-label", b.title);
        b.classList.toggle("spirit", !!sk);
      }
      if (m) m.textContent = mp != null ? mp : "";
      b.classList.toggle("off", !!off);
    };
    setBtn("#b-atk", st.atkIc, st.short, null, false);

    if (lockedQE) {
      setBtn("#b-s1", st.q.ic, st.q.lb, st.q.mp, S.realm < 1);
      setBtn("#b-s2", st.e.ic, st.e.lb, st.e.mp, sid === "rod" ? S.realm < 2 : S.realm < 1);
    } else {
      const qOk = S.slots.q && checkGongfaEquip(S, S.slots.q, sid).ok;
      const eOk = S.slots.e && checkGongfaEquip(S, S.slots.e, sid).ok;
      const qSt = qOk && gongfaStats(S, S.slots.q, sid);
      const eSt = eOk && gongfaStats(S, S.slots.e, sid);
      if (qSt) setBtn("#b-s1", qSt.d.ic, qSt.d.lb, qSt.mp, S.realm < 1);
      else setBtn("#b-s1", ATK_ICONS.empty, "未配", "", true);
      if (eSt) setBtn("#b-s2", eSt.d.ic, eSt.d.lb, eSt.mp, S.realm < 1);
      else setBtn("#b-s2", ATK_ICONS.empty, "未配", "", true);
    }
    const uOk = S.slots.u && checkGongfaEquip(S, S.slots.u, sid).ok;
    const uSt = uOk && gongfaStats(S, S.slots.u, sid);
    const b3 = document.getElementById("b-s3");
    if (b3) {
      b3.classList.toggle("hide", !uSt && !lockedQE);
      if (lockedQE && !uSt) setBtn("#b-s3", ATK_ICONS.empty, "未配", "", true);
      if (uSt) setBtn("#b-s3", uSt.d.ic, uSt.d.lb, uSt.mp, S.realm < 1);
    }
  }

  /** 六大修行路线差异化普攻命中帧 */
  function onAttackHit(i) {
    const S = G.S, P = G.P, sid = curStyleId(S), st = curStyle(S);
    if (!st.atk[i]) return;
    if (st.special) return special.attack(i);
    if (sid === "rod") return handleRodAttack(G, i, { dealHit });
    const a = st.atk[i];
    const dx0 = Math.sin(P.face), dz0 = Math.cos(P.face);

    // 1. 养剑葫芦：四段左手剑指御剑（自背部葫芦口绕弧线穿刺）+ 4层【剑意】品字形鎏金三剑齐飞！
    if (sid === "gourd") {
      const w = EQUIP[S.eq.w], col = (w && w.look.gourd && w.look.gourd.sword) || 0x8be8ff;
      const burst = gourdIntent >= 4;
      if (burst) { gourdIntent = 0; G.ui.float("剑意盈满·三剑齐飞", { x: P.x, y: P.y + 2.15, z: P.z }, "crit"); }
      const cnt = burst ? 3 : (a.count || 1);
      // 飞剑从主角背部养剑葫芦口激发并带弧线偏移
      const gx = P.x - dx0 * 0.24, gy = P.y + 1.24, gz = P.z - dz0 * 0.24;
      G.sfx.fly();
      G.fx.sparkle(gx, gy, gz, burst ? 0xffe678 : col, burst ? 14 : 6);
      if (burst) G.fx.ring(gx, gy, gz, 1.35, 0xffe478, 0.26, true);
      const rx0 = -dz0, rz0 = dx0;
      for (let k = 0; k < cnt; k++) {
        const tg = nearestFoe(10.5, 1.2);
        let sx = gx, sy = gy, sz = gz, ang = P.face, curve = 0, delay = 0;
        if (burst) {
          // 满4层剑意：三柄鎏金灵剑成品字形编队（中剑居上靠前、左右双剑对称翼展）破空齐射
          const form = k === 1 ? [0, 0.28, 0.38, 0] : k === 0 ? [-0.52, -0.02, -0.1, -0.28] : [0.52, -0.02, -0.1, 0.28];
          sx = P.x + rx0 * form[0] + dx0 * form[2];
          sy = P.y + 1.22 + form[1];
          sz = P.z + rz0 * form[0] + dz0 * form[2];
          ang = P.face + (k - 1) * 0.08;
          curve = form[3];
        } else {
          const side = cnt === 2 ? (k === 0 ? -1 : 1) : ((i % 2 === 0 ? 1 : -1));
          ang = P.face + (cnt === 2 ? side * 0.14 : 0);
          curve = side * (i === 2 ? 0.42 : 0.26);
          delay = cnt === 2 ? k * 0.05 : 0;
        }
        const dx = Math.sin(ang), dz = Math.cos(ang);
        G.fx.projectile({
          kind: "gourd_sword", x: sx, y: sy, z: sz, dx, dz, speed: burst ? 21.8 : 19.2, life: 0.7, h: burst && k === 1 ? 1.32 : 1.04,
          color: burst ? 0xffe27a : col, gilded: burst, scale: burst ? 1.02 : 0.84, curve, delay,
          homing: tg ? () => (tg.dead ? null : tg) : null,
          pierce: burst ? 2 : (a.pierce || 1), hitSet: new Set(),
          hitTest(x, z, p) {
            for (const f of [...G.foes]) {
              if (f.dead || p.hitSet.has(f)) continue;
              if (Math.hypot(f.x - x, f.z - z) < f.d.r + 0.54) {
                p.hitSet.add(f); P.combat = 4; P.mp = Math.min(P.maxMp, P.mp + 3.2);
                if (!burst) gourdIntent = Math.min(4, gourdIntent + 1);
                dealHit(f, a.mul * (burst ? 1.15 : 1), p.dx, p.dz, a.kb, false);
                G.refreshHud();
                if (--p.pierce <= 0) return true;
              }
            }
            return false;
          }
        });
      }
      return;
    }

    // 2. 灵杖、拂尘共用法修道统，以当前招式决定弹道和结算。
    if (sid === "mage") {
      const w = EQUIP[S.eq.w], thunder = w.proc === "thunder", whisk = w.proc === "whisk_wind";
      const tg = nearestFoe(a.range, 1.25);
      const tx = tg?.x ?? P.x + dx0 * 4.2, tz = tg?.z ?? P.z + dz0 * 4.2, ty = G.groundH(tx, tz);
      const col = thunder ? 0xd09eff : whisk ? 0xa8f4ff : 0x7fe8ff;
      function magicHit(f, dx, dz, mp) {
        P.combat = 4; P.mp = Math.min(P.maxMp, P.mp + mp);
        dealHit(f, a.mul, dx, dz, a.kb);
      }
      G.sfx.cast();
      if (a.count) {
        // 灵杖三弹依次出膛，拂尘回身时双弧并发。飞行物统一由换装、切图清理。
        const aim = tg ? Math.atan2(tx - P.x, tz - P.z) : P.face;
        if (a.motion === "whisk_turn") G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2, arc: Math.PI * 1.6, dir: -1, life: .24 });
        for (let n = 0; n < a.count; n++) {
          const side = n - (a.count - 1) / 2, angle = aim + side * .16;
          const dx = Math.sin(angle), dz = Math.cos(angle);
          G.fx.projectile({
            kind: "starbolt", spinDir: side < 0 ? -1 : 1, curve: side * (whisk ? .64 : .22),
            delay: whisk ? 0 : n * .065, color: col,
            x: P.x + dx * .45, y: P.y + 1.12, z: P.z + dz * .45, dx, dz, speed: 17.8, life: .72, h: 1.05,
            homing: () => live(tg) ? tg : nearestFoe(a.range, 1.25),
            hitTest(x, z, p) {
              for (const f of G.foes) {
                if (live(f) && Math.hypot(f.x - x, f.z - z) < f.d.r + .54) {
                  magicHit(f, p.dx, p.dz, whisk ? 3 : 2); G.refreshHud(); return true;
                }
              }
              return false;
            }
          });
        }
      } else if (a.pulse) {
        // 圈云劲保留拂尘近身震退和远端符环两重效果。
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2.45, arc: Math.PI * 1.38, life: .26 });
        G.fx.runeCircle(tx, ty, tz, a.pulse * 1.05, .52, { palette: "sword", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 2.8 });
        G.fx.ring(tx, ty + .14, tz, a.pulse, col, .34, true);
        G.fx.sparkle(tx, ty + .78, tz, col, 14);
        for (const f of within(G, { x: tx, z: tz }, a.pulse)) magicHit(f, f.x - tx, f.z - tz, 4);
        // 主目标恰在符环圆心，最后从施术者向外震退，避免零向量覆盖击退方向。
        for (const f of within(G, P, 2.4)) {
          const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz) || 1;
          dealHit(f, .55, dx / d, dz / d, 5);
        }
      } else if (a.sky) {
        G.sfx.boom();
        G.fx.baguaSkyStrike(tx, ty, tz, a.sky * .95, { palette: thunder ? "thunder" : "fire", color: thunder ? 0xd29cff : 0xffaa48, life: .78 });
        if (thunder) G.fx.thunderStrike(tx, ty, tz, a.sky * .85);
        else G.fx.bossLeapSlam(tx, ty, tz, a.sky * .88, "fire");
        for (const f of within(G, { x: tx, z: tz }, a.sky)) magicHit(f, f.x - tx, f.z - tz, 5);
      } else if (a.motion === "whisk_palm_wave") {
        G.fx.spiralThrust(P.x, P.y, P.z, P.face, { palette: "sword", color: col, length: a.range, rBase: 1.25, life: .38 });
        G.fx.petKunTide(tx, ty, tz, 2.3);
        for (const f of strip(G, P, P.face, a.range, 1.6)) magicHit(f, dx0, dz0, 5);
      }
      G.refreshHud();
      return;
    }

    // 3. 近战三系（剑修4段 / 刀修4段 / 体修5段）
    let any = false;
    for (const f of [...G.foes]) {
      if (f.dead || f.hiddenT > 0) continue;
      const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz);
      if (d > a.range + f.d.r) continue;
      if (d > 0.88 && Math.abs(angDiff(Math.atan2(dx, dz), P.face)) > a.arc) continue;
      dealHit(f, a.mul, dx / (d || 1), dz / (d || 1), a.kb, false, a.thrust ? 0.22 : 0);
      if (sid === "sword" && a.thrust && !f.dead) breakWind(f, "刺破", 0.5);
      if (a.brk && !f.dead) f.brk = Math.max(f.brk || 0, a.brk);
      if (sid === "body" && a.shoulder && !f.dead) breakWind(f, "铁靠", 0.6);
      if (sid === "body" && a.fin && !f.dead) f.stun = Math.max(f.stun, f.d.boss ? 0.3 : 0.75);
      any = true;
    }
    if (any) {
      P.combat = 4; P.mp = Math.min(P.maxMp, P.mp + 2.6);
      if (sid === "body") {
        P.hp = Math.min(P.maxHp, P.hp + Math.max(2, P.maxHp * (a.fin ? 0.035 : 0.015)));
        // 拳脚命中爆出气血震波环
        G.fx.ring(P.x + dx0 * 1.05, P.y + 0.9, P.z + dz0 * 1.05, a.fin ? 2.1 : 1.25, 0xffc852, 0.22, true);
      }
      G.refreshHud();
    }

    // 各近战路线专属刀光与延伸剑气
    if (sid === "sword") {
      if (a.thrust) {
        // 第3段弓步穿心直刺：立体螺旋破空剑罡锥 + 剑锋爆星
        G.fx.spiralThrust(P.x + dx0 * 0.45, P.y, P.z + dz0 * 0.45, P.face, { palette: "sword", color: 0xbef4ff, length: 2.75, rBase: 0.46, life: 0.28, speed: 5.5 });
        G.fx.castSword(P.x + dx0 * 0.4, P.y, P.z + dz0 * 0.4, P.face);
        G.fx.sparkle(P.x + dx0 * 2.2, P.y + 1.0, P.z + dz0 * 2.2, 0xdff6ff, 12);
      } else if (a.wave) {
        // 第4段旋身剑花：斩出立体新月剑芒模型 + 剑气拖尾粒子！
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2.48, arc: Math.PI * 1.48, dir: -1, tilt: 0.04, life: 0.26 });
        G.sfx.fly();
        G.fx.projectile({
          kind: "crescent", scale: 1.08, tilt: 0.08,
          x: P.x + dx0 * 0.95, y: P.y + 1.05, z: P.z + dz0 * 0.95, dx: dx0, dz: dz0, speed: 17.0, life: 0.48, h: 1.08, color: 0x9beeff,
          pierce: 3, hitSet: new Set(),
          hitTest(x, z, p) {
            for (const f of [...G.foes]) {
              if (!f.dead && !p.hitSet.has(f) && Math.hypot(f.x - x, f.z - z) < f.d.r + 0.88) {
                p.hitSet.add(f); dealHit(f, 0.76, dx0, dz0, 3.2, false);
                G.fx.sparkle(f.x, f.y + 0.9, f.z, 0xbef4ff, 8);
                if (--p.pierce <= 0) return true;
              }
            }
            return false;
          }
        });
      } else {
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2.02, arc: Math.PI * 0.92, dir: i === 1 ? -1 : 1, tilt: i === 1 ? -0.26 : 0.2, life: 0.21 });
      }
    } else if (sid === "saber") {
      const gt = S.eq.w === "w_chitong_saber", fin = a.motion === "leap_execution";
      G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: fin ? "blood" : "fire", radius: a.range, arc: a.arc * 2, dir: i === 1 ? -1 : 1, tilt: i === 1 ? -0.28 : 0.14, life: Math.min(.28, a.dur) });
      if (fin) {
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "fire", radius: 2.75, arc: Math.PI * 0.98, dir: -1, tilt: -0.24, life: 0.26 });
        G.fx.moltenSlash(P.x + dx0 * 0.55, P.y, P.z + dz0 * 0.55, P.face, { length: gt ? 3.55 : 3.0, life: 0.82 });
        G.fx.bossLeapSlam(P.x + dx0 * 1.45, P.y, P.z + dz0 * 1.45, gt ? 2.45 : 2.05, "fire");
        G.gfx.shake = Math.max(G.gfx.shake, 0.3);
      }
    } else if (sid === "body") {
      if (a.fin) {
        // 第5段崩山：金色冲击波 + 12块崩裂飞溅碎石
        G.sfx.boom();
        G.fx.bossLeapSlam(P.x + dx0 * 1.05, P.y, P.z + dz0 * 1.05, 2.55, "gold");
        G.fx.rockBurst(P.x + dx0 * 1.15, P.y, P.z + dz0 * 1.15, 12, { color: 0x7a6852, power: 6.2, life: 0.72 });
        G.gfx.shake = Math.max(G.gfx.shake, 0.34);
      } else if (a.kick) {
        // 第4段旋身鞭腿：金青双层破风旋风腿弧光
        G.fx.bossSpinSlash(P.x, P.y, P.z, 2.25, "gold");
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "sword", radius: 2.2, arc: Math.PI * 1.45, dir: -1, tilt: -0.14, life: 0.22, yOff: 0.82 });
        G.fx.ring(P.x, P.y + 0.75, P.z, 2.2, 0xffe478, 0.22, true);
      } else if (a.shoulder) {
        // 第3段铁山靠：金色肩撞冲击气浪锥 + 金色残影微粒
        G.fx.spiralThrust(P.x + dx0 * 0.25, P.y - 0.05, P.z + dz0 * 0.25, P.face, { palette: "gold", color: 0xffe066, length: 2.1, rBase: 0.68, life: 0.26, speed: 5.2 });
        G.fx.ring(P.x + dx0 * 0.9, P.y + 0.85, P.z + dz0 * 0.9, 1.65, 0xffe066, 0.24, true);
        G.fx.burst(P.x - dx0 * 0.2, P.y + 0.9, P.z - dz0 * 0.2, 10, { color: [0xffe888, 0xffaa32], glow: 1, speed: 2.4, life: 0.28, size: 0.16, grav: 0 });
      } else {
        G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "gold", radius: 1.68, arc: Math.PI * 0.78, dir: i === 1 ? -1 : 1, tilt: i === 1 ? -0.24 : 0.24, life: 0.17, yOff: 0.92 });
        G.fx.ring(P.x + dx0 * 0.95, P.y + 0.92, P.z + dz0 * 0.95, 1.08, 0xffd25a, 0.18, true);
      }
    }
  }

  /** 统一释放 Q / E / U 三槽技能（如意金箍棒接管 Q/E，其余按 S.slots 释放对应功法） */
  function castSlot(slotKey) {
    const S = G.S, P = G.P, sid = curStyleId(S), lockedQE = spiritSlots(S);
    ensureGongfa(S, sid);
    if (P.dead || G.busy()) return;
    if (S.realm < 1) return G.ui.toast("尚未引气入体，无法催动功法神通");

    if (lockedQE && (slotKey === "q" || slotKey === "e")) {
      const sk = curStyle(S)[slotKey], cdKey = slotKey === "q" ? "cd1" : "cd2";
      if (sid === "rod" && slotKey === "e" && S.realm < 2) return G.ui.toast("需炼气中期方能催动此神兵绝技");
      if (P[cdKey] > 0) return;
      if (P.mp < sk.mp) return G.ui.toast("灵力不足");
      P.mp -= sk.mp; P[cdKey] = sk.cd; P.medT = 0;
      if (specialOf(S)) special.cast(slotKey);
      else if (slotKey === "q") { P.castT = 0.3; castRodQ(G, { dealHit, breakWind }); }
      else castRodE(G, { dealHit, breakWind, startSpin: (dur, pal) => { spinT = dur; spinHitT = 0.02; spinPal = pal || "gold"; spinMul = 0.96; } });
      G.refreshHud();
      return;
    }

    const gid = S.slots[slotKey];
    if (!gid || !GONGFA[gid]) return G.ui.toast(`尚未在菜单「功法」中为 ${slotKey.toUpperCase()} 槽装配当前兵刃可用功法`);
    const chk = checkGongfaEquip(S, gid, sid);
    if (!chk.ok) {
      S.slots[slotKey] = null;
      syncSkillBar();
      return G.ui.toast(chk.reason);
    }
    const cdKey = slotKey === "q" ? "cd1" : slotKey === "e" ? "cd2" : "cd3";
    if (P[cdKey] > 0) return;
    const st = gongfaStats(S, gid, sid);
    if (P.mp < st.mp) return G.ui.toast("灵力不足");
    P.mp -= st.mp; P[cdKey] = st.cd; P.medT = 0;
    GF.execute(gid);
    G.refreshHud();
  }

  const castQ = () => castSlot("q");
  const castE = () => castSlot("e");
  const castU = () => castSlot("u");

  function slotCd(slotKey) {
    const S = G.S; if (!S) return 1;
    if (spiritSlots(S) && slotKey !== "u") return curStyle(S)[slotKey].cd;
    const gid = S.slots && S.slots[slotKey];
    const st = gid && gongfaStats(S, gid, curStyleId(S));
    return (st && st.cd) || 1;
  }

  function update(dt) {
    const S = G.S, P = G.P; if (!S || P.dead) return;
    if (mirrorCd > 0) mirrorCd = Math.max(0, mirrorCd - dt);
    if (bodyBuffT > 0) bodyBuffT = Math.max(0, bodyBuffT - dt);
    special.update(dt); GF.update(dt);

    if (spinT > 0) {
      spinT -= dt; spinHitT -= dt;
      if (G.hero) G.hero.root.rotation.y += dt * 18;
      if (spinHitT <= 0) {
        spinHitT = 0.33; G.sfx.swing(1);
        G.fx.bossSpinSlash(P.x, P.y, P.z, 3.1, spinPal);
        for (const f of [...G.foes]) {
          if (f.dead) continue;
          const fx = f.x - P.x, fz = f.z - P.z, d = Math.hypot(fx, fz);
          if (d < 3.25 + f.d.r) { dealHit(f, spinMul, fx / (d || 1), fz / (d || 1), 3.2, true); breakWind(f, "破招", 0.4); }
        }
      }
    }

    if (orbitT > 0 && orbitGroup) {
      orbitT -= dt; orbitHitT -= dt;
      orbitGroup.position.set(P.x, P.y + 1.0, P.z);
      const base = G.fx.clock / 0.19;
      const swords = orbitGroup.userData.swords || [];
      const n = swords.length || 3;
      swords.forEach((m, i) => {
        const a = base + i * (Math.PI * 2 / n);
        m.position.set(Math.cos(a) * 2.02, Math.sin(base * 1.5 + i) * 0.16, Math.sin(a) * 2.02);
        // 剑尖朝外放射状护主旋转（+Z 为剑尖方向）
        m.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), Math.sin(base * 2 + i) * 0.12);
      });
      if (orbitGroup.userData.r1) orbitGroup.userData.r1.rotation.z = base * 0.8;
      if (orbitGroup.userData.r2) orbitGroup.userData.r2.rotation.z = -base * 1.2;
      if (orbitHitT <= 0) {
        orbitHitT = 0.42;
        for (const f of [...G.foes]) {
          if (!f.dead && Math.hypot(f.x - P.x, f.z - P.z) < 2.65 + f.d.r) {
            dealHit(f, orbitMul, (f.x - P.x) * 0.3, (f.z - P.z) * 0.3, 1.8, true);
          }
        }
      }
      if (orbitT <= 0) clearOrbit();
    }

    const eq = calcEquipStats(S);
    if (eq.procs.autoshield) {
      shieldAutoT -= dt;
      if (shieldAutoT <= 0) {
        shieldAutoT = 12;
        const cap = Math.round(P.maxHp * 0.16);
        if ((P.shield || 0) < cap) { P.shield = cap; G.fx.sparkle(P.x, P.y + 0.9, P.z, 0x88f0c8, 8); }
      }
    }
    if (eq.procs.manafan) {
      fanMpT += dt;
      if (fanMpT >= 1) { fanMpT = 0; if (P.mp < P.maxMp) { P.mp = Math.min(P.maxMp, P.mp + 1.6); G.refreshHud(); } }
    }
  }

  function modifyHurt(dmg, fromX, fromZ) {
    const S = G.S, P = G.P, eq = calcEquipStats(S), sid = curStyleId(S);
    let mul = 1 - eq.def;
    if (special.armored()) mul *= .65;
    else if (sid === "saber" && P.atkI >= 0) mul *= 0.7; // 刀修挥刀霸体减伤 30%
    if (spinT > 0) mul *= 0.45;
    if (bodyBuffT > 0) mul *= 0.72;
    const out = GF.sea.absorb(dmg * mul);
    if (eq.procs.thorns || bodyBuffT > 0) {
      for (const f of [...G.foes]) {
        if (!f.dead && Math.hypot(f.x - fromX, f.z - fromZ) < 1.8) {
          G.damageFoe(f, Math.max(2, dmg * (eq.procs.thorns ? 0.3 : 0.15)), false, f.x - P.x, f.z - P.z, 2);
          break;
        }
      }
    }
    if (eq.procs.revive && mirrorCd <= 0 && P.hp + (P.shield || 0) - out <= 0.5 && !G.inDuel()) {
      mirrorCd = 90; P.hp = Math.round(P.maxHp * 0.35); P.inv = 1.6;
      G.sfx.level(); G.fx.petTurtleShield(P.x, P.y, P.z, () => P);
      G.ui.zone("护心古镜 · 护主", "抵御致命一击 · 气血恢复");
      G.refreshHud();
      return 0;
    }
    return out;
  }

  function menuPage(reopen) {
    const S = G.S, acts = []; ensureEquip(S);
    const st = curStyle(S), sid = curStyleId(S), eq = calcEquipStats(S);
    let body = `<div class="row"><span>当前修行路线</span><span><b>${st.n}</b>（普攻 ${st.atk.length} 段 · 主动技能见「功法」页）</span></div>`
      + `<p><small>${st.desc}${S.flags["art_" + sid] ? " · 已悟本流派真解（伤害+12%）" : ""}</small></p>`
      + `<div class="row"><span>装备总加成</span><span>攻+${eq.atk} · 血+${eq.hp} · 灵+${eq.mp} · 减伤${Math.round(eq.def * 100)}%</span></div>`;
    if (S.ruyi >= 1) {
      const curR = RUYI_STAGES[ruyiStage(S)], rk = acts.length;
      acts.push(() => openRuyiPanel(G));
      body += `<div class="li">${svgSlotIcon("rod")}<div><b>成长奇兵 · ${curR.n}（第 ${curR.stage} 阶）</b><br><small>自带器灵专属 Q/E 神通 · 每次升阶蜕变建模、动作与招式</small></div><button class="op" data-i="${rk}">神兵谱</button></div>`;
    }
    const groups = [["w", "兵器 · 决定修行路线与普攻形态"], ["a", "护具 · 改变衣甲造型"], ["b", "法器 · 周身悬浮护主"]];
    for (const [slot, title] of groups) {
      body += `<p style="margin-top:.7em"><b class="tag">${title}</b></p>`;
      const list = S.gear.filter((id) => EQUIP[id] && EQUIP[id].slot === slot);
      if (!list.length) { body += `<p><small>尚无法器（可通过支线奇遇、铁匠铺或宗门获得）。</small></p>`; continue; }
      for (const id of list) {
        const it = EQUIP[id], on = S.eq[slot] === id, k = acts.length;
        acts.push(() => {
          if (on && slot !== "b") return;
          const prevSid = curStyleId(S);
          S.eq[slot] = on && slot === "b" ? null : id;
          if (slot === "w" && it.style) {
            S._lastSlotSid = it.style;
            switchWeaponSlots(S, prevSid, it.style);
          }
          clearOrbit(); spinT = 0; gourdIntent = 0;
          G.onEquipChange();
          if (S.eq[slot]) {
            const hasSchoolGf = !it.style || it.special || it.style === "rod" || Object.keys(GONGFA).some((gk) => S.gf && S.gf[gk] && GONGFA[gk].school === it.style);
            const hint = !hasSchoolGf && STYLE_LEARN_HINTS[it.style] ? ` · 尚未习本系功法（${STYLE_LEARN_HINTS[it.style]}）` : "";
            G.ui.toast(`装备 · ${it.n}${it.style ? `（普攻切换为${styleForWeapon(id).n}${hint}）` : ""}`);
          } else {
            G.ui.toast(`卸下 · ${it.n}`);
          }
          reopen();
        });
        const tag = it.style ? ` <span class="tag">[${styleForWeapon(id).n}]</span>` : "";
        body += `<div class="li">${svgSlotIcon(it.ic)}<div><b>${it.n}</b>${tag}<br><small>${it.d}</small></div><button class="op${on ? " on" : ""}" data-i="${k}">${on ? (slot === "b" ? "卸下" : "已佩") : "装备"}</button></div>`;
      }
    }
    return { body, acts };
  }

  function openForge() {
    const S = G.S, acts = []; ensureEquip(S);
    const disc = S.sect && S.sect.joined ? (S.sect.rank >= 2 ? 0.92 : 0.96) : 1;
    let body = `<div class="row"><span>${coinIcon()} 灵石 ${S.coin}</span><span>凡铁 ${bagCount(S, "iron")} · 赤铜 ${bagCount(S, "copper")} · 寒冰铁 ${bagCount(S, "iceiron")}</span></div>`
      + `<p><small>打造不同兵器可切换六种截然不同的普攻路线，主动技能可在菜单「功法」页跨流派自由搭配。</small></p>`;
    if (S.ruyi >= 1) {
      const curR = RUYI_STAGES[ruyiStage(S)], rk = acts.length;
      acts.push(() => openRuyiPanel(G));
      body += `<div class="li">${svgSlotIcon("rod")}<div><b>本命神兵淬炼 · ${curR.n}（第 ${curR.stage} 阶）</b><br><small>以各章专属奇物重铸进化，蜕变外观、普攻与器灵神通</small></div><button class="op" data-i="${rk}">神兵淬炼</button></div>`;
    }
    FORGE_RECIPES.forEach((r, k) => {
      const it = EQUIP[r.id], owned = S.gear.includes(r.id), cost = Math.round(r.coin * disc);
      const matStr = r.mats.map(([m, n]) => `${ITEMS[m].n} ${bagCount(S, m)}/${n}`).join(" · ");
      const ok = !owned && S.coin >= cost && r.mats.every(([m, n]) => bagCount(S, m) >= n);
      acts.push(() => {
        if (owned) return;
        if (S.coin < cost) return G.ui.toast("灵石不足");
        for (const [m, n] of r.mats) if (bagCount(S, m) < n) return G.ui.toast(`缺少 ${ITEMS[m].n}`);
        S.coin -= cost; for (const [m, n] of r.mats) bagAdd(S, m, -n);
        S.frg = (S.frg || 0) + 1;
        grantGear(S, r.id, true);
        if (it.unlockGf) learnGongfa(G, it.unlockGf, false);
        G.sfx.quest(); G.sfx.level(); G.fx.alchemySuccess(G.P.x, G.P.y, G.P.z);
        G.onEquipChange();
        G.ui.toast(`锻成并装备 · ${it.n}`);
        openForge();
      });
      const tag = it.style ? ` <span class="tag">[${styleForWeapon(r.id).n}]</span>` : ` <span class="tag">[护具]</span>`;
      body += `<div class="li">${svgSlotIcon(it.ic)}<div><b>${it.n}</b>${tag}<br><small>${it.d}<br>所需：${matStr} · ${cost} 灵石</small></div><button class="op${ok ? "" : " dis"}" data-i="${k}">${owned ? "已拥有" : "锻造"}</button></div>`;
    });
    G.ui.openPanel("王记铁铺 · 百兵锻造", body, [["离开炉台", () => G.ui.closePanel()]], null, acts);
  }

  return {
    syncSkillBar, onAttackHit, castQ, castE, castU, update, modifyHurt, menuPage, openForge,
    gongfaPage: (reopen) => GF.menuPage(reopen),
    learnGongfa: (id, quiet) => learnGongfa(G, id, quiet),
    nearestFoe, special, armored: () => special.armored() || GF.sea.armored() || (G.P.atkI >= 0 && curStyleId(G.S) === "saber"),
    reset(full = false) {
      clearOrbit(); GF.clearZones(); special.reset();
      spinT = spinHitT = orbitHitT = bodyBuffT = gourdIntent = fanMpT = 0;
      shieldAutoT = 4;
      if (full) mirrorCd = 0;
    },
    clearOrbit: () => { clearOrbit(); GF.clearZones(); },
    openRuyi: () => openRuyiPanel(G),
    curWeaponName: () => (G.S && EQUIP[G.S.eq.w] && EQUIP[G.S.eq.w].n) || "旧铁剑",
    curStyleId: () => curStyleId(G.S),
    curStyle: () => curStyle(G.S),
    atkData: () => curStyle(G.S).atk,
    qCd: () => slotCd("q"),
    eCd: () => slotCd("e"),
    uCd: () => slotCd("u"),
    isSpinning: () => spinT > 0
  };
}
