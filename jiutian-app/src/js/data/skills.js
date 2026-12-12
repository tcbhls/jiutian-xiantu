/* ==== js/data/skills.js ==== */
/* 《九天仙途》术法、流派专属技能、心法、突破分支与组合羁绊配置 */
/* 五行：金 > 木 > 土 > 水 > 火 > 金；雷/无 为特殊属性 */
const ELEM_REL = {
  金: { 克: "木", 弱: "火" },
  木: { 克: "土", 弱: "金" },
  土: { 克: "水", 弱: "木" },
  水: { 克: "火", 弱: "土" },
  火: { 克: "金", 弱: "水" }
};

/* 通用术法 + 流派专属技能 + 心法统一表：
 * cat: 攻击 / 防御 / 身法 / 辅助 / 心法
 * m:伤害倍率  h:回血比例  b:护盾/霸体回合  x:逃遁  c:灵力消耗  cd:冷却回合
 * r:需求大境界(0..8)  elem:五行属性  resCost:消耗流派资源  resGain:获得流派资源
 * fx:{id,turns,val} 施加状态  passive:{mp,hp,at,df,crit,dmg,def,ls,alc,zd,cult,dx} 心法被动
 */
const T = {
  /* ===== 通用基础与进阶术法 ===== */
  "御剑术": { cat: "攻击", m: 1.8, c: 15, r: 0, elem: "金", cd: 0, resGain: 1, d: "基础御剑术，凝聚金系剑气斩击敌人。" },
  "烈火诀": { cat: "攻击", m: 2.2, c: 20, r: 0, elem: "火", cd: 1, resGain: 1, fx: { id: "burn", turns: 2, val: 0.25 }, d: "火系术法，附带灼烧效果持续两回合。" },
  "凝冰诀": { cat: "攻击", m: 1.9, c: 16, r: 0, elem: "水", cd: 1, resGain: 1, fx: { id: "freeze", turns: 1, val: 1 }, d: "水系术法，有几率冰冻敌人一回合。" },
  "五雷咒": { cat: "攻击", m: 3.0, c: 35, r: 1, elem: "雷", cd: 2, resGain: 1, fx: { id: "stun", turns: 1, val: 0.45 }, d: "引动天雷轰击，有概率震晕对手并打断蓄力。" },
  "回春术": { cat: "辅助", h: 0.35, c: 20, r: 0, elem: "木", cd: 2, resGain: 1, fx: { id: "cleanse", turns: 1, val: 1 }, d: "木系疗伤术，回复气血并驱散一项负面状态。" },
  "金刚体": { cat: "防御", b: 1, c: 15, r: 0, elem: "土", cd: 2, resGain: 1, fx: { id: "shield", turns: 2, val: 0.25 }, d: "护体法相，获得气血护盾并减免所受伤害。" },
  "血遁术": { cat: "身法", x: 1, c: 25, r: 1, elem: "无", cd: 0, d: "燃烧精血瞬间脱离普通战斗。" },
  "噬魂咒": { cat: "攻击", m: 2.8, c: 30, r: 2, elem: "无", cd: 2, resGain: 1, fx: { id: "break", turns: 2, val: 0.3 }, d: "魔道咒法，击碎敌人护甲，令其受创加深。" },
  "天狼咆哮": { cat: "攻击", m: 3.4, c: 40, r: 2, elem: "无", cd: 2, resGain: 1, fx: { id: "stun", turns: 1, val: 0.5 }, d: "妖族战吼，震慑对手心神。" },
  "九天星辰斩": { cat: "攻击", m: 5.0, c: 70, r: 3, elem: "金", cd: 3, resGain: 2, d: "引星辰剑意斩落，威力绝伦。" },
  "大日如来印": { cat: "攻击", m: 4.2, c: 55, r: 3, elem: "火", cd: 2, resGain: 2, fx: { id: "burn", turns: 2, val: 0.3 }, d: "佛门降魔大印，对魔/鬼道伤害尤为显著。" },
  "万魔归宗": { cat: "攻击", m: 6.5, c: 100, r: 5, elem: "无", cd: 3, resGain: 2, fx: { id: "bleed", turns: 3, val: 0.3 }, d: "魔道绝学，令敌人持续流血。" },
  "太虚剑意": { cat: "攻击", m: 8.0, c: 130, r: 5, elem: "金", cd: 3, resGain: 2, d: "剑峰至高传承，无坚不摧。" },
  "混元大法": { cat: "辅助", h: 0.7, c: 90, r: 6, elem: "木", cd: 3, resGain: 2, fx: { id: "cleanse", turns: 1, val: 2 }, d: "回复大量气血并净化全部负面状态。" },
  "九霄神雷": { cat: "攻击", m: 11.0, c: 170, r: 7, elem: "雷", cd: 4, resGain: 2, fx: { id: "stun", turns: 1, val: 0.6 }, d: "引九霄神雷灭敌，几率眩晕并重创对手。" },

  /* ===== 心法类功法 (8) ===== */
  "太清养气诀": { cat: "心法", c: 0, r: 0, elem: "无", passive: { mp: 0.15, cult: 0.1 }, d: "道门基础心法，常驻提升灵力上限15%、闭关修炼速度10%。" },
  "九转剑元功": { cat: "心法", c: 0, r: 1, elem: "金", passive: { at: 0.12, crit: 0.05 }, d: "剑修专精内功，常驻提升攻击力12%、暴击率5%。" },
  "五行通玄经": { cat: "心法", c: 0, r: 1, elem: "无", passive: { mp: 0.18, dmg: 0.12 }, d: "法修玄功，常驻提升灵力上限18%、术法与攻击伤害12%。" },
  "不灭霸体诀": { cat: "心法", c: 0, r: 1, elem: "土", passive: { hp: 0.2, def: 0.08 }, d: "炼体绝学心法，常驻提升气血上限20%、全伤害减免8%。" },
  "百草生机功": { cat: "心法", c: 0, r: 1, elem: "木", passive: { alc: 0.1, hp: 0.12 }, d: "丹道养气心法，常驻提升成丹率10%、气血上限12%。" },
  "天机演阵诀": { cat: "心法", c: 0, r: 1, elem: "无", passive: { zdLv: 1, shieldBon: 0.15 }, d: "阵修推演心法，阵道等级+1，且战斗护盾效果提升15%。" },
  "血神经": { cat: "心法", c: 0, r: 2, elem: "无", passive: { ls: 0.06, at: 0.1 }, d: "魔道筑基心法，常驻提升吸血6%、攻击力10%。" },
  "金刚禅定经": { cat: "心法", c: 0, r: 2, elem: "土", passive: { dx: 3, def: 0.1 }, d: "佛门定心经文，常驻提升道心3点、伤害减免10%。" },

  /* ===== 剑修专属 (6) ===== */
  "流云剑式": { cat: "攻击", m: 1.55, c: 10, r: 0, elem: "金", cd: 0, resGain: 2, path: "剑修", d: "轻灵连剑，快速积攒 2 点剑意。" },
  "破云剑诀": { cat: "攻击", m: 2.35, c: 12, r: 0, elem: "金", cd: 1, resCost: 2, path: "剑修", d: "耗 2 点剑意凌空斩出破云剑气，前期即可打出流派爆发。" },
  "断岳重剑": { cat: "攻击", m: 2.6, c: 24, r: 1, elem: "金", cd: 1, resCost: 2, path: "剑修", fx: { id: "break", turns: 2, val: 0.35 }, d: "耗 2 点剑意劈出重剑，破除敌方三成半防御。" },
  "剑气留影": { cat: "身法", m: 2.1, c: 22, r: 2, elem: "金", cd: 2, resGain: 1, path: "剑修", fx: { id: "dodge", turns: 2, val: 0.3 }, d: "出剑留影，两回合内闪避率大幅提升。" },
  "万剑归宗": { cat: "攻击", m: 4.8, c: 55, r: 3, elem: "金", cd: 3, resCost: 3, path: "剑修", fx: { id: "bleed", turns: 2, val: 0.25 }, d: "耗 3 点剑意御万剑齐发，附带剑伤流血。" },
  "人剑合一": { cat: "攻击", m: 7.8, c: 95, r: 5, elem: "金", cd: 4, resCost: 4, path: "剑修", d: "耗 4 点剑意化身为剑，必中且无视部分防御的终极一击。" },

  /* ===== 法修专属 (4) ===== */
  "玄冰指": { cat: "攻击", m: 1.7, c: 14, r: 0, elem: "水", cd: 1, resGain: 2, path: "法修", fx: { id: "freeze", turns: 1, val: 0.4 }, d: "凝聚寒气指剑，积攒 2 点灵韵并有几率冰冻。" },
  "地刺囚笼": { cat: "攻击", m: 2.4, c: 26, r: 2, elem: "土", cd: 2, resCost: 2, path: "法修", fx: { id: "stun", turns: 1, val: 0.7 }, d: "耗 2 点灵韵召唤岩刺，极高概率禁锢打断敌人。" },
  "五行混元诀": { cat: "攻击", m: 4.4, c: 52, r: 3, elem: "火", cd: 3, resCost: 3, path: "法修", fx: { id: "burn", turns: 3, val: 0.3 }, d: "耗 3 点灵韵引动五行轮转爆裂，造成持续灼烧。" },
  "九天玄雷阵": { cat: "攻击", m: 7.2, c: 90, r: 5, elem: "雷", cd: 4, resCost: 4, path: "法修", fx: { id: "stun", turns: 1, val: 0.8 }, d: "耗 4 点灵韵降下连环玄雷，强控并重创敌方。" },

  /* ===== 体修专属 (5) ===== */
  "蛮牛冲撞": { cat: "身法", m: 1.6, c: 8, r: 0, elem: "土", cd: 1, resGain: 2, path: "体修", fx: { id: "stun", turns: 1, val: 0.35 }, d: "贴身冲撞，积攒 2 点战意并几率震晕目标。" },
  "裂甲重拳": { cat: "攻击", m: 2.5, c: 18, r: 1, elem: "土", cd: 1, resCost: 2, path: "体修", fx: { id: "break", turns: 3, val: 0.4 }, d: "耗 2 点战意重拳轰击，瓦解四成防御。" },
  "不灭金身": { cat: "防御", b: 1, c: 20, r: 2, elem: "土", cd: 3, resCost: 2, path: "体修", fx: { id: "shield", turns: 3, val: 0.4 }, d: "耗 2 点战意开启霸体金身，获得四成气血护盾。" },
  "震岳反震": { cat: "防御", m: 3.6, c: 38, r: 3, elem: "土", cd: 2, resCost: 3, path: "体修", fx: { id: "shield", turns: 2, val: 0.25 }, d: "耗 3 点战意震荡大地，造成高额伤害并附带护盾。" },
  "法天象地": { cat: "攻击", m: 6.5, c: 75, r: 5, elem: "土", cd: 4, resCost: 4, path: "体修", fx: { id: "break", turns: 3, val: 0.5 }, d: "耗 4 点战意显化巨人法相，碾碎敌方护甲并造成毁灭打击。" },

  /* ===== 丹修专属 (5) ===== */
  "腐骨毒雾": { cat: "攻击", m: 1.4, c: 14, r: 0, elem: "木", cd: 1, resGain: 2, path: "丹修", fx: { id: "poison", turns: 3, val: 0.3 }, d: "挥洒剧毒丹粉，积攒 2 点药气并令敌中毒三回合。" },
  "凝香清心": { cat: "辅助", h: 0.4, c: 18, r: 1, elem: "木", cd: 2, resCost: 1, path: "丹修", fx: { id: "cleanse", turns: 1, val: 2 }, d: "耗 1 点药气回复气血，并清除自身全部异常状态。" },
  "千蛛万毒手": { cat: "攻击", m: 2.7, c: 30, r: 2, elem: "木", cd: 2, resCost: 2, path: "丹修", fx: { id: "poison", turns: 4, val: 0.45 }, d: "耗 2 点药气催动奇毒，剧毒伤害持续四回合。" },
  "九转生肌露": { cat: "辅助", h: 0.65, c: 45, r: 3, elem: "木", cd: 3, resCost: 3, path: "丹修", fx: { id: "shield", turns: 2, val: 0.3 }, d: "耗 3 点药气洒出灵露，大量回血并凝成护盾。" },
  "丹火焚天": { cat: "攻击", m: 6.2, c: 82, r: 5, elem: "火", cd: 3, resCost: 4, path: "丹修", fx: { id: "burn", turns: 3, val: 0.45 }, d: "耗 4 点药气引爆本命丹火，焚烧敌方气血与护甲。" },

  /* ===== 阵修专属 (5) ===== */
  "灵纹飞刃": { cat: "攻击", m: 1.65, c: 14, r: 0, elem: "金", cd: 0, resGain: 2, path: "阵修", d: "御使阵纹化刃，快速凝聚 2 点阵心。" },
  "缩地阵步": { cat: "身法", m: 1.4, c: 16, r: 1, elem: "土", cd: 2, resGain: 1, path: "阵修", fx: { id: "dodge", turns: 2, val: 0.35 }, d: "借地脉阵纹闪转腾挪，两回合闪避率暴增。" },
  "五行困阵": { cat: "辅助", m: 2.2, c: 28, r: 2, elem: "土", cd: 3, resCost: 2, path: "阵修", fx: { id: "stun", turns: 2, val: 0.85 }, d: "耗 2 点阵心立起困阵，高概率禁锢敌人并打断蓄力。" },
  "聚煞破防阵": { cat: "攻击", m: 3.5, c: 42, r: 3, elem: "金", cd: 2, resCost: 3, path: "阵修", fx: { id: "break", turns: 3, val: 0.45 }, d: "耗 3 点阵心聚煞斩甲，敌方防御大幅削弱。" },
  "周天星斗落": { cat: "攻击", m: 6.8, c: 88, r: 5, elem: "雷", cd: 4, resCost: 4, path: "阵修", fx: { id: "stun", turns: 1, val: 0.75 }, d: "耗 4 点阵心引星辰坠落，兼顾高额伤害与阵压控制。" },

  /* ===== 魔修专属 (4) ===== */
  "噬血爪": { cat: "攻击", m: 1.85, c: 12, r: 0, elem: "无", cd: 0, resGain: 2, path: "魔修", fx: { id: "bleed", turns: 2, val: 0.25 }, d: "魔气凝爪，积攒 2 点煞气并令敌流血。" },
  "燃血狂攻": { cat: "攻击", m: 3.2, c: 10, r: 1, elem: "火", cd: 1, bloodCost: 0.12, resGain: 2, path: "魔修", d: "燃烧自身 12% 当前气血换取狂暴重击，获得 2 点煞气。" },
  "白骨魔盾": { cat: "防御", b: 1, c: 22, r: 2, elem: "无", cd: 3, resCost: 2, path: "魔修", fx: { id: "shield", turns: 3, val: 0.35 }, d: "耗 2 点煞气凝成白骨魔盾，吸收大量伤害。" },
  "血海滔天": { cat: "攻击", m: 6.9, c: 75, r: 5, elem: "无", cd: 3, resCost: 4, bloodCost: 0.1, path: "魔修", fx: { id: "bleed", turns: 3, val: 0.4 }, d: "耗 4 点煞气与一成气血召唤血海吞噬敌人，附带强效吸血与流血。" },

  /* ===== 佛修专属 (5) ===== */
  "伏魔掌": { cat: "攻击", m: 1.7, c: 12, r: 0, elem: "土", cd: 0, resGain: 2, path: "佛修", d: "堂皇佛掌，积攒 2 点禅意，对妖魔伤害更高。" },
  "禅心清净": { cat: "辅助", h: 0.3, c: 16, r: 1, elem: "木", cd: 2, resCost: 1, path: "佛修", fx: { id: "cleanse", turns: 1, val: 2 }, d: "耗 1 点禅意净心回血，驱散一切负面效果。" },
  "狮子吼": { cat: "辅助", m: 2.4, c: 28, r: 2, elem: "雷", cd: 2, resCost: 2, path: "佛修", fx: { id: "stun", turns: 1, val: 0.75 }, d: "耗 2 点禅意发出佛门狮子吼，震慑心神打断蓄力。" },
  "不动明王印": { cat: "防御", b: 1, c: 32, r: 3, elem: "土", cd: 3, resCost: 2, path: "佛修", fx: { id: "shield", turns: 3, val: 0.45 }, d: "耗 2 点禅意凝出不动明王法相，获得极厚护盾。" },
  "万佛朝宗": { cat: "攻击", tier: "神通", m: 6.6, c: 85, r: 5, elem: "火", cd: 4, resCost: 4, path: "佛修", fx: { id: "break", turns: 3, val: 0.4 }, d: "耗 4 点禅意显化万佛金光，破甲降魔。" },

  /* ===== 双功法组合觉醒：可主动施放隐藏神通 (3) ===== */
  "紫霄剑雷": { cat: "攻击", tier: "神通", hidden: 1, m: 10.5, c: 120, r: 4, elem: "雷", cd: 3, resCost: 3, fx: { id: "stun", turns: 1, val: 0.75 }, d: "【隐藏神通·剑雷双绝】引九霄神雷入剑气，雷剑合璧轰击敌身并高概率震晕打断。" },
  "天魔解体大法": { cat: "攻击", tier: "神通", hidden: 1, m: 11.2, c: 110, r: 4, elem: "无", cd: 3, resCost: 3, fx: { id: "mind", turns: 3, val: 0.35 }, d: "【隐藏神通·万魔蚀魂】燃尽煞气引动域外天魔蚀魂，造成毁灭打击并令敌陷入心魔侵蚀。" },
  "大千婆娑界": { cat: "辅助", tier: "神通", hidden: 1, m: 6.0, h: 0.55, c: 100, r: 4, elem: "火", cd: 3, resCost: 2, fx: { id: "shield", turns: 3, val: 0.45 }, d: "【隐藏神通·净土降魔】展开佛国净土，回复五成半气血、凝四成半护盾并以佛光轰击敌方。" }
};

/* 门派或灵根初始分配建议（含复合双灵根） */
const TS = { 金灵根: "御剑术", 火灵根: "烈火诀", 水灵根: "凝冰诀", 雷灵根: "五雷咒", 木灵根: "回春术", 土灵根: "金刚体", 金雷灵根: "五雷咒", 水木灵根: "凝冰诀", 火木灵根: "烈火诀", 金土灵根: "御剑术" };

/* 功法 Lv5 突破二选一分支 */
const TECH_BRANCHES = {
  a: { n: "破军", d: "伤害或回复倍率额外 ×1.25（心法则常驻被动强化25%）" },
  b: { n: "灵动", d: "灵力消耗降低 30%，冷却回合 ≥2 时缩减 1 回合（心法则额外修炼+5%）" }
};

/* 隐藏神通领悟配方（习得两门前置功法即可直接领悟可主动施放的神通） */
const HIDDEN_ULTIMATES = [
  { id: "紫霄剑雷", req: ["太虚剑意", "九霄神雷"], altReq: ["御剑术", "五雷咒"], minRealm: 2 },
  { id: "天魔解体大法", req: ["万魔归宗", "血海滔天"], altReq: ["噬魂咒", "燃血狂攻"], minRealm: 2 },
  { id: "大千婆娑界", req: ["混元大法", "万佛朝宗"], altReq: ["回春术", "大日如来印"], minRealm: 2 }
];

/* 功法四阶归类：心法 / 功法 / 秘术 / 神通 */
function skillTierName(name) {
  let sk = T[name];
  if (!sk) return "功法";
  if (sk.tier) return sk.tier;
  if (sk.cat === "心法") return "心法";
  if (sk.r >= 5 || (sk.m && sk.m >= 6.0)) return "神通";
  if (sk.cat === "秘术" || sk.cat === "防御" || sk.cat === "身法" || sk.cat === "辅助" || sk.bloodCost || (sk.resCost && sk.resCost >= 2)) return "秘术";
  return "功法";
}

/* 功法组合羁绊（各流派均可组合多套构筑） */
const TECH_COMBOS = [
  { id: "sword_flow", n: "剑气纵横", req: ["御剑术", "流云剑式"], altReq: ["御剑术", "九转剑元功"], desc: "攻击+8% · 暴击+6%", bon: { at: 0.08, crit: 0.06 } },
  { id: "sword_myriad", n: "万剑归真", req: ["断岳重剑", "万剑归宗"], desc: "伤害+15%", bon: { dmg: 0.15 } },
  { id: "elem_dual", n: "冰火两仪", req: ["烈火诀", "凝冰诀"], desc: "灵力+10% · 伤害+12%", bon: { mp: 0.1, dmg: 0.12 } },
  { id: "thunder_dao", n: "雷霆万钧", req: ["五雷咒", "五行通玄经"], desc: "伤害+10% · 暴击+5%", bon: { dmg: 0.1, crit: 0.05 } },
  { id: "body_mount", n: "不动如山", req: ["金刚体", "不灭霸体诀"], desc: "气血+18% · 减伤+6%", bon: { hpx: 0.18, def: 0.06 } },
  { id: "med_poison", n: "医毒双绝", req: ["回春术", "腐骨毒雾"], desc: "伤害+12% · 气血+10%", bon: { dmg: 0.12, hpx: 0.1 } },
  { id: "arr_void", n: "阵锁乾坤", req: ["灵纹飞刃", "缩地阵步"], desc: "闪避+6% · 防御+10%", bon: { dodge: 0.06, df: 0.1 } },
  { id: "demon_zen", n: "魔佛一念", req: ["噬血爪", "燃血狂攻"], altReq: ["伏魔掌", "禅心清净"], desc: "吸血+5% · 伤害+10%", bon: { ls: 0.05, dmg: 0.1 } }
];
