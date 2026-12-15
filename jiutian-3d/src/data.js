// 游戏数据：境界、敌人、人物、对话、任务。想加内容主要改这里。
import { DESTINY_QUESTS } from "./ziwei-data.js";
import { ALTAR, CAMP } from "./world.js";
import { FOES2, SPAWNS2, CHESTS2, NPCS2, QUESTS2, TALK2, LIKES1 } from "./data-ch2.js";
import { NPCS5, QUESTS5 } from "./data-ch5.js";
import { FOES5, SPAWNS5 } from "./foes-ch5.js";
import { NPCS4, QUESTS4, REALMS4 } from "./data-ch4.js";
import { FOES4, SPAWNS4 } from "./foes-ch4.js";
import { REALMS3, GATES, FOES3, SPAWNS3, CHESTS3, NPCS3, QUESTS3, TALK3 } from "./data-ch3.js";
import { OPEN_NPCS, OPEN_QUESTS } from "./open-world.js";
export { GATES };

/* ---------- 境界：炼气四重 → 筑基（本篇上限） ---------- */
export const REALMS5 = [
  {n:"化神初期",hp:1700,mp:630,atk:200,need:8200},
  {n:"化神中期",hp:1920,mp:695,atk:223,need:10200},
  {n:"化神后期",hp:2160,mp:765,atk:248,need:12600},
  {n:"化神圆满",hp:2420,mp:840,atk:275,need:15600,gate:"炼虚"}
];
export const REALMS = [
  { n: "凡人",     hp: 100, mp: 40,  atk: 10, need: 30 },
  { n: "炼气初期", hp: 130, mp: 55,  atk: 13, need: 70 },
  { n: "炼气中期", hp: 165, mp: 70,  atk: 17, need: 130 },
  { n: "炼气后期", hp: 205, mp: 88,  atk: 22, need: 210 },
  { n: "炼气圆满", hp: 250, mp: 108, atk: 28, need: 320 },
  { n: "筑基初期", hp: 330, mp: 140, atk: 38, need: 450 },
  { n: "筑基中期", hp: 390, mp: 165, atk: 46, need: 600 },
  { n: "筑基后期", hp: 450, mp: 190, atk: 54, need: 800 },
  { n: "筑基圆满", hp: 520, mp: 215, atk: 62, need: 1000, gate: "金丹" },     // 圆满之后要在打坐处手动结丹（第三章开放）
  ...REALMS3,
  ...REALMS4, ...REALMS5
];
export const SKILLS = { s1: { n: "御剑术", mp: 12, cd: 2.2, mul: 1.7, unlock: 0 }, s2: { n: "万剑归宗", mp: 30, cd: 10, mul: 0.75, unlock: 2 }, s3: { n: "五雷咒", mp: 35, cd: 7, mul: 3.0, unlock: 5, r: 2.4 } };

/* ---------- 敌人 ---------- */
export const FOES = {
  wolf:   { n: "野狼",       model: "wolf",   quad: "wolf", ai: "beast", hp: 46,  atk: 9,  spd: 4.3, xp: 9,  coin: [3, 7],   r: 0.42, range: 1.5, wind: 0.42, cd: 1.5, aggro: 8, respawn: 40, drop: [["core1", 0.2]] },
  alpha:  { n: "狼王",       model: "alpha",  quad: "alpha", ai: "beast", lh: 1.5, hp: 300, atk: 17, spd: 4.7, xp: 45, coin: [25, 40], r: 0.6,  range: 1.9, wind: 0.5,  cd: 1.3, aggro: 10, elite: 1, once: "alphaDead", countAs: "wolf", drop: [["core1", 1]] },
  bandit: { n: "劫修喽啰",   model: "bandit", hp: 120, atk: 14, spd: 3.3, xp: 16, coin: [8, 15],  r: 0.4,  range: 1.6, wind: 0.5,  cd: 1.7, aggro: 9 },
  archer: { n: "劫修弓手",   model: "archer", ai: "ranged", hp: 80,  atk: 15, spd: 3.0, xp: 16, coin: [8, 15],  r: 0.4,  range: 9,   wind: 0.8,  cd: 2.4, aggro: 12, ranged: 1 },
  boss:   { n: "劫修首领·厉坤", model: "boss", ai: "likun", hp: 1500, atk: 26, spd: 3.5, xp: 160, coin: [180, 220], r: 0.62, range: 2.3, wind: 0.62, cd: 1.5, aggro: 14, boss: 1, once: "bossDead", intro: ["劫修首领 · 厉坤", "“又来一个送死的。”"], slain: ["厉坤伏诛", "南坡劫修营地已破"], rage: "厉坤暴怒 · 攻势更急" }
};
Object.assign(FOES, FOES2, FOES3, FOES4, FOES5);
/* 敌人字段：once 击杀后置该旗标且不再出现 / respawn 秒后重生 / countAs 计数归到哪类 / slain 首领倒下时的大字 / rage 二阶段提示 */

/* 刷怪点：按地图分组，[类型, x, z, 出现条件(S)?] */
export const SPAWNS = { town: [
  ["wolf", -14, 26], ["wolf", -18.5, 29], ["wolf", -12.5, 32], ["wolf", -20.5, 26.5], ["wolf", -16, 33.5],
  ["wolf", 7, 33], ["wolf", 10.5, 35.5], ["wolf", -5, 36],
  ["alpha", -21, 32.5],
  ["bandit", -3, 48.5], ["archer", 4.5, 49.5],
  ["bandit", CAMP.x - 3.5, CAMP.z - 3], ["bandit", CAMP.x + 3.5, CAMP.z - 2.5], ["archer", CAMP.x - 5, CAMP.z + 1.5], ["archer", CAMP.x + 5.2, CAMP.z + 1],
  ["boss", CAMP.x, CAMP.z + 2.6]
], sect: SPAWNS2.sect, ...SPAWNS3, ...SPAWNS4, ...SPAWNS5 };
SPAWNS.town.push(...SPAWNS2.town);

/* 宝箱：id 存档用，不可重复 */
export const CHESTS = [
  { id: "camp", map: "town", x: CAMP.x + 2.6, z: CAMP.z + 5.6, ry: Math.PI, loot: { coin: 120, pot: 3 } },
  { id: "den", map: "town", x: -23.5, z: 34.5, ry: 0.6, loot: { coin: 45, pot: 2 } },
  { id: "altar", map: "town", x: ALTAR.x + 1.8, z: ALTAR.z - 1.6, ry: 0.6, loot: { coin: 25, pot: 1 } },
  ...CHESTS2, ...CHESTS3
];

/* ---------- 人物 ---------- */
export const NPCS = {
  lsn: { n: "柳三娘", tt: "醉仙楼掌柜", look: "lsn", x: 1.6, z: -5.2, face: 0.2 },
  zdc: { n: "赵大川", tt: "守城卫", look: "zdc", x: -3.4, z: 11.6, face: 0.5 },
  wxz: { n: "吴瞎子", tt: "茶摊说书人", look: "wxz", x: -6.6, z: 6.0, face: 0.4, sit: 0 },
  swl: { n: "苏婉娘", tt: "豆腐坊娘子", look: "swl", x: 8.4, z: 0.2, face: -0.7 },
  han: { n: "韩山", tt: "铁剑散修", look: "han", x: -8.2, z: -0.4, face: 0.9 },
  zzs: { n: "周执事", tt: "青云宗外门执事", look: "zzs", x: 5.6, z: 6.2, face: -0.5 },
  ycs: { n: "云裳", tt: "蓬莱剑修", look: "ycs", x: ALTAR.x - 1.1, z: ALTAR.z + 2.0, face: 2.6, hidden: (S) => !S.flags.ycs }
};
NPCS.ysr = { n: "苗姑", tt: "驭兽人", look: "ysr", x: 10.4, z: 6.4, face: -0.6, like: "c" };
for (const id in LIKES1) NPCS[id].like = LIKES1[id];
Object.assign(NPCS, NPCS2, NPCS3, NPCS4, NPCS5, OPEN_NPCS);
for (const id of ["ay","jxm","lsn","jsh","ycs","gqh"]) NPCS[id].romance = 1;

/* ---------- 任务：主线四环 + 支线 ---------- */
export const QUESTS = {
  m1: { n: "初入青云", steps: [
    { d: "去醉仙楼找掌柜柳三娘打听消息", at: () => [1.6, -5.2] },
    { d: "向城门的守卫赵大川报到", at: () => [-3.4, 11.6] }
  ] },
  m2: { n: "南坡狼患", steps: [
    { d: (S) => `出城向西南，清剿草甸上的野狼（${Math.min(4, S.count.wolf || 0)}/4）`, at: () => [-15, 28], done: (S) => (S.count.wolf || 0) >= 4 },
    { d: "回城门向赵大川复命", at: () => [-3.4, 11.6] }
  ] },
  m3: { n: "引气入体", steps: [
    { d: "去镇东南的观云灵台，在阵心打坐", at: () => [ALTAR.x, ALTAR.z], done: (S) => S.realm >= 1 },
    { d: "灵台上似乎有人——与她说话", at: () => [ALTAR.x - 1.1, ALTAR.z + 2.0] }
  ] },
  m4: { n: "南坡劫修", steps: [
    { d: "过溪上木桥，闯入南坡营地，击败劫修首领厉坤", at: () => [CAMP.x, CAMP.z], done: (S) => S.flags.bossDead },
    { d: "回城门向赵大川报信", at: () => [-3.4, 11.6] }
  ] },
  s1: { n: "三娘的青灵草", side: 1, steps: [
    { d: (S) => `在镇外草甸采集青灵草（${Math.min(5, S.herb || 0)}/5）`, at: () => [-15, 28], done: (S) => (S.herb || 0) >= 5 },
    { d: "把青灵草交给柳三娘", at: () => [1.6, -5.2] }
  ] }
};
Object.assign(QUESTS, QUESTS2, QUESTS3, QUESTS4, QUESTS5, OPEN_QUESTS, DESTINY_QUESTS);

/* ---------- 对话 ----------
 * 每个 NPC 一个函数：收到存档 S 和接口 A，返回 { who, lines:[...], ops:[[文案, 回调]] }。
 * A.start(任务) / A.next(任务) / A.give({coin, xp, pot}) / A.flag(名) / A.fav(id, n) / A.say(...) 继续说 / A.heal()
 */
const q = (S, id) => S.q[id];            // undefined 未接；数字 = 当前步骤；"done" 已完成
export const TALK = {
  lsn(S, A) {
    const who = "柳三娘";
    if (q(S, "m1") === 0) return { who, lines: ["（她指节敲着柜台，上下打量你）面生的小道友，头回来青云镇吧？", "热汤管够，酒钱可不赊。……想打听修行的门路？", "那你得先去城门找赵大川登个记。那憨货管着进出，镇外的事他最清楚。"], end: () => { A.next("m1"); A.fav("lsn", 2); } };
    if (q(S, "s1") === 1) return { who, lines: ["（她掂了掂那捆带露水的青灵草，嘴角终于有了点笑意）成色不错。", "说好的酬劳，一文不少。这两枚回春丹是添头——别死在外头，回头还得来我这儿喝酒呢。"], end: () => { A.done("s1"); A.give({ coin: 60, pot: 2, xp: 20 }); A.fav("lsn", 10); } };
    const ops = [];
    if (q(S, "s1") == null && q(S, "m1") !== 0) ops.push(["三娘可有烦心事？", () => A.say(who, ["后厨酿灵酒缺青灵草。镇外西南那片草甸上就有，发着青光的便是。", "你若顺路，替我采五株来，酬劳少不了你的。"], [["接下委托", () => { A.start("s1"); }], ["改日再说", null]])]);
    ops.push(["买回春丹（20 灵石）", () => { if (S.coin < 20) return A.say(who, ["（她眼皮都不抬）灵石不够？那可不能赊。"]); A.give({ coin: -20, pot: 1 }); A.say(who, ["（她从柜底摸出一枚丹药拍在柜上）拿好，概不退换。"]); }]);
    ops.push(["歇一歇（回满气血灵力）", () => { A.heal(); A.say(who, [S.fav.lsn >= 10 ? "（她给你添了碗热汤，嘴上还在数落）慢点喝，又没人跟你抢。" : "一碗热汤下肚，你周身的疲乏散了大半。"]); }]);
    ops.push(["告辞", null]);
    const hi = S.fav.lsn >= 10 ? "（她啪地合上账本，嘴角一挑）哟，舍得露面了？" : S.fav.lsn >= 2 ? "（柳三娘拨着算盘抬眼）又是你。住店还是打尖？" : "（柳三娘眼皮都不抬，算盘打得噼啪响）住店还是打尖？先说好，概不赊账。";
    return { who, lines: [hi], ops };
  },
  zdc(S, A) {
    const who = "赵大川";
    if (q(S, "m1") === 0) return { who, lines: ["站住，登记。姓甚名谁，打哪儿来？", "……没在镇上落过脚？那先去醉仙楼找柳掌柜，她那儿消息灵通。"] };
    if (q(S, "m1") === 1) return { who, lines: ["站住，登记——哦，三娘让你来的？那行。", "（他把枪尾往地砖上一顿）俺叫赵大川，守这道门八年了。", "你要修行，得先能在镇外活下来。西南草甸上的野狼这阵子闹得凶，把王屠户家的羊都叼了。", "你去清掉四头，俺就信你不是来混饭的。出了门往西南走，过了岔路口就是。"], end: () => { A.done("m1"); A.give({ xp: 15 }); A.start("m2"); } };
    if (q(S, "m2") === 0) return { who, lines: [`野狼清了 ${Math.min(4, S.count.wolf || 0)} 头了？还不够。草甸在西南边，别往溪那头去——过了桥是劫修的地盘。`] };
    if (q(S, "m2") === 1) return { who, lines: ["（他绕着你转了一圈，咧嘴笑了）行啊，身上一道口子都没添……添了也没事，添了才长记性。", "这是镇上给的赏钱。还有一桩——", "镇东南有座观云灵台，是早年青云宗设的引气阵。你去阵心坐一坐，要是有灵根，自然就入了门。", "俺是伪灵根，坐了八年也就那样。你不一样，俺看得出来。"], end: () => { A.done("m2"); A.give({ coin: 40, xp: 30, pot: 1 }); A.fav("zdc", 6); A.start("m3"); } };
    if (q(S, "m3") != null && q(S, "m3") !== "done") return { who, lines: ["灵台在东南边，出门往左拐，顺着石阶上去就是。"] };
    if (q(S, "m4") === 0) return { who, lines: ["厉坤那厮盘踞南坡三年了。过了溪上木桥就是他的营地——小心他那口厚背刀，他抡起来要蓄力，看准了躲。"] };
    if (q(S, "m4") === 1) return { who, lines: ["（他盯着你看了半晌，忽然把长枪往墙上一靠，郑重抱拳）", "厉坤伏诛了？！俺守了八年门，头一回能睡个囫囵觉。", "这是镇上凑的谢礼，你别推。还有这块青云宗的引荐玉牌——周执事托俺转交的。", "拿着它，镇子北墙有道小门，出去就是北山道，一路往上就是青云宗山门。……往后发达了，别忘了回青云镇看看。", "【青云篇 · 第一章 完】\n第二章「云海问剑」开启：去镇北的北山道上山。"], end: () => { A.done("m4"); A.give({ coin: 300, xp: 120 }); A.fav("zdc", 15); A.flag("chapter1"); A.start("c2m1"); } };
    return { who, lines: [S.flags.chapter1 ? "（他朝你抱拳）恩公！今儿镇上太平，全托你的福。" : "站住，登记——哦，是你小子。进去吧，别在城里惹事。"] };
  },
  ycs(S, A) {
    const who = "云裳";
    if (q(S, "m3") === 1) return { who, lines: ["（白衣女子收回按在剑鞘上的手，指尖在鞘上轻敲了三下）", "方才的灵气波动是你引出来的。炼气初期……根基倒还干净。", "我是蓬莱守岛修士，循着一缕黑潮的气息追到此地。南坡营地里那个劫修头子，身上有不该有的东西。", "我不便出手——蓬莱的人在中州动剑，会惹麻烦。你既是此地的人，这桩事该由你来了结。", "（她自袖中取出一枚玉简）这是《万剑归宗》的入门真解；你若兼修刀法、剑葫、五行术法或炼体拳路，亦可触类旁通催动本门绝技。炼气中期方能施展，记熟了再去。"], end: () => { A.done("m3"); A.give({ xp: 40 }); A.fav("ycs", 8); A.flag("gotS2"); A.start("m4"); } };
    if (S.flags.chapter2) return { who, lines: ["（她收剑回鞘，难得地笑了笑）剑冢的事，蓬莱也听说了。东海的潮……要涨了。", "你若要去东海，我陪你走一程。"], ops: [["告辞", null]] };
    if (S.flags.chapter1) return { who, lines: ["（她望着南坡的方向，声音很轻）厉坤身上那枚黑鳞，我带回蓬莱了。", "你做得很好。……若有一日到了东海，替我看看潮水。"], ops: [["告辞", null]] };
    return { who, lines: ["（她的目光越过你，落在南坡方向）去吧。剑诀记熟了没有？"] };
  },
  wxz(S, A) {
    const who = "吴瞎子";
    const tales = [
      ["（竹板一拍）话说那年东海黑潮退去三日，一个打渔少年在礁石下捡到一枚玉简……", "欲知后事如何，且听下回分解。小友，听书可得给茶钱呐。"],
      ["昔有一位剑修，十年磨一剑，只为斩断自己的心魔。", "剑成之日，他才发现，心魔长得跟他一模一样。"],
      ["青云宗某代掌门，曾以一座大阵困住整条魔龙七七四十九日。", "那阵眼嘛……嘿，就在你脚下这片地底下。信不信由你。"]
    ];
    const ops = [["听一段书（5 灵石）", () => { if (S.coin < 5) return A.say(who, ["（他侧过耳朵）没听见灵石响啊。"]); A.give({ coin: -5, xp: 6 }); A.fav("wxz", 2); A.say(who, tales[(S.fav.wxz || 0) % tales.length]); }], ["打听镇外的事", () => A.say(who, [S.flags.bossDead ? "南坡的火光灭了。老瞎子耳朵不聋——那是你干的吧？" : "西南草甸有狼，东南高处有座灵台，过了溪是劫修的营地。", "溪上只有一座木桥。别想着蹚水，那水看着浅，底下是暗流。"])], ["告辞", null]];
    return { who, lines: [(S.fav.wxz || 0) >= 2 ? "（竹板轻拍）脚步声耳熟。小友又来听书？" : "（他侧耳朝你的方向偏了偏头）生面孔啊，脚步发轻，刚踏上仙途不久？"], ops };
  },
  swl(S, A) {
    const who = "苏婉娘";
    return { who, lines: [(S.fav.swl || 0) >= 3 ? "（她在围裙上擦了擦手，笑得眉眼弯弯）道友又来啦？今儿的豆腐点得正好。" : "哟，这位道友，来块热豆腐？刚点好的，嫩得能抖。"], ops: [
      ["买热豆腐（8 灵石，回复气血）", () => { if (S.coin < 8) return A.say(who, ["（她笑着摆手）小本买卖，赊不得的。"]); A.give({ coin: -8 }); A.heal(0.5); A.fav("swl", 1); A.say(who, ["（她用荷叶包好递过来，指尖带着磨豆磨出的薄茧）趁热吃。"]); }],
      ["闲聊两句", () => A.say(who, ["我家那口子是屠户，嗓门大，心眼不坏。就是这阵子狼闹得凶，他夜里总睡不踏实。", S.count.wolf >= 4 ? "听说是你去清的狼？那可得谢谢你——回头送你两块豆腐。" : "道友要是有本事，替镇上除了这害，大伙儿都记你的好。"])],
      ["告辞", null]] };
  },
  han(S, A) {
    const who = "韩山";
    return { who, lines: [(S.realm >= 1) ? "（他擦剑的手停了停，头一回正眼看你）引气入体了？……剑握稳些，别丢修士的脸。" : "（他瞥了你一眼，自顾自擦着手里的铁剑）有事说事，无事莫扰。"], ops: [
      ["请教剑法", () => A.say(who, S.realm >= 1 ? ["三连斩的最后一剑最重，也最慢。打完别贪，立刻闪开。", "御剑术能打断蓄力。看见敌人脚下起了红圈，要么闪，要么一剑飞过去。"] : ["等你引气入体了再来问。凡人学剑，白费力气。"])],
      ["告辞", null]] };
  },
  zzs(S, A) {
    const who = "周执事";
    return { who, lines: [S.flags.chapter2 ? "（他放下名录，冲你拱手）剑冢的事传下山了。周某当年没看走眼。" : S.flags.chapter1 ? "（他合上名录，难得露出一丝笑意）斩了厉坤的便是你？青云宗的山门，为你开着——出镇北小门，走北山道。" : "（他头也不抬地翻着名录）想拜山门？先报上灵根与来历，莫要废话。"], ops: [
      ["打听青云宗", () => A.say(who, ["青云宗在北面山上，收徒只看两样：灵根，和胆气。", S.flags.chapter1 ? "你两样都有了。引荐玉牌我已托赵大川转交。" : "你若能替镇上除了南坡那伙劫修，我便替你写一封引荐。"])],
      ["告辞", null]] };
  }
};
Object.assign(TALK, TALK2, TALK3);
TALK.ysr = (S, A) => ({ who: "苗姑", lines: [(S.pets || []).length ? "（她蹲下身挠了挠你灵兽的下巴）养得不错嘛。多喂些灵草妖丹，到了时候它自己会变。" : "（她肩上趴着一只打盹的小狐狸）想养灵兽？灵兽认主，不认钱——不过嘛，收服它们的灵食得花灵石。"],
  ops: [["收服灵兽", () => A.openPets()], ["请教养法", () => A.say("苗姑", ["灵草、妖丹都能喂，妖丹顶饱些。长到五级、十级时，各用一枚妖丹加些灵石就能进化。", "狐狸放火、青鸾治伤、玄龟护身、白虎破甲、雷豹定身、噬金虫吸血——挑合你路数的养。"])], ["告辞", null]] });
