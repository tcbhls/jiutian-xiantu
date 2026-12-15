// 传世神兵固定成品。style 用于道统加成，atkStyle 与 look.special 用于动作及模型替换。
import { fxSwordRushGhost, fxSlaySwordLotusBloom, fxMageIceSpikes, fxMageThunderCloud, fxBodySlamImpact } from "./gongfa-vfx.js";
import { dist, point, live, within, strip, moveTo, lift, repeat, heal, shield, glyph } from "./combat-shapes.js";
import { VB, THREE, LAYER_FX, glowMat } from "./gfx.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { stepCityGear } from "./gear-visuals.js";
import { bloodLotus, createLotus, stepFinalGear } from "./gear-ch5.js";
import { angDiff } from "./runtime.js";
import { SPECIAL_ICONS, DEFAULT_SPECIAL_VFX, spawnWuyaSwordFormation, spawnGuixuGiantDrop } from "./special-weapon-vfx.js";
import { isSetFull, ALL_ARMOR, SET_OF_WEAPON } from "./armor-sets.js";

function weapon(id, special, style, n, name, color, stats, look, frames, q, e, desc) {
  const icon = (word, i) => glyph(word[0], color, i);
  const skill = ([n, lb, mp, cd, d], i, slotKey) => ({ n, lb, mp, cd, d, ic: SPECIAL_ICONS[special + "_" + slotKey] || icon(lb, i) });
  const atk = frames.map(([motion, dur, hit, lunge, range, mul, arc = Math.PI]) => ({ motion, dur, hit, lunge, range, mul, arc }));
  const atkStyle = "sb_" + special;
  const gear = { slot: "w", tier: 3, style, n, special, ...stats, d: desc + " · 器灵 " + q[0] + " / " + e[0], look: { ...look, atkStyle, special } };
  if (special === "duanyue") atk[0].comboWin = 1.35;
  return { id, special, gear, n: name, short: name.slice(0, 2), atkStyle, desc, atk,
    atkIc: SPECIAL_ICONS[special + "_atk"] || icon(name, 0),
    ranged: style === "gourd" || style === "mage", q: skill(q, 1, "q"), e: skill(e, 2, "e") };
}
export const RELICS4 = {
  b_star_chart: { slot: "b", tier: 4, ic: "star_chart", n: "名宝 · 周天星图", mp: 65, atk: 14, crit: .08, cult: .16,
    proc: "starchart", d: "周天星轨绕身运转，技能冷却速度加快12%。", look: { cityRelic: "starchart" } },
  b_yanqiu_flag: { slot: "b", tier: 4, ic: "yanqiu_flag", n: "名宝 · 砚秋青旗", hp: 90, def: .12, spd: .08,
    proc: "qingqi", d: "青旗引阵，施展身法后获得两秒阵光减伤。", look: { cityRelic: "qingqi" } },
  b_firefly_lamp: { slot: "b", tier: 4, ic: "firefly_lamp", n: "名宝 · 萤火因果灯", mp: 55, crit: .12, spd: .06, cult: .12,
    proc: "firefly", d: "阿萤定情之物，灯照因果，暴击伤害额外提升20%。", look: { cityRelic: "firefly" } },
  b_copper_cane: { slot: "b", tier: 4, ic: "copper_cane", n: "名宝 · 炉婆婆赤铜拐", hp: 150, atk: 12, def: .1,
    proc: "furnace", d: "太阳精金辟火镇煞，所受火焰、魔煞伤害降低25%，每秒自然回血增强。", look: { cityRelic: "furnace" } }
};
export const SPECIAL_WEAPONS = {
  xuelian: bloodLotus(weapon),
  pojun: weapon("w_pojun", "pojun", "sword", "仙兵 · 破军庚金剑", "破军冲阵", "#ffe67c",
    { tier: 4, atk: 56, crit: .18, mp: 45, ic: "sword" }, { weapon: "sword", swordKind: "qingfeng", blade: 0xffeda0, sheath: 0x76552b },
    [
      ["pojun_slash", .26, .1, 4, 3, 1.2, 1.8],
      ["pojun_rise", .33, .14, 4, 3.3, 1.43, 1.8],
      ["pojun_pierce", .38, .16, 5, 7, 1.62, 1.2],
      ["pojun_spin", .5, .21, 1, 3.8, 1.55, Math.PI * 2]
    ],
    ["破军冲阵斩","冲阵",18,3.8,"贯穿六米半，击飞破招，命中越多暴击越高"],
    ["庚金万剑杀阵","杀阵",36,10.5,"五秒杀阵，每0.45秒交叉剑气凌迟碎盾"],
    "攻+56 · 暴击+18% · 灵+45。四式无视25%减伤，挑戈破甲、贯阵刺、旋斩六道追踪剑芒。"),
  shoumen: weapon("w_shoumen_spear", "shoumen", "body", "英魂 · 守门破阵枪", "沙场破阵", "#ffba74",
    { tier: 4, atk: 52, hp: 220, def: .18, ic: "spear_ic" }, { weapon: "spear", blade: 0xf9e7b9, shaft: 0x974325, sheath: null },
    [
      ["shoumen_sweep", .35, .14, 3, 4, 1.23, 3.6],
      ["shoumen_rise", .38, .17, 3, 3.8, 1.46, 1.95],
      ["shoumen_flurry", .48, .13, 1.5, 4.6, .61, 1.35],
      ["shoumen_return", .52, .24, 6, 4.8, 2.3, 2.7]
    ],
    ["铁血破阵刺","破阵",16,3.6,"五米破阵枪芒强制破招，对护盾、霸体首领造成双倍伤害"],
    ["一夫当关·镇城域","镇城",32,11,"镇城旗护六秒，域内减伤40%且气血不低于1，震退减速来敌"],
    "攻+52 · 血+220 · 减伤18%。霸体大枪四式，横拦崩挑，龙牙四刺吸血破盾，回马挑月。"),
  fensha: weapon("w_huangsha_blades", "fensha", "saber", "凶兵 · 血影焚沙双刃", "大漠狂沙", "#ff8654",
    { tier: 4, atk: 53, crit: .15, spd: .12, ic: "twin_blades" }, { weapon: "blades", blade: 0xff6844, sheath: null },
    [
      ["fensha_scissor", .16, .06, 5, 2.5, .8, 2.2],
      ["fensha_rise", .17, .07, 5, 2.6, .9, 2.1],
      ["fensha_whirl", .28, .06, 3, 3, .52, Math.PI * 2],
      ["fensha_cross", .21, .09, 6, 2.9, 1.15, 2.2],
      ["fensha_burst", .29, .12, 2, 3.4, 1.35, 2.9]
    ],
    ["狂沙双闪割","双闪",15,3.4,"折线穿斩两次，叠满灼沙流血，偷取移速"],
    ["白骨焚沙暴","沙暴",34,10,"半径五米随身沙暴持续4.5秒，遮蔽敌方远程锁定"],
    "攻+53 · 暴击+15% · 移速+12%。五式极速连斩，灼沙流血可叠五层，鬼爪引爆流血。"),
  duanyue: weapon("w_likun_saber", "duanyue", "saber", "凶兵 · 黑鳞断岳刀", "黑鳞断岳", "#ff7353",
    { atk: 26, hp: 45, def: 0.08, ic: "saber", unlockGf: "gf_saber_blood" },
    { weapon: "greatsaber", blade: 0xb83c28, sheath: 0x2b1924 },
    [
      ["duanyue_drag_up", .56, .29, 7.4, 3.4, 1.94, 1.72],
      ["duanyue_abyss_slam", .78, .41, 5, 3.25, 2.37]
    ],
    ["黑鳞噬血劈","噬血",14,3.4,"燃当前气血8%猛扑破盾，命中回复已损气血的15%～28%"],
    ["断岳崩天阵","崩天",26,9.2,"五米黑炎震飞，六秒霸体、攻速+30%并吸血"],
    "攻击+26 · 气血+45 · 减伤8%。两式霸体减伤35%，拖刀碎甲、重劈追踪三裂，半血下增伤22%。"),
  qingming: weapon("w_qingming","qingming","sword","神兵 · 青冥幽影剑","幽冥魅影","#68f6b7",
    { atk: 28, crit: .15, spd: .08, ic: "sword" }, { weapon: "sword", swordKind: "qingming", blade: 0x4df5d0, sheath: 0x16383a },
    [
      ["qm_stab", .20, .07, 4, 2.4, .83, 1.25],
      ["qm_cross", .21, .08, 2, 2.6, .93, 1.85],
      ["qm_backstab_x", .27, .10, 0, 2.5, .81, 1.8],
      ["qm_spin_ring", .28, .12, 0, 3, 1.15],
      ["qm_sheath_detonate", .36, .20, -5.5, 3.4, .68]
    ],
    ["青冥鬼步斩","鬼步",13,3,"闪至强敌背后施加冥蚀，斩杀立即刷新"],
    ["冥海剑影狱","剑狱",28,9.5,"五秒剑域，两道分身追斩回灵"],
    "攻击+28 · 暴击+15% · 移速+8%。五式鬼步，背刺双斩必暴，旋刃后归鞘引爆全场冥蚀。"),
  bihai: weapon("w_bihai","bihai","sword","仙兵 · 碧海潮生剑","沧澜叠浪","#53d4ff",
    { atk: 42, mp: 55, crit: .12, cult: .12, ic: "sword" }, { weapon: "sword", swordKind: "hanyu", blade: 0x5ef3ff, sheath: 0x154671 },
    [
      ["bh_wave_cut", .29, .12, 3, 2.6, 1.1, 1.5],
      ["bh_willow_turn", .33, .13, 3.2, 3, 1.25, 1.9],
      ["bh_glide_spin", .4, .16, 1.6, 4.2, 1.32],
      ["bh_tsunami_cleave", .52, .21, 2.7, 8, 2.1]
    ],
    ["潮汐剑涡","剑涡",16,4.2,"牵引切割2.5秒，收势击飞"],
    ["碧海明月夜","明月",32,10.5,"六秒月域内疾行、闪避、回灵，挥剑降雨"],
    "攻击+42 · 灵力+55 · 暴击、修炼+12%。四式叠潮，漩涡聚敌，八米剑潮冰封。"),
  wuya: weapon("w_wuya_box","wuya","gourd","奇兵 · 无涯三十六剑匣","天罡开匣","#f0b749",
    { atk: 45, crit: .14, mp: 40, ic: "gourd" }, { weapon: null, sheath: null, pose: "caster", swordBox: true, blade: 0xffda80 },
    [
      ["wy_twin_swallow", .31, .11, 0, 11, .65],
      ["wy_six_stream", .42, .14, 0, 11, .35],
      ["wy_palm_wall", .48, .18, 0, 11, .42],
      ["wy_levitate_peacock", .66, .25, 0, 12, .33]
    ],
    ["天罡锁龙网","锁龙",18,5,"六剑钉地，四秒雷火剑网定身破甲"],
    ["无涯归墟剑","归墟",34,11,"三十六剑归一，巨剑暴击并激起余波"],
    "攻击+45 · 暴击+14% · 灵力+40。双燕、六合、八剑墙、天罡开屏远程贯杀。"),
  longhun: weapon("w_longhun_staff","longhun","mage","奇兵 · 沧溟龙魂杖","真龙唤潮","#b191ff",
    { atk: 40, mp: 85, crit: .1, cult: .15, ic: "staff" }, { weapon: "mage_staff", staffKind: "thunder", shaft: 0x344483, blade: 0xccadff, sheath: null, pose: "caster" },
    [
      ["lh_twin_serpent", .35, .13, 0, 11, .72],
      ["lh_stomp_prison", .42, .18, 0, 11, 1.27],
      ["lh_chain_hover", .33, .13, 0, 11, 1.46],
      ["lh_dragon_judgement", .69, .39, 0, 11, 2.41]
    ],
    ["怒海蛟龙缚","蛟缚",18,4.6,"蛟龙卷敌至尽头，冰雷双爆"],
    ["紫霄龙王怒","龙怒",35,11.5,"五道紫金龙雷，对感电或潮湿者增伤35%"],
    "攻击+40 · 灵力+85 · 暴击+10% · 修炼+15%。双蛟回灵，水牢禁锢，雷链感电，真龙水雷轰顶。"),
  zhenhai: weapon("w_zhenhai_gauntlet","zhenhai","body","奇兵 · 镇海玄武拳铠","玄武重水","#6ae1da",
    { atk: 38, hp: 190, def: .2, ic: "fist" }, { weapon: null, sheath: null, gauntlet: 0x16475b, gauntletTrim: 0x61e7e0, gauntletKind: "iron", pose: "martial" },
    [
      ["zh_heavy_punch", .24, .09, 2, 2, 1, 1.3],
      ["zh_elbow_crush", .27, .11, 2.8, 2.4, 1.2, 1.6],
      ["zh_iron_wall_guard", .39, .15, 7, 2.6, 1.5, 1.6],
      ["zh_quake_stomp", .34, .14, 1, 3.7, 1.35],
      ["zh_xuanwu_meteor", .52, .22, 3, 4, 2.1]
    ],
    ["玄武覆海撞","覆海",14,4,"霸体突进，每撞中一人叠一层玄水盾"],
    ["怒涛千钧破","千钧",26,9,"震碎护甲六秒，附加最大气血真伤"],
    "攻击+38 · 气血+190 · 减伤20%。五式重水，铁壁靠免伤反震，震地聚敌，霸体终式获12%护盾。")
};
const byId = new Map(Object.values(SPECIAL_WEAPONS).map(w => [w.id, w]));
export const specialOf = S => byId.get(S?.eq?.w);
export const spiritSlots = S => !!specialOf(S) || S?.eq?.w === "w_ruyi";
/** 如意金箍棒 · 齐天锁子黄金套齐套解放的第三绝技（占 U 槽） */
export const RUYI_U = { n: "法天象地·真身降世", lb: "法天", mp: 30, cd: 16, d: "现出万丈法相 8 秒：体型暴涨、霸体、伤害 +40%，落地震荡八方", ic: glyph("天", "#ffd25a", 3) };
/** v2.0 神器阶梯解放：单持神兵仅器灵接管 Q（基础技），集齐联动主题套装后 E 槽解放隐藏第二绝技；
 *  如意金箍棒保留 Q/E 双技，齐天套齐套再解放 U 槽「法天象地」。未被接管的槽位可自由装配通用功法。 */
export function spiritLocked(S, k) {
  const w = specialOf(S);
  if (w) {
    if (k === "q") return true;
    if (k === "e") { const set = SET_OF_WEAPON[w.id]; return !set || isSetFull(S, ALL_ARMOR, set); }
    return false;
  }
  if (S?.eq?.w === "w_ruyi") return k === "q" || k === "e" || (k === "u" && isSetFull(S, ALL_ARMOR, "set_dasheng"));
  return false;
}

// 美术接入点：委托至 special-weapon-vfx.js 中的 Blender 5.3 + Google Flow 高精 3D 器灵演出模块。
function swords(G, c, count, life, mode) {
  spawnWuyaSwordFormation(G, c, count, life, mode);
}
function giant(G, c) {
  spawnGuixuGiantDrop(G, c);
}

export function createSpecialRuntime(G, { dealHit, breakWind, nearestFoe }) {
  const { P, fx, sfx } = G;
  const lotus = createLotus(G,strike);
  // 以 DEFAULT_SPECIAL_VFX 为原型挂载表现钩子：默认播放高精 3D 器灵特效，同时 100% 兼容测试自有属性覆盖与 delete 还原。
  if (!fx.specialVfx || Object.getPrototypeOf(fx.specialVfx) !== DEFAULT_SPECIAL_VFX) {
    fx.specialVfx = Object.assign(Object.create(DEFAULT_SPECIAL_VFX), fx.specialVfx);
  }
  function cue(w, action, target, index) {
    const draw = fx.specialVfx[w.atkStyle];
    // 内置旧演出仍以索引 2 表示断岳重劈；外部动作钩子始终收到真实段号。
    const motion = action === "attack" ? w.atk[index]?.motion : null;
    const legacySlam = draw === DEFAULT_SPECIAL_VFX.sb_duanyue && motion === "duanyue_abyss_slam";
    if (draw) draw({ fx, action, motion, index: legacySlam ? 2 : index, look: w.gear.look, face: P.face,
      origin: { x:P.x, y:P.y, z:P.z }, target: { x:target.x, y:y(target), z:target.z } });
  }
  let rage = 0, armor = 0, moon = null;
  let camp = null, fury = 0, furyT = 0, haste = 0, storm = 0;
  const keen = { ignoreDef: .25 }, fire = { element: "fire" };
  const immortal = () => !!camp && dist(P, camp) <= camp.radius;
  const key = () => specialOf(G.S)?.special;
  const wall = () => key() === "zhenhai" && P.atkI === 2 && P.atkT <= .39;
  const armored = () => armor > 0 || rage > 0 || wall() || (key() === "zhenhai" && P.atkI === 4) || ((key() === "duanyue" || key() === "shoumen") && P.atkI >= 0);
  const inMoon = () => moon && dist(P, moon) <= 5;
  const y = c => G.groundH(c.x, c.z);
  const ring = (c, r, color = 0x73dbff, life = .4) => fx.ring(c.x, y(c) + .12, c.z, r, color, life, true);
  const domain = (c, r, life, palette = "ice") => fx.runeCircle(c.x, y(c) + .07, c.z, r, life, { palette });
  function strike(f, mul, kb = 2, skill = false, crit = 0, origin = P, options) {
    if (!live(f)) return;
    const d = dist(f, origin) || 1;
    dealHit(f, mul, (f.x - origin.x) / d, (f.z - origin.z) / d, kb, skill, crit, options);
  }
  function arc(palette, radius, arc = Math.PI, face = P.face) {
    fx.slashArc(P.x, P.y, P.z, face, { palette, radius, arc, life: .27 });
  }
  function backstepTo(f) {
    if (!live(f)) return;
    fxSwordRushGhost(G, P.x, P.y, P.z, P.face, 2);
    moveTo(P, point(f, -1.05, f.face));
    P.face = Math.atan2(f.x - P.x, f.z - P.z); P.y = y(P); P.vx = P.vz = 0;
  }
  function wave(c, face, length, color, scale = 1.6) {
    fx.projectile({ kind: "crescent", x: c.x, y: y(c) + 1, z: c.z, color, scale,
      dx: Math.sin(face), dz: Math.cos(face), speed: 17, life: length / 17 });
  }
  function volley(i, a, target, dragon = false) {
    const count = dragon ? 2 : [2, 6, 8, 12 + Math.floor(Math.random() * 7)][i];
    const face = P.face, u = Math.sin(face), v = Math.cos(face);
    const targets = within(G, P, a.range).sort((a, b) => dist(P, a) - dist(P, b));
    sfx.fly();
    for (let n = 0; n < count; ++n) {
      const side = n - (count - 1) / 2, off = side * [.8, .13, .51, .24][i];
      const x = P.x + v * off, z = P.z - u * off, hit = new Set();
      const tg = i === 3 ? targets[n % (targets.length || 1)] : target;
      const dir = tg && i !== 2 ? Math.atan2(tg.x - x, tg.z - z) : face + (i === 3 ? .075 * side : 0);
      fx.projectile({ kind: dragon ? "starbolt" : "gourd_sword", color: dragon ? 0x74e2ff : 0xffd368,
        gilded: !dragon, x, y: P.y + 1.12 + (i === 3 ? 1.3 - Math.abs(side) * .13 : 0), z,
        dx: Math.sin(dir), dz: Math.cos(dir), speed: dragon ? 12 : 19, life: dragon ? 1.04 : .68,
        delay: i === 1 ? n * .046 : i === 3 ? .14 + Math.abs(side) * .015 : 0, curve: i === 0 ? side * .95 : 0,
        homing: i === 2 ? null : () => live(tg) ? tg : nearestFoe(a.range),
        hitTest(x, z) {
          for (const f of G.foes) {
            if (!live(f) || hit.has(f) || Math.hypot(x - f.x, z - f.z) > .55 + f.d.r) continue;
            hit.add(f); strike(f, a.mul, i === 2 ? 6 : .55);
            if (dragon) { f.wet = 5; heal(G, 0, 3); }
            if (i < 2) return true;
          }
          return false;
        } });
    }
  }
  function goldSwords() {
    const targets = within(G, P, 10).sort((a,b) => dist(a,P) - dist(b,P));
    sfx.fly();
    for (let i = 0; i < 6; ++i) {
      const angle = P.face + i * Math.PI / 3, src = point(P, .95, angle);
      const target = targets[i % (targets.length || 1)];
      const dir = target ? Math.atan2(target.x-src.x, target.z-src.z) : angle;
      fx.projectile({ kind: "gourd_sword", gilded: true, color: 0xffec9a,
        x: src.x, y: P.y + 1.3, z: src.z, dx: Math.sin(dir), dz: Math.cos(dir),
        speed: 17, life: .81, delay: i * .022, homing: () => live(target) ? target : nearestFoe(10),
        hitTest(x,z) {
          for (const f of G.foes) if (live(f) && Math.hypot(x-f.x,z-f.z) <= .57 + f.d.r) {
            strike(f, .42, .6, false, 0, P, keen); return true;
          }
          return false;
        }
      });
    }
  }
  function bleed(f, stacks = 1) {
    if (!live(f)) return;
    if (!f.sandT) f.sandTick = .5;
    f.sandT = 4; f.sandBleed = Math.min(5, (f.sandBleed || 0) + stacks);
  }
  function burst(f) {
    const stacks = f.sandBleed;
    f.sandT = f.sandBleed = f.sandTick = 0;
    if (!stacks) return;
    fx.abyssEruption(f.x, y(f), f.z, 2.2);
    for (const o of within(G, f, 2.2)) strike(o, .44 * stacks, 3.5, false, 0, f, fire);
  }
  function raiseBanner(c) {
    const g = new THREE.Group();
    const mat = glowMat(0xffffff, .94); mat.vertexColors = true;
    const banner = new THREE.Mesh(getCh4MeshGeo("shoumenWarBanner", false), mat);
    banner.userData.sharedGeo = true;
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.055, 6, 40), glowMat(0xffbe5c, .72));
    auraRing.rotation.x = Math.PI / 2; auraRing.position.y = 0.08;
    g.add(banner, auraRing);
    g.traverse((o) => { o.layers.set(LAYER_FX); });
    g.position.set(c.x, y(c), c.z); g.rotation.y = P.face;
    return fx.spawnMesh(g, {
      life: 6, disposeGeo: true,
      update: (_, k) => {
        g.scale.y = Math.min(1, k * 40, (1 - k) * 30);
        banner.rotation.y = Math.sin(k * 28) * .06;
        auraRing.rotation.z = k * 2.2;
        const fade = Math.min(1, (1 - k) * 12);
        mat.opacity = .94 * fade;
        auraRing.material.opacity = .72 * fade;
      }
    });
  }
  // 只在跨过阵界时震退；滞留阵内的首领不会被逐帧震退、无限打断。
  function defend() {
    const c = camp;
    for (const f of G.foes) {
      if (!live(f) || dist(f, c) > c.radius + f.d.r) { c.inside.delete(f); continue; }
      f.slowT = Math.max(f.slowT || 0, 1.2);
      if (c.inside.has(f)) continue;
      c.inside.add(f);
      fx.spiralThrust(c.x, y(c), c.z, Math.atan2(f.x-c.x, f.z-c.z), {palette:"blood",color:0xf08346,length:4.5});
      strike(f, 1.5, 10, true, 0, c);
      if (camp !== c) break;
    }
  }
  function attack(i) {
    const w = specialOf(G.S), a = w?.atk[i];
    if (!a) return;
    const target = nearestFoe(w.ranged ? 11 : 4.8), c = target ? point(target) : point(P, 3);
    if (a.motion === "qm_backstab_x") backstepTo(target);
    cue(w, "attack", c, i);
    const front = () => within(G, P, a.range).filter(f => Math.abs(angDiff(Math.atan2(f.x - P.x, f.z - P.z), P.face)) <= a.arc);
    if (w.special === "xuelian") return lotus.attack(i,a,front());
    if (w.special === "pojun") {
      if (i === 2) fx.spiralThrust(P.x, P.y, P.z, P.face, {palette:"gold",color:0xffed9f,length:a.range});
      else arc("gold", a.range, i === 3 ? 2*Math.PI : a.arc*1.6);
      for (const f of i === 2 ? strip(G,P,P.face,a.range,.9) : front()) {
        if (i === 1) f.brk = Math.max(4, f.brk || 0);
        strike(f, a.mul, i === 3 ? 2 : 1.2, false, 0, P, keen);
      }
      if (i === 3) goldSwords();
      return;
    }
    if (w.special === "shoumen") {
      if (i === 2) {
        const src = point(P), face = P.face;
        repeat(G,4,.075,k => {
          const t = (k-1.5)*.085;
          fx.spiralThrust(src.x,y(src),src.z,face+t,{palette:"blood",color:0xffb764,length:a.range,life:.15});
          for (const f of strip(G,src,face,a.range,1.15)) {
            f.shield = 0;
            const hp = f.hp; strike(f,a.mul,.45,false,0,src);
            heal(G,Math.max(0,hp-f.hp)*.16);
          }
        });
      } else {
        arc("blood", a.range, a.arc * 1.65);
        for (const f of front()) {
          if (i === 1 || i === 3) lift(f,i === 1 ? .35 : .8);
          strike(f,a.mul,i === 3 ? 6 : 1.5);
        }
      }
      return;
    }
    if (w.special === "fensha") {
      repeat(G,i === 2 ? 3 : 1,.067,k => {
        arc(k === 1 ? "fire" : "blood",a.range,i === 2 ? 2*Math.PI : 2.9,P.face+(i%2 ? -.5 : .5));
        if (!i || i === 3) arc("fire",a.range*.94,2.8,P.face+(i ? .5 : -.5));
        for (const f of front()) {
          bleed(f); strike(f,a.mul,i === 4 ? 3 : .4,false,0,P,fire);
          if (i === 4) burst(f);
        }
      });
      return;
    }
    if (w.special === "wuya") return volley(i, a, target);
    if (w.special === "longhun") {
      if (!i) return volley(i, a, target, true);
      if (i === 1) {
        fx.shieldDome(c.x, y(c), c.z, 2.4, 1.6, { palette: "ice" });
        for (const f of within(G, c, 2.55)) { f.rootT = 1.6; f.slowT = 3; f.wet = 5; strike(f, a.mul, 0); }
      } else if (i === 2) {
        fx.thunderStrike(c.x, y(c), c.z, 3);
        const chain = within(G, c, 2.9);
        for (const f of within(G, c, 5)) if (chain.some(o => dist(o, f) < 2.4) && !chain.includes(f)) chain.push(f);
        for (const f of chain) {
          f.shock = 5; f.stun = Math.max(f.stun, .72); fx.petLeopardZap(f.x, y(f), f.z); strike(f, a.mul);
        }
      } else if (i === 3) {
        // 水雷同落，刷新两种印记供紫霄龙王怒追击。
        sfx.boom(); fx.petKunTide(c.x, y(c), c.z, 3.4);
        fx.thunderStrike(c.x, y(c), c.z, 3.4, { palette: "gold" });
        for (const f of within(G, c, 3.4)) {
          f.wet = f.shock = 5; strike(f, a.mul, 4.5, false, 0, c);
        }
      }
      return;
    }
    if (w.special === "duanyue") {
      const slam = i === 1;
      arc("blood", a.range, a.arc * 2);
      if (slam) sfx.boom();
      for (const f of front()) {
        if (!slam) f.brk = Math.max(f.brk || 0, 4);
        const hp = f.hp;
        strike(f, a.mul * (hp < f.mhp * .5 ? 1.22 : 1), slam ? 5 : 3, false, 0, P, { hitStop: slam ? .105 : .075 });
        if (rage > 0) heal(G, Math.max(0, hp - f.hp) * .15);
      }
      if (slam && !G.ui.dlgOpen) {
        const origin = point(P), face = P.face;
        repeat(G, 3, .16, n => {
          const t = live(target) ? target : nearestFoe(8, 1.3);
          const d = t ? Math.min(dist(origin, t), 1.9 + n * 2.1) : 1.9 + n * 2.1;
          const b = point(origin, d, t ? Math.atan2(t.x - origin.x, t.z - origin.z) : face);
          fx.abyssEruption(b.x, y(b), b.z, 1.65);
          for (const f of within(G, b, 1.7)) strike(f, .68 * (f.hp < f.mhp / 2 ? 1.22 : 1), 1, false, 0, b, fire);
        });
      }
    } else if (w.special === "qingming") {
      if (i === 4) ring(P, a.range, 0x68f6b7, .25);
      else arc("wood", a.range, i === 3 ? Math.PI * 2 : Math.PI);
      if (i === 2) arc("sword", 2.2, Math.PI, P.face + .68);
      for (const f of front()) {
        if (i === 2) {
          f.eclipse = 1; f.eclipseT = 5;
          strike(f, a.mul, 0, false, 1);
          strike(f, a.mul, 1, false, 1);
        } else strike(f, a.mul, 1);
      }
      if (i === 4) for (const f of [...G.foes]) if (live(f) && f.eclipse) {
        f.eclipse = f.eclipseT = 0; fxSlaySwordLotusBloom(G, f.x, y(f), f.z, 2);
        for (const o of within(G, f, 2.2)) strike(o, 1.55, 3);
      }
    } else if (w.special === "bihai") {
      const b = point(P, 1.45);
      arc("ice", Math.min(3, a.range));
      if (i === 2) domain(b, 3.4, .6);
      if (i === 3) wave(P, P.face, 8, 0x68ddff, 2);
      for (const f of i === 3 ? strip(G, P, P.face, 8, 2) : front()) {
        f.wet = f.tideT = 5; f.tide = Math.min(3, (f.tide || 0) + 1);
        if (i === 2) moveTo(f, b, .8);
        if (i === 3 && f.tide === 3) {
          f.stun = 1.2; f.tide = f.tideT = 0; fxMageIceSpikes(G, f.x, y(f), f.z, 1, 2);
        }
        strike(f, a.mul, i === 2 ? 0 : 2);
      }
      if (inMoon()) {
        const center = target ? point(target) : b;
        repeat(G, 3, .09, n => {
          const at = point(center, .65, n * 2.1);
          fx.pillar(at.x, y(at), at.z, 0xbaefff, .27);
          for (const o of within(G, at, 1.8)) strike(o, .43, .5, true);
        });
      }
    } else {
      arc("ice", a.range);
      if (i === 2) fx.petTurtleShield(P.x, P.y, P.z, () => P);
      if (i === 3) { ring(P, a.range); fx.petKunTide(P.x, P.y, P.z, a.range); }
      if (i === 4) { shield(P, .12); fx.petKunTide(P.x, P.y, P.z, 4); }
      for (const f of front()) {
        if (!i) f.slowT = 3;
        if (i === 3) moveTo(f, P, .55);
        strike(f, a.mul, [1, 3, 5, 0, 6][i]);
      }
    }
  }

  function cast(slot) {
    const q = slot === "q", origin = point(P), face = P.face;
    const w = key();
    const target = w === "qingming" && q
      ? within(G, P, 10).sort((a,b) => Number(!!(b.d.elite || b.d.boss)) - Number(!!(a.d.elite || a.d.boss)) || dist(P,a) - dist(P,b))[0]
      : nearestFoe(9);
    const c = target ? point(target) : point(P, 3);
    const yaw = target ? Math.atan2(c.x - P.x, c.z - P.z) : face;
    P.face = yaw; P.castT = q ? .34 : .58; P.combat = 4; sfx.cast();
    cue(SPECIAL_WEAPONS[w], slot, c);
    if (w === "xuelian") return lotus.cast(q,c,yaw);
    if (w === "pojun" && q) {
      armor = .35;
      fxSwordRushGhost(G,P.x,P.y,P.z,yaw,3);
      fx.spiralThrust(P.x,P.y,P.z,yaw,{palette:"gold",color:0xffeaa1,length:6.5,rBase:.92});
      moveTo(P,point(origin,6.5,yaw)); P.y = y(P);
      const hits = strip(G,origin,yaw,Math.min(6.5,dist(origin,P)),1.16);
      for (const f of hits) {
        breakWind(f,"冲阵破招",.8); lift(f,.74); strike(f,3.45,5,true,0,origin);
      }
      if (hits.length) { fury = Math.min(.4, hits.length * .05); furyT = 4; }
    } else if (w === "pojun") {
      domain(c,4,5,"gold");
      repeat(G,12,.45,i => {
        const angle = i*.4;
        for (const sign of [-1,1]) {
          const dir = angle+sign*Math.PI/4, b = point(c,-4,dir);
          fx.spiralThrust(b.x,y(c)+.16,b.z,dir,{palette:"gold",color:0xffed9c,length:8,life:.23});
        }
        for (const f of within(G,c,4)) {
          f.shield = 0; fx.pillar(f.x,y(f),f.z,0xffed9c,.2);
          strike(f,.66,.28,true,0,c);
        }
      });
    } else if (w === "shoumen" && q) {
      armor = .45;
      fx.spiralThrust(P.x,P.y,P.z,yaw,{palette:"blood",color:0xff7150,length:5,rBase:.88});
      for (const f of strip(G,origin,yaw,5,1.35)) {
        const fortified = f.shield > 0 || f.d.boss || f.d.elite;
        breakWind(f,"铁血破阵",1.05);
        f.brk = Math.max(f.brk || 0, 4);
        strike(f,fortified ? 6.2 : 3.1,6,true,0,origin);
      }
    } else if (w === "shoumen") {
      const radius = 4.5;
      camp = { ...origin, radius, t:6, inside:new Set(), flag:raiseBanner(origin) };
      domain(origin,radius,6,"blood"); ring(origin,radius,0xffb562);
      defend();
    } else if (w === "fensha" && q) {
      armor = .32;
      repeat(G,2,.135,i => {
        const src = point(P), dir = yaw + (i ? -.46 : .46);
        fxSwordRushGhost(G,src.x,y(src),src.z,dir,2);
        fx.moltenSlash(src.x,y(src),src.z,dir,{length:3.8,life:.36});
        moveTo(P,point(src,3.8,dir)); P.y = y(P);
        arc("blood",2.4,4,dir);
        for (const f of strip(G,src,dir,dist(src,P),1.8)) {
          bleed(f,5); f.slowT = Math.max(f.slowT || 0,3); haste = 3;
          strike(f,2.16,1,true,0,src,fire);
        }
      });
    } else if (w === "fensha") {
      storm = 4.5;
      repeat(G,18,.25,i => {
        arc(i % 2 ? "blood" : "fire",5,2*Math.PI,i);
        fx.burst(P.x,P.y+1.4,P.z,10,{color:[0xff603d,0xffd185],glow:1,speed:7,life:.36,spread:5,grav:-2});
        for (const f of within(G,P,5)) strike(f,.49,.36,true,0,P,fire);
      });
    } else if (w === "duanyue" && q) {
      P.hp = Math.max(1, P.hp * .92); armor = .42;
      moveTo(P, point(P, Math.min(5.5, Math.max(0, dist(P, c) - 1.1)), yaw));
      arc("blood", 3.3); fx.bossLeapSlam(P.x, y(P), P.z, 3.2, "blood");
      const hits = within(G, P, 3.15);
      for (const f of hits) { f.shield = 0; breakWind(f, "噬血破招", .8); strike(f, 3.45, 5.5, true); }
      if (hits.length) heal(G, (P.maxHp - P.hp) * Math.min(.28, .15 + .065 * (hits.length - 1)));
    } else if (w === "duanyue") {
      rage = 6; fx.abyssEruption(P.x, P.y, P.z, 5); ring(P, 5, 0xff6834);
      for (const f of within(G, P, 5)) { breakWind(f); lift(f); strike(f, 4.3, 7, true, 0, origin, fire); }
    } else if (w === "qingming" && q) {
      backstepTo(target); arc("wood", 2.8); arc("sword", 2.8, Math.PI, P.face + .65);
      if (target) { target.eclipse = 1; target.eclipseT = 5; strike(target, 3.25, 2, true, 1); if (target.dead) P.cd1 = 0; }
    } else if (w === "qingming") {
      domain(origin, 5.5, 5, "wood");
      repeat(G, 10, .5, i => {
        const foes = within(G, origin, 5.5);
        for (let n = 0; n < 2; ++n) {
          const f = foes[(n + i) % (foes.length || 1)], dir = n * Math.PI + i * .75;
          const b = point(f || origin, f ? .86 : 2, dir);
          fxSwordRushGhost(G, b.x, y(b), b.z, dir + Math.PI, 3);
          fx.slashArc(b.x, y(b), b.z, dir + Math.PI, { palette: "wood", radius: 1.7 });
          if (f) strike(f, .54, .3, true);
        }
        if (i % 2 && foes.length) heal(G, 0, 4);
      });
    } else if (w === "bihai" && q) {
      const b = point(P, Math.min(4.5, dist(P, c)), yaw);
      domain(b, 3.5, 2.5);
      repeat(G, 11, .25, i => {
        if (i === 10) fx.petKunTide(b.x, y(b), b.z, 3.6);
        else fx.slashArc(b.x, y(b), b.z, i, { palette: "ice", radius: 3.2, arc: 5 });
        for (const f of within(G, b, 3.6)) {
          f.wet = 5;
          if (i === 10) { breakWind(f); lift(f, .8); strike(f, 2, 6, true, 0, b); }
          else { moveTo(f, b, .31); strike(f, .36, 0, true); }
        }
      });
    } else if (w === "bihai") {
      moon = { ...origin, t: 6 }; domain(origin, 5, 6);
      repeat(G, 6, 1, () => { if (dist(P, origin) <= 5) heal(G, 0, 5); }, 1);
    } else if (w === "wuya" && q) {
      swords(G, c, 6, 4, "net"); domain(c, 3.2, 4, "fire");
      repeat(G, 10, .4, i => {
        ring(c, 3.1, i % 2 ? 0xff9944 : 0xd5aaff);
        for (const f of within(G, c, 3.2)) { f.rootT = .48; f.brk = 4; strike(f, .49, 0, true); }
      });
    } else if (w === "wuya") {
      swords(G, c, 36, .64, "merge"); domain(c, 4.5, 1, "gold");
      fx.schedule(.63, () => giant(G, c));
      repeat(G, 2, .3, i => {
        ring(c, i ? 6 : 4.5, 0xffdb67); fxBodySlamImpact(G, c.x, y(c), c.z, 4, 3);
        for (const f of within(G, c, i ? 6 : 4.5)) { breakWind(f); strike(f, i ? 1.6 : 4.5, 6, true, i ? 0 : 1, c); }
      }, .84);
    } else if (w === "longhun" && q) {
      const end = point(P, 7, yaw);
      wave(P, yaw, 7, 0x47cfff); domain(end, 3.4, 1, "thunder");
      const victims = strip(G, origin, yaw, 7.5, 2.2);
      repeat(G, 5, .08, i => {
        const b = point(origin, (i + 1) * 1.4, yaw);
        ring(b, 1.5);
        for (const f of victims) if (live(f) && dist(f, b) <= 3.4) { moveTo(f, b, .87); f.wet = 5; f.stun = .42; }
      });
      repeat(G, 2, .2, i => {
        if (i) fx.thunderStrike(end.x, y(end), end.z, 3.4);
        else fxMageIceSpikes(G, end.x, y(end), end.z, 3.4, 3);
        for (const f of within(G, end, 3.5)) { f.stun = 1.25; f.shock = 5; strike(f, 2.3, 1, true); }
      }, .4);
    } else if (w === "longhun") {
      domain(c, 4.8, 2.5, "thunder"); fxMageThunderCloud(G, c.x, y(c), c.z, 4.6, 3);
      repeat(G, 5, .45, () => {
        const b = within(G, c, 4.8)[0] || c;
        fx.thunderStrike(b.x, y(b), b.z, 3.8, { palette: "gold" });
        for (const f of within(G, b, 3.8)) strike(f, 1.48 * (f.shock > 0 || f.wet > 0 ? 1.35 : 1), .45, true);
      }, .25);
    } else if (q) {
      armor = .6; fx.petTurtleShield(P.x, P.y, P.z, () => P);
      const hit = new Set();
      repeat(G, 6, .06, () => {
        moveTo(P, point(P, .92, yaw)); ring(P, 1.5);
        for (const f of within(G, P, 1.65)) if (!hit.has(f)) {
          hit.add(f); shield(P, .075); lift(f); breakWind(f); strike(f, 3.3, 8, true);
        }
      });
    } else {
      armor = .66; domain(origin, 5, .54);
      fx.schedule(.34, () => {
        fx.petKunTide(origin.x, y(origin), origin.z, 5);
        for (const f of within(G, origin, 5.4)) {
          fx.pillar(f.x, y(f), f.z, 0x50ceff);
          f.brk = 6; breakWind(f); strike(f, 4, 6, true);
          if (live(f)) G.damageFoe(f, P.maxHp * .16, false, 0, 0, 0, { pure: true });
        }
      });
    }
  }
  return {
    cast, attack, armored, immortal, blind: () => storm > 1e-7, crit: () => furyT > 1e-7 ? fury : 0,
    hurtMul: () => immortal() ? .6 : 1,
    speed: () => inMoon() ? 1.32 : haste > 1e-7 ? 1.25 : 1, attackRate: () => rage > 0 ? 1.3 : 1,
    guard(dmg, source) {
      if (wall()) {
        if (live(source)) G.damageFoe(source, dmg, false, 0, 0, 0, { pure: true });
        return true;
      }
      return inMoon() && Math.random() < .35;
    },
    update(dt) {
      stepCityGear(G.hero,P,dt);
      stepFinalGear(G,dt); lotus.update(dt);
      rage -= dt; armor -= dt; furyT -= dt; haste -= dt; storm -= dt;
      if (moon && (moon.t -= dt) <= 0) moon = null;
      if (camp) {
        if ((camp.t -= dt) <= 1e-7) camp = null;
        else defend();
      }
      for (const f of G.foes) {
        if (f.eclipse && !((f.eclipseT -= dt) > 1e-7)) f.eclipseT = f.eclipse = 0;
        if (f.tide && !((f.tideT -= dt) > 1e-7)) f.tideT = f.tide = 0;
        if (f.sandT > 0) {
          f.sandTick -= Math.min(f.sandT,dt);
          while (f.sandTick <= 1e-7 && live(f) && f.sandBleed) {
            f.sandTick += .5;
            strike(f,.07*f.sandBleed,0,false,0,P,fire);
          }
          if ((f.sandT -= dt) <= 1e-7) f.sandT = f.sandTick = f.sandBleed = 0;
        }
      }
    },
    reset() {
      lotus.reset();
      if (camp) camp.flag.life = 1e-6;
      rage = armor = fury = furyT = haste = storm = 0; camp = moon = null;
      for (const f of G.foes) {
        f.eclipseT = f.eclipse = f.tideT = f.tide = 0;
        f.sandT = f.sandBleed = f.sandTick = 0;
      }
    }
  };
}
