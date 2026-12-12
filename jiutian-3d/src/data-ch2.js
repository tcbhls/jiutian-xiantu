// 第二章 · 云海问剑：青云山外门的人物、敌人、刷怪、宝箱、任务与对话。data.js 会把这里的内容并入总表。
// 剧情：持玉牌入外门 → 攒贡献、过内门试炼（傀儡）→ 问剑台与秦烈切磋、拜清虚真人为师 → 夜探后山剑冢，揭开「血祭青云」，击败黑鳞附体的沈墨。
import { SECT } from "./map-sect.js";

const q = (S, id) => S.q[id];
const st = (S) => (S.sect ? S.sect.st : 0);

/* ---------- 敌人 ---------- */
export const FOES2 = {
  puppet:     { n: "试炼傀儡", model: "puppet", hp: 220, atk: 22, spd: 2.6, xp: 22, coin: [6, 12], r: 0.42, range: 1.6, wind: 0.62, cd: 1.9, aggro: 7, respawn: 30, drop: [["iron", 0.35]] },
  ironpuppet: { n: "内门试炼傀儡", model: "ironpuppet", hp: 1400, atk: 34, spd: 2.8, xp: 150, coin: [60, 90], r: 0.62, range: 2.2, wind: 0.7, cd: 1.6, aggro: 10, elite: 1, spin: 1, once: "ironDead", ringColor: 0xd8b070, drop: [["iron", 1]] },
  rat:        { n: "偷药灵鼠", quad: "rat", model: "rat", hp: 70, atk: 12, spd: 5.2, xp: 10, coin: [2, 5], r: 0.3, range: 1.1, wind: 0.32, cd: 1.2, aggro: 6, respawn: 35, ai: "beast", lh: 0.7, drop: [["core1", 0.2]] },
  wolf2:      { n: "野狼", quad: "wolf", model: "wolf", hp: 46, atk: 9, spd: 4.3, xp: 9, coin: [3, 7], r: 0.42, range: 1.5, wind: 0.42, cd: 1.5, aggro: 8, ai: "beast", countAs: "wolf", drop: [["core1", 0.25]] },
  wolfking:   { n: "噬灵狼首", quad: "corrupt", model: "corrupt", hp: 1100, atk: 30, spd: 5, xp: 120, coin: [70, 100], r: 0.65, range: 2.0, wind: 0.5, cd: 1.3, aggro: 10, elite: 1, ai: "beast", lh: 1.6, drop: [["core2", 1]] },
  cwolf:      { n: "噬灵狼", quad: "corrupt", model: "corrupt", hp: 260, atk: 26, spd: 4.8, xp: 30, coin: [8, 14], r: 0.48, range: 1.6, wind: 0.42, cd: 1.4, aggro: 9, ai: "beast", lh: 1.25, drop: [["core2", 0.3]] },
  shadow:     { n: "黑影", model: "shadow", hp: 240, atk: 24, spd: 3.8, xp: 20, coin: [0, 3], r: 0.42, range: 1.7, wind: 0.5, cd: 1.5, aggro: 12 },
  rival:      { n: "秦烈", model: "ql", hp: 1500, atk: 22, spd: 4.0, xp: 0, coin: [0, 0], r: 0.45, range: 1.9, wind: 0.48, cd: 1.15, aggro: 20, ai: "duelist", phase2: 0.5, rage: "秦烈动了真火 · 剑势转急", rageTint: 0, waveColor: 0xffd27a, leash: 99 },
  shenmo:     { n: "黑鳞附体·沈墨", model: "sm", hp: 3600, atk: 34, spd: 3.9, xp: 400, coin: [260, 320], r: 0.55, range: 2.1, wind: 0.55, cd: 1.35, aggro: 13, boss: 1, ai: "shenmo", once: "smDead", phase2: 0.55,
    intro: ["剑冢 · 沈墨", "“你们……都该替青云赎罪。”"], slain: ["沈墨伏诛", "剑冢黑潮散去"], rage: "黑鳞反噬 · 沈墨召出黑影", rageTint: 0xd0b0ff, ringColor: 0x9a6aff, waveColor: 0xb08aff, summon: "shadow", leash: 13, drop: [["core2", 2], ["pojing", 1]] }
};

/* ---------- 刷怪点：[类型, x, z, 出现条件(S, env)?]。带条件的会随剧情、昼夜实时出现 / 消失 ---------- */
const F = SECT.FOREST, T = SECT.TOMB, night = (S, E) => E.night > 0.5;
export const SPAWNS2 = {
  sect: [
    ["puppet", F.x + 2.5, F.z + 1.5], ["puppet", F.x - 2.6, F.z + 2.4], ["puppet", F.x + 1.8, F.z - 3.2], ["puppet", F.x - 3.4, F.z - 2.4], ["puppet", F.x + 4.2, F.z - 0.8], ["puppet", F.x - 0.6, F.z + 4.4],
    ["ironpuppet", F.x, F.z - 6.5, (S) => q(S, "c2m2") === 1],
    ["rat", 15.8, 2.4], ["rat", 18.6, 6.2], ["rat", 20.8, 3.4], ["rat", 17.2, 7.6], ["rat", 21.6, 0.6],
    ["cwolf", 9.6, -44.5, (S, E) => q(S, "c2m4") >= 1 && !S.flags.smDead && night(S, E)], ["cwolf", -5.5, -45.5, (S, E) => q(S, "c2m4") >= 1 && !S.flags.smDead && night(S, E)],
    ["cwolf", 5.5, -54.5, (S, E) => q(S, "c2m4") >= 1 && !S.flags.smDead && night(S, E)], ["shadow", -4.5, -52.5, (S, E) => q(S, "c2m4") >= 1 && !S.flags.smDead && night(S, E)],
    ["shenmo", T.x, T.z - 3.2, (S, E) => q(S, "c2m4") >= 1 && night(S, E)]
  ],
  town: [
    ["wolfking", -17, 30, (S) => S.sect && S.sect.task && S.sect.task.id === "tf_king"],
    ["wolf2", -13, 33, (S) => S.flags.chapter1], ["wolf2", -19.5, 33.5, (S) => S.flags.chapter1]
  ]
};

/* ---------- 宝箱 ---------- */
export const CHESTS2 = [
  { id: "forest", map: "sect", x: F.x - 4.6, z: F.z - 6.6, ry: 0.4, loot: { coin: 90, pot: 2, bag: { peiyuan: 1 } } },
  { id: "garden", map: "sect", x: 21.6, z: -6.6, ry: -0.6, loot: { coin: 40, bag: { redherb: 2 } } },
  { id: "tomb", map: "sect", x: T.x + 6.4, z: T.z - 5.6, ry: -0.5, loot: { coin: 220, pot: 3, bag: { pojing: 1 } } }
];

/* ---------- 人物（like：赠礼偏好 h 灵草 / o 矿 / c 妖丹 / d 丹药 / g 雅物；romance：可结缘） ---------- */
export const NPCS2 = {
  lxc: { map: "sect", n: "陆小川", tt: "守山弟子", look: "lxc", x: 1.55, z: 12.4, face: 0.2, like: "d" },
  yzq: { map: "sect", n: "严正清", tt: "戒律长老", look: "ys", x: 2.4, z: -22.4, face: 0.1, like: "d" },
  gqh: { map: "sect", n: "顾青禾", tt: "内门师姐", look: "gqh", x: 6.4, z: -2.6, face: -0.6, like: "gh", romance: 1 },
  ql:  { map: "sect", n: "秦烈", tt: "外门弟子 · 秦家", look: "ql", x: -2.2, z: -6.0, face: 0.6, like: "g", hidden: (S) => !!S.duelOn },
  gl:  { map: "sect", n: "葛老", tt: "药圃药农", look: "gl", x: 13.9, z: 1.8, face: -0.9, like: "h" },
  jsh: { map: "sect", n: "纪霜", tt: "丹房女修", look: "jsh", x: 13.4, z: -8.6, face: 0.4, like: "h" },
  qx:  { map: "sect", n: "清虚真人", tt: "剑峰首座", look: "qx", x: 4.2, z: -12.2, face: -0.4, like: "c", hidden: (S) => !S.flags.duelWon },
  sy:  { map: "sect", n: "扫叶老人", tt: "后山杂役", look: "sy", x: 13.2, z: -29.5, face: -1.2, like: "g" },
  dz1: { map: "sect", n: "阿宁", tt: "外门弟子", look: "df", x: -12.2, z: -7.0, face: 0.8, like: "g" },
  dz2: { map: "sect", n: "石头", tt: "外门弟子", look: "dm", x: -5.6, z: 1.4, face: 0.3, like: "d" }
};
/* 青云镇老面孔的赠礼偏好（第一章人物） */
export const LIKES1 = { lsn: "g", zdc: "go", wxz: "g", swl: "h", han: "o", zzs: "d", ycs: "h" };

/* ---------- 任务 ---------- */
export const QUESTS2 = {
  c2m1: { n: "入山门", ch: 2, steps: [
    { d: "从青云镇北墙的北山道上山，向守山弟子出示玉牌", at: () => [1.55, 12.4], map: "sect" },
    { d: "去外门大殿拜见戒律长老严正清", at: () => [2.4, -22.4], map: "sect" }
  ] },
  c2m2: { n: "内门考核", ch: 2, steps: [
    { d: (S) => `积累宗门贡献至 150（${st(S)}/150）——大殿前有任务榜`, at: () => [2.4, -22.4], map: "sect", done: (S) => st(S) >= 150 },
    { d: "去试炼林击败内门试炼傀儡", at: () => [F.x, F.z - 6.5], map: "sect", done: (S) => S.flags.ironDead },
    { d: "回外门大殿向严正清复命", at: () => [2.4, -22.4], map: "sect" }
  ] },
  c2m3: { n: "问剑台", ch: 2, steps: [
    { d: "秦烈在问剑台上等你——与他切磋一场", at: () => [-2.2, -6.0], map: "sect", done: (S) => S.flags.duelWon },
    { d: "问剑台边的白衣老者在看你——上前拜见", at: () => [4.2, -12.2], map: "sect" }
  ] },
  c2m4: { n: "血祭青云", ch: 2, steps: [
    { d: "顾青禾师姐有事相托", at: () => [6.4, -2.6], map: "sect" },
    { d: "入夜后穿过大殿东侧的后山结界，查探剑冢（在蒲团打坐可加速时辰）", at: () => [SECT.BARRIER.x, SECT.BARRIER.z], map: "sect", done: (S) => S.flags.tombSeen },
    { d: "击败剑冢里的沈墨", at: () => [T.x, T.z], map: "sect", done: (S) => S.flags.smDead },
    { d: "回问剑台向清虚真人禀报", at: () => [4.2, -12.2], map: "sect" }
  ] },
  s2: { n: "葛老的药圃", side: 1, ch: 2, onStart: (S) => { S.flags.ratBase = S.count.rat || 0; }, steps: [
    { d: (S) => `驱除药圃灵鼠（${Math.min(6, (S.count.rat || 0) - (S.flags.ratBase || 0))}/6），带回赤阳草 3 株`, at: () => [18, 4], map: "sect", done: (S) => (S.count.rat || 0) - (S.flags.ratBase || 0) >= 6 && (S.bag.redherb || 0) >= 3 },
    { d: "把赤阳草交给葛老", at: () => [13.9, 1.8], map: "sect" }
  ] },
  s3: { n: "遗落的剑穗", side: 1, ch: 2, steps: [
    { d: "在云梯石阶上找到陆小川的剑穗", at: () => [0.9, 16.2], map: "sect", done: (S) => (S.bag.tassel || 0) > 0 },
    { d: "把剑穗还给陆小川", at: () => [1.55, 12.4], map: "sect" }
  ] },
  s4: { n: "丹房入门", side: 1, ch: 2, steps: [
    { d: "在丹房炼成一炉丹药（三株同阶灵草一炉）", at: () => [13.4, -8.6], map: "sect", done: (S) => (S.alc || 0) > 0 },
    { d: "向纪霜讨教心得", at: () => [13.4, -8.6], map: "sect" }
  ] }
};

/* ---------- 对话 ---------- */
export const TALK2 = {
  lxc(S, A) {
    const who = "陆小川";
    if (q(S, "c2m1") === 0) return { who, lines: ["站住！山门重地——哎，玉牌？青云镇周执事的引荐？", "（他把玉牌翻来覆去看了三遍，咧嘴一笑）没错没错，是真的。我叫陆小川，守山门的，往后就是同门啦！", "外门大殿在广场最北头，先去拜见戒律长老严正清。他老人家脸黑，你别怕，他就是长那样。"], end: () => { A.next("c2m1"); A.fav("lxc", 3); } };
    if (q(S, "s3") === 1) return { who, lines: ["（他一把抢过剑穗，眼眶都红了）就、就是它！我娘亲手编的……", "这份情我记下了！往后你下山晚归，我给你留门。"], end: () => { A.bag("tassel", -1); A.done("s3"); A.contrib(10); A.fav("lxc", 12); } };
    const ops = [];
    if (S.sect && S.sect.joined && q(S, "s3") == null) ops.push(["你好像在找东西？", () => A.say(who, ["唉，别提了。前天巡山回来，剑穗不知掉在哪级台阶上了。", "那是我娘编的……你上下云梯时要是看见了，帮我捡一下成不？"], [["好，我留意着", () => A.start("s3")], ["改日吧", null]])]);
    ops.push(["打听山上的事", () => A.say(who, [S.flags.chapter2 ? "沈墨的事传遍了，外门都说是你一剑破了黑潮。" : "大殿前有任务榜，接活儿换贡献，贡献能去宝库换丹药功法。", "试炼林在西边，药圃在东边，后山……后山被结界封了，长老们不让去。"])]);
    return { who, lines: [S.flags.chapter2 ? "（他挺直了腰板行礼）师兄回来啦！" : S.sect && S.sect.joined ? "（他朝你挤挤眼）同门，今天也去刷贡献？" : "上山的？有引荐玉牌吗？"], ops };
  },
  yzq(S, A) {
    const who = "严正清";
    if (q(S, "c2m1") === 1) return { who, lines: ["（他放下手中的戒尺，目光像刀子一样从你脸上刮过）周执事荐来的，斩了厉坤的那个？", "青云宗不缺天才，缺的是守得住规矩的人。从今日起，你是外门弟子。", "这身外门服换上。贡献是宗门里唯一作数的东西——大殿前有任务榜，宝库在我这儿。", "想进内门，攒够一百五十贡献，再去试炼林过傀儡那一关。去吧。"], end: () => { A.done("c2m1"); A.joinSect(); A.setLook("hero_sect"); A.start("c2m2"); A.fav("yzq", 2); } };
    if (q(S, "c2m2") === 2) return { who, lines: ["内门试炼傀儡被你拆了？（他嘴角动了一下，又压了下去）倒是没给周执事丢人。", "即日起，你是内门弟子。宝库对你多开一层，坊市给你九六折。", "还有——秦家那小子在问剑台上嚷嚷了一早上，说要会会你。去吧，点到为止。"], end: () => { A.done("c2m2"); A.rank(2); A.give({ coin: 150, xp: 220 }); A.start("c2m3"); A.fav("yzq", 6); } };
    const ops = [["宗门任务榜", () => A.openBoard()], ["宝库兑换", () => A.openTreasury()]];
    const pay = A.salaryDue(); if (pay) ops.push([`领取俸禄（${pay} 灵石）`, () => A.salary()]);
    ops.push(["请教门规", () => A.say(who, ["其一，同门不得私斗——问剑台上切磋除外。其二，后山禁地，擅入者废去修为。", S.flags.chapter2 ? "（他沉默片刻）……沈墨的事，是戒律堂失察。你做得对。" : "其三，少问不该问的。"])]);
    ops.push(["告辞", null]);
    return { who, lines: [S.sect && S.sect.joined ? `（他翻着戒律簿，头也不抬）${A.rankName()}。有事说事。` : "外人不得在大殿前逗留。"], ops };
  },
  gqh(S, A) {
    const who = "顾青禾";
    if (q(S, "c2m1") != null && q(S, "c2m1") !== "done") return { who, lines: ["（她按剑而立，冲你点点头）新来的师弟？先去大殿见严长老吧，规矩在那儿。"] };
    if (q(S, "c2m4") === 0) return { who, lines: ["（她把你拉到问剑台后的僻静处，压低了声音）师弟，有件事我只敢托你。", "这一个月，外门已经少了两个人。名册上写的是「下山历练」，可他们的剑还挂在居所里。", "我夜里巡山时，看见后山结界在子时会变淡，里头有紫黑色的光——和你在青云镇斩厉坤时，他身上那片黑鳞一个颜色。", "失踪的人里有一个叫沈墨，他三年前被逐出内门，心里一直有怨……", "入夜之后去结界那儿看看。别逞强，见势不对就回来。"], end: () => { A.next("c2m4"); A.flag("c2gate"); A.fav("gqh", 6); A.qy("gqh", 6); } };
    const r = A.rel("gqh"), ops = [["请教剑法", () => A.say(who, ["五雷咒落雷之前有一瞬蓄势，敌人脚下会亮。打傀儡这种笨东西，先雷后剑。", "御剑飞行别在敌人跟前用，一挨打就会掉下来。"])]];
    if (r.stage === 2 && (S.fav.gqh || 0) >= 60) ops.unshift(["表明心意", () => { A.setStage("gqh", 3); A.say(who, ["（你把这些日子没说出口的话说了。她愣了很久，握剑的手指慢慢收紧，又慢慢松开）", "……我练了十年剑，从没想过会有人让我分心。", "（她别过脸，声音很低）那就……说定了。往后你去哪儿，先知会我一声。"]); }]);
    if (r.stage === 3 && (S.fav.gqh || 0) >= 90 && S.realm >= 5) ops.unshift(["结为道侣", () => { A.setStage("gqh", 4); A.daolv("gqh"); A.say(who, ["（问剑台上月色正好。她解下剑穗，系在你的剑柄上）", "青云的规矩，结道侣要在剑峰前立誓。……可我更想在这里。", "从今往后，同修同行。"]); }]);
    ops.push(["告辞", null]);
    if (S.flags.chapter2) return { who, lines: [r.stage >= 4 ? "（她看见你，眉眼一下子柔和下来）回来了？今天想去哪儿，我陪你。" : "（她看着你，眼里的戒备早就没了）沈墨最后那句话……「替青云赎罪」。我总觉得，事情没完。", "往后若要远行，叫上我。"], ops };
    return { who, ops, lines: [A.stageName("gqh") === "倾心" ? "（她别过脸去，耳根有点红）……又来找我练剑？" : q(S, "c2m2") === 0 ? "攒贡献最快的法子是接「外派讨伐」，不过得下山，量力而行。" : "（她收剑入鞘）剑握得比上回稳了。"] };
  },
  ql(S, A) {
    const who = "秦烈";
    if (q(S, "c2m3") === 0) return { who, lines: ["（他叉着腰站在问剑台中央，锦袍上的金线晃眼）你就是那个镇上来的？靠一块玉牌就进了内门？", "我秦家三代都是青云弟子，我在外门熬了两年！今天当着大伙的面，咱们比划比划。", "规矩是点到为止——你要是怕，现在认输还来得及。"], ops: [["上台切磋", () => A.duel()], ["容我准备一下", null]] };
    if (S.flags.duelWon) return { who, lines: [S.flags.chapter2 ? "（他别扭地拱了拱手）剑冢那事……算你厉害。下回我还要跟你打。" : "（他揉着手腕，嘴还是硬的）哼，今天是我轻敌了。下个月再比！"], ops: [["再比一场（切磋）", () => A.duel(true)], ["告辞", null]] };
    return { who, lines: ["（他斜眼看你）外门的规矩，见了师兄要行礼。"] };
  },
  gl(S, A) {
    const who = "葛老";
    if (q(S, "s2") === 1) return { who, lines: ["（他捧着赤阳草凑到鼻尖闻了闻，笑出满脸褶子）好，好，根须都全乎。", "灵鼠也清干净了？老头子今晚能睡个整觉了。这两颗培元丹你拿着，再给你记上宗门贡献。"], end: () => { A.bag("redherb", -3); A.done("s2"); A.bag("peiyuan", 2); A.contrib(20); A.fav("gl", 10); } };
    const ops = [];
    if (S.sect && S.sect.joined && q(S, "s2") == null) ops.push(["药圃怎么了？", () => A.say(who, ["偷药的灵鼠！专啃赤阳草的根，一夜能糟蹋半垄。", "你帮老头子驱一驱——六只就够它们长记性。顺手采三株赤阳草给我，丹房那边催着要。"], [["交给我", () => A.start("s2")], ["改日吧", null]])]);
    ops.push(["请教灵草", () => A.say(who, ["青灵草一阶，镇外遍地都是；赤阳草二阶，只在这片药圃里长得好。", "三株同阶的灵草能炼一炉丹，去东边丹房找纪霜，她手艺好。"])], ["告辞", null]);
    return { who, lines: [(S.fav.gl || 0) >= 10 ? "（他拄着锄头冲你招手）小友来啦，今年的赤阳草长得旺！" : "（他蹲在田垄边，头也不抬）踩着苗了，往旁边挪挪。"], ops };
  },
  jsh(S, A) {
    const who = "纪霜";
    if (q(S, "s4") === 1) return { who, lines: ["（她拈起你炼的丹，对着光看了看）火候急了半分，药性倒是锁住了。初学能这样，不错。", "这页丹方笔记给你，照着练，成丹能多几分。"], end: () => { A.done("s4"); A.flag("recipe"); A.contrib(15); A.fav("jsh", 8); } };
    const ops = [["开炉炼丹", () => A.openAlchemy()]];
    if (q(S, "s4") == null) ops.push(["想学炼丹", () => A.say(who, ["丹道不难，难在耐性。三株同阶灵草一炉——青灵草炼回春丹、聚灵丹，赤阳草炼培元丹。", "先自己开一炉试试，成不成都来给我看看。"], [["好", () => A.start("s4")]])]);
    ops.push(["告辞", null]);
    return { who, lines: [(S.fav.jsh || 0) >= 10 ? "（她把额前碎发别到耳后，冲你一笑）又来借丹炉？" : "（丹房里药香扑鼻，她正低头看着炉火）要炼丹就自己来，别碰我的药柜。"], ops };
  },
  qx(S, A) {
    const who = "清虚真人";
    if (q(S, "c2m3") === 1) return { who, lines: ["（白衣老者拂了拂长须，眼里有笑意）秦家小子的剑太急，你的剑……太稳，不像个才入门的。", "老夫清虚，剑峰首座。你可愿拜在老夫门下，做个记名弟子？", "（你依礼三拜。他伸出两指，在你眉心一点——一道雷意直贯百会）", "这是《五雷咒》。雷法刚烈，先求准，再求狠。往后每日可来与老夫论道。"], end: () => { A.done("c2m3"); A.flag("master"); A.af(12); A.learn("s3"); A.start("c2m4"); } };
    if (q(S, "c2m4") === 3) return { who, lines: ["（他听完你的禀报，久久不语，望向东方）黑鳞……又是东海的黑潮。", "三百年前，青云曾借幽冥海的力量镇过一条魔龙。沈墨在剑冢里找到的，恐怕是那时留下的东西。", "你做得很好。从今日起，你可以自由出入后山。", "（他取出一枚刻着云纹的令牌）还有一事——东海蓬莱来了信，点名要见斩厉坤、破剑冢的那个弟子。", "【青云篇 · 第二章 完】\n第三章「东海 · 蓬莱」开篇已开放：学会御剑飞行后，从菜单「远行」飞往东海望潮镇。"], end: () => { A.done("c2m4"); A.give({ coin: 500, xp: 600 }); A.af(10); A.contrib(60); A.flag("chapter2"); A.start("c3m1"); } };
    const ops = [];
    if (S.flags.master) ops.push(["论道（每日一次）", () => A.lunDao()]);
    ops.push(["告辞", null]);
    return { who, lines: [S.flags.master ? "（他闭目抚须）坐。今日想问什么？" : "（老者看着问剑台，没有回头）"], ops };
  },
  sy(S, A) {
    const who = "扫叶老人";
    const lines = (S.fav.sy || 0) >= 30 ? ["（他停下扫帚）你身上有雷意，是清虚那小子教的吧。", "剑冢最深处那把断剑，三百年前我见它出过鞘。……扫地，扫地。"] : S.flags.chapter2 ? ["后山的黑气散了。（他慢悠悠地扫着落叶）落叶扫不完的，明年还会落。"] : ["（他佝偻着背，一下一下地扫着石阶上的落叶，仿佛没看见你）"];
    return { who, lines, ops: [["帮他扫一会儿", () => { A.fav("sy", 3); A.say(who, ["（你接过扫帚扫了一阵。说来奇怪，扫完之后心境平和了许多）"]); }], ["告辞", null]] };
  },
  dz1(S, A) {
    const who = "阿宁";
    return { who, lines: [S.flags.chapter2 ? "师兄！听说剑冢里的黑影是你打散的？下回能教教我剑法吗？" : "（她抱着一摞剑谱，差点撞上你）啊，对不住！你是新来的师兄吧？"], ops: [["闲聊两句", () => A.say(who, ["外门最难的就是攒贡献。我天天接杂务，一个月才攒了四十。", "听说内门试炼傀儡是铁木做的，一刀下去火星乱溅……"])], ["告辞", null]] };
  },
  dz2(S, A) {
    const who = "石头";
    return { who, lines: ["（他扎着马步，满头大汗）别、别跟我说话，严长老说我下盘不稳，罚站两个时辰……"], ops: [["告辞", null]] };
  }
};
