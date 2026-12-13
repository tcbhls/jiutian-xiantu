// 第三章数据契约；事件控制与逐句定稿分别放在 chapter3.js 和 ch3-lines.js。
export const REALMS3 = [
  { n: "金丹初期", hp: 600, mp: 250, atk: 74, need: 1300 },
  { n: "金丹中期", hp: 680, mp: 280, atk: 84, need: 1600 },
  { n: "金丹后期", hp: 760, mp: 310, atk: 94, need: 2000 },
  { n: "金丹圆满", hp: 850, mp: 340, atk: 104, need: 2500, gate: "元婴" }
];
/** 大境界关口：哪一章开放（未开放时修为停在瓶颈）。key 是 REALMS 里 gate 的名字 */
export const GATES = { 金丹: (S) => !!S.flags.chapter2, 元婴: S => !!S.flags.chapter3, 化神: S => !!S.flags.chapter4 };


// 基础数值在此登记，秘境缩放与护礁削弱只写实例。
function enemy(n, model, hp, atk, xp, coin, drop, stats) {
  return { n, model, hp, atk, xp, coin, drop, r: .48, range: 1.9, spd: 3.4, wind: .54, cd: 1.38, aggro: 8, leash: 14, ai: model, seaAI: !stats.ai, ...stats };
}
const cores = [["core2", 1], ["iceiron", 1]];
export const FOES3 = {
  crab: enemy("铁甲礁蟹","crab",260,34,28,[12,20],[["iceiron",.25],["core2",.2]],{ marine: 1, spd: 2.75, r: .6, respawn: 42, aggro: 5 }),
  eel: enemy("雷纹海鳗妖","eel",240,38,32,[14,22],[["core2",.3],["redherb",.25]],{ marine: 1, ranged: 1, spd: 3.8, respawn: 45, aggro: 6 }),
  scout_blood: enemy("血煞凿阵暗探","scout_blood",480,46,65,[45,65],[["core2",.8],["iceiron",.5]],{ elite: 1, spd: 4.6 }),
  tianji_enf: enemy("天机阁执律斥候","tianji_enf",520,48,75,[50,70],[["core2",.8]],{ elite: 1, ranged: 1 }),
  heisha_hunter: enemy("黑煞宗追魂使","heisha_hunter",580,54,90,[65,90],cores,{ elite: 1, spd: 4.8, cd: 1.2 }),
  siren_gen: enemy("黑潮海妖统领","siren_gen",1450,58,180,[120,160],cores,{ boss: 1, summon: "crab", range: 2.6, r: .72,
    intro: ["黑潮海妖统领","守住南岸阵心"], rage: "潮涌加急 · 三叉戟破阵" }),
  tide_avatar: enemy("黑潮化身·蚀脉鲲影","tide_avatar",2400,66,360,[240,320],[["core2",1],["pojing",.6]],{ boss: 1, marine: 1, range: 2.7, phase2: .5,
    intro: ["黑潮化身·蚀脉鲲影","深渊之底传来一声哀鸣"], rage: "蚀脉钉显形 · 破招可打断吞噬", rageTint: 0xff708e, r: .92, aggro: 24, leash: 99 }),
  ycs_spar: enemy("云裳","ycs",1750,51,0,[0,0],[],{ ai: "duelist", phase2: .5, rage: "潮生剑起 · 雷雨论剑", leash: 99, waveColor: 0x66ccff }),
  jxm_wrath: enemy("季小满","jxm",950,56,0,[0,0],[],{ ai: "duelist", elite: 1, leash: 40, spd: 4.6 })
};
export const SPAWNS3 = {
  sea: [["crab",17.8,9],["eel",21.5,12.4],["crab",18.9,15.8],["eel",23,7.1],["crab",-13,5.3]],
  penglai: []
};
export const CHESTS3 = [];
export const NPCS3 = {
  scr: { map: "sea", n: "守祠人", tt: "海神祠祝", look: "wxz", x: 3.4, z: -16.2, face: -.4, like: "g" },
  ay_sea: { map: "sea", n: "阿萤", tt: "游历卦师", look: "ay", relId: "ay", x: 10.5, z: 1.8, like: "g", romance: 1 },
  jwy: { map: "sea", n: "季无涯", tt: "重伤散修", look: "jwy", x: -16.5, z: -18.5, like: "w", hidden: s => !!s.flags.jwyMet },
  ycs_pl: { map: "penglai", n: "云裳", tt: "蓬莱守岛剑修", look: "ycs", relId: "ycs", x: -15.5, z: -6, like: "o", romance: 1, hidden: s => !!s.duelOn },
  chzr: { map: "penglai", n: "沧海真人", tt: "蓬莱岛主", look: "chzr", x: 0, z: -11.5, like: "h" },
  dsou: { map: "penglai", n: "钓叟", tt: "孤礁垂钓叟", look: "dsou", x: 18.2, z: 8.5, like: "d" },
  jxm: { map: "penglai", n: "季小满", tt: "孤傲女剑客", look: "jxm", x: 9.5, z: -4.5, like: "w", hidden: s => !!s.flags.jxmFallen },
  lzw_pl: { map: "penglai", n: "陆醉翁", tt: "天涯酒剑仙", look: "lzw", x: -18.5, z: -10.5, like: "d", hidden: s => !s.flags.cellarMet }
};
const sea = (d,x,z) => ({ d, map: "sea", at: () => [x,z] });
const island = (d,x,z) => ({ d, map: "penglai", at: () => [x,z] });
const hall = d => island(d,0,-11.5);
export const QUESTS3 = {
  c3m1: { n: "东海来信", ch: 3, steps: [
    { ...sea("习得《御剑术·驭空篇》，从菜单「远行」前往东海望潮镇",7,2.5), done: S => !!S.flags.seaArrived },
    sea("去海神祠拜访守祠人",3.4,-16.2)] },
  c3m2: { n: "潮退之阶", ch: 3, steps: [
    sea("入夜御剑登西南灵礁，调查古阶，击败凿阵暗探",-10,21),
    sea("携铁钎回海神祠，或到南端栈桥交给守祠人",3.4,-16.2)] },
  c3m3: { n: "蓬莱问道 · 碧海孤剑", ch: 3, steps: [
    hall("从栈桥乘舟或御剑赴蓬莱，见云裳与沧海真人"),
    island("入夜守卫南岸护礁台。可先赴听潮崖巡阵或拜访东礁钓叟",0,10.5),
    island("去后山海眼温泉替云裳驱寒",-14,-24.5), hall("回沧海殿领取镇海盟印")] },
  c3m4: { n: "黑潮之主", ch: 3, steps: [
    sea("持盟印返回望潮镇，御剑登灵礁，闯过幽冥黑潮秘境五层",-10,21),
    sea("查验血阵钉，决定鲲鹏幼崽的命运",-10,21), hall("将蚀脉血阵钉呈交沧海真人")] },
  sq_ay_sea: { n: "海雾、因果眼与惊雷夜", side: 1, ch: 3, steps: [
    sea("在晒网滩为阿萤摆脱天机阁追兵",10.5,1.8),sea("夜访晒网滩的阿萤",10.5,1.8)] },
  sq_dsou: { n: "直钩钓叟的三问", side: 1, ch: 3, steps: [island("静听东礁钓叟发问",18.2,8.5)] },
  sq_jwy: { n: "无涯遗泽 · 三十六痕剑匣", side: 1, ch: 3, steps: [
    island("把无涯古剑匣交给季小满",9.5,-4.5),island("帮季小满击退追魂使",9.5,-4.5)] }
};
export const TALK3 = Object.fromEntries(Object.keys(NPCS3).map(id => [id, (S,A) => A.chapterTalk(id)]));
