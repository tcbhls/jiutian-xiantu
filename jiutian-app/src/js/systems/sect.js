/* ==== js/systems/sect.js ==== */
/* 《九天仙途》宗门经营、建设、弟子长老、外交领地战与自创宗门系统 */
const curSectObj = () => SECTS[G.sectName || "青云宗"] || SECTS["青云宗"];
const sectHome = (S_) => (S_ && (S_.loc || S_.name)) || "青云宗";
const SR = SECTS["青云宗"].ranks;
const SB = () => Math.floor(4 * 1.6 ** RT());
const scG = (m) => { let v = Math.max(1, Math.floor(SB() * m)); G.sc += v; G.st += v; return v; };
const dsc = () => (G.f.sect && G.sr > 1 ? 1 - 0.04 * (G.sr - 1) : 1) * (1 - (typeof titleB === "function" ? titleB("shopDisc") : 0));

function giveArtByName(n) {
  let i = AI(n);
  if (i >= 0 && !G.own.includes(i)) {
    let g = mkA(i);
    g.id = G.gid = (G.gid || 1) + 1;
    G.gear.push(g);
    G.own.push(i);
    capG();
  }
}

const SECT_BLDS = {
  vein: { n: "护山灵脉", max: 6, d: "宗门内闭关额外+5%/级，提升年产灵石" },
  lib: { n: "藏经阁", max: 6, d: "加快门下弟子修为成长与破境几率" },
  alch: { n: "百草丹房", max: 6, d: "全九州炼丹成丹率+2%/级" },
  arena: { n: "演武堂", max: 6, d: "提升弟子战力与宗门攻伐战力" },
  array: { n: "护山大阵", max: 6, d: "提升宗门防御与领地守备战力" }
};

const SECT_LANDS = [
  { id: "l1", n: "青云灵脉", loc: "青云镇", defOwner: "青云宗", lv: 4, rwG: 180, item: "h:1", d: "青云山麓灵脉，年产灵石与二阶灵草。" },
  { id: "l2", n: "赤焰火矿", loc: "赤焰谷", defOwner: "血煞魔渊", lv: 8, rwG: 360, item: "o:2", d: "炽热火精矿脉，年产玄铁矿与灵石。" },
  { id: "l3", n: "万妖药圃", loc: "万妖山脉", defOwner: "妖皇殿", lv: 6, rwG: 260, item: "h:2", d: "群妖守护的千年药园，年产赤阳果。" },
  { id: "l4", n: "菩提禅田", loc: "万佛寺", defOwner: "万佛寺", lv: 10, rwG: 480, item: "c:2", d: "禅音滋养的圣地，年产灵石与三阶妖丹。" },
  { id: "l5", n: "黄沙晶矿", loc: "黄沙城", defOwner: "中立散修盟", lv: 12, rwG: 650, item: "o:3", d: "西域深埋的寒冰铁富矿。" },
  { id: "l6", n: "蓬莱灵礁", loc: "东海蓬莱", defOwner: "中立散修盟", lv: 16, rwG: 950, item: "h:4", d: "东海仙岛灵礁，年产五阶灵草。" }
];

const DISC_NAMES = ["沈默", "林霜", "顾辞", "叶青", "陆沉", "萧远", "苏挽", "秦川", "楚风", "白羽", "程墨", "柳烟"];
const DISC_TASKS = ["修炼", "采矿", "驻守"];
let sectTab = 0;

function mkDisciple(seq) {
  let lv = Math.max(1, Math.min(20, (RT() * 2) + rnd(4)));
  return {
    id: "d_" + Date.now() + "_" + seq + "_" + rnd(999),
    name: pick(DISC_NAMES) + (rnd(2) ? "道人" : ""),
    root: pick(["金", "木", "水", "火", "土"]) + "灵根",
    lv,
    exp: rnd(60),
    pwr: 40 + lv * 28,
    loy: 65 + rnd(20),
    role: lv >= 8 ? "执事" : "弟子",
    task: pick(DISC_TASKS)
  };
}

function ensureSectSim() {
  if (!G || !G.f || !G.f.sect) return null;
  let sn = G.sectName || "青云宗";
  if (!G.sectSim || typeof G.sectSim !== "object") {
    let lands = {};
    SECT_LANDS.forEach((ld) => { lands[ld.id] = ld.defOwner; });
    let dip = {};
    ["青云宗", "血煞魔渊", "万佛寺", "妖皇殿"].forEach((k) => {
      if (k !== sn) dip[k] = "中立";
    });
    G.sectSim = {
      blds: { vein: 1, lib: 1, alch: 0, arena: 1, array: 1 },
      disciples: [mkDisciple(1), mkDisciple(2), mkDisciple(3)],
      dip,
      lands,
      warsWon: 0,
      lastYear: YR()
    };
  }
  let ss = G.sectSim;
  ss.blds = ss.blds || { vein: 1, lib: 1, alch: 0, arena: 1, array: 1 };
  ss.disciples = Array.isArray(ss.disciples) ? ss.disciples : [];
  ss.dip = ss.dip || {};
  ss.lands = ss.lands || {};
  SECT_LANDS.forEach((ld) => { if (!ss.lands[ld.id]) ss.lands[ld.id] = ld.defOwner; });
  return ss;
}

const sectAlchBon = () => (G && G.f && G.f.sect && G.sectSim && G.sectSim.blds ? (G.sectSim.blds.alch || 0) * 0.02 : 0);
const sectVeinBon = () => {
  if (!G || !G.f || !G.f.sect) return 1;
  let home = sectHome(curSectObj()), lv = (G.sectSim && G.sectSim.blds && G.sectSim.blds.vein) || 1;
  return G.loc === home ? 1 + lv * 0.05 : 1;
};

function sectTotalPower() {
  let ss = ensureSectSim();
  if (!ss) return 0;
  let arena = ss.blds.arena || 1, arr = ss.blds.array || 1;
  let dPwr = ss.disciples.reduce((s, d) => s + (d.pwr || 50) * (d.task === "驻守" ? 1.25 : 1), 0);
  let allyCnt = Object.values(ss.dip || {}).filter((v) => v === "结盟").length;
  return Math.floor((AT() * 2 + HP() * 0.25 + dPwr * (1 + arena * 0.12)) * (1 + arr * 0.06 + allyCnt * 0.1));
}

function upgradeSectBld(k) {
  let ss = ensureSectSim(), info = SECT_BLDS[k];
  if (!ss || !info) return;
  let curLv = ss.blds[k] || 0;
  if (curLv >= info.max) return L(info.n + "已达最高等级！", "mu"), ui();
  let costG = Math.floor(200 * 1.8 ** curLv);
  let costSc = Math.floor(20 * (curLv + 1));
  if (G.g < costG || G.sc < costSc) return L(`扩建${info.n}需灵石${fm(costG)}与可用贡献${costSc}。`, "r"), ui();
  G.g -= costG;
  G.sc -= costSc;
  recordEcon("out", "宗门建设", costG);
  ss.blds[k] = curLv + 1;
  L(`【宗门建设】你将${curSectObj().name}的「${info.n}」扩建至 Lv${curLv + 1}！`, "g");
  ui();
}

function recruitDisciple() {
  let ss = ensureSectSim();
  if (!ss) return;
  if (ss.disciples.length >= 8) return L("门下编制已满（上限8名核心弟子）。", "mu"), ui();
  let cost = 120 + ss.disciples.length * 40;
  if (G.g < cost) return L(`开坛招徒需灵石${fm(cost)}。`, "r"), ui();
  G.g -= cost;
  recordEcon("out", "招募宗门弟子", cost);
  let d = mkDisciple(ss.disciples.length + 1);
  ss.disciples.push(d);
  L(`【宗门纳新】招揽良才「${d.name}」（${d.root}·战力${d.pwr}）入门！`, "g");
  ui();
}

function trainDisciple(did) {
  let ss = ensureSectSim();
  if (!ss) return;
  let d = ss.disciples.find((x) => x.id === did);
  if (!d) return;
  let cost = 60 + d.lv * 15;
  if (G.g < cost) return L(`赐下修行资源需灵石${fm(cost)}。`, "r"), ui();
  G.g -= cost;
  recordEcon("out", "培养弟子", cost);
  d.exp += 50;
  d.loy = Math.min(100, d.loy + 6);
  let upMsg = "";
  if (d.exp >= 100 && d.lv < 30) {
    d.exp -= 100;
    d.lv++;
    d.pwr += 35 + d.lv * 4;
    if (d.lv >= 12 && d.loy >= 80) d.role = "长老";
    else if (d.lv >= 8) d.role = "执事";
    upMsg = `，一举突破至${R[Math.min(8, d.lv >> 2)] + S[d.lv % 4]}（${d.role}）！`;
  }
  L(`【指点门人】赐灵石培养「${d.name}」，忠诚${d.loy}%${upMsg}`, "g");
  ui();
}

function cycleDiscipleTask(did) {
  let ss = ensureSectSim();
  if (!ss) return;
  let d = ss.disciples.find((x) => x.id === did);
  if (!d) return;
  d.task = DISC_TASKS[(DISC_TASKS.indexOf(d.task) + 1) % DISC_TASKS.length];
  L(`调遣「${d.name}」转为专司【${d.task}】。`, "mu");
  ui();
}

/* 传授弟子宗门功法 */
function teachDiscipleTech(did, techOpt) {
  let ss = ensureSectSim();
  if (!ss) return;
  let d = ss.disciples.find((x) => x.id === did);
  if (!d) return;
  let cands = (G.tc || []).filter((t) => T[t] && t !== d.taught);
  if (!cands.length) return L("暂无新的可用功法可传授给该弟子。", "mu"), ui();
  const applyTech = (tkName) => {
    d.taught = tkName;
    d.pwr += 35 + (T[tkName].r || 0) * 12;
    d.loy = Math.min(100, (d.loy || 70) + 12);
    L(`【师徒传道】你将《${tkName}》倾囊相授给「${d.name}」，其战力增至 ${d.pwr}、忠诚 ${d.loy}%！`, "g");
    addBio("授艺门徒", `将绝学《${tkName}》传授给门下弟子「${d.name}」。`);
  };
  if (techOpt && T[techOpt]) { applyTech(techOpt); ui(); return; }
  dg = nd(`<b>传授功法 · ${d.name}</b><br><small>择一门绝学传予门徒（将大幅提升其战力与忠诚度）：</small>`, null,
    cands.slice(0, 6).map((tkName) => [`传授《${tkName}》`, () => { applyTech(tkName); return 0; }]).concat([["取消", () => 0]]));
  ui();
}

/* 赐予弟子背囊法宝 */
function giftDiscipleGear(did, gearId) {
  let ss = ensureSectSim();
  if (!ss) return;
  let d = ss.disciples.find((x) => x.id === did);
  if (!d) return;
  let cands = (G.gear || []).filter((g) => !g.lk);
  if (!cands.length) return L("法器囊中暂无未锁定法宝可赐予。", "mu"), ui();
  const applyGift = (gObj) => {
    let idx = G.gear.indexOf(gObj);
    if (idx >= 0) G.gear.splice(idx, 1);
    d.gear = gObj.n;
    d.pwr += Math.floor(gObj.v * 0.5 + 25);
    d.loy = Math.min(100, (d.loy || 70) + 15);
    L(`【赏赐重宝】你将「${gObj.n}」赐予弟子「${d.name}」，其感激涕零，战力增至 ${d.pwr}、忠诚 ${d.loy}%！`, "g");
  };
  if (gearId != null) {
    let tg = cands.find((x) => x.id === gearId) || cands[0];
    applyGift(tg);
    ui();
    return;
  }
  dg = nd(`<b>赏赐法宝 · ${d.name}</b><br><small>从法器囊选择一件未锁定法器赐予该弟子：</small>`, null,
    cands.slice(0, 6).map((gObj) => [`赐「${gObj.n}」(威${fm(gObj.v)})`, () => { applyGift(gObj); return 0; }]).concat([["取消", () => 0]]));
  ui();
}

/* 册封晋升弟子职位：外门弟子 → 内门弟子 → 亲传弟子 → 执事 → 护法长老 → 一峰之主 */
const DISC_ROLES = ["外门弟子", "内门弟子", "亲传弟子", "执事", "护法长老", "一峰之主"];
function promoteDiscipleRole(did) {
  let ss = ensureSectSim();
  if (!ss) return;
  let d = ss.disciples.find((x) => x.id === did);
  if (!d) return;
  let idx = DISC_ROLES.indexOf(d.role);
  if (idx < 0) idx = 1;
  if (idx >= DISC_ROLES.length - 1) return L(`「${d.name}」已是【${d.role}】，位列宗门极尊！`, "mu"), ui();
  if ((d.loy || 0) < 70) return L(`「${d.name}」忠诚度不足70%（当前${d.loy}%），尚不足以堪当大任！`, "r"), ui();
  let cost = 150 + idx * 120;
  if (G.g < cost) return L(`册封大典需备灵石${fm(cost)}。`, "r"), ui();
  G.g -= cost;
  recordEcon("out", "册封弟子", cost);
  d.role = DISC_ROLES[idx + 1];
  d.pwr += 45 + idx * 20;
  d.loy = Math.min(100, d.loy + 10);
  L(`【宗门册封】正式拔擢「${d.name}」为【${d.role}】，护山之力与宗门声势大涨！`, "g");
  addBio("册封门徒", `提拔弟子「${d.name}」出任本宗${d.role}。`);
  ui();
}

/* 检测并结算低忠诚度弟子叛逃事件 */
function checkDiscipleBetrayal(forceId) {
  let ss = ensureSectSim();
  if (!ss || !Array.isArray(ss.disciples)) return null;
  let traitor = forceId
    ? ss.disciples.find((d) => d.id === forceId && d.loy < 30)
    : ss.disciples.find((d) => d.loy < 30 && ch(0.4));
  if (!traitor) return null;
  ss.disciples.splice(ss.disciples.indexOf(traitor), 1);
  let stolen = Math.min(G.g, 150 + traitor.lv * 30);
  G.g -= stolen;
  G.nemesis = G.nemesis || [];
  G.nemesis.push({ n: traitor.name + "（叛门逆徒）", lv: Math.max(G.lv, traitor.lv) });
  L(`【欺师灭祖】门下「${traitor.name}」心生反骨，趁夜卷走灵石 ${fm(stolen)} 叛出宗门，此后必成心腹大患！`, "r");
  addBio("逆徒叛门", `弟子「${traitor.name}」背叛师门盗宝逃遁。`);
  return traitor;
}

/* 依托护山大阵迎击来犯敌宗 */
function defendSectGate(enemySect) {
  let ss = ensureSectSim();
  if (!ss) return;
  let foe = enemySect || ss.underAttack || "血煞魔渊";
  let arrLv = (ss.blds && ss.blds.array) || 1;
  let elders = (ss.disciples || []).filter((d) => d.role === "护法长老" || d.role === "一峰之主").length;
  L(`【山门警报】「${foe}」率众来犯我宗山门！护山大阵(Lv${arrLv})与 ${elders} 名长老峰主齐力迎敌！`, "r");
  fight(`${foe}·攻山主帅`, Math.max(6, G.lv + 2), "n", Math.max(0.7, 1.15 - arrLv * 0.05 - elders * 0.04), 1, 0, "sdef:" + foe);
}

function onSectDefWin(enemySect) {
  let ss = ensureSectSim();
  if (!ss) return ui();
  let rwG = 800 + RT() * 300;
  G.g += rwG;
  recordEcon("in", "护山御敌缴获", rwG);
  scG(15);
  ss.warsWon = (ss.warsWon || 0) + 1;
  if (ss.underAttack === enemySect) ss.underAttack = null;
  if (ss.dip && ss.dip[enemySect]) ss.dip[enemySect] = "交恶";
  L(`【护山大捷】依托护山大阵与门下众志成城，成功击退「${enemySect}」攻山大军！缴获灵石 ${fm(rwG)}、贡献大涨！`, "g");
  addBio("护山退敌", `率领全宗守住山门，重创来犯的${enemySect}。`);
  ui();
}

function sectDipAction(targetSect, mode) {
  let ss = ensureSectSim();
  if (!ss) return;
  let cost = mode === "结盟" ? 400 : mode === "通商" ? 200 : 0;
  if (G.g < cost) return L(`需备礼金灵石${fm(cost)}。`, "r"), ui();
  if (cost) { G.g -= cost; recordEcon("out", "宗门外交", cost); }
  ss.dip[targetSect] = mode;
  L(`【宗门外交】与「${targetSect}」关系变更为【${mode}】。`, mode === "宣战" ? "r" : "g");
  ui();
}

function launchSectWar(landId) {
  let ss = ensureSectSim(), ld = SECT_LANDS.find((x) => x.id === landId);
  if (!ss || !ld) return;
  let sn = G.sectName || "青云宗";
  if (ss.lands[landId] === sn) return L(`【${ld.n}】已在本宗掌控之中！`, "mu"), ui();
  let enemyName = ss.lands[landId] || ld.defOwner;
  L(`【宗门征伐】你率${sn}精锐弟子兵发「${ld.n}」（守军：${enemyName}），阵前迎战对方守将！`, "r");
  fight(`${enemyName}·${ld.n}守将`, ld.lv, "n", 1.1, 1, 0, "swar:" + landId);
}

function onSectWarWin(landId) {
  let ss = ensureSectSim(), ld = SECT_LANDS.find((x) => x.id === landId);
  if (!ss || !ld) return;
  let sn = G.sectName || "青云宗", prevOwner = ss.lands[landId] || ld.defOwner;
  ss.lands[landId] = sn;
  ss.warsWon = (ss.warsWon || 0) + 1;
  if (prevOwner !== "中立散修盟") ss.dip[prevOwner] = "交恶";
  G.g += ld.rwG;
  recordEcon("in", "宗门战利品", ld.rwG);
  add(ld.item, 2);
  scG(12);
  L(`【攻占领地】大胜凯旋！${sn}成功夺取【${ld.n}】（位于${ld.loc}），缴获灵石${fm(ld.rwG)}、${nm(ld.item)}×2，年产归属本宗！`, "g");
  addBio("开疆拓土", `率${sn}攻克【${ld.n}】，拓展宗门版图。`);
  ui();
}

function createCustomSect() {
  if ((G.lv >> 2) < 3) return L("开宗立派至少需踏入【元婴期】方能震慑一方。", "r"), ui();
  let defaultName = G.loc + "仙盟";
  let nmIn = typeof prompt === "function" ? prompt("为你的自创宗门赐名（最多8字）：", defaultName) : defaultName;
  let sName = (nmIn && nmIn.trim() ? nmIn.trim() : defaultName).slice(0, 8);
  G.customSect = { name: sName, loc: G.loc, rep: "正道", title: "开山宗主" };
  restoreCustomSect(G.customSect);
  G.f.sect = 1;
  G.sectName = sName;
  G.sr = 7;
  G.sy = YR() - 1;
  ensureSectSim();
  L(`【开宗立派】你在${G.loc}立下山门【${sName}】，自任开山宗主，广邀天下同道！`, "g");
  addBio("开宗立派", `于${G.loc}创立【${sName}】，威震九州。`);
  ui();
}

/* 每月推进宗门弟子修为、忠诚与资源产出，每年结算领地分红 */
function tickSectSimMonth() {
  if (!G || !G.f || !G.f.sect) return;
  let ss = ensureSectSim();
  if (!ss) return;
  let lib = ss.blds.lib || 1, arena = ss.blds.arena || 1;
  let monthOre = 0, monthG = 0;

  ss.disciples.forEach((d) => {
    d.exp += 6 + lib * 3 + (d.task === "修炼" ? 6 : 0);
    if (d.exp >= 100 && d.lv < 30) {
      d.exp -= 100;
      d.lv++;
      d.pwr += 30 + d.lv * 3 + arena * 5;
      if (d.lv >= 12 && d.loy >= 80 && !["护法长老", "一峰之主"].includes(d.role)) d.role = "长老";
      else if (d.lv >= 8 && ["外门弟子", "内门弟子", "亲传弟子"].includes(d.role)) d.role = "执事";
    }
    if (d.task === "采矿") monthOre += 1;
    if (d.task === "驻守") monthG += 10 + d.lv * 2;
    if (d.role === "护法长老" || d.role === "一峰之主") monthG += 35 + d.lv * 3;
    if ((d.task === "采矿" || d.task === "驻守") && ch(0.18)) d.loy = Math.max(0, (d.loy || 50) - 1);
  });
  checkDiscipleBetrayal();

  /* 同盟背叛或交恶敌宗偶发突袭山门 */
  if (!ss.underAttack && ch(0.025)) {
    let allies = Object.keys(ss.dip || {}).filter((k) => ss.dip[k] === "结盟");
    let foes = Object.keys(ss.dip || {}).filter((k) => ss.dip[k] === "交恶" || ss.dip[k] === "宣战");
    if (allies.length && ch(0.35)) {
      let bt = pick(allies);
      ss.dip[bt] = "交恶";
      ss.underAttack = bt;
      L(`【背信弃义】昔日盟友「${bt}」突然撕毁盟约、发兵攻打我宗山门！请速至宗门「外交·征战」启阵迎敌！`, "r");
    } else if (foes.length) {
      let fo = pick(foes);
      ss.underAttack = fo;
      L(`【敌宗犯境】「${fo}」大军压境我宗山门外！请至宗门「外交·征战」催动护山大阵退敌！`, "r");
    }
  }

  if (monthOre > 0 && ch(0.4)) add("o:" + Math.min(8, RT()), 1);
  if (monthG > 0) { G.g += monthG; recordEcon("in", "宗门月俸税收", monthG); }

  let y = YR();
  if (ss.lastYear !== y) {
    ss.lastYear = y;
    let sn = G.sectName || "青云宗";
    let owned = SECT_LANDS.filter((ld) => ss.lands[ld.id] === sn);
    let landG = owned.reduce((s, ld) => s + ld.rwG, 0) + (ss.blds.vein || 1) * 100;
    let tradeG = Object.values(ss.dip || {}).filter((v) => v === "通商" || v === "结盟").length * 150;
    let tot = landG + tradeG;
    if (tot > 0) {
      G.g += tot;
      recordEcon("in", "领地与盟约年收", tot);
      owned.forEach((ld) => add(ld.item, 1));
      L(`【宗门年收】${sn}辖下 ${owned.length} 处领地与商盟汇入年利：灵石+${fm(tot)}${owned.length ? "及各地灵材" : ""}！`, "g");
    }
  }
}

/* 原有拜入、晋升、俸禄、杂务体系保持完整兼容 */
function sJoin(r, sname = "青云宗") {
  G.f.sect = 1; G.sectName = sname; G.sr = r; G.sy = YR() - 1;
  G.sectSim = null;
  ensureSectSim();
  let S_ = curSectObj();
  G.rp[S_.rep] += 8;
  L(`你正式加入【${sname}】，成为${S_.ranks[r].n}！`, "g");
  addBio("拜入宗门", `加入${sname}，成为${S_.ranks[r].n}。`);
}

function promo() {
  let S_ = curSectObj(), ranks = S_.ranks, n = G.sr + 1, r = ranks[n];
  if (!r) return;
  let home = sectHome(S_);
  if (G.loc !== home) return L(`晋升须回【${home}】办理。`, "r"), ui();
  if ((G.lv >> 2) >= (r.lv >> 2) + 2) { L(`【境界为尊】你${rn()}的威压降临${S_.name}，众人纷纷俯首，直接奉你为【${r.n}】！`, "g"); return rkUp(); }
  let w = [];
  if (G.st < r.sc) w.push("累计贡献需" + r.sc);
  if (G.lv < r.lv) w.push("境界需" + R[r.lv >> 2] + S[r.lv % 4]);
  if (r.rp && G.rp[S_.rep] < r.rp) w.push(S_.rep + "声望需" + r.rp);
  if (w.length) return L("晋升未成：" + w.join("，") + "。", "r"), ui();
  if (r.ts === "dx") {
    if (mon(0.2)) return;
    if (G.s.道心 < 15) { L("问心路上幻象丛生，你止步于第七级石阶（需道心≥15）。", "r"); return ui(); }
    L("你一步一叩走完问心路九百九十级石阶，心如明镜。", "g");
    return rkUp();
  }
  if (r.ts) {
    let examLv = r.tlv || r.lv;
    L(`宗门为你安排晋升考核：${r.ts}（修为：${R[examLv >> 2]}${S[examLv % 4]}）。`, "mu");
    return fight(r.ts, examLv, "n", r.tm, r.tb, 0, "pr");
  }
  rkUp();
}

function forceTakeover() {
  let S_ = curSectObj(), home = sectHome(S_);
  if (G.loc !== home) return;
  if ((G.lv >> 2) < 4) return L("你的修为尚不足以威压一宗（至少需化神期方可强行夺权）。", "r"), ui();
  let topR = S_.ranks.length - 1;
  L(`【强行接管】你释放出${rn()}的滔天威压笼罩${S_.name}，上下无一人敢言，直接登顶【${S_.ranks[topR].n}】宝座！`, "g");
  addBio("接管宗门", `以${rn()}修为威压${S_.name}，登顶${S_.ranks[topR].n}。`);
  G.f.sect = 1; G.sr = topR; G.rp.魔道 += 15;
  ui();
}

function rkUp() {
  let S_ = curSectObj();
  G.sr++;
  let r = S_.ranks[G.sr];
  G.rp[S_.rep] += 5;
  L(`宗门钟鸣九响，你晋升为${S_.name}【${r.n}】！${r.b}`, "g");
  addBio("宗门晋升", `晋升为${S_.name}${r.n}。`);
  ui();
}

function sal() {
  let S_ = curSectObj(), y = YR(), n = Math.min(3, y - (G.sy == null ? y - 1 : G.sy));
  if (n <= 0) return L("今年的俸禄已领过了。", "r"), ui();
  let r = S_.ranks[G.sr], g = r.sal * n;
  G.g += g; G.sy = y;
  recordEcon("in", "宗门俸禄", g);
  if (G.sr >= 2) add("d:回春:" + IT(), n);
  L("领取" + n + "年俸禄：" + fm(g) + "灵石" + (G.sr >= 2 ? "、" + NUM[IT()] + "阶回春丹×" + n : "") + "。", "g");
  ui();
}

const CHORE_TXT = ["你替丹房看了一月炉火", "你在藏经阁整理了一月典籍", "你巡视山门禁制一月", "你清扫了宗门大殿石阶", "你替药圃除草灌溉"];
function stChore() { if (mon(0.5)) return; let v = scG(1); let g = 10 + G.lv * 4; G.g += g; recordEcon("in", "宗门杂务", g); L(pick(CHORE_TXT) + "，宗门贡献+" + v + "。", "g"); ui(); }
function stPatrol() { if (mon(0.3)) return; fight("山门外的" + pick(["妖狼", "赤眼妖猿", "游荡尸傀", "叛宗弟子", "噬灵鼠王"]), Math.max(0, G.lv - 1), "n", 1, 0, 0, "st"); }
function stOut() {
  if (G.sq) return L("你已有外派任务：讨伐" + G.sq.n + "（" + G.sq.loc + "）。", "mu"), ui();
  let ks = Object.keys(L_).filter((k) => L_[k].mon.some((x) => x[2]) && tr(L_[k].lv) <= RT() + 1 && !L_[k].sect);
  if (!ks.length) return ui();
  let k = pick(ks), m = L_[k].mon.find((x) => x[2]);
  G.sq = { n: m[0].replace("★", ""), loc: k, l: m[1], rw: SB() * 6 };
  L("执事堂差你前往" + k + "讨伐" + G.sq.n + "，事成可得宗门贡献" + G.sq.rw + "。", "g");
  ui();
}
function stDon() {
  let v = 0, n = 0;
  Object.keys(G.inv).forEach((k) => { if (/^[hoc]:/.test(k) && !G.lk[k]) { v += pr(k) * G.inv[k]; n += G.inv[k]; delete G.inv[k]; } });
  v = Math.floor(v / 30);
  if (!n) return L("储物袋中没有可上缴的未锁定材料。", "r"), ui();
  v = Math.max(1, v);
  G.sc += v; G.st += v;
  L("你上缴材料" + n + "件，折算宗门贡献" + v + "。", "g");
  ui();
}

function sectUI() {
  let a = [], hereSect = SECTS[G.loc];
  if (!G.f.sect) {
    let myR = RT();
    let p = `<div class="cd"><b>天下四大宗门</b><br>你目前为逍遥散修，尚未拜入任何宗门。<br><small>点击已解锁宗门卡片可直奔山门拜师；修为达【元婴期】亦可就地开宗立派！</small></div>` +
      Object.values(SECTS).map((s) => {
        let locObj = L_[s.name], locR = locObj ? Math.min(11, locObj.lv >> 2) : 0;
        let lock = locObj && myR < Math.max(0, locR - 2);
        let atHere = G.loc === s.name;
        let dist = locObj && !atHere ? travelMonths(G.loc, s.name) : 0;
        let actTag = atHere ? `<span class="fl g">身在山门</span>` : lock ? `<span class="fl">🔒需${R[Math.max(0, locR - 2)]}</span>` : `<span class="tg">前往山门(${dist === 0 ? "瞬息" : dist + "月"}) ›</span>`;
        let clickAttr = !atHere && !lock && locObj ? ` data-i="${act(() => { go(s.name); tab = 7; ui(); })}" style="cursor:pointer"` : "";
        let perkMap = {
          "青云宗": "修炼最高+45% · 剑阵双绝 · 宝库含《太虚剑意》与名宝【聚灵幡/太极图/混沌钟】 · 坊市最高75折",
          "血煞魔渊": "修炼最高+60%（全宗最快） · 俸禄丰厚 · 宝库含《万魔归宗》与名宝【噬魂幡/诛仙残剑】",
          "万佛寺": "修炼最高+45% · 清心抗心魔 · 宝库含《大日如来印》与名宝【玄武镇岳甲/混沌钟】 · 坊市最高75折",
          "妖皇殿": "修炼最高+55% · 妖丹淬体兼修 · 宝库含《混元大法》与名宝【赤霄剑/昆仑镜】"
        };
        let perkLine = perkMap[s.name] ? `<br><span class="ac">✦ 宗门特色：${perkMap[s.name]}</span>` : "";
        return `<div class="cd"${clickAttr}><div class="rh"><b>${s.name}</b><span class="fl">${s.rep}领袖</span><i style="margin-left:auto">${actTag}</i></div><small>${s.desc}${perkLine}<br>职位阶梯：${s.ranks.map((x) => x.n).join("→")}</small></div>`;
      }).join("");
    if (hereSect) a.push([`拜入【${hereSect.name}】`, () => { sJoin(1, hereSect.name); ui(); }]);
    a.push(["★ 开宗立派（需元婴期）", createCustomSect, (G.lv >> 2) < 3], ["返回", () => goBack()]);
    return [p, a];
  }

  let ss = ensureSectSim(), S_ = curSectObj(), ranks = S_.ranks, home = sectHome(S_), h = G.loc === home;
  let r = ranks[G.sr] || ranks[ranks.length - 1], nx = ranks[G.sr + 1], ok = (v) => (v ? "✓" : "✗");
  if (tre) sectTab = 4;

  let segs = `<div class="seg">${["总览·职位", "建筑·领地", "门下弟子", "外交·征战", "宗门宝库"].map((n, i) => `<span class="${sectTab === i ? "on" : ""}" data-i="${act(() => { sectTab = i; tre = i === 4 ? 1 : 0; ui(); })}">${n}</span>`).join("")}</div>`;
  let header = `<div class="cd"><b>${S_.name}·${r.n}</b>　<small>可用贡献 ${fm(G.sc)} · 累计贡献 ${fm(G.st)} · 宗门战力 ${fm(sectTotalPower())}</small><br><small>${r.b}</small>${h ? "" : `<br><small class="mu">宗门山门位于【${home}】（部分职位事务需回山门办理）。</small>`}</div>`;

  if (sectTab === 4) {
    let p = segs + header + `<div class="cd"><b>${S_.name}·宗门宝库</b>（可用贡献 ${fm(G.sc)}）<br><small>以宗门贡献兑换镇派宝物与功法（需身在山门）。</small></div>`;
    S_.tre().forEach(([n, c, rk, f, x]) => {
      let lk = G.sr < rk;
      a.push([(lk ? "🔒" + ranks[rk].n + "·" : "") + n + " " + fm(c) + "贡献", () => {
        if (G.sc < c) return L("宗门贡献不足。", "r"), ui();
        G.sc -= c; f(); L("于宝库兑得" + n + "。", "g"); ui();
      }, lk || x || !h]);
    });
    a.push(["返回总览", () => { tre = 0; sectTab = 0; ui(); }]);
    return [p, a];
  }

  if (sectTab === 1) {
    let p = segs + header + `<div class="sub">宗门五大建筑</div>` +
      Object.entries(SECT_BLDS).map(([k, info]) => {
        let lv = ss.blds[k] || 0, costG = Math.floor(200 * 1.8 ** lv), costSc = Math.floor(20 * (lv + 1));
        return `<div class="row" ${lv >= info.max ? "" : `data-i="${act(() => upgradeSectBld(k))}"`}><b>${info.n} Lv${lv}/${info.max}</b><small>${info.d}${lv < info.max ? ` · 扩建：${fm(costG)}灵石/${costSc}贡献` : "（已满级）"}</small><i>${lv >= info.max ? "满级" : "扩建 ›"}</i></div>`;
      }).join("") +
      `<div class="sub">九州战略领地（已占领可享年度分红）</div>` +
      SECT_LANDS.map((ld) => {
        let owner = ss.lands[ld.id] || ld.defOwner, mine = owner === S_.name;
        return `<div class="row${mine ? " sel" : ""}" ${mine ? "" : `data-i="${act(() => launchSectWar(ld.id))}"`}><b>${ld.n}（${ld.loc}）</b><small>归属：${owner} · 年产灵石${ld.rwG}+${nm(ld.item)} · 守将${R[ld.lv >> 2]}</small><i>${mine ? "✓已占领" : "征伐 ›"}</i></div>`;
      }).join("");
    return [p, [["返回行动", () => { tab = 0; ui(); }]]];
  }

  if (sectTab === 2) {
    let p = segs + header + `<div class="sub">门下弟子与长老（${ss.disciples.length}/8）</div>` +
      ss.disciples.map((d) => `<div class="row"><b>${d.name} · ${d.role}</b><small>${R[Math.min(8, d.lv >> 2)] + S[d.lv % 4]}（${d.exp}%）· 战力${d.pwr} · 忠诚${d.loy}% · 职责：${d.task}${d.taught ? `<br>传授绝学：《${d.taught}》` : ""}${d.gear ? ` · 佩器：${d.gear}` : ""}</small><br><span class="tg" data-i="${act(() => trainDisciple(d.id))}">指点(${60 + d.lv * 15}灵石)</span> <span class="tg" data-i="${act(() => cycleDiscipleTask(d.id))}">换岗</span> <span class="tg" data-i="${act(() => teachDiscipleTech(d.id))}">传功</span> <span class="tg" data-i="${act(() => giftDiscipleGear(d.id))}">赐宝</span> <span class="tg" data-i="${act(() => promoteDiscipleRole(d.id))}">册封</span></div>`).join("");
    a.push([`招募新弟子（${120 + ss.disciples.length * 40}灵石）`, recruitDisciple, ss.disciples.length >= 8], ["返回行动", () => { tab = 0; ui(); }]);
    return [p, a];
  }

  if (sectTab === 3) {
    let defCard = ss.underAttack
      ? `<div class="cd"><b class="r">⚠ 紧急军情：「${ss.underAttack}」大军正在攻打我宗山门！</b><br><small>依托护山大阵(Lv${(ss.blds && ss.blds.array) || 1})与诸位长老峰主可迎击来犯之敌。</small><div class="row" style="margin-top:6px" data-i="${act(() => defendSectGate(ss.underAttack))}"><b>🛡 启护山大阵迎击「${ss.underAttack}」</b><i>迎战退敌 ›</i></div></div>`
      : `<div class="row" data-i="${act(() => defendSectGate(Object.keys(ss.dip || {}).find((k) => ss.dip[k] === "交恶") || "血煞魔渊"))}"><b>🛡 护山演武 · 模拟宗门守卫战</b><small>检测护山大阵(Lv${(ss.blds && ss.blds.array) || 1})与长老协同防卫之力</small><i>演练退敌 ›</i></div>`;
    let p = segs + header + defCard + `<div class="sub">九州宗门外交</div>` +
      Object.entries(ss.dip || {}).map(([tSect, rel]) => `<div class="row"><b>${tSect}</b><small>当前关系：<b>${rel}</b>（结盟/通商年终增收，结盟+10%宗门战力）</small><br><span class="tg" data-i="${act(() => sectDipAction(tSect, "结盟"))}">结盟(400)</span> <span class="tg" data-i="${act(() => sectDipAction(tSect, "通商"))}">通商(200)</span> <span class="tg" data-i="${act(() => sectDipAction(tSect, "宣战"))}">宣战</span></div>`).join("") +
      `<div class="sub">攻防征战目标</div>` +
      SECT_LANDS.filter((ld) => ss.lands[ld.id] !== S_.name).map((ld) => `<div class="row" data-i="${act(() => launchSectWar(ld.id))}"><b>征伐 ${ld.n}（${ss.lands[ld.id]}）</b><small>${ld.d}</small><i>开战 ›</i></div>`).join("");
    return [p, [["返回行动", () => { tab = 0; ui(); }]]];
  }

  let p = segs + header +
    `<div class="cd">${nx ? `<b>下一职位：${nx.n}</b><br><small>${ok(G.st >= nx.sc)}累计贡献${nx.sc}　${ok(G.lv >= nx.lv)}境界${R[nx.lv >> 2]}${S[nx.lv % 4]}${nx.rp ? "　" + ok(G.rp[S_.rep] >= nx.rp) + S_.rep + "声望" + nx.rp : ""}${nx.ts ? "　考核：" + (nx.ts === "dx" ? "问心路（道心≥15）" : nx.ts) : ""}</small>` : "<small>你已位极宗门之巅！</small>"}${G.sq ? `<br><small>外派：讨伐${G.sq.n}@${G.sq.loc}（贡献${G.sq.rw}）</small>` : ""}</div>` +
    `<div class="cd"><b>职位一览</b><br><small>${ranks.map((x, i) => (i === G.sr ? "▶" : "") + x.n + "：贡献" + x.sc + "·" + R[x.lv >> 2] + (x.rp ? "·" + S_.rep + x.rp : "") + "·俸禄" + fm(x.sal) + "/年").join("<br>")}</small></div>`;

  a = [
    ["申请晋升", promo, !nx || !h],
    ["领取俸禄", sal, !h],
    ["宗门宝库", () => { tre = 1; sectTab = 4; ui(); }, !h],
    ["宗门杂务（一月）", stChore, !h],
    ["巡山除妖", stPatrol, !h],
    ["领取外派任务", stOut, !h || !!G.sq],
    ["上缴材料换贡献", stDon, !h],
    ["叛出师门", () => {
      if (confirm(`确定叛出【${S_.name}】？声望将大幅受损！`)) {
        G.rp[S_.rep] -= 30; G.f.sect = 0; G.sr = 0; G.sc = 0; G.sectSim = null;
        L(`你叛出了【${S_.name}】，从此重归自由身！`, "r");
        addBio("叛出宗门", `离开${S_.name}，重归散修之身。`);
        ui();
      }
    }]
  ];
  if (h && (G.lv >> 2) >= 4 && G.sr < ranks.length - 1) a.push([`★ 威压夺权（直任${ranks[ranks.length - 1].n}）`, forceTakeover]);
  return [p, a];
}

window.JT.Systems.Sect = { SECTS, SECT_BLDS, SECT_LANDS, DISC_ROLES, curSectObj, sectHome, SR, SB, scG, dsc, sJoin, promo, forceTakeover, rkUp, sal, sectUI, ensureSectSim, sectAlchBon, sectVeinBon, sectTotalPower, upgradeSectBld, recruitDisciple, trainDisciple, cycleDiscipleTask, teachDiscipleTech, giftDiscipleGear, promoteDiscipleRole, checkDiscipleBetrayal, defendSectGate, onSectDefWin, sectDipAction, launchSectWar, onSectWarWin, createCustomSect, tickSectSimMonth };
