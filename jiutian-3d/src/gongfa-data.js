import { STAR_ARTS } from "./ziwei-arts.js";
import { resolveIconUrl } from "./items.js";
import { CITY_ARTS } from "./gongfa-ch4.js";
import { ARTS5 } from "./gear-ch5.js";
import { SEA_ARTS } from "./gongfa-sea.js";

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

/* ---------- 功法总表（严格区分「专器绑定功法」与「跨流派通用体术/道法/身法」） ---------- */
export const WEAPON_REQ_NAMES = {
  sword: "需持剑",
  saber: "需持战刀/巨刀/双刃",
  gourd: "需佩养剑葫",
  mage:  "需持灵杖/拂尘",
  body:  "需佩拳套/长枪"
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

Object.assign(GONGFA, SEA_ARTS, CITY_ARTS, ARTS5, STAR_ARTS);
// 仅用于历史角色保底，购买白板武器不传功。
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
