import { addForgeXp } from "./ziwei-bonus.js";
import { LINES } from "./ch3-lines.js";
// 成长型本命神兵 · 「如意金箍棒」（棍道流派 rod）与原作核心角色【阿萤】【石小锤】第 1、2 章早期游历线。
// 每次升阶同步蜕变三大维度：① 3D 武器外观（含三阶起脱战缩成金针藏于右耳）；② 分阶普攻连段与出招实时伸长；③ 专属 Q/E 主动神通。
import { THREE, VB, makeActorMat, glowMat, LAYER_FX } from "./gfx.js";
import { ITEMS, bagCount, bagAdd, svgSlotIcon, coinIcon } from "./items.js";
import { buildGiantRuyiCoreGeo } from "./ruyi-meshes.js";

import { apeStrike, flameLane, apeArray } from "./ruyi-hunyuan.js";
import { HONGMENG, breakRealm, nineSeals } from "./gear-ch5.js";
import { repeat, strip, within } from "./combat-shapes.js";
import { rnd, angDiff } from "./runtime.js";
const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

/* ---------- 棍道各阶专属技能栏矢量图标 ---------- */
const ROD_ICONS = {
  atk1: mkSvg(`<line x1="22" y1="106" x2="104" y2="24" stroke="#484e58" stroke-width="14" stroke-linecap="round"/><line x1="22" y1="106" x2="36" y2="92" stroke="#9e7448" stroke-width="17" stroke-linecap="round"/><line x1="90" y1="38" x2="104" y2="24" stroke="#9e7448" stroke-width="17" stroke-linecap="round"/>`),
  atk2: mkSvg(`<path d="M24,88 A48,48 0 0,1 96,28" fill="none" stroke="#ffb25c" stroke-width="7" stroke-dasharray="18 10"/><line x1="22" y1="106" x2="104" y2="24" stroke="#a8281e" stroke-width="14" stroke-linecap="round"/><line x1="22" y1="106" x2="36" y2="92" stroke="#e0b34a" stroke-width="18" stroke-linecap="round"/><line x1="90" y1="38" x2="104" y2="24" stroke="#e0b34a" stroke-width="18" stroke-linecap="round"/>`),
  atk3: mkSvg(`<circle cx="64" cy="64" r="46" fill="none" stroke="#ffe066" stroke-width="5" stroke-dasharray="14 10"/><line x1="16" y1="112" x2="112" y2="16" stroke="#c82418" stroke-width="16" stroke-linecap="round"/><line x1="16" y1="112" x2="34" y2="94" stroke="#ffd858" stroke-width="21" stroke-linecap="round"/><line x1="94" y1="34" x2="112" y2="16" stroke="#ffd858" stroke-width="21" stroke-linecap="round"/><circle cx="64" cy="64" r="7" fill="#fff6c4"/>`),
  q1:   mkSvg(`<line x1="64" y1="14" x2="64" y2="96" stroke="#fff5e6" stroke-width="14" stroke-linecap="round"/><line x1="64" y1="14" x2="64" y2="32" stroke="#caa23a" stroke-width="18" stroke-linecap="round"/><path d="M26,104 L50,90 L64,108 L78,90 L102,104" fill="none" stroke="#e0b34a" stroke-width="8" stroke-linecap="round"/>`),
  q2:   mkSvg(`<path d="M22,92 C48,38 82,36 108,22" fill="none" stroke="#ffb25c" stroke-width="12" stroke-linecap="round"/><path d="M30,106 C58,64 84,56 108,42" fill="none" stroke="#fff5e6" stroke-width="8" stroke-linecap="round"/><circle cx="96" cy="28" r="11" fill="#e0b34a"/>`),
  q3:   mkSvg(`<polygon points="116,12 96,46 82,32" fill="#fff6c4"/><line x1="14" y1="114" x2="102" y2="26" stroke="#c82418" stroke-width="18" stroke-linecap="round"/><line x1="78" y1="50" x2="104" y2="24" stroke="#ffd858" stroke-width="23" stroke-linecap="round"/><line x1="14" y1="114" x2="30" y2="98" stroke="#ffd858" stroke-width="21" stroke-linecap="round"/>`),
  e1:   mkSvg(`<ellipse cx="64" cy="68" rx="48" ry="24" fill="none" stroke="#e0b34a" stroke-width="11"/><line x1="24" y1="84" x2="104" y2="48" stroke="#fff5e6" stroke-width="10" stroke-linecap="round"/>`),
  e2:   mkSvg(`<circle cx="64" cy="64" r="42" fill="none" stroke="#ffb25c" stroke-width="12" stroke-dasharray="52 16"/><circle cx="64" cy="64" r="24" fill="none" stroke="#fff5e6" stroke-width="7" stroke-dasharray="32 14"/><line x1="26" y1="102" x2="102" y2="26" stroke="#e0b34a" stroke-width="10" stroke-linecap="round"/>`),
  e3:   mkSvg(`<rect x="52" y="10" width="24" height="84" rx="8" fill="#c82418" stroke="#1c1816" stroke-width="5"/><rect x="48" y="10" width="32" height="18" rx="4" fill="#ffd858"/><rect x="48" y="76" width="32" height="18" rx="4" fill="#ffd858"/><path d="M14,108 Q64,82 114,108" fill="none" stroke="#fff6c4" stroke-width="10" stroke-linecap="round"/>`),
  atk5: mkSvg(`<circle cx="64" cy="64" r="46" fill="none" stroke="#ff7a24" stroke-width="7" stroke-dasharray="18 8"/><line x1="16" y1="112" x2="112" y2="16" stroke="#9e1812" stroke-width="18" stroke-linecap="round"/><path d="M30,98 Q52,60 98,30" fill="none" stroke="#ff9428" stroke-width="8" stroke-linecap="round"/><line x1="16" y1="112" x2="34" y2="94" stroke="#ffe46b" stroke-width="22" stroke-linecap="round"/><line x1="94" y1="34" x2="112" y2="16" stroke="#ffe46b" stroke-width="22" stroke-linecap="round"/><circle cx="64" cy="64" r="9" fill="#fff6c4"/>`),
  q5:   mkSvg(`<path d="M18,110 C42,88 74,56 106,22" fill="none" stroke="#ff5e1a" stroke-width="26" stroke-linecap="round" opacity=".55"/><polygon points="118,10 96,46 82,32" fill="#fff6c4" stroke="#1c1816" stroke-width="4"/><line x1="14" y1="114" x2="102" y2="26" stroke="#c82418" stroke-width="18" stroke-linecap="round"/><line x1="78" y1="50" x2="104" y2="24" stroke="#ffe46b" stroke-width="23" stroke-linecap="round"/><line x1="14" y1="114" x2="30" y2="98" stroke="#ffe46b" stroke-width="21" stroke-linecap="round"/>`),
  e5:   mkSvg(`<ellipse cx="64" cy="106" rx="48" ry="12" fill="#521612" stroke="#1c1816" stroke-width="5"/><rect x="22" y="26" width="16" height="68" rx="5" transform="rotate(-14 30 60)" fill="#ff7824" stroke="#1c1816" stroke-width="4.5"/><rect x="90" y="26" width="16" height="68" rx="5" transform="rotate(14 98 60)" fill="#ff7824" stroke="#1c1816" stroke-width="4.5"/><rect x="52" y="12" width="24" height="84" rx="7" fill="#c82418" stroke="#1c1816" stroke-width="5.5"/><rect x="48" y="12" width="32" height="16" rx="4" fill="#ffe46b"/><rect x="48" y="80" width="32" height="16" rx="4" fill="#ffe46b"/>`)
};

/* ---------- 六阶实装成长表 ---------- */
export const RUYI_STAGES = {
  1: {
    stage: 1, tier: 1, mapName: "第一章 · 青云镇",
    n: "乌铁定海杆", short: "铁棍",
    atk: 11, hp: 32, mp: 0, def: 0.05, crit: 0, spd: 0, proc: null,
    d: "【一阶成长神兵】自锁龙瀑寒潭拔出的乌黑铁杆，重逾百斤。随各章奇物淬炼可不断蜕变外观、动作与神通。",
    styleName: "棍修·定海", styleDesc: "两式沉猛重杵：横抡重扫，垫步迎头重捣。",
    look: { weapon: "ruyi", rodStage: 1, earPin: 0, blade: 0xd8c29d, sheath: null, pose: "rod_guard", atkStyle: "rod1" },
    atkIc: ROD_ICONS.atk1,
    atkFrames: [
      { motion: "iron_heavy_sweep", comboWin: 1.35, dur: .48, hit: .23, range: 2.55, arc: 2.12, mul: 1.63, lunge: 3.8, kb: 4.2 },
      { motion: "iron_overhead_crush", dur: .64, hit: .32, range: 2.9, arc: 1.55, mul: 2.27, lunge: 5.5, kb: 7.5 }
    ],
    q: { n: "当头棒喝", lb: "棒喝", mp: 12, cd: 2.6, ic: ROD_ICONS.q1, d: "踏步直捣闷头重劈，打断蓄力并眩晕前方敌人" },
    e: { n: "横扫千军", lb: "横扫", mp: 24, cd: 8.5, ic: ROD_ICONS.e1, d: "双手抡杆 360° 怒扫四方，震退群敌并破甲" },
    nextCost: { coin: 80, mats: [["ruyi_mat1", 1], ["copper", 2]], clue: "【赤阳地火精】产自青云镇西北矿场深处赤火岩缝，或击败南坡劫修首领厉坤。" }
  },
  2: {
    stage: 2, tier: 2, mapName: "第一章满阶 · 地火洗锈",
    n: "赤铜盘龙棒", short: "盘龙",
    atk: 21, hp: 58, mp: 16, def: 0.07, crit: 0.08, spd: 0.03, proc: null,
    d: "【二阶成长神兵】洗去千年黑锈露出暗朱棒胎与双兽金箍。普攻化为旋腕棍花连环扫，暴击 +8%。",
    styleName: "棍修·盘龙", styleDesc: "四式盘龙：挑棍、盖棍、旋风连扫、伸长直捅龙牙刺。",
    look: { weapon: "ruyi", rodStage: 2, earPin: 0, blade: 0xffb25c, sheath: null, pose: "rod_guard", atkStyle: "rod2" },
    atkIc: ROD_ICONS.atk2,
    atkFrames: [
      { motion: "rod_up", dur: .26, hit: .10, range: 2.5, arc: 1.6, mul: 1.03, lunge: 3.8, kb: 3.2 },
      { motion: "rod_down", dur: .31, hit: .14, range: 2.75, arc: 1.7, mul: 1.25, lunge: 4, kb: 4.4 },
      { motion: "rod_spin360", dur: .43, hit: .12, range: 3, arc: Math.PI, mul: .61, hits: 3, lunge: 1.6, kb: 4 },
      { motion: "rod_extend_thrust", dur: .47, hit: .21, range: 4.65, width: .82, mul: 2.28, lunge: 4.6, kb: 8.2 }
    ],
    q: { n: "翻江搅海", lb: "搅海", mp: 14, cd: 2.8, ic: ROD_ICONS.q2, d: "旋棍疾突五米，双段赤金棍罡卷击并破甲沿途敌群" },
    e: { n: "盘龙旋风", lb: "旋风", mp: 26, cd: 8.5, ic: ROD_ICONS.e2, d: "化作移动黄金棍轮风暴连扫四段，期间减伤五成半" },
    nextCost: { coin: 200, mats: [["ruyi_mat2", 1], ["iceiron", 2]], clue: "【剑冢龙煞金髓】产自第二章青云山后山剑冢东侧古陨裂隙，或击败试炼林铁甲傀儡。" }
  },
  3: {
    stage: 3, tier: 2, mapName: "第二章觉醒 · 青云剑冢",
    n: "如意金箍棒", short: "如意",
    atk: 30, hp: 90, mp: 34, def: 0.10, crit: 0.13, spd: 0.05, proc: "ruyi",
    d: "【三阶本命神兵】两端龙凤金箍璀璨，脱战化金针藏于右耳！普攻可迎风暴涨化擎天巨柱，暴击 +13%。",
    styleName: "棍修·如意神通", styleDesc: "脱战藏耳；反扫、舞花连击、撑杆飞踢、旋扫八荒，终式巨棒裂地！",
    look: { weapon: "ruyi", rodStage: 3, earPin: 1, blade: 0xffe066, sheath: null, pose: "relaxed", atkStyle: "rod3" },
    atkIc: ROD_ICONS.atk3,
    atkFrames: [
      { motion: "ruyi_sweep", dur: .30, hit: .11, range: 2.85, arc: 2.15, mul: 1.32, lunge: 4, kb: 3.4 },
      { motion: "ruyi_flurry", dur: .33, hit: .10, range: 3.1, arc: 1.9, mul: .52, hits: 3, lunge: 3.8, kb: 3.5 },
      { motion: "ruyi_vault", dur: .35, hit: .17, range: 3.25, arc: 1.4, mul: 1.54, lunge: 6, kb: 5 },
      { motion: "ruyi_spin360", dur: .39, hit: .16, range: 3.55, arc: Math.PI, mul: 1.98, lunge: 2.6, kb: 5.8 },
      { motion: "ruyi_pillar_smash", dur: .59, hit: .29, range: 3.95, arc: 2.1, mul: 3.1, lunge: 5.8, kb: 9.5 }
    ],
    q: { n: "如意破天", lb: "破天", mp: 15, cd: 3.0, ic: ROD_ICONS.q3, d: "金箍棒瞬间向前伸长八米半横贯战场，破甲击飞并眩晕整条直线敌群" },
    e: { n: "乾坤一棒", lb: "乾坤", mp: 30, cd: 9.0, ic: ROD_ICONS.e3, d: "腾空无敌擎巨化金箍棒泰山压顶轰炸全场，并引发金霞二段雷震" },
    nextCost: { coin: 360, mats: [["ruyi_mat3", 1], ["iceiron", 3], ["core2", 1]], clue: "【定海神珍铁髓】筑基习得御剑后，飞往第三章东海·望潮镇海中灵礁北侧礁隙可寻获。" }
  },
  4: {
    stage: 4, tier: 3, mapName: "第三章初探 · 东海归源",
    n: "齐天·如意金箍棒", short: "齐天",
    atk: 39, hp: 128, mp: 52, def: 0.13, crit: 0.16, spd: 0.07, proc: "ruyi_max",
    d: "【四阶觉醒神兵】融东海同源神铁真髓，棒端悬金霞神环。普攻重劈追击破浪金罡，暴击 +16%，移速 +7%。",
    styleName: "棍修·齐天真境", styleDesc: "神铁归源，金霞绕箍；五式大圣神通，巨棒裂地再追破浪金罡！",
    look: { weapon: "ruyi", rodStage: 4, earPin: 1, blade: 0xfff299, sheath: null, pose: "relaxed", atkStyle: "rod3" },
    atkIc: ROD_ICONS.atk3,
    atkFrames: [
      { motion: "ruyi_sweep", dur: .28, hit: .10, range: 3, arc: 2.22, mul: 1.47, lunge: 4.2, kb: 3.6 },
      { motion: "ruyi_flurry", dur: .32, hit: .10, range: 3.35, arc: 2, mul: .59, hits: 3, lunge: 4, kb: 3.8 },
      { motion: "ruyi_vault", dur: .33, hit: .16, range: 3.45, arc: 1.5, mul: 1.72, lunge: 6.2, kb: 5.4 },
      { motion: "ruyi_spin360", dur: .38, hit: .15, range: 3.8, arc: Math.PI, mul: 2.16, lunge: 3, kb: 6.2 },
      { motion: "ruyi_pillar_smash", dur: .56, hit: .27, range: 4.2, arc: 2.25, mul: 3.5, lunge: 6, kb: 10.5 }
    ],
    q: { n: "齐天·如意破天", lb: "破天", mp: 15, cd: 2.8, ic: ROD_ICONS.q3, d: "紫金巨棒暴涨九米二贯通天地，巨额破甲眩晕并附带金雷灼震" },
    e: { n: "齐天·乾坤一棒", lb: "齐天", mp: 30, cd: 8.8, ic: ROD_ICONS.e3, d: "法天象地一棒轰碎八方，并引三道黄金天雷柱追剿残敌" },
    nextCost: { coin: 680, mats: [["ruyi_mat4",1],["star_iron",2]], clue: "携三千年地心火髓与星陨铁，在天工城地火总炉找石小锤。火髓可自赤焰裂谷斩炎魔·焚心或采集地火眼取得。" }
  },
  5: {
    stage: 5, tier: 4, mapName: "第四章 · 天工城地火总炉",
    n: "混元·如意金箍棒", short: "混元",
    atk: 54, hp: 185, mp: 75, def: .16, crit: .2, spd: .09, proc: "ruyi_hunyuan",
    d: "【五阶混元神兵】赤金龙鳞流火，盘龙金焰绕箍。第三、五式有毫毛分身侧翼协击，额外造成35%棍罡伤害。",
    styleName: "棍修·混元大圣", styleDesc: "五式混元大圣连段，三、五式唤出金猿协击。巨棒贯空留焰，三猿齐落引爆地火。",
    look: { weapon: "ruyi", rodStage: 5, earPin: 1, blade: 0xffb438, sheath: null, pose: "relaxed", atkStyle: "rod5" },
    atkIc: ROD_ICONS.atk5,
    atkFrames: [
      { motion: "ruyi_sweep", dur: .28, hit: .10, range: 3.2, arc: 2.22, mul: 1.52, lunge: 4.2, kb: 3.6 },
      { motion: "ruyi_flurry", dur: .32, hit: .10, range: 3.4, arc: 2, mul: .64, hits: 3, lunge: 4, kb: 3.8 },
      { motion: "ruyi_vault", dur: .33, hit: .16, range: 3.6, arc: 1.5, mul: 1.88, lunge: 6.2, kb: 5.4 },
      { motion: "ruyi_spin360", dur: .38, hit: .15, range: 4, arc: Math.PI, mul: 2.24, lunge: 3, kb: 6.2 },
      { motion: "ruyi_pillar_smash", dur: .56, hit: .27, range: 4.4, arc: 2.25, mul: 3.65, lunge: 6, kb: 10.5 }
    ],
    q: { n: "混元·如意破天", lb: "破天", mp: 18, cd: 3.2, ic: ROD_ICONS.q5, d: "十米赤金巨棒贯空，破甲震晕，三秒流火灼烧沿途敌人" },
    e: { n: "身外化身·千钧棒阵", lb: "千钧", mp: 34, cd: 10, ic: ROD_ICONS.e5, d: "三尊金猿齐擎巨棒轰落，引爆混元地火" },
    nextCost: { coin:0, mats:[["ruyi_mat5",1]], clue:"与祝绯烟断尽三座副阵眼，携太古混元金精去天工城找石小锤，免收灵石。" }
  },
  6: HONGMENG
};

export const ruyiStage = (S) => Math.max(1, Math.min(6, Math.trunc(S?.ruyi) || 1));

/** 根据存档当前阶数 S.ruyi 实时刷新 EQUIP.w_ruyi 与 STYLES.rod */
export function syncRuyiEquip(S, EQUIP, STYLES) {
  const stg = RUYI_STAGES[ruyiStage(S)];
  if (STYLES.rod?.atk === stg.atkFrames && EQUIP.w_ruyi?.look === stg.look) return;
  EQUIP.w_ruyi = {
    slot: "w", style: "rod", tier: stg.tier, ic: "rod",
    n: stg.n, atk: stg.atk, hp: stg.hp, mp: stg.mp, def: stg.def, crit: stg.crit, spd: stg.spd, proc: stg.proc,
    d: stg.d, look: stg.look
  };
  STYLES.rod = {
    n: stg.styleName, short: stg.short, desc: stg.styleDesc,
    atkIc: stg.atkIc, atk: stg.atkFrames, q: stg.q, e: stg.e
  };
  if (S && S.ruyi >= 1 && Array.isArray(S.gear) && !S.gear.includes("w_ruyi")) S.gear.unshift("w_ruyi");
}

/* ---------- 三至六阶器灵神通共用巨棒 ---------- */
export function spawnGiantRod(G, opts) {
  const stg = opts.stage || ruyiStage(G.S);
  const { x, y, z, face, len = 8.4, radius = 0.22, mode = "thrust", life = 0.42 } = opts;
  const g = new THREE.Group();

  // 1. 实心精雕顶点色巨棒芯（含朱红棒胎、立体五字金篆、多层云雷盘龙/凤翅紧箍与莲瓣顶珠，参与像素描边）
  const isHm = stg >= 6;
  const coreGeo = buildGiantRuyiCoreGeo(len, radius * 0.9, stg);
  const coreMat = makeActorMat();
  coreMat.emissive.setHex(isHm ? 0x321258 : stg >= 4 ? 0x421208 : 0x2e0c06);
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.castShadow = true;

  // 2. 外层半透明璀璨金霞/鸿蒙紫金罡气包衣（包裹棒身与两端龙凤金箍，昼夜皆有神兵辉光且不糊掉内部浮雕）
  const auraGeo = new VB()
    .cyl(0, 0, len * 0.5, radius * 1.06, radius * 1.02, len * 0.96, isHm ? 0xb47aff : 0xffbe42, 10, Math.PI / 2, 0, 0)
    .cyl(0, 0, radius * 2.6, radius * 1.52, radius * 1.46, radius * 3.6, 0xffe270, 12, Math.PI / 2, 0, 0)
    .cyl(0, 0, len - radius * 3.2, radius * 1.58, radius * 1.66, radius * 4.8, 0xfff098, 12, Math.PI / 2, 0, 0).geo();
  const auraMat = glowMat(isHm ? 0xd9adff : stg >= 4 ? 0xffe47a : 0xffcf52, 0.48);
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.layers.set(LAYER_FX);
  g.add(core, aura);

  // 3. 沿巨棒高速推进/盘旋的破空气浪环（六阶鸿蒙升级为九环紫金律动！）+ 棒首破风金芒激波环
  const rings = [];
  const ringCount = isHm ? 5 : 3;
  for (let i = 0; i < ringCount; i++) {
    const rgGeo = new THREE.TorusGeometry(radius * (1.82 + (i % 3) * 0.28), radius * 0.13, 6, 18);
    const rgMat = glowMat(isHm ? (i % 2 ? 0xc796ff : 0xffe884) : (i === 2 && stg >= 4 ? 0xff9436 : 0xffe884), 0.86);
    const rg = new THREE.Mesh(rgGeo, rgMat);
    rg.layers.set(LAYER_FX);
    rg.position.z = len * (0.14 + i * (0.72 / Math.max(1, ringCount - 1)));
    g.add(rg);
    rings.push(rg);
  }
  const tipShockGeo = new THREE.RingGeometry(radius * 1.25, radius * 2.75, 18);
  const tipShockMat = glowMat(0xfff6b8, 0.88);
  const tipShock = new THREE.Mesh(tipShockGeo, tipShockMat);
  tipShock.layers.set(LAYER_FX);
  tipShock.position.z = len - radius * 1.2;
  g.add(tipShock);


  g.position.set(x, y, z);
  g.rotation.order = "YXZ";
  g.rotation.y = face;


  const dx = Math.sin(face), dz = Math.cos(face);
  if (G.fx && G.fx.flashLight) {
    G.fx.flashLight(x + dx * (len * 0.45), y + 0.8, z + dz * (len * 0.45), 0xffd866, 6.2, len + 3, life);
  }

  let shattered = false;
  const emitGoldenShatter = () => {
    if (shattered || !G.fx) return;
    shattered = true;
    const pitch = g.rotation.x;
    const cp = Math.cos(pitch), sp = -Math.sin(pitch);
    const count = stg >= 4 ? 36 : 28;
    for (let i = 0; i < count; i++) {
      const dist = (0.06 + (i / count) * 0.92) * len;
      const ang = Math.random() * Math.PI * 2;
      const rr = radius * (0.7 + Math.random() * 0.9);
      const px = x + dx * dist * cp + Math.cos(ang) * rr;
      const py = Math.max(G.groundH(x + dx * dist, z + dz * dist) + 0.08, y + dist * sp + Math.sin(ang) * rr * 0.6);
      const pz = z + dz * dist * cp + Math.sin(ang) * rr;
      G.fx.add({
        x: px, y: py, z: pz,
        vx: (Math.random() - 0.5) * 2.8 + dx * 1.2,
        vy: 1.4 + Math.random() * 2.6,
        vz: (Math.random() - 0.5) * 2.8 + dz * 1.2,
        life: 0.36 + Math.random() * 0.28,
        size: 0.11 + Math.random() * 0.11,
        color: i % 4 === 0 ? 0xffffff : i % 2 === 0 ? 0xffe478 : (stg >= 4 ? 0xff8a2c : 0xf2b838),
        glow: 1, grav: -1.6, drag: 2.6, shrink: true
      });
    }
  };

  // 使用 G.fx 确定性生命周期句柄驱动，完美支持暂停、j.sim() 逐帧截图并自动回收全部几何/材质显存
  G.fx.spawnMesh(g, {
    disposeGeo: true,
    life,
    update: (_fx, k) => {
      if (mode === "thrust") {
        // 如意破天：极速迎风暴涨（带微弹性爆发）+ 气浪环沿棒身向前冲刷
        const u = Math.min(1, k / 0.28);
        const ext = k < 0.28 ? (0.14 + 0.92 * (1 - (1 - u) * (1 - u))) : (1.06 - Math.min(0.06, (k - 0.28) * 0.25));
        const fade = k > 0.68 ? Math.max(0.04, 1 - (k - 0.68) / 0.32) : 1;
        g.scale.set(fade * (0.94 + 0.08 * Math.sin(k * 12)), fade * (0.94 + 0.08 * Math.sin(k * 12)), ext);
        auraMat.opacity = 0.52 * fade;
        rings.forEach((rg, idx) => {
          const slide = ((k * 2.4 + idx * 0.33) % 1);
          rg.position.z = len * (0.08 + slide * 0.88);
          rg.rotation.z = k * 9 * (idx % 2 ? -1 : 1);
          rg.scale.setScalar((0.75 + slide * 0.65) * fade);
          rg.material.opacity = 0.86 * (1 - slide * 0.7) * fade;
        });
        tipShock.scale.setScalar((0.8 + u * 0.65) * fade);
        tipShock.rotation.z = -k * 10;
        tipShock.material.opacity = 0.9 * fade;
      } else {
        // 乾坤一棒：自高空 (-1.38 rad) 擎天轰落至贴地 (+0.10 rad)，首尾龙凤金箍重砸地面激起冲击环
        const drop = Math.min(1, k / 0.4);
        const slamEase = drop * drop * (2.2 - 1.2 * drop);
        g.rotation.x = -1.38 + (1.38 + 0.10) * Math.min(1, slamEase);
        const fade = k > 0.7 ? Math.max(0.04, 1 - (k - 0.7) / 0.3) : 1;
        const growZ = 0.62 + 0.38 * Math.min(1, drop * 1.15);
        g.scale.set(fade, fade, growZ);
        auraMat.opacity = 0.54 * fade;
        rings.forEach((rg, idx) => {
          rg.position.z = len * (0.22 + idx * 0.3);
          rg.rotation.x = Math.sin(k * 8 + idx) * 0.25;
          rg.rotation.z = k * 8 * (idx % 2 ? 1 : -1);
          const burst = drop >= 0.98 ? 1 + (k - 0.4) * 1.4 : 1;
          rg.scale.setScalar(burst * fade);
          rg.material.opacity = 0.85 * fade;
        });
        tipShock.scale.setScalar((drop >= 0.95 ? 1.35 + (k - 0.38) * 1.8 : 0.9) * fade);
        tipShock.material.opacity = 0.9 * fade;
      }
      if (k >= 0.68) emitGoldenShatter();
    }
  });
}

/* ---------- 棍道流派普攻与主动神通实战结算 ---------- */
export function handleRodAttack(G, i, helpers) {
  const { dealHit } = helpers;
  const P = G.P, stg = ruyiStage(G.S), frames = RUYI_STAGES[stg].atkFrames, a = frames[i];
  if (!a) return;
  const face = P.face, dx0 = Math.sin(face), dz0 = Math.cos(face);
  const fin = i === frames.length - 1, hits = a.hits || 1;
  const twin = stg >= 5 && (i === 2 || fin);
  if (twin) apeStrike(G,face,fin);
  let restored = false;
  // 舞花与旋风每击重新判定，最后一下才击退。一次出招只回灵一次。
  repeat(G, hits, .065, n => {
    if (n && (P.dashT > 0 || P.atkI >= 0 && P.atkI !== i)) return;
    const targets = a.width ? strip(G, P, face, a.range, a.width) : within(G, P, a.range);
    for (const f of targets) {
      const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz) || 1;
      if (!a.width && d > 1 && Math.abs(angDiff(Math.atan2(dx, dz), face)) > a.arc) continue;
      dealHit(f, a.mul, dx / d, dz / d, n === hits - 1 ? a.kb : .5);
      if (twin && !f.dead) dealHit(f, a.mul*.35, dx/d, dz/d, a.kb);
      if (fin && !f.dead) {
        f.brk = Math.max(f.brk || 0, stg >= 3 ? 5 : 3.5);
        if (stg >= 3) f.stun = Math.max(f.stun, f.d.boss ? .3 : .75);
      }
      if (!restored) {
        restored = true; P.combat = 4; P.mp = Math.min(P.maxMp, P.mp + (stg >= 3 ? 3.5 : 2.5)); G.refreshHud();
      }
    }
    if (!a.width) G.fx.slashArc(P.x, P.y, P.z, face, {
      palette: fin && stg >= 3 ? "fire" : "gold", radius: a.range, arc: a.arc * 2,
      dir: (i + n) % 2 ? -1 : 1, tilt: hits > 1 ? (n - 1) * .23 : .12, life: hits > 1 ? .16 : .26
    });
  });

  if (a.motion === "iron_overhead_crush") {
    G.fx.dust(P.x + dx0 * 1.4, P.y + .1, P.z + dz0 * 1.4, 12);
    G.fx.ring(P.x + dx0 * 1.4, P.y + .08, P.z + dz0 * 1.4, 2.2, 0xe8c878, .28, true);
    G.gfx.shake = Math.max(G.gfx.shake, .24);
  } else if (a.motion === "rod_extend_thrust") {
    G.fx.spiralThrust(P.x, P.y, P.z, face, { palette: "gold", length: a.range, rBase: a.width, life: .28 });
    G.gfx.shake = Math.max(G.gfx.shake, .28);
  } else if (a.motion === "ruyi_vault") {
    G.fx.dust(P.x, P.y + .1, P.z, 6);
  } else if (a.motion === "ruyi_pillar_smash") {
    G.sfx.boom();
    G.fx.bossLeapSlam(P.x + dx0 * 1.9, P.y, P.z + dz0 * 1.9, stg >= 4 ? 3.3 : 2.9, "gold");
    G.gfx.shake = Math.max(G.gfx.shake, .38);
    if (stg >= 4) {
      // 四阶齐天终式追加破浪赤金气劲。
      G.fx.projectile({
        kind: "fireball", x: P.x + dx0 * 1.6, y: P.y + 0.75, z: P.z + dz0 * 1.6, dx: dx0, dz: dz0, speed: 17, life: 0.45, h: 0.7, hitSet: new Set(),
        hitTest(x, z, p) {
          for (const f of [...G.foes]) {
            if (!f.dead && !p.hitSet.has(f) && Math.hypot(f.x - x, f.z - z) < f.d.r + 1.0) { p.hitSet.add(f); dealHit(f, 0.85, dx0, dz0, 4, false, 0, {element:"fire"}); }
          }
          return false;
        }
      });
    }
  }
}

export function castRodQ(G, helpers) {
  if (ruyiStage(G.S) === 6) return breakRealm(G,helpers,spawnGiantRod);
  const { dealHit, breakWind } = helpers;
  const S = G.S, P = G.P, stg = ruyiStage(S), dx = Math.sin(P.face), dz = Math.cos(P.face);
  if (stg === 1) {
    // 当头棒喝：踏步重捣眩晕破招
    P.vx = dx * 6.5; P.vz = dz * 6.5;
    G.sfx.swing(2); G.sfx.boom();
    G.fx.slashArc(P.x, P.y, P.z, P.face, { palette: "gold", radius: 2.9, arc: Math.PI * 0.9, tilt: 0.02, life: 0.28 });
    G.fx.bossLeapSlam(P.x + dx * 1.6, P.y, P.z + dz * 1.6, 2.2, "gold");
    for (const f of [...G.foes]) {
      if (f.dead) continue;
      const fx = f.x - P.x, fz = f.z - P.z, d = Math.hypot(fx, fz);
      if (d < 3.1 + f.d.r && Math.abs(angDiff(Math.atan2(fx, fz), P.face)) < 1.15) {
        dealHit(f, 2.05, dx, dz, 6.5, true);
        if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.45 : 0.95); breakWind(f, "棒喝", 0.95); }
      }
    }
  } else if (stg === 2) {
    // 翻江搅海：旋棍突进双段破甲
    P.vx = dx * 12; P.vz = dz * 12; P.inv = Math.max(P.inv, 0.32);
    G.sfx.swing(1); G.sfx.cast();
    G.fx.bossSpinSlash(P.x + dx * 1.2, P.y, P.z + dz * 1.2, 2.6, "fire");
    const hitOnce = (mul) => {
      for (const f of [...G.foes]) {
        if (f.dead) continue;
        const fx = f.x - P.x, fz = f.z - P.z, d = Math.hypot(fx, fz);
        if (d < 2.9 + f.d.r) { f.brk = 5; dealHit(f, mul, dx, dz, 5, true); breakWind(f, "破甲", 0.65); }
      }
    };
    hitOnce(1.25);
    G.fx.schedule(0.16, () => { G.sfx.swing(2); G.fx.bossSpinSlash(P.x, P.y, P.z, 2.8, "gold"); hitOnce(1.35); });
  } else {
    // 如意破天随阶位增长，五阶追加固定在施法原点的地火径。
    const beamLen = stg === 5 ? 10 : stg === 4 ? 9.2 : 8.4;
    if (stg === 5) flameLane(G,beamLen,dealHit);
    G.sfx.cast(); G.sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, 0.42);
    if (G.hero) G.hero.drawn = 1;
    spawnGiantRod(G, { x: P.x + dx * 0.45, y: P.y + 0.95, z: P.z + dz * 0.45, face: P.face, len: beamLen, radius: stg >= 4 ? 0.25 : 0.21, stage: stg, mode: "thrust", life: 0.42 });
    G.ui.float(RUYI_STAGES[stg].q.n, { x: P.x, y: P.y + 2.2, z: P.z }, "crit");
    for (let s = 2; s <= beamLen; s += 2.2) G.fx.ring(P.x + dx * s, G.groundH(P.x + dx * s, P.z + dz * s) + 0.1, P.z + dz * s, 1.5, 0xffd858, 0.3, true);
    for (const f of [...G.foes]) {
      if (f.dead) continue;
      const rx = f.x - P.x, rz = f.z - P.z;
      const along = rx * dx + rz * dz, perp = Math.abs(rx * dz - rz * dx);
      if (along > -0.6 && along <= beamLen + f.d.r && perp <= 1.25 + f.d.r) {
        f.brk = 6;
        dealHit(f, stg === 5 ? 3.45 : stg === 4 ? 2.85 : 2.55, dx, dz, 8.5, true, 0, stg === 5 ? {element:"fire"} : undefined);
        if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.55 : 1.15); breakWind(f, "破天", 1.15); }
      }
    }
  }
}

export function castRodE(G, helpers) {
  if (ruyiStage(G.S) === 6) return nineSeals(G,helpers,spawnGiantRod);
  if (ruyiStage(G.S) === 5) return apeArray(G, helpers, spawnGiantRod);
  const { dealHit, breakWind, startSpin } = helpers;
  const S = G.S, P = G.P, stg = ruyiStage(S), dx = Math.sin(P.face), dz = Math.cos(P.face);
  if (stg === 1) {
    // 横扫千军：原地 360° 大范围震退破甲
    P.castT = 0.45; P.inv = Math.max(P.inv, 0.4);
    G.sfx.swing(2); G.sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, 0.34);
    G.fx.bossSpinSlash(P.x, P.y, P.z, 3.4, "gold");
    G.fx.ring(P.x, P.y + 0.1, P.z, 3.6, 0xffe082, 0.38, true);
    for (const f of [...G.foes]) {
      if (f.dead) continue;
      const fx = f.x - P.x, fz = f.z - P.z, d = Math.hypot(fx, fz);
      if (d <= 3.6 + f.d.r) { f.brk = 4.5; dealHit(f, 2.45, fx / (d || 1), fz / (d || 1), 8.0, true); breakWind(f, "横扫", 0.75); }
    }
  } else if (stg === 2) {
    // 盘龙旋风：1.4 秒移动黄金棍轮风暴
    startSpin(1.42, "gold");
    P.castT = 0.35; G.sfx.cast();
    G.ui.float("盘龙旋风", { x: P.x, y: P.y + 2.1, z: P.z }, "crit");
  } else {
    // 三/四阶 · 乾坤一棒：腾空无敌 + 6.5m 擎天巨棒轰落全场 + 二段金霞雷震
    P.castT = 0.62; P.inv = Math.max(P.inv, 0.68); P.vx = dx * 5.5; P.vz = dz * 5.5;
    if (G.hero) G.hero.drawn = 1;
    G.sfx.cast(); G.fx.pillar(P.x, P.y, P.z, 0xffe066, 0.45);
    const tx = P.x + dx * 2.2, tz = P.z + dz * 2.2, ty = G.groundH(tx, tz);
    spawnGiantRod(G, { x: P.x + dx * 0.3, y: P.y + 1.1, z: P.z + dz * 0.3, face: P.face, len: stg >= 4 ? 7.2 : 6.4, radius: stg >= 4 ? 0.30 : 0.27, stage: stg, mode: "slam", life: 0.52 });
    G.fx.schedule(0.2, () => {
      const rad = stg >= 4 ? 4.6 : 4.1;
      G.sfx.boom(); G.sfx.hit(true); G.gfx.shake = Math.max(G.gfx.shake, 0.52);
      G.fx.bossLeapSlam(tx, ty, tz, rad, "gold");
      G.fx.bossLeapSlam(tx, ty, tz, rad * 0.72, "fire");
      G.ui.float(stg >= 4 ? "齐天·乾坤一棒" : "乾坤一棒", { x: tx, y: ty + 2.3, z: tz }, "crit");
      for (const f of [...G.foes]) {
        if (f.dead) continue;
        const fx = f.x - tx, fz = f.z - tz, d = Math.hypot(fx, fz);
        if (d <= rad + f.d.r) {
          f.brk = 7;
          dealHit(f, stg >= 4 ? 3.45 : 3.1, fx / (d || 1), fz / (d || 1), 9.0, true);
          if (!f.dead) { f.stun = Math.max(f.stun, f.d.boss ? 0.65 : 1.4); breakWind(f, "镇压", 1.3); }
        }
      }
      // 二段金霞余震（四阶额外引落三道黄金天雷）
      G.fx.schedule(0.28, () => {
        G.sfx.boom(); G.fx.ring(tx, ty + 0.1, tz, rad * 1.08, 0xffd858, 0.42, true);
        if (stg >= 4) {
          for (let k = 0; k < 3; k++) {
            const a = P.face + (k - 1) * 0.95, bx = tx + Math.sin(a) * 2.4, bz = tz + Math.cos(a) * 2.4;
            G.fx.thunderStrike(bx, G.groundH(bx, bz), bz, 1.8);
          }
        }
        for (const f of [...G.foes]) {
          if (!f.dead && Math.hypot(f.x - tx, f.z - tz) <= rad * 1.05 + f.d.r) dealHit(f, stg >= 4 ? 1.25 : 0.9, 0, 0, 3, true);
        }
      });
    });
  }
}

/* ---------- 石小锤 · 如意神兵跨图淬炼面板 ---------- */
export function openRuyiPanel(G) {
  const S = G.S, acts = [], free=G.DEV?.isFree();
  if (!S.ruyi && free) {
    S.ruyi=1; G.grantGear(S,"w_ruyi",true); G.onEquipChange();
  }
  if (!S.ruyi) {
    G.ui.openPanel("神兵鉴识 · 如意谱", `<p>你身上尚未持有那根太古奇铁。不妨去青云镇东街找<b>女卜者阿萤</b>算一卦，或去<b>镇外东岸锁龙瀑布寒潭</b>水畔探查一番。</p>`, [["记下了", () => G.ui.closePanel()]]);
    return;
  }
  const cur = RUYI_STAGES[ruyiStage(S)], nx = RUYI_STAGES[cur.stage + 1];
  let body = `<div class="row"><span>当前阶位</span><span><b>第 ${cur.stage} 阶 · ${cur.n}</b></span></div>`
    + `<div class="row"><span>神兵威能</span><span>攻+${cur.atk} · 血+${cur.hp}${cur.mp ? ` · 灵+${cur.mp}` : ""} · 暴击+${Math.round(cur.crit * 100)}% · 减伤${Math.round(cur.def * 100)}%</span></div>`
    + `<div class="row"><span>当前招式</span><span>普攻【${cur.short} · ${cur.atkFrames.length}式】 · Q《${cur.q.n}》 · E《${cur.e.n}》</span></div>`
    + `<p><small>${cur.d}</small></p>`;

  if (nx && cur.nextCost) {
    const c = cur.nextCost;
    const matHtml = c.mats.map(([m, n]) => `${ITEMS[m].n} <b>${bagCount(S, m)}/${n}</b>`).join(" · ");
    const atForge = () => nx.stage < 5 || (G.mapId === "tiangong" && Math.hypot(G.P.x - 13,G.P.z - 3) <= 3);
    const ok = free || atForge() && S.coin >= c.coin && c.mats.every(([m, n]) => bagCount(S, m) >= n);
    const k = acts.length;
    acts.push(() => {
      if (G.S !== S || S.ruyi !== cur.stage) return;
      if (!G.DEV?.isFree()) {
        if (!atForge()) return G.ui.toast("请到天工城地火总炉找石小锤重铸");
        if (S.coin < c.coin) return G.ui.toast("灵石不足");
        for (const [m, n] of c.mats) if (bagCount(S, m) < n) return G.ui.toast(`缺少升级奇物：${ITEMS[m].n}`);
        S.coin -= c.coin; for (const [m, n] of c.mats) bagAdd(S, m, -n);
      }
      S.ruyi = nx.stage; addForgeXp(S); S.eq.w = "w_ruyi";
      G.onEquipChange();
      G.sfx.quest(); G.sfx.level(); G.fx.levelUp(G.P.x, G.P.y, G.P.z);
      G.ui.zone(`神兵蜕变 · ${nx.n}`, `外观重塑 · 普攻进化 · 解锁《${nx.q.n}》《${nx.e.n}》`);
      openRuyiPanel(G);
    });
    body += `<p style="margin-top:.8em"><b class="tag">下一阶蜕变预览 · ${nx.mapName}</b></p>`
      + `<div class="li">${svgSlotIcon("rod")}<div><b>第 ${nx.stage} 阶 · ${nx.n}</b>（攻+${nx.atk} · 血+${nx.hp} · 暴击+${Math.round(nx.crit * 100)}%）<br>`
      + `<small>✦ 外观与动作：${nx.styleDesc}<br>✦ 技能进化：Q《${nx.q.n}》 / E《${nx.e.n}》<br>${free?"✦ 调试免耗 · 无需返回总炉":`✦ 所需材料：${matHtml} · ${coinIcon()} ${c.coin}<br>✦ 寻材线索：${c.clue}`}</small></div>`
      + `<button class="op${ok ? "" : " dis"}" data-i="${k}">${nx.stage===6 ? "铸就鸿蒙" : "重铸升阶"}</button></div>`;
  } else {
    body += `<p style="margin-top:.8em"><b class="tag">六阶圆满 · 鸿蒙定海，九环归一</b></p>`;
  }
  G.ui.openPanel("石小锤 · 如意神兵淬炼", body, [["收起神兵谱", () => G.ui.closePanel()]], null, acts);
}

/* ---------- 原作核心角色【阿萤】【石小锤】早期游历 NPC 与支线任务 ---------- */
export const RUYI_NPCS = {
  ay:    { map: "town", n: "阿萤", tt: "游历女卜者", look: "ay", x: 7.4, z: 9.2, face: -0.75, like: "gh" },
  sxc:   { map: "town", n: "石小锤", tt: "天工城学徒", look: "sxc", x: -6.9, z: -1.85, face: -0.35, like: "o", hidden: (S) => !!(S.sect && S.sect.joined) },
  sxc_s: { map: "sect", n: "石小锤", tt: "天工城游历学徒", look: "sxc", x: -12.1, z: 4.1, face: 1.1, like: "o", hidden: (S) => !(S.sect && S.sect.joined) }
};

export const RUYI_QUESTS = {
  sq_ruyi: { n: "神兵·顽铁待主", side: 1, steps: [
    { d: "依东街女卜者阿萤的卦象，去镇外东岸锁龙瀑布寒潭寻觅水底奇铁", at: () => [19.6, 39.1], map: "town", done: (S) => (S.ruyi || 0) >= 1 },
    { d: "带拔出的【乌铁定海杆】找铁匠学徒石小锤辨识古禁", at: () => [-6.9, -1.85], map: "town" }
  ] },
  sq_ay: { n: "竹签与故人", side: 1, steps: [
    { d: "替嘴硬的阿萤去西街茶摊探望说书人吴瞎子（切莫提起她的名字）", at: () => [-6.6, 6.0], map: "town", done: (S) => !!S.flags.ayWxzAsked },
    { d: "把吴瞎子的平安铜钱带回东街交给阿萤", at: () => [7.4, 9.2], map: "town" }
  ] }
};

export function buildRuyiTalk(G, rewardRuyi) {
  const q = (S, id) => S.q[id];

  function talkSxc(S, A, inSect) {
    const who = "石小锤";
    // 兼容共享好感度到 sxc
    if (S.fav.sxc_s) { S.fav.sxc = Math.max(S.fav.sxc || 0, S.fav.sxc_s); }
    const ops = [];
    if (S.ruyi) {
      ops.push([`淬炼本命神兵 · 【${RUYI_STAGES[ruyiStage(S)].n}】`, () => G.defer(() => openRuyiPanel(G), 0)]);
    }
    if (q(S, "sq_ruyi") === 1 || (S.ruyi >= 1 && !S.flags.sxcIdRuyi)) {
      ops.unshift(["请他辨认潭底拔出的【乌铁定海杆】", () => {
        S.flags.sxcIdRuyi = 1; S.flags.art_rod = 1;
        if (q(S, "sq_ruyi") != null && q(S, "sq_ruyi") !== "done") A.done("sq_ruyi");
        A.give({ xp: 55 }); A.fav("sxc", 12); G.EQ.syncSkillBar();
        G.ui.zone("识宝 · 太古定海神珍", "棍修流派伤害永久 +12% · 开启跨图淬炼");
        A.say(who, [
          "（原本缩着肩膀直搓围裙的少年，一摸到乌黑铁杆上的暗纹，眼睛骤然亮得惊人，连结巴都忘了！）",
          "这、这不是凡铁！我在天工城师父锁起来的《太古异宝残卷》上见过——外裹千年水锈，内藏九重「大小如意」神禁！它原本该叫【如意金箍棒】！",
          "以凡炉强锤只会震断虎口，唯有寻来各地山川的至纯奇物洗髓解禁，每解开一重，它的样貌、分量与招数都会脱胎换骨！",
          "青云镇西北矿场深处的赤火岩缝（或是南坡劫修首领手里）就有第一重所需的【赤阳地火精】；往后你每到一处新地界寻到奇铁灵髓，尽管找我开炉！"
        ]);
      }]);
    }
    if (!S.flags.sxcSketch) {
      ops.push(["看他袖口露出的炭笔阵纹草图", () => A.say(who, [
        "（他吓了一跳，慌忙把草纸往围裙底下塞，满脸炉灰涨得通红）对、对不住！我不是偷懒……",
        "师父总骂我天生只有一把傻力气，不是炼器的料，罚我出来中州边陲寻访坠落凡间的古铁。可我总觉得，要是把阵纹刻进兵刃骨子里，凡人也能挥动仙器……",
        "道友，你说我是不是真的在痴人说梦？"
      ], [
        ["赠他一块赤铜矿：器阵相合正是大道，大胆试！（赤铜矿×1）", () => {
          if (bagCount(S, "copper") < 1) return A.say(who, ["（他不好意思地挠挠头）心意小锤领啦！镇外西北矿棚就有赤铜矿。"]);
          bagAdd(S, "copper", -1); S.flags.sxcSketch = 1; A.fav("sxc", 16); A.give({ xp: 45, bag: { cuiti: 1 } });
          A.say(who, [
            "（少年双手捧着赤铜矿，眼眶微热，重重朝你鞠了一躬）还从来没人肯信我的阵图……多谢道友！",
            "这枚淬体丹是我帮药铺修丹炉攒下的，送给你！等日后我回中州【天工城】出师了，你一定要来找我——我借天工城三千年地心火，替你铸真正捅破天的仙器！"
          ]);
        }],
        ["手艺贵在专精，慢慢来", null]
      ])]);
    }
    ops.push(["打听各图神兵升级奇物的下落", () => A.say(who, [
      "我翻过古卷：第一重洗锈要用青云镇的【赤阳地火精】（西北矿脉赤火岩缝或劫修营地）；第二重醒禁要用青云山的【剑冢龙煞金髓】（后山剑冢古陨坑或内门重甲傀儡）；",
      "再往后若去了东海望潮镇，海中灵礁有同源的【定海神珍铁髓】！至于第五重、第六重……等以后咱们在天工城与万妖谷重逢，小锤一定陪你铸到底！"
    ])], ["告辞", null]);

    const hi = inSect
      ? "（满脸炉灰的瘦高少年正在演武坪兵架旁替武沧师兄敲打刀背，见你过来连忙缩肩擦手笑道）师兄！武教习请我上山修演武重兵，山上灵火旺，随时能替你淬炼神棒！"
      : "（王记铁铺熔炉旁站着个两手烫疤的外乡瘦高少年，见人先局促地搓了搓衣角）对、对不住挡着路了……我是天工城出来寻访古铁的学徒石小锤，暂借王师傅的炉子学看火候。";
    return { who, lines: [hi], ops };
  }

  return {
    ay(S, A) {
      const who = "阿萤";
      const ops = [];
      if (!S.ruyi && q(S, "sq_ruyi") == null) {
        ops.push(["求一卦 · 寻一番属于我的机缘（10 灵石）", () => {
          if (S.coin < 10) return A.say(who, ["（她把朱漆竹签筒抱在怀里一哼）卦金十文灵石，少一子儿都不灵！天机不可白泄懂不懂？"]);
          S.coin -= 10; G.refreshHud(); A.start("sq_ruyi"); A.fav("ay", 6);
          A.say(who, [
            "（少女哗啦啦摇响竹签筒，啪地跳出一根赤金孤签！她原本漫不经心的眸子猛地一缩，抬头惊奇地盯了你半晌）",
            "嘶……「潜龙困浅渊，顽铁待真主」！奇了怪了，这青云镇穷乡僻壤的，水底下怎还藏着桩连天机都算不透的太古兵缘？",
            "出南门过溪往东走，在【东岸锁龙瀑布】下头的寒潭水边仔细找找！若是拔出什么黑不溜秋的铁家伙，拿去西街铁匠铺让那个满脸煤灰的呆子石小锤瞧瞧——准保不亏你这十块灵石！"
          ]);
        }]);
      } else if (S.ruyi && !S.flags.aySawRuyi) {
        ops.push(["亮出潭底拔出的铁棒给她看", () => {
          S.flags.aySawRuyi = 1; A.fav("ay", 8); A.give({ xp: 30 });
          A.say(who, [
            "（阿萤凑近瞧了一眼，忽然倒退半步捂住额角，竹签筒哗啦乱响）别晃别晃！这棒子上的因果重得吓人，看久了本姑娘眼睛疼！",
            "哼，算本卦师没砸招牌吧？快去找铁匠铺那个天工城来的石小锤，他正满世界找这种不服天管的太古怪铁呢！"
          ]);
        }]);
      }
      if (q(S, "sq_ay") == null && !S.flags.ayDone) {
        ops.push(["看你摆摊半天，眼神总往西街茶摊那位瞎眼说书人飘…", () => A.say(who, [
          "（她像被踩了尾巴的猫一样跳起来，竹签筒摇得噼里啪啦乱响）谁、谁看那个糟老头子了！本姑娘是在看西边的风水气脉！",
          "（嘴硬了两句，她声音忽然低了下去，手指抠着签筒边沿）……喂，看你还算老实。那个说书的吴瞎子，年轻时算是我……我同门长辈。我从阁里偷跑出来，不敢让他听出我的动静。",
          "你去茶摊听书时，顺便帮我瞄一眼他入秋后老寒腿还瘸不瘸……先说好！敢漏半个字说东街有个摇签筒的丫头，本姑娘咒你喝凉水塞牙！"
        ], [["替她悄悄去茶摊探望吴瞎子", () => A.start("sq_ay")], ["不说便不说", null]])]);
      }
      if (q(S, "sq_ay") === 1 && S.flags.ayWxzAsked) {
        ops.unshift(["转交吴瞎子托付的旧铜钱与话语", () => {
          A.done("sq_ay"); S.flags.ayDone = 1;
          A.fav("ay", 18); A.give({ xp: 65, bag: { jiling: 2 } });
          if (G.EQ && G.EQ.learnGongfa) G.EQ.learnGongfa("gf_misc_firefly");
          A.say(who, [
            "（阿萤接过那枚磨得发亮的天机古铜钱，愣了半晌，眼眶一下子红了一圈，却猛地仰起脸用力眨了眨眼）",
            "……死老头子，耳朵尖得跟鬼一样，明明早就听见我的签筒声了！",
            "（她飞快把铜钱系进腰间荷包，又把一页画着萤火步纹的秘笺拍在你手里）谢啦！这是我从天机阁顺出来的保命身法《萤火幻身步》，打不过留个卦影炸他们一脸星光！过阵子我去东海和天机城，日后江湖重逢再给你算一卦大的！"
          ]);
        }]);
      }
      ops.push(["闲聊身世与东海风声", () => A.say(who, [
        "天机阁那帮老古板成天捧着龟甲算千年大劫，算来算去连自己门前几块砖都算不明白，本姑娘才不稀罕待呢！",
        "不过有一桩不是唬你——我在天机残图上瞥见过一眼，东海黑潮底下那扇门快松了。你手里要是养成了那根定海棒子，将来去东海倒真能派上大用场。"
      ])], ["告辞", null]);
      return {
        who,
        lines: [S.flags.ayDone
          ? "（青碧衣裙的少女托着腮摇了摇竹签筒，冲你狡黠一笑）哟，贵客又来啦？今天不收你卦金，陪本卦师说说话！"
          : "（东街布摊旁支着一方小卦案，高马尾少女把朱漆竹签筒摇得哗啦作响，眼珠却悄悄往西街茶摊瞟）铁口直断，算姻缘算财路算奇遇，十文一卦童叟无欺喽！"],
        ops
      };
    },
    sxc: (S, A) => talkSxc(S, A, false),
    sxc_s: (S, A) => talkSxc(S, A, true)
  };
}

/* ---------- 老 NPC 联动对话注入（吴瞎子爷孙暗线 + 王铁山代开神兵谱） ---------- */
export function injectRuyiNpcOps(npcId, S, A, G, ops, ins) {
  if (npcId === "wxz" && S.q.sq_ay === 0 && !S.flags.ayWxzAsked) {
    ins(["旁敲侧击问起老人家的腿脚与远方晚辈", () => {
      S.flags.ayWxzAsked = 1; A.next("sq_ay"); A.fav("wxz", 10);
      A.say("吴瞎子", [
        "（吴瞎子敲竹板的手微微一顿，蒙着灰布的脸朝东街方向静静听了片刻——风里隐约飘来细碎清脆的竹签哗啦声，老人嘴角慢慢浮起一丝慈和又无奈的笑意）",
        "呵呵……那只破紫竹签筒，底下第三根签缺了个角，摇起来声音发飘，老瞎子隔着半条街都听得出来。",
        "（他从怀里摸出一枚磨得温润的旧卦钱拍在你手心）那丫头天生一双偷看因果的眼睛，在阁里受了委屈跑出来，脸皮薄不肯认我。别点破她，把这枚辟雷平安钱捎过去，就说老头子腿脚硬朗着呢，叫她打雷天记得往屋檐底下躲。"
      ]);
    }]);
  }
  if (npcId === "wts" && S.ruyi >= 1) {
    ins([`借炉淬炼本命神兵 · 【${RUYI_STAGES[ruyiStage(S)].n}】`, () => G.defer(() => openRuyiPanel(G), 0)]);
  }
}

/* ---------- 各章地图「如意金箍棒」获取与专属升级奇物探索点 ---------- */
export function ruyiWorldSpots(G, grantRuyi) {
  const S = G.S, mapId = G.mapId, out = [];
  if (!S) return out;

  if (mapId === "town") {
    // 1. 东岸锁龙瀑布寒潭畔：初获一阶【乌铁定海杆】
    if (!S.ruyi) {
      out.push({
        x: 19.6, z: 39.1, r: 2.6, text: "探查潭底震颤的乌铁",
        fn: () => {
          G.API.say("锁龙寒潭", [
            "（瀑布激流冲刷的寒潭浅滩下，斜插着一根碗口粗、满是黑铁水锈的沉重长杆。你刚一靠近，潭水竟随铁杆微微共鸣沸腾！）"
          ], [
            ["运起全身气力 · 拔出定海铁杆！", () => {
              S.ruyi = 1;
              if (S.q.sq_ruyi == null) { S.q.sq_ruyi = 1; } else if (S.q.sq_ruyi === 0) G.API.next("sq_ruyi");
              grantRuyi();
              G.sfx.boom(); G.sfx.level();
              G.fx.petKunTide(19.8, G.groundH(19.8, 39.8), 39.8, 2.8);
              G.fx.pillar(G.P.x, G.P.y, G.P.z, 0xffe066, 0.65);
              G.gfx.shake = Math.max(G.gfx.shake, 0.4);
              G.ui.zone("神兵择主 · 乌铁定海杆", "解锁成长流派【棍修】 · 随各图奇物不断进化");
              G.API.say("旁白", [
                "（轰——！潭水炸起丈许白浪！重逾百斤的乌黑铁杆在你掌中一颤，竟如久逢故主般轻了几分！）",
                "（已在菜单「装备」中收入并可随时切换【乌铁定海杆】！带回镇西王记铁铺给学徒石小锤看看，他或许认得此物来历。）"
              ]);
              G.checkQuests();
            }],
            ["暂且不碰", null]
          ]);
        }
      });
    }

    // 2. 青云镇专属升级奇物：西北猎户矿场深处赤火岩缝 -> 【赤阳地火精】
    if (!S.flags.gotRuyiMat1 && (S.ruyi >= 1 || S.q.sq_ruyi != null)) {
      out.push({
        x: -23.6, z: 15.6, r: 2.2, text: "采掘岩缝赤阳地火精",
        fn: () => {
          S.flags.gotRuyiMat1 = 1; bagAdd(S, "ruyi_mat1", 1);
          G.sfx.pickup(); G.sfx.quest();
          G.fx.sparkle(-23.6, G.groundH(-23.6, 15.6) + 0.5, 15.6, 0xff8a30, 18);
          G.ui.toast("获青云镇奇物 · 【赤阳地火精】（可找石小锤升阶神棒）");
          G.API.say("旁白", ["（矿脉最深处的滚烫岩缝里凝着一团赤金火髓——正是洗褪定海铁杆千年黑锈的第一章专属奇物【赤阳地火精】！）"]);
        }
      });
    }
  }

  if (mapId === "sect") {
    // 3. 青云山专属升级奇物：后山剑冢东侧古陨裂隙（或试炼林古碑旁：若已入后山在剑冢拾取，同时铁甲傀儡首领击败亦保底掉落）
    if (!S.flags.gotRuyiMat2) {
      out.push({
        x: 4.6, z: -51.5, r: 2.4, text: "汲取古陨裂隙中的龙煞金髓",
        fn: () => {
          S.flags.gotRuyiMat2 = 1; bagAdd(S, "ruyi_mat2", 1);
          G.sfx.pickup(); G.sfx.level();
          G.fx.pillar(4.6, G.groundH(4.6, -51.5), -51.5, 0xffd858, 0.55);
          G.ui.toast("获青云山奇物 · 【剑冢龙煞金髓】（可唤醒三阶如意金箍棒！）");
          G.API.say("旁白", ["（剑冢古碑旁的一道太古陨铁裂痕中，凝结着一滴灿若黄金的庚金龙髓！集齐寒冰铁找演武坪的石小锤，便可令神棒觉醒真名【如意金箍棒】！）"]);
        }
      });
    }
  }

  if (mapId === "sea") {
    // 4. 东海望潮镇初探升级奇物：海中灵礁北侧礁隙 -> 【定海神珍铁髓】
    if (!S.flags.gotRuyiMat3) {
      out.push({
        x: -8.6, z: 18.8, r: 2.3, text: "拾取灵礁同源神珍铁髓",
        fn: () => {
          S.flags.gotRuyiMat3 = 1; bagAdd(S, "ruyi_mat3", 1);
          G.sfx.pickup(); G.sfx.level();
          G.fx.petKunTide(-8.6, G.groundH(-8.6, 18.8), 18.8, 2.5);
          G.ui.toast("获东海奇物 · 【定海神珍铁髓】（可晋升四阶齐天·如意金箍棒！）");
          G.API.say("旁白", LINES.iron);
        }
      });
    }
  }

  return out;
}
