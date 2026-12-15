import { fate } from "./ziwei-bonus.js";
// 开放世界扩展模块：跨章暗线（地底龙吟 / 暗账迷云）、NPC 衍生关系线（韩山×柳三娘夫妻与酒剑仙、赵大川武道、王屠户×苏婉娘、林远遗札、演武与论道）及野外自由奇遇点。
import { bagCount, bagAdd } from "./items.js";
import { EQUIP, STYLES, grantGear, hasGear, curStyleId, ensureEquip } from "./equip.js";
import { timeOf } from "./daytime.js";
import { RUYI_NPCS, RUYI_QUESTS, buildRuyiTalk, injectRuyiNpcOps, ruyiWorldSpots } from "./ruyi.js";

const q = (S, id) => S.q[id];

/* ---------- 新增人物（并入 NPCS） ---------- */
export const OPEN_NPCS = {
  wts: { map: "town", n: "王铁山", tt: "王记铁匠", look: "wts", x: -10.8, z: -2.15, face: -0.2, like: "o" },
  hsl: { map: "town", n: "黑石老人", tt: "青云镇长", look: "hsl", x: 5.05, z: -9.5, face: 1.45, like: "g" },
  wth: { map: "town", n: "王屠户", tt: "山猎屠户", look: "wth", x: -19.8, z: 13.8, face: 0.25, like: "c" },
  hss: { map: "town", n: "鬼市货郎", tt: "夜行黑市商", look: "hss", x: -13.35, z: 2.1, face: 1.2, like: "c", hidden: (S) => timeOf(S.clock).night <= 0.5 },
  wsx: { map: "sect", n: "武沧", tt: "演武堂教习", look: "wsx", x: -9.8, z: 2.6, face: 0.15, like: "d" },
  msz: { map: "sect", n: "莫守拙", tt: "传功殿执事", look: "msz", x: 16.8, z: -19.2, face: -0.35, like: "h" },
  ...RUYI_NPCS
};

/* ---------- 暗线与衍生支线任务表（并入 QUESTS） ---------- */
export const OPEN_QUESTS = {
  dk1: { n: "暗线·地底龙吟", side: 1, steps: [
    { d: "集齐青云镇夜半古井异响与东岸瀑布《锁龙残碑》的线索，向镇东北黑石老人求证", at: () => [5.05, -9.5], map: "town", done: (S) => !!S.flags.dk1_hsl },
    { d: "上青云山后山，向扫叶老人打听三百年前北阵眼的虚实", at: () => [13.2, -29.5], map: "sect", done: (S) => !!S.flags.dk1_sy },
    { d: "查探后山剑冢北侧断剑碑底的镇魔裂痕，回禀黑石老人或扫叶老人", at: () => [0, -55.2], map: "sect" }
  ] },
  dk2: { n: "暗线·暗账迷云", side: 1, steps: [
    { d: "在青云镇外溪北岔路查探翻倒的宗门药车，找回散落的账页交给周执事", at: () => [8.2, 29.5], map: "town", done: (S) => !!S.flags.dk2_zzs },
    { d: "上青云山灵药圃与丹房，向葛老、纪霜暗中核对赤阳草与灵石亏空", at: () => [13.4, -8.6], map: "sect", done: (S) => !!S.flags.dk2_truth },
    { d: "已查明丹房私济同门与秦家管事克扣实情——决定禀报严正清、找秦烈对质，或私下处置", at: () => [2.4, -22.4], map: "sect" }
  ] },
  sq_han: { n: "折剑与温酒", side: 1, steps: [
    { d: "替柳三娘把封藏的《故人酒》送去醉仙楼西侧后巷地窖，或转交韩山", at: () => [-6.2, -7.0], map: "town", done: (S) => !!S.flags.cellarMet },
    { d: "带两块凡铁去王记铁铺找王铁山重铸铁剑（西北猎户矿场可采铁），送还韩山", at: () => [-10.8, -2.15], map: "town" }
  ] },
  sq_zdc: { n: "守门人的道", side: 1, steps: [
    { d: "助伪灵根的赵大川破局：去青云山演武坪求《锻体桩功》引他走体修，或备齐培元丹与聚灵丹助他冲脉", at: () => [-3.4, 11.6], map: "town" }
  ] },
  sq_wth: { n: "山棚困猎", side: 1, steps: [
    { d: "去镇外西北的猎户矿棚寻找两日未归的王屠户", at: () => [-19.8, 13.8], map: "town", done: (S) => !!S.flags.wthSaved },
    { d: "回青云镇东豆腐坊向苏婉娘报平安", at: () => [8.4, 0.2], map: "town" }
  ] },
  sq_lsn: { n: "柳氏旧阵盘", side: 1, steps: [
    { d: "去南坡营地西南林间的古松试剑石旁寻回《焦黑阵盘芯》", at: () => [-10.5, 55.8], map: "town", done: (S) => bagCount(S, "array_core") > 0 },
    { d: "备一块赤铜矿找王铁山修好阵盘底座，交还柳三娘", at: () => [1.6, -5.2], map: "town" }
  ] },
  sq_lin: { n: "第二个失踪者", side: 1, ch: 2, steps: [
    { d: "进入后山小径东侧的荒废洞府，搜寻失踪外门弟子林远的下落", at: () => [13.8, -41.2], map: "sect", done: (S) => bagCount(S, "lin_note") > 0 },
    { d: "将《林远的手札》带回给顾青禾或阿宁", at: () => [6.4, -2.6], map: "sect" }
  ] },
  ...RUYI_QUESTS
};

/* ---------- 工具：发放装备并弹出醒目提示 ---------- */
function rewardGear(G, id, auto = false) {
  const it = EQUIP[id]; if (!it) return;
  const fresh = grantGear(G.S, id, auto);
  G.onEquipChange();
  G.ui.toast(fresh ? `获得${it.slot === "w" ? "兵器" : it.slot === "a" ? "护具" : "法器"} · 【${it.n}】（可在菜单「装备」切换）` : `已拥有【${it.n}】· 折算灵石 +60`);
  if (!fresh) G.S.coin += 60;
  G.refreshHud();
}

/* ---------- 新增 NPC 对话树 ---------- */
export function buildOpenTalk(G) {
  const base = {
    wts(S, A) {
      const who = "王铁山";
      const ops = [["开炉锻造 / 选购百兵", () => G.defer(() => G.EQ.openForge(), 0)]];
      if (q(S, "sq_han") === 1 && !S.flags.hanReforged) {
        ops.unshift(["请王师傅替韩山重铸裂剑（凡铁×2）", () => {
          if (!G.DEV?.isFree() && bagCount(S, "iron") < 2) return A.say(who, ["（他拿火钳敲了敲铁砧）韩山那把破铁剑？剑脊断了半寸，至少得两块好凡铁补胎。镇西墙外北边的猎户矿棚就有铁矿露头，去敲两块来！"]);
          if (!G.DEV?.isFree()) bagAdd(S, "iron", -2);
          S.flags.hanReforged = 1; G.sfx.level();
          A.say(who, ["（炉火轰然窜高，王铁山抡锤如雨，火星溅了半间铺子。盏茶工夫，长剑入水嗤啦白雾腾起）", "成了！我顺手往剑脊里揉了半钱赤铜，比十年前更韧。拿去给姓韩的，叫他别整天拉着张苦瓜脸，三娘在东街眼巴巴盼着呢！"]);
        }]);
      }
      if (q(S, "sq_lsn") != null && q(S, "sq_lsn") !== "done" && bagCount(S, "array_core") > 0 && !S.flags.discFixed) {
        ops.unshift(["修补焦黑阵盘底座（赤铜矿×1）", () => {
          if (!G.DEV?.isFree() && bagCount(S, "copper") < 1) return A.say(who, ["这阵盘是天机城柳家的手艺！盘芯没坏，就是铜槽让魔火烧化了。去镇外采一块赤铜矿来，老汉替你嵌好。"]);
          if (!G.DEV?.isFree()) bagAdd(S, "copper", -1);
          S.flags.discFixed = 1; G.sfx.quest();
          A.say(who, ["（他小心翼翼以铜汁浇合盘缘，原本黯淡的八卦阵纹嗡地亮起青光）", "妥了！拿回去给柳掌柜吧。"]);
        }]);
      }
      if (curStyleId(S) === "saber" && S.realm >= 1 && !(S.gf && S.gf.gf_saber_wave)) {
        ops.unshift(["持战刀请王师傅指点几路劈山基础刀法", () => {
          G.EQ.learnGongfa("gf_saber_wave");
          A.say(who, ["（王铁山接过你的战刀单臂一震，劈出一道灼热气浪）老汉打铁四十年，年轻时也在边军抡过重刀！记住沉肩压腕、借腰发力——这式基础《断岳刀法》拿去练熟！"]);
        }]);
      }
      ops.push(["请教各流派兵器与矿脉", () => A.say(who, [
        "谁规定修仙非得拿剑？刀走沉猛破甲，拳套贴身霸体护盾，灵杖拂尘专精远攻术法，要是弄到养剑葫芦，连手都不用抬飞剑自己杀人！",
        "镇西墙外往北有片猎户矿场，产凡铁和赤铜；青云山试炼林与后山高寒处产二阶寒冰铁。有矿尽管拿来找我开炉！"
      ])], ["告辞", null]);
      return { who, lines: [S.frg ? "（他抹了把额头汗珠，洪声大笑）炉火正旺！今天想打把趁手的刀，还是铸副重甲？" : "（赤膊老铁匠一锤砸在红铁上，火星四溅）王记铁铺，刀剑拳甲灵杖皆可开炉！"], ops };
    },

    hsl(S, A) {
      const who = "黑石老人";
      const hasClues = bagCount(S, "jade_chip") > 0 && bagCount(S, "rubbing") > 0;
      const ops = [];
      if (!S.flags.dk1_hsl && (hasClues || q(S, "dk1") != null || bagCount(S, "jade_chip") > 0 || bagCount(S, "rubbing") > 0)) {
        ops.push(["出示古井玉屑与锁龙碑拓片", () => {
          if (!hasClues) return A.say(who, ["（老人捏着黑子悬在棋盘上，似笑非笑）只看一角残纹可解不开整盘棋。夜深时去镇心水井听一听，再去城南溪东瀑布旁看看那块残碑吧。"], q(S, "dk1") == null ? [["记下了", () => A.start("dk1")]] : null);
          if (q(S, "dk1") == null) A.start("dk1");
          S.flags.dk1_hsl = 1; A.next("dk1");
          A.say(who, [
            "（老人凝视着掌心的玉屑，周身原本佝偻的凡人气息骤然一敛——那一瞬如渊似岳的威压，竟丝毫不逊于青云山上的首座真人！）",
            "六十年没被人看破根脚，倒叫你个小娃娃翻出来了。不错，老夫黑石，替青云某位故人守着脚下这处「南阵眼」。",
            "三百年前青云掌门借东海黑潮困住一条魔龙，龙尾钉在青云镇井底，龙首钉在青云山后山剑冢。近来封印松动，溢出的黑潮煞气才凝成了劫修身上的黑鳞。",
            "老夫一步也不能离开镇子。你若上了青云山，去后山找那个拿扫帚的老家伙，替我问一句：北阵眼的断剑碑，还能撑几年？"
          ]);
        }]);
      }
      if (q(S, "dk1") === 2 && S.flags.dk1_tomb) {
        ops.unshift(["回禀剑冢断剑碑裂痕与扫叶老人的话", () => {
          A.done("dk1"); bagAdd(S, "jade_chip", -1); bagAdd(S, "rubbing", -1);
          rewardGear(G, "b_taiji_mirror", true); A.give({ xp: 260, coin: 200 }); A.fav("hsl", 20);
          A.say(who, [
            "（老人听罢长叹一声，落下一枚白子，棋盘残局豁然盘活）三百年期满，东海黑潮终究是要涨了……",
            "好在你替山上斩了沈墨身上的魔煞，南北阵眼还能再稳些年头。这面【护心古镜】是当年布阵时炼的护身法宝，悬于脑后可替你挡下致命杀劫，今日便赠予小友了。"
          ]);
        }]);
      }
      ops.push(["陪老人看盘残棋", () => {
        if (!S.flags.chessXp) { S.flags.chessXp = 1; A.give({ xp: 25 }); A.fav("hsl", 4); return A.say(who, ["（你看他黑白二子互锁如龙蛇盘踞，隐隐暗合某种高深阵理，心神大受触动）"]); }
        A.say(who, ["（他眯着眼晒太阳）镇子虽小，却是中州气脉的一颗钉子。年轻人多走走偏路，处处皆有机缘。"]);
      }], ["告辞", null]);
      return { who, lines: [S.flags.dk1_hsl ? "（他冲你微微颔首，声音在识海中轻响）莫声张，在镇民眼里，老朽只是个晒太阳的糟老头子。" : "（白眉老汉坐在石桌前自己跟自己下棋，棋盘上黑子如锁，困着一条白龙）呵呵，小友也懂棋？"], ops };
    },

    wth(S, A) {
      const who = "王屠户";
      if (!S.flags.wthSaved) {
        const ops = [
          ["给他一枚回春丹治伤", () => {
            if (S.pot < 1) return A.say(who, ["（他捂着渗血的脚踝直吸凉气）嘶……袋里有回春丹吗？醉仙楼或草甸炼丹都能弄到。"]);
            S.pot--; S.flags.wthSaved = 1;
            if (q(S, "sq_wth") == null) A.start("sq_wth"); else A.next("sq_wth");
            rewardGear(G, "w_wood_saber", false); rewardGear(G, "a_hunt_armor", false); G.EQ.learnGongfa("gf_saber_wave"); A.fav("wth", 12);
            A.say(who, [
              "（丹药化开，他脚踝黑血立止，壮汉一拍大腿跳了起来）好灵的仙丹！老子追一头独眼恶狼追进矿沟，差点交待在这儿！",
              "恩公救命之恩，老王没啥仙家宝贝，这把祖传的【百炼砍山刀】和熟狼皮缝的【山猎熟皮甲】你拿去防身！要是顺路回镇，帮我跟东街豆腐坊的婉娘报个平安！"
            ]);
          }],
          ["我先替你清理山林，稍后再来", null]
        ];
        return { who, lines: ["（铁塔般的壮汉靠在矿棚柱子上，脚踝一道深可见骨的狼爪印）晦气！出来探赤铜矿遇上狼群，刀都砍卷了……道友可带了伤药？"], ops };
      }
      return { who, lines: ["（他挥了挥蒲扇般的大手）这片矿棚的凡铁和赤铜矿每隔一阵子就会冒新茬，恩公尽管采去打兵器！"], ops: [["告辞", null]] };
    },

    hss(S, A) {
      const who = "鬼市货郎", cost = n => Math.ceil(n * G.BOARD.discount("black"));
      const price = n => G.DEV?.isFree() ? 0 : cost(n);
      const ops = [
        ["买【赤炎灵珠】法器（" + price(260) + " 灵石）", () => {
          if (hasGear(S, "b_fire_orb")) return A.say(who, ["（他嘿嘿低笑）赤炎珠只有一颗，已经在客官身上了。"]);
          if (S.coin < price(260)) return A.say(who, ["鬼市规矩，一手交灵石一手交货，概不讲价。"]);
          S.flags.ghostBought = 1; S.coin -= price(260); rewardGear(G, "b_fire_orb", true);
          A.say(who, ["（一团火光自他袖中飞出，化作赤红宝珠绕你肩头盘旋）天工城流出来的好货，攻伐时自带火煞！"]);
        }],
        ["淘古剑丸秘卷 · 《斩仙飞剑引》（" + price(180) + " 灵石）", () => {
          if (S.gf && S.gf.gf_gourd_slay) return A.say(who, ["那卷斩仙剑诀孤本你已经参透了，贪多嚼不烂。"]);
          if (S.coin < price(180)) return A.say(who, ["古剑修斩首秘术，还差些灵石。"]);
          S.flags.ghostBought = 1; S.coin -= price(180); G.EQ.learnGongfa("gf_gourd_slay");
          A.say(who, ["（他摸出一卷泛黄兽皮塞入你袖中）此诀专攻首领死穴，剑出必暴击！可在菜单「功法」页装入任意技能槽。"]);
        }],
        ["赌石盲盒 · 摸一件蒙尘古物（" + cost(90) + " 灵石）", () => {
          if (S.coin < cost(90)) return A.say(who, ["小赌怡情，凑够再来。"]);
          S.flags.ghostBought = 1; S.coin -= cost(90); const r = Math.random()*(fate(S).lu?.82:1);
          if (r < 0.28 && !hasGear(S, "w_chitong_saber")) { rewardGear(G, "w_chitong_saber", false); A.say(who, ["（石壳剥落，竟露出一口赤光凛凛的【赤铜战刀】！货郎眼角直抽）……客官好毒的眼力！"]); }
          else if (r < 0.55) { bagAdd(S, "iceiron", 2); G.ui.toast("切出 寒冰铁 ×2"); A.say(who, ["寒气森森——竟是两块青云山才有的二阶【寒冰铁】，赚大了！"]); }
          else if (r < 0.8) { bagAdd(S, "cuiti", 1); bagAdd(S, "copper", 2); G.ui.toast("获得 淬体丹×1 · 赤铜矿×2"); A.say(who, ["一枚淬体宝丹加两块赤铜，不算亏！"]); }
          else { bagAdd(S, "iron", 1); G.ui.toast("切出一块凡铁…"); A.say(who, ["（石壳里只有一块锈凡铁）嘿嘿，赌石嘛，总有走眼的时候。"]); }
          G.refreshHud();
        }],
        ["买寒冰铁×1（" + price(65) + " 灵石）", () => { if (S.coin < price(65)) return A.say(who, ["灵石不够。"]); S.flags.ghostBought = 1; S.coin -= price(65); bagAdd(S, "iceiron", 1); G.ui.toast("购得 寒冰铁 +1"); G.refreshHud(); }],
        ["告辞", null]
      ];
      return { who, lines: ["（斗篷人缩在西墙阴影里，压着嗓子）黄沙城独眼老七门下走货，天亮即散。客官瞧上哪件，莫问出处。"], ops };
    },

    wsx(S, A) {
      const who = "武沧";
      const sid = curStyleId(S);
      const ops = [
        ["求取《锻体桩功》（可赠体修同道）", () => {
          if (bagCount(S, "body_book") > 0 || S.flags.zdcBody) return A.say(who, ["桩功册子不是已经给你了吗？勤练莫缀！"]);
          bagAdd(S, "body_book", 1); G.ui.toast("获得《锻体桩功》");
          A.say(who, ["（他爽快地从怀中掏出一本汗渍斑斑的线装册）外门基础桩功不拘灵根，凡人武夫练到极致也能开碑裂石，拿去吧！"]);
        }],
        ["讨教刀道与体修真解", () => {
          if (sid !== "saber" && sid !== "body") return A.say(who, ["（他扫了一眼你的兵刃）你眼下拿的是" + STYLES[sid].n + "的路数。去菜单「装备」换上战刀或拳套再来与我印证，一试便通！"]);
          const key = "art_" + sid;
          if (S.flags[key]) return A.say(who, [`你已悟透${STYLES[sid].n}发力真解（本流派伤害永久 +12%），去试炼林或秘境痛快厮杀吧！`]);
          S.flags[key] = 1; G.sfx.level(); G.fx.bossLeapSlam(G.P.x, G.P.y, G.P.z, 2.2, "gold");
          if (sid === "saber") {
            G.EQ.learnGongfa("gf_saber_wave", true);
            G.EQ.learnGongfa("gf_saber_spin");
          } else {
            G.EQ.learnGongfa("gf_body_shield", true);
            G.EQ.learnGongfa("gf_body_slam");
          }
          G.ui.zone(`领悟 · ${sid === "saber" ? "断岳刀意" : "金刚拳意"}`, `${STYLES[sid].n}伤害永久 +12% · 获授演武堂秘传功法`);
          A.give({ xp: 60 }); G.EQ.syncSkillBar();
          A.say(who, [sid === "saber" ? "（他并指如刀劈落，石砖寸裂）好刀法！记住，刀不在巧在势——腰马合一，一刀断岳！" : "（他一拳与你硬撼，气浪炸响，抚掌大笑）好筋骨！既入我体修一脉，往后纵使手持百兵，亦能随时腾拳轰出《崩山裂地拳》！"]);
        }],
        ["告辞", null]
      ];
      if (!hasGear(S, "w_wraps")) ops.unshift(["我想尝试体修路数", () => { rewardGear(G, "w_wraps", false); G.EQ.learnGongfa("gf_body_shield"); A.say(who, ["有志气！这副【药浸缠手带】与《金刚不坏功》拿去，菜单「装备」换拳套走五连武道，菜单「功法」可把金钟护体配给任意流派！"]); }]);
      return { who, lines: ["（双臂套着赤金护腕的精悍师兄声如洪钟）剑峰虽显赫，我演武堂的霸刀与金刚体修亦不弱于人！"], ops };
    },

    msz(S, A) {
      const who = "莫守拙";
      const ops = [
        ["论法问心（参悟纯法修真解）", () => {
          if (S.flags.art_mage) return A.say(who, ["五行流转已在你一念之间（纯法修伤害 +12%），去吧。"]);
          A.say(who, ["（他轻挥白玉拂尘）老夫考你一问：敌势如烈火燎原、蓄力将发，法修当以何术破之？"], [
            ["硬拼灵力，以火攻火", () => A.say(who, ["莽撞。灵力虚耗，正中敌怀。（可再思量）"])],
            ["先以玄冰寒岚封其蓄势，再引真火五雷轰击", () => {
              S.flags.art_mage = 1; G.sfx.level();
              rewardGear(G, S.realm >= 5 ? "w_fuchen" : "w_peach_staff", false);
              G.EQ.learnGongfa("gf_mage_ice", true); G.EQ.learnGongfa("gf_mage_fire");
              G.ui.zone("领悟 · 五行术法真解", "纯法修伤害 +12% · 获授《玄冰寒岚》《三昧真火环》");
              A.give({ xp: 70 }); G.EQ.syncSkillBar();
              A.say(who, ["（他抚须莞尔）善！控场在先、雷火收尾，方是纯法修逍遥之道。这柄法器赠你，换上便可催动冰火真法。"]);
            }],
            ["弃杖拔剑贴身肉搏", () => A.say(who, ["（他哭笑不得）那是武沧演武堂的莽夫路子！"])]
          ]);
        }],
        ["打听传功殿与宗门旧账", () => A.say(who, [
          "三十年前前任传功长老韩崇因私通外敌被掌门秘查，自那以后殿中经卷出入都要过三道印。",
          q(S, "dk2") != null ? "（他压低声音）你若在查外门灵石亏空，不妨去问问丹房纪霜——她虽性子冷，每逢月底却常往受罚弟子的居所送药。" : "术法一道，贵在灵力绵长，温灵玉佩与聚灵幡皆是良配。"
        ])],
        ["告辞", null]
      ];
      return { who, lines: ["（道冠执事立于临崖石亭，拂尘微扬）剑为兵中君子，法乃天地枢机。师弟可是来传功殿悟法的？"], ops };
    },
    ...buildRuyiTalk(G, () => rewardGear(G, "w_ruyi", true))
  };
  return base;
}

/* ---------- 老 NPC 衍生剧情选项注入（无损叠加到原有 TALK 结果上） ---------- */
export function injectNpcOps(npcId, S, A, G, baseOps) {
  const ops = baseOps ? [...baseOps] : [["告辞", null]];
  const ins = (item) => { const idx = Math.max(0, ops.length - 1); ops.splice(idx, 0, item); };

  // 1. 柳三娘：丈夫韩山旧事 + 柳氏父辈阵盘 + 王屠户平安后续
  if (npcId === "lsn") {
    if (q(S, "sq_han") == null && (S.fav.lsn || 0) >= 4 && S.realm >= 1) {
      ins(["看你总往西街铁匠铺方向瞟…", () => A.say("柳三娘", [
        "（她拨算盘的手猛地一顿，耳根微红，随即没好气地白了你一眼）小鬼头眼神倒尖……西街擦剑那个死心眼韩山，是老娘嫁了十年的当家人。",
        "当年替我挡魔修一刀，把剑脊震裂了，伤了气脉。他就钻了牛角尖，觉得护不住我，死活不肯回醉仙楼住，连我酿的酒都不喝。",
        "（她从柜底摸出一坛泥封老酒塞给你）这坛《故人酒》本来藏在后巷地窖温着，你替我送去西街给他，就说是地窖捡的！"
      ], [["替三娘走一趟", () => { bagAdd(S, "old_wine", 1); A.start("sq_han"); }], ["家务事不便插手", null]])]);
    }
    if (S.flags.hanDone && !S.flags.lsnHanThanks) {
      ins(["韩大哥已经收下新剑了", () => {
        S.flags.lsnHanThanks = 1; A.give({ coin: 100, pot: 2 }); A.fav("lsn", 12);
        A.say("柳三娘", ["（她眼圈微微一红，飞快别过脸擦了下眼角，啪地拍出一袋灵石）算你小子会办事！昨夜那呆子总算知道从后门溜进来喝碗热汤了……往后在这店里歇脚，茶水算老娘请你的！"]);
      }]);
    }
    if (q(S, "sq_lsn") == null && (S.fav.lsn || 0) >= 12) {
      ins(["问起她眼角那道淡疤（父辈旧事）", () => A.say("柳三娘", [
        "（她指尖轻轻拂过眼角旧痕，平日泼辣的笑意淡了下去）我爹柳衡原是天机城的阵师，遭血煞魔修毒手，只留下一面护身阵盘。",
        "上月南坡那帮劫修半夜摸进镇外货栈，把阵盘中枢抢走了，听说扔在南坡营地西南的试剑石林里。你若经过南坡，替我找找可好？"
      ], [["我替你找回来", () => A.start("sq_lsn")], ["容后再议", null]])]);
    }
    if (q(S, "sq_lsn") != null && q(S, "sq_lsn") !== "done" && bagCount(S, "array_core") > 0) {
      ins(["归还柳氏阵盘", () => {
        if (!S.flags.discFixed) return A.say("柳三娘", ["（她捧着焦黑的盘芯手微微发抖）真的是爹的阵盘！只是铜座裂了……劳烦拿去西街请王铁匠用一块赤铜补好再来。"]);
        bagAdd(S, "array_core", -1); A.done("sq_lsn"); rewardGear(G, "b_shield_disc", true); A.fav("lsn", 15);
        A.say("柳三娘", ["（她摩挲着重放青光的八卦阵盘，洒了一碗清酒祭天，随后将阵盘推到你面前）爹的遗物留在我这妇道人家手里只是蒙尘。你常在外拼杀，让它悬在身侧替你挡灾吧！"]);
      }]);
    }
  }

  // 2. 韩山：夫妻折剑重铸 & 剑道真解
  if (npcId === "han") {
    if (curStyleId(S) === "sword" && S.realm >= 1 && !(S.gf && S.gf.gf_sword_bolt)) {
      ins(["持剑请教基础御剑吐纳之法", () => {
        G.EQ.learnGongfa("gf_sword_bolt");
        A.say("韩山", ["（他看了一眼你手中长剑，并指在剑脊一抹）以气驭锋，心到剑到——这路入门《青云御剑术》先拿去稳固根基。"]);
      }]);
    }
    if (q(S, "sq_han") == null && S.realm >= 1) {
      ins(["你手里这把铁剑，剑脊似乎裂了", () => A.say("韩山", [
        "（他拇指按住剑脊那道寸许长的裂口，沉默良久）十年前替内子挡刀留下的。剑折了，心气也卡在炼气期十年。",
        "没脸回东街那座酒楼吃软饭……除非有一天把这口剑重铸如初。"
      ], [["我去问问柳掌柜与铁匠铺", () => { if (!bagCount(S, "old_wine")) bagAdd(S, "old_wine", 1); A.start("sq_han"); }], ["告辞", null]])]);
    }
    if (q(S, "sq_han") != null && q(S, "sq_han") !== "done") {
      if (!S.flags.cellarMet) ins(["递上醉仙楼后巷的《故人酒》", () => A.say("韩山", ["（他闻见酒香浑身一震）这是三娘酿的青灵陈酿……她平时都藏在醉仙楼西墙外后巷的地窖里。后巷地窖这两天总有动静，你去地窖门瞧一眼是不是进贼了，再找王铁山帮我看看剑！"])]);
      if (S.flags.hanReforged) ins(["奉上王铁山重铸的百炼铁剑", () => {
        A.done("sq_han"); S.flags.hanDone = 1; S.flags.art_sword = 1;
        rewardGear(G, "w_qingfeng", false); G.EQ.learnGongfa("gf_sword_rush"); A.give({ xp: 80 }); A.fav("han", 18); G.EQ.syncSkillBar();
        G.ui.zone("领悟 · 疾风连环剑", "获授剑道身法绝学 · 剑修伤害永久 +12%");
        A.say("韩山", [
          "（他拔剑出鞘，清越剑吟震落檐角桃花。汉子眼眶微热，郑重朝你抱拳一揖）十年心结，今日方解！今晚我便回醉仙楼陪三娘吃饭。",
          "这是我半生生死搏杀悟出的《疾风连环剑》与【青锋剑】，一并赠你！在菜单「功法」装上便可化电三连突刺！"
        ]);
      }]);
    }
  }

  // 3. 赵大川：伪灵根改走体修 vs 丹药逆命
  if (npcId === "zdc" && q(S, "m2") === "done") {
    if (q(S, "sq_zdc") == null && !S.flags.zdcDone) {
      ins(["大川哥脸色发白，夜里练功受伤了？", () => A.say("赵大川", [
        "（他憨笑着摆手，袖口却掩不住一丝血迹）瞒不过你……俺四十出头了，伪灵根吸十口灵气漏九口。昨晚硬冲炼气二层，差点岔了气。",
        "俺就想变强些守好这道门、给老娘挣颗好药……你说俺这身笨骨头，还有出路吗？"
      ], [["我替你寻一条修行出路", () => A.start("sq_zdc")], ["保重身体要紧", null]])]);
    }
    if (q(S, "sq_zdc") === 0) {
      if (bagCount(S, "body_book") > 0) {
        ins(["传他《锻体桩功》：弃气修体，以武入道！", () => {
          bagAdd(S, "body_book", -1); A.done("sq_zdc"); S.flags.zdcDone = 1; S.flags.zdcBody = 1; S.flags.art_body = 1;
          rewardGear(G, hasGear(S, "w_wraps") ? "w_iron_fist" : "w_wraps", false);
          G.EQ.learnGongfa("gf_body_shield", true); G.EQ.learnGongfa("gf_body_slam"); A.give({ xp: 90 }); A.fav("zdc", 20); G.EQ.syncSkillBar();
          G.ui.zone("共悟 · 崩山裂地拳", "入门体修真解（跨兵刃可施展拳法）· 体修伤害永久 +12%");
          A.say("赵大川", [
            "（赵大川照着桩功沉腰吐气，浑身骨节噼啪爆响，一拳擂在城门石墩上竟砸出寸深拳印！）",
            "哈哈哈哈！不要灵根！原来俺这一身蛮力气血才是真宝贝！好兄弟，这副护手重甲归你，咱哥俩一起把体修一脉扬名立万！"
          ]);
        }]);
      }
      ins(["赠他培元丹与聚灵丹：护住经脉强冲关隘", () => {
        if (bagCount(S, "peiyuan") < 1 || bagCount(S, "jiling") < 1) return A.say("赵大川", ["强冲气脉得有「培元丹×1」固本、「聚灵丹×1」灌顶（青云山丹房或宝库皆可炼换），或是去山上演武坪替俺寻门不靠灵根的炼体法子！"]);
        bagAdd(S, "peiyuan", -1); bagAdd(S, "jiling", -1); A.done("sq_zdc"); S.flags.zdcDone = 1;
        rewardGear(G, "b_juling_fan", true); G.EQ.learnGongfa("gf_body_shield"); A.give({ xp: 100 }); A.fav("zdc", 22);
        A.say("赵大川", [
          "（两枚丹药入腹，你以掌心助他导引周天。半柱香后赵大川长啸起身，滞涩十年的气脉豁然贯通！）",
          "通了！炼气四层！恩公再生之德，俺老赵给你磕一个！这面祖传捡来的古宝【聚灵幡】俺一直催不动，献给恩公护道！"
        ]);
      }]);
    }
  }

  // 4. 苏婉娘：丈夫王屠户山棚遇险
  if (npcId === "swl") {
    if (q(S, "sq_wth") == null && !S.flags.wthSaved) {
      ins(["婉娘神色匆匆，出什么事了？", () => A.say("苏婉娘", [
        "（她攥着围裙角，眼圈微红）还不是我家那口子王屠户！前日说镇西墙外北边的山林冒了赤铜矿，拎着砍山刀就去了西北猎户矿棚，两宿没回。",
        "道友若往镇外西北方向去，劳烦替我瞧一眼可好？"
      ], [["我去西北矿棚找找他", () => A.start("sq_wth")], ["稍后便去", null]])]);
    }
    if (S.flags.wthSaved && !S.flags.swlRewarded) {
      ins(["王大哥脚伤已愈，正在矿棚歇息", () => {
        S.flags.swlRewarded = 1; if (q(S, "sq_wth") != null) A.done("sq_wth");
        rewardGear(G, "b_jade", true); A.give({ coin: 50, xp: 45 }); A.fav("swl", 15);
        A.say("苏婉娘", ["（她长舒一口气，双手合十连连道谢）阿弥陀佛，人没事就好！这枚祖传的【温灵玉佩】冬暖夏凉，道友佩在腰间最能养神回灵，快请收下！"]);
      }]);
    }
  }

  // 5. 吴瞎子：点拨地底龙吟暗线
  if (npcId === "wxz" && q(S, "dk1") == null && !S.flags.dk1_hsl) {
    ins(["追问「脚下地底困魔龙」的说书段子", () => A.say("吴瞎子", [
      "（他竹板一停，灰布蒙着的脸微微侧向镇东水井）哟，小友听进心里去了？老瞎子眼盲耳灵——每逢入夜，镇心那口老水井底下都有铁链响；溪流东头瀑布边还立着半截没人认得的古碑。",
      "你要真不怕沾因果，夜里去井边听听，再拿去问问镇东北下棋的黑石老头。别说是老瞎子多嘴啊！"
    ], [["记下线索", () => A.start("dk1")], ["当个故事听听", null]])]);
  }

  // 6. 周执事：跨章暗线《暗账迷云》起端 + 妖丹换灵石/贡献
  if (npcId === "zzs") {
    if (q(S, "dk2") == null && !S.flags.dk2_done) {
      ins(["看执事眉头紧锁，账册出了差错？", () => {
        if (bagCount(S, "acct_page") > 0) {
          bagAdd(S, "acct_page", -1); S.flags.dk2_zzs = 1; A.start("dk2"); A.next("dk2"); A.fav("zzs", 8);
          return A.say("周执事", [
            "（他接过你从翻倒药车拾来的染泥账页，脸色骤变）果然有人在半路做手脚！近半年外门拨往丹房的赤阳草与灵石亏空了三百有余。",
            "周某在山下盯守不便打草惊蛇。你上青云山后，先去药圃问葛老实交了多少草，再去丹房探探纪霜的口风！"
          ]);
        }
        A.say("周执事", ["（他压低声音）前日一车送往山上的外门药材与账册在城外溪北岔路翻了车，押车杂役支支吾吾。你若出城往南，去溪北岔路翻倒的药车旁帮我找找遗落的账页。"], [["我去查探", () => A.start("dk2")], ["改日再说", null]]);
      }]);
    } else if (q(S, "dk2") === 0 && bagCount(S, "acct_page") > 0) {
      ins(["呈上药车旁拾得的《染泥的暗账》", () => {
        bagAdd(S, "acct_page", -1); S.flags.dk2_zzs = 1; A.next("dk2"); A.fav("zzs", 8); A.give({ coin: 40, xp: 35 });
        A.say("周执事", ["（他细看残页墨迹，目光一凛）账目被人为涂改过！上青云山后，替我暗查药圃葛老与丹房纪霜，务必查清亏空去了何处！"]);
      }]);
    }
  }

  // 7. 葛老 & 纪霜 & 严正清 & 秦烈：《暗账迷云》多分支推进与收束
  if ((npcId === "gl" && q(S, "s2") === "done" || npcId === "jsh" && q(S, "s4") === "done") && !(S.gf && S.gf.gf_mage_wood)) {
    ins(["请教草木医道护身术法", () => {
      G.EQ.learnGongfa("gf_mage_wood");
      A.say(npcId === "gl" ? "葛老" : "纪霜", ["（含笑将一页青木阵图递与你）药石救人于伤后，此门《青木回春阵》却能在激战中生生不息回血回灵，任何道统皆可兼修，收好吧！"]);
    }]);
  }
  if (npcId === "gl" && q(S, "dk2") === 1 && !S.flags.dk2_gl) {
    ins(["暗中核对近半年送往丹房的赤阳草数目", () => {
      S.flags.dk2_gl = 1;
      A.say("葛老", ["（葛老掰着指头冷哼）老头子一株都没少交！倒是外门管事姓秦的那小子，每次领草都要抽走三成灵石折耗；至于剩下的草，全进了纪霜丫头的丹炉，你直接问她去！"]);
    }]);
  }
  if (npcId === "jsh" && q(S, "dk2") === 1) {
    ins(["出示暗账线索，询问丹房亏空实情", () => {
      S.flags.dk2_truth = 1; A.next("dk2");
      A.say("纪霜", [
        "（她添柴的手一颤，沉默片刻，叹了口气把门掩上）周执事让你查的吧……亏空分两头：外门秦管事仗着族侄秦烈得势，暗扣了三成采买灵石，账页就在我柜底。",
        "至于少了的赤阳草……是我私自炼成了护脉丹，悄悄分给了被戒律堂重责的外门贫寒弟子，还有半月前负伤进后山的林远。",
        "（她耳根微红，声音低不可闻）严正清那老顽固是我夫君，在宗内避嫌从不认我，下手罚人又重……我若不暗中护着点，那些孩子怎么熬得过来？师弟，此事你打算如何发落？"
      ], [
        ["替你瞒下私济之事，只拿证据找秦烈算账", () => A.say("纪霜", ["（她感激地望你一眼）秦烈那孩子只是傲，并非奸恶之人。你去问剑台把秦管事克扣的账拍在他面前，他自会处置！"])],
        ["门规不可废，我将如实禀报严长老", () => A.say("纪霜", ["（她神色坦然地点点头）秉公行事，我不怪你。去大殿找他吧。"])],
        ["容我再斟酌一番（亦可私扣账页换钱）", null]
      ]);
    }]);
  }
  if (npcId === "yzq" && q(S, "dk2") === 2) {
    ins(["【暗账抉择A】秉公呈报秦管事克扣与丹房账目", () => {
      A.done("dk2"); S.flags.dk2_done = "law";
      rewardGear(G, "b_thunder_seal", true); A.contrib(45); A.give({ xp: 140 }); A.fav("yzq", 16); A.fav("zzs", 12);
      A.say("严正清", [
        "（严正清看完账页，额角青筋微跳，一尺拍在案上）好个秦管事，克扣到外门弟子骨髓里了！来人，革去管事之职，追缴赃款！",
        "（翻到丹房纪霜私赠护脉丹那一页时，铁面长老指尖顿了很久，声音沉了半分）……丹房失察之责，老夫以戒律堂长老半年俸禄全数补齐，不劳外人多言。",
        "你办事公允不阿，这枚执法堂【执法玄令】赐你护身！"
      ]);
    }]);
  }
  if (npcId === "ql" && q(S, "dk2") === 2) {
    ins(["【暗账抉择B】替纪霜隐瞒，拿秦管事克扣账页找秦烈对质", () => {
      A.done("dk2"); S.flags.dk2_done = "cover"; S.flags.recipe2 = 1;
      rewardGear(G, "a_zixiao_robe", false); A.give({ coin: 160, xp: 140 }); A.fav("ql", 18); A.fav("jsh", 20);
      A.say("秦烈", [
        "（秦烈扫过账页，整张脸涨得通红，气得手都在抖）三叔他……他每月给我的修行灵石，竟是克扣外门同门采药钱得来的？！",
        "我秦烈就算输在问剑台上，也绝不占同门一文脏钱！（他一把解下储物袋拍在你手里）这里是双倍亏空的灵石，替我还去丹房，三叔那边我自己去家法处置！这份遮丑的人情，我秦烈记下了！",
        "（稍后纪霜托人送来【紫霄流云袍】与《九转控火秘要》，炼丹成丹率永久 +12%！）"
      ]);
    }]);
    ins(["【暗账抉择C】暗中以此账敲诈秦家封口费", () => {
      A.done("dk2"); S.flags.dk2_done = "extort";
      rewardGear(G, "b_fire_orb", false); A.give({ coin: 420 }); A.fav("zzs", -10); A.fav("ql", -8);
      A.say("秦烈", ["（秦家管事闻讯匆匆塞来四百二十块灵石与一颗【赤炎灵珠】买回账页。秦烈冷冷瞥了你一眼，拂袖而去）"]);
    }]);
  }

  // 8. 扫叶老人：暗线一《地底龙吟》北阵眼揭秘
  if (npcId === "sy") {
    if (q(S, "dk1") === 1 && !S.flags.dk1_sy) {
      ins(["转达青云镇黑石老人的问话：北阵眼还能撑几年？", () => {
        S.flags.dk1_sy = 1; A.next("dk1"); A.fav("sy", 15);
        A.say("扫叶老人", [
          "（扫帚停在半空，一片落叶悬在竹梢三寸不落。老人抬起眼皮笑了笑）黑石那老小子还没坐化呢？",
          "三百年前钉住魔龙头的，正是剑冢最北头那块巨型断剑碑。沈墨那痴儿被人逐出内门，夜里躲进剑冢练功，才被碑底漏出的黑潮龙煞趁虚而入。",
          "你进后山剑冢时，去断剑碑底座摸一摸那道裂口，以自身灵力替老头子封上一道印，再回去答复黑石吧。"
        ]);
      }]);
    }
    if (q(S, "dk1") === 2 && S.flags.dk1_tomb) {
      ins(["已替断剑碑封印裂痕", () => {
        A.done("dk1"); bagAdd(S, "jade_chip", -1); bagAdd(S, "rubbing", -1);
        rewardGear(G, "b_taiji_mirror", true); A.give({ xp: 260, coin: 200 }); A.fav("sy", 20);
        A.say("扫叶老人", [
          "（他屈指一弹，落叶化作剑气没入后山山脊）善哉。南北阵眼暂稳，剩下的风浪在东海，不在青云喽。",
          "这面当年镇阵留下的【护心古镜】归你了——悬于脑后，关键时刻能替你挡下一劫。去吧，继续扫地……"
        ]);
      }]);
    }
  }

  // 9. 阿宁 & 顾青禾：《第二个失踪者》林远手札与沈墨前传
  if (npcId === "dz1" && q(S, "sq_lin") == null && S.sect && S.sect.joined) {
    ins(["听说最近外门失踪的不止沈墨一人？", () => A.say("阿宁", [
      "（她眼圈一下子红了，声音发颤）还有我同乡林远师兄……半个月前他说看见沈墨师兄往后山禁地去了，怕沈师兄出事便追了过去，至今音讯全无。",
      "长老们只当他私逃下山了。师兄若有机会进后山，能不能帮我留意一下后山小径东边的荒废洞府？林师兄以前采药常在那儿避雨。"
    ], [["入后山时定替你寻找", () => A.start("sq_lin")], ["后山凶险，从长计议", null]])]);
  }
  if ((npcId === "gqh" || npcId === "dz1") && bagCount(S, "lin_note") > 0 && q(S, "sq_lin") !== "done") {
    ins(["出示后山荒洞寻获的《林远的手札》", () => {
      bagAdd(S, "lin_note", -1); A.done("sq_lin"); S.flags.linTruth = 1;
      A.contrib(35); A.give({ xp: 150, bag: { redherb: 2, cuiti: 1 } }); A.fav("gqh", 10); A.fav("dz1", 15); A.qy("gqh", 8);
      A.say(npcId === "gqh" ? "顾青禾" : "阿宁", [
        "（翻开染血的手札，上面字迹潦草却力透纸背：「沈墨三年前并非偷窃内门灵石，实因撞破管事倒卖阵基反遭构陷……他在剑冢受碑底黑鳞蛊惑，犹拼死将我推出黑雾。我气脉已绝，唯留佩剑寒玉于洞中，望后来同门莫教沈师兄含冤九泉。」）",
        npcId === "gqh"
          ? "（顾青禾合上手札，久久无言，指节攥得发白）原来三年前的真相竟是如此……林师弟仁义，沈墨亦是可怜可叹之人。多谢你带回这份手札，我会亲自呈交清虚首座，还林师弟一个清名。"
          : "（阿宁捧着手札泣不成声，良久才朝你深深行了一礼）谢谢师兄带回林师兄的绝笔……至少宗门上下，不会再骂他是叛逃之人了。"
      ]);
    }]);
  }

  injectRuyiNpcOps(npcId, S, A, G, ops, ins);
  return ops;
}

/* ---------- 全地图自由探索奇遇交互点（靠近即弹出 F 交互） ---------- */
export function openWorldSpots(G) {
  const S = G.S, mapId = G.mapId, out = [];
  if (!S) return out;
  const tm = timeOf(S.clock);

  if (mapId === "town") {
    // 1. 醉仙楼后巷地窖：酒剑仙陆醉翁奇遇（双入口：带故人酒 或 带桃花酿皆可获得养剑葫芦！）
    out.push({
      x: -6.2, z: -7.0, r: 2.0, text: "敲响酒窖木门",
      fn: () => {
        if (S.flags.cellarMet && hasGear(S, "w_zhu_gourd")) {
          if (!(S.gf && S.gf.gf_gourd_storm) && bagCount(S, "wine") > 0) {
            bagAdd(S, "wine", -1); G.EQ.learnGongfa("gf_gourd_storm");
            return G.API.say("地窖酒剑仙", ["（老头儿隔门接过桃花酿痛饮一口，剑意冲霄！）哈哈，懂事！这式压箱底的《剑气倾城》也传你小子了——去菜单「功法」装上，一念剑雨倾城！"]);
          }
          return G.API.say("地窖酒剑仙", [!(S.gf && S.gf.gf_gourd_storm) ? "（木门缝里飘出酒嗝）嗝……还想学老夫的万剑天雨？去醉仙楼买壶【桃花酿】来换！" : "（木门缝里飘出一股酒嗝与剑鸣）嗝……两门剑葫绝学都归你小子了，痛快去杀敌吧！"]);
        }
        const hasOld = bagCount(S, "old_wine") > 0, hasPeach = bagCount(S, "wine") > 0;
        if (!hasOld && !hasPeach) {
          return G.API.say("地窖深处", ["（地窖里传来苍老的嘟囔声：「没酒免谈！不管是柳丫头柜底的故人酒，还是店里的桃花酿，拎一壶来老夫才开门！」）"]);
        }
        if (hasOld) bagAdd(S, "old_wine", -1); else bagAdd(S, "wine", -1);
        S.flags.cellarMet = 1; S.flags.art_gourd = 1;
        if (q(S, "sq_han") === 0) G.API.next("sq_han");
        rewardGear(G, "w_zhu_gourd", false); G.EQ.learnGongfa("gf_gourd_orbit"); G.API.give({ xp: 55 }); G.EQ.syncSkillBar();
        G.ui.zone("奇遇 · 酒剑仙传道", "获【朱红养剑葫】与《灵剑护主诀》· 剑葫伤害 +12%");
        G.API.say("地窖酒剑仙", [
          "（木门吱呀掀开一条缝，一只枯瘦的手闪电般拎走酒壶，仰脖子灌了大半坛，痛快长啸！）",
          "好酒！老夫陆醉翁，在柳丫头酒窖底下蹭了三年酒气。看你小子顺眼，这只温养了剑丸的【朱红养剑葫】送你了！在菜单「装备」里挂上腰间，不必拔剑，抬手剑指便能御群剑杀敌！"
        ]);
      }
    });

    // 2. 青云镇水井：夜间龙吟暗线
    if (tm.night > 0.5 && !S.flags.wellChecked) {
      out.push({
        x: 4.6, z: 3.4, r: 2.1, text: "俯听井底异响",
        fn: () => {
          S.flags.wellChecked = 1; bagAdd(S, "jade_chip", 1);
          if (q(S, "dk1") == null) G.API.start("dk1");
          G.sfx.quest(); G.fx.sparkle(4.6, 0.8, 3.4, 0x7fe8ff, 14);
          G.API.say("旁白", [
            "（夜深人静，古井水面泛着幽幽青光。你俯身细听，井底百丈深处竟传来粗大铁索绷紧的铮鸣，伴随着沉闷如巨兽心跳的低吼！）",
            "（井壁青苔间卡着一枚崩飞的【古阵玉屑】，背面刻着细密的锁龙阵纹。镇东北黑石小院的那位老人，似乎知道些什么。）"
          ]);
        }
      });
    }

    // 3. 东岸瀑布旁：锁龙残碑（拓印暗线线索 + 顶瀑淬体）
    out.push({
      x: 21.5, z: 36.8, r: 2.2, text: "查探锁龙残碑",
      fn: () => {
        const ops = [];
        if (!bagCount(S, "rubbing") && !S.flags.dk1_hsl) {
          ops.push(["拓印碑上残文", () => {
            bagAdd(S, "rubbing", 1); if (q(S, "dk1") == null) G.API.start("dk1");
            G.sfx.pickup(); G.ui.toast("获得 锁龙碑拓片");
            G.API.say("旁白", ["（你拂去青苔拓下铭文：「青云借幽冥海潮之力，钉魔龙首于后山剑冢，镇龙尾于山下黑石，三百年为一劫。」）"]);
          }]);
        }
        if (!S.flags.waterfallBody) {
          ops.push(["跃入瀑流 · 顶瀑淬体", () => {
            S.flags.waterfallBody = 1; S.bonusHp = (S.bonusHp || 0) + 18;
            G.EQ.learnGongfa("gf_body_roar", true);
            G.onEquipChange(); G.sfx.level(); G.fx.petKunTide(G.P.x, G.P.y, G.P.z, 2.2);
            G.ui.zone("顶瀑淬体 · 领悟《血气狂狮吼》", "气血上限 +18 · 习得全场破招音功（见菜单「功法」）");
          }]);
        }
        ops.push(["离开", null]);
        G.API.say("锁龙残碑", ["（瀑布轰鸣如雷，半截断裂的青石古碑斜立崖畔，碑身隐有阵纹流转）"], ops);
      }
    });

    // 4. 溪北岔路：翻倒药车（暗账残页）
    if (!S.flags.cartSearched) {
      out.push({
        x: 8.2, z: 29.5, r: 2.1, text: "搜查翻倒的药车",
        fn: () => {
          S.flags.cartSearched = 1; bagAdd(S, "acct_page", 1); bagAdd(S, "herb", 2);
          G.sfx.pickup(); G.ui.toast("拾得 染泥的暗账 · 青灵草×2");
          G.API.say("旁白", ["（折断的车辕下压着半页被泥水浸透的宗门账目，上面记载的赤阳草与灵石数目被涂改了两遍。拿回镇上给周执事看看吧。）"]);
        }
      });
    }

    // 5. 南坡林间：古松试剑石（阵盘残芯 + 剑痕参悟）
    if (!S.flags.swordRockDone || (q(S, "sq_lsn") != null && q(S, "sq_lsn") !== "done" && !bagCount(S, "array_core"))) {
      out.push({
        x: -10.5, z: 55.8, r: 2.2, text: "端详试剑巨石",
        fn: () => {
          const msg = ["（巨石上留着三道深逾寸许的古老刀剑刻痕，历经风雨仍透着凌厉锋芒）"];
          if (!bagCount(S, "array_core") && !hasGear(S, "b_shield_disc")) {
            bagAdd(S, "array_core", 1); G.ui.toast("拾得 焦黑阵盘芯");
            msg.push("（你在石缝乱叶间捡到一枚刻有「柳」字的焦黑阵盘中枢——许是醉仙楼柳掌柜家的旧物！）");
          }
          if (!S.flags.swordRockDone) {
            S.flags.swordRockDone = 1; S.bonusCrit = (S.bonusCrit || 0) + 0.04;
            G.API.give({ xp: 45 }); G.ui.zone("剑痕悟道", "暴击率永久 +4%");
            msg.push("（你凝神临摹石上锋意，出手间对破绽的把握精进了几分！）");
          }
          G.API.say("旁白", msg);
        }
      });
    }
    // 5b. 观云灵台古阵碑：第一章持灵杖参悟入门纯法修术法《玄冰寒岚》
    if (curStyleId(S) === "mage" && S.realm >= 1 && !(S.gf && S.gf.gf_mage_ice)) {
      out.push({
        x: 13.5, z: 27.2, r: 2.3, text: "以灵杖引动灵台古阵",
        fn: () => {
          G.EQ.learnGongfa("gf_mage_ice");
          G.fx.petLuanHeal(G.P.x, G.P.y, G.P.z);
          G.API.say("旁白", ["（你将手中灵杖抵住观云灵台阵眼，山巅清冽寒气顺杖身流转周天，豁然领悟纯法修入门术法《玄冰寒岚》！）"]);
        }
      });
    }
  }

  if (mapId === "sect") {
    // 6. 演武坪：千斤石锁淬体
    if (!S.flags.stoneLockDone) {
      out.push({
        x: -11.1, z: 4.9, r: 2.0, text: "试举千斤石锁",
        fn: () => {
          if (S.realm < 2 && curStyleId(S) !== "body") return G.API.say("旁白", ["（石锁沉重无比，纹丝不动。需达炼气中期，或装备体修护腕激发气血再来一试！）"]);
          S.flags.stoneLockDone = 1; S.bonusHp = (S.bonusHp || 0) + 25;
          G.EQ.learnGongfa("gf_body_shield", true);
          G.onEquipChange(); G.sfx.level(); G.fx.bossLeapSlam(G.P.x, G.P.y, G.P.z, 2.0, "gold");
          G.ui.zone("力举千斤 · 悟《金刚不坏功》", "气血上限 +25 · 习得护体金钟功法");
          G.API.say("石头", ["（旁边扎马步的石头看呆了）好家伙！这只石锁外门三年没人举过头顶了，师兄神力！"]);
        }
      });
    }

    // 7. 论道亭：五行悟法古碑
    if (!S.flags.steleMedDone) {
      out.push({
        x: 19.5, z: -18.5, r: 2.1, text: "参悟五行碑文",
        fn: () => {
          S.flags.steleMedDone = 1; G.API.heal(1); G.API.give({ xp: 90 });
          G.EQ.learnGongfa("gf_mage_ice");
          G.fx.petLuanHeal(G.P.x, G.P.y, G.P.z);
          G.API.say("旁白", ["（碑上刻着青云初代法修推演的雷火冰木相生真意，你静立良久，丹田灵气澄澈流转，修为精进！）"]);
        }
      });
    }

    // 8. 后山荒废洞府：林远遗札 + 寒玉剑 + 残炉余温
    if (!S.flags.caveSearched) {
      out.push({
        x: 14.0, z: -40.4, r: 2.2, text: "搜查荒废洞府",
        fn: () => {
          S.flags.caveSearched = 1; bagAdd(S, "lin_note", 1); bagAdd(S, "cuiti", 1);
          if (q(S, "sq_lin") == null) G.API.start("sq_lin"); else G.API.next("sq_lin");
          rewardGear(G, "w_hanyu", false); G.EQ.learnGongfa("gf_sword_frost"); G.sfx.quest();
          G.API.say("旁白", [
            "（洞府石壁上满是黑潮侵蚀的爪痕。熄灭的古丹炉旁靠着一柄寒气凛冽的【寒玉剑】与一册染血的《林远的手札》，炉底还留着一枚成型的淬体丹。）",
            "（这就是外门失踪的第二名弟子林远的遗物！带回去交给顾青禾师姐或阿宁吧。）"
          ]);
        }
      });
    }

    // 9. 后山剑冢断剑碑底座：暗线一北阵眼封印
    if (q(S, "dk1") === 2 && !S.flags.dk1_tomb) {
      out.push({
        x: 0, z: -55.0, r: 2.5, text: "封印断剑碑底裂痕",
        fn: () => {
          S.flags.dk1_tomb = 1; G.sfx.level(); G.fx.swordArray(0, G.groundH(0, -55), -55, 3.4);
          G.ui.toast("北阵眼裂痕已封固 · 可回禀扫叶老人或黑石老人");
          G.API.say("旁白", ["（断剑碑底座裂开一道渗着紫黑寒气的细缝，隐约可闻地底深处不甘的龙吟。你按扫叶老人所授，将灵力化印拍入碑基，黑雾立敛！）"]);
        }
      });
    }
  }
  if (G.mapId === "sea" || G.mapId === "penglai") out.push(...G.C3.spots());
  out.push(...ruyiWorldSpots(G, () => { ensureEquip(G.S); grantGear(G.S, "w_ruyi", true); G.onEquipChange(); }));
  return out;
}
