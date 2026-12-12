// 功法修炼与 Q / E / U 三槽自由配招系统
// 核心设计理念：
// 1. 普通兵器只决定「修行路线与普攻形态」，主动技能由主角自主修习、升重并装配到 Q / E / U 三槽的【功法】决定；
// 2. 唯有【如意金箍棒】等传世特殊奇兵自带器灵专属神通（握持时接管 Q/E，U 槽仍可自由搭配自修功法）；
// 3. 持对应流派兵器施展本道统功法时触发「器法合一」（威力 +20% · 灵力消耗 -15%），亦可跨流派自由兼修护体/医道/雷法/身法。
import { THREE } from "./gfx.js";
import { coinIcon, resolveIconUrl } from "./items.js";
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

const rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

/* ---------- 功法专属高精国风仙侠矢量图标库（统一深墨描边 #1c1816 + 暖金/流派灵光 + #fff5e6 象牙白高光） ---------- */
export const GF_ICONS = {
  sword_bolt:  resolveIconUrl("icons/skills/s1.svg"),
  sword_rain:  resolveIconUrl("icons/skills/s2.svg"),
  thunder:     resolveIconUrl("icons/skills/s3.svg"),
  // 疾风连环剑：三道折线青电破风轨迹 + 锋利青锋剑尖与金星电芒
  sword_rush:  mkSvg(`<path d="M16,96 L58,58 L46,48 L96,18" fill="none" stroke="#1c1816" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><path d="M16,96 L58,58 L46,48 L96,18" fill="none" stroke="#62d8f8" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M22,92 L58,58 L48,48 L92,22" fill="none" stroke="#fff5e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M36,110 L86,74 M14,66 L54,28" stroke="#e0b34a" stroke-width="5" stroke-linecap="round" opacity=".9"/><polygon points="116,12 96,42 86,32" fill="#fff5e6" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><circle cx="58" cy="58" r="6" fill="#ffe680" stroke="#1c1816" stroke-width="3"/>`),
  // 寒霜剑阵：底部六芒冰阵 + 三柄倒插玄冰仙剑 + 雪晶星芒
  sword_frost: mkSvg(`<ellipse cx="64" cy="96" rx="46" ry="18" fill="#1c384a" stroke="#1c1816" stroke-width="6"/><ellipse cx="64" cy="96" rx="38" ry="13" fill="none" stroke="#7fe8ff" stroke-width="4" stroke-dasharray="12 6"/><polygon points="64,14 74,34 69,92 64,104 59,92 54,34" fill="#9beeff" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><line x1="64" y1="22" x2="64" y2="92" stroke="#fff5e6" stroke-width="4"/><rect x="48" y="34" width="32" height="9" rx="3" fill="#e0b34a" stroke="#1c1816" stroke-width="4"/><polygon points="34,32 42,46 46,90 40,94 34,48" fill="#6ac8f0" stroke="#1c1816" stroke-width="4"/><polygon points="94,32 86,46 82,90 88,94 94,48" fill="#6ac8f0" stroke="#1c1816" stroke-width="4"/><circle cx="24" cy="64" r="5" fill="#fff5e6"/><circle cx="104" cy="64" r="5" fill="#fff5e6"/>`),
  // 断岳刀法：赤金弯月烈焰刀罡 + 裂地岩纹与白热刀锋
  saber_wave:  mkSvg(`<path d="M18,96 C26,48 64,20 112,24 C86,40 62,64 46,104 Z" fill="#d84220" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><path d="M26,90 C34,52 66,30 104,30 C82,44 62,64 48,94 Z" fill="#e0b34a"/><path d="M32,82 C42,54 68,36 96,34" fill="none" stroke="#fff5e6" stroke-width="6" stroke-linecap="round"/><path d="M16,110 L42,98 L64,110 L92,98 L112,108" fill="none" stroke="#1c1816" stroke-width="9" stroke-linecap="round"/><path d="M18,110 L42,98 L64,110 L92,98 L110,108" fill="none" stroke="#ff9a38" stroke-width="4" stroke-linecap="round"/>`),
  // 狂风旋刀诀：双层赤金旋风弯刀轮 + 烈焰中心核
  saber_spin:  mkSvg(`<circle cx="64" cy="64" r="46" fill="none" stroke="#1c1816" stroke-width="18" stroke-dasharray="52 20"/><circle cx="64" cy="64" r="46" fill="none" stroke="#e06224" stroke-width="10" stroke-dasharray="50 22"/><path d="M64,14 A50,50 0 0,1 112,56 L92,52 A32,32 0 0,0 64,32 Z" fill="#e0b34a" stroke="#1c1816" stroke-width="5"/><path d="M64,114 A50,50 0 0,1 16,72 L36,76 A32,32 0 0,0 64,96 Z" fill="#e0b34a" stroke="#1c1816" stroke-width="5"/><path d="M22,42 A46,46 0 0,1 60,18" fill="none" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><path d="M106,86 A46,46 0 0,1 68,110" fill="none" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="64" r="15" fill="#c83224" stroke="#1c1816" stroke-width="5"/><circle cx="64" cy="64" r="6" fill="#fff5e6"/>`),
  // 血煞燃魂斩：暗红黑焰巨型十字裂空刀芒 + 嗜血灵珠
  saber_blood: mkSvg(`<path d="M18,22 L110,106 M110,22 L18,106" stroke="#1c1816" stroke-width="26" stroke-linecap="round"/><path d="M18,22 L110,106 M110,22 L18,106" stroke="#b81c28" stroke-width="16" stroke-linecap="round"/><path d="M24,28 L104,100 M104,28 L24,100" stroke="#ff5e52" stroke-width="7" stroke-linecap="round"/><path d="M36,40 L92,88 M92,40 L36,88" stroke="#fff0e6" stroke-width="3" stroke-linecap="round"/><circle cx="64" cy="24" r="8" fill="#ff3c4c" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="104" r="8" fill="#ff3c4c" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="22" r="2.5" fill="#fff5e6"/>`),
  // 灵剑护主诀：双层青金剑轨环 + 三柄向外护体仙剑
  gourd_orbit: mkSvg(`<circle cx="64" cy="64" r="38" fill="none" stroke="#1c1816" stroke-width="12" stroke-dasharray="28 12"/><circle cx="64" cy="64" r="38" fill="none" stroke="#78e8ff" stroke-width="5" stroke-dasharray="26 14"/><circle cx="64" cy="64" r="18" fill="#2a2220" stroke="#e0b34a" stroke-width="4"/><polygon points="64,8 73,34 64,42 55,34" fill="#fff5e6" stroke="#1c1816" stroke-width="4" stroke-linejoin="round"/><rect x="54" y="34" width="20" height="6" fill="#e0b34a" stroke="#1c1816" stroke-width="3"/><polygon points="114,90 86,88 82,78 92,71" fill="#e0b34a" stroke="#1c1816" stroke-width="4" stroke-linejoin="round"/><polygon points="14,90 36,71 46,78 42,88" fill="#e0b34a" stroke="#1c1816" stroke-width="4" stroke-linejoin="round"/>`),
  // 剑气倾城：倾斜朱红鎏金养剑葫 + 葫口倾泻而出的青金剑瀑
  gourd_storm: mkSvg(`<g transform="rotate(-32 42 42)"><circle cx="38" cy="56" r="20" fill="#c83824" stroke="#1c1816" stroke-width="6"/><circle cx="38" cy="28" r="14" fill="#e25234" stroke="#1c1816" stroke-width="6"/><rect x="26" y="38" width="24" height="7" rx="2" fill="#e0b34a" stroke="#1c1816" stroke-width="3"/></g><polygon points="108,34 86,62 78,56" fill="#fff5e6" stroke="#1c1816" stroke-width="4"/><polygon points="116,66 78,86 74,76" fill="#e0b34a" stroke="#1c1816" stroke-width="4"/><polygon points="94,104 60,114 60,104" fill="#7fe8ff" stroke="#1c1816" stroke-width="4"/><line x1="62" y1="62" x2="104" y2="38" stroke="#7fe8ff" stroke-width="5" stroke-linecap="round"/><line x1="56" y1="78" x2="108" y2="68" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><line x1="52" y1="94" x2="88" y2="104" stroke="#e0b34a" stroke-width="5" stroke-linecap="round"/>`),
  // 斩仙飞剑引：双翼鎏金斩仙巨剑 + 烈焰雷纹光环
  gourd_slay:  mkSvg(`<circle cx="88" cy="40" r="26" fill="none" stroke="#1c1816" stroke-width="9"/><circle cx="88" cy="40" r="26" fill="none" stroke="#ff9628" stroke-width="4" stroke-dasharray="14 6"/><polygon points="116,12 96,46 66,76 52,62 82,32" fill="#e0b34a" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="60" y1="68" x2="106" y2="22" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><polygon points="48,54 34,36 62,48" fill="#ffe678" stroke="#1c1816" stroke-width="4"/><polygon points="74,80 92,94 80,66" fill="#ffe678" stroke="#1c1816" stroke-width="4"/><line x1="22" y1="106" x2="56" y2="72" stroke="#1c1816" stroke-width="14" stroke-linecap="round"/><line x1="22" y1="106" x2="56" y2="72" stroke="#b82e24" stroke-width="7" stroke-linecap="round"/><circle cx="18" cy="110" r="7" fill="#e0b34a" stroke="#1c1816" stroke-width="4"/>`),
  // 玄冰寒岚：簇立多面立体玄冰尖刺 + 霜星光辉
  mage_ice:    mkSvg(`<polygon points="64,12 80,64 72,110 56,110 48,64" fill="#7fe8ff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><polygon points="34,38 50,74 44,108 26,104 20,70" fill="#52b8ec" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="94,38 108,70 102,104 84,108 78,74" fill="#52b8ec" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="64,20 72,62 64,100 56,62" fill="#fff5e6" opacity=".88"/><path d="M22,108 L106,108" stroke="#1c1816" stroke-width="7" stroke-linecap="round"/><circle cx="26" cy="28" r="5" fill="#fff5e6"/><circle cx="102" cy="26" r="5" fill="#fff5e6"/>`),
  // 三昧真火环：三瓣绽放赤金火焰莲花 + 白热真火芯
  mage_fire:   mkSvg(`<path d="M64,14 C86,38 96,62 84,92 C76,104 52,104 44,92 C32,62 42,38 64,14 Z" fill="#e84818" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M24,62 C18,86 36,104 58,104 C44,92 40,76 24,62 Z" fill="#d83214" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><path d="M104,62 C110,86 92,104 70,104 C84,92 88,76 104,62 Z" fill="#d83214" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><path d="M64,34 C76,52 80,70 72,88 C68,94 60,94 56,88 C48,70 52,52 64,34 Z" fill="#ffcf48" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="76" r="10" fill="#fff5e6"/>`),
  // 青木回春阵：医道八卦翠环 + 交错发光灵叶与金色灵露
  mage_wood:   mkSvg(`<circle cx="64" cy="68" r="44" fill="#183828" stroke="#1c1816" stroke-width="6"/><circle cx="64" cy="68" r="38" fill="none" stroke="#62e896" stroke-width="5" stroke-dasharray="16 8"/><path d="M64,18 C88,38 90,74 64,98 C38,74 40,38 64,18 Z" fill="#4cd882" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M64,28 C76,44 76,68 64,88 C52,68 52,44 64,28 Z" fill="#9cffbe"/><line x1="64" y1="26" x2="64" y2="96" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="54" r="6" fill="#fff5e6"/><circle cx="32" cy="36" r="5" fill="#ffe678"/><circle cx="96" cy="36" r="5" fill="#ffe678"/>`),
  // 金刚不坏功：古寺鎏金护体大金钟 + 钟乳钉与莲座钟钮
  body_shield: mkSvg(`<path d="M54,24 A10,10 0 0,1 74,24" fill="none" stroke="#1c1816" stroke-width="10"/><path d="M54,24 A10,10 0 0,1 74,24" fill="none" stroke="#ffe678" stroke-width="4"/><path d="M40,32 C34,54 28,78 20,102 L108,102 C100,78 94,54 88,32 C76,24 52,24 40,32 Z" fill="#e0b34a" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><path d="M48,38 C44,56 40,74 34,94 L94,94 C88,74 84,56 80,38 Z" fill="#ffdf78"/><line x1="32" y1="68" x2="96" y2="68" stroke="#1c1816" stroke-width="6"/><line x1="26" y1="88" x2="102" y2="88" stroke="#1c1816" stroke-width="6"/><circle cx="48" cy="54" r="5" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/><circle cx="64" cy="54" r="5" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/><circle cx="80" cy="54" r="5" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/>`),
  // 崩山裂地拳：炽金重拳轰砸裂岩 + 崩飞碎石震波
  body_slam:   mkSvg(`<rect x="36" y="18" width="56" height="46" rx="12" fill="#e0b34a" stroke="#1c1816" stroke-width="7"/><line x1="50" y1="42" x2="50" y2="62" stroke="#1c1816" stroke-width="5"/><line x1="64" y1="42" x2="64" y2="62" stroke="#1c1816" stroke-width="5"/><line x1="78" y1="42" x2="78" y2="62" stroke="#1c1816" stroke-width="5"/><rect x="44" y="24" width="40" height="12" rx="4" fill="#fff5e6"/><path d="M14,104 L36,84 L54,96 L64,78 L76,96 L94,84 L114,104" fill="none" stroke="#1c1816" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="M16,104 L36,84 L54,96 L64,78 L76,96 L94,84 L112,104" fill="none" stroke="#ff9a2e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><polygon points="22,74 30,68 28,80" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/><polygon points="106,74 98,68 100,80" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/>`),
  // 血气狂狮吼：威猛赤金咆哮狮首剪影 + 三道爆裂音波弧
  body_roar:   mkSvg(`<polygon points="48,24 62,36 74,48 68,64 76,82 58,92 48,104 34,92 18,86 22,64 16,44 32,36" fill="#d84220" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><circle cx="46" cy="64" r="20" fill="#e0b34a" stroke="#1c1816" stroke-width="5"/><polygon points="36,56 46,60 36,64" fill="#fff5e6"/><path d="M46,66 L64,62 L62,78 L46,74 Z" fill="#1c1816"/><path d="M78,42 A32,32 0 0,1 78,86" fill="none" stroke="#1c1816" stroke-width="12" stroke-linecap="round"/><path d="M78,42 A32,32 0 0,1 78,86" fill="none" stroke="#ffe478" stroke-width="6" stroke-linecap="round"/><path d="M96,26 A52,52 0 0,1 96,102" fill="none" stroke="#1c1816" stroke-width="12" stroke-linecap="round"/><path d="M96,26 A52,52 0 0,1 96,102" fill="none" stroke="#fff5e6" stroke-width="6" stroke-linecap="round"/>`),
  // 萤火幻身步：青碧八卦竹签萤火灯笼 + 飞舞金翠萤火虫
  misc_firefly:mkSvg(`<polygon points="64,14 96,34 32,34" fill="#b88442" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><rect x="40" y="34" width="48" height="54" rx="8" fill="#52e8a8" stroke="#1c1816" stroke-width="6"/><rect x="52" y="42" width="24" height="38" rx="4" fill="#d8fff0"/><line x1="64" y1="34" x2="64" y2="88" stroke="#1c1816" stroke-width="4"/><rect x="34" y="86" width="60" height="10" rx="3" fill="#e0b34a" stroke="#1c1816" stroke-width="5"/><path d="M64,96 L58,116 L64,112 L70,116 Z" fill="#d83828" stroke="#1c1816" stroke-width="4"/><circle cx="24" cy="48" r="6" fill="#ffe878" stroke="#1c1816" stroke-width="3"/><circle cx="104" cy="64" r="6" fill="#ffe878" stroke="#1c1816" stroke-width="3"/><circle cx="28" cy="78" r="4" fill="#fff5e6"/>`)
};

export const SCHOOL_NAMES = {
  sword: "剑道", saber: "刀道", gourd: "剑葫", mage: "五行术法", body: "体道", any: "奇门通用"
};

/* ---------- 18 门功法总表（严格区分「专器绑定功法」与「跨流派通用体术/道法/身法」） ---------- */
export const WEAPON_REQ_NAMES = {
  sword: "需持剑",
  saber: "需持战刀/巨刀",
  gourd: "需佩养剑葫",
  mage:  "需持灵杖/拂尘",
  body:  "需佩拳套"
};

export const GONGFA = {
  // —— 剑道功法（专器绑定：必须手持剑类兵刃方能装配与施展） ——
  gf_sword_bolt: {
    n: "青云御剑术", lb: "御剑", school: "sword", reqWeapon: "sword", tier: 1, mp: 11, cd: 2.2, ic: GF_ICONS.sword_bolt,
    d: "以手中佩剑引气极速直刺，穿透敌阵并打断蓄力（圆满可穿透四人）。",
    src: "观云灵台持剑引气入体，或向西街韩山请教基础剑诀领悟"
  },
  gf_sword_rush: {
    n: "疾风连环剑", lb: "疾剑", school: "sword", reqWeapon: "sword", tier: 1, mp: 15, cd: 4.5, ic: GF_ICONS.sword_rush,
    d: "持剑身化青电向前折线三连突刺斩，期间闪避无敌，专克远程与残敌。",
    src: "青云镇支线《折剑与温酒》助韩山重铸铁剑后亲授"
  },
  gf_sword_frost: {
    n: "寒霜剑阵", lb: "霜阵", school: "sword", reqWeapon: "sword", tier: 2, mp: 22, cd: 7.5, ic: GF_ICONS.sword_frost,
    d: "挥剑在前方布下持续 4.5 秒的玄冰剑域，周期绞杀阵内群敌并冻结迟缓。",
    src: "青云山后山荒废洞府参悟林远遗剑，或锻出【寒玉剑】共鸣领悟"
  },
  gf_sword_rain: {
    n: "万剑归宗", lb: "万剑", school: "sword", reqWeapon: "sword", tier: 2, mp: 28, cd: 9.5, ic: GF_ICONS.sword_rain,
    d: "擎剑凌空起剑阵，齐发九至十三柄天外追踪飞剑剿灭群敌。",
    src: "观云灵台蓬莱剑修云裳传授剑诀总纲"
  },

  // —— 刀道功法（专器绑定：必须手持单刀/巨刀方能装配与施展） ——
  gf_saber_wave: {
    n: "断岳刀法", lb: "断岳", school: "saber", reqWeapon: "saber", tier: 1, mp: 13, cd: 2.8, ic: GF_ICONS.saber_wave,
    d: "挥刀踏步劈出赤焰贴地刀罡，远距穿透破甲并震断敌方蓄力。",
    src: "西北矿棚救王屠户获传，或持战刀向王铁山/青云山武沧请教刀路"
  },
  gf_saber_spin: {
    n: "狂风旋刀诀", lb: "旋刀", school: "saber", reqWeapon: "saber", tier: 2, mp: 25, cd: 8.8, ic: GF_ICONS.saber_spin,
    d: "持刀化霸体移动赤焰旋风刀轮，四段全周重斩，期间减伤五成半。",
    src: "青云山演武坪持刀向武沧教习讨教刀道获传，或宗门宝库兑换"
  },
  gf_saber_blood: {
    n: "血煞燃魂斩", lb: "血斩", school: "saber", reqWeapon: "saber", tier: 2, mp: 18, cd: 6.8, ic: GF_ICONS.saber_blood,
    d: "燃自身一成当前气血挥刀轰出巨型血色十字裂空斩，残血增伤且命中吸血！",
    src: "击败南坡劫修首领厉坤，自【断岳巨刀】黑鳞刀意中领悟"
  },

  // —— 养剑葫功法（专器绑定：必须腰佩养剑葫芦方能催动葫中飞剑） ——
  gf_gourd_orbit: {
    n: "灵剑护主诀", lb: "护剑", school: "gourd", reqWeapon: "gourd", tier: 1, mp: 15, cd: 5.5, ic: GF_ICONS.gourd_orbit,
    d: "自腰间剑葫放出三至五柄实体飞剑环绕护身五秒半，自动切割近敌。",
    src: "醉仙楼西后巷地窖献酒奇遇，酒剑仙陆醉翁传授"
  },
  gf_gourd_storm: {
    n: "剑气倾城", lb: "剑雨", school: "gourd", reqWeapon: "gourd", tier: 2, mp: 28, cd: 9.2, ic: GF_ICONS.gourd_storm,
    d: "拍开养剑葫倾泻十二至十六道飞剑流光密集轰炸前方敌群。",
    src: "携美酒二次拜访后巷酒剑仙讨教，或锻出【紫金养剑葫】领悟"
  },
  gf_gourd_slay: {
    n: "斩仙飞剑引", lb: "斩仙", school: "gourd", reqWeapon: "gourd", tier: 2, mp: 22, cd: 6.2, ic: GF_ICONS.gourd_slay,
    d: "催动剑葫射出巨型鎏金斩仙剑贯杀强敌，必定暴击且对首领增伤 35%！",
    src: "入夜后在青云镇西墙鬼市货郎处购得古剑丸残篇"
  },

  // —— 五行术法（御杖大术需持灵杖/拂尘；掐诀雷咒与草木医阵可全流派通用兼修） ——
  gf_mage_ice: {
    n: "玄冰寒岚", lb: "玄冰", school: "mage", reqWeapon: "mage", tier: 1, mp: 14, cd: 3.4, ic: GF_ICONS.mage_ice,
    d: "借灵杖/拂尘引动寒脉，锁定敌群脚下引爆玄冰尖刺，大范围重创并冰封。",
    src: "青云山论道亭参悟五行古碑，或持桃木灵杖在观云灵台参悟聚灵古阵"
  },
  gf_mage_fire: {
    n: "三昧真火环", lb: "真火", school: "mage", reqWeapon: "mage", tier: 2, mp: 26, cd: 8.4, ic: GF_ICONS.mage_fire,
    d: "借法器结真火莲华震退四方近敌，并齐射五至七只追踪爆炎火鸦。",
    src: "青云山传功殿执事莫守拙处论法问心获授，或宗门宝库兑换"
  },
  gf_mage_thunder: {
    n: "五雷正法", lb: "五雷", school: "mage", genericTag: "通用雷咒", tier: 2, mp: 30, cd: 7.0, ic: GF_ICONS.thunder,
    d: "【通用掐诀雷法】引九天紫霄神雷锁定轰击并眩晕（持灵杖/拂尘享器法合一）。",
    src: "问剑台后拜清虚真人为师论道亲传，或宗门宝库兑换"
  },
  gf_mage_wood: {
    n: "青木回春阵", lb: "回春", school: "mage", genericTag: "通用医阵", tier: 1, mp: 20, cd: 11.0, ic: GF_ICONS.mage_wood,
    d: "【通用医道灵阵】脚下布五秒青木阵回血回灵并震敌（持灵杖/拂尘享器法合一）。",
    src: "完成青云山药圃葛老《葛老的药圃》或丹房纪霜《丹房入门》支线获授"
  },

  // —— 体道功法（肉身护体/狮吼与入门体修拳法不拘兵刃，各流派可兼修防身） ——
  gf_body_shield: {
    n: "金刚不坏功", lb: "金刚", school: "body", genericTag: "通用护体", tier: 1, mp: 12, cd: 6.5, ic: GF_ICONS.body_shield,
    d: "【通用肉身护体】震退近敌并凝结金钟护盾霸体反震（佩拳套享器法合一）。",
    src: "青云山演武坪举起千斤石锁，或向武沧领缠手带时获授"
  },
  gf_body_slam: {
    n: "崩山裂地拳", lb: "崩山", school: "body", reqArtOrWeapon: "body", genericTag: "通用拳法", tier: 2, mp: 22, cd: 7.8, ic: GF_ICONS.body_slam,
    d: "【体道重拳】猛跃双拳轰碎大地破甲眩晕（需佩拳套，或已入门体修流派真解方可跨兵刃施展）。",
    src: "青云镇支线《守门人的道》体修线共悟，或演武坪武沧印证体道获授"
  },
  gf_body_roar: {
    n: "血气狂狮吼", lb: "狮吼", school: "body", genericTag: "通用音功", tier: 1, mp: 16, cd: 7.2, ic: GF_ICONS.body_roar,
    d: "【通用气血音功】音波席卷周身五米，强制打断全场蓄力、眩晕并碎甲！",
    src: "青云镇外东岸锁龙瀑布「跃入瀑流·顶瀑淬体」时领悟"
  },

  // —— 天机奇门通用秘术 ——
  gf_misc_firefly: {
    n: "萤火幻身步", lb: "幻步", school: "any", genericTag: "通用身法", tier: 1, mp: 10, cd: 5.2, ic: GF_ICONS.misc_firefly,
    d: "【通用奇门身法】瞬步后撤无敌回灵，原地留萤火卦灯诱敌并爆开星芒致盲！",
    src: "青云镇支线《竹签与故人》替东街阿萤探望吴瞎子后获赠"
  }
};

/* 各流派初获该系第一把普通武器时默认附赠的入门基础功法（保底不空手） */
export const DEFAULT_STYLE_GF = {
  sword: "gf_sword_bolt",
  saber: "gf_saber_wave",
  gourd: "gf_gourd_orbit",
  mage:  "gf_mage_ice",
  body:  "gf_body_shield"
};

export const LV_NAMES = ["", "初窥", "小成", "圆满"];
export const UPGRADE_COSTS = {
  1: { xp: 80, coin: 60 },
  2: { xp: 200, coin: 150 }
};

/**
 * 严格判定某门功法在当前所持兵刃道统 curSid 下是否允许装入技能槽并施展：
 * 1. reqWeapon：专器绑定招式（剑法/刀法/剑葫技/御杖大术），必须当前手持对应流派武器！
 * 2. reqArtOrWeapon：高阶体道重拳（如《崩山裂地拳》），需佩戴拳套，或已正式入门体修流派（art_body）方可跨兵刃施展！
 * 3. 其余标有 genericTag 的通用护体/音功/掐诀雷咒/医阵/奇门身法：只要已习得即可跨兵刃自由装配。
 */
export function checkGongfaEquip(S, id, curSid) {
  const d = GONGFA[id];
  if (!d) return { ok: false, tag: "未知", reason: "未知功法" };
  if (!S || !S.gf || !S.gf[id]) return { ok: false, tag: "未习得", reason: `尚未修习《${d.n}》` };
  if (d.reqWeapon) {
    const tag = WEAPON_REQ_NAMES[d.reqWeapon] || "专器专用";
    if (curSid !== d.reqWeapon) {
      return { ok: false, tag, reason: `《${d.n}》属${SCHOOL_NAMES[d.school]}兵刃技，${tag}方能装配施展` };
    }
    return { ok: true, tag };
  }
  if (d.reqArtOrWeapon) {
    const artOk = !!(S.flags && S.flags["art_" + d.reqArtOrWeapon]);
    if (curSid !== d.reqArtOrWeapon && !artOk) {
      return {
        ok: false,
        tag: "需拳套或修体道",
        reason: `《${d.n}》需装备【拳套/缠手带】，或向武沧/赵大川修习【体修真解】后方可跨兵刃施展`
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
  if (!S.slots || typeof S.slots !== "object") S.slots = { q: null, e: null, u: null };
  const isRuyi = curSid === "rod";
  const used = new Set();
  for (const k of ["q", "e", "u"]) {
    if (isRuyi && (k === "q" || k === "e")) continue;
    const gid = S.slots[k];
    if (!gid || used.has(gid) || !checkGongfaEquip(S, gid, curSid).ok) {
      S.slots[k] = null;
    } else {
      used.add(gid);
    }
  }
  if (autoFill) {
    const usable = listUsableGongfa(S, curSid);
    const targetKeys = isRuyi ? ["u"] : ["q", "e", "u"];
    for (const k of targetKeys) {
      if (S.slots[k]) continue;
      // U 槽默认只在已拥有至少 3 门可用功法或已学通用大招时自动补入，保持前期简洁
      if (k === "u" && !isRuyi && usable.length < 3 && !S.flags?.gotS3) continue;
      const pick = usable.find((id) => !used.has(id));
      if (pick) { S.slots[k] = pick; used.add(pick); }
    }
  } else if (!isRuyi && !S.slots.q && !S.slots.e && !S.slots.u) {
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
  if (!S.slotPresets || typeof S.slotPresets !== "object") S.slotPresets = {};
  if (prevSid && prevSid !== "rod" && S.slots) {
    S.slotPresets[prevSid] = { q: S.slots.q || null, e: S.slots.e || null, u: S.slots.u || null };
  }
  S._manualEmpty = 0;
  if (nextSid === "rod") {
    sanitizeSlots(S, "rod", !S.slots?.u);
    return;
  }
  const saved = S.slotPresets[nextSid];
  if (saved) {
    S.slots = { q: saved.q || null, e: saved.e || null, u: saved.u || null };
    sanitizeSlots(S, nextSid, false);
    // 若旧记忆因升级前为空，则补齐当前本系可用功法
    if (!S.slots.q && !S.slots.e) sanitizeSlots(S, nextSid, true);
  } else {
    S.slots = { q: null, e: null, u: null };
    sanitizeSlots(S, nextSid, true);
  }
  S.slotPresets[nextSid] = { q: S.slots.q || null, e: S.slots.e || null, u: S.slots.u || null };
}

/** 确保存档功法字典 S.gf 与三槽配招 S.slots 完整、无损迁移老存档进度并强制剔除非本兵刃专属技能 */
export function ensureGongfa(S, curSid = "sword") {
  if (!S) return;
  if (!S.gf || typeof S.gf !== "object") S.gf = {};
  if (!S.slotPresets || typeof S.slotPresets !== "object") S.slotPresets = {};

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

  const firstInit = !S.slots || typeof S.slots !== "object";
  if (firstInit) S.slots = { q: null, e: null, u: null };
  // 若记录的上次校验兵刃道统与当前不同，自动执行流派配招切换与非法招式清洗
  if (S._lastSlotSid && S._lastSlotSid !== curSid) {
    const prev = S._lastSlotSid;
    S._lastSlotSid = curSid;
    switchWeaponSlots(S, prev, curSid);
  } else {
    S._lastSlotSid = curSid;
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
    const isRuyi = sid === "rod";
    if (chk.ok) {
      S._manualEmpty = 0;
      if (!isRuyi && !S.slots.q) S.slots.q = id;
      else if (!isRuyi && !S.slots.e && S.slots.q !== id) S.slots.e = id;
      else if (!S.slots.u && S.slots.q !== id && S.slots.e !== id) S.slots.u = id;
      if (sid !== "rod") S.slotPresets[sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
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
  const mp = Math.max(6, Math.round(d.mp * (match && d.school !== "any" ? 0.85 : 1)));
  const cd = +(d.cd * (lv === 3 ? 0.85 : lv === 2 ? 0.92 : 1)).toFixed(2);
  const lvMul = lv === 3 ? 1.34 : lv === 2 ? 1.16 : 1.0;
  const synMul = match && d.school !== "any" ? 1.2 : 1.0;
  return { d, lv, match, mp, cd, mul: lvMul * synMul };
}

/* ---------- 18 门功法的实战释放与持续场域更新 ---------- */
export function createGongfaRuntime(G, helpers) {
  const { dealHit, breakWind, nearestFoe, startSpin, startOrbit, grantBodyBuff } = helpers;
  const zones = []; // 地面持续阵法（寒霜剑阵 / 青木回春阵 / 萤火幻身灯）

  function clearZones() {
    for (const z of zones) if (z.mesh) disposeFxGroup(G.gfx.scene, z.mesh);
    zones.length = 0;
  }

  function execute(id) {
    const S = G.S, P = G.P, sid = G.EQ.curStyleId();
    const st = gongfaStats(S, id, sid); if (!st) return false;
    const { d, lv, mul } = st;
    const t = nearestFoe(12.5); if (t) P.face = Math.atan2(t.x - P.x, t.z - P.z);
    const dx = Math.sin(P.face), dz = Math.cos(P.face);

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
                G.damageFoe(f, P.atk * 2.85 * mul * bossMul * 1.72, true, p.dx, p.dz, 7.5);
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
          if (dist < 3.1 + f.d.r) dealHit(f, 1.3 * mul, fx / (dist || 1), fz / (dist || 1), 5.5, true);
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
                  for (const o of [...G.foes]) if (!o.dead && Math.hypot(o.x - x, o.z - z) < 1.9 + o.d.r) dealHit(o, 0.78 * mul, p.dx, p.dz, 3.2, true);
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
    const P = G.P, tNow = performance.now() * 0.001;
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]; z.t -= dt;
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
            const hAdd = Math.round(P.maxHp * (0.045 + z.lv * 0.01));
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
        if (z.t <= 0) {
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
      if (z.t <= 0) {
        if (z.mesh) disposeFxGroup(G.gfx.scene, z.mesh);
        zones.splice(i, 1);
      }
    }
  }

  /** 菜单「功法」页：严格按当前兵刃分组展示「可装配神通」与「需换对应兵刃的其他道统功法」 */
  function menuPage(reopen) {
    const S = G.S, acts = [], sid = G.EQ.curStyleId();
    ensureGongfa(S, sid);
    const isRuyi = S.eq.w === "w_ruyi";
    const curWeaponName = G.EQ.curWeaponName ? G.EQ.curWeaponName() : (SCHOOL_NAMES[sid] || "当前兵刃");
    let body = `<div class="row"><span>当前手持兵刃</span><span><b>${curWeaponName}</b> · <b>${SCHOOL_NAMES[sid] || "棍道·本命奇兵"}</b></span></div>`
      + `<p><small>${isRuyi
        ? "如意金箍棒自带器灵专属 Q/E 神通；U 槽可装配任意【通用体术/雷咒/医阵/身法】。"
        : "规则：兵刃专精技（剑法/刀法/剑葫/御杖术）须持对应武器方能施展；通用体术、拳法、掐诀雷咒与奇门身法可跨兵刃兼修（每个流派自动记忆独立配招）。"}</small></p>`;

    // 当前三槽总览
    const slotLabels = [["q", "一式 (Q)"], ["e", "二式 (E)"], ["u", "三式 (U)"]];
    let slotLine = "";
    for (const [sk, sn] of slotLabels) {
      if (isRuyi && (sk === "q" || sk === "e")) {
        const rst = G.EQ.curStyle();
        slotLine += `<div class="row"><span>${sn} · <b class="tag">[奇兵器灵]</b></span><span><b>《${rst[sk].n}》</b>（随金箍棒升阶进化）</span></div>`;
      } else {
        const gid = S.slots[sk], gd = gid && GONGFA[gid];
        const k = acts.length;
        if (gd) {
          acts.push(() => {
            S.slots[sk] = null;
            if (!S.slots.q && !S.slots.e && !S.slots.u) S._manualEmpty = 1;
            if (sid !== "rod") S.slotPresets[sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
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
      const eqSlot = ["q", "e", "u"].find((k) => !(isRuyi && (k === "q" || k === "e")) && S.slots[k] === id);
      let btns = `<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">`;
      if (usable) {
        btns += `<div style="display:flex;gap:4px">`;
        for (const [sk, lb] of [["q", "Q"], ["e", "E"], ["u", "U"]]) {
          if (isRuyi && (sk === "q" || sk === "e")) continue;
          const on = S.slots[sk] === id, idx = acts.length;
          acts.push(() => {
            const recheck = checkGongfaEquip(S, id, G.EQ.curStyleId());
            if (!recheck.ok) return G.ui.toast(recheck.reason);
            for (const ok of ["q", "e", "u"]) if (S.slots[ok] === id) S.slots[ok] = null;
            S.slots[sk] = on ? null : id;
            S._manualEmpty = !S.slots.q && !S.slots.e && !S.slots.u ? 1 : 0;
            if (sid !== "rod") S.slotPresets[sid] = { q: S.slots.q, e: S.slots.e, u: S.slots.u };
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
        const c = UPGRADE_COSTS[lv], ok = S.xp >= c.xp && S.coin >= c.coin, uIdx = acts.length;
        acts.push(() => {
          if (S.xp < c.xp) return G.ui.toast(`修为不足（需 ${c.xp} 修为）`);
          if (S.coin < c.coin) return G.ui.toast(`灵石不足（需 ${c.coin} 灵石）`);
          S.xp -= c.xp; G.P.xp = S.xp; S.coin -= c.coin; S.gf[id] = lv + 1;
          G.sfx.level(); G.fx.sparkle(G.P.x, G.P.y + 1.1, G.P.z, 0xffe066, 14);
          G.ui.toast(`《${d.n}》突破至【${LV_NAMES[lv + 1]}】！威力大增！`);
          G.refreshHud(); G.save(); reopen();
        });
        btns += `<button class="op${ok ? "" : " dis"}" style="padding:2px 6px;font-size:.85em" data-i="${uIdx}">升${LV_NAMES[lv + 1]}(${c.xp}修/${c.coin}石)</button>`;
      }
      btns += `</div>`;

      const reqBadge = usable
        ? (d.reqWeapon ? ` <span class="tag">[本器专精]</span>` : ` <span class="tag">[${chk.tag}]</span>`)
        : ` <span class="tag" style="color:#c84b31">[${chk.tag}]</span>`;
      const synTag = usable && match && d.school !== "any" && !isRuyi ? ` <span class="tag">[器法合一+20%]</span>` : "";
      return `<div class="li"${usable ? "" : ' style="opacity:.72"'}><span class="it-slot"><img class="it-ic" src="${d.ic}" alt=""></span>`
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
        const reqTxt = d.reqWeapon ? WEAPON_REQ_NAMES[d.reqWeapon] : (d.genericTag || "通用");
        body += `<div class="li" style="opacity:.78"><span class="it-slot"><img class="it-ic" src="${d.ic}" alt="" style="filter:grayscale(1);opacity:.55"></span>`
          + `<div><b>《${d.n}》</b> <small>[${SCHOOL_NAMES[d.school]} · ${reqTxt}]</small><br><small>修习机缘：${d.src}</small></div></div>`;
      }
    }
    return { body, acts };
  }

  return { execute, update, clearZones, menuPage };
}
