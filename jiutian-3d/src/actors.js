// 角色外观与动画：高清场景走 GLB 骨骼，复古像素和头像保留分节体素关节与表情。
// 人形：骨盆 / 腰胸 / 颈头 / 上臂-前臂 / 大腿-小腿 分节关节向骨骼层提供动作；
//       交领右衽、宽袖、长裙下摆随腿摆动；剑客佩剑鞘，脱战收剑、入战拔剑；
//       NPC 各有待机神态（叉腰、拢手、负手、抱臂、按剑、拄杖捋须、持枪），对话时有手势、点头与口型。
// 四足：狼带颈、可张合的下颌、两节腿、三节尾，小跑为对角步态。
import { THREE, VB, vcMat, makeActorMat, glowMat, LAYER_FX, getGfxStyle } from "./gfx.js";
import { getRuyiStageGeo } from "./ruyi-meshes.js";
import { getV080MeshGeo } from "./special-weapon-meshes.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";
import { getSwordBladeGeo } from "./vfx-meshes.js";
import { applyWeaponIdlePose, applyWeaponMovePose, applyWeaponFlyPose, applyWeaponDashPose, driveWeaponAttack } from "./actor-motions.js";
import { attachPixelSprite, updatePixelSprite, createSpriteSilhouetteMat } from "./pixel-sprites.js";
import { attachRig3D, updateRig, rigStats, attachBeastRig, updateBeastRig } from "./rig3d.js";

const _wFloatPos = new THREE.Vector3(), _wFloatEuler = new THREE.Euler(), _wFloatQuat = new THREE.Quaternion(), _wBodyQuat = new THREE.Quaternion(), _wHandQuat = new THREE.Quaternion();

const SKIN = 0xf3cfa8, SKIN2 = 0xdcae88, INK = 0x1c1816, WHITE = 0xfbf7ee, BLUSH = 0xf2a08e, GOLD = 0xcaa23a, SILVER = 0xdfe9f2;

/* ---------- 外观表：加新人物在这里加一行 ----------
 * robe 外袍 / robe2 滚边与衬里 / sash 腰带 / hair 发色 / style 发型 / fem 女性 / skirt long 长袍 | mid 及膝短袍配裤
 * sleeve wide 广袖 | narrow 窄袖 / pose 待机神态 / brow 眉形（负 = 凶、正 = 柔） / weapon 兵器 / sheath 剑鞘颜色（有则脱战收剑）
 */
const LOOKS = {
  hero:   { robe: 0xf2f0ea, robe2: 0x4a7fb5, sash: 0x2f5f8f, hair: 0x23201e, style: "bun", skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xcfe6f2, sheath: 0x2f3a4a, ribbon: 0x4a7fb5, jade: 0x6fc6a0, pose: "relaxed", brow: -0.08 },
  lsn:    { robe: 0xa63a2a, robe2: 0xe9b949, sash: 0x3a2418, hair: 0x2a1a14, style: "updo", fem: 1, skirt: "long", sleeve: "narrow", apron: 0xf2e6cc, inner: 0xf2e6cc, pose: "akimbo", brow: -0.22 },
  swl:    { robe: 0x9fb7c9, robe2: 0xf2ecdc, sash: 0x5a7a92, hair: 0x2b211c, style: "kerchief", fem: 1, skirt: "long", sleeve: "narrow", apron: 0xf5f0e2, pose: "clasp", brow: 0.28 },
  zdc:    { robe: 0x8a2f25, robe2: 0x5e1f19, sash: 0x3b3f45, hair: 0x2a2623, style: "helmet", skirt: "mid", sleeve: "narrow", armor: 0x6f7780, pants: 0x3b3f45, weapon: "spear", big: 1.12, pose: "guard", brow: -0.18, mustache: 0x2a2623 },
  wxz:    { robe: 0x6f6657, robe2: 0x4a4338, sash: 0x2e2a24, hair: 0xb9b3a8, style: "bald", skirt: "long", sleeve: "wide", beard: 0xdcd6ca, browCol: 0xe8e2d6, longBrow: 1, weapon: "staff", blind: 1, pose: "cane", brow: 0.35 },
  zzs:    { robe: 0x2f5a52, robe2: 0xe8e2d0, sash: GOLD, hair: 0x2b2622, style: "scholar", skirt: "long", sleeve: "wide", jade: 0x9fe0c0, mustache: 0x2b2622, pose: "behind", brow: -0.12 },
  ycs:    { robe: 0xf4f6fa, robe2: 0x9fc4e6, sash: 0x6f9fd0, hair: 0x1f1d24, style: "long", fem: 1, skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xbfe9ff, sheath: 0xe6edf5, ribbon: 0x9fc4e6, pose: "cross", brow: -0.05 },
  han:    { robe: 0x4a4f58, robe2: 0x2f3238, sash: 0x8a2f25, hair: 0x26221f, style: "topknot", skirt: "mid", sleeve: "narrow", pants: 0x2f3238, weapon: "sword", blade: 0xb8c0c8, sheath: 0x3a2a20, big: 1.06, pose: "hilt", brow: -0.32, stubble: 1 },
  bandit: { robe: 0x6b4a34, robe2: 0x3a2a20, sash: 0x8a2f25, hair: 0x1c1816, style: "bandana", skirt: "mid", sleeve: "narrow", pants: 0x3a2a20, weapon: "saber", blade: 0xb8b0a0, mask: 0x8a2f25, pose: "ready", brow: -0.5 },
  archer: { robe: 0x4f5a3a, robe2: 0x2e3324, sash: 0x6b4a34, hair: 0x1c1816, style: "hood", skirt: "mid", sleeve: "narrow", pants: 0x2e3324, weapon: "bow", mask: 0x3a3a2a, quiver: 0x6b4a34, pose: "ready", brow: -0.42 },
  boss:   { robe: 0x3a2228, robe2: 0x8a2f25, sash: GOLD, hair: 0x15110f, style: "wild", skirt: "mid", sleeve: "narrow", pants: 0x2a1a1c, weapon: "greatsaber", blade: 0xd0c8b8, big: 1.38, pauldron: 0x5a5148, beard: 0x15110f, fullBeard: 1, scar: 1, pose: "shoulder", brow: -0.6 },
  /* —— 第二章 · 青云山 —— */
  lxc:    { robe: 0xeef3f5, robe2: 0x2f6f7a, sash: 0x2f4f5d, hair: 0x221e1c, style: "topknot", skirt: "mid", sleeve: "narrow", pants: 0x2f4f5d, weapon: "spear", pose: "guard", brow: 0.15 },
  ys:     { robe: 0x343a44, robe2: GOLD, sash: 0x1f2228, hair: 0x4a4642, style: "scholar", skirt: "long", sleeve: "wide", mustache: 0x4a4642, beard: 0x4a4642, big: 1.05, pose: "behind", brow: -0.5 },
  gqh:    { robe: 0xf3f6f8, robe2: 0x2f6f7a, sash: 0x2f6f7a, hair: 0x1a1820, style: "pony", fem: 1, skirt: "long", sleeve: "narrow", weapon: "sword", blade: 0xd8f0ff, sheath: 0x2f4f5d, ribbon: 0x2f6f7a, pose: "hilt", brow: -0.12 },
  ql:     { robe: 0x7a2a3a, robe2: GOLD, sash: GOLD, hair: 0x1c1816, style: "crown", crown: GOLD, skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xe8d8b0, sheath: 0x5a1f2a, jade: 0xc8e8ff, pose: "akimbo", brow: -0.38 },
  gl:     { robe: 0x7a6a4a, robe2: 0x5a4a32, sash: 0x3a2a1a, hair: 0xd8d2c6, style: "topknot", beard: 0xe0dad0, browCol: 0xe8e2d6, skirt: "mid", sleeve: "narrow", pants: 0x5a4a32, weapon: "hoe", pose: "cane", brow: 0.3 },
  qx:     { robe: 0xf7f8fa, robe2: 0x8fb0c8, sash: 0x6f8fa8, hair: 0xe6e6ea, style: "crown", skirt: "long", sleeve: "wide", beard: 0xeeeef0, browCol: 0xf0f0f2, longBrow: 1, weapon: "sword", blade: 0xcfefff, sheath: 0xdfe8f0, ribbon: 0x8fb0c8, big: 1.08, pose: "behind", brow: 0.05 },
  sm:     { robe: 0x24242c, robe2: 0x6a3a9a, sash: 0x14141a, hair: 0x0e0e12, style: "loose", skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xb08aff, eyeCol: 0xc07aff, scales: 0x3a1a5a, big: 1.12, pose: "ready", brow: -0.55 },
  jsh:    { robe: 0xf0ece0, robe2: 0x5f9a6a, sash: 0x3f6a4a, hair: 0x2a1e1a, style: "updo", fem: 1, skirt: "long", sleeve: "narrow", apron: 0xe8e2d0, inner: 0xe8e2d0, pose: "clasp", brow: 0.2 },
  sy:     { robe: 0x8a8478, robe2: 0x6a6458, sash: 0x4a463e, hair: 0xd8d4cc, style: "bald", beard: 0xe0dcd4, browCol: 0xe8e4dc, longBrow: 1, skirt: "mid", sleeve: "narrow", pants: 0x6a6458, weapon: "broom", pose: "cane", brow: 0.25 },
  dm:     { robe: 0xeef3f5, robe2: 0x2f6f7a, sash: 0x2f4f5d, hair: 0x221e1c, style: "bun", ribbon: 0x2f6f7a, skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xcfe6f2, sheath: 0x2f4f5d, pose: "relaxed", brow: 0 },
  df:     { robe: 0xeef3f5, robe2: 0x2f6f7a, sash: 0x2f6f7a, hair: 0x2a1e1a, style: "pony", ribbon: 0x8fb0c8, fem: 1, skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xcfe6f2, sheath: 0x2f4f5d, pose: "clasp", brow: 0.12 },
  puppet: { puppet: 1, skin: 0xb98a5a, skin2: 0x9a6a3e, robe: 0xa87848, robe2: 0x7a4a2c, sash: 0x5a3a20, pants: 0x9a6a3e, skirt: "none", sleeve: "narrow", style: "none", weapon: "club", pose: "ready", brow: 0 },
  ironpuppet: { puppet: 1, skin: 0xa07448, skin2: 0x7a5432, robe: 0x8a5a34, robe2: 0x5a3a20, sash: 0x3a3a40, pants: 0x7a5432, armor: 0x5a5e66, skirt: "none", sleeve: "narrow", style: "none", weapon: "blades", blade: 0xb8c0c8, big: 1.45, pose: "ready", brow: 0 },
  shadow: { ghost: 1, skin: 0x3a2a4a, skin2: 0x2a1a38, robe: 0x2a1a3a, robe2: 0x5a2a8a, sash: 0x1a1024, hair: 0x120a1a, style: "loose", skirt: "long", sleeve: "wide", weapon: "sword", blade: 0x9a6aff, eyeCol: 0xd090ff, pose: "ready", brow: -0.5 }
};
/* 入门后的主角：青云外门服色 */
LOOKS.hero_sect = Object.assign({}, LOOKS.hero, { robe: 0xeef3f5, robe2: 0x2f6f7a, sash: 0x2f4f5d, ribbon: 0x2f6f7a, sheath: 0x2f4f5d, jade: 0x9fe0c0 });
/* 秘境敌人与驭兽人 */
LOOKS.puppetking = Object.assign({}, LOOKS.ironpuppet, { big: 1.85, robe: 0x6a4428, armor: 0x7a6a40, robe2: 0x4a2a18 });
LOOKS.tideboss = Object.assign({}, LOOKS.shadow, { big: 1.7, robe: 0x1a1030, robe2: 0x7a3aaa, eyeCol: 0xff7aff, scales: 0x5a2a8a });
LOOKS.xinmo = Object.assign({}, LOOKS.hero_sect, { ghost: 1, sheath: null, robe: 0x5a5a6a, robe2: 0x8a2f3a, sash: 0x3a2a30, skin: 0x8a7a8a, skin2: 0x6a5a6a, eyeCol: 0xff5a5a, brow: -0.5, pose: "ready" });
LOOKS.ysr = { robe: 0x6a8a4a, robe2: 0xd8c08a, sash: 0x4a3a2a, hair: 0x3a2418, style: "updo", fem: 1, skirt: "mid", sleeve: "narrow", pants: 0x4a3a2a, pose: "akimbo", brow: 0.1 };
/* 开放支线新增人物：王铁山 / 黑石老人 / 王屠户 / 鬼市货郎 / 演武教习武沧 / 传功执事莫守拙 */
LOOKS.wts = { skin: 0xdca87c, skin2: 0xbe8a60, robe: 0x4a3b30, robe2: 0x8a3a28, sash: 0x261e18, apron: 0x2c2420, bareArms: 1, bracer: 0x3a281c, hair: 0x241e1a, style: "topknot", beard: 0x241e1a, fullBeard: 1, skirt: "mid", sleeve: "narrow", pants: 0x2a2420, weapon: "hammer", big: 1.14, pose: "guard", brow: -0.28 };
LOOKS.hsl = { robe: 0x4e524e, robe2: 0xd6ccb4, sash: 0x2e302c, hair: 0xe6e2d8, style: "crown", crown: 0x585e5a, beard: 0xECE8E0, browCol: 0xf2eee6, longBrow: 1, skirt: "long", sleeve: "wide", jade: 0x78d8c0, pose: "behind", brow: 0.2 };
LOOKS.wth = { skin: 0xe2b288, robe: 0x684830, robe2: 0xb89664, sash: 0x8a2f25, armor: 0x5c3e2a, armorKind: "leather", hair: 0x241e1a, style: "bandana", bandanaLow: 1, mask: 0, beard: 0x241e1a, stubble: 1, skirt: "mid", sleeve: "narrow", pants: 0x342820, weapon: "saber", saberKind: "cleaver", blade: 0xd0c8bc, big: 1.15, pose: "shoulder", brow: -0.22 };
LOOKS.hss = { robe: 0x202824, robe2: 0x8a6832, sash: 0x4a361e, hair: 0x181614, style: "hood", hoodCol: 0x1c2420, mask: 0x161a18, pack: 1, skirt: "long", sleeve: "wide", jade: 0xff6a28, pose: "clasp", brow: -0.35 };
LOOKS.wsx = { robe: 0x294856, robe2: 0xe0b34a, sash: 0x8a2f25, armor: 0x365666, armorKind: "iron", hair: 0x1e1a18, style: "topknot", skirt: "mid", sleeve: "narrow", pants: 0x1e2e38, gauntlet: 0xd4a234, gauntletTrim: 0xfff2ba, gauntletKind: "gold", big: 1.1, pose: "martial", brow: -0.28 };
LOOKS.msz = { robe: 0x2e425a, robe2: 0xe2eef8, sash: 0xcaa23a, hair: 0x464a52, style: "crown", crown: 0xcaa23a, mustache: 0x464a52, beard: 0x464a52, skirt: "long", sleeve: "wide", weapon: "whisk", shaft: 0xece6d8, blade: 0xd8f0ff, pose: "caster", brow: 0.08 };
/* 原作早期游历核心角色：天机阁弃徒女卜者·阿萤 / 天工城铁匠学徒·石小锤 */
LOOKS.ay = { robe: 0x2c786c, robe2: 0xf4ecda, sash: 0xd9a441, hair: 0x201a1c, style: "pony", ribbon: 0x52dfa8, fem: 1, skirt: "long", sleeve: "wide", jade: 0x7ef2c8, eyeCol: 0x1e3c38, divinerGear: 1, weapon: "diviner", pose: "diviner", brow: -0.14 };
LOOKS.sxc = { skin: 0xe4b48a, skin2: 0xc6946c, robe: 0x5c4a3c, robe2: 0x9c7852, sash: 0x7a3e26, apron: 0x322a24, hair: 0x221c18, style: "bandana", bandanaLow: 1, mask: 0, skirt: "mid", sleeve: "narrow", pants: 0x2c2826, gauntlet: 0xcab89c, gauntletTrim: 0x8a3a28, gauntletKind: "wraps", smithGear: 1, weapon: "small_hammer", pose: "apprentice", brow: 0.24 };
// 蓬莱人物与海妖统领精修外观（与第三章 256×256 国风像素立绘严格对应）
LOOKS.jwy = { ...LOOKS.han, robe: 0x3e3a38, robe2: 0x6e2628, hair: 0xf2f0ea, beard: 0xebe8e0, style: "loose", sash: 0x9e282e, weapon: null, sheath: null, swordBox: true, pose: "behind", brow: -0.36 };
LOOKS.chzr = { ...LOOKS.qx, robe: 0x357b83, robe2: 0xe6efe2, sash: 0x245860, crown: 0xdff8f0, ribbon: 0xb8ece4, jade: 0x9beddf, craneRobe: 1, weapon: "jade_ruyi", sheath: null, pose: "cane", brow: 0.08 };
LOOKS.dsou = { robe: 0x725436, robe2: 0xb49961, sash: 0x483420, hair: 0xbcb6aa, beard: 0xd8d2c6, browCol: 0xd8d2c6, style: "hat", strawCape: 1, skirt: "long", sleeve: "wide", weapon: "fish_rod", pose: "cane", brow: 0.28 };
LOOKS.jxm = { ...LOOKS.ycs, robe: 0x24364e, robe2: 0x58a4c4, sash: 0x367896, ribbon: 0x58b4d8, sheath: 0x203248, style: "pony", sleeve: "narrow", pose: "cross", brow: -0.22 };
LOOKS.lzw = { robe: 0x787670, robe2: 0x4e4a44, inner: 0xe2c09c, sash: 0x7a3e24, hair: 0x58585c, beard: 0x606064, stubble: 1, style: "wood_bun", skirt: "long", sleeve: "wide", gourd: { body: 0xb83824, body2: 0x8e2416, rim: GOLD, sword: 0x9ef2ff, tier: 2 }, pose: "relaxed", brow: -0.14 };
LOOKS.scout_blood = { ...LOOKS.bandit, robe: 0x421526, mask: 0x321019, weapon: "blades" };
LOOKS.tianji_enf = { ...LOOKS.ql, robe: 0x17436c, sash: GOLD, blade: 0xa1edff };
LOOKS.heisha_hunter = { ...LOOKS.sm, robe: 0x231e37, mask: 0xd6caaa, weapon: "saber" };
LOOKS.siren_gen = { ...LOOKS.boss, skin: 0x629ca8, skin2: 0x487a86, hair: 0x12323e, beard: 0, fullBeard: 0, style: "siren_crown", armor: 0x1b4c60, armorKind: "royal", pauldron: 0x286e82, weapon: "trident", scales: 0x3ee0d8, robe: 0x14384e, robe2: 0xd84654, blade: 0x8cfaff, eyeCol: 0x66f8ff, big: 1.42 };
// 第四章 · 百城风云核心人物外观（与 Google Flow 256×256 国风像素透明立绘 1:1 严格对齐衣饰特征）
LOOKS.syq = { robe: 0xecf4f3, robe2: 0x2f7d7e, inner: 0xffffff, sash: 0x246266, hair: 0x1c2026, style: "crown", crown: 0xe6f8f4, ribbon: 0x62cfc8, jade: 0x76ebd8, craneRobe: 1, skirt: "long", sleeve: "wide", weapon: "array_flag", pose: "array_master", brow: -0.14 };
LOOKS.qgs = { robe: 0x642e58, robe2: 0xebbd4e, inner: 0xf7eed8, sash: 0xd9a438, hair: 0x2c2420, style: "merchant_cap", mustache: 0x2c2420, squintEyes: 1, merchantRings: 1, jade: 0x4ae09a, skirt: "long", sleeve: "wide", big: 1.09, pose: "clasp", brow: 0.32 };
LOOKS.lpp = { skin: 0xdcb490, skin2: 0xbe9470, robe: 0x76342a, robe2: 0xc28658, inner: 0xdccab4, sash: 0x44221c, hair: 0xe6e2d8, browCol: 0xebe6dc, style: "iron_bun", fem: 1, hunch: 1, skirt: "long", sleeve: "narrow", apron: 0x522820, weapon: "copper_cane", pose: "cane", brow: 0.24 };
LOOKS.dyq = { skin: 0xdca880, skin2: 0xbc8862, robe: 0x2c282a, robe2: 0x8e322a, sash: 0x68241e, cape: 0x221e20, hair: 0x1e1a18, style: "topknot", eyepatch: 1, scarLeft: 1, stubble: 1, bloodCoins: 1, skirt: "mid", sleeve: "narrow", pants: 0x1e1b1d, pose: "akimbo", brow: -0.44 };
LOOKS.agu = { skin: 0xb67a4c, skin2: 0x965e36, robe: 0xc8a46e, robe2: 0x9e3628, sash: 0x8e2e22, armor: 0x704c2e, armorKind: "leather", hair: 0x201a16, beard: 0x201a16, stubble: 1, style: "turban", canteen: 1, skirt: "mid", sleeve: "narrow", pants: 0x463424, big: 1.07, pose: "akimbo", brow: 0.16 };
LOOKS.hc  = { robe: 0x364a62, robe2: GOLD, sash: 0x8e202c, hair: 0x7c8088, beard: 0x888c94, browCol: 0x9498a0, style: "crown", crown: GOLD, skirt: "long", sleeve: "wide", weapon: "sword", blade: 0xff4a62, sheath: 0x262e3c, eyeCol: 0xff364c, scales: 0x8e1828, big: 1.12, pose: "behind", brow: -0.56 };
// 第五章 · 血煞魔渊核心人物与双首领外观（与 256×256 国风像素透明立绘 1:1 严格对齐衣饰特征）
LOOKS.zfy = { robe: 0xa61b3e, robe2: 0xebac4e, inner: 0x260d18, sash: 0x24101b, hair: 0x17151c, style: "saintess", fem: 1, skirt: "long", sleeve: "wide", bloodBell: 1, weapon: "saber", special: "xuelian", blade: 0xff4d7e, sheath: 0x3d1029, eyeCol: 0xd81e48, pose: "hilt", brow: -0.18 };
LOOKS.licang = { ...LOOKS.boss, robe: 0x34202c, robe2: 0x9e3228, sash: GOLD, armor: 0x681d27, armorKind: "royal", pauldron: 0x74222c, hair: 0xb8b2aa, beard: 0x9e9890, fullBeard: 1, scar: 1, weapon: "spear", special: "licang", blade: 0xf25e40, eyeCol: 0xff5a42, big: 1.42, pose: "guard", brow: -0.58 };
LOOKS.blood_lord = { ...LOOKS.hc, robe: 0x2c1226, robe2: 0xd9a03b, inner: 0x6e102e, sash: 0x9e1c3f, cape: 0x220c1d, hair: 0xe6e0ea, beard: 0, style: "crown", crown: 0xc81d40, weapon: "saber", special: "xuelian", blade: 0xff5c86, sheath: null, eyeCol: 0xff3055, big: 1.64, pose: "behind", brow: -0.52 };
export function lookOf(kind) { return LOOKS[kind] || LOOKS.hero; }

function joint(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
/** flags：s 投射阴影 / o 参与遮挡剪影 / f 放到特效层（不进法线描边，脸上的小贴片用）。只给大块部件开 s、o，控制手机端的绘制次数 */
function part(vb, mat, parent, x = 0, y = 0, z = 0, flags = "") {
  const m = new THREE.Mesh(vb.geo(), mat); m.castShadow = flags.includes("s"); m.receiveShadow = false;
  if (flags.includes("o")) m.userData.sil = true;
  if (flags.includes("f")) m.layers.set(LAYER_FX);
  const g = joint(parent, x, y, z); g.add(m); return g;
}

/* ---------- 头部：圆润 Q 版大头 + 脸 + 发型（以颈根为原点，脸朝 +z，前脸平面严守 FZ） ---------- */
const HW = 0.38, HD = 0.34, FZ = HD / 2;
// 沿用既有佩饰；新 GLB 有专用部件时让位，不把整颗旧头或发片带到骨架上。
function headAccents(v, L, parts = []) {
  const has = id => parts.includes("P_extra_" + id) || parts.includes("P_head_" + id) || parts.includes("P_hair_" + id);
  if (L.blind && !has("blindfold")) v.box(0, 0.178, FZ + 0.006, HW + 0.03, 0.07, 0.012, 0x3a342c).box(0.09, 0.15, -FZ - 0.02, 0.04, 0.13, 0.02, 0x3a342c);
  if (L.eyepatch && !has("eyepatch")) {
    // 独眼老七专属：左眼黑皮眼罩 + 斜贯前额与后脑的玄黑皮绳
    v.box(-0.086, 0.175, FZ + 0.011, 0.095, 0.082, 0.014, 0x1e1a1c)
      .box(0.01, 0.215, FZ + 0.009, HW + 0.02, 0.022, 0.012, 0x262022, 0, 0, -0.34)
      .box(0, 0.215, -FZ - 0.008, HW + 0.02, 0.022, 0.012, 0x262022, 0, 0, 0.24);
  }
  if (L.smithGear && !has("goggles")) {
    // 石小锤专属：额头斜卡的天工城黄铜水晶护目风镜 + 脸颊炉灰印
    v.box(0, 0.352, 0.005, HW + 0.05, 0.026, HD + 0.058, 0x3b281c)
      .cyl(-0.082, 0.356, FZ + 0.026, 0.052, 0.052, 0.028, GOLD, 8, Math.PI / 2, 0, 0)
      .cyl(0.082, 0.356, FZ + 0.026, 0.052, 0.052, 0.028, GOLD, 8, Math.PI / 2, 0, 0)
      .cyl(-0.082, 0.356, FZ + 0.035, 0.036, 0.036, 0.016, 0x8be4e8, 8, Math.PI / 2, 0, 0)
      .cyl(0.082, 0.356, FZ + 0.035, 0.036, 0.036, 0.016, 0x8be4e8, 8, Math.PI / 2, 0, 0)
      .box(0, 0.356, FZ + 0.028, 0.046, 0.02, 0.02, GOLD)
      .box(-0.125, 0.12, FZ + 0.003, 0.055, 0.026, 0.005, 0x6e5c50, 0, 0, -0.18);
  }
  if (L.style === "merchant_cap" && !has(L.style)) {
    // 钱管事专属：万宝拍卖行黑缎镶金六合员外帽 + 翡翠红宝帽顶珠
    v.cyl(0, 0.365, -0.005, 0.23, 0.24, 0.075, 0x241c22, 10)
      .cyl(0, 0.332, -0.005, 0.246, 0.246, 0.028, GOLD, 10)
      .blob(0, 0.415, -0.005, 0.165, 0x2e222c, 0.52)
      .blob(0, 0.468, -0.005, 0.036, 0xe03c2e, 0.9)
      .box(0, 0.345, FZ + 0.026, 0.052, 0.042, 0.018, 0x4ae09a);
  }
  if (L.style === "turban" && !has(L.style)) {
    // 阿古专属：西域防沙厚缠黄沙头巾 + 暗红编织箍绳与垂尾
    v.cyl(0, 0.382, -0.005, 0.255, 0.235, 0.125, 0xd8b882, 10)
      .cyl(0, 0.435, -0.01, 0.225, 0.248, 0.07, 0xc4a068, 10)
      .box(0, 0.352, FZ + 0.018, 0.28, 0.045, 0.035, 0xe4c896, 0, 0, 0.12)
      .cyl(0, 0.344, 0, 0.252, 0.252, 0.028, 0x9e2c22, 10)
      .box(0.14, 0.26, -FZ - 0.04, 0.055, 0.16, 0.028, 0xd8b882, 0, 0, -0.32)
      .box(0.09, 0.25, -FZ - 0.045, 0.036, 0.15, 0.024, 0x9e2c22, 0, 0, -0.18);
  }
}

function headVB(L) {
  const v = new VB(), H = L.hair, fem = !!L.fem, SK = L.skin || SKIN, SK2 = L.skin2 || SKIN2;
  v.box(0, 0.02, 0, 0.12, 0.07, 0.12, SK2);                          // 颈
  if (L.puppet) {                    // 傀儡：圆润切角木头脑袋，脸上贴一道黄符
    v.box(0, 0.21, 0, HW - 0.03, 0.33, HD - 0.02, SK)
      .box(0, 0.20, 0, HW + 0.01, 0.26, HD - 0.07, SK)
      .box(0, 0.22, FZ + 0.006, 0.13, 0.28, 0.01, 0xe9c95a).box(0, 0.3, FZ + 0.012, 0.08, 0.02, 0.006, 0xb83a2a).box(0, 0.22, FZ + 0.012, 0.022, 0.13, 0.006, 0xb83a2a).box(0, 0.14, FZ + 0.012, 0.08, 0.02, 0.006, 0xb83a2a)
      .box(0, 0.36, 0, HW + 0.01, 0.04, HD + 0.01, L.robe2).box(0, 0.07, 0, HW + 0.01, 0.03, HD + 0.01, L.robe2);
    return v;
  }
  // 元气骑士风圆润切角 Q 版头形：去尖锐 90° 方角，凸显饱满鼓腮与圆润下颌，同时保持前脸平面严格对齐 FZ
  v.box(0, 0.21, -0.004, HW - 0.05, 0.33, HD - 0.016, SK)             // 核心头骨
    .box(0, 0.20, 0.008, HW - 0.06, 0.28, HD - 0.016, SK)             // 正脸平面（严齐 +FZ）
    .box(0, 0.188, -0.006, HW + 0.022, 0.235, HD - 0.075, SK)         // 饱满圆润苹果肌腮帮
    .box(0, 0.345, -0.006, HW - 0.085, 0.07, HD - 0.075, SK)          // 圆润头顶过渡
    .box(0, 0.068, 0.004, HW - 0.105, 0.065, HD - 0.07, SK);          // 柔和下巴收口
  v.box(-HW / 2 - 0.012, 0.17, -0.01, 0.03, 0.085, 0.06, SK2).box(HW / 2 + 0.012, 0.17, -0.01, 0.03, 0.085, 0.06, SK2);   // 圆润小耳
  v.box(0, 0.125, FZ + 0.004, 0.026, 0.02, 0.008, SK2);               // 俏皮小鼻
  // Q 版元气粉腮红（女性更柔粉，年轻角色淡暖桃，老者与凶煞怪除外）
  if (fem) {
    v.box(-0.128, 0.108, FZ + 0.003, 0.066, 0.03, 0.006, BLUSH).box(0.128, 0.108, FZ + 0.003, 0.066, 0.03, 0.006, BLUSH);
  } else if (!L.fullBeard && !L.beard && !L.stubble && !L.scales && !L.blind && !L.mask && !L.eyepatch) {
    v.box(-0.128, 0.108, FZ + 0.002, 0.052, 0.022, 0.005, 0xeea28f).box(0.128, 0.108, FZ + 0.002, 0.052, 0.022, 0.005, 0xeea28f);
  }
  if (L.scales) v.box(-0.15, 0.12, FZ + 0.003, 0.07, 0.1, 0.006, L.scales).box(0.16, 0.25, FZ + 0.003, 0.05, 0.08, 0.006, L.scales).box(-HW / 2 - 0.004, 0.22, 0.04, 0.008, 0.13, 0.1, L.scales);   // 黑鳞侵蚀
  // 眉
  const a = L.brow || 0, bc = L.browCol || H, bw = L.longBrow ? 0.12 : 0.08, by = L.longBrow ? 0.238 : 0.25;
  v.box(-0.088, by, FZ + 0.004, bw, 0.024, 0.008, bc, 0, 0, a).box(0.088, by, FZ + 0.004, bw, 0.024, 0.008, bc, 0, 0, -a);
  if (L.longBrow) v.box(-0.15, by - 0.035, FZ + 0.004, 0.03, 0.06, 0.008, bc).box(0.15, by - 0.035, FZ + 0.004, 0.03, 0.06, 0.008, bc);
  headAccents(v, L);
  if (L.stubble) v.box(0, 0.065, FZ + 0.001, 0.26, 0.075, 0.004, 0xc9a07e).box(-0.17, 0.12, FZ - 0.02, 0.04, 0.1, 0.04, 0xc9a07e).box(0.17, 0.12, FZ - 0.02, 0.04, 0.1, 0.04, 0xc9a07e);
  if (L.mask) v.box(0, 0.09, FZ + 0.008, HW + 0.02, 0.13, 0.014, L.mask).box(0, 0.09, -FZ - 0.005, HW + 0.02, 0.1, 0.012, L.mask);
  if (L.scar) v.box(0.1, 0.2, FZ + 0.007, 0.022, 0.16, 0.006, 0x9a3a30, 0, 0, 0.35);
  if (L.scarLeft) v.box(-0.088, 0.19, FZ + 0.006, 0.022, 0.18, 0.006, 0x9a342c, 0, 0, -0.14);
  if (L.mustache) v.box(-0.05, 0.108, FZ + 0.008, 0.085, 0.022, 0.01, L.mustache, 0, 0, 0.22).box(0.05, 0.108, FZ + 0.008, 0.085, 0.022, 0.01, L.mustache, 0, 0, -0.22);
  if (L.beard && !L.fullBeard) {     // 长须
    const B = L.beard;
    v.box(0, 0.06, FZ + 0.01, 0.22, 0.07, 0.03, B).box(0, -0.03, FZ + 0.0, 0.16, 0.12, 0.04, B).box(0, -0.13, FZ - 0.005, 0.08, 0.1, 0.03, B)
      .box(-0.06, 0.105, FZ + 0.014, 0.1, 0.025, 0.012, B, 0, 0, 0.3).box(0.06, 0.105, FZ + 0.014, 0.1, 0.025, 0.012, B, 0, 0, -0.3)
      .box(-0.17, 0.12, FZ - 0.03, 0.05, 0.14, 0.06, B).box(0.17, 0.12, FZ - 0.03, 0.05, 0.14, 0.06, B);
  }
  if (L.fullBeard) {                 // 络腮胡
    const B = L.beard;
    v.box(0, 0.03, FZ + 0.008, 0.36, 0.08, 0.03, B).box(0, -0.03, FZ - 0.01, 0.26, 0.08, 0.05, B).box(0, 0.108, FZ + 0.01, 0.17, 0.024, 0.012, B)
      .box(-0.185, 0.13, 0.08, 0.04, 0.18, 0.1, B).box(0.185, 0.13, 0.08, 0.04, 0.18, 0.1, B);
  }
  // 发型
  const cap = (c = H) => v.box(0, 0.355, -0.01, HW + 0.02, 0.07, HD + 0.03, c);
  const back = (c = H, bot = 0.08) => v.box(0, (0.39 + bot) / 2, -FZ - 0.012, HW + 0.02, 0.39 - bot, 0.035, c);
  const sides = (c = H) => v.box(-HW / 2 - 0.012, 0.29, -0.04, 0.03, 0.14, 0.28, c).box(HW / 2 + 0.012, 0.29, -0.04, 0.03, 0.14, 0.28, c);
  const fringePart = (c = H, y = 0.312) => v.box(-0.1, y, FZ + 0.012, 0.18, 0.075, 0.025, c, 0, 0, 0.2).box(0.1, y, FZ + 0.012, 0.18, 0.075, 0.025, c, 0, 0, -0.2);
  const fringeFull = (c = H) => v.box(0, 0.33, FZ + 0.012, HW, 0.06, 0.025, c).box(-0.125, 0.287, FZ + 0.013, 0.07, 0.04, 0.02, c).box(0, 0.292, FZ + 0.013, 0.06, 0.03, 0.02, c).box(0.125, 0.287, FZ + 0.013, 0.07, 0.04, 0.02, c);
  const locks = (len, c = H) => v.box(-0.172, 0.3 - len / 2, FZ - 0.015, 0.05, len, 0.04, c).box(0.172, 0.3 - len / 2, FZ - 0.015, 0.05, len, 0.04, c);
  switch (L.style) {
    case "bun":
      cap(); back(); sides(); fringePart(); locks(0.18);
      v.box(0, 0.44, -0.05, 0.15, 0.12, 0.15, H).box(0, 0.395, -0.05, 0.17, 0.03, 0.17, L.ribbon || GOLD).box(0, 0.45, -0.05, 0.27, 0.022, 0.022, GOLD);
      break;
    case "updo":
      cap(); back(H, 0.12); sides(); locks(0.15);
      v.box(0.03, 0.325, FZ + 0.012, 0.34, 0.065, 0.025, H, 0, 0, -0.12).box(-0.13, 0.29, FZ + 0.012, 0.08, 0.05, 0.02, H);
      v.box(0, 0.45, -0.07, 0.26, 0.12, 0.2, H).box(-0.08, 0.51, -0.06, 0.12, 0.1, 0.12, H).box(0.09, 0.5, -0.05, 0.11, 0.09, 0.11, H);
      v.box(0.15, 0.47, -0.02, 0.18, 0.022, 0.022, GOLD, 0, 0.4, 0.3).box(0.22, 0.41, 0.0, 0.02, 0.08, 0.02, GOLD).box(0.22, 0.36, 0.0, 0.035, 0.03, 0.035, 0xd0553a);
      v.box(-0.17, 0.41, 0.05, 0.08, 0.08, 0.08, 0xd0553a).box(-0.17, 0.41, 0.093, 0.03, 0.03, 0.01, 0xf2c84a);
      break;
    case "kerchief": {
      const k = L.sash;
      back(H, 0.1); sides(k); fringePart(H, 0.305); locks(0.16);
      v.box(0, 0.37, -0.01, HW + 0.04, 0.09, HD + 0.05, k).box(0, 0.25, -FZ - 0.025, HW + 0.04, 0.26, 0.04, k)
        .box(0, 0.35, -FZ - 0.06, 0.1, 0.07, 0.05, k).box(-0.04, 0.27, -FZ - 0.065, 0.05, 0.12, 0.02, k, 0, 0, 0.3).box(0.04, 0.27, -FZ - 0.065, 0.05, 0.12, 0.02, k, 0, 0, -0.3);
      break;
    }
    case "helmet": {
      const ir = L.armor || 0x6f7780, dk = 0x4f5660;
      v.box(0, 0.29, FZ + 0.012, 0.3, 0.03, 0.02, H);
      v.box(0, 0.37, 0, HW + 0.04, 0.12, HD + 0.05, ir).box(0, 0.315, 0.005, HW + 0.06, 0.035, HD + 0.07, dk)
        .box(-HW / 2 - 0.022, 0.19, 0.04, 0.035, 0.2, 0.18, ir).box(HW / 2 + 0.022, 0.19, 0.04, 0.035, 0.2, 0.18, ir)
        .box(0, 0.2, -FZ - 0.03, HW + 0.04, 0.22, 0.04, ir).box(0, 0.46, 0, 0.05, 0.08, 0.05, dk)
        .box(0, 0.52, -0.01, 0.09, 0.07, 0.09, 0x8a2f25).box(0, 0.47, -0.05, 0.07, 0.09, 0.05, 0x8a2f25);
      break;
    }
    case "bald":
      back(H, 0.08); v.box(-HW / 2 - 0.012, 0.22, -0.05, 0.03, 0.16, 0.24, H).box(HW / 2 + 0.012, 0.22, -0.05, 0.03, 0.16, 0.24, H);
      v.box(0, 0.385, -0.02, 0.3, 0.012, 0.26, 0xf8dcbc).box(0, 0.42, -0.1, 0.08, 0.06, 0.08, H);
      break;
    case "scholar": {
      const c = 0x24201c;
      back(H, 0.1); sides(); fringePart(H, 0.305); locks(0.14);
      v.box(0, 0.4, -0.01, HW + 0.03, 0.13, HD + 0.03, c).box(0, 0.48, -0.08, 0.22, 0.12, 0.18, c)
        .box(-0.27, 0.42, -0.16, 0.22, 0.03, 0.04, c, 0, 0, 0.12).box(0.27, 0.42, -0.16, 0.22, 0.03, 0.04, c, 0, 0, -0.12);
      break;
    }
    case "long":
      cap(); back(H, 0.06); sides(); fringeFull(); locks(0.3);
      v.box(0, 0.42, -0.1, 0.13, 0.08, 0.13, H).box(0, 0.425, -0.04, 0.22, 0.025, 0.025, SILVER).box(0.165, 0.36, 0.08, 0.05, 0.05, 0.03, SILVER);
      break;
    case "topknot":
      cap(); back(); sides(); fringePart(); locks(0.12);
      v.box(0, 0.315, 0, HW + 0.035, 0.045, HD + 0.035, L.sash).box(0, 0.43, -0.04, 0.12, 0.1, 0.12, H).box(0, 0.43, -0.04, 0.14, 0.025, 0.14, 0x3a2a20)
        .box(0.05, 0.27, -FZ - 0.03, 0.04, 0.14, 0.015, L.sash, 0, 0, -0.25).box(0.1, 0.27, -FZ - 0.03, 0.04, 0.12, 0.015, L.sash, 0, 0, -0.5);
      break;
    case "bandana": {
      const c = L.mask || L.sash || 0x8a2f25;
      back(H, 0.08); sides();
      v.box(-0.11, 0.305, FZ + 0.012, 0.08, 0.05, 0.02, H, 0, 0, 0.3).box(0.0, 0.3, FZ + 0.012, 0.08, 0.04, 0.02, H).box(0.11, 0.305, FZ + 0.012, 0.08, 0.05, 0.02, H, 0, 0, -0.3);
      if (L.bandanaLow) {
        cap(H);
        v.box(0, 0.332, 0.004, HW + 0.042, 0.052, HD + 0.052, c).box(0, 0.42, -0.03, 0.13, 0.08, 0.13, H);
      } else {
        v.box(0, 0.37, -0.01, HW + 0.04, 0.09, HD + 0.05, c).box(0, 0.33, 0.005, HW + 0.045, 0.03, HD + 0.06, 0x5e1f19);
      }
      v.box(0.12, 0.29, -FZ - 0.05, 0.05, 0.17, 0.03, c, 0, 0, -0.45).box(0.05, 0.3, -FZ - 0.05, 0.05, 0.13, 0.03, c, 0, 0, 0.3);
      break;
    }
    case "hood": {
      const c = L.hoodCol || 0x3f4a2e, trim = L.hoodCol ? L.robe2 : c;
      v.box(0, 0.305, FZ + 0.005, 0.34, 0.035, 0.01, H);
      v.box(0, 0.39, -0.02, HW + 0.06, 0.12, HD + 0.07, c).box(0, 0.22, -FZ - 0.045, HW + 0.06, 0.36, 0.05, c)
        .box(-HW / 2 - 0.03, 0.22, -0.01, 0.035, 0.34, HD + 0.04, c).box(HW / 2 + 0.03, 0.22, -0.01, 0.035, 0.34, HD + 0.04, c)
        .box(0, 0.348, FZ + 0.032, HW + 0.065, 0.048, 0.045, trim).box(0, 0.1, -FZ - 0.06, 0.22, 0.16, 0.04, c);
      break;
    }
    case "crown":                     // 束发戴冠，长发披后（世家子、真人）
      cap(); back(H, 0.06); sides(); fringePart(); locks(0.26);
      v.box(0, 0.44, -0.04, 0.14, 0.11, 0.14, H).box(0, 0.47, -0.04, 0.19, 0.1, 0.13, L.crown || SILVER).box(0, 0.5, -0.04, 0.3, 0.025, 0.025, L.crown || SILVER);
      break;
    case "pony":                      // 高马尾
      cap(); back(H, 0.08); sides(); fringeFull(); locks(0.2);
      v.box(0, 0.41, -FZ - 0.03, 0.15, 0.12, 0.1, H).box(0, 0.41, -FZ - 0.01, 0.18, 0.04, 0.12, L.ribbon || 0x8a2f25);
      if (L.divinerGear) {
        // 阿萤专属：天机阁青金抹额铜钱眉心坠 + 高马尾鎏金祥云冠环 + 鬓侧碧玉簪与红绳小铜铃
        v.box(0, 0.278, FZ + 0.014, 0.26, 0.016, 0.012, 0x52dfa8)
          .cyl(0, 0.276, FZ + 0.02, 0.024, 0.024, 0.012, GOLD, 8, Math.PI / 2, 0, 0)
          .box(0, 0.276, FZ + 0.024, 0.014, 0.014, 0.01, 0x7ef2c8, 0, 0, Math.PI / 4)
          .box(0, 0.425, -FZ - 0.01, 0.195, 0.03, 0.13, GOLD)
          .box(-0.185, 0.355, 0.02, 0.09, 0.02, 0.02, 0x7ef2c8, 0, 0.25, 0.32)
          .blob(-0.215, 0.325, 0.03, 0.022, GOLD, 1).box(-0.215, 0.295, 0.03, 0.014, 0.045, 0.014, 0xd83a2e);
      }
      break;
    case "loose":                     // 披发凌乱
      cap(); back(H, -0.02); sides(); locks(0.34);
      v.box(-0.12, 0.3, FZ + 0.012, 0.11, 0.1, 0.025, H, 0, 0, 0.3).box(0.04, 0.3, FZ + 0.012, 0.1, 0.12, 0.025, H, 0, 0, -0.2).box(0.15, 0.29, FZ + 0.012, 0.08, 0.1, 0.025, H, 0, 0, -0.45);
      break;
    case "wild":
      v.box(0, 0.37, -0.01, HW + 0.05, 0.1, HD + 0.05, H); back(H, 0.0); v.box(-HW / 2 - 0.02, 0.25, -0.02, 0.05, 0.26, 0.3, H).box(HW / 2 + 0.02, 0.25, -0.02, 0.05, 0.26, 0.3, H);
      v.box(-0.15, 0.44, 0.0, 0.1, 0.14, 0.12, H, 0, 0, 0.5).box(0.0, 0.47, -0.02, 0.1, 0.15, 0.12, H).box(0.15, 0.44, 0.0, 0.1, 0.14, 0.12, H, 0, 0, -0.5)
        .box(-0.1, 0.42, -0.15, 0.12, 0.13, 0.1, H, -0.5, 0, 0.3).box(0.1, 0.42, -0.15, 0.12, 0.13, 0.1, H, -0.5, 0, -0.3)
        .box(-0.12, 0.31, FZ + 0.015, 0.09, 0.07, 0.025, H, 0, 0, 0.35).box(0.02, 0.31, FZ + 0.015, 0.09, 0.06, 0.025, H, 0, 0, -0.15).box(0.14, 0.31, FZ + 0.015, 0.08, 0.07, 0.025, H, 0, 0, -0.4);
      break;
    case "hat":
      // 直钩钓叟专属：斑驳棕竹编宽檐斗笠 + 银灰鬓发 + 嘴角青草茎
      back(H, 0.08); sides(); locks(0.16);
      v.cyl(0, 0.37, 0, 0.34, 0.44, 0.06, 0x9c7c48, 10)
        .cone(0, 0.47, 0, 0.36, 0.18, 0xb4945a, 10)
        .cyl(0, 0.41, 0, 0.23, 0.25, 0.025, 0x5c4224, 10)
        .box(0.085, 0.078, FZ + 0.038, 0.014, 0.014, 0.095, 0x6fd458, 0.25, 0.45, -0.2);
      break;
    case "wood_bun":
      // 酒剑仙·陆醉翁专属：微乱洒脱灰白束髻 + 斜插枯木发簪
      cap(); back(H, 0.04); sides(); fringePart(); locks(0.24);
      v.box(0, 0.43, -0.05, 0.15, 0.11, 0.15, H)
        .box(-0.13, 0.31, FZ + 0.014, 0.07, 0.09, 0.02, H, 0, 0, 0.28)
        .box(0.01, 0.445, -0.05, 0.31, 0.022, 0.022, 0x8a5a32, 0, 0.18, 0.16);
      break;
    case "siren_crown":
      // 黑潮海妖统领：鲛人赤珊瑚双角战冠 + 两侧碧青鱼鳍耳翼
      cap(); back(H, 0.02); sides();
      v.box(0, 0.38, 0.01, HW + 0.05, 0.08, HD + 0.05, 0x1b4c60)
        .cone(0, 0.47, FZ + 0.01, 0.065, 0.14, GOLD, 4, Math.PI / 4)
        .cone(-0.16, 0.49, 0.02, 0.045, 0.2, 0xe0464e, 5)
        .cone(0.16, 0.49, 0.02, 0.045, 0.2, 0xe0464e, 5)
        .box(-HW / 2 - 0.045, 0.2, -0.02, 0.08, 0.15, 0.02, 0x48f0e0, 0, -0.35, 0.25)
        .box(HW / 2 + 0.045, 0.2, -0.02, 0.08, 0.15, 0.02, 0x48f0e0, 0, 0.35, -0.25);
      break;
    case "merchant_cap":
      back(H, 0.1); sides();
      break;
    case "iron_bun":
      // 炉婆婆专属：满头苍银盘髻 + 横穿发髻的乌铁锻火长簪（簪头微透炉火赤芒）
      cap(); back(H, 0.09); sides(); fringePart(H, 0.305); locks(0.16);
      v.blob(0, 0.415, -0.09, 0.115, H, 0.85)
        .cyl(0, 0.418, -0.09, 0.016, 0.012, 0.34, 0x383c44, 6, 0, 0, Math.PI / 2 - 0.12)
        .blob(-0.175, 0.438, -0.09, 0.028, 0xff6e28, 0.95);
      break;
    case "turban":
      back(H, 0.1);
      break;
    case "saintess":
      // 魔道圣女·祝绯烟专属：乌黑高绾云髻 + 绯红血莲金步摇流苏发簪 + 半掩右眉颊的镂空雕花银面具（留出赤瞳眼窗）
      cap(); back(H, 0.04); sides(); locks(0.24);
      v.box(0.09, 0.318, FZ + 0.012, 0.18, 0.068, 0.024, H, 0, 0, -0.22)
        .blob(0, 0.455, -0.055, 0.125, H, 0.88)
        .cyl(-0.04, 0.455, -0.045, 0.012, 0.010, 0.34, GOLD, 6, 0, 0.14, Math.PI / 2 - 0.14)
        .blob(-0.145, 0.445, 0.025, 0.052, 0xd91e42, 0.82)
        .blob(-0.145, 0.452, 0.042, 0.024, 0xffb85c, 0.9)
        .box(-0.195, 0.365, 0.015, 0.014, 0.12, 0.014, 0xc81e3e)
        .blob(-0.195, 0.298, 0.015, 0.020, GOLD, 1.0)
        // 半掩右眉颊的雕花银面具（避开 (-0.085, 0.172) 右眼赤瞳视窗）
        .box(-0.092, 0.246, FZ + 0.013, 0.20, 0.062, 0.014, 0xdce4ee, 0, 0, -0.08)
        .box(-0.158, 0.176, FZ + 0.011, 0.064, 0.115, 0.016, 0xc4ceda)
        .box(-0.088, 0.122, FZ + 0.012, 0.165, 0.044, 0.014, 0xd6dfe9, 0, 0, 0.14)
        .box(-0.012, 0.188, FZ + 0.013, 0.032, 0.098, 0.014, 0xe8eff6, 0, 0, 0.12)
        .box(-0.095, 0.252, FZ + 0.019, 0.14, 0.014, 0.008, 0x8b96a6, 0, 0, -0.10);
      break;
  }
  return v;
}

/* ---------- 兵器（握把在原点，刃朝本地 +z；平举时 +y 朝上为刀脊、-y 朝下为迎敌刃口） ---------- */
function weaponVB(L) {
  const wv = new VB(), bc = L.blade || 0xc8d0d8;
  // 传世特殊神兵与第四章新神兵：优先加载本机 Blender 5.3 离线精雕的专属闭合流形网格
  if (L.special === "duanyue") { wv.g.push(getV080MeshGeo("duanyueSaber", true)); return wv; }
  if (L.special === "qingming") { wv.g.push(getV080MeshGeo("qingmingSword", true)); return wv; }
  if (L.special === "bihai") { wv.g.push(getV080MeshGeo("bihaiSword", true)); return wv; }
  if (L.special === "longhun") { wv.g.push(getV080MeshGeo("longhunStaff", true)); return wv; }
  if (L.special === "pojun") { wv.g.push(getCh4MeshGeo("pojunSword", true)); return wv; }
  if (L.special === "shoumen") { wv.g.push(getCh4MeshGeo("shoumenSpear", true)); return wv; }
  if (L.special === "fensha") { wv.g.push(getCh4MeshGeo("fenshaScimitar", true)); return wv; }
  if (L.special === "kugu") { wv.g.push(getCh4MeshGeo("kuguHalberd", true)); return wv; }
  if (L.special === "xuelian") { wv.g.push(getCh5MeshGeo("xuelianBlade", true)); return wv; }
  if (L.special === "licang") { wv.g.push(getCh5MeshGeo("licangHalberd", true)); return wv; }
  switch (L.weapon) {
    case "sword": {
      const sk = L.swordKind || "default";
      if (sk === "old") {
        // 旧铁剑：古朴黑铁一字剑格 + 暗钢窄剑身
        wv.box(0, 0, 0.04, 0.044, 0.044, 0.18, 0x423226).box(0, 0, -0.055, 0.058, 0.058, 0.03, 0x5c6068)
          .box(0, 0, 0.15, 0.17, 0.048, 0.042, 0x62666e).box(0, 0, 0.53, 0.06, 0.024, 0.72, bc)
          .box(0, 0, 0.5, 0.02, 0.028, 0.62, 0x8c96a0)._push(new THREE.ConeGeometry(0.032, 0.09, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2), 0, 0, 0.93, bc);
      } else if (sk === "hanyu") {
        // 寒玉剑：银白玉柄 + 冰晶菱形飞翼剑格 + 分段剔透寒玉宽刃
        wv.box(0, 0, 0.04, 0.044, 0.044, 0.19, 0xdce8f2).blob(0, 0, -0.065, 0.042, 0x7fd8ff, 1)
          .box(0, 0, 0.16, 0.12, 0.055, 0.055, 0xe8f4fc).box(-0.09, 0, 0.185, 0.11, 0.036, 0.038, 0x7fd8ff, 0, -0.38, 0).box(0.09, 0, 0.185, 0.11, 0.036, 0.038, 0x7fd8ff, 0, 0.38, 0)
          .blob(0, 0, 0.165, 0.038, 0xffffff, 1)
          .box(0, 0, 0.56, 0.072, 0.024, 0.75, bc).box(0, 0, 0.55, 0.028, 0.032, 0.71, 0xffffff)
          .box(0, 0, 0.96, 0.044, 0.022, 0.08, bc).box(0, 0, 1.01, 0.022, 0.02, 0.05, 0xffffff);
      } else if (sk === "qingming") {
        // 名宝·青冥剑：乌金柄 + 双翼龙吞青金护手 + 子母分锷 + 幽青神锋
        wv.box(0, 0, 0.035, 0.046, 0.046, 0.2, 0x1e2c2e).box(0, 0, -0.07, 0.068, 0.068, 0.036, GOLD).box(0, -0.06, -0.075, 0.02, 0.11, 0.02, 0x26b89c)
          .box(0, 0, 0.155, 0.14, 0.062, 0.058, GOLD)
          .box(-0.11, 0, 0.19, 0.12, 0.042, 0.042, GOLD, 0, -0.46, 0).box(0.11, 0, 0.19, 0.12, 0.042, 0.042, GOLD, 0, 0.46, 0)
          .box(0, 0, 0.25, 0.098, 0.032, 0.11, 0x1e5c58)
          .box(0, 0, 0.61, 0.076, 0.026, 0.78, bc).box(0, 0, 0.6, 0.026, 0.034, 0.74, 0xe8fff8)
          .box(0, 0, 1.02, 0.046, 0.024, 0.08, bc).box(0, 0, 1.07, 0.022, 0.02, 0.05, 0xffffff);
      } else {
        // 青锋剑 & 通用仙剑：燕尾金格 + 血槽亮脊 + 剑首坠饰
        wv.box(0, 0, 0.045, 0.045, 0.045, 0.18, 0x362820).box(0, 0, -0.055, 0.062, 0.062, 0.032, GOLD)
          .box(0, 0, 0.155, 0.13, 0.055, 0.05, GOLD).box(-0.085, 0, 0.175, 0.09, 0.04, 0.038, GOLD, 0, -0.32, 0).box(0.085, 0, 0.175, 0.09, 0.04, 0.038, GOLD, 0, 0.32, 0)
          .box(0, 0, 0.56, 0.068, 0.025, 0.75, bc).box(0, 0, 0.55, 0.022, 0.032, 0.7, 0xffffff)
          .box(0, 0, 0.96, 0.04, 0.024, 0.07, bc).box(0, 0, 1.0, 0.02, 0.02, 0.04, 0xffffff);
      }
      break;
    }
    case "saber": {
      if (L.saberKind === "cleaver") {
        // 百炼砍山刀 / 猎户阔刀：前阔后窄厚背砍刀（+y 厚乌铁刀背，-y 雪亮弧肚阔刃，刀头挂环配红穗）
        wv.box(0, 0, 0.04, 0.052, 0.054, 0.21, 0x4a3222).cyl(0, 0, -0.08, 0.042, 0.042, 0.022, 0x5a5e66, 8, 0, 0, Math.PI / 2)
          .box(0, 0, 0.16, 0.13, 0.12, 0.046, 0x52565e)
          .box(0, -0.008, 0.42, 0.046, 0.125, 0.48, bc).box(0, -0.022, 0.72, 0.046, 0.165, 0.24, bc, 0.08)
          .box(0, -0.055, 0.84, 0.044, 0.11, 0.1, bc, 0.35)
          .box(0, 0.05, 0.52, 0.054, 0.03, 0.68, 0x484c54)
          .box(0, -0.075, 0.54, 0.032, 0.024, 0.62, 0xffffff)
          .box(0, 0.02, 0.77, 0.056, 0.036, 0.036, 0x2a2622); // 刀头挂肉圆孔暗扣
      } else {
        // 赤铜战刀 & 通用雁翎弯刀：兽吞铜镡 + 三段微曲上挑刀身 + 赤金血槽与刀环红穗
        wv.box(0, 0, 0.04, 0.05, 0.052, 0.21, 0x3a241c).cyl(0, 0, -0.085, 0.044, 0.044, 0.022, GOLD, 8, 0, 0, Math.PI / 2)
          .box(0, -0.06, -0.1, 0.022, 0.11, 0.022, 0xc8382a)
          .box(0, 0, 0.165, 0.15, 0.13, 0.052, GOLD)
          .box(0, -0.005, 0.37, 0.046, 0.115, 0.38, bc).box(0, -0.022, 0.64, 0.045, 0.125, 0.26, bc, 0.08).box(0, -0.048, 0.83, 0.042, 0.1, 0.16, bc, 0.18)
          .box(0, 0.048, 0.48, 0.052, 0.028, 0.58, 0x5c3428)
          .box(0, -0.065, 0.52, 0.03, 0.022, 0.62, 0xfff2dc);
      }
      break;
    }
    case "greatsaber":
      // 厉坤·断岳巨刀：双手长柄金环红绸 + 虎翼鎏金护手 + 阔刃重锋（-y）+ 三枚破甲狼牙背棘（+y）
      wv.box(0, 0, 0.0, 0.066, 0.068, 0.34, 0x36221c).cyl(0, 0, -0.19, 0.058, 0.058, 0.028, GOLD, 8, 0, 0, Math.PI / 2)
        .box(0, -0.09, -0.21, 0.028, 0.16, 0.028, 0xb82e24)
        .box(0, 0, 0.19, 0.22, 0.19, 0.072, GOLD).box(0, 0, 0.25, 0.11, 0.15, 0.09, 0x8a2f25)
        .box(0, -0.015, 0.68, 0.064, 0.22, 0.88, bc).box(0, -0.045, 1.19, 0.06, 0.21, 0.24, bc, 0.14).box(0, -0.08, 1.34, 0.052, 0.13, 0.14, bc, 0.32)
        .box(0, 0.09, 0.68, 0.074, 0.046, 0.86, 0x42383a)
        .box(0, -0.12, 0.74, 0.042, 0.03, 0.96, 0xffffff)
        .box(0, 0.14, 0.48, 0.058, 0.075, 0.09, 0x8a2f25, -0.45).box(0, 0.14, 0.72, 0.058, 0.08, 0.09, 0x8a2f25, -0.45).box(0, 0.14, 0.96, 0.058, 0.085, 0.09, 0x8a2f25, -0.45);
      break;
    case "hammer":
      // 王铁山专属精钢锻造重锤（常驻右手）
      wv.cyl(0, 0, 0.16, 0.032, 0.036, 0.68, 0x6e4628, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.02, 0.039, 0.039, 0.18, 0x36241a, 8, Math.PI / 2, 0, 0)
        .box(0, 0, 0.48, 0.16, 0.28, 0.17, 0x565c66).box(0, 0, 0.48, 0.175, 0.09, 0.185, GOLD)
        .box(0, 0.145, 0.48, 0.14, 0.03, 0.15, 0x8c96a4).box(0, -0.145, 0.48, 0.14, 0.03, 0.15, 0x8c96a4);
      break;
    case "small_hammer":
      // 石小锤专属天工城学徒百宝小锤：枣木缠麻防滑短柄 + 黄铜护颈箍 + 方平锻铁头与楔形敲阵尖背 + 青金器阵纹
      wv.cyl(0, 0, 0.11, 0.023, 0.027, 0.46, 0x7a4e2e, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.01, 0.029, 0.029, 0.14, 0xcab89c, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, -0.12, 0.032, 0.026, 0.03, GOLD, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.24, 0.031, 0.031, 0.04, GOLD, 8, Math.PI / 2, 0, 0)
        .box(0, -0.015, 0.31, 0.108, 0.16, 0.108, 0x4a525e)
        .box(0, -0.098, 0.31, 0.118, 0.028, 0.118, 0x9aa6b4)
        .cone(0, 0.098, 0.31, 0.056, 0.085, 0x5c6674, 4, Math.PI / 4)
        .box(0, -0.005, 0.31, 0.116, 0.042, 0.116, GOLD)
        .box(0, -0.005, 0.31, 0.122, 0.016, 0.048, 0x7ef2d8);
      break;
    case "diviner":
      // 阿萤专属天机紫竹八卦签筒：分节紫漆老竹筒 + 上下雕金箍 + 正面八卦金爻牌 + 错落五签（含跳出的赤金上上孤签）
      wv.cyl(0, 0.02, 0.08, 0.064, 0.057, 0.24, 0x7e2822, 10, Math.PI / 2 - 0.35, 0, 0)
        .cyl(0, 0.02, 0.08, 0.067, 0.067, 0.022, 0x521814, 10, Math.PI / 2 - 0.35, 0, 0)
        .cyl(0, 0.058, 0.18, 0.069, 0.069, 0.028, GOLD, 10, Math.PI / 2 - 0.35, 0, 0)
        .cyl(0, 0.062, 0.19, 0.054, 0.054, 0.012, 0x1e1614, 10, Math.PI / 2 - 0.35, 0, 0)
        .cyl(0, -0.018, -0.02, 0.062, 0.062, 0.026, GOLD, 10, Math.PI / 2 - 0.35, 0, 0)
        .box(0, 0.074, 0.092, 0.048, 0.014, 0.062, GOLD, -0.35, 0, 0)
        .box(0, 0.08, 0.094, 0.024, 0.012, 0.024, 0x52dfa8, -0.35, 0, Math.PI / 4)
        .box(-0.024, 0.088, 0.235, 0.013, 0.01, 0.13, 0xe8d4a2, -0.30, -0.14, 0)
        .box(0.024, 0.092, 0.242, 0.013, 0.01, 0.14, 0xf2e2b8, -0.40, 0.15, 0)
        .box(-0.01, 0.098, 0.248, 0.013, 0.01, 0.145, 0xdfc896, -0.36, -0.05, 0)
        .box(0.012, 0.082, 0.23, 0.013, 0.01, 0.125, 0xeedbb0, -0.28, 0.08, 0)
        // 跃出半截的「赤金上上孤签」
        .box(0.0, 0.118, 0.285, 0.016, 0.012, 0.19, GOLD, -0.35, 0, 0)
        .box(0.0, 0.146, 0.36, 0.018, 0.014, 0.045, 0xe03c28, -0.35, 0, 0);
      break;
    case "ruyi": {
      // 成长型本命神兵 · 如意金箍棒：直接加载本机 Blender 5.3 精雕并经 geometry_qa 检验的四阶顶点色流形网格
      wv.g.push(getRuyiStageGeo(L.rodStage || 1));
      break;
    }
    case "trident":
      // 黑潮海妖统领专属：Blender 5.3 精雕深渊珊瑚三叉戟
      wv.g.push(getV080MeshGeo("coralTrident", true));
      break;
    case "fish_rod":
      // 蓬莱孤礁·直钩钓叟专属：老枯竹钓竿 + 银丝垂线 + 笔直铁钩（直钩钓有缘）
      wv.cyl(0, 0, 0.26, 0.016, 0.026, 1.56, 0x8e6c3a, 7, Math.PI / 2, 0, 0)
        .cyl(0, 0, -0.18, 0.028, 0.028, 0.03, 0x563e20, 7, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.42, 0.022, 0.022, 0.026, 0x563e20, 7, Math.PI / 2, 0, 0)
        .box(0, -0.22, 1.03, 0.008, 0.44, 0.008, 0xdce6f0)
        .cyl(0, -0.48, 1.03, 0.012, 0.004, 0.11, 0x9aa6b4, 6);
      break;
    case "jade_ruyi":
      // 蓬莱岛主·沧海真人专属：沧溟白玉祥云如意
      wv.cyl(0, 0, 0.08, 0.022, 0.02, 0.46, 0xcff6ec, 8, Math.PI / 2 - 0.12, 0, 0)
        .cyl(0, -0.02, -0.15, 0.028, 0.022, 0.04, GOLD, 8, Math.PI / 2, 0, 0)
        .box(0, -0.07, -0.18, 0.018, 0.1, 0.018, 0x357b83)
        .blob(0, 0.045, 0.34, 0.072, 0xdffcf4, 0.62, 1)
        .blob(-0.045, 0.038, 0.31, 0.044, 0x9beddf, 0.6, 1)
        .blob(0.045, 0.038, 0.31, 0.044, 0x9beddf, 0.6, 1);
      break;
    case "array_flag":
      // 沈砚秋专属：天机青铜八卦阵旗（aimW(-PI/2) 竖持时 +z 朝上为旗冠与燕尾青旗，-z 朝下为铜鐏）
      wv.cyl(0, 0, 0.16, 0.018, 0.021, 1.38, 0x5c4228, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, -0.52, 0.024, 0.016, 0.07, GOLD, 6, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.78, 0.032, 0.026, 0.06, GOLD, 8, Math.PI / 2, 0, 0)
        .blob(0, 0, 0.86, 0.042, 0x7ef2e0, 1.1)
        .box(0, -0.13, 0.75, 0.024, 0.28, 0.028, GOLD)
        .box(0, -0.14, 0.56, 0.022, 0.24, 0.36, 0x1e7874)
        .box(0, -0.14, 0.73, 0.028, 0.25, 0.032, GOLD)
        .box(0, -0.14, 0.58, 0.028, 0.10, 0.10, GOLD, Math.PI / 4, 0, 0)
        .box(0, -0.14, 0.58, 0.032, 0.056, 0.056, 0x8cf8e8, Math.PI / 4, 0, 0)
        .box(0, -0.20, 0.33, 0.020, 0.09, 0.14, 0x1e7874, -0.16, 0, 0)
        .box(0, -0.08, 0.33, 0.020, 0.09, 0.14, 0x1e7874, 0.16, 0, 0);
      break;
    case "copper_cane":
      // 炉婆婆专属：太阳精金赤铜龙头火拐（aimW(-PI/2) 拄地时 -z 为铁拐底箍，+z 为赤铜炉火龙头）
      wv.cyl(0, 0, 0.06, 0.025, 0.021, 1.24, 0x9c4224, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, -0.54, 0.032, 0.026, 0.08, GOLD, 7, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.24, 0.030, 0.030, 0.028, GOLD, 7, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.48, 0.032, 0.032, 0.030, GOLD, 7, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.66, 0.052, 0.042, 0.10, GOLD, 8, Math.PI / 2, 0, 0)
        .box(0, -0.065, 0.70, 0.058, 0.16, 0.068, 0xb6562e, 0.25, 0, 0)
        .blob(0, -0.02, 0.77, 0.064, 0xff6e24, 1.15)
        .blob(0, -0.02, 0.80, 0.036, 0xfff0a8, 1.2);
      break;
    case "spear": wv.box(0, 0, 0.3, 0.05, 0.05, 1.8, 0x6a4428).box(0, 0, 1.28, 0.09, 0.03, 0.26, 0xc8d0d8).box(0, 0, 1.12, 0.14, 0.06, 0.05, 0x8a2f25).box(0, -0.06, 1.1, 0.06, 0.1, 0.04, 0x8a2f25); break;
    case "staff": wv.box(0, 0, 0.12, 0.05, 0.05, 1.42, 0x6a4a2c).box(0, 0, 0.8, 0.07, 0.07, 0.06, 0x4a3420).box(0, -0.05, 0.76, 0.03, 0.08, 0.03, 0xcaa23a); break;
    case "broom": wv.box(0, 0, 0.34, 0.04, 0.04, 1.32, 0x8a6a40).box(0, 0, -0.38, 0.22, 0.06, 0.24, 0xb8a060).box(0, 0, -0.52, 0.3, 0.05, 0.12, 0xa89050); break;
    case "hoe": wv.box(0, 0, 0.15, 0.045, 0.045, 1.35, 0x7a5a38).box(0, -0.1, 0.8, 0.05, 0.22, 0.16, 0x8a8e96); break;
    case "club": wv.box(0, 0, 0.25, 0.09, 0.09, 0.5, 0x8a5a34).box(0, 0, 0.52, 0.15, 0.15, 0.15, 0x6a4428).box(0, 0, 0.42, 0.11, 0.03, 0.11, 0x3a3a40); break;
    case "blades": wv.box(0, 0, 0.05, 0.08, 0.08, 0.2, 0x3a3a40).box(0, 0, 0.18, 0.24, 0.1, 0.08, 0x5a5e66).box(0, 0.04, 0.6, 0.06, 0.2, 0.8, bc).box(0, 0.09, 1.0, 0.06, 0.12, 0.1, bc); break;
    case "bow": wv.box(0, 0, 0.1, 0.05, 0.05, 0.16, 0x3a2a20).box(0, 0.24, 0.06, 0.04, 0.34, 0.05, 0x6a4428, 0.35).box(0, -0.24, 0.06, 0.04, 0.34, 0.05, 0x6a4428, -0.35).box(0, 0, -0.02, 0.012, 0.86, 0.012, 0xe8e2d0); break;
    case "mage_staff": {
      // 灵杖握点校准：将右手原点 (0,0,0) 置于杖身黄金分割中上段（约 60% 处），下端尾箍 -0.78，上端晶核 +0.74，杜绝握底端像倒拿棒槌
      const sh = L.shaft || 0x6a4428;
      if (L.staffKind === "thunder") {
        // 紫霄雷灵杖：乌金八棱杖身 + 鎏金雷云莲座 + 双月牙雷叉戟环抱紫电雷晶核（零重叠闪烁）
        wv.cyl(0, 0, -0.14, 0.028, 0.026, 1.38, sh, 8, Math.PI / 2, 0, 0)
          .cyl(0, 0, -0.83, 0.038, 0.02, 0.1, GOLD, 6, Math.PI / 2, 0, 0)
          .cyl(0, 0, 0.57, 0.065, 0.04, 0.09, GOLD, 8, Math.PI / 2, 0, 0)
          .box(-0.095, 0, 0.68, 0.038, 0.042, 0.18, GOLD, 0, -0.36, 0).box(-0.105, 0, 0.82, 0.032, 0.038, 0.15, GOLD, 0, 0.38, 0)
          .box(0.095, 0, 0.68, 0.038, 0.042, 0.18, GOLD, 0, 0.36, 0).box(0.105, 0, 0.82, 0.032, 0.038, 0.15, GOLD, 0, -0.38, 0)
          .blob(0, 0, 0.74, 0.088, bc, 1.25)._push(new THREE.ConeGeometry(0.038, 0.12, 4).rotateX(Math.PI / 2), 0, 0, 0.88, 0xffffff);
      } else {
        // 桃木灵杖：三段古拙虬枝曲木 + 盘藤弯钩 + 悬空青灵翠晶核 + 金铃与绿叶
        wv.cyl(0, 0, -0.34, 0.027, 0.03, 0.92, sh, 7, Math.PI / 2, 0, 0)
          .cyl(0, 0.018, 0.32, 0.025, 0.028, 0.44, sh, 7, Math.PI / 2 - 0.08, 0, 0)
          .box(0, 0.075, 0.62, 0.046, 0.046, 0.22, sh, -0.35, 0, 0)
          .box(0, 0.11, 0.78, 0.042, 0.042, 0.18, sh, 0.32, 0, 0)
          .box(0, 0.02, 0.87, 0.038, 0.038, 0.14, sh, 1.05, 0, 0)
          .cyl(0, 0.03, 0.53, 0.038, 0.038, 0.045, GOLD, 8, Math.PI / 2, 0, 0)
          .blob(0, -0.015, 0.72, 0.082, bc, 1.15)
          .blob(0.055, 0.11, 0.71, 0.036, 0x6fd468, 0.55)
          .blob(0, -0.09, 0.58, 0.03, GOLD, 1);
      }
      break;
    }
    case "whisk": {
      // 太清拂尘：竹节雕花白玉柄 + 碧玉尾坠 + 鎏金莲瓣云头（柔顺万千银丝尘束在 makeHumanoid 中以多段铰接动态挂载）
      const sh = L.shaft || 0xece6d8;
      wv.cyl(0, 0, 0.04, 0.026, 0.024, 0.38, sh, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, -0.16, 0.034, 0.022, 0.05, GOLD, 8, Math.PI / 2, 0, 0).blob(0, 0, -0.2, 0.028, 0x6fe0b8, 1)
        .cyl(0, 0, 0.12, 0.03, 0.03, 0.02, GOLD, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.25, 0.048, 0.03, 0.075, GOLD, 8, Math.PI / 2, 0, 0)
        .cyl(0, 0, 0.292, 0.054, 0.044, 0.026, 0xfff4d0, 8, Math.PI / 2, 0, 0);
      break;
    }
  }
  return wv;
}

/* ---------- 法器 3D 子模型（挂在角色 body/chest 上随时间浮动旋转） ---------- */
function buildRelic(kind, mat, body, chest, d) {
  if (!kind) return null;
  const g = new THREE.Group();
  if (kind === "banner") {
    // 名宝·聚灵幡：外移右肩后外侧斜立，避开大头右后发鬓，如意横梁与燕尾符幡清晰探出
    chest.add(g); g.position.set(0.23, 0.32, -d / 2 - 0.11); g.rotation.set(-0.16, 0, -0.24);
    part(new VB()
      .cyl(0, 0.26, 0, 0.022, 0.024, 0.96, 0x5c3a22, 8)
      .cyl(0, 0.48, 0, 0.032, 0.032, 0.04, GOLD, 8)
      .blob(0, 0.78, 0, 0.048, GOLD, 1.2)
      .box(0.08, 0.71, 0, 0.28, 0.038, 0.038, GOLD)
      .blob(0.22, 0.71, 0, 0.032, 0x7ef2d0, 1), mat, g);
    const cloth = joint(g, 0.1, 0.69, 0); // 旋转轴严格锚定在横梁挂点，摆动零脱杆
    part(new VB()
      .box(0, -0.18, 0, 0.19, 0.34, 0.022, 0x236e6c)
      .box(-0.052, -0.41, 0, 0.082, 0.14, 0.02, 0x236e6c, 0, 0, 0.14)
      .box(0.052, -0.41, 0, 0.082, 0.14, 0.02, 0x236e6c, 0, 0, -0.14)
      .box(0, -0.02, 0, 0.21, 0.036, 0.028, GOLD)
      .box(0, -0.17, 0.013, 0.075, 0.24, 0.008, GOLD)
      .box(0, -0.17, -0.013, 0.075, 0.24, 0.008, GOLD)
      .box(-0.12, -0.19, 0.005, 0.024, 0.36, 0.012, GOLD, 0, 0, 0.08)
      .box(0.12, -0.19, 0.005, 0.024, 0.36, 0.012, GOLD, 0, 0, -0.08), mat, cloth);
    return { kind, g, cloth };
  }
  body.add(g);
  if (kind === "orb") {
    // 赤炎灵珠：赤火晶核 + 双正交倾斜高速自转鎏金火纹星环
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 1), glowMat(0xff6220, 0.94)); core.layers.set(LAYER_FX);
    const inr = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), glowMat(0xfff4b8, 0.98)); inr.layers.set(LAYER_FX);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.014, 6, 18), glowMat(0xffc858, 0.85)); ringA.rotation.x = 0.85; ringA.layers.set(LAYER_FX);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.011, 6, 18), glowMat(0xff7a30, 0.72)); ringB.rotation.set(-0.75, 0.5, 0); ringB.layers.set(LAYER_FX);
    g.add(core, inr, ringA, ringB); g.position.set(-0.46, 1.08, 0.12);
    return { kind, g, core, ringA, ringB };
  }
  if (kind === "disc") {
    // 名宝·柳氏阵盘：外层八角天机罗盘（带八卦金爻刻度）+ 反向自转内层太极青玉指针盘
    const outer = new VB()
      .cyl(0, 0, 0, 0.21, 0.22, 0.028, 0x3b544a, 8)
      ._push(new THREE.TorusGeometry(0.195, 0.018, 6, 16).rotateX(Math.PI / 2), 0, 0.014, 0, GOLD);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      outer.box(Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15, 0.042, 0.012, 0.018, GOLD, 0, -a, 0);
    }
    const plate = part(outer, mat, g);
    const inner = part(new VB()
      .cyl(0, 0.022, 0, 0.095, 0.095, 0.018, 0x7fe6c4, 10)
      .box(0, 0.034, 0, 0.15, 0.012, 0.022, GOLD).blob(0, 0.038, 0, 0.026, WHITE, 0.8), mat, g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.21, 0.26, 20), glowMat(0x88f0c8, 0.76)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.018; ring.layers.set(LAYER_FX); g.add(ring);
    g.position.set(-0.45, 0.9, 0.04); g.rotation.set(0.32, 0, 0.36);
    return { kind, g, plate, inner, ring };
  }
  if (kind === "seal") {
    // 名宝·执法玄令：剑首瑞兽鎏金令冠 + 玄黑五边令牌 + 双面紫电雷篆与垂坠令穗
    const sv = new VB()
      .box(0, 0.02, 0, 0.13, 0.23, 0.034, 0x222030)
      .cone(0, 0.175, 0, 0.095, 0.09, GOLD, 4, Math.PI / 4)
      .box(0, 0.02, 0, 0.152, 0.24, 0.02, GOLD)
      .box(0, 0.02, 0, 0.112, 0.21, 0.038, 0x242034)
      .box(0, 0.03, 0, 0.034, 0.14, 0.046, 0xc99bff)
      .box(0, 0.06, 0, 0.082, 0.024, 0.046, 0xc99bff)
      .box(0, -0.02, 0, 0.066, 0.022, 0.046, 0xc99bff)
      .cyl(0, -0.115, 0, 0.024, 0.024, 0.03, GOLD, 6)
      .box(-0.016, -0.17, 0, 0.018, 0.09, 0.018, 0x9b5cff).box(0.016, -0.17, 0, 0.018, 0.09, 0.018, GOLD);
    part(sv, mat, g);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.195, 16), glowMat(0xb892ff, 0.76)); halo.layers.set(LAYER_FX); g.add(halo);
    g.position.set(0.44, 1.16, -0.06);
    return { kind, g, halo };
  }
  if (kind === "mirror") {
    // 名宝·护心古镜：八出菱花鎏金镜缘 + 澄澈青玉镜面 + 镜背金钮八卦环 + 镇魔金轮
    const mv = new VB()
      ._push(new THREE.TorusGeometry(0.205, 0.028, 6, 16).rotateX(Math.PI / 2), 0, 0, 0, GOLD)
      .cyl(0, 0, 0, 0.185, 0.185, 0.034, 0x82ece0, 14)
      .cyl(0, -0.02, 0, 0.13, 0.13, 0.018, 0x3a5450, 10)
      ._push(new THREE.TorusGeometry(0.11, 0.014, 5, 12).rotateX(Math.PI / 2), 0, -0.024, 0, GOLD)
      .blob(0, -0.034, 0, 0.038, GOLD, 0.8);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      mv.cyl(Math.cos(a) * 0.215, 0, Math.sin(a) * 0.215, 0.048, 0.048, 0.028, GOLD, 6);
    }
    const disc = part(mv, mat, g);
    disc.rotation.x = Math.PI / 2;
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.33, 24), glowMat(0xffe48a, 0.78)); halo.layers.set(LAYER_FX); g.add(halo);
    g.position.set(0, 1.3, -0.38);
    return { kind, g, halo };
  }
  if (kind === "jade") {
    // 温灵玉佩：镂空翠玉古璧圆环 + 金云顶扣 + 中心悬浮灵珠 + 双缕朱红流苏玉穗
    const jv = new VB()
      ._push(new THREE.TorusGeometry(0.088, 0.026, 6, 14), 0, 0.02, 0, 0x56d8a2)
      .box(0, 0.118, 0, 0.072, 0.032, 0.032, GOLD)
      .cyl(0, -0.08, 0, 0.024, 0.024, 0.026, GOLD, 6)
      .box(-0.018, -0.145, 0, 0.02, 0.11, 0.018, 0xd04838, 0, 0, 0.08)
      .box(0.018, -0.145, 0, 0.02, 0.11, 0.018, 0xd04838, 0, 0, -0.08);
    part(jv, mat, g);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), glowMat(0xb8ffe0, 0.95)); orb.position.y = 0.02; orb.layers.set(LAYER_FX);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.115, 0.148, 16), glowMat(0x7ef2c0, 0.65)); halo.layers.set(LAYER_FX);
    g.add(orb, halo); g.position.set(-0.36, 0.84, 0.16);
    return { kind, g, halo };
  }
  if (kind === "qingyun_seal") {
    // 五阶名宝·青云护山印：Blender 5.3 精雕鎏金方印底座 + 青云七十二峰三叠青玉主峰 + 云海金霞双光环
    const sv = new VB(); sv.g.push(getCh5MeshGeo("qingyunSeal", true));
    const sealMesh = part(sv, mat, g);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.235, 20), glowMat(0x7ef5d8, 0.78));
    halo.rotation.x = Math.PI / 2; halo.position.y = -0.02; halo.layers.set(LAYER_FX);
    const ringGold = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.011, 6, 20), glowMat(0xffe27a, 0.85));
    ringGold.rotation.x = 1.18; ringGold.layers.set(LAYER_FX);
    g.add(halo, ringGold);
    g.position.set(0.48, 1.24, -0.08);
    return { kind, g, sealMesh, halo, ringGold };
  }
  if (kind === "ziwei_seal") {
    // 宿命秘宝·紫微龙渊印：玄黑鎏金帝王方印 + 印顶盘踞金龙印钮 + 四面紫微星篆 + 紫金星轨双光环
    const zv = new VB()
      .box(0, -0.02, 0, 0.175, 0.095, 0.175, 0x201836)
      .box(0, 0.036, 0, 0.188, 0.022, 0.188, GOLD)
      .box(0, -0.072, 0, 0.188, 0.02, 0.188, GOLD)
      // 印身四面紫微星纹浮雕
      .box(0, -0.02, 0.092, 0.075, 0.048, 0.012, 0xc896ff)
      .box(0, -0.02, -0.092, 0.075, 0.048, 0.012, 0xc896ff)
      .box(0.092, -0.02, 0, 0.012, 0.048, 0.075, 0xc896ff)
      .box(-0.092, -0.02, 0, 0.012, 0.048, 0.075, 0xc896ff)
      // 印顶鎏金潜龙拱背印钮（龙头 + 拱躯 + 龙尾 + 龙角）
      .box(0, 0.085, 0, 0.056, 0.086, 0.128, GOLD)
      .box(0, 0.132, 0.042, 0.062, 0.048, 0.058, 0xffdf78)
      .cone(-0.024, 0.175, 0.032, 0.014, 0.052, GOLD, 5, 0)
      .cone(0.024, 0.175, 0.032, 0.014, 0.052, GOLD, 5, 0)
      .box(0, 0.078, -0.068, 0.044, 0.064, 0.046, 0xe8b44c, -0.35);
    const sealMesh = part(zv, mat, g);
    const starOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 1), glowMat(0xd4a4ff, 0.96));
    starOrb.position.set(0, 0.105, 0); starOrb.layers.set(LAYER_FX);
    const ringPurple = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.011, 6, 20), glowMat(0xc792ff, 0.86));
    ringPurple.rotation.set(1.12, 0.25, 0); ringPurple.layers.set(LAYER_FX);
    const ringGold = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.009, 6, 22), glowMat(0xffe07a, 0.84));
    ringGold.rotation.set(-0.92, 0.45, 0); ringGold.layers.set(LAYER_FX);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 12), glowMat(0xb686ff, 0.68));
    halo.rotation.x = Math.PI / 2; halo.position.y = -0.095; halo.layers.set(LAYER_FX);
    g.add(starOrb, ringPurple, ringGold, halo);
    g.position.set(0.46, 1.24, -0.06);
    return { kind, g, sealMesh, starOrb, ringPurple, ringGold, halo };
  }
  if (kind === "red_luan") {
    // 宿命信物·三生红鸾佩：镂空绯红暖玉双鸾古璧 + 鎏金同心顶扣 + 展翼金鸾饰 + 粉金情缘灵珠 + 双缕绯红流苏
    const rv = new VB()
      ._push(new THREE.TorusGeometry(0.096, 0.026, 6, 16), 0, 0.02, 0, 0xf25782)
      .box(0, 0.128, 0, 0.088, 0.036, 0.034, GOLD)
      .blob(0, 0.148, 0, 0.024, 0xff5a7e, 0.9)
      // 左右展翼鎏金红鸾羽饰
      .box(-0.118, 0.048, 0, 0.072, 0.026, 0.022, GOLD, 0, 0, -0.45)
      .box(0.118, 0.048, 0, 0.072, 0.026, 0.022, GOLD, 0, 0, 0.45)
      .box(-0.106, -0.012, 0, 0.056, 0.022, 0.02, 0xffd27a, 0, 0, 0.35)
      .box(0.106, -0.012, 0, 0.056, 0.022, 0.02, 0xffd27a, 0, 0, -0.35)
      .cyl(0, -0.088, 0, 0.026, 0.026, 0.028, GOLD, 6);
    part(rv, mat, g);
    const tassel = joint(g, 0, -0.095, 0);
    part(new VB()
      .box(-0.022, -0.068, 0, 0.022, 0.132, 0.018, 0xe83656, 0, 0, 0.12)
      .box(0.022, -0.068, 0, 0.022, 0.132, 0.018, 0xff7096, 0, 0, -0.12)
      .box(-0.026, -0.135, 0, 0.02, 0.026, 0.02, GOLD)
      .box(0.026, -0.135, 0, 0.02, 0.026, 0.02, GOLD), mat, tassel);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 1), glowMat(0xffa4c8, 0.96));
    orb.position.y = 0.02; orb.layers.set(LAYER_FX);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.165, 18), glowMat(0xff84b0, 0.72));
    halo.position.y = 0.02; halo.layers.set(LAYER_FX);
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.008, 5, 18), glowMat(0xffe08a, 0.76));
    goldRing.position.y = 0.02; goldRing.rotation.x = 0.95; goldRing.layers.set(LAYER_FX);
    g.add(orb, halo, goldRing);
    g.position.set(-0.38, 0.88, 0.16);
    return { kind, g, tassel, orb, halo, goldRing };
  }
  return null;
}

/* ---------- 复古像素 / 头像 / 模板加载失败时的降级外观 ---------- */
function legacyBody(L, mat, trackBody, { pelvis, chest, legL, legR, cape, w, d }) {
  const SK2 = L.skin2 || SKIN2, fem = !!L.fem, none = L.skirt === "none", long = !none && L.skirt !== "mid";
  const pants = L.pants || L.robe2, boots = 0x2a2420;

  // 骨盆与下摆（Q 版 2 头身紧凑下肢：pelvis.y = 0.37，圆滚袍摆 + 敦实小短靴）
  const top = 0.07, bot = long ? -0.32 : -0.17, sh = top - bot, rt = w * (long ? 0.62 : 0.58), rb = w * (long ? 0.88 : 0.68);
  const skirtCol = !long && L.armor ? L.armor : L.robe;
  const sv = new VB().box(0, 0, 0, w - 0.03, 0.13, d - 0.03, pants);
  if (none) sv.box(0, 0.04, 0, w - 0.02, 0.1, d - 0.02, L.robe2).blob(-0.09, -0.04, 0, 0.08, SK2).blob(0.09, -0.04, 0, 0.08, SK2);       // 傀儡：只有木胯与球关节
  else sv.cyl(0, (top + bot) / 2, 0, rt, rb, sh, skirtCol, 8, 0, Math.PI / 8, 0).cyl(0, bot + 0.03, 0, rb + 0.014, rb + 0.014, 0.055, L.robe2, 8, 0, Math.PI / 8, 0);
  if (!long && !none && L.armor) {
    sv.cyl(0, bot + 0.1, 0, rb * 0.92 + 0.01, rb * 0.92 + 0.01, 0.025, 0x4f5660, 8, 0, Math.PI / 8, 0);
    // 重甲护髀甲裙（玄铁战甲 / 玄武镇岳甲：左右大腿外侧与前裆披甲叶）
    if (L.armorKind === "iron" || L.armorKind === "royal") {
      const trim = L.armorKind === "royal" ? GOLD : 0x9aa6b4;
      for (const sx of [-1, 1]) {
        sv.box(sx * (w * 0.46), -0.07, 0.01, 0.048, 0.16, d * 0.76, L.armor, 0, 0, sx * -0.14)
          .box(sx * (w * 0.48), -0.14, 0.01, 0.052, 0.032, d * 0.78, trim, 0, 0, sx * -0.14);
      }
      sv.box(0, -0.06, d * 0.47, w * 0.42, 0.14, 0.036, L.armor).box(0, -0.125, d * 0.475, w * 0.44, 0.03, 0.04, trim);
    }
  }
  if (!long && !none && L.apron) sv.box(0, -0.08, d * 0.48, w * 0.78, 0.2, 0.028, L.apron); // 短衣铁匠皮围裙下摆
  trackBody(part(sv, mat, pelvis, 0, 0, 0, "so"));
  // 长袍前片：随前迈的腿向前摆，盖住腿
  let flap = null, flapR0 = 0;
  if (long) {
    const a0 = rt * 0.924, a1 = rb * 0.924; flapR0 = -Math.atan2(a1 - a0, sh);
    flap = joint(pelvis, 0, top - 0.01, a0 + 0.008); flap.rotation.x = flapR0;
    const fl = Math.hypot(sh, a1 - a0) - 0.01, fw = 2 * Math.tan(Math.PI / 8) * rb * 0.924 * 0.98;
    const fv = new VB().box(0, -fl / 2, 0, fw * 0.82, fl, 0.03, L.robe).box(0, -fl + 0.03, 0.002, fw * 0.86, 0.055, 0.035, L.robe2).box(-0.05, -fl / 2, 0.017, 0.035, fl - 0.04, 0.006, L.robe2);
    if (L.apron) fv.box(0, -0.14, 0.02, w * 0.66, 0.25, 0.012, L.apron).box(0, -0.27, 0.021, w * 0.66, 0.022, 0.012, L.robe2);
    trackBody(part(fv, mat, flap));
  }
  // 腿：Q 版敦实小短腿 + 圆润小靴子（总长 0.37 精准贴地）
  for (const { hip, knee } of [legL, legR]) {
    trackBody(part(new VB().box(0, -0.085, 0, 0.145, 0.18, 0.16, pants), mat, hip, 0, 0, 0, "so"));
    const kv = new VB().box(0, -0.075, 0, 0.135, 0.15, 0.15, pants)
      .box(0, -0.14, 0, 0.15, 0.055, 0.165, none ? SK2 : boots)
      .box(0, -0.175, 0.028, 0.155, 0.065, 0.225, none ? SK2 : boots);
    if (none) kv.blob(0, 0, 0, 0.075, SK2);
    trackBody(part(kv, mat, knee));
  }

  // 胸腰（Q 版紧凑圆滚上身）
  const fz = d / 2 + 0.006;
  const cv = new VB().box(0, 0.19, 0, w, 0.38, d, L.robe);
  if (!fem) cv.box(0, 0.345, 0, w + 0.04, 0.08, d + 0.01, L.robe);
  if (L.apron && !long) cv.box(0, 0.17, fz + 0.008, w * 0.82, 0.28, 0.02, L.apron);
  if (L.armor) {
    cv.box(0, 0.17, 0, w + 0.03, 0.26, d + 0.03, L.armor);
    if (L.armorKind === "leather") {
      // 山猎熟皮甲：毛绒兽皮领圈 + 交叉铜铆钉斜胸带 + 腰间猎囊
      cv.box(0, 0.32, 0.0, w + 0.055, 0.055, d + 0.055, 0xb8a892)
        .box(0, 0.18, fz + 0.016, 0.055, 0.27, 0.014, 0x3e281c, 0, 0, 0.58)
        .box(0, 0.18, fz + 0.018, 0.055, 0.27, 0.014, 0x3e281c, 0, 0, -0.58)
        .blob(0, 0.18, fz + 0.024, 0.036, GOLD, 0.6)
        .box(w * 0.42, 0.03, d * 0.36, 0.08, 0.11, 0.09, 0x4a3020);
    } else if (L.armorKind === "royal") {
      // 名宝·玄武镇岳甲：鎏金胸甲边线 + 凸起八棱鎏金护心宝镜 + 背甲金脊
      cv.box(0, 0.11, 0, w + 0.042, 0.024, d + 0.042, GOLD)
        .box(0, 0.29, 0, w + 0.042, 0.024, d + 0.042, GOLD)
        .cyl(0, 0.21, fz + 0.018, 0.082, 0.082, 0.026, GOLD, 10, Math.PI / 2, 0, 0)
        .blob(0, 0.21, fz + 0.028, 0.046, 0xfff0b8, 0.55)
        .box(0, 0.19, -fz - 0.014, 0.07, 0.24, 0.02, GOLD);
    } else {
      // 玄铁战甲：冷锻甲叶横箍 + 圆形精钢护心镜
      cv.box(0, 0.11, 0, w + 0.038, 0.02, d + 0.038, 0x424a54)
        .box(0, 0.21, 0, w + 0.038, 0.02, d + 0.038, 0x424a54)
        .cyl(0, 0.22, fz + 0.016, 0.072, 0.072, 0.024, 0xd0dae4, 10, Math.PI / 2, 0, 0)
        .cyl(0, 0.22, fz + 0.022, 0.04, 0.04, 0.024, 0x8c98a6, 8, Math.PI / 2, 0, 0);
    }
  }
  const lz = L.armor ? fz + 0.02 : fz;
  cv.box(0, 0.335, lz - 0.001, 0.11, 0.09, 0.01, L.inner || WHITE)                    // 中衣领口
    .box(-0.015, 0.215, lz + 0.002, 0.05, 0.37, 0.012, L.robe2, 0, 0, -0.46)          // 交领（右衽）
    .box(-0.04, 0.345, lz + 0.001, 0.04, 0.11, 0.012, L.robe2, 0, 0, 0.6);
  cv.box(0, 0.03, 0, w + 0.03, 0.08, d + 0.03, L.sash).box(0.07, -0.07, d / 2 + 0.025, 0.05, 0.14, 0.015, L.sash).box(0.12, -0.05, d / 2 + 0.022, 0.04, 0.1, 0.015, L.sash);
  if (L.jade && L.relic !== "jade") cv.box(-0.1, -0.08, d / 2 + 0.028, 0.012, 0.09, 0.01, 0xd0553a).box(-0.1, -0.15, d / 2 + 0.03, 0.06, 0.06, 0.02, L.jade);
  if (L.quiver) cv.box(0.08, 0.2, -d / 2 - 0.06, 0.1, 0.42, 0.1, L.quiver, 0, 0, 0.35).box(0.15, 0.43, -d / 2 - 0.06, 0.08, 0.08, 0.06, 0xe8e2d0, 0, 0, 0.35).box(-0.05, 0.2, fz + 0.002, 0.03, 0.42, 0.01, L.quiver, 0, 0, -0.7);
  if (L.swordBox || L.gourd || (L.sheath && (L.weapon === "saber" || L.weapon === "greatsaber"))) {
    // 前后闭环斜挎皮带（右肩 → 左腰，与背鞘方向完全一致）+ 胸前铜方扣
    cv.box(0.01, 0.2, lz + 0.008, 0.04, 0.44, 0.012, 0x4a2e1b, 0, 0, -0.62)
      .box(0.01, 0.2, -d / 2 - 0.012, 0.04, 0.44, 0.012, 0x4a2e1b, 0, 0, -0.62)
      .box(0.03, 0.22, lz + 0.015, 0.058, 0.058, 0.016, GOLD, 0, 0, -0.62);
  }
  if (L.pack) {
    // 鬼市货郎百宝背篓：竹编方篓 + 卷轴 + 蒙尘紫晶赌石 + 侧挂古铜钱串
    cv.box(0, 0.21, -d / 2 - 0.12, 0.32, 0.38, 0.2, 0x6e5232)
      .box(0, 0.38, -d / 2 - 0.12, 0.34, 0.04, 0.22, 0x4a341e).box(0, 0.14, -d / 2 - 0.12, 0.34, 0.035, 0.22, 0x4a341e)
      .cyl(-0.08, 0.45, -d / 2 - 0.11, 0.035, 0.035, 0.18, 0xe8dcc0, 7, 0.1, 0, 0.2)
      .blob(0.07, 0.43, -d / 2 - 0.12, 0.065, 0x5c5862, 0.9).blob(0.08, 0.45, -d / 2 - 0.15, 0.038, 0xb87aff, 1)
      .box(-w * 0.34, 0.22, fz + 0.006, 0.035, 0.34, 0.014, 0x4a341e).box(w * 0.34, 0.22, fz + 0.006, 0.035, 0.34, 0.014, 0x4a341e);
  }
  if (L.divinerGear) {
    // 阿萤专属服饰细节：左右双肩斜披米白镶金云肩叶（不遮挡正胸交领）+ 胸前天机小铜钱 + 右腰朱红算卦荷包与平安古铜钱坠
    for (const sx of [-1, 1]) {
      cv.box(sx * (w * 0.44), 0.348, 0, 0.115, 0.048, d + 0.036, L.robe2, 0, 0, sx * -0.18)
        .box(sx * (w * 0.46), 0.324, 0, 0.118, 0.016, d + 0.04, GOLD, 0, 0, sx * -0.18);
    }
    cv.cyl(0.035, 0.245, lz + 0.014, 0.026, 0.026, 0.012, GOLD, 8, Math.PI / 2, 0, 0)
      .blob(w * 0.44, -0.05, d * 0.34, 0.052, 0xc8382a, 1.05)
      .box(w * 0.44, -0.01, d * 0.34, 0.056, 0.018, 0.052, GOLD)
      .cyl(w * 0.47, -0.12, d * 0.36, 0.022, 0.022, 0.01, GOLD, 8, Math.PI / 2, 0.3, 0)
      .cyl(w * 0.43, -0.15, d * 0.35, 0.02, 0.02, 0.01, GOLD, 8, Math.PI / 2, 0.2, 0);
  }
  if (L.smithGear) {
    // 石小锤专属工装细节：挂脖锻造皮围裙背带与铆钉胸袋 + 胸袋斜露的《炭笔器阵草图》卷轴 + 左腰小火钳与赤铜锭
    cv.box(-0.09, 0.28, fz + 0.012, 0.036, 0.19, 0.014, L.apron, 0, 0, -0.12)
      .box(0.09, 0.28, fz + 0.012, 0.036, 0.19, 0.014, L.apron, 0, 0, 0.12)
      .box(0, 0.18, fz + 0.022, 0.17, 0.12, 0.016, 0x261f1a)
      .blob(-0.068, 0.225, fz + 0.03, 0.014, GOLD, 0.7).blob(0.068, 0.225, fz + 0.03, 0.014, GOLD, 0.7)
      // 半塞在围裙胸袋里的阵纹草图白纸卷与青金阵线
      .cyl(-0.045, 0.255, fz + 0.028, 0.022, 0.022, 0.13, 0xf2ead8, 7, 0.12, 0, 0.38)
      .cyl(-0.045, 0.255, fz + 0.031, 0.024, 0.024, 0.022, 0x62d8c8, 7, 0.12, 0, 0.38)
      // 腰侧铁火钳与赤铜试金块
      .box(-w * 0.52, -0.04, 0.02, 0.022, 0.22, 0.026, 0x484e58, 0.12, 0, 0.08)
      .box(-w * 0.52, -0.04, -0.015, 0.022, 0.22, 0.026, 0x484e58, -0.1, 0, 0.08)
      .box(w * 0.5, 0.01, 0.06, 0.056, 0.048, 0.072, 0xc86a32, 0, 0.2, -0.15);
  }
  if (L.strawCape) {
    // 直钩钓叟专属：披肩斑驳棕竹编蓑衣草披
    cv.cyl(0, 0.28, 0, w * 0.62, w * 0.88, 0.24, 0x8e7242, 8)
      .cyl(0, 0.16, 0, w * 0.72, w * 0.96, 0.16, 0x765c34, 8);
  }
  if (L.craneRobe) {
    // 沧海真人 / 沈砚秋专属：碧青仙鹤/天机云肩滚边与胸前白玉徽纹
    for (const sx of [-1, 1]) cv.box(sx * (w * 0.44), 0.35, 0, 0.12, 0.045, d + 0.036, L.robe2, 0, 0, sx * -0.16);
    cv.box(0.08, 0.21, lz + 0.012, 0.055, 0.02, 0.008, 0xeefaf6, 0, 0, 0.38)
      .box(0.11, 0.23, lz + 0.012, 0.045, 0.016, 0.008, 0xeefaf6, 0, 0, -0.32);
  }
  if (L.canteen) {
    // 阿古专属：斜挎皮带 + 右胯鼓囊缝线羊皮水囊与木塞红绳
    cv.box(-0.01, 0.20, lz + 0.014, 0.036, 0.42, 0.012, 0x4a2e1b, 0, 0, 0.60)
      .box(-0.01, 0.20, -d / 2 - 0.014, 0.036, 0.42, 0.012, 0x4a2e1b, 0, 0, 0.60)
      .blob(w * 0.50, -0.02, 0.03, 0.088, 0xb8864e, 1.15)
      .cyl(w * 0.50, 0.075, 0.03, 0.024, 0.030, 0.048, 0x5c3a20, 7, 0, 0, -0.22)
      .cyl(w * 0.50, 0.052, 0.03, 0.034, 0.034, 0.018, 0x9e2c22, 7, 0, 0, -0.22);
  }
  if (L.bloodBell) {
    // 祝绯烟专属：玄黑暗金雕花束腰封边 + 腰际正中垂坠的「血玉铃」与绯红丝穗
    cv.box(0, 0.068, 0, w + 0.036, 0.018, d + 0.036, L.robe2)
      .box(0, -0.008, 0, w + 0.036, 0.018, d + 0.036, L.robe2)
      .cyl(0, 0.022, d / 2 + 0.034, 0.028, 0.022, 0.022, GOLD, 8)
      .blob(0, -0.014, d / 2 + 0.038, 0.040, 0xe81e48, 0.95)
      .box(0, -0.020, d / 2 + 0.074, 0.032, 0.010, 0.010, GOLD)
      .box(-0.014, -0.085, d / 2 + 0.034, 0.016, 0.095, 0.014, 0xc81c3e, 0, 0, 0.08)
      .box(0.014, -0.085, d / 2 + 0.034, 0.016, 0.095, 0.014, GOLD, 0, 0, -0.08);
  }
  trackBody(part(cv, mat, chest, 0, 0, 0, "so"));
  if (cape) {
    const hasBackGear = !!(L.swordBox || L.gourd || (L.sheath && (L.weapon === "saber" || L.weapon === "greatsaber")));
    // 双肩鎏金披风扣 + 上窄下宽梯形飘逸披帛与底缘镶金滚边
    const cpv = new VB()
      .cyl(-w * 0.38, 0.0, 0.02, 0.036, 0.036, 0.026, GOLD, 8, Math.PI / 2, 0, 0)
      .cyl(w * 0.38, 0.0, 0.02, 0.036, 0.036, 0.026, GOLD, 8, Math.PI / 2, 0, 0)
      .box(0, -0.15, -0.01, w + 0.04, 0.28, 0.02, L.cape)
      .box(0, -0.37, -0.018, w + 0.11, 0.24, 0.022, L.cape)
      .box(0, -0.49, -0.02, w + 0.13, 0.048, 0.026, L.robe2)
      .box(0, -0.26, -0.022, 0.08, 0.34, 0.01, L.robe2);
    trackBody(part(cpv, mat, cape));
    if (hasBackGear) cape.userData.backOffset = 0.02;
  }
  return { flap, flapR0 };
}

function legacyHead(L, mat, trackBody, head) {
  const fem = !!L.fem;
  trackBody(part(headVB(L), mat, head, 0, 0, 0, "so"));
  let eyes = null;
  if (!L.blind && !L.puppet) {
    const eh = L.squintEyes ? 0.028 : (fem ? 0.104 : 0.092), ew = L.squintEyes ? 0.078 : (fem ? 0.074 : 0.068), ev = new VB();
    const EC = L.eyeCol || INK;
    if (L.squintEyes) {
      // 钱管事专属：富态笑眯眯弯月眼
      ev.box(-0.086, 0.008, 0.004, ew, eh, 0.008, EC, 0, 0, 0.14).box(0.086, 0.008, 0.004, ew, eh, 0.008, EC, 0, 0, -0.14);
    } else {
      if (!L.eyepatch) {
        ev.box(-0.086, 0, 0.004, ew, eh, 0.008, EC)
          .box(-0.072, 0.020, 0.009, 0.028, 0.030, 0.005, WHITE)
          .box(-0.100, -0.022, 0.009, 0.015, 0.015, 0.005, WHITE);
      }
      ev.box(0.086, 0, 0.004, ew, eh, 0.008, EC)
        .box(0.100, 0.020, 0.009, 0.028, 0.030, 0.005, WHITE)
        .box(0.072, -0.022, 0.009, 0.015, 0.015, 0.005, WHITE);
    }
    if (fem) ev.box(-0.098, 0.056, 0.006, 0.086, 0.020, 0.008, INK, 0, 0, -0.22).box(0.098, 0.056, 0.006, 0.086, 0.020, 0.008, INK, 0, 0, 0.22);
    eyes = trackBody(part(ev, mat, head, 0, 0.168, FZ, "f"));
  }
  const mouth = trackBody(part(new VB().box(0, 0, 0.004, fem ? 0.058 : 0.066, 0.022, 0.008, fem ? 0xc4564c : 0x8a4a3e), mat, head, 0, 0.080, FZ, "f"));
  if (L.puppet) mouth.visible = false;
  let ribbon = null, hairBack = null;
  if (L.ribbon && (L.style === "bun" || L.style === "long" || L.style === "pony" || L.style === "crown")) {
    const rp = { bun: [0.4, -0.13], long: [0.41, -0.17], pony: [0.41, -FZ - 0.06], crown: [0.45, -0.13] }[L.style];
    ribbon = joint(head, 0, rp[0], rp[1]);
    trackBody(part(new VB().box(-0.035, -0.13, 0, 0.045, 0.26, 0.012, L.ribbon).box(0.035, -0.11, 0, 0.045, 0.22, 0.012, L.ribbon).box(0, 0, 0.005, 0.1, 0.04, 0.03, L.ribbon), mat, ribbon));
  }
  if (L.style === "long" || L.style === "crown" || L.style === "loose" || L.style === "saintess") {
    hairBack = joint(head, 0, 0.32, -FZ - 0.02);
    const wide = L.style === "loose" ? HW + 0.06 : HW + 0.02, len = L.style === "crown" ? 0.46 : 0.6;
    trackBody(part(new VB().box(0, -len / 2 + 0.01, -0.01, wide, len, 0.05, L.hair).box(0, -len, -0.01, wide * 0.78, 0.06, 0.045, L.hair), mat, hairBack));
  } else if (L.style === "pony") {
    hairBack = joint(head, 0, 0.4, -FZ - 0.06);
    trackBody(part(new VB().box(0, -0.22, -0.02, 0.13, 0.4, 0.08, L.hair).box(0, -0.45, -0.03, 0.09, 0.1, 0.06, L.hair), mat, hairBack));
  }
  return { eyes, mouth, ribbon, hairBack };
}

// 首次异步载入完成时，仅销毁 trackBody 登记的独占体素网格；挂点、武器和共用材质继续使用。
function prepareRig(A, bodyMeshes, sel) {
  const L = A.look;
  for (const mesh of bodyMeshes) {
    const group = mesh.parent;
    if (!group?.parent) continue; // 特殊首领可能已经替换并销毁旧头
    group.removeFromParent();
    if (!mesh.userData.sharedGeo && !mesh.geometry.userData.sharedGeo) mesh.geometry.dispose();
  }
  bodyMeshes.length = 0;
  for (const key of ["eyes", "mouth", "flap", "ribbon", "hairBack"]) {
    A[key]?.removeFromParent();
    A[key] = null;
  }
  if (L.blind || L.eyepatch || L.smithGear || L.style === "merchant_cap" || L.style === "turban") {
    const accents = new VB();
    headAccents(accents, L, sel.parts);
    if (accents.g.length) part(accents, A.mat, A.head, 0, 0, L.blind || L.eyepatch ? 0.018 : 0);
  }
  A.body.visible = true;
  delete A.onRigReady;
}

/* ---------- 人形：两种画风共用程序化关节与武器挂点，高清模板就绪后不再创建体素身体 ---------- */
export function makeHumanoid(kind, over) {
  const L = Object.assign({}, lookOf(kind), over), mat = makeActorMat();
  if (L.ghost) { mat.transparent = true; mat.opacity = 0.62; }
  const hd = getGfxStyle() === "hd", useRig = hd && !over?.noRig;
  const legacy = !useRig || rigStats().state !== "ready";
  const root = new THREE.Group(), bodyPivot = joint(root), body = joint(bodyPivot);
  const bodyMeshes = [];
  const trackBody = (grp) => { grp.traverse((o) => { if (o.isMesh) bodyMeshes.push(o); }); return grp; };
  const sc = L.big || 1; body.scale.setScalar(sc);
  const SK = L.skin || SKIN, SK2 = L.skin2 || SKIN2;
  const fem = !!L.fem, w = fem ? 0.37 : 0.43, d = fem ? 0.24 : 0.27;
  const pelvis = joint(body, 0, 0.37, 0), chest = joint(body, 0, 0.39, 0);
  const mkLeg = (sx) => {
    const hip = joint(pelvis, sx * 0.1, 0, 0);
    return { hip, knee: joint(hip, 0, -0.17, 0) };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const cape = L.cape ? joint(chest, 0, 0.355, -d / 2 - 0.018) : null;
  const { flap = null, flapR0 = 0 } = legacy ? legacyBody(L, mat, trackBody, { pelvis, chest, legL, legR, cape, w, d }) : {};

  // 神兵外观挂点：无涯三十六剑匣（Blender 5.3 精雕古铜玄铁机关匣 + 36 道生死剑痕 + 顶盖微启 + 双肩悬浮小金剑吞吐寒芒）
  let swordBoxObj = null;
  if (L.swordBox) {
    const box = joint(chest, -0.05, 0.23, -d / 2 - (L.cape ? 0.2 : 0.175));
    box.rotation.set(0.06, -0.08, 0.32);
    box.scale.setScalar(0.84);
    const bv = new VB(); bv.g.push(getV080MeshGeo("wuyaBoxBody", true));
    part(bv, mat, box, 0, 0, 0, "so");
    const lid = joint(box, 0, 0.48, -0.095);
    const lv = new VB(); lv.g.push(getV080MeshGeo("wuyaBoxLid", true));
    part(lv, mat, lid);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.19, 16), glowMat(0x7af6ff, 0.78));
    glow.position.set(0, 0, -0.132);
    glow.layers.set(LAYER_FX);
    box.add(glow);
    let hoverSwords = null;
    if (L.special === "wuya" || L.atkStyle === "sb_wuya") {
      hoverSwords = new THREE.Group();
      for (const sx of [-1, 1]) {
        const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(sx > 0 ? 0xffe278 : 0x7af6ff, 0.92));
        sw.userData.sharedGeo = true;
        sw.scale.set(0.56, 0.56, 0.78);
        sw.position.set(sx * 0.41, 1.28, -0.04);
        sw.layers.set(LAYER_FX);
        hoverSwords.add(sw);
      }
      body.add(hoverSwords);
    }
    swordBoxObj = { box, lid, glow, hoverSwords, open: 0 };
  }
  // 养剑葫芦（7 段车削圆润双肚宝葫芦）+ 葫口霞光灵核 + 战斗态“品”字三柄灵剑护身
  let gourd = null, gourdGlow = null, gourdSwords = null;
  if (L.gourd) {
    const gc = L.gourd.body || 0xc83c28, gc2 = L.gourd.body2 || 0x9e281a, gr = L.gourd.rim || GOLD, gs = L.gourd.sword || 0x8be8ff, t2 = L.gourd.tier >= 2;
    const gd = joint(chest, -0.09, 0.17, -d / 2 - (L.cape ? 0.155 : 0.13)); gd.rotation.set(0.14, -0.18, 0.46);
    gd.userData.baseRot = [0.14, -0.18, 0.46];
    gourd = gd;
    const gv = new VB()
      .cyl(0, -0.22, 0, 0.085, 0.055, 0.045, t2 ? gr : gc2, 10)
      .cyl(0, -0.14, 0, 0.148, 0.092, 0.12, gc, 10)
      .cyl(0, -0.055, 0, 0.072, 0.148, 0.08, gc2, 10)
      .cyl(0, 0.0, 0, 0.07, 0.07, 0.042, gr, 10)               // 束腰金箍
      .cyl(0, 0.075, 0, 0.106, 0.066, 0.11, gc, 10)
      .cyl(0, 0.155, 0, 0.042, 0.104, 0.07, gc2, 10)
      .cyl(0, 0.205, 0, 0.044, 0.04, 0.045, gr, 10)            // 葫口金封
      .cyl(0, 0.255, 0, 0.026, 0.034, 0.065, t2 ? gs : 0x7a2618, 8) // 剑丸塞
      .box(0.082, -0.04, 0.025, 0.024, 0.14, 0.024, 0xd83a2e, 0, 0, -0.32)
      .box(0.11, -0.06, 0.025, 0.02, 0.11, 0.02, gr, 0, 0, -0.48);
    if (t2) {
      // 紫金养剑葫高阶特征：双侧鎏金云耳环 + 腹身金符印
      gv._push(new THREE.TorusGeometry(0.045, 0.012, 5, 10), -0.115, 0.08, 0, gr)
        ._push(new THREE.TorusGeometry(0.045, 0.012, 5, 10), 0.115, 0.08, 0, gr)
        .box(0, -0.12, 0.138, 0.065, 0.065, 0.016, gr, 0, 0, Math.PI / 4);
    }
    part(gv, mat, gd, 0, 0, 0, "so");
    // 葫口吐霞光灵核与气环（普攻/齐射时随共鸣亮起）
    gourdGlow = new THREE.Group();
    gourdGlow.position.set(0, 0.295, 0);
    const ggCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), glowMat(t2 ? 0xffe47a : gs, 0.85));
    const ggRing = new THREE.Mesh(new THREE.RingGeometry(0.052, 0.096, 12), glowMat(gs, 0.65));
    ggRing.rotation.x = Math.PI / 2;
    const ggPlume = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.22, 6), glowMat(t2 ? 0xffe888 : gs, 0.55));
    ggPlume.position.y = 0.11;
    ggCore.layers.set(LAYER_FX); ggRing.layers.set(LAYER_FX); ggPlume.layers.set(LAYER_FX);
    gourdGlow.add(ggCore, ggRing, ggPlume);
    gourdGlow.userData = { core: ggCore, ring: ggRing, plume: ggPlume };
    gd.add(gourdGlow);
    gourdSwords = new THREE.Group(); body.add(gourdSwords);
    const swordGeo = new VB()
      .box(0, 0, 0.12, 0.046, 0.018, 0.42, gs)
      ._push(new THREE.ConeGeometry(0.026, 0.13, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2), 0, 0, 0.39, 0xffffff)
      .box(0, 0, -0.1, 0.13, 0.026, 0.032, gr)
      .box(0, 0, -0.175, 0.028, 0.028, 0.12, 0x3a261e).geo();
    // 调整锥尖朝 +z
    for (const [sx, sy, sz] of [[-0.44, 1.16, -0.06], [0.44, 1.2, -0.06], [0, 1.48, -0.16]]) {
      const sm = new THREE.Mesh(swordGeo, glowMat(gs, 0.94));
      sm.layers.set(LAYER_FX); sm.position.set(sx, sy, sz); gourdSwords.add(sm);
    }
  }

  const head = joint(chest, 0, 0.36, 0);
  head.scale.setScalar(1.38);
  const { eyes, mouth, ribbon, hairBack } = legacy ? legacyHead(L, mat, trackBody, head) : {};

  // 拳套与袖子分离，转挂骨骼时只保留装备，避免复古前臂与蒙皮重叠。
  const legacyArm = (sx, sh) => {
    const uv = L.bareArms
      ? new VB().box(0, -0.02, 0, 0.13, 0.07, 0.145, L.robe).box(0, -0.12, 0, 0.118, 0.19, 0.132, SK)
      : new VB().box(0, -0.1, 0, 0.12, 0.23, 0.14, L.robe);
    if (L.scales) uv.box(sx * 0.062, -0.12, 0.02, 0.006, 0.12, 0.08, L.scales);
    if (L.puppet) uv.blob(0, 0.0, 0, 0.085, SK2);
    if (L.pauldron) {
      if (L.armorKind === "royal") {
        // 玄武镇岳甲：双层鎏金重甲飞翼吞肩
        uv.box(sx * 0.025, -0.015, 0, 0.225, 0.125, 0.225, L.pauldron)
          .box(sx * 0.085, 0.055, 0, 0.11, 0.065, 0.2, GOLD, 0, 0, sx * 0.42)
          .box(sx * 0.03, -0.085, 0, 0.235, 0.035, 0.235, 0x222a32);
      } else {
        uv.box(sx * 0.02, -0.02, 0, 0.22, 0.13, 0.22, L.pauldron)
          .box(sx * 0.03, -0.082, 0, 0.232, 0.032, 0.232, 0x343a42)
          .box(sx * 0.09, 0.03, 0, 0.05, 0.05, 0.18, 0x8c96a4);
      }
    } else if (L.armor) {
      if (L.armorKind === "leather") uv.blob(sx * 0.02, -0.01, 0, 0.115, 0xa89882, 0.65).box(sx * 0.015, -0.055, 0, 0.175, 0.065, 0.185, L.armor);
      else uv.box(sx * 0.01, -0.03, 0, 0.17, 0.11, 0.18, L.armor);
    }
    trackBody(part(uv, mat, sh, 0, 0, 0, "o"));
    const fv = new VB();
    if (L.bareArms) {
      fv.box(0, -0.08, 0, 0.108, 0.16, 0.12, SK)
        .box(0, -0.155, 0, 0.122, 0.075, 0.134, L.bracer || 0x3a281c)
        .box(0, -0.125, 0, 0.128, 0.02, 0.14, GOLD);
    } else if (L.sleeve === "wide") {
      fv.box(0, -0.09, 0, 0.15, 0.19, 0.17, L.robe).box(0, -0.185, 0, 0.165, 0.045, 0.185, L.robe2).box(0, -0.15, -0.075, 0.13, 0.15, 0.06, L.robe);
    } else {
      fv.box(0, -0.08, 0, 0.115, 0.17, 0.13, L.robe).box(0, -0.17, 0, 0.125, 0.04, 0.14, L.robe2);
    }
    fv.box(0, -0.235, 0.005, 0.085, 0.085, 0.095, SK);
    if (L.merchantRings) {
      // 钱管事专属：满手翡翠玉扳指与鎏金储物戒
      fv.box(-0.022, -0.245, 0.054, 0.028, 0.024, 0.018, 0x4ae09a)
        .box(0.018, -0.248, 0.054, 0.024, 0.022, 0.018, GOLD);
    }
    if (L.bloodCoins && sx < 0) {
      // 独眼老七专属：左手双指夹着两枚染血古铜钱
      fv.cyl(-0.025, -0.275, 0.055, 0.032, 0.032, 0.010, GOLD, 8, 0, 0.28, 0.2)
        .cyl(0.012, -0.282, 0.062, 0.032, 0.032, 0.010, 0xb83228, 8, 0, -0.18, -0.15);
    }
    if (L.puppet) fv.blob(0, 0, 0, 0.07, SK2);
    return fv;
  };
  const mkArm = (sx) => {
    const sh = joint(chest, sx * (w / 2 + 0.078), 0.32, 0);
    const el = joint(sh, 0, -0.21, 0);
    const sleeve = legacy && legacyArm(sx, sh);
    const gloves = L.gauntlet || L.special === "zhenhai";
    if (sleeve && (useRig || !gloves)) trackBody(part(sleeve, mat, el));
    const fv = useRig ? new VB() : sleeve;
    if (L.special === "zhenhai") {
      // 奇兵·镇海玄武拳铠：加载 Blender 5.3 精雕沉海仙舟玄武龙龟兽首重水臂铠
      fv.g.push(getV080MeshGeo("zhenhaiGauntlet", true));
    } else if (L.gauntlet) {
      const gt = L.gauntletTrim || GOLD, gk = L.gauntletKind || "iron";
      if (gk === "wraps") {
        // 药浸缠手带：三圈交错缠臂药布箍 + 朱红束腕带 + 露指半包拳套
        fv.box(0, -0.09, 0.004, 0.132, 0.036, 0.146, L.gauntlet, 0, 0, 0.12)
          .box(0, -0.132, 0.004, 0.134, 0.036, 0.148, 0xc4b092, 0, 0, -0.12)
          .box(0, -0.172, 0.004, 0.136, 0.034, 0.15, gt)
          .box(sx * 0.068, -0.19, -0.02, 0.022, 0.075, 0.024, gt, 0, 0, sx * 0.35)
          .box(0, -0.222, 0.012, 0.102, 0.062, 0.112, L.gauntlet);
      } else if (gk === "gold") {
        // 金刚镇岳腕：双道赤金莲瓣重箍 + 兽首护臂 + 鎏金金刚重拳面
        fv.box(0, -0.13, 0.004, 0.148, 0.135, 0.162, L.gauntlet)
          .box(0, -0.072, 0.004, 0.16, 0.032, 0.174, gt)
          .box(0, -0.188, 0.004, 0.156, 0.028, 0.17, gt)
          .box(sx * 0.076, -0.13, 0.01, 0.036, 0.09, 0.09, gt)
          .box(0, -0.242, 0.016, 0.128, 0.112, 0.138, L.gauntlet)
          .box(0, -0.245, 0.084, 0.112, 0.086, 0.03, gt);
      } else {
        // 玄铁重拳套：分段冷铁护臂 + 后肘钢翼 + 拳峰四枚破甲寒钢尖刺
        fv.box(0, -0.132, 0.004, 0.142, 0.132, 0.156, L.gauntlet)
          .box(0, -0.075, 0.004, 0.15, 0.028, 0.164, gt)
          .box(0, -0.07, -0.082, 0.06, 0.075, 0.045, gt, 0.45)
          .box(0, -0.242, 0.015, 0.126, 0.11, 0.134, L.gauntlet)
          .box(-0.036, -0.25, 0.088, 0.024, 0.026, 0.036, gt)
          .box(0.0, -0.25, 0.09, 0.024, 0.026, 0.038, gt)
          .box(0.036, -0.25, 0.088, 0.024, 0.026, 0.036, gt);
      }
    }
    if (gloves) part(fv, mat, el);
    const hand = joint(el, 0, -0.235, 0.015);
    return { sh, el, hand };
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // 兵器挂右手（体修/剑葫无手持长兵时仍挂空锚点供刀光安全绑定）
  let weapon = null, blade = null, sheath = null, hilt = null, earPin = null, rodFx = null, whiskTail = null, leftFingerFx = null, superArmorFx = null, offhandSword = null, specialWeaponFx = null;
  if (L.special === "qingming") {
    // 青冥幽影剑专属：左手凝聚半透明幽青魂火副剑（双刀流十字交剪与刺客瞬斩时显现）
    offhandSword = new THREE.Mesh(getV080MeshGeo("qingmingSword"), glowMat(0x52ffe0, 0.84));
    offhandSword.scale.setScalar(0.88);
    offhandSword.layers.set(LAYER_FX);
    offhandSword.userData.sharedGeo = true;
    offhandSword.visible = false;
    armL.hand.add(offhandSword);
  }
  if (L.gourd || L.swordBox || L.atkStyle === "gourd" || L.atkStyle === "sword" || L.atkStyle === "sb_bihai") {
    // 左手并指剑诀灵芒（剑修/养剑葫掐诀与剑指发招时在指尖绽放流光与微星环）
    const fc = (L.gourd && L.gourd.sword) || L.blade || 0x8be8ff;
    leftFingerFx = new THREE.Group();
    leftFingerFx.position.set(0, -0.048, 0.028);
    if (L.gourd || L.atkStyle === "gourd") {
      part(new VB().box(-0.014, -0.042, 0.014, 0.022, 0.082, 0.022, SK, 0.18).box(0.014, -0.042, 0.014, 0.022, 0.082, 0.022, SK, 0.18), mat, leftFingerFx);
    }
    const tipCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glowMat(0xffffff, 0.94));
    tipCore.position.set(0, -0.085, 0.025);
    const tipAura = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), glowMat(fc, 0.72));
    tipAura.position.set(0, -0.085, 0.025);
    const tipRing = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.072, 12), glowMat(fc, 0.78));
    tipRing.position.set(0, -0.085, 0.025);
    tipCore.layers.set(LAYER_FX); tipAura.layers.set(LAYER_FX); tipRing.layers.set(LAYER_FX);
    leftFingerFx.add(tipCore, tipAura, tipRing);
    leftFingerFx.userData = { core: tipCore, aura: tipAura, ring: tipRing };
    tipCore.visible = tipAura.visible = tipRing.visible = false;
    armL.hand.add(leftFingerFx);
  }
  if (L.atkStyle === "saber" || L.atkStyle === "greatsaber" || L.atkStyle === "sb_duanyue" || L.atkStyle === "sb_zhenhai") {
    // 挥刀/重铠霸体罡气护身轮廓（黑鳞断岳刀呈紫黑魔焰，镇海玄武拳铠呈沧溟重水青芒，普通刀修呈暗金赤焰）
    const isDuanyue = L.atkStyle === "sb_duanyue", isZhenhai = L.atkStyle === "sb_zhenhai";
    superArmorFx = new THREE.Group();
    superArmorFx.position.y = 0.85;
    const saMatA = glowMat(isDuanyue ? 0x9b42ff : isZhenhai ? 0x3cc8ff : 0xff9a2e, 0.46);
    const saMatB = glowMat(isDuanyue ? 0xff3224 : isZhenhai ? 0x8ef8ff : 0xff421c, 0.62);
    const saShell = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.38, 10, 1, true), saMatA);
    const saRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.028, 5, 16), saMatB);
    saRing1.rotation.x = Math.PI / 2; saRing1.position.y = -0.35;
    const saRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.024, 5, 16), glowMat(isDuanyue ? 0xffa858 : isZhenhai ? 0xd8fcff : 0xffe070, 0.76));
    saRing2.rotation.x = Math.PI / 2; saRing2.position.y = 0.25;
    saShell.layers.set(LAYER_FX); saRing1.layers.set(LAYER_FX); saRing2.layers.set(LAYER_FX);
    superArmorFx.add(saShell, saRing1, saRing2);
    superArmorFx.userData = { shell: saShell, r1: saRing1, r2: saRing2 };
    superArmorFx.visible = false;
    body.add(superArmorFx);
  }
  if (L.weapon) {
    weapon = part(weaponVB(L), mat, armR.hand);
    if (L.weapon === "whisk") {
      // 太清拂尘柔顺多段铰接银丝束：主根 + 7 缕分支 + 二级甩尾尖束 + 微光仙丝，挥洒时随角速度飘逸摆动与开合
      const bc = L.blade || 0xdff6ff;
      const wRoot = joint(weapon, 0, 0, 0.285);
      const strands = [];
      const specs = [
        [0, 0.005, 0.14, 0, 0.036, 0.25, 0.26, WHITE],
        [-0.026, -0.006, 0.20, -0.14, 0.028, 0.24, 0.25, bc],
        [0.026, -0.006, 0.20, 0.14, 0.028, 0.24, 0.25, bc],
        [-0.016, 0.022, 0.06, -0.08, 0.024, 0.22, 0.22, WHITE],
        [0.016, 0.022, 0.06, 0.08, 0.024, 0.22, 0.22, WHITE],
        [-0.040, -0.024, 0.28, -0.24, 0.022, 0.21, 0.22, bc],
        [0.040, -0.024, 0.28, 0.24, 0.022, 0.21, 0.22, bc]
      ];
      for (const [ox, oy, brx, bry, r0, l1, l2, col] of specs) {
        const s1 = joint(wRoot, ox, oy, 0);
        s1.rotation.set(brx, bry, 0);
        part(new VB().cyl(0, 0, l1 * 0.5, r0 * 0.78, r0, l1, col, 6, Math.PI / 2, 0, 0), mat, s1);
        const s2 = joint(s1, 0, 0, l1 - 0.015);
        const tipCone = new THREE.ConeGeometry(r0 * 0.82, l2, 6);
        tipCone.rotateX(Math.PI / 2);
        tipCone.translate(0, 0, l2 * 0.5);
        part(new VB()._push(tipCone, 0, 0, 0, WHITE), mat, s2);
        strands.push({ s1, s2, brx, bry, side: Math.sign(bry) });
      }
      const silkGlow = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.52, 6).rotateX(Math.PI / 2), glowMat(bc, 0.36));
      silkGlow.position.set(0, -0.03, 0.28);
      silkGlow.layers.set(LAYER_FX);
      wRoot.add(silkGlow);
      whiskTail = { root: wRoot, strands, glow: silkGlow, prevW: 0, whipX: 0, whipY: 0 };
    }
    if (L.weapon === "ruyi" && (L.rodStage || 1) >= 4) {
      // 四至六阶神珍形态：六阶鸿蒙升级为双层逆旋混沌紫金星环 + 四颗鸿蒙灵晶，四五阶为金霞雷火神环
      const isHm = (L.rodStage || 1) >= 6;
      rodFx = { rings: [], sparks: [], hongmeng: isHm };
      for (const [zp, scR] of [[-0.47, isHm ? 0.96 : 0.88], [isHm ? 1.04 : 1.01, isHm ? 1.16 : 1.05]]) {
        const gRing = new THREE.Group();
        gRing.position.z = zp;
        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.078 * scR, isHm ? 0.0105 : 0.0085, 6, 18), glowMat(isHm ? 0xffe885 : 0xffe678, 0.94));
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.090 * scR, 0.128 * scR, 18), glowMat(isHm ? 0xc796ff : 0xffae38, 0.76));
        halo.rotation.x = 0.55;
        torus.layers.set(LAYER_FX); halo.layers.set(LAYER_FX);
        gRing.add(torus, halo);
        if (isHm) {
          const outer = new THREE.Mesh(new THREE.TorusGeometry(0.118 * scR, 0.0075, 6, 18), glowMat(0xb678ff, 0.84));
          outer.rotation.y = 0.78; outer.layers.set(LAYER_FX);
          gRing.add(outer);
          rodFx.rings.push({ g: gRing, torus, halo, outer });
        } else {
          rodFx.rings.push({ g: gRing, torus, halo });
        }
        weapon.add(gRing);
      }
      const nSpk = isHm ? 4 : 3;
      for (let s = 0; s < nSpk; s++) {
        const spk = new THREE.Mesh(new THREE.OctahedronGeometry(isHm ? 0.025 : 0.022, 0), glowMat(s % 2 ? (isHm ? 0xd9adff : 0xfff6b8) : (isHm ? 0xffe885 : 0xff9a32), 0.94));
        spk.layers.set(LAYER_FX);
        weapon.add(spk);
        rodFx.sparks.push(spk);
      }
    }
    if (L.special === "qingming" || L.special === "bihai" || L.special === "longhun" || L.special === "duanyue" || L.special === "pojun" || L.special === "shoumen" || L.special === "fensha" || L.special === "xuelian") {
      // 传世神兵常驻器灵微光环（挂 LAYER_FX，随时间呼吸自转）
      specialWeaponFx = new THREE.Group();
      const fxCol = L.special === "qingming" ? 0x56ffe0 : L.special === "bihai" ? 0x82ecff : L.special === "longhun" ? 0x6ef6ff : L.special === "pojun" ? 0xfff0a0 : L.special === "shoumen" ? 0xff9a42 : L.special === "fensha" ? 0xff5a36 : L.special === "xuelian" ? 0xff4f88 : 0xff5228;
      const zp = L.special === "shoumen" ? 1.02 : L.special === "duanyue" ? 0.82 : L.special === "longhun" ? 0.75 : L.special === "pojun" ? 0.68 : (L.special === "fensha" || L.special === "xuelian") ? 0.56 : 0.62;
      const rRing = new THREE.Mesh(new THREE.TorusGeometry(L.special === "longhun" ? 0.115 : L.special === "shoumen" ? 0.086 : 0.072, 0.008, 5, 14), glowMat(fxCol, 0.75));
      rRing.position.z = zp; rRing.layers.set(LAYER_FX);
      const rMote = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), glowMat(0xffffff, 0.9));
      rMote.position.set(0.06, 0, zp); rMote.layers.set(LAYER_FX);
      specialWeaponFx.add(rRing, rMote);
      specialWeaponFx.userData = { ring: rRing, mote: rMote, zp, special: L.special };
      weapon.add(specialWeaponFx);
    }
    if (L.blade && L.weapon !== "bow") {
      const bz = L.weapon === "ruyi" ? ((L.rodStage || 1) >= 6 ? 1.22 : 0.94 + Math.min(4, L.rodStage || 1) * 0.06) : L.special === "licang" ? 1.54 : L.special === "kugu" ? 1.50 : (L.special === "shoumen" || L.weapon === "spear") ? 1.42 : (L.weapon === "greatsaber" || L.weapon === "trident") ? 1.38 : L.special === "pojun" ? 1.08 : L.special === "xuelian" ? 0.96 : L.special === "fensha" ? 0.92 : L.weapon === "mage_staff" ? 0.82 : L.weapon === "whisk" ? 0.72 : 1.02;
      blade = new THREE.Object3D(); blade.position.set(0, 0, bz); weapon.add(blade);
    }
    if (L.weapon === "ruyi" && L.earPin) {
      // 三阶以上如意金箍棒专属：脱战缩成微雕双金箍绣花神针斜别于右耳廓外上方，呼吸流转金芒
      earPin = new THREE.Group();
      earPin.position.set(HW / 2 + 0.025, 0.192, 0.006);
      earPin.rotation.set(-0.34, 0.14, -0.08);
      const pinBody = new THREE.Mesh(
        new VB()
          .cyl(0, 0, 0, 0.0065, 0.0065, 0.072, 0xd8321e, 6, Math.PI / 2, 0, 0)
          .cyl(0, 0, 0.036, 0.0105, 0.0085, 0.024, 0xfff094, 6, Math.PI / 2, 0, 0)
          .cyl(0, 0, -0.036, 0.0085, 0.0105, 0.024, 0xfff094, 6, Math.PI / 2, 0, 0).geo(),
        glowMat(0xffe882, 0.96)
      );
      const pinStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), glowMat(0xfff8c8, 0.88));
      pinStar.position.set(0, 0, 0.05);
      const pinRing = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.034, 12), glowMat(0xffcf48, 0.72));
      pinRing.position.set(0, 0, 0.05);
      pinBody.layers.set(LAYER_FX); pinStar.layers.set(LAYER_FX); pinRing.layers.set(LAYER_FX);
      earPin.add(pinBody, pinStar, pinRing);
      earPin.userData = { pinStar, pinRing };
      head.add(earPin);
      hilt = earPin; // 复用 sheathable 收拔状态机：脱战显示耳畔金针，入战探耳拔出迎风暴涨为长棒
    }
  } else {
    weapon = joint(armR.hand, 0, 0, 0); blade = new THREE.Object3D(); blade.position.set(0, 0, 0.22); weapon.add(blade);
  }
  // 剑鞘：左胯（外移微撇避开长袍宽裙摆）；刀鞘：后背斜挎（与披风平行外叠，避开后脑勺与披风穿插）
  if (L.sheath && L.weapon === "sword") {
    sheath = joint(pelvis, -(w / 2 + 0.115), 0.05, 0.03); sheath.rotation.set(-0.88, -0.14, -0.3);
    part(new VB().box(0, 0, -0.3, 0.075, 0.05, 0.58, L.sheath).box(0, 0, -0.02, 0.085, 0.06, 0.045, GOLD).box(0, 0, -0.57, 0.085, 0.06, 0.04, GOLD).box(0, 0, -0.26, 0.08, 0.055, 0.025, GOLD), mat, sheath);
    hilt = part(new VB().box(0, 0, 0.03, 0.2, 0.055, 0.05, GOLD).box(0, 0, 0.13, 0.045, 0.045, 0.17, 0x3a2a20).box(0, 0, 0.23, 0.06, 0.06, 0.03, GOLD).box(0, -0.07, 0.235, 0.02, 0.12, 0.02, L.ribbon || 0x8a2f25), mat, sheath);
  } else if (L.sheath && (L.weapon === "saber" || L.weapon === "greatsaber")) {
    const gt = L.weapon === "greatsaber", sw = gt ? 0.18 : 0.13, sl = gt ? 0.60 : 0.52;
    const ym = 0.12, yc = ym - sl / 2; // 鞘口统一锚定右肩高度，贴合 Q 版紧凑背身，杜绝擦地与撞头
    const host = cape || chest;
    sheath = joint(host, 0.145, cape ? -0.16 : 0.22, cape ? -0.08 : (-d / 2 - 0.085));
    sheath.rotation.set(cape ? 0 : -0.08, 0, -0.78);
    sheath.userData.onCape = !!cape;
    part(new VB()
      .box(0, yc, 0, sw, sl, 0.052, L.sheath)
      .box(0, ym - 0.02, 0, sw + 0.026, 0.048, 0.062, GOLD)
      .box(0, yc + 0.1, 0, sw + 0.022, 0.038, 0.06, GOLD)
      .box(0, yc - sl / 2 + 0.03, 0, sw * 0.88 + 0.02, 0.06, 0.06, GOLD), mat, sheath);
    hilt = part(new VB()
      .box(0, ym + 0.03, 0, sw + 0.08, 0.058, 0.068, GOLD)
      .box(0, ym + 0.14, 0, 0.064, 0.2, 0.054, 0x3a241c)
      .cyl(0, ym + 0.26, 0, 0.05, 0.05, 0.024, GOLD, 8, Math.PI / 2, 0, 0)
      .box(0.04, ym + 0.29, 0, 0.024, 0.11, 0.024, 0xb82e24, 0, 0, -0.4), mat, sheath);
  }
  const relic = buildRelic(L.relic, mat, body, chest, d);

  // 元气骑士风双层柔和椭圆接触影（外层轻柔大影 + 内层扎实深影，彻底告别悬浮积木感）
  const shadow = new THREE.Group();
  shadow.position.y = 0.03;
  const shOuter = new THREE.Mesh(new THREE.CircleGeometry(0.42 * sc, 12), new THREE.MeshBasicMaterial({ color: 0x101820, transparent: true, opacity: 0.22, depthWrite: false }));
  const shInner = new THREE.Mesh(new THREE.CircleGeometry(0.28 * sc, 12), new THREE.MeshBasicMaterial({ color: 0x0c1218, transparent: true, opacity: 0.36, depthWrite: false }));
  shOuter.rotation.x = shInner.rotation.x = -Math.PI / 2;
  shOuter.scale.set(1.08, 0.84, 1); shInner.scale.set(1.06, 0.82, 1);
  shInner.position.y = 0.004;
  shOuter.layers.set(LAYER_FX); shInner.layers.set(LAYER_FX);
  shadow.add(shOuter, shInner);
  root.add(shadow);

  const A = { root, bodyPivot, body, pelvis, hip: pelvis, torso: chest, chest, head, eyes, mouth, ribbon, hairBack, cape, relic, gourd, gourdGlow, gourdSwords, swordBoxObj, flap, flapR0,
    armL: armL.sh, armR: armR.sh, foreL: armL.el, foreR: armR.el, legL: legL.hip, legR: legR.hip, shinL: legL.knee, shinR: legR.knee,
    weapon, blade, sheath, hilt, earPin, rodFx, whiskTail, leftFingerFx, superArmorFx, offhandSword, specialWeaponFx, shadow, mat, scale: sc, kind, look: L, t: Math.random() * 10, clock: Math.random() * 10, flash: 0, hitFlash: 0,
    handL: armL.hand, handR: armR.hand,
    blink: 1 + Math.random() * 3, drawn: hilt ? 0 : 1, sheathable: !!hilt };
  A.pose = "idle"; A.poseT = 0;
  if (hilt && weapon) weapon.visible = false;
  // noRig 只供头像取景；noSprite 和幽魂不再误伤高清骨骼路径。加载中不展示过渡方块人。
  if (useRig) {
    body.visible = false;
    A.onRigReady = sel => prepareRig(A, bodyMeshes, sel);
    const rig = attachRig3D(A, L, bodyMeshes);
    // city-actors 在构造函数返回后才装配首领头盔、胸甲和魔环。异步时由 buildRig 一并迁移。
    if (rig?.ready && (L.puppet || L.special === "kugu" || kind === "licang" || kind === "blood_lord")) {
      for (const key of ["head", "chest"]) {
        const socket = rig.sockets[key];
        if (socket) A[key].addEventListener("childadded", e => socket.add(e.child));
      }
    }
  } else if (!hd && !L.ghost && !over?.noSprite) attachPixelSprite(A, kind, bodyMeshes);
  return A;
}

const lerp = (a, b, t) => a + (b - a) * t, clamp01 = (v) => Math.max(0, Math.min(1, v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t), easeOut = (t) => 1 - (1 - t) * (1 - t);
const HOLD = { spear: 1, trident: 1, staff: 1, fish_rod: 1, jade_ruyi: 1, array_flag: 1, copper_cane: 1, bow: 1, mage_staff: 1, whisk: 1, hammer: 1, small_hammer: 1, diviner: 1 }; // 常驻右手持物，对话手势只用左手
const isPole = (w) => w === "spear" || w === "trident" || w === "staff" || w === "fish_rod" || w === "array_flag" || w === "copper_cane" || w === "mage_staff" || w === "broom" || w === "hoe" || w === "ruyi";

/* 关节姿态：s* 肩，e* 肘，h* 髋，k 膝；L/R 为左右；wx/wy/wz 为右手兵器三维握角 */
function newPose() { return { spinY: 0, shiftZ: 0, bob: 0, by: 0, lean: 0, brz: 0, brx: 0, tw: 0, cx: 0, cz: 0, hx: 0, hy: 0, hz: 0,
  lsx: 0, lsy: 0, lsz: -0.08, lex: -0.15, lez: 0, rsx: 0, rsy: 0, rsz: 0.08, rex: -0.15, rez: 0,
  lhx: 0, lhz: 0, lk: 0.04, rhx: 0, rhz: 0, rk: 0.04, wx: 0, wy: 0, wz: 0, eye: 1, mouth: 0 }; }
const ARMK = ["lsx", "lsy", "lsz", "lex", "lez", "rsx", "rsy", "rsz", "rex", "rez"];
function mixArms(p, q, k) { if (k <= 0) return; for (const n of ARMK) p[n] = lerp(p[n], q[n], k); p.wx = lerp(p.wx, q.wx, k); p.wy = lerp(p.wy, q.wy, k); p.wz = lerp(p.wz, q.wz, k); }
/** 让右手兵器在身体坐标里指向俯仰角 ang（0 = 正前，负 = 朝上，正 = 朝下） */
const aimW = (p, ang) => { p.wx = ang - (p.rsx + p.rex); };

/** 待机神态（主角全兵种专属正手握持与架势优先走 applyWeaponIdlePose，NPC 保留专属人物神态） */
function demeanor(p, A, T, armed) {
  const L = A.look, br = Math.sin(T * 2) * 0.02;
  A._wFloat = null;
  p.cx = br; p.bob = Math.sin(T * 2) * 0.006;
  if (applyWeaponIdlePose(p, A, T, armed)) return;
  const pose = armed && A.sheathable ? "armed" : L.pose;
  switch (pose) {
    case "relaxed": p.lsz = -0.1; p.rsz = 0.1; p.lex = p.rex = -0.22; p.lsx = 0.04; p.rsx = 0.04; p.hz = Math.sin(T * 0.5) * 0.03; break;
    case "akimbo":                       // 叉腰：掌柜的架势
      p.lsx = 0.25; p.lsz = -0.65; p.lex = -1.75; p.lez = 1.0; p.rsx = 0.25; p.rsz = 0.65; p.rex = -1.75; p.rez = -1.0;
      p.lean = -0.04; p.hz = 0.07 + Math.sin(T * 0.7) * 0.03; p.brz = 0.03; p.lk = 0.12; break;
    case "clasp":                        // 双手拢在身前：腼腆
      p.lsx = -0.2; p.lsz = 0.02; p.lex = -1.05; p.lez = 0.85; p.rsx = -0.2; p.rsz = -0.02; p.rex = -1.05; p.rez = -0.85;
      p.hx = 0.1; p.hz = -0.09 + Math.sin(T * 0.8) * 0.04; p.brz = Math.sin(T * 0.8) * 0.015; break;
    case "guard":                        // 持枪/持锤站岗，右臂微外展避开头侧与肩甲
      p.rsx = -0.22; p.rsz = 0.28; p.rex = -1.05; aimW(p, -Math.PI / 2); p.wy = 0.22; p.lsz = -0.08; p.lex = -0.12; p.lean = -0.05; p.hx = -0.04; break;
    case "cane":                         // 拄杖/拄扫帚/赤铜拐捋须，外展防擦袍
      p.rsx = -0.45; p.rsz = 0.22; p.rex = -0.48; aimW(p, -Math.PI / 2); p.wy = 0.14;
      p.lsx = -0.7; p.lsz = 0.15; p.lex = -1.5 + Math.sin(T * 1.6) * 0.12; p.lez = 0.85; p.hx = -0.14 + Math.sin(T * 0.6) * 0.04; p.hy = Math.sin(T * 0.37) * 0.15; p.lean = L.hunch ? 0.20 : 0.06;
      if (L.hunch) { p.cx += 0.14; p.by -= 0.035; p.lk = 0.22; p.rk = 0.22; }
      break;
    case "array_master":                 // 洁癖阵师沈砚秋：挺拔卓立，右手正执天机青铜阵旗，左手胸前竖天机阵诀
      p.rsx = -0.34; p.rsz = 0.26; p.rex = -0.68; aimW(p, -Math.PI / 2); p.wy = 0.16;
      p.lsx = -0.78 + br * 0.6; p.lsz = 0.16; p.lex = -1.26; p.lez = 0.62;
      p.lean = -0.02; p.hx = -0.04; p.hy = Math.sin(T * 0.45) * 0.08; break;
    case "behind":                       // 负手而立，下巴微抬
      p.lsx = 0.65; p.lsz = 0; p.lex = 0; p.lez = 1.0; p.rsx = 0.65; p.rsz = 0; p.rex = 0; p.rez = -1.0; p.hx = -0.08; p.lean = -0.03; break;
    case "cross":                        // 抱臂
      p.lsx = -0.5; p.lsz = 0.32; p.lex = -1.5; p.lez = 0.55; p.rsx = -0.42; p.rsz = -0.34; p.rex = -1.58; p.rez = -0.6;
      p.hz = -0.06; p.hy = Math.sin(T * 0.4) * 0.1; p.brz = -0.025; p.rk = 0.12; break;
    case "hilt":                         // 左手按剑
      p.lsx = 0.25; p.lsz = -0.45; p.lex = -1.65; p.lez = 0.5; p.rsz = 0.12; p.rex = -0.25; p.brz = 0.025; p.hz = 0.05; p.lk = 0.1; break;
    case "ready":                        // 敌人：持械戒备，膝微屈
      p.lhx = -0.18; p.lk = 0.3; p.rhx = 0.12; p.rk = 0.22; p.by = -0.03;
      p.rsx = -0.42; p.rsz = 0.12; p.rex = -0.55; p.lsx = -0.35; p.lsz = -0.12; p.lex = -0.65;
      if (L.weapon === "bow") { p.rsx = -0.2; p.rex = -0.3; aimW(p, 0); } else { p.rsz = 0.3; aimW(p, -1.05); }
      break;
    case "shoulder":                     // 首领/刀客：外展右肩外后侧扛刀（wy>0 向右外方偏转，彻底避开大头脑壳与宽肩甲）
      p.rsx = -0.48; p.rsz = 0.46; p.rex = -1.25; aimW(p, -2.05); p.wy = 0.42; p.wz = 0.18;
      p.lsz = -0.2; p.lex = -0.3; p.lean = -0.04; p.lhx = -0.1; p.rhx = 0.08; p.hx = -0.05; break;
    case "martial":                      // 体修：沉腰抱拳武道架势
      p.lhx = -0.2; p.lk = 0.32; p.rhx = 0.16; p.rk = 0.24; p.by = -0.035; p.tw = -0.18;
      p.lsx = -0.85; p.lsz = -0.15; p.lex = -1.15; p.lez = 0.25; p.rsx = -0.35; p.rsz = 0.28; p.rex = -1.45; p.rez = -0.35; break;
    case "caster":                       // 法修 / 剑葫：剑指掐诀，右臂外展持杖避免杖头晶核碰道冠
      p.lsx = -0.55; p.lsz = 0.16; p.lex = -1.35; p.lez = 0.65;
      if (L.weapon === "mage_staff") { p.rsx = -0.26; p.rsz = 0.32; p.rex = -0.78; aimW(p, -Math.PI / 2); p.wy = 0.24; }
      else if (L.weapon === "whisk") { p.rsx = -0.45; p.rsz = 0.26; p.rex = -1.12; aimW(p, -0.32); p.wy = 0.2; }
      else { p.rsz = 0.14; p.rex = -0.28; }
      p.hz = Math.sin(T * 0.6) * 0.03; break;
    case "diviner":                      // 卜卦少女阿萤：左手叉腰，右手托紫竹签筒轻摇吉签
      p.lsx = 0.25; p.lsz = -0.64; p.lex = -1.72; p.lez = 0.98;
      p.rsx = -0.52 + Math.sin(T * 4.2) * 0.06; p.rsz = 0.26; p.rex = -1.14 + Math.sin(T * 8.4) * 0.09; aimW(p, -0.35); p.wy = 0.18;
      p.hz = 0.06 + Math.sin(T * 0.8) * 0.04; p.lk = 0.1; break;
    case "apprentice":                   // 天工城学徒石小锤：右手外垂稳握百宝小锤防碰胸，左手腼腆搓围裙边
      p.rsx = -0.24; p.rsz = 0.28; p.rex = -0.62; aimW(p, -0.42); p.wy = 0.2;
      p.lsx = -0.36; p.lsz = 0.05; p.lex = -1.18 + Math.sin(T * 2.2) * 0.06; p.lez = 0.78;
      p.hx = 0.08; p.hz = -0.06 + Math.sin(T * 0.8) * 0.03; p.lean = 0.03; break;
    case "rod_guard":                    // 一二阶长棍常驻待机：沉肩外展斜立长棒于身体右侧安全平面（微 wy 防棒尾内拐）
      p.rsx = -0.34; p.rsz = 0.42; p.rex = -0.86; aimW(p, -1.48); p.wy = 0.08;
      p.lsx = -0.22; p.lsz = -0.18; p.lex = -0.42; p.lhx = -0.08; p.rhx = 0.06; p.lk = 0.12; break;
    case "armed":                        // 拔刀剑/金箍棒在手：向右外侧舒展斜持，零穿头、零穿肩甲、零触地
      if (L.weapon === "ruyi") {
        p.rsx = -0.44; p.rsz = 0.46; p.rex = -0.76; aimW(p, -1.24); p.wy = 0.12; p.wz = 0.1;
        p.lsx = -0.52; p.lsz = -0.22; p.lex = -0.98; p.lez = 0.35; p.lhx = -0.16; p.lk = 0.22; p.rhx = 0.12; p.rk = 0.16;
      } else if (L.weapon === "greatsaber" || L.weapon === "saber") {
        p.rsx = -0.42; p.rsz = 0.44; p.rex = -0.72; aimW(p, -1.08); p.wy = 0.36; p.wz = 0.14;
        p.lsz = -0.22; p.lex = -0.4; p.lhx = -0.12; p.lk = 0.18; p.rhx = 0.08; p.rk = 0.12;
      } else {
        p.rsx = -0.3; p.rsz = 0.34; p.rex = -0.45; aimW(p, 0.48); p.wy = 0.22;
        p.lsz = -0.15; p.lex = -0.35; p.lhx = -0.1; p.lk = 0.15; p.rhx = 0.08; p.rk = 0.1;
      }
      break;
  }
}

/** 每帧姿态。主角 st.attack = { i, n, t, hitAt, motion, weaponId, styleId }，非攻击时为 null。
 *  i 从 0 开始，t 与 hitAt 均为归一化进度；旧角色仍可只传 i、t。
 *  A.driveMotion(p, attack, A) 可按招式覆盖姿态，p.spinY 为弧度，p.shiftZ 为局部前移量。 */
export function animateHumanoid(A, dt, st) {
  const L = A.look, sp = st.speed || 0;
  A.t += dt * (0.6 + sp * 1.4); A.clock += dt;
  const t = A.t, T = A.clock, p = A._p || (A._p = newPose());
  Object.assign(p, newPose());
  let wScaleX = 1, wScaleZ = 1, wPosZ = 0;

  // 收剑 / 拔剑（含三阶以上如意金箍棒自右耳金针抽拔变大）
  if (A.sheathable) {
    const want = st.armed || st.attack || st.cast ? 1 : 0;
    if (st.dead) { /* 倒地时保持原样 */ }
    else if (st.attack) A.drawn = 1;
    else A.drawn = clamp01(A.drawn + (want ? 1 : -1) * dt / (want ? 0.32 : 0.46)); // 归鞘稍慢，留出挽剑花时间
  }
  const sheathing = A._lastDrawn !== undefined && A.drawn < A._lastDrawn;
  A._lastDrawn = A.drawn;
  const armed = A.drawn > 0.5;
  demeanor(p, A, T, armed && A.sheathable);

  // 行走 / 奔跑（全兵种 100% 正手握持疾奔，彻底消除 162° 反手倒提！）
  if (sp > 0.01) {
    if (sp > 0.08) A._wFloat = null;
    const q = newPose(), ph = t * 9, amp = (L.skirt !== "mid" ? 0.62 : 0.85) * sp, sw = Math.sin(ph) * amp;
    q.lsx = -sw * 0.8; q.rsx = sw * 0.8; q.lex = q.rex = -0.3 - 0.35 * sp; q.lsz = -0.1; q.rsz = 0.1;
    const holding = HOLD[L.weapon] || (L.weapon && (!A.sheathable || armed));
    applyWeaponMovePose(q, A, sp, sw, holding);
    mixArms(p, q, clamp01(sp * 2));
    const extraChestLean = holding ? ((L.special === "duanyue" || L.weapon === "greatsaber") ? 0.14 : L.special === "qingming" ? 0.18 : L.weapon === "saber" ? 0.08 : 0) : 0;
    p.lhx = lerp(p.lhx, sw, clamp01(sp * 2)); p.rhx = lerp(p.rhx, -sw, clamp01(sp * 2));
    p.lk = lerp(p.lk, sp * (0.15 + 0.85 * Math.max(0, Math.cos(ph))), clamp01(sp * 2)); p.rk = lerp(p.rk, sp * (0.15 + 0.85 * Math.max(0, -Math.cos(ph))), clamp01(sp * 2));
    // Q 版弹性小蹦跳与活泼摇摆
    p.bob += Math.abs(Math.sin(ph)) * 0.092 * sp;
    p.lean = lerp(p.lean, 0.14 * sp, clamp01(sp * 2)); p.cx += extraChestLean * sp;
    p.tw = lerp(p.tw, Math.sin(ph) * 0.12 * sp, clamp01(sp * 1.5));
    p.brz = lerp(p.brz, Math.sin(ph) * 0.055 * sp, clamp01(sp * 2));
    p.hz *= 1 - sp;
  }

  // 御剑：立于剑上，衣袂向后，手持兵刃一律正手外展平掠身侧，绝不反手倒提或向下插穿飞剑
  if (st.fly) {
    A._wFloat = null;
    const pole = isPole(L.weapon);
    p.lhx = -0.05; p.rhx = 0.14; p.lk = 0.2; p.rk = 0.12; p.lhz = -0.06; p.rhz = 0.06; p.lean = 0.1 + sp * 0.2; p.tw = 0;
    p.lsx = 0.45 + sp * 0.4; p.lsz = -0.4; p.lex = -0.25; p.lez = 0; p.bob = Math.sin(T * 2.2) * 0.03; p.hz = 0;
    p.rsx = 0.45 + sp * 0.4; p.rsz = 0.44; p.rex = -0.25; p.rez = 0;
    applyWeaponFlyPose(p, L, sp, pole);
  }
  // 对话：手势、点头、口型
  if (st.talk) {
    const holdR = HOLD[L.weapon] || (L.weapon === "ruyi" && (!A.sheathable || armed));
    const ph = T * 1.15, side = holdR ? 0 : Math.floor(ph / Math.PI) % 2, k = Math.pow(Math.abs(Math.sin(ph)), 1.5) * (st.speak ? 0.9 : 0.25);
    if (side === 0) { p.lsx = lerp(p.lsx, -0.8, k); p.lsz = lerp(p.lsz, -0.32, k); p.lex = lerp(p.lex, -0.75, k); p.lez = lerp(p.lez, 0, k); }
    else { p.rsx = lerp(p.rsx, -0.8, k); p.rsz = lerp(p.rsz, 0.32, k); p.rex = lerp(p.rex, -0.75, k); p.rez = lerp(p.rez, 0, k); }
    if (L.weapon === "diviner" && st.speak) { p.rex += Math.sin(T * 14) * 0.16; } // 阿萤说话时晃动签筒
    if (st.speak) { p.hx += Math.sin(T * 6) * 0.035; p.mouth = Math.sin(T * 23) > -0.2 ? 0.55 + 0.45 * Math.sin(T * 11) : 0; }
  }
  if (st.look) p.hy += clamp(st.look, -0.95, 0.95);

  // 拔剑 / 拔背刀 / 右耳探取如意金箍棒迎风暴涨动作
  if (A.sheathable && A.drawn > 0 && A.drawn < 1 && !st.attack) {
    const k = Math.sin(A.drawn * Math.PI);
    if (L.weapon === "ruyi") {
      // 右手探至右耳外侧拈针，头微向左倾避让，长棒沿身体右外侧斜前上方迎风暴涨（全程零穿头零穿肩甲）
      p.rsx = lerp(p.rsx, -1.16, k); p.rsz = lerp(p.rsz, 0.68, k); p.rex = lerp(p.rex, -0.58, k);
      p.wx = lerp(p.wx, -1.32 - (p.rsx + p.rex), k); p.wy = lerp(p.wy, 0.12, k);
      p.hz = lerp(p.hz, -0.1, k); p.hy = lerp(p.hy, -0.12, k);
      const u = easeOut(A.drawn);
      const grow = 0.18 + 0.82 * u + Math.sin(A.drawn * Math.PI) * 0.08;
      wScaleX = 0.45 + 0.55 * Math.min(1.06, grow);
      wScaleZ = grow;
      wPosZ = (grow - 1) * 0.28;
    } else if (L.weapon === "saber" || L.weapon === "greatsaber") {
      p.rsx = lerp(p.rsx, -1.95, k); p.rsz = lerp(p.rsz, 0.56, k); p.rex = lerp(p.rex, -1.15, k); p.wy = lerp(p.wy, 0.52, k); p.tw = lerp(p.tw, -0.2, k);
    } else {
      p.rsx = lerp(p.rsx, -0.48, k); p.rsz = lerp(p.rsz, -0.64, k); p.rex = lerp(p.rex, -0.88, k); p.rez = lerp(p.rez, -0.24, k);
      p.wx = lerp(p.wx, 1.18, k); p.wy = lerp(p.wy, -0.16, k); p.tw = lerp(p.tw, 0.25, k);
      if (sheathing) {
        // v2.0 M5 脱战挽剑花：手腕绕剑脊整周翻转一圈后顺势入鞘，腿部微收、身段微拧
        const f = Math.sin(A.drawn * Math.PI * 2);
        p.wz += f * 2.2 * k; p.wy += Math.cos(A.drawn * Math.PI * 2) * 0.5 * k; p.rsx = lerp(p.rsx, -0.9, k * 0.6); p.tw += f * 0.12;
      }
    }
  }

  if (st.sit) {            // 打坐：盘膝、手结印、闭目（贴合 Q 版紧凑下肢高度）
    p.lhx = p.rhx = -1.5; p.lhz = -0.55; p.rhz = 0.55; p.lk = p.rk = 2.3; p.by = -0.25; p.lean = 0.02;
    p.lsx = p.rsx = -0.2; p.lsz = 0.02; p.rsz = -0.02; p.lex = p.rex = -1.05; p.lez = 0.85; p.rez = -0.85; p.eye = 0.12; p.hx = 0.06; p.cx = Math.sin(T * 1.2) * 0.03;
  }
  if (st.aim) {            // 拉弓
    const k = ease(clamp01(st.aim));
    p.rsx = lerp(p.rsx, -1.5, k); p.rex = lerp(p.rex, 0, k); p.wx = lerp(p.wx, 0, k); p.lsx = lerp(p.lsx, -1.3, k); p.lsz = lerp(p.lsz, 0.5, k); p.lex = lerp(p.lex, -1.2, k); p.tw = lerp(0, -0.5, k);
  }
  if (st.cast) {           // 掐诀：左手剑指上举，右手若持长杖/刀剑则向右外侧 wy>0 舒展避开头冠
    const k = Math.sin(clamp01(st.cast) * Math.PI);
    p.lsx = lerp(p.lsx, -2.5, k); p.lsz = lerp(p.lsz, 0.25, k); p.lex = lerp(p.lex, -0.3, k); p.lez = lerp(p.lez, 0, k);
    p.rsx = lerp(p.rsx, -0.38, k); p.rsz = lerp(p.rsz, 0.42, k); p.wy = lerp(p.wy, 0.36, k);
    if (L.weapon === "broom") aimW(p, -1.15);
    p.lean = lerp(p.lean, -0.1, k); p.bob += k * 0.05; p.mouth = Math.max(p.mouth, k * 0.4);
  }
  if (st.attack) {
    // 驱动 56 式独立全身大动态骨骼普攻关键帧（无 SPIRIT_POSES 偷懒映射）
    const wMod = driveWeaponAttack(p, st.attack, A);
    wScaleX = wMod.wScaleX; wScaleZ = wMod.wScaleZ; wPosZ = wMod.wPosZ;
  }
  if (st.dash) {           // 6 大可进阶身法专属骨骼闪避姿态：踏风、旋雪、迷踪、霸体铁山撞、血影折跃、奔雷腾空
    A._wFloat = null;
    const k = Math.sin(clamp01(st.dash) * Math.PI);
    applyWeaponDashPose(p, L, k, isPole(L.weapon), st.dashStyle, st.dash);
  }
  if (st.hurt) {
    const k = clamp01(st.hurt);
    const pole = isPole(L.weapon);
    p.lean = lerp(p.lean, -0.42, k); p.hx -= 0.24 * k; p.lsz -= 0.48 * k; p.rsz += 0.54 * k; p.lex -= 0.45 * k;
    p.rex = L.weapon ? Math.max(-0.82, p.rex + 0.15 * k) : (p.rex - 0.45 * k);
    if (L.weapon) p.wy += (pole ? 0.08 : 0.32) * k;
    p.eye = Math.min(p.eye, 1 - 0.7 * k); p.mouth = Math.max(p.mouth, 0.7 * k);
  }
  if (st.dead) {           // 后仰倒地
    const k = easeOut(clamp01(st.dead));
    p.brx = -1.5 * k; p.by = lerp(p.by, 0.1, k); p.lsz = lerp(p.lsz, -1.2, k); p.rsz = lerp(p.rsz, 1.2, k); p.lex = lerp(p.lex, -0.2, k); p.rex = lerp(p.rex, -0.2, k);
    p.lhx = lerp(p.lhx, 0.2, k); p.rhx = lerp(p.rhx, -0.15, k); p.lk = lerp(p.lk, 0.1, k); p.rk = lerp(p.rk, 0.3, k); p.lean = 0; p.bob = 0; p.tw = 0; p.eye = lerp(1, 0.12, k); p.mouth = 0.35 * k; p.hx = 0; p.hy = lerp(p.hy, 0.4, k);
  }
  // 眨眼
  A.blink -= dt;
  if (A.blink < 0) { p.eye = Math.min(p.eye, 0.12); if (A.blink < -0.12) A.blink = 1.8 + Math.random() * 3.5; }

  // 动作层按 motion 和 hitAt 驱动整身。旋转用连续弧度，位移沿角色局部前向，不改变逻辑坐标。
  if (st.attack) A.driveMotion?.(p, st.attack, A);
  const sc = A.scale;
  const rigOn = !!(A.rig && A.rig.ready), busy = !!(st.attack || st.cast || st.dash);
  A.bodyPivot.rotation.y = p.spinY;
  A.bodyPivot.position.z = p.shiftZ * sc;
  // 真 3D 骨骼角色：髋部起伏/打坐下沉交给 Blender 动画层，只在武打时叠加半幅程序化蹲身，并关闭 Q 版压扁回弹
  A.body.position.y = rigOn ? (busy ? (p.bob + p.by) * sc * 0.5 : st.dead ? p.by * sc : 0) : (p.bob + p.by) * sc;
  // 元气骑士风弹性压扁回弹（Squash & Stretch）：奔跑蹦跳时蹬踏微压扁、腾空微拉长，待机轻柔呼吸
  let sqY = 1;
  if (!rigOn && !st.dead && !st.sit && !st.fly) {
    if (sp > 0.04 && !st.attack) {
      sqY = 1 + Math.sin(t * 18 - 0.7) * 0.068 * Math.min(1, sp);
    } else if (!st.attack) {
      sqY = 1 + Math.sin(T * 2.4) * 0.015;
    }
  }
  const sqXZ = 1 / Math.sqrt(sqY);
  A.body.scale.set(sc * sqXZ, sc * sqY, sc * sqXZ);
  if (A.shadow) {
    const shS = st.dead ? 1.15 : Math.max(0.76, 1 - Math.max(0, p.bob) * 1.45);
    A.shadow.scale.setScalar(shS);
  }
  const leanK = rigOn && A.rig.isHero && !busy && !st.fly && !st.dead ? 0 : 1;
  A.body.rotation.set(p.brx + p.lean * leanK, 0, p.brz * leanK);
  A.pelvis.rotation.set(0, p.tw * 0.3, 0);
  A.chest.rotation.set(p.cx, p.tw, p.cz);
  A.head.rotation.set(p.hx - p.lean * 0.6, p.hy - p.tw * 0.5 + Math.sin(T * 0.7) * 0.05 * (1 - sp) * (st.talk ? 0.3 : 1), p.hz);
  A.armL.rotation.set(p.lsx, p.lsy, p.lsz); A.foreL.rotation.set(p.lex, 0, p.lez);
  A.armR.rotation.set(p.rsx, p.rsy, p.rsz); A.foreR.rotation.set(p.rex, 0, p.rez);
  A.legL.rotation.set(p.lhx, 0, p.lhz); A.shinL.rotation.x = p.lk;
  A.legR.rotation.set(p.rhx, 0, p.rhz); A.shinR.rotation.x = p.rk;
  if (A.weapon) {
    const wyv = p.wy || 0;
    if (A._wFloat && !st.sit && !st.dead && !st.attack && sp <= 0.08 && A.weapon.parent) {
      // 沧溟龙魂杖专属入战/常驻驭杖仙姿：先完整同步祖先与手臂世界矩阵，再将神杖精准锚定在身体右前侧悬浮呼吸
      const wf = A._wFloat;
      A.body.updateWorldMatrix(true, true);
      _wFloatPos.set(wf.x, 0.86 + wf.y, wf.z).applyMatrix4(A.body.matrixWorld);
      A.weapon.parent.worldToLocal(_wFloatPos);
      A.weapon.position.copy(_wFloatPos);
      _wFloatEuler.set(wf.rx, wf.ry, wf.rz);
      _wFloatQuat.setFromEuler(_wFloatEuler).premultiply(A.body.getWorldQuaternion(_wBodyQuat));
      A.weapon.quaternion.copy(A.weapon.parent.getWorldQuaternion(_wHandQuat).invert().multiply(_wFloatQuat));
    } else {
      // 恢复普通握持时同步由欧拉角刷新四元数
      A.weapon.position.set(
        Math.sin(wyv) * wPosZ,
        -Math.cos(wyv) * Math.sin(p.wx) * wPosZ,
        Math.cos(wyv) * Math.cos(p.wx) * wPosZ
      );
      A.weapon.rotation.set(p.wx, wyv, p.wz);
    }
    A.weapon.scale.set(wScaleX, wScaleX, wScaleZ);
    const qmSheathed = !!(st.attack && st.attack.motion === "qm_sheath_detonate" && st.attack.t >= 0.28 && A.hilt);
    if (st.sit || qmSheathed) {
      // 打坐入定或青冥幽影剑第五式「归鞘弹格引爆冥蚀」时剑身入鞘、显露鞘口剑柄！
      A.weapon.visible = false;
      if (A.hilt) A.hilt.visible = true;
    } else if (A.sheathable) {
      const showW = A.earPin ? A.drawn > 0.36 : armed;
      A.weapon.visible = showW;
      A.hilt.visible = !showW;
    } else {
      A.weapon.visible = true;
    }
  }
  if (A.earPin && A.earPin.visible && A.earPin.userData.pinRing) {
    // 藏于右耳廓的如意绣花金针：呼吸流光与星芒微转
    const pulse = 0.86 + Math.sin(T * 4.4) * 0.24;
    A.earPin.userData.pinRing.scale.setScalar(pulse);
    A.earPin.userData.pinRing.rotation.z = T * 2.2;
    A.earPin.userData.pinStar.rotation.z = -T * 3.1;
    A.earPin.userData.pinStar.scale.setScalar(0.9 + Math.sin(T * 6.2) * 0.18);
  }
  if (A.rodFx && A.weapon && A.weapon.visible) {
    // 四阶齐天·如意金箍棒：棒首棒尾双层金霞神环正交自转 + 雷火金芒微晶螺旋游走
    A.rodFx.rings.forEach((rg, idx) => {
      const dir = idx === 0 ? -1 : 1;
      rg.torus.rotation.x = Math.sin(T * 2.4 + idx) * 0.35;
      rg.torus.rotation.y = Math.cos(T * 2.1 + idx) * 0.35;
      rg.halo.rotation.z = T * 3.2 * dir;
      if (rg.outer) {
        rg.outer.rotation.x = -T * 2.8 * dir;
        rg.outer.rotation.z = Math.cos(T * 2.0 + idx) * 0.45;
      }
      rg.g.scale.setScalar(0.94 + Math.sin(T * 4.8 + idx * 1.7) * 0.08);
    });
    A.rodFx.sparks.forEach((spk, idx) => {
      const ph = T * 3.6 + idx * 2.094;
      const u = 0.5 + 0.5 * Math.sin(T * 1.9 + idx * 1.7);
      spk.position.set(Math.cos(ph) * 0.078, Math.sin(ph) * 0.078, -0.44 + u * 1.48);
      spk.rotation.set(ph, ph * 0.7, 0);
    });
  }
  if (A.sheath) {
    if (L.weapon === "sword") A.sheath.rotation.set(st.sit ? -0.14 : -0.88, -0.14, -0.3);
    else if (L.weapon === "saber" || L.weapon === "greatsaber") {
      const rz = st.sit ? -1.16 : -0.78; // 盘膝打坐时背刀顺势横斜收平，防止长鞘尾端戳地
      if (A.sheath.userData.onCape) {
        A.sheath.position.y = st.sit ? -0.12 : -0.16;
        A.sheath.rotation.set(0, 0, rz);
      } else {
        A.sheath.position.y = st.sit ? 0.28 : 0.22;
        A.sheath.rotation.set(st.sit ? -0.06 : -0.08, 0, rz);
      }
    }
  }
  if (A.eyes) A.eyes.scale.y = Math.max(0.12, p.eye);
  if (A.mouth) A.mouth.scale.y = 1 + p.mouth * 1.8;
  if (A.flap) {
    const legFwd = Math.min(0, Math.min(p.lhx, p.rhx));
    const liftMul = legFwd < -0.55 ? 1.12 : 0.85; // 高抬鞭腿时前摆动态大角掀开，杜绝穿长袍下摆
    A.flap.rotation.x = A.flapR0 + legFwd * liftMul;
    A.flap.rotation.z = (p.rhz || 0) * 0.28;
  }
  const dash = st.dash ? Math.sin(clamp01(st.dash) * Math.PI) : 0;
  const atkRhythm = st.attack ? Math.sin(clamp01(st.attack.t) * Math.PI) : 0;
  if (A.ribbon) A.ribbon.rotation.set(0.15 + sp * 0.9 + p.lean * 0.6 + dash + atkRhythm * 0.38 + Math.sin(T * 3.1) * 0.07, 0, Math.sin(T * 1.7 + atkRhythm * 2.5) * (0.1 + atkRhythm * 0.14));
  if (A.hairBack) A.hairBack.rotation.set(sp * 0.3 + dash * 0.5 + atkRhythm * 0.18 + Math.max(0, p.hx - p.lean * 0.6) * 0.9 + Math.max(0, p.lean) * 0.4, 0, 0);
  if (A.cape) A.cape.rotation.set(st.sit ? 0.58 : ((A.cape.userData.backOffset || 0.08) + sp * 0.52 + dash * 0.65 + atkRhythm * 0.28 + Math.sin(T * 2.4) * 0.04), 0, Math.sin(T * 1.6) * 0.03 + p.tw * 0.12);
  if (A.whiskTail && A.weapon && A.weapon.visible) {
    // 太清拂尘柔顺万千银丝：根据挥舞速度/角位移产生弹性滞后甩尾与扇形飘洒
    const wt = A.whiskTail;
    const curW = p.rsz + p.tw * 0.7 + (p.wy || 0) * 0.5;
    const vel = clamp((curW - wt.prevW) / Math.max(0.016, dt), -14, 14);
    wt.prevW = curW;
    wt.whipY = lerp(wt.whipY, clamp(-vel * 0.075, -0.78, 0.78), Math.min(1, dt * 11));
    wt.whipX = lerp(wt.whipX, clamp(0.18 + sp * 0.32 + atkRhythm * 0.42, -0.2, 0.95), Math.min(1, dt * 9));
    const fanOpen = 1 + atkRhythm * 0.85 + Math.abs(wt.whipY) * 0.55;
    const flutter = Math.sin(T * 6.5) * 0.05;
    for (let idx = 0; idx < wt.strands.length; idx++) {
      const s = wt.strands[idx];
      const sway = Math.sin(T * 5.2 + idx * 0.95) * (0.045 + atkRhythm * 0.07);
      s.s1.rotation.set(s.brx * fanOpen + wt.whipX * 0.45 + sway, s.bry * fanOpen + wt.whipY * 0.72, flutter);
      s.s2.rotation.set(wt.whipX * 0.65 + sway * 1.3, wt.whipY * 0.95 + s.side * atkRhythm * 0.22, -flutter);
    }
    wt.glow.material.opacity = 0.22 + atkRhythm * 0.45 + Math.abs(wt.whipY) * 0.2;
    wt.glow.scale.set(1 + atkRhythm * 0.55, 1 + atkRhythm * 0.35, 1 + atkRhythm * 0.25);
  }
  if (A.offhandSword) {
    // 青冥幽影剑左手幽青魂火副剑：战斗戒备或出招双刀流交剪时凝现，第五式归鞘弹格时消散归鞘
    const qmSheathing = !!(st.attack && st.attack.motion === "qm_sheath_detonate" && st.attack.t >= 0.24);
    const showOff = !st.sit && !st.dead && !qmSheathing && (st.armed || st.attack || st.cast);
    A.offhandSword.visible = !!showOff;
    if (showOff) {
      const atkK = st.attack ? Math.sin(clamp01(st.attack.t) * Math.PI) : 0;
      A.offhandSword.rotation.set(0.32 - atkK * 0.25, -0.18, 0.12);
      A.offhandSword.material.opacity = 0.56 + atkK * 0.36 + Math.sin(T * 8) * 0.08;
    }
  }
  if (A.specialWeaponFx && A.weapon && A.weapon.visible) {
    const sf = A.specialWeaponFx.userData;
    sf.ring.rotation.set(Math.sin(T * 2.6) * 0.45, Math.cos(T * 2.1) * 0.45, T * 3.2);
    const ph = T * 4.2;
    sf.mote.position.set(Math.cos(ph) * 0.085, Math.sin(ph) * 0.085, sf.zp + Math.sin(T * 2.8) * 0.14);
  }
  if (A.swordBoxObj) {
    // 无涯三十六剑匣：主角佩匣时待机顶盖微启、双肩两柄小金剑吞吐寒芒；第 4 段孔雀开屏时匣盖全敞！
    const sb = A.swordBoxObj;
    const isPeacock = !!(st.attack && st.attack.motion === "wy_levitate_peacock");
    const idleAjar = sb.hoverSwords ? 0.34 : 0;
    const wantOpen = (!st.sit && !st.dead && (st.attack || st.cast)) ? (isPeacock ? 1.28 : 1) : (st.armed && !st.sit && !st.dead ? 0.62 : (!st.sit && !st.dead ? idleAjar : 0));
    sb.open = lerp(sb.open, wantOpen, Math.min(1, dt * 10));
    sb.lid.rotation.x = -sb.open * 0.78;
    sb.glow.rotation.z = T * (1.4 + sb.open * 4.2);
    sb.glow.scale.setScalar(0.92 + sb.open * 0.26 + Math.sin(T * 5) * 0.06);
    if (sb.hoverSwords) {
      const showH = !st.sit && !st.dead;
      sb.hoverSwords.visible = showH;
      if (showH) {
        const atkBoost = st.attack ? Math.sin(clamp01(st.attack.t) * Math.PI) : 0;
        sb.hoverSwords.children.forEach((sw, idx) => {
          const sx = idx === 0 ? -1 : 1;
          const spread = isPeacock ? 0.24 * atkBoost : 0.05 * atkBoost;
          sw.position.set(
            sx * (0.40 + spread),
            1.28 + Math.sin(T * 3.4 + idx * 2.2) * 0.055 + atkBoost * 0.14,
            -0.04 + Math.cos(T * 2.6 + idx * 1.8) * 0.03
          );
          sw.rotation.set(-0.42 + atkBoost * 0.45, sx * 0.22, sx * (-0.18 - spread * 0.8));
          sw.material.opacity = 0.78 + Math.sin(T * 6 + idx * 1.9) * 0.16;
        });
      }
    }
  }
  if (A.leftFingerFx) {
    // 左手剑指灵芒：养剑葫/剑修/三十六剑匣发招或掐诀时璀璨绽放，待机时收敛
    const lf = A.leftFingerFx.userData;
    const active = !!(st.cast || (st.attack && (L.swordBox || L.atkStyle === "gourd" || L.atkStyle === "sword" || L.atkStyle === "sb_bihai")));
    const kGlow = st.attack ? Math.sin(clamp01(st.attack.t) * Math.PI) : (st.cast ? Math.sin(clamp01(st.cast) * Math.PI) : 0);
    const show = active && kGlow > 0.06 && !st.sit && !st.dead;
    lf.core.visible = lf.aura.visible = lf.ring.visible = show;
    if (show) {
      const sc = 0.7 + kGlow * 0.85;
      lf.core.scale.setScalar(sc); lf.core.rotation.set(T * 5, T * 7, 0);
      lf.aura.scale.setScalar(sc * (1 + Math.sin(T * 18) * 0.14));
      lf.ring.scale.setScalar(sc * 1.15); lf.ring.rotation.z = T * 6.5;
    }
  }
  if (A.gourd && A.gourdGlow) {
    // 养剑葫芦出招共鸣微震 + 葫口吐霞光表现
    const br = A.gourd.userData.baseRot || [0.14, -0.18, 0.46];
    const resonate = (st.attack && L.atkStyle === "gourd") ? Math.sin(clamp01(st.attack.t) * Math.PI) : (st.cast ? 0.65 : 0);
    A.gourd.rotation.set(
      br[0] + Math.sin(T * 26) * 0.08 * resonate,
      br[1] + Math.cos(T * 22) * 0.07 * resonate,
      br[2] + Math.sin(T * 30) * 0.1 * resonate
    );
    const gg = A.gourdGlow.userData;
    const showG = !st.sit && !st.dead && (resonate > 0.05 || st.armed);
    A.gourdGlow.visible = showG;
    if (showG) {
      const pulse = resonate > 0.05 ? (0.9 + resonate * 1.15) : (0.45 + Math.sin(T * 3.4) * 0.12);
      gg.core.scale.setScalar(pulse); gg.core.rotation.y = T * 4.5;
      gg.ring.scale.setScalar(pulse * 1.1); gg.ring.rotation.z = -T * 3.8;
      gg.plume.visible = resonate > 0.1;
      if (gg.plume.visible) { gg.plume.scale.set(0.8 + resonate * 0.9, 0.7 + resonate * 1.5, 0.8 + resonate * 0.9); gg.plume.rotation.y = T * 7; }
    }
  }
  if (A.superArmorFx) {
    // 刀修挥刀霸体暗金/赤焰罡气护身轮廓
    const onSA = !!st.superArmor && !st.dead && !st.sit;
    A.superArmorFx.visible = onSA;
    if (onSA) {
      const sa = A.superArmorFx.userData;
      const pulse = 0.96 + Math.sin(T * 18) * 0.06;
      A.superArmorFx.scale.set(pulse, 1, pulse);
      sa.r1.rotation.z = T * 6.5; sa.r2.rotation.z = -T * 8.2;
      sa.r1.position.y = -0.35 + ((T * 1.4) % 0.8);
      sa.r2.position.y = -0.15 + (((T * 1.4) + 0.4) % 0.8);
    }
  }
  if (A.gourdSwords) {
    const show = !!(st.armed || st.attack || st.cast) && !st.sit && !st.dead;
    A.gourdSwords.visible = show;
    const atkPitch = (st.attack && L.atkStyle === "gourd") ? Math.sin(clamp01(st.attack.t) * Math.PI) * 0.42 : 0;
    if (show) A.gourdSwords.children.forEach((m, idx) => {
      const baseY = idx === 2 ? 1.48 : 1.18;
      const yaw = idx === 0 ? 0.16 : idx === 1 ? -0.16 : 0;
      m.position.y = baseY + Math.sin(T * 3.2 + idx * 2.1) * 0.065 + atkPitch * 0.16;
      m.rotation.set(-0.22 + atkPitch + Math.sin(T * 2.4 + idx) * 0.07, yaw, Math.sin(T * 2 + idx) * 0.08);
    });
  }
  if (A.relic) {
    const R = A.relic;
    if (R.kind === "orb") {
      R.g.position.set(Math.cos(T * 1.8) * 0.48, 1.05 + Math.sin(T * 3.1) * 0.07, Math.sin(T * 1.8) * 0.48);
      R.core.rotation.y = T * 2.5;
      if (R.ringA) R.ringA.rotation.z = T * 3.8;
      if (R.ringB) R.ringB.rotation.y = -T * 3.2;
    } else if (R.kind === "disc") {
      R.g.position.y = 0.9 + Math.sin(T * 2.2) * 0.05;
      R.plate.rotation.y = T * 1.1;
      if (R.inner) R.inner.rotation.y = -T * 2.2;
      R.ring.rotation.z = -T * 1.8;
    } else if (R.kind === "seal") {
      R.g.position.y = 1.16 + Math.sin(T * 2.6) * 0.06; R.g.rotation.y = Math.sin(T * 1.2) * 0.35; R.halo.rotation.z = T * 1.5;
    } else if (R.kind === "mirror") {
      R.g.position.y = 1.26 + Math.sin(T * 2.0) * 0.05; R.halo.rotation.z = T * 1.1;
    } else if (R.kind === "banner") {
      R.cloth.rotation.z = Math.sin(T * 2.8) * 0.11 + sp * 0.25;
      R.cloth.rotation.x = sp * 0.22 + Math.cos(T * 2.1) * 0.05;
    } else if (R.kind === "jade") {
      R.g.position.y = 0.84 + Math.sin(T * 2.6) * 0.045; R.g.rotation.y = Math.sin(T * 1.4) * 0.45;
      if (R.halo) R.halo.rotation.z = T * 1.2;
    } else if (R.kind === "qingyun_seal") {
      R.g.position.y = 1.24 + Math.sin(T * 2.4) * 0.06;
      if (R.sealMesh) R.sealMesh.rotation.y = T * 0.95;
      if (R.halo) R.halo.rotation.z = -T * 1.6;
      if (R.ringGold) R.ringGold.rotation.z = T * 2.2;
    } else if (R.kind === "ziwei_seal") {
      R.g.position.y = 1.24 + Math.sin(T * 2.3) * 0.06;
      if (R.sealMesh) R.sealMesh.rotation.y = T * 0.85;
      if (R.starOrb) { R.starOrb.rotation.y = -T * 2.4; R.starOrb.scale.setScalar(0.92 + Math.sin(T * 4.8) * 0.14); }
      if (R.ringPurple) R.ringPurple.rotation.z = T * 2.1;
      if (R.ringGold) R.ringGold.rotation.z = -T * 2.6;
      if (R.halo) R.halo.rotation.z = T * 1.4;
    } else if (R.kind === "red_luan") {
      R.g.position.y = 0.88 + Math.sin(T * 2.5) * 0.05;
      R.g.rotation.y = Math.sin(T * 1.3) * 0.42;
      if (R.tassel) { R.tassel.rotation.z = Math.sin(T * 3.4) * 0.14 + sp * 0.22; R.tassel.rotation.x = sp * 0.24; }
      if (R.orb) { R.orb.rotation.y = T * 2.2; R.orb.scale.setScalar(0.9 + Math.sin(T * 5.2) * 0.15); }
      if (R.halo) R.halo.rotation.z = T * 1.3;
      if (R.goldRing) R.goldRing.rotation.y = -T * 2.1;
    }
  }
  if (A.dharmaWheel) {
    // 血影魔君专属：背后悬浮自转九幽血莲魔环与二阶段万魂血日法相轮
    const dw = A.dharmaWheel;
    dw.wheel.rotation.z = T * 0.92;
    dw.halo.rotation.z = -T * 1.5;
    if (dw.phase2 && dw.phase2.visible) {
      dw.phase2.rotation.z = -T * 2.4;
      dw.phase2.scale.setScalar(1.0 + Math.sin(T * 6.0) * 0.07);
    }
  }
  // 60ms 干脆受击纯白高光闪帧（同时支持新 hitFlash 与旧 flash 驱动）
  if (A.hitFlash > 0) {
    A.hitFlash = Math.max(0, A.hitFlash - dt);
    A.mat.emissive.setRGB(1.38, 1.38, 1.38);
  } else if (A.flash > 0) {
    A.flash = Math.max(0, A.flash - dt * 6);
    const w = A.flash > 0.35 ? 1.32 : A.flash * 2.1;
    A.mat.emissive.setRGB(w, w, w);
  } else if (A.mat.emissive.r || A.mat.emissive.g || A.mat.emissive.b) {
    A.mat.emissive.setScalar(0);
  }
  if (A.pixelSprite) updatePixelSprite(A, st, t, sp);
  if (A.rig) updateRig(A, st, dt);
}

/* ---------- 四足：狼 ---------- */
/** variant：false 野狼 / true 或 "alpha" 狼王 / "corrupt" 噬灵狼（黑潮侵蚀）/ "rat" 偷药灵鼠（同一套骨架缩小） */
export function makeWolf(variant = false) {
  const alpha = variant === true || variant === "alpha", corrupt = variant === "corrupt", rat = variant === "rat";
  const fox = variant === "fox", tiger = variant === "tiger", leo = variant === "leopard";      // 灵兽：赤焰幼狐 / 白虎幼崽 / 雷豹
  const mat = makeActorMat(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pal = fox ? [0xe0773a, 0xb4532a, 0xfaeee0, 0x2a1c14, 0.52] : tiger ? [0xf4f2ec, 0x2a2a30, 0xffffff, 0x4aa8ff, 0.55] : leo ? [0xd8b048, 0x4a2a7a, 0xf4e6b8, 0xc890ff, 0.56] : rat ? [0x8a7a6a, 0x6a5a4c, 0xd8c8b8, 0xff5a5a, 0.5] : corrupt ? [0x3a3048, 0x1e1828, 0x6a5a80, 0xc87aff, 1.12] : alpha ? [0x4a4f5a, 0x2a2e36, 0xb4b8c0, 0xff5a3a, 1.4] : [0x8a7f70, 0x5c544a, 0xd2c6b0, 0xf2c84a, 1];
  const [fur, back, belly, eye, sc] = pal, paw = rat ? 0xe0a0a0 : 0x2a2520;
  body.scale.setScalar(sc);
  const torso = joint(body, 0, 0.5, 0);
  const tv = new VB().box(0, 0.02, -0.06, 0.3, 0.28, 0.6, fur).box(0, 0.04, 0.2, 0.36, 0.34, 0.3, fur)
    .box(0, 0.165, -0.04, 0.24, 0.06, 0.64, back).box(0, 0.19, 0.18, 0.3, 0.06, 0.24, back)
    .box(0, -0.11, -0.02, 0.24, 0.07, 0.56, belly).box(0, -0.04, 0.34, 0.24, 0.22, 0.06, belly);
  if (alpha) {
    tv.box(0, 0.2, 0.26, 0.42, 0.22, 0.24, back).box(-0.2, 0.06, 0.26, 0.06, 0.26, 0.22, back).box(0.2, 0.06, 0.26, 0.06, 0.26, 0.22, back);
    for (let i = 0; i < 4; i++) tv.box(0, 0.24 - i * 0.012, 0.1 - i * 0.14, 0.07, 0.08, 0.1, back, -0.4);
    tv.box(0.08, 0.05, 0.36, 0.08, 0.06, 0.02, belly);
  }
  if (corrupt) for (let i = 0; i < 5; i++) tv.box(i % 2 ? 0.06 : -0.06, 0.25, 0.22 - i * 0.14, 0.05, 0.15, 0.05, 0x9a6aff, -0.3, 0, i % 2 ? -0.3 : 0.3);     // 背上的黑潮晶刺
  if (rat) torso.scale.set(1.1, 1.15, 0.95);
  if (tiger) for (let i = 0; i < 4; i++) tv.box(0, 0.12, 0.22 - i * 0.16, 0.34, 0.08, 0.04, back);                                   // 虎纹
  if (leo) for (let i = 0; i < 6; i++) tv.box(i % 2 ? 0.12 : -0.12, 0.1 + (i % 3) * 0.03, 0.25 - i * 0.1, 0.06, 0.06, 0.06, back);   // 豹斑（带雷光的紫斑）
  part(tv, mat, torso, 0, 0, 0, "so");
  // 颈 → 头 → 下颌
  const neck = joint(torso, 0, 0.12, 0.3);
  part(new VB().box(0, 0.06, 0.06, 0.22, 0.24, 0.22, fur, -0.55).box(0, 0.1, 0.0, 0.18, 0.1, 0.2, back, -0.55).box(0, -0.03, 0.1, 0.18, 0.12, 0.14, belly, -0.3), mat, neck, 0, 0, 0, "o");
  const head = joint(neck, 0, 0.16, 0.14); head.scale.setScalar(1.36);
  const hv = new VB().box(0, 0.02, 0.06, 0.28, 0.24, 0.24, fur).box(0, 0.12, 0.04, 0.24, 0.05, 0.2, back)
    .box(0, -0.02, 0.27, 0.16, 0.1, 0.2, fur).box(0, 0.035, 0.26, 0.1, 0.03, 0.18, back).box(0, 0.0, 0.372, 0.075, 0.05, 0.03, INK)
    .box(0, -0.08, 0.29, 0.12, 0.02, 0.02, WHITE)
    .box(-0.14, -0.04, 0.1, 0.04, 0.12, 0.14, belly).box(0.14, -0.04, 0.1, 0.04, 0.12, 0.14, belly)
    .box(-0.075, 0.055, 0.182, 0.064, 0.044, 0.01, eye).box(0.075, 0.055, 0.182, 0.064, 0.044, 0.01, eye)
    .box(-0.066, 0.066, 0.189, 0.02, 0.02, 0.005, WHITE).box(0.084, 0.066, 0.189, 0.02, 0.02, 0.005, WHITE)
    .box(-0.075, 0.085, 0.183, 0.07, 0.02, 0.012, back, 0, 0, -0.35).box(0.075, 0.085, 0.183, 0.07, 0.02, 0.012, back, 0, 0, 0.35);
  if (rat) hv.box(-0.13, 0.2, 0.02, 0.16, 0.16, 0.03, 0xd09a9a).box(0.13, 0.2, 0.02, 0.16, 0.16, 0.03, 0xd09a9a).box(0, 0.0, 0.372, 0.06, 0.05, 0.03, 0xff8a9a);   // 圆耳、粉鼻
  else hv.cone(-0.085, 0.21, 0.02, 0.065, 0.15, back, 4, Math.PI / 4).cone(0.085, 0.21, 0.02, 0.065, 0.15, back, 4, Math.PI / 4);
  if (alpha) hv.box(0.07, 0.07, 0.186, 0.02, 0.12, 0.006, 0xd8c8c0, 0, 0, 0.3);
  part(hv, mat, head, 0, 0, 0, "so");
  const jaw = joint(head, 0, -0.075, 0.18);
  part(new VB().box(0, -0.02, 0.08, 0.14, 0.04, 0.18, fur).box(0, 0.003, 0.08, 0.11, 0.01, 0.15, 0x7a2a26).box(0, 0.012, 0.15, 0.1, 0.02, 0.02, WHITE).box(0, -0.035, 0.03, 0.12, 0.03, 0.1, belly), mat, jaw);
  // 尾巴三节
  const t1 = joint(torso, 0, 0.12, -0.35), t2 = joint(t1, 0, 0, -0.18), t3 = joint(t2, 0, 0, -0.18);
  if (rat) t1.scale.set(0.35, 0.35, 1.5);                  // 老鼠尾巴：细长
  if (fox) t1.scale.set(1.5, 1.5, 1.15);                    // 狐尾蓬松
  part(new VB().box(0, 0, -0.09, 0.11, 0.11, 0.2, fur).box(0, 0.05, -0.09, 0.08, 0.03, 0.18, back), mat, t1);
  part(new VB().box(0, 0, -0.09, 0.13, 0.13, 0.2, fur).box(0, 0.06, -0.09, 0.09, 0.03, 0.18, back), mat, t2);
  part(new VB().box(0, 0, -0.07, 0.1, 0.1, 0.16, fur).box(0, 0, -0.16, 0.07, 0.07, 0.05, alpha ? back : belly), mat, t3);
  // 腿：两节 + 爪
  const legs = [[-0.12, 0.24, 1], [0.12, 0.24, 1], [-0.12, -0.27, 0], [0.12, -0.27, 0]].map(([x, z, front]) => {
    const hip = joint(torso, x, -0.02, z);
    part(front ? new VB().box(0, -0.1, 0, 0.11, 0.22, 0.13, fur) : new VB().box(0, -0.09, -0.01, 0.13, 0.24, 0.17, fur).box(0, 0.0, -0.01, 0.135, 0.06, 0.175, back), mat, hip, 0, 0, 0, "o");
    const knee = joint(hip, 0, -0.2, front ? 0 : -0.01);
    part(new VB().box(0, -0.11, 0, 0.08, 0.22, 0.09, front ? fur : back).box(0, -0.24, 0.03, 0.11, 0.05, 0.14, paw), mat, knee);
    return { hip, knee, front };
  });
  const shadow = new THREE.Group();
  shadow.position.y = 0.03;
  const shO = new THREE.Mesh(new THREE.CircleGeometry(0.52 * sc, 12), new THREE.MeshBasicMaterial({ color: 0x101820, transparent: true, opacity: 0.22, depthWrite: false }));
  const shI = new THREE.Mesh(new THREE.CircleGeometry(0.36 * sc, 12), new THREE.MeshBasicMaterial({ color: 0x0c1218, transparent: true, opacity: 0.36, depthWrite: false }));
  shO.rotation.x = shI.rotation.x = -Math.PI / 2; shI.position.y = 0.004;
  shO.layers.set(LAYER_FX); shI.layers.set(LAYER_FX);
  shadow.add(shO, shI); root.add(shadow);
  const wolfBodyMeshes = [];
  body.traverse((o) => { if (o.isMesh) wolfBodyMeshes.push(o); });
  const A = { root, body, torso, neck, head, jaw, tail: [t1, t2, t3], legs, shadow, mat, scale: sc, kind: rat ? "rat" : "wolf", t: Math.random() * 10, clock: Math.random() * 10, flash: 0, hitFlash: 0 };
  // v2.0 M4：高清 3D 下妖兽/灵兽换装为 Blender 16 骨四足蒙皮骨架（灵鼠体型差异大，保留程序化多关节身体）
  if (getGfxStyle() === "hd") { if (!rat) attachBeastRig(A, { fur, furback: back, belly, eyeCol: eye }, wolfBodyMeshes); }
  else if (!alpha && !corrupt && !rat && !fox && !tiger && !leo) {
    attachPixelSprite(A, "wolf", wolfBodyMeshes);
  }
  return A;
}
export function animateWolf(A, dt, st) {
  A.t += dt * (0.5 + (st.speed || 0) * 1.6); A.clock += dt;
  const t = A.t, T = A.clock, sp = st.speed || 0, ph = t * 11;
  let y = Math.abs(Math.sin(ph)) * 0.05 * sp + Math.sin(T * 2.2) * 0.006, rx = 0, rz = 0, nx = -0.15 + Math.sin(ph * 2) * 0.05 * sp, hx = 0.1, jaw = sp > 0.5 ? 0.12 + Math.sin(T * 9) * 0.06 : 0.02;
  // 对角小跑：左前 + 右后 / 右前 + 左后
  const sw = Math.sin(ph) * 0.62 * sp, liftA = Math.max(0, -Math.cos(ph)) * sp, liftB = Math.max(0, Math.cos(ph)) * sp;
  const leg = [[sw, liftA], [-sw, liftB], [-sw, liftB], [sw, liftA]];
  const hipX = [0, 0, -0.18, -0.18], kneeX = [0, 0, 0.32, 0.32];
  for (let i = 0; i < 4; i++) { const L = A.legs[i]; hipX[i] += leg[i][0]; kneeX[i] += L.front ? leg[i][1] * 1.1 : -leg[i][1] * 0.7; }
  let tail = [-0.85 + sp * 0.55, -0.25, -0.15], wag = Math.sin(T * 4) * 0.22;
  if (sp < 0.1) {          // 待机：偶尔低头嗅地
    const sn = clamp01((Math.sin(T * 0.55) - 0.6) * 3);
    nx += sn * 0.55; hx += sn * 0.3; jaw = 0.02 + sn * 0.05 * Math.max(0, Math.sin(T * 14));
  }
  if (st.wind) {           // 蓄势：伏低、龇牙、尾巴绷直
    const k = clamp01(st.wind);
    y -= 0.1 * k; rx = 0.12 * k; nx = lerp(nx, 0.2, k); hx = lerp(hx, 0.15, k); jaw = lerp(jaw, 0.38, k); tail = [lerp(tail[0], -0.15, k), lerp(tail[1], -0.05, k), 0]; wag *= 1 - k;
    for (let i = 0; i < 4; i++) { hipX[i] = lerp(hipX[i], A.legs[i].front ? -0.25 : -0.5, k); kneeX[i] = lerp(kneeX[i], A.legs[i].front ? 0.5 : 0.75, k); }
  }
  if (st.attack) {         // 扑咬
    const k = Math.sin(clamp01(st.attack.t) * Math.PI);
    y += 0.34 * k; rx = -0.4 * k; nx = lerp(nx, -0.35, k); hx = lerp(hx, -0.2, k); jaw = lerp(jaw, 0.8, k); tail = [-0.1, 0, 0];
    hipX[0] = hipX[1] = -1.0 * k; kneeX[0] = kneeX[1] = 0.3 * k; hipX[2] = hipX[3] = 0.9 * k; kneeX[2] = kneeX[3] = 0.1;
  }
  if (st.hurt) { const k = clamp01(st.hurt); rx = -0.25 * k; jaw = Math.max(jaw, 0.45 * k); }
  if (st.dead) { const k = easeOut(clamp01(st.dead)); rz = 1.5 * k; y = lerp(y, 0.12, k); jaw = 0.35 * k; tail = [lerp(tail[0], -0.1, k), 0, 0]; wag = 0; for (let i = 0; i < 4; i++) { hipX[i] = lerp(hipX[i], A.legs[i].front ? -0.3 : 0.3, k); kneeX[i] = lerp(kneeX[i], 0.2, k); } }
  A.body.position.y = y * A.scale; A.body.rotation.set(rx, 0, rz);
  // 妖兽弹性跑动压扁回弹
  const wSq = (!st.dead && sp > 0.05) ? (1 + Math.sin(ph * 2 - 0.6) * 0.06 * Math.min(1, sp)) : 1;
  const wXZ = 1 / Math.sqrt(wSq);
  A.body.scale.set(A.scale * wXZ, A.scale * wSq, A.scale * wXZ);
  A.neck.rotation.x = nx; A.head.rotation.x = hx; A.jaw.rotation.x = jaw;
  A.tail[0].rotation.set(tail[0], wag, 0); A.tail[1].rotation.set(tail[1], wag * 0.8, 0); A.tail[2].rotation.set(tail[2], wag * 0.6, 0);
  for (let i = 0; i < 4; i++) { A.legs[i].hip.rotation.x = hipX[i]; A.legs[i].knee.rotation.x = kneeX[i]; }
  if (A.hitFlash > 0) {
    A.hitFlash = Math.max(0, A.hitFlash - dt);
    A.mat.emissive.setRGB(1.38, 1.38, 1.38);
  } else if (A.flash > 0) {
    A.flash = Math.max(0, A.flash - dt * 6);
    const w = A.flash > 0.35 ? 1.32 : A.flash * 2.1;
    A.mat.emissive.setRGB(w, w, w);
  } else if (A.mat.emissive.r || A.mat.emissive.g || A.mat.emissive.b) {
    A.mat.emissive.setScalar(0);
  }
  updatePixelSprite(A, st, t, sp);
  if (A.rig) updateBeastRig(A);
}

/* ---------- 御剑飞行用的飞剑（平放，剑尖朝 +z） ---------- */
export function makeFlyingSword(blade = 0xcfe6f2) {
  const g = new THREE.Group();
  const m = new VB().box(0, 0, 0.1, 0.16, 0.035, 1.25, blade).box(0, 0.012, 0.1, 0.05, 0.03, 1.2, 0xffffff).box(0, 0, 0.78, 0.09, 0.035, 0.12, blade)
    .box(0, 0, -0.56, 0.42, 0.06, 0.08, GOLD).box(0, 0, -0.74, 0.07, 0.07, 0.3, 0x3a2a20).box(0, 0, -0.9, 0.1, 0.1, 0.05, GOLD).mesh(makeActorMat(), false);
  g.add(m);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.9), glowMat(0x9fdcff, 0.45)); glow.rotation.x = -Math.PI / 2; glow.position.y = -0.05; glow.layers.set(LAYER_FX); g.add(glow);
  g.userData.glow = glow;
  return g;
}

/* ---------- 遮挡剪影 ---------- */
// 0 留给场景，1 留给主角。其余角色轮用 2～254；只在挂接时处理，不逐帧遍历。
let nextStencil = 2;
const stencilOwner = new WeakMap(), localParts = new WeakSet();
function bindPartMaterial(mat, owner) {
  if (!mat || mat.transparent || !mat.depthWrite) return mat;
  if (owner.materials.has(mat)) return owner.materials.get(mat);
  // 躯干与 2.5D 像素精灵均使用角色独占材质，直接复用不克隆，确保受击闪白与帧切 uniforms 引用不断裂
  if (localParts.has(mat) && mat.stencilRef === owner.ref) return mat;
  const ownBody = (mat === owner.body || mat === owner.spriteMat || mat.userData.rigOwned) && mat !== vcMat && !mat.userData.sharedMat && !localParts.has(mat);
  const local = ownBody ? mat : mat.clone();
  delete local.userData.sharedMat;
  local.stencilWrite = true; local.stencilRef = owner.ref;
  local.stencilFunc = THREE.AlwaysStencilFunc; local.stencilZPass = THREE.ReplaceStencilOp;
  owner.materials.set(mat, local); localParts.add(local);
  return local;
}

function onPartAdded(event) {
  // 首领附件可能已由前一个监听器转挂骨骼；Three 会复用并清空 childadded 事件。
  if (event.child) bindPart(event.child, stencilOwner.get(event.target));
}

function bindPart(node, owner) {
  if (node.userData.isAnimeOutline || node.userData.isSilhouette || stencilOwner.get(node) === owner) return;
  stencilOwner.set(node, owner);
  // 子节点事件不冒泡：手腕、背饰挂点以及换装后重新挂接的飞剑都要继承归属。
  node.addEventListener("childadded", onPartAdded);
  if (node.isMesh) {
    const mat = node.material;
    node.material = Array.isArray(mat) ? mat.map(m => bindPartMaterial(m, owner)) : bindPartMaterial(mat, owner);
    if (node.material !== mat) delete node.userData.sharedMat;
    // 场景先写深度，所有角色再写最近片元的身份，最后统一画剪影。
    node.renderOrder = 2;
    if (node.userData.sil && !(node.isSkinnedMesh && (!node.visible || node.material.transparent))) {
      let proxy = node.children.find(c => c.userData.isSilhouette);
      const isSp = !!node.userData.isPixelSprite;
      const pMat = isSp ? createSpriteSilhouetteMat(node, owner.silMat.color, owner.ref) : owner.silMat;
      if (!proxy) {
        if (node.isSkinnedMesh) {
          // 蒙皮部件：剪影代理共用母骨架和包围球，树后/墙后透出的人形轮廓随动作实时变形
          proxy = new THREE.SkinnedMesh(node.geometry, pMat);
          proxy.bindMode = node.bindMode;
          proxy.bind(node.skeleton, node.bindMatrix);
          if (node.morphTargetInfluences) proxy.morphTargetInfluences = node.morphTargetInfluences;
          proxy.boundingSphere = node.boundingSphere;
          proxy.frustumCulled = node.frustumCulled;
        } else proxy = new THREE.Mesh(node.geometry, pMat);
        proxy.userData.isSilhouette = proxy.userData.sharedGeo = true;
        proxy.renderOrder = 3; proxy.layers.set(LAYER_FX);
        if (isSp) {
          const refMat = owner.silMat;
          proxy.onBeforeRender = () => { pMat.stencilWrite = refMat.stencilWrite; };
        }
        node.add(proxy);
      } else {
        proxy.material = pMat;
      }
    }
  }
  for (const child of node.children) bindPart(child, owner);
}

export function addSilhouette(A, color, ref) {
  if (ref == null) { ref = nextStencil; nextStencil = nextStencil === 254 ? 2 : nextStencil + 1; }
  const silMat = new THREE.MeshBasicMaterial({
    color, depthFunc: THREE.GreaterDepth, depthWrite: false,
    stencilWrite: true, stencilWriteMask: 0, stencilRef: ref, stencilFunc: THREE.NotEqualStencilFunc,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1
  });
  const owner = { ref, body: A.mat, spriteMat: A.pixelSprite?.mat || null, materials: new WeakMap(), silMat };
  A.mat = bindPartMaterial(A.mat, owner);
  bindPart(A.root, owner);
}

/* ---------- 可采集的灵草与三阶差异化矿脉 ---------- */
/** kind：默认青灵草；"red" 赤阳草；"iron" 凡铁矿；"copper" 赤铜矿；"iceiron" 寒冰铁 */
export function makeHerb(kind) {
  const g = new THREE.Group();
  if (kind === "iron" || kind === "copper" || kind === "iceiron") {
    const v = new VB();
    if (kind === "iron") {
      // 凡铁矿：敦实黑岩母石 + 裸露冷银铁矿厚棱块与金属断面
      v.blob(-0.08, 0.12, 0.04, 0.26, 0x484644, 0.55).blob(0.14, 0.1, -0.06, 0.21, 0x5c5854, 0.5)
        .box(-0.09, 0.27, 0.02, 0.21, 0.28, 0.19, 0x5c6470, 0.22, 0.35, 0.24)
        .box(0.11, 0.24, -0.05, 0.18, 0.24, 0.17, 0x7c8694, -0.25, 0.55, -0.22)
        .box(0.01, 0.34, 0.06, 0.15, 0.26, 0.14, 0xb8c6d4, 0.14, -0.25, -0.12);
      g.add(v.mesh());
      const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowMat(0xd6e4f2, 0.85)); bud.position.y = 0.54; bud.layers.set(LAYER_FX); g.add(bud);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.37, 14), glowMat(0xc8d8e8, 0.42)); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04; halo.layers.set(LAYER_FX); g.add(halo);
      g.userData = { bud, halo };
    } else if (kind === "copper") {
      // 赤铜矿：赭褐母岩 + 斜簇赤金铜晶柱 + 翠绿孔雀石伴生矿斑
      v.blob(-0.06, 0.12, 0.02, 0.27, 0x5c3e30, 0.52).blob(0.15, 0.1, -0.08, 0.2, 0x4a3228, 0.48)
        .blob(-0.16, 0.17, 0.12, 0.09, 0x3ea87a, 0.6).blob(0.17, 0.15, 0.09, 0.075, 0x4ec48e, 0.6)
        .cyl(-0.08, 0.31, 0.02, 0.065, 0.095, 0.42, 0xb84e30, 6, 0.22, 0.2, 0.32)
        .cyl(0.09, 0.28, -0.05, 0.055, 0.085, 0.38, 0xd86b42, 6, -0.24, 0.4, -0.3)
        .cyl(0.01, 0.38, 0.05, 0.05, 0.082, 0.46, 0xf08c55, 6, 0.1, 0.1, -0.08)
        .cone(0.02, 0.62, 0.04, 0.052, 0.12, 0xffbe88, 6);
      g.add(v.mesh());
      const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat(0xffa870, 0.9)); bud.position.y = 0.62; bud.layers.set(LAYER_FX); g.add(bud);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.39, 14), glowMat(0xff9a62, 0.48)); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04; halo.layers.set(LAYER_FX); g.add(halo);
      g.userData = { bud, halo };
    } else {
      // 二阶寒冰铁：覆雪寒岩座 + 五根高耸剔透六棱冰晶尖锥簇
      v.blob(0, 0.11, 0, 0.29, 0x5c7288, 0.46).blob(-0.14, 0.13, 0.1, 0.16, 0xd8ecf8, 0.45)
        .cyl(0, 0.38, 0, 0.072, 0.098, 0.56, 0x5aa8e6, 6, 0.06, 0.2, -0.05).cone(0.02, 0.73, -0.02, 0.072, 0.18, 0xdff6ff, 6)
        .cyl(-0.13, 0.3, 0.05, 0.056, 0.078, 0.44, 0x3f82bf, 6, 0.18, 0, 0.36).cone(-0.21, 0.54, 0.09, 0.056, 0.14, 0xb8ecff, 6)
        .cyl(0.13, 0.29, -0.04, 0.054, 0.075, 0.42, 0x74c2f8, 6, -0.18, 0, -0.38).cone(0.21, 0.52, -0.08, 0.054, 0.14, 0xe8fbff, 6)
        .cyl(0.05, 0.24, 0.13, 0.045, 0.062, 0.32, 0x4b94d4, 6, 0.38, 0, -0.16)
        .cyl(-0.06, 0.23, -0.13, 0.044, 0.06, 0.3, 0x8cd4ff, 6, -0.36, 0, 0.18);
      g.add(v.mesh());
      const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat(0xc8f2ff, 0.94)); bud.position.y = 0.72; bud.layers.set(LAYER_FX); g.add(bud);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.43, 16), glowMat(0x9be6ff, 0.55)); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04; halo.layers.set(LAYER_FX); g.add(halo);
      g.userData = { bud, halo };
    }
    return g;
  }
  const red = kind === "red", gc = red ? 0xffb07a : 0x9ff2c8;
  const m = new VB().boxB(0, 0, 0, 0.05, 0.28, 0.05, red ? 0x7a6a3a : 0x4f9a55).box(-0.1, 0.16, 0, 0.18, 0.04, 0.1, red ? 0xb8552f : 0x5fb866, 0, 0, 0.5).box(0.1, 0.2, 0, 0.18, 0.04, 0.1, red ? 0xb8552f : 0x5fb866, 0, 0, -0.5).box(0, 0.14, 0.1, 0.1, 0.04, 0.18, red ? 0xd0703a : 0x6fca78, 0.5).mesh();
  g.add(m);
  const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), glowMat(gc, 0.95)); bud.position.y = 0.4; bud.layers.set(LAYER_FX); g.add(bud);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 12), glowMat(gc, 0.5)); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04; halo.layers.set(LAYER_FX); g.add(halo);
  g.userData = { bud, halo };
  return g;
}
/* ---------- 宝箱 ---------- */
export function makeChest() {
  const g = new THREE.Group();
  g.add(new VB().boxB(0, 0, 0, 0.8, 0.4, 0.52, 0x7a4a2c).boxB(0, 0.14, 0, 0.84, 0.08, 0.56, 0xcaa23a).box(0, 0.2, 0.27, 0.12, 0.14, 0.04, 0xe9c95a).mesh());
  const lid = new THREE.Group(); lid.position.set(0, 0.4, -0.26);
  lid.add(new VB().box(0, 0.09, 0.26, 0.8, 0.18, 0.52, 0x8a5634).box(0, 0.09, 0.26, 0.84, 0.06, 0.56, 0xcaa23a).mesh());
  g.add(lid); g.userData = { lid };
  return g;
}
