// v2.0《黑神话：悟空》式 6 槽披挂：单件「独门妙用」+ 8 套主题套装阶梯（3/4/5 件，均含衣+裤）+ 6 件传奇混搭散件
// 规则：散件撑功能，套装定流派；2 件起战术增益，齐套激活玩法质变被动并解放联动神兵隐藏绝技（见 special-weapons.js spiritLocked）
// 效果全部以 effectKey 聚合，由 createArmorRuntime 接入命中 / 受击 / 每帧三条管线，数值统一在此处调校。

export const GEAR_SLOTS = ["w", "head", "a", "legs", "feet", "b"];
export const SLOT_NAMES = { w: "兵器", head: "头冠", a: "衣甲", legs: "下裳", feet: "鞋履", b: "法宝" };
export const DEFAULT_GEAR = { head: "h_cloth", legs: "l_cloth", feet: "f_cloth" };

const T = (name, desc, effectKey, val) => ({ name, desc, effectKey, val });
/** 统一构造单件：slot / 套装 / 品阶 / 图标 / 名称 / 基础属性 / 独门妙用 / 外观着色 / 3D 部件 */
function P(slot, setId, tier, ic, n, stats, trait, look, d, meshKey) {
  return { slot, setId: setId || null, tier, ic, n, ...stats, uniqueTrait: trait, look: look || {}, meshKey: meshKey || null,
    d: d + (trait ? ` · 【${trait.name}】${trait.desc}` : "") };
}

/* ---------- 散修默认三件（老存档自动补齐） ---------- */
export const BASE_ARMOR = {
  h_cloth: P("head", null, 1, "helm", "青布发带", {}, null, {}, "束发青布，散修寻常打扮。", "P_head_h_cloth"),
  l_cloth: P("legs", null, 1, "legs", "粗布长裤", {}, null, {}, "耐磨粗布裤，行走山野足够。", "P_legs_l_cloth"),
  f_cloth: P("feet", null, 1, "boots", "千层布履", {}, null, {}, "千层白底布履，轻便合脚。", "P_feet_f_cloth")
};

/* ---------- 8 套主题套装 ---------- */
export const ARMOR_SETS = {
  set_dasheng: { n: "齐天锁子黄金套", weapon: "w_ruyi", unlock: "u", unlockName: "法天象地·真身降世", color: "#ffd25a",
    pieces: ["h_dasheng_crown", "a_dasheng_mail", "l_dasheng_skirt", "f_dasheng_boots", "b_dasheng_pearl"],
    tiers: { 2: { d: "普攻连段攒势 +25%", fx: { atkPct: 0.08 } }, 3: { d: "暴击缩减神通冷却 0.6 秒", fx: { critCdr: 0.6 } },
      5: { d: "永久满阶棍势（攻 +15%），解放如意 U 槽第三绝技【法天象地·真身降世】", fx: { stanceMax: 0.15 } } } },
  set_duanyue: { n: "黑鳞断岳重甲套", weapon: "w_likun_saber", unlock: "e", unlockName: "断岳崩天阵", color: "#ff6a4a",
    pieces: ["h_duanyue_mask", "a_duanyue_plate", "l_duanyue_greaves", "f_duanyue_boots"],
    tiers: { 2: { d: "受击后 5 秒减伤 +12%", fx: { hurtGuard: 0.12 } },
      4: { d: "气血高于五成时常驻霸体，解放 E 绝技【断岳崩天阵】", fx: { superArmorHalf: 1 } } } },
  set_qingming: { n: "青冥幽影刺客套", weapon: "w_qingming", unlock: "e", unlockName: "冥海剑影狱", color: "#5af0c8",
    pieces: ["a_qingming_coat", "l_qingming_tights", "f_qingming_boots"],
    tiers: { 2: { d: "移速 +10%，冥蚀印记延长", fx: { spdPct: 0.10 } },
      3: { d: "背刺暴伤 +35%（双层冥蚀），解放 E 绝技【冥海剑影狱】；头冠与法宝位留给混搭", fx: { critDmg: 0.35 } } } },
  set_bihai: { n: "碧海潮生仙衣套", weapon: "w_bihai", unlock: "e", unlockName: "碧海明月夜", color: "#6adfff",
    pieces: ["h_bihai_crown", "a_bihai_robe", "l_bihai_trousers", "b_bihai_jade"],
    tiers: { 2: { d: "剑潮叠层上限 +2（攻 +8%）", fx: { atkPct: 0.08 } },
      4: { d: "命中 18% 几率天降冰雨，解放 E 绝技【碧海明月夜】", fx: { iceRain: 0.18 } } } },
  set_wuya: { n: "无涯剑尊道装套", weapon: "w_wuya_box", unlock: "e", unlockName: "无涯归墟剑", color: "#ffcf6a",
    pieces: ["h_wuya_crown", "a_wuya_robe", "l_wuya_trousers", "f_wuya_boots"],
    tiers: { 2: { d: "剑匣多悬 2 柄护身飞剑，每 2.5 秒自动斩击近敌", fx: { orbitSwords: 2 } },
      4: { d: "暴击触发剑雨连斩，解放 E 绝技【无涯归墟剑】", fx: { swordRain: 1 } } } },
  set_longhun: { n: "沧溟龙魂法衣套", weapon: "w_longhun_staff", unlock: "e", unlockName: "紫霄龙王怒", color: "#b89bff",
    pieces: ["h_longhun_crown", "a_longhun_robe", "l_longhun_trousers", "f_longhun_boots", "b_longhun_seal"],
    tiers: { 2: { d: "感电传染：神通命中 15% 几率连锁近敌", fx: { chainThunder: 0.15 } }, 3: { d: "神通耗灵 -15%", fx: { mpCostCut: 0.15 } },
      5: { d: "雷法必引连锁天雷，解放 E 绝技【紫霄龙王怒】与雷龙护体", fx: { chainThunder: 0.85, thunderGuard: 0.1 } } } },
  set_zhenhai: { n: "镇海玄武铁壁套", weapon: "w_zhenhai_gauntlet", unlock: "e", unlockName: "怒涛千钧破", color: "#5ae6dc",
    pieces: ["a_zhenhai_plate", "l_zhenhai_greaves", "f_zhenhai_boots"],
    tiers: { 2: { d: "拳脚命中回血 +30%", fx: { regenOnHit: 0.3 } },
      3: { d: "受致命伤触发玄水护盾（90 秒一次），解放 E 绝技【怒涛千钧破】", fx: { deathShield: 0.4 } } } },
  set_xuelian: { n: "血莲魔尊法袍套", weapon: "w_xuelian", unlock: "e", unlockName: "血莲终极绝技", color: "#ff4f88",
    pieces: ["h_xuelian_crown", "a_xuelian_robe", "l_xuelian_trousers", "f_xuelian_boots", "b_xuelian_bell"],
    tiers: { 2: { d: "血莲印记叠加提速（移速 +8%）", fx: { spdPct: 0.08 } }, 3: { d: "吸血 6%", fx: { lifesteal: 0.06 } },
      5: { d: "全面觉醒血莲领域：每秒灼伤周身并回血，解放 E 血莲终极绝技", fx: { bloodField: 0.14 } } } }
};

/* ---------- 套装单件（每件都带独门妙用，可自由混搭） ---------- */
export const SET_ARMOR = {
  // 齐天锁子黄金套
  h_dasheng_crown: P("head", "set_dasheng", 3, "helm", "凤翅紫金冠", { atk: 12, crit: 0.05 }, T("破招", "对正在蓄力出招的敌人增伤 20%", "breakDmg", 0.2),
    { ribbon: 0xd84a2a, crownGold: 1 }, "两根凤翎随风摆动，紫金冠束发。", "P_head_dasheng"),
  a_dasheng_mail: P("a", "set_dasheng", 3, "armor", "锁子黄金甲", { hp: 150, def: 0.14 }, T("金身", "受击减伤额外 6%", "defPct", 0.06),
    { robe: 0xd8a83a, robe2: 0x8a2a1c, sash: 0xb8241a, armor: 0xe6b84a, armorKind: "royal", armorTrim: 0xfff0a8, skirt: "mid", sleeve: "narrow", pants: 0x6a3a1c }, "金丝锁子连环甲，金光映日。", "P_a_dasheng"),
  l_dasheng_skirt: P("legs", "set_dasheng", 3, "legs", "虎皮战裙裤", { hp: 60, spd: 0.04 }, T("毫毛幻影", "闪身后 1.2 秒内减伤 30%", "dashGuard", 0.3),
    { pants: 0x8a4a1c }, "斑斓虎皮战裙，裙摆猎猎。", "P_legs_dasheng"),
  f_dasheng_boots: P("feet", "set_dasheng", 3, "boots", "藕丝步云履", { spd: 0.08 }, T("行者", "移动中出手增伤 10%", "moveAtk", 0.1),
    { boots: 0xc8a050 }, "藕丝织就，踏云而行。", "P_feet_dasheng"),
  b_dasheng_pearl: P("b", "set_dasheng", 3, "orb", "定海灵珠佩", { mp: 40, atk: 8 }, T("定海", "神通冷却加快 8%", "cdr", 0.08),
    { relic: "orb" }, "龙宫遗珠，镇定心神。"),
  // 黑鳞断岳重甲套
  h_duanyue_mask: P("head", "set_duanyue", 3, "helm", "黑鳞面甲", { hp: 60, def: 0.05 }, T("凶相", "敌人对你造成的伤害 -6%", "defPct", 0.06), { ribbon: 0x2b1924 }, "狰狞黑鳞覆面，望之胆寒。", "P_head_duanyue"),
  a_duanyue_plate: P("a", "set_duanyue", 3, "armor", "黑鳞胸铠", { hp: 170, def: 0.13 }, T("怒血", "受击后 5 秒攻击 +12%", "hurtRage", 0.12),
    { robe: 0x2b1924, robe2: 0xb83c28, sash: 0x5a1a1a, armor: 0x3a2430, armorKind: "iron", armorTrim: 0xb83c28, skirt: "mid", sleeve: "narrow", pants: 0x1c1418 }, "黑鳞层叠，刀枪难入。", "P_a_duanyue"),
  l_duanyue_greaves: P("legs", "set_duanyue", 3, "legs", "断岳铁护裤", { hp: 80, atk: 6 }, T("碎甲", "重击使敌人破甲 2 秒（易暴击）", "armorBreak", 2), { pants: 0x2a1c20 }, "铁叶护胫，一步一震。", "P_legs_duanyue"),
  f_duanyue_boots: P("feet", "set_duanyue", 3, "boots", "踏煞重靴", { hp: 50, def: 0.04 }, T("踏煞", "气血低于五成时增伤 15%", "lowHpDmg", 0.15), { boots: 0x241418 }, "煞气缠靴，越战越勇。", "P_feet_duanyue"),
  // 青冥幽影刺客套
  a_qingming_coat: P("a", "set_qingming", 3, "armor", "青冥夜行衣", { atk: 14, crit: 0.08 }, T("夜行", "暴击 +6%", "critPct", 0.06),
    { robe: 0x16383a, robe2: 0x4df5d0, sash: 0x0c2224, skirt: "mid", sleeve: "narrow", pants: 0x0e2426 }, "幽青夜行劲装，贴身无声。", "P_a_qingming"),
  l_qingming_tights: P("legs", "set_qingming", 3, "legs", "踏影紧身裤", { spd: 0.05, mp: 20 }, T("回灵", "命中敌人背后回复 2 点灵力", "backstabMp", 2), { pants: 0x0e2426 }, "缠腿束脚，进退如影。", "P_legs_qingming"),
  f_qingming_boots: P("feet", "set_qingming", 3, "boots", "幽影无声靴", { spd: 0.07 }, T("影袭", "闪身后首次出手必定暴击", "dashCrit", 1), { boots: 0x0c1c1e }, "软底无声，踏影而行。", "P_feet_qingming"),
  // 碧海潮生仙衣套
  h_bihai_crown: P("head", "set_bihai", 3, "helm", "沧澜玉簪冠", { mp: 40, cult: 0.06 }, T("潮音", "神通命中回复 1.5 点灵力", "waterMp", 1.5), { ribbon: 0x5ef3ff }, "沧澜玉簪束发，潮声入耳。", "P_head_bihai"),
  a_bihai_robe: P("a", "set_bihai", 3, "armor", "碧海流仙袍", { hp: 80, mp: 50, atk: 8 }, T("流仙", "移速 +6%", "spdPct", 0.06),
    { robe: 0xdff6ff, robe2: 0x2a8ac8, sash: 0x154671, ribbon: 0x5ef3ff, skirt: "long", sleeve: "wide" }, "碧海色流仙长袍，衣袂生潮。", "P_a_bihai"),
  l_bihai_trousers: P("legs", "set_bihai", 3, "legs", "踏浪云纱裤", { mp: 25, spd: 0.04 }, T("寒潮", "闪身时在原地留下寒潮减速近敌", "dashSlow", 1.5), { pants: 0x2a6a9a }, "云纱轻薄，踏浪不湿。", "P_legs_bihai"),
  b_bihai_jade: P("b", "set_bihai", 3, "jade", "潮生冰玉佩", { mp: 45, crit: 0.05 }, T("冰心", "暴击伤害 +15%", "critDmg", 0.15), { relic: "jade", jade: 0x8ef0ff }, "寒玉生潮，冰心如镜。"),
  // 无涯剑尊道装套
  h_wuya_crown: P("head", "set_wuya", 3, "helm", "剑心道冠", { atk: 10, crit: 0.04 }, T("剑心", "神通伤害 +10%（飞剑穿透 +1）", "skillPct", 0.1), { ribbon: 0xffda80 }, "剑心通明，道冠端正。", "P_head_wuya"),
  a_wuya_robe: P("a", "set_wuya", 3, "armor", "无涯青云袍", { hp: 90, mp: 40, atk: 10 }, T("青云", "攻击 +6%", "atkPct", 0.06),
    { robe: 0x2a4a5a, robe2: 0xffda80, sash: 0x1a2a34, skirt: "long", sleeve: "wide" }, "青云道袍绣三十六剑纹。", "P_a_wuya"),
  l_wuya_trousers: P("legs", "set_wuya", 3, "legs", "剑气玄裤", { hp: 50, crit: 0.04 }, T("剑气", "暴击 +5%", "critPct", 0.05), { pants: 0x1a2a34 }, "玄色劲裤，剑气内敛。", "P_legs_wuya"),
  f_wuya_boots: P("feet", "set_wuya", 3, "boots", "御风剑履", { spd: 0.08 }, T("御风", "移动中出手增伤 8%（御剑移速不降）", "moveAtk", 0.08), { boots: 0x3a3020 }, "御风而行，剑履生云。", "P_feet_wuya"),
  // 沧溟龙魂法衣套
  h_longhun_crown: P("head", "set_longhun", 3, "helm", "雷龙法冠", { mp: 35, crit: 0.04 }, T("雷龙", "暴击伤害 +22%", "critDmg", 0.22), { ribbon: 0xccadff }, "雷龙盘踞冠顶，紫电隐现。", "P_head_longhun"),
  a_longhun_robe: P("a", "set_longhun", 3, "armor", "沧溟星宿袍", { hp: 80, mp: 70, atk: 8 }, T("星宿", "神通伤害 +8%", "skillPct", 0.08),
    { robe: 0x2a2a5a, robe2: 0xccadff, sash: 0x344483, cape: 0x1a1a40, skirt: "long", sleeve: "wide" }, "星宿列袍，沧溟入怀。", "P_a_longhun"),
  l_longhun_trousers: P("legs", "set_longhun", 3, "legs", "龙纹法裤", { mp: 30, hp: 40 }, T("龙鳞", "减伤 +5%", "defPct", 0.05), { pants: 0x22224a }, "暗绣龙纹，法力流转。", "P_legs_longhun"),
  f_longhun_boots: P("feet", "set_longhun", 3, "boots", "踏雷法靴", { spd: 0.06 }, T("踏雷", "闪身落地召雷麻痹近敌", "dashThunder", 0.6), { boots: 0x2a2440 }, "足踏惊雷，步步生电。", "P_feet_longhun"),
  b_longhun_seal: P("b", "set_longhun", 3, "seal", "龙魂雷印", { mp: 50, atk: 10 }, T("雷印", "神通冷却加快 10%", "cdr", 0.1), { relic: "seal" }, "龙魂所化雷印，号令风雷。"),
  // 镇海玄武铁壁套
  a_zhenhai_plate: P("a", "set_zhenhai", 3, "armor", "玄武镇岳甲", { hp: 200, def: 0.15 }, T("龟甲", "减伤 +6%", "defPct", 0.06),
    { robe: 0x16475b, robe2: 0x61e7e0, sash: 0x0c2a36, armor: 0x1e5a6a, armorKind: "royal", armorTrim: 0x61e7e0, skirt: "mid", sleeve: "narrow", pants: 0x0c2a36 }, "玄武背甲锻就，重如山岳。", "P_a_zhenhai"),
  l_zhenhai_greaves: P("legs", "set_zhenhai", 3, "legs", "重水护腿裤", { hp: 90, def: 0.05 }, T("重水", "护盾存续期间反伤 25%", "shieldThorns", 0.25), { pants: 0x0c2a36 }, "重水凝甲，护膝护胫。", "P_legs_zhenhai"),
  f_zhenhai_boots: P("feet", "set_zhenhai", 3, "boots", "裂地玄铁靴", { hp: 60, atk: 6 }, T("裂地", "神通伤害 +12%（震地范围 +25%）", "skillPct", 0.12), { boots: 0x1a2a30 }, "玄铁铸靴，一踏裂地。", "P_feet_zhenhai"),
  // 血莲魔尊法袍套
  h_xuelian_crown: P("head", "set_xuelian", 4, "helm", "血莲魔冠", { atk: 14, crit: 0.05 }, T("噬魂", "斩杀敌人回复 15% 气血", "execHeal", 0.15), { ribbon: 0xff3e6c }, "血莲绽于冠顶，魔威凛然。", "P_head_xuelian"),
  a_xuelian_robe: P("a", "set_xuelian", 4, "armor", "绯渊血莲袍", { hp: 120, atk: 14 }, T("绯渊", "攻击 +8%", "atkPct", 0.08),
    { robe: 0x3a0a18, robe2: 0xff4f88, sash: 0x1a0610, cape: 0x6a0a24, skirt: "long", sleeve: "wide" }, "绯色血莲开满袍身。", "P_a_xuelian"),
  l_xuelian_trousers: P("legs", "set_xuelian", 4, "legs", "血煞云纹裤", { hp: 70, atk: 8 }, T("血煞", "吸血 3%", "lifesteal", 0.03), { pants: 0x2a0812 }, "血煞云纹，杀意内敛。", "P_legs_xuelian"),
  f_xuelian_boots: P("feet", "set_xuelian", 4, "boots", "踏血魔靴", { spd: 0.08 }, T("踏血", "移动中出手增伤 8%", "moveAtk", 0.08), { boots: 0x2a0610 }, "踏血而来，步步生莲。", "P_feet_xuelian"),
  b_xuelian_bell: P("b", "set_xuelian", 4, "seal", "血莲业火铃", { atk: 12, crit: 0.06 }, T("业火", "对流血（近 4 秒内被你击中）的敌人增伤 15%", "bleedVuln", 0.15), { relic: "seal" }, "铃响业火起，血莲随声开。")
};

/* ---------- 6 件传奇混搭散件 ---------- */
export const LEGEND_ARMOR = {
  h_drunk_hat: P("head", null, 3, "helm", "传奇 · 酒剑仙斗笠", { atk: 10, mp: 20 }, T("醉剑", "暴击 +8%", "critPct", 0.08), { ribbon: 0x8a6a3a }, "酒剑仙的旧斗笠，酒香犹存。", "P_head_drunk"),
  h_ghost_mask: P("head", null, 3, "helm", "传奇 · 鬼市无常面具", { crit: 0.06, spd: 0.05 }, T("无常", "背后出手回复 3 点灵力", "backstabMp", 3), { ribbon: 0xe8e2d0 }, "鬼市黑白无常面，见者心悸。", "P_head_ghost"),
  l_smith_greaves: P("legs", null, 3, "legs", "传奇 · 铁匠玄钢护裤", { hp: 110, def: 0.08 }, T("百炼", "受击后 5 秒减伤 +10%", "hurtGuard", 0.1), { pants: 0x3a4048 }, "王铁山亲锻玄钢护裤。", "P_legs_smith"),
  f_qingyun_boots: P("feet", null, 3, "boots", "传奇 · 青云问道轻履", { spd: 0.1, mp: 20 }, T("问道", "闪身后 1.2 秒内减伤 25%", "dashGuard", 0.25), { boots: 0x2f6f7a }, "青云宗问道石阶上磨出的轻履。", "P_feet_qingyun"),
  f_penglai_boots: P("feet", null, 3, "boots", "传奇 · 蓬莱踏浪云履", { spd: 0.09, hp: 40 }, T("踏浪", "闪身时留下寒潮减速近敌", "dashSlow", 1.8), { boots: 0x4a8ab8 }, "蓬莱仙岛踏浪云履。", "P_feet_penglai"),
  a_tianji_robe: P("a", null, 3, "armor", "传奇 · 天机算天袍", { hp: 90, mp: 60, crit: 0.06 }, T("算天", "神通冷却加快 12%", "cdr", 0.12),
    { robe: 0x2a2236, robe2: 0xf3c167, sash: 0x1a1424, skirt: "long", sleeve: "wide" }, "天机阁秘藏道袍，袖藏星图。", "P_a_tianji")
};

export const ALL_ARMOR = { ...BASE_ARMOR, ...SET_ARMOR, ...LEGEND_ARMOR };
export const SET_OF_WEAPON = Object.fromEntries(Object.entries(ARMOR_SETS).map(([id, s]) => [s.weapon, id]));

/* ---------- 1~5 章投放路径（宝箱 / 锻造 / 宗门 / 黑市 / 首领掉落；调试台可一键全取） ---------- */
export const ARMOR_DROPS = {
  ch1: ["h_dasheng_crown", "l_smith_greaves", "f_qingyun_boots"],
  ch2: ["a_qingming_coat", "l_qingming_tights", "f_qingming_boots", "h_duanyue_mask", "a_duanyue_plate", "l_duanyue_greaves", "f_duanyue_boots", "h_ghost_mask"],
  ch3: ["h_bihai_crown", "a_bihai_robe", "l_bihai_trousers", "b_bihai_jade", "a_zhenhai_plate", "l_zhenhai_greaves", "f_zhenhai_boots", "f_penglai_boots", "h_drunk_hat"],
  ch4: ["h_wuya_crown", "a_wuya_robe", "l_wuya_trousers", "f_wuya_boots", "h_longhun_crown", "a_longhun_robe", "l_longhun_trousers", "f_longhun_boots", "b_longhun_seal", "a_tianji_robe"],
  ch5: ["a_dasheng_mail", "l_dasheng_skirt", "f_dasheng_boots", "b_dasheng_pearl", "h_xuelian_crown", "a_xuelian_robe", "l_xuelian_trousers", "f_xuelian_boots", "b_xuelian_bell"]
};
/** 由章节进度旗标推导已投放可拾取的防具（剧情节点达成即入行囊，旧档读入自动补发） */
export function grantChapterArmor(S, grant) {
  const F = S.flags || {};
  const reach = { ch1: !!(F.bossDead || F.chapter1), ch2: !!F.chapter2, ch3: !!F.chapter3, ch4: !!F.chapter4, ch5: !!F.chapter5 };
  let n = 0;
  for (const ch in ARMOR_DROPS) if (reach[ch]) for (const id of ARMOR_DROPS[ch]) if (!S.gear.includes(id)) { grant(id); n++; }
  return n;
}

/* ---------- 聚合：套装件数 / 激活阶梯 / 独门妙用 → 效果字典 ---------- */
let cacheKey = "", cacheVal = null;
export function setProgress(S, EQUIP) {
  const out = {};
  if (!S?.eq) return out;
  for (const k of GEAR_SLOTS) {
    const it = EQUIP[S.eq[k]];
    if (it?.setId && ARMOR_SETS[it.setId]) out[it.setId] = (out[it.setId] || 0) + 1;
  }
  return out;
}
export function isSetFull(S, EQUIP, setId) {
  const s = ARMOR_SETS[setId];
  return !!s && (setProgress(S, EQUIP)[setId] || 0) >= s.pieces.length;
}
/** 当前齐套主题套装的共鸣色（无齐套返回 null） */
export function fullSetColor(S, EQUIP) {
  const prog = setProgress(S, EQUIP);
  for (const id in prog) if (prog[id] >= ARMOR_SETS[id].pieces.length) return parseInt(ARMOR_SETS[id].color.slice(1), 16);
  return null;
}
export function armorEffects(S, EQUIP) {
  const key = S?.eq ? GEAR_SLOTS.map((k) => S.eq[k] || "").join("|") : "";
  if (key === cacheKey && cacheVal) return cacheVal;
  const fx = {}, active = [];
  const add = (k, v) => { fx[k] = (fx[k] || 0) + v; };
  if (S?.eq) {
    for (const k of GEAR_SLOTS) {
      const t = EQUIP[S.eq[k]]?.uniqueTrait;
      if (t) add(t.effectKey, t.val);
    }
    const prog = setProgress(S, EQUIP);
    for (const id in prog) {
      const s = ARMOR_SETS[id];
      for (const need of Object.keys(s.tiers).map(Number).sort((a, b) => a - b)) {
        if (prog[id] >= need) { for (const [k, v] of Object.entries(s.tiers[need].fx)) add(k, v); active.push(id + ":" + need); }
      }
    }
  }
  cacheKey = key; cacheVal = { fx, active };
  return cacheVal;
}

/* ---------- 运行时：命中 / 受击 / 每帧 ---------- */
export function createArmorRuntime(G, EQUIP) {
  let hurtT = 0, dashGuardT = 0, dashCritReady = false, wasDashing = false, deathCd = 0, fieldT = 0, orbitT = 0, rainCd = 0;
  const fxOf = () => armorEffects(G.S, EQUIP).fx;
  const near = (x, z, r, skip) => G.foes.filter((f) => !f.dead && f !== skip && Math.hypot(f.x - x, f.z - z) < r + (f.d?.r || 0));
  const heal = (v) => { const P = G.P; if (P.hp < P.maxHp && v > 0) { P.hp = Math.min(P.maxHp, P.hp + v); G.refreshHud(); } };
  const behind = (f) => { const P = G.P, fa = f.face ?? f.a?.root?.rotation.y ?? 0; const dx = P.x - f.x, dz = P.z - f.z; return Math.cos(Math.atan2(dx, dz) - fa) < -0.2; };

  return {
    /** 命中前增伤倍率 */
    hitMul(f, isSkill) {
      const fx = fxOf(), P = G.P;
      let m = 1 + (fx.atkPct || 0) + (fx.stanceMax || 0);
      if (isSkill) m += fx.skillPct || 0;
      if (fx.breakDmg && f.state === "wind") m += fx.breakDmg;
      if (fx.moveAtk && Math.hypot(P.vx, P.vz) > 1.5) m += fx.moveAtk;
      if (fx.hurtRage && hurtT > 0) m += fx.hurtRage;
      if (fx.lowHpDmg && P.hp < P.maxHp * 0.5) m += fx.lowHpDmg;
      if (fx.bleedVuln && f._bleedT > 0) m += fx.bleedVuln;
      return m;
    },
    extraCrit(f) {
      const fx = fxOf();
      let c = fx.critPct || 0;
      if (dashCritReady && fx.dashCrit) { dashCritReady = false; c += 1; }
      if (fx.critDmg && behind(f) && fx.doubleMark) c += 0.1;
      return c;
    },
    critDamageMul() { return 1 + (fxOf().critDmg || 0); },
    /** 命中后触发：吸血、碎甲、剑雨、冰雨、连锁天雷、回灵、斩杀回血、暴击缩冷却 */
    afterHit(f, dmg, crit, isSkill, rawMul) {
      const fx = fxOf(), P = G.P;
      f._bleedT = 4;
      if (fx.lifesteal) heal(dmg * fx.lifesteal);
      if (fx.regenOnHit && !isSkill) heal(P.maxHp * 0.01 * fx.regenOnHit);
      if (fx.armorBreak && rawMul >= 1.2 && !f.dead) f.weakT = Math.max(f.weakT || 0, fx.armorBreak);
      if (fx.backstabMp && behind(f)) P.mp = Math.min(P.maxMp, P.mp + fx.backstabMp);
      if (fx.waterMp && isSkill) P.mp = Math.min(P.maxMp, P.mp + fx.waterMp);
      if (crit && fx.critCdr) for (const k of ["cd1", "cd2", "cd3"]) P[k] = Math.max(0, P[k] - fx.critCdr);
      if (f.dead && fx.execHeal) heal(P.maxHp * fx.execHeal);
      if (rainCd > 0) return;
      if (crit && fx.swordRain && !f.dead) {
        rainCd = 0.35;
        for (const t of near(f.x, f.z, 2.6).slice(0, 3)) G.damageFoe(t, Math.max(2, P.atk * 0.35), false, 0, 0, 0.6, { setProc: true });
        G.fx.sparkle(f.x, f.a.root.position.y + 1.4, f.z, 0xffda80, 10);
      } else if (fx.iceRain && Math.random() < fx.iceRain) {
        rainCd = 0.5;
        for (const t of near(f.x, f.z, 2.4)) { G.damageFoe(t, Math.max(2, P.atk * 0.4), false, 0, 0, 0.3, { element: "ice", setProc: true }); t.slowT = Math.max(t.slowT || 0, 1.5); }
        G.fx.ring(f.x, f.a.root.position.y + 0.1, f.z, 2.4, 0x8ef0ff, 0.4, true);
      } else if (isSkill && fx.chainThunder && Math.random() < Math.min(1, fx.chainThunder)) {
        rainCd = 0.3;
        const t = near(f.x, f.z, 4.5, f)[0];
        if (t) { G.damageFoe(t, Math.max(2, P.atk * 0.5), false, 0, 0, 0.4, { element: "thunder", setProc: true }); t.shock = Math.max(t.shock || 0, 1.2); G.fx.sparkle(t.x, t.a.root.position.y + 1.2, t.z, 0xccadff, 8); }
      }
    },
    /** 受击减伤倍率 */
    hurtMul() {
      const fx = fxOf(), P = G.P;
      let m = 1 - Math.min(0.5, (fx.defPct || 0) + (fx.thunderGuard || 0));
      if (fx.hurtGuard && hurtT > 0) m *= 1 - fx.hurtGuard;
      if ((fx.dashGuard) && (dashGuardT > 0 || P.dashT > 0)) m *= 1 - Math.min(0.6, fx.dashGuard);
      return m;
    },
    onHurt(out, fromX, fromZ) {
      const fx = fxOf(), P = G.P;
      hurtT = 5;
      if (fx.shieldThorns && (P.shield || 0) > 0) {
        const f = near(fromX, fromZ, 1.8)[0];
        if (f) G.damageFoe(f, Math.max(2, out * fx.shieldThorns), false, f.x - P.x, f.z - P.z, 1.5, { setProc: true });
      }
      if (fx.deathShield && deathCd <= 0 && P.hp + (P.shield || 0) - out <= 0.5 && !G.inDuel()) {
        deathCd = 90; P.shield = Math.round(P.maxHp * fx.deathShield); P.inv = 1.2;
        G.fx.petTurtleShield?.(P.x, P.y, P.z, () => P);
        G.ui.zone("玄水护盾", "镇海玄武 · 抵御致命一击");
        return 0;
      }
      return out;
    },
    /** 霸体：断岳齐套血量高于五成常驻 */
    armored() { const fx = fxOf(), P = G.P; return !!fx.superArmorHalf && P.hp > P.maxHp * 0.5; },
    mpCostMul() { return 1 - Math.min(0.5, fxOf().mpCostCut || 0); },
    cdMul() { return 1 - Math.min(0.4, fxOf().cdr || 0); },
    spdBonus() { return fxOf().spdPct || 0; },
    update(dt) {
      const fx = fxOf(), P = G.P;
      if (hurtT > 0) hurtT -= dt;
      if (deathCd > 0) deathCd -= dt;
      if (rainCd > 0) rainCd -= dt;
      for (const f of G.foes) if (f._bleedT > 0) f._bleedT -= dt;
      const dashing = P.dashT > 0;
      if (dashing && !wasDashing) { dashCritReady = !!fx.dashCrit; }
      if (!dashing && wasDashing) {
        dashGuardT = 1.2;
        if (fx.dashSlow) { for (const t of near(P.x, P.z, 2.6)) t.slowT = Math.max(t.slowT || 0, fx.dashSlow); G.fx.ring(P.x, P.y + 0.1, P.z, 2.6, 0x8ef0ff, 0.35, true); }
        if (fx.dashThunder) { for (const t of near(P.x, P.z, 2.4)) { G.damageFoe(t, Math.max(2, P.atk * fx.dashThunder), false, 0, 0, 0.3, { element: "thunder", setProc: true }); t.shock = Math.max(t.shock || 0, 1); } }
      }
      wasDashing = dashing;
      if (dashGuardT > 0) dashGuardT -= dt;
      if (fx.bloodField && P.combat > 0) {
        fieldT -= dt;
        if (fieldT <= 0) {
          fieldT = 1;
          const hit = near(P.x, P.z, 2.6);
          for (const t of hit) G.damageFoe(t, Math.max(1, P.atk * fx.bloodField), false, 0, 0, 0.1, { element: "demon", setProc: true });
          if (hit.length) { heal(P.maxHp * 0.01 * hit.length); G.fx.ring(P.x, P.y + 0.1, P.z, 2.6, 0xff4f88, 0.3, true); }
        }
      }
      if (fx.orbitSwords && P.combat > 0) {
        orbitT -= dt;
        if (orbitT <= 0) {
          orbitT = 2.5;
          const t = near(P.x, P.z, 3.2)[0];
          if (t) { G.damageFoe(t, Math.max(2, P.atk * 0.22 * fx.orbitSwords), false, 0, 0, 0.4, { setProc: true }); G.fx.sparkle(t.x, t.a.root.position.y + 1, t.z, 0xffda80, 6); }
        }
      }
    },
    reset() { hurtT = dashGuardT = deathCd = fieldT = orbitT = rainCd = 0; dashCritReady = wasDashing = false; },
    deathCd: () => deathCd
  };
}
